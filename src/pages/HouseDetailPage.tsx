import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Award, Calendar, Users } from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { HouseBadge } from '../components/common/HouseBadge';
import { MatchCard } from '../components/matches/MatchCard';
import { EmptyState, LoadingState } from '../components/common/StateViews';
import { ALL_SPORT_SLUGS } from '../engines/standings';
import { SPORT_META } from '../components/common/SportIcon';

export function HouseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, enrichedMatches, overallStandings } = useLeague();

  if (loading) return <LoadingState />;

  const house = data.houses.find((h) => h.id === id);
  if (!house) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <EmptyState
          title="House Not Found"
          description=""
          action={<Link to="/houses" className="rounded-xl bg-[#22C55E] px-4 py-2 text-xs font-bold text-[#050706]">Back</Link>}
        />
      </div>
    );
  }

  const standing = overallStandings.find((r) => r.house.id === house.id);
  const roster = data.players.filter((p) => p.house_id === house.id && p.is_active);
  const houseMatches = enrichedMatches
    .filter((m) => m.house_a_id === house.id || m.house_b_id === house.id)
    .sort((a, b) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime());

  const achievements = data.housePoints.filter(
    (hp) => hp.house_id === house.id && ['gold', 'silver', 'bronze', 'bonus'].includes(hp.position)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link to="/houses" className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#4ADE80] hover:underline">
        <ArrowLeft className="w-4 h-4" /> All Houses
      </Link>

      <div className="broadcast-card rounded-3xl p-6 sm:p-8 relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-2" style={{ backgroundColor: house.theme_color }} />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <HouseBadge house={house} size="xl" />
            <div>
              <span className="rounded-lg bg-[#22C55E]/15 px-2.5 py-0.5 text-xs font-mono-score font-bold text-[#4ADE80]">
                RANK #{standing?.rank ?? '-'} · {house.short_name}
              </span>
              <h1 className="font-display text-4xl font-extrabold uppercase text-white mt-1">
                {house.name}
              </h1>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl bg-[#121A15] px-5 py-3">
              <div className="font-mono-score text-3xl font-extrabold text-[#4ADE80]">
                {standing?.totalPoints ?? 0}
              </div>
              <div className="text-[10px] font-bold uppercase text-slate-400">Points</div>
            </div>
            <div className="rounded-2xl bg-[#121A15] px-5 py-3">
              <div className="font-mono-score text-3xl font-extrabold text-[#4ADE80]">
                {standing?.wins ?? 0}
              </div>
              <div className="text-[10px] font-bold uppercase text-slate-400">Wins</div>
            </div>
            <div className="rounded-2xl bg-[#121A15] px-5 py-3">
              <div className="font-mono-score text-3xl font-extrabold text-amber-600">
                {(standing?.gold ?? 0) + (standing?.silver ?? 0) + (standing?.bronze ?? 0)}
              </div>
              <div className="text-[10px] font-bold uppercase text-slate-400">Medals</div>
            </div>
          </div>
        </div>
      </div>

      {standing && (
        <div className="broadcast-card rounded-3xl p-5">
          <h2 className="font-display text-xl font-extrabold uppercase text-white mb-3">
            Points by Sport
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {ALL_SPORT_SLUGS.map((slug) => (
              <Link
                key={slug}
                to={`/sports/${slug}`}
                className="rounded-2xl bg-[#121A15] hover:bg-[#22C55E]/15 border border-white/10 p-3 text-center transition"
              >
                <div className="text-xs font-bold text-slate-400">{SPORT_META[slug].label}</div>
                <div className="font-mono-score text-2xl font-extrabold text-[#4ADE80] mt-0.5">
                  {standing.sportPoints[slug] ?? 0}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {achievements.length > 0 && (
        <div className="broadcast-card rounded-3xl p-5">
          <h2 className="font-display text-xl font-extrabold uppercase text-white flex items-center gap-2 mb-3">
            <Award className="w-5 h-5 text-[#4ADE80]" /> Podiums &amp; Awards
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {achievements.map((a) => (
              <div key={a.id} className="rounded-2xl bg-[#22C55E]/12 border border-[#22C55E]/30 p-3.5 flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold uppercase text-[#4ADE80]">{a.position}</div>
                  <div className="text-sm font-bold text-white">{a.reason}</div>
                </div>
                <div className="font-mono-score text-lg font-extrabold text-[#4ADE80]">
                  +{a.points_awarded}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-3">
        <h2 className="font-display text-2xl font-extrabold uppercase text-white flex items-center gap-2">
          <Users className="w-5 h-5 text-[#4ADE80]" /> Roster ({roster.length})
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {roster.map((p) => (
            <Link
              key={p.id}
              to={`/players/${p.id}`}
              className="broadcast-card broadcast-card-hover rounded-2xl p-3.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#22C55E]/15 flex items-center justify-center font-mono-score font-bold text-[#4ADE80]">
                  {p.jersey_number !== null ? `#${p.jersey_number}` : p.full_name.slice(0, 2).toUpperCase()}
                </div>
                <div className="font-bold text-sm text-white">{p.full_name}</div>
              </div>
              <span className="text-xs font-bold text-[#4ADE80]">Stats →</span>
            </Link>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="font-display text-2xl font-extrabold uppercase text-white flex items-center gap-2">
          <Calendar className="w-5 h-5 text-[#4ADE80]" /> Matches ({houseMatches.length})
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {houseMatches.map((m) => (
            <MatchCard key={m.id} match={m} />
          ))}
        </div>
      </div>
    </div>
  );
}
