package com.family.minigames;

import android.webkit.JavascriptInterface;

/** JS → Java 桥（WebView 中绑定名 MiniHost）。onRoundResult 运行在 WebView 私有线程，调用方需转主线程。 */
public final class MiniWebBridge {

    public interface Listener {
        void onRoundResultJson(String json);

        void onTipsState(boolean visible);
    }

    private final Listener listener;

    public MiniWebBridge(Listener listener) {
        this.listener = listener;
    }

    @JavascriptInterface
    public void onRoundResult(String json) {
        if (listener != null) listener.onRoundResultJson(json);
    }

    @JavascriptInterface
    public void onTipsState(boolean visible) {
        if (listener != null) listener.onTipsState(visible);
    }
}
