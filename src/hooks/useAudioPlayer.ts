import { useCallback, useEffect, useRef, useState } from 'react';
import { getQariById, pad3, toTanzilAudioAyahId, toUrduDigits } from '../lib/constants';
import { getCachedSurahBlobUrl } from '../lib/audioCache';
import { loadSurahData } from '../lib/dataLoader';
import { stopNativeAudioNotification, syncNativeAudioNotification } from '../lib/native';
import type { Ayah, PlayScope, RepeatMode, SurahMeta } from '../types/quran';

export interface UseAudioPlayerOptions {
  qariId: string;
  playbackRate: number;
  surahs: SurahMeta[];
  onNotify: (msg: string) => void;
}

export interface AudioPlayerState {
  surahNumber: number;
  ayahNumber: number; // always valid 1..ac for live Container 1 display
  activeAyah: Ayah | null;
  surahAyahs: Ayah[];
  playScope: PlayScope; // 'surah' | 'ayah' | 'range'
  rangeStart: number;
  rangeEnd: number;
  isPlaying: boolean;
  isRecitingSession: boolean; // stays true continuously across ayah transitions during full Surah/range recitation
  isLoading: boolean;
  isCachedSource: boolean;
  hasStarted: boolean;
  currentTime: number;
  duration: number;
  repeatMode: RepeatMode;
  sleepSecondsLeft: number | null; // null=off, 0=end of surah, >0=seconds
  error: string | null;
  selectSurah: (surahNumber: number, autoStart?: boolean, startAyah?: number) => Promise<void>;
  playSurah: (surahNumber: number, autoStart?: boolean) => Promise<void>;
  playAyah: (surahNumber: number, ayah: Ayah, allAyahs?: Ayah[]) => Promise<void>;
  playRange: (surahNumber: number, start: number, end: number) => Promise<void>;
  setPlayScope: (scope: PlayScope) => void;
  setRangeBounds: (start: number, end: number) => void;
  setSingleAyahNumber: (ayahNum: number) => void;
  togglePlayPause: () => Promise<void>;
  pause: () => void;
  stopAll: () => void;
  seek: (time: number) => void;
  nextSurah: () => void;
  prevSurah: () => void;
  nextAyah: () => void;
  prevAyah: () => void;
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
  const sleepTimerRef = useRef<number | null>(null);
  const sleepEndAtRef = useRef<number | null>(null);
  const usingFullSurahFileRef = useRef(false);
  const transitioningRef = useRef(false);
  const preloadMapRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  const [surahNumber, setSurahNumber] = useState(1);
  const [ayahNumber, setAyahNumber] = useState(1);
  const [surahAyahs, setSurahAyahs] = useState<Ayah[]>([]);
  const [playScope, setPlayScopeState] = useState<PlayScope>('surah');
  const [rangeStart, setRangeStart] = useState(1);
  const [rangeEnd, setRangeEnd] = useState(7);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isRecitingSession, setIsRecitingSession] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isCachedSource, setIsCachedSource] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [sleepSecondsLeft, setSleepSecondsLeft] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stateRef = useRef({
    surahNumber,
    ayahNumber,
    surahAyahs,
    playScope,
    rangeStart,
    rangeEnd,
    repeatMode,
    qariId,
    sleepSecondsLeft,
    playbackRate,
  });
  stateRef.current = {
    surahNumber,
    ayahNumber,
    surahAyahs,
    playScope,
    rangeStart,
    rangeEnd,
    repeatMode,
    qariId,
    sleepSecondsLeft,
    playbackRate,
  };

  const activeAyah = surahAyahs.find((a) => a.a === ayahNumber) ?? surahAyahs[0] ?? null;

  const revokeBlob = () => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
  };

  const clearPreloads = useCallback(() => {
    preloadMapRef.current.forEach((el) => {
      try {
        el.src = '';
        el.load();
      } catch {
        // ignore
      }
    });
    preloadMapRef.current.clear();
  }, []);

  /**
   * Preloads the next 3 upcoming ayahs in the background while the current ayah plays,
   * keeping bytes hot in WebView/browser cache for seamless gap-free transitions.
   */
  const preloadUpcomingAyahs = useCallback(
    async (sNum: number, currentAyahNum: number, listOverride?: Ayah[]) => {
      const { playScope: sc, rangeEnd: re, qariId: qid } = stateRef.current;
      if (sc === 'ayah') return;
      const qari = getQariById(qid);
      const list = listOverride && listOverride.length > 0 ? listOverride : stateRef.current.surahAyahs;
      const idx = list.findIndex((a) => a.a === currentAyahNum);
      if (idx < 0) return;

      const wantedUrls: string[] = [];
      for (let offset = 1; offset <= 3; offset++) {
        const nextAyahObj = list[idx + offset];
        if (!nextAyahObj) break;
        if (sc === 'range' && nextAyahObj.a > re) break;
        const tid = toTanzilAudioAyahId(sNum, nextAyahObj.a, nextAyahObj.id);
        wantedUrls.push(qari.ayahUrl(tid));
      }

      // Near the end of a Surah in full-surah mode, preload the first ayahs of the next Surah too
      if (sc === 'surah' && wantedUrls.length < 3 && sNum < 114) {
        const remaining = 3 - wantedUrls.length;
        try {
          const nextSurahData = await loadSurahData(sNum + 1);
          for (let i = 0; i < remaining && i < nextSurahData.ayahs.length; i++) {
            const na = nextSurahData.ayahs[i];
            const tid = toTanzilAudioAyahId(sNum + 1, na.a, na.id);
            wantedUrls.push(qari.ayahUrl(tid));
          }
        } catch {
          // ignore
        }
      }

      // Abort/evict preloads that are no longer needed (keep memory tiny)
      const map = preloadMapRef.current;
      for (const [url, el] of Array.from(map.entries())) {
        if (!wantedUrls.includes(url)) {
          try {
            el.src = '';
            el.load();
          } catch {
            // ignore
          }
          map.delete(url);
        }
      }

      // Start background loading for any missing upcoming URLs
      for (const url of wantedUrls) {
        if (map.has(url)) continue;
        try {
          const pre = new Audio();
          pre.preload = 'auto';
          pre.src = url;
          pre.load();
          map.set(url, pre);
        } catch {
          // ignore
        }
      }
    },
    [],
  );

  const ensureAudio = useCallback(() => {
    if (!audioRef.current) {
      const a = new Audio();
      a.preload = 'auto';
      audioRef.current = a;
    }
    return audioRef.current;
  }, []);

  const syncSystemControls = useCallback(
    (sNum: number, aNum: number, playing: boolean) => {
      const meta = surahs.find((s) => s.n === sNum);
      const qari = getQariById(stateRef.current.qariId);
      const title = meta ? `${meta.ur} • آیت ${toUrduDigits(aNum)}` : `سورۃ ${sNum}`;
      const artist = `${qari.nameUr} • مقصود القرآن`;

      // Android native foreground media notification (true background playback!)
      if (playing) {
        syncNativeAudioNotification(title, artist, true);
      } else {
        syncNativeAudioNotification(title, artist, false);
      }

      // Browser MediaSession API
      if ('mediaSession' in navigator) {
        try {
          navigator.mediaSession.metadata = new MediaMetadata({
            title,
            artist: qari.nameUr,
            album: 'مقصود القرآن — تلاوت',
            artwork: [{ src: './assets/app-icon.png', sizes: '512x512', type: 'image/png' }],
          });
          navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
        } catch {
          // ignore
        }
      }
    },
    [surahs],
  );

  // Preload active Surah ayahs whenever surahNumber changes so Container 1 always shows Arabic + Urdu
  useEffect(() => {
    let active = true;
    loadSurahData(surahNumber)
      .then((d) => {
        if (!active) return;
        setSurahAyahs(d.ayahs);
        const max = d.ayahs.length || 1;
        setRangeEnd((prev) => (prev > max || prev < 1 ? Math.min(7, max) : prev));
        setAyahNumber((prev) => (prev > max || prev < 1 ? 1 : prev));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [surahNumber]);

  // Core single-ayah streamer (used by 'surah', 'ayah', and 'range' scopes for exact live Arabic+Urdu sync!)
  const playSyncedAyah = useCallback(
    async (sNum: number, ayahObj: Ayah, autoStart = true, listOverride?: Ayah[]) => {
      const audio = ensureAudio();
      const qari = getQariById(stateRef.current.qariId);
      revokeBlob();
      usingFullSurahFileRef.current = false;
      fallbackAttemptedRef.current = false;
      setIsCachedSource(false);
      setError(null);
      setSurahNumber(sNum);
      setAyahNumber(ayahObj.a);
      setCurrentTime(0);
      setDuration(0);

      const tanzilId = toTanzilAudioAyahId(sNum, ayahObj.a, ayahObj.id);
      const targetUrl = qari.ayahUrl(tanzilId);

      // Keep continuous session flag true across src swap so Home blur never flickers!
      if (autoStart) {
        transitioningRef.current = true;
        setIsRecitingSession(true);
      }

      audio.src = targetUrl;
      audio.playbackRate = stateRef.current.playbackRate;

      if (!autoStart) {
        transitioningRef.current = false;
        setIsPlaying(false);
        setIsRecitingSession(false);
        setIsLoading(false);
        return;
      }

      setHasStarted(true);
      setIsLoading(true);
      syncSystemControls(sNum, ayahObj.a, true);

      try {
        await audio.play();
        transitioningRef.current = false;
        setIsPlaying(true);
        setIsLoading(false);
        // Immediately preload next 3 upcoming ayahs in background!
        void preloadUpcomingAyahs(sNum, ayahObj.a, listOverride);
      } catch {
        // Fallback to full Surah mp3 if ayah stream fails (e.g., cached or alternate server)
        if (!fallbackAttemptedRef.current) {
          fallbackAttemptedRef.current = true;
          const cachedUrl = await getCachedSurahBlobUrl(qari.id, sNum);
          if (cachedUrl) {
            blobUrlRef.current = cachedUrl;
            audio.src = cachedUrl;
            usingFullSurahFileRef.current = true;
            setIsCachedSource(true);
          } else {
            audio.src = qari.surahUrl(pad3(sNum));
            usingFullSurahFileRef.current = true;
          }
          try {
            await audio.play();
            transitioningRef.current = false;
            setIsPlaying(true);
            setIsLoading(false);
            return;
          } catch {
            // final fallback
          }
        }
        transitioningRef.current = false;
        setIsPlaying(false);
        setIsRecitingSession(false);
        setIsLoading(false);
        setError('تلاوت لوڈ نہ ہو سکی — انٹرنیٹ چیک کریں');
        syncSystemControls(sNum, ayahObj.a, false);
      }
    },
    [ensureAudio, preloadUpcomingAyahs, syncSystemControls],
  );

  const selectSurah = useCallback(
    async (sNum: number, autoStart = false, startAyah?: number) => {
      setError(null);
      setSurahNumber(sNum);
      const data = await loadSurahData(sNum).catch(() => null);
      const ayahs = data?.ayahs ?? [];
      setSurahAyahs(ayahs);
      const max = ayahs.length || 1;
      const targetNum = Math.max(1, Math.min(startAyah ?? 1, max));
      setAyahNumber(targetNum);
      setRangeStart(1);
      setRangeEnd(Math.min(max, max >= 10 ? 10 : max));

      if (!autoStart) {
        audioRef.current?.pause();
        clearPreloads();
        transitioningRef.current = false;
        setIsPlaying(false);
        setIsRecitingSession(false);
        setIsLoading(false);
        setCurrentTime(0);
        setDuration(0);
        return;
      }

      // Check if user explicitly cached full surah MP3 offline first
      const qari = getQariById(stateRef.current.qariId);
      const cachedUrl = await getCachedSurahBlobUrl(qari.id, sNum);
      if (cachedUrl && stateRef.current.playScope === 'surah') {
        const audio = ensureAudio();
        revokeBlob();
        blobUrlRef.current = cachedUrl;
        usingFullSurahFileRef.current = true;
        transitioningRef.current = true;
        setIsCachedSource(true);
        setHasStarted(true);
        setIsRecitingSession(true);
        setIsLoading(true);
        audio.src = cachedUrl;
        audio.playbackRate = stateRef.current.playbackRate;
        syncSystemControls(sNum, targetNum, true);
        try {
          await audio.play();
          transitioningRef.current = false;
          setIsPlaying(true);
          setIsLoading(false);
          return;
        } catch {
          transitioningRef.current = false;
          revokeBlob();
        }
      }

      const targetObj = ayahs.find((a) => a.a === targetNum) ?? ayahs[0];
      if (targetObj) {
        await playSyncedAyah(sNum, targetObj, true, ayahs);
      }
    },
    [clearPreloads, ensureAudio, playSyncedAyah, syncSystemControls],
  );

  const playSurah = useCallback(
    async (sNum: number, autoStart = true) => {
      setPlayScopeState('surah');
      await selectSurah(sNum, autoStart, 1);
    },
    [selectSurah],
  );

  const playAyah = useCallback(
    async (sNum: number, ayah: Ayah, allAyahs?: Ayah[]) => {
      if (allAyahs && allAyahs.length > 0) {
        setSurahAyahs(allAyahs);
      } else if (sNum !== stateRef.current.surahNumber) {
        const d = await loadSurahData(sNum).catch(() => null);
        if (d) setSurahAyahs(d.ayahs);
      }
      await playSyncedAyah(sNum, ayah, true);
    },
    [playSyncedAyah],
  );

  const playRange = useCallback(
    async (sNum: number, start: number, end: number) => {
      const data = await loadSurahData(sNum).catch(() => null);
      const ayahs = data?.ayahs ?? stateRef.current.surahAyahs;
      const max = ayahs.length || 1;
      const s = Math.max(1, Math.min(start, max));
      const e = Math.max(s, Math.min(end, max));
      setSurahAyahs(ayahs);
      setPlayScopeState('range');
      setRangeStart(s);
      setRangeEnd(e);
      const target = ayahs.find((x) => x.a === s) ?? ayahs[0];
      if (target) await playSyncedAyah(sNum, target, true, ayahs);
    },
    [playSyncedAyah],
  );

  const setPlayScope = useCallback((scope: PlayScope) => {
    setPlayScopeState(scope);
  }, []);

  const setRangeBounds = useCallback((start: number, end: number) => {
    const max = stateRef.current.surahAyahs.length || 1;
    const s = Math.max(1, Math.min(start, max));
    const e = Math.max(s, Math.min(end, max));
    setRangeStart(s);
    setRangeEnd(e);
  }, []);

  const setSingleAyahNumber = useCallback((num: number) => {
    const max = stateRef.current.surahAyahs.length || 1;
    const clamped = Math.max(1, Math.min(num, max));
    setAyahNumber(clamped);
  }, []);

  const togglePlayPause = useCallback(async () => {
    const audio = ensureAudio();
    if (!audio.src || audio.src === window.location.href) {
      const { surahNumber: sn, ayahNumber: an, surahAyahs: list, playScope: sc, rangeStart: rs } = stateRef.current;
      const startNum = sc === 'range' ? rs : an;
      const target = list.find((a) => a.a === startNum) ?? list[0];
      if (target) {
        await playSyncedAyah(sn, target, true);
      } else {
        await selectSurah(sn, true, startNum);
      }
      return;
    }

    if (isPlaying) {
      transitioningRef.current = false;
      audio.pause();
      setIsPlaying(false);
      setIsRecitingSession(false);
      syncSystemControls(stateRef.current.surahNumber, stateRef.current.ayahNumber, false);
    } else {
      setError(null);
      setIsLoading(true);
      setIsRecitingSession(true);
      try {
        await audio.play();
        setIsPlaying(true);
        setHasStarted(true);
        syncSystemControls(stateRef.current.surahNumber, stateRef.current.ayahNumber, true);
        void preloadUpcomingAyahs(stateRef.current.surahNumber, stateRef.current.ayahNumber);
      } catch {
        const list = stateRef.current.surahAyahs;
        const target = list.find((a) => a.a === stateRef.current.ayahNumber) ?? list[0];
        if (target) await playSyncedAyah(stateRef.current.surahNumber, target, true, list);
      } finally {
        setIsLoading(false);
      }
    }
  }, [ensureAudio, isPlaying, playSyncedAyah, preloadUpcomingAyahs, selectSurah, syncSystemControls]);

  const pause = useCallback(() => {
    transitioningRef.current = false;
    audioRef.current?.pause();
    setIsPlaying(false);
    setIsRecitingSession(false);
    syncSystemControls(stateRef.current.surahNumber, stateRef.current.ayahNumber, false);
  }, [syncSystemControls]);

  const stopAll = useCallback(() => {
    transitioningRef.current = false;
    audioRef.current?.pause();
    clearPreloads();
    setIsPlaying(false);
    setIsRecitingSession(false);
    setHasStarted(false);
    setCurrentTime(0);
    stopNativeAudioNotification();
  }, [clearPreloads]);

  const seek = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(time)) return;
    audio.currentTime = Math.max(0, Math.min(time, audio.duration || time));
    setCurrentTime(audio.currentTime);
  }, []);

  const nextSurah = useCallback(() => {
    const next = stateRef.current.surahNumber >= 114 ? 1 : stateRef.current.surahNumber + 1;
    void selectSurah(next, isPlaying, 1);
  }, [isPlaying, selectSurah]);

  const prevSurah = useCallback(() => {
    const prev = stateRef.current.surahNumber <= 1 ? 114 : stateRef.current.surahNumber - 1;
    void selectSurah(prev, isPlaying, 1);
  }, [isPlaying, selectSurah]);

  const nextAyah = useCallback(() => {
    const { surahNumber: sn, ayahNumber: an, surahAyahs: list } = stateRef.current;
    if (an < list.length) {
      const target = list.find((a) => a.a === an + 1);
      if (target) void playSyncedAyah(sn, target, isPlaying || hasStarted);
    } else if (sn < 114) {
      void selectSurah(sn + 1, isPlaying, 1);
    }
  }, [hasStarted, isPlaying, playSyncedAyah, selectSurah]);

  const prevAyah = useCallback(() => {
    const { surahNumber: sn, ayahNumber: an, surahAyahs: list } = stateRef.current;
    if (an > 1) {
      const target = list.find((a) => a.a === an - 1);
      if (target) void playSyncedAyah(sn, target, isPlaying || hasStarted);
    } else if (sn > 1) {
      void selectSurah(sn - 1, isPlaying, 1);
    }
  }, [hasStarted, isPlaying, playSyncedAyah, selectSurah]);

  const cycleRepeat = useCallback(() => {
    setRepeatMode((prev) => {
      const next: RepeatMode = prev === 'off' ? 'surah' : prev === 'surah' ? 'ayah' : 'off';
      const label = next === 'off' ? 'ریپیٹ بند' : next === 'surah' ? 'سورۃ / حد دہرائیں' : 'موجودہ آیت دہرائیں';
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
        setSleepSecondsLeft(null);
        onNotify('سلیپ ٹائمر بند');
        return;
      }
      if (minutes === 'surah') {
        setSleepSecondsLeft(0);
        onNotify('موجودہ تلاوت مکمل ہونے پر رک جائے گی');
        return;
      }
      const clamped = Math.max(1, Math.min(360, Math.round(minutes)));
      sleepEndAtRef.current = Date.now() + clamped * 60 * 1000;
      setSleepSecondsLeft(clamped * 60);
      onNotify(`سلیپ ٹائمر: ${toUrduDigits(clamped)} منٹ`);
      sleepTimerRef.current = window.setInterval(() => {
        if (!sleepEndAtRef.current) return;
        const leftSec = Math.max(0, Math.ceil((sleepEndAtRef.current - Date.now()) / 1000));
        if (leftSec <= 0) {
          transitioningRef.current = false;
          audioRef.current?.pause();
          setIsPlaying(false);
          setIsRecitingSession(false);
          setSleepSecondsLeft(null);
          sleepEndAtRef.current = null;
          if (sleepTimerRef.current) {
            window.clearInterval(sleepTimerRef.current);
            sleepTimerRef.current = null;
          }
          syncSystemControls(stateRef.current.surahNumber, stateRef.current.ayahNumber, false);
          onNotify('سلیپ ٹائمر مکمل — تلاوت روک دی گئی');
        } else {
          setSleepSecondsLeft(leftSec);
        }
      }, 1000);
    },
    [onNotify, syncSystemControls],
  );

  const stopAyahMode = useCallback(() => {
    stopAll();
  }, [stopAll]);

  // Dynamic playback speed
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Reload active ayah when Qari changes
  const prevQariRef = useRef(qariId);
  useEffect(() => {
    if (prevQariRef.current !== qariId) {
      prevQariRef.current = qariId;
      clearPreloads();
      if (isPlaying || isRecitingSession) {
        const target = stateRef.current.surahAyahs.find((a) => a.a === stateRef.current.ayahNumber);
        if (target) void playSyncedAyah(stateRef.current.surahNumber, target, true);
      }
    }
  }, [clearPreloads, isPlaying, isRecitingSession, playSyncedAyah, qariId]);

  // Native Android notification action bridge
  useEffect(() => {
    window.__maqsoodMediaAction = (action) => {
      if (action === 'toggle') void togglePlayPause();
      else if (action === 'next') nextAyah();
      else if (action === 'prev') prevAyah();
      else if (action === 'stop') stopAll();
    };
    return () => {
      delete window.__maqsoodMediaAction;
    };
  }, [nextAyah, prevAyah, stopAll, togglePlayPause]);

  // Attach HTMLAudioElement listeners
  useEffect(() => {
    const audio = ensureAudio();

    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onLoadedMeta = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    const onWaiting = () => setIsLoading(true);
    const onCanPlay = () => setIsLoading(false);
    const onPlay = () => {
      setIsPlaying(true);
      setIsRecitingSession(true);
      setIsLoading(false);
    };
    const onPause = () => {
      if (transitioningRef.current) return;
      setIsPlaying(false);
    };

    const onError = () => {
      const { surahNumber: sn, ayahNumber: an, qariId: qid } = stateRef.current;
      if (!fallbackAttemptedRef.current) {
        fallbackAttemptedRef.current = true;
        const qari = getQariById(qid);
        audio.src = qari.surahFallbackUrl(sn);
        usingFullSurahFileRef.current = true;
        audio.playbackRate = stateRef.current.playbackRate;
        audio.play().catch(() => {
          transitioningRef.current = false;
          setIsPlaying(false);
          setIsRecitingSession(false);
          setIsLoading(false);
          setError('تلاوت دستیاب نہیں — انٹرنیٹ چیک کریں');
          syncSystemControls(sn, an, false);
        });
        return;
      }
      transitioningRef.current = false;
      setIsPlaying(false);
      setIsRecitingSession(false);
      setIsLoading(false);
      setError('آڈیو لوڈ نہ ہو سکی — انٹرنیٹ کنکشن چیک کریں');
      syncSystemControls(sn, an, false);
    };

    const onEnded = () => {
      const {
        surahNumber: sn,
        ayahNumber: an,
        surahAyahs: list,
        playScope: sc,
        rangeStart: rs,
        rangeEnd: re,
        repeatMode: rm,
        sleepSecondsLeft: sl,
      } = stateRef.current;

      // Full-surah fallback mp3 ended
      if (usingFullSurahFileRef.current) {
        if (sl === 0) {
          transitioningRef.current = false;
          setSleepSecondsLeft(null);
          setIsPlaying(false);
          setIsRecitingSession(false);
          syncSystemControls(sn, an, false);
          return;
        }
        if (rm === 'surah' || rm === 'ayah') {
          audio.currentTime = 0;
          audio.play().catch(() => {});
          return;
        }
        if (sn < 114) {
          transitioningRef.current = true;
          void selectSurah(sn + 1, true, 1);
        } else {
          transitioningRef.current = false;
          setIsPlaying(false);
          setIsRecitingSession(false);
          syncSystemControls(sn, an, false);
        }
        return;
      }

      // Single ayah loop
      if (rm === 'ayah' || sc === 'ayah') {
        if (rm === 'ayah' || (sc === 'ayah' && rm === 'surah')) {
          audio.currentTime = 0;
          audio.play().catch(() => {});
          return;
        }
        if (sl === 0) setSleepSecondsLeft(null);
        transitioningRef.current = false;
        setIsPlaying(false);
        setIsRecitingSession(false);
        syncSystemControls(sn, an, false);
        return;
      }

      // Range selection scope
      if (sc === 'range') {
        if (an < re && an < list.length) {
          const nextObj = list.find((a) => a.a === an + 1);
          if (nextObj) {
            transitioningRef.current = true;
            void playSyncedAyah(sn, nextObj, true, list);
            return;
          }
        }
        // Finished range
        if (sl === 0) {
          transitioningRef.current = false;
          setSleepSecondsLeft(null);
          setIsPlaying(false);
          setIsRecitingSession(false);
          onNotify('منتخب آیات مکمل — سلیپ ٹائمر فعال');
          syncSystemControls(sn, an, false);
          return;
        }
        if (rm === 'surah') {
          const startObj = list.find((a) => a.a === rs);
          if (startObj) {
            transitioningRef.current = true;
            void playSyncedAyah(sn, startObj, true, list);
            return;
          }
        }
        transitioningRef.current = false;
        setIsPlaying(false);
        setIsRecitingSession(false);
        syncSystemControls(sn, an, false);
        onNotify('منتخب آیات مکمل ہو گئیں');
        return;
      }

      // Full surah ayah-by-ayah synced playback
      const idx = list.findIndex((a) => a.a === an);
      if (idx >= 0 && idx < list.length - 1) {
        transitioningRef.current = true;
        void playSyncedAyah(sn, list[idx + 1], true, list);
        return;
      }

      // Finished last ayah of Surah
      if (sl === 0) {
        transitioningRef.current = false;
        setSleepSecondsLeft(null);
        setIsPlaying(false);
        setIsRecitingSession(false);
        onNotify('سورۃ مکمل — سلیپ ٹائمر فعال');
        syncSystemControls(sn, an, false);
        return;
      }
      if (rm === 'surah') {
        if (list[0]) {
          transitioningRef.current = true;
          void playSyncedAyah(sn, list[0], true, list);
          return;
        }
      }
      if (sn < 114) {
        transitioningRef.current = true;
        void selectSurah(sn + 1, true, 1);
      } else {
        transitioningRef.current = false;
        setIsPlaying(false);
        setIsRecitingSession(false);
        syncSystemControls(sn, an, false);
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
      clearPreloads();
      revokeBlob();
      stopNativeAudioNotification();
      if (sleepTimerRef.current) window.clearInterval(sleepTimerRef.current);
    };
  }, [clearPreloads, ensureAudio, onNotify, playSyncedAyah, selectSurah, syncSystemControls]);

  // Browser MediaSession actions
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', () => void togglePlayPause());
      navigator.mediaSession.setActionHandler('pause', () => pause());
      navigator.mediaSession.setActionHandler('nexttrack', () => nextAyah());
      navigator.mediaSession.setActionHandler('previoustrack', () => prevAyah());
    } catch {
      // ignore
    }
  }, [nextAyah, pause, prevAyah, togglePlayPause]);

  return {
    surahNumber,
    ayahNumber,
    activeAyah,
    surahAyahs,
    playScope,
    rangeStart,
    rangeEnd,
    isPlaying,
    isRecitingSession,
    isLoading,
    isCachedSource,
    hasStarted,
    currentTime,
    duration,
    repeatMode,
    sleepSecondsLeft,
    error,
    selectSurah,
    playSurah,
    playAyah,
    playRange,
    setPlayScope,
    setRangeBounds,
    setSingleAyahNumber,
    togglePlayPause,
    pause,
    stopAll,
    seek,
    nextSurah,
    prevSurah,
    nextAyah,
    prevAyah,
    cycleRepeat,
    setSleepTimer,
    stopAyahMode,
  };
}
