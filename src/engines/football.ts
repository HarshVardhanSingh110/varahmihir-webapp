import type {
  FootballEventItem,
  FootballPeriod,
  FootballScoreData,
  Side,
} from '../types/scoring';
import type { ResultType } from '../types/database';

export interface FootballMatchConfig {
  halfMinutes?: number;
  extraTimeHalfMinutes?: number;
  allowPenalties?: boolean;
  maxSubstitutions?: number;
}

export function createInitialFootballScore(
  config: FootballMatchConfig = {}
): FootballScoreData {
  return {
    sport: 'football',
    config: {
      halfMinutes: config.halfMinutes ?? 30,
      extraTimeHalfMinutes: config.extraTimeHalfMinutes ?? 10,
      allowPenalties: config.allowPenalties ?? true,
      maxSubstitutions: config.maxSubstitutions ?? 5,
    },
    scoreA: 0,
    scoreB: 0,
    period: 'PRE',
    clockSeconds: 0,
    clockRunning: false,
    clockUpdatedAt: null,
    stoppageMinutes: 0,
    events: [],
    penalties: {
      active: false,
      scoreA: 0,
      scoreB: 0,
      kicks: [],
      nextSide: 'A',
    },
    statusNote: 'Pre-Match',
  };
}

export function getFootballMinute(clockSeconds: number): number {
  return Math.max(1, Math.ceil(clockSeconds / 60));
}

export function getSentOffPlayerIds(score: FootballScoreData): Set<string> {
  const sentOff = new Set<string>();
  for (const e of score.events) {
    if (e.type === 'red_card' && e.playerId) {
      sentOff.add(e.playerId);
    }
  }
  return sentOff;
}

export function getSubbedOffPlayerIds(score: FootballScoreData): Set<string> {
  const subbedOff = new Set<string>();
  for (const e of score.events) {
    if (e.type === 'substitution' && e.playerId) {
      subbedOff.add(e.playerId);
    }
  }
  return subbedOff;
}

/** Official FIFA Penalty Shootout clinch math (Best of 5 + Sudden Death) & strict alternation */
export function getPenaltyShootoutState(score: FootballScoreData) {
  const kicksA = score.penalties.kicks.filter((k) => k.side === 'A').length;
  const kicksB = score.penalties.kicks.filter((k) => k.side === 'B').length;
  const scoreA = score.penalties.scoreA;
  const scoreB = score.penalties.scoreB;

  let winnerSide: Side | null = null;
  if (kicksA <= 5 && kicksB <= 5) {
    const remA = 5 - kicksA;
    const remB = 5 - kicksB;
    if (scoreA > scoreB + remB) winnerSide = 'A';
    else if (scoreB > scoreA + remA) winnerSide = 'B';
  } else {
    // Sudden death: after equal kicks (>5), whoever leads wins immediately
    if (kicksA === kicksB && scoreA !== scoreB) {
      winnerSide = scoreA > scoreB ? 'A' : 'B';
    }
  }

  const nextSide: Side =
    score.penalties.nextSide ?? (kicksA <= kicksB ? 'A' : 'B');

  return {
    kicksA,
    kicksB,
    isSuddenDeath: kicksA >= 5 && kicksB >= 5 && !winnerSide,
    winnerSide,
    clinched: winnerSide !== null,
    nextSide,
  };
}

/** Computes strict period transition rules, live play eligibility, red cards & sub counts */
export function getFootballEdgeState(score: FootballScoreData) {
  const isLivePlay = ['1H', '2H', 'ET1', 'ET2'].includes(score.period);
  const isTied = score.scoreA === score.scoreB;
  const sentOffIds = getSentOffPlayerIds(score);
  const subbedOffIds = getSubbedOffPlayerIds(score);
  const redCardsA = score.events.filter((e) => e.type === 'red_card' && e.side === 'A').length;
  const redCardsB = score.events.filter((e) => e.type === 'red_card' && e.side === 'B').length;
  const subsUsedA = score.events.filter((e) => e.type === 'substitution' && e.side === 'A').length;
  const subsUsedB = score.events.filter((e) => e.type === 'substitution' && e.side === 'B').length;
  const maxSubs = score.config.maxSubstitutions ?? 5;
  const penState = getPenaltyShootoutState(score);

  // Valid period buttons to enable based on official match state machine
  const allowedPeriods = new Set<FootballPeriod>([score.period]);
  if (score.period === 'PRE') allowedPeriods.add('1H');
  else if (score.period === '1H') allowedPeriods.add('HT');
  else if (score.period === 'HT') allowedPeriods.add('2H');
  else if (score.period === '2H') {
    allowedPeriods.add('FT');
    if (isTied) {
      allowedPeriods.add('ET1');
      if (score.config.allowPenalties) allowedPeriods.add('PEN');
    }
  } else if (score.period === 'ET1') {
    allowedPeriods.add('ET2');
  } else if (score.period === 'ET2') {
    allowedPeriods.add('FT');
    if (isTied && score.config.allowPenalties) allowedPeriods.add('PEN');
  } else if (score.period === 'PEN') {
    allowedPeriods.add('FT');
  }

  return {
    isLivePlay,
    canRunClock: isLivePlay,
    isTied,
    allowedPeriods,
    sentOffIds,
    subbedOffIds,
    redCardsA,
    redCardsB,
    subsUsedA,
    subsUsedB,
    maxSubs,
    penState,
  };
}

export function recordFootballGoal(
  score: FootballScoreData,
  scoringSide: Side,
  params: {
    playerId?: string;
    playerName: string;
    assistPlayerId?: string;
    assistPlayerName?: string;
    minute?: number;
    isOwnGoal?: boolean;
    isPenalty?: boolean;
  }
): { score: FootballScoreData; summary: string } {
  const next: FootballScoreData = structuredClone(score);

  // Enforce sent-off / subbed-off player restriction
  const sentOff = getSentOffPlayerIds(next);
  const subbedOff = getSubbedOffPlayerIds(next);
  if (params.playerId && (sentOff.has(params.playerId) || subbedOff.has(params.playerId))) {
    return {
      score: next,
      summary: `${params.playerName} is not on the pitch (sent off or substituted)`,
    };
  }

  if (scoringSide === 'A') next.scoreA += 1;
  else next.scoreB += 1;

  const minute = params.minute ?? getFootballMinute(next.clockSeconds);
  const type: FootballEventItem['type'] = params.isOwnGoal
    ? 'own_goal'
    : params.isPenalty
      ? 'penalty_goal'
      : 'goal';

  const assistEligible =
    !params.isOwnGoal &&
    Boolean(params.assistPlayerId || params.assistPlayerName) &&
    !(params.assistPlayerId && params.assistPlayerId === params.playerId) &&
    !(params.assistPlayerId && (sentOff.has(params.assistPlayerId) || subbedOff.has(params.assistPlayerId)));

  next.events.push({
    id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type,
    side: scoringSide,
    minute,
    playerId: params.playerId,
    playerName: params.playerName || 'Unknown Scorer',
    // Own goals never award assists; sent-off/subbed-off/same player cannot assist
    assistPlayerId: assistEligible ? params.assistPlayerId : undefined,
    assistPlayerName: assistEligible ? params.assistPlayerName : undefined,
  });

  if (next.period === 'PRE') next.period = '1H';
  next.statusNote = `${next.period} · ${next.scoreA}-${next.scoreB}`;

  const tag = params.isOwnGoal ? ' (OG)' : params.isPenalty ? ' (P)' : '';
  return {
    score: next,
    summary: `${minute}' GOAL! ${params.playerName || 'Player'}${tag}`,
  };
}

export function recordFootballCard(
  score: FootballScoreData,
  side: Side,
  cardType: 'yellow_card' | 'red_card',
  params: { playerId?: string; playerName: string; minute?: number }
): { score: FootballScoreData; summary: string } {
  const next: FootballScoreData = structuredClone(score);

  // Cannot book an already sent-off player
  if (params.playerId && getSentOffPlayerIds(next).has(params.playerId)) {
    return { score: next, summary: `${params.playerName} was already sent off` };
  }

  const minute = params.minute ?? getFootballMinute(next.clockSeconds);

  next.events.push({
    id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type: cardType,
    side,
    minute,
    playerId: params.playerId,
    playerName: params.playerName || 'Player',
  });

  // Official automatic 2nd yellow -> Red Card
  const yellows = next.events.filter(
    (e) =>
      e.type === 'yellow_card' &&
      e.side === side &&
      ((params.playerId && e.playerId === params.playerId) ||
        (!params.playerId && e.playerName === params.playerName))
  ).length;

  let note = cardType === 'yellow_card' ? 'Yellow Card' : 'Red Card';
  if (cardType === 'yellow_card' && yellows >= 2) {
    next.events.push({
      id: `fb-${Date.now()}-2y-${Math.random().toString(36).slice(2, 6)}`,
      type: 'red_card',
      side,
      minute,
      playerId: params.playerId,
      playerName: params.playerName || 'Player',
      note: 'Second Yellow',
    });
    note = 'Second Yellow → Red Card';
  }

  return {
    score: next,
    summary: `${minute}' ${note}: ${params.playerName}`,
  };
}

export function recordFootballSubstitution(
  score: FootballScoreData,
  side: Side,
  params: {
    playerOutId?: string;
    playerOutName: string;
    playerInId?: string;
    playerInName: string;
    minute?: number;
  }
): { score: FootballScoreData; summary: string } {
  const next: FootballScoreData = structuredClone(score);
  const maxSubs = next.config.maxSubstitutions ?? 5;
  const used = next.events.filter((e) => e.type === 'substitution' && e.side === side).length;

  if (used >= maxSubs) {
    return { score: next, summary: `Substitution limit (${maxSubs}) reached` };
  }
  if (params.playerOutId && params.playerOutId === params.playerInId) {
    return { score: next, summary: 'Cannot substitute a player for themselves' };
  }
  const sentOff = getSentOffPlayerIds(next);
  const subbedOff = getSubbedOffPlayerIds(next);
  if (params.playerOutId && (sentOff.has(params.playerOutId) || subbedOff.has(params.playerOutId))) {
    return { score: next, summary: `${params.playerOutName} cannot be substituted off` };
  }
  if (params.playerInId && (sentOff.has(params.playerInId) || subbedOff.has(params.playerInId))) {
    return { score: next, summary: `${params.playerInName} is not eligible to enter` };
  }

  const minute = params.minute ?? getFootballMinute(next.clockSeconds);

  next.events.push({
    id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type: 'substitution',
    side,
    minute,
    playerId: params.playerOutId,
    playerName: params.playerOutName,
    playerInId: params.playerInId,
    playerInName: params.playerInName,
  });

  return {
    score: next,
    summary: `${minute}' SUB: ${params.playerInName} ON for ${params.playerOutName}`,
  };
}

export function setFootballPeriod(
  score: FootballScoreData,
  period: FootballPeriod
): { score: FootballScoreData; summary: string } {
  const next: FootballScoreData = structuredClone(score);
  next.period = period;
  const halfSec = next.config.halfMinutes * 60;
  const etHalfSec = next.config.extraTimeHalfMinutes * 60;

  if (period === '1H') {
    next.clockSeconds = Math.min(next.clockSeconds, halfSec);
    next.clockRunning = true;
    next.clockUpdatedAt = new Date().toISOString();
    next.statusNote = '1st Half Underway';
  } else if (period === 'HT') {
    next.clockRunning = false;
    next.clockUpdatedAt = null;
    next.clockSeconds = halfSec;
    next.stoppageMinutes = 0;
    next.statusNote = 'Half Time';
  } else if (period === '2H') {
    next.clockSeconds = Math.max(next.clockSeconds, halfSec);
    next.clockRunning = true;
    next.clockUpdatedAt = new Date().toISOString();
    next.statusNote = '2nd Half Underway';
  } else if (period === 'ET1') {
    next.clockSeconds = Math.max(next.clockSeconds, halfSec * 2);
    next.clockRunning = true;
    next.clockUpdatedAt = new Date().toISOString();
    next.statusNote = 'Extra Time · 1st Half';
  } else if (period === 'ET2') {
    next.clockSeconds = Math.max(next.clockSeconds, halfSec * 2 + etHalfSec);
    next.clockRunning = true;
    next.clockUpdatedAt = new Date().toISOString();
    next.statusNote = 'Extra Time · 2nd Half';
  } else if (period === 'PEN') {
    next.clockRunning = false;
    next.clockUpdatedAt = null;
    next.penalties.active = true;
    if (!next.penalties.nextSide) next.penalties.nextSide = 'A';
    next.statusNote = 'Penalty Shootout';
  } else if (period === 'FT') {
    next.clockRunning = false;
    next.clockUpdatedAt = null;
    next.statusNote = 'Full Time';
  }

  return { score: next, summary: `Match period set to ${period}` };
}

export function setFootballClock(
  score: FootballScoreData,
  params: { clockSeconds?: number; clockRunning?: boolean; stoppageMinutes?: number }
): FootballScoreData {
  const next: FootballScoreData = structuredClone(score);
  if (params.clockSeconds !== undefined) {
    next.clockSeconds = Math.max(0, Math.floor(params.clockSeconds));
  }
  if (params.clockRunning !== undefined) {
    const canRun = ['1H', '2H', 'ET1', 'ET2'].includes(next.period);
    next.clockRunning = canRun ? params.clockRunning : false;
    next.clockUpdatedAt = next.clockRunning ? new Date().toISOString() : null;
  }
  if (params.stoppageMinutes !== undefined) {
    next.stoppageMinutes = Math.max(0, params.stoppageMinutes);
  }
  return next;
}

export function recordPenaltyKick(
  score: FootballScoreData,
  side: Side,
  playerName: string,
  scored: boolean
): { score: FootballScoreData; summary: string } {
  const next: FootballScoreData = structuredClone(score);
  const penState = getPenaltyShootoutState(next);

  if (penState.clinched) {
    return { score: next, summary: 'Penalty shootout already clinched' };
  }
  if (next.penalties.kicks.length > 0 && side !== penState.nextSide) {
    return {
      score: next,
      summary: `Waiting for ${penState.nextSide === 'A' ? 'House A' : 'House B'}'s penalty kick`,
    };
  }

  next.penalties.active = true;
  next.period = 'PEN';
  const kickNumber = next.penalties.kicks.filter((k) => k.side === side).length + 1;
  next.penalties.kicks.push({
    kickNumber,
    side,
    playerName: playerName || `Kicker #${kickNumber}`,
    scored,
  });
  if (scored) {
    if (side === 'A') next.penalties.scoreA += 1;
    else next.penalties.scoreB += 1;
  }
  next.penalties.nextSide = side === 'A' ? 'B' : 'A';

  const afterState = getPenaltyShootoutState(next);
  next.statusNote = afterState.clinched
    ? `Shootout Clinched (${next.penalties.scoreA}-${next.penalties.scoreB})`
    : `Penalties ${next.penalties.scoreA}-${next.penalties.scoreB}${afterState.isSuddenDeath ? ' · Sudden Death' : ''}`;

  return {
    score: next,
    summary: `PEN ${scored ? 'SCORED' : 'MISSED'} by ${playerName || `Kicker #${kickNumber}`}`,
  };
}

export function adjustFootballScore(
  score: FootballScoreData,
  side: Side,
  delta: number
): FootballScoreData {
  const next: FootballScoreData = structuredClone(score);
  if (side === 'A') next.scoreA = Math.max(0, next.scoreA + delta);
  else next.scoreB = Math.max(0, next.scoreB + delta);
  return next;
}

export function computeFootballSummary(
  score: FootballScoreData,
  houseAName: string,
  houseBName: string
): {
  winnerSide: Side | null;
  resultType: ResultType;
  finalScore: string;
  resultSummary: string;
  currentPeriod: string;
} {
  const penStr = score.penalties.active
    ? ` (Pen ${score.penalties.scoreA}-${score.penalties.scoreB})`
    : '';
  const finalScore = `${score.scoreA} - ${score.scoreB}${penStr}`;
  const minute = Math.floor(score.clockSeconds / 60);
  const currentPeriod =
    score.period === '1H' || score.period === '2H' || score.period === 'ET1' || score.period === 'ET2'
      ? `${score.period} · ${minute}'${score.stoppageMinutes > 0 ? `+${score.stoppageMinutes}` : ''}`
      : score.period;

  if (score.scoreA > score.scoreB) {
    return {
      winnerSide: 'A',
      resultType: 'win',
      finalScore,
      resultSummary: `${houseAName} won ${score.scoreA}-${score.scoreB}`,
      currentPeriod,
    };
  }
  if (score.scoreB > score.scoreA) {
    return {
      winnerSide: 'B',
      resultType: 'win',
      finalScore,
      resultSummary: `${houseBName} won ${score.scoreB}-${score.scoreA}`,
      currentPeriod,
    };
  }
  if (score.penalties.active && score.penalties.scoreA !== score.penalties.scoreB) {
    const winSide: Side = score.penalties.scoreA > score.penalties.scoreB ? 'A' : 'B';
    const winnerName = winSide === 'A' ? houseAName : houseBName;
    return {
      winnerSide: winSide,
      resultType: 'win',
      finalScore,
      resultSummary: `${winnerName} won on penalties (${score.penalties.scoreA}-${score.penalties.scoreB})`,
      currentPeriod,
    };
  }
  return {
    winnerSide: null,
    resultType: 'draw',
    finalScore,
    resultSummary: `Match Drawn ${score.scoreA}-${score.scoreB}`,
    currentPeriod,
  };
}

export function extractFootballPlayerStats(
  score: FootballScoreData,
  houseAId: string,
  houseBId: string
): { player_id: string; house_id: string; stats: Record<string, number> }[] {
  const map = new Map<string, { house_id: string; stats: Record<string, number> }>();
  const ensure = (pid: string, side: Side) => {
    let cur = map.get(pid);
    if (!cur) {
      cur = { house_id: side === 'A' ? houseAId : houseBId, stats: {} };
      map.set(pid, cur);
    }
    return cur;
  };

  for (const e of score.events) {
    if ((e.type === 'goal' || e.type === 'penalty_goal') && e.playerId) {
      const cur = ensure(e.playerId, e.side);
      cur.stats.goals = (cur.stats.goals ?? 0) + 1;
    }
    if (e.assistPlayerId) {
      const cur = ensure(e.assistPlayerId, e.side);
      cur.stats.assists = (cur.stats.assists ?? 0) + 1;
    }
    if (e.type === 'yellow_card' && e.playerId) {
      const cur = ensure(e.playerId, e.side);
      cur.stats.yellow_cards = (cur.stats.yellow_cards ?? 0) + 1;
    }
    if (e.type === 'red_card' && e.playerId) {
      const cur = ensure(e.playerId, e.side);
      cur.stats.red_cards = (cur.stats.red_cards ?? 0) + 1;
    }
  }

  return Array.from(map.entries()).map(([player_id, v]) => ({
    player_id,
    house_id: v.house_id,
    stats: v.stats,
  }));
}
