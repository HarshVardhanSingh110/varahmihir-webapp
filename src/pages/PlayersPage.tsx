import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Search } from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { HouseBadge } from '../components/common/HouseBadge';
import { LoadingState, EmptyState } from '../components/common/StateViews';
import { ALL_SPORT_SLUGS } from '../engines/standings';
import { SPORT_META } from '../components/common/SportIcon';

export function PlayersPage() {
  const { data, loading } = useLeague();
  const [search, setSearch] = useState('');
  const [houseFilter, setHouseFilter] = useState('all');
  const [sportFilter, setSportFilter] = useState('all');

  const aggregated = useMemo(() => {
    const houseMap = new Map(data.houses.map((h) => [h.id, h]));
    const sportMap = new Map(data.sports.map((s) => [s.id, s]));

    return data.players
      .filter((p) => p.is_active)
      .map((player) => {
        const statsRows = data.playerMatchStats.filter((s) => s.player_id === player.id);
        const sportsPlayed = new Set<string>();
        const totals = {
          cricketRuns: 0,
          cricketWickets: 0,
          basketballPoints: 0,
          footballGoals: 0,
          volleyballPoints: 0,
          pickleballWins: 0,
          matchesRecorded: statsRows.length,
        };

        for (const r of statsRows) {
          const sp = sportMap.get(r.sport_id);
          if (sp) sportsPlayed.add(sp.slug);
          totals.cricketRuns += Number(r.stats.runs ?? 0);
          totals.cricketWickets += Number(r.stats.wickets ?? 0);
          totals.basketballPoints += Number(r.stats.points ?? 0) * (sp?.slug === 'basketball' ? 1 : 0);
          totals.footballGoals += Number(r.stats.goals ?? 0);
          totals.volleyballPoints += Number(r.stats.points ?? 0) * (sp?.slug === 'volleyball' ? 1 : 0);
          totals.pickleballWins += Number(r.stats.pickleball_wins ?? 0);
        }

        const playerTeamIds = new Set(
          data.teamPlayers.filter((tp) => tp.player_id === player.id).map((tp) => tp.team_id)
        );
        for (const t of data.teams) {
          if (playerTeamIds.has(t.id)) {
            const sp = sportMap.get(t.sport_id);
            if (sp) sportsPlayed.add(sp.slug);
          }
        }

        return {
          player,
          house: houseMap.get(player.house_id),
          sportsPlayed: Array.from(sportsPlayed),
          totals,
        };
      });
  }, [data]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return aggregated.filter((item) => {
      if (houseFilter !== 'all' && item.player.house_id !== houseFilter) return false;
      if (sportFilter !== 'all' && !item.sportsPlayed.includes(sportFilter)) return false;
      if (q && !item.player.full_name.toLowerCase().includes(q) && !String(item.player.jersey_number ?? '').includes(q)) {
        return false;
      }
      return true;
    });
  }, [aggregated, houseFilter, sportFilter, search]);

  if (loading) return <LoadingState />;

  const topCricket = [...aggregated].sort((a, b) => b.totals.cricketRuns - a.totals.cricketRuns).filter((x) => x.totals.cricketRuns > 0).slice(0, 3);
  const topBasketball = [...aggregated].sort((a, b) => b.totals.basketballPoints - a.totals.basketballPoints).filter((x) => x.totals.basketballPoints > 0).slice(0, 3);
  const topFootball = [...aggregated].sort((a, b) => b.totals.footballGoals - a.totals.footballGoals).filter((x) => x.totals.footballGoals > 0).slice(0, 3);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white">
        Player Stats
      </h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { title: 'Cricket Runs', list: topCricket, val: (x: typeof aggregated[0]) => `${x.totals.cricketRuns} runs` },
          { title: 'Basketball Points', list: topBasketball, val: (x: typeof aggregated[0]) => `${x.totals.basketballPoints} pts` },
          { title: 'Football Goals', list: topFootball, val: (x: typeof aggregated[0]) => `${x.totals.footballGoals} goals` },
        ].map((board) => (
          <div key={board.title} className="broadcast-card rounded-3xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-[#4ADE80]">
              <Award className="w-4 h-4" />
              <h2 className="font-display text-lg font-extrabold uppercase text-white">{board.title}</h2>
            </div>
            {board.list.length === 0 ? (
              <div className="text-xs text-slate-400 py-3">No stats yet.</div>
            ) : (
              <div className="space-y-2">
                {board.list.map((item, idx) => (
                  <Link
                    key={item.player.id}
                    to={`/players/${item.player.id}`}
                    className="flex items-center justify-between rounded-2xl bg-[#111914] border border-white/10 hover:border-[#22C55E]/60 px-3 py-2 text-xs transition"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono-score font-bold text-slate-400">{idx + 1}.</span>
                      <HouseBadge house={item.house} size="xs" />
                      <span className="font-bold text-white truncate">{item.player.full_name}</span>
                    </div>
                    <span className="font-mono-score font-extrabold text-[#4ADE80] shrink-0">
                      {board.val(item)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="broadcast-card rounded-2xl p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search player or #..."
            className="w-full rounded-xl bg-[#121A15] border border-white/12 pl-9 pr-3 py-2 text-xs text-white outline-none focus:border-[#22C55E]"
          />
        </div>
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
          value={sportFilter}
          onChange={(e) => setSportFilter(e.target.value)}
          className="rounded-xl bg-[#121A15] border border-white/12 px-3 py-2 text-xs font-semibold text-white"
        >
          <option value="all">All Sports</option>
          {ALL_SPORT_SLUGS.map((slug) => (
            <option key={slug} value={slug}>{SPORT_META[slug].label}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No Players Found" description="" />
      ) : (
        <div className="broadcast-card rounded-3xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-white/8 bg-[#111914] text-[11px] uppercase text-slate-400">
                  <th className="text-left px-5 py-3">Player</th>
                  <th className="text-left px-3 py-3">House</th>
                  <th className="text-center px-2 py-3">Cricket (R/W)</th>
                  <th className="text-center px-2 py-3">Bball</th>
                  <th className="text-center px-2 py-3">Football</th>
                  <th className="text-center px-2 py-3">Vball</th>
                  <th className="text-center px-2 py-3">Pickleball</th>
                  <th className="text-right px-5 py-3">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {filtered.map((item) => (
                  <tr key={item.player.id} className="hover:bg-[#111914]">
                    <td className="px-5 py-3">
                      <Link to={`/players/${item.player.id}`} className="font-bold text-white hover:text-[#4ADE80]">
                        {item.player.full_name}
                        {item.player.jersey_number !== null && (
                          <span className="ml-1.5 font-mono-score text-xs text-slate-400">
                            #{item.player.jersey_number}
                          </span>
                        )}
                      </Link>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <HouseBadge house={item.house} size="xs" />
                        <span className="text-slate-300 font-semibold">{item.house?.short_name}</span>
                      </div>
                    </td>
                    <td className="text-center px-2 py-3 font-mono-score text-slate-300">
                      {item.totals.cricketRuns} / {item.totals.cricketWickets}
                    </td>
                    <td className="text-center px-2 py-3 font-mono-score text-slate-300">
                      {item.totals.basketballPoints}
                    </td>
                    <td className="text-center px-2 py-3 font-mono-score text-slate-300">
                      {item.totals.footballGoals}
                    </td>
                    <td className="text-center px-2 py-3 font-mono-score text-slate-300">
                      {item.totals.volleyballPoints}
                    </td>
                    <td className="text-center px-2 py-3 font-mono-score text-slate-300">
                      {item.totals.pickleballWins}
                    </td>
                    <td className="text-right px-5 py-3">
                      <Link to={`/players/${item.player.id}`} className="text-xs font-bold text-[#4ADE80] hover:underline">
                        View →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
