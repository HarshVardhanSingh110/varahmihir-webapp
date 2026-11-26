import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeftRight, Goal, Lock, Pause, Play, Square } from 'lucide-react';
import type { FootballPeriod, FootballScoreData, Side } from '../../types/scoring';
import type { House, Player } from '../../types/database';
import {
  adjustFootballScore,
  getFootballEdgeState,
  getFootballMinute,
  recordFootballCard,
  recordFootballGoal,
  recordFootballSubstitution,
  recordPenaltyKick,
  setFootballClock,
  setFootballPeriod,
} from '../../engines/football';
import { formatClockMMSS } from '../../lib/format';

interface FootballScorerProps {
  score: FootballScoreData;
  houseA?: House;
  houseB?: House;
  playersA: Player[];
  playersB: Player[];
  disabled?: boolean;
  onCommit: (nextScore: FootballScoreData, eventType: string, summary: string) => Promise<void>;
}

const PERIODS: FootballPeriod[] = ['1H', 'HT', '2H', 'ET1', 'ET2', 'PEN', 'FT'];

export function FootballScorer({
  score,
  houseA,
  houseB,
  playersA,
  playersB,
  disabled,
  onCommit,
}: FootballScorerProps) {
  const [localSec, setLocalSec] = useState(score.clockSeconds);
  const [running, setRunning] = useState(score.clockRunning);

  const [activeAction, setActiveAction] = useState<'goal' | 'card' | 'sub' | 'pen'>('goal');
  const [side, setSide] = useState<Side>('A');
  const [playerId, setPlayerId] = useState('');
  const [assistId, setAssistId] = useState('');
  const [playerInId, setPlayerInId] = useState('');
  const [isPenaltyGoal, setIsPenaltyGoal] = useState(false);
  const [isOwnGoal, setIsOwnGoal] = useState(false);
  const [cardType, setCardType] = useState<'yellow_card' | 'red_card'>('yellow_card');
  const [penKicker, setPenKicker] = useState('');

  const edge = getFootballEdgeState(score);

  useEffect(() => {
    setLocalSec(score.clockSeconds);
    setRunning(score.clockRunning);
    if (score.period === 'PEN') {
      setActiveAction('pen');
      setSide(edge.penState.nextSide);
    }
  }, [score.clockSeconds, score.clockRunning, score.period, edge.penState.nextSide]);

  useEffect(() => {
    if (!running || !edge.canRunClock) return;
    const id = setInterval(() => setLocalSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [running, edge.canRunClock]);

  // For an Own Goal, the player who kicked it into their own net belongs to the OPPOSING house!
  const roster = side === 'A' ? playersA : playersB;
  const opposingRoster = side === 'A' ? playersB : playersA;
  const goalScorerRoster = activeAction === 'goal' && isOwnGoal ? opposingRoster : roster;

  const subsUsed = side === 'A' ? edge.subsUsedA : edge.subsUsedB;
  const subsExhausted = subsUsed >= edge.maxSubs;
  const matchEventsBlocked = Boolean(disabled) || !edge.isLivePlay;

  const syncClock = async (nextRunning: boolean, sec = localSec, stoppage = score.stoppageMinutes) => {
    if (nextRunning && !edge.canRunClock) return;
    setRunning(nextRunning);
    setLocalSec(sec);
    const next = setFootballClock(score, {
      clockSeconds: sec,
      clockRunning: nextRunning,
      stoppageMinutes: stoppage,
    });
    await onCommit(
      next,
      'clock_update',
      `${nextRunning ? 'Started' : 'Paused'} match clock at ${formatClockMMSS(sec)}`
    );
  };

  const handleGoal = async () => {
    const scorer = goalScorerRoster.find((p) => p.id === playerId);
    const assist = !isOwnGoal ? roster.find((p) => p.id === assistId) : undefined;
    const withClock = setFootballClock(score, { clockSeconds: localSec, clockRunning: running });
    const { score: next, summary } = recordFootballGoal(withClock, side, {
      playerId: scorer?.id,
      playerName:
        scorer?.full_name || `${side === 'A' ? houseA?.short_name : houseB?.short_name} Player`,
      assistPlayerId: assist?.id,
      assistPlayerName: assist?.full_name,
      minute: getFootballMinute(localSec),
      isPenalty: isPenaltyGoal && !isOwnGoal,
      isOwnGoal,
    });
    await onCommit(next, 'goal', summary);
    setPlayerId('');
    setAssistId('');
    setIsPenaltyGoal(false);
    setIsOwnGoal(false);
  };

  const handleCard = async () => {
    const pl = roster.find((p) => p.id === playerId);
    const withClock = setFootballClock(score, { clockSeconds: localSec, clockRunning: running });
    const { score: next, summary } = recordFootballCard(withClock, side, cardType, {
      playerId: pl?.id,
      playerName: pl?.full_name || `${side === 'A' ? houseA?.short_name : houseB?.short_name} Player`,
      minute: getFootballMinute(localSec),
    });
    await onCommit(next, cardType, summary);
    setPlayerId('');
  };

  const handleSub = async () => {
    const outP = roster.find((p) => p.id === playerId);
    const inP = roster.find((p) => p.id === playerInId);
    const withClock = setFootballClock(score, { clockSeconds: localSec, clockRunning: running });
    const { score: next, summary } = recordFootballSubstitution(withClock, side, {
      playerOutId: outP?.id,
      playerOutName: outP?.full_name || 'Player Out',
      playerInId: inP?.id,
      playerInName: inP?.full_name || 'Player In',
      minute: getFootballMinute(localSec),
    });
    await onCommit(next, 'substitution', summary);
    setPlayerId('');
    setPlayerInId('');
  };

  const handlePenaltyKick = async (scored: boolean) => {
    const activeSide = edge.penState.nextSide;
    const activeRoster = activeSide === 'A' ? playersA : playersB;
    const pl = activeRoster.find((p) => p.id === playerId);
    const name = pl?.full_name || penKicker.trim() || 'Kicker';
    const { score: next, summary } = recordPenaltyKick(score, activeSide, name, scored);
    await onCommit(next, 'penalty_kick', summary);
    setPlayerId('');
    setPenKicker('');
  };

  const isPlayerUnavailable = (pid: string) =>
    edge.sentOffIds.has(pid) || edge.subbedOffIds.has(pid);

  const playerStatusSuffix = (pid: string) =>
    edge.sentOffIds.has(pid)
      ? ' (SENT OFF 🟥)'
      : edge.subbedOffIds.has(pid)
        ? ' (SUBBED OFF)'
        : '';

  return (
    <div className="space-y-4">
      {/* Match Score & Timer Bar */}
      <div className="rounded-2xl bg-black/40 border border-[#22C55E]/30 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="font-mono-score text-3xl sm:text-4xl font-extrabold text-white">
              {houseA?.short_name} {score.scoreA} <span className="text-slate-600">-</span> {score.scoreB}{' '}
              {houseB?.short_name}
            </div>
            {(edge.redCardsA > 0 || edge.redCardsB > 0) && (
              <span className="text-xs font-mono-score text-red-400">
                🟥 {edge.redCardsA}-{edge.redCardsB}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-[#22C55E]/20 border border-[#4ADE80]/40 px-2.5 py-1 text-xs font-bold text-[#4ADE80]">
              {score.period}
            </span>
            <span className="font-mono-score text-3xl font-extrabold text-white">
              {formatClockMMSS(localSec)}
            </span>
            <button
              disabled={disabled || !edge.canRunClock}
              onClick={() => syncClock(!running)}
              className={`inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                running ? 'bg-amber-400 text-black' : 'bg-[#22C55E] text-[#050706]'
              }`}
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {running ? 'Pause' : 'Start'}
            </button>
            <button
              disabled={disabled || !edge.canRunClock}
              onClick={() => syncClock(running, localSec + 60)}
              className="rounded-xl bg-white/8 border border-white/15 px-2.5 py-2 text-xs font-mono-score text-slate-200 cursor-pointer disabled:opacity-35"
            >
              +1m
            </button>
            <button
              disabled={disabled || !edge.canRunClock}
              onClick={() => syncClock(running, localSec, score.stoppageMinutes + 1)}
              className="rounded-xl bg-white/8 border border-white/15 px-2.5 py-2 text-xs font-mono-score text-amber-300 cursor-pointer disabled:opacity-35"
            >
              +{score.stoppageMinutes} ST
            </button>
          </div>
        </div>

        {/* Strict State-Machine Period Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {PERIODS.map((p) => {
            const isCurrent = score.period === p;
            const isAllowed = edge.allowedPeriods.has(p);
            return (
              <button
                key={p}
                disabled={disabled || !isAllowed}
                title={!isAllowed ? `Not available from ${score.period}` : `Set period to ${p}`}
                onClick={async () => {
                  const { score: next, summary } = setFootballPeriod(score, p);
                  await onCommit(next, 'period_change', summary);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  isCurrent
                    ? 'bg-[#22C55E] text-[#050706]'
                    : isAllowed
                      ? 'bg-white/10 border border-white/15 text-white hover:bg-white/20 cursor-pointer'
                      : 'bg-white/[0.03] border border-white/5 text-slate-600 cursor-not-allowed'
                }`}
              >
                {p}
              </button>
            );
          })}
          {!edge.isTied && (score.period === '2H' || score.period === 'ET2') && (
            <span className="text-[11px] text-slate-400 ml-1">
              (ET / PEN unlock only if tied)
            </span>
          )}
        </div>
      </div>

      {/* Period Gate Prompt (Blocks Goals/Cards/Subs during PRE, HT, FT) */}
      {!edge.isLivePlay && score.period !== 'PEN' && (
        <div className="rounded-2xl bg-amber-500/15 border border-amber-400/45 px-4 py-3 flex items-center gap-2 text-xs font-bold text-amber-200">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            {score.period === 'PRE'
              ? 'Click "1H" above to kick off the 1st Half before logging match events.'
              : score.period === 'HT'
                ? 'Half Time — click "2H" above to resume scoring for the 2nd Half.'
                : 'Full Time reached — click "Finalize" above to publish the official match result.'}
          </span>
        </div>
      )}

      {/* Quick One-Tap Goal Buttons */}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex gap-2">
          <button
            disabled={matchEventsBlocked}
            onClick={async () => {
              const withClock = setFootballClock(score, { clockSeconds: localSec, clockRunning: running });
              const { score: next, summary } = recordFootballGoal(withClock, 'A', {
                playerName: `${houseA?.short_name} Scorer`,
                minute: getFootballMinute(localSec),
              });
              await onCommit(next, 'goal', summary);
            }}
            className="flex-1 h-14 rounded-2xl bg-[#22C55E]/20 hover:bg-[#22C55E]/30 border border-[#4ADE80]/50 font-display text-xl font-extrabold text-white uppercase cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
          >
            ⚽ GOAL {houseA?.short_name}
          </button>
          <button
            disabled={disabled || score.scoreA <= 0}
            onClick={() =>
              onCommit(
                adjustFootballScore(score, 'A', -1),
                'manual_correction',
                `Adjusted ${houseA?.short_name} -1`
              )
            }
            className="w-12 h-14 rounded-2xl bg-white/8 border border-white/15 text-xs font-bold text-slate-300 cursor-pointer disabled:opacity-35"
          >
            -1
          </button>
        </div>

        <div className="flex gap-2">
          <button
            disabled={matchEventsBlocked}
            onClick={async () => {
              const withClock = setFootballClock(score, { clockSeconds: localSec, clockRunning: running });
              const { score: next, summary } = recordFootballGoal(withClock, 'B', {
                playerName: `${houseB?.short_name} Scorer`,
                minute: getFootballMinute(localSec),
              });
              await onCommit(next, 'goal', summary);
            }}
            className="flex-1 h-14 rounded-2xl bg-[#22C55E]/20 hover:bg-[#22C55E]/30 border border-[#4ADE80]/50 font-display text-xl font-extrabold text-white uppercase cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
          >
            ⚽ GOAL {houseB?.short_name}
          </button>
          <button
            disabled={disabled || score.scoreB <= 0}
            onClick={() =>
              onCommit(
                adjustFootballScore(score, 'B', -1),
                'manual_correction',
                `Adjusted ${houseB?.short_name} -1`
              )
            }
            className="w-12 h-14 rounded-2xl bg-white/8 border border-white/15 text-xs font-bold text-slate-300 cursor-pointer disabled:opacity-35"
          >
            -1
          </button>
        </div>
      </div>

      {/* Detailed Event Logger */}
      <div className="rounded-2xl bg-black/35 border border-white/10 p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'goal', label: 'Goal + Scorer', icon: <Goal className="w-3.5 h-3.5" /> },
            { id: 'card', label: 'Yellow / Red Card', icon: <Square className="w-3.5 h-3.5" /> },
            { id: 'sub', label: `Sub (${subsUsed}/${edge.maxSubs})`, icon: <ArrowLeftRight className="w-3.5 h-3.5" /> },
            { id: 'pen', label: 'Penalties', icon: <Goal className="w-3.5 h-3.5" /> },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveAction(tab.id as typeof activeAction)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer ${
                activeAction === tab.id
                  ? 'bg-[#22C55E] text-[#050706]'
                  : 'bg-white/8 border border-white/10 text-slate-300'
              }`}
            >
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>

        {/* House Selector (Locked to next kicking team during Penalty Shootout) */}
        {activeAction !== 'pen' && (
          <div className="grid grid-cols-2 gap-2">
            {(['A', 'B'] as const).map((s) => (
              <button
                key={s}
                onClick={() => {
                  setSide(s);
                  setPlayerId('');
                  setAssistId('');
                  setPlayerInId('');
                }}
                className={`rounded-xl py-2 text-xs font-bold border cursor-pointer ${
                  side === s
                    ? 'bg-[#22C55E]/20 border-[#4ADE80] text-[#4ADE80]'
                    : 'bg-white/5 border-white/10 text-slate-400'
                }`}
              >
                {s === 'A' ? houseA?.name : houseB?.name}
              </button>
            ))}
          </div>
        )}

        {activeAction === 'goal' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                disabled={matchEventsBlocked}
                value={playerId}
                onChange={(e) => setPlayerId(e.target.value)}
                className="rounded-xl bg-[#090F0B] border border-white/15 px-3 py-2 text-xs text-white disabled:opacity-40"
              >
                <option value="">
                  {isOwnGoal
                    ? `Select Defender (${side === 'A' ? houseB?.short_name : houseA?.short_name} Own Goal)...`
                    : 'Select Goal Scorer...'}
                </option>
                {goalScorerRoster.map((p) => (
                  <option key={p.id} value={p.id} disabled={isPlayerUnavailable(p.id)}>
                    #{p.jersey_number ?? '-'} {p.full_name}
                    {playerStatusSuffix(p.id)}
                  </option>
                ))}
              </select>
              <select
                disabled={matchEventsBlocked || isOwnGoal}
                value={assistId}
                onChange={(e) => setAssistId(e.target.value)}
                className="rounded-xl bg-[#090F0B] border border-white/15 px-3 py-2 text-xs text-white disabled:opacity-40"
              >
                <option value="">{isOwnGoal ? 'No assist on Own Goal' : 'Optional Assist...'}</option>
                {roster.map((p) => (
                  <option
                    key={p.id}
                    value={p.id}
                    disabled={isPlayerUnavailable(p.id) || p.id === playerId}
                  >
                    {p.full_name}
                    {playerStatusSuffix(p.id)}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPenaltyGoal}
                  disabled={isOwnGoal}
                  onChange={(e) => setIsPenaltyGoal(e.target.checked)}
                />
                Penalty Goal
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isOwnGoal}
                  onChange={(e) => {
                    setIsOwnGoal(e.target.checked);
                    setIsPenaltyGoal(false);
                    setPlayerId('');
                    setAssistId('');
                  }}
                />
                Own Goal (uses opponent roster)
              </label>
            </div>
            <button
              disabled={matchEventsBlocked}
              onClick={handleGoal}
              className="w-full rounded-xl bg-[#22C55E] hover:bg-[#16A34A] py-2.5 text-xs font-extrabold uppercase text-[#050706] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              Record Goal ({getFootballMinute(localSec)}')
            </button>
          </div>
        )}

        {activeAction === 'card' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                disabled={matchEventsBlocked}
                value={playerId}
                onChange={(e) => setPlayerId(e.target.value)}
                className="rounded-xl bg-[#090F0B] border border-white/15 px-3 py-2 text-xs text-white disabled:opacity-40"
              >
                <option value="">Select Player...</option>
                {roster.map((p) => {
                  const sentOff = edge.sentOffIds.has(p.id);
                  return (
                    <option key={p.id} value={p.id} disabled={sentOff}>
                      {p.full_name} {sentOff ? '(ALREADY SENT OFF 🟥)' : ''}
                    </option>
                  );
                })}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setCardType('yellow_card')}
                  className={`rounded-xl py-2 text-xs font-bold border cursor-pointer ${
                    cardType === 'yellow_card'
                      ? 'bg-amber-400 text-black border-amber-300'
                      : 'bg-white/5 text-amber-300 border-white/15'
                  }`}
                >
                  Yellow Card
                </button>
                <button
                  onClick={() => setCardType('red_card')}
                  className={`rounded-xl py-2 text-xs font-bold border cursor-pointer ${
                    cardType === 'red_card'
                      ? 'bg-red-600 text-white border-red-400'
                      : 'bg-white/5 text-red-400 border-white/15'
                  }`}
                >
                  Red Card
                </button>
              </div>
            </div>
            <button
              disabled={matchEventsBlocked}
              onClick={handleCard}
              className="w-full rounded-xl bg-amber-400 hover:bg-amber-300 py-2.5 text-xs font-extrabold uppercase text-black cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              Issue Card ({getFootballMinute(localSec)}')
            </button>
          </div>
        )}

        {activeAction === 'sub' && (
          <div className="space-y-3">
            {subsExhausted && (
              <div className="rounded-xl bg-red-500/15 border border-red-500/40 px-3 py-2 text-xs font-bold text-red-300">
                Maximum substitutions ({edge.maxSubs}) used for {side === 'A' ? houseA?.name : houseB?.name}.
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                disabled={matchEventsBlocked || subsExhausted}
                value={playerId}
                onChange={(e) => setPlayerId(e.target.value)}
                className="rounded-xl bg-[#090F0B] border border-white/15 px-3 py-2 text-xs text-white disabled:opacity-40"
              >
                <option value="">Player OFF...</option>
                {roster.map((p) => (
                  <option key={p.id} value={p.id} disabled={isPlayerUnavailable(p.id)}>
                    {p.full_name}
                    {playerStatusSuffix(p.id)}
                  </option>
                ))}
              </select>
              <select
                disabled={matchEventsBlocked || subsExhausted}
                value={playerInId}
                onChange={(e) => setPlayerInId(e.target.value)}
                className="rounded-xl bg-[#090F0B] border border-white/15 px-3 py-2 text-xs text-white disabled:opacity-40"
              >
                <option value="">Player ON...</option>
                {roster.map((p) => (
                  <option
                    key={p.id}
                    value={p.id}
                    disabled={isPlayerUnavailable(p.id) || p.id === playerId}
                  >
                    {p.full_name}
                    {p.id === playerId ? ' (Selected OFF)' : playerStatusSuffix(p.id)}
                  </option>
                ))}
              </select>
            </div>
            <button
              disabled={matchEventsBlocked || subsExhausted || !playerId || !playerInId}
              onClick={handleSub}
              className="w-full rounded-xl bg-[#22C55E] hover:bg-[#16A34A] py-2.5 text-xs font-extrabold uppercase text-[#050706] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              Log Substitution ({getFootballMinute(localSec)}')
            </button>
          </div>
        )}

        {activeAction === 'pen' && (
          <div className="space-y-3">
            {score.period !== 'PEN' ? (
              <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs text-slate-300 flex items-center gap-2">
                <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                <span>
                  Penalty Shootout is only active when scores are tied and period is set to <strong>PEN</strong>.
                </span>
              </div>
            ) : edge.penState.clinched ? (
              <div className="rounded-xl bg-[#22C55E]/15 border border-[#4ADE80]/50 px-4 py-3 text-xs font-bold text-[#4ADE80]">
                Shootout Clinched by{' '}
                {edge.penState.winnerSide === 'A' ? houseA?.name : houseB?.name} ({score.penalties.scoreA}-
                {score.penalties.scoreB})! Click "FT" or "Finalize" above.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#4ADE80] font-mono-score font-bold">
                    Shootout: {houseA?.short_name} {score.penalties.scoreA} ({edge.penState.kicksA}) -{' '}
                    {score.penalties.scoreB} ({edge.penState.kicksB}) {houseB?.short_name}
                  </span>
                  <span className="rounded-full bg-amber-400/20 border border-amber-400/50 px-2.5 py-0.5 font-bold text-amber-300">
                    Next Kick: {edge.penState.nextSide === 'A' ? houseA?.name : houseB?.name}
                    {edge.penState.isSuddenDeath ? ' · SUDDEN DEATH' : ''}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={playerId}
                    onChange={(e) => setPlayerId(e.target.value)}
                    className="rounded-xl bg-[#090F0B] border border-white/15 px-3 py-2 text-xs text-white"
                  >
                    <option value="">
                      Select {edge.penState.nextSide === 'A' ? houseA?.short_name : houseB?.short_name} Kicker...
                    </option>
                    {(edge.penState.nextSide === 'A' ? playersA : playersB).map((p) => (
                      <option key={p.id} value={p.id} disabled={isPlayerUnavailable(p.id)}>
                        {p.full_name}
                        {playerStatusSuffix(p.id)}
                      </option>
                    ))}
                  </select>
                  <input
                    value={penKicker}
                    onChange={(e) => setPenKicker(e.target.value)}
                    placeholder="Or type kicker name..."
                    className="rounded-xl bg-[#090F0B] border border-white/15 px-3 py-2 text-xs text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    disabled={disabled}
                    onClick={() => handlePenaltyKick(true)}
                    className="rounded-xl bg-[#22C55E] hover:bg-[#16A34A] py-2.5 text-xs font-extrabold uppercase text-[#050706] cursor-pointer"
                  >
                    ✓ Scored ({edge.penState.nextSide === 'A' ? houseA?.short_name : houseB?.short_name})
                  </button>
                  <button
                    disabled={disabled}
                    onClick={() => handlePenaltyKick(false)}
                    className="rounded-xl bg-red-600 hover:bg-red-500 py-2.5 text-xs font-extrabold uppercase text-white cursor-pointer"
                  >
                    ✕ Missed ({edge.penState.nextSide === 'A' ? houseA?.short_name : houseB?.short_name})
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
