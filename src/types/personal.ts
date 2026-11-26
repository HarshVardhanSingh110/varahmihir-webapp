import type { House, Player, ResultType, SportSlug } from './database';
import type { Side, SportScoreData } from './scoring';

export type PersonalMatchType = 'player_vs_player' | 'doubles' | 'team_vs_team';

export interface PersonalPlayer {
  id: string;
  name: string;
  jerseyNumber?: number | null;
}

export interface PersonalSide {
  name: string;
  shortName: string;
  themeColor: string;
  players: PersonalPlayer[];
}

export interface PersonalMatchEvent {
  id: string;
  eventType: string;
  summary: string;
  previousScoreData: SportScoreData | null;
  previousPeriod: string | null;
  createdAt: string;
  sequenceNumber: number;
}

export interface PersonalMatch {
  id: string;
  sportSlug: SportSlug;
  matchType: PersonalMatchType;
  title: string;
  venue: string;
  status: 'live' | 'completed';
  sideA: PersonalSide;
  sideB: PersonalSide;
  matchConfig: Record<string, unknown>;
  scoreData: SportScoreData;
  currentPeriod: string;
  winnerSide: Side | null;
  resultType: ResultType | null;
  finalScore: string | null;
  resultSummary: string | null;
  events: PersonalMatchEvent[];
  version: number;
  createdAt: string;
  updatedAt: string;
  finalizedAt: string | null;
  createdByName?: string | null;
}

/**
 * Generates a compact 2-3 character uppercase tag from a side/player name.
 * Examples: "3rd Year" -> "3YR", "4th Year" -> "4YR", "Aarav & Dev" -> "A&D", "Aarav" -> "AAR".
 */
export function generateShortTag(name: string, fallback: string): string {
  const cleaned = name.trim();
  if (!cleaned) return fallback.slice(0, 3).toUpperCase();

  // Year/batch pattern e.g. "3rd Year" -> "3YR", "4th Yr" -> "4YR"
  const yearMatch = cleaned.match(/^(\d+)\s*(?:st|nd|rd|th)?\s*y(?:ea)?r$/i);
  if (yearMatch) {
    return `${yearMatch[1]}YR`.slice(0, 3).toUpperCase();
  }

  // Pair pattern e.g. "Aarav & Dev" or "Aarav / Dev" -> "A&D"
  const pairMatch = cleaned.match(/^([A-Za-z0-9])[A-Za-z0-9.'-]*\s*[&/+]\s*([A-Za-z0-9])/);
  if (pairMatch) {
    return `${pairMatch[1]}&${pairMatch[2]}`.toUpperCase();
  }

  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    const first = words[0];
    const second = words[1];
    // Handle numeric prefix like "3rd Batch" -> "3BA" or "Team Alpha" -> "TAL"
    if (/^\d/.test(first)) {
      return `${first[0]}${second.slice(0, 2)}`.toUpperCase();
    }
    if (words.length >= 3) {
      return `${words[0][0]}${words[1][0]}${words[2][0]}`.toUpperCase();
    }
    return `${first[0]}${second.slice(0, 2)}`.toUpperCase();
  }

  const alphaNum = cleaned.replace(/[^A-Za-z0-9]/g, '');
  if (!alphaNum) return fallback.slice(0, 3).toUpperCase();
  return alphaNum.slice(0, 3).toUpperCase();
}

/**
 * Adapts a PersonalMatch's two sides into virtual House objects
 * so all existing Sport Scoreboards and Scorers work seamlessly.
 */
export function personalMatchToVirtualHouses(match: PersonalMatch): {
  houseA: House;
  houseB: House;
} {
  return {
    houseA: {
      id: `pm-side-a-${match.id}`,
      name: match.sideA.name,
      short_name: match.sideA.shortName || generateShortTag(match.sideA.name, 'P1'),
      logo_url: null,
      theme_color: match.sideA.themeColor || '#22C55E',
      description: '',
      is_active: true,
    },
    houseB: {
      id: `pm-side-b-${match.id}`,
      name: match.sideB.name,
      short_name: match.sideB.shortName || generateShortTag(match.sideB.name, 'P2'),
      logo_url: null,
      theme_color: match.sideB.themeColor || '#3B82F6',
      description: '',
      is_active: true,
    },
  };
}

/**
 * Adapts a PersonalMatch's sideA/sideB players into virtual Player arrays
 * matching the virtual House IDs.
 */
export function personalMatchToVirtualPlayers(match: PersonalMatch): {
  playersA: Player[];
  playersB: Player[];
} {
  const houseAId = `pm-side-a-${match.id}`;
  const houseBId = `pm-side-b-${match.id}`;

  const mapList = (players: PersonalPlayer[], houseId: string): Player[] =>
    players.map((p) => ({
      id: p.id,
      profile_id: null,
      house_id: houseId,
      full_name: p.name,
      jersey_number: p.jerseyNumber ?? null,
      photo_url: null,
      is_active: true,
    }));

  return {
    playersA: mapList(match.sideA.players, houseAId),
    playersB: mapList(match.sideB.players, houseBId),
  };
}
