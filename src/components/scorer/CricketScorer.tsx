import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  Lock,
  Play,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type {
  CricketDismissalType,
  CricketExtraType,
  CricketScoreData,
} from '../../types/scoring';
import type { House, Player } from '../../types/database';
import {
  applyManualCricketCorrection,
  calculateRequiredRunRate,
  calculateRunRate,
  formatOvers,
  getAllowedCricketDismissals,
  getCricketScoringBlocker,
  isCricketOverInProgress,
  recordCricketBall,
  setCricketBattingFirst,
  setCricketPlayers,
  startSecondInnings,
  swapCricketStrike,
} from '../../engines/cricket';

interface CricketScorerProps {
  score: CricketScoreData;
  houseA?: House;
  houseB?: House;
  playersA: Player[];
  playersB: Player[];
  disabled?: boolean;
  onCommit: (
    nextScore: CricketScoreData,
    eventType: string,
    summary: string,
    extraData?: Record<string, unknown>
  ) => Promise<void>;
}

const ALL_DISMISSALS: { value: CricketDismissalType; label: string }[] = [
  { value: 'bowled', label: 'Bowled' },
  { value: 'caught', label: 'Caught' },
  { value: 'lbw', label: 'LBW' },
  { value: 'run_out', label: 'Run Out' },
  { value: 'stumped', label: 'Stumped' },
  { value: 'hit_wicket', label: 'Hit Wicket' },
  { value: 'retired', label: 'Retired Out' },
];

export function CricketScorer({
  score,
  houseA,
  houseB,
  playersA,
  playersB,
  disabled,
  onCommit,
}: CricketScorerProps) {
  const inn = score.innings[score.currentInningsIndex] ?? score.innings[0];
  const bpo = score.config.ballsPerOver;
  const battingHouse = inn.battingSide === 'A' ? houseA : houseB;
  const bowlingHouse = inn.bowlingSide === 'A' ? houseA : houseB;
  const battingRoster = inn.battingSide === 'A' ? playersA : playersB;
  const bowlingRoster = inn.bowlingSide === 'A' ? playersA : playersB;

  const overInProgress = isCricketOverInProgress(score);
  const blocker = getCricketScoringBlocker(score, battingRoster.length);
  const keypadDisabled = Boolean(disabled) || blocker.blocked;

  const [injuryOverride, setInjuryOverride] = useState(false);
  const [extraPanel, setExtraPanel] = useState<CricketExtraType | null>(null);

  // Wicket modal state
  const [wicketModal, setWicketModal] = useState(false);
  const [wicketExtra, setWicketExtra] = useState<CricketExtraType>('none');
  const [wicketRuns, setWicketRuns] = useState(0);
  const [dismissalType, setDismissalType] = useState<CricketDismissalType>('bowled');
  const [dismissedSide, setDismissedSide] = useState<'striker' | 'nonStriker'>('striker');
  const [nextBatterId, setNextBatterId] = useState('');

  // Manual correction state
  const [showManual, setShowManual] = useState(false);
  const [manualRuns, setManualRuns] = useState(String(inn.runs));
  const [manualWickets, setManualWickets] = useState(String(inn.wickets));
  const [manualBalls, setManualBalls] = useState(String(inn.legalBalls));
  const [manualReason, setManualReason] = useState('');

  const crr = calculateRunRate(inn.runs, inn.legalBalls, bpo);
  const chase =
    score.currentInningsIndex === 1
      ? calculateRequiredRunRate(score.target, inn.runs, inn.legalBalls, score.config.totalOvers, bpo)
      : null;

  const allowedDismissals = getAllowedCricketDismissals(wicketExtra, Boolean(inn.isFreeHit));
  const ballsInCurrentOver = inn.legalBalls % bpo;
  const canSwapBattingOrder = score.currentInningsIndex === 0 && inn.ballLog.length === 0;
  const bowlerLocked = overInProgress && !injuryOverride;
  const onlyOneBowlerInRoster = bowlingRoster.length <= 1;

  const handlePlayerSelect = async (
    role: 'striker' | 'nonStriker' | 'bowler',
    playerId: string
  ) => {
    const roster = role === 'bowler' ? bowlingRoster : battingRoster;
    const found = roster.find((p) => p.id === playerId);
    if (!found) return;
    const next = setCricketPlayers(score, {
      [role]: { id: found.id, name: found.full_name },
      allowMidOverBowlerChange: injuryOverride,
      allowConsecutiveOverBowler: onlyOneBowlerInRoster,
    });
    setInjuryOverride(false);
    await onCommit(
      next,
      'player_select',
      `${role === 'bowler' ? 'Bowler' : role === 'striker' ? 'Striker' : 'Non-striker'} set to ${found.full_name}`
    );
  };

  const handleBall = async (params: Parameters<typeof recordCricketBall>[1]) => {
    const { score: next, summary } = recordCricketBall(score, params);
    setExtraPanel(null);
    await onCommit(next, params.isWicket ? 'wicket' : 'ball', summary);
  };

  const openWicketModal = () => {
    const initExtra: CricketExtraType = 'none';
    const allowed = getAllowedCricketDismissals(initExtra, Boolean(inn.isFreeHit));
    setWicketExtra(initExtra);
    setWicketRuns(0);
    setDismissalType(allowed[0]);
    setDismissedSide('striker');
    setNextBatterId('');
    setWicketModal(true);
  };

  const handleConfirmWicket = async () => {
    const validType = allowedDismissals.includes(dismissalType)
      ? dismissalType
      : allowedDismissals[0];
    const newB = battingRoster.find((p) => p.id === nextBatterId);
    await handleBall({
      runsOffBat: wicketExtra === 'none' || wicketExtra === 'noball' ? wicketRuns : 0,
      extraType: wicketExtra,
      extraRuns:
        wicketExtra === 'wide'
          ? 1 + wicketRuns
          : wicketExtra === 'noball'
            ? 1
            : 0,
      isWicket: true,
      dismissalType: validType,
      dismissedSide: validType === 'run_out' || validType === 'retired' ? dismissedSide : 'striker',
      newBatter: newB ? { id: newB.id, name: newB.full_name } : undefined,
    });
    setWicketModal(false);
    setNextBatterId('');
  };

  const handleStartSecondInnings = async () => {
    const next = startSecondInnings(score);
    await onCommit(next, 'innings_change', `2nd Innings started · Target ${next.target}`);
  };

  const handleManualSave = async () => {
    const next = applyManualCricketCorrection(score, {
      runs: Number(manualRuns),
      wickets: Number(manualWickets),
      legalBalls: Number(manualBalls),
    });
    await onCommit(
      next,
      'manual_correction',
      `Manual correction: ${next.innings[next.currentInningsIndex].runs}/${next.innings[next.currentInningsIndex].wickets}`,
      { reason: manualReason || 'Manual cricket score adjustment' }
    );
    setShowManual(false);
    setManualReason('');
  };

  return (
    <div className="space-y-4">
      {/* Compact Live Score Banner */}
      <div className="rounded-2xl bg-black/40 border border-[#22C55E]/30 p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#4ADE80]">
              <span>
                {score.currentInningsIndex === 0 ? '1st Innings' : '2nd Innings'} · {battingHouse?.name} Batting
              </span>
              {inn.isFreeHit && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-black animate-pulse">
                  <Sparkles className="w-3 h-3" /> FREE HIT
                </span>
              )}
            </div>
            <div className="font-mono-score text-4xl font-extrabold text-white mt-0.5">
              {inn.runs}/{inn.wickets}{' '}
              <span className="text-lg text-slate-400">
                ({formatOvers(inn.legalBalls, bpo)} / {score.config.totalOvers} ov)
              </span>
            </div>
          </div>
          <div className="text-right text-xs font-mono-score">
            <div className="text-slate-300">
              CRR: <strong className="text-white">{crr.toFixed(2)}</strong>
            </div>
            {score.target !== null && (
              <div className="text-amber-300">
                Target: <strong>{score.target}</strong>
              </div>
            )}
            {chase && (
              <div className="text-[#4ADE80]">
                Need {chase.runsNeeded} ({chase.ballsRemaining}b) · RRR {chase.rrr}
              </div>
            )}
          </div>
        </div>

        {/* Last 8 balls */}
        <div className="mt-3 flex items-center gap-1.5 flex-wrap">
          {inn.ballLog.slice(-8).map((b) => (
            <span
              key={b.ballNumber}
              className={`px-2 py-0.5 rounded-md font-mono-score text-xs font-bold border ${
                b.isWicket
                  ? 'bg-red-500/25 border-red-500/60 text-red-300'
                  : b.runsOffBat >= 4
                    ? 'bg-[#22C55E]/25 border-[#4ADE80]/60 text-[#4ADE80]'
                    : b.extraType !== 'none'
                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                      : 'bg-white/5 border-white/15 text-slate-300'
              }`}
            >
              {b.label}
            </span>
          ))}
        </div>
      </div>

      {/* Pre-Match Toss / Batting First Switcher (only before ball 1) */}
      {canSwapBattingOrder && (
        <div className="rounded-xl bg-white/5 border border-white/10 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-300">Batting First (Toss):</span>
          <div className="flex gap-2">
            {(['A', 'B'] as const).map((s) => (
              <button
                key={s}
                disabled={disabled}
                onClick={() =>
                  onCommit(
                    setCricketBattingFirst(score, s),
                    'toss_update',
                    `${s === 'A' ? houseA?.name : houseB?.name} set to bat first`
                  )
                }
                className={`rounded-lg px-3 py-1.5 font-bold cursor-pointer ${
                  inn.battingSide === s
                    ? 'bg-[#22C55E] text-[#050706]'
                    : 'bg-white/10 text-slate-300 hover:bg-white/15'
                }`}
              >
                {s === 'A' ? houseA?.name : houseB?.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Innings Break / Start 2nd Innings Banner */}
      {(score.inningsBreak || (score.currentInningsIndex === 0 && inn.isCompleted)) && (
        <div className="rounded-2xl bg-amber-500/15 border border-amber-400/45 p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div>
            <div className="font-display text-lg font-bold text-amber-300 uppercase">
              1st Innings Completed · Target {inn.runs + 1}
            </div>
            <div className="text-xs text-amber-100/80">
              Start 2nd innings for {bowlingHouse?.name} to begin the chase.
            </div>
          </div>
          <button
            disabled={disabled}
            onClick={handleStartSecondInnings}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold px-5 py-3 text-sm cursor-pointer disabled:opacity-50"
          >
            <Play className="w-4 h-4" /> Start 2nd Innings
          </button>
        </div>
      )}

      {/* Mandatory Blocker Alert (End-of-Over New Bowler / New Batter Required) */}
      {blocker.blocked && blocker.kind !== 'innings_break' && blocker.kind !== 'match_ready' && (
        <div className="rounded-2xl bg-[#22C55E]/15 border border-[#4ADE80]/50 px-4 py-3 flex items-center gap-2.5 text-xs font-bold text-[#4ADE80]">
          {blocker.kind === 'needs_bowler' ? (
            <UserCheck className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{blocker.reason}</span>
        </div>
      )}

      {/* Active Batters & Bowler Selectors (With Rule Enforcement & Greyed-Out States!) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Striker */}
        <div
          className={`rounded-xl bg-black/35 border p-3 ${
            blocker.kind === 'needs_batter' && !inn.strikerId
              ? 'border-[#4ADE80] ring-2 ring-[#22C55E]/40'
              : 'border-white/10'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[11px] font-bold uppercase text-[#4ADE80]">Striker *</label>
            <button
              disabled={disabled || !inn.strikerId || !inn.nonStrikerId}
              onClick={() => onCommit(swapCricketStrike(score), 'strike_swap', 'Swapped strike')}
              className="text-[11px] text-slate-300 hover:text-[#4ADE80] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <ArrowLeftRight className="w-3 h-3" /> Swap
            </button>
          </div>
          <select
            disabled={disabled || inn.isCompleted}
            value={inn.strikerId}
            onChange={(e) => handlePlayerSelect('striker', e.target.value)}
            className="w-full rounded-lg bg-[#090F0B] border border-white/15 px-2.5 py-2 text-xs text-white disabled:opacity-50"
          >
            <option value="">Select Striker...</option>
            {battingRoster.map((p) => {
              const bLine = inn.batters[p.id];
              const isOut = Boolean(bLine?.isOut);
              const isOtherEnd = inn.nonStrikerId === p.id;
              return (
                <option key={p.id} value={p.id} disabled={isOut || isOtherEnd}>
                  {p.full_name}
                  {isOut ? ' (OUT)' : isOtherEnd ? ' (Non-Striker)' : bLine ? ` (${bLine.runs}*)` : ''}
                </option>
              );
            })}
          </select>
        </div>

        {/* Non-Striker */}
        <div
          className={`rounded-xl bg-black/35 border p-3 ${
            blocker.kind === 'needs_batter' && inn.strikerId && !inn.nonStrikerId
              ? 'border-[#4ADE80] ring-2 ring-[#22C55E]/40'
              : 'border-white/10'
          }`}
        >
          <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">
            Non-Striker
          </label>
          <select
            disabled={disabled || inn.isCompleted}
            value={inn.nonStrikerId}
            onChange={(e) => handlePlayerSelect('nonStriker', e.target.value)}
            className="w-full rounded-lg bg-[#090F0B] border border-white/15 px-2.5 py-2 text-xs text-white disabled:opacity-50"
          >
            <option value="">Select Non-Striker...</option>
            {battingRoster.map((p) => {
              const bLine = inn.batters[p.id];
              const isOut = Boolean(bLine?.isOut);
              const isOtherEnd = inn.strikerId === p.id;
              return (
                <option key={p.id} value={p.id} disabled={isOut || isOtherEnd}>
                  {p.full_name}
                  {isOut ? ' (OUT)' : isOtherEnd ? ' (Striker)' : bLine ? ` (${bLine.runs})` : ''}
                </option>
              );
            })}
          </select>
        </div>

        {/* Bowler (Locked & Greyed Out Mid-Over + Previous-Over Bowler Disabled!) */}
        <div
          className={`rounded-xl border p-3 transition ${
            blocker.kind === 'needs_bowler'
              ? 'bg-[#22C55E]/10 border-[#4ADE80] ring-2 ring-[#22C55E]/40'
              : bowlerLocked
                ? 'bg-white/[0.03] border-white/10 opacity-75'
                : 'bg-black/35 border-white/10'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5 gap-1">
            <label className="text-[11px] font-bold uppercase text-[#4ADE80] flex items-center gap-1 truncate">
              {bowlerLocked && <Lock className="w-3 h-3 text-slate-400 shrink-0" />}
              <span>
                Bowler {bowlerLocked ? `(${ballsInCurrentOver}/${bpo})` : `(${bowlingHouse?.short_name})`}
              </span>
            </label>
            {overInProgress && (
              <button
                type="button"
                onClick={() => setInjuryOverride((v) => !v)}
                className="text-[10px] font-semibold text-amber-300 hover:underline cursor-pointer shrink-0"
                title="Law 17.8: Allow replacing an injured bowler mid-over"
              >
                {injuryOverride ? 'Cancel' : 'Injury Sub'}
              </button>
            )}
          </div>
          <select
            disabled={disabled || inn.isCompleted || bowlerLocked}
            value={inn.currentBowlerId}
            onChange={(e) => handlePlayerSelect('bowler', e.target.value)}
            className={`w-full rounded-lg border px-2.5 py-2 text-xs text-white transition ${
              bowlerLocked
                ? 'bg-slate-900/60 border-white/10 text-slate-400 cursor-not-allowed'
                : 'bg-[#090F0B] border-white/15'
            }`}
          >
            <option value="">
              {inn.needsNewBowler ? 'Choose New Bowler...' : 'Select Bowler...'}
            </option>
            {bowlingRoster.map((p) => {
              const bw = inn.bowlers[p.id];
              const bowledPrevOver =
                Boolean(inn.needsNewBowler) &&
                Boolean(inn.lastOverBowlerId) &&
                inn.lastOverBowlerId === p.id &&
                !onlyOneBowlerInRoster;
              return (
                <option key={p.id} value={p.id} disabled={bowledPrevOver}>
                  {p.full_name}
                  {bowledPrevOver
                    ? ' (Bowled prev over — ineligible)'
                    : bw
                      ? ` (${bw.wickets}/${bw.runsConceded}, ${formatOvers(bw.legalBalls, bpo)} ov)`
                      : ''}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {/* One-Tap Runs Keypad */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Runs Off Bat (Legal Delivery)
          </span>
          {inn.isFreeHit && (
            <span className="text-[11px] font-bold text-amber-300">
              Free Hit Active — No Bowled/Caught/LBW
            </span>
          )}
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
          {[0, 1, 2, 3, 4, 6].map((r) => (
            <button
              key={r}
              disabled={keypadDisabled}
              onClick={() => handleBall({ runsOffBat: r })}
              className={`h-14 rounded-2xl font-mono-score text-xl font-extrabold border transition active:scale-95 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                r === 6
                  ? 'bg-[#22C55E]/25 hover:bg-[#22C55E]/35 border-[#4ADE80]/60 text-[#4ADE80]'
                  : r === 4
                    ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/50 text-emerald-200'
                    : 'bg-white/8 hover:bg-white/15 border-white/15 text-white'
              }`}
            >
              {r === 0 ? 'DOT' : `+${r}`}
            </button>
          ))}
        </div>
      </div>

      {/* Extras & Wicket Controls */}
      <div className="space-y-2.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Extras &amp; Wicket
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <button
            disabled={keypadDisabled}
            onClick={() => setExtraPanel((cur) => (cur === 'wide' ? null : 'wide'))}
            className={`h-12 rounded-xl border font-bold text-sm cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
              extraPanel === 'wide'
                ? 'bg-amber-400 text-black border-amber-300'
                : 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/40 text-amber-200'
            }`}
          >
            Wide...
          </button>
          <button
            disabled={keypadDisabled}
            onClick={() => setExtraPanel((cur) => (cur === 'noball' ? null : 'noball'))}
            className={`h-12 rounded-xl border font-bold text-sm cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
              extraPanel === 'noball'
                ? 'bg-amber-400 text-black border-amber-300'
                : 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/40 text-amber-200'
            }`}
          >
            No Ball...
          </button>
          <button
            disabled={keypadDisabled}
            onClick={() => setExtraPanel((cur) => (cur === 'bye' ? null : 'bye'))}
            className={`h-12 rounded-xl border font-bold text-sm cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
              extraPanel === 'bye'
                ? 'bg-[#22C55E] text-black border-[#4ADE80]'
                : 'bg-white/8 hover:bg-white/15 border-white/15 text-slate-200'
            }`}
          >
            Bye...
          </button>
          <button
            disabled={keypadDisabled}
            onClick={() => setExtraPanel((cur) => (cur === 'legbye' ? null : 'legbye'))}
            className={`h-12 rounded-xl border font-bold text-sm cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
              extraPanel === 'legbye'
                ? 'bg-[#22C55E] text-black border-[#4ADE80]'
                : 'bg-white/8 hover:bg-white/15 border-white/15 text-slate-200'
            }`}
          >
            Leg Bye...
          </button>
          <button
            disabled={keypadDisabled}
            onClick={openWicketModal}
            className="col-span-2 sm:col-span-1 h-12 rounded-xl bg-red-600 hover:bg-red-500 text-white font-extrabold text-sm uppercase tracking-wider cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
          >
            OUT / WICKET
          </button>
        </div>

        {/* Sub-drawer for Extra + Runs combinations (WD+0..4, NB+0..6, 1B..4B) */}
        {extraPanel && !keypadDisabled && (
          <div className="rounded-xl bg-black/50 border border-amber-400/35 p-3 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase text-amber-300 mr-1">
              {extraPanel === 'wide'
                ? 'Wide + Runs:'
                : extraPanel === 'noball'
                  ? 'No-Ball (Triggers Free Hit) + Bat Runs:'
                  : extraPanel === 'bye'
                    ? 'Byes:'
                    : 'Leg Byes:'}
            </span>
            {extraPanel === 'wide' &&
              [0, 1, 2, 3, 4].map((r) => (
                <button
                  key={r}
                  onClick={() => handleBall({ extraType: 'wide', extraRuns: 1 + r })}
                  className="rounded-lg bg-amber-500/20 hover:bg-amber-400 hover:text-black border border-amber-400/40 px-3 py-1.5 font-mono-score text-xs font-bold text-amber-200 cursor-pointer"
                >
                  {r === 0 ? 'WD (1)' : `WD+${r} (${1 + r})`}
                </button>
              ))}
            {extraPanel === 'noball' &&
              [0, 1, 2, 3, 4, 6].map((r) => (
                <button
                  key={r}
                  onClick={() => handleBall({ extraType: 'noball', extraRuns: 1, runsOffBat: r })}
                  className="rounded-lg bg-amber-500/20 hover:bg-amber-400 hover:text-black border border-amber-400/40 px-3 py-1.5 font-mono-score text-xs font-bold text-amber-200 cursor-pointer"
                >
                  {r === 0 ? 'NB (1)' : `NB+${r} (${1 + r})`}
                </button>
              ))}
            {(extraPanel === 'bye' || extraPanel === 'legbye') &&
              [1, 2, 3, 4].map((r) => (
                <button
                  key={r}
                  onClick={() => handleBall({ extraType: extraPanel, extraRuns: r })}
                  className="rounded-lg bg-white/10 hover:bg-[#22C55E] hover:text-black border border-white/15 px-3 py-1.5 font-mono-score text-xs font-bold text-white cursor-pointer"
                >
                  {r} {extraPanel === 'bye' ? 'B' : 'LB'}
                </button>
              ))}
          </div>
        )}
      </div>

      {/* Extra Controls: End 1st Innings Early & Manual Adjustment */}
      <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
        {score.currentInningsIndex === 0 && !inn.isCompleted && (
          <button
            disabled={disabled}
            onClick={handleStartSecondInnings}
            className="rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 px-3.5 py-2 text-xs font-bold text-amber-300 cursor-pointer"
          >
            Declare / End 1st Innings → Start 2nd
          </button>
        )}
        <button
          disabled={disabled}
          onClick={() => {
            setManualRuns(String(inn.runs));
            setManualWickets(String(inn.wickets));
            setManualBalls(String(inn.legalBalls));
            setShowManual((v) => !v);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 px-3.5 py-2 text-xs font-semibold text-slate-200 cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Manual Score Correction
        </button>
      </div>

      {/* Smart Rule-Aware Wicket Dialog */}
      {wicketModal && (
        <div className="rounded-2xl border border-red-500/45 bg-red-950/35 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="font-display text-lg font-bold text-red-300 uppercase">
              Record Wicket {inn.isFreeHit ? '(FREE HIT — Run Out Only)' : ''}
            </div>
            <span className="text-[11px] text-slate-400">
              Wicket #{inn.wickets + 1} of {score.config.maxWickets}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Delivery Type</label>
              <select
                value={wicketExtra}
                onChange={(e) => {
                  const ext = e.target.value as CricketExtraType;
                  setWicketExtra(ext);
                  const nextAllowed = getAllowedCricketDismissals(ext, Boolean(inn.isFreeHit));
                  if (!nextAllowed.includes(dismissalType)) {
                    setDismissalType(nextAllowed[0]);
                  }
                }}
                className="w-full rounded-lg bg-[#090F0B] border border-white/15 px-2.5 py-2 text-xs text-white"
              >
                <option value="none">Legal Ball</option>
                <option value="wide">Wide Ball</option>
                <option value="noball">No Ball</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Dismissal Type</label>
              <select
                value={dismissalType}
                onChange={(e) => {
                  const nextType = e.target.value as CricketDismissalType;
                  setDismissalType(nextType);
                  if (nextType !== 'run_out' && nextType !== 'retired') {
                    setDismissedSide('striker');
                  }
                  if (nextType !== 'run_out') {
                    setWicketRuns(0);
                  }
                }}
                className="w-full rounded-lg bg-[#090F0B] border border-white/15 px-2.5 py-2 text-xs text-white"
              >
                {ALL_DISMISSALS.map((d) => {
                  const ok = allowedDismissals.includes(d.value);
                  return (
                    <option key={d.value} value={d.value} disabled={!ok}>
                      {d.label} {!ok ? '(Not allowed)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Batter Out</label>
              <select
                value={dismissedSide}
                onChange={(e) => setDismissedSide(e.target.value as 'striker' | 'nonStriker')}
                className="w-full rounded-lg bg-[#090F0B] border border-white/15 px-2.5 py-2 text-xs text-white"
              >
                <option value="striker">Striker ({inn.batters[inn.strikerId]?.playerName || 'Striker'})</option>
                <option value="nonStriker" disabled={dismissalType !== 'run_out' && dismissalType !== 'retired'}>
                  Non-Striker ({inn.batters[inn.nonStrikerId]?.playerName || 'Non-Striker'})
                </option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Runs Completed</label>
              <select
                value={wicketRuns}
                disabled={dismissalType !== 'run_out'}
                onChange={(e) => setWicketRuns(Number(e.target.value))}
                className="w-full rounded-lg bg-[#090F0B] border border-white/15 px-2.5 py-2 text-xs text-white disabled:opacity-40"
              >
                <option value={0}>0 runs</option>
                <option value={1}>1 run</option>
                <option value={2}>2 runs</option>
                <option value={3}>3 runs</option>
              </select>
            </div>
          </div>

          {inn.wickets + 1 < score.config.maxWickets && (
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Incoming Replacement Batter
              </label>
              <select
                value={nextBatterId}
                onChange={(e) => setNextBatterId(e.target.value)}
                className="w-full rounded-lg bg-[#090F0B] border border-white/15 px-2.5 py-2 text-xs text-white"
              >
                <option value="">Choose later (blocks next ball until selected)...</option>
                {battingRoster.map((p) => {
                  const unavailable =
                    Boolean(inn.batters[p.id]?.isOut) ||
                    p.id === inn.strikerId ||
                    p.id === inn.nonStrikerId;
                  return (
                    <option key={p.id} value={p.id} disabled={unavailable}>
                      {p.full_name} {unavailable ? '(Already batted / at crease)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          <div className="flex gap-2">
            <button
              onClick={handleConfirmWicket}
              className="rounded-xl bg-red-600 hover:bg-red-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              Confirm Wicket
            </button>
            <button
              onClick={() => setWicketModal(false)}
              className="rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Manual Correction Box */}
      {showManual && (
        <div className="rounded-2xl border border-amber-400/35 bg-black/50 p-4 space-y-3">
          <div className="font-display text-base font-bold text-amber-300 uppercase">
            Manual Correction (Logged to Audit Trail)
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Runs</label>
              <input
                type="number"
                min={0}
                value={manualRuns}
                onChange={(e) => setManualRuns(e.target.value)}
                className="w-full rounded-lg bg-[#090F0B] border border-white/15 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Wickets</label>
              <input
                type="number"
                min={0}
                max={score.config.maxWickets}
                value={manualWickets}
                onChange={(e) => setManualWickets(e.target.value)}
                className="w-full rounded-lg bg-[#090F0B] border border-white/15 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Legal Balls</label>
              <input
                type="number"
                min={0}
                value={manualBalls}
                onChange={(e) => setManualBalls(e.target.value)}
                className="w-full rounded-lg bg-[#090F0B] border border-white/15 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
          <input
            placeholder="Reason for adjustment..."
            value={manualReason}
            onChange={(e) => setManualReason(e.target.value)}
            className="w-full rounded-lg bg-[#090F0B] border border-white/15 px-3 py-2 text-xs text-white"
          />
          <div className="flex gap-2">
            <button
              onClick={handleManualSave}
              className="rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-2 text-xs font-bold text-black cursor-pointer"
            >
              Apply Correction
            </button>
            <button
              onClick={() => setShowManual(false)}
              className="rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
