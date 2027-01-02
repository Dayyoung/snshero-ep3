import {
  ensureArenaAssetsLoaded,
  ensureQuestSpriteSheets,
  type LoadedQuestAssets,
  type QuestImageSource,
} from './assets';
import type { QuestAudioManager } from './audio';
import { drawSoftContactShadow } from './softShadow';
import { getEquippedKadanSkin, type KadanSkinId } from '../hearthstone/paymentGateway';
import { drawKadanSkinOverlay } from './kadanSkinRenderer';
import {
  type ArenaBattleConfig,
  QUEST_ACTIVE_SKILLS,
  computeHeroTotalStats,
  createEnigmaMythicArmor,
  getActiveSkillSynergies,
  isSynergyAwakened,
  getEquippedMythicEffects,
  getQuestHeroDef,
  getQuestXpToNextLevel,
  pickLevelUpSkillChoices,
  rollEquipmentDrop,
  rollRuneDrop,
} from './rpgData';
import type { ChoiceOption, QuestEquipItem, QuestLang, QuestRuneId, QuestSaveData } from './types';
import { isSantaDropBoostActive } from '../dia/diaDropEngine';
import { getDiaActBossForEpisode, type DiaActBossSpec } from '../dia/diaActBossConfig';
import { getDiaUiVfxImage } from '../dia/diaUiVfxAssets';
import {
  getWorldSiegeSchedule,
  markSiegeCapturedByUser,
  markSiegeDefendedByAi,
} from './worldSiege';
import {
  buildColosseumAiOpponent,
  loadColosseumState,
  recordColosseumAiDefeat,
  recordColosseumAiVictory,
} from './colosseumStore';
import { getDiaTestSpeedMult } from '../dia/diaRpgState';

const COLOSSEUM_ARENA_RADIUS = 430;

export type TowerSlotOutcomeId =
  | 'silia_wind'
  | 'kadan_ice'
  | 'ignis_flame'
  | 'grimli_whirl'
  | 'heal_potion'
  | 'atk_surge';

interface ArenaMob {
  id: string;
  spriteId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  displayHp?: number;
  maxHp: number;
  dmg: number;
  speed: number;
  radius: number;
  isBoss: boolean;
  isElite?: boolean;
  eliteAffix?: 'molten' | 'frost' | 'haste' | 'vampiric';
  eliteAffixTimer?: number;
  isRanged?: boolean;
  rangedTimer?: number;
  hitFlashUntil: number;
  facingLeft: boolean;
  isMoving: boolean;
  atkUntil: number;
  bossName?: string;
  bossPhase?: 1 | 2 | 3;
  bossAttackTimer: number;
  bossTelegraphTimer: number;
  stagger?: number;
  maxStagger?: number;
  staggerBrokenUntil?: number;
  staggerBreakCount?: number;
  chillUntil: number;
  slowTimer?: number;
  burnTimer?: number;
  burnDps?: number;
  burnTickAcc?: number;
  shockUntil?: number;
  defShredUntil?: number;
  elemReactCdUntil?: number;
}

interface ArenaProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  radius: number;
  color: string;
  life: number;
  pierce: number;
  fromEnemy?: boolean;
  staggerPower?: number;
  element?: 'flame' | 'frost' | 'lightning' | 'astral';
  shape?: 'arrow' | 'flame' | 'lance' | 'crescent' | 'boss_shard' | 'blade';
  canExecute?: boolean;
}

interface ArenaZone {
  x: number;
  y: number;
  radius: number;
  kind:
    | 'star_circle'
    | 'meteor_crater'
    | 'frost_nova'
    | 'abyss_vortex'
    | 'boss_telegraph'
    | 'dragon_shield'
    | 'wind_song'
    | 'meteor_burn'
    | 'quake_slam';
  life: number;
  maxLife: number;
  dmg?: number;
  detonated?: boolean;
  tickAcc?: number;
}

interface ArenaEffect {
  x: number;
  y: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
  kind: 'ring' | 'slash' | 'beam' | 'lightning' | 'nova';
  angle?: number;
  points?: Array<{ x: number; y: number }>;
}

interface ArenaParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface ArenaDrop {
  x: number;
  y: number;
  kind: 'xp' | 'gold' | 'hp' | 'equip';
  value: number;
  equip?: QuestEquipItem;
  spawnAt?: number;
  arcHeight?: number;
}

interface ArenaCompanion {
  id: string;
  spriteId: string;
  nameKo: string;
  nameEn: string;
  color: string;
  x: number;
  y: number;
  facingLeft: boolean;
  isMoving: boolean;
  atkUntil: number;
  cdTimer: number;
  followAngle: number;
  independent?: boolean;
}

interface ArenaFloatingNum {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife?: number;
  isCrit?: boolean;
}

type ArenaPerfTier = 'high' | 'balanced' | 'low';

interface ArenaRenderEntry {
  y: number;
  kind: 0 | 1 | 2; // 0 = mob, 1 = companion, 2 = player
  mob?: ArenaMob;
  comp?: ArenaCompanion;
}

export interface ArenaBossCutin {
  phase: 'opening' | 'intro' | 'climax' | 'defeat';
  role: 'ally' | 'villain';
  name: string;
  title: string;
  quote: string;
  cutoutUrl: string;
  episode?: number;
}

export interface ArenaHudState {
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  xp: number;
  xpToNext: number;
  level: number;
  goldEarned: number;
  kills: number;
  timeRemainingSec: number;
  bossActive: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossCutoutUrl: string;
  bossCutin: ArenaBossCutin | null;
  actBossAct?: 1 | 2 | 3 | 4;
  actBossId?: string;
  actBossBadgeKo?: string;
  actBossBadgeEn?: string;
  actBossAccent?: string;
  actBossSecondary?: string;
  actBossSkillTagsKo?: string[];
  actBossSkillTagsEn?: string[];
  actBossEntranceSec?: number;
  actBossEntranceQuoteKo?: string;
  actBossEntranceQuoteEn?: string;
  victorySummary: ArenaResultPayload | null;
  hpPotions: number;
  mpPotions: number;
  dashCooldownPct: number;
  activeSkills: Record<string, number>;
  skillCooldowns: Record<string, number>;
  levelUpChoices: ChoiceOption[] | null;
  status: 'running' | 'victory' | 'defeat';
  animState: 'idle' | 'walk' | 'atk';
  playerSpriteId: string;
  slotAtkBuffSec: number;
  siegeWave?: 1 | 2 | 3;
  colosseumStreak?: number;
  colosseumBestStreak?: number;
  colosseumOpponentName?: string;
  colosseumScalePct?: number;
  companions: Array<{ id: string; nameKo: string; nameEn: string; color: string }>;
}

export interface ArenaProgressSnapshot {
  finalLevel: number;
  finalXp: number;
  goldEarned?: number;
  activeSkills: Record<string, number>;
  passiveSkills: Record<string, number>;
}

export interface ArenaResultPayload {
  mode: 'episode' | 'infinite_tower' | 'field_skirmish' | 'siege' | 'whimsydale' | 'colosseum';
  episode: number;
  towerFloor?: number;
  mobId?: string;
  bossNameKo?: string;
  bossNameEn?: string;
  bossCutoutUrl?: string;
  kills: number;
  goldEarned: number;
  xpEarned: number;
  finalLevel?: number;
  finalXp?: number;
  itemsEarned: QuestEquipItem[];
  runesEarned: Record<QuestRuneId, number>;
  activeSkills: Record<string, number>;
  passiveSkills: Record<string, number>;
  hpRemaining: number;
  maxHp: number;
  timeBonusSec: number;
}

// Pre-allocated beveled polygon vertex tables for zero-GC skill & projectile rendering
const BLADE_OUTER_PTS: ReadonlyArray<[number, number]> = [
  [13, -2.6],
  [13, 2.6],
  [3, 7.6],
  [-11, 5.2],
  [-6, 0],
  [-11, -5.2],
  [3, -7.6],
];
const BLADE_CORE_PTS: ReadonlyArray<[number, number]> = [
  [8.5, -1.4],
  [8.5, 1.4],
  [2.5, 3.8],
  [-4.5, 0],
  [2.5, -3.8],
];
const SLASH_SPARK_PTS: ReadonlyArray<[number, number]> = [
  [6, -1.5],
  [6, 1.5],
  [0, 4.5],
  [-6, 1.5],
  [-6, -1.5],
  [0, -4.5],
];
const ARROW_PTS: ReadonlyArray<[number, number]> = [
  [11.5, -1.8],
  [11.5, 1.8],
  [-4, 6.8],
  [-10, 0],
  [-4, -6.8],
];
const FLAME_OUTER_PTS: ReadonlyArray<[number, number]> = [
  [10.5, -2.8],
  [10.5, 2.8],
  [1, 8.2],
  [-11, 4.2],
  [-14, 0],
  [-11, -4.2],
  [1, -8.2],
];
const FLAME_CORE_PTS: ReadonlyArray<[number, number]> = [
  [7.2, -1.5],
  [7.2, 1.5],
  [1.2, 4.4],
  [-7.5, 0],
  [1.2, -4.4],
];
const LANCE_PTS: ReadonlyArray<[number, number]> = [
  [11.5, -2.2],
  [11.5, 2.2],
  [2.5, 6.6],
  [-9.5, 3.8],
  [-6.5, 0],
  [-9.5, -3.8],
  [2.5, -6.6],
];
const LANCE_CORE_PTS: ReadonlyArray<[number, number]> = [
  [8.5, -1.1],
  [8.5, 1.1],
  [2, 3.1],
  [-5.2, 0],
  [2, -3.1],
];

export class QuestArenaEngine {
  private assets: LoadedQuestAssets;
  private audio: QuestAudioManager;
  private config: ArenaBattleConfig;
  private lang: QuestLang;
  private autoPlay: boolean;
  private saveSnapshot: QuestSaveData;

  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private viewportW = 800;
  private viewportH = 600;
  private dpr = 1;

  private playerX = 0;
  private playerY = 0;
  private camX = 0;
  private camY = 0;
  private camInitialized = false;
  private autoSteerX = 0;
  private autoSteerY = 0;
  private autoStrafeAngle = 0;
  private facingFlipCooldown = 0;
  private playerFacingLeft = false;
  private playerMoving = false;
  private playerAtkUntil = 0;
  private playerAtkStartedAt = 0;
  private hp = 180;
  private maxHp = 180;
  private mp = 90;
  private maxMp = 90;
  private level = 1;
  private xp = 0;
  private xpToNext = 40;
  private xpEarned = 0;
  private goldEarned = 0;
  private kills = 0;
  private killStreakCount = 0;
  private killStreakResetAt = 0;
  private feverTimer = 0;
  private feverMaxDuration = 6.5;
  private feverCooldown = 0;
  private spellbladeTimer = 0;
  private spellbladeColor = '#fde047';
  private lastOverkillBlastAt = 0;
  private overkillQueryBuf: ArenaMob[] = [];
  private hpPotions = 3;
  private mpPotions = 3;

  private activeSkills: Record<string, number>;
  private passiveSkills: Record<string, number>;
  private skillTimers: Record<string, number> = {};
  private skillCooldowns: Record<string, number> = {};
  private primaryAtkTimer = 0;
  private primaryComboStep = 0;
  private dashCooldown = 0;
  private invincibleTimer = 0;
  private perfectDodgeWindow = 0;
  private perfectDodgeCd = 0;
  private perfectDodgeBuffTimer = 0;
  private dashAfterimages: Array<{ x: number; y: number; facingLeft: boolean; life: number; maxLife: number }> = [];
  private orbitAngle = 0;
  private elapsedSec = 0;
  private shakeTime = 0;
  private shakeDuration = 0;
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private lastHitstopAt = 0;
  private reducedMotionCached: boolean | null = null;
  public simNow = Date.now();
  public __diaCamKickX = 0;
  public __diaCamKickY = 0;
  public __diaDamageFlash = 0;
  public __diaCritFlash = 0;
  private depthVigCacheCanvas: HTMLCanvasElement | null = null;
  private depthVigCacheW = 0;
  private depthVigCacheH = 0;
  private activeBossPhase: 0 | 1 | 2 | 3 = 0;
  private bossAtmoIntensity = 0;
  public __diaGroundDecals: Array<{
    x: number;
    y: number;
    radius: number;
    kind: 'scorch' | 'frost' | 'blood_rune' | 'lightning' | 'poison';
    createdAt: number;
    duration: number;
    seed: number;
  }> = [];
  private zoom = 1.1;

  private mobs: ArenaMob[] = [];
  private projectiles: ArenaProjectile[] = [];
  private zones: ArenaZone[] = [];
  private ultMeteorRainTimer = 0;
  private ultMeteorSpawnAcc = 0;
  private ultMeteors: Array<{
    startX: number;
    startY: number;
    targetX: number;
    targetY: number;
    progress: number;
    duration: number;
    radius: number;
  }> = [];
  private effects: ArenaEffect[] = [];
  private particles: ArenaParticle[] = [];
  private drops: ArenaDrop[] = [];
  private companions: ArenaCompanion[] = [];
  private floatingNums: ArenaFloatingNum[] = [];
  private itemsEarned: QuestEquipItem[] = [];
  private runesEarned: Record<QuestRuneId, number> = {
    ember: 0,
    frost: 0,
    star: 0,
    gale: 0,
    blood: 0,
    aegis: 0,
    abyss: 0,
  };

  private bakedFloorCache = new Map<string, CanvasPattern | null>();
  private arenaSheetCache = new Map<string, { canvas: HTMLCanvasElement; fw: number; fh: number }>();
  private itemIconCache = new Map<string, HTMLImageElement>();
  private glowStampCache = new Map<string, HTMLCanvasElement>();
  private floatingTextCache = new Map<
    string,
    { canvas: HTMLCanvasElement; w: number; h: number; hw: number; hh: number }
  >();
  private shadowStamp: HTMLCanvasElement | null = null;
  private siegeCourtyardCacheCanvas: HTMLCanvasElement | null = null;
  private slotPaused = false;
  private slotAtkBuffTimer = 0;

  private cachedStats: ReturnType<typeof computeHeroTotalStats>;

  // /tower-grade Spatial Hash Grid (Zero-GC neighbor & collision queries)
  private readonly gridCellSize = 96;
  private mobGrid = new Map<number, ArenaMob[]>();
  private mobGridPool: ArenaMob[][] = [];
  private mobGridPoolUsed = 0;
  private queryBuf: ArenaMob[] = [];
  private reactionQueryBuf: ArenaMob[] = [];

  // Reusable Y-sorted render queue (eliminates per-frame closure allocations)
  private renderQueue: ArenaRenderEntry[] = [];
  private renderEntryPool: ArenaRenderEntry[] = [];

  // Adaptive performance tiering & dynamic DPR
  private emaFrameMs = 16.6;
  private perfTier: ArenaPerfTier = 'high';
  private lastPerfAdjustAt = 0;

  private timeRemainingSec: number;
  private spawnTimer = 0;
  private surgeTimer = 11.5;
  private bossSpawned = false;
  private siegeWave: 1 | 2 | 3 = 1;
  private siegeArrowTimer = 0.25;
  private siegeCannonTimer = 1.2;
  private siegeArrows: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    angle: number;
    life: number;
    maxLife: number;
    stuck: boolean;
    flaming: boolean;
  }> = [];
  private siegeCannonballs: Array<{
    startX: number;
    startY: number;
    targetX: number;
    targetY: number;
    progress: number;
    duration: number;
    radius: number;
  }> = [];
  private bossAliveSec = 0;
  private actBossEntranceSec = 0;
  private arenaRunLevel = 1;
  private pendingLevelUpPicks = 0;
  private runBonusAtkStacks = 0;
  private mythicDeathPreventCd = 0;
  private mythicStealthTimer = 0;
  private mythicStealthCd = 0;
  private victoryClearDelay = 0;
  private status: 'running' | 'victory' | 'defeat' = 'running';
  private levelUpChoices: ChoiceOption[] | null = null;
  private bossCutin: ArenaBossCutin | null = null;
  private bossCutinTimer = 0;
  private openingQuoteShown = false;
  private bossHalfQuoteShown = false;
  private elapsedBattleSec = 0;
  private pendingVictoryPayload: ArenaResultPayload | null = null;
  private victorySummary: ArenaResultPayload | null = null;
  private victoryConfirmed = false;
  private colosseumStreak = 0;
  private colosseumBestStreak = 0;
  private colosseumOpponentName = '';
  private colosseumScalePct = 100;
  private colosseumRespawnTimer = 0;

  private keysDown = new Set<string>();
  private joystickVec = { x: 0, y: 0 };
  private rafId: number | null = null;
  private lastFrameMs = 0;
  private simClockOffsetMs = 0;
  private hudAcc = 0;
  private idCounter = 1;
  private cachedKadanSkin: KadanSkinId = 'default';
  private skinUpdateListener: (() => void) | null = null;

  private onHudUpdate: (state: ArenaHudState) => void;
  private onVictory: (payload: ArenaResultPayload) => void;
  private onDefeat: (hpLost: number, progress?: ArenaProgressSnapshot) => void;

  constructor(params: {
    assets: LoadedQuestAssets;
    audio: QuestAudioManager;
    config: ArenaBattleConfig;
    save: QuestSaveData;
    lang: QuestLang;
    autoPlay: boolean;
    activeCompanionIds?: string[];
    onlinePeers?: Array<{ id: string; name: string }>;
    onHudUpdate: (state: ArenaHudState) => void;
    onVictory: (payload: ArenaResultPayload) => void;
    onDefeat: (hpLost: number, progress?: ArenaProgressSnapshot) => void;
  }) {
    this.assets = params.assets;
    void ensureArenaAssetsLoaded(this.assets, params.config?.theme?.floorTextureKey);
    this.audio = params.audio;
    this.config = params.config;
    this.cachedKadanSkin = getEquippedKadanSkin();
    if (typeof window !== 'undefined') {
      const onSkinUpdate = () => {
        this.cachedKadanSkin = getEquippedKadanSkin();
      };
      this.skinUpdateListener = onSkinUpdate;
      window.addEventListener('snshero_supply_updated', onSkinUpdate);
      window.addEventListener('storage', onSkinUpdate);
    }
    this.saveSnapshot = JSON.parse(JSON.stringify(params.save)) as QuestSaveData;
    this.lang = params.lang;
    this.autoPlay = params.autoPlay;
    this.onHudUpdate = params.onHudUpdate;
    this.onVictory = params.onVictory;
    this.onDefeat = params.onDefeat;

    // Persistent skill carryover + Episode-tiered unlocking (no Lv.1 reset every battle)
    const savedActive =
      this.saveSnapshot.activeSkills && Object.keys(this.saveSnapshot.activeSkills).length > 0
        ? { ...this.saveSnapshot.activeSkills }
        : { skill_star_slash: 1 };
    this.activeSkills = savedActive;
    this.passiveSkills = { ...(this.saveSnapshot.passiveSkills || {}) };
    this.saveSnapshot.activeSkills = { ...this.activeSkills };
    this.saveSnapshot.passiveSkills = { ...this.passiveSkills };
    this.level = Math.max(1, this.saveSnapshot.level || 1);
    this.arenaRunLevel = this.level;
    this.xp = Math.max(0, this.saveSnapshot.xp || 0);
    this.xpToNext = getQuestXpToNextLevel(this.level);
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.arenaRunLevel = this.level;
      this.xpToNext = getQuestXpToNextLevel(this.level);
    }
    this.saveSnapshot.level = this.level;
    this.saveSnapshot.xp = Math.round(this.xp);
    this.hpPotions = this.saveSnapshot.hpPotions ?? 3;
    this.mpPotions = this.saveSnapshot.mpPotions ?? 3;

    this.cachedStats = computeHeroTotalStats(this.saveSnapshot);
    const stats = this.cachedStats;
    this.maxHp = stats.maxHp;
    this.hp = stats.maxHp;
    this.maxMp = stats.maxMp;
    this.mp = stats.maxMp;
    this.timeRemainingSec = this.config.durationSec;

    this.initCompanions(params.activeCompanionIds, params.onlinePeers);
    void ensureQuestSpriteSheets(this.assets, [
      this.getPlayerSpriteId(),
      this.config.bossSpriteId,
      ...(this.config.mobPool || []),
      ...this.companions.map((c) => c.spriteId),
    ]);

    if (this.config.mode === 'colosseum') {
      const cState = loadColosseumState();
      this.colosseumStreak = cState.aiKillStreak;
      this.colosseumBestStreak = cState.bestKillStreak;
      this.playerX = 0;
      this.playerY = 110;
      this.spawnColosseumGladiator();
    } else {
      // Seed an immediate 360-degree opening pack of monsters on frame 1 (massive horde for Siege!)
      const initialCount = this.config.mode === 'siege' ? 44 : 14;
      for (let i = 0; i < initialCount; i++) {
        const ang = (i * Math.PI * 2) / initialCount + (Math.random() - 0.5) * 0.22;
        const dist =
          this.config.mode === 'siege'
            ? 210 + (i % 4) * 65
            : 250 + (i % 3) * 55;
        this.spawnWaveMob(dist, ang);
      }

      // Synchronize initial Siege phase directly from the global :30/:33/:36/:39 schedule
      // so every live player joining at any minute experiences the exact same phase!
      if (this.config.mode === 'siege') {
        const sched = getWorldSiegeSchedule(Date.now());
        this.siegeWave = sched.phase;
        this.timeRemainingSec = sched.active ? sched.phaseRemainingSec : 0;
        if (sched.phase === 3) {
          this.spawnBoss();
        }
      }
    }
  }

  private initCompanions(explicitIds?: string[], onlinePeers?: Array<{ id: string; name: string }>): void {
    if (this.config.mode === 'colosseum') {
      this.companions = [];
      return;
    }
    const selectedHero = this.saveSnapshot.selectedHero || 'kadan';
    const highestStage = Math.max(
      this.config.episode || 1,
      this.saveSnapshot.highestUnlockedStage || 1,
      this.saveSnapshot.currentStage || 1,
    );
    const catalog: Array<{
      id: 'celia' | 'ignis' | 'grimli';
      spriteId: string;
      nameKo: string;
      nameEn: string;
      color: string;
      unlockStage: number;
      angle: number;
    }> = [
      { id: 'grimli', spriteId: 'companion_grimli', nameKo: '그림리', nameEn: 'Grimli', color: '#facc15', unlockStage: 4, angle: Math.PI * 0.78 },
      { id: 'celia', spriteId: 'companion_celia', nameKo: '실리아', nameEn: 'Celia', color: '#34d399', unlockStage: 9, angle: -Math.PI * 0.72 },
      { id: 'ignis', spriteId: 'companion_ignis', nameKo: '이그니스', nameEn: 'Ignis', color: '#fb923c', unlockStage: 13, angle: Math.PI * 0.22 },
    ];

    const chosen = new Set<'celia' | 'ignis' | 'grimli'>();
    if (this.config.mode === 'siege') {
      // In Siege mode, all core AI heroes rally alongside Kadan!
      for (const c of catalog) {
        if (c.id !== selectedHero) chosen.add(c.id);
      }
    } else if (explicitIds && explicitIds.length > 0) {
      for (const raw of explicitIds) {
        if (raw === 'celia' || raw === 'ignis' || raw === 'grimli') {
          if (raw !== selectedHero) chosen.add(raw);
        }
      }
    }
    if (chosen.size === 0) {
      for (const c of catalog) {
        if (c.id === selectedHero) continue;
        if (this.config.mode === 'infinite_tower' || highestStage >= c.unlockStage) {
          chosen.add(c.id);
        }
      }
    }

    const list: ArenaCompanion[] = catalog
      .filter((c) => chosen.has(c.id))
      .map((c, idx) => ({
        id: c.id,
        spriteId: c.spriteId,
        nameKo: c.nameKo,
        nameEn: c.nameEn,
        color: c.color,
        x: Math.cos(c.angle) * 62,
        y: Math.sin(c.angle) * 62,
        facingLeft: false,
        isMoving: false,
        atkUntil: 0,
        cdTimer: 0.4 + idx * 0.45,
        followAngle: c.angle,
      }));

    // In Siege mode, deploy 10 independent Kadan AI siege fighters scattered across the courtyard + live online peers!
    if (this.config.mode === 'siege') {
      const siegeList: ArenaCompanion[] = [];
      const kadanArmors = [
        'goldenarmor',
        'platearmor',
        'redarmor',
        'mailarmor',
        'leatherarmor',
        'goldenarmor',
        'platearmor',
        'redarmor',
        'mailarmor',
        'clotharmor',
      ];
      const kadanColors = [
        '#facc15',
        '#38bdf8',
        '#fb923c',
        '#34d399',
        '#a78bfa',
        '#f472b6',
        '#60a5fa',
        '#fbbf24',
        '#4ade80',
        '#e879f9',
      ];
      const siegeHeroes = [
        { spriteId: 'aleksandar', nameKo: '기사단장 발렌', nameEn: 'Knight Vallen', color: '#facc15' },
        { spriteId: 'npc_sylphid', nameKo: '마도사 루나', nameEn: 'Archmage Luna', color: '#38bdf8' },
        { spriteId: 'companion_grimli', nameKo: '광전사 토르', nameEn: 'Berserker Thor', color: '#fb923c' },
      ];
      void ensureQuestSpriteSheets(
        this.assets,
        ['aleksandar', 'npc_sylphid', 'companion_grimli', 'companion_celia', 'kaze'],
      );
      for (let i = 0; i < siegeHeroes.length; i++) {
        const sh = siegeHeroes[i];
        const ang = (i * Math.PI * 2) / siegeHeroes.length;
        const radius = 135 + (i % 3) * 48;
        siegeList.push({
          id: `siege_kadan_${i + 1}`,
          spriteId: sh.spriteId,
          nameKo: sh.nameKo,
          nameEn: sh.nameEn,
          color: sh.color,
          x: Math.cos(ang) * radius,
          y: Math.sin(ang) * radius,
          facingLeft: Math.cos(ang) < 0,
          isMoving: false,
          atkUntil: 0,
          cdTimer: 0.4 + (i % 3) * 0.25,
          followAngle: ang,
          independent: true,
        });
      }

      const peers = (onlinePeers || []).slice(0, 2);
      const peerSprites = ['companion_celia', 'kaze', 'gawain', 'companion_ignis'];
      peers.forEach((peer, idx) => {
        const ang = (idx * Math.PI * 2) / Math.max(1, peers.length) + 0.35;
        siegeList.push({
          id: `peer:${peer.id}`,
          spriteId: peerSprites[idx % peerSprites.length],
          nameKo: peer.name,
          nameEn: peer.name,
          color: '#22c55e',
          x: Math.cos(ang) * 165,
          y: Math.sin(ang) * 165,
          facingLeft: false,
          isMoving: false,
          atkUntil: 0,
          cdTimer: 0.3 + idx * 0.2,
          followAngle: ang,
          independent: true,
        });
      });

      this.companions = siegeList;
      return;
    }

    this.companions = list;
  }

  private getPlayerSpriteId(): string {
    const heroId = this.saveSnapshot.selectedHero || 'kadan';
    if (heroId === 'kadan' && this.cachedKadanSkin === 'alexander') {
      return 'aleksandar';
    }
    if (this.config.mode === 'siege') {
      return this.saveSnapshot.armor || 'goldenarmor';
    }
    const activeEp =
      this.config.mode === 'infinite_tower'
        ? this.saveSnapshot.currentStage || this.config.episode
        : this.config.episode || this.saveSnapshot.currentStage;
    if (activeEp === 1) return 'aleksandar';
    if (activeEp === 2) return 'hercul_spar';
    if (activeEp === 3) return 'gawain';
    const heroDef = getQuestHeroDef(heroId);
    return heroDef.spriteOverride || this.saveSnapshot.armor || 'clotharmor';
  }

  private triggerPlayerAtkAnim(now: number, baseDurationMs: number): void {
    const smeta = this.assets.sheetsMeta[this.getPlayerSpriteId()];
    const dur = smeta && smeta.atkFrames >= 6 ? Math.max(baseDurationMs, 416) : baseDurationMs;
    this.playerAtkStartedAt = now;
    this.playerAtkUntil = now + dur;
  }

  private getPlayerAnimState(now: number): 'idle' | 'walk' | 'atk' {
    if (now < this.playerAtkUntil) return 'atk';
    if (this.playerMoving) return 'walk';
    return 'idle';
  }

  public attachCanvas(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.ctx =
      canvas.getContext('2d', { alpha: false, desynchronized: true }) ||
      canvas.getContext('2d');
    this.resize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight);
    if (this.rafId === null) {
      this.lastFrameMs = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    }
    this.emitHud();
  }

  public detach(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.bakedFloorCache.clear();
    this.arenaSheetCache.clear();
    this.glowStampCache.clear();
    this.floatingTextCache.clear();
    this.shadowStamp = null;
    this.siegeCourtyardCacheCanvas = null;
    this.mobGrid.clear();
    this.renderQueue.length = 0;
    if (typeof window !== 'undefined' && this.skinUpdateListener) {
      window.removeEventListener('snshero_supply_updated', this.skinUpdateListener);
      window.removeEventListener('storage', this.skinUpdateListener);
      this.skinUpdateListener = null;
    }
    this.canvas = null;
    this.ctx = null;
  }

  public resize(w: number, h: number): void {
    const actualW = this.canvas?.clientWidth || w;
    const actualH = this.canvas?.clientHeight || h;
    this.viewportW = Math.max(300, actualW);
    this.viewportH = Math.max(300, actualH);
    this.applyTargetDpr();
  }

  private getTargetDpr(): number {
    const raw = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const isCompact = this.viewportW < 640;
    if (this.perfTier === 'low') return 1;
    if (this.perfTier === 'balanced') return Math.min(raw, isCompact ? 1.15 : 1.25);
    return Math.min(raw, 1.5);
  }

  private applyTargetDpr(): void {
    const target = this.getTargetDpr();
    this.dpr = target;
    if (this.canvas) {
      const nextW = Math.round(this.viewportW * this.dpr);
      const nextH = Math.round(this.viewportH * this.dpr);
      if (this.canvas.width !== nextW || this.canvas.height !== nextH) {
        this.canvas.width = nextW;
        this.canvas.height = nextH;
      }
    }
  }

  private refreshCachedStats(): void {
    const computed = computeHeroTotalStats(this.saveSnapshot);
    if (this.runBonusAtkStacks > 0) {
      computed.attackPower = Math.round(computed.attackPower * (1 + this.runBonusAtkStacks * 0.08));
    }
    this.cachedStats = computed;
  }

  public setAutoPlay(enabled: boolean): void {
    this.autoPlay = enabled;
  }

  public getZoom(): number {
    return this.zoom;
  }

  public hasBlockingModal(): boolean {
    return Boolean(this.levelUpChoices || this.victorySummary || this.slotPaused);
  }

  public setSlotPaused(paused: boolean): void {
    this.slotPaused = paused;
    if (!paused) {
      this.lastFrameMs = performance.now();
    }
    this.emitHud();
  }

  private getUltimateDamage(
    mob: ArenaMob,
    baseAtkMult: number,
    normalHpPct: number,
    bossHpPct: number,
    minDmg = 120,
  ): number {
    const reinc = Math.max(0, Math.floor(this.saveSnapshot?.reincarnation || 0));
    const reincMult = reinc === 0 ? 1 : Math.pow(3.0, reinc);
    const atkScaled = Math.round(this.cachedStats.attackPower * baseAtkMult * reincMult);
    const hpScaled = Math.round(mob.maxHp * (mob.isBoss ? bossHpPct : normalHpPct));
    return Math.max(minDmg, atkScaled, hpScaled);
  }

  private isPlayerInsideDragonShield(): boolean {
    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i];
      if (z.kind !== 'dragon_shield' || z.life <= 0) continue;
      const dx = this.playerX - z.x;
      const dy = this.playerY - z.y;
      if (dx * dx + dy * dy <= z.radius * z.radius) return true;
    }
    return false;
  }

  public applySlotOutcome(outcome: TowerSlotOutcomeId): void {
    if (this.status !== 'running') return;
    const stats = this.cachedStats;
    const now = Date.now();
    const alive = this.mobs.filter((m) => m.hp > 0);

    if (outcome === 'kadan_ice') {
      // Kadan — Dragon's Breath: Plants shield in the ground -> 3s Barrier Circle granting invulnerability inside! (AAA-033)
      this.audio.play('achievement');
      this.audio?.playCombatFoley('skill_frost', 0.96);
      this.triggerHitstop(0.036, 120);
      this.triggerShake(6.5, 0.32, true);
      this.pulseMobileHaptic(20);
      const shieldRadius = 185;
      this.pushGroundDecal(this.playerX, this.playerY, shieldRadius * 0.65, 'frost', 6500);
      this.effects.push(
        { x: this.playerX, y: this.playerY, radius: shieldRadius + 30, color: '#38bdf8', life: 0.44, maxLife: 0.44, kind: 'ring' },
        { x: this.playerX, y: this.playerY, radius: shieldRadius * 0.62, color: '#fde047', life: 0.34, maxLife: 0.34, kind: 'ring' },
      );
      this.zones.push({
        x: this.playerX,
        y: this.playerY,
        radius: shieldRadius,
        kind: 'dragon_shield',
        life: 3.0,
        maxLife: 3.0,
        tickAcc: 0,
      });
      this.spawnParticles(this.playerX, this.playerY, '#38bdf8', 22);
      this.spawnParticles(this.playerX, this.playerY, '#fde047', 14);
      this.floatingNums.push({
        x: this.playerX,
        y: this.playerY - 46,
        text: this.lang === 'ko' ? '카단 · 용의 숨결 (3초 무적 보호막)' : "KADAN · DRAGON'S BREATH (3s IMMUNE)",
        color: '#7dd3fc',
        life: 1.5,
        isCrit: true,
      });
      // Initial shield-plant shockwave knocks back nearby enemies + Frost elemental reaction & high stagger
      for (const m of alive) {
        const dx = m.x - this.playerX;
        const dy = m.y - this.playerY;
        const d = Math.hypot(dx, dy);
        if (d <= shieldRadius + 40) {
          const push = m.isBoss ? 22 : 68;
          if (d > 1) {
            m.x += (dx / d) * push;
            m.y += (dy / d) * push;
          }
          const dmg = this.getUltimateDamage(m, 2.2, 0.35, 0.10, 60);
          this.damageMob(m, dmg, stats, now, 32);
          if (m.hp > 0) this.applyElementalEffect(m, 'frost', dmg, stats, now);
          if (this.status !== 'running') break;
        }
      }
    } else if (outcome === 'silia_wind') {
      // Silia — Song of the Wind: Summons a 3s Emerald Tailwind circle that regenerates HP inside! (AAA-033)
      this.audio.play('heal');
      this.audio?.playCombatFoley('skill_astral', 0.92);
      this.triggerHitstop(0.032, 120);
      this.triggerShake(4.0, 0.22, true);
      this.pulseMobileHaptic(16);
      const windRadius = 205;
      this.effects.push(
        { x: this.playerX, y: this.playerY, radius: windRadius + 24, color: '#4ade80', life: 0.44, maxLife: 0.44, kind: 'ring' },
        { x: this.playerX, y: this.playerY, radius: windRadius * 0.65, color: '#a7f3d0', life: 0.34, maxLife: 0.34, kind: 'ring' },
      );
      this.zones.push({
        x: this.playerX,
        y: this.playerY,
        radius: windRadius,
        kind: 'wind_song',
        life: 3.0,
        maxLife: 3.0,
        tickAcc: 0.25, // trigger first heal tick quickly
      });
      this.spawnParticles(this.playerX, this.playerY, '#4ade80', 26);
      this.spawnParticles(this.playerX, this.playerY, '#a7f3d0', 14);
      this.floatingNums.push({
        x: this.playerX,
        y: this.playerY - 46,
        text: this.lang === 'ko' ? '실리아 · 바람의 노래 (3초 체력재생)' : 'CELIA · SONG OF THE WIND (3s REGEN)',
        color: '#4ade80',
        life: 1.5,
        isCrit: true,
      });
      // Gentle gale pushes nearby foes slightly back + Astral defense shred & reaction
      for (const m of alive) {
        const dx = m.x - this.playerX;
        const dy = m.y - this.playerY;
        const d = Math.hypot(dx, dy);
        if (d <= windRadius + 30) {
          const push = m.isBoss ? 14 : 44;
          if (d > 1) {
            m.x += (dx / d) * push;
            m.y += (dy / d) * push;
          }
          const dmg = this.getUltimateDamage(m, 1.8, 0.28, 0.08, 45);
          this.damageMob(m, dmg, stats, now, 24);
          if (m.hp > 0) this.applyElementalEffect(m, 'astral', dmg, stats, now);
          if (this.status !== 'running') break;
        }
      }
    } else if (outcome === 'ignis_flame') {
      // Ignis — Meteor Summon: Calls random meteors for 3s; each crater burns enemies for 3s! (AAA-033)
      this.audio.play('achievement');
      this.audio?.playCombatFoley('skill_flame', 0.96);
      this.triggerHitstop(0.036, 120);
      this.triggerShake(7.5, 0.35, true);
      this.pulseMobileHaptic(22);
      this.ultMeteorRainTimer = 3.0;
      this.ultMeteorSpawnAcc = 0.28; // spawn first meteor immediately
      this.effects.push(
        { x: this.playerX, y: this.playerY, radius: 150, color: '#fb923c', life: 0.42, maxLife: 0.42, kind: 'ring' },
        { x: this.playerX, y: this.playerY, radius: 95, color: '#fde047', life: 0.32, maxLife: 0.32, kind: 'ring' },
      );
      this.spawnParticles(this.playerX, this.playerY, '#fb923c', 22);
      this.floatingNums.push({
        x: this.playerX,
        y: this.playerY - 46,
        text: this.lang === 'ko' ? '이그니스 · 운석 소환 (3초 화염 운석)' : 'IGNIS · METEOR SUMMON (3s BURN)',
        color: '#fb923c',
        life: 1.5,
        isCrit: true,
      });
    } else if (outcome === 'grimli_whirl') {
      // Grimli — Earthquake Slam: Hammer slams ground -> 3s Earthquake zone slowing enemies for 3s! (AAA-033)
      this.audio.play('achievement');
      this.audio?.playCombatFoley('stagger_break', 0.95);
      this.triggerHitstop(0.048, 120);
      this.triggerShake(10.5, 0.45, true);
      this.pulseMobileHaptic(28);
      const quakeRadius = 230;
      this.pushGroundDecal(this.playerX, this.playerY, quakeRadius * 0.72, 'scorch', 6500);
      this.effects.push(
        { x: this.playerX, y: this.playerY, radius: quakeRadius + 20, color: '#f59e0b', life: 0.48, maxLife: 0.48, kind: 'ring' },
        { x: this.playerX, y: this.playerY, radius: quakeRadius * 0.6, color: '#fef3c7', life: 0.34, maxLife: 0.34, kind: 'ring' },
      );
      this.zones.push({
        x: this.playerX,
        y: this.playerY,
        radius: quakeRadius,
        kind: 'quake_slam',
        life: 3.0,
        maxLife: 3.0,
        tickAcc: 0.25,
      });
      this.spawnParticles(this.playerX, this.playerY, '#f59e0b', 28);
      this.spawnParticles(this.playerX, this.playerY, '#d6d3d1', 16);
      this.floatingNums.push({
        x: this.playerX,
        y: this.playerY - 46,
        text: this.lang === 'ko' ? '그림리 · 지면강타 (3초 지진 & 둔화)' : 'GRIMLI · EARTHQUAKE SLAM (3s SLOW)',
        color: '#fbbf24',
        life: 1.5,
        isCrit: true,
      });
      for (const m of alive) {
        const dx = m.x - this.playerX;
        const dy = m.y - this.playerY;
        if (dx * dx + dy * dy <= (quakeRadius + 24) * (quakeRadius + 24)) {
          const dmg = this.getUltimateDamage(m, 3.2, 0.52, 0.16, 95);
          m.slowTimer = Math.max(m.slowTimer || 0, 3.0);
          m.chillUntil = Math.max(m.chillUntil, now + 3000);
          this.spawnParticles(m.x, m.y, '#fbbf24', 5);
          this.damageMob(m, dmg, stats, now, 44);
          if (m.hp > 0) this.applyElementalEffect(m, 'frost', dmg, stats, now);
          if (this.status !== 'running') break;
        }
      }
    } else if (outcome === 'heal_potion') {
      const heal = Math.max(40, Math.round(this.maxHp * 0.35));
      this.hp = Math.min(this.maxHp, this.hp + heal);
      this.audio.play('heal');
      this.spawnParticles(this.playerX, this.playerY, '#4ade80', 16);
      this.effects.push({ x: this.playerX, y: this.playerY, radius: 68, color: '#4ade80', life: 0.4, maxLife: 0.4, kind: 'ring' });
      this.floatingNums.push({ x: this.playerX, y: this.playerY - 36, text: `+${heal} HP`, color: '#4ade80', life: 1.1, isCrit: true });
    } else if (outcome === 'atk_surge') {
      this.slotAtkBuffTimer = 10;
      this.audio.play('achievement');
      this.triggerShake(8.0, 0.35, true);
      this.spawnParticles(this.playerX, this.playerY, '#facc15', 22);
      this.effects.push({ x: this.playerX, y: this.playerY, radius: 160, color: '#facc15', life: 0.5, maxLife: 0.5, kind: 'ring' });
      this.floatingNums.push({
        x: this.playerX,
        y: this.playerY - 38,
        text: this.lang === 'ko' ? '공격력 +45% (10초)!' : 'ATK +45% (10s)!',
        color: '#fde047',
        life: 1.25,
        isCrit: true,
      });
    }
    this.emitHud();
  }

  public castHeroUltimate(): { ok: boolean; kind: 'kadan_ice' | 'silia_wind' | 'ignis_flame' | 'grimli_whirl' } {
    const hero = this.saveSnapshot?.selectedHero || 'kadan';
    const kind: 'kadan_ice' | 'silia_wind' | 'ignis_flame' | 'grimli_whirl' =
      hero === 'celia'
        ? 'silia_wind'
        : hero === 'ignis'
          ? 'ignis_flame'
          : hero === 'grimli'
            ? 'grimli_whirl'
            : 'kadan_ice';
    if (this.status !== 'running') return { ok: false, kind };
    this.applySlotOutcome(kind);
    return { ok: true, kind };
  }

  public setZoom(nextZoom: number): void {
    this.zoom = Math.max(0.75, Math.min(2.2, Number(nextZoom.toFixed(2))));
    this.emitHud();
  }

  public setKeyDown(code: string, down: boolean): void {
    if (down) this.keysDown.add(code);
    else this.keysDown.delete(code);
  }

  public setJoystickVector(dx: number, dy: number): void {
    this.joystickVec.x = dx;
    this.joystickVec.y = dy;
  }

  public useHpPotion(): void {
    if (this.status !== 'running' || this.hpPotions <= 0 || this.hp >= this.maxHp) return;
    this.hpPotions -= 1;
    const heal = Math.max(35, Math.round(this.maxHp * 0.45));
    this.hp = Math.min(this.maxHp, this.hp + heal);
    this.audio?.playCombatFoley('potion');
    this.spawnParticles(this.playerX, this.playerY, '#4ade80', 10);
    this.floatingNums.push({ x: this.playerX, y: this.playerY - 26, text: `+${heal} HP`, color: '#4ade80', life: 0.9 });
    this.emitHud();
  }

  public useMpPotion(): void {
    if (this.status !== 'running' || this.mpPotions <= 0 || this.mp >= this.maxMp) return;
    this.mpPotions -= 1;
    const restore = Math.max(25, Math.round(this.maxMp * 0.5));
    this.mp = Math.min(this.maxMp, this.mp + restore);
    this.audio?.playCombatFoley('potion');
    this.spawnParticles(this.playerX, this.playerY, '#38bdf8', 10);
    this.floatingNums.push({ x: this.playerX, y: this.playerY - 26, text: `+${restore} MP`, color: '#38bdf8', life: 0.9 });
    this.emitHud();
  }

  private getDashCooldownDuration(): number {
    return getEquippedMythicEffects(this.saveSnapshot).has('enigma_dash_1s') ? 1.0 : 2.4;
  }

  public triggerDash(): void {
    if (this.status !== 'running' || this.dashCooldown > 0) return;
    this.dashCooldown = this.getDashCooldownDuration();
    this.invincibleTimer = Math.max(this.invincibleTimer, 0.45);
    this.perfectDodgeWindow = 0.28;

    // 8-way directional dash: keyboard -> joystick -> autoSteer -> facing fallback
    let dx = 0;
    let dy = 0;
    if (this.keysDown.has('ArrowLeft') || this.keysDown.has('KeyA')) dx -= 1;
    if (this.keysDown.has('ArrowRight') || this.keysDown.has('KeyD')) dx += 1;
    if (this.keysDown.has('ArrowUp') || this.keysDown.has('KeyW')) dy -= 1;
    if (this.keysDown.has('ArrowDown') || this.keysDown.has('KeyS')) dy += 1;
    if (dx === 0 && dy === 0 && Math.hypot(this.joystickVec.x, this.joystickVec.y) > 0.12) {
      dx = this.joystickVec.x;
      dy = this.joystickVec.y;
    }
    if (dx === 0 && dy === 0 && Math.hypot(this.autoSteerX, this.autoSteerY) > 0.15) {
      dx = this.autoSteerX;
      dy = this.autoSteerY;
    }
    const mag = Math.hypot(dx, dy);
    if (mag > 0.01) {
      dx /= mag;
      dy /= mag;
    } else {
      dx = this.playerFacingLeft ? -1 : 1;
      dy = 0;
    }
    if (Math.abs(dx) > 0.2) {
      this.playerFacingLeft = dx < 0;
    }

    const startX = this.playerX;
    const startY = this.playerY;
    this.playerX += dx * 108;
    this.playerY += dy * 108;
    if (this.config.mode === 'colosseum') {
      const maxR = COLOSSEUM_ARENA_RADIUS - 26;
      const distC = Math.hypot(this.playerX, this.playerY);
      if (distC > maxR && distC > 0.01) {
        this.playerX = (this.playerX / distC) * maxR;
        this.playerY = (this.playerY / distC) * maxR;
      }
    }

    // Translucent 4-step dash afterimages (Zero-clutter, capped at 8, reduced-motion aware)
    if (!this.isReducedMotion() && this.perfTier !== 'low') {
      const ghostSteps = 4;
      for (let i = 0; i < ghostSteps; i++) {
        const t = i / ghostSteps;
        const life = 0.24 - i * 0.032;
        if (this.dashAfterimages.length >= 8) this.dashAfterimages.shift();
        this.dashAfterimages.push({
          x: startX + (this.playerX - startX) * t,
          y: startY + (this.playerY - startY) * t,
          facingLeft: this.playerFacingLeft,
          life,
          maxLife: 0.24,
        });
      }
    }

    this.audio?.playCombatFoley('dash');
    this.spawnParticles(startX, startY, '#34d399', 8);
    this.spawnParticles(this.playerX, this.playerY, '#34d399', 12);
    this.effects.push({ x: this.playerX, y: this.playerY, radius: 54, color: '#34d399', life: 0.35, maxLife: 0.35, kind: 'ring' });

    // Immediate perfect-dodge check when escaping an imminent boss telegraph or grazing an enemy projectile
    if (this.perfectDodgeCd <= 0) {
      let threatX: number | null = null;
      let threatY: number | null = null;
      for (let i = 0; i < this.zones.length; i++) {
        const z = this.zones[i];
        if (z.kind !== 'boss_telegraph' || z.detonated || z.life > 0.55) continue;
        const wasInside = Math.hypot(startX - z.x, startY - z.y) <= z.radius + 24;
        const isSafeNow = Math.hypot(this.playerX - z.x, this.playerY - z.y) > z.radius + 8;
        if (wasInside && isSafeNow) {
          threatX = z.x;
          threatY = z.y;
          break;
        }
      }
      if (threatX === null) {
        const midX = (startX + this.playerX) * 0.5;
        const midY = (startY + this.playerY) * 0.5;
        for (let i = 0; i < this.projectiles.length; i++) {
          const p = this.projectiles[i];
          if (!p.fromEnemy || p.life <= 0) continue;
          const grazeR = p.radius + 36;
          if (
            Math.hypot(p.x - startX, p.y - startY) <= grazeR ||
            Math.hypot(p.x - midX, p.y - midY) <= grazeR
          ) {
            threatX = p.x;
            threatY = p.y;
            break;
          }
        }
      }
      if (threatX !== null && threatY !== null) {
        this.triggerPerfectDodge(threatX, threatY, this.simNow || Date.now());
      }
    }

    // AAA-013: Hero-Unique Elemental Dash-Strike & Dash-Through Wake
    if (this.status === 'running') {
      const dashNow = this.simNow || Date.now();
      const dashStats = this.cachedStats;
      const heroId = this.saveSnapshot.selectedHero || 'kadan';
      const dashMidX = (startX + this.playerX) * 0.5;
      const dashMidY = (startY + this.playerY) * 0.5;
      const dashAng = Math.atan2(dy, dx);
      let dashHits = 0;

      if (heroId === 'celia') {
        // Celia: Gale Backstep Volley (2 rapid wind arrows toward nearest mob)
        const target = this.findNearestMob();
        const aimAng = target ? Math.atan2(target.y - startY, target.x - startX) : dashAng + Math.PI;
        const arrowDmg = Math.max(1, Math.round(dashStats.attackPower * 0.78));
        for (const spread of [-0.14, 0.14]) {
          const a = aimAng + spread;
          this.projectiles.push({
            x: startX,
            y: startY,
            vx: Math.cos(a) * 520,
            vy: Math.sin(a) * 520,
            dmg: arrowDmg,
            radius: 9,
            color: '#34d399',
            life: 1.05,
            pierce: 2,
            staggerPower: 16,
            element: 'lightning',
            shape: 'arrow',
            canExecute: true,
          });
        }
        this.triggerCamKick(dx, dy, 2.2);
      } else if (heroId === 'grimli') {
        // Grimli: Ironquake Slam at dash landing point
        const slamR = 80;
        const slamDmg = Math.max(1, Math.round(dashStats.attackPower * 1.25));
        this.effects.push({
          x: this.playerX,
          y: this.playerY,
          radius: slamR,
          color: '#f59e0b',
          life: 0.34,
          maxLife: 0.34,
          kind: 'ring',
        });
        this.pushGroundDecal(this.playerX, this.playerY, 44, 'scorch', 4200);
        this.spawnParticles(this.playerX, this.playerY, '#fbbf24', 10);
        const nearby = this.queryMobsInRadius(this.playerX, this.playerY, slamR + 36, this.queryBuf);
        for (let i = 0; i < nearby.length; i++) {
          const m = nearby[i];
          if (m.hp <= 0) continue;
          const mdx = m.x - this.playerX;
          const mdy = m.y - this.playerY;
          const lim = slamR + m.radius;
          if (mdx * mdx + mdy * mdy <= lim * lim) {
            this.damageMob(m, slamDmg, dashStats, dashNow, 26, true);
            dashHits += 1;
            if (this.status !== 'running') break;
          }
        }
      } else if (heroId === 'ignis') {
        // Ignis: Blazing Wake crater & burn damage along dash path
        const wakeR = 66;
        const wakeDmg = Math.max(1, Math.round(dashStats.attackPower * 1.15));
        this.zones.push({
          x: dashMidX,
          y: dashMidY,
          radius: wakeR,
          kind: 'meteor_crater',
          life: 1.35,
          maxLife: 1.35,
        });
        this.pushGroundDecal(dashMidX, dashMidY, 42, 'scorch', 4800);
        this.spawnParticles(dashMidX, dashMidY, '#fb923c', 12);
        this.audio?.playCombatFoley('skill_flame', 1.12);
        const nearby = this.queryMobsInRadius(dashMidX, dashMidY, wakeR + 46, this.queryBuf);
        for (let i = 0; i < nearby.length; i++) {
          const m = nearby[i];
          if (m.hp <= 0) continue;
          const mdx = m.x - dashMidX;
          const mdy = m.y - dashMidY;
          const lim = wakeR + m.radius;
          if (mdx * mdx + mdy * mdy <= lim * lim) {
            this.damageMob(m, wakeDmg, dashStats, dashNow, 22, true);
            if (this.status !== 'running') break;
            if (m.hp > 0) this.applyElementalEffect(m, 'flame', wakeDmg, dashStats, dashNow);
            dashHits += 1;
            if (this.status !== 'running') break;
          }
        }
      } else {
        // Kadan (default): Aegis Charge — piercing dash-through cleave along dash segment
        const segX = this.playerX - startX;
        const segY = this.playerY - startY;
        const segLenSq = Math.max(1, segX * segX + segY * segY);
        const chargeDmg = Math.max(1, Math.round(dashStats.attackPower * 1.15));
        const nearby = this.queryMobsInRadius(dashMidX, dashMidY, 108, this.queryBuf);
        for (let i = 0; i < nearby.length; i++) {
          const m = nearby[i];
          if (m.hp <= 0) continue;
          const projT = Math.max(0, Math.min(1, ((m.x - startX) * segX + (m.y - startY) * segY) / segLenSq));
          const closestX = startX + segX * projT;
          const closestY = startY + segY * projT;
          const distToSeg = Math.hypot(m.x - closestX, m.y - closestY);
          if (distToSeg <= m.radius + 36) {
            this.damageMob(m, chargeDmg, dashStats, dashNow, 26, true);
            if (this.status !== 'running') break;
            if (m.hp > 0) this.applyElementalEffect(m, 'astral', chargeDmg, dashStats, dashNow);
            dashHits += 1;
            if (this.status !== 'running') break;
            if (!m.isBoss && m.hp > 0) {
              m.x += dx * 16;
              m.y += dy * 16;
              if (this.config.mode === 'colosseum') {
                const cd = Math.hypot(m.x, m.y);
                if (cd > COLOSSEUM_ARENA_RADIUS - 24) {
                  const sc = (COLOSSEUM_ARENA_RADIUS - 24) / cd;
                  m.x *= sc;
                  m.y *= sc;
                }
              }
            }
          }
        }
        if (dashHits > 0) {
          this.effects.push({
            x: dashMidX,
            y: dashMidY,
            radius: 68,
            color: '#fde047',
            life: 0.24,
            maxLife: 0.24,
            kind: 'slash',
            angle: dashAng,
          });
        }
      }

      if (dashHits > 0 && this.status === 'running') {
        this.audio?.playCombatFoley('slash', 1.16);
        this.triggerHitstop(0.016, 200);
        this.triggerCamKick(dx, dy, 2.8);
        this.pulseMobileHaptic(12);
      }
    }

    this.emitHud();
  }

  private triggerPerfectDodge(threatX: number, threatY: number, _now: number): void {
    if (this.perfectDodgeCd > 0 || this.status !== 'running') return;
    this.perfectDodgeWindow = 0;
    this.perfectDodgeCd = 2.4;
    this.perfectDodgeBuffTimer = 3.5;
    this.dashCooldown = Math.max(0.4, this.dashCooldown - 1.0);
    this.mp = Math.min(this.maxMp, this.mp + 18);

    this.audio?.playCombatFoley('parry', 1.12);
    this.triggerHitstop(0.036, 160);
    this.triggerShake(2.8, 0.14);
    this.pulseMobileHaptic(18);
    this.__diaCritFlash = Math.max(this.__diaCritFlash, 0.45);

    this.effects.push({
      x: this.playerX,
      y: this.playerY,
      radius: 96,
      color: '#38bdf8',
      life: 0.38,
      maxLife: 0.38,
      kind: 'ring',
    });
    this.spawnParticles(this.playerX, this.playerY, '#38bdf8', 14);
    this.spawnParticles(this.playerX, this.playerY, '#fde047', 8);
    this.floatingNums.push({
      x: this.playerX,
      y: this.playerY - 46,
      text: this.lang === 'ko' ? '저스트 회피! 반격 +30%' : 'PERFECT DODGE! COUNTER +30%',
      color: '#7dd3fc',
      life: 1.15,
      maxLife: 1.15,
      isCrit: true,
    });

    // Auto-fire a fast Starlight Counter-Crescent toward the nearest alive boss/mob (or threat origin)
    let targetX = threatX;
    let targetY = threatY;
    let bestScore = Infinity;
    for (let i = 0; i < this.mobs.length; i++) {
      const m = this.mobs[i];
      if (m.hp <= 0) continue;
      const d = Math.hypot(m.x - this.playerX, m.y - this.playerY);
      const score = m.isBoss ? d * 0.55 : d;
      if (score < bestScore) {
        bestScore = score;
        targetX = m.x;
        targetY = m.y;
      }
    }
    const ang = Math.atan2(targetY - this.playerY, targetX - this.playerX);
    this.projectiles.push({
      x: this.playerX,
      y: this.playerY,
      vx: Math.cos(ang) * 560,
      vy: Math.sin(ang) * 560,
      dmg: Math.max(12, Math.round(this.cachedStats.attackPower * 1.85)),
      radius: 14,
      color: '#7dd3fc',
      life: 1.35,
      pierce: 3,
      fromEnemy: false,
      staggerPower: 42,
      shape: 'blade',
    });
  }

  public castSkillManual(skillId: string): void {
    if (this.status !== 'running') return;
    const sk = QUEST_ACTIVE_SKILLS.find((s) => s.id === skillId);
    if (!sk || (this.activeSkills[skillId] || 0) <= 0) return;
    if ((this.skillTimers[skillId] || 0) > 0 || this.mp < sk.mpCost) return;
    this.fireActiveSkill(sk.id);
    this.emitHud();
  }

  public getProgressSnapshot(): ArenaProgressSnapshot {
    if (this.config.mode === 'colosseum') {
      this.collectAllRemainingDrops();
    }
    return {
      finalLevel: Math.max(1, this.level),
      finalXp: Math.max(0, Math.round(this.xp)),
      goldEarned: this.config.mode === 'colosseum' ? Math.round(this.goldEarned) : undefined,
      activeSkills: { ...this.activeSkills },
      passiveSkills: { ...this.passiveSkills },
    };
  }

  public selectLevelUpOption(optionId: string): void {
    this.resolveLevelUpChoice(optionId);
  }

  private openNextLevelUpChoice(): void {
    const choices = pickLevelUpSkillChoices(
      this.activeSkills,
      this.passiveSkills,
      3,
      this.arenaRunLevel,
      this.config.episode,
    );
    if (choices.length > 0) {
      this.levelUpChoices = choices;
      this.audio.play('achievement');
      this.emitHud();
    }
  }

  public resolveLevelUpChoice(optionId: string): void {
    if (!this.levelUpChoices) return;
    const prevSynergies = getActiveSkillSynergies(this.activeSkills, this.passiveSkills);
    const prevSynergyIds = new Set(prevSynergies.map((s) => s.id));
    const prevAwakenedIds = new Set(
      prevSynergies
        .filter((s) => isSynergyAwakened(s, this.activeSkills, this.passiveSkills))
        .map((s) => s.id),
    );
    if (optionId.startsWith('active:')) {
      const id = optionId.slice('active:'.length);
      this.activeSkills[id] = (this.activeSkills[id] || 0) + 1;
      this.saveSnapshot.activeSkills = { ...this.activeSkills };
    } else if (optionId.startsWith('passive:')) {
      const id = optionId.slice('passive:'.length);
      this.passiveSkills[id] = (this.passiveSkills[id] || 0) + 1;
      this.saveSnapshot.passiveSkills = { ...this.passiveSkills };
    } else if (optionId === 'bonus:atk') {
      this.runBonusAtkStacks += 1;
      this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.35));
    } else if (optionId === 'bonus:hp') {
      this.maxHp = Math.round(this.maxHp * 1.1);
      this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.5));
      this.mp = Math.min(this.maxMp, this.mp + Math.round(this.maxMp * 0.5));
    } else if (optionId === 'bonus:gold') {
      this.goldEarned += 250;
      this.mp = this.maxMp;
    }
    this.refreshCachedStats();
    const stats = this.cachedStats;
    this.maxHp = Math.max(this.maxHp, stats.maxHp);
    this.maxMp = stats.maxMp;
    this.hp = Math.min(this.maxHp, this.hp + 25);
    this.mp = Math.min(this.maxMp, this.mp + 20);
    this.levelUpChoices = null;
    const newlyAwakened = stats.activeSynergies.filter(
      (s) => isSynergyAwakened(s, this.activeSkills, this.passiveSkills) && !prevAwakenedIds.has(s.id),
    );
    const newlyUnlockedSynergies = stats.activeSynergies.filter((s) => !prevSynergyIds.has(s.id));
    if (newlyAwakened.length > 0) {
      const awakened = newlyAwakened[0];
      this.audio.playCombatFoley('level_up');
      this.triggerShake(5.5, 0.28, true);
      this.pulseMobileHaptic(28);
      this.spawnParticles(this.playerX, this.playerY, '#fde047', 24);
      this.effects.push({
        x: this.playerX,
        y: this.playerY,
        radius: 168,
        color: '#fde047',
        life: 0.62,
        maxLife: 0.62,
        kind: 'ring',
      });
      this.effects.push({
        x: this.playerX,
        y: this.playerY,
        radius: 112,
        color: '#f97316',
        life: 0.48,
        maxLife: 0.48,
        kind: 'ring',
      });
      this.pushFloatingNum({
        x: this.playerX,
        y: this.playerY - 48,
        text:
          this.lang === 'ko'
            ? `초월 공명: ${awakened.nameKo} (1.5x)`
            : `AWAKENED: ${awakened.nameEn} (1.5x)`,
        color: '#fde047',
        life: 1.75,
        isCrit: true,
      });
    } else if (newlyUnlockedSynergies.length > 0) {
      const unlocked = newlyUnlockedSynergies[0];
      this.audio.playCombatFoley('level_up');
      this.triggerShake(4.2, 0.22, true);
      this.pulseMobileHaptic(22);
      this.spawnParticles(this.playerX, this.playerY, '#fde047', 18);
      this.effects.push({
        x: this.playerX,
        y: this.playerY,
        radius: 138,
        color: '#fde047',
        life: 0.55,
        maxLife: 0.55,
        kind: 'ring',
      });
      this.pushFloatingNum({
        x: this.playerX,
        y: this.playerY - 46,
        text: this.lang === 'ko' ? `공명 발동: ${unlocked.nameKo}` : `SYNERGY: ${unlocked.nameEn}`,
        color: '#fde047',
        life: 1.5,
        isCrit: true,
      });
    } else {
      this.audio.play('heal');
    }
    this.zones.push({ x: this.playerX, y: this.playerY, radius: 95, kind: 'star_circle', life: 0.75, maxLife: 0.75 });
    if (this.pendingLevelUpPicks > 0 && this.status === 'running') {
      this.pendingLevelUpPicks -= 1;
      this.openNextLevelUpChoice();
      return;
    }
    this.emitHud();
  }

  public triggerLevelUpForTest(): void {
    if (this.status !== 'running') return;
    const choices = pickLevelUpSkillChoices(
      this.activeSkills,
      this.passiveSkills,
      3,
      this.arenaRunLevel,
      this.config.episode,
    );
    if (choices.length > 0) {
      this.level += 1;
      this.arenaRunLevel += 1;
      this.levelUpChoices = choices;
      this.emitHud();
    }
  }

  public skipToBoss(): void {
    if (this.status !== 'running') return;
    this.timeRemainingSec = 0;
    if (!this.bossSpawned) {
      this.spawnBoss();
    }
    this.emitHud();
  }

  public defeatArenaBoss(): void {
    if (this.status !== 'running') return;
    if (!this.bossSpawned) {
      this.timeRemainingSec = 0;
      this.spawnBoss();
    }
    const boss = this.mobs.find((m) => m.isBoss);
    if (boss) {
      boss.hp = 0;
      this.handleMobKilled(boss);
    }
  }

  public advanceBossCutin(): void {
    if (!this.bossCutin) return;
    if (this.bossCutin.phase === 'defeat' && this.pendingVictoryPayload) {
      this.bossCutin = null;
      this.bossCutinTimer = 0;
      this.victorySummary = this.pendingVictoryPayload;
      this.emitHud();
    } else {
      this.bossCutin = null;
      this.bossCutinTimer = 0;
      this.emitHud();
    }
  }

  public triggerNovelQuoteForTest(phase?: 'opening' | 'intro' | 'climax' | 'defeat'): void {
    const nq = this.config.novelQuote;
    if (!nq) return;
    const resolvedPhase: 'opening' | 'intro' | 'climax' | 'defeat' =
      phase ||
      (nq.trigger === 'boss_intro'
        ? 'intro'
        : nq.trigger === 'boss_half'
          ? 'climax'
          : nq.trigger === 'boss_defeat'
            ? 'defeat'
            : 'opening');
    this.bossCutin = {
      phase: resolvedPhase,
      role: nq.role,
      name: this.lang === 'ko' ? nq.speakerKo : nq.speakerEn,
      title:
        this.lang === 'ko'
          ? `EP ${nq.episode} · ${nq.role === 'villain' ? '악역 대사' : '명대사'}`
          : `EP ${nq.episode} · ${nq.role === 'villain' ? 'Villain Quote' : 'Novel Quote'}`,
      quote: this.lang === 'ko' ? nq.quoteKo : nq.quoteEn,
      cutoutUrl: nq.portraitUrl,
      episode: nq.episode,
    };
    this.bossCutinTimer = 3.6;
    this.emitHud();
  }

  public confirmVictoryReturn(): void {
    if (this.victoryConfirmed) return;
    const payload = this.victorySummary || this.pendingVictoryPayload;
    if (!payload) return;
    this.victoryConfirmed = true;
    this.onVictory(payload);
  }

  public getHudState(): ArenaHudState {
    const boss = this.mobs.find((m) => m.isBoss && m.hp > 0) || null;
    const actBossSpec: DiaActBossSpec | null = boss
      ? ((boss as unknown as { __actBossSpec?: DiaActBossSpec }).__actBossSpec ||
          getDiaActBossForEpisode(this.config.episode, this.config.mode))
      : null;
    return {
      hp: Math.max(0, Math.round(this.hp)),
      maxHp: Math.round(this.maxHp),
      mp: Math.max(0, Math.round(this.mp)),
      maxMp: Math.round(this.maxMp),
      xp: Math.round(this.xp),
      xpToNext: this.xpToNext,
      level: this.level,
      goldEarned: Math.round(this.goldEarned),
      kills: this.kills,
      timeRemainingSec: Math.max(0, Math.ceil(this.timeRemainingSec)),
      bossActive: Boolean(boss),
      bossName: boss?.bossName || (this.lang === 'ko' ? this.config.bossNameKo : this.config.bossNameEn),
      bossHp: boss ? Math.max(0, Math.round(boss.hp)) : 0,
      bossMaxHp: boss ? Math.round(boss.maxHp) : 1,
      bossCutoutUrl: this.config.bossCutoutUrl,
      bossCutin: this.bossCutin,
      actBossAct: actBossSpec?.act,
      actBossId: actBossSpec?.id,
      actBossBadgeKo: actBossSpec?.d2ArchetypeKo,
      actBossBadgeEn: actBossSpec?.d2ArchetypeEn,
      actBossAccent: actBossSpec?.accentColor,
      actBossSecondary: actBossSpec?.secondaryColor,
      actBossSkillTagsKo: actBossSpec?.skillTagsKo,
      actBossSkillTagsEn: actBossSpec?.skillTagsEn,
      actBossEntranceSec: actBossSpec ? Number(this.actBossEntranceSec.toFixed(2)) : 0,
      actBossEntranceQuoteKo: actBossSpec?.entranceQuoteKo,
      actBossEntranceQuoteEn: actBossSpec?.entranceQuoteEn,
      victorySummary: this.victorySummary,
      hpPotions: this.hpPotions,
      mpPotions: this.mpPotions,
      dashCooldownPct: Math.max(0, Math.min(1, this.dashCooldown / this.getDashCooldownDuration())),
      activeSkills: { ...this.activeSkills },
      skillCooldowns: { ...this.skillCooldowns },
      levelUpChoices: this.levelUpChoices,
      status: this.status,
      animState: this.getPlayerAnimState(Date.now()),
      playerSpriteId: this.getPlayerSpriteId(),
      slotAtkBuffSec: Math.max(0, Math.ceil(this.slotAtkBuffTimer)),
      siegeWave: this.config.mode === 'siege' ? this.siegeWave : undefined,
      colosseumStreak: this.config.mode === 'colosseum' ? this.colosseumStreak : undefined,
      colosseumBestStreak: this.config.mode === 'colosseum' ? this.colosseumBestStreak : undefined,
      colosseumOpponentName: this.config.mode === 'colosseum' ? this.colosseumOpponentName : undefined,
      colosseumScalePct: this.config.mode === 'colosseum' ? this.colosseumScalePct : undefined,
      companions: this.companions.map((c) => ({
        id: c.id,
        nameKo: c.nameKo,
        nameEn: c.nameEn,
        color: c.color,
      })),
    };
  }

  private emitHud(): void {
    if (typeof window !== 'undefined') {
      (window as unknown as { __ARENA_PERF__?: Record<string, unknown> }).__ARENA_PERF__ = {
        fps: Math.round(1000 / Math.max(1, this.emaFrameMs)),
        emaFrameMs: Number(this.emaFrameMs.toFixed(2)),
        perfTier: this.perfTier,
        dpr: this.dpr,
        mobCount: this.mobs.length,
        particleCount: this.particles.length,
        dropCount: this.drops.length,
        shakeTime: this.shakeTime,
        shakeIntensity: this.shakeIntensity,
        zoom: this.zoom,
      };
    }
    this.onHudUpdate(this.getHudState());
  }

  private isReducedMotion(): boolean {
    if (this.reducedMotionCached !== null) return this.reducedMotionCached;
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      this.reducedMotionCached = false;
      return false;
    }
    try {
      this.reducedMotionCached = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      this.reducedMotionCached = false;
    }
    return this.reducedMotionCached;
  }

  private triggerHitstop(durationSec: number, throttleMs = 0): void {
    if (this.status !== 'running' && this.status !== 'victory') return;
    if (getDiaTestSpeedMult() > 1.05 || this.isReducedMotion()) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (throttleMs > 0 && nowMs - this.lastHitstopAt < throttleMs) return;
    this.lastHitstopAt = nowMs;
    this.hitstopTimer = Math.max(this.hitstopTimer, durationSec);
  }

  public pushGroundDecal(
    x: number,
    y: number,
    radius: number,
    kind: 'scorch' | 'frost' | 'blood_rune' | 'lightning' | 'poison',
    duration = 6000,
  ): void {
    if (this.perfTier === 'low') return;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(radius)) return;
    const createdAt = this.simNow || Date.now();
    this.__diaGroundDecals.push({
      x,
      y,
      radius: Math.max(10, Math.min(220, radius)),
      kind,
      createdAt,
      duration: Math.max(1000, duration),
      seed: Math.random() * Math.PI * 2,
    });
    if (this.__diaGroundDecals.length > 32) {
      this.__diaGroundDecals.splice(0, this.__diaGroundDecals.length - 32);
    }
  }

  public triggerCamKick(dx: number, dy: number, strength: number): void {
    if (this.isReducedMotion() || !Number.isFinite(strength) || strength <= 0) return;
    const len = Math.hypot(dx, dy);
    const nx = len > 0.001 ? dx / len : 0;
    const ny = len > 0.001 ? dy / len : 1;
    this.__diaCamKickX = Math.max(-14, Math.min(14, this.__diaCamKickX + nx * strength));
    this.__diaCamKickY = Math.max(-14, Math.min(14, this.__diaCamKickY + ny * strength));
  }

  private getDropArcHeight(equip?: QuestEquipItem): number {
    if (!equip) return 24;
    const rar =
      (equip as unknown as { __diaDrop?: { item?: { rarity?: string } } }).__diaDrop?.item?.rarity ||
      equip.rarity;
    return rar === 'unique' || rar === 'set' || rar === 'legendary' || rar === 'mythic' || rar === 'runeword'
      ? 40
      : 24;
  }

  public triggerShake(intensity: number, duration = 0.1, isMilestone = false): void {
    if (this.status !== 'running' && !(isMilestone && this.status === 'victory')) return;
    const maxIntensity = isMilestone ? 8.0 : 2.0;
    const maxDuration = isMilestone ? 0.35 : 0.12;
    const cappedIntensity = Math.min(maxIntensity, Math.max(0, intensity));
    const cappedDuration = Math.min(maxDuration, Math.max(0, duration));
    this.shakeIntensity = Math.max(this.shakeIntensity, cappedIntensity);
    this.shakeTime = Math.max(this.shakeTime, cappedDuration);
    this.shakeDuration = Math.max(this.shakeDuration, this.shakeTime);
  }

  private getMaxParticles(): number {
    return this.perfTier === 'low' ? 45 : this.perfTier === 'balanced' ? 75 : 110;
  }

  private getMaxDrops(): number {
    return this.perfTier === 'low' ? 55 : this.perfTier === 'balanced' ? 80 : 110;
  }

  private getMaxFloatingNums(): number {
    return this.perfTier === 'low' ? 18 : this.perfTier === 'balanced' ? 28 : 40;
  }

  private formatCompactDamage(dmg: number): string {
    if (dmg >= 1_000_000) return `${(dmg / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M`;
    if (dmg >= 10_000) return `${(dmg / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
    return dmg.toLocaleString();
  }

  private lastHapticAtMs = 0;

  private pulseMobileHaptic(ms: number): void {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    if (typeof window !== 'undefined' && window.innerWidth >= 768) return;
    const now = Date.now();
    if (now - this.lastHapticAtMs < 180) return;
    this.lastHapticAtMs = now;
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore browser gesture-policy errors
    }
  }

  private pushFloatingNum(entry: ArenaFloatingNum): void {
    const cap = this.getMaxFloatingNums();
    if (this.floatingNums.length >= cap) {
      this.floatingNums.shift();
    }
    // Slight horizontal/vertical jitter separation when multiple hits stack at identical coords
    const jitterX = (Math.random() - 0.5) * 18;
    const jitterY = (Math.random() - 0.5) * 8;
    this.floatingNums.push({
      ...entry,
      maxLife: entry.maxLife ?? Math.max(0.2, entry.life),
      x: entry.x + jitterX,
      y: entry.y + jitterY,
    });
    if (entry.isCrit) {
      this.pulseMobileHaptic(10);
    }
  }

  private spawnParticles(x: number, y: number, color: string, count = 8): void {
    const cap = this.getMaxParticles();
    if (this.particles.length >= cap) return;
    const scaled = this.perfTier === 'low' ? Math.max(2, Math.ceil(count * 0.45)) : count;
    const room = Math.min(scaled, cap - this.particles.length);
    for (let i = 0; i < room; i++) {
      const ang = (i * Math.PI * 2) / Math.max(1, room) + (Math.random() - 0.5) * 0.7;
      const spd = 75 + Math.random() * 145;
      const offset = 5 + Math.random() * 6;
      const life = 0.24 + Math.random() * 0.24;
      this.particles.push({
        x: x + Math.cos(ang) * offset,
        y: y + Math.sin(ang) * offset,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 1.8 + Math.random() * 1.9,
        color,
        life,
        maxLife: life,
      });
    }
  }

  private evaluatePerfTier(nowMs: number, rawFrameMs: number): void {
    if (rawFrameMs > 0 && rawFrameMs < 140) {
      this.emaFrameMs = this.emaFrameMs * 0.92 + rawFrameMs * 0.08;
    }
    if (nowMs - this.lastPerfAdjustAt < 1500) return;

    let next: ArenaPerfTier = this.perfTier;
    if (this.emaFrameMs > 28) {
      next = 'low';
    } else if (this.emaFrameMs > 21) {
      next = 'balanced';
    } else if (this.emaFrameMs < 17) {
      if (this.perfTier === 'low') next = 'balanced';
      else if (this.perfTier === 'balanced') next = 'high';
    }

    if (next !== this.perfTier) {
      this.perfTier = next;
      this.lastPerfAdjustAt = nowMs;
      this.applyTargetDpr();
    }
  }

  private collectAllRemainingDrops(): { equips: number; gold: number; xp: number } {
    const stats = this.cachedStats;
    let equips = 0;
    let gold = 0;
    let xp = 0;
    for (let i = 0; i < this.drops.length; i++) {
      const dr = this.drops[i];
      if (dr.kind === 'xp') {
        this.gainArenaXp(dr.value, false);
        xp += dr.value;
      } else if (dr.kind === 'gold') {
        const g = Math.round(dr.value * (1 + stats.goldGain / 100));
        this.goldEarned += g;
        gold += g;
      } else if (dr.kind === 'hp') {
        this.hp = Math.min(this.maxHp, this.hp + dr.value);
      } else if (dr.kind === 'equip' && dr.equip) {
        this.itemsEarned.push(dr.equip);
        equips += 1;
      }
      if (i < 16) {
        this.spawnParticles(dr.x, dr.y, dr.kind === 'equip' ? '#fbbf24' : '#fde047', 4);
      }
    }
    if (equips > 0) {
      this.audio.play('loot');
    }
    this.drops.length = 0;
    return { equips, gold, xp };
  }

  private openVictoryCutinOrSummary(): void {
    const payload = this.pendingVictoryPayload;
    if (!payload) return;
    this.shakeTime = 0;
    this.shakeDuration = 0;
    this.shakeIntensity = 0;
    this.bossCutin = null;
    this.bossCutinTimer = 0;
    this.victorySummary = payload;
    this.emitHud();
  }

  private updateVictoryVisuals(dt: number): void {
    this.elapsedSec += dt;
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.shakeTime <= 0) {
      this.shakeIntensity = 0;
      this.shakeDuration = 0;
    }
    const kickDecay = Math.exp(-18 * dt);
    this.__diaCamKickX *= kickDecay;
    this.__diaCamKickY *= kickDecay;
    if (Math.abs(this.__diaCamKickX) < 0.05) this.__diaCamKickX = 0;
    if (Math.abs(this.__diaCamKickY) < 0.05) this.__diaCamKickY = 0;
    if (this.__diaDamageFlash > 0) this.__diaDamageFlash = Math.max(0, this.__diaDamageFlash - dt * 2.8);
    if (this.__diaCritFlash > 0) this.__diaCritFlash = Math.max(0, this.__diaCritFlash - dt * 3.8);
    if (this.perfectDodgeWindow > 0) this.perfectDodgeWindow = Math.max(0, this.perfectDodgeWindow - dt);
    if (this.perfectDodgeCd > 0) this.perfectDodgeCd = Math.max(0, this.perfectDodgeCd - dt);
    if (this.perfectDodgeBuffTimer > 0) this.perfectDodgeBuffTimer = Math.max(0, this.perfectDodgeBuffTimer - dt);
    if (this.dashAfterimages.length > 0) {
      let aWrite = 0;
      for (let i = 0; i < this.dashAfterimages.length; i++) {
        const a = this.dashAfterimages[i];
        a.life -= dt;
        if (a.life > 0) this.dashAfterimages[aWrite++] = a;
      }
      this.dashAfterimages.length = aWrite;
    }

    let zWrite = 0;
    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i];
      z.life -= dt;
      if (z.life > 0) this.zones[zWrite++] = z;
    }
    this.zones.length = zWrite;

    let eWrite = 0;
    for (let i = 0; i < this.effects.length; i++) {
      const ef = this.effects[i];
      ef.life -= dt;
      if (ef.life > 0) this.effects[eWrite++] = ef;
    }
    this.effects.length = eWrite;

    let ptWrite = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life > 0) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        this.particles[ptWrite++] = p;
      }
    }
    this.particles.length = ptWrite;

    let fWrite = 0;
    for (let i = 0; i < this.floatingNums.length; i++) {
      const f = this.floatingNums[i];
      f.life -= dt;
      if (f.life > 0) {
        const maxL = f.maxLife || 0.85;
        const prog = Math.max(0, Math.min(1, 1 - f.life / maxL));
        f.y -= 44 * (1 - prog * 0.62) * dt;
        this.floatingNums[fWrite++] = f;
      }
    }
    this.floatingNums.length = fWrite;

    if (this.actBossEntranceSec > 0) {
      this.actBossEntranceSec = Math.max(0, this.actBossEntranceSec - dt);
    }

    if (this.victoryClearDelay > 0) {
      this.victoryClearDelay = Math.max(0, this.victoryClearDelay - dt);
      if (this.victoryClearDelay <= 0 && !this.bossCutin && !this.victorySummary) {
        this.openVictoryCutinOrSummary();
      }
    }
  }

  private loop = (nowMs: number): void => {
    const rawFrameMs = nowMs - this.lastFrameMs;
    const dt = Math.min(0.05, Math.max(0.001, rawFrameMs / 1000));
    this.lastFrameMs = nowMs;

    const speedMult = getDiaTestSpeedMult();
    const hitstopAllowed = speedMult <= 1.05 && !this.isReducedMotion();
    if (!hitstopAllowed) {
      this.hitstopTimer = 0;
    }
    if (speedMult > 1) {
      this.simClockOffsetMs += dt * 1000 * (speedMult - 1);
    }
    const simNow = Date.now() + Math.round(this.simClockOffsetMs);
    this.simNow = simNow;

    if (this.bossCutin && this.bossCutinTimer > 0) {
      this.bossCutinTimer -= dt * speedMult;
      if (this.bossCutinTimer <= 0) {
        this.advanceBossCutin();
      }
    }

    const isRealtimeSiege = this.config.mode === 'siege';
    if (this.hitstopTimer > 0 && hitstopAllowed) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
    } else if (this.status === 'running' && (isRealtimeSiege || (!this.levelUpChoices && !this.slotPaused))) {
      this.evaluatePerfTier(nowMs, rawFrameMs);
      if (speedMult <= 1) {
        this.update(dt, simNow);
      } else {
        const totalDt = dt * speedMult;
        const subSteps = Math.max(1, Math.min(20, Math.ceil(totalDt / 0.033)));
        const stepDt = totalDt / subSteps;
        for (let s = 0; s < subSteps; s++) {
          const stepNow = Math.round(simNow - (subSteps - 1 - s) * stepDt * 1000);
          this.update(stepDt, stepNow);
          if (this.status !== 'running' || (!isRealtimeSiege && (this.levelUpChoices || this.slotPaused))) {
            break;
          }
        }
      }
    } else if (this.status === 'victory') {
      this.levelUpChoices = null;
      this.updateVictoryVisuals(dt * speedMult);
    } else {
      this.shakeTime = 0;
      this.shakeDuration = 0;
      this.shakeIntensity = 0;
    }
    this.render(simNow);

    this.hudAcc += dt;
    if (this.hudAcc >= 0.2) {
      this.hudAcc = 0;
      this.emitHud();
    }

    if (
      this.status === 'running' ||
      (this.status === 'victory' &&
        (this.victoryClearDelay > 0 ||
          Boolean(this.bossCutin) ||
          this.particles.length > 0 ||
          this.effects.length > 0 ||
          this.floatingNums.length > 0))
    ) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  };

  private getCellKey(cx: number, cy: number): number {
    return ((cx + 4096) << 14) | ((cy + 4096) & 0x3fff);
  }

  private rebuildMobGrid(): void {
    for (const bucket of this.mobGrid.values()) {
      bucket.length = 0;
    }
    this.mobGrid.clear();
    this.mobGridPoolUsed = 0;
    const inv = 1 / this.gridCellSize;
    for (let i = 0; i < this.mobs.length; i++) {
      const m = this.mobs[i];
      if (m.hp <= 0) continue;
      const cx = Math.floor(m.x * inv);
      const cy = Math.floor(m.y * inv);
      const key = this.getCellKey(cx, cy);
      let bucket = this.mobGrid.get(key);
      if (!bucket) {
        bucket = this.mobGridPool[this.mobGridPoolUsed];
        if (!bucket) {
          bucket = [];
          this.mobGridPool.push(bucket);
        }
        this.mobGridPoolUsed += 1;
        this.mobGrid.set(key, bucket);
      }
      bucket.push(m);
    }
  }

  private queryMobsInRadius(x: number, y: number, radius: number, out: ArenaMob[]): ArenaMob[] {
    out.length = 0;
    const inv = 1 / this.gridCellSize;
    const minCx = Math.floor((x - radius) * inv);
    const maxCx = Math.floor((x + radius) * inv);
    const minCy = Math.floor((y - radius) * inv);
    const maxCy = Math.floor((y + radius) * inv);
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = this.mobGrid.get(this.getCellKey(cx, cy));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          out.push(bucket[i]);
        }
      }
    }
    return out;
  }

  private update(dt: number, now: number): void {
    this.simNow = now;
    const stats = this.cachedStats;
    const heroDef = getQuestHeroDef(this.saveSnapshot.selectedHero || 'kadan');

    this.elapsedSec += dt;
    this.elapsedBattleSec += dt;
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.shakeTime <= 0) {
      this.shakeIntensity = 0;
      this.shakeDuration = 0;
    }
    const kickDecay = Math.exp(-18 * dt);
    this.__diaCamKickX *= kickDecay;
    this.__diaCamKickY *= kickDecay;
    if (Math.abs(this.__diaCamKickX) < 0.05) this.__diaCamKickX = 0;
    if (Math.abs(this.__diaCamKickY) < 0.05) this.__diaCamKickY = 0;
    if (this.__diaDamageFlash > 0) this.__diaDamageFlash = Math.max(0, this.__diaDamageFlash - dt * 2.8);
    if (this.__diaCritFlash > 0) this.__diaCritFlash = Math.max(0, this.__diaCritFlash - dt * 3.8);
    let liveBossPhase: 0 | 1 | 2 | 3 = 0;
    for (let i = 0; i < this.mobs.length; i++) {
      const m = this.mobs[i];
      if (m.isBoss && m.hp > 0) {
        liveBossPhase = m.bossPhase || 1;
        break;
      }
    }
    this.activeBossPhase = liveBossPhase;
    const targetBossAtmo =
      liveBossPhase === 3 ? 1.0 : liveBossPhase === 2 ? 0.65 : liveBossPhase === 1 ? 0.28 : 0;
    this.bossAtmoIntensity += (targetBossAtmo - this.bossAtmoIntensity) * Math.min(1, dt * 2.6);
    if (Math.abs(this.bossAtmoIntensity) < 0.004 && targetBossAtmo === 0) this.bossAtmoIntensity = 0;
    if (this.__diaGroundDecals.length > 0) {
      let gdWrite = 0;
      for (let i = 0; i < this.__diaGroundDecals.length; i++) {
        const gd = this.__diaGroundDecals[i];
        if (now - gd.createdAt < gd.duration) {
          this.__diaGroundDecals[gdWrite++] = gd;
        }
      }
      this.__diaGroundDecals.length = gdWrite;
    }
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.invincibleTimer > 0) this.invincibleTimer = Math.max(0, this.invincibleTimer - dt);
    if (this.perfectDodgeWindow > 0) this.perfectDodgeWindow = Math.max(0, this.perfectDodgeWindow - dt);
    if (this.perfectDodgeCd > 0) this.perfectDodgeCd = Math.max(0, this.perfectDodgeCd - dt);
    if (this.perfectDodgeBuffTimer > 0) this.perfectDodgeBuffTimer = Math.max(0, this.perfectDodgeBuffTimer - dt);
    if (this.spellbladeTimer > 0) this.spellbladeTimer = Math.max(0, this.spellbladeTimer - dt);
    if (this.feverTimer > 0) {
      this.feverTimer = Math.max(0, this.feverTimer - dt);
      // AAA-045: Starlight Fever Climactic Supernova Finisher on expiration
      if (this.feverTimer === 0 && this.status === 'running' && this.hp > 0) {
        this.triggerFeverSupernova(stats, now);
        if (this.status !== 'running') return;
      }
    }
    if (this.feverCooldown > 0) this.feverCooldown = Math.max(0, this.feverCooldown - dt);
    if (this.dashAfterimages.length > 0) {
      let aWrite = 0;
      for (let i = 0; i < this.dashAfterimages.length; i++) {
        const a = this.dashAfterimages[i];
        a.life -= dt;
        if (a.life > 0) this.dashAfterimages[aWrite++] = a;
      }
      this.dashAfterimages.length = aWrite;
    }
    if (this.slotAtkBuffTimer > 0) this.slotAtkBuffTimer = Math.max(0, this.slotAtkBuffTimer - dt);
    if (this.mythicDeathPreventCd > 0) this.mythicDeathPreventCd = Math.max(0, this.mythicDeathPreventCd - dt);
    if (this.mythicStealthTimer > 0) this.mythicStealthTimer = Math.max(0, this.mythicStealthTimer - dt);
    if (this.mythicStealthCd > 0) this.mythicStealthCd = Math.max(0, this.mythicStealthCd - dt);
    this.mp = Math.min(this.maxMp, this.mp + stats.mpRegen * dt);
    this.hp = Math.min(this.maxHp, this.hp + stats.hpRegen * 0.32 * dt);
    this.orbitAngle += dt * 4.2;

    // Movement (Keyboard / Joystick / Smooth Swarm-Aware AUTO AI)
    if (this.facingFlipCooldown > 0) this.facingFlipCooldown = Math.max(0, this.facingFlipCooldown - dt);
    let mx = 0;
    let my = 0;
    let isAutoSteering = false;
    if (this.keysDown.has('ArrowLeft') || this.keysDown.has('KeyA')) mx -= 1;
    if (this.keysDown.has('ArrowRight') || this.keysDown.has('KeyD')) mx += 1;
    if (this.keysDown.has('ArrowUp') || this.keysDown.has('KeyW')) my -= 1;
    if (this.keysDown.has('ArrowDown') || this.keysDown.has('KeyS')) my += 1;
    if (mx === 0 && my === 0 && Math.hypot(this.joystickVec.x, this.joystickVec.y) > 0.12) {
      mx = this.joystickVec.x;
      my = this.joystickVec.y;
    }

    if (mx === 0 && my === 0 && this.autoPlay) {
      isAutoSteering = true;
      this.autoStrafeAngle += dt * 0.55;
      // Auto-potions in AUTO mode
      if (this.hp < this.maxHp * 0.45 && this.hpPotions > 0) {
        this.useHpPotion();
      }
      if (this.mp < this.maxMp * 0.22 && this.mpPotions > 0) {
        this.useMpPotion();
      }

      let desiredX = 0;
      let desiredY = 0;
      let steerRate = 5.2;

      // 1. Dodge boss red telegraph danger zones first
      const dangerZone = this.zones.find(
        (z) => z.kind === 'boss_telegraph' && Math.hypot(this.playerX - z.x, this.playerY - z.y) < z.radius + 32,
      );
      if (dangerZone) {
        const dx = this.playerX - dangerZone.x;
        const dy = this.playerY - dangerZone.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        desiredX = dx / d;
        desiredY = dy / d;
        steerRate = 11.5;
        if (this.dashCooldown <= 0) {
          this.triggerDash();
        }
      } else {
        // 2. Smooth crowd-repulsion vector across nearby mobs (prevents 60Hz snap-flipping in dense NG+2 swarms!)
        let repX = 0;
        let repY = 0;
        let closeMobCount = 0;
        const crowdRadius = heroDef.primaryAttack.projectile ? 175 : 115;
        for (let i = 0; i < this.mobs.length; i++) {
          const m = this.mobs[i];
          if (m.hp <= 0) continue;
          const dx = this.playerX - m.x;
          const dy = this.playerY - m.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.5 && dist < crowdRadius) {
            const weight = (1 - dist / crowdRadius) * (m.isBoss ? 1.8 : 1.0);
            repX += (dx / dist) * weight;
            repY += (dy / dist) * weight;
            closeMobCount += 1;
          }
        }

        const repMag = Math.hypot(repX, repY);
        const nearDrop = this.drops[0];
        const nearestMob = this.findNearestMob();

        const isDiaMeleeAuto = Boolean((this as unknown as { __diaMeleeAuto?: boolean }).__diaMeleeAuto);
        if (!isDiaMeleeAuto && closeMobCount >= 3 && repMag > 0.25) {
          // Dense swarm: glide smoothly away from crowd centroid + gentle orbital drift (no jerky zig-zag)
          const rx = repX / repMag;
          const ry = repY / repMag;
          const orbitX = Math.cos(this.autoStrafeAngle) * 0.35;
          const orbitY = Math.sin(this.autoStrafeAngle) * 0.35;
          desiredX = rx * 0.78 + orbitX;
          desiredY = ry * 0.78 + orbitY;
          steerRate = 4.2;
        } else if (nearDrop && (!nearestMob || Math.hypot(nearDrop.x - this.playerX, nearDrop.y - this.playerY) < 190)) {
          const dx = nearDrop.x - this.playerX;
          const dy = nearDrop.y - this.playerY;
          const d = Math.max(1, Math.hypot(dx, dy));
          desiredX = (dx / d) * 0.85;
          desiredY = (dy / d) * 0.85;
        } else if (nearestMob) {
          const dx = nearestMob.x - this.playerX;
          const dy = nearestMob.y - this.playerY;
          const d = Math.max(1, Math.hypot(dx, dy));
          const idealDist = isDiaMeleeAuto ? 50 : heroDef.primaryAttack.projectile ? 165 : 64;
          if (d > idealDist + 24) {
            desiredX = (dx / d) * 0.88;
            desiredY = (dy / d) * 0.88;
          } else if (d < idealDist - 26) {
            desiredX = (-dx / d) * 0.72 + Math.cos(this.autoStrafeAngle) * 0.3;
            desiredY = (-dy / d) * 0.72 + Math.sin(this.autoStrafeAngle) * 0.3;
          } else {
            // Calm, steady orbital glide around target
            desiredX = (-dy / d) * 0.42;
            desiredY = (dx / d) * 0.42;
          }
        }
      }

      // Exponentially damp AUTO steering vector so direction changes are silky smooth (zero 60Hz camera jitter)
      const alpha = 1 - Math.exp(-steerRate * dt);
      this.autoSteerX += (desiredX - this.autoSteerX) * alpha;
      this.autoSteerY += (desiredY - this.autoSteerY) * alpha;
      mx = this.autoSteerX;
      my = this.autoSteerY;
    } else {
      // Manual input resets AUTO steering memory immediately for crisp manual control
      this.autoSteerX = mx;
      this.autoSteerY = my;
    }

    const mag = Math.hypot(mx, my);
    this.playerMoving = mag > 0.08;
    if (this.playerMoving) {
      const nx = mx / Math.max(1, mag);
      const ny = my / Math.max(1, mag);
      // Slightly gentler cap during dense AUTO kiting to keep camera calm & legible
      const speedFactor = isAutoSteering ? Math.min(0.88, mag) : Math.min(1, mag);
      const feverMoveMult = this.feverTimer > 0 ? 1.14 : 1;
      this.playerX += nx * stats.moveSpeed * feverMoveMult * speedFactor * dt;
      this.playerY += ny * stats.moveSpeed * feverMoveMult * speedFactor * dt;
      if (Math.abs(nx) > 0.24 && this.facingFlipCooldown <= 0) {
        const nextLeft = nx < 0;
        if (nextLeft !== this.playerFacingLeft) {
          this.playerFacingLeft = nextLeft;
          this.facingFlipCooldown = isAutoSteering ? 0.22 : 0.05;
        }
      }
    }
    if (this.config.mode === 'colosseum') {
      const pDist = Math.hypot(this.playerX, this.playerY);
      const maxR = COLOSSEUM_ARENA_RADIUS - 26;
      if (pDist > maxR && pDist > 0) {
        this.playerX = (this.playerX / pDist) * maxR;
        this.playerY = (this.playerY / pDist) * maxR;
      }
    }

    // Smooth damped camera tracking (eliminates micro-jitter & motion blur in dense AUTO swarms)
    if (!this.camInitialized) {
      this.camX = this.playerX;
      this.camY = this.playerY;
      this.camInitialized = true;
    } else {
      const cdx = this.playerX - this.camX;
      const cdy = this.playerY - this.camY;
      const cdist = Math.hypot(cdx, cdy);
      const deadzone = this.autoPlay ? 18 : 6;
      if (cdist > deadzone) {
        const pull = (cdist - deadzone) / cdist;
        const targetCamX = this.camX + cdx * pull;
        const targetCamY = this.camY + cdy * pull;
        const camAlpha = 1 - Math.exp(-(this.autoPlay ? 6.2 : 11.0) * dt);
        this.camX += (targetCamX - this.camX) * camAlpha;
        this.camY += (targetCamY - this.camY) * camAlpha;
      }
    }

    // Light passive combat HP trickle so upgrades, armor & potions remain essential
    if (this.hp > 0 && this.hp < this.maxHp) {
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.0045 * dt);
    }

    // Balanced Swarm Countdown, Batch Spawning & 360° Horde Surges
    const isCompact = this.viewportW < 640;
    const tierScale = this.perfTier === 'low' ? 0.68 : this.perfTier === 'balanced' ? 0.84 : 1;
    const isSiege = this.config.mode === 'siege';
    const maxMobs = isSiege
      ? this.bossSpawned
        ? Math.round((isCompact ? 75 : 120) * tierScale)
        : Math.round((isCompact ? 130 : 210) * tierScale)
      : this.bossSpawned
        ? Math.round((isCompact ? 24 : 34) * tierScale)
        : Math.round((isCompact ? 68 : 98) * tierScale);

    // Build Spatial Hash Grid once per frame for O(1) collision & neighbor checks
    this.rebuildMobGrid();

    if (this.config.mode === 'colosseum') {
      this.timeRemainingSec = 0;
      const aliveCount = this.mobs.reduce((acc, m) => acc + (m.hp > 0 ? 1 : 0), 0);
      if (aliveCount === 0) {
        this.colosseumRespawnTimer -= dt;
        if (this.colosseumRespawnTimer <= 0) {
          this.spawnColosseumGladiator();
        }
      }
    } else if (isSiege) {
      // Global clock-synchronized Siege Phases (:30~:33 Phase 1, :33~:36 Phase 2, :36~:39 Phase 3 Boss)
      const sched = getWorldSiegeSchedule(Date.now());
      const targetPhase = sched.active ? sched.phase : 3;
      this.timeRemainingSec = sched.active ? sched.phaseRemainingSec : 0;
      const progress = Math.min(1, sched.elapsedSec / (6 * 60));

      if (targetPhase >= 2 && this.siegeWave < 2) {
        this.siegeWave = 2;
        this.floatingNums.push({
          x: this.playerX,
          y: this.playerY - 72,
          text: this.lang === 'ko' ? '2페이즈 · 내성 공병대 총공격!' : 'PHASE 2 · INNER SAPPER SURGE!',
          color: '#fbbf24',
          life: 2.2,
          isCrit: true,
        });
        const wave2Burst = isCompact ? 24 : 36;
        for (let i = 0; i < wave2Burst && this.mobs.length < maxMobs; i++) {
          const ang = (i * Math.PI * 2) / wave2Burst;
          this.spawnWaveMob(310 + (i % 3) * 45, ang);
        }
      }

      if (targetPhase === 3 && !this.bossSpawned) {
        this.siegeWave = 3;
        this.floatingNums.push({
          x: this.playerX,
          y: this.playerY - 72,
          text: this.lang === 'ko' ? '3페이즈 · 성채 총사령관 출현!' : 'PHASE 3 · CITADEL WARLORD!',
          color: '#f43f5e',
          life: 2.4,
          isCrit: true,
        });
        this.spawnBoss();
      } else if (this.bossSpawned && !this.mobs.some((m) => m.isBoss && m.hp > 0)) {
        this.spawnBoss();
      }

      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.mobs.length < maxMobs) {
        const batch = this.bossSpawned
          ? (isCompact ? 5 : 7)
          : 7 + Math.floor(progress * 6);
        for (let i = 0; i < batch && this.mobs.length < maxMobs; i++) {
          this.spawnWaveMob();
        }
        this.spawnTimer = this.bossSpawned
          ? 0.45
          : Math.max(0.14, this.config.spawnIntervalSec * (1 - progress * 0.35));
      }

      if (!this.bossSpawned) {
        this.surgeTimer -= dt;
        if (this.surgeTimer <= 0) {
          this.surgeTimer = 8.5;
          const surgeCount = isCompact ? 26 : 38;
          const room = Math.max(4, maxMobs - this.mobs.length + 4);
          const count = Math.min(surgeCount, room);
          for (let i = 0; i < count; i++) {
            const ang = (i * Math.PI * 2) / count + (Math.random() - 0.5) * 0.16;
            this.spawnWaveMob(320 + (i % 2) * 45, ang);
          }
          this.floatingNums.push({
            x: this.playerX,
            y: this.playerY - 64,
            text: this.lang === 'ko' ? '적 대군 습격!' : 'HORDE SURGE!',
            color: '#fb7185',
            life: 1.5,
            isCrit: true,
          });
        }
      }
    } else if (!this.bossSpawned) {
      this.timeRemainingSec = Math.max(0, this.timeRemainingSec - dt);
      const progress = Math.min(1, this.elapsedSec / Math.max(10, this.config.durationSec));
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.mobs.length < maxMobs) {
        const batch = 3 + Math.floor(progress * 4);
        for (let i = 0; i < batch && this.mobs.length < maxMobs; i++) {
          this.spawnWaveMob();
        }
        this.spawnTimer = Math.max(0.26, this.config.spawnIntervalSec * (1 - progress * 0.45));
      }

      this.surgeTimer -= dt;
      if (this.surgeTimer <= 0) {
        this.surgeTimer = 13.5;
        const surgeCount = isCompact ? 11 : 16;
        const room = Math.max(4, maxMobs - this.mobs.length + 4);
        const count = Math.min(surgeCount, room);
        for (let i = 0; i < count; i++) {
          const ang = (i * Math.PI * 2) / count + (Math.random() - 0.5) * 0.16;
          this.spawnWaveMob(320 + (i % 2) * 45, ang);
        }
        this.floatingNums.push({
          x: this.playerX,
          y: this.playerY - 64,
          text: this.lang === 'ko' ? '적 대군 습격!' : 'HORDE SURGE!',
          color: '#fb7185',
          life: 1.5,
          isCrit: true,
        });
      }

      if (this.timeRemainingSec <= 0) {
        this.spawnBoss();
      }
    } else {
      if (!this.mobs.some((m) => m.isBoss && m.hp > 0)) {
        this.spawnBoss();
      }
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.mobs.length < maxMobs) {
        const batch = isCompact ? 2 : 3;
        for (let i = 0; i < batch && this.mobs.length < maxMobs; i++) {
          this.spawnWaveMob();
        }
        this.spawnTimer = 1.25;
      }
    }

    // Primary Attack Auto-Fire (AAA-009: 3-Hit Combo Cadence & Finisher)
    this.primaryAtkTimer -= dt;
    if (this.primaryAtkTimer <= 0) {
      const target = this.findNearestMob();
      if (target) {
        const effectiveAtkSpd = Math.max(0.5, stats.attackSpeed * (this.feverTimer > 0 ? 1.18 : 1));
        const baseCd = Math.max(0.2, heroDef.primaryAttack.cooldown / effectiveAtkSpd);
        const dx = target.x - this.playerX;
        const dy = target.y - this.playerY;
        const d = Math.max(1, Math.hypot(dx, dy));
        if (dx !== 0) this.playerFacingLeft = dx < 0;
        const atkAng = Math.atan2(dy, dx);

        if (heroDef.primaryAttack.projectile) {
          this.primaryComboStep = (this.primaryComboStep % 3) + 1;
          const isFinisher = this.primaryComboStep === 3;
          // AAA-045: Spellblade Weave (Active Skill -> Empowered Next Primary Strike +28% DMG & +10 Stagger)
          const isSpellblade = this.spellbladeTimer > 0;
          const weaveColor = this.spellbladeColor;
          if (isSpellblade) this.spellbladeTimer = 0;
          const comboDmgMult = (isFinisher ? 1.55 : this.primaryComboStep === 2 ? 1.08 : 1.0) * (isSpellblade ? 1.28 : 1);
          const comboPitch = isFinisher ? 1.2 : this.primaryComboStep === 2 ? 1.08 : 1.0;
          this.primaryAtkTimer = baseCd * (isFinisher ? 1.08 : this.primaryComboStep === 2 ? 0.94 : 1.0);
          this.triggerPlayerAtkAnim(now, isFinisher ? 260 : 220);

          const baseShape =
            heroDef.id === 'celia'
              ? 'arrow'
              : heroDef.id === 'ignis'
                ? 'flame'
                : 'lance';

          if (isSpellblade) {
            this.effects.push({
              x: this.playerX,
              y: this.playerY,
              radius: 46,
              color: weaveColor,
              life: 0.24,
              maxLife: 0.24,
              kind: 'ring',
            });
            this.spawnParticles(this.playerX, this.playerY, weaveColor, 7);
            this.pushFloatingNum({
              x: this.playerX,
              y: this.playerY - 40,
              text: this.lang === 'ko' ? '마검 연격!' : 'SPELLBLADE!',
              color: weaveColor,
              life: 0.72,
            });
          }

          if (isFinisher) {
            this.audio?.playCombatFoley('slash', comboPitch);
            this.triggerCamKick(dx, dy, isSpellblade ? 3.2 : 2.4);
            this.effects.push({
              x: this.playerX,
              y: this.playerY,
              radius: 42,
              color: '#fde047',
              life: 0.22,
              maxLife: 0.22,
              kind: 'ring',
            });
            // Center empowered piercing bolt
            this.projectiles.push({
              x: this.playerX,
              y: this.playerY,
              vx: Math.cos(atkAng) * 540,
              vy: Math.sin(atkAng) * 540,
              dmg: Math.max(1, Math.round(stats.attackPower * comboDmgMult)),
              radius: isSpellblade ? 13 : 11,
              color: isSpellblade ? weaveColor : '#fde047',
              life: 1.35,
              pierce: isSpellblade ? 4 : 3,
              staggerPower: isSpellblade ? 32 : 22,
              shape: 'blade',
              canExecute: true,
            });
            this.triggerCompanionFollowUpAssist();
            // 2 flanking mini-bolts
            const sideDmg = Math.max(1, Math.round(stats.attackPower * 0.55));
            for (const spread of [-0.16, 0.16]) {
              const a = atkAng + spread;
              this.projectiles.push({
                x: this.playerX,
                y: this.playerY,
                vx: Math.cos(a) * 480,
                vy: Math.sin(a) * 480,
                dmg: sideDmg,
                radius: 7,
                color: heroDef.primaryAttack.color,
                life: 1.1,
                pierce: 1,
                shape: baseShape,
              });
            }
          } else {
            this.projectiles.push({
              x: this.playerX,
              y: this.playerY,
              vx: (dx / d) * (isSpellblade ? 510 : 450),
              vy: (dy / d) * (isSpellblade ? 510 : 450),
              dmg: Math.max(1, Math.round(stats.attackPower * comboDmgMult)),
              radius: isSpellblade ? 10 : 8,
              color: isSpellblade ? weaveColor : heroDef.primaryAttack.color,
              life: 1.2,
              pierce: isSpellblade ? 2 : 1,
              staggerPower: isSpellblade ? 16 : 6,
              shape: isSpellblade ? 'blade' : baseShape,
            });
          }
        } else if (d <= heroDef.primaryAttack.range + 48) {
          this.primaryComboStep = (this.primaryComboStep % 3) + 1;
          const isFinisher = this.primaryComboStep === 3;
          // AAA-045: Spellblade Weave (Active Skill -> Empowered Next Melee Cleave +28% DMG & +10 Stagger)
          const isSpellblade = this.spellbladeTimer > 0;
          const weaveColor = this.spellbladeColor;
          if (isSpellblade) this.spellbladeTimer = 0;
          const comboDmgMult = (isFinisher ? 1.55 : this.primaryComboStep === 2 ? 1.08 : 1.0) * (isSpellblade ? 1.28 : 1);
          const comboPitch = isFinisher ? 1.2 : this.primaryComboStep === 2 ? 1.08 : 1.0;
          this.primaryAtkTimer = baseCd * (isFinisher ? 1.08 : this.primaryComboStep === 2 ? 0.94 : 1.0);

          this.triggerPlayerAtkAnim(now, isFinisher ? 280 : 240);
          this.audio?.playCombatFoley('slash', isSpellblade ? comboPitch + 0.08 : comboPitch);

          const slashRange =
            (isFinisher ? heroDef.primaryAttack.range * 1.22 : heroDef.primaryAttack.range) *
            (isSpellblade ? 1.14 : 1);
          this.effects.push({
            x: this.playerX,
            y: this.playerY,
            radius: slashRange * 0.88,
            color: isSpellblade ? weaveColor : isFinisher ? '#fde047' : heroDef.primaryAttack.color,
            life: isFinisher || isSpellblade ? 0.28 : 0.22,
            maxLife: isFinisher || isSpellblade ? 0.28 : 0.22,
            kind: 'slash',
            angle: atkAng,
          });
          if (isSpellblade) {
            this.effects.push({
              x: this.playerX,
              y: this.playerY,
              radius: slashRange * 0.96,
              color: weaveColor,
              life: 0.24,
              maxLife: 0.24,
              kind: 'ring',
            });
            this.spawnParticles(this.playerX, this.playerY, weaveColor, 7);
            this.pushFloatingNum({
              x: this.playerX,
              y: this.playerY - 40,
              text: this.lang === 'ko' ? '마검 연격!' : 'SPELLBLADE!',
              color: weaveColor,
              life: 0.72,
            });
          }
          if (isFinisher) {
            this.effects.push({
              x: this.playerX,
              y: this.playerY,
              radius: slashRange * 0.72,
              color: heroDef.primaryAttack.color,
              life: 0.24,
              maxLife: 0.24,
              kind: 'slash',
              angle: atkAng + 0.14,
            });
            this.triggerCamKick(dx, dy, isSpellblade ? 4.4 : 3.6);
            this.triggerHitstop(0.018, 220);
            this.pulseMobileHaptic(10);
            this.triggerCompanionFollowUpAssist();
          }

          const hitDmg = Math.max(1, Math.round(stats.attackPower * comboDmgMult));
          const nearby = this.queryMobsInRadius(this.playerX, this.playerY, slashRange + 42, this.queryBuf);
          for (let i = 0; i < nearby.length; i++) {
            const m = nearby[i];
            if (m.hp <= 0) continue;
            const mdx = m.x - this.playerX;
            const mdy = m.y - this.playerY;
            const lim = slashRange + m.radius;
            if (mdx * mdx + mdy * mdy <= lim * lim) {
              this.damageMob(m, hitDmg, stats, now, (isFinisher ? 22 : 6) + (isSpellblade ? 10 : 0), isFinisher);
              if (this.status !== 'running') return;
              if (isFinisher && !m.isBoss && m.hp > 0) {
                const md = Math.max(1, Math.hypot(mdx, mdy));
                m.x += (mdx / md) * 18;
                m.y += (mdy / md) * 18;
                if (this.config.mode === 'colosseum') {
                  const cd = Math.hypot(m.x, m.y);
                  if (cd > COLOSSEUM_ARENA_RADIUS - 24) {
                    const clampScale = (COLOSSEUM_ARENA_RADIUS - 24) / cd;
                    m.x *= clampScale;
                    m.y *= clampScale;
                  }
                }
              }
            }
          }
        } else {
          this.primaryAtkTimer = 0.08;
        }
      }
    }
    if (this.status !== 'running') return;

    // Active Skills Auto-Cast
    for (const sk of QUEST_ACTIVE_SKILLS) {
      const lv = this.activeSkills[sk.id] || 0;
      if (lv <= 0) continue;
      this.skillTimers[sk.id] = Math.max(0, (this.skillTimers[sk.id] || 0) - dt);
      if (this.skillTimers[sk.id] <= 0 && this.mp >= sk.mpCost && this.mobs.length > 0) {
        this.fireActiveSkill(sk.id);
        if (this.status !== 'running') return;
      }
    }

    // Update Orbiting Starlight Orbs passive contact damage (Spatial Hash Grid)
    const orbitLv = this.activeSkills['skill_star_slash'] || 0;
    if (orbitLv > 0) {
      const bladeCount = Math.min(5, 1 + Math.floor((orbitLv + 1) / 2));
      const orbitR = 68 + Math.min(22, (orbitLv - 1) * 3);
      const bladeDmg = Math.round(stats.attackPower * (0.46 + orbitLv * 0.1));
      for (let b = 0; b < bladeCount; b++) {
        const ang = this.orbitAngle + (b * Math.PI * 2) / bladeCount;
        const bx = this.playerX + Math.cos(ang) * orbitR;
        const by = this.playerY + Math.sin(ang) * orbitR;
        const nearBlades = this.queryMobsInRadius(bx, by, 56, this.queryBuf);
        for (let i = 0; i < nearBlades.length; i++) {
          const m = nearBlades[i];
          if (m.hp <= 0 || m.hitFlashUntil > now) continue;
          const bdx = m.x - bx;
          const bdy = m.y - by;
          const lim = m.radius + 16;
          if (bdx * bdx + bdy * bdy <= lim * lim) {
            this.damageMob(m, bladeDmg, stats, now);
            if (this.status !== 'running') return;
          }
        }
      }
    }

    // Companion Co-op AI: follow formation & strike nearby enemies alongside the hero
    this.updateCompanions(dt, now, stats);
    if (this.config.mode === 'siege') {
      this.updateSiegeBattlefieldFx(dt, now, stats);
    }
    if (this.status !== 'running') return;

    // Spatial Hash O(N) mob-to-mob separation + distant straggler recycling
    const invCell = 1 / this.gridCellSize;
    const mobLen = this.mobs.length;
    for (let i = 0; i < mobLen; i++) {
      const a = this.mobs[i];
      if (a.hp <= 0) continue;
      const cx = Math.floor(a.x * invCell);
      const cy = Math.floor(a.y * invCell);
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const bucket = this.mobGrid.get(this.getCellKey(cx + ox, cy + oy));
          if (!bucket) continue;
          for (let k = 0; k < bucket.length; k++) {
            const b = bucket[k];
            if (b === a || b.hp <= 0) continue;
            const sdx = a.x - b.x;
            const sdy = a.y - b.y;
            const sd2 = sdx * sdx + sdy * sdy;
            const minD = a.radius + b.radius - 6;
            if (sd2 > 0.1 && sd2 < minD * minD) {
              const sd = Math.sqrt(sd2);
              const push = ((minD - sd) * 0.28) / sd;
              a.x += sdx * push;
              a.y += sdy * push;
            }
          }
        }
      }
    }

    // Update Mobs
    const recycleDistSq = 760 * 760;
    for (let i = 0; i < this.mobs.length; i++) {
      const mob = this.mobs[i];
      if (mob.hp <= 0) continue;
      const dx = this.playerX - mob.x;
      const dy = this.playerY - mob.y;
      const distSq = dx * dx + dy * dy;
      if (!mob.isBoss && distSq > recycleDistSq) {
        const ang = Math.random() * Math.PI * 2;
        const rDist = 350 + Math.random() * 110;
        mob.x = this.playerX + Math.cos(ang) * rDist;
        mob.y = this.playerY + Math.sin(ang) * rDist;
        continue;
      }
      const dist = Math.max(1, Math.sqrt(distSq));
      // AAA-042: Smooth trailing-damage ghost HP bar decay
      const curDisplayHp = mob.displayHp ?? mob.hp;
      if (curDisplayHp > mob.hp) {
        const hpDiff = curDisplayHp - mob.hp;
        mob.displayHp = Math.max(mob.hp, curDisplayHp - Math.max(mob.maxHp * 0.45, hpDiff * 4.2) * dt);
      } else {
        mob.displayHp = mob.hp;
      }
      if ((mob.slowTimer || 0) > 0) {
        mob.slowTimer = Math.max(0, (mob.slowTimer || 0) - dt);
      }
      if ((mob.burnTimer || 0) > 0) {
        mob.burnTimer = Math.max(0, (mob.burnTimer || 0) - dt);
        mob.burnTickAcc = (mob.burnTickAcc || 0) + dt;
        if (mob.burnTickAcc >= 0.5) {
          mob.burnTickAcc -= 0.5;
          const dotDmg = Math.max(8, Math.round((mob.burnDps || 35) * 0.5));
          this.spawnParticles(mob.x, mob.y, '#f8fafc', 3);
          this.damageMob(mob, dotDmg, stats, now);
          if (this.status !== 'running') return;
          if (mob.hp <= 0) continue;
        }
      }
      const canStagger = mob.isBoss || (this.config.mode === 'colosseum' && mob.isElite);
      if (canStagger && (mob.staggerBrokenUntil || 0) > 0) {
        if (now < (mob.staggerBrokenUntil || 0)) {
          mob.vx = 0;
          mob.vy = 0;
          mob.isMoving = false;
          continue;
        }
        mob.staggerBrokenUntil = 0;
        mob.stagger = 0;
        mob.maxStagger = Math.round((mob.maxStagger || 140) * 1.35);
      }
      const isSlowed = mob.chillUntil > now || (mob.slowTimer || 0) > 0;
      const chillMult = isSlowed ? 0.45 : 1.0;
      const moveFactor = mob.isRanged && dist < 210 ? 0.25 : 1.0;
      mob.vx = (dx / dist) * mob.speed * chillMult * moveFactor;
      mob.vy = (dy / dist) * mob.speed * chillMult * moveFactor;
      mob.x += mob.vx * dt;
      mob.y += mob.vy * dt;
      if (this.config.mode === 'colosseum') {
        const mDist = Math.hypot(mob.x, mob.y);
        const maxMR = COLOSSEUM_ARENA_RADIUS - 28;
        if (mDist > maxMR && mDist > 0) {
          mob.x = (mob.x / mDist) * maxMR;
          mob.y = (mob.y / mDist) * maxMR;
        }
      }
      mob.facingLeft = dx < 0;
      mob.isMoving = dist > 18 && moveFactor > 0.3;

      if (mob.isRanged && !mob.isBoss) {
        mob.rangedTimer = (mob.rangedTimer ?? 2.0) - dt * (isSlowed ? 0.55 : 1);
        if (mob.rangedTimer <= 0 && dist < 380) {
          mob.rangedTimer = 2.6;
          mob.atkUntil = now + 220;
          const pAng = Math.atan2(dy, dx);
          this.projectiles.push({
            x: mob.x,
            y: mob.y,
            vx: Math.cos(pAng) * 205,
            vy: Math.sin(pAng) * 205,
            dmg: Math.round(mob.dmg * 0.85),
            radius: 7,
            color: '#fb923c',
            life: 2.0,
            pierce: 1,
            fromEnemy: true,
            shape: 'flame',
          });
        }
      }

      if (mob.isBoss) {
        const ep = this.config.episode;
        const bossReinc = Math.max(0, Math.floor(this.saveSnapshot?.reincarnation || 0));
        this.bossAliveSec += dt;
        const enrageStart = bossReinc === 0 ? (ep <= 3 ? 42 : 34) : bossReinc === 1 ? 28 : 20;
        const enrageRate = bossReinc >= 2 ? 0.065 : bossReinc === 1 ? 0.04 : 0.025;
        const enrageMult = 1 + Math.max(0, this.bossAliveSec - enrageStart) * enrageRate;

        // Multi-Phase Choreography: Phase 1 (>65%), Phase 2 (<=65% Frenzy), Phase 3 (<=30% Desperation)
        const prevPhase = mob.bossPhase || 1;
        const hpPct = mob.hp / Math.max(1, mob.maxHp);
        const nextPhase: 1 | 2 | 3 = hpPct <= 0.3 ? 3 : hpPct <= 0.65 ? 2 : 1;
        if (nextPhase > prevPhase) {
          mob.bossPhase = nextPhase;
          this.audio?.playCombatFoley('boss_roar', nextPhase === 3 ? 0.82 : 0.92);
          this.triggerHitstop(0.055, 0);
          this.triggerShake(6.5, 0.3, true);
          this.pulseMobileHaptic(26);
          this.pushGroundDecal(mob.x, mob.y, nextPhase === 3 ? 96 : 74, 'scorch', 7000);
          this.effects.push({
            x: mob.x,
            y: mob.y,
            radius: nextPhase === 3 ? 168 : 132,
            color: '#f43f5e',
            life: 0.55,
            maxLife: 0.55,
            kind: 'ring',
          });
          this.effects.push({
            x: mob.x,
            y: mob.y,
            radius: nextPhase === 3 ? 118 : 90,
            color: '#fde047',
            life: 0.42,
            maxLife: 0.42,
            kind: 'ring',
          });
          this.spawnParticles(mob.x, mob.y, '#f43f5e', 18);
          this.spawnParticles(mob.x, mob.y, '#fde047', 12);
          this.floatingNums.push({
            x: mob.x,
            y: mob.y - mob.radius - 26,
            text:
              nextPhase === 3
                ? this.lang === 'ko'
                  ? '페이즈 3 · 최후의 발악'
                  : 'PHASE 3 · DESPERATION'
                : this.lang === 'ko'
                  ? '페이즈 2 · 광폭화'
                  : 'PHASE 2 · FRENZY',
            color: nextPhase === 3 ? '#fda4af' : '#fde047',
            life: 1.8,
            maxLife: 1.8,
            isCrit: true,
          });
          mob.bossAttackTimer = Math.min(mob.bossAttackTimer, 0.75);
        }

        const phase = mob.bossPhase || 1;
        const phaseSpeedMult = phase === 3 ? 1.18 : phase === 2 ? 1.08 : 1;
        mob.speed = this.config.mobSpeedBase * 0.92 * phaseSpeedMult * Math.min(1.85, enrageMult);
        mob.bossAttackTimer -= dt * (isSlowed ? 0.55 : 1);
        mob.bossTelegraphTimer -= dt * (isSlowed ? 0.55 : 1);
        if (mob.bossAttackTimer <= 0) {
          const baseAtkCd = ep <= 3 ? 2.3 : ep <= 12 ? 1.95 : 1.7;
          const phaseCdMult = phase === 3 ? 0.74 : phase === 2 ? 0.86 : 1;
          mob.bossAttackTimer = baseAtkCd * phaseCdMult;
          mob.atkUntil = now + 260;
          const count = ep <= 3 ? 6 : ep <= 12 ? 9 : 12;
          const projDmgMult = ep <= 3 ? 0.7 : ep <= 12 ? 0.85 : 0.95;
          const shardDmg = Math.round(mob.dmg * projDmgMult * enrageMult);
          for (let j = 0; j < count; j++) {
            const ang = (j / count) * Math.PI * 2 + this.orbitAngle;
            this.projectiles.push({
              x: mob.x,
              y: mob.y,
              vx: Math.cos(ang) * 235,
              vy: Math.sin(ang) * 235,
              dmg: shardDmg,
              radius: 9,
              color: '#f43f5e',
              life: 2.2,
              pierce: 1,
              fromEnemy: true,
              shape: 'boss_shard',
            });
          }
          if (phase >= 2) {
            const bonusCount = 4;
            for (let j = 0; j < bonusCount; j++) {
              const ang = (j / bonusCount) * Math.PI * 2 - this.orbitAngle * 1.35 + Math.PI / 4;
              this.projectiles.push({
                x: mob.x,
                y: mob.y,
                vx: Math.cos(ang) * 285,
                vy: Math.sin(ang) * 285,
                dmg: Math.round(shardDmg * 0.9),
                radius: 8,
                color: '#fb7185',
                life: 2.0,
                pierce: 1,
                fromEnemy: true,
                shape: 'boss_shard',
              });
            }
          }
          if (phase === 3) {
            const aimAng = Math.atan2(this.playerY - mob.y, this.playerX - mob.x);
            const spread = [-0.22, 0, 0.22];
            for (let s = 0; s < spread.length; s++) {
              const ang = aimAng + spread[s];
              this.projectiles.push({
                x: mob.x,
                y: mob.y,
                vx: Math.cos(ang) * 300,
                vy: Math.sin(ang) * 300,
                dmg: Math.round(shardDmg * 1.05),
                radius: 9,
                color: '#f43f5e',
                life: 2.1,
                pierce: 1,
                fromEnemy: true,
                shape: 'lance',
              });
            }
          }
        }
        if (mob.bossTelegraphTimer <= 0) {
          const actSpec = (mob as unknown as { __actBossSpec?: DiaActBossSpec }).__actBossSpec;
          const baseTeleInterval = ep <= 3 ? 3.6 : ep <= 12 ? 3.1 : 2.75;
          const phaseTeleMult = phase === 3 ? 0.8 : phase === 2 ? 0.9 : 1;
          mob.bossTelegraphTimer = baseTeleInterval * phaseTeleMult * (actSpec?.telegraphIntervalMult || 1);
          const teleRadius = ep <= 3 ? 76 : ep <= 12 ? 88 : 96;
          const teleDmgMult = ep <= 3 ? 1.35 : ep <= 12 ? 1.6 : 1.85;
          const teleDmg = Math.round(mob.dmg * teleDmgMult * enrageMult);
          this.zones.push({
            x: this.playerX,
            y: this.playerY,
            radius: teleRadius,
            kind: 'boss_telegraph',
            life: 1.25,
            maxLife: 1.25,
            dmg: teleDmg,
          });
          if (phase === 2) {
            const mvMag = Math.hypot(this.autoSteerX, this.autoSteerY);
            const dirX = mvMag > 0.15 ? this.autoSteerX / mvMag : this.playerFacingLeft ? -1 : 1;
            const dirY = mvMag > 0.15 ? this.autoSteerY / mvMag : 0;
            this.zones.push({
              x: this.playerX + dirX * 115,
              y: this.playerY + dirY * 115,
              radius: Math.round(teleRadius * 0.88),
              kind: 'boss_telegraph',
              life: 1.45,
              maxLife: 1.45,
              dmg: Math.round(teleDmg * 0.9),
            });
          } else if (phase === 3) {
            const aimAng = Math.atan2(this.playerY - mob.y, this.playerX - mob.x);
            const perpX = -Math.sin(aimAng);
            const perpY = Math.cos(aimAng);
            this.zones.push({
              x: this.playerX + perpX * 110,
              y: this.playerY + perpY * 110,
              radius: Math.round(teleRadius * 0.84),
              kind: 'boss_telegraph',
              life: 1.35,
              maxLife: 1.35,
              dmg: Math.round(teleDmg * 0.9),
            });
            this.zones.push({
              x: this.playerX - perpX * 110,
              y: this.playerY - perpY * 110,
              radius: Math.round(teleRadius * 0.84),
              kind: 'boss_telegraph',
              life: 1.45,
              maxLife: 1.45,
              dmg: Math.round(teleDmg * 0.9),
            });
          }
        }
      }

      // Colosseum AI Gladiator telegraphed arena slam (dodgeable via Perfect Dodge, AAA-033)
      if (this.config.mode === 'colosseum' && !mob.isBoss && mob.isElite && mob.hp > 0) {
        mob.bossTelegraphTimer -= dt * (isSlowed ? 0.55 : 1);
        if (mob.bossTelegraphTimer <= 0 && dist < 340) {
          mob.bossTelegraphTimer = 3.2;
          mob.atkUntil = now + 320;
          this.audio?.playCombatFoley('skill_flame', 0.68);
          this.effects.push({
            x: mob.x,
            y: mob.y,
            radius: 54,
            color: '#f59e0b',
            life: 0.34,
            maxLife: 0.34,
            kind: 'ring',
          });
          this.zones.push({
            x: this.playerX,
            y: this.playerY,
            radius: 76,
            kind: 'boss_telegraph',
            life: 1.15,
            maxLife: 1.15,
            dmg: Math.max(10, Math.round(mob.dmg * 1.35)),
          });
        }
      }

      if (!mob.isBoss && mob.isElite && mob.eliteAffix === 'frost') {
        mob.eliteAffixTimer = (mob.eliteAffixTimer ?? 2.8) - dt * (isSlowed ? 0.55 : 1);
        if (mob.eliteAffixTimer <= 0 && dist < 240) {
          mob.eliteAffixTimer = 3.6;
          this.effects.push({
            x: mob.x,
            y: mob.y,
            radius: 82,
            color: '#38bdf8',
            life: 0.36,
            maxLife: 0.36,
            kind: 'ring',
          });
          this.spawnParticles(mob.x, mob.y, '#7dd3fc', 10);
          if (dist <= 82) {
            if (this.perfectDodgeWindow > 0 && this.perfectDodgeCd <= 0) {
              this.triggerPerfectDodge(mob.x, mob.y, now);
            } else if (this.invincibleTimer <= 0) {
              (this as any).__diaIncomingDmgKind = 'frost';
              (this as any).__diaIncomingAttackerMob = mob;
              this.applyDamageToPlayer(Math.max(1, Math.round(mob.dmg * 0.55)), stats.armor);
            }
          }
        }
      }
      if (dist <= mob.radius + 26 && this.perfectDodgeWindow > 0 && this.perfectDodgeCd <= 0) {
        this.triggerPerfectDodge(mob.x, mob.y, now);
      }
      if (dist <= mob.radius + 18 && this.invincibleTimer <= 0) {
        mob.atkUntil = now + 240;
        (this as any).__diaIncomingDmgKind = 'melee';
        (this as any).__diaIncomingAttackerMob = mob;
        this.applyDamageToPlayer(mob.dmg, stats.armor);
        if (!mob.isBoss && mob.isElite && mob.eliteAffix === 'vampiric' && mob.hp > 0) {
          mob.hp = Math.min(mob.maxHp, mob.hp + Math.max(1, Math.round(mob.maxHp * 0.08)));
          this.spawnParticles(mob.x, mob.y, '#e879f9', 6);
        }
      }
    }

    // Update Ignis Ultimate Meteor Summon spawner & falling meteors (3s random barrage -> 3s burning craters)
    if (this.ultMeteorRainTimer > 0) {
      this.ultMeteorRainTimer = Math.max(0, this.ultMeteorRainTimer - dt);
      this.ultMeteorSpawnAcc += dt;
      while (this.ultMeteorSpawnAcc >= 0.28 && this.ultMeteors.length < 14) {
        this.ultMeteorSpawnAcc -= 0.28;
        const aliveMobs = this.mobs.filter((m) => m.hp > 0);
        const pickMob =
          aliveMobs.length > 0 && Math.random() < 0.65
            ? aliveMobs[Math.floor(Math.random() * aliveMobs.length)]
            : null;
        const ang = Math.random() * Math.PI * 2;
        const dist = 50 + Math.random() * 210;
        const tx = pickMob
          ? pickMob.x + (Math.random() - 0.5) * 44
          : this.playerX + Math.cos(ang) * dist;
        const ty = pickMob
          ? pickMob.y + (Math.random() - 0.5) * 44
          : this.playerY + Math.sin(ang) * dist;
        this.ultMeteors.push({
          startX: tx - 140 - Math.random() * 50,
          startY: ty - 300 - Math.random() * 60,
          targetX: tx,
          targetY: ty,
          progress: 0,
          duration: 0.42,
          radius: 88,
        });
      }
    }
    for (let i = this.ultMeteors.length - 1; i >= 0; i--) {
      const mt = this.ultMeteors[i];
      mt.progress += dt / mt.duration;
      if (mt.progress >= 1) {
        this.audio?.playCombatFoley('skill_flame', 0.78);
        this.triggerShake(3.2, 0.14);
        this.pushGroundDecal(mt.targetX, mt.targetY, mt.radius * 0.9, 'scorch', 6500);
        this.effects.push({
          x: mt.targetX,
          y: mt.targetY,
          radius: mt.radius * 1.15,
          color: '#fb923c',
          life: 0.34,
          maxLife: 0.34,
          kind: 'ring',
        });
        this.spawnParticles(mt.targetX, mt.targetY, '#fb923c', 12);
        this.spawnParticles(mt.targetX, mt.targetY, '#fde047', 6);
        this.zones.push({
          x: mt.targetX,
          y: mt.targetY,
          radius: mt.radius,
          kind: 'meteor_burn',
          life: 3.0,
          maxLife: 3.0,
          tickAcc: 0.35,
        });
        const hitMobs = this.queryMobsInRadius(mt.targetX, mt.targetY, mt.radius + 16, this.queryBuf);
        for (let k = 0; k < hitMobs.length; k++) {
          const foe = hitMobs[k];
          if (foe.hp <= 0) continue;
          const impactDmg = this.getUltimateDamage(foe, 1.9, 0.32, 0.08, 55);
          this.damageMob(foe, impactDmg, stats, now, 26);
          if (foe.hp > 0) this.applyElementalEffect(foe, 'flame', impactDmg, stats, now);
          if (this.status !== 'running') break;
        }
        this.ultMeteors.splice(i, 1);
      }
    }

    // Update Zones in-place (zero array allocation; includes Boss Telegraph + 4 Hero Ultimate zones)
    let zWrite = 0;
    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i];
      z.life -= dt;
      if (z.kind === 'boss_telegraph' && z.life <= 0.12 && !z.detonated) {
        z.detonated = true;
        this.triggerShake(1.8, 0.1);
        this.pushGroundDecal(z.x, z.y, z.radius * 0.85, 'scorch', 6500);
        this.spawnParticles(z.x, z.y, '#ef4444', 18);
        if (this.invincibleTimer <= 0) {
          const zdx = this.playerX - z.x;
          const zdy = this.playerY - z.y;
          const zr = z.radius + 10;
          if (zdx * zdx + zdy * zdy <= zr * zr) {
            (this as any).__diaIncomingDmgKind = 'spell';
            (this as any).__diaIncomingAttackerMob = null;
            this.applyDamageToPlayer(z.dmg || 22, stats.armor);
          }
        }
      } else if (z.kind === 'wind_song' && z.life > 0) {
        // Silia Song of the Wind: Regenerates player HP continuously while inside the emerald tailwind circle
        z.tickAcc = (z.tickAcc || 0) + dt;
        if (z.tickAcc >= 0.3) {
          z.tickAcc -= 0.3;
          const dx = this.playerX - z.x;
          const dy = this.playerY - z.y;
          if (dx * dx + dy * dy <= z.radius * z.radius && this.hp > 0 && this.hp < this.maxHp) {
            const heal = Math.max(8, Math.round(this.maxHp * 0.06));
            this.hp = Math.min(this.maxHp, this.hp + heal);
            this.spawnParticles(this.playerX, this.playerY, '#4ade80', 4);
            this.pushFloatingNum({
              x: this.playerX + (Math.random() - 0.5) * 18,
              y: this.playerY - 26,
              text: `+${heal}`,
              color: '#4ade80',
              life: 0.75,
            });
          }
        }
      } else if (z.kind === 'meteor_burn' && z.life > 0) {
        // Ignis Meteor Crater: Deals ongoing fire damage for 3s to enemies standing in the burning crater
        z.tickAcc = (z.tickAcc || 0) + dt;
        if (z.tickAcc >= 0.4) {
          z.tickAcc -= 0.4;
          const burned = this.queryMobsInRadius(z.x, z.y, z.radius + 12, this.queryBuf);
          for (let k = 0; k < burned.length; k++) {
            const foe = burned[k];
            if (foe.hp <= 0) continue;
            const burnDmg = this.getUltimateDamage(foe, 0.85, 0.14, 0.032, 24);
            foe.burnTimer = Math.max(foe.burnTimer || 0, 3.0);
            foe.burnDps = Math.max(foe.burnDps || 0, burnDmg);
            this.damageMob(foe, burnDmg, stats, now);
            if (foe.hp > 0) this.applyElementalEffect(foe, 'flame', burnDmg, stats, now);
            if (this.status !== 'running') break;
          }
        }
      } else if (z.kind === 'quake_slam' && z.life > 0) {
        // Grimli Earthquake Slam: Slows all enemies inside the quake zone for 3s continuously
        z.tickAcc = (z.tickAcc || 0) + dt;
        if (z.tickAcc >= 0.25) {
          z.tickAcc -= 0.25;
          const quaked = this.queryMobsInRadius(z.x, z.y, z.radius + 14, this.queryBuf);
          for (let k = 0; k < quaked.length; k++) {
            const foe = quaked[k];
            if (foe.hp <= 0) continue;
            foe.slowTimer = Math.max(foe.slowTimer || 0, 3.0);
            foe.chillUntil = Math.max(foe.chillUntil, now + 3000);
          }
        }
      }
      if (z.life > 0) {
        this.zones[zWrite++] = z;
      }
    }
    this.zones.length = zWrite;

    // Update Projectiles (Spatial Hash Grid + in-place compaction)
    let pWrite = 0;
    for (let i = 0; i < this.projectiles.length; i++) {
      const proj = this.projectiles[i];
      proj.life -= dt;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      if (proj.fromEnemy) {
        const pdx = proj.x - this.playerX;
        const pdy = proj.y - this.playerY;
        const pr = proj.radius + 14;
        if (pdx * pdx + pdy * pdy <= pr * pr) {
          if (this.perfectDodgeWindow > 0 && this.perfectDodgeCd <= 0) {
            this.triggerPerfectDodge(proj.x, proj.y, now);
            // AAA-041: Perfect-Dodge Projectile Deflection — reflect enemy projectile back as empowered Astral blade
            proj.fromEnemy = false;
            proj.vx = -proj.vx * 1.9;
            proj.vy = -proj.vy * 1.9;
            proj.dmg = Math.max(proj.dmg * 2, Math.round(stats.attackPower * 1.65));
            proj.pierce = 2;
            proj.life = 1.4;
            proj.staggerPower = 36;
            proj.element = 'astral';
            proj.color = '#7dd3fc';
            proj.shape = 'blade';
            proj.canExecute = true;
            this.effects.push({
              x: proj.x,
              y: proj.y,
              radius: 68,
              color: '#7dd3fc',
              life: 0.3,
              maxLife: 0.3,
              kind: 'ring',
            });
            this.pushFloatingNum({
              x: proj.x,
              y: proj.y - 26,
              text: this.lang === 'ko' ? '탄환 반사!' : 'DEFLECT!',
              color: '#fde047',
              life: 1.05,
              isCrit: true,
            });
          } else if (this.invincibleTimer <= 0) {
            (this as any).__diaIncomingDmgKind = 'projectile';
            (this as any).__diaIncomingAttackerMob = null;
            this.applyDamageToPlayer(proj.dmg, stats.armor);
            proj.life = 0;
          }
        }
      } else if (proj.life > 0) {
        const candidates = this.queryMobsInRadius(proj.x, proj.y, proj.radius + 42, this.queryBuf);
        for (let k = 0; k < candidates.length; k++) {
          const mob = candidates[k];
          if (mob.hp <= 0) continue;
          const mdx = proj.x - mob.x;
          const mdy = proj.y - mob.y;
          const hitR = proj.radius + mob.radius;
          if (mdx * mdx + mdy * mdy <= hitR * hitR) {
            this.damageMob(mob, proj.dmg, stats, now, proj.staggerPower ?? 6, Boolean(proj.canExecute));
            if (this.status !== 'running') return;
            if (proj.element && mob.hp > 0) {
              this.applyElementalEffect(mob, proj.element, proj.dmg, stats, now);
              if (this.status !== 'running') return;
            }
            proj.pierce -= 1;
            if (proj.pierce <= 0) {
              proj.life = 0;
              break;
            }
          }
        }
      }
      if (proj.life > 0) {
        this.projectiles[pWrite++] = proj;
      }
    }
    this.projectiles.length = pWrite;
    if (this.status !== 'running') return;

    let mWrite = 0;
    for (let i = 0; i < this.mobs.length; i++) {
      if (this.mobs[i].hp > 0) {
        this.mobs[mWrite++] = this.mobs[i];
      }
    }
    this.mobs.length = mWrite;

    // Collect & Auto-Cap Drops (in-place compaction)
    const maxDrops = this.getMaxDrops();
    while (this.drops.length > maxDrops) {
      const idx = this.drops.findIndex((d) => d.kind === 'xp' || d.kind === 'gold');
      if (idx === -1) break;
      const absorbed = this.drops.splice(idx, 1)[0];
      if (absorbed.kind === 'xp') this.gainArenaXp(absorbed.value);
      else if (absorbed.kind === 'gold') this.goldEarned += Math.round(absorbed.value * (1 + stats.goldGain / 100));
    }

    let dWrite = 0;
    for (let i = 0; i < this.drops.length; i++) {
      const dr = this.drops[i];
      const dx = dr.x - this.playerX;
      const dy = dr.y - this.playerY;
      const dSq = dx * dx + dy * dy;
      if (dSq <= 115 * 115) {
        const d = Math.max(1, Math.sqrt(dSq));
        dr.x -= (dx / d) * 360 * dt;
        dr.y -= (dy / d) * 360 * dt;
      }
      if (dSq <= 26 * 26) {
        if (dr.kind === 'xp') this.gainArenaXp(dr.value);
        else if (dr.kind === 'gold') this.goldEarned += Math.round(dr.value * (1 + stats.goldGain / 100));
        else if (dr.kind === 'hp') {
          this.hp = Math.min(this.maxHp, this.hp + dr.value);
          this.audio.play('heal');
        } else if (dr.kind === 'equip' && dr.equip) {
          this.itemsEarned.push(dr.equip);
          this.audio.play('loot');
          this.spawnParticles(this.playerX, this.playerY, '#fbbf24', 12);
          const d2Meta = (dr.equip as unknown as { __diaDrop?: { kind?: string; item?: { rarity?: string; itemCategory?: string } } }).__diaDrop;
          const d2Kind = d2Meta?.kind;
          const isCharm = d2Meta?.item?.itemCategory === 'charm';
          const tagKo =
            d2Kind === 'potion'
              ? '[물약]'
              : d2Kind === 'rune'
                ? '[룬]'
                : d2Kind === 'gem'
                  ? '[보석]'
                  : isCharm
                    ? '[참]'
                    : '[장비]';
          const tagEn =
            d2Kind === 'potion'
              ? '[Potion]'
              : d2Kind === 'rune'
                ? '[Rune]'
                : d2Kind === 'gem'
                  ? '[Gem]'
                  : isCharm
                    ? '[Charm]'
                    : '[Gear]';
          const d2Rar = d2Meta?.item?.rarity;
          const dropColor =
            d2Kind === 'potion'
              ? '#fda4af'
              : d2Kind === 'rune'
                ? '#fb923c'
                : d2Kind === 'gem'
                  ? '#c084fc'
                  : d2Rar === 'unique' || d2Rar === 'runeword'
                    ? '#d4a359'
                    : d2Rar === 'set'
                      ? '#4ade80'
                      : d2Rar === 'rare'
                        ? '#facc15'
                        : d2Rar === 'magic'
                          ? '#93c5fd'
                          : '#fbbf24';
          this.pushFloatingNum({
            x: this.playerX,
            y: this.playerY - 28,
            text: this.lang === 'ko' ? `${tagKo} ${dr.equip.nameKo}` : `${tagEn} ${dr.equip.nameEn}`,
            color: dropColor,
            life: 1.15,
          });
        }
      } else {
        this.drops[dWrite++] = dr;
      }
    }
    this.drops.length = dWrite;

    let eWrite = 0;
    for (let i = 0; i < this.effects.length; i++) {
      const ef = this.effects[i];
      ef.life -= dt;
      if (ef.life > 0) this.effects[eWrite++] = ef;
    }
    this.effects.length = eWrite;

    let ptWrite = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life > 0) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        this.particles[ptWrite++] = p;
      }
    }
    this.particles.length = ptWrite;

    let fWrite = 0;
    for (let i = 0; i < this.floatingNums.length; i++) {
      const f = this.floatingNums[i];
      f.life -= dt;
      if (f.life > 0) {
        const maxL = f.maxLife || 0.85;
        const prog = Math.max(0, Math.min(1, 1 - f.life / maxL));
        f.y -= 44 * (1 - prog * 0.62) * dt;
        this.floatingNums[fWrite++] = f;
      }
    }
    this.floatingNums.length = fWrite;
  }

  private fireActiveSkill(skillId: string): void {
    const sk = QUEST_ACTIVE_SKILLS.find((s) => s.id === skillId);
    if (!sk) return;
    const lv = this.activeSkills[skillId] || 1;
    const stats = this.cachedStats;
    const cd = Math.max(0.55, sk.baseCooldown * (1 - stats.cooldownReduction / 100));
    this.skillTimers[skillId] = cd;
    this.skillCooldowns[skillId] = Date.now() + cd * 1000;
    this.mp = Math.max(0, this.mp - sk.mpCost);
    const dmg = Math.round((sk.baseDamage + stats.attackPower * 0.8) * (1 + (lv - 1) * 0.22));
    const now = Date.now();
    this.triggerPlayerAtkAnim(now, 240);
    // AAA-045: Prime Spellblade Weave for next primary attack within 2.4s
    this.spellbladeTimer = 2.4;
    this.spellbladeColor = sk.color || '#fde047';

    if (sk.pattern === 'wind_volley') {
      const target = this.findNearestMob();
      const baseAng = target ? Math.atan2(target.y - this.playerY, target.x - this.playerX) : 0;
      const projCount = Math.min(5, 1 + Math.floor(lv / 2));
      const half = (projCount - 1) / 2;
      for (let i = 0; i < projCount; i++) {
        const ang = baseAng + (i - half) * 0.18;
        this.projectiles.push({
          x: this.playerX,
          y: this.playerY,
          vx: Math.cos(ang) * 400,
          vy: Math.sin(ang) * 400,
          dmg,
          radius: 9,
          color: sk.color,
          life: 1.15,
          pierce: 2,
          shape: 'arrow',
        });
      }
      this.audio?.playCombatFoley('slash', 1.18);
      this.spawnParticles(this.playerX, this.playerY, sk.color, 8);
    } else if (sk.pattern === 'ember_wave') {
      const orbCount = lv >= 7 ? 8 : lv >= 4 ? 6 : 4;
      const waveRadius = Math.min(145, sk.baseRadius + (lv - 1) * 8);
      for (let k = 0; k < orbCount; k++) {
        const ang = (k * Math.PI * 2) / orbCount + this.orbitAngle * 0.5;
        this.projectiles.push({
          x: this.playerX,
          y: this.playerY,
          vx: Math.cos(ang) * 310,
          vy: Math.sin(ang) * 310,
          dmg: Math.max(8, Math.round(dmg * 0.52)),
          radius: 10,
          color: '#fb923c',
          life: 0.72,
          pierce: 2,
          element: 'flame',
          shape: 'flame',
        });
      }
      this.audio?.playCombatFoley('skill_flame', 1.06);
      this.zones.push({ x: this.playerX, y: this.playerY, radius: waveRadius, kind: 'meteor_crater', life: 0.9, maxLife: 0.9 });
      this.effects.push({ x: this.playerX, y: this.playerY, radius: waveRadius, color: sk.color, life: 0.35, maxLife: 0.35, kind: 'ring' });
      this.spawnParticles(this.playerX, this.playerY, '#fb923c', 12);
    } else if (sk.pattern === 'flame_meteor') {
      const meteorRadius = Math.min(132, sk.baseRadius + (lv - 1) * 9);
      const impactCount = lv >= 6 ? 2 : 1;
      this.audio?.playCombatFoley('skill_flame', 0.86);
      this.triggerShake(3.4, 0.16);
      for (let mIdx = 0; mIdx < impactCount; mIdx++) {
        const target =
          mIdx === 0
            ? this.findNearestMob() || { x: this.playerX + 80, y: this.playerY }
            : { x: this.playerX - 75, y: this.playerY + 55 };
        this.zones.push({ x: target.x, y: target.y, radius: meteorRadius, kind: 'meteor_crater', life: 1.6, maxLife: 1.6 });
        this.pushGroundDecal(target.x, target.y, meteorRadius * 0.85, 'scorch', 6000);
        this.spawnParticles(target.x, target.y, '#fb923c', 14);
        const near = this.queryMobsInRadius(target.x, target.y, meteorRadius + 40, this.queryBuf);
        for (let i = 0; i < near.length; i++) {
          const m = near[i];
          if (m.hp <= 0) continue;
          const dx = m.x - target.x;
          const dy = m.y - target.y;
          const r = meteorRadius + m.radius;
          if (dx * dx + dy * dy <= r * r) {
            const hitDmg = Math.round(dmg * 1.25);
            this.damageMob(m, hitDmg, stats, now, 12);
            if (this.status !== 'running') return;
            if (m.hp > 0) this.applyElementalEffect(m, 'flame', hitDmg, stats, now);
          }
        }
      }
    } else if (sk.pattern === 'frost_nova') {
      const novaRadius = Math.min(158, sk.baseRadius + (lv - 1) * 10);
      this.audio?.playCombatFoley('skill_frost', 1.0);
      this.zones.push({ x: this.playerX, y: this.playerY, radius: novaRadius, kind: 'frost_nova', life: 1.3, maxLife: 1.3 });
      this.pushGroundDecal(this.playerX, this.playerY, novaRadius * 0.85, 'frost', 5500);
      this.spawnParticles(this.playerX, this.playerY, '#38bdf8', 12);
      const near = this.queryMobsInRadius(this.playerX, this.playerY, novaRadius + 40, this.queryBuf);
      for (let i = 0; i < near.length; i++) {
        const m = near[i];
        if (m.hp <= 0) continue;
        const dx = m.x - this.playerX;
        const dy = m.y - this.playerY;
        const r = novaRadius + m.radius;
        if (dx * dx + dy * dy <= r * r) {
          m.chillUntil = Math.max(m.chillUntil || 0, now + 2800);
          this.damageMob(m, dmg, stats, now, 10);
          if (this.status !== 'running') return;
          if (m.hp > 0) this.applyElementalEffect(m, 'frost', dmg, stats, now);
        }
      }
    } else if (sk.pattern === 'star_beam') {
      const beamLen = Math.min(320, sk.baseRadius + (lv - 1) * 20);
      const target = this.findNearestMob();
      const ang = target ? Math.atan2(target.y - this.playerY, target.x - this.playerX) : 0;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      this.audio?.playCombatFoley('skill_astral', 1.04);
      this.triggerCamKick(-cosA, -sinA, 3.0);
      this.effects.push({ x: this.playerX, y: this.playerY, radius: beamLen, color: sk.color, life: 0.32, maxLife: 0.32, kind: 'beam', angle: ang });
      const near = this.queryMobsInRadius(this.playerX, this.playerY, beamLen + 48, this.queryBuf);
      for (let i = 0; i < near.length; i++) {
        const m = near[i];
        if (m.hp <= 0) continue;
        const dx = m.x - this.playerX;
        const dy = m.y - this.playerY;
        const proj = dx * cosA + dy * sinA;
        const perp = Math.abs(-dx * sinA + dy * cosA);
        if (proj >= -10 && proj <= beamLen && perp <= m.radius + 26) {
          const hitDmg = Math.round(dmg * 1.15);
          this.damageMob(m, hitDmg, stats, now, 12);
          if (this.status !== 'running') return;
          if (m.hp > 0) this.applyElementalEffect(m, 'astral', hitDmg, stats, now);
        }
      }
    } else if (sk.pattern === 'thunder_chain') {
      const hitIds = new Set<string>();
      const pts: Array<{ x: number; y: number }> = [{ x: this.playerX, y: this.playerY }];
      let curX = this.playerX;
      let curY = this.playerY;
      const maxHops = Math.min(5, 2 + Math.floor((lv - 1) / 2));
      for (let hop = 0; hop < maxHops; hop++) {
        let best: ArenaMob | null = null;
        let bestDSq = 220 * 220;
        const near = this.queryMobsInRadius(curX, curY, 220, this.queryBuf);
        for (let i = 0; i < near.length; i++) {
          const m = near[i];
          if (m.hp <= 0 || hitIds.has(m.id)) continue;
          const dx = m.x - curX;
          const dy = m.y - curY;
          const dSq = dx * dx + dy * dy;
          if (dSq < bestDSq) {
            bestDSq = dSq;
            best = m;
          }
        }
        if (!best) break;
        hitIds.add(best.id);
        pts.push({ x: best.x, y: best.y });
        this.damageMob(best, dmg, stats, now, 10);
        if (this.status !== 'running') return;
        if (best.hp > 0) this.applyElementalEffect(best, 'lightning', dmg, stats, now);
        this.spawnParticles(best.x, best.y, '#60a5fa', 6);
        curX = best.x;
        curY = best.y;
      }
      if (pts.length > 1) {
        this.audio?.playCombatFoley('skill_lightning', 1.0);
        this.effects.push({ x: this.playerX, y: this.playerY, radius: 0, color: '#60a5fa', life: 0.25, maxLife: 0.25, kind: 'lightning', points: pts });
      }
    } else {
      const shockRadius = Math.min(142, sk.baseRadius + (lv - 1) * 9);
      const zoneKind = sk.pattern === 'orbit_blades' ? 'star_circle' : 'abyss_vortex';
      this.audio?.playCombatFoley('skill_astral', 0.92);
      this.zones.push({ x: this.playerX, y: this.playerY, radius: shockRadius, kind: zoneKind, life: 0.85, maxLife: 0.85 });
      this.effects.push({ x: this.playerX, y: this.playerY, radius: shockRadius, color: sk.color, life: 0.35, maxLife: 0.35, kind: 'ring' });
      this.spawnParticles(this.playerX, this.playerY, sk.color, 10);
      const near = this.queryMobsInRadius(this.playerX, this.playerY, shockRadius + 40, this.queryBuf);
      for (let i = 0; i < near.length; i++) {
        const m = near[i];
        if (m.hp <= 0) continue;
        const dx = m.x - this.playerX;
        const dy = m.y - this.playerY;
        const r = shockRadius + m.radius;
        if (dx * dx + dy * dy <= r * r) {
          this.damageMob(m, dmg, stats, now, 10);
          if (this.status !== 'running') return;
          if (m.hp > 0) this.applyElementalEffect(m, 'astral', dmg, stats, now);
        }
      }
    }
  }

  /**
   * Elemental Marks & 4-Way Elemental Reaction Detonations (AAA-025):
   * - Thermal Shatter (Flame <-> Frost): high burst AOE + heavy boss stagger
   * - Superconduct (Lightning <-> Frost): AOE arc + 4.5s Defense Shred (+25% dmg taken)
   * - Overload (Lightning <-> Flame): explosive knockback AOE + scorch + heavy stagger
   * - Astral Resonance (Astral -> any mark): radiant burst + dash cooldown refund + fever extension
   */
  private applyElementalEffect(
    mob: ArenaMob,
    element: 'flame' | 'frost' | 'lightning' | 'astral',
    baseDmg: number,
    stats: ReturnType<typeof computeHeroTotalStats>,
    now: number,
  ): void {
    if (mob.hp <= 0 || this.status !== 'running') return;
    const hasBurn = (mob.burnTimer || 0) > 0;
    const hasChill = mob.chillUntil > now || (mob.slowTimer || 0) > 0;
    const hasShock = (mob.shockUntil || 0) > now;
    const canReact = now >= (mob.elemReactCdUntil || 0);

    if (canReact) {
      if ((element === 'flame' && hasChill) || (element === 'frost' && hasBurn)) {
        // 1) THERMAL SHATTER (열충격 파쇄)
        mob.elemReactCdUntil = now + 650;
        if (element === 'flame') {
          mob.chillUntil = 0;
          mob.slowTimer = 0;
        } else {
          mob.burnTimer = 0;
        }
        const burstDmg = Math.max(36, Math.round(baseDmg * 0.68));
        const radius = 98;
        this.audio?.playCombatFoley('elem_reaction', 0.92);
        this.triggerHitstop(0.024, 240);
        this.triggerCamKick(mob.x - this.playerX, mob.y - this.playerY, 3.8);
        this.pulseMobileHaptic(14);
        this.effects.push({ x: mob.x, y: mob.y, radius, color: '#fb923c', life: 0.36, maxLife: 0.36, kind: 'ring' });
        this.effects.push({ x: mob.x, y: mob.y, radius: radius * 0.68, color: '#38bdf8', life: 0.28, maxLife: 0.28, kind: 'ring' });
        this.spawnParticles(mob.x, mob.y, '#38bdf8', 9);
        this.spawnParticles(mob.x, mob.y, '#fb923c', 9);
        this.pushFloatingNum({
          x: mob.x,
          y: mob.y - mob.radius - 26,
          text: this.lang === 'ko' ? '열충격 파쇄!' : 'THERMAL SHATTER!',
          color: '#7dd3fc',
          life: 1.05,
          isCrit: true,
        });
        const aoe = this.queryMobsInRadius(mob.x, mob.y, radius + 34, this.reactionQueryBuf);
        for (let i = 0; i < aoe.length; i++) {
          const foe = aoe[i];
          if (foe.hp <= 0) continue;
          const dx = foe.x - mob.x;
          const dy = foe.y - mob.y;
          const lim = radius + foe.radius;
          if (dx * dx + dy * dy <= lim * lim) {
            this.damageMob(foe, burstDmg, stats, now, 28);
            if (this.status !== 'running') return;
          }
        }
        return;
      }

      if ((element === 'lightning' && hasChill) || (element === 'frost' && hasShock)) {
        // 2) SUPERCONDUCT (초전도 · 방어파괴)
        mob.elemReactCdUntil = now + 650;
        if (element === 'lightning') {
          mob.chillUntil = 0;
          mob.slowTimer = 0;
        } else {
          mob.shockUntil = 0;
        }
        const arcDmg = Math.max(28, Math.round(baseDmg * 0.48));
        const radius = 110;
        this.audio?.playCombatFoley('elem_reaction', 1.14);
        this.pulseMobileHaptic(12);
        this.pushGroundDecal(mob.x, mob.y, 54, 'lightning', 4200);
        this.effects.push({ x: mob.x, y: mob.y, radius, color: '#67e8f9', life: 0.34, maxLife: 0.34, kind: 'ring' });
        this.effects.push({ x: mob.x, y: mob.y, radius: radius * 0.65, color: '#c084fc', life: 0.28, maxLife: 0.28, kind: 'ring' });
        this.spawnParticles(mob.x, mob.y, '#67e8f9', 10);
        this.pushFloatingNum({
          x: mob.x,
          y: mob.y - mob.radius - 26,
          text: this.lang === 'ko' ? '초전도! 방어파괴' : 'SUPERCONDUCT! DEF↓',
          color: '#c4b5fd',
          life: 1.05,
          isCrit: true,
        });
        const aoe = this.queryMobsInRadius(mob.x, mob.y, radius + 34, this.reactionQueryBuf);
        for (let i = 0; i < aoe.length; i++) {
          const foe = aoe[i];
          if (foe.hp <= 0) continue;
          const dx = foe.x - mob.x;
          const dy = foe.y - mob.y;
          const lim = radius + foe.radius;
          if (dx * dx + dy * dy <= lim * lim) {
            foe.defShredUntil = Math.max(foe.defShredUntil || 0, now + 4500);
            this.damageMob(foe, arcDmg, stats, now, 20);
            if (this.status !== 'running') return;
          }
        }
        return;
      }

      if ((element === 'lightning' && hasBurn) || (element === 'flame' && hasShock)) {
        // 3) OVERLOAD BLAST (과부하 폭발)
        mob.elemReactCdUntil = now + 650;
        if (element === 'lightning') {
          mob.burnTimer = 0;
        } else {
          mob.shockUntil = 0;
        }
        const blastDmg = Math.max(40, Math.round(baseDmg * 0.72));
        const radius = 114;
        this.audio?.playCombatFoley('elem_reaction', 0.84);
        this.triggerHitstop(0.028, 260);
        this.triggerShake(4.4, 0.2);
        this.pulseMobileHaptic(18);
        this.pushGroundDecal(mob.x, mob.y, 58, 'scorch', 5200);
        this.effects.push({ x: mob.x, y: mob.y, radius, color: '#f43f5e', life: 0.38, maxLife: 0.38, kind: 'ring' });
        this.effects.push({ x: mob.x, y: mob.y, radius: radius * 0.62, color: '#fb923c', life: 0.28, maxLife: 0.28, kind: 'ring' });
        this.spawnParticles(mob.x, mob.y, '#fb7185', 12);
        this.pushFloatingNum({
          x: mob.x,
          y: mob.y - mob.radius - 26,
          text: this.lang === 'ko' ? '과부하 폭발!' : 'OVERLOAD!',
          color: '#fda4af',
          life: 1.05,
          isCrit: true,
        });
        const aoe = this.queryMobsInRadius(mob.x, mob.y, radius + 34, this.reactionQueryBuf);
        for (let i = 0; i < aoe.length; i++) {
          const foe = aoe[i];
          if (foe.hp <= 0) continue;
          const dx = foe.x - mob.x;
          const dy = foe.y - mob.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= radius + foe.radius) {
            this.damageMob(foe, blastDmg, stats, now, 32);
            if (this.status !== 'running') return;
            if (!foe.isBoss && foe.hp > 0) {
              const nx = dist > 0.1 ? dx / dist : Math.cos(i * 1.7);
              const ny = dist > 0.1 ? dy / dist : Math.sin(i * 1.7);
              foe.x += nx * 28;
              foe.y += ny * 28;
              if (this.config.mode === 'colosseum') {
                const cd = Math.hypot(foe.x, foe.y);
                if (cd > COLOSSEUM_ARENA_RADIUS - 24) {
                  const sc = (COLOSSEUM_ARENA_RADIUS - 24) / cd;
                  foe.x *= sc;
                  foe.y *= sc;
                }
              }
            }
          }
        }
        return;
      }

      if (element === 'astral' && (hasBurn || hasChill || hasShock)) {
        // 4) ASTRAL RESONANCE (성광 공명 · 대시 쿨감)
        mob.elemReactCdUntil = now + 650;
        const resDmg = Math.max(30, Math.round(baseDmg * 0.55));
        this.dashCooldown = Math.max(0, this.dashCooldown - 0.45);
        if (this.feverTimer > 0) {
          this.feverTimer = Math.min(8.0, this.feverTimer + 0.6);
        }
        this.audio?.playCombatFoley('elem_reaction', 1.22);
        this.pulseMobileHaptic(10);
        this.effects.push({ x: mob.x, y: mob.y, radius: 78, color: '#fde047', life: 0.32, maxLife: 0.32, kind: 'ring' });
        this.spawnParticles(mob.x, mob.y, '#fde047', 10);
        this.pushFloatingNum({
          x: mob.x,
          y: mob.y - mob.radius - 26,
          text: this.lang === 'ko' ? '성광 공명!' : 'ASTRAL RESONANCE!',
          color: '#fde047',
          life: 1.0,
          isCrit: true,
        });
        this.damageMob(mob, resDmg, stats, now, 22);
        return;
      }
    }

    // No reaction triggered -> apply or refresh elemental mark
    if (element === 'flame') {
      mob.burnTimer = Math.max(mob.burnTimer || 0, 3.0);
      mob.burnDps = Math.max(mob.burnDps || 0, Math.max(16, Math.round(baseDmg * 0.28)));
    } else if (element === 'frost') {
      mob.chillUntil = Math.max(mob.chillUntil || 0, now + 2800);
    } else if (element === 'lightning') {
      mob.shockUntil = Math.max(mob.shockUntil || 0, now + 3200);
    }
  }

  private damageMob(
    mob: ArenaMob,
    rawDmg: number,
    stats: ReturnType<typeof computeHeroTotalStats>,
    now: number,
    staggerPower = 6,
    canExecute = false,
    allowOverkill = true,
  ): void {
    if (mob.hp <= 0) return;
    const hpBefore = mob.hp;
    const effectiveCritChance = stats.critChance + (this.feverTimer > 0 ? 12 : 0);
    const isCrit = Math.random() * 100 < effectiveCritChance;
    const hasStagger = mob.isBoss || (this.config.mode === 'colosseum' && mob.isElite);
    const isStaggered = hasStagger && (mob.staggerBrokenUntil || 0) > now;
    const isDefShred = (mob.defShredUntil || 0) > now;
    const buffMult =
      (this.slotAtkBuffTimer > 0 ? 1.45 : 1) *
      (this.perfectDodgeBuffTimer > 0 ? 1.3 : 1) *
      (isStaggered ? 1.45 : 1) *
      (isDefShred ? 1.25 : 1);
    const hpPctBefore = hpBefore / Math.max(1, mob.maxHp);
    let dmg = Math.max(1, Math.round(rawDmg * buffMult * (isCrit ? stats.critDamage / 100 : 1)));
    let executed = false;
    let bossExecBoost = false;
    // AAA-041: Execution Finisher on low-HP targets hit by 3rd-combo finishers, dash-strikes, or deflected blades
    if (canExecute) {
      if (!hasStagger && (hpPctBefore <= 0.22 || (hpBefore - dmg) / Math.max(1, mob.maxHp) < 0.12)) {
        dmg = Math.max(dmg, hpBefore);
        executed = true;
      } else if (hasStagger && hpPctBefore <= 0.15) {
        dmg = Math.max(1, Math.round(dmg * 1.35));
        bossExecBoost = true;
      }
    }
    const overkill = Math.max(0, dmg - hpBefore);
    mob.hp -= dmg;
    mob.hitFlashUntil = now + 130;
    if (executed) {
      const execAng = Math.atan2(mob.y - this.playerY, mob.x - this.playerX);
      this.audio?.playCombatFoley('crit', 1.24);
      this.triggerHitstop(0.024, 180);
      this.pulseMobileHaptic(12);
      this.effects.push({
        x: mob.x,
        y: mob.y,
        radius: Math.max(44, mob.radius * 2.1),
        color: '#fb7185',
        life: 0.28,
        maxLife: 0.28,
        kind: 'slash',
        angle: execAng,
      });
      this.effects.push({
        x: mob.x,
        y: mob.y,
        radius: Math.max(38, mob.radius * 1.8),
        color: '#fde047',
        life: 0.24,
        maxLife: 0.24,
        kind: 'slash',
        angle: execAng + Math.PI / 2,
      });
      this.goldEarned += Math.max(2, Math.round((mob.isElite ? 18 : 6) * this.config.goldMult * 0.15));
      this.pushFloatingNum({
        x: mob.x,
        y: mob.y - mob.radius - 24,
        text: this.lang === 'ko' ? '처형!' : 'EXECUTE!',
        color: '#fda4af',
        life: 0.96,
        isCrit: true,
      });
    } else if (bossExecBoost) {
      const execAng = Math.atan2(mob.y - this.playerY, mob.x - this.playerX);
      this.audio?.playCombatFoley('crit', 1.18);
      this.triggerHitstop(0.022, 200);
      this.effects.push({
        x: mob.x,
        y: mob.y,
        radius: Math.max(54, mob.radius * 1.75),
        color: '#fde047',
        life: 0.26,
        maxLife: 0.26,
        kind: 'slash',
        angle: execAng,
      });
      this.pushFloatingNum({
        x: mob.x,
        y: mob.y - mob.radius - 28,
        text: this.lang === 'ko' ? '마무리 일격!' : 'EXECUTE +35%!',
        color: '#fde047',
        life: 1.0,
        isCrit: true,
      });
    } else if (isCrit) {
      this.triggerHitstop(0.022, 240);
      this.__diaCritFlash = Math.max(this.__diaCritFlash, 0.55);
      this.triggerCamKick(mob.x - this.playerX, mob.y - this.playerY, 4.5);
      this.pulseMobileHaptic(8);
      this.audio?.playCombatFoley('crit');
    } else {
      this.audio?.playCombatFoley('hit');
    }
    this.spawnParticles(mob.x, mob.y, executed ? '#fb7185' : isCrit || isStaggered || bossExecBoost ? '#fde047' : '#f8fafc', executed || isCrit ? 7 : 4);
    if (stats.lifesteal > 0) {
      const stealCap = Math.max(2, Math.round(this.maxHp * 0.06));
      const stealHeal = Math.min(stealCap, Math.max(1, Math.round((dmg * stats.lifesteal) / 100)));
      this.hp = Math.min(this.maxHp, this.hp + stealHeal);
    }
    const formatted = this.formatCompactDamage(dmg);
    this.pushFloatingNum({
      x: mob.x + (Math.random() - 0.5) * 26,
      y: mob.y - mob.radius - (Math.random() * 8),
      text: isCrit || executed || bossExecBoost ? `${formatted}!` : formatted,
      color: executed ? '#fda4af' : isStaggered ? '#fbbf24' : isCrit || bossExecBoost ? '#fde047' : isDefShred ? '#e9d5ff' : '#ffffff',
      life: 0.78,
      isCrit: isCrit || isStaggered || executed || bossExecBoost,
    });
    // Boss & Colosseum Gladiator Stagger & Guard-Break accumulation (AAA-017, AAA-033)
    if (hasStagger && mob.hp > 0 && !isStaggered && (mob.maxStagger || 0) > 0 && staggerPower > 0) {
      mob.stagger = (mob.stagger || 0) + staggerPower * (isCrit ? 1.4 : 1);
      if (mob.stagger >= (mob.maxStagger || 140)) {
        mob.stagger = mob.maxStagger || 140;
        mob.staggerBrokenUntil = now + (mob.isBoss ? 3200 : 2600);
        mob.staggerBreakCount = (mob.staggerBreakCount || 0) + 1;
        mob.bossAttackTimer = Math.max(mob.bossAttackTimer, 1.4);
        mob.bossTelegraphTimer = Math.max(mob.bossTelegraphTimer, 2.2);
        // Cancel nearby active boss telegraph danger zones on Guard Break
        for (let zi = 0; zi < this.zones.length; zi++) {
          const z = this.zones[zi];
          if (z.kind === 'boss_telegraph' && Math.hypot(z.x - mob.x, z.y - mob.y) <= 220) {
            z.life = 0;
            z.detonated = true;
          }
        }
        this.audio?.playCombatFoley('stagger_break', 1.0);
        this.triggerHitstop(0.07, 0);
        this.triggerShake(7.2, 0.34, true);
        this.pulseMobileHaptic(32);
        this.pushGroundDecal(mob.x, mob.y, 76, 'scorch', 6500);
        this.effects.push({
          x: mob.x,
          y: mob.y,
          radius: 156,
          color: '#fde047',
          life: 0.52,
          maxLife: 0.52,
          kind: 'ring',
        });
        this.effects.push({
          x: mob.x,
          y: mob.y,
          radius: 104,
          color: '#faf7f0',
          life: 0.38,
          maxLife: 0.38,
          kind: 'ring',
        });
        this.spawnParticles(mob.x, mob.y, '#fde047', 16);
        this.spawnParticles(mob.x, mob.y, '#faf7f0', 8);
        this.floatingNums.push({
          x: mob.x,
          y: mob.y - mob.radius - 30,
          text: this.lang === 'ko' ? '무력화! 피해 +45%' : 'STAGGERED! +45% DMG',
          color: '#fde047',
          life: 1.7,
          maxLife: 1.7,
          isCrit: true,
        });
        this.triggerCompanionFollowUpAssist();
      }
    }
    if (mob.hp <= 0) {
      // AAA-045: Overkill Chain Detonation on high-overkill Crit / Execution / Fever kills (350ms ICD)
      const qualifyOverkill =
        allowOverkill &&
        !mob.isBoss &&
        now - this.lastOverkillBlastAt >= 350 &&
        (executed ||
          overkill >= mob.maxHp * 0.3 ||
          ((isCrit || this.feverTimer > 0) && overkill >= mob.maxHp * 0.18));
      const bx = mob.x;
      const by = mob.y;
      this.handleMobKilled(mob);
      if (qualifyOverkill && this.status === 'running') {
        this.lastOverkillBlastAt = now;
        const blastDmg = Math.min(
          Math.round(stats.attackPower * 1.8),
          Math.max(12, Math.round(dmg * 0.35)),
        );
        const blastR = 88;
        const nearby = this.queryMobsInRadius(bx, by, blastR + 24, this.overkillQueryBuf);
        let hitCount = 0;
        for (let bi = 0; bi < nearby.length; bi++) {
          const om = nearby[bi];
          if (om === mob || om.hp <= 0) continue;
          const odx = om.x - bx;
          const ody = om.y - by;
          const lim = blastR + om.radius;
          if (odx * odx + ody * ody <= lim * lim) {
            hitCount += 1;
            this.damageMob(om, blastDmg, stats, now, 8, false, false);
            if (this.status !== 'running') return;
            if (!om.isBoss && om.hp > 0) {
              const od = Math.max(1, Math.hypot(odx, ody));
              om.x += (odx / od) * 16;
              om.y += (ody / od) * 16;
            }
          }
        }
        if (hitCount > 0) {
          this.audio?.playCombatFoley('crit', 1.16);
          this.pulseMobileHaptic(10);
          this.pushGroundDecal(bx, by, 42, 'scorch', 4200);
          this.effects.push({
            x: bx,
            y: by,
            radius: blastR,
            color: '#fb7185',
            life: 0.3,
            maxLife: 0.3,
            kind: 'ring',
          });
          this.effects.push({
            x: bx,
            y: by,
            radius: blastR * 0.65,
            color: '#fde047',
            life: 0.22,
            maxLife: 0.22,
            kind: 'ring',
          });
          this.spawnParticles(bx, by, '#fde047', 8);
          this.spawnParticles(bx, by, '#fb7185', 6);
          this.pushFloatingNum({
            x: bx,
            y: by - 36,
            text: this.lang === 'ko' ? '오버킬 폭발!' : 'OVERKILL BLAST!',
            color: '#fde047',
            life: 0.9,
            isCrit: true,
          });
        }
      }
    }
  }

  /**
   * AAA-045: Starlight Fever Supernova Climax — unleashes a 178px starburst shockwave
   * with heavy Boss Stagger and Execution capability when Starlight Fever concludes.
   */
  private triggerFeverSupernova(stats: ReturnType<typeof computeHeroTotalStats>, now: number): void {
    const novaR = 178;
    const novaDmg = Math.max(18, Math.round(stats.attackPower * 2.4));
    this.audio?.playCombatFoley('level_up', 0.96);
    this.triggerHitstop(0.045, 0);
    this.triggerShake(5.4, 0.28, true);
    this.pulseMobileHaptic(24);
    this.pushGroundDecal(this.playerX, this.playerY, 72, 'scorch', 5500);
    this.effects.push({
      x: this.playerX,
      y: this.playerY,
      radius: novaR,
      color: '#fde047',
      life: 0.48,
      maxLife: 0.48,
      kind: 'ring',
    });
    this.effects.push({
      x: this.playerX,
      y: this.playerY,
      radius: novaR * 0.68,
      color: '#365f4d',
      life: 0.36,
      maxLife: 0.36,
      kind: 'ring',
    });
    this.spawnParticles(this.playerX, this.playerY, '#fde047', 14);
    this.spawnParticles(this.playerX, this.playerY, '#fb923c', 8);
    this.pushFloatingNum({
      x: this.playerX,
      y: this.playerY - 56,
      text: this.lang === 'ko' ? '성진 피버 폭발!' : 'FEVER NOVA!',
      color: '#fde047',
      life: 1.35,
      isCrit: true,
    });
    const nearby = this.queryMobsInRadius(this.playerX, this.playerY, novaR + 36, this.queryBuf);
    for (let i = 0; i < nearby.length; i++) {
      const m = nearby[i];
      if (m.hp <= 0) continue;
      const dx = m.x - this.playerX;
      const dy = m.y - this.playerY;
      const lim = novaR + m.radius;
      if (dx * dx + dy * dy <= lim * lim) {
        this.damageMob(m, novaDmg, stats, now, 18, true, false);
        if (this.status !== 'running') return;
        if (!m.isBoss && m.hp > 0) {
          const d = Math.max(1, Math.hypot(dx, dy));
          m.x += (dx / d) * 28;
          m.y += (dy / d) * 28;
        }
      }
    }
  }

  private handleMobKilled(mob: ArenaMob): void {
    this.kills += 1;
    const nowMs = this.simNow || Date.now();
    if (nowMs <= this.killStreakResetAt) {
      this.killStreakCount = Math.min(12, this.killStreakCount + 1);
    } else {
      this.killStreakCount = 1;
    }
    this.killStreakResetAt = nowMs + 2400;
    // Diegetic Battle Momentum / Starlight Fever Overdrive (AAA-017)
    if (this.feverTimer > 0) {
      this.feverTimer = Math.min(8.0, this.feverTimer + 1.1);
      this.goldEarned += Math.max(1, Math.round((mob.isBoss ? 18 : mob.isElite ? 6 : 2)));
    } else if (this.killStreakCount >= 6 && this.feverCooldown <= 0) {
      this.feverTimer = 6.5;
      this.feverMaxDuration = 6.5;
      this.feverCooldown = 16.5;
      this.audio?.playCombatFoley('level_up', 1.18);
      this.pulseMobileHaptic(18);
      this.effects.push({
        x: this.playerX,
        y: this.playerY,
        radius: 112,
        color: '#fde047',
        life: 0.44,
        maxLife: 0.44,
        kind: 'ring',
      });
      this.effects.push({
        x: this.playerX,
        y: this.playerY,
        radius: 78,
        color: '#365f4d',
        life: 0.34,
        maxLife: 0.34,
        kind: 'ring',
      });
      this.spawnParticles(this.playerX, this.playerY, '#fde047', 12);
      this.spawnParticles(this.playerX, this.playerY, '#fb923c', 6);
      this.floatingNums.push({
        x: this.playerX,
        y: this.playerY - 52,
        text: this.lang === 'ko' ? '성진 피버! 공속·치명↑' : 'STARLIGHT FEVER!',
        color: '#fde047',
        life: 1.45,
        maxLife: 1.45,
        isCrit: true,
      });
    }
    const streakPitch = mob.isBoss ? 0.86 : 1 + Math.min(6, this.killStreakCount - 1) * 0.032;
    this.audio?.playCombatFoley('kill', streakPitch);
    if (mob.isBoss || mob.isElite) {
      this.triggerHitstop(mob.isBoss ? 0.065 : 0.036, 0);
      this.pulseMobileHaptic(mob.isBoss ? 28 : 14);
      this.effects.push({
        x: mob.x,
        y: mob.y,
        radius: mob.isBoss ? 128 : 62,
        color: mob.isBoss ? '#fde047' : '#fb7185',
        life: mob.isBoss ? 0.52 : 0.32,
        maxLife: mob.isBoss ? 0.52 : 0.32,
        kind: 'ring',
      });
      if (mob.isBoss) {
        this.effects.push({
          x: mob.x,
          y: mob.y,
          radius: 82,
          color: '#f43f5e',
          life: 0.38,
          maxLife: 0.38,
          kind: 'ring',
        });
      }
      this.pushGroundDecal(
        mob.x,
        mob.y,
        mob.isBoss ? 68 : 34,
        mob.isBoss ? 'scorch' : 'blood_rune',
        mob.isBoss ? 7500 : 5200,
      );
    } else if (Math.random() < 0.35) {
      this.pushGroundDecal(mob.x, mob.y, 22, 'blood_rune', 4200);
    }
    const stats = this.cachedStats;
    this.spawnParticles(mob.x, mob.y, '#fb7185', mob.isBoss ? 28 : 8);
    if (!mob.isBoss && mob.isElite && mob.eliteAffix) {
      if (mob.eliteAffix === 'molten') {
        this.zones.push({
          x: mob.x,
          y: mob.y,
          radius: 76,
          kind: 'boss_telegraph',
          life: 0.68,
          maxLife: 0.68,
          dmg: Math.max(1, Math.round(mob.dmg * 1.15)),
        });
        this.spawnParticles(mob.x, mob.y, '#fb923c', 12);
      } else if (mob.eliteAffix === 'frost') {
        this.effects.push({
          x: mob.x,
          y: mob.y,
          radius: 86,
          color: '#38bdf8',
          life: 0.36,
          maxLife: 0.36,
          kind: 'ring',
        });
        this.pushGroundDecal(mob.x, mob.y, 44, 'frost', 4800);
        this.spawnParticles(mob.x, mob.y, '#7dd3fc', 10);
      } else if (mob.eliteAffix === 'vampiric') {
        this.spawnParticles(mob.x, mob.y, '#e879f9', 12);
        this.pushGroundDecal(mob.x, mob.y, 38, 'blood_rune', 5200);
      } else if (mob.eliteAffix === 'haste') {
        this.effects.push({
          x: mob.x,
          y: mob.y,
          radius: 68,
          color: '#34d399',
          life: 0.32,
          maxLife: 0.32,
          kind: 'ring',
        });
        this.spawnParticles(mob.x, mob.y, '#6ee7b7', 10);
      }
    }

    if (mob.isBoss) {
      this.triggerShake(7.5, 0.3, true);
      this.bossCutin = null;
      this.bossCutinTimer = 0;
      this.levelUpChoices = null;
      this.pendingLevelUpPicks = 0;
      this.goldEarned += Math.round(120 * this.config.goldMult);
      // Boss equipment & rune drops are rolled exclusively through Diablo II bridge (`diaArenaSkillsBridge.ts`).
      this.gainArenaXp(Math.round(80 * this.config.goldMult), false);

      for (let i = 0; i < this.mobs.length; i++) {
        const rem = this.mobs[i];
        if (rem.hp <= 0) continue;
        this.spawnParticles(rem.x, rem.y, rem.isBoss ? '#fde047' : '#bae6fd', rem.isBoss ? 18 : 5);
        if (!rem.isBoss) {
          this.effects.push({
            x: rem.x,
            y: rem.y,
            radius: 28,
            color: '#7dd3fc',
            life: 0.35,
            maxLife: 0.35,
            kind: 'ring',
          });
        }
      }
      this.mobs.length = 0;
      this.rebuildMobGrid();
      this.projectiles = this.projectiles.filter((p) => !p.fromEnemy);
      this.zones = this.zones.filter((z) => z.kind !== 'boss_telegraph');
      this.effects.push({
        x: mob.x,
        y: mob.y,
        radius: 140,
        color: '#fde047',
        life: 0.55,
        maxLife: 0.55,
        kind: 'ring',
      });

      // Automatically vacuum & collect ALL uncollected drops (equipment, gold, XP, HP) on the arena floor before finishing!
      const swept = this.collectAllRemainingDrops();
      if (swept.equips > 0 || swept.gold > 0) {
        this.pushFloatingNum({
          x: this.playerX,
          y: this.playerY - 56,
          text:
            this.lang === 'ko'
              ? `전리품 일괄 획득! 장비 +${swept.equips} · +${this.formatCompactDamage(swept.gold)}G`
              : `All Loot Collected! Gear +${swept.equips} · +${this.formatCompactDamage(swept.gold)}G`,
          color: '#fbbf24',
          life: 1.5,
          isCrit: true,
        });
      }

      this.status = 'victory';
      if (this.config.mode === 'siege') {
        // Persist user capture immediately on boss kill so ownership never reverts on fast close/refresh
        markSiegeCapturedByUser(getWorldSiegeSchedule(Date.now()).siegeId);
      }
      this.audio.play('achievement');
      const payload: ArenaResultPayload = {
        mode: this.config.mode,
        episode: this.config.episode,
        towerFloor: this.config.towerFloor,
        mobId: this.config.mobId,
        bossNameKo: this.config.bossNameKo,
        bossNameEn: this.config.bossNameEn,
        bossCutoutUrl: this.config.bossCutoutUrl,
        kills: this.kills,
        goldEarned: this.goldEarned,
        xpEarned: this.xpEarned,
        finalLevel: Math.max(1, this.level),
        finalXp: Math.max(0, Math.round(this.xp)),
        itemsEarned: this.itemsEarned,
        runesEarned: this.runesEarned,
        activeSkills: { ...this.activeSkills },
        passiveSkills: { ...this.passiveSkills },
        hpRemaining: Math.round(this.hp),
        maxHp: Math.round(this.maxHp),
        timeBonusSec: Math.round(this.timeRemainingSec),
      };
      this.pendingVictoryPayload = payload;
      this.victoryClearDelay = 0.55;
      this.emitHud();
      return;
    }

    if (this.config.mode === 'colosseum') {
      const nextSt = recordColosseumAiVictory();
      this.colosseumStreak = nextSt.aiKillStreak;
      this.colosseumBestStreak = nextSt.bestKillStreak;
      const streakGold = Math.round((140 + nextSt.aiKillStreak * 65 + (this.saveSnapshot.level || 1) * 12) * 0.5);
      this.goldEarned += streakGold;
      this.gainArenaXp(Math.round(70 + nextSt.aiKillStreak * 18), false);
      this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.18));
      this.mp = Math.min(this.maxMp, this.mp + Math.round(this.maxMp * 0.18));
      this.audio?.playCombatFoley('level_up', 0.9);
      this.triggerHitstop(0.045, 0);
      this.pulseMobileHaptic(22);
      this.effects.push(
        {
          x: mob.x,
          y: mob.y,
          radius: 110,
          color: '#fde047',
          life: 0.48,
          maxLife: 0.48,
          kind: 'ring',
        },
        {
          x: mob.x,
          y: mob.y,
          radius: 76,
          color: '#4ade80',
          life: 0.36,
          maxLife: 0.36,
          kind: 'ring',
        },
      );
      this.pushFloatingNum({
        x: this.playerX,
        y: this.playerY - 62,
        text:
          this.lang === 'ko'
            ? `${nextSt.aiKillStreak}연승 격파! (+${streakGold}G)`
            : `${nextSt.aiKillStreak} WIN STREAK! (+${streakGold}G)`,
        color: '#fde047',
        life: 1.9,
        isCrit: true,
      });
      this.colosseumRespawnTimer = 0.85;
      this.emitHud();
      return;
    }

    if (this.config.mode === 'siege') {
      // Balance Siege XP/Gold/HP drops with Tower mode so high mob density doesn't cause runaway leveling
      if (Math.random() < (mob.isElite ? 0.45 : 0.09)) {
        this.drops.push({
          x: mob.x,
          y: mob.y,
          kind: 'xp',
          value: Math.max(1, Math.round((10 + this.config.episode * 1.2) * 0.11 * (mob.isElite ? 1.6 : 1))),
          spawnAt: this.simNow,
          arcHeight: 24,
        });
      }
      if (Math.random() < (mob.isElite ? 0.65 : 0.22)) {
        this.drops.push({
          x: mob.x + 14,
          y: mob.y,
          kind: 'gold',
          value: Math.round(10 * this.config.goldMult * (mob.isElite ? 2.4 : 1) * (mob.eliteAffix ? 1.25 : 1)),
          spawnAt: this.simNow,
          arcHeight: 24,
        });
      }
      if (Math.random() < (mob.isElite ? 0.06 : 0.008)) {
        this.drops.push({
          x: mob.x + 6,
          y: mob.y - 10,
          kind: 'hp',
          value: Math.round(this.maxHp * 0.08),
          spawnAt: this.simNow,
          arcHeight: 24,
        });
      }
      return;
    }

    this.drops.push({
      x: mob.x,
      y: mob.y,
      kind: 'xp',
      value: Math.round((14 + this.config.episode * 2) * (mob.isElite ? 3.2 : 1)),
      spawnAt: this.simNow,
      arcHeight: 24,
    });
    const isWhimsy = this.config.mode === 'whimsydale';
    if (isWhimsy || mob.isElite || Math.random() < 0.55) {
      this.drops.push({
        x: mob.x + 14,
        y: mob.y,
        kind: 'gold',
        value: Math.round((isWhimsy ? 22 : 10) * this.config.goldMult * (mob.isElite ? 3.0 : 1) * (mob.eliteAffix ? 1.25 : 1)),
        spawnAt: this.simNow,
        arcHeight: 24,
      });
    }
    if (Math.random() < (mob.isElite ? 0.25 : 0.035)) {
      this.drops.push({
        x: mob.x + 6,
        y: mob.y - 10,
        kind: 'hp',
        value: Math.round(this.maxHp * 0.08),
        spawnAt: this.simNow,
        arcHeight: 24,
      });
    }
    // Regular/Elite arena equip & rune drops are handled exclusively by Diablo II bridge (`diaArenaSkillsBridge.ts`).
  }

  private getItemIconImage(iconUrl?: string): HTMLImageElement | null {
    if (!iconUrl) return null;
    let img = this.itemIconCache.get(iconUrl);
    if (!img) {
      img = new Image();
      img.src = iconUrl;
      this.itemIconCache.set(iconUrl, img);
    }
    return img.complete && img.naturalWidth > 0 ? img : null;
  }

  private getEquipDropSpriteKey(eq: QuestEquipItem): string {
    if (eq.slot === 'weapon') {
      if (eq.rarity === 'legendary') return 'item-goldensword';
      if (eq.rarity === 'rare') return 'item-redsword';
      if (eq.rarity === 'magic') return 'item-bluesword';
      return 'item-sword2';
    }
    if (eq.slot === 'armor' || eq.slot === 'helmet' || eq.slot === 'boots' || eq.slot === 'gloves') {
      if (eq.rarity === 'legendary') return 'item-goldenarmor';
      if (eq.rarity === 'rare') return 'item-redarmor';
      if (eq.rarity === 'magic') return 'item-platearmor';
      return 'item-mailarmor';
    }
    return 'chest';
  }

  private updateCompanions(
    dt: number,
    now: number,
    stats: ReturnType<typeof computeHeroTotalStats>,
  ): void {
    if (this.companions.length === 0) return;
    for (const comp of this.companions) {
      // Nearest enemy relative to companion (Spatial Hash lookup first, fallback full scan)
      let nearest: ArenaMob | null = null;
      let nearestDSq = Infinity;
      const nearby = this.queryMobsInRadius(comp.x, comp.y, 400, this.queryBuf);
      const scanList = nearby.length > 0 ? nearby : this.mobs;
      for (let i = 0; i < scanList.length; i++) {
        const m = scanList[i];
        if (m.hp <= 0) continue;
        const dx = m.x - comp.x;
        const dy = m.y - comp.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < nearestDSq) {
          nearestDSq = dSq;
          nearest = m;
        }
      }
      const nearestD = nearest ? Math.sqrt(nearestDSq) : Infinity;

      // Movement: Independent Siege Kadan AIs roam and hunt enemies freely across the courtyard without following the player
      let targetX = comp.x;
      let targetY = comp.y;
      if (comp.independent) {
        if (nearest) {
          const desiredDist = 36;
          if (nearestD > desiredDist) {
            const angToFoe = Math.atan2(nearest.y - comp.y, nearest.x - comp.x);
            targetX = nearest.x - Math.cos(angToFoe) * desiredDist;
            targetY = nearest.y - Math.sin(angToFoe) * desiredDist;
          }
        } else {
          // Roam own sector independently if no enemy is currently nearby
          const roamAng = comp.followAngle + this.elapsedSec * 0.25;
          targetX = Math.cos(roamAng) * 210;
          targetY = Math.sin(roamAng) * 180;
        }
        // Keep independent fighters separated so 10 Kadan AIs spread out organically across the battlefield
        for (const other of this.companions) {
          if (other === comp) continue;
          const sdx = comp.x - other.x;
          const sdy = comp.y - other.y;
          const sd = Math.hypot(sdx, sdy);
          if (sd > 0.1 && sd < 52) {
            const push = (52 - sd) * 0.7;
            targetX += (sdx / sd) * push;
            targetY += (sdy / sd) * push;
          }
        }
        // Keep within courtyard bounds
        targetX = Math.max(-460, Math.min(460, targetX));
        targetY = Math.max(-340, Math.min(340, targetY));
      } else {
        // Normal companion formation: Grimli steps aggressively toward nearby foes, Celia & Ignis orbit hero
        const anchorX = this.playerX + Math.cos(comp.followAngle + this.elapsedSec * 0.12) * 62;
        const anchorY = this.playerY + Math.sin(comp.followAngle + this.elapsedSec * 0.12) * 52;
        targetX = anchorX;
        targetY = anchorY;
        if (comp.id === 'grimli' && nearest && Math.hypot(nearest.x - this.playerX, nearest.y - this.playerY) < 220) {
          targetX = nearest.x - (nearest.x > comp.x ? 32 : -32);
          targetY = nearest.y;
        }
      }

      const dx = targetX - comp.x;
      const dy = targetY - comp.y;
      const dist = Math.hypot(dx, dy);
      const moveThreshold = comp.isMoving ? 4 : 14;
      if (dist > moveThreshold) {
        const compSpeed = stats.moveSpeed * (comp.independent ? 1.18 : 1.12);
        const stepDist = Math.min(dist, compSpeed * dt);
        comp.x += (dx / dist) * stepDist;
        comp.y += (dy / dist) * stepDist;
        comp.isMoving = true;
        if (Math.abs(dx) > 6) comp.facingLeft = dx < 0;
      } else {
        comp.isMoving = false;
      }

      // Companion auto-combat skills
      comp.cdTimer = Math.max(0, comp.cdTimer - dt);
      if (comp.cdTimer <= 0 && nearest && nearestD <= 390) {
        comp.atkUntil = now + 416;
        comp.facingLeft = nearest.x < comp.x;
        const ang = Math.atan2(nearest.y - comp.y, nearest.x - comp.x);

        if (comp.independent) {
          // Independent Kadan AI / Live Peer Siege support attack (kept light so player must actively carry Siege)
          comp.cdTimer = 2.65 + (comp.followAngle % 0.55);
          this.projectiles.push({
            x: comp.x,
            y: comp.y,
            vx: Math.cos(ang) * 430,
            vy: Math.sin(ang) * 430,
            dmg: Math.max(3, Math.round(stats.attackPower * 0.14)),
            radius: 13,
            color: comp.color || '#38bdf8',
            life: 0.9,
            pierce: 1,
            shape: 'blade',
          });
          this.effects.push({
            x: comp.x,
            y: comp.y,
            radius: 48,
            color: comp.color || '#38bdf8',
            life: 0.22,
            maxLife: 0.22,
            kind: 'slash',
            angle: ang,
          });
        } else if (comp.id === 'celia') {
          comp.cdTimer = 1.75;
          this.projectiles.push({
            x: comp.x,
            y: comp.y,
            vx: Math.cos(ang) * 440,
            vy: Math.sin(ang) * 440,
            dmg: Math.max(6, Math.round(stats.attackPower * 0.62)),
            radius: 11,
            color: '#34d399',
            life: 1.25,
            pierce: 3,
            staggerPower: 14,
            element: 'lightning',
            shape: 'arrow',
          });
          this.effects.push({ x: comp.x, y: comp.y, radius: 44, color: '#34d399', life: 0.24, maxLife: 0.24, kind: 'slash', angle: ang });
          this.audio?.playCombatFoley('slash', 1.26);
        } else if (comp.id === 'ignis') {
          comp.cdTimer = 2.05;
          this.projectiles.push({
            x: comp.x,
            y: comp.y,
            vx: Math.cos(ang) * 390,
            vy: Math.sin(ang) * 390,
            dmg: Math.max(8, Math.round(stats.attackPower * 0.72)),
            radius: 13,
            color: '#fb923c',
            life: 1.35,
            pierce: 2,
            staggerPower: 16,
            element: 'flame',
            shape: 'flame',
          });
          this.effects.push({ x: comp.x, y: comp.y, radius: 36, color: '#fb923c', life: 0.28, maxLife: 0.28, kind: 'ring' });
          this.spawnParticles(comp.x, comp.y, '#fb923c', 6);
          this.audio?.playCombatFoley('skill_flame', 1.18);
        } else {
          // Grimli heavy golden axe cleave (Spatial Hash + Frost synergy + Guard-Break stagger + knockback)
          comp.cdTimer = 1.9;
          const cleaveDmg = Math.max(10, Math.round(stats.attackPower * 0.8));
          const nearCleave = this.queryMobsInRadius(comp.x, comp.y, 160, this.queryBuf);
          for (let i = 0; i < nearCleave.length; i++) {
            const m = nearCleave[i];
            if (m.hp <= 0) continue;
            const dx = m.x - comp.x;
            const dy = m.y - comp.y;
            const r = 120 + m.radius;
            if (dx * dx + dy * dy <= r * r) {
              this.damageMob(m, cleaveDmg, stats, now, 22);
              if (this.status !== 'running') return;
              if (m.hp > 0) {
                this.applyElementalEffect(m, 'frost', cleaveDmg, stats, now);
                if (this.status !== 'running') return;
                if (!m.isBoss && m.hp > 0) {
                  const md = Math.max(1, Math.hypot(dx, dy));
                  m.x += (dx / md) * 18;
                  m.y += (dy / md) * 18;
                  if (this.config.mode === 'colosseum') {
                    const cd = Math.hypot(m.x, m.y);
                    if (cd > COLOSSEUM_ARENA_RADIUS - 24) {
                      const sc = (COLOSSEUM_ARENA_RADIUS - 24) / cd;
                      m.x *= sc;
                      m.y *= sc;
                    }
                  }
                }
              }
            }
          }
          this.effects.push({ x: comp.x, y: comp.y, radius: 74, color: '#facc15', life: 0.28, maxLife: 0.28, kind: 'slash', angle: ang });
          this.effects.push({ x: comp.x, y: comp.y, radius: 96, color: '#fde047', life: 0.3, maxLife: 0.3, kind: 'ring' });
          this.spawnParticles(comp.x, comp.y, '#fde047', 6);
          this.audio?.playCombatFoley('slash', 0.78);
        }
      }
    }
  }

  /** AAA-041: Accelerate party companion follow-up attacks on player 3rd-combo finishers & Guard-Breaks */
  private triggerCompanionFollowUpAssist(): void {
    if (this.companions.length === 0) return;
    for (let i = 0; i < this.companions.length; i++) {
      const c = this.companions[i];
      if (c.independent) continue;
      c.cdTimer = Math.max(0, c.cdTimer - 0.85);
    }
  }

  private gainArenaXp(amount: number, allowSkillPopup = true): void {
    if (this.status !== 'running') return;
    const stats = this.cachedStats;
    const gain = Math.max(1, Math.round(amount * (1 + stats.expGain / 100)));
    this.xp += gain;
    this.xpEarned += gain;

    let levelsGained = 0;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.arenaRunLevel = this.level;
      this.xpToNext = getQuestXpToNextLevel(this.level);
      levelsGained += 1;
    }

    this.saveSnapshot.level = this.level;
    this.saveSnapshot.xp = Math.round(this.xp);

    if (levelsGained > 0) {
      this.refreshCachedStats();
      this.audio?.playCombatFoley('level_up');
      this.maxHp = Math.max(this.maxHp, this.cachedStats.maxHp);
      this.maxMp = Math.max(this.maxMp, this.cachedStats.maxMp);
      this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.15 * Math.min(3, levelsGained)));
      this.mp = Math.min(this.maxMp, this.mp + 18 * Math.min(3, levelsGained));
      this.pushFloatingNum({
        x: this.playerX,
        y: this.playerY - 34,
        text: `LEVEL UP! Lv.${this.level}`,
        color: '#fde047',
        life: 1.0,
        isCrit: true,
      });

      if (!allowSkillPopup) {
        this.emitHud();
        return;
      }

      if (this.levelUpChoices) {
        this.pendingLevelUpPicks += levelsGained;
        this.emitHud();
      } else {
        this.pendingLevelUpPicks += Math.max(0, levelsGained - 1);
        this.openNextLevelUpChoice();
      }
    }
  }

  private applyDamageToPlayer(rawDmg: number, armor: number): void {
    // Kadan Dragon's Breath: Complete invulnerability while inside the 3s Shield Barrier Circle
    if (this.isPlayerInsideDragonShield()) {
      this.invincibleTimer = Math.max(this.invincibleTimer, 0.25);
      this.spawnParticles(this.playerX, this.playerY, '#7dd3fc', 6);
      this.pushFloatingNum({
        x: this.playerX,
        y: this.playerY - 28,
        text: this.lang === 'ko' ? '무적!' : 'IMMUNE!',
        color: '#7dd3fc',
        life: 0.65,
      });
      return;
    }

    const mythicEffects = getEquippedMythicEffects(this.saveSnapshot);

    // Mythic Effect 3: 5s Shadow Stealth (active) -> complete dodge
    if (this.mythicStealthTimer > 0) {
      this.invincibleTimer = Math.max(this.invincibleTimer, 0.25);
      this.pushFloatingNum({
        x: this.playerX,
        y: this.playerY - 28,
        text: this.lang === 'ko' ? '은신 회피!' : 'STEALTH!',
        color: '#c084fc',
        life: 0.75,
      });
      return;
    }

    // Mythic Effect 2: 50% Full Evasion (Phantom Veil)
    if (mythicEffects.has('evasion_50') && Math.random() < 0.5) {
      this.invincibleTimer = Math.max(this.invincibleTimer, 0.28);
      this.spawnParticles(this.playerX, this.playerY, '#e879f9', 8);
      this.pushFloatingNum({
        x: this.playerX,
        y: this.playerY - 28,
        text: this.lang === 'ko' ? '✦ 50% 회피!' : '✦ EVADE!',
        color: '#f0abfc',
        life: 0.8,
        isCrit: true,
      });
      return;
    }

    const rawMitigated = Math.max(1, Math.round(rawDmg * (100 / (100 + armor * 1.7))));
    // Anti-oneshot cap: no single hit can delete more than 30% of Max HP, while 3-4 hits still demand gear/altar upgrades
    const maxPerHit = Math.max(5, Math.round(this.maxHp * 0.3));
    const mitigated = Math.min(rawMitigated, maxPerHit);
    this.hp = Math.max(0, this.hp - mitigated);
    this.invincibleTimer = this.config.mode === 'siege' ? 0.30 : 0.42;
    this.triggerShake(1.6, 0.09);
    this.__diaDamageFlash = Math.min(1, this.__diaDamageFlash + 0.72);
    const attackerMob = (this as unknown as { __diaIncomingAttackerMob?: ArenaMob | null }).__diaIncomingAttackerMob;
    if (attackerMob && Number.isFinite(attackerMob.x) && Number.isFinite(attackerMob.y)) {
      this.triggerCamKick(this.playerX - attackerMob.x, this.playerY - attackerMob.y, 6.0);
    } else {
      this.triggerCamKick(0, 5, 5.0);
    }
    this.pulseMobileHaptic(16);
    this.audio?.playCombatFoley('hurt');
    this.pushFloatingNum({ x: this.playerX, y: this.playerY - 26, text: `-${mitigated}`, color: '#ef4444', life: 0.75 });

    // Mythic Effect 3 trigger: 5s Shadow Stealth on hit (20s CD)
    if (this.hp > 0 && mythicEffects.has('stealth_5s') && this.mythicStealthCd <= 0) {
      this.mythicStealthTimer = 5.0;
      this.mythicStealthCd = 20.0;
      this.slotAtkBuffTimer = Math.max(this.slotAtkBuffTimer, 5.0);
      this.spawnParticles(this.playerX, this.playerY, '#a855f7', 16);
      this.effects.push({ x: this.playerX, y: this.playerY, radius: 75, color: '#a855f7', life: 0.5, maxLife: 0.5, kind: 'ring' });
      this.pushFloatingNum({
        x: this.playerX,
        y: this.playerY - 46,
        text: this.lang === 'ko' ? '☽ 신화 5초 은신!' : '☽ 5s STEALTH!',
        color: '#d8b4fe',
        life: 1.4,
        isCrit: true,
      });
    }

    if (this.hp <= 0) {
      // Mythic Effect 1: Death Prevention (Immortal Aegis, 45s CD)
      if (mythicEffects.has('death_prevent') && this.mythicDeathPreventCd <= 0) {
        this.mythicDeathPreventCd = 45.0;
        this.hp = Math.max(1, Math.round(this.maxHp * 0.6));
        this.invincibleTimer = 2.5;
        this.audio.playDiabloDrop('mythic');
        this.triggerShake(5.0, 0.25);
        this.spawnParticles(this.playerX, this.playerY, '#fb7185', 24);
        this.effects.push({ x: this.playerX, y: this.playerY, radius: 130, color: '#fb7185', life: 0.7, maxLife: 0.7, kind: 'ring' });
        this.pushFloatingNum({
          x: this.playerX,
          y: this.playerY - 48,
          text: this.lang === 'ko' ? '⚜ 신화 불멸 발동! (사망 방지)' : '⚜ IMMORTAL AEGIS! (SAVED)',
          color: '#fda4af',
          life: 1.8,
          isCrit: true,
        });
        this.emitHud();
        return;
      }

      if (this.config.mode === 'colosseum') {
        recordColosseumAiDefeat();
        this.colosseumStreak = 0;
        this.hp = this.maxHp;
        this.mp = this.maxMp;
        this.invincibleTimer = 2.0;
        this.playerX = 0;
        this.playerY = 110;
        const aliveGladiator = this.mobs.find((m) => m.hp > 0);
        if (aliveGladiator) {
          aliveGladiator.x = 0;
          aliveGladiator.y = -135;
          aliveGladiator.hp = aliveGladiator.maxHp;
        }
        this.projectiles = this.projectiles.filter((p) => !p.fromEnemy);
        this.pushFloatingNum({
          x: this.playerX,
          y: this.playerY - 58,
          text:
            this.lang === 'ko'
              ? '패배 · 연승 초기화 · 투기장 즉시 부활!'
              : 'DEFEATED · Streak Reset · Respawned!',
          color: '#fb7185',
          life: 2.1,
          isCrit: true,
        });
        this.emitHud();
        return;
      }

      this.status = 'defeat';
      if (this.config.mode === 'siege') {
        markSiegeDefendedByAi();
      }
      this.shakeTime = 0;
      this.shakeDuration = 0;
      this.shakeIntensity = 0;
      this.emitHud();
      this.onDefeat(this.maxHp, this.getProgressSnapshot());
    }
  }

  private spawnColosseumGladiator(): void {
    const cState = loadColosseumState();
    this.colosseumStreak = cState.aiKillStreak;
    this.colosseumBestStreak = cState.bestKillStreak;
    const opp = buildColosseumAiOpponent(this.saveSnapshot.level || this.level || 1, this.maxHp, cState);
    this.colosseumOpponentName = this.lang === 'ko' ? opp.nameKo : opp.nameEn;
    this.colosseumScalePct = opp.scalePct;

    const sprites = ['aleksandar', 'gawain', 'hercul_spar', 'palaceguard', 'deathknight', 'crimsonraider'];
    const spriteId = sprites[(opp.tier - 1) % sprites.length] || 'aleksandar';
    const ang = Math.random() * Math.PI * 2;
    const spawnR = 230;
    const x = Math.cos(ang) * spawnR;
    const y = Math.sin(ang) * spawnR;
    this.mobs.length = 0;
    this.effects.push({
      x,
      y,
      radius: 110,
      color: '#f59e0b',
      life: 0.6,
      maxLife: 0.6,
      kind: 'ring',
    });
    this.mobs.push({
      id: `acol_${this.idCounter++}`,
      spriteId,
      bossName: this.colosseumOpponentName,
      x,
      y,
      vx: 0,
      vy: 0,
      hp: opp.maxHp,
      maxHp: opp.maxHp,
      dmg: opp.atk,
      speed: Math.min(205, 132 + opp.tier * 9),
      radius: 28,
      isBoss: false,
      isElite: true,
      isRanged: opp.tier >= 3 && opp.tier % 2 === 1,
      rangedTimer: 1.8,
      hitFlashUntil: 0,
      facingLeft: x > this.playerX,
      isMoving: true,
      atkUntil: 0,
      bossAttackTimer: 2.2,
      bossTelegraphTimer: 2.8,
      chillUntil: 0,
      stagger: 0,
      maxStagger: 95 + opp.tier * 12,
      staggerBrokenUntil: 0,
      staggerBreakCount: 0,
    });
    this.pushFloatingNum({
      x,
      y: y - 84,
      text:
        this.lang === 'ko'
          ? `${opp.nameKo} (${opp.scalePct}%)`
          : `${opp.nameEn} (${opp.scalePct}%)`,
      color: '#fbbf24',
      life: 1.8,
      isCrit: true,
    });
  }

  private spawnWaveMob(customDist?: number, customAngle?: number): void {
    const ang = customAngle ?? Math.random() * Math.PI * 2;
    const dist = customDist ?? (340 + Math.random() * 140);
    const spriteId = this.config.mobPool[Math.floor(Math.random() * this.config.mobPool.length)] || 'crimsonraider';
    const ep = this.config.episode;
    const isSiege = this.config.mode === 'siege';
    const reinc = Math.max(0, Math.floor(this.saveSnapshot?.reincarnation || 0));
    const elapsedHpScale = 1 + this.elapsedSec / (reinc === 0 ? 85 : 45);
    const elapsedDmgScale = 1 + this.elapsedSec / (reinc === 0 ? 120 : 65);
    const siegePhaseMult = isSiege
      ? this.siegeWave === 3
        ? 2.0
        : this.siegeWave === 2
          ? 1.55
          : 1.15
      : 1.0;
    const eliteChance =
      reinc === 0
        ? ep >= 12
          ? ep >= 28
            ? 0.05
            : 0.03
          : 0
        : reinc === 1
          ? Math.min(0.14, ep >= 10 ? 0.09 : 0.06)
          : Math.min(0.28, (ep >= 10 ? 0.14 : 0.1) + (reinc - 2) * 0.04);
    const isElite = isSiege
      ? !this.bossSpawned && this.elapsedSec > 2 && Math.random() < (this.siegeWave >= 2 ? 0.24 : 0.16)
      : !this.bossSpawned && this.elapsedSec > 4 && Math.random() < eliteChance;
    const isRanged = isSiege
      ? Math.random() < (this.siegeWave >= 2 ? 0.36 : 0.28)
      : (ep >= 3 || isElite) &&
        Math.random() < (reinc === 0 ? (ep >= 18 ? 0.1 : 0.06) : reinc === 1 ? (ep >= 12 ? 0.16 : 0.12) : ep >= 10 ? 0.28 : 0.2);
    const eliteHpMult = reinc === 0 ? 2.1 : reinc === 1 ? 2.9 : 4.2 + Math.min(3, reinc - 2) * 0.6;
    const eliteDmgMult = reinc === 0 ? 1.15 : reinc === 1 ? 1.35 : 1.7 + Math.min(3, reinc - 2) * 0.15;
    const hp = Math.round(this.config.mobHpBase * elapsedHpScale * siegePhaseMult * (isElite ? eliteHpMult : 1));
    const dmg = Math.round(this.config.mobDmgBase * elapsedDmgScale * siegePhaseMult * (isElite ? eliteDmgMult : 1));
    const eliteAffix = isElite
      ? (['molten', 'frost', 'haste', 'vampiric'] as const)[Math.floor(Math.random() * 4)]
      : undefined;
    const baseSpeed = this.config.mobSpeedBase * (isElite ? 0.96 : isRanged ? 0.88 : 1);
    this.mobs.push({
      id: `am_${this.idCounter++}`,
      spriteId,
      x: this.playerX + Math.cos(ang) * dist,
      y: this.playerY + Math.sin(ang) * dist,
      vx: 0,
      vy: 0,
      hp,
      maxHp: hp,
      dmg,
      speed: eliteAffix === 'haste' ? baseSpeed * 1.26 : baseSpeed,
      radius: isElite ? 26 : 20,
      isBoss: false,
      isElite,
      eliteAffix,
      eliteAffixTimer: isElite ? 2.4 + Math.random() * 1.2 : undefined,
      isRanged,
      rangedTimer: 1.5 + Math.random() * 1.4,
      hitFlashUntil: 0,
      facingLeft: false,
      isMoving: true,
      atkUntil: 0,
      bossAttackTimer: 0,
      bossTelegraphTimer: 0,
      chillUntil: 0,
    });
  }

  private spawnBoss(): void {
    this.bossSpawned = true;
    this.bossAliveSec = 0;
    const reinc = Math.max(0, Math.floor(this.saveSnapshot?.reincarnation || 0));
    const actBoss = getDiaActBossForEpisode(this.config.episode, this.config.mode);
    const spawnX = this.playerX + 220;
    const spawnY = this.playerY - 80;
    this.audio.play('firefox');
    this.audio?.playCombatFoley('boss_roar');
    if (actBoss) {
      this.actBossEntranceSec = 2.4;
      this.triggerShake(8, 0.35, true);
      this.zones.push({ x: spawnX, y: spawnY, radius: 175, kind: 'abyss_vortex', life: 2.8, maxLife: 2.8 });
      this.effects.push(
        { x: spawnX, y: spawnY, radius: 165, color: actBoss.accentColor, life: 0.72, maxLife: 0.72, kind: 'ring' },
        { x: spawnX, y: spawnY, radius: 245, color: actBoss.secondaryColor, life: 0.95, maxLife: 0.95, kind: 'ring' },
        { x: spawnX, y: spawnY, radius: 325, color: '#ffffff', life: 1.1, maxLife: 1.1, kind: 'ring' },
      );
      this.spawnParticles(spawnX, spawnY, actBoss.accentColor, 24);
      this.spawnParticles(spawnX, spawnY, actBoss.secondaryColor, 14);
    } else {
      this.triggerShake(8, 0.35, true);
      this.zones.push({ x: spawnX, y: spawnY, radius: 130, kind: 'abyss_vortex', life: 2.2, maxLife: 2.2 });
    }
    const bossMob: ArenaMob = {
      id: `aboss_${this.idCounter++}`,
      spriteId: this.config.bossSpriteId,
      x: spawnX,
      y: spawnY,
      vx: 0,
      vy: 0,
      hp: this.config.bossHp,
      maxHp: this.config.bossHp,
      dmg: this.config.bossDmg,
      speed: this.config.mobSpeedBase * 0.92,
      radius: actBoss ? actBoss.radius : 38,
      isBoss: true,
      hitFlashUntil: 0,
      facingLeft: true,
      isMoving: true,
      atkUntil: 0,
      bossName: this.lang === 'ko' ? this.config.bossNameKo : this.config.bossNameEn,
      bossPhase: 1,
      stagger: 0,
      maxStagger: actBoss ? 180 : 140,
      staggerBrokenUntil: 0,
      staggerBreakCount: 0,
      bossAttackTimer:
        reinc === 0
          ? actBoss
            ? 1.7
            : 1.85
          : Math.max(0.95, (actBoss ? 1.28 : 1.38) - reinc * 0.08),
      bossTelegraphTimer:
        reinc === 0
          ? actBoss
            ? 2.75
            : 3.2
          : Math.max(1.5, (actBoss ? 1.95 : 2.25) - reinc * 0.12),
      chillUntil: 0,
    };
    if (actBoss) {
      (bossMob as unknown as { __actBossSpec?: DiaActBossSpec }).__actBossSpec = actBoss;
    }
    this.mobs.push(bossMob);
    this.emitHud();
  }

  private findNearestMob(): ArenaMob | null {
    let best: ArenaMob | null = null;
    let bestDSq = Infinity;
    for (let i = 0; i < this.mobs.length; i++) {
      const m = this.mobs[i];
      if (m.hp <= 0) continue;
      const dx = m.x - this.playerX;
      const dy = m.y - this.playerY;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDSq) {
        bestDSq = dSq;
        best = m;
      }
    }
    return best;
  }

  private getGlowStamp(color: string, innerAlpha: number): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const key = `${color}_${innerAlpha.toFixed(2)}`;
    const cached = this.glowStampCache.get(key);
    if (cached) return cached;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const gctx = c.getContext('2d');
    if (gctx) {
      let r = 255;
      let g = 255;
      let b = 255;
      const hex = color.startsWith('#') ? color.slice(1) : '';
      if (hex.length === 6) {
        r = parseInt(hex.slice(0, 2), 16) || 0;
        g = parseInt(hex.slice(2, 4), 16) || 0;
        b = parseInt(hex.slice(4, 6), 16) || 0;
      }
      const grad = gctx.createRadialGradient(32, 32, 1, 32, 32, 32);
      grad.addColorStop(0, `rgba(${r},${g},${b},${innerAlpha})`);
      grad.addColorStop(0.65, `rgba(${r},${g},${b},${(innerAlpha * 0.35).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
      gctx.fillStyle = grad;
      gctx.fillRect(0, 0, 64, 64);
    }
    this.glowStampCache.set(key, c);
    return c;
  }

  private pushRenderEntry(y: number, kind: 0 | 1 | 2, mob?: ArenaMob, comp?: ArenaCompanion): void {
    const idx = this.renderQueue.length;
    let entry = this.renderEntryPool[idx];
    if (!entry) {
      entry = { y, kind, mob, comp };
      this.renderEntryPool.push(entry);
    } else {
      entry.y = y;
      entry.kind = kind;
      entry.mob = mob;
      entry.comp = comp;
    }
    this.renderQueue.push(entry);
  }

  private getShadowStamp(): HTMLCanvasElement | null {
    if (this.shadowStamp) return this.shadowStamp;
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 32;
    const sctx = c.getContext('2d');
    if (sctx) {
      sctx.save();
      sctx.translate(32, 16);
      sctx.scale(1, 0.5);
      const grad = sctx.createRadialGradient(0, 0, 2, 0, 0, 30);
      grad.addColorStop(0.0, 'rgba(14, 18, 30, 0.19)');
      grad.addColorStop(0.35, 'rgba(14, 18, 30, 0.11)');
      grad.addColorStop(0.7, 'rgba(14, 18, 30, 0.03)');
      grad.addColorStop(1.0, 'rgba(14, 18, 30, 0)');
      sctx.fillStyle = grad;
      sctx.beginPath();
      sctx.arc(0, 0, 30, 0, Math.PI * 2);
      sctx.fill();
      sctx.restore();
    }
    this.shadowStamp = c;
    return c;
  }

  private getScaledSpriteSheet(
    spriteId: string,
    sheet: QuestImageSource,
    frameW: number,
    frameH: number,
    targetFrameSize: number,
  ): { img: QuestImageSource | HTMLCanvasElement; fw: number; fh: number } {
    if (typeof document === 'undefined' || frameW <= targetFrameSize) {
      return { img: sheet, fw: frameW, fh: frameH };
    }
    const cacheKey = `${spriteId}:${targetFrameSize}`;
    const cached = this.arenaSheetCache.get(cacheKey);
    if (cached) {
      return { img: cached.canvas, fw: cached.fw, fh: cached.fh };
    }
    const cols = Math.max(1, Math.round(sheet.width / frameW));
    const rows = Math.max(1, Math.round(sheet.height / frameH));
    const tfw = targetFrameSize;
    const tfh = Math.max(1, Math.round((frameH * targetFrameSize) / frameW));
    const off = document.createElement('canvas');
    off.width = cols * tfw;
    off.height = rows * tfh;
    const octx = off.getContext('2d');
    if (octx) {
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = 'high';
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          octx.drawImage(
            sheet,
            c * frameW,
            r * frameH,
            frameW,
            frameH,
            c * tfw,
            r * tfh,
            tfw,
            tfh,
          );
        }
      }
    }
    const entry = { canvas: off, fw: tfw, fh: tfh };
    this.arenaSheetCache.set(cacheKey, entry);
    return { img: entry.canvas, fw: entry.fw, fh: entry.fh };
  }

  private getBakedFloorPattern(
    ctx: CanvasRenderingContext2D,
    textureKey: string,
    floorBg: string,
  ): CanvasPattern | null {
    const cacheKey = `${textureKey}:${floorBg}`;
    const existing = this.bakedFloorCache.get(cacheKey);
    if (existing !== undefined) return existing;
    const floorImg = this.assets.images.get(textureKey);
    if (!floorImg || floorImg.width <= 0 || typeof document === 'undefined') {
      return null;
    }
    const w = floorImg.width;
    const h = floorImg.height;
    const off = document.createElement('canvas');
    // Bake a 2x2 mirrored tile so non-seamless textures wrap with zero cross-grid seams
    off.width = w * 2;
    off.height = h * 2;
    const octx = off.getContext('2d');
    if (octx) {
      octx.fillStyle = floorBg;
      octx.fillRect(0, 0, off.width, off.height);
      octx.globalAlpha = 0.85;
      // Top-left: normal
      octx.drawImage(floorImg, 0, 0);
      // Top-right: mirror X
      octx.save();
      octx.translate(w * 2, 0);
      octx.scale(-1, 1);
      octx.drawImage(floorImg, 0, 0);
      octx.restore();
      // Bottom-left: mirror Y
      octx.save();
      octx.translate(0, h * 2);
      octx.scale(1, -1);
      octx.drawImage(floorImg, 0, 0);
      octx.restore();
      // Bottom-right: mirror X & Y
      octx.save();
      octx.translate(w * 2, h * 2);
      octx.scale(-1, -1);
      octx.drawImage(floorImg, 0, 0);
      octx.restore();
      octx.globalAlpha = 1;
    }
    const pat = ctx.createPattern(off, 'repeat');
    this.bakedFloorCache.set(cacheKey, pat);
    return pat;
  }

  private tracePoly(ctx: CanvasRenderingContext2D, pts: ReadonlyArray<[number, number]>, scale = 1): void {
    if (pts.length === 0) return;
    ctx.beginPath();
    ctx.moveTo(pts[0][0] * scale, pts[0][1] * scale);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0] * scale, pts[i][1] * scale);
    }
    ctx.closePath();
  }

  private traceRegularPoly(ctx: CanvasRenderingContext2D, sides: number, radius: number, rot = 0): void {
    const step = (Math.PI * 2) / sides;
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = rot + i * step;
      const px = Math.cos(a) * radius;
      const py = Math.sin(a) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  private render(now: number): void {
    if (!this.ctx || !this.canvas) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const w = this.viewportW;
    const h = this.viewportH;
    const { theme } = this.config;
    const zoomScale = this.zoom;
    const viewW = w / zoomScale;
    const viewH = h / zoomScale;

    const shakeFactor =
      this.shakeTime > 0 && this.shakeDuration > 0 ? this.shakeTime / this.shakeDuration : 0;
    const effShake = this.shakeIntensity * shakeFactor;
    const sx = effShake > 0 ? (Math.random() - 0.5) * effShake * 2 : 0;
    const sy = effShake > 0 ? (Math.random() - 0.5) * effShake * 2 : 0;
    const camBaseX = this.camInitialized ? this.camX : this.playerX;
    const camBaseY = this.camInitialized ? this.camY : this.playerY;
    const camX = Math.round(camBaseX - viewW / 2 + sx + this.__diaCamKickX);
    const camY = Math.round(camBaseY - viewH / 2 + sy + this.__diaCamKickY);

    const cullMargin = 110 / zoomScale;
    const viewMinX = camX - cullMargin;
    const viewMaxX = camX + viewW + cullMargin;
    const viewMinY = camY - cullMargin;
    const viewMaxY = camY + viewH + cullMargin;
    const useAdditive = this.perfTier !== 'low';

    ctx.save();
    ctx.scale(zoomScale, zoomScale);
    ctx.translate(-camX, -camY);

    // 1. Single-Pass Opaque Baked Floor Pattern (Colosseum bounded pit / Castle Courtyard / Baked Tile)
    if (this.config.mode === 'colosseum') {
      ctx.fillStyle = '#16120e';
      ctx.fillRect(camX, camY, viewW, viewH);
      const colImg = this.assets.images.get('arena-floor-colosseum');
      const fullHalf = COLOSSEUM_ARENA_RADIUS + 85;
      if (colImg && colImg.naturalWidth > 0) {
        ctx.drawImage(colImg, -fullHalf, -fullHalf, fullHalf * 2, fullHalf * 2);
      } else {
        ctx.fillStyle = '#8c7250';
        ctx.beginPath();
        ctx.arc(0, 0, COLOSSEUM_ARENA_RADIUS, 0, Math.PI * 2);
        ctx.fill();
      }
      // AAA-034: Grand Colosseum engraved double brass ring, central tournament medallion & 8 perimeter war braziers
      ctx.save();
      ctx.strokeStyle = 'rgba(156, 116, 50, 0.85)';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, COLOSSEUM_ARENA_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(244, 212, 131, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, COLOSSEUM_ARENA_RADIUS - 14, 0, Math.PI * 2);
      ctx.stroke();
      // Central duel crest & cardinal compass lines
      ctx.strokeStyle = 'rgba(244, 212, 131, 0.24)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 88, 0, Math.PI * 2);
      ctx.moveTo(42, 0);
      ctx.arc(0, 0, 42, 0, Math.PI * 2);
      ctx.stroke();
      const reducedMotion = this.isReducedMotion();
      const colBrazierGlow = this.getGlowStamp('#f59e0b', 0.34);
      const colRingR = COLOSSEUM_ARENA_RADIUS + 12;
      for (let bi = 0; bi < 8; bi++) {
        const ang = (bi * Math.PI) / 4;
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        // Subtle compass notch on inner ring
        ctx.strokeStyle = 'rgba(244, 212, 131, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cosA * (COLOSSEUM_ARENA_RADIUS - 24), sinA * (COLOSSEUM_ARENA_RADIUS - 24));
        ctx.lineTo(cosA * (COLOSSEUM_ARENA_RADIUS - 6), sinA * (COLOSSEUM_ARENA_RADIUS - 6));
        ctx.stroke();
        // Perimeter war brazier with Zero-GC cached firelight glow
        const bx = cosA * colRingR;
        const by = sinA * colRingR;
        if (bx < viewMinX - 80 || bx > viewMaxX + 80 || by < viewMinY - 80 || by > viewMaxY + 80) continue;
        const flk = reducedMotion ? 1 : 0.88 + Math.sin(now * 0.013 + bi * 1.3) * 0.12;
        if (colBrazierGlow && this.perfTier !== 'low') {
          const gr = 68 * flk;
          ctx.drawImage(colBrazierGlow, bx - gr, by - gr, gr * 2, gr * 2);
        }
        ctx.fillStyle = '#241c17';
        ctx.strokeStyle = '#9c7432';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(bx, by, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(bx, by - 1.5, 6.2 * flk, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(bx, by - 2.8, 3.2 * flk, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (this.config.mode === 'siege') {
      this.drawSiegeCourtyardBackground(ctx, camX, camY, viewW, viewH, now);
    } else {
      const bakedPat = this.getBakedFloorPattern(ctx, theme.floorTextureKey, theme.floorBg);
      if (bakedPat) {
        ctx.fillStyle = bakedPat;
        ctx.fillRect(camX, camY, viewW, viewH);
      } else {
        ctx.fillStyle = theme.floorBg;
        ctx.fillRect(camX, camY, viewW, viewH);
        const step = 64;
        const startX = Math.floor(camX / step) * step;
        const startY = Math.floor(camY / step) * step;
        ctx.strokeStyle = theme.tileLine;
        ctx.lineWidth = 1.2;
        for (let x = startX; x < camX + viewW + step; x += step) {
          ctx.beginPath();
          ctx.moveTo(x, camY);
          ctx.lineTo(x, camY + viewH);
          ctx.stroke();
        }
        for (let y = startY; y < camY + viewH + step; y += step) {
          ctx.beginPath();
          ctx.moveTo(camX, y);
          ctx.lineTo(camX + viewW, y);
          ctx.stroke();
        }
      }
    }

    // 2. Infinite Battlefield Ambient Ground Rune Anchors (Field/Tower/Boss only — kept clean in Colosseum & Siege)
    if (this.config.mode !== 'colosseum' && this.config.mode !== 'siege') {
      ctx.save();
      const cellStep = 420;
      const minGX = Math.floor((camX - cellStep) / cellStep) * cellStep;
      const maxGX = camX + viewW + cellStep;
      const minGY = Math.floor((camY - cellStep) / cellStep) * cellStep;
      const maxGY = camY + viewH + cellStep;
      const runeStamp = this.getGlowStamp(theme.accent, 0.16);
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 1.25;
      for (let gy = minGY; gy <= maxGY; gy += cellStep) {
        for (let gx = minGX; gx <= maxGX; gx += cellStep) {
          const seed = Math.sin(gx * 0.013 + gy * 0.029);
          const rx = gx + seed * 85;
          const ry = gy + Math.cos(gx * 0.019 - gy * 0.017) * 85;
          if (rx < viewMinX || rx > viewMaxX || ry < viewMinY || ry > viewMaxY) continue;
          const glowR = 46 + Math.sin(this.elapsedSec * 1.6 + gx) * 6;
          if (runeStamp) {
            ctx.drawImage(runeStamp, rx - glowR, ry - glowR, glowR * 2, glowR * 2);
          }
          ctx.globalAlpha = 0.24;
          ctx.beginPath();
          ctx.arc(rx, ry, 22, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
      // AAA-034 & AAA-042: Diegetic Boss/Tower Sanctuary Origin Crest & 4 Corner Biome War Braziers
      if (
        this.perfTier !== 'low' &&
        (this.config.mode === 'infinite_tower' || this.config.mode === 'episode') &&
        viewMinX <= 260 &&
        viewMaxX >= -260 &&
        viewMinY <= 260 &&
        viewMaxY >= -260
      ) {
        const reducedMotion = this.isReducedMotion();
        const outerRingColor = this.bossSpawned ? 'rgba(161, 47, 53, 0.42)' : 'rgba(156, 116, 50, 0.34)';
        const innerRingColor = this.bossSpawned ? 'rgba(244, 212, 131, 0.32)' : 'rgba(244, 212, 131, 0.22)';
        ctx.strokeStyle = outerRingColor;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, 124, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = innerRingColor;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(0, 0, 92, 0, Math.PI * 2);
        ctx.stroke();
        // 8-point cardinal compass ticks
        ctx.strokeStyle = innerRingColor;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let ti = 0; ti < 8; ti++) {
          const tang = (ti * Math.PI) / 4;
          ctx.moveTo(Math.cos(tang) * 94, Math.sin(tang) * 94);
          ctx.lineTo(Math.cos(tang) * 122, Math.sin(tang) * 122);
        }
        ctx.stroke();
        // 4 diagonal Sanctuary War Braziers with Zero-GC cached firelight glow
        const brazierGlow = this.getGlowStamp(this.bossSpawned ? '#dc2626' : '#f59e0b', 0.3);
        const brazierR = 176;
        for (let bi = 0; bi < 4; bi++) {
          const bang = Math.PI * 0.25 + (bi * Math.PI) / 2;
          const bx = Math.cos(bang) * brazierR;
          const by = Math.sin(bang) * brazierR;
          if (bx < viewMinX - 80 || bx > viewMaxX + 80 || by < viewMinY - 80 || by > viewMaxY + 80) continue;
          const flk = reducedMotion ? 1 : 0.88 + Math.sin(now * 0.012 + bi * 1.7) * 0.12;
          if (brazierGlow) {
            const gr = 64 * flk;
            ctx.drawImage(brazierGlow, bx - gr, by - gr, gr * 2, gr * 2);
          }
          ctx.fillStyle = '#241c17';
          ctx.strokeStyle = this.bossSpawned ? '#a12f35' : '#9c7432';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(bx, by, 9.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = this.bossSpawned ? '#ef4444' : '#f97316';
          ctx.beginPath();
          ctx.arc(bx, by - 1.4, 5.6 * flk, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(bx, by - 2.6, 2.8 * flk, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 2b. Persistent Combat Ground Decals (Scorch / Frost / Blood Rune / Lightning / Poison)
    if (this.__diaGroundDecals.length > 0 && this.perfTier !== 'low') {
      ctx.save();
      for (let i = 0; i < this.__diaGroundDecals.length; i++) {
        const gd = this.__diaGroundDecals[i];
        const age = now - gd.createdAt;
        if (age < 0 || age >= gd.duration) continue;
        if (
          gd.x + gd.radius < viewMinX ||
          gd.x - gd.radius > viewMaxX ||
          gd.y + gd.radius < viewMinY ||
          gd.y - gd.radius > viewMaxY
        ) {
          continue;
        }
        const fade = Math.max(0, Math.min(1, (1 - age / gd.duration) * 1.45));
        ctx.save();
        ctx.translate(gd.x, gd.y);
        ctx.scale(1, 0.56);
        const r = gd.radius;
        if (gd.kind === 'scorch') {
          ctx.fillStyle = `rgba(18, 12, 10, ${(0.44 * fade).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(249, 115, 22, ${(0.32 * fade).toFixed(3)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
          ctx.stroke();
        } else if (gd.kind === 'frost') {
          ctx.fillStyle = `rgba(125, 211, 252, ${(0.26 * fade).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(224, 242, 254, ${(0.45 * fade).toFixed(3)})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
          ctx.stroke();
        } else if (gd.kind === 'lightning') {
          ctx.fillStyle = `rgba(30, 27, 75, ${(0.34 * fade).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(253, 224, 71, ${(0.4 * fade).toFixed(3)})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.9, gd.seed, gd.seed + Math.PI * 1.35);
          ctx.stroke();
        } else if (gd.kind === 'poison') {
          ctx.fillStyle = `rgba(22, 101, 52, ${(0.34 * fade).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(74, 222, 128, ${(0.36 * fade).toFixed(3)})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          // blood_rune
          ctx.fillStyle = `rgba(127, 29, 29, ${(0.36 * fade).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(248, 113, 113, ${(0.28 * fade).toFixed(3)})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.68, gd.seed, gd.seed + Math.PI * 1.5);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
    }

    // 3. Additive Ground VFX Zones & Boss Red Telegraphs
    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i];
      if (z.x + z.radius < camX || z.x - z.radius > camX + viewW || z.y + z.radius < camY || z.y - z.radius > camY + viewH) {
        continue;
      }
      if (z.kind === 'dragon_shield') {
        // Kadan — Dragon's Breath: SNSHero Logo Shield planted in ground + Translucent Cyan/Gold Barrier Dome
        const fade = Math.min(1, z.life / 0.35);
        const pulse = 0.97 + Math.sin(this.elapsedSec * 7.0) * 0.03;
        const shieldImg = this.assets.images.get('arena-ult-kadan_shield');
        ctx.save();
        ctx.translate(z.x, z.y);
        // Translucent protective barrier fill
        ctx.fillStyle = `rgba(56, 189, 248, ${(0.09 * fade).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * pulse, 0, Math.PI * 2);
        ctx.fill();
        // Outer translucent golden-cyan barrier ring
        ctx.strokeStyle = `rgba(125, 211, 252, ${(0.62 * fade).toFixed(3)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * pulse, 0, Math.PI * 2);
        ctx.stroke();
        // Rotating dragon-rune dashed inner ring
        ctx.save();
        ctx.rotate(this.elapsedSec * 1.0);
        ctx.strokeStyle = `rgba(253, 224, 71, ${(0.52 * fade).toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([16, 12]);
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * 0.88, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        // Planted SNSHero Logo Shield (translucent)
        ctx.save();
        ctx.globalAlpha = 0.72 * fade;
        const plantPop = Math.min(1, (z.maxLife - z.life) * 8);
        const shieldSize = 74 * (0.85 + 0.15 * plantPop);
        if (shieldImg && shieldImg.naturalWidth > 0) {
          ctx.drawImage(shieldImg, -shieldSize * 0.5, -shieldSize * 0.62, shieldSize, shieldSize);
        } else {
          ctx.fillStyle = '#1d4ed8';
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.globalAlpha = 0.88 * fade;
        ctx.font = '900 11px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.82)';
        const label = `SHIELD ${z.life.toFixed(1)}s`;
        ctx.strokeText(label, 0, -shieldSize * 0.66);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillText(label, 0, -shieldSize * 0.66);
        ctx.restore();
        ctx.restore();
        continue;
      }

      if (z.kind === 'wind_song') {
        // Silia — Song of the Wind: Translucent Swirling Emerald Tailwind Vortex
        const fade = Math.min(1, z.life / 0.35);
        const windImg = this.assets.images.get('arena-ult-silia_wind');
        const pulse = 0.97 + Math.sin(this.elapsedSec * 5.2) * 0.03;
        ctx.save();
        ctx.translate(z.x, z.y);
        if (windImg && windImg.naturalWidth > 0) {
          ctx.save();
          ctx.globalAlpha = 0.54 * fade;
          ctx.rotate(this.elapsedSec * 1.45);
          const drawR = z.radius * 1.08 * pulse;
          ctx.drawImage(windImg, -drawR, -drawR, drawR * 2, drawR * 2);
          ctx.restore();
        } else {
          ctx.fillStyle = `rgba(34, 197, 94, ${(0.12 * fade).toFixed(3)})`;
          ctx.strokeStyle = `rgba(74, 222, 128, ${(0.58 * fade).toFixed(3)})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.globalAlpha = 0.88 * fade;
        ctx.font = '900 11px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.82)';
        const label = `+HP ${z.life.toFixed(1)}s`;
        ctx.strokeText(label, 0, -z.radius * 0.16);
        ctx.fillStyle = '#bbf7d0';
        ctx.fillText(label, 0, -z.radius * 0.16);
        ctx.restore();
        continue;
      }

      if (z.kind === 'meteor_burn') {
        // Ignis — Burning Meteor Crater: Translucent Soft-Feathered Volcanic Lava Fire Crater
        const fade = Math.min(1, z.life / 0.45);
        const craterImg = this.assets.images.get('arena-ult-ignis_crater');
        const flicker = 0.96 + Math.sin(this.elapsedSec * 11 + z.x * 0.1) * 0.04;
        ctx.save();
        ctx.translate(z.x, z.y);
        if (craterImg && craterImg.naturalWidth > 0) {
          ctx.globalAlpha = 0.48 * fade;
          const drawR = z.radius * 1.12 * flicker;
          ctx.drawImage(craterImg, -drawR, -drawR, drawR * 2, drawR * 2);
        } else {
          ctx.fillStyle = `rgba(249, 115, 22, ${(0.22 * fade).toFixed(3)})`;
          ctx.strokeStyle = `rgba(251, 146, 60, ${(0.55 * fade).toFixed(3)})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
        continue;
      }

      if (z.kind === 'quake_slam') {
        // Grimli — Earthquake Slam: Translucent Dwarven Rune Fissure Crater + Seismic Shockwave
        const fade = Math.min(1, z.life / 0.35);
        const quakeImg = this.assets.images.get('arena-ult-grimli_quake');
        ctx.save();
        ctx.translate(z.x, z.y);
        if (quakeImg && quakeImg.naturalWidth > 0) {
          ctx.globalAlpha = 0.52 * fade;
          const drawR = z.radius * 1.05;
          ctx.drawImage(quakeImg, -drawR, -drawR, drawR * 2, drawR * 2);
        } else {
          ctx.fillStyle = `rgba(120, 53, 15, ${(0.18 * fade).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
          ctx.fill();
        }
        // Subtle pulsing amber seismic wave ring
        const wavePct = (this.elapsedSec * 1.6) % 1;
        ctx.strokeStyle = `rgba(251, 191, 36, ${((1 - wavePct) * 0.58 * fade).toFixed(3)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * (0.25 + wavePct * 0.75), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.88 * fade;
        ctx.font = '900 11px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.82)';
        const label = `SLOW ${z.life.toFixed(1)}s`;
        ctx.strokeText(label, 0, -18);
        ctx.fillStyle = '#fde68a';
        ctx.fillText(label, 0, -18);
        ctx.restore();
        continue;
      }

      if (z.kind === 'boss_telegraph') {
        const pct = 1 - Math.max(0, z.life / z.maxLife);
        const isImminent = z.life <= 0.28;
        ctx.save();
        ctx.fillStyle = isImminent ? 'rgba(244, 63, 94, 0.28)' : 'rgba(239, 68, 68, 0.16)';
        ctx.strokeStyle = isImminent ? 'rgba(254, 240, 138, 0.96)' : 'rgba(248, 113, 113, 0.9)';
        ctx.lineWidth = isImminent ? 3.5 : 2.5;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Subtle 4-tick runic crosshair for spatial readability
        const tickRot = this.isReducedMotion() ? 0 : this.elapsedSec * 0.9;
        ctx.strokeStyle = isImminent ? 'rgba(255, 255, 255, 0.82)' : 'rgba(252, 165, 165, 0.55)';
        ctx.lineWidth = 1.6;
        const tickIn = z.radius * 0.78;
        const tickOut = z.radius * 0.96;
        ctx.beginPath();
        for (let t = 0; t < 4; t++) {
          const a = tickRot + (t * Math.PI) / 2;
          ctx.moveTo(z.x + Math.cos(a) * tickIn, z.y + Math.sin(a) * tickIn);
          ctx.lineTo(z.x + Math.cos(a) * tickOut, z.y + Math.sin(a) * tickOut);
        }
        ctx.stroke();

        ctx.fillStyle = isImminent ? 'rgba(251, 113, 133, 0.48)' : 'rgba(239, 68, 68, 0.34)';
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius * pct, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }

      const vfxKey = `arena-vfx-${z.kind}`;
      const zImg = this.assets.images.get(vfxKey);
      const lifeRatio = Math.max(0, z.life / z.maxLife);
      const easeIn = Math.min(1, (1 - lifeRatio) * 5 + 0.25);
      ctx.save();
      if (useAdditive) ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.82, lifeRatio * 1.15 * easeIn);
      ctx.translate(z.x, z.y);
      ctx.rotate(
        z.kind === 'star_circle'
          ? this.elapsedSec * 0.42
          : z.kind === 'abyss_vortex'
            ? this.elapsedSec * 0.78
            : 0,
      );
      if (zImg && zImg.width > 0) {
        ctx.drawImage(zImg, -z.radius, -z.radius, z.radius * 2, z.radius * 2);
      } else {
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3b. Ignis Falling Ultimate Meteors (Nano Banana 3 blazing meteor sprite + target impact ring)
    const meteorImg = this.assets.images.get('arena-ult-ignis_meteor');
    for (let i = 0; i < this.ultMeteors.length; i++) {
      const mt = this.ultMeteors[i];
      const t = Math.max(0, Math.min(1, mt.progress));
      const mx = mt.startX + (mt.targetX - mt.startX) * t;
      const my = mt.startY + (mt.targetY - mt.startY) * t;
      ctx.save();
      // Target impact warning ring on ground (translucent)
      ctx.fillStyle = `rgba(239, 68, 68, ${(0.07 + t * 0.12).toFixed(3)})`;
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.58)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(mt.targetX, mt.targetY, mt.radius * (0.35 + t * 0.65), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (meteorImg && meteorImg.naturalWidth > 0) {
        ctx.globalAlpha = 0.74;
        const mSize = 112 + t * 24;
        // Offset so the fiery boulder head (bottom-right of sprite) leads into (mx, my)
        ctx.drawImage(meteorImg, mx - mSize * 0.72, my - mSize * 0.72, mSize, mSize);
      } else {
        ctx.fillStyle = '#7c2d12';
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(mx, my, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Rich RPG Loot Drops (Viewport Culled + Cached Glow Stamps)
    const xpStamp = this.getGlowStamp('#38bdf8', 0.45);
    const hpStamp = this.getGlowStamp('#4ade80', 0.35);
    for (let i = 0; i < this.drops.length; i++) {
      const dr = this.drops[i];
      if (dr.x < viewMinX || dr.x > viewMaxX || dr.y < viewMinY || dr.y > viewMaxY) continue;
      let bounceY = 0;
      if (dr.spawnAt !== undefined) {
        const ageMs = now - dr.spawnAt;
        if (ageMs >= 0 && ageMs < 420) {
          const p = ageMs / 420;
          const arcH = dr.arcHeight ?? this.getDropArcHeight(dr.equip);
          if (p < 0.72) {
            bounceY = -Math.sin((p / 0.72) * Math.PI) * arcH;
          } else {
            bounceY = -Math.sin(((p - 0.72) / 0.28) * Math.PI) * (arcH * 0.28);
          }
        }
      }
      const bob = Math.sin(this.elapsedSec * 4.4 + dr.x * 0.08 + dr.y * 0.05) * 3.2 + bounceY;
      if (dr.kind === 'equip' && dr.equip) {
        const isMythic = dr.equip.rarity === 'mythic';
        const isLegendary = dr.equip.rarity === 'legendary';
        const beamCol = isMythic
          ? '#f43f5e'
          : isLegendary
            ? '#fb923c'
            : dr.equip.rarity === 'rare'
              ? '#facc15'
              : '#38bdf8';
        const beamH = isMythic ? 360 : isLegendary ? 240 : dr.equip.rarity === 'rare' ? 110 : 72;
        const beamW = isMythic ? 34 : isLegendary ? 24 : 12;
        ctx.save();
        if (useAdditive) ctx.globalCompositeOperation = 'lighter';
        // Diablo Sky-Piercing Vertical Light Pillar
        const beamGrad = ctx.createLinearGradient(dr.x, dr.y + 4, dr.x, dr.y - beamH);
        beamGrad.addColorStop(0, beamCol);
        beamGrad.addColorStop(0.45, isMythic ? 'rgba(232,121,249,0.55)' : isLegendary ? 'rgba(251,146,60,0.42)' : 'rgba(56,189,248,0.22)');
        beamGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = isMythic ? 0.68 : isLegendary ? 0.54 : 0.28;
        ctx.fillStyle = beamGrad;
        ctx.fillRect(dr.x - beamW / 2, dr.y - beamH, beamW, beamH + 4);
        // Core blinding white laser spine
        ctx.globalAlpha = isMythic ? 0.92 : isLegendary ? 0.8 : 0.65;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(dr.x - (isMythic ? 4 : isLegendary ? 3 : 2), dr.y - beamH * 0.72, isMythic ? 8 : isLegendary ? 6 : 4, beamH * 0.72 + 4);
        // Diablo Ground Magic Ring + Rotating Star Crest for Legendary/Mythic
        ctx.globalAlpha = 0.9;
        const haloPulse = (isMythic ? 26 : isLegendary ? 20 : 14) + Math.sin(this.elapsedSec * 5.5 + dr.x) * 3.5;
        ctx.strokeStyle = beamCol;
        ctx.lineWidth = isMythic ? 2.8 : isLegendary ? 2.2 : 1.6;
        ctx.beginPath();
        ctx.ellipse(dr.x, dr.y + 4, haloPulse, haloPulse * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
        if (isMythic || isLegendary) {
          ctx.strokeStyle = isMythic ? '#f0abfc' : '#fde047';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(dr.x, dr.y + 4, haloPulse * 1.45, haloPulse * 0.6, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();

        // Subtle feathered ground shadow
        drawSoftContactShadow(ctx, dr.x, dr.y + 5, 11, 4, 0.65);

        const eqCustomImg = this.getItemIconImage(dr.equip.iconUrl);
        const eqSpriteKey = this.getEquipDropSpriteKey(dr.equip);
        const eqImg = eqCustomImg || this.assets.images.get(eqSpriteKey);
        if (eqImg && (eqImg.naturalWidth > 0 || eqImg.width > 0)) {
          ctx.drawImage(eqImg, dr.x - 15, dr.y - 18 + bob, 30, 30);
        } else {
          ctx.fillStyle = beamCol;
          ctx.beginPath();
          ctx.arc(dr.x, dr.y - 4 + bob, 9, 0, Math.PI * 2);
          ctx.fill();
        }
        const dxp = dr.x - this.playerX;
        const dyp = dr.y - this.playerY;
        if (dxp * dxp + dyp * dyp < 250 * 250) {
          const lbl = this.lang === 'ko' ? dr.equip.nameKo : dr.equip.nameEn;
          ctx.save();
          ctx.font = '800 10px ui-monospace, monospace';
          ctx.textAlign = 'center';
          const tw = ctx.measureText(lbl).width + 10;
          ctx.fillStyle = 'rgba(8, 11, 20, 0.85)';
          ctx.fillRect(dr.x - tw / 2, dr.y - 34 + bob, tw, 15);
          ctx.strokeStyle = beamCol;
          ctx.lineWidth = 1;
          ctx.strokeRect(dr.x - tw / 2, dr.y - 34 + bob, tw, 15);
          ctx.fillStyle = beamCol;
          ctx.fillText(lbl, dr.x, dr.y - 23 + bob);
          ctx.restore();
        }
        continue;
      }

      // Ground shadow for XP / Gold / HP drops
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(dr.x, dr.y + 4, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      if (dr.kind === 'hp') {
        if (hpStamp) ctx.drawImage(hpStamp, dr.x - 15, dr.y - 18 + bob, 30, 30);
        const flaskImg = this.assets.images.get('item-flask');
        if (flaskImg && flaskImg.width > 0 && flaskImg.height > 0) {
          // item-flask.png is a 6-frame horizontal spritesheet (384x64); crop a single square frame
          const frameCount = flaskImg.width > flaskImg.height * 1.5 ? Math.max(1, Math.floor(flaskImg.width / flaskImg.height)) : 1;
          const frameSize = frameCount > 1 ? flaskImg.height : flaskImg.width;
          const frameIdx = frameCount > 1 ? Math.floor(this.elapsedSec * 5) % frameCount : 0;
          ctx.drawImage(
            flaskImg,
            frameIdx * frameSize,
            0,
            frameSize,
            flaskImg.height,
            dr.x - 10,
            dr.y - 13 + bob,
            20,
            20,
          );
        } else {
          ctx.fillStyle = '#4ade80';
          ctx.beginPath();
          ctx.arc(dr.x, dr.y - 3 + bob, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (dr.kind === 'gold') {
        const spinW = Math.max(0.32, Math.abs(Math.cos(this.elapsedSec * 5.2 + dr.x * 0.1))) * 6.5;
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.ellipse(dr.x + 1, dr.y - 3 + bob, spinW + 1, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.ellipse(dr.x, dr.y - 3 + bob, spinW, 6.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(dr.x - spinW * 0.25, dr.y - 5 + bob, Math.max(1.2, spinW * 0.35), 2);
      } else {
        if (xpStamp) ctx.drawImage(xpStamp, dr.x - 12, dr.y - 15 + bob, 24, 24);
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.arc(dr.x, dr.y - 3 + bob, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#bae6fd';
        ctx.beginPath();
        ctx.arc(dr.x - 1.2, dr.y - 4.4 + bob, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Zero-Closure Y-Sorted Mobs, Companions & Player Hero (Viewport Culled)
    this.renderQueue.length = 0;

    for (let i = 0; i < this.mobs.length; i++) {
      const mob = this.mobs[i];
      if (mob.hp <= 0) continue;
      if (mob.x < viewMinX || mob.x > viewMaxX || mob.y < viewMinY || mob.y > viewMaxY) continue;
      this.pushRenderEntry(mob.y, 0, mob, undefined);
    }

    for (let i = 0; i < this.companions.length; i++) {
      const comp = this.companions[i];
      this.pushRenderEntry(comp.y, 1, undefined, comp);
    }

    this.pushRenderEntry(this.playerY, 2, undefined, undefined);
    this.renderQueue.sort((a, b) => a.y - b.y);

    const playerSprite = this.getPlayerSpriteId();
    const playerAnim = this.getPlayerAnimState(now);
    const playerAtkElapsed = Math.max(0, now - this.playerAtkStartedAt);
    for (let i = 0; i < this.renderQueue.length; i++) {
      const ent = this.renderQueue[i];
      if (ent.kind === 0 && ent.mob) {
        const mob = ent.mob;
        const anim: 'idle' | 'walk' | 'atk' =
          now < mob.atkUntil ? 'atk' : mob.isMoving ? 'walk' : 'idle';
        const actBossSpec = (mob as unknown as { __actBossSpec?: DiaActBossSpec }).__actBossSpec;
        if (actBossSpec) {
          const pulse = 1 + Math.sin(this.elapsedSec * 5.2) * 0.08;
          const bossSigil = getDiaUiVfxImage('vfx_boss_telegraph_sigil');
          ctx.save();
          if (bossSigil) {
            const sSz = 112 * pulse;
            ctx.globalAlpha = 0.48;
            ctx.drawImage(bossSigil, mob.x - sSz * 0.5, mob.y + 18 - sSz * 0.5, sSz, sSz);
          } else {
            ctx.translate(mob.x, mob.y + 18);
            ctx.scale(1, 0.45);
            const auraGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, 56 * pulse);
            auraGrad.addColorStop(0, actBossSpec.auraColor);
            auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = auraGrad;
            ctx.beginPath();
            ctx.arc(0, 0, 56 * pulse, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
        if (!mob.isBoss && mob.isElite && mob.eliteAffix && this.perfTier !== 'low') {
          const pulse = this.isReducedMotion() ? 1 : 0.92 + Math.sin(now * 0.006 + mob.x * 0.05) * 0.08;
          const ar = 27 * pulse;
          const affixFill =
            mob.eliteAffix === 'molten'
              ? 'rgba(251, 146, 60, 0.42)'
              : mob.eliteAffix === 'frost'
                ? 'rgba(56, 189, 248, 0.42)'
                : mob.eliteAffix === 'haste'
                  ? 'rgba(52, 211, 153, 0.42)'
                  : 'rgba(232, 121, 249, 0.42)';
          const affixStroke =
            mob.eliteAffix === 'molten'
              ? '#f97316'
              : mob.eliteAffix === 'frost'
                ? '#38bdf8'
                : mob.eliteAffix === 'haste'
                  ? '#34d399'
                  : '#e879f9';
          ctx.save();
          ctx.translate(mob.x, mob.y + 15);
          ctx.scale(1, 0.46);
          const ag = ctx.createRadialGradient(0, 0, ar * 0.15, 0, 0, ar);
          ag.addColorStop(0, affixFill);
          ag.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = ag;
          ctx.beginPath();
          ctx.arc(0, 0, ar, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = affixStroke;
          ctx.lineWidth = 2;
          ctx.globalAlpha = 0.78;
          ctx.beginPath();
          ctx.arc(0, 0, ar * 0.92, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        const bossDrawSize = mob.isBoss ? Math.round(86 * (actBossSpec?.scaleMult || 1)) : 48;
        // Diegetic Elemental Mark & Superconduct Def-Shred Ring beneath feet (AAA-025)
        if (this.perfTier !== 'low') {
          const hasBurn = (mob.burnTimer || 0) > 0;
          const hasChill = mob.chillUntil > now || (mob.slowTimer || 0) > 0;
          const hasShock = (mob.shockUntil || 0) > now;
          const hasShred = (mob.defShredUntil || 0) > now;
          if (hasBurn || hasChill || hasShock || hasShred) {
            const elemPulse = this.isReducedMotion() ? 1 : 0.94 + Math.sin(now * 0.009 + mob.x * 0.04) * 0.06;
            const er = (mob.isBoss ? Math.max(32, mob.radius + 4) : mob.radius + 7) * elemPulse;
            ctx.save();
            ctx.translate(mob.x, mob.y + (mob.isBoss ? 18 : 14));
            ctx.scale(1, 0.44);
            ctx.lineWidth = hasShred ? 2.4 : 2.0;
            ctx.globalAlpha = 0.72;
            if (hasShred) {
              ctx.setLineDash([6, 4]);
              ctx.strokeStyle = '#c084fc';
            } else if (hasBurn) {
              ctx.strokeStyle = '#fb923c';
            } else if (hasShock) {
              ctx.strokeStyle = '#60a5fa';
            } else {
              ctx.strokeStyle = '#38bdf8';
            }
            ctx.beginPath();
            ctx.arc(0, 0, er, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
        // Diegetic Boss & Colosseum Gladiator Stagger / Guard-Break Arc beneath feet (AAA-017, AAA-033)
        const hasStaggerRender = mob.isBoss || (this.config.mode === 'colosseum' && mob.isElite);
        if (hasStaggerRender && (mob.maxStagger || 0) > 0) {
          const isBroken = (mob.staggerBrokenUntil || 0) > now;
          const breakDur = mob.isBoss ? 3200 : 2600;
          const ratio = isBroken
            ? Math.max(0, Math.min(1, ((mob.staggerBrokenUntil || 0) - now) / breakDur))
            : Math.max(0, Math.min(1, (mob.stagger || 0) / Math.max(1, mob.maxStagger || 140)));
          if (ratio > 0.01) {
            const r = Math.max(36, mob.radius + 10);
            ctx.save();
            ctx.translate(mob.x, mob.y + 20);
            ctx.scale(1, 0.44);
            ctx.lineWidth = isBroken ? 5 : 3.6;
            ctx.strokeStyle = 'rgba(36, 28, 23, 0.62)';
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = isBroken ? '#faf7f0' : '#f59e0b';
            ctx.beginPath();
            ctx.arc(0, 0, r, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * ratio);
            ctx.stroke();
            ctx.restore();
          }
        }
        this.drawArenaSprite(
          ctx,
          mob.spriteId,
          mob.x,
          mob.y,
          bossDrawSize,
          mob.facingLeft,
          mob.hitFlashUntil > now,
          anim,
          mob.isBoss ? (actBossSpec?.accentColor || '#f43f5e') : undefined,
        );
        if (hasStaggerRender && (mob.staggerBrokenUntil || 0) > now) {
          const orbitBase = this.isReducedMotion() ? 0 : this.elapsedSec * 4.4;
          const haloY = mob.y - bossDrawSize * 0.54;
          ctx.save();
          for (let si = 0; si < 3; si++) {
            const a = orbitBase + (si * Math.PI * 2) / 3;
            const sx = mob.x + Math.cos(a) * 20;
            const sy = haloY + Math.sin(a) * 6.5;
            ctx.fillStyle = si % 2 === 0 ? '#fde047' : '#faf7f0';
            ctx.beginPath();
            ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
        // AAA-042: Zero-GC cached Burn & Chill ground aura stamps (eliminates per-mob per-frame radial gradient allocations)
        if ((mob.burnTimer || 0) > 0) {
          const burnStamp = this.getGlowStamp('#fb923c', 0.48);
          if (burnStamp) {
            const br = mob.isBoss ? 38 : 22;
            ctx.save();
            ctx.translate(mob.x, mob.y + 12);
            ctx.scale(1, 0.46);
            ctx.drawImage(burnStamp, -br, -br, br * 2, br * 2);
            ctx.restore();
          }
        }
        if (mob.chillUntil > now || (mob.slowTimer || 0) > 0) {
          const chillStamp = this.getGlowStamp('#38bdf8', 0.45);
          if (chillStamp) {
            const cr = mob.isBoss ? 36 : 20;
            ctx.save();
            ctx.translate(mob.x, mob.y + 14);
            ctx.scale(1, 0.44);
            ctx.drawImage(chillStamp, -cr, -cr, cr * 2, cr * 2);
            ctx.restore();
          }
        }
        // AAA-042: Diegetic Execution-Ready Threshold Cue (<=22% normal/elite, <=15% boss/gladiator)
        const mobHpRatio = Math.max(0, Math.min(1, mob.hp / Math.max(1, mob.maxHp)));
        const execThreshold = hasStaggerRender ? 0.15 : 0.22;
        const isExecReady = mob.hp > 0 && mobHpRatio <= execThreshold;
        if (isExecReady && this.perfTier !== 'low') {
          const execPulse = this.isReducedMotion() ? 1 : 0.92 + Math.sin(now * 0.015 + mob.x * 0.05) * 0.08;
          const er = (mob.isBoss ? Math.max(38, mob.radius + 12) : mob.radius + 9) * execPulse;
          ctx.save();
          ctx.translate(mob.x, mob.y + (mob.isBoss ? 20 : 14));
          ctx.scale(1, 0.44);
          ctx.strokeStyle = '#fb7185';
          ctx.lineWidth = mob.isBoss ? 2.8 : 2.0;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.arc(0, 0, er, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        if (this.config.mode !== 'siege' && !mob.isBoss && mob.hp < mob.maxHp) {
          const barW = mob.isElite ? 48 : 40;
          const barH = mob.isElite ? 6 : 5;
          const bx = mob.x - barW / 2;
          const by = mob.y - 35;
          const displayRatio = Math.max(mobHpRatio, Math.min(1, (mob.displayHp ?? mob.hp) / Math.max(1, mob.maxHp)));
          ctx.fillStyle = 'rgba(36, 28, 23, 0.9)';
          ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
          if (mob.isElite || isExecReady) {
            ctx.strokeStyle = isExecReady ? '#fb7185' : '#9c7432';
            ctx.lineWidth = 1;
            ctx.strokeRect(bx - 1, by - 1, barW + 2, barH + 2);
          }
          // Trailing damage ghost bar
          if (displayRatio > mobHpRatio + 0.005) {
            ctx.fillStyle = '#f4d483';
            ctx.fillRect(bx, by, barW * displayRatio, barH);
          }
          ctx.fillStyle = isExecReady
            ? '#fb7185'
            : mob.chillUntil > now || (mob.slowTimer || 0) > 0
              ? '#38bdf8'
              : '#a12f35';
          ctx.fillRect(bx, by, barW * mobHpRatio, barH);
          // Execution threshold tick (22% normal/elite, 15% Colosseum gladiator)
          ctx.fillStyle = 'rgba(250, 247, 240, 0.72)';
          ctx.fillRect(bx + Math.round(barW * execThreshold), by, 1, barH);
        }
        // Crisp crimson-gold Execution Diamond above primed non-boss or boss target
        if (isExecReady && this.config.mode !== 'siege') {
          const pulseScale = this.isReducedMotion() ? 1 : 0.9 + Math.sin(now * 0.016) * 0.14;
          const dy = (mob.isBoss ? mob.y - bossDrawSize * 0.62 : mob.y - 43);
          const r = (mob.isBoss ? 6.2 : 4.2) * pulseScale;
          ctx.save();
          ctx.translate(mob.x, dy);
          ctx.fillStyle = '#fb7185';
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.lineTo(r * 0.85, 0);
          ctx.lineTo(0, r);
          ctx.lineTo(-r * 0.85, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        if (this.config.mode !== 'siege' && !mob.isBoss && mob.isElite && mob.eliteAffix) {
          const affixText =
            mob.eliteAffix === 'molten'
              ? (this.lang === 'ko' ? '화염' : 'MOLTEN')
              : mob.eliteAffix === 'frost'
                ? (this.lang === 'ko' ? '서리' : 'FROST')
                : mob.eliteAffix === 'haste'
                  ? (this.lang === 'ko' ? '질풍' : 'SWIFT')
                  : (this.lang === 'ko' ? '흡혈' : 'VAMPIRIC');
          const affixColor =
            mob.eliteAffix === 'molten'
              ? '#fb923c'
              : mob.eliteAffix === 'frost'
                ? '#38bdf8'
                : mob.eliteAffix === 'haste'
                  ? '#34d399'
                  : '#e879f9';
          ctx.save();
          ctx.font = '800 9px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.lineWidth = 2.6;
          ctx.strokeStyle = 'rgba(6, 10, 18, 0.92)';
          const tagY = mob.hp < mob.maxHp ? (isExecReady ? mob.y - 50 : mob.y - 39) : mob.y - 31;
          ctx.strokeText(affixText, mob.x, tagY);
          ctx.fillStyle = affixColor;
          ctx.fillText(affixText, mob.x, tagY);
          ctx.restore();
        }
      } else if (ent.kind === 1 && ent.comp) {
        const comp = ent.comp;
        const anim: 'idle' | 'walk' | 'atk' =
          now < comp.atkUntil ? 'atk' : comp.isMoving ? 'walk' : 'idle';
        // AAA-042: Diegetic Companion Elemental Ground Crest & Follow-Up Assist Ready Flare
        if (!comp.independent && this.perfTier !== 'low') {
          const compElemColor = comp.id === 'celia' ? '#34d399' : comp.id === 'ignis' ? '#fb923c' : '#38bdf8';
          const readyFlare = comp.cdTimer <= 0.18;
          ctx.save();
          ctx.translate(comp.x, comp.y + 15);
          ctx.scale(1, 0.45);
          ctx.strokeStyle = readyFlare ? '#fde047' : compElemColor;
          ctx.globalAlpha = readyFlare ? 0.85 : 0.48;
          ctx.lineWidth = readyFlare ? 2.4 : 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, readyFlare ? 21 : 17, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        this.drawArenaSprite(
          ctx,
          comp.spriteId,
          comp.x,
          comp.y,
          46,
          comp.facingLeft,
          false,
          anim,
          comp.color,
        );
        ctx.save();
        ctx.font = '800 10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = 'rgba(0,0,0,0.9)';
        const cName = this.lang === 'ko' ? comp.nameKo : comp.nameEn;
        ctx.strokeText(cName, comp.x, comp.y - 31);
        ctx.fillStyle = comp.color;
        ctx.fillText(cName, comp.x, comp.y - 31);
        ctx.restore();
      } else {
        // Dash afterimage silhouettes (behind player)
        if (this.dashAfterimages.length > 0 && !this.isReducedMotion()) {
          for (let ai = 0; ai < this.dashAfterimages.length; ai++) {
            const ghost = this.dashAfterimages[ai];
            const ratio = Math.max(0, ghost.life / ghost.maxLife);
            ctx.save();
            ctx.globalAlpha = ratio * 0.42;
            this.drawArenaSprite(
              ctx,
              playerSprite,
              ghost.x,
              ghost.y,
              56,
              ghost.facingLeft,
              false,
              'walk',
              undefined,
              0,
            );
            ctx.restore();
          }
        }
        ctx.save();
        ctx.translate(this.playerX, this.playerY + 18);
        ctx.scale(1, 0.46);
        // AAA-042 & AAA-046: Zero-GC cached player foot aura glow + Spellblade Weave elemental aura
        const pFootR = this.feverTimer > 0 ? 32 : this.spellbladeTimer > 0 ? 29 : 25;
        const pFootStamp = this.getGlowStamp(
          this.perfectDodgeBuffTimer > 0
            ? '#38bdf8'
            : this.spellbladeTimer > 0
              ? this.spellbladeColor
              : '#facc15',
          this.perfectDodgeBuffTimer > 0
            ? 0.42
            : this.feverTimer > 0
              ? 0.48
              : this.spellbladeTimer > 0
                ? 0.36
                : 0.24,
        );
        if (pFootStamp) {
          ctx.drawImage(pFootStamp, -pFootR, -pFootR, pFootR * 2, pFootR * 2);
        }
        if (this.feverTimer > 0 && this.perfTier !== 'low') {
          const feverRatio = Math.max(0, Math.min(1, this.feverTimer / Math.max(1, this.feverMaxDuration)));
          const imminentNova = this.feverTimer <= 1.25;
          const reducedMotion = this.isReducedMotion();
          const feverPulse = reducedMotion
            ? 1
            : imminentNova
              ? 0.94 + Math.sin(this.elapsedSec * 22) * 0.09
              : 0.96 + Math.sin(this.elapsedSec * 9) * 0.04;
          ctx.strokeStyle = imminentNova ? 'rgba(251, 113, 133, 0.92)' : 'rgba(253, 224, 71, 0.82)';
          ctx.lineWidth = imminentNova ? 3.4 : 2.8;
          ctx.beginPath();
          ctx.arc(0, 0, 30 * feverPulse, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * feverRatio);
          ctx.stroke();
          // AAA-046: Fever Supernova imminent anticipation ring (final 1.25s)
          if (imminentNova && !reducedMotion) {
            const chargeT = 1 - Math.max(0, Math.min(1, this.feverTimer / 1.25));
            ctx.strokeStyle = `rgba(253, 224, 71, ${(0.75 * (1 - chargeT * 0.5)).toFixed(2)})`;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(0, 0, 31 + chargeT * 14, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        // AAA-046: Diegetic Spellblade Weave Rotating Elemental Crest (active skill -> next strike +28% DMG)
        if (this.spellbladeTimer > 0 && this.perfTier !== 'low') {
          const spin = this.isReducedMotion() ? 0 : this.elapsedSec * 3.2;
          ctx.strokeStyle = this.spellbladeColor;
          ctx.globalAlpha = Math.min(0.9, 0.45 + (this.spellbladeTimer / 2.4) * 0.45);
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(0, 0, 33, spin, spin + Math.PI * 0.65);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, 33, spin + Math.PI, spin + Math.PI * 1.65);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        if (this.perfectDodgeBuffTimer > 0) {
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(0, 0, 27, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        // AAA-042: Diegetic 3-Hit Combo Pip Arc beneath hero (pip 3 primes crimson-gold Execution Finisher)
        if (this.primaryComboStep > 0) {
          const finisherPrimed = this.primaryComboStep === 2;
          const pipY = this.playerY + 29;
          ctx.save();
          for (let pi = 0; pi < 3; pi++) {
            const px = this.playerX + (pi - 1) * 9.5;
            const filled = pi < this.primaryComboStep;
            const isGold = finisherPrimed || this.primaryComboStep === 3;
            const pr = pi === 2 ? 3.5 : 2.8;
            ctx.beginPath();
            ctx.moveTo(px, pipY - pr);
            ctx.lineTo(px + pr, pipY);
            ctx.lineTo(px, pipY + pr);
            ctx.lineTo(px - pr, pipY);
            ctx.closePath();
            ctx.fillStyle = filled
              ? (isGold ? '#fde047' : '#faf7f0')
              : (finisherPrimed && pi === 2 ? 'rgba(253, 224, 71, 0.35)' : 'rgba(36, 28, 23, 0.55)');
            ctx.fill();
            ctx.strokeStyle = isGold ? '#9c7432' : '#241c17';
            ctx.lineWidth = 1.1;
            ctx.stroke();
          }
          ctx.restore();
        }
        if (typeof (this as any).__drawDiaPlayerUnderfootAura === 'function') {
          (this as any).__drawDiaPlayerUnderfootAura(ctx, this.playerX, this.playerY + 18, 46, now);
          (this as any).__diaPlayerAuraDrawnThisFrame = true;
        }
        this.drawArenaSprite(
          ctx,
          playerSprite,
          this.playerX,
          this.playerY,
          56,
          this.playerFacingLeft,
          false,
          playerAnim,
          undefined,
          playerAtkElapsed,
        );
        if ((this.saveSnapshot.selectedHero || 'kadan') === 'kadan') {
          const skin = this.cachedKadanSkin;
          if (skin !== 'default') {
            ctx.save();
            ctx.translate(this.playerX, this.playerY + 18);
            if (this.playerFacingLeft) ctx.scale(-1, 1);
            drawKadanSkinOverlay(ctx, skin, 56, now);
            ctx.restore();
          }
        }
      }
    }

    // 6. Chamfered & Beveled Starlight Wing-Blades with Faceted Energy Trails
    const orbitLv = this.activeSkills['skill_star_slash'] || 0;
    if (orbitLv > 0) {
      const bladeCount = Math.min(5, 1 + Math.floor((orbitLv + 1) / 2));
      const orbitR = 68 + Math.min(22, (orbitLv - 1) * 3);
      ctx.save();
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'bevel';

      const segCount = this.perfTier === 'low' ? 3 : 6;
      for (let b = 0; b < bladeCount; b++) {
        const ang = this.orbitAngle + (b * Math.PI * 2) / bladeCount;
        if (useAdditive) ctx.globalCompositeOperation = 'lighter';
        for (let seg = segCount; seg >= 1; seg--) {
          const aStart = ang - seg * 0.11;
          const aEnd = aStart + 0.12;
          ctx.strokeStyle = seg <= 2 ? 'rgba(253, 224, 71, 0.50)' : 'rgba(56, 189, 248, 0.32)';
          ctx.globalAlpha = (1 - seg / (segCount + 1)) * 0.65;
          ctx.lineWidth = Math.max(2.5, (segCount + 1 - seg) * 1.35);
          ctx.beginPath();
          ctx.arc(this.playerX, this.playerY, orbitR, aStart, aEnd);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        const bx = this.playerX + Math.cos(ang) * orbitR;
        const by = this.playerY + Math.sin(ang) * orbitR;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(ang + Math.PI / 2);
        // Outer aura blade silhouette
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = '#38bdf8';
        this.tracePoly(ctx, BLADE_OUTER_PTS, 1.24);
        ctx.fill();
        // Main chamfered wing-blade + crisp bevel highlight
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#38bdf8';
        this.tracePoly(ctx, BLADE_OUTER_PTS, 1);
        ctx.fill();
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        // Inner starlight crystal core
        ctx.fillStyle = '#fef9c3';
        this.tracePoly(ctx, BLADE_CORE_PTS, 1);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // 7. Crisp Geometric Slash Arcs, Prism Beams, Angular Lightning & Octagonal Rune Rings (Zero-Gradient + Culled)
    for (let i = 0; i < this.effects.length; i++) {
      const ef = this.effects[i];
      if (ef.x + ef.radius < viewMinX || ef.x - ef.radius > viewMaxX || ef.y + ef.radius < viewMinY || ef.y - ef.radius > viewMaxY) {
        continue;
      }
      const alpha = Math.max(0, ef.life / ef.maxLife);
      ctx.save();
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'bevel';
      if (useAdditive) ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;
      if (ef.kind === 'slash' && ef.angle !== undefined) {
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 9 * alpha + 3;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.radius, ef.angle - 0.85, ef.angle + 0.85);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3 * alpha + 1;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.radius * 0.88, ef.angle - 0.72, ef.angle + 0.78);
        ctx.stroke();

        const leadAng = ef.angle + 0.78;
        const sx = ef.x + Math.cos(leadAng) * ef.radius;
        const sy = ef.y + Math.sin(leadAng) * ef.radius;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(leadAng + Math.PI / 2);
        ctx.fillStyle = '#ffffff';
        this.tracePoly(ctx, SLASH_SPARK_PTS, 0.7 + alpha * 0.5);
        ctx.fill();
        ctx.restore();
      } else if (ef.kind === 'beam' && ef.angle !== undefined) {
        const len = Math.max(24, ef.radius - 6);
        const hw = Math.max(4, 13 * alpha);
        const hwCore = Math.max(1.8, hw * 0.42);
        ctx.translate(ef.x, ef.y);
        ctx.rotate(ef.angle);

        ctx.globalAlpha = alpha * 0.52;
        ctx.fillStyle = ef.color;
        ctx.beginPath();
        ctx.moveTo(8, -hw * 0.55);
        ctx.lineTo(14, -hw);
        ctx.lineTo(len - 6, -hw);
        ctx.lineTo(len, -hw * 0.45);
        ctx.lineTo(len, hw * 0.45);
        ctx.lineTo(len - 6, hw);
        ctx.lineTo(14, hw);
        ctx.lineTo(8, hw * 0.55);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = alpha * 0.92;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(10, -hwCore * 0.5);
        ctx.lineTo(14, -hwCore);
        ctx.lineTo(len * 0.92 - 4, -hwCore);
        ctx.lineTo(len * 0.92, 0);
        ctx.lineTo(len * 0.92 - 4, hwCore);
        ctx.lineTo(14, hwCore);
        ctx.lineTo(10, hwCore * 0.5);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 2;
        for (let c = 0; c < 3; c++) {
          const cx = 18 + (len - 24) * ((c + 1) / 3.4);
          ctx.beginPath();
          ctx.moveTo(cx - 6, -hw * 0.85);
          ctx.lineTo(cx + 2, 0);
          ctx.lineTo(cx - 6, hw * 0.85);
          ctx.stroke();
        }
      } else if (ef.kind === 'lightning' && ef.points && ef.points.length > 1) {
        const traceBolt = () => {
          ctx.beginPath();
          ctx.moveTo(ef.points![0].x, ef.points![0].y);
          for (let k = 1; k < ef.points!.length; k++) {
            const jit = Math.sin(k * 7.3 + this.elapsedSec * 42) * 13;
            const perp = Math.cos(k * 5.1 + this.elapsedSec * 37) * 13;
            const midX = (ef.points![k - 1].x + ef.points![k].x) * 0.5 + jit;
            const midY = (ef.points![k - 1].y + ef.points![k].y) * 0.5 + perp;
            ctx.lineTo(midX, midY);
            ctx.lineTo(ef.points![k].x, ef.points![k].y);
          }
        };
        ctx.globalAlpha = alpha * 0.48;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 7;
        traceBolt();
        ctx.stroke();

        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#f0f9ff';
        ctx.lineWidth = 2.6;
        traceBolt();
        ctx.stroke();
      } else {
        const rCur = ef.radius * (1.1 - alpha * 0.25);
        const rStamp = this.getGlowStamp(ef.color, 0.24);
        if (rStamp) ctx.drawImage(rStamp, ef.x - rCur, ef.y - rCur, rCur * 2, rCur * 2);

        const spin = this.elapsedSec * 2.2;
        ctx.save();
        ctx.translate(ef.x, ef.y);
        ctx.rotate(spin);
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 3.2;
        for (let s = 0; s < 8; s++) {
          const a0 = (s * Math.PI * 2) / 8;
          const a1 = a0 + Math.PI / 6.5;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a0) * rCur, Math.sin(a0) * rCur);
          ctx.lineTo(Math.cos(a1) * rCur, Math.sin(a1) * rCur);
          ctx.stroke();
        }
        ctx.rotate(-spin * 1.6);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        this.traceRegularPoly(ctx, 8, rCur * 0.72, 0);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // 8. Faceted Beveled Projectiles: Wing-Chevrons, Blazing Hex-Comets & Rotating Ruby Crystals (Zero-Gradient + Culled)
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (p.x < viewMinX || p.x > viewMaxX || p.y < viewMinY || p.y > viewMaxY) continue;
      const ang = Math.atan2(p.vy, p.vx);
      const shape = p.shape || (p.fromEnemy ? 'boss_shard' : 'lance');
      const scale = Math.max(0.85, p.radius / 8);

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'bevel';
      if (useAdditive) ctx.globalCompositeOperation = 'lighter';

      if (shape === 'arrow') {
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3.2 * scale;
        ctx.beginPath();
        ctx.moveTo(-18 * scale, 0);
        ctx.lineTo(-6 * scale, 0);
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.fillStyle = p.color;
        this.tracePoly(ctx, ARROW_PTS, scale);
        ctx.fill();

        ctx.strokeStyle = '#ecfdf5';
        ctx.lineWidth = 2.4 * scale;
        ctx.beginPath();
        ctx.moveTo(-5 * scale, 0);
        ctx.lineTo(9 * scale, 0);
        ctx.stroke();
      } else if (shape === 'flame') {
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 2.6 * scale;
        ctx.beginPath();
        ctx.moveTo(-19 * scale, -3.8 * scale);
        ctx.lineTo(-7 * scale, -2.2 * scale);
        ctx.moveTo(-19 * scale, 3.8 * scale);
        ctx.lineTo(-7 * scale, 2.2 * scale);
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ea580c';
        this.tracePoly(ctx, FLAME_OUTER_PTS, scale);
        ctx.fill();

        ctx.fillStyle = '#fef08a';
        this.tracePoly(ctx, FLAME_CORE_PTS, scale);
        ctx.fill();
      } else if (shape === 'boss_shard') {
        const shardOuter = p.color && p.color !== '#f43f5e' ? p.color : '#be123c';
        const shardInner = p.color || '#f43f5e';
        ctx.rotate(this.elapsedSec * 5);
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = shardOuter;
        this.traceRegularPoly(ctx, 6, 10 * scale, 0);
        ctx.fill();

        ctx.globalAlpha = 1;
        ctx.fillStyle = shardInner;
        this.traceRegularPoly(ctx, 6, 7.6 * scale, 0);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        this.traceRegularPoly(ctx, 6, 3.6 * scale, Math.PI / 6);
        ctx.fill();
      } else {
        ctx.globalAlpha = 0.52;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3.5 * scale;
        ctx.beginPath();
        ctx.moveTo(-15 * scale, 0);
        ctx.lineTo(-5 * scale, 0);
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.fillStyle = p.color;
        this.tracePoly(ctx, LANCE_PTS, scale);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        this.tracePoly(ctx, LANCE_CORE_PTS, scale);
        ctx.fill();
      }
      ctx.restore();
    }

    // Batched Hit Particles (single save/restore outside loop + tapered sparks)
    if (this.particles.length > 0) {
      ctx.save();
      for (let i = 0; i < this.particles.length; i++) {
        const pt = this.particles[i];
        if (pt.x < viewMinX || pt.x > viewMaxX || pt.y < viewMinY || pt.y > viewMaxY) continue;
        const lifeRatio = Math.max(0, pt.life / pt.maxLife);
        ctx.globalAlpha = lifeRatio;
        ctx.fillStyle = pt.color;
        const sz = pt.size * (0.65 + 0.85 * lifeRatio);
        ctx.fillRect(pt.x - sz * 0.5, pt.y - sz * 0.5, sz, sz);
      }
      ctx.restore();
    }

    // 9. Floating Damage / Loot Text (Pre-rendered outlined text stamps + mobile HUD margin clamping + callout lane de-collision)
    if (this.floatingNums.length > 0) {
      ctx.save();
      const isCompactArena = viewW * zoomScale < 640;
      const calloutSidePad = isCompactArena ? 74 / zoomScale : 24 / zoomScale;
      const maxCalloutW = Math.max(96, viewW - calloutSidePad * 2);
      const placedCallouts: Array<{ l: number; r: number; t: number; b: number }> = [];
      const reducedMotion = this.isReducedMotion();
      for (let i = 0; i < this.floatingNums.length; i++) {
        const f = this.floatingNums[i];
        if (f.x < viewMinX || f.x > viewMaxX || f.y < viewMinY || f.y > viewMaxY) continue;
        let fx = Math.round(f.x);
        let fy = Math.round(f.y);
        const maxL = f.maxLife || 0.85;
        const prog = Math.max(0, Math.min(1, 1 - f.life / maxL));
        let popScale = 1;
        if (!reducedMotion) {
          if (prog < 0.14) {
            const t = prog / 0.14;
            popScale = f.isCrit ? 0.72 + t * 0.56 : 0.84 + t * 0.25;
          } else if (prog < 0.34) {
            const t = (prog - 0.14) / 0.2;
            popScale = f.isCrit ? 1.28 - t * 0.28 : 1.09 - t * 0.09;
          }
        }
        ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.65));
        const stamp = this.getFloatingTextSprite(ctx, f.text, f.color, Boolean(f.isCrit));
        if (stamp) {
          let drawW = Math.round(stamp.w * popScale);
          let drawH = Math.round(stamp.h * popScale);
          if (drawW > maxCalloutW) {
            const fit = maxCalloutW / drawW;
            drawW = Math.round(drawW * fit);
            drawH = Math.round(drawH * fit);
          }
          const drawHw = Math.round(drawW * 0.5);
          const drawHh = Math.round(drawH * 0.5);
          if (drawW > 90) {
            const minCenterX = camX + calloutSidePad + drawHw;
            const maxCenterX = camX + viewW - calloutSidePad - drawHw;
            if (minCenterX <= maxCenterX) {
              fx = Math.round(Math.max(minCenterX, Math.min(maxCenterX, fx)));
            } else {
              fx = Math.round(camX + viewW * 0.5);
            }
          }
          if (/[A-Za-z가-힣\[]/.test(f.text)) {
            const boxL = fx - drawHw;
            const boxR = fx + drawHw;
            for (let attempt = 0; attempt < 4; attempt++) {
              const boxT = fy - drawHh;
              const boxB = fy + drawHh;
              const overlaps = placedCallouts.some(
                (b) => boxL < b.r + 4 && boxR > b.l - 4 && boxT < b.b + 2 && boxB > b.t - 2,
              );
              if (!overlaps) break;
              fy -= Math.round(drawH + 3);
            }
            placedCallouts.push({ l: boxL, r: boxR, t: fy - drawHh, b: fy + drawHh });
          }
          ctx.drawImage(stamp.canvas, fx - drawHw, fy - drawHh, drawW, drawH);
        } else {
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineJoin = 'round';
          ctx.font = f.isCrit ? '900 18px ui-monospace, monospace' : '800 14px ui-monospace, monospace';
          ctx.lineWidth = f.isCrit ? 4.2 : 3.2;
          ctx.strokeStyle = 'rgba(6, 10, 18, 0.94)';
          ctx.strokeText(f.text, fx, fy);
          ctx.fillStyle = f.color;
          ctx.fillText(f.text, fx, fy);
        }
      }
      ctx.restore();
    }

    if (this.config.mode === 'siege') {
      this.renderSiegeBattlefieldFx(ctx, now);
    }

    ctx.restore();

    // AAA-010: Cached Zero-GC depth vignette, 8-biome volumetric rim lighting, boss phase grading & atmospheric motes
    const cachedDepthVig = this.ensureDepthVigCache(w, h);
    if (cachedDepthVig) {
      ctx.drawImage(cachedDepthVig, 0, 0, w, h);
    }

    const atmoBiome = this.getArenaAtmosphereBiome();
    const reducedMotion = this.isReducedMotion();
    if (this.perfTier !== 'low') {
      // Biome volumetric rim / sunbeam light pass
      ctx.save();
      if (atmoBiome === 'colosseum' || atmoBiome === 'forest') {
        const beamGrad = ctx.createLinearGradient(0, 0, w * 0.68, h * 0.72);
        beamGrad.addColorStop(
          0,
          atmoBiome === 'colosseum' ? 'rgba(253, 224, 71, 0.095)' : 'rgba(254, 243, 199, 0.085)',
        );
        beamGrad.addColorStop(0.55, 'rgba(254, 243, 199, 0.02)');
        beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(0, 0, w, h);
      } else if (atmoBiome === 'siege' || atmoBiome === 'hellfire') {
        const fireGrad = ctx.createLinearGradient(0, h, 0, h * 0.42);
        fireGrad.addColorStop(
          0,
          atmoBiome === 'siege' ? 'rgba(234, 88, 12, 0.115)' : 'rgba(220, 38, 38, 0.11)',
        );
        fireGrad.addColorStop(0.55, 'rgba(245, 158, 11, 0.03)');
        fireGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = fireGrad;
        ctx.fillRect(0, 0, w, h);
      } else if (atmoBiome === 'frost') {
        const frostGrad = ctx.createLinearGradient(0, 0, 0, h * 0.6);
        frostGrad.addColorStop(0, 'rgba(125, 211, 252, 0.095)');
        frostGrad.addColorStop(0.6, 'rgba(186, 230, 253, 0.025)');
        frostGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = frostGrad;
        ctx.fillRect(0, 0, w, h);
      } else if (atmoBiome === 'crypt') {
        const cryptGrad = ctx.createLinearGradient(0, h, w * 0.35, h * 0.25);
        cryptGrad.addColorStop(0, 'rgba(139, 92, 246, 0.095)');
        cryptGrad.addColorStop(0.55, 'rgba(76, 29, 149, 0.03)');
        cryptGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = cryptGrad;
        ctx.fillRect(0, 0, w, h);
      } else if (atmoBiome === 'desert') {
        const desertGrad = ctx.createLinearGradient(w, 0, w * 0.25, h * 0.78);
        desertGrad.addColorStop(0, 'rgba(245, 158, 11, 0.09)');
        desertGrad.addColorStop(0.6, 'rgba(251, 191, 36, 0.025)');
        desertGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = desertGrad;
        ctx.fillRect(0, 0, w, h);
      } else if (atmoBiome === 'whimsydale') {
        const prismGrad = ctx.createLinearGradient(0, 0, w, h * 0.65);
        prismGrad.addColorStop(0, 'rgba(244, 114, 182, 0.085)');
        prismGrad.addColorStop(0.5, 'rgba(125, 211, 252, 0.045)');
        prismGrad.addColorStop(1, 'rgba(253, 224, 71, 0.06)');
        ctx.fillStyle = prismGrad;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
    }

    // Dynamic Boss Presence & Phase 2/3 Escalation Color Grading
    if (this.bossAtmoIntensity > 0.02 && this.status === 'running') {
      const bossPulse = reducedMotion ? 1 : 0.86 + 0.14 * Math.sin(now * (this.activeBossPhase === 3 ? 0.0065 : 0.0038));
      const bossRimAlpha = Math.min(0.24, this.bossAtmoIntensity * 0.2 * bossPulse);
      const bossVig = ctx.createRadialGradient(
        w * 0.5,
        h * 0.5,
        Math.min(w, h) * 0.34,
        w * 0.5,
        h * 0.5,
        Math.hypot(w, h) * 0.58,
      );
      bossVig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      if (this.activeBossPhase === 3) {
        bossVig.addColorStop(0.75, `rgba(180, 83, 9, ${(bossRimAlpha * 0.42).toFixed(3)})`);
        bossVig.addColorStop(1, `rgba(185, 28, 28, ${bossRimAlpha.toFixed(3)})`);
      } else {
        bossVig.addColorStop(1, `rgba(146, 64, 14, ${bossRimAlpha.toFixed(3)})`);
      }
      ctx.fillStyle = bossVig;
      ctx.fillRect(0, 0, w, h);
    }

    if (!reducedMotion) {
      if (this.perfTier !== 'low' && this.status === 'running') {
        const emberCount = this.perfTier === 'high' ? 20 : 11;
        const speedBoost = 1 + this.bossAtmoIntensity * 0.55;
        const wrapA = (v: number, m: number) => ((v % m) + m) % m;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < emberCount; i++) {
          const pulse = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(now * (0.0022 + (i % 4) * 0.0005) + i * 1.9));
          let ex: number;
          let ey: number;
          if (atmoBiome === 'frost') {
            ex = wrapA(i * 173.1 + Math.sin(now * 0.0014 + i * 1.7) * 28 - now * 0.014, w + 32) - 16;
            ey = wrapA(i * 119.3 + now * (0.022 + (i % 3) * 0.008), h + 32) - 16;
          } else if (atmoBiome === 'desert') {
            ex = wrapA(i * 191.7 - now * (0.036 + (i % 3) * 0.012) * speedBoost, w + 32) - 16;
            ey = wrapA(i * 131.5 + Math.sin(now * 0.0018 + i * 2.3) * 14, h + 32) - 16;
          } else if (atmoBiome === 'crypt') {
            ex = wrapA(i * 167.9 + Math.sin(now * 0.0011 + i * 2.5) * 30, w + 32) - 16;
            ey = wrapA(i * 137.1 - now * (0.012 + (i % 3) * 0.005) * speedBoost, h + 32) - 16;
          } else {
            ex = wrapA(i * 181.3 + Math.sin(now * 0.0009 + i * 2.1) * 22 + now * 0.012 * speedBoost, w + 32) - 16;
            ey = wrapA(i * 127.9 - now * (0.018 + (i % 3) * 0.007) * speedBoost, h + 32) - 16;
          }
          const er = atmoBiome === 'frost' ? 1.35 + (i % 3) * 0.45 : 1.15 + (i % 3) * 0.42;
          if (atmoBiome === 'siege' || atmoBiome === 'hellfire') {
            ctx.fillStyle =
              i % 3 === 0
                ? `rgba(251, 146, 60, ${(pulse * 0.44).toFixed(3)})`
                : `rgba(253, 224, 71, ${(pulse * 0.34).toFixed(3)})`;
          } else if (atmoBiome === 'frost') {
            ctx.fillStyle = `rgba(224, 242, 254, ${(pulse * 0.42).toFixed(3)})`;
          } else if (atmoBiome === 'crypt') {
            ctx.fillStyle =
              i % 2 === 0
                ? `rgba(196, 181, 253, ${(pulse * 0.36).toFixed(3)})`
                : `rgba(110, 231, 183, ${(pulse * 0.3).toFixed(3)})`;
          } else if (atmoBiome === 'desert') {
            ctx.fillStyle = `rgba(253, 230, 138, ${(pulse * 0.34).toFixed(3)})`;
          } else if (atmoBiome === 'whimsydale') {
            ctx.fillStyle =
              i % 3 === 0
                ? `rgba(249, 168, 212, ${(pulse * 0.42).toFixed(3)})`
                : i % 3 === 1
                  ? `rgba(125, 211, 252, ${(pulse * 0.4).toFixed(3)})`
                  : `rgba(254, 240, 138, ${(pulse * 0.4).toFixed(3)})`;
          } else {
            ctx.fillStyle =
              atmoBiome === 'colosseum'
                ? `rgba(253, 224, 71, ${(pulse * 0.36).toFixed(3)})`
                : `rgba(254, 243, 199, ${(pulse * 0.34).toFixed(3)})`;
          }
          ctx.beginPath();
          ctx.arc(ex, ey, er, 0, Math.PI * 2);
          ctx.fill();
        }
        // Phase 2/3 boss escalation wind-ash streaks on high tier
        if (this.perfTier === 'high' && this.activeBossPhase >= 2 && this.bossAtmoIntensity > 0.35) {
          ctx.strokeStyle =
            this.activeBossPhase === 3
              ? `rgba(251, 146, 60, ${(0.18 * this.bossAtmoIntensity).toFixed(3)})`
              : `rgba(253, 224, 71, ${(0.14 * this.bossAtmoIntensity).toFixed(3)})`;
          ctx.lineWidth = 1.1;
          for (let s = 0; s < 4; s++) {
            const sx = wrapA(s * 277.3 - now * (0.19 + s * 0.03), w + 120) - 60;
            const sy = wrapA(s * 163.7 + now * 0.045, h + 40) - 20;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + 38, sy - 9);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
      if (this.status === 'running' && this.hp > 0 && this.maxHp > 0) {
        const hpRatio = this.hp / this.maxHp;
        if (hpRatio <= 0.28) {
          const severity = (0.28 - hpRatio) / 0.28;
          const heartbeat = 0.55 + 0.45 * Math.sin(now * 0.0095);
          const lowHpAlpha = (0.09 + severity * 0.17) * heartbeat;
          const lowVig = ctx.createRadialGradient(
            w * 0.5,
            h * 0.5,
            Math.min(w, h) * 0.28,
            w * 0.5,
            h * 0.5,
            Math.hypot(w, h) * 0.56,
          );
          lowVig.addColorStop(0, 'rgba(153, 27, 27, 0)');
          lowVig.addColorStop(1, `rgba(185, 28, 28, ${lowHpAlpha.toFixed(3)})`);
          ctx.fillStyle = lowVig;
          ctx.fillRect(0, 0, w, h);
        }
      }
      if (this.__diaDamageFlash > 0.01) {
        const dmgAlpha = Math.min(0.42, this.__diaDamageFlash * 0.42);
        const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.24, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.56);
        vig.addColorStop(0, 'rgba(220, 38, 38, 0)');
        vig.addColorStop(1, `rgba(220, 38, 38, ${dmgAlpha.toFixed(3)})`);
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, w, h);
      }
      if (this.__diaCritFlash > 0.01) {
        const critAlpha = Math.min(0.18, this.__diaCritFlash * 0.18);
        const glint = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.34, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.56);
        glint.addColorStop(0, 'rgba(253, 224, 71, 0)');
        glint.addColorStop(1, `rgba(253, 224, 71, ${critAlpha.toFixed(3)})`);
        ctx.fillStyle = glint;
        ctx.fillRect(0, 0, w, h);
      }
    }

    ctx.restore();
  }

  private getArenaAtmosphereBiome():
    | 'colosseum'
    | 'whimsydale'
    | 'siege'
    | 'hellfire'
    | 'frost'
    | 'crypt'
    | 'desert'
    | 'forest' {
    const mode = this.config.mode;
    if (mode === 'colosseum') return 'colosseum';
    if (mode === 'whimsydale') return 'whimsydale';
    if (mode === 'siege') return 'siege';
    if (mode === 'infinite_tower') return 'hellfire';
    const fk = (this.config.theme.floorTextureKey || '').toLowerCase();
    if (fk.includes('snow') || fk.includes('ice') || fk.includes('frost')) return 'frost';
    if (fk.includes('lava') || fk.includes('hell') || fk.includes('volcan')) return 'hellfire';
    if (fk.includes('desert') || fk.includes('sand')) return 'desert';
    if (fk.includes('crypt') || fk.includes('dungeon') || fk.includes('cave')) return 'crypt';
    const ep = this.config.episode || 1;
    if (ep >= 41) return 'frost';
    if (ep >= 31) return 'hellfire';
    if (ep >= 21) return 'crypt';
    if (ep >= 11) return 'desert';
    return 'forest';
  }

  private ensureDepthVigCache(w: number, h: number): HTMLCanvasElement | null {
    if (typeof document === 'undefined' || w <= 0 || h <= 0) return null;
    const cw = Math.max(1, Math.round(w));
    const ch = Math.max(1, Math.round(h));
    if (this.depthVigCacheCanvas && this.depthVigCacheW === cw && this.depthVigCacheH === ch) {
      return this.depthVigCacheCanvas;
    }
    const canvas = this.depthVigCacheCanvas || document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const vctx = canvas.getContext('2d');
    if (!vctx) return null;
    vctx.clearRect(0, 0, cw, ch);
    const vig = vctx.createRadialGradient(
      cw * 0.5,
      ch * 0.48,
      Math.min(cw, ch) * 0.32,
      cw * 0.5,
      ch * 0.5,
      Math.hypot(cw, ch) * 0.58,
    );
    vig.addColorStop(0, 'rgba(10, 8, 14, 0)');
    vig.addColorStop(0.72, 'rgba(10, 8, 14, 0.06)');
    vig.addColorStop(1, 'rgba(10, 8, 14, 0.22)');
    vctx.fillStyle = vig;
    vctx.fillRect(0, 0, cw, ch);
    this.depthVigCacheCanvas = canvas;
    this.depthVigCacheW = cw;
    this.depthVigCacheH = ch;
    return canvas;
  }

  private getFloatingTextSprite(
    measureCtx: CanvasRenderingContext2D,
    text: string,
    color: string,
    isCrit: boolean,
  ): { canvas: HTMLCanvasElement; w: number; h: number; hw: number; hh: number } | null {
    if (typeof document === 'undefined') return null;
    const scale = Math.min(2, Math.max(1, this.dpr || 1));
    const key = `${scale}|${isCrit ? 1 : 0}|${color}|${text}`;
    const existing = this.floatingTextCache.get(key);
    if (existing) {
      // Refresh LRU insertion order
      this.floatingTextCache.delete(key);
      this.floatingTextCache.set(key, existing);
      return existing;
    }

    const font = isCrit ? '900 18px ui-monospace, monospace' : '800 14px ui-monospace, monospace';
    const lineWidth = isCrit ? 4.2 : 3.2;
    measureCtx.font = font;
    const textW = measureCtx.measureText(text).width;
    const fontH = isCrit ? 22 : 18;
    const pad = Math.ceil(lineWidth) + 2;
    const w = Math.max(8, Math.ceil(textW + pad * 2));
    const h = Math.max(8, Math.ceil(fontH + pad * 2));

    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(w * scale);
    canvas.height = Math.ceil(h * scale);
    const sctx = canvas.getContext('2d');
    if (!sctx) return null;

    sctx.scale(scale, scale);
    sctx.font = font;
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.lineJoin = 'round';
    sctx.lineWidth = lineWidth;
    sctx.strokeStyle = 'rgba(6, 10, 18, 0.94)';
    sctx.strokeText(text, w * 0.5, h * 0.5);
    sctx.fillStyle = color;
    sctx.fillText(text, w * 0.5, h * 0.5);

    if (this.floatingTextCache.size >= 160) {
      const oldestKey = this.floatingTextCache.keys().next().value;
      if (oldestKey !== undefined) {
        this.floatingTextCache.delete(oldestKey);
      }
    }
    const entry = { canvas, w, h, hw: Math.round(w * 0.5), hh: Math.round(h * 0.5) };
    this.floatingTextCache.set(key, entry);
    return entry;
  }

  private updateSiegeBattlefieldFx(
    dt: number,
    now: number,
    stats: ReturnType<typeof computeHeroTotalStats>,
  ): void {
    // 1. Incoming Siege Arrow Volleys from all 4 castle walls
    this.siegeArrowTimer -= dt;
    if (this.siegeArrowTimer <= 0 && this.siegeArrows.length < 48) {
      this.siegeArrowTimer = 0.34 + Math.random() * 0.22;
      const volleyCount = this.perfTier === 'low' ? 3 : 5;
      for (let i = 0; i < volleyCount; i++) {
        const side = Math.floor(Math.random() * 4);
        let sx = this.playerX;
        let sy = this.playerY;
        const spread = (Math.random() - 0.5) * 560;
        if (side === 0) {
          sx = this.playerX + spread;
          sy = this.playerY - 360;
        } else if (side === 1) {
          sx = this.playerX + spread;
          sy = this.playerY + 360;
        } else if (side === 2) {
          sx = this.playerX - 480;
          sy = this.playerY + spread * 0.7;
        } else {
          sx = this.playerX + 480;
          sy = this.playerY + spread * 0.7;
        }
        const tx = this.playerX + (Math.random() - 0.5) * 440;
        const ty = this.playerY + (Math.random() - 0.5) * 320;
        const ang = Math.atan2(ty - sy, tx - sx);
        const speed = 520 + Math.random() * 180;
        const flightTime = Math.max(0.35, Math.min(0.85, Math.hypot(tx - sx, ty - sy) / speed));
        this.siegeArrows.push({
          x: sx,
          y: sy,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          angle: ang,
          life: flightTime + 0.9,
          maxLife: flightTime,
          stuck: false,
          flaming: Math.random() < 0.48,
        });
      }
    }

    for (let i = this.siegeArrows.length - 1; i >= 0; i--) {
      const a = this.siegeArrows[i];
      a.life -= dt;
      if (!a.stuck) {
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        a.maxLife -= dt;
        if (a.maxLife <= 0) {
          a.stuck = true;
          if (a.flaming) {
            this.spawnParticles(a.x, a.y, '#fb923c', 3);
          }
        }
      }
      if (a.life <= 0) {
        this.siegeArrows.splice(i, 1);
      }
    }

    // 2. Incoming Siege Cannonball Bombardments with ground warning rings & fiery explosions
    this.siegeCannonTimer -= dt;
    if (this.siegeCannonTimer <= 0 && this.siegeCannonballs.length < 5) {
      this.siegeCannonTimer = 1.45 + Math.random() * 0.95;
      // Bias 45% of incoming cannonballs near player position as a real hazard; rest hit courtyard clusters
      const targetPlayer = Math.random() < 0.45;
      const sampleMob =
        !targetPlayer && this.mobs.length > 0
          ? this.mobs[Math.floor(Math.random() * this.mobs.length)]
          : null;
      const tx = targetPlayer
        ? this.playerX + (Math.random() - 0.5) * 140
        : sampleMob
          ? sampleMob.x + (Math.random() - 0.5) * 60
          : this.playerX + (Math.random() - 0.5) * 380;
      const ty = targetPlayer
        ? this.playerY + (Math.random() - 0.5) * 140
        : sampleMob
          ? sampleMob.y + (Math.random() - 0.5) * 60
          : this.playerY + (Math.random() - 0.5) * 260;
      this.siegeCannonballs.push({
        startX: tx - 140 + (Math.random() - 0.5) * 120,
        startY: ty - 340,
        targetX: tx,
        targetY: ty,
        progress: 0,
        duration: 1.1,
        radius: 68,
      });
    }

    for (let i = this.siegeCannonballs.length - 1; i >= 0; i--) {
      const cb = this.siegeCannonballs[i];
      cb.progress += dt / cb.duration;
      if (cb.progress >= 1) {
        // Cannonball detonation: fiery blast ring, damage player if caught inside blast, minor collateral on non-boss mobs
        this.effects.push({
          x: cb.targetX,
          y: cb.targetY,
          radius: cb.radius * 1.35,
          color: '#fb923c',
          life: 0.42,
          maxLife: 0.42,
          kind: 'ring',
        });
        this.effects.push({
          x: cb.targetX,
          y: cb.targetY,
          radius: cb.radius * 0.85,
          color: '#fde047',
          life: 0.28,
          maxLife: 0.28,
          kind: 'nova',
        });
        this.audio?.playCombatFoley('skill_flame', 0.82);
        this.pushGroundDecal(cb.targetX, cb.targetY, cb.radius * 0.85, 'scorch', 6500);
        this.spawnParticles(cb.targetX, cb.targetY, '#f97316', 10);
        this.spawnParticles(cb.targetX, cb.targetY, '#fef08a', 6);
        this.triggerShake(4.2, 0.18);
        this.pulseMobileHaptic(14);
        const playerDist = Math.hypot(this.playerX - cb.targetX, this.playerY - cb.targetY);
        if (
          this.status === 'running' &&
          this.perfectDodgeWindow > 0 &&
          this.perfectDodgeCd <= 0 &&
          playerDist <= cb.radius * 1.1
        ) {
          this.triggerPerfectDodge(cb.targetX, cb.targetY, now);
        } else if (
          this.status === 'running' &&
          this.invincibleTimer <= 0 &&
          playerDist <= cb.radius * 0.85
        ) {
          const cannonDmg = Math.max(
            Math.round(this.maxHp * 0.16),
            Math.round(this.config.mobDmgBase * 2.15),
          );
          (this as any).__diaIncomingDmgKind = 'spell';
          (this as any).__diaIncomingAttackerMob = null;
          this.applyDamageToPlayer(cannonDmg, stats.armor);
        }
        // Collateral siege blast damage + radial knockback on nearby non-boss mobs (AAA-033)
        const blastMobs = this.queryMobsInRadius(cb.targetX, cb.targetY, cb.radius * 1.05, this.queryBuf);
        const collateralDmg = Math.max(12, Math.round(stats.attackPower * 0.55));
        for (let bm = 0; bm < blastMobs.length; bm++) {
          const foe = blastMobs[bm];
          if (foe.hp <= 0 || foe.isBoss) continue;
          const bdx = foe.x - cb.targetX;
          const bdy = foe.y - cb.targetY;
          const bd = Math.hypot(bdx, bdy);
          if (bd > 1) {
            foe.x += (bdx / bd) * 24;
            foe.y += (bdy / bd) * 24;
          }
          this.damageMob(foe, collateralDmg, stats, now, 10);
          if (this.status !== 'running') break;
        }
        this.siegeCannonballs.splice(i, 1);
      }
    }
  }

  private ensureSiegeCourtyardCache(): HTMLCanvasElement | null {
    if (this.siegeCourtyardCacheCanvas) return this.siegeCourtyardCacheCanvas;
    if (typeof document === 'undefined') return null;

    const tile = 56;
    const minX = -672;
    const minY = -504;
    const width = 1344;
    const height = 1008;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const cctx = canvas.getContext('2d');
    if (!cctx) return null;

    cctx.save();
    cctx.translate(-minX, -minY);

    cctx.fillStyle = '#736d63';
    cctx.fillRect(minX, minY, width, height);

    const palette = ['#7b756b', '#726c62', '#6a645b', '#817b70'];
    for (let y = minY; y < minY + height; y += tile) {
      const rowIdx = Math.floor(y / tile);
      for (let x = minX; x < minX + width; x += tile) {
        const colIdx = Math.floor(x / tile);
        const hash = ((colIdx * 73856093) ^ (rowIdx * 19349663)) >>> 0;
        cctx.fillStyle = palette[hash % palette.length];
        cctx.fillRect(x, y, tile, tile);
        cctx.fillStyle = 'rgba(255, 248, 232, 0.08)';
        cctx.fillRect(x + 1, y + 1, tile - 2, 2);
        cctx.strokeStyle = 'rgba(34, 30, 25, 0.34)';
        cctx.lineWidth = 1.2;
        cctx.strokeRect(x, y, tile, tile);
      }
    }

    // Royal Crimson & Gold Castle Courtyard Cross-Carpet
    cctx.fillStyle = 'rgba(127, 29, 29, 0.72)';
    cctx.fillRect(-52, -420, 104, 840);
    cctx.fillRect(-540, -44, 1080, 88);
    cctx.strokeStyle = '#f59e0b';
    cctx.lineWidth = 3;
    cctx.strokeRect(-48, -420, 96, 840);
    cctx.strokeRect(-540, -40, 1080, 80);

    // Central Royal Sunburst Crest Emblem
    cctx.beginPath();
    cctx.arc(0, 0, 74, 0, Math.PI * 2);
    cctx.fillStyle = 'rgba(120, 53, 15, 0.35)';
    cctx.fill();
    cctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
    cctx.lineWidth = 3;
    cctx.stroke();
    cctx.beginPath();
    cctx.arc(0, 0, 54, 0, Math.PI * 2);
    cctx.strokeStyle = 'rgba(253, 224, 71, 0.5)';
    cctx.lineWidth = 1.5;
    cctx.stroke();

    // Perimeter Medieval Castle Stone Walls & Battlements
    const wallL = -560;
    const wallR = 560;
    const wallT = -420;
    const wallB = 420;
    const wallThick = 46;
    const drawWallStrip = (wx: number, wy: number, ww: number, wh: number) => {
      cctx.fillStyle = '#4f4a43';
      cctx.fillRect(wx, wy, ww, wh);
      cctx.strokeStyle = '#26221e';
      cctx.lineWidth = 2.5;
      cctx.strokeRect(wx, wy, ww, wh);
      cctx.fillStyle = '#8b8479';
      if (ww > wh) {
        for (let bx = wx + 8; bx < wx + ww - 22; bx += 36) {
          cctx.fillRect(bx, wy + 5, 22, wh - 10);
          cctx.strokeRect(bx, wy + 5, 22, wh - 10);
        }
      } else {
        for (let by = wy + 8; by < wy + wh - 22; by += 36) {
          cctx.fillRect(wx + 5, by, ww - 10, 22);
          cctx.strokeRect(wx + 5, by, ww - 10, 22);
        }
      }
    };

    drawWallStrip(wallL - wallThick, wallT - wallThick, wallR - wallL + wallThick * 2, wallThick);
    drawWallStrip(wallL - wallThick, wallB, wallR - wallL + wallThick * 2, wallThick);
    drawWallStrip(wallL - wallThick, wallT, wallThick, wallB - wallT);
    drawWallStrip(wallR, wallT, wallThick, wallB - wallT);

    // North Castle Grand Arched Iron Gate
    cctx.fillStyle = '#29221d';
    cctx.fillRect(-66, wallT - wallThick + 4, 132, wallThick);
    cctx.strokeStyle = '#d97706';
    cctx.lineWidth = 3;
    cctx.strokeRect(-66, wallT - wallThick + 4, 132, wallThick);

    // Static Brazier Stone Bowls
    const braziers: Array<[number, number]> = [
      [-120, -350], [120, -350],
      [-480, -180], [480, -180],
      [-480, 180], [480, 180],
      [-120, 350], [120, 350],
    ];
    for (const [bx, by] of braziers) {
      cctx.fillStyle = '#292524';
      cctx.beginPath();
      cctx.arc(bx, by, 14, 0, Math.PI * 2);
      cctx.fill();
      cctx.strokeStyle = '#a16207';
      cctx.lineWidth = 2;
      cctx.stroke();
    }

    cctx.restore();
    this.siegeCourtyardCacheCanvas = canvas;
    return canvas;
  }

  private drawSiegeCourtyardBackground(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number,
    now: number,
  ): void {
    const cached = this.ensureSiegeCourtyardCache();
    ctx.fillStyle = '#5c564e';
    ctx.fillRect(camX, camY, viewW, viewH);
    if (cached) {
      ctx.drawImage(cached, -672, -504);
    }

    // AAA-034: Volumetric Courtyard War Braziers (Zero-GC cached firelight glow + forged iron basins) & Royal Castle Banners
    const reducedMotion = this.isReducedMotion();
    const flicker = reducedMotion ? 0.94 : 0.86 + Math.sin(now * 0.015) * 0.14;
    const braziers: Array<[number, number]> = [
      [-120, -350], [120, -350],
      [-480, -180], [480, -180],
      [-480, 180], [480, 180],
      [-120, 350], [120, 350],
    ];
    const fireGlow = this.getGlowStamp('#fb923c', 0.38);
    if (fireGlow && this.perfTier !== 'low') {
      for (let i = 0; i < braziers.length; i++) {
        const [bx, by] = braziers[i];
        const localFlk = reducedMotion ? 1 : 0.9 + Math.sin(now * 0.014 + i * 1.1) * 0.1;
        const gr = 76 * localFlk;
        ctx.drawImage(fireGlow, bx - gr, by - gr, gr * 2, gr * 2);
      }
    }
    // Forged iron brazier basins with warm brass rim
    ctx.fillStyle = '#241c17';
    ctx.strokeStyle = '#9c7432';
    ctx.lineWidth = 1.8;
    for (const [bx, by] of braziers) {
      ctx.beginPath();
      ctx.arc(bx, by, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    for (const [bx, by] of braziers) {
      ctx.moveTo(bx + 8.5 * flicker, by - 2);
      ctx.arc(bx, by - 2, 8.5 * flicker, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    for (const [bx, by] of braziers) {
      ctx.moveTo(bx + 4.5 * flicker, by - 4);
      ctx.arc(bx, by - 4, 4.5 * flicker, 0, Math.PI * 2);
    }
    ctx.fill();

    // Royal Crimson & Brass Castle Wall Banners along North/South Bastions
    const banners: Array<[number, number, number]> = [
      [-260, -408, 1], [260, -408, 1],
      [-260, 408, -1], [260, 408, -1],
    ];
    for (let i = 0; i < banners.length; i++) {
      const [x, y, dir] = banners[i];
      const sway = reducedMotion ? 0 : Math.sin(now * 0.004 + i * 1.4) * 3.5;
      ctx.save();
      // Brass crossbar
      ctx.strokeStyle = '#9c7432';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 15, y);
      ctx.lineTo(x + 15, y);
      ctx.stroke();
      // Crimson swallowtail pennant
      ctx.fillStyle = '#a12f35';
      ctx.strokeStyle = '#d4af37';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x - 12, y);
      ctx.lineTo(x + 12, y);
      ctx.lineTo(x + 11 + sway, y + dir * 32);
      ctx.lineTo(x + sway * 0.7, y + dir * 24);
      ctx.lineTo(x - 11 + sway, y + dir * 32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderSiegeBattlefieldFx(ctx: CanvasRenderingContext2D, now: number): void {
    ctx.save();
    // 1. Render Incoming & Stuck Siege Arrows
    for (let i = 0; i < this.siegeArrows.length; i++) {
      const a = this.siegeArrows[i];
      const alpha = a.stuck ? Math.min(1, a.life * 1.1) : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(a.x, a.y);
      ctx.rotate(a.angle);

      // Motion streak while flying
      if (!a.stuck) {
        ctx.strokeStyle = a.flaming ? 'rgba(251, 146, 60, 0.72)' : 'rgba(241, 245, 249, 0.55)';
        ctx.lineWidth = a.flaming ? 2.4 : 1.5;
        ctx.beginPath();
        ctx.moveTo(-36, 0);
        ctx.lineTo(-10, 0);
        ctx.stroke();
      }
      // Wooden arrow shaft
      ctx.strokeStyle = '#d6b384';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(10, 0);
      ctx.stroke();
      // Crimson fletching feathers
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(-16, -3.5);
      ctx.moveTo(-12, 0);
      ctx.lineTo(-16, 3.5);
      ctx.stroke();
      // Steel or Flaming arrowhead
      ctx.fillStyle = a.flaming ? '#fde047' : '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(7, -3);
      ctx.lineTo(7, 3);
      ctx.closePath();
      ctx.fill();
      if (a.flaming) {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.8)';
        ctx.beginPath();
        ctx.arc(10, 0, 4.2 + Math.sin(now * 0.04 + i) * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Render Falling Siege Cannonballs + Impact Warning Rings
    for (let i = 0; i < this.siegeCannonballs.length; i++) {
      const cb = this.siegeCannonballs[i];
      const t = Math.max(0, Math.min(1, cb.progress));
      // Ground red impact telegraph ring
      ctx.save();
      ctx.beginPath();
      ctx.arc(cb.targetX, cb.targetY, cb.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(220, 38, 38, ${(0.12 + t * 0.22).toFixed(2)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(248, 113, 113, ${(0.55 + t * 0.45).toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Expanding inner detonation timer fill
      ctx.beginPath();
      ctx.arc(cb.targetX, cb.targetY, cb.radius * t, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Subtle feathered ground shadow growing as cannonball nears impact
      drawSoftContactShadow(ctx, cb.targetX, cb.targetY, 6 + t * 14, 4 + t * 8, 0.72);

      // Parabolic falling iron cannonball with fiery smoke trail
      const arcLift = Math.sin(t * Math.PI) * 120;
      const cx = cb.startX + (cb.targetX - cb.startX) * t;
      const cy = cb.startY + (cb.targetY - cb.startY) * t - arcLift;

      // Smoke & fire trail behind cannonball
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.78)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx - (cb.targetX - cb.startX) * 0.12, cy - 28);
      ctx.stroke();

      // Heavy iron cannonball sphere
      ctx.beginPath();
      ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.fillStyle = '#1c1917';
      ctx.fill();
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx - 3.5, cy - 3.5, 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawArenaSprite(
    ctx: CanvasRenderingContext2D,
    spriteId: string,
    x: number,
    y: number,
    size: number,
    flipLeft: boolean,
    hitFlash: boolean,
    animState: 'idle' | 'walk' | 'atk',
    auraColor?: string,
    atkElapsedMs?: number,
  ): void {
    const isBossSprite =
      spriteId.startsWith('boss_') ||
      spriteId === 'npc_fenrir' ||
      spriteId === 'fenrir' ||
      spriteId === 'chancellor_lucian' ||
      spriteId === 'abyssal_lucian';
    let effectiveSpriteId = spriteId;
    let sheet = this.assets.sheets.get(spriteId);
    let smeta = this.assets.sheetsMeta[spriteId];
    if (!sheet && spriteId) {
      void ensureQuestSpriteSheets(this.assets, [spriteId]);
      if (isBossSprite) {
        const fallbackBoss = this.assets.sheets.has('boss_karg')
          ? 'boss_karg'
          : this.assets.sheets.has('boss_bolton')
            ? 'boss_bolton'
            : '';
        if (fallbackBoss && this.assets.sheetsMeta[fallbackBoss]) {
          effectiveSpriteId = fallbackBoss;
          sheet = this.assets.sheets.get(fallbackBoss);
          smeta = this.assets.sheetsMeta[fallbackBoss];
        } else {
          void ensureQuestSpriteSheets(this.assets, ['boss_karg']);
        }
      }
    }
    const img =
      this.assets.images.get(spriteId) ||
      (isBossSprite
        ? this.assets.images.get('boss_karg') ||
          this.assets.images.get('boss_bolton') ||
          this.assets.images.get('orc') ||
          this.assets.images.get('skeleton2')
        : this.assets.images.get('clotharmor'));
    const ms = this.elapsedSec * 1000;
    const shadow = this.getShadowStamp();

    let srcImg: QuestImageSource | HTMLCanvasElement | undefined;
    let srcCol = 0;
    let srcRow = 0;
    let srcFw = 0;
    let srcFh = 0;

    if (sheet && smeta) {
      if (animState === 'walk') {
        const walkStep = smeta.walkFrames >= 6 ? 75 : 110;
        srcRow = smeta.walkRow;
        srcCol = Math.floor(ms / walkStep) % Math.max(1, smeta.walkFrames);
      } else if (animState === 'atk') {
        const atkStep = smeta.atkFrames >= 6 ? 52 : 95;
        srcRow = smeta.atkRow;
        const rawFrame =
          atkElapsedMs !== undefined
            ? Math.min(Math.max(0, smeta.atkFrames - 1), Math.floor(atkElapsedMs / atkStep))
            : Math.floor(ms / atkStep) % Math.max(1, smeta.atkFrames);
        srcCol = smeta.atkStart + rawFrame;
      } else {
        const idleStep = smeta.idleFrames >= 6 ? 165 : 400;
        srcRow = smeta.idleRow;
        srcCol = smeta.idleStart + (Math.floor(ms / idleStep) % Math.max(1, smeta.idleFrames));
      }
      const targetFrameSize = size >= 70 ? 128 : 96;
      const scaled = this.getScaledSpriteSheet(
        effectiveSpriteId,
        sheet,
        smeta.frameW,
        smeta.frameH,
        targetFrameSize,
      );
      srcImg = scaled.img;
      srcFw = scaled.fw;
      srcFh = scaled.fh;
    }

    // Draw cached feathered shadow stamp without beginPath/ellipse allocation
    if (shadow) {
      ctx.drawImage(shadow, x - size * 0.4, y + size * 0.22, size * 0.8, size * 0.24);
    } else {
      ctx.fillStyle = 'rgba(14, 18, 30, 0.16)';
      ctx.fillRect(x - size * 0.3, y + size * 0.24, size * 0.6, size * 0.14);
    }

    // Zero save/restore fast-path for standard non-flipped non-flashing sprites
    if (srcImg && !flipLeft && !hitFlash && !auraColor) {
      ctx.drawImage(
        srcImg,
        srcCol * srcFw,
        srcRow * srcFh,
        srcFw,
        srcFh,
        x - size * 0.5,
        y - size * 0.62,
        size,
        size,
      );
      return;
    }

    ctx.save();
    ctx.translate(x, y);

    if (auraColor) {
      ctx.save();
      ctx.translate(0, size * 0.34);
      ctx.scale(1, 0.42);
      const r = size * 0.44;
      const g = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
      g.addColorStop(0, auraColor);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (hitFlash) {
      ctx.scale(flipLeft ? -1.06 : 1.06, 1.06);
    } else if (flipLeft) {
      ctx.scale(-1, 1);
    }

    if (srcImg) {
      ctx.drawImage(
        srcImg,
        srcCol * srcFw,
        srcRow * srcFh,
        srcFw,
        srcFh,
        -size * 0.5,
        -size * 0.62,
        size,
        size,
      );
    } else if (img) {
      const hop = animState === 'walk' ? Math.abs(Math.sin(this.elapsedSec * 14)) * 5 : 0;
      const lean = animState === 'atk' ? 0.14 : animState === 'walk' ? Math.sin(this.elapsedSec * 14) * 0.05 : 0;
      if (lean) ctx.rotate(lean);
      ctx.drawImage(img, -size / 2, -size * 0.62 - hop, size, size);
    } else {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
