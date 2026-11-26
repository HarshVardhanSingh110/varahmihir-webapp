import { beforeEach, describe, expect, it } from 'vitest';
import {
  adminCorrectMatchResult,
  fetchLeagueSnapshot,
  finalizeMatchResult,
  submitScoreUpdate,
  undoLastMatchEvent,
} from '../dataService';
import { resetDemoDb, loadDemoDb } from '../../data/demoStore';
import { scoreBasketballPoints } from '../../engines/basketball';
import type { BasketballScoreData } from '../../types/scoring';
import { calculateOverallStandings } from '../../engines/standings';

// Minimal localStorage shim for Node Vitest environment
const memStore = new Map<string, string>();
Object.defineProperty(globalThis, 'window', {
  value: {
    localStorage: {
      getItem: (k: string) => memStore.get(k) ?? null,
      setItem: (k: string, v: string) => memStore.set(k, v),
      removeItem: (k: string) => memStore.delete(k),
    },
    addEventListener: () => {},
    removeEventListener: () => {},
  },
  configurable: true,
});

describe('Permissions, Concurrency, Idempotency & Result Audit Trail', () => {
  beforeEach(() => {
    memStore.clear();
    resetDemoDb();
  });

  it('blocks Public Viewers and unassigned Score Updaters from modifying match scores', async () => {
    const db = loadDemoDb();
    const bballScore = db.matchScores.find((s) => s.match_id === 'match-bball-live')!
      .score_data as BasketballScoreData;
    const unassignedScorer = db.profiles.find((p) => p.id === 'demo-scorer-002')!;

    // Public viewer (null actor) rejected
    await expect(
      submitScoreUpdate({
        actor: null,
        matchId: 'match-bball-live',
        scoreData: bballScore,
        currentPeriod: 'Q3',
        eventType: 'score',
        clientEventId: 'evt-unauth-1',
      })
    ).rejects.toThrow(/Authentication required/);

    // Unassigned score updater rejected
    await expect(
      submitScoreUpdate({
        actor: unassignedScorer,
        matchId: 'match-bball-live',
        scoreData: bballScore,
        currentPeriod: 'Q3',
        eventType: 'score',
        clientEventId: 'evt-unassigned-1',
      })
    ).rejects.toThrow(/not assigned/);
  });

  it('enforces idempotency (duplicate client_event_id) and optimistic concurrency version checks', async () => {
    const db = loadDemoDb();
    const assignedScorer = db.profiles.find((p) => p.id === 'demo-scorer-001')!;
    const scoreRow = db.matchScores.find((s) => s.match_id === 'match-bball-live')!;
    const currentScore = scoreRow.score_data as BasketballScoreData;
    const { score: nextScore, summary } = scoreBasketballPoints(currentScore, 'A', 3);

    // 1. Valid update succeeds & bumps version
    const r1 = await submitScoreUpdate({
      actor: assignedScorer,
      matchId: 'match-bball-live',
      scoreData: nextScore,
      currentPeriod: 'Q3',
      eventType: 'score',
      eventData: { summary },
      clientEventId: 'evt-retry-safe-001',
      expectedVersion: scoreRow.version,
    });
    expect(r1.duplicate).toBe(false);
    expect(r1.version).toBe(scoreRow.version + 1);

    // 2. Retrying same clientEventId is cleanly deduplicated without error or double-scoring
    const r2 = await submitScoreUpdate({
      actor: assignedScorer,
      matchId: 'match-bball-live',
      scoreData: nextScore,
      currentPeriod: 'Q3',
      eventType: 'score',
      eventData: { summary },
      clientEventId: 'evt-retry-safe-001',
      expectedVersion: scoreRow.version,
    });
    expect(r2.duplicate).toBe(true);
    expect(r2.version).toBe(r1.version);

    // 3. Concurrent stale version with a NEW event ID is rejected!
    await expect(
      submitScoreUpdate({
        actor: assignedScorer,
        matchId: 'match-bball-live',
        scoreData: nextScore,
        currentPeriod: 'Q3',
        eventType: 'score',
        clientEventId: 'evt-stale-conflict-002',
        expectedVersion: scoreRow.version, // stale version!
      })
    ).rejects.toThrow(/Conflict/);

    // 4. Undo restores previous score cleanly
    await undoLastMatchEvent({ actor: assignedScorer, matchId: 'match-bball-live' });
    const afterUndo = loadDemoDb().matchScores.find((s) => s.match_id === 'match-bball-live')!
      .score_data as BasketballScoreData;
    expect(afterUndo.scoreA).toBe(currentScore.scoreA);
  });

  it('finalizes a match, awards non-duplicate points, locks updater, and recalculates on admin correction with audit log', async () => {
    const db = loadDemoDb();
    const scorer = db.profiles.find((p) => p.id === 'demo-scorer-001')!;
    const admin = db.profiles.find((p) => p.id === 'demo-admin-001')!;

    // Finalize basketball match: Valkyrie (house_a) beats Spartans (house_b)
    await finalizeMatchResult({
      actor: scorer,
      matchId: 'match-bball-live',
      winnerHouseId: 'house-valkyrie',
      resultType: 'win',
      finalScore: '48 - 44',
      resultSummary: 'Valkyrie House won 48-44',
    });

    const snapAfterFin = await fetchLeagueSnapshot(admin);
    const bballPoints = snapAfterFin.housePoints.filter((hp) => hp.match_id === 'match-bball-live');
    // 2 participation + 1 match_win = 3 points rows (no duplicates)
    expect(bballPoints.length).toBe(3);

    // Score updater cannot modify finalized match anymore
    await expect(
      finalizeMatchResult({
        actor: scorer,
        matchId: 'match-bball-live',
        winnerHouseId: 'house-spartans',
        resultType: 'win',
        finalScore: '44 - 48',
        resultSummary: 'Attempted unauthorized change',
      })
    ).rejects.toThrow(/already finalized/);

    // Super Admin cannot correct without a reason
    await expect(
      adminCorrectMatchResult({
        actor: admin,
        matchId: 'match-bball-live',
        winnerHouseId: 'house-spartans',
        resultType: 'win',
        finalScore: '46 - 48',
        resultSummary: 'Spartans House won 48-46',
        reason: '   ',
      })
    ).rejects.toThrow(/reason is required/);

    const standingsBefore = calculateOverallStandings({
      houses: snapAfterFin.houses,
      sports: snapAfterFin.sports,
      competitions: snapAfterFin.competitions,
      matches: snapAfterFin.matches,
      matchResults: snapAfterFin.matchResults,
      housePoints: snapAfterFin.housePoints,
      tournamentId: 'tourn-2026',
    });
    const vlkBefore = standingsBefore.find((r) => r.house.id === 'house-valkyrie')!.totalPoints;
    const sptBefore = standingsBefore.find((r) => r.house.id === 'house-spartans')!.totalPoints;

    // Super Admin reverses result with reason
    await adminCorrectMatchResult({
      actor: admin,
      matchId: 'match-bball-live',
      winnerHouseId: 'house-spartans',
      resultType: 'win',
      finalScore: '46 - 48',
      resultSummary: 'Spartans House won 48-46',
      reason: 'Referee confirmed buzzer-beater 3-pointer after video review',
    });

    const snapAfterCorr = await fetchLeagueSnapshot(admin);
    const standingsAfter = calculateOverallStandings({
      houses: snapAfterCorr.houses,
      sports: snapAfterCorr.sports,
      competitions: snapAfterCorr.competitions,
      matches: snapAfterCorr.matches,
      matchResults: snapAfterCorr.matchResults,
      housePoints: snapAfterCorr.housePoints,
      tournamentId: 'tourn-2026',
    });
    const vlkAfter = standingsAfter.find((r) => r.house.id === 'house-valkyrie')!.totalPoints;
    const sptAfter = standingsAfter.find((r) => r.house.id === 'house-spartans')!.totalPoints;

    // Basketball win points (12) transferred cleanly from Valkyrie to Spartans with zero duplication
    expect(vlkAfter).toBe(vlkBefore - 12);
    expect(sptAfter).toBe(sptBefore + 12);

    // Audit log recorded with reason
    const audit = snapAfterCorr.auditLogs.find(
      (a) => a.match_id === 'match-bball-live' && a.action === 'admin_result_correction'
    );
    expect(audit).toBeDefined();
    expect(audit?.reason).toContain('buzzer-beater');
  });
});
