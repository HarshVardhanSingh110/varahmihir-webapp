import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  ClipboardCheck,
  Clock,
  MapPin,
  Maximize2,
  QrCode,
  Trophy,
} from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { useAuth } from '../context/AuthContext';
import { SportPill } from '../components/common/SportIcon';
import { StatusBadge } from '../components/common/StatusBadge';
import { ConnectionStatus } from '../components/common/ConnectionStatus';
import { QrShareModal } from '../components/common/QrShareModal';
import { EmptyState, LoadingState } from '../components/common/StateViews';
import { CricketScoreboard } from '../components/matches/scoreboards/CricketScoreboard';
import { BasketballScoreboard } from '../components/matches/scoreboards/BasketballScoreboard';
import { VolleyballScoreboard } from '../components/matches/scoreboards/VolleyballScoreboard';
import { TugOfWarScoreboard } from '../components/matches/scoreboards/TugOfWarScoreboard';
import { PickleballScoreboard } from '../components/matches/scoreboards/PickleballScoreboard';
import { FootballScoreboard } from '../components/matches/scoreboards/FootballScoreboard';
import { createInitialScoreForSport } from '../engines';
import { formatMatchDateTime, formatRelativeTime } from '../lib/format';

export function MatchDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, enrichedMatches, connectionState, lastSyncedAt } = useLeague();
  const { profile, isAdmin } = useAuth();
  const [qrOpen, setQrOpen] = useState(false);

  if (loading) return <LoadingState />;

  const match = enrichedMatches.find((m) => m.id === id);
  if (!match) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12">
        <EmptyState
          title="Match Not Found"
          description=""
          action={<Link to="/fixtures" className="rounded-xl bg-[#22C55E] px-4 py-2 text-xs font-bold text-[#050706]">Fixtures</Link>}
        />
      </div>
    );
  }

  const scoreData =
    match.score?.score_data ??
    (match.sport ? createInitialScoreForSport(match.sport.slug, match.match_config ?? {}) : null);

  const events = data.matchEvents
    .filter((e) => e.match_id === match.id)
    .sort((a, b) => b.sequence_number - a.sequence_number);

  const awardedPoints = data.housePoints.filter((hp) => hp.match_id === match.id);
  const canScore =
    isAdmin ||
    (profile?.role === 'score_updater' && match.assignedUpdaterIds?.includes(profile.id));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/live"
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#4ADE80] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" /> Live Scores
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <ConnectionStatus state={connectionState} lastSyncedAt={match.score?.last_updated_at ?? lastSyncedAt} />
          <Link
            to={`/scoreboard/${match.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0C110E] hover:bg-[#16201A] border border-white/10 px-3 py-1.5 text-xs font-bold text-white"
          >
            <Maximize2 className="w-3.5 h-3.5 text-[#4ADE80]" /> Fullscreen
          </Link>
          <button
            onClick={() => setQrOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0C110E] hover:bg-[#16201A] border border-white/10 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5 text-[#4ADE80]" /> QR
          </button>
          {canScore && (
            <Link
              to={`/scorer/${match.id}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white"
            >
              <ClipboardCheck className="w-3.5 h-3.5" /> Update Score
            </Link>
          )}
        </div>
      </div>

      {/* Match Header */}
      <div className="broadcast-card rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <SportPill slug={match.sport?.slug} name={match.sport?.name} />
            <StatusBadge status={match.status} size="md" />
            {match.round_name && (
              <span className="text-xs font-bold text-slate-400">{match.round_name}</span>
            )}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold uppercase text-white">
            {match.competition?.name || `${match.sport?.name} Match`}
          </h1>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#4ADE80]" /> {match.venue}
            </span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#4ADE80]" /> {formatMatchDateTime(match.scheduled_at)}
            </span>
            {match.score?.last_updated_at && (
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#4ADE80]" /> {formatRelativeTime(match.score.last_updated_at)}
              </span>
            )}
          </div>
        </div>

        {match.result_summary && (
          <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/35 px-4 py-3 text-right">
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#4ADE80]">
              Result
            </div>
            <div className="text-sm font-extrabold text-white mt-0.5">{match.result_summary}</div>
          </div>
        )}
      </div>

      {/* Sport-Specific Scoreboard */}
      {scoreData && (
        <>
          {scoreData.sport === 'cricket' && (
            <CricketScoreboard score={scoreData} houseA={match.houseA} houseB={match.houseB} />
          )}
          {scoreData.sport === 'basketball' && (
            <BasketballScoreboard score={scoreData} houseA={match.houseA} houseB={match.houseB} />
          )}
          {scoreData.sport === 'volleyball' && (
            <VolleyballScoreboard score={scoreData} houseA={match.houseA} houseB={match.houseB} />
          )}
          {scoreData.sport === 'tug-of-war' && (
            <TugOfWarScoreboard score={scoreData} houseA={match.houseA} houseB={match.houseB} />
          )}
          {scoreData.sport === 'pickleball' && (
            <PickleballScoreboard score={scoreData} houseA={match.houseA} houseB={match.houseB} />
          )}
          {scoreData.sport === 'football' && (
            <FootballScoreboard score={scoreData} houseA={match.houseA} houseB={match.houseB} />
          )}
        </>
      )}

      {awardedPoints.length > 0 && (
        <div className="broadcast-card rounded-3xl p-5">
          <h3 className="font-display text-lg font-extrabold uppercase text-white flex items-center gap-2 mb-3">
            <Trophy className="w-4 h-4 text-[#4ADE80]" /> Points Awarded
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {awardedPoints.map((hp) => {
              const h = data.houses.find((x) => x.id === hp.house_id);
              return (
                <div
                  key={hp.id}
                  className="rounded-2xl bg-[#111914] border border-white/10 px-3.5 py-2.5 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold text-white">{h?.name}</div>
                    <div className="text-slate-400">{hp.reason}</div>
                  </div>
                  <span className="font-mono-score text-sm font-extrabold text-[#4ADE80]">
                    +{hp.points_awarded}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="broadcast-card rounded-3xl p-5">
        <h3 className="font-display text-lg font-extrabold uppercase text-white mb-3">
          Score Timeline ({events.length})
        </h3>
        {events.length === 0 ? (
          <p className="text-xs text-slate-400">No updates logged yet.</p>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-[#111914] border border-white/10 px-3.5 py-2 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono-score text-[10px] font-bold text-slate-400">
                    #{ev.sequence_number}
                  </span>
                  <span className="rounded bg-[#22C55E]/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#4ADE80]">
                    {ev.event_type}
                  </span>
                  <span className="text-white font-medium truncate">
                    {ev.event_data?.summary || String(ev.event_data?.payload?.summary ?? ev.event_type)}
                  </span>
                </div>
                <span className="text-[11px] text-slate-400 shrink-0">
                  {formatRelativeTime(ev.created_at)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <QrShareModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        path={`/match/${match.id}`}
        title="Scan to Follow This Match"
      />
    </div>
  );
}
