package com.family.minigames;

import android.app.Activity;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.ValueCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.Toast;

import com.family.coins.CoinReport;
import com.family.score.ScoreReport;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Locale;

/** 单个小游戏运行页：内嵌离线 WebView + bridge.js，处理遥控/手柄映射、暂停菜单与整局奖励结算。 */
public final class PlayActivity extends Activity {

    private static final String TAG = "MiniPlay";

    private Games.Item item;
    private MiniStore store;
    private String playerId;

    private FrameLayout root;
    private WebView web;
    private SidePanelView sidePanel;
    private LandscapeTipsView landscapeTips;
    private boolean tipsGameActive = true;
    private MenuOverlay menuOverlay;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private StickNav stick;
    private boolean webPaused = false;
    private boolean finishing = false;
    private String lastRoundKey = "";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().getDecorView().setSystemUiVisibility(fullscreenFlags());
        store = new MiniStore(this);
        String id = getIntent() != null ? getIntent().getStringExtra("game") : null;
        item = Games.byId(id);
        playerId = store.playerId();

        root = new FrameLayout(this) {
            @Override
            protected void onSizeChanged(int w, int h, int oldw, int oldh) {
                super.onSizeChanged(w, h, oldw, oldh);
                if (item.portrait && h > 0) {
                    ViewGroup.LayoutParams lp = web.getLayoutParams();
                    lp.width = Math.round(h * 9f / 16f);
                    lp.height = h;
                    web.setLayoutParams(lp);
                }
            }
        };
        root.setBackgroundColor(0xFF141024);

        if (item.portrait) {
            sidePanel = new SidePanelView(this, item, store);
            root.addView(sidePanel, new FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        }

        web = new WebView(this);
        web.setBackgroundColor(0xFF0D0B1C);
        WebSettings ws = web.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setAllowFileAccess(true);
        ws.setAllowContentAccess(false);
        ws.setBuiltInZoomControls(false);
        ws.setDisplayZoomControls(false);
        web.setFocusable(false);
        web.setFocusableInTouchMode(false);
        web.addJavascriptInterface(new MiniWebBridge(new MiniWebBridge.Listener() {
            @Override
            public void onRoundResultJson(final String json) {
                mainHandler.post(new Runnable() {
                    @Override
                    public void run() {
                        handleRoundResult(json);
                    }
                });
            }

            @Override
            public void onTipsState(final boolean visible) {
                mainHandler.post(new Runnable() {
                    @Override
                    public void run() {
                        tipsGameActive = visible;
                        applyTipsVisibility();
                    }
                });
            }
        }), "MiniHost");

        FrameLayout.LayoutParams wlp = new FrameLayout.LayoutParams(
                item.portrait ? Math.round(getResources().getDisplayMetrics().heightPixels * 9f / 16f)
                        : FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT, Gravity.CENTER);
        root.addView(web, wlp);

        LandscapeTipsLayout.Spec[] tipSpecs = item.portrait ? null : LandscapeTipsLayout.forGame(item.id);
        if (tipSpecs != null) {
            landscapeTips = new LandscapeTipsView(this, item, tipSpecs);
            tipsGameActive = !"doge".equals(item.id);
            applyTipsVisibility();
            root.addView(landscapeTips, new FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        }

        menuOverlay = new MenuOverlay(this);
        menuOverlay.setVisibility(View.GONE);
        root.addView(menuOverlay, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        setContentView(root);
        stick = new StickNav(mainHandler, new StickNav.Callback() {
            @Override
            public void onStickAction(int action, boolean down, boolean repeat) {
                onStick(action, down, repeat);
            }
        });

        web.loadUrl(item.file);
        Log.i(TAG, "PLAY_START game=" + item.id + " player=" + playerId + " portrait=" + item.portrait);
    }

    private static int fullscreenFlags() {
        return View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE;
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) getWindow().getDecorView().setSystemUiVisibility(fullscreenFlags());
    }

    private void setWebPaused(boolean pause) {
        if (webPaused == pause || web == null) return;
        webPaused = pause;
        if (pause) web.onPause();
        else web.onResume();
    }

    // ------------------------------------------------------------------ input

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int code = event.getKeyCode();
        if (PadKeys.isVolume(code)) return super.dispatchKeyEvent(event);
        int action = PadKeys.actionOf(code);
        if (action == PadKeys.NONE) return super.dispatchKeyEvent(event);

        if (event.getAction() == KeyEvent.ACTION_DOWN) {
            if (action == PadKeys.BACK || action == PadKeys.MANUAL) {
                if (event.getRepeatCount() == 0) toggleMenu();
                return true;
            }
            if (menuOverlay.isOpen()) {
                if (event.getRepeatCount() == 0 || action == PadKeys.UP || action == PadKeys.DOWN) {
                    menuOverlay.action(action);
                }
                return true;
            }
            String bname = PadKeys.bridgeName(action);
            if (bname != null) {
                callBridgeKey(bname, true, event.getRepeatCount() > 0);
                return true;
            }
            return true;
        } else if (event.getAction() == KeyEvent.ACTION_UP) {
            if (menuOverlay.isOpen()) return true;
            String bname = PadKeys.bridgeName(action);
            if (bname != null) callBridgeKey(bname, false, false);
            return true;
        }
        return true;
    }

    @Override
    public boolean dispatchGenericMotionEvent(MotionEvent event) {
        if (stick.onMotion(event)) return true;
        return super.dispatchGenericMotionEvent(event);
    }

    private void onStick(int action, boolean down, boolean repeat) {
        if (menuOverlay.isOpen()) {
            if (down && (action == PadKeys.UP || action == PadKeys.DOWN || action == PadKeys.OK
                    || action == PadKeys.BACK)) {
                menuOverlay.action(action);
            }
            return;
        }
        if (action == PadKeys.BACK) {
            if (down && !repeat) toggleMenu();
            return;
        }
        String bname = PadKeys.bridgeName(action);
        if (bname != null) callBridgeKey(bname, down, repeat);
    }

    @Override
    public void onBackPressed() {
        toggleMenu();
    }

    private void callBridgeKey(final String name, final boolean down, final boolean repeat) {
        if (web == null || webPaused) return;
        String js = String.format(Locale.US, "window.MiniBridge&&MiniBridge.key('%s',%s,%s)",
                name, down ? "true" : "false", repeat ? "true" : "false");
        web.evaluateJavascript(js, null);
    }

    private void releaseBridgeKeys() {
        if (web == null) return;
        web.evaluateJavascript("window.MiniBridge&&MiniBridge.releaseAll()", null);
    }

    // ------------------------------------------------------------------ menu

    private void toggleMenu() {
        if (finishing) return;
        if (menuOverlay.isOpen()) {
            closeMenuResume();
        } else {
            openMenu();
        }
    }

    private void applyTipsVisibility() {
        if (landscapeTips != null) {
            landscapeTips.setVisibility(store.tipsOn() && tipsGameActive ? View.VISIBLE : View.GONE);
        }
    }

    private void openMenu() {
        releaseBridgeKeys();
        setWebPaused(true);
        menuOverlay.open();
    }

    private void closeMenuResume() {
        menuOverlay.close();
        setWebPaused(false);
        if (web != null) {
            web.evaluateJavascript("window.MiniBridge&&MiniBridge.tick()", null);
        }
    }

    private void restartGame() {
        closeMenu();
        finishing = false;
        lastRoundKey = "";
        setWebPaused(false);
        web.loadUrl(item.file);
        Log.i(TAG, "PLAY_RESTART game=" + item.id);
    }

    private void exitToHall() {
        if (finishing) return;
        finishing = true;
        menuOverlay.setExiting(true);
        releaseBridgeKeys();
        setWebPaused(false);

        final Runnable finishTask = new Runnable() {
            @Override
            public void run() {
                finishNow();
            }
        };
        mainHandler.postDelayed(finishTask, 700L);

        web.evaluateJavascript("window.MiniBridge ? MiniBridge.flush() : ''", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String value) {
                mainHandler.removeCallbacks(finishTask);
                try {
                    String json = unwrapJsString(value);
                    if (json != null && json.length() > 2) {
                        handlePartialResult(json);
                    }
                } catch (Throwable t) {
                    Log.w(TAG, "partial flush parse failed", t);
                }
                finishNow();
            }
        });
    }

    static String unwrapJsString(String value) {
        if (value == null) return null;
        try {
            JSONArray arr = new JSONArray("[" + value + "]");
            Object o = arr.opt(0);
            if (o == null || o == JSONObject.NULL) return null;
            return String.valueOf(o);
        } catch (Throwable t) {
            return null;
        }
    }

    private boolean finishedOnce;

    private void finishNow() {
        if (finishedOnce) return;
        finishedOnce = true;
        finish();
        overridePendingTransition(0, 0);
    }

    private void closeMenu() {
        menuOverlay.close();
        setWebPaused(false);
    }

    // ------------------------------------------------------------------ rewards

    private void handleRoundResult(String json) {
        if (finishing || json == null) return;
        try {
            JSONObject o = new JSONObject(json);
            String rkey = o.optString("sid") + "#" + o.optInt("seq");
            if (rkey.equals(lastRoundKey)) return;
            lastRoundKey = rkey;

            String outcome = o.optString("outcome", "");
            long raw = o.optLong("rawScore", 0L);
            int stars = o.optInt("stars", 0);
            int level = o.optInt("level", 1);
            int e1 = o.optInt("e1", 0);
            int e2 = o.optInt("e2", 0);

            long pts = RewardCore.pointsFor(item.id, outcome, raw, stars, level, e1, e2);
            int wantCoin = RewardCore.coinsFor(item.id, outcome, raw, stars, level, e1, e2);
            long now = System.currentTimeMillis();
            int todayPlayer = store.playerTodayCoins(playerId, now);
            int todayFamily = store.todayCoins(now);
            int give = RewardCore.clampCoins(wantCoin, todayPlayer, todayFamily);

            if (pts > 0) {
                ScoreReport.publish(getApplicationContext(), RewardCore.GAME_ID, playerId,
                        RewardCore.playerName(playerId), pts);
            }
            if (give > 0) {
                store.addTodayCoins(playerId, give, now);
                CoinReport.earn(getApplicationContext(), RewardCore.GAME_ID, playerId, give);
            }
            store.recordResult(item.id, raw, pts);

            int playerAfter = store.playerTodayCoins(playerId, now);
            int familyAfter = store.todayCoins(now);
            String capReason = give == 0 && wantCoin > 0
                    ? (todayPlayer >= RewardCore.PLAYER_DAILY_COIN_CAP ? "个人已满" : "全家已满") : "";
            String msg;
            if (give > 0) {
                msg = String.format(Locale.US, "上局 +%d 积分 · 金币 +%d · 我的今日 %d/%d",
                        pts, give, playerAfter, RewardCore.PLAYER_DAILY_COIN_CAP);
            } else if ("个人已满".equals(capReason)) {
                msg = String.format(Locale.US, "上局 +%d 积分 · 我的今日已满(%d/%d)",
                        pts, playerAfter, RewardCore.PLAYER_DAILY_COIN_CAP);
            } else if ("全家已满".equals(capReason)) {
                msg = String.format(Locale.US, "上局 +%d 积分 · 全家今日已满(%d/%d)",
                        pts, familyAfter, RewardCore.DAILY_COIN_CAP);
            } else {
                msg = String.format(Locale.US, "上局 +%d 积分", pts);
            }
            if (sidePanel != null) sidePanel.setLastReward(msg);
            menuOverlay.setLastReward(msg);
            Toast.makeText(getApplicationContext(), String.format(Locale.US,
                            "本局 +%d 积分 · 实发金币 +%d · 我的今日 %d/%d%s",
                            pts, give, playerAfter, RewardCore.PLAYER_DAILY_COIN_CAP,
                            capReason.length() > 0 ? "（" + capReason + "）" : ""),
                    Toast.LENGTH_LONG).show();
            Log.i(TAG, String.format(Locale.US,
                    "ROUND_REWARD game=%s player=%s outcome=%s raw=%d pts=%d wantCoin=%d giveCoin=%d todayAfter=%d playerTodayAfter=%d",
                    item.id, playerId, outcome, raw, pts, wantCoin, give, familyAfter, playerAfter));
        } catch (Throwable t) {
            Log.w(TAG, "round reward failed", t);
        }
    }

    private void handlePartialResult(String json) {
        try {
            JSONObject o = new JSONObject(json);
            if (!"partial".equals(o.optString("outcome"))) return;
            long raw = o.optLong("rawScore", 0L);
            int level = o.optInt("level", 1);
            int e1 = o.optInt("e1", 0);
            int e2 = o.optInt("e2", 0);
            long pts = RewardCore.partialPoints(item.id, "partial", raw, 0, level, e1, e2);
            if (pts > 0) {
                ScoreReport.publish(getApplicationContext(), RewardCore.GAME_ID, playerId,
                        RewardCore.playerName(playerId), pts);
                store.recordResult(item.id, raw, pts);
            }
            Toast.makeText(getApplicationContext(), String.format(Locale.US,
                            "中途退出：6 折补记 +%d 积分 · 实发金币 +0 · 我的今日 %d/%d",
                            pts, store.playerTodayCoins(playerId, System.currentTimeMillis()),
                            RewardCore.PLAYER_DAILY_COIN_CAP),
                    Toast.LENGTH_LONG).show();
            Log.i(TAG, "PARTIAL_REWARD game=" + item.id + " player=" + playerId
                    + " raw=" + raw + " pts=" + pts + " coin=0");
        } catch (Throwable t) {
            Log.w(TAG, "partial reward failed", t);
        }
    }

    // ------------------------------------------------------------------ lifecycle

    @Override
    protected void onResume() {
        super.onResume();
        getWindow().getDecorView().setSystemUiVisibility(fullscreenFlags());
        if (!menuOverlay.isOpen()) setWebPaused(false);
    }

    @Override
    protected void onPause() {
        if (stick != null) stick.reset();
        releaseBridgeKeys();
        setWebPaused(true);
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        mainHandler.removeCallbacksAndMessages(null);
        if (stick != null) stick.reset();
        if (web != null) {
            web.removeJavascriptInterface("MiniHost");
            web.stopLoading();
            web.loadUrl("about:blank");
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    // ------------------------------------------------------------------ overlay

    private final class MenuOverlay extends View {

        private static final String[] ITEMS = {"继续游戏", "重新开始", "返回大厅"};
        private static final String[] LAND_ITEMS = {"继续游戏", "重新开始", "返回大厅", ""};
        private boolean opened;
        private boolean exiting;
        private int selected = 0;
        private String lastReward = "";
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF tmp = new RectF();

        MenuOverlay(PlayActivity ctx) {
            super(ctx);
        }

        boolean isOpen() {
            return opened;
        }

        void open() {
            opened = true;
            exiting = false;
            selected = 0;
            setVisibility(View.VISIBLE);
            bringToFront();
            invalidate();
        }

        void close() {
            opened = false;
            exiting = false;
            setVisibility(View.GONE);
        }

        void setExiting(boolean v) {
            exiting = v;
            invalidate();
        }

        void setLastReward(String msg) {
            lastReward = msg == null ? "" : msg;
            if (opened) invalidate();
        }

        private String[] items() {
            if (!item.portrait) {
                LAND_ITEMS[3] = "局内操作说明：" + (store.tipsOn() ? "显示中（点按隐藏）" : "已隐藏（点按显示）");
                return LAND_ITEMS;
            }
            return ITEMS;
        }

        void action(int action) {
            if (exiting) return;
            int count = items().length;
            switch (action) {
                case PadKeys.UP:
                    selected = (selected + count - 1) % count;
                    invalidate();
                    break;
                case PadKeys.DOWN:
                    selected = (selected + 1) % count;
                    invalidate();
                    break;
                case PadKeys.LEFT:
                    selected = (selected + count - 1) % count;
                    invalidate();
                    break;
                case PadKeys.RIGHT:
                    selected = (selected + 1) % count;
                    invalidate();
                    break;
                case PadKeys.BACK:
                case PadKeys.B:
                    closeMenuResume();
                    break;
                case PadKeys.SELECT:
                case PadKeys.OK:
                    if (selected == 0) closeMenuResume();
                    else if (selected == 1) restartGame();
                    else if (selected == 2) exitToHall();
                    else {
                        boolean on = !store.tipsOn();
                        store.setTipsOn(on);
                        applyTipsVisibility();
                        invalidate();
                    }
                    break;
                default:
                    break;
            }
        }

        private void txt(Canvas c, String s, float x, float y, float size, int col, boolean bold, Paint.Align al) {
            p.setStyle(Paint.Style.FILL);
            p.setShader(null);
            p.setColor(col);
            p.setTextSize(size);
            p.setFakeBoldText(bold);
            p.setTextAlign(al);
            c.drawText(s, x, y, p);
        }

        @Override
        protected void onDraw(Canvas c) {
            int w = getWidth(), h = getHeight();
            if (w <= 0 || h <= 0) return;
            c.drawColor(0xC8080618);
            float scale = Math.min(w / 1920f, h / 1080f);
            float ox = (w - 1920f * scale) / 2f;
            float oy = (h - 1080f * scale) / 2f;
            c.save();
            c.translate(ox, oy);
            c.scale(scale, scale);

            float cx = 480f, cy = 110f, cw = 960f, ch = 860f;
            p.setStyle(Paint.Style.FILL);
            p.setColor(0xFF221C42);
            c.drawRoundRect(cx, cy, cx + cw, cy + ch, 32f, 32f, p);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(3f);
            p.setColor(item.accent);
            c.drawRoundRect(cx + 1.5f, cy + 1.5f, cx + cw - 1.5f, cy + ch - 1.5f, 30f, 30f, p);

            txt(c, item.title + " · 游戏菜单", cx + cw / 2f, cy + 76f, 42f, 0xFFF5F2FF, true, Paint.Align.CENTER);
            txt(c, "当前家人：" + RewardCore.playerName(playerId)
                            + "  ·  方向键选择 · A/SELECT 确认 · B/START 继续",
                    cx + cw / 2f, cy + 120f, 23f, 0xFFB9B3D6, false, Paint.Align.CENTER);

            String[] menuItems = items();
            boolean compact = menuItems.length > ITEMS.length;
            for (int i = 0; i < menuItems.length; i++) {
                float y = compact ? cy + 134f + i * 76f : cy + 154f + i * 92f;
                boolean sel = i == selected;
                p.setStyle(Paint.Style.FILL);
                p.setColor(sel ? 0xFF353063 : 0xFF1A1536);
                tmp.set(cx + 120f, y, cx + cw - 120f, y + (compact ? 62f : 76f));
                c.drawRoundRect(tmp, 20f, 20f, p);
                if (sel) {
                    p.setStyle(Paint.Style.STROKE);
                    p.setStrokeWidth(3f);
                    p.setColor(0xFFA8E663);
                    c.drawRoundRect(tmp, 20f, 20f, p);
                }
                txt(c, menuItems[i], cx + cw / 2f, y + (compact ? 41f : 50f), compact ? 28f : 32f,
                        sel ? 0xFFA8E663 : 0xFFF5F2FF, true, Paint.Align.CENTER);
            }

            float lineY = cy + 446f;
            p.setStyle(Paint.Style.FILL);
            p.setColor(0x26FFFFFF);
            c.drawRect(cx + 90f, lineY, cx + cw - 90f, lineY + 2f, p);
            txt(c, "按键说明", cx + 96f, lineY + 42f, 24f, item.accent, true, Paint.Align.LEFT);

            int n = Math.min(item.tips.length, 6);
            for (int i = 0; i < n; i++) {
                txt(c, item.tips[i], cx + 96f, lineY + 84f + i * 40f, 24f, 0xFFE6E1F8, false, Paint.Align.LEFT);
            }

            if (exiting) {
                txt(c, "正在结算本局并返回大厅…", cx + cw / 2f, cy + ch - 30f, 24f, 0xFFFFD25A, true, Paint.Align.CENTER);
            } else if (lastReward.length() > 0) {
                txt(c, lastReward, cx + cw / 2f, cy + ch - 30f, 24f, 0xFFFFD25A, false, Paint.Align.CENTER);
            } else {
                txt(c, "提示：中途退出 6 折补积分不发金币；整局发币单人日限 15、全家日限 30",
                        cx + cw / 2f, cy + ch - 30f, 22f, 0xFFB9B3D6, false, Paint.Align.CENTER);
            }

            c.restore();
        }
    }
}
