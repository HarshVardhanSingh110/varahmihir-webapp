import { beforeEach, describe, expect, it } from 'vitest';
import {
  addPersonalMatchPlayer,
  commitPersonalScoreUpdate,
  createPersonalMatch,
  deletePersonalMatch,
  fetchPersonalMatches,
  finalizePersonalMatch,
  reopenPersonalMatch,
  undoPersonalMatchEvent,
} from '../personalMatchService';
import { resetPersonalMatches } from '../../data/personalMatchStore';
import { loadDemoDb, resetDemoDb } from '../../data/demoStore';
import { calculateOverallStandings } from '../../engines/standings';
import {
  getCricketScoringBlocker,
  isCricketOverInProgress,
  recordCricketBall,
  setCricketPlayers,
} from '../../engines/cricket';
import {
  getPickleballEdgeState,
  resolvePickleballRally,
} from '../../engines/pickleball';
import {
  personalMatchToVirtualHouses,
  personalMatchToVirtualPlayers,
} from '../../types/personal';
import type { Profile } from '../../types/database';
import type { CricketScoreData, PickleballScoreData } from '../../types/scoring';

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

const adminActor: Profile = {
  id: 'demo-admin-001',
  full_name: 'Arjun Verma (Super Admin)',
  email: 'admin@varamihir.demo',
  role: 'super_admin',
  created_at: new Date().toISOString(),
};

const scorerActor: Profile = {
  id: 'demo-scorer-001',
  full_name: 'Rohan Nair (Score Updater)',
  email: 'scorer1@varamihir.demo',
  role: 'score_updater',
  created_at: new Date().toISOString(),
};

const viewerActor: Profile = {
  id: 'demo-viewer-001',
  full_name: 'Student Viewer',
  email: 'viewer@varamihir.demo',
  role: 'viewer',
  created_at: new Date().toISOString(),
};

describe('Regular Games (Non-Tournament / Casual Matches)', () => {
  beforeEach(() => {
    memStore.clear();
    resetDemoDb();
    resetPersonalMatches();
  });

  it('includes realistic 3rd Year vs 4th Year Cricket and 1v1 Pickleball starter seeds', async () => {
    const matches = await fetchPersonalMatches();
    const cricket = matches.find((m) => m.id === 'pm-cricket-3v4');
    const pb = matches.find((m) => m.id === 'pm-pickleball-1v1');

    expect(cricket).toBeDefined();
    expect(cricket?.status).toBe('live');
    expect(cricket?.sideA.name).toBe('3rd Year');
    expect(cricket?.sideB.name).toBe('4th Year');

    expect(pb).toBeDefined();
    expect(pb?.status).toBe('live');
    expect(pb?.matchType).toBe('player_vs_player');
    expect(pb?.sideA.name).toBe('Aarav Sharma');
    expect(pb?.sideB.name).toBe('Kabir Mehta');
  });

  it('creates Pickleball 1v1 and 2v2 Doubles with automatic player lineups and USAPA 0-0-2 callout', async () => {
    const singles = await createPersonalMatch(adminActor, {
      sportSlug: 'pickleball',
      matchType: 'player_vs_player',
      sideAName: 'Rohan',
      sideBName: 'Vikram',
      matchConfig: { category: 'singles', pointsToWin: 11, bestOf: 3, scoringMode: 'sideout' },
    });

    expect(singles.sideA.players.length).toBe(1);
    expect(singles.sideA.players[0].name).toBe('Rohan');
    expect(singles.sideB.players[0].name).toBe('Vikram');

    const singlesScore = singles.scoreData as PickleballScoreData;
    expect(singlesScore.playersA[0].name).toBe('Rohan');
    expect(getPickleballEdgeState(singlesScore).officialCall).toBe('0 - 0');

    const doubles = await createPersonalMatch(adminActor, {
      sportSlug: 'pickleball',
      matchType: 'doubles',
      sideAName: 'Aarav & Dev',
      sideBName: 'Kabir & Nikhil',
      sideAPlayers: ['Aarav', 'Dev'],
      sideBPlayers: ['Kabir', 'Nikhil'],
      matchConfig: { category: 'doubles', pointsToWin: 11, bestOf: 3, scoringMode: 'sideout' },
    });

    const dblScore = doubles.scoreData as PickleballScoreData;
    expect(dblScore.playersA.length).toBe(2);
    expect(dblScore.playersB.length).toBe(2);
    expect(getPickleballEdgeState(dblScore).officialCall).toBe('0 - 0 - 2');
  });

  it('creates 3rd Year vs 4th Year Cricket with synced opening players and enforces bowler lock & end-of-over prompt', async () => {
    const match = await createPersonalMatch(adminActor, {
      sportSlug: 'cricket',
      matchType: 'team_vs_team',
      title: '3rd Year vs 4th Year',
      sideAName: '3rd Year',
      sideBName: '4th Year',
      sideAPlayers: ['Siddharth', 'Manav', 'Harshil'],
      sideBPlayers: ['Raghav', 'Yashwant'],
      matchConfig: { totalOvers: 6, maxWickets: 5 },
    });

    const { houseA, houseB } = personalMatchToVirtualHouses(match);
    const { playersA, playersB } = personalMatchToVirtualPlayers(match);
    expect(houseA.short_name).toBe('3YR');
    expect(houseB.short_name).toBe('4YR');

    let sc = match.scoreData as CricketScoreData;
    expect(sc.innings[0].strikerId).toBe(playersA[0].id);
    expect(sc.innings[0].nonStrikerId).toBe(playersA[1].id);
    expect(sc.innings[0].currentBowlerId).toBe(playersB[0].id);
    expect(getCricketScoringBlocker(sc, playersA.length).blocked).toBe(false);

    // Ball 1 locks bowler mid-over
    sc = recordCricketBall(sc, { runsOffBat: 1 }).score;
    expect(isCricketOverInProgress(sc)).toBe(true);

    // Remaining 5 balls complete Over 1 -> forces new bowler (forbids previous bowler)
    for (let i = 0; i < 5; i++) {
      sc = recordCricketBall(sc, { runsOffBat: 0 }).score;
    }
    expect(getCricketScoringBlocker(sc, playersA.length).kind).toBe('needs_bowler');

    const rejected = setCricketPlayers(sc, { bowler: { id: playersB[0].id, name: playersB[0].full_name } });
    expect(rejected.innings[0].currentBowlerId).toBe('');

    const accepted = setCricketPlayers(sc, { bowler: { id: playersB[1].id, name: playersB[1].full_name } });
    expect(accepted.innings[0].currentBowlerId).toBe(playersB[1].id);
    expect(getCricketScoringBlocker(accepted, playersA.length).blocked).toBe(false);
  });

  it('commits score updates, supports undo, and allows adding players mid-match without duplicates', async () => {
    const created = await createPersonalMatch(adminActor, {
      sportSlug: 'pickleball',
      matchType: 'player_vs_player',
      sideAName: 'Ananya',
      sideBName: 'Riya',
      matchConfig: { category: 'singles', pointsToWin: 11, bestOf: 3, scoringMode: 'sideout' },
    });

    const r1 = resolvePickleballRally(created.scoreData as PickleballScoreData, 'A');
    const updated = await commitPersonalScoreUpdate({
      actor: scorerActor,
      matchId: created.id,
      scoreData: r1.score,
      eventType: 'rally',
      summary: r1.summary,
    });
    expect((updated.scoreData as PickleballScoreData).games[0].scoreA).toBe(1);
    expect(updated.events.length).toBe(1);

    const undone = await undoPersonalMatchEvent(scorerActor, created.id);
    expect((undone.scoreData as PickleballScoreData).games[0].scoreA).toBe(0);
    expect(undone.events.length).toBe(0);

    const withNewPlayer = await addPersonalMatchPlayer(scorerActor, created.id, 'A', 'Meera');
    expect(withNewPlayer.sideA.players.some((p) => p.name === 'Meera')).toBe(true);

    await expect(addPersonalMatchPlayer(scorerActor, created.id, 'A', 'meera')).rejects.toThrow(/already/);
  });

  it('finalizes regular games isolated from tournament housePoints & standings, and supports reopen/delete', async () => {
    const dbBefore = loadDemoDb();
    const housePointsCountBefore = dbBefore.housePoints.length;
    const standingsBefore = calculateOverallStandings({
      houses: dbBefore.houses,
      sports: dbBefore.sports,
      competitions: dbBefore.competitions,
      matches: dbBefore.matches,
      matchResults: dbBefore.matchResults,
      housePoints: dbBefore.housePoints,
      tournamentId: 'tourn-2026',
    });

    const created = await createPersonalMatch(adminActor, {
      sportSlug: 'pickleball',
      matchType: 'player_vs_player',
      sideAName: 'Aarav',
      sideBName: 'Dev',
      matchConfig: { category: 'singles', pointsToWin: 11, bestOf: 1, scoringMode: 'rally' },
    });

    let pbScore = created.scoreData as PickleballScoreData;
    for (let i = 0; i < 11; i++) {
      pbScore = resolvePickleballRally(pbScore, 'A').score;
    }
    await commitPersonalScoreUpdate({
      actor: scorerActor,
      matchId: created.id,
      scoreData: pbScore,
      eventType: 'rally',
      summary: 'Match point scored',
    });

    const finalized = await finalizePersonalMatch({ actor: scorerActor, matchId: created.id });
    expect(finalized.status).toBe('completed');
    expect(finalized.winnerSide).toBe('A');
    expect(finalized.resultSummary).toContain('Aarav won');

    // Tournament DB & Standings must remain 100% untouched
    const dbAfter = loadDemoDb();
    expect(dbAfter.housePoints.length).toBe(housePointsCountBefore);
    const standingsAfter = calculateOverallStandings({
      houses: dbAfter.houses,
      sports: dbAfter.sports,
      competitions: dbAfter.competitions,
      matches: dbAfter.matches,
      matchResults: dbAfter.matchResults,
      housePoints: dbAfter.housePoints,
      tournamentId: 'tourn-2026',
    });
    expect(standingsAfter.map((r) => r.totalPoints)).toEqual(
      standingsBefore.map((r) => r.totalPoints)
    );

    const reopened = await reopenPersonalMatch(adminActor, created.id);
    expect(reopened.status).toBe('live');
    expect(reopened.finalizedAt).toBeNull();

    await deletePersonalMatch(adminActor, created.id);
    const allAfterDelete = await fetchPersonalMatches();
    expect(allAfterDelete.some((m) => m.id === created.id)).toBe(false);
  });

  it('enforces RBAC: blocks viewers from creating or scoring, and blocks score updaters from creating, deleting, or reopening regular games', async () => {
    const existing = (await fetchPersonalMatches()).find((m) => m.id === 'pm-pickleball-1v1')!;

    // 1. Unauthenticated / null actor blocked from everything
    await expect(
      createPersonalMatch(null, {
        sportSlug: 'pickleball',
        matchType: 'player_vs_player',
        sideAName: 'A',
        sideBName: 'B',
      })
    ).rejects.toThrow(/Authentication required/);

    await expect(
      commitPersonalScoreUpdate({
        actor: null,
        matchId: existing.id,
        scoreData: existing.scoreData,
        eventType: 'rally',
        summary: 'Attempt',
      })
    ).rejects.toThrow(/Authentication required/);

    // 2. Public viewer blocked from creating, scoring, undoing, adding players, finalizing, reopening, deleting
    await expect(
      createPersonalMatch(viewerActor, {
        sportSlug: 'cricket',
        matchType: 'team_vs_team',
        sideAName: 'Team A',
        sideBName: 'Team B',
      })
    ).rejects.toThrow(/Only Super Admin/);

    await expect(
      commitPersonalScoreUpdate({
        actor: viewerActor,
        matchId: existing.id,
        scoreData: existing.scoreData,
        eventType: 'rally',
        summary: 'Viewer attempt',
      })
    ).rejects.toThrow(/Forbidden/);

    await expect(undoPersonalMatchEvent(viewerActor, existing.id)).rejects.toThrow(/Forbidden/);
    await expect(addPersonalMatchPlayer(viewerActor, existing.id, 'A', 'X')).rejects.toThrow(/Forbidden/);
    await expect(finalizePersonalMatch({ actor: viewerActor, matchId: existing.id })).rejects.toThrow(/Forbidden/);
    await expect(reopenPersonalMatch(viewerActor, existing.id)).rejects.toThrow(/Only Super Admin/);
    await expect(deletePersonalMatch(viewerActor, existing.id)).rejects.toThrow(/Only Super Admin/);

    // 3. Score updater CANNOT create, delete, or reopen regular games
    await expect(
      createPersonalMatch(scorerActor, {
        sportSlug: 'cricket',
        matchType: 'team_vs_team',
        sideAName: 'Team A',
        sideBName: 'Team B',
      })
    ).rejects.toThrow(/Only Super Admin/);

    await expect(reopenPersonalMatch(scorerActor, existing.id)).rejects.toThrow(/Only Super Admin/);
    await expect(deletePersonalMatch(scorerActor, existing.id)).rejects.toThrow(/Only Super Admin/);

    // 4. Score updater CAN score & finalize an active game, then is locked out once finalized
    await finalizePersonalMatch({ actor: scorerActor, matchId: existing.id });
    await expect(
      commitPersonalScoreUpdate({
        actor: scorerActor,
        matchId: existing.id,
        scoreData: existing.scoreData,
        eventType: 'rally',
        summary: 'Post-finalize edit',
      })
    ).rejects.toThrow(/Only Super Admin/);
  });
});
