import React from 'react';
import { AlertTriangle, Inbox, RefreshCw, WifiOff } from 'lucide-react';

export function LoadingState({ message = 'Loading scores...' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="w-12 h-12 rounded-2xl bg-[#22C55E]/15 border border-[#22C55E]/35 flex items-center justify-center mb-3">
        <RefreshCw className="w-5 h-5 text-[#4ADE80] animate-spin" />
      </div>
      <p className="text-sm font-medium text-slate-400">{message}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="broadcast-card rounded-2xl p-8 text-center flex flex-col items-center">
      <div className="w-11 h-11 rounded-2xl bg-[#121A15] border border-white/10 flex items-center justify-center mb-3">
        <Inbox className="w-5 h-5 text-slate-400" />
      </div>
      <h3 className="font-display text-xl font-bold text-white uppercase">{title}</h3>
      {description && <p className="mt-1 max-w-md text-xs text-slate-400">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-red-500/35 bg-red-500/15 p-8 text-center flex flex-col items-center">
      <AlertTriangle className="w-8 h-8 text-red-500 mb-3" />
      <h3 className="font-display text-xl font-bold text-red-900 uppercase">Unable to Load Data</h3>
      <p className="mt-1 text-sm text-red-300 max-w-lg">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          Retry
        </button>
      )}
    </div>
  );
}

export function OfflineBanner() {
  return (
    <div className="bg-red-600 text-white px-4 py-2 text-xs font-semibold flex items-center justify-center gap-2">
      <WifiOff className="w-4 h-4" />
      <span>Offline — live updates will resume automatically on reconnect.</span>
    </div>
  );
}
