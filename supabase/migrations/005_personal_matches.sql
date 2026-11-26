-- ============================================================================
-- Migration 005: Personal / Casual Non-Tournament Matches
-- Isolated from tournament matches, standings, and house_points.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.personal_matches (
  id TEXT PRIMARY KEY,
  sport_slug TEXT NOT NULL CHECK (sport_slug IN ('cricket', 'basketball', 'volleyball', 'tug-of-war', 'pickleball', 'football')),
  match_type TEXT NOT NULL CHECK (match_type IN ('player_vs_player', 'doubles', 'team_vs_team')),
  title TEXT NOT NULL DEFAULT 'Casual Match',
  venue TEXT NOT NULL DEFAULT 'Hostel Arena',
  status TEXT NOT NULL DEFAULT 'live' CHECK (status IN ('live', 'completed')),
  side_a JSONB NOT NULL,
  side_b JSONB NOT NULL,
  match_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  score_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  current_period TEXT NOT NULL DEFAULT 'Live',
  winner_side TEXT CHECK (winner_side IN ('A', 'B')),
  result_type TEXT CHECK (result_type IN ('win', 'draw', 'tie', 'no_result', 'walkover')),
  final_score TEXT,
  result_summary TEXT,
  events JSONB NOT NULL DEFAULT '[]'::jsonb,
  version INTEGER NOT NULL DEFAULT 1,
  created_by_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finalized_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_personal_matches_status ON public.personal_matches(status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_personal_matches_sport ON public.personal_matches(sport_slug);

ALTER TABLE public.personal_matches ENABLE ROW LEVEL SECURITY;

-- Public read access for all spectators
DROP POLICY IF EXISTS "personal_matches_public_read" ON public.personal_matches;
CREATE POLICY "personal_matches_public_read"
  ON public.personal_matches FOR SELECT
  USING (true);

-- Only Super Admin can create, delete, or reopen regular games; Score Updaters + Super Admin can update live scores
DROP POLICY IF EXISTS "personal_matches_open_insert" ON public.personal_matches;
CREATE POLICY "personal_matches_admin_insert"
  ON public.personal_matches FOR INSERT
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "personal_matches_open_update" ON public.personal_matches;
CREATE POLICY "personal_matches_scorer_update"
  ON public.personal_matches FOR UPDATE
  USING (public.current_user_role() IN ('score_updater', 'super_admin'))
  WITH CHECK (public.current_user_role() IN ('score_updater', 'super_admin'));

DROP POLICY IF EXISTS "personal_matches_open_delete" ON public.personal_matches;
CREATE POLICY "personal_matches_admin_delete"
  ON public.personal_matches FOR DELETE
  USING (public.is_super_admin());

-- Enable Realtime updates
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'personal_matches'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.personal_matches;
  END IF;
END $$;
