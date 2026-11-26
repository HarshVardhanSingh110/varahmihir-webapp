import React, { useState } from 'react';
import { Plus, Upload, Check, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLeague } from '../../context/LeagueContext';
import type { House } from '../../types/database';
import { saveHouse, uploadAssetImage } from '../../services/dataService';
import { HouseBadge } from '../common/HouseBadge';

export function AdminHousesTab({ onToast }: { onToast: (msg: string) => void }) {
  const { profile } = useAuth();
  const { data, refresh } = useLeague();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [themeColor, setThemeColor] = useState('#00A3FF');
  const [description, setDescription] = useState('');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [isActive, setIsActive] = useState(true);
  const [busy, setBusy] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setShortName('');
    setThemeColor('#00A3FF');
    setDescription('');
    setLogoUrl(null);
    setIsActive(true);
  };

  const startEdit = (h: House) => {
    setEditingId(h.id);
    setName(h.name);
    setShortName(h.short_name);
    setThemeColor(h.theme_color);
    setDescription(h.description);
    setLogoUrl(h.logo_url);
    setIsActive(h.is_active);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const url = await uploadAssetImage('house-logos', file);
      setLogoUrl(url);
      onToast('House logo uploaded');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Logo upload failed');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await saveHouse(profile, {
        id: editingId ?? undefined,
        name: name.trim(),
        short_name: shortName.trim().toUpperCase(),
        theme_color: themeColor,
        description: description.trim(),
        logo_url: logoUrl,
        is_active: isActive,
      });
      await refresh();
      onToast(editingId ? 'House updated' : 'House created');
      resetForm();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save house');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form onSubmit={handleSubmit} className="lg:col-span-5 broadcast-card rounded-2xl p-5 space-y-4 h-fit">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xl font-bold uppercase text-white">
            {editingId ? 'Edit House' : 'Create Hostel House'}
          </h3>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs text-slate-400 hover:text-white cursor-pointer">
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">House Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Griffins House"
              className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Code (2-5)</label>
            <input
              required
              minLength={2}
              maxLength={5}
              value={shortName}
              onChange={(e) => setShortName(e.target.value.toUpperCase())}
              placeholder="GRF"
              className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-sm font-mono-score uppercase text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Theme Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={themeColor}
                onChange={(e) => setThemeColor(e.target.value)}
                className="h-9 w-12 rounded-lg bg-[#111914] border border-white/12 cursor-pointer"
              />
              <input
                value={themeColor}
                onChange={(e) => setThemeColor(e.target.value)}
                className="flex-1 rounded-xl bg-[#111914] border border-white/12 px-2.5 py-2 text-xs font-mono-score text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">House Logo</label>
            <label className="flex items-center justify-center gap-1.5 rounded-xl bg-[#121A15] hover:bg-[#22C55E]/25 border border-white/12 py-2 text-xs font-semibold text-[#050706] cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#4ADE80]" /> Upload Image
              <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
            </label>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Description / Motto</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Wing identity, motto, or house overview..."
            className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs text-white"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          Active in competitions
        </label>

        <button
          disabled={busy}
          type="submit"
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#050706] py-2.5 text-xs font-extrabold uppercase  cursor-pointer"
        >
          <Plus className="w-4 h-4" /> {editingId ? 'Save House Changes' : 'Add House'}
        </button>
      </form>

      {/* Existing Houses */}
      <div className="lg:col-span-7 space-y-3">
        {data.houses.map((h) => (
          <div
            key={h.id}
            className="broadcast-card rounded-2xl p-4 flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <HouseBadge house={h} size="md" />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display text-xl font-bold text-white truncate">{h.name}</span>
                  <span className="text-[11px] font-mono-score text-slate-400">{h.short_name}</span>
                  {!h.is_active && (
                    <span className="rounded bg-red-500/20 px-1.5 py-0.5 text-[10px] font-bold text-red-400">
                      INACTIVE
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-400 truncate">{h.description}</div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => startEdit(h)}
                className="rounded-lg bg-[#121A15] hover:bg-[#22C55E]/25 border border-white/12 px-3 py-1.5 text-xs font-bold text-[#050706] cursor-pointer"
              >
                Edit
              </button>
              <button
                onClick={async () => {
                  await saveHouse(profile, { ...h, is_active: !h.is_active });
                  await refresh();
                  onToast(`${h.name} ${h.is_active ? 'deactivated' : 'activated'}`);
                }}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-bold border cursor-pointer ${
                  h.is_active
                    ? 'bg-red-500/15 border-red-500/35 text-red-400 hover:bg-red-500/20'
                    : 'bg-emerald-500/15 border-emerald-500/35 text-[#4ADE80] hover:bg-emerald-500/20'
                }`}
              >
                {h.is_active ? <X className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
