import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Heart,
  Loader2,
  NotebookPen,
  Pause,
  Play,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { formatTime, toUrduDigits } from '../lib/constants';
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
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [editingNote, setEditingNote] = useState<{ ayah: number; text: string } | null>(null);
  const [colorPickerAyah, setColorPickerAyah] = useState<number | null>(null);
  const [isCached, setIsCached] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const ayahRefs = useRef<Record<number, HTMLElement | null>>({});

  const surah = useMemo(() => surahs.find((s) => s.n === surahNumber), [surahs, surahNumber]);
  const isFav = favorites.includes(surahNumber);

  const bookmarkMap = useMemo(() => {
    const m = new Map<string, BookmarkItem>();
    bookmarks.forEach((b) => m.set(b.key, b));
    return m;
  }, [bookmarks]);

  // Load Surah JSON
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
            ayahRefs.current[initialAyah]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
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

  // Check offline audio cache status for active Qari
  useEffect(() => {
    let active = true;
    isSurahAudioCached(settings.qariId, surahNumber).then((yes) => {
      if (active) setIsCached(yes);
    });
    return () => {
      active = false;
    };
  }, [settings.qariId, surahNumber]);

  // Auto-scroll active ayah while in Ayah-by-Ayah audio mode
  useEffect(() => {
    if (
      settings.autoScrollAudio &&
      audio.mode === 'ayah' &&
      audio.surahNumber === surahNumber &&
      audio.ayahNumber
    ) {
      ayahRefs.current[audio.ayahNumber]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const current = ayahs.find((a) => a.a === audio.ayahNumber);
      if (current) onLastReadChange(surahNumber, current.a, current.p);
    }
  }, [audio.ayahNumber, audio.mode, audio.surahNumber, ayahs, onLastReadChange, settings.autoScrollAudio, surahNumber]);

  // Wake Lock while reading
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

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    setScrollPct(max > 0 ? Math.min(100, (el.scrollTop / max) * 100) : 0);
  };

  const handleJump = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.max(1, Math.min(surah?.ac ?? ayahs.length, Number(jumpVal) || 1));
    setJumpOpen(false);
    setHighlightAyah(num);
    ayahRefs.current[num]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const target = ayahs.find((a) => a.a === num);
    if (target) onLastReadChange(surahNumber, target.a, target.p);
    window.setTimeout(() => setHighlightAyah(null), 2600);
  };

  const handleCopy = async (a: Ayah) => {
    if (!surah) return;
    const payload = `${a.ar} ﴿${toUrduDigits(a.a)}﴾\n\n${a.ur}\n\n— مقصود القرآن (${surah.ur}، آیت ${toUrduDigits(a.a)})`;
    try {
      await navigator.clipboard.writeText(payload);
      const k = `${surah.n}:${a.a}`;
      setCopiedKey(k);
      onNotify('آیت کاپی ہو گئی');
      window.setTimeout(() => setCopiedKey((prev) => (prev === k ? null : prev)), 1800);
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
    <div className="reader-screen">
      {/* Thin glowing scroll progress bar */}
      <div className="reader-progress-track" aria-hidden="true">
        <div className="reader-progress-fill" style={{ width: `${scrollPct}%` }} />
      </div>

      {/* Sticky Glass Header */}
      <header className="reader-header glass-panel-flat">
        <button type="button" className="reader-icon-btn" onClick={onBack} aria-label="واپس">
          <ArrowRight size={20} />
        </button>

        <button
          type="button"
          className="reader-title-block"
          onClick={() => setJumpOpen((v) => !v)}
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
            className={`reader-icon-btn ${isFav ? 'fav-active' : ''}`}
            onClick={() => {
              void hapticTap('medium');
              onToggleFavorite(surahNumber);
            }}
            aria-label="پسندیدہ"
          >
            <Heart size={18} fill={isFav ? 'currentColor' : 'none'} />
          </button>

          <button
            type="button"
            className={`reader-icon-btn ${isCached ? 'cached-active' : ''}`}
            onClick={() => void handleToggleOfflineCache()}
            aria-label="آف لائن ڈاؤن لوڈ"
            title={isCached ? 'آف لائن محفوظ' : 'آف لائن کے لیے محفوظ کریں'}
          >
            {downloading ? (
              <Loader2 size={17} className="spin" />
            ) : isCached ? (
              <Check size={17} />
            ) : (
              <Download size={17} />
            )}
          </button>

          <button
            type="button"
            className="reader-icon-btn"
            onClick={onOpenSettings}
            aria-label="ترتیبات"
          >
            <SlidersHorizontal size={17} />
          </button>
        </div>
      </header>

      {/* Mode Switcher Bar + Play Full Surah */}
      <div className="reader-subbar">
        <div className="mode-chips">
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`mode-chip ur-text ${settings.displayMode === m.id ? 'mode-chip-active' : ''}`}
              onClick={() => onUpdateSettings({ displayMode: m.id })}
            >
              {m.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          className={`reader-play-pill ur-text ${isPlayingThisSurah ? 'pill-active' : ''}`}
          onClick={() => {
            void hapticTap('light');
            if (audio.surahNumber === surahNumber && audio.mode === 'surah') {
              void audio.togglePlayPause();
            } else {
              void audio.playSurah(surahNumber, true);
            }
          }}
        >
          {isPlayingThisSurah ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
          <span>{isPlayingThisSurah ? 'روکیں' : 'تلاوت سنیں'}</span>
        </button>
      </div>

      {/* Jump to Ayah Popover */}
      {jumpOpen && (
        <form className="jump-bar glass-popover" onSubmit={handleJump}>
          <span className="ur-text">آیت نمبر پر جائیں (۱ تا {toUrduDigits(surah?.ac ?? ayahs.length)}):</span>
          <input
            type="number"
            min={1}
            max={surah?.ac ?? ayahs.length}
            value={jumpVal}
            onChange={(e) => setJumpVal(e.target.value)}
            className="jump-input"
            autoFocus
          />
          <button type="submit" className="jump-submit ur-text">
            جائیں
          </button>
          <button type="button" className="reader-icon-btn" onClick={() => setJumpOpen(false)}>
            <X size={16} />
          </button>
        </form>
      )}

      {/* Main Scrollable Reader Content */}
      <main className="reader-scroll" ref={scrollRef} onScroll={handleScroll}>
        {loading && (
          <div className="reader-center-msg">
            <Loader2 size={28} className="spin" />
            <span className="ur-text">آیات لوڈ ہو رہی ہیں۔۔۔</span>
          </div>
        )}

        {error && (
          <div className="reader-center-msg error-text ur-text">{error}</div>
        )}

        {!loading && !error && surah && (
          <>
            {/* Ornamental Surah Header Banner */}
            <div className="surah-banner glass-panel-soft">
              <div className="surah-banner-meta">
                <span>منزل {toUrduDigits(surah.mz)}</span>
                <span>•</span>
                <span>{toUrduDigits(surah.rk)} رکوع</span>
                <span>•</span>
                <span>{toUrduDigits(surah.ac)} آیات</span>
                {surah.sajdahs.length > 0 && (
                  <>
                    <span>•</span>
                    <span className="sajdah-inline">سجدہ تلاوت ({toUrduDigits(surah.sajdahs.length)})</span>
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
                    style={{ fontSize: `${Math.max(24, settings.arabicFontSize)}px` }}
                  >
                    {surah.ta}
                  </div>
                  {settings.showBismillahUrdu && surah.tu && (
                    <div className="bismillah-ur ur-text">{surah.tu}</div>
                  )}
                </div>
              )}

              {surah.n === 9 && (
                <div className="bismillah-note ur-text">
                  (سورۃ التوبہ کے آغاز میں بسم اللہ نہیں ہے)
                </div>
              )}
            </div>

            {/* Continuous Mushaf Mode */}
            {settings.displayMode === 'mushaf' ? (
              <div className="mushaf-sheet glass-panel-soft">
                <p
                  className="mushaf-flow ar-text"
                  style={{ fontSize: `${settings.arabicFontSize}px` }}
                  dir="rtl"
                >
                  {ayahs.map((a) => {
                    const isActiveAudio =
                      audio.mode === 'ayah' &&
                      audio.surahNumber === surahNumber &&
                      audio.ayahNumber === a.a;
                    return (
                      <span
                        key={a.a}
                        ref={(el) => {
                          ayahRefs.current[a.a] = el;
                        }}
                        className={`mushaf-ayah ${isActiveAudio ? 'mushaf-active' : ''} ${highlightAyah === a.a ? 'mushaf-highlight' : ''}`}
                        onClick={() => {
                          onLastReadChange(surahNumber, a.a, a.p);
                          void audio.playAyah(surahNumber, a, ayahs);
                        }}
                      >
                        {a.ar}
                        <span className="ayah-medallion-inline">
                          {toUrduDigits(a.a)}
                        </span>{' '}
                      </span>
                    );
                  })}
                </p>
              </div>
            ) : (
              /* Standard Ayah Card Mode (Both / Arabic / Urdu) */
              <div className="ayahs-list">
                {ayahs.map((a, idx) => {
                  const prev = idx > 0 ? ayahs[idx - 1] : null;
                  const newPara = !prev || prev.p !== a.p;
                  const newRuku = idx > 0 && prev && prev.r !== a.r;
                  const key = `${surahNumber}:${a.a}`;
                  const bm = bookmarkMap.get(key);
                  const note = notes[key];
                  const isActiveAudio =
                    audio.mode === 'ayah' &&
                    audio.surahNumber === surahNumber &&
                    audio.ayahNumber === a.a;

                  return (
                    <React.Fragment key={a.a}>
                      {settings.showMarkers && newPara && (
                        <div className="marker-ribbon marker-para">
                          <span className="ur-text">پارہ {toUrduDigits(a.p)}</span>
                        </div>
                      )}

                      {settings.showMarkers && newRuku && (
                        <div className="marker-ribbon marker-ruku">
                          <span className="ur-text">
                            رکوع {toUrduDigits(a.sr)} (پارہ رکوع {toUrduDigits(a.jr ?? 1)})
                          </span>
                        </div>
                      )}

                      <article
                        ref={(el) => {
                          ayahRefs.current[a.a] = el;
                        }}
                        className={`ayah-card glass-panel-soft ${isActiveAudio ? 'ayah-card-playing' : ''} ${highlightAyah === a.a ? 'ayah-card-highlight' : ''} ${a.sj === 1 ? 'ayah-card-sajdah' : ''}`}
                      >
                        {/* Top metadata badges */}
                        <div className="ayah-top-meta">
                          <div className="ayah-badges">
                            <span className="ayah-num-badge">
                              {toUrduDigits(surahNumber)}:{toUrduDigits(a.a)}
                            </span>
                            {a.sj === 1 && (
                              <span className="sajdah-badge ur-text">
                                <Sparkles size={11} />
                                سجدہ تلاوت واجب ({toUrduDigits(a.sjn ?? '')})
                              </span>
                            )}
                            {bm && (
                              <span
                                className="bm-dot"
                                style={{
                                  backgroundColor:
                                    BOOKMARK_COLORS.find((c) => c.id === bm.color)?.hex ?? '#38bdf8',
                                }}
                                title="بک مارک شدہ"
                              />
                            )}
                          </div>

                          {/* Quick action strip */}
                          <div className="ayah-actions">
                            <button
                              type="button"
                              className={`ayah-act-btn ${isActiveAudio && audio.isPlaying ? 'act-active' : ''}`}
                              onClick={() => {
                                void hapticTap('light');
                                onLastReadChange(surahNumber, a.a, a.p);
                                if (isActiveAudio) {
                                  void audio.togglePlayPause();
                                } else {
                                  void audio.playAyah(surahNumber, a, ayahs);
                                }
                              }}
                              title="اس آیت کی تلاوت سنیں"
                            >
                              {isActiveAudio && audio.isPlaying ? <Pause size={14} /> : <Volume2 size={14} />}
                            </button>

                            <button
                              type="button"
                              className={`ayah-act-btn ${bm ? 'act-bm-active' : ''}`}
                              onClick={() => {
                                void hapticTap('light');
                                if (bm) {
                                  onToggleBookmark(surah, a);
                                } else {
                                  setColorPickerAyah((prevA) => (prevA === a.a ? null : a.a));
                                }
                              }}
                              title="بک مارک"
                            >
                              <Bookmark size={14} fill={bm ? 'currentColor' : 'none'} />
                            </button>

                            <button
                              type="button"
                              className={`ayah-act-btn ${note ? 'act-note-active' : ''}`}
                              onClick={() => {
                                void hapticTap('light');
                                setEditingNote({ ayah: a.a, text: note?.text ?? '' });
                              }}
                              title="نوٹ / تدبر"
                            >
                              <NotebookPen size={14} />
                            </button>

                            <button
                              type="button"
                              className="ayah-act-btn"
                              onClick={() => void handleCopy(a)}
                              title="کاپی کریں"
                            >
                              {copiedKey === key ? <Check size={14} /> : <Copy size={14} />}
                            </button>

                            <button
                              type="button"
                              className="ayah-act-btn"
                              onClick={() => void handleShare(a)}
                              title="شیئر کریں"
                            >
                              <Share2 size={14} />
                            </button>
                          </div>
                        </div>

                        {/* Optional bookmark color picker */}
                        {colorPickerAyah === a.a && (
                          <div className="bm-color-picker">
                            <span className="ur-text">رنگ منتخب کریں:</span>
                            {BOOKMARK_COLORS.map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                className="bm-color-btn"
                                style={{ backgroundColor: c.hex }}
                                title={c.label}
                                onClick={() => {
                                  onToggleBookmark(surah, a, c.id);
                                  setColorPickerAyah(null);
                                }}
                              />
                            ))}
                          </div>
                        )}

                        {/* Arabic Text (Al Qalam Quran Majeed) */}
                        {(settings.displayMode === 'both' || settings.displayMode === 'arabic') && (
                          <p
                            className="ayah-arabic ar-text"
                            dir="rtl"
                            style={{ fontSize: `${settings.arabicFontSize}px` }}
                            onClick={() => onLastReadChange(surahNumber, a.a, a.p)}
                          >
                            {a.ar}{' '}
                            <span className="ayah-medallion">{toUrduDigits(a.a)}</span>
                          </p>
                        )}

                        {/* Urdu Translation (Jameel Noori Nastaleeq) */}
                        {(settings.displayMode === 'both' || settings.displayMode === 'urdu') && (
                          <p
                            className="ayah-urdu ur-text"
                            dir="rtl"
                            style={{ fontSize: `${settings.urduFontSize}px` }}
                            onClick={() => onLastReadChange(surahNumber, a.a, a.p)}
                          >
                            {a.ur}
                          </p>
                        )}

                        {/* Saved Tadabbur Note preview */}
                        {note && (
                          <button
                            type="button"
                            className="saved-note-chip ur-text"
                            onClick={() => setEditingNote({ ayah: a.a, text: note.text })}
                          >
                            <NotebookPen size={12} />
                            <span>{note.text}</span>
                          </button>
                        )}
                      </article>
                    </React.Fragment>
                  );
                })}
              </div>
            )}

            {/* Prev / Next Surah Footer */}
            <footer className="reader-footer-nav">
              <button
                type="button"
                className="nav-surah-btn glass-panel-soft ur-text"
                disabled={surahNumber <= 1}
                onClick={() => onOpenSurah(surahNumber - 1)}
              >
                <ChevronRight size={16} />
                <span>
                  {surahNumber > 1 ? surahs[surahNumber - 2]?.ur ?? 'پچھلی سورۃ' : 'آغاز'}
                </span>
              </button>
              <button
                type="button"
                className="nav-surah-btn glass-panel-soft ur-text"
                disabled={surahNumber >= 114}
                onClick={() => onOpenSurah(surahNumber + 1)}
              >
                <span>
                  {surahNumber < 114 ? surahs[surahNumber]?.ur ?? 'اگلی سورۃ' : 'اختتام'}
                </span>
                <ChevronLeft size={16} />
              </button>
            </footer>
          </>
        )}
      </main>

      {/* Floating Mini Audio Bar inside Reader */}
      {(audio.isPlaying || audio.currentTime > 0 || audio.mode === 'ayah') && (
        <div className="reader-mini-player glass-popover" dir="ltr">
          <button
            type="button"
            className="mini-play-btn"
            onClick={() => void audio.togglePlayPause()}
          >
            {audio.isLoading ? (
              <Loader2 size={16} className="spin" />
            ) : audio.isPlaying ? (
              <Pause size={16} fill="currentColor" />
            ) : (
              <Play size={16} fill="currentColor" style={{ marginLeft: 1 }} />
            )}
          </button>

          <div className="mini-meta" dir="rtl">
            <span className="mini-title ur-text">
              {surahs.find((s) => s.n === audio.surahNumber)?.ur ?? `سورۃ ${audio.surahNumber}`}
              {audio.mode === 'ayah' && audio.ayahNumber ? ` • آیت ${toUrduDigits(audio.ayahNumber)}` : ''}
            </span>
            <span className="mini-time" dir="ltr">
              {formatTime(audio.currentTime)} / {formatTime(audio.duration)}
            </span>
          </div>

          <button
            type="button"
            className="mini-close-btn"
            onClick={() => {
              audio.pause();
              audio.stopAyahMode();
            }}
            aria-label="بند کریں"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Personal Note Editor Modal */}
      {editingNote && (
        <div className="modal-backdrop" onClick={() => setEditingNote(null)}>
          <div className="modal-sheet glass-popover note-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="ur-text">
                ذاتی نوٹ / تدبر — آیت {toUrduDigits(editingNote.ayah)}
              </h3>
              <button type="button" className="reader-icon-btn" onClick={() => setEditingNote(null)}>
                <X size={18} />
              </button>
            </div>
            <textarea
              className="note-textarea ur-text"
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
                  className="btn-danger ur-text"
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
                className="btn-primary ur-text"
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
