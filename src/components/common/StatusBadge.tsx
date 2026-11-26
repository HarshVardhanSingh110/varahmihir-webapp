import React from 'react';
import type { MatchStatus } from '../../types/database';

export function StatusBadge({
  status,
  size = 'sm',
  onDark = false,
}: {
  status: MatchStatus;
  size?: 'sm' | 'md';
  onDark?: boolean;
}) {
  const pad = size === 'md' ? 'px-3 py-1 text-xs' : 'px-2.5 py-0.5 text-[11px]';

  if (status === 'live') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full font-bold uppercase tracking-wider ${pad} ${
          onDark
            ? 'bg-red-500/20 border border-red-400/50 text-red-300'
            : 'bg-red-500/15 border border-red-500/35 text-red-400'
        }`}
      >
        <span className="h-2 w-2 rounded-full bg-red-500 animate-live-dot" />
        LIVE
      </span>
    );
  }

  if (status === 'completed') {
    return (
      <span
        className={`inline-flex items-center rounded-full font-bold uppercase tracking-wider ${pad} ${
          onDark
            ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300'
            : 'bg-emerald-500/15 border border-emerald-500/35 text-[#4ADE80]'
        }`}
      >
        Completed
      </span>
    );
  }

  if (status === 'postponed') {
    return (
      <span
        className={`inline-flex items-center rounded-full font-bold uppercase tracking-wider ${pad} ${
          onDark
            ? 'bg-[#22C55E]/20 border border-amber-400/50 text-amber-300'
            : 'bg-[#22C55E]/12 border border-[#22C55E]/30 text-[#4ADE80]'
        }`}
      >
        Postponed
      </span>
    );
  }

  if (status === 'cancelled') {
    return (
      <span
        className={`inline-flex items-center rounded-full font-bold uppercase tracking-wider ${pad} ${
          onDark
            ? 'bg-white/10 border border-white/15 text-slate-300'
            : 'bg-[#151E18] border border-white/10 text-slate-400'
        }`}
      >
        Cancelled
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center rounded-full font-bold uppercase tracking-wider ${pad} ${
        onDark
          ? 'bg-blue-400/20 border border-blue-300/40 text-blue-200'
          : 'bg-[#22C55E]/15 border border-[#22C55E]/35 text-[#4ADE80]'
      }`}
    >
      Upcoming
    </span>
  );
}
