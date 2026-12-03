import type { LoadedQuestAssets } from './assets';
import { QuestAudioManager } from './audio';
import {
  ACHIEVEMENTS,
  ARMOR_RANKS,
  BOT_DEFINITIONS,
  BOT_GREETINGS,
  ENTITY_ID_TO_ITEM,
  ITEM_LABELS,
  MOB_LABELS,
  MOB_PROPERTIES,
  NPC_DIALOGUES,
  NPC_LABELS,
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
import type {
  ArmorKind,
  CharacterActor,
  ChestEntity,
  FloatingText,
  GroundItem,
  HudSnapshot,
  ItemKind,
  MobKind,
  NpcKind,
  Orientation,
  QuestLang,
  QuestSaveData,
  SpeechBubble,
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
  private doorMap = new Map<number, { tx: number; ty: number; orientation: Orientation; portal: boolean }>();

  private player: CharacterActor;
  private mobs: CharacterActor[] = [];
  private npcs: CharacterActor[] = [];
  private bots: CharacterActor[] = [];
  private items: GroundItem[] = [];
  private chests: ChestEntity[] = [];
  private floatingTexts: FloatingText[] = [];
  private bubbles: SpeechBubble[] = [];

  private save: QuestSaveData;
  private hasSaveOnBoot = false;
  private started = false;
  private bossDefeatedBanner = false;
  private toastMessage: string | null = null;
  private toastTimer = 0;
  private achievementToast: (typeof ACHIEVEMENTS)[number] | null = null;
  private achievementToastTimer = 0;
  private npcDialog: { speaker: string; text: string; isHtml?: boolean } | null = null;
  private npcDialogTimer = 0;

  private zoom = 2.0;
  private cameraX = 0; // in 16px world units
  private cameraY = 0;
  private viewportW = 800;
  private viewportH = 600;
  private dpr = 1;

  // Input state
  private joystickVec = { x: 0, y: 0 };
  private keysDown = new Set<string>();
  private lastAttackAt = 0;
  private lastRegenAt = 0;
  private lastSaveAt = 0;
  private lastZone: ZoneId = 'village';
  private pendingLootTargetId: string | null = null;
  private pendingChestTargetId: string | null = null;
  private pendingNpcTargetId: string | null = null;
  private tapMarker: { x: number; y: number; expiresAt: number } | null = null;
  private playerInCombatUntil = 0;
  private playerHadAttackers = false;

  private rafId: number | null = null;
  private lastFrameMs = 0;
  private hudSyncAccumulator = 0;
  private idCounter = 1;

  constructor(
    assets: LoadedQuestAssets,
    audio: QuestAudioManager,
    lang: QuestLang,
    initialZoom: number,
    onHudUpdate: (snapshot: HudSnapshot) => void,
  ) {
    this.assets = assets;
    this.audio = audio;
    this.lang = lang;
    this.zoom = Math.max(0.75, Math.min(2.25, initialZoom));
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

    for (const d of wc.doors) {
      const idx = d.y * this.width + d.x;
      const orientation: Orientation =
        d.to === 'u' ? 'up' : d.to === 'd' ? 'down' : d.to === 'l' ? 'left' : 'right';
      this.doorMap.set(idx, {
        tx: d.tx,
        ty: d.ty,
        orientation,
        portal: d.p === 1,
      });
    }

    const existingSave = loadQuestSave();
    this.hasSaveOnBoot = existingSave !== null;
    this.save = existingSave || createDefaultSave('Hero');

    const armorLevel = getArmorLevel(this.save.armor);
    const maxHp = calcMaxHp(armorLevel);
    const startX = this.isWalkable(this.save.gridX, this.save.gridY) ? this.save.gridX : 18;
    const startY = this.isWalkable(this.save.gridX, this.save.gridY) ? this.save.gridY : 211;

    this.player = {
      id: 'player',
      kind: 'player',
      name: this.save.playerName || 'Hero',
      spriteId: this.save.armor,
      weaponId: this.save.weapon,
      gridX: startX,
      gridY: startY,
      x: startX * TILE_SIZE,
      y: startY * TILE_SIZE,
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
      spawnX: startX,
      spawnY: startY,
    };

    this.initWorldEntities();
    this.initBots();
    this.lastZone = this.getZoneAt(this.player.gridX, this.player.gridY);
    this.audio.setZone(this.lastZone);
    this.centerCameraImmediate();
  }

  private nextId(prefix: string): string {
    this.idCounter += 1;
    return `${prefix}-${this.idCounter}`;
  }

  private initWorldEntities(): void {
    const ws = this.assets.worldServer;

    // 1. Static Entities (NPCs, Mobs, Static Items)
    for (const [keyStr, rawKind] of Object.entries(ws.staticEntities)) {
      const idx = parseInt(keyStr, 10);
      if (Number.isNaN(idx)) continue;
      const gx = idx % this.width;
      const gy = Math.floor(idx / this.width);

      if (rawKind in NPC_DIALOGUES) {
        const npcKind = rawKind as NpcKind;
        this.npcs.push({
          id: this.nextId(`npc-${npcKind}`),
          kind: 'npc',
          name: NPC_LABELS[npcKind][this.lang],
          spriteId: npcKind,
          npcKind,
          gridX: gx,
          gridY: gy,
          x: gx * TILE_SIZE,
          y: gy * TILE_SIZE,
          orientation: 'down',
          animState: 'idle',
          animFrame: 0,
          animTimer: Math.random() * 500,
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
          spawnX: gx,
          spawnY: gy,
          talkIndex: 0,
        });
      } else if (rawKind in MOB_PROPERTIES) {
        const mobKind = rawKind as MobKind;
        const chestAreaIdx = ws.chestAreas.findIndex(
          (ca) => gx >= ca.x && gx < ca.x + ca.w && gy >= ca.y && gy < ca.y + ca.h,
        );
        this.mobs.push(
          this.createMob(mobKind, gx, gy, undefined, chestAreaIdx >= 0 ? chestAreaIdx : undefined),
        );
      } else if (rawKind in ITEM_LABELS) {
        const itemKind = rawKind as ItemKind;
        this.items.push({
          id: this.nextId(`item-${itemKind}`),
          kind: itemKind,
          gridX: gx,
          gridY: gy,
          spawnedAt: Date.now(),
          expiresAt: null,
        });
      }
    }

    // 2. Roaming Areas
    for (const area of ws.roamingAreas) {
      if (!(area.type in MOB_PROPERTIES)) continue;
      for (let i = 0; i < area.nb; i++) {
        const pos = this.findWalkableInRect(area.x, area.y, area.width, area.height);
        if (!pos) continue;
        this.mobs.push(
          this.createMob(area.type, pos.x, pos.y, area.id, undefined, {
            x: area.x,
            y: area.y,
            w: area.width,
            h: area.height,
          }),
        );
      }
    }

    // 3. Static Chests
    for (const sc of ws.staticChests) {
      this.chests.push({
        id: this.nextId('chest'),
        gridX: sc.x,
        gridY: sc.y,
        items: sc.i,
        opened: false,
        respawnAt: null,
      });
    }
  }

  private createMob(
    mobKind: MobKind,
    gx: number,
    gy: number,
    areaId?: number,
    chestAreaIdx?: number,
    roamBounds?: { x: number; y: number; w: number; h: number },
  ): CharacterActor {
    const props = MOB_PROPERTIES[mobKind];
    return {
      id: this.nextId(`mob-${mobKind}`),
      kind: 'mob',
      name: MOB_LABELS[mobKind][this.lang],
      spriteId: mobKind,
      mobKind,
      gridX: gx,
      gridY: gy,
      x: gx * TILE_SIZE,
      y: gy * TILE_SIZE,
      orientation: 'down',
      animState: 'idle',
      animFrame: 0,
      animTimer: Math.random() * 500,
      hp: props.hp,
      maxHp: props.hp,
      armorLevel: props.armor,
      weaponLevel: props.weapon,
      lastAttackTime: 0,
      hitFlashUntil: 0,
      invincibleUntil: 0,
      targetId: null,
      path: [],
      isDead: false,
      deathTimer: 0,
      respawnAt: 0,
      spawnX: gx,
      spawnY: gy,
      areaId,
      chestAreaIdx,
      roamBounds,
      aggroRange: props.aggroRange,
    };
  }

  private initBots(): void {
    this.bots = BOT_DEFINITIONS.map((def) => {
      const pos = this.findNearestWalkable(def.spawnX, def.spawnY, 4);
      const armorLevel = getArmorLevel(def.armor);
      const maxHp = calcMaxHp(armorLevel);
      return {
        id: def.id,
        kind: 'bot',
        name: def.name,
        spriteId: def.armor,
        weaponId: def.weapon,
        gridX: pos.x,
        gridY: pos.y,
        x: pos.x * TILE_SIZE,
        y: pos.y * TILE_SIZE,
        orientation: 'down',
        animState: 'idle',
        animFrame: 0,
        animTimer: Math.random() * 400,
        hp: maxHp,
        maxHp,
        armorLevel,
        weaponLevel: getWeaponLevel(def.weapon),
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
        botState: 'roam',
        botNextThinkAt: Date.now() + randomInt(300, 1500),
        botNextGreetAt: Date.now() + randomInt(4000, 12000),
      };
    });
  }

  private findWalkableInRect(x: number, y: number, w: number, h: number): { x: number; y: number } | null {
    for (let attempt = 0; attempt < 25; attempt++) {
      const rx = randomInt(x, x + Math.max(0, w - 1));
      const ry = randomInt(y, y + Math.max(0, h - 1));
      if (this.isWalkable(rx, ry)) return { x: rx, y: ry };
    }
    for (let ry = y; ry < y + h; ry++) {
      for (let rx = x; rx < x + w; rx++) {
        if (this.isWalkable(rx, ry)) return { x: rx, y: ry };
      }
    }
    return null;
  }

  private findNearestWalkable(cx: number, cy: number, maxRadius = 6): { x: number; y: number } {
    if (this.isWalkable(cx, cy)) return { x: cx, y: cy };
    for (let r = 1; r <= maxRadius; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (this.isWalkable(nx, ny)) return { x: nx, y: ny };
        }
      }
    }
    return { x: 18, y: 211 };
  }

  public isWalkable(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return false;
    return this.collisionGrid[y * this.width + x] === 0;
  }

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

  public startGame(playerName?: string): void {
    this.audio.unlock();
    if (playerName && playerName.trim().length > 0) {
      this.player.name = playerName.trim().slice(0, 16);
      this.save.playerName = this.player.name;
    }
    this.started = true;
    this.persistSave(true);
    this.emitHud();
  }

  public resetProgress(): void {
    this.save = createDefaultSave(this.player.name || 'Hero');
    this.hasSaveOnBoot = false;
    this.bossDefeatedBanner = false;
    this.player.weaponId = this.save.weapon;
    this.player.spriteId = this.save.armor;
    this.player.armorLevel = getArmorLevel(this.save.armor);
    this.player.weaponLevel = getWeaponLevel(this.save.weapon);
    this.player.maxHp = calcMaxHp(this.player.armorLevel);
    this.player.hp = this.player.maxHp;
    this.player.gridX = this.save.gridX;
    this.player.gridY = this.save.gridY;
    this.player.x = this.player.gridX * TILE_SIZE;
    this.player.y = this.player.gridY * TILE_SIZE;
    this.player.path = [];
    this.player.targetId = null;
    this.player.isDead = false;
    this.player.invincibleUntil = 0;
    this.centerCameraImmediate();
    writeQuestSave(this.save);
    this.emitHud();
  }

  public setLanguage(lang: QuestLang): void {
    this.lang = lang;
    for (const mob of this.mobs) {
      if (mob.mobKind) mob.name = MOB_LABELS[mob.mobKind][lang];
    }
    for (const npc of this.npcs) {
      if (npc.npcKind) npc.name = NPC_LABELS[npc.npcKind][lang];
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
      // Manual joystick overrides tap-to-move path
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
    if (!this.started || this.player.isDead) return;
    this.audio.unlock();
    const now = Date.now();

    // 1. Check nearby NPC within 1 tile
    const adjNpc = this.npcs.find((n) => manhattan(n.gridX, n.gridY, this.player.gridX, this.player.gridY) <= 1);
    if (adjNpc) {
      this.talkToNpc(adjNpc, now);
      return;
    }

    // 2. Check nearby unopened chest within 1 tile
    const adjChest = this.chests.find(
      (c) => !c.opened && manhattan(c.gridX, c.gridY, this.player.gridX, this.player.gridY) <= 1,
    );
    if (adjChest) {
      this.openChest(adjChest, now);
      return;
    }

    // 3. Check item on same or adjacent tile
    const nearItem = this.items.find((it) => manhattan(it.gridX, it.gridY, this.player.gridX, this.player.gridY) <= 1);
    if (nearItem) {
      this.pickupItem(nearItem, now);
      return;
    }

    // 4. Find nearest alive mob within 4 tiles
    let targetMob: CharacterActor | null = null;
    if (this.player.targetId) {
      const curr = this.mobs.find((m) => m.id === this.player.targetId && !m.isDead);
      if (curr && manhattan(curr.gridX, curr.gridY, this.player.gridX, this.player.gridY) <= 6) {
        targetMob = curr;
      }
    }
    if (!targetMob) {
      let bestDist = 5;
      for (const m of this.mobs) {
        if (m.isDead) continue;
        const d = manhattan(m.gridX, m.gridY, this.player.gridX, this.player.gridY);
        if (d < bestDist) {
          bestDist = d;
          targetMob = m;
        }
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
    } else {
      // Visual swing even if no mob right next to player
      if (now - this.lastAttackAt > 350) {
        this.lastAttackAt = now;
        this.player.animState = 'atk';
        this.player.animFrame = 0;
        this.player.animTimer = 0;
        this.audio.play(Math.random() < 0.5 ? 'hit1' : 'hit2');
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

    // Nearby bots wave back
    const greetings = BOT_GREETINGS[this.lang];
    for (const bot of this.bots) {
      if (!bot.isDead && manhattan(bot.gridX, bot.gridY, this.player.gridX, this.player.gridY) <= 8) {
        const msg = greetings[randomInt(0, greetings.length - 1)];
        this.pushBubble(bot.id, msg, now + 200, 3200);
      }
    }
  }

  public dismissNpcDialog(): void {
    this.npcDialog = null;
    this.emitHud();
  }

  public dismissBossBanner(): void {
    this.bossDefeatedBanner = false;
    this.emitHud();
  }

  public respawnPlayer(): void {
    if (!this.player.isDead) return;
    this.audio.unlock();
    const cp =
      this.assets.worldClient.checkpoints.find((c) => c.id === this.save.checkpointId) ||
      this.assets.worldClient.checkpoints[0];
    const spawnPos = cp
      ? this.findWalkableInRect(cp.x, cp.y, cp.w, cp.h) || { x: 18, y: 211 }
      : { x: 18, y: 211 };

    this.player.isDead = false;
    this.player.isDyingAnim = false;
    this.player.spriteId = this.save.armor;
    this.player.hp = this.player.maxHp;
    this.player.gridX = spawnPos.x;
    this.player.gridY = spawnPos.y;
    this.player.x = spawnPos.x * TILE_SIZE;
    this.player.y = spawnPos.y * TILE_SIZE;
    this.player.path = [];
    this.player.targetId = null;
    this.player.animState = 'idle';
    this.save.totalRevives += 1;
    this.save.gridX = spawnPos.x;
    this.save.gridY = spawnPos.y;
    this.save.hp = this.player.hp;

    if (this.save.totalRevives >= 5) {
      this.unlockAchievement('STILL_ALIVE');
    }
    this.audio.play('revive');
    this.centerCameraImmediate();
    this.persistSave(true);
    this.emitHud();
  }

  public handleCanvasTap(clientX: number, clientY: number): void {
    if (!this.started || this.player.isDead || !this.canvas) return;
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

    // 1. Mob at tapped tile (or within 1 tile radius for easy mobile tap)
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

    // 2. NPC at tapped tile
    const npc =
      this.npcs.find((n) => n.gridX === worldX && n.gridY === worldY) ||
      this.npcs.find((n) => manhattan(n.gridX, n.gridY, worldX, worldY) <= 1);
    if (npc) {
      this.player.targetId = null;
      this.tapMarker = { x: npc.gridX, y: npc.gridY, expiresAt: now + 900 };
      if (manhattan(this.player.gridX, this.player.gridY, npc.gridX, npc.gridY) <= 1) {
        this.talkToNpc(npc, now);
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

    // 3. Chest at tapped tile
    const chest = this.chests.find((c) => !c.opened && c.gridX === worldX && c.gridY === worldY);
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

    // 4. Ground item at tapped tile
    const item = this.items.find((it) => it.gridX === worldX && it.gridY === worldY);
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

    // 5. Walk to tile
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

  private talkToNpc(npc: CharacterActor, now: number): void {
    if (!npc.npcKind) return;
    const lines = NPC_DIALOGUES[npc.npcKind][this.lang];
    const idx = npc.talkIndex ?? 0;
    const line = lines[idx % lines.length];
    npc.talkIndex = (idx + 1) % lines.length;

    const isHtml = line.includes('<a ');
    this.pushBubble(npc.id, line, now, 4500, isHtml);
    this.npcDialog = {
      speaker: NPC_LABELS[npc.npcKind][this.lang],
      text: line,
      isHtml,
    };
    this.npcDialogTimer = 5000;

    if (idx === lines.length - 1) {
      this.audio.play('npc-end');
      if (npc.npcKind === 'rick') {
        this.unlockAchievement('RICKROLLD');
      }
    } else {
      this.audio.play('npc');
    }
    this.unlockAchievement('SMALL_TALK');
    this.emitHud();
  }

  private openChest(chest: ChestEntity, now: number): void {
    if (chest.opened) return;
    chest.opened = true;
    chest.respawnAt = chest.isAreaChest ? null : now + 45000;
    this.audio.play('chest');

    const itemId = chest.items[randomInt(0, Math.max(0, chest.items.length - 1))];
    const itemKind = ENTITY_ID_TO_ITEM[itemId] || 'flask';
    this.items.push({
      id: this.nextId(`chest-item-${itemKind}`),
      kind: itemKind,
      gridX: chest.gridX,
      gridY: chest.gridY,
      spawnedAt: now,
      expiresAt: now + 60000,
      fromChest: true,
    });
    // Auto-pickup immediately if adjacent
    const spawned = this.items[this.items.length - 1];
    this.pickupItem(spawned, now);
  }

  private pickupItem(item: GroundItem, now: number): void {
    const idx = this.items.indexOf(item);
    if (idx >= 0) this.items.splice(idx, 1);

    const kind = item.kind;
    if (isWeapon(kind)) {
      const newRank = WEAPON_RANKS.indexOf(kind);
      const curRank = WEAPON_RANKS.indexOf(this.player.weaponId || 'sword1');
      if (newRank >= curRank) {
        this.player.weaponId = kind;
        this.player.weaponLevel = getWeaponLevel(kind);
        this.save.weapon = kind;
      }
      this.unlockAchievement('A_TRUE_WARRIOR');
      this.audio.play('loot');
    } else if (isArmor(kind)) {
      if (kind === 'firefox') {
        this.player.spriteId = 'firefox';
        this.player.armorLevel = 2;
        this.save.armor = 'firefox';
        this.unlockAchievement('FOXY');
      } else {
        const newRank = ARMOR_RANKS.indexOf(kind);
        const curRank = ARMOR_RANKS.indexOf(this.save.armor === 'firefox' ? 'leatherarmor' : this.save.armor);
        if (newRank >= curRank) {
          this.player.spriteId = kind;
          this.player.armorLevel = getArmorLevel(kind);
          this.player.maxHp = calcMaxHp(this.player.armorLevel);
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 30);
          this.save.armor = kind;
        }
      }
      this.unlockAchievement('FAT_LOOT');
      this.audio.play('loot');
    } else if (kind === 'flask') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 40);
      this.pushFloatingText(this.player.x + 8, this.player.y - 6, '+40', '#4ade80', now);
      this.audio.play('heal');
    } else if (kind === 'burger' || kind === 'cake') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 100);
      this.pushFloatingText(this.player.x + 8, this.player.y - 6, '+100', '#4ade80', now);
      this.audio.play('heal');
      if (kind === 'cake') {
        this.unlockAchievement('FOR_SCIENCE');
      }
    } else if (kind === 'firepotion') {
      this.player.invincibleUntil = now + 15000;
      this.unlockAchievement('FOXY');
      this.audio.play('firefox');
    }

    if (item.expiresAt !== null && !item.fromChest && item.droppedByPlayerKill === false) {
      this.unlockAchievement('NINJA_LOOT');
    }

    this.showToast(getLootMessage(kind, this.lang));
    this.persistSave(true);
    this.emitHud();
  }

  private performAttack(attacker: CharacterActor, target: CharacterActor, now: number): void {
    const cooldown = attacker.kind === 'mob' && attacker.mobKind
      ? MOB_PROPERTIES[attacker.mobKind].attackCooldownMs
      : 720;
    if (now - attacker.lastAttackTime < cooldown) return;

    attacker.lastAttackTime = now;
    attacker.orientation = orientationFromDelta(target.gridX - attacker.gridX, target.gridY - attacker.gridY, attacker.orientation);
    attacker.animState = 'atk';
    attacker.animFrame = 0;
    attacker.animTimer = 0;

    // Invincible check for player
    if (target.kind === 'player' && target.invincibleUntil > now) {
      this.pushFloatingText(target.x + 8, target.y - 6, 'IMMUNE', '#fb923c', now);
      return;
    }

    const dmg = calcDamage(attacker.weaponLevel, target.armorLevel);
    target.hp = Math.max(0, target.hp - dmg);
    target.hitFlashUntil = now + 200;

    if (attacker.kind === 'player') {
      this.lastAttackAt = now;
      this.playerInCombatUntil = now + 4500;
      this.audio.play(Math.random() < 0.5 ? 'hit1' : 'hit2');
      this.pushFloatingText(target.x + 8, target.y - 6, `-${dmg}`, '#fef08a', now);
      if (target.kind === 'mob' && !target.targetId) {
        target.targetId = attacker.id;
      }
    } else if (target.kind === 'player') {
      this.playerInCombatUntil = now + 4500;
      this.playerHadAttackers = true;
      this.save.totalDamageTaken += dmg;
      this.save.hp = target.hp;
      if (this.save.totalDamageTaken >= 5000) {
        this.unlockAchievement('MEATSHIELD');
      }
      this.audio.play('hurt');
      this.pushFloatingText(target.x + 8, target.y - 6, `-${dmg}`, '#f87171', now);
    } else if (attacker.kind === 'bot') {
      // Bot vs Mob: only show subtle text if close to player
      if (manhattan(attacker.gridX, attacker.gridY, this.player.gridX, this.player.gridY) <= 14) {
        this.pushFloatingText(target.x + 8, target.y - 6, `-${dmg}`, '#93c5fd', now);
      }
      if (target.kind === 'mob' && !target.targetId) {
        target.targetId = attacker.id;
      }
    }

    if (target.hp <= 0) {
      this.handleDeath(target, attacker, now);
    }
  }

  private handleDeath(victim: CharacterActor, killer: CharacterActor, now: number): void {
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

    if (victim.kind === 'bot') {
      victim.respawnAt = now + 8000;
      return;
    }

    if (victim.kind === 'mob' && victim.mobKind) {
      const mobKind = victim.mobKind;
      victim.respawnAt = now + (mobKind === 'boss' ? 45000 : 18000);

      if (killer.kind === 'player') {
        this.audio.play(Math.random() < 0.5 ? 'kill1' : 'kill2');
        this.save.totalKills += 1;
        this.save.killsByKind[mobKind] = (this.save.killsByKind[mobKind] || 0) + 1;

        if ((this.save.killsByKind.rat || 0) >= 10) this.unlockAchievement('ANGRY_RATS');
        if ((this.save.killsByKind.skeleton || 0) + (this.save.killsByKind.skeleton2 || 0) >= 10) {
          this.unlockAchievement('SKULL_COLLECTOR');
        }
        if (this.save.totalKills >= 50) this.unlockAchievement('HUNTER');
        if (mobKind === 'boss') {
          this.save.bossDefeatedCount += 1;
          this.bossDefeatedBanner = true;
          this.unlockAchievement('HERO');
        }
        this.persistSave(true);
      }

      // Roll loot drops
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
          expiresAt: now + 45000,
          droppedByPlayerKill: killer.kind === 'player',
        });
      }

      // Check chestArea completion
      if (victim.chestAreaIdx !== undefined) {
        const caIdx = victim.chestAreaIdx;
        const remaining = this.mobs.some((m) => m.chestAreaIdx === caIdx && !m.isDead);
        if (!remaining) {
          const ca = this.assets.worldServer.chestAreas[caIdx];
          if (ca) {
            const existing = this.chests.find((c) => c.chestAreaIdx === caIdx && !c.opened);
            if (!existing) {
              this.chests.push({
                id: this.nextId('area-chest'),
                gridX: ca.tx,
                gridY: ca.ty,
                items: ca.i,
                opened: false,
                respawnAt: null,
                isAreaChest: true,
                chestAreaIdx: caIdx,
              });
            }
          }
        }
      }
    }
  }

  private loop = (nowMs: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    if (this.started) {
      this.update(dt, Date.now());
    } else {
      // Gentle idle animation on title screen
      this.updateAnimations(dt);
    }
    this.render(Date.now());

    this.hudSyncAccumulator += dt;
    if (this.hudSyncAccumulator >= 0.12) {
      this.hudSyncAccumulator = 0;
      this.emitHud();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number, now: number): void {
    // 1. Update timers
    if (this.toastTimer > 0) {
      this.toastTimer -= dt * 1000;
      if (this.toastTimer <= 0) this.toastMessage = null;
    }
    if (this.achievementToastTimer > 0) {
      this.achievementToastTimer -= dt * 1000;
      if (this.achievementToastTimer <= 0) this.achievementToast = null;
    }
    if (this.npcDialogTimer > 0) {
      this.npcDialogTimer -= dt * 1000;
      if (this.npcDialogTimer <= 0) this.npcDialog = null;
    }

    // Remove expired items/floating texts/bubbles
    this.items = this.items.filter((it) => it.expiresAt === null || it.expiresAt > now);
    this.floatingTexts = this.floatingTexts.filter((ft) => now - ft.createdAt < ft.duration);
    this.bubbles = this.bubbles.filter((b) => now - b.createdAt < b.duration);
    for (const c of this.chests) {
      if (c.opened && c.respawnAt !== null && now >= c.respawnAt) {
        c.opened = false;
        c.respawnAt = null;
      }
    }

    // 2. Update Player
    if (!this.player.isDead) {
      this.updatePlayerMovement(dt, now);
      this.checkPlayerZoneAndAchievements(now);

      // Out-of-combat natural HP regen (+5 every 2s)
      if (now > this.playerInCombatUntil && this.player.hp < this.player.maxHp && now - this.lastRegenAt >= 2000) {
        this.lastRegenAt = now;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 5);
        this.save.hp = this.player.hp;
      }

      // Coward achievement check: escaped attackers
      if (this.playerHadAttackers) {
        const anyChasing = this.mobs.some((m) => !m.isDead && m.targetId === this.player.id);
        if (!anyChasing) {
          this.playerHadAttackers = false;
          this.unlockAchievement('COWARD');
        }
      }
    }

    // 3. Update Mobs
    this.updateMobs(dt, now);

    // 4. Update AI Bots
    this.updateBots(dt, now);

    // 5. Update Sprite Animations
    this.updateAnimations(dt);

    // 6. Smooth Camera Follow
    const targetCamX = this.player.x / TILE_SIZE + 0.5 - this.viewportW / (2 * TILE_SIZE * this.zoom);
    const targetCamY = this.player.y / TILE_SIZE + 0.5 - this.viewportH / (2 * TILE_SIZE * this.zoom);
    const maxCamX = Math.max(0, this.width - this.viewportW / (TILE_SIZE * this.zoom));
    const maxCamY = Math.max(0, this.height - this.viewportH / (TILE_SIZE * this.zoom));
    const clampedX = Math.max(0, Math.min(maxCamX, targetCamX));
    const clampedY = Math.max(0, Math.min(maxCamY, targetCamY));
    const lerp = 1 - Math.exp(-10 * dt);
    this.cameraX += (clampedX - this.cameraX) * lerp;
    this.cameraY += (clampedY - this.cameraY) * lerp;

    // 7. Periodic autosave every 5s
    if (now - this.lastSaveAt > 5000) {
      this.persistSave(false);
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
    // Combine keyboard + joystick input
    let kx = 0;
    let ky = 0;
    if (this.keysDown.has('ArrowLeft') || this.keysDown.has('KeyA')) kx -= 1;
    if (this.keysDown.has('ArrowRight') || this.keysDown.has('KeyD')) kx += 1;
    if (this.keysDown.has('ArrowUp') || this.keysDown.has('KeyW')) ky -= 1;
    if (this.keysDown.has('ArrowDown') || this.keysDown.has('KeyS')) ky += 1;

    let ix = kx !== 0 ? kx : this.joystickVec.x;
    let iy = ky !== 0 ? ky : this.joystickVec.y;
    const mag = Math.hypot(ix, iy);

    const speedPx = 5.4 * TILE_SIZE; // ~5.4 tiles/sec crisp RPG feel

    if (mag > 0.15) {
      const nx = ix / Math.max(1, mag);
      const ny = iy / Math.max(1, mag);
      this.moveActorContinuous(this.player, nx * speedPx * dt, ny * speedPx * dt);
      this.player.orientation = orientationFromDelta(nx, ny, this.player.orientation);
      if (this.player.animState !== 'atk') {
        this.player.animState = 'walk';
      }
      this.checkDoorCollision(this.player.gridX, this.player.gridY);
      this.autoPickupAtPlayer(now);
      return;
    }

    // Otherwise follow A* path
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
        this.checkDoorCollision(this.player.gridX, this.player.gridY);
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
      // Execute pending interactions when path finishes
      if (this.pendingNpcTargetId) {
        const npc = this.npcs.find((n) => n.id === this.pendingNpcTargetId);
        this.pendingNpcTargetId = null;
        if (npc && manhattan(npc.gridX, npc.gridY, this.player.gridX, this.player.gridY) <= 1) {
          this.talkToNpc(npc, now);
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
          } else if (dist <= 8) {
            this.player.path = findGridPath(
              this.width,
              this.height,
              (x, y) => !this.isWalkable(x, y),
              this.player.gridX,
              this.player.gridY,
              targetMob.gridX,
              targetMob.gridY,
              250,
            );
          } else {
            this.player.targetId = null;
          }
        } else {
          this.player.targetId = null;
        }
      }
    }
  }

  private moveActorContinuous(actor: CharacterActor, dx: number, dy: number): void {
    // Check center-based tile walkability with small collision margin for smooth corner sliding
    const tryMove = (nx: number, ny: number): boolean => {
      const gx = Math.floor((nx + TILE_SIZE * 0.5) / TILE_SIZE);
      const gy = Math.floor((ny + TILE_SIZE * 0.5) / TILE_SIZE);
      return this.isWalkable(gx, gy);
    };

    let nextX = actor.x + dx;
    let nextY = actor.y;
    if (tryMove(nextX, nextY)) {
      actor.x = nextX;
    }
    nextY = actor.y + dy;
    if (tryMove(actor.x, nextY)) {
      actor.y = nextY;
    }

    actor.gridX = Math.floor((actor.x + TILE_SIZE * 0.5) / TILE_SIZE);
    actor.gridY = Math.floor((actor.y + TILE_SIZE * 0.5) / TILE_SIZE);
  }

  private checkDoorCollision(gx: number, gy: number): void {
    const idx = gy * this.width + gx;
    const door = this.doorMap.get(idx);
    if (!door) return;

    this.player.gridX = door.tx;
    this.player.gridY = door.ty;
    this.player.x = door.tx * TILE_SIZE;
    this.player.y = door.ty * TILE_SIZE;
    this.player.orientation = door.orientation;
    this.player.path = [];
    this.centerCameraImmediate();

    // Disengage mobs on zone transition
    for (const m of this.mobs) {
      if (m.targetId === this.player.id) {
        m.targetId = null;
        m.path = [];
      }
    }

    if (door.portal) {
      this.audio.play('teleport');
      this.unlockAchievement('FOR_SCIENCE');
    }
  }

  private autoPickupAtPlayer(now: number): void {
    const item = this.items.find((it) => it.gridX === this.player.gridX && it.gridY === this.player.gridY);
    if (item) {
      this.pickupItem(item, now);
    }
  }

  private checkPlayerZoneAndAchievements(now: number): void {
    const gx = this.player.gridX;
    const gy = this.player.gridY;

    // Checkpoint check
    for (const cp of this.assets.worldClient.checkpoints) {
      if (gx >= cp.x && gx < cp.x + cp.w && gy >= cp.y && gy < cp.y + cp.h) {
        if (this.save.checkpointId !== cp.id) {
          this.save.checkpointId = cp.id;
          this.save.gridX = gx;
          this.save.gridY = gy;
          this.showToast(getQuestStrings(this.lang).checkpointSaved);
          this.persistSave(true);
        }
        break;
      }
    }

    // Zone check
    const zone = this.getZoneAt(gx, gy);
    if (zone !== this.lastZone) {
      this.lastZone = zone;
      this.audio.setZone(zone);
      if (!this.save.visitedZones.includes(zone)) {
        this.save.visitedZones.push(zone);
      }
      if (zone === 'cave') this.unlockAchievement('UNDERGROUND');
    }

    // Original BrowserQuest location achievements
    if ((gx <= 85 && gy <= 179 && gy > 177) || (gx <= 85 && gy <= 266 && gy > 264)) {
      this.unlockAchievement('INTO_THE_WILD');
    }
    if (gx <= 85 && gy <= 295 && gy >= 290) {
      this.unlockAchievement('AT_WORLDS_END');
    }
    if (gx <= 85 && gy <= 105 && gy >= 95) {
      this.unlockAchievement('NO_MANS_LAND');
    }
    if (gx <= 85 && gy <= 55 && gy >= 45) {
      this.unlockAchievement('HOT_SPOT');
    }
    if (gx <= 27 && gy <= 123 && gy > 112) {
      this.unlockAchievement('TOMB_RAIDER');
    }

    void now;
  }

  public getZoneAt(gx: number, gy: number): ZoneId {
    for (const ma of this.assets.worldClient.musicAreas) {
      if (gx >= ma.x && gx < ma.x + ma.w && gy >= ma.y && gy < ma.y + ma.h) {
        return ma.id;
      }
    }
    return this.lastZone || 'village';
  }

  private updateMobs(dt: number, now: number): void {
    const px = this.player.gridX;
    const py = this.player.gridY;

    for (const mob of this.mobs) {
      if (mob.isDead) {
        if (mob.respawnAt > 0 && now >= mob.respawnAt) {
          mob.isDead = false;
          mob.isDyingAnim = false;
          mob.hp = mob.maxHp;
          mob.gridX = mob.spawnX;
          mob.gridY = mob.spawnY;
          mob.x = mob.spawnX * TILE_SIZE;
          mob.y = mob.spawnY * TILE_SIZE;
          mob.targetId = null;
          mob.path = [];
          mob.animState = 'idle';
        }
        continue;
      }

      // Skip simulation for far-away mobs (>28 tiles from player and no bots nearby)
      const distPlayer = manhattan(mob.gridX, mob.gridY, px, py);
      if (distPlayer > 28 && !mob.targetId) continue;

      const props = MOB_PROPERTIES[mob.mobKind || 'rat'];
      const aggroRange = mob.aggroRange || 4;

      // Aggro check against player
      if (!mob.targetId && !this.player.isDead && distPlayer <= aggroRange && mob.mobKind !== 'rat') {
        mob.targetId = this.player.id;
      }

      // Resolve target
      let target: CharacterActor | null = null;
      if (mob.targetId === this.player.id) {
        target = this.player.isDead ? null : this.player;
      } else if (mob.targetId) {
        target = this.bots.find((b) => b.id === mob.targetId && !b.isDead) || null;
      }

      if (target) {
        const distTarget = manhattan(mob.gridX, mob.gridY, target.gridX, target.gridY);
        const distHome = manhattan(mob.gridX, mob.gridY, mob.spawnX, mob.spawnY);
        if (distTarget > 12 || distHome > 18) {
          mob.targetId = null;
          mob.path = [];
        } else if (distTarget <= 1) {
          mob.path = [];
          this.performAttack(mob, target, now);
          continue;
        } else {
          // Step toward target
          this.stepActorToward(mob, target.gridX, target.gridY, props.moveSpeedTilesPerSec, dt);
          continue;
        }
      }

      // Gentle idle roaming within spawn bounds
      if (mob.roamBounds && Math.random() < 0.008 && mob.path.length === 0) {
        const rx = randomInt(mob.roamBounds.x, mob.roamBounds.x + Math.max(0, mob.roamBounds.w - 1));
        const ry = randomInt(mob.roamBounds.y, mob.roamBounds.y + Math.max(0, mob.roamBounds.h - 1));
        if (this.isWalkable(rx, ry)) {
          mob.path = findGridPath(
            this.width,
            this.height,
            (x, y) => !this.isWalkable(x, y),
            mob.gridX,
            mob.gridY,
            rx,
            ry,
            100,
          );
        }
      }

      if (mob.path.length > 0) {
        this.followGridPath(mob, props.moveSpeedTilesPerSec * 0.6, dt);
      } else if (mob.animState === 'walk') {
        mob.animState = 'idle';
      }
    }
  }

  private updateBots(dt: number, now: number): void {
    const greetings = BOT_GREETINGS[this.lang];

    for (let i = 0; i < this.bots.length; i++) {
      const bot = this.bots[i];
      if (bot.isDead) {
        if (bot.respawnAt > 0 && now >= bot.respawnAt) {
          bot.isDead = false;
          bot.isDyingAnim = false;
          bot.hp = bot.maxHp;
          bot.gridX = bot.spawnX;
          bot.gridY = bot.spawnY;
          bot.x = bot.spawnX * TILE_SIZE;
          bot.y = bot.spawnY * TILE_SIZE;
          bot.targetId = null;
          bot.path = [];
          bot.animState = 'idle';
        }
        continue;
      }

      // Passive bot self-heal when idle
      if (!bot.targetId && bot.hp < bot.maxHp && Math.random() < 0.02) {
        bot.hp = Math.min(bot.maxHp, bot.hp + 10);
      }

      // Keep 2 companion bots in the same broad area as player so MMO presence is always visible
      const distToPlayer = manhattan(bot.gridX, bot.gridY, this.player.gridX, this.player.gridY);
      if (i < 2 && distToPlayer > 26) {
        const near = this.findNearestWalkable(
          this.player.gridX + randomInt(-6, 6),
          this.player.gridY + randomInt(-6, 6),
          6,
        );
        bot.gridX = near.x;
        bot.gridY = near.y;
        bot.x = near.x * TILE_SIZE;
        bot.y = near.y * TILE_SIZE;
        bot.path = [];
        bot.targetId = null;
      }

      // Greet player occasionally when nearby
      if (
        distToPlayer <= 6 &&
        now >= (bot.botNextGreetAt || 0) &&
        !this.bubbles.some((b) => b.entityId === bot.id)
      ) {
        bot.botNextGreetAt = now + randomInt(14000, 26000);
        const msg = greetings[randomInt(0, greetings.length - 1)];
        this.pushBubble(bot.id, msg, now, 3400);
        bot.botState = 'greet';
      }

      // Hunt nearby non-boss mob if in range
      if (!bot.targetId && now >= (bot.botNextThinkAt || 0)) {
        bot.botNextThinkAt = now + randomInt(800, 1800);
        let bestMob: CharacterActor | null = null;
        let bestDist = 9;
        for (const m of this.mobs) {
          if (m.isDead || m.mobKind === 'boss') continue;
          const d = manhattan(bot.gridX, bot.gridY, m.gridX, m.gridY);
          if (d < bestDist) {
            bestDist = d;
            bestMob = m;
          }
        }
        if (bestMob) {
          bot.targetId = bestMob.id;
          bot.botState = 'hunt';
        } else {
          bot.botState = 'roam';
          const rx = bot.gridX + randomInt(-5, 5);
          const ry = bot.gridY + randomInt(-5, 5);
          if (this.isWalkable(rx, ry)) {
            bot.path = findGridPath(
              this.width,
              this.height,
              (x, y) => !this.isWalkable(x, y),
              bot.gridX,
              bot.gridY,
              rx,
              ry,
              120,
            );
          }
        }
      }

      if (bot.targetId) {
        const mob = this.mobs.find((m) => m.id === bot.targetId && !m.isDead);
        if (!mob || manhattan(bot.gridX, bot.gridY, mob.gridX, mob.gridY) > 12) {
          bot.targetId = null;
          bot.path = [];
          bot.botState = 'roam';
        } else {
          const dist = manhattan(bot.gridX, bot.gridY, mob.gridX, mob.gridY);
          if (dist <= 1) {
            bot.path = [];
            this.performAttack(bot, mob, now);
          } else {
            this.stepActorToward(bot, mob.gridX, mob.gridY, 3.6, dt);
          }
          continue;
        }
      }

      if (bot.path.length > 0) {
        this.followGridPath(bot, 3.2, dt);
      } else if (bot.animState === 'walk') {
        bot.animState = 'idle';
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
    if (actor.path.length === 0 || Math.random() < 0.04) {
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
    const allActors = [this.player, ...this.bots, ...this.npcs, ...this.mobs];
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

    // 1. Ground & animated tiles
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

    // 2. Tap target marker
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

    // 3. Chests & Ground Items
    for (const chest of this.chests) {
      if (chest.opened) continue;
      if (chest.gridX < minX || chest.gridX > maxX || chest.gridY < minY || chest.gridY > maxY) continue;
      const chestImg = this.assets.images.get('chest');
      if (chestImg) {
        ctx.drawImage(chestImg, 0, 0, 16, 16, chest.gridX * tilePx, chest.gridY * tilePx, tilePx, tilePx);
      }
    }

    const sparksImg = this.assets.images.get('sparks');
    const sparksFrame = Math.floor(now / 120) % 6;

    for (const item of this.items) {
      if (item.gridX < minX || item.gridX > maxX || item.gridY < minY || item.gridY > maxY) continue;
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
      if (sparksImg && item.kind !== 'cake') {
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

    // 4. Y-sorted Entities (Player, Bots, NPCs, Mobs)
    const visibleActors: CharacterActor[] = [];
    const pushIfVisible = (a: CharacterActor) => {
      if (a.isDead && !a.isDyingAnim) return;
      if (a.gridX >= minX - 2 && a.gridX <= maxX + 2 && a.gridY >= minY - 2 && a.gridY <= maxY + 2) {
        visibleActors.push(a);
      }
    };
    pushIfVisible(this.player);
    for (const b of this.bots) pushIfVisible(b);
    for (const n of this.npcs) pushIfVisible(n);
    for (const m of this.mobs) pushIfVisible(m);

    visibleActors.sort((a, b) => a.y - b.y);

    const shadowImg = this.assets.images.get('shadow16');
    const deathImg = this.assets.images.get('death');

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

      // Draw weapon overlay for players & bots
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

      // Target ring under targeted mob
      if (this.player.targetId === actor.id) {
        ctx.save();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = Math.max(1.5, this.zoom * 0.9);
        ctx.beginPath();
        ctx.ellipse(px + tilePx / 2, py + tilePx * 0.85, tilePx * 0.48, tilePx * 0.24, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Mob HP bar when damaged or targeted
      if (actor.kind === 'mob' && (actor.hp < actor.maxHp || this.player.targetId === actor.id)) {
        const bw = actor.mobKind === 'boss' ? tilePx * 2.2 : tilePx * 1.2;
        const bh = Math.max(3, Math.round(2.5 * this.zoom));
        const bx = px + tilePx / 2 - bw / 2;
        const by = py + oy - bh - 3;
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = actor.mobKind === 'boss' ? '#f59e0b' : '#ef4444';
        ctx.fillRect(bx, by, bw * Math.max(0, actor.hp / actor.maxHp), bh);
      }

      // Nameplates for Player, Bots, NPCs, Boss
      if (actor.kind !== 'mob' || actor.mobKind === 'boss') {
        ctx.save();
        const fontSize = Math.max(10, Math.round(6.5 * this.zoom));
        ctx.font = `700 ${fontSize}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        const labelX = px + tilePx / 2;
        const labelY = py + oy - 6;
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.strokeText(actor.name, labelX, labelY);
        ctx.fillStyle =
          actor.kind === 'player'
            ? '#fcda5c'
            : actor.kind === 'bot'
              ? '#93c5fd'
              : actor.mobKind === 'boss'
                ? '#f87171'
                : '#a7f3d0';
        ctx.fillText(actor.name, labelX, labelY);
        ctx.restore();
      }
    }

    // 5. High tiles (tree tops / roofs)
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

    // 6. Floating combat texts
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

    // 7. Speech bubbles
    for (const b of this.bubbles) {
      const owner =
        b.entityId === this.player.id
          ? this.player
          : this.bots.find((x) => x.id === b.entityId) || this.npcs.find((x) => x.id === b.entityId);
      if (!owner) continue;
      const cleanText = b.text.replace(/<[^>]+>/g, '');
      const bx = owner.x * this.zoom + tilePx / 2;
      const by = owner.y * this.zoom - 22 * this.zoom;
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

  private unlockAchievement(key: string): void {
    const def = ACHIEVEMENTS.find((a) => a.key === key);
    if (!def) return;
    if (this.save.unlockedAchievements.includes(def.id)) return;
    this.save.unlockedAchievements.push(def.id);
    this.achievementToast = def;
    this.achievementToastTimer = 3800;
    this.audio.play('achievement');
    this.persistSave(true);
    this.emitHud();
  }

  private persistSave(force: boolean): void {
    const now = Date.now();
    if (!force && now - this.lastSaveAt < 4500) return;
    this.lastSaveAt = now;
    this.save.gridX = this.player.gridX;
    this.save.gridY = this.player.gridY;
    this.save.hp = this.player.hp;
    writeQuestSave(this.save);
  }

  private computeNearbyInteract(): {
    kind: HudSnapshot['nearbyInteractKind'];
    name: string | null;
  } {
    const adjNpc = this.npcs.find((n) => manhattan(n.gridX, n.gridY, this.player.gridX, this.player.gridY) <= 1);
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
    return {
      ready: true,
      started: this.started,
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
      bossDefeatedBanner: this.bossDefeatedBanner,
      totalKills: this.save.totalKills,
      totalDamageTaken: this.save.totalDamageTaken,
      totalRevives: this.save.totalRevives,
      unlockedAchievements: [...this.save.unlockedAchievements],
      botCount: this.bots.length,
      nearbyInteractKind: nearby.kind,
      nearbyTargetName: nearby.name,
      zoom: this.zoom,
      hasSave: this.hasSaveOnBoot || this.save.totalKills > 0 || this.save.unlockedAchievements.length > 0,
      toastMessage: this.toastMessage,
      achievementToast: this.achievementToast,
      npcDialog: this.npcDialog,
    };
  }

  public getMinimapData(): {
    width: number;
    height: number;
    player: { x: number; y: number };
    bots: Array<{ name: string; x: number; y: number }>;
    boss: { x: number; y: number; alive: boolean } | null;
  } {
    const boss = this.mobs.find((m) => m.mobKind === 'boss');
    return {
      width: this.width,
      height: this.height,
      player: { x: this.player.gridX, y: this.player.gridY },
      bots: this.bots.filter((b) => !b.isDead).map((b) => ({ name: b.name, x: b.gridX, y: b.gridY })),
      boss: boss ? { x: boss.gridX, y: boss.gridY, alive: !boss.isDead } : null,
    };
  }

  public getDebugSnapshot() {
    return {
      started: this.started,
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
      bots: this.bots.map((b) => ({ id: b.id, name: b.name, x: b.gridX, y: b.gridY, state: b.botState, dead: b.isDead })),
      mobCount: this.mobs.length,
      npcCount: this.npcs.length,
      itemCount: this.items.length,
      unlockedAchievements: [...this.save.unlockedAchievements],
    };
  }

  private emitHud(): void {
    this.onHudUpdate(this.getHudSnapshot());
  }
}
