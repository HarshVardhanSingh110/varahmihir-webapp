import { createDemoSandboxData, type LeagueDatabaseSnapshot } from './demoSeed';

const STORAGE_KEY = 'varamihir_sports_demo_db_v3';
const CHANNEL_NAME = 'varamihir_sports_realtime_v3';

let channel: BroadcastChannel | null = null;
const listeners = new Set<() => void>();

function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!channel) {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = () => {
      listeners.forEach((fn) => fn());
    };
  }
  return channel;
}

export function loadDemoDb(): LeagueDatabaseSnapshot {
  if (typeof window === 'undefined') return createDemoSandboxData();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as LeagueDatabaseSnapshot;
    }
  } catch {
    // fall through to seed
  }
  const initial = createDemoSandboxData();
  saveDemoDb(initial);
  return initial;
}

export function saveDemoDb(db: LeagueDatabaseSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // ignore quota error
  }
  getChannel()?.postMessage({ type: 'db_updated', at: Date.now() });
  listeners.forEach((fn) => fn());
}

export function resetDemoDb(): LeagueDatabaseSnapshot {
  const fresh = createDemoSandboxData();
  saveDemoDb(fresh);
  return fresh;
}

export function subscribeDemoDb(callback: () => void): () => void {
  getChannel();
  listeners.add(callback);
  const storageHandler = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) callback();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', storageHandler);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', storageHandler);
    }
  };
}

export function uid(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
