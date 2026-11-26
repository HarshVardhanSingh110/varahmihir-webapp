import type { Side, TugOfWarScoreData } from '../types/scoring';
import type { ResultType } from '../types/database';

export interface TugOfWarMatchConfig {
  bestOf?: 3 | 5 | 7;
  maxCautionsPerRound?: number;
}

export function createInitialTugOfWarScore(
  config: TugOfWarMatchConfig = {}
): TugOfWarScoreData {
  const bestOf = config.bestOf === 5 ? 5 : config.bestOf === 7 ? 7 : 3;
  return {
    sport: 'tug-of-war',
    config: {
      bestOf,
      maxCautionsPerRound: config.maxCautionsPerRound ?? 3,
    },
    roundsWonA: 0,
    roundsWonB: 0,
    currentRound: 1,
    houseAOnLeftSide: true,
    cautionsA: 0,
    cautionsB: 0,
    rePullCount: 0,
    rounds: [],
    statusNote: `Round 1 · Best of ${bestOf}`,
  };
}

export function isTugOfWarClinched(score: TugOfWarScoreData): Side | null {
  const needed = Math.ceil(score.config.bestOf / 2);
  if (score.roundsWonA >= needed) return 'A';
  if (score.roundsWonB >= needed) return 'B';
  return null;
}

export function recordTugOfWarRound(
  score: TugOfWarScoreData,
  winnerSide: Side,
  options?: { durationSeconds?: number; note?: string; houseName?: string; decidedByDq?: boolean }
): { score: TugOfWarScoreData; summary: string } {
  const next: TugOfWarScoreData = structuredClone(score);
  if (isTugOfWarClinched(next)) {
    return { score: next, summary: 'Match already clinched' };
  }

  const roundNumber = next.rounds.length + 1;
  next.rounds.push({
    roundNumber,
    winner: winnerSide,
    durationSeconds: options?.durationSeconds,
    note: options?.note,
    decidedByDq: options?.decidedByDq,
  });

  if (winnerSide === 'A') next.roundsWonA += 1;
  else next.roundsWonB += 1;

  // Reset per-round cautions and switch ground ends for fairness (TWIF rule)
  next.cautionsA = 0;
  next.cautionsB = 0;

  const clinched = isTugOfWarClinched(next);
  if (clinched) {
    next.currentRound = roundNumber;
    next.statusNote = `Match Clinched ${next.roundsWonA}-${next.roundsWonB} · Ready to Finalize`;
  } else {
    next.currentRound = roundNumber + 1;
    next.houseAOnLeftSide = !(next.houseAOnLeftSide ?? true);
    next.statusNote = `Round ${next.currentRound} (Ends Switched) · ${next.roundsWonA}-${next.roundsWonB}`;
  }

  const winnerLabel = options?.houseName || (winnerSide === 'A' ? 'House A' : 'House B');
  const durStr = options?.durationSeconds ? ` (${options.durationSeconds}s)` : '';
  const dqStr = options?.decidedByDq ? ' [Opponent DQ - 3 Cautions]' : '';
  return {
    score: next,
    summary: `Round ${roundNumber} won by ${winnerLabel}${durStr}${dqStr}`,
  };
}

/** Official TWIF Caution rule: 3 cautions in a pull = automatic disqualification & round loss */
export function recordTugOfWarCaution(
  score: TugOfWarScoreData,
  faultSide: Side,
  options?: { faultHouseName?: string; opponentHouseName?: string; durationSeconds?: number }
): { score: TugOfWarScoreData; summary: string; triggeredDq: boolean } {
  const next: TugOfWarScoreData = structuredClone(score);
  if (isTugOfWarClinched(next)) {
    return { score: next, summary: 'Match already clinched', triggeredDq: false };
  }

  const maxCautions = next.config.maxCautionsPerRound ?? 3;
  if (faultSide === 'A') {
    next.cautionsA = (next.cautionsA ?? 0) + 1;
  } else {
    next.cautionsB = (next.cautionsB ?? 0) + 1;
  }

  const count = faultSide === 'A' ? next.cautionsA! : next.cautionsB!;
  const faultName = options?.faultHouseName || (faultSide === 'A' ? 'House A' : 'House B');

  if (count >= maxCautions) {
    const winnerSide: Side = faultSide === 'A' ? 'B' : 'A';
    const res = recordTugOfWarRound(next, winnerSide, {
      durationSeconds: options?.durationSeconds,
      houseName: options?.opponentHouseName,
      note: `${faultName} DQ (${maxCautions} cautions)`,
      decidedByDq: true,
    });
    return { score: res.score, summary: res.summary, triggeredDq: true };
  }

  next.statusNote = `Round ${next.currentRound} · Caution ${count}/${maxCautions} on ${faultName}`;
  return {
    score: next,
    summary: `Round ${next.currentRound}: Caution ${count}/${maxCautions} issued to ${faultName}`,
    triggeredDq: false,
  };
}

/** Official No-Pull / Re-Pull: resets current round cautions without advancing round count */
export function recordTugOfWarRePull(
  score: TugOfWarScoreData,
  reason = 'Mutual foul / Re-pull ordered'
): { score: TugOfWarScoreData; summary: string } {
  const next: TugOfWarScoreData = structuredClone(score);
  if (isTugOfWarClinched(next)) {
    return { score: next, summary: 'Match already clinched' };
  }
  next.cautionsA = 0;
  next.cautionsB = 0;
  next.rePullCount = (next.rePullCount ?? 0) + 1;
  next.statusNote = `Round ${next.currentRound} Re-Pull · Cautions Cleared`;
  return {
    score: next,
    summary: `Round ${next.currentRound} Re-Pull: ${reason}`,
  };
}

export function removeLastTugOfWarRound(score: TugOfWarScoreData): TugOfWarScoreData {
  const next: TugOfWarScoreData = structuredClone(score);
  const removed = next.rounds.pop();
  if (!removed) return next;
  if (removed.winner === 'A') next.roundsWonA = Math.max(0, next.roundsWonA - 1);
  if (removed.winner === 'B') next.roundsWonB = Math.max(0, next.roundsWonB - 1);
  next.currentRound = next.rounds.length + 1;
  next.houseAOnLeftSide = next.rounds.length % 2 === 0;
  next.cautionsA = 0;
  next.cautionsB = 0;
  next.statusNote = `Round ${next.currentRound} · Score ${next.roundsWonA}-${next.roundsWonB}`;
  return next;
}

export function computeTugOfWarSummary(
  score: TugOfWarScoreData,
  houseAName: string,
  houseBName: string
): {
  winnerSide: Side | null;
  resultType: ResultType;
  finalScore: string;
  resultSummary: string;
  currentPeriod: string;
} {
  const finalScore = `${score.roundsWonA} - ${score.roundsWonB} Rounds`;
  const clinched = isTugOfWarClinched(score);
  const currentPeriod = clinched ? 'Final' : `Round ${score.currentRound}`;

  if (score.roundsWonA > score.roundsWonB) {
    return {
      winnerSide: 'A',
      resultType: 'win',
      finalScore,
      resultSummary: `${houseAName} won ${score.roundsWonA}-${score.roundsWonB} rounds`,
      currentPeriod,
    };
  }
  if (score.roundsWonB > score.roundsWonA) {
    return {
      winnerSide: 'B',
      resultType: 'win',
      finalScore,
      resultSummary: `${houseBName} won ${score.roundsWonB}-${score.roundsWonA} rounds`,
      currentPeriod,
    };
  }
  return {
    winnerSide: null,
    resultType: 'tie',
    finalScore,
    resultSummary: `Rounds tied ${score.roundsWonA}-${score.roundsWonB}`,
    currentPeriod,
  };
}
