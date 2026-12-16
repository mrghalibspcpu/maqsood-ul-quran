import React, { useCallback, useEffect, useRef, useState } from 'react';
import { WALLPAPERS } from './lib/constants';
import { loadMetaBundle, loadPreparedSearchIndex } from './lib/dataLoader';
import { extractPaletteFromImage } from './lib/themeColor';
import {
  configureNativeChrome,
  exitNativeApp,
  registerBackButton,
  type UpdateDownloadEvent,
} from './lib/native';
import {
  buildVisibleFavorites,
  loadBookmarks,
  loadLastRead,
  loadNotes,
  loadRecentSearches,
  loadSettings,
  loadStats,
  loadUserFavorites,
  recordSurahOpen,
  saveBookmarks,
  saveFavorites,
  saveLastRead,
  saveNotes,
  saveRecentSearches,
  saveSettings,
} from './lib/storage';
import { checkForAppUpdate, type AppUpdateInfo } from './lib/updater';
import { useAudioPlayer } from './hooks/useAudioPlayer';
import { BookmarksModal } from './components/BookmarksModal';
import { DynamicIsland } from './components/DynamicIsland';
import { HomeView } from './components/HomeView';
import { IndexModal } from './components/IndexModal';
import { ReaderView } from './components/ReaderView';
import { SearchModal } from './components/SearchModal';
import { SettingsModal } from './components/SettingsModal';
import { UpdateModal } from './components/UpdateModal';
import type {
  AppSettings,
  Ayah,
  AyahNote,
  Bookmark,
  BookmarkColor,
  LastRead,
  Metadata,
  ReadingStats,
  SajdahInfo,
  SurahMeta,
} from './types/quran';

type ModalType = 'search' | 'index' | 'bookmarks' | 'favorites' | 'settings' | null;

const SPEEDS = [0.75, 1, 1.25, 1.5];

export const App: React.FC = () => {
  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [metadata, setMetadata] = useState<Metadata | null>(null);
  const [sajdahs, setSajdahs] = useState<SajdahInfo[]>([]);
  const [bootError, setBootError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  // Always open app in "مکمل" mode (both Arabic matan & Urdu tarjuma shown)
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...loadSettings(),
    displayMode: 'both',
  }));
  const [userFavorites, setUserFavorites] = useState<number[]>(() => loadUserFavorites());
  const favorites = React.useMemo(() => buildVisibleFavorites(userFavorites), [userFavorites]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(() => loadBookmarks());
  const [notes, setNotes] = useState<Record<string, AyahNote>>(() => loadNotes());
  const [lastRead, setLastRead] = useState<LastRead | null>(() => loadLastRead());
  const [recentSearches, setRecentSearches] = useState<string[]>(() => loadRecentSearches());
  const [stats, setStats] = useState<ReadingStats>(() => loadStats());

  const [readerTarget, setReaderTarget] = useState<{ surah: number; ayah?: number } | null>(null);
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [updateDlState, setUpdateDlState] = useState<UpdateDownloadEvent | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const audio = useAudioPlayer({
    qariId: settings.qariId,
    playbackRate: settings.playbackRate,
    surahs,
    onNotify: notify,
  });

  // Load Quran metadata, configure native bars, pre-warm search index, & check for updates
  useEffect(() => {
    void configureNativeChrome();
    loadMetaBundle()
      .then((bundle) => {
        setSurahs(bundle.surahs);
        setMetadata(bundle.metadata);
        setSajdahs(bundle.sajdahs);
        setReady(true);

        // Pre-warm normalized 6,236-ayah search index in idle time for instant flash-speed search
        window.setTimeout(() => {
          loadPreparedSearchIndex().catch(() => {});
        }, 700);

        // Silent background check for newer APK release on GitHub Releases
        window.setTimeout(() => {
          checkForAppUpdate()
            .then((info) => {
              if (info && info.hasUpdate) {
                setUpdateInfo(info);
                setShowUpdateModal(true);
              }
            })
            .catch(() => {});
        }, 2200);
      })
      .catch(() => setBootError('ڈیٹا بیس لوڈ نہیں ہو سکا۔'));
  }, []);

  // Listen to native APK download/install progress events
  useEffect(() => {
    window.__maqsoodUpdateProgress = (state, progress, message) => {
      const normalized =
        state === 'downloading' ||
        state === 'ready' ||
        state === 'permission_required' ||
        state === 'error'
          ? state
          : 'error';
      setUpdateDlState({ state: normalized, progress, message });
      if (normalized === 'ready') {
        notify('اپ ڈیٹ تیار ہے — انسٹالر کھل رہا ہے');
      }
    };
    return () => {
      delete window.__maqsoodUpdateProgress;
    };
  }, [notify]);

  const handleManualCheckUpdate = useCallback(async () => {
    setCheckingUpdate(true);
    const info = await checkForAppUpdate();
    setCheckingUpdate(false);
    if (!info) {
      notify('انٹرنیٹ چیک کریں — اپ ڈیٹ سرور دستیاب نہیں');
      return;
    }
    setUpdateInfo(info);
    if (info.hasUpdate) {
      setShowUpdateModal(true);
    } else {
      notify(`آپ کے پاس تازہ ترین ورژن (v${info.currentVersion}) انسٹال ہے`);
    }
  }, [notify]);

  // Apply theme-synced liquid glass colors + dynamic custom wallpaper color extraction
  useEffect(() => {
    const level = Math.max(0, Math.min(100, settings.glassLevel));
    const alpha = (0.12 + (level / 100) * 0.24).toFixed(3);
    const soft = (0.08 + (level / 100) * 0.16).toFixed(3);
    const root = document.documentElement;
    root.style.setProperty('--glass-alpha', alpha);
    root.style.setProperty('--glass-alpha-soft', soft);

    if (settings.wallpaper === 'custom' && settings.customWallpaper) {
      let active = true;
      extractPaletteFromImage(settings.customWallpaper).then((p) => {
        if (!active) return;
        root.style.setProperty('--accent', p.accent);
        root.style.setProperty('--accent-bright', p.accentBright);
        root.style.setProperty('--glass-rgb', p.glassRgb);
        root.style.setProperty('--edge-rgb', p.edgeRgb);
        root.style.setProperty('--tint-rgb', p.tintRgb);
      });
      return () => {
        active = false;
      };
    }

    const p =
      settings.wallpaper !== 'custom' && WALLPAPERS[settings.wallpaper]
        ? WALLPAPERS[settings.wallpaper].palette
        : WALLPAPERS.sapphire.palette;
    root.style.setProperty('--accent', p.accent);
    root.style.setProperty('--accent-bright', p.accentBright);
    root.style.setProperty('--glass-rgb', p.glassRgb);
    root.style.setProperty('--edge-rgb', p.edgeRgb);
    root.style.setProperty('--tint-rgb', p.tintRgb);
    return undefined;
  }, [settings.customWallpaper, settings.glassLevel, settings.wallpaper]);

  // Handle Android hardware back button gracefully with Exit Confirmation!
  useEffect(() => {
    return registerBackButton(() => {
      if (showUpdateModal) {
        setShowUpdateModal(false);
        return true;
      }
      if (showExitConfirm) {
        setShowExitConfirm(false);
        return true;
      }
      if (activeModal) {
        setActiveModal(null);
        return true;
      }
      if (readerTarget) {
        setReaderTarget(null);
        return true;
      }
      setShowExitConfirm(true);
      return true;
    });
  }, [activeModal, readerTarget, showExitConfirm, showUpdateModal]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const openSurah = useCallback((surahNumber: number, ayahNumber?: number) => {
    setActiveModal(null);
    setReaderTarget({ surah: surahNumber, ayah: ayahNumber });
    const nextStats = recordSurahOpen(surahNumber);
    setStats(nextStats);
    const sm = surahs.find((s) => s.n === surahNumber);
    const lr: LastRead = {
      surah: surahNumber,
      ayah: ayahNumber ?? 1,
      para: sm?.paras[0] ?? 1,
      updatedAt: Date.now(),
    };
    setLastRead(lr);
    saveLastRead(lr);
  }, [surahs]);

  const handleLastReadChange = useCallback((surahNumber: number, ayahNumber: number, paraNumber: number) => {
    const lr: LastRead = {
      surah: surahNumber,
      ayah: ayahNumber,
      para: paraNumber,
      updatedAt: Date.now(),
    };
    setLastRead(lr);
    saveLastRead(lr);
  }, []);

  const toggleFavorite = useCallback(
    (surahNumber: number) => {
      setUserFavorites((prev) => {
        const exists = prev.includes(surahNumber);
        // Put newly pinned favorites FIRST so they visibly replace 1 default Surah in Row 5!
        const next = exists ? prev.filter((n) => n !== surahNumber) : [surahNumber, ...prev];
        saveFavorites(next);
        const sm = surahs.find((s) => s.n === surahNumber);
        notify(
          exists
            ? `${sm?.ur ?? 'سورۃ'} پسندیدہ سے ہٹائی گئی`
            : `${sm?.ur ?? 'سورۃ'} پسندیدہ میں شامل (ڈیفالٹ تبدیل)`,
        );
        return next;
      });
    },
    [notify, surahs],
  );

  const toggleBookmark = useCallback(
    (surah: SurahMeta, ayah: Ayah, color: BookmarkColor = 'cyan') => {
      const key = `${surah.n}:${ayah.a}`;
      setBookmarks((prev) => {
        const exists = prev.find((b) => b.key === key);
        let next: Bookmark[];
        if (exists && exists.color === color) {
          next = prev.filter((b) => b.key !== key);
          notify('بک مارک ہٹایا گیا');
        } else if (exists) {
          next = prev.map((b) => (b.key === key ? { ...b, color } : b));
          notify('بک مارک کا رنگ تبدیل ہوا');
        } else {
          const item: Bookmark = {
            key,
            surah: surah.n,
            ayah: ayah.a,
            para: ayah.p,
            arPreview: ayah.ar.slice(0, 120),
            urPreview: ayah.ur.slice(0, 140),
            color,
            createdAt: Date.now(),
          };
          next = [item, ...prev];
          notify('آیت بک مارک ہو گئی');
        }
        saveBookmarks(next);
        return next;
      });
    },
    [notify],
  );

  const removeBookmarkByKey = useCallback(
    (key: string) => {
      setBookmarks((prev) => {
        const next = prev.filter((b) => b.key !== key);
        saveBookmarks(next);
        return next;
      });
      notify('بک مارک حذف ہو گیا');
    },
    [notify],
  );

  const saveNote = useCallback(
    (surahNumber: number, ayahNumber: number, text: string) => {
      const key = `${surahNumber}:${ayahNumber}`;
      setNotes((prev) => {
        const next = { ...prev };
        if (!text.trim()) {
          delete next[key];
          notify('نوٹ حذف ہو گیا');
        } else {
          next[key] = { key, surah: surahNumber, ayah: ayahNumber, text: text.trim(), updatedAt: Date.now() };
          notify('نوٹ محفوظ ہو گیا');
        }
        saveNotes(next);
        return next;
      });
    },
    [notify],
  );

  const deleteNoteByKey = useCallback(
    (key: string) => {
      setNotes((prev) => {
        const next = { ...prev };
        delete next[key];
        saveNotes(next);
        return next;
      });
      notify('نوٹ حذف ہو گیا');
    },
    [notify],
  );

  const addRecentSearch = useCallback((q: string) => {
    setRecentSearches((prev) => {
      const next = [q, ...prev.filter((x) => x !== q)].slice(0, 10);
      saveRecentSearches(next);
      return next;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    saveRecentSearches([]);
  }, []);

  const cycleSpeed = useCallback(() => {
    const idx = SPEEDS.indexOf(settings.playbackRate);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    updateSettings({ playbackRate: next });
    notify(`رفتار: ${next}x`);
  }, [notify, settings.playbackRate, updateSettings]);

  const handleResumeLastRead = useCallback(() => {
    if (lastRead) {
      openSurah(lastRead.surah, lastRead.ayah);
    } else {
      notify('ابھی کوئی آخری مطالعہ محفوظ نہیں، الفاتحہ کھولی جا رہی ہے');
      openSurah(1, 1);
    }
  }, [lastRead, notify, openSurah]);

  const reloadAllUserData = useCallback(() => {
    setSettings(loadSettings());
    setUserFavorites(loadUserFavorites());
    setBookmarks(loadBookmarks());
    setNotes(loadNotes());
    setLastRead(loadLastRead());
    setStats(loadStats());
  }, []);

  const activeSurahMeta = surahs.find((s) => s.n === audio.surahNumber);
  const wp = settings.wallpaper === 'custom' ? null : WALLPAPERS[settings.wallpaper] ?? WALLPAPERS.sapphire;
  const wpStyle =
    settings.wallpaper === 'custom' && settings.customWallpaper
      ? { backgroundImage: `url(${settings.customWallpaper})` }
      : wp?.bgImage
        ? { backgroundImage: `url(${wp.bgImage})` }
        : undefined;

  const hasIsland = Boolean((readerTarget || activeModal) && (audio.isPlaying || audio.hasStarted));

  return (
    <div
      className={`app-viewport ${wp?.bgClass ?? 'wp-ocean'} ${settings.warmTint ? 'warm-tint-on' : ''} ${hasIsland ? 'has-island' : ''}`}
      dir="rtl"
    >
      <div className={`app-wallpaper ${wp?.bgClass ?? 'wp-ocean'}`} style={wpStyle} aria-hidden="true" />
      <div className="app-ambient-overlay" aria-hidden="true" />
      {settings.warmTint && <div className="warm-eye-overlay" aria-hidden="true" />}

      <div className="app-frame">
        {/* Dynamic Island floating live audio capsule across Reader & Modals */}
        <DynamicIsland
          audio={audio}
          surah={activeSurahMeta}
          qariId={settings.qariId}
          visible={Boolean(readerTarget || activeModal)}
          onOpenReader={openSurah}
        />

        {!ready ? (
          <div className="splash-screen">
            <img src="./assets/app-icon.png" alt="مقصود القرآن" className="splash-icon" />
            <h1 className="ar-text splash-title">مقصود القرآن</h1>
            <p className="ur-text splash-sub">
              {bootError ?? 'قرآنِ مجید کا غیر جانبدار اردو ترجمہ لوڈ ہو رہا ہے۔۔۔'}
            </p>
          </div>
        ) : readerTarget ? (
          <ReaderView
            surahNumber={readerTarget.surah}
            initialAyah={readerTarget.ayah}
            surahs={surahs}
            settings={settings}
            favorites={userFavorites}
            bookmarks={bookmarks}
            notes={notes}
            audio={audio}
            onBack={() => setReaderTarget(null)}
            onOpenSurah={openSurah}
            onToggleFavorite={toggleFavorite}
            onToggleBookmark={toggleBookmark}
            onSaveNote={saveNote}
            onLastReadChange={handleLastReadChange}
            onOpenSettings={() => setActiveModal('settings')}
            onUpdateSettings={updateSettings}
            onNotify={notify}
          />
        ) : (
          <HomeView
            surahs={surahs}
            favorites={favorites}
            userFavorites={userFavorites}
            bookmarksCount={bookmarks.length}
            lastRead={lastRead}
            audio={audio}
            qariId={settings.qariId}
            playbackRate={settings.playbackRate}
            onChangeQari={(id) => {
              updateSettings({ qariId: id });
              notify('قاری تبدیل کر دیا گیا');
            }}
            onCycleSpeed={cycleSpeed}
            onOpenSurah={openSurah}
            onToggleFavorite={toggleFavorite}
            onOpenFavoritesPicker={() => setActiveModal('favorites')}
            onOpenSearch={() => setActiveModal('search')}
            onOpenBookmarks={() => setActiveModal('bookmarks')}
            onOpenIndex={() => setActiveModal('index')}
            onOpenSettings={() => setActiveModal('settings')}
            onResumeLastRead={handleResumeLastRead}
          />
        )}

        {/* Modals */}
        {ready && activeModal === 'search' && (
          <SearchModal
            surahs={surahs}
            sajdahs={sajdahs}
            recentSearches={recentSearches}
            onAddRecent={addRecentSearch}
            onClearRecent={clearRecentSearches}
            onSelectResult={(s, a) => openSurah(s, a)}
            onPlayResult={(s, a) => {
              setActiveModal(null);
              void audio.selectSurah(s, true, a);
              notify('تلاوت شروع کی گئی');
            }}
            onClose={() => setActiveModal(null)}
          />
        )}

        {ready && activeModal === 'index' && (
          <IndexModal
            surahs={surahs}
            sajdahs={sajdahs}
            favorites={userFavorites}
            stats={stats}
            onToggleFavorite={toggleFavorite}
            onOpenSurah={(s, a) => openSurah(s, a)}
            onPlaySurah={(s) => {
              void audio.selectSurah(s, true, 1);
              notify('تلاوت شروع کی گئی');
            }}
            onClose={() => setActiveModal(null)}
          />
        )}

        {ready && (activeModal === 'bookmarks' || activeModal === 'favorites') && (
          <BookmarksModal
            initialTab={activeModal === 'favorites' ? 'favorites' : 'bookmarks'}
            surahs={surahs}
            bookmarks={bookmarks}
            notes={notes}
            favorites={userFavorites}
            onOpenSurah={(s, a) => openSurah(s, a)}
            onRemoveBookmark={removeBookmarkByKey}
            onDeleteNote={deleteNoteByKey}
            onToggleFavorite={toggleFavorite}
            onClose={() => setActiveModal(null)}
          />
        )}

        {ready && activeModal === 'settings' && (
          <SettingsModal
            settings={settings}
            metadata={metadata}
            surahs={surahs}
            checkingUpdate={checkingUpdate}
            onCheckUpdate={() => void handleManualCheckUpdate()}
            onUpdateSettings={updateSettings}
            onDataRestored={reloadAllUserData}
            onNotify={notify}
            onClose={() => setActiveModal(null)}
          />
        )}

        {/* In-App Update Notification Modal */}
        {showUpdateModal && updateInfo && (
          <UpdateModal
            info={updateInfo}
            downloadState={updateDlState}
            onStartDownload={() => setUpdateDlState({ state: 'downloading', progress: 0 })}
            onClose={() => setShowUpdateModal(false)}
          />
        )}

        {/* Android Back Button Exit Confirmation Modal */}
        {showExitConfirm && (
          <div className="modal-backdrop exit-backdrop" onClick={() => setShowExitConfirm(false)}>
            <div className="modal-sheet glass-popover sharp-box exit-modal" onClick={(e) => e.stopPropagation()}>
              <h3 className="ur-text exit-title">ایپ بند کریں؟</h3>
              <p className="ur-text exit-desc">
                کیا آپ واقعی مقصود القرآن بند کرنا چاہتے ہیں؟
              </p>
              <div className="exit-actions">
                <button
                  type="button"
                  className="mini-glass-pill sharp-box ur-text exit-cancel"
                  onClick={() => setShowExitConfirm(false)}
                >
                  منسوخ کریں
                </button>
                <button
                  type="button"
                  className="btn-danger sharp-box ur-text exit-confirm"
                  onClick={() => {
                    setShowExitConfirm(false);
                    exitNativeApp();
                  }}
                >
                  ہاں، بند کریں
                </button>
              </div>
            </div>
          </div>
        )}

        {toast && <div className="toast-pill sharp-box ur-text">{toast}</div>}
      </div>
    </div>
  );
};

export default App;
