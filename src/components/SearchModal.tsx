import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Clock, Loader2, Search, Sparkles, Trash2, X } from 'lucide-react';
import {
  FAMOUS_AYAHS,
  normalizeForSearch,
  toUrduDigits,
  tokenizeSearchQuery,
} from '../lib/constants';
import { loadPreparedSearchIndex, type PreparedSearchRow } from '../lib/dataLoader';
import type { SajdahInfo, SurahMeta } from '../types/quran';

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

const QUICK_TOPICS = ['رحمت', 'صبر', 'نماز', 'جنت', 'توبہ', 'شکر', 'دعا', 'والدین', 'رزق', 'مغفرت'];

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderHighlighted(text: string, rawTerms: string[]): React.ReactNode {
  if (rawTerms.length === 0) return text;
  const cleaned = rawTerms
    .map((t) => t.trim())
    .filter((t) => t.length >= 2)
    .slice(0, 6);
  if (cleaned.length === 0) return text;
  try {
    const pattern = new RegExp(`(${cleaned.map(escapeRegex).join('|')})`, 'gi');
    const parts = text.split(pattern);
    if (parts.length <= 1) return text;
    return parts.map((part, idx) =>
      idx % 2 === 1 ? (
        <mark key={idx} className="search-hl">
          {part}
        </mark>
      ) : (
        part
      ),
    );
  } catch {
    return text;
  }
}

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
  const deferredQuery = useDeferredValue(query);
  const [tab, setTab] = useState<SearchTab>('all');
  const [surahFilter, setSurahFilter] = useState<number>(0); // 0 = all surahs
  const [exactPhrase, setExactPhrase] = useState(false);
  const [limit, setLimit] = useState(80);
  const [indexData, setIndexData] = useState<PreparedSearchRow[] | null>(null);
  const [loadingIndex, setLoadingIndex] = useState(false);

  // Instant load from pre-warmed memory cache
  useEffect(() => {
    let active = true;
    setLoadingIndex(true);
    loadPreparedSearchIndex()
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

  // Reset pagination when query or filters change
  useEffect(() => {
    setLimit(80);
  }, [deferredQuery, tab, surahFilter, exactPhrase]);

  const surahMap = useMemo(() => {
    const m = new Map<number, SurahMeta>();
    surahs.forEach((s) => m.set(s.n, s));
    return m;
  }, [surahs]);

  const trimmed = deferredQuery.trim();
  const normQuery = useMemo(() => normalizeForSearch(trimmed), [trimmed]);
  const tokens = useMemo(() => tokenizeSearchQuery(trimmed), [trimmed]);
  const rawTerms = useMemo(
    () => trimmed.split(/\s+/).filter((t) => t.length >= 2),
    [trimmed],
  );

  // Fast Surah matches
  const surahMatches = useMemo(() => {
    if (!trimmed) return [];
    const numMatch = /^\d+$/.test(trimmed) ? Number(trimmed) : null;
    const rawLower = trimmed.toLowerCase();
    return surahs.filter((s) => {
      if (surahFilter > 0 && s.n !== surahFilter) return false;
      if (numMatch !== null && s.n === numMatch) return true;
      if (normalizeForSearch(s.ur).includes(normQuery)) return true;
      if (normalizeForSearch(s.ar).includes(normQuery)) return true;
      if (s.roman.toLowerCase().includes(rawLower)) return true;
      if (s.aliases.toLowerCase().includes(rawLower)) return true;
      return false;
    });
  }, [normQuery, surahFilter, surahs, trimmed]);

  // Direct Surah:Ayah jump e.g. "2:255" or "56 10" or "36-12"
  const directRef = useMemo(() => {
    const m = trimmed.match(/^(\d{1,3})\s*[:\-/\s]\s*(\d{1,3})$/);
    if (!m) return null;
    const s = Number(m[1]);
    const a = Number(m[2]);
    const meta = surahMap.get(s);
    if (!meta || a < 1 || a > meta.ac) return null;
    return { surah: s, ayah: a, meta };
  }, [surahMap, trimmed]);

  // Powerful multi-word / exact-phrase / Arabic-diacritic-insensitive search across ALL 6,236 ayahs
  const { hits, totalHits } = useMemo(() => {
    if (!indexData || normQuery.length < 1 || tab === 'surahs' || tab === 'sajdah') {
      return { hits: [] as PreparedSearchRow[], totalHits: 0 };
    }
    if (normQuery.length === 1 && tokens.length === 1 && !/^\d+$/.test(trimmed)) {
      return { hits: [] as PreparedSearchRow[], totalHits: 0 };
    }

    const matched: PreparedSearchRow[] = [];
    let total = 0;

    for (let i = 0; i < indexData.length; i++) {
      const row = indexData[i];
      if (surahFilter > 0 && row.surah !== surahFilter) continue;

      let isHit = false;
      const checkAr = tab === 'all' || tab === 'arabic';
      const checkUr = tab === 'all' || tab === 'urdu';

      if (exactPhrase) {
        if (checkUr && row.urNorm.includes(normQuery)) isHit = true;
        else if (checkAr && row.arNorm.includes(normQuery)) isHit = true;
      } else if (tokens.length > 1) {
        // Multi-word AND match across Urdu, Arabic, or combined!
        if (checkUr && tokens.every((tk) => row.urNorm.includes(tk))) {
          isHit = true;
        } else if (checkAr && tokens.every((tk) => row.arNorm.includes(tk))) {
          isHit = true;
        } else if (tab === 'all') {
          isHit = tokens.every((tk) => row.urNorm.includes(tk) || row.arNorm.includes(tk));
        }
      } else {
        if (checkUr && row.urNorm.includes(normQuery)) isHit = true;
        else if (checkAr && row.arNorm.includes(normQuery)) isHit = true;
      }

      if (isHit) {
        total++;
        if (matched.length < limit) {
          matched.push(row);
        }
      }
    }

    return { hits: matched, totalHits: total };
  }, [exactPhrase, indexData, limit, normQuery, surahFilter, tab, tokens, trimmed]);

  const handleOpen = (surah: number, ayah?: number) => {
    if (trimmed.length >= 2) onAddRecent(trimmed);
    onSelectResult(surah, ayah);
  };

  return (
    <div className="modal-backdrop full-sheet-backdrop" onClick={onClose}>
      <div className="full-sheet glass-popover" onClick={(e) => e.stopPropagation()}>
        {/* Search Header */}
        <div className="search-modal-header">
          <div className="search-input-box sharp-box">
            <Search size={17} className="search-box-icon" />
            <input
              type="text"
              className="search-input ur-text"
              placeholder="کوئی بھی لفظ، آیت، موضوع، یا حوالہ (2:255)۔۔۔"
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
          <button type="button" className="reader-icon-btn sharp-box" onClick={onClose} aria-label="بند کریں">
            <X size={19} />
          </button>
        </div>

        {/* Filter Chips */}
        <div className="chip-row scroll-x">
          {[
            { id: 'all' as const, label: 'سب' },
            { id: 'urdu' as const, label: 'اردو' },
            { id: 'arabic' as const, label: 'عربی' },
            { id: 'surahs' as const, label: 'سورتیں' },
            { id: 'sajdah' as const, label: 'سجدہ' },
          ].map((c) => (
            <button
              key={c.id}
              type="button"
              className={`mode-chip sharp-box ur-text ${tab === c.id ? 'mode-chip-active' : ''}`}
              onClick={() => setTab(c.id)}
            >
              {c.label}
            </button>
          ))}

          <button
            type="button"
            className={`mode-chip sharp-box ur-text ${exactPhrase ? 'mode-chip-active' : ''}`}
            onClick={() => setExactPhrase((v) => !v)}
            title="عین مطابق جملہ تلاش کریں"
          >
            {exactPhrase ? 'عین عبارت ✓' : 'تمام الفاظ'}
          </button>

          <select
            className="mode-chip sharp-box ur-text search-surah-select"
            value={surahFilter}
            onChange={(e) => setSurahFilter(Number(e.target.value))}
            aria-label="سورۃ فلٹر"
          >
            <option value={0}>تمام سورتیں</option>
            {surahs.map((s) => (
              <option key={s.n} value={s.n}>
                {toUrduDigits(s.n)}. {s.urShort}
              </option>
            ))}
          </select>
        </div>

        <div className="sheet-scroll">
          {/* Direct Reference Jump */}
          {directRef && (
            <button
              type="button"
              className="direct-ref-card sharp-box glass-panel-soft"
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
                  className="result-card sharp-box glass-panel-soft"
                  onClick={() => handleOpen(sj.surah, sj.ayah)}
                >
                  <div className="result-top">
                    <span className="sajdah-badge sharp-box ur-text">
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

          {/* Empty Query: Recent Searches + Topics + Famous Ayahs */}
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
                      <button
                        key={r}
                        type="button"
                        className="glass-tag sharp-box ur-text"
                        onClick={() => setQuery(r)}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="guide-block">
                <div className="section-mini-title ur-text">مقبول قرآنی موضوعات</div>
                <div className="tag-cloud">
                  {QUICK_TOPICS.map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      className="glass-tag sharp-box ur-text"
                      onClick={() => setQuery(topic)}
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              </div>

              <div className="guide-block">
                <div className="section-mini-title ur-text">مشہور آیات و دعائیں</div>
                <div className="tag-cloud">
                  {FAMOUS_AYAHS.map((fa) => (
                    <button
                      key={`${fa.surah}:${fa.ayah}`}
                      type="button"
                      className="glass-tag sharp-box ur-text"
                      onClick={() => handleOpen(fa.surah, fa.ayah)}
                    >
                      {fa.labelUr} ({toUrduDigits(fa.surah)}:{toUrduDigits(fa.ayah)})
                    </button>
                  ))}
                </div>
              </div>

              <div className="search-tip sharp-box ur-text">
                {loadingIndex ? (
                  <>
                    <Loader2 size={14} className="spin" /> ۶,۲۳۶ آیات کا تیز رفتار انڈیکس تیار ہو رہا ہے۔۔۔
                  </>
                ) : (
                  'مشورہ: اعراب کے بغیر عربی، ایک یا متعدد اردو الفاظ (مثلاً "صبر شکر"، "نماز زکوۃ")، رومن نام ("yaseen") یا "2:255" لکھیں۔'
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
                  className="result-surah-card sharp-box glass-panel-soft"
                  onClick={() => handleOpen(s.n)}
                >
                  <span className="idx-num sharp-box">{toUrduDigits(s.n)}</span>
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
              ) : totalHits > 0 ? (
                <>
                  <div className="section-mini-title ur-text">
                    کل نتائج: {toUrduDigits(totalHits)} آیات
                    {surahFilter > 0 && surahMap.get(surahFilter)
                      ? ` (${surahMap.get(surahFilter)?.urShort})`
                      : ''}
                  </div>
                  {hits.map((hit) => {
                    const sm = surahMap.get(hit.surah);
                    return (
                      <button
                        key={`${hit.surah}:${hit.ayah}`}
                        type="button"
                        className="result-card sharp-box glass-panel-soft"
                        onClick={() => handleOpen(hit.surah, hit.ayah)}
                      >
                        <div className="result-top">
                          <span className="ayah-num-badge sharp-box">
                            {toUrduDigits(hit.surah)}:{toUrduDigits(hit.ayah)}
                          </span>
                          <span className="result-ref ur-text">
                            {sm?.ur} • پارہ {toUrduDigits(hit.para)}
                          </span>
                        </div>
                        <div className="result-ar ar-text">{renderHighlighted(hit.ar, rawTerms)}</div>
                        <div className="result-ur ur-text">{renderHighlighted(hit.ur, rawTerms)}</div>
                      </button>
                    );
                  })}

                  {hits.length < totalHits && (
                    <button
                      type="button"
                      className="btn-primary sharp-box ur-text"
                      style={{ width: '100%', padding: '9px' }}
                      onClick={() => setLimit((prev) => prev + 80)}
                    >
                      مزید {toUrduDigits(Math.min(80, totalHits - hits.length))} نتائج دکھائیں (باقی {toUrduDigits(totalHits - hits.length)})
                    </button>
                  )}
                </>
              ) : (
                surahMatches.length === 0 && (
                  <div className="empty-state ur-text">
                    "{trimmed}" کے لیے کوئی نتیجہ نہیں ملا۔ "تمام الفاظ" یا کوئی مختصر لفظ لکھ کر آزمائیں۔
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
