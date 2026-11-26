import React from 'react';
import { Link } from 'react-router-dom';
import { Trophy } from 'lucide-react';
import type { EnrichedMatch } from '../../types/database';
import { HouseBadge } from '../common/HouseBadge';
import { StatusBadge } from '../common/StatusBadge';
import { getCompactScoreDisplay } from '../../engines';

const ROUND_ORDER: Record<string, number> = {
  'round of 16': 1,
  'quarter-final': 2,
  'quarterfinal': 2,
  'semi-final': 3,
  'semifinal': 3,
  'third place': 4,
  'final': 5,
};

export function TournamentBracket({ matches, title }: { matches: EnrichedMatch[]; title?: string }) {
  const bracketMatches = matches.filter(
    (m) =>
      (m.bracket_position !== null && m.bracket_position !== undefined) ||
      (m.round_name && /quarter|semi|final|knockout|round of/i.test(m.round_name))
  );

  if (bracketMatches.length === 0) {
    return (
      <div className="broadcast-card rounded-2xl p-8 text-center text-sm text-slate-400">
        No knockout bracket rounds scheduled for this filter yet.
      </div>
    );
  }

  const grouped = new Map<string, EnrichedMatch[]>();
  for (const m of bracketMatches) {
    const key = m.round_name || 'Knockout Round';
    const arr = grouped.get(key) ?? [];
    arr.push(m);
    grouped.set(key, arr);
  }

  const rounds = Array.from(grouped.entries()).sort(([a], [b]) => {
    const oa = ROUND_ORDER[a.toLowerCase()] ?? 3;
    const ob = ROUND_ORDER[b.toLowerCase()] ?? 3;
    return oa - ob;
  });

  return (
    <div className="broadcast-card rounded-3xl p-5 overflow-x-auto">
      {title && (
        <div className="flex items-center gap-2 mb-5">
          <Trophy className="w-5 h-5 text-[#4ADE80]" />
          <h3 className="font-display text-xl font-extrabold uppercase text-white">{title}</h3>
        </div>
      )}

      <div className="flex items-stretch gap-8 min-w-[640px] pb-2">
        {rounds.map(([roundName, roundMatches], colIdx) => (
          <div key={roundName} className="flex-1 min-w-[260px] flex flex-col">
            <div className="mb-4 flex items-center justify-between border-b border-white/8 pb-2">
              <span className="font-display text-sm font-extrabold uppercase tracking-wider text-[#4ADE80]">
                {roundName}
              </span>
              <span className="text-[11px] text-slate-400">
                {roundMatches.length} {roundMatches.length === 1 ? 'Match' : 'Matches'}
              </span>
            </div>

            <div className="flex-1 flex flex-col justify-around gap-5">
              {roundMatches
                .sort((a, b) => (a.bracket_position ?? 99) - (b.bracket_position ?? 99))
                .map((m) => {
                  const compact = getCompactScoreDisplay(m.score?.score_data);
                  const winA = m.status === 'completed' && m.winner_house_id === m.house_a_id;
                  const winB = m.status === 'completed' && m.winner_house_id === m.house_b_id;
                  const isFinal = /final/i.test(roundName) && !/semi|quarter/i.test(roundName);

                  return (
                    <div key={m.id} className="relative">
                      <Link
                        to={`/match/${m.id}`}
                        className={`block rounded-2xl border p-3.5 transition hover:border-[#22C55E]/60 ${
                          isFinal
                            ? 'bg-[#22C55E]/12/70 border-amber-300'
                            : 'bg-[#111914] border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {m.sport?.name}
                          </span>
                          <StatusBadge status={m.status} />
                        </div>

                        <div className="space-y-1.5">
                          <div
                            className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 ${
                              winA ? 'bg-emerald-500/15 border border-emerald-500/35 text-white' : 'bg-[#0C110E] text-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <HouseBadge house={m.houseA} size="xs" />
                              <span className="text-xs font-bold truncate">{m.houseA?.name}</span>
                            </div>
                            <span className="font-mono-score text-sm font-bold">
                              {m.status === 'scheduled' ? '—' : compact.scoreA}
                            </span>
                          </div>

                          <div
                            className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 ${
                              winB ? 'bg-emerald-500/15 border border-emerald-500/35 text-white' : 'bg-[#0C110E] text-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <HouseBadge house={m.houseB} size="xs" />
                              <span className="text-xs font-bold truncate">{m.houseB?.name}</span>
                            </div>
                            <span className="font-mono-score text-sm font-bold">
                              {m.status === 'scheduled' ? '—' : compact.scoreB}
                            </span>
                          </div>
                        </div>

                        {m.result_summary && (
                          <div className="mt-2 text-[11px] font-semibold text-[#4ADE80] truncate">
                            {m.result_summary}
                          </div>
                        )}
                      </Link>

                      {colIdx < rounds.length - 1 && (
                        <div className="hidden md:block absolute top-1/2 -right-8 w-8 h-px bg-[#CFD9F2]" />
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
