import { QuestArenaEngine } from '../quest/arenaEngine';
import { BrowserQuestEngine } from '../quest/engine';
import { applyDiaResistanceToDamage, getDiaRpgState } from './diaRpgState';

export type DiaBossPatternKind = 'line_beam' | 'cross_beam' | 'blink_strike';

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

const TILE_SIZE = 48;
let installed = false;
let nextTelegraphId = 1;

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

function chooseArenaBossPattern(boss: any, episode: number): DiaBossPatternKind | 'circle' {
  const seq = (boss.__diaAtkSeq = (boss.__diaAtkSeq || 0) + 1);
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

      // Convert freshly spawned circular `boss_telegraph` zones into diverse patterns!
      if (boss && Array.isArray(this.zones) && this.zones.length > hadCount) {
        for (let i = this.zones.length - 1; i >= hadCount; i--) {
          const z = this.zones[i];
          if (!z || z.kind !== 'boss_telegraph') continue;
          const chosen = chooseArenaBossPattern(boss, ep);
          if (chosen === 'circle') continue;

          // Replace boring circle telegraph with richer pattern
          this.zones.splice(i, 1);
          const list: DiaArenaBossTelegraph[] = (this.__diaBossTelegraphs ||= []);
          const angle = Math.atan2(this.playerY - boss.y, this.playerX - boss.x);
          const isKo = this.lang === 'ko';

          if (chosen === 'line_beam') {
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
              text: isKo ? '⚡ 직선 광역 포격!' : '⚡ LINE BEAM!',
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
              text: isKo ? '✚ 십자 광역 파동!' : '✚ CROSS BLAST!',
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
              text: isKo ? '🌀 순간이동 예고!' : '🌀 BLINKING!',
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
        for (let i = list.length - 1; i >= 0; i--) {
          const t = list[i];
          if (!t.bossRef || t.bossRef.hp <= 0) {
            list.splice(i, 1);
            continue;
          }
          t.life -= dt;
          if (!t.detonated && t.life <= 0.1) {
            t.detonated = true;
            if (t.kind === 'blink_strike') {
              this.spawnParticles?.(t.bossRef.x, t.bossRef.y, '#a855f7', 12);
              t.bossRef.x = t.destX;
              t.bossRef.y = t.destY;
              t.bossRef.atkUntil = now + 320;
              t.bossRef.facingLeft = this.playerX < t.bossRef.x;
              this.spawnParticles?.(t.destX, t.destY, '#c084fc', 18);
              this.triggerShake?.(2.4, 0.14);
              this.audio?.play?.('hit');
              if (this.invincibleTimer <= 0) {
                const distP = Math.hypot(this.playerX - t.destX, this.playerY - t.destY);
                if (distP <= t.radius + 12) {
                  this.applyDamageToPlayer(t.dmg, stats.armor);
                }
              }
            } else if (t.kind === 'line_beam') {
              const x2 = t.x + Math.cos(t.angle) * t.length;
              const y2 = t.y + Math.sin(t.angle) * t.length;
              this.triggerShake?.(2.8, 0.16);
              this.audio?.play?.('firefox');
              for (let s = 1; s <= 6; s++) {
                const f = s / 6;
                this.spawnParticles?.(t.x + (x2 - t.x) * f, t.y + (y2 - t.y) * f, '#fb923c', 5);
              }
              if (this.invincibleTimer <= 0) {
                const d = distPointToSegment(this.playerX, this.playerY, t.x, t.y, x2, y2);
                if (d <= t.halfWidth + 12) {
                  this.applyDamageToPlayer(t.dmg, stats.armor);
                }
              }
            } else if (t.kind === 'cross_beam') {
              this.triggerShake?.(2.8, 0.16);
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
                this.applyDamageToPlayer(t.dmg, stats.armor);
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
            this.pushPixelFx?.('kadan_slash', raid.x + 8, raid.y + 8, 450, 'raid-blink-src', now);
            raid.gridX = destGridX;
            raid.gridY = destGridY;
            raid.x = destGridX * TILE_SIZE;
            raid.y = destGridY * TILE_SIZE;
            this.pushPixelFx?.('grimli_axe', raid.x + 8, raid.y + 8, 650, 'raid-blink-dst', now);
            this.pushFloatingText?.(
              raid.x + 8,
              raid.y - 34,
              this.lang === 'ko' ? '🌀 순간이동 강타!' : '🌀 BLINK SLAM!',
              '#c084fc',
              now,
            );
            const slamRad = (raid.def?.aoeRadiusTiles || 4.0) + 0.4;
            for (const t of targets) {
              const d = Math.hypot(t.actor.gridX - destGridX, t.actor.gridY - destGridY);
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
        const px = this.player?.gridX ?? curRaid.gridX;
        const py = this.player?.gridY ?? curRaid.gridY;
        const ang = Math.atan2(py - curRaid.gridY, px - curRaid.gridX);
        curRaid.__diaAngle = ang;
        if (pat === 'blink_slam') {
          const destX = Math.max(4, Math.round(px - Math.cos(ang) * 1.5));
          const destY = Math.max(4, Math.round(py - Math.sin(ang) * 1.5));
          curRaid.__diaDestX = destX;
          curRaid.__diaDestY = destY;
          curRaid.aoeCenterX = destX;
          curRaid.aoeCenterY = destY;
          this.pushFloatingText?.(
            curRaid.x + 8,
            curRaid.y - 44,
            this.lang === 'ko' ? '🌀 순간이동 강타 예고!' : '🌀 WARP SLAM INCOMING!',
            '#c084fc',
            now,
          );
        } else if (pat === 'line_beam') {
          this.pushFloatingText?.(
            curRaid.x + 8,
            curRaid.y - 44,
            this.lang === 'ko' ? '🔥 광역 직선 브레스!' : '🔥 LINE BREATH!',
            '#fb923c',
            now,
          );
        } else if (pat === 'cross_beam') {
          this.pushFloatingText?.(
            curRaid.x + 8,
            curRaid.y - 44,
            this.lang === 'ko' ? '✚ 십자 대지 충격파!' : '✚ CROSS SHOCKWAVE!',
            '#f87171',
            now,
          );
        }
      }
    };
  }

  /* =========================================================================
   * 3. FIELD STAGE BOSSES (Line Blast & Blink Ambush in Episode Stages)
   * ========================================================================= */
  const origFieldUpdate = questProto.update;
  if (typeof origFieldUpdate === 'function') {
    questProto.update = function patchedFieldUpdateForBosses(dt: number, now: number) {
      if (getDiaRpgState().showEp4Modal) return;
      origFieldUpdate.call(this, dt, now);
      if (this.worldMode !== 'field' || !this.started || !this.player || this.player.isDead) return;

      const list: DiaFieldBossTelegraph[] = (this.__diaFieldBossTelegraphs ||= []);
      const stageBoss = Array.isArray(this.questMobs)
        ? this.questMobs.find((m: any) => m && m.isStageBoss && !m.isDead && m.hp > 0)
        : null;

      if (stageBoss) {
        const dist = Math.hypot(
          (this.player.gridX || 0) - (stageBoss.gridX || 0),
          (this.player.gridY || 0) - (stageBoss.gridY || 0),
        );
        const lastAt = stageBoss.__diaFieldSkillAt || 0;
        if (dist <= 9.0 && now - lastAt >= 5200 && list.length < 2) {
          stageBoss.__diaFieldSkillAt = now;
          const seq = (stageBoss.__diaFieldSeq = (stageBoss.__diaFieldSeq || 0) + 1);
          const kind = seq % 2 === 1 ? 'line_beam' : 'blink_strike';
          const ang = Math.atan2(
            this.player.gridY - stageBoss.gridY,
            this.player.gridX - stageBoss.gridX,
          );
          if (kind === 'line_beam') {
            list.push({
              id: nextTelegraphId++,
              kind: 'line_beam',
              x: stageBoss.gridX,
              y: stageBoss.gridY,
              angle: ang,
              lengthTiles: 7.0,
              halfWidthTiles: 1.15,
              destX: stageBoss.gridX,
              destY: stageBoss.gridY,
              radiusTiles: 0,
              startedAt: now,
              endsAt: now + 1350,
              dmg: Math.max(16, Math.round(this.player.maxHp * 0.24)),
              color: '#f97316',
              bossRef: stageBoss,
            });
            this.pushFloatingText?.(
              stageBoss.x,
              stageBoss.y - 24,
              this.lang === 'ko' ? '⚡ 직선 광역 포격!' : '⚡ LINE BLAST!',
              '#fb923c',
              now,
            );
          } else {
            const destX = Math.max(2, Math.round(this.player.gridX - Math.cos(ang) * 1.4));
            const destY = Math.max(2, Math.round(this.player.gridY - Math.sin(ang) * 1.4));
            list.push({
              id: nextTelegraphId++,
              kind: 'blink_strike',
              x: stageBoss.gridX,
              y: stageBoss.gridY,
              angle: ang,
              lengthTiles: 0,
              halfWidthTiles: 0,
              destX,
              destY,
              radiusTiles: 2.3,
              startedAt: now,
              endsAt: now + 1150,
              dmg: Math.max(14, Math.round(this.player.maxHp * 0.22)),
              color: '#a855f7',
              bossRef: stageBoss,
            });
            this.pushFloatingText?.(
              stageBoss.x,
              stageBoss.y - 24,
              this.lang === 'ko' ? '🌀 보스 순간이동!' : '🌀 BOSS BLINK!',
              '#c084fc',
              now,
            );
          }
        }
      }

      for (let i = list.length - 1; i >= 0; i--) {
        const t = list[i];
        if (!t.bossRef || t.bossRef.isDead || t.bossRef.hp <= 0) {
          list.splice(i, 1);
          continue;
        }
        if (!t.detonated && now >= t.endsAt) {
          t.detonated = true;
          if (t.kind === 'blink_strike') {
            this.pushPixelFx?.('kadan_slash', t.bossRef.x, t.bossRef.y, 350, 'field-blink-src', now);
            t.bossRef.gridX = t.destX;
            t.bossRef.gridY = t.destY;
            t.bossRef.x = t.destX * TILE_SIZE;
            t.bossRef.y = t.destY * TILE_SIZE;
            this.pushPixelFx?.('celia_gust', t.bossRef.x, t.bossRef.y, 450, 'field-blink-dst', now);
            const d = Math.hypot(this.player.gridX - t.destX, this.player.gridY - t.destY);
            if (d <= t.radiusTiles && (this.player.invincibleUntil || 0) <= now) {
              const mitigated = applyDiaResistanceToDamage(t.dmg, 'mixed');
              this.player.hp = Math.max(0, this.player.hp - mitigated);
              if (this.save) this.save.hp = this.player.hp;
              this.player.hitFlashUntil = now + 220;
              this.pushFloatingText?.(this.player.x, this.player.y - 16, `-${mitigated}`, '#c084fc', now);
            }
          } else {
            const ex = t.x + Math.cos(t.angle) * t.lengthTiles;
            const ey = t.y + Math.sin(t.angle) * t.lengthTiles;
            this.pushPixelFx?.('ignis_flame', ((t.x + ex) * 0.5) * TILE_SIZE, ((t.y + ey) * 0.5) * TILE_SIZE, 500, 'field-line', now);
            const d = distPointToSegment(this.player.gridX, this.player.gridY, t.x, t.y, ex, ey);
            if (d <= t.halfWidthTiles && (this.player.invincibleUntil || 0) <= now) {
              const mitigated = applyDiaResistanceToDamage(t.dmg, 'fire');
              this.player.hp = Math.max(0, this.player.hp - mitigated);
              if (this.save) this.save.hp = this.player.hp;
              this.player.hitFlashUntil = now + 220;
              this.pushFloatingText?.(this.player.x, this.player.y - 16, `-${mitigated}`, '#fb923c', now);
            }
          }
          list.splice(i, 1);
        }
      }
    };
  }
}
