import type { LoadedQuestAssets } from './assets';
import type { QuestAudioManager } from './audio';
import {
  type ArenaBattleConfig,
  QUEST_ACTIVE_SKILLS,
  computeHeroTotalStats,
  getQuestHeroDef,
  pickLevelUpSkillChoices,
  rollEquipmentDrop,
  rollRuneDrop,
} from './rpgData';
import type { ChoiceOption, QuestEquipItem, QuestLang, QuestRuneId, QuestSaveData } from './types';

interface ArenaMob {
  id: string;
  spriteId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  dmg: number;
  speed: number;
  radius: number;
  isBoss: boolean;
  hitFlashUntil: number;
  facingLeft: boolean;
  isMoving: boolean;
  atkUntil: number;
  bossName?: string;
  bossAttackTimer: number;
  bossTelegraphTimer: number;
  chillUntil: number;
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
  shape?: 'arrow' | 'flame' | 'lance' | 'crescent' | 'boss_shard';
}

interface ArenaZone {
  x: number;
  y: number;
  radius: number;
  kind: 'star_circle' | 'meteor_crater' | 'frost_nova' | 'abyss_vortex' | 'boss_telegraph';
  life: number;
  maxLife: number;
  dmg?: number;
  detonated?: boolean;
}

interface ArenaEffect {
  x: number;
  y: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
  kind: 'ring' | 'slash' | 'beam' | 'lightning';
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
}

interface ArenaCompanion {
  id: 'celia' | 'ignis' | 'grimli';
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
}

interface ArenaFloatingNum {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  isCrit?: boolean;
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
  hpPotions: number;
  mpPotions: number;
  dashCooldownPct: number;
  activeSkills: Record<string, number>;
  skillCooldowns: Record<string, number>;
  levelUpChoices: ChoiceOption[] | null;
  status: 'running' | 'victory' | 'defeat';
  animState: 'idle' | 'walk' | 'atk';
  playerSpriteId: string;
  companions: Array<{ id: string; nameKo: string; nameEn: string; color: string }>;
}

export interface ArenaResultPayload {
  mode: 'episode' | 'infinite_tower';
  episode: number;
  towerFloor?: number;
  kills: number;
  goldEarned: number;
  xpEarned: number;
  itemsEarned: QuestEquipItem[];
  runesEarned: Record<QuestRuneId, number>;
  activeSkills: Record<string, number>;
  passiveSkills: Record<string, number>;
  hpRemaining: number;
  maxHp: number;
  timeBonusSec: number;
}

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
  private playerFacingLeft = false;
  private playerMoving = false;
  private playerAtkUntil = 0;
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
  private hpPotions = 3;
  private mpPotions = 3;

  private activeSkills: Record<string, number>;
  private passiveSkills: Record<string, number>;
  private skillTimers: Record<string, number> = {};
  private skillCooldowns: Record<string, number> = {};
  private primaryAtkTimer = 0;
  private dashCooldown = 0;
  private invincibleTimer = 0;
  private orbitAngle = 0;
  private elapsedSec = 0;
  private shakeTime = 0;
  private shakeIntensity = 0;

  private mobs: ArenaMob[] = [];
  private projectiles: ArenaProjectile[] = [];
  private zones: ArenaZone[] = [];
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

  private tilePatternCache = new Map<string, CanvasPattern | null>();
  private vignetteGrad: CanvasGradient | null = null;
  private vignetteW = 0;
  private vignetteH = 0;

  private timeRemainingSec: number;
  private spawnTimer = 0;
  private surgeTimer = 11.5;
  private bossSpawned = false;
  private status: 'running' | 'victory' | 'defeat' = 'running';
  private levelUpChoices: ChoiceOption[] | null = null;

  private keysDown = new Set<string>();
  private joystickVec = { x: 0, y: 0 };
  private rafId: number | null = null;
  private lastFrameMs = 0;
  private hudAcc = 0;
  private idCounter = 1;

  private onHudUpdate: (state: ArenaHudState) => void;
  private onVictory: (payload: ArenaResultPayload) => void;
  private onDefeat: (hpLost: number) => void;

  constructor(params: {
    assets: LoadedQuestAssets;
    audio: QuestAudioManager;
    config: ArenaBattleConfig;
    save: QuestSaveData;
    lang: QuestLang;
    autoPlay: boolean;
    activeCompanionIds?: string[];
    onHudUpdate: (state: ArenaHudState) => void;
    onVictory: (payload: ArenaResultPayload) => void;
    onDefeat: (hpLost: number) => void;
  }) {
    this.assets = params.assets;
    this.audio = params.audio;
    this.config = params.config;
    this.saveSnapshot = JSON.parse(JSON.stringify(params.save)) as QuestSaveData;
    this.lang = params.lang;
    this.autoPlay = params.autoPlay;
    this.onHudUpdate = params.onHudUpdate;
    this.onVictory = params.onVictory;
    this.onDefeat = params.onDefeat;

    this.activeSkills = { ...(this.saveSnapshot.activeSkills || { skill_star_slash: 1 }) };
    this.passiveSkills = { ...(this.saveSnapshot.passiveSkills || {}) };
    this.level = Math.max(1, this.saveSnapshot.level || 1);
    this.xp = this.saveSnapshot.xp || 0;
    this.xpToNext = Math.round(40 * Math.pow(this.level, 1.35));
    this.hpPotions = this.saveSnapshot.hpPotions ?? 3;
    this.mpPotions = this.saveSnapshot.mpPotions ?? 3;

    const stats = computeHeroTotalStats(this.saveSnapshot);
    this.maxHp = stats.maxHp;
    this.hp = stats.maxHp;
    this.maxMp = stats.maxMp;
    this.mp = stats.maxMp;
    this.timeRemainingSec = this.config.durationSec;

    this.initCompanions(params.activeCompanionIds);

    // Seed an immediate 360-degree opening pack of monsters on frame 1 (like /tower)
    const initialCount = 14;
    for (let i = 0; i < initialCount; i++) {
      const ang = (i * Math.PI * 2) / initialCount + (Math.random() - 0.5) * 0.22;
      const dist = 250 + (i % 3) * 55;
      this.spawnWaveMob(dist, ang);
    }
  }

  private initCompanions(explicitIds?: string[]): void {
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
      { id: 'celia', spriteId: 'companion_celia', nameKo: '셀리아', nameEn: 'Celia', color: '#34d399', unlockStage: 9, angle: -Math.PI * 0.72 },
      { id: 'ignis', spriteId: 'companion_ignis', nameKo: '이그니스', nameEn: 'Ignis', color: '#fb923c', unlockStage: 13, angle: Math.PI * 0.22 },
    ];

    const chosen = new Set<'celia' | 'ignis' | 'grimli'>();
    if (explicitIds && explicitIds.length > 0) {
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
      // On very early stages before EP4, bring Grimli/Celia preview squad if already unlocked in save or keep progression faithful;
      // If user explicitly switched hero or has companions in field, they appear automatically.
    }

    this.companions = catalog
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
  }

  private getPlayerSpriteId(): string {
    if (this.config.mode === 'episode') {
      if (this.config.episode === 1) return 'aleksandar';
      if (this.config.episode === 2) return 'hercul_spar';
      if (this.config.episode === 3) return 'gawain';
    }
    const heroDef = getQuestHeroDef(this.saveSnapshot.selectedHero || 'kadan');
    return heroDef.spriteOverride || this.saveSnapshot.armor || 'clotharmor';
  }

  private getPlayerAnimState(now: number): 'idle' | 'walk' | 'atk' {
    if (now < this.playerAtkUntil) return 'atk';
    if (this.playerMoving) return 'walk';
    return 'idle';
  }

  public attachCanvas(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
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
    this.canvas = null;
    this.ctx = null;
  }

  public resize(w: number, h: number): void {
    this.viewportW = Math.max(300, w);
    this.viewportH = Math.max(300, h);
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (this.canvas) {
      this.canvas.width = Math.round(this.viewportW * this.dpr);
      this.canvas.height = Math.round(this.viewportH * this.dpr);
    }
  }

  public setAutoPlay(enabled: boolean): void {
    this.autoPlay = enabled;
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
    this.audio.play('heal');
    this.spawnParticles(this.playerX, this.playerY, '#4ade80', 10);
    this.floatingNums.push({ x: this.playerX, y: this.playerY - 26, text: `+${heal} HP`, color: '#4ade80', life: 0.9 });
    this.emitHud();
  }

  public useMpPotion(): void {
    if (this.status !== 'running' || this.mpPotions <= 0 || this.mp >= this.maxMp) return;
    this.mpPotions -= 1;
    const restore = Math.max(25, Math.round(this.maxMp * 0.5));
    this.mp = Math.min(this.maxMp, this.mp + restore);
    this.audio.play('heal');
    this.spawnParticles(this.playerX, this.playerY, '#38bdf8', 10);
    this.floatingNums.push({ x: this.playerX, y: this.playerY - 26, text: `+${restore} MP`, color: '#38bdf8', life: 0.9 });
    this.emitHud();
  }

  public triggerDash(): void {
    if (this.status !== 'running' || this.dashCooldown > 0) return;
    this.dashCooldown = 2.4;
    this.invincibleTimer = Math.max(this.invincibleTimer, 0.45);
    const dir = this.playerFacingLeft ? -1 : 1;
    this.playerX += dir * 105;
    this.audio.play('teleport');
    this.spawnParticles(this.playerX, this.playerY, '#34d399', 14);
    this.effects.push({ x: this.playerX, y: this.playerY, radius: 54, color: '#34d399', life: 0.35, maxLife: 0.35, kind: 'ring' });
    this.emitHud();
  }

  public castSkillManual(skillId: string): void {
    if (this.status !== 'running') return;
    const sk = QUEST_ACTIVE_SKILLS.find((s) => s.id === skillId);
    if (!sk || (this.activeSkills[skillId] || 0) <= 0) return;
    if ((this.skillTimers[skillId] || 0) > 0 || this.mp < sk.mpCost) return;
    this.fireActiveSkill(sk.id);
    this.emitHud();
  }

  public resolveLevelUpChoice(optionId: string): void {
    if (!this.levelUpChoices) return;
    if (optionId.startsWith('active:')) {
      const id = optionId.slice('active:'.length);
      this.activeSkills[id] = (this.activeSkills[id] || 0) + 1;
      this.saveSnapshot.activeSkills = { ...this.activeSkills };
    } else if (optionId.startsWith('passive:')) {
      const id = optionId.slice('passive:'.length);
      this.passiveSkills[id] = (this.passiveSkills[id] || 0) + 1;
      this.saveSnapshot.passiveSkills = { ...this.passiveSkills };
    }
    const stats = computeHeroTotalStats(this.saveSnapshot);
    this.maxHp = stats.maxHp;
    this.maxMp = stats.maxMp;
    this.hp = Math.min(this.maxHp, this.hp + 25);
    this.mp = Math.min(this.maxMp, this.mp + 20);
    this.levelUpChoices = null;
    this.audio.play('heal');
    this.zones.push({ x: this.playerX, y: this.playerY, radius: 95, kind: 'star_circle', life: 0.75, maxLife: 0.75 });
    this.emitHud();
  }

  public triggerLevelUpForTest(): void {
    if (this.status !== 'running') return;
    const choices = pickLevelUpSkillChoices(this.activeSkills, this.passiveSkills, 3);
    if (choices.length > 0) {
      this.level += 1;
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

  public getHudState(): ArenaHudState {
    const boss = this.mobs.find((m) => m.isBoss && m.hp > 0) || null;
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
      hpPotions: this.hpPotions,
      mpPotions: this.mpPotions,
      dashCooldownPct: Math.max(0, Math.min(1, this.dashCooldown / 2.4)),
      activeSkills: { ...this.activeSkills },
      skillCooldowns: { ...this.skillCooldowns },
      levelUpChoices: this.levelUpChoices,
      status: this.status,
      animState: this.getPlayerAnimState(Date.now()),
      playerSpriteId: this.getPlayerSpriteId(),
      companions: this.companions.map((c) => ({
        id: c.id,
        nameKo: c.nameKo,
        nameEn: c.nameEn,
        color: c.color,
      })),
    };
  }

  private emitHud(): void {
    this.onHudUpdate(this.getHudState());
  }

  private triggerShake(intensity: number, duration = 0.2): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  private spawnParticles(x: number, y: number, color: string, count = 8): void {
    if (this.particles.length > 180) return;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 140;
      const life = 0.28 + Math.random() * 0.28;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.2 + Math.random() * 2.5,
        color,
        life,
        maxLife: life,
      });
    }
  }

  private loop = (nowMs: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    if (this.status === 'running' && !this.levelUpChoices) {
      this.update(dt, Date.now());
    }
    this.render(Date.now());

    this.hudAcc += dt;
    if (this.hudAcc >= 0.12) {
      this.hudAcc = 0;
      this.emitHud();
    }

    if (this.status === 'running') {
      this.rafId = requestAnimationFrame(this.loop);
    }
  };

  private update(dt: number, now: number): void {
    const stats = computeHeroTotalStats(this.saveSnapshot);
    const heroDef = getQuestHeroDef(this.saveSnapshot.selectedHero || 'kadan');

    this.elapsedSec += dt;
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.shakeTime <= 0) this.shakeIntensity = 0;
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.invincibleTimer > 0) this.invincibleTimer = Math.max(0, this.invincibleTimer - dt);
    this.mp = Math.min(this.maxMp, this.mp + stats.mpRegen * dt);
    this.hp = Math.min(this.maxHp, this.hp + stats.hpRegen * 0.5 * dt);
    this.orbitAngle += dt * 4.2;

    // Movement (Keyboard / Joystick / Smart AUTO AI)
    let mx = 0;
    let my = 0;
    if (this.keysDown.has('ArrowLeft') || this.keysDown.has('KeyA')) mx -= 1;
    if (this.keysDown.has('ArrowRight') || this.keysDown.has('KeyD')) mx += 1;
    if (this.keysDown.has('ArrowUp') || this.keysDown.has('KeyW')) my -= 1;
    if (this.keysDown.has('ArrowDown') || this.keysDown.has('KeyS')) my += 1;
    if (mx === 0 && my === 0 && Math.hypot(this.joystickVec.x, this.joystickVec.y) > 0.12) {
      mx = this.joystickVec.x;
      my = this.joystickVec.y;
    }

    if (mx === 0 && my === 0 && this.autoPlay) {
      // Auto-potions in AUTO mode
      if (this.hp < this.maxHp * 0.45 && this.hpPotions > 0) {
        this.useHpPotion();
      }
      if (this.mp < this.maxMp * 0.22 && this.mpPotions > 0) {
        this.useMpPotion();
      }
      // 1. Dodge boss red telegraph danger zones first
      const dangerZone = this.zones.find(
        (z) => z.kind === 'boss_telegraph' && Math.hypot(this.playerX - z.x, this.playerY - z.y) < z.radius + 32,
      );
      if (dangerZone) {
        const dx = this.playerX - dangerZone.x;
        const dy = this.playerY - dangerZone.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        mx = dx / d;
        my = dy / d;
        if (this.dashCooldown <= 0) {
          this.triggerDash();
        }
      } else {
        const nearDrop = this.drops[0];
        const nearestMob = this.findNearestMob();
        if (nearDrop && (!nearestMob || Math.hypot(nearDrop.x - this.playerX, nearDrop.y - this.playerY) < 200)) {
          const dx = nearDrop.x - this.playerX;
          const dy = nearDrop.y - this.playerY;
          const d = Math.max(1, Math.hypot(dx, dy));
          mx = dx / d;
          my = dy / d;
        } else if (nearestMob) {
          const dx = nearestMob.x - this.playerX;
          const dy = nearestMob.y - this.playerY;
          const d = Math.max(1, Math.hypot(dx, dy));
          const idealDist = heroDef.primaryAttack.projectile ? 165 : 52;
          if (d > idealDist + 14) {
            mx = dx / d;
            my = dy / d;
          } else if (d < idealDist - 20) {
            mx = -dx / d;
            my = -dy / d;
          } else {
            // Subtle strafing circle so hero looks active & dynamic
            mx = -dy / d * 0.55;
            my = dx / d * 0.55;
          }
        }
      }
    }

    const mag = Math.hypot(mx, my);
    this.playerMoving = mag > 0.05;
    if (this.playerMoving) {
      const nx = mx / Math.max(1, mag);
      const ny = my / Math.max(1, mag);
      this.playerX += nx * stats.moveSpeed * dt;
      this.playerY += ny * stats.moveSpeed * dt;
      if (Math.abs(nx) > 0.08) this.playerFacingLeft = nx < 0;
    }

    // High-Density Swarm Countdown, Batch Spawning & 360° Horde Surges
    const isCompact = this.viewportW < 640;
    const maxMobs = this.bossSpawned
      ? isCompact
        ? 28
        : 38
      : isCompact
        ? 80
        : 115;

    if (!this.bossSpawned) {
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
        this.triggerShake(4, 0.22);
        this.floatingNums.push({
          x: this.playerX,
          y: this.playerY - 64,
          text: this.lang === 'ko' ? '⚠ 적 대군 습격!' : '⚠ HORDE SURGE!',
          color: '#fb7185',
          life: 1.5,
          isCrit: true,
        });
      }

      if (this.timeRemainingSec <= 0) {
        this.spawnBoss();
      }
    } else {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.mobs.length < maxMobs) {
        const batch = isCompact ? 2 : 3;
        for (let i = 0; i < batch && this.mobs.length < maxMobs; i++) {
          this.spawnWaveMob();
        }
        this.spawnTimer = 1.25;
      }
    }

    // Primary Attack Auto-Fire
    this.primaryAtkTimer -= dt;
    if (this.primaryAtkTimer <= 0) {
      const target = this.findNearestMob();
      if (target) {
        this.primaryAtkTimer = Math.max(0.22, heroDef.primaryAttack.cooldown / Math.max(0.5, stats.attackSpeed));
        const dx = target.x - this.playerX;
        const dy = target.y - this.playerY;
        const d = Math.max(1, Math.hypot(dx, dy));
        if (dx !== 0) this.playerFacingLeft = dx < 0;
        const atkAng = Math.atan2(dy, dx);

        if (heroDef.primaryAttack.projectile) {
          this.playerAtkUntil = now + 220;
          this.projectiles.push({
            x: this.playerX,
            y: this.playerY,
            vx: (dx / d) * 450,
            vy: (dy / d) * 450,
            dmg: stats.attackPower,
            radius: 8,
            color: heroDef.primaryAttack.color,
            life: 1.2,
            pierce: 1,
            shape:
              heroDef.id === 'celia'
                ? 'arrow'
                : heroDef.id === 'ignis'
                  ? 'flame'
                  : 'lance',
          });
        } else if (d <= heroDef.primaryAttack.range + 48) {
          this.playerAtkUntil = now + 240;
          this.effects.push({
            x: this.playerX,
            y: this.playerY,
            radius: heroDef.primaryAttack.range * 0.85,
            color: heroDef.primaryAttack.color,
            life: 0.22,
            maxLife: 0.22,
            kind: 'slash',
            angle: atkAng,
          });
          for (const m of this.mobs) {
            if (Math.hypot(m.x - this.playerX, m.y - this.playerY) <= heroDef.primaryAttack.range + m.radius) {
              this.damageMob(m, stats.attackPower, stats, now);
            }
          }
        }
      }
    }

    // Active Skills Auto-Cast
    for (const sk of QUEST_ACTIVE_SKILLS) {
      const lv = this.activeSkills[sk.id] || 0;
      if (lv <= 0) continue;
      this.skillTimers[sk.id] = Math.max(0, (this.skillTimers[sk.id] || 0) - dt);
      if (this.skillTimers[sk.id] <= 0 && this.mp >= sk.mpCost && this.mobs.length > 0) {
        this.fireActiveSkill(sk.id);
      }
    }

    // Update Orbiting Starlight Blades passive contact damage
    const orbitLv = this.activeSkills['skill_star_slash'] || 0;
    if (orbitLv > 0) {
      const bladeCount = Math.min(5, 2 + Math.floor(orbitLv / 2));
      const orbitR = 78;
      for (let b = 0; b < bladeCount; b++) {
        const ang = this.orbitAngle + (b * Math.PI * 2) / bladeCount;
        const bx = this.playerX + Math.cos(ang) * orbitR;
        const by = this.playerY + Math.sin(ang) * orbitR;
        for (const m of this.mobs) {
          if (m.hp > 0 && m.hitFlashUntil <= now && Math.hypot(m.x - bx, m.y - by) <= m.radius + 16) {
            this.damageMob(m, Math.round(stats.attackPower * (0.65 + orbitLv * 0.12)), stats, now);
          }
        }
      }
    }

    // Companion Co-op AI: follow formation & strike nearby enemies alongside the hero
    this.updateCompanions(dt, now, stats);

    // Lightweight mob-to-mob separation so large swarms fan out cleanly without stacking on one pixel
    const mobLen = this.mobs.length;
    for (let i = 0; i < mobLen; i++) {
      const a = this.mobs[i];
      if (a.hp <= 0) continue;
      for (let j = i + 1; j < mobLen; j++) {
        const b = this.mobs[j];
        if (b.hp <= 0) continue;
        const sdx = a.x - b.x;
        const sdy = a.y - b.y;
        const sd2 = sdx * sdx + sdy * sdy;
        const minD = a.radius + b.radius - 6;
        if (sd2 > 0.1 && sd2 < minD * minD) {
          const sd = Math.sqrt(sd2);
          const push = ((minD - sd) * 0.35) / sd;
          a.x += sdx * push;
          a.y += sdy * push;
          b.x -= sdx * push;
          b.y -= sdy * push;
        }
      }
    }

    // Update Mobs
    for (const mob of this.mobs) {
      if (mob.hp <= 0) continue;
      const dx = this.playerX - mob.x;
      const dy = this.playerY - mob.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const chillMult = mob.chillUntil > now ? 0.52 : 1.0;
      mob.vx = (dx / dist) * mob.speed * chillMult;
      mob.vy = (dy / dist) * mob.speed * chillMult;
      mob.x += mob.vx * dt;
      mob.y += mob.vy * dt;
      mob.facingLeft = dx < 0;
      mob.isMoving = dist > 18;

      if (mob.isBoss) {
        mob.bossAttackTimer -= dt;
        mob.bossTelegraphTimer -= dt;
        if (mob.bossAttackTimer <= 0) {
          mob.bossAttackTimer = 2.4;
          mob.atkUntil = now + 260;
          const count = 8;
          for (let i = 0; i < count; i++) {
            const ang = (i / count) * Math.PI * 2 + this.orbitAngle;
            this.projectiles.push({
              x: mob.x,
              y: mob.y,
              vx: Math.cos(ang) * 215,
              vy: Math.sin(ang) * 215,
              dmg: Math.round(mob.dmg * 0.8),
              radius: 9,
              color: '#f43f5e',
              life: 2.2,
              pierce: 1,
              fromEnemy: true,
              shape: 'boss_shard',
            });
          }
        }
        if (mob.bossTelegraphTimer <= 0) {
          mob.bossTelegraphTimer = 4.2;
          this.zones.push({
            x: this.playerX,
            y: this.playerY,
            radius: 82,
            kind: 'boss_telegraph',
            life: 1.3,
            maxLife: 1.3,
            dmg: Math.round(mob.dmg * 1.45),
          });
        }
      }

      if (dist <= mob.radius + 18 && this.invincibleTimer <= 0) {
        mob.atkUntil = now + 240;
        this.applyDamageToPlayer(mob.dmg, stats.armor);
      }
    }

    // Update Zones (including Boss Telegraph detonations)
    const nextZones: ArenaZone[] = [];
    for (const z of this.zones) {
      z.life -= dt;
      if (z.kind === 'boss_telegraph' && z.life <= 0.12 && !z.detonated) {
        z.detonated = true;
        this.triggerShake(6, 0.25);
        this.spawnParticles(z.x, z.y, '#ef4444', 18);
        if (this.invincibleTimer <= 0 && Math.hypot(this.playerX - z.x, this.playerY - z.y) <= z.radius + 10) {
          this.applyDamageToPlayer(z.dmg || 22, stats.armor);
        }
      }
      if (z.life > 0) nextZones.push(z);
    }
    this.zones = nextZones;

    // Update Projectiles
    for (const proj of this.projectiles) {
      proj.life -= dt;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      if (proj.fromEnemy) {
        if (this.invincibleTimer <= 0 && Math.hypot(proj.x - this.playerX, proj.y - this.playerY) <= proj.radius + 14) {
          this.applyDamageToPlayer(proj.dmg, stats.armor);
          proj.life = 0;
        }
      } else {
        for (const mob of this.mobs) {
          if (mob.hp <= 0) continue;
          if (Math.hypot(proj.x - mob.x, proj.y - mob.y) <= proj.radius + mob.radius) {
            this.damageMob(mob, proj.dmg, stats, now);
            proj.pierce -= 1;
            if (proj.pierce <= 0) {
              proj.life = 0;
              break;
            }
          }
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0);
    this.mobs = this.mobs.filter((m) => m.hp > 0);

    // Collect Drops
    const nextDrops: ArenaDrop[] = [];
    for (const dr of this.drops) {
      const d = Math.hypot(dr.x - this.playerX, dr.y - this.playerY);
      if (d <= 115) {
        dr.x += ((this.playerX - dr.x) / Math.max(1, d)) * 360 * dt;
        dr.y += ((this.playerY - dr.y) / Math.max(1, d)) * 360 * dt;
      }
      if (d <= 26) {
        if (dr.kind === 'xp') this.gainArenaXp(dr.value);
        else if (dr.kind === 'gold') this.goldEarned += Math.round(dr.value * (1 + stats.goldGain / 100));
        else if (dr.kind === 'hp') {
          this.hp = Math.min(this.maxHp, this.hp + dr.value);
          this.audio.play('heal');
        } else if (dr.kind === 'equip' && dr.equip) {
          this.itemsEarned.push(dr.equip);
          this.audio.play('loot');
          this.spawnParticles(this.playerX, this.playerY, '#fbbf24', 12);
          this.floatingNums.push({
            x: this.playerX,
            y: this.playerY - 28,
            text: this.lang === 'ko' ? `[장비] ${dr.equip.nameKo}` : `[Gear] ${dr.equip.nameEn}`,
            color: '#fbbf24',
            life: 1.15,
          });
        }
      } else {
        nextDrops.push(dr);
      }
    }
    this.drops = nextDrops;

    this.effects.forEach((e) => (e.life -= dt));
    this.effects = this.effects.filter((e) => e.life > 0);
    this.particles.forEach((p) => {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    });
    this.particles = this.particles.filter((p) => p.life > 0);
    this.floatingNums.forEach((f) => {
      f.life -= dt;
      f.y -= 32 * dt;
    });
    this.floatingNums = this.floatingNums.filter((f) => f.life > 0);
  }

  private fireActiveSkill(skillId: string): void {
    const sk = QUEST_ACTIVE_SKILLS.find((s) => s.id === skillId);
    if (!sk) return;
    const lv = this.activeSkills[skillId] || 1;
    const stats = computeHeroTotalStats(this.saveSnapshot);
    const cd = Math.max(0.55, sk.baseCooldown * (1 - stats.cooldownReduction / 100));
    this.skillTimers[skillId] = cd;
    this.skillCooldowns[skillId] = Date.now() + cd * 1000;
    this.mp = Math.max(0, this.mp - sk.mpCost);
    const dmg = Math.round((sk.baseDamage + stats.attackPower * 0.8) * (1 + (lv - 1) * 0.22));
    const now = Date.now();
    this.playerAtkUntil = now + 240;

    if (sk.pattern === 'wind_volley') {
      const target = this.findNearestMob();
      const baseAng = target ? Math.atan2(target.y - this.playerY, target.x - this.playerX) : 0;
      for (let i = -2; i <= 2; i++) {
        const ang = baseAng + i * 0.18;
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
      this.spawnParticles(this.playerX, this.playerY, sk.color, 10);
    } else if (sk.pattern === 'flame_meteor') {
      const target = this.findNearestMob() || { x: this.playerX + 80, y: this.playerY };
      this.zones.push({ x: target.x, y: target.y, radius: sk.baseRadius, kind: 'meteor_crater', life: 1.8, maxLife: 1.8 });
      this.triggerShake(7, 0.28);
      this.spawnParticles(target.x, target.y, '#fb923c', 20);
      if (sk.id === 'skill_ember_wave') {
        for (let k = 0; k < 8; k++) {
          const ang = (k * Math.PI * 2) / 8 + this.orbitAngle * 0.5;
          this.projectiles.push({
            x: this.playerX,
            y: this.playerY,
            vx: Math.cos(ang) * 320,
            vy: Math.sin(ang) * 320,
            dmg: Math.max(8, Math.round(dmg * 0.45)),
            radius: 10,
            color: '#fb923c',
            life: 0.72,
            pierce: 2,
            shape: 'flame',
          });
        }
      }
      for (const m of this.mobs) {
        if (Math.hypot(m.x - target.x, m.y - target.y) <= sk.baseRadius + m.radius) {
          this.damageMob(m, Math.round(dmg * 1.3), stats, now);
        }
      }
    } else if (sk.pattern === 'frost_nova') {
      this.zones.push({ x: this.playerX, y: this.playerY, radius: sk.baseRadius, kind: 'frost_nova', life: 1.3, maxLife: 1.3 });
      this.spawnParticles(this.playerX, this.playerY, '#38bdf8', 18);
      if (sk.id === 'skill_ember_wave') {
        for (let k = 0; k < 8; k++) {
          const ang = (k * Math.PI * 2) / 8 + this.orbitAngle * 0.5;
          this.projectiles.push({
            x: this.playerX,
            y: this.playerY,
            vx: Math.cos(ang) * 320,
            vy: Math.sin(ang) * 320,
            dmg: Math.max(8, Math.round(dmg * 0.45)),
            radius: 10,
            color: '#fb923c',
            life: 0.72,
            pierce: 2,
            shape: 'flame',
          });
        }
      }
      for (const m of this.mobs) {
        if (Math.hypot(m.x - this.playerX, m.y - this.playerY) <= sk.baseRadius + m.radius) {
          m.chillUntil = now + 2600;
          this.damageMob(m, dmg, stats, now);
        }
      }
    } else if (sk.pattern === 'star_beam') {
      const target = this.findNearestMob();
      const ang = target ? Math.atan2(target.y - this.playerY, target.x - this.playerX) : 0;
      this.effects.push({ x: this.playerX, y: this.playerY, radius: sk.baseRadius, color: sk.color, life: 0.32, maxLife: 0.32, kind: 'beam', angle: ang });
      this.triggerShake(4, 0.16);
      if (sk.id === 'skill_ember_wave') {
        for (let k = 0; k < 8; k++) {
          const ang = (k * Math.PI * 2) / 8 + this.orbitAngle * 0.5;
          this.projectiles.push({
            x: this.playerX,
            y: this.playerY,
            vx: Math.cos(ang) * 320,
            vy: Math.sin(ang) * 320,
            dmg: Math.max(8, Math.round(dmg * 0.45)),
            radius: 10,
            color: '#fb923c',
            life: 0.72,
            pierce: 2,
            shape: 'flame',
          });
        }
      }
      for (const m of this.mobs) {
        const dx = m.x - this.playerX;
        const dy = m.y - this.playerY;
        const proj = dx * Math.cos(ang) + dy * Math.sin(ang);
        const perp = Math.abs(-dx * Math.sin(ang) + dy * Math.cos(ang));
        if (proj >= -10 && proj <= sk.baseRadius && perp <= m.radius + 26) {
          this.damageMob(m, Math.round(dmg * 1.15), stats, now);
        }
      }
    } else if (sk.pattern === 'thunder_chain') {
      const hitIds = new Set<string>();
      const pts: Array<{ x: number; y: number }> = [{ x: this.playerX, y: this.playerY }];
      let curX = this.playerX;
      let curY = this.playerY;
      for (let hop = 0; hop < 4; hop++) {
        let best: ArenaMob | null = null;
        let bestD = 220;
        if (sk.id === 'skill_ember_wave') {
        for (let k = 0; k < 8; k++) {
          const ang = (k * Math.PI * 2) / 8 + this.orbitAngle * 0.5;
          this.projectiles.push({
            x: this.playerX,
            y: this.playerY,
            vx: Math.cos(ang) * 320,
            vy: Math.sin(ang) * 320,
            dmg: Math.max(8, Math.round(dmg * 0.45)),
            radius: 10,
            color: '#fb923c',
            life: 0.72,
            pierce: 2,
            shape: 'flame',
          });
        }
      }
      for (const m of this.mobs) {
          if (m.hp <= 0 || hitIds.has(m.id)) continue;
          const d = Math.hypot(m.x - curX, m.y - curY);
          if (d < bestD) {
            bestD = d;
            best = m;
          }
        }
        if (!best) break;
        hitIds.add(best.id);
        pts.push({ x: best.x, y: best.y });
        this.damageMob(best, dmg, stats, now);
        this.spawnParticles(best.x, best.y, '#60a5fa', 6);
        curX = best.x;
        curY = best.y;
      }
      if (pts.length > 1) {
        this.effects.push({ x: this.playerX, y: this.playerY, radius: 0, color: '#60a5fa', life: 0.25, maxLife: 0.25, kind: 'lightning', points: pts });
      }
    } else {
      const zoneKind = sk.pattern === 'orbit_blades' ? 'star_circle' : 'abyss_vortex';
      this.zones.push({ x: this.playerX, y: this.playerY, radius: sk.baseRadius, kind: zoneKind, life: 0.9, maxLife: 0.9 });
      this.effects.push({ x: this.playerX, y: this.playerY, radius: sk.baseRadius, color: sk.color, life: 0.35, maxLife: 0.35, kind: 'ring' });
      this.spawnParticles(this.playerX, this.playerY, sk.color, 14);
      if (sk.id === 'skill_ember_wave') {
        for (let k = 0; k < 8; k++) {
          const ang = (k * Math.PI * 2) / 8 + this.orbitAngle * 0.5;
          this.projectiles.push({
            x: this.playerX,
            y: this.playerY,
            vx: Math.cos(ang) * 320,
            vy: Math.sin(ang) * 320,
            dmg: Math.max(8, Math.round(dmg * 0.45)),
            radius: 10,
            color: '#fb923c',
            life: 0.72,
            pierce: 2,
            shape: 'flame',
          });
        }
      }
      for (const m of this.mobs) {
        if (Math.hypot(m.x - this.playerX, m.y - this.playerY) <= sk.baseRadius + m.radius) {
          this.damageMob(m, dmg, stats, now);
        }
      }
    }
  }

  private damageMob(
    mob: ArenaMob,
    rawDmg: number,
    stats: ReturnType<typeof computeHeroTotalStats>,
    now: number,
  ): void {
    if (mob.hp <= 0) return;
    const isCrit = Math.random() * 100 < stats.critChance;
    const dmg = Math.max(1, Math.round(rawDmg * (isCrit ? stats.critDamage / 100 : 1)));
    mob.hp -= dmg;
    mob.hitFlashUntil = now + 130;
    if (isCrit) {
      this.triggerShake(3, 0.12);
    }
    this.spawnParticles(mob.x, mob.y, isCrit ? '#fde047' : '#f8fafc', isCrit ? 7 : 4);
    if (stats.lifesteal > 0) {
      this.hp = Math.min(this.maxHp, this.hp + Math.max(1, Math.round((dmg * stats.lifesteal) / 100)));
    }
    this.floatingNums.push({
      x: mob.x + (Math.random() - 0.5) * 16,
      y: mob.y - mob.radius,
      text: isCrit ? `${dmg}!` : `${dmg}`,
      color: isCrit ? '#fde047' : '#ffffff',
      life: 0.65,
      isCrit,
    });
    if (mob.hp <= 0) {
      this.handleMobKilled(mob);
    }
  }

  private handleMobKilled(mob: ArenaMob): void {
    this.kills += 1;
    this.audio.play(Math.random() < 0.5 ? 'kill1' : 'kill2');
    const stats = computeHeroTotalStats(this.saveSnapshot);
    this.spawnParticles(mob.x, mob.y, '#fb7185', mob.isBoss ? 32 : 10);

    if (mob.isBoss) {
      this.triggerShake(10, 0.4);
      this.goldEarned += Math.round(120 * this.config.goldMult);
      const bossEq = rollEquipmentDrop(this.config.dropLevel + 2, true, stats.magicFind);
      this.itemsEarned.push(bossEq);
      const rId = rollRuneDrop(true);
      if (rId) this.runesEarned[rId] += 1;
      this.xpEarned += Math.round(80 * this.config.goldMult);

      this.status = 'victory';
      this.audio.play('achievement');
      this.emitHud();
      this.onVictory({
        mode: this.config.mode,
        episode: this.config.episode,
        towerFloor: this.config.towerFloor,
        kills: this.kills,
        goldEarned: this.goldEarned,
        xpEarned: this.xpEarned,
        itemsEarned: this.itemsEarned,
        runesEarned: this.runesEarned,
        activeSkills: { ...this.activeSkills },
        passiveSkills: { ...this.passiveSkills },
        hpRemaining: Math.round(this.hp),
        maxHp: Math.round(this.maxHp),
        timeBonusSec: Math.round(this.timeRemainingSec),
      });
      return;
    }

    this.drops.push({ x: mob.x, y: mob.y, kind: 'xp', value: Math.round(14 + this.config.episode * 2) });
    if (Math.random() < 0.55) {
      this.drops.push({ x: mob.x + 14, y: mob.y, kind: 'gold', value: Math.round(10 * this.config.goldMult) });
    }
    if (Math.random() < 0.14) {
      this.drops.push({ x: mob.x + 6, y: mob.y - 10, kind: 'hp', value: Math.round(this.maxHp * 0.14) });
    }
    if (Math.random() < 0.2) {
      this.drops.push({
        x: mob.x - 12,
        y: mob.y + 8,
        kind: 'equip',
        value: 1,
        equip: rollEquipmentDrop(this.config.dropLevel, false, stats.magicFind),
      });
    }
    const rId = rollRuneDrop(false);
    if (rId) this.runesEarned[rId] += 1;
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
      // Nearest enemy relative to companion
      let nearest: ArenaMob | null = null;
      let nearestD = Infinity;
      for (const m of this.mobs) {
        if (m.hp <= 0) continue;
        const d = Math.hypot(m.x - comp.x, m.y - comp.y);
        if (d < nearestD) {
          nearestD = d;
          nearest = m;
        }
      }

      // Movement: Grimli steps aggressively toward nearby foes, Celia & Ignis orbit hero formation
      const anchorX = this.playerX + Math.cos(comp.followAngle + this.elapsedSec * 0.12) * 62;
      const anchorY = this.playerY + Math.sin(comp.followAngle + this.elapsedSec * 0.12) * 52;
      let targetX = anchorX;
      let targetY = anchorY;
      if (comp.id === 'grimli' && nearest && Math.hypot(nearest.x - this.playerX, nearest.y - this.playerY) < 220) {
        targetX = nearest.x - (nearest.x > comp.x ? 32 : -32);
        targetY = nearest.y;
      }

      const dx = targetX - comp.x;
      const dy = targetY - comp.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 10) {
        const compSpeed = stats.moveSpeed * 1.12;
        const stepDist = Math.min(dist, compSpeed * dt);
        comp.x += (dx / dist) * stepDist;
        comp.y += (dy / dist) * stepDist;
        comp.isMoving = true;
        if (Math.abs(dx) > 4) comp.facingLeft = dx < 0;
      } else {
        comp.isMoving = false;
      }

      // Companion auto-combat skills
      comp.cdTimer = Math.max(0, comp.cdTimer - dt);
      if (comp.cdTimer <= 0 && nearest && nearestD <= 390) {
        comp.atkUntil = now + 280;
        comp.facingLeft = nearest.x < comp.x;
        const ang = Math.atan2(nearest.y - comp.y, nearest.x - comp.x);

        if (comp.id === 'celia') {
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
            shape: 'arrow',
          });
          this.effects.push({ x: comp.x, y: comp.y, radius: 44, color: '#34d399', life: 0.24, maxLife: 0.24, kind: 'slash', angle: ang });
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
            shape: 'flame',
          });
          this.effects.push({ x: comp.x, y: comp.y, radius: 36, color: '#fb923c', life: 0.28, maxLife: 0.28, kind: 'ring' });
          this.spawnParticles(comp.x, comp.y, '#fb923c', 6);
        } else {
          // Grimli heavy golden axe cleave
          comp.cdTimer = 1.9;
          const cleaveDmg = Math.max(10, Math.round(stats.attackPower * 0.8));
          for (const m of this.mobs) {
            if (m.hp > 0 && Math.hypot(m.x - comp.x, m.y - comp.y) <= 120 + m.radius) {
              this.damageMob(m, cleaveDmg, stats, now);
            }
          }
          this.effects.push({ x: comp.x, y: comp.y, radius: 74, color: '#facc15', life: 0.28, maxLife: 0.28, kind: 'slash', angle: ang });
          this.spawnParticles(comp.x, comp.y, '#fde047', 8);
        }
      }
    }
  }

  private gainArenaXp(amount: number): void {
    const stats = computeHeroTotalStats(this.saveSnapshot);
    const gain = Math.max(1, Math.round(amount * (1 + stats.expGain / 100)));
    this.xp += gain;
    this.xpEarned += gain;
    if (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.xpToNext = Math.round(40 * Math.pow(this.level, 1.35));
      const choices = pickLevelUpSkillChoices(this.activeSkills, this.passiveSkills, 3);
      if (choices.length > 0) {
        this.levelUpChoices = choices;
        this.audio.play('achievement');
        this.emitHud();
      }
    }
  }

  private applyDamageToPlayer(rawDmg: number, armor: number): void {
    const mitigated = Math.max(1, Math.round(rawDmg * (100 / (100 + armor * 2))));
    this.hp = Math.max(0, this.hp - mitigated);
    this.invincibleTimer = 0.45;
    this.triggerShake(5, 0.2);
    this.audio.play('hurt');
    this.floatingNums.push({ x: this.playerX, y: this.playerY - 26, text: `-${mitigated}`, color: '#ef4444', life: 0.75 });
    if (this.hp <= 0) {
      this.status = 'defeat';
      this.emitHud();
      this.onDefeat(this.maxHp);
    }
  }

  private spawnWaveMob(customDist?: number, customAngle?: number): void {
    const ang = customAngle ?? Math.random() * Math.PI * 2;
    const dist = customDist ?? (340 + Math.random() * 140);
    const spriteId = this.config.mobPool[Math.floor(Math.random() * this.config.mobPool.length)] || 'goblin';
    this.mobs.push({
      id: `am_${this.idCounter++}`,
      spriteId,
      x: this.playerX + Math.cos(ang) * dist,
      y: this.playerY + Math.sin(ang) * dist,
      vx: 0,
      vy: 0,
      hp: this.config.mobHpBase,
      maxHp: this.config.mobHpBase,
      dmg: this.config.mobDmgBase,
      speed: this.config.mobSpeedBase,
      radius: 20,
      isBoss: false,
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
    this.audio.play('firefox');
    this.triggerShake(8, 0.35);
    this.zones.push({ x: this.playerX + 220, y: this.playerY - 80, radius: 130, kind: 'abyss_vortex', life: 2.2, maxLife: 2.2 });
    this.mobs.push({
      id: `aboss_${this.idCounter++}`,
      spriteId: this.config.bossSpriteId,
      x: this.playerX + 220,
      y: this.playerY - 80,
      vx: 0,
      vy: 0,
      hp: this.config.bossHp,
      maxHp: this.config.bossHp,
      dmg: this.config.bossDmg,
      speed: this.config.mobSpeedBase * 0.92,
      radius: 38,
      isBoss: true,
      hitFlashUntil: 0,
      facingLeft: true,
      isMoving: true,
      atkUntil: 0,
      bossName: this.lang === 'ko' ? this.config.bossNameKo : this.config.bossNameEn,
      bossAttackTimer: 1.5,
      bossTelegraphTimer: 2.8,
      chillUntil: 0,
    });
    this.emitHud();
  }

  private findNearestMob(): ArenaMob | null {
    let best: ArenaMob | null = null;
    let bestD = Infinity;
    for (const m of this.mobs) {
      if (m.hp <= 0) continue;
      const d = Math.hypot(m.x - this.playerX, m.y - this.playerY);
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    return best;
  }

  private render(now: number): void {
    if (!this.ctx || !this.canvas) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const w = this.viewportW;
    const h = this.viewportH;
    const { theme } = this.config;
    ctx.fillStyle = theme.floorBg;
    ctx.fillRect(0, 0, w, h);

    const sx = this.shakeTime > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;
    const sy = this.shakeTime > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;
    const camX = this.playerX - w / 2 + sx;
    const camY = this.playerY - h / 2 + sy;

    ctx.save();
    ctx.translate(-camX, -camY);

    // 1. /tower-Grade Seamless Textured Stone Floor Pattern + Fallback Grid
    const floorImg = this.assets.images.get(theme.floorTextureKey);
    if (floorImg && floorImg.width > 0) {
      let pat = this.tilePatternCache.get(theme.floorTextureKey);
      if (pat === undefined) {
        pat = ctx.createPattern(floorImg, 'repeat');
        this.tilePatternCache.set(theme.floorTextureKey, pat);
      }
      if (pat) {
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = pat;
        ctx.fillRect(camX, camY, w, h);
        ctx.restore();
      }
    } else {
      const step = 64;
      const startX = Math.floor(camX / step) * step;
      const startY = Math.floor(camY / step) * step;
      ctx.strokeStyle = theme.tileLine;
      ctx.lineWidth = 1.2;
      for (let x = startX; x < camX + w + step; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, camY);
        ctx.lineTo(x, camY + h);
        ctx.stroke();
      }
      for (let y = startY; y < camY + h + step; y += step) {
        ctx.beginPath();
        ctx.moveTo(camX, y);
        ctx.lineTo(camX + w, y);
        ctx.stroke();
      }
    }

    // 2. Infinite Battlefield Ambient Ground Rune Anchors (no cramping wall box)
    ctx.save();
    const cellStep = 420;
    const minGX = Math.floor((camX - cellStep) / cellStep) * cellStep;
    const maxGX = camX + w + cellStep;
    const minGY = Math.floor((camY - cellStep) / cellStep) * cellStep;
    const maxGY = camY + h + cellStep;
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1.25;
    for (let gy = minGY; gy <= maxGY; gy += cellStep) {
      for (let gx = minGX; gx <= maxGX; gx += cellStep) {
        const seed = Math.sin(gx * 0.013 + gy * 0.029);
        const rx = gx + seed * 85;
        const ry = gy + Math.cos(gx * 0.019 - gy * 0.017) * 85;
        const glowR = 46 + Math.sin(this.elapsedSec * 1.6 + gx) * 6;
        const rg = ctx.createRadialGradient(rx, ry, 2, rx, ry, glowR);
        rg.addColorStop(0, theme.accent + '28');
        rg.addColorStop(0.65, theme.border + '14');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(rx, ry, glowR, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.24;
        ctx.beginPath();
        ctx.arc(rx, ry, 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();

    // 3. Additive Ground VFX Zones & Boss Red Telegraphs (Calm, dignified rotation)
    for (const z of this.zones) {
      if (z.kind === 'boss_telegraph') {
        const pct = 1 - Math.max(0, z.life / z.maxLife);
        ctx.save();
        ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.9)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(239, 68, 68, 0.34)';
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
      ctx.globalCompositeOperation = 'lighter';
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

    // 4. Rich RPG Loot Drops (Sprites, Spinning Coins, Starlight Crystals, Light Pillars)
    for (const dr of this.drops) {
      const bob = Math.sin(this.elapsedSec * 4.4 + dr.x * 0.08 + dr.y * 0.05) * 3.2;
      if (dr.kind === 'equip' && dr.equip) {
        const beamCol =
          dr.equip.rarity === 'legendary'
            ? '#fb923c'
            : dr.equip.rarity === 'rare'
              ? '#facc15'
              : '#38bdf8';
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const grad = ctx.createLinearGradient(dr.x, dr.y - 78, dr.x, dr.y + 4);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.55, beamCol);
        grad.addColorStop(1, '#ffffff');
        ctx.fillStyle = grad;
        ctx.fillRect(dr.x - 6, dr.y - 78, 12, 82);
        const haloPulse = 14 + Math.sin(this.elapsedSec * 5 + dr.x) * 3;
        ctx.strokeStyle = beamCol;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(dr.x, dr.y + 4, haloPulse, haloPulse * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.48)';
        ctx.beginPath();
        ctx.ellipse(dr.x, dr.y + 5, 11, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();

        const eqSpriteKey = this.getEquipDropSpriteKey(dr.equip);
        const eqImg = this.assets.images.get(eqSpriteKey);
        if (eqImg && eqImg.width > 0) {
          ctx.drawImage(eqImg, dr.x - 14, dr.y - 17 + bob, 28, 28);
        } else {
          ctx.fillStyle = beamCol;
          ctx.beginPath();
          ctx.arc(dr.x, dr.y - 4 + bob, 9, 0, Math.PI * 2);
          ctx.fill();
        }
        if (Math.hypot(dr.x - this.playerX, dr.y - this.playerY) < 250) {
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
        const flaskImg = this.assets.images.get('item-flask');
        ctx.save();
        const hg = ctx.createRadialGradient(dr.x, dr.y - 3 + bob, 1, dr.x, dr.y - 3 + bob, 15);
        hg.addColorStop(0, 'rgba(74, 222, 128, 0.35)');
        hg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(dr.x, dr.y - 3 + bob, 15, 0, Math.PI * 2);
        ctx.fill();
        if (flaskImg && flaskImg.width > 0) {
          ctx.drawImage(flaskImg, dr.x - 10, dr.y - 13 + bob, 20, 20);
        } else {
          ctx.fillStyle = '#4ade80';
          ctx.beginPath();
          ctx.arc(dr.x, dr.y - 3 + bob, 6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (dr.kind === 'gold') {
        const spinW = Math.max(0.32, Math.abs(Math.cos(this.elapsedSec * 5.2 + dr.x * 0.1))) * 6.5;
        ctx.save();
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.ellipse(dr.x + 1, dr.y - 3 + bob, spinW + 1, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.ellipse(dr.x, dr.y - 3 + bob, spinW, 6.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef9c3';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(dr.x - spinW * 0.25, dr.y - 5 + bob, Math.max(1.2, spinW * 0.35), 2);
        ctx.restore();
      } else {
        // Faceted Starlight XP Crystal Shard
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const xg = ctx.createRadialGradient(dr.x, dr.y - 3 + bob, 1, dr.x, dr.y - 3 + bob, 13);
        xg.addColorStop(0, 'rgba(56, 189, 248, 0.5)');
        xg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = xg;
        ctx.beginPath();
        ctx.arc(dr.x, dr.y - 3 + bob, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.moveTo(dr.x, dr.y - 10 + bob);
        ctx.lineTo(dr.x + 5.5, dr.y - 3 + bob);
        ctx.lineTo(dr.x, dr.y + 3.5 + bob);
        ctx.lineTo(dr.x - 5.5, dr.y - 3 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#bae6fd';
        ctx.beginPath();
        ctx.moveTo(dr.x, dr.y - 10 + bob);
        ctx.lineTo(dr.x + 2.6, dr.y - 3 + bob);
        ctx.lineTo(dr.x, dr.y + 1 + bob);
        ctx.lineTo(dr.x - 3.6, dr.y - 3 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // 5. Y-Sorted Mobs, Companions & Player Hero
    type RenderEnt = { y: number; draw: () => void };
    const queue: RenderEnt[] = [];

    for (const mob of this.mobs) {
      if (mob.hp <= 0) continue;
      queue.push({
        y: mob.y,
        draw: () => {
          const anim: 'idle' | 'walk' | 'atk' =
            now < mob.atkUntil ? 'atk' : mob.isMoving ? 'walk' : 'idle';
          this.drawArenaSprite(
            ctx,
            mob.spriteId,
            mob.x,
            mob.y,
            mob.isBoss ? 86 : 48,
            mob.facingLeft,
            mob.hitFlashUntil > now,
            anim,
            mob.isBoss ? '#f43f5e' : undefined,
          );
          if (!mob.isBoss && mob.hp < mob.maxHp) {
            ctx.fillStyle = 'rgba(0,0,0,0.8)';
            ctx.fillRect(mob.x - 20, mob.y - 34, 40, 5);
            ctx.fillStyle = mob.chillUntil > now ? '#38bdf8' : '#ef4444';
            ctx.fillRect(mob.x - 20, mob.y - 34, 40 * Math.max(0, mob.hp / mob.maxHp), 5);
          }
        },
      });
    }

    for (const comp of this.companions) {
      queue.push({
        y: comp.y,
        draw: () => {
          const anim: 'idle' | 'walk' | 'atk' =
            now < comp.atkUntil ? 'atk' : comp.isMoving ? 'walk' : 'idle';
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
        },
      });
    }

    const playerSprite = this.getPlayerSpriteId();
    const playerAnim = this.getPlayerAnimState(now);
    queue.push({
      y: this.playerY,
      draw: () => {
        // Hero Starlight Foot Ring
        ctx.save();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(this.playerX, this.playerY + 18, 22, 10, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        this.drawArenaSprite(
          ctx,
          playerSprite,
          this.playerX,
          this.playerY,
          56,
          this.playerFacingLeft,
          false,
          playerAnim,
        );
      },
    });

    queue.sort((a, b) => a.y - b.y);
    for (const ent of queue) ent.draw();

    // 6. Sleek Starlight Crescent Orbiting Blades with Luminous Motion Trails
    const orbitLv = this.activeSkills['skill_star_slash'] || 0;
    if (orbitLv > 0) {
      const bladeCount = Math.min(5, 2 + Math.floor(orbitLv / 2));
      const orbitR = 78;
      ctx.save();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(this.playerX, this.playerY, orbitR, 0, Math.PI * 2);
      ctx.stroke();

      for (let b = 0; b < bladeCount; b++) {
        const ang = this.orbitAngle + (b * Math.PI * 2) / bladeCount;
        // Soft tapered crescent motion ribbon behind each blade
        ctx.globalCompositeOperation = 'lighter';
        for (let seg = 6; seg >= 1; seg--) {
          const aStart = ang - seg * 0.11;
          const aEnd = aStart + 0.12;
          ctx.strokeStyle = seg <= 2 ? 'rgba(253, 224, 71, 0.52)' : 'rgba(56, 189, 248, 0.34)';
          ctx.globalAlpha = (1 - seg / 7) * 0.65;
          ctx.lineWidth = Math.max(1.5, (7 - seg) * 1.15);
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
        // Outer cyan-gold crescent blade silhouette
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(0, -16);
        ctx.quadraticCurveTo(9, -2, 2, 13);
        ctx.quadraticCurveTo(0, 4, -5, 9);
        ctx.quadraticCurveTo(-3, -4, 0, -16);
        ctx.closePath();
        ctx.fill();
        // Razor white-gold cutting edge
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.quadraticCurveTo(6, -2, 1.5, 10);
        ctx.quadraticCurveTo(1, 1, -2, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // 7. Slash Arcs, Beams, Chain Lightning & Rings
    for (const ef of this.effects) {
      const alpha = Math.max(0, ef.life / ef.maxLife);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;
      if (ef.kind === 'slash' && ef.angle !== undefined) {
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 8 * alpha + 2;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.radius, ef.angle - 0.85, ef.angle + 0.85);
        ctx.stroke();
      } else if (ef.kind === 'beam' && ef.angle !== undefined) {
        ctx.translate(ef.x, ef.y);
        ctx.rotate(ef.angle);
        const grad = ctx.createLinearGradient(0, 0, ef.radius, 0);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.5, ef.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, -14 * alpha, ef.radius, 28 * alpha);
      } else if (ef.kind === 'lightning' && ef.points && ef.points.length > 1) {
        ctx.strokeStyle = '#93c5fd';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(ef.points[0].x, ef.points[0].y);
        for (let i = 1; i < ef.points.length; i++) {
          const midX = (ef.points[i - 1].x + ef.points[i].x) / 2 + (Math.random() - 0.5) * 18;
          const midY = (ef.points[i - 1].y + ef.points[i].y) / 2 + (Math.random() - 0.5) * 18;
          ctx.lineTo(midX, midY);
          ctx.lineTo(ef.points[i].x, ef.points[i].y);
        }
        ctx.stroke();
      } else {
        // Multi-layered arcane radial shockwave with notched segments & petal spikes
        const rCur = ef.radius * (1.1 - alpha * 0.25);
        const rg = ctx.createRadialGradient(ef.x, ef.y, rCur * 0.2, ef.x, ef.y, rCur);
        rg.addColorStop(0, 'rgba(0,0,0,0)');
        rg.addColorStop(0.75, ef.color + '26');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, rCur, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 3;
        for (let s = 0; s < 6; s++) {
          const a0 = this.elapsedSec * 2.2 + (s * Math.PI * 2) / 6;
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, rCur, a0, a0 + Math.PI / 4.5);
          ctx.stroke();
        }
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, rCur * 0.72, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 8. Stylized Directional & Radial Projectiles + Hit Particles
    for (const p of this.projectiles) {
      const ang = Math.atan2(p.vy, p.vx);
      const shape = p.shape || (p.fromEnemy ? 'boss_shard' : 'lance');
      const scale = Math.max(0.85, p.radius / 8);

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);
      ctx.globalCompositeOperation = 'lighter';

      if (shape === 'arrow') {
        // Emerald wind-arrow with luminous feathered wake & sharp broadhead
        const trail = ctx.createLinearGradient(-26 * scale, 0, 12 * scale, 0);
        trail.addColorStop(0, 'rgba(0,0,0,0)');
        trail.addColorStop(0.55, p.color);
        trail.addColorStop(1, '#ecfdf5');
        ctx.strokeStyle = trail;
        ctx.lineWidth = 2.4 * scale;
        ctx.beginPath();
        ctx.moveTo(-26 * scale, 0);
        ctx.lineTo(10 * scale, 0);
        ctx.stroke();
        // Fletching tail
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(-18 * scale, 0);
        ctx.lineTo(-26 * scale, -5 * scale);
        ctx.lineTo(-22 * scale, 0);
        ctx.lineTo(-26 * scale, 5 * scale);
        ctx.closePath();
        ctx.fill();
        // Broadhead
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(15 * scale, 0);
        ctx.lineTo(3 * scale, -5.5 * scale);
        ctx.lineTo(6 * scale, 0);
        ctx.lineTo(3 * scale, 5.5 * scale);
        ctx.closePath();
        ctx.fill();
      } else if (shape === 'flame') {
        // Fiery comet-dagger projectile with golden molten core
        const tg = ctx.createLinearGradient(-24 * scale, 0, 14 * scale, 0);
        tg.addColorStop(0, 'rgba(239, 68, 68, 0)');
        tg.addColorStop(0.45, '#ea580c');
        tg.addColorStop(1, '#fde047');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.moveTo(15 * scale, 0);
        ctx.quadraticCurveTo(0, -8 * scale, -24 * scale, -2 * scale);
        ctx.lineTo(-16 * scale, 0);
        ctx.lineTo(-24 * scale, 2 * scale);
        ctx.quadraticCurveTo(0, 8 * scale, 15 * scale, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.moveTo(12 * scale, 0);
        ctx.lineTo(-2 * scale, -3.5 * scale);
        ctx.lineTo(-6 * scale, 0);
        ctx.lineTo(-2 * scale, 3.5 * scale);
        ctx.closePath();
        ctx.fill();
      } else if (shape === 'boss_shard') {
        // Dark-crimson crystalline thorn barrage
        ctx.fillStyle = '#be123c';
        ctx.beginPath();
        ctx.moveTo(15 * scale, 0);
        ctx.lineTo(-3 * scale, -7 * scale);
        ctx.lineTo(-15 * scale, -2.5 * scale);
        ctx.lineTo(-9 * scale, 0);
        ctx.lineTo(-15 * scale, 2.5 * scale);
        ctx.lineTo(-3 * scale, 7 * scale);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fda4af';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(11 * scale, 0);
        ctx.lineTo(0, -2.5 * scale);
        ctx.lineTo(-4 * scale, 0);
        ctx.lineTo(0, 2.5 * scale);
        ctx.closePath();
        ctx.fill();
      } else {
        // Starlight arcane lance / crescent spearhead
        const lg = ctx.createLinearGradient(-22 * scale, 0, 14 * scale, 0);
        lg.addColorStop(0, 'rgba(0,0,0,0)');
        lg.addColorStop(0.6, p.color);
        lg.addColorStop(1, '#ffffff');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.moveTo(15 * scale, 0);
        ctx.lineTo(-2 * scale, -6 * scale);
        ctx.lineTo(-22 * scale, 0);
        ctx.lineTo(-2 * scale, 6 * scale);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(12 * scale, 0);
        ctx.lineTo(0, -2.4 * scale);
        ctx.lineTo(-8 * scale, 0);
        ctx.lineTo(0, 2.4 * scale);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 9. Floating Damage / Loot Text
    ctx.textAlign = 'center';
    for (const f of this.floatingNums) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.5));
      ctx.font = f.isCrit ? '900 16px ui-monospace, monospace' : '800 13px ui-monospace, monospace';
      ctx.fillStyle = '#000000';
      ctx.fillText(f.text, f.x + 1.5, f.y + 1.5);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    ctx.restore();

    // 10. Torchlight Radial Atmospheric Vignette (Screen Space)
    if (!this.vignetteGrad || this.vignetteW !== w || this.vignetteH !== h) {
      this.vignetteW = w;
      this.vignetteH = h;
      this.vignetteGrad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.72);
      this.vignetteGrad.addColorStop(0, 'rgba(0,0,0,0)');
      this.vignetteGrad.addColorStop(1, theme.fog);
    }
    ctx.fillStyle = this.vignetteGrad;
    ctx.fillRect(0, 0, w, h);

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
  ): void {
    const img = this.assets.images.get(spriteId) || this.assets.images.get('clotharmor');
    const sheet = this.assets.sheets.get(spriteId);
    const smeta = this.assets.sheetsMeta[spriteId];
    const ms = this.elapsedSec * 1000;

    ctx.save();
    ctx.translate(x, y);

    if (auraColor) {
      ctx.save();
      ctx.strokeStyle = auraColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, size * 0.34, size * 0.42, size * 0.17, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(0, size * 0.35, size * 0.34, size * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();

    if (flipLeft) ctx.scale(-1, 1);
    if (hitFlash) ctx.filter = 'brightness(2.3) saturate(1.4)';

    if (sheet && smeta) {
      let row = smeta.idleRow;
      let col = smeta.idleStart;
      if (animState === 'walk') {
        row = smeta.walkRow;
        col = Math.floor(ms / 110) % Math.max(1, smeta.walkFrames);
      } else if (animState === 'atk') {
        row = smeta.atkRow;
        col = smeta.atkStart + (Math.floor(ms / 95) % Math.max(1, smeta.atkFrames));
      } else {
        row = smeta.idleRow;
        col = smeta.idleStart + (Math.floor(ms / 400) % Math.max(1, smeta.idleFrames));
      }
      ctx.drawImage(
        sheet,
        col * smeta.frameW,
        row * smeta.frameH,
        smeta.frameW,
        smeta.frameH,
        -size / 2,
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
