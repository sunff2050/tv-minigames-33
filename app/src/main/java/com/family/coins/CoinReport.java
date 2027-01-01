package com.family.coins;

import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.util.Log;

/**
 * 家庭金币账户的游戏侧客户端。
 *
 * <p>金币余额是跨应用的家庭级数据，而 SharedPreferences 是应用私有的，所以余额由外壳
 * （com.family.box）持有：游戏通过 signature 级广播上报赚到的金币，通过 ContentProvider
 * 读取当前余额。外壳没装、没签名、Provider 不可用时全部静默降级，不影响游戏本身。
 */
public final class CoinReport {

    public static final String ACTION = "com.family.box.action.COIN_EARN";
    public static final String PERMISSION = "com.family.box.permission.COIN_EARN";
    public static final String AUTHORITY = "com.family.box.coins";
    public static final String EXTRA_GAME = "game";
    public static final String EXTRA_PLAYER = "player";
    public static final String EXTRA_AMOUNT = "amount";

    private static final String TAG = "CoinReport";

    private CoinReport() {
    }

    /** 上报本次赚到的金币数；amount ≤ 0 时忽略。 */
    public static void earn(Context c, String game, String player, int amount) {
        try {
            if (c == null || amount <= 0) {
                return;
            }
            Intent i = new Intent(ACTION);
            i.setPackage("com.family.box");
            i.putExtra(EXTRA_GAME, game == null ? "" : game);
            i.putExtra(EXTRA_PLAYER, player == null ? "" : player);
            i.putExtra(EXTRA_AMOUNT, amount);
            c.sendBroadcast(i, PERMISSION);
            Log.i(TAG, "EARN game=" + game + " player=" + player + " amount=" + amount);
        } catch (Throwable t) {
            Log.w(TAG, "earn failed", t);
        }
    }

    /** 读取当前家庭金币余额；读不到返回 0。 */
    public static int balance(Context c) {
        try {
            if (c == null) {
                return 0;
            }
            ContentResolver cr = c.getContentResolver();
            Cursor cursor = cr.query(android.net.Uri.parse("content://" + AUTHORITY + "/coins"),
                    new String[]{"coins"}, null, null, null);
            if (cursor == null) {
                return 0;
            }
            try {
                if (!cursor.moveToFirst()) {
                    return 0;
                }
                return cursor.getInt(0);
            } finally {
                cursor.close();
            }
        } catch (Throwable t) {
            Log.w(TAG, "balance failed", t);
            return 0;
        }
    }
}
