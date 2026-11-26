import type {
  CricketBallEvent,
  CricketBatterLine,
  CricketBowlerLine,
  CricketDismissalType,
  CricketExtraType,
  CricketInnings,
  CricketScoreData,
  Side,
} from '../types/scoring';
import type { ResultType } from '../types/database';

export interface CricketMatchConfig {
  totalOvers?: number;
  maxWickets?: number;
  ballsPerOver?: number;
  battingFirstSide?: Side;
}

function createEmptyInnings(
  inningsNumber: 1 | 2,
  battingSide: Side
): CricketInnings {
  return {
    inningsNumber,
    battingSide,
    bowlingSide: battingSide === 'A' ? 'B' : 'A',
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0 },
    strikerId: '',
    nonStrikerId: '',
    currentBowlerId: '',
    lastOverBowlerId: undefined,
    needsNewBowler: false,
    needsNewBatter: false,
    emptyBatterSlot: null,
    isFreeHit: false,
    batters: {},
    bowlers: {},
    ballLog: [],
    isCompleted: false,
  };
}

export function createInitialCricketScore(config: CricketMatchConfig = {}): CricketScoreData {
  const totalOvers = Math.max(1, config.totalOvers ?? 10);
  const maxWickets = Math.max(1, config.maxWickets ?? 10);
  const ballsPerOver = Math.max(4, config.ballsPerOver ?? 6);
  const battingFirst: Side = config.battingFirstSide ?? 'A';

  return {
    sport: 'cricket',
    config: { totalOvers, maxWickets, ballsPerOver },
    tossWinnerSide: battingFirst,
    tossDecision: 'bat',
    currentInningsIndex: 0,
    inningsBreak: false,
    target: null,
    innings: [createEmptyInnings(1, battingFirst)],
    statusNote: `1st Innings · ${totalOvers} Overs`,
  };
}

export function formatOvers(legalBalls: number, ballsPerOver = 6): string {
  const safeBalls = Math.max(0, Math.floor(legalBalls));
  const overs = Math.floor(safeBalls / ballsPerOver);
  const rem = safeBalls % ballsPerOver;
  return `${overs}.${rem}`;
}

export function calculateRunRate(runs: number, legalBalls: number, ballsPerOver = 6): number {
  if (legalBalls <= 0) return 0;
  return Number(((runs / legalBalls) * ballsPerOver).toFixed(2));
}

export function calculateRequiredRunRate(
  target: number | null,
  runs: number,
  legalBalls: number,
  totalOvers: number,
  ballsPerOver = 6
): { runsNeeded: number; ballsRemaining: number; rrr: number } | null {
  if (target === null) return null;
  const maxBalls = totalOvers * ballsPerOver;
  const ballsRemaining = Math.max(0, maxBalls - legalBalls);
  const runsNeeded = Math.max(0, target - runs);
  const rrr =
    runsNeeded === 0
      ? 0
      : ballsRemaining > 0
        ? Number(((runsNeeded / ballsRemaining) * ballsPerOver).toFixed(2))
        : 99.99;
  return { runsNeeded, ballsRemaining, rrr };
}

/** True when at least 1 legal ball has been bowled in the active over (locks bowler selection) */
export function isCricketOverInProgress(score: CricketScoreData): boolean {
  const inn = score.innings[score.currentInningsIndex];
  if (!inn || inn.isCompleted) return false;
  return inn.legalBalls % score.config.ballsPerOver !== 0 && Boolean(inn.currentBowlerId);
}

/** Official Cricket Laws dismissal eligibility based on delivery type & Free Hit */
export function getAllowedCricketDismissals(
  extraType: CricketExtraType = 'none',
  isFreeHit = false
): CricketDismissalType[] {
  if (isFreeHit || extraType === 'noball') {
    // Law 21.10 & Free Hit: Batter can ONLY be out Run Out
    return ['run_out'];
  }
  if (extraType === 'wide') {
    // Law 22.9: On a Wide, batter can be Stumped, Run Out, or Hit Wicket
    return ['stumped', 'run_out', 'hit_wicket'];
  }
  return ['bowled', 'caught', 'lbw', 'run_out', 'stumped', 'hit_wicket', 'retired'];
}

export interface CricketScoringBlocker {
  blocked: boolean;
  kind?: 'innings_break' | 'match_ready' | 'needs_bowler' | 'needs_batter' | 'needs_setup';
  reason?: string;
}

/** Determines whether ball scoring must pause for a mandatory scorer action (e.g. new bowler after over) */
export function getCricketScoringBlocker(
  score: CricketScoreData,
  battingRosterCount = 2
): CricketScoringBlocker {
  const inn = score.innings[score.currentInningsIndex];
  if (!inn) return { blocked: true, kind: 'needs_setup', reason: 'Innings not initialized' };

  if (score.inningsBreak || (score.currentInningsIndex === 0 && inn.isCompleted)) {
    return {
      blocked: true,
      kind: 'innings_break',
      reason: `1st Innings complete (Target ${inn.runs + 1}). Start 2nd Innings to continue.`,
    };
  }

  if (inn.isCompleted) {
    return {
      blocked: true,
      kind: 'match_ready',
      reason: 'Innings completed. Ready to finalize the match.',
    };
  }

  if (inn.needsNewBowler || !inn.currentBowlerId) {
    const completedOvers = Math.floor(inn.legalBalls / score.config.ballsPerOver);
    return {
      blocked: true,
      kind: 'needs_bowler',
      reason:
        completedOvers > 0
          ? `Over ${completedOvers} complete — select a new bowler for Over ${completedOvers + 1} before scoring.`
          : 'Select an opening bowler before bowling the first ball.',
    };
  }

  if (inn.needsNewBatter || !inn.strikerId) {
    return {
      blocked: true,
      kind: 'needs_batter',
      reason:
        inn.wickets > 0
          ? 'Wicket fallen — select the incoming batter before the next ball.'
          : 'Select the opening striker before bowling the first ball.',
    };
  }

  // Require non-striker unless team is down to the last batter or has < 2 players
  const needsNonStriker =
    battingRosterCount >= 2 && inn.wickets < score.config.maxWickets - 1;
  if (needsNonStriker && !inn.nonStrikerId) {
    return {
      blocked: true,
      kind: 'needs_batter',
      reason: 'Select the non-striker batter before bowling.',
    };
  }

  return { blocked: false };
}

/** Allows choosing which house bats first BEFORE ball 1 of 1st innings */
export function setCricketBattingFirst(
  score: CricketScoreData,
  battingFirstSide: Side
): CricketScoreData {
  const next: CricketScoreData = structuredClone(score);
  if (next.currentInningsIndex !== 0 || next.innings[0].ballLog.length > 0) {
    return next;
  }
  next.tossWinnerSide = battingFirstSide;
  next.innings[0] = createEmptyInnings(1, battingFirstSide);
  next.statusNote = `1st Innings · ${next.config.totalOvers} Overs`;
  return next;
}

function ensureBatter(
  innings: CricketInnings,
  playerId: string,
  playerName: string
): CricketBatterLine {
  if (!innings.batters[playerId]) {
    innings.batters[playerId] = {
      playerId,
      playerName,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      isOut: false,
    };
  } else if (playerName && innings.batters[playerId].playerName !== playerName) {
    innings.batters[playerId].playerName = playerName;
  }
  return innings.batters[playerId];
}

function ensureBowler(
  innings: CricketInnings,
  playerId: string,
  playerName: string
): CricketBowlerLine {
  if (!innings.bowlers[playerId]) {
    innings.bowlers[playerId] = {
      playerId,
      playerName,
      legalBalls: 0,
      maidens: 0,
      runsConceded: 0,
      wickets: 0,
      wides: 0,
      noBalls: 0,
    };
  } else if (playerName && innings.bowlers[playerId].playerName !== playerName) {
    innings.bowlers[playerId].playerName = playerName;
  }
  return innings.bowlers[playerId];
}

export function setCricketPlayers(
  score: CricketScoreData,
  params: {
    striker?: { id: string; name: string };
    nonStriker?: { id: string; name: string };
    bowler?: { id: string; name: string };
    allowMidOverBowlerChange?: boolean;
    allowConsecutiveOverBowler?: boolean;
  }
): CricketScoreData {
  const next: CricketScoreData = structuredClone(score);
  const inn = next.innings[next.currentInningsIndex];
  if (!inn) return next;

  if (params.striker && params.striker.id) {
    // Reject selecting an already dismissed batter or same player as non-striker
    if (!inn.batters[params.striker.id]?.isOut && params.striker.id !== inn.nonStrikerId) {
      ensureBatter(inn, params.striker.id, params.striker.name);
      inn.strikerId = params.striker.id;
      if (inn.emptyBatterSlot === 'striker') inn.emptyBatterSlot = null;
      if (inn.strikerId && (inn.nonStrikerId || inn.wickets >= next.config.maxWickets - 1)) {
        inn.needsNewBatter = false;
      }
    }
  }

  if (params.nonStriker && params.nonStriker.id) {
    if (!inn.batters[params.nonStriker.id]?.isOut && params.nonStriker.id !== inn.strikerId) {
      ensureBatter(inn, params.nonStriker.id, params.nonStriker.name);
      inn.nonStrikerId = params.nonStriker.id;
      if (inn.emptyBatterSlot === 'nonStriker') inn.emptyBatterSlot = null;
      if (inn.strikerId && inn.nonStrikerId) {
        inn.needsNewBatter = false;
      }
    }
  }

  if (params.bowler && params.bowler.id) {
    const overInProgress =
      inn.legalBalls % next.config.ballsPerOver !== 0 && Boolean(inn.currentBowlerId);
    const sameAsPrevOver =
      inn.needsNewBowler &&
      Boolean(inn.lastOverBowlerId) &&
      params.bowler.id === inn.lastOverBowlerId;

    if (overInProgress && !params.allowMidOverBowlerChange && params.bowler.id !== inn.currentBowlerId) {
      // Mid-over bowler change blocked unless explicitly injured/incapacitated
      return next;
    }
    if (sameAsPrevOver && !params.allowConsecutiveOverBowler) {
      // Law 17.8: A bowler cannot bowl two consecutive overs
      return next;
    }

    ensureBowler(inn, params.bowler.id, params.bowler.name);
    inn.currentBowlerId = params.bowler.id;
    inn.needsNewBowler = false;
  }

  return next;
}

export function swapCricketStrike(score: CricketScoreData): CricketScoreData {
  const next: CricketScoreData = structuredClone(score);
  const inn = next.innings[next.currentInningsIndex];
  if (!inn || !inn.strikerId || !inn.nonStrikerId) return next;
  const tmp = inn.strikerId;
  inn.strikerId = inn.nonStrikerId;
  inn.nonStrikerId = tmp;
  return next;
}

export interface RecordCricketBallParams {
  runsOffBat?: number;
  extraType?: CricketExtraType;
  extraRuns?: number;
  isWicket?: boolean;
  dismissalType?: CricketDismissalType;
  dismissedSide?: 'striker' | 'nonStriker';
  newBatter?: { id: string; name: string };
  strikerName?: string;
  nonStrikerName?: string;
  bowlerName?: string;
}

export function recordCricketBall(
  score: CricketScoreData,
  params: RecordCricketBallParams
): { score: CricketScoreData; summary: string } {
  const next: CricketScoreData = structuredClone(score);
  const inn = next.innings[next.currentInningsIndex];
  if (!inn || inn.isCompleted) {
    return { score: next, summary: 'Innings already completed' };
  }

  const ballsPerOver = next.config.ballsPerOver;
  const maxBalls = next.config.totalOvers * ballsPerOver;

  const extraType: CricketExtraType = params.extraType ?? 'none';
  const wasFreeHit = Boolean(inn.isFreeHit);
  const runsOffBat = Math.max(0, params.runsOffBat ?? 0);
  const baseExtra =
    extraType === 'wide' || extraType === 'noball'
      ? Math.max(1, params.extraRuns ?? 1)
      : Math.max(0, params.extraRuns ?? 0);
  const isLegalDelivery = extraType !== 'wide' && extraType !== 'noball';

  // Validate wicket against Free Hit / No-Ball / Wide laws
  const requestedDismissal: CricketDismissalType = params.dismissalType ?? 'bowled';
  const allowedDismissals = getAllowedCricketDismissals(extraType, wasFreeHit);
  const isWicket = Boolean(params.isWicket) && allowedDismissals.includes(requestedDismissal);

  // Ensure striker & bowler entries exist
  const strikerId = inn.strikerId || `batter-${inn.battingSide}-1`;
  const bowlerId = inn.currentBowlerId || inn.lastOverBowlerId || `bowler-${inn.bowlingSide}-1`;
  if (!inn.strikerId) inn.strikerId = strikerId;
  if (!inn.currentBowlerId) inn.currentBowlerId = bowlerId;
  inn.needsNewBowler = false;

  const striker = ensureBatter(
    inn,
    strikerId,
    params.strikerName || inn.batters[strikerId]?.playerName || 'Batter 1'
  );
  const bowler = ensureBowler(
    inn,
    bowlerId,
    params.bowlerName || inn.bowlers[bowlerId]?.playerName || 'Bowler 1'
  );

  const totalBallRuns = runsOffBat + baseExtra;
  inn.runs += totalBallRuns;

  // Extras bookkeeping
  if (extraType === 'wide') {
    inn.extras.wides += baseExtra;
    bowler.wides += baseExtra;
  } else if (extraType === 'noball') {
    inn.extras.noBalls += baseExtra;
    bowler.noBalls += baseExtra;
  } else if (extraType === 'bye') {
    inn.extras.byes += baseExtra;
  } else if (extraType === 'legbye') {
    inn.extras.legByes += baseExtra;
  }

  // Free Hit state transition: No-Ball activates Free Hit; Wide/NB on Free Hit carries it over; legal ball clears it
  if (extraType === 'noball') {
    inn.isFreeHit = true;
  } else if (wasFreeHit && extraType === 'wide') {
    inn.isFreeHit = true;
  } else {
    inn.isFreeHit = false;
  }

  // Batter stats (wide does not count as ball faced)
  if (extraType !== 'wide') {
    striker.balls += 1;
    striker.runs += runsOffBat;
    if (runsOffBat === 4) striker.fours += 1;
    if (runsOffBat === 6) striker.sixes += 1;
  }

  // Bowler stats (byes & leg-byes are not charged to bowler)
  const bowlerChargedRuns =
    extraType === 'bye' || extraType === 'legbye' ? runsOffBat : totalBallRuns;
  bowler.runsConceded += bowlerChargedRuns;

  if (isLegalDelivery) {
    inn.legalBalls += 1;
    bowler.legalBalls += 1;
  }

  const overNumber = Math.floor((inn.legalBalls - (isLegalDelivery ? 1 : 0)) / ballsPerOver) + 1;
  const ballInOver = isLegalDelivery
    ? ((inn.legalBalls - 1) % ballsPerOver) + 1
    : (inn.legalBalls % ballsPerOver) + 1;

  // Wicket handling
  let dismissedBatterId: string | undefined;
  if (isWicket) {
    inn.wickets = Math.min(next.config.maxWickets, inn.wickets + 1);
    const isNonStrikerOut = params.dismissedSide === 'nonStriker' && Boolean(inn.nonStrikerId);
    dismissedBatterId = isNonStrikerOut ? inn.nonStrikerId : strikerId;
    const outBatter = ensureBatter(
      inn,
      dismissedBatterId,
      inn.batters[dismissedBatterId]?.playerName || 'Batter'
    );
    outBatter.isOut = true;
    outBatter.dismissalText =
      requestedDismissal === 'run_out'
        ? 'run out'
        : requestedDismissal === 'retired'
          ? 'retired out'
          : `${requestedDismissal.replace('_', ' ')} b ${bowler.playerName}`;

    // Bowler gets credit for bowled, caught, lbw, stumped, hit_wicket (NOT run_out or retired)
    if (requestedDismissal !== 'run_out' && requestedDismissal !== 'retired') {
      bowler.wickets += 1;
    }

    if (params.newBatter?.id && !inn.batters[params.newBatter.id]?.isOut) {
      ensureBatter(inn, params.newBatter.id, params.newBatter.name);
      if (isNonStrikerOut) inn.nonStrikerId = params.newBatter.id;
      else inn.strikerId = params.newBatter.id;
      inn.needsNewBatter = false;
      inn.emptyBatterSlot = null;
    } else {
      if (isNonStrikerOut) {
        inn.nonStrikerId = '';
        inn.emptyBatterSlot = 'nonStriker';
      } else {
        inn.strikerId = '';
        inn.emptyBatterSlot = 'striker';
      }
      if (inn.wickets < next.config.maxWickets) {
        inn.needsNewBatter = true;
      }
    }
  }

  // Build ball label
  let label = String(runsOffBat);
  if (isWicket) {
    label = totalBallRuns > 0 ? `W+${totalBallRuns}` : 'W';
  } else if (extraType === 'wide') {
    label = baseExtra > 1 ? `${baseExtra}WD` : 'WD';
  } else if (extraType === 'noball') {
    label = runsOffBat > 0 ? `NB+${runsOffBat}` : 'NB';
  } else if (extraType === 'bye') {
    label = `${baseExtra}B`;
  } else if (extraType === 'legbye') {
    label = `${baseExtra}LB`;
  }

  const ballEvent: CricketBallEvent = {
    ballNumber: inn.ballLog.length + 1,
    overNumber,
    ballInOver,
    runsOffBat,
    extraRuns: baseExtra,
    extraType,
    isLegalDelivery,
    isFreeHitDelivery: wasFreeHit,
    isWicket,
    dismissalType: isWicket ? requestedDismissal : undefined,
    dismissedBatterId,
    strikerId,
    bowlerId,
    label,
  };
  inn.ballLog.push(ballEvent);

  // Check maiden over if over just completed
  const overCompleted =
    isLegalDelivery && inn.legalBalls > 0 && inn.legalBalls % ballsPerOver === 0;
  if (overCompleted) {
    const overBalls = inn.ballLog.filter((b) => b.overNumber === overNumber);
    const bowlerOverRuns = overBalls.reduce(
      (sum, b) =>
        sum +
        (b.extraType === 'bye' || b.extraType === 'legbye'
          ? b.runsOffBat
          : b.runsOffBat + b.extraRuns),
      0
    );
    if (
      bowlerOverRuns === 0 &&
      overBalls.filter((b) => b.isLegalDelivery).length === ballsPerOver
    ) {
      bowler.maidens += 1;
    }
  }

  // Strike rotation on odd running runs
  const runningRuns =
    extraType === 'wide'
      ? Math.max(0, baseExtra - 1) + runsOffBat
      : extraType === 'noball'
        ? runsOffBat + Math.max(0, baseExtra - 1)
        : totalBallRuns;

  if (runningRuns % 2 === 1 && inn.strikerId && inn.nonStrikerId) {
    const t = inn.strikerId;
    inn.strikerId = inn.nonStrikerId;
    inn.nonStrikerId = t;
  }

  // End-of-over strike swap (also flips empty batter slot if a wicket fell on ball 6)
  if (overCompleted && ((inn.strikerId && inn.nonStrikerId) || inn.needsNewBatter)) {
    const t = inn.strikerId;
    inn.strikerId = inn.nonStrikerId;
    inn.nonStrikerId = t;
    if (inn.emptyBatterSlot === 'striker') inn.emptyBatterSlot = 'nonStriker';
    else if (inn.emptyBatterSlot === 'nonStriker') inn.emptyBatterSlot = 'striker';
  }

  // Check innings completion
  const allOut = inn.wickets >= next.config.maxWickets;
  const oversDone = inn.legalBalls >= maxBalls;
  const targetChased =
    next.currentInningsIndex === 1 && next.target !== null && inn.runs >= next.target;

  if (allOut || oversDone || targetChased) {
    inn.isCompleted = true;
    inn.needsNewBowler = false;
    inn.needsNewBatter = false;
    inn.isFreeHit = false;
    if (next.currentInningsIndex === 0) {
      next.target = inn.runs + 1;
      next.inningsBreak = true;
      next.statusNote = `Innings Break · Target ${next.target}`;
    } else if (targetChased) {
      next.statusNote = 'Target Chased · Ready to Finalize';
    } else if (next.innings[0] && inn.runs === next.innings[0].runs) {
      next.statusNote = 'Scores Tied · Ready to Finalize';
    } else {
      next.statusNote = '2nd Innings Completed · Ready to Finalize';
    }
  } else {
    // End of over -> force new bowler before next over can begin!
    if (overCompleted) {
      inn.lastOverBowlerId = bowlerId;
      inn.currentBowlerId = '';
      inn.needsNewBowler = true;
    }

    const innLabel = next.currentInningsIndex === 0 ? '1st Innings' : '2nd Innings';
    const fhSuffix = inn.isFreeHit ? ' · FREE HIT' : '';
    next.statusNote =
      next.currentInningsIndex === 1 && next.target !== null
        ? `Need ${Math.max(0, next.target - inn.runs)} off ${Math.max(0, maxBalls - inn.legalBalls)}b${fhSuffix}`
        : `${innLabel} · ${formatOvers(inn.legalBalls, ballsPerOver)}/${next.config.totalOvers} ov${fhSuffix}`;
  }

  const summary = `${overNumber - 1}.${ballInOver} ${bowler.playerName} to ${striker.playerName}: ${label}${wasFreeHit ? ' (FH)' : ''}`;
  return { score: next, summary };
}

export function startSecondInnings(score: CricketScoreData): CricketScoreData {
  const next: CricketScoreData = structuredClone(score);
  const first = next.innings[0];
  if (!first) return next;
  first.isCompleted = true;
  first.needsNewBowler = false;
  first.needsNewBatter = false;
  next.target = first.runs + 1;
  next.inningsBreak = false;
  if (next.innings.length < 2) {
    const secondBattingSide: Side = first.battingSide === 'A' ? 'B' : 'A';
    next.innings.push(createEmptyInnings(2, secondBattingSide));
  }
  next.currentInningsIndex = 1;
  next.statusNote = `Target ${next.target} · 2nd Innings`;
  return next;
}

export function applyManualCricketCorrection(
  score: CricketScoreData,
  adjustment: { runs?: number; wickets?: number; legalBalls?: number; target?: number | null }
): CricketScoreData {
  const next: CricketScoreData = structuredClone(score);
  const inn = next.innings[next.currentInningsIndex];
  if (!inn) return next;
  if (adjustment.runs !== undefined) inn.runs = Math.max(0, adjustment.runs);
  if (adjustment.wickets !== undefined) {
    inn.wickets = Math.max(0, Math.min(next.config.maxWickets, adjustment.wickets));
  }
  if (adjustment.legalBalls !== undefined) {
    inn.legalBalls = Math.max(
      0,
      Math.min(next.config.totalOvers * next.config.ballsPerOver, adjustment.legalBalls)
    );
  }
  if (adjustment.target !== undefined) next.target = adjustment.target;
  return next;
}

export function computeCricketSummary(
  score: CricketScoreData,
  houseAName: string,
  houseBName: string
): {
  winnerSide: Side | null;
  resultType: ResultType;
  finalScore: string;
  resultSummary: string;
  currentPeriod: string;
} {
  const inn1 = score.innings[0];
  const inn2 = score.innings[1];
  const bpo = score.config.ballsPerOver;

  const sideName = (s: Side) => (s === 'A' ? houseAName : houseBName);

  const inn1Text = inn1
    ? `${sideName(inn1.battingSide)} ${inn1.runs}/${inn1.wickets} (${formatOvers(inn1.legalBalls, bpo)})`
    : `${houseAName} 0/0`;
  const inn2Text = inn2
    ? `${sideName(inn2.battingSide)} ${inn2.runs}/${inn2.wickets} (${formatOvers(inn2.legalBalls, bpo)})`
    : null;

  const finalScore = inn2Text ? `${inn1Text} vs ${inn2Text}` : inn1Text;
  const currentPeriod = score.inningsBreak
    ? 'Innings Break'
    : score.currentInningsIndex === 0
      ? `1st Inn · ${formatOvers(inn1?.legalBalls ?? 0, bpo)} ov`
      : `2nd Inn · ${formatOvers(inn2?.legalBalls ?? 0, bpo)} ov`;

  if (!inn1 || !inn2) {
    return {
      winnerSide: null,
      resultType: 'no_result',
      finalScore,
      resultSummary: 'In Progress',
      currentPeriod,
    };
  }

  if (inn2.runs > inn1.runs) {
    const wicketsLeft = Math.max(1, score.config.maxWickets - inn2.wickets);
    return {
      winnerSide: inn2.battingSide,
      resultType: 'win',
      finalScore,
      resultSummary: `${sideName(inn2.battingSide)} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? '' : 's'}`,
      currentPeriod: 'Final',
    };
  }

  if (inn1.runs > inn2.runs) {
    const margin = inn1.runs - inn2.runs;
    return {
      winnerSide: inn1.battingSide,
      resultType: 'win',
      finalScore,
      resultSummary: `${sideName(inn1.battingSide)} won by ${margin} run${margin === 1 ? '' : 's'}`,
      currentPeriod: 'Final',
    };
  }

  return {
    winnerSide: null,
    resultType: 'tie',
    finalScore,
    resultSummary: 'Match Tied',
    currentPeriod: 'Final',
  };
}

export function extractCricketPlayerStats(
  score: CricketScoreData,
  houseAId: string,
  houseBId: string
): { player_id: string; house_id: string; stats: Record<string, number> }[] {
  const map = new Map<string, { house_id: string; stats: Record<string, number> }>();
  const uuidLike = (id: string) =>
    id.length >= 8 && !id.startsWith('batter-') && !id.startsWith('bowler-');

  for (const inn of score.innings) {
    const batHouse = inn.battingSide === 'A' ? houseAId : houseBId;
    const bowlHouse = inn.bowlingSide === 'A' ? houseAId : houseBId;

    for (const b of Object.values(inn.batters)) {
      if (!uuidLike(b.playerId)) continue;
      const cur = map.get(b.playerId) ?? { house_id: batHouse, stats: {} };
      cur.stats.runs = (cur.stats.runs ?? 0) + b.runs;
      cur.stats.balls_faced = (cur.stats.balls_faced ?? 0) + b.balls;
      cur.stats.fours = (cur.stats.fours ?? 0) + b.fours;
      cur.stats.sixes = (cur.stats.sixes ?? 0) + b.sixes;
      map.set(b.playerId, cur);
    }

    for (const bw of Object.values(inn.bowlers)) {
      if (!uuidLike(bw.playerId)) continue;
      const cur = map.get(bw.playerId) ?? { house_id: bowlHouse, stats: {} };
      cur.stats.wickets = (cur.stats.wickets ?? 0) + bw.wickets;
      cur.stats.balls_bowled = (cur.stats.balls_bowled ?? 0) + bw.legalBalls;
      cur.stats.runs_conceded = (cur.stats.runs_conceded ?? 0) + bw.runsConceded;
      cur.stats.maidens = (cur.stats.maidens ?? 0) + bw.maidens;
      map.set(bw.playerId, cur);
    }
  }

  return Array.from(map.entries()).map(([player_id, v]) => ({
    player_id,
    house_id: v.house_id,
    stats: v.stats,
  }));
}
