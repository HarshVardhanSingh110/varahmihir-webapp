import React from 'react';
import { Link } from 'react-router-dom';
import { Users, Trophy, ArrowRight } from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { HouseBadge } from '../components/common/HouseBadge';
import { LoadingState, EmptyState } from '../components/common/StateViews';

export function HousesPage() {
  const { data, loading, overallStandings } = useLeague();

  if (loading) return <LoadingState />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white">
        Competing Houses
      </h1>

      {overallStandings.length === 0 ? (
        <EmptyState title="No Active Houses" description="" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {overallStandings.map((row) => {
            const rosterCount = data.players.filter((p) => p.house_id === row.house.id && p.is_active).length;
            return (
              <Link
                key={row.house.id}
                to={`/houses/${row.house.id}`}
                className="broadcast-card broadcast-card-hover rounded-3xl p-6 relative overflow-hidden flex flex-col justify-between gap-5"
              >
                <div
                  className="absolute inset-x-0 top-0 h-1.5"
                  style={{ backgroundColor: row.house.theme_color }}
                />

                <div className="flex items-center gap-4">
                  <HouseBadge house={row.house} size="lg" />
                  <div>
                    <span className="inline-block rounded-lg bg-[#22C55E]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#4ADE80] mb-1">
                      RANK #{row.rank}
                    </span>
                    <h2 className="font-display text-3xl font-extrabold text-white">
                      {row.house.name}
                    </h2>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="rounded-2xl bg-[#121A15] p-3">
                    <div className="font-mono-score text-xl font-extrabold text-[#4ADE80]">
                      {row.totalPoints}
                    </div>
                    <div className="text-[10px] font-bold uppercase text-slate-400">Pts</div>
                  </div>
                  <div className="rounded-2xl bg-[#121A15] p-3">
                    <div className="font-mono-score text-xl font-extrabold text-[#4ADE80]">
                      {row.wins}
                    </div>
                    <div className="text-[10px] font-bold uppercase text-slate-400">Wins</div>
                  </div>
                  <div className="rounded-2xl bg-[#121A15] p-3">
                    <div className="font-mono-score text-xl font-extrabold text-white">
                      {row.losses}
                    </div>
                    <div className="text-[10px] font-bold uppercase text-slate-400">Losses</div>
                  </div>
                  <div className="rounded-2xl bg-[#121A15] p-3">
                    <div className="font-mono-score text-xl font-extrabold text-amber-600">
                      {row.sportsParticipated}
                    </div>
                    <div className="text-[10px] font-bold uppercase text-slate-400">Sports</div>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/8 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-4 text-slate-400 font-semibold">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-[#4ADE80]" /> {rosterCount} Players
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Trophy className="w-3.5 h-3.5 text-[#4ADE80]" /> 🥇{row.gold} 🥈{row.silver} 🥉{row.bronze}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 font-bold text-[#4ADE80]">
                    Profile <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
