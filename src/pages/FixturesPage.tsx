import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Calendar as CalIcon, Download, GitBranch, List, Search } from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { MatchCard } from '../components/matches/MatchCard';
import { TournamentBracket } from '../components/matches/TournamentBracket';
import { EmptyState, LoadingState } from '../components/common/StateViews';
import { ALL_SPORT_SLUGS } from '../engines/standings';
import { SPORT_META } from '../components/common/SportIcon';
import { downloadCsv } from '../lib/csv';
import { formatMatchDateTime, formatShortDate } from '../lib/format';

export function FixturesPage() {
  const { data, loading, enrichedMatches } = useLeague();
  const [searchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<'list' | 'calendar' | 'bracket'>('list');
  const [sportFilter, setSportFilter] = useState('all');
  const [houseFilter, setHouseFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'all');
  const [dateFilter, setDateFilter] = useState('');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedMatches
      .filter((m) => {
        if (sportFilter !== 'all' && m.sport?.slug !== sportFilter) return false;
        if (houseFilter !== 'all' && m.house_a_id !== houseFilter && m.house_b_id !== houseFilter) {
          return false;
        }
        if (statusFilter !== 'all' && m.status !== statusFilter) return false;
        if (dateFilter) {
          const day = new Date(m.scheduled_at).toISOString().slice(0, 10);
          if (day !== dateFilter) return false;
        }
        if (q) {
          const blob = `${m.houseA?.name} ${m.houseB?.name} ${m.sport?.name} ${m.venue} ${m.round_name ?? ''}`.toLowerCase();
          if (!blob.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());
  }, [enrichedMatches, sportFilter, houseFilter, statusFilter, dateFilter, search]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, typeof filtered>();
    for (const m of filtered) {
      const key = new Date(m.scheduled_at).toISOString().slice(0, 10);
      const list = map.get(key) ?? [];
      list.push(m);
      map.set(key, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  const handleExportCsv = () => {
    downloadCsv(
      'varamihir-sports-fixtures-and-results.csv',
      ['Date/Time', 'Sport', 'Round', 'House A', 'House B', 'Status', 'Venue', 'Final Score', 'Result Summary'],
      filtered.map((m) => [
        formatMatchDateTime(m.scheduled_at),
        m.sport?.name ?? '',
        m.round_name ?? '',
        m.houseA?.name ?? '',
        m.houseB?.name ?? '',
        m.status.toUpperCase(),
        m.venue,
        m.result?.final_score ?? '',
        m.result_summary ?? '',
      ])
    );
  };

  if (loading) return <LoadingState />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white">
          Fixtures &amp; Results
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-[#0C110E] border border-white/10 p-1">
            {[
              { id: 'list', label: 'List', icon: <List className="w-3.5 h-3.5" /> },
              { id: 'calendar', label: 'Calendar', icon: <CalIcon className="w-3.5 h-3.5" /> },
              { id: 'bracket', label: 'Brackets', icon: <GitBranch className="w-3.5 h-3.5" /> },
            ].map((v) => (
              <button
                key={v.id}
                onClick={() => setViewMode(v.id as typeof viewMode)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer transition ${
                  viewMode === v.id ? 'bg-[#22C55E] text-[#050706]' : 'text-slate-300 hover:text-white'
                }`}
              >
                {v.icon} {v.label}
              </button>
            ))}
          </div>

          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0C110E] hover:bg-[#16201A] border border-white/10 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#4ADE80]" /> CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="broadcast-card rounded-2xl p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search..."
            className="w-full rounded-xl bg-[#121A15] border border-white/12 pl-9 pr-3 py-2 text-xs text-white outline-none focus:border-[#22C55E]"
          />
        </div>

        <select
          value={sportFilter}
          onChange={(e) => setSportFilter(e.target.value)}
          className="rounded-xl bg-[#121A15] border border-white/12 px-3 py-2 text-xs font-semibold text-white"
        >
          <option value="all">All Sports</option>
          {ALL_SPORT_SLUGS.map((slug) => (
            <option key={slug} value={slug}>{SPORT_META[slug].label}</option>
          ))}
        </select>

        <select
          value={houseFilter}
          onChange={(e) => setHouseFilter(e.target.value)}
          className="rounded-xl bg-[#121A15] border border-white/12 px-3 py-2 text-xs font-semibold text-white"
        >
          <option value="all">All Houses</option>
          {data.houses.filter((h) => h.is_active).map((h) => (
            <option key={h.id} value={h.id}>{h.name}</option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl bg-[#121A15] border border-white/12 px-3 py-2 text-xs font-semibold text-white"
        >
          <option value="all">All Statuses</option>
          <option value="live">Live</option>
          <option value="scheduled">Upcoming</option>
          <option value="completed">Completed</option>
          <option value="postponed">Postponed</option>
        </select>

        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="rounded-xl bg-[#121A15] border border-white/12 px-3 py-2 text-xs font-semibold text-white"
        />
      </div>

      {viewMode === 'bracket' ? (
        <TournamentBracket matches={filtered} title="Knockout Brackets" />
      ) : filtered.length === 0 ? (
        <EmptyState title="No Matching Fixtures" description="" />
      ) : viewMode === 'calendar' ? (
        <div className="space-y-6">
          {groupedByDate.map(([dayIso, dayMatches]) => (
            <div key={dayIso} className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/35 px-3.5 py-1 font-display text-lg font-extrabold uppercase text-[#4ADE80]">
                  {formatShortDate(dayIso)}
                </span>
                <div className="flex-1 h-px bg-white/10" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {dayMatches.map((m) => <MatchCard key={m.id} match={m} />)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((m) => (
            <MatchCard key={m.id} match={m} />
          ))}
        </div>
      )}
    </div>
  );
}
