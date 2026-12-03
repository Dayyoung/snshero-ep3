import type { QuestSaveData, QuestSettings } from './types';

export const QUEST_SAVE_KEY = 'quest_save_v1';
export const QUEST_SETTINGS_KEY = 'quest_settings_v1';

export function createDefaultSave(playerName = 'Hero'): QuestSaveData {
  return {
    version: 1,
    playerName,
    weapon: 'sword1',
    armor: 'clotharmor',
    checkpointId: 1,
    gridX: 18,
    gridY: 211,
    hp: 80,
    unlockedAchievements: [],
    killsByKind: {},
    totalKills: 0,
    totalDamageTaken: 0,
    totalRevives: 0,
    bossDefeatedCount: 0,
    visitedZones: ['village'],
    blessings: {
      atkSpeedBonus: 0,
      moveSpeedBonus: 0,
      bonusMaxHp: 0,
      dmgReductionPct: 0,
    },
    blessingLevel: 0,
    updatedAt: Date.now(),
  };
}

export function loadQuestSave(): QuestSaveData | null {
  try {
    const raw = window.localStorage.getItem(QUEST_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<QuestSaveData>;
    if (!parsed || typeof parsed !== 'object') return null;
    const base = createDefaultSave(typeof parsed.playerName === 'string' ? parsed.playerName : 'Hero');
    return {
      ...base,
      ...parsed,
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
      killsByKind: parsed.killsByKind && typeof parsed.killsByKind === 'object' ? parsed.killsByKind : {},
      visitedZones: Array.isArray(parsed.visitedZones) ? parsed.visitedZones : ['village'],
      blessings: {
        ...base.blessings!,
        ...(parsed.blessings && typeof parsed.blessings === 'object' ? parsed.blessings : {}),
      },
      blessingLevel: typeof parsed.blessingLevel === 'number' ? parsed.blessingLevel : 0,
    };
  } catch {
    return null;
  }
}

export function writeQuestSave(save: QuestSaveData): void {
  try {
    window.localStorage.setItem(
      QUEST_SAVE_KEY,
      JSON.stringify({
        ...save,
        updatedAt: Date.now(),
      }),
    );
  } catch {}
}

export function clearQuestSave(): void {
  try {
    window.localStorage.removeItem(QUEST_SAVE_KEY);
  } catch {}
}

export function loadQuestSettings(): Partial<QuestSettings> {
  try {
    const raw = window.localStorage.getItem(QUEST_SETTINGS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<QuestSettings>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function writeQuestSettings(settings: QuestSettings): void {
  try {
    window.localStorage.setItem(QUEST_SETTINGS_KEY, JSON.stringify(settings));
  } catch {}
}
