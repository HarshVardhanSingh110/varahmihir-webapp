import React from 'react';
import type { House } from '../../types/database';

interface HouseBadgeProps {
  house?: Pick<House, 'name' | 'short_name' | 'logo_url' | 'theme_color'>;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  xs: { box: 'w-6 h-6', font: 11 },
  sm: { box: 'w-8 h-8', font: 12 },
  md: { box: 'w-10 h-10', font: 13 },
  lg: { box: 'w-14 h-14', font: 15 },
  xl: { box: 'w-20 h-20', font: 18 },
};

export function HouseBadge({ house, size = 'md', className = '' }: HouseBadgeProps) {
  const color = house?.theme_color || '#22C55E';
  const shortName = (house?.short_name || 'VS').slice(0, 3);
  const dims = SIZE_MAP[size];

  if (house?.logo_url) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden rounded-full border-2 bg-white flex items-center justify-center ${dims.box} ${className}`}
        style={{ borderColor: color }}
      >
        <img src={house.logo_url} alt={house.name} className="h-full w-full object-cover" />
      </div>
    );
  }

  return (
    <div
      className={`relative shrink-0 flex items-center justify-center select-none ${dims.box} ${className}`}
      title={house?.name}
    >
      <svg viewBox="0 0 48 48" className="w-full h-full drop-shadow-sm">
        <defs>
          <linearGradient id={`sh-${shortName}-${color.replace('#', '')}`} x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={color} />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
        </defs>
        <path
          d="M24 3L42 10V23.5C42 34.8 34.3 42.6 24 45.5C13.7 42.6 6 34.8 6 23.5V10L24 3Z"
          fill={`url(#sh-${shortName}-${color.replace('#', '')})`}
          stroke="rgba(255,255,255,0.35)"
          strokeWidth="1.5"
        />
        <path
          d="M24 6.5L38.5 12.2V23.5C38.5 32.8 32.2 39.3 24 41.8C15.8 39.3 9.5 32.8 9.5 23.5V12.2L24 6.5Z"
          fill="none"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="1"
        />
        <text
          x="24"
          y="28.5"
          textAnchor="middle"
          fill="#FFFFFF"
          fontFamily="'Space Grotesk', sans-serif"
          fontWeight="700"
          fontSize={dims.font}
          letterSpacing="0.5"
        >
          {shortName}
        </text>
      </svg>
    </div>
  );
}
