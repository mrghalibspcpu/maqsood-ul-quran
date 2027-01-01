package com.maqsoodulquran.app;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.BridgeActivity;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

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
            wv.addJavascriptInterface(new UpdaterBridge(), "MaqsoodUpdaterBridge");
        }
    }

    @Override
    public void onDestroy() {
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
            String safe = action.replaceAll("[^a-z]", "");
            String js = "if (window.__maqsoodMediaAction) { window.__maqsoodMediaAction('" + safe + "'); }";
            wv.evaluateJavascript(js, null);
        });
    }

    private void emitUpdateProgress(final String state, final int progress, final String message) {
        final WebView wv = getBridge() != null ? getBridge().getWebView() : null;
        if (wv == null) return;
        runOnUiThread(() -> {
            String safeState = state.replaceAll("[^a-z_]", "");
            String safeMsg = message == null ? "" : message
                    .replace("\\", "\\\\")
                    .replace("'", "\\'")
                    .replace("\n", " ")
                    .replace("\r", " ");
            String js = "if (window.__maqsoodUpdateProgress) { window.__maqsoodUpdateProgress('"
                    + safeState + "', " + progress + ", '" + safeMsg + "'); }";
            wv.evaluateJavascript(js, null);
        });
    }

    private boolean canInstallUnknownApps() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            return getPackageManager().canRequestPackageInstalls();
        }
        return true;
    }

    private void launchApkInstaller(File apkFile) {
        Uri apkUri = FileProvider.getUriForFile(
                this,
                getPackageName() + ".fileprovider",
                apkFile
        );
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(apkUri, "application/vnd.android.package-archive");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        startActivity(intent);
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

    private class UpdaterBridge {
        @JavascriptInterface
        public boolean canInstallPackages() {
            return canInstallUnknownApps();
        }

        @JavascriptInterface
        public void openInstallPermissionSettings() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    try {
                        Intent intent = new Intent(
                                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                Uri.parse("package:" + getPackageName())
                        );
                        startActivity(intent);
                    } catch (Exception ignored) {}
                }
            });
        }

        @JavascriptInterface
        public void downloadAndInstall(final String apkUrl, final String fileName) {
            if (apkUrl == null || !apkUrl.startsWith("https://")) {
                emitUpdateProgress("error", 0, "Invalid update URL");
                return;
            }
            if (!canInstallUnknownApps()) {
                emitUpdateProgress("permission_required", 0, "Install permission required");
                return;
            }

            new Thread(() -> {
                HttpURLConnection conn = null;
                InputStream in = null;
                FileOutputStream out = null;
                try {
                    emitUpdateProgress("downloading", 1, "");
                    String currentUrl = apkUrl;
                    int responseCode = 0;
                    for (int hop = 0; hop < 6; hop++) {
                        URL url = new URL(currentUrl);
                        conn = (HttpURLConnection) url.openConnection();
                        conn.setInstanceFollowRedirects(true);
                        conn.setConnectTimeout(15000);
                        conn.setReadTimeout(30000);
                        conn.setRequestProperty("User-Agent", "MaqsoodUlQuran-Android-Updater");
                        responseCode = conn.getResponseCode();
                        if (responseCode == HttpURLConnection.HTTP_MOVED_PERM
                                || responseCode == HttpURLConnection.HTTP_MOVED_TEMP
                                || responseCode == HttpURLConnection.HTTP_SEE_OTHER
                                || responseCode == 307
                                || responseCode == 308) {
                            String loc = conn.getHeaderField("Location");
                            conn.disconnect();
                            if (loc == null || !loc.startsWith("https://")) {
                                throw new Exception("Invalid redirect URL");
                            }
                            currentUrl = loc;
                        } else {
                            break;
                        }
                    }

                    if (conn == null || responseCode < 200 || responseCode >= 300) {
                        throw new Exception("Download failed (HTTP " + responseCode + ")");
                    }

                    int contentLength = conn.getContentLength();
                    File updatesDir = new File(getCacheDir(), "updates");
                    if (!updatesDir.exists()) {
                        updatesDir.mkdirs();
                    }
                    String safeName = (fileName == null || fileName.isEmpty())
                            ? "maqsood-update.apk"
                            : fileName.replaceAll("[^a-zA-Z0-9._-]", "_");
                    if (!safeName.endsWith(".apk")) {
                        safeName = safeName + ".apk";
                    }
                    File outFile = new File(updatesDir, safeName);
                    if (outFile.exists()) {
                        outFile.delete();
                    }

                    in = new BufferedInputStream(conn.getInputStream());
                    out = new FileOutputStream(outFile);
                    byte[] buffer = new byte[16384];
                    long total = 0;
                    int lastPct = 1;
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        out.write(buffer, 0, read);
                        total += read;
                        if (contentLength > 0) {
                            int pct = (int) Math.min(99, (total * 100L) / contentLength);
                            if (pct - lastPct >= 3 || pct == 99) {
                                lastPct = pct;
                                emitUpdateProgress("downloading", pct, "");
                            }
                        }
                    }
                    out.flush();
                    out.close();
                    out = null;
                    in.close();
                    in = null;
                    conn.disconnect();
                    conn = null;

                    emitUpdateProgress("ready", 100, "");
                    final File readyFile = outFile;
                    runOnUiThread(() -> {
                        try {
                            launchApkInstaller(readyFile);
                        } catch (Exception e) {
                            emitUpdateProgress("error", 0, "Could not launch installer: " + e.getMessage());
                        }
                    });
                } catch (Exception e) {
                    emitUpdateProgress("error", 0, e.getMessage() == null ? "Download error" : e.getMessage());
                } finally {
                    try { if (out != null) out.close(); } catch (Exception ignored) {}
                    try { if (in != null) in.close(); } catch (Exception ignored) {}
                    try { if (conn != null) conn.disconnect(); } catch (Exception ignored) {}
                }
            }).start();
        }
    }
}
