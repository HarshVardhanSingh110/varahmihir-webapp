import React from 'react';
import type { OverallStandingRow } from '../../engines/standings';

const SEGMENT_COLORS = ['#22C55E', '#84CC16', '#10B981', '#15803D', '#4ADE80', '#059669'];

export function ChampionshipDonut({
  standings,
  totalMatches,
}: {
  standings: OverallStandingRow[];
  totalMatches: number;
}) {
  const totalPoints = standings.reduce((sum, r) => sum + Math.max(0, r.totalPoints), 0);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;
  const segments = standings.map((row, idx) => {
    const share =
      totalPoints > 0
        ? Math.max(0, row.totalPoints) / totalPoints
        : 1 / Math.max(1, standings.length);
    const dash = share * circumference;
    const offset = -cumulative * circumference;
    cumulative += share;
    return {
      row,
      pct: Math.round(share * 100),
      dash: Math.max(0, dash - 5),
      offset,
      color: SEGMENT_COLORS[idx % SEGMENT_COLORS.length],
    };
  });

  return (
    <div className="broadcast-card rounded-3xl p-6 flex flex-col justify-between h-full">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-display text-lg font-bold text-white">Points Share</h3>
        <span className="text-xs font-medium text-slate-400">{totalMatches} matches</span>
      </div>

      <div className="flex items-center justify-center my-2">
        <div className="relative w-40 h-40">
          <svg viewBox="0 0 150 150" className="w-full h-full -rotate-90">
            <circle
              cx="75"
              cy="75"
              r={radius}
              fill="none"
              stroke="var(--vs-ring-track)"
              strokeWidth="18"
            />
            {segments.map((seg) => (
              <circle
                key={seg.row.house.id}
                cx="75"
                cy="75"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth="18"
                strokeLinecap="round"
                strokeDasharray={`${seg.dash} ${circumference}`}
                strokeDashoffset={seg.offset}
                className="transition-all duration-500"
              />
            ))}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-mono-score text-2xl font-extrabold text-white">
              {totalPoints}
            </span>
            <span className="text-[11px] font-medium text-slate-400">Total pts</span>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        {segments.map((seg) => (
          <div key={seg.row.house.id} className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: seg.color }}
              />
              <span className="font-semibold text-slate-200 truncate">
                {seg.row.house.name.replace(' House', '')}
              </span>
            </div>
            <span className="font-mono-score font-bold text-[#4ADE80]">{seg.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
