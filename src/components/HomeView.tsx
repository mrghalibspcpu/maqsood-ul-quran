import React, { useMemo } from 'react';
import {
  Bookmark,
  BookMarked,
  Heart,
  LayoutGrid,
  Plus,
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
  favorites: number[];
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
  bookmarksCount,
  lastRead,
  audio,
  qariId,
  playbackRate,
  onChangeQari,
  onCycleSpeed,
  onOpenSurah,
  onToggleFavorite,
  onOpenFavoritesPicker,
  onOpenSearch,
  onOpenBookmarks,
  onOpenIndex,
  onOpenSettings,
  onResumeLastRead,
}) => {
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

  // Ensure Row 5 always shows at least 5 glass bubbles visually matching mockup
  const emptyFavSlots = Math.max(0, 5 - favoriteSurahs.length);

  const handleCardPress = (surahNum: number, ayahNum?: number) => {
    void hapticTap('light');
    onOpenSurah(surahNum, ayahNum);
  };

  return (
    <div className="home-shell">
      {/* Ultra-slim glowing app header */}
      <header className="home-brand-bar">
        <div className="brand-title-wrap">
          <h1 className="brand-title ar-text">مقصود القرآن</h1>
          <span className="brand-sub ur-text">بلا تفریقِ مسلک • مکمل و مصحح ترجمہ</span>
        </div>
        <button
          type="button"
          className="brand-info-chip ur-text"
          onClick={() => {
            void hapticTap('light');
            onOpenIndex();
          }}
        >
          <span>۳۰ پارے</span>
        </button>
      </header>

      {/* Container 1 — Tilawat Listening Panel */}
      <PlayerCard
        audio={audio}
        surah={activeSurah}
        qariId={qariId}
        playbackRate={playbackRate}
        onChangeQari={onChangeQari}
        onCycleSpeed={onCycleSpeed}
        onOpenReader={onOpenSurah}
      />

      {/* Row 2 — Most Famous Surahs (circular glass bubbles, 5 visible) */}
      <section className="home-section" aria-label="مشہور سورتیں">
        <div className="row-caption">
          <span className="ur-text">مشہور سورتیں</span>
          <span className="row-caption-line" />
        </div>
        <div className="bubble-row scroll-x" dir="ltr">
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
      </section>

      {/* Row 3 — Surahs 1 to 56 (tall vertical glass pillars, 7 visible) */}
      <section className="home-section" aria-label="سورتیں ۱ تا ۵۶">
        <div className="row-caption">
          <span className="ur-text">سورتیں ۱ تا ۵۶ (الفاتحہ تا الواقعہ)</span>
          <span className="row-caption-line" />
        </div>
        <div className="pillar-row scroll-x" dir="ltr">
          {surahs1To56.map((s) => {
            const isFav = favorites.includes(s.n);
            const isCurrent = audio.surahNumber === s.n;
            return (
              <button
                key={s.n}
                type="button"
                className={`glass-pillar ${isCurrent ? 'pillar-current' : ''} ${isFav ? 'pillar-fav' : ''}`}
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
      </section>

      {/* Row 4 — Surahs 114 down to 57 Reverse List (tall vertical glass pillars, 7 visible) */}
      <section className="home-section" aria-label="سورتیں ۱۱۴ تا ۵۷">
        <div className="row-caption">
          <span className="ur-text">سورتیں ۱۱۴ تا ۵۷ (الناس تا الحدید)</span>
          <span className="row-caption-line" />
        </div>
        <div className="pillar-row scroll-x" dir="ltr">
          {surahs114To57.map((s) => {
            const isFav = favorites.includes(s.n);
            const isCurrent = audio.surahNumber === s.n;
            return (
              <button
                key={s.n}
                type="button"
                className={`glass-pillar pillar-alt ${isCurrent ? 'pillar-current' : ''} ${isFav ? 'pillar-fav' : ''}`}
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
      </section>

      {/* Row 5 — User's Favorite Surahs (circular glass bubbles, 5 visible) */}
      <section className="home-section" aria-label="پسندیدہ سورتیں">
        <div className="row-caption">
          <span className="ur-text">پسندیدہ سورتیں</span>
          <span className="row-caption-line" />
          <button
            type="button"
            className="caption-action ur-text"
            onClick={() => {
              void hapticTap('light');
              onOpenFavoritesPicker();
            }}
          >
            ترتیب دیں +
          </button>
        </div>
        <div className="bubble-row scroll-x" dir="ltr">
          {favoriteSurahs.map((s) => (
            <button
              key={s.n}
              type="button"
              className="glass-bubble bubble-fav"
              onClick={() => handleCardPress(s.n)}
              onContextMenu={(e) => {
                e.preventDefault();
                void hapticTap('medium');
                onToggleFavorite(s.n);
              }}
            >
              <span className="bubble-fav-dot">
                <Heart size={8} fill="currentColor" />
              </span>
              <span className="bubble-num">{toUrduDigits(s.n)}</span>
              <span className="bubble-name ar-text">{s.arShort}</span>
            </button>
          ))}

          {Array.from({ length: emptyFavSlots }).map((_, idx) => (
            <button
              key={`empty-${idx}`}
              type="button"
              className="glass-bubble bubble-empty"
              onClick={() => {
                void hapticTap('light');
                onOpenFavoritesPicker();
              }}
              aria-label="پسندیدہ سورۃ شامل کریں"
            >
              <Plus size={18} className="bubble-plus" />
              {idx === 0 && favoriteSurahs.length === 0 && (
                <span className="bubble-empty-label ur-text">شامل کریں</span>
              )}
            </button>
          ))}
        </div>
      </section>

      {/* Row 6 — Glass Search Bar */}
      <button
        type="button"
        className="glass-search-bar"
        onClick={() => {
          void hapticTap('light');
          onOpenSearch();
        }}
        aria-label="تلاش کریں"
      >
        <span className="search-corner-accent" aria-hidden="true" />
        <span className="search-placeholder ur-text">
          سورۃ، آیت، اردو ترجمہ یا عربی متن تلاش کریں۔۔۔
        </span>
        <span className="search-glass-icon" aria-hidden="true">
          <Search size={19} />
        </span>
      </button>

      {/* Row 7 — 4 Hexagonal Glass Action Buttons */}
      <nav className="hex-row" aria-label="فوری بٹنز" dir="ltr">
        <GlassHexButton
          icon={<Settings size={20} />}
          label="ترتیبات"
          onClick={() => {
            void hapticTap('light');
            onOpenSettings();
          }}
        />
        <GlassHexButton
          icon={<BookMarked size={20} />}
          label="آخری مطالعہ"
          badge={lastRead ? toUrduDigits(lastRead.surah) : undefined}
          onClick={() => {
            void hapticTap('light');
            onResumeLastRead();
          }}
        />
        <GlassHexButton
          icon={<LayoutGrid size={20} />}
          label="فہرست"
          onClick={() => {
            void hapticTap('light');
            onOpenIndex();
          }}
        />
        <GlassHexButton
          icon={<Bookmark size={20} />}
          label="بک مارکس"
          badge={bookmarksCount > 0 ? toUrduDigits(bookmarksCount) : undefined}
          onClick={() => {
            void hapticTap('light');
            onOpenBookmarks();
          }}
        />
      </nav>
    </div>
  );
};
