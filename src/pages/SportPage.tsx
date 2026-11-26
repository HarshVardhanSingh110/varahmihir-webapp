import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLeague } from '../context/LeagueContext';
import type { SportSlug } from '../types/database';
import { ALL_SPORT_SLUGS, calculateSportStandings } from '../engines/standings';
import { SPORT_META } from '../components/common/SportIcon';
import { MatchCard } from '../components/matches/MatchCard';
import { TournamentBracket } from '../components/matches/TournamentBracket';
import { HouseBadge } from '../components/common/HouseBadge';
import { EmptyState, LoadingState } from '../components/common/StateViews';

export function SportPage() {
  const { slug } = useParams<{ slug: SportSlug }>();
  const { data, loading, enrichedMatches, activeTournament } = useLeague();
  const [selectedCompId, setSelectedCompId] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'matches' | 'standings' | 'players'>('matches');

  const sport = data.sports.find((s) => s.slug === slug);
  const meta = slug && SPORT_META[slug] ? SPORT_META[slug] : null;

  const sportCompetitions = useMemo(
    () =>
      data.competitions.filter(
        (c) =>
          c.sport_id === sport?.id &&
          (!activeTournament || c.tournament_id === activeTournament.id)
      ),
    [data.competitions, sport?.id, activeTournament]
  );

  const sportMatches = useMemo(
    () =>
      enrichedMatches.filter(
        (m) =>
          m.sport_id === sport?.id &&
          (selectedCompId === 'all' || m.competition_id === selectedCompId)
      ),
    [enrichedMatches, sport?.id, selectedCompId]
  );

  const standings = useMemo(() => {
    if (!sport) return [];
    return calculateSportStandings({
      houses: data.houses,
      matches: data.matches,
      matchResults: data.matchResults,
      housePoints: data.housePoints,
      sportId: sport.id,
      competitionId: selectedCompId === 'all' ? undefined : selectedCompId,
    });
  }, [data, sport, selectedCompId]);

  if (loading) return <LoadingState />;
  if (!sport || !meta) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12">
        <EmptyState title="Sport not found" description="" />
      </div>
    );
  }

  const live = sportMatches.filter((m) => m.status === 'live');
  const upcoming = sportMatches.filter((m) => m.status === 'scheduled' || m.status === 'postponed');
  const completed = sportMatches.filter((m) => m.status === 'completed');
  const hasBracket = sportMatches.some(
    (m) =>
      (m.bracket_position !== null && m.bracket_position !== undefined) ||
      /semi|quarter|final/i.test(m.round_name ?? '')
  );

  const playerTotals = new Map<string, { name: string; houseId: string; metric: number; detail: string }>();
  for (const pms of data.playerMatchStats.filter((x) => x.sport_id === sport.id)) {
    const pl = data.players.find((p) => p.id === pms.player_id);
    if (!pl) continue;
    const prev = playerTotals.get(pl.id) ?? { name: pl.full_name, houseId: pl.house_id, metric: 0, detail: '' };
    const st = pms.stats;
    if (sport.slug === 'cricket') {
      prev.metric += Number(st.runs ?? 0);
      prev.detail = `${prev.metric} runs`;
    } else if (sport.slug === 'basketball') {
      prev.metric += Number(st.points ?? 0);
      prev.detail = `${prev.metric} pts`;
    } else if (sport.slug === 'football') {
      prev.metric += Number(st.goals ?? 0);
      prev.detail = `${prev.metric} goals`;
    } else if (sport.slug === 'volleyball') {
      prev.metric += Number(st.points ?? 0);
      prev.detail = `${prev.metric} pts`;
    } else if (sport.slug === 'pickleball') {
      prev.metric += Number(st.pickleball_wins ?? 0);
      prev.detail = `${prev.metric} wins`;
    }
    playerTotals.set(pl.id, prev);
  }
  const topPerformers = Array.from(playerTotals.entries())
    .sort(([, a], [, b]) => b.metric - a.metric)
    .slice(0, 8);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      {/* Sleek Horizontal Sport Switcher */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {ALL_SPORT_SLUGS.map((s) => (
          <Link
            key={s}
            to={`/sports/${s}`}
            onClick={() => setSelectedCompId('all')}
            className={`rounded-full px-4 py-1.5 text-xs font-bold whitespace-nowrap transition ${
              s === sport.slug
                ? 'bg-[#22C55E] text-[#050706]'
                : 'bg-[#0C110E] border border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            {SPORT_META[s].label}
          </Link>
        ))}
      </div>

      {/* Minimal Header + Segment Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-3xl font-bold text-white">{sport.name}</h1>
          {sportCompetitions.length > 1 && (
            <div className="flex items-center gap-1">
              <button
                onClick={() => setSelectedCompId('all')}
                className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                  selectedCompId === 'all' ? 'bg-[#22C55E]/15 text-[#4ADE80]' : 'text-slate-400 hover:text-white'
                }`}
              >
                All
              </button>
              {sportCompetitions.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedCompId(c.id)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                    selectedCompId === c.id ? 'bg-[#22C55E]/15 text-[#4ADE80]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {c.format === 'singles' ? 'Singles' : c.format === 'doubles' ? 'Doubles' : c.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Clean Segmented Control */}
        <div className="inline-flex rounded-full bg-[#0C110E] border border-white/10 p-1 self-start">
          {(
            [
              ['matches', 'Matches'],
              ['standings', 'Standings'],
              ['players', 'Top Players'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
                activeTab === id ? 'bg-[#22C55E] text-[#050706]' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: MATCHES */}
      {activeTab === 'matches' && (
        <div className="space-y-7">
          {live.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-red-400">
                <span className="h-2 w-2 rounded-full bg-red-500 animate-live-dot" /> Live now
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {live.map((m) => <MatchCard key={m.id} match={m} />)}
              </div>
            </section>
          )}

          {hasBracket && <TournamentBracket matches={sportMatches} title={`${sport.name} Bracket`} />}

          {upcoming.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold text-white">Upcoming</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {upcoming.map((m) => <MatchCard key={m.id} match={m} />)}
              </div>
            </section>
          )}

          {completed.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold text-white">Results</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {completed.map((m) => <MatchCard key={m.id} match={m} />)}
              </div>
            </section>
          )}

          {sportMatches.length === 0 && <EmptyState title="No matches yet" description="" />}
        </div>
      )}

      {/* TAB 2: STANDINGS */}
      {activeTab === 'standings' && (
        <div className="broadcast-card rounded-3xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/8 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="text-left px-6 py-4">#</th>
                  <th className="text-left px-3 py-4">House</th>
                  <th className="text-center px-3 py-4">P</th>
                  <th className="text-center px-3 py-4">W</th>
                  <th className="text-center px-3 py-4">D</th>
                  <th className="text-center px-3 py-4">L</th>
                  <th className="text-center px-3 py-4">Form</th>
                  <th className="text-right px-6 py-4 text-[#4ADE80]">Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {standings.map((row) => (
                  <tr key={row.house.id} className="hover:bg-[#050706] transition">
                    <td className="px-6 py-4 font-mono-score font-bold text-slate-400">{row.rank}</td>
                    <td className="px-3 py-4">
                      <Link to={`/houses/${row.house.id}`} className="flex items-center gap-3 font-bold text-white hover:text-[#4ADE80]">
                        <HouseBadge house={row.house} size="sm" />
                        {row.house.name}
                      </Link>
                    </td>
                    <td className="text-center px-3 py-4 font-mono-score text-slate-400">{row.played}</td>
                    <td className="text-center px-3 py-4 font-mono-score font-bold text-[#4ADE80]">{row.won}</td>
                    <td className="text-center px-3 py-4 font-mono-score text-slate-400">{row.drawn}</td>
                    <td className="text-center px-3 py-4 font-mono-score text-slate-400">{row.lost}</td>
                    <td className="text-center px-3 py-4">
                      <div className="flex justify-center gap-1">
                        {row.form.length === 0 ? (
                          <span className="text-slate-300">—</span>
                        ) : (
                          row.form.map((f, i) => (
                            <span
                              key={i}
                              className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center ${
                                f === 'W'
                                  ? 'bg-emerald-100 text-[#4ADE80]'
                                  : f === 'D'
                                    ? 'bg-amber-100 text-[#4ADE80]'
                                    : 'bg-red-100 text-red-400'
                              }`}
                            >
                              {f}
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="text-right px-6 py-4 font-mono-score text-base font-extrabold text-[#4ADE80]">
                      {row.points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: TOP PLAYERS */}
      {activeTab === 'players' && (
        <div className="broadcast-card rounded-3xl p-4 sm:p-6">
          {topPerformers.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">No player stats recorded yet.</div>
          ) : (
            <div className="divide-y divide-white/8">
              {topPerformers.map(([pid, st], idx) => {
                const house = data.houses.find((h) => h.id === st.houseId);
                return (
                  <Link
                    key={pid}
                    to={`/players/${pid}`}
                    className="flex items-center justify-between gap-3 py-3.5 px-2 rounded-xl hover:bg-[#050706] transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 font-mono-score text-xs font-bold text-slate-400">
                        {idx + 1}
                      </span>
                      <HouseBadge house={house} size="sm" />
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-white truncate">{st.name}</div>
                        <div className="text-xs text-slate-400">{house?.name}</div>
                      </div>
                    </div>
                    <span className="font-mono-score text-sm font-extrabold text-[#4ADE80] shrink-0">
                      {st.detail}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
