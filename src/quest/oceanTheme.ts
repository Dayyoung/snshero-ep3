/**
 * Unified Ocean Color & Animated Wave Tile Renderer for SNSHero Quest
 *
 * Ensures the field map, Elwin Hub water, and the full World Map modal
 * share the exact same ocean base color, while rendering generated wave
 * tiles intermittently across open water for a lively wave effect.
 */

export const UNIFIED_OCEAN_COLOR = '#1f6e96';
export const UNIFIED_OCEAN_SHADOW = '#155678';
export const UNIFIED_OCEAN_WAVE_MID = '#67b8dc';
export const UNIFIED_OCEAN_FOAM = '#e0f4ff';

const WAVE_TILE_SIZE = 32;

let cachedWaveFrames: HTMLCanvasElement[] | null = null;

/**
 * Generates 4 pixel-crisp 32x32 wave tile sprites on offscreen canvases.
 * Each frame depicts a stage of an ocean swell rising, cresting with white
 * sea-foam, and gently receding back into the unified ocean base color.
 */
export function getOceanWaveTileFrames(): HTMLCanvasElement[] {
  if (cachedWaveFrames) return cachedWaveFrames;
  if (typeof document === 'undefined') return [];

  const frames: HTMLCanvasElement[] = [];

  for (let f = 0; f < 4; f++) {
    const canvas = document.createElement('canvas');
    canvas.width = WAVE_TILE_SIZE;
    canvas.height = WAVE_TILE_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, WAVE_TILE_SIZE, WAVE_TILE_SIZE);

    // Subtle horizontal drift as the wave rolls across the tile
    const shiftX = f === 0 ? -2 : f === 1 ? 0 : f === 2 ? 2 : 4;
    const liftY = f === 0 ? 1 : f === 1 ? 0 : f === 2 ? -1 : 1;

    // 1. Soft trough shadow below the wave crest
    ctx.fillStyle = UNIFIED_OCEAN_SHADOW;
    if (f === 0) {
      ctx.fillRect(8 + shiftX, 17 + liftY, 14, 2);
      ctx.fillRect(10 + shiftX, 19 + liftY, 10, 1);
    } else if (f === 1) {
      ctx.fillRect(6 + shiftX, 17 + liftY, 18, 2);
      ctx.fillRect(9 + shiftX, 19 + liftY, 12, 2);
    } else if (f === 2) {
      ctx.fillRect(5 + shiftX, 17 + liftY, 20, 3);
      ctx.fillRect(8 + shiftX, 20 + liftY, 14, 2);
    } else {
      ctx.fillRect(9 + shiftX, 18 + liftY, 14, 2);
    }

    // 2. Mid-tone turquoise swell arc (classic RPG double-arch wave)
    ctx.fillStyle = UNIFIED_OCEAN_WAVE_MID;
    if (f === 0) {
      ctx.fillRect(9 + shiftX, 15 + liftY, 5, 2);
      ctx.fillRect(16 + shiftX, 15 + liftY, 5, 2);
      ctx.fillRect(14 + shiftX, 16 + liftY, 2, 1);
    } else if (f === 1) {
      ctx.fillRect(7 + shiftX, 14 + liftY, 7, 2);
      ctx.fillRect(16 + shiftX, 14 + liftY, 7, 2);
      ctx.fillRect(13 + shiftX, 15 + liftY, 4, 2);
      ctx.fillRect(6 + shiftX, 16 + liftY, 2, 1);
      ctx.fillRect(22 + shiftX, 16 + liftY, 2, 1);
    } else if (f === 2) {
      ctx.fillRect(6 + shiftX, 13 + liftY, 8, 3);
      ctx.fillRect(16 + shiftX, 13 + liftY, 8, 3);
      ctx.fillRect(13 + shiftX, 14 + liftY, 4, 2);
      // Secondary smaller ripple behind main wave
      ctx.fillRect(10 + shiftX, 23 + liftY, 10, 2);
    } else {
      ctx.fillRect(8 + shiftX, 15 + liftY, 6, 2);
      ctx.fillRect(17 + shiftX, 15 + liftY, 6, 2);
      ctx.fillRect(11 + shiftX, 23 + liftY, 8, 1);
    }

    // 3. Bright white-cyan sea-foam crest highlights
    ctx.fillStyle = UNIFIED_OCEAN_FOAM;
    if (f === 0) {
      ctx.fillRect(11 + shiftX, 14 + liftY, 2, 1);
      ctx.fillRect(18 + shiftX, 14 + liftY, 2, 1);
    } else if (f === 1) {
      ctx.fillRect(9 + shiftX, 13 + liftY, 4, 1);
      ctx.fillRect(18 + shiftX, 13 + liftY, 4, 1);
    } else if (f === 2) {
      ctx.fillRect(8 + shiftX, 12 + liftY, 5, 2);
      ctx.fillRect(17 + shiftX, 12 + liftY, 5, 2);
      ctx.fillRect(14 + shiftX, 13 + liftY, 2, 1);
      ctx.fillRect(12 + shiftX, 22 + liftY, 4, 1);
    } else {
      ctx.fillRect(10 + shiftX, 14 + liftY, 3, 1);
      ctx.fillRect(19 + shiftX, 14 + liftY, 2, 1);
    }

    frames.push(canvas);
  }

  cachedWaveFrames = frames;
  return frames;
}

/**
 * Determines whether a water cell (gx, gy) should currently show a wave tile,
 * and returns its animation frame (0..3) and smooth fade alpha.
 *
 * Uses a deterministic spatial hash so waves appear sparsely (never cluttered)
 * and periodically crest & vanish across the sea.
 */
export function getOceanWaveState(
  gx: number,
  gy: number,
  timeMs: number,
): { frame: number; alpha: number } | null {
  // Enforce a 2x2 spacing grid so wave tiles never clump side-by-side
  if (((gx & 1) !== 0) || ((gy & 1) !== 0)) return null;

  const hash = (((gx * 73856093) ^ (gy * 19349663) ^ ((gx + gy) * 83492791)) >>> 0);
  // Show waves on ~28% of 2x2 macro cells (~7% of all water tiles at any location)
  if ((hash % 100) >= 28) return null;

  // Each wave cell has its own calm-to-crest cycle (4.2s ~ 6.0s)
  const period = 4200 + (hash % 1800);
  const phaseOffset = (hash >>> 7) % period;
  const cycleT = ((timeMs + phaseOffset) % period) / period;

  // Active wave window: 0.0 -> 0.44 of the cycle (~2.0s visible, ~2.8s calm)
  const activeSpan = 0.44;
  if (cycleT > activeSpan) return null;

  const progress = cycleT / activeSpan; // 0..1
  const frame = Math.min(3, Math.floor(progress * 4));

  // Smooth fade-in and fade-out envelope so waves appear and dissolve naturally
  let alpha = 0.92;
  if (progress < 0.2) {
    alpha = (progress / 0.2) * 0.92;
  } else if (progress > 0.78) {
    alpha = ((1 - progress) / 0.22) * 0.92;
  }

  if (alpha <= 0.02) return null;
  return { frame, alpha };
}

/**
 * Deterministic wave tile coordinates for the SVG World Map overlay
 * (placed outside continent bounding boxes over open ocean).
 */
export interface WorldMapWaveSpot {
  x: number;
  y: number;
  delaySec: number;
  durationSec: number;
}

export function buildWorldMapWaveSpots(
  mapWidth: number,
  mapHeight: number,
  regions: Array<{ x: number; y: number; w: number; h: number }>,
): WorldMapWaveSpot[] {
  const spots: WorldMapWaveSpot[] = [];
  const stepX = 14;
  const stepY = 11;

  for (let y = 6; y < mapHeight - 5; y += stepY) {
    for (let x = 6; x < mapWidth - 6; x += stepX) {
      const jitterX = ((x * 31 + y * 17) % 7) - 3;
      const jitterY = ((x * 13 + y * 29) % 5) - 2;
      const wx = x + jitterX;
      const wy = y + jitterY;

      // Skip spots inside any continent rectangle (with small coastal padding)
      const insideContinent = regions.some(
        (r) => wx >= r.x - 2 && wx <= r.x + r.w + 2 && wy >= r.y - 2 && wy <= r.y + r.h + 2,
      );
      if (insideContinent) continue;

      const h = ((wx * 73856093) ^ (wy * 19349663)) >>> 0;
      if ((h % 100) >= 68) continue;

      spots.push({
        x: wx,
        y: wy,
        delaySec: Number(((h % 50) * 0.12).toFixed(2)),
        durationSec: Number((4.2 + (h % 18) * 0.1).toFixed(2)),
      });
    }
  }
  return spots;
}
