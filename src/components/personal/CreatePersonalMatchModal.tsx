import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Plus, Users, X } from 'lucide-react';
import type { SportSlug } from '../../types/database';
import type { PersonalMatchType } from '../../types/personal';
import { ALL_SPORT_SLUGS } from '../../engines/standings';
import { SPORT_META } from '../common/SportIcon';
import { useLeague } from '../../context/LeagueContext';
import { useAuth } from '../../context/AuthContext';
import { createPersonalMatch } from '../../services/personalMatchService';

interface CreatePersonalMatchModalProps {
  open: boolean;
  onClose: () => void;
}

const SIDE_COLORS = ['#22C55E', '#3B82F6', '#F59E0B', '#EF4444', '#A855F7', '#06B6D4'];

const DEFAULT_VENUES: Record<SportSlug, string> = {
  cricket: 'Hostel Main Ground',
  pickleball: 'Hostel Pickleball Court',
  basketball: 'Basketball Court',
  volleyball: 'Volleyball Court',
  football: 'Hostel Football Turf',
  'tug-of-war': 'Central Courtyard',
};

export function CreatePersonalMatchModal({ open, onClose }: CreatePersonalMatchModalProps) {
  const navigate = useNavigate();
  const { data, refreshPersonalMatches } = useLeague();
  const { profile, isAdmin } = useAuth();

  const [sportSlug, setSportSlug] = useState<SportSlug>('cricket');
  const [matchType, setMatchType] = useState<PersonalMatchType>('team_vs_team');
  const [title, setTitle] = useState('');
  const [venue, setVenue] = useState(DEFAULT_VENUES.cricket);

  const [sideAName, setSideAName] = useState('3rd Year');
  const [sideBName, setSideBName] = useState('4th Year');
  const [sideAColor, setSideAColor] = useState('#22C55E');
  const [sideBColor, setSideBColor] = useState('#3B82F6');

  // Roster inputs (comma/newline for teams, or Partner 1 & 2 for doubles)
  const [rosterAText, setRosterAText] = useState('');
  const [rosterBText, setRosterBText] = useState('');
  const [doublesA1, setDoublesA1] = useState('');
  const [doublesA2, setDoublesA2] = useState('');
  const [doublesB1, setDoublesB1] = useState('');
  const [doublesB2, setDoublesB2] = useState('');

  // Sport-specific rules
  const [cricketOvers, setCricketOvers] = useState(6);
  const [cricketWickets, setCricketWickets] = useState(10);
  const [pbCategory, setPbCategory] = useState<'singles' | 'doubles'>('singles');
  const [pbPoints, setPbPoints] = useState<11 | 15 | 21>(11);
  const [pbBestOf, setPbBestOf] = useState<1 | 3 | 5>(3);
  const [pbMode, setPbMode] = useState<'sideout' | 'rally'>('sideout');
  const [bbQuarters, setBbQuarters] = useState<2 | 4>(4);
  const [bbQuarterMins, setBbQuarterMins] = useState<5 | 8 | 10>(10);
  const [bbShotClock, setBbShotClock] = useState(true);
  const [vbBestOf, setVbBestOf] = useState<3 | 5>(3);
  const [vbPoints, setVbPoints] = useState<15 | 21 | 25>(25);
  const [fbHalfMins, setFbHalfMins] = useState(25);
  const [fbPenalties, setFbPenalties] = useState(true);
  const [towBestOf, setTowBestOf] = useState<3 | 5>(3);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open || !isAdmin) return null;

  const handleSelectSport = (slug: SportSlug) => {
    setSportSlug(slug);
    setVenue(DEFAULT_VENUES[slug]);
    if (slug === 'pickleball') {
      if (matchType === 'team_vs_team') {
        setMatchType('player_vs_player');
        setPbCategory('singles');
        if (sideAName === '3rd Year') setSideAName('');
        if (sideBName === '4th Year') setSideBName('');
      }
    }
  };

  const applyPreset = (preset: '1v1' | '2v2' | '3v4' | 'custom') => {
    setError(null);
    if (preset === '1v1') {
      setMatchType('player_vs_player');
      setPbCategory('singles');
      setSideAName('');
      setSideBName('');
      setTitle('1v1 Challenge');
    } else if (preset === '2v2') {
      setMatchType('doubles');
      setPbCategory('doubles');
      setSideAName('');
      setSideBName('');
      setTitle('2v2 Doubles');
    } else if (preset === '3v4') {
      setMatchType('team_vs_team');
      setSideAName('3rd Year');
      setSideBName('4th Year');
      setTitle('3rd Year vs 4th Year');
    } else {
      setMatchType('team_vs_team');
      setSideAName('');
      setSideBName('');
      setTitle('');
    }
  };

  const appendRosterPlayer = (side: 'A' | 'B', name: string) => {
    if (!name) return;
    if (side === 'A') {
      const cur = rosterAText.trim();
      setRosterAText(cur ? `${cur}, ${name}` : name);
    } else {
      const cur = rosterBText.trim();
      setRosterBText(cur ? `${cur}, ${name}` : name);
    }
  };

  const parseNames = (txt: string) =>
    txt
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    let finalSideA = sideAName.trim();
    let finalSideB = sideBName.trim();
    let playersA: string[] = [];
    let playersB: string[] = [];

    if (sportSlug === 'pickleball' && (pbCategory === 'doubles' || matchType === 'doubles')) {
      playersA = [doublesA1.trim(), doublesA2.trim()].filter(Boolean);
      playersB = [doublesB1.trim(), doublesB2.trim()].filter(Boolean);
      if (!finalSideA && playersA.length > 0) finalSideA = playersA.join(' & ');
      if (!finalSideB && playersB.length > 0) finalSideB = playersB.join(' & ');
    } else if (matchType !== 'player_vs_player') {
      playersA = parseNames(rosterAText);
      playersB = parseNames(rosterBText);
    }

    let matchConfig: Record<string, unknown> = {};
    if (sportSlug === 'cricket') {
      matchConfig = { totalOvers: cricketOvers, maxWickets: cricketWickets, ballsPerOver: 6 };
    } else if (sportSlug === 'pickleball') {
      matchConfig = {
        category: pbCategory,
        pointsToWin: pbPoints,
        bestOf: pbBestOf,
        scoringMode: pbMode,
        winByTwo: true,
      };
    } else if (sportSlug === 'basketball') {
      matchConfig = {
        quarters: bbQuarters,
        quarterMinutes: bbQuarterMins,
        enableShotClock: bbShotClock,
      };
    } else if (sportSlug === 'volleyball') {
      matchConfig = {
        bestOf: vbBestOf,
        pointsToWinSet: vbPoints,
        decidingSetPoints: 15,
      };
    } else if (sportSlug === 'football') {
      matchConfig = { halfMinutes: fbHalfMins, allowPenalties: fbPenalties };
    } else if (sportSlug === 'tug-of-war') {
      matchConfig = { bestOf: towBestOf };
    }

    setSubmitting(true);
    try {
      const created = await createPersonalMatch(profile, {
        sportSlug,
        matchType:
          sportSlug === 'pickleball'
            ? pbCategory === 'doubles'
              ? 'doubles'
              : 'player_vs_player'
            : matchType,
        title: title.trim() || undefined,
        venue: venue.trim() || DEFAULT_VENUES[sportSlug],
        sideAName: finalSideA,
        sideAColor,
        sideAPlayers: playersA,
        sideBName: finalSideB,
        sideBColor,
        sideBPlayers: playersB,
        matchConfig,
        createdByName: profile?.full_name ?? 'Casual Scorer',
      });
      await refreshPersonalMatches();
      onClose();
      navigate(`/personal/${created.id}/score`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start personal match');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-3xl border border-white/15 bg-[#0C110E] p-5 sm:p-6 space-y-5 shadow-2xl my-auto max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-extrabold uppercase text-white">
              Start Regular Game
            </h2>
            <p className="text-xs text-slate-400">
              Casual / non-tournament game — does not affect House Standings.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#151E18] hover:bg-white/15 flex items-center justify-center text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Sport Selector */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#4ADE80] mb-2">
              1. Sport
            </label>
            <div className="flex flex-wrap gap-1.5">
              {ALL_SPORT_SLUGS.map((slug) => (
                <button
                  key={slug}
                  type="button"
                  onClick={() => handleSelectSport(slug)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer transition ${
                    sportSlug === slug
                      ? 'bg-[#22C55E] text-[#050706]'
                      : 'bg-[#151E18] border border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  {SPORT_META[slug].label}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Format Presets */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Quick Presets
            </label>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => applyPreset('1v1')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold border cursor-pointer ${
                  matchType === 'player_vs_player'
                    ? 'bg-[#22C55E]/20 border-[#4ADE80] text-[#4ADE80]'
                    : 'bg-[#111914] border-white/10 text-slate-300'
                }`}
              >
                Player vs Player (1v1)
              </button>
              <button
                type="button"
                onClick={() => applyPreset('2v2')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold border cursor-pointer ${
                  matchType === 'doubles'
                    ? 'bg-[#22C55E]/20 border-[#4ADE80] text-[#4ADE80]'
                    : 'bg-[#111914] border-white/10 text-slate-300'
                }`}
              >
                Doubles (2v2)
              </button>
              <button
                type="button"
                onClick={() => applyPreset('3v4')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold border cursor-pointer ${
                  sideAName === '3rd Year' && sideBName === '4th Year'
                    ? 'bg-[#22C55E]/20 border-[#4ADE80] text-[#4ADE80]'
                    : 'bg-[#111914] border-white/10 text-slate-300'
                }`}
              >
                3rd Year vs 4th Year
              </button>
              <button
                type="button"
                onClick={() => applyPreset('custom')}
                className="rounded-xl bg-[#111914] border border-white/10 px-3 py-1.5 text-xs font-bold text-slate-300 hover:text-white cursor-pointer"
              >
                Custom Teams
              </button>
            </div>
          </div>

          {/* Side A vs Side B */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#111914] border border-white/10 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold uppercase text-[#4ADE80]">
                  {matchType === 'player_vs_player' ? 'Player 1 *' : 'Side / Team A *'}
                </label>
                <div className="flex gap-1">
                  {SIDE_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSideAColor(c)}
                      className={`w-4 h-4 rounded-full cursor-pointer ${
                        sideAColor === c ? 'ring-2 ring-white scale-110' : 'opacity-60'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <input
                value={sideAName}
                onChange={(e) => setSideAName(e.target.value)}
                placeholder={
                  matchType === 'player_vs_player'
                    ? 'e.g. Aarav Sharma'
                    : matchType === 'doubles'
                      ? 'e.g. Aarav & Dev'
                      : 'e.g. 3rd Year'
                }
                className="w-full rounded-xl bg-[#090F0B] border border-white/15 px-3 py-2 text-sm text-white outline-none focus:border-[#22C55E]"
              />
            </div>

            <div className="rounded-2xl bg-[#111914] border border-white/10 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold uppercase text-[#4ADE80]">
                  {matchType === 'player_vs_player' ? 'Player 2 *' : 'Side / Team B *'}
                </label>
                <div className="flex gap-1">
                  {SIDE_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSideBColor(c)}
                      className={`w-4 h-4 rounded-full cursor-pointer ${
                        sideBColor === c ? 'ring-2 ring-white scale-110' : 'opacity-60'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <input
                value={sideBName}
                onChange={(e) => setSideBName(e.target.value)}
                placeholder={
                  matchType === 'player_vs_player'
                    ? 'e.g. Kabir Mehta'
                    : matchType === 'doubles'
                      ? 'e.g. Kabir & Rohan'
                      : 'e.g. 4th Year'
                }
                className="w-full rounded-xl bg-[#090F0B] border border-white/15 px-3 py-2 text-sm text-white outline-none focus:border-[#22C55E]"
              />
            </div>
          </div>

          {/* Title & Venue */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                Match Label (Optional)
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Evening Friendly, Rematch"
                className="w-full rounded-xl bg-[#111914] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#22C55E]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                Court / Ground
              </label>
              <input
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="Hostel Ground"
                className="w-full rounded-xl bg-[#111914] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#22C55E]"
              />
            </div>
          </div>

          {/* Sport Format Settings */}
          <div className="rounded-2xl bg-[#111914] border border-white/10 p-3.5 space-y-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#4ADE80]">
              {SPORT_META[sportSlug].label} Match Settings
            </div>

            {sportSlug === 'cricket' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="block text-slate-400 mb-1.5">Overs per Innings</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[6, 8, 10, 12, 15, 20].map((ov) => (
                      <button
                        key={ov}
                        type="button"
                        onClick={() => setCricketOvers(ov)}
                        className={`rounded-lg px-2.5 py-1 font-mono-score font-bold cursor-pointer ${
                          cricketOvers === ov
                            ? 'bg-[#22C55E] text-[#050706]'
                            : 'bg-[#090F0B] border border-white/15 text-slate-300'
                        }`}
                      >
                        {ov} ov
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="block text-slate-400 mb-1.5">Wickets</span>
                  <select
                    value={cricketWickets}
                    onChange={(e) => setCricketWickets(Number(e.target.value))}
                    className="w-full rounded-xl bg-[#090F0B] border border-white/15 px-3 py-2 text-xs text-white"
                  >
                    {[5, 6, 7, 8, 9, 10].map((w) => (
                      <option key={w} value={w}>{w} wickets</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {sportSlug === 'pickleball' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div>
                  <span className="block text-slate-400 mb-1">Format</span>
                  <select
                    value={pbCategory}
                    onChange={(e) => {
                      const cat = e.target.value as 'singles' | 'doubles';
                      setPbCategory(cat);
                      setMatchType(cat === 'doubles' ? 'doubles' : 'player_vs_player');
                    }}
                    className="w-full rounded-xl bg-[#090F0B] border border-white/15 px-2.5 py-2 text-white"
                  >
                    <option value="singles">Singles (1v1)</option>
                    <option value="doubles">Doubles (2v2)</option>
                  </select>
                </div>
                <div>
                  <span className="block text-slate-400 mb-1">Game To</span>
                  <select
                    value={pbPoints}
                    onChange={(e) => setPbPoints(Number(e.target.value) as 11 | 15 | 21)}
                    className="w-full rounded-xl bg-[#090F0B] border border-white/15 px-2.5 py-2 text-white"
                  >
                    <option value={11}>11 pts</option>
                    <option value={15}>15 pts</option>
                    <option value={21}>21 pts</option>
                  </select>
                </div>
                <div>
                  <span className="block text-slate-400 mb-1">Best Of</span>
                  <select
                    value={pbBestOf}
                    onChange={(e) => setPbBestOf(Number(e.target.value) as 1 | 3 | 5)}
                    className="w-full rounded-xl bg-[#090F0B] border border-white/15 px-2.5 py-2 text-white"
                  >
                    <option value={1}>1 Game</option>
                    <option value={3}>Best of 3</option>
                    <option value={5}>Best of 5</option>
                  </select>
                </div>
                <div>
                  <span className="block text-slate-400 mb-1">Scoring</span>
                  <select
                    value={pbMode}
                    onChange={(e) => setPbMode(e.target.value as 'sideout' | 'rally')}
                    className="w-full rounded-xl bg-[#090F0B] border border-white/15 px-2.5 py-2 text-white"
                  >
                    <option value="sideout">Side-Out</option>
                    <option value="rally">Rally</option>
                  </select>
                </div>
              </div>
            )}

            {sportSlug === 'basketball' && (
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <span className="block text-slate-400 mb-1">Quarters</span>
                  <select
                    value={bbQuarters}
                    onChange={(e) => setBbQuarters(Number(e.target.value) as 2 | 4)}
                    className="w-full rounded-xl bg-[#090F0B] border border-white/15 px-2.5 py-2 text-white"
                  >
                    <option value={4}>4 Quarters</option>
                    <option value={2}>2 Halves</option>
                  </select>
                </div>
                <div>
                  <span className="block text-slate-400 mb-1">Minutes</span>
                  <select
                    value={bbQuarterMins}
                    onChange={(e) => setBbQuarterMins(Number(e.target.value) as 5 | 8 | 10)}
                    className="w-full rounded-xl bg-[#090F0B] border border-white/15 px-2.5 py-2 text-white"
                  >
                    <option value={5}>5 min</option>
                    <option value={8}>8 min</option>
                    <option value={10}>10 min</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 pt-4 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bbShotClock}
                    onChange={(e) => setBbShotClock(e.target.checked)}
                  />
                  24s Shot Clock
                </label>
              </div>
            )}

            {sportSlug === 'volleyball' && (
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="block text-slate-400 mb-1">Best Of</span>
                  <select
                    value={vbBestOf}
                    onChange={(e) => setVbBestOf(Number(e.target.value) as 3 | 5)}
                    className="w-full rounded-xl bg-[#090F0B] border border-white/15 px-3 py-2 text-white"
                  >
                    <option value={3}>Best of 3 Sets</option>
                    <option value={5}>Best of 5 Sets</option>
                  </select>
                </div>
                <div>
                  <span className="block text-slate-400 mb-1">Points per Set</span>
                  <select
                    value={vbPoints}
                    onChange={(e) => setVbPoints(Number(e.target.value) as 15 | 21 | 25)}
                    className="w-full rounded-xl bg-[#090F0B] border border-white/15 px-3 py-2 text-white"
                  >
                    <option value={25}>25 points</option>
                    <option value={21}>21 points</option>
                    <option value={15}>15 points</option>
                  </select>
                </div>
              </div>
            )}

            {sportSlug === 'football' && (
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="block text-slate-400 mb-1">Minutes per Half</span>
                  <select
                    value={fbHalfMins}
                    onChange={(e) => setFbHalfMins(Number(e.target.value))}
                    className="w-full rounded-xl bg-[#090F0B] border border-white/15 px-3 py-2 text-white"
                  >
                    {[15, 20, 25, 30, 45].map((m) => (
                      <option key={m} value={m}>{m} min halves</option>
                    ))}
                  </select>
                </div>
                <label className="flex items-center gap-2 pt-4 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fbPenalties}
                    onChange={(e) => setFbPenalties(e.target.checked)}
                  />
                  Allow Penalty Shootout
                </label>
              </div>
            )}

            {sportSlug === 'tug-of-war' && (
              <div className="text-xs">
                <span className="block text-slate-400 mb-1">Best Of</span>
                <select
                  value={towBestOf}
                  onChange={(e) => setTowBestOf(Number(e.target.value) as 3 | 5)}
                  className="w-full sm:w-48 rounded-xl bg-[#090F0B] border border-white/15 px-3 py-2 text-white"
                >
                  <option value={3}>Best of 3 Pulls</option>
                  <option value={5}>Best of 5 Pulls</option>
                </select>
              </div>
            )}
          </div>

          {/* Doubles Partner Inputs OR Team Quick Roster Builder */}
          {sportSlug === 'pickleball' && pbCategory === 'doubles' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#111914] border border-white/10 p-3 space-y-2">
                <span className="font-bold text-[#4ADE80] uppercase text-[11px]">Pair A Partners</span>
                <input
                  value={doublesA1}
                  onChange={(e) => setDoublesA1(e.target.value)}
                  placeholder="Partner 1"
                  className="w-full rounded-lg bg-[#090F0B] border border-white/15 px-2.5 py-1.5 text-white"
                />
                <input
                  value={doublesA2}
                  onChange={(e) => setDoublesA2(e.target.value)}
                  placeholder="Partner 2"
                  className="w-full rounded-lg bg-[#090F0B] border border-white/15 px-2.5 py-1.5 text-white"
                />
              </div>
              <div className="rounded-xl bg-[#111914] border border-white/10 p-3 space-y-2">
                <span className="font-bold text-[#4ADE80] uppercase text-[11px]">Pair B Partners</span>
                <input
                  value={doublesB1}
                  onChange={(e) => setDoublesB1(e.target.value)}
                  placeholder="Partner 1"
                  className="w-full rounded-lg bg-[#090F0B] border border-white/15 px-2.5 py-1.5 text-white"
                />
                <input
                  value={doublesB2}
                  onChange={(e) => setDoublesB2(e.target.value)}
                  placeholder="Partner 2"
                  className="w-full rounded-lg bg-[#090F0B] border border-white/15 px-2.5 py-1.5 text-white"
                />
              </div>
            </div>
          ) : (
            sportSlug !== 'tug-of-war' &&
            matchType !== 'player_vs_player' && (
              <div className="rounded-2xl bg-[#111914] border border-white/10 p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-slate-300">
                  <Users className="w-3.5 h-3.5 text-[#4ADE80]" />
                  Quick Rosters (Optional — comma-separated)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1.5">
                    <textarea
                      rows={2}
                      value={rosterAText}
                      onChange={(e) => setRosterAText(e.target.value)}
                      placeholder={`${sideAName || 'Side A'} players (or leave blank for quick defaults)`}
                      className="w-full rounded-xl bg-[#090F0B] border border-white/15 px-3 py-2 text-white outline-none focus:border-[#22C55E]"
                    />
                    {data.players.length > 0 && (
                      <select
                        value=""
                        onChange={(e) => appendRosterPlayer('A', e.target.value)}
                        className="w-full rounded-lg bg-[#090F0B] border border-white/10 px-2.5 py-1.5 text-[11px] text-slate-300"
                      >
                        <option value="">+ Add from Hostel Players...</option>
                        {data.players.map((p) => (
                          <option key={p.id} value={p.full_name}>
                            {p.full_name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <textarea
                      rows={2}
                      value={rosterBText}
                      onChange={(e) => setRosterBText(e.target.value)}
                      placeholder={`${sideBName || 'Side B'} players (or leave blank for quick defaults)`}
                      className="w-full rounded-xl bg-[#090F0B] border border-white/15 px-3 py-2 text-white outline-none focus:border-[#22C55E]"
                    />
                    {data.players.length > 0 && (
                      <select
                        value=""
                        onChange={(e) => appendRosterPlayer('B', e.target.value)}
                        className="w-full rounded-lg bg-[#090F0B] border border-white/10 px-2.5 py-1.5 text-[11px] text-slate-300"
                      >
                        <option value="">+ Add from Hostel Players...</option>
                        {data.players.map((p) => (
                          <option key={p.id} value={p.full_name}>
                            {p.full_name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              </div>
            )
          )}

          {error && (
            <div className="rounded-xl bg-red-500/15 border border-red-500/40 px-3.5 py-2.5 text-xs font-semibold text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#050706] py-3 text-sm font-extrabold uppercase cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              {submitting ? 'Starting Match...' : 'Start & Open Scorer'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-[#151E18] hover:bg-white/15 px-5 py-3 text-sm font-bold text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
