import React, { useState } from 'react';
import { FlaskConical, RotateCcw, ChevronUp, ChevronDown } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLeague } from '../../context/LeagueContext';
import { resetDemoSandbox } from '../../services/dataService';

export function DemoBanner() {
  const { isDemoMode, data, refresh } = useLeague();
  const { profile, switchDemoRole } = useAuth();
  const [expanded, setExpanded] = useState(false);

  if (!isDemoMode) return null;

  const currentLabel = !profile
    ? 'Viewer'
    : profile.role === 'super_admin'
      ? 'Admin'
      : 'Scorer';

  return (
    <div className="fixed bottom-4 right-4 z-40">
      {expanded ? (
        <div className="rounded-2xl bg-[#0C120E]/95 backdrop-blur-xl border border-[#22C55E]/30 shadow-2xl p-3 w-64 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#4ADE80]">
              <FlaskConical className="w-3.5 h-3.5" /> Demo Sandbox
            </span>
            <button
              onClick={() => setExpanded(false)}
              className="p-1 rounded-lg text-slate-400 hover:bg-white/10 cursor-pointer"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>
          <select
            aria-label="Switch demo role"
            value={profile?.id ?? ''}
            onChange={(e) => switchDemoRole(e.target.value || null)}
            className="w-full rounded-xl bg-[#131C17] border border-white/10 px-2.5 py-2 text-xs font-semibold text-white outline-none cursor-pointer"
          >
            <option value="">Public Viewer</option>
            {data.profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.role === 'super_admin' ? 'Super Admin' : 'Score Updater'}: {p.full_name.replace(/\s*\(.*\)/, '')}
              </option>
            ))}
          </select>
          <button
            onClick={async () => {
              await resetDemoSandbox();
              await refresh();
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/8 hover:bg-white/15 py-1.5 font-semibold text-slate-300 cursor-pointer transition"
          >
            <RotateCcw className="w-3 h-3" /> Reset Sample Data
          </button>
        </div>
      ) : (
        <button
          onClick={() => setExpanded(true)}
          className="keep-white inline-flex items-center gap-2 rounded-full bg-[#0E1611] hover:bg-[#15221A] border border-[#22C55E]/35 text-white px-3.5 py-2 text-xs font-semibold shadow-lg transition cursor-pointer"
        >
          <FlaskConical className="w-3.5 h-3.5 text-[#4ADE80]" />
          <span>Demo · {currentLabel}</span>
          <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
        </button>
      )}
    </div>
  );
}
