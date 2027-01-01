import React, { useMemo, useState } from 'react';
import { Bookmark, Heart, NotebookPen, Play, Plus, Search, Trash2, X } from 'lucide-react';
import { DEFAULT_FAVORITES, toUrduDigits } from '../lib/constants';
import { hapticTap } from '../lib/native';
import { searchSurahs } from '../lib/search';
import type { AyahNote, Bookmark as BookmarkItem, BookmarkColor, SurahMeta } from '../types/quran';

interface BookmarksModalProps {
  surahs: SurahMeta[];
  favorites: number[];
  bookmarks: BookmarkItem[];
  notes: Record<string, AyahNote>;
  onOpenSurah: (surah: number, ayah?: number) => void;
  onRemoveBookmark: (key: string) => void;
  onDeleteNote: (key: string) => void;
  onToggleFavorite: (surahNum: number) => void;
  onPlaySurah: (surahNum: number) => void;
  onClose: () => void;
}

const COLOR_HEX: Record<BookmarkColor, string> = {
  cyan: '#38bdf8',
  gold: '#fbbf24',
  emerald: '#34d399',
  rose: '#fb7185',
};

export const BookmarksModal: React.FC<BookmarksModalProps> = ({
  surahs,
  favorites,
  bookmarks,
  notes,
  onOpenSurah,
  onRemoveBookmark,
  onDeleteNote,
  onToggleFavorite,
  onPlaySurah,
  onClose,
}) => {
  const [tab, setTab] = useState<'bookmarks' | 'notes' | 'favorites'>('bookmarks');
  const [colorFilter, setColorFilter] = useState<BookmarkColor | 'all'>('all');
  const [favQuery, setFavQuery] = useState('');

  const surahMap = useMemo(() => {
    const m = new Map<number, SurahMeta>();
    surahs.forEach((s) => m.set(s.n, s));
    return m;
  }, [surahs]);

  const filteredBookmarks = useMemo(() => {
    return bookmarks
      .filter((b) => colorFilter === 'all' || b.color === colorFilter)
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [bookmarks, colorFilter]);

  const notesList = useMemo(
    () => Object.values(notes).sort((a, b) => b.updatedAt - a.updatedAt),
    [notes],
  );

  const favoriteSurahs = useMemo(
    () => favorites.map((n) => surahMap.get(n)).filter((s): s is SurahMeta => Boolean(s)),
    [favorites, surahMap],
  );

  const filteredSurahsForFav = useMemo(
    () => (favQuery.trim() ? searchSurahs(surahs, favQuery) : surahs),
    [favQuery, surahs],
  );

  const toggleFav = (n: number) => {
    void hapticTap('light');
    onToggleFavorite(n);
  };

  return (
    <div className="modal-backdrop full-sheet-backdrop" onClick={onClose}>
      <div className="full-sheet glass-popover" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="ur-text modal-title">
            {tab === 'bookmarks' ? 'بک مارکس' : tab === 'notes' ? 'ذاتی نوٹس' : 'پسندیدہ سورتیں'}
          </h2>
          <button type="button" className="reader-icon-btn" onClick={onClose} aria-label="بند کریں">
            <X size={20} />
          </button>
        </div>

        <div className="chip-row">
          <button
            type="button"
            className={`mode-chip ur-text ${tab === 'bookmarks' ? 'mode-chip-active' : ''}`}
            onClick={() => setTab('bookmarks')}
          >
            <Bookmark size={12} /> بک مارکس ({toUrduDigits(bookmarks.length)})
          </button>
          <button
            type="button"
            className={`mode-chip ur-text ${tab === 'notes' ? 'mode-chip-active' : ''}`}
            onClick={() => setTab('notes')}
          >
            <NotebookPen size={12} /> نوٹس ({toUrduDigits(notesList.length)})
          </button>
          <button
            type="button"
            className={`mode-chip ur-text ${tab === 'favorites' ? 'mode-chip-active' : ''}`}
            onClick={() => setTab('favorites')}
          >
            <Heart size={12} /> پسندیدہ ({toUrduDigits(favorites.length)})
          </button>
        </div>

        <div className="sheet-scroll">
          {/* Bookmarks Tab */}
          {tab === 'bookmarks' && (
            <>
              <div className="color-filter-row">
                <button
                  type="button"
                  className={`mini-glass-pill ur-text ${colorFilter === 'all' ? 'pill-active' : ''}`}
                  onClick={() => setColorFilter('all')}
                >
                  سب
                </button>
                {(Object.keys(COLOR_HEX) as BookmarkColor[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`color-filter-dot ${colorFilter === c ? 'color-dot-selected' : ''}`}
                    style={{ backgroundColor: COLOR_HEX[c] }}
                    onClick={() => setColorFilter(c)}
                  />
                ))}
              </div>

              {filteredBookmarks.length === 0 ? (
                <div className="empty-state ur-text">
                  ابھی کوئی بک مارک محفوظ نہیں۔ کسی بھی آیت پر بک مارک آئیکن دبائیں!
                </div>
              ) : (
                <div className="result-list">
                  {filteredBookmarks.map((b) => {
                    const sm = surahMap.get(b.surah);
                    return (
                      <div key={b.key} className="bm-item glass-panel-soft">
                        <button
                          type="button"
                          className="bm-item-main"
                          onClick={() => onOpenSurah(b.surah, b.ayah)}
                        >
                          <div className="result-top">
                            <span className="bm-badge-wrap">
                              <span
                                className="bm-dot"
                                style={{ backgroundColor: COLOR_HEX[b.color] }}
                              />
                              <span className="ayah-num-badge">
                                {toUrduDigits(b.surah)}:{toUrduDigits(b.ayah)}
                              </span>
                            </span>
                            <span className="result-ref ur-text">
                              {sm?.ur} • پارہ {toUrduDigits(b.para)}
                            </span>
                          </div>
                          <div className="result-ar ar-text">{b.arPreview}</div>
                          <div className="result-ur ur-text">{b.urPreview}</div>
                        </button>
                        <button
                          type="button"
                          className="bm-del-btn"
                          onClick={() => onRemoveBookmark(b.key)}
                          aria-label="حذف کریں"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* Notes Tab */}
          {tab === 'notes' && (
            <>
              {notesList.length === 0 ? (
                <div className="empty-state ur-text">
                  ابھی کوئی ذاتی نوٹ نہیں لکھا گیا۔ ریڈر میں کسی آیت کے نوٹ بٹن سے اپنا تدبر محفوظ کریں!
                </div>
              ) : (
                <div className="result-list">
                  {notesList.map((n) => {
                    const sm = surahMap.get(n.surah);
                    return (
                      <div key={n.key} className="bm-item glass-panel-soft">
                        <button
                          type="button"
                          className="bm-item-main"
                          onClick={() => onOpenSurah(n.surah, n.ayah)}
                        >
                          <div className="result-top">
                            <span className="ayah-num-badge">
                              {toUrduDigits(n.surah)}:{toUrduDigits(n.ayah)}
                            </span>
                            <span className="result-ref ur-text">{sm?.ur}</span>
                          </div>
                          <div className="note-preview ur-text">{n.text}</div>
                        </button>
                        <button
                          type="button"
                          className="bm-del-btn"
                          onClick={() => onDeleteNote(n.key)}
                          aria-label="حذف کریں"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* Favorite Surahs Tab */}
          {tab === 'favorites' && (
            <>
              {favoriteSurahs.length > 0 ? (
                <div className="fav-grid">
                  {favoriteSurahs.map((s) => (
                    <article key={s.n} className="fav-card sharp-box">
                      <button type="button" className="fav-card-main" onClick={() => onOpenSurah(s.n)}>
                        <span className="fav-card-num">{toUrduDigits(s.n)}</span>
                        <span className="ar-text fav-card-ar">{s.arShort}</span>
                        <span className="ur-text fav-card-ur">{s.ur}</span>
                        <span className="ur-text fav-card-meta">
                          {toUrduDigits(s.ac)} آیات • پارہ {toUrduDigits(s.paras[0])}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="fav-card-heart"
                        onClick={() => toggleFav(s.n)}
                        aria-label={`${s.ur} پسندیدہ سے ہٹائیں`}
                      >
                        <Heart size={17} fill="currentColor" />
                      </button>
                      <button type="button" className="fav-card-play ur-text" onClick={() => onPlaySurah(s.n)}>
                        <Play size={12} fill="currentColor" /> تلاوت سنیں
                      </button>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="fav-empty ur-text glass-panel-soft sharp-box">
                  <Heart size={26} />
                  <span>ابھی کوئی پسندیدہ سورۃ نہیں۔ نیچے فہرست میں دل کے نشان سے شامل کریں، یا ان میں سے چنیں:</span>
                  <div className="fav-suggest">
                    {DEFAULT_FAVORITES.map((n) => (
                      <button key={n} type="button" className="glass-tag sharp-box ur-text" onClick={() => toggleFav(n)}>
                        {surahMap.get(n)?.urShort}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="section-mini-title ur-text">
                <Plus size={13} /> سورتیں شامل کریں
              </div>
              <div className="search-input-box glass-field">
                <Search size={15} className="search-box-icon" />
                <input
                  type="text"
                  inputMode="search"
                  enterKeyHint="search"
                  autoComplete="off"
                  spellCheck={false}
                  className="search-input ur-text"
                  placeholder="سورۃ کا نام یا نمبر لکھیں۔۔۔"
                  value={favQuery}
                  onChange={(e) => setFavQuery(e.target.value)}
                />
              </div>
              <div className="result-list">
                {filteredSurahsForFav.map((s) => {
                  const isFav = favorites.includes(s.n);
                  return (
                    <button
                      key={s.n}
                      type="button"
                      aria-pressed={isFav}
                      className={`surah-list-row fav-pick-row glass-panel-soft ${isFav ? 'fav-pick-active' : ''}`}
                      onClick={() => toggleFav(s.n)}
                    >
                      <span className="idx-num">{toUrduDigits(s.n)}</span>
                      <div className="idx-mid">
                        <span className="ur-text idx-ur">{s.ur}</span>
                        <span className="idx-sub"><bdi>{s.roman}</bdi> • {toUrduDigits(s.ac)} آیات</span>
                      </div>
                      <span className="ar-text idx-ar">{s.arShort}</span>
                      <span className={`fav-toggle-heart ${isFav ? 'fav-active' : ''}`}>
                        <Heart size={18} fill={isFav ? 'currentColor' : 'none'} />
                      </span>
                    </button>
                  );
                })}
                {filteredSurahsForFav.length === 0 && (
                  <div className="empty-state ur-text">”{favQuery.trim()}“ نام کی کوئی سورۃ نہیں ملی۔</div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
