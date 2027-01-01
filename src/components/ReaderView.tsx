import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  CornerDownLeft,
  Download,
  Heart,
  Loader2,
  Maximize2,
  Minimize2,
  NotebookPen,
  Pause,
  Play,
  Repeat1,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { toUrduDigits } from '../lib/constants';
import { toLatinDigits } from '../lib/search';
import { downloadSurahAudio, isSurahAudioCached, removeCachedSurahAudio } from '../lib/audioCache';
import { loadSurahData } from '../lib/dataLoader';
import { hapticTap, shareText } from '../lib/native';
import type { AudioPlayerState } from '../hooks/useAudioPlayer';
import type {
  AppSettings,
  Ayah,
  AyahNote,
  Bookmark as BookmarkItem,
  BookmarkColor,
  DisplayMode,
  SurahMeta,
} from '../types/quran';

interface ReaderViewProps {
  surahNumber: number;
  initialAyah?: number;
  surahs: SurahMeta[];
  settings: AppSettings;
  favorites: number[];
  bookmarks: BookmarkItem[];
  notes: Record<string, AyahNote>;
  audio: AudioPlayerState;
  onBack: () => void;
  onOpenSurah: (surahNum: number, ayahNum?: number) => void;
  onToggleFavorite: (surahNum: number) => void;
  onToggleBookmark: (surah: SurahMeta, ayah: Ayah, color?: BookmarkColor) => void;
  onSaveNote: (surahNum: number, ayahNum: number, text: string) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onLastReadChange: (surahNum: number, ayahNum: number, paraNum: number) => void;
  onOpenSettings: () => void;
  onNotify: (msg: string) => void;
}

const BOOKMARK_COLORS: Array<{ id: BookmarkColor; hex: string; label: string }> = [
  { id: 'cyan', hex: '#38bdf8', label: 'آسمانی' },
  { id: 'gold', hex: '#fbbf24', label: 'سنہری' },
  { id: 'emerald', hex: '#34d399', label: 'سبز' },
  { id: 'rose', hex: '#fb7185', label: 'گلابی' },
];

export const ReaderView: React.FC<ReaderViewProps> = ({
  surahNumber,
  initialAyah,
  surahs,
  settings,
  favorites,
  bookmarks,
  notes,
  audio,
  onBack,
  onOpenSurah,
  onToggleFavorite,
  onToggleBookmark,
  onSaveNote,
  onUpdateSettings,
  onLastReadChange,
  onOpenSettings,
  onNotify,
}) => {
  const [ayahs, setAyahs] = useState<Ayah[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scrollPct, setScrollPct] = useState(0);
  const [highlightAyah, setHighlightAyah] = useState<number | null>(initialAyah ?? null);
  const [jumpOpen, setJumpOpen] = useState(false);
  const [jumpVal, setJumpVal] = useState(String(initialAyah ?? 1));
  const [editingNote, setEditingNote] = useState<{ ayah: number; text: string } | null>(null);
  const [contextAyah, setContextAyah] = useState<Ayah | null>(null);
  const [zenMode, setZenMode] = useState(false);
  const [isCached, setIsCached] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const ayahRefs = useRef<Record<number, HTMLElement | null>>({});
  const longPressTimerRef = useRef<number | null>(null);
  const touchMovedRef = useRef(false);

  const surah = useMemo(() => surahs.find((s) => s.n === surahNumber), [surahs, surahNumber]);
  const isFav = favorites.includes(surahNumber);

  const bookmarkMap = useMemo(() => {
    const m = new Map<string, BookmarkItem>();
    bookmarks.forEach((b) => m.set(b.key, b));
    return m;
  }, [bookmarks]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    ayahRefs.current = {};

    loadSurahData(surahNumber)
      .then((data) => {
        if (!active) return;
        setAyahs(data.ayahs);
        setLoading(false);
        const startAyah = initialAyah ?? 1;
        setJumpVal(String(startAyah));
        if (data.ayahs[0]) {
          const target = data.ayahs.find((a) => a.a === startAyah) ?? data.ayahs[0];
          onLastReadChange(surahNumber, target.a, target.p);
        }
        if (initialAyah) {
          setHighlightAyah(initialAyah);
          window.setTimeout(() => {
            scrollToAyah(initialAyah);
          }, 180);
          window.setTimeout(() => setHighlightAyah(null), 3200);
        } else {
          scrollRef.current?.scrollTo({ top: 0 });
        }
      })
      .catch(() => {
        if (!active) return;
        setError('سورۃ لوڈ نہ ہو سکی');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [surahNumber, initialAyah, onLastReadChange]);

  // Auto-save visible ayah as Last Read via IntersectionObserver
  useEffect(() => {
    if (loading || ayahs.length === 0 || settings.displayMode === 'mushaf') return;
    const root = scrollRef.current;
    if (!root || !('IntersectionObserver' in window)) return;

    let lastSaved = -1;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting);
        if (!visible) return;
        const ayahNum = Number((visible.target as HTMLElement).dataset.ayah);
        if (ayahNum && ayahNum !== lastSaved) {
          lastSaved = ayahNum;
          const found = ayahs.find((x) => x.a === ayahNum);
          if (found) onLastReadChange(surahNumber, found.a, found.p);
        }
      },
      { root, rootMargin: '-15% 0px -65% 0px', threshold: 0.1 },
    );

    Object.values(ayahRefs.current).forEach((el) => {
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [ayahs, loading, onLastReadChange, settings.displayMode, surahNumber]);

  useEffect(() => {
    let active = true;
    isSurahAudioCached(settings.qariId, surahNumber).then((yes) => {
      if (active) setIsCached(yes);
    });
    return () => {
      active = false;
    };
  }, [settings.qariId, surahNumber]);

  useEffect(() => {
    if (
      settings.autoScrollAudio &&
      audio.isPlaying &&
      audio.surahNumber === surahNumber &&
      audio.ayahNumber
    ) {
      scrollToAyah(audio.ayahNumber);
    }
  }, [audio.ayahNumber, audio.isPlaying, audio.surahNumber, settings.autoScrollAudio, surahNumber]);

  useEffect(() => {
    if (!settings.keepScreenOn || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock
      .request('screen')
      .then((sentinel) => {
        lock = sentinel;
      })
      .catch(() => {});
    return () => {
      lock?.release().catch(() => {});
    };
  }, [settings.keepScreenOn]);

  // Scroll progress (rAF-throttled for buttery 120fps)
  const scrollRafRef = useRef<number | null>(null);
  const didLongPressRef = useRef(false);

  const handleScroll = () => {
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const el = scrollRef.current;
      if (!el) return;
      const max = el.scrollHeight - el.clientHeight;
      setScrollPct(max > 0 ? Math.min(100, (el.scrollTop / max) * 100) : 0);
    });
  };

  /**
   * Off-screen ayah cards only have an estimated height, so a long smooth scroll stops at the
   * wrong ayah. Nearby targets glide; far ones jump and are re-aligned until the position settles.
   */
  function scrollToAyah(num: number) {
    const align = (behavior: ScrollBehavior): number | null => {
      const el = ayahRefs.current[num];
      const box = scrollRef.current;
      if (!el || !box) return null;
      const before = el.getBoundingClientRect();
      const tall = before.height > box.clientHeight;
      el.scrollIntoView({ behavior, block: tall ? 'start' : 'center' });
      return Math.abs(el.getBoundingClientRect().top - before.top);
    };

    const box = scrollRef.current;
    const el = ayahRefs.current[num];
    if (!box || !el) return;
    const distance = Math.abs(el.getBoundingClientRect().top - box.getBoundingClientRect().top);
    if (distance < box.clientHeight * 1.5) {
      align('smooth');
      return;
    }

    let steady = 0;
    let frames = 0;
    const settle = () => {
      const moved = align('auto');
      if (moved === null) return;
      steady = moved < 1 ? steady + 1 : 0;
      frames += 1;
      if (steady < 3 && frames < 30) window.requestAnimationFrame(settle);
    };
    settle();
  }

  const toggleJump = () => {
    void hapticTap('light');
    setJumpVal('');
    setJumpOpen((v) => !v);
  };

  const handleJump = (e: React.FormEvent) => {
    e.preventDefault();
    const typed = Number(toLatinDigits(jumpVal).replace(/\D/g, ''));
    if (!typed) return;
    const num = Math.min(surah?.ac ?? ayahs.length, typed);
    setJumpOpen(false);
    setHighlightAyah(num);
    scrollToAyah(num);
    const target = ayahs.find((a) => a.a === num);
    if (target) onLastReadChange(surahNumber, target.a, target.p);
    window.setTimeout(() => setHighlightAyah(null), 2600);
  };

  // Long press handlers
  const startLongPress = (a: Ayah) => {
    touchMovedRef.current = false;
    didLongPressRef.current = false;
    if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      if (!touchMovedRef.current) {
        didLongPressRef.current = true;
        void hapticTap('medium');
        setContextAyah(a);
      }
    }, 430);
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const copyPayload = async (a: Ayah, mode: 'both' | 'ar' | 'ur') => {
    if (!surah) return;
    let text = '';
    if (mode === 'both') {
      text = `${a.ar} ﴿${toUrduDigits(a.a)}﴾\n\n${a.ur}\n\n— مقصود القرآن (${surah.ur}، آیت ${toUrduDigits(a.a)})`;
    } else if (mode === 'ar') {
      text = `${a.ar} ﴿${toUrduDigits(a.a)}﴾`;
    } else {
      text = `${a.ur}\n— مقصود القرآن (${surah.ur}، آیت ${toUrduDigits(a.a)})`;
    }
    try {
      await navigator.clipboard.writeText(text);
      onNotify(mode === 'ar' ? 'عربی متن کاپی ہو گیا' : mode === 'ur' ? 'اردو ترجمہ کاپی ہو گیا' : 'مکمل آیت کاپی ہو گئی');
    } catch {
      onNotify('کاپی نہیں ہو سکا');
    }
  };

  const handleShare = async (a: Ayah) => {
    if (!surah) return;
    void hapticTap('light');
    const payload = `${a.ar} ﴿${toUrduDigits(a.a)}﴾\n\n${a.ur}\n\n— مقصود القرآن\n${surah.ur}، آیت ${toUrduDigits(a.a)}، پارہ ${toUrduDigits(a.p)}`;
    const ok = await shareText(surah.ur, payload);
    if (ok) onNotify('شیئر کے لیے تیار');
  };

  const adjustFontSize = (delta: number) => {
    const nextAr = Math.max(16, Math.min(48, settings.arabicFontSize + delta));
    const nextUr = Math.max(12, Math.min(34, settings.urduFontSize + delta));
    onUpdateSettings({ arabicFontSize: nextAr, urduFontSize: nextUr });
  };

  const handleToggleOfflineCache = async () => {
    void hapticTap('light');
    if (isCached) {
      await removeCachedSurahAudio(settings.qariId, surahNumber);
      setIsCached(false);
      onNotify('آف لائن آڈیو ہٹا دی گئی');
      return;
    }
    setDownloading(true);
    try {
      await downloadSurahAudio(settings.qariId, surahNumber);
      setIsCached(true);
      onNotify('سورۃ کی تلاوت آف لائن محفوظ ہو گئی');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ڈاؤن لوڈ ناکام');
    } finally {
      setDownloading(false);
    }
  };

  const isPlayingThisSurah = audio.surahNumber === surahNumber && audio.isPlaying;
  const modes: Array<{ id: DisplayMode; label: string }> = [
    { id: 'both', label: 'مکمل' },
    { id: 'arabic', label: 'عربی' },
    { id: 'urdu', label: 'ترجمہ' },
    { id: 'mushaf', label: 'مصحف' },
  ];

  return (
    <div className={`reader-screen ${zenMode ? 'zen-active' : ''}`}>
      <div className="reader-progress-track" aria-hidden="true">
        <div className="reader-progress-fill" style={{ width: `${scrollPct}%` }} />
      </div>

      {/* Header (collapses cleanly in Zen Mode) */}
      {!zenMode && (
        <>
          <header className="reader-header glass-panel-flat">
            <button type="button" className="reader-icon-btn sharp-box" onClick={onBack} aria-label="واپس">
              <ArrowRight size={19} />
            </button>

            <button
              type="button"
              className="reader-title-block"
              onClick={toggleJump}
            >
              <span className="reader-title-ar ar-text">{surah?.ar ?? `سورة ${surahNumber}`}</span>
              <span className="reader-title-meta ur-text">
                {surah?.ur} • {toUrduDigits(surah?.ac ?? ayahs.length)} آیات • پارہ{' '}
                {surah ? toUrduDigits(surah.paras[0]) : ''}
              </span>
            </button>

            <div className="reader-header-actions">
              <button
                type="button"
                className={`reader-icon-btn sharp-box ${isFav ? 'fav-active' : ''}`}
                onClick={() => {
                  void hapticTap('medium');
                  onToggleFavorite(surahNumber);
                }}
                aria-label="پسندیدہ"
              >
                <Heart size={16} fill={isFav ? 'currentColor' : 'none'} />
              </button>

              <button
                type="button"
                className={`reader-icon-btn sharp-box ${isCached ? 'cached-active' : ''}`}
                onClick={() => void handleToggleOfflineCache()}
                aria-label="آف لائن"
              >
                {downloading ? (
                  <Loader2 size={15} className="spin" />
                ) : isCached ? (
                  <Check size={15} />
                ) : (
                  <Download size={15} />
                )}
              </button>

              <button
                type="button"
                className="reader-icon-btn sharp-box"
                onClick={() => setZenMode(true)}
                aria-label="فوکس موڈ"
                title="فل اسکرین مطالعہ"
              >
                <Maximize2 size={15} />
              </button>

              <button
                type="button"
                className="reader-icon-btn sharp-box"
                onClick={onOpenSettings}
                aria-label="ترتیبات"
              >
                <SlidersHorizontal size={15} />
              </button>
            </div>
          </header>

          {/* Compact Mode Switcher + Inline A-/A+ Font Adjuster + Play */}
          <div className="reader-subbar">
            <div className="mode-chips">
              {modes.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`mode-chip sharp-box ur-text ${settings.displayMode === m.id ? 'mode-chip-active' : ''}`}
                  onClick={() => onUpdateSettings({ displayMode: m.id })}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="reader-sub-right">
              <div className="font-step-group" dir="ltr">
                <button
                  type="button"
                  className="font-step-btn sharp-box"
                  onClick={() => adjustFontSize(-2)}
                  aria-label="Smaller text"
                >
                  A-
                </button>
                <button
                  type="button"
                  className="font-step-btn sharp-box"
                  onClick={() => adjustFontSize(2)}
                  aria-label="Larger text"
                >
                  A+
                </button>
                <button
                  type="button"
                  className={`font-step-btn jump-open-btn sharp-box ${jumpOpen ? 'pill-active' : ''}`}
                  onClick={toggleJump}
                  aria-label="آیت پر جائیں"
                  aria-expanded={jumpOpen}
                  dir="rtl"
                >
                  <CornerDownLeft size={11} /> آیت پر جائیں
                </button>
              </div>

              <button
                type="button"
                className={`reader-play-pill sharp-box ur-text ${isPlayingThisSurah ? 'pill-active' : ''}`}
                onClick={() => {
                  void hapticTap('light');
                  if (audio.surahNumber === surahNumber && audio.isPlaying) {
                    audio.pause();
                  } else {
                    void audio.playSurah(surahNumber, true);
                  }
                }}
              >
                {isPlayingThisSurah ? <Pause size={12} fill="currentColor" /> : <Play size={12} fill="currentColor" />}
                <span>{isPlayingThisSurah ? 'روکیں' : 'تلاوت'}</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* Floating Exit Zen button */}
      {zenMode && (
        <button
          type="button"
          className="zen-exit-btn glass-popover sharp-box"
          onClick={() => setZenMode(false)}
          aria-label="فوکس موڈ بند کریں"
        >
          <Minimize2 size={16} />
        </button>
      )}

      {/* Jump to Ayah Popover */}
      {jumpOpen && !zenMode && (
        <form className="jump-bar glass-popover sharp-box" onSubmit={handleJump}>
          <span className="ur-text">آیت نمبر (۱ تا {toUrduDigits(surah?.ac ?? ayahs.length)}):</span>
          <input
            type="text"
            inputMode="numeric"
            enterKeyHint="go"
            autoComplete="off"
            maxLength={3}
            aria-label="آیت نمبر"
            value={jumpVal}
            onChange={(e) => setJumpVal(e.target.value)}
            className="jump-input sharp-box"
            autoFocus
          />
          <button type="submit" className="jump-submit sharp-box ur-text">
            جائیں
          </button>
          <button type="button" className="reader-icon-btn sharp-box" onClick={() => setJumpOpen(false)}>
            <X size={15} />
          </button>
        </form>
      )}

      {/* Main Scrollable Reader */}
      <main className="reader-scroll" ref={scrollRef} onScroll={handleScroll}>
        {loading && (
          <div className="reader-center-msg">
            <Loader2 size={26} className="spin" />
            <span className="ur-text">آیات لوڈ ہو رہی ہیں۔۔۔</span>
          </div>
        )}

        {error && <div className="reader-center-msg error-text ur-text">{error}</div>}

        {!loading && !error && surah && (
          <>
            {/* Sharp-Cornered Surah Header Banner */}
            <div className="surah-banner glass-panel-soft sharp-box">
              <div className="surah-banner-meta">
                <span>منزل {toUrduDigits(surah.mz)}</span>
                <span>•</span>
                <span>{toUrduDigits(surah.rk)} رکوع</span>
                <span>•</span>
                <span>{toUrduDigits(surah.ac)} آیات</span>
                {surah.sajdahs.length > 0 && (
                  <>
                    <span>•</span>
                    <span className="sajdah-inline">سجدہ ({toUrduDigits(surah.sajdahs.length)})</span>
                  </>
                )}
              </div>
              <div className="surah-banner-title ar-text">{surah.ar}</div>
              <div className="surah-banner-sub ur-text">
                {surah.ur} — {surah.roman}
              </div>

              {surah.ta && (
                <div className="bismillah-box">
                  <div
                    className="bismillah-ar ar-text"
                    style={{ fontSize: `${Math.max(20, settings.arabicFontSize + 2)}px` }}
                  >
                    {surah.ta}
                  </div>
                  {settings.showBismillahUrdu && surah.tu && (
                    <div className="bismillah-ur ur-text">{surah.tu}</div>
                  )}
                </div>
              )}

              {surah.n === 9 && (
                <div className="bismillah-note ur-text">(سورۃ التوبہ کے آغاز میں بسم اللہ نہیں ہے)</div>
              )}
              <div className="longpress-tip ur-text">کسی بھی آیت پر دیر تک دبائیں — اضافی آپشنز</div>
            </div>

            {settings.displayMode === 'mushaf' ? (
              <div className="mushaf-sheet glass-panel-soft sharp-box">
                <p
                  className="mushaf-flow ar-text"
                  style={{ fontSize: `${settings.arabicFontSize}px`, lineHeight: settings.lineHeightScale + 0.35 }}
                  dir="rtl"
                >
                  {ayahs.map((a) => {
                    const isActiveAudio =
                      audio.isPlaying && audio.surahNumber === surahNumber && audio.ayahNumber === a.a;
                    return (
                      <span
                        key={a.a}
                        ref={(el) => {
                          ayahRefs.current[a.a] = el;
                        }}
                        className={`mushaf-ayah ${isActiveAudio ? 'mushaf-active' : ''} ${highlightAyah === a.a ? 'mushaf-highlight' : ''}`}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          void hapticTap('medium');
                          setContextAyah(a);
                        }}
                        onTouchStart={() => startLongPress(a)}
                        onTouchMove={() => {
                          touchMovedRef.current = true;
                          cancelLongPress();
                        }}
                        onTouchEnd={cancelLongPress}
                        onTouchCancel={cancelLongPress}
                      >
                        {a.ar}
                        <span className="ayah-medallion-inline">{toUrduDigits(a.a)}</span>{' '}
                      </span>
                    );
                  })}
                </p>
              </div>
            ) : (
              <div className="ayahs-list">
                {ayahs.map((a, idx) => {
                  const prev = idx > 0 ? ayahs[idx - 1] : null;
                  const newPara = !prev || prev.p !== a.p;
                  const newRuku = idx > 0 && prev && prev.r !== a.r;
                  const key = `${surahNumber}:${a.a}`;
                  const bm = bookmarkMap.get(key);
                  const note = notes[key];
                  const isActiveAudio =
                    audio.surahNumber === surahNumber && audio.ayahNumber === a.a && audio.hasStarted;

                  return (
                    <React.Fragment key={a.a}>
                      {settings.showMarkers && newPara && (
                        <div className="marker-ribbon marker-para">
                          <span className="sharp-box ur-text">پارہ {toUrduDigits(a.p)}</span>
                        </div>
                      )}

                      {settings.showMarkers && newRuku && (
                        <div className="marker-ribbon marker-ruku">
                          <span className="sharp-box ur-text">
                            رکوع {toUrduDigits(a.sr)} (پارہ رکوع {toUrduDigits(a.jr ?? 1)})
                          </span>
                        </div>
                      )}

                      <article
                        data-ayah={a.a}
                        ref={(el) => {
                          ayahRefs.current[a.a] = el;
                        }}
                        className={`ayah-card glass-panel-soft sharp-box ${isActiveAudio ? 'ayah-card-playing' : ''} ${highlightAyah === a.a ? 'ayah-card-highlight' : ''} ${a.sj === 1 ? 'ayah-card-sajdah' : ''}`}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          void hapticTap('medium');
                          setContextAyah(a);
                        }}
                        onTouchStart={() => startLongPress(a)}
                        onTouchMove={() => {
                          touchMovedRef.current = true;
                          cancelLongPress();
                        }}
                        onTouchEnd={cancelLongPress}
                        onTouchCancel={cancelLongPress}
                      >
                        {/* Compact Metadata Bar */}
                        <div className="ayah-top-meta">
                          <div className="ayah-badges">
                            <span className="ayah-num-badge sharp-box">
                              {toUrduDigits(surahNumber)}:{toUrduDigits(a.a)}
                            </span>
                            {a.sj === 1 && (
                              <span className="sajdah-badge sharp-box ur-text">
                                <Sparkles size={10} />
                                سجدہ واجب ({toUrduDigits(a.sjn ?? '')})
                              </span>
                            )}
                            {bm && (
                              <span
                                className="bm-dot"
                                style={{
                                  backgroundColor:
                                    BOOKMARK_COLORS.find((c) => c.id === bm.color)?.hex ?? '#38bdf8',
                                }}
                              />
                            )}
                          </div>

                          <div className="ayah-actions">
                            <button
                              type="button"
                              className={`ayah-act-btn sharp-box ${isActiveAudio && audio.isPlaying ? 'act-active' : ''}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                void hapticTap('light');
                                onLastReadChange(surahNumber, a.a, a.p);
                                if (isActiveAudio && audio.isPlaying) {
                                  audio.pause();
                                } else {
                                  void audio.playAyah(surahNumber, a, ayahs);
                                }
                              }}
                              title="تلاوت"
                            >
                              {isActiveAudio && audio.isPlaying ? <Pause size={12} /> : <Volume2 size={12} />}
                            </button>
                            <button
                              type="button"
                              className={`ayah-act-btn sharp-box ${bm ? 'act-bm-active' : ''}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                void hapticTap('light');
                                onToggleBookmark(surah, a);
                              }}
                              title="بک مارک"
                            >
                              <Bookmark size={12} fill={bm ? 'currentColor' : 'none'} />
                            </button>
                            <button
                              type="button"
                              className="ayah-act-btn sharp-box"
                              onClick={(e) => {
                                e.stopPropagation();
                                void hapticTap('light');
                                setContextAyah(a);
                              }}
                              title="مزید آپشنز"
                            >
                              •••
                            </button>
                          </div>
                        </div>

                        {/* Arabic Text (Hashmi Qalmi Arabic) */}
                        {(settings.displayMode === 'both' || settings.displayMode === 'arabic') && (
                          <p
                            className="ayah-arabic ar-text"
                            dir="rtl"
                            style={{
                              fontSize: `${settings.arabicFontSize}px`,
                              lineHeight: settings.lineHeightScale + 0.15,
                            }}
                          >
                            {a.ar} <span className="ayah-medallion">{toUrduDigits(a.a)}</span>
                          </p>
                        )}

                        {/* Urdu Translation (Hashmi Nastaleeq) */}
                        {(settings.displayMode === 'both' || settings.displayMode === 'urdu') && (
                          <p
                            className="ayah-urdu ur-text"
                            dir="rtl"
                            style={{
                              fontSize: `${settings.urduFontSize}px`,
                              lineHeight: settings.lineHeightScale,
                            }}
                          >
                            {a.ur}
                          </p>
                        )}

                        {note && (
                          <button
                            type="button"
                            className="saved-note-chip sharp-box ur-text"
                            onClick={() => setEditingNote({ ayah: a.a, text: note.text })}
                          >
                            <NotebookPen size={11} />
                            <span>{note.text}</span>
                          </button>
                        )}
                      </article>
                    </React.Fragment>
                  );
                })}
              </div>
            )}

            <footer className="reader-footer-nav">
              <button
                type="button"
                className="nav-surah-btn glass-panel-soft sharp-box ur-text"
                disabled={surahNumber <= 1}
                onClick={() => onOpenSurah(surahNumber - 1)}
              >
                <ChevronRight size={15} />
                <span>{surahNumber > 1 ? surahs[surahNumber - 2]?.ur ?? 'پچھلی سورۃ' : 'آغاز'}</span>
              </button>
              <button
                type="button"
                className="nav-surah-btn glass-panel-soft sharp-box ur-text"
                disabled={surahNumber >= 114}
                onClick={() => onOpenSurah(surahNumber + 1)}
              >
                <span>{surahNumber < 114 ? surahs[surahNumber]?.ur ?? 'اگلی سورۃ' : 'اختتام'}</span>
                <ChevronLeft size={15} />
              </button>
            </footer>
          </>
        )}
      </main>

      {/* Long-Tap Ayah Context Menu Action Sheet */}
      {contextAyah && surah && (
        <div className="modal-backdrop" onClick={() => setContextAyah(null)}>
          <div className="modal-sheet glass-popover sharp-box context-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="ur-text" style={{ margin: 0, fontSize: 17 }}>
                {surah.ur} — آیت {toUrduDigits(contextAyah.a)}
              </h3>
              <button type="button" className="reader-icon-btn sharp-box" onClick={() => setContextAyah(null)}>
                <X size={16} />
              </button>
            </div>

            <div className="ctx-preview ar-text">{contextAyah.ar}</div>
            <div className="ctx-translation-box sharp-box">
              <span className="ctx-tr-label ur-text">اردو ترجمہ</span>
              <div className="ctx-tr-text ur-text">{contextAyah.ur}</div>
            </div>

            {/* Bookmark color strip */}
            <div className="ctx-color-strip">
              <span className="ur-text">بک مارک رنگ:</span>
              <div className="ctx-colors">
                {BOOKMARK_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="bm-color-btn"
                    style={{ backgroundColor: c.hex }}
                    title={c.label}
                    onClick={() => {
                      const existing = bookmarkMap.get(`${surah.n}:${contextAyah.a}`);
                      if (existing) onToggleBookmark(surah, contextAyah, c.id);
                      onToggleBookmark(surah, contextAyah, c.id);
                      setContextAyah(null);
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="ctx-grid">
              <button
                type="button"
                className="ctx-btn sharp-box ur-text"
                onClick={() => {
                  audio.setPlayScope('surah');
                  void audio.playAyah(surah.n, contextAyah, ayahs);
                  setContextAyah(null);
                  onNotify(`آیت ${toUrduDigits(contextAyah.a)} سے تلاوت شروع`);
                }}
              >
                <Volume2 size={15} /> یہاں سے تلاوت
              </button>

              <button
                type="button"
                className="ctx-btn sharp-box ur-text"
                onClick={() => {
                  audio.setPlayScope('ayah');
                  audio.setSingleAyahNumber(contextAyah.a);
                  void audio.playAyah(surah.n, contextAyah, ayahs);
                  setContextAyah(null);
                  onNotify(`صرف آیت ${toUrduDigits(contextAyah.a)} چلائی گئی`);
                }}
              >
                <Repeat1 size={15} /> صرف یہی آیت
              </button>

              <button
                type="button"
                className="ctx-btn sharp-box ur-text"
                onClick={() => {
                  const end = Math.min(ayahs.length, contextAyah.a + 4);
                  void audio.playRange(surah.n, contextAyah.a, end);
                  setContextAyah(null);
                  onNotify(`آیت ${toUrduDigits(contextAyah.a)} تا ${toUrduDigits(end)} شروع`);
                }}
              >
                <Play size={15} /> ۵ آیات کی حد سنیں
              </button>

              <button
                type="button"
                className="ctx-btn sharp-box ur-text"
                onClick={() => {
                  const existing = notes[`${surah.n}:${contextAyah.a}`];
                  setEditingNote({ ayah: contextAyah.a, text: existing?.text ?? '' });
                  setContextAyah(null);
                }}
              >
                <NotebookPen size={15} /> نوٹ / تدبر
              </button>

              <button
                type="button"
                className="ctx-btn sharp-box ur-text"
                onClick={() => {
                  void copyPayload(contextAyah, 'both');
                  setContextAyah(null);
                }}
              >
                <Copy size={15} /> مکمل کاپی
              </button>

              <button
                type="button"
                className="ctx-btn sharp-box ur-text"
                onClick={() => {
                  void copyPayload(contextAyah, 'ar');
                  setContextAyah(null);
                }}
              >
                <Copy size={15} /> صرف عربی کاپی
              </button>

              <button
                type="button"
                className="ctx-btn sharp-box ur-text"
                onClick={() => {
                  void copyPayload(contextAyah, 'ur');
                  setContextAyah(null);
                }}
              >
                <Copy size={15} /> صرف اردو کاپی
              </button>

              <button
                type="button"
                className="ctx-btn sharp-box ur-text"
                onClick={() => {
                  void handleShare(contextAyah);
                  setContextAyah(null);
                }}
              >
                <Share2 size={15} /> شیئر کریں
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Note Editor Sheet */}
      {editingNote && (
        <div className="modal-backdrop" onClick={() => setEditingNote(null)}>
          <div className="modal-sheet glass-popover sharp-box note-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="ur-text" style={{ margin: 0 }}>
                ذاتی نوٹ / تدبر — آیت {toUrduDigits(editingNote.ayah)}
              </h3>
              <button type="button" className="reader-icon-btn sharp-box" onClick={() => setEditingNote(null)}>
                <X size={16} />
              </button>
            </div>
            <textarea
              className="note-textarea sharp-box ur-text"
              rows={5}
              placeholder="اس آیت کے متعلق اپنا ذاتی نوٹ یا نکتہ لکھیں۔۔۔"
              value={editingNote.text}
              onChange={(e) => setEditingNote({ ...editingNote, text: e.target.value })}
              autoFocus
            />
            <div className="note-actions">
              {notes[`${surahNumber}:${editingNote.ayah}`] && (
                <button
                  type="button"
                  className="btn-danger sharp-box ur-text"
                  onClick={() => {
                    onSaveNote(surahNumber, editingNote.ayah, '');
                    setEditingNote(null);
                  }}
                >
                  حذف کریں
                </button>
              )}
              <button
                type="button"
                className="btn-primary sharp-box ur-text"
                onClick={() => {
                  onSaveNote(surahNumber, editingNote.ayah, editingNote.text);
                  setEditingNote(null);
                }}
              >
                محفوظ کریں
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
