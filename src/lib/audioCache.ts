import { getQariById, pad3 } from './constants';

const CACHE_NAME = 'muq-audio-cache-v1';

export function buildSurahCacheKey(qariId: string, surahNumber: number): string {
  return `https://cache.maqsoodulquran.local/audio/${qariId}/${pad3(surahNumber)}.mp3`;
}

export async function isSurahAudioCached(qariId: string, surahNumber: number): Promise<boolean> {
  if (!('caches' in window)) return false;
  try {
    const cache = await caches.open(CACHE_NAME);
    const match = await cache.match(buildSurahCacheKey(qariId, surahNumber));
    return Boolean(match);
  } catch {
    return false;
  }
}

export async function getCachedSurahBlobUrl(qariId: string, surahNumber: number): Promise<string | null> {
  if (!('caches' in window)) return null;
  try {
    const cache = await caches.open(CACHE_NAME);
    const res = await cache.match(buildSurahCacheKey(qariId, surahNumber));
    if (!res) return null;
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function downloadSurahAudio(qariId: string, surahNumber: number): Promise<boolean> {
  if (!('caches' in window)) {
    throw new Error('اس ڈیوائس پر آف لائن آڈیو محفوظ کرنے کی سہولت دستیاب نہیں');
  }
  const qari = getQariById(qariId);
  const padded = pad3(surahNumber);
  const urls = [qari.surahUrl(padded), qari.surahFallbackUrl(surahNumber)];
  for (const url of urls) {
    try {
      const resp = await fetch(url, { mode: 'cors' });
      if (!resp.ok) continue;
      const cache = await caches.open(CACHE_NAME);
      await cache.put(buildSurahCacheKey(qariId, surahNumber), resp);
      return true;
    } catch {
      // try fallback
    }
  }
  throw new Error('آڈیو ڈاؤن لوڈ نہ ہو سکا — انٹرنیٹ چیک کریں');
}

export async function removeCachedSurahAudio(qariId: string, surahNumber: number): Promise<void> {
  if (!('caches' in window)) return;
  const cache = await caches.open(CACHE_NAME);
  await cache.delete(buildSurahCacheKey(qariId, surahNumber));
}

export async function listCachedSurahs(): Promise<Array<{ qariId: string; surah: number; url: string }>> {
  if (!('caches' in window)) return [];
  try {
    const cache = await caches.open(CACHE_NAME);
    const keys = await cache.keys();
    return keys
      .map((req) => {
        const m = req.url.match(/\/audio\/([^/]+)\/(\d{3})\.mp3$/);
        if (!m) return null;
        return { qariId: m[1], surah: Number(m[2]), url: req.url };
      })
      .filter((x): x is { qariId: string; surah: number; url: string } => x !== null)
      .sort((a, b) => a.surah - b.surah);
  } catch {
    return [];
  }
}

export async function clearAllAudioCache(): Promise<void> {
  if (!('caches' in window)) return;
  await caches.delete(CACHE_NAME);
}
