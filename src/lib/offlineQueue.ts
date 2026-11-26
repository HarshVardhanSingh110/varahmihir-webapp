import type { SportScoreData } from '../types/scoring';

export interface QueuedScoreUpdate {
  clientEventId: string;
  matchId: string;
  scoreData: SportScoreData;
  currentPeriod: string;
  eventType: string;
  eventData: Record<string, unknown>;
  playerStats?: { player_id: string; house_id: string; stats: Record<string, number> }[];
  queuedAt: string;
}

const STORAGE_KEY = 'hpl_offline_score_queue_v1';

export function generateClientEventId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `evt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getOfflineQueue(): QueuedScoreUpdate[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function enqueueScoreUpdate(item: QueuedScoreUpdate): QueuedScoreUpdate[] {
  const current = getOfflineQueue();
  if (current.some((q) => q.clientEventId === item.clientEventId)) {
    return current;
  }
  const next = [...current, item];
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function removeQueuedUpdate(clientEventId: string): QueuedScoreUpdate[] {
  const next = getOfflineQueue().filter((q) => q.clientEventId !== clientEventId);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function clearOfflineQueueForMatch(matchId: string): void {
  const next = getOfflineQueue().filter((q) => q.matchId !== matchId);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}
