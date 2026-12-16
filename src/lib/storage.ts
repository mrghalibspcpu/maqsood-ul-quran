import type { AppSettings, AyahNote, Bookmark, LastRead, ReadingStats } from '../types/quran';
import { DEFAULT_FAVORITES, DEFAULT_SETTINGS, QARIS, WALLPAPERS } from './constants';

const KEYS = {
  settings: 'muq_settings_v2',
  favorites: 'muq_favorites_v1',
  userFavorites: 'muq_user_favorites_v2',
  bookmarks: 'muq_bookmarks_v1',
  notes: 'muq_notes_v1',
  lastRead: 'muq_last_read_v1',
  recentSearches: 'muq_recent_searches_v1',
  stats: 'muq_stats_v1',
  tasbeeh: 'muq_tasbeeh_v1',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or restricted
  }
}

export function loadSettings(): AppSettings {
  const saved = readJson<Partial<AppSettings>>(KEYS.settings, {});
  const merged = { ...DEFAULT_SETTINGS, ...saved };
  if (merged.wallpaper !== 'custom' && !(merged.wallpaper in WALLPAPERS)) {
    merged.wallpaper = 'sapphire';
  }
  if (!QARIS.some((q) => q.id === merged.qariId)) {
    merged.qariId = 'alafasy';
  }
  return merged;
}

export function saveSettings(settings: AppSettings): void {
  writeJson(KEYS.settings, settings);
}

/**
 * Returns the user's explicit favorite Surahs (excluding auto-backfilled defaults).
 * Migrates cleanly from legacy `muq_favorites_v1` if present.
 */
export function loadUserFavorites(): number[] {
  const v2 = readJson<number[] | null>(KEYS.userFavorites, null);
  if (Array.isArray(v2)) {
    return v2.filter((n) => Number.isInteger(n) && n >= 1 && n <= 114);
  }
  const legacy = readJson<number[]>(KEYS.favorites, []);
  return Array.isArray(legacy)
    ? legacy.filter((n) => Number.isInteger(n) && n >= 1 && n <= 114)
    : [];
}

/**
 * Computes the visible 6+ Favorites list: user favorites come FIRST,
 * and remaining slots up to 6 are filled with DEFAULT_FAVORITES so
 * the Favorites row is NEVER empty. When the user favorites a new Surah,
 * one default Surah is automatically dropped/replaced!
 */
export function buildVisibleFavorites(userFavorites: number[]): number[] {
  const visible = [...userFavorites];
  for (const def of DEFAULT_FAVORITES) {
    if (visible.length >= 6) break;
    if (!visible.includes(def)) visible.push(def);
  }
  return visible;
}

export function loadFavorites(): number[] {
  return buildVisibleFavorites(loadUserFavorites());
}

export function saveFavorites(favorites: number[]): void {
  writeJson(KEYS.userFavorites, favorites);
  writeJson(KEYS.favorites, favorites);
}

export function loadBookmarks(): Bookmark[] {
  const list = readJson<Bookmark[]>(KEYS.bookmarks, []);
  return Array.isArray(list) ? list : [];
}

export function saveBookmarks(bookmarks: Bookmark[]): void {
  writeJson(KEYS.bookmarks, bookmarks);
}

export function loadNotes(): Record<string, AyahNote> {
  const map = readJson<Record<string, AyahNote>>(KEYS.notes, {});
  return map && typeof map === 'object' ? map : {};
}

export function saveNotes(notes: Record<string, AyahNote>): void {
  writeJson(KEYS.notes, notes);
}

export function loadLastRead(): LastRead | null {
  return readJson<LastRead | null>(KEYS.lastRead, null);
}

export function saveLastRead(lastRead: LastRead): void {
  writeJson(KEYS.lastRead, lastRead);
}

export function loadRecentSearches(): string[] {
  const list = readJson<string[]>(KEYS.recentSearches, []);
  return Array.isArray(list) ? list.slice(0, 10) : [];
}

export function saveRecentSearches(items: string[]): void {
  writeJson(KEYS.recentSearches, items.slice(0, 10));
}

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function loadStats(): ReadingStats {
  return readJson<ReadingStats>(KEYS.stats, {
    streakDays: 0,
    lastActiveDate: '',
    openedSurahs: [],
    totalAyahsRead: 0,
  });
}

export function recordSurahOpen(surahNumber: number): ReadingStats {
  const stats = loadStats();
  const today = todayKey();
  if (stats.lastActiveDate !== today) {
    if (stats.lastActiveDate) {
      const prev = new Date(`${stats.lastActiveDate}T00:00:00`);
      const curr = new Date(`${today}T00:00:00`);
      const diffDays = Math.round((curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
      stats.streakDays = diffDays === 1 ? stats.streakDays + 1 : 1;
    } else {
      stats.streakDays = 1;
    }
    stats.lastActiveDate = today;
  }
  if (!stats.openedSurahs.includes(surahNumber)) {
    stats.openedSurahs.push(surahNumber);
  }
  writeJson(KEYS.stats, stats);
  return stats;
}

export interface TasbeehState {
  presetId: string;
  count: number;
  rounds: number;
  total: number;
  targetOverride: number | null; // null = preset default, 0 = infinite, else custom target
}

export function loadTasbeehState(): TasbeehState {
  const saved = readJson<Partial<TasbeehState>>(KEYS.tasbeeh, {});
  return {
    presetId: typeof saved.presetId === 'string' ? saved.presetId : 'subhan',
    count: Number.isFinite(saved.count) ? Math.max(0, Number(saved.count)) : 0,
    rounds: Number.isFinite(saved.rounds) ? Math.max(0, Number(saved.rounds)) : 0,
    total: Number.isFinite(saved.total) ? Math.max(0, Number(saved.total)) : 0,
    targetOverride:
      saved.targetOverride === null || Number.isFinite(saved.targetOverride)
        ? (saved.targetOverride ?? null)
        : null,
  };
}

export function saveTasbeehState(state: TasbeehState): void {
  writeJson(KEYS.tasbeeh, state);
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  settings: AppSettings;
  favorites: number[];
  bookmarks: Bookmark[];
  notes: Record<string, AyahNote>;
  lastRead: LastRead | null;
  stats: ReadingStats;
}

export function buildBackupPayload(): BackupPayload {
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    settings: loadSettings(),
    favorites: loadUserFavorites(),
    bookmarks: loadBookmarks(),
    notes: loadNotes(),
    lastRead: loadLastRead(),
    stats: loadStats(),
  };
}

export function applyBackupPayload(payload: BackupPayload): void {
  if (payload.settings) saveSettings({ ...DEFAULT_SETTINGS, ...payload.settings });
  if (Array.isArray(payload.favorites)) saveFavorites(payload.favorites);
  if (Array.isArray(payload.bookmarks)) saveBookmarks(payload.bookmarks);
  if (payload.notes && typeof payload.notes === 'object') saveNotes(payload.notes);
  if (payload.lastRead) saveLastRead(payload.lastRead);
  if (payload.stats) writeJson(KEYS.stats, payload.stats);
}

export function resetAllUserData(): void {
  Object.values(KEYS).forEach((k) => {
    try {
      localStorage.removeItem(k);
    } catch {
      // ignore
    }
  });
}
