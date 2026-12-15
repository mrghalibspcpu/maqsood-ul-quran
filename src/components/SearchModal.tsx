import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Loader2, Search, Sparkles, Trash2, X } from 'lucide-react';
import { FAMOUS_AYAHS, normalizeForSearch, toUrduDigits } from '../lib/constants';
import { loadSearchIndex } from '../lib/dataLoader';
import type { SajdahInfo, SearchIndexTuple, SurahMeta } from '../types/quran';

interface SearchModalProps {
  surahs: SurahMeta[];
  sajdahs: SajdahInfo[];
  recentSearches: string[];
  onAddRecent: (q: string) => void;
  onClearRecent: () => void;
  onSelectResult: (surah: number, ayah?: number) => void;
  onClose: () => void;
}

type SearchTab = 'all' | 'surahs' | 'urdu' | 'arabic' | 'sajdah';

export const SearchModal: React.FC<SearchModalProps> = ({
  surahs,
  sajdahs,
  recentSearches,
  onAddRecent,
  onClearRecent,
  onSelectResult,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<SearchTab>('all');
  const [indexData, setIndexData] = useState<SearchIndexTuple[] | null>(null);
  const [loadingIndex, setLoadingIndex] = useState(false);

  // Lazy-load 6,236-ayah search index only when user opens Search
  useEffect(() => {
    let active = true;
    setLoadingIndex(true);
    loadSearchIndex()
      .then((rows) => {
        if (!active) return;
        setIndexData(rows);
        setLoadingIndex(false);
      })
      .catch(() => {
        if (active) setLoadingIndex(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const surahMap = useMemo(() => {
    const m = new Map<number, SurahMeta>();
    surahs.forEach((s) => m.set(s.n, s));
    return m;
  }, [surahs]);

  const trimmed = query.trim();
  const normQuery = useMemo(() => normalizeForSearch(trimmed), [trimmed]);

  // Fast Surah matches
  const surahMatches = useMemo(() => {
    if (!trimmed) return [];
    const numMatch = /^\d+$/.test(trimmed) ? Number(trimmed) : null;
    const rawLower = trimmed.toLowerCase();
    return surahs.filter((s) => {
      if (numMatch !== null && s.n === numMatch) return true;
      if (normalizeForSearch(s.ur).includes(normQuery)) return true;
      if (normalizeForSearch(s.ar).includes(normQuery)) return true;
      if (s.roman.toLowerCase().includes(rawLower)) return true;
      if (s.aliases.toLowerCase().includes(rawLower)) return true;
      return false;
    });
  }, [normQuery, surahs, trimmed]);

  // Check Surah:Ayah direct jump e.g. "2:255" or "56 10"
  const directRef = useMemo(() => {
    const m = trimmed.match(/^(\d{1,3})\s*[:\-/]\s*(\d{1,3})$/);
    if (!m) return null;
    const s = Number(m[1]);
    const a = Number(m[2]);
    const meta = surahMap.get(s);
    if (!meta || a < 1 || a > meta.ac) return null;
    return { surah: s, ayah: a, meta };
  }, [surahMap, trimmed]);

  // Ayah search results (capped at 60 for snappy rendering)
  const ayahMatches = useMemo(() => {
    if (!indexData || normQuery.length < 2) return [];
    if (tab === 'surahs' || tab === 'sajdah') return [];
    const hits: Array<{ surah: number; ayah: number; para: number; ar: string; ur: string; matchedIn: 'ar' | 'ur' }> = [];
    for (let i = 0; i < indexData.length; i++) {
      const [sn, an, pn, ar, ur] = indexData[i];
      let matched: 'ar' | 'ur' | null = null;
      if ((tab === 'all' || tab === 'urdu') && normalizeForSearch(ur).includes(normQuery)) {
        matched = 'ur';
      } else if ((tab === 'all' || tab === 'arabic') && normalizeForSearch(ar).includes(normQuery)) {
        matched = 'ar';
      }
      if (matched) {
        hits.push({ surah: sn, ayah: an, para: pn, ar, ur, matchedIn: matched });
        if (hits.length >= 60) break;
      }
    }
    return hits;
  }, [indexData, normQuery, tab]);

  const handleOpen = (surah: number, ayah?: number) => {
    if (trimmed.length >= 2) onAddRecent(trimmed);
    onSelectResult(surah, ayah);
  };

  return (
    <div className="modal-backdrop full-sheet-backdrop" onClick={onClose}>
      <div className="full-sheet glass-popover" onClick={(e) => e.stopPropagation()}>
        {/* Search Header */}
        <div className="search-modal-header">
          <div className="search-input-box">
            <Search size={18} className="search-box-icon" />
            <input
              type="text"
              className="search-input ur-text"
              placeholder="سورۃ، نمبر (2:255)، اردو یا عربی تلاش کریں۔۔۔"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
            {query && (
              <button type="button" className="clear-input-btn" onClick={() => setQuery('')}>
                <X size={16} />
              </button>
            )}
          </div>
          <button type="button" className="reader-icon-btn" onClick={onClose} aria-label="بند کریں">
            <X size={20} />
          </button>
        </div>

        {/* Filter Chips */}
        <div className="chip-row scroll-x">
          {[
            { id: 'all' as const, label: 'سب' },
            { id: 'surahs' as const, label: 'سورتیں' },
            { id: 'urdu' as const, label: 'اردو ترجمہ' },
            { id: 'arabic' as const, label: 'عربی متن' },
            { id: 'sajdah' as const, label: 'سجدہ آیات' },
          ].map((c) => (
            <button
              key={c.id}
              type="button"
              className={`mode-chip ur-text ${tab === c.id ? 'mode-chip-active' : ''}`}
              onClick={() => setTab(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="sheet-scroll">
          {/* Direct Reference Jump */}
          {directRef && (
            <button
              type="button"
              className="direct-ref-card glass-panel-soft"
              onClick={() => handleOpen(directRef.surah, directRef.ayah)}
            >
              <span className="ur-text">
                براہِ راست جائیں: {directRef.meta.ur} — آیت {toUrduDigits(directRef.ayah)}
              </span>
              <span className="ar-text">{directRef.meta.ar}</span>
            </button>
          )}

          {/* Sajdah tab */}
          {tab === 'sajdah' && (
            <div className="result-list">
              <div className="section-mini-title ur-text">واجب سجدہ تلاوت کی ۱۴ آیات</div>
              {sajdahs.map((sj) => (
                <button
                  key={sj.sajdahNumber}
                  type="button"
                  className="result-card glass-panel-soft"
                  onClick={() => handleOpen(sj.surah, sj.ayah)}
                >
                  <div className="result-top">
                    <span className="sajdah-badge ur-text">
                      <Sparkles size={11} /> سجدہ {toUrduDigits(sj.sajdahNumber)}
                    </span>
                    <span className="result-ref ur-text">
                      {sj.surahNameUr} • آیت {toUrduDigits(sj.ayah)} • پارہ {toUrduDigits(sj.para)}
                    </span>
                  </div>
                  <div className="result-ar ar-text">{sj.ar}</div>
                  <div className="result-ur ur-text">{sj.ur}</div>
                </button>
              ))}
            </div>
          )}

          {/* Empty Query: Show Recent Searches + Famous Ayahs */}
          {!trimmed && tab !== 'sajdah' && (
            <div className="search-empty-guide">
              {recentSearches.length > 0 && (
                <div className="guide-block">
                  <div className="guide-head">
                    <span className="section-mini-title ur-text">
                      <Clock size={13} /> حالیہ تلاش
                    </span>
                    <button type="button" className="caption-action ur-text" onClick={onClearRecent}>
                      <Trash2 size={12} /> صاف کریں
                    </button>
                  </div>
                  <div className="tag-cloud">
                    {recentSearches.map((r) => (
                      <button key={r} type="button" className="glass-tag ur-text" onClick={() => setQuery(r)}>
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="guide-block">
                <div className="section-mini-title ur-text">مشہور آیات و دعائیں</div>
                <div className="tag-cloud">
                  {FAMOUS_AYAHS.map((fa) => (
                    <button
                      key={`${fa.surah}:${fa.ayah}`}
                      type="button"
                      className="glass-tag ur-text"
                      onClick={() => handleOpen(fa.surah, fa.ayah)}
                    >
                      {fa.labelUr} ({toUrduDigits(fa.surah)}:{toUrduDigits(fa.ayah)})
                    </button>
                  ))}
                </div>
              </div>

              <div className="search-tip ur-text">
                {loadingIndex ? (
                  <>
                    <Loader2 size={14} className="spin" /> ۶,۲۳۶ آیات کا آف لائن انڈیکس تیار ہو رہا ہے۔۔۔
                  </>
                ) : (
                  'مشورہ: اعراب کے بغیر عربی یا سادہ اردو الفاظ لکھیں، مثلاً "رحمت"، "صبر"، "الصلاة"، "yaseen"، یا "2:255"'
                )}
              </div>
            </div>
          )}

          {/* Surah Matches */}
          {trimmed && tab !== 'sajdah' && (tab === 'all' || tab === 'surahs') && surahMatches.length > 0 && (
            <div className="result-list">
              <div className="section-mini-title ur-text">
                سورتیں ({toUrduDigits(surahMatches.length)})
              </div>
              {surahMatches.slice(0, 12).map((s) => (
                <button
                  key={s.n}
                  type="button"
                  className="result-surah-card glass-panel-soft"
                  onClick={() => handleOpen(s.n)}
                >
                  <span className="idx-num">{toUrduDigits(s.n)}</span>
                  <div className="idx-mid">
                    <span className="ur-text idx-ur">{s.ur}</span>
                    <span className="idx-sub">
                      {s.roman} • {toUrduDigits(s.ac)} آیات • پارہ {toUrduDigits(s.paras[0])}
                    </span>
                  </div>
                  <span className="ar-text idx-ar">{s.arShort}</span>
                </button>
              ))}
            </div>
          )}

          {/* Ayah Matches */}
          {trimmed && tab !== 'sajdah' && tab !== 'surahs' && (
            <div className="result-list">
              {loadingIndex ? (
                <div className="reader-center-msg">
                  <Loader2 size={22} className="spin" />
                  <span className="ur-text">تلاش انڈیکس لوڈ ہو رہا ہے۔۔۔</span>
                </div>
              ) : ayahMatches.length > 0 ? (
                <>
                  <div className="section-mini-title ur-text">
                    آیات کے نتائج ({toUrduDigits(ayahMatches.length)}
                    {ayahMatches.length >= 60 ? '+' : ''})
                  </div>
                  {ayahMatches.map((hit) => {
                    const sm = surahMap.get(hit.surah);
                    return (
                      <button
                        key={`${hit.surah}:${hit.ayah}`}
                        type="button"
                        className="result-card glass-panel-soft"
                        onClick={() => handleOpen(hit.surah, hit.ayah)}
                      >
                        <div className="result-top">
                          <span className="ayah-num-badge">
                            {toUrduDigits(hit.surah)}:{toUrduDigits(hit.ayah)}
                          </span>
                          <span className="result-ref ur-text">
                            {sm?.ur} • پارہ {toUrduDigits(hit.para)}
                          </span>
                        </div>
                        <div className="result-ar ar-text">{hit.ar}</div>
                        <div className="result-ur ur-text">{hit.ur}</div>
                      </button>
                    );
                  })}
                </>
              ) : (
                surahMatches.length === 0 && (
                  <div className="empty-state ur-text">
                    "{trimmed}" کے لیے کوئی نتیجہ نہیں ملا۔ کوئی اور لفظ لکھ کر آزمائیں۔
                  </div>
                )
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
