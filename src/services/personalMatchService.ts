import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Profile, SportSlug } from '../types/database';
import type {
  PersonalMatch,
  PersonalMatchType,
  PersonalPlayer,
  PersonalSide,
} from '../types/personal';
import { generateShortTag } from '../types/personal';
import type { PickleballParticipant, Side, SportScoreData } from '../types/scoring';
import {
  loadPersonalMatches,
  personalUid,
  savePersonalMatches,
} from '../data/personalMatchStore';
import { computeMatchSummary, createInitialScoreForSport } from '../engines';
import { setCricketPlayers } from '../engines/cricket';

function assertRegularGamePermission(
  actor: Profile | null,
  requirement: 'super_admin' | 'scorer'
): Profile {
  if (!actor) {
    throw new Error('Authentication required.');
  }
  if (requirement === 'super_admin') {
    if (actor.role !== 'super_admin') {
      throw new Error('Forbidden: Only Super Admin can create, delete, or reopen regular games.');
    }
    return actor;
  }
  if (actor.role !== 'super_admin' && actor.role !== 'score_updater') {
    throw new Error('Forbidden: Score Updater or Super Admin access required to score regular games.');
  }
  return actor;
}

export interface CreatePersonalMatchInput {
  sportSlug: SportSlug;
  matchType: PersonalMatchType;
  title?: string;
  venue?: string;
  sideAName: string;
  sideAShortName?: string;
  sideAColor?: string;
  sideAPlayers?: string[];
  sideBName: string;
  sideBShortName?: string;
  sideBColor?: string;
  sideBPlayers?: string[];
  matchConfig?: Record<string, unknown>;
  createdByName?: string | null;
}

interface PersonalMatchRow {
  id: string;
  sport_slug: SportSlug;
  match_type: PersonalMatchType;
  title: string;
  venue: string;
  status: 'live' | 'completed';
  side_a: PersonalSide;
  side_b: PersonalSide;
  match_config: Record<string, unknown>;
  score_data: SportScoreData;
  current_period: string;
  winner_side: Side | null;
  result_type: PersonalMatch['resultType'];
  final_score: string | null;
  result_summary: string | null;
  events: PersonalMatch['events'];
  version: number;
  created_by_name?: string | null;
  created_at: string;
  updated_at: string;
  finalized_at: string | null;
}

function rowToMatch(row: PersonalMatchRow): PersonalMatch {
  return {
    id: row.id,
    sportSlug: row.sport_slug,
    matchType: row.match_type,
    title: row.title,
    venue: row.venue,
    status: row.status,
    sideA: row.side_a,
    sideB: row.side_b,
    matchConfig: row.match_config ?? {},
    scoreData: row.score_data,
    currentPeriod: row.current_period,
    winnerSide: row.winner_side,
    resultType: row.result_type,
    finalScore: row.final_score,
    resultSummary: row.result_summary,
    events: Array.isArray(row.events) ? row.events : [],
    version: row.version ?? 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    finalizedAt: row.finalized_at,
    createdByName: row.created_by_name ?? null,
  };
}

function matchToRow(m: PersonalMatch): PersonalMatchRow {
  return {
    id: m.id,
    sport_slug: m.sportSlug,
    match_type: m.matchType,
    title: m.title,
    venue: m.venue,
    status: m.status,
    side_a: m.sideA,
    side_b: m.sideB,
    match_config: m.matchConfig,
    score_data: m.scoreData,
    current_period: m.currentPeriod,
    winner_side: m.winnerSide,
    result_type: m.resultType,
    final_score: m.finalScore,
    result_summary: m.resultSummary,
    events: m.events,
    version: m.version,
    created_by_name: m.createdByName ?? null,
    created_at: m.createdAt,
    updated_at: m.updatedAt,
    finalized_at: m.finalizedAt,
  };
}

async function persistPersonalMatchToRemote(match: PersonalMatch): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  try {
    await supabase.from('personal_matches').upsert(matchToRow(match));
  } catch {
    // Graceful fallback to local sandbox if 005_personal_matches migration hasn't been applied
  }
}

export async function fetchPersonalMatches(): Promise<PersonalMatch[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('personal_matches')
        .select('*')
        .order('updated_at', { ascending: false });
      if (!error && data) {
        return (data as PersonalMatchRow[]).map(rowToMatch);
      }
    } catch {
      // Fallback to local personal match store
    }
  }
  return loadPersonalMatches().sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

function buildPlayersList(names: string[] | undefined, prefix: string): PersonalPlayer[] {
  const seen = new Set<string>();
  const out: PersonalPlayer[] = [];
  for (const raw of names ?? []) {
    const clean = raw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: personalUid(prefix),
      name: clean,
      jerseyNumber: null,
    });
  }
  return out;
}

export async function createPersonalMatch(
  actor: Profile | null,
  input: CreatePersonalMatchInput
): Promise<PersonalMatch> {
  assertRegularGamePermission(actor, 'super_admin');
  const sideAName = input.sideAName.trim();
  const sideBName = input.sideBName.trim();
  if (!sideAName || !sideBName) {
    throw new Error('Please enter names for both sides / players.');
  }
  if (sideAName.toLowerCase() === sideBName.toLowerCase()) {
    throw new Error('Side A and Side B must have different names.');
  }

  let playersA = buildPlayersList(input.sideAPlayers, 'pmp-a');
  let playersB = buildPlayersList(input.sideBPlayers, 'pmp-b');
  const effectiveConfig: Record<string, unknown> = { ...(input.matchConfig ?? {}) };

  // Pickleball singles/doubles auto-lineup hydration
  if (input.sportSlug === 'pickleball') {
    const category =
      effectiveConfig.category === 'doubles' || input.matchType === 'doubles'
        ? 'doubles'
        : 'singles';
    effectiveConfig.category = category;

    if (category === 'singles') {
      if (playersA.length === 0) {
        playersA = [{ id: personalUid('pmp-a'), name: sideAName, jerseyNumber: null }];
      }
      if (playersB.length === 0) {
        playersB = [{ id: personalUid('pmp-b'), name: sideBName, jerseyNumber: null }];
      }
    }
    effectiveConfig.playersA = playersA.map<PickleballParticipant>((p) => ({
      playerId: p.id,
      name: p.name,
    }));
    effectiveConfig.playersB = playersB.map<PickleballParticipant>((p) => ({
      playerId: p.id,
      name: p.name,
    }));
  }

  // Cricket auto-populate default players if left empty so scorer is immediately unblocked
  if (input.sportSlug === 'cricket') {
    if (playersA.length === 0) {
      playersA = Array.from({ length: 6 }, (_, i) => ({
        id: personalUid('pmp-a'),
        name: `${sideAName} P${i + 1}`,
        jerseyNumber: i + 1,
      }));
    }
    if (playersB.length === 0) {
      playersB = Array.from({ length: 6 }, (_, i) => ({
        id: personalUid('pmp-b'),
        name: `${sideBName} P${i + 1}`,
        jerseyNumber: i + 1,
      }));
    }
  }

  let scoreData = createInitialScoreForSport(input.sportSlug, effectiveConfig);

  // Set opening striker, non-striker & bowler for Cricket based on battingFirstSide
  if (scoreData.sport === 'cricket') {
    const batFirst: Side = scoreData.innings[0]?.battingSide ?? 'A';
    const batRoster = batFirst === 'A' ? playersA : playersB;
    const bowlRoster = batFirst === 'A' ? playersB : playersA;
    if (batRoster.length >= 2 && bowlRoster.length >= 1) {
      scoreData = setCricketPlayers(scoreData, {
        striker: { id: batRoster[0].id, name: batRoster[0].name },
        nonStriker: { id: batRoster[1].id, name: batRoster[1].name },
        bowler: { id: bowlRoster[0].id, name: bowlRoster[0].name },
      });
    }
  }

  const nowIso = new Date().toISOString();
  const initialSummary = computeMatchSummary(scoreData, sideAName, sideBName);
  const match: PersonalMatch = {
    id: personalUid('pm'),
    sportSlug: input.sportSlug,
    matchType: input.matchType,
    title:
      input.title?.trim() ||
      (input.matchType === 'player_vs_player'
        ? '1v1 Match'
        : input.matchType === 'doubles'
          ? '2v2 Doubles Match'
          : 'Casual Match'),
    venue: input.venue?.trim() || 'Hostel Arena',
    status: 'live',
    sideA: {
      name: sideAName,
      shortName: (input.sideAShortName?.trim() || generateShortTag(sideAName, 'P1')).toUpperCase(),
      themeColor: input.sideAColor || '#22C55E',
      players: playersA,
    },
    sideB: {
      name: sideBName,
      shortName: (input.sideBShortName?.trim() || generateShortTag(sideBName, 'P2')).toUpperCase(),
      themeColor: input.sideBColor || '#3B82F6',
      players: playersB,
    },
    matchConfig: effectiveConfig,
    scoreData,
    currentPeriod: initialSummary.currentPeriod,
    winnerSide: null,
    resultType: null,
    finalScore: null,
    resultSummary: null,
    events: [],
    version: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
    finalizedAt: null,
    createdByName: input.createdByName ?? null,
  };

  if (isSupabaseConfigured && supabase) {
    try {
      const { error } = await supabase.from('personal_matches').insert(matchToRow(match));
      if (!error) return match;
    } catch {
      // Fallback to local store
    }
  }

  const all = loadPersonalMatches();
  all.unshift(match);
  savePersonalMatches(all);
  return match;
}

async function getPersonalMatchById(matchId: string): Promise<{
  match: PersonalMatch;
  all: PersonalMatch[];
  idx: number;
}> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('personal_matches')
        .select('*')
        .eq('id', matchId)
        .single();
      if (!error && data) {
        const match = rowToMatch(data as PersonalMatchRow);
        return { match, all: [match], idx: 0 };
      }
    } catch {
      // Fallback to local
    }
  }
  const all = loadPersonalMatches();
  const idx = all.findIndex((m) => m.id === matchId);
  if (idx < 0) throw new Error('Personal match not found');
  return { match: all[idx], all, idx };
}

async function saveUpdatedPersonalMatch(
  match: PersonalMatch,
  all: PersonalMatch[],
  idx: number
): Promise<PersonalMatch> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { error } = await supabase
        .from('personal_matches')
        .update(matchToRow(match))
        .eq('id', match.id);
      if (!error) return match;
    } catch {
      // Fallback to local store
    }
  }
  const nextList = [...all];
  nextList[idx] = match;
  savePersonalMatches(nextList);
  await persistPersonalMatchToRemote(match);
  return match;
}

export async function commitPersonalScoreUpdate(params: {
  actor: Profile | null;
  matchId: string;
  scoreData: SportScoreData;
  eventType: string;
  summary: string;
  extraData?: Record<string, unknown>;
}): Promise<PersonalMatch> {
  const verifiedActor = assertRegularGamePermission(params.actor, 'scorer');
  const { match, all, idx } = await getPersonalMatchById(params.matchId);
  if (match.status === 'completed' && verifiedActor.role !== 'super_admin') {
    throw new Error('Match is finalized. Only Super Admin can modify finalized games.');
  }
  const nowIso = new Date().toISOString();
  const nextComputed = computeMatchSummary(
    params.scoreData,
    match.sideA.name,
    match.sideB.name
  );
  const nextSeq =
    match.events.reduce((max, e) => Math.max(max, e.sequenceNumber), 0) + 1;

  const updated: PersonalMatch = {
    ...match,
    scoreData: params.scoreData,
    currentPeriod: nextComputed.currentPeriod,
    events: [
      {
        id: personalUid('pme'),
        eventType: params.eventType,
        summary: params.summary || params.eventType,
        previousScoreData: match.scoreData,
        previousPeriod: match.currentPeriod,
        createdAt: nowIso,
        sequenceNumber: nextSeq,
      },
      ...match.events,
    ],
    version: match.version + 1,
    updatedAt: nowIso,
  };

  return saveUpdatedPersonalMatch(updated, all, idx);
}

export async function undoPersonalMatchEvent(
  actor: Profile | null,
  matchId: string
): Promise<PersonalMatch> {
  const verifiedActor = assertRegularGamePermission(actor, 'scorer');
  const { match, all, idx } = await getPersonalMatchById(matchId);
  if (match.status === 'completed' && verifiedActor.role !== 'super_admin') {
    throw new Error('Match is finalized. Only Super Admin can modify finalized games.');
  }
  const latest = [...match.events].sort((a, b) => b.sequenceNumber - a.sequenceNumber)[0];
  if (!latest || !latest.previousScoreData) {
    throw new Error('No reversible score update available to undo.');
  }

  const nowIso = new Date().toISOString();
  const updated: PersonalMatch = {
    ...match,
    scoreData: latest.previousScoreData,
    currentPeriod: latest.previousPeriod ?? 'Live',
    events: match.events.filter((e) => e.id !== latest.id),
    version: match.version + 1,
    updatedAt: nowIso,
  };

  return saveUpdatedPersonalMatch(updated, all, idx);
}

export async function addPersonalMatchPlayer(
  actor: Profile | null,
  matchId: string,
  side: Side,
  playerName: string
): Promise<PersonalMatch> {
  const verifiedActor = assertRegularGamePermission(actor, 'scorer');
  const cleanName = playerName.trim();
  if (!cleanName) {
    throw new Error('Player name cannot be empty.');
  }

  const { match, all, idx } = await getPersonalMatchById(matchId);
  if (match.status === 'completed' && verifiedActor.role !== 'super_admin') {
    throw new Error('Match is finalized. Only Super Admin can modify finalized games.');
  }
  const targetSide = side === 'A' ? match.sideA : match.sideB;
  if (targetSide.players.some((p) => p.name.toLowerCase() === cleanName.toLowerCase())) {
    throw new Error(`${cleanName} is already on ${targetSide.name}'s roster.`);
  }

  const newPlayer: PersonalPlayer = {
    id: personalUid(side === 'A' ? 'pmp-a' : 'pmp-b'),
    name: cleanName,
    jerseyNumber: null,
  };

  const nowIso = new Date().toISOString();
  const updated: PersonalMatch = {
    ...match,
    sideA:
      side === 'A'
        ? { ...match.sideA, players: [...match.sideA.players, newPlayer] }
        : match.sideA,
    sideB:
      side === 'B'
        ? { ...match.sideB, players: [...match.sideB.players, newPlayer] }
        : match.sideB,
    version: match.version + 1,
    updatedAt: nowIso,
  };

  return saveUpdatedPersonalMatch(updated, all, idx);
}

export async function finalizePersonalMatch(params: {
  actor: Profile | null;
  matchId: string;
  resultSummaryOverride?: string;
}): Promise<PersonalMatch> {
  const verifiedActor = assertRegularGamePermission(params.actor, 'scorer');
  const { match, all, idx } = await getPersonalMatchById(params.matchId);
  if (match.status === 'completed' && verifiedActor.role !== 'super_admin') {
    throw new Error('Match is finalized. Only Super Admin can modify finalized games.');
  }
  const summary = computeMatchSummary(match.scoreData, match.sideA.name, match.sideB.name);
  const nowIso = new Date().toISOString();
  const finalText = params.resultSummaryOverride?.trim() || summary.resultSummary;

  // Personal matches NEVER write to tournament housePoints, matches, or standings!
  const updated: PersonalMatch = {
    ...match,
    status: 'completed',
    currentPeriod: 'Final',
    winnerSide: summary.winnerSide,
    resultType: summary.resultType,
    finalScore: summary.finalScore,
    resultSummary: finalText,
    events: [
      {
        id: personalUid('pme'),
        eventType: 'finalize',
        summary: `Finalized: ${finalText}`,
        previousScoreData: match.scoreData,
        previousPeriod: match.currentPeriod,
        createdAt: nowIso,
        sequenceNumber:
          match.events.reduce((max, e) => Math.max(max, e.sequenceNumber), 0) + 1,
      },
      ...match.events,
    ],
    version: match.version + 1,
    updatedAt: nowIso,
    finalizedAt: nowIso,
  };

  return saveUpdatedPersonalMatch(updated, all, idx);
}

export async function reopenPersonalMatch(
  actor: Profile | null,
  matchId: string
): Promise<PersonalMatch> {
  assertRegularGamePermission(actor, 'super_admin');
  const { match, all, idx } = await getPersonalMatchById(matchId);
  const computed = computeMatchSummary(match.scoreData, match.sideA.name, match.sideB.name);
  const nowIso = new Date().toISOString();

  const updated: PersonalMatch = {
    ...match,
    status: 'live',
    currentPeriod: computed.currentPeriod === 'Final' ? 'Live' : computed.currentPeriod,
    finalizedAt: null,
    version: match.version + 1,
    updatedAt: nowIso,
  };

  return saveUpdatedPersonalMatch(updated, all, idx);
}

export async function deletePersonalMatch(
  actor: Profile | null,
  matchId: string
): Promise<void> {
  assertRegularGamePermission(actor, 'super_admin');
  if (isSupabaseConfigured && supabase) {
    try {
      const { error } = await supabase.from('personal_matches').delete().eq('id', matchId);
      if (!error) return;
    } catch {
      // Fallback to local store
    }
  }
  const all = loadPersonalMatches().filter((m) => m.id !== matchId);
  savePersonalMatches(all);
}
