package com.family.minigames;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.View;

import java.util.ArrayList;
import java.util.List;

/** 横屏游戏原生中文手柄说明叠层：画在 WebView 上层，不占游戏帧率、不改 HTML。 */
public final class LandscapeTipsView extends View {

    private final Games.Item item;
    private final LandscapeTipsLayout.Spec[] specs;
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF tmp = new RectF();

    public LandscapeTipsView(Context ctx, Games.Item item, LandscapeTipsLayout.Spec[] specs) {
        super(ctx);
        this.item = item;
        this.specs = specs;
    }

    private void txt(Canvas c, String s, float x, float y, float size, int col, boolean bold, Paint.Align al) {
        p.setStyle(Paint.Style.FILL);
        p.setColor(col);
        p.setTextSize(size);
        p.setFakeBoldText(bold);
        p.setTextAlign(al);
        c.drawText(s, x, y, p);
    }

    private void box(Canvas c, LandscapeTipsLayout.Spec s, int bg) {
        p.setStyle(Paint.Style.FILL);
        p.setColor(bg);
        c.drawRoundRect(tmp, s.h >= 40f ? 14f : 8f, s.h >= 40f ? 14f : 8f, p);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(2f);
        p.setColor(0x66FFFFFF);
        c.drawRoundRect(tmp, s.h >= 40f ? 14f : 8f, s.h >= 40f ? 14f : 8f, p);
    }

    @Override
    protected void onDraw(Canvas c) {
        super.onDraw(c);
        int w = getWidth(), h = getHeight();
        if (w <= 0 || h <= 0) return;
        c.save();
        c.scale(w / 1920f, h / 1080f);
        for (LandscapeTipsLayout.Spec s : specs) {
            if (s.mode == LandscapeTipsLayout.LINE) drawLine(c, s);
            else if (s.mode == LandscapeTipsLayout.FLOW) drawFlow(c, s);
            else drawCard(c, s);
        }
        c.restore();
    }

    private void drawLine(Canvas c, LandscapeTipsLayout.Spec s) {
        tmp.set(s.x, s.y, s.x + s.w, s.y + s.h);
        p.setStyle(Paint.Style.FILL);
        p.setColor(s.bgColor);
        c.drawRoundRect(tmp, 8f, 8f, p);
        float size = s.fontSize;
        p.setFakeBoldText(false);
        p.setTextSize(size);
        while (size > 13f && p.measureText(s.line) > s.w - 20f) {
            size -= 1f;
            p.setTextSize(size);
        }
        txt(c, s.line, s.x + s.w / 2f, s.y + s.h / 2f + size * 0.35f, size, 0xFFF5F2FF, false, Paint.Align.CENTER);
    }

    private void drawFlow(Canvas c, LandscapeTipsLayout.Spec s) {
        String[] tips = LandscapeTipsLayout.pickTips(item, s);
        float maxW = s.w - 40f;
        List<List<String>> rows = null;
        float size = s.fontSize, rowH = 0;
        for (float trySize = s.fontSize; trySize >= 14f; trySize -= 1f) {
            p.setFakeBoldText(false);
            p.setTextSize(trySize);
            List<List<String>> cand = new ArrayList<>();
            List<String> cur = new ArrayList<>();
            float curW = 0f;
            for (String t : tips) {
                float tw = p.measureText(t);
                float sep = cur.isEmpty() ? 0f : 26f;
                if (!cur.isEmpty() && curW + sep + tw > maxW) {
                    cand.add(cur);
                    cur = new ArrayList<>();
                    curW = 0f;
                    sep = 0f;
                }
                cur.add(t);
                curW += sep + tw;
            }
            if (!cur.isEmpty()) cand.add(cur);
            rowH = trySize * 1.5f;
            rows = cand;
            size = trySize;
            if (rows.size() * rowH <= s.h - 14f) break;
        }
        tmp.set(s.x, s.y, s.x + s.w, s.y + s.h);
        box(c, s, s.bgColor);
        float blockH = rows.size() * rowH;
        float baseY = s.y + (s.h - blockH) / 2f + rowH * 0.74f;
        for (int r = 0; r < rows.size(); r++) {
            List<String> row = rows.get(r);
            float lineW = 0f;
            for (int i = 0; i < row.size(); i++) {
                if (i > 0) lineW += 26f;
                lineW += p.measureText(row.get(i));
            }
            float cx = s.x + (s.w - lineW) / 2f;
            float y = baseY + r * rowH;
            for (int i = 0; i < row.size(); i++) {
                if (i > 0) {
                    txt(c, "·", cx + 10f, y, size, item.accent, true, Paint.Align.LEFT);
                    cx += 26f;
                }
                txt(c, row.get(i), cx, y, size, 0xFFF5F2FF, false, Paint.Align.LEFT);
                cx += p.measureText(row.get(i));
            }
        }
    }

    private List<String> wrap(String s, float maxW) {
        List<String> out = new ArrayList<>();
        String rest = s;
        while (rest.length() > 0) {
            int n = p.breakText(rest, true, maxW, null);
            if (n <= 0) n = 1;
            if (n < rest.length() && rest.length() - n < 3) n = Math.max(1, rest.length() - 3);
            out.add(rest.substring(0, n));
            rest = rest.substring(n);
        }
        return out;
    }

    private void drawCard(Canvas c, LandscapeTipsLayout.Spec s) {
        tmp.set(s.x, s.y, s.x + s.w, s.y + s.h);
        box(c, s, s.bgColor);
        String[] tips = LandscapeTipsLayout.pickTips(item, s);
        float padX = 18f, topPad = 40f, bottomReserve = 34f;
        float maxTextW = s.w - padX * 2f;

        float size = s.fontSize;
        List<List<String>> linesPerTip = new ArrayList<>();
        float totalH = 0f, lineStep = 0f;
        for (float trySize = s.fontSize; trySize >= 13f; trySize -= 0.5f) {
            size = trySize;
            p.setFakeBoldText(false);
            p.setTextSize(size);
            lineStep = size * 1.32f;
            linesPerTip = new ArrayList<>();
            totalH = 0f;
            for (String t : tips) {
                List<String> ls = wrap(t, maxTextW);
                linesPerTip.add(ls);
                totalH += ls.size() * lineStep + size * 0.28f;
            }
            if (topPad + totalH + bottomReserve <= s.h) break;
        }

        txt(c, "手柄操作", s.x + padX, s.y + 30f, Math.min(24f, size + 4f), item.accent, true, Paint.Align.LEFT);
        float y = s.y + topPad + size * 0.8f;
        for (List<String> ls : linesPerTip) {
            for (String ln : ls) {
                txt(c, ln, s.x + padX, y, size, 0xFFE6E1F8, false, Paint.Align.LEFT);
                y += lineStep;
            }
            y += size * 0.28f;
        }
        String footer = s.w >= 300f ? "START 菜单 · 可开关说明" : "START 菜单";
        txt(c, footer, s.x + s.w / 2f, s.y + s.h - 11f, s.w >= 300f ? 15f : 13f, 0xFFA8E663, false, Paint.Align.CENTER);
    }
}
