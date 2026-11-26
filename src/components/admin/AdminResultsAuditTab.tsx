import React, { useState } from 'react';
import { FileClock, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLeague } from '../../context/LeagueContext';
import type { ResultType } from '../../types/database';
import { adminCorrectMatchResult } from '../../services/dataService';
import { formatMatchDateTime } from '../../lib/format';

export function AdminResultsAuditTab({ onToast }: { onToast: (msg: string) => void }) {
  const { profile } = useAuth();
  const { data, enrichedMatches, refresh } = useLeague();

  const completed = enrichedMatches.filter((m) => m.status === 'completed');
  const [selectedMatchId, setSelectedMatchId] = useState(completed[0]?.id ?? '');
  const selectedMatch = completed.find((m) => m.id === selectedMatchId) ?? completed[0];

  const [winnerHouseId, setWinnerHouseId] = useState(selectedMatch?.winner_house_id ?? '');
  const [resultType, setResultType] = useState<ResultType>(selectedMatch?.result?.result_type ?? 'win');
  const [finalScore, setFinalScore] = useState(selectedMatch?.result?.final_score ?? '');
  const [resultSummary, setResultSummary] = useState(selectedMatch?.result_summary ?? '');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSelectMatch = (id: string) => {
    setSelectedMatchId(id);
    const m = completed.find((x) => x.id === id);
    if (m) {
      setWinnerHouseId(m.winner_house_id ?? '');
      setResultType(m.result?.result_type ?? 'win');
      setFinalScore(m.result?.final_score ?? '');
      setResultSummary(m.result_summary ?? '');
    }
  };

  const handleCorrect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMatch) return;
    setBusy(true);
    try {
      await adminCorrectMatchResult({
        actor: profile,
        matchId: selectedMatch.id,
        winnerHouseId: resultType === 'draw' || resultType === 'tie' || resultType === 'no_result' ? null : winnerHouseId || null,
        resultType,
        finalScore: finalScore.trim(),
        resultSummary: resultSummary.trim(),
        reason: reason.trim(),
      });
      await refresh();
      setReason('');
      onToast('Match result corrected, championship points recalculated & logged to audit trail');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Correction failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Result Correction / Reversal Form */}
      <form onSubmit={handleCorrect} className="broadcast-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-[#4ADE80]">
          <ShieldAlert className="w-5 h-5" />
          <h3 className="font-display text-xl font-bold uppercase text-white">
            Edit / Reverse Finalized Match Result (With Audit Trail)
          </h3>
        </div>
        <p className="text-xs text-slate-400">
          Changing a result automatically removes previous match points for that match, recalculates standings cleanly with zero duplicates, and writes an immutable before/after audit log.
        </p>

        {completed.length === 0 ? (
          <div className="text-xs text-slate-400 py-4">No finalized matches available yet.</div>
        ) : (
          <>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                Select Completed Match
              </label>
              <select
                value={selectedMatch?.id ?? ''}
                onChange={(e) => handleSelectMatch(e.target.value)}
                className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs text-white"
              >
                {completed.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.sport?.name}: {m.houseA?.name} vs {m.houseB?.name} ({m.result_summary || m.result?.final_score})
                  </option>
                ))}
              </select>
            </div>

            {selectedMatch && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Result Type</label>
                  <select
                    value={resultType}
                    onChange={(e) => setResultType(e.target.value as ResultType)}
                    className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs text-white"
                  >
                    <option value="win">Win</option>
                    <option value="draw">Draw</option>
                    <option value="tie">Tie</option>
                    <option value="walkover">Walkover</option>
                    <option value="no_result">No Result</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Winning House</label>
                  <select
                    disabled={['draw', 'tie', 'no_result'].includes(resultType)}
                    value={winnerHouseId}
                    onChange={(e) => setWinnerHouseId(e.target.value)}
                    className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs text-white disabled:opacity-40"
                  >
                    <option value="">None (Draw / Tie)</option>
                    <option value={selectedMatch.house_a_id}>{selectedMatch.houseA?.name}</option>
                    <option value={selectedMatch.house_b_id}>{selectedMatch.houseB?.name}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Final Score</label>
                  <input
                    required
                    value={finalScore}
                    onChange={(e) => setFinalScore(e.target.value)}
                    className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Summary Line</label>
                  <input
                    required
                    value={resultSummary}
                    onChange={(e) => setResultSummary(e.target.value)}
                    className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold uppercase text-[#4ADE80] mb-1">
                Mandatory Audit Reason *
              </label>
              <input
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Official referee review overturned late penalty / scoring typo corrected"
                className="w-full rounded-xl bg-[#111914] border border-amber-300 px-3 py-2.5 text-xs text-white"
              />
            </div>

            <button
              disabled={busy}
              type="submit"
              className="rounded-xl bg-[#22C55E] hover:bg-[#16A34A] px-5 py-2.5 text-xs font-extrabold uppercase text-[#050706] cursor-pointer"
            >
              {busy ? 'Applying Correction...' : 'Apply Correction & Recalculate Points'}
            </button>
          </>
        )}
      </form>

      {/* Immutable Audit Trail */}
      <div className="broadcast-card rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 bg-[#111914] flex items-center gap-2">
          <FileClock className="w-4 h-4 text-[#4ADE80]" />
          <h3 className="font-display text-lg font-bold uppercase text-white">
            Immutable Audit Trail ({data.auditLogs.length})
          </h3>
        </div>
        <div className="divide-y divide-white/8 max-h-[420px] overflow-y-auto">
          {data.auditLogs.map((log) => {
            const actor = data.profiles.find((p) => p.id === log.user_id);
            return (
              <div key={log.id} className="px-4 py-3 space-y-1 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[#22C55E]/15 border border-[#22C55E]/35 px-2 py-0.5 text-[10px] font-bold uppercase text-[#4ADE80]">
                      {log.action}
                    </span>
                    <span className="font-bold text-white">{actor?.full_name || log.user_id || 'System'}</span>
                  </div>
                  <span className="text-slate-400">{formatMatchDateTime(log.created_at)}</span>
                </div>
                {log.reason && <div className="text-slate-300">Reason: {log.reason}</div>}
                {log.new_data && (
                  <div className="font-mono text-[11px] text-slate-400 truncate">
                    New: {JSON.stringify(log.new_data)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
