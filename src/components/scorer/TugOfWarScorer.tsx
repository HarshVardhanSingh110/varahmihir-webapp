import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Award,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import type { Side, TugOfWarScoreData } from '../../types/scoring';
import type { House } from '../../types/database';
import {
  isTugOfWarClinched,
  recordTugOfWarCaution,
  recordTugOfWarRePull,
  recordTugOfWarRound,
  removeLastTugOfWarRound,
} from '../../engines/tugOfWar';
import { formatClockMMSS } from '../../lib/format';

interface TugOfWarScorerProps {
  score: TugOfWarScoreData;
  houseA?: House;
  houseB?: House;
  disabled?: boolean;
  onCommit: (nextScore: TugOfWarScoreData, eventType: string, summary: string) => Promise<void>;
}

export function TugOfWarScorer({
  score,
  houseA,
  houseB,
  disabled,
  onCommit,
}: TugOfWarScorerProps) {
  const [elapsed, setElapsed] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  const clinched = isTugOfWarClinched(score);
  const locked = Boolean(disabled) || Boolean(clinched);
  const maxCautions = score.config.maxCautionsPerRound ?? 3;
  const cautionsA = score.cautionsA ?? 0;
  const cautionsB = score.cautionsB ?? 0;
  const houseAOnLeft = score.houseAOnLeftSide ?? true;

  const handleRoundWin = async (side: Side) => {
    setTimerRunning(false);
    const houseName = side === 'A' ? houseA?.name : houseB?.name;
    const { score: next, summary } = recordTugOfWarRound(score, side, {
      durationSeconds: elapsed > 0 ? elapsed : undefined,
      note: note.trim() || undefined,
      houseName,
    });
    setElapsed(0);
    setNote('');
    await onCommit(next, 'round_result', summary);
  };

  const handleCaution = async (faultSide: Side) => {
    const faultHouseName = faultSide === 'A' ? houseA?.name : houseB?.name;
    const opponentHouseName = faultSide === 'A' ? houseB?.name : houseA?.name;
    const { score: next, summary, triggeredDq } = recordTugOfWarCaution(score, faultSide, {
      faultHouseName,
      opponentHouseName,
      durationSeconds: elapsed > 0 ? elapsed : undefined,
    });
    if (triggeredDq) {
      setTimerRunning(false);
      setElapsed(0);
    }
    await onCommit(next, triggeredDq ? 'round_dq' : 'caution', summary);
  };

  const handleRePull = async () => {
    setTimerRunning(false);
    setElapsed(0);
    const { score: next, summary } = recordTugOfWarRePull(
      score,
      note.trim() || 'Simultaneous foul / Referee ordered re-pull'
    );
    setNote('');
    await onCommit(next, 're_pull', summary);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-black/40 border border-[#22C55E]/30 p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-[#4ADE80]">
            <span>
              Round {score.currentRound} · Best of {score.config.bestOf}
            </span>
            {score.rounds.length > 0 && !clinched && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-400/40 px-2 py-0.5 text-[10px] text-amber-300">
                <ArrowLeftRight className="w-3 h-3" />
                {houseAOnLeft ? `${houseA?.short_name} Left / ${houseB?.short_name} Right` : `${houseB?.short_name} Left / ${houseA?.short_name} Right`}
              </span>
            )}
          </div>
          <div className="font-mono-score text-3xl font-extrabold text-white mt-1">
            {houseA?.short_name} {score.roundsWonA} - {score.roundsWonB} {houseB?.short_name}
          </div>
        </div>

        {/* Round Stopwatch */}
        <div className="flex items-center gap-2">
          <span className="font-mono-score text-2xl font-bold text-[#4ADE80] px-3 py-1.5 rounded-xl bg-black/50 border border-white/15">
            {formatClockMMSS(elapsed)}
          </span>
          <button
            disabled={locked}
            onClick={() => setTimerRunning((v) => !v)}
            className="rounded-xl bg-[#22C55E]/20 border border-[#4ADE80]/40 p-2.5 text-[#4ADE80] cursor-pointer disabled:opacity-35"
          >
            {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
          <button
            disabled={locked}
            onClick={() => {
              setTimerRunning(false);
              setElapsed(0);
            }}
            className="rounded-xl bg-white/8 border border-white/15 p-2.5 text-slate-300 cursor-pointer disabled:opacity-35"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {clinched && (
        <div className="rounded-xl bg-[#22C55E]/15 border border-[#4ADE80]/45 px-4 py-3 text-xs font-bold text-[#4ADE80]">
          Match clinched by {clinched === 'A' ? houseA?.name : houseB?.name}! Click "Finalize" above to record official result.
        </div>
      )}

      <div className="flex gap-2">
        <input
          disabled={locked}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Optional note (e.g. Clean pull, sitting foul)..."
          className="flex-1 rounded-xl bg-[#090F0B] border border-white/15 px-3.5 py-2.5 text-xs text-white disabled:opacity-40"
        />
        <button
          disabled={locked}
          onClick={handleRePull}
          title="No-Pull / Re-Pull: clears cautions & timer without counting round"
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 px-3.5 py-2 text-xs font-bold text-amber-300 cursor-pointer disabled:opacity-35"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Re-Pull
        </button>
      </div>

      {/* Dual House Win + Caution / DQ Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {(
          [
            {
              side: 'A' as Side,
              house: houseA,
              cautions: cautionsA,
              endLabel: houseAOnLeft ? 'LEFT END' : 'RIGHT END',
            },
            {
              side: 'B' as Side,
              house: houseB,
              cautions: cautionsB,
              endLabel: houseAOnLeft ? 'RIGHT END' : 'LEFT END',
            },
          ] as const
        ).map((t) => (
          <div key={t.side} className="rounded-2xl bg-black/35 border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-300">
                {t.endLabel}
              </span>
              <span
                className={`font-mono-score font-bold ${
                  t.cautions >= maxCautions - 1 ? 'text-red-400' : 'text-slate-400'
                }`}
              >
                Cautions: {t.cautions}/{maxCautions}
              </span>
            </div>

            <button
              disabled={locked}
              onClick={() => handleRoundWin(t.side)}
              className="w-full h-20 rounded-2xl bg-[#22C55E]/20 hover:bg-[#22C55E]/30 border border-[#4ADE80]/50 p-3 flex flex-col items-center justify-center gap-1 active:scale-95 transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <Award className="w-5 h-5 text-[#4ADE80]" />
              <span className="font-display text-xl font-extrabold text-white uppercase">
                {t.house?.name} Wins R{score.currentRound}
              </span>
            </button>

            <button
              disabled={locked}
              onClick={() => handleCaution(t.side)}
              className={`w-full inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                t.cautions === maxCautions - 1
                  ? 'bg-red-600/30 hover:bg-red-600/40 border-red-400/60 text-red-200'
                  : 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/40 text-amber-200'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              {t.cautions === maxCautions - 1
                ? `3rd Caution → DQ Round Loss!`
                : `Issue Caution (${t.cautions + 1}/${maxCautions})`}
            </button>
          </div>
        ))}
      </div>

      {score.rounds.length > 0 && (
        <div className="flex items-center justify-between rounded-xl bg-black/35 border border-white/10 px-4 py-3">
          <div className="flex flex-wrap gap-2">
            {score.rounds.map((r) => (
              <span
                key={r.roundNumber}
                className="rounded-lg bg-white/8 border border-white/10 px-2.5 py-1 text-xs font-semibold text-slate-200"
              >
                R{r.roundNumber}: {r.winner === 'A' ? houseA?.short_name : houseB?.short_name}
                {r.decidedByDq ? ' (DQ)' : ''}
                {r.durationSeconds ? ` · ${r.durationSeconds}s` : ''}
              </span>
            ))}
          </div>
          <button
            disabled={disabled}
            onClick={() =>
              onCommit(removeLastTugOfWarRound(score), 'manual_correction', 'Removed last round')
            }
            className="text-xs font-semibold text-amber-300 hover:underline cursor-pointer shrink-0 ml-2"
          >
            Undo Round
          </button>
        </div>
      )}
    </div>
  );
}
