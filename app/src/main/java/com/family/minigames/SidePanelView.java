package com.family.minigames;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.view.View;

/** 竖屏小游戏左右两侧的原生信息面板：显示游戏名、当前家人、最佳成绩、金币与按键表。 */
public final class SidePanelView extends View {

    private final Games.Item item;
    private final MiniStore store;
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private String lastRewardMsg = "";

    public SidePanelView(Context ctx, Games.Item item, MiniStore store) {
        super(ctx);
        this.item = item;
        this.store = store;
    }

    public void setLastReward(String msg) {
        lastRewardMsg = msg == null ? "" : msg;
        invalidate();
    }

    private void txt(Canvas c, String s, float x, float y, float size, int color, boolean bold, Paint.Align al) {
        p.setStyle(Paint.Style.FILL);
        p.setShader(null);
        p.setColor(color);
        p.setTextSize(size);
        p.setFakeBoldText(bold);
        p.setTextAlign(al);
        c.drawText(s, x, y, p);
    }

    private void box(Canvas c, float x, float y, float w, float h, float r, int color) {
        p.setStyle(Paint.Style.FILL);
        p.setColor(color);
        c.drawRoundRect(x, y, x + w, y + h, r, r, p);
    }

    @Override
    protected void onDraw(Canvas c) {
        super.onDraw(c);
        int w = getWidth(), h = getHeight();
        c.drawColor(0xFF141024);
        if (!item.portrait || w <= 0 || h <= 0) return;

        float scale = Math.min(w / 1920f, h / 1080f);
        float ox = (w - 1920f * scale) / 2f;
        float oy = (h - 1080f * scale) / 2f;
        c.save();
        c.translate(ox, oy);
        c.scale(scale, scale);

        float webW = 1080f * 9f / 16f;
        float leftW = (1920f - webW) / 2f;
        drawOneSide(c, 0f, leftW, 34f, leftW - 68f);
        drawOneSide(c, leftW + webW, leftW, leftW + webW + 34f, leftW - 68f);

        c.restore();
    }

    private void drawOneSide(Canvas c, float panelX, float panelW, float x, float cw) {
        txt(c, "小游戏合集", x, 78f, 26f, 0xFFB9B3D6, false, Paint.Align.LEFT);
        txt(c, item.title, x, 140f, 50f, item.accent, true, Paint.Align.LEFT);
        box(c, x, 166f, cw, 2f, 1f, 0x33FFFFFF);

        box(c, x, 196f, cw, 108f, 18f, 0xFF242040);
        txt(c, "当前家人", x + 22f, 234f, 22f, 0xFFB9B3D6, false, Paint.Align.LEFT);
        txt(c, RewardCore.playerName(store.playerId()), x + 22f, 282f, 36f, 0xFFFFFFFF, true, Paint.Align.LEFT);

        long bestPts = store.bestPoints(item.id);
        long bestRaw = store.bestRaw(item.id);
        box(c, x, 322f, cw, 184f, 18f, 0xFF242040);
        txt(c, "本游戏最佳积分", x + 22f, 362f, 22f, 0xFFB9B3D6, false, Paint.Align.LEFT);
        txt(c, bestPts > 0 ? String.valueOf(bestPts) : "—", x + 22f, 414f, 40f, 0xFFFFD25A, true, Paint.Align.LEFT);
        txt(c, Games.rawBestLabel(item.id) + "：" + (bestRaw > 0 ? String.valueOf(bestRaw) : "—"),
                x + 22f, 474f, 23f, 0xFFF5F2FF, false, Paint.Align.LEFT);

        txt(c, "按键操作", x, 562f, 28f, 0xFFF5F2FF, true, Paint.Align.LEFT);
        float ty = 610f;
        p.setFakeBoldText(false);
        p.setTextSize(23f);
        for (String tip : item.tips) {
            if (ty > 916f) break;
            int n = p.breakText(tip, true, cw - 24f, null);
            if (n >= tip.length()) {
                txt(c, tip, x, ty, 23f, 0xFFD9D4F2, false, Paint.Align.LEFT);
                ty += 42f;
            } else {
                if (tip.length() - n < 3) n = Math.max(1, n - 3);
                txt(c, tip.substring(0, n), x, ty, 23f, 0xFFD9D4F2, false, Paint.Align.LEFT);
                txt(c, tip.substring(n), x + 12f, ty + 32f, 23f, 0xFFB9B3D6, false, Paint.Align.LEFT);
                ty += 70f;
            }
        }

        box(c, x, 960f, cw, 64f, 16f, 0xFF2A2350);
        txt(c, "START 菜单 · 可重开回大厅", x + cw / 2f, 1001f, 25f, 0xFFA8E663, true, Paint.Align.CENTER);
        if (lastRewardMsg.length() > 0) {
            txt(c, lastRewardMsg, x, 936f, 20f, 0xFFFFD25A, false, Paint.Align.LEFT);
        }
    }
}
