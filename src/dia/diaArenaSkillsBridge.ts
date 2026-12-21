import { QuestArenaEngine } from '../quest/arenaEngine';
import {
  DIA_CLASS_MAP,
  findSkillInClass,
  type DiaClassId,
  type DiaSkillDef,
  type DiaSkillIconKind,
} from './diaSkillsData';
import {
  collectDiaDropPayload,
  getDiaRpgState,
  grantAndInvestDiaSkillFromTower,
  pickDiaSkillChoices,
  type DiaRpgProfile,
} from './diaRpgState';
import {
  rollD2MonsterDrops,
  type DiaDropPayload,
  type DiaMonsterArchetype,
} from './diaDropEngine';
import {
  ALL_DIA_COMBAT_SPRITE_KEYS,
  getDiaCombatSpriteUrl,
  getDiaSkillIconUrl,
  type DiaCombatSpriteKey,
} from './diaSkillSpriteMap';

/* ============================================================================
 * 1. Dedicated Combat Sprite Loader (48 Alpha-Matted Summons, Projectiles, Props)
 *    Completely decoupled from the 240 Carved Slate-Stone UI Skill Tiles!
 * ========================================================================== */

const COMBAT_SPRITE_CACHE: Partial<Record<DiaCombatSpriteKey, HTMLImageElement>> = {};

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

function preloadAllCombatSprites(): void {
  if (typeof window === 'undefined') return;
  for (const key of ALL_DIA_COMBAT_SPRITE_KEYS) {
    getDiaCombatSpriteImage(key);
  }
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
  | 'corpse_gore';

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
  // Necromancer Summons (7 distinct authentic D2 types!)
  nec_raise_skeleton: {
    spriteKey: 'sum_nec_skeleton',
    role: 'melee',
    maxCount: (r) => Math.min(8, 3 + Math.floor(r / 2)),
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
    maxCount: (r) => Math.min(5, 2 + Math.floor(r / 2)),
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
    maxCount: (r) => Math.min(5, 2 + Math.floor(r / 3)),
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
    maxCount: (r) => Math.min(4, 2 + Math.floor(r / 3)),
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
    maxCount: (r) => Math.min(4, 2 + Math.floor(r / 3)),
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
    maxCount: (r) => Math.min(5, 2 + Math.floor(r / 3)),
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
    maxCount: (r) => Math.min(4, 2 + Math.floor(r / 3)),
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
    maxCount: (r) => Math.min(5, 2 + Math.floor(r / 3)),
    size: 52,
    speed: 0,
    atkRange: 310,
    atkCd: 0.78,
    duration: 28,
    dmgMult: 1.35,
  },
  // Sorceress 3-Headed Hydra
  sor_hydra: {
    spriteKey: 'sum_sor_hydra',
    role: 'turret',
    maxCount: (r) => Math.min(4, 2 + Math.floor(r / 3)),
    size: 58,
    speed: 0,
    atkRange: 285,
    atkCd: 0.62,
    duration: 22,
    dmgMult: 1.12,
    projSpriteKey: 'proj_fireball',
  },
  // Druid Ravens, Wolves, Grizzly, Spirits & Vines
  dru_raven: {
    spriteKey: 'sum_dru_raven',
    role: 'melee',
    maxCount: (r) => Math.min(5, 2 + Math.floor(r / 2)),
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
    maxCount: (r) => Math.min(5, 2 + Math.floor(r / 2)),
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
    maxCount: (r) => Math.min(3, 2 + Math.floor(r / 3)),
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

export function drawDiabloAuraUnderfoot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  auraId: string,
  nowMs: number,
): void {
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
    ctx.globalAlpha = 0.75 * (1 - waveR);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * (0.45 + waveR * 0.85), ry * (0.45 + waveR * 0.85), 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (auraId === 'pal_conviction') {
    // Verified D2 Conviction: Vivid emerald-green interlocking rune circle underfoot
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.78)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.7, ry * 0.7, 0, 0, Math.PI * 2);
    ctx.stroke();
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
    // Icy blue-lavender pulsing 6-point snowflake starburst
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.95, ry * 0.95, 0, 0, Math.PI * 2);
    ctx.stroke();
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
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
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
  ctx.save();
  ctx.translate(x, y);

  if (curseId === 'nec_amplify_damage') {
    // Verified D2 Amplify Damage: Swirling red-orange flame droplets rising above head
    for (let i = 0; i < 5; i++) {
      const a = t + (i * Math.PI * 2) / 5;
      const ox = Math.cos(a) * 11;
      const oy = Math.sin(a * 1.5) * 4 - ((nowMs * 0.02 + i * 4) % 10);
      ctx.fillStyle = i % 2 === 0 ? '#f97316' : '#ef4444';
      ctx.beginPath();
      ctx.arc(ox, oy, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (curseId === 'nec_decrepify') {
    // Blue smoky chains/skull mist dragging downward
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 6, -3);
      ctx.lineTo(i * 6, 8 + Math.sin(t + i) * 2);
      ctx.stroke();
    }
  } else if (curseId === 'nec_lower_resist') {
    // Tri-elemental prismatic swirling sparks (orange, cyan, green)
    const cols = ['#f97316', '#38bdf8', '#4ade80'];
    for (let i = 0; i < 6; i++) {
      const a = -t * 1.3 + (i * Math.PI) / 3;
      ctx.fillStyle = cols[i % 3];
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 11, Math.sin(a) * 5, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (curseId === 'nec_life_tap') {
    // Crimson inverted triangle & rising blood droplets
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-9, -5);
    ctx.lineTo(9, -5);
    ctx.lineTo(0, 7);
    ctx.closePath();
    ctx.stroke();
  } else if (curseId === 'nec_iron_maiden') {
    // Sharp orange-yellow thorny starburst halo
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 2 + t * 0.5;
      const r = i % 2 === 0 ? 11 : 5;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r * 0.65;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else if (curseId === 'nec_dim_vision') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.stroke();
  } else if (curseId === 'nec_confuse' || curseId === 'stun') {
    ctx.fillStyle = '#fde047';
    for (let i = 0; i < 4; i++) {
      const a = t * 1.4 + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 10, Math.sin(a) * 4.5, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Weaken / Terror / Attract / Hex / Death Mark
    ctx.strokeStyle = curseId === 'war_death_mark' ? '#ef4444' : '#e879f9';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(6, 0);
    ctx.moveTo(0, -5);
    ctx.lineTo(0, 5);
    ctx.stroke();
  }

  ctx.restore();
}

/* ============================================================================
 * 5. Safe Engine Helpers
 * ========================================================================== */

function buildTowerDiaChoices(engine: any) {
  const { profile } = getDiaRpgState();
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

function damageMobWithCurseMod(
  engine: any,
  mob: any,
  rawDmg: number,
  stats: any,
  now: number,
  isElemental = false,
): void {
  if (!mob || typeof mob !== 'object' || mob.hp <= 0) return;
  let mult = 1;
  const curse = mob.__diaCurse;
  if (curse && curse.until > now) {
    if (curse.id === 'nec_amplify_damage') mult += 0.45;
    else if (curse.id === 'nec_decrepify') mult += 0.3;
    else if (curse.id === 'nec_lower_resist' && isElemental) mult += 0.45;
    else if (curse.id === 'war_death_mark' || curse.id === 'war_hex_bane') mult += 0.32;
    else if (curse.id === 'nec_life_tap' && engine.hp < engine.maxHp) {
      engine.hp = Math.min(engine.maxHp, engine.hp + Math.max(2, Math.round(rawDmg * 0.12)));
    }
  }
  engine.damageMob?.(mob, Math.max(1, Math.round(rawDmg * mult)), stats, now);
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
  arr.push({ ...proj, trail: [{ x: proj.x, y: proj.y }], hitIds: new Set() });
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
    life: 0.52,
    maxLife: 0.52,
    color: '#dc2626',
    secondaryColor: '#f97316',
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

  // In D2, Necromancer can only keep ONE Golem type active at a time (Clay, Blood, Iron, or Fire)
  if (skill.id.endsWith('_golem')) {
    for (let i = summons.length - 1; i >= 0; i--) {
      if (summons[i].skillId.endsWith('_golem') && summons[i].skillId !== skill.id) {
        summons.splice(i, 1);
      }
    }
  }

  const color = ICON_COLOR[skill.icon] || '#86efac';
  const targetMax = cfg.maxCount(rank);
  const existing = summons.filter((s) => s.skillId === skill.id);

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
    const spawnCount = existing.length === 0 ? Math.min(2, targetMax) : 1;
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
) {
  const { profile } = getDiaRpgState();
  const stats = engine.cachedStats || {
    attackPower: 24,
    critChance: 10,
    critDamage: 160,
    lifesteal: 0,
  };
  const baseAtk = stats.attackPower || 24;
  const rankMult = 1 + (rank - 1) * 0.24 + (skill.reqLevel / 30) * 0.65;
  const baseDmg = Math.max(12, Math.round(baseAtk * 1.16 * rankMult));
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
      for (const m of queryMobsSafe(engine, px, py, 210)) {
        damageMobWithCurseMod(engine, m, Math.round(baseDmg * 0.68), stats, now, true);
        if (engine.status !== 'running') return;
        m.chillUntil = Math.max(m.chillUntil || 0, now + 2600);
        m.slowTimer = Math.max(m.slowTimer || 0, 2.4);
      }
    } else if (skill.id === 'pal_holy_shock') {
      for (const m of queryMobsSafe(engine, px, py, 230).slice(0, 4)) {
        damageMobWithCurseMod(engine, m, Math.round(baseDmg * 0.92), stats, now, true);
        if (engine.status !== 'running') return;
        pushArcEffect(engine, {
          kind: 'sky_bolt',
          x: m.x,
          y: m.y,
          angle: 0,
          radius: 36,
          life: 0.25,
          maxLife: 0.25,
          color: '#ffffff',
          secondaryColor: '#38bdf8',
        });
      }
    } else if (skill.id === 'pal_holy_fire') {
      for (const m of queryMobsSafe(engine, px, py, 200)) {
        damageMobWithCurseMod(engine, m, Math.round(baseDmg * 0.65), stats, now, true);
        if (engine.status !== 'running') return;
        m.burnTimer = Math.max(m.burnTimer || 0, 2.2);
      }
    } else if (skill.id === 'pal_sanctuary') {
      for (const m of queryMobsSafe(engine, px, py, 165)) {
        damageMobWithCurseMod(engine, m, Math.round(baseDmg * 0.75), stats, now, true);
        if (engine.status !== 'running') return;
        const ka = Math.atan2(m.y - py, m.x - px);
        m.x += Math.cos(ka) * 18;
        m.y += Math.sin(ka) * 18;
      }
    } else if (skill.id === 'pal_conviction') {
      for (const m of queryMobsSafe(engine, px, py, 230)) {
        m.__diaCurse = { id: 'nec_lower_resist', until: now + 3500 };
      }
    } else if (skill.id === 'pal_prayer' || skill.id === 'pal_cleansing' || skill.id === 'pal_redemption' || skill.id === 'pal_meditation') {
      if (engine.hp < engine.maxHp) {
        engine.hp = Math.min(engine.maxHp, engine.hp + Math.max(3, Math.round((engine.maxHp || 100) * 0.03)));
      }
      if (engine.mp < engine.maxMp) {
        engine.mp = Math.min(engine.maxMp, engine.mp + 6);
      }
    }
    return;
  }

  pushFloatingTextSafe(engine, px, py - 34, `[${skillLabel}]`, color, 0.78, false);
  engine.triggerPlayerAtkAnim?.(now, 210);

  // =========================================================================
  // NECROMANCER SKILLS (Teeth, Bone Spear, Bone Spirit, Bone Armor, Wall, Prison, CE, Poison, 10 Curses)
  // =========================================================================
  if (skill.id === 'nec_teeth') {
    const count = Math.min(11, 4 + rank);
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
      vx: Math.cos(ang) * 620,
      vy: Math.sin(ang) * 620,
      speed: 620,
      size: 56,
      hitRadius: 26,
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
    // Authentic D2 Poison Nova: 360-degree expanding ring of 24 acid-green poison puffs!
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
    return;
  }

  // All 10 Necromancer Curses + Warlock Hexes / Death Mark
  if (skill.id.startsWith('nec_') && DIA_CLASS_MAP.necromancer.trees[2].skills.some((s) => s.id === skill.id)) {
    const r = 140 + rank * 6;
    const hitMobs = queryMobsSafe(engine, tx, ty, r);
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
    }
    pushArcEffect(engine, {
      kind: 'ring_nova',
      x: tx,
      y: ty,
      angle: 0,
      radius: r,
      life: 0.42,
      maxLife: 0.42,
      color: skill.id === 'nec_decrepify' ? '#60a5fa' : skill.id === 'nec_lower_resist' ? '#4ade80' : '#f97316',
      secondaryColor: '#dc2626',
    });
    return;
  }

  // =========================================================================
  // PALADIN COMBAT SKILLS (Blessed Hammer, Fist of the Heavens, Holy Bolt, Zeal, Smite, Charge, Holy Shield)
  // =========================================================================
  if (skill.id === 'pal_blessed_hammer') {
    // Verified D2 Blessed Hammer: Originates at ~9 o'clock (Math.PI) and spirals clockwise outward!
    const count = rank >= 8 ? 2 : 1;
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
      engine.hp = Math.min(engine.maxHp, engine.hp + Math.max(3, Math.round(engine.maxHp * 0.025)));
    }
    return;
  }

  if (skill.id === 'pal_holy_shield') {
    engine.__diaHolyShieldUntil = now + 18000;
    pushArcEffect(engine, {
      kind: 'ring_nova',
      x: px,
      y: py,
      angle: 0,
      radius: 68,
      life: 0.45,
      maxLife: 0.45,
      color: '#fef08a',
      secondaryColor: '#d4af37',
    });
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
      damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.05), stats, now, true);
      if (engine.status !== 'running') return;
      m.chillUntil = Math.max(m.chillUntil || 0, now + 3200);
      m.slowTimer = Math.max(m.slowTimer || 0, 3.0);
    }
    pushArcEffect(engine, {
      kind: 'frost_nova',
      x: px,
      y: py,
      angle: 0,
      radius: 165,
      life: 0.48,
      maxLife: 0.48,
      color: '#e0f2fe',
      secondaryColor: '#38bdf8',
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
    const count = Math.min(11, 4 + rank);
    for (let i = 0; i < count; i++) {
      const a = ang + (i - (count - 1) * 0.5) * 0.17;
      pushSpriteProjectile(engine, {
        spriteKey: 'proj_holy_bolt',
        x: px,
        y: py,
        vx: Math.cos(a) * 290,
        vy: Math.sin(a) * 290,
        speed: 290,
        size: 22,
        hitRadius: 16,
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

  if (skill.id === 'sor_nova' || skill.id === 'sor_static_field') {
    const r = skill.id === 'sor_static_field' ? 210 : 175;
    for (const m of queryMobsSafe(engine, px, py, r)) {
      damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.18), stats, now, true);
      if (engine.status !== 'running') return;
    }
    pushArcEffect(engine, {
      kind: 'lightning_nova',
      x: px,
      y: py,
      angle: 0,
      radius: r,
      life: 0.42,
      maxLife: 0.42,
      color: '#ffffff',
      secondaryColor: '#38bdf8',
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
    return;
  }

  if (skill.id === 'sor_teleport') {
    pushArcEffect(engine, {
      kind: 'lightning_nova',
      x: px,
      y: py,
      angle: 0,
      radius: 62,
      life: 0.32,
      maxLife: 0.32,
      color: '#ffffff',
      secondaryColor: '#bae6fd',
    });
    return;
  }

  // =========================================================================
  // AMAZON BOW, PASSIVE & JAVELIN SKILLS
  // =========================================================================
  if (classId === 'amazon' && DIA_CLASS_MAP.amazon.trees[0].skills.some((s) => s.id === skill.id)) {
    const isMulti = skill.id === 'ama_multiple_shot';
    const isStrafe = skill.id === 'ama_strafe';
    const isGuided = skill.id === 'ama_guided_arrow';
    const isCold = skill.icon === 'cold';
    const isFire = skill.icon === 'fire';
    const count = isMulti ? Math.min(11, 5 + Math.floor(rank / 2)) : isStrafe ? 5 : 1;
    const spread = isMulti ? 0.11 : 0.24;

    for (let i = 0; i < count; i++) {
      const a = isStrafe
        ? ang + (i - 2) * 0.32
        : ang + (i - (count - 1) * 0.5) * spread;
      pushSpriteProjectile(engine, {
        spriteKey: isCold ? 'proj_ice_bolt' : isFire ? 'proj_fireball' : 'proj_arrow',
        x: px,
        y: py,
        vx: Math.cos(a) * 560,
        vy: Math.sin(a) * 560,
        speed: 560,
        size: 38,
        hitRadius: 20,
        dmg: Math.round(baseDmg * (isMulti ? 0.76 : 1.24)),
        pierce: (profile.skills['ama_pierce'] || 0) > 0 ? 4 : 2,
        life: 1.35,
        maxLife: 1.35,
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
        additive: isCold || isFire || skill.id === 'ama_magic_arrow',
        color,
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
      life: 0.45,
      maxLife: 0.45,
      color: '#fef08a',
      secondaryColor: '#c084fc',
    });
    return;
  }

  if (classId === 'amazon' && DIA_CLASS_MAP.amazon.trees[2].skills.some((s) => s.id === skill.id)) {
    if (skill.id === 'ama_lightning_fury' || skill.id === 'ama_lightning_bolt' || skill.id === 'ama_poison_javelin' || skill.id === 'ama_plague_javelin') {
      const isPoison = skill.icon === 'poison';
      pushSpriteProjectile(engine, {
        spriteKey: 'proj_javelin',
        x: px,
        y: py,
        vx: Math.cos(ang) * 540,
        vy: Math.sin(ang) * 540,
        speed: 540,
        size: 46,
        hitRadius: 24,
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
        additive: false,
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
          spriteKey: 'proj_holy_bolt',
          x: px,
          y: py,
          vx: Math.cos(a) * 320,
          vy: Math.sin(a) * 320,
          speed: 320,
          size: 22,
          hitRadius: 16,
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
        radius: 135,
        life: 7.0,
        maxLife: 7.0,
        tickTimer: 0.5,
        dmg: Math.round(baseDmg * 0.5),
        color: '#86efac',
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
            : skill.id === 'bar_howl'
              ? '#4ade80'
              : '#f8fafc';
    const r = 155 + rank * 5;
    for (const m of queryMobsSafe(engine, px, py, r)) {
      if (skill.id === 'bar_war_cry' || skill.id === 'bar_battle_cry' || skill.id === 'bar_taunt') {
        damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.15), stats, now, false);
        if (engine.status !== 'running') return;
        if (skill.id === 'bar_war_cry') {
          m.__diaCurse = { id: 'stun', until: now + 2600 };
          m.slowTimer = Math.max(m.slowTimer || 0, 2.4);
        }
      }
    }
    if (skill.id === 'bar_battle_orders' || skill.id === 'bar_find_potion') {
      engine.hp = Math.min(engine.maxHp, engine.hp + Math.max(5, Math.round(engine.maxHp * 0.05)));
      engine.mp = Math.min(engine.maxMp, engine.mp + 8);
    }
    engine.__diaBarbCryColor = cryColor;
    engine.__diaBarbCryUntil = now + 12000;
    pushArcEffect(engine, {
      kind: 'ring_nova',
      x: px,
      y: py,
      angle: 0,
      radius: r,
      life: 0.48,
      maxLife: 0.48,
      color: cryColor,
      secondaryColor: '#fde68a',
    });
    return;
  }

  if (skill.id === 'bar_whirlwind') {
    for (const m of queryMobsSafe(engine, px, py, 130)) {
      damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.45), stats, now, false);
      if (engine.status !== 'running') return;
    }
    pushArcEffect(engine, {
      kind: 'whirlwind_spin',
      x: px,
      y: py,
      angle: now * 0.01,
      radius: 118,
      life: 0.55,
      maxLife: 0.55,
      color: '#f8fafc',
      secondaryColor: '#94a3b8',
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

  if (skill.id === 'asn_fade') {
    engine.__diaFadeUntil = now + 22000;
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
        size: skill.id === 'dru_tornado' ? 62 : 40,
        hitRadius: skill.id === 'dru_tornado' ? 34 : 22,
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
    pushGroundZone(engine, {
      kind:
        skill.id === 'dru_fissure'
          ? 'fissure'
          : skill.id === 'dru_volcano'
            ? 'volcano'
            : 'armageddon',
      x: skill.id === 'dru_armageddon' ? px : tx,
      y: skill.id === 'dru_armageddon' ? py : ty,
      angle: 0,
      radius: skill.id === 'dru_armageddon' ? 165 : 108,
      life: 3.8,
      maxLife: 3.8,
      tickTimer: 0.15,
      dmg: Math.round(baseDmg * 0.92),
      color: '#f97316',
      followPlayer: skill.id === 'dru_armageddon',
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

  if (skill.id === 'dru_shock_wave') {
    for (const m of queryMobsSafe(engine, px + Math.cos(ang) * 80, py + Math.sin(ang) * 80, 115)) {
      damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.18), stats, now, false);
      if (engine.status !== 'running') return;
      m.__diaCurse = { id: 'stun', until: now + 3000 };
      m.slowTimer = Math.max(m.slowTimer || 0, 2.8);
    }
    pushArcEffect(engine, {
      kind: 'chevron_wave',
      x: px,
      y: py,
      angle: ang,
      radius: 145,
      life: 0.45,
      maxLife: 0.45,
      color: '#fde68a',
      secondaryColor: '#d97706',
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
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      pushSpriteProjectile(engine, {
        spriteKey: 'proj_fireball',
        x: px,
        y: py,
        vx: Math.cos(a) * 320,
        vy: Math.sin(a) * 320,
        speed: 320,
        size: 32,
        hitRadius: 20,
        dmg: Math.round(baseDmg * 0.88),
        pierce: 3,
        life: 0.8,
        maxLife: 0.8,
        rot: a,
        spinSpeed: 0,
        homing: false,
        burn: true,
        additive: true,
        color: '#f97316',
      });
    }
    return;
  }

  if (skill.id === 'war_flame_wave') {
    for (const m of queryMobsSafe(engine, px + Math.cos(ang) * 110, py + Math.sin(ang) * 110, 130)) {
      damageMobWithCurseMod(engine, m, Math.round(baseDmg * 1.38), stats, now, true);
      if (engine.status !== 'running') return;
      m.burnTimer = Math.max(m.burnTimer || 0, 2.5);
    }
    pushArcEffect(engine, {
      kind: 'chevron_wave',
      x: px,
      y: py,
      angle: ang,
      radius: 175,
      life: 0.55,
      maxLife: 0.55,
      color: '#fde047',
      secondaryColor: '#ea580c',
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
    return;
  }

  if (skill.id === 'war_echoing_strike' || skill.id === 'war_mirrored_blades' || skill.id === 'war_blade_warp') {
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
        size: 48,
        hitRadius: 24,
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
  // DEFAULT AUTHENTIC MELEE CLEAVE / STRIKE (Zeal, Smite, Bash, Frenzy, Berserk, Fury, Maul, Dragon Claw/Talon/Tail)
  // =========================================================================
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
  const stats = engine.cachedStats || {
    attackPower: 24,
    critChance: 10,
    critDamage: 160,
    lifesteal: 0,
  };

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
          damageMobWithCurseMod(engine, m, z.dmg, stats, now, true);
          if (engine.status !== 'running') return;
          m.burnTimer = Math.max(m.burnTimer || 0, 3.0);
        }
        pushArcEffect(engine, {
          kind: 'ring_nova',
          x: z.x,
          y: z.y,
          angle: 0,
          radius: z.radius,
          life: 0.48,
          maxLife: 0.48,
          color: '#fde047',
          secondaryColor: '#ea580c',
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
          damageMobWithCurseMod(engine, m, z.dmg, stats, now, true);
          if (engine.status !== 'running') return;
          m.burnTimer = Math.max(m.burnTimer || 0, 3.5);
        }
        pushArcEffect(engine, {
          kind: 'ring_nova',
          x: z.x,
          y: z.y,
          angle: 0,
          radius: z.radius,
          life: 0.6,
          maxLife: 0.6,
          color: '#fde047',
          secondaryColor: '#dc2626',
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
            damageMobWithCurseMod(engine, m, z.dmg, stats, now, true);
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
              damageMobWithCurseMod(engine, m, m.hp + 999, stats, now, true);
              triggerCorpseExplosionAt(engine, m.x, m.y, 82, z.dmg * 2, stats, now);
            } else {
              damageMobWithCurseMod(engine, m, z.dmg, stats, now, true);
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
      s.life -= dt;
      s.bobPhase += dt * 7;
      if (s.lungeTimer > 0) s.lungeTimer = Math.max(0, s.lungeTimer - dt);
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
        s.atkTimer -= dt;
        if (s.atkTimer <= 0) {
          s.atkTimer = s.atkCd;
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

        s.atkTimer -= dt;
        if (s.atkTimer <= 0 && dist <= s.atkRange + 28) {
          s.atkTimer = s.atkCd;
          s.lungeTimer = 0.18;
          const a = Math.atan2(dy, dx);

          if (s.role === 'melee' || s.role === 'vine') {
            damageMobWithCurseMod(engine, target, s.dmg, stats, now, s.skillId === 'nec_fire_golem');
            engine.spawnParticles?.(target.x, target.y, s.color, 5);
            if (s.skillId === 'nec_clay_golem') {
              target.slowTimer = Math.max(target.slowTimer || 0, 2.5);
            } else if (s.skillId === 'nec_fire_golem' || s.skillId === 'dru_poison_creeper') {
              target.burnTimer = Math.max(target.burnTimer || 0, 2.5);
            } else if ((s.skillId === 'nec_blood_golem' || s.skillId === 'dru_carrion_vine') && engine.hp < engine.maxHp) {
              engine.hp = Math.min(engine.maxHp, engine.hp + Math.max(2, Math.round(s.dmg * 0.08)));
            } else if (s.skillId === 'dru_solar_creeper' && engine.mp < engine.maxMp) {
              engine.mp = Math.min(engine.maxMp, engine.mp + 3);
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
        damageMobWithCurseMod(engine, m, p.dmg, stats, now, p.additive);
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
            damageMobWithCurseMod(engine, sm, Math.round(p.dmg * 0.72), stats, now, true);
            if (engine.status !== 'running') return;
          }
          pushArcEffect(engine, {
            kind: 'ring_nova',
            x: p.x,
            y: p.y,
            angle: 0,
            radius: p.explodeRadius,
            life: 0.36,
            maxLife: 0.36,
            color: p.color,
            secondaryColor: '#ffffff',
          });
        }

        // Verified D2 Amazon Lightning Fury: Javelin explodes into piercing lightning bolts to EVERY nearby monster!
        if (p.lightningFurySplit) {
          p.lightningFurySplit = false;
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

  const { profile } = getDiaRpgState();
  const activeAura = getActivePaladinAura(profile);
  const zones: DiaGroundZone[] = engine.__diaZones || [];
  const arcs: DiaArcEffect[] = engine.__diaArcs || [];
  const summons: DiaSummonEntity[] = engine.__diaSummons || [];
  const projs: DiaSpriteProjectile[] = engine.__diaProjectiles || [];
  const orbitals: DiaOrbitalShield[] = engine.__diaOrbitals || [];
  const hasEnergyShield = (engine.__diaEnergyShieldUntil || 0) > nowMs || (profile.skills['sor_energy_shield'] || 0) > 0;
  const hasHolyShield = (engine.__diaHolyShieldUntil || 0) > nowMs || (profile.skills['pal_holy_shield'] || 0) > 0;
  const hasBarbCry = (engine.__diaBarbCryUntil || 0) > nowMs;

  const dpr: number = engine.dpr || 1;
  const zoomScale: number = engine.zoom || 1.1;
  const viewW = engine.viewportW / zoomScale;
  const viewH = engine.viewportH / zoomScale;
  const camBaseX: number = engine.camInitialized ? engine.camX : engine.playerX;
  const camBaseY: number = engine.camInitialized ? engine.camY : engine.playerY;
  const camX = Math.round(camBaseX - viewW / 2);
  const camY = Math.round(camBaseY - viewH / 2);

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.scale(zoomScale, zoomScale);
  ctx.translate(-camX, -camY);

  // Layer 0: Paladin Active Underfoot Aura & Barbarian Warcry Buff Ring
  if (activeAura) {
    drawDiabloAuraUnderfoot(ctx, engine.playerX, engine.playerY + 14, 46, activeAura, nowMs);
  }
  if (hasBarbCry && engine.__diaBarbCryColor) {
    ctx.save();
    ctx.strokeStyle = engine.__diaBarbCryColor;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(engine.playerX, engine.playerY + 14, 34, 17, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Layer 1: Ground Zones (Meteor Target, Burning Pyres, Fire Wall, Bone Wall/Prison, Sigils, Abyss, Grim Ward)
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    const alpha = Math.min(1, z.life / Math.min(0.5, z.maxLife));
    ctx.save();
    ctx.globalAlpha = alpha;

    if (z.kind === 'meteor_target' || z.kind === 'apocalypse') {
      const p = 1 - z.life / z.maxLife;
      ctx.strokeStyle = z.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(z.x, z.y, z.radius * (1 - p * 0.25), z.radius * 0.55 * (1 - p * 0.25), 0, 0, Math.PI * 2);
      ctx.stroke();
      // Falling meteor sprite plummeting from sky!
      if (z.kind === 'meteor_target') {
        const mImg = getDiaCombatSpriteImage('proj_meteor');
        const my = z.y - (1 - p) * 240;
        const mx = z.x - (1 - p) * 65;
        if (mImg) {
          ctx.drawImage(mImg, mx - 28, my - 28, 56, 56);
        }
      }
    } else if (z.kind === 'firewall' || z.kind === 'burning_pyre' || z.kind === 'fissure' || z.kind === 'volcano') {
      const fImg = getDiaCombatSpriteImage('obj_firewall_flame');
      const cols: number = z.kind === 'firewall' ? 7 : 5;
      for (let c = 0; c < cols; c++) {
        const t = cols <= 1 ? 0 : (c / (cols - 1) - 0.5) * 2;
        const fx =
          z.kind === 'firewall'
            ? z.x + Math.cos(z.angle) * t * z.radius * 0.85
            : z.x + Math.cos(c * 2.3) * z.radius * 0.48;
        const fy =
          z.kind === 'firewall'
            ? z.y + Math.sin(z.angle) * t * z.radius * 0.85
            : z.y + Math.sin(c * 2.3) * z.radius * 0.3;
        if (fImg) {
          const flick = 0.88 + 0.16 * Math.sin(nowMs * 0.018 + c * 1.7);
          ctx.drawImage(fImg, fx - 22, fy - 42 * flick, 44, 52 * flick);
        } else {
          ctx.fillStyle = 'rgba(249, 115, 22, 0.55)';
          ctx.beginPath();
          ctx.arc(fx, fy, 18, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (z.kind === 'bone_wall' || z.kind === 'bone_prison') {
      const bImg = getDiaCombatSpriteImage('obj_bone_pillar');
      const pillars = z.kind === 'bone_prison' ? 10 : 7;
      for (let c = 0; c < pillars; c++) {
        const a = (c / pillars) * Math.PI * 2;
        const t = (c / (pillars - 1) - 0.5) * 2;
        const bx =
          z.kind === 'bone_prison'
            ? z.x + Math.cos(a) * z.radius
            : z.x + Math.cos(z.angle) * t * z.radius;
        const by =
          z.kind === 'bone_prison'
            ? z.y + Math.sin(a) * z.radius * 0.62
            : z.y + Math.sin(z.angle) * t * z.radius;
        if (bImg) {
          ctx.drawImage(bImg, bx - 18, by - 36, 36, 44);
        } else {
          ctx.fillStyle = '#e7e5e4';
          ctx.fillRect(bx - 4, by - 24, 8, 26);
        }
      }
    } else if (z.kind === 'poison_cloud' || z.kind === 'miasma_cloud') {
      const pImg = getDiaCombatSpriteImage(
        z.kind === 'miasma_cloud' ? 'proj_miasma_orb' : 'proj_poison_cloud',
      );
      for (let c = 0; c < 4; c++) {
        const a = nowMs * 0.001 + (c * Math.PI) / 2;
        const cx = z.x + Math.cos(a) * z.radius * 0.35;
        const cy = z.y + Math.sin(a) * z.radius * 0.22;
        if (pImg) {
          ctx.globalAlpha = alpha * 0.65;
          ctx.drawImage(pImg, cx - 28, cy - 28, 56, 56);
        }
      }
    } else if (z.kind === 'abyss') {
      const aImg = getDiaCombatSpriteImage('obj_abyss_rift');
      ctx.translate(z.x, z.y);
      ctx.rotate(nowMs * 0.003);
      if (aImg) {
        ctx.drawImage(aImg, -z.radius * 0.65, -z.radius * 0.65, z.radius * 1.3, z.radius * 1.3);
      } else {
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * 0.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (z.kind === 'grim_ward') {
      const gImg = getDiaCombatSpriteImage('obj_grim_ward');
      if (gImg) {
        ctx.drawImage(gImg, z.x - 26, z.y - 52, 52, 64);
      }
      ctx.strokeStyle = 'rgba(134, 239, 172, 0.5)';
      ctx.beginPath();
      ctx.ellipse(z.x, z.y, z.radius * 0.6, z.radius * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (z.kind.startsWith('sigil_') || z.kind === 'blizzard') {
      ctx.strokeStyle = z.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(z.x, z.y, z.radius, z.radius * 0.56, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (z.kind.startsWith('sigil_')) {
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = nowMs * 0.001 + (k * Math.PI) / 3;
          const px = z.x + Math.cos(a) * z.radius * 0.86;
          const py = z.y + Math.sin(a) * z.radius * 0.48;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Layer 2: Autonomous Summons, Spirits, Vines & Sentry Turrets
  for (let i = 0; i < summons.length; i++) {
    const s = summons[i];
    const img = getDiaCombatSpriteImage(s.spriteKey);
    const bob =
      s.role === 'turret'
        ? Math.sin(s.bobPhase * 0.4) * 1.2
        : Math.abs(Math.sin(s.bobPhase)) * -4.2;
    const lunge = s.lungeTimer > 0 ? (s.facingLeft ? -6 : 6) : 0;

    ctx.save();
    ctx.translate(s.x + lunge, s.y);

    // Authentic D2 Golem & Paladin Party Underfoot Auras!
    if (s.skillId === 'nec_fire_golem') {
      drawDiabloAuraUnderfoot(ctx, 0, s.size * 0.34, s.size * 0.56, 'pal_holy_fire', nowMs);
    } else if (s.skillId === 'nec_iron_golem') {
      drawDiabloAuraUnderfoot(ctx, 0, s.size * 0.34, s.size * 0.52, 'pal_thorns', nowMs);
    } else if (activeAura && s.role !== 'turret') {
      drawDiabloAuraUnderfoot(ctx, 0, s.size * 0.34, s.size * 0.44, activeAura, nowMs);
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, s.size * 0.36, s.size * 0.36, s.size * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();

    if (img) {
      ctx.save();
      if (s.facingLeft) ctx.scale(-1, 1);
      if (s.skillId === 'nec_revive' || s.skillId.startsWith('asn_shadow') || s.skillId === 'dru_spirit_wolf') {
        ctx.globalAlpha = 0.82;
      }
      ctx.drawImage(img, -s.size * 0.55, -s.size * 0.64 + bob, s.size * 1.1, s.size * 1.1);
      ctx.restore();
    } else {
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(0, bob, s.size * 0.28, 0, Math.PI * 2);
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
      ctx.arc(s.facingLeft ? -10 : 10, -8 + bob, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // Layer 3: Overhead Curses on Mobs + Hero Energy Shield / Holy Shield / Orbitals
  for (const m of engine.mobs || []) {
    if (!m || typeof m !== 'object' || m.hp <= 0) continue;
    const curse = m.__diaCurse;
    if (curse && curse.until > nowMs) {
      drawCurseOverhead(ctx, m.x, m.y - 34, curse.id, nowMs);
    }
  }

  if (hasEnergyShield) {
    // Classic Diablo II Golden Energy Shield Sphere hovering above Sorceress's head!
    ctx.save();
    const ey = engine.playerY - 46 + Math.sin(nowMs * 0.005) * 3;
    const grad = ctx.createRadialGradient(engine.playerX - 3, ey - 3, 2, engine.playerX, ey, 11);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.45, '#fde047');
    grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(engine.playerX, ey, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (hasHolyShield) {
    ctx.save();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(engine.playerX + (engine.playerFacingLeft ? -14 : 14), engine.playerY - 6, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (let i = 0; i < orbitals.length; i++) {
    const o = orbitals[i];
    const ox = engine.playerX + Math.cos(o.angle) * o.radius;
    const oy = engine.playerY + Math.sin(o.angle) * o.radius * 0.62;
    ctx.save();
    ctx.translate(ox, oy);
    if (o.orbColor) {
      // Assassin Martial Arts Charge-Up Glowing Orb!
      ctx.fillStyle = o.orbColor;
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-1.5, -1.5, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (o.spriteKey) {
      const img = getDiaCombatSpriteImage(o.spriteKey);
      ctx.rotate(o.angle + Math.PI * 0.5);
      if (img) {
        ctx.drawImage(img, -o.size * 0.5, -o.size * 0.5, o.size, o.size);
      }
    }
    ctx.restore();
  }

  // Layer 4: Projectiles with Silky Luminous Motion Ribbons (Zero Black Smudge!)
  for (let i = 0; i < projs.length; i++) {
    const p = projs[i];
    if (p.trail.length > 2) {
      ctx.save();
      ctx.strokeStyle = p.color;
      for (let t = 1; t < p.trail.length; t++) {
        const frac = t / p.trail.length;
        ctx.globalAlpha = frac * 0.42;
        ctx.lineWidth = Math.max(1.5, p.size * 0.16 * frac);
        ctx.beginPath();
        ctx.moveTo(p.trail[t - 1].x, p.trail[t - 1].y);
        ctx.lineTo(p.trail[t].x, p.trail[t].y);
        ctx.stroke();
      }
      ctx.restore();
    }

    const img = getDiaCombatSpriteImage(p.spriteKey);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    if (p.additive && engine.perfTier !== 'low') {
      ctx.globalCompositeOperation = 'lighter';
    }
    if (img) {
      ctx.drawImage(img, -p.size * 0.5, -p.size * 0.5, p.size, p.size);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, p.hitRadius * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Layer 5: Jagged Lightning Chains, 360° Novas, Chevrons, Whirlwind & Corpse Explosion Gore
  for (let i = 0; i < arcs.length; i++) {
    const fx = arcs[i];
    const progress = 1 - Math.max(0, fx.life / fx.maxLife);
    const alpha = Math.max(0, 1 - progress);
    ctx.save();
    ctx.globalAlpha = alpha;

    if (fx.kind === 'lightning_chain' && fx.points && fx.points.length > 1) {
      ctx.strokeStyle = fx.secondaryColor;
      ctx.lineWidth = 4.2;
      for (let k = 1; k < fx.points.length; k++) {
        drawJaggedBolt(ctx, fx.points[k - 1].x, fx.points[k - 1].y, fx.points[k].x, fx.points[k].y, fx.seed + k);
      }
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 1.8;
      for (let k = 1; k < fx.points.length; k++) {
        drawJaggedBolt(ctx, fx.points[k - 1].x, fx.points[k - 1].y, fx.points[k].x, fx.points[k].y, fx.seed + k);
      }
    } else if (fx.kind === 'sky_bolt') {
      ctx.strokeStyle = fx.secondaryColor;
      ctx.lineWidth = 6;
      drawJaggedBolt(ctx, fx.x - 18, fx.y - 240, fx.x, fx.y, fx.seed);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      drawJaggedBolt(ctx, fx.x - 18, fx.y - 240, fx.x, fx.y, fx.seed);
    } else if (fx.kind === 'lightning_nova') {
      const r = fx.radius * (0.2 + progress * 0.85);
      ctx.strokeStyle = fx.secondaryColor;
      ctx.lineWidth = 2.2;
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        drawJaggedBolt(
          ctx,
          fx.x + Math.cos(a) * r * 0.55,
          fx.y + Math.sin(a) * r * 0.36,
          fx.x + Math.cos(a) * r,
          fx.y + Math.sin(a) * r * 0.65,
          fx.seed + k,
        );
      }
    } else if (fx.kind === 'frost_nova') {
      const r = fx.radius * (0.2 + progress * 0.85);
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 2.4;
      for (let k = 0; k < 20; k++) {
        const a = (k / 20) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(fx.x + Math.cos(a) * r * 0.65, fx.y + Math.sin(a) * r * 0.42);
        ctx.lineTo(fx.x + Math.cos(a) * r, fx.y + Math.sin(a) * r * 0.65);
        ctx.stroke();
      }
    } else if (fx.kind === 'chevron_wave') {
      const dist = fx.radius * (0.25 + progress * 0.85);
      const cx = fx.x + Math.cos(fx.angle) * dist;
      const cy = fx.y + Math.sin(fx.angle) * dist;
      const perp = fx.angle + Math.PI * 0.5;
      const wing = 58 + progress * 34;
      ctx.strokeStyle = fx.secondaryColor;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(perp) * wing - Math.cos(fx.angle) * 28, cy + Math.sin(perp) * wing - Math.sin(fx.angle) * 28);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx - Math.cos(perp) * wing - Math.cos(fx.angle) * 28, cy - Math.sin(perp) * wing - Math.sin(fx.angle) * 28);
      ctx.stroke();
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (fx.kind === 'whirlwind_spin') {
      ctx.translate(fx.x, fx.y);
      for (let k = 0; k < 3; k++) {
        ctx.strokeStyle = k === 0 ? fx.color : fx.secondaryColor;
        ctx.lineWidth = 3 - k * 0.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, fx.radius * (0.55 + k * 0.18), fx.radius * (0.32 + k * 0.1), progress * 9 + k, 0, Math.PI * 1.45);
        ctx.stroke();
      }
    } else if (fx.kind === 'slash_flurry') {
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.radius * 0.68, fx.angle - 0.85, fx.angle + 0.85);
      ctx.stroke();
    } else if (fx.kind === 'corpse_gore') {
      const r = fx.radius * (0.28 + progress * 0.72);
      ctx.fillStyle = 'rgba(185, 28, 28, 0.45)';
      ctx.beginPath();
      ctx.ellipse(fx.x, fx.y, r * 0.75, r * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = fx.secondaryColor;
      ctx.lineWidth = 3;
      ctx.stroke();
    } else {
      const r = fx.radius * (0.25 + progress * 0.75);
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(fx.x, fx.y, r, r * 0.58, 0, 0, Math.PI * 2);
      ctx.stroke();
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

export function renderDiaFieldHeroPresence(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  zoom: number,
  nowMs: number,
): void {
  const { profile } = getDiaRpgState();
  if (!profile.classId) return;

  // 1. Paladin active underfoot aura on the 2:1 isometric field
  const activeAura = getActivePaladinAura(profile);
  if (activeAura) {
    drawDiabloAuraUnderfoot(ctx, sx, sy + 2 * zoom, 26 * zoom, activeAura, nowMs);
  }

  // 2. Sorceress overhead Energy Shield golden orb
  if ((profile.skills['sor_energy_shield'] || 0) > 0) {
    const ey = sy - 36 * zoom + Math.sin(nowMs * 0.005) * 2 * zoom;
    ctx.save();
    ctx.fillStyle = '#fde047';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(sx, ey, 5.5 * zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 3. Orbiting Bone Armor / Frozen Armor / Blade Shield / Hurricane / Levitation Sword
  const orbitSpec: Array<[string, DiaCombatSpriteKey]> = [
    ['nec_bone_armor', 'proj_bone_shield'],
    ['sor_frozen_armor', 'proj_ice_bolt'],
    ['sor_shiver_armor', 'proj_ice_bolt'],
    ['sor_chilling_armor', 'proj_ice_bolt'],
    ['asn_blade_shield', 'proj_shuriken'],
    ['dru_cyclone_armor', 'proj_tornado'],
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

  // 4. Following Diablo II Summons beside the hero on the Field!
  const activeSummons: Array<{ key: DiaCombatSpriteKey; count: number; size: number }> = [];
  for (const [skId, rank] of Object.entries(profile.skills)) {
    if (!rank || rank <= 0) continue;
    const cfg = SUMMON_SKILL_CONFIG[skId];
    if (!cfg || cfg.role === 'turret') continue;
    activeSummons.push({
      key: cfg.spriteKey,
      count: Math.min(3, cfg.maxCount(rank)),
      size: Math.min(34, cfg.size * 0.52),
    });
  }
  let slot = 0;
  for (const entry of activeSummons.slice(0, 3)) {
    const img = getDiaCombatSpriteImage(entry.key);
    if (!img) continue;
    for (let c = 0; c < entry.count && slot < 5; c++, slot++) {
      const a = (slot / 5) * Math.PI * 2 + 0.6;
      const fx = sx + Math.cos(a) * 34 * zoom;
      const fy = sy + Math.sin(a) * 18 * zoom;
      const bob = Math.abs(Math.sin(nowMs * 0.005 + slot)) * -2.5 * zoom;
      const sz = entry.size * zoom;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.36)';
      ctx.beginPath();
      ctx.ellipse(fx, fy + sz * 0.36, sz * 0.32, sz * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(img, fx - sz * 0.5, fy - sz * 0.62 + bob, sz, sz);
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

  const { profile } = getDiaRpgState();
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

export function getActiveDiaArenaEngine(): any {
  return activeArenaEngine;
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

function makeFakeArenaEquipFromD2(d2: DiaDropPayload, mlvl: number): any {
  return {
    id: `dia-arena-drop-${d2.uid}`,
    slot: d2.item?.slot === 'armor' || d2.item?.slot === 'helm' ? 'armor' : 'weapon',
    rarity: mapD2DropToArenaLegacyRarity(d2),
    nameKo: d2.labelKo,
    nameEn: d2.labelEn,
    iconUrl: d2.iconUrl,
    level: mlvl,
    atk: 0,
    def: 0,
    hp: 0,
    __diaDrop: d2,
  };
}

export function drainDiaArenaDropsFromEarned(arena: any): void {
  if (!arena || !Array.isArray(arena.itemsEarned) || arena.itemsEarned.length === 0) return;
  for (let i = arena.itemsEarned.length - 1; i >= 0; i--) {
    const entry = arena.itemsEarned[i];
    const d2 = entry?.__diaDrop as (DiaDropPayload & { __collected?: boolean }) | undefined;
    if (!d2) continue;
    if (!d2.__collected) {
      const ok = collectDiaDropPayload(d2, false);
      if (ok) {
        d2.__collected = true;
      }
    }
    arena.itemsEarned.splice(i, 1);
  }
  if (arena.pendingVictoryPayload && Array.isArray(arena.pendingVictoryPayload.itemsEarned)) {
    arena.pendingVictoryPayload.itemsEarned = arena.pendingVictoryPayload.itemsEarned.filter(
      (eq: any) => !eq?.__diaDrop,
    );
  }
}

let installed = false;


export function installDiaArenaSkillsBridge(): void {
  if (installed) return;
  installed = true;
  preloadAllCombatSprites();
  installTowerLevelUpMarbleObserver();

  const proto = QuestArenaEngine.prototype as any;
  const origOpenNextLevelUpChoice = proto.openNextLevelUpChoice;
  const origTriggerLevelUpForTest = proto.triggerLevelUpForTest;
  const origResolveLevelUpChoice = proto.resolveLevelUpChoice;
  const origHandleMobKilled = proto.handleMobKilled;
  const origGetDashCooldownDuration = proto.getDashCooldownDuration;
  const origDetach = proto.detach;
  const origUpdate = proto.update;
  const origRender = proto.render;

  if (typeof origGetDashCooldownDuration === 'function') {
    proto.getDashCooldownDuration = function (this: any) {
      if (getDiaRpgState().derived.teleport) {
        return 0.6;
      }
      return origGetDashCooldownDuration.call(this);
    };
  }

  if (typeof origHandleMobKilled === 'function') {
    proto.handleMobKilled = function (this: any, mob: any) {
      activeArenaEngine = this;
      const { profile, derived } = getDiaRpgState();
      const mlvl = Math.max(
        1,
        profile.level || 1,
        (this.config?.dropLevel || 1) * 3,
        (this.config?.episode || 1) * 4,
      );
      const spriteStr = String(mob?.spriteId || mob?.kind || '');
      const archetype: DiaMonsterArchetype = mob?.isBoss
        ? 'act_boss'
        : mob?.isElite
          ? 'unique_elite'
          : /wraith|ghost|specter|skeleton|lich|bat/i.test(spriteStr)
            ? 'wraith_ghost'
            : 'normal_h2h';
      const d2Drops = rollD2MonsterDrops({
        mlvl,
        archetype,
        playersCount: profile.playersCount,
        magicFind: derived.magicFind,
      });
      if (Array.isArray(this.drops) && d2Drops.length > 0) {
        d2Drops.forEach((d2, idx) => {
          const angle = (idx / Math.max(1, d2Drops.length)) * Math.PI * 2 + Math.random() * 0.4;
          const dist = mob?.isBoss ? 18 + idx * 12 : 10 + idx * 9;
          this.drops.push({
            x: (mob?.x || this.playerX || 0) + Math.cos(angle) * dist,
            y: (mob?.y || this.playerY || 0) + Math.sin(angle) * dist,
            kind: 'equip',
            value: 1,
            equip: makeFakeArenaEquipFromD2(d2, mlvl),
          });
          const rar = d2.item?.rarity;
          if (rar === 'unique' || rar === 'runeword' || rar === 'set' || d2.kind === 'rune') {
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
    if (typeof optionId === 'string' && optionId.startsWith('dia:')) {
      if (!this.levelUpChoices) return;
      const skillId = optionId.slice(4);
      const { skill, newRank } = grantAndInvestDiaSkillFromTower(skillId);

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
    origUpdate.call(this, dt, now);
    drainDiaArenaDropsFromEarned(this);
    updateDiaEntities(this, dt, now);

    if (this.status !== 'running') return;

    const { profile } = getDiaRpgState();
    const classId: DiaClassId | null = profile.classId;
    if (!classId) return;

    if (!this.__diaSkillTimers) this.__diaSkillTimers = {};
    const timers: Record<string, number> = this.__diaSkillTimers;

    const hasMobs = Array.isArray(this.mobs) && this.mobs.length > 0;
    let firedThisFrame = 0;

    for (const [skillId, rank] of Object.entries(profile.skills)) {
      if (!rank || rank <= 0) continue;
      const skill = findSkillInClass(classId, skillId);
      if (!skill) continue;

      const isSummon = Boolean(SUMMON_SKILL_CONFIG[skillId]);
      if (!isSummon && !hasMobs) continue;

      if (timers[skillId] === undefined) {
        timers[skillId] = isSummon ? 0.1 : 0.3 + Math.random() * 0.45;
      }
      timers[skillId] -= dt;
      if (timers[skillId] <= 0 && firedThisFrame < 3) {
        const baseCd = isSummon
          ? 3.2
          : Math.max(1.28, 3.2 - rank * 0.12 - (skill.reqLevel >= 24 ? 0.18 : 0));
        timers[skillId] = baseCd;
        fireDiaSkillInTower(this, classId, skill, rank, now);
        firedThisFrame += 1;
        if (this.status !== 'running') return;
      }
    }
  };

  proto.render = function (this: any, now: number) {
    origRender.call(this, now);
    renderDiaEntities(this, now || performance.now());
  };
}
