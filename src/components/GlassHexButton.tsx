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
            <stop offset="0%" stopColor="rgba(var(--edge-rgb), 0.24)" />
            <stop offset="45%" stopColor="rgba(var(--glass-rgb), 0.36)" />
            <stop offset="100%" stopColor="rgba(var(--tint-rgb), 0.2)" />
          </linearGradient>
          <linearGradient id={`hxStroke-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgba(var(--edge-rgb), 0.88)" />
            <stop offset="50%" stopColor="rgba(var(--tint-rgb), 0.48)" />
            <stop offset="100%" stopColor="rgba(var(--edge-rgb), 0.78)" />
          </linearGradient>
          <linearGradient id={`hxInner-${uid}`} x1="20%" y1="0%" x2="80%" y2="95%">
            <stop offset="0%" stopColor="rgba(255, 255, 255, 0.34)" />
            <stop offset="35%" stopColor="rgba(255, 255, 255, 0.0)" />
            <stop offset="100%" stopColor="rgba(var(--tint-rgb), 0.2)" />
          </linearGradient>
        </defs>
        {/* Edge-to-edge translucent hex shell */}
        <polygon
          points="26,2 74,2 99,46 74,90 26,90 1,46"
          fill={`url(#hxFill-${uid})`}
          stroke={`url(#hxStroke-${uid})`}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Inner beveled glass rim */}
        <polygon
          points="29,8 71,8 92,46 71,84 29,84 8,46"
          fill={`url(#hxInner-${uid})`}
          stroke="rgba(186, 238, 255, 0.28)"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        {/* Top specular highlight arc */}
        <line x1="32" y1="4.5" x2="68" y2="4.5" stroke="rgba(255,255,255,0.7)" strokeWidth="1.5" strokeLinecap="round" />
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
