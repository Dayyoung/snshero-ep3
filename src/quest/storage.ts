import type { QuestEquipItem, QuestSaveData, QuestSettings } from './types';
import { collectDiscoveredItemIds, getEquipIconUrlByBaseId } from './rpgData';

export const QUEST_SAVE_KEY = 'quest_story_save_v2';
export const QUEST_SETTINGS_KEY = 'quest_story_settings_v2';

export function getDefaultQuestPlayerName(): string {
  if (typeof window === 'undefined') return '카단';
  try {
    const params = new URLSearchParams(window.location.search);
    const qLang = (params.get('lang') || '').toLowerCase();
    if (qLang === 'ko') return '카단';
    if (qLang && qLang !== 'ko') return 'Kadan';
    const storedLang = (
      window.localStorage.getItem('hero_language') ||
      window.localStorage.getItem('snshero_lang') ||
      ''
    ).toLowerCase();
    if (storedLang === 'ko') return '카단';
    if (storedLang && storedLang !== 'ko') return 'Kadan';
    const navLang = (navigator.language || '').toLowerCase();
    return navLang.startsWith('ko') ? '카단' : 'Kadan';
  } catch {
    return '카단';
  }
}

export function createDefaultSave(playerName = getDefaultQuestPlayerName()): QuestSaveData {
  return {
    version: 2,
    playerName,
    weapon: 'sword1',
    armor: 'clotharmor',
    currentStage: 1,
    highestUnlockedStage: 1,
    clearedStages: [],
    unlockedChronicles: [],
    collectedRelics: [],
    discoveredItemIds: [],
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
    gold: 150,
    bankGold: 0,
    dust: 10,
    selectedHero: 'kadan',
    heroTraits: {},
    altarLevels: {},
    equipped: {},
    inventory: [],
    runes: {
      ember: 0,
      frost: 0,
      star: 0,
      gale: 0,
      blood: 0,
      aegis: 0,
      abyss: 0,
    },
    hpPotions: 3,
    mpPotions: 3,
    activeSkills: { skill_star_slash: 1 },
    passiveSkills: {},
    highestInfiniteFloor: 0,
    worldRaidKills: 0,
    droppedGoldPile: null,
    updatedAt: Date.now(),
  };
}

function normalizePlayableStage(ep: number): number {
  const clamped = Math.max(1, Math.min(40, Math.floor(ep || 1)));
  return clamped;
}

export function loadQuestSave(): QuestSaveData | null {
  try {
    const raw = window.localStorage.getItem(QUEST_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<QuestSaveData>;
    if (!parsed || typeof parsed !== 'object') return null;
    const base = createDefaultSave(
      typeof parsed.playerName === 'string' && parsed.playerName.trim()
        ? parsed.playerName
        : getDefaultQuestPlayerName(),
    );
    return {
      ...base,
      ...parsed,
      currentStage:
        typeof parsed.currentStage === 'number'
          ? normalizePlayableStage(parsed.currentStage)
          : 1,
      highestUnlockedStage:
        typeof parsed.highestUnlockedStage === 'number'
          ? Math.max(1, Math.min(40, Math.floor(parsed.highestUnlockedStage)))
          : 1,
      clearedStages: Array.isArray(parsed.clearedStages)
        ? parsed.clearedStages.filter((n): n is number => typeof n === 'number' && n >= 1 && n <= 40)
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
      gold:
        typeof parsed.gold === 'number' && parsed.gold >= 0
          ? Math.floor(parsed.gold)
          : base.gold,
      bankGold:
        typeof parsed.bankGold === 'number' && parsed.bankGold >= 0
          ? Math.floor(parsed.bankGold)
          : 0,
      dust:
        typeof parsed.dust === 'number' && parsed.dust >= 0
          ? Math.floor(parsed.dust)
          : base.dust,
      selectedHero:
        parsed.selectedHero === 'kadan' ||
        parsed.selectedHero === 'celia' ||
        parsed.selectedHero === 'ignis' ||
        parsed.selectedHero === 'grimli'
          ? parsed.selectedHero
          : 'kadan',
      heroTraits:
        parsed.heroTraits && typeof parsed.heroTraits === 'object' ? parsed.heroTraits : {},
      altarLevels:
        parsed.altarLevels && typeof parsed.altarLevels === 'object' ? parsed.altarLevels : {},
      equipped:
        parsed.equipped && typeof parsed.equipped === 'object'
          ? Object.fromEntries(
              Object.entries(parsed.equipped).map(([slot, eq]) => [
                slot,
                eq && typeof eq === 'object' && 'baseId' in eq
                  ? { ...(eq as QuestEquipItem), iconUrl: getEquipIconUrlByBaseId((eq as QuestEquipItem).baseId) }
                  : eq,
              ]),
            )
          : {},
      inventory: Array.isArray(parsed.inventory)
        ? parsed.inventory.map((eq) =>
            eq && typeof eq === 'object' && 'baseId' in eq
              ? { ...(eq as QuestEquipItem), iconUrl: getEquipIconUrlByBaseId((eq as QuestEquipItem).baseId) }
              : eq,
          )
        : [],
      runes: {
        ...base.runes!,
        ...(parsed.runes && typeof parsed.runes === 'object' ? parsed.runes : {}),
      },
      hpPotions:
        typeof parsed.hpPotions === 'number' && parsed.hpPotions >= 0
          ? Math.floor(parsed.hpPotions)
          : 3,
      mpPotions:
        typeof parsed.mpPotions === 'number' && parsed.mpPotions >= 0
          ? Math.floor(parsed.mpPotions)
          : 3,
      activeSkills:
        parsed.activeSkills && typeof parsed.activeSkills === 'object' && Object.keys(parsed.activeSkills).length > 0
          ? parsed.activeSkills
          : { ...base.activeSkills! },
      passiveSkills:
        parsed.passiveSkills && typeof parsed.passiveSkills === 'object' ? parsed.passiveSkills : {},
      highestInfiniteFloor:
        typeof parsed.highestInfiniteFloor === 'number' && parsed.highestInfiniteFloor >= 0
          ? Math.floor(parsed.highestInfiniteFloor)
          : 0,
      worldRaidKills:
        typeof parsed.worldRaidKills === 'number' && parsed.worldRaidKills >= 0
          ? Math.floor(parsed.worldRaidKills)
          : 0,
      droppedGoldPile: parsed.droppedGoldPile ?? null,
      discoveredItemIds: collectDiscoveredItemIds({
        discoveredItemIds: Array.isArray(parsed.discoveredItemIds) ? parsed.discoveredItemIds : [],
        equipped: parsed.equipped && typeof parsed.equipped === 'object' ? parsed.equipped : {},
        inventory: Array.isArray(parsed.inventory) ? parsed.inventory : [],
        runes: parsed.runes && typeof parsed.runes === 'object' ? parsed.runes : undefined,
        collectedRelics: Array.isArray(parsed.collectedRelics) ? parsed.collectedRelics : [],
      }),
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
    window.localStorage.removeItem('dia_rpg_profile_v1');
    window.localStorage.removeItem('snshero_quest_tut_field_v1');
    window.localStorage.removeItem('snshero_quest_tut_tower_v1');
    window.localStorage.removeItem('snshero_quest_tut_village_v1');
    window.dispatchEvent(new CustomEvent('snshero:quest-save-cleared'));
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
