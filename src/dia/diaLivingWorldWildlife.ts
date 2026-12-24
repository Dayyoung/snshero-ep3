/**
 * src/dia/diaLivingWorldWildlife.ts
 *
 * Living World Ecosystem + Day/Night Sky Celestial System:
 *   - Daytime (`morning` / `noon` / `evening`): Floating anthropomorphized sweating Sun
 *   - Nighttime (`night`): Floating serene smiling Moon with twinkling stars
 *   - Roaming Land Wildlife (deer, rabbit, fox, sheep)
 *   - Swimming Sea Wildlife (dolphin, sea turtle, baby whale, reef fish school)
 *   - Gliding Air Wildlife (bluebird, seagull, monarch butterfly)
 *   - Swaying Wildflower & Mushroom Flora Clusters
 */

import { getTimeOfDayPhase, isWaterTile } from '../quest/openWorldData';
import type { OpenWorldMapData } from '../quest/types';

export type WildlifeDomain = 'land' | 'sea' | 'air';

export interface AmbientCreature {
  id: number;
  domain: WildlifeDomain;
  spriteKey: string;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  speed: number;
  phase: number;
  waitSec: number;
  targetX: number;
  targetY: number;
  facingRight: boolean;
  scale: number;
}

export interface AmbientFloraSpot {
  x: number;
  y: number;
  scale: number;
  phase: number;
  variant: number;
}

interface LivingWorldSim {
  worldRef: OpenWorldMapData;
  creatures: AmbientCreature[];
  flora: AmbientFloraSpot[];
  lastUpdateMs: number;
}

export const LIVING_WORLD_ASSETS = {
  sky_sun_sweating: '/quest-assets/sky/sky_sun_sweating.webp',
  sky_moon_smiling: '/quest-assets/sky/sky_moon_smiling.webp',
  land_deer: '/quest-assets/wildlife/land_deer.webp',
  land_rabbit: '/quest-assets/wildlife/land_rabbit.webp',
  land_fox: '/quest-assets/wildlife/land_fox.webp',
  land_sheep: '/quest-assets/wildlife/land_sheep.webp',
  sea_dolphin: '/quest-assets/wildlife/sea_dolphin.webp',
  sea_turtle: '/quest-assets/wildlife/sea_turtle.webp',
  sea_whale: '/quest-assets/wildlife/sea_whale.webp',
  sea_fish: '/quest-assets/wildlife/sea_fish.webp',
  air_bluebird: '/quest-assets/wildlife/air_bluebird.webp',
  air_seagull: '/quest-assets/wildlife/air_seagull.webp',
  air_butterfly: '/quest-assets/wildlife/air_butterfly.webp',
  flora_cluster: '/quest-assets/wildlife/flora_cluster.webp',
} as const;

export type LivingWorldAssetKey = keyof typeof LIVING_WORLD_ASSETS;

const imgCache: Partial<Record<LivingWorldAssetKey, HTMLImageElement>> = {};
const simCache = new WeakMap<OpenWorldMapData, LivingWorldSim>();

function getLivingImg(key: LivingWorldAssetKey): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let im = imgCache[key];
  if (!im) {
    im = new Image();
    im.decoding = 'async';
    im.src = LIVING_WORLD_ASSETS[key];
    imgCache[key] = im;
  }
  return im.complete && im.naturalWidth > 0 ? im : null;
}

export function preloadSkyAsset(isNight: boolean): void {
  void getLivingImg(isNight ? 'sky_moon_smiling' : 'sky_sun_sweating');
}

function seededRand(seed: number): () => number {
  let s = seed | 0 || 1337;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) | 0;
    return ((s >>> 0) & 0xffffffff) / 4294967296;
  };
}

function isGrassOrMeadowTile(world: OpenWorldMapData, tx: number, ty: number): boolean {
  const raw = world.data?.[ty * world.width + tx];
  const gid = Array.isArray(raw) ? (raw[0] ?? 0) : (raw || 0);
  if (isWaterTile(world, tx, ty)) return false;
  return gid > 0;
}

function initLivingWorldSim(world: OpenWorldMapData, isWalkableFn?: (x: number, y: number) => boolean): LivingWorldSim {
  const rand = seededRand(world.width * 7919 + world.height * 104729);
  const creatures: AmbientCreature[] = [];
  const flora: AmbientFloraSpot[] = [];

  const w = Math.max(40, world.width || 240);
  const h = Math.max(40, world.height || 240);
  const canWalk = (tx: number, ty: number): boolean => {
    if (tx < 2 || ty < 2 || tx >= w - 2 || ty >= h - 2) return false;
    if (isWaterTile(world, tx, ty)) return false;
    if (isWalkableFn) return isWalkableFn(tx, ty);
    return !world.collisions?.includes(ty * w + tx);
  };

  // 1. Land Wildlife (~48 creatures distributed around meadows, forests & village outskirts)
  const landKeys: LivingWorldAssetKey[] = ['land_deer', 'land_rabbit', 'land_fox', 'land_sheep'];
  let nextId = 1;
  let attempts = 0;
  while (creatures.length < 48 && attempts < 1400) {
    attempts++;
    const tx = 8 + Math.floor(rand() * (w - 16));
    const ty = 8 + Math.floor(rand() * (h - 16));
    if (!canWalk(tx, ty)) continue;
    const kind = landKeys[Math.floor(rand() * landKeys.length)];
    const baseScale =
      kind === 'land_deer'
        ? 1.15
        : kind === 'land_sheep'
          ? 1.05
          : kind === 'land_fox'
            ? 0.96
            : 0.78;
    const angle = rand() * Math.PI * 2;
    creatures.push({
      id: nextId++,
      domain: 'land',
      spriteKey: kind,
      x: tx + 0.5,
      y: ty + 0.5,
      homeX: tx + 0.5,
      homeY: ty + 0.5,
      vx: Math.cos(angle) * 0.4,
      vy: Math.sin(angle) * 0.4,
      speed: kind === 'land_rabbit' ? 1.55 : kind === 'land_fox' ? 1.35 : 0.88,
      phase: rand() * Math.PI * 2,
      waitSec: rand() * 1.8,
      targetX: tx + 0.5 + Math.cos(angle) * 2.5,
      targetY: ty + 0.5 + Math.sin(angle) * 2.5,
      facingRight: Math.cos(angle) >= 0,
      scale: baseScale * (0.92 + rand() * 0.16),
    });
  }

  // 2. Sea Wildlife (~34 creatures swimming in ocean & lakes)
  const seaKeys: LivingWorldAssetKey[] = ['sea_dolphin', 'sea_turtle', 'sea_whale', 'sea_fish'];
  let seaCount = 0;
  attempts = 0;
  while (seaCount < 34 && attempts < 1800) {
    attempts++;
    const tx = 4 + Math.floor(rand() * (w - 8));
    const ty = 4 + Math.floor(rand() * (h - 8));
    if (!isWaterTile(world, tx, ty)) continue;
    // Prefer open water tiles (at least 1 adjacent water tile)
    if (!isWaterTile(world, tx + 1, ty) && !isWaterTile(world, tx - 1, ty)) continue;
    const kind = seaKeys[Math.floor(rand() * seaKeys.length)];
    const baseScale =
      kind === 'sea_whale' ? 1.55 : kind === 'sea_dolphin' ? 1.25 : kind === 'sea_turtle' ? 1.05 : 0.92;
    const angle = rand() * Math.PI * 2;
    creatures.push({
      id: nextId++,
      domain: 'sea',
      spriteKey: kind,
      x: tx + 0.5,
      y: ty + 0.5,
      homeX: tx + 0.5,
      homeY: ty + 0.5,
      vx: Math.cos(angle) * 0.6,
      vy: Math.sin(angle) * 0.6,
      speed: kind === 'sea_dolphin' ? 1.8 : kind === 'sea_whale' ? 0.72 : 1.05,
      phase: rand() * Math.PI * 2,
      waitSec: 0,
      targetX: tx + 0.5 + Math.cos(angle) * 4,
      targetY: ty + 0.5 + Math.sin(angle) * 4,
      facingRight: Math.cos(angle) >= 0,
      scale: baseScale * (0.94 + rand() * 0.14),
    });
    seaCount++;
  }

  // 3. Air Wildlife (~30 flying bluebirds, coastal seagulls, butterflies)
  const airKeys: LivingWorldAssetKey[] = ['air_bluebird', 'air_seagull', 'air_butterfly'];
  for (let i = 0; i < 30; i++) {
    const tx = 10 + rand() * (w - 20);
    const ty = 10 + rand() * (h - 20);
    const nearWater = isWaterTile(world, Math.floor(tx), Math.floor(ty));
    const kind = nearWater
      ? rand() < 0.7
        ? 'air_seagull'
        : 'air_bluebird'
      : rand() < 0.52
        ? 'air_butterfly'
        : 'air_bluebird';
    const baseScale = kind === 'air_butterfly' ? 0.74 : kind === 'air_seagull' ? 1.12 : 0.88;
    const angle = rand() * Math.PI * 2;
    creatures.push({
      id: nextId++,
      domain: 'air',
      spriteKey: kind,
      x: tx,
      y: ty,
      homeX: tx,
      homeY: ty,
      vx: Math.cos(angle),
      vy: Math.sin(angle),
      speed: kind === 'air_butterfly' ? 1.25 : 2.35,
      phase: rand() * Math.PI * 2,
      waitSec: 0,
      targetX: tx + Math.cos(angle) * 6,
      targetY: ty + Math.sin(angle) * 6,
      facingRight: Math.cos(angle) >= 0,
      scale: baseScale * (0.92 + rand() * 0.16),
    });
  }

  // 4. Flora Clusters (wildflowers & mushrooms along grassy tiles)
  attempts = 0;
  while (flora.length < 140 && attempts < 1800) {
    attempts++;
    const tx = 6 + Math.floor(rand() * (w - 12));
    const ty = 6 + Math.floor(rand() * (h - 12));
    if (!canWalk(tx, ty) || !isGrassOrMeadowTile(world, tx, ty)) continue;
    flora.push({
      x: tx + 0.25 + rand() * 0.5,
      y: ty + 0.25 + rand() * 0.5,
      scale: 0.75 + rand() * 0.42,
      phase: rand() * Math.PI * 2,
      variant: Math.floor(rand() * 3),
    });
  }

  return { worldRef: world, creatures, flora, lastUpdateMs: 0 };
}

function getOrUpdateSim(
  world: OpenWorldMapData,
  nowMs: number,
  isWalkableFn?: (x: number, y: number) => boolean,
): LivingWorldSim {
  let sim = simCache.get(world);
  if (!sim || sim.worldRef !== world) {
    sim = initLivingWorldSim(world, isWalkableFn);
    sim.lastUpdateMs = nowMs;
    simCache.set(world, sim);
    return sim;
  }

  const dt = Math.min(0.12, Math.max(0.001, (nowMs - sim.lastUpdateMs) / 1000));
  if (dt < 0.008) return sim;
  sim.lastUpdateMs = nowMs;

  const w = Math.max(40, world.width || 240);
  const h = Math.max(40, world.height || 240);
  const canWalk = (tx: number, ty: number): boolean => {
    const ix = Math.floor(tx);
    const iy = Math.floor(ty);
    if (ix < 2 || iy < 2 || ix >= w - 2 || iy >= h - 2) return false;
    if (isWaterTile(world, ix, iy)) return false;
    if (isWalkableFn) return isWalkableFn(ix, iy);
    return !world.collisions?.includes(iy * w + ix);
  };

  for (let i = 0; i < sim.creatures.length; i++) {
    const c = sim.creatures[i];
    if (c.domain === 'land') {
      if (c.waitSec > 0) {
        c.waitSec -= dt;
        if (c.waitSec <= 0) {
          const ang = ((c.id * 97 + nowMs * 0.013) % 628) / 100;
          const dist = 2.0 + ((c.id * 37) % 3);
          const candX = Math.max(3, Math.min(w - 3, c.homeX + Math.cos(ang) * dist));
          const candY = Math.max(3, Math.min(h - 3, c.homeY + Math.sin(ang) * dist));
          if (canWalk(candX, candY)) {
            c.targetX = candX;
            c.targetY = candY;
          }
        }
        continue;
      }
      const dx = c.targetX - c.x;
      const dy = c.targetY - c.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.16) {
        c.waitSec = 1.0 + ((c.id * 19) % 25) * 0.1;
      } else {
        const step = c.speed * dt;
        const nx = c.x + (dx / d) * step;
        const ny = c.y + (dy / d) * step;
        if (canWalk(nx, ny)) {
          c.x = nx;
          c.y = ny;
          if (Math.abs(dx) > 0.04) c.facingRight = dx >= 0;
        } else {
          c.targetX = c.homeX;
          c.targetY = c.homeY;
          c.waitSec = 0.8;
        }
      }
    } else if (c.domain === 'sea') {
      const dx = c.targetX - c.x;
      const dy = c.targetY - c.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.28) {
        const ang = ((c.id * 131 + nowMs * 0.017) % 628) / 100;
        const candX = Math.max(3, Math.min(w - 3, c.homeX + Math.cos(ang) * 4.5));
        const candY = Math.max(3, Math.min(h - 3, c.homeY + Math.sin(ang) * 4.5));
        if (isWaterTile(world, Math.floor(candX), Math.floor(candY))) {
          c.targetX = candX;
          c.targetY = candY;
        } else {
          c.targetX = c.homeX;
          c.targetY = c.homeY;
        }
      } else {
        const step = c.speed * dt;
        const nx = c.x + (dx / d) * step;
        const ny = c.y + (dy / d) * step;
        if (isWaterTile(world, Math.floor(nx), Math.floor(ny))) {
          c.x = nx;
          c.y = ny;
          if (Math.abs(dx) > 0.04) c.facingRight = dx >= 0;
        } else {
          c.targetX = c.homeX;
          c.targetY = c.homeY;
        }
      }
    } else {
      // Air creatures orbit gracefully across wide home zones
      const ang = nowMs * 0.00055 * (c.spriteKey === 'air_butterfly' ? 1.5 : 0.75) + c.phase;
      const rx = c.spriteKey === 'air_butterfly' ? 2.8 : 7.5;
      const ry = c.spriteKey === 'air_butterfly' ? 2.2 : 5.4;
      const prevX = c.x;
      c.x = Math.max(2, Math.min(w - 2, c.homeX + Math.cos(ang) * rx));
      c.y = Math.max(2, Math.min(h - 2, c.homeY + Math.sin(ang * 1.15) * ry));
      if (Math.abs(c.x - prevX) > 0.002) c.facingRight = c.x >= prevX;
    }
  }

  return sim;
}

export interface SkyVisibilityInfo {
  visible: boolean;
  alpha: number;
  anchorX: number;
  anchorY: number;
  skyBottomY: number;
  maxSkyY: number;
  isParagliding: boolean;
}

/**
 * Computes whether sky above the isometric map horizon is visible (or the hero is high-altitude gliding).
 * At normal spawn inside the map, visible=false so the Sun/Moon stay hidden until sky appears.
 */
export function computeIsoSkyVisibility(
  proj: {
    viewCenterX: number;
    viewCenterY: number;
    halfW: number;
    halfH: number;
    camTx: number;
    camTy: number;
    worldToScreen: (tx: number, ty: number) => { sx: number; sy: number };
  },
  mapW: number,
  mapH: number,
  vw: number,
  vh: number,
  gliderAltitude: number = 0,
): SkyVisibilityInfo {
  const isMobile = vw < 640;
  const hudTopSafeY = isMobile ? 168 : 74;
  const isParagliding = gliderAltitude >= 6;
  const fallbackCornerMaxY = Math.min(
    vh * 0.56,
    Math.max(
      proj.worldToScreen(0, 0).sy,
      proj.worldToScreen(mapW, 0).sy,
      proj.worldToScreen(0, mapH).sy,
    ),
  );

  let maxSkyY = 0;
  let bestScore = -1;
  let bestVisibleSkyH = 0;
  let bestX = vw * 0.75;
  let bestMapTopSy = 0;
  const preferredX = vw * (isMobile ? 0.76 : 0.8);

  const samples = 13;
  for (let i = 0; i < samples; i++) {
    const t = i / (samples - 1);
    const sx = vw * (0.14 + t * 0.76);
    const u = (sx - proj.viewCenterX) / proj.halfW + (proj.camTx - proj.camTy);
    let mapTopSy: number;
    if (u >= -mapH && u <= mapW) {
      mapTopSy = proj.viewCenterY + (Math.abs(u) - (proj.camTx + proj.camTy)) * proj.halfH;
    } else {
      mapTopSy = Math.max(0, fallbackCornerMaxY);
    }
    if (mapTopSy > maxSkyY) maxSkyY = mapTopSy;

    const visibleSkyH = mapTopSy - hudTopSafeY;
    // Favor wide sky clearance, breaking near-ties toward the upper-right sky
    const rightBias = 1 - Math.abs(sx - preferredX) / Math.max(1, vw);
    const score = visibleSkyH + rightBias * 18;
    if (visibleSkyH > 0 && score > bestScore) {
      bestScore = score;
      bestVisibleSkyH = visibleSkyH;
      bestX = sx;
      bestMapTopSy = mapTopSy;
    }
  }

  const minSkyClearance = 44;
  if (!isParagliding && bestVisibleSkyH < minSkyClearance) {
    return {
      visible: false,
      alpha: 0,
      anchorX: 0,
      anchorY: 0,
      skyBottomY: 0,
      maxSkyY,
      isParagliding: false,
    };
  }

  const alpha = isParagliding
    ? Math.max(0, Math.min(1, (gliderAltitude - 4) / 8))
    : Math.max(0, Math.min(1, (bestVisibleSkyH - minSkyClearance) / 48));
  const size = isMobile ? 58 : 78;
  const anchorX = isParagliding
    ? vw - (isMobile ? 48 : 88)
    : Math.max(size * 0.65, Math.min(vw - size * 0.65, bestX));
  const anchorY = isParagliding
    ? isMobile
      ? Math.max(220, Math.round(vh * 0.28))
      : 122
    : Math.max(
        hudTopSafeY + size * 0.48,
        Math.min(
          bestMapTopSy - size * 0.42,
          hudTopSafeY + Math.min(bestVisibleSkyH * 0.48, isMobile ? 56 : 74),
        ),
      );

  return {
    visible: true,
    alpha,
    anchorX,
    anchorY,
    skyBottomY: isParagliding ? vh : bestMapTopSy,
    maxSkyY,
    isParagliding,
  };
}

/**
 * 2D orthographic sky visibility above top edge (mapTopSy = -cameraY * tilePx) or when gliding.
 */
export function compute2DSkyVisibility(
  cameraY: number,
  tilePx: number,
  vw: number,
  vh: number,
  gliderAltitude: number = 0,
): SkyVisibilityInfo {
  const isMobile = vw < 640;
  const hudTopSafeY = isMobile ? 168 : 74;
  const mapTopSy = -cameraY * tilePx;
  const maxSkyY = Math.max(0, mapTopSy);
  const visibleSkyH = mapTopSy - hudTopSafeY;
  const isParagliding = gliderAltitude >= 6;
  const minSkyClearance = 44;

  if (!isParagliding && visibleSkyH < minSkyClearance) {
    return {
      visible: false,
      alpha: 0,
      anchorX: 0,
      anchorY: 0,
      skyBottomY: 0,
      maxSkyY,
      isParagliding: false,
    };
  }

  const alpha = isParagliding
    ? Math.max(0, Math.min(1, (gliderAltitude - 4) / 8))
    : Math.max(0, Math.min(1, (visibleSkyH - minSkyClearance) / 48));
  const size = isMobile ? 58 : 78;
  const anchorX = vw - (isMobile ? 48 : 88);
  const anchorY = isParagliding
    ? isMobile
      ? Math.max(220, Math.round(vh * 0.28))
      : 122
    : Math.max(
        hudTopSafeY + size * 0.48,
        Math.min(
          mapTopSy - size * 0.42,
          hudTopSafeY + Math.min(visibleSkyH * 0.48, isMobile ? 56 : 74),
        ),
      );

  return {
    visible: true,
    alpha,
    anchorX,
    anchorY,
    skyBottomY: isParagliding ? vh : mapTopSy,
    maxSkyY,
    isParagliding,
  };
}

/**
 * Renders the time-of-day sky backdrop (gradient + drifting clouds or starry night sky)
 * behind the map horizon whenever top sky space is visible.
 */
export function drawSkyHorizonBackdrop(
  ctx: CanvasRenderingContext2D,
  vw: number,
  vh: number,
  clockHour: number,
  nowMs: number,
  maxSkyY: number,
): void {
  if (maxSkyY <= 2) return;
  const skyH = Math.min(vh, Math.ceil(maxSkyY + 48));
  const phase = getTimeOfDayPhase(clockHour);

  ctx.save();
  const grad = ctx.createLinearGradient(0, 0, 0, skyH);
  if (phase === 'night') {
    grad.addColorStop(0, '#020617');
    grad.addColorStop(0.55, '#0f172a');
    grad.addColorStop(1, '#1e1b4b');
  } else if (phase === 'evening') {
    grad.addColorStop(0, '#7c2d12');
    grad.addColorStop(0.55, '#f97316');
    grad.addColorStop(1, '#fde68a');
  } else {
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(0.55, '#7dd3fc');
    grad.addColorStop(1, '#e0f2fe');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, vw, skyH);

  if (phase === 'night') {
    // Twinkling backdrop stars scattered in visible upper sky
    for (let i = 0; i < 18; i++) {
      const rx = ((i * 197 + 43) % 100) / 100;
      const ry = ((i * 131 + 19) % 86) / 100;
      const sx = rx * vw;
      const sy = ry * Math.min(skyH * 0.85, maxSkyY + 12);
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(nowMs * 0.0032 + i * 1.37));
      const r = 1.1 + (i % 3) * 0.55;
      ctx.fillStyle = `rgba(254, 249, 195, ${tw.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Gentle drifting stylized clouds in daytime/evening sky
    const cloudCount = vw < 640 ? 3 : 5;
    ctx.fillStyle =
      phase === 'evening' ? 'rgba(254, 215, 170, 0.55)' : 'rgba(255, 255, 255, 0.68)';
    for (let i = 0; i < cloudCount; i++) {
      const speed = 7 + (i % 3) * 4;
      const span = vw + 180;
      const cx = (((i * 270 + nowMs * 0.001 * speed) % span) + span) % span - 90;
      const cy = Math.min(maxSkyY * 0.58 + 20, 42 + (i % 3) * 34);
      const w = 44 + (i % 3) * 14;
      ctx.beginPath();
      ctx.ellipse(cx, cy, w * 0.45, 11, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - w * 0.24, cy + 3, w * 0.28, 8.5, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + w * 0.26, cy + 3, w * 0.3, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Draw floating anthropomorphized Sweating Sun (daytime) or Smiling Moon (nighttime)
 * ONLY when sky is visible above the map horizon (or high-altitude paragliding).
 */
export function drawSkyCelestialBody(
  ctx: CanvasRenderingContext2D,
  vw: number,
  vh: number,
  clockHour: number,
  nowMs: number,
  skyInfo?: SkyVisibilityInfo | null,
): void {
  if (!skyInfo || !skyInfo.visible || skyInfo.alpha <= 0.01) return;

  const phase = getTimeOfDayPhase(clockHour);
  const isNight = phase === 'night';
  const assetKey: LivingWorldAssetKey = isNight ? 'sky_moon_smiling' : 'sky_sun_sweating';
  const img = getLivingImg(assetKey);

  const isMobile = vw < 640;
  const cx = skyInfo.anchorX;
  const bob = Math.sin(nowMs * 0.0021) * (isMobile ? 4.2 : 6.0);
  const cy = skyInfo.anchorY + bob;
  const size = isMobile ? 58 : 78;

  ctx.save();
  if (!skyInfo.isParagliding && skyInfo.skyBottomY > 0 && skyInfo.skyBottomY < vh) {
    ctx.beginPath();
    ctx.rect(0, 0, vw, skyInfo.skyBottomY + 6);
    ctx.clip();
  }
  ctx.globalAlpha = skyInfo.alpha;
  // Ambient celestial glow halo
  const haloR = size * 0.92;
  const grad = ctx.createRadialGradient(cx, cy, size * 0.14, cx, cy, haloR);
  if (isNight) {
    grad.addColorStop(0, 'rgba(254, 249, 195, 0.36)');
    grad.addColorStop(0.55, 'rgba(186, 230, 253, 0.14)');
    grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
  } else {
    grad.addColorStop(0, 'rgba(253, 224, 71, 0.42)');
    grad.addColorStop(0.55, 'rgba(251, 146, 60, 0.16)');
    grad.addColorStop(1, 'rgba(251, 146, 60, 0)');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
  ctx.fill();

  // Gentle sway tilt + 4-frame sprite animation slicing
  const totalFrames =
    img && img.naturalWidth >= img.naturalHeight * 2
      ? Math.max(1, Math.round(img.naturalWidth / Math.max(1, img.naturalHeight)))
      : 1;
  const frameIdx = totalFrames > 1 ? Math.floor((nowMs * 0.0055)) % totalFrames : 0;
  const tilt = Math.sin(nowMs * 0.0014) * 0.055;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  if (img) {
    if (totalFrames > 1) {
      const fw = Math.floor(img.naturalWidth / totalFrames);
      ctx.drawImage(img, frameIdx * fw, 0, fw, img.naturalHeight, -size * 0.5, -size * 0.5, size, size);
    } else {
      ctx.drawImage(img, -size * 0.5, -size * 0.5, size, size);
    }
  } else {
    ctx.fillStyle = isNight ? '#fef08a' : '#fbbf24';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.36, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (isNight) {
    // Twinkling stars around the serene smiling Moon
    for (let i = 0; i < 4; i++) {
      const tw = 0.45 + 0.55 * Math.sin(nowMs * 0.004 + i * 1.65);
      const sx = cx + Math.cos(i * 1.6 + 0.4) * (size * 0.62);
      const sy = cy + Math.sin(i * 1.6 + 0.4) * (size * 0.52);
      const sr = (isMobile ? 2.2 : 3.0) * (0.7 + tw * 0.5);
      ctx.fillStyle = `rgba(254, 240, 138, ${tw.toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(sx, sy - sr * 1.6);
      ctx.lineTo(sx + sr * 0.45, sy - sr * 0.45);
      ctx.lineTo(sx + sr * 1.6, sy);
      ctx.lineTo(sx + sr * 0.45, sy + sr * 0.45);
      ctx.lineTo(sx, sy + sr * 1.6);
      ctx.lineTo(sx - sr * 0.45, sy + sr * 0.45);
      ctx.lineTo(sx - sr * 1.6, sy);
      ctx.lineTo(sx - sr * 0.45, sy - sr * 0.45);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Falling animated blue sweat droplets from the sweating Sun
    for (let i = 0; i < 3; i++) {
      const cycle = ((nowMs * 0.0014 + i * 0.33) % 1);
      const dx = cx + (i - 1) * (size * 0.24) + Math.sin(i * 2.1) * 4;
      const dy = cy - size * 0.1 + cycle * (size * 0.58);
      const alpha = Math.max(0, 1 - cycle);
      ctx.fillStyle = `rgba(56, 189, 248, ${(alpha * 0.9).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(dx, dy, isMobile ? 2.1 : 2.8, isMobile ? 3.2 : 4.2, 0.2 * (i - 1), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawCreatureSprite(
  ctx: CanvasRenderingContext2D,
  c: AmbientCreature,
  sx: number,
  sy: number,
  tilePx: number,
  nowMs: number,
): void {
  const img = getLivingImg(c.spriteKey as LivingWorldAssetKey);
  const basePx = tilePx * c.scale * 1.05;

  if (c.domain === 'sea') {
    // Animated water ripple ring beneath swimming sea creatures
    const wave = 0.5 + 0.5 * Math.sin(nowMs * 0.005 + c.phase);
    ctx.save();
    ctx.strokeStyle = `rgba(224, 242, 254, ${(0.35 + wave * 0.35).toFixed(2)})`;
    ctx.lineWidth = Math.max(1, tilePx * 0.045);
    ctx.beginPath();
    ctx.ellipse(sx, sy + 2, basePx * (0.4 + wave * 0.12), basePx * 0.16, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else {
    // Soft grounded oval shadow
    const shadowY = c.domain === 'air' ? sy + tilePx * 0.45 : sy + 2;
    ctx.save();
    ctx.fillStyle = c.domain === 'air' ? 'rgba(15, 23, 42, 0.18)' : 'rgba(15, 23, 42, 0.24)';
    ctx.beginPath();
    ctx.ellipse(sx, shadowY, basePx * 0.32, basePx * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const moving = c.domain !== 'land' || c.waitSec <= 0;
  const bobY =
    c.domain === 'air'
      ? -tilePx * 0.95 + Math.sin(nowMs * 0.008 + c.phase) * (tilePx * 0.16)
      : c.domain === 'sea'
        ? Math.sin(nowMs * 0.0045 + c.phase) * (tilePx * 0.1)
        : moving
          ? -Math.abs(Math.sin(nowMs * 0.011 + c.phase)) * (tilePx * 0.12)
          : Math.sin(nowMs * 0.003 + c.phase) * (tilePx * 0.03);

  ctx.save();
  ctx.translate(sx, sy + bobY);
  if (!c.facingRight) {
    ctx.scale(-1, 1);
  }
  if (img) {
    const totalFrames =
      img.naturalWidth >= img.naturalHeight * 2
        ? Math.max(1, Math.round(img.naturalWidth / Math.max(1, img.naturalHeight)))
        : 1;
    if (totalFrames > 1) {
      const fps = c.domain === 'air' ? 0.0085 : c.domain === 'sea' ? 0.0065 : moving ? 0.0075 : 0.0022;
      const fIdx = Math.floor(nowMs * fps + c.id * 1.37) % totalFrames;
      const fw = Math.floor(img.naturalWidth / totalFrames);
      ctx.drawImage(img, fIdx * fw, 0, fw, img.naturalHeight, -basePx * 0.5, -basePx * 0.82, basePx, basePx);
    } else {
      ctx.drawImage(img, -basePx * 0.5, -basePx * 0.82, basePx, basePx);
    }
  }
  ctx.restore();
}

export function updateAndCollectLivingWorld3D(
  ctx: CanvasRenderingContext2D,
  engine: any,
  proj: { worldToScreen: (tx: number, ty: number) => { sx: number; sy: number } },
  minTx: number,
  maxTx: number,
  minTy: number,
  maxTy: number,
  tilePx: number,
  nowMs: number,
  drawQueue: Array<{ sortKey: number; draw: () => void }>,
): AmbientCreature[] {
  const world: OpenWorldMapData | undefined = engine?.assets?.world;
  if (!world) return [];
  const isWalkableFn = typeof engine.isWalkable === 'function' ? (x: number, y: number) => engine.isWalkable(x, y) : undefined;
  const sim = getOrUpdateSim(world, nowMs, isWalkableFn);
  const floraImg = getLivingImg('flora_cluster');

  // Swaying Flora Clusters inside viewport
  for (let i = 0; i < sim.flora.length; i++) {
    const fl = sim.flora[i];
    if (fl.x < minTx - 1 || fl.x > maxTx + 1 || fl.y < minTy - 1 || fl.y > maxTy + 1) continue;
    const { sx, sy } = proj.worldToScreen(fl.x, fl.y);
    drawQueue.push({
      sortKey: fl.x + fl.y - 0.15,
      draw: () => {
        if (!floraImg) return;
        const sz = tilePx * fl.scale;
        const sway = Math.sin(nowMs * 0.0024 + fl.phase) * 0.04;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(sway);
        const fFrames =
          floraImg.naturalWidth >= floraImg.naturalHeight * 2
            ? Math.max(1, Math.round(floraImg.naturalWidth / Math.max(1, floraImg.naturalHeight)))
            : 1;
        if (fFrames > 1) {
          const fIdx = Math.floor(nowMs * 0.0034 + fl.phase * 2) % fFrames;
          const fw = Math.floor(floraImg.naturalWidth / fFrames);
          ctx.drawImage(floraImg, fIdx * fw, 0, fw, floraImg.naturalHeight, -sz * 0.5, -sz * 0.8, sz, sz);
        } else {
          ctx.drawImage(floraImg, -sz * 0.5, -sz * 0.8, sz, sz);
        }
        ctx.restore();
      },
    });
  }

  const visibleAir: AmbientCreature[] = [];
  for (let i = 0; i < sim.creatures.length; i++) {
    const c = sim.creatures[i];
    if (c.x < minTx - 2 || c.x > maxTx + 2 || c.y < minTy - 2 || c.y > maxTy + 2) continue;
    if (c.domain === 'air') {
      visibleAir.push(c);
      continue;
    }
    const { sx, sy } = proj.worldToScreen(c.x, c.y);
    drawQueue.push({
      sortKey: c.x + c.y + 0.05,
      draw: () => drawCreatureSprite(ctx, c, sx, sy, tilePx, nowMs),
    });
  }
  return visibleAir;
}

export function drawAirWildlife3D(
  ctx: CanvasRenderingContext2D,
  airCreatures: AmbientCreature[],
  proj: { worldToScreen: (tx: number, ty: number) => { sx: number; sy: number } },
  tilePx: number,
  nowMs: number,
): void {
  for (let i = 0; i < airCreatures.length; i++) {
    const c = airCreatures[i];
    const { sx, sy } = proj.worldToScreen(c.x, c.y);
    drawCreatureSprite(ctx, c, sx, sy, tilePx, nowMs);
  }
}

export function drawLivingWorld2D(
  ctx: CanvasRenderingContext2D,
  engine: any,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  tilePx: number,
  nowMs: number,
): void {
  const world: OpenWorldMapData | undefined = engine?.assets?.world;
  if (!world) return;
  const isWalkableFn = typeof engine.isWalkable === 'function' ? (x: number, y: number) => engine.isWalkable(x, y) : undefined;
  const sim = getOrUpdateSim(world, nowMs, isWalkableFn);
  const floraImg = getLivingImg('flora_cluster');

  if (floraImg) {
    for (let i = 0; i < sim.flora.length; i++) {
      const fl = sim.flora[i];
      if (fl.x < minX - 1 || fl.x > maxX + 1 || fl.y < minY - 1 || fl.y > maxY + 1) continue;
      const sx = fl.x * tilePx;
      const sy = fl.y * tilePx;
      const sz = tilePx * fl.scale;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.sin(nowMs * 0.0024 + fl.phase) * 0.04);
      const fFrames =
        floraImg.naturalWidth >= floraImg.naturalHeight * 2
          ? Math.max(1, Math.round(floraImg.naturalWidth / Math.max(1, floraImg.naturalHeight)))
          : 1;
      if (fFrames > 1) {
        const fIdx = Math.floor(nowMs * 0.0034 + fl.phase * 2) % fFrames;
        const fw = Math.floor(floraImg.naturalWidth / fFrames);
        ctx.drawImage(floraImg, fIdx * fw, 0, fw, floraImg.naturalHeight, -sz * 0.5, -sz * 0.8, sz, sz);
      } else {
        ctx.drawImage(floraImg, -sz * 0.5, -sz * 0.8, sz, sz);
      }
      ctx.restore();
    }
  }

  for (let i = 0; i < sim.creatures.length; i++) {
    const c = sim.creatures[i];
    if (c.x < minX - 2 || c.x > maxX + 2 || c.y < minY - 2 || c.y > maxY + 2) continue;
    drawCreatureSprite(ctx, c, c.x * tilePx, c.y * tilePx, tilePx, nowMs);
  }
}
