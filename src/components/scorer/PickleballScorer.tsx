import React from 'react';
import { ArrowLeftRight, Circle, Sparkles } from 'lucide-react';
import type { PickleballScoreData, Side } from '../../types/scoring';
import type { House, Player } from '../../types/database';
import {
  acknowledgePickleballEndSwitch,
  adjustPickleballPoint,
  getPickleballEdgeState,
  recordPickleballTimeout,
  resolvePickleballRally,
  scorePickleballPoint,
  setPickleballParticipants,
  switchPickleballServer,
} from '../../engines/pickleball';

interface PickleballScorerProps {
  score: PickleballScoreData;
  houseA?: House;
  houseB?: House;
  playersA: Player[];
  playersB: Player[];
  disabled?: boolean;
  onCommit: (nextScore: PickleballScoreData, eventType: string, summary: string) => Promise<void>;
}

export function PickleballScorer({
  score,
  houseA,
  houseB,
  playersA,
  playersB,
  disabled,
  onCommit,
}: PickleballScorerProps) {
  const activeGame = score.games[score.currentGameIndex] ?? score.games[score.games.length - 1];
  const isDoubles = score.config.category === 'doubles';
  const edge = getPickleballEdgeState(score);
  const maxTO = score.config.maxTimeoutsPerGame ?? 2;
  const toA = score.timeoutsA ?? maxTO;
  const toB = score.timeoutsB ?? maxTO;

  const handleAssignPlayer = async (side: Side, slot: 0 | 1, playerId: string) => {
    const roster = side === 'A' ? playersA : playersB;
    const found = roster.find((p) => p.id === playerId);
    const listA = [...score.playersA];
    const listB = [...score.playersB];
    const target = side === 'A' ? listA : listB;
    if (found) {
      target[slot] = { playerId: found.id, name: found.full_name };
    } else if (slot < target.length) {
      target.splice(slot, 1);
    }
    const next = setPickleballParticipants(score, listA.filter(Boolean), listB.filter(Boolean));
    await onCommit(next, 'participant_update', `Updated Pickleball ${side} lineup`);
  };

  return (
    <div className="space-y-4">
      {/* Official USAPA Callout & Status Banner */}
      <div className="rounded-2xl bg-black/40 border border-[#22C55E]/30 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-[#4ADE80]">
            <span>
              {isDoubles ? 'Doubles' : 'Singles'} · Game {activeGame?.gameNumber ?? 1} · To {score.config.pointsToWin}
            </span>
            {edge.isDeuce && (
              <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-black">
                DEUCE (WIN BY 2)
              </span>
            )}
            {edge.matchPointSide && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#22C55E] px-2 py-0.5 text-[10px] font-black text-black">
                <Sparkles className="w-3 h-3" /> MATCH POINT (
                {edge.matchPointSide === 'A' ? houseA?.short_name : houseB?.short_name})
              </span>
            )}
            {!edge.matchPointSide && edge.gamePointSide && (
              <span className="rounded-full bg-amber-400/20 border border-amber-400/50 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                GAME POINT ({edge.gamePointSide === 'A' ? houseA?.short_name : houseB?.short_name})
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 mt-1.5">
            <span className="font-mono-score text-2xl font-extrabold text-white">
              Call: {edge.officialCall}
            </span>
            {!edge.clinched && (
              <span className="rounded-lg bg-white/8 border border-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-slate-300">
                Serve Court: <strong className="text-[#4ADE80]">{edge.serviceCourt}</strong>
              </span>
            )}
          </div>
        </div>
        <button
          disabled={disabled || Boolean(edge.clinched)}
          onClick={() => onCommit(switchPickleballServer(score), 'server_switch', 'Switched Pickleball server')}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 px-3 py-2 text-xs font-bold text-[#4ADE80] cursor-pointer disabled:opacity-35"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
          {edge.canPickInitialServer ? 'First Server' : `Switch Server${isDoubles ? ` (#${score.serverNumber})` : ''}`}
        </button>
      </div>

      {/* Deciding Game Midpoint End Switch (Official USAPA Rule) */}
      {edge.endSwitchReached && (
        <div className="rounded-2xl bg-amber-500/15 border border-amber-400/50 px-4 py-3 flex items-center justify-between gap-3 text-xs font-bold text-amber-200">
          <span>
            Midpoint reached in deciding game — Official Pickleball End Switch!
          </span>
          <button
            disabled={disabled}
            onClick={() =>
              onCommit(
                acknowledgePickleballEndSwitch(score),
                'end_switch',
                'Players switched ends at midpoint of deciding game'
              )
            }
            className="rounded-xl bg-amber-400 hover:bg-amber-300 px-3 py-1.5 text-black font-extrabold cursor-pointer shrink-0"
          >
            Done
          </button>
        </div>
      )}

      {edge.clinched && (
        <div className="rounded-xl bg-[#22C55E]/15 border border-[#4ADE80]/45 px-4 py-3 text-xs font-bold text-[#4ADE80]">
          Match clinched by {edge.clinched === 'A' ? houseA?.name : houseB?.name}! Click "Finalize" above.
        </div>
      )}

      {/* Singles / Doubles Participant Pickers (No Duplicate Teammates!) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {(
          [
            { side: 'A' as Side, house: houseA, roster: playersA, current: score.playersA },
            { side: 'B' as Side, house: houseB, roster: playersB, current: score.playersB },
          ] as const
        ).map((s) => {
          const p1Id = s.current[0]?.playerId ?? '';
          const p2Id = s.current[1]?.playerId ?? '';
          return (
            <div key={s.side} className="rounded-xl bg-black/35 border border-white/10 p-3 space-y-2">
              <div className="text-[11px] font-bold uppercase text-slate-400">
                {s.house?.name} {isDoubles ? 'Doubles Pair' : 'Singles Player'}
              </div>
              <div className={`grid ${isDoubles ? 'grid-cols-2' : 'grid-cols-1'} gap-2`}>
                <select
                  disabled={disabled}
                  value={p1Id}
                  onChange={(e) => handleAssignPlayer(s.side, 0, e.target.value)}
                  className="rounded-lg bg-[#090F0B] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="">Player 1...</option>
                  {s.roster.map((p) => (
                    <option key={p.id} value={p.id} disabled={isDoubles && p.id === p2Id}>
                      {p.full_name} {isDoubles && p.id === p2Id ? '(Partner)' : ''}
                    </option>
                  ))}
                </select>
                {isDoubles && (
                  <select
                    disabled={disabled}
                    value={p2Id}
                    onChange={(e) => handleAssignPlayer(s.side, 1, e.target.value)}
                    className="rounded-lg bg-[#090F0B] border border-white/15 px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="">Player 2...</option>
                    {s.roster.map((p) => (
                      <option key={p.id} value={p.id} disabled={p.id === p1Id}>
                        {p.full_name} {p.id === p1Id ? '(Partner)' : ''}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Scoring Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {(
          [
            { side: 'A' as Side, house: houseA, pts: activeGame?.scoreA ?? 0, games: score.gamesWonA, timeouts: toA },
            { side: 'B' as Side, house: houseB, pts: activeGame?.scoreB ?? 0, games: score.gamesWonB, timeouts: toB },
          ] as const
        ).map((t) => {
          const isServing = score.servingSide === t.side;
          return (
            <div
              key={t.side}
              className={`rounded-2xl border p-4 space-y-3 ${
                isServing && !edge.clinched
                  ? 'bg-[#22C55E]/10 border-[#4ADE80]/45'
                  : 'bg-black/35 border-white/10'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-xl font-extrabold text-white">{t.house?.name}</span>
                    {isServing && !edge.clinched && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#22C55E]/20 px-2 py-0.5 text-[10px] font-bold text-[#4ADE80]">
                        <Circle className="w-2 h-2 fill-[#4ADE80]" />
                        SRV{isDoubles ? ` #${score.serverNumber}` : ''}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400">
                    Games: {t.games} · Timeouts: <strong className="text-white">{t.timeouts}</strong>
                  </div>
                </div>
                <div className="font-mono-score text-5xl font-extrabold text-white">{t.pts}</div>
              </div>

              <div className="flex gap-2">
                <button
                  disabled={disabled || Boolean(edge.clinched)}
                  onClick={async () => {
                    const { score: next, summary } =
                      score.config.scoringMode === 'sideout'
                        ? resolvePickleballRally(score, t.side)
                        : scorePickleballPoint(score, t.side);
                    await onCommit(next, 'rally', summary);
                  }}
                  className={`flex-1 h-16 rounded-2xl font-display text-lg font-extrabold uppercase tracking-wider active:scale-95 transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                    isServing || score.config.scoringMode === 'rally'
                      ? 'bg-[#22C55E] hover:bg-[#16A34A] text-[#050706]'
                      : 'bg-white/12 hover:bg-white/20 border border-white/20 text-white'
                  }`}
                >
                  {score.config.scoringMode === 'sideout'
                    ? isServing
                      ? '+1 POINT (SERVE)'
                      : isDoubles && score.serverNumber === 1
                        ? 'WON RALLY → SRV #2'
                        : 'WON RALLY (SIDE-OUT)'
                    : '+1 POINT'}
                </button>
                <button
                  disabled={disabled || t.timeouts <= 0 || Boolean(edge.clinched)}
                  onClick={async () => {
                    const { score: next, summary } = recordPickleballTimeout(score, t.side);
                    await onCommit(next, 'timeout', summary);
                  }}
                  className="px-3 h-16 rounded-2xl bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-bold text-slate-200 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  TO ({t.timeouts})
                </button>
                <button
                  disabled={disabled || t.pts <= 0 || Boolean(edge.clinched)}
                  onClick={() =>
                    onCommit(
                      adjustPickleballPoint(score, t.side, -1),
                      'manual_correction',
                      `Adjusted ${t.house?.short_name} score -1`
                    )
                  }
                  className="w-12 h-16 rounded-2xl bg-white/8 hover:bg-white/15 border border-white/15 font-mono-score text-sm font-bold text-slate-300 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  -1
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
