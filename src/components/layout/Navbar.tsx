import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  ClipboardCheck,
  LogOut,
  Menu,
  Moon,
  QrCode,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { HplLogo } from '../brand/HplLogo';
import { useLeague } from '../../context/LeagueContext';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { SearchModal } from '../common/SearchModal';
import { QrShareModal } from '../common/QrShareModal';
import { AnnouncementsDrawer } from '../common/AnnouncementsDrawer';

export function Navbar() {
  const { activeTournament, liveMatches, livePersonalMatches, data } = useLeague();
  const { profile, isAdmin, isScorer, signOut } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const navigate = useNavigate();

  const publishedCount = data.announcements.filter((a) => a.is_published).length;
  const settings = activeTournament?.settings;

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `px-3.5 py-1.5 rounded-full text-[13px] font-semibold transition flex items-center gap-1.5 ${
      isActive
        ? 'bg-[#22C55E] text-[#050706]'
        : 'text-slate-400 hover:text-white hover:bg-white/10'
    }`;

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#070B09]/90 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex h-16 items-center justify-between gap-4">
            <Link to="/" className="shrink-0">
              <HplLogo
                size="sm"
                leagueName={settings?.league_name || 'Varamihir Sports'}
              />
            </Link>

            {/* Minimal Pill Navigation */}
            <nav className="hidden md:flex items-center gap-1">
              <NavLink to="/" end className={navLinkClass}>
                Home
              </NavLink>
              <NavLink to="/live" className={navLinkClass}>
                {liveMatches.length > 0 && (
                  <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-live-dot" />
                )}
                Live
              </NavLink>
              <NavLink to="/personal" className={navLinkClass}>
                {livePersonalMatches.length > 0 && (
                  <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-live-dot" />
                )}
                Regular Games
              </NavLink>
              <NavLink to="/standings" className={navLinkClass}>
                Standings
              </NavLink>
              <NavLink to="/fixtures" className={navLinkClass}>
                Fixtures
              </NavLink>
              <NavLink to="/houses" className={navLinkClass}>
                Houses
              </NavLink>
              <NavLink to="/players" className={navLinkClass}>
                Players
              </NavLink>
            </nav>

            {/* Right Actions */}
            <div className="flex items-center gap-1.5">
              {/* Theme Switch: Dark (Black & Green) <-> Light (White & Green) */}
              <button
                onClick={toggleTheme}
                title={isDark ? 'Switch to Light Mode (White & Green)' : 'Switch to Dark Mode (Black & Green)'}
                aria-label="Toggle color theme"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#151E18] hover:bg-white/10 border border-white/10 px-3 h-9 text-xs font-semibold text-slate-300 hover:text-white transition cursor-pointer"
              >
                {isDark ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-[#4ADE80]" />
                    <span className="hidden sm:inline">Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-[#4ADE80]" />
                    <span className="hidden sm:inline">Dark</span>
                  </>
                )}
              </button>

              <button
                onClick={() => setSearchOpen(true)}
                title="Search"
                className="w-9 h-9 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>

              <button
                onClick={() => setQrOpen(true)}
                title="Share QR"
                className="hidden sm:flex w-9 h-9 rounded-full items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
              </button>

              <button
                onClick={() => setBellOpen(true)}
                title="Updates"
                className="relative w-9 h-9 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {publishedCount > 0 && (
                  <span className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
                )}
              </button>

              {isScorer && (
                <Link
                  to="/scorer"
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 hover:bg-emerald-100 px-3 py-1.5 text-xs font-bold text-[#4ADE80] transition"
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  Score
                </Link>
              )}

              {isAdmin && (
                <Link
                  to="/admin"
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#22C55E]/15 hover:bg-[#22C55E]/25 px-3 py-1.5 text-xs font-bold text-[#4ADE80] transition"
                >
                  <Settings className="w-3.5 h-3.5" />
                  Admin
                </Link>
              )}

              {profile ? (
                <button
                  onClick={async () => {
                    await signOut();
                    navigate('/');
                  }}
                  title={`Sign out (${profile.email})`}
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#151E18] hover:bg-white/15 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer transition"
                >
                  <span>{profile.full_name.split(' ')[0]}</span>
                  <LogOut className="w-3.5 h-3.5 text-slate-400" />
                </button>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex items-center rounded-full bg-[#22C55E] hover:bg-[#16A34A] text-[#050706] px-4 py-2 text-xs font-bold  transition"
                >
                  Sign in
                </Link>
              )}

              <button
                onClick={() => setMobileOpen((v) => !v)}
                className="md:hidden w-9 h-9 rounded-full flex items-center justify-center text-slate-300 hover:bg-white/10 cursor-pointer"
                aria-label="Menu"
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Clean Mobile Drawer */}
        {mobileOpen && (
          <div className="md:hidden border-t border-white/10 bg-[#0C110E] px-4 py-4 space-y-3">
            <div className="grid grid-cols-2 gap-1.5">
              {[
                ['/', 'Home'],
                ['/live', 'Live'],
                ['/personal', 'Regular Games'],
                ['/standings', 'Standings'],
                ['/fixtures', 'Fixtures'],
                ['/houses', 'Houses'],
                ['/players', 'Players'],
              ].map(([to, label]) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={navLinkClass}
                >
                  {label}
                </NavLink>
              ))}
            </div>

            <div className="pt-2 border-t border-white/8 flex gap-2">
              {isScorer && (
                <Link
                  to="/scorer"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center rounded-xl bg-emerald-500/15 py-2 text-xs font-bold text-[#4ADE80]"
                >
                  Scorer
                </Link>
              )}
              {isAdmin && (
                <Link
                  to="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center rounded-xl bg-[#22C55E]/15 py-2 text-xs font-bold text-[#4ADE80]"
                >
                  Admin
                </Link>
              )}
              {profile ? (
                <button
                  onClick={async () => {
                    await signOut();
                    setMobileOpen(false);
                    navigate('/');
                  }}
                  className="flex-1 rounded-xl bg-[#151E18] py-2 text-xs font-bold text-white cursor-pointer"
                >
                  Sign out
                </button>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center rounded-xl bg-[#22C55E] py-2 text-xs font-bold text-[#050706]"
                >
                  Sign in
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <QrShareModal open={qrOpen} onClose={() => setQrOpen(false)} />
      <AnnouncementsDrawer open={bellOpen} onClose={() => setBellOpen(false)} />
    </>
  );
}
