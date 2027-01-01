package com.family.minigames;

import android.view.KeyEvent;

/** 红外遥控器 + USB 手柄按键统一映射为抽象动作。 */
public final class PadKeys {

    public static final int NONE = 0;
    public static final int LEFT = 1;
    public static final int RIGHT = 2;
    public static final int UP = 3;
    public static final int DOWN = 4;
    public static final int OK = 5;
    public static final int BACK = 6;
    public static final int X = 7;
    public static final int Y = 8;
    public static final int LB = 9;
    public static final int RB = 10;
    public static final int MANUAL = 11;
    public static final int B = 12;
    public static final int SELECT = 13;

    private PadKeys() {
    }

    public static boolean isVolume(int keyCode) {
        return keyCode == KeyEvent.KEYCODE_VOLUME_UP || keyCode == KeyEvent.KEYCODE_VOLUME_DOWN
                || keyCode == KeyEvent.KEYCODE_VOLUME_MUTE;
    }

    public static int actionOf(int keyCode) {
        switch (keyCode) {
            case KeyEvent.KEYCODE_DPAD_LEFT:
            case KeyEvent.KEYCODE_SYSTEM_NAVIGATION_LEFT:
                return LEFT;
            case KeyEvent.KEYCODE_DPAD_RIGHT:
            case KeyEvent.KEYCODE_SYSTEM_NAVIGATION_RIGHT:
                return RIGHT;
            case KeyEvent.KEYCODE_DPAD_UP:
            case KeyEvent.KEYCODE_SYSTEM_NAVIGATION_UP:
                return UP;
            case KeyEvent.KEYCODE_DPAD_DOWN:
            case KeyEvent.KEYCODE_SYSTEM_NAVIGATION_DOWN:
                return DOWN;
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_NUMPAD_ENTER:
            case KeyEvent.KEYCODE_SPACE:
            case KeyEvent.KEYCODE_BUTTON_A:
                return OK;
            case KeyEvent.KEYCODE_BACK:
                return BACK;
            case KeyEvent.KEYCODE_BUTTON_B:
                return B;
            case KeyEvent.KEYCODE_BUTTON_SELECT:
                return SELECT;
            case KeyEvent.KEYCODE_BUTTON_X:
                return X;
            case KeyEvent.KEYCODE_BUTTON_Y:
            case KeyEvent.KEYCODE_TAB:
                return Y;
            case KeyEvent.KEYCODE_BUTTON_L1:
            case KeyEvent.KEYCODE_BUTTON_L2:
            case KeyEvent.KEYCODE_PAGE_UP:
                return LB;
            case KeyEvent.KEYCODE_BUTTON_R1:
            case KeyEvent.KEYCODE_BUTTON_R2:
            case KeyEvent.KEYCODE_PAGE_DOWN:
                return RB;
            case KeyEvent.KEYCODE_MENU:
            case KeyEvent.KEYCODE_BUTTON_MODE:
            case KeyEvent.KEYCODE_BUTTON_START:
                return MANUAL;
            default:
                return NONE;
        }
    }

    /** 局内持续型动作名；非局内动作返回 null。 */
    public static String bridgeName(int action) {
        switch (action) {
            case LEFT: return "left";
            case RIGHT: return "right";
            case UP: return "up";
            case DOWN: return "down";
            case OK: return "ok";
            case X: return "x";
            case Y: return "y";
            case LB: return "lb";
            case RB: return "rb";
            case B: return "b";
            case SELECT: return "sel";
            default: return null;
        }
    }
}
