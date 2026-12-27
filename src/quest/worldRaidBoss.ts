import { rollEquipmentDrop, rollRuneDrop } from './rpgData';
import type { ArmorKind, ItemRarity, QuestEquipItem, QuestRuneId, WeaponKind } from './types';
import { isWorldSiegeActiveWindow } from './worldSiege';

export type WorldRaidBossKind = 'flame_dragon' | 'iron_golem' | 'cyclops_giant';

export interface WorldRaidBossDef {
  kind: WorldRaidBossKind;
  nameKo: string;
  nameEn: string;
  titleKo: string;
  titleEn: string;
  regionId: number;
  regionNameKo: string;
  regionNameEn: string;
  spawnX: number;
  spawnY: number;
  /** Sprite keys registered in assets.ts */
  sprites: {
    idle: string;
    move: string;
    attack: string;
  };
  /** Visual scale in tile widths (giant raid boss!) */
  scaleTiles: number;
  baseMaxHp: number;
  aoeRadiusTiles: number;
  aoeColor: string;
  aoeBorderColor: string;
  aoeNameKo: string;
  aoeNameEn: string;
  introQuoteKo: string;
  introQuoteEn: string;
  defeatQuoteKo: string;
  defeatQuoteEn: string;
  escapeQuoteKo: string;
  escapeQuoteEn: string;
}

/** 10-minute global cycle: spawns at :00, :10, :20, :30, :40, :50 every hour */
export const WORLD_RAID_CYCLE_MS = 10 * 60 * 1000;
/** 5-minute active raid window before the boss escapes */
export const WORLD_RAID_DURATION_MS = 5 * 60 * 1000;

export const WORLD_RAID_BOSS_ORDER: WorldRaidBossKind[] = [
  'flame_dragon',
  'iron_golem',
  'cyclops_giant',
];

export const WORLD_RAID_BOSS_DEFS: Record<WorldRaidBossKind, WorldRaidBossDef> = {
  flame_dragon: {
    kind: 'flame_dragon',
    nameKo: '고대 화염룡 이그니온',
    nameEn: 'Ancient Flame Dragon Ignion',
    titleKo: '재앙의 화염 군주',
    titleEn: 'Calamity Flame Sovereign',
    regionId: 1,
    regionNameKo: '붉은 사막',
    regionNameEn: 'Red Desert',
    spawnX: 138,
    spawnY: 134,
    sprites: {
      idle: 'raid-flame_dragon-idle',
      move: 'raid-flame_dragon-move',
      attack: 'raid-flame_dragon-attack',
    },
    scaleTiles: 5.4,
    baseMaxHp: 72000,
    aoeRadiusTiles: 4.5,
    aoeColor: 'rgba(249, 115, 22, 0.42)',
    aoeBorderColor: '#fb923c',
    aoeNameKo: '멸망의 화염 브레스',
    aoeNameEn: 'Cataclysm Flame Breath',
    introQuoteKo: '필멸자여, 태고의 불꽃 앞에 재가 되어라!',
    introQuoteEn: 'Mortals, turn to ash before primordial flames!',
    defeatQuoteKo: '크아악… 내 불꽃이… 모험가들의 집념에 꺾이다니…',
    defeatQuoteEn: 'Graaah… My eternal flame… snuffed out by mortal resolve…',
    escapeQuoteKo: '흥, 시간 낭비군. 붉은 하늘 너머로 돌아가마!',
    escapeQuoteEn: 'Hmph, a waste of my wrath. I return to the crimson skies!',
  },
  iron_golem: {
    kind: 'iron_golem',
    nameKo: '강철 거대전투골렘',
    nameEn: 'Colossal Iron Battle Golem',
    titleKo: '고대 공성 병기',
    titleEn: 'Ancient Siege Construct',
    regionId: 4,
    regionNameKo: '태양철문 평원',
    regionNameEn: 'Sun-Gate Volcanic Plain',
    spawnX: 222,
    spawnY: 82,
    sprites: {
      idle: 'raid-iron_golem-idle',
      move: 'raid-iron_golem-move',
      attack: 'raid-iron_golem-attack',
    },
    scaleTiles: 5.2,
    baseMaxHp: 76000,
    aoeRadiusTiles: 4.3,
    aoeColor: 'rgba(245, 158, 11, 0.40)',
    aoeBorderColor: '#fbbf24',
    aoeNameKo: '대지 분쇄 충격파',
    aoeNameEn: 'Seismic Fist Shockwave',
    introQuoteKo: '[경고] 공성 섬멸 프로토콜 가동. 전 구역 소탕 개시.',
    introQuoteEn: '[ALERT] Siege Annihilation Protocol active. Purging all hostiles.',
    defeatQuoteKo: '[치명적 오류] 마력 노심 붕괴… 강철 병기 가동 정지…',
    defeatQuoteEn: '[CRITICAL ERROR] Arcane core shattered… shutting down…',
    escapeQuoteKo: '[임무 종료] 5분 경과. 지하 격납고로 긴급 귀환한다.',
    escapeQuoteEn: '[MISSION END] 5 minutes elapsed. Retreating to subterranean vault.',
  },
  cyclops_giant: {
    kind: 'cyclops_giant',
    nameKo: '고대 외눈 거대거인',
    nameEn: 'Ancient One-Eyed Giant',
    titleKo: '거석 숲의 폭군',
    titleEn: 'Tyrant of the Megalith Wilds',
    regionId: 2,
    regionNameKo: '에메랄드 숲',
    regionNameEn: 'Emerald Forest',
    spawnX: 224,
    spawnY: 134,
    sprites: {
      idle: 'raid-cyclops_giant-idle',
      move: 'raid-cyclops_giant-move',
      attack: 'raid-cyclops_giant-attack',
    },
    scaleTiles: 5.2,
    baseMaxHp: 74000,
    aoeRadiusTiles: 4.4,
    aoeColor: 'rgba(239, 68, 68, 0.40)',
    aoeBorderColor: '#f87171',
    aoeNameKo: '거대 철퇴 분쇄격',
    aoeNameEn: 'Colossal Club Slam',
    introQuoteKo: '우오오오!! 조그만 벌레 녀석들, 전부 뭉개주마!!',
    introQuoteEn: 'UROOOOH!! Tiny insects, I will smash you all flat!!',
    defeatQuoteKo: '으으… 내 눈이… 뼈와 철퇴가… 무너진다…',
    defeatQuoteEn: 'Uuurgh… my eye… my club… crashing down…',
    escapeQuoteKo: '배고프다! 거석 동굴로 돌아가 잠이나 자야겠다!',
    escapeQuoteEn: 'Me hungry! Going back to the megalith cave to sleep!',
  },
};

export interface WorldRaidScheduleSlot {
  raidId: string;
  slotIndex: number;
  bossKind: WorldRaidBossKind;
  bossDef: WorldRaidBossDef;
  startsAt: number;
  endsAt: number;
  isActive: boolean;
  remainingMs: number;
  nextStartsAt: number;
  nextBossKind: WorldRaidBossKind;
}

/**
 * Deterministic 10-minute global schedule synced to wall-clock :00/:10/:20/:30/:40/:50.
 * Works identically across all online clients and offline solo sessions.
 */
export function getWorldRaidSchedule(nowMs = Date.now()): WorldRaidScheduleSlot {
  const slotIndex = Math.floor(nowMs / WORLD_RAID_CYCLE_MS);
  const startsAt = slotIndex * WORLD_RAID_CYCLE_MS;
  const endsAt = startsAt + WORLD_RAID_DURATION_MS;
  const bossKind = WORLD_RAID_BOSS_ORDER[((slotIndex % 3) + 3) % 3];
  const bossDef = WORLD_RAID_BOSS_DEFS[bossKind];
  const siegeActive = isWorldSiegeActiveWindow(nowMs);
  const isActive = !siegeActive && nowMs >= startsAt && nowMs < endsAt;
  const remainingMs = isActive ? Math.max(0, endsAt - nowMs) : 0;
  let nextSlotIndex = slotIndex + 1;
  // Skip any upcoming slot that falls inside a 30-min siege window (:00 / :30)
  while (isWorldSiegeActiveWindow(nextSlotIndex * WORLD_RAID_CYCLE_MS)) {
    nextSlotIndex += 1;
  }
  const nextStartsAt = nextSlotIndex * WORLD_RAID_CYCLE_MS;
  const nextBossKind = WORLD_RAID_BOSS_ORDER[((nextSlotIndex % 3) + 3) % 3];
  return {
    raidId: `wraid_${slotIndex}_${bossKind}`,
    slotIndex,
    bossKind,
    bossDef,
    startsAt,
    endsAt,
    isActive,
    remainingMs,
    nextStartsAt,
    nextBossKind,
  };
}

export interface RaidAiAllyProfile {
  id: string;
  nameKo: string;
  nameEn: string;
  spriteId: string;
  armor: ArmorKind;
  weapon: WeaponKind;
  maxHp: number;
  atkMin: number;
  atkMax: number;
  angleOffset: number;
}

/** 10 persistent AI Raid Adventurers who always join the world raid, fight, die, and respawn */
export const RAID_AI_ALLY_PROFILES: RaidAiAllyProfile[] = [
  { id: 'raid_ai_01', nameKo: '기사단장 발렌', nameEn: 'Knight Vallen', spriteId: 'aleksandar', armor: 'goldenarmor', weapon: 'goldensword', maxHp: 460, atkMin: 34, atkMax: 52, angleOffset: 0 },
  { id: 'raid_ai_02', nameKo: '마도사 루나', nameEn: 'Archmage Luna', spriteId: 'npc_sylphid', armor: 'firefox', weapon: 'bluesword', maxHp: 380, atkMin: 40, atkMax: 60, angleOffset: 0.62 },
  { id: 'raid_ai_03', nameKo: '광전사 토르', nameEn: 'Berserker Thor', spriteId: 'companion_grimli', armor: 'redarmor', weapon: 'axe', maxHp: 500, atkMin: 38, atkMax: 58, angleOffset: 1.25 },
  { id: 'raid_ai_04', nameKo: '성녀 세라', nameEn: 'Saintess Sera', spriteId: 'companion_celia', armor: 'platearmor', weapon: 'morningstar', maxHp: 440, atkMin: 30, atkMax: 46, angleOffset: 1.88 },
  { id: 'raid_ai_05', nameKo: '추적자 카일', nameEn: 'Ranger Kyle', spriteId: 'kaze', armor: 'leatherarmor', weapon: 'redsword', maxHp: 390, atkMin: 36, atkMax: 54, angleOffset: 2.51 },
  { id: 'raid_ai_06', nameKo: '암살자 제로', nameEn: 'Assassin Zero', spriteId: 'mistassassin', armor: 'mailarmor', weapon: 'redsword', maxHp: 370, atkMin: 42, atkMax: 62, angleOffset: 3.14 },
  { id: 'raid_ai_07', nameKo: '성기사 아서', nameEn: 'Paladin Arthur', spriteId: 'gawain', armor: 'goldenarmor', weapon: 'goldensword', maxHp: 520, atkMin: 34, atkMax: 50, angleOffset: 3.77 },
  { id: 'raid_ai_08', nameKo: '원소술사 엘라', nameEn: 'Elementalist Ella', spriteId: 'companion_ignis', armor: 'clotharmor', weapon: 'bluesword', maxHp: 360, atkMin: 40, atkMax: 58, angleOffset: 4.40 },
  { id: 'raid_ai_09', nameKo: '용기사 드레이크', nameEn: 'Dragoon Drake', spriteId: 'blood_knight', armor: 'redarmor', weapon: 'goldensword', maxHp: 490, atkMin: 38, atkMax: 56, angleOffset: 5.03 },
  { id: 'raid_ai_10', nameKo: '방랑검객 레온', nameEn: 'Ronin Leon', spriteId: 'hercul_spar', armor: 'platearmor', weapon: 'sword2', maxHp: 430, atkMin: 35, atkMax: 54, angleOffset: 5.65 },
];

export interface WorldRaidLootBundle {
  items: QuestEquipItem[];
  gold: number;
  runes: QuestRuneId[];
}

/**
 * Generates a Diablo-style massive loot burst (5~8 items) with dramatically boosted
 * Mythic (~20%) and Legendary (~50%) drop rates for world raid boss kills.
 */
export function rollWorldRaidLootBundle(
  playerLevel: number,
  magicFindPct = 0,
): WorldRaidLootBundle {
  const dropCount = 3 + Math.floor(Math.random() * 2); // 3..4 items
  const mfMult = 1 + Math.max(0, magicFindPct) / 140;
  const lv = Math.max(5, Math.round(playerLevel + 3));
  const items: QuestEquipItem[] = [];

  for (let i = 0; i < dropCount; i++) {
    const r = Math.random();
    let rarity: ItemRarity;
    if (r < Math.min(0.05, 0.022 * mfMult)) {
      rarity = 'mythic';
    } else if (r < Math.min(0.26, 0.16 * mfMult)) {
      rarity = 'legendary';
    } else if (r < 0.68) {
      rarity = 'rare';
    } else {
      rarity = 'magic';
    }
    items.push(rollEquipmentDrop(lv, true, magicFindPct, undefined, rarity));
  }

  const gold = Math.round((650 + lv * 30) * (0.9 + Math.random() * 0.25));
  const runes: QuestRuneId[] = [];
  const runeRolls = 1 + Math.floor(Math.random() * 2); // 1..2 runes
  for (let i = 0; i < runeRolls; i++) {
    const rune = rollRuneDrop(true);
    if (rune) runes.push(rune);
  }

  return { items, gold, runes };
}

export interface WorldRaidHudSummary {
  raidId: string;
  bossKind: WorldRaidBossKind;
  nameKo: string;
  nameEn: string;
  titleKo: string;
  titleEn: string;
  regionId: number;
  regionNameKo: string;
  regionNameEn: string;
  hp: number;
  maxHp: number;
  remainingSec: number;
  totalDurationSec: number;
  bossX: number;
  bossY: number;
  participantCount: number;
  aiAliveCount: number;
  aiTotalCount: number;
  playerContributed: boolean;
  playerDamageDealt: number;
  playerNearBoss: boolean;
  isAoeCharging: boolean;
  aoeNameKo: string;
  aoeNameEn: string;
  status: 'active' | 'defeated' | 'escaped';
  nextSpawnInSec: number;
  pendingGroundLootCount: number;
}
