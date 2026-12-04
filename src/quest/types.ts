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
  | 'boss';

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
  kind: 'player' | 'bot' | 'mob' | 'npc';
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
  botState?: 'roam' | 'hunt' | 'greet';
  botNextThinkAt?: number;
  botNextGreetAt?: number;
  isDyingAnim?: boolean;
  dyingAnimTimer?: number;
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

export interface AchievementDef {
  id: number;
  key: string;
  nameEn: string;
  nameKo: string;
  descEn: string;
  descKo: string;
  hidden?: boolean;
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
  checkpointId: number;
  gridX: number;
  gridY: number;
  hp: number;
  unlockedAchievements: number[];
  killsByKind: Record<string, number>;
  totalKills: number;
  totalDamageTaken: number;
  totalRevives: number;
  bossDefeatedCount: number;
  visitedZones: ZoneId[];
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
  bossDefeatedBanner: boolean;
  totalKills: number;
  totalDamageTaken: number;
  totalRevives: number;
  unlockedAchievements: number[];
  botCount: number;
  nearbyInteractKind: 'attack' | 'talk' | 'chest' | 'loot' | null;
  nearbyTargetName: string | null;
  zoom: number;
  hasSave: boolean;
  toastMessage: string | null;
  achievementToast: AchievementDef | null;
  npcDialog: { speaker: string; text: string; isHtml?: boolean } | null;
  activeChoice: ChoicePrompt | null;
  blessingLevel: number;
  nextBlessingKills: number;
  autoObjective: { en: string; ko: string } | null;
}

export interface MinimapData {
  width: number;
  height: number;
  collisionGrid: Uint8Array;
  musicAreas: MusicAreaDef[];
  doors: Array<{ x: number; y: number; tx: number; ty: number }>;
  chests: Array<{ x: number; y: number; opened: boolean }>;
  player: { x: number; y: number };
  bots: Array<{ name: string; x: number; y: number }>;
  boss: { x: number; y: number; alive: boolean } | null;
  objective: { en: string; ko: string; goalX: number; goalY: number };
  guidePath: Array<{ x: number; y: number }>;
}
