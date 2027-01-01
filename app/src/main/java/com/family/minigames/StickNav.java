package com.family.minigames;

import android.os.Handler;
import android.view.InputDevice;
import android.view.MotionEvent;

/** 左摇杆 / 十字帽轴 → 四个方向动作：死区过滤 + 首次触发 + 170ms 自动连发。 */
public final class StickNav {

    public interface Callback {
        void onStickAction(int action, boolean down, boolean repeat);
    }

    private static final float DEADZONE = 0.5f;

    private final Handler handler;
    private final Callback cb;
    private boolean l, r, u, d, scheduled;
    private final Runnable repeatTask = new Runnable() {
        @Override
        public void run() {
            if (!l && !r && !u && !d) {
                scheduled = false;
                return;
            }
            fireHeld();
            handler.postDelayed(this, 170L);
        }
    };

    public StickNav(Handler handler, Callback cb) {
        this.handler = handler;
        this.cb = cb;
    }

    public boolean onMotion(MotionEvent event) {
        if (event.getAction() != MotionEvent.ACTION_MOVE) return false;
        int src = event.getSource();
        boolean fromJoy = (src & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK
                || (src & InputDevice.SOURCE_DPAD) == InputDevice.SOURCE_DPAD;
        if (!fromJoy) return false;

        float hx = event.getAxisValue(MotionEvent.AXIS_HAT_X);
        float hy = event.getAxisValue(MotionEvent.AXIS_HAT_Y);
        float ax = event.getAxisValue(MotionEvent.AXIS_X);
        float ay = event.getAxisValue(MotionEvent.AXIS_Y);
        float x = Math.abs(hx) > DEADZONE ? hx : ax;
        float y = Math.abs(hy) > DEADZONE ? hy : ay;

        update(PadKeys.LEFT, x < -DEADZONE);
        update(PadKeys.RIGHT, x > DEADZONE);
        update(PadKeys.UP, y < -DEADZONE);
        update(PadKeys.DOWN, y > DEADZONE);
        return true;
    }

    private void update(int action, boolean active) {
        boolean was;
        switch (action) {
            case PadKeys.LEFT: was = l; l = active; break;
            case PadKeys.RIGHT: was = r; r = active; break;
            case PadKeys.UP: was = u; u = active; break;
            default: was = d; d = active; break;
        }
        if (active && !was) cb.onStickAction(action, true, false);
        else if (!active && was) cb.onStickAction(action, false, false);
        syncTimer();
    }

    private void syncTimer() {
        boolean any = l || r || u || d;
        if (any && !scheduled) {
            scheduled = true;
            handler.removeCallbacks(repeatTask);
            handler.postDelayed(repeatTask, 380L);
        } else if (!any && scheduled) {
            scheduled = false;
            handler.removeCallbacks(repeatTask);
        }
    }

    private void fireHeld() {
        if (l) cb.onStickAction(PadKeys.LEFT, true, true);
        if (r) cb.onStickAction(PadKeys.RIGHT, true, true);
        if (u) cb.onStickAction(PadKeys.UP, true, true);
        if (d) cb.onStickAction(PadKeys.DOWN, true, true);
    }

    public void reset() {
        handler.removeCallbacks(repeatTask);
        scheduled = false;
        if (l) cb.onStickAction(PadKeys.LEFT, false, false);
        if (r) cb.onStickAction(PadKeys.RIGHT, false, false);
        if (u) cb.onStickAction(PadKeys.UP, false, false);
        if (d) cb.onStickAction(PadKeys.DOWN, false, false);
        l = r = u = d = false;
    }
}
