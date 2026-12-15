import type { AppSettings, FamousSurahItem, Qari, WallpaperTheme } from '../types/quran';

export const FAMOUS_SURAHS: FamousSurahItem[] = [
  { id: 's56', surah: 56, labelUr: 'الواقعہ', labelAr: 'الواقعة', subtitle: 'رزق و برکت' },
  { id: 's36', surah: 36, labelUr: 'یٰسٓ', labelAr: 'يس', subtitle: 'قلبِ قرآن' },
  { id: 's67', surah: 67, labelUr: 'الملک', labelAr: 'الملك', subtitle: 'تلاوتِ شب' },
  { id: 's18', surah: 18, labelUr: 'الکہف', labelAr: 'الكهف', subtitle: 'نورِ جمعہ' },
  { id: 's47', surah: 47, labelUr: 'محمد', labelAr: 'محمد', subtitle: 'سورۃ القتال' },
  { id: 's48', surah: 48, labelUr: 'الفتح', labelAr: 'الفتح', subtitle: 'فتحِ مبین' },
  { id: 's55', surah: 55, labelUr: 'الرحمٰن', labelAr: 'الرحمن', subtitle: 'عروس القرآن' },
  { id: 's73', surah: 73, labelUr: 'المزمل', labelAr: 'المزمل', subtitle: 'قیام اللیل' },
  { id: 's1', surah: 1, labelUr: 'الفاتحہ', labelAr: 'الفاتحة', subtitle: 'ام الکتاب' },
  { id: 'kursi', surah: 2, ayah: 255, labelUr: 'آیت الکرسی', labelAr: 'الكرسي', subtitle: 'بقرہ ۲۵۵' },
  { id: 's112', surah: 112, labelUr: 'الاخلاص', labelAr: 'الإخلاص', subtitle: 'توحید' },
  { id: 's113', surah: 113, labelUr: 'الفلق', labelAr: 'الفلق', subtitle: 'معوذتین' },
  { id: 's114', surah: 114, labelUr: 'الناس', labelAr: 'الناس', subtitle: 'معوذتین' },
];

export const QARIS: Qari[] = [
  {
    id: 'alafasy',
    nameUr: 'مشاري راشد العفاسي',
    nameEn: 'Mishary Alafasy',
    styleUr: 'مرتل',
    surahUrl: (p) => `https://server8.mp3quran.net/afs/${p}.mp3`,
    surahFallbackUrl: (n) => `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${n}.mp3`,
    ayahUrl: (id) => `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${id}.mp3`,
  },
  {
    id: 'abdulbasit',
    nameUr: 'عبد الباسط عبد الصمد',
    nameEn: 'Abdul Basit',
    styleUr: 'مرتل',
    surahUrl: (p) => `https://server7.mp3quran.net/basit/${p}.mp3`,
    surahFallbackUrl: (n) => `https://cdn.islamic.network/quran/audio-surah/128/ar.abdulbasitmurattal/${n}.mp3`,
    ayahUrl: (id) => `https://cdn.islamic.network/quran/audio/128/ar.abdulbasitmurattal/${id}.mp3`,
  },
  {
    id: 'maher',
    nameUr: 'ماهر المعيقلي',
    nameEn: 'Maher Al-Muaiqly',
    styleUr: 'حرم مکی',
    surahUrl: (p) => `https://server12.mp3quran.net/maher/${p}.mp3`,
    surahFallbackUrl: (n) => `https://cdn.islamic.network/quran/audio-surah/128/ar.mahermuaiqly/${n}.mp3`,
    ayahUrl: (id) => `https://cdn.islamic.network/quran/audio/128/ar.mahermuaiqly/${id}.mp3`,
  },
  {
    id: 'ghamdi',
    nameUr: 'سعد الغامدي',
    nameEn: 'Saad Al-Ghamdi',
    styleUr: 'مرتل',
    surahUrl: (p) => `https://server7.mp3quran.net/s_gmd/${p}.mp3`,
    surahFallbackUrl: (n) => `https://cdn.islamic.network/quran/audio-surah/128/ar.saoodshuraym/${n}.mp3`,
    ayahUrl: (id) => `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${id}.mp3`,
  },
  {
    id: 'sudais',
    nameUr: 'عبد الرحمن السديس',
    nameEn: 'Abdur-Rahman Sudais',
    styleUr: 'حرم مکی',
    surahUrl: (p) => `https://server11.mp3quran.net/sds/${p}.mp3`,
    surahFallbackUrl: (n) => `https://cdn.islamic.network/quran/audio-surah/128/ar.abdurrahmaansudais/${n}.mp3`,
    ayahUrl: (id) => `https://cdn.islamic.network/quran/audio/128/ar.abdurrahmaansudais/${id}.mp3`,
  },
  {
    id: 'minshawi',
    nameUr: 'محمد صديق المنشاوي',
    nameEn: 'Al-Minshawi',
    styleUr: 'مرتل',
    surahUrl: (p) => `https://server10.mp3quran.net/minsh/${p}.mp3`,
    surahFallbackUrl: (n) => `https://cdn.islamic.network/quran/audio-surah/128/ar.minshawi/${n}.mp3`,
    ayahUrl: (id) => `https://cdn.islamic.network/quran/audio/128/ar.minshawi/${id}.mp3`,
  },
];

export const WALLPAPERS: Record<WallpaperTheme, { labelUr: string; subtitleUr: string; bgImage?: string; bgClass: string }> = {
  ocean: {
    labelUr: 'نیلا سمندر',
    subtitleUr: 'گہری آسمانی و آبی لہریں',
    bgImage: './assets/wallpaper-dark-ocean.jpg',
    bgClass: 'wp-ocean',
  },
  emerald: {
    labelUr: 'زمرد شب',
    subtitleUr: 'اسلامی نقوش و سبز نور',
    bgImage: './assets/wallpaper-emerald.jpg',
    bgClass: 'wp-emerald',
  },
  obsidian: {
    labelUr: 'تاریک شب',
    subtitleUr: 'سادہ بیٹری سیونگ ڈارک',
    bgClass: 'wp-obsidian',
  },
};

export const DEFAULT_SETTINGS: AppSettings = {
  arabicFontSize: 30,
  urduFontSize: 22,
  displayMode: 'both',
  wallpaper: 'ocean',
  glassLevel: 55,
  qariId: 'alafasy',
  audioMode: 'surah',
  playbackRate: 1,
  autoScrollAudio: true,
  showMarkers: true,
  showBismillahUrdu: true,
  keepScreenOn: true,
  warmTint: false,
};

export const TASBEEH_PRESETS = [
  { id: 'subhan', ar: 'سُبْحَانَ اللّٰهِ', ur: 'اللہ پاک ہے', target: 33 },
  { id: 'hamd', ar: 'اَلْحَمْدُ لِلّٰهِ', ur: 'تمام تعریفیں اللہ کے لیے', target: 33 },
  { id: 'akbar', ar: 'اَللّٰهُ اَكْبَرُ', ur: 'اللہ سب سے بڑا ہے', target: 34 },
  { id: 'istighfar', ar: 'اَسْتَغْفِرُ اللّٰهَ', ur: 'میں اللہ سے معافی مانگتا ہوں', target: 100 },
  { id: 'durood', ar: 'اَللّٰهُمَّ صَلِّ عَلٰى مُحَمَّدٍ', ur: 'درود شریف', target: 100 },
  { id: 'kalima', ar: 'لَا اِلٰهَ اِلَّا اللّٰهُ', ur: 'اللہ کے سوا کوئی معبود نہیں', target: 100 },
];

export const URDU_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toUrduDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => URDU_DIGITS[Number(d)]);
}

export function pad3(n: number): string {
  return String(n).padStart(3, '0');
}

export function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function getQariById(id: string): Qari {
  return QARIS.find((q) => q.id === id) ?? QARIS[0];
}

/**
 * Normalizes Arabic & Urdu text for diacritic-insensitive, alef/ya/ha tolerant search.
 */
export function normalizeForSearch(input: string): string {
  return input
    .toLowerCase()
    // Strip Arabic diacritics & Quranic annotation marks
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    // Normalize Alef variants
    .replace(/[أإآٱٲٳ]/g, 'ا')
    // Normalize Ya / Alif Maqsura / Farsi Yeh
    .replace(/[ىيئېۍێ]/g, 'ی')
    // Normalize Kaf
    .replace(/[ك]/g, 'ک')
    // Normalize Ta Marbuta & Heh variants
    .replace(/[ةۃھہهۀ]/g, 'ہ')
    // Normalize Waw Hamza
    .replace(/[ؤ]/g, 'و')
    // Clean punctuation
    .replace(/[.,;:!?()[\]{}"'«»﴿﴾،؛۔\-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Maps our Indo-Pak DB Surah/Ayah to Islamic Network / Tanzil global ayah id.
 * Surahs 2..114 match 1:1 with globalId (8..6236).
 * For Surah 1 (Indo-Pak DB omits Bismillah as ayah 1), ayahs 1..6 map to Tanzil 2..7.
 */
export function toTanzilAudioAyahId(surah: number, ayah: number, dbGlobalId: number): number {
  if (surah === 1) {
    return Math.min(7, ayah + 1);
  }
  return dbGlobalId;
}

export const FAMOUS_AYAHS = [
  { labelUr: 'آیت الکرسی', surah: 2, ayah: 255 },
  { labelUr: 'آخری آیات سورۃ البقرہ', surah: 2, ayah: 285 },
  { labelUr: 'آیت نور', surah: 24, ayah: 35 },
  { labelUr: 'دعائے ربنا آتنا', surah: 2, ayah: 201 },
  { labelUr: 'دعائے یونسؑ', surah: 21, ayah: 87 },
  { labelUr: 'فَبِأَيِّ آلَاءِ رَبِّكُمَا', surah: 55, ayah: 13 },
  { labelUr: 'إِنَّ مَعَ الْعُسْرِ يُسْرًا', surah: 94, ayah: 6 },
  { labelUr: 'سورة الفاتحة', surah: 1, ayah: 1 },
];

export const DAILY_AYAH_REFS: Array<{ surah: number; ayah: number }> = [
  { surah: 2, ayah: 152 },
  { surah: 2, ayah: 186 },
  { surah: 2, ayah: 255 },
  { surah: 2, ayah: 286 },
  { surah: 3, ayah: 139 },
  { surah: 3, ayah: 159 },
  { surah: 13, ayah: 28 },
  { surah: 14, ayah: 7 },
  { surah: 16, ayah: 97 },
  { surah: 24, ayah: 35 },
  { surah: 29, ayah: 69 },
  { surah: 39, ayah: 53 },
  { surah: 40, ayah: 60 },
  { surah: 55, ayah: 13 },
  { surah: 65, ayah: 3 },
  { surah: 93, ayah: 5 },
  { surah: 94, ayah: 5 },
  { surah: 94, ayah: 6 },
  { surah: 103, ayah: 2 },
  { surah: 112, ayah: 1 },
];
