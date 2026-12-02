export type TowerLang = 'ko' | 'en';

export type HeroId = 'warrior' | 'wizard' | 'brawler' | 'hunter';

export type ElementType = 'physical' | 'fire' | 'ice' | 'lightning' | 'light' | 'dark';

export type EquipSlot =
  | 'weapon'
  | 'offhand'
  | 'helmet'
  | 'armor'
  | 'gloves'
  | 'boots'
  | 'ring'
  | 'amulet';

export type ItemRarity = 'common' | 'magic' | 'rare' | 'legendary';

export type RuneId = 'ruby' | 'sapphire' | 'topaz' | 'emerald' | 'amethyst' | 'diamond' | 'chaos';

export type StatKey =
  | 'maxHp'
  | 'maxMp'
  | 'attackPower'
  | 'attackSpeed'
  | 'critChance'
  | 'critDamage'
  | 'moveSpeed'
  | 'armor'
  | 'hpRegen'
  | 'mpRegen'
  | 'goldGain'
  | 'expGain'
  | 'magicFind'
  | 'pickupRange'
  | 'cooldownReduction'
  | 'lifesteal'
  | 'str'
  | 'dex'
  | 'int'
  | 'vit';

export interface ItemAffix {
  stat: StatKey;
  value: number;
  isPercent?: boolean;
}

export interface LegendaryPower {
  id: string;
  nameKo: string;
  nameEn: string;
  descKo: string;
  descEn: string;
  effectKey:
    | 'extra_projectile'
    | 'crit_heal'
    | 'blood_magic'
    | 'damage_reduction'
    | 'chain_split'
    | 'phoenix_cdr'
    | 'frost_nova_on_hit'
    | 'lightning_storm'
    | 'soul_harvest'
    | 'execute_boss'
    | 'gold_surge'
    | 'berserk_fury';
  value: number;
}

export interface EquipItem {
  uid: string;
  baseId: string;
  slot: EquipSlot;
  rarity: ItemRarity;
  level: number;
  enhanceLevel: number;
  nameKo: string;
  nameEn: string;
  iconKey: string;
  baseStat: ItemAffix;
  affixes: ItemAffix[];
  sockets: number;
  socketedRunes: RuneId[];
  legendaryPower?: LegendaryPower;
  sellValue: number;
}

export interface RuneDef {
  id: RuneId;
  nameKo: string;
  nameEn: string;
  descKo: string;
  descEn: string;
  color: string;
  iconKey: string;
  stat: StatKey;
  value: number;
  isPercent?: boolean;
}

export interface HearthNodeDef {
  id: string;
  tier: number;
  nameKo: string;
  nameEn: string;
  descKo: string;
  descEn: string;
  maxLevel: number;
  costBase: number;
  stat: StatKey;
  valuePerLevel: number;
  isPercent?: boolean;
  requires?: string;
}

export interface HeroDef {
  id: HeroId;
  nameKo: string;
  nameEn: string;
  titleKo: string;
  titleEn: string;
  descKo: string;
  descEn: string;
  iconKey: string;
  color: string;
  accentColor: string;
  mainStat: 'str' | 'int' | 'dex';
  unlockFloor: number;
  unlockSouls: number;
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
    str: number;
    dex: number;
    int: number;
    vit: number;
  };
  primaryAttack: {
    nameKo: string;
    nameEn: string;
    element: ElementType;
    range: number;
    cooldown: number;
    arcDeg: number;
    projectile: boolean;
  };
  dashNameKo: string;
  dashNameEn: string;
  hearthNodes: HearthNodeDef[];
}

export interface ActiveSkillDef {
  id: string; // e.g. 'Skill1101'
  numId: number; // 1101
  element: ElementType;
  nameKo: string;
  nameEn: string;
  descKo: string;
  descEn: string;
  iconKey: string;
  maxLevel: number;
  baseDamage: number;
  baseCooldown: number;
  mpCost: number;
  baseRadius: number;
  color: string;
  behavior:
    | 'dagger'
    | 'hammer_orbit'
    | 'rage_rock'
    | 'spin_cutter'
    | 'dragon_breath'
    | 'meteor'
    | 'fireball'
    | 'phoenix'
    | 'ice_arrow'
    | 'icicle_rain'
    | 'ice_ball'
    | 'blizzard'
    | 'lightning_ball'
    | 'lightning_totem'
    | 'chain_lightning'
    | 'lightning_spark'
    | 'beam_cross'
    | 'rage_light'
    | 'sanctuary'
    | 'holy_light'
    | 'death_curse'
    | 'summon_reaper'
    | 'dark_tornado'
    | 'dead_swamp';
}

export interface PassiveSkillDef {
  id: string;
  nameKo: string;
  nameEn: string;
  descKo: string;
  descEn: string;
  iconKey: string;
  maxLevel: number;
  stat: StatKey;
  valuePerLevel: number;
  isPercent?: boolean;
}

export interface BossDef {
  id: string;
  nameKo: string;
  nameEn: string;
  titleKo: string;
  titleEn: string;
  hpMultiplier: number;
  damageMultiplier: number;
  speed: number;
  radius: number;
  color: string;
  accentColor: string;
  patterns: ('slam' | 'fire_breath' | 'lava_floor' | 'poison_gas' | 'nightmare_slash' | 'ice_beam' | 'blizzard' | 'lightning_spear' | 'storm_barrier')[];
}

export interface FloorDef {
  floor: number;
  act: number;
  actNameKo: string;
  actNameEn: string;
  nameKo: string;
  nameEn: string;
  durationSec: number; // Wave duration before Boss / Floor Clear
  recommendedPower: number;
  monsterLevel: number;
  hpScale: number;
  dmgScale: number;
  chaosMoveSpeedRate?: number;
  allResHandicap?: number;
  goldMult: number;
  dropLvMin: number;
  dropLvMax: number;
  bgmKey: string;
  theme: {
    floorBg: string;
    tileLine: string;
    fogColor: string;
    accent: string;
    hazardType: 'crypt' | 'inferno' | 'swamp' | 'nightmare' | 'frost' | 'storm';
  };
  boss?: BossDef;
  isChaos?: boolean;
}

export type AltarStatKey =
  | 'vitality'
  | 'might'
  | 'haste'
  | 'precision'
  | 'ferocity'
  | 'fortitude'
  | 'swiftness'
  | 'greed'
  | 'wisdom'
  | 'fortune';

export interface AltarUpgradeDef {
  id: AltarStatKey;
  nameKo: string;
  nameEn: string;
  descKo: string;
  descEn: string;
  stat: StatKey;
  perLevel: number;
  isPercent?: boolean;
  maxLevel: number;
  baseCost: number;
  costGrowth: number;
}

export interface TowerSaveData {
  version: number;
  selectedHero: HeroId;
  unlockedHeroes: HeroId[];
  highestClearedFloor: number; // 0..18
  selectedFloor: number; // 1..18
  chaosUnlocked: boolean;
  chaosLevel: number;
  gold: number;
  souls: number;
  gemDust: number;
  chaosCoins: number;
  altarLevels: Record<AltarStatKey, number>;
  hearthLevels: Record<HeroId, Record<string, number>>;
  equipped: Partial<Record<EquipSlot, EquipItem>>;
  inventory: EquipItem[];
  runes: Record<RuneId, number>;
  shopItems: EquipItem[];
  shopRefreshCount: number;
  autoSalvageRarity: 'none' | 'common' | 'magic';
  settings: {
    bgmVolume: number;
    sfxVolume: number;
    muted: boolean;
    autoAim: boolean;
    showDamageNumbers: boolean;
    screenShake: boolean;
    quality?: 'auto' | 'high' | 'low';
  };
  stats: {
    totalRuns: number;
    totalKills: number;
    totalBossKills: number;
    totalLegendaries: number;
    bestFloor: number;
  };
}

export interface RunResultSummary {
  victory: boolean;
  floor: number;
  isChaos: boolean;
  chaosLevel: number;
  durationSec: number;
  kills: number;
  eliteKills: number;
  bossKilled: boolean;
  levelReached: number;
  goldEarned: number;
  soulsEarned: number;
  gemDustEarned: number;
  itemsDropped: EquipItem[];
  runesDropped: RuneId[];
  skillDps: Array<{
    skillId: string;
    nameKo: string;
    nameEn: string;
    totalDamage: number;
    element: ElementType;
    level: number;
  }>;
}
