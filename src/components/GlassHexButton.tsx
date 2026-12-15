import React, { useId } from 'react';

interface GlassHexButtonProps {
  icon: React.ReactNode;
  label: string;
  badge?: string | number;
  active?: boolean;
  onClick: () => void;
}

export const GlassHexButton: React.FC<GlassHexButtonProps> = ({
  icon,
  label,
  badge,
  active,
  onClick,
}) => {
  const uid = useId().replace(/:/g, '');

  return (
    <button
      type="button"
      className={`hex-btn ${active ? 'hex-btn-active' : ''}`}
      onClick={onClick}
      aria-label={label}
    >
      <svg className="hex-svg" viewBox="0 0 100 92" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs>
          <linearGradient id={`hxFill-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(165, 232, 255, 0.24)" />
            <stop offset="45%" stopColor="rgba(18, 62, 92, 0.22)" />
            <stop offset="100%" stopColor="rgba(56, 189, 248, 0.16)" />
          </linearGradient>
          <linearGradient id={`hxStroke-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgba(210, 245, 255, 0.82)" />
            <stop offset="50%" stopColor="rgba(103, 212, 255, 0.42)" />
            <stop offset="100%" stopColor="rgba(186, 238, 255, 0.72)" />
          </linearGradient>
          <linearGradient id={`hxInner-${uid}`} x1="20%" y1="0%" x2="80%" y2="95%">
            <stop offset="0%" stopColor="rgba(255, 255, 255, 0.34)" />
            <stop offset="35%" stopColor="rgba(255, 255, 255, 0.0)" />
            <stop offset="100%" stopColor="rgba(56, 189, 248, 0.16)" />
          </linearGradient>
        </defs>
        {/* Outer translucent hex shell */}
        <polygon
          points="27,4 73,4 96,46 73,88 27,88 4,46"
          fill={`url(#hxFill-${uid})`}
          stroke={`url(#hxStroke-${uid})`}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Inner beveled glass rim */}
        <polygon
          points="30,10 70,10 89,46 70,82 30,82 11,46"
          fill={`url(#hxInner-${uid})`}
          stroke="rgba(186, 238, 255, 0.25)"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        {/* Top specular highlight arc */}
        <line x1="33" y1="6.5" x2="67" y2="6.5" stroke="rgba(255,255,255,0.65)" strokeWidth="1.4" strokeLinecap="round" />
      </svg>

      {badge !== undefined && badge !== 0 && badge !== '' && (
        <span className="hex-badge">{badge}</span>
      )}

      <span className="hex-content">
        <span className="hex-icon">{icon}</span>
        <span className="hex-label">{label}</span>
      </span>
    </button>
  );
};
