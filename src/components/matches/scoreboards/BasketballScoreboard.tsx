import React from 'react';
import type { BasketballScoreData } from '../../../types/scoring';
import type { House } from '../../../types/database';
import { getBasketballPeriodLabel } from '../../../engines/basketball';
import { formatClockMMSS } from '../../../lib/format';
import { HouseBadge } from '../../common/HouseBadge';

export function BasketballScoreboard({
  score,
  houseA,
  houseB,
}: {
  score: BasketballScoreData;
  houseA?: House;
  houseB?: House;
}) {
  const periodLabel = getBasketballPeriodLabel(score.currentPeriod, score.config.quarters);
  const bonusA = score.teamFoulsB >= score.config.foulBonusThreshold;
  const bonusB = score.teamFoulsA >= score.config.foulBonusThreshold;
  const players = Object.values(score.playerStats).sort((a, b) => b.points - a.points);

  return (
    <div className="space-y-5">
      <div className="navy-score-card rounded-3xl p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
          <div className="flex flex-col items-center md:items-start gap-2">
            <div className="flex items-center gap-3">
              <HouseBadge house={houseA} size="lg" />
              <div>
                <div className="font-display text-2xl font-extrabold text-white">{houseA?.name}</div>
                <div className="flex items-center gap-2 text-xs text-emerald-200/80">
                  <span>Fouls: <strong className="text-white">{score.teamFoulsA}</strong></span>
                  <span>TO: <strong className="text-white">{score.timeoutsA}</strong></span>
                  {bonusA && (
                    <span className="rounded bg-[#22C55E]/20 border border-[#22C55E]/40 px-1.5 py-0.5 text-[10px] font-bold text-[#4ADE80]">
                      BONUS
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="font-mono-score text-5xl sm:text-6xl font-extrabold text-white">
              {score.scoreA}
            </div>
          </div>

          <div className="flex flex-col items-center justify-center rounded-2xl bg-white/[0.06] border border-white/10 p-4">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#4ADE80]">
              {periodLabel}
            </span>
            <div className="font-mono-score text-4xl sm:text-5xl font-extrabold text-white mt-1">
              {formatClockMMSS(score.clockSeconds)}
            </div>
            {score.config.enableShotClock && (
              <div className="mt-2 inline-flex items-center rounded-full bg-[#22C55E]/15 border border-[#22C55E]/40 px-3 py-0.5 text-xs font-mono-score font-bold text-[#4ADE80]">
                SHOT: {score.shotClockSeconds}s
              </div>
            )}
          </div>

          <div className="flex flex-col items-center md:items-end gap-2">
            <div className="flex items-center gap-3 md:flex-row-reverse text-left md:text-right">
              <HouseBadge house={houseB} size="lg" />
              <div>
                <div className="font-display text-2xl font-extrabold text-white">{houseB?.name}</div>
                <div className="flex items-center md:justify-end gap-2 text-xs text-emerald-200/80">
                  <span>Fouls: <strong className="text-white">{score.teamFoulsB}</strong></span>
                  <span>TO: <strong className="text-white">{score.timeoutsB}</strong></span>
                  {bonusB && (
                    <span className="rounded bg-[#22C55E]/20 border border-[#22C55E]/40 px-1.5 py-0.5 text-[10px] font-bold text-[#4ADE80]">
                      BONUS
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="font-mono-score text-5xl sm:text-6xl font-extrabold text-white">
              {score.scoreB}
            </div>
          </div>
        </div>
      </div>

      <div className="broadcast-card rounded-3xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/8 bg-[#111914]">
          <h4 className="font-display text-base font-extrabold uppercase text-white">
            Period Breakdown
          </h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-white/8 text-slate-400 uppercase">
                <th className="text-left px-4 py-2.5">House</th>
                {score.periodScores.map((p) => (
                  <th key={p.periodLabel} className="text-center px-3 py-2.5 font-mono-score">
                    {p.periodLabel}
                  </th>
                ))}
                <th className="text-right px-4 py-2.5 text-[#4ADE80]">TOTAL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              <tr>
                <td className="px-4 py-3 font-bold text-white">{houseA?.name}</td>
                {score.periodScores.map((p) => (
                  <td key={p.periodLabel} className="text-center px-3 py-3 font-mono-score text-slate-300">
                    {p.scoreA}
                  </td>
                ))}
                <td className="text-right px-4 py-3 font-mono-score font-extrabold text-[#4ADE80] text-sm">
                  {score.scoreA}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-bold text-white">{houseB?.name}</td>
                {score.periodScores.map((p) => (
                  <td key={p.periodLabel} className="text-center px-3 py-3 font-mono-score text-slate-300">
                    {p.scoreB}
                  </td>
                ))}
                <td className="text-right px-4 py-3 font-mono-score font-extrabold text-[#4ADE80] text-sm">
                  {score.scoreB}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {players.length > 0 && (
        <div className="broadcast-card rounded-3xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/8 bg-[#111914]">
            <h4 className="font-display text-base font-extrabold uppercase text-white">Box Score</h4>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-white/8 text-slate-400 uppercase text-[11px]">
                  <th className="text-left px-4 py-2.5">Player</th>
                  <th className="text-left px-3 py-2.5">House</th>
                  <th className="text-right px-2 py-2.5">FT</th>
                  <th className="text-right px-2 py-2.5">2PT</th>
                  <th className="text-right px-2 py-2.5">3PT</th>
                  <th className="text-right px-2 py-2.5">PF</th>
                  <th className="text-right px-4 py-2.5 text-[#4ADE80]">PTS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {players.map((p) => (
                  <tr key={p.playerId}>
                    <td className="px-4 py-2.5 font-bold text-white">{p.playerName}</td>
                    <td className="px-3 py-2.5 text-slate-400">
                      {p.side === 'A' ? houseA?.short_name : houseB?.short_name}
                    </td>
                    <td className="text-right px-2 py-2.5 font-mono-score text-slate-300">{p.onePointers}</td>
                    <td className="text-right px-2 py-2.5 font-mono-score text-slate-300">{p.twoPointers}</td>
                    <td className="text-right px-2 py-2.5 font-mono-score text-slate-300">{p.threePointers}</td>
                    <td className="text-right px-2 py-2.5 font-mono-score text-rose-500">{p.fouls}</td>
                    <td className="text-right px-4 py-2.5 font-mono-score font-extrabold text-[#4ADE80]">{p.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
