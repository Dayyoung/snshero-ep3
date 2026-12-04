import type { LoadedQuestAssets } from './assets';
import { QuestAudioManager } from './audio';
import { type CoopPeerState, QuestCoopNetwork } from './coopNetwork';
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
import { findGridPath } from './pathfinding';
import { createDefaultSave, loadQuestSave, writeQuestSave } from './storage';
import {
  CHRONICLE_UNLOCK_MAP,
  RELIC_BY_CODE,
  type RelicBonusTotals,
  STORY_CHRONICLES,
  computeRelicBonuses,
  getStageTitle,
  getStoryStage,
} from './storyCampaign';
import type {
  ArmorKind,
  BossCutinBanner,
  CharacterActor,
  ChestEntity,
  ChoiceOption,
  ChoicePrompt,
  CoopTransportState,
  FloatingText,
  GroundItem,
  HudSnapshot,
  ItemKind,
  MobKind,
  Orientation,
  PlayerBlessings,
  QuestLang,
  QuestSaveData,
  SpeechBubble,
  StageClearBanner,
  StoryStageDef,
  WeaponKind,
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

interface PendingLootChoice {
  itemKind: ItemKind;
  droppedByPlayerKill?: boolean;
  fromChest?: boolean;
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
  private collisionGrid: Uint8Array;
  private highSet: Set<number>;

  private player: CharacterActor;
  private mobs: CharacterActor[] = [];
  private npcs: CharacterActor[] = [];
  private peers = new Map<string, CharacterActor>();
  private items: GroundItem[] = [];
  private chests: ChestEntity[] = [];
  private floatingTexts: FloatingText[] = [];
  private bubbles: SpeechBubble[] = [];

  private save: QuestSaveData;
  private hasSaveOnBoot = false;
  private started = false;
  private autoPlay = false;

  // Story Stage Campaign State
  private currentStageDef: StoryStageDef;
  private arenaWalkableTiles: Array<{ x: number; y: number }> = [];
  private arenaWalkableSet = new Set<number>();
  private currentWaveIndex = 0;
  private currentWaveTotalMobs = 0;
  private stageCleared = false;
  private storyNpcTalked = false;
  private stageClearBanner: StageClearBanner | null = null;
  private bossCutin: BossCutinBanner | null = null;
  private bossCutinTimer = 0;
  private relicBonuses: RelicBonusTotals = { atkBonus: 0, hpBonus: 0, speedBonus: 0, defBonusPct: 0 };

  // Real-time Co-op
  private coop: QuestCoopNetwork;
  private coopTransport: CoopTransportState = 'OFFLINE';
  private lastCoopHeartbeatAt = 0;

  private toastMessage: string | null = null;
  private toastTimer = 0;

  // Choice Popup state (Blessings / Loot / NPC)
  private activeChoice: ChoicePrompt | null = null;
  private pendingLootChoice: PendingLootChoice | null = null;
  private activeNpcId: string | null = null;
  private tempAtkSpeedBoostUntil = 0;

  private zoom = 2.0;
  private cameraX = 0;
  private cameraY = 0;
  private viewportW = 800;
  private viewportH = 600;
  private dpr = 1;

  // Input & Auto state
  private joystickVec = { x: 0, y: 0 };
  private keysDown = new Set<string>();
  private lastAttackAt = 0;
  private lastRegenAt = 0;
  private lastSaveAt = 0;
  private lastAutoThinkAt = 0;
  private unreachableUntil = new Map<string, number>();
  private lastAutoPos = { x: -1, y: -1, since: 0 };
  private lastZone: ZoneId = 'village';
  private pendingLootTargetId: string | null = null;
  private pendingChestTargetId: string | null = null;
  private pendingNpcTargetId: string | null = null;
  private tapMarker: { x: number; y: number; expiresAt: number } | null = null;
  private playerInCombatUntil = 0;

  private rafId: number | null = null;
  private lastFrameMs = 0;
  private hudSyncAccumulator = 0;
  private idCounter = 1;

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
    this.zoom = Math.max(0.75, Math.min(2.25, initialZoom));
    this.autoPlay = initialAutoPlay;
    this.onHudUpdate = onHudUpdate;

    const wc = assets.worldClient;
    this.width = wc.width;
    this.height = wc.height;
    this.collisionGrid = new Uint8Array(this.width * this.height);
    this.highSet = new Set(wc.high);

    for (const idx of wc.collisions) {
      if (idx >= 0 && idx < this.collisionGrid.length) {
        this.collisionGrid[idx] = 1;
      }
    }
    if (wc.blocking) {
      for (const idx of wc.blocking) {
        if (idx >= 0 && idx < this.collisionGrid.length) {
          this.collisionGrid[idx] = 1;
        }
      }
    }

    const existingSave = loadQuestSave();
    this.hasSaveOnBoot = existingSave !== null;
    const defaultName = lang === 'ko' ? '카단' : 'Kadan';
    this.save = existingSave || createDefaultSave(defaultName);
    if (!this.save.blessings) {
      this.save.blessings = { atkSpeedBonus: 0, moveSpeedBonus: 0, bonusMaxHp: 0, dmgReductionPct: 0 };
    }
    this.relicBonuses = computeRelicBonuses(this.save.collectedRelics);

    const armorLevel = getArmorLevel(this.save.armor);
    const maxHp = this.computePlayerMaxHp(armorLevel);

    this.player = {
      id: 'player',
      kind: 'player',
      name: this.save.playerName || defaultName,
      spriteId: this.save.armor,
      weaponId: this.save.weapon,
      gridX: 38,
      gridY: 207,
      x: 38 * TILE_SIZE,
      y: 207 * TILE_SIZE,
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
      spawnX: 38,
      spawnY: 207,
    };

    this.currentStageDef = getStoryStage(this.save.currentStage);

    this.coop = new QuestCoopNetwork({
      onPeerState: (state) => this.handlePeerState(state),
      onPeerAttack: (slotKey, dmg, attackerId, attackerName) =>
        this.handlePeerAttack(slotKey, dmg, attackerId, attackerName),
      onPeerWave: (peerId, text) => this.handlePeerWave(peerId, text),
      onPeerLeave: (peerId) => this.handlePeerLeave(peerId),
      onTransportChange: (state) => {
        this.coopTransport = state;
        if (this.player) {
          this.emitHud();
        }
      },
    });
    this.coop.connect();
    this.coopTransport = this.coop.getTransportState();

    this.loadStage(this.save.currentStage, false);
  }

  private computePlayerMaxHp(armorLevel: number): number {
    return calcMaxHp(armorLevel) + (this.save.blessings?.bonusMaxHp || 0) + this.relicBonuses.hpBonus;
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
  // Stage Initialization & Wave Spawning
  // =========================================================================

  public loadStage(episode: number, persist = true): void {
    let safeEp = Math.max(0, Math.min(40, Math.floor(episode || 0)));
    if (safeEp >= 1 && safeEp <= 3) safeEp = 4;
    const stage = getStoryStage(safeEp);
    this.currentStageDef = stage;
    this.save.currentStage = safeEp;
    this.currentWaveIndex = 0;
    this.stageCleared = false;
    this.storyNpcTalked = false;
    this.stageClearBanner = null;
    this.bossCutin = null;
    this.bossCutinTimer = 0;
    this.activeChoice = null;
    this.pendingLootChoice = null;
    this.activeNpcId = null;
    this.pendingChestTargetId = null;
    this.pendingLootTargetId = null;
    this.pendingNpcTargetId = null;
    this.unreachableUntil.clear();
    this.mobs = [];
    this.npcs = [];
    this.items = [];
    this.chests = [];
    this.floatingTexts = [];
    this.bubbles = [];
    this.peers.clear();

    this.computeArenaWalkableComponent(stage.arenaBounds);

    const b = stage.arenaBounds;
    const playerSpawn = this.findBestArenaTile(
      Math.floor(b.x + b.w / 2),
      Math.floor(b.y + b.h * 0.72),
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

    // Spawn 1 Required Story NPC with `!` marker 2 tiles from player
    const npcPos = this.findArenaTileNear(playerSpawn.x + 2, playerSpawn.y - 1, [playerSpawn]);
    const npcName = this.lang === 'ko' ? stage.npc.nameKo : stage.npc.nameEn;
    this.npcs.push({
      id: this.nextId(`story-npc-ep${safeEp}`),
      kind: 'npc',
      name: npcName,
      spriteId: stage.npc.spriteId,
      npcKind: stage.npc.spriteId,
      gridX: npcPos.x,
      gridY: npcPos.y,
      x: npcPos.x * TILE_SIZE,
      y: npcPos.y * TILE_SIZE,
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
      spawnX: npcPos.x,
      spawnY: npcPos.y,
      talkIndex: 0,
      isStoryNpc: true,
      storyNpcTalked: false,
    });

    // Spawn 1 stage supply chest on the left/right flank
    const chestPos = this.findArenaTileNear(
      Math.floor(b.x + b.w * 0.24),
      Math.floor(b.y + b.h * 0.52),
      [playerSpawn, npcPos],
    );
    const chestItems = this.buildStageChestItems(stage);
    this.chests.push({
      id: this.nextId('stage-chest'),
      gridX: chestPos.x,
      gridY: chestPos.y,
      items: chestItems,
      opened: false,
      respawnAt: null,
    });

    this.lastZone = stage.zone;
    this.audio.setZone(stage.zone);
    this.spawnWave(0);

    this.coop.joinStage(safeEp);
    this.broadcastSelfState(true);
    this.centerCameraImmediate();

    if (persist) {
      this.persistSave(true);
    }
    this.emitHud();
  }

  private buildStageChestItems(stage: StoryStageDef): number[] {
    // 35=flask, 36=burger, 38=firepotion, plus stage-appropriate gear
    const itemToEntityId: Partial<Record<ItemKind, number>> = {};
    for (const [eid, k] of Object.entries(ENTITY_ID_TO_ITEM)) {
      itemToEntityId[k] = Number(eid);
    }
    const list = [35, 36];
    if (stage.recommendedArmor && itemToEntityId[stage.recommendedArmor]) {
      list.unshift(itemToEntityId[stage.recommendedArmor]!);
    }
    if (stage.recommendedWeapon && itemToEntityId[stage.recommendedWeapon]) {
      list.unshift(itemToEntityId[stage.recommendedWeapon]!);
    }
    return list;
  }

  private computeArenaWalkableComponent(bounds: { x: number; y: number; w: number; h: number }): void {
    this.arenaWalkableTiles = [];
    this.arenaWalkableSet.clear();

    const minX = Math.max(1, bounds.x);
    const minY = Math.max(1, bounds.y);
    const maxX = Math.min(this.width - 2, bounds.x + bounds.w - 1);
    const maxY = Math.min(this.height - 2, bounds.y + bounds.h - 1);

    const visited = new Set<number>();
    let bestComp: Array<{ x: number; y: number }> = [];

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const idx = y * this.width + x;
        if (this.collisionGrid[idx] !== 0 || visited.has(idx)) continue;
        const comp: Array<{ x: number; y: number }> = [];
        const queue: Array<{ x: number; y: number }> = [{ x, y }];
        visited.add(idx);
        while (queue.length > 0) {
          const cur = queue.shift()!;
          comp.push(cur);
          for (const [dx, dy] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const nx = cur.x + dx;
            const ny = cur.y + dy;
            if (nx < minX || nx > maxX || ny < minY || ny > maxY) continue;
            const nIdx = ny * this.width + nx;
            if (this.collisionGrid[nIdx] === 0 && !visited.has(nIdx)) {
              visited.add(nIdx);
              queue.push({ x: nx, y: ny });
            }
          }
        }
        if (comp.length > bestComp.length) {
          bestComp = comp;
        }
      }
    }

    this.arenaWalkableTiles = bestComp;
    for (const pt of bestComp) {
      this.arenaWalkableSet.add(pt.y * this.width + pt.x);
    }
  }

  private findBestArenaTile(targetX: number, targetY: number): { x: number; y: number } {
    if (this.arenaWalkableTiles.length === 0) {
      return { x: targetX, y: targetY };
    }
    let best = this.arenaWalkableTiles[0];
    let bestDist = Infinity;
    for (const pt of this.arenaWalkableTiles) {
      const d = manhattan(pt.x, pt.y, targetX, targetY);
      if (d < bestDist) {
        bestDist = d;
        best = pt;
      }
    }
    return best;
  }

  private findArenaTileNear(
    targetX: number,
    targetY: number,
    occupied: Array<{ x: number; y: number }>,
  ): { x: number; y: number } {
    const occSet = new Set(occupied.map((p) => `${p.x},${p.y}`));
    const sorted = [...this.arenaWalkableTiles].sort(
      (a, b) => manhattan(a.x, a.y, targetX, targetY) - manhattan(b.x, b.y, targetX, targetY),
    );
    for (const pt of sorted) {
      if (!occSet.has(`${pt.x},${pt.y}`)) return pt;
    }
    return this.findBestArenaTile(targetX, targetY);
  }

  private spawnWave(waveIdx: number): void {
    const stage = this.currentStageDef;
    const wave = stage.waves[waveIdx];
    if (!wave) return;

    this.currentWaveIndex = waveIdx;
    this.mobs = [];
    const occupied: Array<{ x: number; y: number }> = [
      { x: this.player.gridX, y: this.player.gridY },
      ...this.npcs.map((n) => ({ x: n.gridX, y: n.gridY })),
      ...this.chests.map((c) => ({ x: c.gridX, y: c.gridY })),
    ];

    const b = stage.arenaBounds;
    let slotCounter = 0;
    let waveBossSpec: { name: string; title: string; quote: string; cutoutUrl: string } | null = null;

    for (const spec of wave.mobs) {
      for (let i = 0; i < spec.count; i++) {
        const spreadX = Math.floor(b.x + b.w * (0.25 + ((slotCounter * 0.23) % 0.55)));
        const spreadY = Math.floor(b.y + b.h * (spec.isBoss ? 0.25 : 0.34 + ((slotCounter % 3) * 0.08)));
        let pos = this.findArenaTileNear(spreadX, spreadY, occupied);
        // Ensure mobs don't spawn right on top of player
        if (manhattan(pos.x, pos.y, this.player.gridX, this.player.gridY) <= 2) {
          pos = this.findArenaTileNear(b.x + Math.floor(b.w / 2), b.y + 2, occupied);
        }
        occupied.push(pos);

        const props = MOB_PROPERTIES[spec.kind];
        const hp = Math.max(15, Math.round(props.hp * (spec.hpMult ?? 1)));
        const atkLvl = Math.max(1, Math.round(props.weapon * (spec.atkMult ?? 1)));
        const mobName =
          spec.isBoss && spec.nameKo && spec.nameEn
            ? this.lang === 'ko'
              ? spec.nameKo
              : spec.nameEn
            : MOB_LABELS[spec.kind][this.lang];

        const actor: CharacterActor = {
          id: this.nextId(`mob-${spec.kind}`),
          kind: 'mob',
          name: mobName,
          spriteId: spec.kind,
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
          armorLevel: props.armor,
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
          mobSlotKey: `w${waveIdx}_m${slotCounter}`,
          bossCutoutUrl: spec.bossCutoutUrl,
          spawnGraceUntil: Date.now() + 400,
        };
        this.mobs.push(actor);

        if (spec.isBoss && spec.bossCutoutUrl && !waveBossSpec) {
          waveBossSpec = {
            name: mobName,
            title:
              this.lang === 'ko'
                ? spec.bossTitleKo || ''
                : spec.bossTitleEn || '',
            quote:
              this.lang === 'ko'
                ? spec.bossQuoteKo || ''
                : spec.bossQuoteEn || '',
            cutoutUrl: spec.bossCutoutUrl,
          };
        }
        slotCounter += 1;
      }
    }

    this.currentWaveTotalMobs = this.mobs.length;

    if (waveBossSpec) {
      this.bossCutin = waveBossSpec;
      this.bossCutinTimer = 2600;
    }
    this.emitHud();
  }

  public isWalkable(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return false;
    const idx = y * this.width + x;
    if (this.arenaWalkableSet.size > 0) {
      return this.arenaWalkableSet.has(idx);
    }
    return this.collisionGrid[idx] === 0;
  }

  // =========================================================================
  // Lifecycle & Public Controls
  // =========================================================================

  public attachCanvas(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight);
    this.centerCameraImmediate();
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
    this.coop.dispose();
    this.canvas = null;
    this.ctx = null;
  }

  public resize(width: number, height: number): void {
    this.viewportW = Math.max(300, width);
    this.viewportH = Math.max(300, height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (this.canvas) {
      this.canvas.width = Math.round(this.viewportW * this.dpr);
      this.canvas.height = Math.round(this.viewportH * this.dpr);
    }
  }

  public startGame(playerName?: string, targetStage?: number): void {
    this.audio.unlock();
    if (playerName && playerName.trim().length > 0) {
      this.player.name = playerName.trim().slice(0, 16);
      this.save.playerName = this.player.name;
    }
    this.started = true;
    if (typeof targetStage === 'number' && targetStage !== this.currentStageDef.episode) {
      this.loadStage(targetStage, true);
    } else {
      this.coop.joinStage(this.currentStageDef.episode);
      this.broadcastSelfState(true);
      this.persistSave(true);
      this.emitHud();
    }
  }

  public selectAndPlayStage(episode: number): void {
    this.audio.unlock();
    this.started = true;
    this.loadStage(episode, true);
  }

  public setAutoPlay(enabled: boolean): void {
    this.audio.unlock();
    this.autoPlay = enabled;
    if (!enabled) {
      this.player.path = [];
    }
    this.emitHud();
  }

  public isAutoPlay(): boolean {
    return this.autoPlay;
  }

  public resetProgress(): void {
    const defaultName = this.lang === 'ko' ? '카단' : 'Kadan';
    this.save = createDefaultSave(this.player.name || defaultName);
    this.hasSaveOnBoot = false;
    this.relicBonuses = computeRelicBonuses([]);
    this.player.weaponId = this.save.weapon;
    this.player.spriteId = this.save.armor;
    this.player.armorLevel = getArmorLevel(this.save.armor);
    this.player.weaponLevel = getWeaponLevel(this.save.weapon);
    this.player.invincibleUntil = 0;
    this.loadStage(0, true);
    writeQuestSave(this.save);
    this.emitHud();
  }

  public setLanguage(lang: QuestLang): void {
    this.lang = lang;
    for (const mob of this.mobs) {
      if (!mob.isStageBoss && mob.mobKind) {
        mob.name = MOB_LABELS[mob.mobKind][lang];
      } else if (mob.isStageBoss) {
        const wave = this.currentStageDef.waves[this.currentWaveIndex];
        const bossSpec = wave?.mobs.find((m) => m.isBoss);
        if (bossSpec?.nameKo && bossSpec?.nameEn) {
          mob.name = lang === 'ko' ? bossSpec.nameKo : bossSpec.nameEn;
        }
      }
    }
    for (const npc of this.npcs) {
      if (npc.isStoryNpc) {
        npc.name = lang === 'ko' ? this.currentStageDef.npc.nameKo : this.currentStageDef.npc.nameEn;
      }
    }
    this.emitHud();
  }

  public setZoom(nextZoom: number): void {
    this.zoom = Math.max(0.75, Math.min(2.25, Number(nextZoom.toFixed(2))));
    this.emitHud();
  }

  public getZoom(): number {
    return this.zoom;
  }

  public setJoystickVector(dx: number, dy: number): void {
    this.joystickVec.x = dx;
    this.joystickVec.y = dy;
    if (Math.hypot(dx, dy) > 0.15) {
      this.player.path = [];
      this.pendingLootTargetId = null;
      this.pendingChestTargetId = null;
      this.pendingNpcTargetId = null;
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
      }
    } else {
      this.keysDown.delete(code);
    }
  }

  public triggerPrimaryAction(): void {
    if (!this.started || this.player.isDead || this.activeChoice || this.stageClearBanner) return;
    this.audio.unlock();
    const now = Date.now();

    const adjNpc = this.npcs.find((n) => manhattan(n.gridX, n.gridY, this.player.gridX, this.player.gridY) <= 2);
    if (adjNpc) {
      this.openNpcChoicePopup(adjNpc, now);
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
    for (const m of this.mobs) {
      if (m.isDead) continue;
      const d = manhattan(m.gridX, m.gridY, this.player.gridX, this.player.gridY);
      if (d < bestDist) {
        bestDist = d;
        targetMob = m;
      }
    }

    if (targetMob) {
      const dist = manhattan(targetMob.gridX, targetMob.gridY, this.player.gridX, this.player.gridY);
      this.player.targetId = targetMob.id;
      if (dist <= 1) {
        this.performAttack(this.player, targetMob, now);
      } else {
        this.player.path = findGridPath(
          this.width,
          this.height,
          (x, y) => !this.isWalkable(x, y),
          this.player.gridX,
          this.player.gridY,
          targetMob.gridX,
          targetMob.gridY,
        );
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
      this.applyBlessingChoice(optionId, now);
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
      const npc = this.npcs.find((n) => n.id === this.activeNpcId);
      if (optionId === 'next' && npc) {
        const lines = this.currentStageDef.npc.lines;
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
    if (npc.isStoryNpc && !npc.storyNpcTalked) {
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
    this.emitHud();
  }

  public triggerBlessingChoiceForTest(): void {
    if (!this.started) this.startGame();
    this.openBlessingChoice();
  }

  public triggerNpcDialogForTest(): void {
    if (!this.started) this.startGame();
    const npc = this.npcs.find((n) => n.isStoryNpc) || this.npcs[0];
    if (!npc) return;
    npc.talkIndex = 0;
    this.openNpcChoicePopup(npc, Date.now());
  }

  public clearCurrentStageForTest(): void {
    if (!this.started) this.startGame();
    const now = Date.now();
    this.currentWaveIndex = Math.max(0, this.currentStageDef.waves.length - 1);
    for (const m of this.mobs) {
      m.hp = 0;
      m.isDead = true;
    }
    this.completeStage(now);
  }

  private openBlessingChoice(): void {
    this.save.blessingLevel = (this.save.blessingLevel || 0) + 1;
    const pool: ChoiceOption[] = [
      {
        id: 'swift_strike',
        badgeEn: 'ATTACK SPEED',
        badgeKo: '공격 속도',
        titleEn: 'Swift Strike',
        titleKo: '신속의 일격',
        descEn: 'Auto-attack speed +12% permanently.',
        descKo: '자동 공격 속도가 영구적으로 +12% 빨라집니다.',
        sprite: 'item-sword2',
        recommended: true,
      },
      {
        id: 'vitality',
        badgeEn: 'SURVIVAL',
        badgeKo: '생존력',
        titleEn: 'Warrior Vitality',
        titleKo: '전사의 활력',
        descEn: 'Max HP +15 permanently and full heal.',
        descKo: '최대 체력 +15 증가 및 체력을 모두 회복합니다.',
        sprite: 'item-burger',
      },
      {
        id: 'iron_guard',
        badgeEn: 'DEFENSE',
        badgeKo: '방어 강화',
        titleEn: 'Iron Guard',
        titleKo: '강철 수호',
        descEn: 'Incoming damage reduced by 8% (max 40%).',
        descKo: '받는 피해가 8% 감소합니다 (최대 40%).',
        sprite: 'item-platearmor',
      },
      {
        id: 'swift_boots',
        badgeEn: 'MOBILITY',
        badgeKo: '이동 속도',
        titleEn: 'Wind Step',
        titleKo: '질풍 보법',
        descEn: 'Movement speed +10% permanently.',
        descKo: '이동 속도가 영구적으로 +10% 빨라집니다.',
        sprite: 'item-leatherarmor',
      },
      {
        id: 'firefox_spark',
        badgeEn: 'STAR BURST',
        badgeKo: '무적 각성',
        titleEn: 'Star-Breathing Surge',
        titleKo: '성진호흡 각성',
        descEn: '10 seconds of complete invincibility!',
        descKo: '10초 동안 무적 상태가 되어 거침없이 돌진합니다!',
        sprite: 'item-firepotion',
      },
      {
        id: 'battle_heal',
        badgeEn: 'RECOVERY',
        badgeKo: '전투 회복',
        titleEn: 'Battle Elixir',
        titleKo: '전투의 비약',
        descEn: 'Restore 60 HP & +18% attack speed for 20s.',
        descKo: '체력 +60 회복 및 20초간 공격 속도 +18% 증가!',
        sprite: 'item-flask',
      },
    ];

    const shuffled = [...pool]
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map((o) => ({ ...o, recommended: false }));
    const lowHp = this.player.hp < this.player.maxHp * 0.6;
    const priorityOrder = lowHp
      ? ['vitality', 'battle_heal', 'firefox_spark', 'iron_guard', 'swift_strike', 'swift_boots']
      : ['swift_strike', 'vitality', 'iron_guard', 'firefox_spark', 'battle_heal', 'swift_boots'];
    let bestOpt = shuffled[0];
    let bestRank = Infinity;
    for (const opt of shuffled) {
      const r = priorityOrder.indexOf(opt.id);
      if (r >= 0 && r < bestRank) {
        bestRank = r;
        bestOpt = opt;
      }
    }
    bestOpt.recommended = true;

    this.player.path = [];
    this.activeChoice = {
      id: this.nextId('blessing'),
      kind: 'blessing',
      titleEn: `Combat Blessing Lv.${this.save.blessingLevel}`,
      titleKo: `전투 축복 Lv.${this.save.blessingLevel}`,
      subtitleEn: `${this.save.totalKills} Kills Reached — Choose 1 upgrade`,
      subtitleKo: `${this.save.totalKills}마리 처치 달성 — 원하는 축복을 선택하세요`,
      options: shuffled,
    };
    this.audio.play('achievement');
    this.emitHud();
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

  public respawnPlayer(): void {
    if (!this.player.isDead) return;
    this.audio.unlock();
    this.player.isDead = false;
    this.player.isDyingAnim = false;
    this.player.spriteId = this.save.armor;
    this.player.hp = this.player.maxHp;
    this.player.gridX = this.player.spawnX;
    this.player.gridY = this.player.spawnY;
    this.player.x = this.player.spawnX * TILE_SIZE;
    this.player.y = this.player.spawnY * TILE_SIZE;
    this.player.path = [];
    this.player.targetId = null;
    this.player.animState = 'idle';
    this.save.totalRevives += 1;
    this.save.hp = this.player.hp;
    this.audio.play('revive');
    this.centerCameraImmediate();
    this.persistSave(true);
    this.emitHud();
  }

  // =========================================================================
  // Canvas Tap & Story NPC / Chest / Loot / Combat Interaction
  // =========================================================================

  public handleCanvasTap(clientX: number, clientY: number): void {
    if (!this.started || this.player.isDead || this.activeChoice || this.stageClearBanner || !this.canvas) return;
    this.audio.unlock();

    const rect = this.canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const tilePx = TILE_SIZE * this.zoom;
    const worldX = Math.floor((px + this.cameraX * tilePx) / tilePx);
    const worldY = Math.floor((py + this.cameraY * tilePx) / tilePx);

    if (worldX < 0 || worldY < 0 || worldX >= this.width || worldY >= this.height) return;

    const now = Date.now();
    this.pendingLootTargetId = null;
    this.pendingChestTargetId = null;
    this.pendingNpcTargetId = null;

    // 1. Check Story NPC (also includes 1 tile above NPC head where `!` marker floats!)
    const npc =
      this.npcs.find(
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
        this.player.path = findGridPath(
          this.width,
          this.height,
          (x, y) => !this.isWalkable(x, y),
          this.player.gridX,
          this.player.gridY,
          npc.gridX,
          npc.gridY,
        );
      }
      return;
    }

    // 2. Check Mobs
    const mob =
      this.mobs.find((m) => !m.isDead && m.gridX === worldX && m.gridY === worldY) ||
      this.mobs.find((m) => !m.isDead && manhattan(m.gridX, m.gridY, worldX, worldY) <= 1);
    if (mob) {
      this.player.targetId = mob.id;
      this.tapMarker = { x: mob.gridX, y: mob.gridY, expiresAt: now + 900 };
      if (manhattan(this.player.gridX, this.player.gridY, mob.gridX, mob.gridY) <= 1) {
        this.performAttack(this.player, mob, now);
      } else {
        this.player.path = findGridPath(
          this.width,
          this.height,
          (x, y) => !this.isWalkable(x, y),
          this.player.gridX,
          this.player.gridY,
          mob.gridX,
          mob.gridY,
        );
      }
      return;
    }

    // 3. Check Chests
    const chest = this.chests.find((c) => !c.opened && manhattan(c.gridX, c.gridY, worldX, worldY) <= 1);
    if (chest) {
      this.player.targetId = null;
      this.tapMarker = { x: chest.gridX, y: chest.gridY, expiresAt: now + 900 };
      if (manhattan(this.player.gridX, this.player.gridY, chest.gridX, chest.gridY) <= 1) {
        this.openChest(chest, now);
      } else {
        this.pendingChestTargetId = chest.id;
        this.player.path = findGridPath(
          this.width,
          this.height,
          (x, y) => !this.isWalkable(x, y),
          this.player.gridX,
          this.player.gridY,
          chest.gridX,
          chest.gridY,
        );
      }
      return;
    }

    // 4. Check Ground Loot
    const item = this.items.find((it) => manhattan(it.gridX, it.gridY, worldX, worldY) <= 1);
    if (item) {
      this.player.targetId = null;
      this.tapMarker = { x: item.gridX, y: item.gridY, expiresAt: now + 900 };
      if (manhattan(this.player.gridX, this.player.gridY, item.gridX, item.gridY) <= 1) {
        this.pickupItem(item, now);
      } else {
        this.pendingLootTargetId = item.id;
        this.player.path = findGridPath(
          this.width,
          this.height,
          (x, y) => !this.isWalkable(x, y),
          this.player.gridX,
          this.player.gridY,
          item.gridX,
          item.gridY,
        );
      }
      return;
    }

    // 5. Walk to clicked arena tile
    if (this.isWalkable(worldX, worldY)) {
      this.player.targetId = null;
      this.tapMarker = { x: worldX, y: worldY, expiresAt: now + 900 };
      this.player.path = findGridPath(
        this.width,
        this.height,
        (x, y) => !this.isWalkable(x, y),
        this.player.gridX,
        this.player.gridY,
        worldX,
        worldY,
      );
    }
  }

  private openNpcChoicePopup(npc: CharacterActor, now: number): void {
    const lines = this.currentStageDef.npc.lines;
    const idx = (npc.talkIndex ?? 0) % lines.length;
    const turn = lines[idx];
    npc.talkIndex = idx + 1;

    const speaker = this.lang === 'ko' ? turn.speakerKo : turn.speakerEn;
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
          titleEn: isLast ? 'Complete Dialogue' : 'Next Dialogue',
          titleKo: isLast ? '대화 마치기' : '다음 대사',
          descEn: isLast ? 'Finish and enter battle.' : 'Read next story line.',
          descKo: isLast ? '스토리 대화를 마치고 전투를 계속합니다.' : '다음 스토리 대사를 읽습니다.',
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
          titleEn: 'Return to Battle',
          titleKo: '전투 계속하기',
          descEn: 'Close conversation and resume combat.',
          descKo: '대화를 마치고 전투를 계속합니다.',
          recommended: true,
        },
      ],
    };
    void speaker;
    this.emitHud();
  }

  private openChest(chest: ChestEntity, now: number): void {
    if (chest.opened) return;
    chest.opened = true;
    chest.respawnAt = null;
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
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 40);
      this.pushFloatingText(this.player.x + 8, this.player.y - 6, '+40', '#4ade80', now);
      this.audio.play('heal');
    } else if (kind === 'burger' || kind === 'cake') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 100);
      this.pushFloatingText(this.player.x + 8, this.player.y - 6, '+100', '#4ade80', now);
      this.audio.play('heal');
    } else if (kind === 'firepotion') {
      this.player.invincibleUntil = now + 15000;
      this.audio.play('firefox');
    }

    this.showToast(getLootMessage(kind, this.lang));
    this.persistSave(true);
    this.emitHud();
  }

  // =========================================================================
  // Combat, Wave Advancement, Stage Clear & Co-op Sync
  // =========================================================================

  private performAttack(attacker: CharacterActor, target: CharacterActor, now: number): void {
    if (attacker.kind === 'mob' && attacker.spawnGraceUntil && now < attacker.spawnGraceUntil) {
      return;
    }

    let cooldown =
      attacker.kind === 'mob' && attacker.mobKind
        ? MOB_PROPERTIES[attacker.mobKind].attackCooldownMs
        : 560;

    if (attacker.kind === 'player') {
      const b = this.getBlessings();
      const boost =
        b.atkSpeedBonus +
        this.relicBonuses.speedBonus +
        (now < this.tempAtkSpeedBoostUntil ? 0.18 : 0);
      cooldown = Math.max(240, Math.round(cooldown / (1 + boost)));
    }

    if (now - attacker.lastAttackTime < cooldown) return;

    attacker.lastAttackTime = now;
    attacker.orientation = orientationFromDelta(
      target.gridX - attacker.gridX,
      target.gridY - attacker.gridY,
      attacker.orientation,
    );
    attacker.animState = 'atk';
    attacker.animFrame = 0;
    attacker.animTimer = 0;

    if (target.kind === 'player' && target.invincibleUntil > now) {
      this.pushFloatingText(target.x + 8, target.y - 6, 'IMMUNE', '#fb923c', now);
      return;
    }

    const bonusAtk = attacker.kind === 'player' ? this.relicBonuses.atkBonus : 0;
    let dmg = calcDamage(attacker.weaponLevel, target.armorLevel, bonusAtk);
    if (target.kind === 'player') {
      const totalDr = Math.min(60, this.getBlessings().dmgReductionPct + this.relicBonuses.defBonusPct);
      if (totalDr > 0) {
        dmg = Math.max(1, Math.round(dmg * (1 - totalDr / 100)));
      }
    }

    target.hp = Math.max(0, target.hp - dmg);
    target.hitFlashUntil = now + 200;

    if (attacker.kind === 'player') {
      this.lastAttackAt = now;
      this.playerInCombatUntil = now + 4000;
      this.audio.play(Math.random() < 0.5 ? 'hit1' : 'hit2');
      this.pushFloatingText(target.x + 8, target.y - 6, `-${dmg}`, '#fef08a', now);
      if (target.kind === 'mob') {
        if (!target.targetId) target.targetId = attacker.id;
        if (target.mobSlotKey) {
          this.coop.broadcastAttack(target.mobSlotKey, dmg, this.player.name);
        }
      }
    } else if (target.kind === 'player') {
      this.playerInCombatUntil = now + 4000;
      this.save.totalDamageTaken += dmg;
      this.save.hp = target.hp;
      this.audio.play('hurt');
      this.pushFloatingText(target.x + 8, target.y - 6, `-${dmg}`, '#f87171', now);
    }

    if (target.hp <= 0) {
      this.handleDeath(target, attacker.kind === 'player', now);
    }
  }

  private handleDeath(victim: CharacterActor, killedByLocalPlayer: boolean, now: number): void {
    victim.isDead = true;
    victim.targetId = null;
    victim.path = [];
    victim.isDyingAnim = true;
    victim.dyingAnimTimer = 0;

    if (victim.kind === 'player') {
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
      }

      // Drop loot only if stage is not on its final mob
      const aliveRemaining = this.mobs.filter((m) => !m.isDead).length;
      if (aliveRemaining > 0) {
        const props = MOB_PROPERTIES[mobKind];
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

      if (aliveRemaining === 0 && !this.stageCleared) {
        const nextWave = this.currentWaveIndex + 1;
        if (nextWave < this.currentStageDef.waves.length) {
          this.spawnWave(nextWave);
          this.showToast(
            this.lang === 'ko'
              ? `웨이브 ${nextWave + 1}/${this.currentStageDef.waves.length} 시작!`
              : `Wave ${nextWave + 1}/${this.currentStageDef.waves.length}!`,
          );
          if (killedByLocalPlayer && this.save.totalKills > 0 && this.save.totalKills % 5 === 0 && !this.activeChoice) {
            this.openBlessingChoice();
          }
        } else {
          this.completeStage(now);
        }
      } else if (killedByLocalPlayer && this.save.totalKills > 0 && this.save.totalKills % 5 === 0 && !this.activeChoice) {
        this.openBlessingChoice();
      }
      this.persistSave(true);
    }
  }

  private completeStage(now: number): void {
    if (this.stageCleared) return;
    this.stageCleared = true;
    const stage = this.currentStageDef;
    const ep = stage.episode;

    const nextStageEp = ep === 0 ? 4 : ep < 40 ? ep + 1 : null;
    if (!this.save.clearedStages.includes(ep)) {
      this.save.clearedStages.push(ep);
    }
    if (nextStageEp !== null) {
      this.save.highestUnlockedStage = Math.max(this.save.highestUnlockedStage, nextStageEp);
    }

    // Upgrade gear to at least chapter recommended tier upon clearing stage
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

    // Unlock past Chronicle (EP 1~3) when clearing EP 4, EP 5, or EP 6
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
    this.player.hp = this.player.maxHp;
    this.save.hp = this.player.hp;

    this.activeChoice = null;
    this.bossCutin = null;
    this.stageClearBanner = {
      episode: ep,
      titleKo: getStageTitle(ep, true),
      titleEn: getStageTitle(ep, false),
      victoryMentKo: stage.victoryMentKo,
      victoryMentEn: stage.victoryMentEn,
      portraitUrl: stage.victoryPortraitUrl,
      relicUnlocked: unlockedRelic,
      chronicleUnlocked,
      nextStage: nextStageEp,
      coopAllies: this.peers.size,
    };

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
        x: Number(this.player.x.toFixed(1)),
        y: Number(this.player.y.toFixed(1)),
        orientation: this.player.orientation,
        animState: this.player.animState,
        armor: this.save.armor,
        weapon: this.save.weapon,
        hp: this.player.hp,
        maxHp: this.player.maxHp,
      },
      force,
    );
  }

  private handlePeerState(state: CoopPeerState): void {
    const now = Date.now();
    let actor = this.peers.get(state.peerId);
    if (!actor) {
      actor = {
        id: `peer-${state.peerId}`,
        kind: 'peer',
        peerId: state.peerId,
        name: state.name,
        spriteId: state.armor || 'clotharmor',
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
      // Reply immediately so the newly arrived peer sees us too
      this.broadcastSelfState(true);
    } else {
      actor.name = state.name;
      actor.spriteId = state.armor || actor.spriteId;
      actor.weaponId = state.weapon || actor.weaponId;
      actor.targetX = state.x;
      actor.targetY = state.y;
      actor.orientation = state.orientation;
      actor.animState = state.animState;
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

    const mob = this.mobs.find((m) => !m.isDead && m.mobSlotKey === mobSlotKey);
    if (!mob) return;
    const clampedDmg = Math.max(1, Math.min(damage, mob.maxHp));
    mob.hp = Math.max(0, mob.hp - clampedDmg);
    mob.hitFlashUntil = now + 180;
    this.pushFloatingText(mob.x + 8, mob.y - 6, `-${clampedDmg}`, '#38bdf8', now);
    if (mob.hp <= 0) {
      this.handleDeath(mob, false, now);
    }
  }

  private handlePeerWave(peerId: string, text: string): void {
    const peer = this.peers.get(peerId);
    if (!peer) return;
    this.pushBubble(peer.id, text, Date.now(), 3200);
  }

  private handlePeerLeave(peerId: string): void {
    this.peers.delete(peerId);
  }

  // =========================================================================
  // Main Loop & Update
  // =========================================================================

  private loop = (nowMs: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    const now = Date.now();
    if (this.started && !this.activeChoice && !this.stageClearBanner) {
      this.update(dt, now);
    } else {
      this.updateAnimations(dt);
    }
    this.render(now);

    this.hudSyncAccumulator += dt;
    if (this.hudSyncAccumulator >= 0.12) {
      this.hudSyncAccumulator = 0;
      this.emitHud();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number, now: number): void {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt * 1000;
      if (this.toastTimer <= 0) this.toastMessage = null;
    }
    if (this.bossCutinTimer > 0) {
      this.bossCutinTimer -= dt * 1000;
      if (this.bossCutinTimer <= 0) this.bossCutin = null;
    }

    this.items = this.items.filter((it) => it.expiresAt === null || it.expiresAt > now);
    this.floatingTexts = this.floatingTexts.filter((ft) => now - ft.createdAt < ft.duration);
    this.bubbles = this.bubbles.filter((b) => now - b.createdAt < b.duration);

    if (!this.player.isDead) {
      this.updatePlayerMovement(dt, now);
      this.runAutoCombatProximity(now);

      if (now > this.playerInCombatUntil && this.player.hp < this.player.maxHp && now - this.lastRegenAt >= 1800) {
        this.lastRegenAt = now;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 6);
        this.save.hp = this.player.hp;
      }
    }

    this.updateMobs(dt, now);
    this.updatePeers(dt, now);
    this.updateAnimations(dt);

    // Co-op heartbeat every 2.5s + continuous broadcast when moving
    if (now - this.lastCoopHeartbeatAt >= 2500) {
      this.lastCoopHeartbeatAt = now;
      this.broadcastSelfState(true);
    } else if (this.player.animState === 'walk' || this.player.animState === 'atk') {
      this.broadcastSelfState(false);
    }

    // Center camera around player / arena
    const targetCamX = this.player.x / TILE_SIZE + 0.5 - this.viewportW / (2 * TILE_SIZE * this.zoom);
    const targetCamY = this.player.y / TILE_SIZE + 0.5 - this.viewportH / (2 * TILE_SIZE * this.zoom);
    const maxCamX = Math.max(0, this.width - this.viewportW / (TILE_SIZE * this.zoom));
    const maxCamY = Math.max(0, this.height - this.viewportH / (TILE_SIZE * this.zoom));
    const clampedX = Math.max(0, Math.min(maxCamX, targetCamX));
    const clampedY = Math.max(0, Math.min(maxCamY, targetCamY));
    const lerp = 1 - Math.exp(-10 * dt);
    this.cameraX += (clampedX - this.cameraX) * lerp;
    this.cameraY += (clampedY - this.cameraY) * lerp;

    if (now - this.lastSaveAt > 5000) {
      this.persistSave(false);
    }
  }

  private runAutoCombatProximity(now: number): void {
    const adjChest = this.chests.find(
      (c) => !c.opened && manhattan(c.gridX, c.gridY, this.player.gridX, this.player.gridY) <= 1,
    );
    if (adjChest) {
      this.openChest(adjChest, now);
      return;
    }

    let targetMob: CharacterActor | null = null;
    if (this.player.targetId) {
      const existing = this.mobs.find((m) => m.id === this.player.targetId && !m.isDead);
      if (existing && manhattan(existing.gridX, existing.gridY, this.player.gridX, this.player.gridY) <= 1) {
        targetMob = existing;
      }
    }
    if (!targetMob) {
      targetMob =
        this.mobs.find(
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
    const storyNpc = this.npcs.find((n) => n.isStoryNpc && !n.storyNpcTalked);
    if (storyNpc) {
      return {
        en: `Talk to ${this.currentStageDef.npc.nameEn} (!)`,
        ko: `${this.currentStageDef.npc.nameKo}(!)에게 스토리 듣기`,
        goalX: storyNpc.gridX,
        goalY: storyNpc.gridY,
      };
    }

    const unopenedChest = this.chests.find((c) => !c.opened);
    if (unopenedChest) {
      return {
        en: 'Open Supply Chest',
        ko: '보급 상자 열기',
        goalX: unopenedChest.gridX,
        goalY: unopenedChest.gridY,
      };
    }

    const aliveMobs = this.mobs.filter((m) => !m.isDead);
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

    return {
      en: getStageTitle(this.currentStageDef.episode, false),
      ko: getStageTitle(this.currentStageDef.episode, true),
      goalX: this.player.gridX,
      goalY: this.player.gridY,
    };
  }

  private runAutoPlayAI(now: number): void {
    if (!this.autoPlay) return;

    if (this.player.gridX !== this.lastAutoPos.x || this.player.gridY !== this.lastAutoPos.y) {
      this.lastAutoPos = { x: this.player.gridX, y: this.player.gridY, since: now };
    } else if (now - this.lastAutoPos.since > 2000 && now - this.lastAttackAt > 1400) {
      this.player.path = [];
      this.player.targetId = null;
      this.lastAutoPos.since = now;
    }

    if (this.player.path.length > 0 || now - this.lastAutoThinkAt < 300) return;
    this.lastAutoThinkAt = now;

    // 1. Talk to Required Story NPC `!` first if not yet talked
    const storyNpc = this.npcs.find((n) => n.isStoryNpc && !n.storyNpcTalked);
    if (storyNpc) {
      const d = manhattan(storyNpc.gridX, storyNpc.gridY, this.player.gridX, this.player.gridY);
      if (d <= 2) {
        this.openNpcChoicePopup(storyNpc, now);
        return;
      }
      const path = findGridPath(
        this.width,
        this.height,
        (x, y) => !this.isWalkable(x, y),
        this.player.gridX,
        this.player.gridY,
        storyNpc.gridX,
        storyNpc.gridY,
        240,
      );
      if (path.length > 0) {
        this.pendingNpcTargetId = storyNpc.id;
        this.player.path = path;
        return;
      }
    }

    // 2. Pick up ground items
    const sortedItems = [...this.items].sort(
      (a, b) =>
        manhattan(a.gridX, a.gridY, this.player.gridX, this.player.gridY) -
        manhattan(b.gridX, b.gridY, this.player.gridX, this.player.gridY),
    );
    if (sortedItems.length > 0) {
      const it = sortedItems[0];
      if (manhattan(it.gridX, it.gridY, this.player.gridX, this.player.gridY) <= 1) {
        this.pickupItem(it, now);
        return;
      }
      const path = findGridPath(
        this.width,
        this.height,
        (x, y) => !this.isWalkable(x, y),
        this.player.gridX,
        this.player.gridY,
        it.gridX,
        it.gridY,
        240,
      );
      if (path.length > 0) {
        this.pendingLootTargetId = it.id;
        this.player.path = path;
        return;
      }
    }

    // 3. Open chest if available
    const chest = this.chests.find((c) => !c.opened);
    if (chest) {
      if (manhattan(chest.gridX, chest.gridY, this.player.gridX, this.player.gridY) <= 1) {
        this.openChest(chest, now);
        return;
      }
      const path = findGridPath(
        this.width,
        this.height,
        (x, y) => !this.isWalkable(x, y),
        this.player.gridX,
        this.player.gridY,
        chest.gridX,
        chest.gridY,
        240,
      );
      if (path.length > 0) {
        this.pendingChestTargetId = chest.id;
        this.player.path = path;
        return;
      }
    }

    // 4. Attack nearest alive mob in wave
    const aliveMobs = this.mobs
      .filter((m) => !m.isDead)
      .sort(
        (a, b) =>
          manhattan(a.gridX, a.gridY, this.player.gridX, this.player.gridY) -
          manhattan(b.gridX, b.gridY, this.player.gridX, this.player.gridY),
      );
    for (const mob of aliveMobs) {
      const d = manhattan(mob.gridX, mob.gridY, this.player.gridX, this.player.gridY);
      if (d <= 1) {
        this.player.targetId = mob.id;
        this.performAttack(this.player, mob, now);
        return;
      }
      const path = findGridPath(
        this.width,
        this.height,
        (x, y) => !this.isWalkable(x, y),
        this.player.gridX,
        this.player.gridY,
        mob.gridX,
        mob.gridY,
        280,
      );
      if (path.length > 0) {
        this.player.targetId = mob.id;
        this.player.path = path;
        return;
      }
    }
  }

  private centerCameraImmediate(): void {
    const maxCamX = Math.max(0, this.width - this.viewportW / (TILE_SIZE * this.zoom));
    const maxCamY = Math.max(0, this.height - this.viewportH / (TILE_SIZE * this.zoom));
    this.cameraX = Math.max(
      0,
      Math.min(maxCamX, this.player.x / TILE_SIZE + 0.5 - this.viewportW / (2 * TILE_SIZE * this.zoom)),
    );
    this.cameraY = Math.max(
      0,
      Math.min(maxCamY, this.player.y / TILE_SIZE + 0.5 - this.viewportH / (2 * TILE_SIZE * this.zoom)),
    );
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
    const speedPx = 5.6 * speedBonus * TILE_SIZE;

    if (mag > 0.15) {
      const nx = ix / Math.max(1, mag);
      const ny = iy / Math.max(1, mag);
      this.moveActorContinuous(this.player, nx * speedPx * dt, ny * speedPx * dt);
      this.player.orientation = orientationFromDelta(nx, ny, this.player.orientation);
      if (this.player.animState !== 'atk') {
        this.player.animState = 'walk';
      }
      this.autoPickupAtPlayer(now);
      return;
    }

    if (this.autoPlay) {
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
        this.player.orientation = orientationFromDelta(dx, dy, this.player.orientation);
      }
      if (this.player.animState !== 'atk') {
        this.player.animState = 'walk';
      }
    } else {
      if (this.player.animState === 'walk') {
        this.player.animState = 'idle';
      }
      if (this.pendingNpcTargetId) {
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
        const targetMob = this.mobs.find((m) => m.id === this.player.targetId && !m.isDead);
        if (targetMob) {
          const dist = manhattan(targetMob.gridX, targetMob.gridY, this.player.gridX, this.player.gridY);
          if (dist <= 1) {
            this.performAttack(this.player, targetMob, now);
          } else {
            this.player.path = findGridPath(
              this.width,
              this.height,
              (x, y) => !this.isWalkable(x, y),
              this.player.gridX,
              this.player.gridY,
              targetMob.gridX,
              targetMob.gridY,
              240,
            );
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

  private autoPickupAtPlayer(now: number): void {
    const item = this.items.find((it) => it.gridX === this.player.gridX && it.gridY === this.player.gridY);
    if (item) {
      this.pickupItem(item, now);
    }
  }

  private updateMobs(dt: number, now: number): void {
    const px = this.player.gridX;
    const py = this.player.gridY;

    for (const mob of this.mobs) {
      if (mob.isDead) continue;

      const props = MOB_PROPERTIES[mob.mobKind || 'rat'];
      const distPlayer = manhattan(mob.gridX, mob.gridY, px, py);
      const aggroRange = mob.aggroRange || 6;

      if (!mob.targetId && !this.player.isDead && distPlayer <= aggroRange) {
        mob.targetId = this.player.id;
      }

      if (mob.targetId === this.player.id && !this.player.isDead) {
        if (distPlayer <= 1) {
          mob.path = [];
          this.performAttack(mob, this.player, now);
          continue;
        } else if (distPlayer <= 16) {
          this.stepActorToward(mob, px, py, props.moveSpeedTilesPerSec, dt);
          continue;
        } else {
          mob.targetId = null;
          mob.path = [];
        }
      }

      if (mob.path.length > 0) {
        this.followGridPath(mob, props.moveSpeedTilesPerSec * 0.65, dt);
      } else if (mob.animState === 'walk') {
        mob.animState = 'idle';
      }
    }
  }

  private updatePeers(dt: number, now: number): void {
    for (const [pid, peer] of this.peers.entries()) {
      if (peer.lastSeenAt && now - peer.lastSeenAt > 12_000) {
        this.peers.delete(pid);
        continue;
      }
      if (peer.targetX !== undefined && peer.targetY !== undefined) {
        const dx = peer.targetX - peer.x;
        const dy = peer.targetY - peer.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.5) {
          const lerp = Math.min(1, 12 * dt);
          peer.x += dx * lerp;
          peer.y += dy * lerp;
          peer.gridX = Math.round(peer.x / TILE_SIZE);
          peer.gridY = Math.round(peer.y / TILE_SIZE);
        }
      }
    }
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
      actor.orientation = orientationFromDelta(dx, dy, actor.orientation);
    }
    if (actor.animState !== 'atk') {
      actor.animState = 'walk';
    }
  }

  private updateAnimations(dt: number): void {
    const allActors = [this.player, ...Array.from(this.peers.values()), ...this.npcs, ...this.mobs];
    for (const actor of allActors) {
      if (actor.isDead && !actor.isDyingAnim) continue;
      if (actor.isDyingAnim) {
        actor.dyingAnimTimer = (actor.dyingAnimTimer || 0) + dt * 1000;
        if (actor.dyingAnimTimer >= 600) {
          actor.isDyingAnim = false;
        }
        continue;
      }

      const spriteMeta = this.assets.sprites[actor.spriteId];
      if (!spriteMeta) continue;
      const animName = this.getAnimName(actor);
      const animMeta = spriteMeta.animations[animName] || spriteMeta.animations.idle_down;
      if (!animMeta) continue;

      const speedMs = actor.animState === 'atk' ? 70 : actor.animState === 'walk' ? 120 : 280;
      actor.animTimer += dt * 1000;
      if (actor.animTimer >= speedMs) {
        actor.animTimer = 0;
        actor.animFrame += 1;
        if (actor.animFrame >= animMeta.length) {
          actor.animFrame = 0;
          if (actor.animState === 'atk') {
            actor.animState = 'idle';
          }
        }
      }
    }
  }

  private getAnimName(actor: CharacterActor): string {
    const dir = actor.orientation === 'left' ? 'right' : actor.orientation;
    const prefix = actor.animState;
    const candidate = `${prefix}_${dir}`;
    const spriteMeta = this.assets.sprites[actor.spriteId];
    if (spriteMeta?.animations[candidate]) return candidate;
    if (spriteMeta?.animations[`idle_${dir}`]) return `idle_${dir}`;
    return 'idle_down';
  }

  // =========================================================================
  // Pixel Canvas Renderer (World Tiles + Actors + `!` Marker + Co-op Peers)
  // =========================================================================

  private render(now: number): void {
    if (!this.ctx || !this.canvas) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = '#0c0e14';
    ctx.fillRect(0, 0, this.viewportW, this.viewportH);

    const tilePx = TILE_SIZE * this.zoom;
    const camPxX = Math.floor(this.cameraX * tilePx);
    const camPxY = Math.floor(this.cameraY * tilePx);

    const minX = Math.max(0, Math.floor(this.cameraX) - 1);
    const minY = Math.max(0, Math.floor(this.cameraY) - 1);
    const maxX = Math.min(this.width - 1, Math.ceil(this.cameraX + this.viewportW / tilePx) + 1);
    const maxY = Math.min(this.height - 1, Math.ceil(this.cameraY + this.viewportH / tilePx) + 1);

    const tilesheet = this.assets.tilesheet;
    const tilesetCols = Math.max(1, Math.floor(tilesheet.width / TILE_SIZE));
    const wc = this.assets.worldClient;

    ctx.save();
    ctx.translate(-camPxX, -camPxY);

    const highDraws: Array<{ tileId: number; gx: number; gy: number }> = [];

    for (let gy = minY; gy <= maxY; gy++) {
      for (let gx = minX; gx <= maxX; gx++) {
        const cellIdx = gy * this.width + gx;
        const raw = wc.data[cellIdx];
        if (raw === undefined || raw === null) continue;

        const drawOne = (tid: number) => {
          let tileId = tid - 1;
          if (tileId < 0) return;

          if (this.highSet.has(tid)) {
            highDraws.push({ tileId, gx, gy });
            return;
          }

          const animDef = wc.animated[String(tid)];
          if (animDef && animDef.l > 1) {
            const delay = animDef.d || 100;
            const offset = Math.floor(now / delay) % animDef.l;
            tileId += offset;
          }

          const sx = (tileId % tilesetCols) * TILE_SIZE;
          const sy = Math.floor(tileId / tilesetCols) * TILE_SIZE;
          ctx.drawImage(
            tilesheet,
            sx,
            sy,
            TILE_SIZE,
            TILE_SIZE,
            gx * tilePx,
            gy * tilePx,
            Math.ceil(tilePx),
            Math.ceil(tilePx),
          );
        };

        if (Array.isArray(raw)) {
          for (const t of raw) drawOne(t);
        } else if (typeof raw === 'number' && raw > 0) {
          drawOne(raw);
        }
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

    for (const chest of this.chests) {
      if (chest.opened) continue;
      const chestImg = this.assets.images.get('chest');
      if (chestImg) {
        ctx.drawImage(chestImg, 0, 0, 16, 16, chest.gridX * tilePx, chest.gridY * tilePx, tilePx, tilePx);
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
      const dx = item.gridX * tilePx + ox;
      const dy = item.gridY * tilePx + oy;
      if (itemImg) {
        ctx.drawImage(itemImg, 0, 0, w, h, dx, dy, w * this.zoom, h * this.zoom);
      }
      if (sparksImg) {
        ctx.drawImage(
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

    const visibleActors: CharacterActor[] = [
      this.player,
      ...Array.from(this.peers.values()),
      ...this.npcs,
      ...this.mobs,
    ].filter((a) => !(a.isDead && !a.isDyingAnim));

    visibleActors.sort((a, b2) => a.y - b2.y);

    const shadowImg = this.assets.images.get('shadow16');
    const deathImg = this.assets.images.get('death');
    const questMarkImg = this.assets.images.get('npc-quest-mark');
    const questDoneImg = this.assets.images.get('npc-quest-done');

    for (const actor of visibleActors) {
      const px = actor.x * this.zoom;
      const py = actor.y * this.zoom;

      if (actor.isDyingAnim && deathImg) {
        const df = Math.min(5, Math.floor((actor.dyingAnimTimer || 0) / 100));
        ctx.drawImage(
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
        continue;
      }

      const meta = this.assets.sprites[actor.spriteId];
      const img = this.assets.images.get(actor.spriteId);
      if (!meta || !img) continue;

      const animName = this.getAnimName(actor);
      const anim = meta.animations[animName] || meta.animations.idle_down;
      if (!anim) continue;

      const frameIdx = actor.animFrame % Math.max(1, anim.length);
      const sx = frameIdx * meta.width;
      const sy = anim.row * meta.height;
      const ox = (meta.offset_x || 0) * this.zoom;
      const oy = (meta.offset_y || 0) * this.zoom;

      ctx.save();
      if (actor.invincibleUntil > now && Math.floor(now / 90) % 2 === 0) {
        ctx.globalAlpha = 0.75;
      }

      if (actor.orientation === 'left') {
        ctx.translate(px + tilePx, py);
        ctx.scale(-1, 1);
      } else {
        ctx.translate(px, py);
      }

      if (shadowImg) {
        ctx.drawImage(shadowImg, 0, 0, 16, 16, 0, 6 * this.zoom, 16 * this.zoom, 16 * this.zoom);
      }

      if (actor.hitFlashUntil > now) {
        ctx.filter = 'brightness(2.2) saturate(1.4)';
      }

      ctx.drawImage(
        img,
        sx,
        sy,
        meta.width,
        meta.height,
        ox,
        oy,
        meta.width * this.zoom,
        meta.height * this.zoom,
      );

      if (actor.weaponId && !actor.isDead) {
        const wMeta = this.assets.sprites[actor.weaponId];
        const wImg = this.assets.images.get(actor.weaponId);
        if (wMeta && wImg) {
          const wAnim = wMeta.animations[animName] || wMeta.animations.idle_down;
          if (wAnim) {
            const wFrame = frameIdx % Math.max(1, wAnim.length);
            ctx.drawImage(
              wImg,
              wFrame * wMeta.width,
              wAnim.row * wMeta.height,
              wMeta.width,
              wMeta.height,
              (wMeta.offset_x || 0) * this.zoom,
              (wMeta.offset_y || 0) * this.zoom,
              wMeta.width * this.zoom,
              wMeta.height * this.zoom,
            );
          }
        }
      }
      ctx.restore();

      if (this.player.targetId === actor.id) {
        ctx.save();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = Math.max(1.5, this.zoom * 0.9);
        ctx.beginPath();
        ctx.ellipse(px + tilePx / 2, py + tilePx * 0.85, tilePx * 0.48, tilePx * 0.24, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (actor.kind === 'mob' && (actor.hp < actor.maxHp || actor.isStageBoss || this.player.targetId === actor.id)) {
        const bw = actor.isStageBoss ? tilePx * 2.3 : tilePx * 1.25;
        const bh = Math.max(3, Math.round(2.5 * this.zoom));
        const bx = px + tilePx / 2 - bw / 2;
        const by = py + oy - bh - 3;
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = actor.isStageBoss ? '#f59e0b' : '#ef4444';
        ctx.fillRect(bx, by, bw * Math.max(0, actor.hp / actor.maxHp), bh);
      }

      // Draw Nameplates
      if (actor.kind !== 'mob' || actor.isStageBoss) {
        ctx.save();
        const fontSize = Math.max(10, Math.round(6.5 * this.zoom));
        ctx.font = `700 ${fontSize}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        const labelX = px + tilePx / 2;
        const labelY = py + oy - (actor.isStageBoss ? 10 : 6);
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.strokeText(actor.name, labelX, labelY);
        ctx.fillStyle =
          actor.kind === 'player'
            ? '#fcda5c'
            : actor.kind === 'peer'
              ? '#67e8f9'
              : actor.isStageBoss
                ? '#f87171'
                : '#a7f3d0';
        ctx.fillText(actor.name, labelX, labelY);
        ctx.restore();
      }

      // Required Story NPC `!` Overhead Marker (animated 2-frame pixel art)
      if (actor.kind === 'npc' && actor.isStoryNpc) {
        const markY = py + oy - 14 * this.zoom - Math.round(Math.sin(now / 260) * 2 * this.zoom);
        if (!actor.storyNpcTalked && questMarkImg) {
          const mf = Math.floor(now / 360) % 2;
          ctx.drawImage(
            questMarkImg,
            mf * 16,
            0,
            16,
            16,
            px + tilePx / 2 - 8 * this.zoom,
            markY - 12 * this.zoom,
            16 * this.zoom,
            16 * this.zoom,
          );
        } else if (actor.storyNpcTalked && questDoneImg) {
          ctx.drawImage(
            questDoneImg,
            0,
            0,
            16,
            16,
            px + tilePx / 2 - 7 * this.zoom,
            markY - 10 * this.zoom,
            14 * this.zoom,
            14 * this.zoom,
          );
        }
      }
    }

    for (const h of highDraws) {
      const sx = (h.tileId % tilesetCols) * TILE_SIZE;
      const sy = Math.floor(h.tileId / tilesetCols) * TILE_SIZE;
      ctx.drawImage(
        tilesheet,
        sx,
        sy,
        TILE_SIZE,
        TILE_SIZE,
        h.gx * tilePx,
        h.gy * tilePx,
        Math.ceil(tilePx),
        Math.ceil(tilePx),
      );
    }

    for (const ft of this.floatingTexts) {
      const progress = (now - ft.createdAt) / ft.duration;
      const alpha = Math.max(0, 1 - progress);
      const fy = (ft.y - progress * 14) * this.zoom;
      const fx = ft.x * this.zoom;
      ctx.save();
      ctx.globalAlpha = alpha;
      const fontSize = Math.max(12, Math.round(7.5 * this.zoom));
      ctx.font = `800 ${fontSize}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#111827';
      ctx.strokeText(ft.text, fx, fy);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, fx, fy);
      ctx.restore();
    }

    for (const b2 of this.bubbles) {
      const owner =
        b2.entityId === this.player.id
          ? this.player
          : Array.from(this.peers.values()).find((x) => x.id === b2.entityId) ||
            this.npcs.find((x) => x.id === b2.entityId);
      if (!owner) continue;
      const cleanText = b2.text.replace(/<[^>]+>/g, '');
      const bx = owner.x * this.zoom + tilePx / 2;
      const by = owner.y * this.zoom - 24 * this.zoom;
      ctx.save();
      const fontSize = Math.max(11, Math.round(6.5 * this.zoom));
      ctx.font = `600 ${fontSize}px ui-monospace, monospace`;
      const metrics = ctx.measureText(cleanText);
      const padX = 8;
      const maxW = Math.min(260, metrics.width + padX * 2);
      const textToDraw =
        metrics.width + padX * 2 > 260 ? `${cleanText.slice(0, 34)}...` : cleanText;
      const boxH = fontSize + 10;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
      ctx.lineWidth = 1;
      ctx.fillRect(bx - maxW / 2, by - boxH, maxW, boxH);
      ctx.strokeRect(bx - maxW / 2, by - boxH, maxW, boxH);
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(textToDraw, bx, by - boxH / 2);
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }

  private pushFloatingText(x: number, y: number, text: string, color: string, now: number): void {
    this.floatingTexts.push({
      id: this.nextId('ft'),
      x,
      y,
      text,
      color,
      createdAt: now,
      duration: 850,
    });
  }

  private pushBubble(entityId: string, text: string, now: number, duration = 3500, isHtml = false): void {
    this.bubbles = this.bubbles.filter((b) => b.entityId !== entityId);
    this.bubbles.push({ entityId, text, isHtml, createdAt: now, duration });
  }

  private showToast(msg: string): void {
    this.toastMessage = msg;
    this.toastTimer = 2800;
  }

  private persistSave(force: boolean): void {
    const now = Date.now();
    if (!force && now - this.lastSaveAt < 4500) return;
    this.lastSaveAt = now;
    this.save.hp = this.player.hp;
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

    const nearMob = this.mobs.find(
      (m) => !m.isDead && manhattan(m.gridX, m.gridY, this.player.gridX, this.player.gridY) <= 4,
    );
    if (nearMob) return { kind: 'attack', name: nearMob.name };

    return { kind: null, name: null };
  }

  public getHudSnapshot(): HudSnapshot {
    const nearby = this.computeNearbyInteract();
    const now = Date.now();
    const stage = this.currentStageDef;
    const aliveBoss = this.mobs.find((m) => !m.isDead && m.isStageBoss);
    const obj = this.getStageObjective();
    const peersArr = Array.from(this.peers.values());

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
      invincibleRemainingMs: Math.max(0, this.player.invincibleUntil - now),
      isDead: this.player.isDead,
      totalKills: this.save.totalKills,
      totalDamageTaken: this.save.totalDamageTaken,
      totalRevives: this.save.totalRevives,
      nearbyInteractKind: nearby.kind,
      nearbyTargetName: nearby.name,
      zoom: this.zoom,
      hasSave:
        this.hasSaveOnBoot ||
        this.save.clearedStages.length > 0 ||
        this.save.collectedRelics.length > 0 ||
        this.save.totalKills > 0,
      toastMessage: this.toastMessage,
      activeChoice: this.activeChoice,
      blessingLevel: this.save.blessingLevel || 0,
      nextBlessingKills: 5 - (this.save.totalKills % 5),
      autoObjective: { en: obj.en, ko: obj.ko },
      currentStage: stage.episode,
      currentChapter: stage.chapter,
      stageTitleKo: getStageTitle(stage.episode, true),
      stageTitleEn: getStageTitle(stage.episode, false),
      stageType: stage.stageType,
      waveIndex: this.currentWaveIndex + 1,
      waveTotal: stage.waves.length,
      mobsRemaining: this.mobs.filter((m) => !m.isDead).length,
      mobsTotal: this.currentWaveTotalMobs,
      storyNpcTalked: this.storyNpcTalked,
      storyNpcName: this.lang === 'ko' ? stage.npc.nameKo : stage.npc.nameEn,
      activeBoss: aliveBoss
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
      clearedStages: [...this.save.clearedStages],
      unlockedChronicles: [...this.save.unlockedChronicles],
      highestUnlockedStage: this.save.highestUnlockedStage,
      coopCount: peersArr.length + 1,
      coopTransport: this.coopTransport,
      coopPeerNames: peersArr.map((p) => p.name),
    };
  }

  public getDebugSnapshot() {
    const obj = this.getStageObjective();
    return {
      started: this.started,
      autoPlay: this.autoPlay,
      currentStage: this.currentStageDef.episode,
      currentChapter: this.currentStageDef.chapter,
      waveIndex: this.currentWaveIndex + 1,
      waveTotal: this.currentStageDef.waves.length,
      storyNpcTalked: this.storyNpcTalked,
      stageCleared: this.stageCleared,
      arenaWalkableCount: this.arenaWalkableTiles.length,
      autoObjective: { en: obj.en, ko: obj.ko, goalX: obj.goalX, goalY: obj.goalY },
      activeChoice: this.activeChoice ? { id: this.activeChoice.id, kind: this.activeChoice.kind } : null,
      player: {
        x: this.player.gridX,
        y: this.player.gridY,
        hp: this.player.hp,
        maxHp: this.player.maxHp,
        weapon: this.player.weaponId,
        armor: this.player.spriteId,
      },
      zone: this.lastZone,
      zoom: this.zoom,
      coopCount: this.peers.size + 1,
      coopTransport: this.coopTransport,
      peers: Array.from(this.peers.values()).map((p) => ({ id: p.peerId, name: p.name, x: p.gridX, y: p.gridY })),
      mobs: this.mobs.map((m) => ({
        id: m.id,
        slot: m.mobSlotKey,
        name: m.name,
        hp: m.hp,
        dead: m.isDead,
        x: m.gridX,
        y: m.gridY,
      })),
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
    };
  }

  private emitHud(): void {
    this.onHudUpdate(this.getHudSnapshot());
  }
}
