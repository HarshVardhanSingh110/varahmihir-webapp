import React from 'react';
import { Link } from 'react-router-dom';
import { Download, Trophy } from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { HouseBadge } from '../components/common/HouseBadge';
import { ALL_SPORT_SLUGS } from '../engines/standings';
import { SPORT_META } from '../components/common/SportIcon';
import { downloadCsv } from '../lib/csv';
import { LoadingState, EmptyState } from '../components/common/StateViews';

export function StandingsPage() {
  const {
    data,
    loading,
    activeTournamentId,
    setActiveTournamentId,
    activeTournament,
    overallStandings,
  } = useLeague();

  if (loading) return <LoadingState />;

  const scopedCompetitions = data.competitions.filter(
    (c) => !activeTournament || c.tournament_id === activeTournament.id
  );

  const handleExportCsv = () => {
    downloadCsv(
      `varamihir-sports-standings-${activeTournament?.season.replace(/\s+/g, '-') || 'overall'}.csv`,
      [
        'Rank',
        'House',
        'Total Points',
        'Gold',
        'Silver',
        'Bronze',
        'Played',
        'Wins',
        'Draws',
        'Losses',
        'Sports Active',
        ...ALL_SPORT_SLUGS.map((s) => `${SPORT_META[s].label} Pts`),
      ],
      overallStandings.map((r) => [
        r.rank,
        r.house.name,
        r.totalPoints,
        r.gold,
        r.silver,
        r.bronze,
        r.matchesPlayed,
        r.wins,
        r.draws,
        r.losses,
        r.sportsParticipated,
        ...ALL_SPORT_SLUGS.map((s) => r.sportPoints[s] ?? 0),
      ])
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Trophy className="w-7 h-7 text-[#4ADE80]" />
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white">
            Overall Standings
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data.tournaments.length > 0 && (
            <select
              value={activeTournamentId}
              onChange={(e) => setActiveTournamentId(e.target.value)}
              className="rounded-xl bg-[#0C110E] border border-white/12 px-3.5 py-2 text-xs font-bold text-white"
            >
              {data.tournaments.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.season})
                </option>
              ))}
            </select>
          )}
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#050706] px-4 py-2 text-xs font-bold  cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
        </div>
      </div>

      {overallStandings.length === 0 ? (
        <EmptyState title="No Standings Data" description="" />
      ) : (
        <div className="broadcast-card rounded-3xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/8 bg-[#111914] text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="text-left px-5 py-3.5">Rank</th>
                  <th className="text-left px-3 py-3.5">House</th>
                  <th className="text-center px-3 py-3.5">🥇</th>
                  <th className="text-center px-3 py-3.5">🥈</th>
                  <th className="text-center px-3 py-3.5">🥉</th>
                  <th className="text-center px-3 py-3.5">P</th>
                  <th className="text-center px-3 py-3.5">W-D-L</th>
                  <th className="text-center px-3 py-3.5">Sports</th>
                  <th className="text-right px-5 py-3.5 text-[#4ADE80]">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {overallStandings.map((row) => (
                  <tr key={row.house.id} className="hover:bg-[#111914] transition">
                    <td className="px-5 py-4 font-mono-score font-extrabold">
                      <span
                        className={`inline-flex items-center justify-center w-8 h-8 rounded-xl text-sm ${
                          row.rank === 1
                            ? 'bg-[#22C55E]/20 text-[#4ADE80]'
                            : row.rank === 2
                              ? 'bg-[#22C55E]/15 text-[#4ADE80]'
                              : 'bg-[#151E18] text-slate-400'
                        }`}
                      >
                        {row.rank}
                      </span>
                    </td>
                    <td className="px-3 py-4">
                      <Link to={`/houses/${row.house.id}`} className="flex items-center gap-3 group">
                        <HouseBadge house={row.house} size="md" />
                        <span className="font-display text-xl font-extrabold text-white group-hover:text-[#4ADE80]">
                          {row.house.name}
                        </span>
                      </Link>
                    </td>
                    <td className="text-center px-3 py-4 font-mono-score font-bold text-amber-600">{row.gold}</td>
                    <td className="text-center px-3 py-4 font-mono-score font-bold text-slate-400">{row.silver}</td>
                    <td className="text-center px-3 py-4 font-mono-score font-bold text-orange-600">{row.bronze}</td>
                    <td className="text-center px-3 py-4 font-mono-score text-slate-400">{row.matchesPlayed}</td>
                    <td className="text-center px-3 py-4 font-mono-score text-xs text-slate-400">
                      <span className="text-[#4ADE80] font-bold">{row.wins}</span>-
                      <span>{row.draws}</span>-
                      <span className="text-rose-500">{row.losses}</span>
                    </td>
                    <td className="text-center px-3 py-4 font-mono-score text-slate-400">
                      {row.sportsParticipated}/6
                    </td>
                    <td className="text-right px-5 py-4 font-mono-score text-2xl font-extrabold text-[#4ADE80]">
                      {row.totalPoints}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sport-Wise Breakdown */}
      <div className="broadcast-card rounded-3xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/8">
          <h2 className="font-display text-xl font-extrabold uppercase text-white">
            Sport-Wise Points
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-white/8 bg-[#111914] text-[11px] uppercase text-slate-400">
                <th className="text-left px-5 py-3">House</th>
                {ALL_SPORT_SLUGS.map((slug) => (
                  <th key={slug} className="text-center px-3 py-3">
                    <Link to={`/sports/${slug}`} className="hover:text-[#4ADE80]">
                      {SPORT_META[slug].label}
                    </Link>
                  </th>
                ))}
                <th className="text-right px-5 py-3 text-[#4ADE80]">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {overallStandings.map((row) => (
                <tr key={row.house.id} className="hover:bg-[#111914]">
                  <td className="px-5 py-3.5 font-bold text-white flex items-center gap-2.5">
                    <HouseBadge house={row.house} size="xs" />
                    {row.house.name}
                  </td>
                  {ALL_SPORT_SLUGS.map((slug) => (
                    <td key={slug} className="text-center px-3 py-3.5 font-mono-score text-slate-300">
                      {row.sportPoints[slug] ?? 0}
                    </td>
                  ))}
                  <td className="text-right px-5 py-3.5 font-mono-score font-extrabold text-[#4ADE80]">
                    {row.totalPoints}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Points Rules */}
      <div className="broadcast-card rounded-3xl p-5 space-y-3">
        <h2 className="font-display text-xl font-extrabold uppercase text-white">
          Points Rules
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {scopedCompetitions.map((comp) => {
            const cfg = comp.points_configuration;
            return (
              <div key={comp.id} className="rounded-2xl bg-[#111914] border border-white/10 p-3.5 text-xs space-y-1.5">
                <div className="font-bold text-white">{comp.name}</div>
                <div className="grid grid-cols-3 gap-1 text-slate-400 font-mono-score">
                  <span>W: <strong className="text-[#4ADE80]">+{cfg.win}</strong></span>
                  <span>D: <strong className="text-[#4ADE80]">+{cfg.draw}</strong></span>
                  <span>P: <strong className="text-slate-700">+{cfg.participation}</strong></span>
                  <span>🥇 <strong className="text-amber-600">+{cfg.gold}</strong></span>
                  <span>🥈 <strong className="text-slate-700">+{cfg.silver}</strong></span>
                  <span>🥉 <strong className="text-orange-600">+{cfg.bronze}</strong></span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
