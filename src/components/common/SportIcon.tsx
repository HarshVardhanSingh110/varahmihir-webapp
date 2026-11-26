import React from 'react';
import {
  CircleDot,
  Dumbbell,
  Flame,
  Shield,
  Swords,
  Trophy,
} from 'lucide-react';
import type { SportSlug } from '../../types/database';

export const SPORT_META: Record<
  SportSlug,
  {
    label: string;
    accent: string;
    bgClass: string;
    borderClass: string;
    textClass: string;
    tagline: string;
  }
> = {
  cricket: {
    label: 'Cricket',
    accent: '#22C55E',
    bgClass: 'bg-[#22C55E]/15',
    borderClass: 'border-[#22C55E]/35',
    textClass: 'text-[#4ADE80]',
    tagline: 'Overs & Scorecard',
  },
  basketball: {
    label: 'Basketball',
    accent: '#F59E0B',
    bgClass: 'bg-[#22C55E]/12',
    borderClass: 'border-[#22C55E]/30',
    textClass: 'text-amber-600',
    tagline: 'Quarters & Clock',
  },
  volleyball: {
    label: 'Volleyball',
    accent: '#D97706',
    bgClass: 'bg-[#22C55E]/15',
    borderClass: 'border-[#22C55E]/35',
    textClass: 'text-[#4ADE80]',
    tagline: 'Set-by-Set',
  },
  'tug-of-war': {
    label: 'Tug of War',
    accent: '#EF4444',
    bgClass: 'bg-red-500/15',
    borderClass: 'border-red-500/35',
    textClass: 'text-red-400',
    tagline: 'Knockout Rounds',
  },
  pickleball: {
    label: 'Pickleball',
    accent: '#10B981',
    bgClass: 'bg-emerald-500/15',
    borderClass: 'border-emerald-500/35',
    textClass: 'text-[#4ADE80]',
    tagline: 'Singles & Doubles',
  },
  football: {
    label: 'Football',
    accent: '#2563EB',
    bgClass: 'bg-[#22C55E]/15',
    borderClass: 'border-[#22C55E]/35',
    textClass: 'text-[#4ADE80]',
    tagline: 'Halves & Penalties',
  },
};

export function SportIcon({
  slug,
  className = 'w-4 h-4',
}: {
  slug?: SportSlug | string;
  className?: string;
}) {
  switch (slug) {
    case 'cricket':
      return <Flame className={className} />;
    case 'basketball':
      return <CircleDot className={className} />;
    case 'volleyball':
      return <Trophy className={className} />;
    case 'tug-of-war':
      return <Dumbbell className={className} />;
    case 'pickleball':
      return <Swords className={className} />;
    case 'football':
      return <Shield className={className} />;
    default:
      return <Trophy className={className} />;
  }
}

export function SportPill({
  slug,
  name,
  dark = false,
}: {
  slug?: SportSlug;
  name?: string;
  dark?: boolean;
}) {
  const meta = slug ? SPORT_META[slug] : null;
  if (dark) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-100">
        <SportIcon slug={slug} className="w-3 h-3 text-[#4ADE80]" />
        {name || meta?.label || 'Sport'}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
        meta ? `${meta.bgClass} ${meta.borderClass} ${meta.textClass}` : 'bg-[#151E18] border-white/10 text-slate-300'
      }`}
    >
      <SportIcon slug={slug} className="w-3 h-3" />
      {name || meta?.label || 'Sport'}
    </span>
  );
}
