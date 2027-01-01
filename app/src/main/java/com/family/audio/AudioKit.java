package com.family.audio;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.AssetFileDescriptor;
import android.database.Cursor;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;
import android.media.SoundPool;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import java.io.BufferedOutputStream;
import java.io.Closeable;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Self-contained audio shared by every game: 36 synthesized SFX + five selectable
 * looping BGM tracks (音乐盒 / 森林圆舞 / 星空 / 小进行曲 / 极速赛道) plus ten
 * scene tracks used by the shooter (糖果花园 … 火山骷髅山).
 *
 * Nothing is shipped in the APK. All PCM is generated on first launch (or after the
 * cache was cleared) into {@code cacheDir/audio[/profile]/} as small 16 bit / mono
 * WAV files, then re-used on later launches. SFX are 44.1 kHz; the BGM is 22.05 kHz.
 *
 * Scene switching crossfades over 1.2 s inside the pump thread (old + new PCM mixed
 * on the fly), loops are sample-exact, and the music bus supports independent
 * on/off + BOSS duck (−6 dB) + pause duck (30 %). Any failure (no cache space, no
 * audio device, SoundPool unavailable...) degrades silently: the game keeps running
 * without sound, nothing throws.
 *
 * Public API:
 *   init(), playBgm(), pauseBgm(), stopBgm(), sfx(name), setMusicVolume(v),
 *   setSfxVolume(v), getMusicVolume(), getSfxVolume(), setMusicEnabled(b),
 *   isMusicEnabled(), setSfxEnabled(b), isSfxEnabled(), setBossDuck(b),
 *   setPauseDuck(b), trackCount(), currentTrack(), currentTrackName(), trackName(i),
 *   setTrack(i), nextTrack(), setZone(zone), zoneName(zone), release(),
 *   playAllSfxForTest()
 */
public class AudioKit {

    private static final String TAG = "FamilyAudio";

    /** SharedPreferences file and keys used by the volume sliders / BGM picker. */
    public static final String PREF = "family_audio";
    public static final String KEY_MUSIC_VOLUME = "bgm_volume";
    public static final String KEY_SFX_VOLUME = "sfx_volume";
    public static final String KEY_BGM_TRACK = "bgm_track";
    /** R119：音乐 / 音效独立开关，互不影响。 */
    public static final String KEY_MUSIC_ON = "bgm_on";
    public static final String KEY_SFX_ON = "sfx_on";

    public static final float DEFAULT_MUSIC_VOLUME = 0.55f;
    public static final float DEFAULT_SFX_VOLUME = 0.80f;

    private static final int WRITE_CHUNK = 2048;   // short samples per AudioTrack.write
    private static final int STREAM_MAX = 20;      // simultaneous SFX (spec: 16–24)

    private final Context app;
    private final SharedPreferences prefs;
    private final String profile;
    private final Handler mainHandler;
    private final ExecutorService initExecutor;

    /** Guards the BGM state below and init one-shot flags. */
    private final Object lock = new Object();
    private final Object streamLock = new Object();

    private volatile float musicVolume;
    private volatile float sfxVolume;
    private volatile boolean musicEnabled = true;
    private volatile boolean sfxEnabled = true;
    /** BOSS 出场 −6 dB；暂停时降到 30%（R119 动态混音）。 */
    private volatile boolean bossDuck;
    private volatile boolean pauseDuck;
    private volatile boolean initStarted;
    private volatile boolean ready;
    private volatile boolean released;
    private volatile boolean bgmWanted;

    private volatile SoundPool soundPool;
    private volatile Map<String, Integer> soundIds = Collections.emptyMap();
    private volatile boolean sfxReady;

    // ---- BGM runtime state, guarded by lock ----
    private AudioTrack bgmTrack;
    private Thread bgmPump;
    private short[] bgmPcm;
    private boolean bgmPlaying;
    private int bgmOffset;
    private int bgmSession;   // bumped on stop() so an in-flight write is ignored
    private int bgmLoadedTrack = -1;
    /** 1.2 s scene crossfade: old loop keeps sounding while the new one fades in. */
    private short[] fadePcm;
    private int fadeOffset;
    private int fadeRemaining;
    private int fadeTotal;
    private int bgmLoops;
    private static final int FADE_SAMPLES = Math.round(1.2f * Synth.BGM_RATE);
    /** Selected track; read by the UI thread, swapped by setTrack(). */
    private volatile int currentTrack;
    /** Zone mode (shooter): track 5..14 follows the level, loops forever, prefetches next zone. */
    private volatile boolean zoneMode;
    private volatile int zoneIndex = -1;
    /** BGM 播完一首自动接下一首；手动选曲只改变起点，不关掉轮播。 */
    private volatile boolean playlistEnabled = true;
    private volatile int playlistSize = Synth.TRACK_NAMES.length;
    private volatile long rotateEveryMs = 0L;

    private final Runnable rotateTask = new Runnable() {
        @Override
        public void run() {
            if (released || !playlistEnabled || rotateEveryMs <= 0L) return;
            synchronized (lock) {
                if (!bgmWanted) return;
            }
            nextTrack();
        }
    };

    private void scheduleRotate() {
        mainHandler.removeCallbacks(rotateTask);
        if (playlistEnabled && rotateEveryMs > 0L && !released) {
            mainHandler.postDelayed(rotateTask, rotateEveryMs);
        }
    }

    private final int[] activeStreams = new int[STREAM_MAX];
    private int streamCursor;

    private Runnable testTask;
    private Runnable volumeRamp;
    /** Legacy gain applied by the ramp; may be read by the loader thread, so keep volatile. */
    private volatile float appliedGain = -1f;

    public AudioKit(Context ctx) {
        this(ctx, null);
    }

    public AudioKit(Context ctx, String profile) {
        Context c = ctx != null ? ctx.getApplicationContext() : null;
        app = c != null ? c : ctx;
        String p = profile == null ? "" : profile.replaceAll("[^A-Za-z0-9_-]", "");
        this.profile = p;
        prefs = app != null
                ? app.getSharedPreferences(p.isEmpty() ? PREF : PREF + "_" + p, Context.MODE_PRIVATE)
                : null;
        mainHandler = new Handler(Looper.getMainLooper());
        initExecutor = Executors.newSingleThreadExecutor(r -> {
            Thread t = new Thread(r, "family-audio-init");
            t.setDaemon(true);
            return t;
        });
        float sharedBgm = readSharedVolume(p, KEY_MUSIC_VOLUME);
        float sharedSfx = readSharedVolume(p, KEY_SFX_VOLUME);
        musicVolume = sharedBgm >= 0f ? sharedBgm : loadVolume(KEY_MUSIC_VOLUME, DEFAULT_MUSIC_VOLUME);
        sfxVolume = sharedSfx >= 0f ? sharedSfx : loadVolume(KEY_SFX_VOLUME, DEFAULT_SFX_VOLUME);
        musicEnabled = loadFlag(KEY_MUSIC_ON, true);
        sfxEnabled = loadFlag(KEY_SFX_ON, true);
        // 射击游戏由关卡决定 BGM（R119）；切水果 15 首轮播 + 24s 定时换曲 + 场景事件切歌；其它游戏轮播五首。
        playlistEnabled = !"shooter".equals(p);
        if ("fruit".equals(p) || "minigames".equals(p)) {
            playlistSize = Synth.TRACK_NAMES.length + Synth.ZONE_NAMES.length;
            if ("fruit".equals(p)) rotateEveryMs = 24000L;
        }
        currentTrack = loadTrackPref(defaultTrackFor(p));
    }

    private boolean loadFlag(String key, boolean def) {
        try {
            return prefs == null ? def : prefs.getBoolean(key, def);
        } catch (Throwable t) {
            return def;
        }
    }

    /** First-run music per game; afterwards the player's own pick is remembered. */
    private static int defaultTrackFor(String profile) {
        switch (profile) {
            case "archery":
                return 1;
            case "shooter":
                return 2;
            case "jumprope":
                return 3;
            case "racer":
                return 4;
            case "fruit":
                return Synth.ZONE_TRACK_BASE + 5;
            case "minigames":
                return Synth.ZONE_TRACK_BASE + 2;
            case "motion":
            default:
                return 0;
        }
    }

    private int loadTrackPref(int def) {
        try {
            if (prefs == null) return def;
            int saved = prefs.getInt(KEY_BGM_TRACK, def);
            int n = playlistSize;
            return ((saved % n) + n) % n;
        } catch (Throwable t) {
            return def;
        }
    }

    /** Shell-owned family volume panel; -1 when the shell/provider is unavailable. */
    private float readSharedVolume(String profile, String key) {
        if (app == null) return -1f;
        Cursor c = null;
        try {
            Uri uri = Uri.parse("content://com.family.box.audio/audio?profile=" + Uri.encode(profile));
            c = app.getContentResolver().query(uri, new String[]{key}, null, null, null);
            if (c != null && c.moveToFirst()) {
                int idx = c.getColumnIndex(key);
                if (idx >= 0) return clamp(c.getFloat(idx));
            }
        } catch (Throwable t) {
            Log.w(TAG, "shared volume unavailable: " + t);
        } finally {
            if (c != null) {
                try {
                    c.close();
                } catch (Throwable ignored) {
                }
            }
        }
        return -1f;
    }

    // ------------------------------------------------------------------ public API

    /** Generates/loads everything on a background thread. Safe to call repeatedly. */
    public void init() {
        ensureInit();
    }

    public void playBgm() {
        ensureInit();
        synchronized (lock) {
            bgmWanted = true;
            scheduleRotate();
            if (released || !ready || bgmPcm == null) return;
            if (bgmTrack == null && !createBgmTrackLocked()) return;
            applyMusicVolumeLocked();
            startBgmLocked();
        }
    }

    /** Pauses in place, keeping the buffered audio so playBgm() resumes seamlessly. */
    public void pauseBgm() {
        mainHandler.removeCallbacks(rotateTask);
        synchronized (lock) {
            bgmWanted = false;
            if (!bgmPlaying) return;
            bgmPlaying = false;
            if (bgmTrack != null) {
                try {
                    bgmTrack.pause();
                } catch (Throwable ignored) {
                }
            }
            lock.notifyAll();
        }
    }

    public void stopBgm() {
        mainHandler.removeCallbacks(rotateTask);
        synchronized (lock) {
            bgmWanted = false;
            bgmPlaying = false;
            bgmSession++;
            bgmOffset = 0;
            fadePcm = null;
            fadeRemaining = 0;
            fadeTotal = 0;
            if (bgmTrack != null) {
                try {
                    bgmTrack.pause();
                } catch (Throwable ignored) {
                }
                try {
                    bgmTrack.flush();
                } catch (Throwable ignored) {
                }
            }
            lock.notifyAll();
        }
    }

    /** Plays one of the 36 names in {@link Synth#SFX_NAMES}. */
    public void sfx(String name) {
        if (name == null || released || !sfxEnabled) return;
        // Generic aliases so every game can share the same synthesized bank.
        if ("bomb".equals(name) || "target".equals(name)) name = "hit";
        else if ("jump".equals(name) || "perfect".equals(name)) name = "click";
        else if ("bow".equals(name) || "release".equals(name)) name = "shoot";
        else if ("bullseye".equals(name)) name = "ult";
        // R119 起 coin 有独立音色；其它游戏保持原来的金币声（diamond）不变
        else if ("coin".equals(name) && !"shooter".equals(profile)) name = "diamond";
        ensureInit();
        float vol = sfxVolume;
        if (vol <= 0.0001f) return;  // volume 0 => really silent

        SoundPool pool = soundPool;
        Map<String, Integer> ids = soundIds;
        if (pool == null || ids.isEmpty()) return;
        Integer id = ids.get(name);
        if (id == null) return;
        try {
            int stream = pool.play(id, vol, vol, 1, 0, 1f);
            if (stream != 0) {
                rememberStream(stream);
                Log.i(TAG, "SFX_PLAY " + name);
            }
        } catch (Throwable ignored) {
            // audio server gone: stay silent, never crash the game
        }
    }

    public void setMusicVolume(float v) {
        musicVolume = clamp(v);
        saveVolume(KEY_MUSIC_VOLUME, musicVolume);
        synchronized (lock) {
            rampMusicGainLocked();
        }
    }

    /** R119：音乐总开关；关闭时保留音量滑杆值，重新打开立刻恢复。 */
    public void setMusicEnabled(boolean on) {
        musicEnabled = on;
        try {
            if (prefs != null) prefs.edit().putBoolean(KEY_MUSIC_ON, on).apply();
        } catch (Throwable ignored) {
        }
        synchronized (lock) {
            if (on) {
                startBgmLocked();
                rampMusicGainLocked();
            } else {
                rampMusicGainLocked();
            }
        }
        Log.i(TAG, "MUSIC_ON " + on);
    }

    public boolean isMusicEnabled() {
        return musicEnabled;
    }

    /** R119：音效总开关，与音乐互不影响。 */
    public void setSfxEnabled(boolean on) {
        sfxEnabled = on;
        try {
            if (prefs != null) prefs.edit().putBoolean(KEY_SFX_ON, on).apply();
        } catch (Throwable ignored) {
        }
        Log.i(TAG, "SFX_ON " + on);
    }

    public boolean isSfxEnabled() {
        return sfxEnabled;
    }

    /** BOSS 出场：音乐压低 −6 dB（×0.501），打完平滑恢复。 */
    public void setBossDuck(boolean on) {
        if (bossDuck == on) return;
        bossDuck = on;
        synchronized (lock) {
            rampMusicGainLocked();
            Log.i(TAG, "BGM_DUCK boss=" + on + " gain=" + musicGainLocked()
                    + " pause=" + pauseDuck);
        }
    }

    /** 暂停菜单：音乐降到 30% 而不是硬停（切后台仍用 pauseBgm 硬停）。 */
    public void setPauseDuck(boolean on) {
        if (pauseDuck == on) return;
        pauseDuck = on;
        synchronized (lock) {
            rampMusicGainLocked();
            Log.i(TAG, "BGM_DUCK pause=" + on + " gain=" + musicGainLocked()
                    + " boss=" + bossDuck);
        }
    }

    /** 动态混音后的目标增益；musicVolume 是滑杆值，三个倍率互不覆盖。 */
    private float musicGainLocked() {
        if (!musicEnabled) return 0f;
        float g = musicVolume;
        if (bossDuck) g *= 0.501f;     // −6 dB
        if (pauseDuck) g *= 0.30f;
        return g;
    }

    /** 350 ms 音量斜坡，BOSS / 暂停切换不会“咔”一下。 */
    private void rampMusicGainLocked() {
        final AudioTrack track = bgmTrack;
        final float target = musicGainLocked();
        if (track == null) return;
        try {
            mainHandler.removeCallbacks(volumeRamp);
            final float start = appliedGain;
            final int steps = 7;
            final long stepMs = 50;
            volumeRamp = new Runnable() {
                int step = 1;

                @Override
                public void run() {
                    if (released || track != bgmTrack) return;
                    float t = step / (float) steps;
                    float g = start + (target - start) * t;
                    try {
                        track.setVolume(g);
                    } catch (Throwable ignored) {
                    }
                    appliedGain = g;
                    if (step++ < steps) mainHandler.postDelayed(this, stepMs);
                }
            };
            mainHandler.postDelayed(volumeRamp, stepMs);
        } catch (Throwable t) {
            try {
                track.setVolume(target);
                appliedGain = target;
            } catch (Throwable ignored) {
            }
        }
    }

    public void setSfxVolume(float v) {
        sfxVolume = clamp(v);
        saveVolume(KEY_SFX_VOLUME, sfxVolume);
        SoundPool pool = soundPool;
        if (pool == null) return;
        synchronized (streamLock) {
            for (int stream : activeStreams) {
                if (stream != 0) {
                    try {
                        pool.setVolume(stream, sfxVolume, sfxVolume);
                    } catch (Throwable ignored) {
                    }
                }
            }
        }
    }

    public float getMusicVolume() {
        return musicVolume;
    }

    public float getSfxVolume() {
        return sfxVolume;
    }

    // ---- BGM track picker -------------------------------------------

    public int trackCount() {
        return Synth.TRACK_NAMES.length;
    }

    public int currentTrack() {
        return currentTrack;
    }

    public String trackName(int index) {
        return Synth.trackName(index);
    }

    public String currentTrackName() {
        return Synth.trackName(currentTrack);
    }

    public String zoneName(int zone) {
        return Synth.zoneName(zone);
    }

    /** R119 QA：池内全部音效名（当前 36 条），供游戏一键自检逐条播放。 */
    public static String[] sfxNames() {
        return Synth.SFX_NAMES.clone();
    }

    /**
     * R119：射击游戏按关卡所属区域切 BGM（zone 1..10，1.2 秒交叉淡化，循环不轮播）。
     * 其它游戏继续用 setTrack/nextTrack 的五首曲库。
     */
    public void setZone(int zone) {
        int z = ((zone - 1) % Synth.ZONE_NAMES.length + Synth.ZONE_NAMES.length)
                % Synth.ZONE_NAMES.length;
        int t = Synth.ZONE_TRACK_BASE + z;
        zoneMode = true;
        zoneIndex = z;
        playlistEnabled = false;
        boolean changed;
        synchronized (lock) {
            changed = currentTrack != t;
            currentTrack = t;
        }
        Log.i(TAG, "ZONE_BGM zone=" + (z + 1) + " track=" + t + " "
                + Synth.trackName(t) + (changed ? "" : " (already)"));
        if (!changed || released) return;
        ensureInit();
        try {
            final int toLoad = t;
            initExecutor.execute(new Runnable() {
                @Override
                public void run() {
                    loadTrack(toLoad);
                }
            });
        } catch (Throwable t2) {
            Log.w(TAG, "zone switch rejected", t2);
        }
    }

    public int currentZone() {
        return zoneIndex + 1;
    }

    /** Selects a track (0-based), remembers it and swaps the loop without stopping. */
    public void setTrack(int index) {
        int t = wrapTrack(index);
        boolean changed;
        synchronized (lock) {
            changed = currentTrack != t;
            currentTrack = t;
        }
        try {
            if (prefs != null) prefs.edit().putInt(KEY_BGM_TRACK, t).apply();
        } catch (Throwable ignored) {
        }
        scheduleRotate();
        if (!changed || released) return;
        ensureInit();
        try {
            initExecutor.execute(new Runnable() {
                @Override
                public void run() {
                    loadTrack(t);
                }
            });
        } catch (Throwable t2) {
            Log.w(TAG, "track switch rejected", t2);
        }
    }

    /** Advances to the next track and returns its index. */
    public int nextTrack() {
        setTrack(wrapTrack(currentTrack + 1));
        scheduleRotate();
        return currentTrack;
    }

    private int wrapTrack(int index) {
        int n = playlistSize;
        return ((index % n) + n) % n;
    }

    /** Releases everything. Idempotent; the instance is unusable afterwards. */
    public void release() {
        Thread pump;
        AudioTrack track;
        synchronized (lock) {
            if (released) return;
            released = true;
            bgmWanted = false;
            bgmPlaying = false;
            bgmSession++;
            bgmOffset = 0;
            fadePcm = null;
            fadeRemaining = 0;
            fadeTotal = 0;
            if (bgmTrack != null) {
                try {
                    bgmTrack.pause();
                } catch (Throwable ignored) {
                }
                try {
                    bgmTrack.flush();
                } catch (Throwable ignored) {
                }
            }
            pump = bgmPump;
            bgmPump = null;
            track = bgmTrack;
            bgmTrack = null;
            lock.notifyAll();
        }
        if (pump != null && pump != Thread.currentThread()) {
            try {
                pump.join(500);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }
        if (track != null) {
            try {
                track.release();
            } catch (Throwable ignored) {
            }
        }
        SoundPool pool = soundPool;
        soundPool = null;
        sfxReady = false;
        soundIds = Collections.emptyMap();
        if (pool != null) {
            try {
                pool.release();
            } catch (Throwable ignored) {
            }
        }
        mainHandler.removeCallbacksAndMessages(null);
        initExecutor.shutdownNow();
        synchronized (lock) {
            bgmPcm = null;
        }
    }

    /** QA helper: plays every SFX in order, 400 ms apart. */
    public void playAllSfxForTest() {
        ensureInit();
        if (testTask != null) {
            mainHandler.removeCallbacks(testTask);
            testTask = null;
        }
        final int[] index = {0};
        final int[] waits = {0};
        Runnable task = new Runnable() {
            @Override
            public void run() {
                if (released) {
                    testTask = null;
                    return;
                }
                if (!sfxReady && waits[0]++ < 25) {
                    mainHandler.postDelayed(this, 200);   // audio still loading
                    return;
                }
                sfx(Synth.SFX_NAMES[index[0]]);
                index[0]++;
                if (index[0] < Synth.SFX_NAMES.length) {
                    mainHandler.postDelayed(this, 400);
                } else {
                    testTask = null;
                }
            }
        };
        testTask = task;
        mainHandler.post(task);
    }

    // ------------------------------------------------------------------ init / loading

    private void ensureInit() {
        if (initStarted) return;
        synchronized (lock) {
            if (initStarted) return;
            initStarted = true;
        }
        try {
            initExecutor.execute(new Runnable() {
                @Override
                public void run() {
                    prepare();
                }
            });
        } catch (Throwable t) {
            Log.w(TAG, "audio init rejected", t);
        }
    }

    private void prepare() {
        if (app == null) return;
        try {
            File dir = new File(app.getCacheDir(), profile.isEmpty() ? "audio" : "audio/" + profile);
            if (!dir.isDirectory() && !dir.mkdirs()) {
                Log.w(TAG, "cannot create audio cache");
                return;
            }
            Synth.ensureVersion(dir);

            // Short SFX first so shooting has sound as early as possible.
            // Bundled CC0 samples win; the synthesised WAV is only a fallback.
            for (String name : Synth.SFX_NAMES) {
                if (released) return;
                try {
                    if (assetExists("audio/" + name + ".ogg")) continue;
                    int samples = Synth.sfxSamples(name);
                    File f = new File(dir, name + ".wav");
                    if (!Synth.isWav(f, samples, Synth.RATE)) {
                        short[] pcm = Synth.renderSfx(name);
                        if (pcm != null) Synth.writeWav(f, pcm, Synth.RATE);
                    }
                } catch (Throwable t) {
                    Log.w(TAG, "sfx unavailable: " + name, t);
                }
            }

            if (released) return;

            // Make SFX playable before the longer BGM synthesis starts.
            loadSoundPool(dir);
            Synth.clearCache();

            short[] bgm = null;
            int track = currentTrack;
            try {
                bgm = readOrRenderBgm(dir, track);
            } catch (Throwable t) {
                Log.w(TAG, "bgm unavailable", t);
            }

            synchronized (lock) {
                if (released) return;
                bgmPcm = bgm;
                bgmLoadedTrack = bgm == null ? -1 : track;
                ready = true;
                Log.i(TAG, "AUDIO_READY v" + Synth.VERSION
                        + " sfx=" + soundIds.size()
                        + " bgmTrack=" + track + "/" + Synth.trackName(track)
                        + " bgmSamples=" + (bgm == null ? 0 : bgm.length)
                        + " rate=" + Synth.BGM_RATE
                        + " vol=" + musicVolume + "/" + sfxVolume);
                if (bgmPcm != null && createBgmTrackLocked()) {
                    ensurePumpLocked();
                }
                if (bgmWanted) startBgmLocked();
            }
            // The player may already have picked another track while we were synthesising.
            if (bgm != null && currentTrack != track) loadTrack(currentTrack);
        } catch (Throwable t) {
            Log.w(TAG, "audio prepare failed", t);
        } finally {
            Synth.clearCache();
        }
    }

    /** Reads the cached WAV for a track, synthesising it on first use. */
    private short[] readOrRenderBgm(File dir, int track) {
        int samples = Synth.loopSamples(track);
        File f = new File(dir, Synth.bgmFileName(track));
        try {
            if (Synth.isWav(f, samples, Synth.BGM_RATE)) {
                short[] pcm = Synth.readPcm(f, samples);
                if (pcm != null) return pcm;
            }
        } catch (Throwable t) {
            Log.w(TAG, "bgm read failed: " + track, t);
        }
        try {
            short[] pcm = Synth.renderBgm(track);
            if (pcm != null) Synth.writeWav(f, pcm, Synth.BGM_RATE);
            return pcm;
        } catch (Throwable t) {
            Log.w(TAG, "bgm synth failed: " + track, t);
            return null;
        } finally {
            Synth.clearCache();   // note waves are only useful during one render
        }
    }

    /** Runs on initExecutor: swaps the loop without ever holding the lock while rendering. */
    private void loadTrack(int track) {
        if (app == null || released) return;
        try {
            File dir = new File(app.getCacheDir(), profile.isEmpty() ? "audio" : "audio/" + profile);
            if (!dir.isDirectory() && !dir.mkdirs()) return;
            while (!released) {
                short[] pcm = readOrRenderBgm(dir, track);
                if (pcm == null) return;
                int next;
                synchronized (lock) {
                    if (released) return;
                    if (currentTrack == track) {
                        if (bgmLoadedTrack == track && bgmPcm == pcm) return;
                        boolean wasPlaying = bgmPlaying && bgmPcm != null && bgmTrack != null;
                        int from = bgmLoadedTrack;
                        if (wasPlaying) {
                            fadePcm = bgmPcm;
                            fadeOffset = bgmOffset;
                            fadeRemaining = Math.min(FADE_SAMPLES, pcm.length);
                            fadeTotal = fadeRemaining;
                        } else {
                            fadePcm = null;
                            fadeRemaining = 0;
                            fadeTotal = 0;
                        }
                        bgmPcm = pcm;
                        bgmLoadedTrack = track;
                        bgmOffset = 0;
                        bgmLoops = 0;
                        bgmSession++;   // invalidate an in-flight write's offset update
                        if (createBgmTrackLocked()) {
                            ensurePumpLocked();
                            if (bgmWanted) startBgmLocked();
                        }
                        Log.i(TAG, "BGM_TRACK " + track + " " + Synth.trackName(track)
                                + " samples=" + pcm.length
                                + " sec=" + (pcm.length / (float) Synth.BGM_RATE)
                                + " kb=" + (pcm.length * 2 / 1024));
                        if (wasPlaying) {
                            Log.i(TAG, "BGM_XFADE " + from + "->" + track + " 1200ms");
                        }
                        // 下一首/下一区提前渲染到缓存，轮到它时几乎无缝；失败也不影响当前曲。
                        if (zoneMode) queuePrefetchZone(zoneIndex + 1);
                        else queuePrefetch(wrapTrack(track + 1));
                        return;
                    }
                    next = currentTrack;
                }
                track = next;   // player switched again while this track rendered
            }
        } catch (Throwable t) {
            Log.w(TAG, "track load failed: " + track, t);
        }
    }

    /** 后台预生成下一首 BGM（只写缓存，不切歌）。 */
    private void queuePrefetch(int track) {
        if (app == null || released) return;
        try {
            initExecutor.execute(new Runnable() {
                @Override
                public void run() {
                    if (released) return;
                    try {
                        File dir = new File(app.getCacheDir(),
                                profile.isEmpty() ? "audio" : "audio/" + profile);
                        if (!dir.isDirectory() && !dir.mkdirs()) return;
                        readOrRenderBgm(dir, track);
                    } catch (Throwable t) {
                        Log.w(TAG, "bgm prefetch failed: " + track, t);
                    }
                }
            });
        } catch (Throwable ignored) {
        }
    }

    /** 后台预生成下一区 BGM（只写缓存，不切歌）。 */
    private void queuePrefetchZone(int zone) {
        if (app == null || released) return;
        final int z = ((zone % Synth.ZONE_NAMES.length) + Synth.ZONE_NAMES.length)
                % Synth.ZONE_NAMES.length;
        final int track = Synth.ZONE_TRACK_BASE + z;
        try {
            initExecutor.execute(new Runnable() {
                @Override
                public void run() {
                    if (released) return;
                    try {
                        File dir = new File(app.getCacheDir(),
                                profile.isEmpty() ? "audio" : "audio/" + profile);
                        if (!dir.isDirectory() && !dir.mkdirs()) return;
                        readOrRenderBgm(dir, track);
                        Log.i(TAG, "BGM_PREFETCH zone=" + (z + 1) + " track=" + track);
                    } catch (Throwable t) {
                        Log.w(TAG, "zone prefetch failed: " + track, t);
                    }
                }
            });
        } catch (Throwable ignored) {
        }
    }

    /** 曲尾切到下一首：runtime only，不覆盖玩家手动选的 bgm_track。 */
    private void advancePlaylistLocked(int finishedTrack) {
        if (released || !bgmWanted || !playlistEnabled || finishedTrack < 0) return;
        int next = wrapTrack(finishedTrack + 1);
        currentTrack = next;
        bgmPlaying = false;
        bgmPcm = null;
        bgmLoadedTrack = -1;
        bgmOffset = 0;
        bgmSession++;
        lock.notifyAll();
        final int toLoad = next;
        try {
            initExecutor.execute(new Runnable() {
                @Override
                public void run() {
                    loadTrack(toLoad);
                }
            });
        } catch (Throwable t) {
            Log.w(TAG, "bgm rotate rejected", t);
        }
        Log.i(TAG, "BGM_ROTATE " + toLoad + " " + Synth.trackName(toLoad));
    }

    private boolean assetExists(String path) {
        if (app == null) return false;
        java.io.InputStream in = null;
        try {
            in = app.getAssets().open(path);
            return true;
        } catch (Throwable t) {
            return false;
        } finally {
            if (in != null) {
                try {
                    in.close();
                } catch (Throwable ignored) {
                }
            }
        }
    }

    @SuppressWarnings("deprecation")
    private void loadSoundPool(File dir) {
        SoundPool pool = null;
        try {
            AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_GAME)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build();
            pool = new SoundPool.Builder()
                    .setMaxStreams(STREAM_MAX)
                    .setAudioAttributes(attrs)
                    .build();
            final int expected = Synth.SFX_NAMES.length;
            final AtomicInteger loaded = new AtomicInteger();
            pool.setOnLoadCompleteListener(new SoundPool.OnLoadCompleteListener() {
                @Override
                public void onLoadComplete(SoundPool sp, int sampleId, int status) {
                    if (loaded.incrementAndGet() >= expected) sfxReady = true;
                }
            });
            Map<String, Integer> ids = new HashMap<>();
            int assetCount = 0;
            for (String name : Synth.SFX_NAMES) {
                int id = 0;
                String assetPath = "audio/" + name + ".ogg";
                if (assetExists(assetPath)) {
                    AssetFileDescriptor afd = null;
                    try {
                        afd = app.getAssets().openFd(assetPath);
                        id = pool.load(afd, 1);
                        if (id != 0) assetCount++;
                    } catch (Throwable t) {
                        Log.w(TAG, "asset sfx failed: " + name, t);
                    } finally {
                        if (afd != null) {
                            try {
                                afd.close();
                            } catch (Throwable ignored) {
                            }
                        }
                    }
                }
                if (id == 0) {
                    id = pool.load(new File(dir, name + ".wav").getAbsolutePath(), 1);
                }
                if (id != 0) ids.put(name, id);
            }
            Log.i(TAG, "SFX_ASSETS " + assetCount + "/" + expected);
            synchronized (lock) {
                if (released) {
                    pool.release();
                    return;
                }
                soundPool = pool;
                soundIds = ids;
            }
        } catch (Throwable t) {
            if (pool != null) {
                try {
                    pool.release();
                } catch (Throwable ignored) {
                }
            }
            Log.w(TAG, "SoundPool unavailable", t);
        }
    }

    // ------------------------------------------------------------------ BGM

    private boolean createBgmTrackLocked() {
        if (bgmTrack != null) return true;
        try {
            int min = AudioTrack.getMinBufferSize(
                    Synth.BGM_RATE, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT);
            if (min <= 0) min = 16384;
            int bufferBytes = Math.max(min * 4, 16384);
            bufferBytes = (bufferBytes / 4) * 4;

            AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_GAME)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build();
            AudioFormat format = new AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(Synth.BGM_RATE)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build();
            AudioTrack track = new AudioTrack.Builder()
                    .setAudioAttributes(attrs)
                    .setAudioFormat(format)
                    .setTransferMode(AudioTrack.MODE_STREAM)
                    .setBufferSizeInBytes(bufferBytes)
                    .build();
            if (track.getState() != AudioTrack.STATE_INITIALIZED) {
                track.release();
                return false;
            }
            appliedGain = musicGainLocked();
            track.setVolume(appliedGain);
            bgmTrack = track;
            return true;
        } catch (Throwable t) {
            Log.w(TAG, "AudioTrack unavailable", t);
            return false;
        }
    }

    private void startBgmLocked() {
        if (released || bgmTrack == null || bgmPcm == null) return;
        if (bgmPlaying) {
            try {
                if (bgmTrack.getPlayState() != AudioTrack.PLAYSTATE_PLAYING) bgmTrack.play();
            } catch (Throwable ignored) {
            }
            return;
        }
        ensurePumpLocked();
        try {
            bgmTrack.play();
            bgmPlaying = true;
            lock.notifyAll();
        } catch (Throwable t) {
            bgmPlaying = false;
            Log.w(TAG, "bgm start failed", t);
        }
    }

    private void ensurePumpLocked() {
        if (released || bgmPump != null) return;
        bgmPump = new Thread(new Runnable() {
            @Override
            public void run() {
                pumpLoop();
            }
        }, "shooter-audio-bgm");
        bgmPump.setDaemon(true);
        bgmPump.start();
    }

    private void applyMusicVolumeLocked() {
        if (bgmTrack != null) {
            try {
                appliedGain = musicGainLocked();
                bgmTrack.setVolume(appliedGain);
            } catch (Throwable ignored) {
            }
        }
    }

    /** Feeds the looping PCM into AudioTrack; mixes the 1.2 s crossfade on the fly. */
    private void pumpLoop() {
        while (true) {
            short[] data;
            AudioTrack track;
            int offset;
            int session;
            short[] fade;
            int fadeOff;
            int fadeRem;
            int fadeTot;
            synchronized (lock) {
                while (!released && (!bgmPlaying || bgmPcm == null || bgmTrack == null)) {
                    try {
                        lock.wait();
                    } catch (InterruptedException e) {
                        if (released) return;
                    }
                }
                if (released) return;
                data = bgmPcm;
                track = bgmTrack;
                offset = bgmOffset >= data.length ? 0 : bgmOffset;
                session = bgmSession;
                fade = fadePcm;
                fadeOff = fadeOffset;
                fadeRem = fadeRemaining;
                fadeTot = fadeTotal;
            }

            int chunk = Math.min(WRITE_CHUNK, data.length - offset);
            int written;
            boolean mixing = fade != null && fade.length > 0 && fadeRem > 0 && fadeTot > 0;
            try {
                if (mixing) {
                    short[] out = new short[chunk];
                    int fo = fadeOff % fade.length;
                    for (int i = 0; i < chunk; i++) {
                        float t = (fadeTot - fadeRem + i) / (float) fadeTot;
                        if (t < 0f) t = 0f;
                        if (t > 1f) t = 1f;
                        float oldV = fade[fo];
                        float newV = data[offset + i];
                        out[i] = (short) (oldV * (1f - t) + newV * t);
                        fo++;
                        if (fo >= fade.length) fo = 0;
                    }
                    written = track.write(out, 0, chunk, AudioTrack.WRITE_BLOCKING);
                } else {
                    written = track.write(data, offset, chunk, AudioTrack.WRITE_BLOCKING);
                }
            } catch (Throwable t) {
                written = -1;
            }

            synchronized (lock) {
                if (written > 0 && session == bgmSession && !released) {
                    if (mixing) {
                        fadeRemaining = Math.max(0, fadeRemaining - written);
                        fadeOffset = (fadeOffset + written) % fade.length;
                        if (fadeRemaining == 0) fadePcm = null;
                    }
                    int next = offset + written;
                    if (next >= data.length && playlistEnabled && data == bgmPcm
                            && fadeRemaining <= 0) {
                        advancePlaylistLocked(currentTrack);
                    } else {
                        bgmOffset = next >= data.length ? next - data.length : next;
                        if (next >= data.length) {
                            bgmLoops++;
                            if (zoneMode) {
                                Log.i(TAG, "BGM_LOOP track=" + bgmLoadedTrack
                                        + " loops=" + bgmLoops);
                            }
                        }
                    }
                }
                if (written <= 0 && !released) {
                    // do not spin if the audio server rejects data temporarily
                    try {
                        lock.wait(20);
                    } catch (InterruptedException e) {
                        if (released) return;
                    }
                }
            }
        }
    }

    // ------------------------------------------------------------------ misc

    private void rememberStream(int stream) {
        synchronized (streamLock) {
            activeStreams[streamCursor] = stream;
            streamCursor = (streamCursor + 1) % activeStreams.length;
        }
    }

    private float loadVolume(String key, float def) {
        try {
            if (prefs == null) return def;
            return clamp(prefs.getFloat(key, def));
        } catch (Throwable t) {
            return def;
        }
    }

    private void saveVolume(String key, float value) {
        try {
            if (prefs != null) {
                prefs.edit().putFloat(key, value).apply();
            }
        } catch (Throwable ignored) {
        }
    }

    private static float clamp(float v) {
        if (v < 0f) return 0f;
        if (v > 1f) return 1f;
        return v;
    }

    // ==================================================================
    // Synth: every audio parameter lives here. Pure Java, no assets.
    // ==================================================================
    static final class Synth {

        static final int RATE = 44100;       // SFX WAVs (as required)
        static final int BGM_RATE = 22050;   // full-band music bed
        static final int VERSION = 4;        // bump forces the on-device pack to regenerate

        /**
         * R119：36 条音效 + R170 切水果爆炸 1 条（末尾 explode，前 36 索引不变）。前 8 条名字/时长不许动；
         * 中间 28 条是射击游戏新增（武器族、命中反馈、盲盒、宠物、植物、天气、UI）。
         */
        static final String[] SFX_NAMES = {
                "shoot", "hit", "diamond", "click", "ult", "win", "lose", "boss",
                "shoot_energy", "shoot_bomb", "shoot_ice", "shoot_poison",
                "shoot_flame", "shoot_lightning", "shoot_mine",
                "crit", "elite_kill", "coin",
                "box_bronze", "box_silver", "box_gold", "lucky_bag",
                "portal", "pet_hurt", "pet_revive", "plant_shoot",
                "zombie_growl", "charm_proc", "thunder", "rain",
                "heal", "boss_warn", "level_up", "shop_buy",
                "rescue", "weapon_switch", "explode"
        };
        static final float[] SFX_SECONDS = {
                0.08f, 0.06f, 0.18f, 0.05f, 0.90f, 1.60f, 1.20f, 0.70f,
                0.10f, 0.16f, 0.12f, 0.18f, 0.22f, 0.14f, 0.10f,
                0.16f, 0.40f, 0.14f,
                0.30f, 0.36f, 0.60f, 0.50f,
                0.45f, 0.18f, 0.60f, 0.10f,
                0.45f, 0.35f, 1.20f, 1.80f,
                0.30f, 0.90f, 0.70f, 0.25f,
                0.60f, 0.15f, 0.45f
        };
        /** Per-effect loudness, so "win" is bigger than "click" even after normalising. */
        static final float[] SFX_PEAK = {
                0.45f, 0.50f, 0.60f, 0.35f, 0.80f, 0.85f, 0.65f, 0.80f,
                0.45f, 0.55f, 0.45f, 0.42f, 0.48f, 0.48f, 0.40f,
                0.60f, 0.75f, 0.50f,
                0.60f, 0.65f, 0.80f, 0.70f,
                0.60f, 0.50f, 0.70f, 0.40f,
                0.45f, 0.60f, 0.70f, 0.35f,
                0.50f, 0.80f, 0.75f, 0.55f,
                0.70f, 0.45f, 0.85f
        };

        // ---- BGM: five distinct seamless loops ---------------------------
        static final String[] TRACK_NAMES = {
                "音乐盒", "森林圆舞", "星空", "小进行曲", "极速赛道"
        };
        /** R119：10 个场景各一条 30–50 秒循环，排在五首通用曲之后（索引 5..14）。 */
        static final String[] ZONE_NAMES = {
                "糖果花园", "果冻仓库", "甜品屋", "星焰城", "森林营地",
                "阳光沙滩", "溪水山谷", "山地公路", "沙漠遗迹", "火山骷髅山"
        };
        static final int ZONE_TRACK_BASE = TRACK_NAMES.length;
        static final float BGM_PEAK = 0.50f;  // headroom for the default 0.55 volume

        /** One song: tempo, harmony, melody, instruments, drum style and echo. */
        static final class TrackCfg {
            final int bpm;
            final int beats;
            final int bars;
            final int[][] chords;
            final int[] bass;
            final int[][] melody;
            final Timbre lead;
            final Timbre sparkle;
            final Timbre box;
            final Timbre pad;
            final Timbre bassTimbre;
            final float leadGain;
            final float leadSec;
            final float sparkleGain;
            final float sparkleSec;
            final float boxGain;
            final int boxEvery;
            final float padGain;
            final float bassGain;
            final float reverbWet;
            final int drum;          // 0 music-box  1 waltz  2 ambient  3 march  4 race
            final boolean bassEighths;

            TrackCfg(int bpm, int beats, int bars, int[][] chords, int[] bass,
                     int[][] melody, Timbre lead, float leadGain, float leadSec,
                     Timbre sparkle, float sparkleGain, float sparkleSec,
                     Timbre box, float boxGain, int boxEvery,
                     Timbre pad, float padGain, Timbre bassTimbre, float bassGain,
                     int drum, boolean bassEighths, float reverbWet) {
                this.bpm = bpm;
                this.beats = beats;
                this.bars = bars;
                this.chords = chords;
                this.bass = bass;
                this.melody = melody;
                this.lead = lead;
                this.leadGain = leadGain;
                this.leadSec = leadSec;
                this.sparkle = sparkle;
                this.sparkleGain = sparkleGain;
                this.sparkleSec = sparkleSec;
                this.box = box;
                this.boxGain = boxGain;
                this.boxEvery = boxEvery;
                this.pad = pad;
                this.padGain = padGain;
                this.bassTimbre = bassTimbre;
                this.bassGain = bassGain;
                this.drum = drum;
                this.bassEighths = bassEighths;
                this.reverbWet = reverbWet;
            }
        }

        // ---- track 0 音乐盒: warm 90 BPM, 12 bars = 32 s, C major ----
        /** I - vi - IV - V twice, then a final I so the loop resolves. */
        static final int[][] T0_CHORDS = {
                {60, 64, 67}, {57, 60, 64}, {53, 57, 60}, {55, 59, 62},
                {60, 64, 67}, {57, 60, 64}, {53, 57, 60}, {55, 59, 62},
                {60, 64, 67}, {57, 60, 64}, {53, 57, 60}, {60, 64, 67}
        };
        static final int[] T0_BASS = {
                48, 45, 41, 43, 48, 45, 41, 43, 48, 45, 41, 48
        };
        /** Eight eighth notes per bar; 0 = rest. C pentatonic: C D E G A. */
        static final int[][] T0_MELODY = {
                {72, 76, 79, 76, 81, 79, 76, 0},
                {69, 72, 76, 72, 79, 76, 72, 0},
                {69, 72, 74, 76, 79, 76, 74, 0},
                {74, 76, 79, 81, 79, 76, 74, 0},
                {72, 76, 79, 84, 81, 79, 76, 0},
                {69, 72, 76, 79, 76, 74, 72, 0},
                {69, 72, 74, 76, 74, 72, 69, 0},
                {74, 76, 79, 76, 74, 72, 74, 0},
                {76, 79, 84, 81, 79, 76, 72, 0},
                {72, 76, 79, 76, 74, 72, 69, 0},
                {72, 74, 76, 79, 76, 74, 72, 0},
                {72, 76, 79, 84, 81, 79, 76, 0}
        };

        // ---- track 1 森林圆舞: 120 BPM waltz, 16 bars = 24 s, G major ----
        static final int[][] T1_CHORDS = {
                {55, 59, 62}, {52, 55, 59}, {48, 52, 55}, {50, 54, 57},
                {55, 59, 62}, {52, 55, 59}, {48, 52, 55}, {50, 54, 57},
                {55, 59, 62}, {52, 55, 59}, {48, 52, 55}, {50, 54, 57},
                {55, 59, 62}, {52, 55, 59}, {48, 52, 55}, {50, 54, 57}
        };
        static final int[] T1_BASS = {
                43, 40, 36, 38, 43, 40, 36, 38,
                43, 40, 36, 38, 43, 40, 36, 38
        };
        /** Six slots per 3/4 bar (two per beat); G pentatonic. */
        static final int[][] T1_MELODY = {
                {79, 0, 74, 76, 0, 74}, {71, 0, 69, 0, 67, 0},
                {72, 0, 76, 0, 74, 0}, {74, 0, 71, 0, 69, 0},
                {79, 0, 81, 0, 79, 76}, {74, 0, 71, 0, 67, 0},
                {72, 0, 76, 0, 79, 0}, {74, 0, 69, 0, 74, 0},
                {79, 0, 74, 76, 0, 74}, {71, 0, 69, 0, 71, 0},
                {72, 0, 76, 0, 74, 0}, {74, 0, 78, 0, 76, 0},
                {79, 0, 81, 0, 83, 0}, {81, 0, 79, 0, 76, 0},
                {76, 0, 74, 0, 72, 0}, {74, 0, 71, 0, 69, 0}
        };

        // ---- track 2 星空: 72 BPM ambient, 12 bars = 40 s, A minor ----
        static final int[][] T2_CHORDS = {
                {57, 60, 64}, {53, 57, 60}, {48, 52, 55}, {55, 59, 62},
                {57, 60, 64}, {53, 57, 60}, {48, 52, 55}, {55, 59, 62},
                {57, 60, 64}, {53, 57, 60}, {48, 52, 55}, {55, 59, 62}
        };
        static final int[] T2_BASS = {
                45, 41, 36, 43, 45, 41, 36, 43, 45, 41, 36, 43
        };
        /** Sparse high bells over long chords; 8 slots per bar. */
        static final int[][] T2_MELODY = {
                {76, 0, 0, 0, 79, 0, 0, 0}, {72, 0, 0, 0, 77, 0, 0, 0},
                {76, 0, 0, 0, 72, 0, 0, 0}, {74, 0, 0, 0, 71, 0, 0, 0},
                {79, 0, 0, 0, 84, 0, 0, 0}, {81, 0, 0, 0, 77, 0, 0, 0},
                {76, 0, 0, 0, 72, 0, 0, 0}, {74, 0, 0, 0, 79, 0, 0, 0},
                {76, 0, 0, 0, 79, 0, 0, 0}, {72, 0, 0, 0, 77, 0, 0, 0},
                {76, 0, 0, 0, 81, 0, 0, 0}, {79, 0, 0, 0, 74, 0, 0, 0}
        };

        // ---- track 3 小进行曲: 132 BPM, 12 bars = 22 s, C major ----
        static final int[][] T3_CHORDS = {
                {60, 64, 67}, {55, 59, 62}, {57, 60, 64}, {53, 57, 60},
                {60, 64, 67}, {55, 59, 62}, {57, 60, 64}, {53, 57, 60},
                {60, 64, 67}, {55, 59, 62}, {57, 60, 64}, {55, 59, 62}
        };
        static final int[] T3_BASS = {
                48, 43, 45, 41, 48, 43, 45, 41, 48, 43, 45, 43
        };
        static final int[][] T3_MELODY = {
                {72, 0, 76, 0, 79, 0, 76, 0}, {74, 0, 71, 0, 67, 0, 71, 0},
                {72, 0, 76, 0, 81, 0, 79, 0}, {77, 0, 72, 0, 69, 0, 72, 0},
                {79, 0, 79, 76, 72, 0, 76, 0}, {74, 0, 74, 71, 67, 0, 71, 0},
                {76, 0, 79, 0, 84, 0, 81, 0}, {77, 0, 76, 0, 72, 0, 0, 0},
                {72, 76, 79, 0, 84, 0, 79, 0}, {74, 71, 67, 0, 71, 0, 74, 0},
                {76, 0, 72, 0, 76, 0, 79, 0}, {74, 0, 71, 0, 69, 0, 0, 0}
        };

        // ---- track 4 极速赛道: 152 BPM, 12 bars = 19 s, E minor ----
        static final int[][] T4_CHORDS = {
                {52, 55, 59}, {48, 52, 55}, {55, 59, 62}, {50, 54, 57},
                {52, 55, 59}, {48, 52, 55}, {55, 59, 62}, {50, 54, 57},
                {52, 55, 59}, {48, 52, 55}, {55, 59, 62}, {50, 54, 57}
        };
        static final int[] T4_BASS = {
                40, 36, 43, 38, 40, 36, 43, 38, 40, 36, 43, 38
        };
        static final int[][] T4_MELODY = {
                {76, 74, 71, 74, 76, 71, 74, 67}, {76, 74, 72, 74, 76, 79, 76, 72},
                {74, 71, 67, 71, 74, 79, 74, 71}, {69, 71, 74, 78, 76, 74, 71, 69},
                {76, 79, 83, 79, 76, 74, 71, 74}, {79, 76, 72, 76, 79, 84, 79, 76},
                {83, 79, 74, 79, 83, 86, 83, 79}, {81, 78, 74, 78, 81, 84, 81, 78},
                {76, 0, 74, 0, 71, 0, 74, 0}, {72, 0, 76, 0, 79, 0, 76, 0},
                {74, 0, 79, 0, 83, 0, 79, 0}, {78, 0, 81, 0, 84, 0, 78, 0}
        };

        // ---- R119 zone tracks: 8-bar harmony/melody cells, looped over 16 bars ----
        // 1 糖果花园：C 大调，104 BPM，音乐盒轻快童话
        static final int[][] Z0_CHORDS = {
                {60, 64, 67}, {55, 59, 62}, {57, 60, 64}, {53, 57, 60},
                {60, 64, 67}, {55, 59, 62}, {57, 60, 64}, {53, 57, 60}
        };
        static final int[] Z0_BASS = {48, 43, 45, 41, 48, 43, 45, 41};
        static final int[][] Z0_MELODY = {
                {72, 76, 79, 76, 81, 79, 76, 0}, {74, 71, 67, 71, 74, 79, 74, 0},
                {72, 76, 79, 76, 74, 72, 69, 0}, {69, 72, 74, 76, 72, 74, 71, 0},
                {76, 79, 84, 81, 79, 76, 72, 0}, {74, 79, 83, 79, 74, 71, 67, 0},
                {72, 76, 79, 81, 79, 76, 74, 0}, {74, 72, 69, 72, 74, 76, 72, 0}
        };
        // 2 果冻仓库：F 大调，120 BPM，弹跳八分音符
        static final int[][] Z1_CHORDS = {
                {65, 69, 72}, {62, 65, 69}, {58, 62, 65}, {60, 64, 67},
                {65, 69, 72}, {62, 65, 69}, {58, 62, 65}, {60, 64, 67}
        };
        static final int[] Z1_BASS = {41, 38, 34, 36, 41, 38, 34, 36};
        static final int[][] Z1_MELODY = {
                {72, 0, 77, 0, 81, 0, 77, 0}, {74, 0, 69, 0, 74, 0, 77, 0},
                {70, 0, 74, 0, 77, 0, 74, 0}, {72, 0, 76, 0, 79, 0, 76, 0},
                {77, 0, 81, 0, 84, 0, 81, 0}, {74, 0, 77, 0, 74, 0, 69, 0},
                {70, 0, 74, 0, 77, 0, 79, 0}, {72, 76, 79, 76, 72, 0, 67, 0}
        };
        // 3 甜品屋：D 大调，86 BPM，暖钟 + 长音
        static final int[][] Z2_CHORDS = {
                {62, 66, 69}, {59, 62, 66}, {55, 59, 62}, {57, 61, 64},
                {62, 66, 69}, {59, 62, 66}, {55, 59, 62}, {57, 61, 64}
        };
        static final int[] Z2_BASS = {38, 35, 31, 33, 38, 35, 31, 33};
        static final int[][] Z2_MELODY = {
                {74, 0, 78, 0, 81, 0, 78, 0}, {74, 0, 71, 0, 66, 0, 71, 0},
                {74, 0, 79, 0, 83, 0, 79, 0}, {76, 0, 73, 0, 69, 0, 73, 0},
                {78, 0, 81, 0, 86, 0, 81, 0}, {79, 0, 74, 0, 71, 0, 74, 0},
                {74, 0, 78, 0, 81, 0, 83, 0}, {81, 0, 76, 0, 73, 0, 69, 0}
        };
        // 4 星焰城：A 小调，126 BPM，电子琶音
        static final int[][] Z3_CHORDS = {
                {57, 60, 64}, {53, 57, 60}, {48, 52, 55}, {55, 59, 62},
                {57, 60, 64}, {53, 57, 60}, {48, 52, 55}, {55, 59, 62}
        };
        static final int[] Z3_BASS = {45, 41, 36, 43, 45, 41, 36, 43};
        static final int[][] Z3_MELODY = {
                {69, 72, 76, 72, 81, 76, 72, 76}, {65, 69, 72, 69, 77, 72, 69, 72},
                {67, 72, 76, 72, 79, 76, 72, 67}, {71, 74, 79, 74, 83, 79, 74, 71},
                {81, 76, 72, 76, 84, 81, 76, 72}, {77, 72, 69, 72, 81, 77, 72, 69},
                {79, 76, 72, 67, 76, 72, 67, 72}, {83, 79, 74, 79, 86, 83, 79, 74}
        };
        // 5 森林营地：G 大调五声，96 BPM，木琴 + 风声
        static final int[][] Z4_CHORDS = {
                {55, 59, 62}, {52, 55, 59}, {48, 52, 55}, {50, 54, 57},
                {55, 59, 62}, {52, 55, 59}, {48, 52, 55}, {50, 54, 57}
        };
        static final int[] Z4_BASS = {43, 40, 36, 38, 43, 40, 36, 38};
        static final int[][] Z4_MELODY = {
                {74, 0, 79, 81, 79, 0, 74, 0}, {76, 0, 72, 74, 72, 0, 67, 0},
                {72, 0, 76, 79, 76, 0, 72, 0}, {74, 0, 78, 81, 78, 0, 74, 0},
                {79, 0, 83, 86, 83, 0, 79, 0}, {81, 0, 76, 72, 76, 0, 79, 0},
                {79, 0, 76, 74, 72, 0, 74, 0}, {74, 0, 71, 74, 79, 0, 74, 0}
        };
        // 6 阳光沙滩：C 大调，108 BPM，尤克里里拨弦
        static final int[][] Z5_CHORDS = {
                {60, 64, 67}, {57, 60, 64}, {53, 57, 60}, {55, 59, 62},
                {60, 64, 67}, {57, 60, 64}, {53, 57, 60}, {55, 59, 62}
        };
        static final int[] Z5_BASS = {48, 45, 41, 43, 48, 45, 41, 43};
        static final int[][] Z5_MELODY = {
                {72, 76, 79, 76, 72, 76, 79, 76}, {69, 72, 76, 72, 69, 72, 76, 72},
                {69, 72, 77, 72, 69, 72, 77, 72}, {71, 74, 79, 74, 71, 74, 79, 74},
                {76, 79, 84, 79, 76, 79, 84, 79}, {72, 76, 81, 76, 72, 76, 81, 76},
                {77, 81, 84, 81, 77, 81, 84, 81}, {79, 83, 86, 83, 79, 83, 79, 0}
        };
        // 7 溪水山谷：E 小调，84 BPM，钢琴 + 水声留白（16 小节 ≈ 45.7 秒）
        static final int[][] Z6_CHORDS = {
                {52, 55, 59}, {48, 52, 55}, {55, 59, 62}, {50, 54, 57},
                {52, 55, 59}, {48, 52, 55}, {55, 59, 62}, {50, 54, 57}
        };
        static final int[] Z6_BASS = {40, 36, 43, 38, 40, 36, 43, 38};
        static final int[][] Z6_MELODY = {
                {76, 0, 0, 79, 0, 76, 0, 0}, {72, 0, 76, 0, 0, 79, 0, 0},
                {74, 0, 0, 79, 0, 74, 0, 0}, {71, 0, 74, 0, 0, 78, 0, 0},
                {79, 0, 0, 83, 0, 79, 0, 0}, {81, 0, 76, 0, 0, 72, 0, 0},
                {79, 0, 0, 74, 0, 79, 0, 0}, {78, 0, 74, 0, 0, 71, 0, 0}
        };
        // 8 山地公路：E 大调，134 BPM，轻摇滚推进
        static final int[][] Z7_CHORDS = {
                {52, 56, 59}, {59, 63, 66}, {49, 52, 56}, {45, 49, 52},
                {52, 56, 59}, {59, 63, 66}, {49, 52, 56}, {45, 49, 52}
        };
        static final int[] Z7_BASS = {40, 47, 37, 33, 40, 47, 37, 33};
        static final int[][] Z7_MELODY = {
                {76, 0, 76, 79, 83, 0, 79, 76}, {83, 0, 79, 76, 71, 0, 76, 0},
                {76, 0, 73, 76, 80, 0, 76, 73}, {76, 0, 72, 76, 81, 0, 76, 72},
                {83, 0, 86, 83, 79, 0, 76, 79}, {83, 0, 79, 76, 71, 0, 68, 71},
                {80, 0, 76, 73, 68, 0, 73, 76}, {76, 0, 72, 69, 76, 0, 81, 0}
        };
        // 9 沙漠遗迹：D 弗里几亚属音，104 BPM，异域鼓点
        static final int[][] Z8_CHORDS = {
                {50, 53, 57}, {46, 50, 53}, {43, 46, 50}, {45, 49, 52},
                {50, 53, 57}, {46, 50, 53}, {43, 46, 50}, {45, 49, 52}
        };
        static final int[] Z8_BASS = {38, 34, 31, 33, 38, 34, 31, 33};
        static final int[][] Z8_MELODY = {
                {74, 0, 75, 77, 0, 74, 0, 70}, {74, 0, 70, 69, 0, 65, 0, 70},
                {67, 0, 70, 74, 0, 70, 67, 0}, {73, 0, 76, 81, 0, 76, 73, 0},
                {79, 0, 75, 74, 0, 70, 0, 74}, {74, 0, 70, 69, 0, 65, 0, 62},
                {67, 0, 70, 74, 0, 77, 0, 74}, {73, 0, 69, 64, 0, 69, 0, 73}
        };
        // 10 火山骷髅山：C 小调，88 BPM，低鼓 + 合唱垫（可爱不恐怖）
        static final int[][] Z9_CHORDS = {
                {48, 51, 55}, {44, 48, 51}, {51, 55, 58}, {46, 50, 53},
                {48, 51, 55}, {44, 48, 51}, {51, 55, 58}, {46, 50, 53}
        };
        static final int[] Z9_BASS = {36, 32, 39, 34, 36, 32, 39, 34};
        static final int[][] Z9_MELODY = {
                {72, 0, 0, 75, 0, 72, 0, 0}, {68, 0, 72, 0, 0, 75, 0, 0},
                {70, 0, 0, 75, 0, 70, 0, 0}, {70, 0, 74, 0, 0, 77, 0, 0},
                {75, 0, 0, 79, 0, 75, 0, 0}, {72, 0, 68, 0, 0, 63, 0, 0},
                {70, 0, 75, 0, 0, 70, 0, 0}, {74, 0, 70, 0, 0, 67, 0, 0}
        };

        // ---- Timbre building blocks -------------------------------------

        static final class Timbre {
            final int kind;
            final float[] partials;
            final float attack;
            final float release;
            final float decayPerSec;

            Timbre(int kind, float[] partials, float decayPerSec, float attackSec, float releaseSec) {
                this.kind = kind;
                this.partials = partials;
                this.attack = attackSec;
                this.release = releaseSec;
                this.decayPerSec = decayPerSec;
            }
        }

        // v2 timbres: the tone is a stack of partials, not one sine. PLUCK/FM_BELL are
        // rendered by their own generators (kind 4/5) further down.
        static final Timbre MUSIC_BOX = new Timbre(0, new float[]{1f, 0.34f, 0.14f, 0.055f}, 2.4f, 0.004f, 0.10f);
        static final Timbre BELL = new Timbre(1, new float[]{1f, 0.42f, 0.20f, 0.09f, 0.04f}, 5.5f, 0.001f, 0.04f);
        static final Timbre PAD = new Timbre(2, new float[]{1f, 0.55f, 0.34f, 0.22f, 0.14f, 0.09f}, 0.20f, 0.22f, 0.50f);
        static final Timbre BASS = new Timbre(3, new float[]{1f, 0.30f, 0.12f}, 0.36f, 0.02f, 0.28f);
        static final Timbre PLUCK = new Timbre(4, new float[]{1f}, 0.0f, 0.002f, 0.05f);
        static final Timbre FM_BELL = new Timbre(5, new float[]{1f}, 3.8f, 0.001f, 0.06f);
        /** Soft detuned-saw bed for chords (kind 6 = additive saw + chorus). */
        static final Timbre SAW_PAD = new Timbre(6, new float[]{1f, 0.5f, 0.33f, 0.25f, 0.2f, 0.16f}, 0.18f, 0.30f, 0.70f);

        // ---- per-track recipes (built after the timbres they reference) ----
        static final TrackCfg[] TRACKS = {
                new TrackCfg(90, 4, 12, T0_CHORDS, T0_BASS, T0_MELODY,
                        PLUCK, 0.345f, 0.85f, FM_BELL, 0.045f, 0.40f,
                        MUSIC_BOX, 0.0248f, 2, SAW_PAD, 0.061f, BASS, 0.15f,
                        0, false, 0.20f),
                new TrackCfg(120, 3, 16, T1_CHORDS, T1_BASS, T1_MELODY,
                        PLUCK, 0.32f, 0.70f, BELL, 0.05f, 0.50f,
                        MUSIC_BOX, 0.020f, 3, PAD, 0.11f, BASS, 0.14f,
                        1, false, 0.26f),
                new TrackCfg(72, 4, 12, T2_CHORDS, T2_BASS, T2_MELODY,
                        FM_BELL, 0.30f, 2.20f, FM_BELL, 0.05f, 2.40f,
                        MUSIC_BOX, 0.020f, 4, SAW_PAD, 0.13f, BASS, 0.12f,
                        2, false, 0.42f),
                new TrackCfg(132, 4, 12, T3_CHORDS, T3_BASS, T3_MELODY,
                        PLUCK, 0.34f, 0.42f, BELL, 0.05f, 0.30f,
                        MUSIC_BOX, 0f, 0, PAD, 0.10f, BASS, 0.16f,
                        3, true, 0.14f),
                new TrackCfg(152, 4, 12, T4_CHORDS, T4_BASS, T4_MELODY,
                        PLUCK, 0.33f, 0.30f, FM_BELL, 0.04f, 0.22f,
                        MUSIC_BOX, 0f, 0, SAW_PAD, 0.10f, BASS, 0.19f,
                        4, true, 0.12f),
                // ---- R119：10 区 BGM（索引 5..14），每区独立调式/速度/音色/鼓型 ----
                new TrackCfg(104, 4, 16, Z0_CHORDS, Z0_BASS, Z0_MELODY,
                        PLUCK, 0.30f, 0.55f, FM_BELL, 0.05f, 0.35f,
                        MUSIC_BOX, 0.020f, 2, SAW_PAD, 0.07f, BASS, 0.15f,
                        0, false, 0.20f),
                new TrackCfg(120, 4, 16, Z1_CHORDS, Z1_BASS, Z1_MELODY,
                        PLUCK, 0.30f, 0.22f, BELL, 0.05f, 0.20f,
                        MUSIC_BOX, 0f, 0, PAD, 0.07f, BASS, 0.14f,
                        3, true, 0.16f),
                new TrackCfg(86, 4, 16, Z2_CHORDS, Z2_BASS, Z2_MELODY,
                        FM_BELL, 0.32f, 1.60f, BELL, 0.04f, 0.80f,
                        MUSIC_BOX, 0.018f, 4, SAW_PAD, 0.12f, BASS, 0.13f,
                        1, false, 0.32f),
                new TrackCfg(126, 4, 16, Z3_CHORDS, Z3_BASS, Z3_MELODY,
                        PLUCK, 0.30f, 0.20f, FM_BELL, 0.06f, 0.15f,
                        MUSIC_BOX, 0f, 0, SAW_PAD, 0.08f, BASS, 0.17f,
                        4, true, 0.10f),
                new TrackCfg(96, 4, 16, Z4_CHORDS, Z4_BASS, Z4_MELODY,
                        PLUCK, 0.28f, 0.45f, FM_BELL, 0.04f, 0.30f,
                        MUSIC_BOX, 0.016f, 2, PAD, 0.10f, BASS, 0.13f,
                        0, false, 0.28f),
                new TrackCfg(108, 4, 16, Z5_CHORDS, Z5_BASS, Z5_MELODY,
                        PLUCK, 0.26f, 0.25f, BELL, 0.05f, 0.25f,
                        MUSIC_BOX, 0f, 0, PAD, 0.07f, BASS, 0.15f,
                        1, true, 0.18f),
                new TrackCfg(84, 4, 16, Z6_CHORDS, Z6_BASS, Z6_MELODY,
                        FM_BELL, 0.28f, 1.80f, BELL, 0.05f, 1.50f,
                        MUSIC_BOX, 0f, 0, SAW_PAD, 0.14f, BASS, 0.11f,
                        2, false, 0.38f),
                new TrackCfg(134, 4, 20, Z7_CHORDS, Z7_BASS, Z7_MELODY,
                        PLUCK, 0.32f, 0.25f, FM_BELL, 0.05f, 0.15f,
                        MUSIC_BOX, 0f, 0, SAW_PAD, 0.08f, BASS, 0.18f,
                        3, true, 0.10f),
                new TrackCfg(104, 4, 16, Z8_CHORDS, Z8_BASS, Z8_MELODY,
                        PLUCK, 0.28f, 0.35f, FM_BELL, 0.05f, 0.40f,
                        MUSIC_BOX, 0f, 0, SAW_PAD, 0.10f, BASS, 0.17f,
                        5, false, 0.30f),
                new TrackCfg(88, 4, 16, Z9_CHORDS, Z9_BASS, Z9_MELODY,
                        FM_BELL, 0.26f, 2.00f, BELL, 0.04f, 1.20f,
                        MUSIC_BOX, 0.018f, 4, SAW_PAD, 0.13f, BASS, 0.16f,
                        6, false, 0.40f)
        };

        static TrackCfg cfg(int track) {
            return track < 0 || track >= TRACKS.length ? TRACKS[0] : TRACKS[track];
        }

        static String trackName(int track) {
            if (track >= ZONE_TRACK_BASE && track < ZONE_TRACK_BASE + ZONE_NAMES.length) {
                return ZONE_NAMES[track - ZONE_TRACK_BASE];
            }
            return TRACK_NAMES[track < 0 || track >= TRACK_NAMES.length ? 0 : track];
        }

        static String zoneName(int zone) {
            int z = ((zone - 1) % ZONE_NAMES.length + ZONE_NAMES.length) % ZONE_NAMES.length;
            return ZONE_NAMES[z];
        }

        static int barSamples(int track) {
            TrackCfg c = cfg(track);
            return Math.round(c.beats * 60f / c.bpm * BGM_RATE);
        }

        static int loopSamples(int track) {
            return barSamples(track) * cfg(track).bars;
        }

        static String bgmFileName(int track) {
            return "bgm_" + (track < 0 || track >= TRACKS.length ? 0 : track) + ".wav";
        }

        // ---- deterministic noise + filters (v2 layer for transients/air) ----
        private static int rng = 0x51ED270B;

        static float noise() {
            rng = rng * 1664525 + 1013904223;
            return (((rng >>> 8) & 0xFFFFFF) / 8388608f) - 1f;
        }

        static final class LP {
            private float y;
            float run(float x, float a) {
                y += a * (x - y);
                return y;
            }
        }

        static float lpfCoef(float hz, int rate) {
            return (float) (1.0 - Math.exp(-2.0 * Math.PI * hz / rate));
        }

        /** Cheap 4-comb feedback reverb; when loop=true the second pass makes the seam dry. */
        static void reverb(float[] buf, int rate, float wet, boolean loop) {
            int[] base = {1557, 1617, 1491, 1422};
            float[] out = new float[buf.length];
            int passes = loop ? 2 : 1;
            for (int pass = 0; pass < passes; pass++) {
                java.util.Arrays.fill(out, 0f);
                for (int d0 : base) {
                    int d = Math.max(16, Math.round(d0 * rate / 44100f));
                    float[] line = new float[d];
                    int idx = 0;
                    float filt = 0f;
                    for (int i = 0; i < buf.length; i++) {
                        float y = line[idx];
                        filt = y * 0.72f + filt * 0.28f;
                        line[idx] = buf[i] + filt * 0.78f;
                        idx++;
                        if (idx == d) idx = 0;
                        out[i] += y * 0.25f;
                    }
                }
            }
            for (int i = 0; i < buf.length; i++) {
                buf[i] = buf[i] + out[i] * wet;
            }
        }

        private static float[] pluckWave(int midi, int n, int rate, float damp) {
            double freq = 440.0 * Math.pow(2.0, (midi - 69) / 12.0);
            int period = Math.max(2, Math.round(rate / (float) freq));
            float[] line = new float[period];
            float prev = 0f;
            for (int i = 0; i < period; i++) {
                float x = noise();
                prev = prev * 0.35f + x * 0.65f;
                line[i] = prev;
            }
            float[] out = new float[n];
            int idx = 0;
            for (int i = 0; i < n; i++) {
                float y = line[idx];
                int next = idx + 1 == period ? 0 : idx + 1;
                line[idx] = (y + line[next]) * 0.5f * damp;
                idx = next;
                out[i] = y;
            }
            return out;
        }

        private static float[] fmBellWave(int midi, int n, int rate) {
            float[] out = new float[n];
            double f = 440.0 * Math.pow(2.0, (midi - 69) / 12.0);
            float carrier = 0f;
            float mod = 0f;
            float modStep = (float) (f * 3.01 / rate);
            float carStep = (float) (f / rate);
            float decayMul = (float) Math.exp(-3.8 / rate);
            float idxAmp = 2.4f;
            for (int i = 0; i < n; i++) {
                float a = i < 8 ? i / 8f : 1f;
                float r = i > n - 64 ? (n - i) / 64f : 1f;
                float v = sinTurns(carrier + idxAmp * sinTurns(mod));
                out[i] = v * a * Math.max(0f, r);
                mod += modStep;
                if (mod >= 1f) mod -= 1f;
                carrier += carStep;
                if (carrier >= 1f) carrier -= 1f;
                idxAmp *= decayMul;
            }
            return out;
        }

        // ---- fast sine lookup table (linear interpolation) --------------

        private static final int SIN_SIZE = 2048;
        private static final float[] SIN = new float[SIN_SIZE + 1];

        static {
            for (int i = 0; i <= SIN_SIZE; i++) {
                SIN[i] = (float) Math.sin(2.0 * Math.PI * i / SIN_SIZE);
            }
        }

        private static float sinTurns(float turns) {
            turns -= (int) turns;
            if (turns < 0f) turns += 1f;
            float x = turns * SIN_SIZE;
            int i = (int) x;
            if (i >= SIN_SIZE) i = SIN_SIZE - 1;
            float frac = x - i;
            return SIN[i] + (SIN[i + 1] - SIN[i]) * frac;
        }

        private static float wrap(float phase) {
            phase -= (float) ((int) phase);
            if (phase < 0f) phase += 1f;
            return phase;
        }

        private static float rampIn(float t, float seconds) {
            if (seconds <= 0f) return 1f;
            float v = t / seconds;
            return v >= 1f ? 1f : v;
        }

        private static float rampOut(int i, int n, float seconds) {
            if (seconds <= 0f) return 1f;
            int ramp = Math.max(1, Math.round(seconds * RATE));
            int left = n - 1 - i;
            return left >= ramp ? 1f : left / (float) ramp;
        }

        // ---- note rendering (cached: a note is rendered once, then mixed) ----

        private static final Map<Long, float[]> NOTES = new HashMap<>();

        static void clearCache() {
            NOTES.clear();
        }

        private static float[] noteWave(int midi, int n, Timbre timbre, int rate) {
            long key = ((long) timbre.kind << 52) | ((long) rate << 32)
                    | ((long) midi << 26) | n;
            float[] cached = NOTES.get(key);
            if (cached != null) return cached;

            if (timbre.kind == 4) {
                float[] w = pluckWave(midi, n, rate, 0.9965f);
                int fade = Math.max(1, Math.round(0.002f * rate));
                for (int i = 0; i < n; i++) {
                    float r = i > n - fade ? (n - i) / (float) fade : 1f;
                    w[i] *= (i < fade ? i / (float) fade : 1f) * r;
                }
                NOTES.put(key, w);
                return w;
            }
            if (timbre.kind == 5) {
                float[] w = fmBellWave(midi, n, rate);
                NOTES.put(key, w);
                return w;
            }

            float[] wave = new float[n];
            double freq = 440.0 * Math.pow(2.0, (midi - 69) / 12.0);
            int attackN = Math.max(1, Math.round(timbre.attack * rate));
            int releaseN = Math.max(1, Math.round(timbre.release * rate));
            int partials = timbre.partials.length;
            float[] phase = new float[partials];
            float[] step = new float[partials];
            boolean chorus = timbre.kind == 6;
            float[] phase2 = chorus ? new float[partials] : null;
            float[] step2 = chorus ? new float[partials] : null;
            for (int k = 0; k < partials; k++) {
                step[k] = (float) (freq * (k + 1) / rate);
                if (chorus) step2[k] = step[k] * 1.0042f;
            }

            float decayMul = (float) Math.exp(-timbre.decayPerSec / rate);
            float amp = 1f;
            for (int i = 0; i < n; i++) {
                float a = i < attackN ? i / (float) attackN : 1f;
                float r = i >= n - releaseN ? (n - 1 - i) / (float) releaseN : 1f;
                if (r < 0f) r = 0f;
                float env = amp * Math.min(a, r);

                float v = 0f;
                for (int k = 0; k < partials; k++) {
                    float p = phase[k] + step[k];
                    if (p >= 1f) p -= 1f;
                    phase[k] = p;
                    v += timbre.partials[k] * sinTurns(p);
                    if (chorus) {
                        float p2 = phase2[k] + step2[k];
                        if (p2 >= 1f) p2 -= 1f;
                        phase2[k] = p2;
                        v += timbre.partials[k] * 0.38f * sinTurns(p2);
                    }
                }
                wave[i] = v * env;
                amp *= decayMul;
            }
            NOTES.put(key, wave);
            return wave;
        }

        private static void addNote(float[] dst, int start, int midi, float gain,
                                    int durationSamples, Timbre timbre) {
            addNote(dst, start, midi, gain, durationSamples, timbre, RATE);
        }

        private static void addNote(float[] dst, int start, int midi, float gain,
                                    int durationSamples, Timbre timbre, int rate) {
            if (dst == null || start < 0 || start >= dst.length || durationSamples <= 0) return;
            int n = Math.min(durationSamples, dst.length - start);
            float[] wave = noteWave(midi, n, timbre, rate);
            for (int i = 0; i < n; i++) {
                dst[start + i] += wave[i] * gain;
            }
        }

        // ---- public synth entry points ----------------------------------

        static int sfxSamples(String name) {
            int idx = sfxIndex(name);
            return idx < 0 ? 0 : Math.round(SFX_SECONDS[idx] * RATE);
        }

        static short[] renderSfx(String name) {
            int idx = sfxIndex(name);
            if (idx < 0) return null;
            float[] buf = new float[Math.round(SFX_SECONDS[idx] * RATE)];
            switch (name) {
                case "shoot":
                    shoot(buf);
                    break;
                case "hit":
                    hit(buf);
                    break;
                case "diamond":
                    diamond(buf);
                    break;
                case "click":
                    click(buf);
                    break;
                case "ult":
                    ult(buf);
                    break;
                case "win":
                    win(buf);
                    break;
                case "lose":
                    lose(buf);
                    break;
                case "boss":
                    boss(buf);
                    break;
                case "shoot_energy":
                    shootEnergy(buf);
                    break;
                case "shoot_bomb":
                    shootBomb(buf);
                    break;
                case "shoot_ice":
                    shootIce(buf);
                    break;
                case "shoot_poison":
                    shootPoison(buf);
                    break;
                case "shoot_flame":
                    shootFlame(buf);
                    break;
                case "shoot_lightning":
                    shootLightning(buf);
                    break;
                case "shoot_mine":
                    shootMine(buf);
                    break;
                case "crit":
                    arp(buf, 0f, new int[]{88, 95}, 0.045f, 0.13f, FM_BELL, 0.55f);
                    noiseHit(buf, 0, 6500f, 70f, 0.30f);
                    break;
                case "elite_kill":
                    arp(buf, 0f, new int[]{84, 81, 76, 72}, 0.07f, 0.30f, PLUCK, 0.50f);
                    arp(buf, 0.05f, new int[]{96}, 0.1f, 0.30f, FM_BELL, 0.18f);
                    reverb(buf, RATE, 0.14f, false);
                    break;
                case "coin":
                    arp(buf, 0f, new int[]{83, 90}, 0.035f, 0.12f, FM_BELL, 0.55f);
                    break;
                case "box_bronze":
                    arp(buf, 0f, new int[]{72, 76, 79}, 0.055f, 0.22f, PLUCK, 0.50f);
                    break;
                case "box_silver":
                    arp(buf, 0f, new int[]{76, 79, 84}, 0.055f, 0.27f, PLUCK, 0.50f);
                    arp(buf, 0.02f, new int[]{91}, 0.1f, 0.30f, BELL, 0.12f);
                    break;
                case "box_gold":
                    arp(buf, 0f, new int[]{79, 84, 88, 91}, 0.06f, 0.45f, PLUCK, 0.50f);
                    arp(buf, 0.10f, new int[]{100}, 0.1f, 0.45f, FM_BELL, 0.20f);
                    reverb(buf, RATE, 0.16f, false);
                    break;
                case "lucky_bag":
                    sweep(buf, 0, 420f, 1250f, 6.5f, 0.45f);
                    arp(buf, 0.16f, new int[]{84, 88, 91}, 0.06f, 0.30f, FM_BELL, 0.32f);
                    break;
                case "portal":
                    sweep(buf, 0, 300f, 900f, 4.0f, 0.34f);
                    sweep(buf, 0, 900f, 300f, 4.0f, 0.22f);
                    noiseHit(buf, 0, 2200f, 9f, 0.20f);
                    break;
                case "pet_hurt":
                    sweep(buf, 0, 700f, 420f, 14f, 0.45f);
                    sweep(buf, Math.round(0.07f * RATE), 620f, 300f, 16f, 0.38f);
                    break;
                case "pet_revive":
                    arp(buf, 0f, new int[]{72, 76, 79, 84}, 0.07f, 0.45f, PLUCK, 0.45f);
                    addNote(buf, 0, 60, 0.16f, buf.length, SAW_PAD);
                    reverb(buf, RATE, 0.14f, false);
                    break;
                case "plant_shoot":
                    sweep(buf, 0, 520f, 260f, 30f, 0.50f);
                    noiseHit(buf, 0, 4000f, 80f, 0.22f);
                    break;
                case "zombie_growl":
                    growl(buf);
                    break;
                case "charm_proc":
                    arp(buf, 0f, new int[]{79, 83, 86, 91}, 0.045f, 0.30f, FM_BELL, 0.36f);
                    reverb(buf, RATE, 0.16f, false);
                    break;
                case "thunder":
                    thunder(buf);
                    break;
                case "rain":
                    rain(buf);
                    break;
                case "heal":
                    arp(buf, 0f, new int[]{76, 81}, 0.09f, 0.26f, FM_BELL, 0.45f);
                    addNote(buf, 0, 64, 0.12f, buf.length, SAW_PAD);
                    break;
                case "boss_warn":
                    warn(buf);
                    break;
                case "level_up":
                    arp(buf, 0f, new int[]{72, 76, 79, 84, 88}, 0.07f, 0.45f, PLUCK, 0.48f);
                    arp(buf, 0.06f, new int[]{96}, 0.1f, 0.40f, FM_BELL, 0.18f);
                    reverb(buf, RATE, 0.14f, false);
                    break;
                case "shop_buy":
                    noiseHit(buf, 0, 5200f, 90f, 0.28f);
                    arp(buf, 0.03f, new int[]{88, 95}, 0.05f, 0.18f, FM_BELL, 0.45f);
                    break;
                case "rescue":
                    arp(buf, 0f, new int[]{67, 72, 76, 79}, 0.08f, 0.45f, PLUCK, 0.42f);
                    addNote(buf, 0, 55, 0.14f, buf.length, PAD);
                    reverb(buf, RATE, 0.14f, false);
                    break;
                case "weapon_switch":
                    noiseHit(buf, 0, 5000f, 120f, 0.30f);
                    sweep(buf, Math.round(0.04f * RATE), 900f, 1250f, 40f, 0.30f);
                    break;
                case "explode":
                    explode(buf);
                    break;
                default:
                    return null;
            }
            return toPcm(buf, SFX_PEAK[idx]);
        }

        private static void explode(float[] b) {
            LP lp = new LP();
            float phase = 0f;
            int n = b.length;
            for (int i = 0; i < n; i++) {
                float t = i / (float) RATE;
                float cutoff = 2400f * (float) Math.exp(-t * 8f) + 240f;
                float f = 32f + 32f * (float) Math.exp(-t * 7f);
                phase = wrap(phase + f / RATE);
                float sub = sinTurns(phase) * (float) Math.exp(-t * 4.5f);
                float body = lp.run(noise(), lpfCoef(cutoff, RATE)) * (float) Math.exp(-t * 5.5f) * 2.6f;
                float crack = noise() * (float) Math.exp(-t * 40f) * 0.7f;
                b[i] = (sub + body + crack) * rampIn(t, 0.003f) * rampOut(i, n, 0.04f);
            }
        }

        private static int sfxIndex(String name) {
            for (int i = 0; i < SFX_NAMES.length; i++) {
                if (SFX_NAMES[i].equals(name)) return i;
            }
            return -1;
        }

        // ---- SFX voicing ------------------------------------------------

        /** 80 ms descending "pew": chirped tone + noise transient through a low-pass. */
        private static void shoot(float[] b) {
            int n = b.length;
            float phase = 0f;
            LP air = new LP();
            float coef = lpfCoef(3200f, RATE);
            for (int i = 0; i < n; i++) {
                float t = i / (float) RATE;
                float u = i / (float) (n - 1);
                float f = 1050f - 760f * u;
                phase = wrap(phase + f / RATE);
                float enemy = rampIn(t, 0.001f) * rampOut(i, n, 0.012f)
                        * (float) Math.exp(-t * 22f);
                float tone = sinTurns(phase) + 0.34f * sinTurns(phase * 2f)
                        + 0.13f * sinTurns(phase * 3f);
                float noise = air.run(noise(), coef) * (float) Math.exp(-t * 55f);
                b[i] = tone * enemy + noise * 0.55f;
            }
        }

        /** 60 ms soft thump + a short noisy tick (impact, not a beep). */
        private static void hit(float[] b) {
            int n = b.length;
            float phase = 0f;
            LP body = new LP();
            float coef = lpfCoef(900f, RATE);
            for (int i = 0; i < n; i++) {
                float t = i / (float) RATE;
                float f = 155f - 95f * Math.min(1f, t * 30f);
                phase = wrap(phase + f / RATE);
                float env = rampIn(t, 0.0015f) * rampOut(i, n, 0.012f)
                        * (float) Math.exp(-t * 26f);
                float v = sinTurns(phase) + 0.42f * sinTurns(phase * 2f)
                        + 0.16f * sinTurns(phase * 3f);
                float noise = body.run(noise(), coef) * (float) Math.exp(-t * 70f);
                b[i] = v * env + noise * 0.40f;
            }
        }

        /** 180 ms FM-bell sparkle (E6 + B6 + E7) with a little air. */
        private static void diamond(float[] b) {
            addNote(b, 0, 88, 0.78f, Math.round(0.18f * RATE), FM_BELL);
            addNote(b, Math.round(0.050f * RATE), 95, 0.60f, Math.round(0.130f * RATE), FM_BELL);
            addNote(b, Math.round(0.050f * RATE), 100, 0.32f, Math.round(0.130f * RATE), BELL);
            LP air = new LP();
            float coef = lpfCoef(7000f, RATE);
            for (int i = 0; i < b.length; i++) {
                float t = i / (float) RATE;
                b[i] += air.run(noise(), coef) * 0.10f * (float) Math.exp(-t * 30f);
            }
        }

        /** 50 ms UI tick: filtered noise + a tiny pitched body. */
        private static void click(float[] b) {
            int n = b.length;
            float phase = 0f;
            LP air = new LP();
            float coef = lpfCoef(5200f, RATE);
            for (int i = 0; i < n; i++) {
                float t = i / (float) RATE;
                float u = i / (float) (n - 1);
                float f = 1250f - 300f * u;
                phase = wrap(phase + f / RATE);
                float env = rampIn(t, 0.0008f) * rampOut(i, n, 0.010f)
                        * (float) Math.exp(-t * 55f);
                b[i] = (sinTurns(phase) + 0.22f * sinTurns(phase * 2f)) * env
                        + air.run(noise(), coef) * 0.22f * (float) Math.exp(-t * 90f);
            }
        }

        /** 900 ms rising pluck arpeggio + airy noise sweep + shimmer bell. */
        private static void ult(float[] b) {
            int n = b.length;
            int[] notes = {72, 76, 79, 84, 88};
            int noteLen = Math.round(0.55f * RATE);
            for (int k = 0; k < notes.length; k++) {
                addNote(b, Math.round(k * 0.09f * RATE), notes[k], 0.50f, noteLen, PLUCK);
                addNote(b, Math.round(k * 0.09f * RATE), notes[k] + 12, 0.10f,
                        noteLen, FM_BELL);
            }

            int start = Math.round(0.42f * RATE);
            int len = n - start;
            float phase = 0f;
            LP air = new LP();
            float coef = lpfCoef(4800f, RATE);
            for (int i = start; i < n; i++) {
                float u = (i - start) / (float) len;
                float f = 420f * (float) Math.pow(3000.0 / 420.0, u);
                phase = wrap(phase + f / RATE);
                float env = (float) Math.sin(Math.PI * u) * 0.26f;
                float shimmer = 1f + 0.10f * sinTurns(u * 13f);
                float v = sinTurns(phase)
                        + 0.28f * sinTurns(phase * 2f)
                        + 0.10f * sinTurns(phase * 3f);
                b[i] += (v * env + air.run(noise(), coef) * env * 0.45f) * shimmer;
            }
            addNote(b, Math.round(0.80f * RATE), 96, 0.28f, Math.round(0.10f * RATE), FM_BELL);
            reverb(b, RATE, 0.18f, false);
        }

        /** 1.6 s pluck fanfare blooming into a warm chord, with room. */
        private static void win(float[] b) {
            int n = b.length;
            int[] notes = {72, 76, 79, 84};
            int noteLen = Math.round(0.80f * RATE);
            for (int k = 0; k < notes.length; k++) {
                addNote(b, Math.round(k * 0.12f * RATE), notes[k], 0.52f, noteLen, PLUCK);
                addNote(b, Math.round(k * 0.12f * RATE), notes[k] + 12, 0.08f,
                        noteLen, FM_BELL);
            }

            int chordAt = Math.round(0.48f * RATE);
            int chordLen = n - chordAt;
            for (int midi : notes) {
                addNote(b, chordAt, midi, 0.20f, chordLen, SAW_PAD);
            }
            addNote(b, chordAt, 48, 0.18f, chordLen, BASS);
            addNote(b, Math.round(0.96f * RATE), 96, 0.26f, Math.round(0.35f * RATE), FM_BELL);
            reverb(b, RATE, 0.22f, false);
        }

        /** 1.2 s gentle descending A-minor sigh with a breathy tail. */
        private static void lose(float[] b) {
            int[] notes = {69, 67, 65, 64};
            int noteLen = Math.round(0.55f * RATE);
            for (int k = 0; k < notes.length; k++) {
                addNote(b, Math.round(k * 0.22f * RATE), notes[k], 0.46f, noteLen, PLUCK);
                addNote(b, Math.round(k * 0.22f * RATE), notes[k] - 12, 0.12f,
                        noteLen, SAW_PAD);
            }
            addNote(b, Math.round(0.66f * RATE), 45, 0.20f, Math.round(0.54f * RATE), BASS);
            LP air = new LP();
            float coef = lpfCoef(1200f, RATE);
            for (int i = 0; i < b.length; i++) {
                float t = i / (float) RATE;
                b[i] += air.run(noise(), coef) * 0.06f * (1f - t / 1.2f);
            }
            reverb(b, RATE, 0.16f, false);
        }

        /** 700 ms sub rumble + detuned saw + tremolo + rising alert + noise. */
        private static void boss(float[] b) {
            int n = b.length;
            float phase = 0f;
            float sawPhase = 0f;
            float alertPhase = 0f;
            LP rumble = new LP();
            float coef = lpfCoef(420f, RATE);
            for (int i = 0; i < n; i++) {
                float t = i / (float) RATE;
                float u = i / (float) (n - 1);
                float f = 62f - 14f * u;
                phase = wrap(phase + f / RATE);
                sawPhase = wrap(sawPhase + f * 2.01f / RATE);

                float tremolo = 0.60f + 0.40f * sinTurns(t * 7f);
                float env = rampIn(t, 0.02f) * rampOut(i, n, 0.09f) * (1f - u);
                float v = (sinTurns(phase)
                        + 0.38f * sinTurns(phase * 2f)
                        + 0.22f * (2f * sawPhase - 1f)
                        + 0.16f * sinTurns(phase * 3f)) * tremolo * env;

                if (u > 0.42f) {
                    float u2 = (u - 0.42f) / 0.58f;
                    float f2 = 300f * (float) Math.pow(2.2f, u2);
                    alertPhase = wrap(alertPhase + f2 / RATE);
                    v += 0.30f * sinTurns(alertPhase) * (float) Math.sin(Math.PI * u2);
                }
                v += rumble.run(noise(), coef) * 0.35f * env;
                b[i] = v;
            }
            reverb(b, RATE, 0.12f, false);
        }

        // ---- R119 SFX building blocks ----------------------------------

        /** 短促扫频（用在能量/冰冻/传送门等） */
        private static void sweep(float[] b, int start, float f0, float f1,
                                  float decay, float gain) {
            int n = b.length;
            if (start < 0) start = 0;
            float phase = 0f;
            int total = Math.max(1, n - start);
            for (int i = start; i < n; i++) {
                float t = (i - start) / (float) RATE;
                float u = (i - start) / (float) (total - 1);
                float f = f0 + (f1 - f0) * u;
                phase = wrap(phase + f / RATE);
                float env = rampIn(t, 0.002f) * (float) Math.exp(-t * decay)
                        * rampOut(i, n, 0.010f);
                float v = sinTurns(phase) + 0.28f * sinTurns(phase * 2f)
                        + 0.10f * sinTurns(phase * 3f);
                b[i] += v * env * gain;
            }
        }

        /** 一段滤波噪声（打击/爆炸/雷声的底） */
        private static void noiseHit(float[] b, int start, float cutoff,
                                     float decay, float gain) {
            int n = b.length;
            if (start < 0) start = 0;
            LP lp = new LP();
            float coef = lpfCoef(cutoff, RATE);
            for (int i = start; i < n; i++) {
                float t = (i - start) / (float) RATE;
                float env = (float) Math.exp(-t * decay) * rampOut(i, n, 0.008f);
                b[i] += lp.run(noise(), coef) * env * gain;
            }
        }

        private static void arp(float[] b, float startSec, int[] notes,
                                float gapSec, float durSec, Timbre timbre, float gain) {
            for (int k = 0; k < notes.length; k++) {
                addNote(b, Math.round((startSec + k * gapSec) * RATE), notes[k],
                        gain, Math.round(durSec * RATE), timbre);
            }
        }

        private static void shootEnergy(float[] b) {
            sweep(b, 0, 900f, 1800f, 26f, 0.42f);
            sweep(b, Math.round(0.018f * RATE), 1400f, 2500f, 40f, 0.18f);
        }

        private static void shootBomb(float[] b) {
            sweep(b, 0, 190f, 55f, 15f, 0.65f);
            noiseHit(b, 0, 900f, 24f, 0.42f);
            noiseHit(b, Math.round(0.03f * RATE), 300f, 38f, 0.22f);
        }

        private static void shootIce(float[] b) {
            arp(b, 0f, new int[]{96, 100, 103}, 0.012f, 0.10f, FM_BELL, 0.30f);
            noiseHit(b, 0, 8000f, 60f, 0.22f);
        }

        private static void shootPoison(float[] b) {
            noiseHit(b, 0, 700f, 11f, 0.36f);
            sweep(b, 0, 260f, 170f, 9f, 0.34f);
        }

        private static void shootFlame(float[] b) {
            noiseHit(b, 0, 1200f, 9f, 0.55f);
            sweep(b, 0, 170f, 90f, 14f, 0.28f);
        }

        private static void shootLightning(float[] b) {
            noiseHit(b, 0, 9000f, 52f, 0.46f);
            sweep(b, 0, 2000f, 400f, 28f, 0.32f);
            noiseHit(b, Math.round(0.04f * RATE), 6000f, 58f, 0.28f);
        }

        private static void shootMine(float[] b) {
            noiseHit(b, 0, 3000f, 85f, 0.33f);
            sweep(b, Math.round(0.02f * RATE), 700f, 300f, 30f, 0.32f);
        }

        /** 可爱版低吼：慢速音高摇摆 + 低通噪声，没有尖牙/失真。 */
        private static void growl(float[] b) {
            int n = b.length;
            float phase = 0f;
            LP lp = new LP();
            float coef = lpfCoef(500f, RATE);
            for (int i = 0; i < n; i++) {
                float t = i / (float) RATE;
                float u = i / (float) Math.max(1, n - 1);
                float f = 92f + 14f * sinTurns(t * 5.5f) - 18f * u;
                phase = wrap(phase + f / RATE);
                float env = rampIn(t, 0.05f) * rampOut(i, n, 0.16f)
                        * (float) Math.sin(Math.PI * Math.min(1f, u * 1.15f));
                float v = sinTurns(phase) + 0.30f * sinTurns(phase * 2f);
                b[i] = v * env * 0.55f + lp.run(noise(), coef) * env * 0.20f;
            }
        }

        /** 远处雷雨：先脆裂、再低频滚走；音量轻，不吓人。 */
        private static void thunder(float[] b) {
            noiseHit(b, 0, 5200f, 10f, 0.45f);
            noiseHit(b, Math.round(0.02f * RATE), 220f, 2.0f, 0.50f);
            sweep(b, Math.round(0.02f * RATE), 62f, 38f, 1.8f, 0.30f);
            reverb(b, RATE, 0.10f, false);
        }

        /** 1.8 秒雨幕：带缓慢起伏的噪声 + 几颗水滴。 */
        private static void rain(float[] b) {
            int n = b.length;
            LP lp = new LP();
            float coef = lpfCoef(5200f, RATE);
            for (int i = 0; i < n; i++) {
                float t = i / (float) RATE;
                float env = rampIn(t, 0.12f) * rampOut(i, n, 0.30f)
                        * (0.70f + 0.30f * sinTurns(t * 0.8f));
                b[i] += lp.run(noise(), coef) * env * 0.30f;
            }
            int[] drops = {Math.round(0.25f * RATE), Math.round(0.70f * RATE),
                    Math.round(1.15f * RATE), Math.round(1.50f * RATE)};
            for (int d : drops) {
                sweep(b, d, 2200f, 3200f, 55f, 0.10f);
            }
        }

        /** BOSS 预警：两声交替警报，柔和但能听见。 */
        private static void warn(float[] b) {
            int n = b.length;
            float phase = 0f;
            for (int i = 0; i < n; i++) {
                float t = i / (float) RATE;
                float u = i / (float) Math.max(1, n - 1);
                boolean hi = ((int) (t / 0.15f)) % 2 == 0;
                float f = hi ? 660f : 520f;
                phase = wrap(phase + f / RATE);
                float env = rampIn(t, 0.02f) * rampOut(i, n, 0.12f)
                        * (0.55f + 0.45f * sinTurns(t * 7f));
                b[i] = (sinTurns(phase) + 0.24f * sinTurns(phase * 2f)) * env * 0.5f;
            }
        }

        // ---- BGM --------------------------------------------------------

        static short[] renderBgm(int track) {
            TrackCfg c = cfg(track);
            rng = 0x51ED270B + track * 7919;
            int barSamples = barSamples(track);
            float[] mix = new float[barSamples * c.bars];
            int leadLen = Math.round(c.leadSec * BGM_RATE);
            int sparkleLen = Math.round(c.sparkleSec * BGM_RATE);
            int bassLen = c.bassEighths ? Math.round(0.17f * BGM_RATE) : barSamples;

            for (int bar = 0; bar < c.bars; bar++) {
                int barAt = bar * barSamples;
                int[] chord = c.chords[bar % c.chords.length];
                int bassMidi = c.bass[bar % c.bass.length];

                for (int midi : chord) {
                    addNote(mix, barAt, midi, c.padGain, barSamples, c.pad, BGM_RATE);
                }
                if (c.bassEighths) {
                    int eighth = barSamples / 8;
                    for (int k = 0; k < 8; k++) {
                        float g = c.bassGain * ((k & 1) == 0 ? 1f : 0.60f);
                        int midi = bassMidi + (k == 7 ? 12 : 0);
                        addNote(mix, barAt + k * eighth, midi, g, bassLen, c.bassTimbre, BGM_RATE);
                    }
                } else {
                    addNote(mix, barAt, bassMidi, c.bassGain, bassLen, c.bassTimbre, BGM_RATE);
                }

                int[] melody = c.melody[bar % c.melody.length];
                int step = Math.max(1, barSamples / melody.length);
                for (int k = 0; k < melody.length; k++) {
                    int midi = melody[k];
                    if (midi <= 0) continue;
                    int at = barAt + k * step;
                    addNote(mix, at, midi, c.leadGain, leadLen, c.lead, BGM_RATE);
                    if (c.sparkleGain > 0f) {
                        addNote(mix, at, midi + 12, c.sparkleGain, sparkleLen,
                                c.sparkle, BGM_RATE);
                    }
                    if (c.boxEvery > 0 && c.boxGain > 0f && k % c.boxEvery == 0) {
                        addNote(mix, at, midi + 12, c.boxGain, sparkleLen, c.box, BGM_RATE);
                    }
                }

                addDrums(mix, c, barAt, barSamples);
            }
            reverb(mix, BGM_RATE, c.reverbWet, true);
            return toPcm(mix, BGM_PEAK);
        }

        /** Percussion per track; 星空 stays percussion-free. */
        private static void addDrums(float[] mix, TrackCfg c, int barAt, int barSamples) {
            if (c.drum == 2) return;
            int beat = Math.max(1, barSamples / c.beats);
            int eighth = Math.max(1, barSamples / 8);
            LP shakerLp = new LP();
            float shakerCoef = lpfCoef(6200f, BGM_RATE);
            switch (c.drum) {
                case 0:
                    for (int k = 0; k < 8; k++) {
                        int at = barAt + k * eighth;
                        addShaker(mix, at, (k & 1) == 0 ? 0.050f : 0.026f, shakerLp, shakerCoef);
                        if (k == 0 || k == 4) addKick(mix, at, k == 0 ? 0.16f : 0.11f);
                    }
                    break;
                case 1:
                    addKick(mix, barAt, 0.11f);
                    for (int b = 1; b < c.beats; b++) {
                        int at = barAt + b * beat;
                        addShaker(mix, at, 0.034f, shakerLp, shakerCoef);
                        addShaker(mix, at + beat / 2, 0.018f, shakerLp, shakerCoef);
                    }
                    break;
                case 3:
                    for (int k = 0; k < 8; k++) {
                        int at = barAt + k * eighth;
                        addShaker(mix, at, (k & 1) == 0 ? 0.042f : 0.024f, shakerLp, shakerCoef);
                        if (k == 0 || k == 4) addKick(mix, at, 0.17f);
                        if (k == 2 || k == 6) addSnare(mix, at, 0.10f);
                    }
                    break;
                case 5:
                    // 沙漠：手鼓 + 低音鼓 + 框击
                    for (int k = 0; k < 8; k++) {
                        int at = barAt + k * eighth;
                        addShaker(mix, at, (k & 1) == 0 ? 0.036f : 0.052f, shakerLp, shakerCoef);
                        if (k == 0 || k == 3 || k == 4 || k == 6) {
                            addTom(mix, at, k == 0 ? 0.16f : 0.10f,
                                    k == 0 ? 150f : 118f);
                        }
                        if (k == 2 || k == 6) addSnare(mix, at, 0.09f);
                    }
                    break;
                case 6:
                    // 火山：慢而深的鼓，留白给合唱垫
                    addKick(mix, barAt, 0.20f);
                    addTom(mix, barAt + 2 * beat, 0.13f, 96f);
                    addTom(mix, barAt + 3 * beat, 0.09f, 84f);
                    if (c.beats >= 4) {
                        addKick(mix, barAt + 2 * beat, 0.12f);
                        addShaker(mix, barAt + beat, 0.020f, shakerLp, shakerCoef);
                        addShaker(mix, barAt + 3 * beat, 0.020f, shakerLp, shakerCoef);
                    }
                    break;
                case 4:
                default:
                    for (int k = 0; k < 8; k++) {
                        int at = barAt + k * eighth;
                        addShaker(mix, at, (k & 1) == 0 ? 0.048f : 0.030f, shakerLp, shakerCoef);
                        if ((k & 1) == 0) addKick(mix, at, k == 0 ? 0.19f : 0.13f);
                        if (k == 2 || k == 6) addSnare(mix, at, 0.11f);
                    }
                    break;
            }
        }

        private static void addTom(float[] mix, int at, float gain, float f0) {
            int len = Math.round(0.22f * BGM_RATE);
            float phase = 0f;
            for (int i = 0; i < len && at + i < mix.length; i++) {
                float t = i / (float) BGM_RATE;
                float f = f0 - f0 * 0.42f * Math.min(1f, t * 8f);
                phase = wrap(phase + f / BGM_RATE);
                mix[at + i] += sinTurns(phase) * (float) Math.exp(-t * 11f) * gain;
            }
        }

        private static void addShaker(float[] mix, int at, float acc, LP lp, float coef) {
            int len = Math.round(0.045f * BGM_RATE);
            for (int i = 0; i < len && at + i < mix.length; i++) {
                float t = i / (float) BGM_RATE;
                mix[at + i] += lp.run(noise(), coef) * (float) Math.exp(-t * 55f) * acc;
            }
        }

        private static void addSnare(float[] mix, int at, float gain) {
            int len = Math.round(0.11f * BGM_RATE);
            LP lp = new LP();
            float coef = lpfCoef(3500f, BGM_RATE);
            float phase = 0f;
            for (int i = 0; i < len && at + i < mix.length; i++) {
                float t = i / (float) BGM_RATE;
                phase = wrap(phase + 185f / BGM_RATE);
                float env = (float) Math.exp(-t * 34f);
                mix[at + i] += (lp.run(noise(), coef) * 0.85f + sinTurns(phase) * 0.30f)
                        * env * gain;
            }
        }

        private static void addKick(float[] mix, int at, float gain) {
            int len = Math.round(0.18f * BGM_RATE);
            float phase = 0f;
            for (int i = 0; i < len && at + i < mix.length; i++) {
                float t = i / (float) BGM_RATE;
                float f = 100f - 62f * Math.min(1f, t * 9f);
                phase = wrap(phase + f / BGM_RATE);
                mix[at + i] += sinTurns(phase) * (float) Math.exp(-t * 17f) * gain;
            }
        }

        // ---- PCM / WAV helpers ------------------------------------------

        private static short[] toPcm(float[] mix, float peak) {
            float max = 0f;
            for (float v : mix) {
                float a = v < 0f ? -v : v;
                if (a > max) max = a;
            }
            if (max < 1e-6f) return new short[mix.length];

            float scale = peak / max;
            short[] pcm = new short[mix.length];
            for (int i = 0; i < mix.length; i++) {
                float v = mix[i] * scale;
                if (v > 1f) v = 1f;
                if (v < -1f) v = -1f;
                pcm[i] = (short) Math.round(v * 32767f);
            }
            return pcm;
        }

        static void ensureVersion(File dir) {
            File marker = new File(dir, "synth.version");
            String version = String.valueOf(VERSION);
            if (version.equals(readText(marker))) return;

            File[] old = dir.listFiles();
            if (old != null) {
                for (File f : old) {
                    String name = f.getName();
                    if (name.endsWith(".wav") || name.endsWith(".tmp")) f.delete();
                }
            }
            writeText(marker, version);
        }

        static boolean isWav(File file, int samples, int rate) {
            if (file == null || !file.isFile() || samples <= 0) return false;
            long expected = 44L + (long) samples * 2L;
            if (file.length() != expected) return false;

            byte[] h = new byte[44];
            FileInputStream in = null;
            try {
                in = new FileInputStream(file);
                int off = 0;
                while (off < 44) {
                    int r = in.read(h, off, 44 - off);
                    if (r < 0) return false;
                    off += r;
                }
                return matchesAscii(h, 0, "RIFF")
                        && matchesAscii(h, 8, "WAVE")
                        && matchesAscii(h, 36, "data")
                        && readIntLe(h, 24) == rate
                        && readShortLe(h, 22) == 1
                        && readShortLe(h, 34) == 16
                        && readIntLe(h, 40) == samples * 2;
            } catch (Throwable t) {
                return false;
            } finally {
                closeQuietly(in);
            }
        }

        static short[] readPcm(File file, int samples) {
            if (file == null || samples <= 0) return null;
            FileInputStream in = null;
            try {
                in = new FileInputStream(file);
                long skipped = 0;
                while (skipped < 44) {
                    long s = in.skip(44 - skipped);
                    if (s <= 0) break;
                    skipped += s;
                }
                if (skipped != 44) return null;

                byte[] raw = new byte[samples * 2];
                int off = 0;
                while (off < raw.length) {
                    int r = in.read(raw, off, raw.length - off);
                    if (r < 0) break;
                    off += r;
                }
                if (off != raw.length) return null;

                short[] pcm = new short[samples];
                for (int i = 0; i < samples; i++) {
                    pcm[i] = (short) ((raw[i * 2] & 0xff) | (raw[i * 2 + 1] << 8));
                }
                return pcm;
            } catch (Throwable t) {
                return null;
            } finally {
                closeQuietly(in);
            }
        }

        static void writeWav(File file, short[] pcm, int rate) throws IOException {
            if (file == null || pcm == null) return;
            File tmp = new File(file.getParentFile(), file.getName() + ".tmp");
            FileOutputStream fos = new FileOutputStream(tmp);
            BufferedOutputStream out = new BufferedOutputStream(fos, 1 << 15);
            try {
                out.write(wavHeader(pcm.length, rate));
                byte[] buf = new byte[1 << 13];
                int bi = 0;
                for (short s : pcm) {
                    buf[bi++] = (byte) (s & 0xff);
                    buf[bi++] = (byte) ((s >> 8) & 0xff);
                    if (bi == buf.length) {
                        out.write(buf);
                        bi = 0;
                    }
                }
                if (bi > 0) out.write(buf, 0, bi);
                out.flush();
            } finally {
                out.close();
            }
            if (file.exists() && !file.delete()) {
                tmp.delete();
                throw new IOException("cannot replace " + file);
            }
            if (!tmp.renameTo(file)) {
                tmp.delete();
                throw new IOException("cannot rename " + file);
            }
        }

        private static byte[] wavHeader(int samples, int rate) {
            int dataBytes = samples * 2;
            byte[] h = new byte[44];
            ascii(h, 0, "RIFF");
            writeIntLe(h, 4, 36 + dataBytes);
            ascii(h, 8, "WAVE");
            ascii(h, 12, "fmt ");
            writeIntLe(h, 16, 16);
            writeShortLe(h, 20, 1);         // PCM
            writeShortLe(h, 22, 1);         // mono
            writeIntLe(h, 24, rate);
            writeIntLe(h, 28, rate * 2);    // byte rate
            writeShortLe(h, 32, 2);         // block align
            writeShortLe(h, 34, 16);      // bits
            ascii(h, 36, "data");
            writeIntLe(h, 40, dataBytes);
            return h;
        }

        private static String readText(File file) {
            FileInputStream in = null;
            try {
                if (!file.isFile()) return null;
                in = new FileInputStream(file);
                byte[] buf = new byte[32];
                int n = in.read(buf);
                if (n <= 0) return null;
                return new String(buf, 0, n, "UTF-8").trim();
            } catch (Throwable t) {
                return null;
            } finally {
                closeQuietly(in);
            }
        }

        private static void writeText(File file, String text) {
            FileOutputStream out = null;
            try {
                out = new FileOutputStream(file);
                out.write(text.getBytes("UTF-8"));
            } catch (Throwable ignored) {
            } finally {
                closeQuietly(out);
            }
        }

        private static void ascii(byte[] dst, int off, String text) {
            for (int i = 0; i < text.length(); i++) {
                dst[off + i] = (byte) text.charAt(i);
            }
        }

        private static boolean matchesAscii(byte[] src, int off, String text) {
            for (int i = 0; i < text.length(); i++) {
                if (src[off + i] != (byte) text.charAt(i)) return false;
            }
            return true;
        }

        private static void writeIntLe(byte[] dst, int off, int value) {
            dst[off] = (byte) (value & 0xff);
            dst[off + 1] = (byte) ((value >> 8) & 0xff);
            dst[off + 2] = (byte) ((value >> 16) & 0xff);
            dst[off + 3] = (byte) ((value >> 24) & 0xff);
        }

        private static void writeShortLe(byte[] dst, int off, int value) {
            dst[off] = (byte) (value & 0xff);
            dst[off + 1] = (byte) ((value >> 8) & 0xff);
        }

        private static int readIntLe(byte[] src, int off) {
            return (src[off] & 0xff)
                    | ((src[off + 1] & 0xff) << 8)
                    | ((src[off + 2] & 0xff) << 16)
                    | ((src[off + 3] & 0xff) << 24);
        }

        private static int readShortLe(byte[] src, int off) {
            return (src[off] & 0xff) | ((src[off + 1] & 0xff) << 8);
        }

        private static void closeQuietly(Closeable c) {
            if (c != null) {
                try {
                    c.close();
                } catch (Throwable ignored) {
                }
            }
        }
    }
}
