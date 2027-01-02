import { type EpisodeArenaQuote, getEpisodeArenaQuote } from './arenaNovelQuotes';
import { getDiaActBossForEpisode } from '../dia/diaActBossConfig';
import { MOB_LABELS } from './gameData';
import { PORTRAITS, STORY_RELICS, getStageTitle, getStoryStage } from './storyCampaign';
import { getCachedTownProsperitySummary, type TownProsperitySummary } from './townManagement';
import { getCachedColosseumPrestigeSummary, type ColosseumPrestigeSummary } from './colosseumStore';
import { getCachedSiegeConquerorSummary, type SiegeConquerorSummary } from './worldSiege';
import type {
  ChoiceOption,
  EquipSlot,
  ItemRarity,
  MobKind,
  MythicEffectId,
  QuestChestTier,
  QuestEquipItem,
  QuestHeroId,
  QuestItemAffix,
  QuestLang,
  QuestRuneId,
  QuestSaveData,
  QuestStatKey,
  ZoneId,
} from './types';

export interface HeroTraitNodeDef {
  id: string;
  tier: number;
  nameKo: string;
  nameEn: string;
  descKo: string;
  descEn: string;
  maxLevel: number;
  costBase: number;
  stat: QuestStatKey;
  valuePerLevel: number;
  isPercent?: boolean;
  requires?: string;
}

export interface QuestHeroDef {
  id: QuestHeroId;
  nameKo: string;
  nameEn: string;
  titleKo: string;
  titleEn: string;
  descKo: string;
  descEn: string;
  portraitUrl: string;
  spriteOverride?: string;
  color: string;
  accentColor: string;
  dashNameKo: string;
  dashNameEn: string;
  primaryAttack: {
    nameKo: string;
    nameEn: string;
    range: number;
    cooldown: number;
    projectile: boolean;
    color: string;
  };
  baseStats: {
    maxHp: number;
    maxMp: number;
    attackPower: number;
    attackSpeed: number;
    critChance: number;
    critDamage: number;
    moveSpeed: number;
    armor: number;
    hpRegen: number;
    mpRegen: number;
  };
  traits: HeroTraitNodeDef[];
}

export const QUEST_HEROES: QuestHeroDef[] = [
  {
    id: 'kadan',
    nameKo: '카단',
    nameEn: 'Kadan',
    titleKo: '성진호흡의 검성',
    titleEn: 'Blade of Star Breathing',
    descKo: '균형 잡힌 공방과 성진호흡 검기로 근접 전선을 돌파하는 엘윈마을의 수호자입니다.',
    descEn: 'Elwin Village vanguard wielding Star Breathing slashes with balanced offense and defense.',
    portraitUrl: PORTRAITS.kadan,
    color: '#d97706',
    accentColor: '#fde68a',
    dashNameKo: '성진 질주',
    dashNameEn: 'Star Dash',
    primaryAttack: {
      nameKo: '성진 검격',
      nameEn: 'Star Cleave',
      range: 88,
      cooldown: 0.56,
      projectile: false,
      color: '#fbbf24',
    },
    baseStats: {
      maxHp: 180,
      maxMp: 90,
      attackPower: 26,
      attackSpeed: 1.05,
      critChance: 10,
      critDamage: 165,
      moveSpeed: 195,
      armor: 16,
      hpRegen: 2.0,
      mpRegen: 5.5,
    },
    traits: [
      {
        id: 'k_star_edge',
        tier: 1,
        nameKo: '성진 검기 연마',
        nameEn: 'Star Edge Mastery',
        descKo: '기본 공격력 증가',
        descEn: 'Increases Attack Power',
        maxLevel: 5,
        costBase: 40,
        stat: 'attackPower',
        valuePerLevel: 6,
      },
      {
        id: 'k_elwin_vow',
        tier: 1,
        nameKo: '엘윈의 수호 서약',
        nameEn: 'Oath of Elwin',
        descKo: '방어력 영구 증가',
        descEn: 'Increases Armor',
        maxLevel: 5,
        costBase: 40,
        stat: 'armor',
        valuePerLevel: 5,
      },
      {
        id: 'k_star_breath',
        tier: 2,
        nameKo: '성진호흡 순환',
        nameEn: 'Star Breathing Flow',
        descKo: '생명력 흡수 증가',
        descEn: 'Increases Life Steal',
        maxLevel: 4,
        costBase: 90,
        stat: 'lifesteal',
        valuePerLevel: 1.5,
        isPercent: true,
        requires: 'k_star_edge',
      },
      {
        id: 'k_iron_heart',
        tier: 2,
        nameKo: '불굴의 심장',
        nameEn: 'Indomitable Heart',
        descKo: '최대 생명력 증가',
        descEn: 'Increases Max HP',
        maxLevel: 5,
        costBase: 75,
        stat: 'maxHp',
        valuePerLevel: 38,
        requires: 'k_elwin_vow',
      },
      {
        id: 'k_paladin_apex',
        tier: 3,
        nameKo: '백은 기사단 극의',
        nameEn: 'Silver Order Apex',
        descKo: '치명타 피해 대폭 증가',
        descEn: 'Greatly increases Crit Damage',
        maxLevel: 4,
        costBase: 160,
        stat: 'critDamage',
        valuePerLevel: 25,
        isPercent: true,
        requires: 'k_star_breath',
      },
    ],
  },
  {
    id: 'celia',
    nameKo: '실리아',
    nameEn: 'Celia',
    titleKo: '창공의 바람 궁수',
    titleEn: 'Zephyr Ranger',
    descKo: '빠른 기동력과 질풍 화살 연사로 원거리에서 적을 제압하는 엘윈 숲의 명사수입니다.',
    descEn: 'Swift wind archer overwhelming enemies from afar with rapid gale volleys.',
    portraitUrl: PORTRAITS.celia,
    spriteOverride: 'companion_celia',
    color: '#10b981',
    accentColor: '#a7f3d0',
    dashNameKo: '질풍 도약',
    dashNameEn: 'Gale Leap',
    primaryAttack: {
      nameKo: '바람 화살',
      nameEn: 'Zephyr Arrow',
      range: 270,
      cooldown: 0.46,
      projectile: true,
      color: '#34d399',
    },
    baseStats: {
      maxHp: 145,
      maxMp: 115,
      attackPower: 24,
      attackSpeed: 1.22,
      critChance: 15,
      critDamage: 175,
      moveSpeed: 215,
      armor: 10,
      hpRegen: 1.4,
      mpRegen: 6.5,
    },
    traits: [
      {
        id: 'c_wind_quiver',
        tier: 1,
        nameKo: '바람 화살통',
        nameEn: 'Wind Quiver',
        descKo: '공격 속도 증가',
        descEn: 'Increases Attack Speed',
        maxLevel: 5,
        costBase: 40,
        stat: 'attackSpeed',
        valuePerLevel: 0.08,
      },
      {
        id: 'c_eagle_eye',
        tier: 1,
        nameKo: '매의 눈',
        nameEn: 'Eagle Sight',
        descKo: '치명타 확률 증가',
        descEn: 'Increases Crit Chance',
        maxLevel: 5,
        costBase: 45,
        stat: 'critChance',
        valuePerLevel: 3,
        isPercent: true,
      },
      {
        id: 'c_sylph_step',
        tier: 2,
        nameKo: '실피드의 발걸음',
        nameEn: 'Sylph Step',
        descKo: '이동 속도 증가',
        descEn: 'Increases Move Speed',
        maxLevel: 4,
        costBase: 80,
        stat: 'moveSpeed',
        valuePerLevel: 14,
        requires: 'c_wind_quiver',
      },
      {
        id: 'c_piercing_gale',
        tier: 2,
        nameKo: '관통하는 돌풍',
        nameEn: 'Piercing Gale',
        descKo: '공격력 증가',
        descEn: 'Increases Attack Power',
        maxLevel: 5,
        costBase: 85,
        stat: 'attackPower',
        valuePerLevel: 7,
        requires: 'c_eagle_eye',
      },
      {
        id: 'c_storm_cadence',
        tier: 3,
        nameKo: '폭풍의 선율',
        nameEn: 'Storm Cadence',
        descKo: '스킬 재사용 대기시간 감소',
        descEn: 'Reduces Skill Cooldowns',
        maxLevel: 4,
        costBase: 160,
        stat: 'cooldownReduction',
        valuePerLevel: 5,
        isPercent: true,
        requires: 'c_piercing_gale',
      },
    ],
  },
  {
    id: 'ignis',
    nameKo: '이그니스',
    nameEn: 'Ignis',
    titleKo: '홍련의 비전 마도사',
    titleEn: 'Crimson Arcanist',
    descKo: '막대한 마나와 폭발적인 화염 마법으로 다수의 적을 순식간에 소각합니다.',
    descEn: 'Wields vast mana reserves and scorching fire orbs to incinerate hordes.',
    portraitUrl: PORTRAITS.ignis,
    spriteOverride: 'companion_ignis',
    color: '#ef4444',
    accentColor: '#fecaca',
    dashNameKo: '화염 점멸',
    dashNameEn: 'Flame Blink',
    primaryAttack: {
      nameKo: '홍련 마력탄',
      nameEn: 'Crimson Orb',
      range: 280,
      cooldown: 0.52,
      projectile: true,
      color: '#f97316',
    },
    baseStats: {
      maxHp: 135,
      maxMp: 145,
      attackPower: 28,
      attackSpeed: 1.08,
      critChance: 12,
      critDamage: 170,
      moveSpeed: 192,
      armor: 8,
      hpRegen: 1.2,
      mpRegen: 8.5,
    },
    traits: [
      {
        id: 'i_ember_core',
        tier: 1,
        nameKo: '잉걸불 핵',
        nameEn: 'Ember Core',
        descKo: '최대 MP 증가',
        descEn: 'Increases Max MP',
        maxLevel: 5,
        costBase: 40,
        stat: 'maxMp',
        valuePerLevel: 18,
      },
      {
        id: 'i_pyre_focus',
        tier: 1,
        nameKo: '업화의 집중',
        nameEn: 'Pyre Focus',
        descKo: '공격력 증가',
        descEn: 'Increases Attack Power',
        maxLevel: 5,
        costBase: 45,
        stat: 'attackPower',
        valuePerLevel: 7,
      },
      {
        id: 'i_mana_font',
        tier: 2,
        nameKo: '마나의 샘',
        nameEn: 'Mana Font',
        descKo: '초당 MP 재생 증가',
        descEn: 'Increases MP Regen',
        maxLevel: 4,
        costBase: 85,
        stat: 'mpRegen',
        valuePerLevel: 2.2,
        requires: 'i_ember_core',
      },
      {
        id: 'i_spell_haste',
        tier: 2,
        nameKo: '주문 가속',
        nameEn: 'Spell Haste',
        descKo: '재사용 대기시간 감소',
        descEn: 'Cooldown Reduction',
        maxLevel: 4,
        costBase: 90,
        stat: 'cooldownReduction',
        valuePerLevel: 5,
        isPercent: true,
        requires: 'i_pyre_focus',
      },
      {
        id: 'i_solar_flare',
        tier: 3,
        nameKo: '태양 섬광',
        nameEn: 'Solar Flare',
        descKo: '치명타 피해 대폭 증가',
        descEn: 'Greatly increases Crit Damage',
        maxLevel: 4,
        costBase: 165,
        stat: 'critDamage',
        valuePerLevel: 28,
        isPercent: true,
        requires: 'i_spell_haste',
      },
    ],
  },
  {
    id: 'grimli',
    nameKo: '그림리',
    nameEn: 'Grimli',
    titleKo: '강철 모루의 드워프 호걸',
    titleEn: 'Ironclad Dwarven Master',
    descKo: '거대한 전투 도끼와 압도적인 체력·방어력으로 어떤 보스의 강타도 버텨냅니다.',
    descEn: 'Dwarven axe master with towering vitality and ironclad defense against any boss.',
    portraitUrl: PORTRAITS.grimli,
    spriteOverride: 'companion_grimli',
    color: '#f59e0b',
    accentColor: '#fde68a',
    dashNameKo: '강철 돌진',
    dashNameEn: 'Iron Charge',
    primaryAttack: {
      nameKo: '대장장이 도끼 베기',
      nameEn: 'Forgemaster Cleave',
      range: 96,
      cooldown: 0.64,
      projectile: false,
      color: '#f59e0b',
    },
    baseStats: {
      maxHp: 235,
      maxMp: 75,
      attackPower: 30,
      attackSpeed: 0.96,
      critChance: 9,
      critDamage: 160,
      moveSpeed: 185,
      armor: 24,
      hpRegen: 2.6,
      mpRegen: 4.5,
    },
    traits: [
      {
        id: 'g_anvil_hide',
        tier: 1,
        nameKo: '모루의 외피',
        nameEn: 'Anvil Hide',
        descKo: '방어력 대폭 증가',
        descEn: 'Greatly increases Armor',
        maxLevel: 5,
        costBase: 40,
        stat: 'armor',
        valuePerLevel: 7,
      },
      {
        id: 'g_heavy_cleave',
        tier: 1,
        nameKo: '육중한 일격',
        nameEn: 'Heavy Cleave',
        descKo: '공격력 증가',
        descEn: 'Increases Attack Power',
        maxLevel: 5,
        costBase: 45,
        stat: 'attackPower',
        valuePerLevel: 7,
      },
      {
        id: 'g_mountain_vit',
        tier: 2,
        nameKo: '산맥의 활력',
        nameEn: 'Mountain Vitality',
        descKo: '최대 생명력 대폭 증가',
        descEn: 'Greatly increases Max HP',
        maxLevel: 5,
        costBase: 80,
        stat: 'maxHp',
        valuePerLevel: 52,
        requires: 'g_anvil_hide',
      },
      {
        id: 'g_hearth_regen',
        tier: 2,
        nameKo: '화로의 재생',
        nameEn: 'Hearth Regeneration',
        descKo: '초당 생명력 재생 증가',
        descEn: 'Increases HP Regen',
        maxLevel: 4,
        costBase: 85,
        stat: 'hpRegen',
        valuePerLevel: 1.5,
        requires: 'g_heavy_cleave',
      },
      {
        id: 'g_titan_breaker',
        tier: 3,
        nameKo: '거신 분쇄',
        nameEn: 'Titan Breaker',
        descKo: '생명력 흡수 및 공격력 강화',
        descEn: 'Life Steal on hits',
        maxLevel: 4,
        costBase: 160,
        stat: 'lifesteal',
        valuePerLevel: 1.8,
        isPercent: true,
        requires: 'g_mountain_vit',
      },
    ],
  },
];

export function getQuestHeroDef(id: QuestHeroId): QuestHeroDef {
  return QUEST_HEROES.find((h) => h.id === id) || QUEST_HEROES[0];
}

// =============================================================================
// SNSHero Runes & Runewords (100% SNSHero Worldview, Zero /tower Assets)
// =============================================================================

export interface QuestRuneDef {
  id: QuestRuneId;
  nameKo: string;
  nameEn: string;
  descKo: string;
  descEn: string;
  color: string;
  stat: QuestStatKey;
  value: number;
  isPercent?: boolean;
}

export const QUEST_RUNES: QuestRuneDef[] = [
  {
    id: 'ember',
    nameKo: '홍련의 불꽃 룬',
    nameEn: 'Ember Rune',
    descKo: '공격력 +12',
    descEn: 'Attack Power +12',
    color: '#ef4444',
    stat: 'attackPower',
    value: 12,
  },
  {
    id: 'frost',
    nameKo: '서리 맹세 룬',
    nameEn: 'Frost Oath Rune',
    descKo: '재사용 대기시간 -5%',
    descEn: 'Cooldown Reduction +5%',
    color: '#38bdf8',
    stat: 'cooldownReduction',
    value: 5,
    isPercent: true,
  },
  {
    id: 'star',
    nameKo: '성진 별빛 룬',
    nameEn: 'Starlight Rune',
    descKo: '치명타 확률 +5%',
    descEn: 'Crit Chance +5%',
    color: '#facc15',
    stat: 'critChance',
    value: 5,
    isPercent: true,
  },
  {
    id: 'gale',
    nameKo: '엘윈 질풍 룬',
    nameEn: 'Elwin Gale Rune',
    descKo: '치명타 피해 +25%',
    descEn: 'Crit Damage +25%',
    color: '#22c55e',
    stat: 'critDamage',
    value: 25,
    isPercent: true,
  },
  {
    id: 'blood',
    nameKo: '혈맹 룬',
    nameEn: 'Blood Pact Rune',
    descKo: '생명력 흡수 +2%',
    descEn: 'Life Steal +2%',
    color: '#c084fc',
    stat: 'lifesteal',
    value: 2,
    isPercent: true,
  },
  {
    id: 'aegis',
    nameKo: '백은 수호 룬',
    nameEn: 'Silver Aegis Rune',
    descKo: '방어력 +12',
    descEn: 'Armor +12',
    color: '#e2e8f0',
    stat: 'armor',
    value: 12,
  },
  {
    id: 'abyss',
    nameKo: '심연 파편 룬',
    nameEn: 'Abyss Shard Rune',
    descKo: '매직 발견 +20%',
    descEn: 'Magic Find +20%',
    color: '#f97316',
    stat: 'magicFind',
    value: 20,
    isPercent: true,
  },
];

export function getQuestRuneDef(id: QuestRuneId): QuestRuneDef {
  return QUEST_RUNES.find((r) => r.id === id) || QUEST_RUNES[0];
}

export interface QuestRunewordDef {
  id: string;
  runes: [QuestRuneId, QuestRuneId];
  nameKo: string;
  nameEn: string;
  descKo: string;
  descEn: string;
  bonuses: Partial<Record<QuestStatKey, number>>;
}

export const QUEST_RUNEWORDS: QuestRunewordDef[] = [
  {
    id: 'rw_star_flame',
    runes: ['ember', 'star'],
    nameKo: '성진화염',
    nameEn: 'Starflame Oath',
    descKo: '공격력 +22, 치명타 확률 +6%',
    descEn: 'Attack +22, Crit Chance +6%',
    bonuses: { attackPower: 22, critChance: 6 },
  },
  {
    id: 'rw_elwin_gale',
    runes: ['frost', 'gale'],
    nameKo: '엘윈질풍',
    nameEn: 'Elwin Tempest',
    descKo: '재사용 대기시간 -10%, 이동속도 +18',
    descEn: 'Cooldown -10%, Move Speed +18',
    bonuses: { cooldownReduction: 10, moveSpeed: 18 },
  },
  {
    id: 'rw_abyss_reap',
    runes: ['blood', 'abyss'],
    nameKo: '심연수확',
    nameEn: 'Abyss Harvest',
    descKo: '생명력 흡수 +3%, 골드 획득 +25%',
    descEn: 'Life Steal +3%, Gold Gain +25%',
    bonuses: { lifesteal: 3, goldGain: 25 },
  },
  {
    id: 'rw_silver_bastion',
    runes: ['aegis', 'frost'],
    nameKo: '백은성채',
    nameEn: 'Silver Bastion',
    descKo: '최대 HP +60, 방어력 +20',
    descEn: 'Max HP +60, Armor +20',
    bonuses: { maxHp: 60, armor: 20 },
  },
  {
    id: 'rw_crimson_vow',
    runes: ['ember', 'blood'],
    nameKo: '혈염 서약',
    nameEn: 'Crimson Vow',
    descKo: '공격력 +18, 생명력 흡수 +3%, 치명타 피해 +25%',
    descEn: 'Attack +18, Life Steal +3%, Crit Damage +25%',
    bonuses: { attackPower: 18, lifesteal: 3, critDamage: 25 },
  },
  {
    id: 'rw_astral_zephyr',
    runes: ['star', 'gale'],
    nameKo: '성진 질풍',
    nameEn: 'Astral Zephyr',
    descKo: '공격 속도 +0.25, 치명타 확률 +7%, 치명타 피해 +30%',
    descEn: 'Attack Speed +0.25, Crit +7%, Crit Damage +30%',
    bonuses: { attackSpeed: 0.25, critChance: 7, critDamage: 30 },
  },
  {
    id: 'rw_paladin_star',
    runes: ['aegis', 'star'],
    nameKo: '성광의 방패',
    nameEn: 'Astral Aegis',
    descKo: '방어력 +18, 최대 HP +55, 재사용 대기시간 -8%',
    descEn: 'Armor +18, Max HP +55, Cooldown -8%',
    bonuses: { armor: 18, maxHp: 55, cooldownReduction: 8 },
  },
  {
    id: 'rw_infernal_abyss',
    runes: ['ember', 'abyss'],
    nameKo: '심연의 불꽃',
    nameEn: 'Abyssal Flame',
    descKo: '공격력 +26, 치명타 확률 +5%, 매직 발견 +25%',
    descEn: 'Attack +26, Crit +5%, Magic Find +25%',
    bonuses: { attackPower: 26, critChance: 5, magicFind: 25 },
  },
  // AAA-039: 4 New Archetype Runewords (12 Total Recipes)
  {
    id: 'rw_frost_blood',
    runes: ['frost', 'blood'],
    nameKo: '빙혈 서약',
    nameEn: 'Frostblood Pact',
    descKo: '재사용 대기시간 -8%, 생명력 흡수 +3%, 최대 HP +45',
    descEn: 'Cooldown -8%, Life Steal +3%, Max HP +45',
    bonuses: { cooldownReduction: 8, lifesteal: 3, maxHp: 45 },
  },
  {
    id: 'rw_sunfire_aegis',
    runes: ['aegis', 'ember'],
    nameKo: '태양성채',
    nameEn: 'Sunfire Bastion',
    descKo: '공격력 +20, 방어력 +22, 최대 HP +50',
    descEn: 'Attack +20, Armor +22, Max HP +50',
    bonuses: { attackPower: 20, armor: 22, maxHp: 50 },
  },
  {
    id: 'rw_phantom_gale',
    runes: ['gale', 'abyss'],
    nameKo: '심연의 돌풍',
    nameEn: 'Phantom Tempest',
    descKo: '치명타 피해 +35%, 이동속도 +18, 매직 발견 +25%, 골드 +20%',
    descEn: 'Crit Damage +35%, Move +18, Magic Find +25%, Gold +20%',
    bonuses: { critDamage: 35, moveSpeed: 18, magicFind: 25, goldGain: 20 },
  },
  {
    id: 'rw_celestial_frost',
    runes: ['frost', 'star'],
    nameKo: '성좌의 서리',
    nameEn: 'Celestial Frost',
    descKo: '재사용 대기시간 -10%, 치명타 확률 +7%, MP 재생 +3',
    descEn: 'Cooldown -10%, Crit +7%, MP Regen +3',
    bonuses: { cooldownReduction: 10, critChance: 7, mpRegen: 3 },
  },
];

// AAA-039: Multi-Runeword Resonance Mastery (2 / 4 / 6 Active Runewords across Equipped Gear)
export interface RunewordResonanceTier {
  minActive: number;
  nameKo: string;
  nameEn: string;
  atkMult: number;
  hpMult: number;
  cdrBonus: number;
  magicFindBonus: number;
}

export interface RunewordResonanceSummary {
  activeCount: number;
  activeTier: RunewordResonanceTier | null;
  nextTier: RunewordResonanceTier | null;
}

export const RUNEWORD_RESONANCE_TIERS: RunewordResonanceTier[] = [
  {
    minActive: 2,
    nameKo: '룬 각인 공명',
    nameEn: 'Runic Resonance',
    atkMult: 1.08,
    hpMult: 1.06,
    cdrBonus: 3,
    magicFindBonus: 10,
  },
  {
    minActive: 4,
    nameKo: '고대 룬 대장인',
    nameEn: 'Runemaster Accord',
    atkMult: 1.16,
    hpMult: 1.12,
    cdrBonus: 6,
    magicFindBonus: 20,
  },
  {
    minActive: 6,
    nameKo: '성진 룬워드 군주',
    nameEn: 'Sovereign of Runes',
    atkMult: 1.25,
    hpMult: 1.2,
    cdrBonus: 10,
    magicFindBonus: 35,
  },
];

export function getRunewordResonanceSummary(activeCount: number): RunewordResonanceSummary {
  const count = Math.max(0, Math.floor(activeCount || 0));
  let activeTier: RunewordResonanceTier | null = null;
  let nextTier: RunewordResonanceTier | null = null;
  for (const tier of RUNEWORD_RESONANCE_TIERS) {
    if (count >= tier.minActive) {
      activeTier = tier;
    } else if (!nextTier) {
      nextTier = tier;
    }
  }
  return { activeCount: count, activeTier, nextTier };
}

export function getItemActiveRunewords(item: Pick<QuestEquipItem, 'socketedRunes'> | null | undefined): QuestRunewordDef[] {
  const runes = item?.socketedRunes;
  if (!runes || runes.length < 2) return [];
  return QUEST_RUNEWORDS.filter((rw) => runes.includes(rw.runes[0]) && runes.includes(rw.runes[1]));
}

export function getCompletableRunewords(
  item: Pick<QuestEquipItem, 'sockets' | 'socketedRunes'> | null | undefined,
): Array<{ runeword: QuestRunewordDef; missingRune: QuestRuneId }> {
  if (!item) return [];
  const runes = item.socketedRunes ?? [];
  const openSockets = Math.max(0, (item.sockets || 0) - runes.length);
  if (runes.length === 0 || openSockets <= 0) return [];
  const out: Array<{ runeword: QuestRunewordDef; missingRune: QuestRuneId }> = [];
  for (const rw of QUEST_RUNEWORDS) {
    const hasFirst = runes.includes(rw.runes[0]);
    const hasSecond = runes.includes(rw.runes[1]);
    if (hasFirst && !hasSecond) out.push({ runeword: rw, missingRune: rw.runes[1] });
    else if (!hasFirst && hasSecond) out.push({ runeword: rw, missingRune: rw.runes[0] });
  }
  return out;
}

// =============================================================================
// SNSHero Equipment Generator, Sorting & Bulk Dismantle
// =============================================================================

export const EQUIP_SLOTS: EquipSlot[] = [
  'weapon',
  'offhand',
  'helmet',
  'armor',
  'gloves',
  'boots',
  'ring',
  'amulet',
];

export const EQUIP_SLOT_LABELS: Record<EquipSlot, { ko: string; en: string }> = {
  weapon: { ko: '무기', en: 'Weapon' },
  offhand: { ko: '보조무기', en: 'Off-Hand' },
  helmet: { ko: '투구', en: 'Helmet' },
  armor: { ko: '갑옷', en: 'Armor' },
  gloves: { ko: '장갑', en: 'Gloves' },
  boots: { ko: '장화', en: 'Boots' },
  ring: { ko: '반지', en: 'Ring' },
  amulet: { ko: '목걸이', en: 'Amulet' },
};

export const RARITY_ORDER: Record<ItemRarity, number> = {
  common: 1,
  magic: 2,
  rare: 3,
  legendary: 4,
  mythic: 5,
};

export interface MythicEffectDef {
  id: MythicEffectId;
  badgeKo: string;
  badgeEn: string;
  titleKo: string;
  titleEn: string;
  descKo: string;
  descEn: string;
  accent: string;
}

export const MYTHIC_EFFECT_DEFS: Record<MythicEffectId, MythicEffectDef> = {
  death_prevent: {
    id: 'death_prevent',
    badgeKo: '신화 · 불멸',
    badgeEn: 'MYTHIC · IMMORTAL',
    titleKo: '불멸의 수호 (사망 방지)',
    titleEn: 'Immortal Aegis (Death Prevent)',
    descKo: '치명타로 사망 시 1회 사망 방지 · HP 60% 즉시 부활 + 2.5초 무적 (쿨 45초)',
    descEn: 'Prevents lethal death once, reviving with 60% HP + 2.5s invulnerability (45s CD)',
    accent: 'text-rose-200',
  },
  evasion_50: {
    id: 'evasion_50',
    badgeKo: '신화 · 50% 회피',
    badgeEn: 'MYTHIC · 50% EVADE',
    titleKo: '환영의 장막 (50% 완전 회피)',
    titleEn: 'Phantom Veil (50% Full Evasion)',
    descKo: '모든 적 공격과 보스 탄막을 50% 확률로 완전 회피(데미지 0)',
    descEn: '50% chance to completely evade any enemy attack or boss projectile',
    accent: 'text-fuchsia-200',
  },
  stealth_5s: {
    id: 'stealth_5s',
    badgeKo: '신화 · 5초 은신',
    badgeEn: 'MYTHIC · 5s STEALTH',
    titleKo: '심연의 그림자 (5초 은신)',
    titleEn: 'Abyssal Shadow (5s Stealth)',
    descKo: '피격 시 5초간 은신 발동 · 적 공격 회피 + 이동속도 +35% + 반격 피해 +50% (쿨 20초)',
    descEn: 'Triggers 5s Stealth on hit: untargetable +35% Move Speed & +50% ambush damage (20s CD)',
    accent: 'text-violet-200',
  },
  enigma_dash_1s: {
    id: 'enigma_dash_1s',
    badgeKo: '초전설 · 수수께끼',
    badgeEn: 'MYTHIC · ENIGMA',
    titleKo: '수수께끼의 순간이동 (대시 쿨 1초)',
    titleEn: 'Enigma Blink (1s Dash Cooldown)',
    descKo: '디아2 수수께끼 오마주! 모든 필드·타워 대시(Space/Shift) 쿨다운을 1.0초로 단축합니다.',
    descEn: 'Enigma Homage! Reduces Dash (Space/Shift) cooldown to 1.0s in Field & Tower combat.',
    accent: 'text-amber-200',
  },
};

export const MYTHIC_EFFECT_LIST: MythicEffectId[] = ['death_prevent', 'evasion_50', 'stealth_5s', 'enigma_dash_1s'];

export function createEnigmaMythicArmor(level: number): QuestEquipItem {
  const lv = Math.max(1, Math.min(99, Math.round(level)));
  const armorTpl = EQUIP_BASE_TEMPLATES.find((t) => t.slot === 'armor') || EQUIP_BASE_TEMPLATES[0];
  return {
    uid: `enigma_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    baseId: armorTpl.baseId,
    slot: 'armor',
    rarity: 'mythic',
    level: lv,
    enhanceLevel: 0,
    nameKo: '수수께끼의 성진 갑옷',
    nameEn: 'Enigma of Starlight',
    iconUrl: armorTpl.iconUrl,
    baseStat: {
      stat: 'armor',
      value: Math.round(armorTpl.baseVal * (1 + (lv - 1) * 0.14) * 2.4),
      isPercent: false,
    },
    affixes: [
      { stat: 'moveSpeed', value: 25, isPercent: true },
      { stat: 'cooldownReduction', value: 18, isPercent: true },
      { stat: 'magicFind', value: 45, isPercent: true },
      { stat: 'maxHp', value: Math.round(90 + lv * 18), isPercent: false },
    ],
    sockets: 3,
    socketedRunes: [],
    sellValue: Math.round(650 + lv * 45),
    mythicEffect: 'enigma_dash_1s',
  };
}

export function getEquippedMythicEffects(save: Pick<QuestSaveData, 'equipped'> | null | undefined): Set<MythicEffectId> {
  const effects = new Set<MythicEffectId>();
  if (!save?.equipped) return effects;
  for (const item of Object.values(save.equipped)) {
    if (item && item.rarity === 'mythic' && item.mythicEffect) {
      effects.add(item.mythicEffect);
    }
  }
  return effects;
}

export const RARITY_COLORS: Record<
  ItemRarity,
  { border: string; text: string; bg: string; hex: string; glow: string; ko: string; en: string }
> = {
  common: {
    border: 'border-stone-500/70',
    text: 'text-stone-200',
    bg: 'bg-gradient-to-b from-stone-800/85 to-stone-950/90',
    hex: '#a8a29e',
    glow: 'shadow-none',
    ko: '일반',
    en: 'Common',
  },
  magic: {
    border: 'border-sky-400/85',
    text: 'text-sky-300',
    bg: 'bg-gradient-to-b from-sky-900/75 to-slate-950/95',
    hex: '#38bdf8',
    glow: 'shadow-[0_0_12px_rgba(56,189,248,0.28)]',
    ko: '마법',
    en: 'Magic',
  },
  rare: {
    border: 'border-amber-400/90',
    text: 'text-amber-200',
    bg: 'bg-gradient-to-b from-amber-900/75 to-stone-950/95',
    hex: '#fbbf24',
    glow: 'shadow-[0_0_14px_rgba(251,191,36,0.34)]',
    ko: '희귀',
    en: 'Rare',
  },
  legendary: {
    border: 'border-orange-400',
    text: 'text-orange-200',
    bg: 'bg-gradient-to-b from-orange-900/80 via-amber-950/85 to-stone-950/95',
    hex: '#fb923c',
    glow: 'shadow-[0_0_20px_rgba(251,146,60,0.48)]',
    ko: '전설',
    en: 'Legendary',
  },
  mythic: {
    border: 'border-rose-400',
    text: 'text-rose-200',
    bg: 'bg-gradient-to-b from-rose-950/90 via-fuchsia-950/85 to-[#160712]',
    hex: '#f43f5e',
    glow: 'shadow-[0_0_26px_rgba(244,63,94,0.62)]',
    ko: '신화',
    en: 'Mythic',
  },
};

export interface EquipBaseTemplate {
  baseId: string;
  slot: EquipSlot;
  nameKo: string;
  nameEn: string;
  iconUrl: string;
  baseStat: QuestStatKey;
  baseVal: number;
}

export const EQUIP_BASE_TEMPLATES: EquipBaseTemplate[] = [
  { baseId: 'elwin_blade', slot: 'weapon', nameKo: '엘윈 장검', nameEn: 'Elwin Longsword', iconUrl: '/quest-assets/items/elwin_blade.webp', baseStat: 'attackPower', baseVal: 14 },
  { baseId: 'star_greatsword', slot: 'weapon', nameKo: '성진 대검', nameEn: 'Starlight Greatsword', iconUrl: '/quest-assets/items/star_greatsword.webp', baseStat: 'attackPower', baseVal: 20 },
  { baseId: 'crimson_fang', slot: 'weapon', nameKo: '홍련의 마검', nameEn: 'Crimson Fang', iconUrl: '/quest-assets/items/crimson_fang.webp', baseStat: 'attackPower', baseVal: 24 },
  { baseId: 'golden_oath', slot: 'weapon', nameKo: '황금 서약검', nameEn: 'Golden Oathblade', iconUrl: '/quest-assets/items/golden_oath.webp', baseStat: 'attackPower', baseVal: 28 },
  { baseId: 'grimli_axe', slot: 'weapon', nameKo: '드워프 전투도끼', nameEn: 'Dwarven Battleaxe', iconUrl: '/quest-assets/items/grimli_axe.webp', baseStat: 'attackPower', baseVal: 22 },
  { baseId: 'silver_dagger', slot: 'offhand', nameKo: '은빛 단검', nameEn: 'Silver Dagger', iconUrl: '/quest-assets/items/silver_dagger.webp', baseStat: 'critChance', baseVal: 5 },
  { baseId: 'arcane_tome', slot: 'offhand', nameKo: '비전 룬서', nameEn: 'Arcane Tome', iconUrl: '/quest-assets/items/arcane_tome.webp', baseStat: 'maxMp', baseVal: 24 },
  { baseId: 'silver_buckler', slot: 'offhand', nameKo: '백은 방패', nameEn: 'Silver Buckler', iconUrl: '/quest-assets/items/silver_buckler.webp', baseStat: 'armor', baseVal: 12 },
  { baseId: 'scout_hood', slot: 'helmet', nameKo: '정찰자 두건', nameEn: 'Scout Hood', iconUrl: '/quest-assets/items/scout_hood.webp', baseStat: 'maxHp', baseVal: 26 },
  { baseId: 'paladin_helm', slot: 'helmet', nameKo: '백은 기사 투구', nameEn: 'Paladin Helm', iconUrl: '/quest-assets/items/paladin_helm.webp', baseStat: 'armor', baseVal: 14 },
  { baseId: 'leather_brigandine', slot: 'armor', nameKo: '엘윈 가죽 갑옷', nameEn: 'Elwin Brigandine', iconUrl: '/quest-assets/items/leather_brigandine.webp', baseStat: 'armor', baseVal: 12 },
  { baseId: 'mail_hauberk', slot: 'armor', nameKo: '사슬 갑옷', nameEn: 'Mail Hauberk', iconUrl: '/quest-assets/items/mail_hauberk.webp', baseStat: 'armor', baseVal: 18 },
  { baseId: 'plate_cuirass', slot: 'armor', nameKo: '성기사 판금갑옷', nameEn: 'Paladin Plate', iconUrl: '/quest-assets/items/plate_cuirass.webp', baseStat: 'maxHp', baseVal: 55 },
  { baseId: 'crimson_mail', slot: 'armor', nameKo: '홍련의 갑주', nameEn: 'Crimson Armor', iconUrl: '/quest-assets/items/crimson_mail.webp', baseStat: 'maxHp', baseVal: 70 },
  { baseId: 'royal_golden', slot: 'armor', nameKo: '태양왕 황금갑옷', nameEn: 'Golden Valor Plate', iconUrl: '/quest-assets/items/royal_golden.webp', baseStat: 'armor', baseVal: 32 },
  { baseId: 'wind_gloves', slot: 'gloves', nameKo: '질풍 장갑', nameEn: 'Gale Gauntlets', iconUrl: '/quest-assets/items/wind_gloves.webp', baseStat: 'attackSpeed', baseVal: 0.1 },
  { baseId: 'forge_gauntlets', slot: 'gloves', nameKo: '강철 건틀릿', nameEn: 'Forge Gauntlets', iconUrl: '/quest-assets/items/forge_gauntlets.webp', baseStat: 'critDamage', baseVal: 20 },
  { baseId: 'stride_boots', slot: 'boots', nameKo: '순풍의 장화', nameEn: 'Windstrider Boots', iconUrl: '/quest-assets/items/stride_boots.webp', baseStat: 'moveSpeed', baseVal: 18 },
  { baseId: 'oath_ring', slot: 'ring', nameKo: '맹세의 반지', nameEn: 'Oath Signet', iconUrl: '/quest-assets/items/oath_ring.webp', baseStat: 'critChance', baseVal: 6 },
  { baseId: 'star_amulet', slot: 'amulet', nameKo: '성진의 목걸이', nameEn: 'Starlight Amulet', iconUrl: '/quest-assets/items/star_amulet.webp', baseStat: 'cooldownReduction', baseVal: 6 },
];

export function getEquipIconUrlByBaseId(baseId: string): string {
  const found = EQUIP_BASE_TEMPLATES.find((t) => t.baseId === baseId);
  return found ? found.iconUrl : '/quest-assets/items/elwin_blade.webp';
}

/**
 * Merges currently owned equipment, runes, and relics into the permanent
 * Diablo 2-style Chronicle discovery set (`equip:<baseId>`, `rune:<id>`, `relic:<code>`).
 */
export function collectDiscoveredItemIds(
  save: Pick<QuestSaveData, 'discoveredItemIds' | 'equipped' | 'inventory' | 'runes' | 'collectedRelics'>,
): string[] {
  const set = new Set<string>(Array.isArray(save.discoveredItemIds) ? save.discoveredItemIds : []);
  if (save.equipped && typeof save.equipped === 'object') {
    for (const eq of Object.values(save.equipped)) {
      if (eq && typeof eq === 'object' && eq.baseId) {
        set.add(`equip:${eq.baseId}`);
      }
    }
  }
  if (Array.isArray(save.inventory)) {
    for (const eq of save.inventory) {
      if (eq && typeof eq === 'object' && eq.baseId) {
        set.add(`equip:${eq.baseId}`);
      }
    }
  }
  if (save.runes && typeof save.runes === 'object') {
    for (const [runeId, count] of Object.entries(save.runes)) {
      if (typeof count === 'number' && count > 0) {
        set.add(`rune:${runeId}`);
      }
    }
  }
  if (Array.isArray(save.collectedRelics)) {
    for (const code of save.collectedRelics) {
      if (code) set.add(`relic:${code}`);
    }
  }
  return Array.from(set);
}

// =============================================================================
// SNSHero Lore Equipment Sets (2-Piece & 3-Piece Bonuses)
// =============================================================================

export interface QuestEquipSetTier {
  pieces: 2 | 3 | 4;
  summaryKo: string;
  summaryEn: string;
  bonuses: Partial<Record<QuestStatKey, number>>;
  multipliers?: Partial<Record<'attackPower' | 'maxHp', number>>;
}

export interface QuestEquipSetDef {
  id: string;
  nameKo: string;
  nameEn: string;
  baseIds: string[];
  tiers: QuestEquipSetTier[];
}

export interface ActiveEquipSetState {
  set: QuestEquipSetDef;
  equippedCount: number;
  activeTiers: QuestEquipSetTier[];
}

export const QUEST_EQUIP_SETS: QuestEquipSetDef[] = [
  {
    id: 'set_starlight_vanguard',
    nameKo: '성진 수호단',
    nameEn: 'Starlight Vanguard',
    baseIds: ['elwin_blade', 'star_greatsword', 'leather_brigandine', 'oath_ring', 'star_amulet'],
    tiers: [
      {
        pieces: 2,
        summaryKo: '공격력 +10% · 쿨감 +6%',
        summaryEn: 'ATK +10% · CDR +6%',
        bonuses: { cooldownReduction: 6 },
        multipliers: { attackPower: 1.1 },
      },
      {
        pieces: 3,
        summaryKo: '치명타 +10% · 흡혈 +3% · 최대 HP +90',
        summaryEn: 'CRIT +10% · Lifesteal +3% · Max HP +90',
        bonuses: { critChance: 10, lifesteal: 3, maxHp: 90 },
      },
      {
        pieces: 4,
        summaryKo: '공격력 +18% · 쿨감 +10% · 치명피해 +40%',
        summaryEn: 'ATK +18% · CDR +10% · CRIT DMG +40%',
        bonuses: { cooldownReduction: 10, critDamage: 40 },
        multipliers: { attackPower: 1.18 },
      },
    ],
  },
  {
    id: 'set_silver_paladin',
    nameKo: '백은 성기사단',
    nameEn: 'Silver Paladin Order',
    baseIds: ['golden_oath', 'silver_buckler', 'paladin_helm', 'plate_cuirass', 'royal_golden'],
    tiers: [
      {
        pieces: 2,
        summaryKo: '방어력 +18 · 최대 HP +14%',
        summaryEn: 'DEF +18 · Max HP +14%',
        bonuses: { armor: 18 },
        multipliers: { maxHp: 1.14 },
      },
      {
        pieces: 3,
        summaryKo: '공격력 +12% · 방어력 +24 · HP 재생 +3.5',
        summaryEn: 'ATK +12% · DEF +24 · HP/s +3.5',
        bonuses: { armor: 24, hpRegen: 3.5 },
        multipliers: { attackPower: 1.12 },
      },
      {
        pieces: 4,
        summaryKo: '최대 HP +22% · 방어력 +40 · 흡혈 +4%',
        summaryEn: 'Max HP +22% · DEF +40 · Lifesteal +4%',
        bonuses: { armor: 40, lifesteal: 4 },
        multipliers: { maxHp: 1.22 },
      },
    ],
  },
  {
    id: 'set_crimson_abyss',
    nameKo: '홍련의 심연',
    nameEn: 'Crimson Abyss',
    baseIds: ['crimson_fang', 'arcane_tome', 'crimson_mail', 'forge_gauntlets'],
    tiers: [
      {
        pieces: 2,
        summaryKo: '치명피해 +35% · 최대 MP +35',
        summaryEn: 'CRIT DMG +35% · Max MP +35',
        bonuses: { critDamage: 35, maxMp: 35 },
      },
      {
        pieces: 3,
        summaryKo: '공격력 +16% · 치명타 +8% · MP 재생 +3',
        summaryEn: 'ATK +16% · CRIT +8% · MP/s +3',
        bonuses: { critChance: 8, mpRegen: 3 },
        multipliers: { attackPower: 1.16 },
      },
      {
        pieces: 4,
        summaryKo: '공격력 +22% · 치명타 +12% · 치명피해 +55%',
        summaryEn: 'ATK +22% · CRIT +12% · CRIT DMG +55%',
        bonuses: { critChance: 12, critDamage: 55 },
        multipliers: { attackPower: 1.22 },
      },
    ],
  },
  {
    id: 'set_elwin_gale',
    nameKo: '엘윈 질풍단',
    nameEn: 'Elwin Gale Striders',
    baseIds: ['grimli_axe', 'silver_dagger', 'scout_hood', 'mail_hauberk', 'wind_gloves', 'stride_boots'],
    tiers: [
      {
        pieces: 2,
        summaryKo: '공속 +0.20 · 이동속도 +16',
        summaryEn: 'ATK SPD +0.20 · Move +16',
        bonuses: { attackSpeed: 0.2, moveSpeed: 16 },
      },
      {
        pieces: 3,
        summaryKo: '치명타 +8% · 골드 +20% · 매직 발견 +20%',
        summaryEn: 'CRIT +8% · Gold +20% · MF +20%',
        bonuses: { critChance: 8, goldGain: 20, magicFind: 20 },
      },
      {
        pieces: 4,
        summaryKo: '공속 +0.35 · 이동속도 +22 · 골드 +30% · 매직 발견 +30%',
        summaryEn: 'ATK SPD +0.35 · Move +22 · Gold +30% · MF +30%',
        bonuses: { attackSpeed: 0.35, moveSpeed: 22, goldGain: 30, magicFind: 30 },
      },
    ],
  },
];

export function getItemEquipSet(baseId: string | undefined): QuestEquipSetDef | null {
  if (!baseId) return null;
  return QUEST_EQUIP_SETS.find((s) => s.baseIds.includes(baseId)) || null;
}

export function getActiveEquipSets(
  equipped: Partial<Record<EquipSlot, QuestEquipItem>> | undefined,
): ActiveEquipSetState[] {
  if (!equipped) return [];
  const out: ActiveEquipSetState[] = [];
  for (const setDef of QUEST_EQUIP_SETS) {
    const matchedSlots = new Set<EquipSlot>();
    for (const slot of EQUIP_SLOTS) {
      const eq = equipped[slot];
      if (eq && setDef.baseIds.includes(eq.baseId)) {
        matchedSlots.add(slot);
      }
    }
    const equippedCount = matchedSlots.size;
    if (equippedCount > 0) {
      const activeTiers = setDef.tiers.filter((t) => equippedCount >= t.pieces);
      out.push({ set: setDef, equippedCount, activeTiers });
    }
  }
  return out.sort((a, b) => b.activeTiers.length - a.activeTiers.length || b.equippedCount - a.equippedCount);
}

// =============================================================================
// Chronicle Discovery Permanent Account Milestones (Zero Save Migration)
// =============================================================================

export interface ChronicleDiscoveryMilestone {
  tier: number;
  threshold: number;
  nameKo: string;
  nameEn: string;
  summaryKo: string;
  summaryEn: string;
  bonuses: Partial<Record<QuestStatKey, number>>;
}

export interface DiscoveryMilestoneSummary {
  discoveredCount: number;
  unlockedMilestones: ChronicleDiscoveryMilestone[];
  nextMilestone: ChronicleDiscoveryMilestone | null;
}

export const CHRONICLE_DISCOVERY_MILESTONES: ChronicleDiscoveryMilestone[] = [
  {
    tier: 1,
    threshold: 5,
    nameKo: '연대기 입문',
    nameEn: 'Chronicle Initiate',
    summaryKo: '골드 +10% · 매직 발견 +10%',
    summaryEn: 'Gold +10% · MF +10%',
    bonuses: { goldGain: 10, magicFind: 10 },
  },
  {
    tier: 2,
    threshold: 12,
    nameKo: '유물 사냥꾼',
    nameEn: 'Relic Hunter',
    summaryKo: '공격력 +12 · 최대 HP +45',
    summaryEn: 'ATK +12 · Max HP +45',
    bonuses: { attackPower: 12, maxHp: 45 },
  },
  {
    tier: 3,
    threshold: 20,
    nameKo: '엘윈의 기록관',
    nameEn: 'Elwin Archivist',
    summaryKo: '치명타 +5% · 매직 발견 +15% · 경험치 +10%',
    summaryEn: 'CRIT +5% · MF +15% · EXP +10%',
    bonuses: { critChance: 5, magicFind: 15, expGain: 10 },
  },
  {
    tier: 4,
    threshold: 28,
    nameKo: '성진의 대서사',
    nameEn: 'Starlight Grandmaster',
    summaryKo: '공격력 +24 · 치명피해 +25% · 쿨감 +5%',
    summaryEn: 'ATK +24 · CRIT DMG +25% · CDR +5%',
    bonuses: { attackPower: 24, critDamage: 25, cooldownReduction: 5 },
  },
];

export function getDiscoveryMilestoneSummary(
  save: Pick<QuestSaveData, 'discoveredItemIds' | 'equipped' | 'inventory' | 'runes' | 'collectedRelics'>,
): DiscoveryMilestoneSummary {
  const discoveredCount = collectDiscoveredItemIds(save).length;
  const unlockedMilestones = CHRONICLE_DISCOVERY_MILESTONES.filter((m) => discoveredCount >= m.threshold);
  const nextMilestone = CHRONICLE_DISCOVERY_MILESTONES.find((m) => discoveredCount < m.threshold) || null;
  return { discoveredCount, unlockedMilestones, nextMilestone };
}

const EXTRA_AFFIX_POOL: Array<{ stat: QuestStatKey; base: number; isPercent?: boolean }> = [
  { stat: 'maxHp', base: 24 },
  { stat: 'maxMp', base: 14 },
  { stat: 'attackPower', base: 6 },
  { stat: 'armor', base: 6 },
  { stat: 'critChance', base: 3, isPercent: true },
  { stat: 'critDamage', base: 14, isPercent: true },
  { stat: 'moveSpeed', base: 8 },
  { stat: 'goldGain', base: 12, isPercent: true },
  { stat: 'expGain', base: 10, isPercent: true },
  { stat: 'lifesteal', base: 1.2, isPercent: true },
];

const PREFIXES_KO = ['수습', '엘윈의', '성진의', '백은의', '찬란한', '심연의'];
const PREFIXES_EN = ['Sturdy', 'Elwin', 'Starlit', 'Silver', 'Radiant', 'Abyssal'];

const MYTHIC_PREFIXES_KO = ['태초의 신화', '절대자의', '불멸 성진'];
const MYTHIC_PREFIXES_EN = ['Primordial Mythic', 'Sovereign', 'Immortal Star'];

export interface EnhanceResonanceTier {
  tier: number;
  threshold: number;
  nameKo: string;
  nameEn: string;
  bonuses: Partial<Record<QuestStatKey, number>>;
  attackPowerMult: number;
}

export const ENHANCE_RESONANCE_TIERS: EnhanceResonanceTier[] = [
  {
    tier: 1,
    threshold: 10,
    nameKo: '초급 단조 공명',
    nameEn: 'Tempered Resonance',
    bonuses: { armor: 8, maxHp: 50 },
    attackPowerMult: 1.06,
  },
  {
    tier: 2,
    threshold: 25,
    nameKo: '숙련 단조 공명',
    nameEn: 'Masterwork Resonance',
    bonuses: { armor: 18, critChance: 0.05, maxHp: 120 },
    attackPowerMult: 1.12,
  },
  {
    tier: 3,
    threshold: 45,
    nameKo: '대장장이 각성',
    nameEn: 'Forge Awakening',
    bonuses: { armor: 32, critChance: 0.09, critDamage: 0.25, maxHp: 220 },
    attackPowerMult: 1.2,
  },
  {
    tier: 4,
    threshold: 70,
    nameKo: '성진 신화 단조',
    nameEn: 'Starlight Mythic Forge',
    bonuses: { armor: 48, critChance: 0.14, critDamage: 0.45, lifesteal: 0.03, cooldownReduction: 0.06, maxHp: 360 },
    attackPowerMult: 1.3,
  },
];

export interface EnhanceResonanceSummary {
  totalEnhance: number;
  activeTier: EnhanceResonanceTier | null;
  nextTier: EnhanceResonanceTier | null;
}

export function getEnhanceResonanceSummary(
  equipped: Partial<Record<EquipSlot, QuestEquipItem>> | null | undefined,
): EnhanceResonanceSummary {
  let totalEnhance = 0;
  if (equipped) {
    for (const item of Object.values(equipped)) {
      if (item && item.enhanceLevel > 0) {
        totalEnhance += Math.floor(item.enhanceLevel);
      }
    }
  }
  let activeTier: EnhanceResonanceTier | null = null;
  let nextTier: EnhanceResonanceTier | null = null;
  for (const t of ENHANCE_RESONANCE_TIERS) {
    if (totalEnhance >= t.threshold) {
      activeTier = t;
    } else if (!nextTier) {
      nextTier = t;
    }
  }
  return { totalEnhance, activeTier, nextTier };
}

const LOOT_PITY_STORAGE_KEY = 'snshero_quest_loot_pity_v1';

interface LootPityState {
  sinceLegendary: number;
  sinceMythic: number;
}

let cachedLootPity: LootPityState | null = null;

function loadLootPity(): LootPityState {
  if (cachedLootPity) return cachedLootPity;
  try {
    if (typeof window !== 'undefined') {
      const raw = window.localStorage.getItem(LOOT_PITY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LootPityState>;
        cachedLootPity = {
          sinceLegendary: Math.max(0, Math.floor(Number(parsed.sinceLegendary) || 0)),
          sinceMythic: Math.max(0, Math.floor(Number(parsed.sinceMythic) || 0)),
        };
        return cachedLootPity;
      }
    }
  } catch {
    // ignore storage errors
  }
  cachedLootPity = { sinceLegendary: 0, sinceMythic: 0 };
  return cachedLootPity;
}

function saveLootPity(state: LootPityState): void {
  cachedLootPity = state;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LOOT_PITY_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore storage errors
  }
}

export function rollEquipmentDrop(
  level: number,
  isBoss = false,
  magicFindPct = 0,
  forcedSlot?: EquipSlot,
  forcedRarity?: ItemRarity,
): QuestEquipItem {
  const lv = Math.max(1, Math.min(240, Math.round(level)));
  const mfMult = 1 + Math.max(0, magicFindPct) / 140;
  const roll = Math.random();
  let rarity: ItemRarity = forcedRarity || 'common';
  if (!forcedRarity) {
    const pity = loadLootPity();
    const step = isBoss ? 3 : 1;
    const nextSinceLeg = pity.sinceLegendary + step;
    const nextSinceMyth = pity.sinceMythic + step;
    const mythSoftBonus = nextSinceMyth > 85 ? (nextSinceMyth - 85) * 0.015 : 0;
    const legSoftBonus = nextSinceLeg > 16 ? (nextSinceLeg - 16) * 0.06 : 0;

    if (nextSinceMyth >= 130) {
      rarity = 'mythic';
    } else if (nextSinceLeg >= 26) {
      rarity = 'legendary';
    } else if (isBoss) {
      if (roll < Math.min(0.25, 0.003 * mfMult + mythSoftBonus)) rarity = 'mythic';
      else if (roll < Math.min(0.65, 0.05 * mfMult + legSoftBonus)) rarity = 'legendary';
      else if (roll < Math.min(0.55, 0.34 * mfMult)) rarity = 'rare';
      else if (roll < 0.86) rarity = 'magic';
      else rarity = 'common';
    } else {
      if (roll < Math.min(0.18, 0.0004 * mfMult + mythSoftBonus)) rarity = 'mythic';
      else if (roll < Math.min(0.55, 0.008 * mfMult + legSoftBonus)) rarity = 'legendary';
      else if (roll < Math.min(0.18, 0.08 * mfMult)) rarity = 'rare';
      else if (roll < Math.min(0.52, 0.36 * mfMult)) rarity = 'magic';
    }

    saveLootPity({
      sinceLegendary: rarity === 'legendary' || rarity === 'mythic' ? 0 : nextSinceLeg,
      sinceMythic: rarity === 'mythic' ? 0 : nextSinceMyth,
    });
  }

  const candidates = forcedSlot
    ? EQUIP_BASE_TEMPLATES.filter((t) => t.slot === forcedSlot)
    : EQUIP_BASE_TEMPLATES;
  const tpl = candidates[Math.floor(Math.random() * candidates.length)] || EQUIP_BASE_TEMPLATES[0];

  const rarityMult =
    rarity === 'mythic'
      ? 2.75
      : rarity === 'legendary'
        ? 1.85
        : rarity === 'rare'
          ? 1.4
          : rarity === 'magic'
            ? 1.18
            : 1.0;
  const levelScale = 1 + (lv - 1) * 0.14;
  const rawBase = tpl.baseVal * rarityMult * levelScale;
  const baseValue =
    tpl.baseStat === 'attackSpeed'
      ? Number((tpl.baseVal * rarityMult).toFixed(2))
      : Math.max(1, Math.round(rawBase));

  const affixCount =
    rarity === 'mythic' ? 4 : rarity === 'legendary' ? 3 : rarity === 'rare' ? 2 : rarity === 'magic' ? 1 : 0;
  const affixes: QuestItemAffix[] = [];
  const usedStats = new Set<QuestStatKey>([tpl.baseStat]);
  for (let i = 0; i < affixCount; i++) {
    const avail = EXTRA_AFFIX_POOL.filter((a) => !usedStats.has(a.stat));
    if (avail.length === 0) break;
    const pick = avail[Math.floor(Math.random() * avail.length)];
    usedStats.add(pick.stat);
    const val =
      pick.stat === 'lifesteal'
        ? Number((pick.base * rarityMult).toFixed(1))
        : Math.max(1, Math.round(pick.base * rarityMult * (1 + (lv - 1) * 0.08)));
    affixes.push({ stat: pick.stat, value: val, isPercent: pick.isPercent });
  }

  const sockets = rarity === 'mythic' ? 3 : rarity === 'legendary' ? 2 : rarity === 'rare' ? 1 : 0;
  const mythicEffect: MythicEffectId | undefined =
    rarity === 'mythic'
      ? MYTHIC_EFFECT_LIST[Math.floor(Math.random() * MYTHIC_EFFECT_LIST.length)]
      : undefined;

  let nameKo: string;
  let nameEn: string;
  if (rarity === 'mythic') {
    const mIdx = Math.floor(Math.random() * MYTHIC_PREFIXES_KO.length);
    nameKo = `${MYTHIC_PREFIXES_KO[mIdx]} ${tpl.nameKo}`;
    nameEn = `${MYTHIC_PREFIXES_EN[mIdx]} ${tpl.nameEn}`;
  } else {
    const prefixIdx =
      rarity === 'legendary'
        ? 4 + Math.floor(Math.random() * 2)
        : rarity === 'rare'
          ? 2 + Math.floor(Math.random() * 2)
          : rarity === 'magic'
            ? 1
            : 0;
    nameKo = `${PREFIXES_KO[prefixIdx]} ${tpl.nameKo}`;
    nameEn = `${PREFIXES_EN[prefixIdx]} ${tpl.nameEn}`;
  }

  return {
    uid: `eq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    baseId: tpl.baseId,
    slot: tpl.slot,
    rarity,
    level: lv,
    enhanceLevel: 0,
    nameKo,
    nameEn,
    iconUrl: tpl.iconUrl,
    baseStat: {
      stat: tpl.baseStat,
      value: baseValue,
      isPercent: ['critChance', 'critDamage', 'cooldownReduction', 'lifesteal'].includes(tpl.baseStat),
    },
    affixes,
    sockets,
    socketedRunes: [],
    sellValue: Math.round((15 + lv * 6) * rarityMult),
    mythicEffect,
  };
}

export interface SupplyChestOdds {
  tier: QuestChestTier;
  itemCount: number;
  guaranteeRarity?: ItemRarity;
  rates: Record<ItemRarity, number>;
}

export const QUEST_CHEST_ODDS: Record<QuestChestTier, SupplyChestOdds> = {
  bronze: {
    tier: 'bronze',
    itemCount: 3,
    rates: { common: 45, magic: 35, rare: 14, legendary: 5.5, mythic: 0.5 },
  },
  silver: {
    tier: 'silver',
    itemCount: 5,
    guaranteeRarity: 'rare',
    rates: { common: 15, magic: 35, rare: 32, legendary: 15.5, mythic: 2.5 },
  },
  gold: {
    tier: 'gold',
    itemCount: 8,
    guaranteeRarity: 'legendary',
    rates: { common: 0, magic: 15, rare: 35, legendary: 42, mythic: 8.0 },
  },
};

function pickRarityByRates(rates: Record<ItemRarity, number>): ItemRarity {
  const r = Math.random() * 100;
  let acc = 0;
  const order: ItemRarity[] = ['mythic', 'legendary', 'rare', 'magic', 'common'];
  for (const key of order) {
    acc += rates[key] || 0;
    if (r < acc) return key;
  }
  return 'common';
}

export function rollSupplyChestItems(tier: QuestChestTier, level: number): QuestEquipItem[] {
  const cfg = QUEST_CHEST_ODDS[tier];
  const items: QuestEquipItem[] = [];
  for (let i = 0; i < cfg.itemCount; i++) {
    const rarity = pickRarityByRates(cfg.rates);
    items.push(rollEquipmentDrop(level + (tier === 'gold' ? 3 : tier === 'silver' ? 1 : 0), true, 0, undefined, rarity));
  }
  if (cfg.guaranteeRarity) {
    const minOrder = RARITY_ORDER[cfg.guaranteeRarity];
    const hasGuarantee = items.some((it) => RARITY_ORDER[it.rarity] >= minOrder);
    if (!hasGuarantee && items.length > 0) {
      items[items.length - 1] = rollEquipmentDrop(
        level + (tier === 'gold' ? 3 : 1),
        true,
        0,
        undefined,
        cfg.guaranteeRarity,
      );
    }
  }
  return items.sort((a, b) => RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity]);
}

export function rollRuneDrop(isBoss = false): QuestRuneId | null {
  const chance = isBoss ? 0.85 : 0.18;
  if (Math.random() > chance) return null;
  const idx = Math.floor(Math.random() * QUEST_RUNES.length);
  return QUEST_RUNES[idx].id;
}

export function computeEquipmentPower(item: QuestEquipItem): number {
  const enhMult = 1 + (item.enhanceLevel || 0) * 0.25;
  const rarityScore = (RARITY_ORDER[item.rarity] ?? 1) * 18 + (item.rarity === 'mythic' ? 220 : 0);
  const statWeight = (s: QuestStatKey, v: number): number => {
    switch (s) {
      case 'attackPower':
        return v * 3.2;
      case 'attackSpeed':
        return v * 140;
      case 'critChance':
        return v * 5;
      case 'critDamage':
        return v * 1.4;
      case 'maxHp':
        return v * 0.7;
      case 'armor':
        return v * 2.5;
      case 'cooldownReduction':
        return v * 4.5;
      case 'lifesteal':
        return v * 8;
      default:
        return v * 1.2;
    }
  };
  let score = rarityScore + (item.baseStat ? statWeight(item.baseStat.stat, item.baseStat.value * enhMult) : 0);
  for (const af of item.affixes ?? []) {
    score += statWeight(af.stat, af.value);
  }
  for (const rId of item.socketedRunes ?? []) {
    const rDef = getQuestRuneDef(rId);
    score += statWeight(rDef.stat, rDef.value);
  }
  for (const rw of getItemActiveRunewords(item)) {
    for (const [k, v] of Object.entries(rw.bonuses)) {
      if (typeof v === 'number') score += statWeight(k as QuestStatKey, v);
    }
  }
  return Math.round(score);
}

export type EquipSortMode = 'power' | 'rarity' | 'level' | 'slot';

export function sortEquipment(items: QuestEquipItem[], mode: EquipSortMode): QuestEquipItem[] {
  return [...items].sort((a, b) => {
    if (mode === 'rarity') {
      return RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity] || computeEquipmentPower(b) - computeEquipmentPower(a);
    }
    if (mode === 'level') {
      return b.level - a.level || computeEquipmentPower(b) - computeEquipmentPower(a);
    }
    if (mode === 'slot') {
      return EQUIP_SLOTS.indexOf(a.slot) - EQUIP_SLOTS.indexOf(b.slot) || computeEquipmentPower(b) - computeEquipmentPower(a);
    }
    return computeEquipmentPower(b) - computeEquipmentPower(a);
  });
}

export function bulkDismantleEquipment(
  items: QuestEquipItem[],
  maxRarity: 'common' | 'magic' | 'rare',
): {
  remaining: QuestEquipItem[];
  dismantledCount: number;
  goldGained: number;
  dustGained: number;
  runesGained: Partial<Record<QuestRuneId, number>>;
  totalRunesGained: number;
} {
  const cutoff = RARITY_ORDER[maxRarity];
  const remaining: QuestEquipItem[] = [];
  let dismantledCount = 0;
  let goldGained = 0;
  let dustGained = 0;
  let rareDismantled = 0;
  let magicDismantled = 0;
  const runesGained: Partial<Record<QuestRuneId, number>> = {};
  let totalRunesGained = 0;
  const salvageRunePool: QuestRuneId[] = ['ember', 'frost', 'gale', 'aegis', 'blood', 'star', 'abyss'];

  for (const item of items) {
    if (RARITY_ORDER[item.rarity] <= cutoff) {
      dismantledCount += 1;
      goldGained += Math.max(8, Math.round(item.sellValue * 0.75));
      dustGained += RARITY_ORDER[item.rarity] * 2;
      if (item.rarity === 'rare') {
        rareDismantled += 1;
        if (rareDismantled % 2 === 1) {
          const rId = salvageRunePool[(rareDismantled + item.level) % salvageRunePool.length];
          runesGained[rId] = (runesGained[rId] || 0) + 1;
          totalRunesGained += 1;
        }
      } else if (item.rarity === 'magic') {
        magicDismantled += 1;
        if (magicDismantled % 4 === 0) {
          const rId = salvageRunePool[(magicDismantled + item.level) % 5];
          runesGained[rId] = (runesGained[rId] || 0) + 1;
          totalRunesGained += 1;
        }
      }
    } else {
      remaining.push(item);
    }
  }
  return { remaining, dismantledCount, goldGained, dustGained, runesGained, totalRunesGained };
}

export function generateShopStock(stageLevel: number): QuestEquipItem[] {
  const lv = Math.max(1, Math.floor(stageLevel || 1));
  const mf = Math.min(80, 14 + lv * 2);
  const flexPool: EquipSlot[] = ['offhand', 'helmet', 'gloves', 'boots', 'ring', 'amulet'];
  const shuffledFlex = [...flexPool].sort(() => Math.random() - 0.5).slice(0, 4);
  const featuredRarity: ItemRarity = Math.random() < Math.min(0.24, 0.04 + lv * 0.006) ? 'legendary' : 'rare';
  const stock: QuestEquipItem[] = [
    rollEquipmentDrop(lv + 1, false, mf + 15, 'weapon', featuredRarity),
    rollEquipmentDrop(lv, false, mf, 'armor'),
    rollEquipmentDrop(lv + 1, false, mf + 5, shuffledFlex[0]),
    rollEquipmentDrop(lv + 1, false, mf + 5, shuffledFlex[1]),
    rollEquipmentDrop(lv + 2, false, mf + 10, shuffledFlex[2]),
    rollEquipmentDrop(lv, false, mf, shuffledFlex[3]),
  ];
  return stock;
}

// =============================================================================
// Elwin Village Altar Upgrades (SNSHero Permanent Gold Blessings)
// =============================================================================

export interface AltarUpgradeDef {
  id: string;
  nameKo: string;
  nameEn: string;
  descKo: string;
  descEn: string;
  maxLevel: number;
  costBase: number;
  stat: QuestStatKey;
  valuePerLevel: number;
  isPercent?: boolean;
}

export const ELWIN_ALTAR_UPGRADES: AltarUpgradeDef[] = [
  {
    id: 'altar_life',
    nameKo: '엘윈 성수의 축복',
    nameEn: 'Elwin Spring Blessing',
    descKo: '최대 생명력 +30',
    descEn: 'Max HP +30 per level',
    maxLevel: 10,
    costBase: 45,
    stat: 'maxHp',
    valuePerLevel: 30,
  },
  {
    id: 'altar_mana',
    nameKo: '성진의 마력샘',
    nameEn: 'Star Mana Font',
    descKo: '최대 MP +15',
    descEn: 'Max MP +15 per level',
    maxLevel: 10,
    costBase: 45,
    stat: 'maxMp',
    valuePerLevel: 15,
  },
  {
    id: 'altar_might',
    nameKo: '수호자의 검기',
    nameEn: 'Guardian Might',
    descKo: '공격력 +5',
    descEn: 'Attack Power +5 per level',
    maxLevel: 12,
    costBase: 55,
    stat: 'attackPower',
    valuePerLevel: 5,
  },
  {
    id: 'altar_ward',
    nameKo: '백은 결계',
    nameEn: 'Silver Ward',
    descKo: '방어력 +4',
    descEn: 'Armor +4 per level',
    maxLevel: 10,
    costBase: 50,
    stat: 'armor',
    valuePerLevel: 4,
  },
  {
    id: 'altar_wind',
    nameKo: '질풍의 가호',
    nameEn: 'Gale Blessing',
    descKo: '이동 속도 +6',
    descEn: 'Move Speed +6 per level',
    maxLevel: 8,
    costBase: 50,
    stat: 'moveSpeed',
    valuePerLevel: 6,
  },
  {
    id: 'altar_fortune',
    nameKo: '상단의 황금 운',
    nameEn: 'Guild Fortune',
    descKo: '골드 획득량 +12%',
    descEn: 'Gold Gain +12% per level',
    maxLevel: 10,
    costBase: 65,
    stat: 'goldGain',
    valuePerLevel: 12,
    isPercent: true,
  },
  {
    id: 'altar_relic',
    nameKo: '고대 유물 탐색',
    nameEn: 'Relic Seeker',
    descKo: '매직 아이템 발견 +15%',
    descEn: 'Magic Find +15% per level',
    maxLevel: 8,
    costBase: 70,
    stat: 'magicFind',
    valuePerLevel: 15,
    isPercent: true,
  },
  {
    id: 'altar_crit',
    nameKo: '일격 필살의 룬',
    nameEn: 'Precision Rune',
    descKo: '치명타 확률 +2%',
    descEn: 'Crit Chance +2% per level',
    maxLevel: 8,
    costBase: 75,
    stat: 'critChance',
    valuePerLevel: 2,
    isPercent: true,
  },
];

// =============================================================================
// SNSHero Active & Passive Skills (3-Choice Level-Up System)
// =============================================================================

export interface QuestActiveSkillDef {
  id: string;
  nameKo: string;
  nameEn: string;
  descKo: string;
  descEn: string;
  element: 'star' | 'wind' | 'fire' | 'iron' | 'frost';
  color: string;
  maxLevel: number;
  baseDamage: number;
  baseCooldown: number;
  mpCost: number;
  baseRadius: number;
  iconUrl: string;
  tier: 1 | 2 | 3;
  minArenaLevel: number;
  minEpisode: number;
  pattern: 'orbit_blades' | 'wind_volley' | 'flame_meteor' | 'axe_whirl' | 'frost_nova' | 'star_beam' | 'ember_wave' | 'thunder_chain';
}

export interface QuestPassiveSkillDef {
  id: string;
  nameKo: string;
  nameEn: string;
  descKo: string;
  descEn: string;
  color: string;
  maxLevel: number;
  stat: QuestStatKey;
  valuePerLevel: number;
  isPercent?: boolean;
  iconUrl: string;
}

export const QUEST_ACTIVE_SKILLS: QuestActiveSkillDef[] = [
  {
    id: 'skill_star_slash',
    nameKo: '성진 수호구 선회',
    nameEn: 'Starlight Guardian Orb',
    descKo: 'Lv.1 수호구 1개에서 성장할수록 최대 5개까지 늘어나 접근하는 적을 타격합니다.',
    descEn: 'Starts with 1 guardian orb and evolves up to 5 orbs as it levels up.',
    element: 'star',
    color: '#fbbf24',
    maxLevel: 8,
    baseDamage: 36,
    baseCooldown: 2.2,
    mpCost: 8,
    baseRadius: 72,
    iconUrl: '/quest-assets/arena/icon_skill_star_slash.webp',
    tier: 1,
    minArenaLevel: 1,
    minEpisode: 1,
    pattern: 'orbit_blades',
  },
  {
    id: 'skill_celia_gale',
    nameKo: '실리아의 질풍탄',
    nameEn: "Celia's Gale Bolt",
    descKo: 'Lv.1 단발 질풍탄에서 레벨이 오를수록 최대 5발 연속 사격으로 진화합니다.',
    descEn: 'Begins as a single wind bolt and scales up to a 5-shot fan volley.',
    element: 'wind',
    color: '#34d399',
    maxLevel: 8,
    baseDamage: 32,
    baseCooldown: 1.75,
    mpCost: 9,
    baseRadius: 240,
    iconUrl: '/quest-assets/arena/icon_skill_celia_gale.webp',
    tier: 1,
    minArenaLevel: 1,
    minEpisode: 1,
    pattern: 'wind_volley',
  },
  {
    id: 'skill_grimli_whirl',
    nameKo: '그림리의 대지 타격',
    nameEn: "Grimli's Earthshaker",
    descKo: '근접한 적에게 충격파를 날립니다. 레벨업마다 범위와 넉백이 커집니다.',
    descEn: 'Strikes nearby enemies with a blunt shockwave that expands per level.',
    element: 'iron',
    color: '#f59e0b',
    maxLevel: 8,
    baseDamage: 48,
    baseCooldown: 2.5,
    mpCost: 11,
    baseRadius: 72,
    iconUrl: '/quest-assets/arena/icon_skill_grimli_whirl.webp',
    tier: 1,
    minArenaLevel: 1,
    minEpisode: 1,
    pattern: 'axe_whirl',
  },
  {
    id: 'skill_frost_seal',
    nameKo: '엘윈 서리 고리',
    nameEn: 'Elwin Frost Nova',
    descKo: '[중급] 빙결 파동으로 주위 적의 이동 속도를 늦추고 냉기 피해를 줍니다.',
    descEn: '[Tier 2] Emits a freezing pulse that chills and slows surrounding foes.',
    element: 'frost',
    color: '#38bdf8',
    maxLevel: 8,
    baseDamage: 44,
    baseCooldown: 2.8,
    mpCost: 12,
    baseRadius: 88,
    iconUrl: '/quest-assets/arena/icon_skill_frost_seal.webp',
    tier: 2,
    minArenaLevel: 3,
    minEpisode: 4,
    pattern: 'frost_nova',
  },
  {
    id: 'skill_thunder_chain',
    nameKo: '하늘의 연쇄 낙뢰',
    nameEn: 'Sky Chain Lightning',
    descKo: '[중급] 적들 사이를 2회~5회 도약하며 연쇄 번개를 내리칩니다.',
    descEn: '[Tier 2] Strikes targets with arcing lightning (2 up to 5 hops).',
    element: 'wind',
    color: '#60a5fa',
    maxLevel: 8,
    baseDamage: 46,
    baseCooldown: 2.3,
    mpCost: 13,
    baseRadius: 195,
    iconUrl: '/quest-assets/arena/icon_skill_thunder_chain.webp',
    tier: 2,
    minArenaLevel: 3,
    minEpisode: 4,
    pattern: 'thunder_chain',
  },
  {
    id: 'skill_ember_wave',
    nameKo: '타오르는 화염 고리',
    nameEn: 'Blazing Ring',
    descKo: '[고급 광역] 사방으로 번지는 4~8발의 화염 구체로 포위를 돌파합니다.',
    descEn: '[Tier 3 AoE] Radiates 4 to 8 crimson fire orbs in all directions.',
    element: 'fire',
    color: '#fb923c',
    maxLevel: 8,
    baseDamage: 52,
    baseCooldown: 2.5,
    mpCost: 12,
    baseRadius: 92,
    iconUrl: '/quest-assets/arena/icon_skill_ember_wave.webp',
    tier: 3,
    minArenaLevel: 5,
    minEpisode: 10,
    pattern: 'ember_wave',
  },
  {
    id: 'skill_star_beam',
    nameKo: '백은 성광 파동포',
    nameEn: 'Silver Starbeam',
    descKo: '[고급 광역] 전방 직선상의 모든 적을 관통하는 황금 성광 파동을 발사합니다.',
    descEn: '[Tier 3 AoE] Fires a long-range piercing starlight beam.',
    element: 'star',
    color: '#fde047',
    maxLevel: 8,
    baseDamage: 64,
    baseCooldown: 2.9,
    mpCost: 14,
    baseRadius: 180,
    iconUrl: '/quest-assets/arena/icon_skill_star_beam.webp',
    tier: 3,
    minArenaLevel: 5,
    minEpisode: 10,
    pattern: 'star_beam',
  },
  {
    id: 'skill_ignis_meteor',
    nameKo: '이그니스의 홍련 운석',
    nameEn: "Ignis's Crimson Meteor",
    descKo: '[고급 광역] 밀집한 적 위로 작열하는 홍련 운석을 떨어뜨립니다 (Lv.6+ 2연발).',
    descEn: '[Tier 3 AoE] Calls down blazing crimson meteors (double impact at Lv.6+).',
    element: 'fire',
    color: '#ef4444',
    maxLevel: 8,
    baseDamage: 74,
    baseCooldown: 3.1,
    mpCost: 16,
    baseRadius: 68,
    iconUrl: '/quest-assets/arena/icon_skill_ignis_meteor.webp',
    tier: 3,
    minArenaLevel: 5,
    minEpisode: 10,
    pattern: 'flame_meteor',
  },
];

export const QUEST_PASSIVE_SKILLS: QuestPassiveSkillDef[] = [
  {
    id: 'pas_atk_surge',
    nameKo: '성진호흡 증폭',
    nameEn: 'Star Breathing Surge',
    descKo: '공격력 +8',
    descEn: 'Attack Power +8',
    color: '#f59e0b',
    maxLevel: 6,
    stat: 'attackPower',
    valuePerLevel: 8,
    iconUrl: '/quest-assets/arena/icon_pas_atk_surge.webp',
  },
  {
    id: 'pas_swiftness',
    nameKo: '질풍의 발걸음',
    nameEn: 'Windswiftness',
    descKo: '이동속도 +15',
    descEn: 'Move Speed +15',
    color: '#34d399',
    maxLevel: 5,
    stat: 'moveSpeed',
    valuePerLevel: 15,
    iconUrl: '/quest-assets/arena/icon_pas_swiftness.webp',
  },
  {
    id: 'pas_haste',
    nameKo: '신속 연격',
    nameEn: 'Rapid Cadence',
    descKo: '공격 속도 +12%',
    descEn: 'Attack Speed +12%',
    color: '#a78bfa',
    maxLevel: 5,
    stat: 'attackSpeed',
    valuePerLevel: 0.12,
    iconUrl: '/quest-assets/arena/icon_pas_haste.webp',
  },
  {
    id: 'pas_vitality',
    nameKo: '엘윈의 활력',
    nameEn: 'Elwin Vitality',
    descKo: '최대 HP +45',
    descEn: 'Max HP +45',
    color: '#f43f5e',
    maxLevel: 6,
    stat: 'maxHp',
    valuePerLevel: 45,
    iconUrl: '/quest-assets/arena/icon_pas_vitality.webp',
  },
  {
    id: 'pas_crit',
    nameKo: '약점 간파',
    nameEn: 'Lethal Precision',
    descKo: '치명타 확률 +4%',
    descEn: 'Crit Chance +4%',
    color: '#facc15',
    maxLevel: 5,
    stat: 'critChance',
    valuePerLevel: 4,
    isPercent: true,
    iconUrl: '/quest-assets/arena/icon_pas_crit.webp',
  },
  {
    id: 'pas_cdr',
    nameKo: '마나 순환',
    nameEn: 'Mana Circulation',
    descKo: '스킬 쿨타임 -6% & MP +15',
    descEn: 'Cooldown -6%',
    color: '#38bdf8',
    maxLevel: 5,
    stat: 'cooldownReduction',
    valuePerLevel: 6,
    isPercent: true,
    iconUrl: '/quest-assets/arena/icon_pas_cdr.webp',
  },
  {
    id: 'pas_lifesteal',
    nameKo: '전투 흡혈',
    nameEn: 'Battle Siphon',
    descKo: '생명력 흡수 +2%',
    descEn: 'Life Steal +2%',
    color: '#c084fc',
    maxLevel: 4,
    stat: 'lifesteal',
    valuePerLevel: 2,
    isPercent: true,
    iconUrl: '/quest-assets/arena/icon_pas_lifesteal.webp',
  },
];

export function getQuestXpToNextLevel(lvl: number): number {
  return Math.round(160 * Math.pow(Math.max(1, lvl), 1.62));
}

// =============================================================================
// Elemental Skill Synergies & Build Resonance (Active + Passive Pairings)
// =============================================================================

export interface QuestSkillSynergyDef {
  id: string;
  activeSkillId: string;
  passiveSkillId: string;
  nameKo: string;
  nameEn: string;
  summaryKo: string;
  summaryEn: string;
  bonuses: Partial<Record<QuestStatKey, number>>;
  multipliers?: Partial<Record<'attackPower' | 'maxHp', number>>;
}

export const QUEST_SKILL_SYNERGIES: QuestSkillSynergyDef[] = [
  {
    id: 'syn_star_overdrive',
    activeSkillId: 'skill_star_slash',
    passiveSkillId: 'pas_cdr',
    nameKo: '성진 공명',
    nameEn: 'Astral Overdrive',
    summaryKo: '공격력 +12% · 쿨감 +10% · MP 재생 +2.5',
    summaryEn: 'ATK +12% · CDR +10% · MP Regen +2.5',
    bonuses: { cooldownReduction: 10, mpRegen: 2.5 },
    multipliers: { attackPower: 1.12 },
  },
  {
    id: 'syn_tempest_barrage',
    activeSkillId: 'skill_celia_gale',
    passiveSkillId: 'pas_haste',
    nameKo: '질풍 연쇄',
    nameEn: 'Tempest Barrage',
    summaryKo: '공속 +0.35 · 치명타 +8% · 이속 +10',
    summaryEn: 'ATK SPD +0.35 · CRIT +8% · Move +10',
    bonuses: { attackSpeed: 0.35, critChance: 8, moveSpeed: 10 },
  },
  {
    id: 'syn_crimson_nova',
    activeSkillId: 'skill_ember_wave',
    passiveSkillId: 'pas_crit',
    nameKo: '홍련 초신성',
    nameEn: 'Crimson Supernova',
    summaryKo: '공격력 +10% · 치명타 +8% · 치명피해 +35%',
    summaryEn: 'ATK +10% · CRIT +8% · CRIT DMG +35%',
    bonuses: { critChance: 8, critDamage: 35 },
    multipliers: { attackPower: 1.1 },
  },
  {
    id: 'syn_iron_juggernaut',
    activeSkillId: 'skill_grimli_whirl',
    passiveSkillId: 'pas_vitality',
    nameKo: '강철의 수호자',
    nameEn: 'Iron Juggernaut',
    summaryKo: '최대 HP +18% · 방어 +14 · 흡혈 +3%',
    summaryEn: 'Max HP +18% · DEF +14 · Lifesteal +3%',
    bonuses: { armor: 14, lifesteal: 3 },
    multipliers: { maxHp: 1.18 },
  },
  {
    id: 'syn_glacial_surge',
    activeSkillId: 'skill_frost_seal',
    passiveSkillId: 'pas_atk_surge',
    nameKo: '서리 폭풍',
    nameEn: 'Glacial Surge',
    summaryKo: '공격력 +15% · 방어 +8 · HP 재생 +2',
    summaryEn: 'ATK +15% · DEF +8 · HP Regen +2',
    bonuses: { armor: 8, hpRegen: 2 },
    multipliers: { attackPower: 1.15 },
  },
  {
    id: 'syn_storm_siphon',
    activeSkillId: 'skill_thunder_chain',
    passiveSkillId: 'pas_lifesteal',
    nameKo: '뇌전 흡수',
    nameEn: 'Storm Siphon',
    summaryKo: '흡혈 +5% · 공속 +0.25 · 이속 +12',
    summaryEn: 'Lifesteal +5% · ATK SPD +0.25 · Move +12',
    bonuses: { lifesteal: 5, attackSpeed: 0.25, moveSpeed: 12 },
  },
  {
    id: 'syn_solar_comet',
    activeSkillId: 'skill_star_beam',
    passiveSkillId: 'pas_swiftness',
    nameKo: '유성 광선',
    nameEn: 'Solar Comet',
    summaryKo: '공격력 +14% · 이속 +16 · 쿨감 +10% · 치명피해 +30%',
    summaryEn: 'ATK +14% · Move +16 · CDR +10% · CRIT DMG +30%',
    bonuses: { moveSpeed: 16, cooldownReduction: 10, critDamage: 30 },
    multipliers: { attackPower: 1.14 },
  },
  {
    id: 'syn_cataclysm_nova',
    activeSkillId: 'skill_ignis_meteor',
    passiveSkillId: 'pas_atk_surge',
    nameKo: '종말의 운석',
    nameEn: 'Cataclysm Nova',
    summaryKo: '공격력 +18% · 치명타 +10% · 매직 발견 +20%',
    summaryEn: 'ATK +18% · CRIT +10% · Magic Find +20%',
    bonuses: { critChance: 10, magicFind: 20 },
    multipliers: { attackPower: 1.18 },
  },
  // AAA-043: 4 Cross-Archetype Secondary Skill Synergies (8 -> 12 total build paths)
  {
    id: 'syn_astral_vanguard',
    activeSkillId: 'skill_star_slash',
    passiveSkillId: 'pas_crit',
    nameKo: '성진 결투가',
    nameEn: 'Astral Duelist',
    summaryKo: '치명타 +10% · 치명피해 +40% · 이속 +10',
    summaryEn: 'CRIT +10% · CRIT DMG +40% · Move +10',
    bonuses: { critChance: 10, critDamage: 40, moveSpeed: 10 },
  },
  {
    id: 'syn_gale_reaper',
    activeSkillId: 'skill_celia_gale',
    passiveSkillId: 'pas_lifesteal',
    nameKo: '질풍의 사냥꾼',
    nameEn: 'Gale Reaper',
    summaryKo: '흡혈 +4% · 치명타 +9% · 골드 +15%',
    summaryEn: 'Lifesteal +4% · CRIT +9% · Gold +15%',
    bonuses: { lifesteal: 4, critChance: 9, goldGain: 15 },
  },
  {
    id: 'syn_frost_bastion',
    activeSkillId: 'skill_frost_seal',
    passiveSkillId: 'pas_vitality',
    nameKo: '빙결 요새',
    nameEn: 'Glacial Bastion',
    summaryKo: '최대 HP +16% · 방어 +18 · 쿨감 +8%',
    summaryEn: 'Max HP +16% · DEF +18 · CDR +8%',
    bonuses: { armor: 18, cooldownReduction: 8 },
    multipliers: { maxHp: 1.16 },
  },
  {
    id: 'syn_thunder_overclock',
    activeSkillId: 'skill_thunder_chain',
    passiveSkillId: 'pas_cdr',
    nameKo: '뇌전 과부하',
    nameEn: 'Storm Overclock',
    summaryKo: '공격력 +14% · 쿨감 +12% · MP 재생 +3',
    summaryEn: 'ATK +14% · CDR +12% · MP Regen +3',
    bonuses: { cooldownReduction: 12, mpRegen: 3 },
    multipliers: { attackPower: 1.14 },
  },
];

export const SYNERGY_AWAKEN_ACTIVE_LV = 3;
export const SYNERGY_AWAKEN_PASSIVE_LV = 2;

export function isSynergyAwakened(
  syn: QuestSkillSynergyDef,
  activeSkills: Record<string, number> | undefined,
  passiveSkills: Record<string, number> | undefined,
): boolean {
  if (!activeSkills || !passiveSkills) return false;
  return (
    (activeSkills[syn.activeSkillId] || 0) >= SYNERGY_AWAKEN_ACTIVE_LV &&
    (passiveSkills[syn.passiveSkillId] || 0) >= SYNERGY_AWAKEN_PASSIVE_LV
  );
}

export function getActiveSkillSynergies(
  activeSkills: Record<string, number> | undefined,
  passiveSkills: Record<string, number> | undefined,
): QuestSkillSynergyDef[] {
  if (!activeSkills || !passiveSkills) return [];
  const out: QuestSkillSynergyDef[] = [];
  for (const syn of QUEST_SKILL_SYNERGIES) {
    if ((activeSkills[syn.activeSkillId] || 0) > 0 && (passiveSkills[syn.passiveSkillId] || 0) > 0) {
      out.push(syn);
    }
  }
  return out;
}

export function pickLevelUpSkillChoices(
  activeSkills: Record<string, number>,
  passiveSkills: Record<string, number>,
  count = 3,
  _arenaLevel = 1,
  episode = 1,
): ChoiceOption[] {
  const pool: Array<{ opt: ChoiceOption; priority: number; unlocksSynergy: boolean; score: number }> = [];

  for (const sk of QUEST_ACTIVE_SKILLS) {
    const lv = activeSkills[sk.id] || 0;
    if (lv >= sk.maxLevel) continue;
    if (lv === 0 && episode < sk.minEpisode) continue;
    const nextLv = lv + 1;
    const tierBadgeKo = sk.tier === 3 ? '고급 광역' : sk.tier === 2 ? '중급' : '초급';
    const tierBadgeEn = sk.tier === 3 ? 'TIER 3' : sk.tier === 2 ? 'TIER 2' : 'TIER 1';
    const pendingSyn =
      lv === 0
        ? QUEST_SKILL_SYNERGIES.find(
            (syn) => syn.activeSkillId === sk.id && (passiveSkills[syn.passiveSkillId] || 0) > 0,
          )
        : undefined;
    const awakeningSyn =
      nextLv === SYNERGY_AWAKEN_ACTIVE_LV
        ? QUEST_SKILL_SYNERGIES.find(
            (syn) =>
              syn.activeSkillId === sk.id &&
              (passiveSkills[syn.passiveSkillId] || 0) >= SYNERGY_AWAKEN_PASSIVE_LV,
          )
        : undefined;
    const priority = awakeningSyn ? 2.15 : pendingSyn ? 1.85 : lv > 0 ? 1.35 : sk.tier === 3 ? 1.15 : 1.0;
    pool.push({
      priority,
      unlocksSynergy: Boolean(awakeningSyn || pendingSyn),
      score: Math.random() * priority,
      opt: {
        id: `active:${sk.id}`,
        badgeKo: awakeningSyn
          ? '초월 공명'
          : pendingSyn
            ? '시너지 해금'
            : lv > 0
              ? `${tierBadgeKo} Lv.${nextLv}`
              : `신규 ${tierBadgeKo}`,
        badgeEn: awakeningSyn
          ? 'AWAKEN'
          : pendingSyn
            ? 'SYNERGY'
            : lv > 0
              ? `${tierBadgeEn} Lv.${nextLv}`
              : `NEW ${tierBadgeEn}`,
        titleKo: sk.nameKo,
        titleEn: sk.nameEn,
        descKo: awakeningSyn
          ? `${sk.descKo} · [${awakeningSyn.nameKo}] 초월 공명(효과 1.5배)`
          : pendingSyn
            ? `${sk.descKo} · [${pendingSyn.nameKo}] 공명 발동`
            : sk.descKo,
        descEn: awakeningSyn
          ? `${sk.descEn} · Awakens [${awakeningSyn.nameEn}] (1.5x)`
          : pendingSyn
            ? `${sk.descEn} · Unlocks [${pendingSyn.nameEn}]`
            : sk.descEn,
        recommended: false,
      },
    });
  }

  for (const ps of QUEST_PASSIVE_SKILLS) {
    const lv = passiveSkills[ps.id] || 0;
    if (lv >= ps.maxLevel) continue;
    const nextLv = lv + 1;
    const pendingSyn =
      lv === 0
        ? QUEST_SKILL_SYNERGIES.find(
            (syn) => syn.passiveSkillId === ps.id && (activeSkills[syn.activeSkillId] || 0) > 0,
          )
        : undefined;
    const awakeningSyn =
      nextLv === SYNERGY_AWAKEN_PASSIVE_LV
        ? QUEST_SKILL_SYNERGIES.find(
            (syn) =>
              syn.passiveSkillId === ps.id &&
              (activeSkills[syn.activeSkillId] || 0) >= SYNERGY_AWAKEN_ACTIVE_LV,
          )
        : undefined;
    const priority = awakeningSyn ? 2.15 : pendingSyn ? 1.85 : 1.0;
    pool.push({
      priority,
      unlocksSynergy: Boolean(awakeningSyn || pendingSyn),
      score: Math.random() * priority,
      opt: {
        id: `passive:${ps.id}`,
        badgeKo: awakeningSyn
          ? '초월 공명'
          : pendingSyn
            ? '시너지 해금'
            : lv > 0
              ? `패시브 Lv.${nextLv}`
              : '신규 패시브',
        badgeEn: awakeningSyn
          ? 'AWAKEN'
          : pendingSyn
            ? 'SYNERGY'
            : lv > 0
              ? `PASSIVE Lv.${nextLv}`
              : 'NEW PASSIVE',
        titleKo: ps.nameKo,
        titleEn: ps.nameEn,
        descKo: awakeningSyn
          ? `${ps.descKo} · [${awakeningSyn.nameKo}] 초월 공명(효과 1.5배)`
          : pendingSyn
            ? `${ps.descKo} · [${pendingSyn.nameKo}] 공명 발동`
            : ps.descKo,
        descEn: awakeningSyn
          ? `${ps.descEn} · Awakens [${awakeningSyn.nameEn}] (1.5x)`
          : pendingSyn
            ? `${ps.descEn} · Unlocks [${pendingSyn.nameEn}]`
            : ps.descEn,
        recommended: false,
      },
    });
  }

  // Deterministic-key weighted shuffle prioritizing awakened/base synergy unlocks and active upgrades
  const shuffled = [...pool].sort((a, b) => b.score - a.score);
  const selected = shuffled.slice(0, count);
  const recIdx = selected.findIndex((p) => p.unlocksSynergy);
  const topRecIndex = recIdx >= 0 ? recIdx : 0;
  const picked = selected.map((p, idx) => ({
    ...p.opt,
    recommended: idx === topRecIndex,
  }));

  // Guarantee selectable awakening fallbacks even when all active/passive skills are maxed
  if (picked.length < count) {
    const fallbacks: ChoiceOption[] = [
      {
        id: 'bonus:atk',
        badgeKo: '초월 각성',
        badgeEn: 'ASCEND',
        titleKo: '별빛 투지 각성',
        titleEn: 'Starlight Valor Surge',
        descKo: '전투 공격력 +8% 및 HP 35% 즉시 회복',
        descEn: '+8% Battle Attack Power & instant 35% HP heal',
      },
      {
        id: 'bonus:hp',
        badgeKo: '초월 각성',
        badgeEn: 'ASCEND',
        titleKo: '불굴의 생명력',
        titleEn: 'Undying Vitality',
        descKo: '최대 HP +10% 증가 및 HP/MP 50% 즉시 회복',
        descEn: '+10% Max HP & instant 50% HP/MP recovery',
      },
      {
        id: 'bonus:gold',
        badgeKo: '전리품 축복',
        badgeEn: 'BOUNTY',
        titleKo: '황금 보물 축복',
        titleEn: 'Golden Treasure Blessing',
        descKo: '보너스 골드 +250G 획득 및 MP 완전 회복',
        descEn: 'Gain +250 Bonus Gold & full MP restore',
      },
    ];
    for (const fb of fallbacks) {
      if (picked.length >= count) break;
      picked.push({ ...fb, recommended: picked.length === 0 });
    }
  }
  return picked;
}

// =============================================================================
// Total Hero Stats Calculator
// =============================================================================

export interface ComputedHeroStats {
  maxHp: number;
  maxMp: number;
  attackPower: number;
  attackSpeed: number;
  critChance: number;
  critDamage: number;
  moveSpeed: number;
  armor: number;
  hpRegen: number;
  mpRegen: number;
  goldGain: number;
  expGain: number;
  magicFind: number;
  cooldownReduction: number;
  lifesteal: number;
  activeRunewords: QuestRunewordDef[];
  activeSynergies: QuestSkillSynergyDef[];
  activeSets: ActiveEquipSetState[];
  discoverySummary: DiscoveryMilestoneSummary;
  enhanceResonance: EnhanceResonanceSummary;
  altarDevotion: AltarDevotionSummary;
  towerAscension: TowerAscensionSummary;
  townProsperity: TownProsperitySummary;
  raidSlayer: RaidSlayerSummary;
  colosseumPrestige: ColosseumPrestigeSummary;
  siegeConqueror: SiegeConquerorSummary;
  campaignMastery: CampaignMasterySummary;
  runewordResonance: RunewordResonanceSummary;
  reincarnationMastery: ReincarnationMasterySummary;
  heroFellowship: HeroFellowshipSummary;
}

export interface AltarDevotionTier {
  minTotalLevel: number;
  nameKo: string;
  nameEn: string;
  atkMult: number;
  defMult: number;
  goldExpBonus: number;
  magicFindBonus: number;
}

export interface AltarDevotionSummary {
  totalLevel: number;
  activeTier: AltarDevotionTier | null;
  nextTier: AltarDevotionTier | null;
}

export const ALTAR_DEVOTION_TIERS: AltarDevotionTier[] = [
  {
    minTotalLevel: 10,
    nameKo: '수련의 성소',
    nameEn: "Initiate's Sanctum",
    atkMult: 1.05,
    defMult: 1.05,
    goldExpBonus: 8,
    magicFindBonus: 5,
  },
  {
    minTotalLevel: 24,
    nameKo: '백은의 성소',
    nameEn: 'Silver Sanctum',
    atkMult: 1.11,
    defMult: 1.1,
    goldExpBonus: 16,
    magicFindBonus: 10,
  },
  {
    minTotalLevel: 42,
    nameKo: '성진의 성소',
    nameEn: 'Starlight Sanctum',
    atkMult: 1.18,
    defMult: 1.16,
    goldExpBonus: 25,
    magicFindBonus: 16,
  },
  {
    minTotalLevel: 60,
    nameKo: '영원의 성소',
    nameEn: 'Eternal Sanctum',
    atkMult: 1.28,
    defMult: 1.24,
    goldExpBonus: 38,
    magicFindBonus: 24,
  },
];

export function getAltarDevotionSummary(
  altarLevels: Record<string, number> | undefined,
): AltarDevotionSummary {
  const totalLevel = ELWIN_ALTAR_UPGRADES.reduce(
    (acc, alt) => acc + Math.max(0, Math.floor(altarLevels?.[alt.id] || 0)),
    0,
  );
  let activeTier: AltarDevotionTier | null = null;
  let nextTier: AltarDevotionTier | null = null;
  for (const tier of ALTAR_DEVOTION_TIERS) {
    if (totalLevel >= tier.minTotalLevel) {
      activeTier = tier;
    } else if (!nextTier) {
      nextTier = tier;
    }
  }
  return { totalLevel, activeTier, nextTier };
}

export interface TowerAscensionTier {
  minFloor: number;
  nameKo: string;
  nameEn: string;
  atkMult: number;
  hpMult: number;
  critChanceBonus: number;
  magicFindBonus: number;
}

export interface TowerAscensionSummary {
  highestFloor: number;
  activeTier: TowerAscensionTier | null;
  nextTier: TowerAscensionTier | null;
}

export const TOWER_ASCENSION_TIERS: TowerAscensionTier[] = [
  {
    minFloor: 5,
    nameKo: '심연의 발걸음',
    nameEn: 'Abyssal Foothold',
    atkMult: 1.05,
    hpMult: 1.05,
    critChanceBonus: 2,
    magicFindBonus: 8,
  },
  {
    minFloor: 15,
    nameKo: '성탑 정복자',
    nameEn: 'Spire Conqueror',
    atkMult: 1.1,
    hpMult: 1.1,
    critChanceBonus: 4,
    magicFindBonus: 16,
  },
  {
    minFloor: 30,
    nameKo: '차원 파쇄자',
    nameEn: 'Rift Breaker',
    atkMult: 1.16,
    hpMult: 1.16,
    critChanceBonus: 6,
    magicFindBonus: 24,
  },
  {
    minFloor: 50,
    nameKo: '성진의 패왕',
    nameEn: 'Astral Overlord',
    atkMult: 1.23,
    hpMult: 1.22,
    critChanceBonus: 8,
    magicFindBonus: 32,
  },
  {
    minFloor: 100,
    nameKo: '불멸의 군주',
    nameEn: 'Immortal Sovereign',
    atkMult: 1.3,
    hpMult: 1.28,
    critChanceBonus: 10,
    magicFindBonus: 40,
  },
];

export function getTowerAscensionSummary(highestFloor: number | undefined): TowerAscensionSummary {
  const floor = Math.max(0, Math.floor(highestFloor || 0));
  let activeTier: TowerAscensionTier | null = null;
  let nextTier: TowerAscensionTier | null = null;
  for (const tier of TOWER_ASCENSION_TIERS) {
    if (floor >= tier.minFloor) {
      activeTier = tier;
    } else if (!nextTier) {
      nextTier = tier;
    }
  }
  return { highestFloor: floor, activeTier, nextTier };
}

export interface RaidSlayerTier {
  minKills: number;
  nameKo: string;
  nameEn: string;
  atkMult: number;
  hpMult: number;
  magicFindBonus: number;
  goldBonus: number;
}

export interface RaidSlayerSummary {
  worldRaidKills: number;
  activeTier: RaidSlayerTier | null;
  nextTier: RaidSlayerTier | null;
}

export const RAID_SLAYER_TIERS: RaidSlayerTier[] = [
  {
    minKills: 1,
    nameKo: '레이드 입문자',
    nameEn: 'Raid Hunter',
    atkMult: 1.05,
    hpMult: 1.05,
    magicFindBonus: 8,
    goldBonus: 0.05,
  },
  {
    minKills: 3,
    nameKo: '거신 사냥꾼',
    nameEn: 'Titan Slayer',
    atkMult: 1.1,
    hpMult: 1.1,
    magicFindBonus: 16,
    goldBonus: 0.1,
  },
  {
    minKills: 7,
    nameKo: '성광의 정복자',
    nameEn: 'Starlight Vanquisher',
    atkMult: 1.16,
    hpMult: 1.16,
    magicFindBonus: 26,
    goldBonus: 0.16,
  },
  {
    minKills: 15,
    nameKo: '신화 학살자',
    nameEn: 'Mythic Dragonslayer',
    atkMult: 1.24,
    hpMult: 1.22,
    magicFindBonus: 40,
    goldBonus: 0.25,
  },
];

export function getRaidSlayerSummary(worldRaidKills: number | undefined): RaidSlayerSummary {
  const kills = Math.max(0, Math.floor(worldRaidKills || 0));
  let activeTier: RaidSlayerTier | null = null;
  let nextTier: RaidSlayerTier | null = null;
  for (const tier of RAID_SLAYER_TIERS) {
    if (kills >= tier.minKills) {
      activeTier = tier;
    } else if (!nextTier) {
      nextTier = tier;
    }
  }
  return { worldRaidKills: kills, activeTier, nextTier };
}

// Account-Wide 40-Episode Chronicle Campaign Act Mastery (AAA-035)
export interface CampaignMasteryTier {
  minCleared: number;
  nameKo: string;
  nameEn: string;
  atkMult: number;
  hpMult: number;
  expBonus: number;
  cdrBonus: number;
}

export interface CampaignMasterySummary {
  clearedCount: number;
  activeTier: CampaignMasteryTier | null;
  nextTier: CampaignMasteryTier | null;
}

export const CAMPAIGN_MASTERY_TIERS: CampaignMasteryTier[] = [
  {
    minCleared: 10,
    nameKo: '1막 정복자',
    nameEn: 'Act I Victor',
    atkMult: 1.06,
    hpMult: 1.06,
    expBonus: 8,
    cdrBonus: 2,
  },
  {
    minCleared: 20,
    nameKo: '2막 성전사',
    nameEn: 'Act II Crusader',
    atkMult: 1.12,
    hpMult: 1.12,
    expBonus: 15,
    cdrBonus: 4,
  },
  {
    minCleared: 30,
    nameKo: '3막 대영웅',
    nameEn: 'Act III Champion',
    atkMult: 1.19,
    hpMult: 1.19,
    expBonus: 22,
    cdrBonus: 6,
  },
  {
    minCleared: 40,
    nameKo: '4막 연대기 군주',
    nameEn: 'Act IV Sovereign',
    atkMult: 1.26,
    hpMult: 1.26,
    expBonus: 30,
    cdrBonus: 8,
  },
];

export function getCampaignMasterySummary(clearedEpisodes: number[] | undefined): CampaignMasterySummary {
  const clearedCount = Array.isArray(clearedEpisodes) ? new Set(clearedEpisodes).size : 0;
  let activeTier: CampaignMasteryTier | null = null;
  let nextTier: CampaignMasteryTier | null = null;
  for (const tier of CAMPAIGN_MASTERY_TIERS) {
    if (clearedCount >= tier.minCleared) {
      activeTier = tier;
    } else if (!nextTier) {
      nextTier = tier;
    }
  }
  return { clearedCount, activeTier, nextTier };
}

export interface ReincarnationMasteryTier {
  minReinc: number;
  nameKo: string;
  nameEn: string;
  atkMult: number;
  hpMult: number;
  critDmgBonus: number;
  cdrBonus: number;
  expBonus: number;
  goldBonus: number;
  magicFindBonus: number;
  summaryKo: string;
  summaryEn: string;
}

export interface ReincarnationMasterySummary {
  reincarnation: number;
  activeTier: ReincarnationMasteryTier | null;
  nextTier: ReincarnationMasteryTier | null;
}

export const REINCARNATION_MASTERY_TIERS: ReincarnationMasteryTier[] = [
  {
    minReinc: 1,
    nameKo: '성진의 귀환자',
    nameEn: 'Astral Returnee',
    atkMult: 1.08,
    hpMult: 1.08,
    critDmgBonus: 0,
    cdrBonus: 0,
    expBonus: 15,
    goldBonus: 15,
    magicFindBonus: 0,
    summaryKo: '공격력 +8% · 최대 HP +8% · EXP +15% · 골드 +15%',
    summaryEn: 'ATK +8% · Max HP +8% · EXP +15% · Gold +15%',
  },
  {
    minReinc: 3,
    nameKo: '윤회의 검성',
    nameEn: 'Samsara Blademaster',
    atkMult: 1.18,
    hpMult: 1.16,
    critDmgBonus: 25,
    cdrBonus: 0,
    expBonus: 30,
    goldBonus: 30,
    magicFindBonus: 20,
    summaryKo: '공격력 +18% · HP +16% · 치명피해 +25% · EXP/골드 +30% · MF +20%',
    summaryEn: 'ATK +18% · HP +16% · CRIT DMG +25% · EXP/Gold +30% · MF +20%',
  },
  {
    minReinc: 5,
    nameKo: '영겁의 수호자',
    nameEn: 'Eternal Sovereign',
    atkMult: 1.3,
    hpMult: 1.26,
    critDmgBonus: 45,
    cdrBonus: 8,
    expBonus: 45,
    goldBonus: 45,
    magicFindBonus: 35,
    summaryKo: '공격력 +30% · HP +26% · 치명피해 +45% · 쿨감 +8% · MF +35%',
    summaryEn: 'ATK +30% · HP +26% · CRIT DMG +45% · CDR +8% · MF +35%',
  },
  {
    minReinc: 10,
    nameKo: '신화의 초월자',
    nameEn: 'Mythic Transcendent',
    atkMult: 1.48,
    hpMult: 1.4,
    critDmgBonus: 70,
    cdrBonus: 14,
    expBonus: 65,
    goldBonus: 65,
    magicFindBonus: 55,
    summaryKo: '공격력 +48% · HP +40% · 치명피해 +70% · 쿨감 +14% · MF +55%',
    summaryEn: 'ATK +48% · HP +40% · CRIT DMG +70% · CDR +14% · MF +55%',
  },
];

export function getReincarnationMasterySummary(reincarnation: number | undefined): ReincarnationMasterySummary {
  const count = Math.max(0, Math.floor(Number(reincarnation) || 0));
  let activeTier: ReincarnationMasteryTier | null = null;
  let nextTier: ReincarnationMasteryTier | null = null;
  for (const tier of REINCARNATION_MASTERY_TIERS) {
    if (count >= tier.minReinc) {
      activeTier = tier;
    } else if (!nextTier) {
      nextTier = tier;
    }
  }
  return { reincarnation: count, activeTier, nextTier };
}

export interface HeroFellowshipTier {
  minRanks: number;
  altAllFourMinRanks?: number;
  nameKo: string;
  nameEn: string;
  atkMult: number;
  hpMult: number;
  critBonus: number;
  critDmgBonus: number;
  cdrBonus: number;
  expBonus: number;
  goldBonus: number;
  magicFindBonus: number;
  summaryKo: string;
  summaryEn: string;
}

export interface HeroFellowshipSummary {
  totalRanks: number;
  trainedHeroes: number;
  heroRanks: Record<QuestHeroId, number>;
  activeTier: HeroFellowshipTier | null;
  nextTier: HeroFellowshipTier | null;
}

export const HERO_FELLOWSHIP_TIERS: HeroFellowshipTier[] = [
  {
    minRanks: 5,
    nameKo: '엘윈 결속 I',
    nameEn: 'Elwin Fellowship I',
    atkMult: 1.06,
    hpMult: 1.06,
    critBonus: 0,
    critDmgBonus: 0,
    cdrBonus: 0,
    expBonus: 10,
    goldBonus: 0,
    magicFindBonus: 0,
    summaryKo: '공격력 +6% · 최대 HP +6% · EXP +10%',
    summaryEn: 'ATK +6% · Max HP +6% · EXP +10%',
  },
  {
    minRanks: 15,
    nameKo: '성진 기사단 II',
    nameEn: 'Starlight Order II',
    atkMult: 1.12,
    hpMult: 1.12,
    critBonus: 5,
    critDmgBonus: 0,
    cdrBonus: 0,
    expBonus: 12,
    goldBonus: 15,
    magicFindBonus: 0,
    summaryKo: '공격력 +12% · HP +12% · 치명타 +5% · 골드 +15%',
    summaryEn: 'ATK +12% · HP +12% · CRIT +5% · Gold +15%',
  },
  {
    minRanks: 30,
    nameKo: '4인 영웅 서약 III',
    nameEn: 'Four-Hero Oath III',
    atkMult: 1.2,
    hpMult: 1.18,
    critBonus: 8,
    critDmgBonus: 0,
    cdrBonus: 6,
    expBonus: 15,
    goldBonus: 20,
    magicFindBonus: 15,
    summaryKo: '공격력 +20% · HP +18% · 치명 +8% · 쿨감 +6% · MF +15%',
    summaryEn: 'ATK +20% · HP +18% · CRIT +8% · CDR +6% · MF +15%',
  },
  {
    minRanks: 50,
    altAllFourMinRanks: 40,
    nameKo: '전설의 원정대 IV',
    nameEn: 'Mythic Fellowship IV',
    atkMult: 1.3,
    hpMult: 1.26,
    critBonus: 12,
    critDmgBonus: 30,
    cdrBonus: 10,
    expBonus: 20,
    goldBonus: 25,
    magicFindBonus: 25,
    summaryKo: '공격력 +30% · HP +26% · 치명 +12% · 치피 +30% · 쿨감 +10% · MF +25%',
    summaryEn: 'ATK +30% · HP +26% · CRIT +12% · CRIT DMG +30% · CDR +10% · MF +25%',
  },
];

export function getHeroFellowshipSummary(heroTraits: Record<string, number> | undefined): HeroFellowshipSummary {
  const heroRanks: Record<QuestHeroId, number> = { kadan: 0, celia: 0, ignis: 0, grimli: 0 };
  let totalRanks = 0;
  let trainedHeroes = 0;
  for (const h of QUEST_HEROES) {
    let sum = 0;
    for (const tr of h.traits) {
      sum += Math.max(0, Math.floor(Number(heroTraits?.[tr.id]) || 0));
    }
    heroRanks[h.id] = sum;
    totalRanks += sum;
    if (sum > 0) trainedHeroes += 1;
  }
  let activeTier: HeroFellowshipTier | null = null;
  let nextTier: HeroFellowshipTier | null = null;
  for (const tier of HERO_FELLOWSHIP_TIERS) {
    const qualifies =
      totalRanks >= tier.minRanks ||
      (tier.altAllFourMinRanks !== undefined && trainedHeroes >= 4 && totalRanks >= tier.altAllFourMinRanks);
    if (qualifies) {
      activeTier = tier;
    } else if (!nextTier) {
      nextTier = tier;
    }
  }
  return { totalRanks, trainedHeroes, heroRanks, activeTier, nextTier };
}

export function computeHeroTotalStats(save: QuestSaveData): ComputedHeroStats {
  const hero = getQuestHeroDef(save.selectedHero || 'kadan');
  const lvBonus = Math.max(0, (save.level || 1) - 1);
  const reincBonus = Math.max(0, save.reincarnation || 0);
  const discoverySummary = getDiscoveryMilestoneSummary(save);
  const enhanceResonance = getEnhanceResonanceSummary(save.equipped);
  const altarDevotion = getAltarDevotionSummary(save.altarLevels);
  const towerAscension = getTowerAscensionSummary(save.highestInfiniteFloor);
  const townProsperity = getCachedTownProsperitySummary();
  const raidSlayer = getRaidSlayerSummary(save.worldRaidKills);
  const colosseumPrestige = getCachedColosseumPrestigeSummary();
  const siegeConqueror = getCachedSiegeConquerorSummary();
  const campaignMastery = getCampaignMasterySummary(save.clearedStages);
  const reincarnationMastery = getReincarnationMasterySummary(reincBonus);
  const heroFellowship = getHeroFellowshipSummary(save.heroTraits);

  const stats: ComputedHeroStats = {
    maxHp: hero.baseStats.maxHp + lvBonus * 8 + reincBonus * 45 + (save.blessings?.bonusMaxHp || 0),
    maxMp: hero.baseStats.maxMp + lvBonus * 4,
    attackPower: hero.baseStats.attackPower + lvBonus * 1.8 + reincBonus * 10,
    attackSpeed: hero.baseStats.attackSpeed + (save.blessings?.atkSpeedBonus || 0) * 0.15,
    critChance: hero.baseStats.critChance,
    critDamage: hero.baseStats.critDamage,
    moveSpeed: hero.baseStats.moveSpeed + (save.blessings?.moveSpeedBonus || 0),
    armor: hero.baseStats.armor + Math.floor(lvBonus * 0.45),
    hpRegen: hero.baseStats.hpRegen,
    mpRegen: hero.baseStats.mpRegen,
    goldGain: 0,
    expGain: 0,
    magicFind: 0,
    cooldownReduction: 0,
    lifesteal: 0,
    activeRunewords: [],
    activeSynergies: [],
    activeSets: [],
    discoverySummary,
    enhanceResonance,
    altarDevotion,
    towerAscension,
    townProsperity,
    raidSlayer,
    colosseumPrestige,
    siegeConqueror,
    campaignMastery,
    runewordResonance: getRunewordResonanceSummary(0),
    reincarnationMastery,
    heroFellowship,
  };

  const applyStat = (key: QuestStatKey, val: number) => {
    stats[key] += val;
  };

  // Hero Class Traits (Active hero 100% + Cross-Hero Party Fellowship 20% Passive Echo — AAA-047)
  for (const h of QUEST_HEROES) {
    const echoMult = h.id === hero.id ? 1.0 : 0.2;
    for (const trait of h.traits) {
      const lv = save.heroTraits?.[trait.id] || 0;
      if (lv > 0) applyStat(trait.stat, trait.valuePerLevel * lv * 1.5 * echoMult);
    }
  }

  // Elwin Altar Upgrades (Town Progression Core)
  for (const alt of ELWIN_ALTAR_UPGRADES) {
    const lv = save.altarLevels?.[alt.id] || 0;
    if (lv > 0) applyStat(alt.stat, alt.valuePerLevel * lv * 1.65);
  }

  // Passive Skills
  for (const ps of QUEST_PASSIVE_SKILLS) {
    const lv = save.passiveSkills?.[ps.id] || 0;
    if (lv > 0) applyStat(ps.stat, ps.valuePerLevel * lv);
  }

  // Story Relics
  for (const code of save.collectedRelics || []) {
    const relic = STORY_RELICS.find((r) => r.code === code);
    if (!relic) continue;
    if (relic.bonusType === 'atk') applyStat('attackPower', relic.bonusValue);
    else if (relic.bonusType === 'hp') applyStat('maxHp', relic.bonusValue);
    else if (relic.bonusType === 'speed') applyStat('moveSpeed', relic.bonusValue);
    else if (relic.bonusType === 'def') applyStat('armor', relic.bonusValue);
  }

  // Equipped Gear & Socketed Runes
  const equipped = save.equipped || {};
  for (const slot of EQUIP_SLOTS) {
    const item = equipped[slot];
    if (!item) continue;
    const enhMult = 1 + (item.enhanceLevel || 0) * 0.25;
    applyStat(item.baseStat.stat, item.baseStat.value * enhMult);
    for (const af of item.affixes) {
      applyStat(af.stat, af.value);
    }
    for (const rId of item.socketedRunes) {
      const rDef = getQuestRuneDef(rId);
      applyStat(rDef.stat, rDef.value);
    }
    for (const rw of getItemActiveRunewords(item)) {
      stats.activeRunewords.push(rw);
      for (const [k, v] of Object.entries(rw.bonuses)) {
        if (typeof v === 'number') applyStat(k as QuestStatKey, v);
      }
    }
  }

  // AAA-039: Multi-Runeword Resonance Tier (2 / 4 / 6 Active Runewords)
  stats.runewordResonance = getRunewordResonanceSummary(stats.activeRunewords.length);
  if (stats.runewordResonance.activeTier) {
    stats.attackPower *= stats.runewordResonance.activeTier.atkMult;
    stats.maxHp *= stats.runewordResonance.activeTier.hpMult;
    stats.cooldownReduction += stats.runewordResonance.activeTier.cdrBonus;
    stats.magicFind += stats.runewordResonance.activeTier.magicFindBonus;
  }

  // Lore Equipment Set Bonuses (2-Piece & 3-Piece cumulative tiers)
  const activeSets = getActiveEquipSets(equipped);
  stats.activeSets = activeSets;
  for (const entry of activeSets) {
    for (const tier of entry.activeTiers) {
      for (const [k, v] of Object.entries(tier.bonuses)) {
        if (typeof v === 'number') applyStat(k as QuestStatKey, v);
      }
      if (tier.multipliers?.attackPower) {
        stats.attackPower *= tier.multipliers.attackPower;
      }
      if (tier.multipliers?.maxHp) {
        stats.maxHp *= tier.multipliers.maxHp;
      }
    }
  }

  // Permanent Chronicle Discovery Milestones (Account-Wide)
  for (const milestone of discoverySummary.unlockedMilestones) {
    for (const [k, v] of Object.entries(milestone.bonuses)) {
      if (typeof v === 'number') applyStat(k as QuestStatKey, v);
    }
  }

  // Total Equipped Enhancement Resonance Tier (+10 / +25 / +45 / +70 across all 8 slots)
  if (enhanceResonance.activeTier) {
    for (const [k, v] of Object.entries(enhanceResonance.activeTier.bonuses)) {
      if (typeof v === 'number') applyStat(k as QuestStatKey, v);
    }
    stats.attackPower *= enhanceResonance.activeTier.attackPowerMult;
  }

  // Account-Wide Elwin Altar Sanctuary Devotion Tier (Total Altar Lv. 10 / 24 / 42 / 60)
  if (altarDevotion.activeTier) {
    stats.attackPower *= altarDevotion.activeTier.atkMult;
    stats.armor *= altarDevotion.activeTier.defMult;
    stats.goldGain += altarDevotion.activeTier.goldExpBonus;
    stats.expGain += altarDevotion.activeTier.goldExpBonus;
    stats.magicFind += altarDevotion.activeTier.magicFindBonus;
  }

  // Account-Wide Infinite Tower Ascension Mastery (5F / 15F / 30F / 50F / 100F)
  if (towerAscension.activeTier) {
    stats.attackPower *= towerAscension.activeTier.atkMult;
    stats.maxHp *= towerAscension.activeTier.hpMult;
    stats.critChance += towerAscension.activeTier.critChanceBonus;
    stats.magicFind += towerAscension.activeTier.magicFindBonus;
  }

  // Account-Wide Elwin Kingsmarch Kingdom Prosperity Aura (Total District Lv. 8 / 16 / 26 / 36)
  if (townProsperity.activeTier) {
    stats.attackPower *= townProsperity.activeTier.atkMult;
    stats.maxHp *= townProsperity.activeTier.hpMult;
    stats.goldGain += townProsperity.activeTier.goldBonus;
    stats.expGain += townProsperity.activeTier.expBonus;
  }

  // Account-Wide World Raid Slayer Mastery (1 / 3 / 7 / 15 World Raid Boss Clears — AAA-031)
  if (raidSlayer.activeTier) {
    stats.attackPower *= raidSlayer.activeTier.atkMult;
    stats.maxHp *= raidSlayer.activeTier.hpMult;
    stats.magicFind += raidSlayer.activeTier.magicFindBonus;
    stats.goldGain += raidSlayer.activeTier.goldBonus;
  }

  // Account-Wide Colosseum Gladiator Prestige (Wins / Best Streak — AAA-031)
  if (colosseumPrestige.activeTier) {
    stats.attackPower *= colosseumPrestige.activeTier.atkMult;
    stats.critChance += colosseumPrestige.activeTier.critChanceBonus;
    stats.goldGain += colosseumPrestige.activeTier.goldBonus;
  }

  // Account-Wide World Siege Conqueror Mastery (1 / 3 / 7 / 15 Siege Captures — AAA-035)
  if (siegeConqueror.activeTier) {
    stats.attackPower *= siegeConqueror.activeTier.atkMult;
    stats.armor *= siegeConqueror.activeTier.defMult;
    stats.goldGain += siegeConqueror.activeTier.goldBonus;
    stats.magicFind += siegeConqueror.activeTier.magicFindBonus;
  }

  // Account-Wide 40-Episode Chronicle Campaign Mastery (Act I~IV Clear Honors — AAA-035)
  if (campaignMastery.activeTier) {
    stats.attackPower *= campaignMastery.activeTier.atkMult;
    stats.maxHp *= campaignMastery.activeTier.hpMult;
    stats.expGain += campaignMastery.activeTier.expBonus;
    stats.cooldownReduction += campaignMastery.activeTier.cdrBonus;
  }

  // Account-Wide Reincarnation Prestige Mastery (NG+1 / NG+3 / NG+5 / NG+10 — AAA-043)
  if (reincarnationMastery.activeTier) {
    stats.attackPower *= reincarnationMastery.activeTier.atkMult;
    stats.maxHp *= reincarnationMastery.activeTier.hpMult;
    stats.critDamage += reincarnationMastery.activeTier.critDmgBonus;
    stats.cooldownReduction += reincarnationMastery.activeTier.cdrBonus;
    stats.expGain += reincarnationMastery.activeTier.expBonus;
    stats.goldGain += reincarnationMastery.activeTier.goldBonus;
    stats.magicFind += reincarnationMastery.activeTier.magicFindBonus;
  }

  // Account-Wide 4-Hero Party Fellowship Mastery (Total Trait Ranks across all 4 heroes — AAA-047)
  if (heroFellowship.activeTier) {
    stats.attackPower *= heroFellowship.activeTier.atkMult;
    stats.maxHp *= heroFellowship.activeTier.hpMult;
    stats.critChance += heroFellowship.activeTier.critBonus;
    stats.critDamage += heroFellowship.activeTier.critDmgBonus;
    stats.cooldownReduction += heroFellowship.activeTier.cdrBonus;
    stats.expGain += heroFellowship.activeTier.expBonus;
    stats.goldGain += heroFellowship.activeTier.goldBonus;
    stats.magicFind += heroFellowship.activeTier.magicFindBonus;
  }

  // Elemental Skill Synergies (Base Lv.1+1 -> Awakened Resonance Lv.3+2 at 1.5x potency)
  const activeSynergies = getActiveSkillSynergies(save.activeSkills, save.passiveSkills);
  stats.activeSynergies = activeSynergies;
  for (const syn of activeSynergies) {
    const awakened = isSynergyAwakened(syn, save.activeSkills, save.passiveSkills);
    const scale = awakened ? 1.5 : 1;
    for (const [k, v] of Object.entries(syn.bonuses)) {
      if (typeof v === 'number') applyStat(k as QuestStatKey, v * scale);
    }
    if (syn.multipliers?.attackPower) {
      stats.attackPower *= 1 + (syn.multipliers.attackPower - 1) * scale;
    }
    if (syn.multipliers?.maxHp) {
      stats.maxHp *= 1 + (syn.multipliers.maxHp - 1) * scale;
    }
  }

  // Active Siege Victory temporary combat buff (20 min: ATK +25%, DEF +15%, MoveSpeed +12)
  if (save.siegeBuffUntil && save.siegeBuffUntil > Date.now()) {
    stats.attackPower *= 1.25;
    stats.armor *= 1.15;
    stats.moveSpeed += 12;
  }

  stats.maxHp = Math.round(stats.maxHp);
  stats.maxMp = Math.round(stats.maxMp);
  stats.attackPower = Math.round(stats.attackPower);
  stats.armor = Math.round(stats.armor);
  stats.cooldownReduction = Math.min(55, Math.round(stats.cooldownReduction));
  stats.critChance = Math.min(75, Math.round(stats.critChance));
  return stats;
}

// =============================================================================
// 40-Episode & Infinite Tower Arena Configurations (18-Tier Design -> EP 1~40)
// =============================================================================

export interface ArenaThemePalette {
  floorBg: string;
  tileLine: string;
  accent: string;
  border: string;
  fog: string;
  floorTextureKey: string;
}

const ZONE_ARENA_THEMES: Record<string, ArenaThemePalette> = {
  snow_bridge: { floorBg: '#1c2a3d', tileLine: '#2d415c', accent: '#7dd3fc', border: '#38bdf8', fog: 'rgba(10,18,34,0.52)', floorTextureKey: 'arena-floor-snow-bridge' },
  harbor_dock: { floorBg: '#182630', tileLine: '#294052', accent: '#38bdf8', border: '#0ea5e9', fog: 'rgba(10,18,28,0.54)', floorTextureKey: 'arena-floor-harbor-dock' },
  ice_riverbank: { floorBg: '#162433', tileLine: '#263d54', accent: '#a5f3fc', border: '#22d3ee', fog: 'rgba(8,18,32,0.56)', floorTextureKey: 'arena-floor-ice-riverbank' },
  starlight_shrine: { floorBg: '#152336', tileLine: '#243a57', accent: '#67e8f9', border: '#06b6d4', fog: 'rgba(8,14,28,0.56)', floorTextureKey: 'arena-floor-starlight-shrine' },
  obsidian_cliff: { floorBg: '#1c1724', tileLine: '#322640', accent: '#c084fc', border: '#a855f7', fog: 'rgba(14,8,22,0.62)', floorTextureKey: 'arena-floor-obsidian-cliff' },
  pegasus_valley: { floorBg: '#2b2416', tileLine: '#473b24', accent: '#fbbf24', border: '#f59e0b', fog: 'rgba(20,16,8,0.48)', floorTextureKey: 'arena-floor-pegasus-valley' },
  red_palace: { floorBg: '#2e131b', tileLine: '#522230', accent: '#fbbf24', border: '#e11d48', fog: 'rgba(22,6,12,0.56)', floorTextureKey: 'arena-floor-red-palace' },
  lava_prison: { floorBg: '#241411', tileLine: '#42221c', accent: '#fb923c', border: '#f97316', fog: 'rgba(24,8,4,0.62)', floorTextureKey: 'arena-floor-lava-prison' },
  cedar_forest: { floorBg: '#142419', tileLine: '#223b2a', accent: '#4ade80', border: '#22c55e', fog: 'rgba(8,20,12,0.52)', floorTextureKey: 'arena-floor-cedar-forest' },
  mist_lake: { floorBg: '#13282b', tileLine: '#204247', accent: '#5eead4', border: '#14b8a6', fog: 'rgba(8,22,26,0.52)', floorTextureKey: 'arena-floor-mist-lake' },
  wind_isle: { floorBg: '#1c2b29', tileLine: '#2f4743', accent: '#6ee7b7', border: '#10b981', fog: 'rgba(10,24,22,0.48)', floorTextureKey: 'arena-floor-wind-isle' },
  dark_sanctum: { floorBg: '#111629', tileLine: '#1f2847', accent: '#60a5fa', border: '#3b82f6', fog: 'rgba(6,10,24,0.64)', floorTextureKey: 'arena-floor-dark-sanctum' },
  venom_marsh: { floorBg: '#132418', tileLine: '#203d29', accent: '#4ade80', border: '#10b981', fog: 'rgba(6,18,10,0.62)', floorTextureKey: 'arena-floor-venom-marsh' },
  sand_river: { floorBg: '#2e2213', tileLine: '#4a361f', accent: '#fcd34d', border: '#f59e0b', fog: 'rgba(24,16,6,0.50)', floorTextureKey: 'arena-floor-sand-river' },
  willow_dream: { floorBg: '#1e192e', tileLine: '#342b52', accent: '#c4b5fd', border: '#8b5cf6', fog: 'rgba(14,10,28,0.56)', floorTextureKey: 'arena-floor-willow-dream' },
  abyss_citadel: { floorBg: '#170f1d', tileLine: '#2d1c38', accent: '#f43f5e', border: '#e11d48', fog: 'rgba(8,4,14,0.66)', floorTextureKey: 'arena-floor-abyss-citadel' },
  snow: { floorBg: '#1c2a3d', tileLine: '#2d415c', accent: '#7dd3fc', border: '#38bdf8', fog: 'rgba(10,18,34,0.52)', floorTextureKey: 'arena-floor-snow-bridge' },
  village: { floorBg: '#1c2a3d', tileLine: '#2d415c', accent: '#7dd3fc', border: '#38bdf8', fog: 'rgba(10,18,34,0.52)', floorTextureKey: 'arena-floor-snow-bridge' },
  desert: { floorBg: '#2e2213', tileLine: '#4a361f', accent: '#fcd34d', border: '#f59e0b', fog: 'rgba(24,16,6,0.50)', floorTextureKey: 'arena-floor-sand-river' },
  palace: { floorBg: '#2e131b', tileLine: '#522230', accent: '#fbbf24', border: '#e11d48', fog: 'rgba(22,6,12,0.56)', floorTextureKey: 'arena-floor-red-palace' },
  cave: { floorBg: '#111629', tileLine: '#1f2847', accent: '#60a5fa', border: '#3b82f6', fog: 'rgba(6,10,24,0.64)', floorTextureKey: 'arena-floor-dark-sanctum' },
  forest: { floorBg: '#142419', tileLine: '#223b2a', accent: '#4ade80', border: '#22c55e', fog: 'rgba(8,20,12,0.52)', floorTextureKey: 'arena-floor-cedar-forest' },
  lake: { floorBg: '#13282b', tileLine: '#204247', accent: '#5eead4', border: '#14b8a6', fog: 'rgba(8,22,26,0.52)', floorTextureKey: 'arena-floor-mist-lake' },
  beach: { floorBg: '#182630', tileLine: '#294052', accent: '#38bdf8', border: '#0ea5e9', fog: 'rgba(10,18,28,0.54)', floorTextureKey: 'arena-floor-harbor-dock' },
  swamp: { floorBg: '#132418', tileLine: '#203d29', accent: '#4ade80', border: '#10b981', fog: 'rgba(6,18,10,0.62)', floorTextureKey: 'arena-floor-venom-marsh' },
  lavaland: { floorBg: '#241411', tileLine: '#42221c', accent: '#fb923c', border: '#f97316', fog: 'rgba(24,8,4,0.62)', floorTextureKey: 'arena-floor-lava-prison' },
  abyss: { floorBg: '#170f1d', tileLine: '#2d1c38', accent: '#f43f5e', border: '#e11d48', fog: 'rgba(8,4,14,0.66)', floorTextureKey: 'arena-floor-abyss-citadel' },
  boss: { floorBg: '#170f1d', tileLine: '#2d1c38', accent: '#f43f5e', border: '#e11d48', fog: 'rgba(8,4,14,0.66)', floorTextureKey: 'arena-floor-abyss-citadel' },
};

const EPISODE_ARENA_THEME_KEY: Record<number, keyof typeof ZONE_ARENA_THEMES> = {
  1: 'snow_bridge', 2: 'harbor_dock', 3: 'obsidian_cliff', 4: 'ice_riverbank', 5: 'ice_riverbank',
  6: 'starlight_shrine', 7: 'snow_bridge', 8: 'pegasus_valley', 9: 'red_palace', 10: 'red_palace',
  11: 'lava_prison', 12: 'starlight_shrine', 13: 'cedar_forest', 14: 'mist_lake', 15: 'mist_lake',
  16: 'harbor_dock', 17: 'harbor_dock', 18: 'dark_sanctum', 19: 'wind_isle', 20: 'mist_lake',
  21: 'harbor_dock', 22: 'obsidian_cliff', 23: 'dark_sanctum', 24: 'lava_prison', 25: 'red_palace',
  26: 'red_palace', 27: 'cedar_forest', 28: 'dark_sanctum', 29: 'venom_marsh', 30: 'venom_marsh',
  31: 'sand_river', 32: 'willow_dream', 33: 'lava_prison', 34: 'obsidian_cliff', 35: 'willow_dream',
  36: 'abyss_citadel', 37: 'abyss_citadel', 38: 'abyss_citadel', 39: 'starlight_shrine', 40: 'pegasus_valley',
};

const INFINITE_TOWER_THEME_ROTATION: Array<keyof typeof ZONE_ARENA_THEMES> = [
  'snow_bridge', 'harbor_dock', 'obsidian_cliff', 'ice_riverbank',
  'starlight_shrine', 'pegasus_valley', 'red_palace', 'lava_prison',
  'cedar_forest', 'mist_lake', 'wind_isle', 'dark_sanctum',
  'venom_marsh', 'sand_river', 'willow_dream', 'abyss_citadel',
];

const OFF_THEME_MOB_REPLACEMENT: Partial<Record<MobKind, MobKind>> = {
  crab: 'lake_serpent',
  rat: 'redhorse_raider',
  bat: 'obsidian_crystal_golem',
  snake: 'necrotic_viper',
  goblin: 'sand_goblin',
  skeleton: 'bone_drake',
  skeleton2: 'blood_knight',
  ogre: 'iron_hound',
  eye: 'willow_wraith',
  swampcolossus: 'managolem',
  boss: 'abyssal_lucian',
};

function sanitizeArenaMobKind(kind: MobKind): MobKind {
  return OFF_THEME_MOB_REPLACEMENT[kind] || kind;
}

export function getArenaThemeForEpisode(episode: number, fallbackZone?: string): ArenaThemePalette {
  const key = EPISODE_ARENA_THEME_KEY[episode] || fallbackZone || 'snow';
  return ZONE_ARENA_THEMES[key] || ZONE_ARENA_THEMES.snow;
}

export interface ArenaBattleConfig {
  mode: 'episode' | 'infinite_tower' | 'field_skirmish' | 'siege' | 'whimsydale' | 'colosseum';
  episode: number;
  towerFloor: number;
  mobId?: string;
  titleKo: string;
  titleEn: string;
  durationSec: number;
  mobHpBase: number;
  mobDmgBase: number;
  mobSpeedBase: number;
  spawnIntervalSec: number;
  bossNameKo: string;
  bossNameEn: string;
  bossTitleKo: string;
  bossTitleEn: string;
  bossQuoteKo: string;
  bossQuoteEn: string;
  bossDefeatQuoteKo: string;
  bossDefeatQuoteEn: string;
  bossCutoutUrl: string;
  bossSpriteId: string;
  bossHp: number;
  bossDmg: number;
  dropLevel: number;
  goldMult: number;
  theme: ArenaThemePalette;
  mobPool: string[];
  novelQuote?: EpisodeArenaQuote;
}

export function getArenaConfigForEpisode(episode: number, reincarnation = 0): ArenaBattleConfig {
  const safeEp = Math.max(1, Math.min(40, Math.floor(episode || 1)));
  const stage = getStoryStage(safeEp);
  const lastWave = stage.waves[stage.waves.length - 1];
  const dialogueOpponent = stage.npc.lines.find((line) => line.side === 'R');
  const bossSpec =
    lastWave?.mobs.find((m) => m.isBoss) ||
    lastWave?.mobs[0] || {
      kind: 'boss',
      nameKo: '심연의 수호자',
      nameEn: 'Abyssal Warden',
      hpMult: 1,
      atkMult: 1,
      bossCutoutUrl: PORTRAITS.abyssLucian,
      bossTitleKo: '에피소드 보스',
      bossTitleEn: 'Episode Boss',
      bossQuoteKo: '여기서 한 발자국도 지나갈 수 없다!',
      bossQuoteEn: 'You shall go no further!',
    };

  const mobKinds = Array.from(
    new Set(
      stage.waves
        .flatMap((w) => w.mobs)
        .filter((m) => !m.isBoss)
        .map((m) => sanitizeArenaMobKind(m.kind)),
    ),
  );
  if (mobKinds.length === 0) mobKinds.push('crimsonraider', 'palaceguard');

  const reinc = Math.max(0, Math.floor(reincarnation || 0));
  const hpCurve =
    reinc === 0
      ? Math.pow(1.058, safeEp - 1)
      : reinc === 1
        ? 14 * Math.pow(1.058, safeEp - 1)
        : 66 * Math.pow(2.4, reinc - 2) * Math.pow(1.072, safeEp - 1);
  const dmgCurve =
    reinc === 0
      ? Math.pow(1.041, safeEp - 1)
      : reinc === 1
        ? 3.9 * Math.pow(1.036, safeEp - 1)
        : 28 * Math.pow(1.9, reinc - 2) * Math.pow(1.052, safeEp - 1);
  const bossTierMult =
    reinc === 0
      ? 10 + Math.min(8, Math.floor((safeEp - 1) * 0.2))
      : reinc === 1
        ? 22 + Math.min(14, Math.floor((safeEp - 1) * 0.35))
        : 32 + Math.min(20, Math.floor((safeEp - 1) * 0.45)) + (reinc - 2) * 12;
  const actBoss = getDiaActBossForEpisode(safeEp, 'episode');
  const actBossHpScale = actBoss
    ? 1 + (actBoss.hpMult - 1) * (reinc === 0 ? 0.65 : Math.min(1.15, 0.85 + reinc * 0.1))
    : 1;
  const actBossDmgScale = actBoss
    ? 1 + (actBoss.dmgMult - 1) * (reinc === 0 ? 0.6 : Math.min(1.1, 0.8 + reinc * 0.1))
    : 1;
  const durationSec = Math.min(40, 21 + Math.floor((safeEp - 1) * 0.48));
  const theme = getArenaThemeForEpisode(safeEp, stage.zone);
  const novelQuote = getEpisodeArenaQuote(safeEp);

  const titleKo =
    reinc === 0
      ? `[0환생 · 노멀] EP ${safeEp} · ${getStageTitle(safeEp, true)}`
      : reinc === 1
        ? `[1환생 · 나이트메어] EP ${safeEp} · ${getStageTitle(safeEp, true)}`
        : `[${reinc}환생 · 지옥] EP ${safeEp} · ${getStageTitle(safeEp, true)}`;
  const titleEn =
    reinc === 0
      ? `[Normal] EP ${safeEp} · ${getStageTitle(safeEp, false)}`
      : reinc === 1
        ? `[Nightmare] EP ${safeEp} · ${getStageTitle(safeEp, false)}`
        : `[Hell${reinc > 2 ? ` +${reinc - 2}` : ''}] EP ${safeEp} · ${getStageTitle(safeEp, false)}`;

  return {
    mode: 'episode',
    episode: safeEp,
    towerFloor: 0,
    titleKo,
    titleEn,
    durationSec,
    mobHpBase: Math.round((reinc === 0 ? 30 : reinc === 1 ? 36 : 42) * hpCurve),
    mobDmgBase: Math.round((reinc === 0 ? 8.0 : reinc === 1 ? 10.5 : 13.5) * dmgCurve),
    mobSpeedBase:
      reinc === 0
        ? Math.min(132, 74 + (safeEp - 1) * 1.45)
        : reinc === 1
          ? Math.min(170, 96 + (safeEp - 1) * 1.85)
          : Math.min(194, 108 + (safeEp - 1) * 2.1 + reinc * 8),
    spawnIntervalSec:
      reinc === 0
        ? Math.max(0.5, 0.8 - (safeEp - 1) * 0.007)
        : reinc === 1
          ? Math.max(0.32, 0.62 - (safeEp - 1) * 0.007)
          : Math.max(0.22, 0.5 - (safeEp - 1) * 0.008 - (reinc - 2) * 0.03),
    bossNameKo: dialogueOpponent?.speakerKo || bossSpec.nameKo || `제${safeEp}화 수호자`,
    bossNameEn: dialogueOpponent?.speakerEn || bossSpec.nameEn || `EP ${safeEp} Guardian`,
    bossTitleKo: bossSpec.bossTitleKo || '스토리 보스',
    bossTitleEn: bossSpec.bossTitleEn || 'Story Boss',
    bossQuoteKo:
      novelQuote.trigger === 'boss_intro'
        ? novelQuote.quoteKo
        : bossSpec.bossQuoteKo || '내 시련을 넘어서 봐라!',
    bossQuoteEn:
      novelQuote.trigger === 'boss_intro'
        ? novelQuote.quoteEn
        : bossSpec.bossQuoteEn || 'Overcome my trial if you dare!',
    bossDefeatQuoteKo:
      novelQuote.trigger === 'boss_defeat'
        ? novelQuote.quoteKo
        : stage.victoryMentKo || '크윽… 인정하마. 너의 별빛 검술은 진짜다!',
    bossDefeatQuoteEn:
      novelQuote.trigger === 'boss_defeat'
        ? novelQuote.quoteEn
        : stage.victoryMentEn || 'Ugh… I yield. Your starlight blade is the real deal!',
    bossCutoutUrl:
      dialogueOpponent?.portraitUrl ||
      bossSpec.bossCutoutUrl ||
      stage.victoryPortraitUrl ||
      PORTRAITS.abyssLucian,
    bossSpriteId: ('spriteOverride' in bossSpec && bossSpec.spriteOverride) || bossSpec.kind || 'boss',
    bossHp: Math.round((reinc === 0 ? 44 : reinc === 1 ? 56 : 58) * hpCurve * bossTierMult * (bossSpec.hpMult || 1) * actBossHpScale),
    bossDmg: Math.round((reinc === 0 ? 16.5 : reinc === 1 ? 21 : 28) * dmgCurve * actBossDmgScale),
    dropLevel: Math.max(1, safeEp + reinc * 30),
    goldMult: (1 + (safeEp - 1) * 0.18) * Math.pow(2.5, reinc),
    theme,
    mobPool: mobKinds,
    novelQuote,
  };
}

export function getInfiniteTowerConfig(floor: number, reincarnation = 0): ArenaBattleConfig {
  const safeFloor = Math.max(1, Math.floor(floor || 1));
  const reinc = Math.max(0, Math.floor(reincarnation || 0));
  const refEp = ((safeFloor - 1) % 40) + 1;
  const base = getArenaConfigForEpisode(refEp, Math.max(1, reinc));
  const scale = 1 + (safeFloor - 1) * 0.35;
  return {
    ...base,
    mode: 'infinite_tower',
    episode: 40,
    towerFloor: safeFloor,
    titleKo: `[${reinc}환생] 무한의 탑 ${safeFloor}층 · 카오스 시련`,
    titleEn: `[NG+${reinc}] Infinite Tower Floor ${safeFloor}`,
    durationSec: 30,
    mobHpBase: Math.round(base.mobHpBase * scale * 0.9),
    mobDmgBase: Math.round(base.mobDmgBase * (1 + (safeFloor - 1) * 0.22)),
    mobSpeedBase: Math.min(170, 105 + safeFloor * 3),
    spawnIntervalSec: Math.max(0.24, 0.52 - safeFloor * 0.015),
    bossNameKo: `심연 화신 [${safeFloor}층]`,
    bossNameEn: `Abyssal Avatar [F${safeFloor}]`,
    bossTitleKo: `무한의 탑 ${safeFloor}층 수호자`,
    bossTitleEn: `Tower Floor ${safeFloor} Warden`,
    bossDefeatQuoteKo:
      base.novelQuote?.trigger === 'boss_defeat'
        ? base.novelQuote.quoteKo
        : `${safeFloor}층의 시련을 돌파했다! 더 깊은 심연이 기다린다.`,
    bossDefeatQuoteEn:
      base.novelQuote?.trigger === 'boss_defeat'
        ? base.novelQuote.quoteEn
        : `Floor ${safeFloor} cleared! Deeper trials await.`,
    bossHp: Math.round(base.bossHp * scale),
    bossDmg: Math.round(base.bossDmg * (1 + (safeFloor - 1) * 0.22)),
    dropLevel: 40 + safeFloor * 2,
    goldMult: 2.5 + safeFloor * 0.45,
    theme: ZONE_ARENA_THEMES[INFINITE_TOWER_THEME_ROTATION[(safeFloor - 1) % INFINITE_TOWER_THEME_ROTATION.length]],
    mobPool: [
      ...base.mobPool,
      'redglass_lancer',
      'obsidian_crystal_golem',
      'necrotic_viper',
      'willow_wraith',
      'bone_drake',
      'blood_knight',
    ],
  };
}

export function getSiegeArenaConfig(playerLevel = 1, reincarnation = 0): ArenaBattleConfig {
  const safeLv = Math.max(1, Math.floor(playerLevel || 1));
  const reinc = Math.max(0, Math.floor(reincarnation || 0));
  const refEp = Math.max(8, Math.min(40, safeLv + 4));
  const base = getArenaConfigForEpisode(refEp, reinc);
  const scale = 1 + Math.min(3.2, (safeLv - 1) * 0.11);
  const dmgScale = 1 + Math.min(2.2, (safeLv - 1) * 0.08);
  const bossScale = 1 + Math.min(1.6, (safeLv - 1) * 0.055);
  return {
    ...base,
    mode: 'siege',
    episode: refEp,
    towerFloor: 0,
    titleKo: '중앙 성채 공성전',
    titleEn: 'Central Citadel Siege',
    durationSec: 32,
    mobHpBase: Math.round(Math.max(180, base.mobHpBase * 2.6 * scale)),
    mobDmgBase: Math.round(Math.max(32, base.mobDmgBase * 2.35 * dmgScale)),
    mobSpeedBase: Math.min(202, 134 + safeLv * 1.9),
    spawnIntervalSec: 0.16,
    bossNameKo: '성채 총사령관 발리안',
    bossNameEn: 'Citadel Warlord Balian',
    bossTitleKo: 'WAVE 3 · 성채 최종 보스',
    bossTitleEn: 'WAVE 3 · Citadel Boss',
    bossQuoteKo: '성채 뜰을 넘으려 하느냐! 전 공병대, 침입자들을 짓밟아라!',
    bossQuoteEn: 'You dare storm the Citadel Courtyard? All sappers, crush the invaders!',
    bossDefeatQuoteKo: '성채가… 함락되었다! 이제 이 성의 주인은 너희다!',
    bossDefeatQuoteEn: 'The Citadel… has fallen! This fortress belongs to you now!',
    bossCutoutUrl: PORTRAITS.abyssLucian,
    bossSpriteId: 'deathknight',
    bossHp: Math.round(Math.max(7200, base.bossHp * 10.5 * bossScale)),
    bossDmg: Math.round(Math.max(58, base.bossDmg * 2.55 * dmgScale)),
    dropLevel: Math.max(4, safeLv + 3 + reinc * 30),
    goldMult: 1.6 + reinc * 1.2,
    theme: {
      ...base.theme,
      floorBg: '#736d63',
      tileLine: 'rgba(30, 26, 22, 0.32)',
      border: 'rgba(245, 158, 11, 0.55)',
      accent: '#f59e0b',
    },
    mobPool: ['crimsonraider', 'palaceguard', 'managolem', 'mistassassin', 'wizard', 'spectre', 'deathknight'],
  };
}

export function getWhimsydaleArenaConfig(playerLevel = 1, reincarnation = 0): ArenaBattleConfig {
  const safeLv = Math.max(1, Math.floor(playerLevel || 1));
  const reinc = Math.max(0, Math.floor(reincarnation || 0));
  const refEp = Math.max(2, Math.min(40, safeLv + 1));
  const base = getArenaConfigForEpisode(refEp, reinc);
  return {
    ...base,
    mode: 'whimsydale',
    episode: refEp,
    towerFloor: 0,
    titleKo: '비밀의 무지개 동산',
    titleEn: 'Secret Whimsydale',
    durationSec: 26,
    mobHpBase: Math.round(Math.max(55, base.mobHpBase * 1.15)),
    mobDmgBase: Math.round(Math.max(10, base.mobDmgBase * 0.95)),
    mobSpeedBase: Math.min(188, 128 + safeLv * 1.4),
    spawnIntervalSec: 0.24,
    bossNameKo: '무지개 군주 알리콘 킹',
    bossNameEn: 'Rainbow King Alicorn',
    bossTitleKo: '무지개 동산 수호 군주',
    bossTitleEn: 'Sovereign of Whimsydale',
    bossQuoteKo: '히히힝~! 반짝이는 보물과 무지개 축복을 감당할 수 있겠느냐!',
    bossQuoteEn: 'Neigh~! Can you handle the dazzling rainbow loot of Whimsydale?!',
    bossDefeatQuoteKo: '찬란한 무지개 보물이 쏟아진다! 축복이 함께하길!',
    bossDefeatQuoteEn: 'A shower of rainbow treasures erupts! May fortune shine on you!',
    bossCutoutUrl: '/quest-assets/arena/whimsy_portal.webp',
    bossSpriteId: 'whimsy_boss_king',
    bossHp: Math.round(Math.max(1800, base.bossHp * 2.2)),
    bossDmg: Math.round(Math.max(22, base.bossDmg * 1.1)),
    dropLevel: Math.max(3, safeLv + 4 + reinc * 30),
    goldMult: 3.8 + reinc * 1.8,
    theme: {
      ...base.theme,
      floorTextureKey: 'arena-floor-whimsydale',
      floorBg: '#9be29b',
      tileLine: 'rgba(255, 255, 255, 0.14)',
      border: 'rgba(244, 114, 182, 0.78)',
      accent: '#ec4899',
    },
    mobPool: ['whimsy_unicorn', 'whimsy_teddy'],
  };
}

export function getColosseumArenaConfig(playerLevel = 1, reincarnation = 0): ArenaBattleConfig {
  const safeLv = Math.max(1, Math.floor(playerLevel || 1));
  const reinc = Math.max(0, Math.floor(reincarnation || 0));
  const refEp = Math.max(1, Math.min(40, safeLv));
  const base = getArenaConfigForEpisode(refEp, reinc);
  return {
    ...base,
    mode: 'colosseum',
    episode: refEp,
    towerFloor: 0,
    titleKo: '콜로세움 무한 투기장',
    titleEn: 'Colosseum Endless Arena',
    durationSec: 9999,
    mobHpBase: Math.round(Math.max(180, base.mobHpBase * 1.4)),
    mobDmgBase: Math.round(Math.max(16, base.mobDmgBase * 1.1)),
    mobSpeedBase: Math.min(195, 130 + safeLv * 1.5),
    spawnIntervalSec: 0.9,
    bossNameKo: '투기장 최강 검투사',
    bossNameEn: 'Apex Arena Gladiator',
    bossTitleKo: '무한 연승전',
    bossTitleEn: 'Endless Gladiator Duel',
    bossHp: Math.round(Math.max(900, base.bossHp * 1.2)),
    bossDmg: Math.round(Math.max(22, base.bossDmg * 1.15)),
    dropLevel: Math.max(3, safeLv + 2 + reinc * 20),
    goldMult: 1.8 + reinc * 1.1,
    theme: {
      ...base.theme,
      floorTextureKey: 'arena-floor-colosseum',
      floorBg: '#8c7250',
      tileLine: 'rgba(60, 42, 24, 0.25)',
      border: 'rgba(217, 119, 6, 0.72)',
      accent: '#f59e0b',
    },
    mobPool: ['aleksandar', 'gawain', 'hercul_spar', 'palaceguard', 'deathknight', 'crimsonraider'],
  };
}

export function getFieldSkirmishArenaConfig(params: {
  episode: number;
  regionId?: number;
  mobId?: string;
  mobKind?: MobKind;
  mobNameKo?: string;
  mobNameEn?: string;
  isElite?: boolean;
  reincarnation?: number;
}): ArenaBattleConfig {
  const safeRegion = Math.max(0, Math.min(39, Math.floor(params.regionId ?? 0)));
  const refEp = Math.max(1, Math.min(40, safeRegion + 1));
  const stage = getStoryStage(refEp);
  const reinc = Math.max(0, Math.floor(params.reincarnation || 0));
  const kind: MobKind = sanitizeArenaMobKind(params.mobKind || 'crimsonraider');
  const mobLabel = MOB_LABELS[kind] || MOB_LABELS.crimsonraider;
  const isElite = Boolean(params.isElite);
  const hpCurve =
    reinc === 0
      ? Math.pow(1.058, refEp - 1)
      : reinc === 1
        ? 14 * Math.pow(1.058, refEp - 1)
        : 66 * Math.pow(2.4, reinc - 2) * Math.pow(1.072, refEp - 1);
  const dmgCurve =
    reinc === 0
      ? Math.pow(1.041, refEp - 1)
      : reinc === 1
        ? 3.9 * Math.pow(1.036, refEp - 1)
        : 28 * Math.pow(1.9, reinc - 2) * Math.pow(1.052, refEp - 1);
  const theme = getArenaThemeForEpisode(refEp, stage.zone);

  const bossNameKo = params.mobNameKo || (isElite ? `정예 ${mobLabel.ko}` : `우두머리 ${mobLabel.ko}`);
  const bossNameEn = params.mobNameEn || (isElite ? `Elite ${mobLabel.en}` : `Alpha ${mobLabel.en}`);

  return {
    mode: 'field_skirmish',
    episode: params.episode || refEp,
    towerFloor: 0,
    mobId: params.mobId,
    titleKo: `[${reinc}환생] ${isElite ? `필드 정예 소탕전 · ${bossNameKo}` : `필드 타워 소탕전 · ${mobLabel.ko} 무리`}`,
    titleEn: `[NG+${reinc}] ${isElite ? `Field Elite Skirmish · ${bossNameEn}` : `Field Tower Skirmish · ${mobLabel.en} Pack`}`,
    durationSec: isElite ? 22 : 16,
    mobHpBase: Math.round((reinc === 0 ? 30 : 40) * hpCurve),
    mobDmgBase: Math.round((reinc === 0 ? 8 : 12.5) * dmgCurve),
    mobSpeedBase:
      reinc === 0
        ? Math.min(138, 74 + (refEp - 1) * 1.55)
        : Math.min(188, 98 + (refEp - 1) * 2.0 + reinc * 10),
    spawnIntervalSec:
      reinc === 0
        ? Math.max(0.40, 0.74 - (refEp - 1) * 0.0075)
        : Math.max(0.20, 0.50 - (refEp - 1) * 0.008 - reinc * 0.04),
    bossNameKo,
    bossNameEn,
    bossTitleKo: isElite ? '대륙 정예 우두머리' : '필드 무리 대장',
    bossTitleEn: isElite ? 'Continental Field Elite' : 'Field Pack Leader',
    bossQuoteKo: isElite ? '감히 내 영지를 침범하다니, 각오해라!' : '침입자다! 무리여, 모두 달려들어라!',
    bossQuoteEn: isElite ? 'You dare trespass my domain? Face me!' : 'Intruder! Swarm them at once!',
    bossDefeatQuoteKo: '필드 소탕전 완료! 전리품을 회수하고 모험을 계속합니다.',
    bossDefeatQuoteEn: 'Skirmish cleared! Claim your loot and return to the open world.',
    bossCutoutUrl: stage.victoryPortraitUrl || PORTRAITS.abyssLucian,
    bossSpriteId: kind,
    bossHp: Math.round((reinc === 0 ? (isElite ? 900 : 580) : (isElite ? 1850 : 1200)) * hpCurve),
    bossDmg: Math.round((reinc === 0 ? (isElite ? 16 : 12) : (isElite ? 28 : 21)) * dmgCurve),
    dropLevel: Math.max(1, refEp + reinc * 30),
    goldMult: (isElite ? 1.4 : 0.9) * (1 + (refEp - 1) * 0.12) * Math.pow(2.4, reinc),
    theme,
    mobPool: [
      kind,
      ...Array.from(
        new Set(
          stage.waves
            .flatMap((w) => w.mobs)
            .filter((m) => !m.isBoss)
            .map((m) => sanitizeArenaMobKind(m.kind)),
        ),
      ),
    ],
    novelQuote: getEpisodeArenaQuote(refEp),
  };
}

export function formatStatLabel(stat: QuestStatKey, value: number, lang: QuestLang): string {
  const isKo = lang === 'ko';
  const numVal = Number(value) || 0;
  const v = stat === 'attackSpeed' || stat === 'lifesteal' ? Number(numVal.toFixed(2)) : Math.round(numVal);
  const labels: Record<QuestStatKey, [string, string, string]> = {
    maxHp: ['최대 HP', 'Max HP', ''],
    maxMp: ['최대 MP', 'Max MP', ''],
    attackPower: ['공격력', 'ATK', ''],
    attackSpeed: ['공격속도', 'ATK SPD', ''],
    critChance: ['치명타 확률', 'Crit %', '%'],
    critDamage: ['치명타 피해', 'Crit DMG', '%'],
    moveSpeed: ['이동속도', 'SPD', ''],
    armor: ['방어력', 'DEF', ''],
    hpRegen: ['HP 재생', 'HP/s', '/s'],
    mpRegen: ['MP 재생', 'MP/s', '/s'],
    goldGain: ['골드 획득', 'Gold %', '%'],
    expGain: ['경험치', 'EXP %', '%'],
    magicFind: ['매직 발견', 'MF %', '%'],
    cooldownReduction: ['쿨타임 감소', 'CDR', '%'],
    lifesteal: ['생명력 흡수', 'Lifesteal', '%'],
  };
  const [ko, en, unit] = labels[stat];
  return `${isKo ? ko : en} +${v}${unit}`;
}
