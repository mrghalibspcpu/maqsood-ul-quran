package com.maqsoodulquran.app;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static volatile MainActivity instance;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        instance = this;

        if (Build.VERSION.SDK_INT >= 33) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(this,
                        new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1001);
            }
        }

        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView wv = getBridge().getWebView();
            WebSettings settings = wv.getSettings();
            settings.setMediaPlaybackRequiresUserGesture(false);
            wv.addJavascriptInterface(new AudioBridge(), "MaqsoodAudioBridge");
        }
    }

    @Override
    protected void onDestroy() {
        if (instance == this) {
            instance = null;
        }
        super.onDestroy();
    }

    public static void dispatchMediaAction(final String action) {
        final MainActivity act = instance;
        if (act == null || act.getBridge() == null) return;
        final WebView wv = act.getBridge().getWebView();
        if (wv == null) return;
        act.runOnUiThread(() -> {
            String js = "if (window.__maqsoodMediaAction) { window.__maqsoodMediaAction('" + action + "'); }";
            wv.evaluateJavascript(js, null);
        });
    }

    private class AudioBridge {
        @JavascriptInterface
        public void updateState(final String title, final String subtitle, final boolean isPlaying) {
            runOnUiThread(() -> {
                Intent i = new Intent(MainActivity.this, AudioKeepAliveService.class);
                i.setAction(AudioKeepAliveService.ACTION_UPDATE);
                i.putExtra(AudioKeepAliveService.EXTRA_TITLE, title);
                i.putExtra(AudioKeepAliveService.EXTRA_SUBTITLE, subtitle);
                i.putExtra(AudioKeepAliveService.EXTRA_PLAYING, isPlaying);
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        startForegroundService(i);
                    } else {
                        startService(i);
                    }
                } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface
        public void stop() {
            runOnUiThread(() -> {
                Intent i = new Intent(MainActivity.this, AudioKeepAliveService.class);
                i.setAction(AudioKeepAliveService.ACTION_STOP_SERVICE);
                try {
                    startService(i);
                } catch (Exception ignored) {}
            });
        }
    }
}
