import React from 'react';
import { Link } from 'react-router-dom';
import { HplLogo } from '../brand/HplLogo';
import { useLeague } from '../../context/LeagueContext';
import { ALL_SPORT_SLUGS } from '../../engines/standings';
import { SPORT_META } from '../common/SportIcon';

export function Footer() {
  const { activeTournament } = useLeague();
  const settings = activeTournament?.settings;

  return (
    <footer className="mt-16 border-t border-white/10 bg-[#0C110E]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <HplLogo
          size="sm"
          leagueName={settings?.league_name || 'Varamihir Sports'}
        />

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-400">
          {ALL_SPORT_SLUGS.map((slug) => (
            <Link key={slug} to={`/sports/${slug}`} className="hover:text-white transition">
              {SPORT_META[slug].label}
            </Link>
          ))}
          <Link to="/scoreboard" className="hover:text-[#4ADE80] transition">
            Scoreboard
          </Link>
        </div>
      </div>
    </footer>
  );
}
