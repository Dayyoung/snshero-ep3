import type { WorldRaidHudSummary } from './worldRaidBoss';

export type QuestLang = 'ko' | 'en';

export type Orientation = 'up' | 'down' | 'left' | 'right';

export type ZoneId =
  | 'village'
  | 'forest'
  | 'beach'
  | 'desert'
  | 'cave'
  | 'lavaland'
  | 'boss';

export type CompanionId = 'celia' | 'ignis' | 'grimli';

export type QuestHeroId = 'kadan' | 'celia' | 'ignis' | 'grimli';

export type EquipSlot =
  | 'weapon'
  | 'offhand'
  | 'helmet'
  | 'armor'
  | 'gloves'
  | 'boots'
  | 'ring'
  | 'amulet';

export type ItemRarity = 'common' | 'magic' | 'rare' | 'legendary' | 'mythic';

export type MythicEffectId = 'death_prevent' | 'evasion_50' | 'stealth_5s' | 'enigma_dash_1s';

export type QuestChestTier = 'bronze' | 'silver' | 'gold';

export type QuestRuneId = 'ember' | 'frost' | 'star' | 'gale' | 'blood' | 'aegis' | 'abyss';

export type QuestStatKey =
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
  | 'cooldownReduction'
  | 'lifesteal';

export interface QuestItemAffix {
  stat: QuestStatKey;
  value: number;
  isPercent?: boolean;
}

export interface QuestEquipItem {
  uid: string;
  baseId: string;
  slot: EquipSlot;
  rarity: ItemRarity;
  level: number;
  enhanceLevel: number;
  nameKo: string;
  nameEn: string;
  iconUrl: string;
  baseStat: QuestItemAffix;
  affixes: QuestItemAffix[];
  sockets: number;
  socketedRunes: QuestRuneId[];
  sellValue: number;
  mythicEffect?: MythicEffectId;
}

export type WorldMode = 'field' | 'elwin_hub' | 'tavern_interior' | 'library_interior';

export type ElwinFacilityId =
  | 'bank'
  | 'armory'
  | 'altar'
  | 'shop'
  | 'supply_shop'
  | 'tavern'
  | 'infinite_tower'
  | 'ranking_tower'
  | 'arcade'
  | 'mailbox'
  | 'library'
  | 'cinema'
  | 'concert_hall'
  | 'kingsmarch'
  | 'colosseum'
  | 'class_sanctuary'
  | 'farm_altar';

export type TavernNpcAction = 'story' | 'ranked' | 'gamble' | 'pack' | 'quests' | 'collection' | 'gold' | 'heal' | 'chat' | 'concert';

export type VehicleKind = 'none' | 'horse' | 'carriage' | 'ship' | 'paraglider';

export type TimeOfDayPhase = 'morning' | 'noon' | 'evening' | 'night';

export type WeatherKind = 'clear' | 'rain' | 'wind' | 'snow';

export interface WorldVehicleSpot {
  id: string;
  kind: Exclude<VehicleKind, 'none'>;
  regionId: number;
  x: number;
  y: number;
  nameKo: string;
  nameEn: string;
}

export type NpcSpriteOverrideKind =
  | 'aleksandar'
  | 'hercul_spar'
  | 'gawain'
  | 'ysela'
  | 'kaze'
  | 'king'
  | 'sorcerer'
  | 'raid_iron_golem'
  | 'companion_celia'
  | 'companion_ignis'
  | 'companion_grimli'
  | 'boss_balthazar'
  | 'boss_karg'
  | 'boss_bolton'
  | 'boss_ironforge'
  | 'boss_aqualord'
  | 'boss_krakenlord'
  | 'boss_zephyr'
  | 'boss_aeolus'
  | 'boss_malakai'
  | 'boss_bogart'
  | 'boss_bargast'
  | 'boss_lilith'
  | 'boss_barto'
  | 'boss_bonedragon'
  | 'boss_karnak'
  | 'npc_fenrir'
  | 'npc_gilgamesh'
  | 'npc_balian'
  | 'npc_sylphid'
  | 'chancellor_lucian'
  | 'mistassassin'
  | 'corsair'
  | 'managolem'
  | 'spectre';

export interface WorldAmbientNpcDef {
  id: string;
  regionId: number;
  x: number;
  y: number;
  spriteId: NpcKind;
  spriteOverride?: NpcSpriteOverrideKind;
  nameKo: string;
  nameEn: string;
  roleKo: string;
  roleEn: string;
  portraitUrl: string;
  lines: StoryNpcDialogueLine[];
}

export interface ArenaLaunchRequest {
  mode: 'episode' | 'infinite_tower' | 'field_skirmish' | 'siege' | 'whimsydale' | 'colosseum';
  episode: number;
  towerFloor?: number;
  regionId?: number;
  mobId?: string;
  mobKind?: MobKind;
  mobNameKo?: string;
  mobNameEn?: string;
  isElite?: boolean;
}

export interface LiveRankEntry {
  id: string;
  episode: number;
  playerName: string;
  heroId: QuestHeroId;
  score: number;
  level: number;
  clearedAt: number;
  isSeed?: boolean;
  isSelf?: boolean;
}

export type WeaponKind =
  | 'sword1'
  | 'sword2'
  | 'axe'
  | 'morningstar'
  | 'bluesword'
  | 'redsword'
  | 'goldensword';

export type ArmorKind =
  | 'clotharmor'
  | 'leatherarmor'
  | 'mailarmor'
  | 'platearmor'
  | 'redarmor'
  | 'goldenarmor'
  | 'firefox';

export type ConsumableKind = 'flask' | 'burger' | 'cake' | 'firepotion';

export type ItemKind = WeaponKind | ArmorKind | ConsumableKind;

export type MobKind =
  | 'rat'
  | 'crab'
  | 'bat'
  | 'goblin'
  | 'skeleton'
  | 'snake'
  | 'ogre'
  | 'skeleton2'
  | 'eye'
  | 'wizard'
  | 'spectre'
  | 'deathknight'
  | 'boss'
  | 'frostwolf'
  | 'crimsonraider'
  | 'managolem'
  | 'mistassassin'
  | 'corsair'
  | 'palaceguard'
  | 'swampcolossus'
  | 'abyssal_lucian'
  | 'redglass_lancer'
  | 'obsidian_crystal_golem'
  | 'redhorse_raider'
  | 'necrotic_viper'
  | 'lake_serpent'
  | 'sand_goblin'
  | 'willow_wraith'
  | 'iron_hound'
  | 'bone_drake'
  | 'blood_knight'
  | 'boss_artus'
  | 'boss_gorgo'
  | 'boss_arachne'
  | 'boss_belphegor'
  | 'boss_leviathan'
  | 'boss_morgana'
  | 'boss_gandar'
  | 'boss_bogart'
  | 'boss_bargast'
  | 'boss_lilith'
  | 'boss_barto'
  | 'boss_bonedragon'
  | 'boss_karnak'
  | 'npc_fenrir';

export type NpcKind =
  | 'guard'
  | 'king'
  | 'villagegirl'
  | 'villager'
  | 'coder'
  | 'scientist'
  | 'priest'
  | 'rick'
  | 'nyan'
  | 'sorcerer'
  | 'agent'
  | 'octocat'
  | 'beachnpc'
  | 'forestnpc'
  | 'desertnpc'
  | 'lavanpc'
  | 'kaze'
  | 'aleksandar'
  | 'hercul_spar'
  | 'gawain'
  | 'ysela';

export type StageType = 'prologue' | 'intro' | 'elite' | 'midboss' | 'trial' | 'boss';

export interface StoryRelicDef {
  code: string; // 'PROP-001' .. 'PROP-020'
  episode: number;
  nameKo: string;
  nameEn: string;
  pixelIconUrl: string;
  descKo: string;
  descEn: string;
  leadInKo: string;
  leadInEn: string;
  bonusType: 'atk' | 'hp' | 'speed' | 'def';
  bonusValue: number;
  bonusLabelKo: string;
  bonusLabelEn: string;
}

export interface StoryNpcDialogueLine {
  side?: 'L' | 'R';
  speakerKo: string;
  speakerEn: string;
  portraitUrl: string;
  textKo: string;
  textEn: string;
}

export interface StoryNpcDef {
  spriteId: NpcKind;
  spriteOverride?: NpcSpriteOverrideKind;
  nameKo: string;
  nameEn: string;
  portraitUrl: string;
  lines: StoryNpcDialogueLine[];
}

export interface StageWaveMobSpec {
  kind: MobKind;
  spriteOverride?: NpcSpriteOverrideKind;
  count: number;
  isBoss?: boolean;
  nameKo?: string;
  nameEn?: string;
  hpMult?: number;
  atkMult?: number;
  bossCutoutUrl?: string;
  bossTitleKo?: string;
  bossTitleEn?: string;
  bossQuoteKo?: string;
  bossQuoteEn?: string;
}

export interface StageWaveDef {
  mobs: StageWaveMobSpec[];
}

export interface StoryStageDef {
  episode: number;
  chapter: number; // 0..8
  stageInChapter: number; // 0 for prologue, 1..5 for chapters 1..8
  stageType: StageType;
  zone: ZoneId;
  regionId: number; // 0..8 open-world region
  worldPos: { x: number; y: number }; // Open-world landmark coordinate
  arenaBounds: { x: number; y: number; w: number; h: number };
  npc: StoryNpcDef;
  waves: StageWaveDef[];
  relicCode?: string;
  victoryMentKo: string;
  victoryMentEn: string;
  victoryPortraitUrl: string;
  recommendedWeapon?: WeaponKind;
  recommendedArmor?: ArmorKind;
}

export interface StoryChapterDef {
  chapter: number; // 0..8
  nameKo: string;
  nameEn: string;
  subtitleKo: string;
  subtitleEn: string;
  zone: ZoneId;
  emblemUrl: string;
  episodes: number[];
}

export interface StoryChronicleDef {
  episode: number; // 1, 2, 3
  unlockAfterEpisode: number; // 4, 5, 6
  titleKo: string;
  titleEn: string;
  summaryKo: string;
  summaryEn: string;
  portraitUrl: string;
  relicCode: string;
  lines: StoryNpcDialogueLine[];
}

export interface WorldRegionDef {
  id: number;
  zone: ZoneId;
  biomeTheme?: string;
  nameKo: string;
  nameEn: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  episodes: number[];
}

export interface WorldGateDef {
  id: string;
  fromRegion: number;
  toRegion: number;
  unlockAtEpisode: number;
  nameKo: string;
  nameEn: string;
  tiles: Array<[number, number]>;
  sealCol?: number;
  sealRow?: number;
}

export interface WorldWaypointDef {
  id: string;
  regionId: number;
  x: number;
  y: number;
}

export interface FieldEliteDef {
  id: string;
  regionId: number;
  x: number;
  y: number;
  mobKind: MobKind;
  nameKo: string;
  nameEn: string;
  quoteKo: string;
  quoteEn: string;
}

export interface WorldChestDef {
  id: string;
  regionId: number;
  x: number;
  y: number;
  items: number[];
}

export interface WorldLandmarkDef {
  key: string;
  regionId: number;
  x: number;
  y: number;
  wTiles: number;
  hTiles: number;
}

export interface WorldPropDef {
  key: string;
  regionId: number;
  x: number;
  y: number;
  scaleTiles?: number;
}

export interface RoamingMobDef {
  id: string;
  regionId: number;
  x: number;
  y: number;
  mobKind: MobKind;
}

export interface PixelFxSheetMeta {
  id: string;
  frameWidth: number;
  frameHeight: number;
  frames: number;
  columns: number;
  fps: number;
  pivot: [number, number];
}

export interface WebtoonSheetMeta {
  cols: number;
  rows: number;
  frameW: number;
  frameH: number;
  walkRow: number;
  walkFrames: number;
  idleRow: number;
  idleStart: number;
  idleFrames: number;
  atkRow: number;
  atkStart: number;
  atkFrames: number;
  aiForged?: boolean;
}

export interface WorldSiegeCastleDef {
  x: number;
  y: number;
  w: number;
  h: number;
  gateX: number;
  gateY: number;
  flagX: number;
  flagY: number;
  nameKo: string;
  nameEn: string;
}

export interface WorldHubZoneSignDef {
  id: 'basic' | 'combat' | 'entertainment';
  x: number;
  y: number;
  labelKo: string;
  labelEn: string;
  subKo: string;
  subEn: string;
  color: string;
}

export interface WorldHubFacilityMapDef {
  id: ElwinFacilityId;
  zoneId: 'basic' | 'combat' | 'entertainment';
  style: 'red' | 'blue_side' | 'blue_gable';
  x: number;
  y: number;
  doorX: number;
  doorY: number;
  flagColor: string;
  labelKo: string;
  labelEn: string;
}

export interface WorldSiegeHudSummary {
  siegeId: string;
  active: boolean;
  owner: 'ai' | 'user';
  phase: 1 | 2 | 3;
  phaseRemainingSec: number;
  remainingSec: number;
  nextStartSec: number;
  castleGateX: number;
  castleGateY: number;
  castleFlagX: number;
  castleFlagY: number;
  nearCastle: boolean;
}

export interface OpenWorldMapData {
  width: number;
  height: number;
  tilesize: number;
  collisions: number[];
  high: number[];
  animated: Record<string, { l: number; d?: number }>;
  sceneryTiles?: Record<number, 'water' | 'glass' | 'caveWall' | 'citadelWall'>;
  blackLavaCells?: number[];
  palaceCells?: Record<string, string>;
  data: Array<number | number[]>;
  regions: WorldRegionDef[];
  gates: WorldGateDef[];
  waypoints: WorldWaypointDef[];
  fieldElites: FieldEliteDef[];
  worldChests: WorldChestDef[];
  roamingMobs?: RoamingMobDef[];
  landmarks?: WorldLandmarkDef[];
  props?: WorldPropDef[];
  siegeCastle?: WorldSiegeCastleDef;
  hubSpawn?: { x: number; y: number };
  hubZoneSigns?: WorldHubZoneSignDef[];
  hubFacilities?: WorldHubFacilityMapDef[];
  riverBridges?: Array<{ x: number; y: number }>;
}

export interface SpriteAnimationMeta {
  length: number;
  row: number;
}

export interface SpriteMeta {
  id: string;
  width: number;
  height: number;
  animations: Record<string, SpriteAnimationMeta>;
  offset_x?: number;
  offset_y?: number;
}

export type SpriteBundle = Record<string, SpriteMeta>;

export interface CharacterActor {
  id: string;
  kind: 'player' | 'peer' | 'mob' | 'npc';
  name: string;
  spriteId: string;
  weaponId?: WeaponKind;
  mobKind?: MobKind;
  npcKind?: NpcKind;
  gridX: number;
  gridY: number;
  x: number; // pixel space (16px tile units)
  y: number;
  orientation: Orientation;
  /** Persistent horizontal facing used by side-facing 2D sprite sheets even when moving diagonally/vertically */
  facingLeft?: boolean;
  animState: 'idle' | 'walk' | 'atk';
  animFrame: number;
  animTimer: number;
  hp: number;
  maxHp: number;
  armorLevel: number;
  weaponLevel: number;
  lastAttackTime: number;
  hitFlashUntil: number;
  invincibleUntil: number;
  targetId: string | null;
  path: Array<{ x: number; y: number }>;
  isDead: boolean;
  deathTimer: number;
  respawnAt: number;
  spawnX: number;
  spawnY: number;
  areaId?: number;
  chestAreaIdx?: number;
  roamBounds?: { x: number; y: number; w: number; h: number };
  aggroRange?: number;
  talkIndex?: number;
  isDyingAnim?: boolean;
  dyingAnimTimer?: number;
  // Story Campaign & Open-World extensions
  isStoryNpc?: boolean;
  artId?: string;
  storyNpcTalked?: boolean;
  isStageBoss?: boolean;
  isFieldElite?: boolean;
  isRoamingMob?: boolean;
  roamWaitUntil?: number;
  eliteId?: string;
  eliteQuoteKo?: string;
  eliteQuoteEn?: string;
  lastQuoteAt?: number;
  regionId?: number;
  mobSlotKey?: string;
  bossCutoutUrl?: string;
  peerId?: string;
  stageId?: number;
  worldMode?: WorldMode;
  isAiPlayer?: boolean;
  targetX?: number;
  targetY?: number;
  lastSeenAt?: number;
  spawnGraceUntil?: number;
  vehicle?: VehicleKind;
  isAmbientNpc?: boolean;
  ambientNpcId?: string;
  ambientNpcDef?: WorldAmbientNpcDef;
}

export interface CompanionActor {
  id: CompanionId;
  nameKo: string;
  nameEn: string;
  spriteId: string;
  weaponId?: WeaponKind;
  x: number;
  y: number;
  gridX: number;
  gridY: number;
  orientation: Orientation;
  /** Persistent horizontal facing used by side-facing 2D sprite sheets even when moving diagonally/vertically */
  facingLeft?: boolean;
  animState: 'idle' | 'walk' | 'atk';
  animFrame: number;
  animTimer: number;
  lastSkillAt: number;
  skillCooldownMs: number;
  skillVfx: 'celia_gust' | 'ignis_flame' | 'grimli_axe';
  atkBonus: number;
}

export interface ActiveSkillVfx {
  id: string;
  vfxId: 'celia_gust' | 'ignis_flame' | 'grimli_axe' | 'kadan_slash';
  x: number;
  y: number;
  createdAt: number;
  durationMs: number;
}

export interface GroundItem {
  id: string;
  kind: ItemKind;
  gridX: number;
  gridY: number;
  spawnedAt: number;
  expiresAt: number | null;
  fromChest?: boolean;
  droppedByPlayerKill?: boolean;
}

export interface ChestEntity {
  id: string;
  gridX: number;
  gridY: number;
  items: number[];
  opened: boolean;
  respawnAt: number | null;
  worldChestId?: string;
  regionId?: number;
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  createdAt: number;
  duration: number;
  isCrit?: boolean;
}

export interface SpeechBubble {
  entityId: string;
  text: string;
  isHtml?: boolean;
  createdAt: number;
  duration: number;
}

export interface ChoiceOption {
  id: string;
  badgeEn: string;
  badgeKo: string;
  titleEn: string;
  titleKo: string;
  descEn: string;
  descKo: string;
  sprite?: string;
  recommended?: boolean;
}

export interface ChoicePrompt {
  id: string;
  kind: 'blessing' | 'loot' | 'npc';
  titleEn: string;
  titleKo: string;
  subtitleEn: string;
  subtitleKo: string;
  subtitleHtml?: boolean;
  portraitSprite?: string;
  portraitImageUrl?: string;
  npcLineIndex?: number;
  npcLineTotal?: number;
  options: ChoiceOption[];
}

export interface PlayerBlessings {
  atkSpeedBonus: number;
  moveSpeedBonus: number;
  bonusMaxHp: number;
  dmgReductionPct: number;
}

export interface QuestSaveData {
  version: number;
  playerName: string;
  weapon: WeaponKind;
  armor: ArmorKind;
  currentStage: number;
  highestUnlockedStage: number;
  clearedStages: number[];
  unlockedChronicles: number[];
  collectedRelics: string[];
  discoveredItemIds?: string[];
  openedChests?: string[];
  defeatedElites?: string[];
  playerX?: number;
  playerY?: number;
  hp: number;
  killsByKind: Record<string, number>;
  totalKills: number;
  totalDamageTaken: number;
  totalRevives: number;
  blessings?: PlayerBlessings;
  blessingLevel?: number;
  reincarnation?: number;
  level?: number;
  xp?: number;
  // Elwin Hub, RPG Inventory, Skills & Arena extensions
  gold?: number;
  bankGold?: number;
  dust?: number;
  selectedHero?: QuestHeroId;
  heroTraits?: Record<string, number>;
  altarLevels?: Record<string, number>;
  equipped?: Partial<Record<EquipSlot, QuestEquipItem>>;
  inventory?: QuestEquipItem[];
  runes?: Record<QuestRuneId, number>;
  hpPotions?: number;
  mpPotions?: number;
  activeSkills?: Record<string, number>;
  passiveSkills?: Record<string, number>;
  highestInfiniteFloor?: number;
  worldRaidKills?: number;
  droppedGoldPile?: { x: number; y: number; amount: number; regionId?: number } | null;
  siegeBuffUntil?: number;
  updatedAt: number;
}

export interface QuestSettings {
  lang: QuestLang;
  muted: boolean;
  sfxMuted?: boolean;
  bgmMuted?: boolean;
  zoom: number;
  zoomManual?: boolean;
  autoPlay: boolean;
}

export interface BossCutinBanner {
  name: string;
  title: string;
  quote: string;
  cutoutUrl: string;
  variant?: 'intro' | 'phase' | 'defeat';
  speakerSide?: 'boss' | 'hero';
}

export interface QuestChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  isSelf?: boolean;
  kind?: 'player' | 'ai' | 'raid' | 'siege' | 'colosseum' | 'system';
}

export interface StageClearBanner {
  episode: number;
  titleKo: string;
  titleEn: string;
  victoryMentKo: string;
  victoryMentEn: string;
  portraitUrl: string;
  relicUnlocked: StoryRelicDef | null;
  chronicleUnlocked?: { episode: number; titleKo: string; titleEn: string } | null;
  nextStage: number | null;
  coopAllies: number;
  unlockedGateNameKo?: string | null;
  unlockedGateNameEn?: string | null;
  isFinaleEnding?: boolean;
  nextReincarnation?: number;
}

export type CoopTransportState = 'CONNECTING' | 'LIVE_GLOBAL' | 'LIVE_LOCAL' | 'OFFLINE';

export interface HudRegionSummary {
  id: number;
  biomeTheme?: string;
  nameKo: string;
  nameEn: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  episodes: number[];
  unlocked: boolean;
}

export interface HudGateSummary {
  id: string;
  fromRegion: number;
  toRegion: number;
  unlockAtEpisode: number;
  nameKo: string;
  nameEn: string;
  x: number;
  y: number;
  unlocked: boolean;
}

export interface HudSnapshot {
  ready: boolean;
  started: boolean;
  autoPlay: boolean;
  playerName: string;
  hp: number;
  maxHp: number;
  weapon: WeaponKind;
  armor: ArmorKind;
  zone: ZoneId;
  gridX: number;
  gridY: number;
  mapWidth: number;
  mapHeight: number;
  invincibleRemainingMs: number;
  isDead: boolean;
  totalKills: number;
  totalDamageTaken: number;
  totalRevives: number;
  nearbyInteractKind: 'attack' | 'talk' | 'chest' | 'loot' | null;
  nearbyTargetName: string | null;
  zoom: number;
  worldMapOverview?: boolean;
  hasSave: boolean;
  toastMessage: string | null;
  activeChoice: ChoicePrompt | null;
  blessingLevel: number;
  nextBlessingKills: number;
  reincarnation: number;
  reincarnationResPenalty?: number;
  reincarnationTierKo?: string;
  reincarnationTierEn?: string;
  effectiveAllRes?: number;
  level: number;
  xp: number;
  xpToNext: number;
  autoObjective: { en: string; ko: string } | null;
  // SNSHero Open-World Story Campaign HUD fields
  currentStage: number;
  currentChapter: number;
  currentRegionId: number;
  currentRegionNameKo: string;
  currentRegionNameEn: string;
  activeCompanions: CompanionId[];
  questTargetPos: { x: number; y: number };
  unlockedGateCount: number;
  totalGateCount: number;
  openedChestCount: number;
  totalChestCount: number;
  defeatedEliteCount: number;
  totalEliteCount: number;
  worldRegions: HudRegionSummary[];
  worldGates: HudGateSummary[];
  worldChestsSummary: Array<{ id: string; x: number; y: number; opened: boolean }>;
  worldElitesSummary: Array<{ id: string; x: number; y: number; defeated: boolean; nameKo: string; nameEn: string }>;
  stageTitleKo: string;
  stageTitleEn: string;
  stageType: StageType;
  waveIndex: number;
  waveTotal: number;
  mobsRemaining: number;
  mobsTotal: number;
  storyNpcTalked: boolean;
  storyNpcName: string;
  activeBoss: { name: string; hp: number; maxHp: number; cutoutUrl?: string } | null;
  bossCutin: BossCutinBanner | null;
  stageClearBanner: StageClearBanner | null;
  collectedRelics: string[];
  discoveredItemIds: string[];
  clearedStages: number[];
  unlockedChronicles: number[];
  highestUnlockedStage: number;
  coopCount: number;
  coopTransport: CoopTransportState;
  coopPeerNames: string[];
  followAllyName?: string | null;
  onlinePeers: OnlinePeerSummary[];
  incomingPkChallenge: IncomingPkChallenge | null;
  activePkDuel: ActivePkDuel | null;
  chatMessages: QuestChatMessage[];
  // Elwin Hub, RPG HUD, Inventory & Arena extensions
  worldMode: WorldMode;
  elwinHubUnlocked: boolean;
  portalActive: boolean;
  activeHeroId: QuestHeroId;
  activeHeroName: string;
  mp: number;
  maxMp: number;
  gold: number;
  bankGold: number;
  dust: number;
  hpPotions: number;
  mpPotions: number;
  dashCooldownPct: number;
  activeSkills: Record<string, number>;
  passiveSkills: Record<string, number>;
  skillCooldowns: Record<string, number>;
  equipped: Partial<Record<EquipSlot, QuestEquipItem>>;
  inventory: QuestEquipItem[];
  runes: Record<QuestRuneId, number>;
  heroTraits: Record<string, number>;
  altarLevels: Record<string, number>;
  highestInfiniteFloor: number;
  droppedGoldOnDeath: number;
  consecutiveAutoDeaths: number;
  pendingFacilityModal: ElwinFacilityId | null;
  pendingArenaRequest: ArenaLaunchRequest | null;
  // Seamless Open-World Vehicle, Day/Night & Weather HUD fields
  activeVehicle: VehicleKind;
  nearVehicleSpot: WorldVehicleSpot | null;
  availableVehicles: Record<Exclude<VehicleKind, 'none'>, boolean>;
  isIndoor: boolean;
  timeOfDay: TimeOfDayPhase;
  worldClockHour: number;
  weather: WeatherKind;
  gliderWindBoost: boolean;
  gliderRemainingSec?: number;
  gliderRemainingMs?: number;
  activeMainQuestEpisode: number;
  // Periodic Giant World Raid Boss (10-min cycle)
  worldRaid: WorldRaidHudSummary | null;
  nextWorldRaidSec: number;
  raidAutoRespawnMs?: number;
  // 30-min World Siege Event & 3-Zone Base Village
  worldSiege?: WorldSiegeHudSummary | null;
  siegeBuffRemainingSec?: number;
  inBaseVillage?: boolean;
  hubFacilities?: WorldHubFacilityMapDef[];
  hubZoneSigns?: WorldHubZoneSignDef[];
  riverBridges?: Array<{ x: number; y: number }>;
  santaDropBoostUntil?: number;
}

export interface OnlinePeerSummary {
  peerId: string;
  name: string;
  stageId: number;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
}

export interface IncomingPkChallenge {
  duelId: string;
  challengerPeerId: string;
  challengerName: string;
  challengerStageId: number;
  receivedAt: number;
  expiresAt: number;
}

export interface ActivePkDuel {
  duelId: string;
  opponentPeerId: string;
  opponentName: string;
  opponentHp: number;
  opponentMaxHp: number;
  myScore: number;
  opponentScore: number;
  originX: number;
  originY: number;
  startedAt: number;
  expiresAt: number;
}
