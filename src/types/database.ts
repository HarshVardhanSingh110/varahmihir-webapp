import type { SportScoreData } from './scoring';

export type UserRole = 'viewer' | 'score_updater' | 'super_admin';

export type SportSlug =
  | 'cricket'
  | 'basketball'
  | 'volleyball'
  | 'tug-of-war'
  | 'pickleball'
  | 'football';

export type TournamentStatus = 'upcoming' | 'active' | 'completed' | 'archived';

export type CompetitionFormat =
  | 'league'
  | 'knockout'
  | 'group_knockout'
  | 'singles'
  | 'doubles';

export type MatchStatus =
  | 'scheduled'
  | 'live'
  | 'completed'
  | 'postponed'
  | 'cancelled';

export type ResultType = 'win' | 'draw' | 'tie' | 'no_result' | 'walkover';

export type PointPosition =
  | 'match_win'
  | 'match_draw'
  | 'match_loss'
  | 'participation'
  | 'gold'
  | 'silver'
  | 'bronze'
  | 'bonus';

export interface PointsConfiguration {
  win: number;
  draw: number;
  loss: number;
  participation: number;
  gold: number;
  silver: number;
  bronze: number;
}

export interface LeagueSettings {
  league_name: string;
  league_acronym: string;
  tagline: string;
  default_points: PointsConfiguration;
}

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface House {
  id: string;
  name: string;
  short_name: string;
  logo_url: string | null;
  theme_color: string;
  description: string;
  is_active: boolean;
  created_at?: string;
}

export interface Player {
  id: string;
  profile_id: string | null;
  house_id: string;
  full_name: string;
  jersey_number: number | null;
  photo_url: string | null;
  is_active: boolean;
  created_at?: string;
}

export interface Sport {
  id: string;
  name: string;
  slug: SportSlug;
  scoring_configuration: Record<string, unknown>;
  is_active: boolean;
}

export interface Tournament {
  id: string;
  name: string;
  season: string;
  start_date: string;
  end_date: string;
  status: TournamentStatus;
  settings: LeagueSettings;
  created_at?: string;
}

export interface Competition {
  id: string;
  tournament_id: string;
  sport_id: string;
  name: string;
  format: CompetitionFormat;
  points_configuration: PointsConfiguration;
  created_at?: string;
}

export interface Team {
  id: string;
  house_id: string;
  sport_id: string;
  team_name: string;
  tournament_id: string;
  created_at?: string;
}

export interface TeamPlayer {
  id: string;
  team_id: string;
  player_id: string;
  role: string;
}

export interface Match {
  id: string;
  competition_id: string;
  sport_id: string;
  house_a_id: string;
  house_b_id: string;
  team_a_id: string | null;
  team_b_id: string | null;
  scheduled_at: string;
  venue: string;
  status: MatchStatus;
  winner_house_id: string | null;
  result_summary: string | null;
  round_name?: string | null;
  bracket_position?: number | null;
  next_match_id?: string | null;
  match_config?: Record<string, unknown>;
  version: number;
  created_at?: string;
}

export interface MatchUpdater {
  id: string;
  match_id: string;
  updater_user_id: string;
  assigned_at?: string;
}

export interface MatchScore {
  id: string;
  match_id: string;
  score_data: SportScoreData;
  current_period: string;
  last_updated_at: string;
  updated_by: string | null;
  version: number;
}

export interface MatchEvent {
  id: string;
  match_id: string;
  event_type: string;
  event_data: {
    payload?: Record<string, unknown>;
    summary?: string;
    previous_score_data?: SportScoreData | null;
    previous_period?: string | null;
  };
  sequence_number: number;
  client_event_id?: string | null;
  created_by: string | null;
  created_at: string;
}

export interface MatchResult {
  id: string;
  match_id: string;
  winner_house_id: string | null;
  result_type: ResultType;
  final_score: string;
  finalized_at: string;
  finalized_by: string | null;
}

export interface HousePoint {
  id: string;
  tournament_id: string;
  house_id: string;
  competition_id: string;
  match_id: string | null;
  points_awarded: number;
  position: PointPosition;
  reason: string;
  created_at?: string;
}

export interface AuditLog {
  id: string;
  user_id: string | null;
  match_id: string | null;
  action: string;
  previous_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  reason: string;
  created_at: string;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  priority: 'normal' | 'important' | 'urgent';
  created_at: string;
  created_by: string | null;
  is_published: boolean;
}

export interface PlayerMatchStat {
  id: string;
  match_id: string;
  player_id: string;
  house_id: string;
  sport_id: string;
  stats: Record<string, number | string | boolean>;
  updated_at: string;
}

export interface EnrichedMatch extends Match {
  sport?: Sport;
  competition?: Competition;
  houseA?: House;
  houseB?: House;
  teamA?: Team;
  teamB?: Team;
  score?: MatchScore;
  result?: MatchResult;
  assignedUpdaterIds?: string[];
}
