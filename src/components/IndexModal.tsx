import React, { useEffect, useState } from 'react';
import {
  Heart,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { DAILY_AYAH_REFS, TASBEEH_PRESETS, toUrduDigits } from '../lib/constants';
import { loadParasBundle, loadSurahData } from '../lib/dataLoader';
import { loadTasbeehState, saveTasbeehState } from '../lib/storage';
import { hapticTap } from '../lib/native';
import type { Ayah, ParasBundle, ReadingStats, SajdahInfo, SurahMeta } from '../types/quran';

interface IndexModalProps {
  surahs: SurahMeta[];
  sajdahs: SajdahInfo[];
  favorites: number[];
  stats: ReadingStats;
  onToggleFavorite: (surahNum: number) => void;
  onOpenSurah: (surahNum: number, ayahNum?: number) => void;
  onPlaySurah: (surahNum: number) => void;
  onClose: () => void;
}

type IndexTab = 'surahs' | 'paras' | 'manzils' | 'sajdah' | 'tasbeeh';

export const IndexModal: React.FC<IndexModalProps> = ({
  surahs,
  sajdahs,
  favorites,
  stats,
  onToggleFavorite,
  onOpenSurah,
  onPlaySurah,
  onClose,
}) => {
  const [tab, setTab] = useState<IndexTab>('paras');
  const [parasBundle, setParasBundle] = useState<ParasBundle | null>(null);
  const [dailyAyah, setDailyAyah] = useState<{ surah: SurahMeta; ayah: Ayah } | null>(null);

  // Tasbeeh state
  const [tasbeeh, setTasbeeh] = useState(() => loadTasbeehState());
  const currentPreset = TASBEEH_PRESETS.find((p) => p.id === tasbeeh.presetId) ?? TASBEEH_PRESETS[0];

  useEffect(() => {
    loadParasBundle().then(setParasBundle).catch(() => {});
  }, []);

  useEffect(() => {
    const dayIdx = Math.floor(Date.now() / (1000 * 60 * 60 * 24)) % DAILY_AYAH_REFS.length;
    const ref = DAILY_AYAH_REFS[dayIdx];
    const sm = surahs.find((s) => s.n === ref.surah);
    if (!sm) return;
    loadSurahData(ref.surah)
      .then((d) => {
        const found = d.ayahs.find((a) => a.a === ref.ayah);
        if (found) setDailyAyah({ surah: sm, ayah: found });
      })
      .catch(() => {});
  }, [surahs]);

  const handleTasbeehTap = () => {
    void hapticTap('light');
    setTasbeeh((prev) => {
      const nextCount = prev.count + 1;
      const next = {
        ...prev,
        count: nextCount >= currentPreset.target ? 0 : nextCount,
        total: prev.total + 1,
      };
      if (nextCount >= currentPreset.target) void hapticTap('medium');
      saveTasbeehState(next);
      return next;
    });
  };

  const resetTasbeeh = () => {
    void hapticTap('medium');
    const next = { ...tasbeeh, count: 0 };
    setTasbeeh(next);
    saveTasbeehState(next);
  };

  return (
    <div className="modal-backdrop full-sheet-backdrop" onClick={onClose}>
      <div className="full-sheet glass-popover" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="ur-text modal-title">قرآن فہرست اور ٹولز</h2>
          <button type="button" className="reader-icon-btn" onClick={onClose} aria-label="بند کریں">
            <X size={20} />
          </button>
        </div>

        {/* Reading Streak Stats strip */}
        <div className="stats-strip">
          <div className="stat-pill">
            <span className="stat-num">{toUrduDigits(stats.streakDays)}</span>
            <span className="stat-lbl ur-text">دن مسلسل</span>
          </div>
          <div className="stat-pill">
            <span className="stat-num">{toUrduDigits(stats.openedSurahs.length)} / ۱۱۴</span>
            <span className="stat-lbl ur-text">سورتیں پڑھی گئیں</span>
          </div>
          <div className="stat-pill">
            <span className="stat-num">{toUrduDigits(favorites.length)}</span>
            <span className="stat-lbl ur-text">پسندیدہ</span>
          </div>
        </div>

        {/* Tabs */}
        <div className="chip-row scroll-x">
          {[
            { id: 'paras' as const, label: '۳۰ پارے' },
            { id: 'surahs' as const, label: '۱۱۴ سورتیں' },
            { id: 'manzils' as const, label: '۷ منزلیں' },
            { id: 'sajdah' as const, label: '۱۴ سجدے' },
            { id: 'tasbeeh' as const, label: 'تسبیح و آیت' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              className={`mode-chip ur-text ${tab === t.id ? 'mode-chip-active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="sheet-scroll">
          {/* 30 Paras */}
          {tab === 'paras' && (
            <div className="para-grid">
              {(parasBundle?.paras ?? []).map((p) => (
                <button
                  key={p.para}
                  type="button"
                  className="para-card glass-panel-soft"
                  onClick={() => onOpenSurah(p.startSurah, p.startAyah)}
                >
                  <div className="para-card-top">
                    <span className="ayah-num-badge">پارہ {toUrduDigits(p.para)}</span>
                    <span className="para-rukus">{toUrduDigits(p.rukuCount)} رکوع</span>
                  </div>
                  <div className="para-name ar-text">{p.nameUr}</div>
                  <div className="para-range ur-text">
                    {p.startSurahUr} ({toUrduDigits(p.startAyah)}) تا {p.endSurahUr} ({toUrduDigits(p.endAyah)})
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* All 114 Surahs */}
          {tab === 'surahs' && (
            <div className="result-list">
              {surahs.map((s) => {
                const isFav = favorites.includes(s.n);
                return (
                  <div key={s.n} className="surah-list-row glass-panel-soft">
                    <button
                      type="button"
                      className="surah-list-main"
                      onClick={() => onOpenSurah(s.n)}
                    >
                      <span className="idx-num">{toUrduDigits(s.n)}</span>
                      <div className="idx-mid">
                        <span className="ur-text idx-ur">{s.ur}</span>
                        <span className="idx-sub">
                          {toUrduDigits(s.ac)} آیات • {toUrduDigits(s.rk)} رکوع • پارہ {toUrduDigits(s.paras[0])}
                        </span>
                      </div>
                      <span className="ar-text idx-ar">{s.arShort}</span>
                    </button>
                    <div className="surah-row-actions">
                      <button
                        type="button"
                        className="ayah-act-btn"
                        onClick={() => {
                          onPlaySurah(s.n);
                          onClose();
                        }}
                        title="تلاوت"
                      >
                        <Play size={13} fill="currentColor" />
                      </button>
                      <button
                        type="button"
                        className={`ayah-act-btn ${isFav ? 'fav-active' : ''}`}
                        onClick={() => {
                          void hapticTap('light');
                          onToggleFavorite(s.n);
                        }}
                        title="پسندیدہ"
                      >
                        <Heart size={14} fill={isFav ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 7 Manzils */}
          {tab === 'manzils' && (
            <div className="result-list">
              {(parasBundle?.manzils ?? []).map((m) => (
                <button
                  key={m.manzil}
                  type="button"
                  className="result-surah-card glass-panel-soft"
                  onClick={() => onOpenSurah(m.startSurah, 1)}
                >
                  <span className="idx-num">{toUrduDigits(m.manzil)}</span>
                  <div className="idx-mid">
                    <span className="ur-text idx-ur">منزل {toUrduDigits(m.manzil)}</span>
                    <span className="idx-sub ur-text">
                      {m.startSurahUr} تا {m.endSurahUr} • {toUrduDigits(m.surahCount)} سورتیں • {toUrduDigits(m.ayahCount)} آیات
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* 14 Sajdah Tilawat */}
          {tab === 'sajdah' && (
            <div className="result-list">
              {sajdahs.map((sj) => (
                <button
                  key={sj.sajdahNumber}
                  type="button"
                  className="result-card glass-panel-soft"
                  onClick={() => onOpenSurah(sj.surah, sj.ayah)}
                >
                  <div className="result-top">
                    <span className="sajdah-badge ur-text">
                      <Sparkles size={11} /> سجدہ واجب #{toUrduDigits(sj.sajdahNumber)}
                    </span>
                    <span className="result-ref ur-text">
                      {sj.surahNameUr} • آیت {toUrduDigits(sj.ayah)} • پارہ {toUrduDigits(sj.para)}
                    </span>
                  </div>
                  <div className="result-ar ar-text">{sj.ar}</div>
                  <div className="result-ur ur-text">{sj.ur}</div>
                </button>
              ))}
            </div>
          )}

          {/* Digital Glass Tasbeeh + Daily Ayah */}
          {tab === 'tasbeeh' && (
            <div className="tools-pane">
              {dailyAyah && (
                <button
                  type="button"
                  className="daily-ayah-card glass-panel-soft"
                  onClick={() => onOpenSurah(dailyAyah.surah.n, dailyAyah.ayah.a)}
                >
                  <div className="result-top">
                    <span className="sajdah-badge ur-text">آج کی آیت</span>
                    <span className="result-ref ur-text">
                      {dailyAyah.surah.ur} • آیت {toUrduDigits(dailyAyah.ayah.a)}
                    </span>
                  </div>
                  <div className="result-ar ar-text">{dailyAyah.ayah.ar}</div>
                  <div className="result-ur ur-text">{dailyAyah.ayah.ur}</div>
                </button>
              )}

              <div className="tasbeeh-box glass-panel-soft">
                <div className="section-mini-title ur-text">ڈیجیٹل تسبیح</div>
                <div className="chip-row scroll-x">
                  {TASBEEH_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`mode-chip ar-text ${tasbeeh.presetId === p.id ? 'mode-chip-active' : ''}`}
                      onClick={() => {
                        const next = { ...tasbeeh, presetId: p.id, count: 0 };
                        setTasbeeh(next);
                        saveTasbeehState(next);
                      }}
                    >
                      {p.ar}
                    </button>
                  ))}
                </div>

                <div className="tasbeeh-zikr ar-text">{currentPreset.ar}</div>
                <div className="tasbeeh-sub ur-text">{currentPreset.ur}</div>

                <button type="button" className="tasbeeh-orb" onClick={handleTasbeehTap}>
                  <span className="tasbeeh-count">{toUrduDigits(tasbeeh.count)}</span>
                  <span className="tasbeeh-target ur-text">
                    / {toUrduDigits(currentPreset.target)}
                  </span>
                </button>

                <div className="tasbeeh-footer">
                  <span className="ur-text">کل تعداد: {toUrduDigits(tasbeeh.total)}</span>
                  <button type="button" className="mini-glass-pill ur-text" onClick={resetTasbeeh}>
                    <RotateCcw size={12} /> صفر کریں
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
