import type {
  Competition,
  House,
  HousePoint,
  Match,
  MatchResult,
  PointsConfiguration,
  ResultType,
  Sport,
  SportSlug,
} from '../types/database';

export interface OverallStandingRow {
  rank: number;
  house: House;
  totalPoints: number;
  gold: number;
  silver: number;
  bronze: number;
  wins: number;
  draws: number;
  losses: number;
  matchesPlayed: number;
  sportsParticipated: number;
  sportPoints: Record<SportSlug, number>;
  podiumBonusPoints: number;
}

export interface SportStandingRow {
  rank: number;
  house: House;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  points: number;
  form: ('W' | 'D' | 'L')[];
}

export const ALL_SPORT_SLUGS: SportSlug[] = [
  'cricket',
  'basketball',
  'volleyball',
  'tug-of-war',
  'pickleball',
  'football',
];

export const DEFAULT_POINTS_CONFIG: PointsConfiguration = {
  win: 10,
  draw: 5,
  loss: 0,
  participation: 2,
  gold: 25,
  silver: 15,
  bronze: 10,
};

/**
 * Generates deterministic, non-duplicate HousePoint entries for a finalized match
 * using the competition's configurable points rules.
 */
export function buildMatchPointAwards(params: {
  tournamentId: string;
  competition: Competition;
  match: Match;
  winnerHouseId: string | null;
  resultType: ResultType;
  finalScore: string;
}): Omit<HousePoint, 'id' | 'created_at'>[] {
  const cfg = { ...DEFAULT_POINTS_CONFIG, ...(params.competition.points_configuration ?? {}) };
  const awards: Omit<HousePoint, 'id' | 'created_at'>[] = [];
  const { tournamentId, competition, match, winnerHouseId, resultType, finalScore } = params;

  if (cfg.participation > 0 && ['win', 'draw', 'tie', 'no_result'].includes(resultType)) {
    awards.push(
      {
        tournament_id: tournamentId,
        house_id: match.house_a_id,
        competition_id: competition.id,
        match_id: match.id,
        points_awarded: cfg.participation,
        position: 'participation',
        reason: 'Match participation',
      },
      {
        tournament_id: tournamentId,
        house_id: match.house_b_id,
        competition_id: competition.id,
        match_id: match.id,
        points_awarded: cfg.participation,
        position: 'participation',
        reason: 'Match participation',
      }
    );
  }

  if ((resultType === 'win' || resultType === 'walkover') && winnerHouseId) {
    const loserId = winnerHouseId === match.house_a_id ? match.house_b_id : match.house_a_id;
    awards.push({
      tournament_id: tournamentId,
      house_id: winnerHouseId,
      competition_id: competition.id,
      match_id: match.id,
      points_awarded: cfg.win,
      position: 'match_win',
      reason: `Match win: ${finalScore}`,
    });
    if (cfg.loss !== 0) {
      awards.push({
        tournament_id: tournamentId,
        house_id: loserId,
        competition_id: competition.id,
        match_id: match.id,
        points_awarded: cfg.loss,
        position: 'match_loss',
        reason: `Match result: ${finalScore}`,
      });
    }
  } else if (resultType === 'draw' || resultType === 'tie') {
    awards.push(
      {
        tournament_id: tournamentId,
        house_id: match.house_a_id,
        competition_id: competition.id,
        match_id: match.id,
        points_awarded: cfg.draw,
        position: 'match_draw',
        reason: `Match ${resultType}: ${finalScore}`,
      },
      {
        tournament_id: tournamentId,
        house_id: match.house_b_id,
        competition_id: competition.id,
        match_id: match.id,
        points_awarded: cfg.draw,
        position: 'match_draw',
        reason: `Match ${resultType}: ${finalScore}`,
      }
    );
  }

  return awards;
}

/**
 * Calculates the Central Overall Championship Points Table from persisted
 * house_points and completed matches.
 */
export function calculateOverallStandings(params: {
  houses: House[];
  sports: Sport[];
  competitions: Competition[];
  matches: Match[];
  matchResults: MatchResult[];
  housePoints: HousePoint[];
  tournamentId?: string;
}): OverallStandingRow[] {
  const { houses, sports, competitions, matches, matchResults, housePoints, tournamentId } = params;

  const sportById = new Map(sports.map((s) => [s.id, s]));
  const compById = new Map(competitions.map((c) => [c.id, c]));
  const resultByMatchId = new Map(matchResults.map((r) => [r.match_id, r]));

  const scopedCompIds = new Set(
    competitions
      .filter((c) => !tournamentId || c.tournament_id === tournamentId)
      .map((c) => c.id)
  );

  const scopedPoints = housePoints.filter(
    (hp) => !tournamentId || hp.tournament_id === tournamentId
  );

  const scopedCompletedMatches = matches.filter(
    (m) => m.status === 'completed' && scopedCompIds.has(m.competition_id)
  );

  const rows: OverallStandingRow[] = houses
    .filter((h) => h.is_active)
    .map((house) => {
      const sportPoints: Record<SportSlug, number> = {
        cricket: 0,
        basketball: 0,
        volleyball: 0,
        'tug-of-war': 0,
        pickleball: 0,
        football: 0,
      };
      let totalPoints = 0;
      let gold = 0;
      let silver = 0;
      let bronze = 0;
      let podiumBonusPoints = 0;

      for (const hp of scopedPoints) {
        if (hp.house_id !== house.id) continue;
        const pts = Number(hp.points_awarded) || 0;
        totalPoints += pts;

        if (hp.position === 'gold') gold += 1;
        if (hp.position === 'silver') silver += 1;
        if (hp.position === 'bronze') bronze += 1;
        if (['gold', 'silver', 'bronze', 'bonus'].includes(hp.position)) {
          podiumBonusPoints += pts;
        }

        const comp = compById.get(hp.competition_id);
        const sport = comp ? sportById.get(comp.sport_id) : undefined;
        if (sport) {
          sportPoints[sport.slug] = (sportPoints[sport.slug] ?? 0) + pts;
        }
      }

      let wins = 0;
      let draws = 0;
      let losses = 0;
      let matchesPlayed = 0;
      const participatedSports = new Set<string>();

      for (const m of scopedCompletedMatches) {
        if (m.house_a_id !== house.id && m.house_b_id !== house.id) continue;
        matchesPlayed += 1;
        participatedSports.add(m.sport_id);

        const res = resultByMatchId.get(m.id);
        const winnerId = res?.winner_house_id ?? m.winner_house_id;
        const rType = res?.result_type ?? (winnerId ? 'win' : 'draw');

        if (rType === 'draw' || rType === 'tie') {
          draws += 1;
        } else if (winnerId === house.id) {
          wins += 1;
        } else if (winnerId) {
          losses += 1;
        }
      }

      // Also include scheduled/live matches as sports participation
      for (const m of matches) {
        if (
          scopedCompIds.has(m.competition_id) &&
          m.status !== 'cancelled' &&
          (m.house_a_id === house.id || m.house_b_id === house.id)
        ) {
          participatedSports.add(m.sport_id);
        }
      }

      return {
        rank: 0,
        house,
        totalPoints,
        gold,
        silver,
        bronze,
        wins,
        draws,
        losses,
        matchesPlayed,
        sportsParticipated: participatedSports.size,
        sportPoints,
        podiumBonusPoints,
      };
    });

  // Sort: Total Points DESC -> Gold DESC -> Silver DESC -> Wins DESC -> Name ASC
  rows.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.gold !== a.gold) return b.gold - a.gold;
    if (b.silver !== a.silver) return b.silver - a.silver;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return a.house.name.localeCompare(b.house.name);
  });

  return rows.map((row, idx) => ({ ...row, rank: idx + 1 }));
}

/**
 * Calculates a sport-specific (or competition-specific) standings table.
 */
export function calculateSportStandings(params: {
  houses: House[];
  matches: Match[];
  matchResults: MatchResult[];
  housePoints: HousePoint[];
  sportId: string;
  competitionId?: string;
}): SportStandingRow[] {
  const { houses, matches, matchResults, housePoints, sportId, competitionId } = params;
  const resultByMatchId = new Map(matchResults.map((r) => [r.match_id, r]));

  const relevantMatches = matches
    .filter(
      (m) =>
        m.sport_id === sportId &&
        m.status === 'completed' &&
        (!competitionId || m.competition_id === competitionId)
    )
    .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());

  const relevantMatchIds = new Set(relevantMatches.map((m) => m.id));
  const relevantCompIds = new Set(relevantMatches.map((m) => m.competition_id));
  if (competitionId) relevantCompIds.add(competitionId);

  const rows: SportStandingRow[] = houses
    .filter((h) => h.is_active)
    .map((house) => {
      let played = 0;
      let won = 0;
      let drawn = 0;
      let lost = 0;
      const form: ('W' | 'D' | 'L')[] = [];

      for (const m of relevantMatches) {
        if (m.house_a_id !== house.id && m.house_b_id !== house.id) continue;
        played += 1;
        const res = resultByMatchId.get(m.id);
        const winnerId = res?.winner_house_id ?? m.winner_house_id;
        const rType = res?.result_type ?? (winnerId ? 'win' : 'draw');
        if (rType === 'draw' || rType === 'tie') {
          drawn += 1;
          form.push('D');
        } else if (winnerId === house.id) {
          won += 1;
          form.push('W');
        } else if (winnerId) {
          lost += 1;
          form.push('L');
        }
      }

      const points = housePoints
        .filter(
          (hp) =>
            hp.house_id === house.id &&
            ((hp.match_id && relevantMatchIds.has(hp.match_id)) ||
              (!hp.match_id && relevantCompIds.has(hp.competition_id)))
        )
        .reduce((sum, hp) => sum + (Number(hp.points_awarded) || 0), 0);

      return {
        rank: 0,
        house,
        played,
        won,
        drawn,
        lost,
        points,
        form: form.slice(-5),
      };
    });

  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.won !== a.won) return b.won - a.won;
    return a.house.name.localeCompare(b.house.name);
  });

  return rows.map((row, idx) => ({ ...row, rank: idx + 1 }));
}
