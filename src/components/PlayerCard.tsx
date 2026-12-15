import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  Loader2,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  SkipBack,
  SkipForward,
  WifiOff,
  X,
} from 'lucide-react';
import { QARIS, formatTime, getQariById, toUrduDigits } from '../lib/constants';
import type { AudioPlayerState } from '../hooks/useAudioPlayer';
import type { PlayScope, SurahMeta } from '../types/quran';

interface PlayerCardProps {
  audio: AudioPlayerState;
  surahs: SurahMeta[];
  surah: SurahMeta | undefined;
  qariId: string;
  playbackRate: number;
  onChangeQari: (id: string) => void;
  onCycleSpeed: () => void;
  onOpenReader: (surahNumber: number, ayahNumber?: number) => void;
}

type PopoverType = 'surah' | 'qari' | 'sleep' | 'scope' | null;

/**
 * Blended Islamic geometric Rub el Hizb + delicate filigree watermark
 * rendered as crisp vector SVG inside the listening glass panel.
 */
const IslamicWatermark: React.FC = () => (
  <svg
    className="player-islamic-bg"
    viewBox="0 0 360 220"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="islamicGlow" cx="50%" cy="50%" r="55%">
        <stop offset="0%" stopColor="rgba(165, 243, 252, 0.22)" />
        <stop offset="60%" stopColor="rgba(56, 189, 248, 0.08)" />
        <stop offset="100%" stopColor="rgba(56, 189, 248, 0)" />
      </radialGradient>
    </defs>

    <circle cx="180" cy="110" r="108" fill="url(#islamicGlow)" />

    {/* Center 8-pointed Rub el Hizb geometric star */}
    <g transform="translate(180 110)" fill="none" stroke="rgba(186, 243, 255, 0.16)" strokeWidth="1.2">
      <circle r="86" strokeDasharray="3 5" opacity="0.55" />
      <circle r="72" opacity="0.45" />
      <rect x="-52" y="-52" width="104" height="104" />
      <rect x="-52" y="-52" width="104" height="104" transform="rotate(45)" />
      <rect x="-34" y="-34" width="68" height="68" opacity="0.65" />
      <rect x="-34" y="-34" width="68" height="68" transform="rotate(45)" opacity="0.65" />
      <circle r="18" stroke="rgba(252, 211, 77, 0.22)" strokeWidth="1.2" />
    </g>

    {/* Subtle left & right corner crescent filigree */}
    <path
      d="M28,110 A30,30 0 1,1 54,142 A23,23 0 1,0 28,110 Z"
      fill="rgba(186, 243, 255, 0.06)"
    />
    <path
      d="M332,110 A30,30 0 1,0 306,142 A23,23 0 1,1 332,110 Z"
      fill="rgba(186, 243, 255, 0.06)"
    />

    {/* Delicate horizontal arabesque divider arcs */}
    <path
      d="M0,18 Q90,2 180,18 T360,18"
      fill="none"
      stroke="rgba(186, 243, 255, 0.09)"
      strokeWidth="0.9"
    />
    <path
      d="M0,202 Q90,218 180,202 T360,202"
      fill="none"
      stroke="rgba(186, 243, 255, 0.09)"
      strokeWidth="0.9"
    />
  </svg>
);

export const PlayerCard: React.FC<PlayerCardProps> = ({
  audio,
  surahs,
  surah,
  qariId,
  playbackRate,
  onChangeQari,
  onCycleSpeed,
  onOpenReader,
}) => {
  const [popover, setPopover] = useState<PopoverType>(null);
  const [surahQuery, setSurahQuery] = useState('');
  const [customMinutes, setCustomMinutes] = useState('20');
  const [draftStart, setDraftStart] = useState(String(audio.rangeStart));
  const [draftEnd, setDraftEnd] = useState(String(audio.rangeEnd));
  const [draftSingle, setDraftSingle] = useState(String(audio.ayahNumber));

  const qari = getQariById(qariId);
  const maxAyah = surah?.ac ?? Math.max(1, audio.surahAyahs.length);
  const progress = audio.duration > 0 ? Math.min(100, (audio.currentTime / audio.duration) * 100) : 0;

  const filteredSurahs = useMemo(() => {
    const q = surahQuery.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        String(s.n) === q ||
        s.ur.includes(q) ||
        s.ar.includes(q) ||
        s.roman.toLowerCase().includes(q) ||
        s.aliases.toLowerCase().includes(q),
    );
  }, [surahQuery, surahs]);

  const togglePopover = (p: Exclude<PopoverType, null>) => {
    if (p === 'scope') {
      setDraftStart(String(audio.rangeStart));
      setDraftEnd(String(audio.rangeEnd));
      setDraftSingle(String(audio.ayahNumber));
    }
    setPopover((prev) => (prev === p ? null : p));
  };

  const scopeLabel =
    audio.playScope === 'ayah'
      ? `آیت ${toUrduDigits(audio.ayahNumber)}`
      : audio.playScope === 'range'
        ? `${toUrduDigits(audio.rangeStart)}–${toUrduDigits(audio.rangeEnd)}`
        : 'مکمل سورۃ';

  const sleepBadge =
    audio.sleepSecondsLeft === null
      ? null
      : audio.sleepSecondsLeft === 0
        ? 'اختتام'
        : formatTime(audio.sleepSecondsLeft);

  const handleApplyCustomSleep = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Number(customMinutes);
    if (Number.isFinite(mins) && mins >= 1 && mins <= 360) {
      audio.setSleepTimer(mins);
      setPopover(null);
    }
  };

  const handleApplyScope = (scope: PlayScope) => {
    if (scope === 'surah') {
      audio.setPlayScope('surah');
      setPopover(null);
      return;
    }
    if (scope === 'ayah') {
      const n = Math.max(1, Math.min(maxAyah, Number(draftSingle) || audio.ayahNumber));
      audio.setPlayScope('ayah');
      audio.setSingleAyahNumber(n);
      const obj = audio.surahAyahs.find((a) => a.a === n);
      if (obj) void audio.playAyah(audio.surahNumber, obj, audio.surahAyahs);
      setPopover(null);
      return;
    }
    const rs = Math.max(1, Math.min(maxAyah, Number(draftStart) || 1));
    const re = Math.max(rs, Math.min(maxAyah, Number(draftEnd) || Math.min(maxAyah, rs + 5)));
    void audio.playRange(audio.surahNumber, rs, re);
    setPopover(null);
  };

  return (
    <section className="glass-panel sharp-box player-panel" aria-label="Tilawat Player">
      <IslamicWatermark />
      <span className="corner-accent corner-tl" aria-hidden="true" />
      <span className="corner-accent corner-tr" aria-hidden="true" />
      <span className="corner-accent corner-bl" aria-hidden="true" />
      <span className="corner-accent corner-br" aria-hidden="true" />
      <span className="panel-grid-overlay" aria-hidden="true" />

      {/* Compact Top Controls Strip: Surah picker, Qari picker, Mode, Sleep, Speed */}
      <div className="player-top-strip">
        <button
          type="button"
          className="mini-glass-pill sharp-box selector-pill"
          onClick={() => togglePopover('surah')}
          title="سورۃ منتخب کریں"
        >
          <span className="qari-dot" />
          <span className="ur-text truncate">
            {surah ? `${toUrduDigits(surah.n)}. ${surah.urShort}` : 'سورۃ'}
          </span>
          <ChevronDown size={10} />
        </button>

        <button
          type="button"
          className="mini-glass-pill sharp-box selector-pill"
          onClick={() => togglePopover('qari')}
          title="قاری منتخب کریں"
        >
          <span className="ur-text truncate">{qari.nameUr}</span>
          <ChevronDown size={10} />
        </button>

        <button
          type="button"
          className={`mini-glass-pill sharp-box compact-pill ${audio.playScope !== 'surah' ? 'pill-active' : ''}`}
          onClick={() => togglePopover('scope')}
          title="تلاوت موڈ"
        >
          <span className="ur-text">{scopeLabel}</span>
        </button>

        {audio.isCachedSource && (
          <span className="mini-glass-tag sharp-box" title="آف لائن محفوظ">
            <WifiOff size={9} />
          </span>
        )}

        <button
          type="button"
          className={`mini-glass-pill sharp-box compact-pill ${audio.sleepSecondsLeft !== null ? 'pill-active' : ''}`}
          onClick={() => togglePopover('sleep')}
          title="سلیپ ٹائمر"
        >
          <Moon size={10} />
          {sleepBadge && <span dir="ltr">{sleepBadge}</span>}
        </button>

        <button
          type="button"
          className="mini-glass-pill sharp-box compact-pill speed-pill"
          onClick={onCycleSpeed}
          title="رفتار"
        >
          {playbackRate}x
        </button>
      </div>

      {/* Popover: Surah Selector (all 114 surahs) */}
      {popover === 'surah' && (
        <div className="player-popover sharp-box glass-popover" role="menu">
          <div className="popover-head">
            <span className="popover-title-inline ur-text">سورۃ منتخب کریں (۱۱۴)</span>
            <button type="button" onClick={() => setPopover(null)} aria-label="بند">
              <X size={15} />
            </button>
          </div>
          <input
            type="text"
            className="popover-search sharp-box ur-text"
            placeholder="سورۃ کا نام یا نمبر۔۔۔"
            value={surahQuery}
            onChange={(e) => setSurahQuery(e.target.value)}
            autoFocus
          />
          <div className="popover-list">
            {filteredSurahs.map((s) => (
              <button
                key={s.n}
                type="button"
                className={`popover-item sharp-box ${s.n === audio.surahNumber ? 'popover-item-active' : ''}`}
                onClick={() => {
                  void audio.selectSurah(s.n, audio.isPlaying, 1);
                  setSurahQuery('');
                  setPopover(null);
                }}
              >
                <span className="ur-text">
                  {toUrduDigits(s.n)}. {s.ur}
                </span>
                <span className="ar-text popover-ar">{s.arShort}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Popover: 16 Qaris Selector */}
      {popover === 'qari' && (
        <div className="player-popover sharp-box glass-popover" role="menu">
          <div className="popover-head">
            <span className="popover-title-inline ur-text">قاری منتخب کریں ({toUrduDigits(QARIS.length)})</span>
            <button type="button" onClick={() => setPopover(null)} aria-label="بند">
              <X size={15} />
            </button>
          </div>
          <div className="popover-list">
            {QARIS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`popover-item sharp-box ${item.id === qariId ? 'popover-item-active' : ''}`}
                onClick={() => {
                  onChangeQari(item.id);
                  setPopover(null);
                }}
              >
                <span className="ur-text">{item.nameUr}</span>
                <span className="popover-sub">{item.styleUr}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Popover: Play Scope */}
      {popover === 'scope' && (
        <div className="player-popover sharp-box glass-popover" role="menu">
          <div className="popover-head">
            <span className="popover-title-inline ur-text">تلاوت کا انداز منتخب کریں</span>
            <button type="button" onClick={() => setPopover(null)} aria-label="بند">
              <X size={15} />
            </button>
          </div>
          <div className="scope-block">
            <button
              type="button"
              className={`scope-option sharp-box ur-text ${audio.playScope === 'surah' ? 'popover-item-active' : ''}`}
              onClick={() => handleApplyScope('surah')}
            >
              مکمل سورۃ (آیت بہ آیت سنک)
            </button>

            <div className="scope-form-row">
              <span className="ur-text">صرف ایک آیت:</span>
              <input
                type="number"
                min={1}
                max={maxAyah}
                value={draftSingle}
                onChange={(e) => setDraftSingle(e.target.value)}
                className="mini-num-input sharp-box"
              />
              <button
                type="button"
                className="mini-apply-btn sharp-box ur-text"
                onClick={() => handleApplyScope('ayah')}
              >
                چلائیں
              </button>
            </div>

            <div className="scope-form-row">
              <span className="ur-text">منتخب حد:</span>
              <input
                type="number"
                min={1}
                max={maxAyah}
                value={draftStart}
                onChange={(e) => setDraftStart(e.target.value)}
                className="mini-num-input sharp-box"
                aria-label="Start ayah"
              />
              <span className="ur-text">تا</span>
              <input
                type="number"
                min={1}
                max={maxAyah}
                value={draftEnd}
                onChange={(e) => setDraftEnd(e.target.value)}
                className="mini-num-input sharp-box"
                aria-label="End ayah"
              />
              <button
                type="button"
                className="mini-apply-btn sharp-box ur-text"
                onClick={() => handleApplyScope('range')}
              >
                چلائیں
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Popover: Sleep Timer */}
      {popover === 'sleep' && (
        <div className="player-popover sharp-box glass-popover" role="menu">
          <div className="popover-head">
            <span className="popover-title-inline ur-text">سلیپ ٹائمر</span>
            <button type="button" onClick={() => setPopover(null)} aria-label="بند">
              <X size={15} />
            </button>
          </div>
          <div className="sleep-grid">
            {[
              { label: 'بند', val: null },
              { label: 'سورۃ ختم', val: 'surah' as const },
              { label: '۵ منٹ', val: 5 },
              { label: '۱۵ منٹ', val: 15 },
              { label: '۳۰ منٹ', val: 30 },
              { label: '۶۰ منٹ', val: 60 },
            ].map((opt) => (
              <button
                key={String(opt.val)}
                type="button"
                className={`sleep-chip sharp-box ur-text ${
                  (opt.val === null && audio.sleepSecondsLeft === null) ||
                  (opt.val === 'surah' && audio.sleepSecondsLeft === 0)
                    ? 'sleep-chip-active'
                    : ''
                }`}
                onClick={() => {
                  audio.setSleepTimer(opt.val);
                  setPopover(null);
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <form className="custom-sleep-row" onSubmit={handleApplyCustomSleep}>
            <span className="ur-text">کسٹم منٹ:</span>
            <input
              type="number"
              min={1}
              max={360}
              value={customMinutes}
              onChange={(e) => setCustomMinutes(e.target.value)}
              className="mini-num-input sharp-box"
            />
            <button type="submit" className="mini-apply-btn sharp-box ur-text">
              سیٹ کریں
            </button>
          </form>
        </div>
      )}

      {/* Spacious Center Live Synced Ayah Display (NO Surah pill / visualizer above it!) */}
      <button
        type="button"
        className="player-synced-box"
        onClick={() => surah && onOpenReader(surah.n, audio.ayahNumber)}
      >
        <div className="synced-ar ar-text" dir="rtl">
          {audio.activeAyah ? audio.activeAyah.ar : surah?.ar ?? 'سورة الفاتحة'}
        </div>
        <div className="synced-ur ur-text" dir="rtl">
          {audio.activeAyah ? audio.activeAyah.ur : surah?.ur ?? 'مقصود القرآن'}
        </div>
      </button>

      {audio.error && <div className="player-error sharp-box ur-text">{audio.error}</div>}

      {/* Progress / Seek Bar */}
      <div className="player-seek-row" dir="ltr">
        <span className="seek-time">{formatTime(audio.currentTime)}</span>
        <div className="seek-track-wrap">
          <div className="seek-track-fill" style={{ width: `${progress}%` }} />
          <input
            type="range"
            min={0}
            max={audio.duration || 100}
            step={0.5}
            value={Math.min(audio.currentTime, audio.duration || 100)}
            onChange={(e) => audio.seek(Number(e.target.value))}
            className="seek-input"
            aria-label="Seek audio"
          />
        </div>
        <span className="seek-time">{formatTime(audio.duration)}</span>
      </div>

      {/* Bottom Row: LEFT = Visualizer | CENTER = Transport Controls | RIGHT = Surah Name + Ayah Number */}
      <div className="player-bottom-bar" dir="ltr">
        {/* LEFT: Visualizer */}
        <div
          className={`player-viz-slot ${audio.isPlaying ? 'wave-active' : ''}`}
          aria-hidden="true"
        >
          <span className="wave-bars">
            {Array.from({ length: 8 }).map((_, i) => (
              <span
                key={i}
                className="wave-bar"
                style={{ animationDelay: `${(i % 4) * 0.14}s` }}
              />
            ))}
          </span>
        </div>

        {/* CENTER: Repeat + Prev + Play/Pause + Next */}
        <div className="player-controls-center">
          <button
            type="button"
            className={`ctrl-icon-btn ${audio.repeatMode !== 'off' ? 'ctrl-active' : ''}`}
            onClick={audio.cycleRepeat}
            aria-label="Repeat"
            title="دہرائیں"
          >
            {audio.repeatMode === 'ayah' ? <Repeat1 size={13} /> : <Repeat size={13} />}
          </button>

          <button
            type="button"
            className="ctrl-icon-btn"
            onClick={audio.prevAyah}
            aria-label="Previous Ayah"
            title="پچھلی آیت"
          >
            <SkipBack size={14} />
          </button>

          <button
            type="button"
            className={`ctrl-play-btn ${audio.isPlaying ? 'playing' : ''}`}
            onClick={() => void audio.togglePlayPause()}
            aria-label={audio.isPlaying ? 'Pause' : 'Play'}
          >
            {audio.isLoading ? (
              <Loader2 size={18} className="spin" />
            ) : audio.isPlaying ? (
              <Pause size={18} fill="currentColor" />
            ) : (
              <Play size={18} fill="currentColor" style={{ marginLeft: 2 }} />
            )}
          </button>

          <button
            type="button"
            className="ctrl-icon-btn"
            onClick={audio.nextAyah}
            aria-label="Next Ayah"
            title="اگلی آیت"
          >
            <SkipForward size={14} />
          </button>
        </div>

        {/* RIGHT: Surah Name & Ayah Number (tap to open in Reader) */}
        <button
          type="button"
          className="player-meta-slot"
          dir="rtl"
          onClick={() => surah && onOpenReader(surah.n, audio.ayahNumber)}
          title="مکمل سورۃ پڑھیں"
        >
          <span className="meta-surah ar-text truncate">{surah?.arShort ?? 'الفاتحة'}</span>
          <span className="meta-ayah ur-text">
            آیت {toUrduDigits(audio.ayahNumber)}/{toUrduDigits(maxAyah)}
          </span>
        </button>
      </div>
    </section>
  );
};
