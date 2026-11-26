import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, QrCode, Trophy } from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { MatchCard } from '../components/matches/MatchCard';
import { HouseBadge } from '../components/common/HouseBadge';
import { ChampionshipDonut } from '../components/common/ChampionshipDonut';
import { ALL_SPORT_SLUGS } from '../engines/standings';
import { SPORT_META } from '../components/common/SportIcon';
import { getCompactScoreDisplay } from '../engines';
import { EmptyState, ErrorState, LoadingState } from '../components/common/StateViews';
import { QrShareModal } from '../components/common/QrShareModal';

export function HomePage() {
  const {
    data,
    loading,
    error,
    refresh,
    activeTournament,
    enrichedMatches,
    liveMatches,
    overallStandings,
  } = useLeague();

  const [featuredIdx, setFeaturedIdx] = useState(0);
  const [sportFilter, setSportFilter] = useState<string>('all');
  const [qrOpen, setQrOpen] = useState(false);

  const spotlightPool = liveMatches.length > 0 ? liveMatches : enrichedMatches.slice(0, 4);
  const featured = spotlightPool[featuredIdx % Math.max(1, spotlightPool.length)];
  const featuredCompact = getCompactScoreDisplay(featured?.score?.score_data);
  const leader = overallStandings[0];

  const filteredMatches = useMemo(() => {
    const list =
      sportFilter === 'all'
        ? enrichedMatches
        : enrichedMatches.filter((m) => m.sport?.slug === sportFilter);
    // Live first, then upcoming, then completed
    const order = { live: 0, scheduled: 1, completed: 2, postponed: 3, cancelled: 4 };
    return [...list]
      .sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9))
      .slice(0, 6);
  }, [enrichedMatches, sportFilter]);

  const maxPoints = Math.max(1, overallStandings[0]?.totalPoints ?? 1);

  if (loading) return <LoadingState />;
  if (error) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12">
        <ErrorState message={error} onRetry={refresh} />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 space-y-8">
      {/* Minimal Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            {activeTournament?.name || 'Varamihir Sports'}
          </h1>
          <span className="rounded-full bg-[#22C55E]/15 px-3 py-1 text-xs font-semibold text-[#4ADE80]">
            {activeTournament?.season || '2026'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/personal"
            className="inline-flex items-center gap-1 rounded-full bg-[#22C55E]/15 hover:bg-[#22C55E]/25 border border-[#22C55E]/35 px-3.5 py-1.5 text-xs font-semibold text-[#4ADE80] transition"
          >
            Regular Games <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
          <button
            onClick={() => setQrOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0C110E] hover:bg-[#16201A] border border-white/10 px-3.5 py-1.5 text-xs font-semibold text-white transition cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5 text-[#4ADE80]" /> Share QR
          </button>
          <Link
            to="/scoreboard"
            className="inline-flex items-center gap-1 rounded-full bg-[#0C110E] hover:bg-[#16201A] border border-white/10 px-3.5 py-1.5 text-xs font-semibold text-white transition"
          >
            Scoreboard <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
          </Link>
        </div>
      </div>

      {/* Hero Bento: Featured Live Match Spotlight (8 cols) + Royal Cobalt Leader Hexagon (4 cols) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Featured Live Match Card (Signature Deep Navy) */}
        <div className="lg:col-span-8 navy-score-card rounded-[28px] p-6 sm:p-7 flex flex-col justify-between gap-6">
          {/* Top Switcher Tabs */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {spotlightPool.slice(0, 4).map((m, idx) => (
                <button
                  key={m.id}
                  onClick={() => setFeaturedIdx(idx)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                    idx === featuredIdx % Math.max(1, spotlightPool.length)
                      ? 'bg-[#22C55E] text-[#050706]'
                      : 'bg-white/10 text-emerald-100 hover:bg-white/20'
                  }`}
                >
                  {m.sport?.name}
                </button>
              ))}
            </div>

            {featured?.status === 'live' && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/20 border border-red-400/40 px-2.5 py-0.5 text-[11px] font-bold text-red-300 shrink-0">
                <span className="h-1.5 w-1.5 rounded-full bg-red-400 animate-live-dot" />
                LIVE
              </span>
            )}
          </div>

          {/* Center Scoreboard */}
          {featured ? (
            <Link to={`/match/${featured.id}`} className="group block">
              <div className="grid grid-cols-11 items-center gap-2 py-2">
                <div className="col-span-4 flex flex-col items-center text-center gap-2">
                  <HouseBadge house={featured.houseA} size="lg" />
                  <div className="font-display text-base sm:text-lg font-bold text-white truncate max-w-full">
                    {featured.houseA?.name}
                  </div>
                  {featuredCompact.subA && (
                    <div className="text-xs font-mono-score text-emerald-200/70">{featuredCompact.subA}</div>
                  )}
                </div>

                <div className="col-span-3 flex flex-col items-center text-center gap-2.5">
                  <div className="font-mono-score text-3xl sm:text-4xl font-extrabold text-white tracking-tight whitespace-nowrap">
                    {featuredCompact.scoreA}
                    <span className="mx-1.5 text-white/30">:</span>
                    {featuredCompact.scoreB}
                  </div>
                  <span className="rounded-full bg-[#22C55E]/15 border border-[#22C55E]/45 px-3 py-0.5 font-mono-score text-[11px] font-bold text-[#4ADE80] whitespace-nowrap">
                    {featuredCompact.periodBadge}
                  </span>
                </div>

                <div className="col-span-4 flex flex-col items-center text-center gap-2">
                  <HouseBadge house={featured.houseB} size="lg" />
                  <div className="font-display text-base sm:text-lg font-bold text-white truncate max-w-full">
                    {featured.houseB?.name}
                  </div>
                  {featuredCompact.subB && (
                    <div className="text-xs font-mono-score text-emerald-200/70">{featuredCompact.subB}</div>
                  )}
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between text-xs">
                <span className="text-emerald-100/80 truncate">
                  {featured.result_summary || featuredCompact.statusLine}
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-[#4ADE80] group-hover:translate-x-0.5 transition shrink-0">
                  Scorecard <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ) : (
            <div className="py-10 text-center text-sm text-emerald-200/70">No matches scheduled yet.</div>
          )}
        </div>

        {/* Royal Cobalt Championship Leader Card (Reference Hexagon Aesthetic) */}
        <div className="lg:col-span-4 royal-hero-panel rounded-[28px] p-6 text-white flex flex-col items-center justify-between text-center gap-4">
          <div className="w-full flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-100">
              <Trophy className="w-4 h-4 text-[#4ADE80]" /> Leader
            </span>
            <img
              src="/varamihir-sports-logo.jpg"
              alt="Varamihir Sports"
              className="w-9 h-9 rounded-xl object-cover ring-1 ring-white/25"
            />
          </div>

          {leader && (
            <div className="flex flex-col items-center gap-3 my-1">
              <div className="w-28 h-28 bg-white/15 backdrop-blur-sm hex-badge flex flex-col items-center justify-center">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#4ADE80]">
                  #1 Overall
                </span>
                <span className="font-mono-score text-3xl font-extrabold text-white leading-none mt-1">
                  {leader.totalPoints}
                </span>
                <span className="text-[10px] font-semibold text-emerald-100 mt-0.5">PTS</span>
              </div>
              <div>
                <div className="font-display text-xl font-bold text-white">
                  {leader.house.name}
                </div>
                <div className="text-xs text-emerald-100/80">
                  {leader.wins}W · {leader.losses}L
                </div>
              </div>
            </div>
          )}

          <Link
            to="/standings"
            className="w-full rounded-2xl bg-white/15 hover:bg-white/25 border border-white/15 py-2.5 text-xs font-bold text-white transition"
          >
            Full Standings →
          </Link>
        </div>
      </section>

      {/* Clean Horizontal Sport Pill Filter */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
            <button
              onClick={() => setSportFilter('all')}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                sportFilter === 'all'
                  ? 'bg-[#22C55E] text-[#050706]'
                  : 'bg-[#0C110E] border border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              All Sports
            </button>
            {ALL_SPORT_SLUGS.map((slug) => {
              const hasLive = liveMatches.some((m) => m.sport?.slug === slug);
              const active = sportFilter === slug;
              return (
                <button
                  key={slug}
                  onClick={() => setSportFilter(slug)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#22C55E] text-[#050706]'
                      : 'bg-[#0C110E] border border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  {hasLive && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        active ? 'bg-[#22C55E]' : 'bg-red-500'
                      } animate-live-dot`}
                    />
                  )}
                  {SPORT_META[slug].label}
                </button>
              );
            })}
          </div>

          <Link
            to={sportFilter === 'all' ? '/live' : `/sports/${sportFilter}`}
            className="hidden sm:inline-flex items-center gap-1 text-xs font-bold text-[#4ADE80] hover:underline shrink-0"
          >
            {sportFilter === 'all' ? 'All Live' : `Open ${SPORT_META[sportFilter as keyof typeof SPORT_META]?.label}`}{' '}
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Clean Minimal Match Grid */}
        {filteredMatches.length === 0 ? (
          <EmptyState title="No matches found" description="" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredMatches.map((m) => (
              <MatchCard key={m.id} match={m} />
            ))}
          </div>
        )}
      </section>

      {/* Standings + Points Share Donut Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 broadcast-card rounded-3xl p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-xl font-bold text-white">Standings</h2>
            <Link
              to="/standings"
              className="text-xs font-bold text-[#4ADE80] hover:underline flex items-center gap-1"
            >
              Breakdown <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {overallStandings.map((row) => {
              const barPct = Math.max(8, Math.round((row.totalPoints / maxPoints) * 100));
              return (
                <Link
                  key={row.house.id}
                  to={`/houses/${row.house.id}`}
                  className="group flex items-center gap-4 rounded-2xl p-3 hover:bg-[#050706] transition"
                >
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center font-mono-score text-xs font-bold shrink-0 ${
                      row.rank === 1
                        ? 'bg-[#22C55E]/20 text-[#4ADE80]'
                        : 'bg-[#151E18] text-slate-400'
                    }`}
                  >
                    {row.rank}
                  </span>

                  <HouseBadge house={row.house} size="sm" />

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-white group-hover:text-[#4ADE80] transition truncate">
                        {row.house.name}
                      </span>
                      <span className="text-xs text-slate-400 font-medium shrink-0">
                        {row.wins}W · {row.losses}L
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#151E18] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${barPct}%`,
                          backgroundColor: row.rank === 1 ? '#22C55E' : row.house.theme_color,
                        }}
                      />
                    </div>
                  </div>

                  <div className="text-right shrink-0 w-14">
                    <div className="font-mono-score text-lg font-extrabold text-white">
                      {row.totalPoints}
                    </div>
                    <div className="text-[10px] font-semibold uppercase text-slate-400">pts</div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4">
          <ChampionshipDonut
            standings={overallStandings}
            totalMatches={data.matches.filter((m) => m.status !== 'cancelled').length}
          />
        </div>
      </section>

      <QrShareModal open={qrOpen} onClose={() => setQrOpen(false)} />
    </div>
  );
}
