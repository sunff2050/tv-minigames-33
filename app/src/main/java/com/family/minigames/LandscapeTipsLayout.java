package com.family.minigames;

/**
 * 16 款横屏游戏中文手柄说明卡布局表（纯 Java，1920×1080 逻辑坐标，PC 门禁可直接测）。
 * 原则：优先实色原位盖住英文键位提示；其余选画面外沿/侧翼空区，用半透明深底尽量不遮挡游戏。
 */
public final class LandscapeTipsLayout {

    public static final int CARD = 0; // 圆角卡片：标题 + tips 逐条折行 + 底部 START 提示
    public static final int FLOW = 1; // 宽横带：tips 分段流式平铺多行（原位替换英文说明带）
    public static final int LINE = 2; // 单行短句胶囊（原位替换一行英文提示）

    public static final class Spec {
        public final int mode;
        public final float x, y, w, h;
        public final float fontSize;
        public final int bgColor;
        public final int[] indices;
        public final String line;

        Spec(int mode, float x, float y, float w, float h, float fontSize, int bgColor,
             int[] indices, String line) {
            this.mode = mode;
            this.x = x;
            this.y = y;
            this.w = w;
            this.h = h;
            this.fontSize = fontSize;
            this.bgColor = bgColor;
            this.indices = indices;
            this.line = line;
        }
    }

    private LandscapeTipsLayout() {
    }

    private static Spec card(float x, float y, float w, float h, float font, int[] idx) {
        return new Spec(CARD, x, y, w, h, font, 0xDC141024, idx, null);
    }

    private static Spec flow(float x, float y, float w, float h, float font, int bg) {
        return new Spec(FLOW, x, y, w, h, font, bg, null, null);
    }

    private static Spec line(float x, float y, float w, float h, float font, int bg, String text) {
        return new Spec(LINE, x, y, w, h, font, bg, null, text);
    }

    public static Spec[] forGame(String id) {
        if (id == null) return null;
        switch (id) {
            case "racer":
                return new Spec[]{line(600, 976, 720, 48, 20, 0xF2141024,
                        "方向键 油门转向 · A/OK 漂移 · X/氮气 · B 刹车")};
            case "bubble":
                return new Spec[]{card(44, 300, 576, 244, 25, new int[]{0, 1, 2}),
                        card(1300, 300, 576, 244, 25, new int[]{3, 4}),
                        line(560, 1018, 800, 42, 20, 0xFF0C132E,
                                "左右 瞄准 · A/OK 发射 · X 或 SELECT 换球")};
            case "fighter":
                return new Spec[]{flow(236, 932, 1448, 98, 23, 0xF8121B30)};
            case "drift":
                return new Spec[]{line(608, 1028, 704, 38, 19, 0xF2141024,
                        "方向键 油门转向 · A/OK 漂移 · X/Y 氮气 · B 复位")};
            case "pilot":
                return new Spec[]{line(596, 1030, 728, 44, 20, 0xF2141024,
                        "方向键 转向俯仰 · X/Y 油门 · B 拉起 · A/OK 暂停")};
            case "archer":
                return new Spec[]{line(558, 1020, 804, 44, 20, 0xF2141024,
                        "上下调角度 左右调力度 · A/OK 或 X 放箭 · 看风向")};
            case "fishing":
                return new Spec[]{card(24, 712, 344, 292, 20, null)};
            case "hole":
                return new Spec[]{card(14, 248, 238, 316, 18, null)};
            case "pondtd":
                return new Spec[]{card(10, 236, 236, 446, 18, null),
                        line(1316, 768, 336, 32, 18, 0xFF25344D,
                                "A 建塔 · SELECT 换塔 · Y 升级")};
            case "neon":
                return new Spec[]{card(36, 148, 352, 380, 21, null)};
            case "gardtd":
                return new Spec[]{card(6, 300, 210, 390, 17, null)};
            case "beat":
                return new Spec[]{card(40, 820, 536, 224, 20, null)};
            case "doge":
                return new Spec[]{flow(282, 116, 1356, 108, 24, 0xFA101828)};
            case "snake":
                return new Spec[]{card(16, 624, 280, 316, 19, null)};
            case "town":
                return new Spec[]{flow(120, 980, 1680, 88, 22, 0xFF242040)};
            case "vine":
                return new Spec[]{card(24, 640, 336, 268, 20, null)};
            default:
                return null;
        }
    }

    /** 取某张卡要显示的 tips 原文列表。 */
    public static String[] pickTips(Games.Item item, Spec spec) {
        if (spec.indices == null) return item.tips;
        String[] out = new String[spec.indices.length];
        for (int i = 0; i < spec.indices.length; i++) {
            int k = spec.indices[i];
            out[i] = k >= 0 && k < item.tips.length ? item.tips[k] : "";
        }
        return out;
    }
}
