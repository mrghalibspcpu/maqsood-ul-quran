import React, { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Clock,
  CornerDownLeft,
  Loader2,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { FAMOUS_SEARCH_SHORTCUTS, toUrduDigits } from '../lib/constants';
import { loadSearchEngine } from '../lib/dataLoader';
import {
  highlightParts,
  isRomanQuery,
  normalizePhrase,
  parseReference,
  relatedTopics,
  searchAyahs,
  searchSurahs,
  spellingSuggestions,
  type SearchEngine,
  type SearchHit,
  type SearchLang,
  type SearchOutcome,
} from '../lib/search';
import type { SajdahInfo, SurahMeta } from '../types/quran';

interface SearchModalProps {
  surahs: SurahMeta[];
  sajdahs: SajdahInfo[];
  recentSearches: string[];
  /** Restore the previous query, results and scroll position (coming back from the reader). */
  resume: boolean;
  onAddRecent: (q: string) => void;
  onClearRecent: () => void;
  onSelectResult: (surah: number, ayah?: number) => void;
  onPlayResult: (surah: number, ayah: number) => void;
  onClose: () => void;
}

type SearchTab = 'all' | 'urdu' | 'arabic' | 'surahs' | 'sajdah';

const PAGE = 30;
const QUICK_URDU_TOPICS = ['رحمت', 'صبر', 'نماز', 'جنت', 'توبہ', 'شکر', 'دعا', 'والدین', 'رزق', 'مغفرت'];
const TABS: Array<{ id: SearchTab; label: string }> = [
  { id: 'all', label: 'سب' },
  { id: 'urdu', label: 'اردو' },
  { id: 'arabic', label: 'عربی' },
  { id: 'surahs', label: 'سورتیں' },
  { id: 'sajdah', label: 'سجدہ' },
];
const TAB_LANGS: Record<SearchTab, SearchLang[]> = {
  all: ['ur', 'ar'],
  urdu: ['ur'],
  arabic: ['ar'],
  surahs: [],
  sajdah: ['ur', 'ar'],
};
const SHORTCUTS = FAMOUS_SEARCH_SHORTCUTS.map((sc) => ({ ...sc, terms: sc.terms.map(normalizePhrase) }));

interface SearchSession {
  query: string;
  tab: SearchTab;
  surahFilter: number;
  exactPhrase: boolean;
  limit: number;
  showRelated: boolean;
  scrollTop: number;
}

const FRESH_SESSION: SearchSession = {
  query: '',
  tab: 'all',
  surahFilter: 0,
  exactPhrase: false,
  limit: PAGE,
  showRelated: false,
  scrollTop: 0,
};
let lastSession: SearchSession = FRESH_SESSION;

const Highlighted: React.FC<{ engine: SearchEngine; lang: SearchLang; text: string; matched: Set<number> }> = ({
  engine,
  lang,
  text,
  matched,
}) => (
  <>
    {highlightParts(engine, lang, text, matched).map((part, i) =>
      part.hit ? (
        <mark key={i} className="search-hl">
          {part.text}
        </mark>
      ) : (
        <React.Fragment key={i}>{part.text}</React.Fragment>
      ),
    )}
  </>
);

interface AyahResultProps {
  hit: SearchHit;
  engine: SearchEngine;
  matched: SearchOutcome['matched'];
  surah?: SurahMeta;
  onOpen: (surah: number, ayah: number) => void;
  onPlay: (surah: number, ayah: number) => void;
}

const AyahResult = React.memo<AyahResultProps>(({ hit: { row }, engine, matched, surah, onOpen, onPlay }) => (
  <article className="studio-result-card sharp-box glass-panel-soft">
    <button type="button" className="studio-res-body" onClick={() => onOpen(row.surah, row.ayah)}>
      <span className="studio-res-head">
        <span className="result-ref ur-text">
          {surah?.ur} • آیت {toUrduDigits(row.ayah)} • پارہ {toUrduDigits(row.para)}
        </span>
        <span className="ayah-num-badge sharp-box" dir="ltr">
          {toUrduDigits(row.surah)}:{toUrduDigits(row.ayah)}
        </span>
      </span>
      <span className="result-ar ar-text">
        <Highlighted engine={engine} lang="ar" text={row.ar} matched={matched.ar} />
      </span>
      <span className="result-ur ur-text">
        <Highlighted engine={engine} lang="ur" text={row.ur} matched={matched.ur} />
      </span>
    </button>
    <div className="studio-res-actions">
      <button type="button" className="res-act-btn sharp-box ur-text" onClick={() => onOpen(row.surah, row.ayah)}>
        <BookOpen size={12} /> مطالعہ کریں
      </button>
      <button type="button" className="res-act-btn sharp-box ur-text" onClick={() => onPlay(row.surah, row.ayah)}>
        <Play size={12} /> یہاں سے سنیں
      </button>
    </div>
  </article>
));
AyahResult.displayName = 'AyahResult';

export const SearchModal: React.FC<SearchModalProps> = ({
  surahs,
  sajdahs,
  recentSearches,
  resume,
  onAddRecent,
  onClearRecent,
  onSelectResult,
  onPlayResult,
  onClose,
}) => {
  const [initial] = useState<SearchSession>(() => (resume ? lastSession : FRESH_SESSION));
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const moreRef = useRef<HTMLButtonElement | null>(null);
  const [query, setQuery] = useState(initial.query);
  const deferredQuery = useDeferredValue(query);
  const [tab, setTab] = useState<SearchTab>(initial.tab);
  const [surahFilter, setSurahFilter] = useState(initial.surahFilter);
  const [exactPhrase, setExactPhrase] = useState(initial.exactPhrase);
  const [limit, setLimit] = useState(initial.limit);
  const [showRelated, setShowRelated] = useState(initial.showRelated);
  const [engine, setEngine] = useState<SearchEngine | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoadFailed(false);
    loadSearchEngine()
      .then((e) => active && setEngine(e))
      .catch(() => active && setLoadFailed(true));
    return () => {
      active = false;
    };
  }, [attempt]);

  // Slightly delayed so Android WebView reliably opens the keyboard
  useEffect(() => {
    if (resume) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 80);
    return () => window.clearTimeout(t);
  }, [resume]);

  // Every new search starts from the first result
  const searchKey = `${deferredQuery.trim()}|${tab}|${surahFilter}|${exactPhrase}`;
  const lastKeyRef = useRef(searchKey);
  useEffect(() => {
    if (lastKeyRef.current === searchKey) return;
    lastKeyRef.current = searchKey;
    setLimit(PAGE);
    setShowRelated(false);
    scrollRef.current?.scrollTo({ top: 0 });
  }, [searchKey]);

  // Remember everything so returning from the reader continues right here
  useEffect(() => {
    lastSession = { ...lastSession, query, tab, surahFilter, exactPhrase, limit, showRelated };
  }, [exactPhrase, limit, query, showRelated, surahFilter, tab]);

  const restoredRef = useRef(!resume);
  useLayoutEffect(() => {
    if (restoredRef.current || !engine) return;
    restoredRef.current = true;
    scrollRef.current?.scrollTo({ top: initial.scrollTop });
  }, [engine, initial.scrollTop]);

  const surahMap = useMemo(() => new Map(surahs.map((s) => [s.n, s])), [surahs]);

  const trimmed = deferredQuery.trim();
  const roman = isRomanQuery(trimmed);

  const reference = useMemo(
    () => (trimmed ? parseReference(trimmed, surahs, engine) : null),
    [engine, surahs, trimmed],
  );

  const shortcuts = useMemo(() => {
    const q = trimmed && !roman ? normalizePhrase(trimmed) : '';
    if (!q) return [];
    return SHORTCUTS.filter((sc) => sc.terms.some((t) => t === q || (q.length >= 5 && t.startsWith(q))));
  }, [roman, trimmed]);

  const surahMatches = useMemo(() => (trimmed ? searchSurahs(surahs, trimmed) : []), [surahs, trimmed]);

  const outcome = useMemo<SearchOutcome | null>(() => {
    if (!engine || !trimmed || roman || tab === 'surahs' || /^[\d۰-۹٠-٩\s:.,،/-]+$/.test(trimmed)) return null;
    return searchAyahs(engine, trimmed, {
      langs: TAB_LANGS[tab],
      surah: tab === 'sajdah' ? 0 : surahFilter,
      phraseOnly: exactPhrase,
    });
  }, [engine, exactPhrase, roman, surahFilter, tab, trimmed]);

  const topics = useMemo(
    () => (engine && trimmed && !roman ? relatedTopics(engine, trimmed) : []),
    [engine, roman, trimmed],
  );

  const totalHits = outcome?.hits.length ?? 0;
  const relatedHits = outcome?.related ?? [];
  const visibleHits = useMemo(() => {
    if (!outcome) return [];
    return (showRelated ? [...outcome.hits, ...outcome.related] : outcome.hits).slice(0, limit);
  }, [limit, outcome, showRelated]);
  const available = totalHits + (showRelated ? relatedHits.length : 0);

  const suggestions = useMemo(
    () =>
      engine && outcome && (totalHits === 0 || outcome.loose)
        ? spellingSuggestions(engine, trimmed, TAB_LANGS[tab])
        : [],
    [engine, outcome, tab, totalHits, trimmed],
  );

  const visibleSajdahs = useMemo(() => {
    if (!trimmed) return sajdahs;
    if (/^\d+$/.test(trimmed)) return sajdahs.filter((sj) => sj.sajdahNumber === Number(trimmed));
    const found = new Set(
      [...(outcome?.hits ?? []), ...(outcome?.related ?? [])].map((h) => `${h.row.surah}:${h.row.ayah}`),
    );
    const named = new Set(surahMatches.map((s) => s.n));
    return sajdahs.filter((sj) => found.has(`${sj.surah}:${sj.ayah}`) || named.has(sj.surah));
  }, [outcome, sajdahs, surahMatches, trimmed]);

  // Load the next results automatically while scrolling
  useEffect(() => {
    const el = moreRef.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setLimit((n) => n + PAGE);
      },
      { root: scrollRef.current, rootMargin: '500px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [available, visibleHits.length]);

  const syncQuery = (e: React.SyntheticEvent<HTMLInputElement>) => setQuery(e.currentTarget.value);

  const pickQuery = (q: string) => {
    setQuery(q);
    inputRef.current?.blur();
  };

  const handleOpen = useCallback(
    (surah: number, ayah?: number) => {
      const q = lastSession.query.trim();
      if (q.length >= 2) onAddRecent(q);
      lastSession = { ...lastSession, scrollTop: scrollRef.current?.scrollTop ?? 0 };
      onSelectResult(surah, ayah);
    },
    [onAddRecent, onSelectResult],
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (q.length >= 2) onAddRecent(q);
    // Closing the keyboard reveals the full result list
    inputRef.current?.blur();
  };

  const isAyahTab = tab !== 'surahs' && tab !== 'sajdah';
  const waiting = Boolean(trimmed) && !engine && !loadFailed && tab !== 'surahs' && !roman;
  const showSurahs =
    trimmed !== '' &&
    surahMatches.length > 0 &&
    (tab === 'all' || tab === 'surahs' || (isAyahTab && !waiting && totalHits === 0));
  const nothingFound =
    trimmed !== '' &&
    !waiting &&
    !loadFailed &&
    tab !== 'sajdah' &&
    totalHits === 0 &&
    surahMatches.length === 0 &&
    shortcuts.length === 0 &&
    !reference;
  const narrowed = tab !== 'all' || surahFilter > 0 || exactPhrase;

  return (
    <div className="modal-backdrop full-sheet-backdrop" onClick={onClose}>
      <div className="full-sheet glass-popover search-studio" onClick={(e) => e.stopPropagation()}>
        <div className="search-studio-top">
          <div className="search-studio-title-row">
            <div className="studio-title-wrap">
              <Search size={16} className="cyan-icon" />
              <span className="ur-text studio-title">تلاشِ قرآن</span>
            </div>
            <button type="button" className="reader-icon-btn sharp-box" onClick={onClose} aria-label="بند کریں">
              <X size={18} />
            </button>
          </div>

          <form className="search-input-box sharp-box studio-input-box" action="#" role="search" onSubmit={submit}>
            <Search size={16} className="search-box-icon" onClick={() => inputRef.current?.focus()} />
            <input
              ref={inputRef}
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              dir="auto"
              className="search-input ur-text"
              placeholder="لفظ، ترجمہ، عربی متن، سورۃ یا ۲:۲۵۵"
              aria-label="قرآن میں تلاش کریں"
              value={query}
              onChange={syncQuery}
              onCompositionEnd={syncQuery}
              onKeyUp={syncQuery}
            />
            {query && (
              <button
                type="button"
                className="clear-input-btn"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="صاف کریں"
              >
                <X size={17} />
              </button>
            )}
          </form>

          <div className="studio-segmented" role="tablist">
            {TABS.map((c) => (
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

          {isAyahTab && (
            <div className="studio-filter-bar">
              <button
                type="button"
                aria-pressed={exactPhrase}
                className={`mode-chip sharp-box ur-text ${exactPhrase ? 'mode-chip-active' : ''}`}
                onClick={() => setExactPhrase((v) => !v)}
              >
                {exactPhrase ? 'صرف عین عبارت ✓' : 'صرف عین عبارت'}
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
          )}

          {isAyahTab && totalHits > 0 && (
            <div className="search-count-summary sharp-box ur-text" role="status">
              {outcome?.partial ? 'قریب ترین آیات:' : 'کل آیات:'} <strong>{toUrduDigits(totalHits)}</strong>
              {tab === 'all' && surahMatches.length > 0 && (
                <span className="summary-surahs"> • سورتیں: {toUrduDigits(surahMatches.length)}</span>
              )}
            </div>
          )}
        </div>

        <div className="sheet-scroll studio-scroll" ref={scrollRef}>
          {reference && reference.kind !== 'invalid' && (
            <button
              type="button"
              className="direct-ref-card sharp-box glass-panel-soft"
              onClick={() => handleOpen(reference.surah.n, reference.ayah)}
            >
              <span className="ur-text direct-ref-label">
                <CornerDownLeft size={14} className="cyan-icon" />
                {reference.kind === 'para' ? `پارہ ${toUrduDigits(reference.para)} کھولیں — ` : 'براہِ راست جائیں: '}
                {reference.surah.ur}، آیت {toUrduDigits(reference.ayah)}
              </span>
              <span className="ar-text">{reference.surah.arShort}</span>
            </button>
          )}
          {reference?.kind === 'invalid' && (
            <div className="partial-banner sharp-box ur-text">
              {reference.surah.ur} میں کل {toUrduDigits(reference.surah.ac)} آیات ہیں، آیت{' '}
              {toUrduDigits(reference.ayah)} موجود نہیں۔
            </div>
          )}

          {shortcuts.map((sc) => {
            const sm = surahMap.get(sc.surah);
            return (
              <button
                key={`${sc.surah}:${sc.ayah}`}
                type="button"
                className="direct-ref-card sharp-box glass-panel-soft"
                onClick={() => handleOpen(sc.surah, sc.ayah)}
              >
                <span className="ur-text direct-ref-label">
                  <Sparkles size={13} className="cyan-icon" /> {sc.labelUr} — {sm?.ur}، آیت {toUrduDigits(sc.ayah)}
                </span>
                <span className="ar-text">{sm?.arShort}</span>
              </button>
            );
          })}

          {loadFailed && tab !== 'surahs' && (
            <div className="empty-state ur-text">
              تلاش کا انڈیکس لوڈ نہیں ہو سکا۔
              <button
                type="button"
                className="btn-primary sharp-box ur-text empty-state-btn"
                onClick={() => setAttempt((n) => n + 1)}
              >
                <RotateCcw size={13} /> دوبارہ کوشش کریں
              </button>
            </div>
          )}

          {waiting && (
            <div className="reader-center-msg">
              <Loader2 size={22} className="spin" />
              <span className="ur-text">۶٬۲۳۶ آیات کا انڈیکس تیار ہو رہا ہے۔۔۔</span>
            </div>
          )}

          {tab === 'sajdah' && !waiting && (
            <div className="result-list">
              <div className="section-mini-title ur-text">
                واجب سجدہ تلاوت کی آیات ({toUrduDigits(visibleSajdahs.length)})
              </div>
              {visibleSajdahs.map((sj) => (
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
              {visibleSajdahs.length === 0 && (
                <div className="empty-state ur-text">سجدہ کی آیات میں ”{trimmed}“ نہیں ملا۔</div>
              )}
            </div>
          )}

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
                        onClick={() => pickQuery(r)}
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
                      onClick={() => pickQuery(topic)}
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {showSurahs && (
            <div className="result-list">
              <div className="section-mini-title ur-text">سورتیں ({toUrduDigits(surahMatches.length)})</div>
              {surahMatches.slice(0, tab === 'surahs' ? 114 : 5).map((s) => (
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
                      <bdi>{s.roman}</bdi> • {toUrduDigits(s.ac)} آیات • پارہ {toUrduDigits(s.paras[0])}
                    </span>
                  </div>
                  <span className="ar-text idx-ar">{s.arShort}</span>
                </button>
              ))}
              {tab === 'all' && surahMatches.length > 5 && (
                <button type="button" className="caption-action ur-text" onClick={() => setTab('surahs')}>
                  تمام {toUrduDigits(surahMatches.length)} سورتیں دیکھیں
                </button>
              )}
            </div>
          )}

          {isAyahTab && topics.length > 0 && (
            <div className="topic-row">
              <span className="section-mini-title ur-text">متعلقہ الفاظ:</span>
              {topics.map((t) => (
                <button key={t} type="button" className="glass-tag sharp-box ur-text" onClick={() => pickQuery(t)}>
                  {t}
                </button>
              ))}
            </div>
          )}

          {isAyahTab && suggestions.length > 0 && (
            <div className="topic-row">
              <span className="section-mini-title ur-text">کیا آپ کا مطلب ہے:</span>
              {suggestions.map((t) => (
                <button key={t} type="button" className="glass-tag sharp-box ur-text" onClick={() => pickQuery(t)}>
                  {t}
                </button>
              ))}
            </div>
          )}

          {isAyahTab && engine && outcome && totalHits > 0 && (
            <div className="result-list">
              {outcome.partial && (
                <div className="partial-banner sharp-box ur-text">
                  تمام الفاظ ایک ساتھ کسی آیت میں نہیں ملے، اس لیے قریب ترین آیات دکھائی جا رہی ہیں۔
                </div>
              )}

              {visibleHits.map((hit, i) => (
                <React.Fragment key={`${hit.row.surah}:${hit.row.ayah}`}>
                  {i === totalHits && (
                    <div className="section-mini-title ur-text">
                      ملتے جلتے الفاظ والی آیات ({toUrduDigits(relatedHits.length)})
                    </div>
                  )}
                  <AyahResult
                    hit={hit}
                    engine={engine}
                    matched={outcome.matched}
                    surah={surahMap.get(hit.row.surah)}
                    onOpen={handleOpen}
                    onPlay={onPlayResult}
                  />
                </React.Fragment>
              ))}

              {visibleHits.length < available ? (
                <button
                  ref={moreRef}
                  type="button"
                  className="btn-primary sharp-box ur-text load-more-btn"
                  onClick={() => setLimit((n) => n + PAGE)}
                >
                  مزید نتائج (باقی {toUrduDigits(available - visibleHits.length)})
                </button>
              ) : (
                !showRelated &&
                relatedHits.length > 0 && (
                  <button
                    type="button"
                    className="mini-glass-pill sharp-box ur-text load-more-btn"
                    onClick={() => {
                      setShowRelated(true);
                      setLimit((n) => n + PAGE);
                    }}
                  >
                    ملتے جلتے الفاظ والی {toUrduDigits(relatedHits.length)} مزید آیات دکھائیں
                  </button>
                )
              )}
            </div>
          )}

          {nothingFound && (
            <div className="empty-state ur-text">
              {roman
                ? `”${trimmed}“ نام کی کوئی سورۃ نہیں ملی۔ آیات میں تلاش کے لیے اردو یا عربی میں لکھیں۔`
                : `”${trimmed}“ کے لیے کوئی نتیجہ نہیں ملا۔`}
              {narrowed && !roman && (
                <button
                  type="button"
                  className="btn-primary sharp-box ur-text empty-state-btn"
                  onClick={() => {
                    setTab('all');
                    setSurahFilter(0);
                    setExactPhrase(false);
                  }}
                >
                  پورے قرآن میں تلاش کریں
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
