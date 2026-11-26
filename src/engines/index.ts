import type { ResultType, SportSlug } from '../types/database';
import type { Side, SportScoreData } from '../types/scoring';
import {
  computeCricketSummary,
  createInitialCricketScore,
  extractCricketPlayerStats,
  formatOvers,
} from './cricket';
import {
  computeBasketballSummary,
  createInitialBasketballScore,
  extractBasketballPlayerStats,
  getBasketballPeriodLabel,
} from './basketball';
import {
  computeVolleyballSummary,
  createInitialVolleyballScore,
  extractVolleyballPlayerStats,
} from './volleyball';
import { computeTugOfWarSummary, createInitialTugOfWarScore } from './tugOfWar';
import {
  computePickleballSummary,
  createInitialPickleballScore,
  extractPickleballPlayerStats,
} from './pickleball';
import {
  computeFootballSummary,
  createInitialFootballScore,
  extractFootballPlayerStats,
} from './football';

export function createInitialScoreForSport(
  slug: SportSlug,
  matchConfig: Record<string, unknown> = {}
): SportScoreData {
  switch (slug) {
    case 'cricket':
      return createInitialCricketScore({
        totalOvers: Number(matchConfig.totalOvers ?? matchConfig.defaultOvers ?? 10),
        maxWickets: Number(matchConfig.maxWickets ?? 10),
        ballsPerOver: Number(matchConfig.ballsPerOver ?? 6),
        battingFirstSide: (matchConfig.battingFirstSide as Side) ?? 'A',
      });
    case 'basketball':
      return createInitialBasketballScore({
        quarters: Number(matchConfig.quarters ?? 4),
        quarterMinutes: Number(matchConfig.quarterMinutes ?? 10),
        overtimeMinutes: Number(matchConfig.overtimeMinutes ?? 5),
        shotClockSeconds: Number(matchConfig.shotClockSeconds ?? 24),
        enableShotClock: matchConfig.enableShotClock !== false,
        foulBonusThreshold: Number(matchConfig.foulBonusThreshold ?? 5),
      });
    case 'volleyball':
      return createInitialVolleyballScore({
        bestOf: Number(matchConfig.bestOf) === 5 ? 5 : 3,
        pointsToWinSet: Number(matchConfig.pointsToWinSet ?? 25),
        decidingSetPoints: Number(matchConfig.decidingSetPoints ?? 15),
        winByTwo: matchConfig.winByTwo !== false,
      });
    case 'tug-of-war':
      return createInitialTugOfWarScore({
        bestOf: Number(matchConfig.bestOf) === 5 ? 5 : Number(matchConfig.bestOf) === 7 ? 7 : 3,
      });
    case 'pickleball':
      return createInitialPickleballScore({
        category: matchConfig.category === 'doubles' ? 'doubles' : 'singles',
        bestOf: Number(matchConfig.bestOf) === 1 ? 1 : Number(matchConfig.bestOf) === 5 ? 5 : 3,
        pointsToWin:
          Number(matchConfig.pointsToWin) === 15
            ? 15
            : Number(matchConfig.pointsToWin) === 21
              ? 21
              : 11,
        winByTwo: matchConfig.winByTwo !== false,
        scoringMode: matchConfig.scoringMode === 'rally' ? 'rally' : 'sideout',
        playersA: Array.isArray(matchConfig.playersA)
          ? (matchConfig.playersA as { playerId?: string; name: string }[])
          : [],
        playersB: Array.isArray(matchConfig.playersB)
          ? (matchConfig.playersB as { playerId?: string; name: string }[])
          : [],
      });
    case 'football':
      return createInitialFootballScore({
        halfMinutes: Number(matchConfig.halfMinutes ?? 30),
        extraTimeHalfMinutes: Number(matchConfig.extraTimeHalfMinutes ?? 10),
        allowPenalties: matchConfig.allowPenalties !== false,
      });
  }
}

export function computeMatchSummary(
  scoreData: SportScoreData,
  houseAName: string,
  houseBName: string
): {
  winnerSide: Side | null;
  resultType: ResultType;
  finalScore: string;
  resultSummary: string;
  currentPeriod: string;
} {
  switch (scoreData.sport) {
    case 'cricket':
      return computeCricketSummary(scoreData, houseAName, houseBName);
    case 'basketball':
      return computeBasketballSummary(scoreData, houseAName, houseBName);
    case 'volleyball':
      return computeVolleyballSummary(scoreData, houseAName, houseBName);
    case 'tug-of-war':
      return computeTugOfWarSummary(scoreData, houseAName, houseBName);
    case 'pickleball':
      return computePickleballSummary(scoreData, houseAName, houseBName);
    case 'football':
      return computeFootballSummary(scoreData, houseAName, houseBName);
  }
}

export function extractPlayerStatsForMatch(
  scoreData: SportScoreData,
  houseAId: string,
  houseBId: string
): { player_id: string; house_id: string; stats: Record<string, number> }[] {
  switch (scoreData.sport) {
    case 'cricket':
      return extractCricketPlayerStats(scoreData, houseAId, houseBId);
    case 'basketball':
      return extractBasketballPlayerStats(scoreData, houseAId, houseBId);
    case 'volleyball':
      return extractVolleyballPlayerStats(scoreData, houseAId, houseBId);
    case 'pickleball':
      return extractPickleballPlayerStats(scoreData, houseAId, houseBId);
    case 'football':
      return extractFootballPlayerStats(scoreData, houseAId, houseBId);
    case 'tug-of-war':
      return [];
  }
}

export interface CompactScoreDisplay {
  scoreA: string;
  scoreB: string;
  subA?: string;
  subB?: string;
  periodBadge: string;
  statusLine: string;
  servingSide?: Side;
}

export function getCompactScoreDisplay(scoreData?: SportScoreData): CompactScoreDisplay {
  if (!scoreData) {
    return {
      scoreA: '-',
      scoreB: '-',
      periodBadge: 'Scheduled',
      statusLine: 'Awaiting start',
    };
  }

  switch (scoreData.sport) {
    case 'cricket': {
      const innA = scoreData.innings.find((i) => i.battingSide === 'A');
      const innB = scoreData.innings.find((i) => i.battingSide === 'B');
      const bpo = scoreData.config.ballsPerOver;
      const curInn = scoreData.innings[scoreData.currentInningsIndex];
      return {
        scoreA: innA ? `${innA.runs}/${innA.wickets}` : 'Yet to bat',
        scoreB: innB ? `${innB.runs}/${innB.wickets}` : 'Yet to bat',
        subA: innA ? `${formatOvers(innA.legalBalls, bpo)} ov` : undefined,
        subB: innB ? `${formatOvers(innB.legalBalls, bpo)} ov` : undefined,
        periodBadge: scoreData.inningsBreak
          ? 'INN BREAK'
          : `INN ${scoreData.currentInningsIndex + 1} · ${formatOvers(curInn?.legalBalls ?? 0, bpo)}`,
        statusLine: scoreData.statusNote,
      };
    }
    case 'basketball': {
      const mins = Math.floor(scoreData.clockSeconds / 60);
      const secs = scoreData.clockSeconds % 60;
      const clock = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      const pLabel = getBasketballPeriodLabel(scoreData.currentPeriod, scoreData.config.quarters);
      return {
        scoreA: String(scoreData.scoreA),
        scoreB: String(scoreData.scoreB),
        subA: `Fouls ${scoreData.teamFoulsA}`,
        subB: `Fouls ${scoreData.teamFoulsB}`,
        periodBadge: `${pLabel} · ${clock}`,
        statusLine: scoreData.statusNote,
      };
    }
    case 'volleyball': {
      const curSet = scoreData.sets[scoreData.currentSetIndex];
      return {
        scoreA: String(scoreData.setsWonA),
        scoreB: String(scoreData.setsWonB),
        subA: curSet ? `Set ${curSet.setNumber}: ${curSet.scoreA}` : undefined,
        subB: curSet ? `Set ${curSet.setNumber}: ${curSet.scoreB}` : undefined,
        periodBadge: `SET ${curSet?.setNumber ?? 1} · BO${scoreData.config.bestOf}`,
        statusLine: scoreData.sets.map((s) => `${s.scoreA}-${s.scoreB}`).join(' · '),
        servingSide: scoreData.servingSide,
      };
    }
    case 'tug-of-war': {
      return {
        scoreA: String(scoreData.roundsWonA),
        scoreB: String(scoreData.roundsWonB),
        subA: 'Rounds',
        subB: 'Rounds',
        periodBadge: `RND ${scoreData.currentRound} · BO${scoreData.config.bestOf}`,
        statusLine: scoreData.statusNote,
      };
    }
    case 'pickleball': {
      const curGame = scoreData.games[scoreData.currentGameIndex];
      const cat = scoreData.config.category === 'doubles' ? 'DBL' : 'SGL';
      return {
        scoreA: String(scoreData.gamesWonA),
        scoreB: String(scoreData.gamesWonB),
        subA: curGame ? `G${curGame.gameNumber}: ${curGame.scoreA}` : undefined,
        subB: curGame ? `G${curGame.gameNumber}: ${curGame.scoreB}` : undefined,
        periodBadge: `${cat} · G${curGame?.gameNumber ?? 1}`,
        statusLine: scoreData.games.map((g) => `${g.scoreA}-${g.scoreB}`).join(' · '),
        servingSide: scoreData.servingSide,
      };
    }
    case 'football': {
      const mins = Math.floor(scoreData.clockSeconds / 60);
      const penSub = scoreData.penalties.active
        ? `PEN ${scoreData.penalties.scoreA}-${scoreData.penalties.scoreB}`
        : undefined;
      return {
        scoreA: String(scoreData.scoreA),
        scoreB: String(scoreData.scoreB),
        subA: scoreData.penalties.active ? `Pen ${scoreData.penalties.scoreA}` : undefined,
        subB: scoreData.penalties.active ? `Pen ${scoreData.penalties.scoreB}` : undefined,
        periodBadge:
          scoreData.period === '1H' || scoreData.period === '2H' || scoreData.period === 'ET1' || scoreData.period === 'ET2'
            ? `${scoreData.period} · ${mins}'`
            : scoreData.period,
        statusLine: penSub || scoreData.statusNote,
      };
    }
  }
}
