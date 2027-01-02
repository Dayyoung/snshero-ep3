import {
  QUEST_ART_SCALE,
  ensureLandmarkAssetsLoaded,
  ensurePixelFxLoaded,
  ensureQuestSpriteSheets,
  ensureVehicleAssetsLoaded,
  ensureWorldRaidAssetsLoaded,
  type LoadedQuestAssets,
  type QuestImageSource,
} from './assets';
import { drawSoftContactShadow } from './softShadow';
import {
  UNIFIED_OCEAN_COLOR,
  UNIFIED_OCEAN_FOAM,
  UNIFIED_OCEAN_WAVE_MID,
  getOceanWaveState,
  getOceanWaveTileFrames,
} from './oceanTheme';
import { QuestAudioManager } from './audio';
import {
  buyAltarSetPieceWithGold,
  computeDiaDerivedStats,
  getAltarClassSetDef,
  getAltarSetPieceCost,
  getDiaReincarnationDifficulty,
  getDiaRpgState,
  syncDiaEngineContext,
} from '../dia/diaRpgState';
import {
  TOWN_DISTRICT_DEFS,
  isDistrictRewardReady,
  loadTownState,
  tickTownProduction,
  type TownDistrictId,
  type TownManagementState,
} from './townManagement';
import { getEquippedKadanSkin, type KadanSkinId } from '../hearthstone/paymentGateway';
import { drawKadanSkinOverlay } from './kadanSkinRenderer';
import { type CoopPeerState, QuestCoopNetwork } from './coopNetwork';
import { activateSantaDropBoost, getSantaDropBoostUntil } from '../dia/diaDropEngine';
import {
  compute2DSkyVisibility,
  drawLivingWorld2D,
  drawSkyCelestialBody,
  drawSkyHorizonBackdrop,
} from '../dia/diaLivingWorldWildlife';
import { getDiaTestSpeedMult, runEpisodeClearAutoOptimizeIfEnabled } from '../dia/diaRpgState';
import { getDiaUiVfxImage } from '../dia/diaUiVfxAssets';
import {
  ELWIN_HUB_DECOR_TREES,
  ELWIN_HUB_FACILITIES,
  ELWIN_HUB_FENCES,
  ELWIN_HUB_FLOWERS,
  ELWIN_HUB_SIZE,
  ELWIN_ROAMING_NPCS,
  type ElwinRoamingNpcDef,
  TAVERN_INTERIOR_SIZE,
  TAVERN_NPCS,
  type TavernNpcDef,
  getElwinHubTileKind,
  isElwinHubTileWalkable,
  isTavernTileWalkable,
  LIBRARY_INTERIOR_SIZE,
  LIBRARY_LIBRARIANS,
  type LibraryLibrarianDef,
  isLibraryTileWalkable,
} from './elwinHubData';
import {
  WORLD_AMBIENT_NPCS,
  WORLD_VEHICLE_SPOTS,
  getTimeOfDayLighting,
  getTimeOfDayPhase,
  isShipNavigableTile,
  isWaterTile,
  pickNextWeather,
} from './openWorldData';
import { NOVEL_MAP_LANDMARKS } from './novelWorldMapData';
import {
  ARMOR_RANKS,
  ENTITY_ID_TO_ITEM,
  ITEM_LABELS,
  MOB_LABELS,
  MOB_PROPERTIES,
  WEAPON_RANKS,
  calcDamage,
  calcMaxHp,
  getArmorLevel,
  getItemSpriteName,
  getLootMessage,
  getWeaponLevel,
  isArmor,
  isWeapon,
  randomInt,
} from './gameData';
import { getQuestStrings } from './i18n';
import {
  SIEGE_BUFF_DURATION_MS,
  forceStartTestSiegeEvent,
  formatSiegeCountdown,
  getWorldSiegeSchedule,
  markSiegeCapturedByUser,
  markSiegeDefendedByAi,
} from './worldSiege';
import { findGridPath } from './pathfinding';
import { computeArenaScore, recordEpisodeRankEntry } from './rankingStore';
import {
  type ComputedHeroStats,
  ELWIN_ALTAR_UPGRADES,
  type EquipSortMode,
  QUEST_ACTIVE_SKILLS,
  QUEST_PASSIVE_SKILLS,
  bulkDismantleEquipment,
  computeHeroTotalStats,
  createEnigmaMythicArmor,
  getEquippedMythicEffects,
  getQuestHeroDef,
  getQuestXpToNextLevel,
  pickLevelUpSkillChoices,
  getCompletableRunewords,
  getItemActiveRunewords,
  getItemEquipSet,
  rollEquipmentDrop,
  rollRuneDrop,
  sortEquipment,
  collectDiscoveredItemIds,
  getRaidSlayerSummary,
} from './rpgData';
import {
  computeAuthenticD2Mlvl,
  rollD2MonsterDrops,
  rollDiaSupplyChestDrops,
} from '../dia/diaDropEngine';
import {
  collectDiaDropPayload,
} from '../dia/diaRpgState';
import { createDefaultSave, loadQuestSave, writeQuestSave } from './storage';
import {
  CHRONICLE_UNLOCK_MAP,
  PORTRAITS,
  RELIC_BY_CODE,
  type RelicBonusTotals,
  STORY_CHRONICLES,
  computeRelicBonuses,
  getStageTitle,
  getStoryStage,
} from './storyCampaign';
let storyNarrativePromise: Promise<typeof import('./storyNarrative')> | null = null;
function loadStoryNarrative(): Promise<typeof import('./storyNarrative')> {
  if (!storyNarrativePromise) {
    storyNarrativePromise = import('./storyNarrative');
  }
  return storyNarrativePromise;
}
import {
  RAID_AI_ALLY_PROFILES,
  WORLD_RAID_BOSS_DEFS,
  WORLD_RAID_DURATION_MS,
  getWorldRaidSchedule,
  rollWorldRaidLootBundle,
  type WorldRaidBossDef,
  type WorldRaidBossKind,
  type WorldRaidHudSummary,
  type WorldRaidScheduleSlot,
} from './worldRaidBoss';
import type {
  ActiveSkillVfx,
  ArenaLaunchRequest,
  ArmorKind,
  BossCutinBanner,
  CharacterActor,
  ChestEntity,
  ChoiceOption,
  ChoicePrompt,
  CompanionActor,
  CompanionId,
  CoopTransportState,
  ElwinFacilityId,
  EquipSlot,
  FloatingText,
  GroundItem,
  HudGateSummary,
  HudRegionSummary,
  HudSnapshot,
  IncomingPkChallenge,
  ItemKind,
  MobKind,
  OpenWorldMapData,
  Orientation,
  PlayerBlessings,
  QuestChatMessage,
  QuestEquipItem,
  QuestHeroId,
  QuestLang,
  QuestRuneId,
  QuestSaveData,
  SpeechBubble,
  StageClearBanner,
  StoryStageDef,
  TimeOfDayPhase,
  VehicleKind,
  WeaponKind,
  WeatherKind,
  WorldGateDef,
  WorldHubFacilityMapDef,
  WorldMode,
  WorldRegionDef,
  WorldVehicleSpot,
  ZoneId,
} from './types';

const TILE_SIZE = 16;

function manhattan(ax: number, ay: number, bx: number, by: number): number {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

function orientationFromDelta(dx: number, dy: number, fallback: Orientation): Orientation {
  if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return fallback;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx > 0 ? 'right' : 'left';
  }
  return dy > 0 ? 'down' : 'up';
}

function updateActorFacingFromDelta(
  actor: { orientation: Orientation; facingLeft?: boolean },
  dx: number,
  dy: number,
): void {
  actor.orientation = orientationFromDelta(dx, dy, actor.orientation);
  const dist = Math.hypot(dx, dy);
  if (dist > 0.001 && Math.abs(dx) > dist * 0.14) {
    actor.facingLeft = dx < 0;
  } else if (actor.facingLeft === undefined) {
    actor.facingLeft = actor.orientation === 'left';
  }
}

interface PendingLootChoice {
  itemKind: ItemKind;
  droppedByPlayerKill?: boolean;
  fromChest?: boolean;
}

interface TrailSample {
  x: number;
  y: number;
  orientation: Orientation;
}

const COMPANION_ORDER: Array<{
  id: CompanionId;
  unlockStage: number;
  onDemandOnly?: boolean;
  nameKo: string;
  nameEn: string;
  spriteId: string;
  weaponId?: WeaponKind;
  cooldownMs: number;
  skillVfx: CompanionActor['skillVfx'];
  atkBonus: number;
  color: string;
}> = [
  {
    id: 'celia',
    unlockStage: 9,
    nameKo: '실리아',
    nameEn: 'Celia',
    spriteId: 'companion_celia',
    cooldownMs: 2100,
    skillVfx: 'celia_gust',
    atkBonus: 2,
    color: '#34d399',
  },
  {
    id: 'ignis',
    unlockStage: 13,
    nameKo: '이그니스',
    nameEn: 'Ignis',
    spriteId: 'companion_ignis',
    cooldownMs: 2500,
    skillVfx: 'ignis_flame',
    atkBonus: 3,
    color: '#fb923c',
  },
  {
    id: 'grimli',
    unlockStage: 4,
    onDemandOnly: true,
    nameKo: '그림리',
    nameEn: 'Grimli',
    spriteId: 'companion_grimli',
    cooldownMs: 2900,
    skillVfx: 'grimli_axe',
    atkBonus: 5,
    color: '#facc15',
  },
];

function compactInPlace<T>(arr: T[], keep: (item: T) => boolean): void {
  if (arr.length === 0) return;
  let write = 0;
  for (let i = 0; i < arr.length; i++) {
    const item = arr[i];
    if (keep(item)) {
      if (write !== i) arr[write] = item;
      write++;
    }
  }
  if (write !== arr.length) arr.length = write;
}

export class BrowserQuestEngine {
  private assets: LoadedQuestAssets;
  private audio: QuestAudioManager;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private lang: QuestLang;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private width: number;
  private height: number;
  private readonly worldWidth: number;
  private readonly worldHeight: number;
  private collisionGrid: Uint8Array;
  private gateBlockedSet = new Set<number>();
  private highSet: Set<number>;
  private blackLavaSet: Set<number>;
  private blackLavaBounds: { minX: number; minY: number; maxX: number; maxY: number } | null = null;
  private tintedCache = new Map<string, HTMLCanvasElement>();
  private peerBadgeWidthCache = new Map<string, number>();
  private nameplateWidthCache = new Map<string, number>();
  private bubbleLayoutCache = new Map<string, { lines: string[]; actualTextW: number }>();
  private regionById = new Map<number, OpenWorldMapData['regions'][number]>();
  private lastHudEmitAt = 0;
  private cachedKadanSkin: KadanSkinId = 'default';
  private cachedPlayerDisplayNameKey = '';
  private cachedPlayerDisplayName = '';
  private cachedDiscoveredKey = '';
  private cachedDiscoveredIds: string[] = [];
  private cachedChatMessagesKey = '';
  private cachedChatMessages: QuestChatMessage[] = [];
  private cachedActiveSkillsKey = '';
  private cachedActiveSkills: Record<string, number> = { skill_star_slash: 1 };
  private cachedSkillCooldownsKey = '';
  private cachedSkillCooldowns: Record<string, number> = {};
  private cachedInventoryKey = '';
  private cachedInventory: QuestEquipItem[] = [];
  private skinUpdateListener: (() => void) | null = null;
  private worldMapCacheCanvas: HTMLCanvasElement | null = null;
  private worldMapCacheKey = '';
  private fieldBgCacheCanvas: HTMLCanvasElement | null = null;
  private fieldHighCacheCanvas: HTMLCanvasElement | null = null;
  private fieldCacheMeta: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    tilePx: number;
    zoom: number;
    dpr: number;
    unlockedGates: number;
    hasHighTiles: boolean;
    animTiles: Array<{ tid: number; gx: number; gy: number }>;
    coastCells: Array<{ gx: number; gy: number; n: boolean; s: boolean; w: boolean; e: boolean }>;
    waveCells: Array<{ gx: number; gy: number }>;
    animPalace: Array<{ kind: string; gx: number; gy: number }>;
    blackLava: Array<{ gx: number; gy: number }>;
  } | null = null;

  private clearWorldMapCache(): void {
    this.worldMapCacheCanvas = null;
    this.worldMapCacheKey = '';
  }

  private clearFieldTerrainCache(): void {
    this.fieldBgCacheCanvas = null;
    this.fieldHighCacheCanvas = null;
    this.fieldCacheMeta = null;
  }

  // Elwin Hub, Tavern Interior, Portal, RPG Stats & Arena State
  private worldMode: WorldMode = 'field';
  private savedFieldReturn: { x: number; y: number; stage: number; inRaid?: boolean } | null = null;
  private portalVisual: { x: number; y: number; color: 'blue' | 'crimson'; createdAt: number } | null = null;
  private pendingFacilityModal: ElwinFacilityId | null = null;
  private pendingArenaRequest: ArenaLaunchRequest | null = null;
  private pendingTavernAction: TavernNpcDef | null = null;
  private onTavernNpcCallback?: (npc: TavernNpcDef) => void;
  private onLibraryNpcCallback?: (npc: LibraryLibrarianDef) => void;
  private onScarecrowNpcCallback?: () => void;
  private droppedGoldOnDeath = 0;
  private consecutiveAutoDeaths = 0;
  private consecutiveAutoDeathStage = -1;
  private mp = 90;
  private maxMp = 90;
  private skillCooldowns: Record<string, number> = {};
  private lastDashAt = 0;
  private lastArenaTriggerAt = 0;

  private player: CharacterActor;
  private companions: CompanionActor[] = [];
  private companionWalkHoldUntil = new Map<string, number>();
  private kadanTrail: TrailSample[] = [];
  private debugUnlockAllCompanions = false;
  private grimliAssistUntil = 0;

  private questMobs: CharacterActor[] = [];
  private eliteMobs: CharacterActor[] = [];
  private roamingMobs: CharacterActor[] = [];
  private npcs: CharacterActor[] = [];
  private ambientNpcs: CharacterActor[] = [];
  private peers = new Map<string, CharacterActor>();
  private aiPlayers: CharacterActor[] = [];
  private followAllyId: string | null = null;
  private incomingPkChallenge: IncomingPkChallenge | null = null;
  private pendingOutgoingPk: {
    duelId: string;
    targetPeerId: string;
    targetName: string;
    expiresAt: number;
  } | null = null;
  private activePkDuel: {
    duelId: string;
    opponentPeerId: string;
    opponentName: string;
    myScore: number;
    opponentScore: number;
    originX: number;
    originY: number;
    startedAt: number;
    expiresAt: number;
  } | null = null;
  private lastPkAttackAt = 0;
  private chatMessages: QuestChatMessage[] = [];
  private bossTriggeredPhases = new Set<'hp70' | 'hp35'>();
  private items: GroundItem[] = [];
  private chests: ChestEntity[] = [];
  private activeVfxs: ActiveSkillVfx[] = [];
  private floatingTexts: FloatingText[] = [];
  private bubbles: SpeechBubble[] = [];

  // AAA Open-World Combat Kinesthetics (camera recoil/shake, micro-hitstop, pooled sparks & shockwaves, edge vignettes)
  private fieldShakeTime = 0;
  private fieldShakeDuration = 0;
  private fieldShakeIntensity = 0;
  private fieldCamKickX = 0;
  private fieldCamKickY = 0;
  private fieldHitstopTimer = 0;
  private fieldLastHitstopAt = 0;
  private fieldDamageFlash = 0;
  private fieldCritFlash = 0;
  private fieldLastHapticAtMs = 0;
  private fieldRaidComboStep = 0;
  private fieldRaidComboResetAt = 0;
  private fieldDashGhosts: Array<{ x: number; y: number; color: string; life: number; maxLife: number }> = [];
  private fieldSparks: Array<{ x: number; y: number; vx: number; vy: number; color: string; size: number; life: number; maxLife: number }> = [];
  private fieldShockwaves: Array<{ x: number; y: number; maxRadius: number; color: string; life: number; maxLife: number; lineWidth: number }> = [];

  private save: QuestSaveData;
  private hasSaveOnBoot = false;
  private started = false;
  private autoPlay = false;

  // Story Campaign State
  private currentStageDef: StoryStageDef;
  private currentWaveIndex = 0;
  private currentWaveTotalMobs = 0;
  private stageCleared = false;
  private storyNpcTalked = false;
  private stageClearBanner: StageClearBanner | null = null;
  private bossCutin: BossCutinBanner | null = null;
  private bossCutinTimer = 0;
  private pendingStageClearAt = 0;
  private lastBossDefeatInfo: { name: string; cutoutUrl: string } | null = null;
  private relicBonuses: RelicBonusTotals = { atkBonus: 0, hpBonus: 0, speedBonus: 0, defBonusPct: 0 };

  // Real-time Co-op
  private coop: QuestCoopNetwork;
  private coopTransport: CoopTransportState = 'OFFLINE';
  private lastCoopHeartbeatAt = 0;
  private mistPuffCanvas: HTMLCanvasElement | null = null;
  private snowStreakFarTileCanvas: HTMLCanvasElement | null = null;
  private snowStreakNearTileCanvas: HTMLCanvasElement | null = null;
  private snowStreakTileZoomKey = 0;
  private warmGlowStampCanvas: HTMLCanvasElement | null = null;
  private citadelBrazierStampCanvas: HTMLCanvasElement | null = null;
  private fieldDepthVigCanvas: HTMLCanvasElement | null = null;
  private fieldDangerVigCanvas: HTMLCanvasElement | null = null;
  private fieldGoldVigCanvas: HTMLCanvasElement | null = null;
  private citadelDaisStampCanvas: HTMLCanvasElement | null = null;
  private readonly streetLampProps: Array<{ x: number; y: number }>;
  private readonly citadelBrazierTiles: Array<{ gx: number; gy: number }>;
  private readonly harborBeacons: Array<{ x: number; y: number }>;
  private regionVignetteCache = new Map<string, HTMLCanvasElement>();

  private toastMessage: string | null = null;
  private toastTimer = 0;

  // Choice Popup state
  private activeChoice: ChoicePrompt | null = null;
  private pendingLootChoice: PendingLootChoice | null = null;
  private activeNpcId: string | null = null;
  private tempAtkSpeedBoostUntil = 0;

  private zoom = 2.0;
  private worldMapOverview = false;
  private preOverviewZoom = 2.0;
  private worldMapFacilityHitRects: Array<{
    fac: WorldHubFacilityMapDef;
    x: number;
    y: number;
    w: number;
    h: number;
  }> = [];
  private townOverlayState: TownManagementState | null = null;
  private selectedTownDistrictId: TownDistrictId | null = null;
  private onTownDistrictClickCb: ((id: TownDistrictId | null) => void) | null = null;
  private onOpenFishingModalCb: (() => void) | null = null;
  private shoreFishingActive = false;
  private worldMapTownHouseHitRects: Array<{
    id: TownDistrictId;
    labelKo: string;
    labelEn: string;
    x: number;
    y: number;
    w: number;
    h: number;
    ready: boolean;
    pendingGold: number;
  }> = [];
  private fieldTownHouseHitRects: Array<{
    id: TownDistrictId;
    labelKo: string;
    labelEn: string;
    x: number;
    y: number;
    w: number;
    h: number;
    ready: boolean;
    pendingGold: number;
  }> = [];
  private worldMapTownFloatingTexts: Array<{
    id: TownDistrictId;
    text: string;
    color: string;
    createdAt: number;
    durationMs: number;
  }> = [];
  private cameraX = 0;
  private cameraY = 0;
  private tutorialFocusTile: { x: number; y: number } | null = null;
  private viewportW = 800;
  private viewportH = 600;
  private dpr = 1;
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Input & Auto state
  private joystickVec = { x: 0, y: 0 };
  private keysDown = new Set<string>();
  private lastAttackAt = 0;
  private lastRegenAt = 0;
  private lastSaveAt = 0;
  private lastAutoThinkAt = 0;
  private lastAutoPos = { x: -1, y: -1, since: 0 };
  private lastZone: ZoneId = 'village';
  private currentRegionId = 0;
  private pendingLootTargetId: string | null = null;
  private pendingChestTargetId: string | null = null;
  private pendingNpcTargetId: string | null = null;
  private pendingFacilityTargetId: ElwinFacilityId | null = null;
  private tapMarker: { x: number; y: number; expiresAt: number } | null = null;
  private playerInCombatUntil = 0;
  private fieldMythicDeathPreventUntil = 0;
  private fieldMythicStealthUntil = 0;
  private fieldMythicStealthCdUntil = 0;
  private raidAutoHuntLocked = false;
  private pendingAutoReturnToEpisodeAfterWorldEvent = false;

  private rafId: number | null = null;
  private arenaSuspended = false;
  private uiOverlayPaused = false;
  private lastFrameMs = 0;
  private simClockOffsetMs = 0;
  private hudSyncAccumulator = 0;
  private lastPeerHelloReplyAt = 0;
  private idCounter = 1;

  // Seamless Open-World Vehicle, Day/Night & Weather State
  private activeVehicle: VehicleKind = 'none';
  private shipLeftShore = false;
  private shipBoardedAt = 0;
  private gliderExpiresAt = 0;
  private gliderLaunchPos: { x: number; y: number } | null = null;
  private gliderAltitude = 0;
  private worldClockHour = 9.0;
  private weather: WeatherKind = 'clear';
  private lastWeatherShiftAt = Date.now();
  private lastLightningFlashAt = 0;
  private fieldEncounterCooldownUntil = 0;

  // Field Rainbow Treasure Goblin & Secret Whimsydale Portal
  private rainbowGoblin: {
    x: number;
    y: number;
    gridX: number;
    gridY: number;
    hp: number;
    maxHp: number;
    orientation: 'left' | 'right';
    fleeUntil: number;
    hitFlashUntil: number;
    chatText: string | null;
    chatUntil: number;
    dirX: number;
    dirY: number;
    nextDirAt: number;
  } | null = null;
  private rainbowGoblinRespawnAt = Date.now() + 12000 + Math.random() * 8000;
  private xmasPropCache = new Map<string, HTMLImageElement>();
  private whimsyPortal: {
    x: number;
    y: number;
    gridX: number;
    gridY: number;
    expiresAt: number;
  } | null = null;
  private whimsyPortalImg: HTMLImageElement | null = null;
  private cloudShadowImgs: HTMLImageElement[] | null = null;
  private fieldVillageRoamersReady = false;
  private fieldVillageRoamers: Array<{
    def: ElwinRoamingNpcDef;
    x: number;
    y: number;
    path: Array<{ x: number; y: number }>;
    state: 'walking' | 'idle_look' | 'entering_house' | 'inside_house' | 'exiting_house' | 'chatting_pair';
    stateStartedAt: number;
    stateUntil: number;
    targetPoi: { kind: 'door' | 'spot'; x: number; y: number; labelKo?: string; labelEn?: string } | null;
    homeDoor: { x: number; y: number; labelKo: string; labelEn: string } | null;
    personalSpeed: number;
    alpha: number;
    orientation: 'left' | 'right';
    animState: 'idle' | 'move';
    chatText: string | null;
    chatUntil: number;
    pendingReplyText: string | null;
    pendingReplyAt: number;
    nextChatAt: number;
    nextLookAt: number;
    pairCooldownUntil: number;
    lineIdx: number;
  }> = [];

  // Roaming Elwin Base Village NPCs with waypoint patrol & ambient speech bubbles
  private elwinRoamingNpcs: Array<{
    def: ElwinRoamingNpcDef;
    x: number;
    y: number;
    wpIdx: number;
    waitUntil: number;
    orientation: 'left' | 'right';
    animState: 'idle' | 'move';
    chatText: string | null;
    chatUntil: number;
    nextChatAt: number;
    lineIdx: number;
  }> = ELWIN_ROAMING_NPCS.map((def, idx) => ({
    def,
    x: def.waypoints[0].x * TILE_SIZE,
    y: def.waypoints[0].y * TILE_SIZE,
    wpIdx: 1 % def.waypoints.length,
    waitUntil: 0,
    orientation: idx % 2 === 0 ? 'right' : 'left',
    animState: 'move',
    chatText: null,
    chatUntil: 0,
    nextChatAt: Date.now() + 1800 + idx * 1400,
    lineIdx: 0,
  }));

  // Periodic Giant World Raid Boss (10-min cycle, 3 giant bosses, 10 AI allies, Diablo loot)
  private worldRaid: {
    raidId: string;
    bossKind: WorldRaidBossKind;
    def: WorldRaidBossDef;
    x: number;
    y: number;
    gridX: number;
    gridY: number;
    hp: number;
    maxHp: number;
    orientation: 'left' | 'right';
    animState: 'idle' | 'move' | 'attack';
    animUntil: number;
    startsAt: number;
    endsAt: number;
    status: 'active' | 'defeated' | 'escaped';
    lastCleaveAt: number;
    lastAoeAt: number;
    aoeChargingUntil: number;
    aoeCenterX: number;
    aoeCenterY: number;
    hitFlashUntil: number;
    playerContributed: boolean;
    playerDamageDealt: number;
    lastSyncBroadcastAt: number;
    enraged: boolean;
    stagger: number;
    maxStagger: number;
    staggerBrokenUntil: number;
    forcedOverride?: boolean;
  } | null = null;
  private fieldPerfectDodgeUntil = 0;
  private fieldPerfectDodgeCdUntil = 0;
  private fieldRaidCounterBuffUntil = 0;
  private completedRaidIds = new Set<string>();
  private raidAiAllies: CharacterActor[] = [];
  private raidGroundDrops: Array<{
    id: string;
    item: QuestEquipItem;
    gridX: number;
    gridY: number;
    spawnedAt: number;
    autoCollectAt: number;
    collected: boolean;
  }> = [];
  private raidAutoRespawnAt = 0;
  private lastRaidPlayerAttackAt = 0;
  private pendingSiegeLaunch = false;
  private pendingHubFacilityWalkId: ElwinFacilityId | null = null;
  private pendingSiegeWalk = false;
  private siegeCastleImg: HTMLImageElement | null = null;
  private siegeCastleImgLoaded = false;
  private lastBoatFishAt = 0;
  private nextAiChatAt = 0;
  private initialChatSeeded = false;
  private lastAnnouncedRaidId = '';
  private announcedRaidHalfHp = false;
  private lastAnnouncedSiegeKey = '';
  private cachedHeroStats: ComputedHeroStats | null = null;
  private cachedHeroStatsAt = 0;
  private cachedHeroStatsSiegeActive = false;
  private heroStatsDirty = true;
  private cachedHudRegions: HudRegionSummary[] | null = null;
  private cachedHudGates: HudGateSummary[] | null = null;
  private cachedHudGatesUnlockKey = -1;
  private cachedHudChests: Array<{ id: string; x: number; y: number; opened: boolean }> | null = null;
  private cachedHudChestsLen = -1;
  private cachedHudElites: Array<{ id: string; x: number; y: number; defeated: boolean; nameKo: string; nameEn: string }> | null = null;
  private cachedHudElitesLen = -1;
  private hubTileKindsCache: ReturnType<typeof getElwinHubTileKind>[][] | null = null;
  private hubTileKindsCacheKey = '';
  private renderVisibleActorsBuf: Array<CharacterActor | (CompanionActor & { kind: 'companion' })> = [];
  private renderCompanionProxiesBuf: Array<CompanionActor & { kind: 'companion' }> = [];
  private renderDrawQueueBuf: Array<{ sortY: number; draw: () => void }> = [];
  private renderNameplatesBuf: Array<{
    x: number;
    y: number;
    text: string;
    color: string;
    borderColor: string;
    fontSize: number;
    priority: number;
  }> = [];
  private renderPlacedBoxesBuf: Array<{ l: number; r: number; t: number; b: number }> = [];

  constructor(
    assets: LoadedQuestAssets,
    audio: QuestAudioManager,
    lang: QuestLang,
    initialZoom: number,
    initialAutoPlay: boolean,
    onHudUpdate: (snapshot: HudSnapshot) => void,
  ) {
    this.assets = assets;
    this.audio = audio;
    this.lang = lang;
    this.zoom = Math.max(0.07, Math.min(6.0, Number(initialZoom.toFixed(3))));
    this.autoPlay = initialAutoPlay;
    this.onHudUpdate = onHudUpdate;

    const w = assets.world;
    for (const region of w.regions) {
      this.regionById.set(region.id, region);
    }
    this.cachedKadanSkin = getEquippedKadanSkin();
    if (typeof window !== 'undefined') {
      const onSkinUpdate = () => {
        const nextSkin = getEquippedKadanSkin();
        if (nextSkin !== this.cachedKadanSkin) {
          this.cachedKadanSkin = nextSkin;
          this.refreshKadanSkin();
        }
      };
      this.skinUpdateListener = onSkinUpdate;
      window.addEventListener('snshero_supply_updated', onSkinUpdate);
      window.addEventListener('storage', onSkinUpdate);
    }
    this.worldWidth = w.width;
    this.worldHeight = w.height;
    this.width = w.width;
    this.height = w.height;
    this.collisionGrid = new Uint8Array(this.worldWidth * this.worldHeight);
    this.highSet = new Set(w.high);
    this.blackLavaSet = new Set(w.blackLavaCells || []);
    if (this.blackLavaSet.size > 0) {
      let minX = this.worldWidth;
      let minY = this.worldHeight;
      let maxX = -1;
      let maxY = -1;
      for (const ci of this.blackLavaSet) {
        const gx = ci % this.width;
        const gy = Math.floor(ci / this.width);
        if (gx < minX) minX = gx;
        if (gx > maxX) maxX = gx;
        if (gy < minY) minY = gy;
        if (gy > maxY) maxY = gy;
      }
      this.blackLavaBounds = { minX, minY, maxX, maxY };
    }

    // Pre-extract static light source coordinates once so per-frame lighting/atmosphere skips scanning full props/palace maps.
    this.streetLampProps = (w.props || [])
      .filter((pr) => pr.key === 'street_lamp')
      .map((pr) => ({ x: pr.x, y: pr.y }));
    const palaceEntries = Object.entries(w.palaceCells || {});
    const braziers: Array<{ gx: number; gy: number }> = [];
    for (const [kStr, pKind] of palaceEntries) {
      if (pKind !== 'r8_brazier') continue;
      const ci = Number(kStr);
      braziers.push({ gx: ci % this.width, gy: Math.floor(ci / this.width) });
    }
    this.citadelBrazierTiles = braziers;
    this.harborBeacons = WORLD_VEHICLE_SPOTS
      .filter((spot) => spot.kind === 'ship' || spot.kind === 'carriage')
      .map((spot) => ({ x: spot.x, y: spot.y }));

    for (const idx of w.collisions) {
      if (idx >= 0 && idx < this.collisionGrid.length) {
        this.collisionGrid[idx] = 1;
      }
    }

    const existingSave = loadQuestSave();
    this.hasSaveOnBoot = existingSave !== null;
    const defaultName = lang === 'ko' ? '카단' : 'Kadan';
    this.save = existingSave || createDefaultSave(defaultName);
    if (!this.save.blessings) {
      this.save.blessings = { atkSpeedBonus: 0, moveSpeedBonus: 0, bonusMaxHp: 0, dmgReductionPct: 0 };
    }
    if (!this.save.openedChests) this.save.openedChests = [];
    if (!this.save.defeatedElites) this.save.defeatedElites = [];

    this.relicBonuses = computeRelicBonuses(this.save.collectedRelics);
    this.refreshGateCollisions();

    const armorLevel = getArmorLevel(this.save.armor);
    const computedStats = computeHeroTotalStats(this.save);
    this.maxMp = computedStats.maxMp;
    this.mp = this.maxMp;
    const maxHp = this.computePlayerMaxHp(armorLevel);

    this.currentStageDef = getStoryStage(this.save.currentStage);
    const startPt =
      typeof this.save.playerX === 'number' &&
      typeof this.save.playerY === 'number' &&
      this.isWalkable(this.save.playerX, this.save.playerY)
        ? { x: this.save.playerX, y: this.save.playerY }
        : this.findNearestWalkableTile(
            this.currentStageDef.worldPos.x,
            this.currentStageDef.worldPos.y + 3,
            [],
            this.currentStageDef.regionId,
          );

    this.player = {
      id: 'player',
      kind: 'player',
      name: this.getPlayerDisplayNameForStage(this.currentStageDef.episode),
      spriteId: this.save.armor,
      artId: this.getPlayerArtForStage(this.currentStageDef.episode),
      weaponId: this.save.weapon,
      gridX: startPt.x,
      gridY: startPt.y,
      x: startPt.x * TILE_SIZE,
      y: startPt.y * TILE_SIZE,
      orientation: 'down',
      animState: 'idle',
      animFrame: 0,
      animTimer: 0,
      hp: Math.min(maxHp, Math.max(1, this.save.hp || maxHp)),
      maxHp,
      armorLevel,
      weaponLevel: getWeaponLevel(this.save.weapon),
      lastAttackTime: 0,
      hitFlashUntil: 0,
      invincibleUntil: 0,
      targetId: null,
      path: [],
      isDead: false,
      deathTimer: 0,
      respawnAt: 0,
      spawnX: startPt.x,
      spawnY: startPt.y,
    };

    this.coop = new QuestCoopNetwork({
      onPeerState: (state) => this.handlePeerState(state),
      onPeerAttack: (slotKey, dmg, attackerId, attackerName) =>
        this.handlePeerAttack(slotKey, dmg, attackerId, attackerName),
      onPeerWave: (peerId, text) => this.handlePeerWave(peerId, text),
      onPeerChat: (senderId, senderName, text, timestamp) =>
        this.handlePeerChat(senderId, senderName, text, timestamp),
      onPeerLeave: (peerId) => this.handlePeerLeave(peerId),
      onPeerHello: () => {
        const now = Date.now();
        if (this.started && this.player && now - this.lastPeerHelloReplyAt >= 1500) {
          this.lastPeerHelloReplyAt = now;
          this.broadcastSelfState(true);
        }
      },
      onPkChallenge: (duelId, challengerPeerId, challengerName, challengerStageId) =>
        this.handlePkChallenge(duelId, challengerPeerId, challengerName, challengerStageId),
      onPkAccept: (duelId, acceptorPeerId, acceptorName, acceptorStageId, x, y) =>
        this.handlePkAccept(duelId, acceptorPeerId, acceptorName, acceptorStageId, x, y),
      onPkDecline: (duelId, declinerPeerId, declinerName, reason) =>
        this.handlePkDecline(duelId, declinerPeerId, declinerName, reason),
      onPkHit: (duelId, attackerPeerId, damage, attackerName) =>
        this.handlePkHit(duelId, attackerPeerId, damage, attackerName),
      onPkFinish: (duelId, winnerPeerId, winnerName, loserPeerId, loserName) =>
        this.handlePkFinish(duelId, winnerPeerId, winnerName, loserPeerId, loserName),
      onRankUpdate: (entry) => {
        recordEpisodeRankEntry({
          id: `ws_${entry.senderId}_${entry.episode}_${entry.clearedAt}`,
          episode: entry.episode,
          playerName: entry.playerName,
          heroId: entry.heroId,
          score: entry.score,
          level: entry.level,
          clearedAt: entry.clearedAt,
          isSelf: false,
        });
        this.emitHud();
      },
      onRaidBossHit: (raidId, damage, bossHp, _attackerId, attackerName) =>
        this.handleRemoteRaidBossHit(raidId, damage, bossHp, attackerName),
      onRaidBossSync: (raidId, bossHp, _maxHp, x, y) =>
        this.handleRemoteRaidBossSync(raidId, bossHp, x, y),
      onTransportChange: (state) => {
        this.coopTransport = state;
        if (state === 'LIVE_GLOBAL' && this.started && this.player) {
          this.broadcastSelfState(true);
        }
        if (this.player) {
          this.emitHud();
        }
      },
    });
    this.coop.connect();
    this.coopTransport = this.coop.getTransportState();

    this.initOpenWorldEntities();
    this.syncCompanions(false);
    this.loadStage(this.save.currentStage, false, false);
  }

  private get allMobs(): CharacterActor[] {
    return [...this.questMobs, ...this.eliteMobs, ...this.roamingMobs];
  }

  private forEachMob(fn: (mob: CharacterActor) => void): void {
    for (let i = 0; i < this.questMobs.length; i++) fn(this.questMobs[i]);
    for (let i = 0; i < this.eliteMobs.length; i++) fn(this.eliteMobs[i]);
    for (let i = 0; i < this.roamingMobs.length; i++) fn(this.roamingMobs[i]);
  }

  private getXpToNextLevel(lvl: number): number {
    return getQuestXpToNextLevel(lvl);
  }

  private getReincarnationMobScaling(): {
    hpMult: number;
    atkMult: number;
    atkFlat: number;
    armorAdd: number;
    cooldownMult: number;
  } {
    const reinc = Math.max(0, this.save.reincarnation || 0);
    if (reinc === 0) {
      return {
        hpMult: 0.92,
        atkMult: 0.95,
        atkFlat: 0,
        armorAdd: 0,
        cooldownMult: 1.0,
      };
    }
    if (reinc === 1) {
      return {
        hpMult: 10,
        atkMult: 2.6,
        atkFlat: 14,
        armorAdd: 6,
        cooldownMult: 0.92,
      };
    }
    return {
      hpMult: Math.round(35 * Math.pow(2.6, reinc - 2)),
      atkMult: Number((5.2 * Math.pow(1.85, reinc - 2)).toFixed(2)),
      atkFlat: Math.round(reinc * 18),
      armorAdd: reinc * 8,
      cooldownMult: Math.max(0.58, 1 - reinc * 0.08),
    };
  }

  private invalidateHeroStatsCache(): void {
    this.heroStatsDirty = true;
  }

  private getHeroTotalStats(now = Date.now()): ComputedHeroStats {
    const siegeActive = Boolean(this.save.siegeBuffUntil && this.save.siegeBuffUntil > now);
    if (
      !this.heroStatsDirty &&
      this.cachedHeroStats &&
      siegeActive === this.cachedHeroStatsSiegeActive &&
      now - this.cachedHeroStatsAt < 500
    ) {
      return this.cachedHeroStats;
    }
    this.cachedHeroStats = computeHeroTotalStats(this.save);
    this.cachedHeroStatsAt = now;
    this.cachedHeroStatsSiegeActive = siegeActive;
    this.heroStatsDirty = false;
    return this.cachedHeroStats;
  }

  private computePlayerAttackBonus(): number {
    const stats = this.getHeroTotalStats();
    const lvlBonus = Math.floor((Math.max(1, this.save.level || 1) - 1) * 1.5);
    const gearAtkBonus = Math.max(0, Math.round((stats.attackPower - 24) * 0.45));
    return this.relicBonuses.atkBonus + lvlBonus + gearAtkBonus;
  }

  private computePlayerMaxHp(armorLevel: number): number {
    const stats = this.getHeroTotalStats();
    this.maxMp = stats.maxMp;
    this.mp = Math.min(this.maxMp, this.mp);
    return Math.max(80, Math.round(stats.maxHp + armorLevel * 12));
  }

  private grantXp(amount: number, now: number): void {
    const stats = this.getHeroTotalStats(now);
    const expMult = 1 + stats.expGain / 100;
    const gain = Math.max(1, Math.round(amount * expMult));
    this.save.xp = (this.save.xp || 0) + gain;
    this.save.level = Math.max(1, this.save.level || 1);
    let leveledUp = false;
    while (this.save.xp >= this.getXpToNextLevel(this.save.level)) {
      this.save.xp -= this.getXpToNextLevel(this.save.level);
      this.save.level += 1;
      leveledUp = true;
    }
    if (leveledUp) {
      this.invalidateHeroStatsCache();
      this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.35));
      this.mp = Math.min(this.maxMp, this.mp + Math.round(this.maxMp * 0.4));
      this.save.hp = this.player.hp;
      this.audio.play('achievement');
      this.pushFloatingText(
        this.player.x + 8,
        this.player.y - 14,
        `LEVEL UP! Lv.${this.save.level}`,
        '#fde047',
        now,
      );
      const heroDisplayName = this.getActiveHeroDisplayName();
      this.showToast(
        this.lang === 'ko'
          ? `${heroDisplayName} 레벨 업! Lv.${this.save.level}`
          : `${heroDisplayName} Level Up! Lv.${this.save.level}`,
      );
    }
  }

  private nextId(prefix: string): string {
    this.idCounter += 1;
    return `${prefix}-${this.idCounter}`;
  }

  private getBlessings(): PlayerBlessings {
    if (!this.save.blessings) {
      this.save.blessings = { atkSpeedBonus: 0, moveSpeedBonus: 0, bonusMaxHp: 0, dmgReductionPct: 0 };
    }
    return this.save.blessings;
  }

  // =========================================================================
  // Open-World Regions, Gates, World Chests & Field Elites
  // =========================================================================

  private isGateUnlocked(_gate: WorldGateDef): boolean {
    // GTA5-style seamless open world: all continental gates are permanently unlocked
    return true;
  }

  private refreshGateCollisions(): void {
    this.gateBlockedSet.clear();
  }

  private isBlockedByHubBuilding(x: number, y: number): boolean {
    const facs = this.assets.world.hubFacilities;
    if (facs && facs.length > 0) {
      for (let i = 0; i < facs.length; i++) {
        const f = facs[i];
        // Allow standing directly on the doorway entry tile
        if (x === f.doorX && y === f.doorY) continue;
        // Block entire roof & wall footprint (width ~7 tiles, top y to doorY - 1)
        if (x >= f.x && x <= f.x + 6 && y >= f.y && y <= f.doorY - 1) {
          return true;
        }
      }
    }
    // Block the 4 Elwin southern beach town-management buildings (마을 회관, 서리 광산, 엘윈 농장, 항구 교역소)
    if (
      (x >= 133 && x <= 137 && y >= 212 && y <= 216) || // town-hall
      (x >= 143 && x <= 147 && y >= 213 && y <= 217) || // frost-mine
      (x >= 150 && x <= 154 && y >= 213 && y <= 217) || // elwin-farm
      (x >= 157 && x <= 161 && y >= 216 && y <= 220)    // harbor-trade (waterfront)
    ) {
      return true;
    }
    return false;
  }

  public isWalkable(x: number, y: number): boolean {
    if (this.worldMode === 'elwin_hub') return isElwinHubTileWalkable(x, y);
    if (this.worldMode === 'tavern_interior') return isTavernTileWalkable(x, y);
    if (this.worldMode === 'library_interior') return isLibraryTileWalkable(x, y);
    if (x < 0 || y < 0 || x >= this.worldWidth || y >= this.worldHeight) return false;
    if (this.activeVehicle === 'paraglider') {
      return x >= 2 && y >= 2 && x <= this.worldWidth - 3 && y <= this.worldHeight - 3;
    }
    if (this.activeVehicle === 'ship') {
      return isShipNavigableTile(this.assets.world, this.collisionGrid, x, y);
    }
    const idx = y * this.worldWidth + x;
    return this.collisionGrid[idx] === 0 && !this.gateBlockedSet.has(idx) && !this.isBlockedByHubBuilding(x, y);
  }

  private findNearestWalkableTile(
    targetX: number,
    targetY: number,
    occupied: Array<{ x: number; y: number }> = [],
    regionId?: number,
  ): { x: number; y: number } {
    const reg =
      regionId !== undefined
        ? this.assets.world.regions.find((r) => r.id === regionId)
        : undefined;
    const minX = reg ? reg.x : 1;
    const maxX = reg ? reg.x + reg.w - 1 : this.width - 2;
    const minY = reg ? reg.y : 1;
    const maxY = reg ? reg.y + reg.h - 1 : this.height - 2;

    const occSet = new Set(occupied.map((p) => `${p.x},${p.y}`));
    const clampX = Math.max(minX, Math.min(maxX, Math.round(targetX)));
    const clampY = Math.max(minY, Math.min(maxY, Math.round(targetY)));
    if (this.isWalkable(clampX, clampY) && !occSet.has(`${clampX},${clampY}`)) {
      return { x: clampX, y: clampY };
    }
    const maxSteps = reg ? 3000 : 1200;
    const visited = new Set<number>([clampY * this.width + clampX]);
    const queue: Array<{ x: number; y: number }> = [{ x: clampX, y: clampY }];
    let steps = 0;
    while (queue.length > 0 && steps < maxSteps) {
      const cur = queue.shift()!;
      steps += 1;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (nx < minX || ny < minY || nx > maxX || ny > maxY) continue;
        const key = ny * this.width + nx;
        if (visited.has(key)) continue;
        visited.add(key);
        if (this.isWalkable(nx, ny) && !occSet.has(`${nx},${ny}`)) {
          return { x: nx, y: ny };
        }
        queue.push({ x: nx, y: ny });
      }
    }
    if (reg) {
      const wp = this.assets.world.waypoints.find((w) => w.regionId === reg.id);
      if (wp && this.isWalkable(wp.x, wp.y)) {
        return { x: wp.x, y: wp.y };
      }
    }
    return { x: clampX, y: clampY };
  }

  private getRegionAt(gx: number, gy: number): WorldRegionDef {
    for (const reg of this.assets.world.regions) {
      if (gx >= reg.x && gx < reg.x + reg.w && gy >= reg.y && gy < reg.y + reg.h) {
        return reg;
      }
    }
    // Nearest region fallback (when standing on a bridge/gate)
    let best = this.assets.world.regions[0];
    let bestDist = Infinity;
    for (const reg of this.assets.world.regions) {
      const cx = reg.x + reg.w / 2;
      const cy = reg.y + reg.h / 2;
      const d = Math.hypot(gx - cx, gy - cy);
      if (d < bestDist) {
        bestDist = d;
        best = reg;
      }
    }
    return best;
  }

  private updateCurrentRegion(): void {
    const reg = this.getRegionAt(this.player.gridX, this.player.gridY);
    if (reg.id !== this.currentRegionId) {
      this.currentRegionId = reg.id;
      this.lastZone = reg.zone;
      this.audio.setZone(reg.zone);
      this.player.spawnX = reg.x + Math.floor(reg.w / 2);
      this.player.spawnY = reg.y + Math.floor(reg.h / 2);
      if (this.started || reg.id !== 0) {
        const regionKeys = [
          ...this.ambientNpcs.filter((a) => a.regionId === reg.id).map((a) => a.spriteId),
          ...this.roamingMobs.filter((m) => m.regionId === reg.id).map((m) => m.spriteId),
          ...this.eliteMobs.filter((m) => m.regionId === reg.id).map((m) => m.spriteId),
        ];
        if (regionKeys.length > 0) {
          void ensureQuestSpriteSheets(this.assets, regionKeys);
        }
        void ensureVehicleAssetsLoaded(this.assets);
        void ensureLandmarkAssetsLoaded(this.assets);
      }
      if (this.worldRaid && this.worldRaid.status === 'active' && this.worldRaid.def.regionId === reg.id) {
        void ensureWorldRaidAssetsLoaded(this.assets, this.worldRaid.bossKind);
      }
      if (this.started && !this.isPlayerInBaseVillage()) {
        const name = this.lang === 'ko' ? reg.nameKo : reg.nameEn;
        this.showToast(name);
      }
    }
    if (this.activeVehicle === 'ship') {
      const nearLand = this.findAdjacentLandTile(this.player.gridX, this.player.gridY, 1);
      if (!nearLand) {
        this.shipLeftShore = true;
      } else if (this.shipLeftShore) {
        this.activeVehicle = 'none';
        this.player.vehicle = 'none';
        this.shipLeftShore = false;
        this.player.gridX = nearLand.x;
        this.player.gridY = nearLand.y;
        this.player.x = nearLand.x * TILE_SIZE;
        this.player.y = nearLand.y * TILE_SIZE;
        this.player.path = [];
        this.resetTrailAroundPlayer();
        this.showToast(
          this.lang === 'ko'
            ? '해안에 도착해 배에서 내렸습니다!'
            : 'Reached shore — disembarked from ship!',
        );
        this.broadcastSelfState(true);
        this.emitHud();
        return;
      }
    }
    if (this.activeVehicle !== 'none' && this.isIndoorTile(this.player.gridX, this.player.gridY)) {
      this.activeVehicle = 'none';
      this.player.vehicle = 'none';
      this.broadcastSelfState(true);
    }
    const nowInBase = this.isPlayerInBaseVillage();
    if (nowInBase !== this.lastInBaseVillage) {
      this.lastInBaseVillage = nowInBase;
      this.emitHud();
    }
  }

  private findAdjacentLandTile(gx: number, gy: number, radius = 1): { x: number; y: number } | null {
    // Prefer 4-directional orthogonal shore tiles first, then diagonals, then outer ring up to radius
    for (let r = 1; r <= radius; r++) {
      const dirs: Array<[number, number]> = [
        [0, -r],
        [0, r],
        [-r, 0],
        [r, 0],
      ];
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) === r && dx !== 0 && dy !== 0) {
            dirs.push([dx, dy]);
          }
        }
      }
      for (const [dx, dy] of dirs) {
        const nx = gx + dx;
        const ny = gy + dy;
        if (
          nx >= 2 &&
          ny >= 2 &&
          nx < this.worldWidth - 2 &&
          ny < this.worldHeight - 2 &&
          this.isLandWalkable(nx, ny) &&
          !isWaterTile(this.assets.world, nx, ny)
        ) {
          return { x: nx, y: ny };
        }
      }
    }
    return null;
  }

  private initOpenWorldEntities(): void {
    const openedSet = new Set(this.save.openedChests || []);
    const defeatedSet = new Set(this.save.defeatedElites || []);

    this.chests = this.assets.world.worldChests.map((wc) => ({
      id: wc.id,
      worldChestId: wc.id,
      regionId: wc.regionId,
      gridX: wc.x,
      gridY: wc.y,
      items: wc.items,
      opened: openedSet.has(wc.id),
      respawnAt: null,
    }));

    this.eliteMobs = [];
    const rScale = this.getReincarnationMobScaling();
    for (const fe of this.assets.world.fieldElites) {
      if (defeatedSet.has(fe.id)) continue;
      const props = MOB_PROPERTIES[fe.mobKind] || MOB_PROPERTIES.crimsonraider;
      const hp = Math.round(props.hp * 1.75 * rScale.hpMult);
      const pos = this.findNearestWalkableTile(fe.x, fe.y);
      this.eliteMobs.push({
        id: `elite-${fe.id}`,
        kind: 'mob',
        name: this.lang === 'ko' ? fe.nameKo : fe.nameEn,
        spriteId: fe.mobKind,
        mobKind: fe.mobKind,
        gridX: pos.x,
        gridY: pos.y,
        x: pos.x * TILE_SIZE,
        y: pos.y * TILE_SIZE,
        orientation: 'down',
        animState: 'idle',
        animFrame: 0,
        animTimer: Math.random() * 400,
        hp,
        maxHp: hp,
        armorLevel: props.armor + 1 + rScale.armorAdd,
        weaponLevel: Math.max(2, Math.round((props.weapon + 1) * rScale.atkMult + rScale.atkFlat)),
        lastAttackTime: 0,
        hitFlashUntil: 0,
        invincibleUntil: 0,
        targetId: null,
        path: [],
        isDead: false,
        deathTimer: 0,
        respawnAt: 0,
        spawnX: pos.x,
        spawnY: pos.y,
        aggroRange: 6,
        isFieldElite: true,
        eliteId: fe.id,
        eliteQuoteKo: fe.quoteKo,
        eliteQuoteEn: fe.quoteEn,
        lastQuoteAt: 0,
        regionId: fe.regionId,
        mobSlotKey: fe.id,
        spawnGraceUntil: Date.now() + 500,
      });
    }

    this.roamingMobs = [];
    for (const rm of this.assets.world.roamingMobs || []) {
      const props = MOB_PROPERTIES[rm.mobKind] || MOB_PROPERTIES.crimsonraider;
      const pos = this.findNearestWalkableTile(rm.x, rm.y);
      this.roamingMobs.push({
        id: rm.id,
        kind: 'mob',
        name: (MOB_LABELS[rm.mobKind] || MOB_LABELS.crimsonraider)[this.lang],
        spriteId: rm.mobKind,
        mobKind: rm.mobKind,
        gridX: pos.x,
        gridY: pos.y,
        x: pos.x * TILE_SIZE,
        y: pos.y * TILE_SIZE,
        orientation: 'down',
        animState: 'idle',
        animFrame: 0,
        animTimer: Math.random() * 400,
        hp: Math.round(props.hp * 1.15 * rScale.hpMult),
        maxHp: Math.round(props.hp * 1.15 * rScale.hpMult),
        armorLevel: props.armor + rScale.armorAdd,
        weaponLevel: Math.max(1, Math.round(props.weapon * rScale.atkMult + rScale.atkFlat)),
        lastAttackTime: 0,
        hitFlashUntil: 0,
        invincibleUntil: 0,
        targetId: null,
        path: [],
        isDead: false,
        deathTimer: 0,
        respawnAt: 0,
        spawnX: pos.x,
        spawnY: pos.y,
        aggroRange: rm.regionId === 0 ? 3 : 4,
        isRoamingMob: true,
        roamWaitUntil: Date.now() + randomInt(1000, 4500),
        regionId: rm.regionId,
        mobSlotKey: rm.id,
        spawnGraceUntil: Date.now() + 500,
      });
    }

    this.ambientNpcs = [];
    for (const amb of WORLD_AMBIENT_NPCS) {
      const pos = this.findNearestWalkableTile(amb.x, amb.y, [], amb.regionId);
      this.ambientNpcs.push({
        id: amb.id,
        kind: 'npc',
        name: this.lang === 'ko' ? amb.nameKo : amb.nameEn,
        spriteId: amb.spriteOverride ?? amb.spriteId,
        npcKind: amb.spriteId,
        gridX: pos.x,
        gridY: pos.y,
        x: pos.x * TILE_SIZE,
        y: pos.y * TILE_SIZE,
        orientation: 'down',
        animState: 'idle',
        animFrame: 0,
        animTimer: 0,
        hp: 9999,
        maxHp: 9999,
        armorLevel: 99,
        weaponLevel: 0,
        lastAttackTime: 0,
        hitFlashUntil: 0,
        invincibleUntil: 0,
        targetId: null,
        path: [],
        isDead: false,
        deathTimer: 0,
        respawnAt: 0,
        spawnX: pos.x,
        spawnY: pos.y,
        talkIndex: 0,
        isAmbientNpc: true,
        ambientNpcId: amb.id,
        ambientNpcDef: amb,
        artId:
          this.assets.sheets.has(amb.spriteOverride ?? amb.spriteId) ||
          this.assets.hdSheetKeys.has(amb.spriteOverride ?? amb.spriteId)
            ? undefined
            : amb.portraitUrl
              ? this.assets.actorPortraits[amb.portraitUrl]
              : undefined,
        regionId: amb.regionId,
      });
    }
  }

  // =========================================================================
  // Companions (1-Column Follow Chain: Kadan -> Celia -> Ignis -> Grimli)
  // =========================================================================

  private shouldGrimliAppear(now: number): boolean {
    if (this.debugUnlockAllCompanions) return true;
    if (this.currentStageDef.episode < 4 || this.player.isDead) return false;

    const bossAlive = this.questMobs.some((m) => !m.isDead && m.isStageBoss);
    const eliteEngaged = this.eliteMobs.some(
      (m) => !m.isDead && manhattan(m.gridX, m.gridY, this.player.gridX, this.player.gridY) <= 5,
    );
    const lowHpInBattle =
      this.player.hp <= this.player.maxHp * 0.45 &&
      this.allMobs.some(
        (m) => !m.isDead && manhattan(m.gridX, m.gridY, this.player.gridX, this.player.gridY) <= 6,
      );

    if (bossAlive || eliteEngaged || lowHpInBattle) {
      this.grimliAssistUntil = Math.max(this.grimliAssistUntil, now + 12000);
      return true;
    }
    return now < this.grimliAssistUntil;
  }

  private syncCompanions(announceNew: boolean, now = Date.now()): void {
    const strings = getQuestStrings(this.lang);
    const prevOrder = this.companions.map((c) => c.id);
    const prevIds = new Set(prevOrder);
    const activeStageEp = this.currentStageDef?.episode ?? this.save.currentStage;
    const unlockedDefs = COMPANION_ORDER.filter((def) => {
      if (this.debugUnlockAllCompanions) return true;
      if (def.onDemandOnly) return this.shouldGrimliAppear(now);
      return activeStageEp >= def.unlockStage;
    });

    const nextList: CompanionActor[] = [];
    for (let i = 0; i < unlockedDefs.length; i++) {
      const def = unlockedDefs[i];
      const existing = this.companions.find((c) => c.id === def.id);
      if (existing) {
        nextList.push(existing);
        continue;
      }
      const offsetPx = (i + 1) * 18;
      const cx = Math.max(TILE_SIZE, this.player.x - offsetPx * (this.player.orientation === 'right' ? 1 : 0));
      const cy = Math.max(TILE_SIZE, this.player.y + (this.player.orientation === 'right' ? 0 : offsetPx * 0.6));
      const comp: CompanionActor = {
        id: def.id,
        nameKo: def.nameKo,
        nameEn: def.nameEn,
        spriteId: def.spriteId,
        weaponId: def.weaponId,
        x: cx,
        y: cy,
        gridX: Math.round(cx / TILE_SIZE),
        gridY: Math.round(cy / TILE_SIZE),
        orientation: this.player.orientation,
        animState: 'idle',
        animFrame: 0,
        animTimer: i * 100,
        lastSkillAt: 0,
        skillCooldownMs: def.cooldownMs,
        skillVfx: def.skillVfx,
        atkBonus: def.atkBonus,
      };
      nextList.push(comp);
      if (announceNew && !prevIds.has(def.id)) {
        if (def.id === 'grimli') {
          this.showToast(strings.grimliArrivedToast);
          this.pushBubble(this.player.id, strings.grimliArrivedBubble, now, 2800);
        } else {
          const cName = this.lang === 'ko' ? def.nameKo : def.nameEn;
          this.showToast(strings.companionJoinedToast.replace('{name}', cName));
        }
        this.audio.playPlink('companion_join', 0.65);
      }
    }

    const nextIds = new Set(nextList.map((c) => c.id));
    if (prevIds.has('grimli') && !nextIds.has('grimli')) {
      this.grimliAssistUntil = 0;
      if (announceNew) {
        this.showToast(strings.grimliDepartedToast);
      }
    }

    this.companions = nextList;
    if (nextList.length > 0) {
      void ensureQuestSpriteSheets(
        this.assets,
        nextList.map((c) => c.spriteId),
      );
    }
    const changed =
      prevOrder.length !== nextList.length || nextList.some((c, idx) => c.id !== prevOrder[idx]);
    if (changed && announceNew) {
      this.emitHud();
    }
  }

  private resetTrailAroundPlayer(): void {
    this.kadanTrail = [];
    for (let i = 0; i <= 40; i++) {
      this.kadanTrail.push({
        x: this.player.x,
        y: this.player.y + i * 2,
        orientation: 'up',
      });
    }
    for (let i = 0; i < this.companions.length; i++) {
      const c = this.companions[i];
      c.x = this.player.x;
      c.y = Math.min((this.height - 2) * TILE_SIZE, this.player.y + (i + 1) * 18);
      c.gridX = Math.round(c.x / TILE_SIZE);
      c.gridY = Math.round(c.y / TILE_SIZE);
      c.orientation = this.player.orientation;
      c.facingLeft = this.player.facingLeft;
      c.animState = 'idle';
    }
  }

  private recordPlayerTrail(): void {
    const head = this.kadanTrail[0];
    if (!head || Math.hypot(this.player.x - head.x, this.player.y - head.y) >= 2) {
      this.kadanTrail.unshift({
        x: this.player.x,
        y: this.player.y,
        orientation: this.player.orientation,
      });
      if (this.kadanTrail.length > 260) {
        this.kadanTrail.length = 260;
      }
    }
  }

  private sampleTrailAtDistance(targetDistPx: number): TrailSample {
    if (this.kadanTrail.length === 0) {
      return { x: this.player.x, y: this.player.y + targetDistPx, orientation: this.player.orientation };
    }
    let acc = 0;
    for (let i = 0; i < this.kadanTrail.length - 1; i++) {
      const a = this.kadanTrail[i];
      const b = this.kadanTrail[i + 1];
      const seg = Math.hypot(b.x - a.x, b.y - a.y);
      if (acc + seg >= targetDistPx && seg > 0.001) {
        const t = (targetDistPx - acc) / seg;
        return {
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          orientation: a.orientation,
        };
      }
      acc += seg;
    }
    return this.kadanTrail[this.kadanTrail.length - 1];
  }

  private updateCompanions(dt: number, now: number): void {
    this.syncCompanions(true, now);
    if (this.companions.length === 0) return;

    // 1. Smooth anti-flicker leader-follower chain: Kadan -> Celia -> Ignis -> Grimli
    const followGapPx = 19;
    const startMoveDist = followGapPx + 7.5;
    const stopMoveDist = followGapPx + 1.5;
    const speedBonus = 1 + this.getBlessings().moveSpeedBonus + this.relicBonuses.speedBonus;
    const maxFollowStep = 6.4 * speedBonus * TILE_SIZE * dt;
    for (let i = 0; i < this.companions.length; i++) {
      const comp = this.companions[i];
      const leader = i === 0 ? this.player : this.companions[i - 1];
      const dx = leader.x - comp.x;
      const dy = leader.y - comp.y;
      const dist = Math.hypot(dx, dy);
      const isCurrentlyWalking = comp.animState === 'walk';
      const holdUntil = this.companionWalkHoldUntil.get(comp.id) ?? 0;
      const shouldStep = isCurrentlyWalking ? dist > stopMoveDist : dist > startMoveDist;

      if (shouldStep) {
        const desiredStep = Math.max(0, dist - followGapPx);
        const smoothPull = Math.min(desiredStep, maxFollowStep, Math.max(18 * dt, desiredStep * Math.min(1, dt * 11)));
        comp.x += (dx / dist) * smoothPull;
        comp.y += (dy / dist) * smoothPull;
        comp.gridX = Math.round(comp.x / TILE_SIZE);
        comp.gridY = Math.round(comp.y / TILE_SIZE);
        if (Math.abs(dx) > 4.5 || Math.abs(dy) > 4.5) {
          updateActorFacingFromDelta(comp, dx, dy);
        }
        if (comp.animState !== 'atk') comp.animState = 'walk';
        this.companionWalkHoldUntil.set(comp.id, now + 240);
      } else {
        if (comp.animState === 'walk' && now >= holdUntil) {
          comp.animState = 'idle';
          comp.orientation = leader.orientation;
          comp.facingLeft = leader.facingLeft;
        }
      }
    }

    // 2. Combat skill support — only attack when Kadan is actively engaged in combat
    if (this.player.isDead) return;
    const playerEngaged =
      Boolean(this.player.targetId) ||
      this.allMobs.some(
        (m) =>
          !m.isDead &&
          m.targetId === this.player.id &&
          manhattan(m.gridX, m.gridY, this.player.gridX, this.player.gridY) <= 3,
      );
    if (!playerEngaged) return;

    const candidates = this.allMobs.filter(
      (m) =>
        !m.isDead &&
        (m.id === this.player.targetId ||
          (m.targetId === this.player.id &&
            manhattan(m.gridX, m.gridY, this.player.gridX, this.player.gridY) <= 4) ||
          (!m.isFieldElite && manhattan(m.gridX, m.gridY, this.player.gridX, this.player.gridY) <= 4)),
    );
    if (candidates.length === 0) return;

    candidates.sort(
      (a, b) =>
        manhattan(a.gridX, a.gridY, this.player.gridX, this.player.gridY) -
        manhattan(b.gridX, b.gridY, this.player.gridX, this.player.gridY),
    );
    const primaryTarget = candidates[0];

    for (const comp of this.companions) {
      if (now - comp.lastSkillAt < comp.skillCooldownMs) continue;
      const def = COMPANION_ORDER.find((d) => d.id === comp.id)!;
      comp.lastSkillAt = now;
      updateActorFacingFromDelta(comp, primaryTarget.x - comp.x, primaryTarget.y - comp.y);
      comp.animState = 'atk';
      comp.animFrame = 0;
      comp.animTimer = 0;

      // Spawn patch-gg/pixelfx skill VFX + CC0 plinkfx sound
      this.pushPixelFx(comp.skillVfx, primaryTarget.x + 8, primaryTarget.y + 8, 480, 'vfx', now);
      this.audio.playPlink(comp.skillVfx, 0.55);

      const baseDmg = Math.max(
        3,
        Math.round(
          calcDamage(this.player.weaponLevel, primaryTarget.armorLevel, this.computePlayerAttackBonus()) * 0.55,
        ) + comp.atkBonus,
      );

      if (comp.id === 'ignis') {
        // Ignis flame splashes nearby foes within 2 tiles of primaryTarget
        const splashTargets = candidates.filter(
          (m) => manhattan(m.gridX, m.gridY, primaryTarget.gridX, primaryTarget.gridY) <= 2,
        );
        for (const st of splashTargets) {
          this.applyCompanionDamage(st, baseDmg, def.color, now);
        }
      } else {
        this.applyCompanionDamage(primaryTarget, baseDmg, def.color, now);
      }
    }
  }

  private applyCompanionDamage(target: CharacterActor, _dmg: number, _color: string, _now: number): void {
    // Field mobs and stage bosses do not have field HP and cannot be killed outside Arena encounters
    if (target.isDead || target.kind === 'mob') return;
  }

  // =========================================================================
  // Stage / Quest Initialization & Wave Spawning (Open-World Non-Isolated)
  // =========================================================================

  private getActiveHeroDisplayName(): string {
    return this.getPlayerDisplayNameForStage(this.currentStageDef?.episode ?? this.save.currentStage ?? 1);
  }

  private getPlayerArtForStage(episode: number): string | undefined {
    const heroId = this.save.selectedHero || 'kadan';
    if (heroId === 'kadan' && this.cachedKadanSkin === 'alexander') {
      return 'aleksandar';
    }
    if (episode === 1) return 'aleksandar';
    if (episode === 2) return 'hercul_spar';
    if (episode === 3) return 'gawain';
    const heroDef = getQuestHeroDef(heroId);
    return heroDef.spriteOverride;
  }

  public refreshKadanSkin(): void {
    this.cachedKadanSkin = getEquippedKadanSkin();
    this.player.artId = this.getPlayerArtForStage(this.currentStageDef.episode);
    if (this.player.artId) {
      void ensureQuestSpriteSheets(this.assets, [this.player.artId]);
    }
    this.emitHud();
  }

  private getPlayerDisplayNameForStage(_episode: number): string {
    const saved = (this.save.playerName || '').trim();
    if (!saved || saved === 'Kadan' || saved === '카단') {
      return this.lang === 'ko' ? '카단' : 'Kadan';
    }
    return saved;
  }

  public setPlayerName(newName: string): string | null {
    const cleanName = newName.trim().slice(0, 16);
    if (!cleanName) return null;
    this.save.playerName = cleanName;
    this.player.name = this.getPlayerDisplayNameForStage(this.currentStageDef.episode);
    this.persistSave(true);
    this.broadcastSelfState(true);
    this.emitHud();
    this.showToast(
      this.lang === 'ko'
        ? `닉네임이 "${this.player.name}"(으)로 변경되었습니다.`
        : `Nickname updated to "${this.player.name}".`,
    );
    return this.player.name;
  }

  private collectStageSpriteKeys(stage: StoryStageDef): string[] {
    const keys = new Set<string>();
    const playerArt = this.getPlayerArtForStage(stage.episode);
    if (playerArt) keys.add(playerArt);
    if (stage.npc) {
      keys.add(stage.npc.spriteOverride ?? stage.npc.spriteId);
    }
    for (const c of this.companions) {
      keys.add(c.spriteId);
    }
    for (const wave of stage.waves) {
      for (const m of wave.mobs) {
        keys.add(m.spriteOverride ?? m.kind);
      }
    }
    return Array.from(keys);
  }

  public getCurrentSceneSpriteKeys(): string[] {
    const keys = new Set<string>(this.collectStageSpriteKeys(this.currentStageDef));
    if (this.player.artId) keys.add(this.player.artId);
    for (const c of this.companions) {
      if (c.spriteId) keys.add(c.spriteId);
    }
    for (const n of this.npcs) {
      if (n.artId || n.spriteId) keys.add(n.artId ?? n.spriteId);
    }
    for (const amb of this.ambientNpcs) {
      if (amb.regionId === this.currentRegionId && (amb.artId || amb.spriteId)) {
        keys.add(amb.artId ?? amb.spriteId);
      }
    }
    for (const m of this.questMobs) {
      if (m.artId || m.spriteId) keys.add(m.artId ?? m.spriteId);
    }
    for (const rm of this.roamingMobs) {
      if (rm.regionId === this.currentRegionId && (rm.artId || rm.spriteId)) {
        keys.add(rm.artId ?? rm.spriteId);
      }
    }
    return Array.from(keys);
  }

  public loadStage(episode: number, persist = true, teleportPlayer = true): void {
    const safeEp = Math.max(1, Math.min(40, Math.floor(episode || 1)));
    this.worldMode = 'field';
    this.width = this.worldWidth;
    this.height = this.worldHeight;
    const stage = getStoryStage(safeEp);
    void ensureQuestSpriteSheets(this.assets, this.collectStageSpriteKeys(stage));
    this.currentStageDef = stage;
    this.save.currentStage = safeEp;
    this.player.name = this.getPlayerDisplayNameForStage(safeEp);
    this.player.artId = this.getPlayerArtForStage(safeEp);
    this.grimliAssistUntil = 0;
    this.syncCompanions(persist);
    this.currentWaveIndex = 0;
    this.stageCleared = false;
    this.storyNpcTalked = false;
    this.stageClearBanner = null;
    this.bossCutin = null;
    this.bossCutinTimer = 0;
    this.bossTriggeredPhases.clear();
    this.pendingStageClearAt = 0;
    this.lastBossDefeatInfo = null;
    this.activeChoice = null;
    this.pendingLootChoice = null;
    this.activeNpcId = null;
    this.pendingChestTargetId = null;
    this.pendingLootTargetId = null;
    this.pendingNpcTargetId = null;
    this.questMobs = [];
    this.npcs = [];
    this.floatingTexts = [];
    this.bubbles = [];

    if (teleportPlayer) {
      const playerSpawn = this.findNearestWalkableTile(
        stage.worldPos.x,
        stage.worldPos.y + 3,
        [],
        stage.regionId,
      );
      this.player.gridX = playerSpawn.x;
      this.player.gridY = playerSpawn.y;
      this.player.x = playerSpawn.x * TILE_SIZE;
      this.player.y = playerSpawn.y * TILE_SIZE;
      this.player.spawnX = playerSpawn.x;
      this.player.spawnY = playerSpawn.y;
      this.player.path = [];
      this.player.targetId = null;
      this.player.isDead = false;
      this.player.isDyingAnim = false;
      this.player.animState = 'idle';
      this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
      this.player.hp = this.player.maxHp;
      this.lastAutoPos = { x: playerSpawn.x, y: playerSpawn.y, since: Date.now() };
      this.resetTrailAroundPlayer();
      this.centerCameraImmediate();
    }

    // Spawn Episode 0 Scarecrow Instructor NPC cleanly to the left-south of EP 1 starting area (avoid overlapping Boss Artus)
    if (safeEp === 1) {
      const scPos = this.findNearestWalkableTile(
        this.player.gridX - 2,
        this.player.gridY + 1,
        [{ x: this.player.gridX, y: this.player.gridY }],
        stage.regionId,
      );
      this.npcs.push({
        id: 'ep0_scarecrow_npc',
        kind: 'npc',
        spriteId: 'scarecrow',
        artId: 'scarecrow',
        name: this.lang === 'ko' ? '허수아비 교관' : 'Scarecrow Guide',
        gridX: scPos.x,
        gridY: scPos.y,
        x: scPos.x * TILE_SIZE,
        y: scPos.y * TILE_SIZE,
        spawnX: scPos.x,
        spawnY: scPos.y,
        hp: 999,
        maxHp: 999,
        armorLevel: 0,
        weaponLevel: 0,
        lastAttackTime: 0,
        hitFlashUntil: 0,
        invincibleUntil: 0,
        orientation: 'left',
        animState: 'idle',
        animFrame: 0,
        animTimer: 0,
        path: [],
        targetId: null,
        isDead: false,
        deathTimer: 0,
        respawnAt: 0,
        isDyingAnim: false,
        talkIndex: 0,
      });
    }

    this.updateCurrentRegion();
    // Spawn the Episode Boss wave directly on the field (Boss displays `!` quest & starts dialogue on approach)
    const bossWaveIdx = Math.max(0, stage.waves.length - 1);
    this.spawnWave(bossWaveIdx);
    this.spawnStageAiPlayers(stage);
    this.followAllyId = null;

    this.coop.joinStage(safeEp);
    this.broadcastSelfState(true);

    if (persist) {
      this.persistSave(true);
    }
    this.emitHud();
  }

  private spawnWave(waveIdx: number): void {
    const stage = this.currentStageDef;
    const wave = stage.waves[waveIdx];
    if (!wave) return;

    this.currentWaveIndex = waveIdx;
    this.bossTriggeredPhases.clear();
    this.questMobs = [];
    const occupied: Array<{ x: number; y: number }> = [
      { x: this.player.gridX, y: this.player.gridY },
      ...this.npcs.map((n) => ({ x: n.gridX, y: n.gridY })),
      ...this.chests.map((c) => ({ x: c.gridX, y: c.gridY })),
    ];

    const wp = stage.worldPos;
    const anchor = this.findNearestWalkableTile(wp.x, wp.y, [], stage.regionId);
    let slotCounter = 0;
    let waveBossSpec: BossCutinBanner | null = null;

    for (const spec of wave.mobs) {
      for (let i = 0; i < spec.count; i++) {
        const angle = (slotCounter * 1.15) % (Math.PI * 2);
        const radius = spec.isBoss ? 4 : 3 + (slotCounter % 4);
        const rawX = Math.round(anchor.x + Math.cos(angle) * radius);
        const rawY = Math.round(anchor.y + Math.sin(angle) * radius);
        let pos = this.findNearestWalkableTile(rawX, rawY, occupied, stage.regionId);
        if (manhattan(pos.x, pos.y, this.player.gridX, this.player.gridY) <= 2) {
          pos = this.findNearestWalkableTile(anchor.x + 4, anchor.y - 4, occupied, stage.regionId);
        }
        occupied.push(pos);

        const props =
          MOB_PROPERTIES[spec.kind] ||
          (spec.isBoss ? MOB_PROPERTIES.boss : MOB_PROPERTIES.crimsonraider);
        const rScale = this.getReincarnationMobScaling();
        const hp = Math.max(20, Math.round(props.hp * (spec.hpMult ?? 1) * rScale.hpMult));
        const atkLvl = Math.max(1, Math.round(props.weapon * (spec.atkMult ?? 1) * rScale.atkMult + rScale.atkFlat));
        const mobName =
          spec.isBoss && spec.nameKo && spec.nameEn
            ? this.lang === 'ko'
              ? spec.nameKo
              : spec.nameEn
            : (MOB_LABELS[spec.kind] || MOB_LABELS.crimsonraider)[this.lang];

        const actor: CharacterActor = {
          id: this.nextId(`mob-${spec.kind}`),
          kind: 'mob',
          name: mobName,
          spriteId: spec.spriteOverride ?? spec.kind,
          mobKind: spec.kind,
          gridX: pos.x,
          gridY: pos.y,
          x: pos.x * TILE_SIZE,
          y: pos.y * TILE_SIZE,
          orientation: 'down',
          animState: 'idle',
          animFrame: 0,
          animTimer: Math.random() * 400,
          hp,
          maxHp: hp,
          armorLevel: props.armor + rScale.armorAdd,
          weaponLevel: atkLvl,
          lastAttackTime: 0,
          hitFlashUntil: 0,
          invincibleUntil: 0,
          targetId: null,
          path: [],
          isDead: false,
          deathTimer: 0,
          respawnAt: 0,
          spawnX: pos.x,
          spawnY: pos.y,
          aggroRange: Math.max(6, props.aggroRange),
          isStageBoss: Boolean(spec.isBoss),
          regionId: stage.regionId,
          mobSlotKey: `ep${stage.episode}_w${waveIdx}_m${slotCounter}`,
          bossCutoutUrl: spec.bossCutoutUrl,
          artId:
            this.assets.sheets.has(spec.spriteOverride ?? spec.kind) ||
            this.assets.hdSheetKeys.has(spec.spriteOverride ?? spec.kind)
              ? undefined
              : spec.isBoss && spec.bossCutoutUrl
                ? this.assets.actorPortraits[spec.bossCutoutUrl]
                : undefined,
          spawnGraceUntil: Date.now() + 400,
        };
        this.questMobs.push(actor);

        if (spec.isBoss && spec.bossCutoutUrl && !waveBossSpec) {
          waveBossSpec = {
            name: mobName,
            title: this.lang === 'ko' ? spec.bossTitleKo || '' : spec.bossTitleEn || '',
            quote: this.lang === 'ko' ? spec.bossQuoteKo || '' : spec.bossQuoteEn || '',
            cutoutUrl: spec.bossCutoutUrl,
            variant: 'intro',
          };
          this.lastBossDefeatInfo = {
            name: mobName,
            cutoutUrl: spec.bossCutoutUrl,
          };
        } else if (spec.isBoss && !this.lastBossDefeatInfo) {
          this.lastBossDefeatInfo = {
            name: mobName,
            cutoutUrl: spec.bossCutoutUrl || stage.victoryPortraitUrl,
          };
        }
        slotCounter += 1;
      }
    }

    this.currentWaveTotalMobs = this.questMobs.length;

    if (waveBossSpec) {
      this.bossCutin = waveBossSpec;
      this.bossCutinTimer = 2600;
    }
    this.emitHud();
  }

  // =========================================================================
  // Lifecycle & Public Controls
  // =========================================================================

  public attachCanvas(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.ctx =
      canvas.getContext('2d', { alpha: false }) ||
      canvas.getContext('2d');
    this.resize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight);
    this.centerCameraImmediate();
    if (this.started) {
      this.render(performance.now());
    }
    if (!this.arenaSuspended && this.rafId === null) {
      this.lastFrameMs = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    }
    this.emitHud();
  }

  public setUiOverlayPaused(paused: boolean): void {
    const wasPaused = this.uiOverlayPaused;
    this.uiOverlayPaused = paused;
    if (paused) {
      this.keysDown.clear();
      this.joystickVec = { x: 0, y: 0 };
      if (!wasPaused) {
        this.player.path = [];
        if (this.player.animState === 'walk') {
          this.player.animState = 'idle';
        }
        this.forEachMob((mob) => {
          if (mob.targetId === this.player.id) {
            mob.targetId = null;
            mob.path = [];
          }
        });
        this.emitHud();
      }
    } else if (wasPaused) {
      this.fieldEncounterCooldownUntil = Math.max(this.fieldEncounterCooldownUntil, Date.now() + 2500);
      this.hudSyncAccumulator = 0;
      this.emitHud();
      this.forEachMob((mob) => {
        if (mob.targetId === this.player.id) {
          mob.targetId = null;
          mob.path = [];
        }
      });
    }
  }

  public setArenaSuspended(suspended: boolean): void {
    if (this.arenaSuspended === suspended) return;
    this.arenaSuspended = suspended;
    if (suspended) {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      // Keep coop WebSocket connected during Tower/Arena mode so incoming PK challenges still arrive!
      this.emitHud();
    } else {
      if (this.started) {
        this.coop.joinStage(this.currentStageDef.episode);
        this.broadcastSelfState(true);
      }
      if (this.canvas && this.rafId === null) {
        this.lastFrameMs = performance.now();
        this.rafId = requestAnimationFrame(this.loop);
      }
      this.emitHud();
    }
  }

  public detach(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.clearWorldMapCache();
    this.clearFieldTerrainCache();
    this.regionVignetteCache.clear();
    this.peerBadgeWidthCache.clear();
    this.nameplateWidthCache.clear();
    this.bubbleLayoutCache.clear();
    if (typeof window !== 'undefined' && this.skinUpdateListener) {
      window.removeEventListener('snshero_supply_updated', this.skinUpdateListener);
      window.removeEventListener('storage', this.skinUpdateListener);
      this.skinUpdateListener = null;
    }
    this.mistPuffCanvas = null;
    this.snowStreakFarTileCanvas = null;
    this.snowStreakNearTileCanvas = null;
    this.snowStreakTileZoomKey = 0;
    this.warmGlowStampCanvas = null;
    this.citadelBrazierStampCanvas = null;
    this.fieldDepthVigCanvas = null;
    this.fieldDangerVigCanvas = null;
    this.fieldGoldVigCanvas = null;
    this.citadelDaisStampCanvas = null;
    this.hubTileKindsCache = null;
    this.hubTileKindsCacheKey = '';
    this.coop.dispose();
    this.canvas = null;
    this.ctx = null;
  }

  public resize(width: number, height: number): void {
    const actualW = this.canvas?.clientWidth || width;
    const actualH = this.canvas?.clientHeight || height;
    this.viewportW = Math.max(300, actualW);
    this.viewportH = Math.max(300, actualH);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (this.canvas) {
      this.canvas.width = Math.round(this.viewportW * this.dpr);
      this.canvas.height = Math.round(this.viewportH * this.dpr);
    }
  }

  public startGame(playerName?: string, targetStage?: number): void {
    this.audio.unlock();
    if (playerName && playerName.trim().length > 0) {
      const cleanName = playerName.trim().slice(0, 16);
      this.save.playerName = cleanName;
    }
    this.player.name = this.getPlayerDisplayNameForStage(this.currentStageDef.episode);
    this.player.artId = this.getPlayerArtForStage(this.currentStageDef.episode);
    this.started = true;
    if (typeof targetStage === 'number' && targetStage !== this.currentStageDef.episode) {
      this.loadStage(targetStage, true, true);
    } else {
      this.coop.joinStage(this.currentStageDef.episode);
      this.broadcastSelfState(true);
      this.persistSave(true);
      this.emitHud();
    }
  }

  private isLandWalkable(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.worldWidth || y >= this.worldHeight) return false;
    return this.collisionGrid[y * this.worldWidth + x] === 0;
  }

  private findNearestLandTile(targetX: number, targetY: number, regionId?: number): { x: number; y: number } {
    const prevVehicle = this.activeVehicle;
    this.activeVehicle = 'none';
    const pt = this.findNearestWalkableTile(targetX, targetY, [], regionId);
    this.activeVehicle = prevVehicle;
    return pt;
  }

  public selectAndPlayStage(episode: number): void {
    const safeEp = Math.max(1, Math.min(40, Math.floor(episode || 1)));
    if (safeEp > this.save.highestUnlockedStage) {
      this.showToast(
        this.lang === 'ko'
          ? `메인퀘스트는 순서대로 진행해야 합니다! (현재 ${this.save.highestUnlockedStage}화 진행 가능)`
          : `Main quests unlock sequentially! (Currently unlocked up to EP ${this.save.highestUnlockedStage})`,
      );
      this.emitHud();
      return;
    }
    this.audio.unlock();
    this.started = true;
    this.pendingAutoReturnToEpisodeAfterWorldEvent = false;
    this.consecutiveAutoDeaths = 0;
    this.consecutiveAutoDeathStage = -1;
    this.loadStage(safeEp, true, true);
  }

  public unlockAndPlayEpisodeFromDeepLink(episode: number): void {
    const safeEp = Math.max(1, Math.min(40, Math.floor(episode || 1)));
    this.save.highestUnlockedStage = Math.max(this.save.highestUnlockedStage || 1, safeEp);
    this.selectAndPlayStage(safeEp);
  }

  public grantDeepLinkWelcomeSupply(
    kind: 'challenge' | 'coop_invite' | 'webtoon' | 'novel' | 'cinema' | 'ost' | 'episode',
  ): { gold: number; hpPotions: number; mpPotions: number } | null {
    if (
      kind !== 'challenge' &&
      kind !== 'coop_invite' &&
      kind !== 'webtoon' &&
      kind !== 'novel' &&
      kind !== 'cinema' &&
      kind !== 'ost'
    ) {
      return null;
    }
    const todayKey = new Date().toISOString().slice(0, 10);
    const storageKey = 'snshero_quest_deeplink_supply_day';
    try {
      if (typeof window !== 'undefined' && window.localStorage.getItem(storageKey) === todayKey) {
        return null;
      }
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(storageKey, todayKey);
      }
    } catch {
      // ignore storage errors in restricted contexts
    }
    const reward =
      kind === 'challenge' || kind === 'coop_invite'
        ? { gold: 500, hpPotions: 2, mpPotions: 1 }
        : { gold: 350, hpPotions: 1, mpPotions: 1 };
    this.save.gold = (this.save.gold || 0) + reward.gold;
    this.save.hpPotions = Math.min(99, (this.save.hpPotions ?? 0) + reward.hpPotions);
    this.save.mpPotions = Math.min(99, (this.save.mpPotions ?? 0) + reward.mpPotions);
    this.persistSave(true);
    this.emitHud();
    return reward;
  }

  public advanceToStageSeamless(episode: number): void {
    this.audio.unlock();
    this.started = true;
    this.pendingAutoReturnToEpisodeAfterWorldEvent = false;
    this.consecutiveAutoDeaths = 0;
    this.consecutiveAutoDeathStage = -1;
    this.loadStage(episode, true, false);
    this.player.path = [];
    this.player.targetId = null;
    this.player.isDead = false;
    this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
    this.player.hp = this.player.maxHp;
    const strings = getQuestStrings(this.lang);
    this.showToast(strings.nextEpisodeWalkToast.replace('{ep}', String(this.currentStageDef.episode)));
    this.persistSave(true);
    this.emitHud();
  }

  public fastTravelToRegion(regionId: number): void {
    const reg = this.assets.world.regions.find((r) => r.id === regionId);
    if (!reg) return;
    this.raidAutoHuntLocked = false;
    if (this.activeVehicle === 'ship') {
      this.activeVehicle = 'none';
    }
    const target = this.findNearestLandTile(reg.x + Math.floor(reg.w / 2), reg.y + Math.floor(reg.h / 2), reg.id);
    this.teleportTo(target.x, target.y);
  }

  public teleportTo(gridX: number, gridY: number): void {
    const pt = this.findNearestWalkableTile(gridX, gridY);
    this.player.gridX = pt.x;
    this.player.gridY = pt.y;
    this.player.x = pt.x * TILE_SIZE;
    this.player.y = pt.y * TILE_SIZE;
    this.player.path = [];
    this.player.targetId = null;
    this.bossCutin = null;
    this.bossCutinTimer = 0;
    this.activeChoice = null;
    this.activeNpcId = null;
    this.resetTrailAroundPlayer();
    this.updateCurrentRegion();
    this.centerCameraImmediate();
    this.persistSave(true);
    this.emitHud();
  }

  public teleportToPeer(peerId: string): { ok: boolean; peerName?: string; stageId?: number } {
    const target =
      this.peers.get(peerId) ||
      Array.from(this.peers.values()).find((p) => p.id === peerId || p.peerId === peerId);
    if (!target) {
      this.showToast(
        this.lang === 'ko'
          ? '선택한 모험가가 오프라인 상태입니다.'
          : 'Selected adventurer is offline.',
      );
      this.emitHud();
      return { ok: false };
    }

    this.audio.unlock();
    this.started = true;
    if (this.worldMode !== 'field') {
      this.worldMode = 'field';
      this.width = this.worldWidth;
      this.height = this.worldHeight;
    }

    const tx = Math.round(target.x / TILE_SIZE);
    const ty = Math.round(target.y / TILE_SIZE);
    const peerRegionId = this.getRegionAt(tx, ty).id;
    const spawn = this.findNearestLandTile(tx, ty, peerRegionId);

    this.player.gridX = spawn.x;
    this.player.gridY = spawn.y;
    this.player.x = spawn.x * TILE_SIZE;
    this.player.y = spawn.y * TILE_SIZE;
    this.player.spawnX = spawn.x;
    this.player.spawnY = spawn.y;
    this.player.path = [];
    this.player.targetId = null;
    this.player.isDead = false;
    this.player.isDyingAnim = false;
    this.player.animState = 'idle';
    this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
    this.player.hp = this.player.maxHp;
    this.lastAutoPos = { x: spawn.x, y: spawn.y, since: Date.now() };
    this.resetTrailAroundPlayer();
    this.updateCurrentRegion();
    this.centerCameraImmediate();

    // Purely move to the selected realtime user without triggering AUTO or starting any episode!
    this.setAutoPlay(false);
    this.followAllyId = null;
    this.activeChoice = null;
    this.bossCutin = null;
    this.bossCutinTimer = 0;
    this.pendingArenaRequest = null;
    this.broadcastSelfState(true);
    this.audio.playPlink('gate_open', 0.55);
    this.showToast(
      this.lang === 'ko'
        ? `${target.name}님 위치로 이동했습니다.`
        : `Moved to ${target.name}'s location.`,
    );
    this.persistSave(true);
    this.emitHud();
    return { ok: true, peerName: target.name, stageId: this.currentStageDef.episode };
  }

  public teleportToRandomPeer(): { ok: boolean; peerName?: string; stageId?: number } {
    const candidates = Array.from(this.peers.values());
    if (candidates.length === 0) {
      this.showToast(
        this.lang === 'ko'
          ? '현재 다른 접속 중인 모험가가 없습니다.'
          : 'No other adventurers online right now.',
      );
      this.emitHud();
      return { ok: false };
    }
    const target = candidates[Math.floor(Math.random() * candidates.length)];
    return this.teleportToPeer(target.peerId || target.id);
  }

  public sendPkChallenge(targetPeerId: string): boolean {
    if (this.activePkDuel) {
      this.showToast(
        this.lang === 'ko' ? '이미 PK 전투가 진행 중입니다.' : 'Already in a PK duel.',
      );
      this.emitHud();
      return false;
    }
    if (this.pendingOutgoingPk && Date.now() < this.pendingOutgoingPk.expiresAt) {
      this.showToast(
        this.lang === 'ko' ? '상대방의 응답을 기다리는 중입니다...' : 'Waiting for opponent response...',
      );
      this.emitHud();
      return false;
    }
    const peer = this.peers.get(targetPeerId);
    if (!peer) {
      this.showToast(
        this.lang === 'ko' ? '대상을 찾을 수 없습니다.' : 'Opponent is offline.',
      );
      this.emitHud();
      return false;
    }

    this.audio.unlock();
    const now = Date.now();
    const duelId = `pk_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    this.pendingOutgoingPk = {
      duelId,
      targetPeerId,
      targetName: peer.name,
      expiresAt: now + 4500,
    };
    const myDisplayName = this.formatRealPlayerName(this.player.name, this.coop.peerId);
    this.coop.sendPkChallenge(duelId, targetPeerId, myDisplayName);
    this.audio.play('chat');
    this.showToast(
      this.lang === 'ko'
        ? `${peer.name}님에게 PK 선전포고를 보냈습니다! (3초 대기)`
        : `Sent PK challenge to ${peer.name}! (3s window)`,
    );
    this.emitHud();
    return true;
  }

  public acceptPkChallenge(): boolean {
    const req = this.incomingPkChallenge;
    if (!req) return false;
    const now = Date.now();
    this.incomingPkChallenge = null;
    this.audio.unlock();
    this.started = true;
    this.activeChoice = null;
    this.followAllyId = null;
    this.player.path = [];
    this.player.targetId = null;
    this.player.isDead = false;
    this.player.isDyingAnim = false;
    this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
    this.player.hp = this.player.maxHp;
    this.lastPkAttackAt = 0;

    this.activePkDuel = {
      duelId: req.duelId,
      opponentPeerId: req.challengerPeerId,
      opponentName: req.challengerName,
      myScore: 0,
      opponentScore: 0,
      originX: this.player.gridX,
      originY: this.player.gridY,
      startedAt: now,
      expiresAt: now + 600_000,
    };
    // Manual combat mode on PK duel acceptance (NEVER auto-switch to AUTO!)
    this.setAutoPlay(false);

    const myDisplayName = this.formatRealPlayerName(this.player.name, this.coop.peerId);
    this.coop.sendPkAccept(req.duelId, req.challengerPeerId, myDisplayName, this.player.x, this.player.y);
    this.broadcastSelfState(true);
    this.audio.playPlink('gate_open', 0.65);
    this.showToast(
      this.lang === 'ko'
        ? `${req.challengerName}님과의 PK 전투 시작!`
        : `PK Duel started vs ${req.challengerName}!`,
    );
    this.emitHud();
    return true;
  }

  public declinePkChallenge(reason: 'manual' | 'timeout' = 'manual'): void {
    const req = this.incomingPkChallenge;
    if (!req) return;
    this.incomingPkChallenge = null;
    const myDisplayName = this.formatRealPlayerName(this.player.name, this.coop.peerId);
    this.coop.sendPkDecline(req.duelId, req.challengerPeerId, myDisplayName, reason);
    this.showToast(
      this.lang === 'ko'
        ? reason === 'timeout'
          ? `3초 경과로 ${req.challengerName}님의 선전포고가 자동 거절되었습니다.`
          : `${req.challengerName}님의 선전포고를 거절했습니다.`
        : reason === 'timeout'
          ? `PK challenge from ${req.challengerName} auto-declined (3s timeout).`
          : `Declined PK challenge from ${req.challengerName}.`,
    );
    this.emitHud();
  }

  public forfeitPkDuel(): void {
    const duel = this.activePkDuel;
    if (!duel) return;
    const myDisplayName = this.formatRealPlayerName(this.player.name, this.coop.peerId);
    this.coop.sendPkFinish(
      duel.duelId,
      duel.opponentPeerId,
      duel.opponentPeerId,
      duel.opponentName,
      this.coop.peerId,
      myDisplayName,
    );
    this.activePkDuel = null;
    this.player.targetId = null;
    this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
    this.player.hp = this.player.maxHp;
    this.broadcastSelfState(true);
    this.showToast(
      this.lang === 'ko'
        ? `PK 기권: ${duel.opponentName}님의 승리`
        : `Forfeited PK duel: ${duel.opponentName} wins`,
    );
    this.emitHud();
  }

  private formatSessionTag(peerId: string): string {
    const clean = (peerId || '').replace(/^qp_/, '').replace(/[^a-zA-Z0-9_-]/g, '');
    return (clean || 'live').slice(0, 8);
  }

  private localizePeerBaseName(rawName: string, lang: QuestLang): string {
    const trimmed = (rawName || '').trim();
    if (!trimmed) return lang === 'ko' ? '모험가' : 'Hero';
    const knownPairs: ReadonlyArray<readonly [string, string]> = [
      ['카단', 'Kadan'],
      ['알렉산다르', 'Aleksandar'],
      ['헤르쿨', 'Hercul'],
      ['가웨인', 'Gawain'],
      ['실리아', 'Celia'],
      ['이그니스', 'Ignis'],
      ['그림리', 'Grimli'],
      ['엘윈', 'Elwin'],
      ['모험가', 'Hero'],
      ['수호기사', 'Paladin'],
      ['아케전사', 'Ache Knight'],
      ['호위기사', 'Escort'],
      ['수련기사', 'Squire'],
      ['사막척후', 'Desert Scout'],
      ['순례자', 'Pilgrim'],
    ];
    const tagMatch = /^(.+?)(_[a-zA-Z0-9-]{2,12})$/.exec(trimmed);
    const base = tagMatch ? tagMatch[1] : trimmed;
    const tag = tagMatch ? tagMatch[2] : '';
    const baseLower = base.toLowerCase();
    for (const [koName, enName] of knownPairs) {
      if (base === koName || baseLower === enName.toLowerCase()) {
        return `${lang === 'ko' ? koName : enName}${tag}`;
      }
    }
    return trimmed;
  }

  private formatRealPlayerName(rawName: string, peerId: string): string {
    const tag = this.formatSessionTag(peerId);
    const localized = this.localizePeerBaseName(rawName, this.lang);
    const suffix = `_${tag}`;
    return localized.endsWith(suffix) ? localized : `${localized}${suffix}`;
  }

  private buildAiPlayerName(episode: number, slotIdx: number, lang: QuestLang): string {
    if (episode === 1) {
      const ep1Names = [
        ['수호기사', 'Paladin'],
        ['아케전사', 'Ache Knight'],
      ] as const;
      const entry = ep1Names[slotIdx % ep1Names.length];
      return `${lang === 'ko' ? entry[0] : entry[1]}_AI${slotIdx + 1}`;
    }
    if (episode === 2) {
      const ep2Names = [
        ['호위기사', 'Escort'],
        ['수련기사', 'Squire'],
      ] as const;
      const entry = ep2Names[slotIdx % ep2Names.length];
      return `${lang === 'ko' ? entry[0] : entry[1]}_AI${slotIdx + 1}`;
    }
    if (episode === 3) {
      const ep3Names = [
        ['사막척후', 'Desert Scout'],
        ['순례자', 'Pilgrim'],
      ] as const;
      const entry = ep3Names[slotIdx % ep3Names.length];
      return `${lang === 'ko' ? entry[0] : entry[1]}_AI${slotIdx + 1}`;
    }
    const pool = [
      ['아리아', 'Aria'],
      ['레온', 'Leon'],
      ['세라', 'Sera'],
      ['카인', 'Kain'],
      ['리나', 'Lina'],
      ['테오', 'Theo'],
      ['유나', 'Yuna'],
      ['하린', 'Harin'],
      ['도윤', 'Doyun'],
      ['시우', 'Siu'],
    ] as const;
    const entry = pool[(episode * 2 + slotIdx) % pool.length];
    const base = lang === 'ko' ? entry[0] : entry[1];
    return `${base}_AI${slotIdx + 1}`;
  }

  private spawnStageAiPlayers(_stage: StoryStageDef): void {
    // AI characters are disabled on the map for now
    this.aiPlayers = [];
  }

  public followAllyAndAutoPlay(actorId: string): { ok: boolean; name?: string; isAi?: boolean } {
    const actor =
      Array.from(this.peers.values()).find((p) => p.id === actorId || p.peerId === actorId) ||
      this.aiPlayers.find((a) => a.id === actorId);
    if (!actor) return { ok: false };

    this.audio.unlock();
    this.started = true;

    if (!actor.isAiPlayer && typeof actor.stageId === 'number' && actor.stageId !== this.currentStageDef.episode) {
      this.loadStage(actor.stageId, true, false);
      this.save.highestUnlockedStage = Math.max(
        this.save.highestUnlockedStage,
        this.currentStageDef.episode,
      );
      this.refreshGateCollisions();
      const tx = Math.round(actor.x / TILE_SIZE);
      const ty = Math.round(actor.y / TILE_SIZE);
      const pt = this.findNearestWalkableTile(tx, ty, [], this.getRegionAt(tx, ty).id);
      this.player.gridX = pt.x;
      this.player.gridY = pt.y;
      this.player.x = pt.x * TILE_SIZE;
      this.player.y = pt.y * TILE_SIZE;
      this.resetTrailAroundPlayer();
      this.updateCurrentRegion();
      this.centerCameraImmediate();
    }

    this.storyNpcTalked = true;
    for (const n of this.npcs) {
      if (n.isStoryNpc) n.storyNpcTalked = true;
    }

    this.followAllyId = actor.id;
    this.player.path = [];
    this.player.targetId = null;
    this.setAutoPlay(true);
    this.audio.playPlink('gate_open', 0.55);
    this.showToast(
      this.lang === 'ko'
        ? `${actor.name}님과 함께 자동 협동 플레이 시작!`
        : `Co-op AUTO play started with ${actor.name}!`,
    );
    this.emitHud();
    return { ok: true, name: actor.name, isAi: Boolean(actor.isAiPlayer) };
  }

  public unlockAllCompanionsForTest(): void {
    this.debugUnlockAllCompanions = true;
    this.syncCompanions(false);
    this.resetTrailAroundPlayer();
    this.emitHud();
  }

  private stopAllAutoMovement(): void {
    this.player.path = [];
    this.player.targetId = null;
    this.followAllyId = null;
    this.pendingLootTargetId = null;
    this.pendingChestTargetId = null;
    this.pendingNpcTargetId = null;
    this.pendingFacilityTargetId = null;
    this.tapMarker = null;
    this.joystickVec.x = 0;
    this.joystickVec.y = 0;
    this.lastAutoPos = { x: this.player.gridX, y: this.player.gridY, since: Date.now() };
    this.lastAutoThinkAt = Date.now();
    if (this.player.animState === 'walk') {
      this.player.animState = 'idle';
    }
  }

  public setAutoPlay(enabled: boolean): void {
    this.audio.unlock();
    const changed = this.autoPlay !== enabled;
    this.autoPlay = enabled;
    if (changed && enabled) {
      this.fieldEncounterCooldownUntil = 0;
    } else if (!enabled) {
      this.consecutiveAutoDeaths = 0;
      this.consecutiveAutoDeathStage = -1;
      this.stopAllAutoMovement();
    }
    if (changed || !enabled) {
      this.emitHud();
    }
  }

  public isAutoPlay(): boolean {
    return this.autoPlay;
  }

  public exportStandaloneReturnSnapshot(): {
    worldMode: WorldMode;
    x: number;
    y: number;
    stage: number;
    started: boolean;
    savedFieldReturn: { x: number; y: number; stage: number } | null;
    elwinHubUnlocked: boolean;
    ts: number;
  } {
    this.persistSave(true);
    return {
      worldMode: this.worldMode,
      x: this.player.gridX,
      y: this.player.gridY,
      stage: this.currentStageDef.episode,
      started: this.started,
      savedFieldReturn: this.savedFieldReturn ? { ...this.savedFieldReturn } : null,
      elwinHubUnlocked: this.isElwinHubUnlocked(),
      ts: Date.now(),
    };
  }

  public restoreStandaloneReturnSnapshot(snap: {
    worldMode: WorldMode;
    x: number;
    y: number;
    stage: number;
    started: boolean;
    savedFieldReturn?: { x: number; y: number; stage: number } | null;
    elwinHubUnlocked?: boolean;
  }): void {
    // Reload latest gold/save changes from localStorage written by standalone minigames
    const freshSave = loadQuestSave();
    if (freshSave) {
      this.save = freshSave;
    }
    if (snap.elwinHubUnlocked) {
      this.unlockElwinHubForTest();
    }
    if (snap.savedFieldReturn) {
      this.savedFieldReturn = { ...snap.savedFieldReturn };
    }
    if (snap.started) {
      this.started = true;
    }
    if (snap.worldMode === 'elwin_hub') {
      this.enterElwinHub();
      if (isElwinHubTileWalkable(snap.x, snap.y)) {
        this.player.gridX = snap.x;
        this.player.gridY = snap.y;
        this.player.x = snap.x * TILE_SIZE;
        this.player.y = snap.y * TILE_SIZE;
      }
    } else if (snap.worldMode === 'tavern_interior') {
      this.enterTavernInterior();
      if (isTavernTileWalkable(snap.x, snap.y)) {
        this.player.gridX = snap.x;
        this.player.gridY = snap.y;
        this.player.x = snap.x * TILE_SIZE;
        this.player.y = snap.y * TILE_SIZE;
      }
    } else if (snap.worldMode === 'library_interior') {
      this.enterLibraryInterior();
      if (isLibraryTileWalkable(snap.x, snap.y)) {
        this.player.gridX = snap.x;
        this.player.gridY = snap.y;
        this.player.x = snap.x * TILE_SIZE;
        this.player.y = snap.y * TILE_SIZE;
      }
    } else {
      this.worldMode = 'field';
      this.width = this.worldWidth;
      this.height = this.worldHeight;
      if (snap.stage && snap.stage !== this.currentStageDef.episode) {
        this.loadStage(snap.stage, false, false);
      }
      if (this.isWalkable(snap.x, snap.y)) {
        this.player.gridX = snap.x;
        this.player.gridY = snap.y;
        this.player.x = snap.x * TILE_SIZE;
        this.player.y = snap.y * TILE_SIZE;
      }
    }
    this.stopAllAutoMovement();
    this.resetTrailAroundPlayer();
    this.centerCameraImmediate();
    this.persistSave(true);
    this.emitHud();
  }

  public resetProgress(): void {
    const defaultName = this.lang === 'ko' ? '카단' : 'Kadan';
    this.save = createDefaultSave(defaultName);
    this.player.name = defaultName;
    this.hasSaveOnBoot = false;
    this.debugUnlockAllCompanions = false;
    this.grimliAssistUntil = 0;
    this.pendingStageClearAt = 0;
    this.lastBossDefeatInfo = null;
    this.relicBonuses = computeRelicBonuses([]);
    this.player.weaponId = this.save.weapon;
    this.player.spriteId = this.save.armor;
    this.player.armorLevel = getArmorLevel(this.save.armor);
    this.player.weaponLevel = getWeaponLevel(this.save.weapon);
    this.player.invincibleUntil = 0;
    this.refreshGateCollisions();
    this.initOpenWorldEntities();
    this.syncCompanions(false);
    this.loadStage(1, true, true);
    writeQuestSave(this.save);
    this.emitHud();
  }

  public setLanguage(lang: QuestLang): void {
    this.lang = lang;
    this.player.name = this.getPlayerDisplayNameForStage(this.currentStageDef.episode);
    for (const mob of this.questMobs) {
      if (!mob.isStageBoss && mob.mobKind) {
        mob.name = (MOB_LABELS[mob.mobKind] || MOB_LABELS.crimsonraider)[lang];
      } else if (mob.isStageBoss) {
        const wave = this.currentStageDef.waves[this.currentWaveIndex];
        const bossSpec = wave?.mobs.find((m) => m.isBoss);
        if (bossSpec?.nameKo && bossSpec?.nameEn) {
          mob.name = lang === 'ko' ? bossSpec.nameKo : bossSpec.nameEn;
        }
      }
    }
    for (const em of this.eliteMobs) {
      const def = this.assets.world.fieldElites.find((f) => f.id === em.eliteId);
      if (def) em.name = lang === 'ko' ? def.nameKo : def.nameEn;
    }
    for (const rm of this.roamingMobs) {
      if (rm.mobKind) rm.name = (MOB_LABELS[rm.mobKind] || MOB_LABELS.crimsonraider)[lang];
    }
    for (const npc of this.npcs) {
      if (npc.isStoryNpc) {
        npc.name = lang === 'ko' ? this.currentStageDef.npc.nameKo : this.currentStageDef.npc.nameEn;
      }
    }
    for (const amb of this.ambientNpcs) {
      if (amb.ambientNpcDef) {
        amb.name = lang === 'ko' ? amb.ambientNpcDef.nameKo : amb.ambientNpcDef.nameEn;
      }
    }
    for (let i = 0; i < this.aiPlayers.length; i++) {
      const slotIdx = typeof this.aiPlayers[i].roamWaitUntil === 'number' ? this.aiPlayers[i].roamWaitUntil! : i;
      this.aiPlayers[i].name = this.buildAiPlayerName(this.currentStageDef.episode, slotIdx, lang);
    }
    for (const peer of this.peers.values()) {
      peer.name = this.localizePeerBaseName(peer.name, lang);
    }
    this.emitHud();
  }

  public setZoom(nextZoom: number): void {
    this.zoom = Math.max(0.07, Math.min(6.0, Number(nextZoom.toFixed(3))));
    this.emitHud();
  }

  public getFitWorldZoom(): number {
    const worldPxW = Math.max(1, this.width * TILE_SIZE);
    const worldPxH = Math.max(1, this.height * TILE_SIZE);
    const fit = Math.min((this.viewportW * 0.96) / worldPxW, (this.viewportH * 0.96) / worldPxH);
    return Math.max(0.07, Math.min(6.0, Number(fit.toFixed(3))));
  }

  public enterWorldMapOverview(defaultRestoreZoom?: number): void {
    this.audio.unlock();
    if (this.worldMode !== 'field') {
      this.worldMode = 'field';
      this.width = this.worldWidth;
      this.height = this.worldHeight;
    }
    this.preOverviewZoom =
      typeof defaultRestoreZoom === 'number' && defaultRestoreZoom >= 0.8
        ? defaultRestoreZoom
        : this.zoom >= 0.8
          ? this.zoom
          : 2.0;
    this.joystickVec = { x: 0, y: 0 };
    this.worldMapOverview = true;
    this.zoom = Math.max(0.07, Math.min(6.0, Number((this.getFitWorldZoom() * 1.02).toFixed(3))));
    const tilePx = Math.max(0.001, TILE_SIZE * this.zoom);
    const visibleTilesW = this.viewportW / tilePx;
    const visibleTilesH = this.viewportH / tilePx;
    this.cameraX = visibleTilesW >= this.width
      ? -(visibleTilesW - this.width) / 2
      : Math.max(0, Math.min(this.width - visibleTilesW, this.width / 2 - visibleTilesW / 2));
    this.cameraY = visibleTilesH >= this.height
      ? -(visibleTilesH - this.height) / 2
      : Math.max(0, Math.min(this.height - visibleTilesH, this.height / 2 - visibleTilesH / 2));
    this.emitHud();
  }

  public adjustWorldMapZoom(factor: number): void {
    if (!this.worldMapOverview) return;
    const fitZoom = this.getFitWorldZoom();
    const minZ = Math.max(0.07, fitZoom * 0.9);
    const maxZ = Math.min(6.0, Math.max(2.2, fitZoom * 4.5));
    const oldTilePx = Math.max(0.001, TILE_SIZE * this.zoom);
    const centerTileX = this.cameraX + this.viewportW / (2 * oldTilePx);
    const centerTileY = this.cameraY + this.viewportH / (2 * oldTilePx);
    this.zoom = Math.max(minZ, Math.min(maxZ, Number((this.zoom * factor).toFixed(3))));
    const newTilePx = Math.max(0.001, TILE_SIZE * this.zoom);
    const visibleTilesW = this.viewportW / newTilePx;
    const visibleTilesH = this.viewportH / newTilePx;
    this.cameraX = visibleTilesW >= this.width
      ? -(visibleTilesW - this.width) / 2
      : Math.max(0, Math.min(this.width - visibleTilesW, centerTileX - visibleTilesW / 2));
    this.cameraY = visibleTilesH >= this.height
      ? -(visibleTilesH - this.height) / 2
      : Math.max(0, Math.min(this.height - visibleTilesH, centerTileY - visibleTilesH / 2));
    this.emitHud();
  }

  public resetWorldMapZoom(): void {
    if (!this.worldMapOverview) return;
    this.zoom = Math.max(0.07, Math.min(6.0, Number((this.getFitWorldZoom() * 1.02).toFixed(3))));
    const tilePx = Math.max(0.001, TILE_SIZE * this.zoom);
    const visibleTilesW = this.viewportW / tilePx;
    const visibleTilesH = this.viewportH / tilePx;
    this.cameraX = visibleTilesW >= this.width
      ? -(visibleTilesW - this.width) / 2
      : Math.max(0, Math.min(this.width - visibleTilesW, this.width / 2 - visibleTilesW / 2));
    this.cameraY = visibleTilesH >= this.height
      ? -(visibleTilesH - this.height) / 2
      : Math.max(0, Math.min(this.height - visibleTilesH, this.height / 2 - visibleTilesH / 2));
    this.emitHud();
  }

  public panWorldMap(deltaPxX: number, deltaPxY: number): void {
    if (!this.worldMapOverview) return;
    const tilePx = Math.max(0.001, TILE_SIZE * this.zoom);
    const visibleTilesW = this.viewportW / tilePx;
    const visibleTilesH = this.viewportH / tilePx;
    if (visibleTilesW >= this.width) {
      this.cameraX = -(visibleTilesW - this.width) / 2;
    } else {
      this.cameraX = Math.max(0, Math.min(this.width - visibleTilesW, this.cameraX - deltaPxX / tilePx));
    }
    if (visibleTilesH >= this.height) {
      this.cameraY = -(visibleTilesH - this.height) / 2;
    } else {
      this.cameraY = Math.max(0, Math.min(this.height - visibleTilesH, this.cameraY - deltaPxY / tilePx));
    }
  }

  public exitWorldMapOverview(restoreZoom?: number): void {
    if (!this.worldMapOverview) return;
    this.worldMapOverview = false;
    this.worldMapFacilityHitRects = [];
    this.worldMapTownHouseHitRects = [];
    this.selectedTownDistrictId = null;
    const targetZoom = typeof restoreZoom === 'number' ? restoreZoom : this.preOverviewZoom;
    this.zoom = Math.max(0.07, Math.min(6.0, Number(targetZoom.toFixed(3))));
    this.centerCameraImmediate();
    this.emitHud();
  }

  public travelToLandmark(landmarkId: string): boolean {
    const lm = NOVEL_MAP_LANDMARKS.find((item) => item.id === landmarkId);
    if (!lm) return false;
    this.raidAutoHuntLocked = false;
    if (this.activeVehicle === 'ship') {
      this.activeVehicle = 'none';
      this.player.vehicle = 'none';
    }
    const clampedX = Math.max(0, Math.min(this.width - 1, Math.round(lm.fieldX)));
    const clampedY = Math.max(0, Math.min(this.height - 1, Math.round(lm.fieldY)));
    const dest = this.isLandWalkable(clampedX, clampedY)
      ? { x: clampedX, y: clampedY }
      : this.findNearestLandTile(clampedX, clampedY, lm.worldRegionId);
    this.worldMapOverview = false;
    this.worldMapFacilityHitRects = [];
    this.worldMapTownHouseHitRects = [];
    this.selectedTownDistrictId = null;
    this.zoom = Math.max(0.07, Math.min(6.0, Number(this.preOverviewZoom.toFixed(3))));
    this.teleportTo(dest.x, dest.y);
    this.audio.play('teleport');
    const cleanName = (this.lang === 'ko' ? lm.nameKo : lm.nameEn)
      .replace(/\s*\([^)]*\)/g, '')
      .trim();
    this.showToast(
      this.lang === 'ko' ? `${cleanName}(으)로 이동했습니다.` : `Traveled to ${cleanName}.`,
    );
    this.emitHud();
    return true;
  }

  public isWorldMapOverview(): boolean {
    return this.worldMapOverview;
  }

  public setTownOverlayState(
    state: TownManagementState,
    selectedId: TownDistrictId | null,
  ): void {
    this.townOverlayState = state;
    this.selectedTownDistrictId = selectedId;
  }

  public setOnTownDistrictClick(cb: ((id: TownDistrictId | null) => void) | null): void {
    this.onTownDistrictClickCb = cb;
  }

  public setOnOpenFishingModal(cb: (() => void) | null): void {
    this.onOpenFishingModalCb = cb;
  }

  public setShoreFishingActive(active: boolean): void {
    this.shoreFishingActive = active;
  }

  public isShoreFishingActive(): boolean {
    return this.shoreFishingActive;
  }

  public triggerLakeFishing(fishTx: number, fishTy: number): void {
    if (this.worldMode !== 'field' || this.worldMapOverview) return;
    this.audio.unlock();
    this.player.targetId = null;
    this.tapMarker = { x: Math.floor(fishTx), y: Math.floor(fishTy), expiresAt: Date.now() + 900 };
    this.shoreFishingActive = true;
    this.onOpenFishingModalCb?.();
  }

  public spawnWorldMapTownFloatingText(
    id: TownDistrictId,
    text: string,
    color = '#fde047',
  ): void {
    this.worldMapTownFloatingTexts.push({
      id,
      text,
      color,
      createdAt: performance.now(),
      durationMs: 1350,
    });
  }

  public getWorldMapTownHouseHitRects(): Array<{
    id: TownDistrictId;
    labelKo: string;
    labelEn: string;
    x: number;
    y: number;
    w: number;
    h: number;
    ready: boolean;
    pendingGold: number;
  }> {
    const src = this.worldMapOverview
      ? this.worldMapTownHouseHitRects
      : this.fieldTownHouseHitRects;
    return src.map((r) => ({ ...r }));
  }

  public getWorldMapFacilityHitRects(): Array<{
    id: ElwinFacilityId;
    labelKo: string;
    labelEn: string;
    x: number;
    y: number;
    w: number;
    h: number;
  }> {
    return this.worldMapFacilityHitRects.map(({ fac, x, y, w, h }) => ({
      id: fac.id,
      labelKo: fac.labelKo,
      labelEn: fac.labelEn,
      x,
      y,
      w,
      h,
    }));
  }

  public travelToHubFacility(facilityId: ElwinFacilityId): boolean {
    const fac = (this.assets.world.hubFacilities || []).find((f) => f.id === facilityId);
    if (!fac) return false;
    this.audio.unlock();
    if (this.worldMode !== 'field') {
      this.worldMode = 'field';
      this.width = this.worldWidth;
      this.height = this.worldHeight;
    }
    this.raidAutoHuntLocked = false;
    this.autoPlay = false;
    if (this.activeVehicle === 'ship') {
      this.activeVehicle = 'none';
      this.player.vehicle = 'none';
    }
    this.worldMapOverview = false;
    this.worldMapFacilityHitRects = [];
    this.worldMapTownHouseHitRects = [];
    this.selectedTownDistrictId = null;
    const restoreZoom = this.preOverviewZoom >= 0.8 ? this.preOverviewZoom : 2.0;
    this.zoom = Math.max(0.07, Math.min(6.0, Number(restoreZoom.toFixed(3))));
    const doorPt = this.findNearestWalkableTile(fac.doorX, fac.doorY);
    this.teleportTo(doorPt.x, doorPt.y);
    this.audio.play('teleport');
    const name = this.lang === 'ko' ? fac.labelKo : fac.labelEn;
    this.showToast(
      this.lang === 'ko' ? `${name}(으)로 이동했습니다.` : `Moved to ${name}.`,
    );
    if (facilityId === 'class_sanctuary' || facilityId === 'colosseum' || facilityId === 'farm_altar') {
      this.openFacility(facilityId);
    }
    return true;
  }

  public confirmReincarnation(): void {
    const nextReinc = (this.save.reincarnation || 0) + 1;
    this.save.reincarnation = nextReinc;
    syncDiaEngineContext({ reincarnation: nextReinc });
    const diff = getDiaReincarnationDifficulty(nextReinc);
    this.save.currentStage = 1;
    this.save.highestUnlockedStage = 1;
    this.save.clearedStages = [];
    this.save.openedChests = [];
    this.save.defeatedElites = [];
    this.stageClearBanner = null;
    this.stageCleared = false;
    this.consecutiveAutoDeaths = 0;
    this.consecutiveAutoDeathStage = -1;
    this.bossCutin = null;
    this.pendingStageClearAt = 0;
    this.refreshGateCollisions();
    this.initOpenWorldEntities();
    this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.45));
    this.save.hp = this.player.hp;
    this.loadStage(1, true, true);
    this.audio.play('achievement');
    const noticeKo = `환생 ${nextReinc}회차(${diff.tierKo}) 시작! 모든 원소 저항 ${diff.resPenalty}% 패널티가 적용됩니다.`;
    const noticeEn = `Reincarnation #${nextReinc} (${diff.tierEn}) begun! All Resistances ${diff.resPenalty}% penalty active.`;
    this.showToast(this.lang === 'ko' ? noticeKo : noticeEn);
    this.pushChatNotification(
      'system',
      this.lang === 'ko' ? '시스템' : 'SYSTEM',
      this.lang === 'ko' ? noticeKo : noticeEn,
      'system',
    );
    this.persistSave(true);
    this.emitHud();
  }

  public revivePlayerInPlaceFromAd(): void {
    const now = Date.now();
    this.player.isDead = false;
    this.player.isDyingAnim = false;
    this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
    this.player.hp = this.player.maxHp;
    this.mp = this.maxMp;
    this.player.invincibleUntil = now + 3500;
    this.player.path = [];
    this.player.targetId = null;
    this.consecutiveAutoDeaths = 0;
    this.consecutiveAutoDeathStage = -1;
    if (this.droppedGoldOnDeath > 0) {
      this.save.gold = (this.save.gold || 0) + this.droppedGoldOnDeath;
      this.droppedGoldOnDeath = 0;
    }
    this.save.droppedGoldPile = null;
    this.save.hp = this.player.hp;
    this.save.totalRevives += 1;
    this.audio.play('heal');
    this.pushFloatingText(
      this.player.x + 8,
      this.player.y - 14,
      this.lang === 'ko' ? '광고 부활!' : 'AD REVIVE!',
      '#4ade80',
      now,
    );
    this.showToast(
      this.lang === 'ko'
        ? '광고 시청 부활 완료! 체력/마나 100% 회복 & 3.5초 무적!'
        : 'Ad Revive Complete! Full HP/MP restored & 3.5s Invincible!',
    );
    this.persistSave(true);
    this.emitHud();
  }

  private getReincarnationResistanceSummary(): {
    reincarnation: number;
    tierKo: string;
    tierEn: string;
    resPenalty: number;
    effectiveRes: number;
    damageMult: number;
  } {
    const reinc = Math.max(0, this.save.reincarnation || 0);
    const diff = getDiaReincarnationDifficulty(reinc);
    let effectiveRes = diff.resPenalty;
    try {
      const state = getDiaRpgState();
      const derived = computeDiaDerivedStats({
        ...state.profile,
        reincarnation: reinc,
      });
      effectiveRes = Math.max(-150, Math.min(75, derived.avgRes));
    } catch {
      effectiveRes = Math.max(-150, Math.min(75, diff.resPenalty));
    }
    const damageMult = Math.max(0.25, Math.round((1 - effectiveRes / 100) * 100) / 100);
    return {
      reincarnation: reinc,
      tierKo: diff.tierKo,
      tierEn: diff.tierEn,
      resPenalty: diff.resPenalty,
      effectiveRes,
      damageMult,
    };
  }

  public announceColosseumEvent(textKo: string, textEn: string): void {
    this.pushChatNotification(
      'colosseum',
      this.lang === 'ko' ? '콜로세움' : 'COLOSSEUM',
      this.lang === 'ko' ? textKo : textEn,
      'colosseum',
    );
    this.emitHud();
  }

  private pushChatNotification(
    senderId: string,
    senderName: string,
    text: string,
    kind: QuestChatMessage['kind'] = 'system',
    timestamp = Date.now(),
  ): void {
    const msg: QuestChatMessage = {
      id: this.nextId('nchat'),
      senderId,
      senderName,
      text,
      timestamp,
      isSelf: false,
      kind,
    };
    this.chatMessages = [...this.chatMessages.slice(-99), msg];
  }

  private updateAmbientChatAndEvents(now: number): void {
    if (!this.started) return;

    if (!this.initialChatSeeded) {
      this.initialChatSeeded = true;
      this.nextAiChatAt = now + 9000 + Math.floor(Math.random() * 8000);
      const isKo = this.lang === 'ko';
      const raidSched = getWorldRaidSchedule(now);
      const siegeSched = getWorldSiegeSchedule(now);
      this.pushChatNotification(
        'system_welcome',
        isKo ? '엘윈 안내원' : 'ELWIN GUIDE',
        isKo
          ? '전체창 모험가 채팅에 오신 것을 환영합니다! 월드 레이드·공성전·콜로세움 연승 소식이 실시간 중계됩니다.'
          : 'Welcome to Fullscreen Adventurer Chat! World Raids, Siege alerts & Colosseum streaks appear live here.',
        'system',
        now - 2000,
      );
      if (raidSched.isActive && raidSched.bossDef) {
        this.pushChatNotification(
          'system_raid',
          isKo ? '월드 레이드' : 'WORLD RAID',
          isKo
            ? `현재 [${raidSched.bossDef.nameKo}] 레이드 보스가 ${raidSched.bossDef.regionNameKo}에 출현 중입니다!`
            : `World Raid Boss [${raidSched.bossDef.nameEn}] is active in ${raidSched.bossDef.regionNameEn}!`,
          'raid',
          now - 1000,
        );
      } else if (siegeSched.active) {
        this.pushChatNotification(
          'system_siege',
          isKo ? '공성전' : 'WORLD SIEGE',
          isKo
            ? '지금 제국 성채 공성전이 진행 중입니다! 승리 시 20분 전투 버프 획득!'
            : 'World Siege Battle is underway! Capture the castle for a 20m combat buff!',
          'siege',
          now - 1000,
        );
      }
      this.emitHud();
      return;
    }

    // World Raid HP 50% milestone alert
    if (this.worldRaid && this.worldRaid.status === 'active') {
      if (this.lastAnnouncedRaidId !== this.worldRaid.raidId) {
        this.lastAnnouncedRaidId = this.worldRaid.raidId;
        this.announcedRaidHalfHp = false;
      }
      if (!this.announcedRaidHalfHp && this.worldRaid.hp <= this.worldRaid.maxHp * 0.5) {
        this.announcedRaidHalfHp = true;
        const bName = this.lang === 'ko' ? this.worldRaid.def.nameKo : this.worldRaid.def.nameEn;
        this.pushChatNotification(
          'system_raid',
          this.lang === 'ko' ? '월드 레이드' : 'WORLD RAID',
          this.lang === 'ko'
            ? `[${bName}] 체력이 50% 아래로 떨어졌습니다! 막타 보상을 노리세요!`
            : `[${bName}] dropped below 50% HP! Join now for Raid drops!`,
          'raid',
          now,
        );
        this.emitHud();
      }
    }

    // World Siege cycle start alert
    const siege = getWorldSiegeSchedule(now);
    const siegeKey = `${siege.siegeId}:${siege.active ? 'active' : 'wait'}`;
    if (siege.active && this.lastAnnouncedSiegeKey !== siegeKey) {
      this.lastAnnouncedSiegeKey = siegeKey;
      this.pushChatNotification(
        'system_siege',
        this.lang === 'ko' ? '공성전' : 'WORLD SIEGE',
        this.lang === 'ko'
          ? '붉은 성채 공성전이 시작되었습니다! 성문을 돌파해 파란 깃발을 꽂으세요!'
          : 'Storm the Red Castle gate and raise the Blue Flag!',
        'siege',
        now,
      );
      this.emitHud();
    } else if (!siege.active) {
      this.lastAnnouncedSiegeKey = siegeKey;
    }

    // Periodic lively AI adventurer chat
    if (now >= this.nextAiChatAt) {
      this.nextAiChatAt = now + 22000 + Math.floor(Math.random() * 18000);
      const isKo = this.lang === 'ko';
      const AI_CHATTERS: Array<{
        id: string;
        nameKo: string;
        nameEn: string;
        linesKo: string[];
        linesEn: string[];
      }> = [
        {
          id: 'ai_aria',
          nameKo: '설원궁수아리아',
          nameEn: 'FrostArcherAria',
          linesKo: [
            '엘윈 마을 콜로세움 AI 5연승 넘기니까 갑자기 엄청 쎄지네요 ㄷㄷ',
            '환생하면 저항 패널티 생기니까 성진의 제단이랑 방어구 저항 꼭 챙기세요!',
            '월드 레이드 보스 보상에서 신화 갑옷 노리는 중입니다 ㅎㅎ',
          ],
          linesEn: [
            'The Colosseum AI gets seriously fierce once you pass a 5-win streak!',
            'Make sure to stack elemental resistances before jumping into Reincarnation tiers!',
            'Farming the World Raid Boss for a Mythic armor drop right now.',
          ],
        },
        {
          id: 'ai_drake',
          nameKo: '폭풍기사드레이크',
          nameEn: 'StormKnightDrake',
          linesKo: [
            '이번 공성전 꼭 성문 부수고 20분 버프 받아야지!',
            '10화마다 나오는 요약 웹툰 다시 보니까 카단 스토리 웅장하네요',
            '무한의 탑 말퓨온한테 도전할 파티원 계신가요?',
          ],
          linesEn: [
            'Gonna breach the Siege gate next cycle for that sweet 20m combat buff!',
            'Rewatching the 10-episode Act summary webtoon really hypes the story up.',
            'Anyone pushing deeper floors at Malfuon’s Infinite Tower today?',
          ],
        },
        {
          id: 'ai_lyra',
          nameKo: '비전술사라이라',
          nameEn: 'ArcaneLyra',
          linesKo: [
            '마을 대장간이랑 도서관 건물 새로 지어지니까 한눈에 딱 보이네요!',
            '실리아 녹풍 궁극기 슬롯 터질 때마다 손맛 최고입니다',
            '패러글라이더 타고 40화 설원 절벽 날아다니는 거 너무 시원함!',
          ],
          linesEn: [
            'The redesigned Elwin Village buildings make every shop easy to spot at a glance!',
            'Celia’s Emerald Gale slot ultimate clears waves so fast!',
            'Paragliding across the winter cliffs feels amazing.',
          ],
        },
        {
          id: 'ai_thane',
          nameKo: '흑철전사테인',
          nameEn: 'IronThane',
          linesKo: [
            '골드 모아서 성진의 제단 축복부터 풀강하는 중입니다!',
            '콜로세움에서 실제 유저분이랑 PK 한 판 붙고 싶네요! 마을 투기장 오실 분?',
            '자동(AUTO) 사냥 켜두고 선술집 미니게임 구경하는 맛도 쏠쏠하네요',
          ],
          linesEn: [
            'Pouring all my gold into Star Altar blessings before the next boss!',
            'Anyone up for an online PvP duel in the Elwin Colosseum?',
            'Loving how smooth AUTO combat flows across every act.',
          ],
        },
      ];
      const speaker = AI_CHATTERS[Math.floor(Math.random() * AI_CHATTERS.length)];
      const pool = isKo ? speaker.linesKo : speaker.linesEn;
      const text = pool[Math.floor(Math.random() * pool.length)];
      this.pushChatNotification(
        speaker.id,
        isKo ? speaker.nameKo : speaker.nameEn,
        text,
        'ai',
        now,
      );
      this.emitHud();
    }
  }

  public getZoom(): number {
    return this.zoom;
  }

  public setJoystickVector(dx: number, dy: number): void {
    this.joystickVec.x = dx;
    this.joystickVec.y = dy;
    if (Math.hypot(dx, dy) > 0.15) {
      this.player.path = [];
      this.player.targetId = null;
      this.pendingLootTargetId = null;
      this.pendingChestTargetId = null;
      this.pendingNpcTargetId = null;
      this.pendingFacilityTargetId = null;
    }
  }

  public setKeyDown(code: string, down: boolean): void {
    if (down) {
      this.keysDown.add(code);
      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD'
      ) {
        this.player.path = [];
        this.player.targetId = null;
        this.pendingLootTargetId = null;
        this.pendingChestTargetId = null;
        this.pendingNpcTargetId = null;
        this.pendingFacilityTargetId = null;
      }
    } else {
      this.keysDown.delete(code);
    }
  }

  public triggerPrimaryAction(): void {
    if (!this.started || this.player.isDead || this.activeChoice || this.stageClearBanner) return;
    this.audio.unlock();
    const now = Date.now();

    const adjNpc = [...this.npcs, ...this.ambientNpcs].find(
      (n) => manhattan(n.gridX, n.gridY, this.player.gridX, this.player.gridY) <= 2,
    );
    if (adjNpc) {
      this.openNpcChoicePopup(adjNpc, now);
      return;
    }

    const nearVeh = this.getNearVehicleSpot();
    if (nearVeh && this.worldMode === 'field') {
      this.toggleVehicle(nearVeh.kind);
      return;
    }

    const adjChest = this.chests.find(
      (c) => !c.opened && manhattan(c.gridX, c.gridY, this.player.gridX, this.player.gridY) <= 1,
    );
    if (adjChest) {
      this.openChest(adjChest, now);
      return;
    }

    const nearItem = this.items.find((it) => manhattan(it.gridX, it.gridY, this.player.gridX, this.player.gridY) <= 1);
    if (nearItem) {
      this.pickupItem(nearItem, now);
      return;
    }

    let targetMob: CharacterActor | null = null;
    let bestDist = 12;
    this.forEachMob((m) => {
      if (m.isDead) return;
      const d = manhattan(m.gridX, m.gridY, this.player.gridX, this.player.gridY);
      if (d < bestDist) {
        bestDist = d;
        targetMob = m;
      }
    });

    if (targetMob) {
      const dist = manhattan(targetMob.gridX, targetMob.gridY, this.player.gridX, this.player.gridY);
      this.player.targetId = targetMob.id;
      if (dist <= 1) {
        this.performAttack(this.player, targetMob, now);
      } else {
        this.player.path = this.findLongPath(targetMob.gridX, targetMob.gridY);
      }
    }
  }

  public triggerWave(): void {
    if (!this.started || this.player.isDead) return;
    this.audio.unlock();
    const strings = getQuestStrings(this.lang);
    const now = Date.now();
    this.pushBubble(this.player.id, strings.playerWaveText, now, 2800);
    this.audio.play('chat');
    this.coop.broadcastWave(strings.playerWaveText);
  }

  public dismissBossCutin(): void {
    if (!this.bossCutin) return;
    this.bossCutin = null;
    this.bossCutinTimer = 0;
    this.emitHud();
  }

  public dismissStageClearBanner(): void {
    this.stageClearBanner = null;
    this.emitHud();
  }

  public resolveChoice(optionId: string): void {
    const choice = this.activeChoice;
    if (!choice) return;
    const now = Date.now();
    this.audio.unlock();

    if (choice.kind === 'blessing') {
      if (optionId.startsWith('active:') || optionId.startsWith('passive:')) {
        this.applySkillChoice(optionId, now);
      } else {
        this.applyBlessingChoice(optionId, now);
      }
      this.activeChoice = null;
      this.persistSave(true);
      this.emitHud();
      return;
    }

    if (choice.kind === 'loot' && this.pendingLootChoice) {
      const pending = this.pendingLootChoice;
      this.pendingLootChoice = null;
      this.activeChoice = null;
      if (optionId === 'equip') {
        this.equipItemDirectly(pending.itemKind);
      } else {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 40);
        this.pushFloatingText(this.player.x + 8, this.player.y - 6, '+40', '#4ade80', now);
        this.audio.play('heal');
      }
      this.persistSave(true);
      this.emitHud();
      return;
    }

    if (choice.kind === 'npc') {
      const npc = [...this.npcs, ...this.ambientNpcs, ...this.questMobs].find(
        (n) => n.id === this.activeNpcId,
      );
      if (optionId === 'next' && npc) {
        const lines = npc.ambientNpcDef ? npc.ambientNpcDef.lines : this.currentStageDef.npc.lines;
        const nextIdx = npc.talkIndex ?? 0;
        if (nextIdx >= lines.length) {
          this.finishStoryNpcDialogue(npc, now);
        } else {
          this.openNpcChoicePopup(npc, now);
        }
        return;
      }
      if (optionId === 'wave') {
        if (npc) this.finishStoryNpcDialogue(npc, now);
        else {
          this.activeChoice = null;
          this.activeNpcId = null;
        }
        this.triggerWave();
        this.emitHud();
        return;
      }
      if (optionId === 'close' && npc?.isStageBoss) {
        this.activeChoice = null;
        this.activeNpcId = null;
        this.player.path = [];
        this.player.targetId = null;
        this.fieldEncounterCooldownUntil = Math.max(this.fieldEncounterCooldownUntil, now + 4000);
        this.emitHud();
        return;
      }
      if (npc) {
        this.finishStoryNpcDialogue(npc, now);
      } else {
        this.activeChoice = null;
        this.activeNpcId = null;
        this.emitHud();
      }
    }
  }

  private finishStoryNpcDialogue(npc: CharacterActor, now: number): void {
    this.activeChoice = null;
    this.activeNpcId = null;
    if ((npc.isStoryNpc || npc.isStageBoss) && !npc.storyNpcTalked) {
      npc.storyNpcTalked = true;
      this.storyNpcTalked = true;
      const healAmt = Math.max(15, Math.round(this.player.maxHp * 0.25));
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
      this.pushFloatingText(
        this.player.x + 8,
        this.player.y - 8,
        this.lang === 'ko' ? '스토리 축복!' : 'STORY BLESSING!',
        '#fde047',
        now,
      );
      this.audio.play('npc-end');
    }
    if (
      npc.isStageBoss &&
      !this.pendingArenaRequest &&
      !this.player.isDead &&
      this.worldMode === 'field' &&
      !this.stageCleared
    ) {
      this.lastArenaTriggerAt = now;
      this.player.path = [];
      this.player.targetId = null;
      this.pendingArenaRequest = { mode: 'episode', episode: this.currentStageDef.episode };
    }
    this.emitHud();
  }

  public triggerBlessingChoiceForTest(): void {
    if (!this.started) this.startGame();
    this.openSkillChoice();
  }

  public triggerNpcDialogForTest(): void {
    if (!this.started) this.startGame();
    const npc =
      this.questMobs.find((m) => !m.isDead && m.isStageBoss) ||
      this.npcs.find((n) => n.isStoryNpc) ||
      this.npcs[0];
    if (!npc) return;
    npc.talkIndex = 0;
    this.openNpcChoicePopup(npc, Date.now());
  }

  public clearCurrentStageForTest(): void {
    if (!this.started) this.startGame();
    const now = Date.now();
    this.currentWaveIndex = Math.max(0, this.currentStageDef.waves.length - 1);
    for (const m of this.questMobs) {
      m.hp = 0;
      m.isDead = true;
    }
    this.completeStage(now);
  }

  public defeatCurrentBossForTest(): void {
    if (!this.started) this.startGame();
    const now = Date.now();
    this.activeChoice = null;
    this.pendingStageClearAt = 0;
    this.stageCleared = false;
    const lastWaveIdx = Math.max(0, this.currentStageDef.waves.length - 1);
    if (this.currentWaveIndex !== lastWaveIdx || this.questMobs.length === 0) {
      this.spawnWave(lastWaveIdx);
    }
    const alive = this.questMobs.filter((m) => !m.isDead);
    for (let i = 0; i < alive.length; i++) {
      const m = alive[i];
      if (i < alive.length - 1) {
        m.hp = 0;
        m.isDead = true;
      } else {
        m.hp = 0;
        this.handleDeath(m, true, now);
      }
    }
  }

  private openSkillChoice(): void {
    // Field blessing/skill popup removed per Phase 1 UX design.
    return;
  }

  private applySkillChoice(optionId: string, now: number): void {
    if (optionId.startsWith('active:')) {
      const skillId = optionId.slice('active:'.length);
      if (!this.save.activeSkills) this.save.activeSkills = {};
      const nextLv = (this.save.activeSkills[skillId] || 0) + 1;
      this.save.activeSkills[skillId] = nextLv;
      const def = QUEST_ACTIVE_SKILLS.find((s) => s.id === skillId);
      if (def) {
        this.showToast(
          this.lang === 'ko'
            ? `${def.nameKo} Lv.${nextLv} 습득!`
            : `${def.nameEn} Lv.${nextLv} Learned!`,
        );
      }
    } else if (optionId.startsWith('passive:')) {
      const skillId = optionId.slice('passive:'.length);
      if (!this.save.passiveSkills) this.save.passiveSkills = {};
      const nextLv = (this.save.passiveSkills[skillId] || 0) + 1;
      this.save.passiveSkills[skillId] = nextLv;
      const def = QUEST_PASSIVE_SKILLS.find((s) => s.id === skillId);
      if (def) {
        this.showToast(
          this.lang === 'ko'
            ? `${def.nameKo} Lv.${nextLv} 강화!`
            : `${def.nameEn} Lv.${nextLv} Upgraded!`,
        );
      }
    }
    this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 25);
    this.mp = Math.min(this.maxMp, this.mp + 20);
    this.pushFloatingText(this.player.x + 8, this.player.y - 10, 'SKILL UP!', '#38bdf8', now);
    this.audio.play('heal');
  }

  private openBlessingChoice(): void {
    // Field blessing popup removed per Phase 1 UX design.
    return;
  }

  private applyBlessingChoice(optionId: string, now: number): void {
    const b = this.getBlessings();
    if (optionId === 'swift_strike') {
      b.atkSpeedBonus = Math.min(0.6, b.atkSpeedBonus + 0.12);
      this.showToast(this.lang === 'ko' ? '신속의 일격: 공격 속도 +12%!' : 'Swift Strike: Attack Speed +12%!');
    } else if (optionId === 'vitality') {
      b.bonusMaxHp += 15;
      this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
      this.player.hp = this.player.maxHp;
      this.pushFloatingText(this.player.x + 8, this.player.y - 6, 'FULL HP', '#4ade80', now);
      this.audio.play('heal');
    } else if (optionId === 'iron_guard') {
      b.dmgReductionPct = Math.min(40, b.dmgReductionPct + 8);
      this.showToast(
        this.lang === 'ko' ? `강철 수호: 피해 감소 ${b.dmgReductionPct}%!` : `Iron Guard: -${b.dmgReductionPct}% Damage Taken!`,
      );
    } else if (optionId === 'swift_boots') {
      b.moveSpeedBonus = Math.min(0.5, b.moveSpeedBonus + 0.1);
      this.showToast(this.lang === 'ko' ? '질풍 보법: 이동 속도 +10%!' : 'Wind Step: Move Speed +10%!');
    } else if (optionId === 'firefox_spark') {
      this.player.invincibleUntil = Math.max(this.player.invincibleUntil, now + 10000);
      this.audio.play('firefox');
      this.showToast(this.lang === 'ko' ? '성진호흡 무적 10초 발동!' : 'Star-Breathing Invincibility (10s)!');
    } else if (optionId === 'battle_heal') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 60);
      this.tempAtkSpeedBoostUntil = now + 20000;
      this.pushFloatingText(this.player.x + 8, this.player.y - 6, '+60', '#4ade80', now);
      this.audio.play('heal');
    }
  }

  private scoreEquipItem(
    item: QuestEquipItem,
    equippedSnapshot?: Partial<Record<EquipSlot, QuestEquipItem>>,
  ): number {
    const rarityScore =
      item.rarity === 'mythic'
        ? 700
        : item.rarity === 'legendary'
          ? 400
          : item.rarity === 'rare'
            ? 250
            : item.rarity === 'magic'
              ? 120
              : 40;
    const affixScore = item.affixes.reduce((s, a) => s + a.value * 4, 0);
    const runeScore = (item.socketedRunes?.length || 0) * 45;
    const runewordScore = getItemActiveRunewords(item).length * 260;
    const mythicBonus = item.mythicEffect ? 420 : 0;

    // Value Lore Equipment Set synergy (2-piece / 3-piece activation across other equipped slots)
    let setSynergyScore = 0;
    const setDef = getItemEquipSet(item.baseId);
    if (setDef && equippedSnapshot) {
      const otherSlotsWithSameSet = new Set<EquipSlot>();
      for (const [slotKey, eq] of Object.entries(equippedSnapshot) as Array<[EquipSlot, QuestEquipItem | undefined]>) {
        if (!eq || slotKey === item.slot) continue;
        if (getItemEquipSet(eq.baseId)?.id === setDef.id) {
          otherSlotsWithSameSet.add(slotKey);
        }
      }
      if (otherSlotsWithSameSet.size >= 2) {
        setSynergyScore = 320; // Completes 3-piece set bonus
      } else if (otherSlotsWithSameSet.size === 1) {
        setSynergyScore = 180; // Completes 2-piece set bonus
      }
    }

    return (
      rarityScore +
      item.level * 12 +
      item.enhanceLevel * 28 +
      item.baseStat.value * 3 +
      affixScore +
      runeScore +
      runewordScore +
      mythicBonus +
      setSynergyScore
    );
  }

  private optimizeInventoryEquipment(): { equippedUpgrades: number; runesSocketed: number } {
    let equippedUpgrades = 0;
    let runesSocketed = 0;

    // 1. Auto-equip highest-scoring items (respecting Runewords, Mythic effects, and Lore Set synergies)
    const slots: EquipSlot[] = ['weapon', 'offhand', 'helmet', 'armor', 'gloves', 'boots', 'ring', 'amulet'];
    for (const slot of slots) {
      const candidates = (this.save.inventory || []).filter((i) => i.slot === slot);
      if (candidates.length === 0) continue;
      let best = candidates[0];
      let bestScore = this.scoreEquipItem(best, this.save.equipped);
      for (const c of candidates) {
        const sc = this.scoreEquipItem(c, this.save.equipped);
        if (sc > bestScore) {
          best = c;
          bestScore = sc;
        }
      }
      const cur = this.save.equipped?.[slot];
      const curScore = cur ? this.scoreEquipItem(cur, this.save.equipped) : -1;
      if (bestScore > curScore) {
        if (this.equipInventoryItem(best.uid)) {
          equippedUpgrades += 1;
        }
      }
    }

    // 2. Smart Runeword-aware auto-socketing: complete real 2/3-rune Runewords first, then fill remaining sockets
    if (this.save.runes && this.save.equipped) {
      const runePriority: QuestRuneId[] = ['abyss', 'star', 'ember', 'blood', 'frost', 'gale', 'aegis'];
      const slotPriority: EquipSlot[] = ['weapon', 'armor', 'offhand', 'ring', 'amulet', 'helmet', 'gloves', 'boots'];
      for (const slot of slotPriority) {
        const eq = this.save.equipped[slot];
        if (!eq) continue;
        const openSockets = (eq.sockets || 0) - (eq.socketedRunes?.length || 0);
        if (openSockets <= 0) continue;

        // Prefer completing a real Runeword (3-rune prioritized over 2-rune) when player owns the needed missing rune
        const completable = getCompletableRunewords(eq)
          .filter((entry) => (this.save.runes?.[entry.missingRune] || 0) > 0)
          .sort((a, b) => b.runeword.runes.length - a.runeword.runes.length);
        if (completable.length > 0) {
          const chosen = completable[0];
          if (this.socketRuneIntoItem(eq.uid, chosen.missingRune)) {
            runesSocketed += 1;
            this.pushFloatingText(
              this.player.x + 8,
              this.player.y - 30,
              this.lang === 'ko'
                ? `룬워드 각성 · ${chosen.runeword.nameKo}!`
                : `Runeword · ${chosen.runeword.nameEn}!`,
              '#c084fc',
              Date.now(),
            );
          }
        }

        while ((eq.socketedRunes?.length || 0) < (eq.sockets || 0)) {
          const nextRune = runePriority.find((rId) => (this.save.runes?.[rId] || 0) > 0);
          if (!nextRune) break;
          if (!this.socketRuneIntoItem(eq.uid, nextRune)) break;
          runesSocketed += 1;
        }
      }
    }

    return { equippedUpgrades, runesSocketed };
  }

  public autoOptimizeInventoryEquipment(): { equippedUpgrades: number; runesSocketed: number } {
    const res = this.optimizeInventoryEquipment();
    this.invalidateHeroStatsCache();
    const stats = this.getHeroTotalStats();
    this.maxMp = stats.maxMp;
    this.mp = Math.min(this.mp, this.maxMp);
    this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
    this.player.hp = Math.min(this.player.hp, this.player.maxHp);
    this.save.hp = this.player.hp;
    this.persistSave(true);
    this.emitHud();
    return res;
  }

  private withdrawBankGoldIfNeeded(targetAmount: number): number {
    const curGold = Math.max(0, Math.floor(this.save.gold || 0));
    const bankGold = Math.max(0, Math.floor(this.save.bankGold || 0));
    if (curGold >= targetAmount || bankGold <= 0) return 0;
    const pull = Math.min(bankGold, targetAmount - curGold);
    this.save.bankGold = bankGold - pull;
    this.save.gold = curGold + pull;
    return pull;
  }

  private upgradeAltarOnceForAutoRecovery(allowEmergencyFree = false): {
    upgraded: boolean;
    freeEmergency?: boolean;
    altarId?: string;
    altarNameKo?: string;
    altarNameEn?: string;
    newLevel?: number;
    cost?: number;
  } {
    const totalAvailableGold = Math.max(0, Math.floor(this.save.gold || 0)) + Math.max(0, Math.floor(this.save.bankGold || 0));
    const combatAltarIds = new Set(['altar_life', 'altar_ward', 'altar_might', 'altar_crit']);

    const pickCheapest = (filterFn: (id: string) => boolean, ignoreGold = false) => {
      let bestDef: (typeof ELWIN_ALTAR_UPGRADES)[number] | null = null;
      let bestCost = Infinity;
      for (const alt of ELWIN_ALTAR_UPGRADES) {
        if (!filterFn(alt.id)) continue;
        const lv = this.save.altarLevels?.[alt.id] || 0;
        if (lv >= alt.maxLevel) continue;
        const cost = Math.round(alt.costBase * (lv + 1));
        if ((ignoreGold || cost <= totalAvailableGold) && cost < bestCost) {
          bestCost = cost;
          bestDef = alt;
        }
      }
      return bestDef ? { def: bestDef, cost: bestCost } : null;
    };

    const picked = pickCheapest((id) => combatAltarIds.has(id)) || pickCheapest(() => true);
    if (picked) {
      this.withdrawBankGoldIfNeeded(picked.cost);
      if (this.upgradeAltar(picked.def.id)) {
        return {
          upgraded: true,
          altarId: picked.def.id,
          altarNameKo: picked.def.nameKo,
          altarNameEn: picked.def.nameEn,
          newLevel: this.save.altarLevels?.[picked.def.id] || 1,
          cost: picked.cost,
        };
      }
    }

    // Emergency Grace Blessing on 2+ consecutive deaths if player has insufficient gold
    if (allowEmergencyFree) {
      const freePick = pickCheapest((id) => combatAltarIds.has(id), true) || pickCheapest(() => true, true);
      if (freePick) {
        if (!this.save.altarLevels) this.save.altarLevels = {};
        const curLv = this.save.altarLevels[freePick.def.id] || 0;
        this.save.altarLevels[freePick.def.id] = curLv + 1;
        this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
        this.player.hp = this.player.maxHp;
        this.audio.play('achievement');
        this.persistSave(true);
        this.emitHud();
        return {
          upgraded: true,
          freeEmergency: true,
          altarId: freePick.def.id,
          altarNameKo: freePick.def.nameKo,
          altarNameEn: freePick.def.nameEn,
          newLevel: curLv + 1,
          cost: 0,
        };
      }
    }
    return { upgraded: false };
  }

  private buyAltarSetPieceOnceForAutoRecovery(): {
    purchased: boolean;
    setNameKo?: string;
    setNameEn?: string;
    pieceNameKo?: string;
    pieceNameEn?: string;
    ownedCount?: number;
    totalPieces?: number;
    cost?: number;
  } {
    const diaState = getDiaRpgState();
    const classSetDef = getAltarClassSetDef(diaState.profile.classId);
    if (!classSetDef || !classSetDef.pieces?.length) {
      return { purchased: false };
    }
    const ownedIds = new Set(diaState.profile.unlockedAltarSetPieces?.[classSetDef.id] || []);
    const nextIdx = classSetDef.pieces.findIndex((piece) => !ownedIds.has(piece.pieceId));
    if (nextIdx < 0) {
      return { purchased: false };
    }
    const nextPiece = classSetDef.pieces[nextIdx];
    const cost = getAltarSetPieceCost(nextIdx);
    const totalAvailableGold =
      Math.max(0, Math.floor(this.save.gold || 0)) + Math.max(0, Math.floor(this.save.bankGold || 0));
    if (totalAvailableGold < cost) {
      return { purchased: false };
    }
    this.withdrawBankGoldIfNeeded(cost);
    syncDiaEngineContext({ gold: Math.max(0, Math.floor(this.save.gold || 0)) });
    const res = buyAltarSetPieceWithGold(classSetDef.id, nextPiece.pieceId, nextIdx);
    if (!res.ok) {
      return { purchased: false };
    }
    this.audio.play('achievement');
    this.invalidateHeroStatsCache();
    const updatedOwned = getDiaRpgState().profile.unlockedAltarSetPieces?.[classSetDef.id] || [];
    return {
      purchased: true,
      setNameKo: classSetDef.nameKo,
      setNameEn: classSetDef.nameEn,
      pieceNameKo: nextPiece.nameKo,
      pieceNameEn: nextPiece.nameEn,
      ownedCount: updatedOwned.length,
      totalPieces: classSetDef.pieces.length,
      cost,
    };
  }

  public handleAutoDeathRespawn(): {
    deaths: number;
    optimized: boolean;
    equippedUpgrades: number;
    runesSocketed: number;
    altarUpgrades: number;
    altarNameKo?: string;
    altarNameEn?: string;
    altarNewLevel?: number;
    altarSetPiecesBought: number;
    altarSetPieceNameKo?: string;
    altarSetPieceNameEn?: string;
    potionsBought: number;
    gearEnhances: number;
  } {
    const deaths = Math.max(1, this.consecutiveAutoDeaths);

    // 1st death in AUTO mode: normal quick revive & retry without spending gold yet
    if (deaths < 2) {
      this.respawnPlayer();
      this.showToast(
        this.lang === 'ko'
          ? `자동모드 부활 (${deaths}회 사망) — 스테이지에 재도전합니다.`
          : `AUTO Revive (${deaths} death) — Retrying stage...`,
      );
      this.emitHud();
      return {
        deaths,
        optimized: false,
        equippedUpgrades: 0,
        runesSocketed: 0,
        altarUpgrades: 0,
        altarSetPiecesBought: 0,
        potionsBought: 0,
        gearEnhances: 0,
      };
    }

    // 2+ consecutive deaths (Tower or Field):
    // Move to Elwin Village, recover dropped death gold, optimize & equip best inventory gear,
    // perform Star Altar upgrade, top up potions & 1 gear enhance, then auto-return to field if AUTO was ON!
    const wasAutoPlay = this.autoPlay;
    if (this.save.droppedGoldPile && this.save.droppedGoldPile.amount > 0) {
      this.save.gold = (this.save.gold || 0) + this.save.droppedGoldPile.amount;
      this.save.droppedGoldPile = null;
    }

    this.respawnPlayer();

    // Save current field coordinates & physically move hero into Elwin Village right in front of the Star Altar!
    this.savedFieldReturn = {
      x: this.player.gridX,
      y: this.player.gridY,
      stage: this.currentStageDef.episode,
    };
    this.enterElwinHub();
    const altarFac = (this.assets.world.hubFacilities || []).find((f) => f.id === 'altar');
    if (altarFac) {
      const altarStand = this.findNearestWalkableTile(altarFac.doorX, altarFac.doorY + 1);
      this.player.gridX = altarStand.x;
      this.player.gridY = altarStand.y;
      this.player.x = this.player.gridX * TILE_SIZE;
      this.player.y = this.player.gridY * TILE_SIZE;
      this.resetTrailAroundPlayer();
      this.centerCameraImmediate();
    }

    const gearRes = this.optimizeInventoryEquipment();
    const altarRes = this.upgradeAltarOnceForAutoRecovery(true);
    let altarUpgrades = altarRes.upgraded ? 1 : 0;
    // Perform a 2nd paid Star Altar upgrade if the player still has plenty of gold!
    const altarRes2 = this.upgradeAltarOnceForAutoRecovery(false);
    if (altarRes2.upgraded) altarUpgrades += 1;
    // Purchase all affordable Class Set Imprint pieces at the Star Altar (up to full set)
    let altarSetPiecesBought = 0;
    let lastSetRes = this.buyAltarSetPieceOnceForAutoRecovery();
    if (lastSetRes.purchased) {
      altarSetPiecesBought += 1;
      for (let step = 1; step < 6; step++) {
        const nextSetRes = this.buyAltarSetPieceOnceForAutoRecovery();
        if (!nextSetRes.purchased) break;
        altarSetPiecesBought += 1;
        lastSetRes = nextSetRes;
      }
    }

    let potionsBought = 0;
    let gearEnhances = 0;

    this.withdrawBankGoldIfNeeded(250);
    while ((this.save.hpPotions ?? 0) < 5 && (this.save.gold || 0) >= 25) {
      if (!this.buyPotion('hp', 1)) break;
      potionsBought += 1;
    }
    while ((this.save.mpPotions ?? 0) < 5 && (this.save.gold || 0) >= 25) {
      if (!this.buyPotion('mp', 1)) break;
      potionsBought += 1;
    }
    for (const slot of ['weapon', 'armor', 'offhand'] as const) {
      const eq = this.save.equipped?.[slot];
      if (eq && this.enhanceInventoryItem(eq.uid)) {
        gearEnhances += 1;
        break;
      }
    }

    this.invalidateHeroStatsCache();
    const stats = this.getHeroTotalStats();
    this.maxMp = stats.maxMp;
    this.mp = this.maxMp;
    this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
    this.player.hp = this.player.maxHp;
    this.save.hp = this.player.hp;
    this.consecutiveAutoDeaths = 0;
    this.persistSave(true);

    const now = Date.now();
    const lastAltar = altarRes2.upgraded ? altarRes2 : altarRes;
    if (lastAltar.upgraded) {
      this.pushFloatingText(
        this.player.x + 8,
        this.player.y - 14,
        this.lang === 'ko'
          ? `★ 제단 강화 ${lastAltar.altarNameKo} Lv.${lastAltar.newLevel}!`
          : `★ Altar ${lastAltar.altarNameEn} Lv.${lastAltar.newLevel}!`,
        '#fde047',
        now,
      );
    }
    if (lastSetRes.purchased) {
      this.pushFloatingText(
        this.player.x + 8,
        this.player.y - (lastAltar.upgraded ? 38 : 14),
        this.lang === 'ko'
          ? `✦ 세트 각인 ${lastSetRes.pieceNameKo} (${lastSetRes.ownedCount}/${lastSetRes.totalPieces})!`
          : `✦ Set Imprint ${lastSetRes.pieceNameEn} (${lastSetRes.ownedCount}/${lastSetRes.totalPieces})!`,
        '#4ade80',
        now,
      );
    }
    if (gearRes.equippedUpgrades > 0 || gearEnhances > 0) {
      this.pushFloatingText(
        this.player.x + 8,
        this.player.y - 26,
        this.lang === 'ko'
          ? `장비 최적화 +${gearRes.equippedUpgrades + gearEnhances}`
          : `Gear Optimized +${gearRes.equippedUpgrades + gearEnhances}`,
        '#38bdf8',
        now,
      );
    }

    const setTagKo = lastSetRes.purchased
      ? `세트 각인 +${altarSetPiecesBought} (${lastSetRes.pieceNameKo} ${lastSetRes.ownedCount}/${lastSetRes.totalPieces})`
      : '';
    const setTagEn = lastSetRes.purchased
      ? `Set Imprint +${altarSetPiecesBought} (${lastSetRes.pieceNameEn} ${lastSetRes.ownedCount}/${lastSetRes.totalPieces})`
      : '';
    const altarTagKo = lastAltar.upgraded
      ? `성진의 제단 +${altarUpgrades}강 (${lastAltar.altarNameKo} Lv.${lastAltar.newLevel}${altarRes.freeEmergency ? ' · 긴급 가호' : ''})${setTagKo ? ` · ${setTagKo}` : ''}`
      : setTagKo || '제단 최대치 도달';
    const altarTagEn = lastAltar.upgraded
      ? `Star Altar +${altarUpgrades} (${lastAltar.altarNameEn} Lv.${lastAltar.newLevel}${altarRes.freeEmergency ? ' · Emergency Grace' : ''})${setTagEn ? ` · ${setTagEn}` : ''}`
      : setTagEn || 'Altar maxed';

    // Open Star Altar modal visibly so the player sees the upgraded Altar levels & stats!
    this.pendingFacilityModal = 'altar';
    this.showToast(
      this.lang === 'ko'
        ? `엘윈 성진의 제단 자동 정비 완료! (${deaths}연속 사망) · 장비 최적화(${gearRes.equippedUpgrades}건) · ${altarTagKo}`
        : `Elwin Star Altar Pit-Stop! (${deaths} deaths) · Gear (${gearRes.equippedUpgrades}) · ${altarTagEn}`,
    );

    if (wasAutoPlay) {
      this.autoPlay = true;
      window.setTimeout(() => {
        if (this.pendingFacilityModal === 'altar' && this.autoPlay) {
          this.pendingFacilityModal = null;
          this.emitHud();
        }
      }, 2000);
      window.setTimeout(() => {
        if (!this.player.isDead && this.autoPlay) {
          this.pendingFacilityModal = null;
          this.returnToFieldFromHub();
        }
      }, 2800);
    }
    this.emitHud();

    return {
      deaths,
      optimized: true,
      equippedUpgrades: gearRes.equippedUpgrades,
      runesSocketed: gearRes.runesSocketed,
      altarUpgrades,
      altarNameKo: lastAltar.altarNameKo,
      altarNameEn: lastAltar.altarNameEn,
      altarNewLevel: lastAltar.newLevel,
      altarSetPiecesBought,
      altarSetPieceNameKo: lastSetRes.pieceNameKo,
      altarSetPieceNameEn: lastSetRes.pieceNameEn,
      potionsBought,
      gearEnhances,
    };
  }

  public autoEquipAndUpgradeAtHub(): {
    equippedUpgrades: number;
    altarUpgrades: number;
    traitUpgrades: number;
    gearEnhances: number;
    potionsBought: number;
  } {
    const { equippedUpgrades } = this.optimizeInventoryEquipment();
    let altarUpgrades = 0;
    let traitUpgrades = 0;
    let gearEnhances = 0;
    let potionsBought = 0;

    // 2. If Elwin Hub is unlocked, spend gold (and withdraw from bankGold if needed) on Altar, Potions, Hero Traits, and Gear Enhancement
    if (this.isElwinHubUnlocked()) {
      for (let step = 0; step < 2; step++) {
        const altRes = this.upgradeAltarOnceForAutoRecovery();
        if (!altRes.upgraded) break;
        altarUpgrades += 1;
      }
      for (let step = 0; step < 6; step++) {
        const setRes = this.buyAltarSetPieceOnceForAutoRecovery();
        if (!setRes.purchased) break;
        altarUpgrades += 1;
      }

      this.withdrawBankGoldIfNeeded(250);
      while ((this.save.hpPotions ?? 0) < 5 && (this.save.gold || 0) >= 25) {
        if (!this.buyPotion('hp', 1)) break;
        potionsBought += 1;
      }
      while ((this.save.mpPotions ?? 0) < 5 && (this.save.gold || 0) >= 25) {
        if (!this.buyPotion('mp', 1)) break;
        potionsBought += 1;
      }

      const hero = getQuestHeroDef(this.save.selectedHero || 'kadan');
      for (let step = 0; step < 2; step++) {
        let cheapestTraitId: string | null = null;
        let cheapestTraitCost = Infinity;
        for (const tr of hero.traits) {
          const lv = this.save.heroTraits?.[tr.id] || 0;
          if (lv >= tr.maxLevel) continue;
          if (tr.requires && (this.save.heroTraits?.[tr.requires] || 0) <= 0) continue;
          const cost = Math.round(tr.costBase * (lv + 1));
          if (cost <= (this.save.gold || 0) && cost < cheapestTraitCost) {
            cheapestTraitCost = cost;
            cheapestTraitId = tr.id;
          }
        }
        if (!cheapestTraitId || !this.upgradeHeroTrait(cheapestTraitId)) break;
        traitUpgrades += 1;
      }

      for (const slot of ['weapon', 'armor', 'offhand'] as const) {
        const eq = this.save.equipped?.[slot];
        if (eq && this.enhanceInventoryItem(eq.uid)) {
          gearEnhances += 1;
          break;
        }
      }
    }

    this.invalidateHeroStatsCache();
    const stats = this.getHeroTotalStats();
    this.maxMp = stats.maxMp;
    this.mp = this.maxMp;
    this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
    this.player.hp = this.player.maxHp;
    this.save.hp = this.player.hp;
    this.persistSave(true);
    this.emitHud();
    return { equippedUpgrades, altarUpgrades, traitUpgrades, gearEnhances, potionsBought };
  }

  public respawnAndUpgradeInHub(autoReturnToField = false): void {
    this.respawnPlayer();
    const res = this.autoEquipAndUpgradeAtHub();
    const totalOps =
      res.equippedUpgrades + res.altarUpgrades + res.traitUpgrades + res.gearEnhances + res.potionsBought;

    if (!autoReturnToField && this.isElwinHubUnlocked()) {
      this.savedFieldReturn = {
        x: this.player.gridX,
        y: this.player.gridY,
        stage: this.currentStageDef.episode,
      };
      this.enterElwinHub();
    }

    if (totalOps > 0) {
      this.showToast(
        this.lang === 'ko'
          ? `엘윈 마을 정비 완료! 장비 ${res.equippedUpgrades} · 강화 ${res.altarUpgrades + res.traitUpgrades + res.gearEnhances} · 물약 ${res.potionsBought} 보충!`
          : `Hub Auto-Upgrade! Gear ${res.equippedUpgrades} · Upgrades ${res.altarUpgrades + res.traitUpgrades + res.gearEnhances} · Potions ${res.potionsBought}!`,
      );
    }
    this.emitHud();
  }

  private findSafeRespawnTile(): { x: number; y: number } {
    const stage = this.currentStageDef;
    const bounds = stage.arenaBounds;
    const minX = Math.max(2, bounds.x + 1);
    const maxX = Math.min(this.width - 3, bounds.x + bounds.w - 2);
    const minY = Math.max(2, bounds.y + 1);
    const maxY = Math.min(this.height - 3, bounds.y + bounds.h - 2);

    const threats = this.allMobs.filter((m) => !m.isDead);
    const stageBoss = this.questMobs.find((m) => !m.isDead && m.isStageBoss) || null;
    const bossX = stageBoss ? stageBoss.gridX : stage.worldPos.x;
    const bossY = stageBoss ? stageBoss.gridY : stage.worldPos.y;

    // Anchor BFS at the nearest walkable tile to the current episode's boss/objective,
    // strictly inside this episode's arenaBounds & regionId so respawn NEVER crosses into another episode!
    const anchor = this.findNearestWalkableTile(bossX, bossY, [], stage.regionId);
    const visited = new Set<number>();
    const queue: Array<{ x: number; y: number; dist: number }> = [{ x: anchor.x, y: anchor.y, dist: 0 }];
    visited.add(anchor.y * this.width + anchor.x);

    const scoreTile = (tx: number, ty: number) => {
      const bossDist = manhattan(tx, ty, bossX, bossY);
      let minMobDist = 99;
      for (const m of threats) {
        const d = manhattan(tx, ty, m.gridX, m.gridY);
        if (d < minMobDist) minMobDist = d;
      }
      return { bossDist, minMobDist };
    };

    let bestPt = anchor;
    let bestRank = -Infinity;

    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      const { bossDist, minMobDist } = scoreTile(cur.x, cur.y);

      // Ideal safe tile: strictly inside same episode, BFS-reachable to boss,
      // 9..13 tiles away from boss and >= 6 tiles away from all living mobs.
      const inIdealBand = bossDist >= 9 && bossDist <= 14;
      const safeFromBoss = bossDist >= 8;
      const safeFromMobs = minMobDist >= 6;
      const rank =
        (safeFromBoss ? 10000 : bossDist * 900) +
        (safeFromMobs ? 4000 : minMobDist * 500) +
        (inIdealBand ? 1500 : 0) -
        Math.abs(bossDist - 11) * 40 +
        Math.min(minMobDist, 12) * 25;

      if (rank > bestRank) {
        bestRank = rank;
        bestPt = { x: cur.x, y: cur.y };
      }

      if (cur.dist >= 28) continue;
      const neighbors: Array<[number, number]> = [
        [cur.x + 1, cur.y],
        [cur.x - 1, cur.y],
        [cur.x, cur.y + 1],
        [cur.x, cur.y - 1],
      ];
      for (const [nx, ny] of neighbors) {
        if (nx < minX || nx > maxX || ny < minY || ny > maxY) continue;
        const key = ny * this.width + nx;
        if (visited.has(key)) continue;
        if (!this.isWalkable(nx, ny)) continue;
        visited.add(key);
        queue.push({ x: nx, y: ny, dist: cur.dist + 1 });
      }
    }

    return bestPt;
  }

  public respawnPlayer(): void {
    if (!this.player.isDead) return;
    const now = Date.now();
    this.audio.unlock();
    this.droppedGoldOnDeath = 0;
    this.pendingArenaRequest = null;
    this.player.isDead = false;
    this.player.isDyingAnim = false;
    this.player.spriteId = this.save.armor;
    this.player.hp = this.player.maxHp;
    this.mp = this.maxMp;
    const pt = this.findSafeRespawnTile();
    this.player.gridX = pt.x;
    this.player.gridY = pt.y;
    this.player.spawnX = pt.x;
    this.player.spawnY = pt.y;
    this.player.x = pt.x * TILE_SIZE;
    this.player.y = pt.y * TILE_SIZE;
    this.player.path = [];
    this.player.targetId = null;
    this.player.animState = 'idle';
    this.player.invincibleUntil = now + 3500;
    this.fieldEncounterCooldownUntil = now + 4500;
    this.lastArenaTriggerAt = now;
    // Clear aggro from any mobs that were chasing the player so combat does not restart immediately on respawn
    this.forEachMob((mob) => {
      if (mob.targetId === this.player.id) {
        mob.targetId = null;
        mob.path = [];
      }
    });
    this.save.totalRevives += 1;
    this.save.hp = this.player.hp;
    this.resetTrailAroundPlayer();
    this.updateCurrentRegion();
    this.audio.play('revive');
    this.centerCameraImmediate();
    this.persistSave(true);
    this.emitHud();
  }

  // =========================================================================
  // Long-Distance Open-World A* Pathfinding Helper (Amphibious Land + Ship)
  // =========================================================================

  /** Identify which landmass a field tile belongs to: 0 = Mainland, 1 = Deserted Island (NE), 2 = Wind Isle (SE) */
  private getLandmassId(x: number, y: number): 0 | 1 | 2 {
    if (x >= 204) {
      return y < 128 ? 1 : 2;
    }
    return 0;
  }

  private findNearestWaterTile(cx: number, cy: number, maxRadius = 18): { x: number; y: number } | null {
    if (isShipNavigableTile(this.assets.world, this.collisionGrid, cx, cy)) {
      return { x: cx, y: cy };
    }
    for (let r = 1; r <= maxRadius; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          const nx = cx + dx;
          const ny = cy + dy;
          if (
            nx >= 2 &&
            ny >= 2 &&
            nx < this.worldWidth - 2 &&
            ny < this.worldHeight - 2 &&
            isShipNavigableTile(this.assets.world, this.collisionGrid, nx, ny)
          ) {
            return { x: nx, y: ny };
          }
        }
      }
    }
    return null;
  }

  /** Pick the best coastal embarkation shore tile for crossing Siren Strait between landmasses */
  private getStraitEmbarkShore(fromMass: 0 | 1 | 2, toMass: 0 | 1 | 2, goalX: number, goalY: number): { x: number; y: number } {
    if (fromMass === 0) {
      // Mainland -> Wind Isle or Deserted Island: pick East Coast (Black Sanctum) or South Coast (Dragon's Cavern)
      const eastDock = { x: 192, y: 128 };
      const southDock = { x: 160, y: 184 };
      const dEast = manhattan(this.player.gridX, this.player.gridY, eastDock.x, eastDock.y);
      const dSouth = manhattan(this.player.gridX, this.player.gridY, southDock.x, southDock.y);
      return dSouth + 12 < dEast ? southDock : eastDock;
    }
    if (fromMass === 2) {
      if (toMass === 1) return { x: 238, y: 152 }; // Wind Isle North Coast -> Deserted Island
      return goalY >= 150 ? { x: 214, y: 174 } : { x: 214, y: 156 }; // Wind Isle West/SW Coast -> Mainland
    }
    // Deserted Island -> Wind Isle or Mainland
    return { x: 242, y: 100 };
  }

  private findLongPath(goalX: number, goalY: number): Array<{ x: number; y: number }> {
    // 1. Sailing across Siren Strait (activeVehicle === 'ship')
    if (this.worldMode === 'field' && this.activeVehicle === 'ship') {
      const waterGoal = isShipNavigableTile(this.assets.world, this.collisionGrid, goalX, goalY)
        ? { x: goalX, y: goalY }
        : this.findNearestWaterTile(goalX, goalY, 24);
      if (waterGoal) {
        const wDist = manhattan(this.player.gridX, this.player.gridY, waterGoal.x, waterGoal.y);
        if (wDist <= 90) {
          const directWater = findGridPath(
            this.width,
            this.height,
            (x, y) => !this.isWalkable(x, y),
            this.player.gridX,
            this.player.gridY,
            waterGoal.x,
            waterGoal.y,
            1800,
          );
          if (directWater.length > 0) return directWater;
        }
        for (const stepDist of [36, 20, 10]) {
          const ratio = stepDist / Math.max(1, wDist);
          const midX = Math.round(this.player.gridX + (waterGoal.x - this.player.gridX) * ratio);
          const midY = Math.round(this.player.gridY + (waterGoal.y - this.player.gridY) * ratio);
          const subWater = this.findNearestWaterTile(midX, midY, 14);
          if (!subWater) continue;
          const p = findGridPath(
            this.width,
            this.height,
            (x, y) => !this.isWalkable(x, y),
            this.player.gridX,
            this.player.gridY,
            subWater.x,
            subWater.y,
            1000,
          );
          if (p.length > 0) return p;
        }
      }
      return [];
    }

    // 2. Amphibious Strait Crossing Check (Land -> Island or Island -> Land)
    if (this.worldMode === 'field' && this.activeVehicle !== 'paraglider') {
      const myMass = this.getLandmassId(this.player.gridX, this.player.gridY);
      const goalMass = this.getLandmassId(goalX, goalY);
      if (myMass !== goalMass) {
        const embark = this.getStraitEmbarkShore(myMass, goalMass, goalX, goalY);
        const nearWater = this.findNearestWaterTile(this.player.gridX, this.player.gridY, 3);
        const distToEmbark = manhattan(this.player.gridX, this.player.gridY, embark.x, embark.y);
        // Auto-board ship as soon as Kadan reaches the embarkation shore (or adjacent coast facing the strait)
        if (nearWater && (distToEmbark <= 8 || (myMass === 0 && this.player.gridX >= 152) || myMass !== 0)) {
          this.mountVehicle('ship');
          if (this.activeVehicle === 'ship') {
            return this.findLongPath(goalX, goalY);
          }
        }
        // Otherwise walk on land toward the coastal embarkation shore first
        goalX = embark.x;
        goalY = embark.y;
      }
    }

    const dist = manhattan(this.player.gridX, this.player.gridY, goalX, goalY);
    if (dist <= 65) {
      return findGridPath(
        this.width,
        this.height,
        (x, y) => !this.isWalkable(x, y),
        this.player.gridX,
        this.player.gridY,
        goalX,
        goalY,
        1200,
      );
    }
    // Step toward an intermediate walkable point along the vector
    for (const stepDist of [32, 18, 10]) {
      const ratio = stepDist / Math.max(1, dist);
      const midX = Math.round(this.player.gridX + (goalX - this.player.gridX) * ratio);
      const midY = Math.round(this.player.gridY + (goalY - this.player.gridY) * ratio);
      const subGoal = this.findNearestWalkableTile(midX, midY);
      const path = findGridPath(
        this.width,
        this.height,
        (x, y) => !this.isWalkable(x, y),
        this.player.gridX,
        this.player.gridY,
        subGoal.x,
        subGoal.y,
        750,
      );
      if (path.length > 0) return path;
    }
    return [];
  }

  // =========================================================================
  // Canvas Tap & Interaction
  // =========================================================================

  public handleCanvasTap(clientX: number, clientY: number): void {
    if (!this.started || !this.canvas) return;
    if (!this.worldMapOverview && (this.player.isDead || this.activeChoice || this.stageClearBanner)) return;
    this.audio.unlock();

    const rect = this.canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const tilePx = TILE_SIZE * this.zoom;
    const worldX = Math.floor((px + this.cameraX * tilePx) / tilePx);
    const worldY = Math.floor((py + this.cameraY * tilePx) / tilePx);

    // In-game 100% Full World Map Overview: click any village building signboard/footprint OR region to travel & restore default zoom
    if (this.worldMapOverview) {
      const clampedX = Math.max(0, Math.min(this.width - 1, worldX));
      const clampedY = Math.max(0, Math.min(this.height - 1, worldY));

      // Priority 0: Check the 4 Elwin Base Village town-management houses drawn directly on the lower map land
      const townPad = 6;
      const clickedTownHouse = this.worldMapTownHouseHitRects.find(
        (r) =>
          px >= r.x - townPad &&
          px <= r.x + r.w + townPad &&
          py >= r.y - townPad &&
          py <= r.y + r.h + townPad,
      );
      if (clickedTownHouse) {
        this.audio.unlock();
        this.onTownDistrictClickCb?.(clickedTownHouse.id);
        return;
      }
      if (this.selectedTownDistrictId !== null) {
        this.selectedTownDistrictId = null;
        this.onTownDistrictClickCb?.(null);
      }

      // Priority 1: Check Elwin Base Village building signboards & footprints on the World Map
      const hitPad = 4;
      const clickedSign = this.worldMapFacilityHitRects.find(
        (r) =>
          px >= r.x - hitPad &&
          px <= r.x + r.w + hitPad &&
          py >= r.y - hitPad &&
          py <= r.y + r.h + hitPad,
      );
      const clickedFootprint = !clickedSign
        ? (this.assets.world.hubFacilities || []).find(
            (f) =>
              (clampedX >= f.x - 1 && clampedX <= f.x + 7 && clampedY >= f.y - 1 && clampedY <= f.y + 10) ||
              manhattan(clampedX, clampedY, f.doorX, f.doorY) <= 2,
          )
        : undefined;
      const targetFac = clickedSign?.fac || clickedFootprint;
      if (targetFac) {
        this.travelToHubFacility(targetFac.id);
        return;
      }

      const regions = this.assets.world.regions || [];
      const clickedReg = regions.find(
        (r) => clampedX >= r.x && clampedX <= r.x + r.w && clampedY >= r.y && clampedY <= r.y + r.h,
      );
      this.raidAutoHuntLocked = false;
      if (this.activeVehicle === 'ship') {
        this.activeVehicle = 'none';
        this.player.vehicle = 'none';
      }
      let dest = { x: clampedX, y: clampedY };
      if (!this.isLandWalkable(clampedX, clampedY)) {
        if (clickedReg) {
          dest = this.findNearestLandTile(clampedX, clampedY, clickedReg.id);
        } else {
          // Find nearest region center if user clicked far out in open ocean
          let bestReg = regions[0];
          let bestDist = Infinity;
          for (const r of regions) {
            const cx = r.x + r.w / 2;
            const cy = r.y + r.h / 2;
            const d = Math.hypot(clampedX - cx, clampedY - cy);
            if (d < bestDist) {
              bestDist = d;
              bestReg = r;
            }
          }
          dest = bestReg
            ? this.findNearestLandTile(
                bestReg.x + Math.floor(bestReg.w / 2),
                bestReg.y + Math.floor(bestReg.h / 2),
                bestReg.id,
              )
            : this.findNearestWalkableTile(clampedX, clampedY);
        }
      }
      this.worldMapOverview = false;
      this.zoom = Math.max(0.07, Math.min(6.0, Number(this.preOverviewZoom.toFixed(3))));
      this.teleportTo(dest.x, dest.y);
      this.audio.play('teleport');
      const arrivedReg = this.assets.world.regions.find((r) => r.id === this.currentRegionId);
      const regName = arrivedReg
        ? this.lang === 'ko'
          ? arrivedReg.nameKo
          : arrivedReg.nameEn
        : '';
      if (regName) {
        this.showToast(
          this.lang === 'ko' ? `${regName}(으)로 이동했습니다.` : `Traveled to ${regName}.`,
        );
      }
      return;
    }

    if (worldX < 0 || worldY < 0 || worldX >= this.width || worldY >= this.height) return;

    const now = Date.now();
    this.pendingLootTargetId = null;
    this.pendingChestTargetId = null;
    this.pendingNpcTargetId = null;

    // Hub / Tavern interactions take priority when inside Elwin Base Village or Tavern Interior
    if (this.worldMode === 'elwin_hub') {
      // Check Central Return Portal click
      if (manhattan(worldX, worldY, ELWIN_HUB_SIZE.portalX, ELWIN_HUB_SIZE.portalY) <= 1) {
        this.toggleTownPortal();
        return;
      }
      // Check clicking any roaming Elwin villager NPC -> immediate friendly chat bubble!
      const clickedRoamer = this.elwinRoamingNpcs.find((r) => {
        const gx = Math.round(r.x / TILE_SIZE);
        const gy = Math.round(r.y / TILE_SIZE);
        return manhattan(worldX, worldY, gx, gy) <= 1;
      });
      if (clickedRoamer) {
        const lines = this.lang === 'ko' ? clickedRoamer.def.linesKo : clickedRoamer.def.linesEn;
        const line = lines[clickedRoamer.lineIdx % lines.length];
        clickedRoamer.lineIdx += 1;
        clickedRoamer.chatText = line;
        clickedRoamer.chatUntil = now + 4800;
        clickedRoamer.nextChatAt = now + 9000;
        clickedRoamer.waitUntil = Math.max(clickedRoamer.waitUntil, now + 2600);
        clickedRoamer.animState = 'idle';
        const nm = this.lang === 'ko' ? clickedRoamer.def.nameKo : clickedRoamer.def.nameEn;
        this.showToast(`${nm}: "${line}"`, 3200);
        return;
      }
      // Check clicking any of the 7 facility buildings or NPCs
      const clickedFac = ELWIN_HUB_FACILITIES.find(
        (f) =>
          (worldX >= f.x && worldX < f.x + Math.ceil(f.wTiles) && worldY >= f.y && worldY < f.y + Math.ceil(f.hTiles)) ||
          manhattan(worldX, worldY, f.npcX, f.npcY) <= 1 ||
          manhattan(worldX, worldY, f.doorX, f.doorY) <= 1,
      );
      if (clickedFac) {
        this.tapMarker = { x: clickedFac.doorX, y: clickedFac.doorY, expiresAt: now + 900 };
        if (
          manhattan(this.player.gridX, this.player.gridY, clickedFac.doorX, clickedFac.doorY) <= 2 ||
          manhattan(this.player.gridX, this.player.gridY, clickedFac.npcX, clickedFac.npcY) <= 2
        ) {
          this.activateElwinFacility(clickedFac.id);
        } else {
          this.pendingFacilityTargetId = clickedFac.id;
          this.player.path = this.findLongPath(clickedFac.doorX, clickedFac.doorY);
        }
        return;
      }
      if (this.isWalkable(worldX, worldY)) {
        this.tapMarker = { x: worldX, y: worldY, expiresAt: now + 900 };
        this.player.path = this.findLongPath(worldX, worldY);
      }
      return;
    }

    if (this.worldMode === 'tavern_interior') {
      // Check South Exit Doorway back to Elwin Hub
      if (manhattan(worldX, worldY, TAVERN_INTERIOR_SIZE.exitX, TAVERN_INTERIOR_SIZE.exitY) <= 1) {
        this.tapMarker = { x: TAVERN_INTERIOR_SIZE.exitX, y: TAVERN_INTERIOR_SIZE.exitY, expiresAt: now + 900 };
        if (manhattan(this.player.gridX, this.player.gridY, TAVERN_INTERIOR_SIZE.exitX, TAVERN_INTERIOR_SIZE.exitY) <= 2) {
          this.exitTavernToHub();
        } else {
          this.player.path = this.findLongPath(TAVERN_INTERIOR_SIZE.exitX, TAVERN_INTERIOR_SIZE.exitY);
        }
        return;
      }
      // Check 6 Webtoon Tavern NPCs
      const clickedNpc = TAVERN_NPCS.find(
        (n) => manhattan(worldX, worldY, n.x, n.y) <= 1 || (n.x === worldX && n.y - 1 === worldY),
      );
      if (clickedNpc) {
        this.tapMarker = { x: clickedNpc.x, y: clickedNpc.y, expiresAt: now + 900 };
        this.activateTavernNpc(clickedNpc);
        return;
      }
      if (this.isWalkable(worldX, worldY)) {
        this.tapMarker = { x: worldX, y: worldY, expiresAt: now + 900 };
        this.player.path = this.findLongPath(worldX, worldY);
      }
      return;
    }

    if (this.worldMode === 'library_interior') {
      if (manhattan(worldX, worldY, LIBRARY_INTERIOR_SIZE.exitX, LIBRARY_INTERIOR_SIZE.exitY) <= 1) {
        this.tapMarker = { x: LIBRARY_INTERIOR_SIZE.exitX, y: LIBRARY_INTERIOR_SIZE.exitY, expiresAt: now + 900 };
        if (manhattan(this.player.gridX, this.player.gridY, LIBRARY_INTERIOR_SIZE.exitX, LIBRARY_INTERIOR_SIZE.exitY) <= 2) {
          this.exitLibraryToHub();
        } else {
          this.player.path = this.findLongPath(LIBRARY_INTERIOR_SIZE.exitX, LIBRARY_INTERIOR_SIZE.exitY);
        }
        return;
      }
      const clickedLib = LIBRARY_LIBRARIANS.find(
        (n) => manhattan(worldX, worldY, n.x, n.y) <= 2 || (n.x === worldX && n.y - 1 === worldY),
      );
      if (clickedLib) {
        this.tapMarker = { x: clickedLib.x, y: clickedLib.y, expiresAt: now + 900 };
        this.activateLibraryNpc(clickedLib);
        return;
      }
      if (this.isWalkable(worldX, worldY)) {
        this.tapMarker = { x: worldX, y: worldY, expiresAt: now + 900 };
        this.player.path = this.findLongPath(worldX, worldY);
      }
      return;
    }

    // 0. If in PK duel and tapping opponent, attack or chase opponent
    if (this.activePkDuel) {
      const opp = this.peers.get(this.activePkDuel.opponentPeerId);
      if (
        opp &&
        (Math.hypot(
          px - ((opp.x + 8) * this.zoom - this.cameraX * tilePx),
          py - ((opp.y + 4) * this.zoom - this.cameraY * tilePx),
        ) <= Math.max(20, 14 * this.zoom) ||
          (opp.gridX === worldX && opp.gridY === worldY))
      ) {
        this.tapMarker = { x: opp.gridX, y: opp.gridY, expiresAt: now + 900 };
        this.player.targetId = opp.id;
        if (manhattan(this.player.gridX, this.player.gridY, opp.gridX, opp.gridY) <= 2) {
          this.performPkAttack(opp, now);
        } else {
          this.player.path = this.findLongPath(opp.gridX, opp.gridY);
        }
        return;
      }
    }

    // 0a. Elwin Base Village 4 town-management houses (1-click reward collection & mini control bar in field view)
    if (this.worldMode === 'field') {
      const fPad = 6;
      const clickedFieldHouse = this.fieldTownHouseHitRects.find(
        (r) =>
          px >= r.x - fPad &&
          px <= r.x + r.w + fPad &&
          py >= r.y - fPad &&
          py <= r.y + r.h + fPad,
      );
      if (clickedFieldHouse) {
        this.onTownDistrictClickCb?.(clickedFieldHouse.id);
        return;
      }
      if (this.selectedTownDistrictId !== null) {
        this.selectedTownDistrictId = null;
        this.onTownDistrictClickCb?.(null);
      }
    }

    // 0a-2. Clickable lake/sea fish schools -> open boat-style fishing minigame
    const fishRects = (this as any).__diaFishHitRects as Array<{ x: number; y: number; w: number; h: number; tx: number; ty: number }> | undefined;
    if (this.worldMode === 'field' && Array.isArray(fishRects)) {
      const fishPad = 16;
      const hitFish = fishRects.find(
        (r) => px >= r.x - fishPad && px <= r.x + r.w + fishPad && py >= r.y - fishPad && py <= r.y + r.h + fishPad,
      );
      if (hitFish) {
        this.triggerLakeFishing(hitFish.tx, hitFish.ty);
        return;
      }
    }

    // 0b. Real online peers & stage AI players (clicking any player joins them in AUTO play!)
    const clickableAllies = [...Array.from(this.peers.values()), ...this.aiPlayers];
    const clickedAlly =
      clickableAllies.find((a) => {
        const ax = (a.x + 8) * this.zoom - this.cameraX * tilePx;
        const ay = (a.y + 4) * this.zoom - this.cameraY * tilePx;
        return Math.hypot(px - ax, py - ay) <= Math.max(18, 13 * this.zoom);
      }) ||
      clickableAllies.find((a) => a.gridX === worldX && (a.gridY === worldY || a.gridY - 1 === worldY));
    if (clickedAlly) {
      this.tapMarker = { x: clickedAlly.gridX, y: clickedAlly.gridY, expiresAt: now + 900 };
      this.followAllyAndAutoPlay(clickedAlly.id);
      return;
    }

    // 1. Story NPC & World Ambient NPCs
    const npc =
      [...this.npcs, ...this.ambientNpcs].find(
        (n) =>
          (n.gridX === worldX && (n.gridY === worldY || n.gridY - 1 === worldY)) ||
          manhattan(n.gridX, n.gridY, worldX, worldY) <= 1,
      ) || null;
    if (npc) {
      this.player.targetId = null;
      this.tapMarker = { x: npc.gridX, y: npc.gridY, expiresAt: now + 900 };
      if (manhattan(this.player.gridX, this.player.gridY, npc.gridX, npc.gridY) <= 2) {
        this.openNpcChoicePopup(npc, now);
      } else {
        this.pendingNpcTargetId = npc.id;
        this.player.path = this.findLongPath(npc.gridX, npc.gridY);
      }
      return;
    }

    // 1b. Open-World Vehicle Spots (Horses, Carriages, Harbors, Paraglider Cliffs)
    const clickedSpot = WORLD_VEHICLE_SPOTS.find(
      (s) => manhattan(s.x, s.y, worldX, worldY) <= 1,
    );
    if (clickedSpot) {
      this.player.targetId = null;
      this.tapMarker = { x: clickedSpot.x, y: clickedSpot.y, expiresAt: now + 900 };
      if (manhattan(this.player.gridX, this.player.gridY, clickedSpot.x, clickedSpot.y) <= 2) {
        this.mountVehicle(clickedSpot.kind, clickedSpot);
      } else {
        this.player.path = this.findLongPath(clickedSpot.x, clickedSpot.y);
      }
      return;
    }

    // 1d. 3-Zone Base Village Buildings (on bottom of unified continent) — click teleports immediately to the building door & opens it!
    const clickedHubFac = (this.assets.world.hubFacilities || []).find(
      (f) =>
        (worldX >= f.x - 1 && worldX <= f.x + 7 && worldY >= f.y - 1 && worldY <= f.y + 10) ||
        manhattan(worldX, worldY, f.doorX, f.doorY) <= 2,
    );
    if (clickedHubFac) {
      this.tapMarker = { x: clickedHubFac.doorX, y: clickedHubFac.doorY, expiresAt: now + 900 };
      this.player.targetId = null;
      this.autoPlay = false;
      this.pendingHubFacilityWalkId = null;
      const doorPt = this.findNearestWalkableTile(clickedHubFac.doorX, clickedHubFac.doorY);
      this.player.gridX = doorPt.x;
      this.player.gridY = doorPt.y;
      this.player.x = doorPt.x * TILE_SIZE;
      this.player.y = doorPt.y * TILE_SIZE;
      this.player.path = [];
      this.player.animState = 'idle';
      this.resetTrailAroundPlayer();
      this.centerCameraImmediate();
      this.audio.play('teleport');
      this.broadcastSelfState(true);
      this.openFacility(clickedHubFac.id);
      return;
    }

    // 1e. Central Siege Castle Gate click -> walk or enter Siege Instance
    const siegeCastle = this.assets.world.siegeCastle;
    if (
      siegeCastle &&
      worldX >= siegeCastle.x - 1 &&
      worldX <= siegeCastle.x + siegeCastle.w + 1 &&
      worldY >= siegeCastle.y - 1 &&
      worldY <= siegeCastle.y + siegeCastle.h + 2
    ) {
      this.tapMarker = { x: siegeCastle.gateX, y: siegeCastle.gateY, expiresAt: now + 900 };
      this.player.targetId = null;
      if (manhattan(this.player.gridX, this.player.gridY, siegeCastle.gateX, siegeCastle.gateY) <= 8) {
        this.requestEnterSiegeCastle();
      } else {
        this.pendingSiegeWalk = true;
        this.player.path = this.findLongPath(siegeCastle.gateX, siegeCastle.gateY);
      }
      return;
    }

    // 1b-2. Whimsydale Rainbow Portal click -> enter Secret Whimsydale Tower Dungeon!
    if (this.whimsyPortal && now < this.whimsyPortal.expiresAt) {
      if (Math.hypot(worldX - this.whimsyPortal.gridX, worldY - this.whimsyPortal.gridY) <= 2.4) {
        this.tapMarker = { x: this.whimsyPortal.gridX, y: this.whimsyPortal.gridY, expiresAt: now + 900 };
        this.enterWhimsydale();
        return;
      }
    }

    // 1b-3. Field Rainbow Goblin click -> chase & hit (kill opens Whimsydale Portal!)
    if (this.rainbowGoblin && this.rainbowGoblin.hp > 0) {
      if (Math.hypot(worldX - this.rainbowGoblin.gridX, worldY - this.rainbowGoblin.gridY) <= 2.4) {
        this.tapMarker = { x: this.rainbowGoblin.gridX, y: this.rainbowGoblin.gridY, expiresAt: now + 900 };
        const pDist = Math.hypot(this.player.gridX - this.rainbowGoblin.gridX, this.player.gridY - this.rainbowGoblin.gridY);
        if (pDist <= 4.2) {
          this.hitRainbowGoblin(now);
        } else {
          const standPt = this.findNearestWalkableTile(this.rainbowGoblin.gridX, this.rainbowGoblin.gridY);
          this.player.path = this.findLongPath(standPt.x, standPt.y);
        }
        return;
      }
    }

    // 1b-4. Field 3-Zone Base Village roaming villager click -> friendly chat bubble!
    if (this.fieldVillageRoamers.length > 0) {
      const clickedVillager = this.fieldVillageRoamers.find(
        (r) =>
          r.state !== 'inside_house' &&
          r.alpha > 0.3 &&
          manhattan(worldX, worldY, Math.round(r.x / TILE_SIZE), Math.round(r.y / TILE_SIZE)) <= 1,
      );
      if (clickedVillager) {
        const lines = this.lang === 'ko' ? clickedVillager.def.linesKo : clickedVillager.def.linesEn;
        const line = lines[clickedVillager.lineIdx % lines.length];
        clickedVillager.lineIdx += 1;
        clickedVillager.chatText = line;
        clickedVillager.chatUntil = now + 4800;
        clickedVillager.nextChatAt = now + 9500;
        if (clickedVillager.state === 'walking') {
          clickedVillager.state = 'idle_look';
          clickedVillager.stateStartedAt = now;
          clickedVillager.stateUntil = now + 2800;
          clickedVillager.path = [];
        }
        clickedVillager.animState = 'idle';
        const nm = this.lang === 'ko' ? clickedVillager.def.nameKo : clickedVillager.def.nameEn;
        this.showToast(`${nm}: "${line}"`, 3200);
        return;
      }
    }

    // 1c. Giant World Raid Boss click-to-attack & Raid Ground Loot click-to-pickup
    if (this.worldRaid && this.worldRaid.status === 'active') {
      const distBoss = Math.hypot(worldX - this.worldRaid.gridX, worldY - this.worldRaid.gridY);
      if (distBoss <= 3.0) {
        const curLv = Math.max(1, this.save.level || 1);
        if (curLv < 10) {
          this.showToast(
            this.lang === 'ko'
              ? `월드 레이드는 레벨 10부터 참가할 수 있습니다! (현재 Lv.${curLv})`
              : `World Raid unlocks at Lv.10! (Current: Lv.${curLv})`,
          );
          return;
        }
        this.raidAutoHuntLocked = true;
        this.player.targetId = this.worldRaid.raidId;
        this.tapMarker = { x: this.worldRaid.gridX, y: this.worldRaid.gridY, expiresAt: now + 900 };
        const pDist = Math.hypot(this.player.gridX - this.worldRaid.gridX, this.player.gridY - this.worldRaid.gridY);
        if (pDist <= 4.0) {
          this.performPlayerAttackOnWorldRaid(now);
        } else {
          const standPt = this.findNearestWalkableTile(this.worldRaid.gridX, this.worldRaid.gridY + 2);
          this.player.path = this.findLongPath(standPt.x, standPt.y);
        }
        return;
      }
    }
    const clickedRaidDrop = this.raidGroundDrops.find(
      (d) => !d.collected && manhattan(d.gridX, d.gridY, worldX, worldY) <= 1,
    );
    if (clickedRaidDrop) {
      this.tapMarker = { x: clickedRaidDrop.gridX, y: clickedRaidDrop.gridY, expiresAt: now + 900 };
      if (manhattan(this.player.gridX, this.player.gridY, clickedRaidDrop.gridX, clickedRaidDrop.gridY) <= 2) {
        this.collectRaidGroundDrop(clickedRaidDrop, now);
      } else {
        this.player.path = this.findLongPath(clickedRaidDrop.gridX, clickedRaidDrop.gridY);
      }
      return;
    }

    // 2. Quest Mobs & Field Elites
    const mob =
      this.allMobs.find((m) => !m.isDead && m.gridX === worldX && m.gridY === worldY) ||
      this.allMobs.find((m) => !m.isDead && manhattan(m.gridX, m.gridY, worldX, worldY) <= 1);
    if (mob) {
      this.player.targetId = mob.id;
      this.tapMarker = { x: mob.gridX, y: mob.gridY, expiresAt: now + 900 };
      if (mob.isStageBoss && !this.storyNpcTalked && !this.stageCleared) {
        if (manhattan(this.player.gridX, this.player.gridY, mob.gridX, mob.gridY) <= 3) {
          this.openNpcChoicePopup(mob, now);
        } else {
          this.player.path = this.findLongPath(mob.gridX, mob.gridY);
        }
        return;
      }
      if (manhattan(this.player.gridX, this.player.gridY, mob.gridX, mob.gridY) <= 1) {
        this.performAttack(this.player, mob, now);
      } else {
        this.player.path = this.findLongPath(mob.gridX, mob.gridY);
      }
      return;
    }

    // 3. Chests
    const chest = this.chests.find((c) => !c.opened && manhattan(c.gridX, c.gridY, worldX, worldY) <= 1);
    if (chest) {
      this.player.targetId = null;
      this.tapMarker = { x: chest.gridX, y: chest.gridY, expiresAt: now + 900 };
      if (manhattan(this.player.gridX, this.player.gridY, chest.gridX, chest.gridY) <= 1) {
        this.openChest(chest, now);
      } else {
        this.pendingChestTargetId = chest.id;
        this.player.path = this.findLongPath(chest.gridX, chest.gridY);
      }
      return;
    }

    // 4. Ground Loot
    const item = this.items.find((it) => manhattan(it.gridX, it.gridY, worldX, worldY) <= 1);
    if (item) {
      this.player.targetId = null;
      this.tapMarker = { x: item.gridX, y: item.gridY, expiresAt: now + 900 };
      if (manhattan(this.player.gridX, this.player.gridY, item.gridX, item.gridY) <= 1) {
        this.pickupItem(item, now);
      } else {
        this.pendingLootTargetId = item.id;
        this.player.path = this.findLongPath(item.gridX, item.gridY);
      }
      return;
    }

    // 5. Walk to clicked tile
    if (this.isWalkable(worldX, worldY)) {
      this.player.targetId = null;
      this.tapMarker = { x: worldX, y: worldY, expiresAt: now + 900 };
      this.player.path = this.findLongPath(worldX, worldY);
    } else {
      // Check if user tapped a locked gate
      const tappedIdx = worldY * this.width + worldX;
      if (this.gateBlockedSet.has(tappedIdx)) {
        const gate = this.assets.world.gates.find((g) =>
          g.tiles.some(([gx, gy]) => gx === worldX && gy === worldY),
        );
        if (gate) {
          this.showToast(
            this.lang === 'ko'
              ? `${gate.nameKo}: EP ${gate.unlockAtEpisode} 해금 시 개방`
              : `${gate.nameEn}: Unlocks at EP ${gate.unlockAtEpisode}`,
          );
        }
      }
    }
  }

  private openNpcChoicePopup(npc: CharacterActor, now: number): void {
    if (npc.id === 'ep0_scarecrow_npc') {
      this.audio.play('npc');
      this.player.path = [];
      this.onScarecrowNpcCallback?.();
      return;
    }
    if ((npc.isStoryNpc || npc.isStageBoss) && (this.pendingStageClearAt > 0 || this.stageCleared)) return;
    const isStoryBossTrigger = Boolean(npc.isStoryNpc || npc.isStageBoss);
    const lines = npc.ambientNpcDef ? npc.ambientNpcDef.lines : this.currentStageDef.npc.lines;
    const idx = (npc.talkIndex ?? 0) % lines.length;
    const turn = lines[idx];
    npc.talkIndex = idx + 1;

    const text = this.lang === 'ko' ? turn.textKo : turn.textEn;

    this.pushBubble(npc.id, text, now, 4200, false);
    if (idx >= lines.length - 1) {
      this.audio.play('npc-end');
    } else {
      this.audio.play('npc');
    }

    const isLast = idx >= lines.length - 1;
    this.activeNpcId = npc.id;
    this.player.path = [];
    this.activeChoice = {
      id: this.nextId('npc-choice'),
      kind: 'npc',
      titleEn: turn.speakerEn,
      titleKo: turn.speakerKo,
      subtitleEn: turn.textEn,
      subtitleKo: turn.textKo,
      portraitSprite: npc.spriteId,
      portraitImageUrl: turn.portraitUrl,
      npcLineIndex: idx + 1,
      npcLineTotal: lines.length,
      options: [
        {
          id: 'next',
          badgeEn: `${idx + 1}/${lines.length}`,
          badgeKo: `${idx + 1}/${lines.length}`,
          titleEn: isLast ? (isStoryBossTrigger ? 'Enter Tower Battle' : 'Complete Dialogue') : 'Next Dialogue',
          titleKo: isLast ? (isStoryBossTrigger ? '타워모드 전투 시작' : '대화 마치기') : '다음 대사',
          descEn: isLast
            ? isStoryBossTrigger
              ? 'Finish dialogue and enter the boss Tower battle.'
              : 'Finish dialogue.'
            : 'Read next story line.',
          descKo: isLast
            ? isStoryBossTrigger
              ? '대화를 마치고 보스 타워모드로 진입합니다.'
              : '대화를 마칩니다.'
            : '다음 스토리 대사를 읽습니다.',
        },
        {
          id: 'wave',
          badgeEn: 'CO-OP',
          badgeKo: '인사',
          titleEn: 'Wave & Greet',
          titleKo: '인사 건네기',
          descEn: 'Send greeting to co-op allies.',
          descKo: '함께 싸우는 협동 플레이어들에게 인사를 전합니다.',
        },
        {
          id: 'close',
          badgeEn: 'EXIT',
          badgeKo: '닫기',
          titleEn: isStoryBossTrigger ? 'Skip to Tower Battle' : 'Return to Field',
          titleKo: isStoryBossTrigger ? '타워모드 바로 시작' : '필드로 돌아가기',
          descEn: isStoryBossTrigger
            ? 'Skip dialogue and enter boss Tower Mode.'
            : 'Close conversation and return.',
          descKo: isStoryBossTrigger
            ? '대화를 건너뛰고 즉시 보스 타워모드로 진입합니다.'
            : '대화를 닫고 필드로 돌아갑니다.',
          recommended: true,
        },
      ],
    };
    this.emitHud();
  }

  private openChest(chest: ChestEntity, now: number): void {
    if (chest.opened) return;
    chest.opened = true;
    chest.respawnAt = null;
    if (chest.worldChestId) {
      if (!this.save.openedChests) this.save.openedChests = [];
      if (!this.save.openedChests.includes(chest.worldChestId)) {
        this.save.openedChests.push(chest.worldChestId);
      }
      this.showToast(getQuestStrings(this.lang).worldChestFoundToast);
    }
    this.audio.play('chest');

    let chosenId = chest.items[randomInt(0, Math.max(0, chest.items.length - 1))];
    for (const candidateId of chest.items) {
      const k = ENTITY_ID_TO_ITEM[candidateId];
      if (!k) continue;
      if (isWeapon(k) && getWeaponLevel(k) > this.player.weaponLevel) {
        chosenId = candidateId;
        break;
      }
      if (isArmor(k) && k !== 'firefox' && getArmorLevel(k) > this.player.armorLevel) {
        chosenId = candidateId;
        break;
      }
    }

    const itemKind = ENTITY_ID_TO_ITEM[chosenId] || 'flask';
    this.items.push({
      id: this.nextId(`chest-item-${itemKind}`),
      kind: itemKind,
      gridX: chest.gridX,
      gridY: chest.gridY,
      spawnedAt: now,
      expiresAt: now + 60000,
      fromChest: true,
    });
    const spawned = this.items[this.items.length - 1];
    this.pickupItem(spawned, now);
  }

  private pickupItem(item: GroundItem, now: number): void {
    const idx = this.items.indexOf(item);
    if (idx >= 0) this.items.splice(idx, 1);

    const kind = item.kind;
    if (isWeapon(kind) || isArmor(kind)) {
      const isUpgrade = isWeapon(kind)
        ? WEAPON_RANKS.indexOf(kind) > WEAPON_RANKS.indexOf(this.player.weaponId || 'sword1')
        : kind === 'firefox' ||
          ARMOR_RANKS.indexOf(kind) >
            ARMOR_RANKS.indexOf(this.save.armor === 'firefox' ? 'leatherarmor' : this.save.armor);

      if (isUpgrade && !this.activeChoice && !this.stageClearBanner) {
        const curGear = isWeapon(kind)
          ? ITEM_LABELS[this.player.weaponId || 'sword1']
          : ITEM_LABELS[this.save.armor];
        const newGear = ITEM_LABELS[kind];
        this.pendingLootChoice = {
          itemKind: kind,
          droppedByPlayerKill: item.droppedByPlayerKill,
          fromChest: item.fromChest,
        };
        this.player.path = [];
        this.activeChoice = {
          id: this.nextId('loot-choice'),
          kind: 'loot',
          titleEn: `New Gear: ${newGear.en}`,
          titleKo: `새 장비 발견: ${newGear.ko}`,
          subtitleEn: `Current: ${curGear.en} → Choose whether to equip or salvage`,
          subtitleKo: `현재 장비: ${curGear.ko} → 장착 또는 회복 분해를 선택하세요`,
          portraitSprite: getItemSpriteName(kind),
          options: [
            {
              id: 'equip',
              badgeEn: 'UPGRADE',
              badgeKo: '장비 교체',
              titleEn: `Equip ${newGear.en}`,
              titleKo: `${newGear.ko} 장착하기`,
              descEn: isWeapon(kind)
                ? `Attack power tier ${getWeaponLevel(kind)} (replaces ${curGear.en}).`
                : `Armor tier ${getArmorLevel(kind)} (+Max HP & defense).`,
              descKo: isWeapon(kind)
                ? `공격 등급 ${getWeaponLevel(kind)} 무기로 교체합니다.`
                : `방어 등급 ${getArmorLevel(kind)} 방어구로 교체해 최대 체력이 증가합니다.`,
              sprite: getItemSpriteName(kind),
              recommended: true,
            },
            {
              id: 'salvage',
              badgeEn: 'HEAL',
              badgeKo: '체력 회복',
              titleEn: 'Salvage for +40 HP',
              titleKo: '분해하여 +40 HP 회복',
              descEn: `Keep ${curGear.en} and restore 40 HP immediately.`,
              descKo: `기존 ${curGear.ko} 유지하고 즉시 체력 40을 회복합니다.`,
              sprite: 'item-flask',
            },
          ],
        };
        this.audio.play('loot');
        this.emitHud();
        return;
      }
    }

    this.equipItemDirectly(kind);
    void now;
  }

  private equipItemDirectly(kind: ItemKind): void {
    const now = Date.now();
    if (isWeapon(kind)) {
      const newRank = WEAPON_RANKS.indexOf(kind);
      const curRank = WEAPON_RANKS.indexOf(this.player.weaponId || 'sword1');
      if (newRank >= curRank) {
        this.player.weaponId = kind;
        this.player.weaponLevel = getWeaponLevel(kind);
        this.save.weapon = kind;
      }
      this.audio.play('loot');
    } else if (isArmor(kind)) {
      if (kind === 'firefox') {
        this.player.spriteId = 'firefox';
        this.player.armorLevel = 2;
        this.save.armor = 'firefox';
      } else {
        const newRank = ARMOR_RANKS.indexOf(kind);
        const curRank = ARMOR_RANKS.indexOf(
          this.save.armor === 'firefox' ? 'leatherarmor' : this.save.armor,
        );
        if (newRank >= curRank) {
          this.player.spriteId = kind;
          this.player.armorLevel = getArmorLevel(kind);
          this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 30);
          this.save.armor = kind;
        }
      }
      this.audio.play('loot');
    } else if (kind === 'flask') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 30);
      this.pushFloatingText(this.player.x + 8, this.player.y - 6, '+30', '#4ade80', now);
      this.audio.play('heal');
    } else if (kind === 'burger' || kind === 'cake') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 75);
      this.pushFloatingText(this.player.x + 8, this.player.y - 6, '+75', '#4ade80', now);
      this.audio.play('heal');
    } else if (kind === 'firepotion') {
      this.player.invincibleUntil = now + 8000;
      this.audio.play('firefox');
    }

    this.showToast(getLootMessage(kind, this.lang));
    this.persistSave(true);
    this.emitHud();
  }

  // =========================================================================
  // Combat, Wave Advancement, Gate Unlock & Co-op Sync
  // =========================================================================

  private performAttack(attacker: CharacterActor, target: CharacterActor, now: number): void {
    if (attacker.kind === 'mob' && attacker.spawnGraceUntil && now < attacker.spawnGraceUntil) {
      return;
    }

    const rScale = this.getReincarnationMobScaling();
    let cooldown =
      attacker.kind === 'mob' && attacker.mobKind
        ? Math.max(
            380,
            Math.round(
              (MOB_PROPERTIES[attacker.mobKind] || MOB_PROPERTIES.crimsonraider).attackCooldownMs *
                rScale.cooldownMult *
                (attacker.isStageBoss ? 0.85 : 1),
            ),
          )
        : 540;

    if (attacker.kind === 'player') {
      const b = this.getBlessings();
      const boost =
        b.atkSpeedBonus +
        this.relicBonuses.speedBonus +
        (now < this.tempAtkSpeedBoostUntil ? 0.18 : 0);
      cooldown = Math.max(240, Math.round(cooldown / (1 + boost)));
    }

    // Never allow field mobs/bosses to chip player HP while a dialogue popup or Tower transition is active
    if (target.kind === 'player' && (this.activeChoice || this.pendingArenaRequest)) {
      return;
    }

    // Bidirectional Stage Boss encounter (player -> boss OR boss -> player):
    // Always transition into Tower Mode (or pre-battle boss dialogue) and NEVER kill the player on the open field!
    const bossActor =
      attacker.kind === 'player' && target.kind === 'mob' && target.isStageBoss
        ? target
        : attacker.kind === 'mob' && attacker.isStageBoss && target.kind === 'player'
          ? attacker
          : null;
    if (bossActor && this.worldMode === 'field') {
      if (
        !this.uiOverlayPaused &&
        !this.pendingArenaRequest &&
        !this.player.isDead &&
        !this.stageCleared &&
        now >= this.player.invincibleUntil &&
        now >= this.fieldEncounterCooldownUntil &&
        !this.hasPendingRaidGroundDrops()
      ) {
        if (!this.storyNpcTalked) {
          if (!this.activeChoice) {
            this.player.path = [];
            this.player.targetId = null;
            this.openNpcChoicePopup(bossActor, now);
          }
          return;
        }
        if (now - this.lastArenaTriggerAt > 1200) {
          this.lastArenaTriggerAt = now;
          this.player.path = [];
          this.player.targetId = null;
          this.pendingArenaRequest = { mode: 'episode', episode: this.currentStageDef.episode };
          this.emitHud();
        }
      }
      return;
    }

    // Bidirectional Field Roaming Mob / Elite encounter (player -> mob OR mob -> player):
    // Transition into short Tower Skirmish instead of draining player HP on the open field!
    const skirmishMob =
      attacker.kind === 'player' && target.kind === 'mob' && (target.isRoamingMob || target.isFieldElite)
        ? target
        : attacker.kind === 'mob' && (attacker.isRoamingMob || attacker.isFieldElite) && target.kind === 'player'
          ? attacker
          : null;
    if (skirmishMob && this.worldMode === 'field') {
      // Never trigger surrounding roaming/elite skirmishes while engaged with a Field World Raid Boss
      if (this.isInWorldRaidCombat()) {
        return;
      }
      if (
        !this.uiOverlayPaused &&
        !this.pendingArenaRequest &&
        !this.player.isDead &&
        now >= this.player.invincibleUntil &&
        now >= this.fieldEncounterCooldownUntil &&
        !this.hasPendingRaidGroundDrops() &&
        now - this.lastArenaTriggerAt > 1200
      ) {
        this.lastArenaTriggerAt = now;
        this.player.path = [];
        this.player.targetId = null;
        this.pendingArenaRequest = {
          mode: 'field_skirmish',
          episode: this.currentStageDef.episode,
          regionId: skirmishMob.regionId ?? this.currentRegionId,
          mobId: skirmishMob.id,
          mobKind: skirmishMob.mobKind || 'crimsonraider',
          mobNameKo: skirmishMob.name,
          mobNameEn: skirmishMob.name,
          isElite: Boolean(skirmishMob.isFieldElite),
        };
        this.emitHud();
      }
      return;
    }

    if (now - attacker.lastAttackTime < cooldown) return;

    attacker.lastAttackTime = now;
    updateActorFacingFromDelta(attacker, target.x - attacker.x, target.y - attacker.y);
    attacker.animState = 'atk';
    attacker.animFrame = 0;
    attacker.animTimer = 0;

    if (target.kind === 'player' && (target.invincibleUntil > now || this.activePkDuel !== null)) {
      if (target.invincibleUntil > now) {
        this.pushFloatingText(target.x + 8, target.y - 6, 'IMMUNE', '#fb923c', now);
      }
      return;
    }

    const bonusAtk = attacker.kind === 'player' ? this.computePlayerAttackBonus() : 0;
    let dmg = calcDamage(attacker.weaponLevel, target.armorLevel, bonusAtk);
    let isHeavyStrike = false;
    if (attacker.kind === 'mob' && target.kind === 'player') {
      if ((attacker.isStageBoss || attacker.isFieldElite) && Math.random() < 0.22) {
        isHeavyStrike = true;
        dmg = Math.max(dmg + 2, Math.round(dmg * 1.55));
      }
      const totalDr = Math.min(45, this.getBlessings().dmgReductionPct + this.relicBonuses.defBonusPct);
      if (totalDr > 0) {
        dmg = Math.max(1, Math.round(dmg * (1 - totalDr / 100)));
      }
      if (attacker.isStageBoss) {
        dmg = Math.max(dmg, Math.round(target.maxHp * 0.07));
      } else if (attacker.isFieldElite) {
        dmg = Math.max(dmg, Math.round(target.maxHp * 0.045));
      }
      const resInfo = this.getReincarnationResistanceSummary();
      if (resInfo.reincarnation > 0 || resInfo.effectiveRes !== 0) {
        dmg = Math.max(1, Math.round(dmg * resInfo.damageMult));
      }
    }

    // Field mobs and stage bosses have no field HP — they are defeated strictly by clearing their Arena encounter
    if (target.kind === 'mob') {
      return;
    }

    if (target.kind === 'player') {
      const mythicEffects = getEquippedMythicEffects(this.save);
      if (now < this.fieldMythicStealthUntil) {
        this.pushFloatingText(
          target.x + 8,
          target.y - 10,
          this.lang === 'ko' ? '☽ 은신 회피!' : '☽ STEALTH!',
          '#d8b4fe',
          now,
        );
        return;
      }
      if (mythicEffects.has('evasion_50') && Math.random() < 0.5) {
        this.pushFloatingText(
          target.x + 8,
          target.y - 10,
          this.lang === 'ko' ? '✦ 50% 회피!' : '✦ EVADE!',
          '#f0abfc',
          now,
        );
        return;
      }
    }

    target.hp = Math.max(0, target.hp - dmg);
    target.hitFlashUntil = now + 200;

    if (attacker.kind === 'player') {
      this.lastAttackAt = now;
      this.playerInCombatUntil = now + 4000;
      this.audio.play(Math.random() < 0.5 ? 'hit1' : 'hit2');
      this.pushFloatingText(target.x + 8, target.y - 6, `-${dmg}`, '#fef08a', now);
      this.pushPixelFx('kadan_slash', target.x + 8, target.y + 8, 320, 'kadan-vfx', now);
    } else if (target.kind === 'player') {
      const mythicEffects = getEquippedMythicEffects(this.save);
      this.playerInCombatUntil = now + 4000;
      this.save.totalDamageTaken += dmg;
      this.save.hp = target.hp;
      this.audio.play('hurt');
      this.pushFloatingText(
        target.x + 8,
        target.y - 6,
        isHeavyStrike ? `-${dmg}!` : `-${dmg}`,
        isHeavyStrike ? '#ef4444' : '#f87171',
        now,
      );
      if (target.hp > 0 && mythicEffects.has('stealth_5s') && now >= this.fieldMythicStealthCdUntil) {
        this.fieldMythicStealthUntil = now + 5000;
        this.fieldMythicStealthCdUntil = now + 20000;
        this.pushFloatingText(
          target.x + 8,
          target.y - 22,
          this.lang === 'ko' ? '☽ 신화 5초 은신!' : '☽ 5s STEALTH!',
          '#d8b4fe',
          now,
        );
      }
      if (target.hp <= 0 && mythicEffects.has('death_prevent') && now >= this.fieldMythicDeathPreventUntil) {
        this.fieldMythicDeathPreventUntil = now + 45000;
        target.hp = Math.max(1, Math.round(target.maxHp * 0.6));
        this.save.hp = target.hp;
        this.audio.playDiabloDrop('mythic');
        this.pushFloatingText(
          target.x + 8,
          target.y - 24,
          this.lang === 'ko' ? '⚜ 신화 불멸! (사망 방지)' : '⚜ IMMORTAL! (SAVED)',
          '#fda4af',
          now,
        );
        this.showToast(
          this.lang === 'ko'
            ? '⚜ 신화 장비 [불멸의 수호] 발동! 사망을 방지하고 HP 60%로 부활했습니다!'
            : '⚜ Mythic [Immortal Aegis] triggered! Prevented death and restored 60% HP!',
        );
        this.emitHud();
        return;
      }
    }

    if (target.hp <= 0) {
      this.handleDeath(target, attacker.kind === 'player', now);
    }
  }

  private grantFieldMobDrops(victim: CharacterActor, now: number): void {
    const stats = this.getHeroTotalStats(now);
    const goldMult = 1 + stats.goldGain / 100;
    const baseGold = victim.isFieldElite
      ? 45 + (victim.regionId || 0) * 12
      : victim.isRoamingMob
        ? 8 + (victim.regionId || 0) * 4
        : 14 + this.currentStageDef.episode * 4;
    const goldGain = Math.max(2, Math.round(baseGold * goldMult));
    this.save.gold = (this.save.gold || 0) + goldGain;
    this.pushFloatingText(victim.x + 8, victim.y - 16, `+${goldGain}G`, '#fde047', now);

    // Equipment and Rune drops are handled exclusively by the Diablo II drop engine bridge (`diaEngineBridge.ts`).

    if (Math.random() < (victim.isFieldElite ? 0.75 : 0.16)) {
      if (Math.random() < 0.55) {
        this.save.hpPotions = Math.min(99, (this.save.hpPotions ?? 3) + 1);
      } else {
        this.save.mpPotions = Math.min(99, (this.save.mpPotions ?? 3) + 1);
      }
    }
  }

  private isElwinHubUnlocked(): boolean {
    return (
      this.save.clearedStages.includes(1) ||
      this.save.highestUnlockedStage >= 2 ||
      (this.save.reincarnation || 0) >= 1
    );
  }

  public setOnTavernNpcCallback(cb: (npc: TavernNpcDef) => void): void {
    this.onTavernNpcCallback = cb;
  }

  public setOnLibraryNpcCallback(cb: (npc: LibraryLibrarianDef) => void): void {
    this.onLibraryNpcCallback = cb;
  }

  public setOnScarecrowNpcCallback(cb: () => void): void {
    this.onScarecrowNpcCallback = cb;
  }

  public focusCameraOnElwinFacility(facilityId: ElwinFacilityId | 'story_npc' | null): void {
    if (!facilityId || this.worldMode !== 'elwin_hub') {
      this.tutorialFocusTile = null;
      return;
    }
    const resolvedId: ElwinFacilityId = facilityId === 'story_npc' ? 'tavern' : facilityId;
    const fac = ELWIN_HUB_FACILITIES.find((f) => f.id === resolvedId);
    if (!fac) return;
    const tileX = fac.x + fac.wTiles * 0.5;
    const tileY = fac.y + fac.hTiles * 0.5 + 0.35;
    this.tutorialFocusTile = { x: tileX, y: tileY };
    const tilePx = TILE_SIZE * this.zoom;
    const maxCamX = Math.max(0, this.width - this.viewportW / tilePx);
    const maxCamY = Math.max(0, this.height - this.viewportH / tilePx);
    this.cameraX = Math.max(0, Math.min(maxCamX, tileX - this.viewportW / (2 * tilePx)));
    this.cameraY = Math.max(0, Math.min(maxCamY, tileY - this.viewportH / (2 * tilePx)));
  }

  public getElwinFacilityScreenRect(
    facilityId: ElwinFacilityId | 'story_npc',
  ): { left: number; top: number; width: number; height: number } | null {
    if (this.worldMode !== 'elwin_hub' || !this.canvas) return null;
    const canvasRect = this.canvas.getBoundingClientRect();
    if (canvasRect.width <= 0 || canvasRect.height <= 0) return null;
    const tilePx = TILE_SIZE * this.zoom;
    const camPxX = Math.floor(this.cameraX * tilePx);
    const camPxY = Math.floor(this.cameraY * tilePx);

    const resolvedId: ElwinFacilityId = facilityId === 'story_npc' ? 'tavern' : facilityId;
    const fac = ELWIN_HUB_FACILITIES.find((f) => f.id === resolvedId);
    if (!fac) return null;
    const minX = Math.min(fac.x, fac.npcX - 0.5);
    const maxX = Math.max(fac.x + fac.wTiles, fac.npcX + 1.5);
    const minY = fac.y - 0.45;
    const maxY = Math.max(fac.y + fac.hTiles, fac.npcY + 1.0);

    const rawLeft = canvasRect.left + minX * tilePx - camPxX;
    const rawTop = canvasRect.top + minY * tilePx - camPxY;
    const rawWidth = Math.max(48, (maxX - minX) * tilePx);
    const rawHeight = Math.max(48, (maxY - minY) * tilePx);
    const clampedLeft = Math.max(canvasRect.left + 4, Math.min(canvasRect.right - 52, rawLeft));
    const clampedTop = Math.max(canvasRect.top + 4, Math.min(canvasRect.bottom - 52, rawTop));
    const clampedWidth = Math.min(rawWidth, canvasRect.right - clampedLeft - 4);
    const clampedHeight = Math.min(rawHeight, canvasRect.bottom - clampedTop - 4);
    return {
      left: Math.round(clampedLeft),
      top: Math.round(clampedTop),
      width: Math.round(Math.max(40, clampedWidth)),
      height: Math.round(Math.max(40, clampedHeight)),
    };
  }

  private lastInBaseVillage = false;

  private isCoordInBaseVillage(gx: number, gy: number): boolean {
    const facs = this.assets.world.hubFacilities;
    if (facs && facs.length > 0) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const f of facs) {
        if (f.x < minX) minX = f.x;
        if (f.x + 7 > maxX) maxX = f.x + 7;
        if (f.y < minY) minY = f.y;
        const fyMax = Math.max(f.y + 9, f.doorY + 1);
        if (fyMax > maxY) maxY = fyMax;
      }
      return gx >= minX - 2 && gx <= maxX + 2 && gy >= minY - 3 && gy <= maxY + 1;
    }
    const hub = this.assets.world.hubSpawn || { x: 62, y: 42 };
    return Math.abs(gx - hub.x) <= 42 && Math.abs(gy - hub.y) <= 13;
  }

  private isPlayerInBaseVillage(): boolean {
    if (this.worldMode !== 'field') return true;
    return this.isCoordInBaseVillage(this.player.gridX, this.player.gridY);
  }

  public toggleTownPortal(): void {
    if (!this.started || this.player.isDead) return;
    this.audio.unlock();
    if (!this.isElwinHubUnlocked()) {
      this.showToast(
        this.lang === 'ko'
          ? 'EP 1 보스를 물리쳐야 엘윈 기지마을 포털이 개방됩니다!'
          : 'Clear EP 1 Boss to unlock the Elwin Base Village Portal!',
      );
      this.emitHud();
      return;
    }
    const now = Date.now();
    if (!this.isPlayerInBaseVillage()) {
      const nearActiveRaid = Boolean(
        this.worldRaid &&
          this.worldRaid.status === 'active' &&
          Math.hypot(this.player.gridX - this.worldRaid.gridX, this.player.gridY - this.worldRaid.gridY) <= 16,
      );
      this.savedFieldReturn = {
        x: this.player.gridX,
        y: this.player.gridY,
        stage: this.currentStageDef.episode,
        inRaid: nearActiveRaid,
      };
      this.portalVisual = {
        x: this.player.gridX,
        y: this.player.gridY,
        color: 'blue',
        createdAt: now,
      };
      this.audio.play('teleport');
      this.enterElwinHub();
    } else {
      this.portalVisual = {
        x: this.player.gridX,
        y: this.player.gridY,
        color: 'crimson',
        createdAt: now,
      };
      this.audio.play('teleport');
      this.returnToFieldFromHub();
    }
  }

  public enterElwinHub(): void {
    this.started = true;
    if (this.worldMapOverview) {
      this.exitWorldMapOverview();
    }
    const hydrateHubAssets = () => {
      void ensureLandmarkAssetsLoaded(this.assets).then(() =>
        ensureQuestSpriteSheets(this.assets, [
          'king',
          'palaceguard',
          'gawain',
          'ysela',
          'hercul_spar',
          'kaze',
          'sorcerer',
        ]),
      );
    };
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => hydrateHubAssets());
    } else {
      hydrateHubAssets();
    }
    this.raidAutoHuntLocked = false;
    this.pendingAutoReturnToEpisodeAfterWorldEvent = false;
    // Save last battlefield coordinates if currently outside the base village
    if (!this.isPlayerInBaseVillage()) {
      const nearActiveRaid = Boolean(
        this.worldRaid &&
          this.worldRaid.status === 'active' &&
          Math.hypot(this.player.gridX - this.worldRaid.gridX, this.player.gridY - this.worldRaid.gridY) <= 16,
      );
      this.savedFieldReturn = {
        x: this.player.gridX,
        y: this.player.gridY,
        stage: this.currentStageDef.episode,
        inRaid: nearActiveRaid,
      };
    }
    // Clear any active PK duel & score when returning to the Base Village safe zone
    if (this.activePkDuel) {
      const duel = this.activePkDuel;
      const myDisplayName = this.getActiveHeroDisplayName();
      this.coop.sendPkFinish(
        duel.duelId,
        duel.opponentPeerId,
        duel.opponentPeerId,
        duel.opponentName,
        this.coop.peerId,
        myDisplayName,
      );
      this.activePkDuel = null;
      this.showToast(
        this.lang === 'ko'
          ? '기지마을로 귀환하여 PvP 전투 스코어가 초기화되었습니다.'
          : 'Returned to Base Village. PvP duel score has been reset.',
      );
    }
    const hubSpawn = this.assets.world.hubSpawn || { x: 140, y: 176 };
    this.activeVehicle = 'none';
    this.player.vehicle = 'none';
    this.gliderExpiresAt = 0;
    this.gliderLaunchPos = null;
    this.gliderAltitude = 0;
    this.worldMode = 'field';
    this.width = this.worldWidth;
    this.height = this.worldHeight;
    this.autoPlay = false;
    this.activeNpcId = null;
    this.activeChoice = null;
    this.bossCutin = null;
    this.bossCutinTimer = 0;
    this.followAllyId = null;
    const pt = this.findNearestWalkableTile(hubSpawn.x, hubSpawn.y);
    this.player.gridX = pt.x;
    this.player.gridY = pt.y;
    this.player.x = pt.x * TILE_SIZE;
    this.player.y = pt.y * TILE_SIZE;
    this.player.path = [];
    this.player.targetId = null;
    this.player.animState = 'idle';
    this.player.hp = this.player.maxHp;
    this.mp = this.maxMp;
    this.resetTrailAroundPlayer();
    this.centerCameraImmediate();
    this.broadcastSelfState(true);
    this.showToast(
      this.lang === 'ko'
        ? '3구역 엘윈 기지마을(기본·전투·오락구역)에 도착했습니다! 건물 간판을 터치하세요.'
        : 'Welcome to the 3-Zone Elwin Base Village! Tap any building sign.',
    );
    this.emitHud();
  }

  public jumpToSiegeCastle(): void {
    const castle = this.assets.world.siegeCastle;
    if (!castle) return;
    this.started = true;
    this.pendingAutoReturnToEpisodeAfterWorldEvent =
      this.autoPlay || this.pendingAutoReturnToEpisodeAfterWorldEvent;
    this.worldMode = 'field';
    this.width = this.worldWidth;
    this.height = this.worldHeight;
    this.autoPlay = false;
    this.activeNpcId = null;
    this.activeChoice = null;
    this.bossCutin = null;
    this.bossCutinTimer = 0;
    const pt = this.findNearestWalkableTile(castle.gateX, castle.gateY + 2);
    this.player.gridX = pt.x;
    this.player.gridY = pt.y;
    this.player.x = pt.x * TILE_SIZE;
    this.player.y = pt.y * TILE_SIZE;
    this.player.path = [];
    this.player.targetId = null;
    this.resetTrailAroundPlayer();
    this.centerCameraImmediate();
    this.broadcastSelfState(true);
    this.emitHud();
  }

  public castBoatFishing(
    quality: 'perfect' | 'good' | 'miss' = 'good',
    streak = 0,
  ): {
    quality: 'perfect' | 'good' | 'miss';
    labelKo: string;
    labelEn: string;
  } {
    const now = Date.now();
    if (this.activeVehicle !== 'ship' && !this.shoreFishingActive) {
      const labelKo = '부둣가에서 배를 타거나 호수 물고기를 클릭해 낚시할 수 있습니다!';
      const labelEn = 'Board a ship or click a lake fish to fish!';
      this.showToast(this.lang === 'ko' ? labelKo : labelEn);
      this.emitHud();
      return { quality: 'miss', labelKo, labelEn };
    }
    this.lastBoatFishAt = now;
    this.audio.unlock();

    if (quality === 'miss') {
      this.audio.play('hurt');
      this.pushFloatingText(
        this.player.x + 8,
        this.player.y - 18,
        this.lang === 'ko' ? '놓쳤다!' : 'MISSED!',
        '#f87171',
        now,
      );
      const labelKo = '놓쳤습니다! 1단계부터 다시 도전하세요.';
      const labelEn = 'Missed! Resetting to Tier 1 — try again.';
      this.showToast(this.lang === 'ko' ? labelKo : labelEn);
      this.emitHud();
      return { quality: 'miss', labelKo, labelEn };
    }

    // Progressive tier scaling: Tier 1 (easy, modest) -> Tier 5 (hard, big rewards)
    const tierIdx = Math.max(0, Math.min(4, Math.floor(streak)));
    const tier = tierIdx + 1;
    const TIER_GOLD_MULT = [1.0, 2.0, 3.5, 6.0, 10.0][tierIdx];
    const TIER_TREASURE_CHANCE = [0.008, 0.016, 0.028, 0.045, 0.075][tierIdx];

    // Base Tier-1 rewards (1/10 scale), multiplied by tier progress
    const FISH_TABLE = [
      { ko: '은빛 빙어', en: 'Silver Smelt', minCm: 18, maxCm: 32, gold: 2, weight: 34 },
      { ko: '황금 잉어', en: 'Golden Carp', minCm: 35, maxCm: 58, gold: 4, weight: 25 },
      { ko: '에메랄드 연어', en: 'Emerald Salmon', minCm: 48, maxCm: 76, gold: 7, weight: 17 },
      { ko: '안개 복어', en: 'Mist Pufferfish', minCm: 25, maxCm: 44, gold: 10, weight: 11 },
      { ko: '심해 황금참치', en: 'Abyssal Golden Tuna', minCm: 110, maxCm: 175, gold: 18, weight: 7 },
      { ko: '별빛 대왕고래', en: 'Starlight Whale', minCm: 320, maxCm: 540, gold: 34, weight: 4 },
      { ko: '전설의 심연 용어', en: 'Legendary Abyssal Dragonfish', minCm: 190, maxCm: 290, gold: 58, weight: 2 },
    ];

    const treasureChance = TIER_TREASURE_CHANCE * (quality === 'perfect' ? 1.5 : 1.0);
    if (Math.random() < treasureChance) {
      const stats = this.getHeroTotalStats();
      const diaState = getDiaRpgState();
      const reinc = diaState.profile.reincarnation || this.save.reincarnation || 0;
      const mlvl = computeAuthenticD2Mlvl(this.currentStageDef.episode || 1, reinc);
      const rolled = rollD2MonsterDrops({
        mlvl,
        archetype: tier >= 3 ? 'unique_elite' : 'chest',
        playersCount: diaState.profile.playersCount,
        magicFind: diaState.derived.magicFind + stats.magicFind + tier * 6 + (quality === 'perfect' ? 10 : 0),
        reincarnation: reinc,
      });
      const pickedDrop =
        rolled[0] ||
        rollDiaSupplyChestDrops(tier >= 4 ? 'silver' : 'bronze', mlvl, reinc, diaState.derived.magicFind)[0];
      if (pickedDrop) {
        collectDiaDropPayload(pickedDrop, false);
        const rar = pickedDrop.item?.rarity;
        if (rar === 'unique' || rar === 'runeword' || rar === 'set' || pickedDrop.kind === 'rune') {
          this.audio.playDiabloDrop(rar === 'set' ? 'legendary' : 'mythic');
        } else {
          this.audio.play('loot');
        }
        this.pushFloatingText(
          this.player.x + 8,
          this.player.y - 18,
          this.lang === 'ko' ? `${tier}단계 보물! [${pickedDrop.labelKo}]` : `T${tier} Treasure! [${pickedDrop.labelEn}]`,
          pickedDrop.groundColor || '#38bdf8',
          now,
        );
        const labelKo = `${tier}단계 보물 인양! [${pickedDrop.labelKo}] (D2 가방 지급)`;
        const labelEn = `Tier ${tier} Sunken Treasure [${pickedDrop.labelEn}]! (Added to D2 Bag)`;
        this.showToast(this.lang === 'ko' ? labelKo : labelEn);
        this.persistSave(true);
        this.emitHud();
        return { quality, labelKo, labelEn };
      }
    }

    // Higher tiers + Perfect progressively boost rarer fish weights
    const effectiveTable = FISH_TABLE.map((f, idx) => {
      let w = f.weight;
      if (idx >= 3) w *= 1 + tierIdx * 0.45 + (quality === 'perfect' ? 0.5 : 0);
      if (idx >= 5) w *= 1 + tierIdx * 0.65;
      return { ...f, weight: w };
    });
    const totalW = effectiveTable.reduce((s, f) => s + f.weight, 0);
    let r = Math.random() * totalW;
    let caught = effectiveTable[0];
    for (const f of effectiveTable) {
      r -= f.weight;
      if (r <= 0) {
        caught = f;
        break;
      }
    }
    const sizeCm = Math.round(caught.minCm + Math.random() * (caught.maxCm - caught.minCm));
    const perfMult = quality === 'perfect' ? 1.25 : 1.0;
    const goldGain = Math.max(
      1,
      Math.round(caught.gold * TIER_GOLD_MULT * perfMult * (0.9 + Math.random() * 0.25)),
    );
    this.save.gold = (this.save.gold || 0) + goldGain;
    this.audio.play('loot');
    this.pushFloatingText(
      this.player.x + 8,
      this.player.y - 18,
      this.lang === 'ko'
        ? `${quality === 'perfect' ? '★퍼펙트! ' : ''}${tier}단계 ${caught.ko} +${goldGain}G`
        : `${quality === 'perfect' ? '★PERFECT! ' : ''}T${tier} ${caught.en} +${goldGain}G`,
      quality === 'perfect' || tier >= 4 ? '#facc15' : '#7dd3fc',
      now,
    );
    const labelKo =
      quality === 'perfect'
        ? `★ PERFECT! (${tier}단계) [${caught.ko}] ${sizeCm}cm (+${goldGain}G)`
        : `(${tier}단계) [${caught.ko}] ${sizeCm}cm 성공! (+${goldGain}G)`;
    const labelEn =
      quality === 'perfect'
        ? `★ PERFECT! (Tier ${tier}) [${caught.en}] ${sizeCm}cm (+${goldGain}G)`
        : `(Tier ${tier}) Caught [${caught.en}] ${sizeCm}cm! (+${goldGain}G)`;
    this.showToast(this.lang === 'ko' ? labelKo : labelEn);
    this.persistSave(true);
    this.emitHud();
    return { quality, labelKo, labelEn };
  }

  public requestEnterSiegeCastle(): boolean {
    this.pendingSiegeLaunch = true;
    this.pendingAutoReturnToEpisodeAfterWorldEvent =
      this.autoPlay || this.pendingAutoReturnToEpisodeAfterWorldEvent;
    this.autoPlay = false;
    this.player.path = [];
    this.emitHud();
    return true;
  }

  public consumePendingSiegeLaunch(): boolean {
    if (!this.pendingSiegeLaunch) return false;
    this.pendingSiegeLaunch = false;
    return true;
  }

  public hasPendingSiegeLaunch(): boolean {
    return this.pendingSiegeLaunch;
  }

  private returnToCurrentEpisodeAfterWorldEvent(): boolean {
    this.pendingAutoReturnToEpisodeAfterWorldEvent = false;
    if (this.worldMode !== 'field' || this.player.isDead) return false;
    const ep = this.currentStageDef.episode;
    this.loadStage(ep, false, true);
    this.audio.play('teleport');
    this.centerCameraImmediate();
    this.broadcastSelfState(true);
    this.showToast(
      this.lang === 'ko'
        ? `월드 이벤트 완료! EP ${ep} 맵으로 복귀해 에피소드를 이어갑니다.`
        : `World Event finished! Returning to EP ${ep} map to continue.`,
    );
    this.emitHud();
    return true;
  }

  public completeSiegeVictory(items: QuestEquipItem[], gold: number): void {
    const schedule = getWorldSiegeSchedule(Date.now());
    markSiegeCapturedByUser(schedule.siegeId);
    this.save.gold = (this.save.gold || 0) + Math.max(0, Math.floor(gold));
    if (!this.save.inventory) this.save.inventory = [];
    for (const item of items) {
      if (this.save.inventory.length < 120) {
        this.save.inventory.push(item);
      }
    }
    this.save.siegeBuffUntil = Date.now() + SIEGE_BUFF_DURATION_MS;
    this.audio.play('achievement');
    this.pushChatNotification(
      'system_siege',
      this.lang === 'ko' ? '공성전' : 'WORLD SIEGE',
      this.lang === 'ko'
        ? `[${this.player.name}]님이 성채 공성전에서 승리해 파란 깃발을 세웠습니다!`
        : `[${this.player.name}] captured the Siege Castle and raised the Blue Flag!`,
      'siege',
    );
    this.persistSave(true);
    this.showToast(
      this.lang === 'ko'
        ? `공성전 승리! 성이 파란 깃발(유저 소유)로 전환되었으며 20분 전투 버프와 전리품을 획득했습니다!`
        : `Siege Victory! Blue Flag raised (Player Owned) — 20m Combat Buff & loot granted!`,
    );
    if (
      this.pendingAutoReturnToEpisodeAfterWorldEvent ||
      (this.autoPlay && this.currentRegionId !== this.currentStageDef.regionId)
    ) {
      this.autoPlay = true;
      this.returnToCurrentEpisodeAfterWorldEvent();
      return;
    }
    this.emitHud();
  }

  public recordSiegeDefeat(): void {
    markSiegeDefendedByAi();
    this.pushChatNotification(
      'system_siege',
      this.lang === 'ko' ? '공성전' : 'WORLD SIEGE',
      this.lang === 'ko'
        ? '성채 수비대가 공성전을 방어했습니다! 다음 공성전을 준비하세요.'
        : 'The Siege garrison held the Castle! Prepare for the next assault.',
      'siege',
    );
    this.showToast(
      this.lang === 'ko'
        ? '공성전 패배! 성채가 빨간 깃발(AI 소유)로 유지됩니다.'
        : 'Siege Defeat! Red Flag remains (AI Owned).',
    );
    if (
      this.pendingAutoReturnToEpisodeAfterWorldEvent ||
      (this.autoPlay && this.currentRegionId !== this.currentStageDef.regionId)
    ) {
      this.autoPlay = true;
      this.returnToCurrentEpisodeAfterWorldEvent();
      return;
    }
    this.emitHud();
  }

  public getWorldSiegeHudSummary() {
    const castle = this.assets.world.siegeCastle;
    if (!castle) return null;
    const sched = getWorldSiegeSchedule(Date.now());
    const dist = Math.hypot(this.player.gridX - castle.gateX, this.player.gridY - castle.gateY);
    return {
      siegeId: sched.siegeId,
      active: sched.active,
      owner: sched.owner,
      phase: sched.phase,
      phaseRemainingSec: sched.phaseRemainingSec,
      remainingSec: sched.remainingSec,
      nextStartSec: sched.nextStartSec,
      castleGateX: castle.gateX,
      castleGateY: castle.gateY,
      castleFlagX: castle.flagX,
      castleFlagY: castle.flagY,
      nearCastle: this.worldMode === 'field' && dist <= 16,
    };
  }

  public enterTavernInterior(): void {
    this.started = true;
    if (this.worldMapOverview) {
      this.exitWorldMapOverview();
    }
    this.tutorialFocusTile = null;
    void ensureQuestSpriteSheets(
      this.assets,
      TAVERN_NPCS.map((n) => n.spriteId),
    );
    this.activeVehicle = 'none';
    this.player.vehicle = 'none';
    this.gliderExpiresAt = 0;
    this.gliderLaunchPos = null;
    this.gliderAltitude = 0;
    this.worldMode = 'tavern_interior';
    this.width = TAVERN_INTERIOR_SIZE.width;
    this.height = TAVERN_INTERIOR_SIZE.height;
    this.autoPlay = false;
    this.activeNpcId = null;
    this.player.gridX = TAVERN_INTERIOR_SIZE.spawnX;
    this.player.gridY = TAVERN_INTERIOR_SIZE.spawnY;
    this.player.x = TAVERN_INTERIOR_SIZE.spawnX * TILE_SIZE;
    this.player.y = TAVERN_INTERIOR_SIZE.spawnY * TILE_SIZE;
    this.player.path = [];
    this.player.targetId = null;
    this.player.animState = 'idle';
    this.audio.play('npc');
    this.audio.playOstRotation(['snowy_hearth_jazz', 'elwin_winter_carol'], 0);
    this.resetTrailAroundPlayer();
    this.centerCameraImmediate();
    this.showToast(
      this.lang === 'ko'
        ? '엘윈 선술집(홈) 크리스마스 축제에 입장했습니다! 따뜻한 캐롤 OST가 연주됩니다.'
        : 'Welcome to Elwin Tavern (Home) Christmas Festival! Festive carols are now playing.',
    );
    this.emitHud();
  }

  public restAtTavernHearth(): void {
    this.player.hp = this.player.maxHp;
    this.audio.play('heal');
    this.showToast(
      this.lang === 'ko'
        ? '선술집 난로가 만찬으로 체력이 100% 회복되었습니다!'
        : 'Holiday hearth feast restored your HP to 100%!',
      3200,
    );
    this.emitHud();
  }

  public exitTavernToHub(): void {
    this.audio.play('npc-end');
    this.audio.playCustomTrack(null);
    this.enterElwinHub();
    const tavernFac = (this.assets.world.hubFacilities || []).find((f) => f.id === 'tavern');
    if (tavernFac) {
      this.player.gridX = tavernFac.doorX;
      this.player.gridY = tavernFac.doorY + 1;
      this.player.x = this.player.gridX * TILE_SIZE;
      this.player.y = this.player.gridY * TILE_SIZE;
      this.resetTrailAroundPlayer();
      this.centerCameraImmediate();
      this.emitHud();
    }
  }

  public returnToFieldFromHub(): void {
    this.tutorialFocusTile = null;
    this.audio.playCustomTrack(null);
    this.worldMode = 'field';
    this.width = this.worldWidth;
    this.height = this.worldHeight;
    this.collectAllPendingRaidDrops(Date.now());

    // If the player was just fighting an active World Raid Boss, return directly to the raid battle!
    if (this.savedFieldReturn?.inRaid && this.worldRaid && this.worldRaid.status === 'active') {
      this.jumpToWorldRaid();
      return;
    }

    // Return to exact last battlefield coordinates if saved before entering Base Village!
    if (
      this.savedFieldReturn &&
      !this.isCoordInBaseVillage(this.savedFieldReturn.x, this.savedFieldReturn.y)
    ) {
      const targetReturn = this.savedFieldReturn;
      const pt = this.findNearestWalkableTile(targetReturn.x, targetReturn.y);
      this.player.gridX = pt.x;
      this.player.gridY = pt.y;
      this.player.x = pt.x * TILE_SIZE;
      this.player.y = pt.y * TILE_SIZE;
      this.player.path = [];
      this.player.targetId = null;
      this.resetTrailAroundPlayer();
      this.updateCurrentRegion();
      this.centerCameraImmediate();
      this.broadcastSelfState(true);
      this.showToast(
        this.lang === 'ko'
          ? '마지막 전장 위치로 귀환했습니다!'
          : 'Returned to your last battlefield position!',
      );
      this.emitHud();
      return;
    }

    // Otherwise, move to the player's currently ongoing story episode spot
    const ongoingEp = Math.max(
      0,
      Math.min(40, this.save.currentStage || this.save.highestUnlockedStage || 1),
    );
    const stageDef = getStoryStage(ongoingEp);
    if (this.currentStageDef.episode !== stageDef.episode) {
      this.loadStage(stageDef.episode, false, false);
    }
    const ptRaw = this.findNearestWalkableTile(
      stageDef.worldPos.x,
      stageDef.worldPos.y + 3,
      [],
      stageDef.regionId,
    );
    const pt = this.isCoordInBaseVillage(ptRaw.x, ptRaw.y)
      ? this.findNearestWalkableTile(62, 62, [], 0)
      : ptRaw;
    this.player.gridX = pt.x;
    this.player.gridY = pt.y;
    this.player.x = pt.x * TILE_SIZE;
    this.player.y = pt.y * TILE_SIZE;
    this.player.path = [];
    this.player.targetId = null;
    this.resetTrailAroundPlayer();
    this.updateCurrentRegion();
    this.centerCameraImmediate();
    this.showToast(
      this.lang === 'ko'
        ? `제${stageDef.episode}화 전장으로 귀환했습니다!`
        : `Returned to EP ${stageDef.episode} Battle Field!`,
    );
    this.emitHud();
  }

  public enterLibraryInterior(): void {
    this.started = true;
    if (this.worldMapOverview) {
      this.exitWorldMapOverview();
    }
    this.tutorialFocusTile = null;
    void ensureQuestSpriteSheets(
      this.assets,
      LIBRARY_LIBRARIANS.map((l) => l.spriteId),
    );
    this.activeVehicle = 'none';
    this.player.vehicle = 'none';
    this.gliderExpiresAt = 0;
    this.gliderLaunchPos = null;
    this.gliderAltitude = 0;
    this.worldMode = 'library_interior';
    this.width = LIBRARY_INTERIOR_SIZE.width;
    this.height = LIBRARY_INTERIOR_SIZE.height;
    this.autoPlay = false;
    this.activeNpcId = null;
    this.player.gridX = LIBRARY_INTERIOR_SIZE.spawnX;
    this.player.gridY = LIBRARY_INTERIOR_SIZE.spawnY;
    this.player.x = LIBRARY_INTERIOR_SIZE.spawnX * TILE_SIZE;
    this.player.y = LIBRARY_INTERIOR_SIZE.spawnY * TILE_SIZE;
    this.player.path = [];
    this.player.targetId = null;
    this.player.animState = 'idle';
    this.pendingFacilityModal = null;
    this.resetTrailAroundPlayer();
    this.centerCameraImmediate();
    this.showToast(
      this.lang === 'ko'
        ? '엘윈 대도서관 입장! 왼쪽 사서(웹소설) · 오른쪽 사서(웹툰)에게 말을 걸어보세요.'
        : 'Entered Elwin Grand Library! Talk to the Left Librarian (Novels) or Right Librarian (Webtoons).',
    );
    this.emitHud();
  }

  public exitLibraryToHub(): void {
    this.enterElwinHub();
    const libFac = ELWIN_HUB_FACILITIES.find((f) => f.id === 'library');
    if (libFac) {
      this.player.gridX = libFac.doorX;
      this.player.gridY = libFac.doorY + 1;
      this.player.x = this.player.gridX * TILE_SIZE;
      this.player.y = this.player.gridY * TILE_SIZE;
      this.resetTrailAroundPlayer();
      this.centerCameraImmediate();
      this.emitHud();
    }
  }

  private activateLibraryNpc(npc: LibraryLibrarianDef): void {
    this.audio.play('npc');
    if (this.onLibraryNpcCallback) {
      this.onLibraryNpcCallback(npc);
    }
  }

  private activateElwinFacility(id: ElwinFacilityId): void {
    this.audio.play('npc');
    if (id === 'tavern') {
      this.enterTavernInterior();
      return;
    }
    if (id === 'library') {
      this.enterLibraryInterior();
      return;
    }
    if (id === 'class_sanctuary') {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('snshero:dia-open-sanctuary'));
      }
      this.pendingFacilityModal = null;
      this.emitHud();
      return;
    }
    this.pendingFacilityModal = id;
    if (id === 'altar' && this.autoPlay) {
      const autoRes = this.upgradeAltarOnceForAutoRecovery(false);
      const autoSetRes = this.buyAltarSetPieceOnceForAutoRecovery();
      if (autoRes.upgraded || autoSetRes.purchased) {
        const partsKo = [
          autoRes.upgraded ? `${autoRes.altarNameKo} Lv.${autoRes.newLevel}` : '',
          autoSetRes.purchased ? `세트 각인 ${autoSetRes.pieceNameKo} (${autoSetRes.ownedCount}/${autoSetRes.totalPieces})` : '',
        ].filter(Boolean).join(' · ');
        const partsEn = [
          autoRes.upgraded ? `${autoRes.altarNameEn} Lv.${autoRes.newLevel}` : '',
          autoSetRes.purchased ? `Set Imprint ${autoSetRes.pieceNameEn} (${autoSetRes.ownedCount}/${autoSetRes.totalPieces})` : '',
        ].filter(Boolean).join(' · ');
        this.showToast(
          this.lang === 'ko'
            ? `★ 제단 자동 강화 완료! (${partsKo}) — 잠시 후 전장으로 합류합니다.`
            : `★ Auto Altar Upgrade! (${partsEn}) — Returning to battlefield...`,
        );
      }
      window.setTimeout(() => {
        if (this.pendingFacilityModal === 'altar' && this.autoPlay) {
          this.pendingFacilityModal = null;
          this.emitHud();
        }
      }, 1800);
      window.setTimeout(() => {
        if (!this.player.isDead && this.autoPlay) {
          this.pendingFacilityModal = null;
          this.returnToFieldFromHub();
        }
      }, 2600);
    }
    this.emitHud();
  }

  private activateTavernNpc(npc: TavernNpcDef): void {
    this.audio.play('npc');
    this.pendingTavernAction = npc;
    if (this.onTavernNpcCallback) {
      this.onTavernNpcCallback(npc);
    } else if (typeof window !== 'undefined') {
      window.location.href = npc.gameUrl;
    }
  }

  public openFacility(id: ElwinFacilityId): void {
    if (!this.started) this.startGame();
    if (id === 'tavern') {
      this.enterTavernInterior();
      return;
    }
    if (id === 'library') {
      this.enterLibraryInterior();
      return;
    }
    if (id === 'class_sanctuary') {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('snshero:dia-open-sanctuary'));
      }
      this.pendingFacilityModal = null;
      this.emitHud();
      return;
    }
    this.pendingFacilityModal = id;
    if (id === 'altar' && this.autoPlay) {
      const autoRes = this.upgradeAltarOnceForAutoRecovery(false);
      const autoSetRes = this.buyAltarSetPieceOnceForAutoRecovery();
      if (autoRes.upgraded || autoSetRes.purchased) {
        const partsKo = [
          autoRes.upgraded ? `${autoRes.altarNameKo} Lv.${autoRes.newLevel}` : '',
          autoSetRes.purchased ? `세트 각인 ${autoSetRes.pieceNameKo} (${autoSetRes.ownedCount}/${autoSetRes.totalPieces})` : '',
        ].filter(Boolean).join(' · ');
        const partsEn = [
          autoRes.upgraded ? `${autoRes.altarNameEn} Lv.${autoRes.newLevel}` : '',
          autoSetRes.purchased ? `Set Imprint ${autoSetRes.pieceNameEn} (${autoSetRes.ownedCount}/${autoSetRes.totalPieces})` : '',
        ].filter(Boolean).join(' · ');
        this.showToast(
          this.lang === 'ko'
            ? `★ 제단 자동 강화 완료! (${partsKo}) — 잠시 후 전장으로 합류합니다.`
            : `★ Auto Altar Upgrade! (${partsEn}) — Returning to battlefield...`,
        );
      }
      window.setTimeout(() => {
        if (this.pendingFacilityModal === 'altar' && this.autoPlay) {
          this.pendingFacilityModal = null;
          this.emitHud();
        }
      }, 1800);
      window.setTimeout(() => {
        if (!this.player.isDead && this.autoPlay) {
          this.pendingFacilityModal = null;
          this.returnToFieldFromHub();
        }
      }, 2600);
    }
    this.emitHud();
  }

  public clearPendingFacilityModal(): void {
    this.pendingFacilityModal = null;
    this.emitHud();
  }

  public clearPendingArenaRequest(): void {
    this.pendingArenaRequest = null;
    this.emitHud();
  }

  public triggerArenaForCurrentStage(): void {
    if (!this.started) this.startGame();
    this.activeChoice = null;
    this.bossCutin = null;
    this.bossCutinTimer = 0;
    this.storyNpcTalked = true;
    this.pendingArenaRequest = { mode: 'episode', episode: this.currentStageDef.episode };
    this.emitHud();
  }

  public launchInfiniteTower(floor: number): void {
    if (!this.save.clearedStages.includes(40) && (this.save.reincarnation || 0) === 0) {
      this.showToast(
        this.lang === 'ko'
          ? '40화를 1회 클리어하면 무한의 탑이 개방됩니다!'
          : 'Clear Episode 40 once to unlock the Infinite Tower!',
      );
      return;
    }
    this.pendingFacilityModal = null;
    this.pendingArenaRequest = {
      mode: 'infinite_tower',
      episode: 40,
      towerFloor: Math.max(1, Math.floor(floor)),
    };
    this.emitHud();
  }

  public getNearVehicleSpot(): WorldVehicleSpot | null {
    if (this.worldMode !== 'field') return null;
    for (const spot of WORLD_VEHICLE_SPOTS) {
      if (manhattan(this.player.gridX, this.player.gridY, spot.x, spot.y) <= 2) {
        return spot;
      }
    }
    return null;
  }

  private isIndoorTile(x: number, y: number): boolean {
    if (this.worldMode === 'tavern_interior' || this.worldMode === 'library_interior') return true;
    if (this.worldMode !== 'field') return false;
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return false;
    const cellKey = String(y * this.width + x);
    if (this.assets.world.palaceCells && this.assets.world.palaceCells[cellKey]) {
      return true;
    }
    const reg = this.getRegionAt(x, y);
    return (
      reg.biomeTheme === 'red_palace' ||
      reg.biomeTheme === 'black_citadel' ||
      reg.biomeTheme === 'lava_prison' ||
      reg.biomeTheme === 'dragon_cavern' ||
      reg.zone === 'cave'
    );
  }

  private hasAdjacentWaterTile(x: number, y: number): boolean {
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2],
    ]) {
      if (isWaterTile(this.assets.world, x + dx, y + dy)) return true;
    }
    return false;
  }

  private getAvailableVehicles(): Record<Exclude<VehicleKind, 'none'>, boolean> {
    if (this.worldMode !== 'field') {
      return { horse: false, carriage: false, ship: false, paraglider: false };
    }
    const px = this.player.gridX;
    const py = this.player.gridY;
    const indoor = this.isIndoorTile(px, py);
    return {
      horse: !indoor && (this.activeVehicle === 'horse' || this.isLandWalkable(px, py)),
      carriage:
        this.activeVehicle === 'carriage' ||
        (!indoor &&
          WORLD_VEHICLE_SPOTS.some((s) => s.kind === 'carriage' && manhattan(s.x, s.y, px, py) <= 3)),
      ship:
        this.activeVehicle === 'ship' ||
        WORLD_VEHICLE_SPOTS.some((s) => s.kind === 'ship' && manhattan(s.x, s.y, px, py) <= 4) ||
        this.hasAdjacentWaterTile(px, py),
      paraglider:
        this.activeVehicle === 'paraglider' ||
        (!indoor &&
          WORLD_VEHICLE_SPOTS.some((s) => s.kind === 'paraglider' && manhattan(s.x, s.y, px, py) <= 3)),
    };
  }

  public toggleVehicle(kind: Exclude<VehicleKind, 'none'>): void {
    if (!this.started) this.startGame();
    if (this.activeVehicle === kind) {
      this.mountVehicle('none');
    } else {
      this.mountVehicle(kind);
    }
  }

  public mountVehicle(kind: VehicleKind, spot?: WorldVehicleSpot): void {
    if (!this.started) this.startGame();
    if (kind !== 'none') {
      void ensureVehicleAssetsLoaded(this.assets);
    }
    if (this.worldMode !== 'field' && kind !== 'none') {
      this.showToast(
        this.lang === 'ko' ? '오픈월드 필드에서만 탈것을 이용할 수 있습니다.' : 'Vehicles are available on the open-world field.',
      );
      return;
    }

    const prev = this.activeVehicle;
    if (kind === 'none') {
      if (prev === 'none') return;
      if (prev === 'ship') {
        const nearLand = this.findAdjacentLandTile(this.player.gridX, this.player.gridY, 2);
        if (!nearLand && !this.isLandWalkable(this.player.gridX, this.player.gridY)) {
          this.showToast(
            this.lang === 'ko'
              ? '땅(해안) 근처로 이동하면 배에서 내릴 수 있습니다!'
              : 'Sail near land/shore to disembark from the ship!',
          );
          this.emitHud();
          return;
        }
        this.activeVehicle = 'none';
        this.player.vehicle = 'none';
        this.shipLeftShore = false;
        if (nearLand) {
          this.player.gridX = nearLand.x;
          this.player.gridY = nearLand.y;
          this.player.x = nearLand.x * TILE_SIZE;
          this.player.y = nearLand.y * TILE_SIZE;
          this.resetTrailAroundPlayer();
        }
      } else if (prev === 'paraglider') {
        this.handleParagliderLand(Date.now(), false);
        return;
      } else {
        this.activeVehicle = 'none';
        this.player.vehicle = 'none';
      }
      this.player.path = [];
      const dismountLabel: Record<Exclude<VehicleKind, 'none'>, [string, string]> = {
        horse: ['말에서 내렸습니다.', 'Dismounted from Horse.'],
        carriage: ['마차에서 내렸습니다.', 'Exited the Carriage.'],
        ship: ['해안에 상륙해 배에서 내렸습니다.', 'Disembarked onto shore.'],
        paraglider: ['패러글라이더에서 착지했습니다.', 'Landed from Paraglider.'],
      };
      this.showToast(this.lang === 'ko' ? dismountLabel[prev][0] : dismountLabel[prev][1]);
      this.broadcastSelfState(true);
      this.emitHud();
      return;
    }

    const avail = this.getAvailableVehicles();
    if (!avail[kind]) {
      const denyMap: Record<Exclude<VehicleKind, 'none'>, [string, string]> = {
        horse: [
          '실내나 바다 위에서는 말을 탈 수 없습니다.',
          'Cannot mount a Horse indoors or over water.',
        ],
        carriage: [
          '마차는 지정된 마차 정류장 근처에서만 탑승할 수 있습니다!',
          'Carriages can only be boarded at designated Carriage Stations!',
        ],
        ship: [
          '배는 항구 선착장이나 해안가에서만 승선할 수 있습니다!',
          'Ships can only be boarded at a Harbor Pier or coastline!',
        ],
        paraglider: [
          '패러글라이딩은 절벽·망루 활공 발사대 근처에서만 이륙할 수 있습니다!',
          'Paragliders can only launch from designated Cliff Launch Pads!',
        ],
      };
      this.showToast(this.lang === 'ko' ? denyMap[kind][0] : denyMap[kind][1]);
      this.emitHud();
      return;
    }

    if (kind === 'ship') {
      // Gently align ship onto nearest navigable water tile within radius 5 from harbor dock / coastline
      if (!isWaterTile(this.assets.world, this.player.gridX, this.player.gridY)) {
        let aligned = false;
        for (let r = 1; r <= 5 && !aligned; r++) {
          for (let dy = -r; dy <= r && !aligned; dy++) {
            for (let dx = -r; dx <= r && !aligned; dx++) {
              if (Math.abs(dx) + Math.abs(dy) !== r) continue;
              const nx = this.player.gridX + dx;
              const ny = this.player.gridY + dy;
              if (isWaterTile(this.assets.world, nx, ny)) {
                this.player.gridX = nx;
                this.player.gridY = ny;
                this.player.x = nx * TILE_SIZE;
                this.player.y = ny * TILE_SIZE;
                this.resetTrailAroundPlayer();
                aligned = true;
              }
            }
          }
        }
      }
    } else if (prev === 'ship' && !this.isLandWalkable(this.player.gridX, this.player.gridY)) {
      const safe = this.findNearestLandTile(this.player.gridX, this.player.gridY);
      this.player.gridX = safe.x;
      this.player.gridY = safe.y;
      this.player.x = safe.x * TILE_SIZE;
      this.player.y = safe.y * TILE_SIZE;
      this.resetTrailAroundPlayer();
    }

    void spot;
    this.activeVehicle = kind;
    this.player.vehicle = kind;
    if (kind === 'ship') {
      this.shipLeftShore = false;
      this.shipBoardedAt = Date.now();
    } else if (kind === 'paraglider') {
      this.gliderLaunchPos = { x: this.player.gridX, y: this.player.gridY };
      this.gliderExpiresAt = Date.now() + 10_000;
    } else {
      this.gliderExpiresAt = 0;
    }
    this.player.path = [];
    this.audio.playPlink(kind === 'paraglider' ? 'celia_gust' : 'gate_open', 0.45);
    const labelMap: Record<Exclude<VehicleKind, 'none'>, [string, string]> = {
      horse: ['적갈기 군마에 탑승했습니다! (육상 고속 이동)', 'Mounted Crimson-Mane Horse! (Fast land speed)'],
      carriage: ['엘윈 길드 마차에 탑승했습니다!', 'Boarded Elwin Convoy Carriage!'],
      ship: ['별빛 범선으로 출항했습니다! (해상 항해)', 'Set sail on Starlight Ship! (Ocean navigation)'],
      paraglider: [
        this.weather === 'wind'
          ? '패러글라이더 활공! 10초 후 자동 하강 (바람 가속 적용!)'
          : '패러글라이더 활공! 10초 후 자동 하강 (바다 추락 주의!)',
        this.weather === 'wind'
          ? 'Paragliding (10s limit) with Wind Boost!'
          : 'Paragliding! Auto-descent in 10s (avoid the ocean!)',
      ],
    };
    this.showToast(this.lang === 'ko' ? labelMap[kind][0] : labelMap[kind][1]);
    this.broadcastSelfState(true);
    this.emitHud();
  }

  private handleParagliderLand(now: number, expired: boolean): void {
    this.activeVehicle = 'none';
    this.player.vehicle = 'none';
    this.gliderExpiresAt = 0;
    this.player.path = [];

    const gx = this.player.gridX;
    const gy = this.player.gridY;
    if (isWaterTile(this.assets.world, gx, gy)) {
      const origin = this.gliderLaunchPos ?? { x: this.player.spawnX, y: this.player.spawnY };
      const respawnPt = this.findNearestLandTile(origin.x, origin.y);
      this.save.totalRevives = (this.save.totalRevives || 0) + 1;
      this.audio.play('death');
      this.player.gridX = respawnPt.x;
      this.player.gridY = respawnPt.y;
      this.player.x = respawnPt.x * TILE_SIZE;
      this.player.y = respawnPt.y * TILE_SIZE;
      this.player.hp = this.player.maxHp;
      this.save.hp = this.player.hp;
      this.resetTrailAroundPlayer();
      this.centerCameraImmediate();
      this.updateCurrentRegion();
      this.pushFloatingText(
        this.player.x + 8,
        this.player.y - 12,
        this.lang === 'ko' ? '바다 추락 · 출발지 부활!' : 'Sea Crash · Respawned!',
        '#fb7185',
        now,
      );
      this.showToast(
        this.lang === 'ko'
          ? '바다에 떨어져 사망했습니다! 활공 출발 지점에서 부활합니다.'
          : 'Crashed into the ocean! Respawned at your launch point.',
      );
      this.persistSave(true);
    } else {
      if (!this.isLandWalkable(gx, gy)) {
        const safe = this.findNearestLandTile(gx, gy);
        this.player.gridX = safe.x;
        this.player.gridY = safe.y;
        this.player.x = safe.x * TILE_SIZE;
        this.player.y = safe.y * TILE_SIZE;
        this.resetTrailAroundPlayer();
      }
      this.showToast(
        expired
          ? this.lang === 'ko'
            ? '활공 시간(10초)이 끝나 착지했습니다.'
            : '10s glide ended — landed safely.'
          : this.lang === 'ko'
            ? '패러글라이더에서 착지했습니다.'
            : 'Landed from Paraglider.',
      );
    }
    this.gliderLaunchPos = null;
    this.broadcastSelfState(true);
    this.emitHud();
  }

  public setTimeOfDay(phase: TimeOfDayPhase): void {
    const hourMap: Record<TimeOfDayPhase, number> = {
      morning: 8.5,
      noon: 13.0,
      evening: 18.5,
      night: 23.0,
    };
    this.worldClockHour = hourMap[phase] ?? 13.0;
    this.emitHud();
  }

  public setWeather(weather: WeatherKind): void {
    this.weather = weather;
    this.lastWeatherShiftAt = Date.now();
    this.emitHud();
  }

  public triggerFieldSkirmish(mobKind?: MobKind): void {
    if (!this.started) this.startGame();
    this.worldMode = 'field';
    this.width = this.worldWidth;
    this.height = this.worldHeight;
    const targetMob =
      this.roamingMobs.find((m) => !m.isDead && (!mobKind || m.mobKind === mobKind)) ||
      this.eliteMobs.find((m) => !m.isDead);
    const kind: MobKind = mobKind || targetMob?.mobKind || 'crimsonraider';
    this.pendingArenaRequest = {
      mode: 'field_skirmish',
      episode: this.currentStageDef.episode,
      regionId: targetMob?.regionId ?? this.currentRegionId,
      mobId: targetMob?.id,
      mobKind: kind,
      mobNameKo: targetMob?.name || (MOB_LABELS[kind] || MOB_LABELS.crimsonraider).ko,
      mobNameEn: targetMob?.name || (MOB_LABELS[kind] || MOB_LABELS.crimsonraider).en,
      isElite: Boolean(targetMob?.isFieldElite),
    };
    this.emitHud();
  }

  private syncArenaProgress(progress?: {
    finalLevel?: number;
    finalXp?: number;
    activeSkills?: Record<string, number>;
    passiveSkills?: Record<string, number>;
  }): void {
    if (!progress) return;
    if (progress.activeSkills) {
      this.save.activeSkills = { ...(this.save.activeSkills || {}), ...progress.activeSkills };
    }
    if (progress.passiveSkills) {
      this.save.passiveSkills = { ...(this.save.passiveSkills || {}), ...progress.passiveSkills };
    }
    const prevLevel = Math.max(1, this.save.level || 1);
    const prevXp = Math.max(0, this.save.xp || 0);
    if (typeof progress.finalLevel === 'number' && Number.isFinite(progress.finalLevel)) {
      const nextLevel = Math.max(1, Math.floor(progress.finalLevel));
      const nextXp = Math.max(0, Math.round(progress.finalXp || 0));
      if (nextLevel > prevLevel) {
        this.save.level = nextLevel;
        this.save.xp = nextXp;
      } else if (nextLevel === prevLevel && nextXp > prevXp) {
        this.save.xp = nextXp;
      }
      // Normalize any overflow XP just in case
      while ((this.save.xp || 0) >= this.getXpToNextLevel(this.save.level || 1)) {
        this.save.xp -= this.getXpToNextLevel(this.save.level || 1);
        this.save.level = (this.save.level || 1) + 1;
      }
      this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
    }
  }

  public completeArenaBattle(result: {
    mode: 'episode' | 'infinite_tower' | 'field_skirmish';
    episode: number;
    towerFloor?: number;
    mobId?: string;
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
    isFarmRepeat?: boolean;
  }): void {
    const now = Date.now();
    this.pendingArenaRequest = null;
    this.fieldEncounterCooldownUntil = now + 2800;
    if (this.arenaSuspended) {
      this.setArenaSuspended(false);
    }
    this.save.gold = (this.save.gold || 0) + Math.max(0, Math.round(result.goldEarned));
    this.save.totalKills += Math.max(0, result.kills);
    this.save.activeSkills = { ...(this.save.activeSkills || {}), ...result.activeSkills };
    this.save.passiveSkills = { ...(this.save.passiveSkills || {}), ...result.passiveSkills };

    if (!this.save.inventory) this.save.inventory = [];
    for (const eq of result.itemsEarned) {
      if (this.save.inventory.length < 120) this.save.inventory.push(eq);
    }
    if (!this.save.runes) {
      this.save.runes = { ember: 0, frost: 0, star: 0, gale: 0, blood: 0, aegis: 0, abyss: 0 };
    }
    for (const [rKey, cnt] of Object.entries(result.runesEarned)) {
      const rk = rKey as QuestRuneId;
      this.save.runes[rk] = (this.save.runes[rk] || 0) + (cnt || 0);
    }

    if (typeof result.finalLevel === 'number') {
      this.syncArenaProgress(result);
    } else {
      this.grantXp(result.xpEarned, now);
    }

    if (result.mode === 'field_skirmish') {
      if (result.mobId) {
        const mob = [...this.roamingMobs, ...this.eliteMobs].find((m) => m.id === result.mobId);
        if (mob && !mob.isDead) {
          mob.hp = 0;
          mob.isDead = true;
          mob.respawnAt = mob.isFieldElite ? 0 : now + 22000;
          if (mob.isFieldElite && mob.eliteId) {
            if (!this.save.defeatedElites) this.save.defeatedElites = [];
            if (!this.save.defeatedElites.includes(mob.eliteId)) {
              this.save.defeatedElites.push(mob.eliteId);
            }
          }
        }
      }
      this.player.hp = Math.max(Math.round(this.player.maxHp * 0.4), result.hpRemaining);
      this.save.hp = this.player.hp;
      this.showToast(
        this.lang === 'ko'
          ? `타워 소탕전 승리! (+${result.goldEarned}G · +${result.xpEarned} XP)`
          : `Field Skirmish Cleared! (+${result.goldEarned}G · +${result.xpEarned} XP)`,
      );
      this.persistSave(true);
      this.emitHud();
      return;
    }

    const score = computeArenaScore({
      episode: result.episode,
      kills: result.kills,
      remainingHpPct: Math.round((result.hpRemaining / Math.max(1, result.maxHp)) * 100),
      timeBonusSec: result.timeBonusSec,
      level: this.save.level || 1,
    });

    const heroId = this.save.selectedHero || 'kadan';
    const playerName = this.getActiveHeroDisplayName();
    recordEpisodeRankEntry({
      episode: result.episode,
      playerName,
      heroId,
      score,
      level: this.save.level || 1,
      clearedAt: now,
      isSelf: true,
    });
    this.coop.sendRankUpdate(result.episode, playerName, heroId, score, this.save.level || 1, now);

    if (result.mode === 'infinite_tower') {
      const clearedFloor = result.towerFloor || 1;
      this.save.highestInfiniteFloor = Math.max(this.save.highestInfiniteFloor || 0, clearedFloor);
      this.showToast(
        this.lang === 'ko'
          ? `무한의 탑 ${clearedFloor}층 정복! (+${result.goldEarned}G · 점수 ${score})`
          : `Infinite Tower Floor ${clearedFloor} Cleared! (+${result.goldEarned}G · Score ${score})`,
      );
      this.persistSave(true);
      this.emitHud();
      return;
    }

    if (result.isFarmRepeat) {
      this.player.hp = this.player.maxHp;
      this.save.hp = this.player.hp;
      this.showToast(
        this.lang === 'ko'
          ? `[앵벌 제단] EP ${result.episode} 반복 사냥 완료! (+${result.goldEarned}G · +${result.xpEarned} XP)`
          : `[Farm Altar] EP ${result.episode} repeat hunt cleared! (+${result.goldEarned}G · +${result.xpEarned} XP)`,
      );
      this.persistSave(true);
      this.emitHud();
      return;
    }

    // Mark all stage field mobs defeated and run completeStage
    for (const m of this.questMobs) {
      m.hp = 0;
      m.isDead = true;
    }
    this.completeStage(now);
    if (result.episode === 1) {
      this.showToast(
        this.lang === 'ko'
          ? 'EP 1 클리어! 상단 포털 버튼으로 엘윈 기지마을에 입장할 수 있습니다!'
          : 'EP 1 Cleared! Use the Portal button to enter Elwin Base Village!',
      );
    }
  }

  public failArenaBattle(
    hpLost = 0,
    progress?: {
      finalLevel?: number;
      finalXp?: number;
      activeSkills?: Record<string, number>;
      passiveSkills?: Record<string, number>;
    },
  ): void {
    this.pendingArenaRequest = null;
    this.fieldEncounterCooldownUntil = Date.now() + 2800;
    if (this.arenaSuspended) {
      this.setArenaSuspended(false);
    }
    this.syncArenaProgress(progress);
    this.save.totalDamageTaken += Math.max(0, Math.round(hpLost));
    this.player.hp = 0;
    this.handleDeath(this.player, false, Date.now());
  }

  public retreatFromArena(progress?: {
    finalLevel?: number;
    finalXp?: number;
    goldEarned?: number;
    activeSkills?: Record<string, number>;
    passiveSkills?: Record<string, number>;
  }): void {
    const now = Date.now();
    this.pendingArenaRequest = null;
    this.lastArenaTriggerAt = now;
    this.fieldEncounterCooldownUntil = now + 8000;
    this.autoPlay = false;
    this.player.path = [];
    this.player.targetId = null;
    if (this.arenaSuspended) {
      this.setArenaSuspended(false);
    }
    if (progress?.goldEarned && progress.goldEarned > 0) {
      this.save.gold = (this.save.gold || 0) + Math.round(progress.goldEarned);
    }
    this.syncArenaProgress(progress);
    this.showToast(
      this.lang === 'ko'
        ? '타워 전투를 중단하고 자동전투를 해제했습니다.'
        : 'Exited Tower battle and disabled AUTO mode.',
    );
    this.persistSave(true);
    this.emitHud();
  }

  // =========================================================================
  // RPG Actions: Potions, Dash, Field Skills, Bank, Armory, Altar, Shop, Bag
  // =========================================================================

  public grantSupplyChestItems(items: QuestEquipItem[]): void {
    if (!items || items.length === 0) return;
    if (!this.save.inventory) this.save.inventory = [];
    let bestRarity: 'none' | 'legendary' | 'mythic' = 'none';
    for (const item of items) {
      if (this.save.inventory.length < 120) {
        this.save.inventory.unshift(item);
      } else {
        this.save.inventory[this.save.inventory.length - 1] = item;
      }
      if (item.rarity === 'mythic') bestRarity = 'mythic';
      else if (item.rarity === 'legendary' && bestRarity !== 'mythic') bestRarity = 'legendary';
    }
    if (bestRarity !== 'none') {
      this.audio.playDiabloDrop(bestRarity);
    } else {
      this.audio.play('chest');
    }
    this.persistSave(true);
    this.emitHud();
  }

  public useHpPotion(): boolean {
    if (!this.started || this.player.isDead) return false;
    const count = this.save.hpPotions ?? 0;
    if (count <= 0 || this.player.hp >= this.player.maxHp) return false;
    this.save.hpPotions = count - 1;
    const heal = Math.max(35, Math.round(this.player.maxHp * 0.45));
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
    this.save.hp = this.player.hp;
    this.audio.play('heal');
    this.pushFloatingText(this.player.x + 8, this.player.y - 8, `+${heal} HP`, '#4ade80', Date.now());
    this.persistSave(true);
    this.emitHud();
    return true;
  }

  public useMpPotion(): boolean {
    if (!this.started || this.player.isDead) return false;
    const count = this.save.mpPotions ?? 0;
    if (count <= 0 || this.mp >= this.maxMp) return false;
    this.save.mpPotions = count - 1;
    const restore = Math.max(25, Math.round(this.maxMp * 0.5));
    this.mp = Math.min(this.maxMp, this.mp + restore);
    this.audio.play('heal');
    this.pushFloatingText(this.player.x + 8, this.player.y - 8, `+${restore} MP`, '#38bdf8', Date.now());
    this.persistSave(true);
    this.emitHud();
    return true;
  }

  private getFieldDashCooldownMs(): number {
    return getEquippedMythicEffects(this.save).has('enigma_dash_1s') ? 1000 : 2600;
  }

  public spendGold(amount: number): boolean {
    const cost = Math.max(0, Math.round(amount));
    if (cost <= 0) return true;
    if ((this.save.gold || 0) < cost) return false;
    this.save.gold = Math.max(0, (this.save.gold || 0) - cost);
    this.persistSave(true);
    this.emitHud();
    return true;
  }

  public grantGold(amount: number): void {
    const gain = Math.max(0, Math.round(amount));
    if (gain <= 0) return;
    this.save.gold = (this.save.gold || 0) + gain;
    this.persistSave(true);
    this.emitHud();
  }

  public triggerDash(): boolean {
    if (!this.started || this.player.isDead) return false;
    const now = Date.now();
    if (now - this.lastDashAt < this.getFieldDashCooldownMs()) return false;
    this.lastDashAt = now;
    const dirMap: Record<Orientation, [number, number]> = {
      up: [0, -1],
      down: [0, 1],
      left: [-1, 0],
      right: [1, 0],
    };
    const [dx, dy] = dirMap[this.player.orientation] || [0, 1];
    const startX = this.player.x + TILE_SIZE * 0.5;
    const startY = this.player.y + TILE_SIZE * 0.5;
    let moved = false;
    for (let step = 3; step >= 1; step--) {
      const nx = this.player.gridX + dx * step;
      const ny = this.player.gridY + dy * step;
      if (this.isWalkable(nx, ny)) {
        this.player.gridX = nx;
        this.player.gridY = ny;
        this.player.x = nx * TILE_SIZE;
        this.player.y = ny * TILE_SIZE;
        moved = true;
        break;
      }
    }
    this.player.invincibleUntil = Math.max(this.player.invincibleUntil, now + 450);
    this.fieldPerfectDodgeUntil = Math.max(this.fieldPerfectDodgeUntil, now + 460);
    this.audio.playCombatFoley('dash');
    if (moved) {
      const endX = this.player.x + TILE_SIZE * 0.5;
      const endY = this.player.y + TILE_SIZE * 0.5;
      const hasEnigma = getEquippedMythicEffects(this.save).has('enigma_dash_1s');
      const ghostColor = hasEnigma ? '#fde047' : '#7dd3fc';
      for (let gi = 0; gi < 3; gi++) {
        const frac = (gi + 0.5) / 3;
        if (this.fieldDashGhosts.length >= 10) this.fieldDashGhosts.shift();
        this.fieldDashGhosts.push({
          x: startX + (endX - startX) * frac,
          y: startY + (endY - startY) * frac,
          color: ghostColor,
          life: 0.22 + gi * 0.045,
          maxLife: 0.22 + gi * 0.045,
        });
      }
      this.spawnFieldSparks(startX, startY, '#bae6fd', 6, 36);
      this.spawnFieldSparks(endX, endY, '#e0f2fe', 7, 46);
      this.spawnFieldShockwave(endX, endY, 16, ghostColor, 0.24, 1.8);
      this.triggerFieldCamKick(dx, dy, 3.2);

      // Field Dash-Strike: cleaving past or landing beside an active World Raid Boss or Rainbow Goblin
      let dashStrikeLanded = false;
      const raid = this.worldRaid;
      if (
        this.worldMode === 'field' &&
        raid &&
        raid.status === 'active' &&
        raid.def.regionId === this.currentRegionId
      ) {
        const rdx = raid.x + TILE_SIZE * 0.5 - endX;
        const rdy = raid.y + TILE_SIZE * 0.5 - endY;
        if (Math.hypot(rdx, rdy) <= TILE_SIZE * 4.2) {
          const stats = this.getHeroTotalStats(now);
          const isCrit = hasEnigma || Math.random() * 100 < stats.critChance + 25;
          const baseDmg = Math.max(150, Math.min(520, Math.round(stats.attackPower * 4.2)));
          const dmg = isCrit ? Math.round(baseDmg * (stats.critDamage / 100)) : baseDmg;
          this.player.orientation = raid.x < this.player.x ? 'left' : 'right';
          this.player.facingLeft = raid.x < this.player.x;
          this.player.animState = 'atk';
          this.player.animFrame = 0;
          this.playerInCombatUntil = now + 4500;
          this.damageWorldRaidBoss(dmg, this.player.name, true, now, isCrit, 24);
          this.coop.broadcastRaidBossHit(raid.raidId, dmg, raid.hp, this.player.name);
          dashStrikeLanded = true;
        }
      }
      const gob = this.rainbowGoblin;
      if (this.worldMode === 'field' && gob && gob.hp > 0) {
        const gdx = gob.x + TILE_SIZE * 0.5 - endX;
        const gdy = gob.y + TILE_SIZE * 0.5 - endY;
        if (Math.hypot(gdx, gdy) <= TILE_SIZE * 3.4) {
          this.hitRainbowGoblin(now);
          dashStrikeLanded = true;
        }
      }
      if (dashStrikeLanded) {
        this.triggerFieldHitstop(0.028, 200);
        this.triggerFieldShake(3.6, 0.16);
        this.fieldCritFlash = Math.max(this.fieldCritFlash, 0.55);
        this.spawnFieldShockwave(endX, endY, 30, '#fde047', 0.32, 2.4);
        this.spawnFieldSparks(endX, endY, '#fde047', 11, 66);
        this.pulseFieldHaptic(12);
        this.pushFloatingText(
          endX,
          endY - 22,
          this.lang === 'ko' ? '대시 강타!' : 'DASH STRIKE!',
          '#fde047',
          now,
          true,
        );
      }
    }
    this.emitHud();
    return true;
  }

  public castFieldSkill(skillId: string): boolean {
    if (!this.started || this.player.isDead || this.worldMode !== 'field') return false;
    const sk = QUEST_ACTIVE_SKILLS.find((s) => s.id === skillId);
    if (!sk) return false;
    const skLv = this.save.activeSkills?.[skillId] || 0;
    if (skLv <= 0) return false;
    const now = Date.now();
    const readyAt = this.skillCooldowns[skillId] || 0;
    if (now < readyAt || this.mp < sk.mpCost) return false;

    const stats = this.getHeroTotalStats(now);
    const cdMs = Math.max(600, Math.round(sk.baseCooldown * 1000 * (1 - stats.cooldownReduction / 100)));
    this.mp -= sk.mpCost;
    this.skillCooldowns[skillId] = now + cdMs;
    const fieldFoley =
      sk.pattern === 'flame_meteor' || sk.pattern === 'ember_wave' || sk.element === 'fire'
        ? 'skill_flame'
        : sk.pattern === 'frost_nova'
          ? 'skill_frost'
          : sk.pattern === 'thunder_chain'
            ? 'skill_lightning'
            : sk.pattern === 'star_beam' || sk.pattern === 'orbit_blades'
              ? 'skill_astral'
              : 'slash';
    this.audio.playCombatFoley(fieldFoley, sk.pattern === 'flame_meteor' ? 0.9 : 1.0);

    const vfxId =
      sk.element === 'wind'
        ? 'celia_gust'
        : sk.element === 'fire'
          ? 'ignis_flame'
          : sk.element === 'iron'
            ? 'grimli_axe'
            : 'kadan_slash';
    const px = this.player.x + 8;
    const py = this.player.y + 8;
    this.pushPixelFx(vfxId, px, py, 420, 'sk-vfx', now);
    this.spawnFieldShockwave(px, py, 24, sk.color || '#fde047', 0.3, 2.2);
    this.spawnFieldSparks(px, py, sk.color || '#fde047', 8, 52);
    this.triggerFieldShake(2.2, 0.12);

    // Field mobs and stage bosses have no field HP (defeated only inside Arena encounters),
    // EXCEPT the live Giant World Raid Boss fought directly on the open-world field!
    if (this.worldRaid && this.worldRaid.status === 'active') {
      const dist = Math.hypot(this.player.gridX - this.worldRaid.gridX, this.player.gridY - this.worldRaid.gridY);
      if (dist <= 6.0) {
        const skillDmg = Math.max(
          220,
          Math.min(720, Math.round(stats.attackPower * (4.2 + skLv * 0.55))),
        );
        this.damageWorldRaidBoss(skillDmg, this.player.name, true, now, false, 18);
        this.coop.broadcastRaidBossHit(this.worldRaid.raidId, skillDmg, this.worldRaid.hp, this.player.name);
      }
    }
    this.emitHud();
    return true;
  }

  public setSelectedHero(heroId: QuestHeroId): void {
    this.save.selectedHero = heroId;
    this.invalidateHeroStatsCache();
    this.player.name = this.getActiveHeroDisplayName();
    this.player.artId = this.getPlayerArtForStage(this.currentStageDef.episode);
    if (this.player.artId) {
      void ensureQuestSpriteSheets(this.assets, [this.player.artId]);
    }
    this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
    this.player.hp = Math.min(this.player.maxHp, this.player.hp);
    this.mp = Math.min(this.maxMp, this.mp);
    this.audio.play('achievement');
    this.persistSave(true);
    this.emitHud();
  }

  public depositBankGold(amount: number): boolean {
    const pocket = Math.max(0, Math.floor(this.save.gold || 0));
    const amt = Math.min(pocket, Math.max(0, Math.floor(amount)));
    if (amt <= 0) return false;
    this.save.gold = pocket - amt;
    this.save.bankGold = (this.save.bankGold || 0) + amt;
    this.audio.play('loot');
    this.persistSave(true);
    this.emitHud();
    return true;
  }

  public withdrawBankGold(amount: number): boolean {
    const banked = Math.max(0, Math.floor(this.save.bankGold || 0));
    const amt = Math.min(banked, Math.max(0, Math.floor(amount)));
    if (amt <= 0) return false;
    this.save.bankGold = banked - amt;
    this.save.gold = (this.save.gold || 0) + amt;
    this.audio.play('loot');
    this.persistSave(true);
    this.emitHud();
    return true;
  }

  public upgradeHeroTrait(traitId: string): boolean {
    const hero = getQuestHeroDef(this.save.selectedHero || 'kadan');
    const trait = hero.traits.find((t) => t.id === traitId);
    if (!trait) return false;
    if (!this.save.heroTraits) this.save.heroTraits = {};
    const curLv = this.save.heroTraits[traitId] || 0;
    if (curLv >= trait.maxLevel) return false;
    if (trait.requires && (this.save.heroTraits[trait.requires] || 0) <= 0) return false;
    const cost = Math.round(trait.costBase * (curLv + 1));
    if ((this.save.gold || 0) < cost) return false;
    this.save.gold = (this.save.gold || 0) - cost;
    this.save.heroTraits[traitId] = curLv + 1;
    this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 20);
    this.audio.play('achievement');
    this.persistSave(true);
    this.emitHud();
    return true;
  }

  public upgradeAltar(altarId: string): boolean {
    const def = ELWIN_ALTAR_UPGRADES.find((a) => a.id === altarId);
    if (!def) return false;
    if (!this.save.altarLevels) this.save.altarLevels = {};
    const curLv = this.save.altarLevels[altarId] || 0;
    if (curLv >= def.maxLevel) return false;
    const cost = Math.round(def.costBase * (curLv + 1));
    if ((this.save.gold || 0) < cost) return false;
    this.save.gold = (this.save.gold || 0) - cost;
    this.save.altarLevels[altarId] = curLv + 1;
    this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 20);
    this.audio.play('achievement');
    this.persistSave(true);
    this.emitHud();
    return true;
  }

  public equipInventoryItem(uid: string): boolean {
    const inv = this.save.inventory || [];
    const idx = inv.findIndex((i) => i.uid === uid);
    if (idx < 0) return false;
    const item = inv[idx];
    if (!this.save.equipped) this.save.equipped = {};
    const prev = this.save.equipped[item.slot];
    const nextInv = inv.filter((i) => i.uid !== uid);
    if (prev) nextInv.push(prev);
    this.save.equipped[item.slot] = item;
    this.save.inventory = nextInv;
    this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
    this.player.hp = Math.min(this.player.maxHp, this.player.hp);
    this.audio.play('loot');
    this.persistSave(true);
    this.emitHud();
    return true;
  }

  public unequipSlot(slot: EquipSlot): boolean {
    if (!this.save.equipped || !this.save.equipped[slot]) return false;
    const item = this.save.equipped[slot]!;
    delete this.save.equipped[slot];
    if (!this.save.inventory) this.save.inventory = [];
    this.save.inventory.push(item);
    this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
    this.player.hp = Math.min(this.player.maxHp, this.player.hp);
    this.audio.play('loot');
    this.persistSave(true);
    this.emitHud();
    return true;
  }

  public enhanceInventoryItem(uid: string): boolean {
    const inv = this.save.inventory || [];
    let target = inv.find((i) => i.uid === uid);
    if (!target && this.save.equipped) {
      target = Object.values(this.save.equipped).find((i) => i?.uid === uid);
    }
    if (!target || target.enhanceLevel >= 10) return false;
    const goldCost = 40 + target.enhanceLevel * 35;
    const dustCost = 2 + target.enhanceLevel * 2;
    if ((this.save.gold || 0) < goldCost || (this.save.dust || 0) < dustCost) return false;
    this.save.gold = (this.save.gold || 0) - goldCost;
    this.save.dust = (this.save.dust || 0) - dustCost;
    target.enhanceLevel += 1;
    this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
    this.audio.play('achievement');
    this.persistSave(true);
    this.emitHud();
    return true;
  }

  public socketRuneIntoItem(uid: string, runeId: QuestRuneId): boolean {
    if (!this.save.runes || (this.save.runes[runeId] || 0) <= 0) return false;
    const inv = this.save.inventory || [];
    let target = inv.find((i) => i.uid === uid);
    if (!target && this.save.equipped) {
      target = Object.values(this.save.equipped).find((i) => i?.uid === uid);
    }
    if (!target || target.socketedRunes.length >= target.sockets) return false;
    this.save.runes[runeId] -= 1;
    target.socketedRunes.push(runeId);
    this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
    this.audio.play('achievement');
    this.persistSave(true);
    this.emitHud();
    return true;
  }

  public sortInventory(mode: EquipSortMode): void {
    this.save.inventory = sortEquipment(this.save.inventory || [], mode);
    this.persistSave(true);
    this.emitHud();
  }

  public bulkDismantle(maxRarity: 'common' | 'magic' | 'rare'): {
    dismantledCount: number;
    goldGained: number;
    dustGained: number;
    runesGainedCount: number;
  } {
    const res = bulkDismantleEquipment(this.save.inventory || [], maxRarity);
    this.save.inventory = res.remaining;
    this.save.gold = (this.save.gold || 0) + res.goldGained;
    this.save.dust = (this.save.dust || 0) + res.dustGained;
    if (res.totalRunesGained > 0) {
      if (!this.save.runes) {
        this.save.runes = { ember: 0, frost: 0, gale: 0, aegis: 0, blood: 0, star: 0, abyss: 0 };
      }
      for (const [rId, cnt] of Object.entries(res.runesGained) as Array<[QuestRuneId, number]>) {
        if (cnt > 0) {
          this.save.runes[rId] = (this.save.runes[rId] || 0) + cnt;
        }
      }
    }
    if (res.dismantledCount > 0) {
      this.audio.play('loot');
      if (res.totalRunesGained > 0) {
        this.showToast(
          this.lang === 'ko'
            ? `장비 ${res.dismantledCount}개 분해 완료! +${res.goldGained}G · 가루 +${res.dustGained} · 보너스 룬 +${res.totalRunesGained}`
            : `Dismantled ${res.dismantledCount} items! +${res.goldGained}G · +${res.dustGained} Dust · +${res.totalRunesGained} Bonus Rune`,
          2800,
        );
      }
    }
    this.persistSave(true);
    this.emitHud();
    return {
      dismantledCount: res.dismantledCount,
      goldGained: res.goldGained,
      dustGained: res.dustGained,
      runesGainedCount: res.totalRunesGained,
    };
  }

  public buyShopItem(item: QuestEquipItem, price: number): boolean {
    if ((this.save.gold || 0) < price) return false;
    if (!this.save.inventory) this.save.inventory = [];
    this.save.gold = (this.save.gold || 0) - price;
    this.save.inventory.push(item);
    this.audio.play('loot');
    this.persistSave(true);
    this.emitHud();
    return true;
  }

  public buyPotion(kind: 'hp' | 'mp', qty = 1): boolean {
    const cost = qty * 25;
    if ((this.save.gold || 0) < cost) return false;
    this.save.gold = (this.save.gold || 0) - cost;
    if (kind === 'hp') {
      this.save.hpPotions = Math.min(99, (this.save.hpPotions ?? 0) + qty);
    } else {
      this.save.mpPotions = Math.min(99, (this.save.mpPotions ?? 0) + qty);
    }
    this.audio.play('loot');
    this.persistSave(true);
    this.emitHud();
    return true;
  }

  public sellInventoryItem(uid: string): boolean {
    const inv = this.save.inventory || [];
    const target = inv.find((i) => i.uid === uid);
    if (!target) return false;
    this.save.inventory = inv.filter((i) => i.uid !== uid);
    this.save.gold = (this.save.gold || 0) + Math.max(10, target.sellValue);
    this.audio.play('loot');
    this.persistSave(true);
    this.emitHud();
    return true;
  }

  public grantGoldForTest(amount: number): void {
    this.save.gold = (this.save.gold || 0) + Math.max(0, Math.floor(amount));
    this.persistSave(true);
    this.emitHud();
  }

  public adjustGold(delta: number, toastMsg?: string): number {
    const next = Math.max(0, Math.floor((this.save.gold || 0) + delta));
    this.save.gold = next;
    if (toastMsg) {
      this.showToast(toastMsg);
    }
    this.persistSave(true);
    this.emitHud();
    return next;
  }

  public addPotions(hpCount: number, mpCount: number): void {
    this.save.hpPotions = Math.max(0, (this.save.hpPotions || 0) + Math.floor(hpCount));
    this.save.mpPotions = Math.max(0, (this.save.mpPotions || 0) + Math.floor(mpCount));
    this.persistSave(true);
    this.emitHud();
  }

  public unlockElwinHubForTest(): void {
    if (!this.save.clearedStages.includes(1)) this.save.clearedStages.push(1);
    this.save.highestUnlockedStage = Math.max(2, this.save.highestUnlockedStage);
    this.refreshGateCollisions();
    this.persistSave(true);
    this.emitHud();
  }

  public simulateDeathForTest(): void {
    if (!this.started) this.startGame();
    this.player.hp = 0;
    this.handleDeath(this.player, false, Date.now());
  }

  private handleDeath(victim: CharacterActor, killedByLocalPlayer: boolean, now: number): void {
    victim.isDead = true;
    victim.targetId = null;
    if (victim.id === 'player') {
      this.pendingArenaRequest = null;
    }
    victim.path = [];
    victim.isDyingAnim = true;
    victim.dyingAnimTimer = 0;

    if (victim.kind === 'player') {
      if (this.consecutiveAutoDeathStage !== this.currentStageDef.episode) {
        this.consecutiveAutoDeaths = 0;
        this.consecutiveAutoDeathStage = this.currentStageDef.episode;
      }
      this.consecutiveAutoDeaths += 1;
      const unbanked = Math.max(0, Math.floor(this.save.gold || 0));
      const dropped = Math.floor(unbanked * 0.4);
      if (dropped > 0) {
        const prevAmt = this.save.droppedGoldPile?.amount || 0;
        this.save.droppedGoldPile = {
          x: this.player.gridX,
          y: this.player.gridY,
          amount: prevAmt + dropped,
          regionId: this.currentRegionId,
        };
        this.save.gold = unbanked - dropped;
        this.droppedGoldOnDeath = dropped;
      } else {
        this.droppedGoldOnDeath = 0;
      }
      this.audio.play('death');
      this.persistSave(true);
      this.emitHud();
      return;
    }

    if (victim.kind === 'mob' && victim.mobKind) {
      const mobKind = victim.mobKind;
      if (killedByLocalPlayer) {
        this.audio.play(Math.random() < 0.5 ? 'kill1' : 'kill2');
        this.save.totalKills += 1;
        this.save.killsByKind[mobKind] = (this.save.killsByKind[mobKind] || 0) + 1;
        const healAmt = Math.max(8, Math.round(this.player.maxHp * 0.1));
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
        this.save.hp = this.player.hp;
        const reinc = this.save.reincarnation || 0;
        const xpGain = victim.isStageBoss
          ? 70 + this.currentStageDef.chapter * 18 + reinc * 25
          : victim.isFieldElite
            ? 45 + (victim.regionId || 0) * 14 + reinc * 18
            : victim.isRoamingMob
              ? 12 + (victim.regionId || 0) * 6 + reinc * 8
              : 18 + this.currentStageDef.chapter * 8 + reinc * 10;
        this.grantXp(xpGain, now);
        this.grantFieldMobDrops(victim, now);
      }

      // Field Elite defeated handling
      if (victim.isFieldElite && victim.eliteId) {
        if (!this.save.defeatedElites) this.save.defeatedElites = [];
        if (!this.save.defeatedElites.includes(victim.eliteId)) {
          this.save.defeatedElites.push(victim.eliteId);
        }
        this.showToast(getQuestStrings(this.lang).eliteDefeatedToast.replace('{name}', victim.name));
        this.items.push({
          id: this.nextId('elite-drop'),
          kind: 'burger',
          gridX: victim.gridX,
          gridY: victim.gridY,
          spawnedAt: now,
          expiresAt: now + 45000,
          droppedByPlayerKill: killedByLocalPlayer,
        });
        this.persistSave(true);
        this.emitHud();
        return;
      }

      // Roaming field mob defeated -> drop small loot & schedule 35s respawn
      if (victim.isRoamingMob) {
        victim.respawnAt = now + 35_000;
        const props = MOB_PROPERTIES[mobKind] || MOB_PROPERTIES.crimsonraider;
        const dropEntries = Object.entries(props.drops) as Array<[ItemKind, number]>;
        if (dropEntries.length > 0 && Math.random() < 0.4) {
          const picked = dropEntries[0][0];
          this.items.push({
            id: this.nextId(`roam-drop-${picked}`),
            kind: picked,
            gridX: victim.gridX,
            gridY: victim.gridY,
            spawnedAt: now,
            expiresAt: now + 30000,
            droppedByPlayerKill: killedByLocalPlayer,
          });
        }
        this.persistSave(false);
        return;
      }

      // Quest mob loot drop
      const aliveRemaining = this.questMobs.filter((m) => !m.isDead).length;
      if (aliveRemaining > 0) {
        const props = MOB_PROPERTIES[mobKind] || MOB_PROPERTIES.crimsonraider;
        const dropEntries = Object.entries(props.drops) as Array<[ItemKind, number]>;
        let dropped: ItemKind | null = null;
        const roll = Math.random() * 100;
        let acc = 0;
        for (const [itemKind, pct] of dropEntries) {
          acc += pct;
          if (roll < acc) {
            dropped = itemKind;
            break;
          }
        }
        if (dropped) {
          this.items.push({
            id: this.nextId(`drop-${dropped}`),
            kind: dropped,
            gridX: victim.gridX,
            gridY: victim.gridY,
            spawnedAt: now,
            expiresAt: now + 35000,
            droppedByPlayerKill: killedByLocalPlayer,
          });
        }
      }

      if (aliveRemaining === 0 && !this.stageCleared && this.pendingStageClearAt === 0) {
        const nextWave = this.currentWaveIndex + 1;
        if (nextWave < this.currentStageDef.waves.length) {
          this.spawnWave(nextWave);
          this.showToast(
            this.lang === 'ko'
              ? `웨이브 ${nextWave + 1}/${this.currentStageDef.waves.length} 시작!`
              : `Wave ${nextWave + 1}/${this.currentStageDef.waves.length}!`,
          );
        } else {
          const strings = getQuestStrings(this.lang);
          const defeatQuote = this.getBossDefeatQuote(this.currentStageDef);
          const bossName = this.lastBossDefeatInfo?.name || victim.name;
          const cutoutUrl =
            this.lastBossDefeatInfo?.cutoutUrl ||
            victim.bossCutoutUrl ||
            this.currentStageDef.victoryPortraitUrl;
          this.pendingStageClearAt = now + 2400;
          this.pendingNpcTargetId = null;
          this.player.path = [];
          this.bossCutin = {
            name: bossName,
            title: strings.bossDefeatTitle,
            quote: defeatQuote,
            cutoutUrl,
            variant: 'defeat',
          };
          this.bossCutinTimer = 2600;
          this.pushBubble(victim.id, defeatQuote, now, 2400);
          this.emitHud();
        }
      }
      this.persistSave(true);
    }
  }

  private getBossDefeatQuote(stage: StoryStageDef): string {
    const ko = this.lang === 'ko';
    if (stage.episode === 1) {
      return ko
        ? '크윽… 알렉산다르의 아케 성기사 검술이 이 정도였을 줄이야… 물러난다!'
        : 'Gah… To think Aleksandar’s Paladin blade hits this fiercely… Fall back!';
    }
    if (stage.episode === 38) {
      return ko
        ? '크아악… 내 심연의 왕관이… 별의 호흡 앞에 산산이 부서지는구나…!'
        : 'Argh… My abyssal crown… shatters before the Star-Breathing…!';
    }
    if (stage.episode === 40) {
      return ko
        ? '하하하! 훌륭하다 카단! 이제 네가 여는 새벽이 곧 세상의 희망이다!'
        : 'Hahaha! Splendid, Kadan! The dawn you usher in is the realm’s true hope!';
    }
    const poolKo = [
      '크윽… 네 별의 검기가 이토록 날카로울 줄은… 물러설 수밖에 없군!',
      '믿을 수 없어… 아직 풋내기에 불과할 텐데… 이 패배를 잊지 않겠다!',
      '이 힘은… 엘윈마을의 전설이 정말 살아 있었단 말인가…!',
      '큭… 오늘은 여기까지다! 하지만 심연의 그림자는 결코 사라지지 않는다!',
      '단숨에 꿰뚫렸군… 지나가라, 그 각오라면 다음 관문도 버틸 수 있겠지…',
    ];
    const poolEn = [
      'Gah… To think your Star-Breathing blade cuts this deep… I must retreat!',
      'Impossible… How can a wanderer wield such resolve?! I won’t forget this!',
      'This radiance… The legend of Elwin Village truly lives on…!',
      'Tch… Enough for today! Yet the abyssal shadow will never truly fade!',
      'Pierced clean through… Pass on, then—such resolve may survive what lies ahead…',
    ];
    const idx = stage.episode % poolKo.length;
    return ko ? poolKo[idx] : poolEn[idx];
  }

  private completeStage(now: number): void {
    if (this.stageCleared) return;
    this.stageCleared = true;
    this.consecutiveAutoDeaths = 0;
    this.consecutiveAutoDeathStage = -1;
    const stage = this.currentStageDef;
    const ep = stage.episode;

    const prevUnlocked = this.save.highestUnlockedStage;
    const nextStageEp = ep < 40 ? ep + 1 : null;
    if (!this.save.clearedStages.includes(ep)) {
      this.save.clearedStages.push(ep);
    }
    if (nextStageEp !== null) {
      this.save.highestUnlockedStage = Math.max(this.save.highestUnlockedStage, nextStageEp);
    }

    // Check newly opened gates & companions
    this.refreshGateCollisions();
    const newlyOpenedGate = this.assets.world.gates.find(
      (g) => prevUnlocked < g.unlockAtEpisode && this.save.highestUnlockedStage >= g.unlockAtEpisode,
    );
    if (newlyOpenedGate) {
      this.audio.playPlink('gate_open', 0.65);
    }
    this.syncCompanions(true);

    // Upgrade gear to chapter recommended tier
    if (stage.recommendedWeapon) {
      const recRank = WEAPON_RANKS.indexOf(stage.recommendedWeapon);
      const curRank = WEAPON_RANKS.indexOf(this.save.weapon);
      if (recRank > curRank) {
        this.save.weapon = stage.recommendedWeapon;
        this.player.weaponId = stage.recommendedWeapon;
        this.player.weaponLevel = getWeaponLevel(stage.recommendedWeapon);
      }
    }
    if (stage.recommendedArmor) {
      const recRank = ARMOR_RANKS.indexOf(stage.recommendedArmor);
      const curRank = ARMOR_RANKS.indexOf(this.save.armor === 'firefox' ? 'leatherarmor' : this.save.armor);
      if (recRank > curRank) {
        this.save.armor = stage.recommendedArmor;
        this.player.spriteId = stage.recommendedArmor;
        this.player.armorLevel = getArmorLevel(stage.recommendedArmor);
      }
    }

    let unlockedRelic = null;
    if (stage.relicCode && !this.save.collectedRelics.includes(stage.relicCode)) {
      this.save.collectedRelics.push(stage.relicCode);
      unlockedRelic = RELIC_BY_CODE[stage.relicCode] || null;
      this.relicBonuses = computeRelicBonuses(this.save.collectedRelics);
    }

    let chronicleUnlocked: { episode: number; titleKo: string; titleEn: string } | null = null;
    const unlockedChronEp = CHRONICLE_UNLOCK_MAP[ep];
    if (unlockedChronEp) {
      const chron = STORY_CHRONICLES.find((c) => c.episode === unlockedChronEp);
      if (chron) {
        if (!this.save.unlockedChronicles.includes(unlockedChronEp)) {
          this.save.unlockedChronicles.push(unlockedChronEp);
          chronicleUnlocked = {
            episode: chron.episode,
            titleKo: chron.titleKo,
            titleEn: chron.titleEn,
          };
        }
        if (chron.relicCode && !this.save.collectedRelics.includes(chron.relicCode)) {
          this.save.collectedRelics.push(chron.relicCode);
          unlockedRelic = RELIC_BY_CODE[chron.relicCode] || unlockedRelic;
          this.relicBonuses = computeRelicBonuses(this.save.collectedRelics);
        }
      }
    }

    this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.45));
    this.save.hp = this.player.hp;

    this.activeChoice = null;
    this.bossCutin = null;
    const isFinaleEnding = ep === 40;
    this.stageClearBanner = {
      episode: ep,
      titleKo: getStageTitle(ep, true),
      titleEn: getStageTitle(ep, false),
      victoryMentKo: stage.victoryMentKo,
      victoryMentEn: stage.victoryMentEn,
      portraitUrl: stage.victoryPortraitUrl,
      relicUnlocked: unlockedRelic,
      chronicleUnlocked,
      nextStage: isFinaleEnding ? 0 : nextStageEp,
      coopAllies: this.peers.size,
      unlockedGateNameKo: newlyOpenedGate?.nameKo || null,
      unlockedGateNameEn: newlyOpenedGate?.nameEn || null,
      isFinaleEnding,
      nextReincarnation: isFinaleEnding ? (this.save.reincarnation || 0) + 1 : undefined,
    };

    // Auto-optimize Diablo II gear on Episode Clear when Inventory checkbox is checked (default ON)
    const optRes = runEpisodeClearAutoOptimizeIfEnabled();
    if (optRes.ran && optRes.equippedCount > 0) {
      this.showToast(
        this.lang === 'ko'
          ? `에피소드 클리어 · 최적 장비 ${optRes.equippedCount}부위 자동 장착!`
          : `Episode cleared · Auto-equipped ${optRes.equippedCount} best gear piece(s)!`,
        3200,
      );
    }

    this.audio.play('achievement');
    this.persistSave(true);
    this.emitHud();
    void now;
  }

  // =========================================================================
  // Co-op Peer Handlers
  // =========================================================================

  private broadcastSelfState(force = false): void {
    this.coop.broadcastState(
      {
        name: this.player.name,
        stageId: this.currentStageDef.episode,
        worldMode: this.worldMode,
        x: Number(this.player.x.toFixed(1)),
        y: Number(this.player.y.toFixed(1)),
        orientation: this.player.orientation,
        animState: this.player.animState,
        armor: this.save.armor,
        weapon: this.save.weapon,
        vehicle: this.activeVehicle,
        hp: this.player.hp,
        maxHp: this.player.maxHp,
      },
      force,
      Boolean(this.activePkDuel),
    );
  }

  private handlePeerState(state: CoopPeerState): void {
    const now = Date.now();
    let actor = this.peers.get(state.peerId);
    const peerStageId = typeof state.stageId === 'number' ? state.stageId : this.currentStageDef.episode;
    const peerArtId = this.getPlayerArtForStage(peerStageId);
    const sanitizedPeerRawName =
      peerStageId <= 3 && /^(카단|kadan)$/i.test((state.name || '').trim())
        ? peerStageId === 1
          ? this.lang === 'ko'
            ? '알렉산다르'
            : 'Aleksandar'
          : peerStageId === 2
            ? this.lang === 'ko'
              ? '헤르쿨'
              : 'Hercul'
            : this.lang === 'ko'
              ? '가웨인'
              : 'Gawain'
        : state.name;
    if (!actor) {
      if (this.peers.size >= 12) return;
      actor = {
        id: `peer-${state.peerId}`,
        kind: 'peer',
        peerId: state.peerId,
        stageId: state.stageId,
        worldMode: state.worldMode || 'field',
        name: this.formatRealPlayerName(sanitizedPeerRawName, state.peerId),
        spriteId: state.armor || 'clotharmor',
        artId: peerArtId,
        weaponId: state.weapon || 'sword1',
        gridX: Math.round(state.x / TILE_SIZE),
        gridY: Math.round(state.y / TILE_SIZE),
        x: state.x,
        y: state.y,
        targetX: state.x,
        targetY: state.y,
        orientation: state.orientation,
        animState: state.animState,
        animFrame: 0,
        animTimer: 0,
        hp: state.hp,
        maxHp: state.maxHp,
        armorLevel: getArmorLevel(state.armor || 'clotharmor'),
        weaponLevel: getWeaponLevel(state.weapon || 'sword1'),
        vehicle: state.vehicle || 'none',
        lastAttackTime: 0,
        hitFlashUntil: 0,
        invincibleUntil: 0,
        targetId: null,
        path: [],
        isDead: false,
        deathTimer: 0,
        respawnAt: 0,
        spawnX: Math.round(state.x / TILE_SIZE),
        spawnY: Math.round(state.y / TILE_SIZE),
        lastSeenAt: now,
      };
      this.peers.set(state.peerId, actor);
      if (now - this.lastPeerHelloReplyAt >= 1500) {
        this.lastPeerHelloReplyAt = now;
        this.broadcastSelfState(true);
      }
    } else {
      actor.name = this.formatRealPlayerName(sanitizedPeerRawName, state.peerId);
      actor.stageId = state.stageId;
      actor.worldMode = state.worldMode || 'field';
      actor.spriteId = state.armor || actor.spriteId;
      actor.artId = peerArtId;
      actor.weaponId = state.weapon || actor.weaponId;
      actor.targetX = state.x;
      actor.targetY = state.y;
      actor.orientation = state.orientation;
      if (state.orientation === 'left' || state.orientation === 'right') {
        actor.facingLeft = state.orientation === 'left';
      }
      actor.animState = state.animState;
      actor.vehicle = state.vehicle || 'none';
      actor.hp = state.hp;
      actor.maxHp = state.maxHp;
      actor.lastSeenAt = now;
    }
  }

  private handlePeerAttack(
    mobSlotKey: string,
    damage: number,
    attackerId: string,
    _attackerName: string,
  ): void {
    const now = Date.now();
    const peer = this.peers.get(attackerId);
    if (peer) {
      peer.animState = 'atk';
      peer.animFrame = 0;
      peer.animTimer = 0;
      peer.lastSeenAt = now;
    }

    // Field mobs and stage bosses do not carry field HP, so peer attacks never kill them or skip the local player's episode
    void mobSlotKey;
    void damage;
  }

  private checkBossPhaseDialogue(mob: CharacterActor, now: number): void {
    if (!mob.isStageBoss || mob.isDead || mob.hp <= 0 || this.pendingStageClearAt > 0) return;
    const ratio = mob.hp / Math.max(1, mob.maxHp);
    const phase: 'hp70' | 'hp35' | null =
      ratio <= 0.7 && !this.bossTriggeredPhases.has('hp70')
        ? 'hp70'
        : ratio <= 0.35 && !this.bossTriggeredPhases.has('hp35')
          ? 'hp35'
          : null;
    if (!phase) return;
    this.bossTriggeredPhases.add(phase);

    const phaseEpoch = this.currentStageDef.episode;
    void loadStoryNarrative()
      .then((mod) => {
        if (
          !this.canvas ||
          this.currentStageDef.episode !== phaseEpoch ||
          mob.isDead ||
          mob.hp <= 0 ||
          this.pendingStageClearAt > 0
        ) {
          return;
        }
        const line = mod.getBossPhaseDialogue(this.currentStageDef.episode, phase, this.lang);
        if (!line) return;
        this.bossCutin = {
          name: line.speaker,
          title: line.title,
          quote: line.quote,
          cutoutUrl: mob.bossCutoutUrl || line.cutoutUrl,
          variant: 'phase',
          speakerSide: line.speakerSide,
        };
        this.bossCutinTimer = 3400;
        if (line.speakerSide === 'hero') {
          this.pushBubble(this.player.id, line.quote, performance.now(), 2800);
        } else {
          this.pushBubble(mob.id, line.quote, performance.now(), 2800);
        }
        this.emitHud();
      })
      .catch(() => {
        // Ignore lazy-load failures
      });
  }

  public startTestSiegeEvent(): void {
    this.audio.unlock();
    forceStartTestSiegeEvent();
    this.activeChoice = null;
    this.pendingFacilityModal = null;
    this.worldMapOverview = false;
    this.jumpToSiegeCastle();
    this.requestEnterSiegeCastle();
    const msgText =
      this.lang === 'ko'
        ? '[TEST] 공성전 이벤트가 시작되었습니다!'
        : '[TEST] World Siege Event started!';
    this.chatMessages = [
      ...this.chatMessages.slice(-99),
      {
        id: this.nextId('chat'),
        senderId: 'system',
        senderName: 'SYSTEM',
        text: msgText,
        timestamp: Date.now(),
        isSelf: false,
        kind: 'siege',
      },
    ];
    this.showToast(msgText);
    this.emitHud();
  }

  public sendLiveChat(rawText: string): boolean {
    const clean = rawText.trim().slice(0, 120);
    if (!clean) return false;
    if (clean.toLowerCase() === '/test event2') {
      this.startTestSiegeEvent();
      return true;
    }
    this.audio.unlock();
    const now = Date.now();
    const senderName = this.formatRealPlayerName(this.player.name, this.coop.peerId);
    const msg: QuestChatMessage = {
      id: this.nextId('chat'),
      senderId: this.coop.peerId,
      senderName,
      text: clean,
      timestamp: now,
      isSelf: true,
      kind: 'player',
    };
    this.chatMessages = [...this.chatMessages.slice(-99), msg];
    this.pushBubble(this.player.id, clean, now, 3200);
    this.audio.play('chat');
    this.coop.sendChatMessage(clean, this.player.name);
    this.emitHud();
    return true;
  }

  private handlePeerChat(
    senderId: string,
    senderName: string,
    text: string,
    timestamp: number,
  ): void {
    const clean = (text || '').trim().slice(0, 120);
    if (!clean) return;
    const formattedName = this.formatRealPlayerName(senderName, senderId);
    const msg: QuestChatMessage = {
      id: this.nextId('pchat'),
      senderId,
      senderName: formattedName,
      text: clean,
      timestamp: timestamp || Date.now(),
      isSelf: false,
      kind: 'player',
    };
    this.chatMessages = [...this.chatMessages.slice(-99), msg];
    const peer = this.peers.get(senderId);
    if (peer) {
      this.pushBubble(peer.id, clean, Date.now(), 3200);
    }
    this.emitHud();
  }

  private handlePeerWave(peerId: string, text: string): void {
    const peer = this.peers.get(peerId);
    if (!peer) return;
    this.pushBubble(peer.id, text, Date.now(), 3200);
  }

  private handlePeerLeave(peerId: string): void {
    this.peers.delete(peerId);
    if (this.activePkDuel?.opponentPeerId === peerId) {
      this.activePkDuel = null;
      this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
      this.player.hp = this.player.maxHp;
      this.showToast(
        this.lang === 'ko' ? '상대 모험가가 접속을 종료해 PK가 종료되었습니다.' : 'PK ended: opponent disconnected.',
      );
      this.emitHud();
    }
  }

  private handlePkChallenge(
    duelId: string,
    challengerPeerId: string,
    challengerName: string,
    challengerStageId: number,
  ): void {
    const myDisplayName = this.formatRealPlayerName(this.player.name, this.coop.peerId);
    if (this.activePkDuel || this.incomingPkChallenge) {
      this.coop.sendPkDecline(duelId, challengerPeerId, myDisplayName, 'busy');
      return;
    }
    const now = Date.now();
    this.incomingPkChallenge = {
      duelId,
      challengerPeerId,
      challengerName: this.formatRealPlayerName(challengerName, challengerPeerId),
      challengerStageId,
      receivedAt: now,
      expiresAt: now + 3000,
    };
    this.audio.play('chat');
    this.emitHud();
  }

  private handlePkAccept(
    duelId: string,
    acceptorPeerId: string,
    acceptorName: string,
    acceptorStageId: number,
    x: number,
    y: number,
  ): void {
    if (!this.pendingOutgoingPk || this.pendingOutgoingPk.duelId !== duelId) return;
    this.pendingOutgoingPk = null;

    const now = Date.now();
    this.audio.unlock();
    this.started = true;
    this.activeChoice = null;
    this.followAllyId = null;

    if (acceptorStageId !== this.currentStageDef.episode) {
      this.loadStage(acceptorStageId, true, false);
      this.save.highestUnlockedStage = Math.max(
        this.save.highestUnlockedStage,
        this.currentStageDef.episode,
      );
      this.refreshGateCollisions();
    }
    this.storyNpcTalked = true;
    for (const n of this.npcs) {
      if (n.isStoryNpc) n.storyNpcTalked = true;
    }

    const tx = Math.round(x / TILE_SIZE);
    const ty = Math.round(y / TILE_SIZE);
    const regId = this.getRegionAt(tx, ty).id;
    const spawn = this.findNearestWalkableTile(tx + 2, ty, [{ x: tx, y: ty }], regId);
    this.player.gridX = spawn.x;
    this.player.gridY = spawn.y;
    this.player.x = spawn.x * TILE_SIZE;
    this.player.y = spawn.y * TILE_SIZE;
    this.player.spawnX = spawn.x;
    this.player.spawnY = spawn.y;
    this.player.path = [];
    this.player.targetId = null;
    this.player.isDead = false;
    this.player.isDyingAnim = false;
    this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
    this.player.hp = this.player.maxHp;
    this.lastPkAttackAt = 0;
    this.resetTrailAroundPlayer();
    this.updateCurrentRegion();
    this.centerCameraImmediate();

    const formattedName = this.formatRealPlayerName(acceptorName, acceptorPeerId);
    this.activePkDuel = {
      duelId,
      opponentPeerId: acceptorPeerId,
      opponentName: formattedName,
      myScore: 0,
      opponentScore: 0,
      originX: this.player.gridX,
      originY: this.player.gridY,
      startedAt: now,
      expiresAt: now + 600_000,
    };
    // Manual combat mode on PK duel acceptance (NEVER auto-switch to AUTO!)
    this.setAutoPlay(false);
    this.broadcastSelfState(true);
    this.audio.playPlink('gate_open', 0.65);
    this.showToast(
      this.lang === 'ko'
        ? `${formattedName}님이 수락! PK 전투 시작!`
        : `${formattedName} accepted! PK Duel started!`,
    );
    this.emitHud();
  }

  private handlePkDecline(
    duelId: string,
    declinerPeerId: string,
    declinerName: string,
    reason: 'manual' | 'timeout' | 'busy',
  ): void {
    if (!this.pendingOutgoingPk || this.pendingOutgoingPk.duelId !== duelId) return;
    this.pendingOutgoingPk = null;
    const formattedName = this.formatRealPlayerName(declinerName, declinerPeerId);
    this.showToast(
      this.lang === 'ko'
        ? reason === 'timeout'
          ? `${formattedName}님이 3초 내에 응답하지 않아 자동 거절되었습니다.`
          : reason === 'busy'
            ? `${formattedName}님이 현재 다른 PK 요청을 처리 중입니다.`
            : `${formattedName}님이 PK 선전포고를 거절했습니다.`
        : reason === 'timeout'
          ? `PK challenge to ${formattedName} auto-declined (3s timeout).`
          : reason === 'busy'
            ? `${formattedName} is currently busy.`
            : `${formattedName} declined your PK challenge.`,
    );
    this.emitHud();
  }

  private handlePkHit(
    duelId: string,
    attackerPeerId: string,
    damage: number,
    attackerName: string,
  ): void {
    const duel = this.activePkDuel;
    if (!duel || duel.duelId !== duelId || duel.opponentPeerId !== attackerPeerId) return;

    const now = Date.now();
    const clamped = Math.max(1, Math.min(damage, this.player.maxHp));
    this.player.hp = Math.max(0, this.player.hp - clamped);
    this.player.hitFlashUntil = now + 200;
    this.playerInCombatUntil = now + 4000;
    this.audio.play('hurt');
    this.pushFloatingText(this.player.x + 8, this.player.y - 8, `-${clamped} PK`, '#ef4444', now);

    const peer = this.peers.get(attackerPeerId);
    if (peer) {
      peer.animState = 'atk';
      peer.animFrame = 0;
      peer.animTimer = 0;
    }

    if (this.player.hp <= 0) {
      // Increment opponent's duel score and respawn nearby to continue manual PvP!
      duel.opponentScore += 1;
      const myDisplayName = this.formatRealPlayerName(this.player.name, this.coop.peerId);
      const formattedWinner = this.formatRealPlayerName(attackerName, attackerPeerId);
      this.coop.sendPkFinish(
        duel.duelId,
        duel.opponentPeerId,
        duel.opponentPeerId,
        formattedWinner,
        this.coop.peerId,
        myDisplayName,
      );
      const offsetX = Math.random() < 0.5 ? -4 : 4;
      const offsetY = Math.random() < 0.5 ? -3 : 3;
      const respawnPt = this.findNearestWalkableTile(
        Math.max(4, Math.min(this.width - 5, this.player.gridX + offsetX)),
        Math.max(4, Math.min(this.height - 5, this.player.gridY + offsetY)),
      );
      this.player.gridX = respawnPt.x;
      this.player.gridY = respawnPt.y;
      this.player.x = respawnPt.x * TILE_SIZE;
      this.player.y = respawnPt.y * TILE_SIZE;
      this.player.path = [];
      this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
      this.player.hp = this.player.maxHp;
      this.player.invincibleUntil = now + 2000;
      this.centerCameraImmediate();
      this.showToast(
        this.lang === 'ko'
          ? `쓰러졌습니다! 근처에서 부활해 결투를 이어갑니다. (스코어 ${duel.myScore} : ${duel.opponentScore})`
          : `Knocked out! Respawned nearby to continue the duel. (Score ${duel.myScore} : ${duel.opponentScore})`,
      );
    }

    this.broadcastSelfState(true);
    this.emitHud();
  }

  private handlePkFinish(
    duelId: string,
    winnerPeerId: string,
    winnerName: string,
    _loserPeerId: string,
    _loserName: string,
  ): void {
    const duel = this.activePkDuel;
    if (!duel || duel.duelId !== duelId) return;
    const won = winnerPeerId === this.coop.peerId;
    if (won) {
      duel.myScore += 1;
      this.audio.play('achievement');
      this.grantXp(30, Date.now());
      this.showToast(
        this.lang === 'ko'
          ? `1승 획득! 현재 스코어 ${duel.myScore} : ${duel.opponentScore} (+30 XP)`
          : `Point Scored! Duel Score ${duel.myScore} : ${duel.opponentScore} (+30 XP)`,
      );
    } else {
      // Opponent forfeited or left
      this.activePkDuel = null;
      this.player.targetId = null;
      this.showToast(
        this.lang === 'ko'
          ? `PK 결투 종료 (${winnerName})`
          : `PK Duel Ended (${winnerName})`,
      );
    }
    this.broadcastSelfState(true);
    this.emitHud();
  }

  private performPkAttack(opponent: CharacterActor, now: number): void {
    const duel = this.activePkDuel;
    if (!duel || duel.opponentPeerId !== opponent.peerId) return;
    if (now - this.lastPkAttackAt < 850) return;
    this.lastPkAttackAt = now;

    this.player.animState = 'atk';
    this.player.animFrame = 0;
    this.player.animTimer = 0;
    updateActorFacingFromDelta(this.player, opponent.x - this.player.x, opponent.y - this.player.y);
    this.playerInCombatUntil = now + 4000;

    const base = calcDamage(
      this.player.weaponLevel,
      opponent.armorLevel,
      Math.round(this.computePlayerAttackBonus() * 0.45),
    );
    const maxHitCap = Math.max(8, Math.round(Math.max(40, opponent.maxHp) * 0.2));
    const dmg = Math.max(4, Math.min(maxHitCap, Math.round(base * (0.9 + Math.random() * 0.2))));
    opponent.hp = Math.max(0, opponent.hp - dmg);
    opponent.hitFlashUntil = now + 180;
    this.audio.playCombatFoley('hit');
    this.pushPixelFx('kadan_slash', opponent.x + 8, opponent.y + 8, 320, 'pk-vfx', now);
    this.spawnFieldSparks(opponent.x + 8, opponent.y + 8, '#fda4af', 6, 44);
    this.triggerFieldCamKick(opponent.x - this.player.x, opponent.y - this.player.y, 3.2);
    this.triggerFieldShake(1.8, 0.09);
    this.pushFloatingText(opponent.x + 8, opponent.y - 8, `-${dmg}`, '#f87171', now);
    const myDisplayName = this.formatRealPlayerName(this.player.name, this.coop.peerId);
    this.coop.sendPkHit(duel.duelId, duel.opponentPeerId, dmg, myDisplayName);
  }

  // =========================================================================
  // Main Loop & Update
  // =========================================================================

  private loop = (nowMs: number): void => {
    if (this.arenaSuspended) {
      this.rafId = null;
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    const speedMult = getDiaTestSpeedMult();
    if (speedMult > 1) {
      this.simClockOffsetMs += dt * 1000 * (speedMult - 1);
    }
    const now = Date.now() + Math.round(this.simClockOffsetMs);
    if (this.incomingPkChallenge && now >= this.incomingPkChallenge.expiresAt) {
      this.declinePkChallenge('timeout');
    }
    if (this.pendingOutgoingPk && now >= this.pendingOutgoingPk.expiresAt) {
      const targetName = this.pendingOutgoingPk.targetName;
      this.pendingOutgoingPk = null;
      this.showToast(
        this.lang === 'ko'
          ? `${targetName}님이 응답하지 않아 PK 선전포고가 자동 취소되었습니다.`
          : `No response from ${targetName}; PK challenge expired.`,
      );
      this.emitHud();
    }
    if (this.activePkDuel) {
      const opp = this.peers.get(this.activePkDuel.opponentPeerId);
      const inBaseVillageSafe = this.isPlayerInBaseVillage();
      const distFromOpp = opp
        ? Math.hypot(this.player.gridX - opp.gridX, this.player.gridY - opp.gridY)
        : Math.hypot(this.player.gridX - this.activePkDuel.originX, this.player.gridY - this.activePkDuel.originY);
      if (inBaseVillageSafe || distFromOpp > 22 || now >= this.activePkDuel.expiresAt) {
        this.activePkDuel = null;
        this.player.targetId = null;
        this.player.maxHp = this.computePlayerMaxHp(this.player.armorLevel);
        this.player.hp = this.player.maxHp;
        this.showToast(
          this.lang === 'ko'
            ? inBaseVillageSafe
              ? '기지마을에 귀환하여 전투 스코어가 초기화되었습니다.'
              : '결투 구역에서 멀리 이탈하여 전투 스코어가 초기화되었습니다.'
            : inBaseVillageSafe
              ? 'Entered Base Village — PvP score reset.'
              : 'Fled beyond duel range — PvP score reset.',
        );
        this.emitHud();
      }
    }
    if (this.uiOverlayPaused && this.started && !this.arenaSuspended) {
      if (this.toastTimer > 0) {
        this.toastTimer -= dt * 1000;
        if (this.toastTimer <= 0) this.toastMessage = null;
      }
      this.updatePeers(dt * speedMult, now);
      this.updateAnimations(dt * speedMult);
      if (now - this.lastCoopHeartbeatAt >= 6000) {
        this.lastCoopHeartbeatAt = now;
        this.broadcastSelfState(true);
      }
      this.render(now);
      this.rafId = requestAnimationFrame(this.loop);
      return;
    }
    if (this.started && this.pendingStageClearAt > 0 && now >= this.pendingStageClearAt && !this.stageCleared) {
      this.pendingStageClearAt = 0;
      this.completeStage(now);
    }
    if (this.started && !this.activeChoice && !this.stageClearBanner) {
      if (this.fieldHitstopTimer > 0 && speedMult <= 1.05 && !this.reducedMotion.matches) {
        this.fieldHitstopTimer = Math.max(0, this.fieldHitstopTimer - dt);
        this.updateFieldCombatJuice(dt * 0.35);
      } else if (speedMult <= 1) {
        this.update(dt, now);
      } else {
        const totalDt = dt * speedMult;
        const subSteps = Math.max(1, Math.min(20, Math.ceil(totalDt / 0.033)));
        const stepDt = totalDt / subSteps;
        for (let s = 0; s < subSteps; s++) {
          const stepNow = Math.round(now - (subSteps - 1 - s) * stepDt * 1000);
          this.update(stepDt, stepNow);
          if (this.activeChoice || this.stageClearBanner || this.arenaSuspended || this.uiOverlayPaused) break;
        }
      }
    } else {
      if (this.started) {
        this.updatePeers(dt * speedMult, now);
      }
      this.updateAnimations(dt * speedMult);
    }
    if (this.started && now - this.lastCoopHeartbeatAt >= 6000) {
      this.lastCoopHeartbeatAt = now;
      this.broadcastSelfState(true);
    }
    this.render(now);

    if (!this.uiOverlayPaused) {
      this.hudSyncAccumulator += dt;
      if (this.hudSyncAccumulator >= 0.25) {
        this.hudSyncAccumulator = 0;
        this.emitHud();
      }
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number, now: number): void {
    this.updateFieldCombatJuice(dt);
    if (this.toastTimer > 0) {
      this.toastTimer -= dt * 1000;
      if (this.toastTimer <= 0) this.toastMessage = null;
    }
    if (this.bossCutinTimer > 0) {
      this.bossCutinTimer -= dt * 1000;
      if (this.bossCutinTimer <= 0) {
        this.bossCutin = null;
        this.bossCutinTimer = 0;
        this.emitHud();
      }
    }
    if (this.pendingStageClearAt > 0 && now >= this.pendingStageClearAt && !this.stageCleared) {
      this.pendingStageClearAt = 0;
      this.completeStage(now);
      return;
    }

    // Real-time Day/Night Cycle (~360s per 24h day — calm celestial progression) & Dynamic Weather
    this.worldClockHour = (this.worldClockHour + dt * (24 / 360)) % 24;
    if (now - this.lastWeatherShiftAt >= 32000) {
      this.lastWeatherShiftAt = now;
      this.weather = pickNextWeather(this.lastZone, this.weather);
    }
    const targetAlt = this.activeVehicle === 'paraglider' ? 14 : 0;
    this.gliderAltitude += (targetAlt - this.gliderAltitude) * Math.min(1, dt * 8);
    if (this.activeVehicle === 'paraglider' && this.gliderExpiresAt > 0) {
      if (Date.now() >= this.gliderExpiresAt) {
        this.handleParagliderLand(now, true);
      } else if (now - this.lastHudEmitAt >= 100) {
        this.lastHudEmitAt = now;
        this.emitHud();
      }
    }

    compactInPlace(this.items, (it) => it.expiresAt === null || it.expiresAt > now);
    compactInPlace(this.activeVfxs, (v) => now - v.createdAt < v.durationMs);
    compactInPlace(this.floatingTexts, (ft) => now - ft.createdAt < ft.duration);
    compactInPlace(this.bubbles, (b) => now - b.createdAt < b.duration);

    if (!this.player.isDead) {
      this.updatePlayerMovement(dt, now);
      this.recordPlayerTrail();
      if (this.worldMode === 'field') {
        this.updateCurrentRegion();
        this.runAutoCombatProximity(now);
        this.updateRainbowGoblinAndPortal(dt, now);
        this.updateFieldBaseVillageRoamers(dt, now);
      } else if (this.worldMode === 'elwin_hub') {
        this.updateElwinRoamingNpcs(dt, now);
      }

      const stats = this.getHeroTotalStats(now);
      if (this.mp < this.maxMp) {
        this.mp = Math.min(this.maxMp, this.mp + stats.mpRegen * dt);
      }

      if (now > this.playerInCombatUntil && this.player.hp < this.player.maxHp && now - this.lastRegenAt >= 2600) {
        this.lastRegenAt = now;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.max(4, Math.round(stats.hpRegen * 2)));
        this.save.hp = this.player.hp;
      }
    }

    if (this.worldMode === 'field') {
      this.updateCompanions(dt, now);
      this.updateMobs(dt, now);
      this.updatePeers(dt, now);
      this.updateAiPlayers(dt, now);
    } else {
      this.updatePeers(dt, now);
    }
    this.updateWorldRaid(dt, now);
    this.updateAmbientChatAndEvents(now);
    this.updateAnimations(dt);

    if (this.peers.size > 0 && (this.player.animState === 'walk' || this.player.animState === 'atk')) {
      this.broadcastSelfState(false);
    }

    if (this.worldMapOverview) {
      // Keep user-panned World Map camera clamped to bounds without snapping back to player
      const visibleTilesW = this.viewportW / (TILE_SIZE * this.zoom);
      const visibleTilesH = this.viewportH / (TILE_SIZE * this.zoom);
      this.cameraX =
        visibleTilesW >= this.width
          ? -(visibleTilesW - this.width) / 2
          : Math.max(0, Math.min(this.width - visibleTilesW, this.cameraX));
      this.cameraY =
        visibleTilesH >= this.height
          ? -(visibleTilesH - this.height) / 2
          : Math.max(0, Math.min(this.height - visibleTilesH, this.cameraY));
    } else {
      const focusX =
        this.worldMode === 'elwin_hub' && this.tutorialFocusTile
          ? this.tutorialFocusTile.x
          : this.player.x / TILE_SIZE + 0.5;
      const focusY =
        this.worldMode === 'elwin_hub' && this.tutorialFocusTile
          ? this.tutorialFocusTile.y
          : this.player.y / TILE_SIZE + 0.5;
      const visibleTilesW = this.viewportW / (TILE_SIZE * this.zoom);
      const visibleTilesH = this.viewportH / (TILE_SIZE * this.zoom);
      const targetCamX = focusX - visibleTilesW / 2;
      const targetCamY = focusY - visibleTilesH / 2;
      const clampedX =
        visibleTilesW >= this.width
          ? -(visibleTilesW - this.width) / 2
          : Math.max(0, Math.min(this.width - visibleTilesW, targetCamX));
      const clampedY =
        visibleTilesH >= this.height
          ? -(visibleTilesH - this.height) / 2
          : Math.max(0, Math.min(this.height - visibleTilesH, targetCamY));
      const lerp = 1 - Math.exp(-10 * dt);
      this.cameraX += (clampedX - this.cameraX) * lerp;
      this.cameraY += (clampedY - this.cameraY) * lerp;
    }

    if (now - this.lastSaveAt > 5000) {
      this.persistSave(false);
    }
  }

  private hasPendingRaidGroundDrops(): boolean {
    return this.raidGroundDrops.some((d) => !d.collected);
  }

  private isInWorldRaidCombat(): boolean {
    if (this.worldMode !== 'field') return false;
    const raid = this.worldRaid;
    if (!raid || raid.status !== 'active') return false;
    if (this.raidAutoHuntLocked) return true;
    if (this.player.targetId === raid.raidId) return true;
    return Math.hypot(this.player.gridX - raid.gridX, this.player.gridY - raid.gridY) <= 18;
  }

  private runAutoCombatProximity(now: number): void {
    // While reading a tutorial, modal, dialogue, or world map, or fighting a World Raid Boss, never interrupt with encounters
    if (
      this.uiOverlayPaused ||
      this.worldMapOverview ||
      this.isInWorldRaidCombat() ||
      this.player.invincibleUntil > now ||
      this.hasPendingRaidGroundDrops()
    ) {
      return;
    }

    const stageBoss = this.questMobs.find((m) => !m.isDead && m.isStageBoss);
    if (
      stageBoss &&
      !this.storyNpcTalked &&
      !this.stageCleared &&
      !this.activeChoice &&
      !this.pendingArenaRequest &&
      !this.player.isDead &&
      now >= this.fieldEncounterCooldownUntil &&
      manhattan(stageBoss.gridX, stageBoss.gridY, this.player.gridX, this.player.gridY) <= 3
    ) {
      this.player.path = [];
      this.player.targetId = null;
      updateActorFacingFromDelta(
        this.player,
        stageBoss.x - this.player.x,
        stageBoss.y - this.player.y,
      );
      this.openNpcChoicePopup(stageBoss, now);
      return;
    }

    if (this.activePkDuel) {
      const opp = this.peers.get(this.activePkDuel.opponentPeerId);
      if (opp && manhattan(opp.gridX, opp.gridY, this.player.gridX, this.player.gridY) <= 2) {
        this.player.targetId = opp.id;
        this.performPkAttack(opp, now);
        return;
      }
    }

    const adjChest = this.chests.find(
      (c) => !c.opened && manhattan(c.gridX, c.gridY, this.player.gridX, this.player.gridY) <= 1,
    );
    if (adjChest) {
      this.openChest(adjChest, now);
      return;
    }

    let targetMob: CharacterActor | null = null;
    if (this.player.targetId) {
      const existing = this.allMobs.find((m) => m.id === this.player.targetId && !m.isDead);
      if (existing && manhattan(existing.gridX, existing.gridY, this.player.gridX, this.player.gridY) <= 1) {
        targetMob = existing;
      }
    }
    if (!targetMob) {
      targetMob =
        this.allMobs.find(
          (m) => !m.isDead && manhattan(m.gridX, m.gridY, this.player.gridX, this.player.gridY) <= 1,
        ) || null;
    }
    if (targetMob) {
      this.player.targetId = targetMob.id;
      this.performAttack(this.player, targetMob, now);
    }
  }

  private getStageObjective(): {
    en: string;
    ko: string;
    goalX: number;
    goalY: number;
  } {
    const stageBoss = this.questMobs.find((m) => !m.isDead && m.isStageBoss);
    if (stageBoss && !this.storyNpcTalked) {
      return {
        en: `Approach ${stageBoss.name} (!) to challenge`,
        ko: `${stageBoss.name}(!)에게 다가가 결전`,
        goalX: stageBoss.gridX,
        goalY: stageBoss.gridY,
      };
    }

    const aliveMobs = this.questMobs.filter((m) => !m.isDead);
    if (aliveMobs.length > 0) {
      const nearest = [...aliveMobs].sort(
        (a, b) =>
          manhattan(a.gridX, a.gridY, this.player.gridX, this.player.gridY) -
          manhattan(b.gridX, b.gridY, this.player.gridX, this.player.gridY),
      )[0];
      return {
        en: `Defeat ${nearest.name}`,
        ko: `${nearest.name} 처치`,
        goalX: nearest.gridX,
        goalY: nearest.gridY,
      };
    }

    const fallbackGoal = this.findNearestWalkableTile(
      this.currentStageDef.worldPos.x,
      this.currentStageDef.worldPos.y,
      [],
      this.currentStageDef.regionId,
    );
    return {
      en: getStageTitle(this.currentStageDef.episode, false),
      ko: getStageTitle(this.currentStageDef.episode, true),
      goalX: fallbackGoal.x,
      goalY: fallbackGoal.y,
    };
  }

  private runAutoPlayAI(now: number): void {
    if (!this.autoPlay || this.uiOverlayPaused || this.pendingStageClearAt > 0) return;

    if (this.player.gridX !== this.lastAutoPos.x || this.player.gridY !== this.lastAutoPos.y) {
      this.lastAutoPos = { x: this.player.gridX, y: this.player.gridY, since: now };
    } else if (now - this.lastAutoPos.since > 2000 && now - this.lastAttackAt > 1400) {
      this.player.path = [];
      this.player.targetId = null;
      this.lastAutoPos.since = now;
    }

    if (this.player.path.length > 0 || now - this.lastAutoThinkAt < 280) return;
    this.lastAutoThinkAt = now;

    // -1. Active PK Duel takes priority: chase and battle opponent player!
    if (this.activePkDuel) {
      const opp = this.peers.get(this.activePkDuel.opponentPeerId);
      if (opp) {
        const dOpp = manhattan(opp.gridX, opp.gridY, this.player.gridX, this.player.gridY);
        if (dOpp <= 2) {
          this.player.targetId = opp.id;
          this.performPkAttack(opp, now);
          return;
        }
        const path = this.findLongPath(opp.gridX, opp.gridY);
        if (path.length > 0) {
          this.player.targetId = opp.id;
          this.player.path = path;
          return;
        }
      }
    }

    // -0.5. Field World Raid Boss AUTO Hunt Lock-On (Lv.10+ only):
    // Once player moves to or approaches an active World Raid Boss in AUTO mode, keep hunting it until defeated!
    if (
      this.worldMode === 'field' &&
      this.worldRaid &&
      this.worldRaid.status === 'active' &&
      (this.save.level || 1) >= 10
    ) {
      const raid = this.worldRaid;
      const pDist = Math.hypot(this.player.gridX - raid.gridX, this.player.gridY - raid.gridY);
      if (this.raidAutoHuntLocked || pDist <= 18 || this.player.targetId === raid.raidId) {
        this.raidAutoHuntLocked = true;
        this.player.targetId = raid.raidId;
        if (this.activeVehicle !== 'none' && pDist <= 6) {
          this.activeVehicle = 'none';
        }
        if (this.player.hp < this.player.maxHp * 0.45 && (this.save.hpPotions ?? 0) > 0) {
          this.useHpPotion();
        }
        if (pDist <= 4.0) {
          this.performPlayerAttackOnWorldRaid(now);
          const activeKeys = Object.keys(this.save.activeSkills || {}).filter(
            (k) => (this.save.activeSkills?.[k] || 0) > 0,
          );
          for (const skId of activeKeys) {
            if (this.castFieldSkill(skId)) break;
          }
          return;
        }
        const standPt = this.findNearestWalkableTile(raid.gridX, raid.gridY + 2, [], raid.def.regionId);
        const raidPath = this.findLongPath(standPt.x, standPt.y);
        if (raidPath.length > 0) {
          this.player.path = raidPath;
        } else {
          this.stepActorToward(this.player, standPt.x, standPt.y, 4.8, 0.08);
        }
        return;
      }
    } else if (this.raidAutoHuntLocked) {
      this.raidAutoHuntLocked = false;
    }

    // -0.3. Collect World Raid Diablo ground loot before engaging normal mobs or entering Tower Mode
    const pendingRaidDrops = this.raidGroundDrops
      .filter((d) => !d.collected)
      .sort(
        (a, b) =>
          Math.hypot(a.gridX - this.player.gridX, a.gridY - this.player.gridY) -
          Math.hypot(b.gridX - this.player.gridX, b.gridY - this.player.gridY),
      );
    if (pendingRaidDrops.length > 0 && this.worldMode === 'field') {
      const drop = pendingRaidDrops[0];
      const dropPath = this.findLongPath(drop.gridX, drop.gridY);
      if (dropPath.length > 0) {
        this.player.targetId = null;
        this.player.path = dropPath;
      } else {
        this.stepActorToward(this.player, drop.gridX, drop.gridY, 4.8, 0.08);
      }
      return;
    }

    // Return to current episode map once AUTO finishes a World Event (raid defeated/escaped & loot collected)
    if (
      this.pendingAutoReturnToEpisodeAfterWorldEvent &&
      this.worldMode === 'field' &&
      (!this.worldRaid || this.worldRaid.status !== 'active')
    ) {
      if (this.returnToCurrentEpisodeAfterWorldEvent()) return;
    }

    // During post-raid invincibility window, stay on field instead of rushing into Tower Mode
    if (this.player.invincibleUntil > now) {
      return;
    }

    // 0. Follow clicked co-op ally / AI player and prioritize nearby combat together
    const followAlly = this.followAllyId
      ? Array.from(this.peers.values()).find((p) => p.id === this.followAllyId) ||
        this.aiPlayers.find((a) => a.id === this.followAllyId) ||
        null
      : null;
    if (followAlly) {
      const distToAlly = manhattan(followAlly.gridX, followAlly.gridY, this.player.gridX, this.player.gridY);
      const allyTargetMob = this.questMobs
        .filter((m) => !m.isDead && manhattan(m.gridX, m.gridY, followAlly.gridX, followAlly.gridY) <= 8)
        .sort(
          (a, b) =>
            manhattan(a.gridX, a.gridY, this.player.gridX, this.player.gridY) -
            manhattan(b.gridX, b.gridY, this.player.gridX, this.player.gridY),
        )[0];
      if (allyTargetMob && distToAlly <= 8) {
        const dMob = manhattan(allyTargetMob.gridX, allyTargetMob.gridY, this.player.gridX, this.player.gridY);
        if (dMob <= 1) {
          this.player.targetId = allyTargetMob.id;
          this.performAttack(this.player, allyTargetMob, now);
          return;
        }
        const path = this.findLongPath(allyTargetMob.gridX, allyTargetMob.gridY);
        if (path.length > 0) {
          this.player.targetId = allyTargetMob.id;
          this.player.path = path;
          return;
        }
      }
      if (distToAlly > 3) {
        const path = this.findLongPath(followAlly.gridX, followAlly.gridY);
        if (path.length > 0) {
          this.player.path = path;
          return;
        }
      }
      // Stay with followed ally — NEVER fall through to episode boss or story trigger!
      return;
    }

    // 1. Approach Episode Boss `!` first to start dialogue -> Tower Mode
    const stageBoss = this.questMobs.find((m) => !m.isDead && m.isStageBoss);
    if (stageBoss && !this.storyNpcTalked && now >= this.fieldEncounterCooldownUntil) {
      const d = manhattan(stageBoss.gridX, stageBoss.gridY, this.player.gridX, this.player.gridY);
      if (d <= 3) {
        this.openNpcChoicePopup(stageBoss, now);
        return;
      }
      const path = this.findLongPath(stageBoss.gridX, stageBoss.gridY);
      if (path.length > 0) {
        this.player.targetId = stageBoss.id;
        this.player.path = path;
        return;
      }
    }

    // 2. Pick up nearby ground items (within 8 tiles)
    const nearbyItems = this.items
      .filter((it) => manhattan(it.gridX, it.gridY, this.player.gridX, this.player.gridY) <= 8)
      .sort(
        (a, b) =>
          manhattan(a.gridX, a.gridY, this.player.gridX, this.player.gridY) -
          manhattan(b.gridX, b.gridY, this.player.gridX, this.player.gridY),
      );
    if (nearbyItems.length > 0) {
      const it = nearbyItems[0];
      if (manhattan(it.gridX, it.gridY, this.player.gridX, this.player.gridY) <= 1) {
        this.pickupItem(it, now);
        return;
      }
      const path = this.findLongPath(it.gridX, it.gridY);
      if (path.length > 0) {
        this.pendingLootTargetId = it.id;
        this.player.path = path;
        return;
      }
    }

    // 3. Open nearby unopened chest (within 10 tiles)
    const nearChest = this.chests
      .filter((c) => !c.opened && manhattan(c.gridX, c.gridY, this.player.gridX, this.player.gridY) <= 10)
      .sort(
        (a, b) =>
          manhattan(a.gridX, a.gridY, this.player.gridX, this.player.gridY) -
          manhattan(b.gridX, b.gridY, this.player.gridX, this.player.gridY),
      )[0];
    if (nearChest) {
      if (manhattan(nearChest.gridX, nearChest.gridY, this.player.gridX, this.player.gridY) <= 1) {
        this.openChest(nearChest, now);
        return;
      }
      const path = this.findLongPath(nearChest.gridX, nearChest.gridY);
      if (path.length > 0) {
        this.pendingChestTargetId = nearChest.id;
        this.player.path = path;
        return;
      }
    }

    // 4. Attack nearest alive quest mob
    const aliveQuestMobs = this.questMobs
      .filter((m) => !m.isDead)
      .sort(
        (a, b) =>
          manhattan(a.gridX, a.gridY, this.player.gridX, this.player.gridY) -
          manhattan(b.gridX, b.gridY, this.player.gridX, this.player.gridY),
      );
    for (const mob of aliveQuestMobs) {
      const d = manhattan(mob.gridX, mob.gridY, this.player.gridX, this.player.gridY);
      if (d <= 1) {
        this.player.targetId = mob.id;
        this.performAttack(this.player, mob, now);
        return;
      }
      const path = this.findLongPath(mob.gridX, mob.gridY);
      if (path.length > 0) {
        this.player.targetId = mob.id;
        this.player.path = path;
        return;
      }
    }

    // 5. Fallback: walk toward current stage objective or nearest walkable neighbor so AUTO never stalls
    const obj = this.getStageObjective();
    const objDist = manhattan(this.player.gridX, this.player.gridY, obj.goalX, obj.goalY);
    if (objDist > 1) {
      const objPath = this.findLongPath(obj.goalX, obj.goalY);
      if (objPath.length > 0) {
        this.player.path = objPath;
        return;
      }
      const dirs = [
        { dx: 1, dy: 0 },
        { dx: -1, dy: 0 },
        { dx: 0, dy: 1 },
        { dx: 0, dy: -1 },
      ];
      let bestStep: { x: number; y: number } | null = null;
      let bestDist = Infinity;
      for (const d of dirs) {
        const nx = this.player.gridX + d.dx;
        const ny = this.player.gridY + d.dy;
        if (!this.isWalkable(nx, ny)) continue;
        const nd = manhattan(nx, ny, obj.goalX, obj.goalY);
        if (nd < bestDist) {
          bestDist = nd;
          bestStep = { x: nx, y: ny };
        }
      }
      if (bestStep) {
        this.player.path = [bestStep];
      }
    }
  }

  private centerCameraImmediate(): void {
    const visibleTilesW = this.viewportW / (TILE_SIZE * this.zoom);
    const visibleTilesH = this.viewportH / (TILE_SIZE * this.zoom);
    this.cameraX =
      visibleTilesW >= this.width
        ? -(visibleTilesW - this.width) / 2
        : Math.max(0, Math.min(this.width - visibleTilesW, this.player.x / TILE_SIZE + 0.5 - visibleTilesW / 2));
    this.cameraY =
      visibleTilesH >= this.height
        ? -(visibleTilesH - this.height) / 2
        : Math.max(0, Math.min(this.height - visibleTilesH, this.player.y / TILE_SIZE + 0.5 - visibleTilesH / 2));
  }

  private updatePlayerMovement(dt: number, now: number): void {
    let kx = 0;
    let ky = 0;
    if (this.keysDown.has('ArrowLeft') || this.keysDown.has('KeyA')) kx -= 1;
    if (this.keysDown.has('ArrowRight') || this.keysDown.has('KeyD')) kx += 1;
    if (this.keysDown.has('ArrowUp') || this.keysDown.has('KeyW')) ky -= 1;
    if (this.keysDown.has('ArrowDown') || this.keysDown.has('KeyS')) ky += 1;

    const ix = kx !== 0 ? kx : this.joystickVec.x;
    const iy = ky !== 0 ? ky : this.joystickVec.y;
    const mag = Math.hypot(ix, iy);

    const speedBonus = 1 + this.getBlessings().moveSpeedBonus + this.relicBonuses.speedBonus;
    let vehicleMult = 1;
    if (this.worldMode === 'field') {
      if (this.activeVehicle === 'horse') vehicleMult = 1.55;
      else if (this.activeVehicle === 'carriage') vehicleMult = 1.7;
      else if (this.activeVehicle === 'ship') vehicleMult = 1.65;
      else if (this.activeVehicle === 'paraglider') {
        vehicleMult = this.weather === 'wind' ? 1.95 : 1.6;
      }
    }
    const speedPx = 6.2 * speedBonus * vehicleMult * TILE_SIZE;

    if (mag > 0.15) {
      const nx = ix / Math.max(1, mag);
      const ny = iy / Math.max(1, mag);
      this.moveActorContinuous(this.player, nx * speedPx * dt, ny * speedPx * dt);
      updateActorFacingFromDelta(this.player, nx, ny);
      if (this.player.animState !== 'atk') {
        this.player.animState = 'walk';
      }
      this.autoPickupAtPlayer(now);
      return;
    }

    if (this.autoPlay && this.worldMode === 'field') {
      this.runAutoPlayAI(now);
    }

    if (this.player.path.length > 0) {
      const next = this.player.path[0];
      const tx = next.x * TILE_SIZE;
      const ty = next.y * TILE_SIZE;
      const dx = tx - this.player.x;
      const dy = ty - this.player.y;
      const dist = Math.hypot(dx, dy);
      const step = speedPx * dt;

      if (dist <= step) {
        this.player.x = tx;
        this.player.y = ty;
        this.player.gridX = next.x;
        this.player.gridY = next.y;
        this.player.path.shift();
        this.autoPickupAtPlayer(now);
      } else {
        this.player.x += (dx / dist) * step;
        this.player.y += (dy / dist) * step;
        this.player.gridX = Math.round(this.player.x / TILE_SIZE);
        this.player.gridY = Math.round(this.player.y / TILE_SIZE);
        updateActorFacingFromDelta(this.player, dx, dy);
      }
      if (this.player.animState !== 'atk') {
        this.player.animState = 'walk';
      }
    } else {
      if (this.player.animState === 'walk') {
        this.player.animState = 'idle';
      }
      if (this.pendingFacilityTargetId && this.worldMode === 'elwin_hub') {
        const facId = this.pendingFacilityTargetId;
        this.pendingFacilityTargetId = null;
        const fac = ELWIN_HUB_FACILITIES.find((f) => f.id === facId);
        if (
          fac &&
          (manhattan(fac.doorX, fac.doorY, this.player.gridX, this.player.gridY) <= 2 ||
            manhattan(fac.npcX, fac.npcY, this.player.gridX, this.player.gridY) <= 2)
        ) {
          this.activateElwinFacility(fac.id);
        }
      } else if (this.pendingNpcTargetId) {
        const npc = this.npcs.find((n) => n.id === this.pendingNpcTargetId);
        this.pendingNpcTargetId = null;
        if (npc && manhattan(npc.gridX, npc.gridY, this.player.gridX, this.player.gridY) <= 2) {
          this.openNpcChoicePopup(npc, now);
        }
      } else if (this.pendingChestTargetId) {
        const chest = this.chests.find((c) => c.id === this.pendingChestTargetId && !c.opened);
        this.pendingChestTargetId = null;
        if (chest && manhattan(chest.gridX, chest.gridY, this.player.gridX, this.player.gridY) <= 1) {
          this.openChest(chest, now);
        }
      } else if (this.pendingLootTargetId) {
        const item = this.items.find((it) => it.id === this.pendingLootTargetId);
        this.pendingLootTargetId = null;
        if (item && manhattan(item.gridX, item.gridY, this.player.gridX, this.player.gridY) <= 1) {
          this.pickupItem(item, now);
        }
      } else if (this.player.targetId) {
        const targetMob = this.allMobs.find((m) => m.id === this.player.targetId && !m.isDead);
        if (targetMob) {
          const dist = manhattan(targetMob.gridX, targetMob.gridY, this.player.gridX, this.player.gridY);
          if (dist <= 1) {
            this.performAttack(this.player, targetMob, now);
          } else {
            this.player.path = this.findLongPath(targetMob.gridX, targetMob.gridY);
          }
        } else {
          this.player.targetId = null;
        }
      }
    }
  }

  private moveActorContinuous(actor: CharacterActor, dx: number, dy: number): void {
    const tryMove = (nx: number, ny: number): boolean => {
      const gx = Math.floor((nx + TILE_SIZE * 0.5) / TILE_SIZE);
      const gy = Math.floor((ny + TILE_SIZE * 0.5) / TILE_SIZE);
      return this.isWalkable(gx, gy);
    };

    const nextX = actor.x + dx;
    if (tryMove(nextX, actor.y)) actor.x = nextX;
    const nextY = actor.y + dy;
    if (tryMove(actor.x, nextY)) actor.y = nextY;

    actor.gridX = Math.floor((actor.x + TILE_SIZE * 0.5) / TILE_SIZE);
    actor.gridY = Math.floor((actor.y + TILE_SIZE * 0.5) / TILE_SIZE);
  }

  private updateElwinRoamingNpcs(dt: number, now: number): void {
    for (let i = 0; i < this.elwinRoamingNpcs.length; i++) {
      const r = this.elwinRoamingNpcs[i];
      if (r.chatText && now > r.chatUntil) {
        r.chatText = null;
      }
      if (now >= r.nextChatAt && !r.chatText) {
        const lines = this.lang === 'ko' ? r.def.linesKo : r.def.linesEn;
        r.chatText = lines[r.lineIdx % lines.length];
        r.lineIdx += 1;
        r.chatUntil = now + 4200;
        r.nextChatAt = now + 9500 + ((i * 1730) % 4500);
      }
      if (now < r.waitUntil) {
        r.animState = 'idle';
        continue;
      }
      const target = r.def.waypoints[r.wpIdx];
      const tx = target.x * TILE_SIZE;
      const ty = target.y * TILE_SIZE;
      const dx = tx - r.x;
      const dy = ty - r.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 2.0) {
        r.x = tx;
        r.y = ty;
        r.wpIdx = (r.wpIdx + 1) % r.def.waypoints.length;
        r.waitUntil = now + 2200 + ((i * 890) % 2400);
        r.animState = 'idle';
        continue;
      }
      const step = Math.min(dist, r.def.speed * TILE_SIZE * dt);
      r.x += (dx / dist) * step;
      r.y += (dy / dist) * step;
      if (Math.abs(dx) > 0.25) {
        r.orientation = dx < 0 ? 'left' : 'right';
      }
      r.animState = 'move';
    }
  }

  private isInBattlefieldRegion(gx: number, gy: number): boolean {
    if (this.worldMode !== 'field') return false;
    // Never allow inside Elwin Base Village / southern coastal safe zone (y >= 158)
    if (gy >= 158) return false;
    const regions = this.assets.world.regions || [];
    for (let i = 0; i < regions.length; i++) {
      const r = regions[i];
      if (gx >= r.x && gx < r.x + r.w && gy >= r.y && gy < r.y + r.h) {
        return true;
      }
    }
    return false;
  }

  private spawnRainbowGoblinInBattlefield(): boolean {
    const now = Date.now();
    const px = this.player.gridX;
    const py = this.player.gridY;
    if (!this.isInBattlefieldRegion(px, py)) return false;

    void ensureQuestSpriteSheets(this.assets, [
      'rainbow_goblin',
      'whimsy_unicorn',
      'whimsy_teddy',
      'whimsy_boss_king',
    ]);

    // Pick a walkable tile nearby in the battlefield (7..13 tiles) so Santa Goblin frequently runs into view during the event
    let spawnPt: { x: number; y: number } | null = null;
    for (let attempt = 0; attempt < 36; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 7 + Math.random() * 6;
      const cx = Math.round(px + Math.cos(ang) * dist);
      const cy = Math.round(py + Math.sin(ang) * dist);
      if (this.isInBattlefieldRegion(cx, cy) && this.isWalkable(cx, cy)) {
        spawnPt = { x: cx, y: cy };
        break;
      }
    }
    if (!spawnPt) return false;

    const maxHp = 4; // 4 brisk hits so chasing & catching feels fun and rewarding
    this.rainbowGoblin = {
      x: spawnPt.x * TILE_SIZE,
      y: spawnPt.y * TILE_SIZE,
      gridX: spawnPt.x,
      gridY: spawnPt.y,
      hp: maxHp,
      maxHp,
      orientation: 'right',
      fleeUntil: 0,
      hitFlashUntil: 0,
      chatText: this.lang === 'ko' ? '호호호! 산타 선물자루 탐나지?!' : 'Ho ho ho! Catch my Santa loot sack!',
      chatUntil: now + 4000,
      dirX: 1,
      dirY: 0,
      nextDirAt: now + 2200,
    };
    this.showToast(
      this.lang === 'ko'
        ? '필드 전장에 산타 고블린이 나타났습니다! 잡으면 무지개 동산 포탈 개방 + 아이템 드랍률 2배!'
        : 'A Santa Goblin appeared in the battlefield! Slay it for Whimsydale Portal + 2x Item Drop Rate!',
      4500,
    );
    return true;
  }

  public spawnRainbowGoblinNearPlayer(): void {
    const now = Date.now();
    if (!this.isInBattlefieldRegion(this.player.gridX, this.player.gridY)) {
      this.showToast(
        this.lang === 'ko'
          ? '산타 고블린은 필드 전장에서만 출현합니다.'
          : 'Santa Goblins only appear in the battlefield.',
        2800,
      );
      return;
    }
    void ensureQuestSpriteSheets(this.assets, [
      'rainbow_goblin',
      'whimsy_unicorn',
      'whimsy_teddy',
      'whimsy_boss_king',
    ]);
    const px = this.player.gridX;
    const py = this.player.gridY;
    let spawnPt = this.findNearestWalkableTile(px + 6, py + 2);
    for (let attempt = 0; attempt < 18; attempt++) {
      const ang = (attempt / 18) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 6 + (attempt % 4) * 3;
      const cx = Math.round(px + Math.cos(ang) * dist);
      const cy = Math.round(py + Math.sin(ang) * dist);
      if (this.isInBattlefieldRegion(cx, cy) && this.isWalkable(cx, cy)) {
        spawnPt = { x: cx, y: cy };
        break;
      }
    }
    const maxHp = 4; // 4 brisk hits so chasing & catching feels fun and rewarding
    this.rainbowGoblin = {
      x: spawnPt.x * TILE_SIZE,
      y: spawnPt.y * TILE_SIZE,
      gridX: spawnPt.x,
      gridY: spawnPt.y,
      hp: maxHp,
      maxHp,
      orientation: 'right',
      fleeUntil: 0,
      hitFlashUntil: 0,
      chatText: this.lang === 'ko' ? '호호호! 산타 선물자루 탐나지?!' : 'Ho ho ho! Catch my Santa loot sack!',
      chatUntil: now + 4000,
      dirX: 1,
      dirY: 0,
      nextDirAt: now + 2200,
    };
    this.showToast(
      this.lang === 'ko'
        ? '필드에 산타 고블린이 나타났습니다! 잡으면 무지개 동산 포탈 개방 + 아이템 드랍률 2배!'
        : 'A Santa Goblin appeared! Slay it for Whimsydale Portal + 2x Item Drop Rate!',
      4500,
    );
  }

  public openWhimsyPortalNearPlayer(): void {
    const now = Date.now();
    const pt = this.findNearestWalkableTile(this.player.gridX + 2, this.player.gridY);
    this.whimsyPortal = {
      x: pt.x * TILE_SIZE,
      y: pt.y * TILE_SIZE,
      gridX: pt.x,
      gridY: pt.y,
      expiresAt: now + 90000,
    };
    this.showToast(
      this.lang === 'ko'
        ? '무지개 동산 포탈이 열렸습니다! 포탈을 터치해 입장하세요!'
        : 'Whimsydale Rainbow Portal opened! Tap the portal to enter!',
      4500,
    );
  }

  public enterWhimsydale(): void {
    if (this.pendingArenaRequest) return;
    void ensureQuestSpriteSheets(this.assets, ['whimsy_unicorn', 'whimsy_teddy', 'whimsy_boss_king']);
    this.whimsyPortal = null;
    this.audio.play('teleport');
    this.pendingArenaRequest = {
      mode: 'whimsydale',
      episode: Math.max(1, this.currentStageDef.episode || 1),
    };
    this.emitHud();
  }

  public grantEnigmaArmorForTest(): void {
    const item = createEnigmaMythicArmor(Math.max(1, this.save.level || 1));
    this.save.equipped = { ...(this.save.equipped || {}), armor: item };
    this.persistSave(true);
    this.emitHud();
  }

  private hitRainbowGoblin(now: number): void {
    const g = this.rainbowGoblin;
    if (!g || g.hp <= 0) return;
    if (now < g.hitFlashUntil + 220) return;
    g.hp -= 1;
    g.hitFlashUntil = now + 220;
    g.fleeUntil = now + 2600;
    const gx = g.x + TILE_SIZE * 0.5;
    const gy = g.y + TILE_SIZE * 0.5;
    this.audio.playCombatFoley('hit', 1.14);
    this.spawnFieldSparks(gx, gy, '#fde047', 7, 50);
    this.triggerFieldShake(1.6, 0.08);
    this.triggerFieldCamKick(g.x - this.player.x, g.y - this.player.y, 2.4);
    const bonusGold = Math.round(35 * (1 + (this.save.level || 1) * 0.12));
    this.grantGold(bonusGold);
    this.floatingTexts.push({
      id: this.nextId('ft'),
      x: gx,
      y: g.y - 8,
      text: `+${bonusGold}G!`,
      color: '#fde047',
      createdAt: now,
      duration: 950,
      isCrit: true,
    });
    if (g.hp <= 0) {
      const killGold = Math.round(320 * (1 + (this.save.level || 1) * 0.18));
      this.grantGold(killGold);
      activateSantaDropBoost(10 * 60 * 1000);
      this.whimsyPortal = {
        x: g.x,
        y: g.y,
        gridX: g.gridX,
        gridY: g.gridY,
        expiresAt: now + 90000,
      };
      this.rainbowGoblin = null;
      // Event active: frequent respawn (30~45s after slaying a Santa Goblin)
      this.rainbowGoblinRespawnAt = now + 30000 + Math.random() * 15000;
      this.audio.playCombatFoley('kill', 1.1);
      this.audio.play('teleport');
      this.triggerFieldHitstop(0.036, 0);
      this.triggerFieldShake(4.8, 0.22, true);
      this.spawnFieldShockwave(gx, gy, 34, '#fde047', 0.42, 2.6);
      this.spawnFieldSparks(gx, gy, '#f472b6', 14, 68);
      this.pulseFieldHaptic(20);
      this.showToast(
        this.lang === 'ko'
          ? `산타 고블린 처치 (+${killGold.toLocaleString()}G)! 무지개 동산 포탈 개방 & 10분간 아이템 드랍률 2배!`
          : `Santa Goblin slain (+${killGold.toLocaleString()}G)! Whimsydale Portal opened & 2x Drop Rate for 10m!`,
        5500,
      );
      this.emitHud();
      return;
    }
    // Flee away from player
    const dx = g.x - this.player.x;
    const dy = g.y - this.player.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    g.dirX = dx / len;
    g.dirY = dy / len;
    g.chatText = this.lang === 'ko' ? '앗! 내 크리스마스 선물!!' : 'Hey! My Christmas presents!!';
    g.chatUntil = now + 2200;
  }

  private updateRainbowGoblinAndPortal(dt: number, now: number): void {
    // Expire portal if timed out
    if (this.whimsyPortal && now >= this.whimsyPortal.expiresAt) {
      this.whimsyPortal = null;
    }
    // Auto-enter portal if player walked directly onto it
    if (this.whimsyPortal) {
      const pDist = Math.hypot(this.player.gridX - this.whimsyPortal.gridX, this.player.gridY - this.whimsyPortal.gridY);
      if (pDist <= 1.35 && this.player.path.length === 0) {
        this.enterWhimsydale();
        return;
      }
    }
    const playerInBattlefield = this.isInBattlefieldRegion(this.player.gridX, this.player.gridY);

    // Frequently spawn Santa Goblin in battlefield regions during active Christmas Event
    if (!this.rainbowGoblin && !this.whimsyPortal && playerInBattlefield && now >= this.rainbowGoblinRespawnAt) {
      const spawned = this.spawnRainbowGoblinInBattlefield();
      if (!spawned) {
        this.rainbowGoblinRespawnAt = now + 10000;
      }
      return;
    }
    const g = this.rainbowGoblin;
    if (!g) return;
    // Despawn immediately if goblin somehow ended up outside a battlefield region
    if (!this.isInBattlefieldRegion(g.gridX, g.gridY)) {
      this.rainbowGoblin = null;
      this.rainbowGoblinRespawnAt = now + 25000 + Math.random() * 15000;
      return;
    }
    if (g.chatText && now > g.chatUntil) g.chatText = null;

    // Proximity auto-hit if player gets within melee reach
    const distToPlayer = Math.hypot(this.player.gridX - g.gridX, this.player.gridY - g.gridY);
    if (distToPlayer <= 1.9 && !this.player.isDead) {
      this.hitRainbowGoblin(now);
      if (!this.rainbowGoblin) return;
    }

    // Despawn goblin if player moved far away (>48 tiles) with quick event cooldown (25~40s)
    if (distToPlayer > 48) {
      this.rainbowGoblin = null;
      this.rainbowGoblinRespawnAt = now + 25000 + Math.random() * 15000;
      return;
    }

    if (now >= g.nextDirAt && now >= g.fleeUntil) {
      const ang = Math.random() * Math.PI * 2;
      g.dirX = Math.cos(ang);
      g.dirY = Math.sin(ang);
      g.nextDirAt = now + 2200 + Math.random() * 1800;
    }

    const speedTiles = now < g.fleeUntil ? 3.2 : 1.55;
    const nx = g.x + g.dirX * speedTiles * TILE_SIZE * dt;
    const ny = g.y + g.dirY * speedTiles * TILE_SIZE * dt;
    const ngx = Math.round(nx / TILE_SIZE);
    const ngy = Math.round(ny / TILE_SIZE);
    if (this.isInBattlefieldRegion(ngx, ngy) && this.isWalkable(ngx, ngy)) {
      g.x = nx;
      g.y = ny;
      g.gridX = ngx;
      g.gridY = ngy;
    } else {
      g.dirX = -g.dirX;
      g.dirY = -g.dirY;
      g.nextDirAt = now + 900;
    }
    if (Math.abs(g.dirX) > 0.15) {
      g.orientation = g.dirX < 0 ? 'left' : 'right';
    }
  }

  private renderRainbowGoblinAndPortal(
    ctx: CanvasRenderingContext2D,
    tilePx: number,
    sceneTime: number,
    now: number,
  ): void {
    // 1. Render Secret Whimsydale Rainbow Portal
    if (this.whimsyPortal && now < this.whimsyPortal.expiresAt) {
      const pt = this.whimsyPortal;
      const cx = pt.x * this.zoom + tilePx * 0.5;
      const cy = pt.y * this.zoom + tilePx * 0.5;
      const portalImg =
        getDiaUiVfxImage('vfx_whimsy_portal') ||
        this.assets.images.get('arena-whimsy-portal') ||
        this.getWhimsyPortalImg();
      const bob = Math.sin(sceneTime * 0.005) * 3.5;
      const size = tilePx * 3.1;
      ctx.save();
      // Rainbow pulsing ground aura
      const hue = (sceneTime * 0.18) % 360;
      ctx.strokeStyle = `hsla(${hue}, 92%, 65%, 0.85)`;
      ctx.lineWidth = Math.max(2, this.zoom * 1.1);
      ctx.beginPath();
      ctx.ellipse(cx, cy + tilePx * 0.55, tilePx * 1.15, tilePx * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (portalImg && portalImg.naturalWidth > 0) {
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(portalImg, cx - size * 0.5, cy - size * 0.68 + bob, size, size);
      }
      // Label
      const remain = Math.max(0, Math.ceil((pt.expiresAt - now) / 1000));
      const lbl =
        this.lang === 'ko'
          ? `무지개 동산 입장 (${remain}s)`
          : `Enter Whimsydale (${remain}s)`;
      const fSize = Math.max(10, Math.round(5.0 * this.zoom));
      ctx.font = `900 ${fSize}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tw = ctx.measureText(lbl).width + 14;
      const bh = fSize + 8;
      ctx.fillStyle = 'rgba(20, 12, 34, 0.9)';
      ctx.fillRect(cx - tw * 0.5, cy - size * 0.72 - bh, tw, bh);
      ctx.strokeStyle = `hsl(${hue}, 95%, 70%)`;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - tw * 0.5, cy - size * 0.72 - bh, tw, bh);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(lbl, cx, cy - size * 0.72 - bh * 0.5 + 0.5);
      ctx.restore();
    }

    // 2. Render Field Rainbow Treasure Goblin
    const g = this.rainbowGoblin;
    if (!g || g.hp <= 0) return;
    const cx = g.x * this.zoom + tilePx * 0.5;
    const cy = g.y * this.zoom + tilePx * 0.5;
    const hue = (sceneTime * 0.24) % 360;
    const size = tilePx * 2.15;

    ctx.save();
    // Sparkling rainbow aura ring
    ctx.strokeStyle = `hsla(${hue}, 95%, 64%, 0.88)`;
    ctx.lineWidth = Math.max(2, this.zoom);
    ctx.beginPath();
    ctx.ellipse(cx, cy + tilePx * 0.42, tilePx * 0.72, tilePx * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();

    const sheet = this.assets.sheets.get('rainbow_goblin');
    const smeta = this.assets.sheetsMeta['rainbow_goblin'];
    if (sheet && smeta) {
      const col = Math.floor(sceneTime / 85) % Math.max(1, smeta.walkFrames);
      ctx.save();
      ctx.translate(cx, cy);
      if (g.orientation === 'left') ctx.scale(-1, 1);
      if (now < g.hitFlashUntil) ctx.filter = 'brightness(1.8)';
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(
        sheet,
        col * smeta.frameW,
        0,
        smeta.frameW,
        smeta.frameH,
        -size * 0.5,
        -size * 0.65,
        size,
        size,
      );
      ctx.restore();
    } else {
      void ensureQuestSpriteSheets(this.assets, ['rainbow_goblin']);
    }

    // Nameplate + HP pips
    const lbl = this.lang === 'ko' ? '산타 고블린' : 'Santa Goblin';
    const fSize = Math.max(10, Math.round(4.8 * this.zoom));
    ctx.font = `900 ${fSize}px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.88)';
    ctx.strokeText(lbl, cx, cy - size * 0.68);
    ctx.fillStyle = `hsl(${hue}, 95%, 78%)`;
    ctx.fillText(lbl, cx, cy - size * 0.68);

    // Compact HP bar
    const bw = tilePx * 1.6;
    const bh = Math.max(4, this.zoom * 2.2);
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(cx - bw * 0.5, cy - size * 0.58, bw, bh);
    ctx.fillStyle = `hsl(${hue}, 92%, 62%)`;
    ctx.fillRect(cx - bw * 0.5 + 1, cy - size * 0.58 + 1, Math.max(0, (bw - 2) * (g.hp / g.maxHp)), bh - 2);

    // Chat bubble
    if (g.chatText && now < g.chatUntil) {
      const tw = Math.min(200, ctx.measureText(g.chatText).width + 14);
      const ch = fSize + 8;
      ctx.fillStyle = 'rgba(255, 250, 240, 0.95)';
      ctx.fillRect(cx - tw * 0.5, cy - size * 0.85 - ch, tw, ch);
      ctx.strokeStyle = '#db2777';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(cx - tw * 0.5, cy - size * 0.85 - ch, tw, ch);
      ctx.fillStyle = '#231f1a';
      ctx.fillText(g.chatText, cx, cy - size * 0.85 - ch * 0.35);
    }
    ctx.restore();
  }

  private getWhimsyPortalImg(): HTMLImageElement | null {
    if (typeof Image === 'undefined') return null;
    if (!this.whimsyPortalImg) {
      const img = new Image();
      img.src = '/quest-assets/arena/whimsy_portal.webp';
      this.whimsyPortalImg = img;
    }
    return this.whimsyPortalImg;
  }

  private getCloudShadowImages(): HTMLImageElement[] | null {
    if (typeof Image === 'undefined') return null;
    if (!this.cloudShadowImgs) {
      const srcs = ['/quest-assets/sky/cloud_shadow_1.png', '/quest-assets/sky/cloud_shadow_2.png'];
      this.cloudShadowImgs = srcs.map((src) => {
        const img = new Image();
        img.decoding = 'async';
        img.src = src;
        return img;
      });
    }
    return this.cloudShadowImgs;
  }

  /**
   * Renders drifting image-based cloud shadows directly onto the field ground layer
   * (after terrain tiles, before buildings/trees/characters) for crisp 3D depth.
   */
  private renderGroundCloudShadows(
    ctx: CanvasRenderingContext2D,
    tilePx: number,
    camPxX: number,
    camPxY: number,
    sceneTime: number,
    isOverview = false,
  ): void {
    const imgs = this.getCloudShadowImages();
    if (!imgs || imgs.length === 0) return;

    const hour = this.worldClockHour;
    let dayWeight = 0.5; // gentle moonlit cloud drift at night
    if (hour >= 5.5 && hour <= 19.5) {
      const sunCurve = hour < 7.5 ? (hour - 5.5) / 2.0 : hour > 17.0 ? (19.5 - hour) / 2.5 : 1.0;
      dayWeight = 0.5 + 0.5 * Math.max(0, Math.min(1, sunCurve));
    }

    const weatherAlpha =
      this.weather === 'wind'
        ? 0.42
        : this.weather === 'clear'
          ? 0.36
          : 0.28;
    const baseAlpha = weatherAlpha * dayWeight * (isOverview ? 0.8 : 1.0);
    if (baseAlpha < 0.04) return;

    const windSpeed =
      this.weather === 'wind'
        ? 0.056
        : this.weather === 'rain' || this.weather === 'snow'
          ? 0.038
          : 0.028;
    const speedScale = isOverview ? 0.75 : Math.max(0.75, Math.min(1.35, tilePx / 32));
    const driftX = sceneTime * windSpeed * speedScale;
    const driftY = sceneTime * windSpeed * 0.34 * speedScale;

    // Sparse world-space grid so occasional passing cloud shadows drift across wide sunlit terrain
    const cellW = isOverview ? 380 : Math.max(340, Math.min(540, tilePx * 11.5));
    const cellH = isOverview ? 280 : Math.max(260, Math.min(400, tilePx * 8.5));
    const padX = cellW * 0.7;
    const padY = cellH * 0.7;

    const viewMinX = camPxX - padX;
    const viewMaxX = camPxX + this.viewportW + padX;
    const viewMinY = camPxY - padY;
    const viewMaxY = camPxY + this.viewportH + padY;

    const startCol = Math.floor((viewMinX - driftX) / cellW);
    const endCol = Math.ceil((viewMaxX - driftX) / cellW);
    const startRow = Math.floor((viewMinY - driftY) / cellH);
    const endRow = Math.ceil((viewMaxY - driftY) / cellH);

    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'low';

    for (let row = startRow; row <= endRow; row++) {
      for (let col = startCol; col <= endCol; col++) {
        // Deterministic hash per world cloud cell (0..1)
        const h1 = Math.sin(col * 127.1 + row * 311.7) * 43758.5453;
        const r1 = h1 - Math.floor(h1);
        // Sparse natural frequency (~22% occupancy) so clouds pass occasionally without crowding the view
        if (r1 > 0.22) continue;

        const h2 = Math.sin(col * 269.5 + row * 183.3) * 43758.5453;
        const r2 = h2 - Math.floor(h2);
        const h3 = Math.sin(col * 419.2 + row * 371.9) * 43758.5453;
        const r3 = h3 - Math.floor(h3);

        const img = imgs[r2 > 0.48 ? 0 : 1];
        if (!img.complete || img.naturalWidth === 0) continue;

        const cx = (col + 0.18 + r2 * 0.64) * cellW + driftX;
        const cy = (row + 0.18 + r3 * 0.64) * cellH + driftY;
        const scale = 0.68 + (r1 / 0.22) * 0.36;
        const drawW = Math.min(isOverview ? 260 : 340, cellW * 0.68 * scale);
        const drawH = drawW * (img.naturalHeight / img.naturalWidth);

        // Cull against viewport bounds
        if (
          cx + drawW * 0.6 < camPxX ||
          cx - drawW * 0.6 > camPxX + this.viewportW ||
          cy + drawH * 0.6 < camPxY ||
          cy - drawH * 0.6 > camPxY + this.viewportH
        ) {
          continue;
        }

        const alphaVar = 0.82 + r3 * 0.3;
        ctx.globalAlpha = Math.min(0.46, baseAlpha * alphaVar);
        const flipX = r2 > 0.5 ? -1 : 1;
        const angle = (r3 - 0.5) * 0.22;

        ctx.save();
        ctx.translate(cx, cy);
        if (angle !== 0) ctx.rotate(angle);
        if (flipX < 0) ctx.scale(-1, 1);
        ctx.drawImage(img, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  private getBaseVillagePois(): Array<{ kind: 'door' | 'spot'; x: number; y: number; labelKo: string; labelEn: string }> {
    const hub = this.assets.world.hubSpawn || { x: 140, y: 176 };
    const pois: Array<{ kind: 'door' | 'spot'; x: number; y: number; labelKo: string; labelEn: string }> = [];
    for (const fac of this.assets.world.hubFacilities || []) {
      const pt = this.findNearestWalkableTile(fac.doorX, fac.doorY);
      pois.push({
        kind: 'door',
        x: pt.x,
        y: pt.y,
        labelKo: fac.labelKo || '건물',
        labelEn: fac.labelEn || 'Building',
      });
    }
    const spotOffsets: Array<[number, number, string, string]> = [
      [-10, -3, '서쪽 산책로', 'West Lane'],
      [-5, 2, '중앙 광장', 'Central Plaza'],
      [3, 1, '분수 광장', 'Plaza'],
      [11, -2, '동쪽 길목', 'East Road'],
      [8, 6, '남쪽 장터', 'South Market'],
      [-8, 6, '우물가', 'Village Well'],
      [0, -6, '북쪽 테라스', 'North Terrace'],
      [14, 4, '마을 외곽', 'Town Edge'],
    ];
    for (const [dx, dy, labelKo, labelEn] of spotOffsets) {
      const pt = this.findNearestWalkableTile(hub.x + dx, hub.y + dy);
      pois.push({ kind: 'spot', x: pt.x, y: pt.y, labelKo, labelEn });
    }
    return pois;
  }

  private pickNextVillagerDestination(
    r: (typeof this.fieldVillageRoamers)[number],
    pois: Array<{ kind: 'door' | 'spot'; x: number; y: number; labelKo: string; labelEn: string }>,
    now: number,
  ): void {
    if (pois.length === 0) return;
    const gx = Math.round(r.x / TILE_SIZE);
    const gy = Math.round(r.y / TILE_SIZE);
    // Prefer a point at least 4 tiles away so villagers travel meaningfully across town
    const candidates = pois.filter((p) => Math.hypot(p.x - gx, p.y - gy) >= 4);
    const pool = candidates.length > 0 ? candidates : pois;
    // 55% chance to visit a house/building door, 45% chance to stroll to an open spot
    const wantDoor = Math.random() < 0.55;
    const filtered = pool.filter((p) => (wantDoor ? p.kind === 'door' : p.kind === 'spot'));
    const pickPool = filtered.length > 0 ? filtered : pool;
    const dest = pickPool[Math.floor(Math.random() * pickPool.length)];
    const rawPath = this.findLongPathFrom(gx, gy, dest.x, dest.y);
    if (rawPath.length === 0) {
      // Never walk straight through roofs if no clean detour path exists — stay idle briefly and retry
      r.state = 'idle_look';
      r.stateStartedAt = now;
      r.stateUntil = now + 1800 + Math.floor(Math.random() * 1800);
      r.path = [];
      r.animState = 'idle';
      return;
    }
    r.targetPoi = dest;
    r.path = rawPath;
    r.state = 'walking';
    r.stateStartedAt = now;
    r.stateUntil = now + 22000;
    r.animState = 'move';
  }

  private findLongPathFrom(startX: number, startY: number, goalX: number, goalY: number): Array<{ x: number; y: number }> {
    // True BFS shortest detour path around all buildings/roofs & obstacles (never walks over houses!)
    if (startX === goalX && startY === goalY) return [];
    const maxNodes = 650;
    const queue: Array<{ x: number; y: number }> = [{ x: startX, y: startY }];
    const parent = new Map<string, string | null>();
    const startKey = `${startX},${startY}`;
    const goalKey = `${goalX},${goalY}`;
    parent.set(startKey, null);

    let head = 0;
    let found = false;
    const dirs: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    while (head < queue.length && head < maxNodes) {
      const cur = queue[head++];
      const curKey = `${cur.x},${cur.y}`;
      if (curKey === goalKey) {
        found = true;
        break;
      }
      for (let d = 0; d < 4; d++) {
        const nx = cur.x + dirs[d][0];
        const ny = cur.y + dirs[d][1];
        const nk = `${nx},${ny}`;
        if (parent.has(nk)) continue;
        if (!this.isWalkable(nx, ny)) continue;
        parent.set(nk, curKey);
        queue.push({ x: nx, y: ny });
      }
    }
    if (!found) return [];
    const rev: Array<{ x: number; y: number }> = [];
    let k: string | null = goalKey;
    while (k && k !== startKey) {
      const [xs, ys] = k.split(',');
      rev.push({ x: Number(xs), y: Number(ys) });
      k = parent.get(k) ?? null;
    }
    rev.reverse();
    return rev;
  }

  private ensureFieldBaseVillageRoamers(now: number): void {
    if (this.fieldVillageRoamersReady) return;
    this.fieldVillageRoamersReady = true;
    const pois = this.getBaseVillagePois();
    const doors = pois.filter((p) => p.kind === 'door');
    const spots = pois.filter((p) => p.kind === 'spot');

    this.fieldVillageRoamers = ELWIN_ROAMING_NPCS.map((def, idx) => {
      const homeDoor = doors.length > 0 ? doors[idx % doors.length] : null;
      const startSpot = spots.length > 0 ? spots[(idx * 2) % spots.length] : pois[0];
      const personalSpeed = Number((def.speed * (0.78 + (idx % 4) * 0.14)).toFixed(2));
      // Staggered organic initial states: some inside houses coming out soon, some strolling, some browsing!
      const startInside = homeDoor && (idx === 1 || idx === 4);
      const startPos = startInside && homeDoor ? homeDoor : startSpot || { x: 140, y: 176 };
      const r: (typeof this.fieldVillageRoamers)[number] = {
        def,
        x: startPos.x * TILE_SIZE,
        y: startPos.y * TILE_SIZE,
        path: [],
        state: startInside ? 'inside_house' : idx % 2 === 0 ? 'walking' : 'idle_look',
        stateStartedAt: now,
        stateUntil: startInside ? now + 2600 + idx * 1400 : now + 1800 + idx * 1100,
        targetPoi: null,
        homeDoor: homeDoor ? { x: homeDoor.x, y: homeDoor.y, labelKo: homeDoor.labelKo, labelEn: homeDoor.labelEn } : null,
        personalSpeed,
        alpha: startInside ? 0 : 1,
        orientation: idx % 2 === 0 ? 'right' : 'left',
        animState: 'idle',
        chatText: null,
        chatUntil: 0,
        pendingReplyText: null,
        pendingReplyAt: 0,
        nextChatAt: now + 2800 + idx * 2300 + Math.floor(Math.random() * 2500),
        nextLookAt: now + 1400 + idx * 900,
        pairCooldownUntil: now + 4000 + idx * 1500,
        lineIdx: idx % Math.max(1, def.linesKo.length),
      };
      if (r.state === 'walking') {
        this.pickNextVillagerDestination(r, pois, now);
      }
      return r;
    });
    void ensureQuestSpriteSheets(this.assets, [
      'npc_villager_baker',
      'npc_villager_farmer',
      'npc_villager_florist',
      'npc_villager_elder',
      'npc_villager_merchant',
      'npc_villager_scholar',
    ]);
  }

  private updateFieldBaseVillageRoamers(dt: number, now: number): void {
    const hub = this.assets.world.hubSpawn || { x: 140, y: 176 };
    if (Math.hypot(this.player.gridX - hub.x, this.player.gridY - hub.y) > 36) return;
    this.ensureFieldBaseVillageRoamers(now);
    const pois = this.getBaseVillagePois();

    for (let i = 0; i < this.fieldVillageRoamers.length; i++) {
      const r = this.fieldVillageRoamers[i];
      if (r.chatText && now > r.chatUntil) r.chatText = null;
      if (r.pendingReplyText && now >= r.pendingReplyAt) {
        r.chatText = r.pendingReplyText;
        r.chatUntil = now + 3200;
        r.pendingReplyText = null;
      }

      // 1. Inside House — hidden indoors until ready to step back outside
      if (r.state === 'inside_house') {
        r.alpha = 0;
        r.animState = 'idle';
        if (now >= r.stateUntil) {
          r.state = 'exiting_house';
          r.stateStartedAt = now;
          r.stateUntil = now + 620;
          r.animState = 'move';
          const exitLinesKo = ['후~ 잠깐 쉬었더니 개운하네!', '이제 볼일 보러 나가볼까?', '바깥 공기가 좋구나~'];
          const exitLinesEn = ['Ah, nice little break indoors!', 'Time to head back out!', 'Fresh Elwin air feels great~'];
          const arr = this.lang === 'ko' ? exitLinesKo : exitLinesEn;
          r.chatText = arr[Math.floor(Math.random() * arr.length)];
          r.chatUntil = now + 3200;
        }
        continue;
      }

      // 2. Exiting House — fade in while stepping out from the doorway
      if (r.state === 'exiting_house') {
        const pct = Math.min(1, (now - r.stateStartedAt) / 620);
        r.alpha = pct;
        r.animState = 'move';
        if (pct >= 1) {
          r.alpha = 1;
          this.pickNextVillagerDestination(r, pois, now);
        }
        continue;
      }

      // 3. Entering House — fade out into the doorway, then rest indoors for 5–13s
      if (r.state === 'entering_house') {
        const pct = Math.min(1, (now - r.stateStartedAt) / 620);
        r.alpha = Math.max(0, 1 - pct);
        r.animState = 'move';
        if (pct >= 1) {
          r.alpha = 0;
          r.state = 'inside_house';
          r.stateStartedAt = now;
          r.stateUntil = now + 5500 + Math.floor(Math.random() * 8500);
          r.chatText = null;
        }
        continue;
      }

      // 4. Pair Chatting — facing another villager for natural back-and-forth banter
      if (r.state === 'chatting_pair') {
        r.alpha = 1;
        r.animState = 'idle';
        if (now >= r.stateUntil) {
          this.pickNextVillagerDestination(r, pois, now);
        }
        continue;
      }

      // 5. Idle / Looking Around — occasionally turns head & mutters ambient chatter
      if (r.state === 'idle_look') {
        r.alpha = 1;
        r.animState = 'idle';
        if (now >= r.nextLookAt) {
          r.orientation = r.orientation === 'left' ? 'right' : 'left';
          r.nextLookAt = now + 1400 + Math.floor(Math.random() * 2000);
        }
        if (now >= r.nextChatAt && !r.chatText) {
          const lines = this.lang === 'ko' ? r.def.linesKo : r.def.linesEn;
          r.chatText = lines[r.lineIdx % lines.length];
          r.lineIdx += 1;
          r.chatUntil = now + 3800;
          r.nextChatAt = now + 11000 + Math.floor(Math.random() * 7000);
        }
        if (now >= r.stateUntil) {
          this.pickNextVillagerDestination(r, pois, now);
        }
        continue;
      }

      // 6. Walking — follow organic tile path with unique speed & spontaneous encounters
      r.alpha = 1;
      if (now >= r.nextChatAt && !r.chatText) {
        const lines = this.lang === 'ko' ? r.def.linesKo : r.def.linesEn;
        r.chatText = lines[r.lineIdx % lines.length];
        r.lineIdx += 1;
        r.chatUntil = now + 3600;
        r.nextChatAt = now + 12000 + Math.floor(Math.random() * 8000);
      }

      // Spontaneous 2-villager greeting & reply when crossing paths!
      if (now >= r.pairCooldownUntil) {
        for (let j = i + 1; j < this.fieldVillageRoamers.length; j++) {
          const other = this.fieldVillageRoamers[j];
          if (other.state !== 'walking' && other.state !== 'idle_look') continue;
          if (now < other.pairCooldownUntil) continue;
          const distTiles = Math.hypot(other.x - r.x, other.y - r.y) / TILE_SIZE;
          if (distTiles <= 2.4 && Math.random() < 0.35) {
            r.state = 'chatting_pair';
            other.state = 'chatting_pair';
            r.stateStartedAt = now;
            other.stateStartedAt = now;
            r.stateUntil = now + 3900;
            other.stateUntil = now + 4100;
            r.path = [];
            other.path = [];
            r.animState = 'idle';
            other.animState = 'idle';
            r.orientation = other.x < r.x ? 'left' : 'right';
            other.orientation = r.x < other.x ? 'left' : 'right';
            r.pairCooldownUntil = now + 24000;
            other.pairCooldownUntil = now + 24000;
            const pairDialogues: Array<[string, string, string, string]> = [
              ['오늘 장사 잘 돼?', '덕분에 바빠! 이따 봐~', 'How is business today?', 'Busy as ever! See you soon~'],
              ['무지개 고블린 봤어?', '응! 필드에서 반짝이던데!', 'Spot the Rainbow Goblin?', 'Yeah! Sparkled right in the field!'],
              ['수확물 좀 들어왔어?', '농부들이 열심히 일하고 있어!', 'Crops coming in well?', 'Our farmers are doing great!'],
              ['날씨 참 좋지?', '산책하기 딱 좋은 날이야~', 'Lovely weather, huh?', 'Perfect day for a stroll~'],
            ];
            const dlg = pairDialogues[Math.floor(Math.random() * pairDialogues.length)];
            r.chatText = this.lang === 'ko' ? dlg[0] : dlg[2];
            r.chatUntil = now + 2900;
            other.pendingReplyText = this.lang === 'ko' ? dlg[1] : dlg[3];
            other.pendingReplyAt = now + 1450;
            break;
          }
        }
        if (r.state === 'chatting_pair') continue;
      }

      if (r.path.length === 0 || now >= r.stateUntil) {
        // Arrived at destination! If it's a building door, step inside (~70% chance)
        if (r.targetPoi && r.targetPoi.kind === 'door' && Math.random() < 0.72) {
          r.state = 'entering_house';
          r.stateStartedAt = now;
          r.stateUntil = now + 620;
          const place = this.lang === 'ko' ? r.targetPoi.labelKo || '집' : r.targetPoi.labelEn || 'house';
          r.chatText = this.lang === 'ko' ? `${place}에 잠깐 들어갔다 올게!` : `Popping into ${place}!`;
          r.chatUntil = now + 2400;
        } else {
          r.state = 'idle_look';
          r.stateStartedAt = now;
          r.stateUntil = now + 2400 + Math.floor(Math.random() * 4400);
          r.nextLookAt = now + 1100 + Math.floor(Math.random() * 1400);
          r.animState = 'idle';
        }
        continue;
      }

      const nextNode = r.path[0];
      const tx = nextNode.x * TILE_SIZE;
      const ty = nextNode.y * TILE_SIZE;
      const dx = tx - r.x;
      const dy = ty - r.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 2.2) {
        r.x = tx;
        r.y = ty;
        r.path.shift();
        continue;
      }
      const step = Math.min(dist, r.personalSpeed * TILE_SIZE * dt);
      r.x += (dx / dist) * step;
      r.y += (dy / dist) * step;
      if (Math.abs(dx) > 0.25) {
        r.orientation = dx < 0 ? 'left' : 'right';
      }
      r.animState = 'move';
    }
  }

  private renderFieldBaseVillageRoamers(
    ctx: CanvasRenderingContext2D,
    tilePx: number,
    sceneTime: number,
    now: number,
    camPxX: number,
  ): void {
    if (this.fieldVillageRoamers.length === 0) return;
    const hub = this.assets.world.hubSpawn || { x: 140, y: 176 };
    if (Math.hypot(this.player.gridX - hub.x, this.player.gridY - hub.y) > 36) return;

    const size = tilePx * 2.05;
    const nameFont = Math.max(10, Math.round(4.6 * this.zoom));
    const bubbleFont = Math.max(10, Math.min(13, Math.round(4.5 * this.zoom)));

    // Y-sort villagers for natural depth overlap
    const visibleRoamers = this.fieldVillageRoamers
      .filter((r) => r.state !== 'inside_house' && r.alpha > 0.02)
      .sort((a, b) => a.y - b.y);

    ctx.save();
    for (const r of visibleRoamers) {
      const doorLift =
        r.state === 'entering_house'
          ? -(1 - r.alpha) * tilePx * 0.65
          : r.state === 'exiting_house'
            ? -(1 - r.alpha) * tilePx * 0.65
            : 0;
      const cx = r.x * this.zoom + tilePx * 0.5;
      const cy = r.y * this.zoom + tilePx * 0.5 + doorLift;

      ctx.save();
      ctx.globalAlpha = r.alpha;
      // Subtle feathered ground contact shadow
      drawSoftContactShadow(ctx, cx, cy + tilePx * 0.42, tilePx * 0.42, tilePx * 0.14, 0.66);

      const sheet = this.assets.sheets.get(r.def.spriteId) || this.assets.sheets.get('villager');
      const smeta = this.assets.sheetsMeta[r.def.spriteId] || this.assets.sheetsMeta['villager'];
      if (sheet && smeta) {
        const row = r.animState === 'move' ? smeta.walkRow : smeta.idleRow;
        const frames = r.animState === 'move' ? smeta.walkFrames : smeta.idleFrames;
        const start = r.animState === 'move' ? 0 : smeta.idleStart;
        const col = start + (Math.floor(sceneTime / (r.animState === 'move' ? 115 : 220)) % Math.max(1, frames));
        ctx.save();
        ctx.translate(cx, cy);
        if (r.orientation === 'left') ctx.scale(-1, 1);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(sheet, col * smeta.frameW, row * smeta.frameH, smeta.frameW, smeta.frameH, -size * 0.5, -size * 0.65, size, size);
        ctx.restore();
      } else {
        const img = this.assets.images.get(r.def.spriteId);
        if (img && img.naturalWidth > 0) {
          ctx.drawImage(img, cx - size * 0.4, cy - size * 0.6, size * 0.8, size * 0.8);
        }
      }

      // Nameplate
      const nm = this.lang === 'ko' ? r.def.nameKo : r.def.nameEn;
      ctx.font = `800 ${nameFont}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText(nm, cx, cy - size * 0.66);
      ctx.fillStyle = r.def.color;
      ctx.fillText(nm, cx, cy - size * 0.66);

      // Ambient / Pair-Chat / House-Entry Speech Bubble (clamped cleanly inside viewport)
      if (r.chatText && now < r.chatUntil && cx >= camPxX - 18 && cx <= camPxX + this.viewportW + 18) {
        const bAlpha = Math.min(1, (r.chatUntil - now) / 500) * r.alpha;
        ctx.save();
        ctx.globalAlpha = bAlpha;
        ctx.font = `700 ${bubbleFont}px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
        const maxTw = Math.max(120, Math.min(220, this.viewportW - 36));
        const tw = Math.min(maxTw, ctx.measureText(r.chatText).width);
        const boxW = tw + 14;
        const boxH = bubbleFont + 10;
        const by = cy - size * 0.82;
        const minCx = camPxX + 8 + boxW * 0.5;
        const maxCx = Math.max(minCx, camPxX + this.viewportW - 8 - boxW * 0.5);
        const clampedCx = Math.max(minCx, Math.min(maxCx, cx));
        ctx.fillStyle = 'rgba(253, 250, 240, 0.96)';
        ctx.fillRect(clampedCx - boxW * 0.5, by - boxH, boxW, boxH);
        ctx.strokeStyle = r.state === 'chatting_pair' ? '#10b981' : '#5c4b37';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(clampedCx - boxW * 0.5, by - boxH, boxW, boxH);
        ctx.fillStyle = '#231f1a';
        ctx.fillText(r.chatText, clampedCx, by - boxH * 0.5 + 0.5, tw);
        ctx.restore();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private autoPickupAtPlayer(now: number): void {
    if (this.worldMode === 'elwin_hub') {
      const tavernFac = ELWIN_HUB_FACILITIES.find((f) => f.id === 'tavern');
      if (tavernFac && this.player.gridX === tavernFac.doorX && this.player.gridY === tavernFac.doorY) {
        this.enterTavernInterior();
        return;
      }
      if (
        this.player.gridX === ELWIN_HUB_SIZE.portalX &&
        this.player.gridY === ELWIN_HUB_SIZE.portalY
      ) {
        // Only auto-warp if player walked onto portal tile intentionally via path
        if (this.player.path.length === 0) {
          return;
        }
      }
      return;
    }
    if (this.worldMode === 'tavern_interior') {
      if (
        this.player.gridX === TAVERN_INTERIOR_SIZE.exitX &&
        this.player.gridY === TAVERN_INTERIOR_SIZE.exitY
      ) {
        this.exitTavernToHub();
      }
      return;
    }
    if (this.worldMode === 'library_interior') {
      if (
        this.player.gridX === LIBRARY_INTERIOR_SIZE.exitX &&
        this.player.gridY === LIBRARY_INTERIOR_SIZE.exitY
      ) {
        this.exitLibraryToHub();
        return;
      }
      const nearLib = LIBRARY_LIBRARIANS.find(
        (n) => manhattan(this.player.gridX, this.player.gridY, n.x, n.y) <= 1,
      );
      if (nearLib && this.player.path.length === 0) {
        this.activateLibraryNpc(nearLib);
      }
      return;
    }
    // Reclaim dropped unbanked gold pile if walking over it
    if (
      this.save.droppedGoldPile &&
      this.save.droppedGoldPile.amount > 0 &&
      manhattan(this.player.gridX, this.player.gridY, this.save.droppedGoldPile.x, this.save.droppedGoldPile.y) <= 1
    ) {
      const reclaimed = this.save.droppedGoldPile.amount;
      this.save.gold = (this.save.gold || 0) + reclaimed;
      this.save.droppedGoldPile = null;
      this.audio.play('loot');
      this.pushFloatingText(this.player.x + 8, this.player.y - 12, `+${reclaimed}G`, '#fde047', now);
      this.showToast(
        this.lang === 'ko' ? `떨어뜨린 ${reclaimed}G 회수!` : `Reclaimed ${reclaimed}G!`,
      );
      this.persistSave(true);
      this.emitHud();
    }
    const item = this.items.find((it) => it.gridX === this.player.gridX && it.gridY === this.player.gridY);
    if (item) {
      this.pickupItem(item, now);
    }
    // Complete walking to a 3-Zone Base Village building or Central Siege Castle
    if (this.pendingHubFacilityWalkId && this.player.path.length === 0) {
      const facId = this.pendingHubFacilityWalkId;
      this.pendingHubFacilityWalkId = null;
      this.openFacility(facId);
    }
    if (this.pendingSiegeWalk && this.player.path.length === 0) {
      this.pendingSiegeWalk = false;
      this.requestEnterSiegeCastle();
    }
  }

  private updateMobs(dt: number, now: number): void {
    const px = this.player.gridX;
    const py = this.player.gridY;

    this.forEachMob((mob) => {
      if (mob.isDead) {
        if (mob.isRoamingMob && mob.respawnAt > 0 && now >= mob.respawnAt) {
          mob.isDead = false;
          mob.isDyingAnim = false;
          mob.hp = mob.maxHp;
          mob.gridX = mob.spawnX;
          mob.gridY = mob.spawnY;
          mob.x = mob.spawnX * TILE_SIZE;
          mob.y = mob.spawnY * TILE_SIZE;
          mob.targetId = null;
          mob.path = [];
          mob.respawnAt = 0;
          mob.roamWaitUntil = now + randomInt(1500, 4500);
        }
        return;
      }

      const props = MOB_PROPERTIES[mob.mobKind || 'crimsonraider'] || MOB_PROPERTIES.crimsonraider;
      if (mob.isStageBoss && !this.storyNpcTalked) {
        mob.targetId = null;
        mob.path = [];
        if (mob.animState === 'walk') mob.animState = 'idle';
        return;
      }
      if (this.uiOverlayPaused || this.worldMapOverview || this.activeChoice || this.pendingArenaRequest) {
        if (mob.targetId === this.player.id) {
          mob.targetId = null;
          mob.path = [];
        }
        if (mob.animState === 'walk') mob.animState = 'idle';
        return;
      }
      const distPlayer = manhattan(mob.gridX, mob.gridY, px, py);
      const aggroRange = mob.aggroRange || 6;

      // Field Elite shouts novel quote when player approaches within 7 tiles
      if (mob.isFieldElite && distPlayer <= 7 && (!mob.lastQuoteAt || now - mob.lastQuoteAt > 8500)) {
        mob.lastQuoteAt = now;
        const quote = this.lang === 'ko' ? mob.eliteQuoteKo : mob.eliteQuoteEn;
        if (quote) {
          this.pushBubble(mob.id, quote, now, 3800);
          this.audio.playPlink('elite_alert', 0.3);
        }
      }

      if (!mob.targetId && !this.player.isDead && !this.isInWorldRaidCombat() && distPlayer <= aggroRange) {
        mob.targetId = this.player.id;
      }

      if (mob.targetId === this.player.id && this.isInWorldRaidCombat()) {
        mob.targetId = null;
        mob.path = [];
      }

      if (mob.targetId === this.player.id && !this.player.isDead) {
        const leashDist = mob.isRoamingMob ? 7 : mob.isStageBoss ? 10 : 11;
        if (distPlayer <= 1) {
          mob.path = [];
          this.performAttack(mob, this.player, now);
          return;
        } else if (distPlayer <= leashDist) {
          this.stepActorToward(mob, px, py, props.moveSpeedTilesPerSec, dt);
          return;
        } else {
          // Player escaped past leash distance -> drop aggro and walk boss/mob back to spawn post
          mob.targetId = null;
          mob.path = [];
          if (manhattan(mob.gridX, mob.gridY, mob.spawnX, mob.spawnY) > 1) {
            mob.path = findGridPath(
              this.width,
              this.height,
              (x, y) => !this.isWalkable(x, y),
              mob.gridX,
              mob.gridY,
              mob.spawnX,
              mob.spawnY,
              80,
            );
          }
        }
      }

      if (mob.path.length > 0) {
        this.followGridPath(mob, props.moveSpeedTilesPerSec * 0.58, dt);
      } else {
        if (mob.animState === 'walk') {
          mob.animState = 'idle';
        }
        // Roaming field mobs stroll peacefully around their home spawn
        if (mob.isRoamingMob && (!mob.roamWaitUntil || now >= mob.roamWaitUntil)) {
          mob.roamWaitUntil = now + randomInt(3200, 6500);
          const rx = mob.spawnX + randomInt(-3, 3);
          const ry = mob.spawnY + randomInt(-3, 3);
          if (this.isWalkable(rx, ry)) {
            mob.path = findGridPath(
              this.width,
              this.height,
              (x, y) => !this.isWalkable(x, y),
              mob.gridX,
              mob.gridY,
              rx,
              ry,
              60,
            );
          }
        }
      }
    });
  }

  private updatePeers(dt: number, now: number): void {
    const viewMinX = (this.cameraX - 3) * TILE_SIZE;
    const viewMaxX = (this.cameraX + this.viewportW / (TILE_SIZE * this.zoom) + 3) * TILE_SIZE;
    const viewMinY = (this.cameraY - 3) * TILE_SIZE;
    const viewMaxY = (this.cameraY + this.viewportH / (TILE_SIZE * this.zoom) + 3) * TILE_SIZE;

    for (const [pid, peer] of this.peers.entries()) {
      if (peer.lastSeenAt && now - peer.lastSeenAt > 22_000) {
        this.peers.delete(pid);
        continue;
      }
      if (peer.targetX !== undefined && peer.targetY !== undefined) {
        const inView =
          (peer.x >= viewMinX && peer.x <= viewMaxX && peer.y >= viewMinY && peer.y <= viewMaxY) ||
          (peer.targetX >= viewMinX && peer.targetX <= viewMaxX && peer.targetY >= viewMinY && peer.targetY <= viewMaxY);
        if (!inView) {
          peer.x = peer.targetX;
          peer.y = peer.targetY;
          peer.gridX = Math.round(peer.x / TILE_SIZE);
          peer.gridY = Math.round(peer.y / TILE_SIZE);
          continue;
        }
        const dx = peer.targetX - peer.x;
        const dy = peer.targetY - peer.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 160) {
          peer.x = peer.targetX;
          peer.y = peer.targetY;
          peer.gridX = Math.round(peer.x / TILE_SIZE);
          peer.gridY = Math.round(peer.y / TILE_SIZE);
        } else if (dist > 0.5) {
          const lerp = 1 - Math.exp(-5.5 * dt);
          peer.x += dx * lerp;
          peer.y += dy * lerp;
          peer.gridX = Math.round(peer.x / TILE_SIZE);
          peer.gridY = Math.round(peer.y / TILE_SIZE);
          if (Math.abs(dx) > dist * 0.14) {
            peer.facingLeft = dx < 0;
          }
        }
      }
    }
  }

  private updateAiPlayers(dt: number, now: number): void {
    if (this.aiPlayers.length === 0) return;
    const reg =
      this.assets.world.regions.find((r) => r.id === this.currentStageDef.regionId) ||
      this.assets.world.regions[0];
    for (const ai of this.aiPlayers) {
      const aliveMob =
        this.questMobs
          .filter((m) => !m.isDead)
          .sort(
            (a, b) =>
              manhattan(a.gridX, a.gridY, ai.gridX, ai.gridY) - manhattan(b.gridX, b.gridY, ai.gridX, ai.gridY),
          )[0] || null;

      if (aliveMob && !this.stageCleared && this.pendingStageClearAt === 0) {
        const dist = manhattan(aliveMob.gridX, aliveMob.gridY, ai.gridX, ai.gridY);
        if (dist <= 1) {
          ai.path = [];
          updateActorFacingFromDelta(ai, aliveMob.x - ai.x, aliveMob.y - ai.y);
          if (now - ai.lastAttackTime >= 1250) {
            ai.lastAttackTime = now;
            ai.animState = 'atk';
            ai.animFrame = 0;
            ai.animTimer = 0;
            const aiDmg = Math.max(2, Math.round(3 + this.currentStageDef.chapter * 1.5));
            aliveMob.hp = Math.max(0, aliveMob.hp - aiDmg);
            aliveMob.hitFlashUntil = now + 150;
            this.pushFloatingText(aliveMob.x + 8, aliveMob.y - 6, `-${aiDmg}`, '#c4b5fd', now);
            if (aliveMob.hp <= 0) {
              this.handleDeath(aliveMob, false, now);
            }
          }
        } else {
          this.stepActorToward(ai, aliveMob.gridX, aliveMob.gridY, 3.0, dt);
        }
      } else {
        const anchorX = Math.max(reg.x + 2, Math.min(reg.x + reg.w - 3, ai.spawnX));
        const anchorY = Math.max(reg.y + 2, Math.min(reg.y + reg.h - 3, ai.spawnY));
        if (manhattan(ai.gridX, ai.gridY, anchorX, anchorY) > 1) {
          this.stepActorToward(ai, anchorX, anchorY, 2.5, dt);
        } else {
          ai.animState = 'idle';
        }
      }
    }
  }

  // =========================================================================
  // Periodic Giant World Raid Boss (10-min cycle, 3 giant bosses, 10 AI allies)
  // =========================================================================

  private pushPixelFx(
    vfxId: ActiveSkillVfx['vfxId'],
    x: number,
    y: number,
    durationMs: number,
    prefix = 'vfx',
    now = Date.now(),
  ): void {
    void ensurePixelFxLoaded(this.assets, [vfxId]);
    this.activeVfxs.push({
      id: this.nextId(prefix),
      vfxId,
      x,
      y,
      createdAt: now,
      durationMs,
    });
  }

  private spawnWorldRaidFromSlot(slot: WorldRaidScheduleSlot, now: number, forcedOverride = false): void {
    const def = slot.bossDef;
    if (this.currentRegionId === def.regionId) {
      void ensureWorldRaidAssetsLoaded(this.assets, slot.bossKind);
    }
    const pt = this.findNearestWalkableTile(def.spawnX, def.spawnY, [], def.regionId);
    this.worldRaid = {
      raidId: slot.raidId,
      bossKind: slot.bossKind,
      def,
      x: pt.x * TILE_SIZE,
      y: pt.y * TILE_SIZE,
      gridX: pt.x,
      gridY: pt.y,
      hp: def.baseMaxHp,
      maxHp: def.baseMaxHp,
      orientation: 'left',
      animState: 'idle',
      animUntil: 0,
      startsAt: slot.startsAt,
      endsAt: slot.endsAt,
      status: 'active',
      lastCleaveAt: now,
      lastAoeAt: now + 1500,
      aoeChargingUntil: 0,
      aoeCenterX: pt.x,
      aoeCenterY: pt.y,
      hitFlashUntil: 0,
      playerContributed: false,
      playerDamageDealt: 0,
      lastSyncBroadcastAt: now,
      enraged: false,
      stagger: 0,
      maxStagger: 100,
      staggerBrokenUntil: 0,
      forcedOverride,
    };
    this.spawnRaidAiAllies(def, pt.x, pt.y, now);
    this.audio.play('achievement');
    const bossName = this.lang === 'ko' ? def.nameKo : def.nameEn;
    const regionName = this.lang === 'ko' ? def.regionNameKo : def.regionNameEn;
    const chatNotice =
      this.lang === 'ko'
        ? `${regionName}에 거대 보스 [${bossName}] 등장! 하단 배너를 터치해 합류하세요!`
        : `Giant Boss [${bossName}] appeared in ${regionName}! Tap the bottom banner to join!`;
    const notice =
      this.lang === 'ko'
        ? `[월드 레이드] ${chatNotice}`
        : `[WORLD RAID] ${chatNotice}`;
    const fieldTutDone =
      typeof window !== 'undefined' &&
      window.localStorage?.getItem('snshero_quest_tut_field_v1') === 'done';
    if (!this.activeChoice && fieldTutDone && (this.currentStageDef?.episode ?? this.save.currentStage ?? 0) >= 1) {
      this.showToast(notice);
    }
    this.chatMessages = [
      ...this.chatMessages.slice(-99),
      {
        id: this.nextId('raid-chat'),
        senderId: 'system_raid',
        senderName: this.lang === 'ko' ? '월드 레이드' : 'WORLD RAID',
        text: chatNotice,
        timestamp: now,
        kind: 'raid',
      },
    ];
    this.emitHud();
  }

  private spawnRaidAiAllies(def: WorldRaidBossDef, bossX: number, bossY: number, now: number): void {
    void ensureQuestSpriteSheets(
      this.assets,
      RAID_AI_ALLY_PROFILES.map((p) => p.spriteId),
    );
    this.raidAiAllies = RAID_AI_ALLY_PROFILES.map((prof) => {
      const rx = Math.round(bossX + Math.cos(prof.angleOffset) * 5.2);
      const ry = Math.round(bossY + Math.sin(prof.angleOffset) * 5.2);
      const pt = this.findNearestWalkableTile(rx, ry, [], def.regionId);
      return {
        id: prof.id,
        kind: 'peer',
        name: this.lang === 'ko' ? prof.nameKo : prof.nameEn,
        spriteId: prof.spriteId,
        weaponId: prof.weapon,
        gridX: pt.x,
        gridY: pt.y,
        x: pt.x * TILE_SIZE,
        y: pt.y * TILE_SIZE,
        orientation: pt.x > bossX ? 'left' : 'right',
        animState: 'idle',
        animFrame: 0,
        animTimer: 0,
        hp: prof.maxHp,
        maxHp: prof.maxHp,
        armorLevel: 4,
        weaponLevel: 4,
        lastAttackTime: now - Math.floor(Math.random() * 1000),
        hitFlashUntil: 0,
        invincibleUntil: now + 1500,
        targetId: null,
        path: [],
        isDead: false,
        deathTimer: 0,
        respawnAt: 0,
        spawnX: pt.x,
        spawnY: pt.y,
        isAiPlayer: true,
        worldMode: 'field',
      } satisfies CharacterActor;
    });
  }

  private updateWorldRaid(dt: number, now: number): void {
    // 1. Check 10-minute global schedule for automatic spawn
    if (!this.worldRaid || (!this.worldRaid.forcedOverride && this.worldRaid.status !== 'active')) {
      const slot = getWorldRaidSchedule(now);
      if (slot.isActive && !this.completedRaidIds.has(slot.raidId)) {
        this.spawnWorldRaidFromSlot(slot, now, false);
      }
    }

    // 2. Process Diablo-style raid ground loot pickup & zero-loss auto-collection
    if (this.raidGroundDrops.length > 0) {
      let collectedAny = false;
      for (const drop of this.raidGroundDrops) {
        if (drop.collected) continue;
        const nearPlayer =
          this.worldMode === 'field' &&
          !this.player.isDead &&
          Math.hypot(this.player.gridX - drop.gridX, this.player.gridY - drop.gridY) <= 1.9;
        if (nearPlayer || now >= drop.autoCollectAt) {
          this.collectRaidGroundDrop(drop, now);
          collectedAny = true;
        }
      }
      if (collectedAny) {
        this.raidGroundDrops = this.raidGroundDrops.filter((d) => !d.collected);
      }
    }

    const raid = this.worldRaid;
    if (!raid || raid.status !== 'active') return;

    // 3. 5-minute timeout -> boss escapes and raid ends
    if (now >= raid.endsAt) {
      raid.status = 'escaped';
      this.raidAutoHuntLocked = false;
      this.completedRaidIds.add(raid.raidId);
      this.raidAiAllies = [];
      this.grantPostRaidGraceWindow(now);
      const bossName = this.lang === 'ko' ? raid.def.nameKo : raid.def.nameEn;
      const msg = getQuestStrings(this.lang).worldRaidEscapedToast.replace('{name}', bossName);
      this.showToast(msg);
      this.pushFloatingText(
        raid.x + 8,
        raid.y - 24,
        this.lang === 'ko' ? '보스 이탈!' : 'BOSS ESCAPED!',
        '#f87171',
        now,
      );
      this.emitHud();
      return;
    }

    // 4. Rapid auto-respawn if player died fighting the raid boss
    if (this.player.isDead && this.raidAutoRespawnAt > 0 && now >= this.raidAutoRespawnAt) {
      this.respawnPlayerInRaid(now);
    }

    // 5. Update 10 AI Raid Allies (fight, die, rapid-respawn zombie rush!)
    for (let i = 0; i < this.raidAiAllies.length; i++) {
      const ai = this.raidAiAllies[i];
      const prof =
        RAID_AI_ALLY_PROFILES.find((p) => p.id === ai.id) ||
        RAID_AI_ALLY_PROFILES[i % RAID_AI_ALLY_PROFILES.length];
      ai.name = this.lang === 'ko' ? prof.nameKo : prof.nameEn;
      if (ai.isDead) {
        if (now >= ai.respawnAt) {
          const ang = prof.angleOffset + Math.random() * 0.4;
          const rx = Math.round(raid.gridX + Math.cos(ang) * 6.5);
          const ry = Math.round(raid.gridY + Math.sin(ang) * 6.5);
          const pt = this.findNearestWalkableTile(rx, ry, [], raid.def.regionId);
          ai.isDead = false;
          ai.hp = ai.maxHp;
          ai.gridX = pt.x;
          ai.gridY = pt.y;
          ai.x = pt.x * TILE_SIZE;
          ai.y = pt.y * TILE_SIZE;
          ai.path = [];
          ai.invincibleUntil = now + 2200;
          ai.animState = 'walk';
          this.pushFloatingText(ai.x + 8, ai.y - 10, this.lang === 'ko' ? '부활!' : 'REVIVE!', '#4ade80', now);
        }
        continue;
      }

      const targetX = Math.round(raid.gridX + Math.cos(prof.angleOffset) * 2.2);
      const targetY = Math.round(raid.gridY + Math.sin(prof.angleOffset) * 2.2);
      const distToBoss = Math.hypot(ai.gridX - raid.gridX, ai.gridY - raid.gridY);
      if (distToBoss <= 3.1) {
        ai.path = [];
        ai.orientation = raid.x < ai.x ? 'left' : 'right';
        if (now - ai.lastAttackTime >= 1150 + (i % 4) * 110) {
          ai.lastAttackTime = now;
          ai.animState = 'atk';
          ai.animFrame = 0;
          ai.animTimer = 0;
          const aiDmg = randomInt(prof.atkMin, prof.atkMax);
          this.damageWorldRaidBoss(aiDmg, ai.name, false, now);
          if (raid.status !== 'active') return;
        }
      } else {
        const dx = targetX * TILE_SIZE - ai.x;
        const dy = targetY * TILE_SIZE - ai.y;
        const d = Math.hypot(dx, dy);
        if (d > 1) {
          const speedPx = 3.4 * TILE_SIZE * dt;
          const step = Math.min(d, speedPx);
          ai.x += (dx / d) * step;
          ai.y += (dy / d) * step;
          ai.gridX = Math.round(ai.x / TILE_SIZE);
          ai.gridY = Math.round(ai.y / TILE_SIZE);
          ai.orientation = dx < 0 ? 'left' : 'right';
          ai.animState = 'walk';
        }
      }
    }

    // 6. Boss Movement & Multi-Motion State (idle / move / attack)
    const aliveTargets: Array<{ actor: CharacterActor; isPlayer: boolean; dist: number }> = [];
    if (this.worldMode === 'field' && !this.player.isDead) {
      const pDist = Math.hypot(this.player.gridX - raid.gridX, this.player.gridY - raid.gridY);
      if (pDist <= 12) {
        aliveTargets.push({ actor: this.player, isPlayer: true, dist: pDist });
      }
    }
    for (const ai of this.raidAiAllies) {
      if (!ai.isDead) {
        const d = Math.hypot(ai.gridX - raid.gridX, ai.gridY - raid.gridY);
        aliveTargets.push({ actor: ai, isPlayer: false, dist: d });
      }
    }
    aliveTargets.sort((a, b) => a.dist - b.dist);

    // 6a. World Raid Boss Phase 2 Enrage Shift (<50% HP) (AAA-029)
    if (!raid.enraged && raid.hp > 0 && raid.hp <= raid.maxHp * 0.5) {
      raid.enraged = true;
      this.audio.playCombatFoley('boss_roar', 0.88);
      if (this.worldMode === 'field' && Math.hypot(this.player.gridX - raid.gridX, this.player.gridY - raid.gridY) <= 18) {
        this.triggerFieldShake(5.6, 0.34);
        this.pulseFieldHaptic(24);
      }
      this.spawnFieldShockwave(raid.x + 8, raid.y + 4, 48, '#ef4444', 0.46, 3.0);
      this.spawnFieldShockwave(raid.x + 8, raid.y + 4, 30, '#fbbf24', 0.34, 2.2);
      this.spawnFieldSparks(raid.x + 8, raid.y + 4, '#fb923c', 16, 82);
      this.pushFloatingText(
        raid.x + 8,
        raid.y - 34,
        this.lang === 'ko' ? '광폭화! 2페이즈' : 'ENRAGED! PHASE 2',
        '#f87171',
        now,
        true,
      );
    }

    // 6b. World Raid Boss Guard-Break Stun Window (AAA-029)
    const isRaidStaggered = raid.staggerBrokenUntil > now;
    if (!isRaidStaggered && raid.staggerBrokenUntil > 0) {
      raid.staggerBrokenUntil = 0;
      raid.stagger = 0;
    }
    if (isRaidStaggered) {
      raid.animState = 'idle';
      raid.aoeChargingUntil = 0;
      return;
    }

    if (raid.aoeChargingUntil === 0 && aliveTargets.length > 0) {
      const primary = aliveTargets[0];
      raid.orientation = primary.actor.x < raid.x ? 'left' : 'right';
      const distFromSpawn = Math.hypot(raid.gridX - raid.def.spawnX, raid.gridY - raid.def.spawnY);
      if (primary.dist > 2.2 && distFromSpawn < 5.5) {
        const dx = primary.actor.x - raid.x;
        const dy = primary.actor.y - raid.y;
        const d = Math.hypot(dx, dy);
        if (d > 1) {
          const bossSpeedPx = (raid.enraged ? 1.8 : 1.45) * TILE_SIZE * dt;
          raid.x += (dx / d) * Math.min(d, bossSpeedPx);
          raid.y += (dy / d) * Math.min(d, bossSpeedPx);
          raid.gridX = Math.round(raid.x / TILE_SIZE);
          raid.gridY = Math.round(raid.y / TILE_SIZE);
          if (now >= raid.animUntil) {
            raid.animState = 'move';
          }
        }
      } else if (now >= raid.animUntil) {
        raid.animState = 'idle';
      }
    } else if (now >= raid.animUntil && raid.aoeChargingUntil === 0) {
      raid.animState = 'idle';
    }

    // 7. Boss Heavy AoE Telegraph & Slam (5.6s -> 4.2s Enraged, dodgeable for Starlight Counter!)
    const aoeCdMs = raid.enraged ? 4200 : 5600;
    if (raid.aoeChargingUntil === 0 && now - raid.lastAoeAt >= aoeCdMs && aliveTargets.length > 0 && aliveTargets[0].dist <= 6.5) {
      raid.aoeChargingUntil = now + (raid.enraged ? 1300 : 1500);
      raid.aoeCenterX = raid.gridX;
      raid.aoeCenterY = raid.gridY;
      raid.animState = 'attack';
      raid.animUntil = now + 2100;
      this.pushFloatingText(
        raid.x + 8,
        raid.y - 30,
        `${this.lang === 'ko' ? raid.def.aoeNameKo : raid.def.aoeNameEn}!`,
        raid.enraged ? '#f43f5e' : '#fb923c',
        now,
      );
    } else if (raid.aoeChargingUntil > 0 && now >= raid.aoeChargingUntil) {
      raid.aoeChargingUntil = 0;
      raid.lastAoeAt = now;
      raid.animState = 'attack';
      raid.animUntil = now + 700;
      this.audio.playCombatFoley(raid.bossKind === 'iron_golem' ? 'stagger_break' : 'skill_flame', 0.84);
      this.spawnFieldShockwave(raid.x + 8, raid.y + 4, 46, raid.enraged ? '#f43f5e' : '#fb923c', 0.38, 2.8);
      this.spawnFieldSparks(raid.x + 8, raid.y + 4, '#fb923c', 12, 72);
      if (this.worldMode === 'field' && Math.hypot(this.player.gridX - raid.gridX, this.player.gridY - raid.gridY) <= 14) {
        this.triggerFieldShake(4.8, 0.24);
      }
      this.pushPixelFx(
        raid.bossKind === 'flame_dragon' ? 'ignis_flame' : raid.bossKind === 'iron_golem' ? 'grimli_axe' : 'kadan_slash',
        raid.x + 8,
        raid.y + 8,
        650,
        'raid-aoe',
        now,
      );

      const aoeRad = raid.def.aoeRadiusTiles + 0.5;
      for (const t of aliveTargets) {
        const d = Math.hypot(t.actor.gridX - raid.aoeCenterX, t.actor.gridY - raid.aoeCenterY);
        if (d > aoeRad) continue;
        if (t.isPlayer && this.fieldPerfectDodgeUntil > now && now >= this.fieldPerfectDodgeCdUntil) {
          this.triggerRaidPerfectDodge(raid, now);
          continue;
        }
        if (t.actor.invincibleUntil > now) continue;
        if (t.isPlayer) {
          const dmg = Math.max(25, Math.round(this.player.maxHp * 0.72));
          this.applyRaidDamageToPlayer(dmg, now);
        } else {
          const dmg = Math.max(40, Math.round(t.actor.maxHp * (0.68 + Math.random() * 0.45)));
          t.actor.hp = Math.max(0, t.actor.hp - dmg);
          t.actor.hitFlashUntil = now + 180;
          this.pushFloatingText(t.actor.x + 8, t.actor.y - 8, `-${dmg}`, '#f87171', now);
          if (t.actor.hp <= 0) {
            t.actor.isDead = true;
            t.actor.respawnAt = now + 2600 + Math.floor(Math.random() * 1400);
            this.pushFloatingText(t.actor.x + 8, t.actor.y - 16, 'KO', '#ef4444', now);
          }
        }
      }
    }

    // 8. Boss Heavy Cleave (2.2s -> 1.75s Enraged when not charging AoE)
    const cleaveCdMs = raid.enraged ? 1750 : 2200;
    if (raid.aoeChargingUntil === 0 && now - raid.lastCleaveAt >= cleaveCdMs && aliveTargets.length > 0 && aliveTargets[0].dist <= 3.9) {
      raid.lastCleaveAt = now;
      raid.animState = 'attack';
      raid.animUntil = now + 520;
      const cleaveVictims = aliveTargets.filter((t) => t.dist <= 3.9).slice(0, 3);
      for (const t of cleaveVictims) {
        if (t.isPlayer && this.fieldPerfectDodgeUntil > now && now >= this.fieldPerfectDodgeCdUntil) {
          this.triggerRaidPerfectDodge(raid, now);
          continue;
        }
        if (t.actor.invincibleUntil > now) continue;
        if (t.isPlayer) {
          const dmg = Math.max(18, Math.round(this.player.maxHp * 0.42));
          this.applyRaidDamageToPlayer(dmg, now);
        } else {
          const dmg = Math.max(30, Math.round(t.actor.maxHp * 0.48));
          t.actor.hp = Math.max(0, t.actor.hp - dmg);
          t.actor.hitFlashUntil = now + 150;
          if (t.actor.hp <= 0) {
            t.actor.isDead = true;
            t.actor.respawnAt = now + 2400 + Math.floor(Math.random() * 1400);
            this.pushFloatingText(t.actor.x + 8, t.actor.y - 14, 'KO', '#ef4444', now);
          }
        }
      }
    }

    // 9. Player Auto-Attack on World Raid Boss when within attack range
    if (this.worldMode === 'field' && !this.player.isDead && this.activeVehicle === 'none') {
      const pDist = Math.hypot(this.player.gridX - raid.gridX, this.player.gridY - raid.gridY);
      if (pDist <= 4.0) {
        this.performPlayerAttackOnWorldRaid(now);
      } else if (this.autoPlay && pDist <= 14.0 && this.player.path.length === 0) {
        const standPt = this.findNearestWalkableTile(raid.gridX, raid.gridY + 2, [], raid.def.regionId);
        this.player.path = this.findLongPath(standPt.x, standPt.y);
      }
    }

    // 10. Periodic coopNetwork Boss Sync (every 3s when near boss)
    if (this.peers.size > 0 && now - raid.lastSyncBroadcastAt >= 3000) {
      raid.lastSyncBroadcastAt = now;
      this.coop.broadcastRaidBossSync(raid.raidId, raid.hp, raid.maxHp, raid.gridX, raid.gridY);
    }
  }

  private performPlayerAttackOnWorldRaid(now: number): void {
    const raid = this.worldRaid;
    if (!raid || raid.status !== 'active' || this.player.isDead) return;
    const stats = this.getHeroTotalStats(now);
    const intervalMs = Math.max(460, Math.round(780 / Math.max(0.7, stats.attackSpeed)));
    if (now - this.lastRaidPlayerAttackAt < intervalMs) return;
    this.lastRaidPlayerAttackAt = now;

    this.player.orientation = raid.x < this.player.x ? 'left' : 'right';
    this.player.facingLeft = raid.x < this.player.x;
    this.player.animState = 'atk';
    this.player.animFrame = 0;
    this.player.animTimer = 0;
    this.playerInCombatUntil = now + 4500;

    // 3-Hit Combo Finisher cadence on World Raid Boss
    if (now > this.fieldRaidComboResetAt) {
      this.fieldRaidComboStep = 0;
    }
    const isFinisher = this.fieldRaidComboStep === 2;
    this.fieldRaidComboStep = (this.fieldRaidComboStep + 1) % 3;
    this.fieldRaidComboResetAt = now + 2800;

    const isCrit = Math.random() * 100 < stats.critChance + (isFinisher ? 18 : 0);
    const rawBase = Math.max(110, Math.min(380, Math.round(stats.attackPower * 3.2)));
    const baseDmg = isFinisher ? Math.round(rawBase * 1.38) : rawBase;
    const dmg = isCrit ? Math.round(baseDmg * (stats.critDamage / 100)) : baseDmg;
    this.damageWorldRaidBoss(dmg, this.player.name, true, now, isCrit);
    if (isFinisher) {
      this.triggerFieldHitstop(0.032, 180);
      this.triggerFieldCamKick(raid.x - this.player.x, raid.y - this.player.y, 5.6);
      this.triggerFieldShake(4.4, 0.18);
      this.fieldCritFlash = Math.max(this.fieldCritFlash, 0.64);
      this.spawnFieldShockwave(raid.x + 8, raid.y + 4, 34, '#fde047', 0.34, 2.6);
      this.spawnFieldShockwave(raid.x + 8, raid.y + 4, 22, '#f43f5e', 0.26, 2.0);
      this.spawnFieldSparks(raid.x + 8, raid.y + 4, '#fde047', 12, 74);
      this.pulseFieldHaptic(14);
      this.pushFloatingText(
        raid.x + 8,
        raid.y - 34,
        this.lang === 'ko' ? '3타 강타!' : 'FINISHER!',
        '#fde047',
        now,
        true,
      );
    }
    this.coop.broadcastRaidBossHit(raid.raidId, dmg, raid.hp, this.player.name);
  }

  private triggerRaidPerfectDodge(
    raid: NonNullable<BrowserQuestEngine['worldRaid']>,
    now: number,
  ): void {
    this.fieldPerfectDodgeCdUntil = now + 1800;
    this.fieldPerfectDodgeUntil = 0;
    this.fieldRaidCounterBuffUntil = now + 4500;
    this.player.invincibleUntil = Math.max(this.player.invincibleUntil, now + 650);
    this.lastDashAt = Math.max(0, this.lastDashAt - 1200);
    this.audio.playCombatFoley('parry', 1.12);
    this.triggerFieldHitstop(0.036, 180);
    this.spawnFieldShockwave(this.player.x + 8, this.player.y + 8, 28, '#fde047', 0.34, 2.4);
    this.spawnFieldSparks(this.player.x + 8, this.player.y + 8, '#fef08a', 12, 64);
    this.pulseFieldHaptic(18);
    this.pushFloatingText(
      this.player.x + 8,
      this.player.y - 18,
      this.lang === 'ko' ? '저스트 회피! 반격 +40%' : 'PERFECT DODGE! COUNTER +40%',
      '#fde047',
      now,
      true,
    );
    const stats = this.getHeroTotalStats(now);
    const counterDmg = Math.max(260, Math.min(820, Math.round(stats.attackPower * 5.4)));
    this.damageWorldRaidBoss(counterDmg, this.player.name, true, now, true, 28);
    this.coop.broadcastRaidBossHit(raid.raidId, counterDmg, raid.hp, this.player.name);
  }

  private damageWorldRaidBoss(
    damage: number,
    attackerName: string,
    isLocalPlayer: boolean,
    now: number,
    isCrit = false,
    staggerPower = 8,
  ): void {
    const raid = this.worldRaid;
    if (!raid || raid.status !== 'active') return;
    const isStaggered = raid.staggerBrokenUntil > now;
    const hasCounterSurge = isLocalPlayer && this.fieldRaidCounterBuffUntil > now;
    const dmgMult = (isStaggered ? 1.35 : 1) * (hasCounterSurge ? 1.4 : 1);
    const amt = Math.max(1, Math.round(damage * dmgMult));
    raid.hp = Math.max(0, raid.hp - amt);
    raid.hitFlashUntil = now + 130;
    if (isLocalPlayer) {
      raid.playerContributed = true;
      raid.playerDamageDealt += amt;
      this.audio.playCombatFoley(isCrit ? 'crit' : 'hit', isStaggered ? 1.04 : 0.88);
      this.triggerFieldCamKick(raid.x - this.player.x, raid.y - this.player.y, isCrit ? 4.8 : 2.2);
      this.triggerFieldShake(isCrit ? 3.2 : 1.4, isCrit ? 0.14 : 0.08);
      this.spawnFieldSparks(raid.x + 8, raid.y + 4, isCrit || isStaggered ? '#fde047' : '#f8fafc', isCrit ? 9 : 5, isCrit ? 62 : 42);
      if (isCrit) {
        this.triggerFieldHitstop(0.024, 220);
        this.fieldCritFlash = Math.max(this.fieldCritFlash, 0.52);
        this.spawnFieldShockwave(raid.x + 8, raid.y + 4, 26, '#fde047', 0.28, 2.2);
        this.pulseFieldHaptic(10);
      }
      // World Raid Boss Stagger & Guard-Break accumulation (AAA-029)
      if (raid.hp > 0 && !isStaggered && staggerPower > 0) {
        raid.stagger = Math.min(raid.maxStagger, raid.stagger + staggerPower * (isCrit ? 1.35 : 1));
        if (raid.stagger >= raid.maxStagger) {
          raid.stagger = raid.maxStagger;
          raid.staggerBrokenUntil = now + 3600;
          raid.aoeChargingUntil = 0;
          this.audio.playCombatFoley('stagger_break', 1.0);
          this.triggerFieldHitstop(0.06, 0);
          this.triggerFieldShake(6.2, 0.3);
          this.pulseFieldHaptic(28);
          this.spawnFieldShockwave(raid.x + 8, raid.y + 4, 52, '#fde047', 0.44, 3.0);
          this.spawnFieldShockwave(raid.x + 8, raid.y + 4, 32, '#faf7f0', 0.34, 2.4);
          this.spawnFieldSparks(raid.x + 8, raid.y + 4, '#fde047', 16, 78);
          this.pushFloatingText(
            raid.x + 8,
            raid.y - 34,
            this.lang === 'ko' ? '보스 무력화! 피해 +35%' : 'GUARD BREAK! +35% DMG',
            '#fde047',
            now,
            true,
          );
        }
      }
    }
    const jitterX = (Math.random() - 0.5) * 24;
    const jitterY = (Math.random() - 0.5) * 14;
    if (isLocalPlayer || Math.random() < 0.45) {
      this.pushFloatingText(
        raid.x + 8 + jitterX,
        raid.y - 18 + jitterY,
        isCrit ? `★-${amt}` : `-${amt}`,
        isLocalPlayer ? (isStaggered ? '#fbbf24' : isCrit ? '#fde047' : '#ffffff') : '#c4b5fd',
        now,
        isCrit || isStaggered,
      );
    }
    if (raid.hp <= 0) {
      this.handleWorldRaidDefeated(attackerName, now);
    }
  }

  private applyRaidDamageToPlayer(dmg: number, now: number): void {
    if (this.player.isDead || this.player.invincibleUntil > now) return;
    const resInfo = this.getReincarnationResistanceSummary();
    const scaledDmg =
      resInfo.reincarnation > 0 || resInfo.effectiveRes !== 0
        ? Math.max(1, Math.round(dmg * resInfo.damageMult))
        : dmg;
    this.player.hp = Math.max(0, this.player.hp - scaledDmg);
    this.save.hp = this.player.hp;
    this.save.totalDamageTaken += scaledDmg;
    this.player.hitFlashUntil = now + 220;
    this.playerInCombatUntil = now + 5000;
    this.audio.playCombatFoley('hurt');
    this.fieldDamageFlash = Math.min(1, this.fieldDamageFlash + 0.78);
    this.triggerFieldShake(3.6, 0.16);
    if (this.worldRaid) {
      this.triggerFieldCamKick(this.player.x - this.worldRaid.x, this.player.y - this.worldRaid.y, 5.2);
    } else {
      this.triggerFieldCamKick(0, 4, 4.2);
    }
    this.spawnFieldSparks(this.player.x + 8, this.player.y + 8, '#f43f5e', 7, 48);
    this.pulseFieldHaptic(16);
    this.pushFloatingText(this.player.x + 8, this.player.y - 12, `-${scaledDmg}`, '#f43f5e', now);
    if (this.player.hp <= 0) {
      this.handleRaidPlayerDeath(now);
    }
  }

  private handleRaidPlayerDeath(now: number): void {
    this.player.isDead = true;
    this.player.hp = 0;
    this.player.path = [];
    this.player.targetId = null;
    this.player.animState = 'idle';
    this.save.hp = 0;
    this.raidAutoRespawnAt = now + 2400;
    this.audio.play('death');
    this.showToast(
      this.lang === 'ko'
        ? '거대 보스의 일격에 쓰러졌습니다! 2.4초 후 레이드 전장으로 즉시 부활합니다!'
        : 'Slain by the Giant Raid Boss! Rapid raid respawn in 2.4s!',
    );
    this.emitHud();
  }

  public respawnPlayerInRaid(now = Date.now()): void {
    const raid = this.worldRaid;
    this.raidAutoRespawnAt = 0;
    this.player.isDead = false;
    this.player.isDyingAnim = false;
    this.player.hp = this.player.maxHp;
    this.mp = this.maxMp;
    this.save.hp = this.player.hp;
    this.save.totalRevives += 1;
    this.player.invincibleUntil = now + 3000;
    if (raid && raid.status === 'active') {
      const ang = Math.random() * Math.PI * 2;
      const rx = Math.round(raid.gridX + Math.cos(ang) * 6.0);
      const ry = Math.round(raid.gridY + Math.sin(ang) * 6.0);
      const pt = this.findNearestWalkableTile(rx, ry, [], raid.def.regionId);
      this.player.gridX = pt.x;
      this.player.gridY = pt.y;
      this.player.x = pt.x * TILE_SIZE;
      this.player.y = pt.y * TILE_SIZE;
    }
    this.player.path = [];
    this.player.targetId = null;
    this.resetTrailAroundPlayer();
    this.audio.play('revive');
    this.centerCameraImmediate();
    this.pushFloatingText(
      this.player.x + 8,
      this.player.y - 16,
      this.lang === 'ko' ? '레이드 부활!' : 'RAID REVIVE!',
      '#4ade80',
      now,
    );
    this.persistSave(true);
    this.emitHud();
  }

  private grantPostRaidGraceWindow(now: number): void {
    this.player.invincibleUntil = Math.max(this.player.invincibleUntil, now + 3500);
    this.fieldEncounterCooldownUntil = Math.max(this.fieldEncounterCooldownUntil, now + 3500);
    this.lastArenaTriggerAt = now;
    this.pendingArenaRequest = null;
  }

  private handleWorldRaidDefeated(slayerName: string, now: number): void {
    const raid = this.worldRaid;
    if (!raid || raid.status !== 'active') return;
    raid.status = 'defeated';
    raid.hp = 0;
    this.audio.playCombatFoley('kill', 0.85);
    this.triggerFieldHitstop(0.06, 0);
    this.triggerFieldShake(7.5, 0.34, true);
    this.spawnFieldShockwave(raid.x + 8, raid.y + 4, 58, '#fde047', 0.54, 3.0);
    this.spawnFieldShockwave(raid.x + 8, raid.y + 4, 38, '#f43f5e', 0.4, 2.4);
    this.spawnFieldSparks(raid.x + 8, raid.y + 4, '#fde047', 20, 82);
    this.pulseFieldHaptic(28);
    this.raidAutoHuntLocked = false;
    this.completedRaidIds.add(raid.raidId);
    this.raidAiAllies = [];
    this.raidAutoRespawnAt = 0;
    if (this.player.isDead) {
      this.respawnPlayerInRaid(now);
    }
    this.grantPostRaidGraceWindow(now);

    const bossName = this.lang === 'ko' ? raid.def.nameKo : raid.def.nameEn;
    const msg = getQuestStrings(this.lang).worldRaidDefeatedToast.replace('{name}', bossName);
    this.showToast(msg);
    this.chatMessages = [
      ...this.chatMessages.slice(-99),
      {
        id: this.nextId('raid-win'),
        senderId: 'system_raid',
        senderName: this.lang === 'ko' ? '월드 레이드' : 'WORLD RAID',
        text:
          this.lang === 'ko'
            ? `[${bossName}] 토벌 완료! (막타: ${slayerName})`
            : `[${bossName}] SLAIN! (Final blow: ${slayerName})`,
        timestamp: now,
        kind: 'raid',
      },
    ];

    // Reward any player who landed at least 1 hit with Diablo-style massive Mythic/Legendary drop burst!
    if (raid.playerContributed) {
      const prevRaidTier = getRaidSlayerSummary(this.save.worldRaidKills).activeTier;
      this.save.worldRaidKills = (this.save.worldRaidKills || 0) + 1;
      const nextRaidSummary = getRaidSlayerSummary(this.save.worldRaidKills);
      const nextRaidTier = nextRaidSummary.activeTier;
      if (nextRaidTier && (!prevRaidTier || nextRaidTier.minKills > prevRaidTier.minKills)) {
        const atkPct = Math.round((nextRaidTier.atkMult - 1) * 100);
        const hpPct = Math.round((nextRaidTier.hpMult - 1) * 100);
        const tierMsg =
          this.lang === 'ko'
            ? `레이드 토벌 훈장 각성: [${nextRaidTier.nameKo}] (영구 ATK +${atkPct}% · HP +${hpPct}% · MF +${nextRaidTier.magicFindBonus}%)`
            : `Raid Slayer Mastery Unlocked: [${nextRaidTier.nameEn}] (Permanent ATK +${atkPct}% · HP +${hpPct}% · MF +${nextRaidTier.magicFindBonus}%)`;
        this.showToast(tierMsg);
        this.chatMessages = [
          ...this.chatMessages.slice(-99),
          {
            id: this.nextId('raid-mastery'),
            senderId: 'system_raid',
            senderName: this.lang === 'ko' ? '토벌 훈장' : 'RAID MASTERY',
            text: tierMsg,
            timestamp: now,
            kind: 'raid',
          },
        ];
      }
      const stats = this.getHeroTotalStats(now);
      const diaState = getDiaRpgState();
      const reinc = diaState.profile.reincarnation || this.save.reincarnation || 0;
      const raidMlvl = computeAuthenticD2Mlvl(this.currentStageDef.episode || 1, reinc);
      const gold = Math.round((650 + (this.save.level || 1) * 30) * (0.9 + Math.random() * 0.25));
      this.save.gold = (this.save.gold || 0) + gold;

      const d2Drops = rollD2MonsterDrops({
        mlvl: raidMlvl,
        archetype: 'act_boss',
        playersCount: diaState.profile.playersCount,
        magicFind: diaState.derived.magicFind + stats.magicFind,
        reincarnation: reinc,
      });
      let hasTopDrop = false;
      d2Drops.forEach((d2, idx) => {
        collectDiaDropPayload(d2, false);
        const rar = d2.item?.rarity;
        if (rar === 'unique' || rar === 'runeword' || rar === 'set' || d2.kind === 'rune') {
          hasTopDrop = true;
        }
        this.pushFloatingText(
          raid.x + 8 + idx * 10,
          raid.y - 34 - idx * 14,
          this.lang === 'ko' ? d2.labelKo : d2.labelEn,
          d2.groundColor || '#fde047',
          now,
        );
      });

      this.audio.playDiabloDrop(hasTopDrop ? 'mythic' : 'legendary');
      this.pushFloatingText(raid.x + 8, raid.y - 24, `+${gold}G`, '#fde047', now);
      this.save.totalKills += 1;
      this.persistSave(true);
    }

    this.emitHud();
  }

  private collectRaidGroundDrop(
    drop: { id: string; item: QuestEquipItem; gridX: number; gridY: number; collected: boolean },
    now: number,
  ): void {
    if (drop.collected) return;
    drop.collected = true;
    if (!this.save.inventory) this.save.inventory = [];
    if (this.save.inventory.length < 120) {
      this.save.inventory.unshift(drop.item);
    } else {
      this.save.inventory[this.save.inventory.length - 1] = drop.item;
    }
    const isMythic = drop.item.rarity === 'mythic';
    const isLegendary = drop.item.rarity === 'legendary';
    this.audio.play(isMythic || isLegendary ? 'achievement' : 'loot');
    this.pushFloatingText(
      drop.gridX * TILE_SIZE + 8,
      drop.gridY * TILE_SIZE - 14,
      `${isMythic ? (this.lang === 'ko' ? '★신화★ ' : '★MYTHIC★ ') : isLegendary ? (this.lang === 'ko' ? '◆전설◆ ' : '◆LEGENDARY◆ ') : ''}${this.lang === 'ko' ? drop.item.nameKo : drop.item.nameEn}`,
      isMythic ? '#fb7185' : isLegendary ? '#fb923c' : '#fde047',
      now,
    );
    this.persistSave(true);
    this.emitHud();
  }

  public collectAllPendingRaidDrops(now = Date.now()): number {
    let count = 0;
    for (const drop of this.raidGroundDrops) {
      if (!drop.collected) {
        this.collectRaidGroundDrop(drop, now);
        count += 1;
      }
    }
    this.raidGroundDrops = [];
    return count;
  }

  public jumpToWorldRaid(): boolean {
    const raid = this.worldRaid;
    if (!raid || raid.status !== 'active') return false;
    const curLv = Math.max(1, this.save.level || 1);
    if (curLv < 10) {
      this.showToast(
        this.lang === 'ko'
          ? `월드 레이드는 레벨 10부터 참가할 수 있습니다! (현재 Lv.${curLv})`
          : `World Raid unlocks at Lv.10! (Current: Lv.${curLv})`,
      );
      return false;
    }
    void ensureWorldRaidAssetsLoaded(this.assets, raid.bossKind);
    const now = Date.now();
    this.started = true;
    this.worldMode = 'field';
    this.width = this.worldWidth;
    this.height = this.worldHeight;
    this.activeVehicle = 'none';
    this.activeNpcId = null;
    this.activeChoice = null;
    this.pendingArenaRequest = null;
    this.fieldEncounterCooldownUntil = now + 8000;

    if (this.player.isDead) {
      this.player.isDead = false;
      this.player.hp = this.player.maxHp;
      this.mp = this.maxMp;
      this.raidAutoRespawnAt = 0;
    }

    if (
      !Number.isFinite(raid.gridX) ||
      !Number.isFinite(raid.gridY) ||
      Math.hypot(raid.gridX - raid.def.spawnX, raid.gridY - raid.def.spawnY) > 14
    ) {
      const resetPt = this.findNearestWalkableTile(raid.def.spawnX, raid.def.spawnY, [], raid.def.regionId);
      raid.gridX = resetPt.x;
      raid.gridY = resetPt.y;
      raid.x = resetPt.x * TILE_SIZE;
      raid.y = resetPt.y * TILE_SIZE;
      raid.aoeCenterX = resetPt.x;
      raid.aoeCenterY = resetPt.y;
    }

    const pt = this.findNearestWalkableTile(raid.gridX, raid.gridY + 5, [], raid.def.regionId);
    this.player.gridX = pt.x;
    this.player.gridY = pt.y;
    this.player.x = pt.x * TILE_SIZE;
    this.player.y = pt.y * TILE_SIZE;
    this.player.path = [];
    this.player.targetId = raid.raidId;
    this.raidAutoHuntLocked = true;
    this.pendingAutoReturnToEpisodeAfterWorldEvent = true;
    this.player.invincibleUntil = now + 2600;
    this.resetTrailAroundPlayer();
    this.updateCurrentRegion();
    this.centerCameraImmediate();
    this.audio.play('teleport');
    const bossName = this.lang === 'ko' ? raid.def.nameKo : raid.def.nameEn;
    this.showToast(
      this.lang === 'ko'
        ? `[${bossName}] 레이드 전장으로 즉시 이동했습니다!`
        : `Teleported to [${bossName}] World Raid Field!`,
    );
    this.broadcastSelfState(true);
    this.emitHud();
    return true;
  }

  private handleRemoteRaidBossHit(
    raidId: string,
    damage: number,
    bossHp: number,
    attackerName: string,
  ): void {
    const raid = this.worldRaid;
    if (!raid || raid.status !== 'active' || raid.raidId !== raidId) return;
    const now = Date.now();
    raid.hp = Math.max(0, Math.min(raid.hp - Math.max(1, damage), bossHp));
    raid.hitFlashUntil = now + 120;
    this.pushFloatingText(
      raid.x + 8 + (Math.random() - 0.5) * 20,
      raid.y - 20,
      `-${Math.round(damage)}`,
      '#38bdf8',
      now,
    );
    if (raid.hp <= 0) {
      this.handleWorldRaidDefeated(attackerName, now);
    }
  }

  private handleRemoteRaidBossSync(raidId: string, bossHp: number, x: number, y: number): void {
    const raid = this.worldRaid;
    if (!raid || raid.status !== 'active' || raid.raidId !== raidId) return;
    if (bossHp < raid.hp) {
      raid.hp = Math.max(0, bossHp);
      if (raid.hp <= 0) {
        this.handleWorldRaidDefeated(this.lang === 'ko' ? '협동 용사' : 'Co-op Hero', Date.now());
      }
    }
    if (Math.hypot(x - raid.gridX, y - raid.gridY) <= 10) {
      raid.gridX = x;
      raid.gridY = y;
      raid.x = x * TILE_SIZE;
      raid.y = y * TILE_SIZE;
    }
  }

  public getWorldRaidHudSummary(): WorldRaidHudSummary | null {
    const raid = this.worldRaid;
    if (!raid || raid.status !== 'active') return null;
    const now = Date.now();
    const aiAliveCount = this.raidAiAllies.filter((a) => !a.isDead).length;
    const onlineNearby = Array.from(this.peers.values()).filter(
      (p) => Math.hypot(p.gridX - raid.gridX, p.gridY - raid.gridY) <= 18,
    ).length;
    const playerNearBoss =
      this.worldMode === 'field' &&
      Math.hypot(this.player.gridX - raid.gridX, this.player.gridY - raid.gridY) <= 16;

    return {
      raidId: raid.raidId,
      bossKind: raid.bossKind,
      nameKo: raid.def.nameKo,
      nameEn: raid.def.nameEn,
      titleKo: raid.def.titleKo,
      titleEn: raid.def.titleEn,
      regionId: raid.def.regionId,
      regionNameKo: raid.def.regionNameKo,
      regionNameEn: raid.def.regionNameEn,
      hp: Math.max(0, Math.round(raid.hp)),
      maxHp: raid.maxHp,
      remainingSec: Math.max(0, Math.ceil((raid.endsAt - now) / 1000)),
      totalDurationSec: Math.round(WORLD_RAID_DURATION_MS / 1000),
      bossX: raid.gridX,
      bossY: raid.gridY,
      participantCount: this.raidAiAllies.length + onlineNearby + (playerNearBoss ? 1 : 0),
      aiAliveCount,
      aiTotalCount: this.raidAiAllies.length,
      playerContributed: raid.playerContributed,
      playerDamageDealt: raid.playerDamageDealt,
      playerNearBoss,
      isAoeCharging: raid.aoeChargingUntil > now,
      aoeNameKo: raid.def.aoeNameKo,
      aoeNameEn: raid.def.aoeNameEn,
      status: raid.status,
      nextSpawnInSec: Math.max(0, Math.ceil((getWorldRaidSchedule(now).nextStartsAt - now) / 1000)),
      pendingGroundLootCount: this.raidGroundDrops.filter((d) => !d.collected).length,
    };
  }

  /** Deterministic debug/E2E helper to spawn any of the 3 giant world raid bosses immediately */
  public forceSpawnWorldRaid(kind: WorldRaidBossKind = 'flame_dragon'): WorldRaidHudSummary | null {
    const now = Date.now();
    const def = WORLD_RAID_BOSS_DEFS[kind] || WORLD_RAID_BOSS_DEFS.flame_dragon;
    const slot: WorldRaidScheduleSlot = {
      raidId: `wraid_forced_${kind}_${now}`,
      slotIndex: Math.floor(now / 600000),
      bossKind: def.kind,
      bossDef: def,
      startsAt: now,
      endsAt: now + WORLD_RAID_DURATION_MS,
      isActive: true,
      remainingMs: WORLD_RAID_DURATION_MS,
      nextStartsAt: now + 600000,
      nextBossKind: def.kind,
    };
    this.spawnWorldRaidFromSlot(slot, now, true);
    return this.getWorldRaidHudSummary();
  }

  /** Deterministic debug/E2E helper to deal player damage to active world raid boss */
  public debugDamageWorldRaid(amount: number): WorldRaidHudSummary | null {
    const now = Date.now();
    this.damageWorldRaidBoss(amount, this.player.name, true, now, true);
    this.emitHud();
    return this.getWorldRaidHudSummary();
  }

  /** Deterministic debug/E2E helper to trigger 5-minute boss escape */
  public debugExpireWorldRaid(): void {
    if (!this.worldRaid || this.worldRaid.status !== 'active') return;
    this.worldRaid.endsAt = Date.now() - 1000;
    this.updateWorldRaid(0.016, Date.now());
  }

  /** Deterministic debug/E2E helper to test rapid raid death & respawn */
  public debugKillPlayerInRaid(): void {
    if (!this.worldRaid || this.worldRaid.status !== 'active') return;
    this.player.invincibleUntil = 0;
    this.applyRaidDamageToPlayer(this.player.maxHp + 999, Date.now());
  }

  private stepActorToward(
    actor: CharacterActor,
    goalX: number,
    goalY: number,
    speedTilesPerSec: number,
    dt: number,
  ): void {
    if (actor.path.length === 0 || Math.random() < 0.05) {
      actor.path = findGridPath(
        this.width,
        this.height,
        (x, y) => !this.isWalkable(x, y),
        actor.gridX,
        actor.gridY,
        goalX,
        goalY,
        160,
      );
    }
    if (actor.path.length > 0) {
      this.followGridPath(actor, speedTilesPerSec, dt);
    }
  }

  private followGridPath(actor: CharacterActor, speedTilesPerSec: number, dt: number): void {
    const next = actor.path[0];
    if (!next) return;
    const tx = next.x * TILE_SIZE;
    const ty = next.y * TILE_SIZE;
    const dx = tx - actor.x;
    const dy = ty - actor.y;
    const dist = Math.hypot(dx, dy);
    const step = speedTilesPerSec * TILE_SIZE * dt;

    if (dist <= step) {
      actor.x = tx;
      actor.y = ty;
      actor.gridX = next.x;
      actor.gridY = next.y;
      actor.path.shift();
    } else {
      actor.x += (dx / dist) * step;
      actor.y += (dy / dist) * step;
      actor.gridX = Math.round(actor.x / TILE_SIZE);
      actor.gridY = Math.round(actor.y / TILE_SIZE);
      updateActorFacingFromDelta(actor, dx, dy);
    }
    if (actor.animState !== 'atk') {
      actor.animState = 'walk';
    }
  }

  private advanceActorAnimation(actor: CharacterActor | CompanionActor, dtMs: number): void {
    if ('isDead' in actor && actor.isDead && !actor.isDyingAnim) return;
    if ('isDyingAnim' in actor && actor.isDyingAnim) {
      actor.dyingAnimTimer = (actor.dyingAnimTimer || 0) + dtMs;
      if (actor.dyingAnimTimer >= 600) {
        actor.isDyingAnim = false;
      }
      return;
    }

    const artId = 'artId' in actor ? actor.artId : undefined;
    const artKey = artId ?? actor.spriteId;
    const smeta = this.assets.sheetsMeta[artKey];
    const spriteMeta = this.assets.sprites[actor.spriteId];
    if (!spriteMeta && !smeta) return;
    const animName = this.getAnimName(actor);
    const animMeta = spriteMeta
      ? spriteMeta.animations[animName] || spriteMeta.animations.idle_down
      : undefined;
    const animLength = smeta
      ? actor.animState === 'atk'
        ? Math.max(1, smeta.atkFrames)
        : actor.animState === 'walk'
          ? Math.max(1, smeta.walkFrames)
          : Math.max(1, smeta.idleFrames)
      : animMeta?.length ?? 2;

    const highFps = Boolean(smeta && (smeta.walkFrames >= 6 || smeta.atkFrames >= 6 || smeta.idleFrames >= 6));
    const speedMs =
      actor.animState === 'atk'
        ? highFps
          ? 58
          : 160
        : actor.animState === 'walk'
          ? highFps
            ? 75
            : 120
          : highFps
            ? 165
            : 320;
    actor.animTimer += dtMs;
    if (actor.animTimer >= speedMs) {
      actor.animTimer = 0;
      actor.animFrame += 1;
      if (actor.animFrame >= animLength) {
        actor.animFrame = 0;
        if (actor.animState === 'atk') {
          actor.animState = 'idle';
        }
      }
    }
  }

  private updateAnimations(dt: number): void {
    const dtMs = dt * 1000;
    this.advanceActorAnimation(this.player, dtMs);
    for (const actor of this.companions) this.advanceActorAnimation(actor, dtMs);
    for (const actor of this.peers.values()) this.advanceActorAnimation(actor, dtMs);
    for (const actor of this.aiPlayers) this.advanceActorAnimation(actor, dtMs);
    for (const actor of this.npcs) this.advanceActorAnimation(actor, dtMs);
    for (let i = 0; i < this.questMobs.length; i++) this.advanceActorAnimation(this.questMobs[i], dtMs);
    for (let i = 0; i < this.eliteMobs.length; i++) this.advanceActorAnimation(this.eliteMobs[i], dtMs);
    for (let i = 0; i < this.roamingMobs.length; i++) this.advanceActorAnimation(this.roamingMobs[i], dtMs);
  }

  private getAnimName(actor: { orientation: Orientation; animState: string; spriteId: string }): string {
    const dir = actor.orientation === 'left' ? 'right' : actor.orientation;
    const prefix = actor.animState;
    const candidate = `${prefix}_${dir}`;
    const spriteMeta = this.assets.sprites[actor.spriteId];
    if (spriteMeta?.animations[candidate]) return candidate;
    if (spriteMeta?.animations[`idle_${dir}`]) return `idle_${dir}`;
    return 'idle_down';
  }

  // =========================================================================
  // Pixel Canvas Renderer (Open-World Tiles + Gates + Companions + Skill VFX + Guidance)
  // =========================================================================

  private getTintedTileOrImg(
    cacheKey: string,
    img: QuestImageSource,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    mode: 'snow' | 'swamp',
  ): HTMLCanvasElement {
    const fullKey = `${cacheKey}:${mode}`;
    const existing = this.tintedCache.get(fullKey);
    if (existing) return existing;
    const c = document.createElement('canvas');
    c.width = sw;
    c.height = sh;
    const tctx = c.getContext('2d');
    if (tctx) {
      tctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      tctx.globalCompositeOperation = 'source-atop';
      if (mode === 'snow') {
        tctx.fillStyle = 'rgba(235, 247, 255, 0.24)';
        tctx.fillRect(0, 0, sw, sh);
      } else {
        tctx.fillStyle = 'rgba(10, 12, 20, 0.78)';
        tctx.fillRect(0, 0, sw, sh);
      }
    }
    this.tintedCache.set(fullKey, c);
    return c;
  }

  private drawPalaceOrCastleTile(
    ctx: CanvasRenderingContext2D,
    kind: string,
    gx: number,
    gy: number,
    tilePx: number,
    time: number,
    palaceCells: Record<string, string>,
  ): void {
    const px = gx * tilePx;
    const py = gy * tilePx;
    const u = tilePx / 16;
    const isAlt = (gx + gy) % 2 === 0;
    const cellKey = (x: number, y: number) => `${y * this.width + x}`;

    if (kind === 'r6_floor') {
      ctx.fillStyle = isAlt ? '#451424' : '#581b2e';
      ctx.fillRect(px, py, Math.ceil(tilePx), Math.ceil(tilePx));
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.18)';
      ctx.lineWidth = Math.max(1, u * 0.6);
      ctx.strokeRect(px + 0.5, py + 0.5, tilePx - 1, tilePx - 1);
      return;
    }

    if (kind === 'r6_carpet') {
      ctx.fillStyle = isAlt ? '#991b33' : '#88132b';
      ctx.fillRect(px, py, Math.ceil(tilePx), Math.ceil(tilePx));
      // Gold trim only along outer carpet borders
      ctx.fillStyle = '#eab308';
      const isCarpet = (x: number, y: number) => palaceCells[cellKey(x, y)] === 'r6_carpet';
      if (!isCarpet(gx, gy - 1)) ctx.fillRect(px, py + u, tilePx, Math.max(1.5, u * 1.4));
      if (!isCarpet(gx, gy + 1)) ctx.fillRect(px, py + tilePx - 2.4 * u, tilePx, Math.max(1.5, u * 1.4));
      if (!isCarpet(gx - 1, gy)) ctx.fillRect(px + u, py, Math.max(1.5, u * 1.4), tilePx);
      if (!isCarpet(gx + 1, gy)) ctx.fillRect(px + tilePx - 2.4 * u, py, Math.max(1.5, u * 1.4), tilePx);
      // Subtle diamond motif
      ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
      ctx.beginPath();
      ctx.moveTo(px + 8 * u, py + 4 * u);
      ctx.lineTo(px + 12 * u, py + 8 * u);
      ctx.lineTo(px + 8 * u, py + 12 * u);
      ctx.lineTo(px + 4 * u, py + 8 * u);
      ctx.closePath();
      ctx.fill();
      return;
    }

    if (kind === 'r6_wall') {
      ctx.fillStyle = '#290b17';
      ctx.fillRect(px, py, Math.ceil(tilePx), Math.ceil(tilePx));
      ctx.fillStyle = '#5c182d';
      ctx.fillRect(px + u, py + u, tilePx - 2 * u, tilePx - 5 * u);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(px, py + 11 * u, tilePx, Math.max(1.5, 1.5 * u));
      return;
    }

    if (kind === 'r6_window') {
      ctx.fillStyle = '#290b17';
      ctx.fillRect(px, py, Math.ceil(tilePx), Math.ceil(tilePx));
      const pulse = 0.78 + 0.22 * Math.sin(time / 500 + gx);
      ctx.fillStyle = `rgba(244, 63, 94, ${pulse.toFixed(2)})`;
      ctx.fillRect(px + 2 * u, py + 1.5 * u, 12 * u, 12 * u);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.7)';
      ctx.fillRect(px + 5 * u, py + 3.5 * u, 6 * u, 6 * u);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = Math.max(1.5, u * 1.1);
      ctx.strokeRect(px + 2 * u, py + 1.5 * u, 12 * u, 12 * u);
      return;
    }

    if (kind === 'r6_pillar') {
      ctx.fillStyle = '#451424';
      ctx.fillRect(px, py, Math.ceil(tilePx), Math.ceil(tilePx));
      ctx.fillStyle = 'rgba(12, 4, 10, 0.45)';
      ctx.fillRect(px + 2 * u, py + 12 * u, 12 * u, 4 * u);
      ctx.fillStyle = '#d6c3a5';
      ctx.fillRect(px + 2.5 * u, py + 2 * u, 11 * u, 11 * u);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(px + 1.5 * u, py + u, 13 * u, 2.5 * u);
      ctx.fillRect(px + 2 * u, py + 11.5 * u, 12 * u, 2.5 * u);
      return;
    }

    if (kind === 'r6_brazier') {
      ctx.fillStyle = '#451424';
      ctx.fillRect(px, py, Math.ceil(tilePx), Math.ceil(tilePx));
      const fl = 0.8 + 0.2 * Math.sin(time / 140 + gx * 2 + gy);
      ctx.fillStyle = '#442818';
      ctx.fillRect(px + 4 * u, py + 8 * u, 8 * u, 6 * u);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(px + 3 * u, py + 7 * u, 10 * u, 2.5 * u);
      ctx.fillStyle = `rgba(251, 113, 133, ${fl.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(px + 8 * u, py + 5 * u, 4.5 * u * fl, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(px + 8 * u, py + 5.5 * u, 2.4 * u, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (kind === 'r8_floor') {
      ctx.fillStyle = isAlt ? '#0c0814' : '#120c1d';
      ctx.fillRect(px, py, Math.ceil(tilePx), Math.ceil(tilePx));
      ctx.strokeStyle = 'rgba(139, 92, 246, 0.12)';
      ctx.lineWidth = Math.max(1, u * 0.6);
      ctx.strokeRect(px + 0.5, py + 0.5, tilePx - 1, tilePx - 1);
      return;
    }

    if (kind === 'r8_carpet' || kind === 'r8_throne') {
      ctx.fillStyle = kind === 'r8_throne' ? (isAlt ? '#2d0511' : '#3a0716') : isAlt ? '#3f0512' : '#31040e';
      ctx.fillRect(px, py, Math.ceil(tilePx), Math.ceil(tilePx));
      ctx.fillStyle = '#b8942a';
      const isSame = (x: number, y: number) => {
        const k = palaceCells[cellKey(x, y)];
        return k === 'r8_carpet' || k === 'r8_throne';
      };
      if (!isSame(gx, gy - 1)) ctx.fillRect(px, py + u, tilePx, Math.max(1.5, u * 1.3));
      if (!isSame(gx, gy + 1)) ctx.fillRect(px, py + tilePx - 2.3 * u, tilePx, Math.max(1.5, u * 1.3));
      if (!isSame(gx - 1, gy)) ctx.fillRect(px + u, py, Math.max(1.5, u * 1.3), tilePx);
      if (!isSame(gx + 1, gy)) ctx.fillRect(px + tilePx - 2.3 * u, py, Math.max(1.5, u * 1.3), tilePx);
      return;
    }

    if (kind === 'r8_wall') {
      ctx.fillStyle = '#0d0914';
      ctx.fillRect(px, py, Math.ceil(tilePx), Math.ceil(tilePx));
      ctx.fillStyle = '#241b35';
      ctx.fillRect(px + u, py + u, tilePx - 2 * u, tilePx - 4 * u);
      ctx.fillStyle = '#6d28d9';
      ctx.fillRect(px, py + 12 * u, tilePx, Math.max(1.5, 1.4 * u));
      return;
    }

    if (kind === 'r8_window') {
      ctx.fillStyle = '#0d0914';
      ctx.fillRect(px, py, Math.ceil(tilePx), Math.ceil(tilePx));
      const pulse = 0.72 + 0.28 * Math.sin(time / 620 + gx * 1.3);
      ctx.fillStyle = `rgba(147, 51, 234, ${pulse.toFixed(2)})`;
      ctx.fillRect(px + 2 * u, py + u, 12 * u, 13 * u);
      ctx.fillStyle = 'rgba(225, 29, 72, 0.78)';
      ctx.beginPath();
      ctx.arc(px + 8 * u, py + 6.5 * u, 4 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c4b5fd';
      ctx.lineWidth = Math.max(1.3, u);
      ctx.strokeRect(px + 2 * u, py + u, 12 * u, 13 * u);
      return;
    }

    if (kind === 'r8_moat') {
      ctx.fillStyle = '#1b040c';
      ctx.fillRect(px, py, Math.ceil(tilePx), Math.ceil(tilePx));
      const wave = Math.sin(time / 280 + gy * 0.9 + gx * 0.6);
      ctx.fillStyle = wave > 0 ? 'rgba(220, 38, 38, 0.68)' : 'rgba(147, 51, 234, 0.56)';
      ctx.fillRect(px + (2 + wave * 1.5) * u, py + 5 * u, 10 * u, 2.5 * u);
      ctx.fillStyle = 'rgba(248, 113, 113, 0.5)';
      ctx.fillRect(px + (4 - wave * 1.2) * u, py + 11 * u, 8 * u, 2 * u);
      return;
    }

    if (kind === 'r8_bridge') {
      ctx.fillStyle = '#332944';
      ctx.fillRect(px, py, Math.ceil(tilePx), Math.ceil(tilePx));
      ctx.fillStyle = '#52436b';
      for (let rx = 1; rx < 15; rx += 4) {
        ctx.fillRect(px + rx * u, py + 1.5 * u, 3 * u, tilePx - 3 * u);
      }
      ctx.fillStyle = '#94a3b8';
      if (palaceCells[cellKey(gx, gy - 1)] !== 'r8_bridge') ctx.fillRect(px, py, tilePx, 2 * u);
      if (palaceCells[cellKey(gx, gy + 1)] !== 'r8_bridge') ctx.fillRect(px, py + tilePx - 2 * u, tilePx, 2 * u);
      return;
    }

    if (kind === 'r8_pillar') {
      ctx.fillStyle = '#0c0814';
      ctx.fillRect(px, py, Math.ceil(tilePx), Math.ceil(tilePx));
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.fillRect(px + 2 * u, py + 12 * u, 12 * u, 4 * u);
      ctx.fillStyle = '#1d152b';
      ctx.fillRect(px + 2.5 * u, py + 1.5 * u, 11 * u, 12 * u);
      ctx.fillStyle = '#881337';
      ctx.fillRect(px + 3 * u, py + 6 * u, 10 * u, 2 * u);
      ctx.fillStyle = '#a18225';
      ctx.fillRect(px + 1.5 * u, py + u, 13 * u, 2 * u);
      return;
    }

    if (kind === 'r8_brazier') {
      ctx.fillStyle = '#151020';
      ctx.fillRect(px, py, Math.ceil(tilePx), Math.ceil(tilePx));
      const fl = 0.78 + 0.22 * Math.sin(time / 130 + gx * 3 + gy);
      ctx.fillStyle = '#312542';
      ctx.fillRect(px + 5 * u, py + 8 * u, 6 * u, 6 * u);
      ctx.fillStyle = '#d4af37';
      ctx.fillRect(px + 3 * u, py + 7 * u, 10 * u, 2 * u);
      ctx.fillStyle = `rgba(190, 18, 60, ${fl.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(px + 8 * u, py + 4.5 * u, 4.8 * u * fl, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f0abfc';
      ctx.beginPath();
      ctx.arc(px + 8 * u, py + 5 * u, 2.3 * u, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawBlackLavaCell(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    tilePx: number,
    time: number,
  ): void {
    const px = gx * tilePx;
    const py = gy * tilePx;
    const u = tilePx / 16;
    const drift = Math.sin(time / 290 + gx * 0.62 + gy * 0.85);
    const pulse = 0.5 + 0.5 * Math.sin(time / 480 + gx * 0.4 - gy * 0.5);
    // Deep volcanic poison mire base
    ctx.fillStyle = '#0d0618';
    ctx.fillRect(px, py, Math.ceil(tilePx), Math.ceil(tilePx));
    // Flowing glowing toxic venom-lava streams (purple + toxic lime + crimson magma)
    ctx.fillStyle = drift > 0
      ? `rgba(163, 230, 53, ${0.42 + pulse * 0.25})`
      : `rgba(192, 38, 211, ${0.48 + pulse * 0.25})`;
    ctx.fillRect(px + (1.5 + drift * 2.2) * u, py + 3.5 * u, 11 * u, 2.5 * u);
    ctx.fillStyle = `rgba(225, 29, 72, ${0.38 + (1 - pulse) * 0.24})`;
    ctx.fillRect(px + (3.5 - drift * 1.8) * u, py + 10.5 * u, 9.5 * u, 2.4 * u);
    // Bubbling toxic sulfur blisters
    if ((gx * 3 + gy * 5) % 4 === 0) {
      const r = (1.8 + 1.2 * Math.abs(drift)) * u;
      ctx.fillStyle = pulse > 0.5 ? 'rgba(190, 242, 100, 0.72)' : 'rgba(232, 121, 249, 0.68)';
      ctx.beginPath();
      ctx.arc(px + 8 * u, py + 7.5 * u, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawRegionGroundFilters(
    ctx: CanvasRenderingContext2D,
    tilePx: number,
    time: number,
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
    skipBlackLava = false,
  ): void {
    for (const reg of this.assets.world.regions) {
      const ix0 = Math.max(reg.x, minX);
      const iy0 = Math.max(reg.y, minY);
      const ix1 = Math.min(reg.x + reg.w, maxX + 1);
      const iy1 = Math.min(reg.y + reg.h, maxY + 1);
      if (ix0 >= ix1 || iy0 >= iy1) continue;

      const rx = ix0 * tilePx;
      const ry = iy0 * tilePx;
      const rw = (ix1 - ix0) * tilePx;
      const rh = (iy1 - iy0) * tilePx;
      const theme = reg.biomeTheme || '';
      if (theme === 'snow_village' || theme === 'northern_tundra') {
        // Elwin Village & Northern Tundra: gentle winter snow frosting over grass & earth
        ctx.save();
        ctx.fillStyle = 'rgba(235, 247, 255, 0.18)';
        ctx.fillRect(rx, ry, rw, rh);
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = 'rgba(215, 238, 255, 0.10)';
        ctx.fillRect(rx, ry, rw, rh);
        ctx.restore();
      } else if (theme === 'crimson_cliff') {
        // Red Desert & Crimson Canyon: vivid crimson-ochre filter over BrowserQuest desert tiles
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = 'rgba(225, 96, 78, 0.72)';
        ctx.fillRect(rx, ry, rw, rh);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = 'rgba(185, 38, 28, 0.24)';
        ctx.fillRect(rx, ry, rw, rh);
        ctx.restore();
      } else if (theme === 'mist_lake') {
        // Mist Village & Archipelago: cool misty slate veil over ground
        ctx.save();
        ctx.fillStyle = 'rgba(203, 228, 245, 0.14)';
        ctx.fillRect(rx, ry, rw, rh);
        ctx.restore();
      } else if (theme === 'oak_sanctuary' || theme === 'dawn_peace') {
        // Ancient Oak Sanctuary & Dawn Woods: warm sunlit morning clearing glint
        ctx.save();
        ctx.fillStyle = 'rgba(254, 249, 195, 0.06)';
        ctx.fillRect(rx, ry, rw, rh);
        ctx.restore();
      } else if (theme === 'black_marsh') {
        // Black Marsh: dark black swamp filter over ground/foliage, then glowing black-lava rivers on top
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = 'rgba(42, 46, 56, 0.72)';
        ctx.fillRect(rx, ry, rw, rh);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = 'rgba(8, 10, 16, 0.34)';
        ctx.fillRect(rx, ry, rw, rh);
        ctx.restore();

        if (!skipBlackLava && this.blackLavaSet.size > 0) {
          for (const ci of this.blackLavaSet) {
            const gx = ci % this.width;
            const gy = Math.floor(ci / this.width);
            if (gx >= ix0 && gx < ix1 && gy >= iy0 && gy < iy1) {
              this.drawBlackLavaCell(ctx, gx, gy, tilePx, time);
            }
          }
        }
      }
    }
  }

  private getCachedRadialStamp(
    kind: 'warm' | 'brazier' | 'dais',
  ): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    if (kind === 'warm') {
      if (this.warmGlowStampCanvas) return this.warmGlowStampCanvas;
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const gctx = c.getContext('2d');
      if (gctx) {
        const g = gctx.createRadialGradient(64, 64, 2, 64, 64, 64);
        g.addColorStop(0, 'rgba(253, 224, 71, 1)');
        g.addColorStop(0.5, 'rgba(253, 224, 71, 0.32)');
        g.addColorStop(1, 'rgba(253, 224, 71, 0)');
        gctx.fillStyle = g;
        gctx.fillRect(0, 0, 128, 128);
      }
      this.warmGlowStampCanvas = c;
      return c;
    }
    if (kind === 'brazier') {
      if (this.citadelBrazierStampCanvas) return this.citadelBrazierStampCanvas;
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const gctx = c.getContext('2d');
      if (gctx) {
        const bg = gctx.createRadialGradient(64, 64, 2, 64, 64, 64);
        bg.addColorStop(0, 'rgba(225, 29, 72, 0.22)');
        bg.addColorStop(0.5, 'rgba(126, 34, 206, 0.09)');
        bg.addColorStop(1, 'rgba(126, 34, 206, 0)');
        gctx.fillStyle = bg;
        gctx.fillRect(0, 0, 128, 128);
      }
      this.citadelBrazierStampCanvas = c;
      return c;
    }
    if (this.citadelDaisStampCanvas) return this.citadelDaisStampCanvas;
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 160;
    const gctx = c.getContext('2d');
    if (gctx) {
      const tg = gctx.createRadialGradient(80, 80, 4, 80, 80, 80);
      tg.addColorStop(0, 'rgba(190, 18, 60, 0.18)');
      tg.addColorStop(0.5, 'rgba(107, 33, 168, 0.08)');
      tg.addColorStop(1, 'rgba(107, 33, 168, 0)');
      gctx.fillStyle = tg;
      gctx.fillRect(0, 0, 160, 160);
    }
    this.citadelDaisStampCanvas = c;
    return c;
  }

  private drawCachedRegionVignette(
    ctx: CanvasRenderingContext2D,
    themeKey: string,
    camX: number,
    camY: number,
    w: number,
    h: number,
    paint: (vctx: CanvasRenderingContext2D, vw: number, vh: number) => void,
  ): void {
    if (typeof document === 'undefined' || w <= 0 || h <= 0) return;
    const key = `${themeKey}:${w}x${h}`;
    let cached = this.regionVignetteCache.get(key);
    if (!cached) {
      if (this.regionVignetteCache.size >= 6) {
        this.regionVignetteCache.clear();
      }
      cached = document.createElement('canvas');
      cached.width = w;
      cached.height = h;
      const vctx = cached.getContext('2d');
      if (vctx) paint(vctx, w, h);
      this.regionVignetteCache.set(key, cached);
    }
    ctx.drawImage(cached, camX, camY);
  }

  private drawRegionOverlayAtmosphere(
    ctx: CanvasRenderingContext2D,
    time: number,
    camX: number,
    camY: number,
  ): void {
    if (!this.started || this.worldMapOverview) return;
    const region = this.currentRegionId;
    const curRegion = this.regionById.get(region) || this.assets.world.regions[region];
    const theme = curRegion?.biomeTheme || '';
    const w = this.viewportW;
    const h = this.viewportH;
    const tilePx = TILE_SIZE * this.zoom;

    if ((theme === 'snow_village' || theme === 'northern_tundra') && this.weather !== 'rain') {
      // Pre-bake 2 seamless tileable soft snowflake canvases once per zoom level (gentle snowfall, no harsh diagonal streaks)
      const t = time > 0 ? time : 0;
      const u = Math.max(1.5, Math.round(this.zoom * 0.9));
      const tileSize = 448;
      if (
        typeof document !== 'undefined' &&
        (this.snowStreakTileZoomKey !== u || !this.snowStreakFarTileCanvas || !this.snowStreakNearTileCanvas)
      ) {
        const buildTile = (
          radius: number,
          fillStyle: string,
          totalFlakes: number,
          stepOffset: number,
        ): HTMLCanvasElement => {
          const c = document.createElement('canvas');
          c.width = tileSize;
          c.height = tileSize;
          const sctx = c.getContext('2d');
          if (sctx) {
            sctx.fillStyle = fillStyle;
            sctx.beginPath();
            for (let i = 0; i < totalFlakes; i++) {
              const seed = i * 3 + stepOffset;
              const bx = (seed * 197.3) % tileSize;
              const by = (seed * 113.7) % tileSize;
              const r = radius * (0.75 + (i % 3) * 0.22);
              const oxList = bx + r > tileSize - 2 ? [0, -tileSize] : bx - r < 2 ? [0, tileSize] : [0];
              const oyList = by + r > tileSize - 2 ? [0, -tileSize] : by - r < 2 ? [0, tileSize] : [0];
              for (const ox of oxList) {
                for (const oy of oyList) {
                  sctx.moveTo(bx + ox + r, by + oy);
                  sctx.arc(bx + ox, by + oy, r, 0, Math.PI * 2);
                }
              }
            }
            sctx.fill();
          }
          return c;
        };
        this.snowStreakFarTileCanvas = buildTile(Math.max(1.4, u * 0.65), 'rgba(224, 242, 254, 0.55)', 22, 1);
        this.snowStreakNearTileCanvas = buildTile(Math.max(2.1, u * 0.95), 'rgba(255, 255, 255, 0.78)', 12, 0);
        this.snowStreakTileZoomKey = u;
      }

      const drawTiledLayer = (tile: HTMLCanvasElement | null, speedX: number, speedY: number, swayAmp: number) => {
        if (!tile) return;
        const sway = Math.sin(t * 0.0012 + swayAmp) * swayAmp;
        const ox = (((t * speedX + sway) % tileSize) + tileSize) % tileSize;
        const oy = ((t * speedY) % tileSize + tileSize) % tileSize;
        const startX = Math.floor((camX - ox) / tileSize) * tileSize + ox;
        const startY = Math.floor((camY - oy) / tileSize) * tileSize + oy;
        const endX = camX + w;
        const endY = camY + h;
        for (let y = startY; y < endY; y += tileSize) {
          for (let x = startX; x < endX; x += tileSize) {
            ctx.drawImage(tile, x, y);
          }
        }
      };

      drawTiledLayer(this.snowStreakFarTileCanvas, 0.025, 0.075, 14);
      drawTiledLayer(this.snowStreakNearTileCanvas, 0.04, 0.125, 22);
      return;
    }

    if (theme === 'crimson_cliff') {
      // Mistfall Cliff & Pegasus Valley: subtle drifting red canyon mist (cached screen vignette)
      this.drawCachedRegionVignette(ctx, 'crimson_cliff', camX, camY, w, h, (vctx, vw, vh) => {
        const grad = vctx.createRadialGradient(vw / 2, vh / 2, vw * 0.25, vw / 2, vh / 2, vw * 0.72);
        grad.addColorStop(0, 'rgba(185, 28, 28, 0.04)');
        grad.addColorStop(1, 'rgba(127, 29, 29, 0.24)');
        vctx.fillStyle = grad;
        vctx.fillRect(0, 0, vw, vh);
      });
      return;
    }

    if (theme === 'red_palace') {
      // Lighthaven & Red Glass Palace: Stained-glass diagonal ruby light shafts (cached offscreen)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      this.drawCachedRegionVignette(ctx, 'red_palace_beams', camX, camY, w, h, (vctx, vw, vh) => {
        for (let i = 0; i < 4; i++) {
          const sx = (vw / 4) * i + 40;
          const beam = vctx.createLinearGradient(sx, 0, sx + 140, vh);
          beam.addColorStop(0, 'rgba(244, 63, 94, 0.17)');
          beam.addColorStop(0.5, 'rgba(251, 191, 36, 0.08)');
          beam.addColorStop(1, 'rgba(244, 63, 94, 0)');
          vctx.fillStyle = beam;
          vctx.beginPath();
          vctx.moveTo(sx, 0);
          vctx.lineTo(sx + 95, 0);
          vctx.lineTo(sx + 250, vh);
          vctx.lineTo(sx + 135, vh);
          vctx.closePath();
          vctx.fill();
        }
      });
      ctx.restore();
      return;
    }

    if (theme === 'oak_sanctuary' || theme === 'dawn_peace') {
      // Ancient Oak Sanctuary & Dawn Woods: Warm golden morning sunlight haze (cached)
      this.drawCachedRegionVignette(ctx, 'oak_dawn', camX, camY, w, h, (vctx, vw, vh) => {
        const g = vctx.createRadialGradient(vw * 0.35, vh * 0.25, vw * 0.1, vw * 0.35, vh * 0.25, vw * 0.8);
        g.addColorStop(0, 'rgba(253, 230, 138, 0.11)');
        g.addColorStop(1, 'rgba(253, 230, 138, 0)');
        vctx.fillStyle = g;
        vctx.fillRect(0, 0, vw, vh);
      });
      return;
    }

    if (theme === 'mist_lake' || theme === 'wind_isle') {
      // Mist Lake & Wind-Whisper Isle: Light drifting atmospheric mist using a cached offscreen radial sprite
      if (!this.mistPuffCanvas && typeof document !== 'undefined') {
        const c = document.createElement('canvas');
        c.width = 128;
        c.height = 128;
        const mctx = c.getContext('2d');
        if (mctx) {
          const g = mctx.createRadialGradient(64, 64, 4, 64, 64, 62);
          g.addColorStop(0, 'rgba(235, 245, 255, 0.24)');
          g.addColorStop(0.55, 'rgba(220, 236, 255, 0.10)');
          g.addColorStop(1, 'rgba(220, 236, 255, 0)');
          mctx.fillStyle = g;
          mctx.fillRect(0, 0, 128, 128);
        }
        this.mistPuffCanvas = c;
      }
      const puff = this.mistPuffCanvas;
      if (puff) {
        const t = time > 0 ? time : 0;
        const puffs = 8;
        const scale = Math.max(0.85, this.zoom * 0.55);
        ctx.globalAlpha = 0.42;
        for (let i = 0; i < puffs; i++) {
          const cx = camX + ((i * 293.7 + t * (0.018 + (i % 3) * 0.008)) % (w + 340)) - 170;
          const cy = camY + ((i * 191.3) % (h + 140)) - 70 + Math.sin(t / 2200 + i) * 12;
          const r = (95 + (i % 3) * 28) * scale;
          ctx.drawImage(puff, cx - r, cy - r, r * 2, r * 2);
        }
        ctx.globalAlpha = 1;
      }
      return;
    }

    if (theme === 'harbor_isle') {
      // Sevenbridge & Harbor Isle: Crisp ocean coastal sea-breeze tint (cached)
      this.drawCachedRegionVignette(ctx, 'harbor_isle', camX, camY, w, h, (vctx, vw, vh) => {
        const grad = vctx.createRadialGradient(vw / 2, vh / 2, vw * 0.28, vw / 2, vh / 2, vw * 0.78);
        grad.addColorStop(0, 'rgba(14, 116, 144, 0.02)');
        grad.addColorStop(1, 'rgba(15, 23, 42, 0.16)');
        vctx.fillStyle = grad;
        vctx.fillRect(0, 0, vw, vh);
      });
      return;
    }

    if (theme === 'black_marsh') {
      // Black Marsh: Moody dark swamp dusk vignette (cached)
      this.drawCachedRegionVignette(ctx, 'black_marsh', camX, camY, w, h, (vctx, vw, vh) => {
        const g = vctx.createRadialGradient(vw / 2, vh / 2, vw * 0.2, vw / 2, vh / 2, vw * 0.72);
        g.addColorStop(0, 'rgba(10, 12, 18, 0.10)');
        g.addColorStop(1, 'rgba(4, 6, 12, 0.52)');
        vctx.fillStyle = g;
        vctx.fillRect(0, 0, vw, vh);
      });
      return;
    }

    if (theme === 'lava_prison' || theme === 'dragon_cavern' || theme === 'black_citadel') {
      // Eastern side of Continent 6 (x >= 216) is sunlit Dawn Hills Village — warm golden dawn instead of dark citadel!
      if (theme === 'black_citadel' && this.player.gridX >= 216) {
        this.drawCachedRegionVignette(ctx, 'citadel_dawn', camX, camY, w, h, (vctx, vw, vh) => {
          const g = vctx.createRadialGradient(vw * 0.35, vh * 0.25, vw * 0.1, vw * 0.35, vh * 0.25, vw * 0.8);
          g.addColorStop(0, 'rgba(253, 230, 138, 0.14)');
          g.addColorStop(1, 'rgba(253, 230, 138, 0)');
          vctx.fillStyle = g;
          vctx.fillRect(0, 0, vw, vh);
        });
        return;
      }
      const isCitadel = theme === 'black_citadel';
      if (isCitadel) {
        ctx.save();
        ctx.fillStyle = 'rgba(4, 2, 10, 0.44)';
        ctx.fillRect(camX, camY, w, h);
        ctx.restore();
      }
      const x = (this.player.x + 8) * this.zoom;
      const y = (this.player.y + 8) * this.zoom;
      const radius = Math.max(160, Math.min(440, Math.max(w, h) * 0.52));
      const light = ctx.createRadialGradient(x, y, 28 * this.zoom, x, y, radius);
      light.addColorStop(0, isCitadel ? 'rgba(88, 28, 135, 0.04)' : 'rgba(115, 81, 158, 0.06)');
      light.addColorStop(1, isCitadel ? 'rgba(2, 1, 8, 0.80)' : 'rgba(4, 5, 18, 0.64)');
      ctx.fillStyle = light;
      ctx.fillRect(camX, camY, w, h);

      if (isCitadel) {
        // Dracula Castle: cached gothic rose-window shafts & offscreen-stamped candelabra glow pools
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        this.drawCachedRegionVignette(ctx, 'black_citadel_beams', camX, camY, w, h, (vctx, vw, vh) => {
          for (let i = 0; i < 3; i++) {
            const sx = (vw / 3) * i + 50;
            const beam = vctx.createLinearGradient(sx, 0, sx + 120, vh);
            beam.addColorStop(0, 'rgba(139, 92, 246, 0.09)');
            beam.addColorStop(0.5, 'rgba(190, 18, 60, 0.04)');
            beam.addColorStop(1, 'rgba(139, 92, 246, 0)');
            vctx.fillStyle = beam;
            vctx.beginPath();
            vctx.moveTo(sx, 0);
            vctx.lineTo(sx + 80, 0);
            vctx.lineTo(sx + 210, vh);
            vctx.lineTo(sx + 115, vh);
            vctx.closePath();
            vctx.fill();
          }
        });
        const brazierStamp = this.getCachedRadialStamp('brazier');
        if (brazierStamp) {
          const r = 3.8 * tilePx;
          for (let i = 0; i < this.citadelBrazierTiles.length; i++) {
            const b = this.citadelBrazierTiles[i];
            const bx = (b.gx + 0.5) * tilePx;
            const by = (b.gy + 0.5) * tilePx;
            if (bx < camX - 150 || bx > camX + w + 150 || by < camY - 150 || by > camY + h + 150) continue;
            ctx.drawImage(brazierStamp, bx - r, by - r, r * 2, r * 2);
          }
        }
        // Eerie abyssal aura centered over the stage citadel dais
        if (curRegion) {
          const tx = (curRegion.x + curRegion.w / 2) * tilePx;
          const ty = (curRegion.y + curRegion.h / 2) * tilePx;
          if (tx >= camX - 240 && tx <= camX + w + 240 && ty >= camY - 240 && ty <= camY + h + 240) {
            const daisStamp = this.getCachedRadialStamp('dais');
            if (daisStamp) {
              const tr = 6.0 * tilePx;
              ctx.drawImage(daisStamp, tx - tr, ty - tr, tr * 2, tr * 2);
            }
          }
        }
        ctx.restore();
      }
    }
  }

  private drawDayNightAndWeatherOverlay(
    ctx: CanvasRenderingContext2D,
    time: number,
    camX: number,
    camY: number,
    now: number,
  ): void {
    if (!this.started || this.worldMode !== 'field') return;
    const w = this.viewportW;
    const h = this.viewportH;
    const tilePx = TILE_SIZE * this.zoom;
    const lighting = getTimeOfDayLighting(this.worldClockHour);
    const isIndoor = this.isIndoorTile(this.player.gridX, this.player.gridY);

    // 1. Time-of-day ambient color tint (Outdoor only — indoor palaces keep warm interior lighting)
    if (!isIndoor && lighting.tintAlpha > 0) {
      ctx.fillStyle = lighting.tintColor;
      ctx.fillRect(camX, camY, w, h);
    }

    // 2. Evening / Night warm lantern & torch radial light pools (offscreen stamp blitting)
    if (lighting.lampGlowAlpha > 0) {
      const warmStamp = this.getCachedRadialStamp('warm');
      if (warmStamp) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const drawGlow = (wx: number, wy: number, radiusPx: number, alpha: number) => {
          if (wx < camX - radiusPx || wx > camX + w + radiusPx || wy < camY - radiusPx || wy > camY + h + radiusPx) {
            return;
          }
          ctx.globalAlpha = alpha;
          ctx.drawImage(warmStamp, wx - radiusPx, wy - radiusPx, radiusPx * 2, radiusPx * 2);
        };

        const flicker = 0.92 + Math.sin(now * 0.008) * 0.08;
        const playerGlowR = (this.activeVehicle === 'carriage' ? 5.6 : 4.2) * tilePx;
        drawGlow((this.player.x + 8) * this.zoom, (this.player.y + 8) * this.zoom, playerGlowR, 0.34 * lighting.lampGlowAlpha * flicker);

        const npcAlpha = 0.24 * lighting.lampGlowAlpha;
        const npcR = 3.2 * tilePx;
        for (let i = 0; i < this.npcs.length; i++) {
          const npc = this.npcs[i];
          drawGlow((npc.x + 8) * this.zoom, (npc.y + 6) * this.zoom, npcR, npcAlpha);
        }
        for (let i = 0; i < this.ambientNpcs.length; i++) {
          const npc = this.ambientNpcs[i];
          drawGlow((npc.x + 8) * this.zoom, (npc.y + 6) * this.zoom, npcR, npcAlpha);
        }

        const harborAlpha = 0.28 * lighting.lampGlowAlpha;
        const harborR = 3.6 * tilePx;
        for (let i = 0; i < this.harborBeacons.length; i++) {
          const spot = this.harborBeacons[i];
          drawGlow((spot.x + 0.5) * tilePx, (spot.y + 0.2) * tilePx, harborR, harborAlpha);
        }

        const lampAlpha = 0.30 * lighting.lampGlowAlpha;
        const lampR = 3.5 * tilePx;
        for (let i = 0; i < this.streetLampProps.length; i++) {
          const pr = this.streetLampProps[i];
          drawGlow((pr.x + 0.5) * tilePx, (pr.y - 0.5) * tilePx, lampR, lampAlpha);
        }
        ctx.restore();
      }
    }

    // 3. Real-time Weather Particles (OUTDOOR ONLY — never render rain/wind/snow inside indoor palaces or caves!)
    if (isIndoor) return;
    const t = time > 0 ? time : now;
    if (this.weather === 'rain') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.13)';
      ctx.fillRect(camX, camY, w, h);
      if (now - this.lastLightningFlashAt > 9500) {
        this.lastLightningFlashAt = now;
      }
      if (now - this.lastLightningFlashAt < 140) {
        ctx.fillStyle = 'rgba(224, 242, 254, 0.18)';
        ctx.fillRect(camX, camY, w, h);
      }

      const spanW = w + 32;
      const spanH = h + 32;
      const wrap = (v: number, m: number) => ((v % m) + m) % m;

      ctx.save();
      ctx.lineCap = 'round';

      // Far layer: fine, soft, nearly vertical rain streaks (velocity matches stroke angle)
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.30)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      const farDrops = 54;
      for (let i = 0; i < farDrops; i++) {
        const spd = 0.56 + (i % 5) * 0.045;
        const wind = -0.045;
        const len = 10 + (i % 4) * 1.4;
        const rx = camX + wrap(i * 193.7 + t * wind, spanW) - 16;
        const ry = camY + wrap(i * 117.3 + t * spd, spanH) - 16;
        const dx = (wind / spd) * len;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + dx, ry + len);
      }
      ctx.stroke();

      // Near layer: crisp, slightly faster vertical rain streaks with gentle breeze drift
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.54)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      const nearDrops = 38;
      for (let i = 0; i < nearDrops; i++) {
        const spd = 0.88 + (i % 4) * 0.075;
        const wind = -0.06;
        const len = 15 + (i % 3) * 2.5;
        const rx = camX + wrap(i * 251.9 + 47 + t * wind, spanW) - 16;
        const ry = camY + wrap(i * 149.3 + 29 + t * spd, spanH) - 16;
        const dx = (wind / spd) * len;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + dx, ry + len);
      }
      ctx.stroke();

      // Subtle ground raindrop ripples (perspective oval splashes)
      const splashes = 18;
      ctx.lineWidth = 1;
      for (let i = 0; i < splashes; i++) {
        const period = 520 + (i % 5) * 95;
        const phase = ((t + i * 173) % period) / period;
        const cycle = Math.floor((t + i * 173) / period);
        const sx = camX + wrap((i * 137.5 + cycle * 91.3) * 1.7, w - 24) + 12;
        const sy = camY + wrap((i * 89.1 + cycle * 67.7) * 1.9, h - 24) + 12;
        const radius = 1.8 + phase * 6.2;
        const alpha = (1 - phase) * 0.36;
        ctx.strokeStyle = `rgba(224, 242, 254, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(sx, sy, radius, radius * 0.44, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    } else if (this.weather === 'wind') {
      const boostActive = this.activeVehicle === 'paraglider';
      const streaks = boostActive ? 42 : 24;
      const speed = boostActive ? 0.58 : 0.36;
      const len = boostActive ? 42 : 26;
      ctx.strokeStyle = boostActive ? 'rgba(56, 189, 248, 0.55)' : 'rgba(167, 243, 208, 0.42)';
      ctx.lineWidth = boostActive ? 2.2 : 1.5;
      ctx.beginPath();
      for (let i = 0; i < streaks; i++) {
        const wx = camX + ((i * 211.3 + t * speed) % (w + 80)) - 40;
        const wy = camY + ((i * 127.9 + Math.sin(t * 0.002 + i) * 24) % h);
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + len, wy + 3);
      }
      ctx.stroke();
    } else if (this.weather === 'snow') {
      const flakes = 92;
      const spanX = w + 30;
      const spanY = h + 30;
      for (let layer = 0; layer < 3; layer++) {
        ctx.fillStyle =
          layer === 2
            ? 'rgba(255, 255, 255, 0.72)'
            : layer === 1
              ? 'rgba(224, 242, 254, 0.54)'
              : 'rgba(186, 230, 253, 0.34)';
        ctx.beginPath();
        const speedY = 0.075 + layer * 0.05;
        const speedX = 0.022 + layer * 0.018;
        const rBase = 1.15 + layer * 0.72;
        const parallax = 0.72 + layer * 0.14;
        const camOffX = camX * parallax;
        const camOffY = camY * parallax;
        for (let i = layer; i < flakes; i += 3) {
          const rawX = i * 157.3 + Math.sin(t * 0.0014 + i * 0.7) * (16 + layer * 7) + t * speedX - camOffX;
          const rawY = i * 109.1 + t * speedY - camOffY;
          const sx = camX + (((rawX % spanX) + spanX) % spanX) - 15;
          const sy = camY + (((rawY % spanY) + spanY) % spanY) - 15;
          const r = rBase + (i % 2) * 0.45;
          ctx.moveTo(sx + r, sy);
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
    }

    // 4. AAA Living World Atmosphere (volumetric golden-hour sunbeams, daytime pollen & night fireflies)
    // Note: Drifting image-based cloud shadows are rendered on the ground layer in renderGroundCloudShadows().
    if (this.reducedMotion.matches) return;
    const hour = this.worldClockHour;
    const wrapCoord = (v: number, m: number) => ((v % m) + m) % m;

    // 4b. Volumetric diagonal sunbeams (god rays) during dawn & golden hour
    if (this.weather === 'clear' || this.weather === 'wind') {
      let rayStrength = 0;
      if (hour >= 5.6 && hour <= 8.6) {
        rayStrength = Math.sin(((hour - 5.6) / 3.0) * Math.PI);
      } else if (hour >= 16.0 && hour <= 19.2) {
        rayStrength = Math.sin(((hour - 16.0) / 3.2) * Math.PI);
      }
      if (rayStrength > 0.05) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 3; i++) {
          const sway = Math.sin(t * 0.00045 + i * 2.1) * 26;
          const topX = camX + w * (0.28 + i * 0.28) + sway;
          const topY = camY - 20;
          const beamW = 54 + i * 16;
          const rayGrad = ctx.createLinearGradient(topX, topY, topX - h * 0.34, camY + h * 0.88);
          const peakA = (0.045 + (i % 2) * 0.018) * rayStrength;
          rayGrad.addColorStop(0, `rgba(255, 224, 150, ${peakA.toFixed(3)})`);
          rayGrad.addColorStop(0.65, `rgba(255, 212, 130, ${(peakA * 0.38).toFixed(3)})`);
          rayGrad.addColorStop(1, 'rgba(255, 212, 130, 0)');
          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(topX, topY);
          ctx.lineTo(topX + beamW, topY);
          ctx.lineTo(topX + beamW - h * 0.38, camY + h * 0.9);
          ctx.lineTo(topX - h * 0.38 - beamW * 0.35, camY + h * 0.9);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // 4c. Living ambient particles: sunlit golden pollen motes (day) or bioluminescent fireflies (dusk/night)
    const isNightFireflyWindow = hour >= 18.8 || hour < 5.5;
    if (isNightFireflyWindow && this.weather !== 'rain') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const spanX = w + 48;
      const spanY = h + 48;
      for (let i = 0; i < 22; i++) {
        const pulse = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * (0.0024 + (i % 5) * 0.0005) + i * 1.7), 2);
        const rawX = i * 173.9 + Math.sin(t * 0.0008 + i * 2.3) * 28 + t * 0.008 - camX * 0.85;
        const rawY = i * 131.7 + Math.cos(t * 0.0011 + i * 1.9) * 22 - t * 0.006 - camY * 0.85;
        const fx = camX + wrapCoord(rawX, spanX) - 24;
        const fy = camY + wrapCoord(rawY, spanY) - 24;
        const r = 1.6 + (i % 3) * 0.55;
        ctx.fillStyle = i % 3 === 0 ? `rgba(253, 224, 71, ${(pulse * 0.34).toFixed(3)})` : `rgba(190, 242, 100, ${(pulse * 0.32).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(fx, fy, r * 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(254, 249, 195, ${(pulse * 0.85).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(fx, fy, r * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if ((this.weather === 'clear' || this.weather === 'wind') && hour >= 6.5 && hour < 18.8) {
      ctx.save();
      const spanX = w + 40;
      const spanY = h + 40;
      const windX = this.weather === 'wind' ? 0.036 : 0.011;
      for (let i = 0; i < 18; i++) {
        const shimmer = 0.28 + 0.42 * (0.5 + 0.5 * Math.sin(t * 0.0018 + i * 2.1));
        const rawX = i * 197.3 + t * windX + Math.sin(t * 0.0009 + i) * 14 - camX * 0.9;
        const rawY = i * 113.7 - t * 0.009 + Math.cos(t * 0.0012 + i * 1.4) * 10 - camY * 0.9;
        const mx = camX + wrapCoord(rawX, spanX) - 20;
        const my = camY + wrapCoord(rawY, spanY) - 20;
        const r = 1.1 + (i % 3) * 0.45;
        ctx.fillStyle = `rgba(254, 243, 199, ${shimmer.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(mx, my, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderFieldTerrainPass(
    ctx: CanvasRenderingContext2D,
    tilePx: number,
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
    sceneTime: number,
    now: number,
    isOverview: boolean,
  ): Array<{ tileId: number; gx: number; gy: number }> {
    const tilesheet = this.assets.tilesheet;
    const artTile = Math.max(TILE_SIZE, Math.round(tilesheet.width / 20));
    const tilesetCols = Math.max(1, Math.floor(tilesheet.width / artTile));
    const world = this.assets.world;

    const highDraws: Array<{ tileId: number; gx: number; gy: number }> = [];
    const overlayDraws: Array<{ tid: number; gx: number; gy: number }> = [];
    const waterCells: Array<{ gx: number; gy: number; cellIdx: number }> = [];

    const drawTileId = (tid: number, gx: number, gy: number) => {
      let tileId = tid - 1;
      if (tileId < 0) return;

      if (this.highSet.has(tid)) {
        highDraws.push({ tileId, gx, gy });
        return;
      }

      if (!isOverview) {
        const animDef = world.animated[String(tid)];
        if (animDef && animDef.l > 1) {
          const delay = animDef.d || 160;
          const offset = Math.floor(sceneTime / delay + (gx * 2 + gy) / 3) % animDef.l;
          tileId += offset;
        }
      }

      const sx = (tileId % tilesetCols) * artTile;
      const sy = Math.floor(tileId / tilesetCols) * artTile;
      ctx.drawImage(
        tilesheet,
        sx,
        sy,
        artTile,
        artTile,
        gx * tilePx,
        gy * tilePx,
        Math.ceil(tilePx),
        Math.ceil(tilePx),
      );
    };

    // Pass 1: Base ground tiles, palace cells, and animated water foam
    const siegeBox = world.siegeCastle;
    for (let gy = minY; gy <= maxY; gy++) {
      for (let gx = minX; gx <= maxX; gx++) {
        const cellIdx = gy * this.width + gx;
        if (
          siegeBox &&
          gx >= siegeBox.x &&
          gx < siegeBox.x + siegeBox.w &&
          gy >= siegeBox.y &&
          gy < siegeBox.y + siegeBox.h
        ) {
          const px = gx * tilePx;
          const py = gy * tilePx;
          ctx.fillStyle = (gx + gy) % 2 === 0 ? '#5b564e' : '#524d46';
          ctx.fillRect(px, py, Math.ceil(tilePx), Math.ceil(tilePx));
          ctx.strokeStyle = 'rgba(28, 25, 23, 0.25)';
          ctx.lineWidth = Math.max(0.5, this.zoom * 0.4);
          ctx.strokeRect(px, py, Math.ceil(tilePx), Math.ceil(tilePx));
          continue;
        }
        const palaceKind = world.palaceCells?.[String(cellIdx)];
        if (palaceKind && world.palaceCells) {
          this.drawPalaceOrCastleTile(ctx, palaceKind, gx, gy, tilePx, sceneTime, world.palaceCells);
          continue;
        }

        const raw = world.data[cellIdx];
        if (raw === undefined || raw === null) continue;

        const baseTid = typeof raw === 'number' ? raw : raw[0];
        const scenery = world.sceneryTiles?.[baseTid];

        if (Array.isArray(raw)) {
          if (scenery === 'water') {
            waterCells.push({ gx, gy, cellIdx });
          } else if (raw.length > 0 && raw[0] > 0) {
            drawTileId(raw[0], gx, gy);
          }
          for (let oi = 1; oi < raw.length; oi++) {
            if (raw[oi] > 0) overlayDraws.push({ tid: raw[oi], gx, gy });
          }
        } else if (typeof raw === 'number' && raw > 0) {
          if (scenery === 'water') {
            waterCells.push({ gx, gy, cellIdx });
          } else {
            drawTileId(raw, gx, gy);
          }
        }
        if (!scenery || scenery === 'water') continue;
        const px = gx * tilePx;
        const py = gy * tilePx;
        const u = tilePx / 16;
        if (scenery === 'glass' && !this.collisionGrid[cellIdx]) {
          const stripe = (gx * 2 + gy + 10) % 18;
          if (stripe < 4) {
            ctx.fillStyle = stripe < 2 ? 'rgba(235, 65, 98, 0.21)' : 'rgba(254, 153, 127, 0.13)';
            ctx.fillRect(px, py, tilePx, tilePx);
          }
        } else if (scenery !== 'glass' && gy < this.height - 1 && !this.collisionGrid[cellIdx + this.width]) {
          ctx.fillStyle = scenery === 'caveWall' ? '#504b71' : '#6b475d';
          ctx.fillRect(px, py + 11 * u, tilePx, u);
          ctx.fillStyle = 'rgba(7, 6, 16, 0.68)';
          ctx.fillRect(px, py + 12 * u, tilePx, 4 * u);
        }
      }
    }

    // Pass 2: Region ground filters (applies ONLY to terrain ground so multi-tile objects never split in color/shadow!)
    this.drawRegionGroundFilters(ctx, tilePx, sceneTime, minX, minY, maxX, maxY);

    // Pass 2.5: Unified Ocean Color + Coastal Foam + Intermittent Wave Tiles
    if (waterCells.length > 0) {
      const waveFrames = isOverview ? [] : getOceanWaveTileFrames();
      const ceilTile = Math.ceil(tilePx) + (this.zoom < 0.5 ? 0.6 : 0);
      const u = tilePx / 16;
      const showCoastFoam = this.zoom >= 0.28;

      ctx.fillStyle = UNIFIED_OCEAN_COLOR;
      for (const wc of waterCells) {
        ctx.fillRect(wc.gx * tilePx, wc.gy * tilePx, ceilTile, ceilTile);
      }

      if (showCoastFoam || waveFrames.length > 0) {
        for (const wc of waterCells) {
          const { gx, gy, cellIdx } = wc;
          const px = gx * tilePx;
          const py = gy * tilePx;

          const hasNorthCoast = showCoastFoam && gy > 0 && !this.collisionGrid[cellIdx - this.width];
          const hasSouthCoast = showCoastFoam && gy < this.height - 1 && !this.collisionGrid[cellIdx + this.width];
          const hasWestCoast = showCoastFoam && gx > 0 && !this.collisionGrid[cellIdx - 1];
          const hasEastCoast = showCoastFoam && gx < this.width - 1 && !this.collisionGrid[cellIdx + 1];

          if (hasNorthCoast || hasSouthCoast || hasWestCoast || hasEastCoast) {
            const wave = (sceneTime / 240 + gx * 0.31 + gy * 0.43) % 6;
            const inset = (1 + Math.floor(wave / 2)) * u;
            const span = (6 + ((gx + gy) % 6)) * u;
            ctx.fillStyle = wave < 3.5 ? UNIFIED_OCEAN_FOAM : UNIFIED_OCEAN_WAVE_MID;
            if (hasNorthCoast) ctx.fillRect(px + 2 * u, py + inset, span, u);
            if (hasSouthCoast) ctx.fillRect(px + 3 * u, py + tilePx - inset - u, span, u);
            if (hasWestCoast) ctx.fillRect(px + inset, py + 3 * u, u, span);
            if (hasEastCoast) ctx.fillRect(px + tilePx - inset - u, py + 2 * u, u, span);
          } else if (waveFrames.length > 0 && tilePx >= 2.2) {
            const waveState = getOceanWaveState(gx, gy, sceneTime);
            if (waveState) {
              const frameCanvas = waveFrames[waveState.frame];
              if (frameCanvas) {
                ctx.save();
                ctx.globalAlpha = waveState.alpha;
                ctx.drawImage(frameCanvas, px, py, ceilTile, ceilTile);
                ctx.restore();
              }
            }
          }
        }
      }
    }

    // Pass 3: Object overlay tiles (houses, tents, palm trees, cacti, boulders, wells, fences, bridges)
    for (const ov of overlayDraws) {
      drawTileId(ov.tid, ov.gx, ov.gy);
    }

    // Draw Sealed Gates (pulsing crimson/gold rune barrier)
    const gatePulse = isOverview ? 0.5 : 0.45 + Math.sin(now / 190) * 0.18;
    for (const gate of world.gates) {
      if (this.isGateUnlocked(gate)) continue;
      for (const [gx, gy] of gate.tiles) {
        if (gx < minX || gx > maxX || gy < minY || gy > maxY) continue;
        const px = gx * tilePx;
        const py = gy * tilePx;
        ctx.fillStyle = `rgba(185, 28, 28, ${gatePulse.toFixed(2)})`;
        ctx.fillRect(px, py, Math.ceil(tilePx), Math.ceil(tilePx));
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
        ctx.lineWidth = Math.max(1, this.zoom * 0.7);
        ctx.strokeRect(px + 1, py + 1, Math.ceil(tilePx) - 2, Math.ceil(tilePx) - 2);
      }
      const centerTile = gate.tiles[Math.floor(gate.tiles.length / 2)];
      if (centerTile && centerTile[0] >= minX && centerTile[0] <= maxX && centerTile[1] >= minY && centerTile[1] <= maxY) {
        ctx.save();
        ctx.font = `900 ${Math.max(10, Math.round(6 * this.zoom))}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#111827';
        const lbl = `EP ${gate.unlockAtEpisode}`;
        const lx = (centerTile[0] + 0.5) * tilePx;
        const ly = (centerTile[1] + 0.5) * tilePx;
        ctx.strokeText(lbl, lx, ly);
        ctx.fillStyle = '#fde047';
        ctx.fillText(lbl, lx, ly);
        ctx.restore();
      }
    }

    return highDraws;
  }

  private renderHighTiles(
    ctx: CanvasRenderingContext2D,
    highDraws: Array<{ tileId: number; gx: number; gy: number }>,
    tilePx: number,
    batchRegionTint = false,
  ): void {
    const tilesheet = this.assets.tilesheet;
    const artTile = Math.max(TILE_SIZE, Math.round(tilesheet.width / 20));
    const tilesetCols = Math.max(1, Math.floor(tilesheet.width / artTile));
    const ceilTile = Math.ceil(tilePx);

    // Fast path for cleared offscreen high-tile canvas: when all visible high tiles share one tint region,
    // draw straight from tilesheet and apply a single source-atop fill instead of allocating per-tile canvases.
    let singleTintMode: 'snow' | 'swamp' | null = null;
    if (batchRegionTint && highDraws.length > 0) {
      let hasR0 = false;
      let hasR7 = false;
      let hasUntinted = false;
      for (let i = 0; i < highDraws.length; i++) {
        const h = highDraws[i];
        if (h.gx >= 2 && h.gx < 62 && h.gy >= 98) hasR0 = true;
        else if (h.gx >= 66 && h.gx < 126 && h.gy >= 2 && h.gy < 46) hasR7 = true;
        else hasUntinted = true;
      }
      if (hasR0 && !hasR7 && !hasUntinted) singleTintMode = 'snow';
      else if (hasR7 && !hasR0 && !hasUntinted) singleTintMode = 'swamp';
    }

    if (singleTintMode) {
      for (let i = 0; i < highDraws.length; i++) {
        const h = highDraws[i];
        const sx = (h.tileId % tilesetCols) * artTile;
        const sy = Math.floor(h.tileId / tilesetCols) * artTile;
        ctx.drawImage(tilesheet, sx, sy, artTile, artTile, h.gx * tilePx, h.gy * tilePx, ceilTile, ceilTile);
      }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = singleTintMode === 'snow' ? 'rgba(235, 247, 255, 0.24)' : 'rgba(10, 12, 20, 0.78)';
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.restore();
      return;
    }

    for (const h of highDraws) {
      const sx = (h.tileId % tilesetCols) * artTile;
      const sy = Math.floor(h.tileId / tilesetCols) * artTile;
      const inR0 = h.gx >= 2 && h.gx < 62 && h.gy >= 98;
      const inR7 = h.gx >= 66 && h.gx < 126 && h.gy >= 2 && h.gy < 46;
      if (inR0 || inR7) {
        const mode = inR0 ? 'snow' : 'swamp';
        const src = this.getTintedTileOrImg(`ht-${h.tileId}`, tilesheet, sx, sy, artTile, artTile, mode);
        ctx.drawImage(src, 0, 0, artTile, artTile, h.gx * tilePx, h.gy * tilePx, ceilTile, ceilTile);
      } else {
        ctx.drawImage(tilesheet, sx, sy, artTile, artTile, h.gx * tilePx, h.gy * tilePx, ceilTile, ceilTile);
      }
    }
  }

  private drawSiegeCastleBuilding(
    ctx: CanvasRenderingContext2D,
    sc: NonNullable<OpenWorldMapData['siegeCastle']>,
    tilePx: number,
  ): void {
    const leftPx = sc.x * tilePx;
    const topPx = sc.y * tilePx;
    const boxW = sc.w * tilePx;
    const boxH = sc.h * tilePx;
    const drawW = boxW * 0.57;
    const drawH =
      this.siegeCastleImg && this.siegeCastleImg.naturalWidth > 0
        ? drawW * (this.siegeCastleImg.naturalHeight / this.siegeCastleImg.naturalWidth)
        : boxH * 0.59;
    const drawX = leftPx + (boxW - drawW) / 2;
    const drawY = topPx + (boxH - drawH) / 2;
    ctx.save();
    drawSoftContactShadow(ctx, leftPx + boxW / 2, drawY + drawH - tilePx * 0.35, drawW * 0.48, tilePx * 0.58, 0.72);
    if (this.siegeCastleImg && this.siegeCastleImgLoaded) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.siegeCastleImg, drawX, drawY, drawW, drawH);
    }
    ctx.restore();
  }

  private drawWorldVehicleSpot(
    ctx: CanvasRenderingContext2D,
    spot: (typeof WORLD_VEHICLE_SPOTS)[number],
    vImg: HTMLImageElement,
    tilePx: number,
    sceneTime: number,
  ): void {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    const sx = (spot.x - 0.8) * tilePx;
    const sy = (spot.y - 0.9) * tilePx;
    if (spot.kind === 'paraglider') {
      const towerBaseX = spot.x * tilePx;
      const towerBaseY = (spot.y + 0.85) * tilePx;
      const towerH = 2.65 * tilePx;
      const deckW = 2.6 * tilePx;
      const deckY = towerBaseY - towerH;

      drawSoftContactShadow(ctx, towerBaseX + 0.5 * tilePx, towerBaseY + 0.1 * tilePx, deckW * 0.62, 0.34 * tilePx, 0.68);

      ctx.fillStyle = '#57534e';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = Math.max(1.5, 1.5 * this.zoom);
      ctx.fillRect(towerBaseX - 0.72 * tilePx, towerBaseY - 0.55 * tilePx, 2.44 * tilePx, 0.58 * tilePx);
      ctx.strokeRect(towerBaseX - 0.72 * tilePx, towerBaseY - 0.55 * tilePx, 2.44 * tilePx, 0.58 * tilePx);

      ctx.fillStyle = '#78350f';
      ctx.fillRect(towerBaseX - 0.58 * tilePx, deckY + 0.25 * tilePx, 0.26 * tilePx, towerH - 0.75 * tilePx);
      ctx.fillRect(towerBaseX + 1.32 * tilePx, deckY + 0.25 * tilePx, 0.26 * tilePx, towerH - 0.75 * tilePx);
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = Math.max(2, 2.2 * this.zoom);
      ctx.beginPath();
      ctx.moveTo(towerBaseX - 0.45 * tilePx, towerBaseY - 0.55 * tilePx);
      ctx.lineTo(towerBaseX + 1.45 * tilePx, deckY + 0.35 * tilePx);
      ctx.moveTo(towerBaseX + 1.45 * tilePx, towerBaseY - 0.55 * tilePx);
      ctx.lineTo(towerBaseX - 0.45 * tilePx, deckY + 0.35 * tilePx);
      ctx.stroke();

      ctx.fillStyle = '#b45309';
      ctx.fillRect(towerBaseX + 0.22 * tilePx, deckY + 0.25 * tilePx, 0.1 * tilePx, towerH - 0.75 * tilePx);
      ctx.fillRect(towerBaseX + 0.68 * tilePx, deckY + 0.25 * tilePx, 0.1 * tilePx, towerH - 0.75 * tilePx);
      for (let rungY = deckY + 0.55 * tilePx; rungY < towerBaseY - 0.6 * tilePx; rungY += 0.34 * tilePx) {
        ctx.fillRect(towerBaseX + 0.22 * tilePx, rungY, 0.56 * tilePx, 0.09 * tilePx);
      }

      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = Math.max(1.5, 1.5 * this.zoom);
      ctx.fillRect(towerBaseX - 0.8 * tilePx, deckY, deckW, 0.36 * tilePx);
      ctx.strokeRect(towerBaseX - 0.8 * tilePx, deckY, deckW, 0.36 * tilePx);

      const wave = Math.sin(sceneTime * 0.008 + spot.x) * (0.16 * tilePx);
      ctx.fillStyle = '#e7e5e4';
      ctx.fillRect(towerBaseX + 1.52 * tilePx, deckY - 1.15 * tilePx, 0.1 * tilePx, 1.15 * tilePx);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(towerBaseX + 1.62 * tilePx, deckY - 1.12 * tilePx);
      ctx.lineTo(towerBaseX + 2.38 * tilePx, deckY - 0.96 * tilePx + wave);
      ctx.lineTo(towerBaseX + 2.32 * tilePx, deckY - 0.72 * tilePx + wave);
      ctx.lineTo(towerBaseX + 1.62 * tilePx, deckY - 0.82 * tilePx);
      ctx.closePath();
      ctx.fill();

      const sw = 2.4 * tilePx;
      const sh = sw * (vImg.naturalHeight / Math.max(1, vImg.naturalWidth));
      ctx.drawImage(vImg, towerBaseX - 0.7 * tilePx, deckY - sh * 0.72, sw, sh);
    } else {
      if (spot.kind === 'ship') {
        ctx.fillStyle = '#78350f';
        ctx.strokeStyle = '#291509';
        ctx.lineWidth = Math.max(1.5, 1.4 * this.zoom);
        ctx.fillRect((spot.x - 0.35) * tilePx, (spot.y - 0.4) * tilePx, 1.7 * tilePx, 2.5 * tilePx);
        ctx.strokeRect((spot.x - 0.35) * tilePx, (spot.y - 0.4) * tilePx, 1.7 * tilePx, 2.5 * tilePx);
        for (let py = 0; py < 5; py++) {
          ctx.fillStyle = py % 2 === 0 ? '#92400e' : '#b45309';
          ctx.fillRect((spot.x - 0.25) * tilePx, (spot.y - 0.25 + py * 0.46) * tilePx, 1.5 * tilePx, 0.32 * tilePx);
        }
      }
      const sw = (spot.kind === 'ship' || spot.kind === 'carriage' ? 2.8 : 2.3) * tilePx;
      const sh = sw * (vImg.naturalHeight / Math.max(1, vImg.naturalWidth));
      ctx.drawImage(vImg, sx, sy, sw, sh);
      if (spot.kind === 'ship') {
        const shipImg = this.assets.images.get('veh-ship');
        if (shipImg) {
          const bob = Math.sin(sceneTime * 0.003 + spot.x) * (1.2 * this.zoom);
          ctx.drawImage(shipImg, sx + 0.35 * tilePx, sy + 0.75 * tilePx + bob, 2.5 * tilePx, 2.5 * tilePx);
        }
      }
    }
    ctx.restore();
  }

  private ensureWorldMapStaticCache(
    tilePx: number,
    camPxX: number,
    camPxY: number,
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
    now: number,
  ): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const world = this.assets.world;
    if (world.siegeCastle && !this.siegeCastleImg && typeof Image !== 'undefined') {
      const img = new Image();
      img.onload = () => {
        this.siegeCastleImgLoaded = true;
      };
      img.src = '/quest-assets/buildings/siege_castle.webp';
      this.siegeCastleImg = img;
    }
    let unlockedCount = 0;
    for (const g of world.gates) {
      if (this.isGateUnlocked(g)) unlockedCount++;
    }
    const cacheKey = `${this.width}x${this.height}:${this.viewportW}x${this.viewportH}:${this.dpr}:${this.zoom}:${camPxX},${camPxY}:${this.siegeCastleImgLoaded ? 1 : 0}:${this.assets.images.size}:${unlockedCount}`;
    if (this.worldMapCacheCanvas && this.worldMapCacheKey === cacheKey) {
      return this.worldMapCacheCanvas;
    }
    const canvas = this.worldMapCacheCanvas || document.createElement('canvas');
    const targetW = Math.max(1, Math.round(this.viewportW * this.dpr));
    const targetH = Math.max(1, Math.round(this.viewportH * this.dpr));
    if (canvas.width !== targetW) canvas.width = targetW;
    if (canvas.height !== targetH) canvas.height = targetH;
    const cctx = canvas.getContext('2d');
    if (!cctx) return null;

    cctx.save();
    cctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    cctx.imageSmoothingEnabled = false;
    cctx.fillStyle = UNIFIED_OCEAN_COLOR;
    cctx.fillRect(0, 0, this.viewportW, this.viewportH);
    cctx.translate(-camPxX, -camPxY);

    const highDraws = this.renderFieldTerrainPass(cctx, tilePx, minX, minY, maxX, maxY, 0, now, true);

    for (const lm of world.landmarks || []) {
      if (lm.x + lm.wTiles < minX || lm.x > maxX || lm.y + lm.hTiles < minY || lm.y > maxY) continue;
      const bImg = this.assets.images.get(`bldg-${lm.key}`);
      if (!bImg) continue;
      cctx.save();
      cctx.imageSmoothingEnabled = true;
      cctx.drawImage(bImg, 0, 0, bImg.width, bImg.height, lm.x * tilePx, lm.y * tilePx, lm.wTiles * tilePx, lm.hTiles * tilePx);
      cctx.restore();
    }
    if (world.siegeCastle) {
      const sc = world.siegeCastle;
      if (sc.x + sc.w + 4 >= minX && sc.x - 4 <= maxX && sc.y + sc.h + 4 >= minY && sc.y - 4 <= maxY) {
        this.drawSiegeCastleBuilding(cctx, sc, tilePx);
      }
    }
    for (const spot of WORLD_VEHICLE_SPOTS) {
      if (spot.x + 3 < minX || spot.x - 3 > maxX || spot.y + 3 < minY || spot.y - 3 > maxY) continue;
      const key =
        spot.kind === 'ship'
          ? 'veh-harbor_dock'
          : spot.kind === 'paraglider'
            ? 'veh-cliff_launch'
            : `veh-${spot.kind}`;
      const vImg = this.assets.images.get(key);
      if (!vImg) continue;
      this.drawWorldVehicleSpot(cctx, spot, vImg, tilePx, 0);
    }

    this.renderHighTiles(cctx, highDraws, tilePx);
    cctx.restore();

    this.worldMapCacheCanvas = canvas;
    this.worldMapCacheKey = cacheKey;
    return canvas;
  }

  private ensureFieldTerrainCache(
    tilePx: number,
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
  ): NonNullable<BrowserQuestEngine['fieldCacheMeta']> | null {
    if (typeof document === 'undefined') return null;
    const world = this.assets.world;
    let unlockedGates = 0;
    for (const g of world.gates) {
      if (this.isGateUnlocked(g)) unlockedGates++;
    }
    const meta = this.fieldCacheMeta;
    if (
      meta &&
      this.fieldBgCacheCanvas &&
      meta.zoom === this.zoom &&
      meta.dpr === this.dpr &&
      meta.unlockedGates === unlockedGates &&
      minX >= meta.minX &&
      maxX <= meta.maxX &&
      minY >= meta.minY &&
      maxY <= meta.maxY
    ) {
      return meta;
    }

    const PAD = this.viewportW < 640 ? 5 : 6;
    const cMinX = Math.max(0, minX - PAD);
    const cMinY = Math.max(0, minY - PAD);
    const cMaxX = Math.min(this.width - 1, maxX + PAD);
    const cMaxY = Math.min(this.height - 1, maxY + PAD);

    const cacheDpr = Math.min(2, Math.max(1, this.dpr));
    const logicalW = (cMaxX - cMinX + 1) * tilePx;
    const logicalH = (cMaxY - cMinY + 1) * tilePx;
    const texW = Math.max(1, Math.ceil(logicalW * cacheDpr));
    const texH = Math.max(1, Math.ceil(logicalH * cacheDpr));

    const bgCanvas = this.fieldBgCacheCanvas || document.createElement('canvas');
    if (bgCanvas.width !== texW) bgCanvas.width = texW;
    if (bgCanvas.height !== texH) bgCanvas.height = texH;
    const bctx = bgCanvas.getContext('2d');
    if (!bctx) return null;

    bctx.save();
    bctx.setTransform(cacheDpr, 0, 0, cacheDpr, -cMinX * tilePx * cacheDpr, -cMinY * tilePx * cacheDpr);
    bctx.imageSmoothingEnabled = false;
    bctx.fillStyle = UNIFIED_OCEAN_COLOR;
    bctx.fillRect(cMinX * tilePx, cMinY * tilePx, logicalW, logicalH);

    const tilesheet = this.assets.tilesheet;
    const artTile = Math.max(TILE_SIZE, Math.round(tilesheet.width / 20));
    const tilesetCols = Math.max(1, Math.floor(tilesheet.width / artTile));

    const highDraws: Array<{ tileId: number; gx: number; gy: number }> = [];
    const staticOverlays: Array<{ tid: number; gx: number; gy: number }> = [];
    const waterCells: Array<{ gx: number; gy: number; cellIdx: number }> = [];
    const animTiles: Array<{ tid: number; gx: number; gy: number }> = [];
    const animPalace: Array<{ kind: string; gx: number; gy: number }> = [];
    const blackLava: Array<{ gx: number; gy: number }> = [];

    const drawStaticTile = (tid: number, gx: number, gy: number) => {
      const tileId = tid - 1;
      if (tileId < 0) return;
      if (this.highSet.has(tid)) {
        highDraws.push({ tileId, gx, gy });
        return;
      }
      const sx = (tileId % tilesetCols) * artTile;
      const sy = Math.floor(tileId / tilesetCols) * artTile;
      bctx.drawImage(
        tilesheet,
        sx,
        sy,
        artTile,
        artTile,
        gx * tilePx,
        gy * tilePx,
        Math.ceil(tilePx),
        Math.ceil(tilePx),
      );
    };

    const siegeBox = world.siegeCastle;
    const isAnimPalaceKind = (k: string) =>
      k === 'r6_window' || k === 'r6_brazier' || k === 'r8_window' || k === 'r8_moat' || k === 'r8_brazier';

    for (let gy = cMinY; gy <= cMaxY; gy++) {
      for (let gx = cMinX; gx <= cMaxX; gx++) {
        const cellIdx = gy * this.width + gx;
        if (
          siegeBox &&
          gx >= siegeBox.x &&
          gx < siegeBox.x + siegeBox.w &&
          gy >= siegeBox.y &&
          gy < siegeBox.y + siegeBox.h
        ) {
          const px = gx * tilePx;
          const py = gy * tilePx;
          bctx.fillStyle = (gx + gy) % 2 === 0 ? '#5b564e' : '#524d46';
          bctx.fillRect(px, py, Math.ceil(tilePx), Math.ceil(tilePx));
          bctx.strokeStyle = 'rgba(28, 25, 23, 0.25)';
          bctx.lineWidth = Math.max(0.5, this.zoom * 0.4);
          bctx.strokeRect(px, py, Math.ceil(tilePx), Math.ceil(tilePx));
          continue;
        }
        const palaceKind = world.palaceCells?.[String(cellIdx)];
        if (palaceKind && world.palaceCells) {
          if (isAnimPalaceKind(palaceKind)) {
            animPalace.push({ kind: palaceKind, gx, gy });
          } else {
            this.drawPalaceOrCastleTile(bctx, palaceKind, gx, gy, tilePx, 0, world.palaceCells);
          }
          continue;
        }

        const raw = world.data[cellIdx];
        if (raw === undefined || raw === null) continue;

        const baseTid = typeof raw === 'number' ? raw : raw[0];
        const scenery = world.sceneryTiles?.[baseTid];

        if (Array.isArray(raw)) {
          let hasStaticOverlay = false;
          for (let oi = 1; oi < raw.length; oi++) {
            const otid = raw[oi];
            if (otid <= 0) continue;
            if (this.highSet.has(otid)) {
              highDraws.push({ tileId: otid - 1, gx, gy });
            } else {
              const oAnim = world.animated[String(otid)];
              if (oAnim && oAnim.l > 1) {
                animTiles.push({ tid: otid, gx, gy });
              } else {
                hasStaticOverlay = true;
                staticOverlays.push({ tid: otid, gx, gy });
              }
            }
          }
          if (scenery === 'water') {
            waterCells.push({ gx, gy, cellIdx });
          } else if (raw.length > 0 && raw[0] > 0) {
            drawStaticTile(raw[0], gx, gy);
            const bAnim = world.animated[String(raw[0])];
            if (!hasStaticOverlay && !this.highSet.has(raw[0]) && bAnim && bAnim.l > 1) {
              animTiles.push({ tid: raw[0], gx, gy });
            }
          }
        } else if (typeof raw === 'number' && raw > 0) {
          if (scenery === 'water') {
            waterCells.push({ gx, gy, cellIdx });
          } else {
            drawStaticTile(raw, gx, gy);
            const bAnim = world.animated[String(raw)];
            if (!this.highSet.has(raw) && bAnim && bAnim.l > 1) {
              animTiles.push({ tid: raw, gx, gy });
            }
          }
        }

        if (!scenery || scenery === 'water') continue;
        const px = gx * tilePx;
        const py = gy * tilePx;
        const u = tilePx / 16;
        if (scenery === 'glass' && !this.collisionGrid[cellIdx]) {
          const stripe = (gx * 2 + gy + 10) % 18;
          if (stripe < 4) {
            bctx.fillStyle = stripe < 2 ? 'rgba(235, 65, 98, 0.21)' : 'rgba(254, 153, 127, 0.13)';
            bctx.fillRect(px, py, tilePx, tilePx);
          }
        } else if (scenery !== 'glass' && gy < this.height - 1 && !this.collisionGrid[cellIdx + this.width]) {
          bctx.fillStyle = scenery === 'caveWall' ? '#504b71' : '#6b475d';
          bctx.fillRect(px, py + 11 * u, tilePx, u);
          bctx.fillStyle = 'rgba(7, 6, 16, 0.68)';
          bctx.fillRect(px, py + 12 * u, tilePx, 4 * u);
        }
      }
    }

    this.drawRegionGroundFilters(bctx, tilePx, 0, cMinX, cMinY, cMaxX, cMaxY, true);

    if (
      this.blackLavaSet.size > 0 &&
      this.blackLavaBounds &&
      cMaxX >= this.blackLavaBounds.minX &&
      cMinX <= this.blackLavaBounds.maxX &&
      cMaxY >= this.blackLavaBounds.minY &&
      cMinY <= this.blackLavaBounds.maxY
    ) {
      for (const ci of this.blackLavaSet) {
        const gx = ci % this.width;
        const gy = Math.floor(ci / this.width);
        if (gx >= cMinX && gx <= cMaxX && gy >= cMinY && gy <= cMaxY) {
          blackLava.push({ gx, gy });
        }
      }
    }

    const coastCells: Array<{ gx: number; gy: number; n: boolean; s: boolean; w: boolean; e: boolean }> = [];
    const waveCells: Array<{ gx: number; gy: number }> = [];
    if (waterCells.length > 0) {
      const ceilTile = Math.ceil(tilePx) + (this.zoom < 0.5 ? 0.6 : 0);
      bctx.fillStyle = UNIFIED_OCEAN_COLOR;
      for (const wc of waterCells) {
        bctx.fillRect(wc.gx * tilePx, wc.gy * tilePx, ceilTile, ceilTile);
        const { gx, gy, cellIdx } = wc;
        const n = gy > 0 && !this.collisionGrid[cellIdx - this.width];
        const s = gy < this.height - 1 && !this.collisionGrid[cellIdx + this.width];
        const w = gx > 0 && !this.collisionGrid[cellIdx - 1];
        const e = gx < this.width - 1 && !this.collisionGrid[cellIdx + 1];
        if (n || s || w || e) {
          coastCells.push({ gx, gy, n, s, w, e });
        } else {
          waveCells.push({ gx, gy });
        }
      }
    }

    for (const ov of staticOverlays) {
      drawStaticTile(ov.tid, ov.gx, ov.gy);
    }
    bctx.restore();

    const hasHighTiles = highDraws.length > 0;
    let highCanvas = this.fieldHighCacheCanvas;
    if (hasHighTiles) {
      highCanvas = highCanvas || document.createElement('canvas');
      if (highCanvas.width !== texW) highCanvas.width = texW;
      if (highCanvas.height !== texH) highCanvas.height = texH;
      const hctx = highCanvas.getContext('2d');
      if (hctx) {
        hctx.save();
        hctx.setTransform(1, 0, 0, 1, 0, 0);
        hctx.clearRect(0, 0, texW, texH);
        hctx.setTransform(cacheDpr, 0, 0, cacheDpr, -cMinX * tilePx * cacheDpr, -cMinY * tilePx * cacheDpr);
        hctx.imageSmoothingEnabled = false;
        this.renderHighTiles(hctx, highDraws, tilePx, true);
        hctx.restore();
      }
      this.fieldHighCacheCanvas = highCanvas;
    }

    this.fieldBgCacheCanvas = bgCanvas;
    const nextMeta = {
      minX: cMinX,
      minY: cMinY,
      maxX: cMaxX,
      maxY: cMaxY,
      tilePx,
      zoom: this.zoom,
      dpr: this.dpr,
      unlockedGates,
      hasHighTiles,
      animTiles,
      coastCells,
      waveCells,
      animPalace,
      blackLava,
    };
    this.fieldCacheMeta = nextMeta;
    return nextMeta;
  }

  private renderCachedFieldTerrain(
    ctx: CanvasRenderingContext2D,
    tilePx: number,
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
    sceneTime: number,
    now: number,
  ): { highCacheCanvas: HTMLCanvasElement | null; hasHighTiles: boolean; minX: number; minY: number } {
    const world = this.assets.world;
    const meta = this.ensureFieldTerrainCache(tilePx, minX, minY, maxX, maxY);
    if (!meta || !this.fieldBgCacheCanvas) {
      return { highCacheCanvas: null, hasHighTiles: false, minX, minY };
    }

    const cacheDpr = Math.min(2, Math.max(1, meta.dpr));
    ctx.drawImage(
      this.fieldBgCacheCanvas,
      0,
      0,
      this.fieldBgCacheCanvas.width,
      this.fieldBgCacheCanvas.height,
      meta.minX * tilePx,
      meta.minY * tilePx,
      this.fieldBgCacheCanvas.width / cacheDpr,
      this.fieldBgCacheCanvas.height / cacheDpr,
    );

    if (meta.animPalace.length > 0 && world.palaceCells) {
      for (const ap of meta.animPalace) {
        if (ap.gx < minX || ap.gx > maxX || ap.gy < minY || ap.gy > maxY) continue;
        this.drawPalaceOrCastleTile(ctx, ap.kind, ap.gx, ap.gy, tilePx, sceneTime, world.palaceCells);
      }
    }

    if (meta.blackLava.length > 0) {
      for (const bl of meta.blackLava) {
        if (bl.gx < minX || bl.gx > maxX || bl.gy < minY || bl.gy > maxY) continue;
        this.drawBlackLavaCell(ctx, bl.gx, bl.gy, tilePx, sceneTime);
      }
    }

    if (meta.animTiles.length > 0) {
      const tilesheet = this.assets.tilesheet;
      const artTile = Math.max(TILE_SIZE, Math.round(tilesheet.width / 20));
      const tilesetCols = Math.max(1, Math.floor(tilesheet.width / artTile));
      for (const at of meta.animTiles) {
        if (at.gx < minX || at.gx > maxX || at.gy < minY || at.gy > maxY) continue;
        const animDef = world.animated[String(at.tid)];
        if (!animDef || animDef.l <= 1) continue;
        const delay = animDef.d || 160;
        const offset = Math.floor(sceneTime / delay + (at.gx * 2 + at.gy) / 3) % animDef.l;
        const tileId = at.tid - 1 + offset;
        const sx = (tileId % tilesetCols) * artTile;
        const sy = Math.floor(tileId / tilesetCols) * artTile;
        ctx.drawImage(
          tilesheet,
          sx,
          sy,
          artTile,
          artTile,
          at.gx * tilePx,
          at.gy * tilePx,
          Math.ceil(tilePx),
          Math.ceil(tilePx),
        );
      }
    }

    const u = tilePx / 16;
    const showCoastFoam = this.zoom >= 0.28;
    if (showCoastFoam && meta.coastCells.length > 0) {
      for (const wc of meta.coastCells) {
        if (wc.gx < minX || wc.gx > maxX || wc.gy < minY || wc.gy > maxY) continue;
        const px = wc.gx * tilePx;
        const py = wc.gy * tilePx;
        const wave = (sceneTime / 240 + wc.gx * 0.31 + wc.gy * 0.43) % 6;
        const inset = (1 + Math.floor(wave / 2)) * u;
        const span = (6 + ((wc.gx + wc.gy) % 6)) * u;
        ctx.fillStyle = wave < 3.5 ? UNIFIED_OCEAN_FOAM : UNIFIED_OCEAN_WAVE_MID;
        if (wc.n) ctx.fillRect(px + 2 * u, py + inset, span, u);
        if (wc.s) ctx.fillRect(px + 3 * u, py + tilePx - inset - u, span, u);
        if (wc.w) ctx.fillRect(px + inset, py + 3 * u, u, span);
        if (wc.e) ctx.fillRect(px + tilePx - inset - u, py + 2 * u, u, span);
      }
    }

    const waveFrames = getOceanWaveTileFrames();
    if (waveFrames.length > 0 && tilePx >= 2.2 && meta.waveCells.length > 0) {
      const ceilTile = Math.ceil(tilePx) + (this.zoom < 0.5 ? 0.6 : 0);
      for (const wc of meta.waveCells) {
        if (wc.gx < minX || wc.gx > maxX || wc.gy < minY || wc.gy > maxY) continue;
        const waveState = getOceanWaveState(wc.gx, wc.gy, sceneTime);
        if (!waveState) continue;
        const frameCanvas = waveFrames[waveState.frame];
        if (!frameCanvas) continue;
        ctx.globalAlpha = waveState.alpha;
        ctx.drawImage(frameCanvas, wc.gx * tilePx, wc.gy * tilePx, ceilTile, ceilTile);
      }
      ctx.globalAlpha = 1;
    }

    const gatePulse = 0.45 + Math.sin(now / 190) * 0.18;
    for (const gate of world.gates) {
      if (this.isGateUnlocked(gate)) continue;
      let anyVisible = false;
      for (const [gx, gy] of gate.tiles) {
        if (gx < minX || gx > maxX || gy < minY || gy > maxY) continue;
        anyVisible = true;
        const px = gx * tilePx;
        const py = gy * tilePx;
        ctx.fillStyle = `rgba(185, 28, 28, ${gatePulse.toFixed(2)})`;
        ctx.fillRect(px, py, Math.ceil(tilePx), Math.ceil(tilePx));
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
        ctx.lineWidth = Math.max(1, this.zoom * 0.7);
        ctx.strokeRect(px + 1, py + 1, Math.ceil(tilePx) - 2, Math.ceil(tilePx) - 2);
      }
      if (!anyVisible) continue;
      const centerTile = gate.tiles[Math.floor(gate.tiles.length / 2)];
      if (centerTile && centerTile[0] >= minX && centerTile[0] <= maxX && centerTile[1] >= minY && centerTile[1] <= maxY) {
        ctx.save();
        ctx.font = `900 ${Math.max(10, Math.round(6 * this.zoom))}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#111827';
        const lbl = `EP ${gate.unlockAtEpisode}`;
        const lx = (centerTile[0] + 0.5) * tilePx;
        const ly = (centerTile[1] + 0.5) * tilePx;
        ctx.strokeText(lbl, lx, ly);
        ctx.fillStyle = '#fde047';
        ctx.fillText(lbl, lx, ly);
        ctx.restore();
      }
    }

    return {
      highCacheCanvas: this.fieldHighCacheCanvas,
      hasHighTiles: meta.hasHighTiles,
      minX: meta.minX,
      minY: meta.minY,
    };
  }

  private render(now: number): void {
    if (!this.ctx || !this.canvas) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = this.worldMode === 'field' ? UNIFIED_OCEAN_COLOR : '#0c0e14';
    ctx.fillRect(0, 0, this.viewportW, this.viewportH);

    const tilePx = TILE_SIZE * this.zoom;
    const skyInfo =
      (this.worldMode === 'field' || this.worldMode === 'elwin_hub') && !this.worldMapOverview
        ? compute2DSkyVisibility(
            this.cameraY,
            tilePx,
            this.viewportW,
            this.viewportH,
            this.gliderAltitude,
          )
        : null;
    if (skyInfo && skyInfo.maxSkyY > 2) {
      drawSkyHorizonBackdrop(ctx, this.viewportW, this.viewportH, this.worldClockHour, now, skyInfo.maxSkyY);
    }
    let camShakeX = 0;
    let camShakeY = 0;
    if (!this.worldMapOverview && !this.reducedMotion.matches) {
      if (this.fieldShakeTime > 0 && this.fieldShakeDuration > 0) {
        const mag = this.fieldShakeIntensity * (this.fieldShakeTime / this.fieldShakeDuration);
        camShakeX += (Math.random() - 0.5) * 2 * mag;
        camShakeY += (Math.random() - 0.5) * 2 * mag;
      }
      camShakeX += this.fieldCamKickX;
      camShakeY += this.fieldCamKickY;
    }
    const camPxX = Math.floor(this.cameraX * tilePx + camShakeX);
    const camPxY = Math.floor(this.cameraY * tilePx + camShakeY);

    const minX = Math.max(0, Math.floor(this.cameraX) - 1);
    const minY = Math.max(0, Math.floor(this.cameraY) - 1);
    const maxX = Math.min(this.width - 1, Math.ceil(this.cameraX + this.viewportW / tilePx) + 1);
    const maxY = Math.min(this.height - 1, Math.ceil(this.cameraY + this.viewportH / tilePx) + 1);

    const drawFrame = (img: HTMLImageElement, sx: number, sy: number, sw: number, sh: number,
      x: number, y: number, w: number, h: number) => {
      ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    };
    const world = this.assets.world;
    const sceneTime = this.reducedMotion.matches ? 0 : now;

    if (this.worldMode === 'field' && this.worldMapOverview) {
      const cachedMap = this.ensureWorldMapStaticCache(tilePx, camPxX, camPxY, minX, minY, maxX, maxY, now);
      if (cachedMap) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(cachedMap, 0, 0);
        ctx.restore();
      }
      // Subtle atmospheric sea vignette & antique nautical latitude/longitude grid for cartographic depth
      ctx.save();
      const mapVig = ctx.createRadialGradient(
        this.viewportW * 0.5,
        this.viewportH * 0.46,
        Math.min(this.viewportW, this.viewportH) * 0.24,
        this.viewportW * 0.5,
        this.viewportH * 0.48,
        Math.max(this.viewportW, this.viewportH) * 0.78,
      );
      mapVig.addColorStop(0, 'rgba(6, 12, 24, 0)');
      mapVig.addColorStop(0.68, 'rgba(8, 15, 28, 0.24)');
      mapVig.addColorStop(1, 'rgba(5, 10, 20, 0.62)');
      ctx.fillStyle = mapVig;
      ctx.fillRect(0, 0, this.viewportW, this.viewportH);

      ctx.strokeStyle = 'rgba(226, 204, 166, 0.08)';
      ctx.lineWidth = 1;
      const gridStep = this.viewportW < 520 ? 72 : 96;
      for (let gx = gridStep; gx < this.viewportW; gx += gridStep) {
        ctx.beginPath();
        ctx.moveTo(gx + 0.5, 0);
        ctx.lineTo(gx + 0.5, this.viewportH);
        ctx.stroke();
      }
      for (let gy = gridStep; gy < this.viewportH; gy += gridStep) {
        ctx.beginPath();
        ctx.moveTo(0, gy + 0.5);
        ctx.lineTo(this.viewportW, gy + 0.5);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(-camPxX, -camPxY);

    if (this.worldMode !== 'field') {
      if (this.fieldBgCacheCanvas) this.clearFieldTerrainCache();
      this.renderHubOrTavernScene(ctx, tilePx, now, sceneTime, drawFrame, camPxX);
      ctx.restore();
      if (this.worldMode === 'elwin_hub' && !this.worldMapOverview) {
        drawSkyCelestialBody(ctx, this.viewportW, this.viewportH, this.worldClockHour, now, skyInfo);
      }
      this.drawLivePeerEdgeIndicators(ctx, tilePx, camPxX, camPxY, now);
      ctx.restore();
      return;
    }

    let cachedHighInfo: {
      highCacheCanvas: HTMLCanvasElement | null;
      hasHighTiles: boolean;
      minX: number;
      minY: number;
    } | null = null;
    if (!this.worldMapOverview) {
      cachedHighInfo = this.renderCachedFieldTerrain(ctx, tilePx, minX, minY, maxX, maxY, sceneTime, now);
      this.renderGroundCloudShadows(ctx, tilePx, camPxX, camPxY, sceneTime, false);
    } else {
      if (this.fieldBgCacheCanvas) {
        this.clearFieldTerrainCache();
      }
      this.renderGroundCloudShadows(ctx, tilePx, camPxX, camPxY, sceneTime, true);
    }

    // Draw subtle gold Quest Route Dots from player toward Main Quest (!) goal
    const obj = this.getStageObjective();
    const goalDist = manhattan(this.player.gridX, this.player.gridY, obj.goalX, obj.goalY);
    if (goalDist >= 3) {
      const steps = Math.min(8, Math.floor(goalDist));
      const dx = obj.goalX - this.player.gridX;
      const dy = obj.goalY - this.player.gridY;
      const len = Math.max(1, Math.hypot(dx, dy));
      const dotR = Math.max(2, this.zoom * 1.4);
      for (let s = 1; s <= steps; s++) {
        const px = (this.player.gridX + (dx / len) * (s * 1.4) + 0.5) * tilePx;
        const py = (this.player.gridY + (dy / len) * (s * 1.4) + 0.5) * tilePx;
        ctx.fillStyle = `rgba(250, 204, 21, ${0.7 - s * 0.06})`;
        ctx.beginPath();
        ctx.arc(px, py, dotR, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (this.tapMarker && this.tapMarker.expiresAt > now) {
      ctx.save();
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.85)';
      ctx.lineWidth = Math.max(2, this.zoom);
      ctx.strokeRect(
        this.tapMarker.x * tilePx + 2,
        this.tapMarker.y * tilePx + 2,
        tilePx - 4,
        tilePx - 4,
      );
      ctx.restore();
    }

    // Dropped unbanked gold pile on death (Dimensional Coin Stack & Beacon)
    if (this.save.droppedGoldPile && this.save.droppedGoldPile.amount > 0) {
      const gx = this.save.droppedGoldPile.x * tilePx + tilePx * 0.5;
      const gy = this.save.droppedGoldPile.y * tilePx + tilePx * 0.5;
      const bob = Math.sin(now * 0.004) * (1.8 * this.zoom);
      ctx.save();
      // Vertical golden reclaim pillar
      const beam = ctx.createLinearGradient(gx, gy - tilePx * 2.2, gx, gy + tilePx * 0.2);
      beam.addColorStop(0, 'rgba(250, 204, 21, 0)');
      beam.addColorStop(0.65, 'rgba(250, 204, 21, 0.36)');
      beam.addColorStop(1, 'rgba(254, 249, 195, 0.72)');
      ctx.fillStyle = beam;
      ctx.fillRect(gx - tilePx * 0.18, gy - tilePx * 2.2, tilePx * 0.36, tilePx * 2.4);
      // Subtle feathered ground shadow
      drawSoftContactShadow(ctx, gx, gy + tilePx * 0.24, tilePx * 0.36, tilePx * 0.13, 0.64);
      // 3 stacked golden coins
      for (const [ox, oy] of [
        [-tilePx * 0.16, tilePx * 0.1],
        [tilePx * 0.16, tilePx * 0.12],
        [0, 0],
      ]) {
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.ellipse(gx + ox, gy + oy + bob + 1.5, tilePx * 0.18, tilePx * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = Math.max(1, this.zoom * 0.6);
        ctx.beginPath();
        ctx.ellipse(gx + ox, gy + oy + bob, tilePx * 0.17, tilePx * 0.13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.font = `900 ${Math.max(10, Math.round(5.5 * this.zoom))}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.88)';
      ctx.strokeText(`${this.save.droppedGoldPile.amount}G`, gx, gy - tilePx * 0.38 + bob);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(`${this.save.droppedGoldPile.amount}G`, gx, gy - tilePx * 0.38 + bob);
      ctx.restore();
    }

    // Diablo-style swirling field portal VFX
    if (this.portalVisual && now - this.portalVisual.createdAt < 2500) {
      this.drawDiabloPortal(
        ctx,
        (this.portalVisual.x + 0.5) * tilePx,
        (this.portalVisual.y + 0.5) * tilePx,
        tilePx,
        this.portalVisual.color,
        now,
      );
    }

    // World & Stage Chests
    const chestImg = this.assets.images.get('chest');
    for (const chest of this.chests) {
      if (chest.opened) continue;
      if (chest.gridX < minX || chest.gridX > maxX || chest.gridY < minY || chest.gridY > maxY) continue;
      if (chestImg) {
        const cw = chestImg.naturalWidth || 16;
        const ch = chestImg.naturalHeight || 16;
        drawFrame(chestImg, 0, 0, cw, ch, chest.gridX * tilePx, chest.gridY * tilePx, tilePx, tilePx);
      }
    }

    const sparksImg = this.assets.images.get('sparks');
    const sparksFrame = Math.floor(now / 120) % 6;

    for (const item of this.items) {
      const sprName = getItemSpriteName(item.kind);
      const itemImg = this.assets.images.get(sprName);
      const meta = this.assets.sprites[sprName];
      const w = meta?.width || 16;
      const h = meta?.height || 16;
      const ox = (meta?.offset_x || 0) * this.zoom;
      const oy = (meta?.offset_y || 0) * this.zoom;
      const cx = item.gridX * tilePx + tilePx * 0.5;
      const cy = item.gridY * tilePx + tilePx * 0.5;
      const bob = Math.sin(now * 0.005 + item.gridX) * (1.5 * this.zoom);
      const isGearDrop =
        item.droppedByPlayerKill ||
        item.fromChest ||
        (item.kind !== 'flask' && item.kind !== 'burger' && item.kind !== 'cake');
      const beamCol =
        item.kind === 'goldensword' || item.kind === 'goldenarmor' || item.kind === 'firefox'
          ? 'rgba(251, 146, 60, 0.48)'
          : item.kind === 'redsword' || item.kind === 'redarmor' || item.kind === 'bluesword' || item.kind === 'platearmor'
            ? 'rgba(250, 204, 21, 0.42)'
            : item.droppedByPlayerKill || item.fromChest
              ? 'rgba(56, 189, 248, 0.36)'
              : 'rgba(167, 243, 208, 0.25)';

      if (isGearDrop) {
        const lGrad = ctx.createLinearGradient(cx, cy - tilePx * 1.9, cx, cy + tilePx * 0.25);
        lGrad.addColorStop(0, 'rgba(0,0,0,0)');
        lGrad.addColorStop(1, beamCol);
        ctx.fillStyle = lGrad;
        ctx.fillRect(cx - tilePx * 0.14, cy - tilePx * 1.9, tilePx * 0.28, tilePx * 2.1);
      }
      drawSoftContactShadow(ctx, cx, cy + tilePx * 0.28, tilePx * 0.3, tilePx * 0.11, 0.6);

      const dx = item.gridX * tilePx + ox;
      const dy = item.gridY * tilePx + oy + bob;
      if (itemImg) {
        const ih = itemImg.naturalHeight || h;
        const iw = itemImg.naturalWidth >= ih * 2 ? ih : itemImg.naturalWidth || w;
        drawFrame(itemImg, 0, 0, iw, ih, dx, dy, w * this.zoom, h * this.zoom);
      }
      if (sparksImg) {
        drawFrame(
          sparksImg,
          sparksFrame * 16,
          0,
          16,
          16,
          item.gridX * tilePx,
          item.gridY * tilePx,
          tilePx,
          tilePx,
        );
      }
    }

    // Collect Y-sorted landmarks, props, and actors into reusable zero-allocation frame buffers.
    const visibleActors = this.renderVisibleActorsBuf;
    visibleActors.length = 0;
    const pushVisibleActor = (a: CharacterActor | (CompanionActor & { kind: 'companion' })) => {
      if ('isDead' in a && a.isDead && !a.isDyingAnim) return;
      if (a.gridX < minX - 3 || a.gridX > maxX + 3 || a.gridY < minY - 1 || a.gridY > maxY + 4) return;
      visibleActors.push(a);
    };
    pushVisibleActor(this.player);
    if (this.activeVehicle === 'none' && this.player.vehicle !== 'ship') {
      const cLen = this.companions.length;
      for (let ci = 0; ci < cLen; ci++) {
        const c = this.companions[ci];
        let proxy = this.renderCompanionProxiesBuf[ci];
        if (!proxy) {
          proxy = { ...c, kind: 'companion' as const };
          this.renderCompanionProxiesBuf[ci] = proxy;
        } else {
          Object.assign(proxy, c);
          proxy.kind = 'companion';
        }
        pushVisibleActor(proxy);
      }
      if (this.renderCompanionProxiesBuf.length > cLen) {
        this.renderCompanionProxiesBuf.length = cLen;
      }
    }
    for (const p of this.peers.values()) {
      if ((p.worldMode || 'field') !== 'field') continue;
      pushVisibleActor(p);
    }
    if (!this.worldMapOverview) {
      for (let i = 0; i < this.aiPlayers.length; i++) pushVisibleActor(this.aiPlayers[i]);
      for (let i = 0; i < this.raidAiAllies.length; i++) pushVisibleActor(this.raidAiAllies[i]);
      for (let i = 0; i < this.npcs.length; i++) pushVisibleActor(this.npcs[i]);
      for (let i = 0; i < this.ambientNpcs.length; i++) pushVisibleActor(this.ambientNpcs[i]);
      for (let i = 0; i < this.questMobs.length; i++) pushVisibleActor(this.questMobs[i]);
      for (let i = 0; i < this.eliteMobs.length; i++) pushVisibleActor(this.eliteMobs[i]);
      for (let i = 0; i < this.roamingMobs.length; i++) pushVisibleActor(this.roamingMobs[i]);
    }

    // Render Diablo-style Raid Ground Loot Drops (towering Mythic / Legendary / Rare light beams!)
    for (const drop of this.raidGroundDrops) {
      if (drop.collected) continue;
      if (drop.gridX < minX - 2 || drop.gridX > maxX + 2 || drop.gridY < minY - 2 || drop.gridY > maxY + 2) {
        continue;
      }
      const cx = drop.gridX * tilePx + tilePx * 0.5;
      const cy = drop.gridY * tilePx + tilePx * 0.5;
      const bob = Math.sin(now * 0.006 + drop.gridX * 1.7) * (2.2 * this.zoom);
      const isMythic = drop.item.rarity === 'mythic';
      const isLegendary = drop.item.rarity === 'legendary';
      const beamH = tilePx * (isMythic ? 4.4 : isLegendary ? 3.5 : 2.5);
      const beamW = tilePx * (isMythic ? 0.56 : isLegendary ? 0.42 : 0.28);
      const beamCol = isMythic
        ? 'rgba(244, 63, 94, 0.78)'
        : isLegendary
          ? 'rgba(251, 146, 60, 0.72)'
          : 'rgba(250, 204, 21, 0.56)';
      const coreCol = isMythic ? '#fda4af' : isLegendary ? '#fed7aa' : '#fef08a';
      ctx.save();
      const lGrad = ctx.createLinearGradient(cx, cy - beamH, cx, cy + tilePx * 0.2);
      lGrad.addColorStop(0, 'rgba(0,0,0,0)');
      lGrad.addColorStop(0.55, beamCol);
      lGrad.addColorStop(1, coreCol);
      ctx.fillStyle = lGrad;
      ctx.fillRect(cx - beamW / 2, cy - beamH, beamW, beamH + tilePx * 0.2);

      // Ground glow ring
      ctx.strokeStyle = coreCol;
      ctx.lineWidth = Math.max(1.5, 1.4 * this.zoom);
      ctx.beginPath();
      ctx.ellipse(cx, cy + tilePx * 0.2, tilePx * 0.42, tilePx * 0.18, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Loot orb / gem
      ctx.fillStyle = isMythic ? '#e11d48' : isLegendary ? '#ea580c' : '#eab308';
      ctx.beginPath();
      ctx.arc(cx, cy - tilePx * 0.12 + bob, tilePx * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, 0.9 * this.zoom);
      ctx.stroke();

      // Label tag
      const label = `${isMythic ? '★' : isLegendary ? '◆' : '●'} ${this.lang === 'ko' ? drop.item.nameKo : drop.item.nameEn}`;
      ctx.font = `900 ${Math.max(9, Math.round(4.8 * this.zoom))}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = 'rgba(0,0,0,0.92)';
      ctx.strokeText(label, cx, cy - tilePx * 0.52 + bob);
      ctx.fillStyle = coreCol;
      ctx.fillText(label, cx, cy - tilePx * 0.52 + bob);
      ctx.restore();
    }

    const drawQueue = this.renderDrawQueueBuf;
    drawQueue.length = 0;
    const queuedNameplates = this.renderNameplatesBuf;
    queuedNameplates.length = 0;

    // Giant Periodic World Raid Boss (colossal multi-motion sprite + AoE telegraph + overhead bar)
    if (this.worldRaid && this.worldRaid.status === 'active') {
      const raid = this.worldRaid;
      if (!this.assets.sheets.get(`raid_${raid.def.kind}`)) {
        void ensureWorldRaidAssetsLoaded(this.assets, raid.def.kind);
      }
      if (raid.gridX >= minX - 6 && raid.gridX <= maxX + 6 && raid.gridY >= minY - 6 && raid.gridY <= maxY + 6) {
        drawQueue.push({
          sortY: raid.y + 8,
          draw: () => {
            const cx = (raid.x / TILE_SIZE + 0.5) * tilePx;
            const cy = (raid.y / TILE_SIZE + 0.5) * tilePx;
            const spriteKey = raid.def.sprites[raid.animState] || raid.def.sprites.idle;
            const bossImg =
              this.assets.images.get(spriteKey) || this.assets.images.get(raid.def.sprites.idle);

            ctx.save();
            // 1. Telegraphed AoE danger zone on ground when charging
            if (raid.aoeChargingUntil > now) {
              const progress = Math.max(0, Math.min(1, 1 - (raid.aoeChargingUntil - now) / 1500));
              const aoeX = (raid.aoeCenterX + 0.5) * tilePx;
              const aoeY = (raid.aoeCenterY + 0.5) * tilePx;
              const rad = raid.def.aoeRadiusTiles * tilePx;
              ctx.fillStyle = raid.def.aoeColor;
              ctx.beginPath();
              ctx.arc(aoeX, aoeY, rad * (0.25 + 0.75 * progress), 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = raid.def.aoeBorderColor;
              ctx.lineWidth = Math.max(2.5, 2.5 * this.zoom);
              ctx.setLineDash([8, 6]);
              ctx.beginPath();
              ctx.arc(aoeX, aoeY, rad, 0, Math.PI * 2);
              ctx.stroke();
              ctx.setLineDash([]);
            }

            // 2. Subtle feathered boss contact shadow
            const drawW = raid.def.scaleTiles * tilePx;
            drawSoftContactShadow(ctx, cx, cy + tilePx * 0.55, drawW * 0.45, drawW * 0.14, 0.84);

            // 3. Multi-motion boss sprite (prefer 8x3 Zelda chibi sprite sheet, fallback to static pose)
            const raidSheetKey = `raid_${raid.def.kind}`;
            const raidSheet = this.assets.sheets.get(raidSheetKey);
            const raidMeta = this.assets.sheetsMeta[raidSheetKey];
            const bob =
              raid.animState === 'move'
                ? Math.abs(Math.sin(now * 0.012)) * (-tilePx * 0.25)
                : raid.animState === 'attack'
                  ? -tilePx * 0.18
                  : Math.sin(now * 0.004) * (tilePx * 0.08);
            const scaleBoost = raid.animState === 'attack' ? 1.07 : 1.0;

            ctx.save();
            ctx.translate(cx, cy + tilePx * 0.55 + bob);
            if (
              raidSheet &&
              raidMeta &&
              ('naturalWidth' in raidSheet ? raidSheet.naturalWidth : raidSheet.width) > 0
            ) {
              // 8x3 sprites naturally face RIGHT; mirror horizontally when facing LEFT
              if (raid.orientation === 'left') {
                ctx.scale(-scaleBoost, scaleBoost);
              } else {
                ctx.scale(scaleBoost, scaleBoost);
              }
              const isRaidHitFlashing = raid.hitFlashUntil > now;
              if (isRaidHitFlashing) {
                ctx.globalAlpha = 0.74;
              }
              const row =
                raid.animState === 'attack'
                  ? raidMeta.atkRow
                  : raid.animState === 'move'
                    ? raidMeta.walkRow
                    : raidMeta.idleRow;
              const frames =
                raid.animState === 'attack'
                  ? raidMeta.atkFrames
                  : raid.animState === 'move'
                    ? raidMeta.walkFrames
                    : raidMeta.idleFrames;
              const col = Math.floor(now / 110) % Math.max(1, frames);
              const sx = col * raidMeta.frameW;
              const sy = row * raidMeta.frameH;
              ctx.drawImage(
                raidSheet,
                sx,
                sy,
                raidMeta.frameW,
                raidMeta.frameH,
                -drawW / 2,
                -drawW * 0.92,
                drawW,
                drawW,
              );
              if (isRaidHitFlashing) {
                ctx.globalAlpha = 0.42;
                ctx.strokeStyle = '#fef08a';
                ctx.lineWidth = Math.max(2, this.zoom * 2.2);
                ctx.beginPath();
                ctx.arc(0, -drawW * 0.44, drawW * 0.42, 0, Math.PI * 2);
                ctx.stroke();
              }
            } else if (bossImg && bossImg.naturalWidth > 0) {
              if (raid.orientation === 'right') {
                ctx.scale(-scaleBoost, scaleBoost);
              } else {
                ctx.scale(scaleBoost, scaleBoost);
              }
              const isRaidHitFlashing = raid.hitFlashUntil > now;
              if (isRaidHitFlashing) {
                ctx.globalAlpha = 0.74;
              }
              const aspect = bossImg.naturalWidth / Math.max(1, bossImg.naturalHeight);
              const w = drawW;
              const h = w / Math.max(0.5, aspect);
              ctx.drawImage(bossImg, -w / 2, -h * 0.88, w, h);
              if (isRaidHitFlashing) {
                ctx.globalAlpha = 0.42;
                ctx.strokeStyle = '#fef08a';
                ctx.lineWidth = Math.max(2, this.zoom * 2.2);
                ctx.beginPath();
                ctx.arc(0, -h * 0.44, w * 0.42, 0, Math.PI * 2);
                ctx.stroke();
              }
            } else {
              // Fallback colossal silhouette if image not loaded yet
              ctx.fillStyle = '#dc2626';
              ctx.beginPath();
              ctx.arc(0, -drawW * 0.35, drawW * 0.34, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();

            // 4. Overhead Giant Boss Nameplate & HP Bar (hidden on World Map Overview to prevent region label overlap)
            if (!this.worldMapOverview) {
              const barW = Math.max(120, drawW * 0.88);
              const barH = Math.max(8, 4.5 * this.zoom);
              const barX = cx - barW / 2;
              const barY = cy - drawW * 0.86;
              const hpPct = Math.max(0, Math.min(1, raid.hp / Math.max(1, raid.maxHp)));

              ctx.fillStyle = 'rgba(12, 8, 8, 0.88)';
              ctx.fillRect(barX - 2, barY - 2, barW + 4, barH + 4);
              ctx.fillStyle = '#7f1d1d';
              ctx.fillRect(barX, barY, barW, barH);
              ctx.fillStyle = '#ef4444';
              ctx.fillRect(barX, barY, barW * hpPct, barH);
              ctx.strokeStyle = '#fbbf24';
              ctx.lineWidth = 1.5;
              ctx.strokeRect(barX - 2, barY - 2, barW + 4, barH + 4);

              const bossName = this.lang === 'ko' ? raid.def.nameKo : raid.def.nameEn;
              ctx.font = `900 ${Math.max(11, Math.round(6 * this.zoom))}px ui-monospace, monospace`;
              ctx.textAlign = 'center';
              ctx.lineWidth = 3;
              ctx.strokeStyle = 'rgba(0, 0, 0, 0.92)';
              ctx.strokeText(`★ ${bossName}`, cx, barY - 6);
              ctx.fillStyle = '#fde047';
              ctx.fillText(`★ ${bossName}`, cx, barY - 6);
            }
            ctx.restore();
          },
        });
      }
    }

    // Only custom BrowserQuest-style 16x16 pixel landmark (baked into World Map cache when overview active)
    if (!this.worldMapOverview) {
      for (const lm of world.landmarks || []) {
        if (lm.x + lm.wTiles < minX || lm.x > maxX || lm.y + lm.hTiles < minY || lm.y > maxY) continue;
        const bImg = this.assets.images.get(`bldg-${lm.key}`);
        if (!bImg) continue;
        drawQueue.push({
          sortY: (lm.y + lm.hTiles * 0.72) * TILE_SIZE,
          draw: () => {
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(
              bImg,
              0,
              0,
              bImg.width,
              bImg.height,
              lm.x * tilePx,
              lm.y * tilePx,
              lm.wTiles * tilePx,
              lm.hTiles * tilePx,
            );
            ctx.imageSmoothingEnabled = false;
          },
        });
      }
    }

    // 3-Zone Base Village Zone Signs & Building Signs (hidden in zoomed-out World Map Overview)
    if (!this.worldMapOverview) {
      for (const zs of world.hubZoneSigns || []) {
      if (zs.x + 8 < minX || zs.x - 8 > maxX || zs.y + 4 < minY || zs.y - 4 > maxY) continue;
      drawQueue.push({
        sortY: (zs.y + 1.5) * TILE_SIZE,
        draw: () => {
          const sx = (zs.x + 0.5) * tilePx;
          const sy = (zs.y + 0.5) * tilePx;
          // Wooden post
          ctx.fillStyle = '#5c3a1e';
          ctx.fillRect(sx - 3, sy - 6, 6, 18);
          ctx.strokeStyle = '#231e19';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(sx - 3, sy - 6, 6, 18);
          // Signboard: measure both title and subtitle once and cache in nameplateWidthCache
          const title = this.lang === 'ko' ? `◆ ${zs.labelKo} ◆` : `◆ ${zs.labelEn} ◆`;
          const sub = this.lang === 'ko' ? zs.subKo : zs.subEn;
          const titleFont = `900 ${Math.max(12, Math.round(5.6 * this.zoom))}px ui-monospace, monospace`;
          const subFont = `700 ${Math.max(9, Math.round(3.8 * this.zoom))}px ui-monospace, monospace`;
          const titleCacheKey = `${titleFont}:${title}`;
          let titleW = this.nameplateWidthCache.get(titleCacheKey);
          if (titleW === undefined) {
            ctx.font = titleFont;
            titleW = ctx.measureText(title).width;
            if (this.nameplateWidthCache.size >= 512) this.nameplateWidthCache.clear();
            this.nameplateWidthCache.set(titleCacheKey, titleW);
          }
          const subCacheKey = `${subFont}:${sub}`;
          let subW = this.nameplateWidthCache.get(subCacheKey);
          if (subW === undefined) {
            ctx.font = subFont;
            subW = ctx.measureText(sub).width;
            if (this.nameplateWidthCache.size >= 512) this.nameplateWidthCache.clear();
            this.nameplateWidthCache.set(subCacheKey, subW);
          }
          const tw = Math.max(titleW + 24, subW + 24, 128);
          const bh = 32;
          const bx = sx - tw / 2;
          const by = sy - 34;
          ctx.fillStyle = '#ddd7c2';
          ctx.fillRect(bx, by, tw, bh);
          ctx.strokeStyle = '#231e19';
          ctx.lineWidth = 2.2;
          ctx.strokeRect(bx, by, tw, bh);
          ctx.fillStyle = zs.color;
          ctx.fillRect(bx + 2, by + 2, tw - 4, 4);
          ctx.textAlign = 'center';
          ctx.font = titleFont;
          ctx.fillStyle = '#231f1a';
          ctx.fillText(title, sx, by + 17);
          ctx.font = subFont;
          ctx.fillStyle = '#524b3e';
          ctx.fillText(sub, sx, by + 28);
          ctx.textAlign = 'left';
        },
      });
    }

    // 3-Zone Base Village Building Signs & Fluttering Flags
    for (const fac of world.hubFacilities || []) {
      if (fac.x + 10 < minX || fac.x - 4 > maxX || fac.y + 12 < minY || fac.y - 4 > maxY) continue;
      drawQueue.push({
        sortY: (fac.y + 9.5) * TILE_SIZE,
        draw: () => {
          const cx = (fac.x + 3.4) * tilePx;
          if (fac.id === 'class_sanctuary') {
            const bldgImg = this.assets.images.get('elwin-house-gold') || this.assets.images.get('town-hall');
            const houseSize = 5.4 * tilePx;
            const bx = cx;
            const by = (fac.y + 4.2) * tilePx;
            ctx.save();
            ctx.fillStyle = 'rgba(16, 185, 129, 0.24)';
            ctx.beginPath();
            ctx.ellipse(bx, by + houseSize * 0.28, houseSize * 0.48, Math.max(8, houseSize * 0.16), 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(16, 185, 129, 0.85)';
            ctx.lineWidth = 2;
            ctx.stroke();
            if (bldgImg && bldgImg.complete && bldgImg.naturalWidth > 0) {
              ctx.drawImage(bldgImg, bx - houseSize * 0.5, by - houseSize * 0.58, houseSize, houseSize);
            }
            ctx.restore();
          } else {
            const facImg = this.assets.images.get(`fac-${fac.id}`);
            if (facImg && facImg.complete && facImg.naturalWidth > 0) {
              const houseSize = 5.2 * tilePx;
              const bx = cx;
              const by = (fac.y + 4.2) * tilePx;
              ctx.save();
              ctx.imageSmoothingEnabled = true;
              ctx.drawImage(facImg, bx - houseSize * 0.5, by - houseSize * 0.58, houseSize, houseSize);
              ctx.restore();
            }
          }
          const topY = (fac.y + 0.6) * tilePx;
          const wave = Math.sin(now / 220 + fac.x * 0.4) * 3;
          // Flagpole + fluttering flag on roof
          const fx = cx + 18;
          const fy = topY - 12;
          ctx.strokeStyle = '#231e19';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(fx, fy + 22);
          ctx.lineTo(fx, fy - 4);
          ctx.stroke();
          ctx.fillStyle = fac.flagColor;
          ctx.beginPath();
          ctx.moveTo(fx + 1, fy - 3);
          ctx.lineTo(fx + 18, fy + 1 + wave * 0.45);
          ctx.lineTo(fx + 15, fy + 6 + wave * 0.35);
          ctx.lineTo(fx + 18, fy + 10 + wave * 0.45);
          ctx.lineTo(fx + 1, fy + 11);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#231e19';
          ctx.lineWidth = 1.2;
          ctx.stroke();

          // Parchment Hanging Signboard above door
          const label = this.lang === 'ko' ? fac.labelKo : fac.labelEn;
          const signFont = `900 ${Math.max(10, Math.round(4.6 * this.zoom))}px ui-monospace, monospace`;
          ctx.font = signFont;
          const signCacheKey = `${signFont}:${label}`;
          let labelW = this.nameplateWidthCache.get(signCacheKey);
          if (labelW === undefined) {
            labelW = ctx.measureText(label).width;
            if (this.nameplateWidthCache.size >= 512) this.nameplateWidthCache.clear();
            this.nameplateWidthCache.set(signCacheKey, labelW);
          }
          const sw = Math.max(labelW + 16, 56);
          const sh = 20;
          const sx = cx - sw / 2;
          const sy = (fac.doorY - 2.4) * tilePx;
          ctx.fillStyle = '#ddd7c2';
          ctx.fillRect(sx, sy, sw, sh);
          ctx.strokeStyle = '#231e19';
          ctx.lineWidth = 2;
          ctx.strokeRect(sx, sy, sw, sh);
          ctx.fillStyle = fac.flagColor;
          ctx.fillRect(sx + 2, sy + 2, 4, sh - 4);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#231f1a';
          ctx.fillText(label, cx + 2, sy + 14);
          ctx.textAlign = 'left';
        },
      });
    }

    // 4 Elwin Base Village Town-Management Buildings (마을 회관, 서리 광산, 엘윈 농장, 항구 교역소)
    // Placed along the southern beach coastline (y=211.5..215.2); Harbor Trading Post meets the ocean shore (y=220..221)
    this.fieldTownHouseHitRects = [];
    const fieldTownState = tickTownProduction(this.townOverlayState || loadTownState(), Date.now());
    const FIELD_TOWN_HOUSES: Array<{
      id: TownDistrictId;
      assetKey: string;
      tileX: number;
      tileY: number;
      flagColor: string;
    }> = [
      { id: 'hall', assetKey: 'town-hall', tileX: 132.5, tileY: 211.5, flagColor: '#f59e0b' },
      { id: 'mine', assetKey: 'frost-mine', tileX: 142.5, tileY: 212.5, flagColor: '#60a5fa' },
      { id: 'farm', assetKey: 'elwin-farm', tileX: 149.5, tileY: 212.5, flagColor: '#22c55e' },
      { id: 'trade', assetKey: 'harbor-trade', tileX: 156.5, tileY: 215.2, flagColor: '#38bdf8' },
    ];
    this.worldMapTownFloatingTexts = this.worldMapTownFloatingTexts.filter(
      (ft) => now - ft.createdAt < ft.durationMs,
    );
    for (let i = 0; i < FIELD_TOWN_HOUSES.length; i++) {
      const cfg = FIELD_TOWN_HOUSES[i];
      if (cfg.tileX + 8 < minX || cfg.tileX - 2 > maxX || cfg.tileY + 8 < minY || cfg.tileY - 3 > maxY) {
        continue;
      }
      const def = TOWN_DISTRICT_DEFS[cfg.id];
      const dist = fieldTownState.districts[cfg.id];
      const ready = isDistrictRewardReady(fieldTownState, cfg.id);
      const pendingGold = Math.floor(dist.pendingGold);
      const isSelected = this.selectedTownDistrictId === cfg.id;

      const houseW = 6.0 * tilePx;
      const houseH = 6.0 * tilePx;
      const hx = cfg.tileX * tilePx;
      const hy = (cfg.tileY - 0.8) * tilePx;
      const cx = hx + houseW / 2;
      const baseY = hy + houseH;

      // Record screen-space hitbox for 1-click interaction in field view
      this.fieldTownHouseHitRects.push({
        id: cfg.id,
        labelKo: def.nameKo,
        labelEn: def.nameEn,
        x: hx - camPxX - 4,
        y: hy - camPxY - 24,
        w: Math.max(52, houseW + 8),
        h: Math.max(52, houseH + 44),
        ready,
        pendingGold,
      });

      const bldgImg = this.assets.images.get(cfg.assetKey);

      drawQueue.push({
        sortY: (cfg.tileY + 5.2) * TILE_SIZE,
        draw: () => {
          // Subtle feathered ground contact shadow beneath building
          drawSoftContactShadow(ctx, cx, baseY - houseH * 0.06, houseW * 0.48, Math.max(6, houseH * 0.115), 0.72);

          // Selection highlight ring
          if (isSelected) {
            const selPulse = 0.65 + 0.35 * Math.sin(now * 0.008);
            ctx.strokeStyle = `rgba(250, 204, 21, ${selPulse.toFixed(2)})`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(cx, baseY - houseH * 0.06, houseW * 0.52, Math.max(8, houseH * 0.16), 0, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Render bespoke Nano Banana 3 Zelda-style building sprite
          if (bldgImg && bldgImg.complete && bldgImg.naturalWidth > 0) {
            ctx.drawImage(bldgImg, hx, hy, houseW, houseH);
          }

          // Parchment signboard neatly below the building entrance
          const label = `${this.lang === 'ko' ? def.nameKo : def.nameEn} Lv.${dist.level}`;
          ctx.font = `900 ${Math.max(10, Math.round(4.6 * this.zoom))}px ui-monospace, monospace`;
          const sw = Math.max(ctx.measureText(label).width + 16, 68);
          const sh = 20;
          const sx = cx - sw / 2;
          const sy = baseY + 2;
          ctx.fillStyle = isSelected ? '#fef9c3' : '#ddd7c2';
          ctx.fillRect(sx, sy, sw, sh);
          ctx.strokeStyle = isSelected ? '#ca8a04' : '#231e19';
          ctx.lineWidth = 2;
          ctx.strokeRect(sx, sy, sw, sh);
          ctx.fillStyle = cfg.flagColor;
          ctx.fillRect(sx + 2, sy + 2, 4, sh - 4);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#231f1a';
          ctx.fillText(label, cx + 2, sy + 14);
          ctx.textAlign = 'left';

          // Sparkling bouncing green ✅ reward-ready badge above roof
          if (ready) {
            const bob = Math.sin(now * 0.008 + i * 0.9) * 3.5;
            const badgeText = `+${pendingGold.toLocaleString()}G`;
            ctx.font = '900 11px ui-monospace, monospace';
            const bw = Math.max(60, ctx.measureText(badgeText).width + 12);
            const bh = 20;
            const bx = cx - bw / 2;
            const by = hy - bh - 10 + bob;
            ctx.fillStyle = 'rgba(34, 197, 94, 0.32)';
            ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
            ctx.fillStyle = '#16a34a';
            ctx.fillRect(bx, by, bw, bh);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(bx, by, bw, bh);
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(badgeText, bx + bw / 2, by + bh / 2 + 0.5);
            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';
          }

          // Rising '+XXX Gold' floating text on collection
          for (const ft of this.worldMapTownFloatingTexts) {
            if (ft.id !== cfg.id) continue;
            const progress = Math.min(1, (now - ft.createdAt) / ft.durationMs);
            const alpha = progress < 0.7 ? 1 : Math.max(0, 1 - (progress - 0.7) / 0.3);
            const fty = hy - 18 - progress * 44;
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.font = '900 15px ui-monospace, monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineWidth = 4;
            ctx.strokeStyle = '#181411';
            ctx.strokeText(ft.text, cx, fty);
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, cx, fty);
            ctx.restore();
          }
        },
      });
    }
    }

    // Central Siege Castle Exterior Building Sprite + Ownership Flag (baked into World Map cache when overview active)
    if (!this.worldMapOverview && world.siegeCastle) {
      const sc = world.siegeCastle;
      if (!this.siegeCastleImg && typeof Image !== 'undefined') {
        const img = new Image();
        img.onload = () => {
          this.siegeCastleImgLoaded = true;
        };
        img.src = '/quest-assets/buildings/siege_castle.webp';
        this.siegeCastleImg = img;
      }
      if (sc.x + sc.w + 4 >= minX && sc.x - 4 <= maxX && sc.y + sc.h + 4 >= minY && sc.y - 4 <= maxY) {
        // 1) Exterior Castle Building Illustration
        drawQueue.push({
          sortY: (sc.y + sc.h - 0.2) * TILE_SIZE,
          draw: () => {
            this.drawSiegeCastleBuilding(ctx, sc, tilePx);
          },
        });

        // 2) Compact Castle Flag & Status Banner above the fortress roof (hidden in World Map Overview)
        if (!this.worldMapOverview) {
        drawQueue.push({
          sortY: (sc.y + sc.h + 1) * TILE_SIZE,
          draw: () => {
            const sched = getWorldSiegeSchedule(now);
            const fx = (sc.flagX + 0.5) * tilePx;
            const fy = (sc.flagY + 0.5) * tilePx;
            const flagScale = Math.min(1, Math.max(0.45, this.zoom / 2.2));
            const wave = Math.sin(now / 180) * 2.2 * flagScale;
            const isUserOwned = sched.owner === 'user';
            const flagFill = isUserOwned ? '#2563eb' : '#dc2626';
            const flagTrim = isUserOwned ? '#93c5fd' : '#fca5a5';
            const poleTop = fy - 14 * flagScale;
            const poleBot = fy + 9 * flagScale;
            const flagW = 20 * flagScale;
            const flagH = 12 * flagScale;
            ctx.save();
            // Compact Castle Flagpole
            ctx.strokeStyle = '#1c1917';
            ctx.lineWidth = Math.max(1.6, 2.4 * flagScale);
            ctx.beginPath();
            ctx.moveTo(fx, poleBot);
            ctx.lineTo(fx, poleTop);
            ctx.stroke();
            // Compact Royal Banner Flag
            ctx.fillStyle = flagFill;
            ctx.beginPath();
            ctx.moveTo(fx + 1, poleTop + 1);
            ctx.lineTo(fx + flagW, poleTop + 3.5 * flagScale + wave);
            ctx.lineTo(fx + flagW * 0.82, poleTop + flagH * 0.55 + wave * 0.7);
            ctx.lineTo(fx + flagW, poleTop + flagH + wave);
            ctx.lineTo(fx + 1, poleTop + flagH + 1);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = flagTrim;
            ctx.lineWidth = Math.max(1, 1.4 * flagScale);
            ctx.stroke();
            // Name & Countdown Banner
            const title = this.lang === 'ko'
              ? `공성전 성채 (${isUserOwned ? '유저 소유' : 'AI 소유'})`
              : `Siege Citadel (${isUserOwned ? 'Player' : 'AI Owned'})`;
            const timerText = sched.active
              ? (this.lang === 'ko'
                  ? `공성전 진행중! 남은시간 ${formatSiegeCountdown(sched.remainingSec)} (터치 입장)`
                  : `SIEGE LIVE! ${formatSiegeCountdown(sched.remainingSec)} left (Tap to Enter)`)
              : (this.lang === 'ko'
                  ? `다음 공성전까지 ${formatSiegeCountdown(sched.nextStartSec)} (터치 연습/입장)`
                  : `Next Siege in ${formatSiegeCountdown(sched.nextStartSec)} (Tap to Enter)`);
            ctx.font = `900 ${Math.max(11, Math.round(5.0 * this.zoom))}px ui-monospace, monospace`;
            const bw = Math.max(ctx.measureText(title).width, ctx.measureText(timerText).width) + 24;
            const bx = fx - bw / 2;
            const by = poleTop - 40;
            ctx.fillStyle = 'rgba(221, 215, 194, 0.96)';
            ctx.fillRect(bx, by, bw, 34);
            ctx.strokeStyle = '#231e19';
            ctx.lineWidth = 2.2;
            ctx.strokeRect(bx, by, bw, 34);
            ctx.fillStyle = flagFill;
            ctx.fillRect(bx + 2, by + 2, bw - 4, 4);
            ctx.textAlign = 'center';
            ctx.fillStyle = '#231f1a';
            ctx.fillText(title, fx, by + 18);
            ctx.font = `800 ${Math.max(9.5, Math.round(4.1 * this.zoom))}px ui-monospace, monospace`;
            ctx.fillStyle = sched.active ? '#b91c1c' : '#44403c';
            ctx.fillText(timerText, fx, by + 30);
            ctx.restore();
          },
        });
        }
      }
    }

    if (!this.worldMapOverview) {
      for (const spot of WORLD_VEHICLE_SPOTS) {
        if (spot.x + 3 < minX || spot.x - 3 > maxX || spot.y + 3 < minY || spot.y - 3 > maxY) continue;
        const key =
          spot.kind === 'ship'
            ? 'veh-harbor_dock'
            : spot.kind === 'paraglider'
              ? 'veh-cliff_launch'
              : `veh-${spot.kind}`;
        const vImg = this.assets.images.get(key);
        if (!vImg) continue;
        drawQueue.push({
          sortY: spot.y * TILE_SIZE,
          draw: () => {
            this.drawWorldVehicleSpot(ctx, spot, vImg, tilePx, sceneTime);
          },
        });
      }
    }

    const deathImg = this.assets.images.get('death');
    const questMarkImg = this.assets.images.get('npc-quest-mark');
    const questDoneImg = this.assets.images.get('npc-quest-done');

    for (const actor of visibleActors) {
      if (actor.gridX < minX - 3 || actor.gridX > maxX + 3 || actor.gridY < minY - 1 || actor.gridY > maxY + 4) continue;
      drawQueue.push({
        sortY: actor.y + TILE_SIZE * 0.5,
        draw: () => {
          const px = actor.x * this.zoom;
          const py = actor.y * this.zoom;

          if ('isDyingAnim' in actor && actor.isDyingAnim && deathImg) {
            const df = Math.min(5, Math.floor((actor.dyingAnimTimer || 0) / 100));
            drawFrame(
              deathImg,
              df * 24,
              0,
              24,
              24,
              px - 4 * this.zoom,
              py - 4 * this.zoom,
              24 * this.zoom,
              24 * this.zoom,
            );
            return;
          }

          const artId = 'artId' in actor ? actor.artId : undefined;
          const artKey = artId ?? actor.spriteId;
          const img = this.assets.images.get(artKey);
          const sheetImg = this.assets.sheets.get(artKey);
          const smeta = this.assets.sheetsMeta[artKey];
          if (!sheetImg && artKey) {
            void ensureQuestSpriteSheets(this.assets, [artKey]);
          }
          if (!img && !sheetImg) return;

          const boss = actor.kind === 'mob' && actor.isStageBoss;
          const elite = actor.kind === 'mob' && actor.isFieldElite;
          const aspect = img ? img.naturalWidth / img.naturalHeight : 1;
          const height = tilePx * (boss ? 3 : elite ? 2.4 : actor.kind === 'mob' && aspect > 1.15 ? 1.17 : 1.92);
          const width = Math.min(height * aspect, tilePx * (boss ? 3.9 : elite ? 3.3 : 2.55));
          const artH = width / aspect;
          const foot = tilePx * 0.92;
          const oy = foot - artH;

          const actorVehicle: VehicleKind =
            actor.kind === 'player'
              ? this.activeVehicle
              : 'vehicle' in actor && actor.vehicle
                ? actor.vehicle
                : 'none';
          const isGliding = actorVehicle === 'paraglider';
          const liftPx =
            actor.kind === 'player' && isGliding
              ? this.gliderAltitude * this.zoom
              : isGliding
                ? 14 * this.zoom
                : 0;

          const isInvincibleBlink =
            'invincibleUntil' in actor && actor.invincibleUntil > now && Math.floor(now / 90) % 2 === 0;
          const isHitFlashing = 'hitFlashUntil' in actor && actor.hitFlashUntil > now;
          const isMounted = actorVehicle !== 'none';
          const needsActorSave =
            liftPx > 0 ||
            isMounted ||
            isGliding ||
            isInvincibleBlink ||
            isHitFlashing;
          const actorFacingLeft = actor.facingLeft ?? actor.orientation === 'left';
          const isSimpleFlip = !needsActorSave && actorFacingLeft;

          if (needsActorSave) {
            ctx.save();
            if (isInvincibleBlink) {
              ctx.globalAlpha = 0.75;
            }
            if (actorFacingLeft) {
              ctx.translate(px + tilePx, py);
              ctx.scale(-1, 1);
            } else {
              ctx.translate(px, py);
            }
          }

          const baseOx = needsActorSave || isSimpleFlip ? 0 : px;
          const baseOy = needsActorSave || isSimpleFlip ? 0 : py;

          {
            const shadowScale = isGliding ? 0.72 : 1;
            const shadowOx = isSimpleFlip ? px : baseOx;
            const shadowOy = isSimpleFlip ? py : baseOy;
            drawSoftContactShadow(
              ctx,
              shadowOx + tilePx * 0.5,
              shadowOy + foot - tilePx * 0.04,
              width * 0.42 * shadowScale,
              Math.max(4, tilePx * 0.16 * shadowScale),
              isGliding ? 0.48 : 0.7,
            );
          }

          if (isSimpleFlip) {
            ctx.setTransform(
              -this.dpr,
              0,
              0,
              this.dpr,
              (px + tilePx - camPxX) * this.dpr,
              (py - camPxY) * this.dpr,
            );
          }

          if (needsActorSave && liftPx > 0) {
            ctx.translate(0, -liftPx);
          }

          const vImg = isMounted ? this.assets.images.get(`veh-${actorVehicle}`) : undefined;
          const vehBob =
            actorVehicle === 'ship'
              ? Math.sin(sceneTime * 0.005) * (1.4 * this.zoom)
              : isMounted && actor.animState === 'walk'
                ? Math.abs(Math.sin(sceneTime * 0.014)) * (1.6 * this.zoom)
                : 0;

          // Horse, Carriage, and Ship render beneath the rider so Kadan's upper body is NEVER covered or sliced!
          if ((actorVehicle === 'horse' || actorVehicle === 'carriage' || actorVehicle === 'ship') && vImg) {
            ctx.imageSmoothingEnabled = true;
            const vw = (actorVehicle === 'ship' ? 3.2 : actorVehicle === 'carriage' ? 3.1 : 2.75) * tilePx;
            const vh = vw * (vImg.naturalHeight / Math.max(1, vImg.naturalWidth));
            ctx.drawImage(vImg, (tilePx - vw) / 2, foot - vh * 0.84 + vehBob, vw, vh);
          }

          if (isHitFlashing) {
            ctx.globalAlpha = Math.min(ctx.globalAlpha, 0.72);
          }

          // Lift rider cleanly into saddle/cabin/deck/harness while keeping FULL head + upper torso visible (never clip chest/shoulders!)
          const riderSeatOffsetY =
            actorVehicle === 'horse'
              ? -tilePx * 0.36 + vehBob
              : actorVehicle === 'carriage'
                ? -tilePx * 0.56 + vehBob
                : actorVehicle === 'ship'
                  ? -tilePx * 0.52 + vehBob
                  : actorVehicle === 'paraglider'
                    ? -tilePx * 0.06
                    : 0;

          if (isMounted) {
            ctx.save();
            ctx.translate(0, riderSeatOffsetY);
            // Paraglider shows full hanging body; Horse/Carriage/Ship show full head + upper body down to waist (bottom ~30% tucked inside saddle/cabin/deck)
            if (actorVehicle !== 'paraglider') {
              const clipTop = foot - artH * 1.45;
              const clipBottom = foot - artH * (actorVehicle === 'horse' ? 0.28 : 0.34);
              ctx.beginPath();
              ctx.rect(-tilePx * 1.8, clipTop, tilePx * 4.6, Math.max(8, clipBottom - clipTop));
              ctx.clip();
            }
          }

          // Smooth foot-anchored breathing idle animation for Kadan & Celia (and party companions) in Field Mode
          const isIdleHeroOrCompanion =
            !isMounted &&
            sceneTime > 0 &&
            actor.animState === 'idle' &&
            (actor.kind === 'player' || actor.kind === 'companion');
          const isKadanOrCelia =
            actor.kind === 'player' ||
            artKey === 'companion_celia' ||
            actor.spriteId === 'companion_celia';
          const breathPhaseOffset =
            actor.kind === 'player'
              ? 0
              : artKey === 'companion_celia' || actor.spriteId === 'companion_celia'
                ? 1.35
                : artKey === 'companion_ignis' || actor.spriteId === 'companion_ignis'
                  ? 2.6
                  : 3.9;
          const breathAmp = isIdleHeroOrCompanion ? (isKadanOrCelia ? 0.042 : 0.018) : 0;
          const breathWave = breathAmp > 0 ? Math.sin(sceneTime * 0.0036 + breathPhaseOffset) : 0;
          const breathScaleY = 1 + breathWave * breathAmp;
          const breathScaleX = 1 - breathWave * (breathAmp * 0.48);
          const breathLiftY = breathAmp > 0 ? -Math.max(0, breathWave) * (1.25 * this.zoom) : 0;

          if (sheetImg && smeta) {
            let col = smeta.idleStart;
            let row = smeta.idleRow;
            if (sceneTime > 0) {
              if (!isMounted && actor.animState === 'walk') {
                row = smeta.walkRow;
                col = actor.animFrame % Math.max(1, smeta.walkFrames);
              } else if (actor.animState === 'atk') {
                row = smeta.atkRow;
                col = smeta.atkStart + (actor.animFrame % Math.max(1, smeta.atkFrames));
              } else {
                row = smeta.idleRow;
                col = smeta.idleStart + (actor.animFrame % Math.max(1, smeta.idleFrames));
              }
            }
            const drawSize = artH * (256 / 232);
            const footPad = drawSize * (8 / 256);
            ctx.imageSmoothingEnabled = true;
            if (needsActorSave) {
              ctx.translate(tilePx / 2, foot + footPad + breathLiftY);
              if (breathAmp > 0) ctx.scale(breathScaleX, breathScaleY);
              ctx.drawImage(
                sheetImg,
                col * smeta.frameW,
                row * smeta.frameH,
                smeta.frameW,
                smeta.frameH,
                -drawSize / 2,
                -drawSize,
                drawSize,
                drawSize,
              );
              if (actor.kind === 'player' && (this.save.selectedHero || 'kadan') === 'kadan') {
                drawKadanSkinOverlay(ctx, this.cachedKadanSkin, artH, sceneTime);
              }
            } else if (breathAmp > 0) {
              const centerX = baseOx + tilePx / 2;
              const feetY = baseOy + foot + footPad + breathLiftY;
              ctx.save();
              ctx.translate(centerX, feetY);
              ctx.scale(breathScaleX, breathScaleY);
              ctx.drawImage(
                sheetImg,
                col * smeta.frameW,
                row * smeta.frameH,
                smeta.frameW,
                smeta.frameH,
                -drawSize / 2,
                -drawSize,
                drawSize,
                drawSize,
              );
              if (actor.kind === 'player' && (this.save.selectedHero || 'kadan') === 'kadan') {
                const skin = this.cachedKadanSkin;
                if (skin !== 'default') {
                  drawKadanSkinOverlay(ctx, skin, artH, sceneTime);
                }
              }
              ctx.restore();
            } else {
              const centerX = baseOx + tilePx / 2;
              const feetY = baseOy + foot + footPad;
              ctx.drawImage(
                sheetImg,
                col * smeta.frameW,
                row * smeta.frameH,
                smeta.frameW,
                smeta.frameH,
                centerX - drawSize / 2,
                feetY - drawSize,
                drawSize,
                drawSize,
              );
              if (actor.kind === 'player' && (this.save.selectedHero || 'kadan') === 'kadan') {
                const skin = this.cachedKadanSkin;
                if (skin !== 'default') {
                  ctx.save();
                  ctx.translate(centerX, feetY);
                  drawKadanSkinOverlay(ctx, skin, artH, sceneTime);
                  ctx.restore();
                }
              }
            }
          } else if (img) {
            const walk = !isMounted && sceneTime > 0 && actor.animState === 'walk';
            const attacking = actor.animState === 'atk';
            const phase = sceneTime / 66;
            const hop = walk ? Math.abs(Math.sin(phase)) * tilePx * 0.08 : 0;
            const lean = sceneTime > 0 ? attacking ? 0.13 : walk ? Math.sin(phase) * 0.045 : 0 : 0;
            ctx.imageSmoothingEnabled = true;
            if (needsActorSave || lean || breathAmp > 0) {
              if (!needsActorSave) {
                ctx.save();
                ctx.translate(baseOx + tilePx / 2, baseOy + foot - hop + breathLiftY);
              } else {
                ctx.translate(tilePx / 2, foot - hop + breathLiftY);
              }
              if (lean) ctx.rotate(lean);
              if (breathAmp > 0) ctx.scale(breathScaleX, breathScaleY);
              ctx.drawImage(img, -width / 2, -artH, width, artH);
              if (actor.kind === 'player' && (this.save.selectedHero || 'kadan') === 'kadan') {
                drawKadanSkinOverlay(ctx, this.cachedKadanSkin, artH, sceneTime);
              }
              if (!needsActorSave) {
                ctx.restore();
              }
            } else {
              const centerX = baseOx + tilePx / 2;
              const feetY = baseOy + foot - hop;
              ctx.drawImage(img, centerX - width / 2, feetY - artH, width, artH);
              if (actor.kind === 'player' && (this.save.selectedHero || 'kadan') === 'kadan') {
                const skin = this.cachedKadanSkin;
                if (skin !== 'default') {
                  ctx.save();
                  ctx.translate(centerX, feetY);
                  drawKadanSkinOverlay(ctx, skin, artH, sceneTime);
                  ctx.restore();
                }
              }
            }
          }
          if (isHitFlashing) {
            ctx.fillStyle = 'rgba(255, 240, 200, 0.34)';
            ctx.beginPath();
            ctx.ellipse(0, -artH * 0.48, width * 0.34, artH * 0.4, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          if (isMounted) {
            ctx.restore();
          }

          // Paraglider canopy renders ABOVE the rider's head
          if (isGliding && vImg) {
            const gw = 3.0 * tilePx;
            const gh = gw * (vImg.naturalHeight / Math.max(1, vImg.naturalWidth));
            const sway = Math.sin(sceneTime * 0.004) * 0.06;
            ctx.save();
            ctx.imageSmoothingEnabled = true;
            ctx.translate(tilePx / 2, foot - artH * 0.88);
            ctx.rotate(sway);
            ctx.drawImage(vImg, -gw / 2, -gh * 0.78, gw, gh);
            ctx.restore();
          }
          if (needsActorSave) {
            ctx.restore();
          } else {
            if (isSimpleFlip) {
              ctx.setTransform(this.dpr, 0, 0, this.dpr, -camPxX * this.dpr, -camPxY * this.dpr);
            }
            ctx.imageSmoothingEnabled = false;
          }

          if (actor.kind !== 'companion' && this.player.targetId === actor.id) {
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = Math.max(1.5, this.zoom * 0.9);
            ctx.beginPath();
            ctx.ellipse(px + tilePx / 2, py + tilePx * 0.85, tilePx * 0.48, tilePx * 0.24, 0, 0, Math.PI * 2);
            ctx.stroke();
          }

          if (actor.kind === 'peer' && this.activePkDuel?.opponentPeerId === actor.peerId) {
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = Math.max(2.2, this.zoom * 1.15);
            ctx.beginPath();
            ctx.ellipse(px + tilePx / 2, py + tilePx * 0.85, tilePx * 0.56, tilePx * 0.28, 0, 0, Math.PI * 2);
            ctx.stroke();
          } else if (actor.kind === 'peer' && this.followAllyId === actor.id) {
            ctx.strokeStyle = actor.isAiPlayer ? '#c4b5fd' : '#38bdf8';
            ctx.lineWidth = Math.max(1.8, this.zoom * 0.95);
            ctx.beginPath();
            ctx.ellipse(px + tilePx / 2, py + tilePx * 0.85, tilePx * 0.5, tilePx * 0.25, 0, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Field bosses & monsters do not display HP bars on the open-world map (HP exists only inside Arena battles)
          // Suppress actor nameplates while full World Map Overview is open so region labels stay legible.
          const showName =
            !this.worldMapOverview &&
            actor.kind !== 'companion' &&
            (actor.kind !== 'mob' || actor.isStageBoss || actor.isFieldElite);
          if (showName) {
            const fontSize = Math.max(10, Math.round(6.2 * this.zoom));
            const labelX = px + tilePx / 2;
            const labelY = py + oy - (actor.kind === 'mob' ? 10 : 6);
            const labelText =
              actor.kind === 'player'
                ? this.getCachedPlayerDisplayName(actor.name)
                : actor.kind === 'peer' && this.activePkDuel?.opponentPeerId === actor.peerId
                  ? `[PK] ${actor.name}`
                  : actor.isFieldElite
                    ? `★ ${actor.name}`
                    : actor.name;
            const fillColor =
              actor.kind === 'player'
                ? '#fcda5c'
                : actor.kind === 'peer'
                  ? this.activePkDuel?.opponentPeerId === actor.peerId
                    ? '#f87171'
                    : actor.isAiPlayer
                      ? '#c4b5fd'
                      : '#67e8f9'
                  : actor.isStageBoss
                    ? '#f87171'
                    : actor.isFieldElite
                      ? '#e879f9'
                      : '#a7f3d0';
            const borderColor =
              actor.kind === 'player'
                ? 'rgba(252, 218, 92, 0.45)'
                : actor.isStageBoss
                  ? 'rgba(248, 113, 113, 0.5)'
                  : 'rgba(255, 255, 255, 0.22)';
            const priority = actor.kind === 'player' ? 3 : actor.isStageBoss ? 2 : 1;
            queuedNameplates.push({
              x: labelX,
              y: labelY,
              text: labelText,
              color: fillColor,
              borderColor,
              fontSize,
              priority,
            });
          }

          if (
            (actor.kind === 'npc' && actor.isStoryNpc) ||
            (actor.kind === 'mob' && actor.isStageBoss && !actor.isDead && !this.stageCleared)
          ) {
            const markY = py + oy - 14 * this.zoom - Math.round(Math.sin(now / 260) * 2 * this.zoom);
            const talked = actor.kind === 'mob' ? this.storyNpcTalked : Boolean(actor.storyNpcTalked);
            if (!talked && questMarkImg) {
              const qh = questMarkImg.naturalHeight || 16;
              const isMulti = (questMarkImg.naturalWidth || 16) >= qh * 2;
              const mf = isMulti ? Math.floor(now / 360) % 2 : 0;
              const qw = isMulti ? qh : questMarkImg.naturalWidth || 16;
              const bobQ = isMulti ? 0 : Math.sin(now / 260) * 1.6 * this.zoom;
              drawFrame(
                questMarkImg,
                mf * qw,
                0,
                qw,
                qh,
                px + tilePx / 2 - 8 * this.zoom,
                markY - 12 * this.zoom + bobQ,
                16 * this.zoom,
                16 * this.zoom,
              );
            } else if (talked && questDoneImg) {
              drawFrame(
                questDoneImg,
                0,
                0,
                questDoneImg.naturalWidth || 16,
                questDoneImg.naturalHeight || 16,
                px + tilePx / 2 - 7 * this.zoom,
                markY - 10 * this.zoom,
                14 * this.zoom,
                14 * this.zoom,
              );
            }
          }
        },
      });
    }

    drawQueue.sort((a, b2) => a.sortY - b2.sortY);
    for (const entry of drawQueue) {
      entry.draw();
    }

    // Draw actor nameplates after sprites with vertical collision staggering + subtle ink pill
    if (queuedNameplates.length > 0) {
      queuedNameplates.sort((a, b2) => b2.priority - a.priority || b2.y - a.y);
      const placedBoxes = this.renderPlacedBoxesBuf;
      placedBoxes.length = 0;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const topSafeY = !this.worldMapOverview ? (this.viewportW < 640 ? 58 : 42) : 6;
      const minCenterXBase = camPxX + 4;
      const maxCenterXBase = camPxX + this.viewportW - 4;
      for (const np of queuedNameplates) {
        if (!this.worldMapOverview && (np.x < camPxX - 24 || np.x > camPxX + this.viewportW + 24)) {
          continue;
        }
        ctx.font = `700 ${np.fontSize}px ui-monospace, monospace`;
        const cacheKey = `${np.fontSize}:${np.text}`;
        let tw = this.nameplateWidthCache.get(cacheKey);
        if (tw === undefined) {
          tw = ctx.measureText(np.text).width;
          if (this.nameplateWidthCache.size >= 512) this.nameplateWidthCache.clear();
          this.nameplateWidthCache.set(cacheKey, tw);
        }
        const padX = 5;
        const pillW = tw + padX * 2;
        const pillH = np.fontSize + 6;
        let centerY = np.y - pillH * 0.5;
        const clampedCenterX = !this.worldMapOverview && pillW < this.viewportW - 12
          ? Math.max(minCenterXBase + pillW * 0.5, Math.min(maxCenterXBase - pillW * 0.5, np.x))
          : np.x;
        const left = clampedCenterX - pillW * 0.5;
        const right = clampedCenterX + pillW * 0.5;

        for (let attempt = 0; attempt < 4; attempt++) {
          const top = centerY - pillH * 0.5;
          const bottom = centerY + pillH * 0.5;
          const collides = placedBoxes.some(
            (box) => left < box.r + 3 && right > box.l - 3 && top < box.b + 2 && bottom > box.t - 2,
          );
          if (!collides) break;
          centerY -= pillH + 3;
        }

        const top = centerY - pillH * 0.5;
        const bottom = centerY + pillH * 0.5;
        if (!this.worldMapOverview && top < camPxY + topSafeY) {
          continue;
        }
        placedBoxes.push({ l: left, r: right, t: top, b: bottom });

        ctx.fillStyle = 'rgba(14, 11, 8, 0.78)';
        ctx.fillRect(left, top, pillW, pillH);
        ctx.strokeStyle = np.borderColor;
        ctx.lineWidth = 1;
        ctx.strokeRect(left, top, pillW, pillH);
        ctx.fillStyle = np.color;
        ctx.fillText(np.text, clampedCenterX, centerY + 0.5);
      }
      ctx.restore();
    }

    // High foreground tiles (tree tops, pillars) with cached snow/black swamp foliage tints
    if (cachedHighInfo && cachedHighInfo.hasHighTiles && cachedHighInfo.highCacheCanvas) {
      const cacheDpr = Math.min(2, Math.max(1, this.dpr));
      ctx.drawImage(
        cachedHighInfo.highCacheCanvas,
        0,
        0,
        cachedHighInfo.highCacheCanvas.width,
        cachedHighInfo.highCacheCanvas.height,
        cachedHighInfo.minX * tilePx,
        cachedHighInfo.minY * tilePx,
        cachedHighInfo.highCacheCanvas.width / cacheDpr,
        cachedHighInfo.highCacheCanvas.height / cacheDpr,
      );
    }

    // Field Rainbow Treasure Goblin, Whimsydale Portal, Living World Wildlife & Base Village Roamers
    if (!this.worldMapOverview) {
      drawLivingWorld2D(ctx, this, minX, maxX, minY, maxY, tilePx, now);
      this.renderFieldBaseVillageRoamers(ctx, tilePx, sceneTime, now, camPxX);
      this.renderRainbowGoblinAndPortal(ctx, tilePx, sceneTime, now);
    }

    // Foreground biome weather, mist clouds, night streetlamp glows, stained-glass beams & Gothic darkness
    this.drawRegionOverlayAtmosphere(ctx, sceneTime, camPxX, camPxY);

    // Real-Time 4-Phase Day/Night Cycle, Night Lanterns & Dynamic Weather (Rain / Wind / Snow)
    this.drawDayNightAndWeatherOverlay(ctx, sceneTime, camPxX, camPxY, now);

    // Baked patch-gg/pixelfx Skill VFX (Celia Tornado, Ignis Fireball, Grimli Heavy Cleave, Kadan Slash)
    for (const vfx of this.activeVfxs) {
      const img = this.assets.images.get(`pfx-${vfx.vfxId}`);
      const pmeta = this.assets.pixelfxMeta[vfx.vfxId];
      if (!img || !pmeta) continue;
      const progress = Math.max(0, Math.min(0.999, (now - vfx.createdAt) / vfx.durationMs));
      const frameIdx = Math.floor(progress * pmeta.frames);
      const col = frameIdx % pmeta.columns;
      const row = Math.floor(frameIdx / pmeta.columns);
      const scale = 0.36 * this.zoom;
      const dw = pmeta.frameWidth * scale;
      const dh = pmeta.frameHeight * scale;
      const pivX = (pmeta.pivot?.[0] ?? pmeta.frameWidth / 2) * scale;
      const pivY = (pmeta.pivot?.[1] ?? pmeta.frameHeight / 2) * scale;
      drawFrame(
        img,
        col * pmeta.frameWidth,
        row * pmeta.frameHeight,
        pmeta.frameWidth,
        pmeta.frameHeight,
        vfx.x * this.zoom - pivX,
        vfx.y * this.zoom - pivY,
        dw,
        dh,
      );
    }

    // Open-World Impact Shockwaves & Sparks (world space)
    if (!this.worldMapOverview && (this.fieldShockwaves.length > 0 || this.fieldSparks.length > 0)) {
      this.renderFieldCombatVfx(ctx);
    }

    // Floating Damage / Heal Texts with AAA spring pop-in & ease-out arc
    if (!this.worldMapOverview && this.floatingTexts.length > 0) {
      ctx.save();
      const baseFontSize = Math.max(12, Math.round(7.5 * this.zoom));
      const critFontSize = Math.max(15, Math.round(9.4 * this.zoom));
      const rm = this.reducedMotion.matches;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      for (const ft of this.floatingTexts) {
        const progress = Math.max(0, Math.min(1, (now - ft.createdAt) / Math.max(1, ft.duration)));
        const easeOut = 1 - (1 - progress) * (1 - progress);
        const alpha = progress < 0.72 ? 1 : Math.max(0, 1 - (progress - 0.72) / 0.28);
        const isCrit = Boolean(ft.isCrit || ft.text.startsWith('★'));
        let popScale = 1;
        if (!rm) {
          if (progress < 0.14) {
            const t = progress / 0.14;
            popScale = isCrit ? 0.7 + t * 0.6 : 0.84 + t * 0.24;
          } else if (progress < 0.34) {
            const t = (progress - 0.14) / 0.2;
            popScale = isCrit ? 1.3 - t * 0.3 : 1.08 - t * 0.08;
          }
        }
        const fy = (ft.y - easeOut * (isCrit ? 19 : 15)) * this.zoom;
        const fx = ft.x * this.zoom;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(fx, fy);
        if (popScale !== 1) ctx.scale(popScale, popScale);
        ctx.font = `${isCrit ? 900 : 800} ${isCrit ? critFontSize : baseFontSize}px ui-monospace, monospace`;
        ctx.lineWidth = isCrit ? 4 : 3;
        ctx.strokeStyle = 'rgba(11, 15, 25, 0.94)';
        ctx.strokeText(ft.text, 0, 0);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, 0, 0);
        ctx.restore();
      }
      ctx.restore();
    }

    // Speech Bubbles (NPC, Peers & Field Elites shouting novel quotes!)
    // Suppressed while World Map Overview, Boss Cut-in Box, or a modal dialogue/choice overlay is active.
    if (!this.worldMapOverview && !this.bossCutin && (!this.activeChoice || this.activeChoice.kind === 'blessing') && this.bubbles.length > 0) {
      ctx.save();
      const fontSize = Math.max(11, Math.min(15, Math.round(6.2 * this.zoom)));
      ctx.font = `600 ${fontSize}px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
      ctx.lineWidth = 1.5;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const padX = 12;
      const padY = 6;
      const lineH = Math.round(fontSize * 1.35);
      const maxBubbleW = Math.max(160, Math.min(360, Math.floor(this.viewportW - 28)));
      const maxTextW = maxBubbleW - padX * 2;
      const minBubbleX = camPxX + 8;

      const wrapText = (text: string): string[] => {
        if (ctx.measureText(text).width <= maxTextW) return [text];
        const lines: string[] = [];
        let cur = '';
        const tokens = text.split(/(\s+)/).filter((t) => t.length > 0);
        for (const tok of tokens) {
          const candidate = cur + tok;
          if (ctx.measureText(candidate).width <= maxTextW) {
            cur = candidate;
            continue;
          }
          if (cur.trim().length > 0) {
            lines.push(cur.trim());
            cur = '';
          }
          const trimmedTok = tok.trimStart();
          if (ctx.measureText(trimmedTok).width <= maxTextW) {
            cur = trimmedTok;
          } else {
            for (const ch of trimmedTok) {
              if (ctx.measureText(cur + ch).width <= maxTextW) {
                cur += ch;
              } else {
                if (cur.length > 0) lines.push(cur);
                cur = ch;
              }
            }
          }
        }
        if (cur.trim().length > 0) lines.push(cur.trim());

        if (lines.length <= 3) return lines;
        const capped = lines.slice(0, 3);
        let last = capped[2];
        while (last.length > 1 && ctx.measureText(`${last}…`).width > maxTextW) {
          last = last.slice(0, -1);
        }
        capped[2] = `${last}…`;
        return capped;
      };

      for (const b2 of this.bubbles) {
        let owner: CharacterActor | undefined = b2.entityId === this.player.id ? this.player : undefined;
        if (!owner) {
          for (const p of this.peers.values()) {
            if (p.id === b2.entityId) {
              owner = p;
              break;
            }
          }
        }
        if (!owner) {
          owner =
            this.aiPlayers.find((x) => x.id === b2.entityId) ||
            this.npcs.find((x) => x.id === b2.entityId) ||
            this.allMobs.find((x) => x.id === b2.entityId);
        }
        if (!owner) continue;
        const cleanText = b2.text.replace(/<[^>]+>/g, '').trim();
        if (!cleanText) continue;

        const bx = owner.x * this.zoom + tilePx / 2;
        const by = owner.y * this.zoom - 24 * this.zoom;

        const bubbleCacheKey = `${fontSize}:${maxTextW}:${cleanText}`;
        let cachedBubble = this.bubbleLayoutCache.get(bubbleCacheKey);
        if (!cachedBubble) {
          const lines = wrapText(cleanText);
          const actualTextW = lines.reduce((m, l) => Math.max(m, ctx.measureText(l).width), 0);
          if (this.bubbleLayoutCache.size >= 256) this.bubbleLayoutCache.clear();
          cachedBubble = { lines, actualTextW };
          this.bubbleLayoutCache.set(bubbleCacheKey, cachedBubble);
        }
        const { lines, actualTextW } = cachedBubble;
        const boxW = Math.ceil(actualTextW + padX * 2);
        const boxH = Math.ceil(lines.length * lineH + padY * 2);
        const maxBubbleX = Math.max(minBubbleX, camPxX + this.viewportW - boxW - 8);
        const boxX = Math.max(minBubbleX, Math.min(maxBubbleX, bx - boxW / 2));
        const boxY = by - boxH;
        const strokeCol = owner.isFieldElite ? '#e879f9' : 'rgba(248, 250, 252, 0.42)';

        ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
        ctx.strokeStyle = strokeCol;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(boxX, boxY, boxW, boxH, 6);
        } else {
          ctx.rect(boxX, boxY, boxW, boxH);
        }
        ctx.fill();
        ctx.stroke();

        // Downward pointer triangle anchored safely inside the bubble width
        const tipX = Math.max(boxX + 10, Math.min(boxX + boxW - 10, bx));
        ctx.beginPath();
        ctx.moveTo(tipX - 5, boxY + boxH - 0.5);
        ctx.lineTo(tipX, boxY + boxH + 5);
        ctx.lineTo(tipX + 5, boxY + boxH - 0.5);
        ctx.closePath();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(tipX - 5, boxY + boxH);
        ctx.lineTo(tipX, boxY + boxH + 5);
        ctx.lineTo(tipX + 5, boxY + boxH);
        ctx.strokeStyle = strokeCol;
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        for (let i = 0; i < lines.length; i++) {
          ctx.fillText(lines[i], boxX + boxW / 2, boxY + padY + lineH * (i + 0.5));
        }
      }
      ctx.restore();
    }

    ctx.restore();

    // Floating Sweating Sun (day) / Smiling Moon (night) when sky is visible
    if (this.worldMode === 'field' && !this.worldMapOverview) {
      drawSkyCelestialBody(ctx, this.viewportW, this.viewportH, this.worldClockHour, now, skyInfo);
    }

    // Off-screen Main Quest (!) Directional Arrow Indicator (screen space)
    const goalScrX = (obj.goalX + 0.5) * tilePx - camPxX;
    const goalScrY = (obj.goalY + 0.5) * tilePx - camPxY;
    const margin = 36;
    if (
      this.started &&
      (goalScrX < margin ||
        goalScrX > this.viewportW - margin ||
        goalScrY < 90 ||
        goalScrY > this.viewportH - 50)
    ) {
      const cx = this.viewportW / 2;
      const cy = this.viewportH / 2;
      const ang = Math.atan2(goalScrY - cy, goalScrX - cx);
      const edgeX = Math.max(margin, Math.min(this.viewportW - margin, goalScrX));
      const edgeY = Math.max(96, Math.min(this.viewportH - 54, goalScrY));
      ctx.save();
      ctx.translate(edgeX, edgeY);
      ctx.fillStyle = '#231e19';
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f5d042';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.rotate(ang);
      ctx.fillStyle = '#f5d042';
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-4, -6);
      ctx.lineTo(-4, 6);
      ctx.closePath();
      ctx.fill();
      ctx.rotate(-ang);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 11px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, 0);
      ctx.restore();
    }

    // Real-time off-screen online peer directional radar indicators (Field Mode)
    if (this.worldMapOverview) {
      this.drawInGameWorldMapOverlay(ctx, tilePx, camPxX, camPxY, now);
    } else {
      this.drawLivePeerEdgeIndicators(ctx, tilePx, camPxX, camPxY, now);
      this.renderFieldScreenVignettes(ctx, now);
    }

    ctx.restore();
  }

  private splitMapLabelLines(
    ctx: CanvasRenderingContext2D,
    label: string,
    maxTextW: number,
  ): string[] {
    if (ctx.measureText(label).width <= maxTextW) return [label];
    for (const sep of [' · ', ' & ']) {
      const idx = label.indexOf(sep);
      if (idx > 0) {
        const left = label.slice(0, idx).trim();
        const right = label.slice(idx + sep.length).trim();
        if (left && right) return [left, right];
      }
    }
    const words = label.split(' ');
    if (words.length >= 2) {
      const mid = Math.ceil(words.length / 2);
      return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
    }
    return [label];
  }

  private drawInGameWorldMapOverlay(
    ctx: CanvasRenderingContext2D,
    tilePx: number,
    camPxX: number,
    camPxY: number,
    now: number,
  ): void {
    const pulse = 0.5 + 0.5 * Math.sin(now * 0.006);
    this.worldMapFacilityHitRects = [];
    this.worldMapTownHouseHitRects = [];

    const toScreenX = (tx: number) => (tx + 0.5) * tilePx - camPxX;
    const toScreenY = (ty: number) => (ty + 0.5) * tilePx - camPxY;
    const lmById = new Map(NOVEL_MAP_LANDMARKS.map((lm) => [lm.id, lm]));

    ctx.save();

    // 1. Clean 3-Stage Novel Quest Route (Ep. 1–40: Overland Gold / Siren Strait Ship Cyan / Final March Crimson)
    const drawRoute = (ids: string[], stroke: string, dash: number[]) => {
      const pts = ids.map((id) => lmById.get(id)).filter(Boolean);
      if (pts.length < 2) return;
      ctx.beginPath();
      pts.forEach((p, idx) => {
        const sx = toScreenX(p!.fieldX);
        const sy = toScreenY(p!.fieldY);
        if (idx === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.lineWidth = Math.max(3.5, Math.min(6, tilePx * 1.15));
      ctx.setLineDash(dash);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.strokeStyle = stroke;
      ctx.lineWidth = Math.max(2.0, Math.min(3.8, tilePx * 0.72));
      ctx.stroke();
      ctx.setLineDash([]);
    };

    drawRoute(['lm_elwin_village', 'lm_mist_cliff', 'lm_flame_court', 'lm_mist_lake', 'lm_black_sanctum'], '#facc15', [7, 5]);
    drawRoute(['lm_black_sanctum', 'lm_siren_strait', 'lm_wind_isle', 'lm_castaway_isle'], '#7dd3fc', [6, 5]);
    drawRoute(['lm_wind_isle', 'lm_dragonhorn_cavern', 'lm_black_citadel'], '#fb7185', [7, 5]);

    // 2. Active Main Quest (!) & Live Player Location Dots (drawn before pills & registered as avoidance rects so pills never collide with markers)
    const qObj = this.getStageObjective();
    const qx = toScreenX(qObj.goalX);
    const qy = toScreenY(qObj.goalY);
    const px = (this.player.x / TILE_SIZE + 0.5) * tilePx - camPxX;
    const py = (this.player.y / TILE_SIZE + 0.5) * tilePx - camPxY;

    const isNarrow = this.viewportW < 520;
    const fontSize = isNarrow ? 10 : Math.max(11, Math.min(13, Math.round(this.viewportW / 96)));
    ctx.font = `900 ${fontSize}px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const minLabelY = 66;
    const maxLabelY = this.viewportH - (isNarrow ? 118 : 108);
    const placedRects: Array<{ x: number; y: number; w: number; h: number }> = [
      { x: px - 14, y: py - 14, w: 28, h: 28 },
      { x: qx - 13, y: qy - 13, w: 26, h: 26 },
    ];
    const overlapsAny = (x: number, y: number, w: number, h: number) =>
      placedRects.some(
        (r) =>
          x < r.x + r.w + 4 &&
          x + w + 4 > r.x &&
          y < r.y + r.h + 3 &&
          y + h + 3 > r.y,
      );

    // Draw waypoint dots, quest objective, and live player dot before pill labels
    for (const lm of NOVEL_MAP_LANDMARKS) {
      const sx = toScreenX(lm.fieldX);
      const sy = toScreenY(lm.fieldY);
      const isHere = lm.worldRegionId === this.currentRegionId;
      ctx.beginPath();
      ctx.arc(sx, sy, isHere ? 5.2 : 3.6, 0, Math.PI * 2);
      ctx.fillStyle = isHere ? '#fde047' : '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(qx, qy, 8 + pulse * 3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(qx, qy, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = '#f59e0b';
    ctx.fill();
    ctx.strokeStyle = '#231e19';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.font = '900 11px ui-monospace, monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('!', qx, qy + 0.5);

    ctx.beginPath();
    ctx.arc(px, py, 8 + pulse * 5, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(56, 189, 248, ${(0.88 - pulse * 0.45).toFixed(2)})`;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(px, py, 5.2, 0, Math.PI * 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 3. Crisp Cartographer Region Pill Labels with 2D Collision Avoidance & Edge Clamping
    ctx.font = `900 ${fontSize}px ui-monospace, monospace`;
    for (const lm of NOVEL_MAP_LANDMARKS) {
      const sx = toScreenX(lm.fieldX);
      const sy = toScreenY(lm.fieldY);
      const isHere = lm.worldRegionId === this.currentRegionId;
      const rawLabel = this.lang === 'ko' ? lm.nameKo : lm.nameEn;
      const label = isNarrow
        ? rawLabel
            .replace(/\s*\([^)]*\)/g, '')
            .replace(/\s*·.*$/, '')
            .replace(/\s*Mountains\s*&\s*Cavern/i, '')
            .trim()
        : rawLabel;

      const textW = ctx.measureText(label).width;
      const padX = isNarrow ? 6 : 8;
      const boxW = Math.ceil(textW + padX * 2);
      const boxH = fontSize + 7;

      const candidates: Array<[number, number]> = [
        [sx - boxW * 0.5, sy - boxH - 8],
        [sx - boxW * 0.5, sy + 9],
        [sx + 10, sy - boxH * 0.5],
        [sx - boxW - 10, sy - boxH * 0.5],
        [sx - boxW * 0.5, sy - boxH * 2 - 12],
        [sx - boxW * 0.5, sy + boxH + 14],
        [sx + 10, sy - boxH - 8],
        [sx - boxW - 10, sy + 9],
      ];

      let bestX = Math.max(8, Math.min(this.viewportW - boxW - 8, candidates[0][0]));
      let bestY = Math.max(minLabelY, Math.min(maxLabelY - boxH, candidates[0][1]));
      for (const [cx, cy] of candidates) {
        const clampedX = Math.max(8, Math.min(this.viewportW - boxW - 8, cx));
        const clampedY = Math.max(minLabelY, Math.min(maxLabelY - boxH, cy));
        if (!overlapsAny(clampedX, clampedY, boxW, boxH)) {
          bestX = clampedX;
          bestY = clampedY;
          break;
        }
      }
      placedRects.push({ x: bestX, y: bestY, w: boxW, h: boxH });

      const pillCx = bestX + boxW * 0.5;
      const pillCy = bestY + boxH * 0.5;
      if (Math.hypot(pillCx - sx, pillCy - sy) > boxH + 10) {
        ctx.save();
        ctx.strokeStyle = isHere ? 'rgba(253, 224, 71, 0.72)' : 'rgba(226, 204, 166, 0.52)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(pillCx, pillCy);
        ctx.stroke();
        ctx.restore();
      }

      // Antique dark cartographer pill with subtle gold/crimson accent border
      ctx.fillStyle = isHere ? 'rgba(38, 18, 20, 0.94)' : 'rgba(15, 20, 32, 0.88)';
      ctx.strokeStyle = isHere ? '#facc15' : 'rgba(218, 198, 162, 0.55)';
      ctx.lineWidth = isHere ? 1.5 : 1;
      ctx.beginPath();
      ctx.roundRect(bestX, bestY, boxW, boxH, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isHere ? '#fde047' : '#f8f5ef';
      ctx.fillText(label, pillCx, pillCy + 0.5);
    }

    // 4. Antique Nano Banana 3 Cartographer Compass Emblem (bottom-right above Quick-Travel dock)
    const compassImg = getDiaUiVfxImage('ui_atlas_compass');
    if (compassImg) {
      const cSize = isNarrow ? 56 : 82;
      const cx = this.viewportW - cSize - (isNarrow ? 10 : 20);
      const cy = this.viewportH - (isNarrow ? 114 : 106) - cSize;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      const glow = ctx.createRadialGradient(
        cx + cSize * 0.5,
        cy + cSize * 0.5,
        cSize * 0.1,
        cx + cSize * 0.5,
        cy + cSize * 0.5,
        cSize * 0.62,
      );
      glow.addColorStop(0, 'rgba(12, 16, 28, 0.62)');
      glow.addColorStop(1, 'rgba(12, 16, 28, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx + cSize * 0.5, cy + cSize * 0.5, cSize * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.92;
      ctx.drawImage(compassImg, cx, cy, cSize, cSize);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawWorldMapTownHouses(
    ctx: CanvasRenderingContext2D,
    tilePx: number,
    camPxX: number,
    camPxY: number,
    now: number,
    labelRects: Array<{ x: number; y: number; w: number; h: number }>,
  ): void {
    const isCompact = this.viewportW < 640;
    const baseState = this.townOverlayState || loadTownState();
    const townState = tickTownProduction(baseState, Date.now());
    this.worldMapTownHouseHitRects = [];

    // 4 bespoke Nano Banana 3 buildings placed along the southern beach coastline; Harbor Trading Post meets the ocean shore
    const HOUSE_LAYOUT: Array<{
      id: TownDistrictId;
      assetKey: string;
      tileX: number;
      tileY: number;
      flagColor: string;
    }> = [
      { id: 'hall', assetKey: 'town-hall', tileX: 132.5, tileY: 211.5, flagColor: '#f59e0b' },
      { id: 'mine', assetKey: 'frost-mine', tileX: 142.5, tileY: 212.5, flagColor: '#60a5fa' },
      { id: 'farm', assetKey: 'elwin-farm', tileX: 149.5, tileY: 212.5, flagColor: '#22c55e' },
      { id: 'trade', assetKey: 'harbor-trade', tileX: 156.5, tileY: 215.2, flagColor: '#38bdf8' },
    ];

    const houseW = Math.max(isCompact ? 34 : 46, Math.min(68, tilePx * 13));
    const houseH = houseW;
    const signFontSize = isCompact ? 8 : 10;
    const signH = isCompact ? 13 : 16;

    // On narrow mobile screens, ensure all 4 houses have comfortable spacing without touching
    const rawCentersX = HOUSE_LAYOUT.map((h) => (h.tileX + 3) * tilePx - camPxX);
    const minGap = isCompact ? Math.max(houseW + 22, 64) : houseW + 22;
    const midX = (rawCentersX[0] + rawCentersX[rawCentersX.length - 1]) / 2;
    const naturalGap = rawCentersX[1] - rawCentersX[0];
    const gap = Math.max(naturalGap, minGap);
    const totalSpan = gap * (HOUSE_LAYOUT.length - 1);
    const clampedMidX = Math.max(
      totalSpan / 2 + 26,
      Math.min(this.viewportW - totalSpan / 2 - 26, midX),
    );
    const baseYRaw = (HOUSE_LAYOUT[0].tileY + 4) * tilePx - camPxY;
    const maxHouseBottomY = this.viewportH - (isCompact ? 76 : 74);
    const baseY = Math.max(80, Math.min(maxHouseBottomY - signH - 4, baseYRaw));

    const houseCenters = new Map<TownDistrictId, { cx: number; topY: number }>();

    for (let i = 0; i < HOUSE_LAYOUT.length; i++) {
      const cfg = HOUSE_LAYOUT[i];
      const def = TOWN_DISTRICT_DEFS[cfg.id];
      const dist = townState.districts[cfg.id];
      const ready = isDistrictRewardReady(townState, cfg.id);
      const pendingGold = Math.floor(dist.pendingGold);
      const isSelected = this.selectedTownDistrictId === cfg.id;

      const cx = clampedMidX - totalSpan / 2 + gap * i;
      const hx = cx - houseW / 2;
      const hy = baseY - houseH;
      houseCenters.set(cfg.id, { cx, topY: hy });

      // 1) Subtle feathered ground contact shadow
      drawSoftContactShadow(ctx, cx, baseY - 2, houseW * 0.46, Math.max(4, houseH * 0.115), 0.72);

      // Selection highlight ring
      if (isSelected) {
        const selPulse = 0.65 + 0.35 * Math.sin(now * 0.008);
        ctx.strokeStyle = `rgba(250, 204, 21, ${selPulse.toFixed(2)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(cx, baseY - 2, houseW * 0.50, Math.max(6, houseH * 0.15), 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 2) Bespoke Nano Banana 3 Zelda-style building sprite
      const bldgImg = this.assets.images.get(cfg.assetKey);
      if (bldgImg && bldgImg.complete && bldgImg.naturalWidth > 0) {
        ctx.drawImage(bldgImg, hx, hy, houseW, houseH);
      }

      // 5) Parchment signboard below house (identical style to Elwin Base Village signboards)
      const nameStr = isCompact
        ? this.lang === 'ko'
          ? def.shortKo
          : def.shortEn
        : this.lang === 'ko'
          ? def.nameKo
          : def.nameEn;
      const signText = `${nameStr} Lv.${dist.level}`;
      ctx.font = `900 ${signFontSize}px ui-monospace, monospace`;
      const sw = Math.max(ctx.measureText(signText).width + 10, isCompact ? 44 : 62);
      const sx = Math.max(4, Math.min(this.viewportW - sw - 4, cx - sw / 2));
      const sy = baseY + 3;

      ctx.fillStyle = isSelected ? '#fef9c3' : '#faf7f0';
      ctx.fillRect(sx, sy, sw, signH);
      ctx.strokeStyle = isSelected ? '#ca8a04' : '#241c17';
      ctx.lineWidth = isSelected ? 1.8 : 1.2;
      ctx.strokeRect(sx, sy, sw, signH);
      ctx.fillStyle = cfg.flagColor;
      ctx.fillRect(sx + 1.5, sy + 1.5, 3, signH - 3);
      ctx.fillStyle = '#241c17';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(signText, sx + sw / 2 + 1.5, sy + signH / 2 + 0.5);

      // 6) Sparkling bouncing green ✅ reward-ready badge directly above the house roof
      let badgeTopY = hy - 6;
      if (ready) {
        const bob = Math.sin(now * 0.008 + i * 0.9) * 3;
        const badgeText = isCompact ? '✓' : `+${pendingGold.toLocaleString()}G`;
        ctx.font = `900 ${isCompact ? 10 : 10}px ui-monospace, monospace`;
        const bw = isCompact ? 20 : Math.max(54, ctx.measureText(badgeText).width + 10);
        const bh = 18;
        const bx = cx - bw / 2;
        const by = hy - bh - 7 + bob;
        badgeTopY = by;

        // Subtle green glow halo
        ctx.fillStyle = 'rgba(34, 197, 94, 0.32)';
        ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);

        ctx.fillStyle = '#16a34a';
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(bx, by, bw, bh);

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeText, bx + bw / 2, by + bh / 2 + 0.5);
      }

      // Reserve bounding rect so hubFacilities signboards never collide with our 4 houses
      const fullLeft = Math.min(hx - 4, sx);
      const fullRight = Math.max(hx + houseW + 4, sx + sw);
      const fullTop = Math.min(hy - 8, badgeTopY);
      const fullBottom = sy + signH;
      const boxW = Math.max(44, fullRight - fullLeft);
      const boxH = Math.max(44, fullBottom - fullTop);
      const hitRect = {
        x: cx - boxW / 2,
        y: fullTop,
        w: boxW,
        h: boxH,
      };
      labelRects.push({
        x: fullLeft - 2,
        y: fullTop - 2,
        w: fullRight - fullLeft + 4,
        h: fullBottom - fullTop + 4,
      });
      this.worldMapTownHouseHitRects.push({
        id: cfg.id,
        labelKo: def.nameKo,
        labelEn: def.nameEn,
        ...hitRect,
        ready,
        pendingGold,
      });
    }

    // 7) Render rising '+XXX Gold' floating texts above collected houses
    this.worldMapTownFloatingTexts = this.worldMapTownFloatingTexts.filter(
      (ft) => now - ft.createdAt < ft.durationMs,
    );
    for (const ft of this.worldMapTownFloatingTexts) {
      const anchor = houseCenters.get(ft.id);
      if (!anchor) continue;
      const progress = Math.min(1, (now - ft.createdAt) / ft.durationMs);
      const alpha = progress < 0.7 ? 1 : Math.max(0, 1 - (progress - 0.7) / 0.3);
      const fy = anchor.topY - 14 - progress * 36;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${isCompact ? 12 : 14}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#181411';
      ctx.strokeText(ft.text, anchor.cx, fy);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, anchor.cx, fy);
      ctx.restore();
    }
  }

  private drawLivePeerEdgeIndicators(
    ctx: CanvasRenderingContext2D,
    tilePx: number,
    camPxX: number,
    camPxY: number,
    now: number,
  ): void {
    if (
      !this.started ||
      this.worldMode !== 'field' ||
      this.worldMapOverview ||
      this.peers.size === 0 ||
      this.pendingFacilityModal ||
      this.activeChoice ||
      this.stageClearBanner
    ) {
      return;
    }
    const isCompact = this.viewportW < 640;
    const hasToast = Boolean(this.toastMessage && this.toastTimer > 0);
    const padTop = isCompact ? (hasToast ? 228 : 184) : (hasToast ? 148 : 108);
    // Keep offscreen peer indicators safely above the mobile Chat Toggle pill & bottom Story Bar
    const padBottom = isCompact ? 218 : 108;
    const cx = this.viewportW * 0.5;
    const cy = this.viewportH * 0.5;
    const pulse = 0.72 + 0.28 * Math.sin(now * 0.008);
    const placedBoxes: Array<{ l: number; t: number; r: number; b: number }> = [];
    let drawn = 0;

    for (const peer of this.peers.values()) {
      if (drawn >= 4) break;
      const peerMode = peer.worldMode || 'field';
      if (peerMode !== this.worldMode) continue;
      const sx = (peer.x / TILE_SIZE + 0.5) * tilePx - camPxX;
      const sy = (peer.y / TILE_SIZE + 0.5) * tilePx - camPxY;
      const onScreen =
        sx >= 24 && sx <= this.viewportW - 24 && sy >= 64 && sy <= this.viewportH - 44;
      if (onScreen) continue;

      const ang = Math.atan2(sy - cy, sx - cx);
      const distTiles = Math.max(1, Math.round(manhattan(peer.gridX, peer.gridY, this.player.gridX, this.player.gridY)));
      const shortName = peer.name.length > 10 ? `${peer.name.slice(0, 9)}…` : peer.name;
      const label = `● ${shortName} ${distTiles}m`;

      ctx.save();
      ctx.font = '800 10px ui-monospace, monospace';
      let tw = this.peerBadgeWidthCache.get(label);
      if (tw === undefined) {
        tw = ctx.measureText(label).width;
        if (this.peerBadgeWidthCache.size >= 128) this.peerBadgeWidthCache.clear();
        this.peerBadgeWidthCache.set(label, tw);
      }
      const pillW = tw + 16;
      const pillH = 20;
      const padX = Math.max(58, Math.ceil(pillW * 0.5 + 10));
      const ex = Math.max(padX, Math.min(this.viewportW - padX, sx));
      let ey = Math.max(padTop, Math.min(this.viewportH - padBottom, sy));

      // Stagger vertically when two offscreen peers clamp onto the same edge slot
      for (let attempt = 0; attempt < 4; attempt++) {
        const l = ex - pillW * 0.5 - 4;
        const r = ex + pillW * 0.5 + 4;
        const t = ey - pillH * 0.5 - 2;
        const b = ey + pillH * 0.5 + 2;
        const collides = placedBoxes.some((p) => l < p.r && r > p.l && t < p.b && b > p.t);
        if (!collides) break;
        const nextDown = ey + 24;
        ey = nextDown <= this.viewportH - padBottom ? nextDown : Math.max(padTop, ey - 24);
      }
      placedBoxes.push({
        l: ex - pillW * 0.5 - 4,
        r: ex + pillW * 0.5 + 4,
        t: ey - pillH * 0.5 - 2,
        b: ey + pillH * 0.5 + 2,
      });
      drawn += 1;

      ctx.translate(ex, ey);

      // Directional pointer triangle
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(pillW * 0.5 + 8, 0);
      ctx.lineTo(pillW * 0.5 - 1, -5);
      ctx.lineTo(pillW * 0.5 - 1, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Dark pill badge with pulsing cyan border
      ctx.fillStyle = 'rgba(10, 18, 28, 0.9)';
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.fillRect(-pillW * 0.5, -pillH * 0.5, pillW, pillH);
      ctx.strokeRect(-pillW * 0.5, -pillH * 0.5, pillW, pillH);

      ctx.fillStyle = '#7dd3fc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, 0.5);
      ctx.restore();
    }
  }

  private pushFloatingText(x: number, y: number, text: string, color: string, now: number, isCrit = false): void {
    this.floatingTexts.push({
      id: this.nextId('ft'),
      x,
      y,
      text,
      color,
      createdAt: now,
      duration: isCrit ? 980 : 850,
      isCrit,
    });
  }

  private triggerFieldShake(intensity: number, duration = 0.12, isMilestone = false): void {
    if (this.reducedMotion.matches || this.worldMapOverview) return;
    const maxInt = isMilestone ? 8.0 : 3.8;
    const maxDur = isMilestone ? 0.36 : 0.18;
    const clampedI = Math.min(maxInt, Math.max(0, intensity));
    const clampedD = Math.min(maxDur, Math.max(0, duration));
    this.fieldShakeIntensity = Math.max(this.fieldShakeIntensity, clampedI);
    this.fieldShakeTime = Math.max(this.fieldShakeTime, clampedD);
    this.fieldShakeDuration = Math.max(this.fieldShakeDuration, this.fieldShakeTime);
  }

  private triggerFieldCamKick(dx: number, dy: number, strength: number): void {
    if (this.reducedMotion.matches || this.worldMapOverview || !Number.isFinite(strength) || strength <= 0) return;
    const len = Math.hypot(dx, dy);
    const nx = len > 0.001 ? dx / len : 0;
    const ny = len > 0.001 ? dy / len : 1;
    this.fieldCamKickX = Math.max(-10, Math.min(10, this.fieldCamKickX + nx * strength));
    this.fieldCamKickY = Math.max(-10, Math.min(10, this.fieldCamKickY + ny * strength));
  }

  private triggerFieldHitstop(durationSec: number, throttleMs = 0): void {
    if (this.reducedMotion.matches || this.worldMapOverview) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (throttleMs > 0 && nowMs - this.fieldLastHitstopAt < throttleMs) return;
    this.fieldLastHitstopAt = nowMs;
    this.fieldHitstopTimer = Math.max(this.fieldHitstopTimer, Math.min(0.065, durationSec));
  }

  private pulseFieldHaptic(ms: number): void {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    if (typeof window !== 'undefined' && window.innerWidth >= 768) return;
    const now = Date.now();
    if (now - this.fieldLastHapticAtMs < 180) return;
    this.fieldLastHapticAtMs = now;
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore browser gesture-policy errors
    }
  }

  private spawnFieldSparks(x: number, y: number, color: string, count: number, speed = 46): void {
    if (this.reducedMotion.matches || this.worldMapOverview) return;
    const cap = 64;
    for (let i = 0; i < count; i++) {
      if (this.fieldSparks.length >= cap) this.fieldSparks.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      const maxLife = 0.24 + Math.random() * 0.2;
      this.fieldSparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 12,
        color,
        size: 1.4 + Math.random() * 1.4,
        life: maxLife,
        maxLife,
      });
    }
  }

  private spawnFieldShockwave(x: number, y: number, maxRadius: number, color: string, duration = 0.3, lineWidth = 2): void {
    if (this.reducedMotion.matches || this.worldMapOverview) return;
    if (this.fieldShockwaves.length >= 12) this.fieldShockwaves.shift();
    this.fieldShockwaves.push({ x, y, maxRadius, color, life: duration, maxLife: duration, lineWidth });
  }

  private updateFieldCombatJuice(dt: number): void {
    if (this.fieldShakeTime > 0) {
      this.fieldShakeTime = Math.max(0, this.fieldShakeTime - dt);
      if (this.fieldShakeTime <= 0) {
        this.fieldShakeIntensity = 0;
        this.fieldShakeDuration = 0;
      }
    }
    if (Math.abs(this.fieldCamKickX) > 0.05 || Math.abs(this.fieldCamKickY) > 0.05) {
      const decay = Math.exp(-16 * dt);
      this.fieldCamKickX *= decay;
      this.fieldCamKickY *= decay;
    } else {
      this.fieldCamKickX = 0;
      this.fieldCamKickY = 0;
    }
    if (this.fieldDamageFlash > 0) this.fieldDamageFlash = Math.max(0, this.fieldDamageFlash - dt * 2.8);
    if (this.fieldCritFlash > 0) this.fieldCritFlash = Math.max(0, this.fieldCritFlash - dt * 3.6);

    let sWrite = 0;
    for (let i = 0; i < this.fieldSparks.length; i++) {
      const p = this.fieldSparks[i];
      p.life -= dt;
      if (p.life > 0) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.exp(-5.5 * dt);
        p.vy = p.vy * Math.exp(-5.5 * dt) + 55 * dt;
        this.fieldSparks[sWrite++] = p;
      }
    }
    this.fieldSparks.length = sWrite;

    let wWrite = 0;
    for (let i = 0; i < this.fieldShockwaves.length; i++) {
      const sw = this.fieldShockwaves[i];
      sw.life -= dt;
      if (sw.life > 0) {
        this.fieldShockwaves[wWrite++] = sw;
      }
    }
    this.fieldShockwaves.length = wWrite;

    let gWrite = 0;
    for (let i = 0; i < this.fieldDashGhosts.length; i++) {
      const g = this.fieldDashGhosts[i];
      g.life -= dt;
      if (g.life > 0) {
        this.fieldDashGhosts[gWrite++] = g;
      }
    }
    this.fieldDashGhosts.length = gWrite;
  }

  private renderFieldCombatVfx(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (let i = 0; i < this.fieldShockwaves.length; i++) {
      const sw = this.fieldShockwaves[i];
      const prog = 1 - Math.max(0, sw.life / Math.max(0.01, sw.maxLife));
      const ease = 1 - (1 - prog) * (1 - prog);
      const r = Math.max(2, sw.maxRadius * ease) * this.zoom;
      ctx.globalAlpha = Math.max(0, (1 - prog) * 0.78);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = Math.max(1, sw.lineWidth * (1 - prog * 0.55) * (this.zoom * 0.5));
      ctx.beginPath();
      ctx.arc(sw.x * this.zoom, sw.y * this.zoom, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < this.fieldSparks.length; i++) {
      const p = this.fieldSparks[i];
      const a = Math.max(0, p.life / Math.max(0.01, p.maxLife));
      const sz = Math.max(1.5, p.size * a * this.zoom * 0.55);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x * this.zoom - sz * 0.5, p.y * this.zoom - sz * 0.5, sz, sz);
    }
    ctx.restore();
  }

  // AAA-046: Zero-GC 256x256 pre-baked vignette stamps (eliminates 60-240/sec full-screen createRadialGradient allocations)
  private getFieldVignetteStamp(kind: 'depth' | 'danger' | 'gold'): HTMLCanvasElement {
    if (kind === 'depth' && this.fieldDepthVigCanvas) return this.fieldDepthVigCanvas;
    if (kind === 'danger' && this.fieldDangerVigCanvas) return this.fieldDangerVigCanvas;
    if (kind === 'gold' && this.fieldGoldVigCanvas) return this.fieldGoldVigCanvas;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const vctx = c.getContext('2d');
    if (vctx) {
      const g =
        kind === 'depth'
          ? vctx.createRadialGradient(128, 123, 86, 128, 128, 180)
          : kind === 'danger'
            ? vctx.createRadialGradient(128, 128, 66, 128, 128, 178)
            : vctx.createRadialGradient(128, 128, 86, 128, 128, 178);
      if (kind === 'depth') {
        g.addColorStop(0, 'rgba(20, 14, 10, 0)');
        g.addColorStop(0.72, 'rgba(20, 14, 10, 0.25)');
        g.addColorStop(1, 'rgba(20, 14, 10, 1)');
      } else if (kind === 'danger') {
        g.addColorStop(0, 'rgba(185, 28, 28, 0)');
        g.addColorStop(1, 'rgba(220, 38, 38, 1)');
      } else {
        g.addColorStop(0, 'rgba(253, 224, 71, 0)');
        g.addColorStop(1, 'rgba(253, 224, 71, 1)');
      }
      vctx.fillStyle = g;
      vctx.fillRect(0, 0, 256, 256);
    }
    if (kind === 'depth') this.fieldDepthVigCanvas = c;
    else if (kind === 'danger') this.fieldDangerVigCanvas = c;
    else this.fieldGoldVigCanvas = c;
    return c;
  }

  private renderFieldScreenVignettes(ctx: CanvasRenderingContext2D, now: number): void {
    if (!this.started) return;
    const w = this.viewportW;
    const h = this.viewportH;
    ctx.save();
    // Subtle cinematic edge depth vignette (frames focal hero & Warm Parchment HUD cleanly)
    ctx.globalAlpha = 0.16;
    ctx.drawImage(this.getFieldVignetteStamp('depth'), 0, 0, w, h);
    if (!this.reducedMotion.matches) {
      const inDangerContext = now < this.playerInCombatUntil || (this.worldRaid && this.worldRaid.status === 'active');
      if (inDangerContext && !this.player.isDead && this.player.hp > 0 && this.player.maxHp > 0) {
        const hpRatio = this.player.hp / this.player.maxHp;
        if (hpRatio <= 0.3) {
          const severity = (0.3 - hpRatio) / 0.3;
          const heartbeat = 0.55 + 0.45 * Math.sin(now * 0.009);
          ctx.globalAlpha = (0.08 + severity * 0.16) * heartbeat;
          ctx.drawImage(this.getFieldVignetteStamp('danger'), 0, 0, w, h);
        }
      }
      if (this.fieldDamageFlash > 0.01) {
        ctx.globalAlpha = Math.min(0.4, this.fieldDamageFlash * 0.4);
        ctx.drawImage(this.getFieldVignetteStamp('danger'), 0, 0, w, h);
      }
      if (this.fieldCritFlash > 0.01) {
        ctx.globalAlpha = Math.min(0.16, this.fieldCritFlash * 0.16);
        ctx.drawImage(this.getFieldVignetteStamp('gold'), 0, 0, w, h);
      }
    }
    ctx.restore();
  }

  private pushBubble(entityId: string, text: string, now: number, duration = 3500, isHtml = false): void {
    this.bubbles = this.bubbles.filter((b) => b.entityId !== entityId);
    this.bubbles.push({ entityId, text, isHtml, createdAt: now, duration });
  }

  public showToast(msg: string, durationMs = 2800): void {
    this.toastMessage = msg;
    this.toastTimer = durationMs;
  }

  private drawDiabloPortal(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    tilePx: number,
    color: 'blue' | 'crimson',
    now: number,
  ): void {
    const isBlue = color === 'blue';
    const portalKey = isBlue ? 'vfx-d2-portal-blue' : 'vfx-d2-portal-red';
    const portalImg = this.assets.images.get(portalKey);
    const pulse = 1 + Math.sin(now / 220) * 0.05;
    const w = tilePx * 1.65 * pulse;
    const h = tilePx * 2.45 * pulse;

    ctx.save();
    // Carved Nano Banana 3 glowing stone waypoint pad beneath Diablo portal
    const wpImg = getDiaUiVfxImage('vfx_waypoint_circle');
    if (wpImg) {
      ctx.save();
      ctx.translate(cx, cy + tilePx * 0.52);
      ctx.scale(1, 0.52);
      ctx.globalAlpha = 0.88;
      ctx.imageSmoothingEnabled = true;
      const wpSize = tilePx * 2.35;
      ctx.drawImage(wpImg, -wpSize * 0.5, -wpSize * 0.5, wpSize, wpSize);
      ctx.restore();
    }
    // Ground reflection glow under the Diablo 2 portal
    const floorGrad = ctx.createRadialGradient(cx, cy + tilePx * 0.55, tilePx * 0.1, cx, cy + tilePx * 0.55, tilePx * 1.15);
    floorGrad.addColorStop(0, isBlue ? 'rgba(125, 211, 252, 0.72)' : 'rgba(251, 113, 133, 0.72)');
    floorGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = floorGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + tilePx * 0.55, tilePx * 1.1, tilePx * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    if (portalImg && portalImg.complete && portalImg.naturalWidth > 0) {
      // Layer 1: Main upright Diablo 2 vortex sprite
      ctx.drawImage(portalImg, cx - w * 0.5, cy - h * 0.58, w, h);
      // Layer 2: Subtle counter-swirling additive plasma core
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.42 + 0.18 * Math.sin(now / 180);
      ctx.translate(cx, cy - tilePx * 0.12);
      ctx.scale(0.68, 1.0);
      ctx.rotate((now / 900) * (isBlue ? 1 : -1));
      const coreR = tilePx * 0.85;
      ctx.drawImage(portalImg, -coreR, -coreR, coreR * 2, coreR * 2);
      ctx.restore();
    } else {
      const outerR = tilePx * 0.95;
      const c1 = isBlue ? 'rgba(56, 189, 248, 0.9)' : 'rgba(244, 63, 94, 0.9)';
      const c2 = isBlue ? 'rgba(37, 99, 235, 0.45)' : 'rgba(153, 27, 27, 0.45)';
      const grad = ctx.createRadialGradient(cx, cy, outerR * 0.15, cx, cy, outerR);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, c1);
      grad.addColorStop(0.75, c2);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, outerR * 0.72, outerR * 1.05, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderHubOrTavernScene(
    ctx: CanvasRenderingContext2D,
    tilePx: number,
    now: number,
    sceneTime: number,
    drawFrame: (
      img: HTMLImageElement,
      sx: number,
      sy: number,
      sw: number,
      sh: number,
      x: number,
      y: number,
      w: number,
      h: number,
    ) => void,
    camPxX = 0,
  ): void {
    const isTavern = this.worldMode === 'tavern_interior';
    const isLibrary = this.worldMode === 'library_interior';
    const w = this.width;
    const h = this.height;
    const tilesheet = this.assets.tilesheet;
    const hubTileSrc = tilesheet ? Math.max(16, Math.round(tilesheet.width / 20)) : 16;
    const tilesetCols = tilesheet ? Math.max(1, Math.floor(tilesheet.width / hubTileSrc)) : 20;

    const drawBqTile = (tid: number, gx: number, gy: number) => {
      if (!tilesheet || tilesheet.width <= 0) return;
      const idx = Math.max(0, tid - 1);
      const sx = (idx % tilesetCols) * hubTileSrc;
      const sy = Math.floor(idx / tilesetCols) * hubTileSrc;
      ctx.imageSmoothingEnabled = hubTileSrc > 16;
      ctx.drawImage(
        tilesheet,
        sx,
        sy,
        hubTileSrc,
        hubTileSrc,
        gx * tilePx,
        gy * tilePx,
        Math.ceil(tilePx),
        Math.ceil(tilePx),
      );
    };

    const drawSignedText = (text: string, x: number, y: number, color: string, sizePx: number) => {
      ctx.save();
      ctx.font = `800 ${sizePx}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.lineWidth = Math.max(2.5, sizePx * 0.25);
      ctx.strokeStyle = 'rgba(8, 12, 20, 0.92)';
      ctx.strokeText(text, x, y);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
      ctx.restore();
    };

    const drawQueue: Array<{ sortY: number; draw: () => void }> = [];

    const queueActor = (act: {
      x: number;
      y: number;
      artKey: string;
      name: string;
      sub?: string;
      color: string;
      isPlayer?: boolean;
      orientation?: Orientation;
      facingLeft?: boolean;
      animState?: 'idle' | 'walk' | 'atk';
    }) => {
      drawQueue.push({
        sortY: act.y + TILE_SIZE * 0.92,
        draw: () => {
          const px = act.x * this.zoom;
          const py = act.y * this.zoom;
          const img = this.assets.images.get(act.artKey);
          const sheetImg = this.assets.sheets.get(act.artKey);
          const smeta = this.assets.sheetsMeta[act.artKey];
          if (!sheetImg && act.artKey) {
            void ensureQuestSpriteSheets(this.assets, [act.artKey]);
          }
          const aspect = img ? img.naturalWidth / Math.max(1, img.naturalHeight) : 1;
          const height = tilePx * 1.92;
          const width = Math.min(height * aspect, tilePx * 2.55);
          const artH = width / aspect;
          const foot = tilePx * 0.92;
          const oy = foot - artH;

          const actFacingLeft = act.facingLeft ?? act.orientation === 'left';
          ctx.save();
          if (actFacingLeft) {
            ctx.translate(px + tilePx, py);
            ctx.scale(-1, 1);
          } else {
            ctx.translate(px, py);
          }
          drawSoftContactShadow(
            ctx,
            tilePx * 0.5,
            foot - tilePx * 0.04,
            width * 0.42,
            Math.max(4, tilePx * 0.16),
            0.7,
          );
          const isInteriorIdle = sceneTime > 0 && act.animState !== 'walk';
          const isInteriorKadanOrCelia = act.isPlayer || act.artKey === 'companion_celia';
          const iBreathAmp = isInteriorIdle ? (isInteriorKadanOrCelia ? 0.042 : 0.02) : 0;
          const iBreathPhase = act.isPlayer ? 0 : act.artKey === 'companion_celia' ? 1.35 : 2.7;
          const iBreathWave = iBreathAmp > 0 ? Math.sin(sceneTime * 0.0036 + iBreathPhase) : 0;
          const iBreathSy = 1 + iBreathWave * iBreathAmp;
          const iBreathSx = 1 - iBreathWave * (iBreathAmp * 0.48);
          const iBreathLiftY = iBreathAmp > 0 ? -Math.max(0, iBreathWave) * (1.25 * this.zoom) : 0;

          if (sheetImg && smeta) {
            const row = act.animState === 'walk' ? smeta.walkRow : smeta.idleRow;
            const walkStep = smeta.walkFrames >= 6 ? 75 : 120;
            const idleStep = smeta.idleFrames >= 6 ? 165 : 420;
            const col =
              act.animState === 'walk'
                ? Math.floor(sceneTime / walkStep) % Math.max(1, smeta.walkFrames)
                : smeta.idleStart + (Math.floor(sceneTime / idleStep) % Math.max(1, smeta.idleFrames));
            const drawSize = artH * (256 / 232);
            const footPad = drawSize * (8 / 256);
            ctx.imageSmoothingEnabled = true;
            ctx.translate(tilePx / 2, foot + footPad + iBreathLiftY);
            if (iBreathAmp > 0) ctx.scale(iBreathSx, iBreathSy);
            ctx.drawImage(
              sheetImg,
              col * smeta.frameW,
              row * smeta.frameH,
              smeta.frameW,
              smeta.frameH,
              -drawSize / 2,
              -drawSize,
              drawSize,
              drawSize,
            );
          } else if (img) {
            ctx.imageSmoothingEnabled = true;
            ctx.translate(tilePx / 2, foot + iBreathLiftY);
            if (iBreathAmp > 0) ctx.scale(iBreathSx, iBreathSy);
            ctx.drawImage(img, -width / 2, -artH, width, artH);
          }
          if (act.isPlayer && (this.save.selectedHero || 'kadan') === 'kadan') {
            drawKadanSkinOverlay(ctx, this.cachedKadanSkin, artH, sceneTime);
          }
          ctx.restore();

          const fontSize = Math.max(10, Math.round(5.4 * this.zoom));
          const lx = px + tilePx / 2;
          const ly = py + oy - 5;
          drawSignedText(act.name, lx, ly, act.color, fontSize);
          if (act.sub) {
            drawSignedText(
              act.sub,
              lx,
              ly - fontSize - 2,
              '#e2e8f0',
              Math.max(8, Math.round(4.2 * this.zoom)),
            );
          }
        },
      });
    };

    if (isTavern) {
      // 1. Textured Oak Wood-Plank Floorboards & Wall Wainscoting
      const plankShades = ['#6a4329', '#5f3b23', '#71482c', '#58361f'];
      for (let gy = 0; gy < h; gy++) {
        for (let gx = 0; gx < w; gx++) {
          const xPx = gx * tilePx;
          const yPx = gy * tilePx;
          const isNorthWall = gy < 2;
          const isSideWall = gx === 0 || gx === w - 1 || gy === h - 1;
          if (isNorthWall) {
            // Stone masonry lower wainscot (gy === 1) + dark oak timber beams (gy === 0)
            ctx.fillStyle = gy === 0 ? '#2b1b12' : '#4a3529';
            ctx.fillRect(xPx, yPx, Math.ceil(tilePx), Math.ceil(tilePx));
            if (gy === 1) {
              ctx.fillStyle = (gx + gy) % 2 === 0 ? 'rgba(90, 74, 62, 0.45)' : 'rgba(58, 42, 34, 0.45)';
              ctx.fillRect(xPx + 1, yPx + 1, tilePx - 2, tilePx * 0.45);
              ctx.fillRect(xPx + 2, yPx + tilePx * 0.52, tilePx - 4, tilePx * 0.42);
              // Inner shadow falling on top of floorboards
              ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
              ctx.fillRect(xPx, yPx + tilePx - 3, Math.ceil(tilePx), 4);
            } else {
              // Timber beams & brass rivets
              ctx.fillStyle = '#3b2416';
              ctx.fillRect(xPx, yPx + tilePx * 0.72, Math.ceil(tilePx), tilePx * 0.28);
            }
          } else if (isSideWall) {
            ctx.fillStyle = '#23150e';
            ctx.fillRect(xPx, yPx, Math.ceil(tilePx), Math.ceil(tilePx));
            ctx.fillStyle = 'rgba(180, 120, 68, 0.14)';
            ctx.fillRect(xPx + 2, yPx + 2, tilePx - 4, tilePx - 4);
          } else {
            const shade = plankShades[(gx * 3 + gy * 7) & 3];
            ctx.fillStyle = shade;
            ctx.fillRect(xPx, yPx, Math.ceil(tilePx), Math.ceil(tilePx));
            // Horizontal plank seams & staggered vertical butt joints
            ctx.fillStyle = 'rgba(20, 11, 6, 0.32)';
            ctx.fillRect(xPx, yPx + Math.floor(tilePx * 0.5), Math.ceil(tilePx), 1);
            ctx.fillRect(xPx, yPx + Math.ceil(tilePx) - 1, Math.ceil(tilePx), 1);
            const stagger = gy % 2 === 0 ? 0.25 : 0.7;
            ctx.fillRect(xPx + tilePx * stagger, yPx, 1, tilePx * 0.5);
            ctx.fillRect(xPx + tilePx * ((stagger + 0.45) % 1), yPx + tilePx * 0.5, 1, tilePx * 0.5);
          }
        }
      }

      // 2. Northern Wall Windows, Guild Banners & Central Stone Hearth Fireplace
      for (const wx of [4.2, 18.6]) {
        const winX = wx * tilePx;
        const winY = 0.22 * tilePx;
        const winW = 1.6 * tilePx;
        const winH = 1.45 * tilePx;
        ctx.save();
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(winX - 2, winY - 2, winW + 4, winH + 4);
        const wGrad = ctx.createLinearGradient(winX, winY, winX, winY + winH);
        wGrad.addColorStop(0, '#93c5fd');
        wGrad.addColorStop(1, '#3b82f6');
        ctx.fillStyle = wGrad;
        ctx.fillRect(winX, winY, winW, winH);
        ctx.strokeStyle = '#3b2416';
        ctx.lineWidth = Math.max(1.5, this.zoom * 0.8);
        ctx.beginPath();
        ctx.moveTo(winX + winW * 0.5, winY);
        ctx.lineTo(winX + winW * 0.5, winY + winH);
        ctx.moveTo(winX, winY + winH * 0.5);
        ctx.lineTo(winX + winW, winY + winH * 0.5);
        ctx.stroke();
        // Moonlight shaft onto wooden floor
        const shaft = ctx.createLinearGradient(winX, winY + winH, winX + winW * 0.4, winY + winH + 3.2 * tilePx);
        shaft.addColorStop(0, 'rgba(147, 197, 253, 0.22)');
        shaft.addColorStop(1, 'rgba(147, 197, 253, 0)');
        ctx.fillStyle = shaft;
        ctx.beginPath();
        ctx.moveTo(winX, winY + winH);
        ctx.lineTo(winX + winW, winY + winH);
        ctx.lineTo(winX + winW * 1.45, winY + winH + 3.1 * tilePx);
        ctx.lineTo(winX - winW * 0.2, winY + winH + 3.1 * tilePx);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Crimson-Gold SNSHero Tavern Guild Banners
      for (const bx of [7.5, 15.7]) {
        const rx = bx * tilePx;
        const ry = 0.25 * tilePx;
        ctx.fillStyle = '#991b1b';
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + 0.9 * tilePx, ry);
        ctx.lineTo(rx + 0.9 * tilePx, ry + 1.45 * tilePx);
        ctx.lineTo(rx + 0.45 * tilePx, ry + 1.2 * tilePx);
        ctx.lineTo(rx, ry + 1.45 * tilePx);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Central Stone Hearth Fireplace (x: 10.6..13.4, y: 0.15..2.05) with crackling fire
      const fpX = 10.6 * tilePx;
      const fpY = 0.15 * tilePx;
      const fpW = 2.8 * tilePx;
      const fpH = 1.9 * tilePx;
      ctx.save();
      ctx.fillStyle = '#44403c';
      ctx.fillRect(fpX, fpY, fpW, fpH);
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 2;
      ctx.strokeRect(fpX, fpY, fpW, fpH);
      // Mantlepiece oak shelf
      ctx.fillStyle = '#78350f';
      ctx.fillRect(fpX - 4, fpY + 0.58 * tilePx, fpW + 8, 0.24 * tilePx);
      // Hearth pit
      ctx.fillStyle = '#18110e';
      ctx.fillRect(fpX + 0.35 * tilePx, fpY + 0.85 * tilePx, fpW - 0.7 * tilePx, 0.95 * tilePx);
      // Animated flames & rising sparks
      const flicker = Math.sin(now * 0.012) * 0.14 + Math.cos(now * 0.023) * 0.08;
      const flameCx = fpX + fpW * 0.5;
      const flameBaseY = fpY + 1.72 * tilePx;
      for (let f = -2; f <= 2; f++) {
        const fx = flameCx + f * 0.26 * tilePx + Math.sin(now * 0.015 + f) * 2;
        const fh = (0.55 - Math.abs(f) * 0.09 + flicker) * tilePx;
        ctx.fillStyle = f % 2 === 0 ? 'rgba(249, 115, 22, 0.88)' : 'rgba(251, 191, 36, 0.9)';
        ctx.beginPath();
        ctx.moveTo(fx - 0.18 * tilePx, flameBaseY);
        ctx.quadraticCurveTo(fx, flameBaseY - fh, fx + 0.18 * tilePx, flameBaseY);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(254, 240, 138, 0.95)';
      ctx.beginPath();
      ctx.ellipse(flameCx, flameBaseY - 0.14 * tilePx, 0.45 * tilePx, 0.18 * tilePx, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 3. Ornate Royal Crimson-and-Gold Hearth Carpet (x: 9..15, y: 5..12)
      const rugX = 9 * tilePx;
      const rugY = 5 * tilePx;
      const rugW = 6 * tilePx;
      const rugH = 7 * tilePx;
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
      ctx.fillRect(rugX + 2, rugY + 3, rugW, rugH);
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(rugX, rugY, rugW, rugH);
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(rugX + 0.3 * tilePx, rugY + 0.3 * tilePx, rugW - 0.6 * tilePx, rugH - 0.6 * tilePx);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = Math.max(1.5, this.zoom * 0.9);
      ctx.strokeRect(rugX + 3, rugY + 3, rugW - 6, rugH - 6);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
      ctx.beginPath();
      ctx.moveTo(rugX + rugW * 0.5, rugY + 0.8 * tilePx);
      ctx.lineTo(rugX + rugW - 0.8 * tilePx, rugY + rugH * 0.5);
      ctx.lineTo(rugX + rugW * 0.5, rugY + rugH - 0.8 * tilePx);
      ctx.lineTo(rugX + 0.8 * tilePx, rugY + rugH * 0.5);
      ctx.closePath();
      ctx.stroke();
      // Gold carpet fringe
      ctx.fillStyle = '#d97706';
      for (let fx = rugX + 4; fx < rugX + rugW - 4; fx += Math.max(4, tilePx * 0.22)) {
        ctx.fillRect(fx, rugY - 3, 2, 3);
        ctx.fillRect(fx, rugY + rugH, 2, 3);
      }
      ctx.restore();

      // 4. South Exit Arched Emerald-Gold Threshold Mat
      const exX = (TAVERN_INTERIOR_SIZE.exitX - 0.6) * tilePx;
      const exY = TAVERN_INTERIOR_SIZE.exitY * tilePx;
      const exW = 2.2 * tilePx;
      const exH = 0.95 * tilePx;
      ctx.save();
      ctx.fillStyle = '#065f46';
      ctx.fillRect(exX, exY, exW, exH);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      ctx.strokeRect(exX + 1, exY + 1, exW - 2, exH - 2);
      ctx.restore();
      drawSignedText(
        this.lang === 'ko' ? '▼ 엘윈 광장 (나가기)' : '▼ EXIT TO ELWIN',
        (TAVERN_INTERIOR_SIZE.exitX + 0.5) * tilePx,
        (TAVERN_INTERIOR_SIZE.exitY - 0.18) * tilePx,
        '#a7f3d0',
        Math.max(10, Math.round(5.4 * this.zoom)),
      );

      // 5. Queue Y-Sorted 3D Tavern Furniture (Bar Counter, Card Tables + Candles, Corner Oak Barrels)
      // Oak Bar Counter (x: 7..16, y: 3)
      drawQueue.push({
        sortY: 3.92 * TILE_SIZE,
        draw: () => {
          const bx = 7 * tilePx;
          const by = 2.85 * tilePx;
          const bw = 10 * tilePx;
          const bh = 1.15 * tilePx;
          ctx.save();
          // Floor drop shadow
          ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
          ctx.fillRect(bx + 3, by + bh, bw - 4, tilePx * 0.25);
          // Front wood panel body
          ctx.fillStyle = '#451a03';
          ctx.fillRect(bx, by + bh * 0.45, bw, bh * 0.55);
          ctx.strokeStyle = '#290f02';
          ctx.lineWidth = 1.5;
          for (let px = bx + tilePx; px < bx + bw; px += tilePx * 1.6) {
            ctx.strokeRect(px - tilePx * 0.8, by + bh * 0.54, tilePx * 1.2, bh * 0.34);
          }
          // Brass footrail
          ctx.fillStyle = '#d97706';
          ctx.fillRect(bx + 6, by + bh - 3, bw - 12, 2.5);
          // Top beveled mahogany bar slab
          ctx.fillStyle = '#92400e';
          ctx.fillRect(bx - 2, by, bw + 4, bh * 0.52);
          ctx.fillStyle = '#b45309';
          ctx.fillRect(bx, by + 2, bw, bh * 0.22);
          // Foamy ale mugs & glowing elixirs along counter
          for (const mx of [8.2, 10.6, 13.8, 15.6]) {
            ctx.fillStyle = '#78350f';
            ctx.fillRect(mx * tilePx, by + 0.14 * tilePx, 0.28 * tilePx, 0.3 * tilePx);
            ctx.fillStyle = '#fef3c7';
            ctx.fillRect(mx * tilePx, by + 0.08 * tilePx, 0.28 * tilePx, 0.1 * tilePx);
          }
          ctx.restore();
        },
      });

      // Corner Ale Barrels (x: 2, y: 3 and x: 21, y: 3)
      for (const barrelX of [2, 21]) {
        drawQueue.push({
          sortY: 3.92 * TILE_SIZE,
          draw: () => {
            const rx = barrelX * tilePx + tilePx * 0.5;
            const ry = 3.45 * tilePx;
            ctx.save();
            drawSoftContactShadow(ctx, rx, ry + 0.36 * tilePx, 0.48 * tilePx, 0.16 * tilePx, 0.64);
            ctx.fillStyle = '#78350f';
            ctx.beginPath();
            ctx.ellipse(rx, ry, 0.42 * tilePx, 0.52 * tilePx, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = Math.max(1.5, this.zoom * 0.8);
            ctx.beginPath();
            ctx.moveTo(rx - 0.39 * tilePx, ry - 0.16 * tilePx);
            ctx.lineTo(rx + 0.39 * tilePx, ry - 0.16 * tilePx);
            ctx.moveTo(rx - 0.39 * tilePx, ry + 0.16 * tilePx);
            ctx.lineTo(rx + 0.39 * tilePx, ry + 0.16 * tilePx);
            ctx.stroke();
            ctx.fillStyle = '#92400e';
            ctx.beginPath();
            ctx.ellipse(rx, ry - 0.36 * tilePx, 0.34 * tilePx, 0.14 * tilePx, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          },
        });
      }

      // Helper for lazy Christmas Tavern props
      const getTavernXmasImg = (key: 'xmas_tree' | 'xmas_wreath' | 'xmas_gifts' | 'xmas_fireplace'): HTMLImageElement | null => {
        let img = this.xmasPropCache.get(key);
        if (!img && typeof Image !== 'undefined') {
          img = new Image();
          img.decoding = 'async';
          img.src = `/quest-assets/buildings/${key}.webp`;
          this.xmasPropCache.set(key, img);
        }
        return img && img.complete && img.naturalWidth > 0 ? img : null;
      };

      // Twinkling Christmas fairy-light garlands strung along top rafters
      ctx.save();
      const lightColors = ['#fde047', '#ef4444', '#4ade80', '#38bdf8'];
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let gx = 1; gx <= w - 2; gx++) {
        const lx = (gx + 0.5) * tilePx;
        const sag = Math.sin((gx % 4) * (Math.PI / 4)) * tilePx * 0.28;
        const ly = 0.22 * tilePx + sag;
        if (gx === 1) ctx.moveTo(lx, ly);
        else ctx.lineTo(lx, ly);
      }
      ctx.stroke();
      for (let gx = 1; gx <= w - 2; gx++) {
        const lx = (gx + 0.5) * tilePx;
        const sag = Math.sin((gx % 4) * (Math.PI / 4)) * tilePx * 0.28;
        const ly = 0.24 * tilePx + sag;
        const glow = 0.55 + 0.45 * Math.sin(now * 0.006 + gx);
        ctx.globalAlpha = glow;
        ctx.fillStyle = lightColors[gx % lightColors.length];
        ctx.beginPath();
        ctx.arc(lx, ly, Math.max(2, tilePx * 0.11), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Overlay Nano Banana 3 Holly Wreaths flanking the north hearth wall
      const wreathImg = getTavernXmasImg('xmas_wreath');
      if (wreathImg) {
        for (const wx of [6.2, 17.8]) {
          const wSz = 1.45 * tilePx;
          ctx.drawImage(wreathImg, wx * tilePx - wSz * 0.5, 0.28 * tilePx, wSz, wSz);
        }
      }

      // Overlay Nano Banana 3 Christmas Fireplace with stockings if loaded, else fallback stone hearth
      const fpImg = getTavernXmasImg('xmas_fireplace');
      if (fpImg) {
        const fSz = 2.6 * tilePx;
        ctx.drawImage(fpImg, 12.0 * tilePx - fSz * 0.5, 0.05 * tilePx, fSz, fSz);
      }

      // Two 3D Oak Banquet Tables with Festive Crimson/Gold Runners, Holiday Feast Plates & Candles
      for (const tblX of [7, 15]) {
        drawQueue.push({
          sortY: 8.9 * TILE_SIZE,
          draw: () => {
            const tx = tblX * tilePx;
            const ty = 6.9 * tilePx;
            const tw = 2 * tilePx;
            const th = 1.95 * tilePx;
            ctx.save();
            // Wooden stools around table
            ctx.fillStyle = '#7c2d12';
            for (const [sx, sy] of [
              [tx - 0.28 * tilePx, ty + 0.45 * tilePx],
              [tx + tw + 0.28 * tilePx, ty + 0.45 * tilePx],
              [tx + 0.5 * tilePx, ty + th + 0.24 * tilePx],
              [tx + 1.5 * tilePx, ty + th + 0.24 * tilePx],
            ]) {
              ctx.beginPath();
              ctx.arc(sx, sy, 0.24 * tilePx, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#451a03';
              ctx.lineWidth = 1.2;
              ctx.stroke();
            }
            // Shadow + table legs
            ctx.fillStyle = 'rgba(0,0,0,0.4)';
            ctx.fillRect(tx + 4, ty + th, tw - 4, 0.32 * tilePx);
            ctx.fillStyle = '#451a03';
            ctx.fillRect(tx + 0.15 * tilePx, ty + th * 0.72, tw - 0.3 * tilePx, 0.45 * tilePx);
            // Table top & Crimson-Gold Christmas banquet runner
            ctx.fillStyle = '#78350f';
            ctx.fillRect(tx, ty, tw, th * 0.82);
            ctx.fillStyle = '#92400e';
            ctx.fillRect(tx + 2, ty + 2, tw - 4, th * 0.76);
            ctx.fillStyle = '#991b1b';
            ctx.fillRect(tx + 0.22 * tilePx, ty + 0.22 * tilePx, tw - 0.44 * tilePx, th * 0.48);
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(tx + 0.22 * tilePx, ty + 0.22 * tilePx, tw - 0.44 * tilePx, th * 0.48);
            // Holiday feast mugs & gingerbread plates
            ctx.fillStyle = '#fef3c7';
            ctx.beginPath();
            ctx.arc(tx + 0.52 * tilePx, ty + 0.52 * tilePx, 0.18 * tilePx, 0, Math.PI * 2);
            ctx.arc(tx + 1.46 * tilePx, ty + 0.58 * tilePx, 0.18 * tilePx, 0, Math.PI * 2);
            ctx.fill();
            // Flickering table candle
            const cFlicker = 0.8 + Math.sin(now * 0.015 + tblX) * 0.2;
            ctx.fillStyle = '#fde68a';
            ctx.fillRect(tx + tw * 0.5 - 2, ty + 0.42 * tilePx, 4, 6);
            ctx.fillStyle = `rgba(251, 191, 36, ${cFlicker.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(tx + tw * 0.5, ty + 0.38 * tilePx, 3.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          },
        });
      }

      // Grand Glowing Nano Banana 3 Christmas Tree & Gift Piles in Center Plaza of Tavern
      drawQueue.push({
        sortY: 6.45 * TILE_SIZE,
        draw: () => {
          const tImg = getTavernXmasImg('xmas_tree');
          const gImg = getTavernXmasImg('xmas_gifts');
          const cx = 12.0 * tilePx;
          const cy = 6.35 * tilePx;
          const tSz = 3.6 * tilePx;
          ctx.save();
          const glow = ctx.createRadialGradient(cx, cy - tSz * 0.35, tSz * 0.08, cx, cy - tSz * 0.35, tSz * 0.65);
          glow.addColorStop(0, 'rgba(253, 224, 71, 0.36)');
          glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(cx, cy - tSz * 0.35, tSz * 0.65, 0, Math.PI * 2);
          ctx.fill();
          if (tImg) {
            ctx.drawImage(tImg, cx - tSz * 0.5, cy - tSz * 0.9, tSz, tSz);
          }
          if (gImg) {
            const gSz = 1.65 * tilePx;
            ctx.drawImage(gImg, cx - tSz * 0.56, cy - gSz * 0.72, gSz, gSz);
            ctx.drawImage(gImg, cx + tSz * 0.14, cy - gSz * 0.72, gSz, gSz);
          }
          ctx.restore();
        },
      });
      for (const [gx, gy] of [[3.5, 9.2], [20.5, 9.2]]) {
        drawQueue.push({
          sortY: gy * TILE_SIZE,
          draw: () => {
            const gImg = getTavernXmasImg('xmas_gifts');
            if (gImg) {
              const gSz = 1.65 * tilePx;
              ctx.drawImage(gImg, gx * tilePx - gSz * 0.5, gy * tilePx - gSz * 0.8, gSz, gSz);
            }
          },
        });
      }

      for (const npc of TAVERN_NPCS) {
        const rawSub = this.lang === 'ko' ? npc.roleKo : npc.roleEn;
        queueActor({
          x: npc.x * TILE_SIZE,
          y: npc.y * TILE_SIZE,
          artKey: npc.spriteId,
          name: this.lang === 'ko' ? npc.nameKo : npc.nameEn,
          sub: this.viewportW < 540 ? '' : rawSub,
          color: npc.accentColor,
        });
      }
    } else if (isLibrary) {
      // === ELWIN GRAND LIBRARY INTERIOR (Tile-Rendered Cozy Reading Hall with Left/Right Librarians) ===
      for (let gy = 0; gy < h; gy++) {
        for (let gx = 0; gx < w; gx++) {
          const xPx = gx * tilePx;
          const yPx = gy * tilePx;
          const isBorder = gx === 0 || gy <= 1 || gx === w - 1 || gy === h - 1;
          if (isBorder) {
            // Mahogany paneled library walls
            ctx.fillStyle = gy <= 1 ? '#2b1b12' : '#1e120b';
            ctx.fillRect(xPx, yPx, Math.ceil(tilePx), Math.ceil(tilePx));
            if (gy === 1 && gx >= 2 && gx <= w - 3) {
              // Tall bookshelves along north wall packed with colorful book spines
              ctx.fillStyle = '#4a2c1a';
              ctx.fillRect(xPx + 1, yPx + 1, Math.ceil(tilePx) - 2, Math.ceil(tilePx) - 2);
              const spineColors = ['#ef4444', '#f59e0b', '#38bdf8', '#22c55e', '#a855f7', '#fbbf24'];
              for (let s = 0; s < 4; s++) {
                ctx.fillStyle = spineColors[(gx * 3 + s) % spineColors.length];
                ctx.fillRect(xPx + 2 + s * (tilePx * 0.22), yPx + 2, Math.max(2, tilePx * 0.16), tilePx * 0.42);
                ctx.fillStyle = spineColors[(gx * 5 + s + 2) % spineColors.length];
                ctx.fillRect(xPx + 2 + s * (tilePx * 0.22), yPx + tilePx * 0.52, Math.max(2, tilePx * 0.16), tilePx * 0.4);
              }
            }
          } else {
            // Warm oak parquet library floor tiles
            const checker = (gx + gy) % 2 === 0;
            ctx.fillStyle = checker ? '#5c3c24' : '#50331e';
            ctx.fillRect(xPx, yPx, Math.ceil(tilePx), Math.ceil(tilePx));
            ctx.fillStyle = 'rgba(255,220,165,0.06)';
            ctx.fillRect(xPx, yPx, Math.ceil(tilePx), 1);
            // West & East wall bookshelves
            if ((gx === 1 || gx === w - 2) && gy >= 3 && gy <= 11) {
              ctx.fillStyle = '#3b2113';
              ctx.fillRect(xPx + 1, yPx + 1, Math.ceil(tilePx) - 2, Math.ceil(tilePx) - 2);
              ctx.fillStyle = (gx + gy) % 2 === 0 ? '#f59e0b' : '#38bdf8';
              ctx.fillRect(xPx + 3, yPx + 3, Math.ceil(tilePx) - 6, Math.max(3, tilePx * 0.35));
            }
          }
        }
      }

      // Royal Indigo-and-Gold Library Carpet Runner (x: 10..14, y: 3..13)
      ctx.save();
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(10 * tilePx, 3 * tilePx, 5 * tilePx, 10.5 * tilePx);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = Math.max(1.5, this.zoom * 0.9);
      ctx.strokeRect(10 * tilePx + 3, 3 * tilePx + 3, 5 * tilePx - 6, 10.5 * tilePx - 6);
      // Horizontal carpets leading to Left (Web Novel) & Right (Webtoon) Librarians
      ctx.fillStyle = '#78350f';
      ctx.fillRect(4 * tilePx, 6.4 * tilePx, 6 * tilePx, 2.2 * tilePx);
      ctx.fillStyle = '#0c4a6e';
      ctx.fillRect(15 * tilePx, 6.4 * tilePx, 6 * tilePx, 2.2 * tilePx);
      ctx.restore();

      // Left & Right Librarian Reading Desks (y === 6)
      for (const desk of [
        { x: 5, color: '#f59e0b', label: this.lang === 'ko' ? '웹소설 40권 서고' : '40 WEB NOVELS' },
        { x: 17, color: '#38bdf8', label: this.lang === 'ko' ? '웹툰 40화 서고' : '40 WEBTOONS' },
      ]) {
        const dx = desk.x * tilePx;
        const dy = 5.8 * tilePx;
        ctx.save();
        ctx.fillStyle = '#451a03';
        ctx.fillRect(dx, dy, 3 * tilePx, 1.05 * tilePx);
        ctx.strokeStyle = desk.color;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(dx + 1, dy + 1, 3 * tilePx - 2, 1.05 * tilePx - 2);
        ctx.restore();
        drawSignedText(
          desk.label,
          (desk.x + 1.5) * tilePx,
          5.3 * tilePx,
          desk.color,
          Math.max(10, Math.round(5.6 * this.zoom)),
        );
      }

      // South Exit Mat back to Elwin Hub
      const exX = (LIBRARY_INTERIOR_SIZE.exitX - 0.6) * tilePx;
      const exY = LIBRARY_INTERIOR_SIZE.exitY * tilePx;
      ctx.save();
      ctx.fillStyle = '#065f46';
      ctx.fillRect(exX, exY, 2.2 * tilePx, 0.95 * tilePx);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      ctx.strokeRect(exX + 1, exY + 1, 2.2 * tilePx - 2, 0.95 * tilePx - 2);
      ctx.restore();
      drawSignedText(
        this.lang === 'ko' ? '▼ 엘윈 광장 (나가기)' : '▼ EXIT TO ELWIN',
        (LIBRARY_INTERIOR_SIZE.exitX + 0.5) * tilePx,
        (LIBRARY_INTERIOR_SIZE.exitY - 0.18) * tilePx,
        '#a7f3d0',
        Math.max(10, Math.round(5.4 * this.zoom)),
      );

      for (const lib of LIBRARY_LIBRARIANS) {
        queueActor({
          x: lib.x * TILE_SIZE,
          y: lib.y * TILE_SIZE,
          artKey: lib.spriteId,
          name: this.lang === 'ko' ? lib.nameKo : lib.nameEn,
          sub: this.lang === 'ko' ? lib.roleKo : lib.roleEn,
          color: lib.accentColor,
        });
      }
    } else {
      // === ELWIN BASE VILLAGE (BrowserQuest-Style Dimensional Open Village) ===
      const hubKey = `${w}x${h}`;
      if (!this.hubTileKindsCache || this.hubTileKindsCacheKey !== hubKey) {
        const nextKinds: ReturnType<typeof getElwinHubTileKind>[][] = [];
        for (let gy = 0; gy < h; gy++) {
          nextKinds[gy] = [];
          for (let gx = 0; gx < w; gx++) {
            nextKinds[gy][gx] = getElwinHubTileKind(gx, gy);
          }
        }
        this.hubTileKindsCache = nextKinds;
        this.hubTileKindsCacheKey = hubKey;
      }
      const tileKinds = this.hubTileKindsCache;

      // 1. Ground Terrain Pass using authentic BrowserQuest tilesheet.png
      const grass2x2 = [155, 156, 175, 176];
      const tuft2x2 = [153, 154, 173, 174];
      const road2x2 = [15, 16, 35, 36];

      for (let gy = 0; gy < h; gy++) {
        for (let gx = 0; gx < w; gx++) {
          const kind = tileKinds[gy][gx];
          const xPx = gx * tilePx;
          const yPx = gy * tilePx;
          const patIdx = (gx & 1) + ((gy & 1) << 1);
          const hash = ((gx * 73856093) ^ (gy * 19349663)) >>> 0;

          if (kind === 'border') {
            drawBqTile(552 + ((gx + gy) & 1), gx, gy);
            ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
            ctx.fillRect(xPx, yPx, Math.ceil(tilePx), Math.ceil(tilePx));
            continue;
          }

          if (kind === 'water') {
            ctx.fillStyle = UNIFIED_OCEAN_COLOR;
            ctx.fillRect(xPx, yPx, Math.ceil(tilePx), Math.ceil(tilePx));
            // Unified shoreline foam + intermittent generated wave tile
            const northKind = gy > 0 ? tileKinds[gy - 1][gx] : 'border';
            const westKind = gx > 0 ? tileKinds[gy][gx - 1] : 'border';
            const eastKind = gx < w - 1 ? tileKinds[gy][gx + 1] : 'border';
            if (northKind !== 'water') {
              ctx.fillStyle = 'rgba(224, 244, 255, 0.62)';
              ctx.fillRect(xPx, yPx, Math.ceil(tilePx), Math.max(2, tilePx * 0.14));
            }
            if (westKind !== 'water') {
              ctx.fillStyle = 'rgba(224, 244, 255, 0.42)';
              ctx.fillRect(xPx, yPx, Math.max(2, tilePx * 0.12), Math.ceil(tilePx));
            }
            if (eastKind !== 'water') {
              ctx.fillStyle = 'rgba(224, 244, 255, 0.42)';
              ctx.fillRect(xPx + tilePx - Math.max(2, tilePx * 0.12), yPx, Math.max(2, tilePx * 0.12), Math.ceil(tilePx));
            }
            const waveFrames = getOceanWaveTileFrames();
            const waveState = getOceanWaveState(gx, gy, sceneTime);
            if (waveState && waveFrames[waveState.frame]) {
              ctx.save();
              ctx.globalAlpha = waveState.alpha;
              ctx.drawImage(waveFrames[waveState.frame], xPx, yPx, Math.ceil(tilePx), Math.ceil(tilePx));
              ctx.restore();
            }
            continue;
          }

          if (kind === 'bridge') {
            ctx.fillStyle = UNIFIED_OCEAN_COLOR;
            ctx.fillRect(xPx, yPx, Math.ceil(tilePx), Math.ceil(tilePx));
            // 3D wooden bridge deck & rails over the brook
            ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
            ctx.fillRect(xPx, yPx + tilePx - 3, Math.ceil(tilePx), 4);
            ctx.fillStyle = '#78350f';
            ctx.fillRect(xPx, yPx, Math.ceil(tilePx), Math.ceil(tilePx));
            ctx.fillStyle = '#92400e';
            for (let p = 0; p < 3; p++) {
              ctx.fillRect(xPx + p * (tilePx / 3) + 1, yPx + 2, tilePx / 3 - 2, tilePx - 4);
            }
            // Top/bottom wooden railings
            if (gy === 21) {
              ctx.fillStyle = '#451a03';
              ctx.fillRect(xPx, yPx, Math.ceil(tilePx), Math.max(3, tilePx * 0.18));
              ctx.fillStyle = '#b45309';
              ctx.fillRect(xPx, yPx, Math.ceil(tilePx), Math.max(1.5, tilePx * 0.08));
            } else {
              ctx.fillStyle = '#451a03';
              ctx.fillRect(xPx, yPx + tilePx - Math.max(3, tilePx * 0.18), Math.ceil(tilePx), Math.max(3, tilePx * 0.18));
            }
            continue;
          }

          if (kind === 'cliff_wall') {
            // Elevated 3D stone retaining wall between terrace (y<=9) and courtyard (y>=11)
            drawBqTile(552 + (gx & 1), gx, gy);
            // Grassy top lip overhang
            ctx.fillStyle = '#15803d';
            ctx.fillRect(xPx, yPx, Math.ceil(tilePx), tilePx * 0.2);
            ctx.fillStyle = '#22c55e';
            ctx.fillRect(xPx, yPx, Math.ceil(tilePx), tilePx * 0.1);
            // Stacked beveled masonry blocks
            ctx.fillStyle = '#64748b';
            ctx.fillRect(xPx + 1, yPx + tilePx * 0.24, tilePx * 0.46, tilePx * 0.34);
            ctx.fillRect(xPx + tilePx * 0.52, yPx + tilePx * 0.24, tilePx * 0.46, tilePx * 0.34);
            ctx.fillStyle = '#475569';
            ctx.fillRect(xPx + tilePx * 0.22, yPx + tilePx * 0.62, tilePx * 0.55, tilePx * 0.32);
            ctx.fillStyle = 'rgba(226, 232, 240, 0.28)';
            ctx.fillRect(xPx + 1, yPx + tilePx * 0.24, tilePx - 2, 1.5);
            continue;
          }

          if (kind === 'stairs') {
            drawBqTile(319, gx, gy);
            // 4 carved stone staircase steps
            for (let s = 0; s < 4; s++) {
              const sy = yPx + s * (tilePx * 0.25);
              ctx.fillStyle = s % 2 === 0 ? '#cbd5e1' : '#94a3b8';
              ctx.fillRect(xPx + 1, sy, Math.ceil(tilePx) - 2, tilePx * 0.25);
              ctx.fillStyle = '#475569';
              ctx.fillRect(xPx + 1, sy + tilePx * 0.25 - 1.5, Math.ceil(tilePx) - 2, 1.5);
            }
            // Side stone banisters on outer stair edges
            if (gx === 7 || gx === 19 || gx === 30) {
              ctx.fillStyle = '#64748b';
              ctx.fillRect(xPx, yPx, Math.max(2, tilePx * 0.16), Math.ceil(tilePx));
            }
            if (gx === 9 || gx === 21 || gx === 32) {
              ctx.fillStyle = '#64748b';
              ctx.fillRect(xPx + tilePx - Math.max(2, tilePx * 0.16), yPx, Math.max(2, tilePx * 0.16), Math.ceil(tilePx));
            }
            continue;
          }

          if (kind === 'plaza') {
            drawBqTile(319, gx, gy);
            ctx.fillStyle = (gx + gy) % 2 === 0 ? 'rgba(241, 245, 249, 0.18)' : 'rgba(148, 163, 184, 0.16)';
            ctx.fillRect(xPx, yPx, Math.ceil(tilePx), Math.ceil(tilePx));
            ctx.strokeStyle = 'rgba(71, 85, 105, 0.28)';
            ctx.lineWidth = 1;
            ctx.strokeRect(xPx + 0.5, yPx + 0.5, tilePx - 1, tilePx - 1);
          } else if (kind === 'road') {
            drawBqTile(road2x2[patIdx], gx, gy);
            // Soft earthy bevel along grass borders
            ctx.fillStyle = 'rgba(120, 82, 48, 0.18)';
            if (gy > 0 && (tileKinds[gy - 1][gx] === 'grass' || tileKinds[gy - 1][gx] === 'terrace_grass')) {
              ctx.fillRect(xPx, yPx, Math.ceil(tilePx), Math.max(2, tilePx * 0.14));
            }
            if (gx > 0 && (tileKinds[gy][gx - 1] === 'grass' || tileKinds[gy][gx - 1] === 'terrace_grass')) {
              ctx.fillRect(xPx, yPx, Math.max(2, tilePx * 0.14), Math.ceil(tilePx));
            }
          } else {
            // grass or terrace_grass
            const useTuft = hash % 9 === 0;
            drawBqTile(useTuft ? tuft2x2[patIdx] : grass2x2[patIdx], gx, gy);
            if (kind === 'terrace_grass') {
              // Subtle cool highland tint so upper plateau stands apart visually
              ctx.fillStyle = 'rgba(224, 242, 254, 0.12)';
              ctx.fillRect(xPx, yPx, Math.ceil(tilePx), Math.ceil(tilePx));
            }
          }

          // Cast shadow falling south of the cliff wall onto y === 11
          if (gy === 11 && tileKinds[10]?.[gx] === 'cliff_wall') {
            const cGrad = ctx.createLinearGradient(xPx, yPx, xPx, yPx + tilePx * 0.55);
            cGrad.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
            cGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
            ctx.fillStyle = cGrad;
            ctx.fillRect(xPx, yPx, Math.ceil(tilePx), tilePx * 0.55);
          }
        }
      }

      // 2. Central Plaza Compass Rose & Stone Bollards around Return Portal
      const pcx = (ELWIN_HUB_SIZE.portalX + 0.5) * tilePx;
      const pcy = (ELWIN_HUB_SIZE.portalY + 0.5) * tilePx;
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.38)';
      ctx.lineWidth = Math.max(1.5, this.zoom);
      ctx.beginPath();
      ctx.arc(pcx, pcy, tilePx * 2.55, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
      ctx.beginPath();
      ctx.arc(pcx, pcy, tilePx * 3.1, 0, Math.PI * 2);
      ctx.stroke();
      // 4 stone corner bollards
      for (const [bx, by] of [
        [16.4, 12.4],
        [24.6, 12.4],
        [16.4, 17.6],
        [24.6, 17.6],
      ]) {
        const rx = bx * tilePx;
        const ry = by * tilePx;
        drawSoftContactShadow(ctx, rx, ry + 4, tilePx * 0.34, tilePx * 0.13, 0.62);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(rx - tilePx * 0.22, ry - tilePx * 0.36, tilePx * 0.44, tilePx * 0.44);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(rx - tilePx * 0.25, ry - tilePx * 0.42, tilePx * 0.5, tilePx * 0.14);
      }
      ctx.restore();

      // 3. Decorative Wooden Fences & Wildflower Clusters
      for (const fence of ELWIN_HUB_FENCES) {
        const fx1 = fence.x1 * tilePx;
        const fx2 = (fence.x2 + 1) * tilePx;
        const fy = (fence.y1 + 0.55) * tilePx;
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(fx1, fy + tilePx * 0.16, fx2 - fx1, 4);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(fx1, fy - tilePx * 0.16, fx2 - fx1, Math.max(2, tilePx * 0.1));
        ctx.fillRect(fx1, fy + tilePx * 0.02, fx2 - fx1, Math.max(2, tilePx * 0.1));
        for (let px = fx1; px <= fx2 - 2; px += tilePx * 0.5) {
          ctx.fillStyle = '#78350f';
          ctx.fillRect(px, fy - tilePx * 0.3, Math.max(3, tilePx * 0.14), tilePx * 0.52);
          ctx.fillStyle = '#b45309';
          ctx.fillRect(px, fy - tilePx * 0.3, Math.max(3, tilePx * 0.14), tilePx * 0.1);
        }
        ctx.restore();
      }

      for (const fl of ELWIN_HUB_FLOWERS) {
        const fx = (fl.x + 0.5) * tilePx;
        const fy = (fl.y + 0.5) * tilePx;
        const sway = Math.sin(now * 0.003 + fl.x) * 1.1;
        ctx.save();
        for (const [ox, oy] of [
          [-0.22, -0.14],
          [0.18, -0.18],
          [0.02, 0.16],
        ]) {
          const bx = fx + ox * tilePx + sway;
          const by = fy + oy * tilePx;
          ctx.fillStyle = '#15803d';
          ctx.fillRect(bx - 1, by, 2, Math.max(3, tilePx * 0.14));
          ctx.fillStyle = fl.color;
          ctx.beginPath();
          ctx.arc(bx, by, Math.max(2, tilePx * 0.11), 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(bx, by, Math.max(1, tilePx * 0.04), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 4. Doorway Welcome Runes + Central Diablo Return Portal
      for (const fac of ELWIN_HUB_FACILITIES) {
        const dx = (fac.doorX + 0.5) * tilePx;
        const dy = (fac.doorY + 0.5) * tilePx;
        ctx.save();
        const dg = ctx.createRadialGradient(dx, dy, 2, dx, dy, tilePx * 0.85);
        dg.addColorStop(0, 'rgba(251, 191, 36, 0.42)');
        dg.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.arc(dx, dy, tilePx * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      this.drawDiabloPortal(ctx, pcx, pcy, tilePx, 'crimson', now);
      drawSignedText(
        this.lang === 'ko' ? '전장 귀환 포털' : 'BATTLE PORTAL',
        pcx,
        (ELWIN_HUB_SIZE.portalY - 0.55) * tilePx,
        '#fecaca',
        Math.max(10, Math.round(5.4 * this.zoom)),
      );

      // 5. Queue Zelda-style Elwin Oak Trees & Village Houses for Y-Sorting (fallback to tilesheet blocks)
      const bqTs = this.assets.tilesheet;
      const bqTileSrc = Math.max(16, Math.round(bqTs.width / 20));
      const bqCols = Math.max(1, Math.floor(bqTs.width / bqTileSrc));
      const drawBqBlock = (
        baseTid: number,
        cols: number,
        rows: number,
        dx: number,
        dy: number,
        dw: number,
        dh: number,
      ) => {
        ctx.imageSmoothingEnabled = bqTileSrc > 16;
        const cw = dw / cols;
        const ch = dh / rows;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const tid = baseTid + r * 20 + c - 1;
            const sx = (tid % bqCols) * bqTileSrc;
            const sy = Math.floor(tid / bqCols) * bqTileSrc;
            ctx.drawImage(bqTs, sx, sy, bqTileSrc, bqTileSrc, dx + c * cw, dy + r * ch, Math.ceil(cw), Math.ceil(ch));
          }
        }
      };

      const elwinTreeImg = this.assets.images.get('elwin-oak-tree');
      for (const prop of ELWIN_HUB_DECOR_TREES) {
        if (prop.kind === 'lamp') continue; // Skip non-BQ street lamps
        const treeW = tilePx * 2.6 * (prop.scale ?? 1);
        const treeH = treeW * 1.25;
        const footTileY = prop.y + 2.05;
        drawQueue.push({
          sortY: footTileY * TILE_SIZE,
          draw: () => {
            const xPx = prop.x * tilePx;
            const yPx = prop.y * tilePx;
            ctx.save();
            if (elwinTreeImg && elwinTreeImg.naturalWidth > 0) {
              ctx.imageSmoothingEnabled = true;
              ctx.drawImage(elwinTreeImg, xPx - treeW * 0.08, yPx - treeH * 0.06, treeW * 1.16, treeH * 1.12);
            } else {
              drawBqBlock(213, 4, 5, xPx, yPx, treeW, treeH);
            }
            ctx.restore();
          },
        });
      }

      const bqHouseVariants: Array<{ base: number; cols: number; rows: number; imgKey: string }> = [
        { base: 204, cols: 7, rows: 9, imgKey: 'elwin-house-red' },
        { base: 45, cols: 6, rows: 8, imgKey: 'elwin-house-blue' },
        { base: 1453, cols: 7, rows: 10, imgKey: 'elwin-house-gold' },
      ];

      ELWIN_HUB_FACILITIES.forEach((fac, idx) => {
        const footTileY = fac.y + fac.hTiles - 0.35;
        const variant = bqHouseVariants[idx % bqHouseVariants.length];
        const houseImg = this.assets.images.get(fac.buildingKey) || this.assets.images.get(variant.imgKey);
        drawQueue.push({
          sortY: footTileY * TILE_SIZE,
          draw: () => {
            const bx = fac.x * tilePx;
            const by = fac.y * tilePx;
            const bw = fac.wTiles * tilePx;
            const bh = fac.hTiles * tilePx;

            ctx.save();
            if (houseImg && houseImg.naturalWidth > 0) {
              ctx.imageSmoothingEnabled = true;
              ctx.drawImage(houseImg, bx - bw * 0.04, by - bh * 0.05, bw * 1.08, bh * 1.06);
            } else {
              drawBqBlock(variant.base, variant.cols, variant.rows, bx, by, bw, bh);
            }

            // Animated chimney smoke wisps on Bank, Forge & Tavern
            if (fac.id === 'bank' || fac.id === 'shop' || fac.id === 'tavern') {
              for (let s = 0; s < 3; s++) {
                const phase = ((now * 0.00055 + s * 0.33 + fac.x * 0.1) % 1);
                const sx = bx + bw * 0.72 + Math.sin(phase * Math.PI * 2) * tilePx * 0.22;
                const sy = by + bh * 0.12 - phase * tilePx * 1.4;
                const sr = tilePx * (0.14 + phase * 0.24);
                ctx.fillStyle = `rgba(226, 232, 240, ${((1 - phase) * 0.38).toFixed(2)})`;
                ctx.beginPath();
                ctx.arc(sx, sy, sr, 0, Math.PI * 2);
                ctx.fill();
              }
            }

            // Crisp Pixel Signboard Plaque over roofline
            const lbl = this.lang === 'ko' ? fac.labelKo : fac.labelEn;
            const fontSize = Math.max(10, Math.round(5.0 * this.zoom));
            ctx.font = `900 ${fontSize}px ui-monospace, monospace`;
            const tw = ctx.measureText(lbl).width;
            const padX = Math.max(7, fontSize * 0.6);
            const boxW = tw + padX * 2;
            const boxH = fontSize + 7;
            const lx = bx + bw * 0.5;
            const ly = by + Math.max(6, boxH * 0.35);

            ctx.fillStyle = 'rgba(15, 18, 28, 0.9)';
            ctx.fillRect(lx - boxW * 0.5, ly - boxH, boxW, boxH);
            ctx.strokeStyle = fac.accentColor;
            ctx.lineWidth = 1.4;
            ctx.strokeRect(lx - boxW * 0.5, ly - boxH, boxW, boxH);
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = fac.accentColor;
            ctx.fillText(lbl, lx, ly - boxH * 0.5 + 0.5);
            ctx.restore();
          },
        });
      });

      for (const fac of ELWIN_HUB_FACILITIES) {
        queueActor({
          x: fac.npcX * TILE_SIZE,
          y: fac.npcY * TILE_SIZE,
          artKey: fac.npcSpriteId,
          name: this.lang === 'ko' ? fac.npcNameKo : fac.npcNameEn,
          color: fac.accentColor,
        });
      }
      // Queue lively roaming Elwin villagers patrolling roads & chatting!
      for (const r of this.elwinRoamingNpcs) {
        queueActor({
          x: r.x,
          y: r.y,
          artKey: r.def.spriteId,
          name: this.lang === 'ko' ? r.def.nameKo : r.def.nameEn,
          sub: this.lang === 'ko' ? r.def.roleKo : r.def.roleEn,
          color: r.def.color,
          orientation: r.orientation,
          animState: r.animState === 'move' ? 'walk' : 'idle',
        });
      }
      // Active Elwin villagers only in Base Village (story-forbidden card NPCs removed)
    }

    // Queue real-time online peers currently inside this same Base Village / Tavern / Library!
    for (const peer of this.peers.values()) {
      if ((peer.worldMode || 'field') !== this.worldMode) continue;
      queueActor({
        x: peer.x,
        y: peer.y,
        artKey: peer.artId ?? peer.spriteId,
        name: `● ${peer.name}`,
        color: '#38bdf8',
        orientation: peer.orientation,
        facingLeft: peer.facingLeft,
        animState: peer.animState,
      });
    }

    // Queue Player & render complete Y-sorted 3D scene
    queueActor({
      x: this.player.x,
      y: this.player.y,
      artKey: this.player.artId ?? this.player.spriteId,
      name: this.getActiveHeroDisplayName(),
      color: '#fde047',
      isPlayer: true,
      orientation: this.player.orientation,
      facingLeft: this.player.facingLeft,
      animState: this.player.animState,
    });

    if (this.worldMode === 'elwin_hub') {
      this.renderGroundCloudShadows(ctx, tilePx, camPxX, Math.floor(this.cameraY * tilePx), sceneTime, false);
    }

    drawQueue.sort((a, b) => a.sortY - b.sortY);
    for (const item of drawQueue) item.draw();

    // Render ambient speech bubbles above roaming Elwin villagers
    if (this.worldMode === 'elwin_hub') {
      ctx.save();
      const bFont = Math.max(10, Math.min(13, Math.round(4.6 * this.zoom)));
      ctx.font = `700 ${bFont}px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const r of this.elwinRoamingNpcs) {
        if (!r.chatText || now > r.chatUntil) continue;
        const alpha = Math.min(1, (r.chatUntil - now) / 600);
        const bx = r.x * this.zoom + tilePx * 0.5;
        if (bx < camPxX - 18 || bx > camPxX + this.viewportW + 18) continue;
        const by = r.y * this.zoom - tilePx * 1.42;
        const maxTw = Math.max(120, Math.min(220, this.viewportW - 36));
        const tw = Math.min(maxTw, ctx.measureText(r.chatText).width);
        const padX = 8;
        const boxW = tw + padX * 2;
        const boxH = bFont + 10;
        const minBx = camPxX + 8 + boxW * 0.5;
        const maxBx = Math.max(minBx, camPxX + this.viewportW - 8 - boxW * 0.5);
        const clampedBx = Math.max(minBx, Math.min(maxBx, bx));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = 'rgba(253, 250, 240, 0.96)';
        ctx.fillRect(clampedBx - boxW * 0.5, by - boxH, boxW, boxH);
        ctx.strokeStyle = '#5c4b37';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(clampedBx - boxW * 0.5, by - boxH, boxW, boxH);
        ctx.fillStyle = '#231f1a';
        ctx.fillText(r.chatText, clampedBx, by - boxH * 0.5 + 0.5, tw);
      }
      ctx.restore();
    }

    // Tap destination marker
    if (this.tapMarker && this.tapMarker.expiresAt > now) {
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.85)';
      ctx.lineWidth = Math.max(2, this.zoom);
      ctx.strokeRect(
        this.tapMarker.x * tilePx + 2,
        this.tapMarker.y * tilePx + 2,
        tilePx - 4,
        tilePx - 4,
      );
    }

    // Post-Pass Lighting & Atmosphere Overlay
    const warmStamp = this.getCachedRadialStamp('warm');
    const reducedMotion = this.reducedMotion.matches;
    if (isTavern && warmStamp) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // AAA-046: Zero-GC cached fireplace & candlelight glow pools
      const hearthGlowR = tilePx * (reducedMotion ? 4.6 : 4.6 + Math.sin(now * 0.009) * 0.25);
      const hx = 12 * tilePx;
      const hy = 2.1 * tilePx;
      ctx.globalAlpha = 0.28;
      ctx.drawImage(warmStamp, hx - hearthGlowR, hy - hearthGlowR, hearthGlowR * 2, hearthGlowR * 2);
      // Candlelight glow pools over card tables
      ctx.globalAlpha = 0.17;
      const candleR = tilePx * 2.4;
      for (const tx of [8, 16]) {
        ctx.drawImage(warmStamp, tx * tilePx - candleR, 7.3 * tilePx - candleR, candleR * 2, candleR * 2);
      }
      ctx.restore();
    } else if (!isTavern) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (warmStamp) {
        ctx.globalAlpha = 0.26;
        for (const prop of ELWIN_HUB_DECOR_TREES) {
          if (prop.kind !== 'lamp') continue;
          const lx = (prop.x + 1.0) * tilePx;
          const ly = (prop.y + 0.9) * tilePx;
          const pulse = tilePx * (reducedMotion ? 2.6 : 2.6 + Math.sin(now * 0.004 + prop.x) * 0.18);
          ctx.drawImage(warmStamp, lx - pulse, ly - pulse, pulse * 2, pulse * 2);
        }
        ctx.globalAlpha = 1;
      }
      // Subtle sunlit golden motes drifting over Elwin Village
      ctx.fillStyle = 'rgba(254, 249, 195, 0.55)';
      for (let i = 0; i < 18; i++) {
        const mx = (((i * 229 + now * 0.018) % (w * tilePx)) + w * tilePx) % (w * tilePx);
        const my = (((i * 151 + now * 0.011 + Math.sin(now * 0.002 + i) * 14) % (h * tilePx)) + h * tilePx) % (h * tilePx);
        ctx.beginPath();
        ctx.arc(mx, my, Math.max(1.2, this.zoom * 0.65), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private persistSave(force: boolean): void {
    const now = Date.now();
    if (!force && now - this.lastSaveAt < 4500) return;
    if (force) {
      this.invalidateHeroStatsCache();
    }
    this.lastSaveAt = now;
    this.save.hp = this.player.hp;
    if (this.worldMode === 'field') {
      this.save.playerX = this.player.gridX;
      this.save.playerY = this.player.gridY;
    }
    writeQuestSave(this.save);
  }

  private computeNearbyInteract(): {
    kind: HudSnapshot['nearbyInteractKind'];
    name: string | null;
  } {
    const adjNpc = this.npcs.find((n) => manhattan(n.gridX, n.gridY, this.player.gridX, this.player.gridY) <= 2);
    if (adjNpc) return { kind: 'talk', name: adjNpc.name };

    const adjChest = this.chests.find(
      (c) => !c.opened && manhattan(c.gridX, c.gridY, this.player.gridX, this.player.gridY) <= 1,
    );
    if (adjChest) return { kind: 'chest', name: null };

    const adjItem = this.items.find((it) => manhattan(it.gridX, it.gridY, this.player.gridX, this.player.gridY) <= 1);
    if (adjItem) return { kind: 'loot', name: ITEM_LABELS[adjItem.kind][this.lang] };

    const nearMob = this.allMobs.find(
      (m) => !m.isDead && manhattan(m.gridX, m.gridY, this.player.gridX, this.player.gridY) <= 4,
    );
    if (nearMob) return { kind: 'attack', name: nearMob.name };

    return { kind: null, name: null };
  }

  public getHudSnapshot(): HudSnapshot {
    const nearby = this.computeNearbyInteract();
    const now = Date.now();
    const stage = this.currentStageDef;
    const aliveBoss = this.questMobs.find((m) => !m.isDead && m.isStageBoss);
    const obj = this.getStageObjective();
    const peersArr = Array.from(this.peers.values());
    const curRegion = this.getRegionAt(this.player.gridX, this.player.gridY);
    const openedLen = (this.save.openedChests || []).length;
    const defeatedLen = (this.save.defeatedElites || []).length;

    if (!this.cachedHudRegions) {
      this.cachedHudRegions = this.assets.world.regions.map((r) => ({
        id: r.id,
        biomeTheme: r.biomeTheme,
        nameKo: r.nameKo,
        nameEn: r.nameEn,
        x: r.x,
        y: r.y,
        w: r.w,
        h: r.h,
        color: r.color,
        episodes: r.episodes,
        unlocked: true,
      }));
    }
    const worldRegions = this.cachedHudRegions;

    const unlockKey = this.save.highestUnlockedStage || 1;
    if (!this.cachedHudGates || this.cachedHudGatesUnlockKey !== unlockKey) {
      this.cachedHudGatesUnlockKey = unlockKey;
      this.cachedHudGates = this.assets.world.gates.map((g) => {
        const avgX = Math.round(g.tiles.reduce((s, t) => s + t[0], 0) / Math.max(1, g.tiles.length));
        const avgY = Math.round(g.tiles.reduce((s, t) => s + t[1], 0) / Math.max(1, g.tiles.length));
        return {
          id: g.id,
          fromRegion: g.fromRegion,
          toRegion: g.toRegion,
          unlockAtEpisode: g.unlockAtEpisode,
          nameKo: g.nameKo,
          nameEn: g.nameEn,
          x: avgX,
          y: avgY,
          unlocked: this.isGateUnlocked(g),
        };
      });
    }
    const worldGates = this.cachedHudGates;

    if (!this.cachedHudChests || this.cachedHudChestsLen !== openedLen) {
      this.cachedHudChestsLen = openedLen;
      const openedSet = new Set(this.save.openedChests || []);
      this.cachedHudChests = this.assets.world.worldChests.map((c) => ({
        id: c.id,
        x: c.x,
        y: c.y,
        opened: openedSet.has(c.id),
      }));
    }
    if (!this.cachedHudElites || this.cachedHudElitesLen !== defeatedLen) {
      this.cachedHudElitesLen = defeatedLen;
      const defeatedSet = new Set(this.save.defeatedElites || []);
      this.cachedHudElites = this.assets.world.fieldElites.map((fe) => ({
        id: fe.id,
        x: fe.x,
        y: fe.y,
        defeated: defeatedSet.has(fe.id),
        nameKo: fe.nameKo,
        nameEn: fe.nameEn,
      }));
    }

    const inBaseVillage = this.isPlayerInBaseVillage();
    const displayRegionNameKo =
      this.worldMode === 'tavern_interior'
        ? '엘윈 선술집'
        : this.worldMode === 'library_interior'
          ? '엘윈 도서관'
          : inBaseVillage
            ? '엘윈 기지마을'
            : curRegion.nameKo;
    const displayRegionNameEn =
      this.worldMode === 'tavern_interior'
        ? 'Elwin Tavern'
        : this.worldMode === 'library_interior'
          ? 'Elwin Library'
          : inBaseVillage
            ? 'Elwin Base Village'
            : curRegion.nameEn;

    return {
      ready: true,
      started: this.started,
      autoPlay: this.autoPlay,
      playerName: this.player.name,
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      weapon: this.player.weaponId || 'sword1',
      armor: (this.player.spriteId as ArmorKind) || 'clotharmor',
      zone: this.lastZone,
      gridX: this.player.gridX,
      gridY: this.player.gridY,
      mapWidth: this.width,
      mapHeight: this.height,
      invincibleRemainingMs: Math.max(0, this.player.invincibleUntil - now),
      isDead: this.player.isDead,
      totalKills: this.save.totalKills,
      totalDamageTaken: this.save.totalDamageTaken,
      totalRevives: this.save.totalRevives,
      nearbyInteractKind: nearby.kind,
      nearbyTargetName: nearby.name,
      zoom: this.zoom,
      worldMapOverview: this.worldMapOverview,
      hasSave:
        this.hasSaveOnBoot ||
        this.save.clearedStages.length > 0 ||
        this.save.collectedRelics.length > 0 ||
        this.save.totalKills > 0,
      toastMessage: this.toastMessage,
      activeChoice: this.activeChoice,
      blessingLevel: this.save.blessingLevel || 0,
      nextBlessingKills: 5 - (this.save.totalKills % 5),
      reincarnation: this.save.reincarnation || 0,
      ...(() => {
        const r = this.getReincarnationResistanceSummary();
        return {
          reincarnationResPenalty: r.resPenalty,
          reincarnationTierKo: r.tierKo,
          reincarnationTierEn: r.tierEn,
          effectiveAllRes: r.effectiveRes,
        };
      })(),
      level: Math.max(1, this.save.level || 1),
      xp: this.save.xp || 0,
      xpToNext: this.getXpToNextLevel(Math.max(1, this.save.level || 1)),
      autoObjective: { en: obj.en, ko: obj.ko },
      currentStage: stage.episode,
      currentChapter: stage.chapter,
      currentRegionId: curRegion.id,
      currentRegionNameKo: displayRegionNameKo,
      currentRegionNameEn: displayRegionNameEn,
      activeCompanions: this.companions.map((c) => c.id),
      questTargetPos: { x: obj.goalX, y: obj.goalY },
      unlockedGateCount: worldGates.filter((g) => g.unlocked).length,
      totalGateCount: worldGates.length,
      openedChestCount: openedLen,
      totalChestCount: this.assets.world.worldChests.length,
      defeatedEliteCount: defeatedLen,
      totalEliteCount: this.assets.world.fieldElites.length,
      worldRegions,
      worldGates,
      worldChestsSummary: this.cachedHudChests,
      worldElitesSummary: this.cachedHudElites,
      stageTitleKo: getStageTitle(stage.episode, true),
      stageTitleEn: getStageTitle(stage.episode, false),
      stageType: stage.stageType,
      waveIndex: this.currentWaveIndex + 1,
      waveTotal: stage.waves.length,
      mobsRemaining: this.questMobs.filter((m) => !m.isDead).length,
      mobsTotal: this.currentWaveTotalMobs,
      storyNpcTalked: this.storyNpcTalked,
      storyNpcName: this.lang === 'ko' ? stage.npc.nameKo : stage.npc.nameEn,
      activeBoss:
        aliveBoss &&
        manhattan(aliveBoss.gridX, aliveBoss.gridY, this.player.gridX, this.player.gridY) <= 10
          ? {
              name: aliveBoss.name,
              hp: aliveBoss.hp,
              maxHp: aliveBoss.maxHp,
              cutoutUrl: aliveBoss.bossCutoutUrl,
            }
          : null,
      bossCutin: this.bossCutin,
      stageClearBanner: this.stageClearBanner,
      collectedRelics: [...this.save.collectedRelics],
      discoveredItemIds: (this.save.discoveredItemIds = this.getCachedDiscoveredItemIds()),
      clearedStages: [...this.save.clearedStages],
      unlockedChronicles: [...this.save.unlockedChronicles],
      highestUnlockedStage: this.save.highestUnlockedStage,
      coopCount: peersArr.length + 1,
      coopTransport: this.coopTransport,
      coopPeerNames: peersArr.map((p) => p.name),
      followAllyName: this.followAllyId
        ? (
            peersArr.find((p) => p.id === this.followAllyId) ||
            this.aiPlayers.find((a) => a.id === this.followAllyId)
          )?.name || null
        : null,
      onlinePeers: peersArr.map((p) => ({
        peerId: p.peerId || p.id,
        name: p.name,
        stageId: p.stageId ?? 0,
        hp: p.hp,
        maxHp: p.maxHp,
        x: p.gridX,
        y: p.gridY,
      })),
      incomingPkChallenge: this.incomingPkChallenge ? { ...this.incomingPkChallenge } : null,
      activePkDuel: this.activePkDuel
        ? (() => {
            const opp = peersArr.find((p) => p.peerId === this.activePkDuel!.opponentPeerId);
            return {
              ...this.activePkDuel,
              opponentHp: opp ? opp.hp : this.player.maxHp,
              opponentMaxHp: opp ? opp.maxHp : this.player.maxHp,
            };
          })()
        : null,
      chatMessages: this.getCachedChatMessages(),
      worldMode: this.worldMode,
      elwinHubUnlocked: this.isElwinHubUnlocked(),
      portalActive: this.isPlayerInBaseVillage(),
      activeHeroId: this.save.selectedHero || 'kadan',
      activeHeroName: this.getActiveHeroDisplayName(),
      mp: Math.round(this.mp),
      maxMp: Math.round(this.maxMp),
      gold: Math.max(0, Math.floor(this.save.gold || 0)),
      bankGold: Math.max(0, Math.floor(this.save.bankGold || 0)),
      dust: Math.max(0, Math.floor(this.save.dust || 0)),
      hpPotions: Math.max(0, Math.floor(this.save.hpPotions ?? 0)),
      mpPotions: Math.max(0, Math.floor(this.save.mpPotions ?? 0)),
      dashCooldownPct: Math.max(0, Math.min(1, 1 - (now - this.lastDashAt) / this.getFieldDashCooldownMs())),
      activeSkills: this.getCachedActiveSkills(),
      passiveSkills: { ...(this.save.passiveSkills || {}) },
      skillCooldowns: this.getCachedSkillCooldowns(),
      equipped: { ...(this.save.equipped || {}) },
      inventory: this.getCachedInventory(),
      runes: {
        ember: 0,
        frost: 0,
        star: 0,
        gale: 0,
        blood: 0,
        aegis: 0,
        abyss: 0,
        ...(this.save.runes || {}),
      },
      heroTraits: { ...(this.save.heroTraits || {}) },
      altarLevels: { ...(this.save.altarLevels || {}) },
      highestInfiniteFloor: this.save.highestInfiniteFloor || 0,
      droppedGoldOnDeath: this.droppedGoldOnDeath,
      consecutiveAutoDeaths: this.consecutiveAutoDeaths,
      pendingFacilityModal: this.pendingFacilityModal,
      pendingArenaRequest: this.pendingArenaRequest,
      activeVehicle: this.activeVehicle,
      nearVehicleSpot: this.getNearVehicleSpot(),
      availableVehicles: this.getAvailableVehicles(),
      isIndoor: this.isIndoorTile(this.player.gridX, this.player.gridY),
      timeOfDay: getTimeOfDayPhase(this.worldClockHour),
      worldClockHour: Number(this.worldClockHour.toFixed(2)),
      weather: this.weather,
      gliderWindBoost: this.activeVehicle === 'paraglider' && this.weather === 'wind',
      gliderRemainingSec:
        this.activeVehicle === 'paraglider' && this.gliderExpiresAt > 0
          ? Math.max(0, Math.ceil((this.gliderExpiresAt - Date.now()) / 1000))
          : 0,
      gliderRemainingMs:
        this.activeVehicle === 'paraglider' && this.gliderExpiresAt > 0
          ? Math.max(0, this.gliderExpiresAt - Date.now())
          : 0,
      activeMainQuestEpisode: this.save.highestUnlockedStage,
      worldRaid: this.getWorldRaidHudSummary(),
      nextWorldRaidSec: Math.max(
        0,
        Math.ceil((getWorldRaidSchedule(now).nextStartsAt - now) / 1000),
      ),
      raidAutoRespawnMs:
        this.player.isDead && this.raidAutoRespawnAt > now
          ? Math.max(0, this.raidAutoRespawnAt - now)
          : 0,
      worldSiege: this.getWorldSiegeHudSummary(),
      siegeBuffRemainingSec:
        this.save.siegeBuffUntil && this.save.siegeBuffUntil > now
          ? Math.ceil((this.save.siegeBuffUntil - now) / 1000)
          : 0,
      inBaseVillage: this.isPlayerInBaseVillage(),
      hubFacilities: this.assets.world.hubFacilities || [],
      hubZoneSigns: this.assets.world.hubZoneSigns || [],
      riverBridges: this.assets.world.riverBridges || [],
      santaDropBoostUntil: getSantaDropBoostUntil(),
    };
  }

  public getDebugSnapshot() {
    const obj = this.getStageObjective();
    const curRegion = this.getRegionAt(this.player.gridX, this.player.gridY);
    return {
      started: this.started,
      autoPlay: this.autoPlay,
      worldMode: this.worldMode,
      elwinHubUnlocked: this.isElwinHubUnlocked(),
      gold: Math.max(0, Math.floor(this.save.gold || 0)),
      bankGold: Math.max(0, Math.floor(this.save.bankGold || 0)),
      selectedHero: this.save.selectedHero || 'kadan',
      inventoryCount: (this.save.inventory || []).length,
      droppedGoldOnDeath: this.droppedGoldOnDeath,
      consecutiveAutoDeaths: this.consecutiveAutoDeaths,
      pendingArenaRequest: this.pendingArenaRequest,
      arenaSuspended: this.arenaSuspended,
      currentStage: this.currentStageDef.episode,
      currentChapter: this.currentStageDef.chapter,
      currentRegionId: curRegion.id,
      worldRaid: this.getWorldRaidHudSummary(),
      raidAiAllyCount: this.raidAiAllies.length,
      raidGroundDropCount: this.raidGroundDrops.filter((d) => !d.collected).length,
      waveIndex: this.currentWaveIndex + 1,
      waveTotal: this.currentStageDef.waves.length,
      storyNpcTalked: this.storyNpcTalked,
      stageCleared: this.stageCleared,
      bossDefeatPending: this.pendingStageClearAt > 0,
      bossCutin: this.bossCutin,
      reincarnation: this.save.reincarnation || 0,
      ...(() => {
        const r = this.getReincarnationResistanceSummary();
        return {
          reincarnationResPenalty: r.resPenalty,
          reincarnationTierKo: r.tierKo,
          reincarnationTierEn: r.tierEn,
          effectiveAllRes: r.effectiveRes,
        };
      })(),
      level: Math.max(1, this.save.level || 1),
      xp: this.save.xp || 0,
      xpToNext: this.getXpToNextLevel(Math.max(1, this.save.level || 1)),
      autoObjective: { en: obj.en, ko: obj.ko, goalX: obj.goalX, goalY: obj.goalY },
      activeChoice: this.activeChoice ? { id: this.activeChoice.id, kind: this.activeChoice.kind } : null,
      player: {
        name: this.player.name,
        artId: this.player.artId,
        x: this.player.gridX,
        y: this.player.gridY,
        px: Math.round(this.player.x),
        py: Math.round(this.player.y),
        hp: this.player.hp,
        maxHp: this.player.maxHp,
        weapon: this.player.weaponId,
        armor: this.player.spriteId,
        pathLen: this.player.path.length,
        targetId: this.player.targetId,
        animState: this.player.animState,
      },
      companions: this.companions.map((c) => ({
        id: c.id,
        x: c.gridX,
        y: c.gridY,
        px: Math.round(c.x),
        py: Math.round(c.y),
        distToPlayer: Number(Math.hypot(c.x - this.player.x, c.y - this.player.y).toFixed(1)),
      })),
      activeVfxsCount: this.activeVfxs.length,
      unlockedGateCount: this.assets.world.gates.filter((g) => this.isGateUnlocked(g)).length,
      zone: this.lastZone,
      zoom: this.zoom,
      cameraX: Number(this.cameraX.toFixed(3)),
      cameraY: Number(this.cameraY.toFixed(3)),
      coopCount: this.peers.size + 1,
      coopTransport: this.coopTransport,
      chatCount: this.chatMessages.length,
      followAllyId: this.followAllyId,
      incomingPkChallenge: this.incomingPkChallenge ? { ...this.incomingPkChallenge } : null,
      activePkDuel: this.activePkDuel ? { ...this.activePkDuel } : null,
      peers: Array.from(this.peers.values()).map((p) => ({
        id: p.peerId,
        name: p.name,
        artId: p.artId,
        stageId: p.stageId ?? 0,
        x: p.gridX,
        y: p.gridY,
      })),
      aiPlayers: this.aiPlayers.map((a) => ({
        id: a.id,
        name: a.name,
        artId: a.artId,
        stageId: a.stageId ?? 0,
        x: a.gridX,
        y: a.gridY,
        px: Math.round(a.x),
        py: Math.round(a.y),
      })),
      mobs: this.questMobs.map((m) => ({
        id: m.id,
        slot: m.mobSlotKey,
        name: m.name,
        hp: m.hp,
        maxHp: m.maxHp,
        weaponLevel: m.weaponLevel,
        dead: m.isDead,
        x: m.gridX,
        y: m.gridY,
      })),
      elites: this.eliteMobs.map((e) => ({
        id: e.eliteId,
        name: e.name,
        x: e.gridX,
        y: e.gridY,
        dead: e.isDead,
      })),
      bubbles: this.bubbles.map((b) => ({ entityId: b.entityId, text: b.text })),
      npcs: this.npcs.map((n) => ({
        id: n.id,
        name: n.name,
        x: n.gridX,
        y: n.gridY,
        talked: n.storyNpcTalked,
      })),
      clearedStages: [...this.save.clearedStages],
      unlockedChronicles: [...this.save.unlockedChronicles],
      collectedRelics: [...this.save.collectedRelics],
      highestUnlockedStage: this.save.highestUnlockedStage,
      activeVehicle: this.activeVehicle,
      availableVehicles: this.getAvailableVehicles(),
      isIndoor: this.isIndoorTile(this.player.gridX, this.player.gridY),
      timeOfDay: getTimeOfDayPhase(this.worldClockHour),
      worldClockHour: Number(this.worldClockHour.toFixed(2)),
      weather: this.weather,
      gliderWindBoost: this.activeVehicle === 'paraglider' && this.weather === 'wind',
      ambientNpcCount: this.ambientNpcs.length,
      vehicleSpotCount: WORLD_VEHICLE_SPOTS.length,
    };
  }

  private getCachedPlayerDisplayName(rawName: string): string {
    const key = `${rawName}|${this.coop.peerId}|${this.lang}`;
    if (key !== this.cachedPlayerDisplayNameKey) {
      this.cachedPlayerDisplayNameKey = key;
      this.cachedPlayerDisplayName = this.formatRealPlayerName(rawName, this.coop.peerId);
    }
    return this.cachedPlayerDisplayName;
  }

  private getCachedChatMessages(): QuestChatMessage[] {
    const len = this.chatMessages.length;
    const lastId = len > 0 ? this.chatMessages[len - 1]?.id || '' : '';
    const key = `${len}|${lastId}`;
    if (key !== this.cachedChatMessagesKey) {
      this.cachedChatMessagesKey = key;
      this.cachedChatMessages = [...this.chatMessages];
    }
    return this.cachedChatMessages;
  }

  private getCachedActiveSkills(): Record<string, number> {
    const src = this.save.activeSkills || { skill_star_slash: 1 };
    let key = '';
    for (const k in src) {
      key += `${k}:${src[k]},`;
    }
    if (key !== this.cachedActiveSkillsKey) {
      this.cachedActiveSkillsKey = key;
      this.cachedActiveSkills = { ...src };
    }
    return this.cachedActiveSkills;
  }

  private getCachedSkillCooldowns(): Record<string, number> {
    let key = '';
    for (const k in this.skillCooldowns) {
      key += `${k}:${this.skillCooldowns[k]},`;
    }
    if (key !== this.cachedSkillCooldownsKey) {
      this.cachedSkillCooldownsKey = key;
      this.cachedSkillCooldowns = { ...this.skillCooldowns };
    }
    return this.cachedSkillCooldowns;
  }

  private getCachedInventory(): QuestEquipItem[] {
    const inv = this.save.inventory || [];
    let key = `${inv.length}|`;
    for (let i = 0; i < inv.length; i++) {
      const it = inv[i];
      key += `${it.uid}:${it.enhanceLevel}:${it.socketedRunes?.length || 0},`;
    }
    if (key !== this.cachedInventoryKey) {
      this.cachedInventoryKey = key;
      this.cachedInventory = [...inv];
    }
    return this.cachedInventory;
  }

  private getCachedDiscoveredItemIds(): string[] {
    const inv = this.save.inventory || [];
    const eq = this.save.equipped || {};
    const runes = this.save.runes || {};
    const relics = this.save.collectedRelics || [];
    const baseDisc = this.save.discoveredItemIds || [];
    let runeKey = '';
    for (const k in runes) {
      const v = runes[k as keyof typeof runes];
      if (v) runeKey += `${k}:${v},`;
    }
    let eqKey = '';
    for (const slot in eq) {
      const item = eq[slot as keyof typeof eq];
      if (item && item.baseId) eqKey += `${slot}:${item.baseId},`;
    }
    const firstInv = inv.length > 0 ? inv[0]?.uid || '' : '';
    const lastInv = inv.length > 0 ? inv[inv.length - 1]?.uid || '' : '';
    const key = `${baseDisc.length}|${inv.length}|${firstInv}|${lastInv}|${relics.length}|${eqKey}|${runeKey}`;
    if (key !== this.cachedDiscoveredKey) {
      this.cachedDiscoveredIds = collectDiscoveredItemIds(this.save);
      this.cachedDiscoveredKey = `${this.cachedDiscoveredIds.length}|${inv.length}|${firstInv}|${lastInv}|${relics.length}|${eqKey}|${runeKey}`;
    }
    return this.cachedDiscoveredIds;
  }

  private emitHud(): void {
    this.onHudUpdate(this.getHudSnapshot());
  }
}
