package com.maqsoodulquran.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

public class AudioKeepAliveService extends Service {
    public static final String CHANNEL_ID = "maqsood_tilawat_channel";
    public static final int NOTIF_ID = 7001;

    public static final String ACTION_UPDATE = "com.maqsoodulquran.app.AUDIO_UPDATE";
    public static final String ACTION_STOP_SERVICE = "com.maqsoodulquran.app.AUDIO_STOP_SERVICE";
    public static final String ACTION_CMD_TOGGLE = "com.maqsoodulquran.app.CMD_TOGGLE";
    public static final String ACTION_CMD_NEXT = "com.maqsoodulquran.app.CMD_NEXT";
    public static final String ACTION_CMD_PREV = "com.maqsoodulquran.app.CMD_PREV";
    public static final String ACTION_CMD_STOP = "com.maqsoodulquran.app.CMD_STOP";

    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_SUBTITLE = "subtitle";
    public static final String EXTRA_PLAYING = "playing";

    private MediaSession mediaSession;
    private PowerManager.WakeLock wakeLock;
    private Bitmap appIconBitmap;

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();
        appIconBitmap = BitmapFactory.decodeResource(getResources(), R.mipmap.ic_launcher);

        mediaSession = new MediaSession(this, "MaqsoodTilawatSession");
        mediaSession.setCallback(new MediaSession.Callback() {
            @Override
            public void onPlay() {
                MainActivity.dispatchMediaAction("toggle");
            }

            @Override
            public void onPause() {
                MainActivity.dispatchMediaAction("toggle");
            }

            @Override
            public void onSkipToNext() {
                MainActivity.dispatchMediaAction("next");
            }

            @Override
            public void onSkipToPrevious() {
                MainActivity.dispatchMediaAction("prev");
            }

            @Override
            public void onStop() {
                MainActivity.dispatchMediaAction("stop");
                stopSelf();
            }
        });
        mediaSession.setActive(true);

        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null) {
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "MaqsoodUlQuran::TilawatLock");
            wakeLock.setReferenceCounted(false);
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            return START_NOT_STICKY;
        }
        String action = intent.getAction();
        if (ACTION_CMD_TOGGLE.equals(action)) {
            MainActivity.dispatchMediaAction("toggle");
            return START_STICKY;
        }
        if (ACTION_CMD_NEXT.equals(action)) {
            MainActivity.dispatchMediaAction("next");
            return START_STICKY;
        }
        if (ACTION_CMD_PREV.equals(action)) {
            MainActivity.dispatchMediaAction("prev");
            return START_STICKY;
        }
        if (ACTION_CMD_STOP.equals(action) || ACTION_STOP_SERVICE.equals(action)) {
            if (ACTION_CMD_STOP.equals(action)) {
                MainActivity.dispatchMediaAction("stop");
            }
            releaseWakeLock();
            stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        }

        String title = intent.getStringExtra(EXTRA_TITLE);
        String subtitle = intent.getStringExtra(EXTRA_SUBTITLE);
        boolean isPlaying = intent.getBooleanExtra(EXTRA_PLAYING, false);
        if (title == null || title.isEmpty()) title = "مقصود القرآن";
        if (subtitle == null || subtitle.isEmpty()) subtitle = "تلاوتِ قرآن";

        if (isPlaying) {
            acquireWakeLock();
        } else {
            releaseWakeLock();
        }

        updateMediaSession(title, subtitle, isPlaying);
        Notification notification = buildNotification(title, subtitle, isPlaying);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIF_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(NOTIF_ID, notification);
        }
        return START_STICKY;
    }

    private void updateMediaSession(String title, String subtitle, boolean isPlaying) {
        MediaMetadata.Builder meta = new MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, title)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, subtitle)
                .putString(MediaMetadata.METADATA_KEY_ALBUM, "مقصود القرآن");
        if (appIconBitmap != null) {
            meta.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, appIconBitmap);
        }
        mediaSession.setMetadata(meta.build());

        long actions = PlaybackState.ACTION_PLAY_PAUSE
                | PlaybackState.ACTION_PLAY
                | PlaybackState.ACTION_PAUSE
                | PlaybackState.ACTION_SKIP_TO_NEXT
                | PlaybackState.ACTION_SKIP_TO_PREVIOUS
                | PlaybackState.ACTION_STOP;
        int state = isPlaying ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED;
        mediaSession.setPlaybackState(new PlaybackState.Builder()
                .setActions(actions)
                .setState(state, PlaybackState.PLAYBACK_POSITION_UNKNOWN, isPlaying ? 1.0f : 0.0f)
                .build());
    }

    private Notification buildNotification(String title, String subtitle, boolean isPlaying) {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int piFlags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                ? PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                : PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent contentPending = PendingIntent.getActivity(this, 0, openIntent, piFlags);

        PendingIntent prevPi = serviceActionPi(ACTION_CMD_PREV, 1, piFlags);
        PendingIntent togglePi = serviceActionPi(ACTION_CMD_TOGGLE, 2, piFlags);
        PendingIntent nextPi = serviceActionPi(ACTION_CMD_NEXT, 3, piFlags);
        PendingIntent stopPi = serviceActionPi(ACTION_CMD_STOP, 4, piFlags);

        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(this, CHANNEL_ID)
                : new Notification.Builder(this);

        builder.setContentTitle(title)
                .setContentText(subtitle)
                .setSmallIcon(isPlaying ? android.R.drawable.ic_media_play : android.R.drawable.ic_media_pause)
                .setLargeIcon(appIconBitmap)
                .setContentIntent(contentPending)
                .setOngoing(isPlaying)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .addAction(new Notification.Action.Builder(
                        android.R.drawable.ic_media_previous, "Previous", prevPi).build())
                .addAction(new Notification.Action.Builder(
                        isPlaying ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
                        isPlaying ? "Pause" : "Play", togglePi).build())
                .addAction(new Notification.Action.Builder(
                        android.R.drawable.ic_media_next, "Next", nextPi).build())
                .addAction(new Notification.Action.Builder(
                        android.R.drawable.ic_menu_close_clear_cancel, "Stop", stopPi).build())
                .setStyle(new Notification.MediaStyle()
                        .setMediaSession(mediaSession.getSessionToken())
                        .setShowActionsInCompactView(0, 1, 2));

        return builder.build();
    }

    private PendingIntent serviceActionPi(String action, int reqCode, int piFlags) {
        Intent i = new Intent(this, AudioKeepAliveService.class);
        i.setAction(action);
        return PendingIntent.getService(this, reqCode, i, piFlags);
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                    CHANNEL_ID,
                    "تلاوت قرآن پلے بیک",
                    NotificationManager.IMPORTANCE_LOW
            );
            ch.setDescription("بیک گراؤنڈ میں تلاوت جاری رکھنے کے لیے");
            ch.setShowBadge(false);
            ch.setSound(null, null);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    private void acquireWakeLock() {
        try {
            if (wakeLock != null && !wakeLock.isHeld()) {
                wakeLock.acquire(6 * 60 * 60 * 1000L);
            }
        } catch (Exception ignored) {}
    }

    private void releaseWakeLock() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
            }
        } catch (Exception ignored) {}
    }

    @Override
    public void onDestroy() {
        releaseWakeLock();
        if (mediaSession != null) {
            mediaSession.setActive(false);
            mediaSession.release();
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
