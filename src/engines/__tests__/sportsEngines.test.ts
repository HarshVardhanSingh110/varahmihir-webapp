import { describe, expect, it } from 'vitest';
import {
  applyManualCricketCorrection,
  calculateRequiredRunRate,
  calculateRunRate,
  computeCricketSummary,
  createInitialCricketScore,
  formatOvers,
  recordCricketBall,
  setCricketPlayers,
  startSecondInnings,
} from '../cricket';
import {
  advanceBasketballPeriod,
  computeBasketballSummary,
  createInitialBasketballScore,
  recordBasketballFoul,
  scoreBasketballPoints,
} from '../basketball';
import {
  computeVolleyballSummary,
  createInitialVolleyballScore,
  isVolleyballMatchClinched,
  scoreVolleyballPoint,
} from '../volleyball';
import {
  computeTugOfWarSummary,
  createInitialTugOfWarScore,
  isTugOfWarClinched,
  recordTugOfWarRound,
  removeLastTugOfWarRound,
} from '../tugOfWar';
import {
  computePickleballSummary,
  createInitialPickleballScore,
  resolvePickleballRally,
  scorePickleballPoint,
} from '../pickleball';
import {
  computeFootballSummary,
  createInitialFootballScore,
  recordFootballCard,
  recordFootballGoal,
  recordFootballSubstitution,
  recordPenaltyKick,
  setFootballPeriod,
} from '../football';

describe('1. Cricket Scoring Engine', () => {
  it('tracks balls, overs, extras, strike rotation, innings chase, and run rates', () => {
    let sc = createInitialCricketScore({ totalOvers: 2, maxWickets: 2, ballsPerOver: 6 });
    sc = setCricketPlayers(sc, {
      striker: { id: 'p1', name: 'Batter A' },
      nonStriker: { id: 'p2', name: 'Batter B' },
      bowler: { id: 'b1', name: 'Bowler X' },
    });

    // Wide should add 1 run and NOT count as a legal ball
    sc = recordCricketBall(sc, { extraType: 'wide', extraRuns: 1 }).score;
    expect(sc.innings[0].runs).toBe(1);
    expect(sc.innings[0].legalBalls).toBe(0);
    expect(sc.innings[0].extras.wides).toBe(1);

    // 1 run off bat swaps strike from p1 to p2
    sc = recordCricketBall(sc, { runsOffBat: 1 }).score;
    expect(sc.innings[0].strikerId).toBe('p2');
    expect(sc.innings[0].legalBalls).toBe(1);

    // 6 runs off bat keeps p2 on strike
    sc = recordCricketBall(sc, { runsOffBat: 6 }).score;
    expect(sc.innings[0].strikerId).toBe('p2');
    expect(sc.innings[0].runs).toBe(8);

    // Wickets trigger all-out when maxWickets (2) reached
    sc = recordCricketBall(sc, { isWicket: true, dismissalType: 'bowled', newBatter: { id: 'p3', name: 'Batter C' } }).score;
    sc = recordCricketBall(sc, { isWicket: true, dismissalType: 'caught' }).score;
    expect(sc.innings[0].isCompleted).toBe(true);
    expect(sc.inningsBreak).toBe(true);
    expect(sc.target).toBe(9);
    expect(formatOvers(sc.innings[0].legalBalls)).toBe('0.4');
    expect(calculateRunRate(8, 4)).toBe(12);

    // Start 2nd innings and chase target 9
    sc = startSecondInnings(sc);
    expect(sc.currentInningsIndex).toBe(1);
    const chaseBefore = calculateRequiredRunRate(sc.target, 0, 0, 2);
    expect(chaseBefore?.runsNeeded).toBe(9);
    expect(chaseBefore?.ballsRemaining).toBe(12);

    sc = recordCricketBall(sc, { runsOffBat: 6 }).score;
    sc = recordCricketBall(sc, { runsOffBat: 4 }).score;
    expect(sc.innings[1].isCompleted).toBe(true);

    const summary = computeCricketSummary(sc, 'Phoenix', 'Titans');
    expect(summary.winnerSide).toBe('B');
    expect(summary.resultSummary).toContain('Titans won by 2 wickets');

    // Manual correction works safely
    sc = applyManualCricketCorrection(sc, { runs: 12 });
    expect(sc.innings[1].runs).toBe(12);
  });
});

describe('2. Basketball Scoring Engine', () => {
  it('handles +1/+2/+3 scoring, fouls, quarters, and overtime', () => {
    let sc = createInitialBasketballScore({ quarters: 4, quarterMinutes: 10 });
    sc = scoreBasketballPoints(sc, 'A', 3, { id: 'p1', name: 'Guard' }).score;
    sc = scoreBasketballPoints(sc, 'A', 2, { id: 'p1', name: 'Guard' }).score;
    sc = scoreBasketballPoints(sc, 'B', 1, { id: 'p2', name: 'Center' }).score;
    sc = recordBasketballFoul(sc, 'B', { id: 'p2', name: 'Center' }).score;

    expect(sc.scoreA).toBe(5);
    expect(sc.scoreB).toBe(1);
    expect(sc.periodScores[0].scoreA).toBe(5);
    expect(sc.playerStats.p1.points).toBe(5);
    expect(sc.teamFoulsB).toBe(1);

    // Advance through Q2, Q3, Q4, OT1
    sc = advanceBasketballPeriod(sc).score; // Q2
    expect(sc.teamFoulsB).toBe(0); // Reset period fouls
    sc = advanceBasketballPeriod(sc).score; // Q3
    sc = advanceBasketballPeriod(sc).score; // Q4
    sc = advanceBasketballPeriod(sc).score; // OT1
    expect(sc.periodScores[4].periodLabel).toBe('OT1');

    const summary = computeBasketballSummary(sc, 'Valkyrie', 'Spartans');
    expect(summary.winnerSide).toBe('A');
    expect(summary.finalScore).toBe('5 - 1');
  });
});

describe('3. Volleyball Scoring Engine', () => {
  it('enforces win-by-two rule and best-of-3 clinching', () => {
    let sc = createInitialVolleyballScore({ bestOf: 3, pointsToWinSet: 25, decidingSetPoints: 15, winByTwo: true });

    for (let i = 0; i < 24; i++) sc = scoreVolleyballPoint(sc, 'A').score;
    for (let i = 0; i < 24; i++) sc = scoreVolleyballPoint(sc, 'B').score;

    // 25-24 should NOT win set under win-by-2
    sc = scoreVolleyballPoint(sc, 'A').score;
    expect(sc.setsWonA).toBe(0);
    expect(sc.sets[0].scoreA).toBe(25);

    // 26-24 wins set 1 and creates set 2
    sc = scoreVolleyballPoint(sc, 'A').score;
    expect(sc.setsWonA).toBe(1);
    expect(sc.sets.length).toBe(2);

    // Win set 2 -> clinch best-of-3 match
    for (let i = 0; i < 25; i++) sc = scoreVolleyballPoint(sc, 'A').score;
    expect(isVolleyballMatchClinched(sc)).toBe('A');
    expect(computeVolleyballSummary(sc, 'Phoenix', 'Titans').resultSummary).toBe('Phoenix won 2-0 sets');
  });
});

describe('4. Tug of War Scoring Engine', () => {
  it('records best-of-3 round winners, supports undo, and clinches at 2 wins', () => {
    let sc = createInitialTugOfWarScore({ bestOf: 3 });
    sc = recordTugOfWarRound(sc, 'A', { durationSeconds: 32 }).score;
    sc = recordTugOfWarRound(sc, 'B', { durationSeconds: 45 }).score;
    expect(isTugOfWarClinched(sc)).toBeNull();

    sc = removeLastTugOfWarRound(sc);
    expect(sc.roundsWonB).toBe(0);

    sc = recordTugOfWarRound(sc, 'A', { durationSeconds: 25 }).score;
    expect(isTugOfWarClinched(sc)).toBe('A');
    expect(computeTugOfWarSummary(sc, 'Spartans', 'Phoenix').finalScore).toBe('2 - 0 Rounds');
  });
});

describe('5. Pickleball Scoring Engine (Singles & Doubles)', () => {
  it('handles doubles side-out server transitions (Server 1 -> Server 2 -> Side-Out) and 11-pt win-by-2', () => {
    let sc = createInitialPickleballScore({
      category: 'doubles',
      bestOf: 3,
      pointsToWin: 11,
      winByTwo: true,
      scoringMode: 'sideout',
    });

    // Doubles starts with servingSide A, serverNumber 2
    expect(sc.servingSide).toBe('A');
    expect(sc.serverNumber).toBe(2);

    // Receiver B wins rally -> Side-Out to B, Server 1
    sc = resolvePickleballRally(sc, 'B').score;
    expect(sc.servingSide).toBe('B');
    expect(sc.serverNumber).toBe(1);
    expect(sc.games[0].scoreB).toBe(0);

    // Server B wins rally -> scores 1 point
    sc = resolvePickleballRally(sc, 'B').score;
    expect(sc.games[0].scoreB).toBe(1);

    // Receiver A wins rally -> B moves to Server 2 (not side-out yet)
    sc = resolvePickleballRally(sc, 'A').score;
    expect(sc.servingSide).toBe('B');
    expect(sc.serverNumber).toBe(2);

    // Quick finish 2 games via direct point scoring
    for (let i = 0; i < 11; i++) sc = scorePickleballPoint(sc, 'A').score;
    expect(sc.gamesWonA).toBe(1);
    for (let i = 0; i < 11; i++) sc = scorePickleballPoint(sc, 'A').score;
    expect(sc.gamesWonA).toBe(2);
    expect(computePickleballSummary(sc, 'Spartans', 'Titans').winnerSide).toBe('A');
  });
});

describe('6. Football Scoring Engine', () => {
  it('tracks goals, auto-red on 2nd yellow, substitutions, and penalty shootout winner', () => {
    let sc = createInitialFootballScore({ halfMinutes: 30, extraTimeHalfMinutes: 10 });
    sc = setFootballPeriod(sc, '1H').score;
    sc = recordFootballGoal(sc, 'A', { playerId: 'p1', playerName: 'Striker A', minute: 12 }).score;
    sc = recordFootballGoal(sc, 'B', { playerId: 'p2', playerName: 'Striker B', minute: 28 }).score;

    // Two yellows for same player issues an automatic red card
    sc = recordFootballCard(sc, 'A', 'yellow_card', { playerId: 'p3', playerName: 'Defender A', minute: 35 }).score;
    sc = recordFootballCard(sc, 'A', 'yellow_card', { playerId: 'p3', playerName: 'Defender A', minute: 50 }).score;
    expect(sc.events.filter((e) => e.type === 'red_card').length).toBe(1);

    sc = recordFootballSubstitution(sc, 'B', { playerOutName: 'Old', playerInName: 'Fresh', minute: 55 }).score;
    expect(sc.events.some((e) => e.type === 'substitution')).toBe(true);

    // Tied 1-1 -> Penalties decide winner
    sc = setFootballPeriod(sc, 'PEN').score;
    sc = recordPenaltyKick(sc, 'A', 'Kicker 1', true).score;
    sc = recordPenaltyKick(sc, 'B', 'Kicker 1', false).score;

    const summary = computeFootballSummary(sc, 'Titans', 'Phoenix');
    expect(summary.winnerSide).toBe('A');
    expect(summary.resultSummary).toContain('penalties (1-0)');
  });
});
