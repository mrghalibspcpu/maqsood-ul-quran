import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookMarked,
  Heart,
  LayoutGrid,
  Search,
  Settings,
} from 'lucide-react';
import { FAMOUS_SURAHS, toUrduDigits } from '../lib/constants';
import { hapticTap } from '../lib/native';
import type { AudioPlayerState } from '../hooks/useAudioPlayer';
import type { LastRead, SurahMeta } from '../types/quran';
import { GlassHexButton } from './GlassHexButton';
import { PlayerCard } from './PlayerCard';

interface HomeViewProps {
  surahs: SurahMeta[];
  favorites: number[]; // Always 6+ visible Surahs (user favorites + defaults)
  userFavorites: number[]; // Explicit user-pinned favorites
  bookmarksCount: number;
  lastRead: LastRead | null;
  audio: AudioPlayerState;
  qariId: string;
  playbackRate: number;
  onChangeQari: (id: string) => void;
  onCycleSpeed: () => void;
  onOpenSurah: (surahNumber: number, ayahNumber?: number) => void;
  onToggleFavorite: (surahNumber: number) => void;
  onOpenFavoritesPicker: () => void;
  onOpenSearch: () => void;
  onOpenBookmarks: () => void;
  onOpenIndex: () => void;
  onOpenSettings: () => void;
  onResumeLastRead: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  surahs,
  favorites,
  userFavorites,
  bookmarksCount,
  lastRead,
  audio,
  qariId,
  playbackRate,
  onChangeQari,
  onCycleSpeed,
  onOpenSurah,
  onToggleFavorite,
  onOpenSearch,
  onOpenBookmarks,
  onOpenIndex,
  onOpenSettings,
  onResumeLastRead,
}) => {
  const [lowerBlurred, setLowerBlurred] = useState(false);
  const blurTimerRef = useRef<number | null>(null);
  const wakeGuardUntilRef = useRef<number>(0);

  const clearBlurTimer = () => {
    if (blurTimerRef.current !== null) {
      window.clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
  };

  // Auto-blur lower home interface 2s after tilawat begins; stays CONTINUOUS across ayahs during full Surah!
  useEffect(() => {
    clearBlurTimer();
    if (audio.isRecitingSession) {
      blurTimerRef.current = window.setTimeout(() => {
        setLowerBlurred(true);
      }, 2000);
    } else {
      setLowerBlurred(false);
    }
    return clearBlurTimer;
  }, [audio.isRecitingSession]);

  // Wake lower area on tap & re-blur after 5s of inactivity while still reciting
  const scheduleReblur = () => {
    clearBlurTimer();
    if (audio.isRecitingSession) {
      blurTimerRef.current = window.setTimeout(() => {
        setLowerBlurred(true);
      }, 5000);
    }
  };

  // While blurred, DO NOT unblur on pointerdown (that caused click-through!).
  // Only handle wake inside the dedicated overlay onClick + guard block window.
  const handleLowerInteraction = () => {
    if (!audio.isRecitingSession || lowerBlurred) return;
    scheduleReblur();
  };

  const handleWakeTap = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    wakeGuardUntilRef.current = Date.now() + 350;
    setLowerBlurred(false);
    scheduleReblur();
  };

  const surahs1To56 = useMemo(() => surahs.filter((s) => s.n >= 1 && s.n <= 56), [surahs]);
  const surahs114To57 = useMemo(
    () => surahs.filter((s) => s.n >= 57 && s.n <= 114).sort((a, b) => b.n - a.n),
    [surahs],
  );
  const activeSurah = useMemo(
    () => surahs.find((s) => s.n === audio.surahNumber),
    [surahs, audio.surahNumber],
  );
  const favoriteSurahs = useMemo(
    () =>
      favorites
        .map((num) => surahs.find((s) => s.n === num))
        .filter((s): s is SurahMeta => Boolean(s)),
    [favorites, surahs],
  );

  const handleCardPress = (surahNum: number, ayahNum?: number) => {
    void hapticTap('light');
    onOpenSurah(surahNum, ayahNum);
  };

  return (
    <div className="home-shell">
      {/* Container 1 — Always crystal sharp during Tilawat! */}
      <PlayerCard
        audio={audio}
        surahs={surahs}
        surah={activeSurah}
        qariId={qariId}
        playbackRate={playbackRate}
        onChangeQari={onChangeQari}
        onCycleSpeed={onCycleSpeed}
        onOpenReader={onOpenSurah}
      />

      {/* Lower Home Interface (Rows 2–7) — Auto-blurs after 2s of active playing! */}
      <div
        className={`home-lower-area ${lowerBlurred ? 'lower-blurred' : ''}`}
        onPointerDownCapture={handleLowerInteraction}
        onClickCapture={(e) => {
          if (Date.now() < wakeGuardUntilRef.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        onScrollCapture={handleLowerInteraction}
      >
        {/* Full-cover wake shield while blurred: single tap ONLY unblurs, never presses any button underneath! */}
        {lowerBlurred && (
          <div
            role="button"
            tabIndex={0}
            className="lower-wake-overlay"
            onClick={handleWakeTap}
            onPointerDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchEnd={handleWakeTap}
            aria-label="نارمل ویو پر واپس جائیں"
          />
        )}

        {/* Row 2 — Most Famous Surahs (circular glass bubbles) */}
        <div className="bubble-row scroll-x" dir="ltr" aria-label="مشہور سورتیں">
          {FAMOUS_SURAHS.map((item) => {
            const isPlayingThis = audio.surahNumber === item.surah && audio.isPlaying && !item.ayah;
            return (
              <button
                key={item.id}
                type="button"
                className={`glass-bubble ${isPlayingThis ? 'bubble-playing' : ''}`}
                onClick={() => handleCardPress(item.surah, item.ayah)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  void hapticTap('medium');
                  if (!item.ayah) onToggleFavorite(item.surah);
                }}
              >
                <span className="bubble-num">{toUrduDigits(item.surah)}</span>
                <span className="bubble-name ar-text">{item.labelAr}</span>
                {item.ayah && <span className="bubble-sub ur-text">{toUrduDigits(item.ayah)}</span>}
              </button>
            );
          })}
        </div>

        {/* Row 3 — Surahs 1 to 56 (6 tall sharp-cornered liquid-glass boxes) */}
        <div className="pillar-row scroll-x" dir="ltr" aria-label="سورتیں ۱ تا ۵۶">
          {surahs1To56.map((s) => {
            const isFav = userFavorites.includes(s.n);
            const isCurrent = audio.surahNumber === s.n;
            return (
              <button
                key={s.n}
                type="button"
                className={`glass-pillar sharp-box ${isCurrent ? 'pillar-current' : ''} ${isFav ? 'pillar-fav' : ''}`}
                onClick={() => handleCardPress(s.n)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  void hapticTap('medium');
                  onToggleFavorite(s.n);
                }}
              >
                <span className="pillar-num">{s.n}</span>
                <span className="pillar-name-wrap">
                  <span className="pillar-name ar-text">{s.arShort}</span>
                </span>
                <span className="pillar-bottom">
                  {isFav ? (
                    <Heart size={9} fill="currentColor" className="pillar-heart" />
                  ) : (
                    <span className="pillar-ayahs">{toUrduDigits(s.ac)}</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* Row 4 — Surahs 114 down to 57 Reverse List (6 tall sharp-cornered liquid-glass boxes) */}
        <div className="pillar-row scroll-x" dir="ltr" aria-label="سورتیں ۱۱۴ تا ۵۷">
          {surahs114To57.map((s) => {
            const isFav = userFavorites.includes(s.n);
            const isCurrent = audio.surahNumber === s.n;
            return (
              <button
                key={s.n}
                type="button"
                className={`glass-pillar pillar-alt sharp-box ${isCurrent ? 'pillar-current' : ''} ${isFav ? 'pillar-fav' : ''}`}
                onClick={() => handleCardPress(s.n)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  void hapticTap('medium');
                  onToggleFavorite(s.n);
                }}
              >
                <span className="pillar-num">{s.n}</span>
                <span className="pillar-name-wrap">
                  <span className="pillar-name ar-text">{s.arShort}</span>
                </span>
                <span className="pillar-bottom">
                  {isFav ? (
                    <Heart size={9} fill="currentColor" className="pillar-heart" />
                  ) : (
                    <span className="pillar-ayahs">{toUrduDigits(s.ac)}</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* Row 5 — Favorites Surahs (ALWAYS 6+ filled! User favorites replace defaults seamlessly) */}
        <div className="bubble-row scroll-x" dir="ltr" aria-label="پسندیدہ سورتیں">
          {favoriteSurahs.map((s) => {
            const isUserPinned = userFavorites.includes(s.n);
            return (
              <button
                key={s.n}
                type="button"
                className={`glass-bubble bubble-fav ${isUserPinned ? 'bubble-user-pinned' : ''}`}
                onClick={() => handleCardPress(s.n)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  void hapticTap('medium');
                  onToggleFavorite(s.n);
                }}
              >
                {isUserPinned && (
                  <span className="bubble-fav-dot">
                    <Heart size={8} fill="currentColor" />
                  </span>
                )}
                <span className="bubble-num">{toUrduDigits(s.n)}</span>
                <span className="bubble-name ar-text">{s.arShort}</span>
              </button>
            );
          })}
        </div>

        {/* Row 6 — Sharp-Cornered Glass Search Bar */}
        <button
          type="button"
          className="glass-search-bar sharp-box"
          onClick={() => {
            void hapticTap('light');
            onOpenSearch();
          }}
          aria-label="تلاش کریں"
        >
          <span className="search-corner-accent" aria-hidden="true" />
          <span className="search-placeholder ur-text">
            سورۃ، آیت، اردو ترجمہ، عربی یا رومن تلاش کریں۔۔۔
          </span>
          <span className="search-glass-icon" aria-hidden="true">
            <Search size={17} />
          </span>
        </button>

        {/* Row 7 — 4 Large Tightly-Spaced Hexagonal Glass Buttons */}
        <nav className="hex-row" aria-label="فوری بٹنز" dir="ltr">
          <GlassHexButton
            icon={<Settings size={19} />}
            label="ترتیبات"
            onClick={() => {
              void hapticTap('light');
              onOpenSettings();
            }}
          />
          <GlassHexButton
            icon={<BookMarked size={19} />}
            label="آخری مطالعہ"
            badge={lastRead ? toUrduDigits(lastRead.surah) : undefined}
            onClick={() => {
              void hapticTap('light');
              onResumeLastRead();
            }}
          />
          <GlassHexButton
            icon={<LayoutGrid size={19} />}
            label="فہرست"
            onClick={() => {
              void hapticTap('light');
              onOpenIndex();
            }}
          />
          <GlassHexButton
            icon={<Bookmark size={19} />}
            label="بک مارکس"
            badge={bookmarksCount > 0 ? toUrduDigits(bookmarksCount) : undefined}
            onClick={() => {
              void hapticTap('light');
              onOpenBookmarks();
            }}
          />
        </nav>
      </div>
    </div>
  );
};
