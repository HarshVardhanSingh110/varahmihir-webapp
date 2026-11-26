import React from 'react';
import { Bell, Megaphone, X } from 'lucide-react';
import { useLeague } from '../../context/LeagueContext';
import { formatRelativeTime } from '../../lib/format';

export function AnnouncementsDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data } = useLeague();
  const published = data.announcements.filter((a) => a.is_published);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#141E3A]/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full bg-[#0C110E] border-l border-white/10 flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#4ADE80]" />
            <h2 className="font-display text-xl font-extrabold uppercase text-white">
              Announcements
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {published.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-400">
              No announcements posted yet.
            </div>
          ) : (
            published.map((ann) => (
              <div
                key={ann.id}
                className={`rounded-2xl border p-4 ${
                  ann.priority === 'urgent'
                    ? 'bg-[#22C55E]/12 border-[#22C55E]/30'
                    : ann.priority === 'important'
                      ? 'bg-[#22C55E]/15 border-[#22C55E]/35'
                      : 'bg-[#111914] border-white/10'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      ann.priority === 'urgent'
                        ? 'bg-amber-200/70 text-amber-900'
                        : ann.priority === 'important'
                          ? 'bg-[#22C55E]/15 text-[#4ADE80]'
                          : 'bg-slate-200/70 text-slate-300'
                    }`}
                  >
                    <Megaphone className="w-3 h-3" />
                    {ann.priority}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {formatRelativeTime(ann.created_at)}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white">{ann.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">{ann.content}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
