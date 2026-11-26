// ============================================================================
// Structured JSONB Score Schemas for All Six Sports (with Full Edge-Case State)
// ============================================================================

export type Side = 'A' | 'B';

// ---------------- 1. CRICKET ----------------
export type CricketExtraType = 'none' | 'wide' | 'noball' | 'bye' | 'legbye';

export type CricketDismissalType =
  | 'bowled'
  | 'caught'
  | 'lbw'
  | 'run_out'
  | 'stumped'
  | 'hit_wicket'
  | 'retired';

export interface CricketBallEvent {
  ballNumber: number;
  overNumber: number;
  ballInOver: number;
  runsOffBat: number;
  extraRuns: number;
  extraType: CricketExtraType;
  isLegalDelivery: boolean;
  isFreeHitDelivery?: boolean;
  isWicket: boolean;
  dismissalType?: CricketDismissalType;
  dismissedBatterId?: string;
  strikerId: string;
  bowlerId: string;
  label: string;
}

export interface CricketBatterLine {
  playerId: string;
  playerName: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  isOut: boolean;
  dismissalText?: string;
}

export interface CricketBowlerLine {
  playerId: string;
  playerName: string;
  legalBalls: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
  wides: number;
  noBalls: number;
}

export interface CricketInnings {
  inningsNumber: 1 | 2;
  battingSide: Side;
  bowlingSide: Side;
  runs: number;
  wickets: number;
  legalBalls: number;
  extras: {
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
  };
  strikerId: string;
  nonStrikerId: string;
  currentBowlerId: string;
  /** ID of the bowler who bowled the immediately preceding completed over (cannot bowl consecutive overs) */
  lastOverBowlerId?: string;
  /** True immediately after an over finishes until a new bowler is chosen */
  needsNewBowler?: boolean;
  /** True after a wicket falls (when wickets < maxWickets) until replacement batter is chosen */
  needsNewBatter?: boolean;
  /** Which crease end needs a new batter ('striker' | 'nonStriker') */
  emptyBatterSlot?: 'striker' | 'nonStriker' | null;
  /** True on the delivery immediately following a No-Ball (only Run Out allowed) */
  isFreeHit?: boolean;
  batters: Record<string, CricketBatterLine>;
  bowlers: Record<string, CricketBowlerLine>;
  ballLog: CricketBallEvent[];
  isCompleted: boolean;
}

export interface CricketScoreData {
  sport: 'cricket';
  config: {
    totalOvers: number;
    maxWickets: number;
    ballsPerOver: number;
  };
  tossWinnerSide?: Side;
  tossDecision?: 'bat' | 'bowl';
  currentInningsIndex: 0 | 1;
  inningsBreak: boolean;
  target: number | null;
  innings: CricketInnings[];
  statusNote: string;
}

// ---------------- 2. BASKETBALL ----------------
export interface BasketballPlayerStat {
  playerId: string;
  playerName: string;
  side: Side;
  points: number;
  fouls: number;
  onePointers: number;
  twoPointers: number;
  threePointers: number;
}

export interface BasketballScoreData {
  sport: 'basketball';
  config: {
    quarters: number;
    quarterDurationSeconds: number;
    overtimeDurationSeconds: number;
    shotClockSeconds: number;
    enableShotClock: boolean;
    foulBonusThreshold: number;
    maxPersonalFouls?: number; // default 5
  };
  scoreA: number;
  scoreB: number;
  currentPeriod: number; // 1..4 = Q1..Q4, 5+ = OT1..
  clockSeconds: number;
  clockRunning: boolean;
  clockUpdatedAt: string | null;
  shotClockSeconds: number;
  shotClockOff?: boolean; // True when game clock < shot clock (official rule)
  periodScores: { periodLabel: string; scoreA: number; scoreB: number }[];
  teamFoulsA: number;
  teamFoulsB: number;
  timeoutsA: number;
  timeoutsB: number;
  playerStats: Record<string, BasketballPlayerStat>;
  statusNote: string;
}

// ---------------- 3. VOLLEYBALL ----------------
export interface VolleyballSet {
  setNumber: number;
  scoreA: number;
  scoreB: number;
  winner: Side | null;
  targetPoints: number;
  firstServer?: Side;
  courtSwitched?: boolean; // Deciding set court switch at 8 pts
}

export interface VolleyballPlayerStat {
  playerId: string;
  playerName: string;
  side: Side;
  points: number;
  aces: number;
  blocks: number;
  kills: number;
}

export interface VolleyballScoreData {
  sport: 'volleyball';
  config: {
    bestOf: 3 | 5;
    pointsToWinSet: number;
    decidingSetPoints: number;
    winByTwo: boolean;
    maxTimeoutsPerSet?: number; // default 2
  };
  setsWonA: number;
  setsWonB: number;
  currentSetIndex: number;
  servingSide: Side;
  timeoutsA?: number;
  timeoutsB?: number;
  sets: VolleyballSet[];
  playerStats: Record<string, VolleyballPlayerStat>;
  statusNote: string;
}

// ---------------- 4. TUG OF WAR ----------------
export interface TugOfWarRound {
  roundNumber: number;
  winner: Side | null;
  durationSeconds?: number;
  note?: string;
  decidedByDq?: boolean;
}

export interface TugOfWarScoreData {
  sport: 'tug-of-war';
  config: {
    bestOf: 3 | 5 | 7;
    maxCautionsPerRound?: number; // official TWIF: 3 cautions = DQ round loss
  };
  roundsWonA: number;
  roundsWonB: number;
  currentRound: number;
  /** Tracks fair end-switching between rounds */
  houseAOnLeftSide?: boolean;
  cautionsA?: number;
  cautionsB?: number;
  rePullCount?: number;
  rounds: TugOfWarRound[];
  statusNote: string;
}

// ---------------- 5. PICKLEBALL ----------------
export interface PickleballGame {
  gameNumber: number;
  scoreA: number;
  scoreB: number;
  winner: Side | null;
  endsSwitched?: boolean;
}

export interface PickleballParticipant {
  playerId?: string;
  name: string;
}

export interface PickleballScoreData {
  sport: 'pickleball';
  config: {
    category: 'singles' | 'doubles';
    bestOf: 1 | 3 | 5;
    pointsToWin: 11 | 15 | 21;
    winByTwo: boolean;
    scoringMode: 'rally' | 'sideout';
    maxTimeoutsPerGame?: number; // default 2
  };
  playersA: PickleballParticipant[];
  playersB: PickleballParticipant[];
  gamesWonA: number;
  gamesWonB: number;
  currentGameIndex: number;
  servingSide: Side;
  serverNumber: 1 | 2;
  timeoutsA?: number;
  timeoutsB?: number;
  games: PickleballGame[];
  statusNote: string;
}

// ---------------- 6. FOOTBALL ----------------
export type FootballPeriod = 'PRE' | '1H' | 'HT' | '2H' | 'ET1' | 'ET2' | 'PEN' | 'FT';

export interface FootballEventItem {
  id: string;
  type: 'goal' | 'own_goal' | 'penalty_goal' | 'yellow_card' | 'red_card' | 'substitution';
  side: Side;
  minute: number;
  playerId?: string;
  playerName: string;
  assistPlayerId?: string;
  assistPlayerName?: string;
  playerInId?: string;
  playerInName?: string;
  note?: string;
}

export interface PenaltyKick {
  kickNumber: number;
  side: Side;
  playerName: string;
  scored: boolean;
}

export interface FootballScoreData {
  sport: 'football';
  config: {
    halfMinutes: number;
    extraTimeHalfMinutes: number;
    allowPenalties: boolean;
    maxSubstitutions?: number; // default 5
  };
  scoreA: number;
  scoreB: number;
  period: FootballPeriod;
  clockSeconds: number;
  clockRunning: boolean;
  clockUpdatedAt: string | null;
  stoppageMinutes: number;
  events: FootballEventItem[];
  penalties: {
    active: boolean;
    scoreA: number;
    scoreB: number;
    kicks: PenaltyKick[];
    nextSide?: Side;
  };
  statusNote: string;
}

export type SportScoreData =
  | CricketScoreData
  | BasketballScoreData
  | VolleyballScoreData
  | TugOfWarScoreData
  | PickleballScoreData
  | FootballScoreData;
