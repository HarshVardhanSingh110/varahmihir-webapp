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
} from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { useAuth } from '../context/AuthContext';
import { personalMatchToVirtualHouses } from '../types/personal';
import { SPORT_META, SportPill } from '../components/common/SportIcon';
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
import { formatMatchDateTime, formatRelativeTime } from '../lib/format';

export function PersonalMatchDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { loading, personalMatches, connectionState, lastSyncedAt } = useLeague();
  const { isScorer } = useAuth();
  const [qrOpen, setQrOpen] = useState(false);

  if (loading) return <LoadingState />;

  const match = personalMatches.find((m) => m.id === id);
  if (!match) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12">
        <EmptyState
          title="Regular Game Not Found"
          description="This game may have been removed."
          action={
            <Link
              to="/personal"
              className="rounded-xl bg-[#22C55E] px-4 py-2 text-xs font-bold text-[#050706]"
            >
              Regular Games
            </Link>
          }
        />
      </div>
    );
  }

  const { houseA, houseB } = personalMatchToVirtualHouses(match);
  const events = [...match.events].sort((a, b) => b.sequenceNumber - a.sequenceNumber);
  const sportLabel = SPORT_META[match.sportSlug]?.label ?? match.sportSlug;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/personal"
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#4ADE80] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" /> Regular Games
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <ConnectionStatus
            state={connectionState}
            lastSyncedAt={match.updatedAt || lastSyncedAt}
          />
          <Link
            to={`/scoreboard/personal/${match.id}`}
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
          {isScorer && (
            <Link
              to={`/personal/${match.id}/score`}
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
            <SportPill slug={match.sportSlug} name={sportLabel} />
            <span className="rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#4ADE80]">
              Regular Game · Non-Tournament
            </span>
            <StatusBadge status={match.status} size="md" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold uppercase text-white">
            {match.sideA.name} vs {match.sideB.name}
          </h1>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
            {match.title && <span className="font-semibold text-slate-300">{match.title}</span>}
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#4ADE80]" /> {match.venue}
            </span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#4ADE80]" /> {formatMatchDateTime(match.createdAt)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#4ADE80]" /> {formatRelativeTime(match.updatedAt)}
            </span>
          </div>
        </div>

        {match.resultSummary && (
          <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/35 px-4 py-3 text-right">
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#4ADE80]">
              Result
            </div>
            <div className="text-sm font-extrabold text-white mt-0.5">{match.resultSummary}</div>
          </div>
        )}
      </div>

      {/* Sport-Specific Scoreboard */}
      {match.scoreData.sport === 'cricket' && (
        <CricketScoreboard score={match.scoreData} houseA={houseA} houseB={houseB} />
      )}
      {match.scoreData.sport === 'basketball' && (
        <BasketballScoreboard score={match.scoreData} houseA={houseA} houseB={houseB} />
      )}
      {match.scoreData.sport === 'volleyball' && (
        <VolleyballScoreboard score={match.scoreData} houseA={houseA} houseB={houseB} />
      )}
      {match.scoreData.sport === 'tug-of-war' && (
        <TugOfWarScoreboard score={match.scoreData} houseA={houseA} houseB={houseB} />
      )}
      {match.scoreData.sport === 'pickleball' && (
        <PickleballScoreboard score={match.scoreData} houseA={houseA} houseB={houseB} />
      )}
      {match.scoreData.sport === 'football' && (
        <FootballScoreboard score={match.scoreData} houseA={houseA} houseB={houseB} />
      )}

      {/* Score Timeline */}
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
                    #{ev.sequenceNumber}
                  </span>
                  <span className="rounded bg-[#22C55E]/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#4ADE80]">
                    {ev.eventType}
                  </span>
                  <span className="text-white font-medium truncate">{ev.summary}</span>
                </div>
                <span className="text-[11px] text-slate-400 shrink-0">
                  {formatRelativeTime(ev.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <QrShareModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        path={`/personal/${match.id}`}
        title="Scan to Follow Regular Game"
      />
    </div>
  );
}
