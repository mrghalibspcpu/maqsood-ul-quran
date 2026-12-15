export interface Metadata {
  language_arabic: string;
  language_urdu: string;
  title: string;
  title_roman: string;
  paras_included: string;
  para_range: string;
  total_ayahs: string;
  total_surahs: string;
  total_paras: string;
  total_manzils: string;
  total_rukus: string;
  total_sajdah_tilawat: string;
  sajdah_standard: string;
  para_standard: string;
  total_corrections: string;
  arabic_script_verification: string;
}

export interface SurahMeta {
  n: number;
  ar: string;
  arShort: string;
  ur: string;
  urShort: string;
  roman: string;
  aliases: string;
  ta: string | null;
  tu: string | null;
  ac: number;
  range: string;
  mz: number;
  rk: number;
  paras: number[];
  startId: number;
  sajdahs: number[];
}

export interface Ayah {
  id: number;
  a: number;
  p: number;
  mz: number;
  r: number;
  sr: number;
  jr: number | null;
  rc: number | null;
  sj: number;
  sjn: number | null;
  sjt: string | null;
  ar: string;
  ur: string;
}

export interface SurahData {
  n: number;
  ayahs: Ayah[];
}

export interface ParaInfo {
  para: number;
  nameUr: string;
  startSurah: number;
  startAyah: number;
  startSurahUr: string;
  endSurah: number;
  endAyah: number;
  endSurahUr: string;
  ayahCount: number;
  rukuCount: number;
  surahs: number[];
}

export interface ManzilInfo {
  manzil: number;
  startSurah: number;
  endSurah: number;
  startSurahUr: string;
  endSurahUr: string;
  surahCount: number;
  ayahCount: number;
}

export interface SajdahInfo {
  sajdahNumber: number;
  surah: number;
  ayah: number;
  para: number;
  type: string;
  ar: string;
  ur: string;
  surahNameUr: string;
  surahNameAr: string;
}

export interface CorrectionItem {
  id: number;
  para_number: number | null;
  surah_number: number;
  ayah_number: number | null;
  page_number: number | null;
  issue_type: string;
  original_text: string;
  corrected_text: string;
  notes: string | null;
}

export interface MetaBundle {
  metadata: Metadata;
  surahs: SurahMeta[];
  sajdahs: SajdahInfo[];
}

export interface ParasBundle {
  paras: ParaInfo[];
  manzils: ManzilInfo[];
}

// [surah_number, ayah_number, para_number, arabic_text, urdu_translation]
export type SearchIndexTuple = [number, number, number, string, string];

export type BookmarkColor = 'cyan' | 'gold' | 'emerald' | 'rose';

export interface Bookmark {
  key: string; // `${surah}:${ayah}`
  surah: number;
  ayah: number;
  para: number;
  arPreview: string;
  urPreview: string;
  color: BookmarkColor;
  createdAt: number;
}

export interface AyahNote {
  key: string; // `${surah}:${ayah}`
  surah: number;
  ayah: number;
  text: string;
  updatedAt: number;
}

export interface LastRead {
  surah: number;
  ayah: number;
  para: number;
  updatedAt: number;
}

export type DisplayMode = 'both' | 'arabic' | 'urdu' | 'mushaf';
export type WallpaperTheme = 'ocean' | 'emerald' | 'obsidian';
export type RepeatMode = 'off' | 'surah' | 'ayah';
export type AudioMode = 'surah' | 'ayah';

export interface AppSettings {
  arabicFontSize: number;
  urduFontSize: number;
  displayMode: DisplayMode;
  wallpaper: WallpaperTheme;
  glassLevel: number; // 0..100
  qariId: string;
  audioMode: AudioMode;
  playbackRate: number;
  autoScrollAudio: boolean;
  showMarkers: boolean;
  showBismillahUrdu: boolean;
  keepScreenOn: boolean;
  warmTint: boolean;
}

export interface ReadingStats {
  streakDays: number;
  lastActiveDate: string; // YYYY-MM-DD
  openedSurahs: number[];
  totalAyahsRead: number;
}

export interface Qari {
  id: string;
  nameUr: string;
  nameEn: string;
  styleUr: string;
  // mp3quran.net server path for 001.mp3..114.mp3
  surahUrl: (paddedSurah: string) => string;
  // Secondary fallback full-surah URL
  surahFallbackUrl: (surahNumber: number) => string;
  // Ayah-by-ayah URL via Islamic Network CDN
  ayahUrl: (globalId: number) => string;
}

export interface FamousSurahItem {
  id: string;
  surah: number;
  ayah?: number;
  labelUr: string;
  labelAr: string;
  subtitle?: string;
}
