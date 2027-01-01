/**
 * Word-level Quran search engine (Arabic matan + Urdu tarjuma).
 *
 * Every ayah is tokenised into real words, and queries are resolved against the
 * vocabulary instead of raw substrings. So "شکر" never returns "لشکر", "ماں" never
 * returns "ایمان", and highlighting works on fully vocalised Arabic.
 */
import type { SearchIndexTuple, SurahMeta } from '../types/quran';

export interface SearchRow {
  surah: number;
  ayah: number;
  para: number;
  ar: string;
  ur: string;
}

export type SearchLang = 'ar' | 'ur';

interface WordEntry {
  /** Normalised spellings of the word (e.g. dagger-alif dropped / written out). */
  forms: string[];
  /** Arabic only: the word without attached و / ف / ب / ل / ال. */
  cores: string[];
  /** Word ends with noon-ghunna (ماں) rather than a full noon (مان). */
  ghunna: boolean;
  rows: number[];
}

interface LangIndex {
  words: WordEntry[];
  idByRaw: Map<string, number>;
  /** Word ids of every ayah, in reading order (used for phrase matching). */
  rowWords: number[][];
}

export interface SearchEngine {
  rows: SearchRow[];
  ar: LangIndex;
  ur: LangIndex;
}

export interface SearchHit {
  row: SearchRow;
  score: number;
}

export interface SearchOutcome {
  /** Ayahs that really contain the searched word(s). */
  hits: SearchHit[];
  /** Ayahs where the text only appears inside a longer word. */
  related: SearchHit[];
  /** True when not every typed word was found together in one ayah. */
  partial: boolean;
  /** True when only fragments of longer words matched. */
  loose: boolean;
  matched: { ar: Set<number>; ur: Set<number> };
}

/* ------------------------------------------------------------------ */
/* Normalisation                                                       */
/* ------------------------------------------------------------------ */

const MARKS = /[\u0610-\u061A\u064B-\u065F\u06D6-\u06ED\u0640\u200B-\u200F\u2066-\u2069\uFEFF]/g;
// "بے شک" is one word in meaning; keeping it whole stops it from flooding results for "شک".
const WORD = /بے\s+شک(?![\p{L}\p{M}])|[\p{L}\p{N}][\p{L}\p{M}\p{N}\u0640\u200B-\u200F]*/gu;

export function toLatinDigits(input: string): string {
  return input
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

function foldLetters(raw: string): string {
  return toLatinDigits(raw)
    .toLowerCase()
    .replace(MARKS, '')
    .replace(/\s+/g, '')
    .replace(/[أإآٱٲٳٵ]/g, 'ا')
    .replace(/[ىيئېۍێےۓ]/g, 'ی')
    .replace(/[كڪ]/g, 'ک')
    .replace(/[ةۃهہۀۂە]/g, 'ہ')
    // Do-chashmi he is a different letter after aspirable consonants (کھا ≠ کہا),
    // but only a spelling variant elsewhere (انھوں = انہوں).
    .replace(/(?<![بپتٹجچدڈڑکگ])ھ/g, 'ہ')
    .replace(/[ؤۄ]/g, 'و')
    .replace(/ں/g, 'ن')
    .replace(/^((?:و|ف)?(?:ب|ل|ک)?(?:ال|لل|ل)?)(صل|زک|حی|نج|مشک)(?:وا|او|و|ا)[ہت]$/, '$1$2وہ');
}

/** All accepted spellings of one word; two words are "the same" when these intersect. */
export function wordForms(input: string): string[] {
  const raw = input.normalize('NFKC');
  const out = new Set<string>([
    foldLetters(raw.replace(/\u0670/g, '')),
    foldLetters(raw.replace(/\u0670/g, 'ا')),
  ]);
  // Arabic رحمة is written رحمت in Urdu
  if (/[ةۃ]\p{M}*$/u.test(raw)) {
    out.add(foldLetters(raw.replace(/\u0670/g, '').replace(/[ةۃ](\p{M}*)$/u, 'ت')));
  }
  for (const f of Array.from(out)) {
    if (f.endsWith('ء') && (f.length >= 4 || f === 'شیء')) out.add(f.slice(0, -1));
  }
  out.delete('');
  return Array.from(out);
}

interface RawToken {
  raw: string;
  start: number;
  end: number;
}

function tokenize(text: string): RawToken[] {
  const out: RawToken[] = [];
  for (const m of text.matchAll(WORD)) {
    out.push({ raw: m[0], start: m.index, end: m.index + m[0].length });
  }
  return out;
}

export function normalizePhrase(input: string): string {
  return tokenize(input)
    .map((t) => wordForms(t.raw)[0] ?? '')
    .filter(Boolean)
    .join(' ');
}

/* ------------------------------------------------------------------ */
/* Index                                                               */
/* ------------------------------------------------------------------ */

function newLangIndex(): LangIndex {
  return { words: [], idByRaw: new Map(), rowWords: [] };
}

function addText(index: LangIndex, text: string, rowIdx: number): void {
  const ids: number[] = [];
  for (const { raw } of tokenize(text)) {
    let id = index.idByRaw.get(raw);
    if (id === undefined) {
      id = index.words.length;
      index.idByRaw.set(raw, id);
      index.words.push({
        forms: wordForms(raw),
        cores: [],
        ghunna: raw.replace(MARKS, '').endsWith('ں'),
        rows: [],
      });
    }
    ids.push(id);
    const rows = index.words[id].rows;
    if (rows[rows.length - 1] !== rowIdx) rows.push(rowIdx);
  }
  index.rowWords.push(ids);
}

/** Two-letter remainders that are not nouns: "إلى" and "الآن" do not contain an article. */
const NOT_AFTER_ARTICLE = new Set(['یا', 'ان']);
/** Small words that commonly carry an attached و or ف: "فَإِنَّ", "وَمَا", "فَلَا". */
const SMALL_WORDS = new Set(['ان', 'ما', 'لا', 'من', 'لم', 'لن', 'قد', 'ہو', 'فی', 'اذ', 'لو']);

/** Separate attached Arabic particles so "صبر" finds "بِالصَّبْرِ" and "وَالصَّبْرِ". */
function computeArabicCores(index: LangIndex): void {
  const known = new Set<string>();
  index.words.forEach((w) =>
    w.forms.forEach((f) => {
      known.add(f);
      const m = f.match(/^ال(.{2,})$/);
      if (m) known.add(m[1]);
    }),
  );
  index.words.forEach((w) => {
    const cores = new Set<string>();
    w.forms.forEach((f) => {
      const allah = f.match(/^[وف]?ل(لہ)$/);
      if (allah) cores.add('اللہ');
      const article = f.match(/^[وف]?[بک]?ال(.{2,})$/) ?? f.match(/^[وف]?لل(.{2,})$/);
      if (article && !NOT_AFTER_ARTICLE.has(article[1])) cores.add(article[1]);
      // Single-letter particles are only removed if what remains is itself a Quranic word.
      const conj = f.match(/^[وف](.{2,})$/);
      if (conj && (conj[1].length > 2 ? known.has(conj[1]) : SMALL_WORDS.has(conj[1]))) cores.add(conj[1]);
      const prep = f.match(/^[وف]?[بل](.{3,})$/);
      if (prep && known.has(prep[1])) cores.add(prep[1]);
    });
    w.cores = Array.from(cores);
  });
}

const yieldToUi = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** Builds the index in small slices so the UI never freezes, even on slow phones. */
export async function buildSearchEngine(tuples: SearchIndexTuple[]): Promise<SearchEngine> {
  const engine: SearchEngine = { rows: [], ar: newLangIndex(), ur: newLangIndex() };
  let sliceStart = performance.now();
  for (let i = 0; i < tuples.length; i++) {
    const [surah, ayah, para, ar, ur] = tuples[i];
    engine.rows.push({ surah, ayah, para, ar, ur });
    addText(engine.ar, ar, i);
    addText(engine.ur, ur, i);
    if (i % 50 === 0 && performance.now() - sliceStart > 12) {
      await yieldToUi();
      sliceStart = performance.now();
    }
  }
  await yieldToUi();
  computeArabicCores(engine.ar);
  return engine;
}

/* ------------------------------------------------------------------ */
/* Matching                                                            */
/* ------------------------------------------------------------------ */

const TIER = { exact: 4, inflected: 3, prefix: 2, inside: 1 } as const;
const TIER_SCORE = [0, 1, 3, 7, 10];

const URDU_SUFFIXES = new Set(['ون', 'ین', 'ی', 'یان', 'یون', 'و', 'یو', 'ات']);
const ARABIC_SUFFIXES = new Set([
  'ہ', 'ہا', 'ہم', 'ہما', 'ہن', 'ک', 'کم', 'کما', 'نا', 'ی', 'نی', 'ون', 'ین', 'ان', 'ات', 'وا', 'ا',
  'تم', 'ہمو', 'وہ', 'وہا',
]);

interface QueryToken {
  forms: string[];
  ghunna: boolean;
}

function toQueryTokens(query: string): QueryToken[] {
  return tokenize(query)
    .map(({ raw }) => ({ forms: wordForms(raw), ghunna: raw.replace(MARKS, '').endsWith('ں') }))
    .filter((t) => t.forms.length > 0);
}

function tierOf(word: WordEntry, token: QueryToken, lang: SearchLang): number {
  let best = 0;
  for (const t of token.forms) {
    for (const f of word.forms) {
      if (f === t) {
        if (!token.ghunna || word.ghunna || lang === 'ar') return TIER.exact;
        best = Math.max(best, TIER.prefix);
        continue;
      }
      if (t.length >= 2 && f.startsWith(t)) {
        const inflected =
          lang === 'ur' && t.length >= 3 && !token.ghunna && URDU_SUFFIXES.has(f.slice(t.length));
        const arInflected = lang === 'ar' && t.length >= 3 && ARABIC_SUFFIXES.has(f.slice(t.length));
        best = Math.max(best, inflected || arInflected ? TIER.inflected : TIER.prefix);
      } else if (t.length >= 3 && best < TIER.inside && f.includes(t)) {
        best = TIER.inside;
      }
      // فرشتہ → فرشتے / فرشتوں
      if (lang === 'ur' && best < TIER.inflected && t.length >= 4 && /[ہا]$/.test(t)) {
        const stem = t.slice(0, -1);
        if (f.startsWith(stem) && URDU_SUFFIXES.has(f.slice(stem.length))) best = TIER.inflected;
      }
    }
    for (const c of word.cores) {
      if (c === t) return TIER.exact;
      if (t.length >= 3 && c.startsWith(t) && ARABIC_SUFFIXES.has(c.slice(t.length))) {
        best = Math.max(best, TIER.inflected);
      }
    }
  }
  return best;
}

const skeleton = (w: string) => w.charAt(0) + w.slice(1).replace(/ا/g, '');

/** Word id → match tier. */
type TokenMatch = Map<number, number>;

function matchToken(index: LangIndex, token: QueryToken, lang: SearchLang): TokenMatch {
  // One word may appear in two spellings (العلمین / العالمین, رحمن / رحمان): search for both.
  const forms = new Set(token.forms);
  for (const w of index.words) {
    if (w.forms.length > 1 && w.forms.some((f) => f.length >= 4 && token.forms.includes(f))) {
      w.forms.forEach((f) => forms.add(f));
    }
  }
  const full: QueryToken = { ...token, forms: Array.from(forms) };
  const out: TokenMatch = new Map();
  for (let id = 0; id < index.words.length; id++) {
    const tier = tierOf(index.words[id], full, lang);
    if (tier > 0) out.set(id, tier);
  }
  return out;
}

/** العلمین (mushaf spelling) → العالمین: only used when nothing else matched. */
function matchBySkeleton(index: LangIndex, token: QueryToken): TokenMatch {
  const out: TokenMatch = new Map();
  const wanted = new Set(token.forms.filter((f) => f.length >= 4).map(skeleton));
  if (wanted.size === 0) return out;
  index.words.forEach((w, id) => {
    if ([...w.forms, ...w.cores].some((f) => f.length >= 4 && wanted.has(skeleton(f)))) {
      out.set(id, TIER.inflected);
    }
  });
  return out;
}

const maxTier = (m: TokenMatch) => {
  let best = 0;
  m.forEach((t) => {
    if (t > best) best = t;
  });
  return best;
};

interface LangQuery {
  lang: SearchLang;
  index: LangIndex;
  matches: TokenMatch[];
}

function hasPhrase(rowWords: number[], matches: TokenMatch[], floors: number[]): boolean {
  for (let i = 0; i + matches.length <= rowWords.length; i++) {
    let ok = true;
    for (let k = 0; k < matches.length && ok; k++) {
      ok = (matches[k].get(rowWords[i + k]) ?? 0) >= floors[k];
    }
    if (ok) return true;
  }
  return false;
}

interface CollectOptions {
  floors: number[];
  minTokens: number;
  phraseOnly: boolean;
  surah: number;
}

function collect(engine: SearchEngine, langs: LangQuery[], opts: CollectOptions): Map<number, number> {
  const scores = new Map<number, number>();
  for (const { index, matches } of langs) {
    const perRow = new Map<number, number[]>();
    matches.forEach((match, k) => {
      match.forEach((tier, id) => {
        if (tier < opts.floors[k]) return;
        for (const row of index.words[id].rows) {
          if (opts.surah > 0 && engine.rows[row].surah !== opts.surah) continue;
          let arr = perRow.get(row);
          if (!arr) {
            arr = new Array<number>(matches.length).fill(0);
            perRow.set(row, arr);
          }
          if (tier > arr[k]) arr[k] = tier;
        }
      });
    });
    perRow.forEach((tiers, row) => {
      const found = tiers.filter((t) => t > 0).length;
      if (found < opts.minTokens) return;
      const phrase =
        matches.length > 1 &&
        found === matches.length &&
        hasPhrase(index.rowWords[row], matches, opts.floors);
      if (opts.phraseOnly && matches.length > 1 && !phrase) return;
      const score = tiers.reduce((sum, t) => sum + TIER_SCORE[t], 0) + (phrase ? 25 : 0) + found * 5;
      if (score > (scores.get(row) ?? 0)) scores.set(row, score);
    });
  }
  return scores;
}

function toHits(engine: SearchEngine, scores: Map<number, number>, skip?: Map<number, number>): SearchHit[] {
  const out: Array<{ idx: number; score: number }> = [];
  scores.forEach((score, idx) => {
    if (!skip?.has(idx)) out.push({ idx, score });
  });
  // Best match first; equal matches stay in mushaf order.
  out.sort((a, b) => b.score - a.score || a.idx - b.idx);
  return out.map(({ idx, score }) => ({ row: engine.rows[idx], score }));
}

export interface SearchOptions {
  langs: SearchLang[];
  surah?: number;
  phraseOnly?: boolean;
}

function runTokens(engine: SearchEngine, tokens: QueryToken[], options: SearchOptions): SearchOutcome {
  const surah = options.surah ?? 0;
  const phraseOnly = Boolean(options.phraseOnly);
  const langs: LangQuery[] = options.langs.map((lang) => ({
    lang,
    index: engine[lang],
    matches: tokens.map((t) => matchToken(engine[lang], t, lang)),
  }));

  // For each typed word accept only the best kind of match that exists anywhere.
  const floors = tokens.map((token, k) => {
    let best = Math.max(0, ...langs.map((l) => maxTier(l.matches[k])));
    if (best < TIER.prefix) {
      const ar = langs.find((l) => l.lang === 'ar');
      if (ar) {
        const loose = matchBySkeleton(ar.index, token);
        if (loose.size > 0) {
          ar.matches[k] = loose;
          best = TIER.inflected;
        }
      }
    }
    // While typing a phrase the last word is usually unfinished.
    if (tokens.length > 1 && k === tokens.length - 1) return Math.min(best, TIER.prefix) || 1;
    return Math.min(best, TIER.inflected) || 1;
  });

  const all = tokens.length;
  let partial = false;
  let fragments = false;
  let scores = collect(engine, langs, { floors, minTokens: all, phraseOnly, surah });
  let relatedScores = new Map<number, number>();
  let usedFloors = floors;

  if (!phraseOnly) {
    const loose = tokens.map(() => TIER.inside as number);
    if (scores.size === 0) {
      scores = collect(engine, langs, { floors: loose, minTokens: all, phraseOnly, surah });
      usedFloors = loose;
      fragments = true;
      if (scores.size === 0 && all > 1) {
        partial = true;
        usedFloors = floors;
        scores = collect(engine, langs, { floors, minTokens: Math.ceil(all / 2), phraseOnly, surah });
      }
    } else if (all === 1) {
      relatedScores = collect(engine, langs, { floors: loose, minTokens: all, phraseOnly, surah });
    }
  }

  const hits = toHits(engine, scores);
  const related = toHits(engine, relatedScores, scores);
  const matched = { ar: new Set<number>(), ur: new Set<number>() };
  const paintFloor = related.length > 0 ? tokens.map(() => TIER.inside as number) : usedFloors;
  langs.forEach((l) =>
    l.matches.forEach((m, k) =>
      m.forEach((tier, id) => {
        if (tier >= paintFloor[k]) matched[l.lang].add(id);
      }),
    ),
  );
  return { hits, related, partial, loose: fragments, matched };
}

const EMPTY: SearchOutcome = {
  hits: [],
  related: [],
  partial: false,
  loose: false,
  matched: { ar: new Set(), ur: new Set() },
};

export function searchAyahs(engine: SearchEngine, query: string, options: SearchOptions): SearchOutcome {
  const tokens = toQueryTokens(query);
  if (tokens.length === 0) return EMPTY;
  const outcome = runTokens(engine, tokens, options);
  // "خوش خبری" typed with a space, written "خوشخبری" in the text
  if (tokens.length === 2 && (outcome.loose || outcome.hits.length === 0)) {
    const joined: QueryToken = {
      forms: tokens[0].forms.map((f, i) => f + (tokens[1].forms[i] ?? tokens[1].forms[0])),
      ghunna: tokens[1].ghunna,
    };
    const alt = runTokens(engine, [joined], options);
    if (alt.hits.length > 0 && !alt.loose) return alt;
  }
  return outcome;
}

/* ------------------------------------------------------------------ */
/* Highlighting                                                        */
/* ------------------------------------------------------------------ */

export interface TextPart {
  text: string;
  hit: boolean;
}

export function highlightParts(
  engine: SearchEngine,
  lang: SearchLang,
  text: string,
  matched: Set<number>,
): TextPart[] {
  if (matched.size === 0) return [{ text, hit: false }];
  const parts: TextPart[] = [];
  let pos = 0;
  for (const t of tokenize(text)) {
    const id = engine[lang].idByRaw.get(t.raw);
    if (id === undefined || !matched.has(id)) continue;
    if (t.start > pos) parts.push({ text: text.slice(pos, t.start), hit: false });
    parts.push({ text: t.raw, hit: true });
    pos = t.end;
  }
  if (pos < text.length) parts.push({ text: text.slice(pos), hit: false });
  return parts;
}

/* ------------------------------------------------------------------ */
/* Suggestions                                                         */
/* ------------------------------------------------------------------ */

const SYNONYMS: string[][] = [
  ['ماں', 'والدہ', 'والدین'],
  ['باپ', 'والد', 'والدین'],
  ['مغفرت', 'بخشش', 'معافی'],
  ['جہنم', 'دوزخ'],
  ['جنت', 'بہشت', 'باغات'],
  ['نماز', 'صلوٰۃ'],
  ['روزہ', 'صیام'],
  ['پیغمبر', 'رسول', 'نبی'],
  ['خدا', 'اللہ'],
  ['مکہ', 'کعبہ', 'مسجد حرام'],
  ['مدینہ', 'یثرب'],
  ['خوشخبری', 'بشارت'],
  ['قیامت', 'آخرت'],
  ['تقویٰ', 'پرہیزگار'],
  ['صدقہ', 'خیرات', 'زکوٰۃ'],
  ['سود', 'ربا'],
  ['شکر', 'شکرگزار'],
  ['موت', 'وفات'],
];

const sameWord = (a: string, b: string) => {
  const fb = wordForms(b);
  return wordForms(a).some((f) => fb.includes(f));
};

/** Other words worth searching; only words that really return ayahs are offered. */
export function relatedTopics(engine: SearchEngine, query: string): string[] {
  const q = query.trim();
  const group = SYNONYMS.filter((g) => g.some((w) => sameWord(w, q))).flat();
  if (/^ماں\s+باپ$/.test(q)) group.push('والدین');
  return Array.from(new Set(group)).filter(
    (w) => !sameWord(w, q) && searchAyahs(engine, w, { langs: ['ur', 'ar'], phraseOnly: true }).hits.length > 0,
  );
}

function withinOneEdit(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.slice(i + 1) === b.slice(i + 1)) return true;
  if (a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i)) return true;
  // two neighbouring letters swapped
  return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
}

/** "کیا آپ کا مطلب…" — nearest real words for a misspelt single word. */
export function spellingSuggestions(engine: SearchEngine, query: string, langs: SearchLang[]): string[] {
  const tokens = toQueryTokens(query);
  if (tokens.length !== 1) return [];
  const targets = tokens[0].forms.filter((f) => f.length >= 3);
  const found = new Map<string, { label: string; count: number }>();
  langs.forEach((lang) =>
    engine[lang].idByRaw.forEach((id, raw) => {
      const w = engine[lang].words[id];
      if (!w.forms.some((f) => f.length >= 3 && targets.some((t) => withinOneEdit(f, t)))) return;
      const prev = found.get(w.forms[0]);
      const label = prev?.label ?? raw.normalize('NFKC').replace(MARKS, '').replace(/\u0670/g, '');
      found.set(w.forms[0], { label, count: (prev?.count ?? 0) + w.rows.length });
    }),
  );
  return Array.from(found.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map((x) => x.label);
}

/* ------------------------------------------------------------------ */
/* Surah names & references                                            */
/* ------------------------------------------------------------------ */

const EXTRA_SURAH_NAMES: Record<number, string[]> = {
  3: ['عمران', 'ال عمران'],
  9: ['براءت', 'توبہ'],
  17: ['اسراء', 'اسرا', 'بنی اسرائیل'],
  20: ['طہ', 'طاہا'],
  36: ['یسین', 'یاسین', 'یس'],
  38: ['صاد', 'ص'],
  40: ['غافر', 'مؤمن'],
  41: ['فصلت', 'حم سجدہ'],
  47: ['قتال', 'محمد'],
  50: ['قاف', 'ق'],
  76: ['انسان', 'دہر'],
  94: ['شرح', 'انشراح', 'الم نشرح'],
  111: ['لہب', 'مسد', 'تبت'],
  112: ['قل ہو اللہ', 'اخلاص'],
};

export const isRomanQuery = (q: string) => /[a-z]/i.test(q) && !/[\u0600-\u06FF]/.test(q);

const compactRoman = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const foldRoman = (s: string) =>
  compactRoman(s)
    .replace(/oo|ou|au|aw/g, 'u')
    .replace(/ee/g, 'i')
    .replace(/e/g, 'a')
    .replace(/o/g, 'u')
    .replace(/(.)\1+/g, '$1')
    .replace(/(.{3,})h$/, '$1');

const stripArticle = (s: string) => s.replace(/^ال(?=.{2,})/, '');
const stripSurahWord = (s: string) =>
  s
    .replace(/^\s*(?:سور[ہۃةت]|سورة|surah|surat|sura|soorah)(?=\s)\s*/i, '')
    .trim();

interface SurahKeys {
  native: string[];
  roman: string[];
  folded: string[];
}

const surahKeyCache = new WeakMap<SurahMeta, SurahKeys>();

function surahKeys(s: SurahMeta): SurahKeys {
  let keys = surahKeyCache.get(s);
  if (!keys) {
    const native = new Set<string>();
    [s.urShort, s.arShort, stripSurahWord(s.ur), ...(EXTRA_SURAH_NAMES[s.n] ?? [])].forEach((name) => {
      const n = normalizePhrase(name).replace(/ /g, '');
      if (n) {
        native.add(n);
        native.add(stripArticle(n));
      }
    });
    const romanBase = s.roman.replace(/^(?:al|a[a-z]{1,2})-(?!e-)/i, '');
    const roman = [s.roman, romanBase, s.aliases, ...s.aliases.split(' ')].map(compactRoman).filter(Boolean);
    keys = { native: Array.from(native), roman, folded: roman.map(foldRoman) };
    surahKeyCache.set(s, keys);
  }
  return keys;
}

function rankKeys(keys: string[], q: string): number {
  if (!q) return 0;
  if (keys.includes(q)) return 3;
  if (keys.some((k) => k.startsWith(q))) return 2;
  return q.length >= 3 && keys.some((k) => k.includes(q)) ? 1 : 0;
}

export function searchSurahs(surahs: SurahMeta[], query: string): SurahMeta[] {
  const q = stripSurahWord(toLatinDigits(query).trim());
  if (!q) return [];
  if (/^\d+$/.test(q)) return surahs.filter((s) => s.n === Number(q));
  const roman = isRomanQuery(q);
  const native = normalizePhrase(q).replace(/ /g, '');
  const ranked = surahs
    .map((s) => {
      const keys = surahKeys(s);
      const rank = roman
        ? Math.max(rankKeys(keys.roman, compactRoman(q)) * 2, rankKeys(keys.folded, foldRoman(q)) * 2 - 1)
        : Math.max(rankKeys(keys.native, native), rankKeys(keys.native, stripArticle(native)));
      return { s, rank };
    })
    .filter((x) => x.rank > 0);
  return ranked.sort((a, b) => b.rank - a.rank || a.s.n - b.s.n).map((x) => x.s);
}

export type SearchReference =
  | { kind: 'ayah'; surah: SurahMeta; ayah: number }
  | { kind: 'para'; para: number; surah: SurahMeta; ayah: number }
  | { kind: 'invalid'; surah: SurahMeta; ayah: number };

/** Understands 2:255, ۲:۲۵۵, "2 255", "بقرہ 255", "yaseen 12" and "پارہ ۳۰". */
export function parseReference(
  query: string,
  surahs: SurahMeta[],
  engine: SearchEngine | null,
): SearchReference | null {
  const q = stripSurahWord(toLatinDigits(query).trim());

  const paraMatch = q.match(/^(?:پارہ|سپارہ|جز|جزء|para|parah|juz|sipara)\s*(\d{1,2})$/i);
  if (paraMatch) {
    const para = Number(paraMatch[1]);
    const first = engine?.rows.find((r) => r.para === para);
    const surah = first && surahs.find((s) => s.n === first.surah);
    return first && surah ? { kind: 'para', para, surah, ayah: first.ayah } : null;
  }

  let surah: SurahMeta | undefined;
  let ayah = 0;
  const numeric = q.match(/^(\d{1,3})\s*[:\-/.,،\s]\s*(\d{1,3})$/);
  const named = q.match(/^(\D+?)[\s:،,-]*(?:آیت|ایت|آیۃ|ayat|ayah|verse)?\s*(?:نمبر)?[\s:#-]*(\d{1,3})$/i);
  if (numeric) {
    surah = surahs.find((s) => s.n === Number(numeric[1]));
    ayah = Number(numeric[2]);
  } else if (named) {
    surah = searchSurahs(surahs, named[1])[0];
    ayah = Number(named[2]);
  }
  if (!surah) return null;
  return ayah >= 1 && ayah <= surah.ac ? { kind: 'ayah', surah, ayah } : { kind: 'invalid', surah, ayah };
}
