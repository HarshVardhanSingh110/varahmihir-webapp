import React from 'react';
import { Award, Timer } from 'lucide-react';
import type { TugOfWarScoreData } from '../../../types/scoring';
import type { House } from '../../../types/database';
import { HouseBadge } from '../../common/HouseBadge';

export function TugOfWarScoreboard({
  score,
  houseA,
  houseB,
}: {
  score: TugOfWarScoreData;
  houseA?: House;
  houseB?: House;
}) {
  const needed = Math.ceil(score.config.bestOf / 2);

  return (
    <div className="space-y-5">
      <div className="navy-score-card rounded-3xl p-6">
        <div className="flex items-center justify-between mb-5 text-xs">
          <span className="font-bold uppercase tracking-widest text-[#4ADE80]">
            Best of {score.config.bestOf} Rounds
          </span>
          <span className="text-emerald-100 font-semibold">{score.statusNote}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
          <div className="flex items-center gap-4">
            <HouseBadge house={houseA} size="lg" />
            <div>
              <div className="font-display text-2xl font-extrabold text-white">{houseA?.name}</div>
              <div className="flex gap-1.5 mt-2">
                {Array.from({ length: needed }).map((_, i) => (
                  <span
                    key={i}
                    className={`h-2.5 w-8 rounded-full ${
                      i < score.roundsWonA ? 'bg-[#22C55E]' : 'bg-white/15'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-4 text-center">
            <div className="text-[11px] font-bold uppercase tracking-widest text-blue-200">
              Rounds Won
            </div>
            <div className="font-mono-score text-5xl font-extrabold text-white mt-1">
              {score.roundsWonA} <span className="text-blue-300/40">-</span> {score.roundsWonB}
            </div>
          </div>

          <div className="flex items-center md:justify-end gap-4 md:flex-row-reverse text-left md:text-right">
            <HouseBadge house={houseB} size="lg" />
            <div>
              <div className="font-display text-2xl font-extrabold text-white">{houseB?.name}</div>
              <div className="flex md:justify-end gap-1.5 mt-2">
                {Array.from({ length: needed }).map((_, i) => (
                  <span
                    key={i}
                    className={`h-2.5 w-8 rounded-full ${
                      i < score.roundsWonB ? 'bg-[#22C55E]' : 'bg-white/15'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="broadcast-card rounded-3xl p-5">
        <h4 className="font-display text-base font-extrabold uppercase text-white mb-4">
          Round History
        </h4>
        {score.rounds.length === 0 ? (
          <div className="text-sm text-slate-400 py-4 text-center">No rounds completed yet.</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {score.rounds.map((r) => {
              const winner = r.winner === 'A' ? houseA : r.winner === 'B' ? houseB : undefined;
              return (
                <div
                  key={r.roundNumber}
                  className="rounded-2xl bg-[#111914] border border-white/10 p-4 flex items-center justify-between"
                >
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Round {r.roundNumber}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-sm font-bold text-white">
                      <Award className="w-4 h-4 text-[#4ADE80]" />
                      {winner?.name || 'Undecided'}
                    </div>
                    {r.note && <div className="text-xs text-slate-400 mt-0.5">{r.note}</div>}
                  </div>
                  {r.durationSeconds !== undefined && (
                    <div className="inline-flex items-center gap-1 rounded-xl bg-[#22C55E]/15 px-2.5 py-1 text-xs font-mono-score font-bold text-[#4ADE80]">
                      <Timer className="w-3.5 h-3.5" />
                      {r.durationSeconds}s
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
