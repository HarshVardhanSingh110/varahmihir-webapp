import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { HouseBadge } from '../components/common/HouseBadge';
import { SportPill } from '../components/common/SportIcon';
import { EmptyState, LoadingState } from '../components/common/StateViews';
import { formatMatchDateTime } from '../lib/format';

export function PlayerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, enrichedMatches } = useLeague();

  if (loading) return <LoadingState />;

  const player = data.players.find((p) => p.id === id);
  if (!player) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12">
        <EmptyState
          title="Player Not Found"
          description=""
          action={<Link to="/players" className="rounded-xl bg-[#22C55E] px-4 py-2 text-xs font-bold text-[#050706]">All Players</Link>}
        />
      </div>
    );
  }

  const house = data.houses.find((h) => h.id === player.house_id);
  const statRecords = data.playerMatchStats.filter((s) => s.player_id === player.id);

  const playerTeamIds = new Set(
    data.teamPlayers.filter((tp) => tp.player_id === player.id).map((tp) => tp.team_id)
  );
  const sportIds = new Set<string>();
  data.teams.forEach((t) => {
    if (playerTeamIds.has(t.id)) sportIds.add(t.sport_id);
  });
  statRecords.forEach((r) => sportIds.add(r.sport_id));
  const sports = data.sports.filter((s) => sportIds.has(s.id));

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link to="/players" className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#4ADE80] hover:underline">
        <ArrowLeft className="w-4 h-4" /> Players
      </Link>

      <div className="broadcast-card rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          {player.photo_url ? (
            <img
              src={player.photo_url}
              alt={player.full_name}
              className="w-20 h-20 rounded-2xl object-cover border border-white/10"
            />
          ) : (
            <div className="w-20 h-20 rounded-2xl bg-[#22C55E]/15 border border-[#22C55E]/35 flex items-center justify-center font-mono-score text-2xl font-extrabold text-[#4ADE80]">
              {player.jersey_number !== null ? `#${player.jersey_number}` : player.full_name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <h1 className="font-display text-4xl font-extrabold uppercase text-white">
              {player.full_name}
            </h1>
            {house && (
              <Link to={`/houses/${house.id}`} className="mt-1 inline-flex items-center gap-2 text-sm font-bold text-[#4ADE80] hover:underline">
                <HouseBadge house={house} size="xs" />
                {house.name}
              </Link>
            )}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {sports.map((s) => (
                <SportPill key={s.id} slug={s.slug} name={s.name} />
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="font-display text-2xl font-extrabold uppercase text-white">
          Match Log ({statRecords.length})
        </h2>
        {statRecords.length === 0 ? (
          <EmptyState title="No Match Stats Yet" description="" />
        ) : (
          <div className="space-y-3">
            {statRecords.map((rec) => {
              const match = enrichedMatches.find((m) => m.id === rec.match_id);
              const sport = data.sports.find((s) => s.id === rec.sport_id);
              return (
                <Link
                  key={rec.id}
                  to={match ? `/match/${match.id}` : '#'}
                  className="broadcast-card broadcast-card-hover rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <SportPill slug={sport?.slug} name={sport?.name} />
                      {match && (
                        <span className="text-xs text-slate-400">
                          {formatMatchDateTime(match.scheduled_at)}
                        </span>
                      )}
                    </div>
                    <div className="font-display text-xl font-bold text-white">
                      {match ? `${match.houseA?.name} vs ${match.houseB?.name}` : 'Match Record'}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(rec.stats).map(([k, v]) => (
                      <span
                        key={k}
                        className="rounded-xl bg-[#121A15] border border-white/10 px-3 py-1.5 text-xs font-mono-score"
                      >
                        <span className="text-slate-400 uppercase mr-1.5">{k.replace(/_/g, ' ')}:</span>
                        <strong className="text-[#4ADE80]">{String(v)}</strong>
                      </span>
                    ))}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
