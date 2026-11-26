import type { PersonalMatch } from '../types/personal';
import {
  createInitialCricketScore,
  recordCricketBall,
  setCricketPlayers,
} from '../engines/cricket';
import {
  advanceBasketballPeriod,
  createInitialBasketballScore,
  scoreBasketballPoints,
  setBasketballClock,
} from '../engines/basketball';
import {
  createInitialPickleballScore,
  resolvePickleballRally,
} from '../engines/pickleball';
import { computeMatchSummary } from '../engines';

const STORAGE_KEY = 'varamihir_personal_matches_v1';
const CHANNEL_NAME = 'varamihir_personal_realtime_v1';

let channel: BroadcastChannel | null = null;
const listeners = new Set<() => void>();

function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!channel) {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = () => {
      listeners.forEach((fn) => fn());
    };
  }
  return channel;
}

export function createPersonalMatchSeeds(): PersonalMatch[] {
  const now = Date.now();
  const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();
  const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();

  // 1. Live Cricket: 3rd Year vs 4th Year (6 overs, at 1.5 overs mid-over so bowler lock & end-of-over prompt can be tested)
  const thirdYearPlayers = [
    { id: 'pm-3yr-1', name: 'Siddharth Rao', jerseyNumber: 7 },
    { id: 'pm-3yr-2', name: 'Manav Joshi', jerseyNumber: 18 },
    { id: 'pm-3yr-3', name: 'Harshil Patel', jerseyNumber: 45 },
    { id: 'pm-3yr-4', name: 'Nikhil Verma', jerseyNumber: 10 },
    { id: 'pm-3yr-5', name: 'Pranav Kulkarni', jerseyNumber: 23 },
    { id: 'pm-3yr-6', name: 'Tanmay Gupta', jerseyNumber: 99 },
  ];
  const fourthYearPlayers = [
    { id: 'pm-4yr-1', name: 'Raghav Menon', jerseyNumber: 93 },
    { id: 'pm-4yr-2', name: 'Yashwant Singh', jerseyNumber: 33 },
    { id: 'pm-4yr-3', name: 'Karan Malhotra', jerseyNumber: 12 },
    { id: 'pm-4yr-4', name: 'Aditya Tiwari', jerseyNumber: 8 },
    { id: 'pm-4yr-5', name: 'Deepak Nair', jerseyNumber: 21 },
    { id: 'pm-4yr-6', name: 'Saurabh Chauhan', jerseyNumber: 17 },
  ];

  let cricketScore = createInitialCricketScore({
    totalOvers: 6,
    maxWickets: 5,
    ballsPerOver: 6,
    battingFirstSide: 'A',
  });
  cricketScore = setCricketPlayers(cricketScore, {
    striker: { id: thirdYearPlayers[0].id, name: thirdYearPlayers[0].name },
    nonStriker: { id: thirdYearPlayers[1].id, name: thirdYearPlayers[1].name },
    bowler: { id: fourthYearPlayers[0].id, name: fourthYearPlayers[0].name },
  });
  // Over 1 (Raghav Menon bowls)
  cricketScore = recordCricketBall(cricketScore, { runsOffBat: 1 }).score;
  cricketScore = recordCricketBall(cricketScore, { runsOffBat: 4 }).score;
  cricketScore = recordCricketBall(cricketScore, { runsOffBat: 0 }).score;
  cricketScore = recordCricketBall(cricketScore, { runsOffBat: 2 }).score;
  cricketScore = recordCricketBall(cricketScore, { runsOffBat: 6 }).score;
  cricketScore = recordCricketBall(cricketScore, { runsOffBat: 1 }).score;
  // Over 2 (Yashwant Singh bowls 5 legal balls -> 1.5 overs, 1 ball left in over 2)
  cricketScore = setCricketPlayers(cricketScore, {
    bowler: { id: fourthYearPlayers[1].id, name: fourthYearPlayers[1].name },
  });
  cricketScore = recordCricketBall(cricketScore, { runsOffBat: 0 }).score;
  cricketScore = recordCricketBall(cricketScore, { runsOffBat: 4 }).score;
  cricketScore = recordCricketBall(cricketScore, { isWicket: true, dismissalType: 'caught', newBatter: { id: thirdYearPlayers[2].id, name: thirdYearPlayers[2].name } }).score;
  cricketScore = recordCricketBall(cricketScore, { runsOffBat: 2 }).score;
  const lastCricketBall = recordCricketBall(cricketScore, { runsOffBat: 1 });
  cricketScore = lastCricketBall.score;
  const cricketSummary = computeMatchSummary(cricketScore, '3rd Year', '4th Year');

  const cricketMatch: PersonalMatch = {
    id: 'pm-cricket-3v4',
    sportSlug: 'cricket',
    matchType: 'team_vs_team',
    title: 'Evening Friendly · 6 Overs',
    venue: 'Hostel Main Ground',
    status: 'live',
    sideA: {
      name: '3rd Year',
      shortName: '3YR',
      themeColor: '#22C55E',
      players: thirdYearPlayers,
    },
    sideB: {
      name: '4th Year',
      shortName: '4YR',
      themeColor: '#3B82F6',
      players: fourthYearPlayers,
    },
    matchConfig: { totalOvers: 6, maxWickets: 5, ballsPerOver: 6, battingFirstSide: 'A' },
    scoreData: cricketScore,
    currentPeriod: cricketSummary.currentPeriod,
    winnerSide: null,
    resultType: null,
    finalScore: null,
    resultSummary: null,
    events: [
      {
        id: 'pme-cric-1',
        eventType: 'ball',
        summary: lastCricketBall.summary,
        previousScoreData: null,
        previousPeriod: null,
        createdAt: minsAgo(2),
        sequenceNumber: 1,
      },
    ],
    version: 1,
    createdAt: minsAgo(35),
    updatedAt: minsAgo(2),
    finalizedAt: null,
    createdByName: 'Hostel Sports Desk',
  };

  // 2. Live Pickleball 1v1: Aarav Sharma vs Kabir Mehta (7-5 in Game 1)
  const aaravPlayer = { id: 'pm-pb-a1', name: 'Aarav Sharma', jerseyNumber: null };
  const kabirPlayer = { id: 'pm-pb-b1', name: 'Kabir Mehta', jerseyNumber: null };
  let pbScore = createInitialPickleballScore({
    category: 'singles',
    bestOf: 3,
    pointsToWin: 11,
    winByTwo: true,
    scoringMode: 'sideout',
    playersA: [{ playerId: aaravPlayer.id, name: aaravPlayer.name }],
    playersB: [{ playerId: kabirPlayer.id, name: kabirPlayer.name }],
  });
  for (let i = 0; i < 7; i++) {
    pbScore = resolvePickleballRally(pbScore, 'A').score;
  }
  pbScore = resolvePickleballRally(pbScore, 'B').score; // side-out to B
  for (let i = 0; i < 5; i++) {
    pbScore = resolvePickleballRally(pbScore, 'B').score;
  }
  const pbSummary = computeMatchSummary(pbScore, 'Aarav Sharma', 'Kabir Mehta');

  const pickleballMatch: PersonalMatch = {
    id: 'pm-pickleball-1v1',
    sportSlug: 'pickleball',
    matchType: 'player_vs_player',
    title: '1v1 Singles Challenge',
    venue: 'Hostel Pickleball Court',
    status: 'live',
    sideA: {
      name: 'Aarav Sharma',
      shortName: 'AAR',
      themeColor: '#22C55E',
      players: [aaravPlayer],
    },
    sideB: {
      name: 'Kabir Mehta',
      shortName: 'KAB',
      themeColor: '#F59E0B',
      players: [kabirPlayer],
    },
    matchConfig: {
      category: 'singles',
      bestOf: 3,
      pointsToWin: 11,
      winByTwo: true,
      scoringMode: 'sideout',
    },
    scoreData: pbScore,
    currentPeriod: pbSummary.currentPeriod,
    winnerSide: null,
    resultType: null,
    finalScore: null,
    resultSummary: null,
    events: [
      {
        id: 'pme-pb-1',
        eventType: 'rally',
        summary: 'Game 1: Kabir Mehta serving at 5-7',
        previousScoreData: null,
        previousPeriod: null,
        createdAt: minsAgo(1),
        sequenceNumber: 1,
      },
    ],
    version: 1,
    createdAt: minsAgo(20),
    updatedAt: minsAgo(1),
    finalizedAt: null,
    createdByName: 'Aarav Sharma',
  };

  // 3. Completed Basketball: 2nd Year vs 3rd Year (34-31)
  let bbScore = createInitialBasketballScore({ quarters: 4, quarterMinutes: 8 });
  // Q1: 9-7
  bbScore = scoreBasketballPoints(bbScore, 'A', 3).score;
  bbScore = scoreBasketballPoints(bbScore, 'A', 3).score;
  bbScore = scoreBasketballPoints(bbScore, 'A', 3).score;
  bbScore = scoreBasketballPoints(bbScore, 'B', 3).score;
  bbScore = scoreBasketballPoints(bbScore, 'B', 2).score;
  bbScore = scoreBasketballPoints(bbScore, 'B', 2).score;
  bbScore = advanceBasketballPeriod(bbScore).score;
  // Q2: 8-8 (17-15)
  bbScore = scoreBasketballPoints(bbScore, 'A', 3).score;
  bbScore = scoreBasketballPoints(bbScore, 'A', 3).score;
  bbScore = scoreBasketballPoints(bbScore, 'A', 2).score;
  bbScore = scoreBasketballPoints(bbScore, 'B', 3).score;
  bbScore = scoreBasketballPoints(bbScore, 'B', 3).score;
  bbScore = scoreBasketballPoints(bbScore, 'B', 2).score;
  bbScore = advanceBasketballPeriod(bbScore).score;
  // Q3: 9-8 (26-23)
  bbScore = scoreBasketballPoints(bbScore, 'A', 3).score;
  bbScore = scoreBasketballPoints(bbScore, 'A', 3).score;
  bbScore = scoreBasketballPoints(bbScore, 'A', 3).score;
  bbScore = scoreBasketballPoints(bbScore, 'B', 3).score;
  bbScore = scoreBasketballPoints(bbScore, 'B', 3).score;
  bbScore = scoreBasketballPoints(bbScore, 'B', 2).score;
  bbScore = advanceBasketballPeriod(bbScore).score;
  // Q4: 8-8 (34-31)
  bbScore = scoreBasketballPoints(bbScore, 'A', 3).score;
  bbScore = scoreBasketballPoints(bbScore, 'A', 3).score;
  bbScore = scoreBasketballPoints(bbScore, 'A', 2).score;
  bbScore = scoreBasketballPoints(bbScore, 'B', 3).score;
  bbScore = scoreBasketballPoints(bbScore, 'B', 3).score;
  bbScore = scoreBasketballPoints(bbScore, 'B', 2).score;
  bbScore = setBasketballClock(bbScore, { clockSeconds: 0, clockRunning: false });

  const bbMatch: PersonalMatch = {
    id: 'pm-basketball-2v3',
    sportSlug: 'basketball',
    matchType: 'team_vs_team',
    title: 'Batch Pickup Game',
    venue: 'Basketball Court',
    status: 'completed',
    sideA: {
      name: '2nd Year',
      shortName: '2YR',
      themeColor: '#A855F7',
      players: [
        { id: 'pm-2yr-1', name: 'Devansh Kulkarni', jerseyNumber: 5 },
        { id: 'pm-2yr-2', name: 'Ishaan Saxena', jerseyNumber: 11 },
      ],
    },
    sideB: {
      name: '3rd Year',
      shortName: '3YR',
      themeColor: '#22C55E',
      players: [
        { id: 'pm-3yr-b1', name: 'Siddharth Rao', jerseyNumber: 7 },
        { id: 'pm-3yr-b2', name: 'Manav Joshi', jerseyNumber: 18 },
      ],
    },
    matchConfig: { quarters: 4, quarterMinutes: 8 },
    scoreData: bbScore,
    currentPeriod: 'Final',
    winnerSide: 'A',
    resultType: 'win',
    finalScore: '34 - 31',
    resultSummary: '2nd Year won 34-31',
    events: [
      {
        id: 'pme-bb-1',
        eventType: 'finalize',
        summary: 'Finalized: 2nd Year won 34-31',
        previousScoreData: null,
        previousPeriod: 'Q4',
        createdAt: hoursAgo(4),
        sequenceNumber: 1,
      },
    ],
    version: 2,
    createdAt: hoursAgo(5),
    updatedAt: hoursAgo(4),
    finalizedAt: hoursAgo(4),
    createdByName: 'Hostel Sports Desk',
  };

  return [cricketMatch, pickleballMatch, bbMatch];
}

export function loadPersonalMatches(): PersonalMatch[] {
  if (typeof window === 'undefined') return createPersonalMatchSeeds();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as PersonalMatch[];
    }
  } catch {
    // fall through to seed
  }
  const initial = createPersonalMatchSeeds();
  savePersonalMatches(initial);
  return initial;
}

export function savePersonalMatches(matches: PersonalMatch[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(matches));
  } catch {
    // ignore quota errors
  }
  getChannel()?.postMessage({ type: 'personal_db_updated', at: Date.now() });
  listeners.forEach((fn) => fn());
}

export function subscribePersonalMatches(callback: () => void): () => void {
  getChannel();
  listeners.add(callback);
  const storageHandler = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) callback();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', storageHandler);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', storageHandler);
    }
  };
}

export function resetPersonalMatches(): PersonalMatch[] {
  const fresh = createPersonalMatchSeeds();
  savePersonalMatches(fresh);
  return fresh;
}

export function personalUid(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
