import { QuestArenaEngine } from '../quest/arenaEngine';
import { BrowserQuestEngine } from '../quest/engine';
import { applyDiaResistanceToDamage, getDiaRpgState } from './diaRpgState';
import { getDiaActBossForEpisode, type DiaActBossSpec } from './diaActBossConfig';

export type DiaBossPatternKind =
  | 'line_beam'
  | 'cross_beam'
  | 'blink_strike'
  | 'poison_nova'
  | 'bolt_barrage'
  | 'frost_charge'
  | 'skull_orb'
  | 'red_lightning_hose'
  | 'firestorm_ring';

export interface DiaArenaBossTelegraph {
  id: number;
  kind: DiaBossPatternKind;
  x: number;
  y: number;
  angle: number;
  length: number;
  halfWidth: number;
  destX: number;
  destY: number;
  radius: number;
  life: number;
  maxLife: number;
  dmg: number;
  color: string;
  labelKo: string;
  labelEn: string;
  bossRef: any;
  detonated?: boolean;
  hoseTickAcc?: number;
}

export interface DiaFieldBossTelegraph {
  id: number;
  kind: 'line_beam' | 'blink_strike';
  x: number;
  y: number;
  angle: number;
  lengthTiles: number;
  halfWidthTiles: number;
  destX: number;
  destY: number;
  radiusTiles: number;
  startedAt: number;
  endsAt: number;
  dmg: number;
  color: string;
  bossRef: any;
  detonated?: boolean;
}

const TILE_SIZE = 16;
let installed = false;
let nextTelegraphId = 1;

/**
 * Authentic Diablo II Mana Burn (마나 번) hostile affix/boss gimmick for Nightmare (r>=1) & Hell (r>=2).
 * Uses a per-arena cooldown (4.0s Nightmare / 8.0s Hell) so the MP orb oscillates dynamically
 * without permanently locking non-Warmth classes at 0 MP.
 */
function applyEnemyManaBurn(
  arena: any,
  pctOfMaxMp: number,
  labelKo: string,
  bossReinc = 1,
): number {
  if (!arena || arena.status !== 'running' || pctOfMaxMp <= 0) return 0;
  if (arena.isPlayerInsideDragonShield?.() || (arena.mythicStealthTimer || 0) > 0) return 0;
  const elapsed = Number(arena.elapsedSec) || 0;
  const icd = bossReinc >= 2 ? 8.0 : 4.0;
  const lastAt = Number(arena.__diaLastManaBurnSec ?? -999);
  if (elapsed - lastAt < icd) return 0;
  arena.__diaLastManaBurnSec = elapsed;

  const maxMp = Math.max(1, Number(arena.maxMp) || 100);
  const curMp = Math.max(0, Number(arena.mp) || 0);
  const burn = Math.max(12, Math.round(maxMp * pctOfMaxMp));
  const drained = Math.min(curMp, burn);
  arena.mp = Math.max(0, curMp - burn);
  arena.__diaManaBurnCount = (arena.__diaManaBurnCount || 0) + 1;
  if (drained > 0) {
    arena.pushFloatingNum?.({
      x: arena.playerX + 12,
      y: arena.playerY - 52,
      text: `-${Math.round(drained)} ${arena.lang === 'en' ? 'MANA BURN' : '마나 번'}`,
      color: '#38bdf8',
      life: 0.85,
      isCrit: false,
    });
    arena.spawnParticles?.(arena.playerX, arena.playerY, '#38bdf8', 5);
  }
  return drained;
}

/**
 * Nightmare (Reincarnation 1) Hostile Crushing Strike & Mana Burn (악몽 강타 / 악몽 파쇄).
 * Combines flat damage with authentic D2 Crushing Blow (% of Max HP) so high-armor/high-HP Nightmare
 * players experience genuine HP/MP orb swings (dipping to 40~70% & triggering potions) without unfair one-shots.
 */
function applyNightmarePiercingStrike(
  arena: any,
  flatDmg: number,
  labelKo: string,
  sourcePrefix: 'BOSS' | 'ELITE',
  maxHpCapRatio: number,
  mpBurnPct: number,
  minHpRatio = 0,
): void {
  if (!arena || arena.status !== 'running') return;
  if (arena.isPlayerInsideDragonShield?.() || (arena.mythicStealthTimer || 0) > 0) return;
  if (mpBurnPct > 0) {
    applyEnemyManaBurn(arena, mpBurnPct, labelKo, 1);
  }
  const maxHp = Math.max(1, Number(arena.maxHp) || 1000);
  const effectiveRaw = Math.max(flatDmg, minHpRatio > 0 ? Math.round(maxHp * minHpRatio) : 0);
  if (effectiveRaw <= 0) return;
  const cap = Math.max(10, Math.round(maxHp * maxHpCapRatio));
  const dmg = Math.max(1, Math.min(cap, Math.round(effectiveRaw)));
  const hpBefore = Number(arena.hp) || 0;
  const srcName = `${sourcePrefix}:${labelKo}`;
  arena.__diaHitsTaken = (arena.__diaHitsTaken || 0) + 1;
  arena.__diaLastHitInfo = {
    source: srcName,
    dmgKind: 'nightmare_pierce',
    isBoss: sourcePrefix === 'BOSS',
    isElite: sourcePrefix === 'ELITE',
    rawDmg: dmg,
    mitigated: dmg,
    actualLoss: Math.min(Math.max(0, Math.round(hpBefore)), dmg),
    playerHpAfter: Math.max(0, Math.round(hpBefore - dmg)),
    atSec: Number((arena.elapsedSec || 0).toFixed(2)),
  };
  const dmgMap = (arena.__diaDamageBySource ||= {});
  dmgMap[srcName] = (dmgMap[srcName] || 0) + Math.min(Math.max(0, Math.round(hpBefore)), dmg);
  arena.pushFloatingNum?.({
    x: arena.playerX - 10,
    y: arena.playerY - 38,
    text: `-${dmg} ${arena.lang === 'en' ? 'NIGHTMARE' : '악몽강타'}`,
    color: '#c084fc',
    life: 0.85,
    isCrit: true,
  });
  arena.spawnParticles?.(arena.playerX, arena.playerY, '#a855f7', 5);
  arena.audio?.play?.('hurt');
  if (hpBefore - dmg <= 0) {
    arena.hp = 1;
    arena.invincibleTimer = 0;
    arena.__diaIncomingDmgKind = 'spell';
    arena.__diaIncomingAttackerMob = null;
    arena.__diaIncomingBossLabel = labelKo;
    arena.applyDamageToPlayer?.(Math.max(999999, maxHp * 500), 0);
  } else {
    arena.hp = hpBefore - dmg;
  }
}

/**
 * Hell (Reincarnation 2+) Boss Gimmick: Abyssal Sunder (심연 파쇄).
 * Inflicts flat, armor-piercing abyssal damage scaled strictly by episode, reincarnation & enrage duration
 * so maxed-gear players cannot sit at 100% HP forever and must complete Star Altar + Set + full build.
 */
function applyHellAbyssalSunder(
  arena: any,
  flatDmg: number,
  labelKo: string,
  bossReinc: number,
  mpBurnPct = 0,
): void {
  if (!arena || arena.status !== 'running' || bossReinc < 2 || flatDmg <= 0) return;
  if (arena.isPlayerInsideDragonShield?.() || (arena.mythicStealthTimer || 0) > 0) return;
  if (mpBurnPct > 0) {
    applyEnemyManaBurn(arena, mpBurnPct, labelKo, bossReinc);
  }
  const dmg = Math.max(1, Math.round(flatDmg));
  const hpBefore = Number(arena.hp) || 0;
  const srcName = `BOSS:${labelKo}`;
  arena.__diaHitsTaken = (arena.__diaHitsTaken || 0) + 1;
  arena.__diaLastHitInfo = {
    source: srcName,
    dmgKind: 'abyss_sunder',
    isBoss: true,
    isElite: false,
    rawDmg: dmg,
    mitigated: dmg,
    actualLoss: Math.min(Math.max(0, Math.round(hpBefore)), dmg),
    playerHpAfter: Math.max(0, Math.round(hpBefore - dmg)),
    atSec: Number((arena.elapsedSec || 0).toFixed(2)),
  };
  const dmgMap = (arena.__diaDamageBySource ||= {});
  dmgMap[srcName] = (dmgMap[srcName] || 0) + Math.min(Math.max(0, Math.round(hpBefore)), dmg);
  arena.pushFloatingNum?.({
    x: arena.playerX,
    y: arena.playerY - 40,
    text: `-${dmg} ${arena.lang === 'en' ? 'SUNDER' : '심연파쇄'}`,
    color: '#fb7185',
    life: 0.9,
    isCrit: true,
  });
  arena.spawnParticles?.(arena.playerX, arena.playerY, '#f43f5e', 5);
  arena.audio?.play?.('hurt');
  if (hpBefore - dmg <= 0) {
    arena.hp = 1;
    arena.invincibleTimer = 0;
    arena.__diaIncomingDmgKind = 'spell';
    arena.__diaIncomingAttackerMob = null;
    arena.__diaIncomingBossLabel = labelKo;
    arena.applyDamageToPlayer?.(Math.max(999999, (arena.maxHp || 1000) * 500), 0);
  } else {
    arena.hp = hpBefore - dmg;
  }
}

export function distPointToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

function chooseArenaBossPattern(boss: any, episode: number, mode?: string): DiaBossPatternKind | 'circle' {
  const seq = (boss.__diaAtkSeq = (boss.__diaAtkSeq || 0) + 1);
  const actSpec: DiaActBossSpec | null = boss.__actBossSpec || getDiaActBossForEpisode(episode, mode);
  if (actSpec) {
    if (actSpec.id === 'act1_lucian') {
      return (['poison_nova', 'bolt_barrage', 'line_beam'] as const)[(seq - 1) % 3];
    }
    if (actSpec.id === 'act2_leviathan') {
      return (['frost_charge', 'cross_beam', 'bolt_barrage'] as const)[(seq - 1) % 3];
    }
    if (actSpec.id === 'act3_bargast') {
      return (['skull_orb', 'bolt_barrage', 'blink_strike'] as const)[(seq - 1) % 3];
    }
    if (actSpec.id === 'act4_abyss_lucian') {
      return (['red_lightning_hose', 'firestorm_ring', 'cross_beam'] as const)[(seq - 1) % 3];
    }
  }
  const tag = `${boss.bossName || ''} ${boss.spriteId || ''} ${boss.kind || ''}`.toLowerCase();

  // Blink / Teleport Assassins, Wraiths, Liches, Mephisto, Shadow/Dark bosses
  if (/wraith|ghost|lich|shadow|assassin|witch|mephisto|baal|warlock|specter|void|blink|nec/.test(tag)) {
    const cycle: Array<DiaBossPatternKind | 'circle'> = ['blink_strike', 'line_beam', 'blink_strike', 'cross_beam'];
    return cycle[(seq - 1) % cycle.length];
  }
  // Dragons, Flame, Lightning, Knights: Heavy Line Breaths & Cross Beams
  if (/dragon|flame|fire|knight|diablo|butcher|spark|storm|demon|horned/.test(tag)) {
    const cycle: Array<DiaBossPatternKind | 'circle'> = ['line_beam', 'cross_beam', 'line_beam', 'circle'];
    return cycle[(seq - 1) % cycle.length];
  }
  // Golems, Giants, Episode rotation
  if (episode % 3 === 1) {
    return (['line_beam', 'cross_beam', 'blink_strike', 'circle'] as const)[(seq - 1) % 4];
  }
  if (episode % 3 === 2) {
    return (['blink_strike', 'line_beam', 'cross_beam', 'circle'] as const)[(seq - 1) % 4];
  }
  return (['cross_beam', 'blink_strike', 'line_beam', 'circle'] as const)[(seq - 1) % 4];
}

function chooseWorldRaidPattern(
  bossKind: string,
  seq: number,
): 'line_beam' | 'cross_beam' | 'blink_slam' | 'circle' {
  if (bossKind === 'flame_dragon') {
    // Ancient Flame Dragon: Sweeping Straight-Line Cataclysm Breath & Cross Inferno
    return (['line_beam', 'cross_beam', 'line_beam', 'circle'] as const)[seq % 4];
  }
  if (bossKind === 'cyclops_giant') {
    // Ancient Cyclops: Warp Slam right onto adventurers & Piercing Eye Beam
    return (['blink_slam', 'line_beam', 'blink_slam', 'cross_beam'] as const)[seq % 4];
  }
  // Iron Golem: Cross Shockwave, Siege Laser Line & Ground Slam
  return (['cross_beam', 'line_beam', 'blink_slam', 'circle'] as const)[seq % 4];
}

export function installDiaBossPatterns(): void {
  if (installed) return;
  installed = true;

  /* =========================================================================
   * 1. TOWER / ARENA BOSS PATTERNS (Line Beams, Cross Shockwaves, Blink Strikes)
   * ========================================================================= */
  const arenaProto = QuestArenaEngine.prototype as any;
  const origArenaUpdate = arenaProto.update;

  if (typeof origArenaUpdate === 'function') {
    arenaProto.update = function patchedArenaUpdateForBosses(dt: number, now: number) {
      if (getDiaRpgState().showEp4Modal) return;
      const hadCount = Array.isArray(this.zones) ? this.zones.length : 0;
      origArenaUpdate.call(this, dt, now);
      if (this.status !== 'running') return;

      const boss = Array.isArray(this.mobs)
        ? this.mobs.find((m: any) => m && m.isBoss && m.hp > 0)
        : null;
      const ep = Number(this.config?.episode) || 1;
      const bossReinc = Math.max(
        0,
        Math.floor(this.saveSnapshot?.reincarnation ?? getDiaRpgState().profile.reincarnation ?? 0),
      );
      const actSpec: DiaActBossSpec | null = boss
        ? boss.__actBossSpec || getDiaActBossForEpisode(ep, this.config?.mode)
        : null;

      // Track read-only HP/MP orb oscillation telemetry for balance testing
      if (this.maxHp > 0) {
        const hpPct = Math.max(0, Math.min(100, (Number(this.hp || 0) / Number(this.maxHp)) * 100));
        if (this.__diaMinHpPct === undefined || hpPct < this.__diaMinHpPct) this.__diaMinHpPct = hpPct;
        const wasLowHp = Boolean(this.__diaWasLowHp);
        if (!wasLowHp && hpPct < 75) {
          this.__diaHpDipCount = (this.__diaHpDipCount || 0) + 1;
          this.__diaWasLowHp = true;
        } else if (wasLowHp && hpPct >= 85) {
          this.__diaWasLowHp = false;
        }
      }
      if (this.maxMp > 0) {
        const mpPct = Math.max(0, Math.min(100, (Number(this.mp || 0) / Number(this.maxMp)) * 100));
        if (this.__diaMinMpPct === undefined || mpPct < this.__diaMinMpPct) this.__diaMinMpPct = mpPct;
        const wasLowMp = Boolean(this.__diaWasLowMp);
        if (!wasLowMp && mpPct < 65) {
          this.__diaMpDipCount = (this.__diaMpDipCount || 0) + 1;
          this.__diaWasLowMp = true;
        } else if (wasLowMp && mpPct >= 78) {
          this.__diaWasLowMp = false;
        }
      }

      // Nightmare (r=1) & Hell (r>=2) Elite Mana Burn & Elemental Surge Aura
      // Gives wave combat authentic D2 HP/MP orb tension even against high-armor/ranged builds.
      if (bossReinc >= 1 && Array.isArray(this.mobs) && this.mobs.length > 0) {
        this.__diaEliteBurnCd = (this.__diaEliteBurnCd ?? 1.8) - dt;
        if (this.__diaEliteBurnCd <= 0) {
          const nearElite = this.mobs.find(
            (m: any) =>
              m &&
              m.isElite &&
              !m.isBoss &&
              m.hp > 0 &&
              Math.hypot((m.x || 0) - (this.playerX || 0), (m.y || 0) - (this.playerY || 0)) <= 360,
          );
          if (nearElite) {
            this.__diaEliteBurnCd = bossReinc === 1 ? 3.4 : 2.2;
            this.effects?.push({
              x: nearElite.x,
              y: nearElite.y,
              radius: 155,
              color: '#38bdf8',
              life: 0.4,
              maxLife: 0.4,
              kind: 'ring',
            });
            if (bossReinc === 1) {
              const eliteShock = Math.round(62 + ep * 2.4);
              applyNightmarePiercingStrike(this, eliteShock, '정예 마나번·원소강타', 'ELITE', 0.16, 0.2, 0.13);
            } else {
              applyEnemyManaBurn(this, 0.04, '정예 마나번', bossReinc);
            }
            if (this.status !== 'running') return;
          } else {
            this.__diaEliteBurnCd = 0.45;
          }
        }
      }

      // Nightmare (Reincarnation 1) Boss Passive Gimmick: Nightmare Soul & Mana Pulse every 3.6s
      // Keeps punchy 20% HP & 24% MP orb swings for geared players while giving ungeared players fair breathing room.
      if (boss && bossReinc === 1) {
        boss.__nmAuraCd = (boss.__nmAuraCd ?? 2.6) - dt;
        if (boss.__nmAuraCd <= 0) {
          const aliveSec = Number(this.bossAliveSec) || 0;
          const enrageBonus = Math.max(0, aliveSec - 26) * 0.035;
          boss.__nmAuraCd = Math.max(2.4, 3.6 - Math.max(0, aliveSec - 26) * 0.015);
          const pulseDmg = Math.round((75 + ep * 2.6) * (1 + enrageBonus));
          this.effects?.push({
            x: boss.x,
            y: boss.y,
            radius: 340,
            color: '#a855f7',
            life: 0.42,
            maxLife: 0.42,
            kind: 'ring',
          });
          applyNightmarePiercingStrike(this, pulseDmg, '악몽의 침식', 'BOSS', 0.23, 0.24, 0.2);
          if (this.status !== 'running') return;
        }
      }

      // Hell (Reincarnation 2+) Boss Passive Gimmick: Abyssal Corruption Aura Pulse every 2.2s
      // Deals flat unmitigable pressure + ICD-gated Mana Burn escalating with bossAliveSec enrage.
      if (boss && bossReinc >= 2) {
        boss.__hellAuraCd = (boss.__hellAuraCd ?? 2.2) - dt;
        if (boss.__hellAuraCd <= 0) {
          const aliveSec = Number(this.bossAliveSec) || 0;
          const enrageBonus = Math.max(0, aliveSec - 24) * 0.068;
          boss.__hellAuraCd = Math.max(1.35, 2.2 - Math.max(0, aliveSec - 24) * 0.014);
          const pulseDmg = Math.round(
            (170 + ep * 11) * (1 + (bossReinc - 2) * 0.5) * (1 + enrageBonus),
          );
          this.effects?.push({
            x: boss.x,
            y: boss.y,
            radius: 380,
            color: '#f43f5e',
            life: 0.45,
            maxLife: 0.45,
            kind: 'ring',
          });
          applyHellAbyssalSunder(this, pulseDmg, '심연 침식 오라', bossReinc, 0.04);
          if (this.status !== 'running') return;
        }
      }

      // Duriel-archetype Act 2 Passive Holy Freeze Aura pulse every 1.25s
      if (boss && actSpec?.id === 'act2_leviathan') {
        boss.__holyFreezeCd = (boss.__holyFreezeCd ?? 0.85) - dt;
        if (boss.__holyFreezeCd <= 0) {
          boss.__holyFreezeCd = 1.25;
          this.effects?.push({
            x: boss.x,
            y: boss.y,
            radius: 175,
            color: '#38bdf8',
            life: 0.42,
            maxLife: 0.42,
            kind: 'ring',
          });
          const distToPlayer = Math.hypot(this.playerX - boss.x, this.playerY - boss.y);
          if (distToPlayer <= 175) {
            this.spawnParticles?.(this.playerX, this.playerY, '#7dd3fc', 4);
            if (this.invincibleTimer <= 0) {
              this.__diaIncomingDmgKind = 'cold';
              this.__diaIncomingAttackerMob = null;
              this.applyDamageToPlayer?.(Math.max(4, Math.round(boss.dmg * 0.09)), this.cachedStats?.armor || 0);
            }
          }
        }
      }

      // Convert freshly spawned circular `boss_telegraph` zones into diverse patterns!
      if (boss && Array.isArray(this.zones) && this.zones.length > hadCount) {
        for (let i = this.zones.length - 1; i >= hadCount; i--) {
          const z = this.zones[i];
          if (!z || z.kind !== 'boss_telegraph') continue;
          const chosen = chooseArenaBossPattern(boss, ep, this.config?.mode);
          if (chosen === 'circle') continue;

          // Replace boring circle telegraph with richer pattern
          this.zones.splice(i, 1);
          const list: DiaArenaBossTelegraph[] = (this.__diaBossTelegraphs ||= []);
          const angle = Math.atan2(this.playerY - boss.y, this.playerX - boss.x);
          const isKo = this.lang === 'ko';

          if (chosen === 'poison_nova') {
            list.push({
              id: nextTelegraphId++,
              kind: 'poison_nova',
              x: boss.x,
              y: boss.y,
              angle,
              length: 0,
              halfWidth: 0,
              destX: boss.x,
              destY: boss.y,
              radius: 220,
              life: 1.0,
              maxLife: 1.0,
              dmg: Math.round((z.dmg || boss.dmg * 1.5)),
              color: '#10b981',
              labelKo: '안다리엘 독성 노바!',
              labelEn: 'POISON NOVA!',
              bossRef: boss,
            });
            this.pushFloatingNum?.({ x: boss.x, y: boss.y - 54, text: isKo ? '독성 노바!' : 'POISON NOVA!', color: '#10b981', life: 1.0, isCrit: true });
          } else if (chosen === 'firestorm_ring') {
            list.push({
              id: nextTelegraphId++,
              kind: 'firestorm_ring',
              x: boss.x,
              y: boss.y,
              angle,
              length: 0,
              halfWidth: 0,
              destX: boss.x,
              destY: boss.y,
              radius: 235,
              life: 1.05,
              maxLife: 1.05,
              dmg: Math.round((z.dmg || boss.dmg * 1.7) * 1.1),
              color: '#fb923c',
              labelKo: '파이어스톰 노바!',
              labelEn: 'FIRESTORM NOVA!',
              bossRef: boss,
            });
            this.pushFloatingNum?.({ x: boss.x, y: boss.y - 56, text: isKo ? '파이어스톰 노바!' : 'FIRESTORM!', color: '#fb923c', life: 1.05, isCrit: true });
          } else if (chosen === 'bolt_barrage') {
            const col = actSpec?.accentColor || '#a855f7';
            list.push({
              id: nextTelegraphId++,
              kind: 'bolt_barrage',
              x: boss.x,
              y: boss.y,
              angle,
              length: 300,
              halfWidth: 0,
              destX: this.playerX,
              destY: this.playerY,
              radius: 0,
              life: 0.72,
              maxLife: 0.72,
              dmg: Math.round((z.dmg || boss.dmg * 1.25)),
              color: col,
              labelKo: actSpec?.act === 3 ? '7갈래 번개 연사!' : '연쇄 투사체 일제 사격!',
              labelEn: actSpec?.act === 3 ? '7-WAY CHARGED BOLT!' : 'ELEMENTAL VOLLEY!',
              bossRef: boss,
            });
            this.pushFloatingNum?.({ x: boss.x, y: boss.y - 54, text: isKo ? '부채꼴 투사체!' : 'BARRAGE!', color: col, life: 0.85, isCrit: true });
          } else if (chosen === 'skull_orb') {
            list.push({
              id: nextTelegraphId++,
              kind: 'skull_orb',
              x: boss.x,
              y: boss.y,
              angle,
              length: 320,
              halfWidth: 0,
              destX: this.playerX,
              destY: this.playerY,
              radius: 22,
              life: 0.75,
              maxLife: 0.75,
              dmg: Math.round((z.dmg || boss.dmg * 1.7)),
              color: '#38bdf8',
              labelKo: '빙결 해골 구체!',
              labelEn: 'SKULL FROST ORB!',
              bossRef: boss,
            });
            this.pushFloatingNum?.({ x: boss.x, y: boss.y - 54, text: isKo ? '빙결 해골 오브!' : 'SKULL ORB!', color: '#38bdf8', life: 0.9, isCrit: true });
          } else if (chosen === 'red_lightning_hose') {
            list.push({
              id: nextTelegraphId++,
              kind: 'red_lightning_hose',
              x: boss.x,
              y: boss.y,
              angle,
              length: 390,
              halfWidth: 32,
              destX: boss.x,
              destY: boss.y,
              radius: 0,
              life: 1.55,
              maxLife: 1.55,
              dmg: Math.round((z.dmg || boss.dmg * 1.6) * 0.45),
              color: '#f43f5e',
              labelKo: '붉은 번개 브레스!',
              labelEn: 'RED LIGHTNING HOSE!',
              bossRef: boss,
              hoseTickAcc: 0,
            });
            this.pushFloatingNum?.({ x: boss.x, y: boss.y - 58, text: isKo ? '붉은 번개 브레스!!' : 'RED LIGHTNING HOSE!!', color: '#f43f5e', life: 1.1, isCrit: true });
          } else if (chosen === 'frost_charge') {
            const cAngle = Math.atan2(this.playerY - boss.y, this.playerX - boss.x);
            const rawDx = this.playerX + Math.cos(cAngle) * 45;
            const rawDy = this.playerY + Math.sin(cAngle) * 45;
            const maxB = 540;
            const destX = Math.max(-maxB, Math.min(maxB, rawDx));
            const destY = Math.max(-maxB, Math.min(maxB, rawDy));
            list.push({
              id: nextTelegraphId++,
              kind: 'frost_charge',
              x: boss.x,
              y: boss.y,
              angle: cAngle,
              length: 0,
              halfWidth: 0,
              destX,
              destY,
              radius: 112,
              life: 0.85,
              maxLife: 0.85,
              dmg: Math.round((z.dmg || boss.dmg * 1.55)),
              color: '#38bdf8',
              labelKo: '듀리엘 빙결 돌진!',
              labelEn: 'ABYSSAL FROST CHARGE!',
              bossRef: boss,
            });
            this.pushFloatingNum?.({ x: boss.x, y: boss.y - 54, text: isKo ? '심연 돌진 강타!' : 'FROST CHARGE!', color: '#38bdf8', life: 0.9, isCrit: true });
          } else if (chosen === 'line_beam') {
            list.push({
              id: nextTelegraphId++,
              kind: 'line_beam',
              x: boss.x,
              y: boss.y,
              angle,
              length: ep <= 3 ? 330 : 410,
              halfWidth: ep <= 3 ? 34 : 42,
              destX: boss.x,
              destY: boss.y,
              radius: 0,
              life: 1.15,
              maxLife: 1.15,
              dmg: Math.round((z.dmg || boss.dmg * 1.6) * 1.05),
              color: '#f97316',
              labelKo: '직선 광역 파동!',
              labelEn: 'LINE BLAST!',
              bossRef: boss,
            });
            this.pushFloatingNum?.({
              x: boss.x,
              y: boss.y - (boss.radius || 28) - 24,
              text: isKo ? '직선 광역 포격!' : 'LINE BEAM!',
              color: '#fb923c',
              life: 0.95,
              isCrit: true,
            });
          } else if (chosen === 'cross_beam') {
            list.push({
              id: nextTelegraphId++,
              kind: 'cross_beam',
              x: boss.x,
              y: boss.y,
              angle: angle + (Math.random() < 0.5 ? 0 : Math.PI / 4),
              length: ep <= 3 ? 280 : 350,
              halfWidth: 34,
              destX: boss.x,
              destY: boss.y,
              radius: 0,
              life: 1.25,
              maxLife: 1.25,
              dmg: Math.round((z.dmg || boss.dmg * 1.55)),
              color: '#ef4444',
              labelKo: '십자 파동!',
              labelEn: 'CROSS NOVA!',
              bossRef: boss,
            });
            this.pushFloatingNum?.({
              x: boss.x,
              y: boss.y - (boss.radius || 28) - 24,
              text: isKo ? '십자 광역 파동!' : 'CROSS BLAST!',
              color: '#f87171',
              life: 0.95,
              isCrit: true,
            });
          } else {
            // Blink / Teleport Strike: warps behind/flank of player!
            const flankAngle = Math.atan2(this.playerY - boss.y, this.playerX - boss.x) + (Math.random() < 0.5 ? 0.55 : -0.55);
            const rawDx = this.playerX + Math.cos(flankAngle) * 74;
            const rawDy = this.playerY + Math.sin(flankAngle) * 74;
            const maxB = 540;
            const destX = Math.max(-maxB, Math.min(maxB, rawDx));
            const destY = Math.max(-maxB, Math.min(maxB, rawDy));
            list.push({
              id: nextTelegraphId++,
              kind: 'blink_strike',
              x: boss.x,
              y: boss.y,
              angle: Math.atan2(this.playerY - destY, this.playerX - destX),
              length: 0,
              halfWidth: 0,
              destX,
              destY,
              radius: ep <= 3 ? 82 : 96,
              life: 0.95,
              maxLife: 0.95,
              dmg: Math.round((z.dmg || boss.dmg * 1.5)),
              color: '#a855f7',
              labelKo: '순간이동 습격!',
              labelEn: 'BLINK STRIKE!',
              bossRef: boss,
            });
            this.pushFloatingNum?.({
              x: boss.x,
              y: boss.y - (boss.radius || 28) - 24,
              text: isKo ? '순간이동 예고!' : 'BLINKING!',
              color: '#c084fc',
              life: 0.9,
              isCrit: true,
            });
          }
        }
      }

      // Tick custom Arena boss telegraphs & detonate
      const list: DiaArenaBossTelegraph[] | undefined = this.__diaBossTelegraphs;
      if (list && list.length > 0) {
        const stats = this.cachedStats || { armor: 0 };
        const aliveSec = Number(this.bossAliveSec) || 0;
        const hellSunderDmg =
          bossReinc >= 2
            ? Math.round(
                (200 + ep * 10) *
                  (1 + (bossReinc - 2) * 0.45) *
                  (1 + Math.max(0, aliveSec - 24) * 0.06),
              )
            : 0;
        const nightmareTelegraphFloor =
          bossReinc === 1
            ? Math.round((160 + ep * 5.0) * (1 + Math.max(0, aliveSec - 26) * 0.035))
            : 0;
        const applyTelegraphBonus = (labelKo: string, hpBefore: number, scale = 1.0) => {
          if (hellSunderDmg > 0) {
            applyHellAbyssalSunder(this, Math.round(hellSunderDmg * scale), labelKo, bossReinc, 0.04 * scale);
          } else if (nightmareTelegraphFloor > 0) {
            const maxHp = Math.max(1, Number(this.maxHp) || 1000);
            const normalLoss = Math.max(0, hpBefore - (Number(this.hp) || 0));
            const targetFloor = Math.max(
              Math.round(nightmareTelegraphFloor * scale),
              Math.round(maxHp * 0.28 * scale),
            );
            const extraPierce = Math.max(0, targetFloor - normalLoss);
            applyNightmarePiercingStrike(this, extraPierce, labelKo, 'BOSS', 0.28, 0.22 * scale, 0);
          }
        };
        for (let i = list.length - 1; i >= 0; i--) {
          const t = list[i];
          if (!t.bossRef || t.bossRef.hp <= 0) {
            list.splice(i, 1);
            continue;
          }
          t.life -= dt;
          if (t.kind === 'red_lightning_hose') {
            // Sweeping Red Lightning Hose tracks the player smoothly and deals rapid lightning ticks!
            t.x = t.bossRef.x;
            t.y = t.bossRef.y;
            const targetAng = Math.atan2(this.playerY - t.y, this.playerX - t.x);
            let diff = targetAng - t.angle;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            t.angle += Math.max(-0.62 * dt, Math.min(0.62 * dt, diff));
            if (t.life < t.maxLife - 0.35) {
              t.hoseTickAcc = (t.hoseTickAcc || 0) + dt;
              if (t.hoseTickAcc >= 0.25) {
                t.hoseTickAcc -= 0.25;
                this.triggerShake?.(2.0, 0.12);
                const x2 = t.x + Math.cos(t.angle) * t.length;
                const y2 = t.y + Math.sin(t.angle) * t.length;
                if ((this.__diaLastBossHoseDecalAt || 0) <= now - 480) {
                  this.__diaLastBossHoseDecalAt = now;
                  (this as any).pushGroundDecal?.(
                    (t.x + x2) * 0.5,
                    (t.y + y2) * 0.5,
                    Math.max(38, t.halfWidth * 1.4),
                    'lightning',
                    5500,
                  );
                }
                for (let s = 1; s <= 5; s++) {
                  const f = s / 5;
                  this.spawnParticles?.(t.x + (x2 - t.x) * f, t.y + (y2 - t.y) * f, '#f43f5e', 3);
                }
                if (this.invincibleTimer <= 0) {
                  const d = distPointToSegment(this.playerX, this.playerY, t.x, t.y, x2, y2);
                  if (d <= t.halfWidth + 10) {
                    this.__diaIncomingDmgKind = 'lightning';
                    this.__diaIncomingAttackerMob = null;
                    this.__diaIncomingBossLabel = t.labelKo;
                    const hpB = Number(this.hp) || 0;
                    this.applyDamageToPlayer(t.dmg, stats.armor);
                    applyTelegraphBonus(t.labelKo, hpB, 0.55);
                  }
                }
              }
            }
          } else if (!t.detonated && t.life <= 0.1) {
            t.detonated = true;
            if (t.kind === 'poison_nova') {
              t.x = t.bossRef.x;
              t.y = t.bossRef.y;
              this.triggerShake?.(3.2, 0.18);
              (this as any).pushGroundDecal?.(t.x, t.y, Math.min(130, t.radius * 0.85), 'poison', 6500);
              this.audio?.play?.('firefox');
              this.effects?.push({ x: t.x, y: t.y, radius: t.radius, color: '#10b981', life: 0.45, maxLife: 0.45, kind: 'ring' });
              this.spawnParticles?.(t.x, t.y, '#10b981', 18);
              for (let j = 0; j < 12; j++) {
                const a = (j / 12) * Math.PI * 2;
                this.projectiles?.push({
                  x: t.x,
                  y: t.y,
                  vx: Math.cos(a) * 230,
                  vy: Math.sin(a) * 230,
                  dmg: Math.round(t.dmg * 0.72),
                  radius: 10,
                  color: '#10b981',
                  life: 1.9,
                  pierce: 1,
                  fromEnemy: true,
                  shape: 'boss_shard',
                });
              }
              if (this.invincibleTimer <= 0 && Math.hypot(this.playerX - t.x, this.playerY - t.y) <= t.radius) {
                this.__diaIncomingDmgKind = 'poison';
                this.__diaIncomingAttackerMob = null;
                this.__diaIncomingBossLabel = t.labelKo;
                const hpB = Number(this.hp) || 0;
                this.applyDamageToPlayer(t.dmg, stats.armor);
                applyTelegraphBonus(t.labelKo, hpB, 1.0);
              }
            } else if (t.kind === 'firestorm_ring') {
              t.x = t.bossRef.x;
              t.y = t.bossRef.y;
              this.triggerShake?.(4.0, 0.22);
              (this as any).pushGroundDecal?.(t.x, t.y, Math.min(140, t.radius * 0.88), 'scorch', 6500);
              this.audio?.play?.('firefox');
              this.effects?.push({ x: t.x, y: t.y, radius: t.radius, color: '#fb923c', life: 0.48, maxLife: 0.48, kind: 'ring' });
              this.spawnParticles?.(t.x, t.y, '#fb923c', 20);
              for (let j = 0; j < 14; j++) {
                const a = (j / 14) * Math.PI * 2;
                this.projectiles?.push({
                  x: t.x,
                  y: t.y,
                  vx: Math.cos(a) * 255,
                  vy: Math.sin(a) * 255,
                  dmg: Math.round(t.dmg * 0.78),
                  radius: 12,
                  color: '#fb923c',
                  life: 2.1,
                  pierce: 1,
                  fromEnemy: true,
                  shape: 'flame',
                });
              }
              if (this.invincibleTimer <= 0 && Math.hypot(this.playerX - t.x, this.playerY - t.y) <= t.radius) {
                this.__diaIncomingDmgKind = 'fire';
                this.__diaIncomingAttackerMob = null;
                this.__diaIncomingBossLabel = t.labelKo;
                const hpB = Number(this.hp) || 0;
                this.applyDamageToPlayer(t.dmg, stats.armor);
                applyTelegraphBonus(t.labelKo, hpB, 1.0);
              }
            } else if (t.kind === 'bolt_barrage') {
              const count = t.bossRef.__actBossSpec?.act === 3 ? 7 : 5;
              const spread = count === 7 ? 1.15 : 0.92;
              this.audio?.play?.('firefox');
              for (let j = 0; j < count; j++) {
                const a = t.angle - spread * 0.5 + (spread * j) / Math.max(1, count - 1);
                this.projectiles?.push({
                  x: t.bossRef.x,
                  y: t.bossRef.y,
                  vx: Math.cos(a) * 285,
                  vy: Math.sin(a) * 285,
                  dmg: t.dmg,
                  radius: 11,
                  color: t.color,
                  life: 2.2,
                  pierce: 1,
                  fromEnemy: true,
                  shape: 'boss_shard',
                });
              }
            } else if (t.kind === 'skull_orb') {
              this.audio?.play?.('firefox');
              this.spawnParticles?.(t.bossRef.x, t.bossRef.y, '#38bdf8', 12);
              this.projectiles?.push({
                x: t.bossRef.x,
                y: t.bossRef.y,
                vx: Math.cos(t.angle) * 210,
                vy: Math.sin(t.angle) * 210,
                dmg: t.dmg,
                radius: 20,
                color: '#38bdf8',
                life: 2.8,
                pierce: 2,
                fromEnemy: true,
                shape: 'boss_shard',
              });
            } else if (t.kind === 'blink_strike' || t.kind === 'frost_charge') {
              const isFrost = t.kind === 'frost_charge';
              this.spawnParticles?.(t.bossRef.x, t.bossRef.y, isFrost ? '#38bdf8' : '#a855f7', 12);
              t.bossRef.x = t.destX;
              t.bossRef.y = t.destY;
              t.bossRef.atkUntil = now + 340;
              t.bossRef.facingLeft = this.playerX < t.bossRef.x;
              this.spawnParticles?.(t.destX, t.destY, isFrost ? '#7dd3fc' : '#c084fc', 18);
              if (isFrost) {
                this.effects?.push({ x: t.destX, y: t.destY, radius: t.radius, color: '#38bdf8', life: 0.42, maxLife: 0.42, kind: 'ring' });
              }
              (this as any).pushGroundDecal?.(
                t.destX,
                t.destY,
                Math.min(115, t.radius * 0.9),
                isFrost ? 'frost' : 'blood_rune',
                6500,
              );
              this.triggerShake?.(2.8, 0.16);
              this.audio?.play?.('hit');
              if (this.invincibleTimer <= 0) {
                const distP = Math.hypot(this.playerX - t.destX, this.playerY - t.destY);
                if (distP <= t.radius + 12) {
                  this.__diaIncomingDmgKind = isFrost ? 'cold' : 'spell';
                  this.__diaIncomingAttackerMob = null;
                  this.__diaIncomingBossLabel = t.labelKo;
                  const hpB = Number(this.hp) || 0;
                  this.applyDamageToPlayer(t.dmg, stats.armor);
                  applyTelegraphBonus(t.labelKo, hpB, 1.0);
                }
              }
            } else if (t.kind === 'line_beam') {
              const x2 = t.x + Math.cos(t.angle) * t.length;
              const y2 = t.y + Math.sin(t.angle) * t.length;
              this.triggerShake?.(2.8, 0.16);
              (this as any).pushGroundDecal?.(
                (t.x + x2) * 0.5,
                (t.y + y2) * 0.5,
                Math.max(48, t.halfWidth * 1.45),
                'scorch',
                6500,
              );
              this.audio?.play?.('firefox');
              for (let s = 1; s <= 6; s++) {
                const f = s / 6;
                this.spawnParticles?.(t.x + (x2 - t.x) * f, t.y + (y2 - t.y) * f, '#fb923c', 5);
              }
              if (this.invincibleTimer <= 0) {
                const d = distPointToSegment(this.playerX, this.playerY, t.x, t.y, x2, y2);
                if (d <= t.halfWidth + 12) {
                  this.__diaIncomingDmgKind = 'spell';
                  this.__diaIncomingAttackerMob = null;
                  this.__diaIncomingBossLabel = t.labelKo;
                  const hpB = Number(this.hp) || 0;
                  this.applyDamageToPlayer(t.dmg, stats.armor);
                  applyTelegraphBonus(t.labelKo, hpB, 1.0);
                }
              }
            } else if (t.kind === 'cross_beam') {
              this.triggerShake?.(2.8, 0.16);
              (this as any).pushGroundDecal?.(
                t.x,
                t.y,
                Math.max(68, t.halfWidth * 1.85),
                'scorch',
                6500,
              );
              this.audio?.play?.('firefox');
              let hitPlayer = false;
              for (let arm = 0; arm < 4; arm++) {
                const a = t.angle + (arm * Math.PI) / 2;
                const x2 = t.x + Math.cos(a) * t.length;
                const y2 = t.y + Math.sin(a) * t.length;
                for (let s = 1; s <= 4; s++) {
                  const f = s / 4;
                  this.spawnParticles?.(t.x + (x2 - t.x) * f, t.y + (y2 - t.y) * f, '#ef4444', 4);
                }
                if (!hitPlayer && this.invincibleTimer <= 0) {
                  const d = distPointToSegment(this.playerX, this.playerY, t.x, t.y, x2, y2);
                  if (d <= t.halfWidth + 10) hitPlayer = true;
                }
              }
              if (hitPlayer) {
                this.__diaIncomingDmgKind = 'spell';
                this.__diaIncomingAttackerMob = null;
                this.__diaIncomingBossLabel = t.labelKo;
                const hpB = Number(this.hp) || 0;
                this.applyDamageToPlayer(t.dmg, stats.armor);
                applyTelegraphBonus(t.labelKo, hpB, 1.0);
              }
            }
          }
          if (t.life <= 0) {
            list.splice(i, 1);
          }
        }
      }
    };
  }

  /* =========================================================================
   * 2. WORLD RAID BOSSES (Flame Dragon Line Breath, Cyclops Blink Slam, Golem Cross)
   * ========================================================================= */
  const questProto = BrowserQuestEngine.prototype as any;
  const origUpdateWorldRaid = questProto.updateWorldRaid;

  if (typeof origUpdateWorldRaid === 'function') {
    questProto.updateWorldRaid = function patchedUpdateWorldRaid(dt: number, now: number) {
      const raid = this.worldRaid;
      if (raid && raid.status === 'active' && raid.hp > 0) {
        if (raid.def) {
          const sx = Number(raid.def.spawnX);
          const sy = Number(raid.def.spawnY);
          const outOfArena =
            !Number.isFinite(raid.gridX) ||
            !Number.isFinite(raid.gridY) ||
            (Number.isFinite(sx) && Number.isFinite(sy) && Math.hypot(raid.gridX - sx, raid.gridY - sy) > 14);
          if (outOfArena && Number.isFinite(sx) && Number.isFinite(sy)) {
            const resetPt =
              typeof this.findNearestWalkableTile === 'function'
                ? this.findNearestWalkableTile(sx, sy, [], raid.def.regionId)
                : { x: Math.round(sx), y: Math.round(sy) };
            raid.gridX = resetPt.x;
            raid.gridY = resetPt.y;
            raid.x = resetPt.x * TILE_SIZE;
            raid.y = resetPt.y * TILE_SIZE;
            raid.aoeCenterX = resetPt.x;
            raid.aoeCenterY = resetPt.y;
          } else if (
            !Number.isFinite(raid.x) ||
            !Number.isFinite(raid.y) ||
            Math.abs(raid.x - raid.gridX * TILE_SIZE) > TILE_SIZE * 2 ||
            Math.abs(raid.y - raid.gridY * TILE_SIZE) > TILE_SIZE * 2
          ) {
            raid.x = raid.gridX * TILE_SIZE;
            raid.y = raid.gridY * TILE_SIZE;
          }
        }
        // Intercept detonation of custom non-circle raid patterns right before origUpdateWorldRaid!
        if (raid.aoeChargingUntil > 0 && now >= raid.aoeChargingUntil && raid.__diaPattern && raid.__diaPattern !== 'circle') {
          const pattern: string = raid.__diaPattern;
          const angle: number = raid.__diaAngle || 0;
          const destGridX: number = raid.__diaDestX ?? raid.gridX;
          const destGridY: number = raid.__diaDestY ?? raid.gridY;

          raid.aoeChargingUntil = 0;
          raid.lastAoeAt = now;
          raid.animState = 'attack';
          raid.animUntil = now + 720;
          raid.__diaPattern = undefined;
          this.audio?.play?.('firefox');

          // Collect targets just like engine.ts
          const targets: Array<{ actor: any; isPlayer: boolean }> = [];
          if (this.worldMode === 'field' && this.player && !this.player.isDead) {
            targets.push({ actor: this.player, isPlayer: true });
          }
          for (const ai of this.raidAiAllies || []) {
            if (ai && !ai.isDead) targets.push({ actor: ai, isPlayer: false });
          }

          if (pattern === 'blink_slam') {
            const spawnX = Number.isFinite(raid.def?.spawnX) ? Number(raid.def.spawnX) : raid.gridX;
            const spawnY = Number.isFinite(raid.def?.spawnY) ? Number(raid.def.spawnY) : raid.gridY;
            let rawDestX = Number.isFinite(destGridX) ? destGridX : spawnX;
            let rawDestY = Number.isFinite(destGridY) ? destGridY : spawnY;
            const ddx = rawDestX - spawnX;
            const ddy = rawDestY - spawnY;
            const distFromSpawn = Math.hypot(ddx, ddy);
            if (distFromSpawn > 8) {
              rawDestX = spawnX + (ddx / distFromSpawn) * 8;
              rawDestY = spawnY + (ddy / distFromSpawn) * 8;
            }
            const safeDest =
              typeof this.findNearestWalkableTile === 'function'
                ? this.findNearestWalkableTile(Math.round(rawDestX), Math.round(rawDestY), [], raid.def?.regionId)
                : { x: Math.round(rawDestX), y: Math.round(rawDestY) };
            this.pushPixelFx?.('kadan_slash', raid.x + 8, raid.y + 8, 450, 'raid-blink-src', now);
            raid.gridX = safeDest.x;
            raid.gridY = safeDest.y;
            raid.x = safeDest.x * TILE_SIZE;
            raid.y = safeDest.y * TILE_SIZE;
            this.pushPixelFx?.('grimli_axe', raid.x + 8, raid.y + 8, 650, 'raid-blink-dst', now);
            this.pushFloatingText?.(
              raid.x + 8,
              raid.y - 34,
              this.lang === 'ko' ? '순간이동 강타!' : 'BLINK SLAM!',
              '#c084fc',
              now,
            );
            const slamRad = (raid.def?.aoeRadiusTiles || 4.0) + 0.4;
            for (const t of targets) {
              const d = Math.hypot(t.actor.gridX - safeDest.x, t.actor.gridY - safeDest.y);
              if (d > slamRad || t.actor.invincibleUntil > now) continue;
              if (t.isPlayer) {
                const rawDmg = Math.max(25, Math.round(this.player.maxHp * 0.68));
                this.applyRaidDamageToPlayer?.(applyDiaResistanceToDamage(rawDmg, 'mixed'), now);
              } else {
                const dmg = Math.max(40, Math.round(t.actor.maxHp * 0.72));
                t.actor.hp = Math.max(0, t.actor.hp - dmg);
                t.actor.hitFlashUntil = now + 180;
                if (t.actor.hp <= 0) {
                  t.actor.isDead = true;
                  t.actor.respawnAt = now + 2600;
                }
              }
            }
          } else if (pattern === 'line_beam') {
            const lenTiles = 9.5;
            const halfWidth = 1.65;
            const sx = raid.aoeCenterX;
            const sy = raid.aoeCenterY;
            const ex = sx + Math.cos(angle) * lenTiles;
            const ey = sy + Math.sin(angle) * lenTiles;
            for (let s = 1; s <= 4; s++) {
              const f = s / 4;
              this.pushPixelFx?.(
                raid.bossKind === 'flame_dragon' ? 'ignis_flame' : 'celia_gust',
                (sx + (ex - sx) * f) * TILE_SIZE,
                (sy + (ey - sy) * f) * TILE_SIZE,
                600,
                `raid-line-${s}`,
                now,
              );
            }
            for (const t of targets) {
              if (t.actor.invincibleUntil > now) continue;
              const d = distPointToSegment(t.actor.gridX, t.actor.gridY, sx, sy, ex, ey);
              if (d > halfWidth) continue;
              if (t.isPlayer) {
                const rawDmg = Math.max(28, Math.round(this.player.maxHp * 0.74));
                this.applyRaidDamageToPlayer?.(applyDiaResistanceToDamage(rawDmg, 'fire'), now);
              } else {
                const dmg = Math.max(45, Math.round(t.actor.maxHp * 0.78));
                t.actor.hp = Math.max(0, t.actor.hp - dmg);
                t.actor.hitFlashUntil = now + 180;
                if (t.actor.hp <= 0) {
                  t.actor.isDead = true;
                  t.actor.respawnAt = now + 2600;
                }
              }
            }
          } else if (pattern === 'cross_beam') {
            const lenTiles = 8.5;
            const halfWidth = 1.45;
            const sx = raid.aoeCenterX;
            const sy = raid.aoeCenterY;
            this.pushPixelFx?.('grimli_axe', raid.x + 8, raid.y + 8, 650, 'raid-cross', now);
            for (const t of targets) {
              if (t.actor.invincibleUntil > now) continue;
              let minD = 999;
              for (let arm = 0; arm < 4; arm++) {
                const a = angle + (arm * Math.PI) / 2;
                const d = distPointToSegment(
                  t.actor.gridX,
                  t.actor.gridY,
                  sx,
                  sy,
                  sx + Math.cos(a) * lenTiles,
                  sy + Math.sin(a) * lenTiles,
                );
                if (d < minD) minD = d;
              }
              if (minD > halfWidth) continue;
              if (t.isPlayer) {
                const rawDmg = Math.max(25, Math.round(this.player.maxHp * 0.68));
                this.applyRaidDamageToPlayer?.(applyDiaResistanceToDamage(rawDmg, 'mixed'), now);
              } else {
                const dmg = Math.max(42, Math.round(t.actor.maxHp * 0.72));
                t.actor.hp = Math.max(0, t.actor.hp - dmg);
                t.actor.hitFlashUntil = now + 180;
                if (t.actor.hp <= 0) {
                  t.actor.isDead = true;
                  t.actor.respawnAt = now + 2600;
                }
              }
            }
          }
        }
      }

      const wasCharging = Boolean(raid && raid.aoeChargingUntil > 0);
      origUpdateWorldRaid.call(this, dt, now);

      // Tag freshly started AoE telegraph with diverse Raid Boss pattern!
      const curRaid = this.worldRaid;
      if (curRaid && curRaid.status === 'active' && !wasCharging && curRaid.aoeChargingUntil > 0) {
        const seq = (curRaid.__diaSeq = (curRaid.__diaSeq || 0) + 1);
        const pat = chooseWorldRaidPattern(curRaid.bossKind, seq);
        curRaid.__diaPattern = pat;
        const spawnX = Number.isFinite(curRaid.def?.spawnX) ? Number(curRaid.def.spawnX) : curRaid.gridX;
        const spawnY = Number.isFinite(curRaid.def?.spawnY) ? Number(curRaid.def.spawnY) : curRaid.gridY;

        let tx = spawnX;
        let ty = spawnY;
        const playerNear =
          this.worldMode === 'field' &&
          this.player &&
          !this.player.isDead &&
          Math.hypot(this.player.gridX - curRaid.gridX, this.player.gridY - curRaid.gridY) <= 12;
        if (playerNear) {
          tx = this.player.gridX;
          ty = this.player.gridY;
        } else {
          let bestDist = 14;
          for (const ai of this.raidAiAllies || []) {
            if (!ai || ai.isDead) continue;
            const d = Math.hypot(ai.gridX - curRaid.gridX, ai.gridY - curRaid.gridY);
            if (d <= bestDist) {
              bestDist = d;
              tx = ai.gridX;
              ty = ai.gridY;
            }
          }
        }

        const ang = Math.atan2(ty - curRaid.gridY, tx - curRaid.gridX);
        curRaid.__diaAngle = ang;
        if (pat === 'blink_slam') {
          let rawX = tx - Math.cos(ang) * 1.5;
          let rawY = ty - Math.sin(ang) * 1.5;
          const offX = rawX - spawnX;
          const offY = rawY - spawnY;
          const offDist = Math.hypot(offX, offY);
          if (offDist > 7) {
            rawX = spawnX + (offX / offDist) * 7;
            rawY = spawnY + (offY / offDist) * 7;
          }
          const clampedX = Math.max(4, Math.round(rawX));
          const clampedY = Math.max(4, Math.round(rawY));
          const dest =
            typeof this.findNearestWalkableTile === 'function'
              ? this.findNearestWalkableTile(clampedX, clampedY, [], curRaid.def?.regionId)
              : { x: clampedX, y: clampedY };
          curRaid.__diaDestX = dest.x;
          curRaid.__diaDestY = dest.y;
          curRaid.aoeCenterX = dest.x;
          curRaid.aoeCenterY = dest.y;
          this.pushFloatingText?.(
            curRaid.x + 8,
            curRaid.y - 44,
            this.lang === 'ko' ? '순간이동 강타 예고!' : 'WARP SLAM INCOMING!',
            '#c084fc',
            now,
          );
        } else if (pat === 'line_beam') {
          this.pushFloatingText?.(
            curRaid.x + 8,
            curRaid.y - 44,
            this.lang === 'ko' ? '광역 직선 브레스!' : 'LINE BREATH!',
            '#fb923c',
            now,
          );
        } else if (pat === 'cross_beam') {
          this.pushFloatingText?.(
            curRaid.x + 8,
            curRaid.y - 44,
            this.lang === 'ko' ? '십자 대지 충격파!' : 'CROSS SHOCKWAVE!',
            '#f87171',
            now,
          );
        }
      }
    };
  }
}
