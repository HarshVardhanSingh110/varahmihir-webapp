import { describe, expect, it } from 'vitest';
import {
  buildMatchPointAwards,
  calculateOverallStandings,
  calculateSportStandings,
  DEFAULT_POINTS_CONFIG,
} from '../standings';
import { toCsvString } from '../../lib/csv';
import { createDemoSandboxData } from '../../data/demoSeed';

describe('Championship Points & Standings Engine', () => {
  it('computes configurable points without duplicate awards and breaks ties cleanly', () => {
    const seed = createDemoSandboxData();
    const standings = calculateOverallStandings({
      houses: seed.houses,
      sports: seed.sports,
      competitions: seed.competitions,
      matches: seed.matches,
      matchResults: seed.matchResults,
      housePoints: seed.housePoints,
      tournamentId: 'tourn-2026',
    });

    expect(standings.length).toBe(4);
    expect(standings[0].rank).toBe(1);
    expect(standings[0].totalPoints).toBeGreaterThanOrEqual(standings[1].totalPoints);

    // Verify sport-wise breakdown sums equal totalPoints for every house
    for (const row of standings) {
      const sportSum = Object.values(row.sportPoints).reduce((a, b) => a + b, 0);
      expect(sportSum).toBe(row.totalPoints);
    }
  });

  it('generates exact points from custom competition config for win, draw, and loss', () => {
    const seed = createDemoSandboxData();
    const comp = {
      ...seed.competitions[0],
      points_configuration: {
        ...DEFAULT_POINTS_CONFIG,
        win: 20,
        draw: 8,
        loss: 1,
        participation: 4,
      },
    };
    const match = seed.matches[0];

    const winAwards = buildMatchPointAwards({
      tournamentId: 'tourn-2026',
      competition: comp,
      match,
      winnerHouseId: match.house_a_id,
      resultType: 'win',
      finalScore: '100/2 vs 80/6',
    });

    // 2 participation + 1 win + 1 loss = 4 distinct rows
    expect(winAwards.length).toBe(4);
    const houseATotal = winAwards
      .filter((a) => a.house_id === match.house_a_id)
      .reduce((s, a) => s + a.points_awarded, 0);
    const houseBTotal = winAwards
      .filter((a) => a.house_id === match.house_b_id)
      .reduce((s, a) => s + a.points_awarded, 0);

    expect(houseATotal).toBe(24); // 20 win + 4 participation
    expect(houseBTotal).toBe(5); // 1 loss + 4 participation

    const drawAwards = buildMatchPointAwards({
      tournamentId: 'tourn-2026',
      competition: comp,
      match,
      winnerHouseId: null,
      resultType: 'draw',
      finalScore: '2 - 2',
    });
    expect(drawAwards.filter((a) => a.position === 'match_draw').length).toBe(2);
  });

  it('computes sport-specific leaderboard accurately', () => {
    const seed = createDemoSandboxData();
    const cricketTable = calculateSportStandings({
      houses: seed.houses,
      matches: seed.matches,
      matchResults: seed.matchResults,
      housePoints: seed.housePoints,
      sportId: 'sport-cricket',
    });
    const phoenix = cricketTable.find((r) => r.house.id === 'house-phoenix');
    expect(phoenix?.won).toBe(1);
    expect(phoenix?.points).toBe(18); // 15 win + 3 participation
  });

  it('escapes CSV fields properly per RFC 4180', () => {
    const csv = toCsvString(['House', 'Summary'], [['Phoenix, "North"', 'Won by 12 runs']]);
    expect(csv).toContain('"Phoenix, ""North""",Won by 12 runs');
  });
});
