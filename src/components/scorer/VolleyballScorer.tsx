import React, { useState } from 'react';
import { ArrowLeftRight, Circle, Sparkles } from 'lucide-react';
import type { Side, VolleyballScoreData } from '../../types/scoring';
import type { House, Player } from '../../types/database';
import {
  acknowledgeVolleyballCourtSwitch,
  adjustVolleyballSetPoint,
  getVolleyballEdgeState,
  recordVolleyballTimeout,
  scoreVolleyballPoint,
  toggleVolleyballServer,
} from '../../engines/volleyball';

interface VolleyballScorerProps {
  score: VolleyballScoreData;
  houseA?: House;
  houseB?: House;
  playersA: Player[];
  playersB: Player[];
  disabled?: boolean;
  onCommit: (nextScore: VolleyballScoreData, eventType: string, summary: string) => Promise<void>;
}

export function VolleyballScorer({
  score,
  houseA,
  houseB,
  playersA,
  playersB,
  disabled,
  onCommit,
}: VolleyballScorerProps) {
  const [playerA, setPlayerA] = useState('');
  const [playerB, setPlayerB] = useState('');
  const [pointType, setPointType] = useState<'point' | 'kill' | 'ace' | 'block'>('point');

  const activeSet = score.sets[score.currentSetIndex] ?? score.sets[score.sets.length - 1];
  const edge = getVolleyballEdgeState(score);
  const maxTO = score.config.maxTimeoutsPerSet ?? 2;
  const toA = score.timeoutsA ?? maxTO;
  const toB = score.timeoutsB ?? maxTO;

  const handlePoint = async (side: Side) => {
    const pid = side === 'A' ? playerA : playerB;
    const roster = side === 'A' ? playersA : playersB;
    const found = roster.find((p) => p.id === pid);
    const { score: next, summary } = scoreVolleyballPoint(score, side, {
      player: found ? { id: found.id, name: found.full_name } : undefined,
      pointType,
    });
    await onCommit(next, 'point', summary);
  };

  return (
    <div className="space-y-4">
      {/* Header Status */}
      <div className="rounded-2xl bg-black/40 border border-[#22C55E]/30 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-[#4ADE80]">
            <span>
              Set {activeSet?.setNumber ?? 1} · Best of {score.config.bestOf} (To {activeSet?.targetPoints}
              {score.config.winByTwo ? ', Win by 2' : ''})
            </span>
            {edge.isDeuce && (
              <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-black">
                DEUCE
              </span>
            )}
            {edge.matchPointSide && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#22C55E] px-2 py-0.5 text-[10px] font-black text-black">
                <Sparkles className="w-3 h-3" /> MATCH POINT (
                {edge.matchPointSide === 'A' ? houseA?.short_name : houseB?.short_name})
              </span>
            )}
            {!edge.matchPointSide && edge.setPointSide && (
              <span className="rounded-full bg-amber-400/20 border border-amber-400/50 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                SET POINT ({edge.setPointSide === 'A' ? houseA?.short_name : houseB?.short_name})
              </span>
            )}
          </div>
          <div className="text-xs text-slate-300 mt-1">
            Sets Won: <strong>{houseA?.short_name} {score.setsWonA}</strong> -{' '}
            <strong>{score.setsWonB} {houseB?.short_name}</strong>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={pointType}
            onChange={(e) => setPointType(e.target.value as 'point' | 'kill' | 'ace' | 'block')}
            className="rounded-xl bg-[#090F0B] border border-white/15 px-3 py-2 text-xs text-white"
          >
            <option value="point">Standard Point</option>
            <option value="kill">Kill / Spike</option>
            <option value="ace">Service Ace</option>
            <option value="block">Block Point</option>
          </select>
          <button
            disabled={disabled || Boolean(edge.clinched)}
            onClick={() => onCommit(toggleVolleyballServer(score), 'server_toggle', 'Switched serving side')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 px-3 py-2 text-xs font-bold text-[#4ADE80] cursor-pointer disabled:opacity-40"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            {edge.canSetInitialServer ? 'First Server' : 'Override Serve'}
          </button>
        </div>
      </div>

      {/* Deciding Set Court Switch at midpoint (8 pts in 15-pt set — FIVB Rule) */}
      {edge.courtSwitchReached && (
        <div className="rounded-2xl bg-amber-500/15 border border-amber-400/50 px-4 py-3 flex items-center justify-between gap-3 text-xs font-bold text-amber-200">
          <span>
            Deciding Set reached {Math.ceil((activeSet?.targetPoints ?? 15) / 2)} points — Official FIVB Court Switch!
          </span>
          <button
            disabled={disabled}
            onClick={() =>
              onCommit(
                acknowledgeVolleyballCourtSwitch(score),
                'court_switch',
                'Teams switched courts at 8 points in deciding set'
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
          Match clinched by {edge.clinched === 'A' ? houseA?.name : houseB?.name}! Click "Finalize" above to lock the result and award championship points.
        </div>
      )}

      {/* One-Tap Scoring Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {(
          [
            {
              side: 'A' as Side,
              house: houseA,
              pts: activeSet?.scoreA ?? 0,
              sets: score.setsWonA,
              timeouts: toA,
              roster: playersA,
              pid: playerA,
              setPid: setPlayerA,
            },
            {
              side: 'B' as Side,
              house: houseB,
              pts: activeSet?.scoreB ?? 0,
              sets: score.setsWonB,
              timeouts: toB,
              roster: playersB,
              pid: playerB,
              setPid: setPlayerB,
            },
          ] as const
        ).map((t) => (
          <div key={t.side} className="rounded-2xl bg-black/35 border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-xl font-extrabold text-white">{t.house?.name}</span>
                  {score.servingSide === t.side && !edge.clinched && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#22C55E]/20 px-2 py-0.5 text-[10px] font-bold text-[#4ADE80]">
                      <Circle className="w-2 h-2 fill-[#4ADE80]" /> SERVE
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-400">
                  Sets: {t.sets} · Timeouts left: <strong className="text-white">{t.timeouts}</strong>
                </div>
              </div>
              <div className="font-mono-score text-5xl font-extrabold text-white">{t.pts}</div>
            </div>

            <select
              value={t.pid}
              onChange={(e) => t.setPid(e.target.value)}
              className="w-full rounded-xl bg-[#090F0B] border border-white/15 px-3 py-2 text-xs text-white"
            >
              <option value="">Optional: Point Scorer...</option>
              {t.roster.map((p) => (
                <option key={p.id} value={p.id}>{p.full_name}</option>
              ))}
            </select>

            <div className="flex gap-2">
              <button
                disabled={disabled || Boolean(edge.clinched)}
                onClick={() => handlePoint(t.side)}
                className="flex-1 h-16 rounded-2xl bg-[#22C55E] hover:bg-[#16A34A] text-[#050706] font-display text-2xl font-extrabold uppercase tracking-wider active:scale-95 transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                +1 POINT
              </button>
              <button
                disabled={disabled || t.timeouts <= 0 || Boolean(edge.clinched)}
                onClick={async () => {
                  const { score: next, summary } = recordVolleyballTimeout(score, t.side);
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
                    adjustVolleyballSetPoint(score, t.side, -1),
                    'manual_correction',
                    `Adjusted ${t.house?.short_name} set point -1`
                  )
                }
                className="w-14 h-16 rounded-2xl bg-white/8 hover:bg-white/15 border border-white/15 font-mono-score text-lg font-bold text-slate-300 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                -1
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
