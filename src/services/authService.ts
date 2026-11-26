import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Profile } from '../types/database';
import { loadDemoDb } from '../data/demoStore';

const DEMO_SESSION_KEY = 'varamihir_demo_active_user_id';

export async function getCurrentProfile(): Promise<Profile | null> {
  if (isSupabaseConfigured && supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) return null;

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .single();

    if (error || !data) {
      return {
        id: session.user.id,
        full_name: (session.user.user_metadata?.full_name as string) || session.user.email || 'User',
        email: session.user.email || '',
        role: 'viewer',
        created_at: session.user.created_at,
      };
    }
    return data as Profile;
  }

  // Demo Sandbox Mode (explicitly non-production preview session)
  if (typeof window === 'undefined') return null;
  const activeId = window.localStorage.getItem(DEMO_SESSION_KEY);
  if (!activeId) return null;
  const db = loadDemoDb();
  return db.profiles.find((p) => p.id === activeId) ?? null;
}

export async function signInWithEmail(email: string, password: string): Promise<Profile> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
    if (!data.user) throw new Error('Authentication failed');
    const profile = await getCurrentProfile();
    if (!profile) throw new Error('Profile could not be loaded');
    return profile;
  }

  // Demo Sandbox email lookup
  const db = loadDemoDb();
  const matched = db.profiles.find(
    (p) => p.email.toLowerCase() === email.trim().toLowerCase()
  );
  if (!matched) {
    throw new Error(
      'Demo Sandbox accounts: admin@varamihir.demo, scorer1@varamihir.demo, or scorer2@varamihir.demo (any password).'
    );
  }
  window.localStorage.setItem(DEMO_SESSION_KEY, matched.id);
  return matched;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  fullName: string
): Promise<{ message: string }> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    if (error) throw new Error(error.message);
    return {
      message:
        'Account created! Check your email for verification, then ask a Super Admin to assign your Score Updater or Admin role.',
    };
  }
  throw new Error(
    'Account registration requires a connected Supabase project. Use one of the labeled Demo Sandbox accounts below to preview roles.'
  );
}

export async function demoSwitchRole(profileId: string | null): Promise<Profile | null> {
  if (isSupabaseConfigured) {
    throw new Error('Role switching is disabled when connected to Supabase Auth.');
  }
  if (!profileId) {
    window.localStorage.removeItem(DEMO_SESSION_KEY);
    return null;
  }
  const db = loadDemoDb();
  const profile = db.profiles.find((p) => p.id === profileId) ?? null;
  if (profile) {
    window.localStorage.setItem(DEMO_SESSION_KEY, profile.id);
  }
  return profile;
}

export async function signOutUser(): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(error.message);
    return;
  }
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(DEMO_SESSION_KEY);
  }
}
