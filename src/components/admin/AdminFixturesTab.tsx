import React, { useState } from 'react';
import { CalendarPlus, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLeague } from '../../context/LeagueContext';
import type { CompetitionFormat } from '../../types/database';
import { createCompetition, createMatchFixture } from '../../services/dataService';
import { DEFAULT_POINTS_CONFIG } from '../../engines/standings';
import { formatMatchDateTime } from '../../lib/format';
import { StatusBadge } from '../common/StatusBadge';

export function AdminFixturesTab({ onToast }: { onToast: (msg: string) => void }) {
  const { profile } = useAuth();
  const { data, activeTournamentId, enrichedMatches, refresh } = useLeague();

  const activeComps = data.competitions.filter(
    (c) => !activeTournamentId || c.tournament_id === activeTournamentId
  );

  // Fixture form state
  const [competitionId, setCompetitionId] = useState(activeComps[0]?.id ?? '');
  const [houseAId, setHouseAId] = useState(data.houses[0]?.id ?? '');
  const [houseBId, setHouseBId] = useState(data.houses[1]?.id ?? '');
  const [scheduledAt, setScheduledAt] = useState(() => {
    const d = new Date(Date.now() + 3600_000 * 3);
    return d.toISOString().slice(0, 16);
  });
  const [venue, setVenue] = useState('Main Hostel Arena');
  const [roundName, setRoundName] = useState('League Match');
  const [bracketPos, setBracketPos] = useState('');

  // Sport-specific match config fields
  const [cricketOvers, setCricketOvers] = useState(10);
  const [vballBestOf, setVballBestOf] = useState<3 | 5>(3);
  const [towBestOf, setTowBestOf] = useState<3 | 5 | 7>(3);
  const [pbPoints, setPbPoints] = useState<11 | 15 | 21>(11);
  const [pbCategory, setPbCategory] = useState<'singles' | 'doubles'>('singles');
  const [fbHalfMin, setFbHalfMin] = useState(30);

  // New competition form
  const [newCompSportId, setNewCompSportId] = useState(data.sports[0]?.id ?? '');
  const [newCompName, setNewCompName] = useState('');
  const [newCompFormat, setNewCompFormat] = useState<CompetitionFormat>('league');

  const [busy, setBusy] = useState(false);

  const selectedComp = activeComps.find((c) => c.id === competitionId) ?? activeComps[0];
  const selectedSport = data.sports.find((s) => s.id === selectedComp?.sport_id);

  const buildMatchConfig = () => {
    switch (selectedSport?.slug) {
      case 'cricket':
        return { totalOvers: cricketOvers, maxWickets: 10, ballsPerOver: 6 };
      case 'volleyball':
        return { bestOf: vballBestOf, pointsToWinSet: 25, decidingSetPoints: 15, winByTwo: true };
      case 'tug-of-war':
        return { bestOf: towBestOf };
      case 'pickleball':
        return {
          category: selectedComp?.format === 'doubles' ? 'doubles' : selectedComp?.format === 'singles' ? 'singles' : pbCategory,
          bestOf: 3,
          pointsToWin: pbPoints,
          winByTwo: true,
        };
      case 'football':
        return { halfMinutes: fbHalfMin, extraTimeHalfMinutes: 10, allowPenalties: true };
      default:
        return { quarters: 4, quarterMinutes: 10, enableShotClock: true };
    }
  };

  const handleCreateFixture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComp || !selectedSport) return;
    setBusy(true);
    try {
      await createMatchFixture(profile, {
        competition_id: selectedComp.id,
        sport_id: selectedSport.id,
        sport_slug: selectedSport.slug,
        house_a_id: houseAId,
        house_b_id: houseBId,
        scheduled_at: new Date(scheduledAt).toISOString(),
        venue: venue.trim(),
        round_name: roundName.trim() || undefined,
        bracket_position: bracketPos ? Number(bracketPos) : null,
        match_config: buildMatchConfig(),
      });
      await refresh();
      onToast('Match fixture scheduled successfully');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to create fixture');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateRoundRobin = async () => {
    if (!selectedComp || !selectedSport) return;
    const activeHouses = data.houses.filter((h) => h.is_active);
    if (activeHouses.length < 2) return;
    setBusy(true);
    try {
      let count = 0;
      const baseTime = new Date(scheduledAt).getTime();
      for (let i = 0; i < activeHouses.length; i++) {
        for (let j = i + 1; j < activeHouses.length; j++) {
          await createMatchFixture(profile, {
            competition_id: selectedComp.id,
            sport_id: selectedSport.id,
            sport_slug: selectedSport.slug,
            house_a_id: activeHouses[i].id,
            house_b_id: activeHouses[j].id,
            scheduled_at: new Date(baseTime + count * 3600_000 * 2).toISOString(),
            venue: venue.trim() || 'Main Hostel Arena',
            round_name: `Round Robin #${count + 1}`,
            match_config: buildMatchConfig(),
          });
          count += 1;
        }
      }
      await refresh();
      onToast(`Generated ${count} Round-Robin fixtures for ${selectedComp.name}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Round robin generation failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateComp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTournamentId) return;
    setBusy(true);
    try {
      await createCompetition(profile, {
        tournament_id: activeTournamentId,
        sport_id: newCompSportId,
        name: newCompName.trim(),
        format: newCompFormat,
        points_configuration: { ...DEFAULT_POINTS_CONFIG },
      });
      await refresh();
      setNewCompName('');
      onToast('Competition created');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to create competition');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Schedule Match Form */}
        <form onSubmit={handleCreateFixture} className="lg:col-span-7 broadcast-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-xl font-bold uppercase text-white">
              Schedule New Match Fixture
            </h3>
            <button
              type="button"
              disabled={busy}
              onClick={handleGenerateRoundRobin}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#22C55E]/12 hover:bg-[#22C55E]/20 border border-[#22C55E]/30 px-3 py-1.5 text-xs font-bold text-[#4ADE80] cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" /> Auto Round-Robin
            </button>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Competition / Sport</label>
            <select
              value={selectedComp?.id ?? ''}
              onChange={(e) => setCompetitionId(e.target.value)}
              className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-sm text-white"
            >
              {activeComps.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.format})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">House A</label>
              <select
                value={houseAId}
                onChange={(e) => setHouseAId(e.target.value)}
                className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-sm text-white"
              >
                {data.houses.filter((h) => h.is_active).map((h) => (
                  <option key={h.id} value={h.id}>{h.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">House B</label>
              <select
                value={houseBId}
                onChange={(e) => setHouseBId(e.target.value)}
                className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-sm text-white"
              >
                {data.houses.filter((h) => h.is_active).map((h) => (
                  <option key={h.id} value={h.id}>{h.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Date & Time</label>
              <input
                type="datetime-local"
                required
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Venue</label>
              <input
                required
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Round Label</label>
              <input
                value={roundName}
                onChange={(e) => setRoundName(e.target.value)}
                placeholder="League / Semi-Final / Final"
                className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Bracket Slot (Optional)</label>
              <input
                type="number"
                value={bracketPos}
                onChange={(e) => setBracketPos(e.target.value)}
                placeholder="1, 2, 3..."
                className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          {/* Sport-Specific Format Configuration */}
          <div className="rounded-xl bg-[#121A15] border border-white/10 p-3 flex flex-wrap items-center gap-4 text-xs">
            <span className="font-bold uppercase text-[#4ADE80]">Match Rules:</span>
            {selectedSport?.slug === 'cricket' && (
              <label className="flex items-center gap-2">
                Overs:
                <input
                  type="number"
                  min={2}
                  max={50}
                  value={cricketOvers}
                  onChange={(e) => setCricketOvers(Number(e.target.value))}
                  className="w-16 rounded bg-[#111914] border border-white/12 px-2 py-1 text-white"
                />
              </label>
            )}
            {selectedSport?.slug === 'volleyball' && (
              <label className="flex items-center gap-2">
                Format:
                <select
                  value={vballBestOf}
                  onChange={(e) => setVballBestOf(Number(e.target.value) as 3 | 5)}
                  className="rounded bg-[#111914] border border-white/12 px-2 py-1 text-white"
                >
                  <option value={3}>Best of 3 Sets</option>
                  <option value={5}>Best of 5 Sets</option>
                </select>
              </label>
            )}
            {selectedSport?.slug === 'tug-of-war' && (
              <label className="flex items-center gap-2">
                Rounds:
                <select
                  value={towBestOf}
                  onChange={(e) => setTowBestOf(Number(e.target.value) as 3 | 5 | 7)}
                  className="rounded bg-[#111914] border border-white/12 px-2 py-1 text-white"
                >
                  <option value={3}>Best of 3</option>
                  <option value={5}>Best of 5</option>
                  <option value={7}>Best of 7</option>
                </select>
              </label>
            )}
            {selectedSport?.slug === 'pickleball' && (
              <>
                <label className="flex items-center gap-2">
                  Category:
                  <select
                    value={pbCategory}
                    onChange={(e) => setPbCategory(e.target.value as 'singles' | 'doubles')}
                    className="rounded bg-[#111914] border border-white/12 px-2 py-1 text-white"
                  >
                    <option value="singles">Singles</option>
                    <option value="doubles">Doubles</option>
                  </select>
                </label>
                <label className="flex items-center gap-2">
                  Points:
                  <select
                    value={pbPoints}
                    onChange={(e) => setPbPoints(Number(e.target.value) as 11 | 15 | 21)}
                    className="rounded bg-[#111914] border border-white/12 px-2 py-1 text-white"
                  >
                    <option value={11}>11 Points</option>
                    <option value={15}>15 Points</option>
                    <option value={21}>21 Points</option>
                  </select>
                </label>
              </>
            )}
            {selectedSport?.slug === 'football' && (
              <label className="flex items-center gap-2">
                Half Duration (min):
                <input
                  type="number"
                  min={10}
                  max={45}
                  value={fbHalfMin}
                  onChange={(e) => setFbHalfMin(Number(e.target.value))}
                  className="w-16 rounded bg-[#111914] border border-white/12 px-2 py-1 text-white"
                />
              </label>
            )}
            {selectedSport?.slug === 'basketball' && (
              <span className="text-slate-300">4 Quarters × 10 min · 24s Shot Clock</span>
            )}
          </div>

          <button
            disabled={busy}
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#050706] py-2.5 text-xs font-extrabold uppercase  cursor-pointer"
          >
            <CalendarPlus className="w-4 h-4" /> Create Fixture
          </button>
        </form>

        {/* Create Competition Card */}
        <form onSubmit={handleCreateComp} className="lg:col-span-5 broadcast-card rounded-2xl p-5 space-y-4 h-fit">
          <h3 className="font-display text-xl font-bold uppercase text-white">
            Create Sport Competition
          </h3>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Sport</label>
            <select
              value={newCompSportId}
              onChange={(e) => setNewCompSportId(e.target.value)}
              className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-sm text-white"
            >
              {data.sports.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Competition Name</label>
            <input
              required
              value={newCompName}
              onChange={(e) => setNewCompName(e.target.value)}
              placeholder="e.g. Varamihir Pickleball Mixed Doubles"
              className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">Format</label>
            <select
              value={newCompFormat}
              onChange={(e) => setNewCompFormat(e.target.value as CompetitionFormat)}
              className="w-full rounded-xl bg-[#111914] border border-white/12 px-3 py-2 text-sm text-white"
            >
              <option value="league">League / Round Robin</option>
              <option value="knockout">Knockout Bracket</option>
              <option value="group_knockout">Group + Knockout</option>
              <option value="singles">Singles (Pickleball)</option>
              <option value="doubles">Doubles (Pickleball)</option>
            </select>
          </div>
          <button
            disabled={busy}
            type="submit"
            className="w-full rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#050706]  py-2.5 text-xs font-extrabold uppercase text-white cursor-pointer"
          >
            Add Competition
          </button>
        </form>
      </div>

      {/* Scheduled Matches Quick Table */}
      <div className="broadcast-card rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 bg-[#111914]">
          <h3 className="font-display text-lg font-bold uppercase text-white">
            All Scheduled & Active Fixtures ({enrichedMatches.length})
          </h3>
        </div>
        <div className="max-h-80 overflow-y-auto divide-y divide-white/8">
          {enrichedMatches.map((m) => (
            <div key={m.id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-bold text-white">
                  {m.houseA?.name} vs {m.houseB?.name}
                </span>
                <span className="text-slate-400 ml-2">
                  {m.sport?.name} · {m.venue} · {formatMatchDateTime(m.scheduled_at)}
                </span>
              </div>
              <StatusBadge status={m.status} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
