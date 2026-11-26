import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Trophy,
} from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { HplLogo } from '../components/brand/HplLogo';
import { HouseBadge } from '../components/common/HouseBadge';
import { SportPill } from '../components/common/SportIcon';
import { StatusBadge } from '../components/common/StatusBadge';
import { ConnectionStatus } from '../components/common/ConnectionStatus';
import { getCompactScoreDisplay } from '../engines';
import { getPublicSiteUrl } from '../lib/format';
import { personalMatchToVirtualHouses } from '../types/personal';
import { SPORT_META } from '../components/common/SportIcon';

export function TvModePage() {
  const { matchId, personalMatchId } = useParams<{ matchId?: string; personalMatchId?: string }>();
  const {
    activeTournament,
    enrichedMatches,
    liveMatches,
    personalMatches,
    overallStandings,
    connectionState,
    lastSyncedAt,
  } = useLeague();

  const [autoRotate, setAutoRotate] = useState(!matchId && !personalMatchId);
  const [slideIdx, setSlideIdx] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const slides = useMemo(() => {
    if (personalMatchId) {
      const pm = personalMatches.find((p) => p.id === personalMatchId);
      if (!pm) return [{ type: 'standings' as const }];
      const { houseA, houseB } = personalMatchToVirtualHouses(pm);
      const sportName = SPORT_META[pm.sportSlug]?.label ?? pm.sportSlug;
      return [
        {
          type: 'match' as const,
          match: {
            id: pm.id,
            status: pm.status,
            venue: `${pm.venue}${pm.title ? ` · ${pm.title}` : ''}`,
            result_summary: pm.resultSummary,
            sport: { slug: pm.sportSlug, name: sportName },
            houseA,
            houseB,
            score: { score_data: pm.scoreData },
          },
        },
      ];
    }
    if (matchId) {
      const target = enrichedMatches.find((m) => m.id === matchId);
      return target ? [{ type: 'match' as const, match: target }] : [{ type: 'standings' as const }];
    }
    const items: (
      | {
          type: 'match';
          match: Pick<
            (typeof enrichedMatches)[0],
            'id' | 'status' | 'venue' | 'result_summary' | 'houseA' | 'houseB'
          > & {
            sport?: { slug: typeof personalMatches[0]['sportSlug']; name: string };
            score?: { score_data: typeof personalMatches[0]['scoreData'] };
          };
        }
      | { type: 'standings' }
    )[] = [];
    const featured = liveMatches.length > 0 ? liveMatches : enrichedMatches.slice(0, 4);
    featured.forEach((m) => items.push({ type: 'match', match: m }));
    items.push({ type: 'standings' });
    return items;
  }, [matchId, personalMatchId, enrichedMatches, liveMatches, personalMatches]);

  const safeIdx = slideIdx % Math.max(1, slides.length);
  const currentSlide = slides[safeIdx];

  useEffect(() => {
    if (!autoRotate || slides.length <= 1) return;
    const id = setInterval(() => {
      setSlideIdx((i) => (i + 1) % slides.length);
    }, 10_000);
    return () => clearInterval(id);
  }, [autoRotate, slides.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setSlideIdx((i) => (i + 1) % slides.length);
      if (e.key === 'ArrowLeft') setSlideIdx((i) => (i - 1 + slides.length) % slides.length);
      if (e.key === ' ') {
        e.preventDefault();
        setAutoRotate((v) => !v);
      }
      if (e.key.toLowerCase() === 'f') toggleFullscreen();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slides.length]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // ignore
    }
  };

  const settings = activeTournament?.settings;
  const backPath = personalMatchId ? `/personal/${personalMatchId}` : matchId ? `/match/${matchId}` : '/live';
  const shareUrl = `${getPublicSiteUrl()}${backPath}`;

  return (
    <div className="min-h-screen bg-[#050706] text-white flex flex-col justify-between p-5 sm:p-8 select-none">
      {/* Top Scoreboard Display Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex items-center gap-4">
          <Link
            to={backPath}
            className="rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 p-2.5 text-white"
            title="Exit Scoreboard Display"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <HplLogo
            size="md"
            acronym={settings?.league_acronym || 'VS'}
            leagueName={settings?.league_name || 'VARAMIHIR SPORTS'}
            tagline="LIVE SCOREBOARD"
            inverted
          />
        </div>

        <div className="flex items-center gap-2.5">
          <ConnectionStatus state={connectionState} lastSyncedAt={lastSyncedAt} onDark />
          {slides.length > 1 && (
            <>
              <button
                onClick={() => setSlideIdx((i) => (i - 1 + slides.length) % slides.length)}
                className="rounded-xl bg-slate-900 border border-slate-700 p-2 text-slate-300 hover:text-white cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                onClick={() => setAutoRotate((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-xs font-bold text-sky-300 cursor-pointer"
              >
                {autoRotate ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {safeIdx + 1} / {slides.length}
              </button>
              <button
                onClick={() => setSlideIdx((i) => (i + 1) % slides.length)}
                className="rounded-xl bg-slate-900 border border-slate-700 p-2 text-slate-300 hover:text-white cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}
          <button
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 px-4 py-2 text-xs font-extrabold text-slate-950 cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          </button>
        </div>
      </div>

      {/* Main Broadcast Stage */}
      <div className="flex-1 flex items-center justify-center py-8">
        {currentSlide?.type === 'match' ? (
          (() => {
            const m = currentSlide.match;
            const compact = getCompactScoreDisplay(m.score?.score_data);
            return (
              <div className="w-full max-w-6xl space-y-8">
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <SportPill slug={m.sport?.slug} name={m.sport?.name} />
                  <StatusBadge status={m.status} size="md" />
                  <span className="font-mono-score text-sm font-bold text-sky-300 bg-sky-500/15 border border-sky-500/35 px-3 py-1 rounded-full">
                    {compact.periodBadge}
                  </span>
                  <span className="text-sm text-slate-400 font-semibold">{m.venue}</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-11 gap-6 items-center">
                  {/* House A */}
                  <div className="md:col-span-5 navy-score-card rounded-3xl p-8 flex flex-col items-center text-center gap-4 border-t-4" style={{ borderTopColor: m.houseA?.theme_color }}>
                    <HouseBadge house={m.houseA} size="xl" />
                    <div className="font-display text-4xl sm:text-5xl font-extrabold uppercase text-white">
                      {m.houseA?.name}
                    </div>
                    <div className="font-mono-score text-7xl sm:text-8xl font-extrabold text-white tracking-tight">
                      {m.status === 'scheduled' ? '—' : compact.scoreA}
                    </div>
                    {compact.subA && (
                      <div className="text-lg font-mono-score font-semibold text-[#4ADE80]">{compact.subA}</div>
                    )}
                  </div>

                  {/* VS */}
                  <div className="md:col-span-1 text-center font-display text-4xl font-extrabold text-blue-300/40">
                    VS
                  </div>

                  {/* House B */}
                  <div className="md:col-span-5 navy-score-card rounded-3xl p-8 flex flex-col items-center text-center gap-4 border-t-4" style={{ borderTopColor: m.houseB?.theme_color }}>
                    <HouseBadge house={m.houseB} size="xl" />
                    <div className="font-display text-4xl sm:text-5xl font-extrabold uppercase text-white">
                      {m.houseB?.name}
                    </div>
                    <div className="font-mono-score text-7xl sm:text-8xl font-extrabold text-white tracking-tight">
                      {m.status === 'scheduled' ? '—' : compact.scoreB}
                    </div>
                    {compact.subB && (
                      <div className="text-lg font-mono-score font-semibold text-[#4ADE80]">{compact.subB}</div>
                    )}
                  </div>
                </div>

                <div className="text-center">
                  <div className="inline-block rounded-2xl bg-white/10 border border-white/15 px-6 py-3 text-lg sm:text-xl font-bold text-[#4ADE80]">
                    {m.result_summary || compact.statusLine}
                  </div>
                </div>
              </div>
            );
          })()
        ) : (
          <div className="w-full max-w-5xl navy-score-card rounded-3xl p-8 space-y-6">
            <div className="flex items-center justify-center gap-3">
              <Trophy className="w-8 h-8 text-amber-400" />
              <h2 className="font-display text-4xl sm:text-5xl font-extrabold uppercase text-white">
                Overall Championship Standings
              </h2>
            </div>
            <div className="space-y-3">
              {overallStandings.map((row) => (
                <div
                  key={row.house.id}
                  className="flex items-center justify-between gap-4 rounded-2xl bg-slate-950/80 border border-slate-800 px-6 py-4"
                >
                  <div className="flex items-center gap-5">
                    <span className="font-mono-score text-3xl font-extrabold text-amber-300 w-10">
                      #{row.rank}
                    </span>
                    <HouseBadge house={row.house} size="lg" />
                    <div>
                      <div className="font-display text-3xl font-extrabold uppercase text-white">
                        {row.house.name}
                      </div>
                      <div className="text-sm text-slate-400">
                        {row.wins} Wins · 🥇 {row.gold} · 🥈 {row.silver} · 🥉 {row.bronze}
                      </div>
                    </div>
                  </div>
                  <div className="font-mono-score text-5xl font-extrabold text-sky-400">
                    {row.totalPoints} <span className="text-lg text-slate-400">PTS</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Scoreboard Bar + Scannable QR */}
      <div className="border-t border-sky-500/20 pt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="text-xs sm:text-sm text-slate-400">
          <strong className="text-orange-400 uppercase tracking-wider mr-2">Live Scoreboard:</strong>
          Press <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-white">F</kbd> for Fullscreen ·{' '}
          <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-white">Space</kbd> Pause Rotation ·{' '}
          <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-white">←/→</kbd> Switch Slide
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-slate-900/90 border border-slate-700 px-3.5 py-2">
          <div className="text-right">
            <div className="text-xs font-bold uppercase text-sky-300">Scan on Phone</div>
            <div className="text-[11px] text-slate-400">Follow Live Scores</div>
          </div>
          <div className="rounded-lg bg-[#0C110E] p-1.5">
            <QRCodeSVG value={shareUrl} size={52} bgColor="#ffffff" fgColor="#050A14" />
          </div>
        </div>
      </div>
    </div>
  );
}
