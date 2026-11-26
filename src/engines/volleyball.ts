import type { Side, VolleyballScoreData } from '../types/scoring';
import type { ResultType } from '../types/database';

export interface VolleyballMatchConfig {
  bestOf?: 3 | 5;
  pointsToWinSet?: number;
  decidingSetPoints?: number;
  winByTwo?: boolean;
  initialServer?: Side;
  maxTimeoutsPerSet?: number;
}

export function createInitialVolleyballScore(
  config: VolleyballMatchConfig = {}
): VolleyballScoreData {
  const bestOf = config.bestOf === 5 ? 5 : 3;
  const pointsToWinSet = config.pointsToWinSet ?? 25;
  const decidingSetPoints = config.decidingSetPoints ?? 15;
  const maxTimeoutsPerSet = config.maxTimeoutsPerSet ?? 2;
  const initialServer: Side = config.initialServer ?? 'A';

  return {
    sport: 'volleyball',
    config: {
      bestOf,
      pointsToWinSet,
      decidingSetPoints,
      winByTwo: config.winByTwo ?? true,
      maxTimeoutsPerSet,
    },
    setsWonA: 0,
    setsWonB: 0,
    currentSetIndex: 0,
    servingSide: initialServer,
    timeoutsA: maxTimeoutsPerSet,
    timeoutsB: maxTimeoutsPerSet,
    sets: [
      {
        setNumber: 1,
        scoreA: 0,
        scoreB: 0,
        winner: null,
        targetPoints: pointsToWinSet,
        firstServer: initialServer,
        courtSwitched: false,
      },
    ],
    playerStats: {},
    statusNote: `Set 1 · Best of ${bestOf}`,
  };
}

export function isVolleyballMatchClinched(score: VolleyballScoreData): Side | null {
  const needed = Math.ceil(score.config.bestOf / 2);
  if (score.setsWonA >= needed) return 'A';
  if (score.setsWonB >= needed) return 'B';
  return null;
}

/** Detects Set Point, Match Point, Deuce, Deciding-Set 8-pt Court Switch & Server Lock */
export function getVolleyballEdgeState(score: VolleyballScoreData) {
  const clinched = isVolleyballMatchClinched(score);
  const currentSet = score.sets[score.currentSetIndex];
  const neededSets = Math.ceil(score.config.bestOf / 2);

  if (!currentSet || clinched) {
    return {
      clinched,
      isDeuce: false,
      setPointSide: null as Side | null,
      matchPointSide: null as Side | null,
      isDecidingSet: false,
      courtSwitchReached: false,
      canSetInitialServer: false,
    };
  }

  const target = currentSet.targetPoints;
  const winBy = score.config.winByTwo ? 2 : 1;
  const isDecidingSet = currentSet.setNumber === score.config.bestOf;

  const isDeuce =
    score.config.winByTwo &&
    currentSet.scoreA >= target - 1 &&
    currentSet.scoreB >= target - 1 &&
    currentSet.scoreA === currentSet.scoreB;

  const aOneAway =
    currentSet.scoreA + 1 >= target && currentSet.scoreA + 1 - currentSet.scoreB >= winBy;
  const bOneAway =
    currentSet.scoreB + 1 >= target && currentSet.scoreB + 1 - currentSet.scoreA >= winBy;

  const setPointSide: Side | null = aOneAway ? 'A' : bOneAway ? 'B' : null;
  const matchPointSide: Side | null =
    setPointSide === 'A' && score.setsWonA + 1 >= neededSets
      ? 'A'
      : setPointSide === 'B' && score.setsWonB + 1 >= neededSets
        ? 'B'
        : null;

  // FIVB Rule: In deciding set (15-pt), teams switch courts once leading team reaches 8
  const courtSwitchThreshold = Math.ceil(target / 2); // 8 for 15-pt set
  const courtSwitchReached =
    isDecidingSet &&
    Math.max(currentSet.scoreA, currentSet.scoreB) >= courtSwitchThreshold &&
    !currentSet.courtSwitched;

  const canSetInitialServer = currentSet.scoreA === 0 && currentSet.scoreB === 0;

  return {
    clinched,
    isDeuce,
    setPointSide,
    matchPointSide,
    isDecidingSet,
    courtSwitchReached,
    canSetInitialServer,
  };
}

export function acknowledgeVolleyballCourtSwitch(score: VolleyballScoreData): VolleyballScoreData {
  const next: VolleyballScoreData = structuredClone(score);
  const s = next.sets[next.currentSetIndex];
  if (s) s.courtSwitched = true;
  return next;
}

export function recordVolleyballTimeout(
  score: VolleyballScoreData,
  side: Side
): { score: VolleyballScoreData; summary: string } {
  const next: VolleyballScoreData = structuredClone(score);
  const maxTO = next.config.maxTimeoutsPerSet ?? 2;
  const curA = next.timeoutsA ?? maxTO;
  const curB = next.timeoutsB ?? maxTO;
  if ((side === 'A' ? curA : curB) <= 0) {
    return { score: next, summary: 'No timeouts remaining in this set' };
  }
  if (side === 'A') next.timeoutsA = curA - 1;
  else next.timeoutsB = curB - 1;
  return {
    score: next,
    summary: `Set ${next.sets[next.currentSetIndex]?.setNumber ?? 1} Timeout (${side === 'A' ? 'House A' : 'House B'})`,
  };
}

export function scoreVolleyballPoint(
  score: VolleyballScoreData,
  side: Side,
  options?: {
    player?: { id: string; name: string };
    pointType?: 'kill' | 'ace' | 'block' | 'point';
  }
): { score: VolleyballScoreData; summary: string } {
  const next: VolleyballScoreData = structuredClone(score);
  if (isVolleyballMatchClinched(next)) {
    return { score: next, summary: 'Match already clinched' };
  }

  const currentSet = next.sets[next.currentSetIndex];
  if (!currentSet || currentSet.winner) {
    return { score: next, summary: 'Current set completed' };
  }

  if (side === 'A') currentSet.scoreA += 1;
  else currentSet.scoreB += 1;

  // Serving side becomes rally winner in rally-point volleyball
  next.servingSide = side;

  if (options?.player?.id) {
    const pid = options.player.id;
    if (!next.playerStats[pid]) {
      next.playerStats[pid] = {
        playerId: pid,
        playerName: options.player.name,
        side,
        points: 0,
        aces: 0,
        blocks: 0,
        kills: 0,
      };
    }
    next.playerStats[pid].points += 1;
    if (options.pointType === 'ace') next.playerStats[pid].aces += 1;
    if (options.pointType === 'block') next.playerStats[pid].blocks += 1;
    if (options.pointType === 'kill') next.playerStats[pid].kills += 1;
  }

  const target = currentSet.targetPoints;
  const winBy = next.config.winByTwo ? 2 : 1;
  const aWonSet = currentSet.scoreA >= target && currentSet.scoreA - currentSet.scoreB >= winBy;
  const bWonSet = currentSet.scoreB >= target && currentSet.scoreB - currentSet.scoreA >= winBy;

  let summary = `Set ${currentSet.setNumber}: ${currentSet.scoreA}-${currentSet.scoreB}`;
  if (options?.player?.name) {
    summary += ` (${options.player.name}${options.pointType && options.pointType !== 'point' ? ` ${options.pointType}` : ''})`;
  }

  if (aWonSet || bWonSet) {
    currentSet.winner = aWonSet ? 'A' : 'B';
    if (aWonSet) next.setsWonA += 1;
    else next.setsWonB += 1;

    const clinched = isVolleyballMatchClinched(next);
    if (clinched) {
      next.statusNote = `Match Clinched (${next.setsWonA}-${next.setsWonB} sets) · Ready to Finalize`;
      summary += ` · Match Won!`;
    } else {
      const nextSetNum = next.sets.length + 1;
      const isDeciding = nextSetNum === next.config.bestOf;
      // Alternate opening server for the new set
      const prevFirst = currentSet.firstServer ?? 'A';
      const nextFirst: Side = prevFirst === 'A' ? 'B' : 'A';
      const maxTO = next.config.maxTimeoutsPerSet ?? 2;

      next.sets.push({
        setNumber: nextSetNum,
        scoreA: 0,
        scoreB: 0,
        winner: null,
        targetPoints: isDeciding ? next.config.decidingSetPoints : next.config.pointsToWinSet,
        firstServer: nextFirst,
        courtSwitched: false,
      });
      next.currentSetIndex = next.sets.length - 1;
      next.servingSide = nextFirst;
      next.timeoutsA = maxTO;
      next.timeoutsB = maxTO;
      next.statusNote = `Set ${nextSetNum} · Sets ${next.setsWonA}-${next.setsWonB}`;
      summary += ` · Set ${currentSet.setNumber} Won`;
    }
  } else {
    next.statusNote = `Set ${currentSet.setNumber} · ${currentSet.scoreA}-${currentSet.scoreB}`;
  }

  return { score: next, summary };
}

export function adjustVolleyballSetPoint(
  score: VolleyballScoreData,
  side: Side,
  delta: number
): VolleyballScoreData {
  const next: VolleyballScoreData = structuredClone(score);
  const currentSet = next.sets[next.currentSetIndex];
  if (!currentSet || currentSet.winner) return next;
  if (side === 'A') currentSet.scoreA = Math.max(0, currentSet.scoreA + delta);
  else currentSet.scoreB = Math.max(0, currentSet.scoreB + delta);
  return next;
}

export function toggleVolleyballServer(score: VolleyballScoreData): VolleyballScoreData {
  const next: VolleyballScoreData = structuredClone(score);
  next.servingSide = next.servingSide === 'A' ? 'B' : 'A';
  const cur = next.sets[next.currentSetIndex];
  if (cur && cur.scoreA === 0 && cur.scoreB === 0) {
    cur.firstServer = next.servingSide;
  }
  return next;
}

export function computeVolleyballSummary(
  score: VolleyballScoreData,
  houseAName: string,
  houseBName: string
): {
  winnerSide: Side | null;
  resultType: ResultType;
  finalScore: string;
  resultSummary: string;
  currentPeriod: string;
} {
  const setScoresStr = score.sets.map((s) => `${s.scoreA}-${s.scoreB}`).join(', ');
  const finalScore = `${score.setsWonA}-${score.setsWonB} (${setScoresStr})`;
  const currentSet = score.sets[score.currentSetIndex];
  const currentPeriod = isVolleyballMatchClinched(score)
    ? 'Final'
    : `Set ${currentSet?.setNumber ?? 1}`;

  if (score.setsWonA > score.setsWonB) {
    return {
      winnerSide: 'A',
      resultType: 'win',
      finalScore,
      resultSummary: `${houseAName} won ${score.setsWonA}-${score.setsWonB} sets`,
      currentPeriod,
    };
  }
  if (score.setsWonB > score.setsWonA) {
    return {
      winnerSide: 'B',
      resultType: 'win',
      finalScore,
      resultSummary: `${houseBName} won ${score.setsWonB}-${score.setsWonA} sets`,
      currentPeriod,
    };
  }
  return {
    winnerSide: null,
    resultType: 'no_result',
    finalScore,
    resultSummary: `Sets tied ${score.setsWonA}-${score.setsWonB}`,
    currentPeriod,
  };
}

export function extractVolleyballPlayerStats(
  score: VolleyballScoreData,
  houseAId: string,
  houseBId: string
): { player_id: string; house_id: string; stats: Record<string, number> }[] {
  return Object.values(score.playerStats).map((p) => ({
    player_id: p.playerId,
    house_id: p.side === 'A' ? houseAId : houseBId,
    stats: {
      points: p.points,
      kills: p.kills,
      aces: p.aces,
      blocks: p.blocks,
    },
  }));
}
