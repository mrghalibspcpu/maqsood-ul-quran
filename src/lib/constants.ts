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

/**
 * 16 open, copyright-free Quran reciters served via canonical HTTPS CDNs
 * (Islamic Network CDN & MP3Quran) — all supporting ayah-by-ayah live sync.
 * Default Qari: Mishary Rashid Alafasy.
 */
export const QARIS: Qari[] = [
  {
    id: 'alafasy',
    nameUr: 'مشاري راشد العفاسي',
    nameEn: 'Mishary Alafasy',
    styleUr: 'مرتل • ڈیفالٹ',
    surahUrl: (p) => `https://server8.mp3quran.net/afs/${p}.mp3`,
    surahFallbackUrl: (n) => `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${n}.mp3`,
    ayahUrl: (id) => `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${id}.mp3`,
  },
  {
    id: 'abdulbasit',
    nameUr: 'عبد الباسط عبد الصمد',
    nameEn: 'Abdul Basit (Murattal)',
    styleUr: 'مرتل',
    surahUrl: (p) => `https://server7.mp3quran.net/basit/${p}.mp3`,
    surahFallbackUrl: (n) => `https://cdn.islamic.network/quran/audio-surah/128/ar.abdulbasitmurattal/${n}.mp3`,
    ayahUrl: (id) => `https://cdn.islamic.network/quran/audio/128/ar.abdulbasitmurattal/${id}.mp3`,
  },
  {
    id: 'abdulsamad',
    nameUr: 'عبد الباسط (مجود)',
    nameEn: 'Abdul Basit (Mujawwad)',
    styleUr: 'مجود',
    surahUrl: (p) => `https://server7.mp3quran.net/basit_mjwd/${p}.mp3`,
    surahFallbackUrl: (n) => `https://cdn.islamic.network/quran/audio-surah/128/ar.abdulsamad/${n}.mp3`,
    ayahUrl: (id) => `https://cdn.islamic.network/quran/audio/64/ar.abdulsamad/${id}.mp3`,
  },
  {
    id: 'husary',
    nameUr: 'محمود خلیل الحصری',
    nameEn: 'Mahmoud Al-Husary',
    styleUr: 'مرتل',
    surahUrl: (p) => `https://server13.mp3quran.net/husr/${p}.mp3`,
    surahFallbackUrl: (n) => `https://cdn.islamic.network/quran/audio-surah/128/ar.husary/${n}.mp3`,
    ayahUrl: (id) => `https://cdn.islamic.network/quran/audio/128/ar.husary/${id}.mp3`,
  },
  {
    id: 'husarymujawwad',
    nameUr: 'محمود خلیل الحصری (مجود)',
    nameEn: 'Al-Husary (Mujawwad)',
    styleUr: 'مجود',
    surahUrl: (p) => `https://server13.mp3quran.net/husr/Almusshaf-Al-Mojawwad/${p}.mp3`,
    surahFallbackUrl: (n) => `https://cdn.islamic.network/quran/audio-surah/128/ar.husarymujawwad/${n}.mp3`,
    ayahUrl: (id) => `https://cdn.islamic.network/quran/audio/128/ar.husarymujawwad/${id}.mp3`,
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
    id: 'sudais',
    nameUr: 'عبد الرحمن السديس',
    nameEn: 'Abdur-Rahman Sudais',
    styleUr: 'حرم مکی',
    surahUrl: (p) => `https://server11.mp3quran.net/sds/${p}.mp3`,
    surahFallbackUrl: (n) => `https://cdn.islamic.network/quran/audio-surah/128/ar.abdurrahmaansudais/${n}.mp3`,
    ayahUrl: (id) => `https://cdn.islamic.network/quran/audio/128/ar.abdurrahmaansudais/${id}.mp3`,
  },
  {
    id: 'shuraim',
    nameUr: 'سعود الشریم',
    nameEn: 'Saud Al-Shuraim',
    styleUr: 'حرم مکی',
    surahUrl: (p) => `https://server7.mp3quran.net/shur/${p}.mp3`,
    surahFallbackUrl: (n) => `https://cdn.islamic.network/quran/audio-surah/128/ar.saoodshuraym/${n}.mp3`,
    ayahUrl: (id) => `https://cdn.islamic.network/quran/audio/64/ar.saoodshuraym/${id}.mp3`,
  },
  {
    id: 'minshawi',
    nameUr: 'محمد صديق المنشاوي',
    nameEn: 'Al-Minshawi (Murattal)',
    styleUr: 'مرتل',
    surahUrl: (p) => `https://server10.mp3quran.net/minsh/${p}.mp3`,
    surahFallbackUrl: (n) => `https://cdn.islamic.network/quran/audio-surah/128/ar.minshawi/${n}.mp3`,
    ayahUrl: (id) => `https://cdn.islamic.network/quran/audio/128/ar.minshawi/${id}.mp3`,
  },
  {
    id: 'minshawimujawwad',
    nameUr: 'المنشاوي (مجود)',
    nameEn: 'Al-Minshawi (Mujawwad)',
    styleUr: 'مجود',
    surahUrl: (p) => `https://server10.mp3quran.net/minsh/Almusshaf-Al-Mojawwad/${p}.mp3`,
    surahFallbackUrl: (n) => `https://cdn.islamic.network/quran/audio-surah/128/ar.minshawimujawwad/${n}.mp3`,
    ayahUrl: (id) => `https://cdn.islamic.network/quran/audio/64/ar.minshawimujawwad/${id}.mp3`,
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
    id: 'shatri',
    nameUr: 'ابو بکر الشاطری',
    nameEn: 'Abu Bakr Al-Shatri',
    styleUr: 'مرتل',
    surahUrl: (p) => `https://server11.mp3quran.net/shatri/${p}.mp3`,
    surahFallbackUrl: (n) => `https://cdn.islamic.network/quran/audio-surah/128/ar.shaatree/${n}.mp3`,
    ayahUrl: (id) => `https://cdn.islamic.network/quran/audio/128/ar.shaatree/${id}.mp3`,
  },
  {
    id: 'ajmy',
    nameUr: 'احمد بن علی العجمی',
    nameEn: 'Ahmad Al-Ajmy',
    styleUr: 'مرتل',
    surahUrl: (p) => `https://server10.mp3quran.net/ajm/${p}.mp3`,
    surahFallbackUrl: (n) => `https://cdn.islamic.network/quran/audio-surah/128/ar.ahmedajamy/${n}.mp3`,
    ayahUrl: (id) => `https://cdn.islamic.network/quran/audio/128/ar.ahmedajamy/${id}.mp3`,
  },
  {
    id: 'hudhaify',
    nameUr: 'علی الحذیفی',
    nameEn: 'Ali Al-Hudhaify',
    styleUr: 'مسجد نبوی',
    surahUrl: (p) => `https://server9.mp3quran.net/hthfi/${p}.mp3`,
    surahFallbackUrl: (n) => `https://cdn.islamic.network/quran/audio-surah/128/ar.hudhaify/${n}.mp3`,
    ayahUrl: (id) => `https://cdn.islamic.network/quran/audio/128/ar.hudhaify/${id}.mp3`,
  },
  {
    id: 'ayyoub',
    nameUr: 'محمد ایوب',
    nameEn: 'Muhammad Ayyoub',
    styleUr: 'مسجد نبوی',
    surahUrl: (p) => `https://server8.mp3quran.net/ayyub/${p}.mp3`,
    surahFallbackUrl: (n) => `https://cdn.islamic.network/quran/audio-surah/128/ar.muhammadayyoub/${n}.mp3`,
    ayahUrl: (id) => `https://cdn.islamic.network/quran/audio/128/ar.muhammadayyoub/${id}.mp3`,
  },
  {
    id: 'hanirifai',
    nameUr: 'ہانی الرفاعی',
    nameEn: 'Hani Ar-Rifai',
    styleUr: 'مرتل',
    surahUrl: (p) => `https://server8.mp3quran.net/hani/${p}.mp3`,
    surahFallbackUrl: (n) => `https://cdn.islamic.network/quran/audio-surah/128/ar.hanirifai/${n}.mp3`,
    ayahUrl: (id) => `https://cdn.islamic.network/quran/audio/128/ar.hanirifai/${id}.mp3`,
  },
];

export const APP_VERSION = '2.0.2';
export const APP_VERSION_CODE = 4;
export const GITHUB_REPO = 'mrghalibspcpu/maqsood-ul-quran';

/** 6 default Surahs filling Row 5 so the Favorites row is never empty. */
export const DEFAULT_FAVORITES: number[] = [32, 44, 59, 19, 78, 112];

export interface ThemePalette {
  accent: string;
  accentBright: string;
  glassRgb: string;
  edgeRgb: string;
  tintRgb: string;
}

export const WALLPAPERS: Record<
  Exclude<WallpaperTheme, 'custom'>,
  { labelUr: string; subtitleUr: string; bgImage: string; bgClass: string; palette: ThemePalette }
> = {
  sapphire: {
    labelUr: 'نیلگوں گہرائی',
    subtitleUr: 'گہرا نیلا پانی',
    bgImage: './assets/wallpaper-sapphire-depths.jpg',
    bgClass: 'wp-ocean',
    palette: {
      accent: '#38bdf8',
      accentBright: '#a5f3fc',
      glassRgb: '10, 46, 78',
      edgeRgb: '165, 236, 255',
      tintRgb: '56, 189, 248',
    },
  },
  ocean: {
    labelUr: 'نیلا سمندر',
    subtitleUr: 'آبی لہروں کی روشنی',
    bgImage: './assets/wallpaper-dark-ocean.jpg',
    bgClass: 'wp-ocean',
    palette: {
      accent: '#0ea5e9',
      accentBright: '#bae6fd',
      glassRgb: '6, 40, 68',
      edgeRgb: '148, 224, 255',
      tintRgb: '14, 165, 233',
    },
  },
  amethyst: {
    labelUr: 'شاہی جامنی',
    subtitleUr: 'گہرا بنفشی ریشم',
    bgImage: './assets/wallpaper-royal-amethyst.jpg',
    bgClass: 'wp-amethyst',
    palette: {
      accent: '#a78bfa',
      accentBright: '#ddd6fe',
      glassRgb: '44, 18, 76',
      edgeRgb: '216, 196, 255',
      tintRgb: '167, 139, 250',
    },
  },
  crimson: {
    labelUr: 'گہرا عنابی',
    subtitleUr: 'یاقوتی روشنی کی لہریں',
    bgImage: './assets/wallpaper-deep-crimson.jpg',
    bgClass: 'wp-crimson',
    palette: {
      accent: '#fb7185',
      accentBright: '#fecdd3',
      glassRgb: '72, 14, 28',
      edgeRgb: '255, 190, 204',
      tintRgb: '244, 63, 94',
    },
  },
  amber: {
    labelUr: 'سنہرا سیاہ',
    subtitleUr: 'سیاہ شیشہ اور سنہری نور',
    bgImage: './assets/wallpaper-obsidian-gold.jpg',
    bgClass: 'wp-amber',
    palette: {
      accent: '#fbbf24',
      accentBright: '#fde68a',
      glassRgb: '56, 38, 12',
      edgeRgb: '255, 224, 150',
      tintRgb: '245, 158, 11',
    },
  },
  aurora: {
    labelUr: 'ارورا فیروزی',
    subtitleUr: 'ستارے اور فیروزی روشنی',
    bgImage: './assets/wallpaper-aurora-teal.jpg',
    bgClass: 'wp-aurora',
    palette: {
      accent: '#2dd4bf',
      accentBright: '#99f6e4',
      glassRgb: '8, 52, 56',
      edgeRgb: '162, 246, 236',
      tintRgb: '45, 212, 191',
    },
  },
  rose: {
    labelUr: 'شبِ گلاب',
    subtitleUr: 'گہرا گلابی اور آلوبخارا',
    bgImage: './assets/wallpaper-rose-midnight.jpg',
    bgClass: 'wp-rose',
    palette: {
      accent: '#f472b6',
      accentBright: '#fbcfe8',
      glassRgb: '68, 18, 50',
      edgeRgb: '252, 194, 224',
      tintRgb: '236, 72, 153',
    },
  },
};

export const DEFAULT_SETTINGS: AppSettings = {
  arabicFontSize: 22,
  urduFontSize: 16,
  lineHeightScale: 2.0,
  displayMode: 'both',
  wallpaper: 'sapphire',
  customWallpaper: null,
  glassLevel: 68,
  qariId: 'alafasy',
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

export function normalizeForSearch(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200B-\u200F\uFEFF]/g, '')
    .replace(/[أإآٱٲٳٵ]/g, 'ا')
    .replace(/[ىيئېۍێے]/g, 'ی')
    .replace(/[كڪګ]/g, 'ک')
    .replace(/[ةۃھہهۀ]/g, 'ہ')
    .replace(/[ؤۄ]/g, 'و')
    .replace(/[ں]/g, 'ن')
    .replace(/الرحمان/g, 'الرحمن')
    .replace(/رحمان/g, 'رحمن')
    .replace(/بی\s*شک/g, 'بیشک')
    .replace(/زکو[اۃہت]/g, 'زکو')
    .replace(/صلو[اۃہت]/g, 'صلو')
    .replace(/صلا[ۃہت]/g, 'صلو')
    .replace(/حیو[اۃہت]/g, 'حیو')
    .replace(/[.,;:!?()[\]{}"'«»﴿﴾،؛۔\-_/\\|@#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const SEARCH_TERM_ALIASES: Record<string, string[]> = {
  namaz: ['نماز', 'صلو'],
  salah: ['نماز', 'صلو'],
  salat: ['نماز', 'صلو'],
  roza: ['روزہ', 'صوم', 'صیام'],
  zakat: ['زکو'],
  hajj: ['حج'],
  sabr: ['صبر'],
  shukr: ['شکر'],
  shukar: ['شکر'],
  jannat: ['جنت', 'باغات'],
  jahannam: ['جہنم', 'دوزخ'],
  dua: ['دعا', 'پکار'],
  tawbah: ['توبہ'],
  taubah: ['توبہ'],
  toba: ['توبہ'],
  rizq: ['رزق', 'روزی'],
  rehman: ['رحمن'],
  rahman: ['رحمن'],
  rahim: ['رحیم'],
  rehm: ['رحم'],
  rehmat: ['رحمت'],
  allah: ['اللہ'],
  iman: ['ایمان'],
  taqwa: ['تقوی'],
  shirk: ['شرک'],
  maut: ['موت'],
  qiyamat: ['قیامت'],
  walidain: ['والدین', 'مان باپ'],
  parents: ['والدین', 'مان باپ'],
  maghfirat: ['مغفرت', 'بخشش'],
  maafi: ['معاف', 'بخشش', 'مغفرت'],
  quran: ['قران'],
  rasool: ['رسول'],
  nabi: ['نبی'],
  shaitan: ['شیطان'],
  gunah: ['گناہ'],
  angel: ['فرشت'],
  farishtay: ['فرشت'],
  musa: ['موسی'],
  isa: ['عیسی'],
  ibrahim: ['ابراہیم'],
  yusuf: ['یوسف'],
  nooh: ['نوح'],
  muhammad: ['محمد'],
  مان: ['مان', 'والدہ', 'والدین'],
  باپ: ['باپ', 'والد', 'والدین'],
  والدین: ['والدین', 'مان'],
  بخشش: ['بخشش', 'مغفرت', 'معاف'],
  مغفرت: ['مغفرت', 'بخشش'],
  جہنم: ['جہنم', 'دوزخ', 'اگ'],
  دوزخ: ['دوزخ', 'جہنم'],
  نماز: ['نماز', 'صلو'],
  روزہ: ['روزہ', 'صوم', 'روزی'],
};

export const FAMOUS_SEARCH_SHORTCUTS: Array<{
  terms: string[];
  surah: number;
  ayah: number;
  labelUr: string;
}> = [
  { terms: ['ایت الکرسی', 'ayatul kursi', 'ayat ul kursi', 'kursi'], surah: 2, ayah: 255, labelUr: 'آیت الکرسی' },
  { terms: ['ایت نور', 'ayat noor', 'noor'], surah: 24, ayah: 35, labelUr: 'آیت نور' },
  { terms: ['دعای یونس', 'دعا یونس', 'dua yunus', 'la ilaha illa anta'], surah: 21, ayah: 87, labelUr: 'دعائے یونسؑ' },
  { terms: ['ربنا اتنا', 'rabbana atina'], surah: 2, ayah: 201, labelUr: 'دعائے ربنا آتنا' },
  { terms: ['اخری ایات بقرہ', 'last two ayahs baqarah', 'amanar rasool'], surah: 2, ayah: 285, labelUr: 'آخری آیات البقرہ' },
  { terms: ['فبای الاء', 'fabiayyi'], surah: 55, ayah: 13, labelUr: 'فَبِأَيِّ آلَاءِ رَبِّكُمَا' },
];

export function expandTokenVariants(token: string): string[] {
  const norm = normalizeForSearch(token);
  if (!norm) return [];
  const out = new Set<string>([norm]);
  const direct = SEARCH_TERM_ALIASES[token.toLowerCase()] ?? SEARCH_TERM_ALIASES[norm];
  if (direct) {
    direct.forEach((v) => out.add(normalizeForSearch(v)));
  }
  return Array.from(out).filter((v) => v.length > 0);
}

export function tokenizeSearchQuery(input: string): string[] {
  const norm = normalizeForSearch(input);
  if (!norm) return [];
  return norm.split(' ').filter((t) => t.length > 0);
}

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
