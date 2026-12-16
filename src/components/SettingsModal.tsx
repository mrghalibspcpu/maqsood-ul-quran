import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ImagePlus,
  Info,
  Trash2,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import { QARIS, WALLPAPERS, toUrduDigits } from '../lib/constants';
import { clearAllAudioCache, listCachedSurahs, removeCachedSurahAudio } from '../lib/audioCache';
import { loadCorrections } from '../lib/dataLoader';
import { applyBackupPayload, buildBackupPayload, resetAllUserData, type BackupPayload } from '../lib/storage';
import type { AppSettings, CorrectionItem, Metadata, SurahMeta, WallpaperTheme } from '../types/quran';

interface SettingsModalProps {
  settings: AppSettings;
  metadata: Metadata | null;
  surahs: SurahMeta[];
  checkingUpdate: boolean;
  onCheckUpdate: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onDataRestored: () => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

type SettingsTab = 'general' | 'audio' | 'about';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  metadata,
  surahs,
  checkingUpdate,
  onCheckUpdate,
  onUpdateSettings,
  onDataRestored,
  onNotify,
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsTab>('general');
  const [cachedList, setCachedList] = useState<Array<{ qariId: string; surah: number; url: string }>>([]);
  const [corrections, setCorrections] = useState<CorrectionItem[]>([]);
  const [showCorrections, setShowCorrections] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const wpFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (tab === 'audio') {
      listCachedSurahs().then(setCachedList).catch(() => {});
    }
    if (tab === 'about' && showCorrections && corrections.length === 0) {
      loadCorrections().then(setCorrections).catch(() => {});
    }
  }, [corrections.length, showCorrections, tab]);

  const handleExport = () => {
    const payload = buildBackupPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `maqsood-ul-quran-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('بیک اپ فائل محفوظ ہو گئی');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as BackupPayload;
        applyBackupPayload(parsed);
        onDataRestored();
        onNotify('بیک اپ بحال ہو گیا');
      } catch {
        onNotify('غلط بیک اپ فائل');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCustomWallpaper = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      onNotify('تصویر 4MB سے چھوٹی ہونی چاہیے');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      onUpdateSettings({ wallpaper: 'custom', customWallpaper: dataUrl });
      onNotify('کسٹم وال پیپر سیٹ ہو گیا');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleReset = () => {
    if (window.confirm('کیا آپ تمام بک مارکس، پسندیدہ سورتیں، نوٹس اور ترتیبات ری سیٹ کرنا چاہتے ہیں؟')) {
      resetAllUserData();
      onDataRestored();
      onNotify('تمام ڈیٹا ری سیٹ ہو گیا');
    }
  };

  const presetKeys = Object.keys(WALLPAPERS) as Array<Exclude<WallpaperTheme, 'custom'>>;

  return (
    <div className="modal-backdrop full-sheet-backdrop" onClick={onClose}>
      <div className="full-sheet glass-popover" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="ur-text modal-title">ترتیبات</h2>
          <button type="button" className="reader-icon-btn sharp-box" onClick={onClose} aria-label="بند کریں">
            <X size={19} />
          </button>
        </div>

        <div className="chip-row">
          <button
            type="button"
            className={`mode-chip sharp-box ur-text ${tab === 'general' ? 'mode-chip-active' : ''}`}
            onClick={() => setTab('general')}
          >
            فونٹ اور وال پیپر
          </button>
          <button
            type="button"
            className={`mode-chip sharp-box ur-text ${tab === 'audio' ? 'mode-chip-active' : ''}`}
            onClick={() => setTab('audio')}
          >
            قاری ({toUrduDigits(QARIS.length)}) و آف لائن
          </button>
          <button
            type="button"
            className={`mode-chip sharp-box ur-text ${tab === 'about' ? 'mode-chip-active' : ''}`}
            onClick={() => setTab('about')}
          >
            تعارف و تصحیح
          </button>
        </div>

        <div className="sheet-scroll">
          {tab === 'general' && (
            <div className="settings-stack">
              {/* Live Typography Preview */}
              <div className="setting-card glass-panel-soft sharp-box preview-card">
                <div className="preview-label ur-text">فونٹ پیش نظارہ</div>
                <div
                  className="ar-text preview-ar"
                  style={{ fontSize: `${settings.arabicFontSize}px`, lineHeight: settings.lineHeightScale + 0.1 }}
                >
                  بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ
                </div>
                <div
                  className="ur-text preview-ur"
                  style={{ fontSize: `${settings.urduFontSize}px`, lineHeight: settings.lineHeightScale }}
                >
                  تمام تعریفیں صرف اللہ ہی کے لیے ہیں، جو تمام جہانوں کا رب ہے۔
                </div>
              </div>

              {/* Font Sliders */}
              <div className="setting-card glass-panel-soft sharp-box">
                <label className="slider-row">
                  <div className="slider-head">
                    <span className="ur-text">عربی فونٹ سائز</span>
                    <span className="slider-val">{toUrduDigits(settings.arabicFontSize)} px</span>
                  </div>
                  <input
                    type="range"
                    min={16}
                    max={48}
                    value={settings.arabicFontSize}
                    onChange={(e) => onUpdateSettings({ arabicFontSize: Number(e.target.value) })}
                  />
                </label>

                <label className="slider-row">
                  <div className="slider-head">
                    <span className="ur-text">اردو فونٹ سائز</span>
                    <span className="slider-val">{toUrduDigits(settings.urduFontSize)} px</span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={34}
                    value={settings.urduFontSize}
                    onChange={(e) => onUpdateSettings({ urduFontSize: Number(e.target.value) })}
                  />
                </label>

                <label className="slider-row">
                  <div className="slider-head">
                    <span className="ur-text">لائن گیپ (Line Spacing)</span>
                    <span className="slider-val">{settings.lineHeightScale.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={1.6}
                    max={2.6}
                    step={0.1}
                    value={settings.lineHeightScale}
                    onChange={(e) => onUpdateSettings({ lineHeightScale: Number(e.target.value) })}
                  />
                </label>

                <label className="slider-row">
                  <div className="slider-head">
                    <span className="ur-text">گلاس شفافیت (Transparency)</span>
                    <span className="slider-val">{toUrduDigits(settings.glassLevel)}%</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={95}
                    value={settings.glassLevel}
                    onChange={(e) => onUpdateSettings({ glassLevel: Number(e.target.value) })}
                  />
                </label>
              </div>

              {/* 7 Realistic Dark Wallpapers + Custom Upload */}
              <div className="setting-card glass-panel-soft sharp-box">
                <div className="setting-section-title ur-text">حقیقت پسندانہ ڈارک وال پیپرز</div>
                <div className="wallpaper-grid">
                  {presetKeys.map((key) => {
                    const wp = WALLPAPERS[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        className={`wp-choice sharp-box ${settings.wallpaper === key ? 'wp-choice-active' : ''}`}
                        onClick={() => onUpdateSettings({ wallpaper: key })}
                      >
                        <div
                          className={`wp-swatch ${wp.bgClass}`}
                          style={wp.bgImage ? { backgroundImage: `url(${wp.bgImage})` } : undefined}
                        />
                        <span className="ur-text wp-name">{wp.labelUr}</span>
                        <span className="ur-text wp-sub">{wp.subtitleUr}</span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    className={`wp-choice sharp-box ${settings.wallpaper === 'custom' ? 'wp-choice-active' : ''}`}
                    onClick={() => wpFileRef.current?.click()}
                  >
                    <div
                      className="wp-swatch wp-custom-swatch"
                      style={
                        settings.customWallpaper
                          ? { backgroundImage: `url(${settings.customWallpaper})` }
                          : undefined
                      }
                    >
                      {!settings.customWallpaper && <ImagePlus size={18} />}
                    </div>
                    <span className="ur-text wp-name">اپنی تصویر</span>
                    <span className="ur-text wp-sub">گیلری سے منتخب</span>
                  </button>
                  <input
                    ref={wpFileRef}
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={handleCustomWallpaper}
                  />
                </div>
              </div>

              {/* Reading Toggles */}
              <div className="setting-card glass-panel-soft sharp-box toggles-card">
                {[
                  { key: 'showMarkers' as const, label: 'پارہ اور رکوع کے نشانات دکھائیں' },
                  { key: 'showBismillahUrdu' as const, label: 'بسم اللہ کا اردو ترجمہ دکھائیں' },
                  { key: 'keepScreenOn' as const, label: 'مطالعے کے دوران اسکرین آن رکھیں' },
                  { key: 'warmTint' as const, label: 'آنکھوں کے آرام کے لیے ہلکی وارم روشنی' },
                  { key: 'autoScrollAudio' as const, label: 'آیت تلاوت پر خودکار اسکرول' },
                ].map((item) => (
                  <label key={item.key} className="toggle-row">
                    <span className="ur-text">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(settings[item.key])}
                      onChange={(e) => onUpdateSettings({ [item.key]: e.target.checked })}
                      className="glass-switch"
                    />
                  </label>
                ))}
              </div>

              {/* Backup / Restore / Reset */}
              <div className="setting-card glass-panel-soft sharp-box">
                <div className="setting-section-title ur-text">بیک اپ اور ڈیٹا</div>
                <div className="backup-btns">
                  <button type="button" className="mini-glass-pill sharp-box ur-text" onClick={handleExport}>
                    <Download size={13} /> بیک اپ محفوظ کریں
                  </button>
                  <button
                    type="button"
                    className="mini-glass-pill sharp-box ur-text"
                    onClick={() => fileRef.current?.click()}
                  >
                    <Upload size={13} /> بیک اپ بحال کریں
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="application/json"
                    style={{ display: 'none' }}
                    onChange={handleImport}
                  />
                </div>
                <button type="button" className="btn-danger-outline sharp-box ur-text" onClick={handleReset}>
                  <Trash2 size={13} /> تمام صارف ڈیٹا ری سیٹ کریں
                </button>
              </div>
            </div>
          )}

          {/* 16 Qaris & Offline Audio Tab */}
          {tab === 'audio' && (
            <div className="settings-stack">
              <div className="setting-card glass-panel-soft sharp-box">
                <div className="setting-section-title ur-text">
                  پسندیدہ قاری منتخب کریں ({toUrduDigits(QARIS.length)} کاپی رائٹ فری قراء)
                </div>
                <div className="qari-select-list">
                  {QARIS.map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      className={`qari-select-row sharp-box ${settings.qariId === q.id ? 'qari-row-active' : ''}`}
                      onClick={() => {
                        onUpdateSettings({ qariId: q.id });
                        onNotify(`قاری: ${q.nameUr}`);
                      }}
                    >
                      <div>
                        <div className="ur-text qari-sel-name">{q.nameUr}</div>
                        <div className="qari-sel-en">{q.nameEn} • {q.styleUr}</div>
                      </div>
                      {settings.qariId === q.id && <CheckCircle2 size={17} className="cyan-icon" />}
                    </button>
                  ))}
                </div>
              </div>

              <div className="setting-card glass-panel-soft sharp-box">
                <div className="slider-head">
                  <span className="ur-text">
                    <WifiOff size={13} /> آف لائن محفوظ شدہ تلاوتیں ({toUrduDigits(cachedList.length)})
                  </span>
                  {cachedList.length > 0 && (
                    <button
                      type="button"
                      className="caption-action ur-text"
                      onClick={async () => {
                        await clearAllAudioCache();
                        setCachedList([]);
                        onNotify('تمام آف لائن آڈیو صاف کر دی گئیں');
                      }}
                    >
                      سب صاف کریں
                    </button>
                  )}
                </div>
                {cachedList.length === 0 ? (
                  <p className="fav-hint ur-text">
                    کسی بھی سورۃ کو کھول کر اوپر ڈاؤن لوڈ بٹن دبانے سے اس کی تلاوت آف لائن محفوظ ہو جائے گی۔
                  </p>
                ) : (
                  <div className="result-list">
                    {cachedList.map((item) => {
                      const sm = surahs.find((s) => s.n === item.surah);
                      const q = QARIS.find((x) => x.id === item.qariId);
                      return (
                        <div key={item.url} className="surah-list-row sharp-box">
                          <div className="idx-mid">
                            <span className="ur-text idx-ur">{sm?.ur ?? `سورۃ ${item.surah}`}</span>
                            <span className="idx-sub ur-text">{q?.nameUr ?? item.qariId}</span>
                          </div>
                          <button
                            type="button"
                            className="bm-del-btn sharp-box"
                            onClick={async () => {
                              await removeCachedSurahAudio(item.qariId, item.surah);
                              setCachedList((prev) => prev.filter((x) => x.url !== item.url));
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* About & Corrections Log */}
          {tab === 'about' && (
            <div className="settings-stack">
              <div className="setting-card glass-panel-soft sharp-box about-hero">
                <img src="./assets/app-icon.png" alt="مقصود القرآن" className="about-icon" />
                <h3 className="ar-text about-title">مقصود القرآن</h3>
                <p className="ur-text about-mission">
                  یہ قرآنِ مجید کا منفرد، غیر جانبدار اور بلا تفریقِ مسلک اردو ترجمہ ہے، جو کسی خاص فرقے سے
                  منسوب نہیں۔ ورژن ۲.۰.۴ — بڑے واضح حروف، بہتر آڈیو لسٹ (۱۰ قراء)، ۲٪ فوکس بلر بغیر غلط ٹچ کے،
                  بڑے ہیکزا بٹنز اور سورۃ نام، مکمل درود شریف، اور بہتر آیات سائزنگ۔
                </p>
                <button
                  type="button"
                  className="btn-primary sharp-box ur-text"
                  disabled={checkingUpdate}
                  onClick={onCheckUpdate}
                  style={{ width: '100%' }}
                >
                  {checkingUpdate ? 'اپ ڈیٹ چیک ہو رہی ہے۔۔۔' : 'نئی اپ ڈیٹ چیک کریں (ان ایپ اپ ڈیٹر)'}
                </button>
              </div>

              {metadata && (
                <div className="setting-card glass-panel-soft sharp-box">
                  <div className="setting-section-title ur-text">
                    <Info size={13} /> ڈیٹا بیس تفصیلات
                  </div>
                  <div className="meta-kv-grid ur-text">
                    <div><span>کل سورتیں</span><strong>{toUrduDigits(metadata.total_surahs)}</strong></div>
                    <div><span>کل آیات</span><strong>{toUrduDigits(metadata.total_ayahs)}</strong></div>
                    <div><span>کل پارے</span><strong>{toUrduDigits(metadata.total_paras)}</strong></div>
                    <div><span>کل رکوع</span><strong>{toUrduDigits(metadata.total_rukus)}</strong></div>
                    <div><span>کل منزلیں</span><strong>{toUrduDigits(metadata.total_manzils)}</strong></div>
                    <div><span>سجدہ تلاوت</span><strong>{toUrduDigits(metadata.total_sajdah_tilawat)}</strong></div>
                    <div><span>تصحیحات لاگ</span><strong>{toUrduDigits(metadata.total_corrections)}</strong></div>
                    <div><span>کل قراء</span><strong>{toUrduDigits(QARIS.length)}</strong></div>
                  </div>
                </div>
              )}

              <div className="setting-card glass-panel-soft sharp-box">
                <button
                  type="button"
                  className="corrections-toggle ur-text"
                  onClick={() => setShowCorrections((v) => !v)}
                >
                  <span>تصحیح شدہ مقامات کا لاگ ({toUrduDigits(metadata?.total_corrections ?? 68)})</span>
                  <span>{showCorrections ? 'بند کریں ▲' : 'دیکھیں ▼'}</span>
                </button>

                {showCorrections && (
                  <div className="corrections-list">
                    {corrections.map((c) => (
                      <div key={c.id} className="corr-item sharp-box">
                        <div className="corr-top">
                          <span className="ayah-num-badge sharp-box">
                            {toUrduDigits(c.surah_number)}:{toUrduDigits(c.ayah_number ?? 0)}
                          </span>
                          <span className="corr-type ur-text">{c.issue_type}</span>
                        </div>
                        {c.notes && <div className="corr-note ur-text">{c.notes}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
