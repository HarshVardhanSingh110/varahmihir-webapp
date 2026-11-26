import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, Shield, User, Calendar } from 'lucide-react';
import { useLeague } from '../../context/LeagueContext';
import { HouseBadge } from './HouseBadge';
import { StatusBadge } from './StatusBadge';

export function SearchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, enrichedMatches } = useLeague();
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (open) onClose();
      } else if (e.key === 'Escape' && open) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const q = query.trim().toLowerCase();

  const matchedHouses = useMemo(() => {
    if (!q) return data.houses.slice(0, 4);
    return data.houses.filter(
      (h) => h.name.toLowerCase().includes(q) || h.short_name.toLowerCase().includes(q)
    );
  }, [data.houses, q]);

  const matchedPlayers = useMemo(() => {
    if (!q) return data.players.slice(0, 4);
    return data.players
      .filter((p) => p.full_name.toLowerCase().includes(q) || String(p.jersey_number ?? '').includes(q))
      .slice(0, 6);
  }, [data.players, q]);

  const matchedMatches = useMemo(() => {
    if (!q) return enrichedMatches.slice(0, 4);
    return enrichedMatches
      .filter((m) => {
        const text = `${m.houseA?.name ?? ''} ${m.houseB?.name ?? ''} ${m.sport?.name ?? ''} ${m.venue}`.toLowerCase();
        return text.includes(q);
      })
      .slice(0, 6);
  }, [enrichedMatches, q]);

  if (!open) return null;

  const go = (path: string) => {
    navigate(path);
    onClose();
    setQuery('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#141E3A]/45 backdrop-blur-sm p-4 pt-16 sm:pt-24"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-3xl border border-white/10 bg-[#0C110E] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/8 px-5 py-4">
          <Search className="w-5 h-5 text-[#4ADE80] shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search houses, players, sports, or matches..."
            className="w-full bg-transparent text-sm sm:text-base text-white placeholder-slate-400 outline-none"
          />
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto divide-y divide-white/8 p-2">
          {matchedHouses.length > 0 && (
            <div className="p-2">
              <div className="px-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-[#4ADE80]" />
                Houses
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {matchedHouses.map((h) => (
                  <button
                    key={h.id}
                    onClick={() => go(`/houses/${h.id}`)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-[#121A15] transition cursor-pointer"
                  >
                    <HouseBadge house={h} size="sm" />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">{h.name}</div>
                      <div className="text-xs text-slate-400">{h.short_name}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedMatches.length > 0 && (
            <div className="p-2">
              <div className="px-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#4ADE80]" />
                Matches
              </div>
              <div className="space-y-1">
                {matchedMatches.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => go(`/match/${m.id}`)}
                    className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-[#121A15] transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {m.houseA?.name} vs {m.houseB?.name}
                      </div>
                      <div className="text-xs text-slate-400">
                        {m.sport?.name} · {m.venue}
                      </div>
                    </div>
                    <StatusBadge status={m.status} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedPlayers.length > 0 && (
            <div className="p-2">
              <div className="px-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#4ADE80]" />
                Players
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {matchedPlayers.map((p) => {
                  const house = data.houses.find((h) => h.id === p.house_id);
                  return (
                    <button
                      key={p.id}
                      onClick={() => go(`/players/${p.id}`)}
                      className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left hover:bg-[#121A15] transition cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">
                          {p.full_name}
                        </div>
                        <div className="text-xs text-slate-400">
                          {house?.name ?? 'House'} {p.jersey_number !== null ? `· #${p.jersey_number}` : ''}
                        </div>
                      </div>
                      {house && <HouseBadge house={house} size="xs" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {matchedHouses.length === 0 && matchedMatches.length === 0 && matchedPlayers.length === 0 && (
            <div className="py-10 text-center text-sm text-slate-400">
              No results found for "{query}".
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
