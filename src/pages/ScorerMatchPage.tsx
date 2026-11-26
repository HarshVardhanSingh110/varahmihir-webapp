import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CloudOff,
  ExternalLink,
  Flag,
  Lock,
  Play,
  RefreshCw,
  Undo2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLeague } from '../context/LeagueContext';
import type { SportScoreData } from '../types/scoring';
import {
  computeMatchSummary,
  createInitialScoreForSport,
  extractPlayerStatsForMatch,
} from '../engines';
import {
  finalizeMatchResult,
  submitScoreUpdate,
  undoLastMatchEvent,
  updateMatchStatus,
} from '../services/dataService';
import {
  enqueueScoreUpdate,
  generateClientEventId,
  getOfflineQueue,
  removeQueuedUpdate,
} from '../lib/offlineQueue';
import { SportPill } from '../components/common/SportIcon';
import { StatusBadge } from '../components/common/StatusBadge';
import { LoadingState, EmptyState } from '../components/common/StateViews';
import { CricketScorer } from '../components/scorer/CricketScorer';
import { BasketballScorer } from '../components/scorer/BasketballScorer';
import { VolleyballScorer } from '../components/scorer/VolleyballScorer';
import { TugOfWarScorer } from '../components/scorer/TugOfWarScorer';
import { PickleballScorer } from '../components/scorer/PickleballScorer';
import { FootballScorer } from '../components/scorer/FootballScorer';
import { buildMatchPointAwards } from '../engines/standings';
import { formatRelativeTime, formatTimeOnly } from '../lib/format';

export function ScorerMatchPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const { profile, loading: authLoading, isAdmin } = useAuth();
  const { data, loading, enrichedMatches, refresh } = useLeague();

  const [saving, setSaving] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingQueueCount, setPendingQueueCount] = useState(() =>
    getOfflineQueue().filter((q) => q.matchId === matchId).length
  );
  const [finalizeOpen, setFinalizeOpen] = useState(false);
  const [overrideResultSummary, setOverrideResultSummary] = useState('');
  const inFlightRef = useRef(false);

  const match = enrichedMatches.find((m) => m.id === matchId);

  // Flush queued offline updates automatically on reconnect
  const flushOfflineQueue = useCallback(async () => {
    if (!profile || !matchId || !navigator.onLine) return;
    const items = getOfflineQueue().filter((q) => q.matchId === matchId);
    if (items.length === 0) return;

    for (const item of items) {
      try {
        await submitScoreUpdate({
          actor: profile,
          matchId: item.matchId,
          scoreData: item.scoreData,
          currentPeriod: item.currentPeriod,
          eventType: item.eventType,
          eventData: item.eventData,
          clientEventId: item.clientEventId,
          playerStats: item.playerStats,
        });
        removeQueuedUpdate(item.clientEventId);
      } catch {
        break;
      }
    }
    setPendingQueueCount(getOfflineQueue().filter((q) => q.matchId === matchId).length);
    await refresh();
  }, [profile, matchId, refresh]);

  useEffect(() => {
    const onOnline = () => {
      flushOfflineQueue();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [flushOfflineQueue]);

  if (authLoading || loading) return <LoadingState />;

  if (!match) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <EmptyState title="Match Not Found" description="This match could not be loaded." />
      </div>
    );
  }

  const isAssigned =
    isAdmin || (profile?.role === 'score_updater' && match.assignedUpdaterIds?.includes(profile.id));

  if (!profile || !isAssigned) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="broadcast-card rounded-3xl p-8 text-center space-y-4">
          <Lock className="w-10 h-10 text-red-500 mx-auto" />
          <h1 className="font-display text-3xl font-extrabold uppercase text-white">
            Not Authorized
          </h1>
          <p className="text-sm text-slate-400">
            Score Updaters can only operate assigned matches.
          </p>
          <Link
            to="/scorer"
            className="inline-flex rounded-xl bg-[#22C55E] px-5 py-2.5 text-sm font-bold text-[#050706]"
          >
            Back to Assigned Matches
          </Link>
        </div>
      </div>
    );
  }

  const scoreData: SportScoreData =
    match.score?.score_data ??
    createInitialScoreForSport(match.sport?.slug ?? 'cricket', match.match_config ?? {});

  const playersA = data.players.filter((p) => p.house_id === match.house_a_id && p.is_active);
  const playersB = data.players.filter((p) => p.house_id === match.house_b_id && p.is_active);
  const matchEvents = data.matchEvents
    .filter((e) => e.match_id === match.id)
    .sort((a, b) => b.sequence_number - a.sequence_number);

  const isLocked = match.status === 'completed' && !isAdmin;
  const computedSummary = computeMatchSummary(
    scoreData,
    match.houseA?.name || 'House A',
    match.houseB?.name || 'House B'
  );
  const winnerHouseId =
    computedSummary.winnerSide === 'A'
      ? match.house_a_id
      : computedSummary.winnerSide === 'B'
        ? match.house_b_id
        : null;

  const previewAwards = match.competition
    ? buildMatchPointAwards({
        tournamentId: match.competition.tournament_id,
        competition: match.competition,
        match,
        winnerHouseId,
        resultType: computedSummary.resultType,
        finalScore: computedSummary.finalScore,
      })
    : [];

  const handleCommit = async (
    nextScore: SportScoreData,
    eventType: string,
    summary: string,
    extraData?: Record<string, unknown>
  ) => {
    if (inFlightRef.current) return; // Prevent rapid duplicate tap submissions
    inFlightRef.current = true;
    setSaving(true);
    setErrorMsg(null);

    const nextComputed = computeMatchSummary(
      nextScore,
      match.houseA?.name || 'House A',
      match.houseB?.name || 'House B'
    );
    const clientEventId = generateClientEventId();
    const playerStats = extractPlayerStatsForMatch(nextScore, match.house_a_id, match.house_b_id);

    if (!navigator.onLine) {
      const q = enqueueScoreUpdate({
        clientEventId,
        matchId: match.id,
        scoreData: nextScore,
        currentPeriod: nextComputed.currentPeriod,
        eventType,
        eventData: { summary, ...extraData },
        playerStats,
        queuedAt: new Date().toISOString(),
      });
      setPendingQueueCount(q.filter((x) => x.matchId === match.id).length);
      setSaveToast('Offline — Queued for auto-sync');
      setSaving(false);
      inFlightRef.current = false;
      return;
    }

    try {
      const res = await submitScoreUpdate({
        actor: profile,
        matchId: match.id,
        scoreData: nextScore,
        currentPeriod: nextComputed.currentPeriod,
        eventType,
        eventData: { summary, ...extraData },
        clientEventId,
        expectedVersion: match.score?.version,
        playerStats,
      });
      await refresh();
      setSaveToast(`Saved · ${formatTimeOnly(res.lastUpdatedAt)}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save score update');
    } finally {
      setSaving(false);
      inFlightRef.current = false;
    }
  };

  const handleUndo = async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setSaving(true);
    setErrorMsg(null);
    try {
      await undoLastMatchEvent({ actor: profile, matchId: match.id });
      await refresh();
      setSaveToast(`Undid last update · ${formatTimeOnly(new Date().toISOString())}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to undo');
    } finally {
      setSaving(false);
      inFlightRef.current = false;
    }
  };

  const handleStatusChange = async (nextStatus: 'live' | 'postponed') => {
    setSaving(true);
    setErrorMsg(null);
    try {
      await updateMatchStatus({ actor: profile, matchId: match.id, status: nextStatus });
      await refresh();
      setSaveToast(`Match marked ${nextStatus.toUpperCase()}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Status update failed');
    } finally {
      setSaving(false);
    }
  };

  const handleFinalize = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      await finalizeMatchResult({
        actor: profile,
        matchId: match.id,
        winnerHouseId,
        resultType: computedSummary.resultType,
        finalScore: computedSummary.finalScore,
        resultSummary: overrideResultSummary.trim() || computedSummary.resultSummary,
        scoreData,
        currentPeriod: 'Final',
      });
      await refresh();
      setFinalizeOpen(false);
      setSaveToast('Match Finalized & Championship Points Awarded!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Finalization failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-5 space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/scorer"
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#4ADE80] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" /> My Matches
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {pendingQueueCount > 0 && (
            <button
              onClick={flushOfflineQueue}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#22C55E]/12 border border-amber-300 px-3 py-1 text-xs font-bold text-[#4ADE80] cursor-pointer"
            >
              <CloudOff className="w-3.5 h-3.5" />
              Queued ({pendingQueueCount})
            </button>
          )}
          {saveToast && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 px-3 py-1 text-xs font-bold text-[#4ADE80]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {saveToast}
            </span>
          )}
          {saving && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#22C55E]/15 border border-[#22C55E]/35 px-3 py-1 text-xs font-bold text-[#4ADE80]">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Saving...
            </span>
          )}
          <Link
            to={`/match/${match.id}`}
            target="_blank"
            className="inline-flex items-center gap-1 rounded-xl bg-[#0C110E] border border-white/10 px-3 py-1.5 text-xs font-bold text-white hover:text-[#4ADE80]"
          >
            Public View <ExternalLink className="w-3 h-3" />
          </Link>
        </div>
      </div>

      {/* Match Header Card */}
      <div className="broadcast-card rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <SportPill slug={match.sport?.slug} name={match.sport?.name} />
            <StatusBadge status={match.status} />
            <span className="text-[11px] font-mono-score text-slate-400">
              v{match.score?.version ?? 1}
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold uppercase text-white">
            {match.houseA?.name} vs {match.houseB?.name}
          </h1>
          <div className="text-xs text-slate-400">{match.venue}</div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {match.status === 'scheduled' && (
            <button
              disabled={saving}
              onClick={() => handleStatusChange('live')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-xs font-extrabold uppercase text-white cursor-pointer"
            >
              <Play className="w-4 h-4" /> Start Match
            </button>
          )}
          {!isLocked && (
            <button
              disabled={saving || matchEvents.length === 0}
              onClick={handleUndo}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#22C55E]/12 hover:bg-amber-100 border border-[#22C55E]/30 px-3.5 py-2.5 text-xs font-bold text-[#4ADE80] cursor-pointer disabled:opacity-40"
            >
              <Undo2 className="w-4 h-4" /> Undo
            </button>
          )}
          {match.status !== 'completed' && (
            <button
              disabled={saving}
              onClick={() => {
                setOverrideResultSummary(computedSummary.resultSummary);
                setFinalizeOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#050706] px-4 py-2.5 text-xs font-extrabold uppercase  cursor-pointer"
            >
              <Flag className="w-4 h-4" /> Finalize
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-red-500/15 border border-red-500/35 px-4 py-3 text-xs font-semibold text-red-300 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" /> {errorMsg}
          </span>
          <button onClick={() => refresh()} className="underline cursor-pointer">
            Refresh
          </button>
        </div>
      )}

      {isLocked && (
        <div className="rounded-xl bg-[#22C55E]/12 border border-[#22C55E]/30 px-4 py-3 text-xs font-semibold text-[#4ADE80]">
          Match finalized and locked. Only a Super Admin can amend a finalized result.
        </div>
      )}

      {/* Sport-Specific Mobile-First Scoring Pad (Signature Deep Navy High-Contrast Console) */}
      <div className="navy-score-card rounded-3xl p-4 sm:p-5">
        {scoreData.sport === 'cricket' && (
          <CricketScorer
            score={scoreData}
            houseA={match.houseA}
            houseB={match.houseB}
            playersA={playersA}
            playersB={playersB}
            disabled={saving || isLocked}
            onCommit={handleCommit}
          />
        )}
        {scoreData.sport === 'basketball' && (
          <BasketballScorer
            score={scoreData}
            houseA={match.houseA}
            houseB={match.houseB}
            playersA={playersA}
            playersB={playersB}
            disabled={saving || isLocked}
            onCommit={handleCommit}
          />
        )}
        {scoreData.sport === 'volleyball' && (
          <VolleyballScorer
            score={scoreData}
            houseA={match.houseA}
            houseB={match.houseB}
            playersA={playersA}
            playersB={playersB}
            disabled={saving || isLocked}
            onCommit={handleCommit}
          />
        )}
        {scoreData.sport === 'tug-of-war' && (
          <TugOfWarScorer
            score={scoreData}
            houseA={match.houseA}
            houseB={match.houseB}
            disabled={saving || isLocked}
            onCommit={handleCommit}
          />
        )}
        {scoreData.sport === 'pickleball' && (
          <PickleballScorer
            score={scoreData}
            houseA={match.houseA}
            houseB={match.houseB}
            playersA={playersA}
            playersB={playersB}
            disabled={saving || isLocked}
            onCommit={handleCommit}
          />
        )}
        {scoreData.sport === 'football' && (
          <FootballScorer
            score={scoreData}
            houseA={match.houseA}
            houseB={match.houseB}
            playersA={playersA}
            playersB={playersB}
            disabled={saving || isLocked}
            onCommit={handleCommit}
          />
        )}
      </div>

      {/* Match Event History */}
      <div className="broadcast-card rounded-3xl p-4">
        <h3 className="font-display text-lg font-extrabold uppercase text-white mb-3">
          Recent Updates ({matchEvents.length})
        </h3>
        {matchEvents.length === 0 ? (
          <p className="text-xs text-slate-400">No updates yet.</p>
        ) : (
          <div className="space-y-1.5 max-h-60 overflow-y-auto">
            {matchEvents.slice(0, 20).map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-[#111914] border border-white/10 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono-score text-[10px] text-slate-400">#{ev.sequence_number}</span>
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

      {/* Confirmation Modal Before Finalizing Match */}
      {finalizeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141E3A]/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-[#0C110E] p-6 space-y-5 shadow-2xl">
            <h2 className="font-display text-2xl font-extrabold uppercase text-white">
              Finalize Match
            </h2>

            <div className="rounded-2xl bg-[#121A15] border border-white/10 p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Final Score:</span>
                <strong className="font-mono-score text-white">{computedSummary.finalScore}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Result Type:</span>
                <strong className="uppercase text-[#4ADE80]">{computedSummary.resultType}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Winner:</span>
                <strong className="text-[#4ADE80]">
                  {winnerHouseId === match.house_a_id
                    ? match.houseA?.name
                    : winnerHouseId === match.house_b_id
                      ? match.houseB?.name
                      : 'Draw / Tie'}
                </strong>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                Result Summary
              </label>
              <input
                value={overrideResultSummary}
                onChange={(e) => setOverrideResultSummary(e.target.value)}
                className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-sm text-white"
              />
            </div>

            {previewAwards.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase text-[#4ADE80]">
                  Points To Be Awarded
                </div>
                {previewAwards.map((a, idx) => {
                  const h = data.houses.find((x) => x.id === a.house_id);
                  return (
                    <div
                      key={idx}
                      className="flex justify-between rounded-xl bg-[#111914] border border-white/10 px-3 py-1.5 text-xs"
                    >
                      <span className="text-white font-medium">
                        {h?.name} ({a.position.replace('_', ' ')})
                      </span>
                      <span className="font-mono-score font-bold text-[#4ADE80]">
                        +{a.points_awarded} pts
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button
                disabled={saving}
                onClick={handleFinalize}
                className="flex-1 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#050706] py-3 text-sm font-extrabold uppercase  cursor-pointer"
              >
                {saving ? 'Finalizing...' : 'Confirm & Finalize'}
              </button>
              <button
                disabled={saving}
                onClick={() => setFinalizeOpen(false)}
                className="rounded-xl bg-[#151E18] hover:bg-white/15 px-5 py-3 text-sm font-bold text-white cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
