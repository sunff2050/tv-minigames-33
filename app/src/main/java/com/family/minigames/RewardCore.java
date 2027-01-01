package com.family.minigames;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * 奖励与身份纯函数核心（无 Android 依赖，PC 直接测）。
 * 只走家庭金币（外壳 family_coins）与排行榜积分，绝不碰钻石/成长值。
 */
public final class RewardCore {

    public static final String GAME_ID = "minigames";
    public static final int DAILY_COIN_CAP = 30;
    public static final int PLAYER_DAILY_COIN_CAP = 15;

    public static final String[] PLAYER_IDS = {"dad", "mom", "brother", "sister"};
    public static final String[] PLAYER_NAMES = {"爸爸", "妈妈", "哥哥", "妹妹"};

    private RewardCore() {
    }

    public static boolean isValidPlayer(String id) {
        if (id == null) return false;
        for (String p : PLAYER_IDS) {
            if (p.equals(id)) return true;
        }
        return false;
    }

    public static String normalizePlayer(String id) {
        return isValidPlayer(id) ? id : "brother";
    }

    public static int playerIndex(String id) {
        String norm = normalizePlayer(id);
        for (int i = 0; i < PLAYER_IDS.length; i++) {
            if (PLAYER_IDS[i].equals(norm)) return i;
        }
        return 2;
    }

    public static String playerName(String id) {
        return PLAYER_NAMES[playerIndex(id)];
    }

    public static String dayKey(long nowMillis) {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(nowMillis));
    }

    public static long pointsFor(String game, String outcome, long rawScore,
                                 int stars, int level, int e1, int e2) {
        long raw = Math.max(0L, rawScore);
        String out = outcome == null ? "" : outcome;
        long pts;
        switch (game == null ? "" : game) {
            case "gomoku":
                if ("win".equals(out)) { pts = 600L + Math.min(3, Math.max(1, stars)) * 100L; break; }
                if ("draw".equals(out)) { pts = 400L; break; }
                pts = 150L; break;
            case "pinball":
                pts = raw / 100L; break;
            case "racer":
                pts = raw / 10L; break;
            case "bubble":
                pts = raw / 25L; break;
            case "fighter":
                if ("win".equals(out)) {
                    pts = 600L + Math.min(200, Math.max(0, e1)) * 100L
                            + Math.min(100, Math.max(0, e2) * 10);
                    break;
                }
                if ("draw".equals(out)) { pts = 400L; break; }
                pts = 150L + Math.min(200, Math.max(0, e1)) * 100L
                        + Math.min(100, Math.max(0, e2) * 10);
                break;
            case "drift":
                pts = raw / 5L + ("win".equals(out) ? 150L : 0L); break;
            case "dock":
                pts = "win".equals(out) ? Math.max(200L, raw / 35L) : 30L; break;
            case "pilot":
                pts = raw / 2L; break;
            case "deep":
                pts = raw / 4L; break;
            case "run":
                pts = raw / 4L; break;
            case "leap":
                pts = raw / 3L; break;
            case "gems":
                pts = raw / 14L + ("win".equals(out) ? 100L : 0L); break;
            case "merge":
                pts = raw / 4L; break;
            case "bricks":
                pts = raw / 8L; break;
            case "archer":
                pts = "win".equals(out) ? Math.max(150L, raw * 2L) : clamp(raw, 20L, 200L); break;
            case "fishing":
                pts = raw / 5L; break;
            case "hole":
                pts = raw / 3L + ("win".equals(out) ? 100L : 0L); break;
            case "helix":
                pts = raw / 3L; break;
            case "claw":
                pts = raw / 2L; break;
            case "tiles":
                pts = raw / 6L; break;
            default:
                pts = raw / 10L; break;
        }
        return Math.max(20L, pts);
    }

    /** 中途主动退出只按 6 折补记积分（不另发金币），鼓励打完整局。 */
    public static long partialPoints(String game, String outcome, long rawScore,
                                     int stars, int level, int e1, int e2) {
        long full = pointsFor(game, outcome, rawScore, stars, level, e1, e2);
        return full * 6L / 10L;
    }

    public static int coinsFor(String game, String outcome, long rawScore,
                               int stars, int level, int e1, int e2) {
        long raw = Math.max(0L, rawScore);
        String out = outcome == null ? "" : outcome;
        switch (game == null ? "" : game) {
            case "gomoku":
                if ("win".equals(out)) return 6 + Math.min(4, Math.max(1, level) / 2);
                if ("draw".equals(out)) return 3;
                return 1;
            case "pinball":
                return 1 + (int) Math.min(9L, raw / 8000L);
            case "racer":
                return 1 + (int) Math.min(9L, Math.max(0, e1) / 2L);
            case "bubble":
                return 1 + (int) Math.min(9L, raw / 2500L);
            case "fighter":
                if ("win".equals(out)) return 10;
                if ("draw".equals(out)) return 4;
                return 2 + Math.min(3, Math.max(0, e1));
            case "drift":
                return Math.min(10, 1 + (int) Math.min(8L, raw / 700L) + ("win".equals(out) ? 1 : 0));
            case "dock":
                return "win".equals(out) ? (int) Math.min(10L, 3L + raw / 10000L) : 1;
            case "pilot":
                return (int) (1 + Math.min(9L, Math.max(0, e1) / 3L));
            case "deep":
                return (int) (1 + Math.min(9L, raw / 450L));
            case "run":
                return (int) (1 + Math.min(9L, raw / 500L));
            case "leap":
                return (int) (1 + Math.min(9L, raw / 300L));
            case "gems":
                return (int) Math.min(10L, ("win".equals(out) ? 3 : 1) + Math.min(5L, Math.max(0, stars)));
            case "merge":
                return (int) (1 + Math.min(9L, raw / 500L));
            case "bricks":
                return (int) (1 + Math.min(9L, raw / 1200L));
            case "archer":
                return (int) (1 + Math.min(9L, raw / 120L));
            case "fishing":
                return (int) (1 + Math.min(9L, raw / 600L));
            case "hole":
                return (int) (1 + Math.min(9L, raw / 300L));
            case "helix":
                return (int) (1 + Math.min(9L, raw / 300L));
            case "claw":
                return (int) (1 + Math.min(9L, Math.max(0, e1) * 2L));
            case "tiles":
                return "win".equals(out) ? (int) Math.min(10L, 2L + Math.max(1, Math.min(3, stars)) * 2) : 1;
            default:
                return 1;
        }
    }

    public static int clampCoins(int wantCoins, int playerToday, int totalToday) {
        if (wantCoins <= 0) return 0;
        return Math.max(0, Math.min(wantCoins,
                Math.min(PLAYER_DAILY_COIN_CAP - playerToday, DAILY_COIN_CAP - totalToday)));
    }

    public static String playerCoinKey(String player) {
        return "coin_today_" + normalizePlayer(player);
    }

    public static int todayCoinsOf(String storedDay, int storedCount, long nowMillis) {
        if (!dayKey(nowMillis).equals(storedDay)) return 0;
        return Math.max(0, storedCount);
    }

    private static long clamp(long v, long lo, long hi) {
        return Math.max(lo, Math.min(hi, v));
    }
}
