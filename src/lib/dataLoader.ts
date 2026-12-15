import type { CorrectionItem, MetaBundle, ParasBundle, SearchIndexTuple, SurahData } from '../types/quran';

let metaPromise: Promise<MetaBundle> | null = null;
let parasPromise: Promise<ParasBundle> | null = null;
let searchPromise: Promise<SearchIndexTuple[]> | null = null;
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

export async function loadCorrections(): Promise<CorrectionItem[]> {
  if (!correctionsPromise) {
    correctionsPromise = fetch('./data/corrections.json').then((r) => {
      if (!r.ok) throw new Error('Unable to load corrections log');
      return r.json() as Promise<CorrectionItem[]>;
    });
  }
  return correctionsPromise;
}
