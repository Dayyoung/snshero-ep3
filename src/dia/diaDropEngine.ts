import {
  DIA_D2_BASES,
  DIA_D2_BASE_MAP,
  DIA_RARITY_STYLE,
  mergeDiaStats,
  type DiaBaseSubtype,
  type DiaD2BaseDef,
  type DiaEquipItem,
  type DiaItemRarity,
  type DiaItemStats,
} from './diaItemsData';
import {
  DIA_D2_GEMS,
  DIA_D2_POTIONS,
  DIA_D2_POTION_MAP,
  DIA_D2_RUNES,
  DIA_D2_RUNE_MAP,
  rollAuthenticD2RuneCascade,
  type DiaGemGrade,
} from './diaD2ConsumablesAndRunes';
import {
  ALL_DIA_SET_PIECES,
  DIA_D2_RUNEWORDS,
  DIA_D2_SETS,
  DIA_D2_UNIQUES,
  getSocketStatsForTargetSlot,
  recomputeSocketedItem,
  type DiaD2SetPieceDef,
  type DiaD2UniqueDef,
} from './diaD2UniquesSetsRunewords';
import type { DiaActBossSpec } from './diaActBossConfig';

/* ============================================================================
 * 1. UNIFIED GROUND DROP PAYLOAD (FIELD + TOWER/ARENA + CHESTS + /drop CMD)
 * ========================================================================== */

export type DiaDropKind = 'equip' | 'rune' | 'gem' | 'potion' | 'gold';

export interface DiaDropPayload {
  uid: string;
  kind: DiaDropKind;
  labelKo: string;
  labelEn: string;
  iconUrl: string;
  groundColor: string;
  beamColor: string;
  visualTier: 'normal' | 'magic' | 'rare' | 'set' | 'unique' | 'rune' | 'gem' | 'potion';
  item?: DiaEquipItem;
  runeId?: string;
  gemId?: string;
  potionId?: string;
  goldAmount?: number;
}

export type DiaMonsterArchetype =
  | 'normal_h2h'
  | 'wraith_ghost'
  | 'hell_bovine'
  | 'unique_elite'
  | 'act_boss'
  | 'chest';

interface DiaTcArchetypeConfig {
  picks: number;
  maxDrops: number;
  noDrop: number;
  gold: number;
  equip: number;
  junk: number;
  good: number;
  qualityFactor: number; // Out of 1024 (ItemRatio.txt boss/unique boost)
  extraPotionPicks?: number;
}

/**
 * Authentic Diablo II: Resurrected `TreasureClassEx.txt` Monster Archetypes
 */
export const DIA_TC_ARCHETYPES: Record<DiaMonsterArchetype, DiaTcArchetypeConfig> = {
  normal_h2h: {
    picks: 1,
    maxDrops: 1,
    noDrop: 160,
    gold: 21,
    equip: 10,
    junk: 7,
    good: 2,
    qualityFactor: 0,
  },
  wraith_ghost: {
    picks: 1,
    maxDrops: 1,
    noDrop: 110,
    gold: 21,
    equip: 0, // Ghosts cannot drop weapons/armor -> concentrated Rune/Charm/Gem source!
    junk: 2,
    good: 4,
    qualityFactor: 0,
  },
  hell_bovine: {
    picks: 1,
    maxDrops: 1,
    noDrop: 150,
    gold: 19,
    equip: 11,
    junk: 7,
    good: 3,
    qualityFactor: 0,
  },
  unique_elite: {
    picks: 1,
    maxDrops: 2,
    noDrop: 0,
    gold: 0,
    equip: 52,
    junk: 0,
    good: 6,
    qualityFactor: 420,
    extraPotionPicks: 1,
  },
  act_boss: {
    picks: 6,
    maxDrops: 5,
    noDrop: 15,
    gold: 5,
    equip: 52,
    junk: 2,
    good: 3,
    qualityFactor: 680,
  },
  chest: {
    picks: 3,
    maxDrops: 2,
    noDrop: 38,
    gold: 22,
    equip: 24,
    junk: 10,
    good: 4,
    qualityFactor: 120,
  },
};

/**
 * Authentic Diablo II Monster Level (`mlvl`) from Act/Episode + Difficulty (Reincarnation):
 * - Normal (0): mlvl 1..45
 * - Nightmare (1): mlvl 45..73
 * - Hell (2+): mlvl 70..99
 */
export function computeAuthenticD2Mlvl(episode: number, reincarnation = 0): number {
  const ep = Math.max(1, Math.min(40, Math.floor(episode || 1)));
  const reinc = Math.max(0, Math.floor(reincarnation || 0));
  if (reinc <= 0) {
    return Math.max(1, Math.min(45, 1 + Math.round((ep - 1) * 1.1)));
  }
  if (reinc === 1) {
    return Math.max(45, Math.min(73, 45 + Math.round((ep - 1) * 0.72)));
  }
  return Math.max(70, Math.min(99, 70 + Math.round((ep - 1) * 0.74)));
}

/**
 * Difficulty-capped `Runes 1..17` TreasureClass limit:
 * - Normal (0): <= TC 6 (El #1 .. Amn #11 / Sol #12, zero High Runes)
 * - Nightmare (1): <= TC 11 (up to Pul #21 / Um #22)
 * - Hell (2+): up to TC 17 (Zod #33 requires mlvl >= 80)
 */
export function getMaxRuneTcForDifficulty(mlvl: number, reincarnation = 0): number {
  const cleanMlvl = Math.max(1, Math.min(99, Math.floor(mlvl || 1)));
  const reinc = Math.max(0, Math.floor(reincarnation || 0));
  if (reinc <= 0) {
    return Math.min(6, Math.max(1, Math.ceil(cleanMlvl / 8)));
  }
  if (reinc === 1) {
    return Math.min(11, Math.max(5, Math.ceil(cleanMlvl / 7)));
  }
  if (cleanMlvl >= 80) {
    return 17;
  }
  return Math.min(16, Math.max(11, Math.ceil(cleanMlvl / 5)));
}

/**
 * Exact Diablo II `NoDrop` scaling formula from `TreasureClassEx.txt` for `/players 1..8`.
 * Unpartied/simulated `/players X` exponent: `N = Math.max(1, Math.floor(1 + (playersCount - 1) / 2))`
 * -> `/p1-2 = 1`, `/p3-4 = 2`, `/p5-6 = 3`, `/p7-8 = 4`.
 */
export function computeAdjustedNoDrop(
  baseNoDrop: number,
  probSum: number,
  playersCount: number,
): number {
  if (baseNoDrop <= 0 || probSum <= 0) return 0;
  const clampedP = Math.max(1, Math.min(8, Math.floor(playersCount || 1)));
  const n = Math.max(1, Math.floor(1 + (clampedP - 1) / 2));
  if (n <= 1) return baseNoDrop;
  const ndRatio = baseNoDrop / (baseNoDrop + probSum);
  const ndPow = Math.pow(ndRatio, n);
  if (ndPow >= 0.999999) return baseNoDrop;
  return Math.floor((ndPow / (1 - ndPow)) * probSum);
}

/* ============================================================================
 * 2. AUTHENTIC MAGIC & RARE AFFIX TABLES + 2-PART RARE NAMES
 * ========================================================================== */

interface DiaAffixDef {
  id: string;
  group: string;
  alvl: number;
  reqLv: number;
  ko: string;
  en: string;
  rareOk: boolean;
  allowed:
    | 'weapon'
    | 'weapon_gloves'
    | 'armor_shield_helm'
    | 'armor_belt'
    | 'boots_circlet'
    | 'caster_fcr_10'
    | 'caster_fcr_20'
    | 'skills_amul_circ_staff'
    | 'gear'
    | 'jewelry_charm'
    | 'socketable_gear'
    | 'all';
  sockets?: number;
  stats: DiaItemStats;
}

const PREFIX_POOL: DiaAffixDef[] = [
  { id: 'p_rugged', group: 'def_pct', alvl: 1, reqLv: 1, ko: '튼튼한', en: 'Sturdy', rareOk: true, allowed: 'armor_shield_helm', stats: { edefPct: 25, def: 12 } },
  { id: 'p_godly', group: 'def_pct', alvl: 45, reqLv: 38, ko: '신성한', en: 'Godly', rareOk: true, allowed: 'armor_shield_helm', stats: { edefPct: 165, def: 45 } },
  { id: 'p_sharp', group: 'dmg_ar', alvl: 5, reqLv: 4, ko: '예리한', en: 'Sharp', rareOk: true, allowed: 'weapon', stats: { edPct: 30, ar: 45, atk: 8 } },
  { id: 'p_kings', group: 'dmg_ar', alvl: 36, reqLv: 28, ko: '국왕의', en: "King's", rareOk: true, allowed: 'weapon', stats: { edPct: 95, ar: 135, atk: 22 } },
  { id: 'p_cruel', group: 'ed_pure', alvl: 56, reqLv: 48, ko: '잔인한', en: 'Cruel', rareOk: true, allowed: 'weapon', stats: { edPct: 265, atk: 42 } },
  { id: 'p_grandmasters', group: 'dmg_ar', alvl: 69, reqLv: 61, ko: '달인의', en: "Grandmaster's", rareOk: false, allowed: 'weapon', stats: { edPct: 185, ar: 275, atk: 36 } },
  { id: 'p_crimson', group: 'fres', alvl: 5, reqLv: 3, ko: '진홍빛', en: 'Crimson', rareOk: true, allowed: 'all', stats: { fireRes: 14 } },
  { id: 'p_ruby', group: 'fres', alvl: 25, reqLv: 18, ko: '루비빛', en: 'Ruby', rareOk: true, allowed: 'all', stats: { fireRes: 34 } },
  { id: 'p_sapphire', group: 'cres', alvl: 25, reqLv: 18, ko: '사파이어빛', en: 'Sapphire', rareOk: true, allowed: 'all', stats: { coldRes: 34 } },
  { id: 'p_coral', group: 'lres', alvl: 25, reqLv: 18, ko: '산호빛', en: 'Coral', rareOk: true, allowed: 'all', stats: { lightRes: 34 } },
  { id: 'p_emerald', group: 'pres', alvl: 25, reqLv: 18, ko: '에메랄드빛', en: 'Emerald', rareOk: true, allowed: 'all', stats: { poisonRes: 34 } },
  { id: 'p_prismatic', group: 'allres', alvl: 39, reqLv: 31, ko: '프리즘의', en: 'Prismatic', rareOk: true, allowed: 'all', stats: { allRes: 18 } },
  { id: 'p_chromatic', group: 'allres', alvl: 55, reqLv: 42, ko: '오색의', en: 'Chromatic', rareOk: false, allowed: 'all', stats: { allRes: 28 } },
  { id: 'p_serpents', group: 'mana', alvl: 15, reqLv: 10, ko: '독사의', en: "Serpent's", rareOk: true, allowed: 'all', stats: { mp: 30 } },
  { id: 'p_bahamuts', group: 'mana', alvl: 45, reqLv: 37, ko: '바하무트의', en: "Bahamut's", rareOk: false, allowed: 'all', stats: { mp: 105 } },
  { id: 'p_archangels', group: 'skills', alvl: 90, reqLv: 67, ko: '대천사의', en: "Arch-Angel's", rareOk: true, allowed: 'skills_amul_circ_staff', stats: { allSkills: 2, spellPct: 18 } },
  { id: 'p_fortuitous', group: 'mf_pre', alvl: 12, reqLv: 8, ko: '우연의', en: 'Fortuitous', rareOk: false, allowed: 'jewelry_charm', stats: { mfPct: 14 } },
  { id: 'p_triumphant', group: 'maek', alvl: 3, reqLv: 2, ko: '승리의', en: 'Triumphant', rareOk: true, allowed: 'all', stats: { maek: 1 } },
  { id: 'p_victorious', group: 'maek', alvl: 17, reqLv: 12, ko: '개선의', en: 'Victorious', rareOk: true, allowed: 'all', stats: { maek: 3 } },
  // Authentic Socket Prefixes (Mechanic's / Artisan's / Jeweler's)
  { id: 'p_mechanics', group: 'sockets', alvl: 10, reqLv: 7, ko: '기계공의', en: "Mechanic's", rareOk: true, allowed: 'socketable_gear', sockets: 2, stats: {} },
  { id: 'p_artisans', group: 'sockets', alvl: 33, reqLv: 25, ko: '장인의', en: "Artisan's", rareOk: false, allowed: 'socketable_gear', sockets: 3, stats: {} },
  { id: 'p_jewelers', group: 'sockets', alvl: 55, reqLv: 47, ko: '보석공의', en: "Jeweler's", rareOk: false, allowed: 'socketable_gear', sockets: 4, stats: {} },
];

const SUFFIX_POOL: DiaAffixDef[] = [
  { id: 's_strength', group: 'str', alvl: 1, reqLv: 1, ko: '힘의', en: 'of Strength', rareOk: true, allowed: 'all', stats: { str: 5 } },
  { id: 's_titan', group: 'str', alvl: 58, reqLv: 50, ko: '거인의', en: 'of the Titan', rareOk: true, allowed: 'all', stats: { str: 19 } },
  { id: 's_dexterity', group: 'dex', alvl: 1, reqLv: 1, ko: '민첩의', en: 'of Dexterity', rareOk: true, allowed: 'all', stats: { dex: 5 } },
  { id: 's_precision', group: 'dex', alvl: 48, reqLv: 38, ko: '정밀함의', en: 'of Precision', rareOk: true, allowed: 'all', stats: { dex: 15 } },
  { id: 's_jackal', group: 'life', alvl: 1, reqLv: 1, ko: '자칼의', en: 'of the Jackal', rareOk: true, allowed: 'all', stats: { hp: 12 } },
  { id: 's_colossus', group: 'life', alvl: 30, reqLv: 22, ko: '거상의', en: 'of the Colossus', rareOk: true, allowed: 'all', stats: { hp: 48 } },
  { id: 's_vita', group: 'life', alvl: 50, reqLv: 39, ko: '생명의', en: 'of Vita', rareOk: false, allowed: 'all', stats: { hp: 80 } },
  { id: 's_alacrity', group: 'ias', alvl: 25, reqLv: 17, ko: '민첩성의', en: 'of Alacrity', rareOk: true, allowed: 'weapon_gloves', stats: { iasPct: 20 } },
  { id: 's_quickness', group: 'ias', alvl: 46, reqLv: 38, ko: '신속의', en: 'of Quickness', rareOk: false, allowed: 'weapon', stats: { iasPct: 40 } },
  { id: 's_apprentice', group: 'fcr', alvl: 5, reqLv: 3, ko: '수습생의', en: 'of the Apprentice', rareOk: true, allowed: 'caster_fcr_10', stats: { fcrPct: 10, spellPct: 8 } },
  { id: 's_magus', group: 'fcr', alvl: 29, reqLv: 21, ko: '마도사의', en: 'of the Magus', rareOk: true, allowed: 'caster_fcr_20', stats: { fcrPct: 20, spellPct: 16 } },
  { id: 's_pacing', group: 'frw', alvl: 8, reqLv: 5, ko: '걸음걸이의', en: 'of Pacing', rareOk: true, allowed: 'boots_circlet', stats: { frwPct: 15 } },
  { id: 's_haste', group: 'frw', alvl: 22, reqLv: 16, ko: '가속의', en: 'of Haste', rareOk: true, allowed: 'boots_circlet', stats: { frwPct: 30 } },
  { id: 's_balance', group: 'fhr', alvl: 10, reqLv: 6, ko: '균형의', en: 'of Balance', rareOk: true, allowed: 'all', stats: { fhrPct: 15 } },
  { id: 's_stability', group: 'fhr', alvl: 18, reqLv: 13, ko: '안정의', en: 'of Stability', rareOk: true, allowed: 'armor_belt', stats: { fhrPct: 24 } },
  { id: 's_leech_minor', group: 'll', alvl: 4, reqLv: 3, ko: '흡혈의', en: 'of Vampirism', rareOk: true, allowed: 'weapon', stats: { lifeStealPct: 4 } },
  { id: 's_leech', group: 'll', alvl: 14, reqLv: 10, ko: '거머리의', en: 'of the Leech', rareOk: true, allowed: 'all', stats: { lifeStealPct: 6 } },
  { id: 's_locust', group: 'll', alvl: 45, reqLv: 35, ko: '메뚜기의', en: 'of the Locust', rareOk: true, allowed: 'weapon', stats: { lifeStealPct: 9 } },
  { id: 's_bat', group: 'ml', alvl: 15, reqLv: 11, ko: '박쥐의', en: 'of the Bat', rareOk: true, allowed: 'all', stats: { manaStealPct: 5 } },
  { id: 's_reaping_laek', group: 'laek', alvl: 3, reqLv: 2, ko: '처생의', en: 'of Reaping', rareOk: true, allowed: 'all', stats: { laek: 3 } },
  { id: 's_siphoning_laek', group: 'laek', alvl: 20, reqLv: 15, ko: '포식의', en: 'of Siphoning', rareOk: true, allowed: 'all', stats: { laek: 7 } },
  { id: 's_undying_laek', group: 'laek', alvl: 44, reqLv: 35, ko: '불멸 처생의', en: 'of Undying', rareOk: true, allowed: 'all', stats: { laek: 12 } },
  { id: 's_chance', group: 'mf', alvl: 12, reqLv: 9, ko: '기회의', en: 'of Chance', rareOk: true, allowed: 'all', stats: { mfPct: 15 } },
  { id: 's_fortune', group: 'mf', alvl: 28, reqLv: 19, ko: '행운의', en: 'of Fortune', rareOk: true, allowed: 'all', stats: { mfPct: 25 } },
  { id: 's_luck', group: 'mf', alvl: 42, reqLv: 31, ko: '행운아의', en: 'of Luck', rareOk: false, allowed: 'all', stats: { mfPct: 35 } },
  { id: 's_greed', group: 'gf', alvl: 10, reqLv: 6, ko: '탐욕의', en: 'of Greed', rareOk: true, allowed: 'all', stats: { gfPct: 45 } },
  { id: 's_slaughter', group: 'maxdmg', alvl: 22, reqLv: 18, ko: '도살의', en: 'of Slaughter', rareOk: true, allowed: 'weapon', stats: { atk: 18, critPct: 6 } },
  { id: 's_ages', group: 'indes', alvl: 50, reqLv: 42, ko: '세월의', en: 'of Ages', rareOk: true, allowed: 'gear', stats: { indestructible: true } },
];

const RARE_FIRST_WORDS: ReadonlyArray<[string, string]> = [
  ['폭풍', 'Storm'],
  ['파멸', 'Doom'],
  ['피의', 'Blood'],
  ['영혼', 'Soul'],
  ['어둠', 'Shadow'],
  ['까마귀', 'Raven'],
  ['해골', 'Bone'],
  ['공포', 'Dread'],
  ['룬', 'Rune'],
  ['독사', 'Viper'],
  ['망령', 'Wraith'],
  ['악마', 'Demon'],
];

const RARE_SECOND_BY_SLOT: Record<string, ReadonlyArray<[string, string]>> = {
  weapon: [
    ['송곳니', 'Fang'],
    ['갈퀴', 'Razor'],
    ['파괴자', 'Bane'],
    ['쐐기', 'Spike'],
    ['절단기', 'Cleaver'],
  ],
  offhand: [
    ['방벽', 'Aegis'],
    ['수호', 'Ward'],
    ['문장', 'Crest'],
    ['성채', 'Bastion'],
  ],
  helm: [
    ['관모', 'Brow'],
    ['두건', 'Cowl'],
    ['왕관', 'Circlet'],
    ['뿔', 'Horn'],
  ],
  armor: [
    ['갑주', 'Carapace'],
    ['수의', 'Shroud'],
    ['비늘', 'Hide'],
    ['외투', 'Mantle'],
  ],
  gloves: [
    ['손아귀', 'Grasp'],
    ['손길', 'Touch'],
    ['주먹', 'Knuckle'],
  ],
  belt: [
    ['매듭', ' Buckle'],
    ['사슬띠', 'Cord'],
    ['고리띠', ' Lock'],
  ],
  boots: [
    ['발걸음', 'Tread'],
    ['질주', 'Spur'],
    ['추적자', 'Track'],
  ],
  ring1: [
    ['고리', 'Loop'],
    ['나선', 'Gyre'],
    ['손가락', 'Turn'],
    ['인장', 'Band'],
  ],
  amulet: [
    ['올가미', 'Noose'],
    ['부적', 'Talisman'],
    ['목걸이', 'Collar'],
    ['심장', 'Heart'],
  ],
};

function isAffixAllowedForBase(aff: DiaAffixDef, base: DiaD2BaseDef, forRare: boolean): boolean {
  if (forRare && !aff.rareOk) return false;
  if (aff.sockets && base.maxSockets <= 0) return false;
  if (aff.allowed === 'all') return true;
  if (aff.allowed === 'weapon') return base.slot === 'weapon';
  if (aff.allowed === 'weapon_gloves') return base.slot === 'weapon' || base.slot === 'gloves';
  if (aff.allowed === 'armor_shield_helm') {
    return base.slot === 'armor' || base.slot === 'offhand' || base.slot === 'helm';
  }
  if (aff.allowed === 'armor_belt') {
    return base.slot === 'armor' || base.slot === 'belt';
  }
  if (aff.allowed === 'boots_circlet') {
    return base.slot === 'boots' || base.subtype === 'circlet';
  }
  if (aff.allowed === 'caster_fcr_10') {
    return (
      base.subtype === 'ring' ||
      base.subtype === 'amulet' ||
      base.subtype === 'circlet' ||
      base.subtype === 'staff' ||
      base.subtype === 'wand' ||
      base.subtype === 'orb'
    );
  }
  if (aff.allowed === 'caster_fcr_20') {
    return (
      base.subtype === 'circlet' ||
      base.subtype === 'staff' ||
      base.subtype === 'wand' ||
      base.subtype === 'orb'
    );
  }
  if (aff.allowed === 'skills_amul_circ_staff') {
    return base.subtype === 'amulet' || base.subtype === 'circlet' || base.subtype === 'staff';
  }
  if (aff.allowed === 'socketable_gear') {
    return base.maxSockets > 0 && base.category === 'equip';
  }
  if (aff.allowed === 'gear') {
    return base.category === 'equip' && base.subtype !== 'ring' && base.subtype !== 'amulet';
  }
  if (aff.allowed === 'jewelry_charm') {
    return (
      base.subtype === 'ring' ||
      base.subtype === 'amulet' ||
      base.category === 'charm' ||
      base.category === 'jewel'
    );
  }
  return true;
}

/* ============================================================================
 * 3. AUTHENTIC SOCKET COUNT CLAMP & ITEMRATIO.TXT QUALITY ROLL
 * ========================================================================== */

/**
 * Exact Diablo II `alvl` (Affix Level) formula including Circlet/Tiara/Diadem `magic_lvl`.
 */
export function computeD2AffixLevel(ilvl: number, qlvl: number, subtype?: DiaBaseSubtype): number {
  const clampedIlvl = Math.max(1, Math.min(99, Math.floor(ilvl || 1)));
  const clampedQlvl = Math.max(1, Math.min(99, Math.floor(qlvl || 1)));
  const effLvl = Math.max(clampedIlvl, clampedQlvl);
  const magicLvl =
    subtype === 'circlet'
      ? 3 // Note: caller bases differentiate circlet/tiara/diadem by qlvl if needed; use baseId-less safe bonus
      : 0;
  if (magicLvl > 0) {
    return Math.min(99, effLvl + magicLvl);
  }
  const alvl =
    effLvl < 99 - Math.floor(clampedQlvl / 2)
      ? effLvl - Math.floor(clampedQlvl / 2)
      : 2 * effLvl - 99;
  return Math.max(1, Math.min(99, alvl));
}

function getBaseMagicLvlBonus(base: DiaD2BaseDef): number {
  if (base.id === 'diadem') return 18;
  if (base.id === 'tiara') return 13;
  if (base.id === 'circlet') return 3;
  return 0;
}

/**
 * Authentic Diablo II ilvl-based socket cap from `ItemTypes.txt`!
 */
export function getMaxSocketsForBaseAtIlvl(base: DiaD2BaseDef, ilvl: number): number {
  if (base.maxSockets <= 0) return 0;
  let ilvlCap = 6;
  if (ilvl <= 25) {
    if (base.slot === 'helm' || base.subtype === 'wand' || base.subtype === 'dagger') ilvlCap = 2;
    else ilvlCap = 3;
  } else if (ilvl <= 40) {
    if (base.slot === 'helm') ilvlCap = 3;
    else ilvlCap = 4;
  }
  return Math.min(base.maxSockets, ilvlCap);
}

/**
 * Authentic `ItemRatio.txt` Diminishing Returns Magic Find Formula
 */
export function computeEffectiveMf(mf: number): {
  unique: number;
  set: number;
  rare: number;
  magic: number;
} {
  const cleanMf = Math.max(0, Math.floor(mf || 0));
  return {
    unique: Math.floor((cleanMf * 250) / (cleanMf + 250)),
    set: Math.floor((cleanMf * 500) / (cleanMf + 500)),
    rare: Math.floor((cleanMf * 600) / (cleanMf + 600)),
    magic: cleanMf,
  };
}

function rollSingleQualityStep(
  ilvl: number,
  qlvl: number,
  base: number,
  divisor: number,
  minChance: number,
  effectiveMf: number,
  qualityFactor: number,
  rng: () => number,
): boolean {
  let chance = (base - Math.floor((ilvl - qlvl) / divisor)) * 128;
  chance = Math.floor((chance * 100) / (100 + effectiveMf));
  chance = Math.max(minChance, chance);
  const finalChance = Math.max(128, chance - Math.floor((chance * qualityFactor) / 1024));
  return rng() * finalChance < 128;
}

export function rollAuthenticItemQuality(
  baseDef: DiaD2BaseDef,
  ilvl: number,
  mf: number,
  qualityFactor: number,
  rng = Math.random,
): 'unique' | 'set' | 'rare' | 'magic' | 'superior' | 'normal' | 'low' {
  const eff = computeEffectiveMf(mf);
  const isCls = Boolean(baseDef.isClassSpecific);
  const isUber = baseDef.tier === 'exceptional' || baseDef.tier === 'elite';
  const isJewelry = baseDef.subtype === 'ring' || baseDef.subtype === 'amulet' || baseDef.category === 'jewel';
  const isCharm = baseDef.category === 'charm';

  // 1. Unique Check (Exact D2R 3.4.95032 ItemRatio.txt Ver=1: Standard/Uber=400/1/6400, ClassSpecific=240/3/6400)
  if (
    rollSingleQualityStep(
      ilvl,
      baseDef.qlvl,
      isCls ? 240 : 400,
      isCls ? 3 : 1,
      6400,
      eff.unique,
      qualityFactor,
      rng,
    )
  ) {
    return 'unique';
  }

  // 2. Set Check (Charms & Jewels have no Set variants in D2)
  if (
    !isCharm &&
    baseDef.category !== 'jewel' &&
    rollSingleQualityStep(
      ilvl,
      baseDef.qlvl,
      isCls ? 120 : 160,
      isCls ? 3 : 2,
      5600,
      eff.set,
      qualityFactor,
      rng,
    )
  ) {
    return 'set';
  }

  // 3. Rare Check (Charms cannot roll Rare in D2: only Magic or Unique!)
  if (
    !isCharm &&
    rollSingleQualityStep(
      ilvl,
      baseDef.qlvl,
      isCls ? 80 : 100,
      isCls ? 3 : 2,
      3200,
      eff.rare,
      qualityFactor,
      rng,
    )
  ) {
    return 'rare';
  }

  // 4. Magic Check (Jewelry, Jewels & Charms are ALWAYS at least Magic in D2!)
  if (
    isJewelry ||
    isCharm ||
    rollSingleQualityStep(
      ilvl,
      baseDef.qlvl,
      isCls ? 17 : 34,
      isCls ? 6 : 3,
      192,
      eff.magic,
      qualityFactor,
      rng,
    )
  ) {
    return 'magic';
  }

  // 5. Superior Check
  if (rollSingleQualityStep(ilvl, baseDef.qlvl, isCls ? 9 : 12, 8, 0, 0, qualityFactor, rng)) {
    return 'superior';
  }

  // 6. Normal vs Low Quality (Exact D2R 3.4.95032 ItemRatio.txt Ver=1: Uber=1/1, Normal=2/2)
  if (rollSingleQualityStep(ilvl, baseDef.qlvl, isUber ? 1 : 2, isUber ? 1 : 2, 0, 0, 0, rng)) {
    return 'normal';
  }
  return 'low';
}

/* ============================================================================
 * 4. FULL DIABLO II ITEM INSTANCE BUILDER (Normal/Eth/Socket/Magic/Rare/Set/Unique)
 * ========================================================================== */

function rollBaseIntrinsicStats(base: DiaD2BaseDef, ethereal: boolean, rng = Math.random): DiaItemStats {
  const st: DiaItemStats = {};
  const ethMult = ethereal ? 1.5 : 1.0; // Authentic D2 +50% Base Weapon Damage & +50% Base Armor Defense!
  if (base.baseAtk) {
    // Authentic D2: weapon base min-max is fixed per base type; store deterministic midpoint in `atk` so +flat damage affixes compute cleanly.
    const avg = (base.baseAtk[0] + base.baseAtk[1]) / 2;
    st.atk = Math.max(1, Math.floor(avg * ethMult));
  }
  if (base.baseRanged) {
    const avg = (base.baseRanged[0] + base.baseRanged[1]) / 2;
    st.rangedAtk = Math.max(1, Math.floor(avg * ethMult));
  }
  if (base.baseSpellPct) {
    st.spellPct = base.baseSpellPct;
  }
  if (base.baseDef) {
    // Authentic D2R armor defense roll: uniform integer in [minac, maxac] (Eth applies floor(val * 1.5))
    const span = Math.max(0, base.baseDef[1] - base.baseDef[0]);
    const rolled = base.baseDef[0] + Math.floor(rng() * (span + 1));
    st.def = Math.max(1, Math.floor(rolled * ethMult));
  }
  if (base.baseBlockPct) {
    st.blockPct = base.baseBlockPct;
  }
  return st;
}

export function buildDiaD2EquipInstance(
  base: DiaD2BaseDef,
  ilvl: number,
  requestedQuality: 'unique' | 'set' | 'rare' | 'magic' | 'superior' | 'normal' | 'low',
  options?: {
    forceEthereal?: boolean;
    allowEthereal?: boolean;
    forceSockets?: number;
    specificUnique?: DiaD2UniqueDef;
    specificSetPiece?: DiaD2SetPieceDef;
  },
  rng = Math.random,
): DiaEquipItem {
  const uid = `dia-d2-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  let quality = requestedQuality;
  let failedNote: 'failed_unique' | 'failed_set' | undefined;

  // Resolve Unique Candidate (strict D2R rule: u.qlvl <= ilvl)
  let chosenUnique: DiaD2UniqueDef | undefined = options?.specificUnique;
  if (quality === 'unique' && !chosenUnique) {
    const pool = DIA_D2_UNIQUES.filter((u) => u.baseId === base.id && u.qlvl <= ilvl);
    if (pool.length > 0) {
      const totalW = pool.reduce((s, u) => s + u.rarityWeight, 0);
      let pick = rng() * totalW;
      chosenUnique = pool[0];
      for (const u of pool) {
        pick -= u.rarityWeight;
        if (pick <= 0) {
          chosenUnique = u;
          break;
        }
      }
    } else {
      // Authentic D2 Failed Unique -> Rare with 3x durability! (Or Magic for Charms)
      quality = base.category === 'charm' ? 'magic' : 'rare';
      failedNote = 'failed_unique';
    }
  }

  // Resolve Set Candidate (strict D2R rule: sp.qlvl <= ilvl)
  let chosenSetPiece: DiaD2SetPieceDef | undefined = options?.specificSetPiece;
  if (quality === 'set' && !chosenSetPiece) {
    const pool = ALL_DIA_SET_PIECES.filter((sp) => sp.baseId === base.id && sp.qlvl <= ilvl);
    if (pool.length > 0) {
      chosenSetPiece = pool[Math.floor(rng() * pool.length)];
    } else {
      // Authentic D2 Failed Set -> Magic with 2x durability!
      quality = 'magic';
      failedNote = 'failed_set';
    }
  }

  // Authentic 5% Ethereal Roll (Never on Set items, Indestructible Uniques, Bows, Phase Blades, Jewelry, Charms, Gambling, or NPC Vendors!)
  let ethereal = false;
  if (options?.allowEthereal !== false && base.canBeEthereal && quality !== 'set') {
    if (chosenUnique?.indestructible) {
      ethereal = false;
    } else if (chosenUnique?.forceEthereal || options?.forceEthereal) {
      ethereal = true;
    } else if (rng() < 0.05) {
      ethereal = true;
    }
  }

  // Note: recomputeSocketedItem() already applies the exact D2R Ethereal (-10 STR / -10 DEX) discount from baseReqStr/baseReqDex.
  const effReqStr = base.reqStr;
  const effReqDex = base.reqDex;

  // Authentic D2R Affix Level (alvl) with Circlet/Tiara/Diadem magic_lvl bonus
  const magicLvlBonus = getBaseMagicLvlBonus(base);
  const maxAlvl =
    magicLvlBonus > 0
      ? Math.min(99, Math.max(ilvl, base.qlvl) + magicLvlBonus)
      : computeD2AffixLevel(ilvl, base.qlvl, base.subtype);

  // Durability (Ethereal = floor(dur / 2) + 1; Failed Unique = 3x; Failed Set = 2x)
  let maxDur = base.durability;
  if (maxDur > 0) {
    if (ethereal) maxDur = Math.floor(maxDur / 2) + 1;
    if (failedNote === 'failed_unique') maxDur *= 3;
    if (failedNote === 'failed_set') maxDur *= 2;
  }

  // 1. UNIQUE ITEM
  if (quality === 'unique' && chosenUnique) {
    const intrinsic = rollBaseIntrinsicStats(base, ethereal, rng);
    const merged = mergeDiaStats(intrinsic, chosenUnique.stats);
    const ethKo = ethereal ? '무형(에테리얼) ' : '';
    const ethEn = ethereal ? 'Ethereal ' : '';
    return recomputeSocketedItem({
      id: uid,
      slot: base.slot,
      itemCategory: base.category,
      rarity: 'unique',
      nameKo: `${ethKo}${chosenUnique.nameKo}`,
      nameEn: `${ethEn}${chosenUnique.nameEn}`,
      baseTypeKo: base.nameKo,
      baseTypeEn: base.nameEn,
      baseId: base.id,
      subtype: base.subtype,
      tier: base.tier,
      qlvl: chosenUnique.qlvl,
      ilvl,
      iconUrl: chosenUnique.iconUrl || base.iconUrl,
      reqLevel: chosenUnique.reqLevel,
      reqStr: effReqStr,
      reqDex: effReqDex,
      reqClass: base.reqClass,
      baseReqStr: effReqStr,
      baseReqDex: effReqDex,
      ethereal,
      durability: chosenUnique.indestructible || maxDur === 0 ? undefined : maxDur,
      maxDurability: chosenUnique.indestructible || maxDur === 0 ? undefined : maxDur,
      maxSockets: options?.forceSockets ?? (chosenUnique.maxSockets || 0),
      socketed: [],
      baseStats: merged,
      stats: merged,
      uniqueId: chosenUnique.id,
    });
  }

  // 2. SET ITEM
  if (quality === 'set' && chosenSetPiece) {
    const intrinsic = rollBaseIntrinsicStats(base, false, rng);
    const merged = mergeDiaStats(intrinsic, chosenSetPiece.stats);
    return recomputeSocketedItem({
      id: uid,
      slot: base.slot,
      itemCategory: base.category,
      rarity: 'set',
      nameKo: chosenSetPiece.nameKo,
      nameEn: chosenSetPiece.nameEn,
      baseTypeKo: base.nameKo,
      baseTypeEn: base.nameEn,
      baseId: base.id,
      subtype: base.subtype,
      tier: base.tier,
      qlvl: chosenSetPiece.qlvl,
      ilvl,
      iconUrl: chosenSetPiece.iconUrl || base.iconUrl,
      reqLevel: chosenSetPiece.reqLevel,
      reqStr: effReqStr,
      reqDex: effReqDex,
      reqClass: base.reqClass,
      baseReqStr: effReqStr,
      baseReqDex: effReqDex,
      ethereal: false,
      durability: maxDur === 0 ? undefined : maxDur,
      maxDurability: maxDur === 0 ? undefined : maxDur,
      maxSockets: chosenSetPiece.maxSockets || 0,
      socketed: [],
      baseStats: merged,
      stats: merged,
      setId: chosenSetPiece.setId,
      setPieceId: chosenSetPiece.pieceId,
    });
  }

  // 3. RARE ITEM (3-6 affixes, max 3 prefixes + 3 suffixes, distinct affix groups + 2-part Rare Name)
  if (quality === 'rare') {
    const affixCount = 3 + Math.min(3, Math.floor(rng() * 4)); // 3, 4, 5, or 6
    const usedGroups = new Set<string>();
    const chosenAffixes: DiaAffixDef[] = [];
    let pCount = 0;
    let sCount = 0;
    let sockets = 0;
    let reqLv = base.reqLevel;

    for (let a = 0; a < affixCount * 2 && chosenAffixes.length < affixCount; a++) {
      const wantPrefix = (rng() < 0.5 && pCount < 3) || sCount >= 3;
      const source = wantPrefix ? PREFIX_POOL : SUFFIX_POOL;
      const avail = source.filter(
        (x) =>
          x.alvl <= maxAlvl &&
          !usedGroups.has(x.group) &&
          isAffixAllowedForBase(x, base, true),
      );
      if (avail.length === 0) continue;
      const pick = avail[Math.floor(rng() * avail.length)];
      usedGroups.add(pick.group);
      chosenAffixes.push(pick);
      reqLv = Math.max(reqLv, pick.reqLv);
      if (pick.sockets) sockets = Math.min(getMaxSocketsForBaseAtIlvl(base, ilvl), Math.min(2, pick.sockets));
      if (wantPrefix) pCount++;
      else sCount++;
    }

    let stats = rollBaseIntrinsicStats(base, ethereal, rng);
    for (const af of chosenAffixes) {
      stats = mergeDiaStats(stats, af.stats);
    }

    const w1 = RARE_FIRST_WORDS[Math.floor(rng() * RARE_FIRST_WORDS.length)];
    const slotPool = RARE_SECOND_BY_SLOT[base.slot] || RARE_SECOND_BY_SLOT.ring1;
    const w2 = slotPool[Math.floor(rng() * slotPool.length)];
    const ethKo = ethereal ? '무형 ' : '';
    const ethEn = ethereal ? 'Ethereal ' : '';

    return recomputeSocketedItem({
      id: uid,
      slot: base.slot,
      itemCategory: base.category,
      rarity: 'rare',
      nameKo: `${ethKo}${w1[0]} ${w2[0]}`,
      nameEn: `${ethEn}${w1[1]} ${w2[1].trim()}`,
      baseTypeKo: base.nameKo,
      baseTypeEn: base.nameEn,
      baseId: base.id,
      subtype: base.subtype,
      tier: base.tier,
      qlvl: base.qlvl,
      ilvl,
      iconUrl: base.iconUrl,
      reqLevel: reqLv,
      reqStr: effReqStr,
      reqDex: effReqDex,
      reqClass: base.reqClass,
      baseReqStr: effReqStr,
      baseReqDex: effReqDex,
      ethereal,
      durability: stats.indestructible || maxDur === 0 ? undefined : maxDur,
      maxDurability: stats.indestructible || maxDur === 0 ? undefined : maxDur,
      maxSockets: options?.forceSockets ?? sockets,
      socketed: [],
      baseStats: stats,
      stats,
      failedQualityNote: failedNote,
    });
  }

  // 4. MAGIC ITEM (Authentic D2: 50% Suffix only, 25% Prefix only, 25% Both!)
  if (quality === 'magic') {
    const modeRoll = rng();
    const wantPre = modeRoll >= 0.5;
    const wantSuf = modeRoll < 0.75;

    const prePool = PREFIX_POOL.filter((x) => x.alvl <= maxAlvl && isAffixAllowedForBase(x, base, false));
    const sufPool = SUFFIX_POOL.filter((x) => x.alvl <= maxAlvl && isAffixAllowedForBase(x, base, false));

    const pre = wantPre && prePool.length > 0 ? prePool[Math.floor(rng() * prePool.length)] : null;
    const suf = wantSuf && sufPool.length > 0 ? sufPool[Math.floor(rng() * sufPool.length)] : !pre && sufPool.length > 0 ? sufPool[0] : null;

    let stats = rollBaseIntrinsicStats(base, ethereal, rng);
    if (pre) stats = mergeDiaStats(stats, pre.stats);
    if (suf) stats = mergeDiaStats(stats, suf.stats);

    const sockets = pre?.sockets
      ? Math.min(getMaxSocketsForBaseAtIlvl(base, ilvl), pre.sockets)
      : 0;
    const reqLv = Math.max(base.reqLevel, pre?.reqLv || 1, suf?.reqLv || 1);

    const ethKo = ethereal ? '무형 ' : '';
    const ethEn = ethereal ? 'Ethereal ' : '';
    const nameKo = `${ethKo}${pre ? `${pre.ko} ` : ''}${suf ? `${suf.ko} ` : ''}${base.nameKo}`.trim();
    const nameEn = `${ethEn}${pre ? `${pre.en} ` : ''}${base.nameEn}${suf ? ` ${suf.en}` : ''}`.trim();

    return recomputeSocketedItem({
      id: uid,
      slot: base.slot,
      itemCategory: base.category,
      rarity: 'magic',
      nameKo,
      nameEn,
      baseTypeKo: base.nameKo,
      baseTypeEn: base.nameEn,
      baseId: base.id,
      subtype: base.subtype,
      tier: base.tier,
      qlvl: base.qlvl,
      ilvl,
      iconUrl: base.iconUrl,
      reqLevel: reqLv,
      reqStr: effReqStr,
      reqDex: effReqDex,
      reqClass: base.reqClass,
      baseReqStr: effReqStr,
      baseReqDex: effReqDex,
      ethereal,
      durability: stats.indestructible || maxDur === 0 ? undefined : maxDur,
      maxDurability: stats.indestructible || maxDur === 0 ? undefined : maxDur,
      maxSockets: options?.forceSockets ?? sockets,
      socketed: [],
      baseStats: stats,
      stats,
      failedQualityNote: failedNote,
    });
  }

  // 5. GREY / WHITE NON-MAGIC ITEMS (Superior / Normal / Low Quality + Authentic 1/3 Socket Roll!)
  let stats = rollBaseIntrinsicStats(base, ethereal, rng);
  if (quality === 'superior') {
    // Authentic D2R Superior ranges: Weapon +5-15% ED (+1-3 AR), Armor +5-15% EDef (triggers maxac+1 rule!)
    if (base.slot === 'weapon') {
      stats = mergeDiaStats(stats, { edPct: 5 + Math.floor(rng() * 11), ar: 1 + Math.floor(rng() * 3) });
    } else {
      stats = mergeDiaStats(stats, { edefPct: 5 + Math.floor(rng() * 11) });
    }
  } else if (quality === 'low') {
    if (stats.atk) stats.atk = Math.max(1, Math.floor(stats.atk * 0.75));
    if (stats.def) stats.def = Math.max(1, Math.floor(stats.def * 0.75));
    if (maxDur > 0) maxDur = Math.max(3, Math.floor(maxDur / 3));
  }

  // Authentic 1/3 (33.3%) Socket Roll on Normal & Superior items (Low Quality cannot spawn sockets in D2!)
  let sockets = 0;
  const maxIlvlSockets = getMaxSocketsForBaseAtIlvl(base, ilvl);
  if (options?.forceSockets !== undefined) {
    sockets = Math.min(maxIlvlSockets, Math.max(0, options.forceSockets));
  } else if (quality !== 'low' && maxIlvlSockets > 0 && rng() < 1 / 3) {
    // Authentic D2: uniform 1..6 roll clamped by maxIlvlSockets!
    const rawRoll = 1 + Math.floor(rng() * 6);
    sockets = Math.min(maxIlvlSockets, rawRoll);
  }

  const finalRarity: DiaItemRarity = sockets > 0 ? 'socketed' : quality;
  const ethKo = ethereal ? '무형(에테리얼) ' : '';
  const ethEn = ethereal ? 'Ethereal ' : '';
  const supKo = quality === 'superior' ? '고급 ' : quality === 'low' ? '조잡한 ' : '';
  const supEn = quality === 'superior' ? 'Superior ' : quality === 'low' ? 'Cracked ' : '';
  const sockKo = sockets > 0 ? `홈 있는 ` : '';
  const sockSufKo = sockets > 0 ? ` (${sockets}홈)` : '';
  const sockSufEn = sockets > 0 ? ` (${sockets}os)` : '';

  return recomputeSocketedItem({
    id: uid,
    slot: base.slot,
    itemCategory: base.category,
    rarity: finalRarity,
    nameKo: `${ethKo}${supKo}${sockKo}${base.nameKo}${sockSufKo}`.trim(),
    nameEn: `${ethEn}${supEn}${sockets > 0 ? 'Socketed ' : ''}${base.nameEn}${sockSufEn}`.trim(),
    baseTypeKo: base.nameKo,
    baseTypeEn: base.nameEn,
    baseId: base.id,
    subtype: base.subtype,
    tier: base.tier,
    qlvl: base.qlvl,
    ilvl,
    iconUrl: base.iconUrl,
    reqLevel: base.reqLevel,
    reqStr: effReqStr,
    reqDex: effReqDex,
    reqClass: base.reqClass,
    baseReqStr: effReqStr,
    baseReqDex: effReqDex,
    ethereal,
    durability: maxDur === 0 ? undefined : maxDur,
    maxDurability: maxDur === 0 ? undefined : maxDur,
    maxSockets: sockets,
    socketed: [],
    baseStats: stats,
    stats,
  });
}

/* ============================================================================
 * 5. PAYLOAD WRAPPERS & REAL-TIME MONSTER / CHEST DROP ROLLER
 * ========================================================================== */

export function wrapEquipToDropPayload(item: DiaEquipItem): DiaDropPayload {
  const style = DIA_RARITY_STYLE[item.rarity];
  const visualTier: DiaDropPayload['visualTier'] =
    item.rarity === 'unique' || item.rarity === 'runeword' || item.rarity === 'crafted'
      ? 'unique'
      : item.rarity === 'set'
        ? 'set'
        : item.rarity === 'rare'
          ? 'rare'
          : item.rarity === 'magic'
            ? 'magic'
            : 'normal';
  const isSocketOrEthBase =
    item.rarity === 'normal' && ((item.maxSockets ?? 0) > 0 || Boolean(item.ethereal));
  const hasSockKo = /\(\d+홈\)|\[\d+\]/.test(item.nameKo);
  const hasSockEn = /\(\d+os\)|\[\d+\]/i.test(item.nameEn);
  const sockTagKo = (item.maxSockets ?? 0) > 0 && !hasSockKo ? ` (${item.maxSockets}홈)` : '';
  const sockTagEn = (item.maxSockets ?? 0) > 0 && !hasSockEn ? ` (${item.maxSockets}os)` : '';
  const hasEthKo = item.nameKo.includes('무형') || item.nameKo.includes('에테리얼');
  const hasEthEn = /\b(ethereal|eth)\b/i.test(item.nameEn);
  const ethTagKo = item.ethereal && !hasEthKo ? ' (무형)' : '';
  const ethTagEn = item.ethereal && !hasEthEn ? ' (Eth)' : '';
  return {
    uid: item.id,
    kind: 'equip',
    labelKo: `${item.nameKo}${sockTagKo}${ethTagKo}`,
    labelEn: `${item.nameEn}${sockTagEn}${ethTagEn}`,
    iconUrl: item.iconUrl || '/dia-assets/items/wpn_short_sword.png',
    groundColor: isSocketOrEthBase ? '#9ca3af' : style.color,
    beamColor:
      item.rarity === 'unique' || item.rarity === 'runeword'
        ? '#f59e0b'
        : item.rarity === 'crafted'
          ? '#fb923c'
          : item.rarity === 'set'
            ? '#22c55e'
            : item.rarity === 'rare'
              ? '#facc15'
              : item.rarity === 'magic'
                ? '#60a5fa'
                : '#e7e5e4',
    visualTier,
    item,
  };
}

export function wrapRuneToDropPayload(runeId: string): DiaDropPayload {
  const r = DIA_D2_RUNE_MAP[runeId] || DIA_D2_RUNES[0];
  return {
    uid: `dia-rune-${r.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: 'rune',
    labelKo: r.nameKo,
    labelEn: r.nameEn,
    iconUrl: r.iconUrl,
    groundColor: '#fb923c', // Authentic D2R Patch 1.13+ Orange Rune Label!
    beamColor: r.num >= 21 ? '#f97316' : '#fb923c',
    visualTier: 'rune',
    runeId: r.id,
  };
}

export function wrapGemToDropPayload(gemId: string): DiaDropPayload {
  const g = DIA_D2_GEMS.find((x) => x.id === gemId) || DIA_D2_GEMS[0];
  return {
    uid: `dia-gem-${g.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: 'gem',
    labelKo: g.nameKo,
    labelEn: g.nameEn,
    iconUrl: g.iconUrl,
    groundColor: '#e9d5ff',
    beamColor: '#c084fc',
    visualTier: 'gem',
    gemId: g.id,
  };
}

export function wrapPotionToDropPayload(potionId: string): DiaDropPayload {
  const p = DIA_D2_POTION_MAP[potionId] || DIA_D2_POTIONS[0];
  const col =
    p.kind === 'rejuv'
      ? '#d8b4fe'
      : p.kind === 'healing'
        ? '#fca5a5'
        : p.kind === 'mana'
          ? '#93c5fd'
          : '#fde68a';
  return {
    uid: `dia-pot-${p.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: 'potion',
    labelKo: p.nameKo,
    labelEn: p.nameEn,
    iconUrl: p.iconUrl,
    groundColor: col,
    beamColor: col,
    visualTier: 'potion',
    potionId: p.id,
  };
}

function rollGemByGrade(grade: DiaGemGrade, rng = Math.random): DiaDropPayload {
  const pool = DIA_D2_GEMS.filter((g) => g.grade === grade);
  // Out of 20: 3 for each of 6 gems (15% each), 2 for Skull (10%)!
  const totalW = pool.reduce((s, g) => s + g.dropWeightInGrade, 0);
  let r = rng() * totalW;
  for (const g of pool) {
    r -= g.dropWeightInGrade;
    if (r <= 0) return wrapGemToDropPayload(g.id);
  }
  return wrapGemToDropPayload(pool[0].id);
}

function rollGoodSubTc(
  mlvl: number,
  mf: number,
  qf: number,
  reincarnation = 0,
  rng = Math.random,
): DiaDropPayload {
  // Authentic D2 `Good` Sub-TC (Total = 130):
  // Jewelry = 64, Chipped Gem = 4, Flawed Gem = 10, Normal Gem = 18, Flawless Gem = 24, Runes = 10!
  const r = rng() * 130;
  if (r < 64) {
    // Jewelry Sub-TC (Total = 60): Ring=20, Amulet=10, Jewel=10, Small Charm=7, Large Charm=6, Grand Charm=7
    const jr = rng() * 60;
    let baseId = 'ring';
    if (jr < 20) baseId = 'ring';
    else if (jr < 30) baseId = 'amulet';
    else if (jr < 40) baseId = 'jewel';
    else if (jr < 47) baseId = 'small_charm';
    else if (jr < 53) baseId = 'large_charm';
    else baseId = 'grand_charm';

    const base = DIA_D2_BASE_MAP[baseId];
    const qual = rollAuthenticItemQuality(base, mlvl, mf, qf, rng);
    return wrapEquipToDropPayload(buildDiaD2EquipInstance(base, mlvl, qual, undefined, rng));
  }
  if (r < 68) return rollGemByGrade(1, rng);
  if (r < 78) return rollGemByGrade(2, rng);
  if (r < 96) return rollGemByGrade(mlvl >= 18 ? 3 : 2, rng);
  if (r < 120) return rollGemByGrade(mlvl >= 36 ? 4 : mlvl >= 18 ? 3 : 1, rng);

  // Difficulty-gated Runes Cascade (0% Magic Find effect!)
  const maxRuneTc = getMaxRuneTcForDifficulty(mlvl, reincarnation);
  const rune = rollAuthenticD2RuneCascade(maxRuneTc, rng);
  return wrapRuneToDropPayload(rune.id);
}

function rollJunkPotionSubTc(mlvl: number, rng = Math.random): DiaDropPayload {
  const tier = mlvl >= 55 ? 5 : mlvl >= 36 ? 4 : mlvl >= 20 ? 3 : mlvl >= 8 ? 2 : 1;
  const r = rng();
  if (r < 0.34) return wrapPotionToDropPayload(`hp${tier}`);
  if (r < 0.62) return wrapPotionToDropPayload(`mp${tier}`);
  if (r < 0.74) return wrapPotionToDropPayload(mlvl >= 45 && rng() < 0.35 ? 'rvl' : 'rvs');
  if (r < 0.86) {
    const util = ['vps', 'yps', 'wms'][Math.floor(rng() * 3)];
    return wrapPotionToDropPayload(util);
  }
  // Throwing Fire & Gas Potions (all 6 drop naturally!)
  const tTier = mlvl >= 40 ? 3 : mlvl >= 18 ? 2 : 1;
  const throwIds =
    tTier === 3 ? ['ops', 'gps'] : tTier === 2 ? ['opm', 'gpm'] : ['opl', 'gpl'];
  return wrapPotionToDropPayload(throwIds[Math.floor(rng() * throwIds.length)]);
}

function rollEquipSubTc(mlvl: number, mf: number, qf: number, rng = Math.random): DiaDropPayload {
  const eligible = DIA_D2_BASES.filter((b) => b.category === 'equip' && b.subtype !== 'ring' && b.subtype !== 'amulet' && b.qlvl <= Math.max(3, mlvl));
  const pool = eligible.length > 0 ? eligible : DIA_D2_BASES.filter((b) => b.qlvl <= 5);
  // Weight toward bases near mlvl while keeping Normal/Exceptional/Elite ratios authentic (approx 64% Normal/Excep, 36% near-cap)
  const weights = pool.map((b) => {
    const dist = Math.max(0, mlvl - b.qlvl);
    return dist <= 18 ? 5 : dist <= 40 ? 3 : 1;
  });
  const totalW = weights.reduce((a, b) => a + b, 0);
  let pick = rng() * totalW;
  let chosen = pool[0];
  for (let i = 0; i < pool.length; i++) {
    pick -= weights[i];
    if (pick <= 0) {
      chosen = pool[i];
      break;
    }
  }
  const qual = rollAuthenticItemQuality(chosen, mlvl, mf, qf, rng);
  return wrapEquipToDropPayload(buildDiaD2EquipInstance(chosen, mlvl, qual, undefined, rng));
}

export const SANTA_DROP_BOOST_STORAGE_KEY = 'snshero_santa_drop_boost_until_v1';
export const SANTA_DROP_BOOST_DEFAULT_MS = 10 * 60 * 1000;

export function getSantaDropBoostUntil(): number {
  if (typeof window === 'undefined' || !window.localStorage) return 0;
  try {
    const raw = Number(window.localStorage.getItem(SANTA_DROP_BOOST_STORAGE_KEY) || '0');
    return Number.isFinite(raw) ? raw : 0;
  } catch {
    return 0;
  }
}

export function isSantaDropBoostActive(now = Date.now()): boolean {
  return getSantaDropBoostUntil() > now;
}

export function activateSantaDropBoost(durationMs = SANTA_DROP_BOOST_DEFAULT_MS): number {
  const until = Math.max(getSantaDropBoostUntil(), Date.now() + Math.max(1000, durationMs));
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(SANTA_DROP_BOOST_STORAGE_KEY, String(until));
    } catch {
      // ignore storage errors
    }
  }
  return until;
}

export function rollD2MonsterDrops(params: {
  mlvl: number;
  archetype: DiaMonsterArchetype;
  playersCount: number;
  magicFind: number;
  goldFind?: number;
  includeGoldDrops?: boolean;
  dropRateMult?: number;
  reincarnation?: number;
  rng?: () => number;
}): DiaDropPayload[] {
  const rng = params.rng || Math.random;
  const mlvl = Math.max(1, Math.min(99, Math.floor(params.mlvl || 1)));
  const reinc = Math.max(0, Math.floor(params.reincarnation || 0));
  const tc = DIA_TC_ARCHETYPES[params.archetype];
  const mult = Math.max(1, params.dropRateMult || 1);
  const probSum = tc.gold + tc.equip + tc.junk + tc.good;
  // Keep authentic D2R NoDrop intact; apply dropRateMult solely via picks/maxDrops so 2x buff yields an exact 2.0x expected drop rate (not ~4.5x).
  const adjNoDrop = computeAdjustedNoDrop(tc.noDrop, probSum, params.playersCount);
  const totalDenominator = adjNoDrop + probSum;
  const picks = Math.max(1, Math.round(tc.picks * mult));
  const maxDrops = Math.max(1, Math.round(tc.maxDrops * mult));

  const drops: DiaDropPayload[] = [];
  for (let p = 0; p < picks && drops.length < maxDrops; p++) {
    const roll = rng() * totalDenominator;
    if (roll < adjNoDrop) continue; // NoDrop!
    const sub = roll - adjNoDrop;
    if (sub < tc.gold) {
      if (params.includeGoldDrops) {
        const baseGold = (8 + mlvl * 6) * (0.7 + rng() * 0.8);
        const gfMult = 1 + Math.max(0, params.goldFind || 0) / 100;
        const amt = Math.max(1, Math.round(baseGold * gfMult));
        drops.push({
          uid: `dia-gold-${Date.now()}-${p}`,
          kind: 'gold',
          labelKo: `${amt} 금화`,
          labelEn: `${amt} Gold`,
          iconUrl: '/dia-assets/items/ring_gold.png',
          groundColor: '#fde047',
          beamColor: '#facc15',
          visualTier: 'normal',
          goldAmount: amt,
        });
      }
    } else if (sub < tc.gold + tc.equip) {
      drops.push(rollEquipSubTc(mlvl, params.magicFind, tc.qualityFactor, rng));
    } else if (sub < tc.gold + tc.equip + tc.junk) {
      drops.push(rollJunkPotionSubTc(mlvl, rng));
    } else {
      drops.push(rollGoodSubTc(mlvl, params.magicFind, tc.qualityFactor, reinc, rng));
    }
  }

  if (tc.extraPotionPicks) {
    for (let k = 0; k < tc.extraPotionPicks && drops.length < maxDrops; k++) {
      if (rng() < 0.55) {
        drops.push(rollJunkPotionSubTc(mlvl, rng));
      }
    }
  }

  return drops;
}

/**
 * Authentic Diablo II Quest-Bugged Special Act Boss Drop Table:
 * - Zero NoDrop (every pick produces an item)
 * - Boosted mlvl + high qualityFactor (Andariel/Duriel/Mephisto/Diablo tiers)
 * - Enforces guaranteed Unique/Set floor & guaranteed Rune (Act II/III/IV)
 */
export function rollD2ActBossDrops(params: {
  spec: DiaActBossSpec;
  mlvl: number;
  playersCount: number;
  magicFind: number;
  reincarnation: number;
  dropRateMult?: number;
  rng?: () => number;
}): DiaDropPayload[] {
  const rng = params.rng || Math.random;
  const { spec } = params;
  const prof = spec.dropProfile;
  const effMlvl = Math.max(1, Math.min(99, Math.floor((params.mlvl || 1) + prof.mlvlBonus)));
  const reinc = Math.max(0, Math.floor(params.reincarnation || 0));
  const mult = Math.max(1, params.dropRateMult || 1);
  const maxDrops = Math.min(10, Math.max(prof.maxDrops, Math.round(prof.maxDrops * mult)));
  const picks = Math.max(prof.picks, Math.round(prof.picks * mult));

  const priorityDrops: DiaDropPayload[] = [];
  const secondaryDrops: DiaDropPayload[] = [];

  for (let i = 0; i < picks; i++) {
    const r = rng();
    let drop: DiaDropPayload;
    if (prof.bonusJewelryBias && r < 0.28) {
      const base = DIA_D2_BASE_MAP[rng() < 0.65 ? 'ring' : 'amulet'];
      const qual = rollAuthenticItemQuality(base, effMlvl, params.magicFind, prof.qualityFactor, rng);
      drop = wrapEquipToDropPayload(buildDiaD2EquipInstance(base, effMlvl, qual, undefined, rng));
    } else if (r < 0.72) {
      drop = rollEquipSubTc(effMlvl, params.magicFind, prof.qualityFactor, rng);
    } else if (r < 0.92) {
      drop = rollGoodSubTc(effMlvl, params.magicFind, prof.qualityFactor, reinc, rng);
    } else {
      drop = wrapPotionToDropPayload(effMlvl >= 35 ? 'rvl' : 'rvs');
    }
    const rar = drop.item?.rarity;
    if (rar === 'unique' || rar === 'set' || rar === 'runeword' || drop.kind === 'rune') {
      priorityDrops.push(drop);
    } else {
      secondaryDrops.push(drop);
    }
  }

  // Enforce guaranteed Unique or Set minimum (Authentic Act Boss quest-bugged quality floor)
  let uniqOrSetCount = priorityDrops.filter(
    (d) => d.item?.rarity === 'unique' || d.item?.rarity === 'set',
  ).length;
  while (uniqOrSetCount < prof.guaranteedUniqueOrSet) {
    const wantSet = rng() < 0.35;
    let rolled: DiaDropPayload | null = null;
    if (wantSet) {
      const spPool = ALL_DIA_SET_PIECES.filter((sp) => sp.qlvl <= Math.max(12, effMlvl));
      const picked =
        spPool.length > 0
          ? spPool[Math.floor(rng() * spPool.length)]
          : ALL_DIA_SET_PIECES[Math.floor(rng() * ALL_DIA_SET_PIECES.length)];
      const base = DIA_D2_BASE_MAP[picked.baseId];
      if (base) {
        rolled = wrapEquipToDropPayload(
          buildDiaD2EquipInstance(base, Math.max(effMlvl, picked.qlvl), 'set', { specificSetPiece: picked }, rng),
        );
      }
    } else {
      let uPool = DIA_D2_UNIQUES.filter((u) => u.qlvl <= Math.max(12, effMlvl));
      if (prof.bonusJewelryBias && rng() < 0.5) {
        const jPool = uPool.filter((u) => u.baseId === 'ring' || u.baseId === 'amulet');
        if (jPool.length > 0) uPool = jPool;
      }
      const picked =
        uPool.length > 0
          ? uPool[Math.floor(rng() * uPool.length)]
          : DIA_D2_UNIQUES[Math.floor(rng() * DIA_D2_UNIQUES.length)];
      const base = DIA_D2_BASE_MAP[picked.baseId];
      if (base) {
        rolled = wrapEquipToDropPayload(
          buildDiaD2EquipInstance(base, Math.max(effMlvl, picked.qlvl), 'unique', { specificUnique: picked }, rng),
        );
      }
    }
    if (!rolled) break;
    priorityDrops.unshift(rolled);
    uniqOrSetCount += 1;
  }

  // Enforce guaranteed Rune for Act II / III / IV Bosses
  if (prof.guaranteedRune && !priorityDrops.some((d) => d.kind === 'rune')) {
    const maxRuneTc = Math.min(17, getMaxRuneTcForDifficulty(effMlvl, reinc) + (spec.act >= 3 ? 1 : 0));
    const minBiasTc = Math.min(maxRuneTc, Math.max(2, spec.act + reinc * 3));
    const rune = rollAuthenticD2RuneCascade(
      rng() < 0.45 ? maxRuneTc : Math.max(minBiasTc, Math.ceil(maxRuneTc * 0.85)),
      rng,
    );
    priorityDrops.push(wrapRuneToDropPayload(rune.id));
  }

  return [...priorityDrops, ...secondaryDrops].slice(0, maxDrops);
}

/**
 * Deterministic / instant category roller for `/drop <type>` testing & Horadric Showcase!
 */
export function rollForcedD2CategoryDrop(
  category:
    | 'potion'
    | 'gem'
    | 'rune'
    | 'highrune'
    | 'charm'
    | 'jewel'
    | 'normal'
    | 'eth'
    | 'socket'
    | 'magic'
    | 'rare'
    | 'set'
    | 'unique'
    | 'runeword',
  mlvl = 85,
): DiaDropPayload {
  const rng = Math.random;
  if (category === 'potion') {
    const p = DIA_D2_POTIONS[Math.floor(rng() * DIA_D2_POTIONS.length)];
    return wrapPotionToDropPayload(p.id);
  }
  if (category === 'gem') {
    const g = DIA_D2_GEMS[Math.floor(rng() * DIA_D2_GEMS.length)];
    return wrapGemToDropPayload(g.id);
  }
  if (category === 'rune') {
    return wrapRuneToDropPayload(rollAuthenticD2RuneCascade(17, rng).id);
  }
  if (category === 'highrune') {
    const hrs = DIA_D2_RUNES.filter((r) => r.num >= 24);
    return wrapRuneToDropPayload(hrs[Math.floor(rng() * hrs.length)].id);
  }
  if (category === 'charm') {
    if (rng() < 0.45) {
      const uCharms = DIA_D2_UNIQUES.filter((u) => u.baseId.endsWith('charm'));
      const pick = uCharms[Math.floor(rng() * uCharms.length)];
      return wrapEquipToDropPayload(
        buildDiaD2EquipInstance(DIA_D2_BASE_MAP[pick.baseId], 85, 'unique', { specificUnique: pick }),
      );
    }
    const cBases = ['small_charm', 'large_charm', 'grand_charm'];
    const b = DIA_D2_BASE_MAP[cBases[Math.floor(rng() * cBases.length)]];
    return wrapEquipToDropPayload(buildDiaD2EquipInstance(b, mlvl, 'magic'));
  }
  if (category === 'jewel') {
    const b = DIA_D2_BASE_MAP.jewel;
    const q = rng() < 0.35 ? 'unique' : rng() < 0.7 ? 'rare' : 'magic';
    return wrapEquipToDropPayload(buildDiaD2EquipInstance(b, 85, q));
  }
  if (category === 'eth') {
    const ethBases = DIA_D2_BASES.filter((b) => b.canBeEthereal && b.maxSockets >= 3);
    const b = ethBases[Math.floor(rng() * ethBases.length)];
    return wrapEquipToDropPayload(
      buildDiaD2EquipInstance(b, 85, 'normal', { forceEthereal: true, forceSockets: Math.min(4, b.maxSockets) }),
    );
  }
  if (category === 'socket') {
    const sBases = DIA_D2_BASES.filter((b) => b.maxSockets >= 2);
    const b = sBases[Math.floor(rng() * sBases.length)];
    const os = Math.max(2, Math.min(b.maxSockets, 2 + Math.floor(rng() * 3)));
    return wrapEquipToDropPayload(buildDiaD2EquipInstance(b, 85, 'normal', { forceSockets: os }));
  }
  if (category === 'set') {
    const sp = ALL_DIA_SET_PIECES[Math.floor(rng() * ALL_DIA_SET_PIECES.length)];
    return wrapEquipToDropPayload(
      buildDiaD2EquipInstance(DIA_D2_BASE_MAP[sp.baseId], 85, 'set', { specificSetPiece: sp }),
    );
  }
  if (category === 'unique') {
    const u = DIA_D2_UNIQUES[Math.floor(rng() * DIA_D2_UNIQUES.length)];
    return wrapEquipToDropPayload(
      buildDiaD2EquipInstance(DIA_D2_BASE_MAP[u.baseId], 87, 'unique', { specificUnique: u }),
    );
  }
  if (category === 'runeword') {
    const rw = DIA_D2_RUNEWORDS[Math.floor(rng() * DIA_D2_RUNEWORDS.length)];
    const validBases = DIA_D2_BASES.filter(
      (b) => rw.allowedSubtypes.includes(b.subtype as DiaBaseSubtype) && b.maxSockets >= rw.runes.length,
    );
    const b = validBases.length > 0 ? validBases[validBases.length - 1] : DIA_D2_BASE_MAP.archon_plate;
    let inst = buildDiaD2EquipInstance(b, 85, 'normal', { forceSockets: rw.runes.length });
    const entries = rw.runes
      .map((rid) => getSocketStatsForTargetSlot(inst.slot, 'rune', rid)?.entry)
      .filter(Boolean) as NonNullable<DiaEquipItem['socketed']>;
    inst = recomputeSocketedItem({ ...inst, socketed: entries });
    return wrapEquipToDropPayload(inst);
  }

  const gearBases = DIA_D2_BASES.filter((b) => b.category === 'equip' && b.qlvl <= Math.max(15, mlvl));
  const b = gearBases[Math.floor(rng() * gearBases.length)];
  return wrapEquipToDropPayload(
    buildDiaD2EquipInstance(b, mlvl, category === 'rare' ? 'rare' : category === 'magic' ? 'magic' : 'normal'),
  );
}

/* ============================================================================
 * 6. LIVE DROP PROBABILITY CODEX CALCULATOR (For UI Display)
 * ========================================================================== */

export interface DiaDropOddsReport {
  playersCount: number;
  mlvl: number;
  rawMf: number;
  effMf: { unique: number; set: number; rare: number; magic: number };
  normalMobNoDropPct: number;
  ghostGoodDropPct: number;
  bossNoDropPct: number;
  maxRuneTcTier: number;
  runeChancePerNormalKillPct: number;
  runeChancePerGhostKillPct: number;
  berConditionalInR17Pct: number;
  zodConditionalInR17Pct: number;
}

export function computeD2DropOddsReport(
  mlvl: number,
  playersCount: number,
  magicFind: number,
  reincarnation = 0,
): DiaDropOddsReport {
  const effMf = computeEffectiveMf(magicFind);
  const h2h = DIA_TC_ARCHETYPES.normal_h2h;
  const h2hSum = h2h.gold + h2h.equip + h2h.junk + h2h.good; // 60
  const h2hNoDrop = computeAdjustedNoDrop(h2h.noDrop, h2hSum, playersCount);
  const h2hTotal = h2hNoDrop + h2hSum;

  const ghost = DIA_TC_ARCHETYPES.wraith_ghost;
  const ghostSum = ghost.gold + ghost.equip + ghost.junk + ghost.good; // 29
  const ghostNoDrop = computeAdjustedNoDrop(ghost.noDrop, ghostSum, playersCount);
  const ghostTotal = ghostNoDrop + ghostSum;

  const boss = DIA_TC_ARCHETYPES.act_boss;
  const bossSum = boss.gold + boss.equip + boss.junk + boss.good; // 65
  const bossNoDrop = computeAdjustedNoDrop(boss.noDrop, bossSum, playersCount);
  const bossTotal = bossNoDrop + bossSum;

  const goodToRunesShare = 10 / 130; // ~7.692% of Good!
  return {
    playersCount,
    mlvl,
    rawMf: magicFind,
    effMf,
    normalMobNoDropPct: Number(((h2hNoDrop / h2hTotal) * 100).toFixed(2)),
    ghostGoodDropPct: Number(((ghost.good / ghostTotal) * 100).toFixed(2)),
    bossNoDropPct: Number(((bossNoDrop / bossTotal) * 100).toFixed(2)),
    maxRuneTcTier: getMaxRuneTcForDifficulty(mlvl, reincarnation),
    runeChancePerNormalKillPct: Number((((h2h.good / h2hTotal) * goodToRunesShare) * 100).toFixed(4)),
    runeChancePerGhostKillPct: Number((((ghost.good / ghostTotal) * goodToRunesShare) * 100).toFixed(4)),
    berConditionalInR17Pct: 0.0678,
    zodConditionalInR17Pct: 0.0193,
  };
}

/* ============================================================================
 * 6B. AUTHENTIC D2 SUPPLY CHEST ROLLER & BLACKSMITH VENDOR STOCK
 * ========================================================================== */

export function rollDiaSupplyChestDrops(
  tier: 'bronze' | 'silver' | 'gold',
  mlvl: number,
  reincarnation = 0,
  magicFind = 0,
  rng = Math.random,
): DiaDropPayload[] {
  const safeMlvl = Math.max(15, Math.min(99, Math.floor(mlvl || 25)));
  const maxTc = getMaxRuneTcForDifficulty(safeMlvl, Math.max(reincarnation, tier === 'gold' ? 2 : tier === 'silver' ? 1 : 0));

  const pickSingle = (forcedQual?: 'rare' | 'set' | 'unique'): DiaDropPayload => {
    const r = rng();
    if (forcedQual === 'unique' || (!forcedQual && tier === 'gold' && r < 0.22) || (!forcedQual && tier === 'silver' && r < 0.06)) {
      const eligibleU = DIA_D2_UNIQUES.filter((u) => u.qlvl <= safeMlvl);
      const u = eligibleU.length > 0 ? eligibleU[Math.floor(rng() * eligibleU.length)] : DIA_D2_UNIQUES[0];
      return wrapEquipToDropPayload(buildDiaD2EquipInstance(DIA_D2_BASE_MAP[u.baseId], safeMlvl, 'unique', { specificUnique: u }, rng));
    }
    if (forcedQual === 'set' || (!forcedQual && ((tier === 'gold' && r < 0.48) || (tier === 'silver' && r < 0.20) || (tier === 'bronze' && r < 0.04)))) {
      const eligibleS = ALL_DIA_SET_PIECES.filter((sp) => sp.qlvl <= safeMlvl);
      const sp = eligibleS.length > 0 ? eligibleS[Math.floor(rng() * eligibleS.length)] : ALL_DIA_SET_PIECES[0];
      return wrapEquipToDropPayload(buildDiaD2EquipInstance(DIA_D2_BASE_MAP[sp.baseId], safeMlvl, 'set', { specificSetPiece: sp }, rng));
    }
    if (!forcedQual && tier === 'gold' && r < 0.505) {
      return rollForcedD2CategoryDrop('runeword', safeMlvl);
    }
    if (!forcedQual && ((tier === 'gold' && r < 0.58) || (tier === 'silver' && r < 0.28) || (tier === 'bronze' && r < 0.12))) {
      return wrapRuneToDropPayload(rollAuthenticD2RuneCascade(maxTc, rng).id);
    }
    if (!forcedQual && tier === 'gold' && r < 0.62) {
      return rollForcedD2CategoryDrop(rng() < 0.5 ? 'charm' : 'jewel', safeMlvl);
    }
    if (forcedQual === 'rare' || (!forcedQual && ((tier === 'gold') || (tier === 'silver' && r < 0.72) || (tier === 'bronze' && r < 0.38)))) {
      return rollEquipSubTc(safeMlvl, magicFind, 350, rng);
    }
    // Bronze / Silver normal/magic/socketed base roll
    const bases = DIA_D2_BASES.filter((b) => b.category === 'equip' && b.qlvl <= safeMlvl);
    const chosen = bases.length > 0 ? bases[Math.floor(rng() * bases.length)] : DIA_D2_BASES[0];
    const isSocketRoll = chosen.maxSockets >= 2 && rng() < 0.25;
    if (isSocketRoll) {
      const os = Math.max(2, Math.min(chosen.maxSockets, 2 + Math.floor(rng() * 3)));
      return wrapEquipToDropPayload(buildDiaD2EquipInstance(chosen, safeMlvl, 'normal', { forceSockets: os }, rng));
    }
    return wrapEquipToDropPayload(buildDiaD2EquipInstance(chosen, safeMlvl, 'magic', undefined, rng));
  };

  const count = tier === 'gold' ? 4 : 3;
  const out: DiaDropPayload[] = [];
  for (let i = 0; i < count; i++) {
    out.push(pickSingle());
  }
  if (tier === 'gold' && !out.some((d) => d.item?.rarity === 'unique' || d.item?.rarity === 'set' || d.item?.rarity === 'runeword')) {
    out[0] = pickSingle(rng() < 0.45 ? 'unique' : 'set');
  } else if (tier === 'silver' && !out.some((d) => d.kind === 'rune' || d.item?.rarity === 'rare' || d.item?.rarity === 'set' || d.item?.rarity === 'unique')) {
    out[0] = pickSingle('rare');
  }

  const tierScore = (d: DiaDropPayload): number => {
    const r = d.item?.rarity;
    if (r === 'runeword') return 7;
    if (r === 'unique') return 6;
    if (d.kind === 'rune') return 5;
    if (r === 'set') return 4;
    if (r === 'rare') return 3;
    if (r === 'magic') return 2;
    return 1;
  };
  return out.sort((a, b) => tierScore(b) - tierScore(a));
}

/**
 * Generates authentic Diablo II Blacksmith / Vendor inventory:
 * - 3 Socketed / Runeword-ready bases (Charsi/Fara style 2os~4os bases)
 * - 3 Magic D2 gear items (weapons, armor, shields, helms, jewelry)
 * - 2 Rare D2 vendor/gamble pieces scaled to mlvl & difficulty
 */
export function generateDiaVendorStock(mlvl: number, reincarnation = 0, rng = Math.random): DiaEquipItem[] {
  const safeMlvl = Math.max(8, Math.min(99, Math.floor(mlvl || 10)));
  const reinc = Math.max(0, Math.floor(reincarnation || 0));
  const effMlvl = Math.max(safeMlvl, reinc === 0 ? 12 : reinc === 1 ? 48 : 75);
  const stock: DiaEquipItem[] = [];

  const socketCandidates = DIA_D2_BASES.filter(
    (b) => b.category === 'equip' && b.maxSockets >= 2 && b.qlvl <= effMlvl + 6,
  );
  const equipCandidates = DIA_D2_BASES.filter(
    (b) => b.category === 'equip' && b.subtype !== 'ring' && b.subtype !== 'amulet' && b.qlvl <= effMlvl + 6,
  );

  // 3 Socketed Runeword Bases (Charsi / Drognan Vendor — Authentic D2: Vendor items are NEVER Ethereal!)
  for (let i = 0; i < 3; i++) {
    const base =
      socketCandidates.length > 0
        ? socketCandidates[Math.floor(rng() * socketCandidates.length)]
        : DIA_D2_BASE_MAP.breast_plate;
    const os = Math.max(2, Math.min(base.maxSockets, 2 + Math.floor(rng() * 3)));
    stock.push(buildDiaD2EquipInstance(base, effMlvl, 'normal', { forceSockets: os, allowEthereal: false }, rng));
  }

  // 3 Magic Vendor Gear + Jewelry (Vendor items are NEVER Ethereal)
  for (let i = 0; i < 3; i++) {
    const base =
      i === 2
        ? DIA_D2_BASE_MAP[rng() < 0.5 ? 'ring' : 'amulet']
        : equipCandidates.length > 0
          ? equipCandidates[Math.floor(rng() * equipCandidates.length)]
          : DIA_D2_BASES[0];
    stock.push(buildDiaD2EquipInstance(base, effMlvl, 'magic', { allowEthereal: false }, rng));
  }

  // 2 Rare Vendor / Gamble Specials (Vendor items are NEVER Ethereal)
  for (let i = 0; i < 2; i++) {
    const base =
      equipCandidates.length > 0
        ? equipCandidates[Math.floor(rng() * equipCandidates.length)]
        : DIA_D2_BASES[0];
    stock.push(buildDiaD2EquipInstance(base, effMlvl + 3, 'rare', { allowEthereal: false }, rng));
  }

  return stock;
}

/* ============================================================================
 * 7. /PLAYERS 1..8 NODROP BREAKPOINT TABLE & LOOT FILTER ENGINE
 * ========================================================================== */

export interface DiaPlayersNoDropRow {
  players: number;
  effectiveN: number;
  noDropPct: number;
  dropPct: number;
  isBreakpoint: boolean;
}

/**
 * Returns the authentic 8-step `/players 1..8` NoDrop scaling table for a given monster archetype.
 * Highlights odd `/players 1, 3, 5, 7` solo breakpoints where `effectiveN = floor(1 + (p - 1) / 2)` steps up.
 */
export function computePlayersNoDropBreakdown(
  archetype: DiaMonsterArchetype = 'normal_h2h',
): DiaPlayersNoDropRow[] {
  const tc = DIA_TC_ARCHETYPES[archetype];
  const probSum = tc.gold + tc.equip + tc.junk + tc.good;
  const rows: DiaPlayersNoDropRow[] = [];
  for (let players = 1; players <= 8; players++) {
    const effectiveN = Math.max(1, Math.floor(1 + (players - 1) / 2));
    const adjNoDrop = computeAdjustedNoDrop(tc.noDrop, probSum, players);
    const total = adjNoDrop + probSum;
    const noDropPct = total > 0 ? Number(((adjNoDrop / total) * 100).toFixed(1)) : 0;
    rows.push({
      players,
      effectiveN,
      noDropPct,
      dropPct: Number((100 - noDropPct).toFixed(1)),
      isBreakpoint: players === 1 || players === 3 || players === 5 || players === 7,
    });
  }
  return rows;
}

export type DiaLootFilterMode = 'all' | 'magic_plus' | 'elite_only';

/**
 * Authentic Diablo II ground loot filter:
 * - `all`: show every drop
 * - `magic_plus`: hide non-socketed low/normal/superior gear and minor potions
 * - `elite_only`: highlight Uniques, Sets, Runewords, Mid/High Runes (#15+), Flawless/Perfect Gems,
 *   Charms, Jewels, 3+ socket or Ethereal bases, and Full Rejuvenation potions
 */
export function passesDiaLootFilter(drop: DiaDropPayload, mode: DiaLootFilterMode): boolean {
  if (mode === 'all') return true;
  if (drop.kind === 'gold') return mode !== 'elite_only' || (drop.goldAmount || 0) >= 250;
  if (drop.kind === 'rune') {
    if (mode === 'magic_plus') return true;
    const r = drop.runeId ? DIA_D2_RUNE_MAP[drop.runeId] : undefined;
    return (r?.num || 0) >= 15;
  }
  if (drop.kind === 'gem') {
    if (mode === 'magic_plus') return true;
    const g = DIA_D2_GEMS.find((x) => x.id === drop.gemId);
    return (g?.grade || 0) >= 4;
  }
  if (drop.kind === 'potion') {
    if (drop.potionId === 'rvl') return true;
    if (mode === 'elite_only') return false;
    return drop.potionId === 'rvs' || drop.potionId === 'hp5' || drop.potionId === 'mp5';
  }
  const it = drop.item;
  if (!it) return true;
  if (it.rarity === 'unique' || it.rarity === 'set' || it.rarity === 'runeword') return true;
  if (it.itemCategory === 'charm' || it.itemCategory === 'jewel') return true;
  if (mode === 'magic_plus') {
    return (
      it.rarity === 'rare' ||
      it.rarity === 'magic' ||
      it.rarity === 'socketed' ||
      Boolean(it.ethereal)
    );
  }
  return (
    it.rarity === 'rare' ||
    (it.rarity === 'socketed' && (it.maxSockets || 0) >= 3) ||
    Boolean(it.ethereal && (it.maxSockets || 0) >= 2)
  );
}

/* ============================================================================
 * 7. TEST MODE CATALOG (/test itemst, /test item <id>, /test item all)
 * ========================================================================== */

export interface DiaTestCatalogEntry {
  numId: number; // 1-based numeric index (#1..#N)
  strId: string; // e.g. u_harlequin_crest, sigon_helm, rw_enigma
  category: 'unique' | 'set' | 'runeword';
  nameKo: string;
  nameEn: string;
  reqLevel: number;
  slotHint: string;
}

interface DiaTestCatalogInternalEntry {
  entry: DiaTestCatalogEntry;
  uniqueDef?: DiaD2UniqueDef;
  setPieceDef?: DiaD2SetPieceDef;
  runewordDef?: (typeof DIA_D2_RUNEWORDS)[number];
}

let cachedTestCatalog: DiaTestCatalogInternalEntry[] | null = null;

function buildTestCatalogCache(): DiaTestCatalogInternalEntry[] {
  if (cachedTestCatalog) return cachedTestCatalog;
  const rows: DiaTestCatalogInternalEntry[] = [];
  let idx = 1;

  for (const u of DIA_D2_UNIQUES) {
    const base = DIA_D2_BASE_MAP[u.baseId];
    rows.push({
      entry: {
        numId: idx++,
        strId: u.id,
        category: 'unique',
        nameKo: u.nameKo,
        nameEn: u.nameEn,
        reqLevel: u.reqLevel,
        slotHint: base?.nameKo || u.baseId,
      },
      uniqueDef: u,
    });
  }

  for (const sp of ALL_DIA_SET_PIECES) {
    const base = DIA_D2_BASE_MAP[sp.baseId];
    rows.push({
      entry: {
        numId: idx++,
        strId: sp.pieceId,
        category: 'set',
        nameKo: sp.nameKo,
        nameEn: sp.nameEn,
        reqLevel: sp.reqLevel,
        slotHint: base?.nameKo || sp.baseId,
      },
      setPieceDef: sp,
    });
  }

  for (const rw of DIA_D2_RUNEWORDS) {
    rows.push({
      entry: {
        numId: idx++,
        strId: rw.id,
        category: 'runeword',
        nameKo: rw.nameKo,
        nameEn: rw.nameEn,
        reqLevel: rw.reqLevel,
        slotHint: rw.allowedSubtypes[0] || 'equip',
      },
      runewordDef: rw,
    });
  }

  cachedTestCatalog = rows;
  return rows;
}

export function getDiaTestItemCatalog(): DiaTestCatalogEntry[] {
  return buildTestCatalogCache().map((r) => r.entry);
}

function instantiateCatalogRow(row: DiaTestCatalogInternalEntry): DiaEquipItem | null {
  if (row.uniqueDef) {
    const u = row.uniqueDef;
    const base = DIA_D2_BASE_MAP[u.baseId];
    if (!base) return null;
    return buildDiaD2EquipInstance(base, Math.max(87, u.qlvl), 'unique', {
      specificUnique: u,
      allowEthereal: false,
    });
  }
  if (row.setPieceDef) {
    const sp = row.setPieceDef;
    const base = DIA_D2_BASE_MAP[sp.baseId];
    if (!base) return null;
    return buildDiaD2EquipInstance(base, Math.max(85, sp.qlvl), 'set', {
      specificSetPiece: sp,
      allowEthereal: false,
    });
  }
  if (row.runewordDef) {
    const rw = row.runewordDef;
    const matchingHigh = DIA_D2_BASES.filter(
      (b) => rw.allowedSubtypes.includes(b.subtype as DiaBaseSubtype) && b.maxSockets >= rw.runes.length,
    ).sort((a, b) => a.reqLevel - b.reqLevel || a.maxSockets - b.maxSockets);
    const fallbackPool = DIA_D2_BASES.filter((b) =>
      rw.allowedSubtypes.includes(b.subtype as DiaBaseSubtype),
    ).sort((a, b) => b.maxSockets - a.maxSockets);
    const base =
      matchingHigh.length > 0
        ? matchingHigh[Math.min(matchingHigh.length - 1, Math.floor(matchingHigh.length * 0.65))]
        : fallbackPool[0] || DIA_D2_BASE_MAP.archon_plate;
    let inst = buildDiaD2EquipInstance(base, Math.max(85, rw.reqLevel), 'normal', {
      forceSockets: rw.runes.length,
      allowEthereal: false,
    });
    const entries = rw.runes
      .map((rid) => getSocketStatsForTargetSlot(inst.slot, 'rune', rid)?.entry)
      .filter(Boolean) as NonNullable<DiaEquipItem['socketed']>;
    inst = recomputeSocketedItem({ ...inst, socketed: entries });
    return inst;
  }
  return null;
}

export function buildDiaTestCatalogItem(
  idOrNum: number | string,
): { entry: DiaTestCatalogEntry; item: DiaEquipItem } | null {
  const rows = buildTestCatalogCache();
  let found: DiaTestCatalogInternalEntry | undefined;
  const num = typeof idOrNum === 'number' ? idOrNum : /^\d+$/.test(String(idOrNum).trim()) ? parseInt(String(idOrNum).trim(), 10) : NaN;
  if (Number.isFinite(num)) {
    found = rows.find((r) => r.entry.numId === num);
  } else {
    const needle = String(idOrNum).trim().toLowerCase();
    found = rows.find((r) => r.entry.strId.toLowerCase() === needle);
  }
  if (!found) return null;
  const item = instantiateCatalogRow(found);
  if (!item) return null;
  return { entry: found.entry, item };
}

export function buildAllDiaTestCatalogItems(): DiaEquipItem[] {
  const rows = buildTestCatalogCache();
  const out: DiaEquipItem[] = [];
  for (const row of rows) {
    const inst = instantiateCatalogRow(row);
    if (inst) out.push(inst);
  }
  return out;
}
