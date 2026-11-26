import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { EnrichedMatch, Tournament } from '../types/database';
import type { PersonalMatch } from '../types/personal';
import type { LeagueDatabaseSnapshot } from '../data/demoSeed';
import { subscribeDemoDb } from '../data/demoStore';
import { subscribePersonalMatches } from '../data/personalMatchStore';
import { fetchLeagueSnapshot } from '../services/dataService';
import { fetchPersonalMatches } from '../services/personalMatchService';
import { useAuth } from './AuthContext';
import { calculateOverallStandings, type OverallStandingRow } from '../engines/standings';

export type ConnectionState = 'connected' | 'connecting' | 'offline' | 'demo';

interface LeagueContextValue {
  data: LeagueDatabaseSnapshot;
  loading: boolean;
  error: string | null;
  connectionState: ConnectionState;
  lastSyncedAt: string | null;
  isDemoMode: boolean;
  activeTournamentId: string;
  setActiveTournamentId: (id: string) => void;
  activeTournament: Tournament | undefined;
  enrichedMatches: EnrichedMatch[];
  liveMatches: EnrichedMatch[];
  overallStandings: OverallStandingRow[];
  personalMatches: PersonalMatch[];
  livePersonalMatches: PersonalMatch[];
  refreshPersonalMatches: () => Promise<void>;
  refresh: () => Promise<void>;
}

const EMPTY_SNAPSHOT: LeagueDatabaseSnapshot = {
  profiles: [],
  houses: [],
  players: [],
  sports: [],
  tournaments: [],
  competitions: [],
  teams: [],
  teamPlayers: [],
  matches: [],
  matchUpdaters: [],
  matchScores: [],
  matchEvents: [],
  matchResults: [],
  housePoints: [],
  auditLogs: [],
  announcements: [],
  playerMatchStats: [],
};

const LeagueContext = createContext<LeagueContextValue | null>(null);

export function LeagueProvider({ children }: { children: React.ReactNode }) {
  const { profile } = useAuth();
  const [data, setData] = useState<LeagueDatabaseSnapshot>(EMPTY_SNAPSHOT);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    isSupabaseConfigured ? 'connecting' : 'demo'
  );
  const [activeTournamentId, setActiveTournamentId] = useState<string>('');
  const [personalMatches, setPersonalMatches] = useState<PersonalMatch[]>([]);

  const refreshPersonalMatches = useCallback(async () => {
    try {
      const list = await fetchPersonalMatches();
      setPersonalMatches(list);
    } catch {
      // ignore fallback errors
    }
  }, []);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      const [snapshot, pmList] = await Promise.all([
        fetchLeagueSnapshot(profile),
        fetchPersonalMatches(),
      ]);
      setData(snapshot);
      setPersonalMatches(pmList);
      setLastSyncedAt(new Date().toISOString());

      setActiveTournamentId((prev) => {
        if (prev && snapshot.tournaments.some((t) => t.id === prev)) return prev;
        const active = snapshot.tournaments.find((t) => t.status === 'active');
        return active?.id ?? snapshot.tournaments[0]?.id ?? '';
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load league data');
    } finally {
      setLoading(false);
    }
  }, [profile]);

  // Initial load + reload on auth change
  useEffect(() => {
    refresh();
  }, [refresh]);

  // Network online/offline detection
  useEffect(() => {
    const onOnline = () => {
      setConnectionState(isSupabaseConfigured ? 'connected' : 'demo');
      refresh();
    };
    const onOffline = () => setConnectionState('offline');

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    if (!navigator.onLine) setConnectionState('offline');

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [refresh]);

  // Realtime subscriptions (Supabase Realtime OR Demo BroadcastChannel)
  useEffect(() => {
    const client = supabase;
    if (isSupabaseConfigured && client) {
      setConnectionState('connecting');
      const channel = client
        .channel('hpl-live-broadcast')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, () => refresh())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'match_scores' }, () => refresh())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'match_events' }, () => refresh())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'match_results' }, () => refresh())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'house_points' }, () => refresh())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements' }, () => refresh())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'player_match_stats' }, () => refresh())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'personal_matches' }, () => refreshPersonalMatches())
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') setConnectionState('connected');
          else if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            setConnectionState('offline');
          }
        });

      const unsubPersonalLocal = subscribePersonalMatches(() => {
        refreshPersonalMatches();
      });

      return () => {
        unsubPersonalLocal();
        client.removeChannel(channel);
      };
    }

    setConnectionState(navigator.onLine ? 'demo' : 'offline');
    const unsubDemo = subscribeDemoDb(() => {
      refresh();
    });
    const unsubPersonal = subscribePersonalMatches(() => {
      refreshPersonalMatches();
    });
    return () => {
      unsubDemo();
      unsubPersonal();
    };
  }, [refresh, refreshPersonalMatches]);

  const activeTournament = useMemo(
    () => data.tournaments.find((t) => t.id === activeTournamentId) ?? data.tournaments[0],
    [data.tournaments, activeTournamentId]
  );

  const enrichedMatches = useMemo<EnrichedMatch[]>(() => {
    const houseMap = new Map(data.houses.map((h) => [h.id, h]));
    const sportMap = new Map(data.sports.map((s) => [s.id, s]));
    const compMap = new Map(data.competitions.map((c) => [c.id, c]));
    const teamMap = new Map(data.teams.map((t) => [t.id, t]));
    const scoreMap = new Map(data.matchScores.map((s) => [s.match_id, s]));
    const resMap = new Map(data.matchResults.map((r) => [r.match_id, r]));

    const updatersByMatch = new Map<string, string[]>();
    for (const mu of data.matchUpdaters) {
      const list = updatersByMatch.get(mu.match_id) ?? [];
      list.push(mu.updater_user_id);
      updatersByMatch.set(mu.match_id, list);
    }

    return data.matches.map((m) => ({
      ...m,
      sport: sportMap.get(m.sport_id),
      competition: compMap.get(m.competition_id),
      houseA: houseMap.get(m.house_a_id),
      houseB: houseMap.get(m.house_b_id),
      teamA: m.team_a_id ? teamMap.get(m.team_a_id) : undefined,
      teamB: m.team_b_id ? teamMap.get(m.team_b_id) : undefined,
      score: scoreMap.get(m.id),
      result: resMap.get(m.id),
      assignedUpdaterIds: updatersByMatch.get(m.id) ?? [],
    }));
  }, [data]);

  const liveMatches = useMemo(
    () => enrichedMatches.filter((m) => m.status === 'live'),
    [enrichedMatches]
  );

  const livePersonalMatches = useMemo(
    () => personalMatches.filter((m) => m.status === 'live'),
    [personalMatches]
  );

  const overallStandings = useMemo(
    () =>
      calculateOverallStandings({
        houses: data.houses,
        sports: data.sports,
        competitions: data.competitions,
        matches: data.matches,
        matchResults: data.matchResults,
        housePoints: data.housePoints,
        tournamentId: activeTournament?.id,
      }),
    [data, activeTournament]
  );

  return (
    <LeagueContext.Provider
      value={{
        data,
        loading,
        error,
        connectionState,
        lastSyncedAt,
        isDemoMode: !isSupabaseConfigured,
        activeTournamentId: activeTournament?.id ?? '',
        setActiveTournamentId,
        activeTournament,
        enrichedMatches,
        liveMatches,
        overallStandings,
        personalMatches,
        livePersonalMatches,
        refreshPersonalMatches,
        refresh,
      }}
    >
      {children}
    </LeagueContext.Provider>
  );
}

export function useLeague(): LeagueContextValue {
  const ctx = useContext(LeagueContext);
  if (!ctx) throw new Error('useLeague must be used inside LeagueProvider');
  return ctx;
}
