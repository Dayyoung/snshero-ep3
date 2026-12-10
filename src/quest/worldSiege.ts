/**
 * 30-Minute Periodic World Siege Event (공성전)
 * - Runs every 30 minutes (:00 / :30), lasting 10 minutes.
 * - During the 10-minute siege window, normal World Raid Boss spawns are skipped.
 * - Tracks castle ownership ('ai' = Red Flag, 'user' = Blue Flag) in LocalStorage.
 * - Victory within 10 minutes grants rare equipment loot + a 20-minute temporary combat buff.
 */

export const SIEGE_CYCLE_MS = 30 * 60 * 1000;     // Every 30 minutes
export const SIEGE_DURATION_MS = 10 * 60 * 1000;  // 10-minute siege battle window
export const SIEGE_BUFF_DURATION_MS = 20 * 60 * 1000; // 20-minute victory combat buff

const SIEGE_STATE_KEY = 'snshero_world_siege_state_v1';

export type SiegeOwner = 'ai' | 'user';

export interface SiegePersistentState {
  owner: SiegeOwner;
  lastCapturedSiegeId: string | null;
  totalVictories: number;
  updatedAt: number;
}

export interface WorldSiegeSchedule {
  siegeId: string;
  slotIndex: number;
  active: boolean;
  owner: SiegeOwner;
  remainingMs: number;
  remainingSec: number;
  nextStartMs: number;
  nextStartSec: number;
  startsAt: number;
  endsAt: number;
}

export function loadSiegePersistentState(): SiegePersistentState {
  try {
    const raw = window.localStorage.getItem(SIEGE_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SiegePersistentState>;
      return {
        owner: parsed.owner === 'user' ? 'user' : 'ai',
        lastCapturedSiegeId: typeof parsed.lastCapturedSiegeId === 'string' ? parsed.lastCapturedSiegeId : null,
        totalVictories: typeof parsed.totalVictories === 'number' ? parsed.totalVictories : 0,
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
      };
    }
  } catch {
    // ignore storage errors
  }
  return { owner: 'ai', lastCapturedSiegeId: null, totalVictories: 0, updatedAt: Date.now() };
}

export function saveSiegePersistentState(next: SiegePersistentState): void {
  try {
    window.localStorage.setItem(SIEGE_STATE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function markSiegeCapturedByUser(siegeId: string): SiegePersistentState {
  const cur = loadSiegePersistentState();
  const next: SiegePersistentState = {
    owner: 'user',
    lastCapturedSiegeId: siegeId,
    totalVictories: cur.lastCapturedSiegeId === siegeId ? cur.totalVictories : cur.totalVictories + 1,
    updatedAt: Date.now(),
  };
  saveSiegePersistentState(next);
  return next;
}

export function markSiegeDefendedByAi(): SiegePersistentState {
  const cur = loadSiegePersistentState();
  const next: SiegePersistentState = {
    owner: 'ai',
    lastCapturedSiegeId: cur.lastCapturedSiegeId,
    totalVictories: cur.totalVictories,
    updatedAt: Date.now(),
  };
  saveSiegePersistentState(next);
  return next;
}

let testSiegeOverrideStartedAt = 0;
let testSiegeOverrideEndsAt = 0;

/**
 * Forces the 10-minute World Siege event window active immediately for testing (`/test event2`).
 */
export function forceStartTestSiegeEvent(durationMs: number = SIEGE_DURATION_MS): WorldSiegeSchedule {
  const now = Date.now();
  testSiegeOverrideStartedAt = now;
  testSiegeOverrideEndsAt = now + durationMs;
  return getWorldSiegeSchedule(now);
}

export function isWorldSiegeActiveWindow(nowMs: number = Date.now()): boolean {
  if (testSiegeOverrideEndsAt > nowMs) return true;
  const slotStart = Math.floor(nowMs / SIEGE_CYCLE_MS) * SIEGE_CYCLE_MS;
  return nowMs - slotStart < SIEGE_DURATION_MS;
}

export function getWorldSiegeSchedule(nowMs: number = Date.now()): WorldSiegeSchedule {
  if (testSiegeOverrideEndsAt > nowMs) {
    const remainingMs = Math.max(0, testSiegeOverrideEndsAt - nowMs);
    const persisted = loadSiegePersistentState();
    return {
      siegeId: `wsiege_test_${Math.floor(testSiegeOverrideStartedAt / 1000)}`,
      slotIndex: Math.floor(nowMs / SIEGE_CYCLE_MS),
      active: true,
      owner: persisted.owner,
      remainingMs,
      remainingSec: Math.ceil(remainingMs / 1000),
      nextStartMs: 0,
      nextStartSec: 0,
      startsAt: testSiegeOverrideStartedAt,
      endsAt: testSiegeOverrideEndsAt,
    };
  }
  const slotIndex = Math.floor(nowMs / SIEGE_CYCLE_MS);
  const startsAt = slotIndex * SIEGE_CYCLE_MS;
  const endsAt = startsAt + SIEGE_DURATION_MS;
  const elapsed = nowMs - startsAt;
  const active = elapsed < SIEGE_DURATION_MS;
  const remainingMs = active ? Math.max(0, endsAt - nowMs) : 0;
  const nextStartMs = active ? 0 : Math.max(0, startsAt + SIEGE_CYCLE_MS - nowMs);
  const siegeId = `wsiege_${slotIndex}`;
  const persisted = loadSiegePersistentState();

  return {
    siegeId,
    slotIndex,
    active,
    owner: persisted.owner,
    remainingMs,
    remainingSec: Math.ceil(remainingMs / 1000),
    nextStartMs,
    nextStartSec: Math.ceil(nextStartMs / 1000),
    startsAt,
    endsAt,
  };
}

export function formatSiegeCountdown(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}
