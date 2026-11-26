import React from 'react';
import { Radio, WifiOff, RefreshCw, FlaskConical } from 'lucide-react';
import type { ConnectionState } from '../../context/LeagueContext';
import { formatRelativeTime } from '../../lib/format';

export function ConnectionStatus({
  state,
  lastSyncedAt,
  compact = false,
  onDark = false,
}: {
  state: ConnectionState;
  lastSyncedAt: string | null;
  compact?: boolean;
  onDark?: boolean;
}) {
  const styles: Record<
    ConnectionState,
    { label: string; light: string; dark: string; icon: React.ReactNode }
  > = {
    connected: {
      label: 'Live Sync',
      light: 'bg-emerald-500/15 border-emerald-500/35 text-[#4ADE80]',
      dark: 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200',
      icon: <Radio className="w-3.5 h-3.5 animate-pulse" />,
    },
    connecting: {
      label: 'Syncing...',
      light: 'bg-[#22C55E]/15 border-[#22C55E]/35 text-[#4ADE80]',
      dark: 'bg-white/15 border-white/25 text-emerald-100',
      icon: <RefreshCw className="w-3.5 h-3.5 animate-spin" />,
    },
    offline: {
      label: 'Offline',
      light: 'bg-red-500/15 border-red-500/35 text-red-400',
      dark: 'bg-red-500/20 border-red-400/50 text-red-200',
      icon: <WifiOff className="w-3.5 h-3.5" />,
    },
    demo: {
      label: 'Demo Mode',
      light: 'bg-[#22C55E]/12 border-[#22C55E]/30 text-[#4ADE80]',
      dark: 'bg-amber-400/20 border-amber-300/40 text-amber-200',
      icon: <FlaskConical className="w-3.5 h-3.5" />,
    },
  };

  const cfg = styles[state];

  return (
    <div className="inline-flex items-center gap-2 text-xs">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-bold ${
          onDark ? cfg.dark : cfg.light
        }`}
      >
        {cfg.icon}
        <span>{cfg.label}</span>
      </span>
      {!compact && lastSyncedAt && (
        <span className={`hidden sm:inline ${onDark ? 'text-emerald-100/75' : 'text-slate-400'}`}>
          {formatRelativeTime(lastSyncedAt)}
        </span>
      )}
    </div>
  );
}
