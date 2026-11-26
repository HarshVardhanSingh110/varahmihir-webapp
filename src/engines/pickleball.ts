import type { PickleballParticipant, PickleballScoreData, Side } from '../types/scoring';
import type { ResultType } from '../types/database';

export interface PickleballMatchConfig {
  category?: 'singles' | 'doubles';
  bestOf?: 1 | 3 | 5;
  pointsToWin?: 11 | 15 | 21;
  winByTwo?: boolean;
  scoringMode?: 'rally' | 'sideout';
  playersA?: PickleballParticipant[];
  playersB?: PickleballParticipant[];
  maxTimeoutsPerGame?: number;
}

export function createInitialPickleballScore(
  config: PickleballMatchConfig = {}
): PickleballScoreData {
  const category = config.category === 'doubles' ? 'doubles' : 'singles';
  const bestOf = config.bestOf === 1 ? 1 : config.bestOf === 5 ? 5 : 3;
  const pointsToWin = config.pointsToWin === 15 ? 15 : config.pointsToWin === 21 ? 21 : 11;
  const scoringMode = config.scoringMode === 'rally' ? 'rally' : 'sideout';
  const maxTimeoutsPerGame = config.maxTimeoutsPerGame ?? 2;

  return {
    sport: 'pickleball',
    config: {
      category,
      bestOf,
      pointsToWin,
      winByTwo: config.winByTwo ?? true,
      scoringMode,
      maxTimeoutsPerGame,
    },
    playersA: config.playersA ?? [],
    playersB: config.playersB ?? [],
    gamesWonA: 0,
    gamesWonB: 0,
    currentGameIndex: 0,
    servingSide: 'A',
    serverNumber: category === 'doubles' ? 2 : 1, // USAPA Rule: Opening serve starts at 0-0-2
    timeoutsA: maxTimeoutsPerGame,
    timeoutsB: maxTimeoutsPerGame,
    games: [{ gameNumber: 1, scoreA: 0, scoreB: 0, winner: null, endsSwitched: false }],
    statusNote: `Game 1 · ${category === 'doubles' ? 'Doubles' : 'Singles'} to ${pointsToWin}`,
  };
}

export function isPickleballClinched(score: PickleballScoreData): Side | null {
  const needed = Math.ceil(score.config.bestOf / 2);
  if (score.gamesWonA >= needed) return 'A';
  if (score.gamesWonB >= needed) return 'B';
  return null;
}

/** Official Pickleball callout (ServerScore - ReceiverScore [- Server#]) + Edge State Alerts */
export function getPickleballEdgeState(score: PickleballScoreData) {
  const clinched = isPickleballClinched(score);
  const game = score.games[score.currentGameIndex];
  const isDoubles = score.config.category === 'doubles';
  const neededGames = Math.ceil(score.config.bestOf / 2);

  if (!game || clinched) {
    return {
      clinched,
      officialCall: 'FINAL',
      serviceCourt: 'RIGHT (Even)' as 'RIGHT (Even)' | 'LEFT (Odd)',
      isDeuce: false,
      gamePointSide: null as Side | null,
      matchPointSide: null as Side | null,
      endSwitchReached: false,
      canPickInitialServer: false,
    };
  }

  const serverScore = score.servingSide === 'A' ? game.scoreA : game.scoreB;
  const receiverScore = score.servingSide === 'A' ? game.scoreB : game.scoreA;
  const officialCall =
    isDoubles && score.config.scoringMode === 'sideout'
      ? `${serverScore} - ${receiverScore} - ${score.serverNumber}`
      : `${serverScore} - ${receiverScore}`;

  const serviceCourt: 'RIGHT (Even)' | 'LEFT (Odd)' =
    serverScore % 2 === 0 ? 'RIGHT (Even)' : 'LEFT (Odd)';

  const target = score.config.pointsToWin;
  const winBy = score.config.winByTwo ? 2 : 1;

  const isDeuce =
    score.config.winByTwo &&
    game.scoreA >= target - 1 &&
    game.scoreB >= target - 1 &&
    game.scoreA === game.scoreB;

  const aCanWinNext = game.scoreA + 1 >= target && game.scoreA + 1 - game.scoreB >= winBy;
  const bCanWinNext = game.scoreB + 1 >= target && game.scoreB + 1 - game.scoreA >= winBy;

  // Official USAPA Side-Out rule: Only the SERVING side can hold Game Point / Match Point!
  let gamePointSide: Side | null = null;
  if (score.config.scoringMode === 'sideout') {
    if (aCanWinNext && score.servingSide === 'A') gamePointSide = 'A';
    else if (bCanWinNext && score.servingSide === 'B') gamePointSide = 'B';
  } else {
    if (aCanWinNext) gamePointSide = 'A';
    else if (bCanWinNext) gamePointSide = 'B';
  }

  const matchPointSide: Side | null =
    gamePointSide === 'A' && score.gamesWonA + 1 >= neededGames
      ? 'A'
      : gamePointSide === 'B' && score.gamesWonB + 1 >= neededGames
        ? 'B'
        : null;

  // Official USAPA End Switch in deciding game (Game 3 in BO3, Game 5 in BO5, or 1-game match):
  // Switch ends once leading side reaches 6 (11-pt), 8 (15-pt), or 11 (21-pt)
  const isDecidingGame = game.gameNumber === score.config.bestOf;
  const switchPoint = target === 11 ? 6 : target === 15 ? 8 : 11;
  const endSwitchReached =
    isDecidingGame &&
    Math.max(game.scoreA, game.scoreB) >= switchPoint &&
    !game.endsSwitched;

  const canPickInitialServer = game.scoreA === 0 && game.scoreB === 0;

  return {
    clinched,
    officialCall,
    serviceCourt,
    isDeuce,
    gamePointSide,
    matchPointSide,
    endSwitchReached,
    canPickInitialServer,
  };
}

export function acknowledgePickleballEndSwitch(score: PickleballScoreData): PickleballScoreData {
  const next: PickleballScoreData = structuredClone(score);
  const g = next.games[next.currentGameIndex];
  if (g) g.endsSwitched = true;
  return next;
}

export function recordPickleballTimeout(
  score: PickleballScoreData,
  side: Side
): { score: PickleballScoreData; summary: string } {
  const next: PickleballScoreData = structuredClone(score);
  const maxTO = next.config.maxTimeoutsPerGame ?? 2;
  const curA = next.timeoutsA ?? maxTO;
  const curB = next.timeoutsB ?? maxTO;
  if ((side === 'A' ? curA : curB) <= 0) {
    return { score: next, summary: 'No timeouts remaining in this game' };
  }
  if (side === 'A') next.timeoutsA = curA - 1;
  else next.timeoutsB = curB - 1;
  return {
    score: next,
    summary: `Game ${next.games[next.currentGameIndex]?.gameNumber ?? 1} Timeout (${side === 'A' ? 'House A' : 'House B'})`,
  };
}

function evaluateGameCompletion(next: PickleballScoreData): string {
  const game = next.games[next.currentGameIndex];
  if (!game || game.winner) return '';

  const target = next.config.pointsToWin;
  const winBy = next.config.winByTwo ? 2 : 1;
  const aWon = game.scoreA >= target && game.scoreA - game.scoreB >= winBy;
  const bWon = game.scoreB >= target && game.scoreB - game.scoreA >= winBy;

  if (aWon || bWon) {
    game.winner = aWon ? 'A' : 'B';
    if (aWon) next.gamesWonA += 1;
    else next.gamesWonB += 1;

    if (isPickleballClinched(next)) {
      next.statusNote = `Match Clinched ${next.gamesWonA}-${next.gamesWonB} · Ready to Finalize`;
      return ` · Game ${game.gameNumber} & Match Won!`;
    } else {
      const nextNum = next.games.length + 1;
      const maxTO = next.config.maxTimeoutsPerGame ?? 2;
      next.games.push({ gameNumber: nextNum, scoreA: 0, scoreB: 0, winner: null, endsSwitched: false });
      next.currentGameIndex = next.games.length - 1;
      next.servingSide = next.servingSide === 'A' ? 'B' : 'A';
      next.serverNumber = next.config.category === 'doubles' ? 2 : 1;
      next.timeoutsA = maxTO;
      next.timeoutsB = maxTO;
      next.statusNote = `Game ${nextNum} · Games ${next.gamesWonA}-${next.gamesWonB}`;
      return ` · Game ${game.gameNumber} Won`;
    }
  }

  next.statusNote = `Game ${game.gameNumber} · ${game.scoreA}-${game.scoreB}`;
  return '';
}

export function scorePickleballPoint(
  score: PickleballScoreData,
  side: Side
): { score: PickleballScoreData; summary: string } {
  const next: PickleballScoreData = structuredClone(score);
  if (isPickleballClinched(next)) {
    return { score: next, summary: 'Match already clinched' };
  }

  const game = next.games[next.currentGameIndex];
  if (!game || game.winner) return { score: next, summary: 'Game already completed' };

  if (side === 'A') game.scoreA += 1;
  else game.scoreB += 1;
  next.servingSide = side;

  const suffix = evaluateGameCompletion(next);
  return {
    score: next,
    summary: `Game ${game.gameNumber}: ${game.scoreA}-${game.scoreB}${suffix}`,
  };
}

export function resolvePickleballRally(
  score: PickleballScoreData,
  rallyWinner: Side
): { score: PickleballScoreData; summary: string } {
  const next: PickleballScoreData = structuredClone(score);
  if (isPickleballClinched(next)) {
    return { score: next, summary: 'Match already clinched' };
  }

  if (next.config.scoringMode === 'rally') {
    return scorePickleballPoint(next, rallyWinner);
  }

  const game = next.games[next.currentGameIndex];
  if (!game || game.winner) return { score: next, summary: 'Game completed' };

  if (rallyWinner === next.servingSide) {
    if (rallyWinner === 'A') game.scoreA += 1;
    else game.scoreB += 1;
    const suffix = evaluateGameCompletion(next);
    return {
      score: next,
      summary: `Point scored (${game.scoreA}-${game.scoreB})${suffix}`,
    };
  }

  // Receiver won rally -> Second server or Side-Out
  if (next.config.category === 'doubles' && next.serverNumber === 1) {
    next.serverNumber = 2;
    return { score: next, summary: 'Second Server (Server 2)' };
  }

  next.servingSide = next.servingSide === 'A' ? 'B' : 'A';
  next.serverNumber = 1;
  return {
    score: next,
    summary: `Side-Out · Serve to ${next.servingSide === 'A' ? 'Side A' : 'Side B'}`,
  };
}

export function adjustPickleballPoint(
  score: PickleballScoreData,
  side: Side,
  delta: number
): PickleballScoreData {
  const next: PickleballScoreData = structuredClone(score);
  const game = next.games[next.currentGameIndex];
  if (!game || game.winner) return next;
  if (side === 'A') game.scoreA = Math.max(0, game.scoreA + delta);
  else game.scoreB = Math.max(0, game.scoreB + delta);
  return next;
}

export function switchPickleballServer(score: PickleballScoreData): PickleballScoreData {
  const next: PickleballScoreData = structuredClone(score);
  const activeGame = next.games[next.currentGameIndex];
  const isGameStart = Boolean(activeGame && activeGame.scoreA === 0 && activeGame.scoreB === 0);

  if (isGameStart) {
    // Switching initial server before point 1 preserves USAPA 0-0-2 in doubles
    next.servingSide = next.servingSide === 'A' ? 'B' : 'A';
    next.serverNumber = next.config.category === 'doubles' ? 2 : 1;
    return next;
  }

  if (next.config.category === 'doubles' && next.serverNumber === 1) {
    next.serverNumber = 2;
  } else {
    next.servingSide = next.servingSide === 'A' ? 'B' : 'A';
    next.serverNumber = 1;
  }
  return next;
}

export function setPickleballParticipants(
  score: PickleballScoreData,
  playersA: PickleballParticipant[],
  playersB: PickleballParticipant[]
): PickleballScoreData {
  const next: PickleballScoreData = structuredClone(score);
  // Deduplicate players on the same side
  const dedupe = (arr: PickleballParticipant[]) => {
    const seen = new Set<string>();
    return arr.filter((p) => {
      const key = p.playerId || p.name;
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };
  next.playersA = dedupe(playersA);
  next.playersB = dedupe(playersB);
  return next;
}

export function computePickleballSummary(
  score: PickleballScoreData,
  houseAName: string,
  houseBName: string
): {
  winnerSide: Side | null;
  resultType: ResultType;
  finalScore: string;
  resultSummary: string;
  currentPeriod: string;
} {
  const gameStr = score.games.map((g) => `${g.scoreA}-${g.scoreB}`).join(', ');
  const catLabel = score.config.category === 'doubles' ? 'Doubles' : 'Singles';
  const finalScore = `${score.gamesWonA}-${score.gamesWonB} (${gameStr})`;
  const currentGame = score.games[score.currentGameIndex];
  const currentPeriod = isPickleballClinched(score)
    ? 'Final'
    : `${catLabel} · Game ${currentGame?.gameNumber ?? 1}`;

  if (score.gamesWonA > score.gamesWonB) {
    return {
      winnerSide: 'A',
      resultType: 'win',
      finalScore,
      resultSummary: `${houseAName} won ${catLabel} ${score.gamesWonA}-${score.gamesWonB}`,
      currentPeriod,
    };
  }
  if (score.gamesWonB > score.gamesWonA) {
    return {
      winnerSide: 'B',
      resultType: 'win',
      finalScore,
      resultSummary: `${houseBName} won ${catLabel} ${score.gamesWonB}-${score.gamesWonA}`,
      currentPeriod,
    };
  }
  return {
    winnerSide: null,
    resultType: 'no_result',
    finalScore,
    resultSummary: `Games tied ${score.gamesWonA}-${score.gamesWonB}`,
    currentPeriod,
  };
}

export function extractPickleballPlayerStats(
  score: PickleballScoreData,
  houseAId: string,
  houseBId: string
): { player_id: string; house_id: string; stats: Record<string, number> }[] {
  const winner = isPickleballClinched(score);
  const totalPtsA = score.games.reduce((s, g) => s + g.scoreA, 0);
  const totalPtsB = score.games.reduce((s, g) => s + g.scoreB, 0);

  const out: { player_id: string; house_id: string; stats: Record<string, number> }[] = [];
  for (const p of score.playersA) {
    if (p.playerId) {
      out.push({
        player_id: p.playerId,
        house_id: houseAId,
        stats: {
          pickleball_wins: winner === 'A' ? 1 : 0,
          games_won: score.gamesWonA,
          points_scored: totalPtsA,
        },
      });
    }
  }
  for (const p of score.playersB) {
    if (p.playerId) {
      out.push({
        player_id: p.playerId,
        house_id: houseBId,
        stats: {
          pickleball_wins: winner === 'B' ? 1 : 0,
          games_won: score.gamesWonB,
          points_scored: totalPtsB,
        },
      });
    }
  }
  return out;
}
