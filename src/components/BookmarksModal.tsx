import React, { useMemo, useState } from 'react';
import { Bookmark, Heart, NotebookPen, Trash2, X } from 'lucide-react';
import { toUrduDigits } from '../lib/constants';
import { hapticTap } from '../lib/native';
import type { AyahNote, Bookmark as BookmarkItem, BookmarkColor, SurahMeta } from '../types/quran';

interface BookmarksModalProps {
  initialTab: 'bookmarks' | 'notes' | 'favorites';
  surahs: SurahMeta[];
  favorites: number[];
  bookmarks: BookmarkItem[];
  notes: Record<string, AyahNote>;
  onOpenSurah: (surah: number, ayah?: number) => void;
  onRemoveBookmark: (key: string) => void;
  onDeleteNote: (key: string) => void;
  onToggleFavorite: (surahNum: number) => void;
  onClose: () => void;
}

const COLOR_HEX: Record<BookmarkColor, string> = {
  cyan: '#38bdf8',
  gold: '#fbbf24',
  emerald: '#34d399',
  rose: '#fb7185',
};

export const BookmarksModal: React.FC<BookmarksModalProps> = ({
  initialTab,
  surahs,
  favorites,
  bookmarks,
  notes,
  onOpenSurah,
  onRemoveBookmark,
  onDeleteNote,
  onToggleFavorite,
  onClose,
}) => {
  const [tab, setTab] = useState<'bookmarks' | 'notes' | 'favorites'>(initialTab);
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

  const filteredSurahsForFav = useMemo(() => {
    const q = favQuery.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        String(s.n) === q ||
        s.ur.includes(q) ||
        s.ar.includes(q) ||
        s.roman.toLowerCase().includes(q) ||
        s.aliases.includes(q),
    );
  }, [favQuery, surahs]);

  return (
    <div className="modal-backdrop full-sheet-backdrop" onClick={onClose}>
      <div className="full-sheet glass-popover" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="ur-text modal-title">
            {tab === 'bookmarks' ? 'بک مارکس' : tab === 'notes' ? 'ذاتی نوٹس' : 'پسندیدہ سورتیں منتخب کریں'}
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

          {/* Favorites Manager Tab */}
          {tab === 'favorites' && (
            <>
              <div className="fav-search-wrap">
                <input
                  type="text"
                  className="search-input glass-field ur-text"
                  placeholder="پسندیدہ میں شامل کرنے کے لیے سورۃ تلاش کریں۔۔۔"
                  value={favQuery}
                  onChange={(e) => setFavQuery(e.target.value)}
                />
              </div>
              <p className="fav-hint ur-text">
                منتخب کردہ سورتیں ہوم اسکرین کی قطار ۵ (پسندیدہ سورتیں) میں خودکار ظاہر ہوں گی۔
              </p>
              <div className="result-list">
                {filteredSurahsForFav.map((s) => {
                  const isFav = favorites.includes(s.n);
                  return (
                    <button
                      key={s.n}
                      type="button"
                      className={`surah-list-row fav-pick-row glass-panel-soft ${isFav ? 'fav-pick-active' : ''}`}
                      onClick={() => {
                        void hapticTap('light');
                        onToggleFavorite(s.n);
                      }}
                    >
                      <span className="idx-num">{toUrduDigits(s.n)}</span>
                      <div className="idx-mid">
                        <span className="ur-text idx-ur">{s.ur}</span>
                        <span className="idx-sub">{s.roman} • {toUrduDigits(s.ac)} آیات</span>
                      </div>
                      <span className="ar-text idx-ar">{s.arShort}</span>
                      <span className={`fav-toggle-heart ${isFav ? 'fav-active' : ''}`}>
                        <Heart size={18} fill={isFav ? 'currentColor' : 'none'} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
