import React from 'react';
import { Link } from 'react-router-dom';
import { Circle } from 'lucide-react';
import type { EnrichedMatch } from '../../types/database';
import { getCompactScoreDisplay } from '../../engines';
import { HouseBadge } from '../common/HouseBadge';
import { formatMatchDateTime } from '../../lib/format';

interface MatchCardProps {
  match: EnrichedMatch;
  linkTo?: string;
  actionSlot?: React.ReactNode;
}

export function MatchCard({ match, linkTo, actionSlot }: MatchCardProps) {
  const compact = getCompactScoreDisplay(match.score?.score_data);
  const targetUrl = linkTo ?? `/match/${match.id}`;
  const isLive = match.status === 'live';
  const isCompleted = match.status === 'completed';
  const isScheduled = match.status === 'scheduled';
  const winA = isCompleted && match.winner_house_id === match.house_a_id;
  const winB = isCompleted && match.winner_house_id === match.house_b_id;

  return (
    <div className="broadcast-card broadcast-card-hover rounded-2xl overflow-hidden flex flex-col">
      <Link to={targetUrl} className="block p-4 sm:p-5 flex-1">
        {/* Minimal Meta Row */}
        <div className="flex items-center justify-between gap-2 mb-4 text-xs">
          <div className="flex items-center gap-1.5 text-slate-400 font-medium truncate">
            <span className="text-white font-semibold">{match.sport?.name}</span>
            <span>·</span>
            <span className="truncate">{match.venue}</span>
          </div>

          <div className="shrink-0 flex items-center gap-1.5">
            {isLive ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-red-400">
                <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-live-dot" />
                {compact.periodBadge}
              </span>
            ) : isCompleted ? (
              <span className="text-[11px] font-semibold text-[#4ADE80]">Final</span>
            ) : (
              <span className="text-[11px] font-medium text-slate-400">
                {formatMatchDateTime(match.scheduled_at)}
              </span>
            )}
          </div>
        </div>

        {/* Clean 2-Row Scoreboard */}
        <div className="space-y-3">
          {/* House A */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <HouseBadge house={match.houseA} size="sm" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`text-[15px] font-bold truncate ${
                      isCompleted && !winA ? 'text-slate-400' : 'text-white'
                    }`}
                  >
                    {match.houseA?.name}
                  </span>
                  {compact.servingSide === 'A' && isLive && (
                    <Circle className="w-2 h-2 fill-[#4ADE80] text-[#4ADE80] shrink-0" />
                  )}
                </div>
                {compact.subA && !isScheduled && (
                  <div className="text-[11px] font-medium text-slate-400">{compact.subA}</div>
                )}
              </div>
            </div>
            <div
              className={`font-mono-score text-xl font-bold shrink-0 ${
                isCompleted && !winA ? 'text-slate-400' : 'text-white'
              }`}
            >
              {isScheduled ? '—' : compact.scoreA}
            </div>
          </div>

          {/* House B */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <HouseBadge house={match.houseB} size="sm" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`text-[15px] font-bold truncate ${
                      isCompleted && !winB ? 'text-slate-400' : 'text-white'
                    }`}
                  >
                    {match.houseB?.name}
                  </span>
                  {compact.servingSide === 'B' && isLive && (
                    <Circle className="w-2 h-2 fill-[#4ADE80] text-[#4ADE80] shrink-0" />
                  )}
                </div>
                {compact.subB && !isScheduled && (
                  <div className="text-[11px] font-medium text-slate-400">{compact.subB}</div>
                )}
              </div>
            </div>
            <div
              className={`font-mono-score text-xl font-bold shrink-0 ${
                isCompleted && !winB ? 'text-slate-400' : 'text-white'
              }`}
            >
              {isScheduled ? '—' : compact.scoreB}
            </div>
          </div>
        </div>

        {/* Single Minimal Status Footer */}
        {(match.result_summary || isLive || actionSlot) && (
          <div className="mt-4 pt-3 border-t border-white/8 flex items-center justify-between gap-2 text-xs">
            <span
              className={`truncate font-medium ${
                isCompleted ? 'text-slate-300' : isLive ? 'text-[#4ADE80]' : 'text-slate-400'
              }`}
            >
              {match.result_summary || (isLive ? compact.statusLine : match.round_name || '')}
            </span>
            {actionSlot && <div className="shrink-0">{actionSlot}</div>}
          </div>
        )}
      </Link>
    </div>
  );
}
