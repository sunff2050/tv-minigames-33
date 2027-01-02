package com.family.minigames;

import android.content.Context;
import android.content.SharedPreferences;

/** 本机存档：当前所选家人、按自然日统计的金币额度、各小游戏最佳积分与原始最佳成绩。 */
public final class MiniStore {

    private static final String SP = "minigames_meta";
    private static final String K_PLAYER = "player";
    private static final String K_DAY = "coin_day";
    private static final String K_TODAY = "coin_today";

    private final SharedPreferences sp;

    public MiniStore(Context ctx) {
        sp = ctx.getApplicationContext().getSharedPreferences(SP, Context.MODE_PRIVATE);
    }

    public String playerId() {
        return RewardCore.normalizePlayer(sp.getString(K_PLAYER, "brother"));
    }

    public void setPlayerId(String playerId) {
        sp.edit().putString(K_PLAYER, RewardCore.normalizePlayer(playerId)).apply();
    }

    public int todayCoins(long nowMillis) {
        return RewardCore.todayCoinsOf(sp.getString(K_DAY, ""), sp.getInt(K_TODAY, 0), nowMillis);
    }

    public int playerTodayCoins(String player, long nowMillis) {
        return RewardCore.todayCoinsOf(sp.getString(K_DAY, ""),
                sp.getInt(RewardCore.playerCoinKey(player), 0), nowMillis);
    }

    public void addTodayCoins(String player, int amount, long nowMillis) {
        String today = RewardCore.dayKey(nowMillis);
        int famBase = todayCoins(nowMillis);
        int pBase = playerTodayCoins(player, nowMillis);
        int add = Math.max(0, amount);
        sp.edit().putString(K_DAY, today)
                .putInt(K_TODAY, famBase + add)
                .putInt(RewardCore.playerCoinKey(player), pBase + add)
                .apply();
    }

    public boolean tipsOn() {
        return sp.getBoolean("tips_on", true);
    }

    public void setTipsOn(boolean on) {
        sp.edit().putBoolean("tips_on", on).apply();
    }

    public long bestRaw(String game) {
        return sp.getLong("best_raw_" + game, 0L);
    }

    public long bestPoints(String game) {
        return sp.getLong("best_pts_" + game, 0L);
    }

    public void recordResult(String game, long rawScore, long points) {
        SharedPreferences.Editor e = sp.edit();
        if (rawScore > bestRaw(game)) e.putLong("best_raw_" + game, rawScore);
        if (points > bestPoints(game)) e.putLong("best_pts_" + game, points);
        e.apply();
    }
}
