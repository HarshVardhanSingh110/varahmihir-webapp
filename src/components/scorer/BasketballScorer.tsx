import React, { useEffect, useState } from 'react';
import { AlertTriangle, FastForward, Pause, Play, RotateCcw } from 'lucide-react';
import type { BasketballScoreData, Side } from '../../types/scoring';
import type { House, Player } from '../../types/database';
import {
  adjustBasketballScore,
  advanceBasketballPeriod,
  getBasketballEdgeState,
  getBasketballPeriodLabel,
  isBasketballPlayerFouledOut,
  recordBasketballFoul,
  recordBasketballTimeout,
  scoreBasketballPoints,
  setBasketballClock,
} from '../../engines/basketball';
import { formatClockMMSS } from '../../lib/format';

interface BasketballScorerProps {
  score: BasketballScoreData;
  houseA?: House;
  houseB?: House;
  playersA: Player[];
  playersB: Player[];
  disabled?: boolean;
  onCommit: (
    nextScore: BasketballScoreData,
    eventType: string,
    summary: string,
    extraData?: Record<string, unknown>
  ) => Promise<void>;
}

export function BasketballScorer({
  score,
  houseA,
  houseB,
  playersA,
  playersB,
  disabled,
  onCommit,
}: BasketballScorerProps) {
  const [selectedPlayerA, setSelectedPlayerA] = useState('');
  const [selectedPlayerB, setSelectedPlayerB] = useState('');
  const [localClock, setLocalClock] = useState(score.clockSeconds);
  const [localShot, setLocalShot] = useState(score.shotClockSeconds);
  const [running, setRunning] = useState(score.clockRunning);
  const [shotViolation, setShotViolation] = useState(false);

  useEffect(() => {
    setLocalClock(score.clockSeconds);
    setLocalShot(score.shotClockSeconds);
    setRunning(score.clockRunning);
  }, [score.clockSeconds, score.shotClockSeconds, score.clockRunning]);

  // Clear selected player automatically if they just fouled out
  useEffect(() => {
    if (selectedPlayerA && isBasketballPlayerFouledOut(score, selectedPlayerA)) {
      setSelectedPlayerA('');
    }
    if (selectedPlayerB && isBasketballPlayerFouledOut(score, selectedPlayerB)) {
      setSelectedPlayerB('');
    }
  }, [score, selectedPlayerA, selectedPlayerB]);

  const edge = getBasketballEdgeState(score, localClock);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setLocalClock((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
      if (score.config.enableShotClock && !score.shotClockOff) {
        setLocalShot((prev) => {
          if (prev <= 1) {
            setRunning(false);
            setShotViolation(true);
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => clearInterval(id);
  }, [running, score.config.enableShotClock, score.shotClockOff]);

  const syncClock = async (nextRunning: boolean, clockSec = localClock, shotSec = localShot) => {
    if (nextRunning && clockSec <= 0) return;
    setShotViolation(false);
    setRunning(nextRunning);
    setLocalClock(clockSec);
    setLocalShot(shotSec);
    const next = setBasketballClock(score, {
      clockSeconds: clockSec,
      clockRunning: nextRunning,
      shotClockSeconds: shotSec,
    });
    await onCommit(
      next,
      'clock_update',
      nextRunning ? 'Clock started' : `Clock paused at ${formatClockMMSS(clockSec)}`
    );
  };

  const handlePoints = async (side: Side, pts: 1 | 2 | 3) => {
    const pid = side === 'A' ? selectedPlayerA : selectedPlayerB;
    const roster = side === 'A' ? playersA : playersB;
    const player = roster.find((p) => p.id === pid);
    setShotViolation(false);
    const withClock = setBasketballClock(score, { clockSeconds: localClock, clockRunning: running });
    const { score: next, summary } = scoreBasketballPoints(
      withClock,
      side,
      pts,
      player ? { id: player.id, name: player.full_name } : undefined
    );
    await onCommit(next, 'score', summary);
  };

  const handleFoul = async (side: Side) => {
    const pid = side === 'A' ? selectedPlayerA : selectedPlayerB;
    const roster = side === 'A' ? playersA : playersB;
    const player = roster.find((p) => p.id === pid);
    const { score: next, summary } = recordBasketballFoul(
      score,
      side,
      player ? { id: player.id, name: player.full_name } : undefined
    );
    await onCommit(next, 'foul', summary);
  };

  const periodLabel = getBasketballPeriodLabel(score.currentPeriod, score.config.quarters);

  return (
    <div className="space-y-4">
      {/* Shot Clock Violation / End-of-Period / Tied-Overtime Alerts */}
      {shotViolation && (
        <div className="rounded-2xl bg-red-500/20 border border-red-400/50 px-4 py-3 flex items-center justify-between gap-2 text-xs font-bold text-red-200">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" /> SHOT CLOCK VIOLATION (0s) — Game clock paused
          </span>
          <button
            onClick={() => syncClock(false, localClock, 24)}
            className="rounded-lg bg-red-500 px-3 py-1 text-white font-bold cursor-pointer"
          >
            Reset 24s
          </button>
        </div>
      )}

      {edge.needsOvertime && (
        <div className="rounded-2xl bg-amber-500/15 border border-amber-400/50 px-4 py-3 flex items-center justify-between gap-3 text-xs font-bold text-amber-200">
          <span>Scores tied at end of {periodLabel}! Basketball requires Overtime.</span>
          <button
            disabled={disabled}
            onClick={async () => {
              const { score: next, summary } = advanceBasketballPeriod(score);
              await onCommit(next, 'period_change', summary);
            }}
            className="rounded-xl bg-amber-400 hover:bg-amber-300 px-3.5 py-2 text-black font-extrabold cursor-pointer shrink-0"
          >
            Start Overtime
          </button>
        </div>
      )}

      {edge.readyToFinalize && (
        <div className="rounded-2xl bg-[#22C55E]/15 border border-[#4ADE80]/50 px-4 py-3 text-xs font-bold text-[#4ADE80]">
          {periodLabel} complete ({score.scoreA} - {score.scoreB}). Ready to Finalize Match!
        </div>
      )}

      {/* Clock & Period Control Bar */}
      <div className="rounded-2xl bg-black/40 border border-[#22C55E]/30 p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="text-center">
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#4ADE80]">
              {periodLabel}
            </div>
            <div className="font-mono-score text-4xl font-extrabold text-white">
              {formatClockMMSS(localClock)}
            </div>
          </div>
          {score.config.enableShotClock && (
            <div className="rounded-xl bg-white/8 border border-white/15 px-3 py-2 text-center min-w-[72px]">
              <div className="text-[10px] font-bold uppercase text-slate-400">Shot</div>
              <div
                className={`font-mono-score text-2xl font-extrabold ${
                  edge.shotClockDisabled
                    ? 'text-slate-500'
                    : localShot <= 5
                      ? 'text-red-400'
                      : 'text-[#4ADE80]'
                }`}
              >
                {edge.shotClockDisabled ? 'OFF' : `${localShot}s`}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            disabled={disabled || (!running && localClock <= 0)}
            onClick={() => syncClock(!running)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              running ? 'bg-amber-400 text-black' : 'bg-[#22C55E] text-[#050706]'
            }`}
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {running ? 'Pause' : 'Start'}
          </button>

          {score.config.enableShotClock && (
            <>
              <button
                disabled={disabled || localClock <= 0}
                onClick={() => syncClock(running, localClock, 24)}
                title={localClock < 24 ? 'Game clock < 24s (Shot clock turns OFF)' : 'Reset shot clock to 24s'}
                className="rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 px-3 py-2.5 text-xs font-bold text-[#4ADE80] cursor-pointer disabled:opacity-40"
              >
                24s
              </button>
              <button
                disabled={disabled || localClock <= 0}
                onClick={() => syncClock(running, localClock, 14)}
                title={localClock < 14 ? 'Game clock < 14s (Shot clock turns OFF)' : 'Offensive rebound reset to 14s'}
                className="rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 px-3 py-2.5 text-xs font-bold text-[#4ADE80] cursor-pointer disabled:opacity-40"
              >
                14s
              </button>
            </>
          )}

          <button
            disabled={disabled}
            onClick={() => syncClock(false, Math.max(0, localClock - 10), localShot)}
            className="rounded-xl bg-white/8 border border-white/15 px-2.5 py-2.5 text-xs font-mono-score text-slate-200 cursor-pointer"
          >
            -10s
          </button>
          <button
            disabled={disabled}
            onClick={() => syncClock(false, localClock + 10, localShot)}
            className="rounded-xl bg-white/8 border border-white/15 px-2.5 py-2.5 text-xs font-mono-score text-slate-200 cursor-pointer"
          >
            +10s
          </button>
          <button
            disabled={disabled || (edge.isFinalPeriodOrOT && !edge.isTied)}
            title={
              edge.isFinalPeriodOrOT && !edge.isTied
                ? 'Overtime is only available when scores are tied'
                : undefined
            }
            onClick={async () => {
              const { score: next, summary } = advanceBasketballPeriod(score);
              await onCommit(next, 'period_change', summary);
            }}
            className="inline-flex items-center gap-1 rounded-xl bg-[#22C55E]/20 hover:bg-[#22C55E]/30 border border-[#4ADE80]/40 px-3 py-2.5 text-xs font-bold text-[#4ADE80] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <FastForward className="w-3.5 h-3.5" />
            {score.currentPeriod >= score.config.quarters ? 'Start OT' : `Next Q${score.currentPeriod + 1}`}
          </button>
        </div>
      </div>

      {/* Dual House One-Tap Score Panels */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(
          [
            {
              side: 'A' as Side,
              house: houseA,
              total: score.scoreA,
              fouls: score.teamFoulsA,
              inBonus: edge.bonusA,
              timeouts: score.timeoutsA,
              roster: playersA,
              selected: selectedPlayerA,
              setSelected: setSelectedPlayerA,
            },
            {
              side: 'B' as Side,
              house: houseB,
              total: score.scoreB,
              fouls: score.teamFoulsB,
              inBonus: edge.bonusB,
              timeouts: score.timeoutsB,
              roster: playersB,
              selected: selectedPlayerB,
              setSelected: setSelectedPlayerB,
            },
          ] as const
        ).map((t) => (
          <div key={t.side} className="rounded-2xl bg-black/35 border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-xl font-extrabold text-white">
                    {t.house?.name}
                  </span>
                  {t.inBonus && (
                    <span className="rounded-full bg-amber-400/20 border border-amber-400/50 px-2 py-0.5 text-[10px] font-extrabold text-amber-300">
                      BONUS (2 FT)
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
                  <span>
                    Fouls: <strong className="text-white">{t.fouls}/{score.config.foulBonusThreshold}</strong>
                  </span>
                  <span>·</span>
                  <span>
                    TO: <strong className="text-white">{t.timeouts}</strong>
                  </span>
                </div>
              </div>
              <div className="font-mono-score text-5xl font-extrabold text-white">{t.total}</div>
            </div>

            <select
              value={t.selected}
              onChange={(e) => t.setSelected(e.target.value)}
              className="w-full rounded-xl bg-[#090F0B] border border-white/15 px-3 py-2 text-xs text-white"
            >
              <option value="">Optional: Attribute to Player...</option>
              {t.roster.map((p) => {
                const pf = score.playerStats[p.id]?.fouls ?? 0;
                const fouledOut = pf >= edge.maxPersonalFouls;
                return (
                  <option key={p.id} value={p.id} disabled={fouledOut}>
                    #{p.jersey_number ?? '-'} {p.full_name}
                    {fouledOut ? ` (FOULED OUT · ${pf} PF)` : pf > 0 ? ` (${pf} PF)` : ''}
                  </option>
                );
              })}
            </select>

            <div className="grid grid-cols-3 gap-2.5">
              {([1, 2, 3] as const).map((pts) => (
                <button
                  key={pts}
                  disabled={disabled}
                  onClick={() => handlePoints(t.side, pts)}
                  className={`h-14 rounded-2xl font-mono-score text-xl font-extrabold border transition active:scale-95 cursor-pointer disabled:opacity-40 ${
                    pts === 3
                      ? 'bg-[#22C55E]/25 hover:bg-[#22C55E]/35 border-[#4ADE80]/60 text-[#4ADE80]'
                      : pts === 2
                        ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/45 text-emerald-200'
                        : 'bg-white/8 hover:bg-white/15 border-white/15 text-white'
                  }`}
                >
                  +{pts}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                disabled={disabled}
                onClick={() => handleFoul(t.side)}
                className="rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 py-2 text-xs font-bold text-red-300 cursor-pointer"
              >
                +1 Foul
              </button>
              <button
                disabled={disabled || t.timeouts <= 0}
                onClick={async () => {
                  const { score: next, summary } = recordBasketballTimeout(score, t.side);
                  await onCommit(next, 'timeout', summary);
                }}
                className="rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 py-2 text-xs font-semibold text-slate-200 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                TO ({t.timeouts})
              </button>
              <button
                disabled={disabled || t.total <= 0}
                onClick={async () => {
                  const next = adjustBasketballScore(score, t.side, -1);
                  await onCommit(next, 'manual_correction', `Adjusted ${t.house?.short_name} score -1`);
                }}
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 py-2 text-xs font-semibold text-slate-300 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <RotateCcw className="w-3 h-3" /> -1
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
