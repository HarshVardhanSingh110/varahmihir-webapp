import React, { useState } from 'react';
import { Award, RefreshCw, Save, Settings } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLeague } from '../../context/LeagueContext';
import type { PointsConfiguration } from '../../types/database';
import {
  awardCompetitionPlacement,
  recalculateTournamentPoints,
  updateCompetitionPoints,
  updateTournamentSettings,
} from '../../services/dataService';

export function AdminPointsSettingsTab({ onToast }: { onToast: (msg: string) => void }) {
  const { profile } = useAuth();
  const { data, activeTournament, refresh } = useLeague();

  const comps = data.competitions.filter(
    (c) => !activeTournament || c.tournament_id === activeTournament.id
  );

  const [selectedCompId, setSelectedCompId] = useState(comps[0]?.id ?? '');
  const selectedComp = comps.find((c) => c.id === selectedCompId) ?? comps[0];

  const [pts, setPts] = useState<PointsConfiguration>(
    selectedComp?.points_configuration ?? {
      win: 10,
      draw: 5,
      loss: 0,
      participation: 2,
      gold: 25,
      silver: 15,
      bronze: 10,
    }
  );

  // Podium award state
  const [podiumCompId, setPodiumCompId] = useState(comps[0]?.id ?? '');
  const [podiumHouseId, setPodiumHouseId] = useState(data.houses[0]?.id ?? '');
  const [podiumPos, setPodiumPos] = useState<'gold' | 'silver' | 'bronze' | 'bonus'>('gold');
  const [podiumReason, setPodiumReason] = useState('');

  // League settings state
  const [leagueName, setLeagueName] = useState(
    activeTournament?.settings.league_name ?? 'VARAMIHIR SPORTS'
  );
  const [leagueAcronym, setLeagueAcronym] = useState(
    activeTournament?.settings.league_acronym ?? 'VS'
  );
  const [tagline, setTagline] = useState(
    activeTournament?.settings.tagline ?? 'INTER-HOUSE LIVE SCORES'
  );
  const [startDate, setStartDate] = useState(activeTournament?.start_date ?? '');
  const [endDate, setEndDate] = useState(activeTournament?.end_date ?? '');

  const [busy, setBusy] = useState(false);

  const handleCompChange = (id: string) => {
    setSelectedCompId(id);
    const c = comps.find((x) => x.id === id);
    if (c) setPts({ ...c.points_configuration });
  };

  const handleSaveRules = async (recalc: boolean) => {
    if (!selectedComp || !activeTournament) return;
    setBusy(true);
    try {
      await updateCompetitionPoints(profile, selectedComp.id, pts);
      if (recalc) {
        const count = await recalculateTournamentPoints(profile, activeTournament.id);
        onToast(`Points rules saved & recalculated across ${count} completed matches!`);
      } else {
        onToast('Points rules saved for future matches');
      }
      await refresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update points rules');
    } finally {
      setBusy(false);
    }
  };

  const handleAwardPodium = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTournament) return;
    setBusy(true);
    try {
      await awardCompetitionPlacement({
        actor: profile,
        tournamentId: activeTournament.id,
        competitionId: podiumCompId || comps[0]?.id,
        houseId: podiumHouseId,
        position: podiumPos,
        reason: podiumReason.trim() || `${podiumPos.toUpperCase()} Placement Award`,
      });
      await refresh();
      setPodiumReason('');
      onToast(`Awarded ${podiumPos.toUpperCase()} placement points`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to award placement');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveLeagueSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTournament) return;
    setBusy(true);
    try {
      await updateTournamentSettings(profile, activeTournament.id, {
        start_date: startDate,
        end_date: endDate,
        settings: {
          ...activeTournament.settings,
          league_name: leagueName.trim(),
          league_acronym: leagueAcronym.trim().toUpperCase(),
          tagline: tagline.trim(),
        },
      });
      await refresh();
      onToast('League branding & tournament dates updated');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save league settings');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Competition Points Config */}
        <div className="lg:col-span-7 broadcast-card rounded-2xl p-5 space-y-4">
          <h3 className="font-display text-xl font-bold uppercase text-white">
            Configurable Championship Scoring Rules
          </h3>
          <select
            value={selectedComp?.id ?? ''}
            onChange={(e) => handleCompChange(e.target.value)}
            className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-sm text-white"
          >
            {comps.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {(
              [
                ['win', 'Match Win'],
                ['draw', 'Draw / Tie'],
                ['loss', 'Match Loss'],
                ['participation', 'Participation'],
                ['gold', '🥇 1st (Gold)'],
                ['silver', '🥈 2nd (Silver)'],
                ['bronze', '🥉 3rd (Bronze)'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">{label}</label>
                <input
                  type="number"
                  value={pts[key]}
                  onChange={(e) => setPts((p) => ({ ...p, [key]: Number(e.target.value) }))}
                  className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-sm font-mono-score text-white"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              disabled={busy}
              onClick={() => handleSaveRules(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#050706] px-4 py-2.5 text-xs font-extrabold uppercase  cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Save & Recalculate Standings
            </button>
            <button
              disabled={busy}
              onClick={() => handleSaveRules(false)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#121A15] hover:bg-[#22C55E]/25 border border-white/12 px-4 py-2.5 text-xs font-bold text-[#050706] cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Save Only
            </button>
          </div>
        </div>

        {/* Award Podium Placement (Gold/Silver/Bronze) */}
        <form onSubmit={handleAwardPodium} className="lg:col-span-5 broadcast-card rounded-2xl p-5 space-y-4">
          <h3 className="font-display text-xl font-bold uppercase text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400" /> Award Podium Medal / Bonus
          </h3>
          <select
            value={podiumCompId}
            onChange={(e) => setPodiumCompId(e.target.value)}
            className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs text-white"
          >
            {comps.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-3">
            <select
              value={podiumHouseId}
              onChange={(e) => setPodiumHouseId(e.target.value)}
              className="rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs text-white"
            >
              {data.houses.filter((h) => h.is_active).map((h) => (
                <option key={h.id} value={h.id}>{h.name}</option>
              ))}
            </select>
            <select
              value={podiumPos}
              onChange={(e) => setPodiumPos(e.target.value as typeof podiumPos)}
              className="rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs text-white"
            >
              <option value="gold">🥇 Gold (1st Place)</option>
              <option value="silver">🥈 Silver (2nd Place)</option>
              <option value="bronze">🥉 Bronze (3rd Place)</option>
              <option value="bonus">Bonus Points</option>
            </select>
          </div>

          <input
            value={podiumReason}
            onChange={(e) => setPodiumReason(e.target.value)}
            placeholder="Reason (e.g. Tug of War Champions 2026)"
            className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs text-white"
          />

          <button
            disabled={busy}
            type="submit"
            className="w-full rounded-xl bg-[#22C55E] hover:bg-[#16A34A] py-2.5 text-xs font-extrabold uppercase text-[#050706] cursor-pointer"
          >
            Award Placement Points
          </button>
        </form>
      </div>

      {/* League Branding & Tournament Dates */}
      <form onSubmit={handleSaveLeagueSettings} className="broadcast-card rounded-2xl p-5 space-y-4">
        <h3 className="font-display text-xl font-bold uppercase text-white flex items-center gap-2">
          <Settings className="w-5 h-5 text-[#4ADE80]" /> League Identity & Tournament Schedule
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">League Name</label>
            <input
              value={leagueName}
              onChange={(e) => setLeagueName(e.target.value)}
              className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Acronym</label>
            <input
              maxLength={4}
              value={leagueAcronym}
              onChange={(e) => setLeagueAcronym(e.target.value.toUpperCase())}
              className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs font-mono-score text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs text-white"
            />
          </div>
        </div>
        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Tagline</label>
          <input
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs text-white"
          />
        </div>
        <button
          disabled={busy}
          type="submit"
          className="rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#050706] px-5 py-2.5 text-xs font-extrabold uppercase  cursor-pointer"
        >
          Save League Settings
        </button>
      </form>
    </div>
  );
}
