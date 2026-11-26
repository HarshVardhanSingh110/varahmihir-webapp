import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Profile } from '../types/database';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  demoSwitchRole,
  getCurrentProfile,
  signInWithEmail,
  signOutUser,
  signUpWithEmail,
} from '../services/authService';

interface AuthContextValue {
  profile: Profile | null;
  loading: boolean;
  isAdmin: boolean;
  isScorer: boolean;
  isAuthenticated: boolean;
  signIn: (email: string, password: string) => Promise<Profile>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ message: string }>;
  signOut: () => Promise<void>;
  switchDemoRole: (profileId: string | null) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    try {
      const p = await getCurrentProfile();
      setProfile(p);
    } catch {
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();

    if (isSupabaseConfigured && supabase) {
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange(() => {
        refreshProfile();
      });
      return () => subscription.unsubscribe();
    }
  }, [refreshProfile]);

  const signIn = useCallback(async (email: string, password: string) => {
    const p = await signInWithEmail(email, password);
    setProfile(p);
    return p;
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName: string) => {
    return signUpWithEmail(email, password, fullName);
  }, []);

  const signOut = useCallback(async () => {
    await signOutUser();
    setProfile(null);
  }, []);

  const switchDemoRole = useCallback(async (profileId: string | null) => {
    const p = await demoSwitchRole(profileId);
    setProfile(p);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        profile,
        loading,
        isAdmin: profile?.role === 'super_admin',
        isScorer: profile?.role === 'score_updater' || profile?.role === 'super_admin',
        isAuthenticated: Boolean(profile),
        signIn,
        signUp,
        signOut,
        switchDemoRole,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
