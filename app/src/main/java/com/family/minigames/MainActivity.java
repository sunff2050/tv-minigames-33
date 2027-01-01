package com.family.minigames;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;

import com.family.audio.AudioKit;
import com.family.coins.CoinReport;

/** 小游戏合集大厅 Activity：管菜单 BGM、顶部家人/金币信息、遥控器与手柄输入路由。 */
public final class MainActivity extends Activity implements HallView.Listener {

    private static final String TAG = "MiniGames";

    private final Handler handler = new Handler(Looper.getMainLooper());
    private MiniStore store;
    private HallView hall;
    private AudioKit audio;
    private StickNav stick;
    private long lastNavAt = 0L;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().getDecorView().setSystemUiVisibility(fullscreenFlags());
        store = new MiniStore(this);

        hall = new HallView(this, store, this);
        setContentView(hall);
        hall.requestFocus();

        stick = new StickNav(handler, new StickNav.Callback() {
            @Override
            public void onStickAction(int action, boolean down, boolean repeat) {
                if (down) hall.onAction(action);
            }
        });

        audio = new AudioKit(getApplicationContext(), RewardCore.GAME_ID);
        try {
            audio.init();
        } catch (Throwable t) {
            Log.w(TAG, "audio init failed", t);
        }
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

    @Override
    protected void onResume() {
        super.onResume();
        getWindow().getDecorView().setSystemUiVisibility(fullscreenFlags());
        try {
            audio.playBgm();
        } catch (Throwable t) {
            Log.w(TAG, "bgm play failed", t);
        }
        refreshCoins();
    }

    @Override
    protected void onPause() {
        super.onPause();
        stick.reset();
        try {
            audio.pauseBgm();
        } catch (Throwable ignored) {
        }
    }

    @Override
    protected void onDestroy() {
        stick.reset();
        try {
            audio.release();
        } catch (Throwable ignored) {
        }
        super.onDestroy();
    }

    private void refreshCoins() {
        final long now = System.currentTimeMillis();
        new Thread(new Runnable() {
            @Override
            public void run() {
                final int bal = CoinReport.balance(getApplicationContext());
                final int today = store.todayCoins(now);
                handler.post(new Runnable() {
                    @Override
                    public void run() {
                        hall.refreshData(bal, today, now);
                    }
                });
            }
        }).start();
    }

    @Override
    public void onLaunchGame(Games.Item item) {
        Intent i = new Intent(this, PlayActivity.class);
        i.putExtra("game", item.id);
        startActivity(i);
        overridePendingTransition(0, 0);
    }

    @Override
    public void onPlayerChanged(String playerId) {
        Log.i(TAG, "PLAYER changed to " + playerId);
    }

    @Override
    public void onExitHall() {
        openShell();
    }

    private void openShell() {
        try {
            Intent it = getPackageManager().getLaunchIntentForPackage("com.family.box");
            if (it != null) {
                it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                startActivity(it);
                finish();
                overridePendingTransition(0, 0);
                return;
            }
        } catch (Throwable t) {
            Log.w(TAG, "open shell failed", t);
        }
        finish();
        overridePendingTransition(0, 0);
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int code = event.getKeyCode();
        if (PadKeys.isVolume(code)) return super.dispatchKeyEvent(event);
        int action = PadKeys.actionOf(code);
        if (action != PadKeys.NONE) {
            if (event.getAction() == KeyEvent.ACTION_DOWN) {
                int rep = event.getRepeatCount();
                long now = SystemClock.uptimeMillis();
                boolean nav = action == PadKeys.LEFT || action == PadKeys.RIGHT
                        || action == PadKeys.UP || action == PadKeys.DOWN;
                if (rep == 0 || (nav && now - lastNavAt >= 220L)) {
                    if (nav) lastNavAt = now;
                    hall.onAction(action);
                }
            }
            return true;
        }
        return true;
    }

    @Override
    public boolean dispatchGenericMotionEvent(MotionEvent event) {
        if (stick.onMotion(event)) return true;
        return super.dispatchGenericMotionEvent(event);
    }

    @Override
    public void onBackPressed() {
        onExitHall();
    }
}
