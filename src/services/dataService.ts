import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  Announcement,
  Competition,
  CompetitionFormat,
  House,
  LeagueSettings,
  Match,
  MatchStatus,
  Player,
  PointPosition,
  PointsConfiguration,
  Profile,
  ResultType,
  SportSlug,
  Team,
  Tournament,
  TournamentStatus,
  UserRole,
} from '../types/database';
import type { SportScoreData } from '../types/scoring';
import type { LeagueDatabaseSnapshot } from '../data/demoSeed';
import { loadDemoDb, resetDemoDb, saveDemoDb, uid } from '../data/demoStore';
import { buildMatchPointAwards } from '../engines/standings';
import { createInitialScoreForSport } from '../engines';

function assertActorPermission(
  actor: Profile | null,
  requirement: 'super_admin' | 'match_updater',
  db: LeagueDatabaseSnapshot,
  matchId?: string
): Profile {
  if (!actor) throw new Error('Authentication required');
  if (requirement === 'super_admin') {
    if (actor.role !== 'super_admin') {
      throw new Error('Forbidden: Super Admin privileges required.');
    }
    return actor;
  }
  if (actor.role === 'super_admin') return actor;
  if (
    actor.role === 'score_updater' &&
    matchId &&
    db.matchUpdaters.some((mu) => mu.match_id === matchId && mu.updater_user_id === actor.id)
  ) {
    return actor;
  }
  throw new Error('Forbidden: You are not assigned as a score updater for this match.');
}

// ============================================================================
// READ ENTIRE LEAGUE SNAPSHOT
// ============================================================================
export async function fetchLeagueSnapshot(actor: Profile | null): Promise<LeagueDatabaseSnapshot> {
  if (isSupabaseConfigured && supabase) {
    const [
      housesRes,
      playersRes,
      sportsRes,
      tournamentsRes,
      competitionsRes,
      teamsRes,
      teamPlayersRes,
      matchesRes,
      matchScoresRes,
      matchEventsRes,
      matchResultsRes,
      housePointsRes,
      announcementsRes,
      playerStatsRes,
      matchUpdatersRes,
      profilesRes,
      auditLogsRes,
    ] = await Promise.all([
      supabase.from('houses').select('*').order('name'),
      supabase.from('players').select('*').order('full_name'),
      supabase.from('sports').select('*').order('name'),
      supabase.from('tournaments').select('*').order('start_date', { ascending: false }),
      supabase.from('competitions').select('*').order('created_at'),
      supabase.from('teams').select('*').order('team_name'),
      supabase.from('team_players').select('*'),
      supabase.from('matches').select('*').order('scheduled_at', { ascending: true }),
      supabase.from('match_scores').select('*'),
      supabase.from('match_events').select('*').order('sequence_number', { ascending: false }).limit(500),
      supabase.from('match_results').select('*'),
      supabase.from('house_points').select('*'),
      supabase.from('announcements').select('*').order('created_at', { ascending: false }),
      supabase.from('player_match_stats').select('*'),
      actor ? supabase.from('match_updaters').select('*') : Promise.resolve({ data: [], error: null }),
      actor?.role === 'super_admin'
        ? supabase.from('profiles').select('*').order('created_at', { ascending: false })
        : Promise.resolve({ data: actor ? [actor] : [], error: null }),
      actor && (actor.role === 'super_admin' || actor.role === 'score_updater')
        ? supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(200)
        : Promise.resolve({ data: [], error: null }),
    ]);

    const firstError = [
      housesRes.error,
      playersRes.error,
      sportsRes.error,
      tournamentsRes.error,
      competitionsRes.error,
      matchesRes.error,
    ].find(Boolean);
    if (firstError) throw new Error(firstError.message);

    return {
      houses: (housesRes.data ?? []) as House[],
      players: (playersRes.data ?? []) as Player[],
      sports: (sportsRes.data ?? []) as LeagueDatabaseSnapshot['sports'],
      tournaments: (tournamentsRes.data ?? []) as Tournament[],
      competitions: (competitionsRes.data ?? []) as Competition[],
      teams: (teamsRes.data ?? []) as Team[],
      teamPlayers: (teamPlayersRes.data ?? []) as LeagueDatabaseSnapshot['teamPlayers'],
      matches: (matchesRes.data ?? []) as Match[],
      matchScores: (matchScoresRes.data ?? []) as LeagueDatabaseSnapshot['matchScores'],
      matchEvents: (matchEventsRes.data ?? []) as LeagueDatabaseSnapshot['matchEvents'],
      matchResults: (matchResultsRes.data ?? []) as LeagueDatabaseSnapshot['matchResults'],
      housePoints: (housePointsRes.data ?? []) as LeagueDatabaseSnapshot['housePoints'],
      announcements: (announcementsRes.data ?? []) as Announcement[],
      playerMatchStats: (playerStatsRes.data ?? []) as LeagueDatabaseSnapshot['playerMatchStats'],
      matchUpdaters: (matchUpdatersRes.data ?? []) as LeagueDatabaseSnapshot['matchUpdaters'],
      profiles: (profilesRes.data ?? []) as Profile[],
      auditLogs: (auditLogsRes.data ?? []) as LeagueDatabaseSnapshot['auditLogs'],
    };
  }

  return loadDemoDb();
}

// ============================================================================
// SCORE UPDATER & LIVE SCORING MUTATIONS
// ============================================================================
export async function submitScoreUpdate(params: {
  actor: Profile | null;
  matchId: string;
  scoreData: SportScoreData;
  currentPeriod: string;
  eventType: string;
  eventData?: Record<string, unknown>;
  clientEventId: string;
  expectedVersion?: number;
  playerStats?: { player_id: string; house_id: string; stats: Record<string, number> }[];
}): Promise<{ duplicate: boolean; version: number; lastUpdatedAt: string }> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('submit_match_score_update', {
      p_match_id: params.matchId,
      p_score_data: params.scoreData,
      p_current_period: params.currentPeriod,
      p_event_type: params.eventType,
      p_event_data: params.eventData ?? {},
      p_client_event_id: params.clientEventId,
      p_expected_version: params.expectedVersion ?? null,
      p_player_stats: params.playerStats ?? null,
    });
    if (error) throw new Error(error.message);
    return {
      duplicate: Boolean(data?.duplicate),
      version: Number(data?.version ?? 1),
      lastUpdatedAt: String(data?.last_updated_at ?? new Date().toISOString()),
    };
  }

  // Demo Sandbox transactional equivalent
  const db = loadDemoDb();
  const actor = assertActorPermission(params.actor, 'match_updater', db, params.matchId);
  const match = db.matches.find((m) => m.id === params.matchId);
  if (!match) throw new Error('Match not found');
  if (match.status === 'completed' && actor.role !== 'super_admin') {
    throw new Error('Match is finalized. Only a Super Admin can modify finalized matches.');
  }

  // Idempotency check
  if (db.matchEvents.some((e) => e.match_id === params.matchId && e.client_event_id === params.clientEventId)) {
    const existing = db.matchScores.find((s) => s.match_id === params.matchId);
    return {
      duplicate: true,
      version: existing?.version ?? 1,
      lastUpdatedAt: existing?.last_updated_at ?? new Date().toISOString(),
    };
  }

  const existingIdx = db.matchScores.findIndex((s) => s.match_id === params.matchId);
  const existing = existingIdx >= 0 ? db.matchScores[existingIdx] : undefined;

  if (existing && params.expectedVersion !== undefined && existing.version !== params.expectedVersion) {
    throw new Error(
      `Conflict: Match was updated elsewhere (expected v${params.expectedVersion}, current v${existing.version}). Refresh to sync.`
    );
  }

  const nowIso = new Date().toISOString();
  const nextVersion = (existing?.version ?? 0) + 1;

  if (existingIdx >= 0) {
    db.matchScores[existingIdx] = {
      ...existing!,
      score_data: params.scoreData,
      current_period: params.currentPeriod,
      last_updated_at: nowIso,
      updated_by: actor.id,
      version: nextVersion,
    };
  } else {
    db.matchScores.push({
      id: uid('ms'),
      match_id: params.matchId,
      score_data: params.scoreData,
      current_period: params.currentPeriod,
      last_updated_at: nowIso,
      updated_by: actor.id,
      version: nextVersion,
    });
  }

  if (match.status === 'scheduled') {
    match.status = 'live';
    match.version += 1;
  }

  const maxSeq = db.matchEvents
    .filter((e) => e.match_id === params.matchId)
    .reduce((m, e) => Math.max(m, e.sequence_number), 0);

  db.matchEvents.unshift({
    id: uid('me'),
    match_id: params.matchId,
    event_type: params.eventType,
    event_data: {
      payload: params.eventData ?? {},
      summary: String(params.eventData?.summary ?? params.eventType),
      previous_score_data: existing?.score_data ?? null,
      previous_period: existing?.current_period ?? null,
    },
    sequence_number: maxSeq + 1,
    client_event_id: params.clientEventId,
    created_by: actor.id,
    created_at: nowIso,
  });

  if (params.playerStats?.length) {
    for (const st of params.playerStats) {
      const idx = db.playerMatchStats.findIndex(
        (p) => p.match_id === params.matchId && p.player_id === st.player_id
      );
      if (idx >= 0) {
        db.playerMatchStats[idx] = {
          ...db.playerMatchStats[idx],
          stats: st.stats,
          updated_at: nowIso,
        };
      } else {
        db.playerMatchStats.push({
          id: uid('pms'),
          match_id: params.matchId,
          player_id: st.player_id,
          house_id: st.house_id,
          sport_id: match.sport_id,
          stats: st.stats,
          updated_at: nowIso,
        });
      }
    }
  }

  if (params.eventType === 'manual_correction') {
    db.auditLogs.unshift({
      id: uid('audit'),
      user_id: actor.id,
      match_id: params.matchId,
      action: 'score_correction',
      previous_data: (existing?.score_data as unknown as Record<string, unknown>) ?? null,
      new_data: params.scoreData as unknown as Record<string, unknown>,
      reason: String(params.eventData?.reason ?? 'Manual score adjustment'),
      created_at: nowIso,
    });
  }

  saveDemoDb(db);
  return { duplicate: false, version: nextVersion, lastUpdatedAt: nowIso };
}

export async function undoLastMatchEvent(params: {
  actor: Profile | null;
  matchId: string;
  reason?: string;
}): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.rpc('undo_last_match_event', {
      p_match_id: params.matchId,
      p_reason: params.reason ?? 'Undo last score update',
    });
    if (error) throw new Error(error.message);
    return;
  }

  const db = loadDemoDb();
  const actor = assertActorPermission(params.actor, 'match_updater', db, params.matchId);
  const match = db.matches.find((m) => m.id === params.matchId);
  if (!match) throw new Error('Match not found');
  if (match.status === 'completed' && actor.role !== 'super_admin') {
    throw new Error('Cannot undo updates on a finalized match.');
  }

  const matchEvents = db.matchEvents
    .filter((e) => e.match_id === params.matchId)
    .sort((a, b) => b.sequence_number - a.sequence_number);

  const latest = matchEvents[0];
  if (!latest || !latest.event_data?.previous_score_data) {
    throw new Error('No reversible score update available to undo.');
  }

  const scoreIdx = db.matchScores.findIndex((s) => s.match_id === params.matchId);
  if (scoreIdx < 0) throw new Error('Match score record missing');

  const prevSnapshot = db.matchScores[scoreIdx].score_data;
  const restored = latest.event_data.previous_score_data;
  const restoredPeriod = latest.event_data.previous_period ?? 'Live';
  const nowIso = new Date().toISOString();

  db.matchScores[scoreIdx] = {
    ...db.matchScores[scoreIdx],
    score_data: restored,
    current_period: restoredPeriod,
    last_updated_at: nowIso,
    updated_by: actor.id,
    version: db.matchScores[scoreIdx].version + 1,
  };

  db.matchEvents = db.matchEvents.filter((e) => e.id !== latest.id);
  db.auditLogs.unshift({
    id: uid('audit'),
    user_id: actor.id,
    match_id: params.matchId,
    action: 'undo_event',
    previous_data: prevSnapshot as unknown as Record<string, unknown>,
    new_data: restored as unknown as Record<string, unknown>,
    reason: params.reason ?? 'Undo last score update',
    created_at: nowIso,
  });

  saveDemoDb(db);
}

export async function updateMatchStatus(params: {
  actor: Profile | null;
  matchId: string;
  status: MatchStatus;
  reason?: string;
}): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.rpc('update_match_status', {
      p_match_id: params.matchId,
      p_status: params.status,
      p_reason: params.reason ?? '',
    });
    if (error) throw new Error(error.message);
    return;
  }

  const db = loadDemoDb();
  const actor = assertActorPermission(params.actor, 'match_updater', db, params.matchId);
  const match = db.matches.find((m) => m.id === params.matchId);
  if (!match) throw new Error('Match not found');
  if (match.status === 'completed' && actor.role !== 'super_admin') {
    throw new Error('Only Super Admin can change status of a finalized match.');
  }
  const prevStatus = match.status;
  match.status = params.status;
  match.version += 1;

  // Ensure initial match_scores row exists when going live
  if (params.status === 'live' && !db.matchScores.some((s) => s.match_id === match.id)) {
    const sport = db.sports.find((sp) => sp.id === match.sport_id);
    if (sport) {
      const initial = createInitialScoreForSport(sport.slug, match.match_config ?? {});
      db.matchScores.push({
        id: uid('ms'),
        match_id: match.id,
        score_data: initial,
        current_period: 'Live',
        last_updated_at: new Date().toISOString(),
        updated_by: actor.id,
        version: 1,
      });
    }
  }

  db.auditLogs.unshift({
    id: uid('audit'),
    user_id: actor.id,
    match_id: match.id,
    action: 'status_change',
    previous_data: { status: prevStatus },
    new_data: { status: params.status },
    reason: params.reason || `Status changed to ${params.status}`,
    created_at: new Date().toISOString(),
  });
  saveDemoDb(db);
}

export async function finalizeMatchResult(params: {
  actor: Profile | null;
  matchId: string;
  winnerHouseId: string | null;
  resultType: ResultType;
  finalScore: string;
  resultSummary: string;
  scoreData?: SportScoreData;
  currentPeriod?: string;
}): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.rpc('finalize_match_result', {
      p_match_id: params.matchId,
      p_winner_house_id: params.winnerHouseId,
      p_result_type: params.resultType,
      p_final_score: params.finalScore,
      p_result_summary: params.resultSummary,
      p_score_data: params.scoreData ?? null,
      p_current_period: params.currentPeriod ?? 'Final',
    });
    if (error) throw new Error(error.message);
    return;
  }

  const db = loadDemoDb();
  const actor = assertActorPermission(params.actor, 'match_updater', db, params.matchId);
  const match = db.matches.find((m) => m.id === params.matchId);
  if (!match) throw new Error('Match not found');
  if (match.status === 'completed' && actor.role !== 'super_admin') {
    throw new Error('Match already finalized. Contact a Super Admin to amend.');
  }

  const comp = db.competitions.find((c) => c.id === match.competition_id);
  if (!comp) throw new Error('Competition not found');

  const nowIso = new Date().toISOString();
  const prev = { status: match.status, winner_house_id: match.winner_house_id, result_summary: match.result_summary };

  if (params.scoreData) {
    const sIdx = db.matchScores.findIndex((s) => s.match_id === match.id);
    if (sIdx >= 0) {
      db.matchScores[sIdx] = {
        ...db.matchScores[sIdx],
        score_data: params.scoreData,
        current_period: params.currentPeriod ?? 'Final',
        last_updated_at: nowIso,
        updated_by: actor.id,
        version: db.matchScores[sIdx].version + 1,
      };
    } else {
      db.matchScores.push({
        id: uid('ms'),
        match_id: match.id,
        score_data: params.scoreData,
        current_period: params.currentPeriod ?? 'Final',
        last_updated_at: nowIso,
        updated_by: actor.id,
        version: 1,
      });
    }
  }

  const rIdx = db.matchResults.findIndex((r) => r.match_id === match.id);
  const resultRecord = {
    id: rIdx >= 0 ? db.matchResults[rIdx].id : uid('mr'),
    match_id: match.id,
    winner_house_id: params.winnerHouseId,
    result_type: params.resultType,
    final_score: params.finalScore,
    finalized_at: nowIso,
    finalized_by: actor.id,
  };
  if (rIdx >= 0) db.matchResults[rIdx] = resultRecord;
  else db.matchResults.push(resultRecord);

  match.status = 'completed';
  match.winner_house_id = params.winnerHouseId;
  match.result_summary = params.resultSummary;
  match.version += 1;

  // Idempotent points calculation (clear old match points, write exact new ones)
  db.housePoints = db.housePoints.filter((hp) => hp.match_id !== match.id);
  const awards = buildMatchPointAwards({
    tournamentId: comp.tournament_id,
    competition: comp,
    match,
    winnerHouseId: params.winnerHouseId,
    resultType: params.resultType,
    finalScore: params.finalScore,
  });
  for (const a of awards) {
    db.housePoints.push({ ...a, id: uid('hp'), created_at: nowIso });
  }

  db.auditLogs.unshift({
    id: uid('audit'),
    user_id: actor.id,
    match_id: match.id,
    action: 'finalize_match',
    previous_data: prev,
    new_data: {
      status: 'completed',
      winner_house_id: params.winnerHouseId,
      result_type: params.resultType,
      final_score: params.finalScore,
      result_summary: params.resultSummary,
    },
    reason: 'Official match finalization',
    created_at: nowIso,
  });

  saveDemoDb(db);
}

// ============================================================================
// SUPER ADMIN OPERATIONS
// ============================================================================

export async function adminCorrectMatchResult(params: {
  actor: Profile | null;
  matchId: string;
  winnerHouseId: string | null;
  resultType: ResultType;
  finalScore: string;
  resultSummary: string;
  reason: string;
  scoreData?: SportScoreData;
}): Promise<void> {
  if (!params.reason.trim()) {
    throw new Error('A mandatory audit reason is required to edit or reverse a result.');
  }

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.rpc('admin_correct_match_result', {
      p_match_id: params.matchId,
      p_winner_house_id: params.winnerHouseId,
      p_result_type: params.resultType,
      p_final_score: params.finalScore,
      p_result_summary: params.resultSummary,
      p_reason: params.reason.trim(),
      p_score_data: params.scoreData ?? null,
    });
    if (error) throw new Error(error.message);
    return;
  }

  const db = loadDemoDb();
  const actor = assertActorPermission(params.actor, 'super_admin', db);
  const match = db.matches.find((m) => m.id === params.matchId);
  if (!match) throw new Error('Match not found');
  const comp = db.competitions.find((c) => c.id === match.competition_id);
  if (!comp) throw new Error('Competition not found');

  const prevRes = db.matchResults.find((r) => r.match_id === match.id);
  const prevData = {
    winner_house_id: prevRes?.winner_house_id ?? match.winner_house_id,
    result_type: prevRes?.result_type ?? null,
    final_score: prevRes?.final_score ?? null,
    result_summary: match.result_summary,
  };

  const nowIso = new Date().toISOString();
  const rIdx = db.matchResults.findIndex((r) => r.match_id === match.id);
  const updatedResult = {
    id: rIdx >= 0 ? db.matchResults[rIdx].id : uid('mr'),
    match_id: match.id,
    winner_house_id: params.winnerHouseId,
    result_type: params.resultType,
    final_score: params.finalScore,
    finalized_at: nowIso,
    finalized_by: actor.id,
  };
  if (rIdx >= 0) db.matchResults[rIdx] = updatedResult;
  else db.matchResults.push(updatedResult);

  match.status = 'completed';
  match.winner_house_id = params.winnerHouseId;
  match.result_summary = params.resultSummary;
  match.version += 1;

  // Recalculate house points without duplicates
  db.housePoints = db.housePoints.filter((hp) => hp.match_id !== match.id);
  const awards = buildMatchPointAwards({
    tournamentId: comp.tournament_id,
    competition: comp,
    match,
    winnerHouseId: params.winnerHouseId,
    resultType: params.resultType,
    finalScore: params.finalScore,
  });
  for (const a of awards) {
    db.housePoints.push({ ...a, id: uid('hp'), created_at: nowIso });
  }

  db.auditLogs.unshift({
    id: uid('audit'),
    user_id: actor.id,
    match_id: match.id,
    action: 'admin_result_correction',
    previous_data: prevData,
    new_data: {
      winner_house_id: params.winnerHouseId,
      result_type: params.resultType,
      final_score: params.finalScore,
      result_summary: params.resultSummary,
    },
    reason: params.reason.trim(),
    created_at: nowIso,
  });

  saveDemoDb(db);
}

export async function saveHouse(
  actor: Profile | null,
  house: Omit<House, 'id'> & { id?: string }
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    if (house.id) {
      const { error } = await supabase
        .from('houses')
        .update({
          name: house.name,
          short_name: house.short_name.toUpperCase(),
          logo_url: house.logo_url,
          theme_color: house.theme_color,
          description: house.description,
          is_active: house.is_active,
        })
        .eq('id', house.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabase.from('houses').insert({
        name: house.name,
        short_name: house.short_name.toUpperCase(),
        logo_url: house.logo_url,
        theme_color: house.theme_color,
        description: house.description,
        is_active: house.is_active,
      });
      if (error) throw new Error(error.message);
    }
    return;
  }

  const db = loadDemoDb();
  assertActorPermission(actor, 'super_admin', db);
  if (house.id) {
    const idx = db.houses.findIndex((h) => h.id === house.id);
    if (idx >= 0) {
      db.houses[idx] = { ...db.houses[idx], ...house, short_name: house.short_name.toUpperCase() };
    }
  } else {
    db.houses.push({
      id: uid('house'),
      name: house.name,
      short_name: house.short_name.toUpperCase(),
      logo_url: house.logo_url,
      theme_color: house.theme_color,
      description: house.description,
      is_active: house.is_active,
      created_at: new Date().toISOString(),
    });
  }
  saveDemoDb(db);
}

export async function uploadAssetImage(
  bucket: 'house-logos' | 'player-photos',
  file: File
): Promise<string> {
  if (isSupabaseConfigured && supabase) {
    const ext = file.name.split('.').pop() || 'png';
    const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage.from(bucket).upload(path, file, { upsert: true });
    if (error) throw new Error(error.message);
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  }
  // Demo mode: convert to data URL for local preview
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

export async function savePlayer(
  actor: Profile | null,
  player: Omit<Player, 'id'> & { id?: string }
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    if (player.id) {
      const { error } = await supabase
        .from('players')
        .update({
          house_id: player.house_id,
          full_name: player.full_name,
          jersey_number: player.jersey_number,
          photo_url: player.photo_url,
          is_active: player.is_active,
        })
        .eq('id', player.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabase.from('players').insert({
        house_id: player.house_id,
        full_name: player.full_name,
        jersey_number: player.jersey_number,
        photo_url: player.photo_url,
        is_active: player.is_active,
      });
      if (error) throw new Error(error.message);
    }
    return;
  }

  const db = loadDemoDb();
  assertActorPermission(actor, 'super_admin', db);
  if (player.id) {
    const idx = db.players.findIndex((p) => p.id === player.id);
    if (idx >= 0) db.players[idx] = { ...db.players[idx], ...player };
  } else {
    db.players.push({
      id: uid('player'),
      profile_id: null,
      house_id: player.house_id,
      full_name: player.full_name,
      jersey_number: player.jersey_number,
      photo_url: player.photo_url,
      is_active: player.is_active,
      created_at: new Date().toISOString(),
    });
  }
  saveDemoDb(db);
}

export async function createTournament(
  actor: Profile | null,
  payload: {
    name: string;
    season: string;
    start_date: string;
    end_date: string;
    status: TournamentStatus;
    settings: LeagueSettings;
  }
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('tournaments').insert(payload);
    if (error) throw new Error(error.message);
    return;
  }
  const db = loadDemoDb();
  assertActorPermission(actor, 'super_admin', db);
  db.tournaments.unshift({
    id: uid('tourn'),
    ...payload,
    created_at: new Date().toISOString(),
  });
  saveDemoDb(db);
}

export async function updateTournamentSettings(
  actor: Profile | null,
  tournamentId: string,
  updates: Partial<Pick<Tournament, 'name' | 'season' | 'start_date' | 'end_date' | 'status' | 'settings'>>
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('tournaments').update(updates).eq('id', tournamentId);
    if (error) throw new Error(error.message);
    return;
  }
  const db = loadDemoDb();
  assertActorPermission(actor, 'super_admin', db);
  const t = db.tournaments.find((x) => x.id === tournamentId);
  if (t) Object.assign(t, updates);
  saveDemoDb(db);
}

export async function createCompetition(
  actor: Profile | null,
  payload: {
    tournament_id: string;
    sport_id: string;
    name: string;
    format: CompetitionFormat;
    points_configuration: PointsConfiguration;
  }
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('competitions').insert(payload);
    if (error) throw new Error(error.message);
    return;
  }
  const db = loadDemoDb();
  assertActorPermission(actor, 'super_admin', db);
  db.competitions.push({ id: uid('comp'), ...payload, created_at: new Date().toISOString() });
  saveDemoDb(db);
}

export async function updateCompetitionPoints(
  actor: Profile | null,
  competitionId: string,
  pointsConfiguration: PointsConfiguration
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('competitions')
      .update({ points_configuration: pointsConfiguration })
      .eq('id', competitionId);
    if (error) throw new Error(error.message);
    return;
  }
  const db = loadDemoDb();
  assertActorPermission(actor, 'super_admin', db);
  const comp = db.competitions.find((c) => c.id === competitionId);
  if (comp) comp.points_configuration = pointsConfiguration;
  saveDemoDb(db);
}

export async function recalculateTournamentPoints(
  actor: Profile | null,
  tournamentId: string
): Promise<number> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('recalculate_tournament_points', {
      p_tournament_id: tournamentId,
    });
    if (error) throw new Error(error.message);
    return Number(data ?? 0);
  }

  const db = loadDemoDb();
  const admin = assertActorPermission(actor, 'super_admin', db);
  const compMap = new Map(
    db.competitions.filter((c) => c.tournament_id === tournamentId).map((c) => [c.id, c])
  );
  let count = 0;
  const nowIso = new Date().toISOString();

  for (const match of db.matches) {
    const comp = compMap.get(match.competition_id);
    if (!comp || match.status !== 'completed') continue;
    const res = db.matchResults.find((r) => r.match_id === match.id);
    if (!res) continue;

    db.housePoints = db.housePoints.filter((hp) => hp.match_id !== match.id);
    const awards = buildMatchPointAwards({
      tournamentId,
      competition: comp,
      match,
      winnerHouseId: res.winner_house_id,
      resultType: res.result_type,
      finalScore: res.final_score,
    });
    for (const a of awards) {
      db.housePoints.push({ ...a, id: uid('hp'), created_at: nowIso });
    }
    count += 1;
  }

  db.auditLogs.unshift({
    id: uid('audit'),
    user_id: admin.id,
    match_id: null,
    action: 'recalculate_tournament_points',
    previous_data: null,
    new_data: { tournament_id: tournamentId, matches_recalculated: count },
    reason: 'Recalculated standings after points configuration update',
    created_at: nowIso,
  });

  saveDemoDb(db);
  return count;
}

export async function awardCompetitionPlacement(params: {
  actor: Profile | null;
  tournamentId: string;
  competitionId: string;
  houseId: string;
  position: Extract<PointPosition, 'gold' | 'silver' | 'bronze' | 'bonus'>;
  pointsOverride?: number;
  reason: string;
}): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.rpc('award_competition_placement', {
      p_tournament_id: params.tournamentId,
      p_competition_id: params.competitionId,
      p_house_id: params.houseId,
      p_position: params.position,
      p_points_override: params.pointsOverride ?? null,
      p_reason: params.reason,
    });
    if (error) throw new Error(error.message);
    return;
  }

  const db = loadDemoDb();
  const admin = assertActorPermission(params.actor, 'super_admin', db);
  const comp = db.competitions.find((c) => c.id === params.competitionId);
  if (!comp) throw new Error('Competition not found');

  const pts =
    params.pointsOverride ??
    (params.position === 'gold'
      ? comp.points_configuration.gold
      : params.position === 'silver'
        ? comp.points_configuration.silver
        : params.position === 'bronze'
          ? comp.points_configuration.bronze
          : 5);

  if (params.position !== 'bonus') {
    db.housePoints = db.housePoints.filter(
      (hp) =>
        !(
          hp.competition_id === params.competitionId &&
          hp.house_id === params.houseId &&
          hp.position === params.position &&
          hp.match_id === null
        )
    );
  }

  const nowIso = new Date().toISOString();
  db.housePoints.push({
    id: uid('hp'),
    tournament_id: params.tournamentId,
    house_id: params.houseId,
    competition_id: params.competitionId,
    match_id: null,
    points_awarded: pts,
    position: params.position,
    reason: params.reason,
    created_at: nowIso,
  });

  db.auditLogs.unshift({
    id: uid('audit'),
    user_id: admin.id,
    match_id: null,
    action: 'award_placement',
    previous_data: null,
    new_data: {
      competition_id: params.competitionId,
      house_id: params.houseId,
      position: params.position,
      points: pts,
    },
    reason: params.reason,
    created_at: nowIso,
  });

  saveDemoDb(db);
}

export async function createMatchFixture(
  actor: Profile | null,
  payload: {
    competition_id: string;
    sport_id: string;
    sport_slug: SportSlug;
    house_a_id: string;
    house_b_id: string;
    scheduled_at: string;
    venue: string;
    round_name?: string;
    bracket_position?: number | null;
    match_config?: Record<string, unknown>;
  }
): Promise<string> {
  if (payload.house_a_id === payload.house_b_id) {
    throw new Error('House A and House B must be two different houses.');
  }

  const initialScore = createInitialScoreForSport(payload.sport_slug, payload.match_config ?? {});

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('matches')
      .insert({
        competition_id: payload.competition_id,
        sport_id: payload.sport_id,
        house_a_id: payload.house_a_id,
        house_b_id: payload.house_b_id,
        scheduled_at: payload.scheduled_at,
        venue: payload.venue,
        status: 'scheduled',
        round_name: payload.round_name ?? null,
        bracket_position: payload.bracket_position ?? null,
        match_config: payload.match_config ?? {},
      })
      .select('id')
      .single();
    if (error) throw new Error(error.message);

    await supabase.from('match_scores').insert({
      match_id: data.id,
      score_data: initialScore,
      current_period: 'Pre-Match',
      version: 1,
    });
    return data.id;
  }

  const db = loadDemoDb();
  assertActorPermission(actor, 'super_admin', db);
  const newId = uid('match');
  db.matches.push({
    id: newId,
    competition_id: payload.competition_id,
    sport_id: payload.sport_id,
    house_a_id: payload.house_a_id,
    house_b_id: payload.house_b_id,
    team_a_id: null,
    team_b_id: null,
    scheduled_at: payload.scheduled_at,
    venue: payload.venue,
    status: 'scheduled',
    winner_house_id: null,
    result_summary: null,
    round_name: payload.round_name ?? null,
    bracket_position: payload.bracket_position ?? null,
    match_config: payload.match_config ?? {},
    version: 1,
    created_at: new Date().toISOString(),
  });
  db.matchScores.push({
    id: uid('ms'),
    match_id: newId,
    score_data: initialScore,
    current_period: 'Pre-Match',
    last_updated_at: new Date().toISOString(),
    updated_by: actor?.id ?? null,
    version: 1,
  });
  saveDemoDb(db);
  return newId;
}

export async function assignMatchUpdater(
  actor: Profile | null,
  matchId: string,
  updaterUserId: string
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('match_updaters')
      .upsert({ match_id: matchId, updater_user_id: updaterUserId }, { onConflict: 'match_id,updater_user_id' });
    if (error) throw new Error(error.message);
    return;
  }
  const db = loadDemoDb();
  assertActorPermission(actor, 'super_admin', db);
  if (!db.matchUpdaters.some((mu) => mu.match_id === matchId && mu.updater_user_id === updaterUserId)) {
    db.matchUpdaters.push({
      id: uid('mu'),
      match_id: matchId,
      updater_user_id: updaterUserId,
      assigned_at: new Date().toISOString(),
    });
    saveDemoDb(db);
  }
}

export async function removeMatchUpdater(
  actor: Profile | null,
  matchId: string,
  updaterUserId: string
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('match_updaters')
      .delete()
      .eq('match_id', matchId)
      .eq('updater_user_id', updaterUserId);
    if (error) throw new Error(error.message);
    return;
  }
  const db = loadDemoDb();
  assertActorPermission(actor, 'super_admin', db);
  db.matchUpdaters = db.matchUpdaters.filter(
    (mu) => !(mu.match_id === matchId && mu.updater_user_id === updaterUserId)
  );
  saveDemoDb(db);
}

export async function updateUserRole(
  actor: Profile | null,
  targetUserId: string,
  role: UserRole
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('profiles').update({ role }).eq('id', targetUserId);
    if (error) throw new Error(error.message);
    return;
  }
  const db = loadDemoDb();
  assertActorPermission(actor, 'super_admin', db);
  const p = db.profiles.find((u) => u.id === targetUserId);
  if (p) {
    p.role = role;
    saveDemoDb(db);
  }
}

export async function saveAnnouncement(
  actor: Profile | null,
  ann: {
    id?: string;
    title: string;
    content: string;
    priority: 'normal' | 'important' | 'urgent';
    is_published: boolean;
  }
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    if (ann.id) {
      const { error } = await supabase
        .from('announcements')
        .update({
          title: ann.title,
          content: ann.content,
          priority: ann.priority,
          is_published: ann.is_published,
        })
        .eq('id', ann.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabase.from('announcements').insert({
        title: ann.title,
        content: ann.content,
        priority: ann.priority,
        is_published: ann.is_published,
        created_by: actor?.id ?? null,
      });
      if (error) throw new Error(error.message);
    }
    return;
  }

  const db = loadDemoDb();
  const admin = assertActorPermission(actor, 'super_admin', db);
  if (ann.id) {
    const idx = db.announcements.findIndex((a) => a.id === ann.id);
    if (idx >= 0) db.announcements[idx] = { ...db.announcements[idx], ...ann };
  } else {
    db.announcements.unshift({
      id: uid('ann'),
      title: ann.title,
      content: ann.content,
      priority: ann.priority,
      is_published: ann.is_published,
      created_by: admin.id,
      created_at: new Date().toISOString(),
    });
  }
  saveDemoDb(db);
}

export async function deleteAnnouncement(actor: Profile | null, id: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('announcements').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }
  const db = loadDemoDb();
  assertActorPermission(actor, 'super_admin', db);
  db.announcements = db.announcements.filter((a) => a.id !== id);
  saveDemoDb(db);
}

export async function resetDemoSandbox(): Promise<void> {
  if (isSupabaseConfigured) return;
  resetDemoDb();
}
