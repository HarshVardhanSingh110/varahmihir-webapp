import React from 'react';

interface VaramihirLogoProps {
  size?: 'sm' | 'md' | 'lg';
  acronym?: string;
  leagueName?: string;
  tagline?: string;
  showText?: boolean;
  inverted?: boolean;
}

export function HplLogo({
  size = 'md',
  leagueName = 'Varamihir Sports',
  tagline = '',
  showText = true,
}: VaramihirLogoProps) {
  const iconDims =
    size === 'sm'
      ? 'w-9 h-9 rounded-xl'
      : size === 'lg'
        ? 'w-16 h-16 sm:w-20 sm:h-20 rounded-2xl'
        : 'w-11 h-11 rounded-xl';

  const titleSize =
    size === 'sm'
      ? 'text-[17px]'
      : size === 'lg'
        ? 'text-3xl sm:text-4xl'
        : 'text-xl';

  const words = leagueName.trim().split(/\s+/);
  const primary = words[0] || 'Varamihir';
  const rest = words.slice(1).join(' ') || 'Sports';

  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={`relative ${iconDims} shrink-0 overflow-hidden bg-[#0A120D] ring-1 ring-[#22C55E]/40 shadow-md`}
      >
        <img
          src="/varamihir-sports-logo.jpg"
          alt="Varamihir Sports"
          className="h-full w-full object-cover"
        />
      </div>

      {showText && (
        <div className="leading-tight">
          <div className={`font-display font-bold tracking-tight ${titleSize}`}>
            <span className="text-white">{primary}</span>{' '}
            <span className="text-[#4ADE80]">{rest}</span>
          </div>
          {tagline && (
            <div className="text-[11px] font-medium text-emerald-200/70">
              {tagline}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export const VaramihirLogo = HplLogo;
