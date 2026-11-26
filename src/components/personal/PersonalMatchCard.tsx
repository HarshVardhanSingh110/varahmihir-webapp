import React from 'react';
import { Link } from 'react-router-dom';
import { Circle, PlayCircle } from 'lucide-react';
import {
  personalMatchToVirtualHouses,
  type PersonalMatch,
} from '../../types/personal';
import { getCompactScoreDisplay } from '../../engines';
import { SPORT_META } from '../common/SportIcon';
import { HouseBadge } from '../common/HouseBadge';
import { useAuth } from '../../context/AuthContext';

interface PersonalMatchCardProps {
  match: PersonalMatch;
}

export function PersonalMatchCard({ match }: PersonalMatchCardProps) {
  const { isScorer } = useAuth();
  const { houseA, houseB } = personalMatchToVirtualHouses(match);
  const compact = getCompactScoreDisplay(match.scoreData);
  const isLive = match.status === 'live';
  const isCompleted = match.status === 'completed';
  const winA = isCompleted && match.winnerSide === 'A';
  const winB = isCompleted && match.winnerSide === 'B';
  const sportLabel = SPORT_META[match.sportSlug]?.label ?? match.sportSlug;

  const typeBadge =
    match.matchType === 'player_vs_player'
      ? '1v1'
      : match.matchType === 'doubles'
        ? '2v2'
        : 'Team';

  return (
    <div className="broadcast-card broadcast-card-hover rounded-2xl overflow-hidden flex flex-col">
      <Link to={`/personal/${match.id}`} className="block p-4 sm:p-5 flex-1">
        {/* Meta Row */}
        <div className="flex items-center justify-between gap-2 mb-4 text-xs">
          <div className="flex items-center gap-1.5 text-slate-400 font-medium min-w-0">
            <span className="text-white font-semibold shrink-0">{sportLabel}</span>
            <span className="rounded-md bg-[#22C55E]/15 border border-[#22C55E]/30 px-1.5 py-0.5 text-[10px] font-bold text-[#4ADE80] shrink-0">
              {typeBadge}
            </span>
            <span className="truncate">{match.title || match.venue}</span>
          </div>

          <div className="shrink-0 flex items-center gap-1.5">
            {isLive ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-red-400">
                <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-live-dot" />
                {compact.periodBadge}
              </span>
            ) : (
              <span className="text-[11px] font-semibold text-[#4ADE80]">Final</span>
            )}
          </div>
        </div>

        {/* 2-Row Scoreboard */}
        <div className="space-y-3">
          {/* Side A */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <HouseBadge house={houseA} size="sm" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`text-[15px] font-bold truncate ${
                      isCompleted && !winA ? 'text-slate-400' : 'text-white'
                    }`}
                  >
                    {match.sideA.name}
                  </span>
                  {compact.servingSide === 'A' && isLive && (
                    <Circle className="w-2 h-2 fill-[#4ADE80] text-[#4ADE80] shrink-0" />
                  )}
                </div>
                {compact.subA && (
                  <div className="text-[11px] font-medium text-slate-400">{compact.subA}</div>
                )}
              </div>
            </div>
            <div
              className={`font-mono-score text-xl font-bold shrink-0 ${
                isCompleted && !winA ? 'text-slate-400' : 'text-white'
              }`}
            >
              {compact.scoreA}
            </div>
          </div>

          {/* Side B */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <HouseBadge house={houseB} size="sm" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`text-[15px] font-bold truncate ${
                      isCompleted && !winB ? 'text-slate-400' : 'text-white'
                    }`}
                  >
                    {match.sideB.name}
                  </span>
                  {compact.servingSide === 'B' && isLive && (
                    <Circle className="w-2 h-2 fill-[#4ADE80] text-[#4ADE80] shrink-0" />
                  )}
                </div>
                {compact.subB && (
                  <div className="text-[11px] font-medium text-slate-400">{compact.subB}</div>
                )}
              </div>
            </div>
            <div
              className={`font-mono-score text-xl font-bold shrink-0 ${
                isCompleted && !winB ? 'text-slate-400' : 'text-white'
              }`}
            >
              {compact.scoreB}
            </div>
          </div>
        </div>
      </Link>

      {/* Footer with Direct Score Action */}
      <div className="px-4 sm:px-5 pb-4 pt-3 border-t border-white/8 flex items-center justify-between gap-2 text-xs">
        <span
          className={`truncate font-medium ${
            isCompleted ? 'text-slate-300' : isLive ? 'text-[#4ADE80]' : 'text-slate-400'
          }`}
        >
          {match.resultSummary || `${match.venue} · ${compact.statusLine}`}
        </span>
        {isScorer && (
          <Link
            to={`/personal/${match.id}/score`}
            className="inline-flex items-center gap-1 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] px-3 py-1 text-[11px] font-extrabold text-[#050706] shrink-0 transition"
          >
            <PlayCircle className="w-3.5 h-3.5" /> {isLive ? 'Score' : 'Console'}
          </Link>
        )}
      </div>
    </div>
  );
}
