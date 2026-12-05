import type { LoadedQuestAssets } from './assets';
import type { QuestAudioManager } from './audio';
import {
  type ArenaBattleConfig,
  QUEST_ACTIVE_SKILLS,
  QUEST_PASSIVE_SKILLS,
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
  bossName?: string;
  bossAttackTimer: number;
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
}

interface ArenaEffect {
  x: number;
  y: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
  kind: 'ring' | 'meteor' | 'beam';
  angle?: number;
}

interface ArenaDrop {
  x: number;
  y: number;
  kind: 'xp' | 'gold' | 'hp' | 'equip';
  value: number;
  equip?: QuestEquipItem;
}

interface ArenaFloatingNum {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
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

  private mobs: ArenaMob[] = [];
  private projectiles: ArenaProjectile[] = [];
  private effects: ArenaEffect[] = [];
  private drops: ArenaDrop[] = [];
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

  private timeRemainingSec: number;
  private spawnTimer = 0;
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
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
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
    this.floatingNums.push({ x: this.playerX, y: this.playerY - 24, text: `+${heal} HP`, color: '#4ade80', life: 0.9 });
    this.emitHud();
  }

  public useMpPotion(): void {
    if (this.status !== 'running' || this.mpPotions <= 0 || this.mp >= this.maxMp) return;
    this.mpPotions -= 1;
    const restore = Math.max(25, Math.round(this.maxMp * 0.5));
    this.mp = Math.min(this.maxMp, this.mp + restore);
    this.audio.play('heal');
    this.floatingNums.push({ x: this.playerX, y: this.playerY - 24, text: `+${restore} MP`, color: '#38bdf8', life: 0.9 });
    this.emitHud();
  }

  public triggerDash(): void {
    if (this.status !== 'running' || this.dashCooldown > 0) return;
    this.dashCooldown = 2.4;
    this.invincibleTimer = Math.max(this.invincibleTimer, 0.45);
    const dir = this.playerFacingLeft ? -1 : 1;
    this.playerX += dir * 95;
    this.audio.play('teleport');
    this.effects.push({ x: this.playerX, y: this.playerY, radius: 48, color: '#34d399', life: 0.35, maxLife: 0.35, kind: 'ring' });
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
    this.emitHud();
  }

  // Deterministic debug helpers for E2E tests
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
    };
  }

  private emitHud(): void {
    this.onHudUpdate(this.getHudState());
  }

  private loop = (nowMs: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    if (this.status === 'running' && !this.levelUpChoices) {
      this.update(dt, Date.now());
    }
    this.render(Date.now());

    this.hudAcc += dt;
    if (this.hudAcc >= 0.15) {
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

    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.invincibleTimer > 0) this.invincibleTimer = Math.max(0, this.invincibleTimer - dt);
    this.mp = Math.min(this.maxMp, this.mp + stats.mpRegen * dt);
    this.hp = Math.min(this.maxHp, this.hp + stats.hpRegen * 0.5 * dt);
    this.orbitAngle += dt * 3.8;

    // Movement (Keyboard / Joystick / AUTO AI)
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
      // Smart AUTO: collect nearby drops or kite mobs
      const nearDrop = this.drops[0];
      const nearestMob = this.findNearestMob();
      if (nearDrop && (!nearestMob || Math.hypot(nearDrop.x - this.playerX, nearDrop.y - this.playerY) < 180)) {
        const dx = nearDrop.x - this.playerX;
        const dy = nearDrop.y - this.playerY;
        const d = Math.max(1, Math.hypot(dx, dy));
        mx = dx / d;
        my = dy / d;
      } else if (nearestMob) {
        const dx = nearestMob.x - this.playerX;
        const dy = nearestMob.y - this.playerY;
        const d = Math.max(1, Math.hypot(dx, dy));
        const idealDist = heroDef.primaryAttack.projectile ? 150 : 48;
        if (d > idealDist + 16) {
          mx = dx / d;
          my = dy / d;
        } else if (d < idealDist - 22) {
          mx = -dx / d;
          my = -dy / d;
        }
      }
    }

    const mag = Math.hypot(mx, my);
    if (mag > 0.05) {
      const nx = mx / Math.max(1, mag);
      const ny = my / Math.max(1, mag);
      this.playerX = Math.max(-720, Math.min(720, this.playerX + nx * stats.moveSpeed * dt));
      this.playerY = Math.max(-520, Math.min(520, this.playerY + ny * stats.moveSpeed * dt));
      if (Math.abs(nx) > 0.1) this.playerFacingLeft = nx < 0;
    }

    // Countdown & Boss Spawn
    if (!this.bossSpawned) {
      this.timeRemainingSec = Math.max(0, this.timeRemainingSec - dt);
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.mobs.length < 36) {
        this.spawnTimer = this.config.spawnIntervalSec;
        this.spawnWaveMob();
      }
      if (this.timeRemainingSec <= 0) {
        this.spawnBoss();
      }
    } else {
      // Keep light adds during boss fight
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.mobs.length < 10) {
        this.spawnTimer = 2.6;
        this.spawnWaveMob();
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

        if (heroDef.primaryAttack.projectile) {
          this.projectiles.push({
            x: this.playerX,
            y: this.playerY,
            vx: (dx / d) * 430,
            vy: (dy / d) * 430,
            dmg: stats.attackPower,
            radius: 7,
            color: heroDef.primaryAttack.color,
            life: 1.2,
            pierce: 1,
          });
        } else if (d <= heroDef.primaryAttack.range + 45) {
          this.effects.push({
            x: this.playerX + (dx / d) * 28,
            y: this.playerY + (dy / d) * 28,
            radius: heroDef.primaryAttack.range * 0.72,
            color: heroDef.primaryAttack.color,
            life: 0.2,
            maxLife: 0.2,
            kind: 'ring',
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

    // Update Mobs
    for (const mob of this.mobs) {
      if (mob.hp <= 0) continue;
      const dx = this.playerX - mob.x;
      const dy = this.playerY - mob.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      mob.vx = (dx / dist) * mob.speed;
      mob.vy = (dy / dist) * mob.speed;
      mob.x += mob.vx * dt;
      mob.y += mob.vy * dt;
      mob.facingLeft = dx < 0;

      if (mob.isBoss) {
        mob.bossAttackTimer -= dt;
        if (mob.bossAttackTimer <= 0) {
          mob.bossAttackTimer = 2.4;
          const count = 6;
          for (let i = 0; i < count; i++) {
            const ang = (i / count) * Math.PI * 2 + this.orbitAngle;
            this.projectiles.push({
              x: mob.x,
              y: mob.y,
              vx: Math.cos(ang) * 210,
              vy: Math.sin(ang) * 210,
              dmg: Math.round(mob.dmg * 0.85),
              radius: 9,
              color: '#f43f5e',
              life: 2.2,
              pierce: 1,
              fromEnemy: true,
            });
          }
        }
      }

      if (dist <= mob.radius + 18 && this.invincibleTimer <= 0) {
        this.applyDamageToPlayer(mob.dmg, stats.armor);
      }
    }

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
      if (d <= 95) {
        dr.x += ((this.playerX - dr.x) / Math.max(1, d)) * 340 * dt;
        dr.y += ((this.playerY - dr.y) / Math.max(1, d)) * 340 * dt;
      }
      if (d <= 24) {
        if (dr.kind === 'xp') this.gainArenaXp(dr.value);
        else if (dr.kind === 'gold') this.goldEarned += Math.round(dr.value * (1 + stats.goldGain / 100));
        else if (dr.kind === 'hp') {
          this.hp = Math.min(this.maxHp, this.hp + dr.value);
          this.audio.play('heal');
        } else if (dr.kind === 'equip' && dr.equip) {
          this.itemsEarned.push(dr.equip);
          this.audio.play('loot');
          this.floatingNums.push({
            x: this.playerX,
            y: this.playerY - 26,
            text: this.lang === 'ko' ? `[장비] ${dr.equip.nameKo}` : `[Gear] ${dr.equip.nameEn}`,
            color: '#fbbf24',
            life: 1.1,
          });
        }
      } else {
        nextDrops.push(dr);
      }
    }
    this.drops = nextDrops;

    this.effects.forEach((e) => (e.life -= dt));
    this.effects = this.effects.filter((e) => e.life > 0);
    this.floatingNums.forEach((f) => {
      f.life -= dt;
      f.y -= 28 * dt;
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
    const dmg = Math.round((sk.baseDamage + stats.attackPower * 0.75) * (1 + (lv - 1) * 0.22));
    const now = Date.now();

    if (sk.pattern === 'wind_volley') {
      const target = this.findNearestMob();
      const baseAng = target ? Math.atan2(target.y - this.playerY, target.x - this.playerX) : 0;
      for (let i = -2; i <= 2; i++) {
        const ang = baseAng + i * 0.18;
        this.projectiles.push({
          x: this.playerX,
          y: this.playerY,
          vx: Math.cos(ang) * 380,
          vy: Math.sin(ang) * 380,
          dmg,
          radius: 8,
          color: sk.color,
          life: 1.1,
          pierce: 2,
        });
      }
    } else if (sk.pattern === 'flame_meteor') {
      const target = this.findNearestMob() || { x: this.playerX + 80, y: this.playerY };
      this.effects.push({ x: target.x, y: target.y, radius: sk.baseRadius, color: sk.color, life: 0.45, maxLife: 0.45, kind: 'meteor' });
      for (const m of this.mobs) {
        if (Math.hypot(m.x - target.x, m.y - target.y) <= sk.baseRadius + m.radius) {
          this.damageMob(m, Math.round(dmg * 1.25), stats, now);
        }
      }
    } else {
      this.effects.push({ x: this.playerX, y: this.playerY, radius: sk.baseRadius, color: sk.color, life: 0.35, maxLife: 0.35, kind: 'ring' });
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
    if (stats.lifesteal > 0) {
      this.hp = Math.min(this.maxHp, this.hp + Math.max(1, Math.round((dmg * stats.lifesteal) / 100)));
    }
    this.floatingNums.push({
      x: mob.x + (Math.random() - 0.5) * 16,
      y: mob.y - mob.radius,
      text: isCrit ? `${dmg}!` : `${dmg}`,
      color: isCrit ? '#fde047' : '#ffffff',
      life: 0.65,
    });
    if (mob.hp <= 0) {
      this.handleMobKilled(mob);
    }
  }

  private handleMobKilled(mob: ArenaMob): void {
    this.kills += 1;
    this.audio.play(Math.random() < 0.5 ? 'kill1' : 'kill2');
    const stats = computeHeroTotalStats(this.saveSnapshot);

    if (mob.isBoss) {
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

    this.drops.push({ x: mob.x, y: mob.y, kind: 'xp', value: Math.round(12 + this.config.episode * 2) });
    if (Math.random() < 0.55) {
      this.drops.push({ x: mob.x + 12, y: mob.y, kind: 'gold', value: Math.round(10 * this.config.goldMult) });
    }
    if (Math.random() < 0.18) {
      this.drops.push({
        x: mob.x - 10,
        y: mob.y + 8,
        kind: 'equip',
        value: 1,
        equip: rollEquipmentDrop(this.config.dropLevel, false, stats.magicFind),
      });
    }
    const rId = rollRuneDrop(false);
    if (rId) this.runesEarned[rId] += 1;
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
    this.audio.play('hurt');
    this.floatingNums.push({ x: this.playerX, y: this.playerY - 24, text: `-${mitigated}`, color: '#ef4444', life: 0.75 });
    if (this.hp <= 0) {
      this.status = 'defeat';
      this.emitHud();
      this.onDefeat(this.maxHp);
    }
  }

  private spawnWaveMob(): void {
    const ang = Math.random() * Math.PI * 2;
    const dist = 340 + Math.random() * 110;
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
      radius: 18,
      isBoss: false,
      hitFlashUntil: 0,
      facingLeft: false,
      bossAttackTimer: 0,
    });
  }

  private spawnBoss(): void {
    this.bossSpawned = true;
    this.audio.play('firefox');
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
      radius: 36,
      isBoss: true,
      hitFlashUntil: 0,
      facingLeft: true,
      bossName: this.lang === 'ko' ? this.config.bossNameKo : this.config.bossNameEn,
      bossAttackTimer: 1.5,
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

    const { theme } = this.config;
    ctx.fillStyle = theme.floorBg;
    ctx.fillRect(0, 0, this.viewportW, this.viewportH);

    const camX = this.playerX - this.viewportW / 2;
    const camY = this.playerY - this.viewportH / 2;

    ctx.save();
    ctx.translate(-camX, -camY);

    // Biome Grid Floor
    const step = 48;
    const startX = Math.floor(camX / step) * step;
    const startY = Math.floor(camY / step) * step;
    ctx.strokeStyle = theme.tileLine;
    ctx.lineWidth = 1;
    for (let x = startX; x < camX + this.viewportW + step; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, camY);
      ctx.lineTo(x, camY + this.viewportH);
      ctx.stroke();
    }
    for (let y = startY; y < camY + this.viewportH + step; y += step) {
      ctx.beginPath();
      ctx.moveTo(camX, y);
      ctx.lineTo(camX + this.viewportW, y);
      ctx.stroke();
    }

    // Arena Boundary Ring
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 4;
    ctx.strokeRect(-740, -540, 1480, 1080);

    // Effects
    for (const ef of this.effects) {
      const alpha = Math.max(0, ef.life / ef.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.7;
      ctx.strokeStyle = ef.color;
      ctx.fillStyle = ef.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(ef.x, ef.y, ef.radius, 0, Math.PI * 2);
      if (ef.kind === 'meteor') ctx.fill();
      else ctx.stroke();
      ctx.restore();
    }

    // Drops
    for (const dr of this.drops) {
      ctx.fillStyle =
        dr.kind === 'xp'
          ? '#38bdf8'
          : dr.kind === 'gold'
            ? '#fde047'
            : dr.kind === 'hp'
              ? '#4ade80'
              : '#fb923c';
      ctx.beginPath();
      ctx.arc(dr.x, dr.y, dr.kind === 'equip' ? 9 : 5, 0, Math.PI * 2);
      ctx.fill();
      if (dr.kind === 'equip') {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // Mobs
    for (const mob of this.mobs) {
      if (mob.hp <= 0) continue;
      this.drawArenaSprite(ctx, mob.spriteId, mob.x, mob.y, mob.isBoss ? 72 : 40, mob.facingLeft, mob.hitFlashUntil > now);
      if (!mob.isBoss && mob.hp < mob.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(mob.x - 18, mob.y - 28, 36, 4);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(mob.x - 18, mob.y - 28, 36 * Math.max(0, mob.hp / mob.maxHp), 4);
      }
    }

    // Player Hero Sprite (SNSHero)
    const heroDef = getQuestHeroDef(this.saveSnapshot.selectedHero || 'kadan');
    const heroSprite = heroDef.spriteOverride || this.saveSnapshot.armor || 'clotharmor';
    this.drawArenaSprite(ctx, heroSprite, this.playerX, this.playerY, 46, this.playerFacingLeft, false);

    // Projectiles
    for (const p of this.projectiles) {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating Damage / Loot Text
    ctx.font = '900 13px ui-monospace, monospace';
    ctx.textAlign = 'center';
    for (const f of this.floatingNums) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.4));
      ctx.fillStyle = '#000000';
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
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
  ): void {
    const img = this.assets.images.get(spriteId) || this.assets.images.get('goblin');
    const sheet = this.assets.sheets.get(spriteId);
    const smeta = this.assets.sheetsMeta[spriteId];
    ctx.save();
    ctx.translate(x, y);
    if (flipLeft) ctx.scale(-1, 1);
    if (hitFlash) ctx.filter = 'brightness(2.2)';

    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(0, size * 0.36, size * 0.34, size * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();

    if (sheet && smeta) {
      ctx.drawImage(sheet, smeta.idleStart * smeta.frameW, smeta.idleRow * smeta.frameH, smeta.frameW, smeta.frameH, -size / 2, -size / 2, size, size);
    } else if (img) {
      ctx.drawImage(img, -size / 2, -size / 2, size, size);
    } else {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
