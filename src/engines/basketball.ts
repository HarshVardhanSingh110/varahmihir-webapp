import type { BasketballScoreData, Side } from '../types/scoring';
import type { ResultType } from '../types/database';

export interface BasketballMatchConfig {
  quarters?: number;
  quarterMinutes?: number;
  overtimeMinutes?: number;
  shotClockSeconds?: number;
  enableShotClock?: boolean;
  foulBonusThreshold?: number;
  maxPersonalFouls?: number;
}

export function getBasketballPeriodLabel(period: number, regularQuarters = 4): string {
  if (period <= regularQuarters) return `Q${period}`;
  return `OT${period - regularQuarters}`;
}

export function createInitialBasketballScore(
  config: BasketballMatchConfig = {}
): BasketballScoreData {
  const quarters = config.quarters ?? 4;
  const quarterDurationSeconds = (config.quarterMinutes ?? 10) * 60;
  const overtimeDurationSeconds = (config.overtimeMinutes ?? 5) * 60;
  const shotClockSeconds = config.shotClockSeconds ?? 24;

  const periodScores = Array.from({ length: quarters }, (_, i) => ({
    periodLabel: `Q${i + 1}`,
    scoreA: 0,
    scoreB: 0,
  }));

  return {
    sport: 'basketball',
    config: {
      quarters,
      quarterDurationSeconds,
      overtimeDurationSeconds,
      shotClockSeconds,
      enableShotClock: config.enableShotClock ?? true,
      foulBonusThreshold: config.foulBonusThreshold ?? 5,
      maxPersonalFouls: config.maxPersonalFouls ?? 5,
    },
    scoreA: 0,
    scoreB: 0,
    currentPeriod: 1,
    clockSeconds: quarterDurationSeconds,
    clockRunning: false,
    clockUpdatedAt: null,
    shotClockSeconds,
    shotClockOff: false,
    periodScores,
    teamFoulsA: 0,
    teamFoulsB: 0,
    timeoutsA: 2,
    timeoutsB: 2,
    playerStats: {},
    statusNote: 'Q1 Ready',
  };
}

export function isBasketballPlayerFouledOut(
  score: BasketballScoreData,
  playerId: string
): boolean {
  const limit = score.config.maxPersonalFouls ?? 5;
  return (score.playerStats[playerId]?.fouls ?? 0) >= limit;
}

export function getBasketballEdgeState(score: BasketballScoreData, liveClockSec = score.clockSeconds) {
  const isFinalPeriodOrOT = score.currentPeriod >= score.config.quarters;
  const periodEnded = liveClockSec <= 0;
  const isTied = score.scoreA === score.scoreB;
  const needsOvertime = isFinalPeriodOrOT && periodEnded && isTied;
  const readyToFinalize = isFinalPeriodOrOT && periodEnded && !isTied;
  const bonusA = score.teamFoulsB >= score.config.foulBonusThreshold;
  const bonusB = score.teamFoulsA >= score.config.foulBonusThreshold;
  const shotClockDisabled =
    !score.config.enableShotClock ||
    Boolean(score.shotClockOff) ||
    (liveClockSec < score.config.shotClockSeconds && score.shotClockSeconds >= liveClockSec);

  return {
    periodEnded,
    isFinalPeriodOrOT,
    isTied,
    needsOvertime,
    readyToFinalize,
    bonusA,
    bonusB,
    shotClockDisabled,
    maxPersonalFouls: score.config.maxPersonalFouls ?? 5,
  };
}

export function scoreBasketballPoints(
  score: BasketballScoreData,
  side: Side,
  points: 1 | 2 | 3,
  player?: { id: string; name: string }
): { score: BasketballScoreData; summary: string } {
  const next: BasketballScoreData = structuredClone(score);

  // Enforce foul-out rule: a fouled-out player cannot score
  if (player?.id && isBasketballPlayerFouledOut(next, player.id)) {
    return {
      score: next,
      summary: `${player.name} is fouled out (${next.config.maxPersonalFouls ?? 5} PF) and cannot score`,
    };
  }

  const idx = next.currentPeriod - 1;
  while (next.periodScores.length <= idx) {
    next.periodScores.push({
      periodLabel: getBasketballPeriodLabel(next.periodScores.length + 1, next.config.quarters),
      scoreA: 0,
      scoreB: 0,
    });
  }

  if (side === 'A') {
    next.scoreA += points;
    next.periodScores[idx].scoreA += points;
  } else {
    next.scoreB += points;
    next.periodScores[idx].scoreB += points;
  }

  // Official shot clock rule: resets to 24s on made basket, or turns OFF if game clock < 24s
  if (next.config.enableShotClock) {
    if (next.clockSeconds < next.config.shotClockSeconds) {
      next.shotClockOff = true;
      next.shotClockSeconds = next.clockSeconds;
    } else {
      next.shotClockOff = false;
      next.shotClockSeconds = next.config.shotClockSeconds;
    }
  }

  if (player?.id) {
    if (!next.playerStats[player.id]) {
      next.playerStats[player.id] = {
        playerId: player.id,
        playerName: player.name,
        side,
        points: 0,
        fouls: 0,
        onePointers: 0,
        twoPointers: 0,
        threePointers: 0,
      };
    }
    const p = next.playerStats[player.id];
    p.points += points;
    if (points === 1) p.onePointers += 1;
    if (points === 2) p.twoPointers += 1;
    if (points === 3) p.threePointers += 1;
  }

  const label =
    points === 1 ? 'Free Throw (+1)' : points === 2 ? 'Field Goal (+2)' : '3-Pointer (+3)';
  const pLabel = getBasketballPeriodLabel(next.currentPeriod, next.config.quarters);
  next.statusNote = `${pLabel} · ${next.scoreA} - ${next.scoreB}`;
  return {
    score: next,
    summary: `${pLabel} · ${player?.name ? `${player.name} ` : ''}${label}`,
  };
}

export function adjustBasketballScore(
  score: BasketballScoreData,
  side: Side,
  delta: number
): BasketballScoreData {
  const next: BasketballScoreData = structuredClone(score);
  const idx = Math.max(0, Math.min(next.currentPeriod - 1, next.periodScores.length - 1));
  if (side === 'A') {
    const applied = Math.max(-next.scoreA, delta);
    next.scoreA += applied;
    next.periodScores[idx].scoreA = Math.max(0, next.periodScores[idx].scoreA + applied);
  } else {
    const applied = Math.max(-next.scoreB, delta);
    next.scoreB += applied;
    next.periodScores[idx].scoreB = Math.max(0, next.periodScores[idx].scoreB + applied);
  }
  return next;
}

export function recordBasketballFoul(
  score: BasketballScoreData,
  side: Side,
  player?: { id: string; name: string }
): { score: BasketballScoreData; summary: string } {
  const next: BasketballScoreData = structuredClone(score);
  const maxFouls = next.config.maxPersonalFouls ?? 5;

  if (player?.id && isBasketballPlayerFouledOut(next, player.id)) {
    return { score: next, summary: `${player.name} is already fouled out` };
  }

  if (side === 'A') next.teamFoulsA += 1;
  else next.teamFoulsB += 1;

  let fouledOutTag = '';
  if (player?.id) {
    if (!next.playerStats[player.id]) {
      next.playerStats[player.id] = {
        playerId: player.id,
        playerName: player.name,
        side,
        points: 0,
        fouls: 0,
        onePointers: 0,
        twoPointers: 0,
        threePointers: 0,
      };
    }
    next.playerStats[player.id].fouls += 1;
    if (next.playerStats[player.id].fouls >= maxFouls) {
      fouledOutTag = ` (FOULED OUT - ${maxFouls} PF)`;
    }
  }

  const pLabel = getBasketballPeriodLabel(next.currentPeriod, next.config.quarters);
  const teamFouls = side === 'A' ? next.teamFoulsA : next.teamFoulsB;
  const bonusTag = teamFouls === next.config.foulBonusThreshold ? ' · BONUS REACHED' : '';
  return {
    score: next,
    summary: `${pLabel} · Foul on ${player?.name || (side === 'A' ? 'House A' : 'House B')}${fouledOutTag}${bonusTag}`,
  };
}

export function recordBasketballTimeout(
  score: BasketballScoreData,
  side: Side
): { score: BasketballScoreData; summary: string } {
  const next: BasketballScoreData = structuredClone(score);
  const available = side === 'A' ? next.timeoutsA : next.timeoutsB;
  if (available <= 0) {
    return { score: next, summary: 'No timeouts remaining' };
  }
  next.clockRunning = false;
  next.clockUpdatedAt = null;
  if (side === 'A') next.timeoutsA = Math.max(0, next.timeoutsA - 1);
  else next.timeoutsB = Math.max(0, next.timeoutsB - 1);
  return { score: next, summary: `Timeout called (${side === 'A' ? 'House A' : 'House B'})` };
}

export function advanceBasketballPeriod(score: BasketballScoreData): {
  score: BasketballScoreData;
  summary: string;
} {
  const next: BasketballScoreData = structuredClone(score);
  next.currentPeriod += 1;
  const isOT = next.currentPeriod > next.config.quarters;
  const label = getBasketballPeriodLabel(next.currentPeriod, next.config.quarters);

  if (next.periodScores.length < next.currentPeriod) {
    next.periodScores.push({ periodLabel: label, scoreA: 0, scoreB: 0 });
  }
  next.clockSeconds = isOT
    ? next.config.overtimeDurationSeconds
    : next.config.quarterDurationSeconds;
  next.clockRunning = false;
  next.clockUpdatedAt = null;
  next.shotClockSeconds = next.config.shotClockSeconds;
  next.shotClockOff = false;
  next.teamFoulsA = 0;
  next.teamFoulsB = 0;

  // Official FIBA/College timeout allowance: 2 in 1st half, 3 in 2nd half (Q3 start), 1 per OT
  if (next.currentPeriod === 3) {
    next.timeoutsA = 3;
    next.timeoutsB = 3;
  } else if (isOT) {
    next.timeoutsA = 1;
    next.timeoutsB = 1;
  }

  next.statusNote = `${label} Ready`;
  return { score: next, summary: `Advanced to ${label}` };
}

export function setBasketballClock(
  score: BasketballScoreData,
  params: {
    clockSeconds?: number;
    clockRunning?: boolean;
    shotClockSeconds?: number;
    enableShotClock?: boolean;
  }
): BasketballScoreData {
  const next: BasketballScoreData = structuredClone(score);
  if (params.clockSeconds !== undefined) {
    next.clockSeconds = Math.max(0, Math.floor(params.clockSeconds));
  }
  if (params.clockRunning !== undefined) {
    // Cannot start clock at 00:00
    next.clockRunning = next.clockSeconds > 0 ? params.clockRunning : false;
    next.clockUpdatedAt = next.clockRunning ? new Date().toISOString() : null;
  }
  if (params.shotClockSeconds !== undefined) {
    const requested = Math.max(0, Math.min(next.config.shotClockSeconds, Math.floor(params.shotClockSeconds)));
    // Official rule: shot clock turns off if reset exceeds remaining game clock
    if (next.clockSeconds < requested && requested > 0) {
      next.shotClockOff = true;
      next.shotClockSeconds = next.clockSeconds;
    } else {
      next.shotClockOff = false;
      next.shotClockSeconds = requested;
    }
  }
  if (params.enableShotClock !== undefined) {
    next.config.enableShotClock = params.enableShotClock;
  }
  return next;
}

export function computeBasketballSummary(
  score: BasketballScoreData,
  houseAName: string,
  houseBName: string
): {
  winnerSide: Side | null;
  resultType: ResultType;
  finalScore: string;
  resultSummary: string;
  currentPeriod: string;
} {
  const pLabel = getBasketballPeriodLabel(score.currentPeriod, score.config.quarters);
  const finalScore = `${score.scoreA} - ${score.scoreB}`;

  if (score.scoreA > score.scoreB) {
    return {
      winnerSide: 'A',
      resultType: 'win',
      finalScore,
      resultSummary: `${houseAName} won ${score.scoreA}-${score.scoreB}`,
      currentPeriod: pLabel,
    };
  }
  if (score.scoreB > score.scoreA) {
    return {
      winnerSide: 'B',
      resultType: 'win',
      finalScore,
      resultSummary: `${houseBName} won ${score.scoreB}-${score.scoreA}`,
      currentPeriod: pLabel,
    };
  }
  return {
    winnerSide: null,
    resultType: 'tie',
    finalScore,
    resultSummary: `Tied ${score.scoreA}-${score.scoreB}`,
    currentPeriod: pLabel,
  };
}

export function extractBasketballPlayerStats(
  score: BasketballScoreData,
  houseAId: string,
  houseBId: string
): { player_id: string; house_id: string; stats: Record<string, number> }[] {
  return Object.values(score.playerStats).map((p) => ({
    player_id: p.playerId,
    house_id: p.side === 'A' ? houseAId : houseBId,
    stats: {
      points: p.points,
      fouls: p.fouls,
      free_throws: p.onePointers,
      field_goals: p.twoPointers,
      three_pointers: p.threePointers,
    },
  }));
}
