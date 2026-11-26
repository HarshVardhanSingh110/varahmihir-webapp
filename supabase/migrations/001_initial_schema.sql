-- ============================================================================
-- HOSTEL PREMERE LEAGUE (HPL) - Migration 001: Core Relational Schema
-- Normalized PostgreSQL schema for Supabase with constraints, indexes & triggers
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. PROFILES (linked to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'viewer' CHECK (role IN ('viewer', 'score_updater', 'super_admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- Auto-create profile row when a new Supabase Auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email,
    'viewer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. HOUSES
CREATE TABLE IF NOT EXISTS public.houses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  short_name TEXT NOT NULL UNIQUE CHECK (char_length(short_name) BETWEEN 2 AND 6),
  logo_url TEXT,
  theme_color TEXT NOT NULL DEFAULT '#00A3FF',
  description TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_houses_active ON public.houses(is_active);

-- 3. PLAYERS
CREATE TABLE IF NOT EXISTS public.players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  house_id UUID NOT NULL REFERENCES public.houses(id) ON DELETE RESTRICT,
  full_name TEXT NOT NULL,
  jersey_number INTEGER CHECK (jersey_number IS NULL OR (jersey_number >= 0 AND jersey_number <= 999)),
  photo_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_players_house ON public.players(house_id);
CREATE INDEX IF NOT EXISTS idx_players_active ON public.players(is_active);

-- 4. SPORTS
CREATE TABLE IF NOT EXISTS public.sports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE CHECK (slug IN ('cricket', 'basketball', 'volleyball', 'tug-of-war', 'pickleball', 'football')),
  scoring_configuration JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- 5. TOURNAMENTS
CREATE TABLE IF NOT EXISTS public.tournaments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  season TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'active', 'completed', 'archived')),
  settings JSONB NOT NULL DEFAULT '{
    "league_name": "VARAMIHIR SPORTS",
    "league_acronym": "VS",
    "tagline": "INTER-HOUSE LIVE SCORES",
    "default_points": {
      "win": 10,
      "draw": 5,
      "loss": 0,
      "participation": 2,
      "gold": 25,
      "silver": 15,
      "bronze": 10
    }
  }'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_tournaments_status ON public.tournaments(status);

-- 6. COMPETITIONS
CREATE TABLE IF NOT EXISTS public.competitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  sport_id UUID NOT NULL REFERENCES public.sports(id) ON DELETE RESTRICT,
  name TEXT NOT NULL DEFAULT '',
  format TEXT NOT NULL DEFAULT 'league' CHECK (format IN ('league', 'knockout', 'group_knockout', 'singles', 'doubles')),
  points_configuration JSONB NOT NULL DEFAULT '{
    "win": 10,
    "draw": 5,
    "loss": 0,
    "participation": 2,
    "gold": 25,
    "silver": 15,
    "bronze": 10
  }'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_competitions_tournament ON public.competitions(tournament_id);
CREATE INDEX IF NOT EXISTS idx_competitions_sport ON public.competitions(sport_id);

-- 7. TEAMS
CREATE TABLE IF NOT EXISTS public.teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  house_id UUID NOT NULL REFERENCES public.houses(id) ON DELETE RESTRICT,
  sport_id UUID NOT NULL REFERENCES public.sports(id) ON DELETE RESTRICT,
  team_name TEXT NOT NULL,
  tournament_id UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (house_id, sport_id, tournament_id, team_name)
);

CREATE INDEX IF NOT EXISTS idx_teams_lookup ON public.teams(tournament_id, sport_id, house_id);

-- 8. TEAM_PLAYERS
CREATE TABLE IF NOT EXISTS public.team_players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'player',
  UNIQUE (team_id, player_id)
);

CREATE INDEX IF NOT EXISTS idx_team_players_player ON public.team_players(player_id);

-- 9. MATCHES
CREATE TABLE IF NOT EXISTS public.matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  competition_id UUID NOT NULL REFERENCES public.competitions(id) ON DELETE CASCADE,
  sport_id UUID NOT NULL REFERENCES public.sports(id) ON DELETE RESTRICT,
  house_a_id UUID NOT NULL REFERENCES public.houses(id) ON DELETE RESTRICT,
  house_b_id UUID NOT NULL REFERENCES public.houses(id) ON DELETE RESTRICT,
  team_a_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  team_b_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  scheduled_at TIMESTAMPTZ NOT NULL,
  venue TEXT NOT NULL DEFAULT 'Main Hostel Arena',
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'live', 'completed', 'postponed', 'cancelled')),
  winner_house_id UUID REFERENCES public.houses(id) ON DELETE SET NULL,
  result_summary TEXT,
  round_name TEXT,
  bracket_position INTEGER,
  next_match_id UUID REFERENCES public.matches(id) ON DELETE SET NULL,
  match_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (house_a_id <> house_b_id)
);

CREATE INDEX IF NOT EXISTS idx_matches_competition ON public.matches(competition_id);
CREATE INDEX IF NOT EXISTS idx_matches_sport_status ON public.matches(sport_id, status);
CREATE INDEX IF NOT EXISTS idx_matches_scheduled_at ON public.matches(scheduled_at);
CREATE INDEX IF NOT EXISTS idx_matches_houses ON public.matches(house_a_id, house_b_id);

-- 10. MATCH_UPDATERS
CREATE TABLE IF NOT EXISTS public.match_updaters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  updater_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (match_id, updater_user_id)
);

CREATE INDEX IF NOT EXISTS idx_match_updaters_user ON public.match_updaters(updater_user_id);

-- 11. MATCH_SCORES
CREATE TABLE IF NOT EXISTS public.match_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL UNIQUE REFERENCES public.matches(id) ON DELETE CASCADE,
  score_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  current_period TEXT NOT NULL DEFAULT 'Pre-Match',
  last_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  version INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_match_scores_match ON public.match_scores(match_id);

-- 12. MATCH_EVENTS
CREATE TABLE IF NOT EXISTS public.match_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  event_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  sequence_number INTEGER NOT NULL CHECK (sequence_number > 0),
  client_event_id TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (match_id, sequence_number)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_match_events_idempotency
  ON public.match_events(match_id, client_event_id)
  WHERE client_event_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_match_events_match_seq ON public.match_events(match_id, sequence_number DESC);

-- 13. MATCH_RESULTS
CREATE TABLE IF NOT EXISTS public.match_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL UNIQUE REFERENCES public.matches(id) ON DELETE CASCADE,
  winner_house_id UUID REFERENCES public.houses(id) ON DELETE SET NULL,
  result_type TEXT NOT NULL CHECK (result_type IN ('win', 'draw', 'tie', 'no_result', 'walkover')),
  final_score TEXT NOT NULL,
  finalized_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finalized_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_match_results_winner ON public.match_results(winner_house_id);

-- 14. HOUSE_POINTS
CREATE TABLE IF NOT EXISTS public.house_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  house_id UUID NOT NULL REFERENCES public.houses(id) ON DELETE CASCADE,
  competition_id UUID NOT NULL REFERENCES public.competitions(id) ON DELETE CASCADE,
  match_id UUID REFERENCES public.matches(id) ON DELETE CASCADE,
  points_awarded NUMERIC(8,2) NOT NULL DEFAULT 0,
  position TEXT NOT NULL CHECK (position IN ('match_win', 'match_draw', 'match_loss', 'participation', 'gold', 'silver', 'bronze', 'bonus')),
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Prevent duplicate awarding of match-level points for the same match, house, and award type
CREATE UNIQUE INDEX IF NOT EXISTS idx_house_points_unique_match_award
  ON public.house_points(match_id, house_id, position)
  WHERE match_id IS NOT NULL;

-- Prevent duplicate podium placement awards per competition & house
CREATE UNIQUE INDEX IF NOT EXISTS idx_house_points_unique_podium_award
  ON public.house_points(competition_id, house_id, position)
  WHERE match_id IS NULL AND position IN ('gold', 'silver', 'bronze');

CREATE INDEX IF NOT EXISTS idx_house_points_tournament_house ON public.house_points(tournament_id, house_id);

-- 15. AUDIT_LOGS (Immutable trail of result changes, score corrections & admin overrides)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  match_id UUID REFERENCES public.matches(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  previous_data JSONB,
  new_data JSONB,
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_match ON public.audit_logs(match_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);

-- 16. ANNOUNCEMENTS
CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'important', 'urgent')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_published BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS idx_announcements_published ON public.announcements(is_published, created_at DESC);

-- 17. PLAYER_MATCH_STATS (Normalized sport-specific player stats synced per match)
CREATE TABLE IF NOT EXISTS public.player_match_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  house_id UUID NOT NULL REFERENCES public.houses(id) ON DELETE CASCADE,
  sport_id UUID NOT NULL REFERENCES public.sports(id) ON DELETE CASCADE,
  stats JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (match_id, player_id)
);

CREATE INDEX IF NOT EXISTS idx_player_match_stats_player ON public.player_match_stats(player_id);
CREATE INDEX IF NOT EXISTS idx_player_match_stats_sport ON public.player_match_stats(sport_id);

-- ============================================================================
-- SEED THE 6 OFFICIAL HPL SPORTS (Structural Reference Data)
-- ============================================================================
INSERT INTO public.sports (name, slug, scoring_configuration, is_active)
VALUES
  (
    'Cricket',
    'cricket',
    '{"defaultOvers": 10, "maxWickets": 10, "ballsPerOver": 6, "allowSuperOver": true}'::jsonb,
    TRUE
  ),
  (
    'Basketball',
    'basketball',
    '{"quarters": 4, "quarterMinutes": 10, "overtimeMinutes": 5, "shotClockSeconds": 24, "enableShotClock": true, "foulBonusThreshold": 5}'::jsonb,
    TRUE
  ),
  (
    'Volleyball',
    'volleyball',
    '{"bestOf": 3, "pointsToWinSet": 25, "decidingSetPoints": 15, "winByTwo": true}'::jsonb,
    TRUE
  ),
  (
    'Tug of War',
    'tug-of-war',
    '{"bestOf": 3, "enableRoundTimer": true}'::jsonb,
    TRUE
  ),
  (
    'Pickleball',
    'pickleball',
    '{"categories": ["singles", "doubles"], "bestOf": 3, "pointsToWin": 11, "winByTwo": true, "scoringMode": "sideout"}'::jsonb,
    TRUE
  ),
  (
    'Football',
    'football',
    '{"halfMinutes": 30, "extraTimeHalfMinutes": 10, "allowPenalties": true}'::jsonb,
    TRUE
  )
ON CONFLICT (slug) DO NOTHING;
