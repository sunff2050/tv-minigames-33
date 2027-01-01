package com.family.minigames;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.view.View;

/** 小游戏合集大厅（1920×1080 逻辑画布等比缩放，遥控器/手柄纯按键操作）。 */
public final class HallView extends View {

    public interface Listener {
        void onLaunchGame(Games.Item item);
        void onPlayerChanged(String playerId);
        void onExitHall();
    }

    private static final float DW = 1920f, DH = 1080f;
    private static final float LEFT = 96f, TOP = 192f;
    private static final float CARD_W = 552f, CARD_H = 334f;
    private static final float GAP_X = 36f, GAP_Y = 32f;
    private static final float COLS = Games.COLS;

    private static final int C_PAPER = 0xFFF5F2FF, C_MUTED = 0xFFB9B3D6, C_GOLD = 0xFFFFD25A;
    private static final int C_LIME = 0xFFA8E663, C_PANEL = 0xFF242040, C_PANEL_HI = 0xFF2F2856;

    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint.FontMetrics fm = new Paint.FontMetrics();
    private final RectF rect = new RectF();
    private final Path path = new Path();
    private final MiniStore store;
    private final Listener listener;
    private final String[] manualRuleSummary = {
            "方向选格、A 落子；X 提示、Y/B 悔棋；LB/RB/SELECT 换关。按胜负发积分金币。",
            "左右或 LB/RB/X/Y 挡板，A/B 按住蓄力松开发射。3 球用完按得分结算。",
            "方向键转向油门刹车，A 开局/漂移，X/Y/LB/RB 氮气，B 刹车。限时冲点结算。",
            "左右瞄准、A 发射，X/Y/B/SELECT 换球。三消清台，触顶结算。",
            "左右移上跳下防，A 轻拳、X 踢、Y 重拳、LB/RB 重踢、B 格挡。三局两胜结算。",
            "上油门左右转向，A 开局/手刹漂移，X/Y/LB/RB 氮气，B 复位车辆。3 圈结算。",
            "上下推力左右平移，A 开始/下一关，LB/RB/Y 旋转，X 刹车，B 下移，SELECT 选关。",
            "方向键飞穿金环，X 加油 Y 减速，B 爬升，A 暂停恢复/坠机重开。按穿环得分结算。",
            "方向潜行捡宝箱，A 开局下潜，X/B/LB/RB 声呐探宝。氧尽按分数深度结算。",
            "左右换道上跳下滑，A 开局/跳跃，X 跳、B 下滑。摔倒或漏转弯按距离结算。",
            "左右漂跳荷叶，A 射击/开局，X/B 射击。落水按高度与射击分结算。",
            "方向移光标（可长按），A 选宝石相邻交换，X/SELECT 提示。按分数星数结算。",
            "左右瞄准、A/B/X/下 投水果，同级合成。堆过警戒线按总分结算。",
            "左右或 LB/RB 移挡板，A/X/B 发球射击。3 球用完按总分结算。",
            "上下调角度左右调力度，A/X/B 放箭。每关 6 支箭按环分结算。",
            "左右转炮，A/X/B 开炮，上下或 SELECT 调倍率。60 秒或捕满 40 条结算。",
            "按住方向吞物长大，A 开局。90 秒到时按黑洞排名与大小结算。",
            "左右转圆盘穿缺口，A 开始/下一关，X 暂停。踩红按层数连击结算。",
            "方向移天车，A/Y 下爪，X/SELECT 图鉴，B 关图鉴。10 币用完按只数结算。",
            "方向移高亮，A 配对/开局/下一局，X/SELECT 提示、Y 撤销、B 洗牌。",
            "方向移黄框，SELECT/X 换塔卡，A 建塔/看详情，Y 升级，B 取消，LB 发波、RB 倍速。",
            "左右转向上下油门刹车，A/SELECT 开局，X/Y/B 按住冲刺。按冲线名次结算。",
            "方向移格，A 开局/种植，SELECT/X/RB 下种子、LB 上一，Y 收阳光，B 取消。",
            "左/下/上/右对应四轨击键，X 第2轨、Y/B 第3轨、LB 第1轨、RB 第4轨；A 开局。",
            "左右移上跳，A 跳跃/确认，X/B 射击，Y/RB 下一武器、LB/SELECT 上一。击败 Boss 过关。",
            "方向转向（不可掉头），A 开局再来，X/B 加速。按长度、击杀与名次结算。",
            "方向选格、A 落子/开局/下一局，X 提示、Y 悔棋。连胜攒星倍率更高。",
            "方向移字母，A 选词确认，X/SELECT 提示，B 取消连线。找全单词过关。",
            "左右换道、上或 A/X 跳、下或 B 滑铲，A 开局再来。按距离与金币结算。",
            "A 开始下滑，滑行中上/Y/A 跳跃，X/B 按住加速。摔倒三次或到终点结算。",
            "左右或 LB/RB 挡板，A/B 按住蓄力松开发球，下键辅助蓄力。3 球用完结算。",
            "方向移黄框，SELECT/X/RB 下一工具、LB 上一，A 放置，Y 铲子，B 暂停。60 秒结算。",
            "按住 A 勾住藤条、松开飞出，左右调方向，X/B 也可勾松。90 秒按送达结算。"
    };

    private int page = 0;
    private int area = 0; // 0 网格 / 1 顶栏按钮
    private int topIndex = 0; // 0 家人 / 1 说明
    private int cursor = 0;
    private boolean manualOpen = false;
    private int manualPage = 0;
    private int familyBalance = 0;
    private int todayCoins = 0;
    private long todayDay = 0L;

    public HallView(Context ctx, MiniStore store, Listener listener) {
        super(ctx);
        this.store = store;
        this.listener = listener;
        setFocusable(true);
    }

    public void refreshData(int balance, int today, long nowMillis) {
        this.familyBalance = balance;
        this.todayCoins = today;
        this.todayDay = nowMillis;
        invalidate();
    }

    public boolean isManualOpen() {
        return manualOpen;
    }

    public void closeManual() {
        manualOpen = false;
        invalidate();
    }

    private int pageCount() {
        return Games.pageCount();
    }

    private int startIndex() {
        return page * Games.PAGE_SIZE;
    }

    private int itemsOnPage() {
        int rem = Games.ITEMS.length - startIndex();
        return Math.max(0, Math.min(Games.PAGE_SIZE, rem));
    }

    private int maxCursor() {
        int n = itemsOnPage();
        return n < Games.PAGE_SIZE ? n : Games.PAGE_SIZE - 1; // n 位置放说明卡（仅不满 6 张时）
    }

    private int manualSlot() {
        int n = itemsOnPage();
        return n < Games.PAGE_SIZE ? n : -1;
    }

    public void onAction(int action) {
        if (manualOpen) {
            if (action == PadKeys.BACK || action == PadKeys.OK || action == PadKeys.B || action == PadKeys.MANUAL) {
                closeManual();
            } else if (action == PadKeys.LB || action == PadKeys.LEFT) {
                manualPage = Math.max(0, manualPage - 1);
                invalidate();
            } else if (action == PadKeys.RB || action == PadKeys.RIGHT) {
                int maxP = Math.max(0, (Games.ITEMS.length - 1) / 8);
                manualPage = Math.min(maxP, manualPage + 1);
                invalidate();
            }
            return;
        }
        switch (action) {
            case PadKeys.LEFT:
                move(-1, 0);
                break;
            case PadKeys.RIGHT:
                move(1, 0);
                break;
            case PadKeys.UP:
                move(0, -1);
                break;
            case PadKeys.DOWN:
                move(0, 1);
                break;
            case PadKeys.LB:
                flipPage(-1);
                break;
            case PadKeys.RB:
                flipPage(1);
                break;
            case PadKeys.X:
            case PadKeys.SELECT:
                cyclePlayer();
                break;
            case PadKeys.MANUAL:
                manualPage = 0;
                manualOpen = true;
                invalidate();
                break;
            case PadKeys.OK:
                activate();
                break;
            case PadKeys.BACK:
            case PadKeys.B:
                if (area == 1) {
                    area = 0;
                    invalidate();
                } else if (listener != null) {
                    listener.onExitHall();
                }
                break;
            default:
                break;
        }
    }

    private void flipPage(int d) {
        int n = pageCount();
        if (n <= 1) {
            page = 0;
        } else {
            page = ((page + d) % n + n) % n;
        }
        cursor = Math.min(cursor, maxCursor());
        area = 0;
        invalidate();
    }

    private void move(int dx, int dy) {
        if (area == 1) {
            if (dx != 0) topIndex = topIndex == 0 ? 1 : 0;
            if (dy > 0) area = 0;
        } else {
            if (dy < 0 && cursor < Games.COLS) {
                area = 1;
            } else if (dx != 0) {
                int[] np = Games.gridMove(page, cursor, dx, Games.ITEMS.length);
                page = np[0];
                cursor = np[1];
            } else if (dy != 0) {
                int next = cursor + dy * (int) COLS;
                if (next >= 0 && next <= maxCursor()) cursor = next;
            }
        }
        invalidate();
    }

    private void activate() {
        if (area == 1) {
            if (topIndex == 0) cyclePlayer();
            else {
                manualPage = 0;
                manualOpen = true;
                invalidate();
            }
            return;
        }
        if (cursor == manualSlot()) {
            manualPage = 0;
            manualOpen = true;
            invalidate();
            return;
        }
        int idx = startIndex() + cursor;
        if (idx >= 0 && idx < Games.ITEMS.length && listener != null) {
            listener.onLaunchGame(Games.ITEMS[idx]);
        }
    }

    private void cyclePlayer() {
        int next = (RewardCore.playerIndex(store.playerId()) + 1) % RewardCore.PLAYER_IDS.length;
        String pid = RewardCore.PLAYER_IDS[next];
        store.setPlayerId(pid);
        if (listener != null) listener.onPlayerChanged(pid);
        invalidate();
    }

    // ---------------- drawing ----------------

    private void txt(Canvas c, String s, float x, float y, float size, int color,
                     boolean bold, Paint.Align align) {
        p.setShader(null);
        p.setStyle(Paint.Style.FILL);
        p.setTextSize(size);
        p.setColor(color);
        p.setFakeBoldText(bold);
        p.setTextAlign(align);
        c.drawText(s, x, y, p);
    }

    private void round(Canvas c, float x, float y, float w, float h, float r, int color) {
        p.setShader(null);
        p.setStyle(Paint.Style.FILL);
        p.setColor(color);
        rect.set(x, y, x + w, y + h);
        c.drawRoundRect(rect, r, r, p);
    }

    private void strokeRound(Canvas c, float x, float y, float w, float h, float r,
                             int color, float width) {
        p.setShader(null);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(width);
        p.setColor(color);
        rect.set(x, y, x + w, y + h);
        c.drawRoundRect(rect, r, r, p);
        p.setStyle(Paint.Style.FILL);
    }

    private static int alphaColor(int base, int alpha) {
        return (alpha << 24) | (base & 0x00FFFFFF);
    }

    @Override
    protected void onDraw(Canvas c) {
        super.onDraw(c);
        int w = getWidth(), h = getHeight();
        if (w <= 0 || h <= 0) return;
        c.save();
        c.scale(w / DW, h / DH);

        p.setShader(new LinearGradient(0, 0, 0, DH,
                new int[]{0xFF211946, 0xFF14102B, 0xFF0D0A1D}, null, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, DW, DH, p);
        p.setShader(null);

        drawHeader(c);
        drawGrid(c);
        drawFooter(c);
        if (manualOpen) drawManual(c);

        c.restore();
    }

    private void drawHeader(Canvas c) {
        round(c, 96f, 46f, 8f, 58f, 4f, C_LIME);
        txt(c, "小游戏合集", 120f, 98f, 52f, C_PAPER, true, Paint.Align.LEFT);
        txt(c, "遥控 / 手柄直玩 · 离线运行 · 成绩与家庭金币关联外壳", 120f, 136f, 23f, C_MUTED, false, Paint.Align.LEFT);

        boolean selPlayer = area == 1 && topIndex == 0;
        round(c, 1010f, 38f, 306f, 74f, 18f, selPlayer ? C_PANEL_HI : C_PANEL);
        strokeRound(c, 1010f, 38f, 306f, 74f, 18f, selPlayer ? C_LIME : 0xFF4A4272, selPlayer ? 3.5f : 1.5f);
        txt(c, "玩家：" + RewardCore.playerName(store.playerId()), 1028f, 80f, 30f,
                0xFFFFFFFF, true, Paint.Align.LEFT);
        txt(c, selPlayer ? "OK 换家人" : "OK / X 换", 1300f, 78f, 18f, C_LIME, false, Paint.Align.RIGHT);
        txt(c, "排行榜记到该家人名下", 1028f, 103f, 17f, C_MUTED, false, Paint.Align.LEFT);

        round(c, 1330f, 38f, 370f, 74f, 18f, C_PANEL);
        strokeRound(c, 1330f, 38f, 370f, 74f, 18f, 0xFF4A4272, 1.5f);
        p.setColor(C_GOLD);
        c.drawCircle(1362f, 75f, 17f, p);
        txt(c, "¥", 1362f, 82f, 20f, 0xFF5A3B00, true, Paint.Align.CENTER);
        txt(c, "家庭金币 " + familyBalance, 1390f, 76f, 27f, C_GOLD, true, Paint.Align.LEFT);
        int myToday = store.playerTodayCoins(store.playerId(), System.currentTimeMillis());
        txt(c, "我的 +" + myToday + "/" + RewardCore.PLAYER_DAILY_COIN_CAP
                + " · 全家 +" + todayCoins + "/" + RewardCore.DAILY_COIN_CAP,
                1390f, 101f, 18f, C_MUTED, false, Paint.Align.LEFT);

        boolean selHelp = area == 1 && topIndex == 1;
        round(c, 1714f, 38f, 110f, 74f, 18f, selHelp ? C_PANEL_HI : C_PANEL);
        strokeRound(c, 1714f, 38f, 110f, 74f, 18f, selHelp ? C_LIME : 0xFF4A4272, selHelp ? 3.5f : 1.5f);
        txt(c, "说明", 1769f, 88f, 30f, selHelp ? C_LIME : C_PAPER, true, Paint.Align.CENTER);

        txt(c, "方向键选择、OK 进入 · LB/RB 翻页 · X/SELECT 换家人 · BACK/B 返回",
                96f, 164f, 22f, C_MUTED, false, Paint.Align.LEFT);
        String pageText = "第 " + (page + 1) + "/" + pageCount() + " 页 · 左右到边翻页、OK 进入";
        txt(c, pageText, 1824f, 164f, 24f, 0xFFB388FF, true, Paint.Align.RIGHT);
    }

    private void drawGrid(Canvas c) {
        int n = itemsOnPage();
        int total = Games.ITEMS.length;
        for (int slot = 0; slot < Games.PAGE_SIZE; slot++) {
            int col = slot % (int) COLS;
            int row = slot / (int) COLS;
            float x = LEFT + col * (CARD_W + GAP_X);
            float y = TOP + row * (CARD_H + GAP_Y);
            int ms = manualSlot();
            if (slot < n) {
                Games.Item it = Games.ITEMS[startIndex() + slot];
                boolean sel = area == 0 && cursor == slot;
                drawGameCard(c, x, y, it, sel);
            } else if (slot == ms) {
                boolean sel = area == 0 && cursor == slot;
                drawHelpTile(c, x, y, sel);
            }
        }
        if (total == 0) {
            txt(c, "暂无游戏", DW / 2f, 520f, 40f, C_MUTED, true, Paint.Align.CENTER);
        }
    }

    private void drawGameCard(Canvas c, float x, float y, Games.Item it, boolean sel) {
        float scale = sel ? 1.022f : 1f;
        c.save();
        c.translate(x + CARD_W / 2f, y + CARD_H / 2f);
        c.scale(scale, scale);
        c.translate(-CARD_W / 2f, -CARD_H / 2f);

        round(c, 0f, 0f, CARD_W, CARD_H, 26f, sel ? C_PANEL_HI : C_PANEL);
        strokeRound(c, 1.5f, 1.5f, CARD_W - 3f, CARD_H - 3f, 25f,
                sel ? C_LIME : alphaColor(it.accent, 0x55), sel ? 4f : 1.5f);

        // 图标底 + 矢量图标
        round(c, 24f, 24f, 128f, 128f, 22f, alphaColor(it.accent, 0x24));
        strokeRound(c, 24f, 24f, 128f, 128f, 22f, alphaColor(it.accent, 0x77), 1.5f);
        drawGameIcon(c, it.id, 88f, 88f, it.accent);

        txt(c, it.title, 172f, 78f, 40f, sel ? C_PAPER : C_PAPER, true, Paint.Align.LEFT);
        String tag = it.portrait ? "竖屏 9:16" : "横屏 16:9";
        txt(c, tag, CARD_W - 22f, 62f, 20f, it.accent, true, Paint.Align.RIGHT);
        txt(c, "遥控/手柄", CARD_W - 22f, 90f, 18f, C_MUTED, false, Paint.Align.RIGHT);
        txt(c, it.subtitle, 172f, 128f, 23f, C_MUTED, false, Paint.Align.LEFT);
        txt(c, "自然局 20 分起不封顶 · 1–10 币", 172f, 158f, 20f, it.accent, false, Paint.Align.LEFT);

        p.setColor(0x1FFFFFFF);
        c.drawRect(24f, 178f, CARD_W - 24f, 179.5f, p);

        long bestPts = store.bestPoints(it.id);
        long bestRaw = store.bestRaw(it.id);
        boolean played = bestPts > 0 || bestRaw > 0;
        txt(c, "最佳积分", 28f, 232f, 25f, C_MUTED, false, Paint.Align.LEFT);
        txt(c, played ? String.valueOf(bestPts) : "—", 152f, 234f, 34f,
                played ? C_GOLD : C_MUTED, true, Paint.Align.LEFT);
        txt(c, Games.rawBestLabel(it.id), 28f, 276f, 23f, C_MUTED, false, Paint.Align.LEFT);
        txt(c, played ? String.valueOf(bestRaw) : "—", 152f, 276f, 26f, C_PAPER, true, Paint.Align.LEFT);

        txt(c, "按 A/OK 进入游戏", 28f, 316f, 22f, sel ? C_LIME : C_MUTED, sel, Paint.Align.LEFT);
        c.restore();
    }

    private void drawHelpTile(Canvas c, float x, float y, boolean sel) {
        round(c, x, y, CARD_W, CARD_H, 26f, sel ? C_PANEL_HI : 0xFF1D1938);
        strokeRound(c, x + 1f, y + 1f, CARD_W - 2f, CARD_H - 2f, 25f,
                sel ? C_LIME : 0xFF4A4272, sel ? 4f : 1.5f);
        txt(c, "？", x + 88f, y + 108f, 72f, 0xFFB388FF, true, Paint.Align.CENTER);
        txt(c, "玩法与按键说明", x + 172f, y + 86f, 38f, C_PAPER, true, Paint.Align.LEFT);
        txt(c, "各游戏详细操作、积分与家庭金币规则", x + 172f, y + 132f, 22f, C_MUTED, false, Paint.Align.LEFT);
        txt(c, "① 先在大厅选好家人再开局", x + 40f, y + 216f, 26f, C_PAPER, false, Paint.Align.LEFT);
        txt(c, "② 打满一整局才能领家庭金币", x + 40f, y + 260f, 26f, C_GOLD, false, Paint.Align.LEFT);
        txt(c, "按 A/OK 打开完整说明", x + 40f, y + 316f, 22f, sel ? C_LIME : C_MUTED, sel, Paint.Align.LEFT);
    }

    private void drawFooter(Canvas c) {
        round(c, 96f, 928f, 1728f, 94f, 22f, 0x551E183C);
        txt(c, "奖励规则：每打完一整局按表现发 1–10 枚家庭金币（进外壳同一金币账户），单人每天最多 15 枚、全家每天共 30 枚。",
                124f, 966f, 23f, C_GOLD, false, Paint.Align.LEFT);
        txt(c, "自然结算至少 20 积分上不封顶；中途退出按 6 折补记至少 12 积分、不发金币 · 积分入外壳第 4 个排行榜 Tab。",
                124f, 1004f, 21f, C_MUTED, false, Paint.Align.LEFT);
    }

    private void drawManual(Canvas c) {
        p.setShader(null);
        p.setStyle(Paint.Style.FILL);
        p.setColor(0xE20B081A);
        c.drawRect(0, 0, DW, DH, p);

        round(c, 130f, 72f, 1660f, 936f, 36f, 0xFF1D173A);
        strokeRound(c, 130f, 72f, 1660f, 936f, 36f, C_LIME, 2.5f);

        txt(c, "小游戏合集 · 玩法与按键说明", 186f, 148f, 44f, C_PAPER, true, Paint.Align.LEFT);
        txt(c, "通用：方向键移动 · A 主操作 · X/Y/肩键辅助 · SELECT 选择 · START 菜单（继续/重新开始/返回大厅）",
                186f, 198f, 25f, C_LIME, false, Paint.Align.LEFT);
        txt(c, "积分金币：整局发 1–10 家庭金币（单人日限 15/全家 30）；自然至少 20 分不封顶、退出 6 折至少 12 分不发币，入外壳第 4 榜。",
                186f, 238f, 24f, C_GOLD, false, Paint.Align.LEFT);

        int start = manualPage * 8;
        for (int i = 0; i < 8; i++) {
            int idx = start + i;
            if (idx >= Games.ITEMS.length) break;
            Games.Item it = Games.ITEMS[idx];
            float y = 276f + i * 82f;
            round(c, 180f, y, 1560f, 72f, 16f, 0x1AFFFFFF);
            txt(c, it.title, 204f, y + 44f, 27f, it.accent, true, Paint.Align.LEFT);
            String rule = idx < manualRuleSummary.length
                    ? manualRuleSummary[idx] : (it.subtitle + "。遥控方向键与 OK 主操作，BACK 菜单。");
            txt(c, rule, 352f, y + 44f, 23f, C_PAPER, false, Paint.Align.LEFT);
        }

        int maxP = Math.max(0, (Games.ITEMS.length - 1) / 8);
        String tip = "第 " + (manualPage + 1) + "/" + (maxP + 1) + " 页 · 左右键或 LB/RB 翻页 · ";
        txt(c, tip + "A/OK、B 或 BACK 关闭说明", DW / 2f, 964f, 26f, C_MUTED, true, Paint.Align.CENTER);
    }

    private void drawGameIcon(Canvas c, String id, float cx, float cy, int accent) {
        c.save();
        c.translate(cx, cy);
        p.setShader(null);
        p.setStyle(Paint.Style.FILL);
        p.setStrokeCap(Paint.Cap.ROUND);
        switch (id) {
            case "gomoku":
                p.setColor(0xFFE0B46A);
                rect.set(-44f, -44f, 44f, 44f);
                c.drawRoundRect(rect, 8f, 8f, p);
                p.setColor(0xFF6E4820);
                p.setStrokeWidth(3f);
                p.setStyle(Paint.Style.STROKE);
                for (int i = -1; i <= 1; i++) {
                    c.drawLine(i * 26f, -36f, i * 26f, 36f, p);
                    c.drawLine(-36f, i * 26f, 36f, i * 26f, p);
                }
                p.setStyle(Paint.Style.FILL);
                p.setColor(0xFF1B1B24);
                c.drawCircle(-26f, -26f, 11f, p);
                c.drawCircle(0f, 0f, 11f, p);
                c.drawCircle(26f, 26f, 11f, p);
                p.setColor(0xFFFFFFFF);
                c.drawCircle(26f, -26f, 11f, p);
                c.drawCircle(-26f, 26f, 11f, p);
                break;
            case "pinball":
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(5f);
                p.setColor(accent);
                rect.set(-38f, -48f, 38f, 48f);
                c.drawRoundRect(rect, 30f, 30f, p);
                p.setStyle(Paint.Style.FILL);
                p.setColor(0xFFFF7A89);
                c.drawCircle(-16f, -18f, 10f, p);
                c.drawCircle(18f, -6f, 10f, p);
                p.setColor(0xFFFFFFFF);
                c.drawCircle(8f, 20f, 8f, p);
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(7f);
                c.drawLine(-28f, 34f, -10f, 24f, p);
                c.drawLine(28f, 34f, 10f, 24f, p);
                break;
            case "racer":
                p.setColor(0xFF33304D);
                rect.set(-34f, -46f, 34f, 46f);
                c.drawRoundRect(rect, 10f, 10f, p);
                p.setColor(accent);
                rect.set(-24f, -32f, 24f, 32f);
                c.drawRoundRect(rect, 12f, 12f, p);
                p.setColor(0xFF171A2E);
                rect.set(-18f, -18f, 18f, -2f);
                c.drawRoundRect(rect, 4f, 4f, p);
                p.setColor(C_LIME);
                c.drawCircle(-16f, 22f, 5f, p);
                c.drawCircle(16f, 22f, 5f, p);
                p.setColor(C_GOLD);
                c.drawRect(-4f, -46f, 4f, -34f, p);
                break;
            case "bubble":
                p.setColor(0xFFFF6B8B);
                c.drawCircle(-20f, -20f, 17f, p);
                p.setColor(0xFF6EC6FF);
                c.drawCircle(20f, -20f, 17f, p);
                p.setColor(C_GOLD);
                c.drawCircle(0f, 14f, 17f, p);
                p.setColor(0xFF55E6C1);
                c.drawCircle(0f, -24f, 12f, p);
                break;
            case "fighter":
                p.setColor(0xFF8FD15A);
                c.drawCircle(-18f, 6f, 24f, p);
                c.drawCircle(22f, 0f, 24f, p);
                p.setColor(0xFFFFFFFF);
                c.drawCircle(-26f, -16f, 10f, p);
                c.drawCircle(14f, -22f, 10f, p);
                p.setColor(0xFF222233);
                c.drawCircle(-24f, -16f, 4f, p);
                c.drawCircle(16f, -22f, 4f, p);
                p.setColor(0xFFFFD25A);
                c.drawCircle(40f, 18f, 12f, p);
                break;
            case "drift":
                c.save();
                c.rotate(28f);
                p.setColor(0xFF3A3558);
                rect.set(-26f, -42f, 26f, 42f);
                c.drawRoundRect(rect, 12f, 12f, p);
                p.setColor(accent);
                rect.set(-18f, -28f, 18f, 28f);
                c.drawRoundRect(rect, 10f, 10f, p);
                p.setColor(0xFF171A2E);
                rect.set(-14f, -14f, 14f, 2f);
                c.drawRoundRect(rect, 4f, 4f, p);
                p.setColor(0xFFFFFFFF);
                c.drawRect(-14f, 30f, -4f, 42f, p);
                c.drawRect(4f, 30f, 14f, 42f, p);
                c.restore();
                break;
            case "dock":
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(6f);
                p.setColor(accent);
                c.drawCircle(0f, 0f, 36f, p);
                p.setStyle(Paint.Style.FILL);
                p.setColor(0xFFE6E1F8);
                rect.set(-16f, -24f, 16f, 24f);
                c.drawRoundRect(rect, 8f, 8f, p);
                p.setColor(C_GOLD);
                rect.set(-12f, -10f, 12f, 4f);
                c.drawRoundRect(rect, 4f, 4f, p);
                p.setColor(0xFF6EC6FF);
                c.drawRect(-44f, -6f, -24f, 6f, p);
                c.drawRect(24f, -6f, 44f, 6f, p);
                break;
            case "pilot":
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(8f);
                p.setColor(C_GOLD);
                c.drawCircle(0f, 0f, 36f, p);
                p.setStyle(Paint.Style.FILL);
                path.reset();
                path.moveTo(0f, -32f);
                path.lineTo(26f, 22f);
                path.lineTo(0f, 12f);
                path.lineTo(-26f, 22f);
                path.close();
                p.setColor(0xFFE6E1F8);
                c.drawPath(path, p);
                p.setColor(accent);
                c.drawCircle(0f, 0f, 5f, p);
                break;
            case "deep":
                p.setColor(accent);
                rect.set(-34f, -12f, 34f, 22f);
                c.drawRoundRect(rect, 18f, 18f, p);
                rect.set(-12f, -26f, 12f, -10f);
                c.drawRoundRect(rect, 4f, 4f, p);
                p.setColor(0xFFFFFFFF);
                c.drawCircle(-12f, 5f, 8f, p);
                c.drawCircle(12f, 5f, 8f, p);
                p.setColor(0xFF64D8CB);
                c.drawCircle(28f, -24f, 5f, p);
                c.drawCircle(38f, -36f, 4f, p);
                break;
            case "run":
                p.setColor(0xFFB98A4E);
                rect.set(-42f, -34f, -22f, 36f);
                c.drawRoundRect(rect, 4f, 4f, p);
                rect.set(22f, -34f, 42f, 36f);
                c.drawRoundRect(rect, 4f, 4f, p);
                p.setColor(0xFF8C6334);
                c.drawRect(-42f, 18f, 42f, 36f, p);
                path.reset();
                path.moveTo(0f, -22f);
                path.lineTo(16f, 2f);
                path.lineTo(6f, 2f);
                path.lineTo(6f, 22f);
                path.lineTo(-6f, 22f);
                path.lineTo(-6f, 2f);
                path.lineTo(-16f, 2f);
                path.close();
                p.setColor(C_GOLD);
                c.drawPath(path, p);
                break;
            case "leap":
                p.setColor(0xFF3FA34D);
                c.drawCircle(0f, 12f, 36f, p);
                path.reset();
                path.moveTo(0f, 12f);
                path.lineTo(40f, 2f);
                path.lineTo(38f, 22f);
                path.close();
                p.setColor(0xFF14102B);
                c.drawPath(path, p);
                p.setColor(accent);
                c.drawCircle(-6f, -12f, 20f, p);
                p.setColor(0xFFFFFFFF);
                c.drawCircle(-14f, -26f, 8f, p);
                c.drawCircle(4f, -26f, 8f, p);
                p.setColor(0xFF1B1B24);
                c.drawCircle(-14f, -26f, 3.5f, p);
                c.drawCircle(4f, -26f, 3.5f, p);
                break;
            case "gems":
                path.reset();
                path.moveTo(-22f, -32f);
                path.lineTo(22f, -32f);
                path.lineTo(40f, -10f);
                path.lineTo(0f, 38f);
                path.lineTo(-40f, -10f);
                path.close();
                p.setColor(accent);
                c.drawPath(path, p);
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(3f);
                p.setColor(0xFFFFFFFF);
                path.reset();
                path.moveTo(-40f, -10f);
                path.lineTo(40f, -10f);
                path.moveTo(-14f, -32f);
                path.lineTo(0f, 38f);
                path.lineTo(14f, -32f);
                c.drawPath(path, p);
                p.setStyle(Paint.Style.FILL);
                break;
            case "merge":
                p.setColor(0xFF2E8B57);
                c.drawCircle(0f, 0f, 40f, p);
                p.setColor(0xFFFF6B6B);
                c.drawCircle(0f, 0f, 31f, p);
                p.setColor(0xFF1B1B24);
                c.drawCircle(-12f, -10f, 3.5f, p);
                c.drawCircle(12f, -10f, 3.5f, p);
                c.drawCircle(0f, 4f, 3.5f, p);
                c.drawCircle(-10f, 16f, 3.5f, p);
                c.drawCircle(10f, 16f, 3.5f, p);
                break;
            case "bricks":
                p.setColor(0xFFFF7A89);
                c.drawRect(-38f, -34f, -2f, -20f, p);
                c.drawRect(2f, -34f, 38f, -20f, p);
                p.setColor(C_GOLD);
                c.drawRect(-38f, -14f, -2f, 0f, p);
                c.drawRect(2f, -14f, 38f, 0f, p);
                p.setColor(accent);
                c.drawRect(-38f, 6f, -2f, 20f, p);
                c.drawRect(2f, 6f, 38f, 20f, p);
                p.setColor(0xFFFFFFFF);
                rect.set(-28f, 32f, 28f, 40f);
                c.drawRoundRect(rect, 4f, 4f, p);
                p.setColor(C_GOLD);
                c.drawCircle(0f, 26f, 5f, p);
                break;
            case "archer":
                p.setColor(0xFFFFFFFF);
                c.drawCircle(6f, 0f, 34f, p);
                p.setColor(0xFFFF5D73);
                c.drawCircle(6f, 0f, 23f, p);
                p.setColor(0xFFFFFFFF);
                c.drawCircle(6f, 0f, 13f, p);
                p.setColor(C_GOLD);
                c.drawCircle(6f, 0f, 6f, p);
                p.setColor(0xFFD7B377);
                c.drawRect(-40f, -3f, 4f, 3f, p);
                p.setColor(0xFFFFFFFF);
                c.drawRect(-44f, -10f, -34f, 10f, p);
                break;
            case "fishing":
                p.setColor(accent);
                rect.set(-30f, -18f, 26f, 18f);
                c.drawOval(rect, p);
                path.reset();
                path.moveTo(20f, 0f);
                path.lineTo(42f, -18f);
                path.lineTo(42f, 18f);
                path.close();
                c.drawPath(path, p);
                p.setColor(0xFFFFFFFF);
                c.drawCircle(-18f, -5f, 6f, p);
                p.setColor(0xFF14102B);
                c.drawCircle(-18f, -5f, 3f, p);
                p.setColor(0xFFB2EBF2);
                c.drawCircle(-34f, -26f, 5f, p);
                c.drawCircle(-40f, -38f, 3.5f, p);
                break;
            case "hole":
                p.setColor(alphaColor(accent, 0x66));
                c.drawCircle(0f, 0f, 42f, p);
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(5f);
                p.setColor(accent);
                c.drawCircle(0f, 0f, 32f, p);
                p.setStyle(Paint.Style.FILL);
                p.setColor(0xFF05030A);
                c.drawCircle(0f, 0f, 25f, p);
                p.setColor(C_GOLD);
                c.drawCircle(-32f, -30f, 5f, p);
                break;
            case "helix":
                p.setColor(0xFFB9B3D6);
                c.drawRect(-4f, -44f, 4f, 44f, p);
                p.setColor(accent);
                rect.set(-38f, -36f, 28f, -22f);
                c.drawRoundRect(rect, 6f, 6f, p);
                rect.set(-28f, -12f, 38f, 2f);
                c.drawRoundRect(rect, 6f, 6f, p);
                p.setColor(0xFFFF5D73);
                rect.set(-38f, 12f, 12f, 26f);
                c.drawRoundRect(rect, 6f, 6f, p);
                p.setColor(accent);
                rect.set(-14f, 32f, 38f, 42f);
                c.drawRoundRect(rect, 5f, 5f, p);
                break;
            case "claw":
                p.setColor(C_GOLD);
                c.drawRect(-36f, -38f, 36f, -30f, p);
                c.drawRect(-3f, -30f, 3f, -12f, p);
                p.setColor(0xFFE6E1F8);
                rect.set(-14f, -14f, 14f, -2f);
                c.drawRoundRect(rect, 4f, 4f, p);
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(5f);
                c.drawLine(-10f, -4f, -24f, 20f, p);
                c.drawLine(10f, -4f, 24f, 20f, p);
                p.setStyle(Paint.Style.FILL);
                p.setColor(accent);
                c.drawCircle(0f, 26f, 15f, p);
                break;
            case "tiles":
                p.setColor(0xFF8D6E63);
                rect.set(-34f, -30f, 18f, 34f);
                c.drawRoundRect(rect, 8f, 8f, p);
                p.setColor(0xFFFFF8E1);
                rect.set(-30f, -34f, 22f, 30f);
                c.drawRoundRect(rect, 8f, 8f, p);
                p.setColor(0xFFE53935);
                c.drawCircle(-4f, -14f, 8f, p);
                p.setColor(0xFF43A047);
                rect.set(-16f, 4f, 8f, 18f);
                c.drawRoundRect(rect, 4f, 4f, p);
                p.setColor(0xFFFFF8E1);
                rect.set(-2f, -22f, 38f, 34f);
                c.drawRoundRect(rect, 8f, 8f, p);
                p.setColor(0xFF1E88E5);
                c.drawCircle(18f, -6f, 7f, p);
                c.drawCircle(18f, 14f, 7f, p);
                break;
            case "pondtd":
                p.setColor(0xFF2E7D32);
                c.drawCircle(0f, 12f, 30f, p);
                p.setColor(0xFF8AD15A);
                c.drawCircle(0f, 8f, 22f, p);
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(9f);
                p.setColor(0xFF1B5E20);
                c.drawLine(6f, 4f, 24f, -26f, p);
                p.setStyle(Paint.Style.FILL);
                p.setColor(0xFFFFF176);
                c.drawCircle(-8f, -2f, 5f, p);
                c.drawCircle(8f, -2f, 5f, p);
                break;
            case "neon":
                p.setColor(0xFFFF5AC8);
                rect.set(-16f, -34f, 16f, 34f);
                c.drawRoundRect(rect, 10f, 10f, p);
                p.setColor(0xFF141024);
                rect.set(-10f, -22f, 10f, -6f);
                c.drawRoundRect(rect, 6f, 6f, p);
                p.setColor(0xFF6EC6FF);
                rect.set(-10f, 6f, 10f, 20f);
                c.drawRoundRect(rect, 5f, 5f, p);
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(4f);
                p.setColor(0xB0FF5AC8);
                c.drawLine(-30f, -36f, -30f, 36f, p);
                c.drawLine(30f, -36f, 30f, 36f, p);
                break;
            case "gardtd":
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(6f);
                p.setColor(0xFF43A047);
                c.drawLine(0f, 10f, 0f, 36f, p);
                p.setStyle(Paint.Style.FILL);
                p.setColor(0xFFFF8FB3);
                for (int i = 0; i < 6; i++) {
                    double a = i * Math.PI / 3;
                    c.drawCircle((float) Math.cos(a) * 18f, (float) Math.sin(a) * 18f - 8f, 10f, p);
                }
                p.setColor(0xFFFFD25A);
                c.drawCircle(0f, -8f, 11f, p);
                break;
            case "beat":
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(4f);
                p.setColor(0x66C084FC);
                for (int i = -1; i <= 1; i += 2) c.drawLine(i * 13f, -34f, i * 13f, 34f, p);
                c.drawLine(-39f, -34f, -39f, 34f, p);
                c.drawLine(39f, -34f, 39f, 34f, p);
                p.setStyle(Paint.Style.FILL);
                p.setColor(0xFFC084FC);
                c.drawCircle(-39f, -14f, 8f, p);
                c.drawCircle(-13f, 6f, 8f, p);
                c.drawCircle(13f, -22f, 8f, p);
                c.drawCircle(39f, 18f, 8f, p);
                break;
            case "doge":
                p.setColor(0xFFFBBF24);
                rect.set(-28f, -22f, 28f, 34f);
                c.drawRoundRect(rect, 12f, 12f, p);
                c.drawCircle(-20f, -26f, 10f, p);
                c.drawCircle(20f, -26f, 10f, p);
                p.setColor(0xFF5D4037);
                c.drawCircle(-10f, -4f, 4f, p);
                c.drawCircle(10f, -4f, 4f, p);
                c.drawCircle(0f, 12f, 6f, p);
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(3f);
                c.drawLine(0f, 18f, 0f, 26f, p);
                break;
            case "snake":
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(12f);
                p.setColor(0xFF34D399);
                c.drawLine(-26f, 18f, 12f, 18f, p);
                c.drawLine(12f, 18f, 12f, -6f, p);
                c.drawLine(12f, -6f, -14f, -6f, p);
                c.drawLine(-14f, -6f, -14f, -26f, p);
                p.setStyle(Paint.Style.FILL);
                c.drawCircle(-14f, -26f, 10f, p);
                p.setColor(0xFFFF6B6B);
                c.drawCircle(28f, 20f, 7f, p);
                break;
            case "ttt":
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(4f);
                p.setColor(0xFFE6E1F8);
                for (int i = -1; i <= 1; i += 2) {
                    c.drawLine(i * 12f, -32f, i * 12f, 32f, p);
                    c.drawLine(-32f, i * 12f, 32f, i * 12f, p);
                }
                p.setColor(0xFFF472B6);
                c.drawLine(-28f, -28f, -16f, -16f, p);
                c.drawLine(-16f, -28f, -28f, -16f, p);
                c.drawLine(16f, 16f, 28f, 28f, p);
                c.drawLine(28f, 16f, 16f, 28f, p);
                p.setColor(0xFF60A5FA);
                c.drawCircle(22f, -22f, 7f, p);
                c.drawCircle(-22f, 22f, 7f, p);
                break;
            case "word":
                p.setColor(0xFFE8F1FF);
                rect.set(-36f, -36f, -2f, -2f);
                c.drawRoundRect(rect, 6f, 6f, p);
                rect.set(2f, 2f, 36f, 36f);
                c.drawRoundRect(rect, 6f, 6f, p);
                p.setColor(0xFF60A5FA);
                rect.set(2f, -36f, 36f, -2f);
                c.drawRoundRect(rect, 6f, 6f, p);
                p.setColor(0xFF1E3A5F);
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(5f);
                c.drawLine(-28f, -28f, -10f, -10f, p);
                c.drawLine(-10f, -28f, -28f, -10f, p);
                c.drawLine(-28f, -10f, -10f, -28f, p);
                break;
            case "metro":
                p.setColor(0xFF22D3EE);
                rect.set(-24f, -34f, 24f, 30f);
                c.drawRoundRect(rect, 10f, 10f, p);
                p.setColor(0xFF0D3B4F);
                rect.set(-16f, -26f, 16f, -8f);
                c.drawRoundRect(rect, 5f, 5f, p);
                p.setColor(0xFFFFD25A);
                c.drawCircle(-12f, 14f, 5f, p);
                c.drawCircle(12f, 14f, 5f, p);
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(4f);
                p.setColor(0xFF9AA7B8);
                c.drawLine(-34f, 36f, 34f, 36f, p);
                break;
            case "ski":
                p.setColor(0xFFE0F7FF);
                c.drawPath(tri(-40f, 30f, 40f, 30f, 24f, -30f), p);
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(5f);
                p.setColor(0xFF7DD3FC);
                c.drawLine(-20f, 14f, 8f, -14f, p);
                p.setStyle(Paint.Style.FILL);
                p.setColor(0xFFE53935);
                c.drawCircle(2f, -22f, 8f, p);
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(4f);
                p.setColor(0xFF1E88E5);
                c.drawLine(-6f, -8f, 12f, -2f, p);
                break;
            case "cospin":
                p.setColor(0xFFA78BFA);
                c.drawCircle(0f, 0f, 24f, p);
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(5f);
                p.setColor(0xFFE6E1F8);
                rect.set(-40f, -14f, 40f, 14f);
                c.drawOval(rect, p);
                p.setStyle(Paint.Style.FILL);
                p.setColor(0xFFFFD25A);
                c.drawCircle(30f, -22f, 7f, p);
                break;
            case "town":
                p.setColor(0xFF8D6E63);
                rect.set(-34f, 0f, -6f, 32f);
                c.drawRect(rect, p);
                rect.set(6f, 8f, 34f, 32f);
                c.drawRect(rect, p);
                p.setColor(0xFFE53935);
                c.drawPath(tri(-40f, 0f, -12f, 0f, -26f, -22f), p);
                p.setColor(0xFFB71C1C);
                c.drawPath(tri(2f, 8f, 38f, 8f, 20f, -14f), p);
                p.setColor(0xFFFFD25A);
                rect.set(-26f, 14f, -14f, 32f);
                c.drawRect(rect, p);
                break;
            case "vine":
                p.setColor(0xFF2E7D32);
                rect.set(-3f, -40f, 3f, -6f);
                c.drawRect(rect, p);
                p.setColor(accent);
                c.drawCircle(-12f, 8f, 17f, p);
                p.setColor(0xFF8D6E63);
                rect.set(8f, 6f, 36f, 34f);
                c.drawRect(rect, p);
                p.setColor(0xFFFFD25A);
                rect.set(8f, 17f, 36f, 23f);
                c.drawRect(rect, p);
                break;
            default:
                p.setColor(accent);
                c.drawCircle(0f, 0f, 36f, p);
                break;
        }
        c.restore();
    }

    private static Path tri(float x1, float y1, float x2, float y2, float x3, float y3) {
        Path pt = new Path();
        pt.moveTo(x1, y1);
        pt.lineTo(x2, y2);
        pt.lineTo(x3, y3);
        pt.close();
        return pt;
    }
}
