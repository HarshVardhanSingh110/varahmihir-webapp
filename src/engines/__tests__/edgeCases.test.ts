import { describe, expect, it } from 'vitest';
import {
  createInitialCricketScore,
  getAllowedCricketDismissals,
  getCricketScoringBlocker,
  isCricketOverInProgress,
  recordCricketBall,
  setCricketBattingFirst,
  setCricketPlayers,
} from '../cricket';
import {
  advanceBasketballPeriod,
  createInitialBasketballScore,
  getBasketballEdgeState,
  isBasketballPlayerFouledOut,
  recordBasketballFoul,
  recordBasketballTimeout,
  scoreBasketballPoints,
  setBasketballClock,
} from '../basketball';
import {
  acknowledgeVolleyballCourtSwitch,
  createInitialVolleyballScore,
  getVolleyballEdgeState,
  recordVolleyballTimeout,
  scoreVolleyballPoint,
} from '../volleyball';
import {
  createInitialTugOfWarScore,
  recordTugOfWarCaution,
  recordTugOfWarRePull,
  recordTugOfWarRound,
  removeLastTugOfWarRound,
} from '../tugOfWar';
import {
  acknowledgePickleballEndSwitch,
  createInitialPickleballScore,
  getPickleballEdgeState,
  recordPickleballTimeout,
  resolvePickleballRally,
  scorePickleballPoint,
  setPickleballParticipants,
  switchPickleballServer,
} from '../pickleball';
import {
  createInitialFootballScore,
  getFootballEdgeState,
  getPenaltyShootoutState,
  recordFootballCard,
  recordFootballGoal,
  recordFootballSubstitution,
  recordPenaltyKick,
  setFootballClock,
  setFootballPeriod,
} from '../football';

describe('Cricket Real-World Edge Cases', () => {
  const setupCricket = () => {
    let sc = createInitialCricketScore({ totalOvers: 4, maxWickets: 5, ballsPerOver: 6 });
    sc = setCricketPlayers(sc, {
      striker: { id: 'bat1', name: 'Aarav' },
      nonStriker: { id: 'bat2', name: 'Kabir' },
      bowler: { id: 'bowl1', name: 'Rohan' },
    });
    return sc;
  };

  it('allows batting-first change only before ball 1 is bowled', () => {
    let sc = createInitialCricketScore({ totalOvers: 4, maxWickets: 5, battingFirstSide: 'A' });
    sc = setCricketBattingFirst(sc, 'B');
    expect(sc.innings[0].battingSide).toBe('B');

    sc = setCricketPlayers(sc, {
      striker: { id: 'b1', name: 'S1' },
      nonStriker: { id: 'b2', name: 'S2' },
      bowler: { id: 'bw1', name: 'B1' },
    });
    sc = recordCricketBall(sc, { runsOffBat: 1 }).score;
    sc = setCricketBattingFirst(sc, 'A');
    // Unchanged once match has started
    expect(sc.innings[0].battingSide).toBe('B');
  });

  it('locks bowler mid-over and allows Law 17.8 injury override when explicitly enabled', () => {
    let sc = setupCricket();
    expect(isCricketOverInProgress(sc)).toBe(false);

    sc = recordCricketBall(sc, { runsOffBat: 0 }).score;
    expect(isCricketOverInProgress(sc)).toBe(true);

    // Normal mid-over bowler switch is rejected
    const rejected = setCricketPlayers(sc, { bowler: { id: 'bowl2', name: 'Vikram' } });
    expect(rejected.innings[0].currentBowlerId).toBe('bowl1');

    // Explicit Law 17.8 injury override succeeds
    const overridden = setCricketPlayers(sc, {
      bowler: { id: 'bowl2', name: 'Vikram' },
      allowMidOverBowlerChange: true,
    });
    expect(overridden.innings[0].currentBowlerId).toBe('bowl2');
  });

  it('requires a new bowler after 6 legal balls and forbids consecutive overs (Law 17.8)', () => {
    let sc = setupCricket();
    for (let i = 0; i < 6; i++) {
      sc = recordCricketBall(sc, { runsOffBat: 0 }).score;
    }

    expect(sc.innings[0].needsNewBowler).toBe(true);
    expect(sc.innings[0].currentBowlerId).toBe('');
    expect(sc.innings[0].lastOverBowlerId).toBe('bowl1');
    // 6 dots by bowl1 -> 1 maiden
    expect(sc.innings[0].bowlers['bowl1'].maidens).toBe(1);

    const blocker = getCricketScoringBlocker(sc, 6);
    expect(blocker.blocked).toBe(true);
    expect(blocker.kind).toBe('needs_bowler');

    // Selecting same bowler who bowled previous over is rejected
    const sameBowler = setCricketPlayers(sc, { bowler: { id: 'bowl1', name: 'Rohan' } });
    expect(sameBowler.innings[0].currentBowlerId).toBe('');
    expect(sameBowler.innings[0].needsNewBowler).toBe(true);

    // Selecting a different bowler unlocks scoring
    const nextBowler = setCricketPlayers(sc, { bowler: { id: 'bowl2', name: 'Vikram' } });
    expect(nextBowler.innings[0].currentBowlerId).toBe('bowl2');
    expect(nextBowler.innings[0].needsNewBowler).toBe(false);
    expect(getCricketScoringBlocker(nextBowler, 6).blocked).toBe(false);
  });

  it('enforces Free Hit activation on No-Ball, carry-over on Wide, dismissal rules, and clearing on legal ball', () => {
    let sc = setupCricket();

    expect(getAllowedCricketDismissals('noball', false)).toEqual(['run_out']);
    expect(getAllowedCricketDismissals('none', true)).toEqual(['run_out']);
    expect(getAllowedCricketDismissals('wide', false)).toEqual(['stumped', 'run_out', 'hit_wicket']);

    // No-Ball activates Free Hit
    sc = recordCricketBall(sc, { extraType: 'noball', extraRuns: 1, runsOffBat: 2 }).score;
    expect(sc.innings[0].isFreeHit).toBe(true);
    expect(sc.innings[0].legalBalls).toBe(0);

    // Wide during Free Hit carries Free Hit over
    sc = recordCricketBall(sc, { extraType: 'wide', extraRuns: 1 }).score;
    expect(sc.innings[0].isFreeHit).toBe(true);
    expect(sc.innings[0].legalBalls).toBe(0);

    // Bowled on Free Hit is ignored as a wicket and legal ball clears Free Hit
    const bowledOnFH = recordCricketBall(sc, { isWicket: true, dismissalType: 'bowled' }).score;
    expect(bowledOnFH.innings[0].wickets).toBe(0);
    expect(bowledOnFH.innings[0].isFreeHit).toBe(false);
    expect(bowledOnFH.innings[0].legalBalls).toBe(1);

    // Run Out IS allowed on Free Hit
    const runOutOnFH = recordCricketBall(sc, {
      isWicket: true,
      dismissalType: 'run_out',
      newBatter: { id: 'bat3', name: 'Dev' },
    }).score;
    expect(runOutOnFH.innings[0].wickets).toBe(1);
    expect(runOutOnFH.innings[0].bowlers['bowl1'].wickets).toBe(0); // Run out not credited to bowler
  });

  it('blocks scoring after wicket until replacement batter is chosen, forbids dismissed/duplicate batters, and handles ball-6 wicket end-switch', () => {
    let sc = setupCricket();
    // Bowl 5 legal balls first
    for (let i = 0; i < 5; i++) {
      sc = recordCricketBall(sc, { runsOffBat: 0 }).score;
    }
    // 6th ball wicket without immediate newBatter: bat1 is out on ball 6
    sc = recordCricketBall(sc, { isWicket: true, dismissalType: 'bowled' }).score;
    expect(sc.innings[0].needsNewBatter).toBe(true);
    expect(sc.innings[0].needsNewBowler).toBe(true);
    // End-of-over swap moves surviving non-striker (bat2) to striker end, empty slot flips to nonStriker
    expect(sc.innings[0].strikerId).toBe('bat2');
    expect(sc.innings[0].nonStrikerId).toBe('');
    expect(sc.innings[0].emptyBatterSlot).toBe('nonStriker');

    // Cannot re-select dismissed bat1 or duplicate bat2 as non-striker
    sc = setCricketPlayers(sc, { nonStriker: { id: 'bat1', name: 'Aarav' } });
    expect(sc.innings[0].nonStrikerId).toBe('');
    sc = setCricketPlayers(sc, { nonStriker: { id: 'bat2', name: 'Kabir' } });
    expect(sc.innings[0].nonStrikerId).toBe('');

    // Selecting fresh bat3 + new bowler bowl2 clears both blockers
    sc = setCricketPlayers(sc, {
      nonStriker: { id: 'bat3', name: 'Dev' },
      bowler: { id: 'bowl2', name: 'Vikram' },
    });
    expect(sc.innings[0].nonStrikerId).toBe('bat3');
    expect(sc.innings[0].needsNewBatter).toBe(false);
    expect(getCricketScoringBlocker(sc, 6).blocked).toBe(false);
  });
});

describe('Basketball Real-World Edge Cases', () => {
  it('enforces 5-foul player foul-out and blocks further scoring/fouls by that player', () => {
    let sc = createInitialBasketballScore({ maxPersonalFouls: 5, foulBonusThreshold: 5 });
    const player = { id: 'bb1', name: 'Rohan' };

    for (let i = 0; i < 5; i++) {
      sc = recordBasketballFoul(sc, 'A', player).score;
    }
    expect(isBasketballPlayerFouledOut(sc, 'bb1')).toBe(true);
    expect(getBasketballEdgeState(sc).bonusB).toBe(true);

    // Further scoring or fouling by fouled-out player is blocked
    const afterScore = scoreBasketballPoints(sc, 'A', 2, player);
    expect(afterScore.score.scoreA).toBe(0);
    expect(afterScore.summary).toContain('fouled out');

    const afterFoul = recordBasketballFoul(sc, 'A', player);
    expect(afterFoul.score.teamFoulsA).toBe(5);
  });

  it('turns shot clock OFF when remaining clock < reset value, and requires OT when tied at Q4 00:00', () => {
    let sc = createInitialBasketballScore({ quarters: 4, quarterMinutes: 10, shotClockSeconds: 24 });
    // Clock at 18s: 14s offensive rebound reset keeps shot clock ON; 24s reset turns it OFF
    sc = setBasketballClock(sc, { clockSeconds: 18, shotClockSeconds: 14 });
    expect(sc.shotClockOff).toBe(false);
    expect(sc.shotClockSeconds).toBe(14);

    sc = setBasketballClock(sc, { clockSeconds: 18, shotClockSeconds: 24 });
    expect(sc.shotClockOff).toBe(true);
    expect(getBasketballEdgeState(sc, 18).shotClockDisabled).toBe(true);

    // Clock cannot start at 00:00
    sc = setBasketballClock(sc, { clockSeconds: 0, clockRunning: true });
    expect(sc.clockRunning).toBe(false);

    // Advance to Q4 tied 0-0 with 00:00 left -> needsOvertime
    sc = advanceBasketballPeriod(sc).score; // Q2
    sc = advanceBasketballPeriod(sc).score; // Q3
    expect(sc.timeoutsA).toBe(3); // 2nd half timeout reset to 3
    sc = advanceBasketballPeriod(sc).score; // Q4
    sc = setBasketballClock(sc, { clockSeconds: 0 });
    expect(getBasketballEdgeState(sc, 0).needsOvertime).toBe(true);

    // Scoring breaks tie -> readyToFinalize
    sc = scoreBasketballPoints(sc, 'A', 2).score;
    expect(getBasketballEdgeState(sc, 0).needsOvertime).toBe(false);
    expect(getBasketballEdgeState(sc, 0).readyToFinalize).toBe(true);

    // Advance to OT1 -> 1 timeout per team
    sc = advanceBasketballPeriod(sc).score;
    expect(sc.timeoutsA).toBe(1);
    sc = recordBasketballTimeout(sc, 'A').score;
    expect(sc.timeoutsA).toBe(0);
    const noTO = recordBasketballTimeout(sc, 'A');
    expect(noTO.score.timeoutsA).toBe(0);
    expect(noTO.summary).toContain('No timeouts');
  });
});

describe('Volleyball Real-World Edge Cases', () => {
  it('tracks Deuce, Set Point, Match Point, timeouts per set, alternating opening server, and deciding-set 8-pt court switch', () => {
    let sc = createInitialVolleyballScore({
      bestOf: 3,
      pointsToWinSet: 25,
      decidingSetPoints: 15,
      winByTwo: true,
      initialServer: 'A',
    });

    // Timeout limit: 2 per set
    sc = recordVolleyballTimeout(sc, 'A').score;
    sc = recordVolleyballTimeout(sc, 'A').score;
    expect(sc.timeoutsA).toBe(0);
    expect(recordVolleyballTimeout(sc, 'A').summary).toContain('No timeouts');

    // Bring Set 1 to 24-24 (Deuce), then 25-24 (Set Point A), then 26-24 (Set 1 won by A)
    for (let i = 0; i < 24; i++) sc = scoreVolleyballPoint(sc, 'A').score;
    for (let i = 0; i < 24; i++) sc = scoreVolleyballPoint(sc, 'B').score;
    expect(getVolleyballEdgeState(sc).isDeuce).toBe(true);

    sc = scoreVolleyballPoint(sc, 'A').score; // 25-24
    expect(getVolleyballEdgeState(sc).setPointSide).toBe('A');
    expect(getVolleyballEdgeState(sc).matchPointSide).toBeNull();

    sc = scoreVolleyballPoint(sc, 'A').score; // 26-24 -> Set 2 starts
    expect(sc.setsWonA).toBe(1);
    expect(sc.timeoutsA).toBe(2); // Auto-reset on new set
    expect(sc.servingSide).toBe('B'); // Opening server alternated A -> B
    expect(getVolleyballEdgeState(sc).canSetInitialServer).toBe(true);

    // B wins Set 2 -> Deciding Set 3 (to 15), opening server alternates back to A
    for (let i = 0; i < 25; i++) sc = scoreVolleyballPoint(sc, 'B').score;
    expect(sc.sets.length).toBe(3);
    expect(sc.sets[2].targetPoints).toBe(15);
    expect(sc.servingSide).toBe('A');

    // Reach 8 points in deciding set -> FIVB Court Switch triggers and stays active until acknowledged
    for (let i = 0; i < 8; i++) sc = scoreVolleyballPoint(sc, 'A').score;
    expect(getVolleyballEdgeState(sc).courtSwitchReached).toBe(true);
    sc = scoreVolleyballPoint(sc, 'A').score; // 9-0 before acknowledging
    expect(getVolleyballEdgeState(sc).courtSwitchReached).toBe(true);
    sc = acknowledgeVolleyballCourtSwitch(sc);
    expect(getVolleyballEdgeState(sc).courtSwitchReached).toBe(false);

    // At 14-0 in Set 3 -> Match Point A
    for (let i = 0; i < 5; i++) sc = scoreVolleyballPoint(sc, 'A').score;
    expect(getVolleyballEdgeState(sc).matchPointSide).toBe('A');
  });
});

describe('Tug of War Real-World Edge Cases', () => {
  it('switches ends every round, triggers automatic Round DQ on 3rd caution, and supports Re-Pull', () => {
    let sc = createInitialTugOfWarScore({ bestOf: 3 });
    expect(sc.houseAOnLeftSide).toBe(true);

    // 2 cautions on A, then Re-Pull clears cautions without advancing rounds
    sc = recordTugOfWarCaution(sc, 'A').score;
    sc = recordTugOfWarCaution(sc, 'A').score;
    expect(sc.cautionsA).toBe(2);

    sc = recordTugOfWarRePull(sc, 'Simultaneous drop').score;
    expect(sc.cautionsA).toBe(0);
    expect(sc.cautionsB).toBe(0);
    expect(sc.rePullCount).toBe(1);
    expect(sc.currentRound).toBe(1);
    expect(sc.rounds.length).toBe(0);

    // 3 cautions on A -> Automatic DQ loss of Round 1 -> House B wins R1, ends switch!
    sc = recordTugOfWarCaution(sc, 'A').score;
    sc = recordTugOfWarCaution(sc, 'A').score;
    const dqRes = recordTugOfWarCaution(sc, 'A', { faultHouseName: 'Agni', opponentHouseName: 'Vayu' });
    expect(dqRes.triggeredDq).toBe(true);
    sc = dqRes.score;
    expect(sc.roundsWonB).toBe(1);
    expect(sc.rounds[0].decidedByDq).toBe(true);
    expect(sc.cautionsA).toBe(0);
    expect(sc.houseAOnLeftSide).toBe(false); // Ends switched for Round 2

    // Undo restores side alignment
    const undone = removeLastTugOfWarRound(sc);
    expect(undone.houseAOnLeftSide).toBe(true);
    expect(undone.roundsWonB).toBe(0);

    // House A wins Round 2 -> ends switch back to true for Round 3
    sc = recordTugOfWarRound(sc, 'A').score;
    expect(sc.houseAOnLeftSide).toBe(true);
    expect(sc.currentRound).toBe(3);
  });
});

describe('Pickleball Real-World Edge Cases', () => {
  it('enforces USAPA 3-number callout, 0-0-2 initial server toggle, side-out-only Game/Match Point, deciding end switch, timeouts & partner dedupe', () => {
    let sc = createInitialPickleballScore({
      category: 'doubles',
      bestOf: 3,
      pointsToWin: 11,
      winByTwo: true,
      scoringMode: 'sideout',
    });

    expect(getPickleballEdgeState(sc).officialCall).toBe('0 - 0 - 2');
    expect(getPickleballEdgeState(sc).serviceCourt).toBe('RIGHT (Even)');

    // Switching opening server at 0-0 preserves USAPA 0-0-2 for House B!
    sc = switchPickleballServer(sc);
    expect(sc.servingSide).toBe('B');
    expect(sc.serverNumber).toBe(2);
    expect(getPickleballEdgeState(sc).officialCall).toBe('0 - 0 - 2');

    // Duplicate partner on same team gets deduplicated
    sc = setPickleballParticipants(
      sc,
      [
        { playerId: 'p1', name: 'Ananya' },
        { playerId: 'p1', name: 'Ananya' },
      ],
      [{ playerId: 'p2', name: 'Riya' }]
    );
    expect(sc.playersA.length).toBe(1);

    // Side-out Game Point rule: bring B to 10-0 while B serves -> B has Game Point
    for (let i = 0; i < 10; i++) sc = resolvePickleballRally(sc, 'B').score;
    expect(getPickleballEdgeState(sc).gamePointSide).toBe('B');
    expect(getPickleballEdgeState(sc).officialCall).toBe('10 - 0 - 2');

    // Side-out to A -> B is at 10-0 receiving, so B does NOT hold Game Point right now!
    sc = resolvePickleballRally(sc, 'A').score;
    expect(sc.servingSide).toBe('A');
    expect(getPickleballEdgeState(sc).gamePointSide).toBeNull();
    expect(getPickleballEdgeState(sc).officialCall).toBe('0 - 10 - 1');

    // Timeout limit: 2 per game
    sc = recordPickleballTimeout(sc, 'A').score;
    sc = recordPickleballTimeout(sc, 'A').score;
    expect(sc.timeoutsA).toBe(0);
    expect(recordPickleballTimeout(sc, 'A').summary).toContain('No timeouts');

    // Finish Game 1 (B wins) & Game 2 (A wins) -> Deciding Game 3 -> midpoint end switch at 6
    sc = scorePickleballPoint(sc, 'B').score; // B wins G1 11-0
    expect(sc.timeoutsA).toBe(2); // Auto-reset on Game 2
    for (let i = 0; i < 11; i++) sc = scorePickleballPoint(sc, 'A').score; // A wins G2
    expect(sc.games.length).toBe(3);

    for (let i = 0; i < 6; i++) sc = scorePickleballPoint(sc, 'A').score;
    expect(getPickleballEdgeState(sc).endSwitchReached).toBe(true);
    sc = acknowledgePickleballEndSwitch(sc);
    expect(getPickleballEdgeState(sc).endSwitchReached).toBe(false);
  });
});

describe('Football Real-World Edge Cases', () => {
  it('enforces period state machine, sent-off & subbed-off blocks, own-goal no-assist, and max 5 substitutions', () => {
    let sc = createInitialFootballScore({ halfMinutes: 30, allowPenalties: true, maxSubstitutions: 5 });

    // PRE only allows 1H; clock cannot run in PRE
    expect(getFootballEdgeState(sc).allowedPeriods.has('1H')).toBe(true);
    expect(getFootballEdgeState(sc).allowedPeriods.has('2H')).toBe(false);
    sc = setFootballClock(sc, { clockRunning: true });
    expect(sc.clockRunning).toBe(false);

    // Kick off 1H
    sc = setFootballPeriod(sc, '1H').score;
    expect(getFootballEdgeState(sc).isLivePlay).toBe(true);

    // Straight Red Card sends off p1
    sc = recordFootballCard(sc, 'A', 'red_card', { playerId: 'p1', playerName: 'Defender 1', minute: 10 }).score;
    // Sent-off p1 cannot score, cannot be booked again, cannot be subbed off
    const sentOffGoal = recordFootballGoal(sc, 'A', { playerId: 'p1', playerName: 'Defender 1', minute: 12 });
    expect(sentOffGoal.score.scoreA).toBe(0);
    const sentOffCard = recordFootballCard(sc, 'A', 'yellow_card', { playerId: 'p1', playerName: 'Defender 1', minute: 13 });
    expect(sentOffCard.score.events.length).toBe(sc.events.length);
    const sentOffSub = recordFootballSubstitution(sc, 'A', {
      playerOutId: 'p1',
      playerOutName: 'Defender 1',
      playerInId: 'p9',
      playerInName: 'Sub 1',
    });
    expect(sentOffSub.score.events.length).toBe(sc.events.length);

    // Own goal strips assist; player cannot assist their own goal
    sc = recordFootballGoal(sc, 'A', {
      playerId: 'opp1',
      playerName: 'Opp Defender',
      assistPlayerId: 'p2',
      assistPlayerName: 'Teammate',
      isOwnGoal: true,
      minute: 15,
    }).score;
    expect(sc.events[sc.events.length - 1].assistPlayerId).toBeUndefined();

    sc = recordFootballGoal(sc, 'B', {
      playerId: 'b1',
      playerName: 'Striker B',
      assistPlayerId: 'b1',
      assistPlayerName: 'Striker B',
      minute: 20,
    }).score;
    expect(sc.events[sc.events.length - 1].assistPlayerId).toBeUndefined();

    // Substitutions: subbed-off player cannot score or re-enter; max 5 enforced
    for (let i = 1; i <= 5; i++) {
      sc = recordFootballSubstitution(sc, 'A', {
        playerOutId: `out-${i}`,
        playerOutName: `Out ${i}`,
        playerInId: `in-${i}`,
        playerInName: `In ${i}`,
        minute: 20 + i,
      }).score;
    }
    expect(getFootballEdgeState(sc).subsUsedA).toBe(5);
    // 6th sub blocked
    const sub6 = recordFootballSubstitution(sc, 'A', {
      playerOutId: 'out-6',
      playerOutName: 'Out 6',
      playerInId: 'in-6',
      playerInName: 'In 6',
    });
    expect(getFootballEdgeState(sub6.score).subsUsedA).toBe(5);
    // Subbed-off out-1 cannot score
    const subbedGoal = recordFootballGoal(sc, 'A', { playerId: 'out-1', playerName: 'Out 1' });
    expect(subbedGoal.score.scoreA).toBe(1);

    // In 2H when tied 1-1, ET1 and PEN unlock; when NOT tied (2-1), only FT unlocks
    sc = setFootballPeriod(sc, 'HT').score;
    sc = setFootballPeriod(sc, '2H').score;
    expect(getFootballEdgeState(sc).allowedPeriods.has('ET1')).toBe(true);
    expect(getFootballEdgeState(sc).allowedPeriods.has('PEN')).toBe(true);

    sc = recordFootballGoal(sc, 'A', { playerId: 'in-1', playerName: 'In 1', minute: 55 }).score;
    expect(getFootballEdgeState(sc).allowedPeriods.has('ET1')).toBe(false);
    expect(getFootballEdgeState(sc).allowedPeriods.has('PEN')).toBe(false);
    expect(getFootballEdgeState(sc).allowedPeriods.has('FT')).toBe(true);
  });

  it('enforces FIFA Penalty Shootout alternation, Best-of-5 mathematical clinch, and Sudden Death clinch', () => {
    // Test 1: Best-of-5 mathematical clinch at 3-0 after 3 kicks each
    let sc = createInitialFootballScore();
    sc = setFootballPeriod(sc, 'PEN').score;

    sc = recordPenaltyKick(sc, 'A', 'A1', true).score;
    // Consecutive kick by A rejected
    const outOfTurn = recordPenaltyKick(sc, 'A', 'A2', true);
    expect(outOfTurn.score.penalties.kicks.length).toBe(1);

    sc = recordPenaltyKick(sc, 'B', 'B1', false).score;
    sc = recordPenaltyKick(sc, 'A', 'A2', true).score;
    sc = recordPenaltyKick(sc, 'B', 'B2', false).score;
    sc = recordPenaltyKick(sc, 'A', 'A3', true).score;
    expect(getPenaltyShootoutState(sc).clinched).toBe(false); // 3-0 with 3 kicks left for B (can still tie 3-3)
    sc = recordPenaltyKick(sc, 'B', 'B3', false).score; // 3-0 with only 2 kicks left for B -> CLINCHED!
    expect(getPenaltyShootoutState(sc).clinched).toBe(true);
    expect(getPenaltyShootoutState(sc).winnerSide).toBe('A');

    // Further kicks after clinch are blocked
    const afterClinch = recordPenaltyKick(sc, 'A', 'A4', true);
    expect(afterClinch.score.penalties.kicks.length).toBe(6);

    // Test 2: Sudden Death after 5-5
    let sd = createInitialFootballScore();
    sd = setFootballPeriod(sd, 'PEN').score;
    for (let i = 1; i <= 5; i++) {
      sd = recordPenaltyKick(sd, 'A', `A${i}`, true).score;
      sd = recordPenaltyKick(sd, 'B', `B${i}`, true).score;
    }
    expect(getPenaltyShootoutState(sd).isSuddenDeath).toBe(true);
    expect(getPenaltyShootoutState(sd).clinched).toBe(false);

    // Round 6: A scores -> NOT clinched yet (B must take kick 6)
    sd = recordPenaltyKick(sd, 'A', 'A6', true).score;
    expect(getPenaltyShootoutState(sd).clinched).toBe(false);
    // B misses kick 6 -> A clinches in sudden death!
    sd = recordPenaltyKick(sd, 'B', 'B6', false).score;
    expect(getPenaltyShootoutState(sd).clinched).toBe(true);
    expect(getPenaltyShootoutState(sd).winnerSide).toBe('A');
  });
});
