import React, { useState } from 'react';
import { Megaphone, Trash2, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLeague } from '../../context/LeagueContext';
import { deleteAnnouncement, saveAnnouncement } from '../../services/dataService';
import { formatRelativeTime } from '../../lib/format';

export function AdminAnnouncementsTab({ onToast }: { onToast: (msg: string) => void }) {
  const { profile } = useAuth();
  const { data, refresh } = useLeague();

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [priority, setPriority] = useState<'normal' | 'important' | 'urgent'>('normal');
  const [busy, setBusy] = useState(false);

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await saveAnnouncement(profile, {
        title: title.trim(),
        content: content.trim(),
        priority,
        is_published: true,
      });
      await refresh();
      setTitle('');
      setContent('');
      onToast('Announcement published');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to post announcement');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form onSubmit={handlePost} className="lg:col-span-5 broadcast-card rounded-2xl p-5 space-y-4 h-fit">
        <h3 className="font-display text-xl font-bold uppercase text-white flex items-center gap-2">
          <Megaphone className="w-5 h-5 text-[#4ADE80]" /> Post League Announcement
        </h3>
        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Title</label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Rain delay on Central Oval"
            className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Priority</label>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as typeof priority)}
            className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs text-white"
          >
            <option value="normal">Normal</option>
            <option value="important">Important</option>
            <option value="urgent">Urgent Alert</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Message</label>
          <textarea
            required
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Details visible to all hostel viewers..."
            className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs text-white"
          />
        </div>
        <button
          disabled={busy}
          type="submit"
          className="w-full rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#050706] py-2.5 text-xs font-extrabold uppercase  cursor-pointer"
        >
          Publish Announcement
        </button>
      </form>

      <div className="lg:col-span-7 space-y-3">
        {data.announcements.map((a) => (
          <div key={a.id} className="broadcast-card rounded-2xl p-4 flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="rounded bg-[#22C55E]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#4ADE80]">
                  {a.priority}
                </span>
                {!a.is_published && (
                  <span className="rounded bg-[#22C55E]/20 px-2 py-0.5 text-[10px] font-bold uppercase text-[#4ADE80]">
                    DRAFT
                  </span>
                )}
                <span className="text-[11px] text-slate-400">{formatRelativeTime(a.created_at)}</span>
              </div>
              <h4 className="font-bold text-sm text-white">{a.title}</h4>
              <p className="text-xs text-slate-300">{a.content}</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={async () => {
                  await saveAnnouncement(profile, { ...a, is_published: !a.is_published });
                  await refresh();
                  onToast(a.is_published ? 'Announcement hidden' : 'Announcement published');
                }}
                title={a.is_published ? 'Unpublish' : 'Publish'}
                className="rounded-lg bg-[#22C55E]/15 border border-white/12 p-2 text-slate-300 hover:text-[#050706] cursor-pointer"
              >
                {a.is_published ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={async () => {
                  await deleteAnnouncement(profile, a.id);
                  await refresh();
                  onToast('Announcement deleted');
                }}
                title="Delete"
                className="rounded-lg bg-red-500/15 border border-red-500/35 p-2 text-red-400 hover:bg-red-500/20 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
