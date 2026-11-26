import React, { useState } from 'react';
import type { CricketScoreData } from '../../../types/scoring';
import type { House } from '../../../types/database';
import {
  calculateRequiredRunRate,
  calculateRunRate,
  formatOvers,
} from '../../../engines/cricket';
import { HouseBadge } from '../../common/HouseBadge';

export function CricketScoreboard({
  score,
  houseA,
  houseB,
}: {
  score: CricketScoreData;
  houseA?: House;
  houseB?: House;
}) {
  const [selectedInn, setSelectedInn] = useState<number>(score.currentInningsIndex);
  const inn = score.innings[selectedInn] ?? score.innings[0];
  const activeInn = score.innings[score.currentInningsIndex] ?? score.innings[0];
  const bpo = score.config.ballsPerOver;

  const getHouse = (side: 'A' | 'B') => (side === 'A' ? houseA : houseB);

  const crr = activeInn ? calculateRunRate(activeInn.runs, activeInn.legalBalls, bpo) : 0;
  const chase =
    score.currentInningsIndex === 1 && activeInn
      ? calculateRequiredRunRate(score.target, activeInn.runs, activeInn.legalBalls, score.config.totalOvers, bpo)
      : null;

  const recentBalls = activeInn ? activeInn.ballLog.slice(-12) : [];

  return (
    <div className="space-y-5">
      {/* Signature Deep-Navy Score Banner */}
      <div className="navy-score-card rounded-3xl p-5 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(['A', 'B'] as const).map((side) => {
            const h = getHouse(side);
            const teamInn = score.innings.find((i) => i.battingSide === side);
            const isBattingNow = activeInn?.battingSide === side && !score.inningsBreak;
            return (
              <div
                key={side}
                className={`rounded-2xl border p-4 flex items-center justify-between gap-4 ${
                  isBattingNow
                    ? 'bg-white/10 border-[#22C55E]/50'
                    : 'bg-white/[0.04] border-white/10'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <HouseBadge house={h} size="lg" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-2xl font-extrabold text-white truncate">
                        {h?.name || `House ${side}`}
                      </span>
                      {isBattingNow && (
                        <span className="rounded-md bg-[#22C55E] px-1.5 py-0.5 text-[10px] font-black uppercase text-[#050706]">
                          BAT
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-emerald-200/75">
                      {teamInn
                        ? `${formatOvers(teamInn.legalBalls, bpo)} / ${score.config.totalOvers} Overs`
                        : 'Yet to bat'}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono-score text-3xl sm:text-4xl font-extrabold text-white">
                    {teamInn ? `${teamInn.runs}/${teamInn.wickets}` : '—'}
                  </div>
                  {teamInn && (
                    <div className="text-xs font-mono-score text-emerald-200/75">
                      RR {calculateRunRate(teamInn.runs, teamInn.legalBalls, bpo).toFixed(2)}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-[#22C55E]/15 border border-[#22C55E]/40 px-3 py-1 font-bold text-[#4ADE80]">
              {score.statusNote}
            </span>
            {activeInn?.isFreeHit && (
              <span className="rounded-full bg-amber-400 px-2.5 py-1 text-[10px] font-black uppercase text-black animate-pulse">
                FREE HIT
              </span>
            )}
            <span className="font-mono-score text-emerald-100">
              CRR: <strong className="text-white">{crr.toFixed(2)}</strong>
            </span>
            {score.target !== null && (
              <span className="font-mono-score text-[#4ADE80]">
                Target: <strong>{score.target}</strong>
              </span>
            )}
            {chase && (
              <span className="font-mono-score text-emerald-300">
                RRR: <strong>{chase.rrr.toFixed(2)}</strong> ({chase.runsNeeded} off {chase.ballsRemaining}b)
              </span>
            )}
          </div>

          {recentBalls.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {recentBalls.map((b) => (
                <span
                  key={b.ballNumber}
                  className={`inline-flex items-center justify-center min-w-[28px] h-7 px-1.5 rounded-lg font-mono-score text-xs font-bold border ${
                    b.isWicket
                      ? 'bg-red-500/20 border-red-400/60 text-red-200'
                      : b.runsOffBat === 6
                        ? 'bg-[#22C55E]/20 border-[#FFB703]/60 text-[#4ADE80]'
                        : b.runsOffBat === 4
                          ? 'bg-sky-400/25 border-sky-300/60 text-sky-200'
                          : 'bg-white/10 border-white/15 text-emerald-100'
                  }`}
                >
                  {b.label}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Innings Switcher */}
      {score.innings.length > 1 && (
        <div className="flex gap-2">
          {score.innings.map((inning, idx) => {
            const h = getHouse(inning.battingSide);
            return (
              <button
                key={idx}
                onClick={() => setSelectedInn(idx)}
                className={`rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
                  selectedInn === idx
                    ? 'bg-[#22C55E] text-[#050706]'
                    : 'bg-[#0C110E] border border-white/10 text-slate-300 hover:bg-[#121A15]'
                }`}
              >
                {idx === 0 ? '1st Innings' : '2nd Innings'} · {h?.short_name} ({inning.runs}/{inning.wickets})
              </button>
            );
          })}
        </div>
      )}

      {/* Clean White Batting & Bowling Scorecards */}
      {inn && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="broadcast-card rounded-3xl overflow-hidden">
            <div className="px-4 py-3 border-b border-white/8 bg-[#111914] flex items-center justify-between">
              <h4 className="font-display text-base font-extrabold uppercase text-white">
                {getHouse(inn.battingSide)?.name} Batting
              </h4>
              <span className="text-xs text-slate-400 font-mono-score">
                Extras: {inn.extras.wides + inn.extras.noBalls + inn.extras.byes + inn.extras.legByes}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/8 text-slate-400 uppercase text-[11px]">
                    <th className="text-left px-4 py-2.5">Batter</th>
                    <th className="text-right px-2 py-2.5">R</th>
                    <th className="text-right px-2 py-2.5">B</th>
                    <th className="text-right px-2 py-2.5">4s</th>
                    <th className="text-right px-2 py-2.5">6s</th>
                    <th className="text-right px-4 py-2.5">SR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {Object.values(inn.batters).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                        No batting entries yet.
                      </td>
                    </tr>
                  ) : (
                    Object.values(inn.batters).map((b) => {
                      const sr = b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : '0.0';
                      const isStriker = inn.strikerId === b.playerId && !b.isOut;
                      return (
                        <tr key={b.playerId} className="hover:bg-[#111914]">
                          <td className="px-4 py-2.5">
                            <div className="font-bold text-white">
                              {b.playerName}
                              {isStriker && <span className="text-[#4ADE80] ml-1">*</span>}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {b.isOut ? b.dismissalText || 'out' : 'not out'}
                            </div>
                          </td>
                          <td className="text-right px-2 py-2.5 font-mono-score font-extrabold text-white">{b.runs}</td>
                          <td className="text-right px-2 py-2.5 font-mono-score text-slate-400">{b.balls}</td>
                          <td className="text-right px-2 py-2.5 font-mono-score text-slate-400">{b.fours}</td>
                          <td className="text-right px-2 py-2.5 font-mono-score text-slate-400">{b.sixes}</td>
                          <td className="text-right px-4 py-2.5 font-mono-score text-slate-400">{sr}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="broadcast-card rounded-3xl overflow-hidden">
            <div className="px-4 py-3 border-b border-white/8 bg-[#111914]">
              <h4 className="font-display text-base font-extrabold uppercase text-white">
                {getHouse(inn.bowlingSide)?.name} Bowling
              </h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/8 text-slate-400 uppercase text-[11px]">
                    <th className="text-left px-4 py-2.5">Bowler</th>
                    <th className="text-right px-2 py-2.5">O</th>
                    <th className="text-right px-2 py-2.5">M</th>
                    <th className="text-right px-2 py-2.5">R</th>
                    <th className="text-right px-2 py-2.5">W</th>
                    <th className="text-right px-4 py-2.5">Econ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {Object.values(inn.bowlers).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                        No bowling figures yet.
                      </td>
                    </tr>
                  ) : (
                    Object.values(inn.bowlers).map((bw) => {
                      const econ =
                        bw.legalBalls > 0
                          ? ((bw.runsConceded / bw.legalBalls) * bpo).toFixed(2)
                          : '0.00';
                      return (
                        <tr key={bw.playerId} className="hover:bg-[#111914]">
                          <td className="px-4 py-2.5 font-bold text-white">{bw.playerName}</td>
                          <td className="text-right px-2 py-2.5 font-mono-score text-slate-400">
                            {formatOvers(bw.legalBalls, bpo)}
                          </td>
                          <td className="text-right px-2 py-2.5 font-mono-score text-slate-400">{bw.maidens}</td>
                          <td className="text-right px-2 py-2.5 font-mono-score text-slate-400">{bw.runsConceded}</td>
                          <td className="text-right px-2 py-2.5 font-mono-score font-extrabold text-[#4ADE80]">
                            {bw.wickets}
                          </td>
                          <td className="text-right px-4 py-2.5 font-mono-score text-slate-400">{econ}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
