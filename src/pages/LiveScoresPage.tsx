import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Maximize2, RefreshCw } from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { MatchCard } from '../components/matches/MatchCard';
import { ConnectionStatus } from '../components/common/ConnectionStatus';
import { EmptyState, LoadingState } from '../components/common/StateViews';
import { ALL_SPORT_SLUGS } from '../engines/standings';
import { SPORT_META } from '../components/common/SportIcon';

export function LiveScoresPage() {
  const { data, loading, enrichedMatches, connectionState, lastSyncedAt, refresh } = useLeague();
  const [sportFilter, setSportFilter] = useState<string>('all');
  const [houseFilter, setHouseFilter] = useState<string>('all');

  const liveFiltered = useMemo(() => {
    return enrichedMatches.filter((m) => {
      if (m.status !== 'live') return false;
      if (sportFilter !== 'all' && m.sport?.slug !== sportFilter) return false;
      if (houseFilter !== 'all' && m.house_a_id !== houseFilter && m.house_b_id !== houseFilter) {
        return false;
      }
      return true;
    });
  }, [enrichedMatches, sportFilter, houseFilter]);

  const recentFinished = useMemo(() => {
    return enrichedMatches
      .filter((m) => {
        if (m.status !== 'completed') return false;
        if (sportFilter !== 'all' && m.sport?.slug !== sportFilter) return false;
        if (houseFilter !== 'all' && m.house_a_id !== houseFilter && m.house_b_id !== houseFilter) {
          return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          new Date(b.result?.finalized_at ?? b.scheduled_at).getTime() -
          new Date(a.result?.finalized_at ?? a.scheduled_at).getTime()
      )
      .slice(0, 6);
  }, [enrichedMatches, sportFilter, houseFilter]);

  if (loading) return <LoadingState />;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-red-500 animate-live-dot" />
          <h1 className="font-display text-3xl font-bold text-white">Live Scores</h1>
        </div>

        <div className="flex items-center gap-2">
          <ConnectionStatus state={connectionState} lastSyncedAt={lastSyncedAt} compact />
          <button
            onClick={() => refresh()}
            className="w-9 h-9 rounded-full bg-[#0C110E] hover:bg-[#16201A] border border-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <Link
            to="/scoreboard"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#22C55E] hover:bg-[#16A34A] text-[#050706] px-3.5 py-2 text-xs font-bold "
          >
            <Maximize2 className="w-3.5 h-3.5" /> Fullscreen
          </Link>
        </div>
      </div>

      {/* Minimalist Pill Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setSportFilter('all')}
            className={`rounded-full px-4 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer transition ${
              sportFilter === 'all'
                ? 'bg-[#22C55E] text-[#050706]'
                : 'bg-[#0C110E] border border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            All
          </button>
          {ALL_SPORT_SLUGS.map((slug) => (
            <button
              key={slug}
              onClick={() => setSportFilter(slug)}
              className={`rounded-full px-4 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer transition ${
                sportFilter === slug
                  ? 'bg-[#22C55E] text-[#050706]'
                  : 'bg-[#0C110E] border border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {SPORT_META[slug].label}
            </button>
          ))}
        </div>

        <select
          value={houseFilter}
          onChange={(e) => setHouseFilter(e.target.value)}
          className="rounded-full bg-[#0C110E] border border-white/10 px-3.5 py-1.5 text-xs font-semibold text-white outline-none"
        >
          <option value="all">All Houses</option>
          {data.houses.filter((h) => h.is_active).map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </select>
      </div>

      {liveFiltered.length === 0 ? (
        <EmptyState title="No live matches" description="" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {liveFiltered.map((m) => (
            <MatchCard key={m.id} match={m} />
          ))}
        </div>
      )}

      {recentFinished.length > 0 && (
        <div className="space-y-3 pt-4">
          <h2 className="font-display text-lg font-bold text-white">Recent results</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recentFinished.map((m) => (
              <MatchCard key={m.id} match={m} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
