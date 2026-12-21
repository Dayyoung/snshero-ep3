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
} from './diaRpgState';
import {
  rollD2MonsterDrops,
  type DiaDropPayload,
  type DiaMonsterArchetype,
} from './diaDropEngine';
import {
  ALL_DIA_SKILL_SPRITE_KEYS,
  getDiaSkillSpriteKey,
  getDiaSkillSpriteUrlBySkillId,
  type DiaSkillSpriteKey,
} from './diaSkillSpriteMap';

/* ============================================================================
 * 1. Bespoke 28-Sprite Asset Loader (Zero Recycling Across Classes/Trees)
 * ========================================================================== */

const SKILL_SPRITE_CACHE: Partial<Record<DiaSkillSpriteKey, HTMLImageElement>> = {};

function getSkillSpriteImage(key: DiaSkillSpriteKey): HTMLImageElement | null {
  if (typeof window === 'undefined') return null;
  let img = SKILL_SPRITE_CACHE[key];
  if (!img) {
    img = new Image();
    img.src = `/dia-assets/skills/${key}.png`;
    SKILL_SPRITE_CACHE[key] = img;
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

function preloadAllSkillSprites(): void {
  if (typeof window === 'undefined') return;
  for (const key of ALL_DIA_SKILL_SPRITE_KEYS) {
    getSkillSpriteImage(key);
  }
}

/* ============================================================================
 * 2. Runtime Combat Entities (Summons, Projectiles, Orbitals, Ground VFX)
 * ========================================================================== */

interface DiaVfxBurst {
  spriteKey: DiaSkillSpriteKey;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  rot: number;
  rotSpeed: number;
  ringColor: string;
  additive: boolean;
}

interface DiaSummonEntity {
  id: string;
  skillId: string;
  spriteKey: DiaSkillSpriteKey;
  role: 'melee' | 'ranged' | 'turret';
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
  projSpriteKey?: DiaSkillSpriteKey;
}

interface DiaSpriteProjectile {
  spriteKey: DiaSkillSpriteKey;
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
  spiralOriginX?: number;
  spiralOriginY?: number;
  spiralAngle?: number;
  spiralRadius?: number;
  orbSprayTimer?: number;
  explodeRadius?: number;
  chill?: boolean;
  burn?: boolean;
  splitOnHit?: boolean;
  color: string;
  hitIds: Set<any>;
}

interface DiaOrbitalShield {
  skillId: string;
  spriteKey: DiaSkillSpriteKey;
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
  bow: '#d4af37',
  spear: '#facc15',
  fire: '#f97316',
  cold: '#38bdf8',
  lightning: '#fde047',
  poison: '#4ade80',
  claw: '#e11d48',
  shadow: '#a855f7',
  trap: '#fb923c',
  skull: '#34d399',
  bone: '#e7e5e4',
  curse: '#c084fc',
  axe: '#ef4444',
  warcry: '#f59e0b',
  mastery: '#d4af37',
  holy: '#fde68a',
  aura_off: '#fbbf24',
  aura_def: '#38bdf8',
  shield: '#60a5fa',
  nature: '#34d399',
  beast: '#d97706',
  demon: '#dc2626',
  eldritch: '#c084fc',
  chaos: '#f43f5e',
  passive: '#d4af37',
  summon: '#34d399',
};

const SUMMON_SKILL_CONFIG: Record<
  string,
  {
    role: 'melee' | 'ranged' | 'turret';
    maxCount: (rank: number) => number;
    size: number;
    speed: number;
    atkRange: number;
    atkCd: number;
    duration: number;
    dmgMult: number;
    projSpriteKey?: DiaSkillSpriteKey;
  }
> = {
  // Necromancer Summons
  nec_raise_skeleton: {
    role: 'melee',
    maxCount: (r) => Math.min(6, 2 + Math.floor(r / 2)),
    size: 46,
    speed: 175,
    atkRange: 46,
    atkCd: 0.72,
    duration: 28,
    dmgMult: 0.72,
  },
  nec_skeleton_mastery: {
    role: 'melee',
    maxCount: (r) => Math.min(4, 1 + Math.floor(r / 2)),
    size: 48,
    speed: 185,
    atkRange: 48,
    atkCd: 0.68,
    duration: 28,
    dmgMult: 0.85,
  },
  nec_raise_skeletal_mage: {
    role: 'ranged',
    maxCount: (r) => Math.min(4, 1 + Math.floor(r / 2)),
    size: 46,
    speed: 145,
    atkRange: 230,
    atkCd: 1.05,
    duration: 28,
    dmgMult: 0.82,
    projSpriteKey: 'nec_bone_spirit',
  },
  nec_clay_golem: {
    role: 'melee',
    maxCount: () => 1,
    size: 62,
    speed: 145,
    atkRange: 58,
    atkCd: 0.95,
    duration: 36,
    dmgMult: 1.25,
  },
  nec_golem_mastery: {
    role: 'melee',
    maxCount: () => 1,
    size: 64,
    speed: 155,
    atkRange: 60,
    atkCd: 0.9,
    duration: 36,
    dmgMult: 1.35,
  },
  nec_blood_golem: {
    role: 'melee',
    maxCount: () => 1,
    size: 64,
    speed: 155,
    atkRange: 60,
    atkCd: 0.88,
    duration: 36,
    dmgMult: 1.4,
  },
  nec_iron_golem: {
    role: 'melee',
    maxCount: () => 1,
    size: 66,
    speed: 155,
    atkRange: 60,
    atkCd: 0.85,
    duration: 36,
    dmgMult: 1.5,
  },
  nec_fire_golem: {
    role: 'melee',
    maxCount: () => 1,
    size: 68,
    speed: 160,
    atkRange: 64,
    atkCd: 0.82,
    duration: 36,
    dmgMult: 1.65,
  },
  nec_revive: {
    role: 'melee',
    maxCount: (r) => Math.min(4, 2 + Math.floor(r / 3)),
    size: 54,
    speed: 185,
    atkRange: 52,
    atkCd: 0.7,
    duration: 30,
    dmgMult: 1.1,
  },
  // Amazon Valkyrie / Decoy
  ama_valkyrie: {
    role: 'melee',
    maxCount: () => 1,
    size: 60,
    speed: 185,
    atkRange: 56,
    atkCd: 0.72,
    duration: 36,
    dmgMult: 1.45,
  },
  ama_decoy: {
    role: 'turret',
    maxCount: () => 1,
    size: 52,
    speed: 0,
    atkRange: 210,
    atkCd: 1.15,
    duration: 24,
    dmgMult: 0.85,
    projSpriteKey: 'ama_bow_arrow',
  },
  // Assassin Shadow Clone & Sentry Traps
  asn_shadow_warrior: {
    role: 'melee',
    maxCount: () => 1,
    size: 54,
    speed: 210,
    atkRange: 52,
    atkCd: 0.62,
    duration: 32,
    dmgMult: 1.25,
  },
  asn_shadow_master: {
    role: 'melee',
    maxCount: () => 1,
    size: 58,
    speed: 225,
    atkRange: 56,
    atkCd: 0.56,
    duration: 36,
    dmgMult: 1.55,
  },
  asn_charged_bolt_sentry: {
    role: 'turret',
    maxCount: (r) => Math.min(3, 1 + Math.floor(r / 2)),
    size: 46,
    speed: 0,
    atkRange: 250,
    atkCd: 0.9,
    duration: 22,
    dmgMult: 0.88,
    projSpriteKey: 'sor_chain_lightning',
  },
  asn_wake_of_fire: {
    role: 'turret',
    maxCount: (r) => Math.min(3, 1 + Math.floor(r / 2)),
    size: 46,
    speed: 0,
    atkRange: 240,
    atkCd: 0.95,
    duration: 22,
    dmgMult: 0.92,
    projSpriteKey: 'sor_fire_meteor',
  },
  asn_lightning_sentry: {
    role: 'turret',
    maxCount: (r) => Math.min(3, 1 + Math.floor(r / 2)),
    size: 50,
    speed: 0,
    atkRange: 270,
    atkCd: 0.82,
    duration: 24,
    dmgMult: 1.15,
    projSpriteKey: 'sor_chain_lightning',
  },
  asn_wake_of_inferno: {
    role: 'turret',
    maxCount: (r) => Math.min(3, 1 + Math.floor(r / 2)),
    size: 50,
    speed: 0,
    atkRange: 250,
    atkCd: 0.85,
    duration: 24,
    dmgMult: 1.12,
    projSpriteKey: 'sor_fire_meteor',
  },
  asn_death_sentry: {
    role: 'turret',
    maxCount: (r) => Math.min(3, 1 + Math.floor(r / 2)),
    size: 52,
    speed: 0,
    atkRange: 280,
    atkCd: 0.78,
    duration: 26,
    dmgMult: 1.28,
    projSpriteKey: 'sor_chain_lightning',
  },
  // Sorceress Hydra
  sor_hydra: {
    role: 'turret',
    maxCount: (r) => Math.min(3, 1 + Math.floor(r / 2)),
    size: 56,
    speed: 0,
    atkRange: 270,
    atkCd: 0.72,
    duration: 22,
    dmgMult: 1.15,
    projSpriteKey: 'sor_fire_meteor',
  },
  // Druid Summons
  dru_raven: {
    role: 'melee',
    maxCount: (r) => Math.min(4, 2 + Math.floor(r / 3)),
    size: 40,
    speed: 230,
    atkRange: 42,
    atkCd: 0.65,
    duration: 26,
    dmgMult: 0.68,
  },
  dru_spirit_wolf: {
    role: 'melee',
    maxCount: (r) => Math.min(4, 2 + Math.floor(r / 2)),
    size: 50,
    speed: 205,
    atkRange: 48,
    atkCd: 0.7,
    duration: 30,
    dmgMult: 0.9,
  },
  dru_dire_wolf: {
    role: 'melee',
    maxCount: (r) => Math.min(3, 1 + Math.floor(r / 2)),
    size: 56,
    speed: 200,
    atkRange: 52,
    atkCd: 0.72,
    duration: 32,
    dmgMult: 1.18,
  },
  dru_grizzly: {
    role: 'melee',
    maxCount: () => 1,
    size: 68,
    speed: 170,
    atkRange: 62,
    atkCd: 0.85,
    duration: 38,
    dmgMult: 1.7,
  },
  // Warlock Bound Demons
  war_summon_goatman: {
    role: 'melee',
    maxCount: (r) => Math.min(3, 1 + Math.floor(r / 2)),
    size: 54,
    speed: 190,
    atkRange: 52,
    atkCd: 0.74,
    duration: 30,
    dmgMult: 1.0,
  },
  war_summon_tainted: {
    role: 'ranged',
    maxCount: (r) => Math.min(3, 1 + Math.floor(r / 2)),
    size: 54,
    speed: 155,
    atkRange: 250,
    atkCd: 0.95,
    duration: 30,
    dmgMult: 1.1,
    projSpriteKey: 'war_chaos_abyss',
  },
  war_summon_defiler: {
    role: 'melee',
    maxCount: (r) => Math.min(2, 1 + Math.floor(r / 4)),
    size: 60,
    speed: 185,
    atkRange: 56,
    atkCd: 0.72,
    duration: 34,
    dmgMult: 1.35,
  },
  war_bind_demon: {
    role: 'melee',
    maxCount: () => 1,
    size: 68,
    speed: 195,
    atkRange: 62,
    atkCd: 0.68,
    duration: 40,
    dmgMult: 1.75,
  },
};

/* ============================================================================
 * 3. Safe Engine Helpers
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
    descKo: `${item.effectKo} · ${cls.nameKo} 전용 스킬 즉시 발동`,
    descEn: `${item.effectEn} · ${cls.nameEn} active combat skill`,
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
    if (m.hp <= 0) continue;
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
    if (m.hp <= 0) continue;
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

function pushFloatingTextSafe(
  engine: any,
  x: number,
  y: number,
  text: string,
  color: string,
  life = 0.95,
  isCrit = false,
) {
  if (typeof engine.pushFloatingNum === 'function') {
    engine.pushFloatingNum({ x, y, text, color, life, isCrit });
  } else if (Array.isArray(engine.floatingNums)) {
    engine.floatingNums.push({ x, y, text, color, life, isCrit });
  }
}

function pushVfxBurst(
  engine: any,
  spriteKey: DiaSkillSpriteKey,
  x: number,
  y: number,
  radius: number,
  ringColor: string,
  duration = 0.85,
  rotSpeed = 1.25,
  additive = true,
) {
  if (!engine.__diaVfxBursts) engine.__diaVfxBursts = [];
  const arr: DiaVfxBurst[] = engine.__diaVfxBursts;
  arr.push({
    spriteKey,
    x,
    y,
    radius,
    life: duration,
    maxLife: duration,
    rot: Math.random() * Math.PI * 2,
    rotSpeed,
    ringColor,
    additive,
  });
  if (arr.length > 32) {
    arr.splice(0, arr.length - 32);
  }
}

function pushSpriteProjectile(engine: any, proj: Omit<DiaSpriteProjectile, 'hitIds'>) {
  if (!engine.__diaProjectiles) engine.__diaProjectiles = [];
  const arr: DiaSpriteProjectile[] = engine.__diaProjectiles;
  arr.push({ ...proj, hitIds: new Set() });
  if (arr.length > 60) {
    arr.splice(0, arr.length - 60);
  }
}

function ensureOrbitalShields(
  engine: any,
  skillId: string,
  spriteKey: DiaSkillSpriteKey,
  count: number,
  radius: number,
  size: number,
  dmg: number,
  color: string,
  duration = 12,
) {
  if (!engine.__diaOrbitals) engine.__diaOrbitals = [];
  const arr: DiaOrbitalShield[] = engine.__diaOrbitals;
  const existing = arr.filter((o) => o.skillId === skillId);
  if (existing.length >= count) {
    for (const o of existing) {
      o.life = Math.max(o.life, duration);
      o.dmg = dmg;
    }
    return;
  }
  const toAdd = count - existing.length;
  for (let i = 0; i < toAdd; i++) {
    arr.push({
      skillId,
      spriteKey,
      angle: ((existing.length + i) / count) * Math.PI * 2,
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

function spawnOrRefreshSummon(
  engine: any,
  classId: DiaClassId,
  skill: DiaSkillDef,
  rank: number,
  baseDmg: number,
) {
  const cfg = SUMMON_SKILL_CONFIG[skill.id];
  if (!cfg) return false;
  if (!engine.__diaSummons) engine.__diaSummons = [];
  const summons: DiaSummonEntity[] = engine.__diaSummons;
  const spriteKey = getDiaSkillSpriteKey(classId, skill.id);
  const color = ICON_COLOR[skill.icon] || '#34d399';
  const targetMax = cfg.maxCount(rank);
  const existing = summons.filter((s) => s.skillId === skill.id);

  // Refresh life & damage of existing summons
  for (const s of existing) {
    s.life = Math.max(s.life, cfg.duration);
    s.dmg = Math.max(8, Math.round(baseDmg * cfg.dmgMult));
  }

  const px = engine.playerX;
  const py = engine.playerY;
  const label = engine.lang === 'ko' ? skill.nameKo : skill.nameEn;

  if (existing.length < targetMax) {
    // Spawn up to 2 at once if empty so Skeletons / Wolves immediately form a pack
    const spawnCount = existing.length === 0 ? Math.min(2, targetMax) : 1;
    for (let i = 0; i < spawnCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = cfg.role === 'turret' ? 54 + Math.random() * 34 : 42 + Math.random() * 28;
      const sx = px + Math.cos(a) * dist;
      const sy = py + Math.sin(a) * dist;
      summons.push({
        id: `${skill.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        skillId: skill.id,
        spriteKey,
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
        atkTimer: 0.2,
        life: cfg.duration,
        maxLife: cfg.duration,
        color,
        bobPhase: Math.random() * Math.PI * 2,
        lungeTimer: 0,
        projSpriteKey: cfg.projSpriteKey,
      });
      pushVfxBurst(engine, spriteKey, sx, sy, 48, color, 0.55, 0.4, false);
      engine.spawnParticles?.(sx, sy, color, 8);
    }
    pushFloatingTextSafe(
      engine,
      px,
      py - 36,
      engine.lang === 'ko' ? `${label} 소환!` : `${label} Summoned!`,
      color,
      1.05,
      true,
    );
  }
  return true;
}

/* ============================================================================
 * 4. Authentic 8-Class Skill Dispatcher (Every Skill Uses Its Own Bespoke Sprite)
 * ========================================================================== */

function fireDiaSkillInTower(
  engine: any,
  classId: DiaClassId,
  skill: DiaSkillDef,
  rank: number,
  now: number,
) {
  const stats = engine.cachedStats || {
    attackPower: 24,
    critChance: 10,
    critDamage: 160,
    lifesteal: 0,
  };
  const baseAtk = stats.attackPower || 24;
  const rankMult = 1 + (rank - 1) * 0.24 + (skill.reqLevel / 30) * 0.65;
  const baseDmg = Math.max(12, Math.round(baseAtk * 1.15 * rankMult));
  const color = ICON_COLOR[skill.icon] || '#d4af37';
  const spriteKey = getDiaSkillSpriteKey(classId, skill.id);
  const px = engine.playerX;
  const py = engine.playerY;
  const nearest = findNearestMobFrom(engine, px, py, 600);
  const tx = nearest ? nearest.x : px + (engine.playerFacingLeft ? -120 : 120);
  const ty = nearest ? nearest.y : py;
  const ang = Math.atan2(ty - py, tx - px);
  const skillLabel = engine.lang === 'ko' ? skill.nameKo : skill.nameEn;

  // A. Real Autonomous Summons & Turrets (Skeletons, Mages, Golems, Valkyrie, Shadow, Sentries, Hydra, Wolves, Grizzly, Demons)
  if (SUMMON_SKILL_CONFIG[skill.id]) {
    spawnOrRefreshSummon(engine, classId, skill, rank, baseDmg);
    engine.triggerPlayerAtkAnim?.(now, 180);
    return;
  }

  pushFloatingTextSafe(engine, px, py - 34, `[${skillLabel}]`, color, 0.85, false);
  engine.triggerPlayerAtkAnim?.(now, 220);

  // B. Necromancer Bone & Poison & Curse signature skills
  if (skill.id === 'nec_teeth') {
    const count = Math.min(7, 3 + Math.floor(rank / 2));
    for (let i = 0; i < count; i++) {
      const a = ang + (i - (count - 1) * 0.5) * 0.16;
      pushSpriteProjectile(engine, {
        spriteKey: 'nec_bone_spear',
        x: px,
        y: py,
        vx: Math.cos(a) * 440,
        vy: Math.sin(a) * 440,
        speed: 440,
        size: 32,
        hitRadius: 20,
        dmg: Math.round(baseDmg * 0.72),
        pierce: 1,
        life: 1.2,
        maxLife: 1.2,
        rot: a,
        spinSpeed: 0,
        homing: false,
        color: '#e7e5e4',
      });
    }
    return;
  }

  if (skill.id === 'nec_bone_spear') {
    pushSpriteProjectile(engine, {
      spriteKey: 'nec_bone_spear',
      x: px,
      y: py,
      vx: Math.cos(ang) * 560,
      vy: Math.sin(ang) * 560,
      speed: 560,
      size: 56,
      hitRadius: 28,
      dmg: Math.round(baseDmg * 1.45),
      pierce: 99,
      life: 1.45,
      maxLife: 1.45,
      rot: ang,
      spinSpeed: 0,
      homing: false,
      color: '#f5f5f4',
    });
    pushVfxBurst(engine, 'nec_bone_spear', px + Math.cos(ang) * 28, py + Math.sin(ang) * 28, 42, '#e7e5e4', 0.4, 0, true);
    return;
  }

  if (skill.id === 'nec_bone_spirit') {
    const count = rank >= 5 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const a = ang + (i === 0 ? 0 : 0.35);
      pushSpriteProjectile(engine, {
        spriteKey: 'nec_bone_spirit',
        x: px,
        y: py,
        vx: Math.cos(a) * 320,
        vy: Math.sin(a) * 320,
        speed: 340,
        size: 52,
        hitRadius: 26,
        dmg: Math.round(baseDmg * 1.6),
        pierce: 1,
        life: 2.6,
        maxLife: 2.6,
        rot: a,
        spinSpeed: 2.2,
        homing: true,
        explodeRadius: 72,
        color: '#e2e8f0',
      });
    }
    return;
  }

  if (skill.id === 'nec_bone_armor' || skill.id === 'asn_blade_shield' || skill.id === 'sor_frozen_armor' || skill.id === 'sor_shiver_armor' || skill.id === 'sor_chilling_armor' || skill.id === 'dru_cyclone_armor' || skill.id === 'dru_hurricane') {
    const count = Math.min(5, 3 + Math.floor(rank / 3));
    ensureOrbitalShields(engine, skill.id, spriteKey, count, 64, 38, Math.round(baseDmg * 0.72), color, 14);
    pushVfxBurst(engine, spriteKey, px, py, 74, color, 0.7, 1.4, true);
    return;
  }

  if (skill.id === 'nec_bone_wall' || skill.id === 'nec_bone_prison') {
    const r = 108 + Math.min(44, rank * 5);
    const hitMobs = queryMobsSafe(engine, tx, ty, r);
    for (const m of hitMobs) {
      if (m.hp <= 0) continue;
      engine.damageMob?.(m, Math.round(baseDmg * 0.95), stats, now);
      if (engine.status !== 'running') return;
      m.slowTimer = Math.max(m.slowTimer || 0, 3.2);
      m.chillUntil = Math.max(m.chillUntil || 0, now + 3000);
    }
    pushVfxBurst(engine, 'nec_bone_spear', tx, ty, r, '#e7e5e4', 1.0, 0.4, true);
    return;
  }

  if (skill.id === 'nec_corpse_explosion') {
    const r = 128 + Math.min(55, rank * 6);
    const hitMobs = queryMobsSafe(engine, tx, ty, r);
    for (const m of hitMobs) {
      if (m.hp <= 0) continue;
      engine.damageMob?.(m, Math.round(baseDmg * 1.55), stats, now);
      if (engine.status !== 'running') return;
      m.burnTimer = Math.max(m.burnTimer || 0, 2.5);
    }
    pushVfxBurst(engine, 'nec_bone_spirit', tx, ty, r, '#ef4444', 0.9, 1.6, true);
    engine.spawnParticles?.(tx, ty, '#ef4444', 14);
    return;
  }

  // C. Paladin Spiraling Blessed Hammers & Fist of the Heavens
  if (skill.id === 'pal_blessed_hammer') {
    const count = Math.min(4, 2 + Math.floor(rank / 3));
    for (let i = 0; i < count; i++) {
      const startA = ang + (i * Math.PI * 2) / count;
      pushSpriteProjectile(engine, {
        spriteKey: 'pal_blessed_hammer',
        x: px + Math.cos(startA) * 28,
        y: py + Math.sin(startA) * 28,
        vx: 0,
        vy: 0,
        speed: 0,
        size: 46,
        hitRadius: 28,
        dmg: Math.round(baseDmg * 1.38),
        pierce: 99,
        life: 2.6,
        maxLife: 2.6,
        rot: startA,
        spinSpeed: 9.0,
        homing: false,
        spiralOriginX: px,
        spiralOriginY: py,
        spiralAngle: startA,
        spiralRadius: 26,
        color: '#fde047',
      });
    }
    return;
  }

  // D. Sorceress Frozen Orb (travels while spraying frost shards!)
  if (skill.id === 'sor_frozen_orb') {
    pushSpriteProjectile(engine, {
      spriteKey: 'sor_frozen_orb',
      x: px,
      y: py,
      vx: Math.cos(ang) * 195,
      vy: Math.sin(ang) * 195,
      speed: 195,
      size: 62,
      hitRadius: 34,
      dmg: Math.round(baseDmg * 1.3),
      pierce: 99,
      life: 2.4,
      maxLife: 2.4,
      rot: 0,
      spinSpeed: 4.5,
      homing: false,
      orbSprayTimer: 0.14,
      chill: true,
      color: '#38bdf8',
    });
    return;
  }

  // E. Amazon Bow & Javelin projectiles using bespoke sprites
  if (skill.icon === 'bow' || skill.icon === 'spear' || skill.id === 'ama_lightning_fury' || skill.id === 'ama_lightning_bolt' || skill.id === 'ama_poison_javelin' || skill.id === 'ama_plague_javelin') {
    const isJavelin = spriteKey === 'ama_javelin_fury' || skill.icon === 'spear';
    const isHoming = skill.id === 'ama_guided_arrow';
    const count = isHoming ? 2 : Math.min(7, 2 + Math.floor(rank / 2) + (skill.reqLevel >= 18 ? 1 : 0));
    const spread = isJavelin ? 0.2 : 0.15;
    for (let i = 0; i < count; i++) {
      const a = ang + (i - (count - 1) * 0.5) * spread;
      const spd = isJavelin ? 490 : 530;
      pushSpriteProjectile(engine, {
        spriteKey,
        x: px,
        y: py,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        speed: spd,
        size: isJavelin ? 48 : 40,
        hitRadius: isJavelin ? 24 : 20,
        dmg: Math.round(baseDmg * (isJavelin ? 1.08 : 0.88)),
        pierce: isJavelin ? 4 : 2,
        life: 1.45,
        maxLife: 1.45,
        rot: a,
        spinSpeed: 0,
        homing: isHoming,
        chill: skill.icon === 'cold',
        burn: skill.icon === 'fire',
        splitOnHit: skill.id === 'ama_lightning_fury' || skill.id === 'ama_charged_strike',
        explodeRadius: skill.id === 'ama_exploding_arrow' || skill.id === 'ama_freezing_arrow' ? 76 : undefined,
        color,
      });
    }
    pushVfxBurst(engine, spriteKey, px, py, 52, color, 0.45, 0.8, true);
    return;
  }

  // F. Lightning skills (Sorceress Chain Lightning, Paladin Fist of Heavens, Assassin Lightning)
  if (skill.icon === 'lightning') {
    const chains = Math.min(7, 3 + Math.floor(rank / 2));
    const pts: Array<{ x: number; y: number }> = [{ x: px, y: py }];
    const hitSet = new Set<any>();
    let curX = px;
    let curY = py;
    for (let c = 0; c < chains; c++) {
      let best: any = null;
      let bestD2 = 360 * 360;
      for (const m of engine.mobs || []) {
        if (m.hp <= 0 || hitSet.has(m)) continue;
        const d2 = (m.x - curX) ** 2 + (m.y - curY) ** 2;
        if (d2 < bestD2) {
          bestD2 = d2;
          best = m;
        }
      }
      if (!best) break;
      hitSet.add(best);
      pts.push({ x: best.x, y: best.y });
      engine.damageMob?.(best, Math.round(baseDmg * 1.2), stats, now);
      if (engine.status !== 'running') return;
      if (c < 2) {
        pushVfxBurst(engine, spriteKey, best.x, best.y, 76, color, 0.65, 2.2, true);
      }
      curX = best.x;
      curY = best.y;
    }
    if (pts.length > 1) {
      engine.effects?.push({
        kind: 'lightning',
        x: px,
        y: py,
        radius: 140,
        life: 0.34,
        maxLife: 0.34,
        color,
        points: pts,
      });
    } else {
      pushVfxBurst(engine, spriteKey, px, py, 74, color, 0.65, 2.0, true);
    }
    return;
  }

  // G. Fire / Meteor / Chaos / Eldritch / Tornado projectiles + AoE
  if (skill.icon === 'fire' || skill.icon === 'chaos' || skill.icon === 'eldritch' || skill.icon === 'nature') {
    const r = 98 + Math.min(54, rank * 6);
    const hitMobs = queryMobsSafe(engine, tx, ty, r);
    for (const m of hitMobs) {
      if (m.hp <= 0) continue;
      engine.damageMob?.(m, Math.round(baseDmg * 1.24), stats, now);
      if (engine.status !== 'running') return;
      m.burnTimer = Math.max(m.burnTimer || 0, 2.4);
    }
    const projCount = skill.id === 'war_mirrored_blades' ? 5 : 3;
    for (let k = 0; k < projCount; k++) {
      const a = ang + (k - (projCount - 1) * 0.5) * 0.22;
      pushSpriteProjectile(engine, {
        spriteKey,
        x: px,
        y: py,
        vx: Math.cos(a) * 390,
        vy: Math.sin(a) * 390,
        speed: 390,
        size: 44,
        hitRadius: 24,
        dmg: Math.round(baseDmg * 0.78),
        pierce: skill.icon === 'eldritch' || skill.icon === 'nature' ? 4 : 1,
        life: 1.35,
        maxLife: 1.35,
        rot: a,
        spinSpeed: 3.5,
        homing: false,
        burn: skill.icon === 'fire',
        color,
      });
    }
    pushVfxBurst(engine, spriteKey, tx, ty, r * 0.95, color, 0.88, 1.4, true);
    engine.spawnParticles?.(tx, ty, color, 10);
    return;
  }

  // H. Cold skills (Blizzard, Frost Nova, Ice Blast, Glacial Spike)
  if (skill.icon === 'cold') {
    const r = 118 + Math.min(55, rank * 6);
    const cx = skill.id === 'sor_frost_nova' ? px : tx;
    const cy = skill.id === 'sor_frost_nova' ? py : ty;
    const hitMobs = queryMobsSafe(engine, cx, cy, r);
    for (const m of hitMobs) {
      if (m.hp <= 0) continue;
      engine.damageMob?.(m, Math.round(baseDmg * 1.12), stats, now);
      if (engine.status !== 'running') return;
      m.chillUntil = Math.max(m.chillUntil || 0, now + 2800);
      m.slowTimer = Math.max(m.slowTimer || 0, 2.6);
    }
    pushVfxBurst(engine, spriteKey, cx, cy, r * 0.95, '#38bdf8', 0.88, -1.5, true);
    engine.spawnParticles?.(cx, cy, '#38bdf8', 10);
    return;
  }

  // I. Poison & Curse skills (Poison Nova, Amplify Damage, Decrepify, Lower Resist, Hexes)
  if (skill.icon === 'poison' || skill.icon === 'curse') {
    const r = 115 + Math.min(52, rank * 5);
    const cx = skill.id === 'nec_poison_nova' ? px : tx;
    const cy = skill.id === 'nec_poison_nova' ? py : ty;
    const hitMobs = queryMobsSafe(engine, cx, cy, r);
    for (const m of hitMobs) {
      if (m.hp <= 0) continue;
      engine.damageMob?.(m, Math.round(baseDmg * 1.08), stats, now);
      if (engine.status !== 'running') return;
      m.burnTimer = Math.max(m.burnTimer || 0, 3.2);
      if (skill.icon === 'curse') {
        m.slowTimer = Math.max(m.slowTimer || 0, 3.0);
      }
    }
    pushVfxBurst(engine, spriteKey, cx, cy, r * 0.98, color, 0.92, -1.2, true);
    engine.spawnParticles?.(cx, cy, color, 10);
    return;
  }

  // J. Melee Cleave / Claw / Axe / Whirlwind / Werebeast
  if (skill.icon === 'claw' || skill.icon === 'axe' || skill.icon === 'mastery' || skill.icon === 'beast') {
    const r = 110 + Math.min(50, rank * 5);
    const hitMobs = queryMobsSafe(engine, px, py, r);
    for (const m of hitMobs) {
      if (m.hp <= 0) continue;
      engine.damageMob?.(m, Math.round(baseDmg * 1.35), stats, now);
      if (engine.status !== 'running') return;
    }
    pushVfxBurst(engine, spriteKey, px, py, r * 0.96, color, 0.72, 2.8, true);
    engine.spawnParticles?.(px, py, color, 10);
    return;
  }

  // K. Holy / Auras / Warcries / Shield / Passive — Radiant Shockwave + Sustain
  const r = 122 + Math.min(56, rank * 6);
  const hitMobs = queryMobsSafe(engine, px, py, r);
  for (const m of hitMobs) {
    if (m.hp <= 0) continue;
    engine.damageMob?.(m, Math.round(baseDmg * 1.15), stats, now);
    if (engine.status !== 'running') return;
  }
  const healAmt = Math.max(3, Math.round((engine.maxHp || 100) * 0.025));
  if (engine.hp < engine.maxHp) {
    engine.hp = Math.min(engine.maxHp, engine.hp + healAmt);
  }
  if (engine.mp < engine.maxMp) {
    engine.mp = Math.min(engine.maxMp, engine.mp + 4);
  }
  pushVfxBurst(engine, spriteKey, px, py, r * 0.96, color, 0.88, 1.1, true);
  engine.spawnParticles?.(px, py, color, 10);
}

/* ============================================================================
 * 5. Autonomous Entity Update Loops (Summons, Projectiles, Orbitals)
 * ========================================================================== */

function updateDiaEntities(engine: any, dt: number, now: number) {
  const stats = engine.cachedStats || {
    attackPower: 24,
    critChance: 10,
    critDamage: 160,
    lifesteal: 0,
  };

  // 1. VFX Bursts
  const bursts: DiaVfxBurst[] | undefined = engine.__diaVfxBursts;
  if (bursts && bursts.length > 0) {
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.life -= dt;
      b.rot += b.rotSpeed * dt;
      if (b.life <= 0) bursts.splice(i, 1);
    }
  }

  if (engine.status !== 'running') return;

  // 2. Autonomous Summons & Turrets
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

      // Keep mobile summons tethered within 460px of player
      if (s.role !== 'turret') {
        const pdx = engine.playerX - s.x;
        const pdy = engine.playerY - s.y;
        const pDist = Math.hypot(pdx, pdy);
        if (pDist > 460) {
          s.x = engine.playerX + (Math.random() - 0.5) * 70;
          s.y = engine.playerY + (Math.random() - 0.5) * 70;
        }
      }

      const target = findNearestMobFrom(engine, s.x, s.y, s.role === 'turret' ? s.atkRange + 40 : 420);
      if (target) {
        const dx = target.x - s.x;
        const dy = target.y - s.y;
        const dist = Math.hypot(dx, dy) || 1;
        s.facingLeft = dx < 0;

        if (s.role === 'melee' && dist > s.atkRange * 0.85) {
          const step = Math.min(dist - s.atkRange * 0.7, s.speed * dt);
          s.x += (dx / dist) * step;
          s.y += (dy / dist) * step;
        } else if (s.role === 'ranged' && dist > s.atkRange * 0.9) {
          const step = Math.min(dist - s.atkRange * 0.8, s.speed * dt);
          s.x += (dx / dist) * step;
          s.y += (dy / dist) * step;
        }

        s.atkTimer -= dt;
        if (s.atkTimer <= 0 && dist <= s.atkRange + 28) {
          s.atkTimer = s.atkCd;
          s.lungeTimer = 0.18;

          if (s.role === 'melee') {
            engine.damageMob?.(target, s.dmg, stats, now);
            engine.spawnParticles?.(target.x, target.y, s.color, 5);
            if (s.skillId === 'nec_clay_golem') {
              target.slowTimer = Math.max(target.slowTimer || 0, 2.2);
            } else if (s.skillId === 'nec_fire_golem') {
              target.burnTimer = Math.max(target.burnTimer || 0, 2.2);
            } else if (s.skillId === 'nec_blood_golem' && engine.hp < engine.maxHp) {
              engine.hp = Math.min(engine.maxHp, engine.hp + Math.max(2, Math.round(s.dmg * 0.08)));
            }
            if (engine.status !== 'running') return;
          } else {
            const a = Math.atan2(dy, dx);
            const pKey = s.projSpriteKey || s.spriteKey;
            pushSpriteProjectile(engine, {
              spriteKey: pKey,
              x: s.x,
              y: s.y - 8,
              vx: Math.cos(a) * 430,
              vy: Math.sin(a) * 430,
              speed: 430,
              size: 32,
              hitRadius: 20,
              dmg: s.dmg,
              pierce: s.skillId === 'asn_lightning_sentry' || s.skillId === 'asn_death_sentry' ? 3 : 1,
              life: 1.15,
              maxLife: 1.15,
              rot: a,
              spinSpeed: 2.5,
              homing: false,
              burn: s.skillId === 'sor_hydra' || s.skillId === 'asn_wake_of_fire',
              color: s.color,
            });
          }
        }
      } else if (s.role !== 'turret') {
        // Orbit gently near player when no mob is nearby
        const slotIdx = i % 6;
        const desiredAngle = (slotIdx / 6) * Math.PI * 2 + now * 0.0005;
        const gx = engine.playerX + Math.cos(desiredAngle) * 66;
        const gy = engine.playerY + Math.sin(desiredAngle) * 52;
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

  // 3. Bespoke Sprite Projectiles
  const projs: DiaSpriteProjectile[] | undefined = engine.__diaProjectiles;
  if (projs && projs.length > 0) {
    for (let i = projs.length - 1; i >= 0; i--) {
      const p = projs[i];
      p.life -= dt;
      if (p.life <= 0) {
        projs.splice(i, 1);
        continue;
      }

      if (p.spiralOriginX !== undefined && p.spiralOriginY !== undefined && p.spiralAngle !== undefined && p.spiralRadius !== undefined) {
        // Blessed Hammer spiral path
        p.spiralAngle += dt * 4.6;
        p.spiralRadius += dt * 62;
        p.x = p.spiralOriginX + Math.cos(p.spiralAngle) * p.spiralRadius;
        p.y = p.spiralOriginY + Math.sin(p.spiralAngle) * p.spiralRadius;
        p.rot += p.spinSpeed * dt;
      } else {
        if (p.homing) {
          const target = findNearestMobFrom(engine, p.x, p.y, 440);
          if (target) {
            const desired = Math.atan2(target.y - p.y, target.x - p.x);
            const cur = Math.atan2(p.vy, p.vx);
            let diff = desired - cur;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            const nextA = cur + Math.max(-5.5 * dt, Math.min(5.5 * dt, diff));
            p.vx = Math.cos(nextA) * p.speed;
            p.vy = Math.sin(nextA) * p.speed;
            if (p.spinSpeed === 0) p.rot = nextA;
          }
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.spinSpeed !== 0) p.rot += p.spinSpeed * dt;
      }

      // Frozen Orb periodic shard spray
      if (p.orbSprayTimer !== undefined) {
        p.orbSprayTimer -= dt;
        if (p.orbSprayTimer <= 0) {
          p.orbSprayTimer = 0.22;
          for (let k = 0; k < 4; k++) {
            const sa = p.rot + (k * Math.PI) / 2;
            pushSpriteProjectile(engine, {
              spriteKey: 'sor_frozen_orb',
              x: p.x,
              y: p.y,
              vx: Math.cos(sa) * 380,
              vy: Math.sin(sa) * 380,
              speed: 380,
              size: 24,
              hitRadius: 16,
              dmg: Math.round(p.dmg * 0.45),
              pierce: 1,
              life: 0.55,
              maxLife: 0.55,
              rot: sa,
              spinSpeed: 6,
              homing: false,
              chill: true,
              color: '#38bdf8',
            });
          }
        }
      }

      // Collision with mobs
      const hits = queryMobsSafe(engine, p.x, p.y, p.hitRadius + 16);
      let consumed = false;
      for (const m of hits) {
        if (m.hp <= 0 || p.hitIds.has(m)) continue;
        p.hitIds.add(m);
        engine.damageMob?.(m, p.dmg, stats, now);
        if (p.chill) {
          m.chillUntil = Math.max(m.chillUntil || 0, now + 2200);
          m.slowTimer = Math.max(m.slowTimer || 0, 2.0);
        }
        if (p.burn) {
          m.burnTimer = Math.max(m.burnTimer || 0, 2.2);
        }
        if (engine.status !== 'running') return;

        if (p.explodeRadius) {
          const splash = queryMobsSafe(engine, p.x, p.y, p.explodeRadius);
          for (const sm of splash) {
            if (sm === m || sm.hp <= 0) continue;
            engine.damageMob?.(sm, Math.round(p.dmg * 0.7), stats, now);
            if (engine.status !== 'running') return;
          }
          pushVfxBurst(engine, p.spriteKey, p.x, p.y, p.explodeRadius * 0.85, p.color, 0.5, 1.5, true);
        }

        if (p.splitOnHit) {
          p.splitOnHit = false;
          for (let s = 0; s < 4; s++) {
            const sa = (s * Math.PI) / 2 + 0.4;
            pushSpriteProjectile(engine, {
              spriteKey: p.spriteKey,
              x: m.x,
              y: m.y,
              vx: Math.cos(sa) * 440,
              vy: Math.sin(sa) * 440,
              speed: 440,
              size: 32,
              hitRadius: 18,
              dmg: Math.round(p.dmg * 0.65),
              pierce: 2,
              life: 0.6,
              maxLife: 0.6,
              rot: sa,
              spinSpeed: 0,
              homing: false,
              color: p.color,
            });
          }
        }

        p.pierce -= 1;
        if (p.pierce <= 0) {
          consumed = true;
          break;
        }
      }
      if (consumed) {
        projs.splice(i, 1);
      }
    }
  }

  // 4. Orbital Shields (Bone Armor, Blade Shield, Hurricane, Frozen Armor)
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
      const oy = engine.playerY + Math.sin(o.angle) * o.radius * 0.76;
      if (o.hitCd <= 0) {
        const hits = queryMobsSafe(engine, ox, oy, 30);
        if (hits.length > 0) {
          o.hitCd = 0.42;
          for (const m of hits) {
            if (m.hp <= 0) continue;
            engine.damageMob?.(m, o.dmg, stats, now);
            if (engine.status !== 'running') return;
          }
          engine.spawnParticles?.(ox, oy, o.color, 4);
        }
      }
    }
  }
}

/* ============================================================================
 * 6. Exact 2D Orthogonal World-Space Renderer (Matches QuestArenaEngine.render)
 * ========================================================================== */

function renderDiaEntities(engine: any) {
  const bursts: DiaVfxBurst[] = engine.__diaVfxBursts || [];
  const summons: DiaSummonEntity[] = engine.__diaSummons || [];
  const projs: DiaSpriteProjectile[] = engine.__diaProjectiles || [];
  const orbitals: DiaOrbitalShield[] = engine.__diaOrbitals || [];
  if (
    bursts.length === 0 &&
    summons.length === 0 &&
    projs.length === 0 &&
    orbitals.length === 0
  ) {
    return;
  }
  const ctx: CanvasRenderingContext2D | undefined = engine.ctx;
  if (!ctx || !engine.canvas) return;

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

  // Layer 1: Ground / Impact VFX Bursts
  for (let i = 0; i < bursts.length; i++) {
    const b = bursts[i];
    const progress = 1 - Math.max(0, b.life / b.maxLife);
    const easeIn = Math.min(1, progress * 5.5);
    const fadeOut = Math.min(1, (b.life / b.maxLife) * 2.2);
    const alpha = Math.max(0, Math.min(0.92, easeIn * fadeOut));
    const drawSize = b.radius * 2.05 * (0.72 + progress * 0.36);
    const img = getSkillSpriteImage(b.spriteKey);

    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.globalAlpha = alpha;
    if (b.additive && engine.perfTier !== 'low') {
      ctx.globalCompositeOperation = 'lighter';
    }
    if (img) {
      ctx.save();
      ctx.rotate(b.rot * 0.4);
      ctx.drawImage(img, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
      ctx.restore();
    }
    ctx.strokeStyle = b.ringColor;
    ctx.lineWidth = Math.max(1.5, 2.8 * (1 - progress));
    ctx.beginPath();
    ctx.ellipse(0, 0, drawSize * 0.44, drawSize * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Layer 2: Autonomous Summons & Turrets (Solid crisp character sprites + shadow ring + timer bar)
  for (let i = 0; i < summons.length; i++) {
    const s = summons[i];
    const img = getSkillSpriteImage(s.spriteKey);
    const bob = s.role === 'turret' ? Math.sin(s.bobPhase * 0.4) * 1.5 : Math.abs(Math.sin(s.bobPhase)) * -4.5;
    const lunge = s.lungeTimer > 0 ? (s.facingLeft ? -6 : 6) : 0;

    ctx.save();
    ctx.translate(s.x + lunge, s.y);

    // Ground aura & shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, s.size * 0.36, s.size * 0.38, s.size * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = s.color;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, s.size * 0.36, s.size * 0.42, s.size * 0.19, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Sprite body
    if (img) {
      ctx.save();
      if (s.facingLeft) ctx.scale(-1, 1);
      ctx.drawImage(img, -s.size * 0.55, -s.size * 0.62 + bob, s.size * 1.1, s.size * 1.1);
      ctx.restore();
    } else {
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(0, bob, s.size * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Compact duration bar above summon
    const barW = Math.max(26, s.size * 0.56);
    const barY = -s.size * 0.66 + bob;
    const pct = Math.max(0, Math.min(1, s.life / s.maxLife));
    ctx.fillStyle = 'rgba(15, 14, 18, 0.8)';
    ctx.fillRect(-barW * 0.5, barY, barW, 3.5);
    ctx.fillStyle = '#d4af37';
    ctx.fillRect(-barW * 0.5, barY, barW * pct, 3.5);

    ctx.restore();
  }

  // Layer 3: Orbitals around player
  for (let i = 0; i < orbitals.length; i++) {
    const o = orbitals[i];
    const ox = engine.playerX + Math.cos(o.angle) * o.radius;
    const oy = engine.playerY + Math.sin(o.angle) * o.radius * 0.76;
    const img = getSkillSpriteImage(o.spriteKey);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(o.angle * 1.6);
    if (engine.perfTier !== 'low') ctx.globalCompositeOperation = 'lighter';
    if (img) {
      ctx.drawImage(img, -o.size * 0.5, -o.size * 0.5, o.size, o.size);
    }
    ctx.restore();
  }

  // Layer 4: Bespoke Sprite Projectiles
  for (let i = 0; i < projs.length; i++) {
    const p = projs[i];
    const img = getSkillSpriteImage(p.spriteKey);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    if (engine.perfTier !== 'low' && p.spriteKey !== 'pal_blessed_hammer') {
      ctx.globalCompositeOperation = 'lighter';
    }
    if (img) {
      ctx.drawImage(img, -p.size * 0.5, -p.size * 0.5, p.size, p.size);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, p.hitRadius * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}

/* ============================================================================
 * 7. Tower Level-Up Modal Carved Marble Icon Enhancer (Zero /game File Edits)
 * ========================================================================== */

function enhanceTowerLevelUpMarbleIcons(): void {
  if (typeof document === 'undefined') return;
  const modal = document.querySelector('[data-testid="arena-levelup-modal"]');
  if (!modal) return;

  const { profile } = getDiaRpgState();
  const classId: DiaClassId = profile.classId || 'paladin';

  const buttons = modal.querySelectorAll<HTMLButtonElement>('button[data-testid^="arena-skill-opt-dia:"]');
  buttons.forEach((btn) => {
    const testId = btn.getAttribute('data-testid') || '';
    const skillId = testId.replace('arena-skill-opt-dia:', '');
    if (!skillId) return;
    if (btn.getAttribute('data-dia-marble-enhanced') === skillId) return;

    const iconBox = btn.firstElementChild as HTMLElement | null;
    if (!iconBox) return;

    const spriteUrl = getDiaSkillSpriteUrlBySkillId(skillId, classId);
    const curRank = profile.skills[skillId] || 0;
    const nextRank = curRank + 1;

    iconBox.className = 'dia-marble-btn dia-marble-levelup-icon shrink-0';
    iconBox.setAttribute('data-state', curRank > 0 ? 'invested' : 'available');
    iconBox.innerHTML = `
      <img
        src="${spriteUrl}"
        alt=""
        decoding="async"
        class="dia-marble-sprite-img"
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
 * 8. Main Bridge Installer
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
  preloadAllSkillSprites();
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

  // 1. Tower level-up 3-choice cards come strictly from the selected Diablo 2 class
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

  // 2. Selecting a Diablo 2 skill card upgrades it, immediately summons/fires it, and resumes cleanly
  proto.resolveLevelUpChoice = function (this: any, optionId: string) {
    if (typeof optionId === 'string' && optionId.startsWith('dia:')) {
      if (!this.levelUpChoices) return;
      const skillId = optionId.slice(4);
      const { skill, newRank } = grantAndInvestDiaSkillFromTower(skillId);
      const { profile } = getDiaRpgState();
      const classId: DiaClassId = profile.classId || 'paladin';

      if (skill) {
        if (!this.__diaSkillTimers) this.__diaSkillTimers = {};
        // Trigger immediately on resume!
        this.__diaSkillTimers[skillId] = 0.05;

        const color = ICON_COLOR[skill.icon] || '#d4af37';
        const spriteKey = getDiaSkillSpriteKey(classId, skill.id);
        pushVfxBurst(this, spriteKey, this.playerX, this.playerY, 96, color, 0.9, 1.5, true);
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
      // MUST set to null so QuestArenaEngine.loop resumes combat!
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

  // 3. Fire every invested Diablo 2 skill automatically in Tower combat + update summons/projectiles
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
      // Summons spawn even before mobs arrive; attack skills wait for mobs
      if (!isSummon && !hasMobs) continue;

      if (timers[skillId] === undefined) {
        timers[skillId] = isSummon ? 0.12 : 0.35 + Math.random() * 0.45;
      }
      timers[skillId] -= dt;
      if (timers[skillId] <= 0 && firedThisFrame < 3) {
        const baseCd = isSummon
          ? 3.2
          : Math.max(1.35, 3.3 - rank * 0.12 - (skill.reqLevel >= 24 ? 0.18 : 0));
        timers[skillId] = baseCd;
        fireDiaSkillInTower(this, classId, skill, rank, now);
        firedThisFrame += 1;
        if (this.status !== 'running') return;
      }
    }
  };

  // 4. Render all bespoke Nano Banana summons, projectiles, orbitals, and VFX in exact world coordinates
  proto.render = function (this: any, now: number) {
    origRender.call(this, now);
    renderDiaEntities(this);
  };
}
