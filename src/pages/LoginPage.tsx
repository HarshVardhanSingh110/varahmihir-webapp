import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  FlaskConical,
  KeyRound,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
  User,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLeague } from '../context/LeagueContext';
import { useTheme } from '../context/ThemeContext';
import { HplLogo } from '../components/brand/HplLogo';

export function LoginPage() {
  const { signIn, signUp, switchDemoRole } = useAuth();
  const { isDemoMode, data } = useLeague();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      if (mode === 'signin') {
        const prof = await signIn(email, password);
        if (prof.role === 'super_admin') navigate('/admin');
        else if (prof.role === 'score_updater') navigate('/scorer');
        else navigate('/');
      } else {
        const res = await signUp(email, password, fullName);
        setNotice(res.message);
        setMode('signin');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#121A15] flex flex-col lg:flex-row">
      {/* Left Branded Royal Cobalt Panel */}
      <div className="royal-hero-panel lg:w-[46%] p-8 sm:p-12 flex flex-col justify-between text-white relative overflow-hidden">
        <div className="pointer-events-none absolute -right-24 -bottom-24 h-80 w-80 rounded-full bg-[#22C55E]/20 blur-3xl" />
        <div className="pointer-events-none absolute -left-20 top-1/3 h-64 w-64 rounded-full bg-white/10 blur-3xl" />

        <div className="relative">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/15 px-3.5 py-2 text-xs font-bold text-white transition"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Live Scores
          </Link>
        </div>

        <div className="relative py-10 lg:py-0 space-y-6 max-w-md">
          <HplLogo
            size="lg"
            leagueName="VARAMIHIR SPORTS"
            tagline="INTER-HOUSE LIVE SCORES"
            inverted
          />

          <div className="grid grid-cols-3 gap-2.5 pt-2">
            <div className="rounded-2xl bg-white/12 border border-white/15 p-3">
              <div className="text-xs font-extrabold text-[#4ADE80]">Viewer</div>
              <div className="text-[11px] text-emerald-100/80 mt-0.5">No login needed</div>
            </div>
            <div className="rounded-2xl bg-white/12 border border-white/15 p-3">
              <div className="text-xs font-extrabold text-emerald-300">Scorer</div>
              <div className="text-[11px] text-emerald-100/80 mt-0.5">Assigned matches</div>
            </div>
            <div className="rounded-2xl bg-white/12 border border-white/15 p-3">
              <div className="text-xs font-extrabold text-white">Admin</div>
              <div className="text-[11px] text-emerald-100/80 mt-0.5">Full control</div>
            </div>
          </div>
        </div>

        <div className="relative hidden lg:block text-xs text-emerald-100/70">
          Varamihir Sports · Secured with Supabase Auth &amp; Row Level Security
        </div>
      </div>

      {/* Right Clean Login Card */}
      <div className="flex-1 flex items-center justify-center p-5 sm:p-10 relative">
        <button
          type="button"
          onClick={toggleTheme}
          className="absolute top-5 right-5 inline-flex items-center gap-1.5 rounded-full bg-[#0C110E] border border-white/10 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:text-white transition cursor-pointer"
        >
          {isDark ? <Sun className="w-3.5 h-3.5 text-[#4ADE80]" /> : <Moon className="w-3.5 h-3.5 text-[#4ADE80]" />}
          {isDark ? 'Light Mode' : 'Dark Mode'}
        </button>

        <div className="w-full max-w-md bg-[#0C110E] rounded-3xl border border-white/10 shadow-xl p-6 sm:p-8 space-y-6">
          {/* Tab Switcher */}
          <div className="grid grid-cols-2 rounded-2xl bg-[#121A15] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError(null);
              }}
              className={`rounded-xl py-2.5 text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
                mode === 'signin'
                  ? 'bg-[#0C110E] text-[#4ADE80] shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className={`rounded-xl py-2.5 text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
                mode === 'signup'
                  ? 'bg-[#0C110E] text-[#4ADE80] shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          <div>
            <h1 className="font-display text-3xl font-extrabold uppercase text-white">
              {mode === 'signin' ? 'Welcome Back' : 'Official Registration'}
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              {mode === 'signin'
                ? 'Sign in for Score Updater Console or Super Admin access.'
                : 'Register an account for Super Admin role approval.'}
            </p>
          </div>

          {error && (
            <div className="rounded-xl bg-red-500/15 border border-red-500/35 px-4 py-3 text-xs font-semibold text-red-300">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/35 px-4 py-3 text-xs font-semibold text-[#4ADE80]">
              {notice}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-bold text-white mb-1.5">Full Name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Rohan Nair"
                    className="w-full rounded-xl bg-[#111914] border border-white/12 pl-10 pr-3.5 py-2.5 text-sm text-white outline-none focus:border-[#22C55E] focus:bg-[#0C110E] transition"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-white mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={isDemoMode ? 'admin@varamihir.demo' : 'official@college.edu'}
                  className="w-full rounded-xl bg-[#111914] border border-white/12 pl-10 pr-3.5 py-2.5 text-sm text-white outline-none focus:border-[#22C55E] focus:bg-[#0C110E] transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-white mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required={!isDemoMode}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl bg-[#111914] border border-white/12 pl-10 pr-10 py-2.5 text-sm text-white outline-none focus:border-[#22C55E] focus:bg-[#0C110E] transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              disabled={busy}
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#050706] py-3 text-sm font-bold  shadow-md transition cursor-pointer disabled:opacity-50"
            >
              {mode === 'signin' ? <KeyRound className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
              {busy ? 'Please wait...' : mode === 'signin' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <Link
            to="/"
            className="block w-full text-center rounded-xl bg-[#121A15] hover:bg-[#22C55E]/25 py-2.5 text-xs font-bold text-[#4ADE80] transition"
          >
            Continue as Public Viewer (No Login)
          </Link>

          {/* Clearly Labeled Demo Sandbox Quick Login */}
          {isDemoMode && (
            <div className="pt-4 border-t border-white/8 space-y-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-600">
                <FlaskConical className="w-3.5 h-3.5" /> Demo Quick Login
              </div>
              <div className="space-y-1.5">
                {data.profiles.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={async () => {
                      await switchDemoRole(p.id);
                      navigate(p.role === 'super_admin' ? '/admin' : '/scorer');
                    }}
                    className="w-full flex items-center justify-between rounded-xl bg-[#111914] hover:bg-[#22C55E]/15 border border-white/10 px-3.5 py-2.5 text-left transition cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">
                        {p.full_name.replace(/\s*\(.*\)/, '')}
                      </div>
                      <div className="text-[11px] text-slate-400">{p.email}</div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        p.role === 'super_admin'
                          ? 'bg-[#22C55E]/15 text-[#4ADE80]'
                          : 'bg-emerald-500/15 text-[#4ADE80]'
                      }`}
                    >
                      <ShieldCheck className="w-3 h-3" />
                      {p.role === 'super_admin' ? 'Admin' : 'Scorer'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
