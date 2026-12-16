import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Clock,
  Loader2,
  Play,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  FAMOUS_SEARCH_SHORTCUTS,
  expandTokenVariants,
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
  onPlayResult: (surah: number, ayah: number) => void;
  onClose: () => void;
}

type SearchTab = 'all' | 'urdu' | 'arabic' | 'surahs' | 'sajdah';

interface ScoredHit {
  row: PreparedSearchRow;
  score: number;
  matchedCount: number;
  isPartial: boolean;
}

const QUICK_URDU_TOPICS = ['رحمت', 'صبر', 'نماز', 'جنت', 'توبہ', 'شکر', 'دعا', 'والدین', 'رزق', 'مغفرت'];

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderHighlighted(text: string, terms: string[]): React.ReactNode {
  if (terms.length === 0) return text;
  const unique = Array.from(
    new Set(terms.map((t) => t.trim()).filter((t) => t.length >= 2)),
  ).slice(0, 8);
  if (unique.length === 0) return text;
  try {
    const pattern = new RegExp(`(${unique.map(escapeRegex).join('|')})`, 'gi');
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
  onPlayResult,
  onClose,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [tab, setTab] = useState<SearchTab>('all');
  const [surahFilter, setSurahFilter] = useState<number>(0);
  const [exactPhrase, setExactPhrase] = useState(false);
  const [limit, setLimit] = useState(60);
  const [indexData, setIndexData] = useState<PreparedSearchRow[] | null>(null);
  const [loadingIndex, setLoadingIndex] = useState(false);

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

  // Safe delayed focus so Android WebView always opens keyboard & accepts typing cleanly
  useEffect(() => {
    const t = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 80);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    setLimit(60);
  }, [deferredQuery, tab, surahFilter, exactPhrase]);

  const surahMap = useMemo(() => {
    const m = new Map<number, SurahMeta>();
    surahs.forEach((s) => m.set(s.n, s));
    return m;
  }, [surahs]);

  const trimmed = deferredQuery.trim();
  const normQuery = useMemo(() => normalizeForSearch(trimmed), [trimmed]);
  const rawTokens = useMemo(() => tokenizeSearchQuery(trimmed), [trimmed]);

  // Urdu/Arabic synonym variant expansion (NO Roman Urdu here — Roman is ONLY for Surah names!)
  const tokenGroups = useMemo(
    () => rawTokens.map((tk) => expandTokenVariants(tk)),
    [rawTokens],
  );

  // Highlight terms include raw typed words + expanded Urdu/Arabic variants
  const highlightTerms = useMemo(() => {
    const set = new Set<string>();
    trimmed.split(/\s+/).forEach((w) => {
      if (w.length >= 2) set.add(w);
    });
    tokenGroups.forEach((grp) => grp.forEach((v) => set.add(v)));
    return Array.from(set);
  }, [tokenGroups, trimmed]);

  // Direct Surah:Ayah reference jump (e.g. 2:255, 56 10, 36-12)
  const directRef = useMemo(() => {
    const m = trimmed.match(/^(\d{1,3})\s*[:\-/\s]\s*(\d{1,3})$/);
    if (!m) return null;
    const s = Number(m[1]);
    const a = Number(m[2]);
    const meta = surahMap.get(s);
    if (!meta || a < 1 || a > meta.ac) return null;
    return { surah: s, ayah: a, meta };
  }, [surahMap, trimmed]);

  // Urdu-only famous phrase shortcut lookup (e.g. آیت الکرسی -> 2:255)
  const aliasShortcutHits = useMemo(() => {
    if (!normQuery || /^[a-z0-9\s]+$/i.test(trimmed)) return [];
    return FAMOUS_SEARCH_SHORTCUTS.filter((sc) =>
      sc.terms.some((t) => t === normQuery || (normQuery.length >= 4 && t.includes(normQuery))),
    );
  }, [normQuery, trimmed]);

  // Surah matches (keeps Roman / English Surah name lookup!)
  const surahMatches = useMemo(() => {
    if (!trimmed) return [];
    const numMatch = /^\d+$/.test(trimmed) ? Number(trimmed) : null;
    const rawLower = trimmed.toLowerCase();
    return surahs.filter((s) => {
      if (surahFilter > 0 && s.n !== surahFilter) return false;
      if (numMatch !== null && s.n === numMatch) return true;
      if (normQuery && normalizeForSearch(s.ur).includes(normQuery)) return true;
      if (normQuery && normalizeForSearch(s.ar).includes(normQuery)) return true;
      if (s.roman.toLowerCase().includes(rawLower)) return true;
      if (s.aliases.toLowerCase().includes(rawLower)) return true;
      return false;
    });
  }, [normQuery, surahFilter, surahs, trimmed]);

  // Full 6,236-ayah Quran scan (Arabic matan + Urdu tarjuma — raw + normalized!)
  const { hits, totalHits, showingPartial } = useMemo(() => {
    const isAsciiOnly = /^[a-z\s]+$/i.test(trimmed);
    if (
      !indexData ||
      trimmed.length < 1 ||
      (normQuery.length < 1 && trimmed.length < 1) ||
      isAsciiOnly ||
      tab === 'surahs' ||
      tab === 'sajdah'
    ) {
      return { hits: [] as ScoredHit[], totalHits: 0, showingPartial: false };
    }

    const checkAr = tab === 'all' || tab === 'arabic';
    const checkUr = tab === 'all' || tab === 'urdu';
    const exactOrAll: ScoredHit[] = [];
    const partials: ScoredHit[] = [];

    for (let i = 0; i < indexData.length; i++) {
      const row = indexData[i];
      if (surahFilter > 0 && row.surah !== surahFilter) continue;

      const urOk =
        checkUr && ((normQuery && row.urNorm.includes(normQuery)) || row.ur.includes(trimmed));
      const arOk =
        checkAr && ((normQuery && row.arNorm.includes(normQuery)) || row.ar.includes(trimmed));

      if (urOk || arOk) {
        exactOrAll.push({
          row,
          score: urOk && arOk ? 120 : 100,
          matchedCount: Math.max(1, tokenGroups.length),
          isPartial: false,
        });
        continue;
      }

      if (exactPhrase || tokenGroups.length <= 1) continue;

      let matchedCount = 0;
      let arHits = 0;
      let urHits = 0;
      for (let g = 0; g < tokenGroups.length; g++) {
        const variants = tokenGroups[g];
        let hitUr = false;
        let hitAr = false;
        if (checkUr) {
          for (let v = 0; v < variants.length; v++) {
            if (row.urNorm.includes(variants[v])) {
              hitUr = true;
              break;
            }
          }
        }
        if (checkAr) {
          for (let v = 0; v < variants.length; v++) {
            if (row.arNorm.includes(variants[v])) {
              hitAr = true;
              break;
            }
          }
        }
        if (hitUr || hitAr) {
          matchedCount++;
          if (hitUr) urHits++;
          if (hitAr) arHits++;
        }
      }

      if (matchedCount === tokenGroups.length) {
        const sameLangBonus = urHits === tokenGroups.length || arHits === tokenGroups.length ? 20 : 0;
        exactOrAll.push({
          row,
          score: 60 + sameLangBonus,
          matchedCount,
          isPartial: false,
        });
      } else if (matchedCount >= Math.max(1, Math.ceil(tokenGroups.length * 0.5))) {
        partials.push({
          row,
          score: matchedCount * 10,
          matchedCount,
          isPartial: true,
        });
      }
    }

    if (exactOrAll.length > 0) {
      exactOrAll.sort((a, b) => b.score - a.score || a.row.surah - b.row.surah || a.row.ayah - b.row.ayah);
      return { hits: exactOrAll.slice(0, limit), totalHits: exactOrAll.length, showingPartial: false };
    }

    if (partials.length > 0) {
      partials.sort((a, b) => b.matchedCount - a.matchedCount || a.row.surah - b.row.surah);
      return { hits: partials.slice(0, limit), totalHits: partials.length, showingPartial: true };
    }

    return { hits: [] as ScoredHit[], totalHits: 0, showingPartial: false };
  }, [exactPhrase, indexData, limit, normQuery, surahFilter, tab, tokenGroups, trimmed]);

  const handleOpen = (surah: number, ayah?: number) => {
    if (trimmed.length >= 2) onAddRecent(trimmed);
    onSelectResult(surah, ayah);
  };

  return (
    <div className="modal-backdrop full-sheet-backdrop" onClick={onClose}>
      <div className="full-sheet glass-popover search-studio" onClick={(e) => e.stopPropagation()}>
        {/* Studio Header */}
        <div className="search-studio-top">
          <div className="search-studio-title-row">
            <div className="studio-title-wrap">
              <Search size={16} className="cyan-icon" />
              <span className="ur-text studio-title">تلاشِ قرآن</span>
              {trimmed && !loadingIndex && tab !== 'sajdah' && tab !== 'surahs' && (
                <span className="studio-count-pill sharp-box">
                  {toUrduDigits(hits.length)} / {toUrduDigits(totalHits)}{' '}
                  {showingPartial ? 'قریبی' : 'نتائج'}
                </span>
              )}
              {trimmed && tab === 'surahs' && (
                <span className="studio-count-pill sharp-box">
                  {toUrduDigits(surahMatches.length)} سورتیں
                </span>
              )}
            </div>
            <button type="button" className="reader-icon-btn sharp-box" onClick={onClose} aria-label="بند کریں">
              <X size={18} />
            </button>
          </div>

          <div
            className="search-input-box sharp-box studio-input-box"
            onClick={() => inputRef.current?.focus()}
          >
            <Search size={16} className="search-box-icon" />
            <input
              ref={inputRef}
              type="search"
              inputMode="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              dir="auto"
              className="search-input ur-text"
              placeholder="لفظ، اردو ترجمہ، عربی متن، سورۃ یا حوالہ (2:255)۔۔۔"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
            />
            {query && (
              <button
                type="button"
                className="clear-input-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="صاف کریں"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* Segmented Scope Bar */}
          <div className="studio-segmented" role="tablist">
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
                role="tab"
                aria-selected={tab === c.id}
                className={`seg-btn sharp-box ur-text ${tab === c.id ? 'seg-btn-active' : ''}`}
                onClick={() => setTab(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>

          {/* Compact Filter Toolbar */}
          <div className="studio-filter-bar">
            <button
              type="button"
              className={`mode-chip sharp-box ur-text ${exactPhrase ? 'mode-chip-active' : ''}`}
              onClick={() => setExactPhrase((v) => !v)}
            >
              {exactPhrase ? 'عین عبارت ✓' : 'مکمل قرآن اسکین (متعدد الفاظ)'}
            </button>

            <select
              className="mode-chip sharp-box ur-text search-surah-select"
              value={surahFilter}
              onChange={(e) => setSurahFilter(Number(e.target.value))}
              aria-label="سورۃ فلٹر"
            >
              <option value={0}>تمام ۱۱۴ سورتیں</option>
              {surahs.map((s) => (
                <option key={s.n} value={s.n}>
                  {toUrduDigits(s.n)}. {s.urShort}
                </option>
              ))}
            </select>
          </div>

          {/* Clear Showing / Total Results Counter Bar */}
          {trimmed && !loadingIndex && tab !== 'sajdah' && tab !== 'surahs' && totalHits > 0 && (
            <div className="search-count-summary sharp-box ur-text">
              <span>
                {showingPartial ? 'قریبی ملتے جلتے نتائج:' : 'مکمل قرآن اسکین:'} دکھائے جا رہے ہیں{' '}
                <strong>{toUrduDigits(hits.length)}</strong> از{' '}
                <strong>{toUrduDigits(totalHits)}</strong> نتائج
              </span>
              {surahMatches.length > 0 && tab === 'all' && (
                <span className="summary-surahs">+{toUrduDigits(surahMatches.length)} سورتیں</span>
              )}
            </div>
          )}
        </div>

        {/* Results Stream */}
        <div className="sheet-scroll studio-scroll">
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

          {/* Urdu-only Alias Shortcut */}
          {aliasShortcutHits.length > 0 && (
            <div className="result-list">
              {aliasShortcutHits.map((sc) => {
                const sm = surahMap.get(sc.surah);
                return (
                  <button
                    key={`${sc.surah}:${sc.ayah}`}
                    type="button"
                    className="direct-ref-card sharp-box glass-panel-soft"
                    onClick={() => handleOpen(sc.surah, sc.ayah)}
                  >
                    <span className="ur-text">
                      <Sparkles size={13} className="cyan-icon" /> {sc.labelUr} — {sm?.ur} ({toUrduDigits(sc.surah)}:{toUrduDigits(sc.ayah)})
                    </span>
                    <span className="ar-text">{sm?.arShort}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Sajdah tab */}
          {tab === 'sajdah' && (
            <div className="result-list">
              <div className="section-mini-title ur-text">واجب سجدہ تلاوت کی ۱۴ آیات</div>
              {sajdahs.map((sj) => (
                <div key={sj.sajdahNumber} className="studio-result-card sharp-box glass-panel-soft">
                  <div className="studio-res-head">
                    <span className="sajdah-badge sharp-box ur-text">
                      <Sparkles size={11} /> سجدہ {toUrduDigits(sj.sajdahNumber)}
                    </span>
                    <span className="result-ref ur-text">
                      {sj.surahNameUr} • آیت {toUrduDigits(sj.ayah)} • پارہ {toUrduDigits(sj.para)}
                    </span>
                  </div>
                  <div className="result-ar ar-text">{sj.ar}</div>
                  <div className="result-ur ur-text">{sj.ur}</div>
                  <div className="studio-res-actions">
                    <button
                      type="button"
                      className="res-act-btn sharp-box ur-text"
                      onClick={() => handleOpen(sj.surah, sj.ayah)}
                    >
                      <BookOpen size={12} /> مطالعہ کریں
                    </button>
                    <button
                      type="button"
                      className="res-act-btn sharp-box ur-text"
                      onClick={() => onPlayResult(sj.surah, sj.ayah)}
                    >
                      <Play size={12} /> سنیں
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Empty Query Discovery Screen (NO Roman chips, NO مشہور آیات و دعائیں!) */}
          {!trimmed && tab !== 'sajdah' && (
            <div className="search-empty-guide">
              {recentSearches.length > 0 && (
                <div className="guide-block glass-panel-soft studio-group sharp-box">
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

              <div className="guide-block glass-panel-soft studio-group sharp-box">
                <div className="section-mini-title ur-text">مقبول قرآنی موضوعات</div>
                <div className="tag-cloud">
                  {QUICK_URDU_TOPICS.map((topic) => (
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

              {loadingIndex && (
                <div className="search-tip sharp-box ur-text">
                  <Loader2 size={14} className="spin" /> ۶,۲۳۶ آیات کا مکمل انڈیکس تیار ہو رہا ہے۔۔۔
                </div>
              )}
            </div>
          )}

          {/* Surah Matches (supports Urdu, Arabic & Roman Surah names) */}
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

          {/* Ayah Results */}
          {trimmed && tab !== 'sajdah' && tab !== 'surahs' && (
            <div className="result-list">
              {loadingIndex ? (
                <div className="reader-center-msg">
                  <Loader2 size={22} className="spin" />
                  <span className="ur-text">مکمل قرآن انڈیکس لوڈ ہو رہا ہے۔۔۔</span>
                </div>
              ) : totalHits > 0 ? (
                <>
                  {showingPartial && (
                    <div className="partial-banner sharp-box ur-text">
                      عین مکمل جملہ نہیں ملا، اس لیے قریب ترین ملتے جلتے نتائج دکھائے جا رہے ہیں۔
                    </div>
                  )}

                  {hits.map((h) => {
                    const hit = h.row;
                    const sm = surahMap.get(hit.surah);
                    return (
                      <article
                        key={`${hit.surah}:${hit.ayah}`}
                        className="studio-result-card sharp-box glass-panel-soft"
                      >
                        <div className="studio-res-head">
                          <span className="ayah-num-badge sharp-box">
                            {toUrduDigits(hit.surah)}:{toUrduDigits(hit.ayah)}
                          </span>
                          <span className="result-ref ur-text">
                            {sm?.ur} • پارہ {toUrduDigits(hit.para)}
                          </span>
                        </div>

                        <div className="result-ar ar-text">{renderHighlighted(hit.ar, highlightTerms)}</div>
                        <div className="result-ur ur-text">{renderHighlighted(hit.ur, highlightTerms)}</div>

                        <div className="studio-res-actions">
                          <button
                            type="button"
                            className="res-act-btn sharp-box ur-text"
                            onClick={() => handleOpen(hit.surah, hit.ayah)}
                          >
                            <BookOpen size={12} /> مطالعہ کریں
                          </button>
                          <button
                            type="button"
                            className="res-act-btn sharp-box ur-text"
                            onClick={() => onPlayResult(hit.surah, hit.ayah)}
                          >
                            <Play size={12} /> یہاں سے سنیں
                          </button>
                        </div>
                      </article>
                    );
                  })}

                  {hits.length < totalHits && (
                    <button
                      type="button"
                      className="btn-primary sharp-box ur-text"
                      style={{ width: '100%', padding: '9px' }}
                      onClick={() => setLimit((prev) => prev + 60)}
                    >
                      مزید {toUrduDigits(Math.min(60, totalHits - hits.length))} نتائج دکھائیں (باقی{' '}
                      {toUrduDigits(totalHits - hits.length)})
                    </button>
                  )}
                </>
              ) : (
                surahMatches.length === 0 &&
                aliasShortcutHits.length === 0 && (
                  <div className="empty-state ur-text">
                    "{trimmed}" کے لیے کوئی نتیجہ نہیں ملا۔ اردو یا عربی کا کوئی لفظ، سورۃ کا نام یا حوالہ (مثلاً 2:255) درج کریں۔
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
