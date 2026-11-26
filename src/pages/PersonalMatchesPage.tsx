import React, { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { useAuth } from '../context/AuthContext';
import { ALL_SPORT_SLUGS } from '../engines/standings';
import { SPORT_META } from '../components/common/SportIcon';
import { EmptyState, LoadingState } from '../components/common/StateViews';
import { PersonalMatchCard } from '../components/personal/PersonalMatchCard';
import { CreatePersonalMatchModal } from '../components/personal/CreatePersonalMatchModal';

export function PersonalMatchesPage() {
  const { loading, personalMatches } = useLeague();
  const { isAdmin } = useAuth();
  const [sportFilter, setSportFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'live' | 'completed'>('all');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return personalMatches.filter((m) => {
      if (sportFilter !== 'all' && m.sportSlug !== sportFilter) return false;
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (q) {
        const blob = [
          m.sideA.name,
          m.sideB.name,
          m.title,
          m.venue,
          SPORT_META[m.sportSlug]?.label ?? m.sportSlug,
          ...m.sideA.players.map((p) => p.name),
          ...m.sideB.players.map((p) => p.name),
        ]
          .join(' ')
          .toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });
  }, [personalMatches, sportFilter, statusFilter, search]);

  const liveList = useMemo(() => filtered.filter((m) => m.status === 'live'), [filtered]);
  const completedList = useMemo(
    () => filtered.filter((m) => m.status === 'completed'),
    [filtered]
  );

  if (loading) return <LoadingState />;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl font-bold text-white">Regular Games</h1>
          <span className="rounded-full bg-[#22C55E]/15 border border-[#22C55E]/30 px-3 py-1 text-xs font-semibold text-[#4ADE80]">
            Non-Tournament · Casual Matches
          </span>
        </div>

        {isAdmin && (
          <button
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#22C55E] hover:bg-[#16A34A] text-[#050706] px-4 py-2 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Game
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          <button
            onClick={() => setSportFilter('all')}
            className={`rounded-full px-4 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer transition ${
              sportFilter === 'all'
                ? 'bg-[#22C55E] text-[#050706]'
                : 'bg-[#0C110E] border border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            All Sports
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

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-52">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search players, teams..."
              className="w-full rounded-full bg-[#0C110E] border border-white/10 pl-8 pr-3 py-1.5 text-xs text-white outline-none focus:border-[#22C55E]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'live' | 'completed')}
            className="rounded-full bg-[#0C110E] border border-white/10 px-3.5 py-1.5 text-xs font-semibold text-white outline-none"
          >
            <option value="all">All</option>
            <option value="live">Live</option>
            <option value="completed">Completed</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No Regular Games Found"
          description={
            isAdmin
              ? 'Create a casual 1v1, 2v2, or batch vs batch game anytime.'
              : 'No regular games scheduled or live right now.'
          }
          action={
            isAdmin ? (
              <button
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#22C55E] px-4 py-2 text-xs font-bold text-[#050706] cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Start Regular Game
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-8">
          {liveList.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-red-500 animate-live-dot" />
                <h2 className="font-display text-lg font-bold text-white">
                  Live Now ({liveList.length})
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {liveList.map((m) => (
                  <PersonalMatchCard key={m.id} match={m} />
                ))}
              </div>
            </section>
          )}

          {completedList.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold text-white">
                Completed ({completedList.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {completedList.map((m) => (
                  <PersonalMatchCard key={m.id} match={m} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {isAdmin && (
        <CreatePersonalMatchModal open={createOpen} onClose={() => setCreateOpen(false)} />
      )}
    </div>
  );
}
