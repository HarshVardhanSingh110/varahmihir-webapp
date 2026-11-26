import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarPlus,
  CheckCircle2,
  FileClock,
  Lock,
  Megaphone,
  Settings,
  Shield,
  Sliders,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLeague } from '../context/LeagueContext';
import { LoadingState } from '../components/common/StateViews';
import { AdminHousesTab } from '../components/admin/AdminHousesTab';
import { AdminPlayersTab } from '../components/admin/AdminPlayersTab';
import { AdminFixturesTab } from '../components/admin/AdminFixturesTab';
import { AdminAssignmentsTab } from '../components/admin/AdminAssignmentsTab';
import { AdminResultsAuditTab } from '../components/admin/AdminResultsAuditTab';
import { AdminPointsSettingsTab } from '../components/admin/AdminPointsSettingsTab';
import { AdminAnnouncementsTab } from '../components/admin/AdminAnnouncementsTab';

type AdminTab =
  | 'houses'
  | 'players'
  | 'fixtures'
  | 'assignments'
  | 'results'
  | 'points'
  | 'announcements';

export function AdminDashboardPage() {
  const { profile, loading: authLoading, isAdmin } = useAuth();
  const { data, loading, enrichedMatches } = useLeague();
  const [tab, setTab] = useState<AdminTab>('houses');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3500);
  };

  if (authLoading || loading) return <LoadingState />;

  if (!profile || !isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="broadcast-card rounded-3xl p-8 text-center space-y-4">
          <Lock className="w-10 h-10 text-[#4ADE80] mx-auto" />
          <h1 className="font-display text-3xl font-extrabold uppercase text-white">
            Super Admin Required
          </h1>
          <Link
            to="/login"
            className="inline-flex rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#050706] px-5 py-2.5 text-sm font-bold "
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const liveCount = enrichedMatches.filter((m) => m.status === 'live').length;
  const upcomingCount = enrichedMatches.filter((m) => m.status === 'scheduled').length;
  const completedCount = enrichedMatches.filter((m) => m.status === 'completed').length;

  const tabs: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'houses', label: 'Houses', icon: <Shield className="w-4 h-4" /> },
    { id: 'players', label: 'Players', icon: <Users className="w-4 h-4" /> },
    { id: 'fixtures', label: 'Fixtures', icon: <CalendarPlus className="w-4 h-4" /> },
    { id: 'assignments', label: 'Scorers & Roles', icon: <UserCheck className="w-4 h-4" /> },
    { id: 'results', label: 'Results & Audit', icon: <FileClock className="w-4 h-4" /> },
    { id: 'points', label: 'Points & Settings', icon: <Sliders className="w-4 h-4" /> },
    { id: 'announcements', label: 'Announcements', icon: <Megaphone className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Settings className="w-6 h-6 text-[#4ADE80]" />
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white">
            Super Admin
          </h1>
        </div>
        {toast && (
          <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 px-4 py-2 text-xs font-bold text-[#4ADE80]">
            <CheckCircle2 className="w-4 h-4" /> {toast}
          </div>
        )}
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Houses', value: data.houses.filter((h) => h.is_active).length, color: 'text-white' },
          { label: 'Players', value: data.players.filter((p) => p.is_active).length, color: 'text-[#4ADE80]' },
          { label: 'Matches', value: enrichedMatches.length, color: 'text-white' },
          { label: 'Live', value: liveCount, color: 'text-red-400' },
          { label: 'Upcoming', value: upcomingCount, color: 'text-amber-600' },
          { label: 'Completed', value: completedCount, color: 'text-[#4ADE80]' },
        ].map((kpi) => (
          <div key={kpi.label} className="broadcast-card rounded-2xl p-4 text-center">
            <div className={`font-mono-score text-3xl font-extrabold ${kpi.color}`}>{kpi.value}</div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mt-1">
              {kpi.label}
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
              tab === t.id
                ? 'bg-[#22C55E] text-[#050706] shadow-sm'
                : 'bg-[#0C110E] border border-white/10 text-slate-300 hover:text-white hover:bg-[#121A15]'
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* Active Admin Tab wrapped in clean dark-to-light compatible styling */}
      <div>
        {tab === 'houses' && <AdminHousesTab onToast={showToast} />}
        {tab === 'players' && <AdminPlayersTab onToast={showToast} />}
        {tab === 'fixtures' && <AdminFixturesTab onToast={showToast} />}
        {tab === 'assignments' && <AdminAssignmentsTab onToast={showToast} />}
        {tab === 'results' && <AdminResultsAuditTab onToast={showToast} />}
        {tab === 'points' && <AdminPointsSettingsTab onToast={showToast} />}
        {tab === 'announcements' && <AdminAnnouncementsTab onToast={showToast} />}
      </div>
    </div>
  );
}
