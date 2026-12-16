import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  Hash,
  Loader2,
  Maximize2,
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

type PopoverType = 'surah' | 'qari' | 'sleep' | 'scope' | 'goto' | null;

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
  const [expandedAyah, setExpandedAyah] = useState(false);
  const [surahQuery, setSurahQuery] = useState('');
  const [customMinutes, setCustomMinutes] = useState('20');
  const [draftStart, setDraftStart] = useState(String(audio.rangeStart));
  const [draftEnd, setDraftEnd] = useState(String(audio.rangeEnd));
  const [draftSingle, setDraftSingle] = useState(String(audio.ayahNumber));
  const [gotoInput, setGotoInput] = useState(String(audio.ayahNumber));

  const qari = getQariById(qariId);
  const maxAyah = surah?.ac ?? Math.max(1, audio.surahAyahs.length);
  const progress = audio.duration > 0 ? Math.min(100, (audio.currentTime / audio.duration) * 100) : 0;

  const arText = audio.activeAyah ? audio.activeAyah.ar : surah?.ar ?? 'سورة الفاتحة';
  const urText = audio.activeAyah ? audio.activeAyah.ur : surah?.ur ?? 'مقصود القرآن';
  const totalLen = arText.length + urText.length;

  // 5-tier smart dynamic scaling: HUGE majestic text for short ayahs, crisp readable normal size for long ayahs (zero clipping!)
  const maxSingle = Math.max(arText.length, urText.length);
  const sizeClass =
    totalLen > 420 || maxSingle > 260
      ? 'synced-xl'
      : totalLen > 240 || maxSingle > 150
        ? 'synced-lg'
        : totalLen > 130 || maxSingle > 85
          ? 'synced-md'
          : totalLen > 62
            ? 'synced-sm'
            : 'synced-xs';
  const isLengthy = totalLen > 260 || maxSingle > 165;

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
    if (p === 'goto') {
      setGotoInput(String(audio.ayahNumber));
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

  const jumpToAyah = (targetNum: number) => {
    const n = Math.max(1, Math.min(maxAyah, targetNum));
    audio.setPlayScope('surah');
    const obj = audio.surahAyahs.find((a) => a.a === n);
    if (obj) {
      void audio.playAyah(audio.surahNumber, obj, audio.surahAyahs);
    } else {
      void audio.selectSurah(audio.surahNumber, true, n);
    }
    setPopover(null);
  };

  const handleGotoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    jumpToAyah(Number(gotoInput) || 1);
  };

  const quickStops = useMemo(() => {
    const set = new Set<number>([1, Math.max(1, Math.round(maxAyah * 0.25)), Math.max(1, Math.round(maxAyah * 0.5)), Math.max(1, Math.round(maxAyah * 0.75)), maxAyah]);
    return Array.from(set).sort((a, b) => a - b);
  }, [maxAyah]);

  return (
    <>
      <section className="glass-panel sharp-box player-panel" aria-label="Tilawat Player">
        <span className="corner-accent corner-tl" aria-hidden="true" />
        <span className="corner-accent corner-tr" aria-hidden="true" />
        <span className="corner-accent corner-bl" aria-hidden="true" />
        <span className="corner-accent corner-br" aria-hidden="true" />

        {/* Single Slim Top Strip: Surah picker, Qari picker, Mode, Sleep, Speed */}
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

        {/* Popover: Surah Selector */}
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

        {/* Popover: Go to ANY Ayah shortcut */}
        {popover === 'goto' && (
          <div className="player-popover sharp-box glass-popover" role="menu">
            <div className="popover-head">
              <span className="popover-title-inline ur-text">
                کسی بھی آیت پر جائیں ({surah?.urShort} • ۱ تا {toUrduDigits(maxAyah)})
              </span>
              <button type="button" onClick={() => setPopover(null)} aria-label="بند">
                <X size={15} />
              </button>
            </div>
            <form className="custom-sleep-row" onSubmit={handleGotoSubmit}>
              <span className="ur-text">آیت نمبر:</span>
              <input
                type="number"
                min={1}
                max={maxAyah}
                value={gotoInput}
                onChange={(e) => setGotoInput(e.target.value)}
                className="mini-num-input sharp-box"
                style={{ width: 72 }}
                autoFocus
              />
              <button type="submit" className="mini-apply-btn sharp-box ur-text">
                چلائیں
              </button>
            </form>
            <div className="goto-quick-row">
              {quickStops.map((num) => (
                <button
                  key={num}
                  type="button"
                  className={`sleep-chip sharp-box ur-text ${audio.ayahNumber === num ? 'sleep-chip-active' : ''}`}
                  onClick={() => jumpToAyah(num)}
                >
                  آیت {toUrduDigits(num)}
                </button>
              ))}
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

        {/* Center Live Synced Ayah Display — Smart auto-fit + safe top-anchored scroll + Expand for Ayatul Kursi! */}
        <div className={`player-synced-box ${sizeClass}`}>
          {isLengthy && (
            <button
              type="button"
              className="ayah-expand-btn sharp-box ur-text"
              onClick={() => setExpandedAyah(true)}
              title="مکمل آیت بڑے سائز میں دیکھیں"
            >
              <Maximize2 size={10} /> مکمل
            </button>
          )}
          <button
            type="button"
            className="player-synced-inner"
            onClick={() => (isLengthy ? setExpandedAyah(true) : surah && onOpenReader(surah.n, audio.ayahNumber))}
          >
            <div className="synced-ar ar-text" dir="rtl">
              {arText}
            </div>
            <div className="synced-ur ur-text" dir="rtl">
              {urText}
            </div>
          </button>
        </div>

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

        {/* Bottom Row: LEFT = Visualizer | CENTER = Controls + Go-To-Ayah | RIGHT = Surah Name + Ayah Number */}
        <div className="player-bottom-bar" dir="ltr">
          {/* LEFT: Visualizer */}
          <div className={`player-viz-slot ${audio.isPlaying ? 'wave-active' : ''}`} aria-hidden="true">
            <span className="wave-bars">
              {Array.from({ length: 7 }).map((_, i) => (
                <span key={i} className="wave-bar" style={{ animationDelay: `${(i % 4) * 0.14}s` }} />
              ))}
            </span>
          </div>

          {/* CENTER: Repeat + Prev + Play/Pause + Next + Go-To-Ayah Shortcut */}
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

            <button
              type="button"
              className={`ctrl-icon-btn ${popover === 'goto' ? 'ctrl-active' : ''}`}
              onClick={() => togglePopover('goto')}
              aria-label="Go to any ayah"
              title="کسی بھی آیت پر جائیں"
            >
              <Hash size={13} />
            </button>
          </div>

          {/* RIGHT: Surah Name & Ayah Number */}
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

      {/* Expandable Full-Ayah Liquid Glass Overlay for lengthy ayahs (Ayatul Kursi, 2:282, etc.) */}
      {expandedAyah && (
        <div className="modal-backdrop" onClick={() => setExpandedAyah(false)}>
          <div className="modal-sheet glass-popover sharp-box full-ayah-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="ur-text modal-title">
                {surah?.ur} — آیت {toUrduDigits(audio.ayahNumber)}
              </h3>
              <button
                type="button"
                className="reader-icon-btn sharp-box"
                onClick={() => setExpandedAyah(false)}
                aria-label="بند"
              >
                <X size={17} />
              </button>
            </div>
            <div className="full-ayah-scroll">
              <div className="full-ayah-ar ar-text" dir="rtl">{arText}</div>
              <div className="full-ayah-ur ur-text" dir="rtl">{urText}</div>
            </div>
            <button
              type="button"
              className="btn-primary sharp-box ur-text"
              style={{ width: '100%' }}
              onClick={() => {
                setExpandedAyah(false);
                if (surah) onOpenReader(surah.n, audio.ayahNumber);
              }}
            >
              ریڈر میں پوری سورۃ کھولیں
            </button>
          </div>
        </div>
      )}
    </>
  );
};
