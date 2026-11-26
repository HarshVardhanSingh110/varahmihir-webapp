import React, { useState } from 'react';
import { UserCheck, Trash2, Shield } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLeague } from '../../context/LeagueContext';
import type { UserRole } from '../../types/database';
import {
  assignMatchUpdater,
  removeMatchUpdater,
  updateUserRole,
} from '../../services/dataService';

export function AdminAssignmentsTab({ onToast }: { onToast: (msg: string) => void }) {
  const { profile } = useAuth();
  const { data, enrichedMatches, refresh } = useLeague();

  const [matchId, setMatchId] = useState(enrichedMatches[0]?.id ?? '');
  const scorers = data.profiles.filter((p) => p.role === 'score_updater' || p.role === 'super_admin');
  const [updaterId, setUpdaterId] = useState(scorers[0]?.id ?? '');

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchId || !updaterId) return;
    try {
      await assignMatchUpdater(profile, matchId, updaterId);
      await refresh();
      onToast('Score updater assigned to match');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Assignment failed');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Match Assignment Panel */}
      <div className="lg:col-span-7 space-y-4">
        <form onSubmit={handleAssign} className="broadcast-card rounded-2xl p-5 space-y-4">
          <h3 className="font-display text-xl font-bold uppercase text-white flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-emerald-400" /> Assign Score Updater to Match
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={matchId}
              onChange={(e) => setMatchId(e.target.value)}
              className="rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs text-white"
            >
              {enrichedMatches.map((m) => (
                <option key={m.id} value={m.id}>
                  [{m.status.toUpperCase()}] {m.sport?.name}: {m.houseA?.short_name} vs {m.houseB?.short_name}
                </option>
              ))}
            </select>
            <select
              value={updaterId}
              onChange={(e) => setUpdaterId(e.target.value)}
              className="rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs text-white"
            >
              {scorers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.full_name} ({u.role})
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2.5 text-xs font-extrabold uppercase text-white cursor-pointer"
          >
            Assign Updater
          </button>
        </form>

        {/* Current Assignments List */}
        <div className="broadcast-card rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 bg-[#111914]">
            <h4 className="font-display text-base font-bold uppercase text-white">
              Active Match Assignments ({data.matchUpdaters.length})
            </h4>
          </div>
          <div className="divide-y divide-white/8 max-h-96 overflow-y-auto">
            {data.matchUpdaters.map((mu) => {
              const m = enrichedMatches.find((x) => x.id === mu.match_id);
              const u = data.profiles.find((p) => p.id === mu.updater_user_id);
              return (
                <div key={mu.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-bold text-white">
                      {m ? `${m.sport?.name}: ${m.houseA?.name} vs ${m.houseB?.name}` : mu.match_id}
                    </div>
                    <div className="text-slate-400">
                      Assigned to: <strong className="text-[#4ADE80]">{u?.full_name || mu.updater_user_id}</strong>
                    </div>
                  </div>
                  <button
                    onClick={async () => {
                      await removeMatchUpdater(profile, mu.match_id, mu.updater_user_id);
                      await refresh();
                      onToast('Assignment removed');
                    }}
                    className="rounded-lg bg-red-500/15 hover:bg-red-500/20 border border-red-500/35 p-2 text-red-400 cursor-pointer"
                    title="Remove assignment"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* User Accounts & Roles Panel */}
      <div className="lg:col-span-5 broadcast-card rounded-2xl overflow-hidden h-fit">
        <div className="px-4 py-3 border-b border-white/10 bg-[#111914] flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#4ADE80]" />
          <h3 className="font-display text-lg font-bold uppercase text-white">
            User Accounts & Roles
          </h3>
        </div>
        <div className="divide-y divide-white/8">
          {data.profiles.map((u) => (
            <div key={u.id} className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <div className="font-bold text-white truncate">{u.full_name}</div>
                <div className="text-slate-400 truncate">{u.email}</div>
              </div>
              <select
                value={u.role}
                disabled={u.id === profile?.id}
                onChange={async (e) => {
                  await updateUserRole(profile, u.id, e.target.value as UserRole);
                  await refresh();
                  onToast(`Updated role for ${u.full_name}`);
                }}
                className="rounded-lg bg-[#111914] border border-white/12 px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                <option value="viewer">Public Viewer</option>
                <option value="score_updater">Score Updater</option>
                <option value="super_admin">Super Admin</option>
              </select>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
