import { towerAudio } from '../audio';
import { getHeroDef } from '../data/heroes';
import { generateEquipment, getRuneDef } from '../data/items';
import { ACTIVE_SKILLS, PASSIVE_SKILLS, getActiveSkillDef } from '../data/skills';
import { ComputedHeroStats, computeHeroStats } from '../storage';
import {
  ActiveSkillDef,
  ElementType,
  EquipItem,
  FloorDef,
  ItemRarity,
  PassiveSkillDef,
  RunResultSummary,
  RuneId,
  TowerLang,
  TowerSaveData,
} from '../types';

export interface ActiveSkillInstance {
  def: ActiveSkillDef;
  level: number;
  cooldownRemaining: number;
  totalDamage: number;
}

/** Authentic Unity world-unit heights measured from original TowerOfBabel prefabs (~51px/unit vs 78px Hero) */
const MONSTER_UNITY_HEIGHT: Record<string, number> = {
  mon_102: 1.07,
  mon_104: 1.32,
  mon_702: 1.37,
  mon_304: 1.43,
  mon_308: 1.51,
  mon_402: 1.51,
  mon_302: 1.55,
  mon_310: 1.55,
  mon_318: 1.61,
  mon_202: 1.62,
  mon_406: 1.63,
  mon_502: 1.83,
  mon_314: 2.04,
  mon_404: 2.14,
  mon_401: 2.16,
  mon_802: 2.25,
  mon_306: 2.30,
  mon_602: 2.30,
  mon_317: 2.44,
  mon_902: 2.96,
  mon_101_Elite: 1.35,
  mon_301_Elite: 1.85,
  mon_501_Elite: 2.15,
  mon_801_Elite: 2.45,
  boss_SkullKing: 3.38,
  boss_LordNightmares: 3.61,
  boss_SwampPrincess: 3.77,
  boss_DoomThunder: 3.83,
  boss_FrostJudge: 3.96,
  boss_Hellblossom: 4.08,
};

export interface PassiveSkillInstance {
  def: PassiveSkillDef;
  level: number;
}

export interface LevelUpChoice {
  kind: 'active' | 'passive';
  id: string;
  currentLevel: number;
  nextLevel: number;
  isNew: boolean;
}

export interface BattleHudSnapshot {
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  xp: number;
  xpToNext: number;
  level: number;
  elapsedSec: number;
  floorDurationSec: number;
  kills: number;
  eliteKills: number;
  goldEarned: number;
  soulsEarned: number;
  itemsDropped: EquipItem[];
  runesDropped: RuneId[];
  activeSkills: {
    id: string;
    nameKo: string;
    nameEn: string;
    iconKey: string;
    element: ElementType;
    level: number;
    cooldownRatio: number; // 0 = ready, 1 = just cast
    totalDamage: number;
  }[];
  passives: { id: string; nameKo: string; nameEn: string; level: number; iconKey: string }[];
  dashCooldownRatio: number;
  boss: {
    active: boolean;
    nameKo: string;
    nameEn: string;
    titleKo: string;
    titleEn: string;
    hp: number;
    maxHp: number;
  } | null;
  bannerText: string | null;
  rerollsLeft: number;
  banishesLeft: number;
  blessesLeft: number;
}

interface EnemyEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  isElite: boolean;
  isBoss: boolean;
  kind: 'skeleton' | 'imp' | 'crawler' | 'wraith' | 'golem' | 'boss';
  spriteKey: string;
  color: string;
  accentColor: string;
  hitFlash: number;
  slowTimer: number;
  burnTimer: number;
  burnDmg: number;
  stunTimer: number;
  cursed: boolean;
  eliteCooldown: number;
  bossPatternIdx: number;
  bossPatternTimer: number;
  attackAnimTimer: number;
  visualHeight: number;
  xpValue: number;
}

interface ProjectileEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  element: ElementType;
  color: string;
  life: number;
  maxLife: number;
  pierce: number;
  hitIds: Set<number>;
  kind:
    | 'bolt'
    | 'dagger'
    | 'saw'
    | 'fireball'
    | 'ice_arrow'
    | 'ice_ball'
    | 'lightning_ball'
    | 'rage_light'
    | 'phoenix'
    | 'enemy_orb'
    | 'enemy_dagger'
    | 'enemy_rock'
    | 'enemy_crescent'
    | 'enemy_curse'
    | 'enemy_poison_needle'
    | 'enemy_poison_spit'
    | 'enemy_fireball'
    | 'enemy_ice_bullet'
    | 'enemy_ice_boss'
    | 'enemy_spear'
    | 'enemy_bone'
    | 'enemy_skull'
    | 'enemy_light_ball';
  skillId?: string;
  returning?: boolean;
  homing?: boolean;
  aoeRadius?: number;
  slow?: boolean;
  tickTimer?: number;
}

interface GroundZone {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  tickInterval: number;
  damage: number;
  element: ElementType;
  color: string;
  kind: 'meteor_fire' | 'blizzard' | 'dead_swamp' | 'sanctuary' | 'dark_tornado' | 'lightning_totem' | 'boss_lava' | 'boss_gas' | 'boss_telegraph';
  skillId?: string;
  isEnemy?: boolean;
  exploded?: boolean;
}

interface VisualEffect {
  kind: 'slash' | 'ring' | 'beam' | 'lightning' | 'pillar' | 'text' | 'particle' | 'cone' | 'reaper';
  x: number;
  y: number;
  tx?: number;
  ty?: number;
  angle?: number;
  radius?: number;
  color: string;
  life: number;
  maxLife: number;
  text?: string;
  isCrit?: boolean;
  points?: { x: number; y: number }[];
  vfxStyle?: 'fire' | 'ice' | 'lightning' | 'light' | 'dark' | 'rock' | 'blood' | 'icicle';
}

interface SummonReaperEntity {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  attackTimer: number;
  damage: number;
  radius: number;
  facing: number;
}

interface DropEntity {
  id: number;
  x: number;
  y: number;
  kind: 'xp' | 'gold' | 'potion' | 'item' | 'rune';
  value: number;
  rarity?: ItemRarity;
  item?: EquipItem;
  rune?: RuneId;
  color: string;
  life: number;
  bobPhase: number;
}

export interface BattleCallbacks {
  onHudUpdate: (hud: BattleHudSnapshot) => void;
  onLevelUpChoices: (choices: LevelUpChoice[], rerolls: number, banishes: number, blesses: number) => void;
  onRunFinished: (summary: RunResultSummary) => void;
}

export class BattleEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private floor: FloorDef;
  private save: TowerSaveData;
  private lang: TowerLang;
  private callbacks: BattleCallbacks;
  private baseStats: ComputedHeroStats;

  private rafId: number | null = null;
  private lastTs = 0;
  private paused = false;
  private finished = false;
  private hudTimer = 0;

  // Player state
  private px = 0;
  private py = 0;
  private facingAngle = 0;
  private hp = 200;
  private maxHp = 200;
  private mp = 100;
  private maxMp = 100;
  private xp = 0;
  private xpToNext = 12;
  private level = 1;
  private invulnTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashVx = 0;
  private dashVy = 0;
  private primaryCooldown = 0;
  private heroAttackAnimTimer = 0;
  private orbitAngle = 0;
  private frostNovaCooldown = 0;
  private lightningStormCooldown = 0;
  private hammerHitCooldowns = new Map<number, number>();
  private reapers: SummonReaperEntity[] = [];

  // Input
  private keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private autoPlay = false;
  private autoDirX = 0;
  private autoDirY = 0;

  // Run progress
  private elapsedSec = 0;
  private kills = 0;
  private eliteKills = 0;
  private bossKilled = false;
  private goldEarned = 0;
  private soulsEarned = 0;
  private gemDustEarned = 0;
  private itemsDropped: EquipItem[] = [];
  private runesDropped: RuneId[] = [];
  private primaryDamageTotal = 0;

  // Skills & LevelUp
  private activeSkills: ActiveSkillInstance[] = [];
  private passiveSkills: PassiveSkillInstance[] = [];
  private bannedSkillIds = new Set<string>();
  private rerollsLeft = 3;
  private banishesLeft = 2;
  private blessesLeft = 2;

  // Entities
  private nextId = 1;
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private zones: GroundZone[] = [];
  private vfx: VisualEffect[] = [];
  private drops: DropEntity[] = [];
  private spawnTimer = 0.4;
  private eliteTimer = 14;
  private bossSpawned = false;
  private shakeTime = 0;
  private shakeIntensity = 0;
  private bannerText: string | null = null;
  private bannerTimer = 0;
  private sprites = new Map<string, HTMLImageElement>();
  private tilePatterns = new Map<string, CanvasPattern | null>();
  private spatialGrid = new Map<number, EnemyEntity[]>();
  private readonly gridCellSize = 96;
  private vignetteGrad: CanvasGradient | null = null;
  private vignetteW = 0;
  private vignetteH = 0;
  private isMoving = false;
  private walkAnimTime = 0;

  constructor(
    canvas: HTMLCanvasElement,
    floor: FloorDef,
    save: TowerSaveData,
    lang: TowerLang,
    callbacks: BattleCallbacks,
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D unsupported');
    this.ctx = context;
    this.floor = floor;
    this.save = save;
    this.lang = lang;
    this.callbacks = callbacks;
    this.baseStats = computeHeroStats(save);

    this.maxHp = this.baseStats.maxHp;
    this.hp = this.maxHp;
    this.maxMp = this.baseStats.maxMp;
    this.mp = this.maxMp;

    // Give each Hero 1 thematic starter skill at Lv.1 so battle feels exciting immediately
    const starterSkillMap: Record<string, string> = {
      warrior: 'Skill1102', // Spinning Hammer
      wizard: 'Skill1203', // Fire Ball
      brawler: 'Skill1104', // Spin Cutter
      hunter: 'Skill1101', // Throwing Dagger
    };
    const starterId = starterSkillMap[save.selectedHero] || 'Skill1101';
    const starterDef = getActiveSkillDef(starterId) || ACTIVE_SKILLS[0];
    this.activeSkills.push({
      def: starterDef,
      level: 1,
      cooldownRemaining: 0.4,
      totalDamage: 0,
    });

    this.showBanner(lang === 'ko' ? `${floor.nameKo} 진입!` : `Entered ${floor.nameEn}!`, 2.6);
    this.preloadSprites();
  }

  private preloadSprites() {
    const heroId = this.save.selectedHero;
    const urls: Record<string, string> = {
      tile_crypt: '/tower-assets/tiles/BackgroundTileA.webp',
      tile_inferno: '/tower-assets/tiles/BackgroundTileB.webp',
      tile_swamp: '/tower-assets/tiles/BackgroundTileC.webp',
      tile_nightmare: '/tower-assets/tiles/BackgroundTileD.webp',
      tile_frost: '/tower-assets/tiles/BackgroundTileE.webp',
      tile_storm: '/tower-assets/tiles/BackgroundTileF.webp',
      tile_chaos: '/tower-assets/tiles/BackgroundTileG.webp',
      cracked_stone: '/tower-assets/tiles/CrackedStoneA.webp',
      hero_full: `/tower-assets/characters/hero_${heroId}.webp`,
      hero_sheet: `/tower-assets/characters/hero_${heroId}_sheet.webp`,
      hero_body: `/tower-assets/heroes/${heroId}_body.webp`,
      hero_helmet: `/tower-assets/heroes/${heroId}_helmet.webp`,
      ...(heroId !== 'brawler' ? { hero_weapon: `/tower-assets/heroes/${heroId}_weapon.webp` } : {}),
      boss_SkullKing: '/tower-assets/monsters/boss_SkullKing.webp',
      boss_SkullKing_sheet: '/tower-assets/monsters/boss_SkullKing_sheet.webp',
      boss_Hellblossom: '/tower-assets/monsters/boss_Hellblossom.webp',
      boss_Hellblossom_sheet: '/tower-assets/monsters/boss_Hellblossom_sheet.webp',
      boss_SwampPrincess: '/tower-assets/monsters/boss_SwampPrincess.webp',
      boss_SwampPrincess_sheet: '/tower-assets/monsters/boss_SwampPrincess_sheet.webp',
      boss_LordNightmares: '/tower-assets/monsters/boss_LordNightmares.webp',
      boss_LordNightmares_sheet: '/tower-assets/monsters/boss_LordNightmares_sheet.webp',
      boss_FrostJudge: '/tower-assets/monsters/boss_FrostJudge.webp',
      boss_FrostJudge_sheet: '/tower-assets/monsters/boss_FrostJudge_sheet.webp',
      boss_DoomThunder: '/tower-assets/monsters/boss_DoomThunder.webp',
      boss_DoomThunder_sheet: '/tower-assets/monsters/boss_DoomThunder_sheet.webp',
      mon_101_Elite: '/tower-assets/monsters/mon_101_Elite.webp',
      mon_101_Elite_sheet: '/tower-assets/monsters/mon_101_Elite_sheet.webp',
      mon_102: '/tower-assets/monsters/mon_102.webp',
      mon_102_sheet: '/tower-assets/monsters/mon_102_sheet.webp',
      mon_104: '/tower-assets/monsters/mon_104.webp',
      mon_104_sheet: '/tower-assets/monsters/mon_104_sheet.webp',
      mon_202: '/tower-assets/monsters/mon_202.webp',
      mon_202_sheet: '/tower-assets/monsters/mon_202_sheet.webp',
      mon_301_Elite: '/tower-assets/monsters/mon_301_Elite.webp',
      mon_301_Elite_sheet: '/tower-assets/monsters/mon_301_Elite_sheet.webp',
      mon_302: '/tower-assets/monsters/mon_302.webp',
      mon_302_sheet: '/tower-assets/monsters/mon_302_sheet.webp',
      mon_304: '/tower-assets/monsters/mon_304.webp',
      mon_304_sheet: '/tower-assets/monsters/mon_304_sheet.webp',
      mon_306: '/tower-assets/monsters/mon_306.webp',
      mon_306_sheet: '/tower-assets/monsters/mon_306_sheet.webp',
      mon_308: '/tower-assets/monsters/mon_308.webp',
      mon_308_sheet: '/tower-assets/monsters/mon_308_sheet.webp',
      mon_310: '/tower-assets/monsters/mon_310.webp',
      mon_310_sheet: '/tower-assets/monsters/mon_310_sheet.webp',
      mon_314: '/tower-assets/monsters/mon_314.webp',
      mon_314_sheet: '/tower-assets/monsters/mon_314_sheet.webp',
      mon_317: '/tower-assets/monsters/mon_317.webp',
      mon_317_sheet: '/tower-assets/monsters/mon_317_sheet.webp',
      mon_318: '/tower-assets/monsters/mon_318.webp',
      mon_318_sheet: '/tower-assets/monsters/mon_318_sheet.webp',
      mon_401: '/tower-assets/monsters/mon_401.webp',
      mon_401_sheet: '/tower-assets/monsters/mon_401_sheet.webp',
      mon_402: '/tower-assets/monsters/mon_402.webp',
      mon_402_sheet: '/tower-assets/monsters/mon_402_sheet.webp',
      mon_404: '/tower-assets/monsters/mon_404.webp',
      mon_404_sheet: '/tower-assets/monsters/mon_404_sheet.webp',
      mon_406: '/tower-assets/monsters/mon_406.webp',
      mon_406_sheet: '/tower-assets/monsters/mon_406_sheet.webp',
      mon_501_Elite: '/tower-assets/monsters/mon_501_Elite.webp',
      mon_501_Elite_sheet: '/tower-assets/monsters/mon_501_Elite_sheet.webp',
      mon_502: '/tower-assets/monsters/mon_502.webp',
      mon_502_sheet: '/tower-assets/monsters/mon_502_sheet.webp',
      mon_602: '/tower-assets/monsters/mon_602.webp',
      mon_602_sheet: '/tower-assets/monsters/mon_602_sheet.webp',
      mon_702: '/tower-assets/monsters/mon_702.webp',
      mon_702_sheet: '/tower-assets/monsters/mon_702_sheet.webp',
      mon_801_Elite: '/tower-assets/monsters/mon_801_Elite.webp',
      mon_801_Elite_sheet: '/tower-assets/monsters/mon_801_Elite_sheet.webp',
      mon_802: '/tower-assets/monsters/mon_802.webp',
      mon_802_sheet: '/tower-assets/monsters/mon_802_sheet.webp',
      mon_902: '/tower-assets/monsters/mon_902.webp',
      mon_902_sheet: '/tower-assets/monsters/mon_902_sheet.webp',
      magic_circle: '/tower-assets/vfx/FX_MagicCircle.webp',
      axe_attack: '/tower-assets/vfx/AxeAttack.webp',
      fire_tex: '/tower-assets/vfx/Fire.webp',
      fire_wave: '/tower-assets/vfx/FireWave.webp',
      frost_nova: '/tower-assets/vfx/FrostNova.webp',
      ice_bomb: '/tower-assets/vfx/IceBomb.webp',
      ice_beam: '/tower-assets/vfx/IceBeam.webp',
      thunder_strike: '/tower-assets/vfx/ThunderStrike.webp',
      lightning_wave: '/tower-assets/vfx/LightningWave.webp',
      chain_lightning: '/tower-assets/vfx/ChainLightning.webp',
      holy_light: '/tower-assets/vfx/HolyLight.webp',
      beam_cross: '/tower-assets/vfx/BeamCross.webp',
      cross_light: '/tower-assets/vfx/CrossLight.webp',
      rage_light: '/tower-assets/vfx/RageLight.webp',
      dead_swamp: '/tower-assets/vfx/DeadSwamp2.webp',
      blizzard_ground: '/tower-assets/vfx/BlizzardGround.webp',
      rage_rock: '/tower-assets/vfx/RageRock.webp',
      arcane_explosion: '/tower-assets/vfx/ArcaneExplosion.webp',
      lightning_ball: '/tower-assets/vfx/LightningBallBig.webp',
      poison_proj: '/tower-assets/vfx/PoisonProjectile.webp',
      boss_spear: '/tower-assets/vfx/Boss_LightningSpear.webp',
      blood_spark: '/tower-assets/vfx/BloodSpark.webp',
      appear_smoke: '/tower-assets/vfx/AppearSmoke.webp',
      dagger_vfx: '/tower-assets/vfx/Dagger.webp',
      enemy_curse: '/tower-assets/vfx/CurseProjectile.webp',
      enemy_poison_needle: '/tower-assets/vfx/PoisonNeedle.webp',
      enemy_poison_spit: '/tower-assets/vfx/PoisonSpitting.webp',
      enemy_fireball: '/tower-assets/vfx/FireBallM.webp',
      enemy_ice_bullet: '/tower-assets/vfx/IceBullet.webp',
      enemy_ice_boss: '/tower-assets/vfx/IceBossBall.webp',
      enemy_spear: '/tower-assets/vfx/AttackSpear.webp',
      enemy_bone: '/tower-assets/vfx/BonePiece.webp',
      enemy_skull: '/tower-assets/vfx/SkullCurse_0.webp',
      enemy_light_ball: '/tower-assets/vfx/LightBall.webp',
      hammer_icon: '/tower-assets/icons/skills/UI_Hammer.webp',
      shuriken_icon: '/tower-assets/icons/skills/UI_Shuriken.webp',
      phoenix_icon: '/tower-assets/icons/skills/UI_Phoenix.webp',
      reaper_icon: '/tower-assets/icons/skills/UI_Reaper.webp',
      phoenix_body: '/tower-assets/vfx/PhoenixBody.webp',
      phoenix_wing_front: '/tower-assets/vfx/PhoenixWingFront.webp',
      phoenix_wing_back: '/tower-assets/vfx/PhoenixWingBack.webp',
      skill_hammer: '/tower-assets/vfx/Hammer.webp',
      skill_shuriken: '/tower-assets/vfx/Shuriken.webp',
      skill_meteor: '/tower-assets/vfx/Meteor.webp',
      skill_fire_floor: '/tower-assets/vfx/FireFloor.webp',
      skill_fireball: '/tower-assets/vfx/FireBall.webp',
      skill_shot_flame: '/tower-assets/vfx/ShotFlame.webp',
      skill_ice_arrow: '/tower-assets/vfx/IceArrow.webp',
      skill_icicle: '/tower-assets/vfx/Icicle.webp',
      skill_ice_ball: '/tower-assets/vfx/IceBall.webp',
      skill_sickle_dark: '/tower-assets/vfx/SickleDark.webp',
      totem_pole: '/tower-assets/ui/TotemPole.webp',
      drop_light: '/tower-assets/vfx/DropItemLight_512_0.webp',
      drop_pillar_gold: '/tower-assets/ui/DropItem.webp',
      drop_pillar_purple: '/tower-assets/ui/DropItemPurple.webp',
      exp_small: '/tower-assets/ui/ExpSmall.webp',
      exp_medium: '/tower-assets/ui/ExpMedium.webp',
      exp_large: '/tower-assets/ui/ExpLarge.webp',
      gold_small: '/tower-assets/ui/GoldInGame.webp',
      gold_large: '/tower-assets/ui/GoldLarge.webp',
      potion_drop: '/tower-assets/ui/Bottle.webp',
      heal_cross: '/tower-assets/ui/HealCross_0.webp',
      rune_drop: '/tower-assets/ui/RuneDrop.webp',
      drop_weapon: '/tower-assets/ui/DropItem_Weapon.webp',
      drop_armor: '/tower-assets/ui/DropItem_Armor.webp',
      drop_helmet: '/tower-assets/ui/DropItem_Helmet.webp',
      drop_gloves: '/tower-assets/ui/DropItem_Gloves.webp',
      drop_boots: '/tower-assets/ui/DropItem_Boots.webp',
      drop_ring: '/tower-assets/ui/DropItem_Ring.webp',
      drop_amulet: '/tower-assets/ui/DropItem_Necklace.webp',
      drop_offhand: '/tower-assets/ui/DropItem_Cloak.webp',
      drop_generic: '/tower-assets/ui/DropItem_Belt.webp',
    };
    for (const [k, src] of Object.entries(urls)) {
      const img = new Image();
      img.src = src;
      img.onload = () => {
        this.sprites.set(k, img);
      };
    }
  }

  public setLang(lang: TowerLang) {
    this.lang = lang;
  }

  public setPaused(p: boolean) {
    this.paused = p;
    if (!p) {
      this.lastTs = performance.now();
    }
  }

  public setKey(code: string, down: boolean) {
    if (down) this.keys.add(code);
    else this.keys.delete(code);
  }

  public setJoystick(dx: number, dy: number) {
    this.joyX = dx;
    this.joyY = dy;
  }

  public setAutoPlay(enabled: boolean) {
    this.autoPlay = enabled;
    if (!enabled) {
      this.autoDirX = 0;
      this.autoDirY = 0;
    }
  }

  public triggerDash() {
    if (this.paused || this.finished || this.dashCooldown > 0) return;
    let dx = this.joyX;
    let dy = this.joyY;
    if (Math.hypot(dx, dy) < 0.1) {
      dx = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
      dy = (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) - (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0);
    }
    if (Math.hypot(dx, dy) < 0.1 && this.autoPlay) {
      dx = this.autoDirX;
      dy = this.autoDirY;
    }
    const len = Math.hypot(dx, dy);
    if (len > 0.05) {
      this.dashVx = (dx / len) * 620;
      this.dashVy = (dy / len) * 620;
    } else {
      this.dashVx = Math.cos(this.facingAngle) * 620;
      this.dashVy = Math.sin(this.facingAngle) * 620;
    }
    this.dashTimer = 0.18;
    this.dashCooldown = 2.4;
    this.invulnTimer = Math.max(this.invulnTimer, 0.25);
    towerAudio.playSfx('BossSFX_SwampPrincessDash', 150);
    for (let i = 0; i < 8; i++) {
      this.vfx.push({
        kind: 'particle',
        x: this.px,
        y: this.py,
        tx: (Math.random() - 0.5) * 80,
        ty: (Math.random() - 0.5) * 80,
        radius: 5,
        color: '#facc15',
        life: 0.3,
        maxLife: 0.3,
      });
    }
  }

  /** Autonomous survival steering: dodge enemy telegraphs/projectiles, space mobs, gather orbs & loot */
  private computeAutoMove(eff: ComputedHeroStats, dt: number): { x: number; y: number } {
    let vx = 0;
    let vy = 0;
    let dodgeUrgency = 0;

    // 1. Dodge enemy ground telegraphs & lava/poison zones
    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i];
      if (!z.isEnemy) continue;
      const dx = this.px - z.x;
      const dy = this.py - z.y;
      const dist = Math.hypot(dx, dy);
      const safeR = z.radius + 54;
      if (dist < safeR) {
        const w = (1 - dist / safeR) * 4.2 + 1.1;
        dodgeUrgency += w;
        if (dist > 1) {
          vx += (dx / dist) * w;
          vy += (dy / dist) * w;
        } else {
          const fallbackAng = this.elapsedSec * 1.3;
          vx += Math.cos(fallbackAng) * w;
          vy += Math.sin(fallbackAng) * w;
        }
        if (dist < z.radius + 14 && z.life < 0.55 && this.dashCooldown <= 0) {
          this.autoDirX = vx;
          this.autoDirY = vy;
          this.triggerDash();
        }
      }
    }

    // 2. Evade incoming enemy projectiles laterally + slightly away
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (!p.kind.startsWith('enemy_')) continue;
      const dx = this.px - p.x;
      const dy = this.py - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 145 || dist < 1) continue;
      const pSpd = Math.hypot(p.vx, p.vy) || 1;
      const pvX = p.vx / pSpd;
      const pvY = p.vy / pSpd;
      const dot = dx * pvX + dy * pvY;
      if (dot > 0) {
        const cross = dx * pvY - dy * pvX;
        const side = cross >= 0 ? 1 : -1;
        const perpX = -pvY * side;
        const perpY = pvX * side;
        const w = (1 - dist / 145) * 2.8;
        dodgeUrgency += w * 0.7;
        vx += (perpX * 0.8 + (dx / dist) * 0.35) * w;
        vy += (perpY * 0.8 + (dy / dist) * 0.35) * w;
      }
    }

    // 3. Maintain safe spacing from chasing enemies & dash out when cornered
    const near = this.queryEnemies(this.px, this.py, 175);
    let closeDanger = 0;
    let sepX = 0;
    let sepY = 0;
    for (let i = 0; i < near.length; i++) {
      const e = near[i];
      if (e.hp <= 0) continue;
      const dx = this.px - e.x;
      const dy = this.py - e.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 85) closeDanger += 1;
      const keepDist = e.isBoss
        ? e.radius + 125
        : e.isElite || e.spriteKey === 'mon_702'
          ? e.radius + 95
          : e.radius + 68;
      if (dist < keepDist && dist > 0.5) {
        const w = ((keepDist - dist) / keepDist) * (e.isBoss ? 3.0 : 2.1);
        sepX += (dx / dist) * w;
        sepY += (dy / dist) * w;
      }
    }
    vx += sepX;
    vy += sepY;
    if (closeDanger >= 3 && this.dashCooldown <= 0 && this.hp < this.maxHp * 0.88 && Math.hypot(sepX, sepY) > 0.2) {
      this.autoDirX = sepX;
      this.autoDirY = sepY;
      this.triggerDash();
    }

    // 4. Prioritize collecting nearby Potions, Equipment/Runes, and XP/Gold orbs
    if (dodgeUrgency < 2.2 && this.drops.length > 0) {
      let bestDrop: DropEntity | null = null;
      let bestScore = -1;
      const needPotion = this.hp < this.maxHp * 0.78;
      const limit = Math.min(this.drops.length, 60);
      for (let i = 0; i < limit; i++) {
        const d = this.drops[i];
        const dist = Math.hypot(d.x - this.px, d.y - this.py);
        if (dist > 440) continue;
        // Skip drops inside an active enemy telegraph zone
        let hazardBlocked = false;
        for (let zIdx = 0; zIdx < this.zones.length; zIdx++) {
          const z = this.zones[zIdx];
          if (z.isEnemy && Math.hypot(d.x - z.x, d.y - z.y) < z.radius + 20) {
            hazardBlocked = true;
            break;
          }
        }
        if (hazardBlocked) continue;

        let basePri = 0;
        if (d.kind === 'potion') {
          basePri = needPotion ? 320 : 25;
        } else if (d.kind === 'item') {
          basePri = d.rarity === 'legendary' ? 420 : d.rarity === 'rare' ? 280 : 190;
        } else if (d.kind === 'rune') {
          basePri = 300;
        } else if (d.kind === 'xp') {
          basePri = 120 * (1 + Math.min(3, d.value / 12));
        } else if (d.kind === 'gold') {
          basePri = 75;
        }
        const score = basePri / (dist + 45);
        if (score > bestScore) {
          bestScore = score;
          bestDrop = d;
        }
      }
      if (bestDrop) {
        const dx = bestDrop.x - this.px;
        const dy = bestDrop.y - this.py;
        const dist = Math.hypot(dx, dy);
        if (dist > 4) {
          const pull = bestDrop.kind === 'item' || (bestDrop.kind === 'potion' && needPotion) ? 1.85 : 1.35;
          vx += (dx / dist) * pull;
          vy += (dy / dist) * pull;
        }
      }
    }

    // 5. Kite / orbit nearest target within optimal attack range
    const target = this.findNearestEnemy(680);
    if (target && Math.hypot(vx, vy) < 1.1) {
      const heroDef = getHeroDef(this.save.selectedHero);
      const prefR = heroDef.primaryAttack.projectile ? 195 : Math.max(88, heroDef.primaryAttack.range * 0.92);
      const dx = target.x - this.px;
      const dy = target.y - this.py;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const ux = dx / dist;
      const uy = dy / dist;
      const radialPull = dist > prefR + 30 ? 0.9 : dist < prefR - 25 ? -0.9 : 0;
      const orbitSign = Math.floor(this.elapsedSec / 6) % 2 === 0 ? 1 : -1;
      vx += ux * radialPull + -uy * orbitSign * 0.85;
      vy += uy * radialPull + ux * orbitSign * 0.85;
    } else if (Math.hypot(vx, vy) < 0.25) {
      // Gentle patrol circle around arena center so hero never stands completely still
      const patrolAng = this.elapsedSec * 1.1;
      vx += Math.cos(patrolAng);
      vy += Math.sin(patrolAng);
    }

    const outLen = Math.hypot(vx, vy);
    const tx = outLen > 0.01 ? vx / outLen : 0;
    const ty = outLen > 0.01 ? vy / outLen : 0;
    const blend = Math.min(1, dt * 10);
    this.autoDirX += (tx - this.autoDirX) * blend;
    this.autoDirY += (ty - this.autoDirY) * blend;
    return { x: this.autoDirX, y: this.autoDirY };
  }

  public start() {
    this.lastTs = performance.now();
    const loop = (ts: number) => {
      if (this.finished) return;
      const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;
      if (!this.paused) {
        this.update(dt);
      }
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
    this.emitHud();
  }

  public destroy() {
    this.finished = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public forceRetreat() {
    if (this.finished) return;
    this.finishRun(false);
  }

  public rerollLevelUpChoices() {
    if (this.rerollsLeft <= 0) return;
    this.rerollsLeft -= 1;
    towerAudio.playSfx('UI_Button', 40);
    this.callbacks.onLevelUpChoices(this.rollSkillChoices(), this.rerollsLeft, this.banishesLeft, this.blessesLeft);
  }

  public banishChoice(id: string) {
    if (this.banishesLeft <= 0) return;
    this.banishesLeft -= 1;
    this.bannedSkillIds.add(id);
    towerAudio.playSfx('UI_Confirm', 40);
    this.callbacks.onLevelUpChoices(this.rollSkillChoices(), this.rerollsLeft, this.banishesLeft, this.blessesLeft);
  }

  public applyLevelUpChoice(choice: LevelUpChoice, withBless: boolean) {
    const levelsToAdd = withBless && this.blessesLeft > 0 ? 2 : 1;
    if (withBless && this.blessesLeft > 0) {
      this.blessesLeft -= 1;
    }

    if (choice.kind === 'active') {
      const existing = this.activeSkills.find((s) => s.def.id === choice.id);
      if (existing) {
        existing.level = Math.min(existing.def.maxLevel, existing.level + levelsToAdd);
      } else {
        const def = getActiveSkillDef(choice.id);
        if (def) {
          this.activeSkills.push({
            def,
            level: Math.min(def.maxLevel, levelsToAdd),
            cooldownRemaining: 0.15,
            totalDamage: 0,
          });
        }
      }
    } else {
      const existing = this.passiveSkills.find((p) => p.def.id === choice.id);
      if (existing) {
        existing.level = Math.min(existing.def.maxLevel, existing.level + levelsToAdd);
      } else {
        const def = PASSIVE_SKILLS.find((p) => p.id === choice.id);
        if (def) {
          this.passiveSkills.push({ def, level: Math.min(def.maxLevel, levelsToAdd) });
        }
      }
      // Heal slightly when maxHp passive increases
      const eff = this.getEffectiveStats();
      this.maxHp = eff.maxHp;
      this.maxMp = eff.maxMp;
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.12);
    }

    towerAudio.playSfx('UI_SkillConfirm', 40);
    this.paused = false;
    this.lastTs = performance.now();
    this.emitHud();
  }

  private showBanner(text: string, duration = 2.5) {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  private getEffectiveStats() {
    const s = { ...this.baseStats };
    for (const p of this.passiveSkills) {
      const bonus = p.def.valuePerLevel * p.level;
      if (p.def.stat === 'attackPower') s.attackPower += bonus;
      else if (p.def.stat === 'attackSpeed') s.attackSpeedPct += bonus;
      else if (p.def.stat === 'critChance') s.critChance = Math.min(90, s.critChance + bonus);
      else if (p.def.stat === 'critDamage') s.critDamage += bonus;
      else if (p.def.stat === 'moveSpeed') s.moveSpeed = Math.round(s.moveSpeed * (1 + bonus / 100));
      else if (p.def.stat === 'armor') {
        s.armor += bonus;
        s.maxHp += bonus * 4;
      } else if (p.def.stat === 'hpRegen') s.hpRegen += bonus;
      else if (p.def.stat === 'cooldownReduction') s.cooldownReduction = Math.min(65, s.cooldownReduction + bonus);
      else if (p.def.stat === 'pickupRange') s.pickupRange = Math.round(s.pickupRange * (1 + bonus / 100));
      else if (p.def.stat === 'goldGain') {
        s.goldGain += bonus;
        s.expGain += Math.round(bonus * 0.7);
      }
    }

    // Legendary dynamic effects
    if (s.legendaryEffects.has('soul_harvest')) {
      const stacks = Math.min(15, Math.floor(this.kills / 20));
      s.attackPower = Math.round(s.attackPower * (1 + stacks * 0.03));
    }
    if (s.legendaryEffects.has('gold_surge')) {
      s.goldGain += 35;
      const goldStacks = Math.min(4, Math.floor(this.goldEarned / 500));
      if (goldStacks > 0) {
        s.attackPower = Math.round(s.attackPower * (1 + goldStacks * 0.15));
      }
    }
    if (s.legendaryEffects.has('berserk_fury') && this.hp <= this.maxHp * 0.5) {
      s.attackSpeedPct += 40;
      s.critChance = Math.min(95, s.critChance + 20);
    }
    return s;
  }

  private rebuildSpatialGrid() {
    this.spatialGrid.clear();
    const cs = this.gridCellSize;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.hp <= 0) continue;
      const cx = Math.floor(e.x / cs);
      const cy = Math.floor(e.y / cs);
      const key = ((cx + 2048) << 12) | ((cy + 2048) & 0xfff);
      let bucket = this.spatialGrid.get(key);
      if (!bucket) {
        bucket = [];
        this.spatialGrid.set(key, bucket);
      }
      bucket.push(e);
    }
  }

  private queryEnemies(x: number, y: number, radius: number): EnemyEntity[] {
    const cs = this.gridCellSize;
    const minX = Math.floor((x - radius) / cs);
    const maxX = Math.floor((x + radius) / cs);
    const minY = Math.floor((y - radius) / cs);
    const maxY = Math.floor((y + radius) / cs);
    const result: EnemyEntity[] = [];
    for (let cx = minX; cx <= maxX; cx++) {
      for (let cy = minY; cy <= maxY; cy++) {
        const key = ((cx + 2048) << 12) | ((cy + 2048) & 0xfff);
        const bucket = this.spatialGrid.get(key);
        if (bucket) {
          for (let k = 0; k < bucket.length; k++) {
            result.push(bucket[k]);
          }
        }
      }
    }
    return result;
  }

  private update(dt: number) {
    this.rebuildSpatialGrid();
    this.elapsedSec += dt;
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }
    if (this.shakeTime > 0) this.shakeTime -= dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    if (this.frostNovaCooldown > 0) this.frostNovaCooldown -= dt;
    if (this.heroAttackAnimTimer > 0) this.heroAttackAnimTimer = Math.max(0, this.heroAttackAnimTimer - dt);

    const eff = this.getEffectiveStats();
    this.maxHp = eff.maxHp;
    this.maxMp = eff.maxMp;
    this.hp = Math.min(this.maxHp, this.hp + eff.hpRegen * dt);
    this.mp = Math.min(this.maxMp, this.mp + eff.mpRegen * dt);

    // Movement
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.px += this.dashVx * dt;
      this.py += this.dashVy * dt;
    } else {
      let mx = this.joyX;
      let my = this.joyY;
      if (Math.hypot(mx, my) < 0.08) {
        mx = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
        my = (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) - (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0);
      }
      if (Math.hypot(mx, my) < 0.08 && this.autoPlay) {
        const autoMove = this.computeAutoMove(eff, dt);
        mx = autoMove.x;
        my = autoMove.y;
      }
      const len = Math.hypot(mx, my);
      if (len > 0.08) {
        const nx = mx / Math.max(1, len);
        const ny = my / Math.max(1, len);
        this.px += nx * eff.moveSpeed * dt;
        this.py += ny * eff.moveSpeed * dt;
        this.facingAngle = Math.atan2(ny, nx);
        this.isMoving = true;
        this.walkAnimTime += dt * 11;
      } else {
        this.isMoving = false;
      }
    }

    // Orbit angle for hammers & real-time orbital collisions + roaming reapers + lightning storm proc
    this.orbitAngle += dt * 3.4;
    this.updateOrbitalHammers(dt, eff);
    this.updateReapers(dt, eff);
    if (eff.legendaryEffects.has('lightning_storm')) {
      this.lightningStormCooldown -= dt;
      if (this.lightningStormCooldown <= 0) {
        this.lightningStormCooldown = 2.5;
        const target = this.findNearestEnemy(340);
        if (target) {
          this.vfx.push({ kind: 'pillar', x: target.x, y: target.y, radius: 68, color: '#fde047', vfxStyle: 'lightning', life: 0.4, maxLife: 0.4 });
          for (const e of this.queryEnemies(target.x, target.y, 90)) {
            if (e.hp > 0 && (e.x - target.x) ** 2 + (e.y - target.y) ** 2 <= (68 + e.radius) ** 2) {
              this.damageEnemy(e, 65, 'lightning', eff);
              e.stunTimer = Math.max(e.stunTimer, 0.35);
            }
          }
        }
      }
    }

    // Primary attack
    const heroDef = getHeroDef(this.save.selectedHero);
    this.primaryCooldown -= dt;
    if (this.primaryCooldown <= 0) {
      const aspdMult = 1 + eff.attackSpeedPct / 100;
      this.primaryCooldown = Math.max(0.16, heroDef.primaryAttack.cooldown / aspdMult);
      this.firePrimaryAttack(eff);
    }

    // Active skills
    const cdrMult = 1 - eff.cooldownReduction / 100;
    for (const sk of this.activeSkills) {
      sk.cooldownRemaining -= dt;
      if (sk.cooldownRemaining <= 0) {
        const isFire = sk.def.element === 'fire';
        const fireCdr = isFire && eff.legendaryEffects.has('phoenix_cdr') ? 0.85 : 1;
        const aspdFactor = 1 / (1 + eff.attackSpeedPct / 220);
        sk.cooldownRemaining = Math.max(0.32, sk.def.baseCooldown * cdrMult * fireCdr * aspdFactor);
        const mpCost = eff.legendaryEffects.has('blood_magic') ? 0 : sk.def.mpCost;
        if (this.mp >= mpCost) {
          this.mp -= mpCost;
          this.castActiveSkill(sk, eff);
        }
      }
    }

    // Spawn waves or Boss
    if (!this.bossSpawned && this.elapsedSec >= this.floor.durationSec) {
      this.bossSpawned = true;
      if (this.floor.boss) {
        this.spawnBoss();
      } else {
        // Non-boss floor cleared upon surviving duration!
        towerAudio.playSfx('RunSuccess', 0);
        this.finishRun(true);
        return;
      }
    }

    // Wave spawning
    this.spawnTimer -= dt;
    const maxEnemies = this.bossSpawned ? 45 : 140;
    if (this.spawnTimer <= 0 && this.enemies.length < maxEnemies) {
      const progress = Math.min(1, this.elapsedSec / this.floor.durationSec);
      const batch = this.bossSpawned ? 2 : 2 + Math.floor(progress * 4);
      for (let i = 0; i < batch; i++) this.spawnEnemy(false);
      this.spawnTimer = this.bossSpawned ? 1.8 : Math.max(0.38, 1.05 - progress * 0.55);
    }

    this.eliteTimer -= dt;
    if (this.eliteTimer <= 0 && !this.bossSpawned) {
      this.spawnEnemy(true);
      this.eliteTimer = 16;
    }

    // Update enemies
    this.updateEnemies(dt, eff);
    this.updateProjectiles(dt, eff);
    this.updateZones(dt, eff);
    this.updateDrops(dt, eff);
    this.updateVfx(dt);

    // HUD throttle
    this.hudTimer += dt;
    if (this.hudTimer >= 0.1) {
      this.hudTimer = 0;
      this.emitHud();
    }
  }

  private updateOrbitalHammers(dt: number, eff: ComputedHeroStats) {
    const hammerSk = this.activeSkills.find((s) => s.def.behavior === 'hammer_orbit');
    if (!hammerSk) return;
    for (const [id, cd] of this.hammerHitCooldowns.entries()) {
      if (cd - dt <= 0) this.hammerHitCooldowns.delete(id);
      else this.hammerHitCooldowns.set(id, cd - dt);
    }
    const count = 2 + Math.floor(hammerSk.level / 2);
    const rad = hammerSk.def.baseRadius + hammerSk.level * 6;
    const dmg = hammerSk.def.baseDamage * (1 + (hammerSk.level - 1) * 0.24) * 0.42;
    for (let i = 0; i < count; i++) {
      const a = this.orbitAngle + (i * Math.PI * 2) / count;
      const hx = this.px + Math.cos(a) * rad;
      const hy = this.py + Math.sin(a) * rad;
      const near = this.queryEnemies(hx, hy, 42);
      for (const e of near) {
        if (e.hp > 0 && !this.hammerHitCooldowns.has(e.id) && (e.x - hx) ** 2 + (e.y - hy) ** 2 <= (24 + e.radius) ** 2) {
          this.hammerHitCooldowns.set(e.id, 0.42);
          this.damageEnemy(e, dmg, 'physical', eff, hammerSk.def.id, 14);
          this.vfx.push({ kind: 'ring', x: e.x, y: e.y, radius: 22, color: '#e2e8f0', vfxStyle: 'blood', life: 0.16, maxLife: 0.16 });
        }
      }
    }
  }

  private updateReapers(dt: number, eff: ComputedHeroStats) {
    for (let i = this.reapers.length - 1; i >= 0; i--) {
      const r = this.reapers[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.reapers.splice(i, 1);
        continue;
      }
      // Chase nearest enemy or hover near player
      let nearest: EnemyEntity | null = null;
      let bestD = 380 * 380;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const d2 = (e.x - r.x) ** 2 + (e.y - r.y) ** 2;
        if (d2 < bestD) {
          bestD = d2;
          nearest = e;
        }
      }
      const tx = nearest ? nearest.x : this.px + 65;
      const ty = nearest ? nearest.y : this.py - 30;
      const dx = tx - r.x;
      const dy = ty - r.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 28) {
        const ang = Math.atan2(dy, dx);
        r.facing = ang;
        r.x += Math.cos(ang) * 230 * dt;
        r.y += Math.sin(ang) * 230 * dt;
      }
      r.attackTimer -= dt;
      if (r.attackTimer <= 0 && nearest && dist < r.radius + 30) {
        r.attackTimer = 0.72;
        this.vfx.push({ kind: 'reaper', x: r.x, y: r.y, radius: r.radius, angle: r.facing, color: '#a855f7', vfxStyle: 'dark', life: 0.32, maxLife: 0.32 });
        for (const e of this.queryEnemies(r.x, r.y, r.radius + 32)) {
          if (e.hp > 0 && (e.x - r.x) ** 2 + (e.y - r.y) ** 2 <= (r.radius + e.radius) ** 2) {
            this.damageEnemy(e, r.damage, 'dark', eff, 'Skill1602', 16);
          }
        }
      }
    }
  }

  private findNearestEnemy(maxRange = 9999): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestD = maxRange * maxRange;
    for (const e of this.enemies) {
      const dx = e.x - this.px;
      const dy = e.y - this.py;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD) {
        bestD = d2;
        best = e;
      }
    }
    return best;
  }

  private rollDamage(baseDmg: number, element: ElementType, eff: ComputedHeroStats, target: EnemyEntity): { amount: number; isCrit: boolean } {
    let dmg = baseDmg * (eff.attackPower / 26);
    if (eff.legendaryEffects.has('blood_magic')) dmg *= 1.25;
    if (element === 'fire' && eff.legendaryEffects.has('phoenix_cdr')) dmg *= 1.35;
    if (element === 'lightning' && eff.legendaryEffects.has('chain_split')) dmg *= 1.3;
    if ((target.isElite || target.isBoss) && eff.legendaryEffects.has('execute_boss')) dmg *= 1.4;
    if (target.cursed) dmg *= 1.2;

    const isCrit = Math.random() * 100 < eff.critChance;
    if (isCrit) {
      dmg *= eff.critDamage / 100;
      if (eff.legendaryEffects.has('crit_heal')) {
        this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.015);
      }
    }
    return { amount: Math.max(1, Math.round(dmg * (0.92 + Math.random() * 0.16))), isCrit };
  }

  private damageEnemy(target: EnemyEntity, baseDmg: number, element: ElementType, eff: ComputedHeroStats, skillId?: string, knockback = 0) {
    if (target.hp <= 0) return;
    const { amount, isCrit } = this.rollDamage(baseDmg, element, eff, target);
    target.hp -= amount;
    target.hitFlash = 0.1;

    if (knockback > 0 && !target.isBoss) {
      const ang = Math.atan2(target.y - this.py, target.x - this.px);
      target.x += Math.cos(ang) * knockback;
      target.y += Math.sin(ang) * knockback;
    }

    if (eff.lifesteal > 0) {
      this.hp = Math.min(this.maxHp, this.hp + Math.max(0.3, amount * (eff.lifesteal / 100) * 0.15));
    }

    if (skillId) {
      const sk = this.activeSkills.find((s) => s.def.id === skillId);
      if (sk) sk.totalDamage += amount;
    } else {
      this.primaryDamageTotal += amount;
    }

    if (this.save.settings.showDamageNumbers && this.vfx.length < 130) {
      this.vfx.push({
        kind: 'text',
        x: target.x + (Math.random() - 0.5) * 18,
        y: target.y - target.radius - 6,
        color: isCrit ? '#fde047' : element === 'fire' ? '#fb923c' : element === 'ice' ? '#7dd3fc' : element === 'lightning' ? '#fef08a' : element === 'dark' ? '#d8b4fe' : '#f8fafc',
        text: isCrit ? `${amount}!` : `${amount}`,
        isCrit,
        life: 0.52,
        maxLife: 0.52,
      });
    }
    if (isCrit && this.vfx.length < 130) {
      this.vfx.push({
        kind: 'ring',
        x: target.x,
        y: target.y,
        radius: 26,
        color: '#ef4444',
        vfxStyle: 'blood',
        life: 0.18,
        maxLife: 0.18,
      });
    }

    if (target.hp <= 0) {
      this.onEnemyKilled(target, eff);
    }
  }

  private onEnemyKilled(e: EnemyEntity, eff: ComputedHeroStats) {
    this.kills += 1;
    if (e.isElite) this.eliteKills += 1;

    // Death Curse corpse explosion (dark purple arcane blast!)
    if (e.cursed) {
      this.vfx.push({ kind: 'ring', x: e.x, y: e.y, radius: 75, color: '#c084fc', vfxStyle: 'dark', life: 0.3, maxLife: 0.3 });
      for (const other of this.queryEnemies(e.x, e.y, 85)) {
        if (other !== e && other.hp > 0 && (other.x - e.x) ** 2 + (other.y - e.y) ** 2 < 75 * 75) {
          this.damageEnemy(other, 42, 'dark', eff, 'Skill1601');
        }
      }
    }

    // Bomber monster (mon_702) leaves a brief telegraphed death blast
    if (e.spriteKey === 'mon_702') {
      this.zones.push({
        x: e.x,
        y: e.y,
        radius: 62,
        life: 0.85,
        maxLife: 0.85,
        tickTimer: 0.8,
        tickInterval: 2,
        damage: e.damage * 1.1,
        element: 'fire',
        color: '#fb923c',
        kind: 'boss_telegraph',
        isEnemy: true,
      });
    }

    // XP gem (merge excess gems when drops > 95 to keep 60fps smooth)
    if (this.drops.length > 95) {
      const existingXp = this.drops.find((d) => d.kind === 'xp');
      if (existingXp) {
        existingXp.value += e.xpValue;
      } else {
        this.drops.push({
          id: this.nextId++,
          x: e.x,
          y: e.y,
          kind: 'xp',
          value: e.xpValue,
          color: e.isElite ? '#facc15' : '#38bdf8',
          life: 45,
          bobPhase: Math.random() * 6,
        });
      }
    } else {
      this.drops.push({
        id: this.nextId++,
        x: e.x,
        y: e.y,
        kind: 'xp',
        value: e.xpValue,
        color: e.isElite ? '#facc15' : '#38bdf8',
        life: 45,
        bobPhase: Math.random() * 6,
      });
    }

    // Gold coin
    if (Math.random() < (e.isElite ? 1 : 0.34)) {
      this.drops.push({
        id: this.nextId++,
        x: e.x + 12,
        y: e.y + 8,
        kind: 'gold',
        value: Math.round((4 + this.floor.monsterLevel * 1.5) * this.floor.goldMult * (e.isElite ? 5 : 1)),
        color: '#fbbf24',
        life: 45,
        bobPhase: Math.random() * 6,
      });
    }

    // Health potion chance
    if (Math.random() < (e.isElite ? 0.35 : 0.025)) {
      this.drops.push({
        id: this.nextId++,
        x: e.x - 10,
        y: e.y + 6,
        kind: 'potion',
        value: 25,
        color: '#ef4444',
        life: 35,
        bobPhase: Math.random() * 6,
      });
    }

    // Equipment & Rune drop (Diablo light beams!)
    const itemChance = e.isBoss ? 1.0 : e.isElite ? 0.65 : 0.022 * (1 + eff.magicFind / 250);
    if (Math.random() < itemChance) {
      const lv = Math.round(this.floor.dropLvMin + Math.random() * (this.floor.dropLvMax - this.floor.dropLvMin));
      const forcedRarity = e.isBoss ? (Math.random() < 0.65 ? 'legendary' : 'rare') : e.isElite && Math.random() < 0.25 ? 'rare' : undefined;
      const eq = generateEquipment(lv, forcedRarity, undefined, this.save.selectedHero, eff.magicFind);
      this.drops.push({
        id: this.nextId++,
        x: e.x + (Math.random() - 0.5) * 26,
        y: e.y + (Math.random() - 0.5) * 26,
        kind: 'item',
        value: 1,
        rarity: eq.rarity,
        item: eq,
        color: eq.rarity === 'legendary' ? '#ff8c24' : eq.rarity === 'rare' ? '#facc15' : eq.rarity === 'magic' ? '#5b9eff' : '#cbd5e1',
        life: 90,
        bobPhase: Math.random() * 6,
      });
      if (eq.rarity === 'legendary') {
        towerAudio.playLegendaryDrop();
        this.showBanner(this.lang === 'ko' ? `★ 전설 장비 드롭: ${eq.nameKo}` : `★ Legendary Drop: ${eq.nameEn}`, 3.0);
      }
    }

    if ((e.isBoss || (e.isElite && Math.random() < 0.28)) && this.floor.floor >= 3) {
      const runePool: RuneId[] = ['ruby', 'sapphire', 'topaz', 'emerald', 'amethyst', 'diamond', 'chaos'];
      const picked = runePool[Math.floor(Math.random() * (this.floor.floor >= 12 ? 7 : 6))];
      this.drops.push({
        id: this.nextId++,
        x: e.x - 16,
        y: e.y - 10,
        kind: 'rune',
        value: 1,
        rune: picked,
        color: '#c084fc',
        life: 90,
        bobPhase: 0,
      });
    }

    if (e.isBoss) {
      this.bossKilled = true;
      this.soulsEarned += Math.round(12 + this.floor.floor * 3);
      this.gemDustEarned += Math.round(8 + this.floor.floor * 2);
      towerAudio.playSfx('BossDieExplosion', 0);
      this.triggerShake(0.45, 14);
      setTimeout(() => {
        if (!this.finished) this.finishRun(true);
      }, 950);
    }
  }

  private firePrimaryAttack(eff: ComputedHeroStats) {
    this.heroAttackAnimTimer = 0.30;
    const heroDef = getHeroDef(this.save.selectedHero);
    const target = this.findNearestEnemy(heroDef.primaryAttack.range + 40);
    const angle = target ? Math.atan2(target.y - this.py, target.x - this.px) : this.facingAngle;
    const extraProj = eff.legendaryEffects.has('extra_projectile') ? 1 : 0;

    if (!heroDef.primaryAttack.projectile) {
      // Melee sweep (Warrior / Brawler)
      const range = heroDef.primaryAttack.range;
      const halfArc = ((heroDef.primaryAttack.arcDeg * Math.PI) / 180) / 2;
      this.vfx.push({
        kind: 'slash',
        x: this.px,
        y: this.py,
        angle,
        radius: range,
        color: heroDef.accentColor,
        life: 0.22,
        maxLife: 0.22,
      });
      towerAudio.playSfx(this.save.selectedHero === 'warrior' ? 'WarriorSFX_AxeThrow' : 'BrawlerSFX_Fist', 140);
      const nearby = this.queryEnemies(this.px, this.py, range + 34);
      for (let i = 0; i < nearby.length; i++) {
        const e = nearby[i];
        if (e.hp <= 0) continue;
        const dx = e.x - this.px;
        const dy = e.y - this.py;
        const d2 = dx * dx + dy * dy;
        const maxR = range + e.radius;
        if (d2 <= maxR * maxR) {
          let diff = Math.atan2(dy, dx) - angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) <= halfArc || d2 < 1764) {
            this.damageEnemy(e, 28, heroDef.primaryAttack.element, eff, undefined, 14);
          }
        }
      }
    } else {
      // Ranged bolts (Wizard / Hunter)
      const count = (this.save.selectedHero === 'hunter' ? 2 : 1) + extraProj;
      towerAudio.playSfx(this.save.selectedHero === 'wizard' ? 'WizardSFX_ArcaneBall' : 'HunterSFX_BombExplosion', 160);
      for (let i = 0; i < count; i++) {
        const spread = (i - (count - 1) / 2) * 0.16;
        const a = angle + spread;
        this.projectiles.push({
          x: this.px + Math.cos(a) * 16,
          y: this.py + Math.sin(a) * 16,
          vx: Math.cos(a) * 520,
          vy: Math.sin(a) * 520,
          radius: 7,
          damage: 25,
          element: heroDef.primaryAttack.element,
          color: heroDef.accentColor,
          life: 0.85,
          maxLife: 0.85,
          pierce: 1,
          hitIds: new Set(),
          kind: 'bolt',
        });
      }
    }
  }

  private castActiveSkill(sk: ActiveSkillInstance, eff: ComputedHeroStats) {
    this.heroAttackAnimTimer = Math.max(this.heroAttackAnimTimer, 0.24);
    const lvScale = 1 + (sk.level - 1) * 0.24;
    const dmg = sk.def.baseDamage * lvScale;
    const extraProj = eff.legendaryEffects.has('extra_projectile') ? 1 : 0;
    const target = this.findNearestEnemy(460);
    const aimAngle = target ? Math.atan2(target.y - this.py, target.x - this.px) : this.facingAngle;
    const b = sk.def.behavior;

    if (b === 'dagger' || b === 'ice_arrow' || b === 'rage_light') {
      const count = 2 + Math.floor(sk.level / 3) + extraProj;
      for (let i = 0; i < count; i++) {
        const a = aimAngle + (i - (count - 1) / 2) * 0.14;
        this.projectiles.push({
          x: this.px,
          y: this.py,
          vx: Math.cos(a) * 560,
          vy: Math.sin(a) * 560,
          radius: 8,
          damage: dmg,
          element: sk.def.element,
          color: sk.def.color,
          life: 0.9,
          maxLife: 0.9,
          pierce: b === 'ice_arrow' ? 3 : 1,
          hitIds: new Set(),
          kind: b === 'ice_arrow' ? 'ice_arrow' : b === 'rage_light' ? 'rage_light' : 'dagger',
          skillId: sk.def.id,
          homing: b === 'rage_light',
          slow: b === 'ice_arrow',
        });
      }
    } else if (b === 'hammer_orbit') {
      // Orbital hammers hit continuously in updateOrbitalHammers(); active cast triggers a shockwave pulse!
      const r = sk.def.baseRadius + sk.level * 6;
      this.vfx.push({ kind: 'ring', x: this.px, y: this.py, radius: r, color: '#cbd5e1', vfxStyle: 'blood', life: 0.25, maxLife: 0.25 });
    } else if (b === 'spin_cutter') {
      const count = 3 + Math.floor(sk.level / 3) + extraProj;
      for (let i = 0; i < count; i++) {
        const a = aimAngle + (i * Math.PI * 2) / count;
        this.projectiles.push({
          x: this.px,
          y: this.py,
          vx: Math.cos(a) * 390,
          vy: Math.sin(a) * 390,
          radius: 14,
          damage: dmg,
          element: 'physical',
          color: '#f8fafc',
          life: 1.5,
          maxLife: 1.5,
          pierce: 99,
          hitIds: new Set(),
          kind: 'saw',
          skillId: sk.def.id,
        });
      }
    } else if (b === 'rage_rock' || b === 'meteor' || b === 'icicle_rain' || b === 'holy_light' || b === 'lightning_spark') {
      const strikes = b === 'icicle_rain' || b === 'lightning_spark' ? 2 + Math.floor(sk.level / 3) : 1 + Math.floor(sk.level / 5);
      for (let i = 0; i < strikes; i++) {
        const pick = this.enemies.length > 0 ? this.enemies[Math.floor(Math.random() * Math.min(18, this.enemies.length))] : null;
        const tx = pick ? pick.x + (Math.random() - 0.5) * 45 : this.px + (Math.random() - 0.5) * 220;
        const ty = pick ? pick.y + (Math.random() - 0.5) * 45 : this.py + (Math.random() - 0.5) * 220;
        const rad = sk.def.baseRadius + sk.level * 4;
        const style: VisualEffect['vfxStyle'] =
          b === 'rage_rock'
            ? 'rock'
            : b === 'meteor'
              ? 'fire'
              : b === 'icicle_rain'
                ? 'icicle'
                : b === 'lightning_spark'
                  ? 'lightning'
                  : 'light';
        this.vfx.push({ kind: 'pillar', x: tx, y: ty, radius: rad, color: sk.def.color, vfxStyle: style, life: 0.44, maxLife: 0.44 });
        if (b === 'meteor' || b === 'rage_rock') this.triggerShake(0.14, 5);
        if (b === 'meteor') towerAudio.playSfx('FireExplosion', 180);
        const aoeHit = this.queryEnemies(tx, ty, rad + 36);
        for (const e of aoeHit) {
          if (e.hp > 0 && (e.x - tx) ** 2 + (e.y - ty) ** 2 <= (rad + e.radius) ** 2) {
            this.damageEnemy(e, dmg, sk.def.element, eff, sk.def.id, b === 'rage_rock' ? 22 : 0);
            if (b === 'lightning_spark') e.stunTimer = Math.max(e.stunTimer, 0.45);
            if (b === 'icicle_rain') e.slowTimer = Math.max(e.slowTimer, 2.0);
          }
        }
        if (b === 'meteor') {
          this.zones.push({
            x: tx,
            y: ty,
            radius: rad * 0.85,
            life: 3.0,
            maxLife: 3.0,
            tickTimer: 0.4,
            tickInterval: 0.5,
            damage: dmg * 0.28,
            element: 'fire',
            color: '#ff5722',
            kind: 'meteor_fire',
            skillId: sk.def.id,
          });
        }
      }
    } else if (b === 'dragon_breath') {
      const range = sk.def.baseRadius + sk.level * 8;
      this.vfx.push({ kind: 'cone', x: this.px, y: this.py, angle: aimAngle, radius: range, color: '#ff5722', life: 0.35, maxLife: 0.35 });
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const dist = Math.hypot(e.x - this.px, e.y - this.py);
        if (dist <= range + e.radius) {
          let diff = Math.atan2(e.y - this.py, e.x - this.px) - aimAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) <= 0.72) {
            this.damageEnemy(e, dmg, 'fire', eff, sk.def.id);
            e.burnTimer = 2.5;
            e.burnDmg = dmg * 0.18;
          }
        }
      }
    } else if (b === 'fireball' || b === 'ice_ball' || b === 'lightning_ball') {
      const count = 1 + extraProj + (sk.level >= 5 ? 1 : 0);
      for (let i = 0; i < count; i++) {
        const a = aimAngle + (i - (count - 1) / 2) * 0.28;
        this.projectiles.push({
          x: this.px,
          y: this.py,
          vx: Math.cos(a) * (b === 'lightning_ball' ? 165 : 370),
          vy: Math.sin(a) * (b === 'lightning_ball' ? 165 : 370),
          radius: b === 'lightning_ball' ? 16 : 11,
          damage: dmg,
          element: sk.def.element,
          color: sk.def.color,
          life: b === 'lightning_ball' ? 2.4 : 1.1,
          maxLife: b === 'lightning_ball' ? 2.4 : 1.1,
          pierce: b === 'lightning_ball' ? 99 : 1,
          hitIds: new Set(),
          kind: b === 'fireball' ? 'fireball' : b === 'ice_ball' ? 'ice_ball' : 'lightning_ball',
          skillId: sk.def.id,
          aoeRadius: sk.def.baseRadius + sk.level * 5,
          tickTimer: 0.35,
        });
      }
    } else if (b === 'phoenix') {
      const a = aimAngle;
      this.projectiles.push({
        x: this.px - Math.cos(a) * 60,
        y: this.py - Math.sin(a) * 60,
        vx: Math.cos(a) * 460,
        vy: Math.sin(a) * 460,
        radius: 36,
        damage: dmg,
        element: 'fire',
        color: '#ff6d00',
        life: 1.5,
        maxLife: 1.5,
        pierce: 99,
        hitIds: new Set(),
        kind: 'phoenix',
        skillId: sk.def.id,
        tickTimer: 0.12,
      });
    } else if (b === 'blizzard' || b === 'dead_swamp' || b === 'dark_tornado' || b === 'lightning_totem' || b === 'sanctuary') {
      const tx = b === 'sanctuary' ? this.px : target ? target.x : this.px + Math.cos(aimAngle) * 140;
      const ty = b === 'sanctuary' ? this.py : target ? target.y : this.py + Math.sin(aimAngle) * 140;
      this.zones.push({
        x: tx,
        y: ty,
        radius: sk.def.baseRadius + sk.level * 6,
        life: b === 'sanctuary' ? 2.6 : 4.2,
        maxLife: b === 'sanctuary' ? 2.6 : 4.2,
        tickTimer: 0.1,
        tickInterval: 0.45,
        damage: dmg,
        element: sk.def.element,
        color: sk.def.color,
        kind: b === 'blizzard' ? 'blizzard' : b === 'dead_swamp' ? 'dead_swamp' : b === 'dark_tornado' ? 'dark_tornado' : b === 'lightning_totem' ? 'lightning_totem' : 'sanctuary',
        skillId: sk.def.id,
      });
    } else if (b === 'chain_lightning') {
      const jumps = 3 + Math.floor(sk.level / 2) + (eff.legendaryEffects.has('chain_split') ? 2 : 0);
      const hitSet = new Set<number>();
      let cx = this.px;
      let cy = this.py;
      const pts: { x: number; y: number }[] = [{ x: cx, y: cy }];
      for (let j = 0; j < jumps; j++) {
        let nearest: EnemyEntity | null = null;
        let bestD = 260 * 260;
        for (const e of this.enemies) {
          if (e.hp <= 0 || hitSet.has(e.id)) continue;
          const d2 = (e.x - cx) ** 2 + (e.y - cy) ** 2;
          if (d2 < bestD) {
            bestD = d2;
            nearest = e;
          }
        }
        if (!nearest) break;
        hitSet.add(nearest.id);
        pts.push({ x: nearest.x, y: nearest.y });
        this.damageEnemy(nearest, dmg, 'lightning', eff, sk.def.id);
        cx = nearest.x;
        cy = nearest.y;
      }
      if (pts.length > 1) {
        this.vfx.push({ kind: 'lightning', x: this.px, y: this.py, points: pts, color: '#fef08a', life: 0.24, maxLife: 0.24 });
      }
    } else if (b === 'beam_cross') {
      const len = sk.def.baseRadius + sk.level * 12;
      const angles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
      for (const a of angles) {
        const tx = this.px + Math.cos(a) * len;
        const ty = this.py + Math.sin(a) * len;
        this.vfx.push({ kind: 'beam', x: this.px, y: this.py, tx, ty, color: '#fef9c3', life: 0.3, maxLife: 0.3 });
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          if (this.pointToSegmentDist(e.x, e.y, this.px, this.py, tx, ty) <= 24 + e.radius) {
            this.damageEnemy(e, dmg, 'light', eff, sk.def.id);
          }
        }
      }
    } else if (b === 'death_curse') {
      const rad = sk.def.baseRadius + sk.level * 6;
      const tx = target ? target.x : this.px;
      const ty = target ? target.y : this.py;
      this.vfx.push({ kind: 'ring', x: tx, y: ty, radius: rad, color: '#c084fc', vfxStyle: 'dark', life: 0.38, maxLife: 0.38 });
      for (const e of this.queryEnemies(tx, ty, rad + 36)) {
        if (e.hp > 0 && (e.x - tx) ** 2 + (e.y - ty) ** 2 <= (rad + e.radius) ** 2) {
          e.cursed = true;
          this.damageEnemy(e, dmg * 0.7, 'dark', eff, sk.def.id);
        }
      }
    } else if (b === 'summon_reaper') {
      const rx = target ? target.x : this.px + Math.cos(aimAngle) * 90;
      const ry = target ? target.y : this.py + Math.sin(aimAngle) * 90;
      const rad = sk.def.baseRadius + sk.level * 6;
      // Summon an autonomous roaming spectral Reaper (max 2 active)
      if (this.reapers.length >= 2) this.reapers.shift();
      this.reapers.push({
        x: rx,
        y: ry,
        life: 4.6,
        maxLife: 4.6,
        attackTimer: 0.08,
        damage: dmg * 0.65,
        radius: rad,
        facing: aimAngle,
      });
    }
  }

  private pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  private spawnEnemy(isElite: boolean) {
    const ang = Math.random() * Math.PI * 2;
    const dist = 420 + Math.random() * 140;
    const kinds: EnemyEntity['kind'][] = ['skeleton', 'imp', 'crawler', 'wraith', 'golem'];
    const kind = kinds[Math.floor(Math.random() * Math.min(kinds.length, 2 + Math.floor(this.floor.act * 0.7)))];
    const baseHp = 42 * this.floor.hpScale * (1 + this.elapsedSec / 90);
    const hp = Math.round(baseHp * (isElite ? 6.5 : kind === 'golem' ? 1.8 : kind === 'crawler' ? 0.7 : 1.0));
    const speed = (isElite ? 92 : kind === 'crawler' ? 128 : kind === 'golem' ? 68 : 96) * (1 + Math.min(0.3, this.floor.floor * 0.012));

    const palette: Record<EnemyEntity['kind'], [string, string]> = {
      skeleton: ['#d6d3d1', '#94a3b8'],
      imp: ['#ef4444', '#fb923c'],
      crawler: ['#4ade80', '#166534'],
      wraith: ['#a855f7', '#38bdf8'],
      golem: ['#78716c', '#f59e0b'],
      boss: ['#f43f5e', '#fde047'],
    };
    const [color, accent] = palette[kind];

    const actSpritePools: Record<number, string[]> = {
      1: ['mon_102', 'mon_302', 'mon_304', 'mon_306'],
      2: ['mon_401', 'mon_406', 'mon_702', 'mon_802'],
      3: ['mon_104', 'mon_202', 'mon_308', 'mon_602'],
      4: ['mon_310', 'mon_314', 'mon_402', 'mon_502'],
      5: ['mon_317', 'mon_318', 'mon_404', 'mon_902'],
      6: ['mon_314', 'mon_502', 'mon_802', 'mon_902'],
    };
    const elitePool = ['mon_301_Elite', 'mon_501_Elite', 'mon_801_Elite'];
    const pool = actSpritePools[this.floor.act] || ['mon_302', 'mon_102', 'mon_401', 'mon_502'];
    const spriteKey = isElite
      ? elitePool[Math.floor(Math.random() * elitePool.length)]
      : pool[Math.floor(Math.random() * pool.length)];

    // Match monster archetype stats & AI role authentically to its sprite ID (MonsterTable)
    const isRanged = ['mon_401', 'mon_402', 'mon_404', 'mon_406'].includes(spriteKey);
    const isCrawler = ['mon_102', 'mon_104', 'mon_202'].includes(spriteKey);
    const isBrute = ['mon_306', 'mon_502', 'mon_802', 'mon_902'].includes(spriteKey);
    const roleHpMult = isElite ? 6.5 : isBrute ? 1.85 : isCrawler ? 0.72 : isRanged ? 0.85 : 1.0;
    const roleSpdMult = isElite ? 0.96 : isCrawler ? 1.32 : isBrute ? 0.74 : isRanged ? 0.88 : 1.0;
    const adjustedHp = Math.round(baseHp * roleHpMult);
    const adjustedSpeed = Math.round(speed * roleSpdMult);
    const unityH = MONSTER_UNITY_HEIGHT[spriteKey] ?? 1.55;
    const visualHeight = Math.round(unityH * 51 * (0.94 + Math.random() * 0.12));
    const hitboxRadius = Math.max(13, Math.min(38, Math.round(visualHeight * 0.24)));

    this.enemies.push({
      id: this.nextId++,
      x: this.px + Math.cos(ang) * dist,
      y: this.py + Math.sin(ang) * dist,
      vx: 0,
      vy: 0,
      radius: hitboxRadius,
      hp: adjustedHp,
      maxHp: adjustedHp,
      speed: adjustedSpeed,
      damage: Math.round(11 * this.floor.dmgScale * (isElite ? 1.65 : isBrute ? 1.25 : 1)),
      isElite,
      isBoss: false,
      kind: isRanged ? 'wraith' : isCrawler ? 'crawler' : isBrute ? 'golem' : kind,
      spriteKey,
      color: isElite ? '#f59e0b' : color,
      accentColor: isElite ? '#ef4444' : accent,
      hitFlash: 0,
      slowTimer: 0,
      burnTimer: 0,
      burnDmg: 0,
      stunTimer: 0,
      cursed: false,
      eliteCooldown: 3.5,
      bossPatternIdx: 0,
      bossPatternTimer: 3,
      attackAnimTimer: 0,
      visualHeight,
      xpValue: isElite ? 16 : 3,
    });
  }

  private spawnBoss() {
    const b = this.floor.boss!;
    const ang = Math.random() * Math.PI * 2;
    const dist = 340;
    const hp = Math.round(62 * this.floor.hpScale * b.hpMultiplier);
    const spriteKey = `boss_${b.id}`;
    const visualHeight = Math.round((MONSTER_UNITY_HEIGHT[spriteKey] ?? 3.6) * 51);
    const bossRadius = Math.max(34, Math.min(54, Math.round(visualHeight * 0.24)));

    this.enemies.push({
      id: this.nextId++,
      x: this.px + Math.cos(ang) * dist,
      y: this.py + Math.sin(ang) * dist,
      vx: 0,
      vy: 0,
      radius: bossRadius,
      hp,
      maxHp: hp,
      speed: b.speed,
      damage: Math.round(14 * this.floor.dmgScale * b.damageMultiplier),
      isElite: true,
      isBoss: true,
      kind: 'boss',
      spriteKey,
      color: b.color,
      accentColor: b.accentColor,
      hitFlash: 0,
      slowTimer: 0,
      burnTimer: 0,
      burnDmg: 0,
      stunTimer: 0,
      cursed: false,
      eliteCooldown: 2.5,
      bossPatternIdx: 0,
      bossPatternTimer: 2.6,
      attackAnimTimer: 0,
      visualHeight,
      xpValue: 120,
    });

    const bossSfxMap: Record<string, 'BossSFX_HellBlossomAppearance' | 'BossSFX_DoomThunderAppear' | 'BossSFX_SkullKingAttack'> = {
      Hellblossom: 'BossSFX_HellBlossomAppearance',
      DoomThunder: 'BossSFX_DoomThunderAppear',
    };
    towerAudio.playSfx(bossSfxMap[b.id] || 'BossSFX_SkullKingAttack', 0);
    this.triggerShake(0.4, 10);
    this.showBanner(
      this.lang === 'ko' ? `⚠ 보스 출현: ${b.nameKo}` : `⚠ BOSS APPEARED: ${b.nameEn}`,
      3.5,
    );
  }

  private updateEnemies(dt: number, eff: ComputedHeroStats) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) {
        this.enemies.splice(i, 1);
        continue;
      }

      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.slowTimer > 0) e.slowTimer -= dt;
      if (e.attackAnimTimer > 0) e.attackAnimTimer = Math.max(0, e.attackAnimTimer - dt);
      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        continue;
      }
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.hp -= e.burnDmg * dt;
        if (e.hp <= 0) {
          this.onEnemyKilled(e, eff);
          this.enemies.splice(i, 1);
          continue;
        }
      }

      const dx = this.px - e.x;
      const dy = this.py - e.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const spd = e.speed * (e.slowTimer > 0 ? 0.55 : 1);
      const isRangedCaster = !e.isBoss && ['mon_401', 'mon_402', 'mon_404', 'mon_406'].includes(e.spriteKey);
      if (!isRangedCaster || dist > 205) {
        e.x += (dx / dist) * spd * dt;
        e.y += (dy / dist) * spd * dt;
      } else {
        // Ranged casters strafe slightly at mid-range and fire orbs
        e.x += (-dy / dist) * spd * 0.35 * dt;
        e.y += (dx / dist) * spd * 0.35 * dt;
      }

      // Fast O(1) spatial-grid neighbor separation
      const neighbors = this.queryEnemies(e.x, e.y, e.radius * 2.2);
      for (let k = 0; k < neighbors.length; k++) {
        const other = neighbors[k];
        if (other.id <= e.id) continue;
        const sx = e.x - other.x;
        const sy = e.y - other.y;
        const sd2 = sx * sx + sy * sy;
        const minD = e.radius + other.radius;
        if (sd2 > 0.05 && sd2 < minD * minD) {
          const sd = Math.sqrt(sd2);
          const push = (minD - sd) * 0.35;
          const nx = (sx / sd) * push;
          const ny = (sy / sd) * push;
          e.x += nx;
          e.y += ny;
          if (!other.isBoss) {
            other.x -= nx;
            other.y -= ny;
          }
        }
      }

      // Elite & Ranged Caster special attacks (original Unity enemy projectile sprites & distinct sizes)
      const isRangedShooter = !e.isBoss && (e.isElite || ['mon_401', 'mon_402', 'mon_404', 'mon_406'].includes(e.spriteKey));
      if (isRangedShooter && dist < 340) {
        e.eliteCooldown -= dt;
        if (e.eliteCooldown <= 0) {
          e.eliteCooldown = e.isElite ? 3.8 : 4.5;
          e.attackAnimTimer = 0.34;
          const a = Math.atan2(dy, dx);
          const projKind: ProjectileEntity['kind'] =
            e.spriteKey === 'mon_801_Elite'
              ? e.id % 2 === 0
                ? 'enemy_skull'
                : 'enemy_light_ball'
              : e.spriteKey === 'mon_501_Elite'
                ? 'enemy_poison_spit'
                : e.spriteKey === 'mon_301_Elite' || e.spriteKey === 'mon_101_Elite'
                  ? 'enemy_spear'
                  : e.spriteKey === 'mon_402'
                    ? 'enemy_poison_needle'
                    : e.spriteKey === 'mon_406'
                      ? 'enemy_bone'
                      : e.spriteKey === 'mon_404'
                        ? this.floor.theme.hazardType === 'frost'
                          ? 'enemy_ice_bullet'
                          : 'enemy_fireball'
                        : 'enemy_curse';
          const projRadius =
            e.spriteKey === 'mon_801_Elite'
              ? 19
              : e.spriteKey === 'mon_501_Elite' || e.spriteKey === 'mon_301_Elite' || e.spriteKey === 'mon_101_Elite'
                ? 15
                : e.spriteKey === 'mon_401' || e.spriteKey === 'mon_404'
                  ? 12
                  : 8;
          const projSpeed =
            e.spriteKey === 'mon_402' || e.spriteKey === 'mon_406'
              ? 240
              : e.spriteKey === 'mon_801_Elite'
                ? 175
                : 205;
          const projElement: ElementType =
            projKind === 'enemy_fireball'
              ? 'fire'
              : projKind === 'enemy_ice_bullet'
                ? 'ice'
                : projKind === 'enemy_spear' || projKind === 'enemy_bone'
                  ? 'physical'
                  : 'dark';
          const projColor =
            projKind === 'enemy_poison_needle' || projKind === 'enemy_poison_spit' || projKind === 'enemy_curse'
              ? '#4ade80'
              : projKind === 'enemy_fireball'
                ? '#fb923c'
                : projKind === 'enemy_ice_bullet'
                  ? '#67e8f9'
                  : projKind === 'enemy_spear'
                    ? '#fde047'
                    : projKind === 'enemy_bone'
                      ? '#e7e5e4'
                      : '#a855f7';
          this.projectiles.push({
            x: e.x,
            y: e.y,
            vx: Math.cos(a) * projSpeed,
            vy: Math.sin(a) * projSpeed,
            radius: projRadius,
            damage: e.damage,
            element: projElement,
            color: projColor,
            life: 2.3,
            maxLife: 2.3,
            pierce: 1,
            hitIds: new Set(),
            kind: projKind,
          });
        }
      }

      // Boss Telegraphed Patterns
      if (e.isBoss && this.floor.boss) {
        e.bossPatternTimer -= dt;
        if (e.bossPatternTimer <= 0) {
          const pats = this.floor.boss.patterns;
          const pat = pats[e.bossPatternIdx % pats.length];
          e.bossPatternIdx += 1;
          e.bossPatternTimer = 3.1;
          e.attackAnimTimer = 0.42;
          this.executeBossPattern(e, pat);
        }
      }

      // Trigger melee attack swing animation & deal contact damage
      if (dist < e.radius + 32 && e.attackAnimTimer <= 0) {
        e.attackAnimTimer = 0.34;
      }
      if (dist < e.radius + 16 && this.invulnTimer <= 0) {
        this.damagePlayer(e.damage, eff);
      }
    }
  }

  private executeBossPattern(boss: EnemyEntity, pat: string) {
    const ang = Math.atan2(this.py - boss.y, this.px - boss.x);
    if (pat === 'slam' || pat === 'lava_floor' || pat === 'poison_gas' || pat === 'blizzard') {
      const zoneKind = pat === 'lava_floor' ? 'boss_lava' : pat === 'poison_gas' ? 'boss_gas' : 'boss_telegraph';
      this.zones.push({
        x: this.px,
        y: this.py,
        radius: pat === 'slam' ? 92 : 112,
        life: 1.25,
        maxLife: 1.25,
        tickTimer: 1.15,
        tickInterval: 2,
        damage: boss.damage * 1.35,
        element: pat === 'blizzard' ? 'ice' : 'fire',
        color: pat === 'blizzard' ? '#38bdf8' : pat === 'poison_gas' ? '#4ade80' : '#ef4444',
        kind: zoneKind,
        isEnemy: true,
      });
    } else if (pat === 'fire_breath') {
      this.vfx.push({ kind: 'cone', x: boss.x, y: boss.y, angle: ang, radius: 220, color: '#ff5722', life: 0.45, maxLife: 0.45 });
      for (let i = -2; i <= 2; i++) {
        const a = ang + i * 0.18;
        this.projectiles.push({
          x: boss.x,
          y: boss.y,
          vx: Math.cos(a) * 265,
          vy: Math.sin(a) * 265,
          radius: 16,
          damage: boss.damage * 0.9,
          element: 'fire',
          color: '#ff5722',
          life: 2.2,
          maxLife: 2.2,
          pierce: 1,
          hitIds: new Set(),
          kind: 'enemy_fireball',
        });
      }
    } else if (pat === 'ice_beam' || pat === 'lightning_spear') {
      const count = 4;
      for (let i = 0; i < count; i++) {
        const a = ang + (i - 1.5) * 0.16;
        const isBigIce = pat === 'ice_beam' && i % 2 === 1;
        this.projectiles.push({
          x: boss.x,
          y: boss.y,
          vx: Math.cos(a) * (pat === 'lightning_spear' ? 345 : isBigIce ? 275 : 340),
          vy: Math.sin(a) * (pat === 'lightning_spear' ? 345 : isBigIce ? 275 : 340),
          radius: pat === 'lightning_spear' ? 17 : isBigIce ? 20 : 13,
          damage: boss.damage * 1.05,
          element: pat === 'ice_beam' ? 'ice' : 'lightning',
          color: pat === 'ice_beam' ? '#38bdf8' : '#fde047',
          life: 2.2,
          maxLife: 2.2,
          pierce: 1,
          hitIds: new Set(),
          kind: pat === 'lightning_spear' ? 'enemy_orb' : isBigIce ? 'enemy_ice_boss' : 'enemy_ice_bullet',
        });
      }
    } else {
      // Radial / aimed barrage per Boss archetype (authentic Unity enemy projectiles)
      const count = pat === 'storm_barrier' ? 10 : 6;
      const spread = pat === 'storm_barrier' ? (Math.PI * 2) / count : 0.22;
      const isCrescent = pat === 'nightmare_slash';
      const bossKey = boss.spriteKey;
      for (let i = 0; i < count; i++) {
        const a = pat === 'storm_barrier' ? i * spread : ang + (i - (count - 1) / 2) * spread;
        let pKind: ProjectileEntity['kind'] = 'enemy_curse';
        if (bossKey === 'boss_Hellblossom') {
          pKind = 'enemy_fireball';
        } else if (bossKey === 'boss_FrostJudge') {
          pKind = i % 2 === 0 ? 'enemy_ice_boss' : 'enemy_ice_bullet';
        } else if (bossKey === 'boss_DoomThunder') {
          pKind = pat === 'storm_barrier' ? 'enemy_light_ball' : i % 2 === 0 ? 'enemy_spear' : 'enemy_orb';
        } else if (bossKey === 'boss_SwampPrincess') {
          pKind = i % 2 === 0 ? 'enemy_poison_spit' : 'enemy_poison_needle';
        } else if (bossKey === 'boss_SkullKing') {
          pKind = isCrescent ? (i % 2 === 0 ? 'enemy_skull' : 'enemy_curse') : i % 2 === 0 ? 'enemy_bone' : 'enemy_curse';
        } else if (bossKey === 'boss_LordNightmares') {
          pKind = i % 2 === 0 ? 'enemy_skull' : 'enemy_light_ball';
        }
        this.projectiles.push({
          x: boss.x,
          y: boss.y,
          vx: Math.cos(a) * (isCrescent ? 255 : 245),
          vy: Math.sin(a) * (isCrescent ? 255 : 245),
          radius: isCrescent ? 19 : i % 2 === 0 ? 16 : 11,
          damage: boss.damage,
          element: 'dark',
          color: boss.accentColor,
          life: 2.5,
          maxLife: 2.5,
          pierce: 1,
          hitIds: new Set(),
          kind: pKind,
        });
      }
    }
  }

  private damagePlayer(rawDmg: number, eff: ComputedHeroStats) {
    if (this.invulnTimer > 0 || this.finished) return;
    const armorMitigation = 100 / (100 + eff.armor * 2.5);
    const legMitigation = eff.legendaryEffects.has('damage_reduction') ? 0.78 : 1;
    const finalDmg = Math.max(1, Math.round(rawDmg * armorMitigation * legMitigation));
    this.hp -= finalDmg;
    this.invulnTimer = 0.42;
    this.triggerShake(0.18, 7);
    towerAudio.playSfx('MonsterHit', 140);

    // Frost Nova on hit legendary
    if (eff.legendaryEffects.has('frost_nova_on_hit') && this.frostNovaCooldown <= 0) {
      this.frostNovaCooldown = 3.5;
      this.vfx.push({ kind: 'ring', x: this.px, y: this.py, radius: 135, color: '#38bdf8', vfxStyle: 'ice', life: 0.35, maxLife: 0.35 });
      for (const e of this.enemies) {
        if (Math.hypot(e.x - this.px, e.y - this.py) < 135) {
          e.slowTimer = 3.0;
          this.damageEnemy(e, 35, 'ice', eff);
        }
      }
    }

    if (this.hp <= 0) {
      this.hp = 0;
      towerAudio.playSfx('RunOver', 0);
      this.finishRun(false);
    }
  }

  private updateProjectiles(dt: number, eff: ComputedHeroStats) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.kind === 'saw' && p.life < p.maxLife * 0.55) {
        const a = Math.atan2(this.py - p.y, this.px - p.x);
        p.vx = Math.cos(a) * 440;
        p.vy = Math.sin(a) * 440;
      } else if (p.homing) {
        const target = this.findNearestEnemy(300);
        if (target) {
          const a = Math.atan2(target.y - p.y, target.x - p.x);
          p.vx += Math.cos(a) * 1100 * dt;
          p.vy += Math.sin(a) * 1100 * dt;
          const sp = Math.hypot(p.vx, p.vy);
          if (sp > 480) {
            p.vx = (p.vx / sp) * 480;
            p.vy = (p.vy / sp) * 480;
          }
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Phoenix leaves burning FlameTrail zones along its flight path!
      if (p.kind === 'phoenix') {
        p.tickTimer = (p.tickTimer || 0) - dt;
        if (p.tickTimer <= 0) {
          p.tickTimer = 0.14;
          this.zones.push({
            x: p.x,
            y: p.y,
            radius: 48,
            life: 1.8,
            maxLife: 1.8,
            tickTimer: 0.15,
            tickInterval: 0.45,
            damage: p.damage * 0.25,
            element: 'fire',
            color: '#f97316',
            kind: 'meteor_fire',
            skillId: p.skillId,
          });
        }
      }

      if (p.kind.startsWith('enemy_')) {
        if (Math.hypot(p.x - this.px, p.y - this.py) < p.radius + 14) {
          this.damagePlayer(p.damage, eff);
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      if (p.kind === 'lightning_ball') {
        p.tickTimer = (p.tickTimer || 0) - dt;
        if (p.tickTimer <= 0) {
          p.tickTimer = 0.36;
          const rad = p.aoeRadius || 100;
          const near = this.queryEnemies(p.x, p.y, rad + 36);
          const arcPts: { x: number; y: number }[] = [{ x: p.x, y: p.y }];
          for (const e of near) {
            if (e.hp > 0 && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 <= rad * rad) {
              this.damageEnemy(e, p.damage * 0.55, 'lightning', eff, p.skillId);
              if (arcPts.length < 4) arcPts.push({ x: e.x, y: e.y });
            }
          }
          if (arcPts.length > 1) {
            this.vfx.push({ kind: 'lightning', x: p.x, y: p.y, points: arcPts, color: '#fde047', life: 0.16, maxLife: 0.16 });
          }
        }
        continue;
      }

      // Fast Spatial-Grid hit check against enemies
      const candidates = this.queryEnemies(p.x, p.y, p.radius + 48);
      for (let c = 0; c < candidates.length; c++) {
        const e = candidates[c];
        if (e.hp <= 0 || p.hitIds.has(e.id)) continue;
        const hitR = p.radius + e.radius;
        if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 <= hitR * hitR) {
          p.hitIds.add(e.id);
          if (p.kind === 'fireball' || p.kind === 'ice_ball') {
            const rad = p.aoeRadius || 76;
            this.vfx.push({
              kind: 'ring',
              x: p.x,
              y: p.y,
              radius: rad,
              color: p.color,
              vfxStyle: p.kind === 'ice_ball' ? 'ice' : 'fire',
              life: 0.28,
              maxLife: 0.28,
            });
            const blastTargets = this.queryEnemies(p.x, p.y, rad + 36);
            for (const other of blastTargets) {
              if (other.hp > 0 && (other.x - p.x) ** 2 + (other.y - p.y) ** 2 <= (rad + other.radius) ** 2) {
                this.damageEnemy(other, p.damage, p.element, eff, p.skillId);
                if (p.kind === 'ice_ball') other.slowTimer = Math.max(other.slowTimer, 2.2);
              }
            }
            // Ice Ball shatters into 6 radial piercing icy shards!
            if (p.kind === 'ice_ball') {
              for (let s = 0; s < 6; s++) {
                const sa = (s * Math.PI * 2) / 6 + 0.25;
                this.projectiles.push({
                  x: p.x,
                  y: p.y,
                  vx: Math.cos(sa) * 380,
                  vy: Math.sin(sa) * 380,
                  radius: 6,
                  damage: p.damage * 0.45,
                  element: 'ice',
                  color: '#7dd3fc',
                  life: 0.48,
                  maxLife: 0.48,
                  pierce: 2,
                  hitIds: new Set([e.id]),
                  kind: 'ice_arrow',
                  skillId: p.skillId,
                  slow: true,
                });
              }
            }
            p.pierce = 0;
            break;
          } else {
            this.damageEnemy(e, p.damage, p.element, eff, p.skillId);
            if (p.slow) e.slowTimer = Math.max(e.slowTimer, 2.0);
            p.pierce -= 1;
            if (p.pierce <= 0) break;
          }
        }
      }

      if (p.pierce <= 0) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateZones(dt: number, eff: ComputedHeroStats) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.life -= dt;
      if (z.kind === 'sanctuary') {
        z.x = this.px;
        z.y = this.py;
      } else if (z.kind === 'dark_tornado' && !z.isEnemy) {
        // Dark Tornado drifts toward nearby monsters
        const near = this.queryEnemies(z.x, z.y, 260);
        if (near.length > 0) {
          const t = near[0];
          const ang = Math.atan2(t.y - z.y, t.x - z.x);
          z.x += Math.cos(ang) * 68 * dt;
          z.y += Math.sin(ang) * 68 * dt;
        }
      }

      if (z.isEnemy) {
        if (z.life <= 0 && !z.exploded) {
          z.exploded = true;
          const vfxSt: VisualEffect['vfxStyle'] = z.color === '#38bdf8' ? 'ice' : z.kind === 'boss_gas' ? 'dark' : 'fire';
          this.vfx.push({ kind: 'ring', x: z.x, y: z.y, radius: z.radius, color: z.color, vfxStyle: vfxSt, life: 0.35, maxLife: 0.35 });
          if ((this.px - z.x) ** 2 + (this.py - z.y) ** 2 <= z.radius ** 2) {
            this.damagePlayer(z.damage, eff);
          }
          // Boss Lava / Poison Gas persists briefly as an active hazard pool
          if (z.kind === 'boss_lava' || z.kind === 'boss_gas') {
            z.life = 2.4;
            z.maxLife = 2.4;
            z.tickTimer = 0.5;
            z.tickInterval = 0.55;
            z.damage = z.damage * 0.3;
          } else {
            this.zones.splice(i, 1);
          }
        } else if (z.exploded) {
          z.tickTimer -= dt;
          if (z.tickTimer <= 0) {
            z.tickTimer = z.tickInterval;
            if ((this.px - z.x) ** 2 + (this.py - z.y) ** 2 <= z.radius ** 2) {
              this.damagePlayer(z.damage, eff);
            }
          }
          if (z.life <= 0) this.zones.splice(i, 1);
        }
        continue;
      }

      z.tickTimer -= dt;
      if (z.tickTimer <= 0) {
        z.tickTimer = z.tickInterval;
        if (z.kind === 'lightning_totem') {
          this.vfx.push({ kind: 'ring', x: z.x, y: z.y, radius: z.radius, color: '#fde047', vfxStyle: 'lightning', life: 0.3, maxLife: 0.3 });
        }
        const inZone = this.queryEnemies(z.x, z.y, z.radius + 36);
        for (const e of inZone) {
          if (e.hp > 0 && (e.x - z.x) ** 2 + (e.y - z.y) ** 2 <= (z.radius + e.radius) ** 2) {
            this.damageEnemy(e, z.damage * 0.45, z.element, eff, z.skillId, z.kind === 'sanctuary' ? 12 : 0);
            if (z.kind === 'blizzard' || z.kind === 'dead_swamp') e.slowTimer = Math.max(e.slowTimer, 1.2);
            if (z.kind === 'dark_tornado') {
              const ang = Math.atan2(z.y - e.y, z.x - e.x);
              e.x += Math.cos(ang) * 14;
              e.y += Math.sin(ang) * 14;
              this.hp = Math.min(this.maxHp, this.hp + 0.6);
            }
          }
        }
      }
      if (z.life <= 0) this.zones.splice(i, 1);
    }
  }

  private updateDrops(dt: number, eff: ComputedHeroStats) {
    const magnet = eff.pickupRange;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.life -= dt;
      d.bobPhase += dt * 4;
      if (d.life <= 0) {
        this.drops.splice(i, 1);
        continue;
      }
      const dx = this.px - d.x;
      const dy = this.py - d.y;
      const dist = Math.hypot(dx, dy);
      const pullDist = d.kind === 'item' || d.kind === 'rune' ? magnet * 0.85 : magnet;
      if (dist < pullDist) {
        const pullSpeed = 420;
        d.x += (dx / Math.max(1, dist)) * pullSpeed * dt;
        d.y += (dy / Math.max(1, dist)) * pullSpeed * dt;
      }
      if (dist < 22) {
        if (d.kind === 'xp') {
          this.xp += Math.round(d.value * (1 + eff.expGain / 100));
          towerAudio.playSfx('ExpPickup', 70);
          if (this.xp >= this.xpToNext) {
            this.xp -= this.xpToNext;
            this.level += 1;
            this.xpToNext = Math.round(12 + this.level * 7 + this.level * this.level * 0.9);
            towerAudio.playSfx('SkillUp', 0);
            this.paused = true;
            this.callbacks.onLevelUpChoices(this.rollSkillChoices(), this.rerollsLeft, this.banishesLeft, this.blessesLeft);
          }
        } else if (d.kind === 'gold') {
          this.goldEarned += Math.round(d.value * (1 + eff.goldGain / 100));
          towerAudio.playSfx('GoldPickup', 80);
        } else if (d.kind === 'potion') {
          this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.25);
        } else if (d.kind === 'item' && d.item) {
          this.itemsDropped.push(d.item);
          towerAudio.playSfx('UI_ItemChange', 60);
        } else if (d.kind === 'rune' && d.rune) {
          this.runesDropped.push(d.rune);
          towerAudio.playSfx('RuneDrop', 60);
        }
        this.drops.splice(i, 1);
      }
    }
  }

  private updateVfx(dt: number) {
    for (let i = this.vfx.length - 1; i >= 0; i--) {
      const v = this.vfx[i];
      v.life -= dt;
      if (v.kind === 'text') v.y -= 28 * dt;
      if (v.kind === 'particle' && v.tx !== undefined && v.ty !== undefined) {
        v.x += v.tx * dt;
        v.y += v.ty * dt;
      }
      if (v.life <= 0) this.vfx.splice(i, 1);
    }
  }

  private rollSkillChoices(): LevelUpChoice[] {
    const pool: LevelUpChoice[] = [];
    const activeSlotsFull = this.activeSkills.length >= 6;

    for (const sk of ACTIVE_SKILLS) {
      if (this.bannedSkillIds.has(sk.id)) continue;
      const cur = this.activeSkills.find((s) => s.def.id === sk.id);
      if (cur) {
        if (cur.level < sk.maxLevel) {
          pool.push({ kind: 'active', id: sk.id, currentLevel: cur.level, nextLevel: cur.level + 1, isNew: false });
        }
      } else if (!activeSlotsFull) {
        pool.push({ kind: 'active', id: sk.id, currentLevel: 0, nextLevel: 1, isNew: true });
      }
    }

    for (const pk of PASSIVE_SKILLS) {
      if (this.bannedSkillIds.has(pk.id)) continue;
      const cur = this.passiveSkills.find((p) => p.def.id === pk.id);
      const curLv = cur ? cur.level : 0;
      if (curLv < pk.maxLevel) {
        pool.push({ kind: 'passive', id: pk.id, currentLevel: curLv, nextLevel: curLv + 1, isNew: curLv === 0 });
      }
    }

    const shuffled = pool.sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 3);
  }

  private triggerShake(duration: number, intensity: number) {
    if (!this.save.settings.screenShake) return;
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private emitHud() {
    const bossEntity = this.enemies.find((e) => e.isBoss);
    const bossDef = this.floor.boss;
    this.callbacks.onHudUpdate({
      hp: Math.round(this.hp),
      maxHp: Math.round(this.maxHp),
      mp: Math.round(this.mp),
      maxMp: Math.round(this.maxMp),
      xp: this.xp,
      xpToNext: this.xpToNext,
      level: this.level,
      elapsedSec: Math.min(this.elapsedSec, this.floor.durationSec),
      floorDurationSec: this.floor.durationSec,
      kills: this.kills,
      eliteKills: this.eliteKills,
      goldEarned: this.goldEarned,
      soulsEarned: this.soulsEarned,
      itemsDropped: this.itemsDropped,
      runesDropped: this.runesDropped,
      activeSkills: this.activeSkills.map((s) => ({
        id: s.def.id,
        nameKo: s.def.nameKo,
        nameEn: s.def.nameEn,
        iconKey: s.def.iconKey,
        element: s.def.element,
        level: s.level,
        cooldownRatio: Math.max(0, Math.min(1, s.cooldownRemaining / s.def.baseCooldown)),
        totalDamage: s.totalDamage,
      })),
      passives: this.passiveSkills.map((p) => ({
        id: p.def.id,
        nameKo: p.def.nameKo,
        nameEn: p.def.nameEn,
        level: p.level,
        iconKey: p.def.iconKey,
      })),
      dashCooldownRatio: Math.max(0, Math.min(1, this.dashCooldown / 2.4)),
      boss: bossEntity && bossDef
        ? {
            active: true,
            nameKo: bossDef.nameKo,
            nameEn: bossDef.nameEn,
            titleKo: bossDef.titleKo,
            titleEn: bossDef.titleEn,
            hp: Math.max(0, Math.round(bossEntity.hp)),
            maxHp: bossEntity.maxHp,
          }
        : null,
      bannerText: this.bannerText,
      rerollsLeft: this.rerollsLeft,
      banishesLeft: this.banishesLeft,
      blessesLeft: this.blessesLeft,
    });
  }

  private finishRun(victory: boolean) {
    if (this.finished) return;
    this.finished = true;
    const clearSouls = victory ? Math.round(8 + this.floor.floor * 2.5) : Math.round(2 + Math.floor(this.kills / 40));
    const clearGold = victory ? Math.round(45 * this.floor.goldMult) : 0;
    const heroDef = getHeroDef(this.save.selectedHero);

    const skillDps = [
      {
        skillId: 'primary',
        nameKo: heroDef.primaryAttack.nameKo,
        nameEn: heroDef.primaryAttack.nameEn,
        totalDamage: this.primaryDamageTotal,
        element: heroDef.primaryAttack.element,
        level: 1,
      },
      ...this.activeSkills.map((s) => ({
        skillId: s.def.id,
        nameKo: s.def.nameKo,
        nameEn: s.def.nameEn,
        totalDamage: s.totalDamage,
        element: s.def.element,
        level: s.level,
      })),
    ].sort((a, b) => b.totalDamage - a.totalDamage);

    this.callbacks.onRunFinished({
      victory,
      floor: this.floor.floor,
      isChaos: Boolean(this.floor.isChaos),
      chaosLevel: this.save.chaosLevel,
      durationSec: Math.round(this.elapsedSec),
      kills: this.kills,
      eliteKills: this.eliteKills,
      bossKilled: this.bossKilled,
      levelReached: this.level,
      goldEarned: this.goldEarned + clearGold,
      soulsEarned: this.soulsEarned + clearSouls,
      gemDustEarned: this.gemDustEarned + (victory ? 6 : 1),
      itemsDropped: this.itemsDropped,
      runesDropped: this.runesDropped,
      skillDps,
    });
  }

  private render() {
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (w === 0 || h === 0) return;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Background
    ctx.fillStyle = this.floor.theme.floorBg;
    ctx.fillRect(0, 0, w, h);

    // Camera transform + shake
    const sx = this.shakeTime > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;
    const sy = this.shakeTime > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;
    const camX = this.px - w / 2 + sx;
    const camY = this.py - h / 2 + sy;
    const minVX = camX - 110;
    const maxVX = camX + w + 110;
    const minVY = camY - 110;
    const maxVY = camY + h + 110;

    ctx.save();
    ctx.translate(-camX, -camY);

    // Authentic Extracted Stone Tile Background Pattern
    const tileKey = this.floor.isChaos
      ? 'tile_chaos'
      : `tile_${this.floor.theme.hazardType}`;
    const tileImg = this.sprites.get(tileKey);
    if (tileImg && tileImg.complete && tileImg.naturalWidth > 0) {
      let pat = this.tilePatterns.get(tileKey);
      if (pat === undefined) {
        pat = ctx.createPattern(tileImg, 'repeat');
        this.tilePatterns.set(tileKey, pat);
      }
      if (pat) {
        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.fillStyle = pat;
        ctx.fillRect(camX, camY, w, h);
        ctx.restore();
      }
    } else {
      const tileSize = 96;
      const startX = Math.floor(camX / tileSize) * tileSize;
      const startY = Math.floor(camY / tileSize) * tileSize;
      ctx.strokeStyle = this.floor.theme.tileLine;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let x = startX; x < camX + w + tileSize; x += tileSize) {
        ctx.moveTo(x, camY);
        ctx.lineTo(x, camY + h);
      }
      for (let y = startY; y < camY + h + tileSize; y += tileSize) {
        ctx.moveTo(camX, y);
        ctx.lineTo(camX + w, y);
      }
      ctx.stroke();
    }

    // Cracked stone decals
    const tileSize = 192;
    const startX = Math.floor(camX / tileSize) * tileSize;
    const startY = Math.floor(camY / tileSize) * tileSize;
    const crackImg = this.sprites.get('cracked_stone');
    if (crackImg) {
      ctx.save();
      ctx.globalAlpha = 0.32;
      for (let x = startX; x < camX + w + tileSize; x += tileSize) {
        for (let y = startY; y < camY + h + tileSize; y += tileSize) {
          if (((x * 13 + y * 7) & 3) === 0) {
            ctx.drawImage(crackImg, x + 24, y + 24, 92, 92);
          }
        }
      }
      ctx.restore();
    }

    // Ground Zones (with extracted VFX decals + culling)
    const magicCircleImg = this.sprites.get('magic_circle');
    const totemPoleImg = this.sprites.get('totem_pole');
    const enemyFireWaveImg = this.sprites.get('fire_wave');
    const skillFireFloorImg = this.sprites.get('skill_fire_floor');
    const enemySwampImg = this.sprites.get('dead_swamp');
    for (const z of this.zones) {
      if (z.x + z.radius < minVX || z.x - z.radius > maxVX || z.y + z.radius < minVY || z.y - z.radius > maxVY) continue;
      ctx.save();
      const zoneImg =
        z.kind === 'dead_swamp'
          ? enemySwampImg
          : z.kind === 'blizzard'
            ? this.sprites.get('blizzard_ground')
            : z.kind === 'sanctuary'
              ? magicCircleImg
              : z.kind === 'meteor_fire'
                ? skillFireFloorImg || enemyFireWaveImg
                : z.kind === 'dark_tornado'
                  ? this.sprites.get('arcane_explosion')
                  : z.kind === 'lightning_totem'
                    ? this.sprites.get('lightning_wave')
                    : undefined;
      if (zoneImg && !z.isEnemy) {
        ctx.globalCompositeOperation = z.kind === 'sanctuary' || z.kind === 'dark_tornado' || z.kind === 'lightning_totem' ? 'lighter' : 'source-over';
        ctx.globalAlpha = 0.7;
        if (z.kind === 'dark_tornado') {
          ctx.translate(z.x, z.y);
          const rot = this.elapsedSec * 5.2;
          ctx.save();
          ctx.rotate(rot);
          ctx.drawImage(zoneImg, -z.radius, -z.radius, z.radius * 2, z.radius * 2);
          ctx.restore();
          ctx.save();
          ctx.rotate(-rot * 1.45);
          ctx.globalAlpha = 0.55;
          ctx.drawImage(zoneImg, -z.radius * 0.68, -z.radius * 0.68, z.radius * 1.36, z.radius * 1.36);
          ctx.restore();
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 2.5;
          for (let a = 0; a < 3; a++) {
            const sa = rot + (a * Math.PI * 2) / 3;
            ctx.beginPath();
            ctx.arc(0, 0, z.radius * (0.45 + a * 0.18), sa, sa + 1.4);
            ctx.stroke();
          }
        } else if (z.kind === 'sanctuary') {
          ctx.translate(z.x, z.y);
          ctx.rotate(this.elapsedSec * 0.9);
          ctx.drawImage(zoneImg, -z.radius, -z.radius, z.radius * 2, z.radius * 2);
        } else if (z.kind === 'meteor_fire' && zoneImg === skillFireFloorImg) {
          ctx.drawImage(zoneImg, z.x - z.radius * 1.05, z.y - z.radius * 0.7, z.radius * 2.1, z.radius * 1.4);
        } else {
          ctx.drawImage(zoneImg, z.x - z.radius, z.y - z.radius, z.radius * 2, z.radius * 2);
        }
        if (z.kind === 'lightning_totem' && totemPoleImg) {
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 0.96;
          ctx.drawImage(totemPoleImg, z.x - 22, z.y - 46, 44, 56);
        }
      } else {
        if (z.kind === 'boss_lava' && enemyFireWaveImg) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.48;
          ctx.drawImage(enemyFireWaveImg, z.x - z.radius, z.y - z.radius, z.radius * 2, z.radius * 2);
        } else if (z.kind === 'boss_gas' && enemySwampImg) {
          ctx.globalAlpha = 0.48;
          ctx.drawImage(enemySwampImg, z.x - z.radius, z.y - z.radius, z.radius * 2, z.radius * 2);
        }
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = z.isEnemy ? 0.34 : 0.26;
        ctx.fillStyle = z.color;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = z.isEnemy ? 0.85 : 0.65;
        ctx.strokeStyle = z.color;
        ctx.lineWidth = z.isEnemy ? 2.5 : 1.5;
        ctx.stroke();
        if (z.isEnemy) {
          const prog = 1 - Math.max(0, z.life / z.maxLife);
          ctx.beginPath();
          ctx.arc(z.x, z.y, z.radius * prog, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Drops (Authentic original Exp orbs, Gold coins, Potions, Runes, Equipment sprites & Diablo pillars)
    const dropLightImg = this.sprites.get('drop_light');
    const dropPillarGold = this.sprites.get('drop_pillar_gold');
    const dropPillarPurple = this.sprites.get('drop_pillar_purple');
    const expSmallImg = this.sprites.get('exp_small');
    const expMedImg = this.sprites.get('exp_medium');
    const expLargeImg = this.sprites.get('exp_large');
    const goldSmallImg = this.sprites.get('gold_small');
    const goldLargeImg = this.sprites.get('gold_large');
    const potionImg = this.sprites.get('potion_drop');
    const healCrossImg = this.sprites.get('heal_cross');
    const runeDropImg = this.sprites.get('rune_drop');

    for (const d of this.drops) {
      if (d.x < minVX - 60 || d.x > maxVX + 60 || d.y < minVY - 60 || d.y > maxVY + 140) continue;
      const bob = Math.sin(d.bobPhase) * 2.5;

      // Subtle ground contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(d.x, d.y + 8, d.kind === 'item' || d.kind === 'rune' ? 12 : 7, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      if (d.kind === 'xp') {
        const xpImg = d.value >= 20 ? expLargeImg : d.value >= 8 ? expMedImg : expSmallImg;
        if (d.value >= 20) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
          ctx.beginPath();
          ctx.arc(d.x, d.y + bob, 13, 0, Math.PI * 2);
          ctx.fill();
        }
        if (xpImg && xpImg.complete && xpImg.naturalWidth > 0) {
          const w = d.value >= 20 ? 21 : d.value >= 8 ? 18 : 15;
          const h = Math.round(w * (4 / 3));
          ctx.drawImage(xpImg, d.x - w / 2, d.y - h / 2 + bob, w, h);
        } else {
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y - 6 + bob);
          ctx.lineTo(d.x + 5, d.y + bob);
          ctx.lineTo(d.x, d.y + 6 + bob);
          ctx.lineTo(d.x - 5, d.y + bob);
          ctx.closePath();
          ctx.fill();
        }
      } else if (d.kind === 'gold') {
        const isPile = d.value >= 30 && goldLargeImg && goldLargeImg.complete && goldLargeImg.naturalWidth > 0;
        if (isPile) {
          ctx.drawImage(goldLargeImg!, d.x - 14, d.y - 8 + bob, 28, 16);
        } else if (goldSmallImg && goldSmallImg.complete && goldSmallImg.naturalWidth > 0) {
          ctx.drawImage(goldSmallImg, d.x - 9, d.y - 7 + bob, 18, 13);
        } else {
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.arc(d.x, d.y + bob, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (d.kind === 'potion') {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
        ctx.beginPath();
        ctx.arc(d.x, d.y + bob, 12, 0, Math.PI * 2);
        ctx.fill();
        if (potionImg && potionImg.complete && potionImg.naturalWidth > 0) {
          ctx.drawImage(potionImg, d.x - 8, d.y - 15 + bob, 16, 28);
        } else if (healCrossImg && healCrossImg.complete && healCrossImg.naturalWidth > 0) {
          ctx.drawImage(healCrossImg, d.x - 9, d.y - 9 + bob, 18, 18);
        } else {
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(d.x, d.y + bob, 6.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (d.kind === 'rune') {
        // Purple Diablo beam for Runes
        if (dropPillarPurple && dropPillarPurple.complete && dropPillarPurple.naturalWidth > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.85;
          ctx.drawImage(dropPillarPurple, d.x - 32, d.y - 108, 64, 114);
          ctx.restore();
        }
        if (runeDropImg && runeDropImg.complete && runeDropImg.naturalWidth > 0) {
          ctx.drawImage(runeDropImg, d.x - 12, d.y - 13 + bob, 24, 24);
        } else {
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.arc(d.x, d.y + bob, 7.5, 0, Math.PI * 2);
          ctx.fill();
        }
        if (d.rune) {
          const rDef = getRuneDef(d.rune);
          const label = this.lang === 'ko' ? rDef.nameKo : rDef.nameEn;
          ctx.font = '700 11px "Nanum Gothic", sans-serif';
          const tw = ctx.measureText(label).width + 12;
          ctx.fillStyle = 'rgba(10, 7, 10, 0.86)';
          ctx.fillRect(d.x - tw / 2, d.y - 31 + bob, tw, 16);
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 1;
          ctx.strokeRect(d.x - tw / 2, d.y - 31 + bob, tw, 16);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#e9d5ff';
          ctx.fillText(label, d.x, d.y - 19 + bob);
        }
      } else if (d.kind === 'item') {
        // Rarity-tiered Diablo Light Pillars + Pulsing Ground Ring
        if (d.rarity === 'legendary' || d.rarity === 'rare' || d.rarity === 'magic') {
          const beamH = d.rarity === 'legendary' ? 148 : d.rarity === 'rare' ? 98 : 62;
          const beamW = d.rarity === 'legendary' ? 68 : d.rarity === 'rare' ? 52 : 38;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = d.rarity === 'legendary' ? 0.92 : d.rarity === 'rare' ? 0.7 : 0.45;
          const pillarTex =
            d.rarity === 'magic' && dropPillarPurple && dropPillarPurple.complete && dropPillarPurple.naturalWidth > 0
              ? dropPillarPurple
              : dropPillarGold && dropPillarGold.complete && dropPillarGold.naturalWidth > 0
                ? dropPillarGold
                : dropLightImg;
          if (pillarTex) {
            ctx.drawImage(pillarTex, d.x - beamW / 2, d.y - beamH + 10, beamW, beamH);
          }
          if (d.rarity === 'legendary') {
            const pulseR = 16 + Math.sin(this.elapsedSec * 5 + d.id) * 4;
            ctx.strokeStyle = '#fb923c';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(d.x, d.y + 4, pulseR, pulseR * 0.45, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Authentic slot-specific gothic equipment ground sprite
        const slotSprite =
          d.item
            ? this.sprites.get(`drop_${d.item.slot}`) || this.sprites.get('drop_generic')
            : this.sprites.get('drop_generic');
        const sz = d.rarity === 'legendary' ? 32 : 26;
        if (slotSprite && slotSprite.complete && slotSprite.naturalWidth > 0) {
          ctx.drawImage(slotSprite, d.x - sz / 2, d.y - sz / 2 + bob, sz, sz);
        } else {
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.arc(d.x, d.y + bob, 8, 0, Math.PI * 2);
          ctx.fill();
        }

        // Dark Gothic Nameplate Pill (matches original Tower of Babel floor loot tags)
        if (d.item) {
          const label = this.lang === 'ko' ? d.item.nameKo : d.item.nameEn;
          ctx.font = '700 11px "Nanum Gothic", sans-serif';
          const tw = ctx.measureText(label).width + 12;
          const ty = d.y - sz / 2 - 18 + bob;
          ctx.fillStyle = 'rgba(10, 7, 8, 0.88)';
          ctx.fillRect(d.x - tw / 2, ty, tw, 16);
          ctx.strokeStyle = d.color;
          ctx.lineWidth = d.rarity === 'legendary' ? 1.5 : 1;
          ctx.strokeRect(d.x - tw / 2, ty, tw, 16);
          ctx.textAlign = 'center';
          ctx.fillStyle = d.color;
          ctx.fillText(label, d.x, ty + 12);
        }
      }
    }

    // Enemies (100% Real Sprites + Viewport Culling + ZERO ctx.filter for locked 60fps!)
    for (const e of this.enemies) {
      if (e.x < minVX || e.x > maxVX || e.y < minVY || e.y > maxVY) continue;

      // Shadow (Authentic Unity ground shadow; Elite gets subtle oval floor outline — no solid circles on bosses!)
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + e.radius * 0.85, e.radius * 0.9, e.radius * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();

      if (e.isElite && !e.isBoss) {
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.72)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + e.radius * 0.85, e.radius * 1.05, e.radius * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Draw authentic animated 9-frame monster/boss sprite sheet (Idle/Move/Attack, zero ctx.filter!)
      const mSheet = this.sprites.get(`${e.spriteKey}_sheet`);
      const mImg = this.sprites.get(e.spriteKey);
      const flip = e.x < this.px ? -1 : 1;
      if (mSheet && mSheet.complete && mSheet.naturalWidth >= 9) {
        const fw = mSheet.naturalWidth / 9;
        const fh = mSheet.naturalHeight;
        const atkDur = e.isBoss ? 0.42 : 0.34;
        const frame =
          e.attackAnimTimer > 0
            ? 5 + Math.min(3, Math.floor((1 - e.attackAnimTimer / atkDur) * 4))
            : 1 + (Math.floor(this.elapsedSec * 9 + e.id * 1.7) % 4);
        const hitPop = e.hitFlash > 0 ? 1.08 : 1;
        const targetH = e.visualHeight * hitPop;
        const aspect = fw / Math.max(1, fh);
        const targetW = targetH * aspect;
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.scale(flip, 1);
        if (e.hitFlash > 0) ctx.globalAlpha = 0.85;
        ctx.drawImage(mSheet, frame * fw, 0, fw, fh, -targetW / 2, -targetH * 0.58, targetW, targetH);
        if (e.hitFlash > 0) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.55;
          ctx.drawImage(mSheet, frame * fw, 0, fw, fh, -targetW / 2, -targetH * 0.58, targetW, targetH);
        }
        ctx.restore();
      } else if (mImg && mImg.complete && mImg.naturalWidth > 0) {
        const bob = Math.sin(this.elapsedSec * 8 + e.id) * 2;
        const hitPop = e.hitFlash > 0 ? 1.09 : 1;
        const targetH = e.visualHeight * 0.92 * hitPop;
        const aspect = mImg.naturalWidth / Math.max(1, mImg.naturalHeight);
        const targetW = targetH * aspect;
        ctx.save();
        ctx.translate(e.x, e.y + bob);
        ctx.scale(flip, 1);
        if (e.hitFlash > 0) ctx.globalAlpha = 0.85;
        ctx.drawImage(mImg, -targetW / 2, -targetH * 0.56, targetW, targetH);
        if (e.hitFlash > 0) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.55;
          ctx.drawImage(mImg, -targetW / 2, -targetH * 0.56, targetW, targetH);
        }
        ctx.restore();
      } else {
        ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.color;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Chilled/Slowed indicator: small orbiting frost shards instead of obscuring circle
      if (e.slowTimer > 0) {
        ctx.fillStyle = 'rgba(125, 211, 252, 0.85)';
        for (let k = 0; k < 3; k++) {
          const sa = this.elapsedSec * 2.6 + (k * Math.PI * 2) / 3;
          const sx = e.x + Math.cos(sa) * (e.radius * 0.72);
          const sy = e.y - 4 + Math.sin(sa) * (e.radius * 0.28);
          ctx.beginPath();
          ctx.moveTo(sx, sy - 4);
          ctx.lineTo(sx + 3, sy);
          ctx.lineTo(sx, sy + 4);
          ctx.lineTo(sx - 3, sy);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Health bar for damaged/elite enemies
      if (e.hp < e.maxHp && !e.isBoss) {
        const bw = e.radius * 2;
        const barY = e.y - Math.max(e.radius + 10, Math.round(e.visualHeight * 0.52));
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(e.x - bw / 2, barY, bw, 4);
        ctx.fillStyle = e.isElite ? '#f59e0b' : '#ef4444';
        ctx.fillRect(e.x - bw / 2, barY, bw * Math.max(0, e.hp / e.maxHp), 4);
      }
    }

    // Orbiting Hammers Visual (Skill1102 - original Hammer.webp in-game sprite)
    const hammerSk = this.activeSkills.find((s) => s.def.behavior === 'hammer_orbit');
    if (hammerSk) {
      const hCount = 2 + Math.floor(hammerSk.level / 2);
      const hRad = hammerSk.def.baseRadius + hammerSk.level * 6;
      const axeImgRef = this.sprites.get('axe_attack');
      const hammerImg = this.sprites.get('skill_hammer') || this.sprites.get('hammer_icon');
      for (let i = 0; i < hCount; i++) {
        const ha = this.orbitAngle + (i * Math.PI * 2) / hCount;
        const hx = this.px + Math.cos(ha) * hRad;
        const hy = this.py + Math.sin(ha) * hRad;
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(this.elapsedSec * 9.5 + i);
        if (axeImgRef) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.55;
          ctx.drawImage(axeImgRef, -22, -22, 44, 44);
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';
        }
        if (hammerImg) {
          ctx.drawImage(hammerImg, -17, -19, 34, 38);
        }
        ctx.restore();
      }
    }

    // Roaming Reapers (Skill1602 Summon Reaper - animated scythe + floating bob)
    if (this.reapers.length > 0) {
      const reaperSprite = this.sprites.get('reaper_icon');
      const sickleSprite = this.sprites.get('skill_sickle_dark');
      const arcaneAura = this.sprites.get('arcane_explosion');
      for (let i = 0; i < this.reapers.length; i++) {
        const r = this.reapers[i];
        if (r.x < minVX - 60 || r.x > maxVX + 60 || r.y < minVY - 60 || r.y > maxVY + 60) continue;
        const bobY = Math.sin(this.elapsedSec * 5.5 + i * 2) * 4;
        ctx.save();
        ctx.translate(r.x, r.y + bobY);
        if (arcaneAura) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.45;
          ctx.rotate(this.elapsedSec * 2.2);
          ctx.drawImage(arcaneAura, -28, -28, 56, 56);
          ctx.restore();
        }
        ctx.save();
        ctx.scale(Math.cos(r.facing) < 0 ? -1 : 1, 1);
        if (reaperSprite) {
          ctx.drawImage(reaperSprite, -22, -26, 44, 44);
        } else {
          ctx.fillStyle = '#c084fc';
          ctx.beginPath();
          ctx.arc(0, 0, 16, 0, Math.PI * 2);
          ctx.fill();
        }
        if (sickleSprite) {
          ctx.save();
          ctx.translate(16, -2);
          ctx.rotate(Math.sin(this.elapsedSec * 10 + i) * 0.65);
          ctx.drawImage(sickleSprite, -12, -17, 24, 34);
          ctx.restore();
        }
        ctx.restore();
        const lifeFrac = Math.max(0, Math.min(1, r.life / r.maxLife));
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(-16, 22, 32, 4);
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(-16, 22, 32 * lifeFrac, 4);
        ctx.restore();
      }
    }

    // Player Hero (Real Full Composited Original Unity Hero Sprite!)
    const heroDef = getHeroDef(this.save.selectedHero);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.ellipse(this.px, this.py + 22, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = heroDef.accentColor + '88';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(this.px, this.py + 6, 25, 0, Math.PI * 2);
    ctx.stroke();

    const heroSheetImg = this.sprites.get('hero_sheet');
    const heroFullImg = this.sprites.get('hero_full');
    const bodyImg = this.sprites.get('hero_body');
    const helmImg = this.sprites.get('hero_helmet');
    const weapImg = this.sprites.get('hero_weapon');
    const heroFlip = Math.cos(this.facingAngle) >= 0 ? -1 : 1;
    const bobY = this.isMoving ? Math.sin(this.walkAnimTime) * 2.5 : 0;

    if (heroSheetImg && heroSheetImg.complete && heroSheetImg.naturalWidth >= 9) {
      const fw = heroSheetImg.naturalWidth / 9;
      const fh = heroSheetImg.naturalHeight;
      const heroFrame =
        this.heroAttackAnimTimer > 0
          ? 5 + Math.min(3, Math.floor((1 - this.heroAttackAnimTimer / 0.30) * 4))
          : this.isMoving
            ? 1 + (Math.floor(this.walkAnimTime * 0.9) % 4)
            : 0;
      const targetH = 78;
      const aspect = fw / Math.max(1, fh);
      const targetW = targetH * aspect;
      ctx.save();
      ctx.translate(this.px, this.py + (this.heroAttackAnimTimer > 0 ? 0 : bobY));
      ctx.scale(heroFlip, 1);
      if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 25) % 2 === 0) {
        ctx.globalAlpha = 0.55;
      }
      ctx.drawImage(heroSheetImg, heroFrame * fw, 0, fw, fh, -targetW / 2, -targetH * 0.58, targetW, targetH);
      ctx.restore();
    } else if (heroFullImg && heroFullImg.complete && heroFullImg.naturalWidth > 0) {
      const targetH = 66;
      const aspect = heroFullImg.naturalWidth / Math.max(1, heroFullImg.naturalHeight);
      const targetW = targetH * aspect;
      ctx.save();
      ctx.translate(this.px, this.py + bobY);
      ctx.scale(heroFlip, 1);
      if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 25) % 2 === 0) {
        ctx.globalAlpha = 0.55;
      }
      ctx.drawImage(heroFullImg, -targetW / 2, -targetH * 0.58, targetW, targetH);
      ctx.restore();
    } else if (bodyImg && bodyImg.complete && bodyImg.naturalWidth > 0) {
      ctx.save();
      ctx.translate(this.px, this.py + bobY);
      ctx.scale(heroFlip, 1);
      if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 25) % 2 === 0) {
        ctx.globalAlpha = 0.55;
      }
      ctx.drawImage(bodyImg, -26, -28, 52, 52);
      if (helmImg && helmImg.complete && helmImg.naturalWidth > 0) {
        ctx.drawImage(helmImg, -19, -35, 38, 34);
      }
      if (weapImg && weapImg.complete && weapImg.naturalWidth > 0) {
        ctx.drawImage(weapImg, 6, -24, 34, 34);
      }
      ctx.restore();
    }

    // Projectiles (All extracted textures + animated 3-part Phoenix + zero shadowBlur!)
    const lbImg = this.sprites.get('lightning_ball');
    const dagImg = this.sprites.get('dagger_vfx');
    const shurikenImg = this.sprites.get('skill_shuriken') || this.sprites.get('shuriken_icon');
    const phoenixBodyTex = this.sprites.get('phoenix_body');
    const phoenixWingFrontTex = this.sprites.get('phoenix_wing_front');
    const phoenixWingBackTex = this.sprites.get('phoenix_wing_back');
    const phoenixFallbackImg = this.sprites.get('phoenix_icon');
    const fireTex = this.sprites.get('skill_fireball') || this.sprites.get('fire_tex');
    const fireAuraTex = this.sprites.get('fire_tex');
    const iceBombTex = this.sprites.get('skill_ice_ball') || this.sprites.get('ice_bomb');
    const skillIceArrowTex = this.sprites.get('skill_ice_arrow');
    const iceBeamTex = this.sprites.get('ice_beam');
    const bossSpearTex = this.sprites.get('boss_spear');
    const rageLightTex = this.sprites.get('rage_light');
    const poisonTex = this.sprites.get('poison_proj');
    const curseTex = this.sprites.get('enemy_curse');
    const poisonNeedleTex = this.sprites.get('enemy_poison_needle');
    const poisonSpitTex = this.sprites.get('enemy_poison_spit');
    const fireBallMTex = this.sprites.get('enemy_fireball');
    const iceBulletTex = this.sprites.get('enemy_ice_bullet');
    const iceBossBallTex = this.sprites.get('enemy_ice_boss');
    const attackSpearTex = this.sprites.get('enemy_spear');
    const bonePieceTex = this.sprites.get('enemy_bone');
    const skullCurseTex = this.sprites.get('enemy_skull');
    const lightBallTex = this.sprites.get('enemy_light_ball');

    const drawRotatedScaled = (
      tex: HTMLImageElement | undefined,
      angle: number,
      w: number,
      h: number,
      additive = false,
      fallbackColor = '#f43f5e',
      fallbackR = 10
    ) => {
      if (tex && tex.complete && tex.naturalWidth > 0) {
        if (angle !== 0) ctx.rotate(angle);
        if (additive) ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(tex, -w / 2, -h / 2, w, h);
      } else {
        ctx.fillStyle = fallbackColor;
        ctx.beginPath();
        ctx.arc(0, 0, fallbackR, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    for (const p of this.projectiles) {
      if (p.x < minVX || p.x > maxVX || p.y < minVY || p.y > maxVY) continue;
      const ang = Math.atan2(p.vy, p.vx);
      ctx.save();
      if (p.kind === 'lightning_ball' && lbImg) {
        ctx.translate(p.x, p.y);
        ctx.rotate(this.elapsedSec * 7);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(lbImg, -24, -24, 48, 48);
      } else if (p.kind === 'saw' && (shurikenImg || dagImg)) {
        ctx.translate(p.x, p.y);
        ctx.rotate(this.elapsedSec * 18);
        ctx.drawImage(shurikenImg || dagImg!, -20, -20, 40, 40);
      } else if (p.kind === 'dagger' && dagImg) {
        ctx.translate(p.x, p.y);
        ctx.rotate(ang + Math.PI / 4);
        ctx.drawImage(dagImg, -13, -13, 26, 26);
      } else if (p.kind === 'phoenix' && (phoenixBodyTex || phoenixFallbackImg || fireAuraTex)) {
        ctx.translate(p.x, p.y);
        // Keep Phoenix upright regardless of left/right flight direction (native body points -X)
        if (Math.cos(ang) >= 0) {
          ctx.rotate(ang);
          ctx.scale(-1, 1);
        } else {
          ctx.rotate(-Math.atan2(p.vy, -p.vx));
        }
        const flapPhase = this.elapsedSec * 16 + (p.x + p.y) * 0.015;
        const flapAng = Math.sin(flapPhase) * 0.62;
        const wingScaleY = 0.58 + 0.42 * Math.cos(flapPhase);
        const bodyBob = Math.sin(flapPhase) * 3.5;

        if (fireAuraTex) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.55;
          const auraPulse = 1 + Math.sin(flapPhase * 1.4) * 0.1;
          ctx.drawImage(fireAuraTex, -44 * auraPulse, -34 * auraPulse, 88 * auraPulse, 68 * auraPulse);
          ctx.restore();
        }

        if (phoenixBodyTex) {
          const bodyW = 108;
          const bodyH = 36;
          const wingW = 54;
          const wingH = 54;
          // Back wing
          if (phoenixWingBackTex) {
            ctx.save();
            ctx.translate(-12, -5 + bodyBob * 0.5);
            ctx.rotate(-0.28 + flapAng * 0.85);
            ctx.scale(1, wingScaleY);
            ctx.drawImage(phoenixWingBackTex, -wingW * 0.72, -wingH * 0.88, wingW, wingH);
            ctx.restore();
          }
          // Core body + flame trail bob
          ctx.drawImage(phoenixBodyTex, -bodyW * 0.5, -bodyH * 0.5 + bodyBob, bodyW, bodyH);
          // Front wing
          if (phoenixWingFrontTex) {
            ctx.save();
            ctx.translate(-4, -2 + bodyBob * 0.5);
            ctx.rotate(0.24 - flapAng * 0.95);
            ctx.scale(1, wingScaleY);
            ctx.drawImage(phoenixWingFrontTex, -wingW * 0.22, -wingH * 0.88, wingW, wingH);
            ctx.restore();
          }
        } else if (phoenixFallbackImg) {
          ctx.drawImage(phoenixFallbackImg, -30, -30 + bodyBob, 60, 60);
        }
      } else if (p.kind === 'fireball' && fireTex) {
        ctx.translate(p.x, p.y);
        ctx.rotate(this.elapsedSec * 9 + ang);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(fireTex, -18, -18, 36, 36);
      } else if (p.kind === 'ice_ball' && iceBombTex) {
        ctx.translate(p.x, p.y);
        ctx.rotate(this.elapsedSec * 5.5);
        ctx.drawImage(iceBombTex, -21, -21, 42, 42);
      } else if (p.kind === 'ice_arrow' && (skillIceArrowTex || iceBeamTex || rageLightTex)) {
        ctx.translate(p.x, p.y);
        if (skillIceArrowTex) {
          // IceArrow.webp arrowhead points -X -> +Math.PI aligns tip with flight direction
          ctx.rotate(ang + Math.PI);
          ctx.globalCompositeOperation = 'lighter';
          ctx.drawImage(skillIceArrowTex, -24, -14, 48, 28);
        } else {
          ctx.rotate(ang);
          ctx.globalCompositeOperation = 'lighter';
          ctx.drawImage((iceBeamTex || rageLightTex)!, -22, -10, 44, 20);
        }
      } else if ((p.kind === 'rage_light' || p.kind === 'bolt') && rageLightTex) {
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(rageLightTex, -22, -11, 44, 22);
      } else if (p.kind === 'enemy_curse') {
        ctx.translate(p.x, p.y);
        const w = p.radius * 3.1;
        drawRotatedScaled(curseTex || poisonTex, ang + Math.PI, w, w * 0.8, false, p.color, p.radius);
      } else if (p.kind === 'enemy_poison_needle') {
        ctx.translate(p.x, p.y);
        const w = p.radius * 3.8;
        drawRotatedScaled(poisonNeedleTex || dagImg, ang + Math.PI, w, w * 0.45, false, '#4ade80', p.radius);
      } else if (p.kind === 'enemy_poison_spit') {
        ctx.translate(p.x, p.y);
        const w = p.radius * 3.2;
        drawRotatedScaled(poisonSpitTex || poisonTex, ang, w, w * 0.58, false, '#4ade80', p.radius);
      } else if (p.kind === 'enemy_fireball') {
        ctx.translate(p.x, p.y);
        ctx.fillStyle = 'rgba(255, 110, 30, 0.22)';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 1.18, 0, Math.PI * 2);
        ctx.fill();
        const sz = p.radius * 2.85;
        drawRotatedScaled(fireBallMTex || fireTex, this.elapsedSec * 7, sz, sz, false, '#fb923c', p.radius);
      } else if (p.kind === 'enemy_ice_bullet') {
        ctx.translate(p.x, p.y);
        const w = p.radius * 4.2;
        drawRotatedScaled(iceBulletTex || iceBeamTex, ang + Math.PI, w, Math.max(12, w * 0.28), true, '#38bdf8', p.radius);
      } else if (p.kind === 'enemy_ice_boss') {
        ctx.translate(p.x, p.y);
        const sz = p.radius * 2.7;
        drawRotatedScaled(iceBossBallTex || iceBombTex, this.elapsedSec * 2.5, sz, sz, false, '#67e8f9', p.radius);
      } else if (p.kind === 'enemy_spear' || p.kind === 'enemy_crescent') {
        ctx.translate(p.x, p.y);
        const w = p.radius * 4.3;
        drawRotatedScaled(attackSpearTex || bossSpearTex, ang + Math.PI, w, w * 0.36, true, '#fde047', p.radius);
      } else if (p.kind === 'enemy_bone' || p.kind === 'enemy_dagger' || p.kind === 'enemy_rock') {
        ctx.translate(p.x, p.y);
        const w = p.radius * 2.9;
        drawRotatedScaled(bonePieceTex || dagImg, this.elapsedSec * 12 + ang, w, w * 0.78, false, '#e7e5e4', p.radius);
      } else if (p.kind === 'enemy_skull') {
        ctx.translate(p.x, p.y);
        ctx.scale(Math.cos(ang) >= 0 ? 1 : -1, 1);
        const h = p.radius * 3.1;
        drawRotatedScaled(skullCurseTex || curseTex, Math.sin(this.elapsedSec * 7) * 0.12, h * 0.64, h, false, '#ef4444', p.radius);
      } else if (p.kind === 'enemy_light_ball') {
        ctx.translate(p.x, p.y);
        const pulse = 1 + Math.sin(this.elapsedSec * 14) * 0.1;
        const sz = p.radius * 2.8 * pulse;
        drawRotatedScaled(lightBallTex || poisonTex, 0, sz, sz, false, '#a855f7', p.radius);
      } else if (p.kind === 'enemy_orb') {
        ctx.translate(p.x, p.y);
        if (p.element === 'lightning' && bossSpearTex) {
          ctx.rotate(ang + Math.PI / 2);
          ctx.globalCompositeOperation = 'lighter';
          const h = p.radius * 5.0;
          ctx.drawImage(bossSpearTex, -(h * 0.22) / 2, -h / 2, h * 0.22, h);
        } else if (p.element === 'ice' && (iceBulletTex || iceBeamTex)) {
          const w = p.radius * 4.2;
          drawRotatedScaled(iceBulletTex || iceBeamTex, ang + Math.PI, w, Math.max(12, w * 0.28), true, '#38bdf8', p.radius);
        } else if (p.element === 'fire' && (fireBallMTex || fireTex)) {
          const sz = p.radius * 2.85;
          drawRotatedScaled(fireBallMTex || fireTex, this.elapsedSec * 7, sz, sz, false, '#fb923c', p.radius);
        } else {
          const sz = p.radius * 2.8;
          drawRotatedScaled(curseTex || poisonTex, ang + Math.PI, sz, sz * 0.8, false, p.color, p.radius);
        }
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // VFX (Fixed centered sweeping sword/axe arc + flashy 24-skill textures!)
    const axeImg = this.sprites.get('axe_attack');
    const fireWaveImg = this.sprites.get('fire_wave');
    const frostNovaImg = this.sprites.get('frost_nova');
    const holyLightImg = this.sprites.get('holy_light');
    const crossLightImg = this.sprites.get('cross_light');
    const beamCrossImg = this.sprites.get('beam_cross');
    const thunderImg = this.sprites.get('thunder_strike');
    const lightningWaveImg = this.sprites.get('lightning_wave');
    const arcaneExpImg = this.sprites.get('arcane_explosion');
    const rageRockImg = this.sprites.get('rage_rock');
    const bloodSparkImg = this.sprites.get('blood_spark');
    const appearSmokeImg = this.sprites.get('appear_smoke');
    const fireOrbImg = this.sprites.get('fire_tex');
    const iceBeamVfxImg = this.sprites.get('ice_beam');
    const skillShotFlameImg = this.sprites.get('skill_shot_flame');
    const skillMeteorImg = this.sprites.get('skill_meteor');
    const skillIcicleImg = this.sprites.get('skill_icicle');
    const skillSickleImg = this.sprites.get('skill_sickle_dark');

    for (const v of this.vfx) {
      if (v.x < minVX - 180 || v.x > maxVX + 180 || v.y < minVY - 180 || v.y > maxVY + 180) continue;
      const alpha = Math.max(0, v.life / v.maxLife);
      const prog = 1 - alpha;
      ctx.save();
      ctx.globalAlpha = alpha;

      if (v.kind === 'slash' && v.radius !== undefined && v.angle !== undefined) {
        // Follow player cleanly & sweep crescent centered on hero in exact attack angle!
        const cx = this.px;
        const cy = this.py;
        const sweepRot = v.angle + (prog - 0.5) * 0.95;
        if (axeImg) {
          ctx.save();
          ctx.translate(cx, cy);
          // AxeAttack.webp crescent lies on -X, so +Math.PI aligns crescent peak with sweepRot!
          ctx.rotate(sweepRot + Math.PI);
          ctx.globalCompositeOperation = 'lighter';
          const sz = v.radius * 1.85;
          ctx.drawImage(axeImg, -sz * 0.52, -sz * 0.5, sz, sz);
          ctx.restore();
        }
        // Crisp glowing outer & white inner swing arc
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 10 * alpha + 2;
        ctx.beginPath();
        ctx.arc(cx, cy, v.radius * 0.78, sweepRot - 1.05, sweepRot + 0.55);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.5 * alpha;
        ctx.beginPath();
        ctx.arc(cx, cy, v.radius * 0.82, sweepRot - 0.85, sweepRot + 0.65);
        ctx.stroke();
      } else if (v.kind === 'ring' && v.radius !== undefined) {
        const ringSprite =
          v.vfxStyle === 'blood'
            ? bloodSparkImg
            : v.vfxStyle === 'ice'
              ? frostNovaImg
              : v.vfxStyle === 'lightning'
                ? lightningWaveImg
                : v.vfxStyle === 'dark'
                  ? arcaneExpImg
                  : fireWaveImg;
        if (ringSprite) {
          ctx.globalCompositeOperation = 'lighter';
          const rCur = v.radius * (0.45 + 0.62 * prog);
          ctx.drawImage(ringSprite, v.x - rCur, v.y - rCur, rCur * 2, rCur * 2);
        } else {
          ctx.strokeStyle = v.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(v.x, v.y, v.radius * (0.4 + 0.6 * prog), 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (v.kind === 'cone' && v.radius !== undefined && v.angle !== undefined) {
        ctx.globalCompositeOperation = 'lighter';
        if (skillShotFlameImg) {
          const jetScale = 0.35 + 0.65 * Math.min(1, prog * 1.6);
          for (const fan of [-0.34, 0, 0.34]) {
            const fa = v.angle + fan;
            const dist = v.radius * (0.48 * jetScale);
            ctx.save();
            ctx.translate(v.x + Math.cos(fa) * dist, v.y + Math.sin(fa) * dist);
            ctx.rotate(fa);
            const fw = v.radius * 0.72 * jetScale;
            const fh = fw * 0.55;
            ctx.drawImage(skillShotFlameImg, -fw * 0.35, -fh / 2, fw, fh);
            ctx.restore();
          }
        } else if (fireWaveImg) {
          ctx.save();
          ctx.translate(v.x + Math.cos(v.angle) * v.radius * 0.48, v.y + Math.sin(v.angle) * v.radius * 0.48);
          ctx.rotate(v.angle);
          ctx.drawImage(fireWaveImg, -v.radius * 0.55, -v.radius * 0.45, v.radius * 1.1, v.radius * 0.9);
          ctx.restore();
        }
        ctx.fillStyle = v.color + '44';
        ctx.beginPath();
        ctx.moveTo(v.x, v.y);
        ctx.arc(v.x, v.y, v.radius, v.angle - 0.65, v.angle + 0.65);
        ctx.closePath();
        ctx.fill();
      } else if (v.kind === 'pillar' && v.radius !== undefined) {
        ctx.globalCompositeOperation = 'lighter';
        if (v.vfxStyle === 'lightning' && thunderImg && thunderImg.naturalWidth > 0) {
          // ThunderStrike.webp is a 2x2 sprite sheet; slice 1 frame cleanly!
          const frame = Math.min(2, Math.floor(prog * 3));
          const fw = thunderImg.naturalWidth / 2;
          const fh = thunderImg.naturalHeight / 2;
          const sxCol = (frame % 2) * fw;
          const syRow = Math.floor(frame / 2) * fh;
          ctx.drawImage(thunderImg, sxCol, syRow, fw, fh, v.x - v.radius * 0.9, v.y - v.radius * 2.5, v.radius * 1.8, v.radius * 2.7);
          if (lightningWaveImg) {
            ctx.drawImage(lightningWaveImg, v.x - v.radius, v.y - v.radius * 0.6, v.radius * 2, v.radius * 1.2);
          }
        } else if (v.vfxStyle === 'rock' && rageRockImg) {
          const dropY = v.y - (1 - Math.min(1, prog * 2.2)) * 120;
          ctx.globalCompositeOperation = 'source-over';
          ctx.drawImage(rageRockImg, v.x - v.radius * 0.65, dropY - v.radius * 0.65, v.radius * 1.3, v.radius * 1.3);
          if (appearSmokeImg && prog > 0.35) {
            ctx.globalCompositeOperation = 'source-over';
            ctx.drawImage(appearSmokeImg, v.x - v.radius, v.y - v.radius * 0.7, v.radius * 2, v.radius * 1.4);
          }
        } else if (v.vfxStyle === 'fire' && (skillMeteorImg || rageRockImg)) {
          const dropT = Math.min(1, prog * 2.1);
          const dropX = v.x - (1 - dropT) * 70;
          const dropY = v.y - (1 - dropT) * 165;
          if (fireOrbImg) {
            ctx.drawImage(fireOrbImg, dropX - v.radius * 0.85, dropY - v.radius * 0.85, v.radius * 1.7, v.radius * 1.7);
          }
          ctx.save();
          ctx.translate(dropX, dropY);
          ctx.rotate(-0.42);
          ctx.globalCompositeOperation = 'source-over';
          if (skillMeteorImg) {
            ctx.drawImage(skillMeteorImg, -v.radius * 0.55, -v.radius * 0.74, v.radius * 1.1, v.radius * 1.48);
          } else {
            ctx.drawImage(rageRockImg!, -v.radius * 0.58, -v.radius * 0.58, v.radius * 1.16, v.radius * 1.16);
          }
          ctx.restore();
          if (fireWaveImg && prog > 0.35) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.drawImage(fireWaveImg, v.x - v.radius * 1.08, v.y - v.radius * 0.78, v.radius * 2.16, v.radius * 1.56);
          }
        } else if (v.vfxStyle === 'icicle') {
          const icicleY = v.y - (1 - Math.min(1, prog * 2.2)) * 145;
          if (skillIcicleImg) {
            for (const offX of [-v.radius * 0.36, 0, v.radius * 0.36]) {
              ctx.save();
              ctx.translate(v.x + offX, icicleY - Math.abs(offX) * 0.4);
              // Icicle.webp sharp point is -X -> -Math.PI/2 points tip straight DOWN!
              ctx.rotate(-Math.PI / 2);
              ctx.drawImage(skillIcicleImg, -38, -12, 76, 24);
              ctx.restore();
            }
          } else if (iceBeamVfxImg) {
            for (const offX of [-v.radius * 0.34, 0, v.radius * 0.34]) {
              ctx.save();
              ctx.translate(v.x + offX, icicleY - Math.abs(offX) * 0.35);
              ctx.rotate(Math.PI / 2);
              ctx.drawImage(iceBeamVfxImg, -36, -12, 72, 24);
              ctx.restore();
            }
          }
          if (frostNovaImg && prog > 0.32) {
            ctx.drawImage(frostNovaImg, v.x - v.radius, v.y - v.radius * 0.72, v.radius * 2, v.radius * 1.44);
          }
        } else if (v.vfxStyle === 'ice' && frostNovaImg) {
          ctx.drawImage(frostNovaImg, v.x - v.radius, v.y - v.radius, v.radius * 2, v.radius * 2);
        } else if (holyLightImg) {
          // HolyLight.webp is horizontal -> rotate -90 deg for towering vertical light pillar!
          ctx.save();
          ctx.translate(v.x, v.y - 95);
          ctx.rotate(-Math.PI / 2);
          ctx.drawImage(holyLightImg, -110, -v.radius * 0.75, 220, v.radius * 1.5);
          ctx.restore();
          if (crossLightImg) {
            ctx.drawImage(crossLightImg, v.x - v.radius * 0.85, v.y - v.radius * 0.85, v.radius * 1.7, v.radius * 1.7);
          }
        }
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(v.x, v.y, v.radius * (0.6 + 0.4 * prog), 0, Math.PI * 2);
        ctx.stroke();
      } else if (v.kind === 'beam' && v.tx !== undefined && v.ty !== undefined) {
        const bAng = Math.atan2(v.ty - v.y, v.tx - v.x);
        const bLen = Math.hypot(v.tx - v.x, v.ty - v.y);
        ctx.globalCompositeOperation = 'lighter';
        if (beamCrossImg) {
          ctx.save();
          ctx.translate(v.x, v.y);
          ctx.rotate(bAng);
          ctx.drawImage(beamCrossImg, 0, -42, bLen, 84);
          ctx.restore();
        } else {
          ctx.strokeStyle = v.color;
          ctx.lineWidth = 10 * alpha;
          ctx.beginPath();
          ctx.moveTo(v.x, v.y);
          ctx.lineTo(v.tx, v.ty);
          ctx.stroke();
        }
      } else if (v.kind === 'lightning' && v.points && v.points.length > 1) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(v.points[0].x, v.points[0].y);
        for (let k = 1; k < v.points.length; k++) {
          const midX = (v.points[k - 1].x + v.points[k].x) / 2 + (Math.random() - 0.5) * 20;
          const midY = (v.points[k - 1].y + v.points[k].y) / 2 + (Math.random() - 0.5) * 20;
          ctx.lineTo(midX, midY);
          ctx.lineTo(v.points[k].x, v.points[k].y);
        }
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 7 * alpha;
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5 * alpha;
        ctx.stroke();
      } else if (v.kind === 'reaper' && v.radius !== undefined) {
        ctx.globalCompositeOperation = 'lighter';
        if (arcaneExpImg) {
          ctx.drawImage(arcaneExpImg, v.x - v.radius, v.y - v.radius, v.radius * 2, v.radius * 2);
        }
        const scytheTex = skillSickleImg || axeImg;
        if (scytheTex) {
          ctx.save();
          ctx.translate(v.x, v.y);
          ctx.rotate((v.angle || 0) + prog * 2.4);
          const h = v.radius * 1.85;
          const w = skillSickleImg ? h * 0.72 : h;
          ctx.drawImage(scytheTex, -w * 0.4, -h * 0.5, w, h);
          ctx.restore();
        }
      } else if (v.kind === 'particle') {
        ctx.fillStyle = v.color;
        ctx.beginPath();
        ctx.arc(v.x, v.y, v.radius || 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (v.kind === 'text' && v.text) {
        ctx.font = v.isCrit ? '800 16px "Cinzel", sans-serif' : '700 13px "Nanum Gothic", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 3;
        ctx.strokeText(v.text, v.x, v.y);
        ctx.fillStyle = v.color;
        ctx.fillText(v.text, v.x, v.y);
      }
      ctx.restore();
    }

    ctx.restore(); // camera

    // Cached atmospheric torchlight radial vignette
    if (!this.vignetteGrad || this.vignetteW !== w || this.vignetteH !== h) {
      this.vignetteW = w;
      this.vignetteH = h;
      this.vignetteGrad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.72);
      this.vignetteGrad.addColorStop(0, 'rgba(0,0,0,0)');
      this.vignetteGrad.addColorStop(1, this.floor.theme.fogColor);
    }
    ctx.fillStyle = this.vignetteGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.restore(); // dpr
  }
}
