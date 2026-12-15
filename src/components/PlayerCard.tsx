import React, { useState } from 'react';
import {
  BookOpen,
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
} from 'lucide-react';
import { QARIS, formatTime, getQariById, toUrduDigits } from '../lib/constants';
import type { AudioPlayerState } from '../hooks/useAudioPlayer';
import type { SurahMeta } from '../types/quran';

interface PlayerCardProps {
  audio: AudioPlayerState;
  surah: SurahMeta | undefined;
  qariId: string;
  playbackRate: number;
  onChangeQari: (id: string) => void;
  onCycleSpeed: () => void;
  onOpenReader: (surahNumber: number, ayahNumber?: number) => void;
}

const SPEED_LABELS = [0.75, 1, 1.25, 1.5];

export const PlayerCard: React.FC<PlayerCardProps> = ({
  audio,
  surah,
  qariId,
  playbackRate,
  onChangeQari,
  onCycleSpeed,
  onOpenReader,
}) => {
  const [showQariMenu, setShowQariMenu] = useState(false);
  const [showSleepMenu, setShowSleepMenu] = useState(false);
  const qari = getQariById(qariId);

  const progress = audio.duration > 0 ? Math.min(100, (audio.currentTime / audio.duration) * 100) : 0;

  return (
    <section className="glass-panel player-panel" aria-label="Tilawat Player">
      {/* Subtle tech corner accents mirroring the mockup image */}
      <span className="corner-accent corner-tl" aria-hidden="true" />
      <span className="corner-accent corner-tr" aria-hidden="true" />
      <span className="corner-accent corner-bl" aria-hidden="true" />
      <span className="corner-accent corner-br" aria-hidden="true" />
      <span className="panel-grid-overlay" aria-hidden="true" />

      {/* Top row: Brand badge + Qari picker + Speed/Sleep */}
      <div className="player-top-row">
        <button
          type="button"
          className="mini-glass-pill qari-pill"
          onClick={() => {
            setShowSleepMenu(false);
            setShowQariMenu((v) => !v);
          }}
        >
          <span className="qari-dot" />
          <span className="ur-text truncate">{qari.nameUr}</span>
          <ChevronDown size={13} />
        </button>

        <div className="player-top-actions">
          {audio.isCachedSource && (
            <span className="mini-glass-tag" title="آف لائن محفوظ شدہ">
              <WifiOff size={11} />
            </span>
          )}
          <button
            type="button"
            className={`mini-glass-pill icon-pill ${audio.sleepMinutesLeft !== null ? 'pill-active' : ''}`}
            onClick={() => {
              setShowQariMenu(false);
              setShowSleepMenu((v) => !v);
            }}
            title="سلیپ ٹائمر"
          >
            <Moon size={12} />
            {audio.sleepMinutesLeft !== null && (
              <span>{audio.sleepMinutesLeft === 0 ? 'سورۃ' : toUrduDigits(audio.sleepMinutesLeft)}</span>
            )}
          </button>
          <button
            type="button"
            className="mini-glass-pill speed-pill"
            onClick={onCycleSpeed}
            title="تلاوت کی رفتار"
          >
            {SPEED_LABELS.includes(playbackRate) ? `${playbackRate}x` : `${playbackRate}x`}
          </button>
        </div>
      </div>

      {/* Qari selector popover */}
      {showQariMenu && (
        <div className="player-popover glass-popover" role="menu">
          <div className="popover-title ur-text">قاری منتخب کریں</div>
          <div className="popover-list">
            {QARIS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`popover-item ${item.id === qariId ? 'popover-item-active' : ''}`}
                onClick={() => {
                  onChangeQari(item.id);
                  setShowQariMenu(false);
                }}
              >
                <span className="ur-text">{item.nameUr}</span>
                <span className="popover-sub">{item.styleUr}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Sleep timer popover */}
      {showSleepMenu && (
        <div className="player-popover glass-popover sleep-popover" role="menu">
          <div className="popover-title ur-text">سلیپ ٹائمر</div>
          <div className="sleep-grid">
            {[
              { label: 'بند', val: null },
              { label: 'سورۃ کے اختتام پر', val: 'surah' as const },
              { label: '۵ منٹ', val: 5 },
              { label: '۱۵ منٹ', val: 15 },
              { label: '۳۰ منٹ', val: 30 },
              { label: '۶۰ منٹ', val: 60 },
            ].map((opt) => (
              <button
                key={String(opt.val)}
                type="button"
                className={`sleep-chip ur-text ${
                  (opt.val === null && audio.sleepMinutesLeft === null) ||
                  (opt.val === 'surah' && audio.sleepMinutesLeft === 0) ||
                  opt.val === audio.sleepMinutesLeft
                    ? 'sleep-chip-active'
                    : ''
                }`}
                onClick={() => {
                  audio.setSleepTimer(opt.val);
                  setShowSleepMenu(false);
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Center Display: Surah Title + Waveform + Read Shortcut */}
      <div className="player-center">
        <button
          type="button"
          className="player-title-btn"
          onClick={() => surah && onOpenReader(surah.n, audio.ayahNumber ?? undefined)}
        >
          <div className="player-eyebrow">
            <span className="player-badge-num">
              {surah ? `سورۃ ${toUrduDigits(surah.n)}` : 'تلاوتِ قرآن'}
            </span>
            {surah && (
              <span className="player-meta-dots">
                {toUrduDigits(surah.ac)} آیات • پارہ {toUrduDigits(surah.paras[0])}
                {audio.mode === 'ayah' && audio.ayahNumber ? ` • آیت ${toUrduDigits(audio.ayahNumber)}` : ''}
              </span>
            )}
          </div>
          <div className="player-surah-ar ar-text">
            {surah ? surah.ar : 'سورة الفاتحة'}
          </div>
          <div className="player-surah-ur ur-text">
            {surah ? surah.ur : 'مقصود القرآن — تلاوت'}
          </div>
        </button>

        {/* Animated subtle cyan glass visualizer */}
        <div className={`wave-bars ${audio.isPlaying ? 'wave-active' : ''}`} aria-hidden="true">
          {Array.from({ length: 18 }).map((_, i) => (
            <span key={i} className="wave-bar" style={{ animationDelay: `${(i % 6) * 0.14}s` }} />
          ))}
        </div>
      </div>

      {/* Error banner if offline stream fails */}
      {audio.error && <div className="player-error ur-text">{audio.error}</div>}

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

      {/* Bottom Controls Row */}
      <div className="player-controls-row" dir="ltr">
        <button
          type="button"
          className={`ctrl-icon-btn ${audio.repeatMode !== 'off' ? 'ctrl-active' : ''}`}
          onClick={audio.cycleRepeat}
          aria-label="Repeat"
          title="دہرائیں"
        >
          {audio.repeatMode === 'ayah' ? <Repeat1 size={17} /> : <Repeat size={17} />}
        </button>

        <button
          type="button"
          className="ctrl-icon-btn ctrl-skip"
          onClick={audio.prevSurah}
          aria-label="Previous Surah"
          title="پچھلی سورۃ"
        >
          <SkipBack size={18} />
        </button>

        <button
          type="button"
          className={`ctrl-play-btn ${audio.isPlaying ? 'playing' : ''}`}
          onClick={() => void audio.togglePlayPause()}
          aria-label={audio.isPlaying ? 'Pause' : 'Play'}
        >
          {audio.isLoading ? (
            <Loader2 size={22} className="spin" />
          ) : audio.isPlaying ? (
            <Pause size={22} fill="currentColor" />
          ) : (
            <Play size={22} fill="currentColor" style={{ marginLeft: 2 }} />
          )}
        </button>

        <button
          type="button"
          className="ctrl-icon-btn ctrl-skip"
          onClick={audio.nextSurah}
          aria-label="Next Surah"
          title="اگلی سورۃ"
        >
          <SkipForward size={18} />
        </button>

        <button
          type="button"
          className="ctrl-icon-btn ctrl-read-btn"
          onClick={() => surah && onOpenReader(surah.n, audio.ayahNumber ?? undefined)}
          aria-label="Open Surah in Reader"
          title="مکمل سورۃ پڑھیں"
        >
          <BookOpen size={16} />
        </button>
      </div>
    </section>
  );
};
