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
  | 'scarecrow'
  | 'frostwolf'
  | 'crimsonraider'
  | 'managolem'
  | 'mistassassin'
  | 'corsair'
  | 'palaceguard'
  | 'swampcolossus'
  | 'abyssal_lucian';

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
  | 'lavanpc';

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
  speakerKo: string;
  speakerEn: string;
  portraitUrl: string;
  textKo: string;
  textEn: string;
}

export interface StoryNpcDef {
  spriteId: NpcKind;
  nameKo: string;
  nameEn: string;
  portraitUrl: string;
  lines: StoryNpcDialogueLine[];
}

export interface StageWaveMobSpec {
  kind: MobKind;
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

export interface DoorDef {
  x: number;
  y: number;
  p?: number;
  tcx?: number;
  tcy?: number;
  to: 'u' | 'd' | 'l' | 'r';
  tx: number;
  ty: number;
}

export interface CheckpointDef {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  s?: number;
}

export interface MusicAreaDef {
  x: number;
  y: number;
  w: number;
  h: number;
  id: ZoneId;
}

export interface WorldClientData {
  width: number;
  height: number;
  tilesize: number;
  collisions: number[];
  blocking?: number[];
  plateau?: number[];
  high: number[];
  animated: Record<string, { l: number; d?: number }>;
  data: Array<number | number[]>;
  doors: DoorDef[];
  checkpoints: CheckpointDef[];
  musicAreas: MusicAreaDef[];
}

export interface RoamingAreaDef {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  type: MobKind;
  nb: number;
}

export interface ChestAreaDef {
  x: number;
  y: number;
  w: number;
  h: number;
  i: number[];
  tx: number;
  ty: number;
}

export interface StaticChestDef {
  x: number;
  y: number;
  i: number[];
}

export interface WorldServerData {
  width: number;
  height: number;
  tilesize: number;
  collisions: number[];
  doors: DoorDef[];
  checkpoints: CheckpointDef[];
  roamingAreas: RoamingAreaDef[];
  chestAreas: ChestAreaDef[];
  staticChests: StaticChestDef[];
  staticEntities: Record<string, string>;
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
  // Story Campaign & Co-op extensions
  isStoryNpc?: boolean;
  storyNpcTalked?: boolean;
  isStageBoss?: boolean;
  mobSlotKey?: string;
  bossCutoutUrl?: string;
  peerId?: string;
  targetX?: number;
  targetY?: number;
  lastSeenAt?: number;
  spawnGraceUntil?: number;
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
  isAreaChest?: boolean;
  chestAreaIdx?: number;
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  createdAt: number;
  duration: number;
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
  hp: number;
  killsByKind: Record<string, number>;
  totalKills: number;
  totalDamageTaken: number;
  totalRevives: number;
  blessings?: PlayerBlessings;
  blessingLevel?: number;
  updatedAt: number;
}

export interface QuestSettings {
  lang: QuestLang;
  muted: boolean;
  zoom: number;
  autoPlay: boolean;
}

export interface BossCutinBanner {
  name: string;
  title: string;
  quote: string;
  cutoutUrl: string;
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
}

export type CoopTransportState = 'CONNECTING' | 'LIVE_GLOBAL' | 'LIVE_LOCAL' | 'OFFLINE';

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
  invincibleRemainingMs: number;
  isDead: boolean;
  totalKills: number;
  totalDamageTaken: number;
  totalRevives: number;
  nearbyInteractKind: 'attack' | 'talk' | 'chest' | 'loot' | null;
  nearbyTargetName: string | null;
  zoom: number;
  hasSave: boolean;
  toastMessage: string | null;
  activeChoice: ChoicePrompt | null;
  blessingLevel: number;
  nextBlessingKills: number;
  autoObjective: { en: string; ko: string } | null;
  // SNSHero Story Campaign HUD fields
  currentStage: number;
  currentChapter: number;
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
  clearedStages: number[];
  unlockedChronicles: number[];
  highestUnlockedStage: number;
  coopCount: number;
  coopTransport: CoopTransportState;
  coopPeerNames: string[];
}
