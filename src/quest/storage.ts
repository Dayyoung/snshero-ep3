import type { QuestSaveData, QuestSettings } from './types';

export const QUEST_SAVE_KEY = 'quest_story_save_v2';
export const QUEST_SETTINGS_KEY = 'quest_story_settings_v2';

export function createDefaultSave(playerName = 'Kadan'): QuestSaveData {
  return {
    version: 2,
    playerName,
    weapon: 'sword1',
    armor: 'clotharmor',
    currentStage: 0,
    highestUnlockedStage: 0,
    clearedStages: [],
    unlockedChronicles: [],
    collectedRelics: [],
    openedChests: [],
    defeatedElites: [],
    hp: 80,
    killsByKind: {},
    totalKills: 0,
    totalDamageTaken: 0,
    totalRevives: 0,
    blessings: {
      atkSpeedBonus: 0,
      moveSpeedBonus: 0,
      bonusMaxHp: 0,
      dmgReductionPct: 0,
    },
    blessingLevel: 0,
    reincarnation: 0,
    level: 1,
    xp: 0,
    updatedAt: Date.now(),
  };
}

function normalizePlayableStage(ep: number): number {
  const clamped = Math.max(0, Math.min(40, Math.floor(ep)));
  if (clamped >= 1 && clamped <= 3) return 4;
  return clamped;
}

export function loadQuestSave(): QuestSaveData | null {
  try {
    const raw = window.localStorage.getItem(QUEST_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<QuestSaveData>;
    if (!parsed || typeof parsed !== 'object') return null;
    const base = createDefaultSave(
      typeof parsed.playerName === 'string' && parsed.playerName.trim() ? parsed.playerName : 'Kadan',
    );
    return {
      ...base,
      ...parsed,
      currentStage:
        typeof parsed.currentStage === 'number'
          ? normalizePlayableStage(parsed.currentStage)
          : 0,
      highestUnlockedStage:
        typeof parsed.highestUnlockedStage === 'number'
          ? Math.max(0, Math.min(40, Math.floor(parsed.highestUnlockedStage)))
          : 0,
      clearedStages: Array.isArray(parsed.clearedStages)
        ? parsed.clearedStages.filter((n): n is number => typeof n === 'number' && (n === 0 || (n >= 4 && n <= 40)))
        : [],
      unlockedChronicles: Array.isArray(parsed.unlockedChronicles)
        ? parsed.unlockedChronicles.filter((n): n is number => typeof n === 'number' && n >= 1 && n <= 3)
        : [],
      collectedRelics: Array.isArray(parsed.collectedRelics)
        ? parsed.collectedRelics.filter((c): c is string => typeof c === 'string')
        : [],
      openedChests: Array.isArray(parsed.openedChests)
        ? parsed.openedChests.filter((c): c is string => typeof c === 'string')
        : [],
      defeatedElites: Array.isArray(parsed.defeatedElites)
        ? parsed.defeatedElites.filter((c): c is string => typeof c === 'string')
        : [],
      playerX: typeof parsed.playerX === 'number' ? parsed.playerX : undefined,
      playerY: typeof parsed.playerY === 'number' ? parsed.playerY : undefined,
      killsByKind: parsed.killsByKind && typeof parsed.killsByKind === 'object' ? parsed.killsByKind : {},
      blessings: {
        ...base.blessings!,
        ...(parsed.blessings && typeof parsed.blessings === 'object' ? parsed.blessings : {}),
      },
      blessingLevel: typeof parsed.blessingLevel === 'number' ? parsed.blessingLevel : 0,
      reincarnation:
        typeof parsed.reincarnation === 'number' && parsed.reincarnation >= 0
          ? Math.floor(parsed.reincarnation)
          : 0,
      level:
        typeof parsed.level === 'number' && parsed.level >= 1
          ? Math.floor(parsed.level)
          : 1,
      xp:
        typeof parsed.xp === 'number' && parsed.xp >= 0
          ? Math.floor(parsed.xp)
          : 0,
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
  } catch {
    // ignore quota errors
  }
}

export function clearQuestSave(): void {
  try {
    window.localStorage.removeItem(QUEST_SAVE_KEY);
  } catch {
    // ignore
  }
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
  } catch {
    // ignore
  }
}
