import { diaAudio } from './audio';
import {
  DIA_ACTS,
  DIA_HEROES,
  DIA_MONSTER_TEMPLATES,
  DIA_RARITY_COLORS,
  computePlayerStats,
  generateDiaItem,
  loadDiaSave,
  persistDiaSave,
  pickEliteAffix,
  xpRequiredForLevel,
} from './data';
import type {
  DiaActId,
  DiaComputedStats,
  DiaEquipSlot,
  DiaGroundDrop,
  DiaHeroClass,
  DiaHudSnapshot,
  DiaItem,
  DiaMonster,
  DiaMonsterArchetype,
  DiaProp,
  DiaSaveData,
  DiaSkillDef,
  DiaSkillKey,
} from './types';

const MAP_SIZE = 64;
const TILE_W = 84;
const TILE_H = 42;
const CAMP_X = 10;
const CAMP_Y = 10;
const CAMP_RADIUS = 6.2;

// Tile codes
const T_FLOOR = 0;
const T_ROAD = 1;
const T_WALL = 2;
const T_WATER = 3;

interface Projectile {
  id: string;
  fromPlayer: boolean;
  wx: number;
  wy: number;
  vx: number;
  vy: number;
  damage: number;
  crit: boolean;
  color: string;
  accent: string;
  radius: number;
  pierce: boolean;
  hitIds: Set<string>;
  kind: 'bolt' | 'orb' | 'boulder' | 'hammer' | 'enemy_bolt';
  lifeMs: number;
  maxLifeMs: number;
  orbitAngle?: number;
  orbitRadius?: number;
  originX?: number;
  originY?: number;
  shardTimer?: number;
  slow?: boolean;
  burn?: boolean;
}

interface EffectRing {
  wx: number;
  wy: number;
  maxRadius: number;
  color: string;
  accent: string;
  ageMs: number;
  durationMs: number;
  kind: 'ring' | 'slash' | 'meteor' | 'lightning' | 'portal_flash' | 'click';
  points?: Array<{ wx: number; wy: number }>;
  angle?: number;
}

interface Particle {
  wx: number;
  wy: number;
  wz: number;
  vx: number;
  vy: number;
  vz: number;
  color: string;
  size: number;
  ageMs: number;
  durationMs: number;
}

interface FloatingNum {
  wx: number;
  wy: number;
  wz: number;
  text: string;
  color: string;
  scale: number;
  ageMs: number;
  durationMs: number;
}

interface DropScreenRect {
  drop: DiaGroundDrop;
  x: number;
  y: number;
  w: number;
  h: number;
}

function hash2d(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export class DiaIsoEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHud: (snap: DiaHudSnapshot) => void;

  private rafId = 0;
  private lastTs = 0;
  private lastHudEmit = 0;
  private fps = 60;
  private viewW = 1280;
  private viewH = 720;
  private dpr = 1;

  private save: DiaSaveData;
  private computed: DiaComputedStats;

  // Map & exploration
  private tiles = new Uint8Array(MAP_SIZE * MAP_SIZE);
  private explored = new Uint8Array(MAP_SIZE * MAP_SIZE);
  private props: DiaProp[] = [];
  private monsters: DiaMonster[] = [];
  private drops: DiaGroundDrop[] = [];
  private projectiles: Projectile[] = [];
  private effects: EffectRing[] = [];
  private particles: Particle[] = [];
  private floats: FloatingNum[] = [];
  private dropRects: DropScreenRect[] = [];

  // Hero runtime state
  private px = CAMP_X;
  private py = CAMP_Y;
  private facing = Math.PI * 0.25;
  private animPhase = 0;
  private swingUntil = 0;
  private hp = 100;
  private mp = 60;
  private dead = false;
  private lastAttackAt = 0;
  private skillReadyAt: Record<DiaSkillKey, number> = { Q: 0, W: 0, E: 0, R: 0 };

  // Camera & Juice
  private camX = 0;
  private camY = 0;
  private shakeMs = 0;
  private shakeMag = 0;

  // Input state
  private keys = new Set<string>();
  private mouseX = 0;
  private mouseY = 0;
  private mouseWorldX = CAMP_X;
  private mouseWorldY = CAMP_Y;
  private mouseDownLeft = false;
  private moveTarget: { wx: number; wy: number } | null = null;
  private attackTargetId: string | null = null;
  private hoveredMonsterId: string | null = null;
  private joyVec = { x: 0, y: 0 };

  // Features
  private autoHunt = false;
  private showAutomap = false;
  private townPortal: { wx: number; wy: number } | null = null;
  private toast: { text: string; color: string; id: number; expiresAt: number } | null = null;
  private toastSeq = 0;
  private lastSaveAt = 0;

  constructor(canvas: HTMLCanvasElement, onHud: (snap: DiaHudSnapshot) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;
    this.onHud = onHud;

    this.save = loadDiaSave();
    this.computed = computePlayerStats(this.save.heroClass, this.save.level, this.save.stats, this.save.equipped);
    this.hp = this.computed.maxHp;
    this.mp = this.computed.maxMp;

    this.loadAct(this.save.actId, false);
    this.handleResize();
    this.bindEvents();
  }

  public start() {
    this.lastTs = performance.now();
    this.emitHud(true);
    const loop = (ts: number) => {
      const dtMs = Math.min(50, Math.max(1, ts - this.lastTs));
      this.lastTs = ts;
      this.fps = Math.round(this.fps * 0.9 + (1000 / dtMs) * 0.1);
      this.update(dtMs, ts);
      this.render(ts);
      if (ts - this.lastHudEmit > 90) {
        this.emitHud(false);
        this.lastHudEmit = ts;
      }
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public destroy() {
    cancelAnimationFrame(this.rafId);
    this.unbindEvents();
    this.persistNow();
  }

  // ---- Public UI Actions ----

  public setAutoHunt(val: boolean) {
    this.autoHunt = val;
    this.showToast(val ? '자동 사냥(AUTO) 활성화' : '수동 조작 전환', val ? '#facc15' : '#cbd5e1');
    this.emitHud(true);
  }

  public toggleAutomap() {
    this.showAutomap = !this.showAutomap;
    this.emitHud(true);
  }

  public toggleMute() {
    diaAudio.muted = !diaAudio.muted;
    this.emitHud(true);
  }

  public setJoystick(dx: number, dy: number) {
    this.joyVec.x = dx;
    this.joyVec.y = dy;
    if (Math.hypot(dx, dy) > 0.15) {
      this.moveTarget = null;
      this.attackTargetId = null;
    }
  }

  public castSkill(key: DiaSkillKey) {
    if (this.dead) return;
    const now = performance.now();
    const hero = DIA_HEROES[this.save.heroClass];
    const skill = hero.skills[key];
    if (now < this.skillReadyAt[key]) return;
    if (this.mp < skill.manaCost) {
      this.showToast('마나가 부족합니다', '#60a5fa');
      return;
    }

    // Choose target point (cursor or nearest monster)
    let tx = this.mouseWorldX;
    let ty = this.mouseWorldY;
    const nearest = this.findNearestMonster(this.px, this.py, skill.range + 2.5);
    if ((this.autoHunt || (this.mouseX === 0 && this.mouseY === 0)) && nearest) {
      tx = nearest.wx;
      ty = nearest.wy;
    }

    this.mp = Math.max(0, this.mp - skill.manaCost);
    this.skillReadyAt[key] = now + skill.cooldownMs;
    this.facing = Math.atan2(ty - this.py, tx - this.px);
    this.swingUntil = now + 240;

    this.executeSkillEffect(skill, tx, ty, now);
    this.emitHud(true);
  }

  public usePotion(kind: 'hp' | 'mp' | 'rejuv') {
    if (this.dead) return;
    if (this.save.potions[kind] <= 0) {
      this.showToast('물약이 없습니다 (야영지 귀환 시 회복)', '#f87171');
      return;
    }
    if (kind === 'hp' && this.hp >= this.computed.maxHp) return;
    if (kind === 'mp' && this.mp >= this.computed.maxMp) return;

    this.save.potions[kind] -= 1;
    diaAudio.playPotion();
    if (kind === 'hp') {
      const heal = Math.round(this.computed.maxHp * 0.48);
      this.hp = Math.min(this.computed.maxHp, this.hp + heal);
      this.addFloat(this.px, this.py, `+${heal} HP`, '#ef4444', 1.0);
    } else if (kind === 'mp') {
      const gain = Math.round(this.computed.maxMp * 0.55);
      this.mp = Math.min(this.computed.maxMp, this.mp + gain);
      this.addFloat(this.px, this.py, `+${gain} MP`, '#60a5fa', 1.0);
    } else {
      this.hp = this.computed.maxHp;
      this.mp = this.computed.maxMp;
      this.addFloat(this.px, this.py, 'FULL REJUV!', '#c084fc', 1.15);
    }
    this.spawnParticles(this.px, this.py, kind === 'hp' ? '#ef4444' : kind === 'mp' ? '#3b82f6' : '#c084fc', 10);
    this.persistDebounced();
    this.emitHud(true);
  }

  public toggleTownPortal() {
    if (this.dead) return;
    diaAudio.playPortal();
    const inCamp = Math.hypot(this.px - CAMP_X, this.py - CAMP_Y) <= CAMP_RADIUS;
    if (!inCamp) {
      this.townPortal = { wx: this.px, wy: this.py };
      this.px = CAMP_X + 1.2;
      this.py = CAMP_Y + 1.2;
      this.moveTarget = null;
      this.attackTargetId = null;
      this.effects.push({
        wx: this.px,
        wy: this.py,
        maxRadius: 2.0,
        color: '#38bdf8',
        accent: '#e0f2fe',
        ageMs: 0,
        durationMs: 550,
        kind: 'portal_flash',
      });
      this.showToast('마을 차원문으로 야영지에 귀환했습니다', '#38bdf8');
    } else if (this.townPortal) {
      this.px = this.townPortal.wx;
      this.py = this.townPortal.wy;
      this.moveTarget = null;
      this.effects.push({
        wx: this.px,
        wy: this.py,
        maxRadius: 2.0,
        color: '#38bdf8',
        accent: '#e0f2fe',
        ageMs: 0,
        durationMs: 550,
        kind: 'portal_flash',
      });
      this.showToast('차원문을 통해 전장으로 복귀했습니다', '#38bdf8');
    } else {
      this.showToast('전장에서 T 또는 4키로 마을 차원문을 열 수 있습니다', '#94a3b8');
    }
    this.emitHud(true);
  }

  public respawnInCamp() {
    this.dead = false;
    this.px = CAMP_X;
    this.py = CAMP_Y;
    this.hp = this.computed.maxHp;
    this.mp = this.computed.maxMp;
    this.moveTarget = null;
    this.attackTargetId = null;
    this.showToast('야영지에서 부활했습니다', '#facc15');
    this.emitHud(true);
  }

  public allocateStat(stat: 'str' | 'dex' | 'vit' | 'ene') {
    if (this.save.stats.statPoints <= 0) return;
    this.save.stats[stat] += 1;
    this.save.stats.statPoints -= 1;
    this.recomputeStats(true);
    diaAudio.playGold();
    this.persistNow();
    this.emitHud(true);
  }

  public switchHeroClass(heroClass: DiaHeroClass) {
    if (this.save.heroClass === heroClass) return;
    this.save.heroClass = heroClass;
    this.recomputeStats(true);
    this.skillReadyAt = { Q: 0, W: 0, E: 0, R: 0 };
    diaAudio.playPortal();
    this.showToast(`${DIA_HEROES[heroClass].name} (${DIA_HEROES[heroClass].title}) 전환 완료`, '#facc15');
    this.persistNow();
    this.emitHud(true);
  }

  public travelToAct(actId: DiaActId) {
    this.save.actId = actId;
    this.loadAct(actId, true);
    diaAudio.playPortal();
    this.showToast(`${DIA_ACTS[actId].name} 이동 완료`, '#38bdf8');
    this.persistNow();
    this.emitHud(true);
  }

  public equipItem(uid: string) {
    const idx = this.save.inventory.findIndex((i) => i.uid === uid);
    if (idx < 0) return;
    const item = this.save.inventory[idx];
    const prev = this.save.equipped[item.slot];
    this.save.inventory.splice(idx, 1);
    if (prev) this.save.inventory.push(prev);
    this.save.equipped[item.slot] = item;
    this.recomputeStats(false);
    diaAudio.playGold();
    this.showToast(`${item.name} 장착`, DIA_RARITY_COLORS[item.rarity]);
    this.persistNow();
    this.emitHud(true);
  }

  public sellItem(uid: string) {
    const idx = this.save.inventory.findIndex((i) => i.uid === uid);
    if (idx < 0) return;
    const [item] = this.save.inventory.splice(idx, 1);
    this.save.gold += item.sellValue;
    diaAudio.playGold();
    this.showToast(`${item.name} 판매 (+${item.sellValue}G)`, '#facc15');
    this.persistNow();
    this.emitHud(true);
  }

  public sellTrashItems() {
    let earned = 0;
    let count = 0;
    this.save.inventory = this.save.inventory.filter((item) => {
      if (item.rarity === 'normal' || item.rarity === 'magic') {
        earned += item.sellValue;
        count += 1;
        return false;
      }
      return true;
    });
    if (count === 0) {
      this.showToast('판매할 일반/매직 장비가 없습니다', '#94a3b8');
      return;
    }
    this.save.gold += earned;
    diaAudio.playGold();
    this.showToast(`장비 ${count}개 일괄 판매 (+${earned}G)`, '#facc15');
    this.persistNow();
    this.emitHud(true);
  }

  public buyPotionPack() {
    const cost = 60;
    if (this.save.gold < cost) {
      this.showToast(`골드가 부족합니다 (${cost}G 필요)`, '#f87171');
      return;
    }
    this.save.gold -= cost;
    this.save.potions.hp += 4;
    this.save.potions.mp += 3;
    this.save.potions.rejuv += 1;
    diaAudio.playPotion();
    this.showToast('물약 보급 완료 (HP+4 / MP+3 / 활력+1)', '#4ade80');
    this.persistNow();
    this.emitHud(true);
  }

  // ---- Act Generation ----

  private loadAct(actId: DiaActId, resetPos: boolean) {
    const act = DIA_ACTS[actId];
    const seed = act.actNumber * 9173;
    this.tiles.fill(T_FLOOR);
    this.explored.fill(0);
    this.props = [];
    this.monsters = [];
    this.drops = [];
    this.projectiles = [];
    this.effects = [];
    this.particles = [];
    this.floats = [];
    this.townPortal = null;

    // Border walls
    for (let y = 0; y < MAP_SIZE; y++) {
      for (let x = 0; x < MAP_SIZE; x++) {
        if (x <= 1 || y <= 1 || x >= MAP_SIZE - 2 || y >= MAP_SIZE - 2) {
          this.tiles[y * MAP_SIZE + x] = T_WALL;
        }
      }
    }

    // Winding road from Camp (10,10) to Boss Sanctum (52,52)
    for (let t = 0; t <= 120; t++) {
      const f = t / 120;
      const rx = Math.round(CAMP_X + (52 - CAMP_X) * f + Math.sin(f * Math.PI * 3) * 4.2);
      const ry = Math.round(CAMP_Y + (52 - CAMP_Y) * f + Math.cos(f * Math.PI * 2) * 3.8);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = rx + dx;
          const ny = ry + dy;
          if (nx > 2 && ny > 2 && nx < MAP_SIZE - 3 && ny < MAP_SIZE - 3) {
            this.tiles[ny * MAP_SIZE + nx] = T_ROAD;
          }
        }
      }
    }

    // Camp plaza cobblestone
    for (let y = CAMP_Y - 4; y <= CAMP_Y + 4; y++) {
      for (let x = CAMP_X - 4; x <= CAMP_X + 4; x++) {
        if (Math.hypot(x - CAMP_X, y - CAMP_Y) <= 4.3) {
          this.tiles[y * MAP_SIZE + x] = T_ROAD;
        }
      }
    }

    // Boss arena plaza
    for (let y = 47; y <= 57; y++) {
      for (let x = 47; x <= 57; x++) {
        if (Math.hypot(x - 52, y - 52) <= 5.4) {
          this.tiles[y * MAP_SIZE + x] = T_ROAD;
        }
      }
    }

    // Scenic water/lava pools & dungeon walls away from roads/camp/boss
    for (let y = 4; y < MAP_SIZE - 4; y++) {
      for (let x = 4; x < MAP_SIZE - 4; x++) {
        if (this.tiles[y * MAP_SIZE + x] !== T_FLOOR) continue;
        if (Math.hypot(x - CAMP_X, y - CAMP_Y) < 8) continue;
        if (Math.hypot(x - 52, y - 52) < 8) continue;
        const h = hash2d(x, y, seed);
        if (actId === 'act2_catacombs' || actId === 'act4_sanctum') {
          if (h > 0.89) this.tiles[y * MAP_SIZE + x] = T_WALL;
          else if (h < 0.045) this.tiles[y * MAP_SIZE + x] = T_WATER;
        } else {
          if (h < 0.035) this.tiles[y * MAP_SIZE + x] = T_WATER;
        }
      }
    }

    // Camp props
    this.props.push(
      { id: 'camp_fire', kind: 'campfire', wx: CAMP_X, wy: CAMP_Y, solid: true },
      { id: 'camp_wp', kind: 'waypoint', wx: CAMP_X - 2.6, wy: CAMP_Y + 1.5, solid: false },
      { id: 'camp_tent1', kind: 'tent', wx: CAMP_X - 3.2, wy: CAMP_Y - 2.6, solid: true },
      { id: 'camp_tent2', kind: 'tent', wx: CAMP_X + 2.8, wy: CAMP_Y - 3.0, solid: true },
      { id: 'camp_br1', kind: 'brazier', wx: CAMP_X + 3.4, wy: CAMP_Y + 2.6, solid: true },
      { id: 'camp_br2', kind: 'brazier', wx: CAMP_X - 3.4, wy: CAMP_Y + 3.4, solid: true },
    );

    // Boss Sanctum braziers
    const bossBraziers: Array<[number, number]> = [
      [48, 48],
      [56, 48],
      [48, 56],
      [56, 56],
    ];
    bossBraziers.forEach(([bx, by], i) => {
      this.props.push({ id: `boss_br_${i}`, kind: 'brazier', wx: bx, wy: by, solid: true });
    });

    // Shrines along the path
    this.props.push(
      { id: 'shrine_1', kind: 'shrine_hp', wx: 24, wy: 22, solid: true },
      { id: 'shrine_2', kind: 'shrine_mp', wx: 38, wy: 36, solid: true },
      { id: 'shrine_3', kind: 'shrine_hp', wx: 44, wy: 45, solid: true },
    );

    // Environmental props & breakable barrels
    let propIdx = 0;
    for (let y = 4; y < MAP_SIZE - 4; y += 2) {
      for (let x = 4; x < MAP_SIZE - 4; x += 2) {
        if (this.tiles[y * MAP_SIZE + x] !== T_FLOOR) continue;
        if (Math.hypot(x - CAMP_X, y - CAMP_Y) < 7.5) continue;
        if (Math.hypot(x - 52, y - 52) < 7.5) continue;
        const h = hash2d(x, y, seed + 33);
        if (h > 0.87) {
          const kind: DiaProp['kind'] =
            actId === 'act1_elwin'
              ? h > 0.94 ? 'tree' : 'dead_tree'
              : actId === 'act2_catacombs'
                ? h > 0.94 ? 'brazier' : 'pillar'
                : actId === 'act3_dunes'
                  ? h > 0.94 ? 'obelisk' : 'rock'
                  : h > 0.94 ? 'lava_vent' : 'pillar';
          this.props.push({ id: `prop_${propIdx++}`, kind, wx: x + 0.5, wy: y + 0.5, solid: true });
        } else if (h < 0.03) {
          this.props.push({ id: `barrel_${propIdx++}`, kind: 'barrel', wx: x + 0.5, wy: y + 0.5, solid: false, hp: 1 });
        }
      }
    }

    // Spawn monster packs
    const levelScale = 1 + (act.actNumber - 1) * 0.65;
    let mobIdx = 0;
    const packCenters: Array<[number, number, boolean]> = [
      [18, 15, false],
      [22, 26, false],
      [29, 19, true],
      [33, 30, false],
      [25, 39, false],
      [39, 24, true],
      [42, 39, false],
      [35, 48, true],
      [48, 35, false],
      [45, 47, true],
      [18, 42, false],
      [43, 18, false],
    ];

    for (const [cx, cy, hasElite] of packCenters) {
      const packSize = hasElite ? 4 : 3;
      for (let i = 0; i < packSize; i++) {
        const ang = (Math.PI * 2 * i) / packSize + hash2d(cx, cy, i);
        const mx = Math.max(4, Math.min(MAP_SIZE - 5, cx + Math.cos(ang) * 2.1));
        const my = Math.max(4, Math.min(MAP_SIZE - 5, cy + Math.sin(ang) * 2.1));
        if (!this.isWalkable(mx, my)) continue;
        const arch = act.monsters[(mobIdx + i) % act.monsters.length];
        const tier: DiaMonster['tier'] = hasElite && i === 0 ? 'unique' : i === 1 && hasElite ? 'champion' : 'normal';
        this.monsters.push(this.createMonster(`mob_${mobIdx++}`, arch, mx, my, tier, levelScale));
      }
    }

    // Spawn Act Boss at (52, 52)
    this.monsters.push(this.createMonster(`boss_${act.id}`, act.bossArchetype, 52, 52, 'boss', levelScale));

    if (resetPos || !this.isWalkable(this.px, this.py)) {
      this.px = CAMP_X + 1.4;
      this.py = CAMP_Y + 1.4;
    }
    this.moveTarget = null;
    this.attackTargetId = null;
    this.revealFog(this.px, this.py, 9);
    const screenOrigin = this.worldToIso(this.px, this.py);
    this.camX = screenOrigin.x;
    this.camY = screenOrigin.y;
  }

  private createMonster(
    id: string,
    archetype: DiaMonsterArchetype,
    wx: number,
    wy: number,
    tier: DiaMonster['tier'],
    levelScale: number,
  ): DiaMonster {
    const tpl = DIA_MONSTER_TEMPLATES[archetype];
    const tierHp = tier === 'boss' ? 1.0 : tier === 'unique' ? 2.4 : tier === 'champion' ? 1.55 : 1.0;
    const tierAtk = tier === 'boss' ? 1.0 : tier === 'unique' ? 1.4 : tier === 'champion' ? 1.2 : 1.0;
    const maxHp = Math.round(tpl.baseHp * levelScale * tierHp);

    return {
      id,
      archetype,
      name: tier === 'unique' ? `정예 ${tpl.name}` : tier === 'champion' ? `챔피언 ${tpl.name}` : tpl.name,
      title: tpl.title,
      affixTag: tier === 'unique' ? pickEliteAffix() : tier === 'boss' ? '액트 보스 · 악마 군주' : undefined,
      tier,
      wx,
      wy,
      spawnX: wx,
      spawnY: wy,
      vx: 0,
      vy: 0,
      facing: Math.random() * Math.PI * 2,
      hp: maxHp,
      maxHp,
      atk: Math.round(tpl.baseAtk * levelScale * tierAtk),
      speed: tpl.speed * (tier === 'unique' ? 1.12 : 1.0),
      attackRange: tpl.attackRange,
      aggroRange: tpl.aggroRange,
      attackCooldownMs: tpl.attackCooldownMs,
      lastAttackAt: 0,
      xpReward: Math.round(tpl.xp * levelScale * (tier === 'unique' ? 2.5 : tier === 'champion' ? 1.6 : 1.0)),
      goldReward: Math.round(tpl.gold * levelScale * (tier === 'unique' ? 2.4 : tier === 'champion' ? 1.5 : 1.0)),
      radius: tpl.radius * (tier === 'unique' ? 1.18 : 1.0),
      bodyColor: tpl.bodyColor,
      accentColor: tpl.accentColor,
      isRanged: tpl.isRanged,
      hitFlashUntil: 0,
      slowUntil: 0,
      burnUntil: 0,
      dead: false,
      deathAt: 0,
      respawnAt: 0,
      animPhase: Math.random() * Math.PI * 2,
    };
  }

  // ---- Core Update Loop ----

  private update(dtMs: number, now: number) {
    const dt = dtMs / 1000;

    if (this.toast && now > this.toast.expiresAt) {
      this.toast = null;
    }

    if (this.shakeMs > 0) {
      this.shakeMs = Math.max(0, this.shakeMs - dtMs);
    }

    // Camp regeneration & passive regen
    const inCamp = Math.hypot(this.px - CAMP_X, this.py - CAMP_Y) <= CAMP_RADIUS;
    if (!this.dead) {
      const hpRegen = inCamp ? this.computed.maxHp * 0.22 : this.computed.maxHp * 0.012;
      const mpRegen = inCamp ? this.computed.maxMp * 0.30 : this.computed.maxMp * 0.045;
      this.hp = Math.min(this.computed.maxHp, this.hp + hpRegen * dt);
      this.mp = Math.min(this.computed.maxMp, this.mp + mpRegen * dt);
    }

    // Auto-hunt AI
    if (this.autoHunt && !this.dead) {
      this.updateAutoHunt(now);
    }

    // Player movement & attacks
    if (!this.dead) {
      this.updatePlayer(dt, now);
    }

    // Update projectiles
    this.updateProjectiles(dt, dtMs, now);

    // Update monsters
    this.updateMonsters(dt, dtMs, now);

    // Update effects, particles, floating numbers
    this.effects = this.effects.filter((e) => {
      e.ageMs += dtMs;
      return e.ageMs < e.durationMs;
    });
    this.particles = this.particles.filter((p) => {
      p.ageMs += dtMs;
      p.wx += p.vx * dt;
      p.wy += p.vy * dt;
      p.wz = Math.max(0, p.wz + p.vz * dt);
      p.vz -= 22 * dt;
      return p.ageMs < p.durationMs;
    });
    this.floats = this.floats.filter((f) => {
      f.ageMs += dtMs;
      f.wz += 24 * dt;
      return f.ageMs < f.durationMs;
    });

    // Smooth camera follow
    const iso = this.worldToIso(this.px, this.py);
    const lerp = Math.min(1, dt * 8.5);
    this.camX += (iso.x - this.camX) * lerp;
    this.camY += (iso.y - this.camY) * lerp;

    // Update hovered monster
    this.hoveredMonsterId = this.pickMonsterAtWorld(this.mouseWorldX, this.mouseWorldY)?.id || null;
  }

  private updateAutoHunt(now: number) {
    // Auto-drink potions
    if (this.hp < this.computed.maxHp * 0.42 && this.save.potions.hp > 0) {
      this.usePotion('hp');
    } else if (this.hp < this.computed.maxHp * 0.25 && this.save.potions.rejuv > 0) {
      this.usePotion('rejuv');
    }
    if (this.mp < this.computed.maxMp * 0.25 && this.save.potions.mp > 0) {
      this.usePotion('mp');
    }

    // Pick up nearby unique/rare items
    const nearbyDrop = this.drops.find((d) => Math.hypot(d.wx - this.px, d.wy - this.py) < 4.5);
    if (nearbyDrop) {
      this.moveTarget = { wx: nearbyDrop.wx, wy: nearbyDrop.wy };
      return;
    }

    const target = this.findNearestMonster(this.px, this.py, 45);
    if (!target) {
      this.moveTarget = { wx: 52, wy: 52 };
      return;
    }

    this.attackTargetId = target.id;
    const dist = Math.hypot(target.wx - this.px, target.wy - this.py);
    const hero = DIA_HEROES[this.save.heroClass];
    const skillOrder: DiaSkillKey[] = ['R', 'W', 'Q', 'E'];
    for (const sk of skillOrder) {
      const def = hero.skills[sk];
      if (now >= this.skillReadyAt[sk] && this.mp >= def.manaCost && dist <= def.range + 0.8) {
        this.mouseWorldX = target.wx;
        this.mouseWorldY = target.wy;
        this.castSkill(sk);
        break;
      }
    }
  }

  private updatePlayer(dt: number, now: number) {
    const hero = DIA_HEROES[this.save.heroClass];

    // Check Arrow keys / Mobile Joystick (Q/W/E/R are pure skill hotkeys; Left-click moves & attacks)
    let sx = this.joyVec.x;
    let sy = this.joyVec.y;
    if (this.keys.has('ArrowUp')) sy -= 1;
    if (this.keys.has('ArrowDown')) sy += 1;
    if (this.keys.has('ArrowLeft')) sx -= 1;
    if (this.keys.has('ArrowRight')) sx += 1;

    let moveX = 0;
    let moveY = 0;

    if (Math.hypot(sx, sy) > 0.1) {
      // Convert screen-space WASD vector into 2:1 isometric world direction
      const wx = sx + sy * 1.4;
      const wy = sy * 1.4 - sx;
      const len = Math.hypot(wx, wy) || 1;
      moveX = wx / len;
      moveY = wy / len;
      this.moveTarget = null;
      this.attackTargetId = null;
    } else if (this.mouseDownLeft && !this.attackTargetId) {
      this.moveTarget = { wx: this.mouseWorldX, wy: this.mouseWorldY };
    }

    // Attack targeted monster if selected
    if (this.attackTargetId) {
      const target = this.monsters.find((m) => m.id === this.attackTargetId && !m.dead);
      if (!target) {
        this.attackTargetId = null;
      } else {
        const dx = target.wx - this.px;
        const dy = target.wy - this.py;
        const dist = Math.hypot(dx, dy);
        this.facing = Math.atan2(dy, dx);
        if (dist <= hero.attackRange + target.radius) {
          this.moveTarget = null;
          if (now - this.lastAttackAt >= hero.attackCooldownMs) {
            this.performBasicAttack(target.wx, target.wy, now);
          }
        } else {
          moveX = dx / (dist || 1);
          moveY = dy / (dist || 1);
        }
      }
    } else if (this.moveTarget && moveX === 0 && moveY === 0) {
      const dx = this.moveTarget.wx - this.px;
      const dy = this.moveTarget.wy - this.py;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.22) {
        this.moveTarget = null;
      } else {
        moveX = dx / dist;
        moveY = dy / dist;
      }
    }

    if (moveX !== 0 || moveY !== 0) {
      const step = this.computed.moveSpeed * dt;
      const nx = this.px + moveX * step;
      const ny = this.py + moveY * step;
      if (this.isWalkable(nx, this.py)) this.px = nx;
      if (this.isWalkable(this.px, ny)) this.py = ny;
      this.facing = Math.atan2(moveY, moveX);
      this.animPhase += dt * 11;
      this.revealFog(this.px, this.py, 8);
    }

    // Auto-pickup nearby drops & interact with shrines/barrels
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (Math.hypot(d.wx - this.px, d.wy - this.py) < 1.15) {
        this.collectDrop(i);
      }
    }

    for (const p of this.props) {
      if ((p.kind === 'shrine_hp' || p.kind === 'shrine_mp') && !p.used) {
        if (Math.hypot(p.wx - this.px, p.wy - this.py) < 1.5) {
          p.used = true;
          diaAudio.playLevelUp();
          if (p.kind === 'shrine_hp') {
            this.hp = this.computed.maxHp;
            this.showToast('생명의 성소 축복 — 생명력 완전 회복!', '#ef4444');
          } else {
            this.mp = this.computed.maxMp;
            this.showToast('마나의 성소 축복 — 마나 완전 회복!', '#60a5fa');
          }
          this.spawnParticles(p.wx, p.wy, p.kind === 'shrine_hp' ? '#ef4444' : '#38bdf8', 16);
        }
      }
    }
  }

  private performBasicAttack(tx: number, ty: number, now: number) {
    const hero = DIA_HEROES[this.save.heroClass];
    this.lastAttackAt = now;
    this.swingUntil = now + 200;
    const angle = Math.atan2(ty - this.py, tx - this.px);
    this.facing = angle;

    const isCrit = Math.random() * 100 < this.computed.critChance;
    const dmg = Math.round(this.computed.attackPower * (0.9 + Math.random() * 0.22) * (isCrit ? 1.85 : 1.0));

    if (hero.isRanged) {
      diaAudio.playSpell(this.save.heroClass === 'celia' ? 'frost' : 'fire');
      const speed = 13.5;
      this.projectiles.push({
        id: `p_${now}_${Math.random()}`,
        fromPlayer: true,
        wx: this.px + Math.cos(angle) * 0.4,
        wy: this.py + Math.sin(angle) * 0.4,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        damage: dmg,
        crit: isCrit,
        color: hero.primaryColor,
        accent: hero.accentColor,
        radius: 0.48,
        pierce: false,
        hitIds: new Set(),
        kind: 'bolt',
        lifeMs: 0,
        maxLifeMs: 950,
        slow: this.save.heroClass === 'celia',
        burn: this.save.heroClass === 'ignis',
      });
    } else {
      diaAudio.playSlash();
      this.effects.push({
        wx: this.px + Math.cos(angle) * 0.9,
        wy: this.py + Math.sin(angle) * 0.9,
        maxRadius: 1.55,
        color: hero.primaryColor,
        accent: hero.accentColor,
        ageMs: 0,
        durationMs: 180,
        kind: 'slash',
        angle,
      });

      // Melee cleave arc
      for (const m of this.monsters) {
        if (m.dead) continue;
        const dist = Math.hypot(m.wx - this.px, m.wy - this.py);
        if (dist <= hero.attackRange + m.radius + 0.35) {
          this.damageMonster(m, dmg, isCrit, now);
        }
      }
      this.checkBarrelHits(this.px + Math.cos(angle) * 1.1, this.py + Math.sin(angle) * 1.1, 1.4);
    }
  }

  private executeSkillEffect(skill: DiaSkillDef, tx: number, ty: number, now: number) {
    const isCrit = Math.random() * 100 < this.computed.critChance + 10;
    const dmg = Math.round(this.computed.attackPower * skill.damageMult * (isCrit ? 1.75 : 1.0));
    const angle = Math.atan2(ty - this.py, tx - this.px);

    if (skill.kind === 'whirl' || skill.kind === 'nova' || skill.kind === 'cry') {
      diaAudio.playSpell(skill.kind === 'nova' ? 'holy' : 'physical');
      this.effects.push({
        wx: this.px,
        wy: this.py,
        maxRadius: skill.radius,
        color: skill.color,
        accent: skill.accent,
        ageMs: 0,
        durationMs: skill.kind === 'nova' ? 460 : 320,
        kind: 'ring',
      });
      this.triggerShake(skill.kind === 'nova' ? 7 : 4, 220);

      for (const m of this.monsters) {
        if (m.dead) continue;
        if (Math.hypot(m.wx - this.px, m.wy - this.py) <= skill.radius + m.radius) {
          this.damageMonster(m, dmg, isCrit, now);
        }
      }
      this.checkBarrelHits(this.px, this.py, skill.radius);

      if (skill.id === 'kadan_nova' || skill.kind === 'cry') {
        const heal = Math.round(this.computed.maxHp * (skill.kind === 'cry' ? 0.28 : 0.2));
        this.hp = Math.min(this.computed.maxHp, this.hp + heal);
        this.addFloat(this.px, this.py, `+${heal} HP`, '#4ade80', 1.1);
      }
    } else if (skill.kind === 'orbit') {
      // Classic Diablo 2 Blessed Hammer spiral!
      diaAudio.playSpell('holy');
      for (let i = 0; i < 3; i++) {
        this.projectiles.push({
          id: `ham_${now}_${i}`,
          fromPlayer: true,
          wx: this.px,
          wy: this.py,
          vx: 0,
          vy: 0,
          damage: dmg,
          crit: isCrit,
          color: skill.color,
          accent: skill.accent,
          radius: 0.65,
          pierce: true,
          hitIds: new Set(),
          kind: 'hammer',
          lifeMs: 0,
          maxLifeMs: 2200,
          orbitAngle: angle + (Math.PI * 2 * i) / 3,
          orbitRadius: 0.6,
          originX: this.px,
          originY: this.py,
        });
      }
    } else if (skill.kind === 'dash' || skill.kind === 'teleport') {
      diaAudio.playSpell(skill.kind === 'teleport' ? 'frost' : 'physical');
      const dist = Math.min(skill.range, Math.hypot(tx - this.px, ty - this.py) || skill.range * 0.7);
      const steps = 10;
      let destX = this.px;
      let destY = this.py;
      for (let s = 1; s <= steps; s++) {
        const cx = this.px + Math.cos(angle) * (dist * (s / steps));
        const cy = this.py + Math.sin(angle) * (dist * (s / steps));
        if (this.isWalkable(cx, cy)) {
          destX = cx;
          destY = cy;
        } else if (skill.kind === 'dash') {
          break;
        }
      }
      this.spawnParticles(this.px, this.py, skill.color, 10);
      this.px = destX;
      this.py = destY;
      this.revealFog(this.px, this.py, 8);
      this.moveTarget = null;
      this.effects.push({
        wx: this.px,
        wy: this.py,
        maxRadius: skill.radius,
        color: skill.color,
        accent: skill.accent,
        ageMs: 0,
        durationMs: 320,
        kind: 'ring',
      });
      this.triggerShake(5, 180);
      for (const m of this.monsters) {
        if (m.dead) continue;
        if (Math.hypot(m.wx - this.px, m.wy - this.py) <= skill.radius + m.radius) {
          this.damageMonster(m, dmg, isCrit, now);
        }
      }
    } else if (skill.kind === 'orb' || skill.kind === 'boulder') {
      diaAudio.playSpell(skill.kind === 'orb' ? 'frost' : 'fire');
      const speed = skill.kind === 'orb' ? 6.5 : 8.2;
      this.projectiles.push({
        id: `orb_${now}`,
        fromPlayer: true,
        wx: this.px,
        wy: this.py,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        damage: dmg,
        crit: isCrit,
        color: skill.color,
        accent: skill.accent,
        radius: 0.85,
        pierce: true,
        hitIds: new Set(),
        kind: skill.kind,
        lifeMs: 0,
        maxLifeMs: 1350,
        shardTimer: 0,
        slow: skill.kind === 'orb',
        burn: skill.kind === 'boulder',
      });
    } else if (skill.kind === 'chain') {
      diaAudio.playSpell('lightning');
      const hitSet = new Set<string>();
      const points: Array<{ wx: number; wy: number }> = [{ wx: this.px, wy: this.py }];
      let curX = this.px;
      let curY = this.py;
      for (let bounce = 0; bounce < 5; bounce++) {
        let best: DiaMonster | null = null;
        let bestD = bounce === 0 ? skill.range : skill.radius;
        for (const m of this.monsters) {
          if (m.dead || hitSet.has(m.id)) continue;
          const d = Math.hypot(m.wx - curX, m.wy - curY);
          if (d < bestD) {
            bestD = d;
            best = m;
          }
        }
        if (!best) break;
        hitSet.add(best.id);
        points.push({ wx: best.wx, wy: best.wy });
        this.damageMonster(best, Math.round(dmg * (1 - bounce * 0.08)), isCrit, now);
        curX = best.wx;
        curY = best.wy;
      }
      if (points.length === 1) {
        points.push({ wx: this.px + Math.cos(angle) * 4.5, wy: this.py + Math.sin(angle) * 4.5 });
      }
      this.effects.push({
        wx: this.px,
        wy: this.py,
        maxRadius: 1,
        color: skill.color,
        accent: skill.accent,
        ageMs: 0,
        durationMs: 280,
        kind: 'lightning',
        points,
      });
    } else if (skill.kind === 'meteor' || skill.kind === 'wall') {
      diaAudio.playSpell('fire');
      const clampedDist = Math.min(skill.range, Math.hypot(tx - this.px, ty - this.py));
      const mx = this.px + Math.cos(angle) * clampedDist;
      const my = this.py + Math.sin(angle) * clampedDist;
      this.effects.push({
        wx: mx,
        wy: my,
        maxRadius: skill.radius,
        color: skill.color,
        accent: skill.accent,
        ageMs: 0,
        durationMs: 560,
        kind: 'meteor',
      });
      this.triggerShake(9, 320);
      this.spawnParticles(mx, my, '#f97316', 22);
      for (const m of this.monsters) {
        if (m.dead) continue;
        if (Math.hypot(m.wx - mx, m.wy - my) <= skill.radius + m.radius) {
          m.burnUntil = now + 3000;
          this.damageMonster(m, dmg, isCrit, now);
        }
      }
      this.checkBarrelHits(mx, my, skill.radius);
    }
  }

  private updateProjectiles(dt: number, dtMs: number, now: number) {
    const next: Projectile[] = [];
    for (const p of this.projectiles) {
      p.lifeMs += dtMs;
      if (p.lifeMs >= p.maxLifeMs) {
        if (p.kind === 'boulder' || p.kind === 'orb') {
          this.effects.push({
            wx: p.wx,
            wy: p.wy,
            maxRadius: 2.2,
            color: p.color,
            accent: p.accent,
            ageMs: 0,
            durationMs: 300,
            kind: 'ring',
          });
        }
        continue;
      }

      if (p.kind === 'hammer' && p.originX !== undefined && p.originY !== undefined) {
        p.orbitAngle = (p.orbitAngle || 0) + dt * 5.2;
        p.orbitRadius = (p.orbitRadius || 0.6) + dt * 1.9;
        p.wx = p.originX + Math.cos(p.orbitAngle) * p.orbitRadius;
        p.wy = p.originY + Math.sin(p.orbitAngle) * p.orbitRadius;
      } else {
        p.wx += p.vx * dt;
        p.wy += p.vy * dt;
      }

      // Frozen Orb radiating shards
      if (p.kind === 'orb') {
        p.shardTimer = (p.shardTimer || 0) + dtMs;
        if (p.shardTimer >= 160) {
          p.shardTimer = 0;
          const shardAng = (p.lifeMs * 0.02) % (Math.PI * 2);
          for (let s = 0; s < 2; s++) {
            const ang = shardAng + s * Math.PI;
            next.push({
              id: `sh_${now}_${Math.random()}`,
              fromPlayer: true,
              wx: p.wx,
              wy: p.wy,
              vx: Math.cos(ang) * 11,
              vy: Math.sin(ang) * 11,
              damage: Math.round(p.damage * 0.42),
              crit: false,
              color: '#7dd3fc',
              accent: '#ffffff',
              radius: 0.35,
              pierce: false,
              hitIds: new Set(),
              kind: 'bolt',
              lifeMs: 0,
              maxLifeMs: 360,
              slow: true,
            });
          }
        }
      }

      if (p.kind !== 'hammer' && !this.isTilePassable(Math.floor(p.wx), Math.floor(p.wy))) {
        this.spawnParticles(p.wx, p.wy, p.color, 5);
        continue;
      }

      let alive = true;
      if (p.fromPlayer) {
        for (const m of this.monsters) {
          if (m.dead || p.hitIds.has(m.id)) continue;
          if (Math.hypot(m.wx - p.wx, m.wy - p.wy) <= p.radius + m.radius) {
            p.hitIds.add(m.id);
            if (p.slow) m.slowUntil = now + 2600;
            if (p.burn) m.burnUntil = now + 2500;
            this.damageMonster(m, p.damage, p.crit, now);
            if (!p.pierce) {
              alive = false;
              break;
            }
          }
        }
        this.checkBarrelHits(p.wx, p.wy, p.radius + 0.5);
      } else if (!this.dead) {
        if (Math.hypot(this.px - p.wx, this.py - p.wy) <= p.radius + 0.45) {
          this.damagePlayer(p.damage);
          alive = false;
        }
      }

      if (alive) next.push(p);
    }
    this.projectiles = next;
  }

  private updateMonsters(dt: number, dtMs: number, now: number) {
    const inCamp = Math.hypot(this.px - CAMP_X, this.py - CAMP_Y) <= CAMP_RADIUS;

    for (const m of this.monsters) {
      if (m.dead) {
        if (now >= m.respawnAt) {
          m.dead = false;
          m.hp = m.maxHp;
          m.wx = m.spawnX;
          m.wy = m.spawnY;
        }
        continue;
      }

      // Burn DoT
      if (now < m.burnUntil && Math.floor(now / 500) !== Math.floor((now - dtMs) / 500)) {
        const burnDmg = Math.max(3, Math.round(this.computed.attackPower * 0.18));
        this.damageMonster(m, burnDmg, false, now);
        if (m.dead) continue;
      }

      const distToPlayer = Math.hypot(this.px - m.wx, this.py - m.wy);
      const speedMult = now < m.slowUntil ? 0.5 : 1.0;

      if (!this.dead && !inCamp && distToPlayer <= m.aggroRange) {
        const dx = this.px - m.wx;
        const dy = this.py - m.wy;
        m.facing = Math.atan2(dy, dx);

        if (distToPlayer <= m.attackRange) {
          if (now - m.lastAttackAt >= m.attackCooldownMs) {
            m.lastAttackAt = now;
            if (m.isRanged) {
              const spd = 8.2;
              this.projectiles.push({
                id: `ep_${now}_${Math.random()}`,
                fromPlayer: false,
                wx: m.wx,
                wy: m.wy,
                vx: (dx / (distToPlayer || 1)) * spd,
                vy: (dy / (distToPlayer || 1)) * spd,
                damage: m.atk,
                crit: false,
                color: m.accentColor,
                accent: '#ffffff',
                radius: 0.35,
                pierce: false,
                hitIds: new Set(),
                kind: 'enemy_bolt',
                lifeMs: 0,
                maxLifeMs: 1300,
              });
            } else {
              this.damagePlayer(m.atk);
            }
          }
        } else {
          const step = m.speed * speedMult * dt;
          const nx = m.wx + (dx / (distToPlayer || 1)) * step;
          const ny = m.wy + (dy / (distToPlayer || 1)) * step;
          if (Math.hypot(nx - CAMP_X, ny - CAMP_Y) > CAMP_RADIUS + 0.5) {
            if (this.isWalkable(nx, m.wy)) m.wx = nx;
            if (this.isWalkable(m.wx, ny)) m.wy = ny;
          }
          m.animPhase += dt * 8;
        }
      } else {
        // Gentle leash back to spawn
        const sdx = m.spawnX - m.wx;
        const sdy = m.spawnY - m.wy;
        const sd = Math.hypot(sdx, sdy);
        if (sd > 1.2) {
          const step = m.speed * 0.6 * dt;
          m.wx += (sdx / sd) * step;
          m.wy += (sdy / sd) * step;
          m.animPhase += dt * 5;
        }
      }
    }
  }

  private damageMonster(m: DiaMonster, amount: number, isCrit: boolean, now: number) {
    if (m.dead) return;
    m.hp -= amount;
    m.hitFlashUntil = now + 110;
    diaAudio.playHit(isCrit);
    this.addFloat(
      m.wx + (Math.random() - 0.5) * 0.3,
      m.wy + (Math.random() - 0.5) * 0.3,
      isCrit ? `${amount}!` : `${amount}`,
      isCrit ? '#facc15' : '#f8fafc',
      isCrit ? 1.25 : 0.95,
    );
    this.spawnParticles(m.wx, m.wy, isCrit ? '#facc15' : '#dc2626', isCrit ? 9 : 4);

    if (this.computed.lifesteal > 0) {
      const leech = Math.max(1, Math.round((amount * this.computed.lifesteal) / 100));
      this.hp = Math.min(this.computed.maxHp, this.hp + leech);
    }

    if (m.hp <= 0) {
      m.hp = 0;
      m.dead = true;
      m.deathAt = now;
      m.respawnAt = now + (m.tier === 'boss' ? 45000 : 18000);
      this.onMonsterKilled(m);
    }
  }

  private damagePlayer(rawDmg: number) {
    if (this.dead) return;
    const mitigation = this.computed.armor / (this.computed.armor + 120);
    const dmg = Math.max(1, Math.round(rawDmg * (1 - mitigation)));
    this.hp = Math.max(0, this.hp - dmg);
    this.addFloat(this.px, this.py, `-${dmg}`, '#ef4444', 1.0);
    this.triggerShake(3.5, 120);

    if (this.hp <= 0) {
      this.dead = true;
      this.autoHunt = false;
      diaAudio.playDeath();
      this.showToast('영웅이 쓰러졌습니다. 야영지에서 부활하세요.', '#ef4444');
      this.emitHud(true);
    }
  }

  private onMonsterKilled(m: DiaMonster) {
    this.save.kills += 1;
    this.gainXp(m.xpReward);
    this.spawnParticles(m.wx, m.wy, '#991b1b', m.tier === 'boss' ? 28 : 12);

    // Gold drop
    const goldAmt = Math.round(m.goldReward * (0.8 + Math.random() * 0.45));
    this.spawnDrop(m.wx + 0.3, m.wy - 0.2, 'gold', goldAmt);

    // Potion drop
    if (Math.random() < (m.tier === 'boss' ? 1 : 0.24)) {
      const r = Math.random();
      this.spawnDrop(m.wx - 0.35, m.wy + 0.25, r < 0.5 ? 'hp_potion' : r < 0.85 ? 'mp_potion' : 'rejuv_potion');
    }

    // Equipment drop
    const itemChance = m.tier === 'boss' ? 1.0 : m.tier === 'unique' ? 0.85 : m.tier === 'champion' ? 0.45 : 0.16;
    if (Math.random() < itemChance) {
      const actNum = DIA_ACTS[this.save.actId].actNumber;
      const ilvl = Math.max(1, actNum * 3 - 2 + Math.floor(this.save.level * 0.5));
      const forceRarity = m.tier === 'boss' ? 'unique' : m.tier === 'unique' && Math.random() < 0.45 ? 'rare' : undefined;
      const item = generateDiaItem(ilvl, forceRarity, this.computed.magicFind);
      this.spawnItemDrop(m.wx, m.wy + 0.35, item);
      if (item.rarity === 'unique' || item.rarity === 'rare') {
        diaAudio.playUniqueDrop();
      }
    }

    if (m.tier === 'boss') {
      if (!this.save.defeatedBosses.includes(this.save.actId)) {
        this.save.defeatedBosses.push(this.save.actId);
      }
      diaAudio.playLevelUp();
      this.triggerShake(11, 450);
      this.showToast(`${m.name} 처치! 유니크 전리품이 드롭되었습니다!`, '#d4af37');
      this.persistNow();
    } else {
      this.persistDebounced();
    }
  }

  private gainXp(amount: number) {
    this.save.xp += amount;
    let needed = xpRequiredForLevel(this.save.level);
    let leveled = false;
    while (this.save.xp >= needed) {
      this.save.xp -= needed;
      this.save.level += 1;
      this.save.stats.statPoints += 5;
      needed = xpRequiredForLevel(this.save.level);
      leveled = true;
    }
    if (leveled) {
      this.recomputeStats(true);
      diaAudio.playLevelUp();
      this.effects.push({
        wx: this.px,
        wy: this.py,
        maxRadius: 3.2,
        color: '#facc15',
        accent: '#ffffff',
        ageMs: 0,
        durationMs: 700,
        kind: 'ring',
      });
      this.addFloat(this.px, this.py, `LEVEL UP! Lv.${this.save.level}`, '#facc15', 1.45);
      this.showToast(`레벨 업! Lv.${this.save.level} (스탯 포인트 +5)`, '#facc15');
      this.persistNow();
    }
  }

  private spawnDrop(wx: number, wy: number, kind: 'gold' | 'hp_potion' | 'mp_potion' | 'rejuv_potion', amount = 1) {
    const label =
      kind === 'gold'
        ? `${amount} 골드`
        : kind === 'hp_potion'
          ? '생명력 물약'
          : kind === 'mp_potion'
            ? '마나 물약'
            : '활력 물약';
    const color =
      kind === 'gold' ? '#facc15' : kind === 'hp_potion' ? '#f87171' : kind === 'mp_potion' ? '#60a5fa' : '#c084fc';
    this.drops.push({
      id: `dr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      wx,
      wy,
      kind,
      amount,
      label,
      color,
      spawnedAt: performance.now(),
    });
  }

  private spawnItemDrop(wx: number, wy: number, item: DiaItem) {
    this.drops.push({
      id: `dr_${item.uid}`,
      wx,
      wy,
      kind: 'item',
      item,
      label: item.name,
      color: DIA_RARITY_COLORS[item.rarity],
      spawnedAt: performance.now(),
    });
  }

  private collectDrop(index: number) {
    const drop = this.drops[index];
    if (!drop) return;
    if (drop.kind === 'gold') {
      this.save.gold += drop.amount || 0;
      diaAudio.playGold();
      this.addFloat(this.px, this.py, `+${drop.amount}G`, '#facc15', 0.9);
      this.drops.splice(index, 1);
    } else if (drop.kind === 'hp_potion') {
      this.save.potions.hp += 1;
      diaAudio.playPotion();
      this.drops.splice(index, 1);
    } else if (drop.kind === 'mp_potion') {
      this.save.potions.mp += 1;
      diaAudio.playPotion();
      this.drops.splice(index, 1);
    } else if (drop.kind === 'rejuv_potion') {
      this.save.potions.rejuv += 1;
      diaAudio.playPotion();
      this.drops.splice(index, 1);
    } else if (drop.kind === 'item' && drop.item) {
      if (this.save.inventory.length >= 24) {
        this.showToast('인벤토리가 가득 찼습니다 (I 키로 정리)', '#f87171');
        return;
      }
      this.save.inventory.push(drop.item);
      if (drop.item.rarity === 'unique') diaAudio.playUniqueDrop();
      else diaAudio.playGold();
      this.showToast(`획득: ${drop.item.name}`, DIA_RARITY_COLORS[drop.item.rarity]);
      this.drops.splice(index, 1);
    }
    this.persistDebounced();
  }

  private checkBarrelHits(wx: number, wy: number, radius: number) {
    for (let i = this.props.length - 1; i >= 0; i--) {
      const p = this.props[i];
      if (p.kind !== 'barrel') continue;
      if (Math.hypot(p.wx - wx, p.wy - wy) <= radius) {
        this.props.splice(i, 1);
        this.spawnParticles(p.wx, p.wy, '#a16207', 10);
        if (Math.random() < 0.7) this.spawnDrop(p.wx, p.wy, 'gold', 15 + Math.floor(Math.random() * 25));
        else this.spawnDrop(p.wx, p.wy, 'hp_potion');
      }
    }
  }

  // ---- Rendering ----

  private render(now: number) {
    const ctx = this.ctx;
    const act = DIA_ACTS[this.save.actId];

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#070608';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Camera shake offset
    let sxOff = 0;
    let syOff = 0;
    if (this.shakeMs > 0) {
      sxOff = (Math.random() - 0.5) * this.shakeMag * 2;
      syOff = (Math.random() - 0.5) * this.shakeMag * 2;
    }
    ctx.translate(sxOff, syOff);

    // 1. Render visible isometric ground tiles
    const minTileX = Math.max(0, Math.floor(this.px - 16));
    const maxTileX = Math.min(MAP_SIZE - 1, Math.ceil(this.px + 16));
    const minTileY = Math.max(0, Math.floor(this.py - 16));
    const maxTileY = Math.min(MAP_SIZE - 1, Math.ceil(this.py + 16));

    const wallRenderQueue: Array<{ depth: number; draw: () => void }> = [];

    for (let ty = minTileY; ty <= maxTileY; ty++) {
      for (let tx = minTileX; tx <= maxTileX; tx++) {
        const sc = this.worldToScreen(tx, ty);
        if (sc.x < -TILE_W || sc.x > this.viewW + TILE_W || sc.y < -TILE_H * 2 || sc.y > this.viewH + TILE_H * 2) {
          continue;
        }
        const tile = this.tiles[ty * MAP_SIZE + tx];
        const h = hash2d(tx, ty, act.actNumber * 17);

        if (tile === T_WALL) {
          wallRenderQueue.push({
            depth: tx + ty,
            draw: () => this.drawIsoWallBlock(ctx, sc.x, sc.y, act.palette),
          });
          continue;
        }

        let fill = act.palette.tileA;
        if (tile === T_ROAD) fill = act.palette.road;
        else if (tile === T_WATER) fill = act.palette.water;
        else if (h > 0.66) fill = act.palette.tileB;
        else if (h < 0.28) fill = act.palette.tileC;

        this.drawDiamond(ctx, sc.x, sc.y, TILE_W, TILE_H, fill, 'rgba(0,0,0,0.22)');

        // Subtle gothic tile details
        if (tile === T_WATER) {
          const shimmer = 0.25 + 0.2 * Math.sin(now * 0.004 + tx + ty);
          ctx.fillStyle = act.id === 'act4_sanctum' ? `rgba(251, 146, 60, ${shimmer})` : `rgba(125, 211, 252, ${shimmer * 0.5})`;
          ctx.beginPath();
          ctx.ellipse(sc.x, sc.y, 12, 5, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (tile === T_ROAD && h > 0.55) {
          ctx.fillStyle = 'rgba(255,240,210,0.06)';
          ctx.fillRect(sc.x - 6, sc.y - 2, 12, 4);
        }
      }
    }

    // 2. Render ground effects (rings, click ripples, meteor craters)
    for (const e of this.effects) {
      const sc = this.worldToScreen(e.wx, e.wy);
      const t = e.ageMs / e.durationMs;
      if (e.kind === 'click') {
        const r = 10 + t * 26;
        ctx.strokeStyle = `rgba(250, 204, 21, ${1 - t})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, r, r * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.kind === 'ring' || e.kind === 'portal_flash') {
        const r = e.maxRadius * TILE_W * 0.45 * (0.25 + t * 0.85);
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - t);
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, r, r * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = e.accent;
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.24);
        ctx.fill();
        ctx.restore();
      } else if (e.kind === 'meteor') {
        const r = e.maxRadius * TILE_W * 0.46;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - t);
        const grad = ctx.createRadialGradient(sc.x, sc.y, 4, sc.x, sc.y, r);
        grad.addColorStop(0, '#fef08a');
        grad.addColorStop(0.45, '#f97316');
        grad.addColorStop(1, 'rgba(153, 27, 27, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(sc.x, sc.y, r, r * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (e.kind === 'slash') {
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - t);
        ctx.strokeStyle = e.accent;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y - 16, 28 + t * 14, (e.angle || 0) - 0.9, (e.angle || 0) + 0.9);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. Depth-sorted (Y-sorted) 2.5D entities
    const drawList: Array<{ depth: number; draw: () => void }> = [...wallRenderQueue];

    // Town portal
    if (this.townPortal) {
      const tp = this.townPortal;
      drawList.push({
        depth: tp.wx + tp.wy,
        draw: () => this.drawTownPortal(ctx, tp.wx, tp.wy, now),
      });
    }

    // Props
    for (const p of this.props) {
      if (Math.abs(p.wx - this.px) > 16 || Math.abs(p.wy - this.py) > 16) continue;
      drawList.push({
        depth: p.wx + p.wy,
        draw: () => this.drawProp(ctx, p, now),
      });
    }

    // Monsters
    for (const m of this.monsters) {
      if (m.dead) continue;
      if (Math.abs(m.wx - this.px) > 16 || Math.abs(m.wy - this.py) > 16) continue;
      drawList.push({
        depth: m.wx + m.wy,
        draw: () => this.drawMonster(ctx, m, now),
      });
    }

    // Hero
    drawList.push({
      depth: this.px + this.py,
      draw: () => this.drawHero(ctx, now),
    });

    drawList.sort((a, b) => a.depth - b.depth);
    for (const item of drawList) item.draw();

    // 4. Projectiles & Lightning bolts
    for (const p of this.projectiles) {
      const sc = this.worldToScreen(p.wx, p.wy);
      ctx.save();
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 12;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y - 20, p.kind === 'orb' || p.kind === 'boulder' ? 11 : p.kind === 'hammer' ? 8 : 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y - 20, p.kind === 'orb' ? 5 : 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const e of this.effects) {
      if (e.kind !== 'lightning' || !e.points || e.points.length < 2) continue;
      const t = e.ageMs / e.durationMs;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = '#93c5fd';
      ctx.shadowColor = '#3b82f6';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      e.points.forEach((pt, idx) => {
        const sc = this.worldToScreen(pt.wx, pt.wy);
        if (idx === 0) ctx.moveTo(sc.x, sc.y - 24);
        else {
          const midX = sc.x + (Math.random() - 0.5) * 18;
          const midY = sc.y - 24 + (Math.random() - 0.5) * 14;
          ctx.lineTo(midX, midY);
          ctx.lineTo(sc.x, sc.y - 24);
        }
      });
      ctx.stroke();
      ctx.restore();
    }

    // 5. Particles
    for (const pt of this.particles) {
      const sc = this.worldToScreen(pt.wx, pt.wy);
      const alpha = Math.max(0, 1 - pt.ageMs / pt.durationMs);
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = alpha;
      ctx.fillRect(sc.x - pt.size * 0.5, sc.y - pt.wz - pt.size * 0.5, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // 6. Diablo 2 Atmospheric Torchlight Vignette
    const heroSc = this.worldToScreen(this.px, this.py);
    const flicker = 1 + Math.sin(now * 0.008) * 0.035;
    const lightR = Math.min(this.viewW, this.viewH) * 0.62 * flicker;
    const vig = ctx.createRadialGradient(heroSc.x, heroSc.y - 20, lightR * 0.25, heroSc.x, heroSc.y - 20, lightR * 1.35);
    vig.addColorStop(0, 'rgba(255, 200, 120, 0.06)');
    vig.addColorStop(0.5, 'rgba(0, 0, 0, 0.14)');
    vig.addColorStop(1, act.palette.fogTint);
    ctx.fillStyle = vig;
    ctx.fillRect(-30, -30, this.viewW + 60, this.viewH + 60);

    // 7. Ground Loot Plates (Diablo 2 iconic floating dark boxes)
    this.dropRects = [];
    ctx.font = '700 12px Georgia, serif';
    for (const d of this.drops) {
      const sc = this.worldToScreen(d.wx, d.wy);
      if (sc.x < -120 || sc.x > this.viewW + 120 || sc.y < -60 || sc.y > this.viewH + 60) continue;

      // Ground sparkle
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, 4, 0, Math.PI * 2);
      ctx.fill();

      const tw = ctx.measureText(d.label).width;
      const bw = tw + 14;
      const bh = 21;
      const bx = sc.x - bw * 0.5;
      const by = sc.y - 30;
      ctx.fillStyle = 'rgba(8, 6, 7, 0.88)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = d.kind === 'item' && d.item?.rarity === 'unique' ? '#d4af37' : 'rgba(148, 124, 86, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = d.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(d.label, sc.x, by + bh * 0.5 + 0.5);

      this.dropRects.push({ drop: d, x: bx, y: by, w: bw, h: bh });
    }

    // 8. Floating damage numbers
    for (const f of this.floats) {
      const sc = this.worldToScreen(f.wx, f.wy);
      const alpha = Math.max(0, 1 - f.ageMs / f.durationMs);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${Math.round(14 * f.scale)}px ui-monospace, Menlo, monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000';
      ctx.fillText(f.text, sc.x + 1, sc.y - 38 - f.wz + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, sc.x, sc.y - 38 - f.wz);
      ctx.restore();
    }

    // 9. Diablo 2 Transparent Overlay Automap (Tab)
    if (this.showAutomap) {
      this.drawAutomapOverlay(ctx);
    }

    ctx.restore();
  }

  private drawDiamond(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    w: number,
    h: number,
    fill: string,
    stroke?: string,
  ) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - h * 0.5);
    ctx.lineTo(cx + w * 0.5, cy);
    ctx.lineTo(cx, cy + h * 0.5);
    ctx.lineTo(cx - w * 0.5, cy);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  private drawIsoWallBlock(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    pal: { wallTop: string; wallLeft: string; wallRight: string },
  ) {
    const hw = TILE_W * 0.5;
    const hh = TILE_H * 0.5;
    const height = 34;

    // Left face
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx, cy + hh - height);
    ctx.lineTo(cx - hw, cy - height);
    ctx.closePath();
    ctx.fillStyle = pal.wallLeft;
    ctx.fill();

    // Right face
    ctx.beginPath();
    ctx.moveTo(cx + hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx, cy + hh - height);
    ctx.lineTo(cx + hw, cy - height);
    ctx.closePath();
    ctx.fillStyle = pal.wallRight;
    ctx.fill();

    // Top face
    this.drawDiamond(ctx, cx, cy - height, TILE_W, TILE_H, pal.wallTop, 'rgba(0,0,0,0.35)');
  }

  private drawHero(ctx: CanvasRenderingContext2D, now: number) {
    const sc = this.worldToScreen(this.px, this.py);
    const hero = DIA_HEROES[this.save.heroClass];
    const bob = Math.sin(this.animPhase) * 2.5;

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y + 2, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Paladin holy aura ring
    if (this.save.heroClass === 'kadan') {
      ctx.strokeStyle = `rgba(250, 204, 21, ${0.35 + 0.15 * Math.sin(now * 0.006)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(sc.x, sc.y + 1, 24, 12, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Cloak
    ctx.fillStyle = hero.cloakColor;
    ctx.beginPath();
    ctx.moveTo(sc.x, sc.y - 34 + bob);
    ctx.lineTo(sc.x - 13, sc.y - 4 + bob);
    ctx.lineTo(sc.x + 13, sc.y - 4 + bob);
    ctx.closePath();
    ctx.fill();

    // Torso armor
    ctx.fillStyle = hero.primaryColor;
    ctx.fillRect(sc.x - 8, sc.y - 28 + bob, 16, 17);

    // Head / Helm
    ctx.fillStyle = '#e7d5be';
    ctx.beginPath();
    ctx.arc(sc.x, sc.y - 35 + bob, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hero.primaryColor;
    ctx.beginPath();
    ctx.arc(sc.x, sc.y - 37 + bob, 8, Math.PI, 0);
    ctx.fill();

    // Weapon
    const swinging = now < this.swingUntil;
    const dirX = Math.cos(this.facing);
    const dirY = Math.sin(this.facing);
    const wx = sc.x + (dirX - dirY) * 12;
    const wy = sc.y - 22 + bob + (dirX + dirY) * 6;
    ctx.strokeStyle = swinging ? '#fef08a' : hero.accentColor;
    ctx.lineWidth = swinging ? 4 : 3;
    ctx.beginPath();
    ctx.moveTo(sc.x + (dirX >= 0 ? 7 : -7), sc.y - 20 + bob);
    ctx.lineTo(wx + (swinging ? 8 : 0), wy - (swinging ? 12 : 6));
    ctx.stroke();
  }

  private drawMonster(ctx: CanvasRenderingContext2D, m: DiaMonster, now: number) {
    const sc = this.worldToScreen(m.wx, m.wy);
    const scale = m.tier === 'boss' ? 1.65 : m.tier === 'unique' ? 1.25 : m.tier === 'champion' ? 1.12 : 1.0;
    const bob = Math.sin(m.animPhase) * 2;
    const hitFlash = now < m.hitFlashUntil;

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y + 2, 14 * scale, 7 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Elite / Boss aura
    if (m.tier === 'boss' || m.tier === 'unique') {
      ctx.strokeStyle = m.tier === 'boss' ? 'rgba(220, 38, 38, 0.7)' : 'rgba(250, 204, 21, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(sc.x, sc.y + 1, 22 * scale, 11 * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Body
    ctx.fillStyle = hitFlash ? '#ffffff' : now < m.slowUntil ? '#60a5fa' : m.bodyColor;
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y - 16 * scale + bob, 11 * scale, 14 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head / horns
    ctx.fillStyle = hitFlash ? '#ffffff' : m.accentColor;
    ctx.beginPath();
    ctx.arc(sc.x, sc.y - 31 * scale + bob, 6.5 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Glowing eyes
    ctx.fillStyle = m.tier === 'boss' ? '#fef08a' : '#ef4444';
    ctx.fillRect(sc.x - 3 * scale, sc.y - 32 * scale + bob, 2.2 * scale, 2.2 * scale);
    ctx.fillRect(sc.x + 1 * scale, sc.y - 32 * scale + bob, 2.2 * scale, 2.2 * scale);

    // Compact overhead HP bar when damaged
    if (m.hp < m.maxHp) {
      const bw = 34 * scale;
      const pct = Math.max(0, m.hp / m.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.8)';
      ctx.fillRect(sc.x - bw * 0.5, sc.y - 46 * scale, bw, 5);
      ctx.fillStyle = m.tier === 'boss' ? '#d4af37' : '#dc2626';
      ctx.fillRect(sc.x - bw * 0.5 + 1, sc.y - 46 * scale + 1, (bw - 2) * pct, 3);
    }
  }

  private drawProp(ctx: CanvasRenderingContext2D, p: DiaProp, now: number) {
    const sc = this.worldToScreen(p.wx, p.wy);

    if (p.kind === 'waypoint') {
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.004);
      this.drawDiamond(ctx, sc.x, sc.y, 56, 28, '#2d2621', '#8a6c3e');
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.45 + pulse * 0.45})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(sc.x, sc.y, 18, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
      ctx.font = '700 10px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('WAYPOINT', sc.x, sc.y - 18);
      return;
    }

    if (p.kind === 'campfire' || p.kind === 'brazier' || p.kind === 'lava_vent') {
      ctx.fillStyle = '#3a2d24';
      ctx.beginPath();
      ctx.ellipse(sc.x, sc.y, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      const flick = Math.sin(now * 0.015 + p.wx) * 4;
      const grad = ctx.createRadialGradient(sc.x, sc.y - 10, 2, sc.x, sc.y - 10, 32);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0.9)');
      grad.addColorStop(0.4, 'rgba(249, 115, 22, 0.6)');
      grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y - 10, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.moveTo(sc.x - 6, sc.y - 2);
      ctx.lineTo(sc.x, sc.y - 22 + flick);
      ctx.lineTo(sc.x + 6, sc.y - 2);
      ctx.closePath();
      ctx.fill();
      return;
    }

    if (p.kind === 'tree' || p.kind === 'dead_tree') {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.ellipse(sc.x, sc.y + 2, 18, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3b281c';
      ctx.fillRect(sc.x - 4, sc.y - 32, 8, 34);
      if (p.kind === 'tree') {
        ctx.fillStyle = '#1b3320';
        ctx.beginPath();
        ctx.moveTo(sc.x, sc.y - 68);
        ctx.lineTo(sc.x - 22, sc.y - 22);
        ctx.lineTo(sc.x + 22, sc.y - 22);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.strokeStyle = '#3b281c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sc.x, sc.y - 26);
        ctx.lineTo(sc.x - 14, sc.y - 44);
        ctx.moveTo(sc.x, sc.y - 22);
        ctx.lineTo(sc.x + 13, sc.y - 39);
        ctx.stroke();
      }
      return;
    }

    if (p.kind === 'pillar' || p.kind === 'obelisk') {
      ctx.fillStyle = '#3d3740';
      ctx.fillRect(sc.x - 9, sc.y - 52, 18, 54);
      ctx.fillStyle = '#574e5c';
      ctx.fillRect(sc.x - 11, sc.y - 56, 22, 6);
      return;
    }

    if (p.kind === 'tent') {
      ctx.fillStyle = '#5c3d2e';
      ctx.beginPath();
      ctx.moveTo(sc.x, sc.y - 44);
      ctx.lineTo(sc.x - 28, sc.y + 4);
      ctx.lineTo(sc.x + 28, sc.y + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#261811';
      ctx.beginPath();
      ctx.moveTo(sc.x, sc.y - 16);
      ctx.lineTo(sc.x - 9, sc.y + 4);
      ctx.lineTo(sc.x + 9, sc.y + 4);
      ctx.closePath();
      ctx.fill();
      return;
    }

    if (p.kind === 'shrine_hp' || p.kind === 'shrine_mp') {
      ctx.fillStyle = '#3a322d';
      ctx.fillRect(sc.x - 8, sc.y - 36, 16, 38);
      if (!p.used) {
        const col = p.kind === 'shrine_hp' ? '#ef4444' : '#38bdf8';
        ctx.fillStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y - 42 + Math.sin(now * 0.005) * 3, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
      return;
    }

    if (p.kind === 'barrel' || p.kind === 'rock') {
      ctx.fillStyle = p.kind === 'barrel' ? '#6b4226' : '#4a433d';
      ctx.beginPath();
      ctx.ellipse(sc.x, sc.y - 8, 10, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#291d14';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  private drawTownPortal(ctx: CanvasRenderingContext2D, wx: number, wy: number, now: number) {
    const sc = this.worldToScreen(wx, wy);
    const pulse = 1 + Math.sin(now * 0.008) * 0.08;
    ctx.save();
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 22;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y - 24, 15 * pulse, 28 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y - 24, 7 * pulse, 16 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawAutomapOverlay(ctx: CanvasRenderingContext2D) {
    // Classic Diablo 2 transparent wireframe automap centered over the viewport
    const scale = 5.2;
    const cx = this.viewW * 0.5;
    const cy = this.viewH * 0.46;

    ctx.save();
    ctx.translate(cx, cy);

    for (let y = 0; y < MAP_SIZE; y++) {
      for (let x = 0; x < MAP_SIZE; x++) {
        if (!this.explored[y * MAP_SIZE + x]) continue;
        const t = this.tiles[y * MAP_SIZE + x];
        const rx = (x - this.px - (y - this.py)) * scale;
        const ry = (x - this.px + (y - this.py)) * (scale * 0.5);
        if (t === T_WALL) {
          ctx.fillStyle = 'rgba(203, 182, 138, 0.48)';
          ctx.fillRect(rx - 2, ry - 2, 4, 4);
        } else if (t === T_ROAD) {
          ctx.fillStyle = 'rgba(212, 175, 55, 0.25)';
          ctx.fillRect(rx - 1.5, ry - 1.5, 3, 3);
        } else if (t === T_WATER) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
          ctx.fillRect(rx - 1.5, ry - 1.5, 3, 3);
        }
      }
    }

    // Waypoint marker
    const wpx = (CAMP_X - 2.6 - this.px - (CAMP_Y + 1.5 - this.py)) * scale;
    const wpy = (CAMP_X - 2.6 - this.px + (CAMP_Y + 1.5 - this.py)) * (scale * 0.5);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(wpx - 3, wpy - 3, 6, 6);

    // Monsters on automap
    for (const m of this.monsters) {
      if (m.dead) continue;
      if (!this.explored[Math.floor(m.wy) * MAP_SIZE + Math.floor(m.wx)] && m.tier !== 'boss') continue;
      const mx = (m.wx - this.px - (m.wy - this.py)) * scale;
      const my = (m.wx - this.px + (m.wy - this.py)) * (scale * 0.5);
      ctx.fillStyle = m.tier === 'boss' ? '#facc15' : m.tier === 'unique' ? '#fb923c' : '#ef4444';
      const sz = m.tier === 'boss' ? 7 : 3.5;
      ctx.fillRect(mx - sz * 0.5, my - sz * 0.5, sz, sz);
    }

    // Hero crosshair
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(6, 0);
    ctx.moveTo(0, -6);
    ctx.lineTo(0, 6);
    ctx.stroke();

    ctx.restore();
  }

  // ---- Coordinate & Utility Helpers ----

  private worldToIso(wx: number, wy: number) {
    return {
      x: (wx - wy) * (TILE_W * 0.5),
      y: (wx + wy) * (TILE_H * 0.5),
    };
  }

  private worldToScreen(wx: number, wy: number) {
    const iso = this.worldToIso(wx, wy);
    return {
      x: iso.x - this.camX + this.viewW * 0.5,
      y: iso.y - this.camY + this.viewH * 0.5,
    };
  }

  private screenToWorld(sx: number, sy: number) {
    const cx = sx - this.viewW * 0.5 + this.camX;
    const cy = sy - this.viewH * 0.5 + this.camY;
    const hw = TILE_W * 0.5;
    const hh = TILE_H * 0.5;
    return {
      wx: (cx / hw + cy / hh) * 0.5,
      wy: (cy / hh - cx / hw) * 0.5,
    };
  }

  private isTilePassable(tx: number, ty: number): boolean {
    if (tx < 1 || ty < 1 || tx >= MAP_SIZE - 1 || ty >= MAP_SIZE - 1) return false;
    const t = this.tiles[ty * MAP_SIZE + tx];
    return t === T_FLOOR || t === T_ROAD;
  }

  private isWalkable(wx: number, wy: number): boolean {
    if (!this.isTilePassable(Math.floor(wx), Math.floor(wy))) return false;
    for (const p of this.props) {
      if (!p.solid) continue;
      if (Math.hypot(p.wx - wx, p.wy - wy) < 0.72) return false;
    }
    return true;
  }

  private revealFog(cx: number, cy: number, radius: number) {
    const ix = Math.floor(cx);
    const iy = Math.floor(cy);
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dy * dy > radius * radius) continue;
        const nx = ix + dx;
        const ny = iy + dy;
        if (nx >= 0 && ny >= 0 && nx < MAP_SIZE && ny < MAP_SIZE) {
          this.explored[ny * MAP_SIZE + nx] = 1;
        }
      }
    }
  }

  private findNearestMonster(wx: number, wy: number, maxRange: number): DiaMonster | null {
    let best: DiaMonster | null = null;
    let bestDist = maxRange;
    for (const m of this.monsters) {
      if (m.dead) continue;
      const d = Math.hypot(m.wx - wx, m.wy - wy);
      if (d < bestDist) {
        bestDist = d;
        best = m;
      }
    }
    return best;
  }

  private pickMonsterAtWorld(wx: number, wy: number): DiaMonster | null {
    for (const m of this.monsters) {
      if (m.dead) continue;
      if (Math.hypot(m.wx - wx, m.wy - wy) <= m.radius + 0.85) return m;
    }
    return null;
  }

  private spawnParticles(wx: number, wy: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.8;
      this.particles.push({
        wx,
        wy,
        wz: 12 + Math.random() * 14,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 10 + Math.random() * 16,
        color,
        size: 3 + Math.random() * 3,
        ageMs: 0,
        durationMs: 320 + Math.random() * 260,
      });
    }
  }

  private addFloat(wx: number, wy: number, text: string, color: string, scale = 1.0) {
    this.floats.push({
      wx,
      wy,
      wz: 0,
      text,
      color,
      scale,
      ageMs: 0,
      durationMs: 850,
    });
  }

  private triggerShake(mag: number, ms: number) {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeMs = Math.max(this.shakeMs, ms);
  }

  private showToast(text: string, color = '#facc15') {
    this.toast = {
      text,
      color,
      id: ++this.toastSeq,
      expiresAt: performance.now() + 3200,
    };
  }

  private recomputeStats(refill: boolean) {
    this.computed = computePlayerStats(this.save.heroClass, this.save.level, this.save.stats, this.save.equipped);
    if (refill) {
      this.hp = this.computed.maxHp;
      this.mp = this.computed.maxMp;
    } else {
      this.hp = Math.min(this.hp, this.computed.maxHp);
      this.mp = Math.min(this.mp, this.computed.maxMp);
    }
  }

  private persistDebounced() {
    const now = performance.now();
    if (now - this.lastSaveAt > 2500) {
      this.persistNow();
    }
  }

  private persistNow() {
    this.lastSaveAt = performance.now();
    persistDiaSave(this.save);
  }

  private emitHud(force: boolean) {
    if (!force && !this.onHud) return;
    const now = performance.now();
    const hero = DIA_HEROES[this.save.heroClass];
    const act = DIA_ACTS[this.save.actId];
    const activeTarget =
      this.monsters.find((m) => m.id === (this.hoveredMonsterId || this.attackTargetId) && !m.dead) || null;
    const boss = this.monsters.find((m) => m.tier === 'boss' && !m.dead && Math.hypot(m.wx - this.px, m.wy - this.py) < 12) || null;

    this.onHud({
      heroClass: this.save.heroClass,
      heroName: hero.name,
      heroTitle: hero.title,
      actId: this.save.actId,
      actNumber: act.actNumber,
      actName: act.name,
      actSubtitle: act.subtitle,
      level: this.save.level,
      xp: this.save.xp,
      xpToNext: xpRequiredForLevel(this.save.level),
      hp: Math.round(this.hp),
      maxHp: this.computed.maxHp,
      mp: Math.round(this.mp),
      maxMp: this.computed.maxMp,
      gold: this.save.gold,
      kills: this.save.kills,
      stats: { ...this.save.stats },
      computed: { ...this.computed },
      equipped: { ...this.save.equipped },
      inventory: [...this.save.inventory],
      potions: { ...this.save.potions },
      cooldowns: {
        Q: Math.max(0, this.skillReadyAt.Q - now),
        W: Math.max(0, this.skillReadyAt.W - now),
        E: Math.max(0, this.skillReadyAt.E - now),
        R: Math.max(0, this.skillReadyAt.R - now),
      },
      cooldownTotals: {
        Q: hero.skills.Q.cooldownMs,
        W: hero.skills.W.cooldownMs,
        E: hero.skills.E.cooldownMs,
        R: hero.skills.R.cooldownMs,
      },
      autoHunt: this.autoHunt,
      showAutomap: this.showAutomap,
      inCamp: Math.hypot(this.px - CAMP_X, this.py - CAMP_Y) <= CAMP_RADIUS,
      portalActive: Boolean(this.townPortal),
      dead: this.dead,
      muted: diaAudio.muted,
      defeatedBosses: [...this.save.defeatedBosses],
      targetMonster: activeTarget
        ? {
            name: activeTarget.name,
            title: activeTarget.title,
            affixTag: activeTarget.affixTag,
            tier: activeTarget.tier,
            hp: Math.round(activeTarget.hp),
            maxHp: activeTarget.maxHp,
          }
        : null,
      bossAlert: boss
        ? {
            name: boss.name,
            title: boss.title || '액트 보스',
            hp: Math.round(boss.hp),
            maxHp: boss.maxHp,
          }
        : null,
      toast: this.toast ? { text: this.toast.text, color: this.toast.color, id: this.toast.id } : null,
      fps: this.fps,
    });
  }

  // ---- DOM Events ----

  private handleResize = () => {
    const rect = this.canvas.getBoundingClientRect();
    this.viewW = Math.max(320, rect.width || window.innerWidth);
    this.viewH = Math.max(240, rect.height || window.innerHeight);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
  };

  private handlePointerMove = (e: PointerEvent) => {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseX = e.clientX - rect.left;
    this.mouseY = e.clientY - rect.top;
    const w = this.screenToWorld(this.mouseX, this.mouseY);
    this.mouseWorldX = w.wx;
    this.mouseWorldY = w.wy;
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (this.dead) return;
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    this.mouseX = sx;
    this.mouseY = sy;
    const w = this.screenToWorld(sx, sy);
    this.mouseWorldX = w.wx;
    this.mouseWorldY = w.wy;

    if (e.button === 2) {
      this.castSkill('Q');
      return;
    }

    if (e.button !== 0) return;

    // 1. Check click on floating Diablo 2 loot plate
    for (const r of this.dropRects) {
      if (sx >= r.x && sx <= r.x + r.w && sy >= r.y && sy <= r.y + r.h) {
        this.moveTarget = { wx: r.drop.wx, wy: r.drop.wy };
        this.attackTargetId = null;
        return;
      }
    }

    // 2. Check click on monster
    const mob = this.pickMonsterAtWorld(w.wx, w.wy);
    if (mob) {
      this.attackTargetId = mob.id;
      this.moveTarget = null;
      this.mouseDownLeft = true;
      return;
    }

    // 3. Move to isometric ground tile
    this.attackTargetId = null;
    this.moveTarget = { wx: w.wx, wy: w.wy };
    this.mouseDownLeft = true;
    this.effects.push({
      wx: w.wx,
      wy: w.wy,
      maxRadius: 0.8,
      color: '#facc15',
      accent: '#fef08a',
      ageMs: 0,
      durationMs: 360,
      kind: 'click',
    });
  };

  private handlePointerUp = () => {
    this.mouseDownLeft = false;
  };

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.keys.add(e.code);

    if (e.code === 'KeyQ') this.castSkill('Q');
    else if (e.code === 'KeyW' && !this.keys.has('ShiftLeft')) {
      // W casts skill W if Shift is not held; also allow ArrowUp for movement
      this.castSkill('W');
    } else if (e.code === 'KeyE') this.castSkill('E');
    else if (e.code === 'KeyR') this.castSkill('R');
    else if (e.code === 'Digit1') this.usePotion('hp');
    else if (e.code === 'Digit2') this.usePotion('mp');
    else if (e.code === 'Digit3') this.usePotion('rejuv');
    else if (e.code === 'Digit4' || e.code === 'KeyT') this.toggleTownPortal();
    else if (e.code === 'Tab') {
      e.preventDefault();
      this.toggleAutomap();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  private unbindEvents() {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }
}
