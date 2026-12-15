import React, { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Loader2,
  Pause,
  Play,
  SkipForward,
  X,
} from 'lucide-react';
import { getQariById, toUrduDigits } from '../lib/constants';
import type { AudioPlayerState } from '../hooks/useAudioPlayer';
import type { SurahMeta } from '../types/quran';

interface DynamicIslandProps {
  audio: AudioPlayerState;
  surah: SurahMeta | undefined;
  qariId: string;
  visible: boolean;
  onOpenReader: (surahNum: number, ayahNum?: number) => void;
}

export const DynamicIsland: React.FC<DynamicIslandProps> = ({
  audio,
  surah,
  qariId,
  visible,
  onOpenReader,
}) => {
  const [expanded, setExpanded] = useState(false);

  if (!visible || (!audio.isPlaying && !audio.hasStarted)) return null;

  const qari = getQariById(qariId);

  return (
    <div className={`dynamic-island ${expanded ? 'island-expanded' : ''}`} dir="ltr">
      <div className="island-bar">
        <button
          type="button"
          className="island-eq-btn"
          onClick={() => setExpanded((v) => !v)}
          aria-label="تلاوت تفصیل"
        >
          <span className={`island-eq ${audio.isPlaying ? 'wave-active' : ''}`}>
            <i />
            <i />
            <i />
            <i />
          </span>
        </button>

        <button
          type="button"
          className="island-info"
          dir="rtl"
          onClick={() => setExpanded((v) => !v)}
        >
          <span className="island-title ur-text">
            {surah?.ur ?? `سورۃ ${audio.surahNumber}`} • آیت {toUrduDigits(audio.ayahNumber)}
          </span>
          <span className="island-sub ur-text">{qari.nameUr}</span>
        </button>

        <div className="island-actions">
          <button
            type="button"
            className="island-btn"
            onClick={() => void audio.togglePlayPause()}
            aria-label={audio.isPlaying ? 'Pause' : 'Play'}
          >
            {audio.isLoading ? (
              <Loader2 size={14} className="spin" />
            ) : audio.isPlaying ? (
              <Pause size={14} fill="currentColor" />
            ) : (
              <Play size={14} fill="currentColor" style={{ marginLeft: 1 }} />
            )}
          </button>
          <button
            type="button"
            className="island-btn"
            onClick={audio.nextAyah}
            aria-label="Next Ayah"
          >
            <SkipForward size={13} />
          </button>
          <button
            type="button"
            className="island-btn"
            onClick={() => setExpanded((v) => !v)}
            aria-label="Expand"
          >
            {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>
      </div>

      {expanded && audio.activeAyah && (
        <div className="island-body" dir="rtl">
          <div className="island-ar ar-text">{audio.activeAyah.ar}</div>
          <div className="island-ur ur-text">{audio.activeAyah.ur}</div>
          <div className="island-footer">
            <button
              type="button"
              className="mini-glass-pill sharp-box ur-text"
              onClick={() => {
                setExpanded(false);
                onOpenReader(audio.surahNumber, audio.ayahNumber);
              }}
            >
              <BookOpen size={12} /> ریڈر میں کھولیں
            </button>
            <button
              type="button"
              className="mini-glass-pill sharp-box ur-text"
              onClick={() => {
                setExpanded(false);
                audio.stopAll();
              }}
            >
              <X size={12} /> بند کریں
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
