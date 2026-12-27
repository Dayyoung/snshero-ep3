import { QuestArenaEngine } from '../quest/arenaEngine';
import {
  DIA_CLASS_MAP,
  findSkillInClass,
  getActiveDiaMovementSkill,
  type DiaClassId,
  type DiaSkillDef,
  type DiaSkillIconKind,
} from './diaSkillsData';
import { isDiaQuarterViewEnabled } from './diaViewMode';
import { getDiaUiVfxImage } from './diaUiVfxAssets';
import {
  applyDiaResistanceToDamage,
  bankEarlyDiaSkillPoints,
  classifyDiaSkillShapeshiftRule,
  collectDiaDropPayload,
  computeDiaScaledXp,
  computeDiaSkillSynergyBonus,
  getActiveDiaShapeshiftForm,
  getDefaultDiaShapeshiftForm,
  getDiaLiveCombatBuffs,
  getDiaRpgState,
  getDiaStatsRevision,
  getEffectiveSkillRank,
  grantAndInvestDiaBuildFromTower,
  grantAndInvestDiaSkillFromTower,
  pickDiaSkillChoices,
  refreshDiaDerivedStateOnly,
  setActiveDiaShapeshiftForm,
  setDiaLiveCombatBuff,
  syncDiaArenaLevel,
  tickDiaShapeshiftState,
  triggerTemporaryDiaFormShift,
  useDiaBeltSlot,
  wearDiaEquippedDurability,
  type DiaRpgProfile,
} from './diaRpgState';
import { DIA_D2_POTION_MAP } from './diaD2ConsumablesAndRunes';
import {
  computeD2CrushingBlowDamage,
  computeD2MonsterAttackRating,
  computeD2OpenWoundsDps,
  getD2BattleOrdersLifeManaPct,
  getD2DifficultyLeechMult,
  getD2FcrCastIntervalMult,
  getD2FhrStunReduction,
  getD2FrwSpeedMult,
  getD2HolyShieldBonuses,
  getD2IasAttackSpeedMult,
  getD2ShoutDefPct,
  getD2SkillCastDelaySec,
  getD2SkillManaCost,
  inferDiaSkillElement,
  rollD2EnemyHitPlayer,
  rollD2HitChance,
  rollD2MonsterResistances,
  resolveD2ElementalResistance,
  type DiaCombatElement,
} from './diaD2CombatFormulas';
import { DIA_MERC_TEMPLATE_MAP } from './diaD2MercenaryAndWorld';
import type { DiaSunderElement } from './diaItemsData';
import {
  computeAuthenticD2Mlvl,
  isSantaDropBoostActive,
  rollD2ActBossDrops,
  rollD2MonsterDrops,
  type DiaDropPayload,
  type DiaMonsterArchetype,
} from './diaDropEngine';
import { getDiaActBossForEpisode } from './diaActBossConfig';
import {
  ALL_DIA_CLASS_IDS,
  ALL_DIA_COMBAT_SPRITE_KEYS,
  ALL_DIA_SUMMON_SPRITE_KEYS,
  DIA_CLASS_ANIM_META,
  DIA_SUMMON_SHEET_FRAME_COUNT,
  getDiaClassAnimSheetUrl,
  getDiaCombatSpriteUrl,
  getDiaSkillIconUrl,
  getDiaSummonSheetUrl,
  isDiaSummonSpriteKey,
  type DiaCombatSpriteKey,
} from './diaSkillSpriteMap';
import {
  getDiaZeldaVfxImage,
  preloadDiaZeldaWorldAssets,
  type DiaZeldaVfxKey,
} from './diaZeldaWorldAssets';
import {
  getDiaSkillVfxImage,
  type DiaSkillVfxKey,
} from './diaSkillVfxAssets';

/* ============================================================================
 * 1. Dedicated Combat Sprite Loader (48 Static + 24 4-Frame Animated Summon Sheets)
 *    Completely decoupled from the 240 Carved Slate-Stone UI Skill Tiles!
 * ========================================================================== */

const COMBAT_SPRITE_CACHE: Partial<Record<DiaCombatSpriteKey, HTMLImageElement>> = {};
const SUMMON_SHEET_CACHE: Partial<Record<DiaCombatSpriteKey, HTMLImageElement>> = {};
const CLASS_ANIM_SHEET_CACHE: Partial<Record<DiaClassId, HTMLImageElement>> = {};

export function getDiaCombatSpriteImage(key: DiaCombatSpriteKey): HTMLImageElement | null {
  if (typeof window === 'undefined') return null;
  let img = COMBAT_SPRITE_CACHE[key];
  if (!img) {
    img = new Image();
    img.src = getDiaCombatSpriteUrl(key);
    COMBAT_SPRITE_CACHE[key] = img;
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function getDiaSummonSheetImage(key: DiaCombatSpriteKey): HTMLImageElement | null {
  if (typeof window === 'undefined' || !isDiaSummonSpriteKey(key)) return null;
  let img = SUMMON_SHEET_CACHE[key];
  if (!img) {
    img = new Image();
    img.src = getDiaSummonSheetUrl(key);
    SUMMON_SHEET_CACHE[key] = img;
  }
  return img.complete && img.naturalWidth >= DIA_SUMMON_SHEET_FRAME_COUNT * 32 ? img : null;
}

export function getDiaClassAnimSheetImage(classId: DiaClassId): HTMLImageElement | null {
  if (typeof window === 'undefined') return null;
  let img = CLASS_ANIM_SHEET_CACHE[classId];
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = getDiaClassAnimSheetUrl(classId);
    CLASS_ANIM_SHEET_CACHE[classId] = img;
  }
  return img.complete && img.naturalWidth >= DIA_CLASS_ANIM_META.cols * 64 ? img : null;
}

function preloadAllCombatSprites(): void {
  // No-op: combat, summon, and class anim sprites lazy-load on demand in getters
  // to avoid firing 87+ simultaneous HTTP requests on boot (prevents HTTP 429 bursts).
}

/* ============================================================================
 * 2. Authentic Diablo II Visual & Combat Entities
 * ========================================================================== */

type DiaZoneKind =
  | 'meteor_target'
  | 'burning_pyre'
  | 'blizzard'
  | 'firewall'
  | 'bone_wall'
  | 'bone_prison'
  | 'poison_cloud'
  | 'miasma_cloud'
  | 'fissure'
  | 'volcano'
  | 'armageddon'
  | 'sigil_lethargy'
  | 'sigil_rancor'
  | 'sigil_death'
  | 'apocalypse'
  | 'abyss'
  | 'grim_ward';

interface DiaGroundZone {
  kind: DiaZoneKind;
  x: number;
  y: number;
  angle: number;
  radius: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  dmg: number;
  color: string;
  triggered?: boolean;
  followPlayer?: boolean;
  element?: DiaCombatElement;
}

type DiaArcKind =
  | 'lightning_chain'
  | 'sky_bolt'
  | 'ring_nova'
  | 'lightning_nova'
  | 'frost_nova'
  | 'chevron_wave'
  | 'slash_flurry'
  | 'whirlwind_spin'
  | 'corpse_gore'
  | 'warcry_wave'
  | 'heal_pulse'
  | 'curse_burst'
  | 'holy_wave'
  | 'shadow_veil';

interface DiaArcEffect {
  kind: DiaArcKind;
  x: number;
  y: number;
  angle: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
  secondaryColor: string;
  points?: Array<{ x: number; y: number }>;
  seed: number;
  vfxKey?: DiaSkillVfxKey;
}

interface DiaSummonEntity {
  id: string;
  skillId: string;
  spriteKey: DiaCombatSpriteKey;
  role: 'melee' | 'ranged' | 'turret' | 'spirit' | 'vine';
  name: string;
  x: number;
  y: number;
  facingLeft: boolean;
  size: number;
  speed: number;
  dmg: number;
  atkRange: number;
  atkCd: number;
  atkTimer: number;
  life: number;
  maxLife: number;
  color: string;
  bobPhase: number;
  lungeTimer: number;
  animTime: number;
  isMoving: boolean;
  attackAnimTimer: number;
  projSpriteKey?: DiaCombatSpriteKey;
  mageElement?: 'fire' | 'cold' | 'lightning' | 'poison';
}

interface DiaSpriteProjectile {
  spriteKey: DiaCombatSpriteKey;
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  size: number;
  hitRadius: number;
  dmg: number;
  pierce: number;
  life: number;
  maxLife: number;
  rot: number;
  spinSpeed: number;
  homing: boolean;
  zigzag?: boolean;
  boomerangOrigin?: { x: number; y: number; returned?: boolean };
  spiralOriginX?: number;
  spiralOriginY?: number;
  spiralAngle?: number;
  spiralRadius?: number;
  orbSprayTimer?: number;
  orbSprayPhase?: number;
  explodeRadius?: number;
  chill?: boolean;
  burn?: boolean;
  poisonTrailTimer?: number;
  miasmaOnHit?: boolean;
  lightningFurySplit?: boolean;
  additive: boolean;
  color: string;
  trail: Array<{ x: number; y: number }>;
  hitIds: Set<any>;
  element?: DiaCombatElement;
}

interface DiaOrbitalShield {
  skillId: string;
  spriteKey?: DiaCombatSpriteKey;
  orbColor?: string;
  angle: number;
  radius: number;
  size: number;
  dmg: number;
  life: number;
  maxLife: number;
  hitCd: number;
  color: string;
}

const ICON_COLOR: Record<DiaSkillIconKind, string> = {
  bow: '#e2c275',
  spear: '#facc15',
  fire: '#f97316',
  cold: '#38bdf8',
  lightning: '#e0f2fe',
  poison: '#4ade80',
  claw: '#e11d48',
  shadow: '#a855f7',
  trap: '#fb923c',
  skull: '#d6d3d1',
  bone: '#f5f5f4',
  curse: '#fb7185',
  axe: '#ef4444',
  warcry: '#f59e0b',
  mastery: '#d4af37',
  holy: '#fef08a',
  aura_off: '#fbbf24',
  aura_def: '#60a5fa',
  shield: '#93c5fd',
  nature: '#34d399',
  beast: '#d97706',
  demon: '#dc2626',
  eldritch: '#c084fc',
  chaos: '#a855f7',
  passive: '#d4af37',
  summon: '#86efac',
};

/* ============================================================================
 * 3. Summon & Turret Definitions (Authentic Diablo II Roster)
 * ========================================================================== */

interface SummonSpec {
  spriteKey: DiaCombatSpriteKey;
  role: 'melee' | 'ranged' | 'turret' | 'spirit' | 'vine';
  maxCount: (rank: number) => number;
  size: number;
  speed: number;
  atkRange: number;
  atkCd: number;
  duration: number;
  dmgMult: number;
  projSpriteKey?: DiaCombatSpriteKey;
}

export const SUMMON_SKILL_CONFIG: Record<string, SummonSpec> = {
  // Necromancer Summons (7 distinct authentic D2R types!)
  nec_raise_skeleton: {
    spriteKey: 'sum_nec_skeleton',
    role: 'melee',
    // Exact D2R Raise Skeleton formula: Lv1=1, Lv2=2, Lv3=3, then 3 + floor((r - 3) / 3) => 4 at Lv6, 5 at Lv9, 8 at Lv18
    maxCount: (r) => {
      const rank = Math.max(1, Math.floor(r || 1));
      return rank <= 3 ? rank : 3 + Math.floor((rank - 3) / 3);
    },
    size: 48,
    speed: 185,
    atkRange: 46,
    atkCd: 0.7,
    duration: 36,
    dmgMult: 0.78,
  },
  nec_raise_skeletal_mage: {
    spriteKey: 'sum_nec_mage',
    role: 'ranged',
    // Exact D2R Raise Skeletal Mage formula: Lv1=1, Lv2=2, Lv3=3, then 3 + floor((r - 3) / 3)
    maxCount: (r) => {
      const rank = Math.max(1, Math.floor(r || 1));
      return rank <= 3 ? rank : 3 + Math.floor((rank - 3) / 3);
    },
    size: 48,
    speed: 145,
    atkRange: 255,
    atkCd: 0.98,
    duration: 36,
    dmgMult: 0.85,
    projSpriteKey: 'proj_fireball',
  },
  nec_clay_golem: {
    spriteKey: 'sum_nec_clay_golem',
    role: 'melee',
    maxCount: () => 1,
    size: 64,
    speed: 145,
    atkRange: 58,
    atkCd: 0.92,
    duration: 42,
    dmgMult: 1.28,
  },
  nec_blood_golem: {
    spriteKey: 'sum_nec_blood_golem',
    role: 'melee',
    maxCount: () => 1,
    size: 64,
    speed: 158,
    atkRange: 60,
    atkCd: 0.86,
    duration: 42,
    dmgMult: 1.42,
  },
  nec_iron_golem: {
    spriteKey: 'sum_nec_iron_golem',
    role: 'melee',
    maxCount: () => 1,
    size: 66,
    speed: 158,
    atkRange: 60,
    atkCd: 0.84,
    duration: 42,
    dmgMult: 1.54,
  },
  nec_fire_golem: {
    spriteKey: 'sum_nec_fire_golem',
    role: 'melee',
    maxCount: () => 1,
    size: 68,
    speed: 165,
    atkRange: 64,
    atkCd: 0.8,
    duration: 42,
    dmgMult: 1.7,
  },
  nec_revive: {
    spriteKey: 'sum_nec_revive',
    role: 'melee',
    // D2R Revive: 1 per skill level (capped at 20 for arena readability)
    maxCount: (r) => Math.min(20, Math.max(1, Math.floor(r || 1))),
    size: 58,
    speed: 185,
    atkRange: 54,
    atkCd: 0.72,
    duration: 34,
    dmgMult: 1.18,
  },
  // Amazon Valkyrie & Decoy
  ama_valkyrie: {
    spriteKey: 'sum_ama_valkyrie',
    role: 'melee',
    maxCount: () => 1,
    size: 62,
    speed: 195,
    atkRange: 58,
    atkCd: 0.68,
    duration: 40,
    dmgMult: 1.55,
  },
  ama_decoy: {
    spriteKey: 'sum_ama_decoy',
    role: 'turret',
    maxCount: () => 1,
    size: 54,
    speed: 0,
    atkRange: 230,
    atkCd: 1.05,
    duration: 24,
    dmgMult: 0.9,
    projSpriteKey: 'proj_arrow',
  },
  // Assassin Shadow Clones & 5 Sentry Traps
  asn_shadow_warrior: {
    spriteKey: 'sum_asn_shadow',
    role: 'melee',
    maxCount: () => 1,
    size: 54,
    speed: 215,
    atkRange: 52,
    atkCd: 0.6,
    duration: 36,
    dmgMult: 1.28,
  },
  asn_shadow_master: {
    spriteKey: 'sum_asn_shadow',
    role: 'melee',
    maxCount: () => 1,
    size: 58,
    speed: 230,
    atkRange: 56,
    atkCd: 0.54,
    duration: 40,
    dmgMult: 1.62,
  },
  asn_charged_bolt_sentry: {
    spriteKey: 'sum_asn_lightning_trap',
    role: 'turret',
    // D2R Assassin Traps share a global max cap of 5
    maxCount: () => 5,
    size: 46,
    speed: 0,
    atkRange: 260,
    atkCd: 0.88,
    duration: 24,
    dmgMult: 0.88,
  },
  asn_wake_of_fire: {
    spriteKey: 'sum_asn_fire_trap',
    role: 'turret',
    maxCount: () => 5,
    size: 46,
    speed: 0,
    atkRange: 250,
    atkCd: 0.92,
    duration: 24,
    dmgMult: 0.98,
  },
  asn_lightning_sentry: {
    spriteKey: 'sum_asn_lightning_trap',
    role: 'turret',
    maxCount: () => 5,
    size: 50,
    speed: 0,
    atkRange: 300,
    atkCd: 0.8,
    duration: 26,
    dmgMult: 1.22,
  },
  asn_wake_of_inferno: {
    spriteKey: 'sum_asn_fire_trap',
    role: 'turret',
    maxCount: () => 5,
    size: 50,
    speed: 0,
    atkRange: 260,
    atkCd: 0.72,
    duration: 26,
    dmgMult: 1.15,
    projSpriteKey: 'proj_fireball',
  },
  asn_death_sentry: {
    spriteKey: 'sum_asn_death_trap',
    role: 'turret',
    maxCount: () => 5,
    size: 52,
    speed: 0,
    atkRange: 310,
    atkCd: 0.78,
    duration: 28,
    dmgMult: 1.35,
  },
  // Sorceress 3-Headed Hydra (D2R 2.4+ allows up to 6 active hydras)
  sor_hydra: {
    spriteKey: 'sum_sor_hydra',
    role: 'turret',
    maxCount: () => 6,
    size: 58,
    speed: 0,
    atkRange: 285,
    atkCd: 0.62,
    duration: 22,
    dmgMult: 1.12,
    projSpriteKey: 'proj_fireball',
  },
  // Druid Ravens, Wolves, Grizzly, Spirits & Vines (Exact D2R caps)
  dru_raven: {
    spriteKey: 'sum_dru_raven',
    role: 'melee',
    maxCount: (r) => Math.min(5, Math.max(1, Math.floor(r || 1))),
    size: 40,
    speed: 245,
    atkRange: 42,
    atkCd: 0.6,
    duration: 28,
    dmgMult: 0.72,
  },
  dru_spirit_wolf: {
    spriteKey: 'sum_dru_spirit_wolf',
    role: 'melee',
    maxCount: (r) => Math.min(5, Math.max(1, Math.floor(r || 1))),
    size: 50,
    speed: 215,
    atkRange: 48,
    atkCd: 0.68,
    duration: 34,
    dmgMult: 0.92,
  },
  dru_dire_wolf: {
    spriteKey: 'sum_dru_dire_wolf',
    role: 'melee',
    maxCount: (r) => Math.min(3, Math.max(1, Math.floor(r || 1))),
    size: 56,
    speed: 205,
    atkRange: 52,
    atkCd: 0.7,
    duration: 36,
    dmgMult: 1.24,
  },
  dru_grizzly: {
    spriteKey: 'sum_dru_grizzly',
    role: 'melee',
    maxCount: () => 1,
    size: 70,
    speed: 175,
    atkRange: 64,
    atkCd: 0.84,
    duration: 42,
    dmgMult: 1.78,
  },
  dru_oak_sage: {
    spriteKey: 'sum_dru_oak_sage',
    role: 'spirit',
    maxCount: () => 1,
    size: 42,
    speed: 170,
    atkRange: 180,
    atkCd: 1.8,
    duration: 40,
    dmgMult: 0.5,
  },
  dru_heart_of_wolverine: {
    spriteKey: 'sum_dru_oak_sage',
    role: 'spirit',
    maxCount: () => 1,
    size: 44,
    speed: 175,
    atkRange: 180,
    atkCd: 1.6,
    duration: 40,
    dmgMult: 0.65,
  },
  dru_spirit_of_barbs: {
    spriteKey: 'sum_dru_oak_sage',
    role: 'spirit',
    maxCount: () => 1,
    size: 44,
    speed: 175,
    atkRange: 180,
    atkCd: 1.5,
    duration: 40,
    dmgMult: 0.75,
  },
  dru_poison_creeper: {
    spriteKey: 'sum_dru_vine',
    role: 'vine',
    maxCount: () => 1,
    size: 46,
    speed: 195,
    atkRange: 56,
    atkCd: 1.0,
    duration: 32,
    dmgMult: 0.88,
  },
  dru_carrion_vine: {
    spriteKey: 'sum_dru_vine',
    role: 'vine',
    maxCount: () => 1,
    size: 46,
    speed: 195,
    atkRange: 56,
    atkCd: 1.0,
    duration: 32,
    dmgMult: 0.92,
  },
  dru_solar_creeper: {
    spriteKey: 'sum_dru_vine',
    role: 'vine',
    maxCount: () => 1,
    size: 46,
    speed: 195,
    atkRange: 56,
    atkCd: 1.0,
    duration: 32,
    dmgMult: 0.95,
  },
  // Warlock Enslaved Demons (D2R Reign of the Warlock)
  war_summon_goatman: {
    spriteKey: 'sum_war_goatman',
    role: 'melee',
    maxCount: (r) => Math.min(3, 1 + Math.floor(r / 2)),
    size: 56,
    speed: 195,
    atkRange: 54,
    atkCd: 0.72,
    duration: 36,
    dmgMult: 1.08,
  },
  war_summon_tainted: {
    spriteKey: 'sum_war_tainted',
    role: 'ranged',
    maxCount: (r) => Math.min(3, 1 + Math.floor(r / 2)),
    size: 56,
    speed: 158,
    atkRange: 260,
    atkCd: 0.92,
    duration: 36,
    dmgMult: 1.16,
    projSpriteKey: 'proj_fireball',
  },
  war_summon_defiler: {
    spriteKey: 'sum_war_defiler',
    role: 'ranged',
    maxCount: (r) => Math.min(2, 1 + Math.floor(r / 4)),
    size: 60,
    speed: 175,
    atkRange: 240,
    atkCd: 0.88,
    duration: 38,
    dmgMult: 1.38,
    projSpriteKey: 'proj_miasma_orb',
  },
  war_bind_demon: {
    spriteKey: 'sum_war_bound_demon',
    role: 'melee',
    maxCount: () => 1,
    size: 72,
    speed: 198,
    atkRange: 66,
    atkCd: 0.66,
    duration: 45,
    dmgMult: 1.85,
  },
};

/* ============================================================================
 * 4. Authentic Diablo II Paladin Underfoot Aura & Overhead Curse Renderers
 * ========================================================================== */

const PALADIN_AURA_IDS = [
  'pal_fanaticism',
  'pal_conviction',
  'pal_holy_shock',
  'pal_holy_freeze',
  'pal_concentration',
  'pal_sanctuary',
  'pal_salvation',
  'pal_redemption',
  'pal_meditation',
  'pal_vigor',
  'pal_holy_fire',
  'pal_blessed_aim',
  'pal_thorns',
  'pal_cleansing',
  'pal_defiance',
  'pal_resist_lightning',
  'pal_resist_cold',
  'pal_resist_fire',
  'pal_might',
  'pal_prayer',
] as const;

export function getActivePaladinAura(profile: DiaRpgProfile): string | null {
  if (profile.classId !== 'paladin') return null;
  let bestId: string | null = null;
  let bestScore = -1;
  for (let idx = 0; idx < PALADIN_AURA_IDS.length; idx++) {
    const id = PALADIN_AURA_IDS[idx];
    const r = profile.skills[id] || 0;
    if (r <= 0) continue;
    // Higher tier + higher invested rank wins active display aura
    const score = r * 10 + (PALADIN_AURA_IDS.length - idx);
    if (score > bestScore) {
      bestScore = score;
      bestId = id;
    }
  }
  return bestId;
}

const PALADIN_AURA_VFX_MAP: Record<string, DiaSkillVfxKey> = {
  pal_fanaticism: 'aura_pal_fanaticism',
  pal_conviction: 'aura_pal_conviction',
  pal_might: 'aura_pal_might',
  pal_holy_freeze: 'aura_pal_holy_freeze',
  pal_resist_cold: 'aura_pal_holy_freeze',
  pal_holy_shock: 'aura_pal_holy_shock',
  pal_resist_lightning: 'aura_pal_holy_shock',
  pal_holy_fire: 'aura_pal_holy_fire',
  pal_thorns: 'aura_pal_holy_fire',
  pal_resist_fire: 'aura_pal_holy_fire',
  pal_sanctuary: 'aura_pal_sanctuary',
  pal_prayer: 'aura_pal_prayer',
  pal_cleansing: 'aura_pal_prayer',
  pal_salvation: 'aura_pal_prayer',
  pal_redemption: 'aura_pal_prayer',
  pal_concentration: 'aura_pal_concentration',
  pal_meditation: 'aura_pal_concentration',
  pal_vigor: 'aura_pal_concentration',
  pal_blessed_aim: 'aura_pal_concentration',
  pal_defiance: 'aura_pal_concentration',
};

export function drawDiabloAuraUnderfoot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  auraId: string,
  nowMs: number,
): void {
  const vfxKey = PALADIN_AURA_VFX_MAP[auraId] || 'aura_pal_concentration';
  const vfxImg = getDiaSkillVfxImage(vfxKey);
  if (vfxImg) {
    const tSec = nowMs * 0.001;
    const pulse = 1 + 0.05 * Math.sin(tSec * 3.4);
    const outerHalf = rx * 0.86 * pulse;
    const innerHalf = outerHalf * 0.68;
    const rot = tSec * 0.95;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.52);
    ctx.globalCompositeOperation = 'lighter';

    ctx.save();
    ctx.globalAlpha = 0.78;
    ctx.rotate(rot);
    ctx.drawImage(vfxImg, -outerHalf, -outerHalf, outerHalf * 2, outerHalf * 2);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.38;
    ctx.rotate(-rot * 0.72);
    ctx.drawImage(vfxImg, -innerHalf, -innerHalf, innerHalf * 2, innerHalf * 2);
    ctx.restore();

    ctx.restore();
    return;
  }

  const ry = rx * 0.5;
  const t = nowMs * 0.0022;
  ctx.save();
  ctx.translate(x, y);

  if (auraId === 'pal_fanaticism') {
    // Fierce orange-gold radiating spiked crown waves (Verified D2 Fanaticism)
    const pulse = 0.86 + 0.14 * Math.sin(t * 2.4);
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.88)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2 + t * 0.8;
      const rMod = i % 2 === 0 ? 1.12 * pulse : 0.72;
      const px = Math.cos(a) * rx * rMod;
      const py = Math.sin(a) * ry * rMod;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    const waveR = (nowMs % 900) / 900;
    ctx.save();
    ctx.scale(1, ry / Math.max(1, rx));
    const fanR = rx * (0.5 + waveR * 0.75);
    const fanGrad = ctx.createRadialGradient(0, 0, fanR * 0.2, 0, 0, fanR);
    fanGrad.addColorStop(0, 'rgba(253, 224, 71, 0)');
    fanGrad.addColorStop(0.65, `rgba(253, 224, 71, ${(0.34 * (1 - waveR)).toFixed(3)})`);
    fanGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = fanGrad;
    ctx.beginPath();
    ctx.arc(0, 0, fanR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (auraId === 'pal_conviction') {
    // Verified D2 Conviction: Soft emerald radial glow + interlocking rotating rune spokes (no hard border)
    ctx.save();
    ctx.scale(1, ry / Math.max(1, rx));
    const convGrad = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx * 1.1);
    convGrad.addColorStop(0, 'rgba(34, 197, 94, 0.34)');
    convGrad.addColorStop(0.65, 'rgba(134, 239, 172, 0.16)');
    convGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = convGrad;
    ctx.beginPath();
    ctx.arc(0, 0, rx * 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.82)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - t * 0.9;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * rx * 0.68, Math.sin(a) * ry * 0.68);
      ctx.lineTo(Math.cos(a) * rx * 1.05, Math.sin(a) * ry * 1.05);
      ctx.stroke();
    }
  } else if (auraId === 'pal_might') {
    // Verified D2 Might: Narrow yellow triangles rotating clockwise underfoot
    ctx.fillStyle = 'rgba(250, 204, 21, 0.82)';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + t * 1.25;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * rx * 1.08, Math.sin(a) * ry * 1.08);
      ctx.lineTo(Math.cos(a - 0.14) * rx * 0.68, Math.sin(a - 0.14) * ry * 0.68);
      ctx.lineTo(Math.cos(a + 0.14) * rx * 0.68, Math.sin(a + 0.14) * ry * 0.68);
      ctx.closePath();
      ctx.fill();
    }
  } else if (auraId === 'pal_holy_freeze' || auraId === 'pal_resist_cold') {
    // Icy blue-lavender pulsing 6-point snowflake starburst (soft frost glow, no hard circle)
    ctx.save();
    ctx.scale(1, ry / Math.max(1, rx));
    const iceGrad = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx * 1.08);
    iceGrad.addColorStop(0, 'rgba(125, 211, 252, 0.34)');
    iceGrad.addColorStop(0.65, 'rgba(56, 189, 248, 0.14)');
    iceGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = iceGrad;
    ctx.beginPath();
    ctx.arc(0, 0, rx * 1.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#e0f2fe';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + t * 0.55;
      ctx.beginPath();
      ctx.moveTo(-Math.cos(a) * rx * 0.95, -Math.sin(a) * ry * 0.95);
      ctx.lineTo(Math.cos(a) * rx * 0.95, Math.sin(a) * ry * 0.95);
      ctx.stroke();
    }
  } else if (auraId === 'pal_holy_shock' || auraId === 'pal_resist_lightning') {
    // Electric blue-white crackling jagged ring
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const jit = 0.88 + 0.2 * Math.sin(i * 7.3 + nowMs * 0.03);
      const px = Math.cos(a) * rx * jit;
      const py = Math.sin(a) * ry * jit;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  } else if (auraId === 'pal_holy_fire' || auraId === 'pal_thorns' || auraId === 'pal_resist_fire') {
    // Spiky red-orange radiating flame/thorn ring
    ctx.strokeStyle = auraId === 'pal_thorns' ? '#fb923c' : '#ef4444';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    for (let i = 0; i <= 18; i++) {
      const a = (i / 18) * Math.PI * 2 - t;
      const rMod = i % 2 === 0 ? 1.1 : 0.76;
      const px = Math.cos(a) * rx * rMod;
      const py = Math.sin(a) * ry * rMod;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  } else {
    // Concentration / Sanctuary / Prayer / Defiance / Meditation / Salvation / Blessed Aim
    const col =
      auraId === 'pal_meditation' || auraId === 'pal_defiance' || auraId === 'pal_sanctuary'
        ? '#93c5fd'
        : auraId === 'pal_prayer' || auraId === 'pal_cleansing'
          ? '#bbf7d0'
          : '#fde68a';
    ctx.save();
    ctx.scale(1, ry / Math.max(1, rx));
    const aGrad = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx * 1.08);
    aGrad.addColorStop(0, col);
    aGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = aGrad;
    ctx.beginPath();
    ctx.arc(0, 0, rx * 1.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.7;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + t * 0.7;
      ctx.moveTo(Math.cos(a) * rx * 0.45, Math.sin(a) * ry * 0.45);
      ctx.lineTo(Math.cos(a) * rx * 1.04, Math.sin(a) * ry * 1.04);
    }
    ctx.stroke();
  }

  ctx.restore();
}

function drawCurseOverhead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  curseId: string,
  nowMs: number,
): void {
  const t = nowMs * 0.005;
  const bobY = Math.sin(t * 1.4) * 2.2;
  const pulse = 0.94 + 0.1 * Math.sin(t * 2.1);
  ctx.save();
  ctx.translate(x, y + bobY);
  ctx.imageSmoothingEnabled = true;

  if (curseId === 'nec_amplify_damage' || curseId === 'nec_iron_maiden' || curseId === 'nec_life_tap' || curseId === 'war_death_mark') {
    const curseImg = getDiaUiVfxImage('vfx_curse_sigil');
    if (curseImg) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.92;
      const sz = 24 * pulse;
      ctx.drawImage(curseImg, -sz * 0.5, -sz * 0.5, sz, sz);
    } else {
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 12);
      g.addColorStop(0, 'rgba(239, 68, 68, 0.85)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (curseId === 'nec_decrepify') {
    const frostImg = getDiaUiVfxImage('vfx_boss_frost_seal');
    if (frostImg) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.88;
      ctx.rotate(t * 0.45);
      const sz = 24 * pulse;
      ctx.drawImage(frostImg, -sz * 0.5, -sz * 0.5, sz, sz);
    }
  } else if (curseId === 'nec_lower_resist') {
    const poisonImg = getDiaUiVfxImage('vfx_boss_poison_ring');
    if (poisonImg) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.88;
      ctx.rotate(-t * 0.7);
      const sz = 24 * pulse;
      ctx.drawImage(poisonImg, -sz * 0.5, -sz * 0.5, sz, sz);
    }
  } else if (curseId === 'nec_dim_vision') {
    const dv = ctx.createRadialGradient(0, 0, 2, 0, 0, 14);
    dv.addColorStop(0, 'rgba(15, 23, 42, 0.92)');
    dv.addColorStop(0.65, 'rgba(148, 163, 184, 0.45)');
    dv.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = dv;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
  } else if (curseId === 'nec_confuse' || curseId === 'stun') {
    const sparkImg = getDiaUiVfxImage('vfx_hit_spark');
    if (sparkImg) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.rotate(t * 0.9);
      const sz = 20 * pulse;
      ctx.drawImage(sparkImg, -sz * 0.5, -sz * 0.5, sz, sz);
    }
  } else {
    const curseImg = getDiaUiVfxImage('vfx_curse_sigil');
    if (curseImg) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.78;
      const sz = 20 * pulse;
      ctx.drawImage(curseImg, -sz * 0.5, -sz * 0.5, sz, sz);
    }
  }

  ctx.restore();
}

/* ============================================================================
 * 5. Safe Engine Helpers
 * ========================================================================== */

function buildTowerDiaChoices(engine: any) {
  const { profile, derived } = getDiaRpgState();
  const classId: DiaClassId = profile.classId || 'paladin';
  const cls = DIA_CLASS_MAP[classId];
  const effectiveLevel = Math.max(profile.level || 1, engine.level || 1);
  const picks = pickDiaSkillChoices(profile, 3, {
    fallbackClassId: classId,
    effectiveLevel,
    seedSalt: Date.now() % 9973,
  });

  return picks.map((item, idx) => ({
    id: `dia:${item.skill.id}`,
    titleKo: `${item.skill.nameKo} (Lv.${item.currentRank}→${item.nextRank})`,
    titleEn: `${item.skill.nameEn} (Lv.${item.currentRank}→${item.nextRank})`,
    descKo: `${item.effectKo} · ${cls.nameKo} 원작 스킬 즉시 발동`,
    descEn: `${item.effectEn} · ${cls.nameEn} authentic D2 skill`,
    badgeKo: `${item.treeNameKo} · Lv.${item.skill.reqLevel}`,
    badgeEn: `${item.treeNameEn} · Lv.${item.skill.reqLevel}`,
    recommended: idx === 0,
  }));
}

function queryMobsSafe(engine: any, x: number, y: number, radius: number): any[] {
  if (typeof engine.queryMobsInRadius === 'function') {
    const buf = engine.queryBuf || [];
    const res = engine.queryMobsInRadius(x, y, radius, buf);
    return Array.isArray(res) ? res.slice() : [];
  }
  const r2 = radius * radius;
  const out: any[] = [];
  for (const m of engine.mobs || []) {
    if (!m || typeof m !== 'object' || m.hp <= 0) continue;
    const dx = m.x - x;
    const dy = m.y - y;
    if (dx * dx + dy * dy <= r2) out.push(m);
  }
  return out;
}

function findNearestMobFrom(engine: any, x: number, y: number, maxRange = 640): any | null {
  let best: any = null;
  let bestD2 = maxRange * maxRange;
  for (const m of engine.mobs || []) {
    if (!m || typeof m !== 'object' || m.hp <= 0) continue;
    const dx = m.x - x;
    const dy = m.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = m;
    }
  }
  return best;
}

type DiaParticleShape = 'dot' | 'cross' | 'shard' | 'spark' | 'ring' | 'star';
type DiaHitFxKind =
  | 'fire'
  | 'cold'
  | 'lightning'
  | 'poison'
  | 'holy'
  | 'magic'
  | 'stun'
  | 'warcry'
  | 'curse'
  | 'shadow'
  | 'physical';

interface DiaJuiceParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape?: DiaParticleShape;
  gravity?: number;
}

interface DiaImpactFlash {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  size: number;
  vfxKey: DiaZeldaVfxKey;
  rot: number;
}

function spawnDiaJuiceParticles(
  engine: any,
  x: number,
  y: number,
  color: string,
  count = 5,
  shape: DiaParticleShape = 'dot',
  gravity = 380,
) {
  if (!engine) return;
  if (!engine.__diaJuiceParticles) engine.__diaJuiceParticles = [];
  const arr: DiaJuiceParticle[] = engine.__diaJuiceParticles;
  const isLow = engine.perfTier === 'low';
  const finalCount = isLow ? Math.max(1, Math.ceil(count * 0.45)) : count;
  const maxCap = isLow ? 48 : 150;
  for (let i = 0; i < finalCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = gravity < 0 ? 18 + Math.random() * 44 : 52 + Math.random() * 115;
    const life = gravity < 0 ? 0.52 + Math.random() * 0.28 : 0.3 + Math.random() * 0.24;
    arr.push({
      x: x + (Math.random() - 0.5) * 16,
      y: y + (Math.random() - 0.5) * 12,
      z: gravity < 0 ? 8 + Math.random() * 16 : 10 + Math.random() * 12,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      vz: gravity < 0 ? 58 + Math.random() * 55 : 85 + Math.random() * 115,
      life,
      maxLife: life,
      size: shape === 'cross' || shape === 'star' ? 4.4 + Math.random() * 2.2 : 3.2 + Math.random() * 2.8,
      color,
      shape,
      gravity,
    });
  }
  if (arr.length > maxCap) arr.splice(0, arr.length - maxCap);
}

function spawnHealParticles(
  engine: any,
  x: number,
  y: number,
  hpGain: number,
  mpGain = 0,
  color = '#4ade80',
  showRing = true,
  vfxKey: DiaSkillVfxKey = 'vfx_pal_heal_aura',
) {
  if (!engine) return;
  const now = Date.now();
  if (hpGain > 0 || !mpGain) {
    spawnDiaJuiceParticles(engine, x, y, color, showRing ? 8 : 5, 'cross', -130);
  }
  if (mpGain > 0) {
    spawnDiaJuiceParticles(engine, x, y, '#60a5fa', showRing ? 6 : 4, 'cross', -140);
  }
  if (showRing && (engine.__diaHealPulseAt || 0) < now - 650) {
    engine.__diaHealPulseAt = now;
    pushArcEffect(engine, {
      kind: 'heal_pulse',
      x,
      y,
      angle: 0,
      radius: 92,
      life: 0.62,
      maxLife: 0.62,
      color,
      secondaryColor: '#fef08a',
      vfxKey,
    });
  }
  if ((hpGain >= 2 || mpGain >= 2) && (engine.__diaHealTxtFxAt || 0) < now - 520) {
    engine.__diaHealTxtFxAt = now;
    const parts: string[] = [];
    if (hpGain >= 2) parts.push(`+${Math.round(hpGain)} HP`);
    if (mpGain >= 2) parts.push(`+${Math.round(mpGain)} MP`);
    pushFloatingTextSafe(
      engine,
      x + (Math.random() - 0.5) * 18,
      y - 38,
      parts.join(' '),
      hpGain >= 2 ? '#4ade80' : '#60a5fa',
      0.85,
      hpGain >= 25,
    );
  }
}

const HIT_FX_SPEC: Record<DiaHitFxKind, { color: string; shape: DiaParticleShape; gravity: number }> = {
  fire: { color: '#f97316', shape: 'dot', gravity: -160 },
  cold: { color: '#7dd3fc', shape: 'shard', gravity: 240 },
  lightning: { color: '#fde047', shape: 'spark', gravity: 80 },
  poison: { color: '#4ade80', shape: 'dot', gravity: -110 },
  holy: { color: '#fef08a', shape: 'star', gravity: -120 },
  magic: { color: '#c084fc', shape: 'shard', gravity: 120 },
  stun: { color: '#fde047', shape: 'star', gravity: -60 },
  warcry: { color: '#fbbf24', shape: 'ring', gravity: 60 },
  curse: { color: '#dc2626', shape: 'ring', gravity: -100 },
  shadow: { color: '#a855f7', shape: 'shard', gravity: -90 },
  physical: { color: '#fb923c', shape: 'spark', gravity: 360 },
};

function pushThrottledElementalDecal(
  engine: any,
  x: number,
  y: number,
  elemOrKind: string,
  radius: number,
  now: number,
) {
  if (!engine || typeof engine.pushGroundDecal !== 'function') return;
  const decalKind: 'scorch' | 'frost' | 'lightning' | 'poison' | null =
    elemOrKind === 'fire' || elemOrKind === 'vfx_fire_burst'
      ? 'scorch'
      : elemOrKind === 'cold' || elemOrKind === 'vfx_frost_nova'
        ? 'frost'
        : elemOrKind === 'lightning' || elemOrKind === 'vfx_lightning_orb'
          ? 'lightning'
          : elemOrKind === 'poison' || elemOrKind === 'vfx_poison_nova'
            ? 'poison'
            : null;
  if (!decalKind) return;
  if ((engine.__diaLastElemDecalAt || 0) > now - 220) return;
  engine.__diaLastElemDecalAt = now;
  engine.pushGroundDecal(x, y, radius, decalKind, 5600);
}

function spawnAoEHitParticles(
  engine: any,
  mob: any,
  kind: DiaHitFxKind,
  now: number,
  count = 5,
) {
  if (!engine || !mob) return;
  if ((mob.__diaHitFxAt || 0) >= now - 130) return;
  mob.__diaHitFxAt = now;
  const spec = HIT_FX_SPEC[kind] || HIT_FX_SPEC.physical;
  spawnDiaJuiceParticles(engine, mob.x, mob.y, spec.color, count, spec.shape, spec.gravity);
  pushThrottledElementalDecal(engine, mob.x, mob.y, kind, mob.isBoss ? 52 : 34, now);
}

function pushDiaImpactFlash(
  engine: any,
  x: number,
  y: number,
  vfxKey: DiaZeldaVfxKey = 'vfx_crit_flash',
  size = 54,
) {
  if (!engine) return;
  if (!engine.__diaImpactFlashes) engine.__diaImpactFlashes = [];
  const arr: DiaImpactFlash[] = engine.__diaImpactFlashes;
  arr.push({
    x,
    y,
    life: 0.22,
    maxLife: 0.22,
    size,
    vfxKey,
    rot: Math.random() * Math.PI * 2,
  });
  if (arr.length > 20) arr.splice(0, arr.length - 20);
  pushThrottledElementalDecal(engine, x, y, vfxKey, Math.max(28, size * 0.68), engine.simNow || Date.now());
}

function ensureMobDiaResistances(engine: any, mob: any, reincarnation: number): Record<DiaCombatElement, number> {
  if (!mob.__diaRes) {
    const seed = Math.abs(Math.floor((Number(mob.id) || Number(mob.maxHp) || 17) * 131 + (mob.x || 0) * 7));
    mob.__diaRes = rollD2MonsterResistances(reincarnation, Boolean(mob.isElite), Boolean(mob.isBoss), seed);
  }
  return mob.__diaRes;
}

function damageMobWithCurseMod(
  engine: any,
  mob: any,
  rawDmg: number,
  stats: any,
  now: number,
  isElemental = false,
  elementOverride?: DiaCombatElement,
): void {
  if (!mob || typeof mob !== 'object' || mob.hp <= 0) return;
  const { profile, derived } = getDiaRpgState();
  const elem: DiaCombatElement =
    elementOverride ||
    engine.__diaActiveSkillElement ||
    (isElemental ? 'fire' : 'physical');

  const mobResMap = ensureMobDiaResistances(engine, mob, derived.reincarnation);
  const curse = mob.__diaCurse;
  const hasLowerResist = Boolean(curse && curse.until > now && curse.id === 'nec_lower_resist');
  const hasAmplify = Boolean(curse && curse.until > now && curse.id === 'nec_amplify_damage');
  const hasDecrepify = Boolean(curse && curse.until > now && curse.id === 'nec_decrepify');
  const hasConviction = Boolean(derived.hasConvictionAura || (mob.__diaConvictedUntil || 0) > now);

  const enemyPierce =
    elem === 'fire'
      ? derived.enemyFireRes
      : elem === 'cold'
        ? derived.enemyColdRes
        : elem === 'lightning'
          ? derived.enemyLightRes
          : elem === 'poison'
            ? derived.enemyPoisonRes
            : 0;

  const resOutcome = resolveD2ElementalResistance(mobResMap[elem] || 0, elem, {
    sunderElements: derived.sunderElements as DiaSunderElement[],
    hasConvictionAura: hasConviction,
    hasLowerResist,
    hasAmplifyDamage: hasAmplify,
    hasDecrepify,
    enemyPiercePct: enemyPierce,
  });

  if (resOutcome.immune) {
    if ((mob.__diaImmuneTxtAt || 0) < now - 800) {
      mob.__diaImmuneTxtAt = now;
      pushFloatingTextSafe(
        engine,
        mob.x,
        mob.y - (mob.radius || 18) - 18,
        engine.lang === 'ko' ? '면역!' : 'IMMUNE',
        '#cbd5e1',
        0.75,
        false,
      );
    }
    return;
  }

  // Authentic Diablo II Physical Chance-to-Hit (Attack Rating vs Monster Defense & Level)
  if (elem === 'physical' && !engine.__diaIgnoreHitRoll) {
    const mlvl = Math.max(1, (engine.level || 1) + derived.reincarnation * 18);
    const rawMDef = Math.round(mlvl * 14 + (mob.isBoss ? 180 : mob.isElite ? 90 : 0));
    const cryDefRed =
      (mob.__diaBattleCryUntil || 0) > now ? Math.min(90, Number(mob.__diaBattleCryDefRedPct) || 50) : 0;
    const mDef = Math.max(0, Math.round(rawMDef * (1 - cryDefRed / 100)));
    const hitRoll = rollD2HitChance(derived.attackRating, mDef, Math.max(1, profile.level), mlvl);
    if (!hitRoll.hit) {
      if ((mob.__diaMissTxtAt || 0) < now - 650) {
        mob.__diaMissTxtAt = now;
        pushFloatingTextSafe(
          engine,
          mob.x,
          mob.y - (mob.radius || 18) - 14,
          engine.lang === 'ko' ? '빗나감' : 'MISS',
          '#94a3b8',
          0.6,
          false,
        );
      }
      return;
    }
  }

  let mult = resOutcome.multiplier;
  if (curse && curse.until > now) {
    if (curse.id === 'war_death_mark' || curse.id === 'war_hex_bane') mult += 0.32;
  }

  let finalDmg = Math.max(1, Math.round(rawDmg * mult));

  // Authentic D2R Life Tap curse: 50% of physical damage dealt returned as Life, ignoring Nightmare/Hell leech penalties!
  if (curse && curse.until > now && curse.id === 'nec_life_tap' && elem === 'physical' && engine.hp < engine.maxHp) {
    const tapHeal = Math.min(Math.max(5, Math.round(engine.maxHp * 0.35)), Math.max(3, Math.round(finalDmg * 0.5)));
    engine.hp = Math.min(engine.maxHp, engine.hp + tapHeal);
    spawnHealParticles(engine, engine.playerX, engine.playerY, tapHeal, 0, '#f43f5e', false);
  }

  // Physical combat procs: Deadly Strike (2x), Crushing Blow (% Current HP), Open Wounds (8s bleed + stop regen), Life/Mana Steal
  if (elem === 'physical' && !engine.__diaSkipPhysicalProcs) {
    if (derived.dsPct > 0 && Math.random() * 100 < derived.dsPct) {
      finalDmg *= 2;
      if ((mob.__diaDsTxtAt || 0) < now - 650) {
        mob.__diaDsTxtAt = now;
        pushFloatingTextSafe(
          engine,
          mob.x + 12,
          mob.y - (mob.radius || 18) - 22,
          engine.lang === 'ko' ? '치명 2배!' : 'DEADLY!',
          '#f97316',
          0.7,
          true,
        );
      }
    }

    if (derived.cbPct > 0 && Math.random() * 100 < derived.cbPct) {
      const isRangedWpn = profile.equipment.weapon?.subtype === 'bow';
      const rawCb = computeD2CrushingBlowDamage(
        mob.hp,
        Boolean(mob.isBoss || mob.isElite),
        isRangedWpn,
        resOutcome.multiplier,
      );
      const cbCap = Math.max(45, finalDmg * 4);
      const cbDmg = Math.min(cbCap, Math.max(rawCb > 0 ? 4 : 0, rawCb));
      finalDmg += cbDmg;
      if ((mob.__diaCbTxtAt || 0) < now - 700) {
        mob.__diaCbTxtAt = now;
        pushFloatingTextSafe(
          engine,
          mob.x - 10,
          mob.y - (mob.radius || 18) - 26,
          engine.lang === 'ko' ? '강타!' : 'CRUSH!',
          '#fbbf24',
          0.75,
          true,
        );
      }
    }

    if (derived.owPct > 0 && Math.random() * 100 < derived.owPct) {
      const isRangedWpn = profile.equipment.weapon?.subtype === 'bow';
      mob.__diaBleedUntil = now + 8000;
      mob.__diaBleedDps = computeD2OpenWoundsDps(
        profile.level,
        Boolean(mob.isBoss || mob.isElite),
        isRangedWpn,
      );
      mob.__diaNoRegenUntil = now + 8000;
      if ((mob.__diaOwTxtAt || 0) < now - 1100) {
        mob.__diaOwTxtAt = now;
        pushFloatingTextSafe(
          engine,
          mob.x + 14,
          mob.y - (mob.radius || 18) - 30,
          engine.lang === 'ko' ? '상처 악화!' : 'WOUNDS!',
          '#dc2626',
          0.7,
          true,
        );
      }
    }

    const leechMult = getD2DifficultyLeechMult(derived.reincarnation);
    if (derived.lifeStealPct > 0 && engine.hp < engine.maxHp) {
      const stealHp = Math.min(
        Math.max(2, Math.round(engine.maxHp * 0.07)),
        Math.max(1, Math.round((finalDmg * derived.lifeStealPct * leechMult) / 100)),
      );
      engine.hp = Math.min(engine.maxHp, engine.hp + stealHp);
      if (stealHp >= 2 && (engine.__diaLeechTxtAt || 0) < now - 550) {
        engine.__diaLeechTxtAt = now;
        pushFloatingTextSafe(engine, engine.playerX + 10, engine.playerY - 36, `+${stealHp}`, '#4ade80', 0.65, false);
      }
    }
    if (derived.manaStealPct > 0 && typeof engine.mp === 'number' && typeof engine.maxMp === 'number' && engine.mp < engine.maxMp) {
      const stealMp = Math.min(
        Math.max(1, Math.round(engine.maxMp * 0.08)),
        Math.max(1, Math.round((finalDmg * derived.manaStealPct * leechMult) / 100)),
      );
      engine.mp = Math.min(engine.maxMp, engine.mp + stealMp);
      if (stealMp >= 2 && (engine.__diaMlTxtAt || 0) < now - 650) {
        engine.__diaMlTxtAt = now;
        pushFloatingTextSafe(engine, engine.playerX - 10, engine.playerY - 36, `+${stealMp}`, '#60a5fa', 0.65, false);
      }
    }
  }

  engine.damageMob?.(mob, finalDmg, stats, now);
  wearDiaEquippedDurability(1);

  if (finalDmg >= 28 || isElemental || elem !== 'physical') {
    const hitKind: DiaHitFxKind =
      elem === 'fire' || elem === 'cold' || elem === 'lightning' || elem === 'poison' || elem === 'magic'
        ? elem
        : 'physical';
    const flashVfx: DiaZeldaVfxKey =
      elem === 'fire'
        ? 'vfx_fire_burst'
        : elem === 'cold'
          ? 'vfx_frost_nova'
          : elem === 'lightning'
            ? 'vfx_lightning_orb'
            : elem === 'poison'
              ? 'vfx_poison_nova'
              : 'vfx_crit_flash';
    pushDiaImpactFlash(engine, mob.x, mob.y, flashVfx, isElemental ? 46 : 56);
    spawnAoEHitParticles(engine, mob, hitKind, now, isElemental ? 5 : 4);
  }
}

function pushFloatingTextSafe(
  engine: any,
  x: number,
  y: number,
  text: string,
  color: string,
  life = 0.9,
  isCrit = false,
) {
  if (typeof engine.pushFloatingNum === 'function') {
    engine.pushFloatingNum({ x, y, text, color, life, isCrit });
  } else if (Array.isArray(engine.floatingNums)) {
    engine.floatingNums.push({ x, y, text, color, life, isCrit });
  }
}

function pushGroundZone(engine: any, zone: DiaGroundZone) {
  if (!engine.__diaZones) engine.__diaZones = [];
  const arr: DiaGroundZone[] = engine.__diaZones;
  if (!zone.element && engine.__diaActiveSkillElement) {
    zone.element = engine.__diaActiveSkillElement;
  }
  // In D2R Warlock, only 1 active Sigil at a time
  if (zone.kind.startsWith('sigil_')) {
    for (let i = arr.length - 1; i >= 0; i--) {
      if (arr[i].kind.startsWith('sigil_')) arr.splice(i, 1);
    }
  }
  arr.push(zone);
  if (arr.length > 26) arr.splice(0, arr.length - 26);
}

function pushArcEffect(engine: any, fx: Omit<DiaArcEffect, 'seed'>) {
  if (!engine.__diaArcs) engine.__diaArcs = [];
  const arr: DiaArcEffect[] = engine.__diaArcs;
  arr.push({ ...fx, seed: Math.floor(Math.random() * 100000) });
  if (arr.length > 36) arr.splice(0, arr.length - 36);
}

function pushSpriteProjectile(
  engine: any,
  proj: Omit<DiaSpriteProjectile, 'hitIds' | 'trail'>,
) {
  if (!engine.__diaProjectiles) engine.__diaProjectiles = [];
  const arr: DiaSpriteProjectile[] = engine.__diaProjectiles;
  arr.push({
    ...proj,
    element: proj.element || engine.__diaActiveSkillElement,
    trail: [{ x: proj.x, y: proj.y }],
    hitIds: new Set(),
  });
  if (arr.length > 85) arr.splice(0, arr.length - 85);
}

function ensureOrbitalShields(
  engine: any,
  skillId: string,
  spriteKey: DiaCombatSpriteKey | undefined,
  orbColor: string | undefined,
  count: number,
  radius: number,
  size: number,
  dmg: number,
  color: string,
  duration = 14,
) {
  if (!engine.__diaOrbitals) engine.__diaOrbitals = [];
  const arr: DiaOrbitalShield[] = engine.__diaOrbitals;
  for (let i = arr.length - 1; i >= 0; i--) {
    if (arr[i].skillId === skillId) arr.splice(i, 1);
  }
  for (let i = 0; i < count; i++) {
    arr.push({
      skillId,
      spriteKey,
      orbColor,
      angle: (i / count) * Math.PI * 2,
      radius,
      size,
      dmg,
      life: duration,
      maxLife: duration,
      hitCd: 0,
      color,
    });
  }
}

function spawnJaggedChainLightning(
  engine: any,
  startX: number,
  startY: number,
  maxJumps: number,
  dmg: number,
  stats: any,
  now: number,
  color = '#bae6fd',
): number {
  const pts: Array<{ x: number; y: number }> = [{ x: startX, y: startY }];
  const hitSet = new Set<any>();
  let curX = startX;
  let curY = startY;
  for (let c = 0; c < maxJumps; c++) {
    let best: any = null;
    let bestD2 = 340 * 340;
    for (const m of engine.mobs || []) {
      if (!m || typeof m !== 'object' || m.hp <= 0 || hitSet.has(m)) continue;
      const d2 = (m.x - curX) ** 2 + (m.y - curY) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = m;
      }
    }
    if (!best) break;
    hitSet.add(best);
    pts.push({ x: best.x, y: best.y });
    damageMobWithCurseMod(engine, best, dmg, stats, now, true);
    if (engine.status !== 'running') return pts.length - 1;
    curX = best.x;
    curY = best.y;
  }
  if (pts.length > 1) {
    pushArcEffect(engine, {
      kind: 'lightning_chain',
      x: startX,
      y: startY,
      angle: 0,
      radius: 140,
      life: 0.3,
      maxLife: 0.3,
      color: '#ffffff',
      secondaryColor: color,
      points: pts,
    });
  }
  return pts.length - 1;
}

function triggerCorpseExplosionAt(
  engine: any,
  x: number,
  y: number,
  radius: number,
  dmg: number,
  stats: any,
  now: number,
): void {
  const hitMobs = queryMobsSafe(engine, x, y, radius);
  for (const m of hitMobs) {
    damageMobWithCurseMod(engine, m, dmg, stats, now, true);
    if (engine.status !== 'running') return;
    m.burnTimer = Math.max(m.burnTimer || 0, 2.0);
  }
  pushArcEffect(engine, {
    kind: 'corpse_gore',
    x,
    y,
    angle: 0,
    radius,
    life: 0.56,
    maxLife: 0.56,
    color: '#dc2626',
    secondaryColor: '#f97316',
    vfxKey: 'vfx_nec_corpse_blast',
  });
  // Authentic bone chips flying radially from the detonated corpse
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
    pushSpriteProjectile(engine, {
      spriteKey: 'proj_teeth',
      x,
      y,
      vx: Math.cos(a) * 280,
      vy: Math.sin(a) * 280,
      speed: 280,
      size: 22,
      hitRadius: 14,
      dmg: Math.round(dmg * 0.32),
      pierce: 1,
      life: 0.38,
      maxLife: 0.38,
      rot: a,
      spinSpeed: 8,
      homing: false,
      additive: false,
      color: '#f5f5f4',
    });
  }
  engine.spawnParticles?.(x, y, '#dc2626', 14);
}

function spawnOrRefreshSummon(
  engine: any,
  skill: DiaSkillDef,
  rank: number,
  baseDmg: number,
): boolean {
  const cfg = SUMMON_SKILL_CONFIG[skill.id];
  if (!cfg) return false;
  if (!engine.__diaSummons) engine.__diaSummons = [];
  const summons: DiaSummonEntity[] = engine.__diaSummons;

  // In D2R:
  // 1) Necromancer can only keep ONE Golem type active at a time
  if (skill.id.endsWith('_golem')) {
    for (let i = summons.length - 1; i >= 0; i--) {
      if (summons[i].skillId.endsWith('_golem') && summons[i].skillId !== skill.id) {
        summons.splice(i, 1);
      }
    }
  }
  // 2) Druid can only keep ONE Spirit (Oak Sage / Heart of Wolverine / Spirit of Barbs) & ONE Vine active at a time
  if (cfg.role === 'spirit' || cfg.role === 'vine') {
    for (let i = summons.length - 1; i >= 0; i--) {
      if (summons[i].role === cfg.role && summons[i].skillId !== skill.id) {
        summons.splice(i, 1);
      }
    }
  }
  // 3) Assassin Sentry Traps share a hard cap of 5 active traps across all trap types
  if (skill.id.startsWith('asn_') && cfg.role === 'turret') {
    const activeTraps = summons.filter((s) => s.skillId.startsWith('asn_') && s.role === 'turret');
    if (activeTraps.length >= 5) {
      const oldestIdx = summons.findIndex((s) => s.skillId.startsWith('asn_') && s.role === 'turret');
      if (oldestIdx >= 0) summons.splice(oldestIdx, 1);
    }
  }

  const color = ICON_COLOR[skill.icon] || '#86efac';
  const targetMax = cfg.maxCount(rank);
  const existing = summons.filter((s) => s.skillId === skill.id);

  // Trim excess if effective skill rank dropped
  while (existing.length > targetMax) {
    const dropTarget = existing.shift();
    if (!dropTarget) break;
    const idx = summons.indexOf(dropTarget);
    if (idx >= 0) summons.splice(idx, 1);
  }

  for (const s of existing) {
    s.life = Math.max(s.life, cfg.duration);
    s.dmg = Math.max(8, Math.round(baseDmg * cfg.dmgMult));
  }

  const px = engine.playerX;
  const py = engine.playerY;
  const label = engine.lang === 'ko' ? skill.nameKo : skill.nameEn;
  const mageElems: Array<'fire' | 'cold' | 'lightning' | 'poison'> = [
    'fire',
    'cold',
    'lightning',
    'poison',
  ];

  if (existing.length < targetMax) {
    // Exact D2R rule: 1 cast summons strictly 1 unit up to maxCount(rank)
    const spawnCount = 1;
    for (let i = 0; i < spawnCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = cfg.role === 'turret' ? 58 + Math.random() * 34 : 44 + Math.random() * 28;
      const sx = px + Math.cos(a) * dist;
      const sy = py + Math.sin(a) * dist;
      const mageElement =
        skill.id === 'nec_raise_skeletal_mage'
          ? mageElems[(existing.length + i) % mageElems.length]
          : undefined;
      summons.push({
        id: `${skill.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        skillId: skill.id,
        spriteKey: cfg.spriteKey,
        role: cfg.role,
        name: label,
        x: sx,
        y: sy,
        facingLeft: false,
        size: cfg.size,
        speed: cfg.speed,
        dmg: Math.max(8, Math.round(baseDmg * cfg.dmgMult)),
        atkRange: cfg.atkRange,
        atkCd: cfg.atkCd,
        atkTimer: 0.18,
        life: cfg.duration,
        maxLife: cfg.duration,
        color,
        bobPhase: Math.random() * Math.PI * 2,
        lungeTimer: 0,
        animTime: Math.random() * 2.5,
        isMoving: false,
        attackAnimTimer: 0,
        projSpriteKey: cfg.projSpriteKey,
        mageElement,
      });
      pushArcEffect(engine, {
        kind: 'ring_nova',
        x: sx,
        y: sy,
        angle: 0,
        radius: 42,
        life: 0.4,
        maxLife: 0.4,
        color,
        secondaryColor: '#ffffff',
      });
      engine.spawnParticles?.(sx, sy, color, 8);
    }
    pushFloatingTextSafe(
      engine,
      px,
      py - 36,
      engine.lang === 'ko' ? `${label}!` : `${label}!`,
      color,
      0.95,
      true,
    );
  }
  return true;
}

/* ============================================================================
 * 6. Authentic 8-Class Diablo II Combat Skill Dispatcher
 * ========================================================================== */

function fireDiaSkillInTower(
  engine: any,
  classId: DiaClassId,
  skill: DiaSkillDef,
  rank: number,
  now: number,
  isManual = false,
): boolean {
  // 1. Per-skill D2 Cast Delay (Blizzard / Meteor / Frozen Orb / Armageddon etc.)
  const delaySec = getD2SkillCastDelaySec(skill.id);
  const cdMap: Record<string, number> = (engine.__diaCastDelays ||= {});
  if (delaySec > 0 && (cdMap[skill.id] || 0) > now) {
    if (isManual) {
      pushFloatingTextSafe(
        engine,
        engine.playerX,
        engine.playerY - 46,
        engine.lang === 'ko' ? '재사용 대기 중' : 'Cast Delay',
        '#fbbf24',
        0.55,
        false,
      );
    }
    return false;
  }

  // 2. Authentic Diablo II Mana Cost consumption
  const mpCost = getD2SkillManaCost(skill, rank);
  if (mpCost > 0 && typeof engine.mp === 'number') {
    if (engine.mp < mpCost) {
      if (isManual) {
        pushFloatingTextSafe(
          engine,
          engine.playerX,
          engine.playerY - 46,
          engine.lang === 'ko' ? '마나 부족!' : 'Not Enough Mana!',
          '#60a5fa',
          0.7,
          false,
        );
      }
      return false;
    }
    engine.mp = Math.max(0, engine.mp - mpCost);
  }

  if (delaySec > 0) {
    cdMap[skill.id] = now + delaySec * 1000;
  }

  const prevElem = engine.__diaActiveSkillElement;
  engine.__diaActiveSkillElement = inferDiaSkillElement(skill);
  try {
    execDiaSkillInTower(engine, classId, skill, rank, now);
  } finally {
    engine.__diaActiveSkillElement = prevElem;
  }
  return true;
}

function execDiaSkillInTower(
  engine: any,
  classId: DiaClassId,
  skill: DiaSkillDef,
  rank: number,
  now: number,
) {
  const { profile, derived } = getDiaRpgState();
  const stats = engine.cachedStats || {
    attackPower: 24,
    critChance: 10,
    critDamage: 160,
    lifesteal: 0,
  };
  const baseAtk = stats.attackPower || 24;
  const { effectiveRank } = getEffectiveSkillRank(profile, derived, skill.id);
  const finalRank = Math.max(rank, effectiveRank);
  const synSummary = computeDiaSkillSynergyBonus(profile, skill.id);
  const synergyMult = Math.min(3.5, 1 + synSummary.totalPct / 100);
  const rankMult = 1 + (finalRank - 1) * 0.24 + (skill.reqLevel / 30) * 0.65;
  const baseDmg = Math.max(12, Math.round(baseAtk * 1.16 * rankMult * synergyMult));
  const color = ICON_COLOR[skill.icon] || '#d4af37';
  const px = engine.playerX;
  const py = engine.playerY;
  const nearest = findNearestMobFrom(engine, px, py, 600);
  const tx = nearest ? nearest.x : px + (engine.playerFacingLeft ? -135 : 135);
  const ty = nearest ? nearest.y : py;
  const ang = Math.atan2(ty - py, tx - px);
  const skillLabel = engine.lang === 'ko' ? skill.nameKo : skill.nameEn;

  // 1. Pure Passive Mastery Skills: boost stats silently (except summon masteries aiding summons)
  if (
    skill.id.endsWith('_mastery') ||
    skill.id === 'ama_critical_strike' ||
    skill.id === 'ama_dodge' ||
    skill.id === 'ama_avoid' ||
    skill.id === 'ama_penetrate' ||
    skill.id === 'ama_evade' ||
    skill.id === 'ama_pierce' ||
    skill.id === 'asn_weapon_block' ||
    skill.id === 'nec_summon_resist' ||
    skill.id === 'bar_increased_stamina' ||
    skill.id === 'bar_iron_skin' ||
    skill.id === 'bar_increased_speed' ||
    skill.id === 'bar_natural_resistance' ||
    skill.id === 'sor_warmth' ||
    skill.id === 'dru_lycanthropy' ||
    skill.id === 'war_enhanced_entropy' ||
    skill.id === 'war_blood_oath'
  ) {
    // Warlock Levitation Mastery telekinetically floats an orbiting runeblade!
    if (skill.id === 'war_levitation_mastery') {
      ensureOrbitalShields(engine, skill.id, 'proj_eldritch_blade', undefined, 1, 52, 42, Math.round(baseDmg * 0.8), '#c084fc', 16);
    }
    return;
  }

  // 1.5. Authentic Diablo II (D2R 2.4+) Druid Shapeshift vs. Human-Form Switching Rules
  if (classId === 'druid') {
    const defaultForm = getDefaultDiaShapeshiftForm(profile);
    const activeForm = getActiveDiaShapeshiftForm(profile, now);
    const formRule = classifyDiaSkillShapeshiftRule(skill.id);
    const emitShiftFx = (targetForm: 'werewolf' | 'werebear') => {
      const changed = setActiveDiaShapeshiftForm(targetForm);
      if (changed) {
        pushArcEffect(engine, {
          kind: 'ring_nova',
          x: px,
          y: py,
          angle: 0,
          radius: 82,
          life: 0.38,
          maxLife: 0.38,
          color: '#f59e0b',
          secondaryColor: '#fde68a',
        });
        pushFloatingTextSafe(
          engine,
          px,
          py - 52,
          targetForm === 'werewolf'
            ? engine.lang === 'ko' ? '늑대인간 변신!' : 'Werewolf Form!'
            : engine.lang === 'ko' ? '곰인간 변신!' : 'Werebear Form!',
          '#fbbf24',
          0.95,
          true,
        );
      }
    };

    if (formRule === 'transform_werewolf') {
      if (activeForm !== 'werewolf') emitShiftFx('werewolf');
    } else if (formRule === 'transform_werebear') {
      if (activeForm !== 'werebear') emitShiftFx('werebear');
    } else if (formRule === 'werewolf_only' && activeForm !== 'werewolf') {
      if ((profile.skills['dru_werewolf'] || 0) > 0) emitShiftFx('werewolf');
      else return;
    } else if (formRule === 'werebear_only' && activeForm !== 'werebear') {
      if ((profile.skills['dru_werebear'] || 0) > 0) emitShiftFx('werebear');
      else return;
    } else if (formRule === 'any_beast' && activeForm === 'human') {
      if (defaultForm !== 'human') emitShiftFx(defaultForm);
      else return;
    }

    // Direct-cast elemental / human-only spells cannot be cast while shapeshifted:
    // auto-revert to Human form to cast, then auto-shift back to Beast form after cast window!
    if (formRule === 'human_only' && defaultForm !== 'human') {
      const shiftedToHuman = triggerTemporaryDiaFormShift(
        'human',
        1150,
        defaultForm,
        skill.nameKo,
        skill.nameEn,
        now,
      );
      if (shiftedToHuman) {
        pushArcEffect(engine, {
          kind: 'ring_nova',
          x: px,
          y: py,
          angle: 0,
          radius: 76,
          life: 0.36,
          maxLife: 0.36,
          color: '#f8fafc',
          secondaryColor: '#fde68a',
        });
        pushFloatingTextSafe(
          engine,
          px,
          py - 52,
          engine.lang === 'ko' ? `인간 복귀 → ${skillLabel}` : `Human Form → ${skillLabel}`,
          '#e2e8f0',
          1.05,
          true,
        );
      }
    }
  }

  // 2. Autonomous Summons, Spirits, Vines & Sentry Turrets
  if (SUMMON_SKILL_CONFIG[skill.id]) {
    spawnOrRefreshSummon(engine, skill, rank, baseDmg);
    engine.triggerPlayerAtkAnim?.(now, 180);
    return;
  }

  // 3. Paladin Auras (Continuous underfoot aura renders automatically; periodic tick pulses!)
  if (classId === 'paladin' && (skill.id.startsWith('pal_resist_') || [
    'pal_prayer', 'pal_defiance', 'pal_cleansing', 'pal_vigor', 'pal_meditation',
    'pal_redemption', 'pal_salvation', 'pal_might', 'pal_holy_fire', 'pal_thorns',
    'pal_blessed_aim', 'pal_concentration', 'pal_holy_freeze', 'pal_holy_shock',
    'pal_sanctuary', 'pal_fanaticism', 'pal_conviction',
  ].includes(skill.id))) {
    if (skill.id === 'pal_holy_freeze') {
      const mobs = queryMobsSafe(engine, px, py, 210);
      for (const m of mobs) {
        damageMobWithCurseMod(engine, m, Math.round(baseDmg * 0.68), stats, now, true, 'cold');
        if (engine.status !== 'running') return;
        m.chillUntil = Math.max(m.chillUntil || 0, now + 2600);
        m.slowTimer = Math.max(m.slowTimer || 0, 2.4);
        spawnAoEHitParticles(engine, m, 'cold', now, 5);
      }
      pushArcEffect(engine, {
        kind: 'frost_nova',
        x: px,
        y: py,
        angle: 0,
        radius: 175,
        life: 0.44,
        maxLife: 0.44,
        color: '#bae6fd',
        secondaryColor: '#38bdf8',
        vfxKey: 'vfx_pal_holy_freeze',
      });
    } else if (skill.id === 'pal_holy_shock') {
      const mobs = queryMobsSafe(engine, px, py, 230).slice(0, 5);
      for (const m of mobs) {
        damageMobWithCurseMod(engine, m, Math.round(baseDmg * 0.92), stats, now, true, 'lightning');
        if (engine.status !== 'running') return;
        spawnAoEHitParticles(engine, m, 'lightning', now, 6);
        pushArcEffect(engine, {
          kind: 'sky_bolt',
          x: m.x,
          y: m.y,
          angle: 0,
          radius: 40,
          life: 0.28,
          maxLife: 0.28,
          color: '#ffffff',
          secondaryColor: '#38bdf8',
        });
      }
      pushArcEffect(engine, {
        kind: 'holy_wave',
        x: px,
        y: py,
        angle: 0,
        radius: 185,
        life: 0.45,
        maxLife: 0.45,
        color: '#7dd3fc',
        secondaryColor: '#38bdf8',
        vfxKey: 'vfx_pal_holy_shock',
      });
    } else if (skill.id === 'pal_holy_fire') {
      const mobs = queryMobsSafe(engine, px, py, 200);
      for (const m of mobs) {
        damageMobWithCurseMod(engine, m, Math.round(baseDmg * 0.65), stats, now, true, 'fire');
        if (engine.status !== 'running') return;
        m.burnTimer = Math.max(m.burnTimer || 0, 2.2);
        spawnAoEHitParticles(engine, m, 'fire', now, 5);
      }
      pushArcEffect(engine, {
        kind: 'holy_wave',
        x: px,
        y: py,
        angle: 0,
        radius: 175,
        life: 0.46,
        maxLife: 0.46,
        color: '#fb923c',
        secondaryColor: '#ea580c',
        vfxKey: 'vfx_pal_holy_fire',
      });
    } else if (skill.id === 'pal_sanctuary') {
      for (const m of queryMobsSafe(engine, px, py, 165)) {
        damageMobWithCurseMod(engine, m, Math.round(baseDmg * 0.75), stats, now, true, 'magic');
        if (engine.status !== 'running') return;
        const ka = Math.atan2(m.y - py, m.x - px);
        m.x += Math.cos(ka) * 18;
        m.y += Math.sin(ka) * 18;
        spawnAoEHitParticles(engine, m, 'holy', now, 5);
      }
      pushArcEffect(engine, {
        kind: 'holy_wave',
        x: px,
        y: py,
        angle: 0,
        radius: 165,
        life: 0.46,
        maxLife: 0.46,
        color: '#e0f2fe',
        secondaryColor: '#93c5fd',
        vfxKey: 'vfx_pal_sanctuary',
      });
    } else if (skill.id === 'pal_conviction') {
      const mobs = queryMobsSafe(engine, px, py, 230);
      for (const m of mobs) {
        m.__diaCurse = { id: 'nec_lower_resist', until: now + 3500 };
        spawnAoEHitParticles(engine, m, 'curse', now, 4);
      }
      if (mobs.length > 0) {
        pushArcEffect(engine, {
          kind: 'curse_burst',
          x: px,
          y: py,
          angle: 0,
          radius: 190,
          life: 0.46,
          maxLife: 0.46,
          color: '#4ade80',
          secondaryColor: '#22c55e',
          vfxKey: 'vfx_nec_curse_sigil',
        });
      }
    } else if (
      skill.id === 'pal_prayer' ||
      skill.id === 'pal_cleansing' ||
      skill.id === 'pal_redemption' ||
      skill.id === 'pal_meditation' ||
      skill.id === 'pal_salvation'
    ) {
      let hpGain = 0;
      let mpGain = 0;
      if (engine.hp < engine.maxHp) {
        const before = engine.hp;
        engine.hp = Math.min(engine.maxHp, engine.hp + Math.max(4, Math.round((engine.maxHp || 100) * 0.035)));
        hpGain = engine.hp - before;
      }
      if (engine.mp < engine.maxMp) {
        const beforeMp = engine.mp;
        engine.mp = Math.min(engine.maxMp, engine.mp + 7);
        mpGain = engine.mp - beforeMp;
      }
      const pulseCol =
        skill.id === 'pal_meditation'
          ? '#60a5fa'
          : skill.id === 'pal_cleansing'
            ? '#67e8f9'
            : skill.id === 'pal_redemption'
              ? '#fbbf24'
              : '#4ade80';
      spawnHealParticles(engine, px, py, hpGain || 3, mpGain, pulseCol, true, 'vfx_pal_heal_aura');
    } else {
      pushArcEffect(engine, {
        kind: 'holy_wave',
        x: px,
        y: py,
        angle: 0,
        radius: 135,
        life: 0.42,
        maxLife: 0.42,
        color,
        secondaryColor: '#fde047',
        vfxKey: 'vfx_pal_sanctuary',
      });
    }
    return;
  }

  pushFloatingTextSafe(engine, px, py - 34, `[${skillLabel}]`, color, 0.78, false);
  engine.triggerPlayerAtkAnim?.(now, 210);

  // =========================================================================
  // NECROMANCER SKILLS (Teeth, Bone Spear, Bone Spirit, Bone Armor, Wall, Prison, CE, Poison, 10 Curses)
  // =========================================================================
  if (skill.id === 'nec_teeth') {
    // Exact D2R Teeth projectile count: rank + 1 (Lv.1=2 .. Lv.23+=24)
    const count = Math.min(24, rank + 1);
    for (let i = 0; i < count; i++) {
      const a = ang + (i - (count - 1) * 0.5) * 0.13;
      pushSpriteProjectile(engine, {
        spriteKey: 'proj_teeth',
        x: px,
        y: py,
        vx: Math.cos(a) * 450,
        vy: Math.sin(a) * 450,
        speed: 450,
        size: 26,
        hitRadius: 18,
        dmg: Math.round(baseDmg * 0.68),
        pierce: 1,
        life: 1.15,
        maxLife: 1.15,
        rot: a,
        spinSpeed: 0,
        homing: false,
        additive: false,
        color: '#f5f5f4',
      });
    }
    return;
  }

  if (skill.id === 'nec_bone_spear') {
    pushSpriteProjectile(engine, {
      spriteKey: 'proj_bone_spear',
      x: px,
      y: py,
      vx: Math.cos(ang) * 600,
      vy: Math.sin(ang) * 600,
      speed: 600,
      size: 64,
      hitRadius: 28,
      dmg: Math.round(baseDmg * 1.48),
      pierce: 99,
      life: 1.25,
      maxLife: 1.25,
      rot: ang,
      spinSpeed: 0,
      homing: false,
      additive: false,
      color: '#f8fafc',
    });
    return;
  }

  if (skill.id === 'nec_bone_spirit') {
    const count = rank >= 6 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const a = ang + (i === 0 ? 0 : 0.34);
      pushSpriteProjectile(engine, {
        spriteKey: 'proj_bone_spirit',
        x: px,
        y: py,
        vx: Math.cos(a) * 310,
        vy: Math.sin(a) * 310,
        speed: 330,
        size: 46,
        hitRadius: 24,
        dmg: Math.round(baseDmg * 1.65),
        pierce: 1,
        life: 2.8,
        maxLife: 2.8,
        rot: a,
        spinSpeed: 0,
        homing: true,
        explodeRadius: 60,
        additive: true,
        color: '#e2e8f0',
      });
    }
    return;
  }

  if (skill.id === 'nec_bone_armor') {
    // Authentic D2: 3 opaque ivory bone-rib plates orbiting horizontally around waist
    ensureOrbitalShields(engine, skill.id, 'proj_bone_shield', undefined, 3, 46, 34, Math.round(baseDmg * 0.7), '#f5f5f4', 18);
    pushArcEffect(engine, {
      kind: 'ring_nova',
      x: px,
      y: py,
      angle: 0,
      radius: 66,
      life: 0.34,
      maxLife: 0.34,
      color: '#e7e5e4',
      secondaryColor: '#6ee7b7',
      vfxKey: 'vfx_nec_bone_armor',
    });
    return;
  }

  if (skill.id === 'nec_bone_wall' || skill.id === 'nec_bone_prison') {
    pushGroundZone(engine, {
      kind: skill.id === 'nec_bone_wall' ? 'bone_wall' : 'bone_prison',
      x: tx,
      y: ty,
      angle: ang + Math.PI * 0.5,
      radius: skill.id === 'nec_bone_prison' ? 68 : 95,
      life: 4.5,
      maxLife: 4.5,
      tickTimer: 0.2,
      dmg: Math.round(baseDmg * 0.65),
      color: '#e7e5e4',
    });
    return;
  }

  if (skill.id === 'nec_corpse_explosion') {
    triggerCorpseExplosionAt(engine, tx, ty, 130 + Math.min(50, rank * 5), Math.round(baseDmg * 1.6), stats, now);
    return;
  }

  if (skill.id === 'nec_poison_nova') {
    // Authentic D2 Poison Nova: 360-degree expanding ring of 24 acid-green poison puffs + central toxic wave!
    const puffs = 24;
    for (let i = 0; i < puffs; i++) {
      const a = (i / puffs) * Math.PI * 2;
      pushSpriteProjectile(engine, {
        spriteKey: 'proj_poison_cloud',
        x: px + Math.cos(a) * 18,
        y: py + Math.sin(a) * 18,
        vx: Math.cos(a) * 265,
        vy: Math.sin(a) * 265,
        speed: 265,
        size: 34,
        hitRadius: 22,
        dmg: Math.round(baseDmg * 0.95),
        pierce: 99,
        life: 1.05,
        maxLife: 1.05,
        rot: 0,
        spinSpeed: 2.2,
        homing: false,
        burn: true,
        additive: true,
        color: '#4ade80',
      });
    }
    pushArcEffect(engine, {
      kind: 'ring_nova',
      x: px,
      y: py,
      angle: 0,
      radius: 185,
      life: 0.56,
      maxLife: 0.56,
      color: '#4ade80',
      secondaryColor: '#22c55e',
      vfxKey: 'vfx_nec_poison_nova',
    });
    return;
  }

  if (skill.id === 'nec_poison_explosion') {
    pushGroundZone(engine, {
      kind: 'poison_cloud',
      x: tx,
      y: ty,
      angle: 0,
      radius: 96,
      life: 3.6,
      maxLife: 3.6,
      tickTimer: 0.1,
      dmg: Math.round(baseDmg * 0.78),
      color: '#4ade80',
    });
    pushArcEffect(engine, {
      kind: 'ring_nova',
      x: tx,
      y: ty,
      angle: 0,
      radius: 112,
      life: 0.52,
      maxLife: 0.52,
      color: '#4ade80',
      secondaryColor: '#22c55e',
      vfxKey: 'vfx_nec_poison_nova',
    });
    return;
  }

  // All 10 Necromancer Curses + Warlock Hexes / Death Mark
  if (skill.id.startsWith('nec_') && DIA_CLASS_MAP.necromancer.trees[2].skills.some((s) => s.id === skill.id)) {
    const r = 145 + rank * 6;
    const hitMobs = queryMobsSafe(engine, tx, ty, r);
    const curseCol =
      skill.id === 'nec_decrepify'
        ? '#60a5fa'
        : skill.id === 'nec_lower_resist'
          ? '#4ade80'
          : skill.id === 'nec_life_tap'
            ? '#f43f5e'
            : skill.id === 'nec_amplify_damage'
              ? '#f97316'
              : '#c084fc';
    for (const m of hitMobs) {
      m.__diaCurse = { id: skill.id, until: now + 6500 };
      if (skill.id === 'nec_decrepify' || skill.id === 'nec_dim_vision' || skill.id === 'nec_weaken') {
        m.slowTimer = Math.max(m.slowTimer || 0, 4.0);
      }
      if (skill.id === 'nec_terror') {
        const fa = Math.atan2(m.y - py, m.x - px);
        m.x += Math.cos(fa) * 28;
        m.y += Math.sin(fa) * 28;
      }
      spawnDiaJuiceParticles(engine, m.x, m.y, curseCol, 4, 'ring', -100);
    }
    pushArcEffect(engine, {
      kind: 'curse_burst',
      x: tx,
      y: ty,
      angle: 0,
      radius: r,
      life: 0.6,
      maxLife: 0.6,
      color: curseCol,
      secondaryColor: '#dc2626',
      vfxKey: 'vfx_nec_curse_sigil',
    });
    return;
  }

  // =========================================================================
  // PALADIN COMBAT SKILLS (Blessed Hammer, Fist of the Heavens, Holy Bolt, Zeal, Smite, Charge, Holy Shield)
  // =========================================================================
  if (skill.id === 'pal_blessed_hammer') {
    // Verified D2 Blessed Hammer: Originates at ~9 o'clock (Math.PI) and spirals clockwise outward (1 hammer per cast)
    const count = 1;
    const concRank = profile.skills['pal_concentration'] || 0;
    const hammerDmg = Math.round(baseDmg * (1.42 + concRank * 0.06));
    for (let i = 0; i < count; i++) {
      const startA = Math.PI + i * Math.PI;
      pushSpriteProjectile(engine, {
        spriteKey: 'proj_blessed_hammer',
        x: px + Math.cos(startA) * 22,
        y: py + Math.sin(startA) * 22,
        vx: 0,
        vy: 0,
        speed: 0,
        size: 40,
        hitRadius: 26,
        dmg: hammerDmg,
        pierce: 99,
        life: 3.1,
        maxLife: 3.1,
        rot: 0,
        spinSpeed: 14.5,
        homing: false,
        spiralOriginX: px,
        spiralOriginY: py,
        spiralAngle: startA,
        spiralRadius: 22,
        additive: false,
        color: '#fef08a',
      });
    }
    return;
  }

  if (skill.id === 'pal_fist_of_the_heavens') {
    // Vertical sky-to-ground lightning column -> radial burst of piercing Holy Bolts!
    damageMobWithCurseMod(engine, nearest, Math.round(baseDmg * 1.65), stats, now, true);
    if (engine.status !== 'running') return;
    pushArcEffect(engine, {
      kind: 'sky_bolt',
      x: tx,
      y: ty,
      angle: 0,
      radius: 70,
      life: 0.42,
      maxLife: 0.42,
      color: '#ffffff',
      secondaryColor: '#fde047',
      vfxKey: 'vfx_pal_foh_burst',
    });
    const boltCount = Math.min(12, 6 + Math.floor(rank / 2));
    for (let i = 0; i < boltCount; i++) {
      const a = (i / boltCount) * Math.PI * 2;
      pushSpriteProjectile(engine, {
        spriteKey: 'proj_holy_bolt',
        x: tx,
        y: ty,
        vx: Math.cos(a) * 390,
        vy: Math.sin(a) * 390,
        speed: 390,
        size: 32,
        hitRadius: 18,
        dmg: Math.round(baseDmg * 0.78),
        pierce: 4,
        life: 0.95,
        maxLife: 0.95,
        rot: a,
        spinSpeed: 0,
        homing: false,
        additive: true,
        color: '#bae6fd',
      });
    }
    return;
  }

  if (skill.id === 'pal_holy_bolt') {
    pushSpriteProjectile(engine, {
      spriteKey: 'proj_holy_bolt',
      x: px,
      y: py,
      vx: Math.cos(ang) * 480,
      vy: Math.sin(ang) * 480,
      speed: 480,
      size: 40,
      hitRadius: 22,
      dmg: Math.round(baseDmg * 1.25),
      pierce: 3,
      life: 1.25,
      maxLife: 1.25,
      rot: ang,
      spinSpeed: 0,
      homing: false,
      additive: true,
      color: '#e0f2fe',
    });
    if (engine.hp < engine.maxHp) {
      const hbHeal = Math.max(4, Math.round(engine.maxHp * 0.03));
      engine.hp = Math.min(engine.maxHp, engine.hp + hbHeal);
      spawnHealParticles(engine, px, py, hbHeal, 0, '#fef08a', true);
    }
    return;
  }

  if (skill.id === 'pal_holy_shield') {
    const hsBonus = getD2HolyShieldBonuses(finalRank);
    engine.__diaHolyShieldUntil = now + 35000;
    setDiaLiveCombatBuff('holy_shield', finalRank, 35000, now);
    syncDiaStatsToArena(engine, now, true);
    pushFloatingTextSafe(
      engine,
      px,
      py - 44,
      engine.lang === 'ko'
        ? `신성한 방패! 방어+${hsBonus.defPct}% 막기+${hsBonus.blockPct}%`
        : `Holy Shield! Def+${hsBonus.defPct}% Blk+${hsBonus.blockPct}%`,
      '#fef08a',
      1.15,
      true,
    );
    pushArcEffect(engine, {
      kind: 'holy_wave',
      x: px,
      y: py,
      angle: 0,
      radius: 112,
      life: 0.58,
      maxLife: 0.58,
      color: '#fef08a',
      secondaryColor: '#d4af37',
      vfxKey: 'vfx_pal_sanctuary',
    });
    spawnDiaJuiceParticles(engine, px, py, '#fef08a', 10, 'star', -100);
    return;
  }

  // =========================================================================
  // SORCERESS FIRE, LIGHTNING & COLD SKILLS
  // =========================================================================
  if (skill.id === 'sor_frozen_orb') {
    pushSpriteProjectile(engine, {
      spriteKey: 'proj_frozen_orb',
      x: px,
      y: py,
      vx: Math.cos(ang) * 185,
      vy: Math.sin(ang) * 185,
      speed: 185,
      size: 46,
      hitRadius: 28,
      dmg: Math.round(baseDmg * 1.15),
      pierce: 99,
      life: 2.3,
      maxLife: 2.3,
      rot: 0,
      spinSpeed: 5.2,
      homing: false,
      orbSprayTimer: 0.12,
      orbSprayPhase: 0,
      chill: true,
      additive: true,
      color: '#7dd3fc',
    });
    return;
  }

  if (skill.id === 'sor_blizzard') {
    pushGroundZone(engine, {
      kind: 'blizzard',
      x: tx,
      y: ty,
      angle: 0,
      radius: 122 + Math.min(36, rank * 4),
      life: 3.4,
      maxLife: 3.4,
      tickTimer: 0.05,
      dmg: Math.round(baseDmg * 0.72),
      color: '#7dd3fc',
    });
    return;
  }

  if (skill.id === 'sor_frost_nova') {
    for (const m of queryMobsSafe(engine, px, py, 165)) {
      damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.05), stats, now, true, 'cold');
      if (engine.status !== 'running') return;
      m.chillUntil = Math.max(m.chillUntil || 0, now + 3200);
      m.slowTimer = Math.max(m.slowTimer || 0, 3.0);
      spawnAoEHitParticles(engine, m, 'cold', now, 6);
    }
    pushArcEffect(engine, {
      kind: 'frost_nova',
      x: px,
      y: py,
      angle: 0,
      radius: 185,
      life: 0.56,
      maxLife: 0.56,
      color: '#e0f2fe',
      secondaryColor: '#38bdf8',
      vfxKey: 'vfx_sor_frost_nova',
    });
    return;
  }

  if (skill.id === 'sor_ice_bolt' || skill.id === 'sor_ice_blast' || skill.id === 'sor_glacial_spike') {
    const isSpike = skill.id === 'sor_glacial_spike';
    pushSpriteProjectile(engine, {
      spriteKey: 'proj_ice_bolt',
      x: px,
      y: py,
      vx: Math.cos(ang) * 510,
      vy: Math.sin(ang) * 510,
      speed: 510,
      size: isSpike ? 44 : 34,
      hitRadius: isSpike ? 24 : 18,
      dmg: Math.round(baseDmg * (isSpike ? 1.38 : 1.08)),
      pierce: 1,
      life: 1.25,
      maxLife: 1.25,
      rot: ang,
      spinSpeed: 0,
      homing: false,
      chill: true,
      explodeRadius: isSpike ? 82 : undefined,
      additive: true,
      color: '#7dd3fc',
    });
    return;
  }

  if (skill.id === 'sor_frozen_armor' || skill.id === 'sor_shiver_armor' || skill.id === 'sor_chilling_armor') {
    ensureOrbitalShields(engine, skill.id, 'proj_ice_bolt', undefined, 4, 48, 28, Math.round(baseDmg * 0.65), '#7dd3fc', 18);
    pushArcEffect(engine, {
      kind: 'frost_nova',
      x: px,
      y: py,
      angle: 0,
      radius: 68,
      life: 0.34,
      maxLife: 0.34,
      color: '#bae6fd',
      secondaryColor: '#38bdf8',
      vfxKey: 'vfx_sor_ice_armor',
    });
    return;
  }

  if (skill.id === 'sor_meteor') {
    pushGroundZone(engine, {
      kind: 'meteor_target',
      x: tx,
      y: ty,
      angle: 0,
      radius: 118,
      life: 0.58,
      maxLife: 0.58,
      tickTimer: 9,
      dmg: Math.round(baseDmg * 1.85),
      color: '#f97316',
    });
    return;
  }

  if (skill.id === 'sor_fire_wall' || skill.id === 'sor_blaze') {
    pushGroundZone(engine, {
      kind: 'firewall',
      x: skill.id === 'sor_blaze' ? px : tx,
      y: skill.id === 'sor_blaze' ? py : ty,
      angle: skill.id === 'sor_blaze' ? ang : ang + Math.PI * 0.5,
      radius: skill.id === 'sor_blaze' ? 68 : 115,
      life: 3.4,
      maxLife: 3.4,
      tickTimer: 0.15,
      dmg: Math.round(baseDmg * 0.72),
      color: '#f97316',
    });
    return;
  }

  if (skill.id === 'sor_fire_bolt' || skill.id === 'sor_fire_ball' || skill.id === 'sor_inferno' || skill.id === 'sor_enchant') {
    const count = skill.id === 'sor_inferno' ? 4 : 1;
    for (let i = 0; i < count; i++) {
      const a = ang + (i - (count - 1) * 0.5) * 0.08;
      pushSpriteProjectile(engine, {
        spriteKey: 'proj_fireball',
        x: px + Math.cos(a) * (i * 14),
        y: py + Math.sin(a) * (i * 14),
        vx: Math.cos(a) * 520,
        vy: Math.sin(a) * 520,
        speed: 520,
        size: skill.id === 'sor_fire_ball' ? 44 : 32,
        hitRadius: skill.id === 'sor_fire_ball' ? 24 : 18,
        dmg: Math.round(baseDmg * (skill.id === 'sor_fire_ball' ? 1.38 : 0.85)),
        pierce: 1,
        life: 1.2,
        maxLife: 1.2,
        rot: a,
        spinSpeed: 0,
        homing: false,
        burn: true,
        explodeRadius: skill.id === 'sor_fire_ball' ? 84 : undefined,
        additive: true,
        color: '#fb923c',
      });
    }
    return;
  }

  if (skill.id === 'sor_charged_bolt') {
    // Exact D2R Charged Bolt count: min(24, rank + 2)
    const count = Math.min(24, rank + 2);
    for (let i = 0; i < count; i++) {
      const a = ang + (i - (count - 1) * 0.5) * 0.17;
      pushSpriteProjectile(engine, {
        spriteKey: 'proj_lightning_bolt',
        x: px,
        y: py,
        vx: Math.cos(a) * 290,
        vy: Math.sin(a) * 290,
        speed: 290,
        size: 42,
        hitRadius: 18,
        dmg: Math.round(baseDmg * 0.58),
        pierce: 1,
        life: 1.3,
        maxLife: 1.3,
        rot: a,
        spinSpeed: 0,
        homing: false,
        zigzag: true,
        additive: true,
        color: '#bae6fd',
      });
    }
    return;
  }

  if (skill.id === 'sor_static_field') {
    // Exact D2R 3.4.95032 difficultylevels.txt StaticFieldMin: Normal=0%, Nightmare=33%, Hell=50%
    const r = 195 + Math.min(120, rank * 6);
    const reinc = Math.max(0, Math.floor(getDiaRpgState().derived.reincarnation || 0));
    const minHpRatio = reinc <= 0 ? 0 : reinc === 1 ? 0.33 : 0.5;
    for (const m of queryMobsSafe(engine, px, py, r)) {
      const maxMobHp = Math.max(1, Number(m.maxHp || m.hp || 1));
      const curMobHp = Math.max(0, Number(m.hp || 0));
      const floorHp = Math.max(1, Math.ceil(maxMobHp * minHpRatio));
      if (curMobHp <= floorHp) continue;
      // Static Field removes 25% of current HP (capped so HP never drops below StaticFieldMin floor)
      const desiredDmg = Math.max(1, Math.round(curMobHp * 0.25));
      const cappedDmg = Math.max(1, Math.min(desiredDmg, curMobHp - floorHp));
      damageMobWithCurseMod(engine, m, cappedDmg, stats, now, true, 'lightning');
      if (engine.status !== 'running') return;
      spawnAoEHitParticles(engine, m, 'lightning', now, 6);
    }
    pushArcEffect(engine, {
      kind: 'lightning_nova',
      x: px,
      y: py,
      angle: 0,
      radius: r,
      life: 0.52,
      maxLife: 0.52,
      color: '#ffffff',
      secondaryColor: '#38bdf8',
      vfxKey: 'vfx_sor_lightning_nova',
    });
    return;
  }

  if (skill.id === 'sor_nova') {
    const r = 185;
    for (const m of queryMobsSafe(engine, px, py, r)) {
      damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.18), stats, now, true, 'lightning');
      if (engine.status !== 'running') return;
      spawnAoEHitParticles(engine, m, 'lightning', now, 6);
    }
    pushArcEffect(engine, {
      kind: 'lightning_nova',
      x: px,
      y: py,
      angle: 0,
      radius: r,
      life: 0.52,
      maxLife: 0.52,
      color: '#ffffff',
      secondaryColor: '#38bdf8',
      vfxKey: 'vfx_sor_lightning_nova',
    });
    return;
  }

  if (skill.id === 'sor_lightning' || skill.id === 'sor_chain_lightning' || skill.id === 'sor_telekinesis') {
    const jumps = skill.id === 'sor_chain_lightning' ? Math.min(8, 3 + Math.floor(rank / 2)) : 3;
    spawnJaggedChainLightning(engine, px, py, jumps, Math.round(baseDmg * 1.28), stats, now, '#38bdf8');
    return;
  }

  if (skill.id === 'sor_thunder_storm') {
    if (nearest) {
      damageMobWithCurseMod(engine, nearest, Math.round(baseDmg * 1.5), stats, now, true);
      if (engine.status !== 'running') return;
      pushArcEffect(engine, {
        kind: 'sky_bolt',
        x: nearest.x,
        y: nearest.y,
        angle: 0,
        radius: 54,
        life: 0.35,
        maxLife: 0.35,
        color: '#ffffff',
        secondaryColor: '#38bdf8',
      });
    }
    return;
  }

  if (skill.id === 'sor_energy_shield') {
    engine.__diaEnergyShieldUntil = now + 24000;
    pushArcEffect(engine, {
      kind: 'ring_nova',
      x: px,
      y: py,
      angle: 0,
      radius: 68,
      life: 0.34,
      maxLife: 0.34,
      color: '#fde047',
      secondaryColor: '#818cf8',
      vfxKey: 'vfx_sor_energy_shield',
    });
    return;
  }

  if (
    skill.id === 'sor_teleport' ||
    skill.id === 'war_blade_warp' ||
    skill.id === 'asn_dragon_flight' ||
    skill.id === 'pal_charge' ||
    skill.id === 'bar_leap' ||
    skill.id === 'bar_leap_attack'
  ) {
    performDiaMovementSkillInArena(engine, skill.id, finalRank, now);
    return;
  }

  // =========================================================================
  // AMAZON BOW, PASSIVE & JAVELIN SKILLS
  // =========================================================================
  if (classId === 'amazon' && DIA_CLASS_MAP.amazon.trees[0].skills.some((s) => s.id === skill.id)) {
    const isMulti = skill.id === 'ama_multiple_shot';
    const isStrafe = skill.id === 'ama_strafe';
    const isGuided = skill.id === 'ama_guided_arrow';
    const isMagic = skill.id === 'ama_magic_arrow' || isGuided;
    const isCold = skill.icon === 'cold';
    const isFire = skill.icon === 'fire';
    // Exact D2R Multiple Shot count: min(24, rank + 1); Strafe arrows: min(10, 4 + floor(rank / 4))
    const count = isMulti
      ? Math.min(24, rank + 1)
      : isStrafe
        ? Math.min(10, 4 + Math.floor(rank / 4))
        : 1;
    const spread = isMulti ? 0.11 : 0.24;
    const arrowSpriteKey: DiaCombatSpriteKey = isFire
      ? 'proj_fire_arrow'
      : isCold
        ? 'proj_ice_arrow'
        : isMagic
          ? 'proj_magic_arrow'
          : 'proj_arrow';
    const arrowColor = isFire
      ? '#ff6b1a'
      : isCold
        ? '#38bdf8'
        : isMagic
          ? '#c084fc'
          : '#fde047';

    // Crisp bow-release flash so multi-shot and elemental arrows read clearly on fire
    pushArcEffect(engine, {
      kind: 'chevron_wave',
      x: px + Math.cos(ang) * 18,
      y: py + Math.sin(ang) * 18,
      angle: ang,
      radius: isMulti ? 56 : 42,
      life: 0.2,
      maxLife: 0.2,
      color: arrowColor,
      secondaryColor: '#ffffff',
    });

    for (let i = 0; i < count; i++) {
      const a = isStrafe
        ? ang + (i - 2) * 0.32
        : ang + (i - (count - 1) * 0.5) * spread;
      pushSpriteProjectile(engine, {
        spriteKey: arrowSpriteKey,
        x: px + Math.cos(a) * 14,
        y: py + Math.sin(a) * 14,
        vx: Math.cos(a) * 500,
        vy: Math.sin(a) * 500,
        speed: 500,
        size: 58,
        hitRadius: 24,
        dmg: Math.round(baseDmg * (isMulti ? 0.76 : 1.24)),
        pierce: (profile.skills['ama_pierce'] || 0) > 0 ? 4 : 2,
        life: 1.4,
        maxLife: 1.4,
        rot: a,
        spinSpeed: 0,
        homing: isGuided,
        chill: isCold,
        burn: isFire,
        explodeRadius:
          skill.id === 'ama_exploding_arrow' ||
          skill.id === 'ama_immolation_arrow' ||
          skill.id === 'ama_freezing_arrow'
            ? 84
            : undefined,
        additive: isCold || isFire || isMagic,
        color: arrowColor,
      });
    }
    if (skill.id === 'ama_immolation_arrow') {
      pushGroundZone(engine, {
        kind: 'burning_pyre',
        x: tx,
        y: ty,
        angle: 0,
        radius: 82,
        life: 2.8,
        maxLife: 2.8,
        tickTimer: 0.2,
        dmg: Math.round(baseDmg * 0.55),
        color: '#f97316',
      });
    }
    return;
  }

  if (skill.id === 'ama_inner_sight' || skill.id === 'ama_slow_missiles') {
    for (const m of queryMobsSafe(engine, px, py, 220)) {
      m.__diaCurse = { id: 'nec_amplify_damage', until: now + 5000 };
      if (skill.id === 'ama_slow_missiles') m.slowTimer = Math.max(m.slowTimer || 0, 3.5);
    }
    pushArcEffect(engine, {
      kind: 'ring_nova',
      x: px,
      y: py,
      angle: 0,
      radius: 200,
      life: 0.48,
      maxLife: 0.48,
      color: '#fef08a',
      secondaryColor: '#c084fc',
      vfxKey: 'vfx_ama_frost_fire',
    });
    return;
  }

  if (classId === 'amazon' && DIA_CLASS_MAP.amazon.trees[2].skills.some((s) => s.id === skill.id)) {
    if (skill.id === 'ama_lightning_fury' || skill.id === 'ama_lightning_bolt' || skill.id === 'ama_poison_javelin' || skill.id === 'ama_plague_javelin') {
      const isPoison = skill.icon === 'poison';
      pushSpriteProjectile(engine, {
        spriteKey: isPoison ? 'proj_poison_javelin' : 'proj_javelin',
        x: px,
        y: py,
        vx: Math.cos(ang) * 540,
        vy: Math.sin(ang) * 540,
        speed: 540,
        size: 62,
        hitRadius: 26,
        dmg: Math.round(baseDmg * 1.32),
        pierce: 4,
        life: 1.3,
        maxLife: 1.3,
        rot: ang,
        spinSpeed: 0,
        homing: false,
        poisonTrailTimer: isPoison ? 0.08 : undefined,
        explodeRadius: skill.id === 'ama_plague_javelin' ? 95 : undefined,
        lightningFurySplit: skill.id === 'ama_lightning_fury' || skill.id === 'ama_lightning_bolt',
        additive: !isPoison,
        color,
      });
      return;
    }
    // Melee Javelin/Spear (Jab, Power Strike, Impale, Charged Strike, Fend, Lightning Strike)
    for (const m of queryMobsSafe(engine, px, py, 118)) {
      damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.3), stats, now, skill.icon === 'lightning');
      if (engine.status !== 'running') return;
    }
    if (skill.id === 'ama_charged_strike') {
      for (let i = 0; i < 6; i++) {
        const a = ang + (i - 2.5) * 0.25;
        pushSpriteProjectile(engine, {
          spriteKey: 'proj_lightning_bolt',
          x: px,
          y: py,
          vx: Math.cos(a) * 320,
          vy: Math.sin(a) * 320,
          speed: 320,
          size: 46,
          hitRadius: 18,
          dmg: Math.round(baseDmg * 0.72),
          pierce: 1,
          life: 1.0,
          maxLife: 1.0,
          rot: a,
          spinSpeed: 0,
          homing: false,
          zigzag: true,
          additive: true,
          color: '#fde047',
        });
      }
    } else if (skill.id === 'ama_lightning_strike') {
      spawnJaggedChainLightning(engine, px, py, 6, Math.round(baseDmg * 1.2), stats, now, '#fde047');
    } else {
      pushArcEffect(engine, {
        kind: 'slash_flurry',
        x: px,
        y: py,
        angle: ang,
        radius: 95,
        life: 0.32,
        maxLife: 0.32,
        color: '#fef08a',
        secondaryColor: '#d4af37',
      });
    }
    return;
  }

  // =========================================================================
  // BARBARIAN WARCRIES & COMBAT SKILLS
  // =========================================================================
  if (classId === 'barbarian' && DIA_CLASS_MAP.barbarian.trees[0].skills.some((s) => s.id === skill.id)) {
    if (skill.id === 'bar_grim_ward') {
      pushGroundZone(engine, {
        kind: 'grim_ward',
        x: tx,
        y: ty,
        angle: 0,
        radius: 145,
        life: 7.0,
        maxLife: 7.0,
        tickTimer: 0.5,
        dmg: Math.round(baseDmg * 0.5),
        color: '#86efac',
      });
        pushArcEffect(engine, {
          kind: 'warcry_wave',
          x: tx,
          y: ty,
          angle: 0,
          radius: 145,
          life: 0.62,
          maxLife: 0.62,
          color: '#86efac',
          secondaryColor: '#fde68a',
          vfxKey: 'vfx_bar_howl_cry',
        });
      return;
    }
    const cryColor =
      skill.id === 'bar_shout'
        ? '#60a5fa'
        : skill.id === 'bar_battle_orders'
          ? '#f59e0b'
          : skill.id === 'bar_battle_command'
            ? '#ef4444'
            : skill.id === 'bar_battle_cry'
              ? '#c084fc'
              : skill.id === 'bar_taunt'
                ? '#fb923c'
                : skill.id === 'bar_howl'
                  ? '#4ade80'
                  : skill.id === 'bar_war_cry'
                    ? '#fef08a'
                    : '#f8fafc';
    const crySecondary =
      skill.id === 'bar_shout'
        ? '#93c5fd'
        : skill.id === 'bar_battle_orders'
          ? '#fef08a'
          : skill.id === 'bar_battle_command'
            ? '#fca5a5'
            : skill.id === 'bar_battle_cry'
              ? '#e9d5ff'
              : '#fde68a';
    const r = 185 + Math.min(90, rank * 6);
    for (const m of queryMobsSafe(engine, px, py, r)) {
      if (skill.id === 'bar_war_cry' || skill.id === 'bar_battle_cry' || skill.id === 'bar_taunt') {
        damageMobWithCurseMod(
          engine,
          m,
          Math.round(baseDmg * (skill.id === 'bar_war_cry' ? 1.32 : 1.15)),
          stats,
          now,
          false,
        );
        if (engine.status !== 'running') return;
        if (skill.id === 'bar_war_cry') {
          m.__diaCurse = { id: 'stun', until: now + 2800 };
          m.slowTimer = Math.max(m.slowTimer || 0, 2.6);
          spawnAoEHitParticles(engine, m, 'stun', now, 7);
        } else if (skill.id === 'bar_battle_cry') {
          m.__diaBattleCryUntil = now + 8500;
          m.__diaBattleCryRedPct = Math.min(50, 25 + finalRank);
          m.__diaBattleCryDefRedPct = Math.min(90, 50 + finalRank * 2);
          m.__diaCurse = { id: 'bar_battle_cry', until: now + 8500 };
          spawnAoEHitParticles(engine, m, 'curse', now, 5);
        } else {
          m.slowTimer = Math.max(m.slowTimer || 0, 1.8);
          spawnAoEHitParticles(engine, m, 'warcry', now, 5);
        }
      } else if (skill.id === 'bar_howl' && !m.isBoss) {
        const dx = m.x - px;
        const dy = m.y - py;
        const d = Math.hypot(dx, dy) || 1;
        m.x = Math.max(-520, Math.min(520, m.x + (dx / d) * 85));
        m.y = Math.max(-520, Math.min(520, m.y + (dy / d) * 85));
        m.slowTimer = Math.max(m.slowTimer || 0, 2.4);
        spawnDiaJuiceParticles(engine, m.x, m.y, '#4ade80', 5, 'ring', -80);
      }
    }
    if (skill.id === 'bar_war_cry') {
      (engine as any).triggerShake?.(6, 0.24, true);
    }
    if (skill.id === 'bar_shout') {
      setDiaLiveCombatBuff('shout', finalRank, 35000, now);
      syncDiaStatsToArena(engine, now, true);
      spawnDiaJuiceParticles(engine, px, py, '#60a5fa', 10, 'ring', -120);
      pushFloatingTextSafe(
        engine,
        px,
        py - 46,
        engine.lang === 'ko'
          ? `외침! 방어+${getD2ShoutDefPct(finalRank)}%`
          : `Shout! Def+${getD2ShoutDefPct(finalRank)}%`,
        '#60a5fa',
        1.15,
        true,
      );
    } else if (skill.id === 'bar_battle_orders') {
      const boPct = getD2BattleOrdersLifeManaPct(finalRank);
      setDiaLiveCombatBuff('battle_orders', finalRank, 35000, now);
      syncDiaStatsToArena(engine, now, true);
      const boHp = Math.max(8, Math.round(engine.maxHp * 0.08));
      const boMp = Math.max(8, Math.round(engine.maxMp * 0.12));
      engine.hp = Math.min(engine.maxHp, engine.hp + boHp);
      engine.mp = Math.min(engine.maxMp, engine.mp + boMp);
      spawnHealParticles(engine, px, py, boHp, boMp, '#f59e0b', false);
      pushFloatingTextSafe(
        engine,
        px,
        py - 54,
        engine.lang === 'ko' ? `전투 지시! 생명·마나+${boPct}%` : `Battle Orders! Life/Mana+${boPct}%`,
        '#f59e0b',
        1.25,
        true,
      );
    } else if (skill.id === 'bar_battle_command') {
      setDiaLiveCombatBuff('battle_command', finalRank, 35000, now);
      syncDiaStatsToArena(engine, now, true);
      spawnDiaJuiceParticles(engine, px, py, '#ef4444', 12, 'star', -130);
      pushFloatingTextSafe(
        engine,
        px,
        py - 48,
        engine.lang === 'ko' ? '전투 명령! 모든 기술 +1' : 'Battle Command! +1 All Skills',
        '#ef4444',
        1.2,
        true,
      );
    } else if (skill.id === 'bar_find_potion' || skill.id === 'bar_find_item') {
      const fpHp = Math.max(6, Math.round(engine.maxHp * 0.06));
      const fpMp = 10;
      engine.hp = Math.min(engine.maxHp, engine.hp + fpHp);
      engine.mp = Math.min(engine.maxMp, engine.mp + fpMp);
      spawnHealParticles(engine, px, py, fpHp, fpMp, '#4ade80', false);
    }
    engine.__diaBarbCryColor = cryColor;
    engine.__diaBarbCryUntil = now + 12000;
    const cryVfxKey: DiaSkillVfxKey =
      skill.id === 'bar_shout'
        ? 'vfx_bar_shout'
        : skill.id === 'bar_battle_orders'
          ? 'vfx_bar_battle_orders'
          : skill.id === 'bar_battle_command'
            ? 'vfx_bar_battle_command'
            : skill.id === 'bar_war_cry'
              ? 'vfx_bar_warcry'
              : 'vfx_bar_howl_cry';
    pushArcEffect(engine, {
      kind: 'warcry_wave',
      x: px,
      y: py,
      angle: 0,
      radius: r,
      life: 0.74,
      maxLife: 0.74,
      color: cryColor,
      secondaryColor: crySecondary,
      vfxKey: cryVfxKey,
    });
    return;
  }

  if (skill.id === 'bar_double_swing') {
    engine.__diaMeleeCombatStanceUntil = now + 900;
    const hitTargets = queryMobsSafe(engine, px, py, 122);
    for (let hitIdx = 0; hitIdx < 2; hitIdx++) {
      for (const m of hitTargets) {
        if (m.hp <= 0) continue;
        damageMobWithCurseMod(engine, m, Math.round(baseDmg * 0.95), stats, now, false);
        if (engine.status !== 'running') return;
      }
      pushArcEffect(engine, {
        kind: 'slash_flurry',
        x: px,
        y: py,
        angle: ang + (hitIdx === 0 ? -0.35 : 0.35),
        radius: 108,
        life: 0.28,
        maxLife: 0.28,
        color: hitIdx === 0 ? '#f97316' : '#fde047',
        secondaryColor: '#ffffff',
      });
    }
    engine.spawnParticles?.(px + Math.cos(ang) * 32, py + Math.sin(ang) * 32, '#f97316', 10);
    return;
  }

  if (skill.id === 'bar_frenzy') {
    engine.__diaMeleeCombatStanceUntil = now + 950;
    const hitTargets = queryMobsSafe(engine, px, py, 124);
    for (let hitIdx = 0; hitIdx < 2; hitIdx++) {
      for (const m of hitTargets) {
        if (m.hp <= 0) continue;
        damageMobWithCurseMod(engine, m, Math.round(baseDmg * 0.98), stats, now, false);
        if (engine.status !== 'running') return;
      }
      pushArcEffect(engine, {
        kind: 'slash_flurry',
        x: px,
        y: py,
        angle: ang + (hitIdx === 0 ? -0.45 : 0.45),
        radius: 112,
        life: 0.26,
        maxLife: 0.26,
        color: '#ef4444',
        secondaryColor: '#fde047',
      });
    }
    setDiaLiveCombatBuff('frenzy', finalRank, 6500, now);
    syncDiaStatsToArena(engine, now, true);
    const stacks = getDiaLiveCombatBuffs(now).frenzyStacks;
    pushFloatingTextSafe(
      engine,
      px,
      py - 44,
      engine.lang === 'ko' ? `광분 ×${stacks}!` : `Frenzy ×${stacks}!`,
      '#fb923c',
      0.85,
      true,
    );
    return;
  }

  if (skill.id === 'bar_concentrate') {
    engine.__diaMeleeCombatStanceUntil = now + 1200;
    setDiaLiveCombatBuff('concentrate', finalRank, 4000, now);
    syncDiaStatsToArena(engine, now, true);
    for (const m of queryMobsSafe(engine, px, py, 120)) {
      damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.55), stats, now, false);
      if (engine.status !== 'running') return;
    }
    pushArcEffect(engine, {
      kind: 'slash_flurry',
      x: px,
      y: py,
      angle: ang,
      radius: 108,
      life: 0.34,
      maxLife: 0.34,
      color: '#60a5fa',
      secondaryColor: '#ffffff',
    });
    return;
  }

  if (skill.id === 'bar_bash') {
    engine.__diaMeleeCombatStanceUntil = now + 900;
    for (const m of queryMobsSafe(engine, px, py, 118)) {
      damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.45), stats, now, false);
      if (engine.status !== 'running') return;
      if (!m.isBoss) {
        const dx = m.x - px;
        const dy = m.y - py;
        const d = Math.hypot(dx, dy) || 1;
        m.x = Math.max(-520, Math.min(520, m.x + (dx / d) * 45));
        m.y = Math.max(-520, Math.min(520, m.y + (dy / d) * 45));
        m.__diaCurse = { id: 'stun', until: now + 700 };
      }
    }
    pushArcEffect(engine, {
      kind: 'slash_flurry',
      x: px,
      y: py,
      angle: ang,
      radius: 104,
      life: 0.32,
      maxLife: 0.32,
      color: '#fbbf24',
      secondaryColor: '#ffffff',
    });
    return;
  }

  if (skill.id === 'bar_berserk') {
    engine.__diaMeleeCombatStanceUntil = now + 900;
    setDiaLiveCombatBuff('berserk_zero_def', finalRank, 1800, now);
    syncDiaStatsToArena(engine, now, true);
    const savedElem = engine.__diaActiveSkillElement;
    engine.__diaActiveSkillElement = 'magic';
    try {
      for (const m of queryMobsSafe(engine, px, py, 124)) {
        damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.85), stats, now, true);
        if (engine.status !== 'running') return;
      }
    } finally {
      engine.__diaActiveSkillElement = savedElem;
    }
    pushArcEffect(engine, {
      kind: 'slash_flurry',
      x: px,
      y: py,
      angle: ang,
      radius: 118,
      life: 0.34,
      maxLife: 0.34,
      color: '#f43f5e',
      secondaryColor: '#fde047',
    });
    pushFloatingTextSafe(
      engine,
      px,
      py - 46,
      engine.lang === 'ko' ? '광폭화! (방어 0)' : 'Berserk! (Def 0)',
      '#f43f5e',
      0.85,
      true,
    );
    return;
  }

  if (skill.id === 'bar_whirlwind') {
    engine.__diaMeleeCombatStanceUntil = now + 1200;
    const wwTarget = findNearestMobFrom(engine, px, py, 320);
    const dashDist = wwTarget
      ? Math.min(115, Math.max(48, Math.hypot(wwTarget.x - px, wwTarget.y - py) + 28))
      : 105;
    const nx = Math.max(-480, Math.min(480, px + Math.cos(ang) * dashDist));
    const ny = Math.max(-480, Math.min(480, py + Math.sin(ang) * dashDist));
    engine.playerX = nx;
    engine.playerY = ny;
    engine.playerMoving = true;
    engine.playerFacingLeft = Math.cos(ang) < 0;

    const mx = (px + nx) * 0.5;
    const my = (py + ny) * 0.5;
    const pathMobs = new Set<any>();
    for (const m of queryMobsSafe(engine, px, py, 135)) pathMobs.add(m);
    for (const m of queryMobsSafe(engine, mx, my, 140)) pathMobs.add(m);
    for (const m of queryMobsSafe(engine, nx, ny, 135)) pathMobs.add(m);
    for (let spinHit = 0; spinHit < 2; spinHit++) {
      for (const m of pathMobs) {
        if (m.hp <= 0) continue;
        damageMobWithCurseMod(engine, m, Math.round(baseDmg * 0.92), stats, now, false);
        if (engine.status !== 'running') return;
      }
    }
    pushArcEffect(engine, {
      kind: 'whirlwind_spin',
      x: mx,
      y: my,
      angle: now * 0.01,
      radius: 130,
      life: 0.55,
      maxLife: 0.55,
      color: '#f8fafc',
      secondaryColor: '#94a3b8',
      vfxKey: 'vfx_bar_whirlwind',
    });
    return;
  }

  if (skill.id === 'bar_double_throw') {
    for (const off of [-0.12, 0.12]) {
      const a = ang + off;
      pushSpriteProjectile(engine, {
        spriteKey: 'proj_throwing_axe',
        x: px,
        y: py,
        vx: Math.cos(a) * 510,
        vy: Math.sin(a) * 510,
        speed: 510,
        size: 38,
        hitRadius: 22,
        dmg: Math.round(baseDmg * 1.22),
        pierce: 2,
        life: 1.25,
        maxLife: 1.25,
        rot: a,
        spinSpeed: 14,
        homing: false,
        additive: false,
        color: '#e2e8f0',
      });
    }
    return;
  }

  // =========================================================================
  // ASSASSIN MARTIAL ARTS (1-3 Orbiting Charge Orbs!), SHADOW & TRAPS
  // =========================================================================
  if (
    skill.id === 'asn_tiger_strike' ||
    skill.id === 'asn_fists_of_fire' ||
    skill.id === 'asn_cobra_strike' ||
    skill.id === 'asn_claws_of_thunder' ||
    skill.id === 'asn_blades_of_ice' ||
    skill.id === 'asn_phoenix_strike'
  ) {
    const curCharges = ((engine.__diaAsnCharges || 0) % 3) + 1;
    engine.__diaAsnCharges = curCharges;
    const orbCol =
      skill.id === 'asn_fists_of_fire'
        ? '#f97316'
        : skill.id === 'asn_cobra_strike'
          ? '#4ade80'
          : skill.id === 'asn_claws_of_thunder'
            ? '#38bdf8'
            : skill.id === 'asn_blades_of_ice'
              ? '#bae6fd'
              : '#fde047';
    ensureOrbitalShields(engine, 'asn_charge_orbs', undefined, orbCol, curCharges, 38, 12, Math.round(baseDmg * 0.4), orbCol, 12);

    // Authentic Phoenix Strike 3-tier discharge cycle!
    if (skill.id === 'asn_phoenix_strike') {
      pushArcEffect(engine, {
        kind: 'ring_nova',
        x: curCharges === 1 ? tx : px,
        y: curCharges === 1 ? ty : py,
        angle: 0,
        radius: 138,
        life: 0.54,
        maxLife: 0.54,
        color: curCharges === 1 ? '#f97316' : curCharges === 2 ? '#38bdf8' : '#7dd3fc',
        secondaryColor: '#fde047',
        vfxKey: 'vfx_asn_phoenix_burst',
      });
      if (curCharges === 1) {
        pushGroundZone(engine, {
          kind: 'meteor_target',
          x: tx,
          y: ty,
          angle: 0,
          radius: 108,
          life: 0.5,
          maxLife: 0.5,
          tickTimer: 9,
          dmg: Math.round(baseDmg * 1.65),
          color: '#f97316',
        });
      } else if (curCharges === 2) {
        spawnJaggedChainLightning(engine, px, py, 7, Math.round(baseDmg * 1.38), stats, now, '#38bdf8');
      } else {
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          pushSpriteProjectile(engine, {
            spriteKey: 'proj_ice_bolt',
            x: px,
            y: py,
            vx: Math.cos(a) * 390,
            vy: Math.sin(a) * 390,
            speed: 390,
            size: 28,
            hitRadius: 18,
            dmg: Math.round(baseDmg * 0.85),
            pierce: 2,
            life: 0.85,
            maxLife: 0.85,
            rot: a,
            spinSpeed: 0,
            homing: false,
            chill: true,
            additive: true,
            color: '#7dd3fc',
          });
        }
      }
      return;
    }
  }

  if (skill.id === 'asn_blade_fury' || skill.id === 'asn_blade_sentinel') {
    const isSentinel = skill.id === 'asn_blade_sentinel';
    const count = isSentinel ? 1 : 3;
    for (let i = 0; i < count; i++) {
      const a = ang + (i - (count - 1) * 0.5) * 0.1;
      pushSpriteProjectile(engine, {
        spriteKey: isSentinel ? 'proj_chakram' : 'proj_shuriken',
        x: px,
        y: py,
        vx: Math.cos(a) * (isSentinel ? 340 : 560),
        vy: Math.sin(a) * (isSentinel ? 340 : 560),
        speed: isSentinel ? 340 : 560,
        size: isSentinel ? 40 : 28,
        hitRadius: 20,
        dmg: Math.round(baseDmg * (isSentinel ? 1.25 : 0.92)),
        pierce: isSentinel ? 99 : 2,
        life: isSentinel ? 1.8 : 1.1,
        maxLife: isSentinel ? 1.8 : 1.1,
        rot: 0,
        spinSpeed: 16,
        homing: false,
        boomerangOrigin: isSentinel ? { x: px, y: py } : undefined,
        additive: false,
        color: '#e2e8f0',
      });
    }
    return;
  }

  if (skill.id === 'asn_blade_shield') {
    ensureOrbitalShields(engine, skill.id, 'proj_shuriken', undefined, 4, 48, 26, Math.round(baseDmg * 0.78), '#e2e8f0', 18);
    return;
  }

  if (skill.id === 'asn_fire_blast') {
    pushSpriteProjectile(engine, {
      spriteKey: 'proj_fireball',
      x: px,
      y: py,
      vx: Math.cos(ang) * 440,
      vy: Math.sin(ang) * 440,
      speed: 440,
      size: 36,
      hitRadius: 22,
      dmg: Math.round(baseDmg * 1.25),
      pierce: 1,
      life: 1.0,
      maxLife: 1.0,
      rot: ang,
      spinSpeed: 6,
      homing: false,
      burn: true,
      explodeRadius: 86,
      additive: true,
      color: '#f97316',
    });
    return;
  }

  if (skill.id === 'asn_cloak_of_shadows') {
    const r = 210;
    for (const m of queryMobsSafe(engine, px, py, r)) {
      m.__diaCurse = { id: 'nec_dim_vision', until: now + 6000 };
      m.slowTimer = Math.max(m.slowTimer || 0, 4.2);
      spawnAoEHitParticles(engine, m, 'shadow', now, 6);
    }
    pushArcEffect(engine, {
      kind: 'shadow_veil',
      x: px,
      y: py,
      angle: 0,
      radius: r,
      life: 0.68,
      maxLife: 0.68,
      color: '#a855f7',
      secondaryColor: '#1e1b4b',
      vfxKey: 'vfx_asn_shadow_veil',
    });
    return;
  }

  if (skill.id === 'asn_mind_blast') {
    const r = 155;
    for (const m of queryMobsSafe(engine, tx, ty, r)) {
      damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.25), stats, now, true, 'magic');
      if (engine.status !== 'running') return;
      m.__diaCurse = { id: 'stun', until: now + 2800 };
      m.slowTimer = Math.max(m.slowTimer || 0, 2.5);
      if (!m.isBoss) {
        const kd = Math.atan2(m.y - ty, m.x - tx);
        m.x = Math.max(-520, Math.min(520, m.x + Math.cos(kd) * 42));
        m.y = Math.max(-520, Math.min(520, m.y + Math.sin(kd) * 42));
      }
      spawnAoEHitParticles(engine, m, 'stun', now, 7);
    }
    pushArcEffect(engine, {
      kind: 'shadow_veil',
      x: tx,
      y: ty,
      angle: 0,
      radius: r,
      life: 0.56,
      maxLife: 0.56,
      color: '#f472b6',
      secondaryColor: '#c084fc',
      vfxKey: 'vfx_asn_mind_blast',
    });
    return;
  }

  if (skill.id === 'asn_fade') {
    engine.__diaFadeUntil = now + 22000;
    pushArcEffect(engine, {
      kind: 'shadow_veil',
      x: px,
      y: py,
      angle: 0,
      radius: 120,
      life: 0.55,
      maxLife: 0.55,
      color: '#cbd5e1',
      secondaryColor: '#475569',
      vfxKey: 'vfx_asn_shadow_veil',
    });
    spawnDiaJuiceParticles(engine, px, py, '#cbd5e1', 8, 'shard', -110);
    return;
  }

  // =========================================================================
  // DRUID ELEMENTAL & SHAPESHIFTING SKILLS
  // =========================================================================
  if (skill.id === 'dru_tornado' || skill.id === 'dru_twister') {
    const count = skill.id === 'dru_twister' ? 3 : 1;
    for (let i = 0; i < count; i++) {
      const a = ang + (i - (count - 1) * 0.5) * 0.25;
      pushSpriteProjectile(engine, {
        spriteKey: 'proj_tornado',
        x: px,
        y: py,
        vx: Math.cos(a) * 235,
        vy: Math.sin(a) * 235,
        speed: 235,
        size: skill.id === 'dru_tornado' ? 88 : 58,
        hitRadius: skill.id === 'dru_tornado' ? 36 : 24,
        dmg: Math.round(baseDmg * (skill.id === 'dru_tornado' ? 1.45 : 0.78)),
        pierce: 99,
        life: 2.2,
        maxLife: 2.2,
        rot: 0,
        spinSpeed: 0,
        homing: false,
        zigzag: true,
        additive: false,
        color: '#cbd5e1',
      });
    }
    return;
  }

  if (skill.id === 'dru_hurricane' || skill.id === 'dru_cyclone_armor') {
    ensureOrbitalShields(
      engine,
      skill.id,
      skill.id === 'dru_hurricane' ? 'proj_ice_bolt' : 'proj_tornado',
      undefined,
      skill.id === 'dru_hurricane' ? 6 : 3,
      skill.id === 'dru_hurricane' ? 92 : 46,
      skill.id === 'dru_hurricane' ? 30 : 32,
      Math.round(baseDmg * 0.75),
      '#7dd3fc',
      16,
    );
    pushArcEffect(engine, {
      kind: 'frost_nova',
      x: px,
      y: py,
      angle: 0,
      radius: skill.id === 'dru_hurricane' ? 165 : 68,
      life: skill.id === 'dru_hurricane' ? 0.56 : 0.34,
      maxLife: skill.id === 'dru_hurricane' ? 0.56 : 0.34,
      color: '#bae6fd',
      secondaryColor: '#38bdf8',
      vfxKey: skill.id === 'dru_hurricane' ? 'vfx_dru_hurricane' : 'vfx_dru_cyclone_armor',
    });
    return;
  }

  if (skill.id === 'dru_molten_boulder') {
    pushSpriteProjectile(engine, {
      spriteKey: 'proj_molten_boulder',
      x: px,
      y: py,
      vx: Math.cos(ang) * 220,
      vy: Math.sin(ang) * 220,
      speed: 220,
      size: 56,
      hitRadius: 30,
      dmg: Math.round(baseDmg * 1.4),
      pierce: 99,
      life: 2.3,
      maxLife: 2.3,
      rot: 0,
      spinSpeed: 5.5,
      homing: false,
      burn: true,
      explodeRadius: 68,
      additive: false,
      color: '#f97316',
    });
    return;
  }

  if (skill.id === 'dru_fissure' || skill.id === 'dru_volcano' || skill.id === 'dru_armageddon') {
    const zx = skill.id === 'dru_armageddon' ? px : tx;
    const zy = skill.id === 'dru_armageddon' ? py : ty;
    const zr = skill.id === 'dru_armageddon' ? 165 : 108;
    pushGroundZone(engine, {
      kind:
        skill.id === 'dru_fissure'
          ? 'fissure'
          : skill.id === 'dru_volcano'
            ? 'volcano'
            : 'armageddon',
      x: zx,
      y: zy,
      angle: 0,
      radius: zr,
      life: 3.8,
      maxLife: 3.8,
      tickTimer: 0.15,
      dmg: Math.round(baseDmg * 0.92),
      color: '#f97316',
      followPlayer: skill.id === 'dru_armageddon',
    });
    pushArcEffect(engine, {
      kind: 'ring_nova',
      x: zx,
      y: zy,
      angle: 0,
      radius: zr,
      life: 0.56,
      maxLife: 0.56,
      color: '#f97316',
      secondaryColor: '#fde047',
      vfxKey: skill.id === 'dru_armageddon' ? 'vfx_dru_armageddon' : 'vfx_dru_fissure',
    });
    return;
  }

  if (skill.id === 'dru_firestorm') {
    for (const off of [-0.28, 0, 0.28]) {
      const a = ang + off;
      pushSpriteProjectile(engine, {
        spriteKey: 'proj_fireball',
        x: px,
        y: py,
        vx: Math.cos(a) * 310,
        vy: Math.sin(a) * 310,
        speed: 310,
        size: 32,
        hitRadius: 20,
        dmg: Math.round(baseDmg * 0.85),
        pierce: 3,
        life: 0.95,
        maxLife: 0.95,
        rot: a,
        spinSpeed: 0,
        homing: false,
        zigzag: true,
        burn: true,
        additive: true,
        color: '#f97316',
      });
    }
    return;
  }

  if (skill.id === 'dru_arctic_blast') {
    for (let i = 0; i < 5; i++) {
      const a = ang + (i - 2) * 0.1;
      pushSpriteProjectile(engine, {
        spriteKey: 'proj_ice_bolt',
        x: px + Math.cos(a) * 16,
        y: py + Math.sin(a) * 16,
        vx: Math.cos(a) * 390,
        vy: Math.sin(a) * 390,
        speed: 390,
        size: 30,
        hitRadius: 18,
        dmg: Math.round(baseDmg * 0.68),
        pierce: 4,
        life: 0.62,
        maxLife: 0.62,
        rot: a,
        spinSpeed: 0,
        homing: false,
        chill: true,
        additive: true,
        color: '#7dd3fc',
      });
    }
    return;
  }

  if (skill.id === 'dru_werewolf') {
    const lycan = profile.skills['dru_lycanthropy'] || 0;
    const wolfDmg = Math.round(baseDmg * (1.18 + lycan * 0.04));
    for (const m of queryMobsSafe(engine, px + Math.cos(ang) * 36, py + Math.sin(ang) * 36, 98)) {
      damageMobWithCurseMod(engine, m, wolfDmg, stats, now, false);
      if (engine.status !== 'running') return;
    }
    if (engine.hp < engine.maxHp) {
      engine.hp = Math.min(engine.maxHp, engine.hp + Math.max(2, Math.round((engine.maxHp || 100) * 0.025)));
    }
    pushArcEffect(engine, {
      kind: 'slash_flurry',
      x: px,
      y: py,
      angle: ang,
      radius: 96,
      life: 0.28,
      maxLife: 0.28,
      color: '#f59e0b',
      secondaryColor: '#ef4444',
    });
    return;
  }

  if (skill.id === 'dru_werebear') {
    const lycan = profile.skills['dru_lycanthropy'] || 0;
    const bearDmg = Math.round(baseDmg * (1.35 + lycan * 0.05));
    for (const m of queryMobsSafe(engine, px + Math.cos(ang) * 34, py + Math.sin(ang) * 34, 114)) {
      damageMobWithCurseMod(engine, m, bearDmg, stats, now, false);
      if (engine.status !== 'running') return;
      m.__diaCurse = { id: 'stun', until: now + 1600 };
      m.slowTimer = Math.max(m.slowTimer || 0, 1.4);
    }
    pushArcEffect(engine, {
      kind: 'ring_nova',
      x: px + Math.cos(ang) * 28,
      y: py + Math.sin(ang) * 28,
      angle: 0,
      radius: 108,
      life: 0.36,
      maxLife: 0.36,
      color: '#d97706',
      secondaryColor: '#fde68a',
    });
    return;
  }

  if (skill.id === 'dru_feral_rage') {
    // Werewolf-only: savage strike + orbiting crimson Feral Rage life-steal orb
    const charges = Math.min(3, ((engine.__diaFeralCharges || 0) % 3) + 1);
    engine.__diaFeralCharges = charges;
    ensureOrbitalShields(engine, 'dru_feral_rage', undefined, '#ef4444', charges, 38, 12, Math.round(baseDmg * 0.35), '#ef4444', 12);
    for (const m of queryMobsSafe(engine, px + Math.cos(ang) * 36, py + Math.sin(ang) * 36, 108)) {
      damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.28), stats, now, false);
      if (engine.status !== 'running') return;
    }
    if (engine.hp < engine.maxHp) {
      engine.hp = Math.min(engine.maxHp, engine.hp + Math.max(4, Math.round((engine.maxHp || 100) * (0.04 + charges * 0.015))));
    }
    pushArcEffect(engine, {
      kind: 'slash_flurry',
      x: px,
      y: py,
      angle: ang,
      radius: 104,
      life: 0.3,
      maxLife: 0.3,
      color: '#ef4444',
      secondaryColor: '#fca5a5',
    });
    return;
  }

  if (skill.id === 'dru_rabies') {
    // Werewolf-only: contagious venomous bite leaving an expanding poison cloud
    for (const m of queryMobsSafe(engine, tx, ty, 96)) {
      damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.15), stats, now, true);
      if (engine.status !== 'running') return;
      m.burnTimer = Math.max(m.burnTimer || 0, 4.0);
    }
    pushGroundZone(engine, {
      kind: 'poison_cloud',
      x: tx,
      y: ty,
      angle: 0,
      radius: 92,
      life: 3.6,
      maxLife: 3.6,
      tickTimer: 0.2,
      dmg: Math.round(baseDmg * 0.62),
      color: '#4ade80',
    });
    pushArcEffect(engine, {
      kind: 'slash_flurry',
      x: px,
      y: py,
      angle: ang,
      radius: 92,
      life: 0.32,
      maxLife: 0.32,
      color: '#4ade80',
      secondaryColor: '#bbf7d0',
    });
    return;
  }

  if (skill.id === 'dru_fury') {
    // Werewolf-only: rapid 5-strike multi-target claw flurry
    const targets = queryMobsSafe(engine, px, py, 145).slice(0, 5);
    const strikeCount = Math.min(5, 3 + Math.floor(rank / 3));
    for (let s = 0; s < strikeCount; s++) {
      const target = targets.length > 0 ? targets[s % targets.length] : null;
      if (target && target.hp > 0) {
        damageMobWithCurseMod(engine, target, Math.round(baseDmg * 0.85), stats, now, false);
        if (engine.status !== 'running') return;
      }
      pushArcEffect(engine, {
        kind: 'slash_flurry',
        x: target ? target.x : px,
        y: target ? target.y : py,
        angle: ang + (s - (strikeCount - 1) * 0.5) * 0.45,
        radius: 86,
        life: 0.26 + s * 0.04,
        maxLife: 0.26 + s * 0.04,
        color: '#f59e0b',
        secondaryColor: '#fef08a',
      });
    }
    return;
  }

  if (skill.id === 'dru_maul') {
    // Werebear-only: crushing stun slam + orbiting amber Maul charge orb
    const charges = Math.min(3, ((engine.__diaMaulCharges || 0) % 3) + 1);
    engine.__diaMaulCharges = charges;
    ensureOrbitalShields(engine, 'dru_maul', undefined, '#f59e0b', charges, 42, 13, Math.round(baseDmg * 0.38), '#f59e0b', 12);
    for (const m of queryMobsSafe(engine, px + Math.cos(ang) * 42, py + Math.sin(ang) * 42, 122)) {
      damageMobWithCurseMod(engine, m, Math.round(baseDmg * (1.35 + charges * 0.14)), stats, now, false);
      if (engine.status !== 'running') return;
      m.__diaCurse = { id: 'stun', until: now + 2600 };
      m.slowTimer = Math.max(m.slowTimer || 0, 2.4);
    }
    pushArcEffect(engine, {
      kind: 'ring_nova',
      x: px + Math.cos(ang) * 34,
      y: py + Math.sin(ang) * 34,
      angle: 0,
      radius: 122,
      life: 0.38,
      maxLife: 0.38,
      color: '#f59e0b',
      secondaryColor: '#fef08a',
    });
    return;
  }

  if (skill.id === 'dru_fire_claws') {
    // Werewolf OR Werebear: blazing fiery claw eruption
    for (const m of queryMobsSafe(engine, px + Math.cos(ang) * 42, py + Math.sin(ang) * 42, 126)) {
      damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.48), stats, now, true);
      if (engine.status !== 'running') return;
      m.burnTimer = Math.max(m.burnTimer || 0, 3.0);
    }
    pushArcEffect(engine, {
      kind: 'slash_flurry',
      x: px,
      y: py,
      angle: ang,
      radius: 118,
      life: 0.34,
      maxLife: 0.34,
      color: '#f97316',
      secondaryColor: '#fde047',
    });
    pushArcEffect(engine, {
      kind: 'ring_nova',
      x: px + Math.cos(ang) * 40,
      y: py + Math.sin(ang) * 40,
      angle: 0,
      radius: 92,
      life: 0.32,
      maxLife: 0.32,
      color: '#fde047',
      secondaryColor: '#ea580c',
    });
    engine.spawnParticles?.(px + Math.cos(ang) * 40, py + Math.sin(ang) * 40, '#f97316', 10);
    return;
  }

  if (skill.id === 'dru_hunger') {
    // Werewolf OR Werebear: life & mana leeching feral bite
    let hits = 0;
    for (const m of queryMobsSafe(engine, px + Math.cos(ang) * 34, py + Math.sin(ang) * 34, 106)) {
      damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.05), stats, now, false);
      hits += 1;
      if (engine.status !== 'running') return;
    }
    if (hits > 0) {
      const hHp = Math.max(6, Math.round((engine.maxHp || 100) * 0.06));
      const hMp = Math.max(8, Math.round((engine.maxMp || 100) * 0.1));
      engine.hp = Math.min(engine.maxHp, engine.hp + hHp);
      engine.mp = Math.min(engine.maxMp, engine.mp + hMp);
      spawnHealParticles(engine, px, py, hHp, hMp, '#4ade80', false);
    }
    pushArcEffect(engine, {
      kind: 'slash_flurry',
      x: px,
      y: py,
      angle: ang,
      radius: 98,
      life: 0.3,
      maxLife: 0.3,
      color: '#dc2626',
      secondaryColor: '#38bdf8',
    });
    return;
  }

  if (skill.id === 'dru_shock_wave') {
    for (const m of queryMobsSafe(engine, px + Math.cos(ang) * 80, py + Math.sin(ang) * 80, 125)) {
      damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.18), stats, now, false);
      if (engine.status !== 'running') return;
      m.__diaCurse = { id: 'stun', until: now + 3000 };
      m.slowTimer = Math.max(m.slowTimer || 0, 2.8);
      spawnAoEHitParticles(engine, m, 'stun', now, 7);
    }
    pushArcEffect(engine, {
      kind: 'chevron_wave',
      x: px,
      y: py,
      angle: ang,
      radius: 165,
      life: 0.52,
      maxLife: 0.52,
      color: '#fde68a',
      secondaryColor: '#d97706',
      vfxKey: 'vfx_dru_shockwave',
    });
    return;
  }

  // =========================================================================
  // WARLOCK (D2R REIGN OF THE WARLOCK: Chaos, Eldritch, Demon)
  // =========================================================================
  if (skill.id === 'war_miasma_bolt' || skill.id === 'war_miasma_chain') {
    pushSpriteProjectile(engine, {
      spriteKey: 'proj_miasma_orb',
      x: px,
      y: py,
      vx: Math.cos(ang) * 440,
      vy: Math.sin(ang) * 440,
      speed: 440,
      size: 40,
      hitRadius: 22,
      dmg: Math.round(baseDmg * 1.15),
      pierce: skill.id === 'war_miasma_chain' ? 4 : 1,
      life: 1.25,
      maxLife: 1.25,
      rot: 0,
      spinSpeed: 4,
      homing: false,
      miasmaOnHit: true,
      additive: true,
      color: '#a855f7',
    });
    return;
  }

  if (skill.id === 'war_ring_of_fire') {
    const ringRadius = 215;
    pushArcEffect(engine, {
      kind: 'ring_nova',
      x: px,
      y: py,
      angle: 0,
      radius: ringRadius,
      life: 0.65,
      maxLife: 0.65,
      color: '#f97316',
      secondaryColor: '#dc2626',
      vfxKey: 'vfx_war_ring_of_fire',
    });
    for (const m of queryMobsSafe(engine, px, py, 165)) {
      m.burnTimer = Math.max(m.burnTimer || 0, 2.8);
      if (!m.isBoss) {
        const ka = Math.atan2(m.y - py, m.x - px);
        m.x = Math.max(-520, Math.min(520, m.x + Math.cos(ka) * 46));
        m.y = Math.max(-520, Math.min(520, m.y + Math.sin(ka) * 46));
      }
      spawnAoEHitParticles(engine, m, 'fire', now, 5);
    }
    const projCount = 16;
    for (let i = 0; i < projCount; i++) {
      const a = (i / projCount) * Math.PI * 2;
      pushSpriteProjectile(engine, {
        spriteKey: 'proj_fireball',
        x: px + Math.cos(a) * 18,
        y: py + Math.sin(a) * 18,
        vx: Math.cos(a) * 340,
        vy: Math.sin(a) * 340,
        speed: 340,
        size: 40,
        hitRadius: 24,
        dmg: Math.round(baseDmg * 0.92),
        pierce: 99,
        life: 0.72,
        maxLife: 0.72,
        rot: a,
        spinSpeed: 0,
        homing: false,
        burn: true,
        additive: true,
        color: '#f97316',
      });
    }
    (engine as any).triggerShake?.(3.5, 0.14);
    return;
  }

  if (skill.id === 'war_flame_wave') {
    for (const m of queryMobsSafe(engine, px + Math.cos(ang) * 110, py + Math.sin(ang) * 110, 145)) {
      damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.42), stats, now, true, 'fire');
      if (engine.status !== 'running') return;
      m.burnTimer = Math.max(m.burnTimer || 0, 2.8);
      spawnAoEHitParticles(engine, m, 'fire', now, 5);
    }
    pushArcEffect(engine, {
      kind: 'chevron_wave',
      x: px,
      y: py,
      angle: ang,
      radius: 190,
      life: 0.58,
      maxLife: 0.58,
      color: '#fde047',
      secondaryColor: '#ea580c',
      vfxKey: 'vfx_war_flame_wave',
    });
    return;
  }

  if (
    skill.id === 'war_sigil_lethargy' ||
    skill.id === 'war_sigil_rancor' ||
    skill.id === 'war_sigil_death' ||
    skill.id === 'war_apocalypse' ||
    skill.id === 'war_abyss'
  ) {
    const kindMap: Record<string, DiaZoneKind> = {
      war_sigil_lethargy: 'sigil_lethargy',
      war_sigil_rancor: 'sigil_rancor',
      war_sigil_death: 'sigil_death',
      war_apocalypse: 'apocalypse',
      war_abyss: 'abyss',
    };
    pushGroundZone(engine, {
      kind: kindMap[skill.id],
      x: tx,
      y: ty,
      angle: 0,
      radius: skill.id === 'war_apocalypse' ? 155 : 118,
      life: skill.id === 'war_apocalypse' ? 1.15 : 4.6,
      maxLife: skill.id === 'war_apocalypse' ? 1.15 : 4.6,
      tickTimer: 0.25,
      dmg: Math.round(baseDmg * (skill.id === 'war_apocalypse' ? 2.1 : 0.92)),
      color:
        skill.id === 'war_sigil_lethargy'
          ? '#2dd4bf'
          : skill.id === 'war_sigil_rancor' || skill.id === 'war_apocalypse'
            ? '#ef4444'
            : '#a855f7',
    });
    pushArcEffect(engine, {
      kind: 'curse_burst',
      x: tx,
      y: ty,
      angle: 0,
      radius: skill.id === 'war_apocalypse' ? 155 : 128,
      life: 0.56,
      maxLife: 0.56,
      color: skill.id === 'war_apocalypse' ? '#f97316' : '#c084fc',
      secondaryColor: '#dc2626',
      vfxKey: skill.id === 'war_apocalypse' ? 'vfx_war_apocalypse' : 'vfx_war_eldritch_sigil',
    });
    return;
  }

  if (skill.id === 'war_echoing_strike' || skill.id === 'war_mirrored_blades') {
    const count = skill.id === 'war_mirrored_blades' ? Math.min(7, 3 + Math.floor(rank / 3)) : 2;
    for (let i = 0; i < count; i++) {
      const a = ang + (i - (count - 1) * 0.5) * 0.16;
      pushSpriteProjectile(engine, {
        spriteKey: 'proj_eldritch_blade',
        x: px,
        y: py,
        vx: Math.cos(a) * 540,
        vy: Math.sin(a) * 540,
        speed: 540,
        size: 56,
        hitRadius: 26,
        dmg: Math.round(baseDmg * 1.15),
        pierce: 5,
        life: 1.2,
        maxLife: 1.2,
        rot: a,
        spinSpeed: 0,
        homing: false,
        additive: true,
        color: '#e9d5ff',
      });
    }
    return;
  }

  if (skill.id === 'war_eldritch_blast') {
    spawnJaggedChainLightning(engine, px, py, 5, Math.round(baseDmg * 1.42), stats, now, '#d946ef');
    return;
  }

  if (skill.id === 'war_death_mark' || skill.id.startsWith('war_hex_')) {
    if (nearest) {
      nearest.__diaCurse = { id: skill.id, until: now + 6000 };
      // Death Mark teleports active demons directly onto marked foe!
      if (skill.id === 'war_death_mark' && Array.isArray(engine.__diaSummons)) {
        for (const s of engine.__diaSummons as DiaSummonEntity[]) {
          if (s.skillId.startsWith('war_')) {
            s.x = nearest.x + (Math.random() - 0.5) * 34;
            s.y = nearest.y + (Math.random() - 0.5) * 34;
          }
        }
      }
    }
    return;
  }

  if (skill.id === 'war_blood_boil' || skill.id === 'war_consume' || skill.id === 'war_engorge') {
    const firstDemon = ((engine.__diaSummons || []) as DiaSummonEntity[]).find((s) =>
      s.skillId.startsWith('war_'),
    );
    const bx = firstDemon ? firstDemon.x : tx;
    const by = firstDemon ? firstDemon.y : ty;
    triggerCorpseExplosionAt(engine, bx, by, 128, Math.round(baseDmg * 1.55), stats, now);
    return;
  }

  // =========================================================================
  // DEFAULT AUTHENTIC MELEE CLEAVE / STRIKE (Zeal, Smite, Fury, Maul, Dragon Claw/Talon/Tail)
  // =========================================================================
  engine.__diaMeleeCombatStanceUntil = now + 850;
  const cleaveR = 112 + Math.min(36, rank * 4);
  for (const m of queryMobsSafe(engine, px, py, cleaveR)) {
    damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.32), stats, now, false);
    if (engine.status !== 'running') return;
    if (skill.id === 'pal_smite' || skill.id === 'bar_stun' || skill.id === 'dru_maul' || skill.id === 'asn_mind_blast') {
      m.__diaCurse = { id: 'stun', until: now + 2200 };
      m.slowTimer = Math.max(m.slowTimer || 0, 2.0);
    }
    if (skill.id === 'dru_rabies' || skill.id === 'nec_poison_dagger' || skill.id === 'asn_venom') {
      m.burnTimer = Math.max(m.burnTimer || 0, 3.2);
    }
  }
  pushArcEffect(engine, {
    kind: 'slash_flurry',
    x: px,
    y: py,
    angle: ang,
    radius: cleaveR * 0.88,
    life: 0.32,
    maxLife: 0.32,
    color,
    secondaryColor: '#ffffff',
  });
  engine.spawnParticles?.(px + Math.cos(ang) * 32, py + Math.sin(ang) * 32, color, 8);
}

/* ============================================================================
 * 7. Autonomous Entity Update Loops (Zones, Arcs, Summons, Projectiles, Orbitals)
 * ========================================================================== */

function updateDiaEntities(engine: any, dt: number, now: number) {
  preloadDiaZeldaWorldAssets();
  const stats = engine.cachedStats || {
    attackPower: 24,
    critChance: 10,
    critDamage: 160,
    lifesteal: 0,
  };

  // 0. Juice Particles & Zelda Impact Flashes
  const juice: DiaJuiceParticle[] | undefined = engine.__diaJuiceParticles;
  if (juice && juice.length > 0) {
    for (let i = juice.length - 1; i >= 0; i--) {
      const pt = juice[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        juice.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      const g = pt.gravity ?? 380;
      pt.vz -= g * dt;
      pt.z += pt.vz * dt;
      if (pt.z < 0 && g >= 0) {
        pt.z = 0;
        pt.vz = Math.abs(pt.vz) * 0.42;
      }
    }
  }
  const flashes: DiaImpactFlash[] | undefined = engine.__diaImpactFlashes;
  if (flashes && flashes.length > 0) {
    for (let i = flashes.length - 1; i >= 0; i--) {
      flashes[i].life -= dt;
      if (flashes[i].life <= 0) flashes.splice(i, 1);
    }
  }

  // 1. Visual Arc Effects
  const arcs: DiaArcEffect[] | undefined = engine.__diaArcs;
  if (arcs && arcs.length > 0) {
    for (let i = arcs.length - 1; i >= 0; i--) {
      arcs[i].life -= dt;
      if (arcs[i].life <= 0) arcs.splice(i, 1);
    }
  }

  if (engine.status !== 'running') return;

  // 2. Persistent Diablo II Ground & Sky Zones
  const zones: DiaGroundZone[] | undefined = engine.__diaZones;
  if (zones && zones.length > 0) {
    for (let i = zones.length - 1; i >= 0; i--) {
      const z = zones[i];
      z.life -= dt;
      if (z.followPlayer) {
        z.x = engine.playerX;
        z.y = engine.playerY;
      }

      if (z.kind === 'meteor_target' && z.life <= 0 && !z.triggered) {
        z.triggered = true;
        for (const m of queryMobsSafe(engine, z.x, z.y, z.radius)) {
          damageMobWithCurseMod(engine, m, z.dmg, stats, now, true, z.element || 'fire');
          if (engine.status !== 'running') return;
          m.burnTimer = Math.max(m.burnTimer || 0, 3.0);
        }
        pushArcEffect(engine, {
          kind: 'ring_nova',
          x: z.x,
          y: z.y,
          angle: 0,
          radius: z.radius,
          life: 0.56,
          maxLife: 0.56,
          color: '#fde047',
          secondaryColor: '#ea580c',
          vfxKey: 'vfx_sor_meteor_flame',
        });
        zones.splice(i, 1);
        pushGroundZone(engine, {
          kind: 'burning_pyre',
          x: z.x,
          y: z.y,
          angle: 0,
          radius: z.radius * 0.82,
          life: 3.0,
          maxLife: 3.0,
          tickTimer: 0.25,
          dmg: Math.round(z.dmg * 0.32),
          color: '#f97316',
        });
        continue;
      }

      if (z.kind === 'apocalypse' && z.life <= 0 && !z.triggered) {
        z.triggered = true;
        for (const m of queryMobsSafe(engine, z.x, z.y, z.radius)) {
          damageMobWithCurseMod(engine, m, z.dmg, stats, now, true, z.element || 'fire');
          if (engine.status !== 'running') return;
          m.burnTimer = Math.max(m.burnTimer || 0, 3.5);
        }
        pushArcEffect(engine, {
          kind: 'ring_nova',
          x: z.x,
          y: z.y,
          angle: 0,
          radius: z.radius,
          life: 0.65,
          maxLife: 0.65,
          color: '#fde047',
          secondaryColor: '#dc2626',
          vfxKey: 'vfx_war_apocalypse',
        });
        zones.splice(i, 1);
        continue;
      }

      if (z.life <= 0) {
        zones.splice(i, 1);
        continue;
      }

      // Gravitational pull for Warlock Abyss
      if (z.kind === 'abyss') {
        for (const m of queryMobsSafe(engine, z.x, z.y, z.radius * 1.25)) {
          const dx = z.x - m.x;
          const dy = z.y - m.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d > 14) {
            m.x += (dx / d) * 68 * dt;
            m.y += (dy / d) * 68 * dt;
          }
        }
      }

      z.tickTimer -= dt;
      if (z.tickTimer <= 0) {
        z.tickTimer = z.kind === 'blizzard' || z.kind === 'armageddon' ? 0.26 : 0.42;

        if (z.kind === 'blizzard') {
          const rx = z.x + (Math.random() - 0.5) * z.radius * 1.4;
          const ry = z.y + (Math.random() - 0.5) * z.radius * 0.9;
          pushSpriteProjectile(engine, {
            spriteKey: 'proj_ice_bolt',
            x: rx - 46,
            y: ry - 145,
            vx: 165,
            vy: 520,
            speed: 545,
            size: 32,
            hitRadius: 24,
            dmg: z.dmg,
            pierce: 2,
            life: 0.3,
            maxLife: 0.3,
            rot: Math.atan2(520, 165),
            spinSpeed: 0,
            homing: false,
            chill: true,
            explodeRadius: 46,
            additive: true,
            color: '#bae6fd',
          });
        } else if (z.kind === 'armageddon' || z.kind === 'volcano') {
          const rx = z.x + (Math.random() - 0.5) * z.radius * 1.3;
          const ry = z.y + (Math.random() - 0.5) * z.radius * 0.9;
          for (const m of queryMobsSafe(engine, rx, ry, 58)) {
            damageMobWithCurseMod(engine, m, z.dmg, stats, now, true, z.element || 'fire');
            if (engine.status !== 'running') return;
            m.burnTimer = Math.max(m.burnTimer || 0, 2.0);
          }
          pushArcEffect(engine, {
            kind: 'ring_nova',
            x: rx,
            y: ry,
            angle: 0,
            radius: 48,
            life: 0.32,
            maxLife: 0.32,
            color: '#fde047',
            secondaryColor: '#ea580c',
          });
        } else {
          for (const m of queryMobsSafe(engine, z.x, z.y, z.radius)) {
            if (z.kind === 'bone_prison' || z.kind === 'bone_wall' || z.kind === 'sigil_lethargy') {
              m.slowTimer = Math.max(m.slowTimer || 0, 1.5);
            }
            if (z.kind === 'sigil_death' && m.maxHp && m.hp / m.maxHp <= 0.13) {
              // Verified D2R Sigil: Death instant <13% HP execution explosion!
              damageMobWithCurseMod(engine, m, m.hp + 999, stats, now, true, z.element || 'magic');
              triggerCorpseExplosionAt(engine, m.x, m.y, 82, z.dmg * 2, stats, now);
            } else {
              damageMobWithCurseMod(engine, m, z.dmg, stats, now, true, z.element);
            }
            if (engine.status !== 'running') return;
          }
        }
      }
    }
  }

  // 3. Autonomous Summons & Turrets
  const summons: DiaSummonEntity[] | undefined = engine.__diaSummons;
  if (summons && summons.length > 0) {
    for (let i = summons.length - 1; i >= 0; i--) {
      const s = summons[i];
      const prevX = s.x;
      const prevY = s.y;
      s.life -= dt;
      s.bobPhase += dt * 7;
      s.animTime = (s.animTime || 0) + dt;
      if (s.lungeTimer > 0) s.lungeTimer = Math.max(0, s.lungeTimer - dt);
      if (s.attackAnimTimer > 0) s.attackAnimTimer = Math.max(0, s.attackAnimTimer - dt);
      if (s.life <= 0) {
        summons.splice(i, 1);
        continue;
      }

      if (s.role !== 'turret') {
        const pdx = engine.playerX - s.x;
        const pdy = engine.playerY - s.y;
        if (Math.hypot(pdx, pdy) > 460) {
          s.x = engine.playerX + (Math.random() - 0.5) * 70;
          s.y = engine.playerY + (Math.random() - 0.5) * 70;
        }
      }

      if (s.role === 'spirit') {
        // Spirits hover safely near the Druid and pulse gentle sustain
        const desiredAngle = now * 0.0012 + i;
        const gx = engine.playerX + Math.cos(desiredAngle) * 58;
        const gy = engine.playerY + Math.sin(desiredAngle) * 42 - 14;
        s.x += (gx - s.x) * Math.min(1, dt * 4);
        s.y += (gy - s.y) * Math.min(1, dt * 4);
        s.isMoving = true;
        s.atkTimer -= dt;
        if (s.atkTimer <= 0) {
          s.atkTimer = s.atkCd;
          s.attackAnimTimer = 0.36;
          if (s.skillId === 'dru_oak_sage' && engine.hp < engine.maxHp) {
            engine.hp = Math.min(engine.maxHp, engine.hp + 3);
          }
        }
        continue;
      }

      const target = findNearestMobFrom(
        engine,
        s.x,
        s.y,
        s.role === 'turret' ? s.atkRange + 40 : 420,
      );
      if (target) {
        const dx = target.x - s.x;
        const dy = target.y - s.y;
        const dist = Math.hypot(dx, dy) || 1;
        s.facingLeft = dx < 0;

        if ((s.role === 'melee' || s.role === 'vine') && dist > s.atkRange * 0.85) {
          const step = Math.min(dist - s.atkRange * 0.7, s.speed * dt);
          s.x += (dx / dist) * step;
          s.y += (dy / dist) * step;
        } else if (s.role === 'ranged' && dist > s.atkRange * 0.88) {
          const step = Math.min(dist - s.atkRange * 0.78, s.speed * dt);
          s.x += (dx / dist) * step;
          s.y += (dy / dist) * step;
        }

        s.isMoving = Math.hypot(s.x - prevX, s.y - prevY) > 0.25;

        s.atkTimer -= dt;
        if (s.atkTimer <= 0 && dist <= s.atkRange + 28) {
          s.atkTimer = s.atkCd;
          s.lungeTimer = 0.18;
          s.attackAnimTimer = s.role === 'turret' ? 0.34 : 0.32;
          const a = Math.atan2(dy, dx);

          if (s.role === 'melee' || s.role === 'vine') {
            damageMobWithCurseMod(engine, target, s.dmg, stats, now, s.skillId === 'nec_fire_golem');
            engine.spawnParticles?.(target.x, target.y, s.color, 5);
            if (s.skillId === 'nec_clay_golem') {
              target.slowTimer = Math.max(target.slowTimer || 0, 2.5);
            } else if (s.skillId === 'nec_fire_golem' || s.skillId === 'dru_poison_creeper') {
              target.burnTimer = Math.max(target.burnTimer || 0, 2.5);
            } else if ((s.skillId === 'nec_blood_golem' || s.skillId === 'dru_carrion_vine') && engine.hp < engine.maxHp) {
              const sHeal = Math.max(3, Math.round(s.dmg * 0.08));
              engine.hp = Math.min(engine.maxHp, engine.hp + sHeal);
              spawnHealParticles(engine, engine.playerX, engine.playerY, sHeal, 0, s.skillId === 'nec_blood_golem' ? '#f43f5e' : '#4ade80', false);
            } else if (s.skillId === 'dru_solar_creeper' && engine.mp < engine.maxMp) {
              engine.mp = Math.min(engine.maxMp, engine.mp + 4);
              spawnHealParticles(engine, engine.playerX, engine.playerY, 0, 4, '#60a5fa', false);
            }
            if (engine.status !== 'running') return;
          } else if (s.skillId === 'asn_lightning_sentry' || s.skillId === 'asn_death_sentry') {
            // Verified D2 Lightning/Death Sentry: Taut linear piercing lightning beam (+ Corpse Explosion for Death Sentry!)
            const endX = s.x + Math.cos(a) * 290;
            const endY = s.y + Math.sin(a) * 290;
            for (const m of queryMobsSafe(engine, (s.x + endX) * 0.5, (s.y + endY) * 0.5, 155)) {
              damageMobWithCurseMod(engine, m, s.dmg, stats, now, true);
              if (engine.status !== 'running') return;
            }
            pushArcEffect(engine, {
              kind: 'lightning_chain',
              x: s.x,
              y: s.y - 10,
              angle: a,
              radius: 290,
              life: 0.24,
              maxLife: 0.24,
              color: '#ffffff',
              secondaryColor: '#38bdf8',
              points: [
                { x: s.x, y: s.y - 10 },
                { x: (s.x + endX) * 0.5, y: (s.y + endY) * 0.5 },
                { x: endX, y: endY },
              ],
            });
            if (s.skillId === 'asn_death_sentry' && Math.random() < 0.42) {
              triggerCorpseExplosionAt(engine, target.x, target.y, 95, Math.round(s.dmg * 1.15), stats, now);
            }
          } else if (s.skillId === 'asn_wake_of_fire') {
            // Verified D2 Wake of Fire: Advancing V-shaped fire wave chevrons!
            for (const m of queryMobsSafe(engine, s.x + Math.cos(a) * 95, s.y + Math.sin(a) * 95, 100)) {
              damageMobWithCurseMod(engine, m, s.dmg, stats, now, true);
              if (engine.status !== 'running') return;
              m.burnTimer = Math.max(m.burnTimer || 0, 2.0);
            }
            pushArcEffect(engine, {
              kind: 'chevron_wave',
              x: s.x,
              y: s.y,
              angle: a,
              radius: 135,
              life: 0.42,
              maxLife: 0.42,
              color: '#fde047',
              secondaryColor: '#ea580c',
              vfxKey: 'vfx_asn_wake_of_fire',
            });
          } else if (s.skillId === 'asn_charged_bolt_sentry') {
            for (let b = -2; b <= 2; b++) {
              const ba = a + b * 0.22;
              pushSpriteProjectile(engine, {
                spriteKey: 'proj_holy_bolt',
                x: s.x,
                y: s.y - 8,
                vx: Math.cos(ba) * 280,
                vy: Math.sin(ba) * 280,
                speed: 280,
                size: 20,
                hitRadius: 15,
                dmg: Math.round(s.dmg * 0.72),
                pierce: 1,
                life: 0.95,
                maxLife: 0.95,
                rot: ba,
                spinSpeed: 0,
                homing: false,
                zigzag: true,
                additive: true,
                color: '#bae6fd',
              });
            }
          } else {
            // Ranged Skeletal Mage (4 elements!), Hydra, Tainted, Defiler, Decoy, Wake of Inferno
            const elem = s.mageElement;
            const pKey: DiaCombatSpriteKey =
              elem === 'cold'
                ? 'proj_ice_bolt'
                : elem === 'poison'
                  ? 'proj_poison_cloud'
                  : elem === 'lightning'
                    ? 'proj_holy_bolt'
                    : s.projSpriteKey || 'proj_fireball';
            pushSpriteProjectile(engine, {
              spriteKey: pKey,
              x: s.x,
              y: s.y - 8,
              vx: Math.cos(a) * 440,
              vy: Math.sin(a) * 440,
              speed: 440,
              size: 28,
              hitRadius: 18,
              dmg: s.dmg,
              pierce: 1,
              life: 1.15,
              maxLife: 1.15,
              rot: a,
              spinSpeed: elem === 'poison' ? 3 : 0,
              homing: false,
              chill: elem === 'cold',
              burn: elem === 'fire' || s.skillId === 'sor_hydra',
              additive: pKey !== 'proj_arrow',
              color: s.color,
            });
          }
        }
      } else if (s.role !== 'turret') {
        const slotIdx = i % 8;
        const desiredAngle = (slotIdx / 8) * Math.PI * 2 + now * 0.00045;
        const gx = engine.playerX + Math.cos(desiredAngle) * 68;
        const gy = engine.playerY + Math.sin(desiredAngle) * 50;
        const dx = gx - s.x;
        const dy = gy - s.y;
        const d = Math.hypot(dx, dy);
        if (d > 8) {
          const step = Math.min(d, s.speed * 0.85 * dt);
          s.x += (dx / d) * step;
          s.y += (dy / d) * step;
          s.facingLeft = dx < 0;
        }
        s.isMoving = Math.hypot(s.x - prevX, s.y - prevY) > 0.25;
      } else {
        s.isMoving = false;
      }
    }
  }

  // 4. Projectiles (Blessed Hammer spiral, Frozen Orb 360° pinwheel, Lightning Fury split, Boomerang Chakram)
  const projs: DiaSpriteProjectile[] | undefined = engine.__diaProjectiles;
  if (projs && projs.length > 0) {
    for (let i = projs.length - 1; i >= 0; i--) {
      const p = projs[i];
      p.life -= dt;
      if (p.life <= 0) {
        // Frozen Orb final multi-bolt shatter burst at max range!
        if (p.orbSprayTimer !== undefined) {
          for (let k = 0; k < 14; k++) {
            const sa = (k / 14) * Math.PI * 2;
            pushSpriteProjectile(engine, {
              spriteKey: 'proj_ice_bolt',
              x: p.x,
              y: p.y,
              vx: Math.cos(sa) * 410,
              vy: Math.sin(sa) * 410,
              speed: 410,
              size: 24,
              hitRadius: 16,
              dmg: Math.round(p.dmg * 0.52),
              pierce: 1,
              life: 0.52,
              maxLife: 0.52,
              rot: sa,
              spinSpeed: 0,
              homing: false,
              chill: true,
              additive: true,
              color: '#7dd3fc',
            });
          }
        }
        projs.splice(i, 1);
        continue;
      }

      if (
        p.spiralOriginX !== undefined &&
        p.spiralOriginY !== undefined &&
        p.spiralAngle !== undefined &&
        p.spiralRadius !== undefined
      ) {
        // Clockwise widening spiral (D2 Blessed Hammer)
        p.spiralAngle += dt * 5.2;
        p.spiralRadius += dt * 66;
        p.x = p.spiralOriginX + Math.cos(p.spiralAngle) * p.spiralRadius;
        p.y = p.spiralOriginY + Math.sin(p.spiralAngle) * p.spiralRadius * 0.82;
        p.rot += p.spinSpeed * dt;
      } else {
        if (p.boomerangOrigin && !p.boomerangOrigin.returned && p.life < p.maxLife * 0.5) {
          p.boomerangOrigin.returned = true;
          p.vx = -p.vx;
          p.vy = -p.vy;
        }
        if (p.zigzag) {
          const curA = Math.atan2(p.vy, p.vx) + (Math.random() - 0.5) * 0.55;
          p.vx = Math.cos(curA) * p.speed;
          p.vy = Math.sin(curA) * p.speed;
          if (p.spinSpeed === 0 && p.spriteKey !== 'proj_tornado') p.rot = curA;
        } else if (p.homing) {
          const target = findNearestMobFrom(engine, p.x, p.y, 460);
          if (target) {
            const desired = Math.atan2(target.y - p.y, target.x - p.x);
            const cur = Math.atan2(p.vy, p.vx);
            let diff = desired - cur;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            const nextA = cur + Math.max(-6.2 * dt, Math.min(6.2 * dt, diff));
            p.vx = Math.cos(nextA) * p.speed;
            p.vy = Math.sin(nextA) * p.speed;
            if (p.spinSpeed === 0) p.rot = nextA;
          }
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.spinSpeed !== 0) p.rot += p.spinSpeed * dt;
      }

      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 7) p.trail.shift();

      // Poison Javelin diagonal poison cloud wake
      if (p.poisonTrailTimer !== undefined) {
        p.poisonTrailTimer -= dt;
        if (p.poisonTrailTimer <= 0) {
          p.poisonTrailTimer = 0.11;
          pushGroundZone(engine, {
            kind: 'poison_cloud',
            x: p.x,
            y: p.y,
            angle: 0,
            radius: 36,
            life: 1.8,
            maxLife: 1.8,
            tickTimer: 0.25,
            dmg: Math.round(p.dmg * 0.4),
            color: '#4ade80',
          });
        }
      }

      // Frozen Orb 360-degree pinwheel Ice Bolt spray!
      if (p.orbSprayTimer !== undefined) {
        p.orbSprayTimer -= dt;
        if (p.orbSprayTimer <= 0) {
          p.orbSprayTimer = 0.14;
          p.orbSprayPhase = (p.orbSprayPhase || 0) + 0.42;
          for (let k = 0; k < 6; k++) {
            const sa = p.orbSprayPhase + (k * Math.PI * 2) / 6;
            pushSpriteProjectile(engine, {
              spriteKey: 'proj_ice_bolt',
              x: p.x,
              y: p.y,
              vx: Math.cos(sa) * 395,
              vy: Math.sin(sa) * 395,
              speed: 395,
              size: 24,
              hitRadius: 15,
              dmg: Math.round(p.dmg * 0.48),
              pierce: 1,
              life: 0.56,
              maxLife: 0.56,
              rot: sa,
              spinSpeed: 0,
              homing: false,
              chill: true,
              additive: true,
              color: '#7dd3fc',
            });
          }
        }
      }

      const hits = queryMobsSafe(engine, p.x, p.y, p.hitRadius + 14);
      let consumed = false;
      for (const m of hits) {
        if (m.hp <= 0 || p.hitIds.has(m)) continue;
        p.hitIds.add(m);
        damageMobWithCurseMod(engine, m, p.dmg, stats, now, p.additive, p.element);
        if (p.chill) {
          m.chillUntil = Math.max(m.chillUntil || 0, now + 2200);
          m.slowTimer = Math.max(m.slowTimer || 0, 2.0);
        }
        if (p.burn) {
          m.burnTimer = Math.max(m.burnTimer || 0, 2.2);
        }
        if (engine.status !== 'running') return;

        if (p.miasmaOnHit) {
          pushGroundZone(engine, {
            kind: 'miasma_cloud',
            x: m.x,
            y: m.y,
            angle: 0,
            radius: 64,
            life: 2.5,
            maxLife: 2.5,
            tickTimer: 0.25,
            dmg: Math.round(p.dmg * 0.45),
            color: '#a855f7',
          });
        }

        if (p.explodeRadius) {
          for (const sm of queryMobsSafe(engine, p.x, p.y, p.explodeRadius)) {
            if (sm === m || sm.hp <= 0) continue;
            damageMobWithCurseMod(engine, sm, Math.round(p.dmg * 0.72), stats, now, true, p.element);
            if (engine.status !== 'running') return;
          }
          pushArcEffect(engine, {
            kind: 'ring_nova',
            x: p.x,
            y: p.y,
            angle: 0,
            radius: p.explodeRadius,
            life: 0.42,
            maxLife: 0.42,
            color: p.color,
            secondaryColor: '#ffffff',
            vfxKey:
              p.spriteKey === 'proj_poison_javelin'
                ? 'vfx_ama_plague_nova'
                : p.chill || p.burn
                  ? 'vfx_ama_frost_fire'
                  : 'vfx_sor_meteor_flame',
          });
        }

        // Verified D2 Amazon Lightning Fury: Javelin explodes into piercing lightning bolts to EVERY nearby monster!
        if (p.lightningFurySplit) {
          p.lightningFurySplit = false;
          pushArcEffect(engine, {
            kind: 'lightning_nova',
            x: m.x,
            y: m.y,
            angle: 0,
            radius: 135,
            life: 0.42,
            maxLife: 0.42,
            color: '#fde047',
            secondaryColor: '#38bdf8',
            vfxKey: 'vfx_ama_lightning_fury',
          });
          const nearby = queryMobsSafe(engine, m.x, m.y, 260).filter((t) => t !== m).slice(0, 10);
          for (const nm of nearby) {
            damageMobWithCurseMod(engine, nm, Math.round(p.dmg * 0.85), stats, now, true);
            if (engine.status !== 'running') return;
            pushArcEffect(engine, {
              kind: 'lightning_chain',
              x: m.x,
              y: m.y,
              angle: 0,
              radius: 260,
              life: 0.26,
              maxLife: 0.26,
              color: '#ffffff',
              secondaryColor: '#fde047',
              points: [
                { x: m.x, y: m.y },
                { x: nm.x, y: nm.y },
              ],
            });
          }
        }

        p.pierce -= 1;
        if (p.pierce <= 0) {
          consumed = true;
          break;
        }
      }
      if (consumed) projs.splice(i, 1);
    }
  }

  // 5. Orbital Shields & Martial Charge Orbs
  const orbitals: DiaOrbitalShield[] | undefined = engine.__diaOrbitals;
  if (orbitals && orbitals.length > 0) {
    for (let i = orbitals.length - 1; i >= 0; i--) {
      const o = orbitals[i];
      o.life -= dt;
      o.angle += dt * 3.4;
      if (o.hitCd > 0) o.hitCd -= dt;
      if (o.life <= 0) {
        orbitals.splice(i, 1);
        continue;
      }
      const ox = engine.playerX + Math.cos(o.angle) * o.radius;
      const oy = engine.playerY + Math.sin(o.angle) * o.radius * 0.62;
      if (o.hitCd <= 0 && o.dmg > 0) {
        const hits = queryMobsSafe(engine, ox, oy, 28);
        if (hits.length > 0) {
          o.hitCd = 0.45;
          for (const m of hits) {
            damageMobWithCurseMod(engine, m, o.dmg, stats, now, true);
            if (engine.status !== 'running') return;
          }
        }
      }
    }
  }

  // 6. Equipment Auras (Conviction/Meditation), Mercenary Auras, & Open Wounds Bleed Tick (0.5s)
  const { profile, derived } = getDiaRpgState();
  engine.__diaAuraTickTimer = (engine.__diaAuraTickTimer || 0) - dt;
  if (engine.__diaAuraTickTimer <= 0) {
    engine.__diaAuraTickTimer = 0.5;
    // Apply Cannot Be Frozen status immediately
    if (derived.cannotBeFrozen && (engine.chillUntil || engine.slowTimer)) {
      engine.chillUntil = 0;
      engine.slowTimer = 0;
    }
    // Meditation Aura (+Insight Runeword) + Prayer Synergy MP/HP Regen
    if (derived.hasMeditationAura && typeof engine.mp === 'number' && typeof engine.maxMp === 'number' && engine.mp < engine.maxMp) {
      const mpRegen = Math.max(3, Math.round(engine.maxMp * 0.045));
      engine.mp = Math.min(engine.maxMp, engine.mp + mpRegen);
    }
    if (derived.mercAura === 'prayer' && engine.hp < engine.maxHp) {
      const mult = derived.hasMeditationAura ? 2 : 1;
      const hpRegen = Math.max(3, Math.round(engine.maxHp * 0.02 * mult));
      engine.hp = Math.min(engine.maxHp, engine.hp + hpRegen);
    }
    // Conviction Aura (-85% Enemy Res/Def within 340px) & Holy Freeze Mercenary Aura
    if (derived.hasConvictionAura || derived.mercAura === 'holy_freeze') {
      const auraMobs = queryMobsSafe(engine, engine.playerX, engine.playerY, 350);
      for (const m of auraMobs) {
        if (derived.hasConvictionAura) {
          m.__diaConvictedUntil = now + 900;
        }
        if (derived.mercAura === 'holy_freeze') {
          m.chillUntil = Math.max(m.chillUntil || 0, now + 1100);
          m.slowTimer = Math.max(m.slowTimer || 0, 1.1);
          damageMobWithCurseMod(engine, m, Math.max(4, Math.round(profile.level * 0.9)), stats, now, true, 'cold');
          if (engine.status !== 'running') return;
        }
      }
    }
    // Open Wounds 8s Bleed DoT + Stop Monster Regeneration
    for (const m of engine.mobs || []) {
      if (!m || m.hp <= 0) continue;
      if (m.__diaBleedUntil && m.__diaBleedUntil > now) {
        const bleedDmg = Math.max(5, Math.round((m.__diaBleedDps || 10) * 0.5));
        m.hp = Math.max(0, m.hp - bleedDmg);
        engine.spawnParticles?.(m.x, m.y, '#dc2626', 2);
      }
    }
  }

  // 7. Live Diablo II Mercenary Companion AI
  const mercState = profile.mercenary;
  if (mercState && mercState.alive) {
    const tpl = DIA_MERC_TEMPLATE_MAP[mercState.templateId];
    if (tpl) {
      if (!engine.__diaMerc) {
        engine.__diaMerc = {
          templateId: tpl.id,
          x: engine.playerX - 54,
          y: engine.playerY + 24,
          facingLeft: false,
          atkTimer: 0.3,
          attackAnimTimer: 0,
          animTime: 0,
          isMoving: false,
        };
      }
      const mc = engine.__diaMerc;
      mc.templateId = tpl.id;
      mc.animTime = (mc.animTime || 0) + dt;
      if (mc.attackAnimTimer > 0) mc.attackAnimTimer = Math.max(0, mc.attackAnimTimer - dt);
      mc.atkTimer = Math.max(0, (mc.atkTimer || 0) - dt);

      const pdx = engine.playerX - mc.x;
      const pdy = engine.playerY - mc.y;
      if (Math.hypot(pdx, pdy) > 460) {
        mc.x = engine.playerX - 48;
        mc.y = engine.playerY + 28;
      }

      const prevMx = mc.x;
      const prevMy = mc.y;
      const isRangedMerc = tpl.attackType.startsWith('bow_') || tpl.attackType.startsWith('spell_');
      const mercRange = isRangedMerc ? 340 : 88;
      const mTarget = findNearestMobFrom(engine, mc.x, mc.y, 440);
      if (mTarget) {
        const dx = mTarget.x - mc.x;
        const dy = mTarget.y - mc.y;
        const dist = Math.hypot(dx, dy) || 1;
        mc.facingLeft = dx < 0;
        if (dist > mercRange * 0.85) {
          const mSpeed = 205;
          const step = Math.min(dist - mercRange * 0.72, mSpeed * dt);
          mc.x += (dx / dist) * step;
          mc.y += (dy / dist) * step;
        }
        if (mc.atkTimer <= 0 && dist <= mercRange + 26) {
          const wepAtk = mercState.equipment.weapon?.stats?.atk || 0;
          const wepEd = mercState.equipment.weapon?.stats?.edPct || 0;
          const iasMult = getD2IasAttackSpeedMult(
            (mercState.equipment.weapon?.stats?.iasPct || 0) + (mercState.equipment.helm?.stats?.iasPct || 0),
            mercState.equipment.weapon?.weaponSpeed || 0,
          );
          mc.atkTimer = Math.max(0.42, (isRangedMerc ? 0.95 : 0.78) * iasMult);
          mc.attackAnimTimer = 0.28;
          const mercDmg = Math.max(
            12,
            Math.round((tpl.baseAtk + profile.level * 2.2 + wepAtk) * (1 + wepEd / 320)),
          );
          const mAngle = Math.atan2(dy, dx);
          if (isRangedMerc) {
            const pKey: DiaCombatSpriteKey =
              tpl.attackType === 'bow_fire' ? 'proj_fire_arrow' : 'proj_ice_arrow';
            const elem: DiaCombatElement = tpl.attackType === 'bow_fire' ? 'fire' : 'lightning';
            pushSpriteProjectile(engine, {
              spriteKey: pKey,
              x: mc.x,
              y: mc.y - 10,
              vx: Math.cos(mAngle) * 440,
              vy: Math.sin(mAngle) * 440,
              speed: 440,
              size: 44,
              hitRadius: 18,
              dmg: mercDmg,
              pierce: 1,
              life: 1.0,
              maxLife: 1.0,
              rot: mAngle,
              spinSpeed: 0,
              homing: false,
              additive: true,
              color: elem === 'fire' ? '#fb923c' : '#38bdf8',
              element: elem,
            });
          } else {
            damageMobWithCurseMod(engine, mTarget, mercDmg, stats, now, false, 'physical');
            engine.spawnParticles?.(mTarget.x, mTarget.y, '#e2c275', 4);
            if (engine.status !== 'running') return;
          }
        }
      } else {
        const goalX = engine.playerX - 54;
        const goalY = engine.playerY + 26;
        const gdx = goalX - mc.x;
        const gdy = goalY - mc.y;
        const gd = Math.hypot(gdx, gdy);
        if (gd > 14) {
          mc.facingLeft = gdx < 0;
          mc.x += (gdx / gd) * Math.min(gd, 185 * dt);
          mc.y += (gdy / gd) * Math.min(gd, 185 * dt);
        }
      }
      mc.isMoving = Math.hypot(mc.x - prevMx, mc.y - prevMy) > 0.25;
    }
  } else {
    engine.__diaMerc = null;
  }
}

/* ============================================================================
 * 8. Authentic Diablo II World-Space Renderer (Arena/Tower + Field Presence)
 * ========================================================================== */

function drawJaggedBolt(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seed: number,
): void {
  const segs = 6;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  for (let s = 1; s < segs; s++) {
    const t = s / segs;
    const j = Math.sin(seed * 1.7 + s * 9.3) * 11;
    ctx.lineTo(x1 + dx * t + nx * j, y1 + dy * t + ny * j);
  }
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function renderDiaEntities(engine: any, nowMs: number) {
  const ctx: CanvasRenderingContext2D | undefined = engine.ctx;
  if (!ctx || !engine.canvas) return;

  const { profile, derived } = getDiaRpgState();
  const activeAura = getActivePaladinAura(profile);
  const zones: DiaGroundZone[] = engine.__diaZones || [];
  const arcs: DiaArcEffect[] = engine.__diaArcs || [];
  const summons: DiaSummonEntity[] = engine.__diaSummons || [];
  const projs: DiaSpriteProjectile[] = engine.__diaProjectiles || [];
  const orbitals: DiaOrbitalShield[] = engine.__diaOrbitals || [];
  const hasEnergyShield = (engine.__diaEnergyShieldUntil || 0) > nowMs || (profile.skills['sor_energy_shield'] || 0) > 0;
  const hasBarbCry = (engine.__diaBarbCryUntil || 0) > nowMs;

  // Match the exact 2:1 Isometric Quarter-View projection from arenaQuarterViewPatch.ts
  // so all ground-fixed zones (Fire Wall, Blaze, Meteor, Blizzard, Bone Wall/Prison, Fissure,
  // Volcano, Sigils, Abyss, Grim Ward, Poison/Miasma) and turrets stay strictly pinned to world ground!
  const iso = engine.__arenaIsoView as
    | {
        dpr: number;
        zoomScale: number;
        isoX: number;
        isoY: number;
        camBaseX: number;
        camBaseY: number;
        cx0: number;
        cy0: number;
      }
    | undefined;

  const dpr: number = iso ? iso.dpr : engine.dpr || 1;
  const scale: number = iso ? iso.zoomScale : Math.max(0.5, Number(engine.zoom) || 1.1);
  const viewW = engine.viewportW / scale;
  const viewH = engine.viewportH / scale;
  const camBaseX: number = iso ? iso.camBaseX : engine.camInitialized ? engine.camX : engine.playerX;
  const camBaseY: number = iso ? iso.camBaseY : engine.camInitialized ? engine.camY : engine.playerY;
  const orthoCamX = camBaseX - viewW / 2;
  const orthoCamY = camBaseY - viewH / 2;

  const toScreenX = (wx: number, wy: number): number =>
    iso
      ? iso.cx0 + (wx - iso.camBaseX - (wy - iso.camBaseY)) * iso.isoX
      : (wx - orthoCamX) * scale;
  const toScreenY = (wx: number, wy: number): number =>
    iso
      ? iso.cy0 + (wx - iso.camBaseX + (wy - iso.camBaseY)) * iso.isoY
      : (wy - orthoCamY) * scale;
  const toScreenAngle = (dx: number, dy: number): number =>
    iso ? Math.atan2((dx + dy) * iso.isoY, (dx - dy) * iso.isoX) : Math.atan2(dy, dx);
  // World circle radius r maps to a 2:1 isometric screen ellipse with rx = r*sqrt(2)*isoX, ry = r*sqrt(2)*isoY
  const groundRx = (r: number): number => (iso ? r * Math.SQRT2 * iso.isoX : r * scale);
  const groundRy = (r: number): number => (iso ? r * Math.SQRT2 * iso.isoY : r * 0.56 * scale);

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const psx = toScreenX(engine.playerX, engine.playerY);
  const psy = toScreenY(engine.playerX, engine.playerY);

  // Layer 0: Paladin Active Underfoot Aura (fallback only if not already drawn behind player sprite) & Barbarian Warcry Buff Ring
  if (activeAura && !engine.__diaPlayerAuraDrawnThisFrame) {
    drawDiabloAuraUnderfoot(ctx, psx, psy + 4 * scale, 46 * scale, activeAura, nowMs);
  }
  engine.__diaPlayerAuraDrawnThisFrame = false;
  if (hasBarbCry && engine.__diaBarbCryColor) {
    ctx.save();
    ctx.translate(psx, psy + 4 * scale);
    ctx.scale(1, 0.5);
    const cryGrad = ctx.createRadialGradient(0, 0, 4 * scale, 0, 0, 36 * scale);
    cryGrad.addColorStop(0, engine.__diaBarbCryColor);
    cryGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = cryGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 36 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Layer 1: Ground Zones (Meteor Target, Burning Pyres, Fire Wall, Bone Wall/Prison, Sigils, Abyss, Grim Ward)
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    const alpha = Math.min(1, z.life / Math.min(0.5, z.maxLife));
    const zsx = toScreenX(z.x, z.y);
    const zsy = toScreenY(z.x, z.y);
    ctx.save();
    ctx.globalAlpha = alpha;

    if (z.kind === 'meteor_target' || z.kind === 'apocalypse') {
      const p = 1 - z.life / z.maxLife;
      const rHeat = z.radius * (0.72 + p * 0.32) * scale;
      ctx.save();
      ctx.translate(zsx, zsy);
      ctx.scale(1, 0.54);
      if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
      const grad = ctx.createRadialGradient(0, 0, rHeat * 0.08, 0, 0, rHeat);
      grad.addColorStop(0, z.kind === 'apocalypse' ? 'rgba(255, 110, 48, 0.55)' : 'rgba(255, 168, 64, 0.52)');
      grad.addColorStop(0.55, z.kind === 'apocalypse' ? 'rgba(185, 28, 28, 0.28)' : 'rgba(234, 88, 12, 0.24)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rHeat, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // Falling meteor sprite plummeting from sky onto fixed ground target!
      if (z.kind === 'meteor_target') {
        const mImg = getDiaCombatSpriteImage('proj_meteor');
        const mx = zsx - (1 - p) * 65 * scale;
        const my = zsy - (1 - p) * 240 * scale;
        const mSz = 56 * scale;
        if (mImg) {
          ctx.drawImage(mImg, mx - mSz * 0.5, my - mSz * 0.5, mSz, mSz);
        }
      }
    } else if (z.kind === 'firewall' || z.kind === 'burning_pyre' || z.kind === 'fissure' || z.kind === 'volcano') {
      if (z.kind === 'fissure' || z.kind === 'volcano') {
        const fisImg = getDiaSkillVfxImage('vfx_dru_fissure');
        if (fisImg) {
          ctx.save();
          ctx.translate(zsx, zsy);
          ctx.scale(1, 0.52);
          ctx.globalAlpha = alpha * (0.76 + 0.14 * Math.sin(nowMs * 0.008));
          const fsz = z.radius * 2.15 * scale;
          ctx.drawImage(fisImg, -fsz * 0.5, -fsz * 0.5, fsz, fsz);
          ctx.restore();
        }
      }
      const fImg = getDiaCombatSpriteImage('obj_firewall_flame');
      const cols: number = z.kind === 'firewall' ? 7 : 5;
      const pts: Array<{ sx: number; sy: number; depth: number; c: number }> = [];
      for (let c = 0; c < cols; c++) {
        const t = cols <= 1 ? 0 : (c / (cols - 1) - 0.5) * 2;
        const wx =
          z.kind === 'firewall'
            ? z.x + Math.cos(z.angle) * t * z.radius * 0.85
            : z.x + Math.cos(c * 2.3) * z.radius * 0.48;
        const wy =
          z.kind === 'firewall'
            ? z.y + Math.sin(z.angle) * t * z.radius * 0.85
            : z.y + Math.sin(c * 2.3) * z.radius * 0.48;
        pts.push({ sx: toScreenX(wx, wy), sy: toScreenY(wx, wy), depth: wx + wy, c });
      }
      pts.sort((a, b) => a.depth - b.depth);
      for (let k = 0; k < pts.length; k++) {
        const pt = pts[k];
        if (fImg) {
          const flick = 0.88 + 0.16 * Math.sin(nowMs * 0.018 + pt.c * 1.7);
          const fw = 44 * scale;
          const fh = 52 * flick * scale;
          ctx.drawImage(fImg, pt.sx - fw * 0.5, pt.sy - fh * 0.82, fw, fh);
        } else {
          ctx.fillStyle = 'rgba(249, 115, 22, 0.55)';
          ctx.beginPath();
          ctx.arc(pt.sx, pt.sy, 18 * scale, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (z.kind === 'bone_wall' || z.kind === 'bone_prison') {
      const bImg = getDiaCombatSpriteImage('obj_bone_pillar');
      const pillars = z.kind === 'bone_prison' ? 10 : 7;
      const pts: Array<{ sx: number; sy: number; depth: number }> = [];
      for (let c = 0; c < pillars; c++) {
        const a = (c / pillars) * Math.PI * 2;
        const t = (c / (pillars - 1) - 0.5) * 2;
        const wx =
          z.kind === 'bone_prison'
            ? z.x + Math.cos(a) * z.radius
            : z.x + Math.cos(z.angle) * t * z.radius;
        const wy =
          z.kind === 'bone_prison'
            ? z.y + Math.sin(a) * z.radius
            : z.y + Math.sin(z.angle) * t * z.radius;
        pts.push({ sx: toScreenX(wx, wy), sy: toScreenY(wx, wy), depth: wx + wy });
      }
      pts.sort((a, b) => a.depth - b.depth);
      for (let k = 0; k < pts.length; k++) {
        const pt = pts[k];
        if (bImg) {
          const bw = 36 * scale;
          const bh = 44 * scale;
          ctx.drawImage(bImg, pt.sx - bw * 0.5, pt.sy - bh * 0.82, bw, bh);
        } else {
          ctx.fillStyle = '#e7e5e4';
          ctx.fillRect(pt.sx - 4 * scale, pt.sy - 24 * scale, 8 * scale, 26 * scale);
        }
      }
    } else if (z.kind === 'poison_cloud' || z.kind === 'miasma_cloud') {
      const pImg = getDiaCombatSpriteImage(
        z.kind === 'miasma_cloud' ? 'proj_miasma_orb' : 'proj_poison_cloud',
      );
      const cSz = 56 * scale;
      for (let c = 0; c < 4; c++) {
        const a = nowMs * 0.001 + (c * Math.PI) / 2;
        const wx = z.x + Math.cos(a) * z.radius * 0.35;
        const wy = z.y + Math.sin(a) * z.radius * 0.35;
        const csx = toScreenX(wx, wy);
        const csy = toScreenY(wx, wy);
        if (pImg) {
          ctx.globalAlpha = alpha * 0.65;
          ctx.drawImage(pImg, csx - cSz * 0.5, csy - cSz * 0.5, cSz, cSz);
        }
      }
    } else if (z.kind === 'abyss') {
      const aImg = getDiaCombatSpriteImage('obj_abyss_rift');
      ctx.translate(zsx, zsy);
      if (iso) ctx.scale(1, 0.5);
      ctx.rotate(nowMs * 0.003);
      const aR = groundRx(z.radius * 0.65);
      if (aImg) {
        ctx.drawImage(aImg, -aR, -aR, aR * 2, aR * 2);
      } else {
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 3 * scale;
        ctx.beginPath();
        ctx.arc(0, 0, aR * 0.78, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (z.kind === 'grim_ward') {
      const gImg = getDiaCombatSpriteImage('obj_grim_ward');
      const rGlow = z.radius * 0.7 * scale;
      ctx.save();
      ctx.translate(zsx, zsy);
      ctx.scale(1, 0.54);
      if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
      const gGrad = ctx.createRadialGradient(0, 0, rGlow * 0.08, 0, 0, rGlow);
      gGrad.addColorStop(0, 'rgba(134, 239, 172, 0.36)');
      gGrad.addColorStop(0.6, 'rgba(34, 197, 94, 0.14)');
      gGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = gGrad;
      ctx.beginPath();
      ctx.arc(0, 0, rGlow, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (gImg) {
        const gw = 52 * scale;
        const gh = 64 * scale;
        ctx.drawImage(gImg, zsx - gw * 0.5, zsy - gh * 0.82, gw, gh);
      }
    } else if (z.kind.startsWith('sigil_') || z.kind === 'blizzard') {
      const zoneVfxKey: DiaSkillVfxKey =
        z.kind === 'blizzard' ? 'vfx_sor_blizzard' : 'vfx_war_eldritch_sigil';
      const zImg = getDiaSkillVfxImage(zoneVfxKey);
      if (zImg) {
        ctx.save();
        ctx.translate(zsx, zsy);
        ctx.scale(1, 0.55);
        ctx.rotate(nowMs * (z.kind === 'blizzard' ? -0.0014 : 0.0012));
        if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.78;
        const sz = z.radius * 2.15 * scale;
        ctx.drawImage(zImg, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      } else {
        const rZone = z.radius * scale;
        ctx.save();
        ctx.translate(zsx, zsy);
        ctx.scale(1, 0.55);
        if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
        const zGrad = ctx.createRadialGradient(0, 0, rZone * 0.1, 0, 0, rZone);
        zGrad.addColorStop(0, z.kind === 'blizzard' ? 'rgba(125, 211, 252, 0.36)' : 'rgba(192, 132, 252, 0.36)');
        zGrad.addColorStop(0.65, z.kind === 'blizzard' ? 'rgba(56, 189, 248, 0.16)' : 'rgba(168, 85, 247, 0.16)');
        zGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = zGrad;
        ctx.beginPath();
        ctx.arc(0, 0, rZone, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // Layer 2: Autonomous Summons, Spirits, Vines & Sentry Turrets (hidden while sailing on a ship)
  const isSailingOnShip =
    engine.activeVehicle === 'ship' ||
    engine.player?.vehicle === 'ship' ||
    (typeof engine.getActiveVehicle === 'function' && engine.getActiveVehicle() === 'ship');
  const WALK_CYCLE = [1, 0, 2, 0] as const;
  const TURRET_CYCLE = [0, 1, 2, 1] as const;
  for (let i = 0; !isSailingOnShip && i < summons.length; i++) {
    const s = summons[i];
    const sheet = getDiaSummonSheetImage(s.spriteKey);
    const img = sheet ? null : getDiaCombatSpriteImage(s.spriteKey);
    const isAirborne = s.role === 'spirit' || s.skillId === 'dru_raven' || s.skillId === 'war_summon_defiler';
    const t = s.animTime || nowMs * 0.001;
    const isAttacking = (s.attackAnimTimer || 0) > 0;
    const sSize = s.size * scale;
    const bob = (isAirborne
      ? Math.sin(t * 5.2) * 3.2
      : s.role === 'turret'
        ? 0
        : s.isMoving
          ? Math.abs(Math.sin(t * 11)) * -2.0
          : 0) * scale;
    const lunge = (s.lungeTimer > 0 ? (s.facingLeft ? -6 : 6) : 0) * scale;

    let frameIdx = 0;
    if (isAttacking) {
      frameIdx = 3;
    } else if (s.role === 'turret') {
      frameIdx = TURRET_CYCLE[Math.floor(t * 4.5) % 4];
    } else if (s.isMoving || isAirborne) {
      const fps = s.speed > 195 ? 9.5 : 7.5;
      frameIdx = WALK_CYCLE[Math.floor(t * fps) % 4];
    } else {
      frameIdx = 0;
    }

    const ssx = toScreenX(s.x, s.y);
    const ssy = toScreenY(s.x, s.y);
    ctx.save();
    ctx.translate(ssx + lunge, ssy);

    // Authentic D2 Golem & Paladin Party Underfoot Auras!
    if (s.skillId === 'nec_fire_golem') {
      drawDiabloAuraUnderfoot(ctx, 0, sSize * 0.14, sSize * 0.56, 'pal_holy_fire', nowMs);
    } else if (s.skillId === 'nec_iron_golem') {
      drawDiabloAuraUnderfoot(ctx, 0, sSize * 0.14, sSize * 0.52, 'pal_thorns', nowMs);
    } else if (activeAura && s.role !== 'turret') {
      drawDiabloAuraUnderfoot(ctx, 0, sSize * 0.14, sSize * 0.44, activeAura, nowMs);
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, sSize * 0.14, sSize * 0.36, sSize * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();

    if (sheet) {
      const frameW = Math.floor(sheet.naturalWidth / DIA_SUMMON_SHEET_FRAME_COUNT);
      const frameH = sheet.naturalHeight;
      const breathScaleY = !s.isMoving && !isAttacking && s.role !== 'turret' ? 1 + Math.sin(t * 3.8) * 0.025 : 1;
      const attackScale = isAttacking ? 1.07 : 1;
      const drawSize = sSize * 1.18 * attackScale;
      ctx.save();
      if (s.facingLeft) ctx.scale(-1, 1);
      if (breathScaleY !== 1) {
        ctx.translate(0, sSize * 0.14);
        ctx.scale(1, breathScaleY);
        ctx.translate(0, -sSize * 0.14);
      }
      if (s.skillId === 'nec_revive' || s.skillId.startsWith('asn_shadow') || s.skillId === 'dru_spirit_wolf') {
        ctx.globalAlpha = 0.84;
      }
      ctx.drawImage(
        sheet,
        frameIdx * frameW,
        0,
        frameW,
        frameH,
        -drawSize * 0.5,
        -drawSize * 0.82 + bob,
        drawSize,
        drawSize,
      );
      ctx.restore();
    } else if (img) {
      ctx.save();
      if (s.facingLeft) ctx.scale(-1, 1);
      if (s.skillId === 'nec_revive' || s.skillId.startsWith('asn_shadow') || s.skillId === 'dru_spirit_wolf') {
        ctx.globalAlpha = 0.82;
      }
      ctx.drawImage(img, -sSize * 0.55, -sSize * 0.82 + bob, sSize * 1.1, sSize * 1.1);
      ctx.restore();
    } else {
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(0, bob - sSize * 0.25, sSize * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }

    // Skeletal Mage elemental hand-glow indicator (Fire / Cold / Lightning / Poison)
    if (s.mageElement) {
      const mCol =
        s.mageElement === 'fire'
          ? '#f97316'
          : s.mageElement === 'cold'
            ? '#38bdf8'
            : s.mageElement === 'poison'
              ? '#4ade80'
              : '#fde047';
      ctx.fillStyle = mCol;
      ctx.beginPath();
      ctx.arc((s.facingLeft ? -10 : 10) * scale, -20 * scale + bob, 4 * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // Layer 2.5: Active Diablo II Mercenary Companion (hidden while sailing on a ship — show Kadan only)
  const mc = isSailingOnShip ? null : engine.__diaMerc;
  if (mc) {
    const tpl = DIA_MERC_TEMPLATE_MAP[mc.templateId];
    if (tpl) {
      const mClassId: DiaClassId =
        tpl.act === 1 ? 'amazon' : tpl.act === 3 ? 'sorceress' : tpl.act === 5 ? 'barbarian' : 'paladin';
      const mSheet = getDiaClassAnimSheetImage(mClassId);
      const msx = toScreenX(mc.x, mc.y);
      const msy = toScreenY(mc.x, mc.y);
      const mSz = 62 * scale;
      ctx.save();
      ctx.translate(msx, msy);
      // Aura underfoot ring for Conviction / Meditation / Act 2 Merc Aura
      if (tpl.auraId) {
        const auraIdMap: Record<string, string> = {
          prayer: 'pal_prayer',
          defiance: 'pal_defiance',
          might: 'pal_might',
          holy_freeze: 'pal_holy_freeze',
        };
        drawDiabloAuraUnderfoot(ctx, 0, mSz * 0.14, mSz * 0.56, auraIdMap[tpl.auraId] || 'pal_might', nowMs);
      }
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(0, mSz * 0.14, mSz * 0.34, mSz * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();

      if (mSheet) {
        const cols = DIA_CLASS_ANIM_META.cols;
        const rows = DIA_CLASS_ANIM_META.rows;
        const cellW = Math.floor(mSheet.naturalWidth / cols);
        const cellH = Math.floor(mSheet.naturalHeight / rows);
        const isAtk = (mc.attackAnimTimer || 0) > 0;
        const rowIdx = isAtk ? 1 : mc.isMoving ? 0 : 2;
        const colIdx = Math.floor((mc.animTime || nowMs * 0.001) * (isAtk ? 10 : 7)) % cols;
        ctx.save();
        if (mc.facingLeft) ctx.scale(-1, 1);
        ctx.drawImage(
          mSheet,
          colIdx * cellW,
          rowIdx * cellH,
          cellW,
          cellH,
          -mSz * 0.5,
          -mSz * 0.84,
          mSz,
          mSz,
        );
        ctx.restore();
      }
      // Mercenary tag pill
      ctx.font = `700 ${Math.max(9, Math.round(10 * scale))}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde68a';
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.lineWidth = 2.5;
      const mTag = engine.lang === 'en' ? `Merc Act ${tpl.act}` : `용병 Act ${tpl.act}`;
      ctx.strokeText(mTag, 0, -mSz * 0.88);
      ctx.fillText(mTag, 0, -mSz * 0.88);
      ctx.restore();
    }
  }

  // Layer 3: Overhead Curses on Mobs + Hero Energy Shield / Holy Shield / Orbitals
  for (const m of engine.mobs || []) {
    if (!m || typeof m !== 'object' || m.hp <= 0) continue;
    const curse = m.__diaCurse;
    if (curse && curse.until > nowMs) {
      const msx = toScreenX(m.x, m.y);
      const msy = toScreenY(m.x, m.y) - (m.isBoss ? 72 : 44) * scale;
      drawCurseOverhead(ctx, msx, msy, curse.id, nowMs);
    }
  }

  if (hasEnergyShield) {
    // Classic Diablo II Golden Energy Shield Sphere hovering above Sorceress's head!
    ctx.save();
    const ey = psy - 54 * scale + Math.sin(nowMs * 0.005) * 3 * scale;
    const rEs = 11 * scale;
    const grad = ctx.createRadialGradient(psx - 3 * scale, ey - 3 * scale, 2 * scale, psx, ey, rEs);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.45, '#fde047');
    grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(psx, ey, rEs, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const armorOrbitalSkillIds = new Set([
    'dru_cyclone_armor',
    'sor_frozen_armor',
    'sor_shiver_armor',
    'sor_chilling_armor',
    'nec_bone_armor',
  ]);
  for (let i = 0; i < orbitals.length; i++) {
    const o = orbitals[i];
    if (armorOrbitalSkillIds.has(o.skillId)) {
      // Rendered subtly behind hero in renderDiaArenaPlayerUnderfootAura so Kadan stays clearly visible
      continue;
    }
    const wx = engine.playerX + Math.cos(o.angle) * o.radius;
    const wy = engine.playerY + Math.sin(o.angle) * o.radius;
    const osx = toScreenX(wx, wy);
    const osy = toScreenY(wx, wy) - 14 * scale;
    const oSz = o.size * scale;
    if (o.orbColor) {
      // Assassin Martial Arts / Elemental Charge Orb: 3-step luminous trail + radial glow
      ctx.save();
      if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
      for (let k = 3; k >= 1; k--) {
        const ta = o.angle - k * 0.16;
        const twx = engine.playerX + Math.cos(ta) * o.radius;
        const twy = engine.playerY + Math.sin(ta) * o.radius;
        ctx.globalAlpha = 0.24 * (1 - k * 0.24);
        ctx.fillStyle = o.orbColor;
        ctx.beginPath();
        ctx.arc(toScreenX(twx, twy), toScreenY(twx, twy) - 14 * scale, (5.2 - k * 0.85) * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      const oGlow = ctx.createRadialGradient(osx, osy, 1 * scale, osx, osy, 12 * scale);
      oGlow.addColorStop(0, '#ffffff');
      oGlow.addColorStop(0.4, o.orbColor);
      oGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = oGlow;
      ctx.beginPath();
      ctx.arc(osx, osy, 12 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (o.spriteKey) {
      const img = getDiaCombatSpriteImage(o.spriteKey);
      if (img) {
        // D2R Blessed Hammer / Blade Shield: 3-step golden spiral afterimage + additive halo
        if (engine.perfTier !== 'low') {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let k = 3; k >= 1; k--) {
            const ta = o.angle - k * 0.18;
            const tr = Math.max(8, o.radius - k * 4);
            const tsx = toScreenX(engine.playerX + Math.cos(ta) * tr, engine.playerY + Math.sin(ta) * tr);
            const tsy = toScreenY(engine.playerX + Math.cos(ta) * tr, engine.playerY + Math.sin(ta) * tr) - 14 * scale;
            const gSz = oSz * (1 - k * 0.08);
            ctx.save();
            ctx.translate(tsx, tsy);
            ctx.rotate(ta + Math.PI * 0.5);
            ctx.globalAlpha = 0.28 * (1 - k * 0.24);
            ctx.drawImage(img, -gSz * 0.5, -gSz * 0.5, gSz, gSz);
            ctx.restore();
          }
          const halo = ctx.createRadialGradient(osx, osy, 2 * scale, osx, osy, oSz * 0.7);
          halo.addColorStop(0, 'rgba(254, 240, 138, 0.52)');
          halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(osx, osy, oSz * 0.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.save();
        ctx.translate(osx, osy);
        ctx.rotate(o.angle + Math.PI * 0.5);
        ctx.drawImage(img, -oSz * 0.5, -oSz * 0.5, oSz, oSz);
        ctx.restore();
      }
    }
  }

  // Layer 4: Projectiles with Silky Luminous Motion Ribbons (Zero Black Smudge!)
  const projLift = 12 * scale;
  for (let i = 0; i < projs.length; i++) {
    const p = projs[i];
    const pSz = p.size * scale;
    if (p.trail.length > 2) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = p.color;
      for (let t = 1; t < p.trail.length; t++) {
        const frac = t / p.trail.length;
        ctx.globalAlpha = frac * 0.68;
        ctx.lineWidth = Math.max(2.5, pSz * 0.2 * frac);
        ctx.beginPath();
        ctx.moveTo(toScreenX(p.trail[t - 1].x, p.trail[t - 1].y), toScreenY(p.trail[t - 1].x, p.trail[t - 1].y) - projLift);
        ctx.lineTo(toScreenX(p.trail[t].x, p.trail[t].y), toScreenY(p.trail[t].x, p.trail[t].y) - projLift);
        ctx.stroke();
      }
      // Bright luminous white core streak for arrows & bolts
      if (
        p.spriteKey === 'proj_arrow' ||
        p.spriteKey === 'proj_fire_arrow' ||
        p.spriteKey === 'proj_ice_arrow' ||
        p.spriteKey === 'proj_magic_arrow' ||
        p.spriteKey === 'proj_lightning_bolt'
      ) {
        ctx.strokeStyle = '#ffffff';
        for (let t = Math.max(1, p.trail.length - 3); t < p.trail.length; t++) {
          const frac = t / p.trail.length;
          ctx.globalAlpha = frac * 0.55;
          ctx.lineWidth = Math.max(1.2, pSz * 0.06 * frac);
          ctx.beginPath();
          ctx.moveTo(toScreenX(p.trail[t - 1].x, p.trail[t - 1].y), toScreenY(p.trail[t - 1].x, p.trail[t - 1].y) - projLift);
          ctx.lineTo(toScreenX(p.trail[t].x, p.trail[t].y), toScreenY(p.trail[t].x, p.trail[t].y) - projLift);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    const tornadoNbImg = p.spriteKey === 'proj_tornado' ? getDiaSkillVfxImage('vfx_dru_tornado') : null;
    const img = tornadoNbImg || getDiaCombatSpriteImage(p.spriteKey);
    const prx = toScreenX(p.x, p.y);
    const pry = toScreenY(p.x, p.y) - (tornadoNbImg ? 4 * scale : projLift);
    const screenRot =
      tornadoNbImg
        ? Math.sin(nowMs * 0.014 + p.x * 0.03) * 0.09
        : p.spinSpeed !== 0 || p.spriteKey === 'proj_tornado'
          ? p.rot
          : toScreenAngle(Math.cos(p.rot), Math.sin(p.rot));
    ctx.save();
    if (tornadoNbImg) {
      // Ground storm dust shadow beneath the upright Tornado funnel
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(prx, toScreenY(p.x, p.y) + 2 * scale, pSz * 0.28, pSz * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.translate(prx, pry);
    ctx.rotate(screenRot);
    if (tornadoNbImg) {
      const pulseX = 1 + 0.08 * Math.sin(nowMs * 0.02 + p.y * 0.04);
      ctx.scale(pulseX, 1);
      if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.96;
      ctx.drawImage(tornadoNbImg, -pSz * 0.5, -pSz * 0.78, pSz, pSz);
    } else {
      if (p.additive && engine.perfTier !== 'low') {
        ctx.globalCompositeOperation = 'lighter';
      }
      if (p.spriteKey === 'proj_ice_bolt') {
        // Enhanced D2R Ice Blast / Glacial Spike crystalline shard + frost glow
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const frostR = Math.max(12, pSz * 0.42);
        const frostGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, frostR);
        frostGrad.addColorStop(0, 'rgba(240, 249, 255, 0.92)');
        frostGrad.addColorStop(0.45, 'rgba(56, 189, 248, 0.65)');
        frostGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
        ctx.fillStyle = frostGrad;
        ctx.beginPath();
        ctx.arc(0, 0, frostR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.moveTo(frostR * 0.88, 0);
        ctx.lineTo(-frostR * 0.28, -frostR * 0.34);
        ctx.lineTo(-frostR * 0.72, 0);
        ctx.lineTo(-frostR * 0.28, frostR * 0.34);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      if (img) {
        ctx.drawImage(img, -pSz * 0.5, -pSz * 0.5, pSz, pSz);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.hitRadius * 0.45 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Layer 5: Jagged Lightning Chains, 360° Novas, Chevrons, Whirlwind & Corpse Explosion Gore
  for (let i = 0; i < arcs.length; i++) {
    const fx = arcs[i];
    const progress = 1 - Math.max(0, fx.life / fx.maxLife);
    const alpha = Math.max(0, 1 - progress);
    const fsx = toScreenX(fx.x, fx.y);
    const fsy = toScreenY(fx.x, fx.y);
    ctx.save();
    ctx.globalAlpha = alpha;

    if (fx.kind === 'lightning_chain' && fx.points && fx.points.length > 1) {
      const lift = 14 * scale;
      const orbImg = getDiaZeldaVfxImage('vfx_lightning_orb');
      ctx.strokeStyle = fx.secondaryColor;
      ctx.lineWidth = 4.2 * scale;
      for (let k = 1; k < fx.points.length; k++) {
        drawJaggedBolt(
          ctx,
          toScreenX(fx.points[k - 1].x, fx.points[k - 1].y),
          toScreenY(fx.points[k - 1].x, fx.points[k - 1].y) - lift,
          toScreenX(fx.points[k].x, fx.points[k].y),
          toScreenY(fx.points[k].x, fx.points[k].y) - lift,
          fx.seed + k,
        );
      }
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 1.8 * scale;
      for (let k = 1; k < fx.points.length; k++) {
        drawJaggedBolt(
          ctx,
          toScreenX(fx.points[k - 1].x, fx.points[k - 1].y),
          toScreenY(fx.points[k - 1].x, fx.points[k - 1].y) - lift,
          toScreenX(fx.points[k].x, fx.points[k].y),
          toScreenY(fx.points[k].x, fx.points[k].y) - lift,
          fx.seed + k,
        );
        if (orbImg) {
          const ox = toScreenX(fx.points[k].x, fx.points[k].y);
          const oy = toScreenY(fx.points[k].x, fx.points[k].y) - lift;
          const osz = 44 * scale * (1 - progress * 0.25);
          ctx.save();
          if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
          ctx.drawImage(orbImg, ox - osz * 0.5, oy - osz * 0.5, osz, osz);
          ctx.restore();
        }
      }
    } else if (fx.kind === 'sky_bolt') {
      const nbBoltImg = fx.vfxKey ? getDiaSkillVfxImage(fx.vfxKey) : null;
      const orbImg = nbBoltImg ? null : getDiaZeldaVfxImage('vfx_lightning_orb');
      if (nbBoltImg) {
        ctx.save();
        ctx.translate(fsx, fsy);
        ctx.scale(1, 0.56);
        ctx.rotate(progress * 0.9);
        if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.96;
        const bsz = fx.radius * (1.8 + progress * 1.1) * scale;
        ctx.drawImage(nbBoltImg, -bsz * 0.5, -bsz * 0.5, bsz, bsz);
        ctx.restore();
      }
      ctx.strokeStyle = fx.secondaryColor;
      ctx.lineWidth = 6 * scale;
      drawJaggedBolt(ctx, fsx - 18 * scale, fsy - 240 * scale, fsx, fsy, fx.seed);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5 * scale;
      drawJaggedBolt(ctx, fsx - 18 * scale, fsy - 240 * scale, fsx, fsy, fx.seed);
      if (orbImg) {
        ctx.save();
        if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
        const osz = 68 * scale * (0.65 + progress * 0.45);
        ctx.drawImage(orbImg, fsx - osz * 0.5, fsy - osz * 0.5, osz, osz);
        ctx.restore();
      }
    } else if (fx.kind === 'warcry_wave') {
      // Authentic D2 Barbarian Warcry: Nano Banana shockwave sprite + sonic streaks + central surge pillar (no circular border)
      const easeW = 1 - Math.pow(1 - progress, 2);
      const rMain = fx.radius * (0.24 + easeW * 0.78);
      const nbImg = getDiaSkillVfxImage(fx.vfxKey || 'vfx_bar_warcry');
      if (nbImg) {
        ctx.save();
        ctx.translate(fsx, fsy);
        ctx.scale(1, 0.56);
        ctx.rotate(progress * 0.55);
        if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.96;
        const sz = rMain * 2.25 * scale;
        ctx.drawImage(nbImg, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      } else {
        const rFallback = rMain * scale;
        ctx.save();
        ctx.translate(fsx, fsy);
        ctx.scale(1, 0.56);
        if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(0, 0, rFallback * 0.25, 0, 0, rFallback);
        g.addColorStop(0, 'rgba(255, 255, 255, 0)');
        g.addColorStop(0.65, fx.color);
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.globalAlpha = alpha * 0.45;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rFallback, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.save();
      if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
      // 12 sonic pressure spikes radiating outward
      ctx.globalAlpha = alpha * 0.58;
      ctx.strokeStyle = fx.secondaryColor;
      ctx.lineWidth = 1.8 * scale;
      const rOuter = fx.radius * (0.2 + progress * 0.85);
      const rInner = rOuter * 0.68;
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2 + progress * 0.4;
        ctx.beginPath();
        ctx.moveTo(fsx + Math.cos(a) * groundRx(rInner), fsy + Math.sin(a) * groundRy(rInner));
        ctx.lineTo(fsx + Math.cos(a) * groundRx(rOuter), fsy + Math.sin(a) * groundRy(rOuter));
        ctx.stroke();
      }
      // Central vertical warcry pillar
      if (progress < 0.65) {
        const beamH = (44 + progress * 65) * scale;
        const grad = ctx.createLinearGradient(fsx, fsy - beamH, fsx, fsy + 6 * scale);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.55, fx.color);
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha = (1 - progress / 0.65) * 0.5;
        ctx.fillStyle = grad;
        ctx.fillRect(fsx - 14 * scale, fsy - beamH, 28 * scale, beamH + 6 * scale);
      }
      ctx.restore();
    } else if (fx.kind === 'heal_pulse') {
      // Authentic D2 Prayer / Cleansing / Meditation healing radiance + Nano Banana mandala (no circular border)
      const ease = 1 - Math.pow(1 - progress, 2);
      const r = fx.radius * (0.25 + ease * 0.78);
      const healImg = getDiaSkillVfxImage(fx.vfxKey || 'vfx_pal_heal_aura');
      if (healImg) {
        ctx.save();
        ctx.translate(fsx, fsy);
        ctx.scale(1, 0.56);
        ctx.rotate(progress * 0.7);
        if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.96;
        const sz = r * 2.2 * scale;
        ctx.drawImage(healImg, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      } else {
        const rFallback = r * scale;
        ctx.save();
        ctx.translate(fsx, fsy);
        ctx.scale(1, 0.56);
        if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(0, 0, rFallback * 0.1, 0, 0, rFallback);
        g.addColorStop(0, fx.color);
        g.addColorStop(0.65, fx.secondaryColor);
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.globalAlpha = alpha * 0.4;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rFallback, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.save();
      if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
      const beamH = 68 * scale;
      const grad = ctx.createLinearGradient(fsx, fsy - beamH, fsx, fsy);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.6, fx.color);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = alpha * 0.34;
      ctx.fillStyle = grad;
      ctx.fillRect(fsx - 16 * scale, fsy - beamH, 32 * scale, beamH);
      ctx.restore();
    } else if (fx.kind === 'curse_burst') {
      // Authentic D2 Necromancer Curse / Warlock Sigil: Nano Banana occult sigil (no circular border)
      const ease = 1 - Math.pow(1 - progress, 2);
      const r = fx.radius * (0.28 + ease * 0.72);
      const sigImg = getDiaSkillVfxImage(fx.vfxKey || 'vfx_nec_curse_sigil');
      if (sigImg) {
        ctx.save();
        ctx.translate(fsx, fsy);
        ctx.scale(1, 0.56);
        ctx.rotate(-progress * 0.65);
        if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.96;
        const sz = r * 2.2 * scale;
        ctx.drawImage(sigImg, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      } else {
        const rFallback = r * scale;
        ctx.save();
        ctx.translate(fsx, fsy);
        ctx.scale(1, 0.56);
        if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(0, 0, rFallback * 0.1, 0, 0, rFallback);
        g.addColorStop(0, fx.color);
        g.addColorStop(0.6, fx.secondaryColor);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.globalAlpha = alpha * 0.42;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rFallback, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (fx.kind === 'holy_wave') {
      // Authentic D2 Paladin Aura Pulse: bespoke Nano Banana aura burst + subtle golden rays (no circular border)
      const ease = 1 - Math.pow(1 - progress, 2);
      const r = fx.radius * (0.22 + ease * 0.78);
      const rx = groundRx(r);
      const ry = groundRy(r);
      const hImg = getDiaSkillVfxImage(fx.vfxKey || 'vfx_pal_sanctuary');
      if (hImg) {
        ctx.save();
        ctx.translate(fsx, fsy);
        ctx.scale(1, 0.56);
        ctx.rotate(progress * 0.5);
        if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.96;
        const sz = r * 2.2 * scale;
        ctx.drawImage(hImg, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      } else {
        const rFallback = r * scale;
        ctx.save();
        ctx.translate(fsx, fsy);
        ctx.scale(1, 0.56);
        if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(0, 0, rFallback * 0.15, 0, 0, rFallback);
        g.addColorStop(0, fx.color);
        g.addColorStop(0.65, fx.secondaryColor);
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.globalAlpha = alpha * 0.42;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rFallback, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.save();
      if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha * 0.42;
      ctx.strokeStyle = fx.secondaryColor;
      ctx.lineWidth = 1.6 * scale;
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2 + progress * 0.3;
        ctx.beginPath();
        ctx.moveTo(fsx + Math.cos(a) * rx * 0.45, fsy + Math.sin(a) * ry * 0.45);
        ctx.lineTo(fsx + Math.cos(a) * rx * 0.95, fsy + Math.sin(a) * ry * 0.95);
        ctx.stroke();
      }
      ctx.restore();
    } else if (fx.kind === 'shadow_veil') {
      // Authentic D2 Assassin Cloak of Shadows / Mind Blast: Nano Banana shadow/psychic mandala (no circular border)
      const ease = 1 - Math.pow(1 - progress, 2);
      const r = fx.radius * (0.25 + ease * 0.75);
      const sImg = getDiaSkillVfxImage(fx.vfxKey || 'vfx_asn_shadow_veil');
      if (sImg) {
        ctx.save();
        ctx.translate(fsx, fsy);
        ctx.scale(1, 0.56);
        ctx.rotate(progress * 0.85);
        if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.96;
        const sz = r * 2.25 * scale;
        ctx.drawImage(sImg, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      } else {
        const rFallback = r * scale;
        ctx.save();
        ctx.translate(fsx, fsy);
        ctx.scale(1, 0.56);
        const g = ctx.createRadialGradient(0, 0, rFallback * 0.1, 0, 0, rFallback);
        g.addColorStop(0, fx.secondaryColor);
        g.addColorStop(0.6, fx.color);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.globalAlpha = alpha * 0.48;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rFallback, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (fx.kind === 'lightning_nova') {
      const r = fx.radius * (0.22 + progress * 0.82);
      const rx = groundRx(r);
      const ry = groundRy(r);
      const orbImg = getDiaSkillVfxImage(fx.vfxKey || 'vfx_sor_lightning_nova');
      if (orbImg) {
        ctx.save();
        ctx.translate(fsx, fsy);
        ctx.scale(1, 0.56);
        ctx.rotate(progress * 0.7);
        if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.96;
        const sz = r * 2.2 * scale;
        ctx.drawImage(orbImg, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }
      ctx.save();
      if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = fx.secondaryColor;
      ctx.lineWidth = 2.2 * scale;
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        drawJaggedBolt(
          ctx,
          fsx + Math.cos(a) * rx * 0.45,
          fsy + Math.sin(a) * ry * 0.45,
          fsx + Math.cos(a) * rx,
          fsy + Math.sin(a) * ry,
          fx.seed + k,
        );
      }
      ctx.restore();
    } else if (fx.kind === 'frost_nova') {
      const r = fx.radius * (0.22 + progress * 0.82);
      const rx = groundRx(r);
      const ry = groundRy(r);
      const frostImg = getDiaSkillVfxImage(fx.vfxKey || 'vfx_sor_frost_nova');
      if (frostImg) {
        ctx.save();
        ctx.translate(fsx, fsy);
        ctx.scale(1, 0.56);
        ctx.rotate(-progress * 0.5);
        if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.96;
        const sz = r * 2.2 * scale;
        ctx.drawImage(frostImg, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }
      ctx.save();
      if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha * 0.48;
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 2.0 * scale;
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(fsx + Math.cos(a) * rx * 0.55, fsy + Math.sin(a) * ry * 0.55);
        ctx.lineTo(fsx + Math.cos(a) * rx * 0.94, fsy + Math.sin(a) * ry * 0.94);
        ctx.stroke();
      }
      ctx.restore();
    } else if (fx.kind === 'chevron_wave') {
      const dist = fx.radius * (0.25 + progress * 0.85);
      const wcx = fx.x + Math.cos(fx.angle) * dist;
      const wcy = fx.y + Math.sin(fx.angle) * dist;
      const swImg = getDiaSkillVfxImage(fx.vfxKey || 'vfx_dru_shockwave');
      if (swImg) {
        ctx.save();
        ctx.translate(toScreenX(wcx, wcy), toScreenY(wcx, wcy));
        ctx.rotate(toScreenAngle(Math.cos(fx.angle), Math.sin(fx.angle)));
        if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.95;
        const sz = (128 + progress * 64) * scale;
        ctx.drawImage(swImg, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }
      const perp = fx.angle + Math.PI * 0.5;
      const wing = 58 + progress * 34;
      const w1x = wcx + Math.cos(perp) * wing - Math.cos(fx.angle) * 28;
      const w1y = wcy + Math.sin(perp) * wing - Math.sin(fx.angle) * 28;
      const w2x = wcx - Math.cos(perp) * wing - Math.cos(fx.angle) * 28;
      const w2y = wcy - Math.sin(perp) * wing - Math.sin(fx.angle) * 28;
      ctx.strokeStyle = fx.secondaryColor;
      ctx.lineWidth = 7 * scale;
      ctx.beginPath();
      ctx.moveTo(toScreenX(w1x, w1y), toScreenY(w1x, w1y));
      ctx.lineTo(toScreenX(wcx, wcy), toScreenY(wcx, wcy));
      ctx.lineTo(toScreenX(w2x, w2y), toScreenY(w2x, w2y));
      ctx.stroke();
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 3 * scale;
      ctx.stroke();
    } else if (fx.kind === 'whirlwind_spin') {
      const wwNbImg = fx.vfxKey ? getDiaSkillVfxImage(fx.vfxKey) : null;
      const wwImg = wwNbImg || getDiaZeldaVfxImage('vfx_whirlwind_arc');
      ctx.translate(fsx, fsy);
      if (wwImg) {
        ctx.save();
        ctx.scale(1, 0.56);
        ctx.rotate(progress * 10);
        if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
        const sz = fx.radius * (wwNbImg ? 1.78 : 1.48) * scale;
        ctx.drawImage(wwImg, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }
      for (let k = 0; k < 3; k++) {
        ctx.strokeStyle = k === 0 ? fx.color : fx.secondaryColor;
        ctx.lineWidth = (3 - k * 0.6) * scale;
        ctx.beginPath();
        ctx.ellipse(
          0,
          0,
          groundRx(fx.radius * (0.55 + k * 0.18)),
          groundRy(fx.radius * (0.55 + k * 0.18)),
          progress * 9 + k,
          0,
          Math.PI * 1.45,
        );
        ctx.stroke();
      }
    } else if (fx.kind === 'slash_flurry') {
      const sAng = toScreenAngle(Math.cos(fx.angle), Math.sin(fx.angle));
      const wwImg = getDiaZeldaVfxImage('vfx_whirlwind_arc');
      if (wwImg) {
        ctx.save();
        ctx.translate(fsx, fsy - 12 * scale);
        ctx.rotate(sAng);
        if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
        const sz = fx.radius * 1.25 * scale;
        ctx.drawImage(wwImg, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 3.2 * scale;
      ctx.beginPath();
      ctx.arc(fsx, fsy - 12 * scale, fx.radius * 0.68 * scale, sAng - 0.85, sAng + 0.85);
      ctx.stroke();
    } else if (fx.kind === 'corpse_gore') {
      const r = fx.radius * (0.28 + progress * 0.72);
      const fireImg = getDiaSkillVfxImage(fx.vfxKey || 'vfx_nec_corpse_blast');
      const rBlood = r * 0.85 * scale;
      ctx.save();
      ctx.translate(fsx, fsy);
      ctx.scale(1, 0.6);
      const bGrad = ctx.createRadialGradient(0, 0, rBlood * 0.1, 0, 0, rBlood);
      bGrad.addColorStop(0, 'rgba(185, 28, 28, 0.42)');
      bGrad.addColorStop(0.65, 'rgba(127, 29, 29, 0.18)');
      bGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.arc(0, 0, rBlood, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (fireImg) {
        ctx.save();
        ctx.translate(fsx, fsy);
        ctx.scale(1, 0.62);
        if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.96;
        const sz = r * 2.15 * scale;
        ctx.drawImage(fireImg, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }
    } else {
      const easeOut = 1 - Math.pow(1 - progress, 2);
      const r = fx.radius * (0.25 + easeOut * 0.75);
      let drewRadialSprite = false;
      if (fx.vfxKey) {
        const customImg = getDiaSkillVfxImage(fx.vfxKey);
        if (customImg) {
          ctx.save();
          ctx.translate(fsx, fsy);
          ctx.scale(1, 0.56);
          ctx.rotate(progress * 0.6);
          if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = alpha * 0.96;
          const sz = r * 2.2 * scale;
          ctx.drawImage(customImg, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
          drewRadialSprite = true;
        }
      }
      if (!drewRadialSprite) {
        const cLower = (fx.color + ' ' + fx.secondaryColor).toLowerCase();
        const vfxKey: DiaZeldaVfxKey =
          cLower.includes('22c55e') || cLower.includes('4ade80') || cLower.includes('84cc16')
            ? 'vfx_poison_nova'
            : cLower.includes('ea580c') || cLower.includes('dc2626') || cLower.includes('f97316')
              ? fx.radius >= 95
                ? 'vfx_meteor_ring'
                : 'vfx_fire_burst'
              : cLower.includes('fde047') || cLower.includes('facc15') || cLower.includes('fbbf24')
                ? 'vfx_holy_wave'
                : cLower.includes('f472b6') || cLower.includes('fb7185')
                  ? 'vfx_heal_aura'
                  : 'vfx_arcane_rune';
        const vImg = getDiaZeldaVfxImage(vfxKey);
        if (vImg) {
          ctx.save();
          ctx.translate(fsx, fsy);
          ctx.scale(1, 0.55);
          if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = alpha * 0.92;
          const sz = r * 1.85 * scale;
          ctx.drawImage(vImg, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
          drewRadialSprite = true;
        }
      }
      if (!drewRadialSprite) {
        const rFallback = r * scale;
        ctx.save();
        ctx.translate(fsx, fsy);
        ctx.scale(1, 0.56);
        if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(0, 0, rFallback * 0.25, 0, 0, rFallback);
        g.addColorStop(0, 'rgba(255, 255, 255, 0)');
        g.addColorStop(0.65, fx.color);
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.globalAlpha = alpha * 0.45;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rFallback, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // Layer 6: Zelda Impact Starbursts & Elemental Juice Particles
  const flashes: DiaImpactFlash[] | undefined = engine.__diaImpactFlashes;
  if (flashes && flashes.length > 0) {
    for (let i = 0; i < flashes.length; i++) {
      const fl = flashes[i];
      const vImg = getDiaZeldaVfxImage(fl.vfxKey);
      if (!vImg) continue;
      const frac = 1 - Math.max(0, fl.life / fl.maxLife);
      const sx = toScreenX(fl.x, fl.y);
      const sy = toScreenY(fl.x, fl.y) - 18 * scale;
      const sz = fl.size * (0.6 + frac * 0.65) * scale;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(fl.rot);
      if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.max(0, (1 - frac) * 0.9);
      ctx.drawImage(vImg, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
    }
  }

  const juice: DiaJuiceParticle[] | undefined = engine.__diaJuiceParticles;
  if (juice && juice.length > 0) {
    ctx.save();
    if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < juice.length; i++) {
      const pt = juice[i];
      const sx = toScreenX(pt.x, pt.y);
      const sy = toScreenY(pt.x, pt.y) - pt.z * scale;
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = pt.color;
      const r = pt.size * (0.65 + 0.55 * alpha) * scale;
      const shape = pt.shape || 'dot';
      if (shape === 'cross') {
        ctx.lineWidth = Math.max(1.8, r * 0.48);
        ctx.beginPath();
        ctx.moveTo(sx - r * 1.15, sy);
        ctx.lineTo(sx + r * 1.15, sy);
        ctx.moveTo(sx, sy - r * 1.15);
        ctx.lineTo(sx, sy + r * 1.15);
        ctx.stroke();
      } else if (shape === 'shard') {
        ctx.beginPath();
        ctx.moveTo(sx, sy - r * 1.35);
        ctx.lineTo(sx + r * 0.85, sy);
        ctx.lineTo(sx, sy + r * 1.35);
        ctx.lineTo(sx - r * 0.85, sy);
        ctx.closePath();
        ctx.fill();
      } else if (shape === 'spark') {
        const len = Math.max(6, r * 2.2);
        const angPt = Math.atan2(pt.vy, pt.vx);
        ctx.lineWidth = Math.max(1.5, r * 0.42);
        ctx.beginPath();
        ctx.moveTo(sx - Math.cos(angPt) * len * 0.5, sy - Math.sin(angPt) * len * 0.35);
        ctx.lineTo(sx + Math.cos(angPt) * len * 0.5, sy + Math.sin(angPt) * len * 0.35);
        ctx.stroke();
      } else if (shape === 'ring') {
        const rPuff = r * 1.4;
        const gPuff = ctx.createRadialGradient(sx, sy, 0, sx, sy, rPuff);
        gPuff.addColorStop(0, pt.color);
        gPuff.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = gPuff;
        ctx.beginPath();
        ctx.arc(sx, sy, rPuff, 0, Math.PI * 2);
        ctx.fill();
      } else if (shape === 'star') {
        ctx.lineWidth = Math.max(1.6, r * 0.42);
        ctx.beginPath();
        ctx.moveTo(sx - r * 1.25, sy);
        ctx.lineTo(sx + r * 1.25, sy);
        ctx.moveTo(sx, sy - r * 1.25);
        ctx.lineTo(sx, sy + r * 1.25);
        ctx.moveTo(sx - r * 0.8, sy - r * 0.8);
        ctx.lineTo(sx + r * 0.8, sy + r * 0.8);
        ctx.moveTo(sx - r * 0.8, sy + r * 0.8);
        ctx.lineTo(sx + r * 0.8, sy - r * 0.8);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  ctx.restore();
}

/* ============================================================================
 * 9. Field 2:1 Quarter-View Presence Helper (For quarterViewPatch.ts!)
 *    Draws active Paladin Aura, Bone/Frozen Armor, Energy Shield & Companions
 *    directly around the hero on the Episode 4 Open-World Field!
 * ========================================================================== */

export function renderDiaArenaPlayerUnderfootAura(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  nowMs: number,
): boolean {
  const { profile } = getDiaRpgState();
  let drewAny = false;
  const activeAura = getActivePaladinAura(profile);
  if (activeAura) {
    drawDiabloAuraUnderfoot(ctx, x, y, rx, activeAura, nowMs);
    drewAny = true;
  }

  // Subtle defensive armor & Energy Shield rings rendered BEHIND Kadan so the hero stays crisp
  const arenaArmorSpec: Array<[string, DiaSkillVfxKey, boolean, number, number]> = [
    ['dru_cyclone_armor', 'vfx_dru_cyclone_armor', true, 1.54, 0.48],
    ['sor_chilling_armor', 'vfx_sor_ice_armor', true, 1.54, 0.46],
    ['sor_shiver_armor', 'vfx_sor_ice_armor', true, 1.50, 0.45],
    ['sor_frozen_armor', 'vfx_sor_ice_armor', true, 1.46, 0.44],
    ['nec_bone_armor', 'vfx_nec_bone_armor', false, 1.52, 0.54],
  ];
  for (const [skId, vKey, isAdd, sizeMult, alphaVal] of arenaArmorSpec) {
    if ((profile.skills[skId] || 0) > 0) {
      const aImg = getDiaSkillVfxImage(vKey);
      if (aImg) {
        ctx.save();
        ctx.translate(x, y - rx * 0.14);
        const swayX = 1 + 0.03 * Math.sin(nowMs * 0.005);
        const swayY = 1 + 0.02 * Math.cos(nowMs * 0.004);
        ctx.scale(swayX, swayY);
        if (isAdd) ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alphaVal;
        const sz = rx * sizeMult;
        ctx.drawImage(aImg, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
        drewAny = true;
      }
      break;
    }
  }

  if ((profile.skills['sor_energy_shield'] || 0) > 0) {
    const esImg = getDiaSkillVfxImage('vfx_sor_energy_shield');
    if (esImg) {
      ctx.save();
      ctx.translate(x, y - rx * 0.14);
      const pulse = 1 + 0.03 * Math.sin(nowMs * 0.005);
      ctx.scale(pulse, pulse);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.44;
      const esSz = rx * 1.52;
      ctx.drawImage(esImg, -esSz * 0.5, -esSz * 0.5, esSz, esSz);
      ctx.restore();
      drewAny = true;
    }
  }
  return drewAny;
}

export function renderDiaFieldHeroPresence(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  zoom: number,
  nowMs: number,
): void {
  const { profile, derived } = getDiaRpgState();
  if (!profile.classId) return;

  // 1. Paladin active underfoot aura on the 2:1 isometric field
  const activeAura = getActivePaladinAura(profile);
  if (activeAura) {
    drawDiabloAuraUnderfoot(ctx, sx, sy + 2 * zoom, 26 * zoom, activeAura, nowMs);
  }

  // 2. Sorceress Energy Shield arcane mana barrier (subtle, behind Kadan) + overhead orb
  if ((profile.skills['sor_energy_shield'] || 0) > 0) {
    const esWorldImg = getDiaSkillVfxImage('vfx_sor_energy_shield');
    if (esWorldImg) {
      ctx.save();
      ctx.translate(sx, sy - 2 * zoom);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.42;
      const esz = 40 * zoom;
      ctx.drawImage(esWorldImg, -esz * 0.5, -esz * 0.5, esz, esz);
      ctx.restore();
    }
    const ey = sy - 36 * zoom + Math.sin(nowMs * 0.005) * 2 * zoom;
    ctx.save();
    ctx.fillStyle = '#fde047';
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.arc(sx, ey, 3.5 * zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 3. Subtle Armor Barriers (Nano Banana 2:1 rings behind Kadan) & Orbiting Blade Shield / Hurricane / Levitation Sword
  const worldArmorSpec: Array<[string, DiaSkillVfxKey, boolean]> = [
    ['dru_cyclone_armor', 'vfx_dru_cyclone_armor', true],
    ['sor_chilling_armor', 'vfx_sor_ice_armor', true],
    ['sor_shiver_armor', 'vfx_sor_ice_armor', true],
    ['sor_frozen_armor', 'vfx_sor_ice_armor', true],
    ['nec_bone_armor', 'vfx_nec_bone_armor', false],
  ];
  let drewWorldArmor = false;
  for (const [skId, vKey, isAdd] of worldArmorSpec) {
    if ((profile.skills[skId] || 0) > 0) {
      const aImg = getDiaSkillVfxImage(vKey);
      if (aImg) {
        ctx.save();
        ctx.translate(sx, sy - 2 * zoom);
        const sway = 1 + 0.03 * Math.sin(nowMs * 0.005);
        ctx.scale(sway, 1);
        if (isAdd) ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = isAdd ? 0.44 : 0.50;
        const sz = 42 * zoom;
        ctx.drawImage(aImg, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
        drewWorldArmor = true;
      }
      break;
    }
  }
  if (!drewWorldArmor) {
    const orbitSpec: Array<[string, DiaCombatSpriteKey]> = [
      ['asn_blade_shield', 'proj_shuriken'],
      ['dru_hurricane', 'proj_ice_bolt'],
      ['war_levitation_mastery', 'proj_eldritch_blade'],
    ];
    for (const [skId, spKey] of orbitSpec) {
      if ((profile.skills[skId] || 0) > 0) {
        const img = getDiaCombatSpriteImage(spKey);
        if (img) {
          const cnt = skId === 'war_levitation_mastery' ? 1 : 3;
          for (let i = 0; i < cnt; i++) {
            const a = nowMs * 0.003 + (i * Math.PI * 2) / cnt;
            const ox = sx + Math.cos(a) * 22 * zoom;
            const oy = sy - 10 * zoom + Math.sin(a) * 11 * zoom;
            const sz = 16 * zoom;
            ctx.drawImage(img, ox - sz * 0.5, oy - sz * 0.5, sz, sz);
          }
        }
        break;
      }
    }
  }

  // 4. Following Diablo II Summons beside the hero on the Field (4-Frame Animated, using effective rank!)
  const activeSummons: Array<{ key: DiaCombatSpriteKey; count: number; size: number }> = [];
  const allSkillsBonus = derived.allSkills || 0;
  for (const [skId, rawRank] of Object.entries(profile.skills)) {
    if (!rawRank || rawRank <= 0) continue;
    const cfg = SUMMON_SKILL_CONFIG[skId];
    if (!cfg || cfg.role === 'turret') continue;
    const effectiveRank = rawRank + allSkillsBonus;
    activeSummons.push({
      key: cfg.spriteKey,
      count: Math.min(8, cfg.maxCount(effectiveRank)),
      size: Math.min(38, cfg.size * 0.58),
    });
  }
  const fieldWalkCycle = [1, 0, 2, 0] as const;
  let slot = 0;
  for (const entry of activeSummons.slice(0, 3)) {
    const sheet = getDiaSummonSheetImage(entry.key);
    const img = sheet ? null : getDiaCombatSpriteImage(entry.key);
    if (!sheet && !img) continue;
    for (let c = 0; c < entry.count && slot < 8; c++, slot++) {
      const a = (slot / 8) * Math.PI * 2 + 0.6;
      const fx = sx + Math.cos(a) * 34 * zoom;
      const fy = sy + Math.sin(a) * 18 * zoom;
      const bob = Math.abs(Math.sin(nowMs * 0.008 + slot)) * -1.6 * zoom;
      const sz = entry.size * zoom;
      const fIdx = fieldWalkCycle[Math.floor(nowMs * 0.007 + slot) % 4];
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.36)';
      ctx.beginPath();
      ctx.ellipse(fx, fy + sz * 0.36, sz * 0.32, sz * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      if (sheet) {
        const fw = Math.floor(sheet.naturalWidth / DIA_SUMMON_SHEET_FRAME_COUNT);
        const fh = sheet.naturalHeight;
        ctx.drawImage(sheet, fIdx * fw, 0, fw, fh, fx - sz * 0.5, fy - sz * 0.66 + bob, sz, sz);
      } else if (img) {
        ctx.drawImage(img, fx - sz * 0.5, fy - sz * 0.62 + bob, sz, sz);
      }
      ctx.restore();
    }
  }
}

/* ============================================================================
 * 10. Tower Level-Up Modal Carved Stone Tile Enhancer (Uses 1:1 240 Skill Tiles)
 * ========================================================================== */

function enhanceTowerLevelUpMarbleIcons(): void {
  if (typeof document === 'undefined') return;
  const modal = document.querySelector('[data-testid="arena-levelup-modal"]');
  if (!modal) return;

  const { profile, derived } = getDiaRpgState();
  const buttons = modal.querySelectorAll<HTMLButtonElement>(
    'button[data-testid^="arena-skill-opt-dia:"]',
  );
  buttons.forEach((btn) => {
    const testId = btn.getAttribute('data-testid') || '';
    const skillId = testId.replace('arena-skill-opt-dia:', '');
    if (!skillId) return;
    if (btn.getAttribute('data-dia-marble-enhanced') === skillId) return;

    const iconBox = btn.firstElementChild as HTMLElement | null;
    if (!iconBox) return;

    const tileUrl = getDiaSkillIconUrl(skillId);
    const curRank = profile.skills[skillId] || 0;
    const nextRank = curRank + 1;

    iconBox.className = 'dia-marble-btn dia-marble-levelup-icon shrink-0';
    iconBox.setAttribute('data-state', curRank > 0 ? 'invested' : 'available');
    iconBox.innerHTML = `
      <img
        src="${tileUrl}"
        alt=""
        decoding="async"
        class="dia-d2-stone-tile-img"
      />
      <span class="dia-rank-plate">${nextRank}</span>
    `;
    btn.setAttribute('data-dia-marble-enhanced', skillId);
  });
}

let marbleObserverInstalled = false;
function installTowerLevelUpMarbleObserver(): void {
  if (marbleObserverInstalled || typeof document === 'undefined') return;
  marbleObserverInstalled = true;
  enhanceTowerLevelUpMarbleIcons();
  const obs = new MutationObserver(() => {
    enhanceTowerLevelUpMarbleIcons();
  });
  obs.observe(document.body, { childList: true, subtree: true });
}

/* ============================================================================
 * 11. Main Arena & Tower Bridge Installer
 * ========================================================================== */


let activeArenaEngine: any = null;

const RANGED_DOMINANT_ICONS = new Set<DiaSkillIconKind>([
  'bow',
  'fire',
  'cold',
  'lightning',
  'poison',
  'bone',
  'trap',
  'curse',
  'chaos',
  'eldritch',
  'nature',
  'summon',
]);

const RANGED_SPECIAL_SKILLS = new Set([
  'pal_holy_bolt',
  'pal_blessed_hammer',
  'pal_fist_of_the_heavens',
  'bar_war_cry',
  'bar_double_throw',
  'ama_lightning_bolt',
  'ama_plague_javelin',
  'ama_lightning_fury',
]);

const MELEE_OVERRIDE_SKILLS = new Set([
  'pal_holy_fire',
  'pal_zeal',
  'pal_sacrifice',
  'pal_smite',
  'pal_charge',
  'bar_double_swing',
  'bar_bash',
  'bar_frenzy',
  'bar_whirlwind',
  'asn_fists_of_fire',
  'asn_tiger_strike',
  'asn_dragon_talon',
  'dru_werewolf',
  'dru_werebear',
  'dru_fury',
  'dru_maul',
]);

function isDiaSkillBarRangedDominant(profile: DiaRpgProfile): boolean {
  if (!profile.classId) return false;
  const barIds = ((profile.skillBar || []) as Array<string | null>).filter(
    (s): s is string => typeof s === 'string' && s.length > 0,
  );
  const checkIds =
    barIds.length > 0
      ? barIds
      : Object.entries(profile.skills)
          .filter(([, rk]) => (rk || 0) > 0)
          .map(([id]) => id);
  if (checkIds.length === 0) {
    return (
      profile.classId === 'sorceress' ||
      profile.classId === 'amazon' ||
      profile.classId === 'necromancer' ||
      profile.classId === 'warlock'
    );
  }
  let rangedCount = 0;
  let checked = 0;
  for (const sid of checkIds) {
    const sk = findSkillInClass(profile.classId, sid);
    if (!sk) continue;
    checked += 1;
    if (MELEE_OVERRIDE_SKILLS.has(sid)) continue;
    if (RANGED_SPECIAL_SKILLS.has(sid) || RANGED_DOMINANT_ICONS.has(sk.icon)) {
      rangedCount += 1;
    }
  }
  return checked > 0 && rangedCount * 2 >= checked;
}

export function getActiveDiaArenaEngine(): any {
  return activeArenaEngine;
}

function spawnDiaDashAfterimages(
  engine: any,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
): void {
  const dx = toX - fromX;
  const dir = Math.abs(dx) > 4 ? (dx < 0 ? -1 : 1) : engine.playerFacingLeft ? -1 : 1;
  if (!engine.__diaDashGhosts) engine.__diaDashGhosts = [];
  const ghostCount = 6;
  for (let g = 0; g < ghostCount; g++) {
    const t = g / ghostCount;
    engine.__diaDashGhosts.push({
      x: fromX + dx * t,
      y: fromY + (toY - fromY) * t,
      facingLeft: engine.playerFacingLeft,
      dir,
      stepFrac: t,
      life: 0.24 + t * 0.2,
      maxLife: 0.44,
    });
  }
  if (engine.__diaDashGhosts.length > 14) {
    engine.__diaDashGhosts.splice(0, engine.__diaDashGhosts.length - 14);
  }
  if (!engine.__diaDashSwooshes) engine.__diaDashSwooshes = [];
  engine.__diaDashSwooshes.push({
    x: (fromX + toX) * 0.5,
    y: (fromY + toY) * 0.5,
    fromX,
    fromY,
    toX,
    toY,
    dir,
    life: 0.38,
    maxLife: 0.38,
  });
  if (engine.__diaDashSwooshes.length > 4) {
    engine.__diaDashSwooshes.splice(0, engine.__diaDashSwooshes.length - 4);
  }
}

function resolveDiaDashDirection(engine: any): { ux: number; uy: number } {
  const jx = Number(engine.joyX) || 0;
  const jy = Number(engine.joyY) || 0;
  if (Math.hypot(jx, jy) > 0.15) {
    const len = Math.hypot(jx, jy) || 1;
    return { ux: jx / len, uy: jy / len };
  }
  const keys: Set<string> | undefined = engine.keysDown;
  let kx = 0;
  let ky = 0;
  if (keys) {
    if (keys.has('ArrowLeft') || keys.has('KeyA')) kx -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) kx += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) ky -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) ky += 1;
  }
  const iso = isDiaQuarterViewEnabled();
  if (kx !== 0 || ky !== 0) {
    const wx = iso ? (kx + ky) * Math.SQRT1_2 : kx;
    const wy = iso ? (ky - kx) * Math.SQRT1_2 : ky;
    const len = Math.hypot(wx, wy) || 1;
    return { ux: wx / len, uy: wy / len };
  }
  const dir = engine.playerFacingLeft ? -1 : 1;
  if (iso) {
    return { ux: dir * Math.SQRT1_2, uy: -dir * Math.SQRT1_2 };
  }
  return { ux: dir, uy: 0 };
}

function performDiaMovementSkillInArena(
  engine: any,
  skillId: string,
  effRank: number,
  now: number,
): void {
  const { profile, derived } = getDiaRpgState();
  const classId: DiaClassId = profile.classId || 'sorceress';
  const sk = findSkillInClass(classId, skillId) || findSkillInClass('sorceress', 'sor_teleport');
  const stats = engine.cachedStats || {
    attackPower: 24,
    critChance: 10,
    critDamage: 160,
    lifesteal: 0,
  };
  const baseAtk = stats.attackPower || 24;
  const synSummary = computeDiaSkillSynergyBonus(profile, skillId);
  const synergyMult = Math.min(3.5, 1 + synSummary.totalPct / 100);
  const reqLevel = sk?.reqLevel || 18;
  const rankMult = 1 + Math.max(0, effRank - 1) * 0.24 + (reqLevel / 30) * 0.65;
  const baseDmg = Math.max(14, Math.round(baseAtk * 1.16 * rankMult * synergyMult));

  const fromX = Number(engine.playerX) || 0;
  const fromY = Number(engine.playerY) || 0;
  const { ux, uy } = resolveDiaDashDirection(engine);
  const clampCoord = (v: number) => Math.max(-480, Math.min(480, v));
  const isKo = engine.lang === 'ko';

  if (skillId === 'sor_teleport') {
    const dist = 190;
    const toX = clampCoord(fromX + ux * dist);
    const toY = clampCoord(fromY + uy * dist);
    engine.playerX = toX;
    engine.playerY = toY;
    spawnDiaDashAfterimages(engine, fromX, fromY, toX, toY);
    pushArcEffect(engine, {
      kind: 'lightning_nova',
      x: fromX,
      y: fromY,
      angle: 0,
      radius: 68,
      life: 0.34,
      maxLife: 0.34,
      color: '#ffffff',
      secondaryColor: '#38bdf8',
      vfxKey: 'vfx_sor_lightning_nova',
    });
    pushArcEffect(engine, {
      kind: 'lightning_nova',
      x: toX,
      y: toY,
      angle: 0,
      radius: 86,
      life: 0.4,
      maxLife: 0.4,
      color: '#ffffff',
      secondaryColor: '#38bdf8',
      vfxKey: 'vfx_sor_lightning_nova',
    });
    engine.spawnParticles?.(toX, toY, '#38bdf8', 14);
    engine.audio?.play?.('teleport');
    pushFloatingTextSafe(engine, toX, toY - 38, isKo ? '순간이동!' : 'Teleport!', '#7dd3fc', 0.85, false);
    return;
  }

  if (skillId === 'war_blade_warp') {
    const dist = 175;
    const toX = clampCoord(fromX + ux * dist);
    const toY = clampCoord(fromY + uy * dist);
    engine.playerX = toX;
    engine.playerY = toY;
    spawnDiaDashAfterimages(engine, fromX, fromY, toX, toY);
    pushArcEffect(engine, {
      kind: 'curse_burst',
      x: fromX,
      y: fromY,
      angle: 0,
      radius: 64,
      life: 0.34,
      maxLife: 0.34,
      color: '#e9d5ff',
      secondaryColor: '#9333ea',
    });
    pushArcEffect(engine, {
      kind: 'ring_nova',
      x: toX,
      y: toY,
      angle: 0,
      radius: 88,
      life: 0.42,
      maxLife: 0.42,
      color: '#e9d5ff',
      secondaryColor: '#a855f7',
    });
    const nearest = findNearestMobFrom(engine, toX, toY, 540);
    const bladeAng = nearest ? Math.atan2(nearest.y - toY, nearest.x - toX) : Math.atan2(uy, ux);
    const count = 3;
    for (let i = 0; i < count; i++) {
      const a = bladeAng + (i - (count - 1) * 0.5) * 0.18;
      pushSpriteProjectile(engine, {
        spriteKey: 'proj_eldritch_blade',
        x: toX,
        y: toY,
        vx: Math.cos(a) * 560,
        vy: Math.sin(a) * 560,
        speed: 560,
        size: 54,
        hitRadius: 26,
        dmg: Math.round(baseDmg * 1.18),
        pierce: 5,
        life: 1.1,
        maxLife: 1.1,
        rot: a,
        spinSpeed: 0,
        homing: false,
        additive: true,
        color: '#e9d5ff',
      });
    }
    engine.spawnParticles?.(toX, toY, '#c084fc', 14);
    engine.audio?.play?.('teleport');
    pushFloatingTextSafe(engine, toX, toY - 38, isKo ? '칼날 이동!' : 'Blade Warp!', '#e9d5ff', 0.9, false);
    return;
  }

  if (skillId === 'asn_dragon_flight') {
    const nearest = findNearestMobFrom(engine, fromX, fromY, 360);
    let toX = clampCoord(fromX + ux * 175);
    let toY = clampCoord(fromY + uy * 175);
    if (nearest) {
      const dx = nearest.x - fromX;
      const dy = nearest.y - fromY;
      const d = Math.hypot(dx, dy) || 1;
      toX = clampCoord(nearest.x - (dx / d) * 26);
      toY = clampCoord(nearest.y - (dy / d) * 26);
      if (Math.abs(dx) > 4) engine.playerFacingLeft = dx < 0;
    }
    engine.playerX = toX;
    engine.playerY = toY;
    engine.__diaMeleeCombatStanceUntil = now + 900;
    spawnDiaDashAfterimages(engine, fromX, fromY, toX, toY);
    for (const m of queryMobsSafe(engine, toX, toY, 98)) {
      damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.9), stats, now, false);
      if (engine.status !== 'running') return;
    }
    pushArcEffect(engine, {
      kind: 'curse_burst',
      x: toX,
      y: toY,
      angle: 0,
      radius: 96,
      life: 0.42,
      maxLife: 0.42,
      color: '#c084fc',
      secondaryColor: '#312e81',
      vfxKey: 'vfx_asn_shadow_veil',
    });
    engine.spawnParticles?.(toX, toY, '#a855f7', 14);
    engine.audio?.play?.('teleport');
    pushFloatingTextSafe(engine, toX, toY - 38, isKo ? '용의 비상!' : 'Dragon Flight!', '#d8b4fe', 0.9, false);
    return;
  }

  if (skillId === 'pal_charge') {
    const nearest = findNearestMobFrom(engine, fromX, fromY, 260);
    let toX = clampCoord(fromX + ux * 170);
    let toY = clampCoord(fromY + uy * 170);
    if (nearest) {
      const dx = nearest.x - fromX;
      const dy = nearest.y - fromY;
      const d = Math.hypot(dx, dy) || 1;
      const step = Math.min(185, Math.max(48, d - 24));
      toX = clampCoord(fromX + (dx / d) * step);
      toY = clampCoord(fromY + (dy / d) * step);
      if (Math.abs(dx) > 4) engine.playerFacingLeft = dx < 0;
    }
    engine.playerX = toX;
    engine.playerY = toY;
    engine.__diaMeleeCombatStanceUntil = now + 950;
    spawnDiaDashAfterimages(engine, fromX, fromY, toX, toY);
    for (const m of queryMobsSafe(engine, toX, toY, 96)) {
      damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.85), stats, now, false);
      if (engine.status !== 'running') return;
      if (!m.isBoss) {
        const ka = Math.atan2(m.y - fromY, m.x - fromX);
        m.x = Math.max(-520, Math.min(520, m.x + Math.cos(ka) * 44));
        m.y = Math.max(-520, Math.min(520, m.y + Math.sin(ka) * 44));
      }
    }
    pushArcEffect(engine, {
      kind: 'holy_wave',
      x: toX,
      y: toY,
      angle: 0,
      radius: 96,
      life: 0.4,
      maxLife: 0.4,
      color: '#fef08a',
      secondaryColor: '#f59e0b',
      vfxKey: 'vfx_pal_sanctuary',
    });
    engine.spawnParticles?.(toX, toY, '#fde047', 14);
    engine.audio?.play?.('slash');
    pushFloatingTextSafe(engine, toX, toY - 38, isKo ? '돌진!' : 'Charge!', '#fde047', 0.9, false);
    return;
  }

  // bar_leap / bar_leap_attack
  const nearest = findNearestMobFrom(engine, fromX, fromY, 240);
  let toX = clampCoord(fromX + ux * 170);
  let toY = clampCoord(fromY + uy * 170);
  if (nearest) {
    const dx = nearest.x - fromX;
    const dy = nearest.y - fromY;
    const d = Math.hypot(dx, dy) || 1;
    const hop = Math.min(185, Math.max(40, d - 28));
    if (d > 10 && hop > 8) {
      toX = clampCoord(fromX + (dx / d) * hop);
      toY = clampCoord(fromY + (dy / d) * hop);
    }
  }
  engine.playerX = toX;
  engine.playerY = toY;
  engine.__diaMeleeCombatStanceUntil = now + 1000;
  spawnDiaDashAfterimages(engine, fromX, fromY, toX, toY);
  for (const m of queryMobsSafe(engine, toX, toY, 128)) {
    if (skillId === 'bar_leap_attack') {
      damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.85), stats, now, false);
      if (engine.status !== 'running') return;
    } else if (!m.isBoss) {
      const mdx = m.x - toX;
      const mdy = m.y - toY;
      const md = Math.hypot(mdx, mdy) || 1;
      m.x = Math.max(-520, Math.min(520, m.x + (mdx / md) * 60));
      m.y = Math.max(-520, Math.min(520, m.y + (mdy / md) * 60));
    }
  }
  pushArcEffect(engine, {
    kind: 'ring_nova',
    x: toX,
    y: toY,
    angle: 0,
    radius: 122,
    life: 0.42,
    maxLife: 0.42,
    color: '#f59e0b',
    secondaryColor: '#fde68a',
  });
  engine.spawnParticles?.(toX, toY, '#f59e0b', 14);
  engine.audio?.play?.('slash');
  pushFloatingTextSafe(
    engine,
    toX,
    toY - 38,
    skillId === 'bar_leap_attack' ? (isKo ? '도약 공격!' : 'Leap Attack!') : isKo ? '도약!' : 'Leap!',
    '#fbbf24',
    0.9,
    false,
  );
  void derived;
}

export function executeDiaDashMovementSkill(engine: any): boolean {
  if (!engine || engine.status !== 'running' || (engine.dashCooldown || 0) > 0) return false;
  const { profile, derived } = getDiaRpgState();
  const move = getActiveDiaMovementSkill(profile, derived);
  if (!move) return false;
  engine.dashCooldown = move.cooldownSec;
  engine.invincibleTimer = Math.max(engine.invincibleTimer || 0, 0.52);
  engine.__diaDashHandledBySkill = true;
  engine.audio?.playCombatFoley?.('dash');
  performDiaMovementSkillInArena(engine, move.skill.id, move.effRank, Date.now());
  engine.emitHud?.();
  return true;
}

export function castDiaSkillBarSlot(slotIndex: 0 | 1 | 2 | 3): boolean {
  const { profile, derived } = getDiaRpgState();
  const classId: DiaClassId | null = profile.classId;
  if (!classId) return false;
  const skillId = profile.skillBar?.[slotIndex] || null;
  if (!skillId) return false;
  const rank = profile.skills[skillId] || 0;
  if (rank <= 0) return false;
  const skill = findSkillInClass(classId, skillId);
  if (!skill) return false;

  if (activeArenaEngine && activeArenaEngine.status === 'running') {
    const now = Date.now();
    const cdMap: Record<number, number> = (activeArenaEngine.__diaManualSlotCd ||= {});
    if ((cdMap[slotIndex] || 0) > now) return false;
    const fired = fireDiaSkillInTower(activeArenaEngine, classId, skill, rank, now, true);
    if (!fired) return false;
    cdMap[slotIndex] = now + 220;
    if (!activeArenaEngine.__diaSkillTimers) activeArenaEngine.__diaSkillTimers = {};
    activeArenaEngine.__diaSkillTimers[skillId] = 1.2;
    const delaySec = getD2SkillCastDelaySec(skill.id);
    const cdMs = delaySec > 0 ? Math.round(delaySec * 1000) : 250;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('snshero:dia-skill-cast', {
          detail: { slotIndex, cooldownMs: Math.max(250, cdMs), skillId: skill.id },
        }),
      );
    }
    return true;
  }

  if (classId === 'druid' && (skillId === 'dru_werewolf' || skillId === 'dru_werebear')) {
    setActiveDiaShapeshiftForm(skillId === 'dru_werewolf' ? 'werewolf' : 'werebear');
    return true;
  }
  return false;
}

if (typeof window !== 'undefined') {
  window.addEventListener('snshero:quest-save-cleared', () => {
    if (activeArenaEngine) {
      activeArenaEngine.__diaSummons = [];
      activeArenaEngine.__diaZones = [];
      activeArenaEngine.__diaArcs = [];
      activeArenaEngine.__diaProjectiles = [];
      activeArenaEngine.__diaOrbitals = [];
      activeArenaEngine.__diaSkillTimers = {};
    }
  });
}

function mapD2DropToArenaLegacyRarity(d2: DiaDropPayload): 'common' | 'rare' | 'legendary' | 'mythic' {
  if (d2.kind === 'rune') {
    const rNum = parseInt((d2.runeId || 'r01').replace('r', ''), 10) || 1;
    return rNum >= 21 ? 'mythic' : rNum >= 11 ? 'legendary' : 'rare';
  }
  const r = d2.item?.rarity;
  if (r === 'runeword' || r === 'unique') return 'mythic';
  if (r === 'set') return 'legendary';
  if (r === 'rare' || r === 'magic') return 'rare';
  return 'common';
}

function mapD2SlotToQuestEquipSlot(d2: DiaDropPayload): 'weapon' | 'offhand' | 'helmet' | 'armor' | 'gloves' | 'boots' | 'ring' | 'amulet' {
  if (d2.kind === 'rune' || d2.item?.itemCategory === 'charm') return 'amulet';
  const s = d2.item?.slot;
  if (s === 'helm') return 'helmet';
  if (s === 'offhand') return 'offhand';
  if (s === 'armor' || s === 'belt') return 'armor';
  if (s === 'gloves') return 'gloves';
  if (s === 'boots') return 'boots';
  if (s === 'ring1' || s === 'ring2') return 'ring';
  if (s === 'amulet') return 'amulet';
  return 'weapon';
}

export function makeFakeArenaEquipFromD2(d2: DiaDropPayload, mlvl: number): any {
  const atk = d2.item?.stats?.atk || d2.item?.stats?.rangedAtk || 0;
  const def = d2.item?.stats?.def || 0;
  const hp = d2.item?.stats?.hp || 0;
  const mf = d2.item?.stats?.mfPct || 0;
  const baseStat =
    atk > 0
      ? { stat: 'attackPower', value: atk }
      : def > 0
        ? { stat: 'armor', value: def }
        : hp > 0
          ? { stat: 'maxHp', value: hp }
          : { stat: 'magicFind', value: Math.max(5, mf || 10) };

  return {
    id: `dia-arena-drop-${d2.uid}`,
    uid: `dia-arena-drop-${d2.uid}`,
    baseId: d2.item?.baseId || d2.runeId || 'dia_item',
    slot: mapD2SlotToQuestEquipSlot(d2),
    rarity: mapD2DropToArenaLegacyRarity(d2),
    nameKo: d2.labelKo,
    nameEn: d2.labelEn,
    iconUrl: d2.iconUrl,
    level: mlvl,
    enhanceLevel: 0,
    baseStat,
    affixes: [],
    sockets: (d2.item as any)?.maxSockets || 0,
    socketedRunes: [],
    sellValue: Math.max(15, mlvl * 3),
    atk,
    def,
    hp,
    __diaDrop: d2,
  };
}

export function drainDiaArenaDropsFromEarned(arena: any): void {
  if (!arena) return;
  if (Array.isArray(arena.itemsEarned) && arena.itemsEarned.length > 0) {
    for (let i = arena.itemsEarned.length - 1; i >= 0; i--) {
      const entry = arena.itemsEarned[i];
      const d2 = entry?.__diaDrop as (DiaDropPayload & { __collected?: boolean }) | undefined;
      if (d2 && !d2.__collected) {
        const ok = collectDiaDropPayload(d2, false);
        if (ok) {
          d2.__collected = true;
        }
      }
      // Remove both D2-processed entries AND any stray legacy Quest items so 0 legacy items leak
      arena.itemsEarned.splice(i, 1);
    }
  }
  if (arena.pendingVictoryPayload && Array.isArray(arena.pendingVictoryPayload.itemsEarned)) {
    for (const entry of arena.pendingVictoryPayload.itemsEarned) {
      const d2 = entry?.__diaDrop as (DiaDropPayload & { __collected?: boolean }) | undefined;
      if (d2 && !d2.__collected) {
        const ok = collectDiaDropPayload(d2, false);
        if (ok) d2.__collected = true;
      }
    }
    arena.pendingVictoryPayload.itemsEarned = [];
  }
}

let installed = false;

export function syncDiaStatsToArena(engine: any, now = Date.now(), force = false): void {
  if (!engine || !engine.cachedStats || engine.__diaSyncingStats) return;
  const buffs = getDiaLiveCombatBuffs(now);
  const activeMask =
    (buffs.shoutUntil > now ? 1 : 0) |
    (buffs.battleOrdersUntil > now ? 2 : 0) |
    (buffs.battleCommandUntil > now ? 4 : 0) |
    (buffs.holyShieldUntil > now ? 8 : 0) |
    (buffs.concentrateUntil > now ? 16 : 0) |
    (buffs.frenzyUntil > now ? 32 : 0) |
    (buffs.berserkZeroDefUntil > now ? 64 : 0);
  const rev = getDiaStatsRevision();
  if (!force && engine.__diaSyncedRev === rev && engine.__diaSyncedBuffMask === activeMask) {
    return;
  }
  engine.__diaSyncingStats = true;
  try {
    const buffMaskChanged =
      engine.__diaSyncedBuffMask !== undefined && engine.__diaSyncedBuffMask !== activeMask;
    engine.__diaSyncedBuffMask = activeMask;
    if (buffMaskChanged) {
      // A timed buff changed/expired — recompute derived stats cleanly
      refreshDiaDerivedStateOnly();
    }
    engine.__diaSyncedRev = getDiaStatsRevision();

    const base = engine.__diaArenaBaseStats || (engine.__diaArenaBaseStats = {
      maxHp: engine.cachedStats.maxHp || 100,
      maxMp: engine.cachedStats.maxMp || 50,
      attackPower: engine.cachedStats.attackPower || 24,
      armor: engine.cachedStats.armor || 0,
      critChance: engine.cachedStats.critChance || 5,
      lifesteal: engine.cachedStats.lifesteal || 0,
      attackSpeed: engine.cachedStats.attackSpeed || 1,
      moveSpeed: engine.cachedStats.moveSpeed || 205,
    });

    const { derived } = getDiaRpgState();
    const prevMaxHp = Number(engine.maxHp) || base.maxHp;
    const prevMaxMp = Number(engine.maxMp) || base.maxMp;
    const nextMaxHp = Math.max(40, Math.round(base.maxHp + derived.engineHpBonus));
    const nextMaxMp = Math.max(10, Math.round(base.maxMp + derived.engineMpBonus));

    engine.cachedStats.maxHp = nextMaxHp;
    engine.cachedStats.maxMp = nextMaxMp;
    engine.cachedStats.attackPower = Math.max(1, Math.round(base.attackPower + derived.engineAtkBonus));
    engine.cachedStats.armor = Math.max(0, Math.round(base.armor + derived.engineDefBonus));
    engine.cachedStats.critChance = Math.min(85, Math.round((base.critChance + derived.engineCritBonus) * 10) / 10);
    engine.cachedStats.lifesteal = Math.max(
      base.lifesteal,
      Math.round(derived.lifeStealPct * getD2DifficultyLeechMult(derived.reincarnation)),
    );
    engine.cachedStats.attackSpeed = base.attackSpeed / getD2IasAttackSpeedMult(derived.iasPct, derived.weaponSpeed);
    engine.cachedStats.moveSpeed = Math.round(base.moveSpeed * getD2FrwSpeedMult(derived.frwPct));

    if (!engine.__diaFirstArenaStatSyncDone) {
      engine.__diaFirstArenaStatSyncDone = true;
      const hpRatio = prevMaxHp > 0 ? Math.min(1, (engine.hp || prevMaxHp) / prevMaxHp) : 1;
      const mpRatio = prevMaxMp > 0 ? Math.min(1, (engine.mp || prevMaxMp) / prevMaxMp) : 1;
      engine.maxHp = nextMaxHp;
      engine.hp = Math.min(nextMaxHp, Math.max(1, Math.round(nextMaxHp * hpRatio)));
      engine.maxMp = nextMaxMp;
      engine.mp = Math.min(nextMaxMp, Math.max(0, Math.round(nextMaxMp * mpRatio)));
    } else {
      if (nextMaxHp > prevMaxHp) {
        engine.maxHp = nextMaxHp;
        engine.hp = Math.min(nextMaxHp, (engine.hp || 0) + (nextMaxHp - prevMaxHp));
      } else if (nextMaxHp < prevMaxHp) {
        engine.maxHp = nextMaxHp;
        engine.hp = Math.min(nextMaxHp, engine.hp || 0);
      }
      if (nextMaxMp > prevMaxMp) {
        engine.maxMp = nextMaxMp;
        engine.mp = Math.min(nextMaxMp, (engine.mp || 0) + (nextMaxMp - prevMaxMp));
      } else if (nextMaxMp < prevMaxMp) {
        engine.maxMp = nextMaxMp;
        engine.mp = Math.min(nextMaxMp, engine.mp || 0);
      }
    }
  } finally {
    engine.__diaSyncingStats = false;
  }
}

export function installDiaArenaSkillsBridge(): void {
  if (installed) return;
  installed = true;
  preloadAllCombatSprites();
  installTowerLevelUpMarbleObserver();

  const proto = QuestArenaEngine.prototype as any;
  const origRefreshCachedStats = proto.refreshCachedStats;
  const origDamageMob = proto.damageMob;
  const origOpenNextLevelUpChoice = proto.openNextLevelUpChoice;
  const origTriggerLevelUpForTest = proto.triggerLevelUpForTest;
  const origResolveLevelUpChoice = proto.resolveLevelUpChoice;
  const origHandleMobKilled = proto.handleMobKilled;
  const origGainArenaXp = proto.gainArenaXp;
  const origGetDashCooldownDuration = proto.getDashCooldownDuration;
  const origTriggerDash = proto.triggerDash;
  const origDetach = proto.detach;
  const origUpdate = proto.update;
  const origRender = proto.render;
  const origDrawArenaSprite = proto.drawArenaSprite;

  if (typeof origRefreshCachedStats === 'function') {
    proto.refreshCachedStats = function patchedDiaRefreshCachedStats(this: any) {
      origRefreshCachedStats.call(this);
      this.__diaArenaBaseStats = {
        maxHp: this.cachedStats?.maxHp || 100,
        maxMp: this.cachedStats?.maxMp || 50,
        attackPower: this.cachedStats?.attackPower || 24,
        armor: this.cachedStats?.armor || 0,
        critChance: this.cachedStats?.critChance || 5,
        lifesteal: this.cachedStats?.lifesteal || 0,
        attackSpeed: this.cachedStats?.attackSpeed || 1,
        moveSpeed: this.cachedStats?.moveSpeed || 205,
      };
      syncDiaStatsToArena(this, Date.now(), true);
    };
  }

  if (typeof origDamageMob === 'function') {
    proto.damageMob = function patchedDiaDamageMob(this: any, mob: any, rawDmg: number, stats: any, now: number) {
      // Basic melee hits maintain combat stance (100% Defense) and restore Mana Steal!
      if (this.playerAtkUntil && now <= this.playerAtkUntil + 120) {
        this.__diaMeleeCombatStanceUntil = Math.max(this.__diaMeleeCombatStanceUntil || 0, now + 750);
      }
      const { derived } = getDiaRpgState();
      if (
        !this.__diaSkipPhysicalProcs &&
        derived.manaStealPct > 0 &&
        typeof this.mp === 'number' &&
        typeof this.maxMp === 'number' &&
        this.mp < this.maxMp &&
        rawDmg > 0
      ) {
        const leechMult = getD2DifficultyLeechMult(derived.reincarnation);
        const stealMp = Math.min(
          Math.max(1, Math.round(this.maxMp * 0.08)),
          Math.max(1, Math.round((rawDmg * derived.manaStealPct * leechMult) / 100)),
        );
        this.mp = Math.min(this.maxMp, this.mp + stealMp);
      }
      return origDamageMob.call(this, mob, rawDmg, stats, now);
    };
  }

  if (typeof origDrawArenaSprite === 'function') {
    proto.drawArenaSprite = function (
      this: any,
      ctx: CanvasRenderingContext2D,
      spriteId: string,
      x: number,
      y: number,
      size: number,
      flipLeft: boolean,
      isHit: boolean,
      anim: 'idle' | 'walk' | 'atk' = 'idle',
      animElapsedMs?: number,
      atkElapsedMs?: number,
    ) {
      const isPlayerDraw =
        Boolean(this.__drawingPlayerSprite) ||
        (typeof this.getPlayerSpriteId === 'function' &&
          spriteId === this.getPlayerSpriteId() &&
          Math.abs(x - this.playerX) < 1 &&
          Math.abs(y - this.playerY) < 1);
      if (isPlayerDraw) {
        const shapeForm = getActiveDiaShapeshiftForm();
        if (shapeForm === 'werewolf' || shapeForm === 'werebear') {
          const beastKey: DiaCombatSpriteKey =
            shapeForm === 'werewolf' ? 'hero_dru_werewolf' : 'hero_dru_werebear';
          const beastSheet = getDiaSummonSheetImage(beastKey);
          const beastImg = beastSheet ? null : getDiaCombatSpriteImage(beastKey);
          if (beastSheet || beastImg) {
            const nowMs = Date.now();
            const scaleMult = shapeForm === 'werebear' ? 1.38 : 1.26;
            const drawSize = size * scaleMult;
            const WALK_CYCLE = [1, 0, 2, 0] as const;
            const fps = shapeForm === 'werewolf' ? 9.5 : 7.2;
            const elapsedSec = (typeof animElapsedMs === 'number' ? animElapsedMs : nowMs) * 0.001;
            const frameIdx =
              anim === 'atk'
                ? 3
                : anim === 'walk'
                  ? WALK_CYCLE[Math.floor(elapsedSec * fps) % 4]
                  : 0;
            const walkHop = anim === 'walk' ? Math.abs(Math.sin(elapsedSec * fps * Math.PI * 0.5)) * 4.2 : 0;
            const breathY = anim === 'idle' ? 1 + Math.sin(nowMs * 0.0045) * 0.028 : 1;
            const atkProg = anim === 'atk' && typeof atkElapsedMs === 'number' ? Math.min(1, atkElapsedMs / 240) : 0;
            const atkLunge = anim === 'atk' ? Math.sin(atkProg * Math.PI) * 8 : 0;
            const atkScale = anim === 'atk' ? 1.07 : 1;
            const atkLean =
              anim === 'atk'
                ? Math.sin(atkProg * Math.PI) * 0.14
                : anim === 'walk'
                  ? Math.sin(elapsedSec * fps * Math.PI * 0.5) * 0.045
                  : 0;

            ctx.save();
            // Ground shadow + primal amber beast-form aura ring
            ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
            ctx.beginPath();
            ctx.ellipse(x, y + size * 0.34, drawSize * 0.34, drawSize * 0.14, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = shapeForm === 'werebear' ? 'rgba(217, 119, 6, 0.72)' : 'rgba(245, 158, 11, 0.72)';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.ellipse(x, y + size * 0.34, drawSize * 0.4, drawSize * 0.17, 0, 0, Math.PI * 2);
            ctx.stroke();

            ctx.translate(x + (flipLeft ? -atkLunge : atkLunge), y - walkHop);
            if (flipLeft) ctx.scale(-1, 1);
            if (atkLean) ctx.rotate(atkLean);
            ctx.scale(atkScale, breathY * atkScale);
            if (isHit) ctx.globalAlpha = 0.72;
            if (beastSheet) {
              const frameW = Math.floor(beastSheet.naturalWidth / DIA_SUMMON_SHEET_FRAME_COUNT);
              const frameH = beastSheet.naturalHeight;
              ctx.drawImage(
                beastSheet,
                frameIdx * frameW,
                0,
                frameW,
                frameH,
                -drawSize * 0.5,
                -drawSize * 0.68,
                drawSize,
                drawSize,
              );
            } else if (beastImg) {
              ctx.drawImage(beastImg, -drawSize * 0.5, -drawSize * 0.68, drawSize, drawSize);
            }
            if (anim === 'atk') {
              const slashAlpha = Math.max(0.2, 1 - atkProg * 0.8);
              ctx.save();
              ctx.globalAlpha = slashAlpha;
              const clawColors = ['#fde047', '#f59e0b', '#ffffff'];
              for (let c = 0; c < 3; c++) {
                ctx.strokeStyle = clawColors[c];
                ctx.lineWidth = 2.6 - c * 0.5;
                ctx.beginPath();
                ctx.arc(drawSize * 0.24, -drawSize * 0.12 + (c - 1) * 7, drawSize * 0.34, -0.85, 0.75);
                ctx.stroke();
              }
              ctx.restore();
            }
            ctx.restore();
            return;
          }
        } else {
          // Render the active 3-head-tall Zelda-chibi Kadan class sprite sheet in Tower Mode!
          const activeClassId = getDiaRpgState().profile.classId;
          const classSheet = activeClassId ? getDiaClassAnimSheetImage(activeClassId) : null;
          if (classSheet) {
            const { frameW, frameH, walkRow, actionRow, idleRow, walkFrames, actionFrames, idleFrames } =
              DIA_CLASS_ANIM_META;
            const nowMs = Date.now();
            const ms =
              typeof this.elapsedSec === 'number' && Number.isFinite(this.elapsedSec)
                ? this.elapsedSec * 1000
                : nowMs;
            let row: number = idleRow;
            let col = Math.floor(ms / 160) % idleFrames;
            if (anim === 'walk') {
              row = walkRow;
              col = Math.floor(ms / 82) % walkFrames;
            } else if (anim === 'atk') {
              row = actionRow;
              col =
                typeof atkElapsedMs === 'number'
                  ? Math.min(actionFrames - 1, Math.floor(atkElapsedMs / 50))
                  : Math.floor(ms / 65) % actionFrames;
            }

            const shadow = typeof this.getShadowStamp === 'function' ? this.getShadowStamp() : null;
            if (shadow) {
              ctx.drawImage(shadow, x - size * 0.38, y + size * 0.21, size * 0.76, size * 0.28);
            } else {
              ctx.fillStyle = 'rgba(0,0,0,0.44)';
              ctx.fillRect(x - size * 0.3, y + size * 0.24, size * 0.6, size * 0.16);
            }

            ctx.save();
            ctx.translate(x, y);
            if (isHit) {
              ctx.globalAlpha = 0.78;
              ctx.scale(flipLeft ? -1.06 : 1.06, 1.06);
            } else if (flipLeft) {
              ctx.scale(-1, 1);
            }
            const drawSz = size * 1.12;
            ctx.drawImage(
              classSheet,
              col * frameW,
              row * frameH,
              frameW,
              frameH,
              -drawSz * 0.5,
              -drawSz * 0.68,
              drawSz,
              drawSz,
            );
            ctx.restore();
            return;
          }
        }
      }
      return origDrawArenaSprite.call(
        this,
        ctx,
        spriteId,
        x,
        y,
        size,
        flipLeft,
        isHit,
        anim,
        animElapsedMs,
        atkElapsedMs,
      );
    };
  }

  const origApplyDamageToPlayer = proto.applyDamageToPlayer;
  if (typeof origApplyDamageToPlayer === 'function') {
    proto.applyDamageToPlayer = function (this: any, rawDmg: number, armor: number) {
      const now = Date.now();
      const dmgKind: 'melee' | 'projectile' | 'spell' = this.__diaIncomingDmgKind || 'melee';
      const attackerMob = this.__diaIncomingAttackerMob || null;
      const bossPatternLabel: string | null = this.__diaIncomingBossLabel || null;
      this.__diaIncomingDmgKind = undefined;
      this.__diaIncomingAttackerMob = null;
      this.__diaIncomingBossLabel = undefined;

      const { profile, derived } = getDiaRpgState();
      // 1. Authentic Diablo II Cannot Be Frozen check
      if (derived.cannotBeFrozen && (this.chillUntil || this.slowTimer)) {
        this.chillUntil = 0;
        this.slowTimer = 0;
      }

      const isRunningPenalty = Boolean(this.__diaIsRunningPenalty);

      // 2. Authentic D2R Defense = Physical Evasion (up to 95%, Defense = 0 while sustained running!)
      if (dmgKind === 'melee' || dmgKind === 'projectile') {
        const mlvl = Math.max(1, (this.level || 1) + derived.reincarnation * 18);
        const battleCryRed =
          attackerMob && (attackerMob.__diaBattleCryUntil || 0) > now
            ? Math.min(50, Number(attackerMob.__diaBattleCryRedPct) || 25)
            : 0;
        const mAR = computeD2MonsterAttackRating(
          mlvl,
          Boolean(attackerMob?.isElite),
          Boolean(attackerMob?.isBoss),
          battleCryRed,
        );
        const hitRoll = rollD2EnemyHitPlayer(
          mAR,
          derived.defense,
          mlvl,
          Math.max(1, profile.level || 1),
          isRunningPenalty,
        );
        if (!hitRoll.hit) {
          this.invincibleTimer = Math.max(this.invincibleTimer || 0, 0.24);
          this.audio?.play?.('parry');
          this.spawnParticles?.(this.playerX, this.playerY, '#cbd5e1', 5);
          pushFloatingTextSafe(
            this,
            this.playerX,
            this.playerY - 34,
            this.lang === 'ko' ? '회피!' : 'MISS!',
            '#cbd5e1',
            0.65,
            false,
          );
          return;
        }
      }

      // 3. Authentic Diablo II Shield Block Chance roll (up to 75%, 1/3 while sustained running; Weapon Block vs spells too!)
      const hasWeaponBlock = (profile.skills['asn_weapon_block'] || 0) > 0;
      const canBlockThis = dmgKind !== 'spell' || hasWeaponBlock;
      const effBlock = isRunningPenalty ? Math.floor(derived.blockChance / 3) : derived.blockChance;
      if (canBlockThis && effBlock > 0 && Math.random() * 100 < effBlock) {
        this.invincibleTimer = Math.max(this.invincibleTimer || 0, 0.26);
        this.audio?.play?.('parry');
        pushArcEffect(this, {
          kind: 'ring_nova',
          x: this.playerX,
          y: this.playerY,
          angle: 0,
          radius: 52,
          life: 0.25,
          maxLife: 0.25,
          color: '#38bdf8',
          secondaryColor: '#ffffff',
        });
        pushFloatingTextSafe(
          this,
          this.playerX,
          this.playerY - 54,
          this.lang === 'ko' ? '방패 막기!' : 'BLOCKED!',
          '#38bdf8',
          0.7,
          true,
        );
        wearDiaEquippedDurability(1);
        return;
      }

      // 4. Battle Cry Enemy Damage Reduction -> D2 DR% (cap 50%) -> Elemental Resistance
      let dmgAfterCry = rawDmg;
      if (attackerMob && (attackerMob.__diaBattleCryUntil || 0) > now) {
        const cryRed = Math.min(50, Number(attackerMob.__diaBattleCryRedPct) || 25);
        dmgAfterCry = Math.max(1, Math.round(rawDmg * (1 - cryRed / 100)));
      }
      const afterDr =
        derived.drPct > 0
          ? Math.max(1, Math.round(dmgAfterCry * (1 - Math.min(50, derived.drPct) / 100)))
          : dmgAfterCry;
      const mitigated =
        dmgKind === 'melee'
          ? afterDr
          : applyDiaResistanceToDamage(afterDr, 'mixed');
      wearDiaEquippedDurability(1);
      const hpBeforeHit = Number(this.hp) || 0;
      const res = origApplyDamageToPlayer.call(this, mitigated, armor);
      const hpAfterHit = Number(this.hp) || 0;
      const actualLoss = Math.max(0, Math.round(hpBeforeHit - hpAfterHit));
      if (actualLoss > 0) {
        const srcName = bossPatternLabel
          ? `BOSS:${bossPatternLabel}`
          : attackerMob
            ? attackerMob.isBoss
              ? `BOSS:${attackerMob.bossName || attackerMob.spriteId || 'boss'}`
              : attackerMob.isElite
                ? `ELITE:${attackerMob.spriteId || 'elite'}`
                : `${attackerMob.spriteId || 'mob'}`
            : `ENV:${dmgKind}`;
        this.__diaHitsTaken = (this.__diaHitsTaken || 0) + 1;
        this.__diaLastHitInfo = {
          source: srcName,
          dmgKind,
          isBoss: Boolean(bossPatternLabel || attackerMob?.isBoss),
          isElite: Boolean(attackerMob?.isElite),
          rawDmg: Math.round(rawDmg),
          mitigated: Math.round(mitigated),
          actualLoss,
          playerHpAfter: Math.round(hpAfterHit),
          atSec: Number((this.elapsedSec || 0).toFixed(2)),
        };
        const dmgMap = (this.__diaDamageBySource ||= {});
        dmgMap[srcName] = (dmgMap[srcName] || 0) + actualLoss;
      }
      // Authentic D2R Faster Hit Recovery (FHR): accelerates post-hit recovery & adds grace invulnerability
      const fhrRed = getD2FhrStunReduction(derived.fhrPct);
      if (fhrRed > 0) {
        if (typeof this.hitFlashTimer === 'number' && this.hitFlashTimer > 0) {
          this.hitFlashTimer = Math.max(0.05, this.hitFlashTimer * (1 - fhrRed));
        }
        if (typeof this.invincibleTimer === 'number' && this.invincibleTimer > 0) {
          this.invincibleTimer = Math.min(1.2, this.invincibleTimer * (1 + fhrRed * 0.25));
        }
      }
      return res;
    };
  }

  if (typeof origGainArenaXp === 'function') {
    proto.gainArenaXp = function patchedDiaGainArenaXp(
      this: any,
      amount: number,
      allowSkillPopup = true,
    ) {
      if (this.status !== 'running' || !Number.isFinite(amount) || amount <= 0) return;
      const ep = Number(this.config?.episode) || getDiaRpgState().activeEpisode || 1;
      const lv = Math.max(1, Number(this.level) || 1);
      this.__diaXpFrac =
        (Number(this.__diaXpFrac) || 0) + computeDiaScaledXp(amount, lv, ep);
      const whole = Math.floor(this.__diaXpFrac);
      if (whole <= 0) return;
      this.__diaXpFrac -= whole;
      return origGainArenaXp.call(this, whole, allowSkillPopup);
    };
  }

  if (typeof origGetDashCooldownDuration === 'function') {
    proto.getDashCooldownDuration = function (this: any) {
      const { profile, derived } = getDiaRpgState();
      const move = getActiveDiaMovementSkill(profile, derived);
      if (move) {
        return move.cooldownSec;
      }
      if (derived.teleport) {
        return 0.6;
      }
      return origGetDashCooldownDuration.call(this);
    };
  }

  if (typeof origTriggerDash === 'function') {
    proto.triggerDash = function patchedDiaArenaTriggerDash(this: any) {
      activeArenaEngine = this;
      if (executeDiaDashMovementSkill(this)) {
        return;
      }
      return origTriggerDash.call(this);
    };
  }

  if (typeof origHandleMobKilled === 'function') {
    proto.handleMobKilled = function (this: any, mob: any) {
      activeArenaEngine = this;
      const { profile, derived } = getDiaRpgState();
      // Authentic D2R LAEK (처생) & MAEK (마생) on kill!
      const killNow = Date.now();
      if (derived.laek > 0 && this.hp > 0 && this.hp < this.maxHp) {
        this.hp = Math.min(this.maxHp, this.hp + derived.laek);
        if ((this.__diaLaekTxtAt || 0) < killNow - 500) {
          this.__diaLaekTxtAt = killNow;
          pushFloatingTextSafe(this, this.playerX + 12, this.playerY - 40, `+${derived.laek}`, '#4ade80', 0.7, false);
        }
      }
      if (
        derived.maek > 0 &&
        typeof this.mp === 'number' &&
        typeof this.maxMp === 'number' &&
        this.mp < this.maxMp
      ) {
        this.mp = Math.min(this.maxMp, this.mp + derived.maek);
      }
      const mlvl = computeAuthenticD2Mlvl(
        Math.max(1, Math.min(40, this.config?.towerFloor ? this.config.towerFloor * 3 : this.config?.episode || 1)),
        profile.reincarnation || 0,
      );
      const spriteStr = String(mob?.spriteId || mob?.kind || '');
      const actBossSpec = mob?.isBoss
        ? getDiaActBossForEpisode(this.config?.episode, this.config?.mode)
        : null;
      const archetype: DiaMonsterArchetype = actBossSpec
        ? 'act_boss'
        : mob?.isBoss || mob?.isElite
          ? 'unique_elite'
          : /wraith|ghost|specter|skeleton|lich|bat/i.test(spriteStr)
            ? 'wraith_ghost'
            : 'normal_h2h';
      const isDoubleDrop = this.config?.mode === 'whimsydale' || isSantaDropBoostActive();
      const d2Drops = actBossSpec
        ? rollD2ActBossDrops({
            spec: actBossSpec,
            mlvl,
            playersCount: profile.playersCount,
            magicFind: derived.magicFind,
            reincarnation: profile.reincarnation || 0,
            dropRateMult: isDoubleDrop ? 2 : 1,
          })
        : rollD2MonsterDrops({
            mlvl,
            archetype,
            playersCount: profile.playersCount,
            magicFind: derived.magicFind,
            reincarnation: profile.reincarnation || 0,
            dropRateMult: isDoubleDrop ? 2 : 1,
          });
      if (Array.isArray(this.drops) && d2Drops.length > 0) {
        const dropSpawnAt = this.simNow || Date.now();
        d2Drops.forEach((d2, idx) => {
          const angle = (idx / Math.max(1, d2Drops.length)) * Math.PI * 2 + Math.random() * 0.4;
          const dist = mob?.isBoss ? 18 + idx * 12 : 10 + idx * 9;
          const rar = d2.item?.rarity;
          const isHighTier =
            rar === 'unique' || rar === 'runeword' || rar === 'set' || d2.kind === 'rune';
          this.drops.push({
            x: (mob?.x || this.playerX || 0) + Math.cos(angle) * dist,
            y: (mob?.y || this.playerY || 0) + Math.sin(angle) * dist,
            kind: 'equip',
            value: 1,
            equip: makeFakeArenaEquipFromD2(d2, mlvl),
            spawnAt: dropSpawnAt,
            arcHeight: isHighTier ? 40 : 24,
          });
          if (isHighTier) {
            this.audio?.playDiabloDrop?.(rar === 'set' ? 'legendary' : 'mythic');
            pushFloatingTextSafe(
              this,
              mob?.x || this.playerX || 0,
              (mob?.y || this.playerY || 0) - 28 - idx * 14,
              this.lang === 'ko' ? d2.labelKo : d2.labelEn,
              d2.groundColor,
              1.45,
              true,
            );
          }
        });
      }
      const res = origHandleMobKilled.call(this, mob);
      // Enforce 100% D2-only drops in Tower mode: strip any legacy Quest equip drops/rewards spawned by origHandleMobKilled
      if (Array.isArray(this.drops)) {
        this.drops = this.drops.filter(
          (d: any) => d?.kind !== 'equip' || Boolean(d?.equip?.__diaDrop),
        );
      }
      drainDiaArenaDropsFromEarned(this);
      return res;
    };
  }

  if (typeof origDetach === 'function') {
    proto.detach = function (this: any) {
      drainDiaArenaDropsFromEarned(this);
      if (activeArenaEngine === this) {
        activeArenaEngine = null;
      }
      return origDetach.call(this);
    };
  }

  proto.openNextLevelUpChoice = function (this: any) {
    const activeEp = Number(this.config?.episode) || getDiaRpgState().activeEpisode || 0;
    if (activeEp <= 3) {
      // Episodes 0-3: progress smoothly without skill selection popups; bank points for Episode 4 start!
      const picks = 1 + Math.max(0, Number(this.pendingLevelUpPicks) || 0);
      this.pendingLevelUpPicks = 0;
      this.levelUpChoices = null;
      const banked = bankEarlyDiaSkillPoints(picks, Number(this.level) || undefined);
      const shown = banked.gained > 0 ? banked.gained : 0;
      if (shown > 0) {
        pushFloatingTextSafe(
          this,
          this.playerX,
          this.playerY - 46,
          this.lang === 'ko'
            ? `스킬 포인트 +${shown} 저장 (보유 ${banked.total}pt · EP.4 사용)`
            : `+${shown} Skill Pt Saved (${banked.total}pt · Use at EP.4)`,
          '#fde047',
          1.3,
          true,
        );
      }
      this.audio?.play?.('achievement');
      this.emitHud?.();
      return;
    }
    const choices = buildTowerDiaChoices(this);
    if (choices.length > 0) {
      this.levelUpChoices = choices;
      this.audio?.play?.('achievement');
      this.emitHud?.();
      return;
    }
    return origOpenNextLevelUpChoice.call(this);
  };

  proto.triggerLevelUpForTest = function (this: any) {
    if (this.status !== 'running') return;
    const activeEp = Number(this.config?.episode) || getDiaRpgState().activeEpisode || 0;
    if (activeEp <= 3) {
      this.level += 1;
      this.arenaRunLevel += 1;
      this.openNextLevelUpChoice();
      return;
    }
    const choices = buildTowerDiaChoices(this);
    if (choices.length > 0) {
      this.level += 1;
      this.arenaRunLevel += 1;
      this.levelUpChoices = choices;
      this.emitHud?.();
      return;
    }
    if (typeof origTriggerLevelUpForTest === 'function') {
      origTriggerLevelUpForTest.call(this);
    }
  };

  proto.resolveLevelUpChoice = function (this: any, optionId: string) {
    if (typeof optionId === 'string' && optionId.startsWith('dia_build:')) {
      if (!this.levelUpChoices) return;
      const buildId = optionId.slice('dia_build:'.length);
      const { preset, skill, newRank } = grantAndInvestDiaBuildFromTower(
        buildId,
        Number(this.level) || undefined,
      );

      if (skill) {
        if (!this.__diaSkillTimers) this.__diaSkillTimers = {};
        this.__diaSkillTimers[skill.id] = 0.05;

        const color = ICON_COLOR[skill.icon] || '#d4af37';
        pushArcEffect(this, {
          kind: 'ring_nova',
          x: this.playerX,
          y: this.playerY,
          angle: 0,
          radius: 92,
          life: 0.55,
          maxLife: 0.55,
          color,
          secondaryColor: '#fde047',
        });
        pushFloatingTextSafe(
          this,
          this.playerX,
          this.playerY - 40,
          `${preset ? `[${this.lang === 'ko' ? preset.nameKo : preset.nameEn}] ` : ''}${
            this.lang === 'ko' ? skill.nameKo : skill.nameEn
          } Lv.${newRank}`,
          '#fde047',
          1.2,
          true,
        );
        this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.12));
        this.mp = Math.min(this.maxMp, this.mp + Math.round(this.maxMp * 0.18));
      }

      this.audio?.play?.('heal');
      this.levelUpChoices = null;
      if (this.pendingLevelUpPicks > 0 && this.status === 'running') {
        this.pendingLevelUpPicks -= 1;
        this.openNextLevelUpChoice();
        return;
      }
      this.emitHud?.();
      return;
    }
    if (typeof optionId === 'string' && optionId.startsWith('dia:')) {
      if (!this.levelUpChoices) return;
      const skillId = optionId.slice(4);
      const { skill, newRank } = grantAndInvestDiaSkillFromTower(
        skillId,
        Number(this.level) || undefined,
      );

      if (skill) {
        if (!this.__diaSkillTimers) this.__diaSkillTimers = {};
        this.__diaSkillTimers[skillId] = 0.05;

        const color = ICON_COLOR[skill.icon] || '#d4af37';
        pushArcEffect(this, {
          kind: 'ring_nova',
          x: this.playerX,
          y: this.playerY,
          angle: 0,
          radius: 92,
          life: 0.55,
          maxLife: 0.55,
          color,
          secondaryColor: '#fde047',
        });
        pushFloatingTextSafe(
          this,
          this.playerX,
          this.playerY - 40,
          `${this.lang === 'ko' ? skill.nameKo : skill.nameEn} Lv.${newRank}`,
          '#fde047',
          1.2,
          true,
        );
        this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.12));
        this.mp = Math.min(this.maxMp, this.mp + Math.round(this.maxMp * 0.18));
      }

      this.audio?.play?.('heal');
      this.levelUpChoices = null;
      if (this.pendingLevelUpPicks > 0 && this.status === 'running') {
        this.pendingLevelUpPicks -= 1;
        this.openNextLevelUpChoice();
        return;
      }
      this.emitHud?.();
      return;
    }
    return origResolveLevelUpChoice.call(this, optionId);
  };

  proto.update = function (this: any, dt: number, now: number) {
    activeArenaEngine = this;
    if (getDiaRpgState().showEp4Modal) {
      return;
    }
    if (getDiaRpgState().profile.classId) {
      if (this.activeSkills?.skill_star_slash) {
        delete this.activeSkills.skill_star_slash;
      }
      if (this.saveSnapshot?.activeSkills?.skill_star_slash) {
        delete this.saveSnapshot.activeSkills.skill_star_slash;
      }
    }
    origUpdate.call(this, dt, now);
    if (Array.isArray(this.drops)) {
      for (let i = this.drops.length - 1; i >= 0; i--) {
        const d = this.drops[i];
        if (d?.kind === 'equip' && !d?.equip?.__diaDrop) {
          this.drops.splice(i, 1);
        }
      }
    }
    if (typeof this.level === 'number' && this.level >= 1) {
      syncDiaArenaLevel(this.level);
    }
    // Sync authentic D2 derived stats, HP/MP, buffs, IAS, and FRW into Tower Arena engine
    syncDiaStatsToArena(this, now, false);

    // Mobile-friendly D2R combat stance vs. sustained running tracker
    // Standing, melee attacking, Whirlwinding, or brief micro-dodges (< 0.45s) preserve 100% Defense & Block!
    if (this.playerAtkUntil && now < this.playerAtkUntil) {
      this.__diaMeleeCombatStanceUntil = Math.max(this.__diaMeleeCombatStanceUntil || 0, now + 800);
    }
    if (!this.playerMoving || now < (this.__diaMeleeCombatStanceUntil || 0)) {
      this.__diaSprintSec = 0;
      this.__diaIsRunningPenalty = false;
    } else {
      this.__diaSprintSec = (this.__diaSprintSec || 0) + dt;
      this.__diaIsRunningPenalty = this.__diaSprintSec >= 0.45;
    }

    drainDiaArenaDropsFromEarned(this);
    updateDiaEntities(this, dt, now);

    const reenteredForm = tickDiaShapeshiftState(now);
    if (reenteredForm && this.status === 'running') {
      const label =
        reenteredForm === 'werewolf'
          ? this.lang === 'ko' ? '늑대인간 재변신!' : 'Werewolf Form!'
          : this.lang === 'ko' ? '곰인간 재변신!' : 'Werebear Form!';
      pushArcEffect(this, {
        kind: 'ring_nova',
        x: this.playerX,
        y: this.playerY,
        angle: 0,
        radius: 82,
        life: 0.38,
        maxLife: 0.38,
        color: '#f59e0b',
        secondaryColor: '#fde68a',
      });
      pushFloatingTextSafe(this, this.playerX, this.playerY - 50, label, '#fbbf24', 0.95, true);
    }

    if (this.status !== 'running') return;

    // Manual mode: do NOT auto-cast active skills; player triggers via keys 1-4 or short-clicking HUD slots
    if (!this.autoPlay) return;

    const { profile, derived } = getDiaRpgState();
    const classId: DiaClassId | null = profile.classId;
    if (!classId) return;

    const hasMobs = Array.isArray(this.mobs) && this.mobs.length > 0;
    const rangedDom = isDiaSkillBarRangedDominant(profile);
    this.__diaMeleeAuto = !rangedDom;

    // Auto-use D2 belt potions in Auto-Play (Healing / Rejuv for HP, Mana for MP)
    if ((this.__diaAutoPotionAt || 0) <= now) {
      const hpRatio = this.maxHp > 0 ? this.hp / this.maxHp : 1;
      const mpRatio = this.maxMp > 0 ? this.mp / this.maxMp : 1;
      const hpThreshold = rangedDom ? 0.4 : 0.45;
      let usedSlot = false;
      if (this.hp > 0 && hpRatio < hpThreshold) {
        const wantKindOrder: Array<'rejuv' | 'healing'> =
          hpRatio < 0.25 ? ['rejuv', 'healing'] : ['healing', 'rejuv'];
        for (const wantKind of wantKindOrder) {
          for (let bIdx = 0; bIdx < 4; bIdx++) {
            const pid = profile.belt?.[bIdx];
            if (!pid || (profile.potions?.[pid] || 0) <= 0) continue;
            if (DIA_D2_POTION_MAP[pid]?.kind === wantKind && useDiaBeltSlot(bIdx as 0 | 1 | 2 | 3)) {
              usedSlot = true;
              break;
            }
          }
          if (usedSlot) break;
        }
      } else if (mpRatio < 0.22) {
        for (let bIdx = 0; bIdx < 4; bIdx++) {
          const pid = profile.belt?.[bIdx];
          if (!pid || (profile.potions?.[pid] || 0) <= 0) continue;
          if (DIA_D2_POTION_MAP[pid]?.kind === 'mana' && useDiaBeltSlot(bIdx as 0 | 1 | 2 | 3)) {
            usedSlot = true;
            break;
          }
        }
      }
      if (usedSlot) {
        this.__diaAutoPotionAt = now + 2200;
        this.audio?.playCombatFoley?.('potion');
      }
    }

    // Melee crowd-control survival cry (War Cry stun when >= 3 mobs surround Barbarian)
    if (!rangedDom && hasMobs && classId === 'barbarian' && (this.__diaAutoWarCryAt || 0) <= now) {
      const wcRank = profile.skills.bar_war_cry || 0;
      if (wcRank > 0 && queryMobsSafe(this, this.playerX, this.playerY, 145).length >= 3) {
        const wcSkill = findSkillInClass(classId, 'bar_war_cry');
        if (wcSkill && fireDiaSkillInTower(this, classId, wcSkill, wcRank, now, false)) {
          this.__diaAutoWarCryAt = now + 4500;
        }
      }
    }

    // Auto-maintain Barbarian Warcries (BC -> BO -> Shout) & Paladin Holy Shield in Auto-Play
    if (hasMobs && (this.__diaAutoBuffCheckAt || 0) <= now) {
      this.__diaAutoBuffCheckAt = now + 1500;
      const buffs = getDiaLiveCombatBuffs(now);
      const buffCandidates: Array<{ id: string; until: number }> =
        classId === 'barbarian'
          ? [
              { id: 'bar_battle_command', until: buffs.battleCommandUntil },
              { id: 'bar_battle_orders', until: buffs.battleOrdersUntil },
              { id: 'bar_shout', until: buffs.shoutUntil },
            ]
          : classId === 'paladin'
            ? [{ id: 'pal_holy_shield', until: buffs.holyShieldUntil }]
            : [];
      for (const bc of buffCandidates) {
        const rk = profile.skills[bc.id] || 0;
        if (rk > 0 && bc.until < now + 3000) {
          const sk = findSkillInClass(classId, bc.id);
          if (sk && fireDiaSkillInTower(this, classId, sk, rk, now, false)) {
            break;
          }
        }
      }
    }

    // Proactive Ranged Moving-Shot Kiting (Orb-Walking): preemptively glides away + strafes before mobs close in!
    if (hasMobs && rangedDom) {
      const threat = findNearestMobFrom(this, this.playerX, this.playerY, 285);
      if (threat) {
        const dx = this.playerX - threat.x;
        const dy = this.playerY - threat.y;
        const d = Math.hypot(dx, dy) || 1;
        const safeKeepDist = threat.isBoss ? 255 : 215;
        if (d < safeKeepDist) {
          const rx = dx / d;
          const ry = dy / d;
          // Smooth orbital strafe direction shifts slowly to keep away from arena corners
          const strafeSign = Math.sin(now * 0.0011) >= 0 ? 1 : -1;
          const sx = -ry * strafeSign;
          const sy = rx * strafeSign;
          const urgency = Math.max(0.35, Math.min(1.0, (safeKeepDist - d) / safeKeepDist + 0.35));
          const vx = rx * 0.68 + sx * 0.72;
          const vy = ry * 0.68 + sy * 0.72;
          const vMag = Math.hypot(vx, vy) || 1;
          const moveSpd = (this.cachedStats?.moveSpeed || 205) * 0.72 * urgency;
          this.playerX = Math.max(-520, Math.min(520, this.playerX + (vx / vMag) * moveSpd * dt));
          this.playerY = Math.max(-520, Math.min(520, this.playerY + (vy / vMag) * moveSpd * dt));
          this.playerMoving = true;
          this.playerFacingLeft = threat.x < this.playerX;
        }
      }
    }

    // Auto mode: cycle sequentially through registered skill bar slots 1 -> 2 -> 3 -> 4
    const registeredSlots: Array<{ slotIdx: number; skillId: string; skill: DiaSkillDef; rank: number }> = [];
    const bar = profile.skillBar || [null, null, null, null];
    for (let i = 0; i < 4; i++) {
      const sid = bar[i];
      if (!sid) continue;
      const rk = profile.skills[sid] || 0;
      if (rk <= 0) continue;
      const sk = findSkillInClass(classId, sid);
      if (!sk) continue;
      registeredSlots.push({ slotIdx: i, skillId: sid, skill: sk, rank: rk });
    }

    if (registeredSlots.length > 0) {
      if (typeof this.__diaAutoBarCursor !== 'number') this.__diaAutoBarCursor = 0;
      if (typeof this.__diaAutoBarTimer !== 'number') this.__diaAutoBarTimer = 0.25;
      this.__diaAutoBarTimer -= dt;
      if (this.__diaAutoBarTimer <= 0) {
        const len = registeredSlots.length;
        let chosenOffset = -1;
        for (let step = 0; step < len; step++) {
          const idx = (this.__diaAutoBarCursor + step) % len;
          const candidate = registeredSlots[idx];
          const isSummon = Boolean(SUMMON_SKILL_CONFIG[candidate.skillId]);
          const isTransform =
            candidate.skillId === 'dru_werewolf' || candidate.skillId === 'dru_werebear';
          if (hasMobs || isSummon || isTransform) {
            chosenOffset = idx;
            break;
          }
        }
        if (chosenOffset >= 0) {
          let entry = registeredSlots[chosenOffset];
          let advanceCursor = true;
          if (!rangedDom && hasMobs && MELEE_OVERRIDE_SKILLS.has(entry.skillId)) {
            const nearest = findNearestMobFrom(this, this.playerX, this.playerY, 600);
            if (nearest && Math.hypot(nearest.x - this.playerX, nearest.y - this.playerY) > 165) {
              const gapCloser = registeredSlots.find(
                (s) =>
                  s.skillId === 'bar_leap_attack' ||
                  s.skillId === 'bar_leap' ||
                  s.skillId === 'pal_charge',
              );
              if (gapCloser) {
                entry = gapCloser;
                advanceCursor = false;
              } else {
                this.__diaAutoBarTimer = 0.18;
                return;
              }
            }
          }
          const autoFired = fireDiaSkillInTower(this, classId, entry.skill, entry.rank, now, false);
          if (advanceCursor) {
            this.__diaAutoBarCursor = (chosenOffset + 1) % len;
          }
          const isWeaponSkill =
            entry.skill.icon === 'bow' ||
            entry.skill.icon === 'spear' ||
            entry.skill.icon === 'axe' ||
            entry.skill.icon === 'claw' ||
            entry.skill.icon === 'shield';
          const speedMult = isWeaponSkill
            ? getD2IasAttackSpeedMult(derived.iasPct, derived.weaponSpeed)
            : getD2FcrCastIntervalMult(classId, derived.fcrPct);
          this.__diaAutoBarTimer = Math.max(0.38, 0.92 * speedMult);
          if (autoFired && typeof window !== 'undefined') {
            const delaySec = getD2SkillCastDelaySec(entry.skill.id);
            const autoCdMs = Math.round(Math.max(delaySec, this.__diaAutoBarTimer) * 1000);
            window.dispatchEvent(
              new CustomEvent('snshero:dia-skill-cast', {
                detail: {
                  slotIndex: entry.slotIdx,
                  cooldownMs: Math.max(250, autoCdMs),
                  skillId: entry.skill.id,
                },
              }),
            );
          }
        } else {
          this.__diaAutoBarTimer = 0.32;
        }
      }
      return;
    }

    // Fallback if no skills are registered on the bottom bar yet: round-robin learned skills
    const learnedList: Array<{ skillId: string; skill: DiaSkillDef; rank: number }> = [];
    for (const [skillId, rank] of Object.entries(profile.skills)) {
      if (!rank || rank <= 0) continue;
      const skill = findSkillInClass(classId, skillId);
      if (!skill) continue;
      learnedList.push({ skillId, skill, rank });
    }
    if (learnedList.length === 0) return;

    if (typeof this.__diaAutoFallbackCursor !== 'number') this.__diaAutoFallbackCursor = 0;
    if (typeof this.__diaAutoBarTimer !== 'number') this.__diaAutoBarTimer = 0.3;
    this.__diaAutoBarTimer -= dt;
    if (this.__diaAutoBarTimer <= 0) {
      const len = learnedList.length;
      let chosenOffset = -1;
      for (let step = 0; step < len; step++) {
        const idx = (this.__diaAutoFallbackCursor + step) % len;
        const candidate = learnedList[idx];
        const isSummon = Boolean(SUMMON_SKILL_CONFIG[candidate.skillId]);
        if (hasMobs || isSummon) {
          chosenOffset = idx;
          break;
        }
      }
      if (chosenOffset >= 0) {
        const entry = learnedList[chosenOffset];
        fireDiaSkillInTower(this, classId, entry.skill, entry.rank, now);
        this.__diaAutoFallbackCursor = (chosenOffset + 1) % len;
        this.__diaAutoBarTimer = 0.85;
      } else {
        this.__diaAutoBarTimer = 0.35;
      }
    }
  };

  proto.__drawDiaPlayerUnderfootAura = function (
    this: any,
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    rx: number,
    nowMs: number,
  ) {
    return renderDiaArenaPlayerUnderfootAura(ctx, x, y, rx, nowMs);
  };

  proto.render = function (this: any, now: number) {
    origRender.call(this, now);
    renderDiaEntities(this, now || performance.now());
  };
}
