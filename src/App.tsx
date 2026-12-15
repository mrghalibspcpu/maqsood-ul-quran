import React, { useCallback, useEffect, useRef, useState } from 'react';
import { WALLPAPERS } from './lib/constants';
import { loadMetaBundle } from './lib/dataLoader';
import { configureNativeChrome, registerBackButton } from './lib/native';
import {
  loadBookmarks,
  loadFavorites,
  loadLastRead,
  loadNotes,
  loadRecentSearches,
  loadSettings,
  loadStats,
  recordSurahOpen,
  saveBookmarks,
  saveFavorites,
  saveLastRead,
  saveNotes,
  saveRecentSearches,
  saveSettings,
} from './lib/storage';
import { useAudioPlayer } from './hooks/useAudioPlayer';
import { BookmarksModal } from './components/BookmarksModal';
import { DynamicIsland } from './components/DynamicIsland';
import { HomeView } from './components/HomeView';
import { IndexModal } from './components/IndexModal';
import { ReaderView } from './components/ReaderView';
import { SearchModal } from './components/SearchModal';
import { SettingsModal } from './components/SettingsModal';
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

  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [favorites, setFavorites] = useState<number[]>(() => loadFavorites());
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(() => loadBookmarks());
  const [notes, setNotes] = useState<Record<string, AyahNote>>(() => loadNotes());
  const [lastRead, setLastRead] = useState<LastRead | null>(() => loadLastRead());
  const [recentSearches, setRecentSearches] = useState<string[]>(() => loadRecentSearches());
  const [stats, setStats] = useState<ReadingStats>(() => loadStats());

  const [readerTarget, setReaderTarget] = useState<{ surah: number; ayah?: number } | null>(null);
  const [activeModal, setActiveModal] = useState<ModalType>(null);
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

  useEffect(() => {
    void configureNativeChrome();
    loadMetaBundle()
      .then((bundle) => {
        setMetadata(bundle.metadata);
        setSurahs(bundle.surahs);
        setSajdahs(bundle.sajdahs);
        setReady(true);
      })
      .catch(() => {
        setBootError('قرآن ڈیٹا بیس لوڈ نہیں ہو سکا');
      });
  }, []);

  useEffect(() => {
    return registerBackButton(() => {
      if (activeModal) {
        setActiveModal(null);
        return true;
      }
      if (readerTarget) {
        setReaderTarget(null);
        return true;
      }
      return false;
    });
  }, [activeModal, readerTarget]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const handleCycleSpeed = useCallback(() => {
    const idx = SPEEDS.indexOf(settings.playbackRate);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    updateSettings({ playbackRate: next });
    notify(`رفتار: ${next}x`);
  }, [notify, settings.playbackRate, updateSettings]);

  const toggleFavorite = useCallback(
    (surahNum: number) => {
      setFavorites((prev) => {
        const exists = prev.includes(surahNum);
        const next = exists ? prev.filter((x) => x !== surahNum) : [...prev, surahNum];
        saveFavorites(next);
        const sm = surahs.find((s) => s.n === surahNum);
        notify(
          exists
            ? `${sm?.ur ?? 'سورۃ'} پسندیدہ سے ہٹا دی گئی`
            : `${sm?.ur ?? 'سورۃ'} پسندیدہ میں شامل ہو گئی`,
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
        const exists = prev.some((b) => b.key === key);
        const next = exists
          ? prev.filter((b) => b.key !== key)
          : [
              {
                key,
                surah: surah.n,
                ayah: ayah.a,
                para: ayah.p,
                arPreview: ayah.ar,
                urPreview: ayah.ur,
                color,
                createdAt: Date.now(),
              },
              ...prev,
            ];
        saveBookmarks(next);
        notify(exists ? 'بک مارک ہٹا دیا گیا' : 'بک مارک محفوظ ہو گیا');
        return next;
      });
    },
    [notify],
  );

  const removeBookmark = useCallback(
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
    (surahNum: number, ayahNum: number, text: string) => {
      const key = `${surahNum}:${ayahNum}`;
      const clean = text.trim();
      setNotes((prev) => {
        const next = { ...prev };
        if (!clean) {
          delete next[key];
          notify('نوٹ حذف ہو گیا');
        } else {
          next[key] = { key, surah: surahNum, ayah: ayahNum, text: clean, updatedAt: Date.now() };
          notify('نوٹ محفوظ ہو گیا');
        }
        saveNotes(next);
        return next;
      });
    },
    [notify],
  );

  const deleteNote = useCallback(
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

  const handleLastReadChange = useCallback((surahNum: number, ayahNum: number, paraNum: number) => {
    const lr: LastRead = { surah: surahNum, ayah: ayahNum, para: paraNum, updatedAt: Date.now() };
    setLastRead(lr);
    saveLastRead(lr);
  }, []);

  const openSurah = useCallback((surahNum: number, ayahNum?: number) => {
    setActiveModal(null);
    setReaderTarget({ surah: surahNum, ayah: ayahNum });
    const nextStats = recordSurahOpen(surahNum);
    setStats(nextStats);
  }, []);

  const handleResumeLastRead = useCallback(() => {
    if (lastRead) {
      openSurah(lastRead.surah, lastRead.ayah);
    } else {
      openSurah(1, 1);
    }
  }, [lastRead, openSurah]);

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

  const reloadAllUserData = useCallback(() => {
    setSettings(loadSettings());
    setFavorites(loadFavorites());
    setBookmarks(loadBookmarks());
    setNotes(loadNotes());
    setLastRead(loadLastRead());
    setStats(loadStats());
  }, []);

  const isCustomWp = settings.wallpaper === 'custom' && Boolean(settings.customWallpaper);
  const wp = isCustomWp ? null : WALLPAPERS[settings.wallpaper === 'custom' ? 'sapphire' : settings.wallpaper] ?? WALLPAPERS.sapphire;
  const wpStyle = isCustomWp
    ? { backgroundImage: `url(${settings.customWallpaper})` }
    : wp?.bgImage
      ? { backgroundImage: `url(${wp.bgImage})` }
      : undefined;

  const glassOpacity = 0.06 + ((100 - settings.glassLevel) / 100) * 0.44;
  const activeSurah = surahs.find((s) => s.n === audio.surahNumber);

  const hasIsland = Boolean((readerTarget || activeModal) && (audio.isPlaying || audio.hasStarted));

  return (
    <div
      className={`app-viewport ${wp?.bgClass ?? 'wp-obsidian'} ${settings.warmTint ? 'warm-tint-on' : ''} ${hasIsland ? 'has-island' : ''}`}
      style={
        {
          '--glass-alpha': glassOpacity.toFixed(2),
          '--glass-alpha-soft': (glassOpacity * 0.68).toFixed(2),
        } as React.CSSProperties
      }
    >
      <div className={`app-wallpaper ${wp?.bgClass ?? 'wp-obsidian'}`} style={wpStyle} aria-hidden="true" />
      <div className="app-ambient-overlay" aria-hidden="true" />
      {settings.warmTint && <div className="warm-eye-overlay" aria-hidden="true" />}

      <div className="app-frame">
        {/* Dynamic Island floating live audio capsule (shows across Reader & Modals!) */}
        <DynamicIsland
          audio={audio}
          surah={activeSurah}
          qariId={settings.qariId}
          visible={Boolean(readerTarget || activeModal)}
          onOpenReader={openSurah}
        />

        {bootError ? (
          <div className="splash-screen">
            <img src="./assets/app-icon.png" alt="مقصود القرآن" className="splash-icon" />
            <p className="ur-text error-text">{bootError}</p>
          </div>
        ) : !ready ? (
          <div className="splash-screen">
            <img src="./assets/app-icon.png" alt="مقصود القرآن" className="splash-icon" />
            <h1 className="ar-text splash-title">مقصود القرآن</h1>
            <p className="ur-text splash-sub">بلا تفریقِ مسلک • مکمل و مصحح ترجمہ</p>
          </div>
        ) : readerTarget ? (
          <ReaderView
            surahNumber={readerTarget.surah}
            initialAyah={readerTarget.ayah}
            surahs={surahs}
            settings={settings}
            favorites={favorites}
            bookmarks={bookmarks}
            notes={notes}
            audio={audio}
            onBack={() => setReaderTarget(null)}
            onOpenSurah={openSurah}
            onToggleFavorite={toggleFavorite}
            onToggleBookmark={toggleBookmark}
            onSaveNote={saveNote}
            onUpdateSettings={updateSettings}
            onLastReadChange={handleLastReadChange}
            onOpenSettings={() => setActiveModal('settings')}
            onNotify={notify}
          />
        ) : (
          <HomeView
            surahs={surahs}
            favorites={favorites}
            bookmarksCount={bookmarks.length}
            lastRead={lastRead}
            audio={audio}
            qariId={settings.qariId}
            playbackRate={settings.playbackRate}
            onChangeQari={(id) => {
              updateSettings({ qariId: id });
              notify('قاری تبدیل ہو گئے');
            }}
            onCycleSpeed={handleCycleSpeed}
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

        {activeModal === 'search' && (
          <SearchModal
            surahs={surahs}
            sajdahs={sajdahs}
            recentSearches={recentSearches}
            onAddRecent={addRecentSearch}
            onClearRecent={clearRecentSearches}
            onSelectResult={openSurah}
            onClose={() => setActiveModal(null)}
          />
        )}

        {activeModal === 'index' && (
          <IndexModal
            surahs={surahs}
            sajdahs={sajdahs}
            favorites={favorites}
            stats={stats}
            onToggleFavorite={toggleFavorite}
            onOpenSurah={openSurah}
            onPlaySurah={(n) => void audio.playSurah(n, true)}
            onClose={() => setActiveModal(null)}
          />
        )}

        {(activeModal === 'bookmarks' || activeModal === 'favorites') && (
          <BookmarksModal
            initialTab={activeModal === 'favorites' ? 'favorites' : 'bookmarks'}
            surahs={surahs}
            favorites={favorites}
            bookmarks={bookmarks}
            notes={notes}
            onOpenSurah={openSurah}
            onRemoveBookmark={removeBookmark}
            onDeleteNote={deleteNote}
            onToggleFavorite={toggleFavorite}
            onClose={() => setActiveModal(null)}
          />
        )}

        {activeModal === 'settings' && (
          <SettingsModal
            settings={settings}
            metadata={metadata}
            surahs={surahs}
            onUpdateSettings={updateSettings}
            onDataRestored={reloadAllUserData}
            onNotify={notify}
            onClose={() => setActiveModal(null)}
          />
        )}

        {toast && (
          <div className="toast-pill sharp-box ur-text" role="status" aria-live="polite">
            {toast}
          </div>
        )}
      </div>
    </div>
  );
};
export default App;
