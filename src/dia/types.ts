export type DiaHeroClass = 'kadan' | 'celia' | 'ignis' | 'grimli';

export type DiaActId = 'act1_elwin' | 'act2_catacombs' | 'act3_dunes' | 'act4_sanctum';

export type DiaRarity = 'normal' | 'magic' | 'rare' | 'unique' | 'rune';

export type DiaEquipSlot = 'weapon' | 'offhand' | 'helmet' | 'armor' | 'ring' | 'amulet';

export type DiaSkillKey = 'Q' | 'W' | 'E' | 'R';

export interface DiaSkillDef {
  key: DiaSkillKey;
  id: string;
  name: string;
  subtitle: string;
  manaCost: number;
  cooldownMs: number;
  damageMult: number;
  range: number;
  radius: number;
  color: string;
  accent: string;
  kind: 'whirl' | 'orbit' | 'dash' | 'nova' | 'orb' | 'chain' | 'teleport' | 'meteor' | 'wall' | 'boulder' | 'cry';
  desc: string;
}

export interface DiaHeroDef {
  id: DiaHeroClass;
  name: string;
  title: string;
  weaponLabel: string;
  primaryColor: string;
  cloakColor: string;
  accentColor: string;
  attackRange: number;
  attackCooldownMs: number;
  isRanged: boolean;
  baseStr: number;
  baseDex: number;
  baseVit: number;
  baseEne: number;
  skills: Record<DiaSkillKey, DiaSkillDef>;
}

export interface DiaItemAffix {
  label: string;
  stat: 'atk' | 'armor' | 'maxHp' | 'maxMp' | 'crit' | 'speed' | 'lifesteal' | 'magicFind';
  value: number;
}

export interface DiaItem {
  uid: string;
  name: string;
  slot: DiaEquipSlot;
  rarity: DiaRarity;
  itemLevel: number;
  baseStatLabel: string;
  baseStatKey: 'atk' | 'armor' | 'maxHp' | 'maxMp';
  baseStatValue: number;
  affixes: DiaItemAffix[];
  sellValue: number;
}

export interface DiaGroundDrop {
  id: string;
  wx: number;
  wy: number;
  kind: 'gold' | 'hp_potion' | 'mp_potion' | 'rejuv_potion' | 'item';
  amount?: number;
  item?: DiaItem;
  label: string;
  color: string;
  spawnedAt: number;
}

export type DiaMonsterArchetype =
  | 'goblin'
  | 'skeleton'
  | 'archer'
  | 'cultist'
  | 'spectre'
  | 'knight'
  | 'serpent'
  | 'ogre'
  | 'golem'
  | 'boss_artus'
  | 'boss_arachne'
  | 'boss_belphegor'
  | 'boss_lucian';

export interface DiaMonster {
  id: string;
  archetype: DiaMonsterArchetype;
  name: string;
  title?: string;
  affixTag?: string;
  tier: 'normal' | 'champion' | 'unique' | 'boss';
  wx: number;
  wy: number;
  spawnX: number;
  spawnY: number;
  vx: number;
  vy: number;
  facing: number;
  hp: number;
  maxHp: number;
  atk: number;
  speed: number;
  attackRange: number;
  aggroRange: number;
  attackCooldownMs: number;
  lastAttackAt: number;
  xpReward: number;
  goldReward: number;
  radius: number;
  bodyColor: string;
  accentColor: string;
  isRanged?: boolean;
  hitFlashUntil: number;
  slowUntil: number;
  burnUntil: number;
  dead: boolean;
  deathAt: number;
  respawnAt: number;
  animPhase: number;
}

export interface DiaProp {
  id: string;
  kind: 'tree' | 'dead_tree' | 'pillar' | 'brazier' | 'obelisk' | 'lava_vent' | 'rock' | 'tent' | 'campfire' | 'waypoint' | 'shrine_hp' | 'shrine_mp' | 'barrel';
  wx: number;
  wy: number;
  solid: boolean;
  used?: boolean;
  hp?: number;
  scale?: number;
}

export interface DiaActDef {
  id: DiaActId;
  actNumber: number;
  name: string;
  subtitle: string;
  recommendedLevel: number;
  bossName: string;
  bossTitle: string;
  bossArchetype: DiaMonsterArchetype;
  palette: {
    tileA: string;
    tileB: string;
    tileC: string;
    road: string;
    water: string;
    wallTop: string;
    wallLeft: string;
    wallRight: string;
    ambientDarkness: number;
    fogTint: string;
  };
  monsters: DiaMonsterArchetype[];
}

export interface DiaPlayerStats {
  str: number;
  dex: number;
  vit: number;
  ene: number;
  statPoints: number;
}

export interface DiaComputedStats {
  maxHp: number;
  maxMp: number;
  attackPower: number;
  armor: number;
  critChance: number;
  moveSpeed: number;
  lifesteal: number;
  magicFind: number;
}

export interface DiaSaveData {
  version: number;
  heroClass: DiaHeroClass;
  actId: DiaActId;
  level: number;
  xp: number;
  gold: number;
  kills: number;
  stats: DiaPlayerStats;
  equipped: Partial<Record<DiaEquipSlot, DiaItem>>;
  inventory: DiaItem[];
  potions: {
    hp: number;
    mp: number;
    rejuv: number;
  };
  defeatedBosses: DiaActId[];
}

export interface DiaHudSnapshot {
  heroClass: DiaHeroClass;
  heroName: string;
  heroTitle: string;
  actId: DiaActId;
  actNumber: number;
  actName: string;
  actSubtitle: string;
  level: number;
  xp: number;
  xpToNext: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  gold: number;
  kills: number;
  stats: DiaPlayerStats;
  computed: DiaComputedStats;
  equipped: Partial<Record<DiaEquipSlot, DiaItem>>;
  inventory: DiaItem[];
  potions: {
    hp: number;
    mp: number;
    rejuv: number;
  };
  cooldowns: Record<DiaSkillKey, number>;
  cooldownTotals: Record<DiaSkillKey, number>;
  autoHunt: boolean;
  showAutomap: boolean;
  inCamp: boolean;
  portalActive: boolean;
  dead: boolean;
  muted: boolean;
  defeatedBosses: DiaActId[];
  targetMonster: {
    name: string;
    title?: string;
    affixTag?: string;
    tier: DiaMonster['tier'];
    hp: number;
    maxHp: number;
  } | null;
  bossAlert: {
    name: string;
    title: string;
    hp: number;
    maxHp: number;
  } | null;
  toast: { text: string; color: string; id: number } | null;
  fps: number;
}
