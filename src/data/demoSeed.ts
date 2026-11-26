import type {
  Announcement,
  AuditLog,
  Competition,
  House,
  HousePoint,
  Match,
  MatchEvent,
  MatchResult,
  MatchScore,
  MatchUpdater,
  Player,
  PlayerMatchStat,
  Profile,
  Sport,
  Team,
  TeamPlayer,
  Tournament,
} from '../types/database';
import {
  createInitialCricketScore,
  recordCricketBall,
  setCricketPlayers,
  startSecondInnings,
} from '../engines/cricket';
import {
  advanceBasketballPeriod,
  createInitialBasketballScore,
  recordBasketballFoul,
  scoreBasketballPoints,
} from '../engines/basketball';
import { createInitialVolleyballScore, scoreVolleyballPoint } from '../engines/volleyball';
import { createInitialTugOfWarScore, recordTugOfWarRound } from '../engines/tugOfWar';
import { createInitialPickleballScore, scorePickleballPoint } from '../engines/pickleball';
import {
  createInitialFootballScore,
  recordFootballCard,
  recordFootballGoal,
  setFootballClock,
  setFootballPeriod,
} from '../engines/football';
import { buildMatchPointAwards, DEFAULT_POINTS_CONFIG } from '../engines/standings';

export interface LeagueDatabaseSnapshot {
  profiles: Profile[];
  houses: House[];
  players: Player[];
  sports: Sport[];
  tournaments: Tournament[];
  competitions: Competition[];
  teams: Team[];
  teamPlayers: TeamPlayer[];
  matches: Match[];
  matchUpdaters: MatchUpdater[];
  matchScores: MatchScore[];
  matchEvents: MatchEvent[];
  matchResults: MatchResult[];
  housePoints: HousePoint[];
  auditLogs: AuditLog[];
  announcements: Announcement[];
  playerMatchStats: PlayerMatchStat[];
}

export function createDemoSandboxData(): LeagueDatabaseSnapshot {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();
  const hoursFromNow = (h: number) => new Date(now + h * 3600_000).toISOString();

  // Demo Profiles (Clearly labeled sandbox accounts)
  const profiles: Profile[] = [
    {
      id: 'demo-admin-001',
      full_name: 'Arjun Verma (Demo Super Admin)',
      email: 'admin@varamihir.demo',
      role: 'super_admin',
      created_at: hoursAgo(120),
    },
    {
      id: 'demo-scorer-001',
      full_name: 'Rohan Nair (Demo Score Updater)',
      email: 'scorer1@varamihir.demo',
      role: 'score_updater',
      created_at: hoursAgo(110),
    },
    {
      id: 'demo-scorer-002',
      full_name: 'Kabir Mehta (Demo Score Updater)',
      email: 'scorer2@varamihir.demo',
      role: 'score_updater',
      created_at: hoursAgo(105),
    },
  ];

  // 4 Competing Hostel Houses
  const houses: House[] = [
    {
      id: 'house-phoenix',
      name: 'Phoenix House',
      short_name: 'PHX',
      logo_url: null,
      theme_color: '#EF4444',
      description: 'North Wing powerhouse known for explosive cricket batting and relentless court press.',
      is_active: true,
      created_at: hoursAgo(200),
    },
    {
      id: 'house-titans',
      name: 'Titans House',
      short_name: 'TTN',
      logo_url: null,
      theme_color: '#00A3FF',
      description: 'East Block tacticians dominating basketball fast breaks and set-piece football.',
      is_active: true,
      created_at: hoursAgo(200),
    },
    {
      id: 'house-valkyrie',
      name: 'Valkyrie House',
      short_name: 'VLK',
      logo_url: null,
      theme_color: '#F59E0B',
      description: 'South Wing strategists famed for volleyball defense and pickleball precision.',
      is_active: true,
      created_at: hoursAgo(200),
    },
    {
      id: 'house-spartans',
      name: 'Spartans House',
      short_name: 'SPT',
      logo_url: null,
      theme_color: '#10B981',
      description: 'West Block ironclad roster unbeaten in Tug of War and high-stamina sports.',
      is_active: true,
      created_at: hoursAgo(200),
    },
  ];

  // 6 Official HPL Sports
  const sports: Sport[] = [
    {
      id: 'sport-cricket',
      name: 'Cricket',
      slug: 'cricket',
      scoring_configuration: { defaultOvers: 8, maxWickets: 10, ballsPerOver: 6 },
      is_active: true,
    },
    {
      id: 'sport-basketball',
      name: 'Basketball',
      slug: 'basketball',
      scoring_configuration: { quarters: 4, quarterMinutes: 10, overtimeMinutes: 5, shotClockSeconds: 24, enableShotClock: true },
      is_active: true,
    },
    {
      id: 'sport-volleyball',
      name: 'Volleyball',
      slug: 'volleyball',
      scoring_configuration: { bestOf: 3, pointsToWinSet: 25, decidingSetPoints: 15, winByTwo: true },
      is_active: true,
    },
    {
      id: 'sport-tug-of-war',
      name: 'Tug of War',
      slug: 'tug-of-war',
      scoring_configuration: { bestOf: 3 },
      is_active: true,
    },
    {
      id: 'sport-pickleball',
      name: 'Pickleball',
      slug: 'pickleball',
      scoring_configuration: { bestOf: 3, pointsToWin: 11, winByTwo: true, scoringMode: 'sideout' },
      is_active: true,
    },
    {
      id: 'sport-football',
      name: 'Football',
      slug: 'football',
      scoring_configuration: { halfMinutes: 30, extraTimeHalfMinutes: 10, allowPenalties: true },
      is_active: true,
    },
  ];

  // Players (6 per house = 24 players)
  const playerSpecs: [string, string, number][] = [
    ['house-phoenix', 'Aarav Sharma', 7],
    ['house-phoenix', 'Vikram Rao', 18],
    ['house-phoenix', 'Devansh Kulkarni', 23],
    ['house-phoenix', 'Nikhil Joshi', 11],
    ['house-phoenix', 'Siddharth Iyer', 9],
    ['house-phoenix', 'Raghav Menon', 45],

    ['house-titans', 'Ishaan Patel', 10],
    ['house-titans', 'Karan Malhotra', 4],
    ['house-titans', 'Pranav Deshmukh', 30],
    ['house-titans', 'Aditya Sen', 14],
    ['house-titans', 'Yashwant Reddy', 6],
    ['house-titans', 'Rishabh Kapoor', 99],

    ['house-valkyrie', 'Meera Krishnan', 12],
    ['house-valkyrie', 'Ananya Gupta', 5],
    ['house-valkyrie', 'Tanvi Nair', 21],
    ['house-valkyrie', 'Riya Chatterjee', 8],
    ['house-valkyrie', 'Shruti Banerjee', 17],
    ['house-valkyrie', 'Kavya Subramanian', 3],

    ['house-spartans', 'Harshvardhan Singh', 1],
    ['house-spartans', 'Manav Choudhary', 24],
    ['house-spartans', 'Omkar Pawar', 15],
    ['house-spartans', 'Dhruv Bhatia', 88],
    ['house-spartans', 'Samarth Dubey', 2],
    ['house-spartans', 'Varun Gill', 19],
  ];

  const players: Player[] = playerSpecs.map(([houseId, fullName, jersey], idx) => ({
    id: `player-${String(idx + 1).padStart(3, '0')}`,
    profile_id: null,
    house_id: houseId,
    full_name: fullName,
    jersey_number: jersey,
    photo_url: null,
    is_active: true,
    created_at: hoursAgo(180),
  }));

  // Tournaments (Active + Archived Historical Season)
  const tournaments: Tournament[] = [
    {
      id: 'tourn-2026',
      name: 'Varamihir Sports 2026',
      season: 'Season 5 · 2026',
      start_date: '2026-11-20',
      end_date: '2026-12-06',
      status: 'active',
      settings: {
        league_name: 'VARAMIHIR SPORTS',
        league_acronym: 'VS',
        tagline: 'INTER-HOUSE LIVE SCORES',
        default_points: { ...DEFAULT_POINTS_CONFIG },
      },
      created_at: hoursAgo(200),
    },
    {
      id: 'tourn-2025',
      name: 'Varamihir Sports 2025',
      season: 'Season 4 · 2025',
      start_date: '2025-11-10',
      end_date: '2025-11-26',
      status: 'completed',
      settings: {
        league_name: 'VARAMIHIR SPORTS',
        league_acronym: 'VS',
        tagline: 'INTER-HOUSE LIVE SCORES',
        default_points: { ...DEFAULT_POINTS_CONFIG },
      },
      created_at: hoursAgo(8700),
    },
  ];

  // Competitions (7 competitions across the 6 sports — including Pickleball Singles & Doubles)
  const competitions: Competition[] = [
    {
      id: 'comp-cricket',
      tournament_id: 'tourn-2026',
      sport_id: 'sport-cricket',
      name: 'Varamihir T8 Cricket Championship',
      format: 'league',
      points_configuration: { ...DEFAULT_POINTS_CONFIG, win: 15, draw: 7, participation: 3, gold: 30, silver: 20, bronze: 10 },
    },
    {
      id: 'comp-basketball',
      tournament_id: 'tourn-2026',
      sport_id: 'sport-basketball',
      name: 'Varamihir 5v5 Basketball Cup',
      format: 'league',
      points_configuration: { ...DEFAULT_POINTS_CONFIG, win: 12, draw: 6, participation: 2, gold: 25, silver: 15, bronze: 10 },
    },
    {
      id: 'comp-volleyball',
      tournament_id: 'tourn-2026',
      sport_id: 'sport-volleyball',
      name: 'Varamihir Volleyball Classic',
      format: 'league',
      points_configuration: { ...DEFAULT_POINTS_CONFIG, win: 10, draw: 5, participation: 2, gold: 25, silver: 15, bronze: 10 },
    },
    {
      id: 'comp-tug-of-war',
      tournament_id: 'tourn-2026',
      sport_id: 'sport-tug-of-war',
      name: 'Varamihir Tug of War Knockout',
      format: 'knockout',
      points_configuration: { ...DEFAULT_POINTS_CONFIG, win: 10, draw: 5, participation: 2, gold: 25, silver: 15, bronze: 10 },
    },
    {
      id: 'comp-pickleball-singles',
      tournament_id: 'tourn-2026',
      sport_id: 'sport-pickleball',
      name: 'Varamihir Pickleball Singles Open',
      format: 'singles',
      points_configuration: { ...DEFAULT_POINTS_CONFIG, win: 8, draw: 4, participation: 1, gold: 15, silver: 10, bronze: 5 },
    },
    {
      id: 'comp-pickleball-doubles',
      tournament_id: 'tourn-2026',
      sport_id: 'sport-pickleball',
      name: 'Varamihir Pickleball Doubles Cup',
      format: 'doubles',
      points_configuration: { ...DEFAULT_POINTS_CONFIG, win: 8, draw: 4, participation: 1, gold: 15, silver: 10, bronze: 5 },
    },
    {
      id: 'comp-football',
      tournament_id: 'tourn-2026',
      sport_id: 'sport-football',
      name: 'Varamihir 7-a-Side Football League',
      format: 'league',
      points_configuration: { ...DEFAULT_POINTS_CONFIG, win: 15, draw: 7, participation: 3, gold: 30, silver: 20, bronze: 10 },
    },
    // Historical 2025 competition
    {
      id: 'comp-2025-cricket',
      tournament_id: 'tourn-2025',
      sport_id: 'sport-cricket',
      name: 'Varamihir 2025 Cricket Cup',
      format: 'league',
      points_configuration: { ...DEFAULT_POINTS_CONFIG, win: 15, gold: 30, silver: 20, bronze: 10 },
    },
  ];

  // Teams & Rosters
  const teams: Team[] = [];
  const teamPlayers: TeamPlayer[] = [];
  for (const house of houses) {
    const housePlayers = players.filter((p) => p.house_id === house.id);
    for (const sport of sports) {
      const teamId = `team-${house.short_name.toLowerCase()}-${sport.slug}`;
      teams.push({
        id: teamId,
        house_id: house.id,
        sport_id: sport.id,
        team_name: `${house.name} ${sport.name}`,
        tournament_id: 'tourn-2026',
      });
      housePlayers.forEach((pl, idx) => {
        teamPlayers.push({
          id: `tp-${teamId}-${pl.id}`,
          team_id: teamId,
          player_id: pl.id,
          role: idx === 0 ? 'captain' : 'player',
        });
      });
    }
  }

  // ---------------- BUILD REALISTIC ENGINE-DRIVEN MATCH STATES ----------------

  // 1. LIVE CRICKET: Phoenix vs Titans (2nd Innings chase, mid-over 2.5 so bowler lock + end-of-over prompt can be tested immediately!)
  let cricketLive = createInitialCricketScore({ totalOvers: 8, maxWickets: 10, battingFirstSide: 'A' });
  cricketLive = setCricketPlayers(cricketLive, {
    striker: { id: 'player-001', name: 'Aarav Sharma' },
    nonStriker: { id: 'player-002', name: 'Vikram Rao' },
    bowler: { id: 'player-007', name: 'Ishaan Patel' },
  });
  const inn1Overs: { bowler: { id: string; name: string }; balls: number[] }[] = [
    { bowler: { id: 'player-007', name: 'Ishaan Patel' }, balls: [4, 1, 6, 0, 2, 4] },
    { bowler: { id: 'player-011', name: 'Yashwant Reddy' }, balls: [1, 6, 4, 2, 1, 6] },
    { bowler: { id: 'player-007', name: 'Ishaan Patel' }, balls: [4, 0, 2, 6, 4, 1] },
    { bowler: { id: 'player-012', name: 'Rishabh Kapoor' }, balls: [2, 6, 4, 1, 0, 4] },
  ];
  for (const ov of inn1Overs) {
    cricketLive = setCricketPlayers(cricketLive, { bowler: ov.bowler });
    for (const r of ov.balls) {
      cricketLive = recordCricketBall(cricketLive, { runsOffBat: r }).score;
    }
  }
  cricketLive = setCricketPlayers(cricketLive, { bowler: { id: 'player-007', name: 'Ishaan Patel' } });
  cricketLive = recordCricketBall(cricketLive, {
    isWicket: true,
    dismissalType: 'caught',
    newBatter: { id: 'player-003', name: 'Devansh Kulkarni' },
  }).score;
  cricketLive = recordCricketBall(cricketLive, { runsOffBat: 6 }).score;
  cricketLive = startSecondInnings(cricketLive);
  cricketLive = setCricketPlayers(cricketLive, {
    striker: { id: 'player-008', name: 'Karan Malhotra' },
    nonStriker: { id: 'player-009', name: 'Pranav Deshmukh' },
    bowler: { id: 'player-004', name: 'Nikhil Joshi' },
  });
  const inn2Overs: { bowler: { id: string; name: string }; balls: number[] }[] = [
    { bowler: { id: 'player-004', name: 'Nikhil Joshi' }, balls: [4, 2, 0, 6, 1, 4] },
    { bowler: { id: 'player-005', name: 'Siddharth Iyer' }, balls: [1, 4, 6, 2, 1, 0] },
    { bowler: { id: 'player-004', name: 'Nikhil Joshi' }, balls: [4, 6, 1, 2] },
  ];
  for (const ov of inn2Overs) {
    cricketLive = setCricketPlayers(cricketLive, { bowler: ov.bowler });
    for (const r of ov.balls) {
      cricketLive = recordCricketBall(cricketLive, { runsOffBat: r }).score;
    }
  }
  cricketLive = recordCricketBall(cricketLive, { extraType: 'wide', extraRuns: 1 }).score;
  cricketLive = recordCricketBall(cricketLive, {
    isWicket: true,
    dismissalType: 'bowled',
    newBatter: { id: 'player-010', name: 'Aditya Sen' },
  }).score;

  // 2. LIVE BASKETBALL: Valkyrie vs Spartans (Q3 tight clash)
  let bballLive = createInitialBasketballScore({ quarters: 4, quarterMinutes: 10 });
  bballLive = scoreBasketballPoints(bballLive, 'A', 3, { id: 'player-013', name: 'Meera Krishnan' }).score;
  bballLive = scoreBasketballPoints(bballLive, 'B', 2, { id: 'player-019', name: 'Harshvardhan Singh' }).score;
  bballLive = scoreBasketballPoints(bballLive, 'A', 2, { id: 'player-014', name: 'Ananya Gupta' }).score;
  bballLive = scoreBasketballPoints(bballLive, 'B', 3, { id: 'player-020', name: 'Manav Choudhary' }).score;
  bballLive = scoreBasketballPoints(bballLive, 'A', 3, { id: 'player-013', name: 'Meera Krishnan' }).score;
  bballLive = scoreBasketballPoints(bballLive, 'B', 2, { id: 'player-019', name: 'Harshvardhan Singh' }).score;
  bballLive = scoreBasketballPoints(bballLive, 'A', 2, { id: 'player-015', name: 'Tanvi Nair' }).score;
  bballLive = scoreBasketballPoints(bballLive, 'B', 2, { id: 'player-021', name: 'Omkar Pawar' }).score;
  bballLive = advanceBasketballPeriod(bballLive).score; // Q2
  bballLive = scoreBasketballPoints(bballLive, 'A', 3, { id: 'player-013', name: 'Meera Krishnan' }).score;
  bballLive = scoreBasketballPoints(bballLive, 'B', 3, { id: 'player-020', name: 'Manav Choudhary' }).score;
  bballLive = scoreBasketballPoints(bballLive, 'A', 2, { id: 'player-014', name: 'Ananya Gupta' }).score;
  bballLive = scoreBasketballPoints(bballLive, 'B', 2, { id: 'player-019', name: 'Harshvardhan Singh' }).score;
  bballLive = scoreBasketballPoints(bballLive, 'B', 3, { id: 'player-020', name: 'Manav Choudhary' }).score;
  bballLive = scoreBasketballPoints(bballLive, 'A', 2, { id: 'player-015', name: 'Tanvi Nair' }).score;
  bballLive = scoreBasketballPoints(bballLive, 'B', 2, { id: 'player-021', name: 'Omkar Pawar' }).score;
  bballLive = advanceBasketballPeriod(bballLive).score; // Q3
  bballLive = scoreBasketballPoints(bballLive, 'A', 3, { id: 'player-013', name: 'Meera Krishnan' }).score;
  bballLive = scoreBasketballPoints(bballLive, 'B', 2, { id: 'player-019', name: 'Harshvardhan Singh' }).score;
  bballLive = scoreBasketballPoints(bballLive, 'A', 2, { id: 'player-014', name: 'Ananya Gupta' }).score;
  bballLive = recordBasketballFoul(bballLive, 'B', { id: 'player-021', name: 'Omkar Pawar' }).score;
  bballLive = recordBasketballFoul(bballLive, 'A', { id: 'player-015', name: 'Tanvi Nair' }).score;
  bballLive.clockSeconds = 264; // 04:24 remaining

  // 3. LIVE FOOTBALL: Titans vs Phoenix (2nd Half 52')
  let footballLive = createInitialFootballScore({ halfMinutes: 30, extraTimeHalfMinutes: 10 });
  footballLive = setFootballPeriod(footballLive, '1H').score;
  footballLive = setFootballClock(footballLive, { clockSeconds: 14 * 60, clockRunning: false });
  footballLive = recordFootballGoal(footballLive, 'A', {
    playerId: 'player-007',
    playerName: 'Ishaan Patel',
    assistPlayerId: 'player-008',
    assistPlayerName: 'Karan Malhotra',
    minute: 14,
  }).score;
  footballLive = recordFootballCard(footballLive, 'B', 'yellow_card', {
    playerId: 'player-005',
    playerName: 'Siddharth Iyer',
    minute: 23,
  }).score;
  footballLive = setFootballPeriod(footballLive, '2H').score;
  footballLive = setFootballClock(footballLive, { clockSeconds: 41 * 60, clockRunning: false });
  footballLive = recordFootballGoal(footballLive, 'B', {
    playerId: 'player-001',
    playerName: 'Aarav Sharma',
    minute: 41,
  }).score;
  footballLive = setFootballClock(footballLive, { clockSeconds: 52 * 60, clockRunning: false });
  footballLive = recordFootballGoal(footballLive, 'A', {
    playerId: 'player-009',
    playerName: 'Pranav Deshmukh',
    minute: 52,
    isPenalty: true,
  }).score;

  // 4. COMPLETED VOLLEYBALL: Valkyrie defeated Titans 2-1
  let vballDone = createInitialVolleyballScore({ bestOf: 3, pointsToWinSet: 25, decidingSetPoints: 15 });
  for (let i = 0; i < 25; i++) vballDone = scoreVolleyballPoint(vballDone, 'A', { player: { id: 'player-014', name: 'Ananya Gupta' }, pointType: i % 5 === 0 ? 'ace' : 'kill' }).score;
  for (let i = 0; i < 25; i++) vballDone = scoreVolleyballPoint(vballDone, 'B', { player: { id: 'player-010', name: 'Aditya Sen' }, pointType: 'kill' }).score;
  for (let i = 0; i < 15; i++) vballDone = scoreVolleyballPoint(vballDone, 'A', { player: { id: 'player-016', name: 'Riya Chatterjee' }, pointType: 'block' }).score;

  // 5. COMPLETED TUG OF WAR SEMI-FINAL 1: Spartans defeated Phoenix 2-0
  let towSemi1 = createInitialTugOfWarScore({ bestOf: 3 });
  towSemi1 = recordTugOfWarRound(towSemi1, 'A', { durationSeconds: 28, houseName: 'Spartans House' }).score;
  towSemi1 = recordTugOfWarRound(towSemi1, 'A', { durationSeconds: 34, houseName: 'Spartans House' }).score;

  // 6. COMPLETED TUG OF WAR SEMI-FINAL 2: Titans defeated Valkyrie 2-1
  let towSemi2 = createInitialTugOfWarScore({ bestOf: 3 });
  towSemi2 = recordTugOfWarRound(towSemi2, 'A', { durationSeconds: 41, houseName: 'Titans House' }).score;
  towSemi2 = recordTugOfWarRound(towSemi2, 'B', { durationSeconds: 37, houseName: 'Valkyrie House' }).score;
  towSemi2 = recordTugOfWarRound(towSemi2, 'A', { durationSeconds: 29, houseName: 'Titans House' }).score;

  // 7. COMPLETED PICKLEBALL SINGLES: Phoenix defeated Valkyrie 2-0
  let pballSinglesDone = createInitialPickleballScore({
    category: 'singles',
    bestOf: 3,
    pointsToWin: 11,
    winByTwo: true,
    playersA: [{ playerId: 'player-002', name: 'Vikram Rao' }],
    playersB: [{ playerId: 'player-013', name: 'Meera Krishnan' }],
  });
  for (let i = 0; i < 11; i++) pballSinglesDone = scorePickleballPoint(pballSinglesDone, 'A').score;
  for (let i = 0; i < 11; i++) pballSinglesDone = scorePickleballPoint(pballSinglesDone, 'A').score;

  // 8. LIVE PICKLEBALL DOUBLES: Spartans vs Titans (Game 2)
  let pballDoublesLive = createInitialPickleballScore({
    category: 'doubles',
    bestOf: 3,
    pointsToWin: 11,
    winByTwo: true,
    scoringMode: 'sideout',
    playersA: [
      { playerId: 'player-020', name: 'Manav Choudhary' },
      { playerId: 'player-022', name: 'Dhruv Bhatia' },
    ],
    playersB: [
      { playerId: 'player-008', name: 'Karan Malhotra' },
      { playerId: 'player-011', name: 'Yashwant Reddy' },
    ],
  });
  for (let i = 0; i < 11; i++) pballDoublesLive = scorePickleballPoint(pballDoublesLive, 'A').score;
  for (let i = 0; i < 7; i++) pballDoublesLive = scorePickleballPoint(pballDoublesLive, 'B').score;
  for (let i = 0; i < 6; i++) pballDoublesLive = scorePickleballPoint(pballDoublesLive, 'A').score;

  // 9. COMPLETED FOOTBALL: Spartans defeated Valkyrie 3-1
  let footballDone = createInitialFootballScore({ halfMinutes: 30 });
  footballDone = setFootballPeriod(footballDone, '1H').score;
  footballDone = recordFootballGoal(footballDone, 'A', { playerId: 'player-019', playerName: 'Harshvardhan Singh', minute: 12 }).score;
  footballDone = recordFootballGoal(footballDone, 'B', { playerId: 'player-015', playerName: 'Tanvi Nair', minute: 26 }).score;
  footballDone = setFootballPeriod(footballDone, '2H').score;
  footballDone = recordFootballGoal(footballDone, 'A', { playerId: 'player-020', playerName: 'Manav Choudhary', minute: 44 }).score;
  footballDone = recordFootballGoal(footballDone, 'A', { playerId: 'player-019', playerName: 'Harshvardhan Singh', minute: 57 }).score;
  footballDone = setFootballPeriod(footballDone, 'FT').score;

  // 10. COMPLETED CRICKET: Phoenix defeated Spartans
  let cricketDone = createInitialCricketScore({ totalOvers: 8, maxWickets: 10 });
  cricketDone = setCricketPlayers(cricketDone, {
    striker: { id: 'player-001', name: 'Aarav Sharma' },
    nonStriker: { id: 'player-003', name: 'Devansh Kulkarni' },
    bowler: { id: 'player-021', name: 'Omkar Pawar' },
  });
  for (const r of [6, 4, 2, 4, 6, 1, 4, 4, 6, 2, 1, 4]) {
    cricketDone = recordCricketBall(cricketDone, { runsOffBat: r }).score;
  }
  cricketDone = startSecondInnings(cricketDone);
  cricketDone = setCricketPlayers(cricketDone, {
    striker: { id: 'player-019', name: 'Harshvardhan Singh' },
    nonStriker: { id: 'player-023', name: 'Samarth Dubey' },
    bowler: { id: 'player-004', name: 'Nikhil Joshi' },
  });
  for (const r of [4, 1, 2, 4, 6, 0, 2, 4, 1, 4, 2, 1]) {
    cricketDone = recordCricketBall(cricketDone, { runsOffBat: r }).score;
  }
  cricketDone = recordCricketBall(cricketDone, { isWicket: true, dismissalType: 'bowled' }).score;

  // MATCHES
  const matches: Match[] = [
    {
      id: 'match-cricket-live',
      competition_id: 'comp-cricket',
      sport_id: 'sport-cricket',
      house_a_id: 'house-phoenix',
      house_b_id: 'house-titans',
      team_a_id: 'team-phx-cricket',
      team_b_id: 'team-ttn-cricket',
      scheduled_at: hoursAgo(1),
      venue: 'Central Hostel Oval',
      status: 'live',
      winner_house_id: null,
      result_summary: null,
      round_name: 'League Match 4',
      match_config: { totalOvers: 8, maxWickets: 10 },
      version: 12,
    },
    {
      id: 'match-bball-live',
      competition_id: 'comp-basketball',
      sport_id: 'sport-basketball',
      house_a_id: 'house-valkyrie',
      house_b_id: 'house-spartans',
      team_a_id: 'team-vlk-basketball',
      team_b_id: 'team-spt-basketball',
      scheduled_at: hoursAgo(0.8),
      venue: 'Indoor Floodlit Court A',
      status: 'live',
      winner_house_id: null,
      result_summary: null,
      round_name: 'League Match 3',
      match_config: { quarters: 4, quarterMinutes: 10, enableShotClock: true },
      version: 9,
    },
    {
      id: 'match-football-live',
      competition_id: 'comp-football',
      sport_id: 'sport-football',
      house_a_id: 'house-titans',
      house_b_id: 'house-phoenix',
      team_a_id: 'team-ttn-football',
      team_b_id: 'team-phx-football',
      scheduled_at: hoursAgo(0.9),
      venue: 'Hostel Turf Pitch 1',
      status: 'live',
      winner_house_id: null,
      result_summary: null,
      round_name: 'League Match 2',
      match_config: { halfMinutes: 30, extraTimeHalfMinutes: 10 },
      version: 8,
    },
    {
      id: 'match-pball-doubles-live',
      competition_id: 'comp-pickleball-doubles',
      sport_id: 'sport-pickleball',
      house_a_id: 'house-spartans',
      house_b_id: 'house-titans',
      team_a_id: 'team-spt-pickleball',
      team_b_id: 'team-ttn-pickleball',
      scheduled_at: hoursAgo(0.5),
      venue: 'Pickleball Court 2',
      status: 'live',
      winner_house_id: null,
      result_summary: null,
      round_name: 'Doubles Semi-Final',
      match_config: { category: 'doubles', bestOf: 3, pointsToWin: 11, winByTwo: true },
      version: 5,
    },
    // Completed Matches
    {
      id: 'match-vball-done',
      competition_id: 'comp-volleyball',
      sport_id: 'sport-volleyball',
      house_a_id: 'house-valkyrie',
      house_b_id: 'house-titans',
      team_a_id: 'team-vlk-volleyball',
      team_b_id: 'team-ttn-volleyball',
      scheduled_at: hoursAgo(18),
      venue: 'Sand Arena Court 1',
      status: 'completed',
      winner_house_id: 'house-valkyrie',
      result_summary: 'Valkyrie House won 2-1 sets',
      round_name: 'League Match 1',
      match_config: { bestOf: 3, pointsToWinSet: 25, decidingSetPoints: 15 },
      version: 14,
    },
    {
      id: 'match-tow-sf1',
      competition_id: 'comp-tug-of-war',
      sport_id: 'sport-tug-of-war',
      house_a_id: 'house-spartans',
      house_b_id: 'house-phoenix',
      team_a_id: 'team-spt-tug-of-war',
      team_b_id: 'team-phx-tug-of-war',
      scheduled_at: hoursAgo(22),
      venue: 'Hostel Quad Lawn',
      status: 'completed',
      winner_house_id: 'house-spartans',
      result_summary: 'Spartans House won 2-0 rounds',
      round_name: 'Semi-Final',
      bracket_position: 1,
      next_match_id: 'match-tow-final',
      match_config: { bestOf: 3 },
      version: 4,
    },
    {
      id: 'match-tow-sf2',
      competition_id: 'comp-tug-of-war',
      sport_id: 'sport-tug-of-war',
      house_a_id: 'house-titans',
      house_b_id: 'house-valkyrie',
      team_a_id: 'team-ttn-tug-of-war',
      team_b_id: 'team-vlk-tug-of-war',
      scheduled_at: hoursAgo(20),
      venue: 'Hostel Quad Lawn',
      status: 'completed',
      winner_house_id: 'house-titans',
      result_summary: 'Titans House won 2-1 rounds',
      round_name: 'Semi-Final',
      bracket_position: 2,
      next_match_id: 'match-tow-final',
      match_config: { bestOf: 3 },
      version: 5,
    },
    {
      id: 'match-tow-final',
      competition_id: 'comp-tug-of-war',
      sport_id: 'sport-tug-of-war',
      house_a_id: 'house-spartans',
      house_b_id: 'house-titans',
      team_a_id: 'team-spt-tug-of-war',
      team_b_id: 'team-ttn-tug-of-war',
      scheduled_at: hoursFromNow(5),
      venue: 'Hostel Quad Lawn (Center Stage)',
      status: 'scheduled',
      winner_house_id: null,
      result_summary: null,
      round_name: 'Final',
      bracket_position: 1,
      match_config: { bestOf: 3 },
      version: 1,
    },
    {
      id: 'match-pball-singles-done',
      competition_id: 'comp-pickleball-singles',
      sport_id: 'sport-pickleball',
      house_a_id: 'house-phoenix',
      house_b_id: 'house-valkyrie',
      team_a_id: 'team-phx-pickleball',
      team_b_id: 'team-vlk-pickleball',
      scheduled_at: hoursAgo(26),
      venue: 'Pickleball Court 1',
      status: 'completed',
      winner_house_id: 'house-phoenix',
      result_summary: 'Phoenix House won Singles 2-0',
      round_name: 'Singles League 1',
      match_config: { category: 'singles', bestOf: 3, pointsToWin: 11 },
      version: 6,
    },
    {
      id: 'match-football-done',
      competition_id: 'comp-football',
      sport_id: 'sport-football',
      house_a_id: 'house-spartans',
      house_b_id: 'house-valkyrie',
      team_a_id: 'team-spt-football',
      team_b_id: 'team-vlk-football',
      scheduled_at: hoursAgo(30),
      venue: 'Hostel Turf Pitch 1',
      status: 'completed',
      winner_house_id: 'house-spartans',
      result_summary: 'Spartans House won 3-1',
      round_name: 'League Match 1',
      match_config: { halfMinutes: 30 },
      version: 10,
    },
    {
      id: 'match-cricket-done',
      competition_id: 'comp-cricket',
      sport_id: 'sport-cricket',
      house_a_id: 'house-phoenix',
      house_b_id: 'house-spartans',
      team_a_id: 'team-phx-cricket',
      team_b_id: 'team-spt-cricket',
      scheduled_at: hoursAgo(42),
      venue: 'Central Hostel Oval',
      status: 'completed',
      winner_house_id: 'house-phoenix',
      result_summary: 'Phoenix House won by 13 runs',
      round_name: 'Opening Match',
      match_config: { totalOvers: 8, maxWickets: 10 },
      version: 18,
    },
    // Upcoming & Postponed Fixtures
    {
      id: 'match-vball-upcoming',
      competition_id: 'comp-volleyball',
      sport_id: 'sport-volleyball',
      house_a_id: 'house-phoenix',
      house_b_id: 'house-spartans',
      team_a_id: 'team-phx-volleyball',
      team_b_id: 'team-spt-volleyball',
      scheduled_at: hoursFromNow(3),
      venue: 'Sand Arena Court 1',
      status: 'scheduled',
      winner_house_id: null,
      result_summary: null,
      round_name: 'League Match 2',
      match_config: { bestOf: 3, pointsToWinSet: 25, decidingSetPoints: 15 },
      version: 1,
    },
    {
      id: 'match-bball-upcoming',
      competition_id: 'comp-basketball',
      sport_id: 'sport-basketball',
      house_a_id: 'house-phoenix',
      house_b_id: 'house-titans',
      team_a_id: 'team-phx-basketball',
      team_b_id: 'team-ttn-basketball',
      scheduled_at: hoursFromNow(24),
      venue: 'Indoor Floodlit Court A',
      status: 'scheduled',
      winner_house_id: null,
      result_summary: null,
      round_name: 'League Match 4',
      match_config: { quarters: 4, quarterMinutes: 10, enableShotClock: true },
      version: 1,
    },
    {
      id: 'match-cricket-postponed',
      competition_id: 'comp-cricket',
      sport_id: 'sport-cricket',
      house_a_id: 'house-valkyrie',
      house_b_id: 'house-titans',
      team_a_id: 'team-vlk-cricket',
      team_b_id: 'team-ttn-cricket',
      scheduled_at: hoursFromNow(48),
      venue: 'Central Hostel Oval',
      status: 'postponed',
      winner_house_id: null,
      result_summary: 'Rescheduled due to evening floodlight maintenance',
      round_name: 'League Match 5',
      match_config: { totalOvers: 8, maxWickets: 10 },
      version: 2,
    },
  ];

  // Match Updater Assignments
  const matchUpdaters: MatchUpdater[] = [
    { id: 'mu-1', match_id: 'match-cricket-live', updater_user_id: 'demo-scorer-001' },
    { id: 'mu-2', match_id: 'match-bball-live', updater_user_id: 'demo-scorer-001' },
    { id: 'mu-3', match_id: 'match-football-live', updater_user_id: 'demo-scorer-001' },
    { id: 'mu-4', match_id: 'match-pball-doubles-live', updater_user_id: 'demo-scorer-001' },
    { id: 'mu-5', match_id: 'match-tow-final', updater_user_id: 'demo-scorer-001' },
    { id: 'mu-6', match_id: 'match-vball-upcoming', updater_user_id: 'demo-scorer-001' },
    { id: 'mu-7', match_id: 'match-bball-upcoming', updater_user_id: 'demo-scorer-002' },
  ];

  // Match Scores
  const matchScores: MatchScore[] = [
    {
      id: 'ms-cricket-live',
      match_id: 'match-cricket-live',
      score_data: cricketLive,
      current_period: '2nd Inn · 2.5 ov',
      last_updated_at: new Date(now - 25_000).toISOString(),
      updated_by: 'demo-scorer-001',
      version: 12,
    },
    {
      id: 'ms-bball-live',
      match_id: 'match-bball-live',
      score_data: bballLive,
      current_period: 'Q3 · 04:24',
      last_updated_at: new Date(now - 18_000).toISOString(),
      updated_by: 'demo-scorer-001',
      version: 9,
    },
    {
      id: 'ms-football-live',
      match_id: 'match-football-live',
      score_data: footballLive,
      current_period: "2H · 52'",
      last_updated_at: new Date(now - 32_000).toISOString(),
      updated_by: 'demo-scorer-001',
      version: 8,
    },
    {
      id: 'ms-pball-doubles-live',
      match_id: 'match-pball-doubles-live',
      score_data: pballDoublesLive,
      current_period: 'Doubles · Game 2',
      last_updated_at: new Date(now - 40_000).toISOString(),
      updated_by: 'demo-scorer-001',
      version: 5,
    },
    {
      id: 'ms-vball-done',
      match_id: 'match-vball-done',
      score_data: vballDone,
      current_period: 'Final',
      last_updated_at: hoursAgo(17),
      updated_by: 'demo-scorer-001',
      version: 14,
    },
    {
      id: 'ms-tow-sf1',
      match_id: 'match-tow-sf1',
      score_data: towSemi1,
      current_period: 'Final',
      last_updated_at: hoursAgo(21),
      updated_by: 'demo-scorer-001',
      version: 4,
    },
    {
      id: 'ms-tow-sf2',
      match_id: 'match-tow-sf2',
      score_data: towSemi2,
      current_period: 'Final',
      last_updated_at: hoursAgo(19),
      updated_by: 'demo-scorer-002',
      version: 5,
    },
    {
      id: 'ms-pball-singles-done',
      match_id: 'match-pball-singles-done',
      score_data: pballSinglesDone,
      current_period: 'Final',
      last_updated_at: hoursAgo(25),
      updated_by: 'demo-scorer-001',
      version: 6,
    },
    {
      id: 'ms-football-done',
      match_id: 'match-football-done',
      score_data: footballDone,
      current_period: 'Final',
      last_updated_at: hoursAgo(29),
      updated_by: 'demo-scorer-001',
      version: 10,
    },
    {
      id: 'ms-cricket-done',
      match_id: 'match-cricket-done',
      score_data: cricketDone,
      current_period: 'Final',
      last_updated_at: hoursAgo(40),
      updated_by: 'demo-scorer-001',
      version: 18,
    },
  ];

  // Match Events (timeline samples)
  const matchEvents: MatchEvent[] = [
    {
      id: 'me-1',
      match_id: 'match-cricket-live',
      event_type: 'ball',
      event_data: { summary: '2.5 Nikhil Joshi to Karan Malhotra: W (bowled)' },
      sequence_number: 1,
      created_by: 'demo-scorer-001',
      created_at: new Date(now - 25_000).toISOString(),
    },
    {
      id: 'me-2',
      match_id: 'match-football-live',
      event_type: 'goal',
      event_data: { summary: "52' GOAL! Pranav Deshmukh (P)" },
      sequence_number: 1,
      created_by: 'demo-scorer-001',
      created_at: new Date(now - 32_000).toISOString(),
    },
    {
      id: 'me-3',
      match_id: 'match-bball-live',
      event_type: 'score',
      event_data: { summary: 'Q3 · Ananya Gupta Field Goal (+2)' },
      sequence_number: 1,
      created_by: 'demo-scorer-001',
      created_at: new Date(now - 18_000).toISOString(),
    },
  ];

  // Match Results for all completed matches
  const matchResults: MatchResult[] = [
    {
      id: 'mr-vball-done',
      match_id: 'match-vball-done',
      winner_house_id: 'house-valkyrie',
      result_type: 'win',
      final_score: '2-1 (25-0, 0-25, 15-0)',
      finalized_at: hoursAgo(17),
      finalized_by: 'demo-scorer-001',
    },
    {
      id: 'mr-tow-sf1',
      match_id: 'match-tow-sf1',
      winner_house_id: 'house-spartans',
      result_type: 'win',
      final_score: '2 - 0 Rounds',
      finalized_at: hoursAgo(21),
      finalized_by: 'demo-scorer-001',
    },
    {
      id: 'mr-tow-sf2',
      match_id: 'match-tow-sf2',
      winner_house_id: 'house-titans',
      result_type: 'win',
      final_score: '2 - 1 Rounds',
      finalized_at: hoursAgo(19),
      finalized_by: 'demo-scorer-002',
    },
    {
      id: 'mr-pball-singles-done',
      match_id: 'match-pball-singles-done',
      winner_house_id: 'house-phoenix',
      result_type: 'win',
      final_score: '2-0 (11-0, 11-0)',
      finalized_at: hoursAgo(25),
      finalized_by: 'demo-scorer-001',
    },
    {
      id: 'mr-football-done',
      match_id: 'match-football-done',
      winner_house_id: 'house-spartans',
      result_type: 'win',
      final_score: '3 - 1',
      finalized_at: hoursAgo(29),
      finalized_by: 'demo-scorer-001',
    },
    {
      id: 'mr-cricket-done',
      match_id: 'match-cricket-done',
      winner_house_id: 'house-phoenix',
      result_type: 'win',
      final_score: 'PHX 44/0 (2.0) vs SPT 31/1 (2.1)',
      finalized_at: hoursAgo(40),
      finalized_by: 'demo-scorer-001',
    },
  ];

  // Dynamically compute ALL house_points from completed matches using the competition rules!
  const housePoints: HousePoint[] = [];
  let hpSeq = 1;
  for (const res of matchResults) {
    const m = matches.find((x) => x.id === res.match_id);
    const comp = m ? competitions.find((c) => c.id === m.competition_id) : undefined;
    if (!m || !comp) continue;
    const awards = buildMatchPointAwards({
      tournamentId: comp.tournament_id,
      competition: comp,
      match: m,
      winnerHouseId: res.winner_house_id,
      resultType: res.result_type,
      finalScore: res.final_score,
    });
    for (const a of awards) {
      housePoints.push({
        ...a,
        id: `hp-${hpSeq++}`,
        created_at: res.finalized_at,
      });
    }
  }

  // Add 2025 archived tournament podium results for season history view
  housePoints.push(
    {
      id: `hp-${hpSeq++}`,
      tournament_id: 'tourn-2025',
      house_id: 'house-titans',
      competition_id: 'comp-2025-cricket',
      match_id: null,
      points_awarded: 30,
      position: 'gold',
      reason: 'Season 4 (2025) Cricket Champions',
      created_at: hoursAgo(8500),
    },
    {
      id: `hp-${hpSeq++}`,
      tournament_id: 'tourn-2025',
      house_id: 'house-phoenix',
      competition_id: 'comp-2025-cricket',
      match_id: null,
      points_awarded: 20,
      position: 'silver',
      reason: 'Season 4 (2025) Cricket Runners-Up',
      created_at: hoursAgo(8500),
    },
    {
      id: `hp-${hpSeq++}`,
      tournament_id: 'tourn-2025',
      house_id: 'house-spartans',
      competition_id: 'comp-2025-cricket',
      match_id: null,
      points_awarded: 10,
      position: 'bronze',
      reason: 'Season 4 (2025) Cricket 3rd Place',
      created_at: hoursAgo(8500),
    }
  );

  // Synced Player Match Stats from the matches above
  const playerMatchStats: PlayerMatchStat[] = [
    { id: 'pms-1', match_id: 'match-cricket-done', player_id: 'player-001', house_id: 'house-phoenix', sport_id: 'sport-cricket', stats: { runs: 28, balls_faced: 8, fours: 3, sixes: 2 }, updated_at: hoursAgo(40) },
    { id: 'pms-2', match_id: 'match-cricket-done', player_id: 'player-003', house_id: 'house-phoenix', sport_id: 'sport-cricket', stats: { runs: 16, balls_faced: 4, fours: 2, sixes: 1 }, updated_at: hoursAgo(40) },
    { id: 'pms-3', match_id: 'match-cricket-done', player_id: 'player-004', house_id: 'house-phoenix', sport_id: 'sport-cricket', stats: { wickets: 1, balls_bowled: 13, runs_conceded: 31 }, updated_at: hoursAgo(40) },
    { id: 'pms-4', match_id: 'match-cricket-live', player_id: 'player-001', house_id: 'house-phoenix', sport_id: 'sport-cricket', stats: { runs: 42, balls_faced: 14, fours: 4, sixes: 3 }, updated_at: hoursAgo(0.1) },
    { id: 'pms-5', match_id: 'match-cricket-live', player_id: 'player-008', house_id: 'house-titans', sport_id: 'sport-cricket', stats: { runs: 26, balls_faced: 9, fours: 2, sixes: 2 }, updated_at: hoursAgo(0.1) },
    { id: 'pms-6', match_id: 'match-bball-live', player_id: 'player-013', house_id: 'house-valkyrie', sport_id: 'sport-basketball', stats: { points: 12, three_pointers: 4, fouls: 0 }, updated_at: hoursAgo(0.1) },
    { id: 'pms-7', match_id: 'match-bball-live', player_id: 'player-020', house_id: 'house-spartans', sport_id: 'sport-basketball', stats: { points: 9, three_pointers: 3, fouls: 0 }, updated_at: hoursAgo(0.1) },
    { id: 'pms-8', match_id: 'match-bball-live', player_id: 'player-019', house_id: 'house-spartans', sport_id: 'sport-basketball', stats: { points: 8, field_goals: 4, fouls: 0 }, updated_at: hoursAgo(0.1) },
    { id: 'pms-9', match_id: 'match-football-done', player_id: 'player-019', house_id: 'house-spartans', sport_id: 'sport-football', stats: { goals: 2, yellow_cards: 0 }, updated_at: hoursAgo(29) },
    { id: 'pms-10', match_id: 'match-football-done', player_id: 'player-020', house_id: 'house-spartans', sport_id: 'sport-football', stats: { goals: 1 }, updated_at: hoursAgo(29) },
    { id: 'pms-11', match_id: 'match-football-live', player_id: 'player-007', house_id: 'house-titans', sport_id: 'sport-football', stats: { goals: 1 }, updated_at: hoursAgo(0.1) },
    { id: 'pms-12', match_id: 'match-football-live', player_id: 'player-001', house_id: 'house-phoenix', sport_id: 'sport-football', stats: { goals: 1 }, updated_at: hoursAgo(0.1) },
    { id: 'pms-13', match_id: 'match-vball-done', player_id: 'player-014', house_id: 'house-valkyrie', sport_id: 'sport-volleyball', stats: { points: 25, aces: 5, kills: 20, blocks: 0 }, updated_at: hoursAgo(17) },
    { id: 'pms-14', match_id: 'match-vball-done', player_id: 'player-010', house_id: 'house-titans', sport_id: 'sport-volleyball', stats: { points: 25, kills: 25, aces: 0, blocks: 0 }, updated_at: hoursAgo(17) },
    { id: 'pms-15', match_id: 'match-pball-singles-done', player_id: 'player-002', house_id: 'house-phoenix', sport_id: 'sport-pickleball', stats: { pickleball_wins: 1, games_won: 2, points_scored: 22 }, updated_at: hoursAgo(25) },
  ];

  // Audit Logs
  const auditLogs: AuditLog[] = [
    {
      id: 'audit-1',
      user_id: 'demo-scorer-001',
      match_id: 'match-vball-done',
      action: 'finalize_match',
      previous_data: { status: 'live' },
      new_data: { status: 'completed', winner_house_id: 'house-valkyrie', final_score: '2-1' },
      reason: 'Official match finalization',
      created_at: hoursAgo(17),
    },
    {
      id: 'audit-2',
      user_id: 'demo-admin-001',
      match_id: 'match-cricket-postponed',
      action: 'status_change',
      previous_data: { status: 'scheduled' },
      new_data: { status: 'postponed' },
      reason: 'Floodlight tower maintenance scheduled at Central Oval',
      created_at: hoursAgo(6),
    },
  ];

  // Announcements
  const announcements: Announcement[] = [
    {
      id: 'ann-1',
      title: 'Tug of War Grand Final Tonight at 7:30 PM!',
      content:
        'Spartans House faces Titans House on the Hostel Quad Lawn in a Best-of-3 championship showdown. Follow round-by-round live score updates right here on Varamihir Sports.',
      priority: 'urgent',
      created_at: hoursAgo(2),
      created_by: 'demo-admin-001',
      is_published: true,
    },
    {
      id: 'ann-2',
      title: 'Cricket Match 5 Rescheduled',
      content:
        'Valkyrie vs Titans Cricket league match has been moved to tomorrow evening due to floodlight maintenance. All other outdoor fixtures remain on schedule.',
      priority: 'important',
      created_at: hoursAgo(6),
      created_by: 'demo-admin-001',
      is_published: true,
    },
    {
      id: 'ann-3',
      title: 'Welcome to Varamihir Sports Season 5',
      content:
        'Four hostel houses, six sports, one overall championship trophy. Scan the Varamihir Sports QR code on hostel notice boards to follow instant live score updates.',
      priority: 'normal',
      created_at: hoursAgo(48),
      created_by: 'demo-admin-001',
      is_published: true,
    },
  ];

  return {
    profiles,
    houses,
    players,
    sports,
    tournaments,
    competitions,
    teams,
    teamPlayers,
    matches,
    matchUpdaters,
    matchScores,
    matchEvents,
    matchResults,
    housePoints,
    auditLogs,
    announcements,
    playerMatchStats,
  };
}
