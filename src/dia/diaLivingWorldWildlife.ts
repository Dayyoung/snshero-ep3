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
  visibleAnimalIds: Set<number>;
  lastSpeciesSoundAt: Record<'bird' | 'seagull' | 'sheep', number>;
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

export function preloadAllLivingWorldAssets(timeoutMs = 3500): Promise<void> {
  if (typeof Image === 'undefined') return Promise.resolve();
  const keys = Object.keys(LIVING_WORLD_ASSETS) as LivingWorldAssetKey[];
  return Promise.all(
    keys.map(
      (key) =>
        new Promise<void>((resolve) => {
          const existing = imgCache[key];
          if (existing && existing.complete) {
            resolve();
            return;
          }
          const im = existing || new Image();
          im.decoding = 'async';
          let settled = false;
          const done = () => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timer);
            resolve();
          };
          const timer = window.setTimeout(done, timeoutMs);
          im.addEventListener('load', done, { once: true });
          im.addEventListener('error', done, { once: true });
          if (!existing) {
            im.src = LIVING_WORLD_ASSETS[key];
            imgCache[key] = im;
          }
        }),
    ),
  ).then(() => undefined);
}

function seededRand(seed: number): () => number {
  let s = seed | 0 || 1337;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) | 0;
    return (s >>> 0) / 4294967296;
  };
}

const RESTRICTED_WILDLIFE_BIOMES = new Set<string>([
  'red_palace',
  'black_citadel',
  'lava_prison',
  'dragon_cavern',
  'black_swamp',
]);

function isIndoorOrHazardTile(world: OpenWorldMapData, tx: number, ty: number): boolean {
  const ix = Math.floor(tx);
  const iy = Math.floor(ty);
  const w = Math.max(40, world.width || 240);
  const h = Math.max(40, world.height || 240);
  if (ix < 0 || iy < 0 || ix >= w || iy >= h) return true;
  if (world.palaceCells && world.palaceCells[String(iy * w + ix)]) return true;
  const sb = world.siegeCastle;
  if (sb && ix >= sb.x && ix < sb.x + sb.w && iy >= sb.y && iy < sb.y + sb.h) return true;
  if (Array.isArray(world.regions)) {
    for (let i = 0; i < world.regions.length; i++) {
      const reg = world.regions[i];
      if (ix >= reg.x && ix < reg.x + reg.w && iy >= reg.y && iy < reg.y + reg.h) {
        if (reg.zone === 'cave' || (reg.biomeTheme && RESTRICTED_WILDLIFE_BIOMES.has(reg.biomeTheme))) {
          return true;
        }
        return false;
      }
    }
  }
  return false;
}

function hasWaterWithin(world: OpenWorldMapData, tx: number, ty: number, radiusTiles: number): boolean {
  const ix = Math.floor(tx);
  const iy = Math.floor(ty);
  const w = Math.max(40, world.width || 240);
  const h = Math.max(40, world.height || 240);
  for (let dy = -radiusTiles; dy <= radiusTiles; dy++) {
    const ny = iy + dy;
    if (ny < 0 || ny >= h) return true;
    for (let dx = -radiusTiles; dx <= radiusTiles; dx++) {
      const nx = ix + dx;
      if (nx < 0 || nx >= w) return true;
      if (isWaterTile(world, nx, ny)) return true;
    }
  }
  return false;
}

function hasRestrictedWithin(world: OpenWorldMapData, tx: number, ty: number, radiusTiles: number): boolean {
  for (let dy = -radiusTiles; dy <= radiusTiles; dy++) {
    for (let dx = -radiusTiles; dx <= radiusTiles; dx++) {
      if (isIndoorOrHazardTile(world, tx + dx, ty + dy)) return true;
    }
  }
  return false;
}

function isGrassOrMeadowTile(world: OpenWorldMapData, tx: number, ty: number): boolean {
  const ix = Math.floor(tx);
  const iy = Math.floor(ty);
  const w = Math.max(40, world.width || 240);
  const h = Math.max(40, world.height || 240);
  if (ix < 0 || iy < 0 || ix >= w || iy >= h) return false;
  if (isWaterTile(world, ix, iy) || isIndoorOrHazardTile(world, ix, iy)) return false;
  const raw = world.data?.[iy * w + ix];
  const gid = Array.isArray(raw) ? (raw[0] ?? 0) : (raw || 0);
  // Exclude snow (299/300/319/320) & sand path (15/16/35/36/871/872/891/892) for butterflies/flowers
  if (gid === 299 || gid === 300 || gid === 319 || gid === 320) return false;
  if (gid === 15 || gid === 16 || gid === 35 || gid === 36 || gid === 871 || gid === 872 || gid === 891 || gid === 892) {
    return false;
  }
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
    if (isIndoorOrHazardTile(world, tx, ty)) return false;
    if (isWalkableFn) return isWalkableFn(tx, ty);
    return !world.collisions?.includes(ty * w + tx);
  };

  // 1. Land Wildlife (~44 creatures strictly on safe outdoor meadows & roads, away from coast & dungeons)
  const landKeys: LivingWorldAssetKey[] = ['land_deer', 'land_rabbit', 'land_fox', 'land_sheep'];
  let nextId = 1;
  let attempts = 0;
  while (creatures.length < 44 && attempts < 1800) {
    attempts++;
    const tx = 8 + Math.floor(rand() * (w - 16));
    const ty = 8 + Math.floor(rand() * (h - 16));
    if (!canWalk(tx, ty) || hasWaterWithin(world, tx, ty, 2)) continue;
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
      speed: kind === 'land_rabbit' ? 1.45 : kind === 'land_fox' ? 1.25 : 0.85,
      phase: rand() * Math.PI * 2,
      waitSec: rand() * 1.8,
      targetX: tx + 0.5 + Math.cos(angle) * 2.5,
      targetY: ty + 0.5 + Math.sin(angle) * 2.5,
      facingRight: Math.cos(angle) >= 0,
      scale: baseScale * (0.92 + rand() * 0.16),
    });
  }

  // 2. Sea Wildlife (~34 creatures swimming strictly inside open ocean/lakes away from piers & land)
  const seaKeys: LivingWorldAssetKey[] = ['sea_dolphin', 'sea_turtle', 'sea_whale', 'sea_fish'];
  let seaCount = 0;
  attempts = 0;
  while (seaCount < 34 && attempts < 2200) {
    attempts++;
    const tx = 5 + Math.floor(rand() * (w - 10));
    const ty = 5 + Math.floor(rand() * (h - 10));
    if (
      !isWaterTile(world, tx, ty) ||
      !isWaterTile(world, tx + 1, ty) ||
      !isWaterTile(world, tx - 1, ty) ||
      !isWaterTile(world, tx, ty + 1) ||
      !isWaterTile(world, tx, ty - 1)
    ) {
      continue;
    }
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
      speed: kind === 'sea_dolphin' ? 1.7 : kind === 'sea_whale' ? 0.72 : 1.02,
      phase: rand() * Math.PI * 2,
      waitSec: 0,
      targetX: tx + 0.5 + Math.cos(angle) * 4,
      targetY: ty + 0.5 + Math.sin(angle) * 4,
      facingRight: Math.cos(angle) >= 0,
      scale: baseScale * (0.94 + rand() * 0.14),
    });
    seaCount++;
  }

  // 2b. Dedicated Lake & Shoreline Fish Schools (~20) so inland lakes also teem with clickable fish
  let lakeFishCount = 0;
  attempts = 0;
  while (lakeFishCount < 20 && attempts < 2000) {
    attempts++;
    const tx = 5 + Math.floor(rand() * (w - 10));
    const ty = 5 + Math.floor(rand() * (h - 10));
    if (!isWaterTile(world, tx, ty)) continue;
    const hasNeighborWater =
      isWaterTile(world, tx + 1, ty) ||
      isWaterTile(world, tx - 1, ty) ||
      isWaterTile(world, tx, ty + 1) ||
      isWaterTile(world, tx, ty - 1);
    if (!hasNeighborWater) continue;
    const angle = rand() * Math.PI * 2;
    creatures.push({
      id: nextId++,
      domain: 'sea',
      spriteKey: 'sea_fish',
      x: tx + 0.5,
      y: ty + 0.5,
      homeX: tx + 0.5,
      homeY: ty + 0.5,
      vx: Math.cos(angle) * 0.5,
      vy: Math.sin(angle) * 0.5,
      speed: 0.92,
      phase: rand() * Math.PI * 2,
      waitSec: 0,
      targetX: tx + 0.5 + Math.cos(angle) * 2.4,
      targetY: ty + 0.5 + Math.sin(angle) * 2.4,
      facingRight: Math.cos(angle) >= 0,
      scale: 0.96 * (0.92 + rand() * 0.16),
    });
    lakeFishCount++;
  }

  // 3. Flora Clusters (wildflowers & mushrooms along dry grassy outdoor tiles)
  attempts = 0;
  while (flora.length < 140 && attempts < 2200) {
    attempts++;
    const tx = 6 + Math.floor(rand() * (w - 12));
    const ty = 6 + Math.floor(rand() * (h - 12));
    if (!canWalk(tx, ty) || !isGrassOrMeadowTile(world, tx, ty) || hasWaterWithin(world, tx, ty, 1)) continue;
    flora.push({
      x: tx + 0.25 + rand() * 0.5,
      y: ty + 0.25 + rand() * 0.5,
      scale: 0.75 + rand() * 0.42,
      phase: rand() * Math.PI * 2,
      variant: Math.floor(rand() * 3),
    });
  }

  // 4. Air Wildlife (strict biome containment so butterflies never touch ocean/dungeons and birds soar cleanly)
  // 4a. Monarch Butterflies (~14): STRICTLY on dry grassy meadows / flowers, >= 4 tiles from water & hazards
  let butterflyCount = 0;
  attempts = 0;
  while (butterflyCount < 14 && attempts < 1800) {
    attempts++;
    const useFlora = flora.length > 0 && rand() < 0.75;
    const base = useFlora
      ? flora[Math.floor(rand() * flora.length)]
      : { x: 10 + Math.floor(rand() * (w - 20)) + 0.5, y: 10 + Math.floor(rand() * (h - 20)) + 0.5 };
    const tx = Math.floor(base.x);
    const ty = Math.floor(base.y);
    if (!canWalk(tx, ty) || !isGrassOrMeadowTile(world, tx, ty)) continue;
    if (hasWaterWithin(world, tx, ty, 4) || hasRestrictedWithin(world, tx, ty, 3)) continue;
    const angle = rand() * Math.PI * 2;
    creatures.push({
      id: nextId++,
      domain: 'air',
      spriteKey: 'air_butterfly',
      x: base.x,
      y: base.y,
      homeX: base.x,
      homeY: base.y,
      vx: Math.cos(angle) * 0.6,
      vy: Math.sin(angle) * 0.6,
      speed: 1.05,
      phase: rand() * Math.PI * 2,
      waitSec: rand() * 0.9,
      targetX: base.x + Math.cos(angle) * 1.4,
      targetY: base.y + Math.sin(angle) * 1.4,
      facingRight: Math.cos(angle) >= 0,
      scale: 0.74 * (0.92 + rand() * 0.16),
    });
    butterflyCount++;
  }

  // 4b. Inland Bluebirds (~12): soar in smooth wide arcs strictly over dry outdoor land/forests
  let bluebirdCount = 0;
  attempts = 0;
  while (bluebirdCount < 12 && attempts < 1500) {
    attempts++;
    const tx = 10 + Math.floor(rand() * (w - 20));
    const ty = 10 + Math.floor(rand() * (h - 20));
    if (hasWaterWithin(world, tx, ty, 5) || hasRestrictedWithin(world, tx, ty, 4)) continue;
    const angle = rand() * Math.PI * 2;
    creatures.push({
      id: nextId++,
      domain: 'air',
      spriteKey: 'air_bluebird',
      x: tx + 0.5,
      y: ty + 0.5,
      homeX: tx + 0.5,
      homeY: ty + 0.5,
      vx: Math.cos(angle),
      vy: Math.sin(angle),
      speed: 2.05,
      phase: rand() * Math.PI * 2,
      waitSec: 0,
      targetX: tx + 0.5,
      targetY: ty + 0.5,
      facingRight: Math.cos(angle) >= 0,
      scale: 0.88 * (0.92 + rand() * 0.16),
    });
    bluebirdCount++;
  }

  // 4c. Coastal Seagulls (~12): soar exclusively over ocean channels & outer beaches
  let seagullCount = 0;
  attempts = 0;
  while (seagullCount < 12 && attempts < 1800) {
    attempts++;
    const tx = 8 + Math.floor(rand() * (w - 16));
    const ty = 8 + Math.floor(rand() * (h - 16));
    if (!isWaterTile(world, tx, ty) || hasRestrictedWithin(world, tx, ty, 3)) continue;
    const angle = rand() * Math.PI * 2;
    creatures.push({
      id: nextId++,
      domain: 'air',
      spriteKey: 'air_seagull',
      x: tx + 0.5,
      y: ty + 0.5,
      homeX: tx + 0.5,
      homeY: ty + 0.5,
      vx: Math.cos(angle),
      vy: Math.sin(angle),
      speed: 2.25,
      phase: rand() * Math.PI * 2,
      waitSec: 0,
      targetX: tx + 0.5,
      targetY: ty + 0.5,
      facingRight: Math.cos(angle) >= 0,
      scale: 1.1 * (0.92 + rand() * 0.16),
    });
    seagullCount++;
  }

  return {
    worldRef: world,
    creatures,
    flora,
    lastUpdateMs: 0,
    visibleAnimalIds: new Set<number>(),
    lastSpeciesSoundAt: { bird: 0, seagull: 0, sheep: 0 },
  };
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
    if (isIndoorOrHazardTile(world, ix, iy)) return false;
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
          c.vx = (nx - c.x) / dt;
          c.vy = (ny - c.y) / dt;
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
          c.vx = (nx - c.x) / dt;
          c.vy = (ny - c.y) / dt;
          c.x = nx;
          c.y = ny;
          if (Math.abs(dx) > 0.04) c.facingRight = dx >= 0;
        } else {
          c.targetX = c.homeX;
          c.targetY = c.homeY;
        }
      }
    } else if (c.spriteKey === 'air_butterfly') {
      // Monarch butterflies flutter gently from flower to nearby flower strictly over dry meadows
      if (c.waitSec > 0) {
        c.waitSec -= dt;
        if (c.waitSec <= 0) {
          const ang = ((c.id * 157 + nowMs * 0.019) % 628) / 100;
          const dist = 0.9 + ((c.id * 29) % 14) * 0.1;
          const candX = Math.max(4, Math.min(w - 4, c.homeX + Math.cos(ang) * dist));
          const candY = Math.max(4, Math.min(h - 4, c.homeY + Math.sin(ang) * dist));
          if (!hasWaterWithin(world, candX, candY, 2) && !isIndoorOrHazardTile(world, candX, candY)) {
            c.targetX = candX;
            c.targetY = candY;
          } else {
            c.targetX = c.homeX;
            c.targetY = c.homeY;
          }
        }
        continue;
      }
      const dx = c.targetX - c.x;
      const dy = c.targetY - c.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.14) {
        c.waitSec = 0.7 + ((c.id * 13) % 15) * 0.1;
      } else {
        const step = c.speed * dt;
        const flutterPerp = Math.sin(nowMs * 0.0055 + c.phase) * 0.22 * dt;
        const nx = c.x + (dx / d) * step - (dy / d) * flutterPerp;
        const ny = c.y + (dy / d) * step + (dx / d) * flutterPerp;
        if (!hasWaterWithin(world, nx, ny, 2) && !isIndoorOrHazardTile(world, nx, ny)) {
          c.vx = (nx - c.x) / dt;
          c.vy = (ny - c.y) / dt;
          c.x = nx;
          c.y = ny;
          if (Math.abs(c.vx) > 0.05) c.facingRight = c.vx >= 0;
        } else {
          c.targetX = c.homeX;
          c.targetY = c.homeY;
        }
      }
    } else {
      // Bluebirds & seagulls glide smoothly along single-frequency ellipses tilted per bird
      const omega = c.spriteKey === 'air_seagull' ? 0.00038 : 0.00044;
      const dirSign = c.id % 2 === 0 ? 1 : -1;
      const ang = nowMs * omega * dirSign + c.phase;
      const rx = c.spriteKey === 'air_seagull' ? 4.8 : 3.6;
      const ry = c.spriteKey === 'air_seagull' ? 3.4 : 2.6;
      const nextX = Math.max(3, Math.min(w - 3, c.homeX + Math.cos(ang) * rx));
      const nextY = Math.max(3, Math.min(h - 3, c.homeY + Math.sin(ang) * ry));
      c.vx = -Math.sin(ang) * rx * omega * 1000 * dirSign;
      c.vy = Math.cos(ang) * ry * omega * 1000 * dirSign;
      c.x = nextX;
      c.y = nextY;
      if (Math.abs(c.vx) > 0.05) c.facingRight = c.vx >= 0;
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
  const hudTopSafeY = isMobile ? 82 : 74;
  const isParagliding = gliderAltitude >= 6;
  const fallbackCornerMaxY = Math.min(
    vh * 0.56,
    Math.max(
      proj.worldToScreen(0, 0).sy,
      proj.worldToScreen(mapW, 0).sy,
      proj.worldToScreen(0, mapH).sy,
    ),
  );

  // Fixed upper-right sky anchor so the Sun/Moon never jump between west and east as the player moves
  const fixedAnchorX = vw - (isMobile ? 74 : 122);
  let maxSkyY = 0;

  const samples = 13;
  for (let i = 0; i < samples; i++) {
    const t = i / (samples - 1);
    const sx = vw * (0.14 + t * 0.76);
    const u = (sx - proj.viewCenterX) / proj.halfW + (proj.camTx - proj.camTy);
    const mapTopSy =
      u >= -mapH && u <= mapW
        ? proj.viewCenterY + (Math.abs(u) - (proj.camTx + proj.camTy)) * proj.halfH
        : Math.max(0, fallbackCornerMaxY);
    if (mapTopSy > maxSkyY) maxSkyY = mapTopSy;
  }

  const uFixed = (fixedAnchorX - proj.viewCenterX) / proj.halfW + (proj.camTx - proj.camTy);
  const fixedMapTopSy =
    uFixed >= -mapH && uFixed <= mapW
      ? proj.viewCenterY + (Math.abs(uFixed) - (proj.camTx + proj.camTy)) * proj.halfH
      : Math.max(0, fallbackCornerMaxY);
  const fixedVisibleSkyH = fixedMapTopSy - hudTopSafeY;

  const minSkyClearance = 24;
  if (!isParagliding && fixedVisibleSkyH < minSkyClearance) {
    return {
      visible: false,
      alpha: 0,
      anchorX: fixedAnchorX,
      anchorY: 0,
      skyBottomY: 0,
      maxSkyY,
      isParagliding: false,
    };
  }

  const alpha = isParagliding
    ? Math.max(0, Math.min(1, (gliderAltitude - 4) / 8))
    : Math.max(0, Math.min(1, (fixedVisibleSkyH - minSkyClearance) / 36));
  const size = isMobile ? 168 : 230;
  const anchorX = fixedAnchorX;
  const anchorY = isParagliding
    ? isMobile
      ? Math.max(198, Math.round(vh * 0.25))
      : 126
    : Math.max(
        hudTopSafeY * 0.55 + size * 0.2,
        fixedMapTopSy - size * 0.14,
      );

  return {
    visible: true,
    alpha,
    anchorX,
    anchorY,
    skyBottomY: isParagliding ? vh : fixedMapTopSy,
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
  const hudTopSafeY = isMobile ? 82 : 74;
  const mapTopSy = -cameraY * tilePx;
  const maxSkyY = Math.max(0, mapTopSy);
  const visibleSkyH = mapTopSy - hudTopSafeY;
  const isParagliding = gliderAltitude >= 6;
  const minSkyClearance = 24;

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
    : Math.max(0, Math.min(1, (visibleSkyH - minSkyClearance) / 36));
  const size = isMobile ? 168 : 230;
  const anchorX = vw - (isMobile ? 74 : 122);
  const anchorY = isParagliding
    ? isMobile
      ? Math.max(198, Math.round(vh * 0.25))
      : 126
    : Math.max(
        hudTopSafeY * 0.55 + size * 0.2,
        mapTopSy - size * 0.14,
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
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(nowMs * 0.0014 + i * 1.37));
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
      const speed = 4 + (i % 3) * 2;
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
 * Large dramatic scale (clips smoothly against sky boundary even if partially cropped).
 */
export function drawSkyCelestialBody(
  ctx: CanvasRenderingContext2D,
  vw: number,
  vh: number,
  clockHour: number,
  nowMs: number,
  skyInfo?: SkyVisibilityInfo | null,
  clipToHorizon = true,
): void {
  if (!skyInfo || !skyInfo.visible || skyInfo.alpha <= 0.01) return;

  const phase = getTimeOfDayPhase(clockHour);
  const isNight = phase === 'night';
  const assetKey: LivingWorldAssetKey = isNight ? 'sky_moon_smiling' : 'sky_sun_sweating';
  const img = getLivingImg(assetKey);

  const isMobile = vw < 640;
  const cx = skyInfo.anchorX;
  const bob = Math.sin(nowMs * 0.00085) * (isMobile ? 4.0 : 6.0);
  const cy = skyInfo.anchorY + bob;
  const size = isMobile ? 168 : 230;

  ctx.save();
  if (clipToHorizon && !skyInfo.isParagliding && skyInfo.skyBottomY > 0 && skyInfo.skyBottomY < vh) {
    ctx.beginPath();
    ctx.rect(0, 0, vw, skyInfo.skyBottomY + 6);
    ctx.clip();
  }
  ctx.globalAlpha = skyInfo.alpha;
  // Ambient celestial glow halo
  const haloR = size * 0.85;
  const grad = ctx.createRadialGradient(cx, cy, size * 0.16, cx, cy, haloR);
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

  // Slow calm sway tilt + leisurely 4-frame sprite expression cycle (~4.7s full loop)
  const totalFrames =
    img && img.naturalWidth >= img.naturalHeight * 2
      ? Math.max(1, Math.round(img.naturalWidth / Math.max(1, img.naturalHeight)))
      : 1;
  const frameIdx = totalFrames > 1 ? Math.floor(nowMs * 0.00085) % totalFrames : 0;
  const tilt = Math.sin(nowMs * 0.00055) * 0.045;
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
    // Twinkling stars around the serene smiling Moon (relaxed twinkle cadence)
    for (let i = 0; i < 4; i++) {
      const tw = 0.45 + 0.55 * Math.sin(nowMs * 0.0016 + i * 1.65);
      const sx = cx + Math.cos(i * 1.6 + 0.4) * (size * 0.56);
      const sy = cy + Math.sin(i * 1.6 + 0.4) * (size * 0.48);
      const sr = (isMobile ? 3.5 : 4.8) * (0.7 + tw * 0.5);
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
    // Slow falling animated blue sweat droplets from the sweating Sun
    for (let i = 0; i < 3; i++) {
      const cycle = ((nowMs * 0.0005 + i * 0.33) % 1);
      const dx = cx + (i - 1) * (size * 0.22) + Math.sin(i * 2.1) * 6;
      const dy = cy - size * 0.08 + cycle * (size * 0.52);
      const alpha = Math.max(0, 1 - cycle);
      ctx.fillStyle = `rgba(56, 189, 248, ${(alpha * 0.9).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(dx, dy, isMobile ? 3.4 : 4.6, isMobile ? 5.2 : 7.0, 0.2 * (i - 1), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

const BIRD_FLAP_GLIDE_SEQ = [0, 1, 2, 1, 0, 1, 2, 1, 1, 1] as const;
const BUTTERFLY_SIDE_SEQ = [1, 2, 3, 2] as const;

function drawCreatureSprite(
  ctx: CanvasRenderingContext2D,
  c: AmbientCreature,
  sx: number,
  sy: number,
  tilePx: number,
  nowMs: number,
  isIso3D: boolean,
): void {
  const img = getLivingImg(c.spriteKey as LivingWorldAssetKey);
  const basePx = tilePx * c.scale * 1.05;
  const isButterfly = c.spriteKey === 'air_butterfly';

  // Resolve exact screen-horizontal facing direction (ISO X ~ vx - vy, 2D X ~ vx)
  const screenDx = isIso3D ? c.vx - c.vy : c.vx;
  const faceRight =
    Math.abs(screenDx) > 0.08
      ? screenDx >= 0
      : c.facingRight;

  if (c.domain === 'sea') {
    // Animated water ripple ring beneath swimming sea creatures
    const wave = 0.5 + 0.5 * Math.sin(nowMs * 0.004 + c.phase);
    ctx.save();
    ctx.strokeStyle = `rgba(224, 242, 254, ${(0.35 + wave * 0.35).toFixed(2)})`;
    ctx.lineWidth = Math.max(1, tilePx * 0.045);
    ctx.beginPath();
    ctx.ellipse(sx, sy + 2, basePx * (0.4 + wave * 0.12), basePx * 0.16, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else {
    // Subtle grounded oval shadow directly on ground tile
    ctx.save();
    ctx.fillStyle = c.domain === 'air' ? 'rgba(15, 23, 42, 0.13)' : 'rgba(15, 23, 42, 0.24)';
    ctx.beginPath();
    const sScale = c.domain === 'air' ? 0.24 : 0.32;
    ctx.ellipse(sx, sy + 2, basePx * sScale, basePx * (sScale * 0.38), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const moving =
    c.domain === 'air'
      ? !isButterfly || c.waitSec <= 0
      : c.domain !== 'land' || c.waitSec <= 0;
  const bobY =
    isButterfly
      ? -tilePx * 0.42 + Math.sin(nowMs * 0.0055 + c.phase) * (tilePx * 0.08)
      : c.domain === 'air'
        ? -tilePx * 0.85 + Math.sin(nowMs * 0.0022 + c.phase) * (tilePx * 0.14)
        : c.domain === 'sea'
          ? Math.sin(nowMs * 0.0038 + c.phase) * (tilePx * 0.09)
          : moving
            ? -Math.abs(Math.sin(nowMs * 0.01 + c.phase)) * (tilePx * 0.1)
            : Math.sin(nowMs * 0.0025 + c.phase) * (tilePx * 0.025);

  const pitchTilt =
    c.domain === 'air' && !isButterfly
      ? Math.cos(nowMs * 0.0022 + c.phase) * 0.08
      : 0;

  ctx.save();
  ctx.translate(sx, sy + bobY);
  if (!faceRight) {
    ctx.scale(-1, 1);
  }
  if (pitchTilt !== 0) {
    ctx.rotate(pitchTilt);
  }
  if (img) {
    const totalFrames =
      img.naturalWidth >= img.naturalHeight * 2
        ? Math.max(1, Math.round(img.naturalWidth / Math.max(1, img.naturalHeight)))
        : 1;
    if (totalFrames > 1) {
      let fIdx = 0;
      if (isButterfly && totalFrames >= 4) {
        // Skip Frame 0 (top-down slop frame); cycle smoothly through coherent side-profile frames [1, 2, 3, 2]
        const step = Math.floor(nowMs * 0.0065 + c.id * 1.37) % BUTTERFLY_SIDE_SEQ.length;
        fIdx = BUTTERFLY_SIDE_SEQ[step];
      } else if (c.domain === 'air' && totalFrames >= 3) {
        // Natural bird flap-and-glide cadence (no double wings-up hiccup)
        const step = Math.floor(nowMs * 0.0068 + c.id * 1.7) % BIRD_FLAP_GLIDE_SEQ.length;
        fIdx = BIRD_FLAP_GLIDE_SEQ[step] % totalFrames;
      } else if (c.domain === 'land' && !moving) {
        fIdx = 0;
      } else {
        const fps = c.domain === 'sea' ? 0.0055 : 0.007;
        fIdx = Math.floor(nowMs * fps + c.id * 1.37) % totalFrames;
      }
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
        const sway = Math.sin(nowMs * 0.002 + fl.phase) * 0.035;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(sway);
        const fFrames =
          floraImg.naturalWidth >= floraImg.naturalHeight * 2
            ? Math.max(1, Math.round(floraImg.naturalWidth / Math.max(1, floraImg.naturalHeight)))
            : 1;
        if (fFrames > 1) {
          const seq = [0, 1, 2, 1];
          const fIdx = seq[Math.floor(nowMs * 0.0028 + fl.phase * 2) % seq.length] % fFrames;
          const fw = Math.floor(floraImg.naturalWidth / fFrames);
          ctx.drawImage(floraImg, fIdx * fw, 0, fw, floraImg.naturalHeight, -sz * 0.5, -sz * 0.8, sz, sz);
        } else {
          ctx.drawImage(floraImg, -sz * 0.5, -sz * 0.8, sz, sz);
        }
        ctx.restore();
      },
    });
  }

  const vw = Number(engine?.viewportW) || 800;
  const vh = Number(engine?.viewportH) || 600;
  const fishHitRects: Array<{ x: number; y: number; w: number; h: number; tx: number; ty: number }> = [];
  const nowVisibleIds = new Set<number>();
  const seenKinds: Partial<Record<'bird' | 'seagull' | 'sheep', boolean>> = {};
  const enteredKinds: Partial<Record<'bird' | 'seagull' | 'sheep', boolean>> = {};

  const visibleAir: AmbientCreature[] = [];
  for (let i = 0; i < sim.creatures.length; i++) {
    const c = sim.creatures[i];
    if (c.x < minTx - 2 || c.x > maxTx + 2 || c.y < minTy - 2 || c.y > maxTy + 2) continue;
    const { sx, sy } = proj.worldToScreen(c.x, c.y);
    const onScreen = sx >= -24 && sx <= vw + 24 && sy >= -24 && sy <= vh + 24;
    if (onScreen) {
      const soundKind =
        c.spriteKey === 'air_bluebird'
          ? 'bird'
          : c.spriteKey === 'air_seagull'
            ? 'seagull'
            : c.spriteKey === 'land_sheep'
              ? 'sheep'
              : null;
      if (soundKind) {
        nowVisibleIds.add(c.id);
        seenKinds[soundKind] = true;
        if (!sim.visibleAnimalIds.has(c.id)) {
          enteredKinds[soundKind] = true;
        }
      }
      if (c.spriteKey === 'sea_fish') {
        const hitSz = Math.max(34, tilePx * c.scale * 1.25);
        fishHitRects.push({
          x: sx - hitSz * 0.5,
          y: sy - hitSz * 0.65,
          w: hitSz,
          h: hitSz,
          tx: c.x,
          ty: c.y,
        });
      }
    }
    if (c.domain === 'air') {
      visibleAir.push(c);
      continue;
    }
    drawQueue.push({
      sortKey: c.x + c.y + 0.05,
      draw: () => drawCreatureSprite(ctx, c, sx, sy, tilePx, nowMs, true),
    });
  }
  engine.__diaFishHitRects = fishHitRects;
  triggerVisibleWildlifeAudio(sim, engine, nowVisibleIds, seenKinds, enteredKinds, nowMs);
  return visibleAir;
}

function triggerVisibleWildlifeAudio(
  sim: LivingWorldSim,
  engine: any,
  nowVisibleIds: Set<number>,
  seenKinds: Partial<Record<'bird' | 'seagull' | 'sheep', boolean>>,
  enteredKinds: Partial<Record<'bird' | 'seagull' | 'sheep', boolean>>,
  nowMs: number,
): void {
  sim.visibleAnimalIds = nowVisibleIds;
  if (engine?.worldMapOverview || !engine?.audio?.playWildlifeSound) return;
  const kinds: Array<'bird' | 'seagull' | 'sheep'> = ['bird', 'seagull', 'sheep'];
  for (let i = 0; i < kinds.length; i++) {
    const k = kinds[i];
    if (!seenKinds[k]) continue;
    const elapsed = nowMs - (sim.lastSpeciesSoundAt[k] || 0);
    const minGap = enteredKinds[k] ? (k === 'bird' ? 4500 : 6000) : (k === 'bird' ? 9500 : 12000);
    if (elapsed >= minGap) {
      sim.lastSpeciesSoundAt[k] = nowMs;
      engine.audio.playWildlifeSound(k);
    }
  }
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
    drawCreatureSprite(ctx, c, sx, sy, tilePx, nowMs, true);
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
      ctx.rotate(Math.sin(nowMs * 0.002 + fl.phase) * 0.035);
      const fFrames =
        floraImg.naturalWidth >= floraImg.naturalHeight * 2
          ? Math.max(1, Math.round(floraImg.naturalWidth / Math.max(1, floraImg.naturalHeight)))
          : 1;
      if (fFrames > 1) {
        const seq = [0, 1, 2, 1];
        const fIdx = seq[Math.floor(nowMs * 0.0028 + fl.phase * 2) % seq.length] % fFrames;
        const fw = Math.floor(floraImg.naturalWidth / fFrames);
        ctx.drawImage(floraImg, fIdx * fw, 0, fw, floraImg.naturalHeight, -sz * 0.5, -sz * 0.8, sz, sz);
      } else {
        ctx.drawImage(floraImg, -sz * 0.5, -sz * 0.8, sz, sz);
      }
      ctx.restore();
    }
  }

  const camPxX = Math.floor((Number(engine?.cameraX) || 0) * tilePx);
  const camPxY = Math.floor((Number(engine?.cameraY) || 0) * tilePx);
  const vw = Number(engine?.viewportW) || 800;
  const vh = Number(engine?.viewportH) || 600;
  const fishHitRects: Array<{ x: number; y: number; w: number; h: number; tx: number; ty: number }> = [];
  const nowVisibleIds = new Set<number>();
  const seenKinds: Partial<Record<'bird' | 'seagull' | 'sheep', boolean>> = {};
  const enteredKinds: Partial<Record<'bird' | 'seagull' | 'sheep', boolean>> = {};

  for (let i = 0; i < sim.creatures.length; i++) {
    const c = sim.creatures[i];
    if (c.x < minX - 2 || c.x > maxX + 2 || c.y < minY - 2 || c.y > maxY + 2) continue;
    const wx = c.x * tilePx;
    const wy = c.y * tilePx;
    const sx = wx - camPxX;
    const sy = wy - camPxY;
    if (sx >= -24 && sx <= vw + 24 && sy >= -24 && sy <= vh + 24) {
      const soundKind =
        c.spriteKey === 'air_bluebird'
          ? 'bird'
          : c.spriteKey === 'air_seagull'
            ? 'seagull'
            : c.spriteKey === 'land_sheep'
              ? 'sheep'
              : null;
      if (soundKind) {
        nowVisibleIds.add(c.id);
        seenKinds[soundKind] = true;
        if (!sim.visibleAnimalIds.has(c.id)) {
          enteredKinds[soundKind] = true;
        }
      }
      if (c.spriteKey === 'sea_fish') {
        const hitSz = Math.max(34, tilePx * c.scale * 1.25);
        fishHitRects.push({
          x: sx - hitSz * 0.5,
          y: sy - hitSz * 0.65,
          w: hitSz,
          h: hitSz,
          tx: c.x,
          ty: c.y,
        });
      }
    }
    drawCreatureSprite(ctx, c, wx, wy, tilePx, nowMs, false);
  }
  engine.__diaFishHitRects = fishHitRects;
  triggerVisibleWildlifeAudio(sim, engine, nowVisibleIds, seenKinds, enteredKinds, nowMs);
}
