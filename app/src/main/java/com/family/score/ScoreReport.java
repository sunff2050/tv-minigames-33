package com.family.score;

import android.content.Context;
import android.content.Intent;
import android.util.Log;

/**
 * 把一局成绩上报给外壳（com.family.box）的统一入口。
 *
 * 外壳侧用 signature 级权限接收，只有同签名应用能发；发不出去（未装外壳）静默忽略。
 */
public final class ScoreReport {

    public static final String ACTION = "com.family.box.action.SCORE_REPORT";
    public static final String PERMISSION = "com.family.box.permission.SCORE_REPORT";
    public static final String BOX_PACKAGE = "com.family.box";

    public static final String EXTRA_GAME = "game";
    public static final String EXTRA_PLAYER = "player";
    public static final String EXTRA_NAME = "player_name";
    public static final String EXTRA_SCORE = "score";
    public static final String EXTRA_META = "meta";

    private static final String TAG = "ScoreReport";

    private ScoreReport() {
    }

    public static void publish(Context c, String gameId, String playerId,
                               String playerName, long score) {
        publish(c, gameId, playerId, playerName, score, null);
    }

    /** score 单位与外壳 ScoreStore 一致（跳绳为 0.01 次）。 */
    public static void publish(Context c, String gameId, String playerId,
                               String playerName, long score, String meta) {
        try {
            if (c == null || gameId == null || playerId == null || score < 0) {
                return;
            }
            Intent i = new Intent(ACTION);
            i.setPackage(BOX_PACKAGE);
            i.putExtra(EXTRA_GAME, gameId);
            i.putExtra(EXTRA_PLAYER, playerId);
            i.putExtra(EXTRA_NAME, playerName == null ? "" : playerName);
            i.putExtra(EXTRA_SCORE, score);
            if (meta != null) {
                i.putExtra(EXTRA_META, meta);
            }
            c.sendBroadcast(i, PERMISSION);
            Log.i(TAG, "PUBLISH game=" + gameId + " player=" + playerId + " score=" + score);
        } catch (Throwable t) {
            Log.w(TAG, "publish failed", t);
        }
    }
}
