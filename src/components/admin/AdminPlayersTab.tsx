import React, { useState } from 'react';
import { Plus, Upload } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLeague } from '../../context/LeagueContext';
import { savePlayer, uploadAssetImage } from '../../services/dataService';
import { HouseBadge } from '../common/HouseBadge';

export function AdminPlayersTab({ onToast }: { onToast: (msg: string) => void }) {
  const { profile } = useAuth();
  const { data, refresh } = useLeague();

  const [fullName, setFullName] = useState('');
  const [houseId, setHouseId] = useState(data.houses[0]?.id ?? '');
  const [jersey, setJersey] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [filterHouse, setFilterHouse] = useState('all');
  const [busy, setBusy] = useState(false);

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setBusy(true);
    try {
      const url = await uploadAssetImage('player-photos', f);
      setPhotoUrl(url);
      onToast('Player photo uploaded');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!houseId) return;
    setBusy(true);
    try {
      await savePlayer(profile, {
        profile_id: null,
        house_id: houseId,
        full_name: fullName.trim(),
        jersey_number: jersey ? Number(jersey) : null,
        photo_url: photoUrl,
        is_active: true,
      });
      await refresh();
      setFullName('');
      setJersey('');
      setPhotoUrl(null);
      onToast('Player added to roster');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save player');
    } finally {
      setBusy(false);
    }
  };

  const visiblePlayers = data.players.filter(
    (p) => filterHouse === 'all' || p.house_id === filterHouse
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form onSubmit={handleAdd} className="lg:col-span-4 broadcast-card rounded-2xl p-5 space-y-4 h-fit">
        <h3 className="font-display text-xl font-bold uppercase text-white">Add Player to House</h3>

        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Full Name</label>
          <input
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g. Rohan Deshpande"
            className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-sm text-white"
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">House</label>
          <select
            required
            value={houseId}
            onChange={(e) => setHouseId(e.target.value)}
            className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-sm text-white"
          >
            {data.houses.map((h) => (
              <option key={h.id} value={h.id}>{h.name}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Jersey #</label>
            <input
              type="number"
              min={0}
              max={999}
              value={jersey}
              onChange={(e) => setJersey(e.target.value)}
              placeholder="10"
              className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Photo</label>
            <label className="flex items-center justify-center gap-1 rounded-xl bg-[#121A15] border border-white/12 py-2 text-xs font-semibold text-white cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#4ADE80]" /> Upload
              <input type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
            </label>
          </div>
        </div>

        <button
          disabled={busy}
          type="submit"
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#050706] py-2.5 text-xs font-extrabold uppercase  cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Register Player
        </button>
      </form>

      <div className="lg:col-span-8 broadcast-card rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 bg-[#111914] flex items-center justify-between gap-3">
          <h3 className="font-display text-lg font-bold uppercase text-white">
            Registered Players ({visiblePlayers.length})
          </h3>
          <select
            value={filterHouse}
            onChange={(e) => setFilterHouse(e.target.value)}
            className="rounded-lg bg-[#121A15] border border-white/12 px-2.5 py-1 text-xs text-white"
          >
            <option value="all">All Houses</option>
            {data.houses.map((h) => (
              <option key={h.id} value={h.id}>{h.name}</option>
            ))}
          </select>
        </div>

        <div className="max-h-[520px] overflow-y-auto divide-y divide-white/8">
          {visiblePlayers.map((p) => {
            const h = data.houses.find((x) => x.id === p.house_id);
            return (
              <div key={p.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <HouseBadge house={h} size="xs" />
                  <div>
                    <div className="text-sm font-bold text-white">
                      {p.full_name}
                      {p.jersey_number !== null && (
                        <span className="ml-2 font-mono-score text-xs text-[#4ADE80]">#{p.jersey_number}</span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400">{h?.name}</div>
                  </div>
                </div>
                <button
                  onClick={async () => {
                    await savePlayer(profile, { ...p, is_active: !p.is_active });
                    await refresh();
                    onToast(`${p.full_name} ${p.is_active ? 'deactivated' : 'reactivated'}`);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border cursor-pointer ${
                    p.is_active
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-[#4ADE80]'
                      : 'bg-[#22C55E]/15 border-white/12 text-slate-400'
                  }`}
                >
                  {p.is_active ? 'Active' : 'Inactive'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
