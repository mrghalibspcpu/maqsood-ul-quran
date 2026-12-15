import { normalizeForSearch } from './constants';
import type { CorrectionItem, MetaBundle, ParasBundle, SearchIndexTuple, SurahData } from '../types/quran';

export interface PreparedSearchRow {
  surah: number;
  ayah: number;
  para: number;
  ar: string;
  ur: string;
  arNorm: string;
  urNorm: string;
}

let metaPromise: Promise<MetaBundle> | null = null;
let parasPromise: Promise<ParasBundle> | null = null;
let searchPromise: Promise<SearchIndexTuple[]> | null = null;
let preparedSearchPromise: Promise<PreparedSearchRow[]> | null = null;
let correctionsPromise: Promise<CorrectionItem[]> | null = null;
const surahCache = new Map<number, SurahData>();

export async function loadMetaBundle(): Promise<MetaBundle> {
  if (!metaPromise) {
    metaPromise = fetch('./data/meta.json').then((r) => {
      if (!r.ok) throw new Error('Unable to load metadata');
      return r.json() as Promise<MetaBundle>;
    });
  }
  return metaPromise;
}

export async function loadParasBundle(): Promise<ParasBundle> {
  if (!parasPromise) {
    parasPromise = fetch('./data/paras.json').then((r) => {
      if (!r.ok) throw new Error('Unable to load paras index');
      return r.json() as Promise<ParasBundle>;
    });
  }
  return parasPromise;
}

export async function loadSurahData(surahNumber: number): Promise<SurahData> {
  const cached = surahCache.get(surahNumber);
  if (cached) return cached;
  const resp = await fetch(`./data/surahs/${surahNumber}.json`);
  if (!resp.ok) throw new Error(`Unable to load surah ${surahNumber}`);
  const data = (await resp.json()) as SurahData;
  surahCache.set(surahNumber, data);
  return data;
}

export async function loadSearchIndex(): Promise<SearchIndexTuple[]> {
  if (!searchPromise) {
    searchPromise = fetch('./data/search-index.json').then((r) => {
      if (!r.ok) throw new Error('Unable to load search index');
      return r.json() as Promise<SearchIndexTuple[]>;
    });
  }
  return searchPromise;
}

/**
 * Loads and pre-normalizes all 6,236 ayahs ONCE in memory so
 * every subsequent search runs in ~2-5ms with zero typing lag.
 */
export async function loadPreparedSearchIndex(): Promise<PreparedSearchRow[]> {
  if (!preparedSearchPromise) {
    preparedSearchPromise = loadSearchIndex().then((rows) => {
      const prepared = new Array<PreparedSearchRow>(rows.length);
      for (let i = 0; i < rows.length; i++) {
        const [surah, ayah, para, ar, ur] = rows[i];
        prepared[i] = {
          surah,
          ayah,
          para,
          ar,
          ur,
          arNorm: normalizeForSearch(ar),
          urNorm: normalizeForSearch(ur),
        };
      }
      return prepared;
    });
  }
  return preparedSearchPromise;
}

export async function loadCorrections(): Promise<CorrectionItem[]> {
  if (!correctionsPromise) {
    correctionsPromise = fetch('./data/corrections.json').then((r) => {
      if (!r.ok) throw new Error('Unable to load corrections log');
      return r.json() as Promise<CorrectionItem[]>;
    });
  }
  return correctionsPromise;
}
