import React, { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Flag,
  Lock,
  QrCode,
  RefreshCw,
  RotateCcw,
  Trash2,
  Undo2,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLeague } from '../context/LeagueContext';
import {
  personalMatchToVirtualHouses,
  personalMatchToVirtualPlayers,
} from '../types/personal';
import type { Side, SportScoreData } from '../types/scoring';
import { computeMatchSummary } from '../engines';
import {
  addPersonalMatchPlayer,
  commitPersonalScoreUpdate,
  deletePersonalMatch,
  finalizePersonalMatch,
  reopenPersonalMatch,
  undoPersonalMatchEvent,
} from '../services/personalMatchService';
import { SPORT_META, SportPill } from '../components/common/SportIcon';
import { StatusBadge } from '../components/common/StatusBadge';
import { EmptyState, LoadingState } from '../components/common/StateViews';
import { QrShareModal } from '../components/common/QrShareModal';
import { CricketScorer } from '../components/scorer/CricketScorer';
import { BasketballScorer } from '../components/scorer/BasketballScorer';
import { VolleyballScorer } from '../components/scorer/VolleyballScorer';
import { TugOfWarScorer } from '../components/scorer/TugOfWarScorer';
import { PickleballScorer } from '../components/scorer/PickleballScorer';
import { FootballScorer } from '../components/scorer/FootballScorer';
import { formatRelativeTime, formatTimeOnly } from '../lib/format';

export function PersonalMatchScorerPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { profile, loading: authLoading, isAdmin, isScorer } = useAuth();
  const { loading, personalMatches, refreshPersonalMatches } = useLeague();

  const [saving, setSaving] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [finalizeOpen, setFinalizeOpen] = useState(false);
  const [overrideSummary, setOverrideSummary] = useState('');

  // Quick Add Player drawer
  const [showAddPlayer, setShowAddPlayer] = useState(false);
  const [newPlayerSide, setNewPlayerSide] = useState<Side>('A');
  const [newPlayerName, setNewPlayerName] = useState('');

  const inFlightRef = useRef(false);

  if (authLoading || loading) return <LoadingState />;

  if (!profile || !isScorer) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="broadcast-card rounded-3xl p-8 text-center space-y-4">
          <Lock className="w-10 h-10 text-red-500 mx-auto" />
          <h1 className="font-display text-3xl font-extrabold uppercase text-white">
            Not Authorized
          </h1>
          <p className="text-sm text-slate-400">
            Only Score Updaters or Super Admin can operate the Regular Games scorer console.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Link
              to="/login"
              className="inline-flex rounded-xl bg-[#22C55E] px-5 py-2.5 text-sm font-bold text-[#050706]"
            >
              Go to Login
            </Link>
            <Link
              to="/personal"
              className="inline-flex rounded-xl bg-[#151E18] border border-white/10 px-5 py-2.5 text-sm font-bold text-white"
            >
              Back to Regular Games
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const match = personalMatches.find((m) => m.id === id);
  if (!match) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <EmptyState
          title="Regular Game Not Found"
          description="This casual game could not be loaded."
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
  const { playersA, playersB } = personalMatchToVirtualPlayers(match);
  const scoreData = match.scoreData;
  const isCompleted = match.status === 'completed';
  const isLocked = isCompleted && !isAdmin;
  const sportLabel = SPORT_META[match.sportSlug]?.label ?? match.sportSlug;
  const events = [...match.events].sort((a, b) => b.sequenceNumber - a.sequenceNumber);

  const computedSummary = computeMatchSummary(scoreData, match.sideA.name, match.sideB.name);

  const handleCommit = async (
    nextScore: SportScoreData,
    eventType: string,
    summary: string,
    extraData?: Record<string, unknown>
  ) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setSaving(true);
    setErrorMsg(null);

    try {
      const updated = await commitPersonalScoreUpdate({
        actor: profile,
        matchId: match.id,
        scoreData: nextScore,
        eventType,
        summary,
        extraData,
      });
      await refreshPersonalMatches();
      setSaveToast(`Saved · ${formatTimeOnly(updated.updatedAt)}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save update');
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
      await undoPersonalMatchEvent(profile, match.id);
      await refreshPersonalMatches();
      setSaveToast(`Undid last update · ${formatTimeOnly(new Date().toISOString())}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to undo');
    } finally {
      setSaving(false);
      inFlightRef.current = false;
    }
  };

  const handleFinalize = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      await finalizePersonalMatch({
        actor: profile,
        matchId: match.id,
        resultSummaryOverride: overrideSummary,
      });
      await refreshPersonalMatches();
      setFinalizeOpen(false);
      setSaveToast('Regular Game Completed!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to finalize');
    } finally {
      setSaving(false);
    }
  };

  const handleReopen = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      await reopenPersonalMatch(profile, match.id);
      await refreshPersonalMatches();
      setSaveToast('Match reopened for live scoring');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to reopen');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${match.sideA.name} vs ${match.sideB.name}"?`)) return;
    setSaving(true);
    try {
      await deletePersonalMatch(profile, match.id);
      await refreshPersonalMatches();
      navigate('/personal');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete match');
      setSaving(false);
    }
  };

  const handleAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlayerName.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await addPersonalMatchPlayer(profile, match.id, newPlayerSide, newPlayerName.trim());
      await refreshPersonalMatches();
      setSaveToast(`Added ${newPlayerName.trim()} to ${newPlayerSide === 'A' ? match.sideA.name : match.sideB.name}`);
      setNewPlayerName('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not add player');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-5 space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/personal"
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#4ADE80] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" /> Regular Games
        </Link>

        <div className="flex flex-wrap items-center gap-2">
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
          <button
            onClick={() => setQrOpen(true)}
            className="inline-flex items-center gap-1 rounded-xl bg-[#0C110E] border border-white/10 px-3 py-1.5 text-xs font-bold text-white hover:text-[#4ADE80] cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5" /> QR
          </button>
          <Link
            to={`/personal/${match.id}`}
            target="_blank"
            className="inline-flex items-center gap-1 rounded-xl bg-[#0C110E] border border-white/10 px-3 py-1.5 text-xs font-bold text-white hover:text-[#4ADE80]"
          >
            Public View <ExternalLink className="w-3 h-3" />
          </Link>
          {isAdmin && (
            <button
              disabled={saving}
              onClick={handleDelete}
              title="Delete this regular game"
              className="inline-flex items-center gap-1 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 px-3 py-1.5 text-xs font-bold text-red-400 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Match Header Card */}
      <div className="broadcast-card rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <SportPill slug={match.sportSlug} name={sportLabel} />
            <span className="rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#4ADE80]">
              Regular Game · Non-Tournament
            </span>
            <StatusBadge status={match.status} />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold uppercase text-white">
            {match.sideA.name} vs {match.sideB.name}
          </h1>
          <div className="text-xs text-slate-400">
            {match.title ? `${match.title} · ` : ''}{match.venue}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {match.sportSlug !== 'tug-of-war' && !isLocked && (
            <button
              type="button"
              onClick={() => setShowAddPlayer((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#151E18] hover:bg-white/15 border border-white/10 px-3 py-2.5 text-xs font-bold text-slate-200 cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-[#4ADE80]" /> Add Player
            </button>
          )}
          {!isLocked && (
            <button
              disabled={saving || events.length === 0}
              onClick={handleUndo}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#22C55E]/12 hover:bg-[#22C55E]/20 border border-[#22C55E]/30 px-3.5 py-2.5 text-xs font-bold text-[#4ADE80] cursor-pointer disabled:opacity-40"
            >
              <Undo2 className="w-4 h-4" /> Undo
            </button>
          )}
          {isCompleted ? (
            isAdmin ? (
              <button
                disabled={saving}
                onClick={handleReopen}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black px-4 py-2.5 text-xs font-extrabold uppercase cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> Reopen Match
              </button>
            ) : null
          ) : (
            <button
              disabled={saving}
              onClick={() => {
                setOverrideSummary(computedSummary.resultSummary);
                setFinalizeOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#050706] px-4 py-2.5 text-xs font-extrabold uppercase cursor-pointer"
            >
              <Flag className="w-4 h-4" /> Finalize
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Quick Add Player Bar */}
      {showAddPlayer && !isLocked && (
        <form
          onSubmit={handleAddPlayer}
          className="broadcast-card rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
        >
          <select
            value={newPlayerSide}
            onChange={(e) => setNewPlayerSide(e.target.value as Side)}
            className="rounded-xl bg-[#111914] border border-white/15 px-3 py-2 text-xs font-semibold text-white"
          >
            <option value="A">{match.sideA.name}</option>
            <option value="B">{match.sideB.name}</option>
          </select>
          <input
            value={newPlayerName}
            onChange={(e) => setNewPlayerName(e.target.value)}
            placeholder="Enter new player name..."
            className="flex-1 rounded-xl bg-[#111914] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#22C55E]"
          />
          <button
            type="submit"
            disabled={saving || !newPlayerName.trim()}
            className="rounded-xl bg-[#22C55E] hover:bg-[#16A34A] px-4 py-2 text-xs font-extrabold text-[#050706] cursor-pointer disabled:opacity-40"
          >
            Add to Roster
          </button>
        </form>
      )}

      {errorMsg && (
        <div className="rounded-xl bg-red-500/15 border border-red-500/35 px-4 py-3 text-xs font-semibold text-red-300 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" /> {errorMsg}
          </span>
          <button onClick={() => refreshPersonalMatches()} className="underline cursor-pointer">
            Refresh
          </button>
        </div>
      )}

      {isCompleted && (
        <div className="rounded-xl bg-[#22C55E]/12 border border-[#22C55E]/30 px-4 py-3 text-xs font-semibold text-[#4ADE80]">
          {isAdmin
            ? `Regular game completed (${match.resultSummary}). Click "Reopen Match" above if you want to keep scoring.`
            : 'Regular game finalized and locked. Only Super Admin can reopen or amend it.'}
        </div>
      )}

      {/* Sport-Specific Scoring Pad */}
      <div className="navy-score-card rounded-3xl p-4 sm:p-5">
        {scoreData.sport === 'cricket' && (
          <CricketScorer
            score={scoreData}
            houseA={houseA}
            houseB={houseB}
            playersA={playersA}
            playersB={playersB}
            disabled={saving || isCompleted}
            onCommit={handleCommit}
          />
        )}
        {scoreData.sport === 'basketball' && (
          <BasketballScorer
            score={scoreData}
            houseA={houseA}
            houseB={houseB}
            playersA={playersA}
            playersB={playersB}
            disabled={saving || isCompleted}
            onCommit={handleCommit}
          />
        )}
        {scoreData.sport === 'volleyball' && (
          <VolleyballScorer
            score={scoreData}
            houseA={houseA}
            houseB={houseB}
            playersA={playersA}
            playersB={playersB}
            disabled={saving || isCompleted}
            onCommit={handleCommit}
          />
        )}
        {scoreData.sport === 'tug-of-war' && (
          <TugOfWarScorer
            score={scoreData}
            houseA={houseA}
            houseB={houseB}
            disabled={saving || isCompleted}
            onCommit={handleCommit}
          />
        )}
        {scoreData.sport === 'pickleball' && (
          <PickleballScorer
            score={scoreData}
            houseA={houseA}
            houseB={houseB}
            playersA={playersA}
            playersB={playersB}
            disabled={saving || isCompleted}
            onCommit={handleCommit}
          />
        )}
        {scoreData.sport === 'football' && (
          <FootballScorer
            score={scoreData}
            houseA={houseA}
            houseB={houseB}
            playersA={playersA}
            playersB={playersB}
            disabled={saving || isCompleted}
            onCommit={handleCommit}
          />
        )}
      </div>

      {/* Recent Updates */}
      <div className="broadcast-card rounded-3xl p-4">
        <h3 className="font-display text-lg font-extrabold uppercase text-white mb-3">
          Recent Updates ({events.length})
        </h3>
        {events.length === 0 ? (
          <p className="text-xs text-slate-400">No updates yet.</p>
        ) : (
          <div className="space-y-1.5 max-h-60 overflow-y-auto">
            {events.slice(0, 20).map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-[#111914] border border-white/10 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono-score text-[10px] text-slate-400">
                    #{ev.sequenceNumber}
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

      {/* Finalize Confirmation Modal */}
      {finalizeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-[#0C110E] p-6 space-y-5 shadow-2xl">
            <h2 className="font-display text-2xl font-extrabold uppercase text-white">
              Finalize Regular Game
            </h2>

            <div className="rounded-2xl bg-[#121A15] border border-white/10 p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Final Score:</span>
                <strong className="font-mono-score text-white">{computedSummary.finalScore}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Winner:</span>
                <strong className="text-[#4ADE80]">
                  {computedSummary.winnerSide === 'A'
                    ? match.sideA.name
                    : computedSummary.winnerSide === 'B'
                      ? match.sideB.name
                      : 'Draw / Tie'}
                </strong>
              </div>
              <div className="pt-2 border-t border-white/10 text-[11px] text-[#4ADE80]">
                Regular Game — will NOT affect Tournament Standings or House Points.
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                Result Summary
              </label>
              <input
                value={overrideSummary}
                onChange={(e) => setOverrideSummary(e.target.value)}
                className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-sm text-white"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                disabled={saving}
                onClick={handleFinalize}
                className="flex-1 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#050706] py-3 text-sm font-extrabold uppercase cursor-pointer"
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

      <QrShareModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        path={`/personal/${match.id}`}
        title="Scan to View Regular Game Scoreboard"
      />
    </div>
  );
}
