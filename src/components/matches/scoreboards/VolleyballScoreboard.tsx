import React from 'react';
import { Circle } from 'lucide-react';
import type { VolleyballScoreData } from '../../../types/scoring';
import type { House } from '../../../types/database';
import { HouseBadge } from '../../common/HouseBadge';

export function VolleyballScoreboard({
  score,
  houseA,
  houseB,
}: {
  score: VolleyballScoreData;
  houseA?: House;
  houseB?: House;
}) {
  const activeSet = score.sets[score.currentSetIndex] ?? score.sets[score.sets.length - 1];
  const players = Object.values(score.playerStats).sort((a, b) => b.points - a.points);

  return (
    <div className="space-y-5">
      <div className="navy-score-card rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <span className="text-xs font-bold uppercase tracking-widest text-[#4ADE80]">
            Best of {score.config.bestOf} · Set to {activeSet?.targetPoints ?? score.config.pointsToWinSet}
          </span>
          <span className="text-xs font-semibold text-emerald-100">{score.statusNote}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
          <div className="flex items-center gap-4">
            <HouseBadge house={houseA} size="lg" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-2xl font-extrabold text-white">{houseA?.name}</span>
                {score.servingSide === 'A' && (
                  <Circle className="w-2.5 h-2.5 fill-[#4ADE80] text-[#4ADE80]" />
                )}
              </div>
              <div className="text-xs text-emerald-200/80">Sets: <strong className="text-white">{score.setsWonA}</strong></div>
            </div>
          </div>

          <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-4 text-center">
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#4ADE80]">
              Set {activeSet?.setNumber ?? 1}
            </div>
            <div className="font-mono-score text-5xl font-extrabold text-white mt-1">
              {activeSet?.scoreA ?? 0} <span className="text-blue-300/40">:</span> {activeSet?.scoreB ?? 0}
            </div>
          </div>

          <div className="flex items-center md:justify-end gap-4 md:flex-row-reverse text-left md:text-right">
            <HouseBadge house={houseB} size="lg" />
            <div>
              <div className="flex items-center md:justify-end gap-2">
                <span className="font-display text-2xl font-extrabold text-white">{houseB?.name}</span>
                {score.servingSide === 'B' && (
                  <Circle className="w-2.5 h-2.5 fill-[#4ADE80] text-[#4ADE80]" />
                )}
              </div>
              <div className="text-xs text-emerald-200/80">Sets: <strong className="text-white">{score.setsWonB}</strong></div>
            </div>
          </div>
        </div>
      </div>

      <div className="broadcast-card rounded-3xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/8 bg-[#111914]">
          <h4 className="font-display text-base font-extrabold uppercase text-white">Set Scores</h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-white/8 text-slate-400 uppercase">
                <th className="text-left px-4 py-2.5">House</th>
                {score.sets.map((s) => (
                  <th key={s.setNumber} className="text-center px-3 py-2.5 font-mono-score">
                    Set {s.setNumber}
                  </th>
                ))}
                <th className="text-right px-4 py-2.5 text-[#4ADE80]">SETS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              <tr>
                <td className="px-4 py-3 font-bold text-white">{houseA?.name}</td>
                {score.sets.map((s) => (
                  <td
                    key={s.setNumber}
                    className={`text-center px-3 py-3 font-mono-score ${
                      s.winner === 'A' ? 'font-extrabold text-[#4ADE80]' : 'text-slate-300'
                    }`}
                  >
                    {s.scoreA}
                  </td>
                ))}
                <td className="text-right px-4 py-3 font-mono-score font-extrabold text-[#4ADE80] text-sm">
                  {score.setsWonA}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-bold text-white">{houseB?.name}</td>
                {score.sets.map((s) => (
                  <td
                    key={s.setNumber}
                    className={`text-center px-3 py-3 font-mono-score ${
                      s.winner === 'B' ? 'font-extrabold text-[#4ADE80]' : 'text-slate-300'
                    }`}
                  >
                    {s.scoreB}
                  </td>
                ))}
                <td className="text-right px-4 py-3 font-mono-score font-extrabold text-[#4ADE80] text-sm">
                  {score.setsWonB}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {players.length > 0 && (
        <div className="broadcast-card rounded-3xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/8 bg-[#111914]">
            <h4 className="font-display text-base font-extrabold uppercase text-white">Top Performers</h4>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
            {players.map((p) => (
              <div key={p.playerId} className="rounded-2xl bg-[#111914] border border-white/10 p-3 flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-white">{p.playerName}</div>
                  <div className="text-[11px] text-slate-400">
                    {p.side === 'A' ? houseA?.short_name : houseB?.short_name} · K {p.kills} · A {p.aces} · B {p.blocks}
                  </div>
                </div>
                <div className="font-mono-score text-lg font-extrabold text-[#4ADE80]">{p.points}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
