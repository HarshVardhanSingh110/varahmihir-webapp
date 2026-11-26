import React from 'react';
import { Circle } from 'lucide-react';
import type { PickleballScoreData } from '../../../types/scoring';
import type { House } from '../../../types/database';
import { HouseBadge } from '../../common/HouseBadge';
import { getPickleballEdgeState } from '../../../engines/pickleball';

export function PickleballScoreboard({
  score,
  houseA,
  houseB,
}: {
  score: PickleballScoreData;
  houseA?: House;
  houseB?: House;
}) {
  const activeGame = score.games[score.currentGameIndex] ?? score.games[score.games.length - 1];
  const isDoubles = score.config.category === 'doubles';
  const edge = getPickleballEdgeState(score);

  const namesA = score.playersA.map((p) => p.name).join(' / ') || `${houseA?.name} ${isDoubles ? 'Pair' : 'Player'}`;
  const namesB = score.playersB.map((p) => p.name).join(' / ') || `${houseB?.name} ${isDoubles ? 'Pair' : 'Player'}`;

  return (
    <div className="space-y-5">
      <div className="navy-score-card rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5 text-xs">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#22C55E]/20 border border-[#22C55E]/40 px-2.5 py-0.5 font-bold uppercase text-[#4ADE80]">
              {isDoubles ? 'Doubles' : 'Singles'}
            </span>
            <span className="text-emerald-100 font-semibold">
              Best of {score.config.bestOf} · To {score.config.pointsToWin}
            </span>
          </div>
          <span className="text-emerald-200/70 uppercase font-semibold">
            {score.config.scoringMode === 'sideout' ? 'Side-Out' : 'Rally'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
          <div className="flex items-center gap-3">
            <HouseBadge house={houseA} size="lg" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display text-2xl font-extrabold text-white truncate">
                  {houseA?.name}
                </span>
                {score.servingSide === 'A' && (
                  <Circle className="w-2.5 h-2.5 fill-[#4ADE80] text-[#4ADE80] shrink-0" />
                )}
              </div>
              <div className="text-xs font-semibold text-[#4ADE80] truncate">{namesA}</div>
              <div className="text-xs text-emerald-200/75">Games: <strong className="text-white">{score.gamesWonA}</strong></div>
            </div>
          </div>

          <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-4 text-center">
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#4ADE80]">
              Game {activeGame?.gameNumber ?? 1}
            </div>
            <div className="font-mono-score text-5xl font-extrabold text-white mt-1">
              {activeGame?.scoreA ?? 0} <span className="text-emerald-300/40">-</span> {activeGame?.scoreB ?? 0}
            </div>
            {!edge.clinched && (
              <div className="mt-1.5 text-[11px] font-mono-score font-bold text-[#4ADE80]">
                Call: {edge.officialCall}
              </div>
            )}
          </div>

          <div className="flex items-center md:justify-end gap-3 md:flex-row-reverse text-left md:text-right">
            <HouseBadge house={houseB} size="lg" />
            <div className="min-w-0">
              <div className="flex items-center md:justify-end gap-2">
                <span className="font-display text-2xl font-extrabold text-white truncate">
                  {houseB?.name}
                </span>
                {score.servingSide === 'B' && (
                  <Circle className="w-2.5 h-2.5 fill-[#4ADE80] text-[#4ADE80] shrink-0" />
                )}
              </div>
              <div className="text-xs font-semibold text-[#4ADE80] truncate">{namesB}</div>
              <div className="text-xs text-emerald-200/75">Games: <strong className="text-white">{score.gamesWonB}</strong></div>
            </div>
          </div>
        </div>
      </div>

      <div className="broadcast-card rounded-3xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/8 bg-[#111914]">
          <h4 className="font-display text-base font-extrabold uppercase text-white">Game Scores</h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-white/8 text-slate-400 uppercase">
                <th className="text-left px-4 py-2.5">House</th>
                {score.games.map((g) => (
                  <th key={g.gameNumber} className="text-center px-3 py-2.5 font-mono-score">
                    G{g.gameNumber}
                  </th>
                ))}
                <th className="text-right px-4 py-2.5 text-[#4ADE80]">GAMES</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              <tr>
                <td className="px-4 py-3">
                  <div className="font-bold text-white">{houseA?.name}</div>
                  <div className="text-[11px] text-slate-400">{namesA}</div>
                </td>
                {score.games.map((g) => (
                  <td
                    key={g.gameNumber}
                    className={`text-center px-3 py-3 font-mono-score ${
                      g.winner === 'A' ? 'font-extrabold text-[#4ADE80]' : 'text-slate-300'
                    }`}
                  >
                    {g.scoreA}
                  </td>
                ))}
                <td className="text-right px-4 py-3 font-mono-score font-extrabold text-[#4ADE80] text-sm">
                  {score.gamesWonA}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3">
                  <div className="font-bold text-white">{houseB?.name}</div>
                  <div className="text-[11px] text-slate-400">{namesB}</div>
                </td>
                {score.games.map((g) => (
                  <td
                    key={g.gameNumber}
                    className={`text-center px-3 py-3 font-mono-score ${
                      g.winner === 'B' ? 'font-extrabold text-[#4ADE80]' : 'text-slate-300'
                    }`}
                  >
                    {g.scoreB}
                  </td>
                ))}
                <td className="text-right px-4 py-3 font-mono-score font-extrabold text-[#4ADE80] text-sm">
                  {score.gamesWonB}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
