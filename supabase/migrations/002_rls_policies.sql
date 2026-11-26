-- ============================================================================
-- HOSTEL PREMERE LEAGUE (HPL) - Migration 002: Row Level Security (RLS)
-- Strictly enforces Public Viewer, Score Updater, and Super Admin boundaries
-- ============================================================================

-- Helper Functions (SECURITY DEFINER to avoid recursive RLS lookups)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT role FROM public.profiles WHERE id = auth.uid()),
    'viewer'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'super_admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_assigned_updater(p_match_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.match_updaters mu
    JOIN public.profiles p ON p.id = mu.updater_user_id
    WHERE mu.match_id = p_match_id
      AND mu.updater_user_id = auth.uid()
      AND p.role IN ('score_updater', 'super_admin')
  );
$$;

-- Enable RLS on ALL tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.houses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_updaters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.house_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_match_stats ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 1. PROFILES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_super_admin());

DROP POLICY IF EXISTS "profiles_update_own_name_only" ON public.profiles;
CREATE POLICY "profiles_update_own_name_only" ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
  );

DROP POLICY IF EXISTS "profiles_admin_all" ON public.profiles;
CREATE POLICY "profiles_admin_all" ON public.profiles
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- 2. PUBLIC READ-ONLY LEAGUE TABLES (Admin-only writes)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'houses',
    'players',
    'sports',
    'tournaments',
    'competitions',
    'teams',
    'team_players',
    'house_points',
    'player_match_stats'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "%s_public_read" ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY "%s_public_read" ON public.%I FOR SELECT USING (TRUE)', tbl, tbl);

    EXECUTE format('DROP POLICY IF EXISTS "%s_admin_write" ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "%s_admin_write" ON public.%I FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin())',
      tbl, tbl
    );
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 3. ANNOUNCEMENTS (Public sees published only; Super Admin sees & manages all)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "announcements_public_read" ON public.announcements;
CREATE POLICY "announcements_public_read" ON public.announcements
  FOR SELECT USING (is_published = TRUE OR public.is_super_admin());

DROP POLICY IF EXISTS "announcements_admin_write" ON public.announcements;
CREATE POLICY "announcements_admin_write" ON public.announcements
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- 4. MATCH_UPDATERS (Updater can read own assignments; Super Admin manages all)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "match_updaters_select_own_or_admin" ON public.match_updaters;
CREATE POLICY "match_updaters_select_own_or_admin" ON public.match_updaters
  FOR SELECT USING (updater_user_id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "match_updaters_admin_write" ON public.match_updaters;
CREATE POLICY "match_updaters_admin_write" ON public.match_updaters
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- 5. MATCHES (Public read; Admin full control; Assigned Updater via RPC only)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "matches_public_read" ON public.matches;
CREATE POLICY "matches_public_read" ON public.matches
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "matches_admin_all" ON public.matches;
CREATE POLICY "matches_admin_all" ON public.matches
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- 6. MATCH_SCORES (Public read; Admin or assigned updater on non-completed matches)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "match_scores_public_read" ON public.match_scores;
CREATE POLICY "match_scores_public_read" ON public.match_scores
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "match_scores_admin_all" ON public.match_scores;
CREATE POLICY "match_scores_admin_all" ON public.match_scores
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "match_scores_updater_write" ON public.match_scores;
CREATE POLICY "match_scores_updater_write" ON public.match_scores
  FOR UPDATE
  USING (
    public.is_assigned_updater(match_id)
    AND EXISTS (
      SELECT 1 FROM public.matches m
      WHERE m.id = match_id AND m.status IN ('scheduled', 'live')
    )
  )
  WITH CHECK (
    public.is_assigned_updater(match_id)
    AND EXISTS (
      SELECT 1 FROM public.matches m
      WHERE m.id = match_id AND m.status IN ('scheduled', 'live')
    )
  );

-- ----------------------------------------------------------------------------
-- 7. MATCH_EVENTS (Public read; Admin or assigned updater insert on active matches)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "match_events_public_read" ON public.match_events;
CREATE POLICY "match_events_public_read" ON public.match_events
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "match_events_admin_all" ON public.match_events;
CREATE POLICY "match_events_admin_all" ON public.match_events
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "match_events_updater_insert" ON public.match_events;
CREATE POLICY "match_events_updater_insert" ON public.match_events
  FOR INSERT
  WITH CHECK (
    public.is_assigned_updater(match_id)
    AND EXISTS (
      SELECT 1 FROM public.matches m
      WHERE m.id = match_id AND m.status IN ('scheduled', 'live')
    )
  );

-- ----------------------------------------------------------------------------
-- 8. MATCH_RESULTS (Public read; Writes strictly via validated RPC or Admin)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "match_results_public_read" ON public.match_results;
CREATE POLICY "match_results_public_read" ON public.match_results
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "match_results_admin_all" ON public.match_results;
CREATE POLICY "match_results_admin_all" ON public.match_results
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- 9. AUDIT_LOGS (Super Admin read; Immutable - no UPDATE or DELETE policies!)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "audit_logs_admin_read" ON public.audit_logs;
CREATE POLICY "audit_logs_admin_read" ON public.audit_logs
  FOR SELECT USING (public.is_super_admin() OR (match_id IS NOT NULL AND public.is_assigned_updater(match_id)));

DROP POLICY IF EXISTS "audit_logs_admin_insert" ON public.audit_logs;
CREATE POLICY "audit_logs_admin_insert" ON public.audit_logs
  FOR INSERT WITH CHECK (public.is_super_admin());
