import React from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, Lock, PlayCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLeague } from '../context/LeagueContext';
import { MatchCard } from '../components/matches/MatchCard';
import { EmptyState, LoadingState } from '../components/common/StateViews';

export function ScorerConsolePage() {
  const { profile, loading: authLoading, isAdmin, isScorer } = useAuth();
  const { loading, enrichedMatches } = useLeague();

  if (authLoading || loading) return <LoadingState />;

  if (!profile || !isScorer) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="broadcast-card rounded-3xl p-8 text-center space-y-4">
          <Lock className="w-10 h-10 text-[#4ADE80] mx-auto" />
          <h1 className="font-display text-3xl font-extrabold uppercase text-white">
            Scorer Login Required
          </h1>
          <Link
            to="/login"
            className="inline-flex items-center justify-center rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#050706] px-5 py-2.5 text-sm font-bold "
          >
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  const assignedMatches = isAdmin
    ? enrichedMatches
    : enrichedMatches.filter((m) => m.assignedUpdaterIds?.includes(profile.id));

  const activeMatches = assignedMatches.filter((m) => m.status === 'live' || m.status === 'scheduled');
  const finishedMatches = assignedMatches.filter((m) => m.status === 'completed');

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#4ADE80] mb-1">
          <ClipboardCheck className="w-4 h-4" /> Score Updater Console
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white">
          {isAdmin ? 'All Matches' : 'Assigned Matches'}
        </h1>
      </div>

      <section className="space-y-3">
        <h2 className="font-display text-2xl font-extrabold uppercase text-white">
          Active &amp; Upcoming ({activeMatches.length})
        </h2>
        {activeMatches.length === 0 ? (
          <EmptyState title="No Assigned Matches" description="" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeMatches.map((m) => (
              <MatchCard
                key={m.id}
                match={m}
                linkTo={`/scorer/${m.id}`}
                actionSlot={
                  <Link
                    to={`/scorer/${m.id}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] px-3 py-1 text-[11px] font-extrabold text-[#050706]"
                  >
                    <PlayCircle className="w-3.5 h-3.5" /> Score
                  </Link>
                }
              />
            ))}
          </div>
        )}
      </section>

      {finishedMatches.length > 0 && (
        <section className="space-y-3 pt-4 border-t border-white/10">
          <h2 className="font-display text-2xl font-extrabold uppercase text-slate-400">
            Completed ({finishedMatches.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 opacity-90">
            {finishedMatches.map((m) => (
              <MatchCard key={m.id} match={m} linkTo={`/scorer/${m.id}`} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
