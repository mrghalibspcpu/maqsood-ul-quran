import { useCallback, useEffect, useRef, useState } from 'react';
import { getQariById, pad3, toTanzilAudioAyahId } from '../lib/constants';
import { getCachedSurahBlobUrl } from '../lib/audioCache';
import type { Ayah, RepeatMode, SurahMeta } from '../types/quran';

export interface UseAudioPlayerOptions {
  qariId: string;
  playbackRate: number;
  surahs: SurahMeta[];
  onNotify: (msg: string) => void;
}

export interface AudioPlayerState {
  surahNumber: number;
  ayahNumber: number | null; // active ayah when in ayah mode
  mode: 'surah' | 'ayah';
  isPlaying: boolean;
  isLoading: boolean;
  isCachedSource: boolean;
  currentTime: number;
  duration: number;
  repeatMode: RepeatMode;
  sleepMinutesLeft: number | null; // null = off, 0 = end of surah
  error: string | null;
  playSurah: (surahNumber: number, autoStart?: boolean) => Promise<void>;
  playAyah: (surahNumber: number, ayah: Ayah, allAyahs: Ayah[]) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  pause: () => void;
  seek: (time: number) => void;
  nextSurah: () => void;
  prevSurah: () => void;
  cycleRepeat: () => void;
  setSleepTimer: (minutes: number | 'surah' | null) => void;
  stopAyahMode: () => void;
}

export function useAudioPlayer({
  qariId,
  playbackRate,
  surahs,
  onNotify,
}: UseAudioPlayerOptions): AudioPlayerState {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobUrlRef = useRef<string | null>(null);
  const fallbackAttemptedRef = useRef(false);
  const ayahQueueRef = useRef<Ayah[]>([]);
  const sleepTimerRef = useRef<number | null>(null);
  const sleepEndAtRef = useRef<number | null>(null);

  const [surahNumber, setSurahNumber] = useState(1);
  const [ayahNumber, setAyahNumber] = useState<number | null>(null);
  const [mode, setMode] = useState<'surah' | 'ayah'>('surah');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isCachedSource, setIsCachedSource] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [sleepMinutesLeft, setSleepMinutesLeft] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stateRef = useRef({ surahNumber, ayahNumber, mode, repeatMode, qariId, sleepMinutesLeft });
  stateRef.current = { surahNumber, ayahNumber, mode, repeatMode, qariId, sleepMinutesLeft };

  const revokeBlob = () => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
  };

  const ensureAudio = useCallback(() => {
    if (!audioRef.current) {
      const a = new Audio();
      a.preload = 'metadata';
      audioRef.current = a;
    }
    return audioRef.current;
  }, []);

  const updateMediaSession = useCallback(
    (sNum: number, aNum: number | null) => {
      if (!('mediaSession' in navigator)) return;
      const meta = surahs.find((s) => s.n === sNum);
      const qari = getQariById(stateRef.current.qariId);
      const title = meta
        ? aNum
          ? `${meta.ur} — آیت ${aNum}`
          : meta.ur
        : `سورۃ ${sNum}`;
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title,
          artist: qari.nameUr,
          album: 'مقصود القرآن — تلاوت',
          artwork: [{ src: './assets/app-icon.png', sizes: '512x512', type: 'image/png' }],
        });
      } catch {
        // ignore
      }
    },
    [surahs],
  );

  const loadAndPlaySurah = useCallback(
    async (sNum: number, autoStart = true) => {
      const audio = ensureAudio();
      const qari = getQariById(stateRef.current.qariId);
      revokeBlob();
      fallbackAttemptedRef.current = false;
      setError(null);
      setMode('surah');
      setAyahNumber(null);
      setSurahNumber(sNum);
      setCurrentTime(0);
      setDuration(0);
      setIsLoading(autoStart);

      const cachedUrl = await getCachedSurahBlobUrl(qari.id, sNum);
      let src: string;
      if (cachedUrl) {
        blobUrlRef.current = cachedUrl;
        src = cachedUrl;
        setIsCachedSource(true);
      } else {
        src = qari.surahUrl(pad3(sNum));
        setIsCachedSource(false);
      }

      audio.src = src;
      audio.playbackRate = playbackRate;
      updateMediaSession(sNum, null);

      if (autoStart) {
        try {
          await audio.play();
          setIsPlaying(true);
          setIsLoading(false);
        } catch {
          // Try fallback if remote failed and not cached
          if (!cachedUrl && !fallbackAttemptedRef.current) {
            fallbackAttemptedRef.current = true;
            try {
              audio.src = qari.surahFallbackUrl(sNum);
              audio.playbackRate = playbackRate;
              await audio.play();
              setIsPlaying(true);
              setIsLoading(false);
              return;
            } catch {
              // handled below
            }
          }
          setIsPlaying(false);
          setIsLoading(false);
          setError('تلاوت چلانے کے لیے انٹرنیٹ کنکشن درکار ہے');
        }
      } else {
        setIsPlaying(false);
        setIsLoading(false);
      }
    },
    [ensureAudio, playbackRate, updateMediaSession],
  );

  const playAyahInternal = useCallback(
    async (sNum: number, ayah: Ayah) => {
      const audio = ensureAudio();
      const qari = getQariById(stateRef.current.qariId);
      revokeBlob();
      setIsCachedSource(false);
      setError(null);
      setMode('ayah');
      setSurahNumber(sNum);
      setAyahNumber(ayah.a);
      setCurrentTime(0);
      setDuration(0);
      setIsLoading(true);

      const tanzilId = toTanzilAudioAyahId(sNum, ayah.a, ayah.id);
      audio.src = qari.ayahUrl(tanzilId);
      audio.playbackRate = playbackRate;
      updateMediaSession(sNum, ayah.a);

      try {
        await audio.play();
        setIsPlaying(true);
        setIsLoading(false);
      } catch {
        setIsPlaying(false);
        setIsLoading(false);
        setError('آیت کی آڈیو لوڈ نہ ہو سکی — انٹرنیٹ چیک کریں');
      }
    },
    [ensureAudio, playbackRate, updateMediaSession],
  );

  const playAyah = useCallback(
    async (sNum: number, ayah: Ayah, allAyahs: Ayah[]) => {
      ayahQueueRef.current = allAyahs;
      await playAyahInternal(sNum, ayah);
    },
    [playAyahInternal],
  );

  const togglePlayPause = useCallback(async () => {
    const audio = ensureAudio();
    if (!audio.src || audio.src === window.location.href) {
      await loadAndPlaySurah(stateRef.current.surahNumber, true);
      return;
    }
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      setError(null);
      setIsLoading(true);
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        await loadAndPlaySurah(stateRef.current.surahNumber, true);
      } finally {
        setIsLoading(false);
      }
    }
  }, [ensureAudio, isPlaying, loadAndPlaySurah]);

  const pause = useCallback(() => {
    audioRef.current?.pause();
    setIsPlaying(false);
  }, []);

  const seek = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(time)) return;
    audio.currentTime = Math.max(0, Math.min(time, audio.duration || time));
    setCurrentTime(audio.currentTime);
  }, []);

  const nextSurah = useCallback(() => {
    const next = stateRef.current.surahNumber >= 114 ? 1 : stateRef.current.surahNumber + 1;
    void loadAndPlaySurah(next, stateRef.current.mode === 'surah' ? isPlaying : true);
  }, [isPlaying, loadAndPlaySurah]);

  const prevSurah = useCallback(() => {
    const prev = stateRef.current.surahNumber <= 1 ? 114 : stateRef.current.surahNumber - 1;
    void loadAndPlaySurah(prev, stateRef.current.mode === 'surah' ? isPlaying : true);
  }, [isPlaying, loadAndPlaySurah]);

  const cycleRepeat = useCallback(() => {
    setRepeatMode((prev) => {
      const next: RepeatMode = prev === 'off' ? 'surah' : prev === 'surah' ? 'ayah' : 'off';
      const label = next === 'off' ? 'ریپیٹ بند' : next === 'surah' ? 'سورۃ دہرائیں' : 'آیت دہرائیں';
      onNotify(label);
      return next;
    });
  }, [onNotify]);

  const setSleepTimer = useCallback(
    (minutes: number | 'surah' | null) => {
      if (sleepTimerRef.current) {
        window.clearInterval(sleepTimerRef.current);
        sleepTimerRef.current = null;
      }
      sleepEndAtRef.current = null;
      if (minutes === null) {
        setSleepMinutesLeft(null);
        onNotify('سلیپ ٹائمر بند');
        return;
      }
      if (minutes === 'surah') {
        setSleepMinutesLeft(0);
        onNotify('سورۃ مکمل ہونے پر تلاوت رک جائے گی');
        return;
      }
      sleepEndAtRef.current = Date.now() + minutes * 60 * 1000;
      setSleepMinutesLeft(minutes);
      onNotify(`سلیپ ٹائمر: ${minutes} منٹ`);
      sleepTimerRef.current = window.setInterval(() => {
        if (!sleepEndAtRef.current) return;
        const leftMs = sleepEndAtRef.current - Date.now();
        if (leftMs <= 0) {
          audioRef.current?.pause();
          setIsPlaying(false);
          setSleepMinutesLeft(null);
          sleepEndAtRef.current = null;
          if (sleepTimerRef.current) {
            window.clearInterval(sleepTimerRef.current);
            sleepTimerRef.current = null;
          }
          onNotify('سلیپ ٹائمر مکمل — تلاوت روک دی گئی');
        } else {
          setSleepMinutesLeft(Math.ceil(leftMs / 60000));
        }
      }, 15000);
    },
    [onNotify],
  );

  const stopAyahMode = useCallback(() => {
    setMode('surah');
    setAyahNumber(null);
  }, []);

  // Update playback rate dynamically
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Reload active track if Qari changes while playing
  const prevQariRef = useRef(qariId);
  useEffect(() => {
    if (prevQariRef.current !== qariId) {
      prevQariRef.current = qariId;
      if (audioRef.current && audioRef.current.src && isPlaying) {
        if (stateRef.current.mode === 'ayah' && stateRef.current.ayahNumber) {
          const item = ayahQueueRef.current.find((x) => x.a === stateRef.current.ayahNumber);
          if (item) {
            void playAyahInternal(stateRef.current.surahNumber, item);
            return;
          }
        }
        void loadAndPlaySurah(stateRef.current.surahNumber, true);
      }
    }
  }, [isPlaying, loadAndPlaySurah, playAyahInternal, qariId]);

  // Attach audio element listeners once
  useEffect(() => {
    const audio = ensureAudio();

    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onLoadedMeta = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    const onWaiting = () => setIsLoading(true);
    const onCanPlay = () => setIsLoading(false);
    const onPlay = () => {
      setIsPlaying(true);
      setIsLoading(false);
    };
    const onPause = () => setIsPlaying(false);
    const onError = () => {
      const { mode: m, surahNumber: sn, qariId: qid } = stateRef.current;
      if (m === 'surah' && !fallbackAttemptedRef.current) {
        fallbackAttemptedRef.current = true;
        const qari = getQariById(qid);
        audio.src = qari.surahFallbackUrl(sn);
        audio.playbackRate = playbackRate;
        audio.play().catch(() => {
          setIsPlaying(false);
          setIsLoading(false);
          setError('آڈیو دستیاب نہیں — انٹرنیٹ چیک کریں');
        });
        return;
      }
      setIsPlaying(false);
      setIsLoading(false);
      setError('تلاوت لوڈ نہ ہو سکی — انٹرنیٹ کنکشن چیک کریں');
    };
    const onEnded = () => {
      const { mode: m, surahNumber: sn, ayahNumber: an, repeatMode: rm, sleepMinutesLeft: sl } = stateRef.current;
      if (rm === 'ayah' && m === 'ayah' && an !== null) {
        audio.currentTime = 0;
        audio.play().catch(() => {});
        return;
      }
      if (m === 'ayah' && an !== null && ayahQueueRef.current.length > 0) {
        const idx = ayahQueueRef.current.findIndex((x) => x.a === an);
        if (idx >= 0 && idx < ayahQueueRef.current.length - 1) {
          void playAyahInternal(sn, ayahQueueRef.current[idx + 1]);
          return;
        }
        // Finished last ayah of surah
        if (sl === 0) {
          setSleepMinutesLeft(null);
          setIsPlaying(false);
          onNotify('سورۃ مکمل — سلیپ ٹائمر فعال ہوا');
          return;
        }
        if (rm === 'surah') {
          void playAyahInternal(sn, ayahQueueRef.current[0]);
          return;
        }
        setIsPlaying(false);
        return;
      }
      // Surah mode ended
      if (sl === 0) {
        setSleepMinutesLeft(null);
        setIsPlaying(false);
        onNotify('سورۃ مکمل — تلاوت روک دی گئی');
        return;
      }
      if (rm === 'surah' || rm === 'ayah') {
        audio.currentTime = 0;
        audio.play().catch(() => {});
        return;
      }
      // Auto-advance to next Surah
      if (sn < 114) {
        void loadAndPlaySurah(sn + 1, true);
      } else {
        setIsPlaying(false);
      }
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMeta);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('error', onError);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMeta);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('error', onError);
      audio.removeEventListener('ended', onEnded);
      audio.pause();
      revokeBlob();
      if (sleepTimerRef.current) window.clearInterval(sleepTimerRef.current);
    };
  }, [ensureAudio, loadAndPlaySurah, onNotify, playAyahInternal, playbackRate]);

  // Register MediaSession controls
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', () => {
        void togglePlayPause();
      });
      navigator.mediaSession.setActionHandler('pause', () => pause());
      navigator.mediaSession.setActionHandler('nexttrack', () => nextSurah());
      navigator.mediaSession.setActionHandler('previoustrack', () => prevSurah());
    } catch {
      // ignore unsupported
    }
  }, [nextSurah, pause, prevSurah, togglePlayPause]);

  return {
    surahNumber,
    ayahNumber,
    mode,
    isPlaying,
    isLoading,
    isCachedSource,
    currentTime,
    duration,
    repeatMode,
    sleepMinutesLeft,
    error,
    playSurah: loadAndPlaySurah,
    playAyah,
    togglePlayPause,
    pause,
    seek,
    nextSurah,
    prevSurah,
    cycleRepeat,
    setSleepTimer,
    stopAyahMode,
  };
}
