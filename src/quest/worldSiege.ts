/**
 * Hourly Synchronized World Siege Event (공성전)
 * - Starts every hour at :30 and runs for 9 minutes (:30 ~ :39), synchronized across all live players:
 *   - Phase 1 (:30 ~ :33, 0~3 min): Outer Courtyard Vanguard Assault
 *   - Phase 2 (:33 ~ :36, 3~6 min): Inner Citadel Sapper Surge
 *   - Phase 3 (:36 ~ :39, 6~9 min): Citadel Warlord Boss Battle
 * - During the 9-minute siege window, normal World Raid Boss spawns are skipped.
 * - Tracks castle ownership ('ai' = Red Flag, 'user' = Blue Flag) in LocalStorage.
 * - Victory within the window grants rare equipment loot + a 20-minute temporary combat buff.
 */

export const SIEGE_CYCLE_MS = 60 * 60 * 1000;        // Every 1 hour (at :30)
export const SIEGE_START_OFFSET_MS = 30 * 60 * 1000; // Starts at :30 of every hour
export const SIEGE_PHASE_DURATION_MS = 3 * 60 * 1000; // 3 minutes per phase (:30->:33->:36->:39)
export const SIEGE_DURATION_MS = 9 * 60 * 1000;       // 9-minute total siege battle window (:30 ~ :39)
export const SIEGE_BUFF_DURATION_MS = 20 * 60 * 1000; // 20-minute victory combat buff

const SIEGE_STATE_KEY = 'snshero_world_siege_state_v1';

export type SiegeOwner = 'ai' | 'user';
export type SiegePhase = 1 | 2 | 3;

export interface SiegePersistentState {
  owner: SiegeOwner;
  lastCapturedSiegeId: string | null;
  totalVictories: number;
  updatedAt: number;
}

// Account-Wide World Siege Conqueror Mastery (AAA-035)
export interface SiegeConquerorTier {
  minVictories: number;
  nameKo: string;
  nameEn: string;
  atkMult: number;
  defMult: number;
  goldBonus: number;
  magicFindBonus: number;
}

export interface SiegeConquerorSummary {
  totalVictories: number;
  activeTier: SiegeConquerorTier | null;
  nextTier: SiegeConquerorTier | null;
}

export const SIEGE_CONQUEROR_TIERS: SiegeConquerorTier[] = [
  {
    minVictories: 1,
    nameKo: '공성 선봉대',
    nameEn: 'Siege Vanguard',
    atkMult: 1.05,
    defMult: 1.06,
    goldBonus: 6,
    magicFindBonus: 5,
  },
  {
    minVictories: 3,
    nameKo: '성벽 파괴자',
    nameEn: 'Wall Breaker',
    atkMult: 1.1,
    defMult: 1.12,
    goldBonus: 12,
    magicFindBonus: 10,
  },
  {
    minVictories: 7,
    nameKo: '성채 정복자',
    nameEn: 'Citadel Conqueror',
    atkMult: 1.15,
    defMult: 1.18,
    goldBonus: 18,
    magicFindBonus: 15,
  },
  {
    minVictories: 15,
    nameKo: '불멸의 공성 군주',
    nameEn: 'Immortal Siege Sovereign',
    atkMult: 1.2,
    defMult: 1.24,
    goldBonus: 24,
    magicFindBonus: 20,
  },
];

let cachedSiegeConquerorSummary: SiegeConquerorSummary | null = null;

export function getSiegeConquerorSummary(totalVictories: number | undefined): SiegeConquerorSummary {
  const wins = Math.max(0, Math.floor(totalVictories || 0));
  let activeTier: SiegeConquerorTier | null = null;
  let nextTier: SiegeConquerorTier | null = null;
  for (const tier of SIEGE_CONQUEROR_TIERS) {
    if (wins >= tier.minVictories) {
      activeTier = tier;
    } else if (!nextTier) {
      nextTier = tier;
    }
  }
  return { totalVictories: wins, activeTier, nextTier };
}

export function getCachedSiegeConquerorSummary(): SiegeConquerorSummary {
  if (!cachedSiegeConquerorSummary) {
    cachedSiegeConquerorSummary = getSiegeConquerorSummary(loadSiegePersistentState().totalVictories);
  }
  return cachedSiegeConquerorSummary;
}

export interface WorldSiegeSchedule {
  siegeId: string;
  slotIndex: number;
  active: boolean;
  owner: SiegeOwner;
  phase: SiegePhase;
  elapsedSec: number;
  phaseRemainingMs: number;
  phaseRemainingSec: number;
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
  cachedSiegeConquerorSummary = getSiegeConquerorSummary(next.totalVictories);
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
 * Computes synchronized phase (1: 0..3m, 2: 3..6m, 3: 6..9m) from elapsed ms since siege start.
 */
export function computeSiegePhaseFromElapsed(elapsedMs: number): {
  phase: SiegePhase;
  phaseRemainingMs: number;
  phaseRemainingSec: number;
} {
  const clamped = Math.max(0, Math.min(SIEGE_DURATION_MS, elapsedMs));
  if (clamped < SIEGE_PHASE_DURATION_MS) {
    const rem = SIEGE_PHASE_DURATION_MS - clamped;
    return { phase: 1, phaseRemainingMs: rem, phaseRemainingSec: Math.ceil(rem / 1000) };
  }
  if (clamped < SIEGE_PHASE_DURATION_MS * 2) {
    const rem = SIEGE_PHASE_DURATION_MS * 2 - clamped;
    return { phase: 2, phaseRemainingMs: rem, phaseRemainingSec: Math.ceil(rem / 1000) };
  }
  const rem = Math.max(0, SIEGE_DURATION_MS - clamped);
  return { phase: 3, phaseRemainingMs: rem, phaseRemainingSec: Math.ceil(rem / 1000) };
}

/**
 * Forces the 9-minute synchronized World Siege event window active immediately for testing (`/test event2`).
 */
export function forceStartTestSiegeEvent(durationMs: number = SIEGE_DURATION_MS): WorldSiegeSchedule {
  const now = Date.now();
  testSiegeOverrideStartedAt = now;
  testSiegeOverrideEndsAt = now + durationMs;
  return getWorldSiegeSchedule(now);
}

function getLatestHourlyHalfStartMs(nowMs: number): { slotIndex: number; startsAt: number } {
  const shifted = nowMs - SIEGE_START_OFFSET_MS;
  const slotIndex = Math.floor(shifted / SIEGE_CYCLE_MS);
  const startsAt = slotIndex * SIEGE_CYCLE_MS + SIEGE_START_OFFSET_MS;
  return { slotIndex, startsAt };
}

export function isWorldSiegeActiveWindow(nowMs: number = Date.now()): boolean {
  if (testSiegeOverrideEndsAt > nowMs) return true;
  const { startsAt } = getLatestHourlyHalfStartMs(nowMs);
  const elapsed = nowMs - startsAt;
  return elapsed >= 0 && elapsed < SIEGE_DURATION_MS;
}

export function getWorldSiegeSchedule(nowMs: number = Date.now()): WorldSiegeSchedule {
  if (testSiegeOverrideEndsAt > nowMs) {
    const elapsedMs = Math.max(0, nowMs - testSiegeOverrideStartedAt);
    const remainingMs = Math.max(0, testSiegeOverrideEndsAt - nowMs);
    const phaseInfo = computeSiegePhaseFromElapsed(elapsedMs);
    const persisted = loadSiegePersistentState();
    return {
      siegeId: `wsiege_test_${Math.floor(testSiegeOverrideStartedAt / 1000)}`,
      slotIndex: Math.floor(nowMs / SIEGE_CYCLE_MS),
      active: true,
      owner: persisted.owner,
      phase: phaseInfo.phase,
      elapsedSec: Math.floor(elapsedMs / 1000),
      phaseRemainingMs: phaseInfo.phaseRemainingMs,
      phaseRemainingSec: phaseInfo.phaseRemainingSec,
      remainingMs,
      remainingSec: Math.ceil(remainingMs / 1000),
      nextStartMs: 0,
      nextStartSec: 0,
      startsAt: testSiegeOverrideStartedAt,
      endsAt: testSiegeOverrideEndsAt,
    };
  }
  const { slotIndex, startsAt } = getLatestHourlyHalfStartMs(nowMs);
  const endsAt = startsAt + SIEGE_DURATION_MS;
  const elapsedMs = Math.max(0, nowMs - startsAt);
  const active = elapsedMs < SIEGE_DURATION_MS;
  const phaseInfo = active
    ? computeSiegePhaseFromElapsed(elapsedMs)
    : { phase: 1 as SiegePhase, phaseRemainingMs: 0, phaseRemainingSec: 0 };
  const remainingMs = active ? Math.max(0, endsAt - nowMs) : 0;
  const nextStartMs = active ? 0 : Math.max(0, startsAt + SIEGE_CYCLE_MS - nowMs);
  const siegeId = `wsiege_${slotIndex}`;
  const persisted = loadSiegePersistentState();

  return {
    siegeId,
    slotIndex,
    active,
    owner: persisted.owner,
    phase: phaseInfo.phase,
    elapsedSec: active ? Math.floor(elapsedMs / 1000) : 0,
    phaseRemainingMs: phaseInfo.phaseRemainingMs,
    phaseRemainingSec: phaseInfo.phaseRemainingSec,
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
