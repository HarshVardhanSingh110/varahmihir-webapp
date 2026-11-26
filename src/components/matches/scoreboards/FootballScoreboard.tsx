import React from 'react';
import { ArrowLeftRight, Goal, Square } from 'lucide-react';
import type { FootballScoreData } from '../../../types/scoring';
import type { House } from '../../../types/database';
import { formatClockMMSS } from '../../../lib/format';
import { HouseBadge } from '../../common/HouseBadge';

export function FootballScoreboard({
  score,
  houseA,
  houseB,
}: {
  score: FootballScoreData;
  houseA?: House;
  houseB?: House;
}) {
  const goalsA = score.events.filter(
    (e) => e.side === 'A' && ['goal', 'own_goal', 'penalty_goal'].includes(e.type)
  );
  const goalsB = score.events.filter(
    (e) => e.side === 'B' && ['goal', 'own_goal', 'penalty_goal'].includes(e.type)
  );

  return (
    <div className="space-y-5">
      <div className="navy-score-card rounded-3xl p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
          <div className="flex flex-col items-center md:items-start gap-2">
            <div className="flex items-center gap-3">
              <HouseBadge house={houseA} size="lg" />
              <div className="font-display text-2xl font-extrabold text-white">{houseA?.name}</div>
            </div>
            <div className="font-mono-score text-5xl sm:text-6xl font-extrabold text-white">
              {score.scoreA}
            </div>
            <div className="space-y-0.5 text-xs text-emerald-100">
              {goalsA.map((g) => (
                <div key={g.id}>
                  ⚽ {g.playerName} <span className="text-[#4ADE80] font-mono-score">{g.minute}'</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col items-center justify-center rounded-2xl bg-white/[0.06] border border-white/10 p-4">
            <span className="rounded-full bg-[#22C55E]/20 border border-[#22C55E]/40 px-3 py-0.5 text-xs font-bold uppercase tracking-widest text-[#4ADE80]">
              {score.period}
            </span>
            <div className="font-mono-score text-4xl sm:text-5xl font-extrabold text-white mt-2">
              {formatClockMMSS(score.clockSeconds)}
            </div>
            {score.stoppageMinutes > 0 && (
              <div className="mt-1 text-xs font-mono-score font-bold text-[#4ADE80]">
                +{score.stoppageMinutes} min
              </div>
            )}
            {score.penalties.active && (
              <div className="mt-2 rounded-full bg-white/10 px-3 py-0.5 text-xs font-mono-score font-bold text-[#4ADE80]">
                PEN: {score.penalties.scoreA} - {score.penalties.scoreB}
              </div>
            )}
          </div>

          <div className="flex flex-col items-center md:items-end gap-2">
            <div className="flex items-center gap-3 md:flex-row-reverse">
              <HouseBadge house={houseB} size="lg" />
              <div className="font-display text-2xl font-extrabold text-white">{houseB?.name}</div>
            </div>
            <div className="font-mono-score text-5xl sm:text-6xl font-extrabold text-white">
              {score.scoreB}
            </div>
            <div className="space-y-0.5 text-xs text-emerald-100 md:text-right">
              {goalsB.map((g) => (
                <div key={g.id}>
                  ⚽ {g.playerName} <span className="text-[#4ADE80] font-mono-score">{g.minute}'</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {score.penalties.active && (
        <div className="broadcast-card rounded-3xl p-5">
          <h4 className="font-display text-base font-extrabold uppercase text-white mb-3">
            Penalty Shootout ({score.penalties.scoreA} - {score.penalties.scoreB})
          </h4>
          <div className="space-y-2.5">
            {(['A', 'B'] as const).map((side) => {
              const kicks = score.penalties.kicks.filter((k) => k.side === side);
              return (
                <div key={side} className="flex items-center justify-between gap-3 rounded-2xl bg-[#111914] border border-white/10 px-4 py-2.5">
                  <span className="font-bold text-sm text-white">
                    {side === 'A' ? houseA?.name : houseB?.name}
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    {kicks.map((k) => (
                      <span
                        key={`${side}-${k.kickNumber}`}
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border ${
                          k.scored
                            ? 'bg-emerald-500/15 border-emerald-300 text-[#4ADE80]'
                            : 'bg-red-500/15 border-red-300 text-red-400'
                        }`}
                      >
                        {k.scored ? '✓' : '✕'}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="broadcast-card rounded-3xl p-5">
        <h4 className="font-display text-base font-extrabold uppercase text-white mb-4">
          Match Events
        </h4>
        {score.events.length === 0 ? (
          <div className="text-sm text-slate-400 text-center py-4">No events yet.</div>
        ) : (
          <div className="space-y-2">
            {[...score.events].reverse().map((ev) => {
              const teamName = ev.side === 'A' ? houseA?.short_name : houseB?.short_name;
              return (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-[#111914] border border-white/10 px-4 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono-score font-bold text-[#4ADE80] w-9 shrink-0">
                      {ev.minute}'
                    </span>
                    {ev.type === 'yellow_card' ? (
                      <Square className="w-4 h-4 fill-amber-400 text-amber-500 shrink-0" />
                    ) : ev.type === 'red_card' ? (
                      <Square className="w-4 h-4 fill-red-500 text-red-400 shrink-0" />
                    ) : ev.type === 'substitution' ? (
                      <ArrowLeftRight className="w-4 h-4 text-[#4ADE80] shrink-0" />
                    ) : (
                      <Goal className="w-4 h-4 text-[#4ADE80] shrink-0" />
                    )}
                    <div className="min-w-0">
                      {ev.type === 'substitution' ? (
                        <span className="text-white">
                          <strong className="text-[#4ADE80]">{ev.playerInName}</strong> ON ·{' '}
                          <span className="text-slate-400">{ev.playerName}</span> OFF
                        </span>
                      ) : (
                        <span className="font-bold text-white">
                          {ev.playerName}
                          {ev.assistPlayerName && (
                            <span className="text-slate-400 font-normal"> ({ev.assistPlayerName})</span>
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="rounded-lg bg-[#22C55E]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#4ADE80] shrink-0">
                    {teamName}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
