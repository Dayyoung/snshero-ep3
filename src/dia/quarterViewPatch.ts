import { ensureLandmarkAssetsLoaded, ensureQuestSpriteSheets, ensureWorldRaidAssetsLoaded, ensureVehicleAssetsLoaded } from '../quest/assets';
import { getItemSpriteName } from '../quest/gameData';
import { drawSoftContactShadow } from '../quest/softShadow';
import {
  ELWIN_HUB_DECOR_TREES,
  ELWIN_HUB_FACILITIES,
  ELWIN_HUB_SIZE,
  LIBRARY_INTERIOR_SIZE,
  LIBRARY_LIBRARIANS,
  TAVERN_INTERIOR_SIZE,
  TAVERN_NPCS,
  getElwinHubTileKind,
} from '../quest/elwinHubData';
import { BrowserQuestEngine } from '../quest/engine';
import {
  getDiaClassAnimSheetImage,
  getDiaCombatSpriteImage,
  getDiaSummonSheetImage,
  renderDiaFieldHeroPresence,
} from './diaArenaSkillsBridge';
import { DIA_CLASS_ANIM_META, DIA_SUMMON_SHEET_FRAME_COUNT } from './diaSkillSpriteMap';
import { getActiveDiaShapeshiftForm, getDiaRpgState, tickDiaShapeshiftState } from './diaRpgState';
import { getDiaUiVfxImage } from './diaUiVfxAssets';
import { isDiaQuarterViewEnabled } from './diaViewMode';
import {
  getDiaZeldaAssetsVersion,
  getDiaZeldaPropImage,
  getDiaZeldaTilePattern,
  getDiaZeldaVfxImage,
  preloadDiaZeldaWorldAssets,
  type DiaZeldaTileKey,
} from './diaZeldaWorldAssets';
import { drawKadanSkinOverlay } from '../quest/kadanSkinRenderer';
import { WORLD_RAID_BOSS_DEFS } from '../quest/worldRaidBoss';
import {
  UNIFIED_OCEAN_COLOR,
  UNIFIED_OCEAN_FOAM,
  UNIFIED_OCEAN_WAVE_MID,
  getOceanWaveState,
  getOceanWaveTileFrames,
} from '../quest/oceanTheme';
import { WORLD_VEHICLE_SPOTS, getTimeOfDayLighting, isWaterTile } from '../quest/openWorldData';
import {
  computeIsoSkyVisibility,
  drawAirWildlife3D,
  drawSkyCelestialBody,
  drawSkyHorizonBackdrop,
  updateAndCollectLivingWorld3D,
} from './diaLivingWorldWildlife';
import { TOWN_DISTRICT_DEFS, isDistrictRewardReady, loadTownState, type TownDistrictId } from '../quest/townManagement';
import type { VehicleKind } from '../quest/types';

const TILE_SIZE = 16;
const CAMPFIRE_TILE_ID = 241;

let diaCampfireImg: HTMLImageElement | null = null;
let diaSiegeCastleImg: HTMLImageElement | null = null;
let diaWhimsyPortalImg: HTMLImageElement | null = null;
const xmasPropImgCache = new Map<string, HTMLImageElement>();
const shipDockAnchorCache = new Map<string, { dockX: number; dockY: number; shipX: number; shipY: number }>();

type XmasPropKey = 'xmas_tree' | 'xmas_wreath' | 'xmas_gifts' | 'xmas_fireplace';

function getXmasPropImg(key: XmasPropKey): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = xmasPropImgCache.get(key);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = `/quest-assets/buildings/${key}.webp`;
    xmasPropImgCache.set(key, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function preloadDiaXmasAssets(timeoutMs = 3500): Promise<void> {
  if (typeof Image === 'undefined') return Promise.resolve();
  const keys: XmasPropKey[] = ['xmas_tree', 'xmas_gifts'];
  return Promise.all(
    keys.map(
      (key) =>
        new Promise<void>((resolve) => {
          const existing = xmasPropImgCache.get(key);
          if (existing && existing.complete && existing.naturalWidth > 0) {
            resolve();
            return;
          }
          const img = existing || new Image();
          img.decoding = 'async';
          let settled = false;
          const done = () => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timer);
            resolve();
          };
          const timer = window.setTimeout(done, timeoutMs);
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          if (!existing) {
            img.src = `/quest-assets/buildings/${key}.webp`;
            xmasPropImgCache.set(key, img);
          }
        }),
    ),
  ).then(() => undefined);
}

function drawXmasTreeWithGlow(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  tilePx: number,
  now: number,
  scaleMult = 1.0,
): void {
  const treeImg = getXmasPropImg('xmas_tree');
  const tw = 3.2 * tilePx * scaleMult;
  const th = tw;
  ctx.save();
  // Subtle feathered contact shadow + warm festive golden floor aura
  drawSoftContactShadow(ctx, sx, sy + tilePx * 0.14, tw * 0.36, tw * 0.12, 0.62);
  const auraGrad = ctx.createRadialGradient(sx, sy - th * 0.38, tw * 0.06, sx, sy - th * 0.38, tw * 0.62);
  auraGrad.addColorStop(0, 'rgba(253, 224, 71, 0.34)');
  auraGrad.addColorStop(0.6, 'rgba(249, 115, 22, 0.12)');
  auraGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = auraGrad;
  ctx.beginPath();
  ctx.arc(sx, sy - th * 0.38, tw * 0.62, 0, Math.PI * 2);
  ctx.fill();
  if (treeImg) {
    ctx.drawImage(treeImg, sx - tw * 0.5, sy - th * 0.88, tw, th);
  }
  // Twinkling colored fairy sparks on tree branches
  const bulbCols = ['#fde047', '#ef4444', '#38bdf8', '#4ade80'];
  for (let b = 0; b < 6; b++) {
    const pulse = Math.max(0, Math.sin(now * 0.005 + b * 1.4));
    if (pulse < 0.25) continue;
    const ox = sx + Math.sin(b * 2.3) * tw * 0.22;
    const oy = sy - th * (0.24 + (b % 4) * 0.14);
    ctx.globalAlpha = pulse * 0.85;
    ctx.fillStyle = bulbCols[b % bulbCols.length];
    ctx.beginPath();
    ctx.arc(ox, oy, Math.max(1.8, tw * 0.025), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function getDiaCampfireImg(): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (!diaCampfireImg) {
    const img = new Image();
    img.decoding = 'async';
    img.src = '/dia-assets/campfire.png';
    diaCampfireImg = img;
  }
  return diaCampfireImg.complete && diaCampfireImg.naturalWidth > 0 ? diaCampfireImg : null;
}

function getDiaSiegeCastleImg(engine: any): HTMLImageElement | null {
  if (engine.siegeCastleImg && engine.siegeCastleImg.complete && engine.siegeCastleImg.naturalWidth > 0) {
    return engine.siegeCastleImg;
  }
  if (typeof Image === 'undefined') return null;
  if (!diaSiegeCastleImg) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      engine.siegeCastleImg = img;
      engine.siegeCastleImgLoaded = true;
    };
    img.src = '/quest-assets/buildings/siege_castle.webp';
    diaSiegeCastleImg = img;
    if (!engine.siegeCastleImg) engine.siegeCastleImg = img;
  }
  return diaSiegeCastleImg.complete && diaSiegeCastleImg.naturalWidth > 0 ? diaSiegeCastleImg : null;
}

function getDiaWhimsyPortalImg(engine: any): HTMLImageElement | null {
  const nb3 = getDiaUiVfxImage('vfx_whimsy_portal');
  if (nb3) return nb3;
  const cached = engine.assets?.images?.get('arena-whimsy-portal') || engine.whimsyPortalImg;
  if (cached && cached.complete && cached.naturalWidth > 0) return cached;
  if (typeof Image === 'undefined') return null;
  if (!diaWhimsyPortalImg) {
    const img = new Image();
    img.decoding = 'async';
    img.src = '/quest-assets/arena/whimsy_portal.webp';
    diaWhimsyPortalImg = img;
  }
  return diaWhimsyPortalImg.complete && diaWhimsyPortalImg.naturalWidth > 0 ? diaWhimsyPortalImg : null;
}

function getShipDockRenderAnchor(
  world: any,
  spot: (typeof WORLD_VEHICLE_SPOTS)[number],
): { dockX: number; dockY: number; shipX: number; shipY: number } {
  const cached = shipDockAnchorCache.get(spot.id);
  if (cached) return cached;
  const w: number = world?.width || 0;
  const h: number = world?.height || 0;
  if (!world || !w || !h) {
    return { dockX: spot.x + 0.5, dockY: spot.y + 0.5, shipX: spot.x + 1.1, shipY: spot.y + 1.1 };
  }

  let waterX = spot.x;
  let waterY = spot.y;
  if (!isWaterTile(world, spot.x, spot.y)) {
    let found = false;
    for (let r = 1; r <= 12 && !found; r++) {
      for (let dy = -r; dy <= r && !found; dy++) {
        for (let dx = -r; dx <= r && !found; dx++) {
          if (Math.abs(dx) + Math.abs(dy) !== r) continue;
          const nx = spot.x + dx;
          const ny = spot.y + dy;
          if (isWaterTile(world, nx, ny)) {
            waterX = nx;
            waterY = ny;
            found = true;
          }
        }
      }
    }
  }

  const dirX = Math.sign(waterX - spot.x);
  const dirY = Math.sign(waterY - spot.y);
  const dockX = waterX - dirX * 0.45 + 0.5;
  const dockY = waterY - dirY * 0.45 + 0.5;
  const shipX = waterX + (dirX === 0 && dirY === 0 ? 0.45 : dirX * 0.55) + 0.5;
  const shipY = waterY + (dirX === 0 && dirY === 0 ? 0.45 : dirY * 0.55) + 0.5;
  const result = { dockX, dockY, shipX, shipY };
  if (shipDockAnchorCache.size > 128) shipDockAnchorCache.clear();
  shipDockAnchorCache.set(spot.id, result);
  return result;
}

interface ActorFacingState {
  prevX: number;
  prevY: number;
  facingLeft: boolean;
}

interface IsoCameraState {
  camTx: number;
  camTy: number;
  lastWorldMode: string;
  initialized: boolean;
  lastFrameAt: number;
  facing: Map<string, ActorFacingState>;
  dustPuffs: Array<{ x: number; y: number; life: number; maxLife: number; size: number }>;
  lastDustAt: number;
  prevPlayerTx: number;
  prevPlayerTy: number;
  hasPrevPlayerPos: boolean;
  lastDashAtSeen: number;
  lastDashGhostAt: number;
  dashGhosts: Array<{
    tx: number;
    ty: number;
    facingLeft: boolean;
    createdAt: number;
    durationMs: number;
    stepFrac: number;
  }>;
  lastRainLightningAt: number;
  standingCacheKey: string;
  cachedStandingClusters: Array<{ bx0: number; bx1: number; by0: number; by1: number; tiles: StandingTileEntry[] }>;
  cachedFlatOverlays: StandingTileEntry[];
  groundCacheCanvas: HTMLCanvasElement | null;
  groundCacheCtx: CanvasRenderingContext2D | null;
  groundCacheCamTx: number;
  groundCacheCamTy: number;
  groundCacheZoom: number;
  groundCacheDpr: number;
  groundCacheVw: number;
  groundCacheVh: number;
  groundCachePad: number;
  groundCacheTilesheetW: number;
  groundCacheZeldaVer: number;
  groundCacheWorldMode: string;
  groundCacheWorld: any;
  groundCacheValid: boolean;
  cachedWaterCells: Array<{ gx: number; gy: number; cellIdx: number }>;
  cachedAnimatedGround: StandingTileEntry[];
  cachedAnimPalace: Array<{ gx: number; gy: number; kind: string }>;
  cachedWallBlocks: Array<{ gx: number; gy: number; kind: 'caveWall' | 'citadelWall' }>;
  cachedCampfires: Array<{ gx: number; gy: number }>;
  clusterSpriteCache: Map<string, HTMLCanvasElement>;
}

type OpenWorldLightStampKind = 'warm' | 'arcane' | 'gold_cyan';
const openWorldLightStampCache = new Map<OpenWorldLightStampKind, HTMLCanvasElement>();
let openWorldVignetteCanvas: HTMLCanvasElement | null = null;

function getOpenWorldLightStamp(kind: OpenWorldLightStampKind): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = openWorldLightStampCache.get(kind);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  if (!g) return null;
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  if (kind === 'warm') {
    grad.addColorStop(0, 'rgba(255, 232, 162, 1)');
    grad.addColorStop(0.38, 'rgba(251, 168, 72, 0.50)');
    grad.addColorStop(0.72, 'rgba(234, 88, 12, 0.16)');
    grad.addColorStop(1, 'rgba(234, 88, 12, 0)');
  } else if (kind === 'arcane') {
    grad.addColorStop(0, 'rgba(186, 230, 253, 0.95)');
    grad.addColorStop(0.45, 'rgba(56, 189, 248, 0.36)');
    grad.addColorStop(1, 'rgba(14, 165, 233, 0)');
  } else {
    // 'gold_cyan' dash afterimage energy aura
    grad.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
    grad.addColorStop(0.42, 'rgba(56, 189, 248, 0.46)');
    grad.addColorStop(1, 'rgba(14, 165, 233, 0)');
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  openWorldLightStampCache.set(kind, c);
  return c;
}

function getOpenWorldVignetteCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (openWorldVignetteCanvas) return openWorldVignetteCanvas;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  if (!g) return null;
  const grad = g.createRadialGradient(128, 128, 56, 128, 128, 178);
  grad.addColorStop(0, 'rgba(6, 9, 16, 0)');
  grad.addColorStop(0.54, 'rgba(6, 9, 16, 0)');
  grad.addColorStop(0.82, 'rgba(6, 9, 16, 0.22)');
  grad.addColorStop(1, 'rgba(6, 9, 16, 0.52)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  openWorldVignetteCanvas = c;
  return c;
}

interface IsoProjection {
  camTx: number;
  camTy: number;
  viewCenterX: number;
  viewCenterY: number;
  isoW: number;
  isoH: number;
  halfW: number;
  halfH: number;
  tilePx: number;
  zoom: number;
  worldToScreen: (tx: number, ty: number) => { sx: number; sy: number };
  screenToWorld: (sx: number, sy: number) => { tx: number; ty: number };
}

interface StandingTileEntry {
  gx: number;
  gy: number;
  tid: number;
}

const cameraStates = new WeakMap<object, IsoCameraState>();
let installed = false;

function getIsoState(engine: any): IsoCameraState {
  let state = cameraStates.get(engine);
  if (!state) {
    state = {
      camTx: (engine.player?.x ?? 0) / TILE_SIZE + 0.5,
      camTy: (engine.player?.y ?? 0) / TILE_SIZE + 0.5,
      lastWorldMode: engine.worldMode || 'field',
      initialized: false,
      lastFrameAt: performance.now(),
      facing: new Map<string, ActorFacingState>(),
      dustPuffs: [],
      lastDustAt: 0,
      prevPlayerTx: (engine.player?.x ?? 0) / TILE_SIZE + 0.5,
      prevPlayerTy: (engine.player?.y ?? 0) / TILE_SIZE + 0.5,
      hasPrevPlayerPos: false,
      lastDashAtSeen: Number(engine.lastDashAt) || 0,
      lastDashGhostAt: 0,
      dashGhosts: [],
      lastRainLightningAt: 0,
      standingCacheKey: '',
      cachedStandingClusters: [],
      cachedFlatOverlays: [],
      groundCacheCanvas: null,
      groundCacheCtx: null,
      groundCacheCamTx: 0,
      groundCacheCamTy: 0,
      groundCacheZoom: 0,
      groundCacheDpr: 0,
      groundCacheVw: 0,
      groundCacheVh: 0,
      groundCachePad: 0,
      groundCacheTilesheetW: 0,
      groundCacheZeldaVer: -1,
      groundCacheWorldMode: '',
      groundCacheWorld: null,
      groundCacheValid: false,
      cachedWaterCells: [],
      cachedAnimatedGround: [],
      cachedAnimPalace: [],
      cachedWallBlocks: [],
      cachedCampfires: [],
      clusterSpriteCache: new Map<string, HTMLCanvasElement>(),
    };
    cameraStates.set(engine, state);
  }
  return state;
}

function makeProjection(engine: any, state: IsoCameraState): IsoProjection {
  const zoom = Math.max(0.75, Math.min(3.5, Number(engine.zoom) || 2));
  const tilePx = TILE_SIZE * zoom;
  const isoW = Math.round(tilePx * 1.48);
  const isoH = Math.round(isoW * 0.5);
  const halfW = isoW * 0.5;
  const halfH = isoH * 0.5;
  let shakeOffX = 0;
  let shakeOffY = 0;
  if (!engine.reducedMotion?.matches) {
    if (engine.fieldShakeTime > 0 && engine.fieldShakeDuration > 0) {
      const ratio = engine.fieldShakeTime / engine.fieldShakeDuration;
      const amp = engine.fieldShakeIntensity * ratio * ratio;
      shakeOffX += (Math.random() * 2 - 1) * amp;
      shakeOffY += (Math.random() * 2 - 1) * amp;
    }
    if (engine.fieldCamKickX || engine.fieldCamKickY) {
      shakeOffX += engine.fieldCamKickX || 0;
      shakeOffY += engine.fieldCamKickY || 0;
    }
  }
  const viewCenterX = (engine.viewportW || 800) * 0.5 + shakeOffX;
  const viewCenterY = (engine.viewportH || 600) * 0.52 + shakeOffY;
  const { camTx, camTy } = state;

  return {
    camTx,
    camTy,
    viewCenterX,
    viewCenterY,
    isoW,
    isoH,
    halfW,
    halfH,
    tilePx,
    zoom,
    worldToScreen(tx: number, ty: number) {
      const dx = tx - camTx;
      const dy = ty - camTy;
      return {
        sx: viewCenterX + (dx - dy) * halfW,
        sy: viewCenterY + (dx + dy) * halfH,
      };
    },
    screenToWorld(sx: number, sy: number) {
      const ox = (sx - viewCenterX) / halfW;
      const oy = (sy - viewCenterY) / halfH;
      return {
        tx: camTx + (ox + oy) * 0.5,
        ty: camTy + (oy - ox) * 0.5,
      };
    },
  };
}

function updateActorFacingLeft(
  state: IsoCameraState,
  actorId: string,
  x: number,
  y: number,
  orientation: string | undefined,
  animState?: string,
): boolean {
  const isLeftOrDown = orientation === 'left' || orientation === 'down';
  let rec = state.facing.get(actorId);
  if (!rec) {
    rec = {
      prevX: x,
      prevY: y,
      facingLeft: isLeftOrDown,
    };
    state.facing.set(actorId, rec);
    return rec.facingLeft;
  }
  const dx = x - rec.prevX;
  const dy = y - rec.prevY;
  const dist = Math.hypot(dx, dy);
  if (dist > 0.04) {
    if (dist < 240) {
      const svx = dx - dy;
      if (Math.abs(svx) > 0.03) {
        rec.facingLeft = svx < 0;
      } else if (dx + dy > 0.04 && isLeftOrDown) {
        // Pure downward isometric movement defaults left-facing cleanly
        rec.facingLeft = true;
      }
    } else {
      rec.facingLeft = isLeftOrDown;
    }
    rec.prevX = x;
    rec.prevY = y;
  } else if (animState === 'atk') {
    if (orientation === 'left' || orientation === 'down') rec.facingLeft = true;
    else if (orientation === 'right' || orientation === 'up') rec.facingLeft = false;
  }
  return rec.facingLeft;
}

function drawGroundedBuildingShadow(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  bw: number,
  bh: number,
  _tintColor = 'rgba(15, 23, 42, 0.20)',
): void {
  const groundY = sy - bh * 0.08;
  const rx = bw * 0.43;
  const ry = Math.max(6, bh * 0.115);
  drawSoftContactShadow(ctx, sx, groundY, rx, ry, 0.78);
}

function drawIsoDiamondOutline(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  halfW: number,
  halfH: number,
  strokeStyle: string,
  fillStyle?: string,
  lineWidth = 2,
): void {
  ctx.beginPath();
  ctx.moveTo(sx, sy - halfH);
  ctx.lineTo(sx + halfW, sy);
  ctx.lineTo(sx, sy + halfH);
  ctx.lineTo(sx - halfW, sy);
  ctx.closePath();
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

/**
 * Draws a 3D extruded isometric wall/cliff block rising vertically above tile (sx, sy)
 * with subtle top highlight and shaded left/right stone faces.
 */
function drawIsoWallBlock(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  halfW: number,
  halfH: number,
  wallH: number,
  topCol: string,
  leftCol: string,
  rightCol: string,
  rimCol = 'rgba(255, 255, 255, 0.12)',
): void {
  // Left face
  ctx.fillStyle = leftCol;
  ctx.beginPath();
  ctx.moveTo(sx - halfW, sy - wallH);
  ctx.lineTo(sx, sy + halfH - wallH);
  ctx.lineTo(sx, sy + halfH);
  ctx.lineTo(sx - halfW, sy);
  ctx.closePath();
  ctx.fill();

  // Right face (darker shadow side)
  ctx.fillStyle = rightCol;
  ctx.beginPath();
  ctx.moveTo(sx + halfW, sy - wallH);
  ctx.lineTo(sx, sy + halfH - wallH);
  ctx.lineTo(sx, sy + halfH);
  ctx.lineTo(sx + halfW, sy);
  ctx.closePath();
  ctx.fill();

  // Top diamond cap
  ctx.fillStyle = topCol;
  ctx.beginPath();
  ctx.moveTo(sx, sy - halfH - wallH);
  ctx.lineTo(sx + halfW, sy - wallH);
  ctx.lineTo(sx, sy + halfH - wallH);
  ctx.lineTo(sx - halfW, sy - wallH);
  ctx.closePath();
  ctx.fill();

  // Crisp top edge bevel
  ctx.strokeStyle = rimCol;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sx - halfW, sy - wallH);
  ctx.lineTo(sx, sy - halfH - wallH);
  ctx.lineTo(sx + halfW, sy - wallH);
  ctx.stroke();
}

/**
 * Checks whether two orthogonally adjacent map tiles come from adjacent cells in the tilesheet
 * (same row +/-1 for horizontal neighbors, same column +/-tilesetCols for vertical neighbors).
 */
function isTilesheetContinuous(
  aTid: number,
  bTid: number,
  dx: number,
  dy: number,
  tilesetCols: number,
): boolean {
  const aIdx = aTid - 1;
  const bIdx = bTid - 1;
  if (aIdx < 0 || bIdx < 0) return false;
  const aCol = aIdx % tilesetCols;
  const aRow = Math.floor(aIdx / tilesetCols);
  const bCol = bIdx % tilesetCols;
  const bRow = Math.floor(bIdx / tilesetCols);
  return bCol - aCol === dx && bRow - aRow === dy;
}

function areCellsTilesheetContinuous(
  aEntries: StandingTileEntry[],
  bEntries: StandingTileEntry[],
  dx: number,
  dy: number,
  tilesetCols: number,
): boolean {
  for (let i = 0; i < aEntries.length; i++) {
    for (let j = 0; j < bEntries.length; j++) {
      if (isTilesheetContinuous(aEntries[i].tid, bEntries[j].tid, dx, dy, tilesetCols)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Groups standing tilemap objects (trees, 7x9 houses, rocks, tents, fences, pillars) into cohesive
 * upright 2.5D clusters using tilesheet continuity (+/-1, +/-tilesetCols) plus embedded doorway
 * absorption, up to 12x12 so houses never slice while separate adjacent rocks stay crisp.
 */
function clusterStandingTiles(
  cellMap: Map<string, StandingTileEntry[]>,
  tilesetCols: number,
): Array<{ bx0: number; bx1: number; by0: number; by1: number; tiles: StandingTileEntry[] }> {
  const visited = new Set<string>();
  const clusters: Array<{ bx0: number; bx1: number; by0: number; by1: number; tiles: StandingTileEntry[] }> = [];
  const dirs: ReadonlyArray<[number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  const MAX_SPAN = 12;

  for (const [startKey, startEntries] of cellMap.entries()) {
    if (visited.has(startKey)) continue;
    visited.add(startKey);
    const seed = startEntries[0];
    let bx0 = seed.gx;
    let bx1 = seed.gx;
    let by0 = seed.gy;
    let by1 = seed.gy;
    const tiles: StandingTileEntry[] = [...startEntries];
    const clusterKeys = new Set<string>([startKey]);
    const queue: Array<[number, number]> = [[seed.gx, seed.gy]];

    const expandContinuous = () => {
      while (queue.length > 0) {
        const [cx, cy] = queue.shift()!;
        const cEntries = cellMap.get(`${cx},${cy}`)!;
        for (const [dx, dy] of dirs) {
          const nx = cx + dx;
          const ny = cy + dy;
          const nKey = `${nx},${ny}`;
          if (visited.has(nKey)) continue;
          const nEntries = cellMap.get(nKey);
          if (!nEntries) continue;
          if (!areCellsTilesheetContinuous(cEntries, nEntries, dx, dy, tilesetCols)) continue;

          const nextBx0 = Math.min(bx0, nx);
          const nextBx1 = Math.max(bx1, nx);
          const nextBy0 = Math.min(by0, ny);
          const nextBy1 = Math.max(by1, ny);
          if (nextBx1 - nextBx0 >= MAX_SPAN || nextBy1 - nextBy0 >= MAX_SPAN) continue;

          visited.add(nKey);
          clusterKeys.add(nKey);
          bx0 = nextBx0;
          bx1 = nextBx1;
          by0 = nextBy0;
          by1 = nextBy1;
          for (let i = 0; i < nEntries.length; i++) tiles.push(nEntries[i]);
          queue.push([nx, ny]);
        }
      }
    };

    expandContinuous();

    // Phase 2: absorb embedded components (e.g., house doorways surrounded on >=2 sides by house walls)
    let absorbed = true;
    while (absorbed) {
      absorbed = false;
      const candidateCounts = new Map<string, number>();
      for (const ck of clusterKeys) {
        const sep = ck.indexOf(',');
        const cx = Number(ck.slice(0, sep));
        const cy = Number(ck.slice(sep + 1));
        for (const [dx, dy] of dirs) {
          const nx = cx + dx;
          const ny = cy + dy;
          const nKey = `${nx},${ny}`;
          if (visited.has(nKey) || !cellMap.has(nKey)) continue;
          candidateCounts.set(nKey, (candidateCounts.get(nKey) || 0) + 1);
        }
      }
      for (const [nKey, count] of candidateCounts.entries()) {
        if (count < 2 || visited.has(nKey)) continue;
        const nEntries = cellMap.get(nKey)!;
        const nx = nEntries[0].gx;
        const ny = nEntries[0].gy;
        const nextBx0 = Math.min(bx0, nx);
        const nextBx1 = Math.max(bx1, nx);
        const nextBy0 = Math.min(by0, ny);
        const nextBy1 = Math.max(by1, ny);
        if (nextBx1 - nextBx0 >= MAX_SPAN || nextBy1 - nextBy0 >= MAX_SPAN) continue;

        visited.add(nKey);
        clusterKeys.add(nKey);
        bx0 = nextBx0;
        bx1 = nextBx1;
        by0 = nextBy0;
        by1 = nextBy1;
        for (let i = 0; i < nEntries.length; i++) tiles.push(nEntries[i]);
        queue.push([nx, ny]);
        absorbed = true;
      }
      if (absorbed) expandContinuous();
    }

    clusters.push({ bx0, bx1, by0, by1, tiles });
  }

  return clusters;
}

const nameplateWidthCache = new Map<string, number>();
// Per-frame screen-space nameplate boxes to vertically de-stack overlapping NPC/mob labels
const nameplatePlacedRects: Array<{ l: number; r: number; t: number; b: number }> = [];
type DeferredNameplateCall = {
  ctx: CanvasRenderingContext2D;
  sx: number;
  topY: number;
  text: string;
  color: string;
  borderColor: string;
  zoom: number;
  hp?: number;
  maxHp?: number;
  showHpBar: boolean;
  phaseThreshold?: number;
};
let deferNameplates = false;
const deferredNameplateQueue: DeferredNameplateCall[] = [];

function flushDeferredNameplates(): void {
  deferNameplates = false;
  if (deferredNameplateQueue.length === 0) return;
  for (let i = 0; i < deferredNameplateQueue.length; i++) {
    const c = deferredNameplateQueue[i];
    drawNameplateAndHp(
      c.ctx,
      c.sx,
      c.topY,
      c.text,
      c.color,
      c.borderColor,
      c.zoom,
      c.hp,
      c.maxHp,
      c.showHpBar,
      c.phaseThreshold,
    );
  }
  deferredNameplateQueue.length = 0;
}

function drawNameplateAndHp(
  ctx: CanvasRenderingContext2D,
  sx: number,
  topY: number,
  text: string,
  color: string,
  borderColor: string,
  zoom: number,
  hp?: number,
  maxHp?: number,
  showHpBar = false,
  phaseThreshold?: number,
): void {
  if (deferNameplates) {
    deferredNameplateQueue.push({
      ctx,
      sx,
      topY,
      text,
      color,
      borderColor,
      zoom,
      hp,
      maxHp,
      showHpBar,
      phaseThreshold,
    });
    return;
  }
  let y = topY;
  if (showHpBar && typeof hp === 'number' && typeof maxHp === 'number' && maxHp > 0) {
    const isBossBar = typeof phaseThreshold === 'number' && phaseThreshold > 0 && phaseThreshold < 1;
    const bw = isBossBar ? Math.max(54, Math.round(34 * zoom)) : Math.max(30, Math.round(20 * zoom));
    const bh = isBossBar ? 5.5 : 4;
    const ratio = Math.max(0, Math.min(1, hp / maxHp));
    const bx = sx - bw * 0.5;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
    ctx.fillRect(bx - 1, y, bw + 2, bh + 2);
    ctx.fillStyle = 'rgba(36, 28, 23, 0.88)';
    ctx.fillRect(bx - 1, y - 1, bw + 2, bh + 2);
    if (isBossBar) {
      const barGrad = ctx.createLinearGradient(bx, y, bx + bw, y);
      if (ratio <= phaseThreshold) {
        barGrad.addColorStop(0, '#991b1b');
        barGrad.addColorStop(0.55, '#ef4444');
        barGrad.addColorStop(1, '#f97316');
      } else {
        barGrad.addColorStop(0, '#b91c1c');
        barGrad.addColorStop(1, '#ef4444');
      }
      ctx.fillStyle = barGrad;
    } else {
      ctx.fillStyle = ratio > 0.35 ? '#22c55e' : '#ef4444';
    }
    ctx.fillRect(bx, y, bw * ratio, bh);
    if (bw * ratio > 2) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.fillRect(bx, y, bw * ratio, 1);
    }
    if (isBossBar) {
      const tickX = Math.round(bx + bw * phaseThreshold) + 0.5;
      ctx.fillStyle = 'rgba(250, 247, 240, 0.88)';
      ctx.fillRect(tickX - 0.5, y - 1, 1.4, bh + 2);
    }
    ctx.strokeStyle = isBossBar ? 'rgba(200, 166, 106, 0.72)' : 'rgba(196, 178, 148, 0.34)';
    ctx.lineWidth = isBossBar ? 1 : 0.75;
    ctx.strokeRect(bx - 1, y - 1, bw + 2, bh + 2);
    ctx.restore();
    y -= isBossBar ? 11 : 9;
  }
  if (!text) return;

  const fontSize = Math.max(10, Math.min(13, Math.round(5.4 * zoom)));
  const cacheKey = `${fontSize}:${text}`;
  ctx.save();
  ctx.font = `700 ${fontSize}px ui-monospace, -apple-system, BlinkMacSystemFont, "Noto Sans KR", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let tw = nameplateWidthCache.get(cacheKey);
  if (tw === undefined) {
    tw = ctx.measureText(text).width;
    if (nameplateWidthCache.size > 512) nameplateWidthCache.clear();
    nameplateWidthCache.set(cacheKey, tw);
  }
  const padX = 7;
  const pillW = tw + padX * 2;
  const pillH = fontSize + 6;
  const cssW = ctx.canvas ? ctx.canvas.clientWidth || ctx.canvas.width : 0;
  const cssH = ctx.canvas ? ctx.canvas.clientHeight || ctx.canvas.height : 0;
  // Cull nameplates belonging to offscreen buildings/NPCs or tucked directly behind the top HUD bar
  if (cssW > 0 && (sx < -12 || sx > cssW + 12)) {
    ctx.restore();
    return;
  }
  const topSafeY = cssW > 0 && cssW < 640 ? 64 : 46;
  if (cssH > 0 && (y < topSafeY || y > cssH + 32)) {
    ctx.restore();
    return;
  }
  const clampedX =
    cssW > pillW + 12 ? Math.max(6 + pillW * 0.5, Math.min(cssW - 6 - pillW * 0.5, sx)) : sx;

  // Gently bump colliding nameplates upward so dense village/spawn clusters never overlap text
  const left = clampedX - pillW * 0.5;
  const right = clampedX + pillW * 0.5;
  let drawY = y;
  for (let bump = 0; bump < 5; bump++) {
    const top = drawY - pillH * 0.5;
    const bottom = drawY + pillH * 0.5;
    const hit = nameplatePlacedRects.some(
      (rc) => left < rc.r + 6 && right > rc.l - 6 && top < rc.b + 2 && bottom > rc.t - 2,
    );
    if (!hit) break;
    drawY -= pillH + 3;
  }
  if (drawY >= pillH * 0.5 + 4) {
    nameplatePlacedRects.push({
      l: left,
      r: right,
      t: drawY - pillH * 0.5,
      b: drawY + pillH * 0.5,
    });
  }

  const pillTop = drawY - pillH * 0.5;
  const pillR = 3;

  // Soft grounded drop shadow beneath obsidian pill
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(left + 0.5, pillTop + 1.8, pillW, pillH, pillR);
  } else {
    ctx.rect(left + 0.5, pillTop + 1.8, pillW, pillH);
  }
  ctx.fill();

  // Sleek translucent dark-obsidian horizontal gradient backing pill (softly feathered ends)
  const bgGrad = ctx.createLinearGradient(left, pillTop, right, pillTop);
  bgGrad.addColorStop(0, 'rgba(14, 11, 9, 0.42)');
  bgGrad.addColorStop(0.14, 'rgba(14, 11, 9, 0.78)');
  bgGrad.addColorStop(0.86, 'rgba(14, 11, 9, 0.78)');
  bgGrad.addColorStop(1, 'rgba(14, 11, 9, 0.42)');
  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(left, pillTop, pillW, pillH, pillR);
  } else {
    ctx.rect(left, pillTop, pillW, pillH);
  }
  ctx.fill();

  // Subtle 1px metallic hairline outer border + top specular whisper
  ctx.strokeStyle = 'rgba(202, 184, 152, 0.26)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Crisp role color-coded accent underline + slim left indicator bar
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = borderColor;
  ctx.fillRect(left + 3, pillTop + pillH - 1.5, Math.max(4, pillW - 6), 1.5);
  ctx.fillRect(left + 1.5, pillTop + 3, 1.8, Math.max(4, pillH - 6));
  ctx.restore();

  // Razor-readable text with crisp dark micro-outline
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = 'rgba(8, 6, 5, 0.90)';
  ctx.strokeText(text, clampedX + 0.5, drawY + 0.5);
  ctx.fillStyle = color;
  ctx.fillText(text, clampedX + 0.5, drawY + 0.5);
  ctx.restore();
}

function drawSnsheroActorUpright(
  engine: any,
  ctx: CanvasRenderingContext2D,
  actor: any,
  sx: number,
  sy: number,
  tilePx: number,
  zoom: number,
  sceneTime: number,
  now: number,
  facingLeft: boolean,
  ghostAlpha?: number,
): void {
  const isGhost = typeof ghostAlpha === 'number';
  const deathImg = engine.assets?.images?.get('death');
  if (!isGhost && 'isDyingAnim' in actor && actor.isDyingAnim && deathImg) {
    const df = Math.min(5, Math.floor((actor.dyingAnimTimer || 0) / 100));
    const ds = 24 * zoom;
    ctx.drawImage(deathImg, df * 24, 0, 24, 24, sx - ds * 0.5, sy - ds * 0.85, ds, ds);
    return;
  }

  const artId = 'artId' in actor ? actor.artId : undefined;
  const artKey = artId ?? actor.spriteId;
  const img = engine.assets?.images?.get(artKey);
  const sheetImg = engine.assets?.sheets?.get(artKey);
  const smeta = engine.assets?.sheetsMeta?.[artKey];
  if (!sheetImg && artKey && engine.assets) {
    void ensureQuestSpriteSheets(engine.assets, [artKey]);
  }
  if (!img && !sheetImg) return;

  const isBoss = actor.kind === 'mob' && actor.isStageBoss;
  const isElite = actor.kind === 'mob' && actor.isFieldElite;
  const aspect = img && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1;
  const height = tilePx * (isBoss ? 3.0 : isElite ? 2.4 : actor.kind === 'mob' && aspect > 1.15 ? 1.17 : 1.92);
  const width = Math.min(height * aspect, tilePx * (isBoss ? 3.9 : isElite ? 3.3 : 2.55));
  const artH = width / Math.max(0.2, aspect);

  const actorVehicle: VehicleKind =
    actor.kind === 'player'
      ? engine.activeVehicle || 'none'
      : 'vehicle' in actor && actor.vehicle
        ? actor.vehicle
        : 'none';
  const isGliding = actorVehicle === 'paraglider';
  const isMounted = actorVehicle !== 'none';
  const liftPx =
    actor.kind === 'player' && isGliding
      ? (engine.gliderAltitude || 0) * zoom
      : isGliding
        ? 14 * zoom
        : 0;
  const isInvincibleBlink =
    !isGhost && sceneTime > 0 && 'invincibleUntil' in actor && actor.invincibleUntil > now && Math.floor(sceneTime / 90) % 2 === 0;
  const isHitFlashing = !isGhost && 'hitFlashUntil' in actor && actor.hitFlashUntil > now;

  if (isGhost) {
    // Cyan-gold energy halo behind open-world dash afterimage
    if (engine.perfTier !== 'low') {
      const auraStamp = getOpenWorldLightStamp('gold_cyan');
      if (auraStamp) {
        const ar = Math.max(width, artH) * 0.62;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(0.65, ghostAlpha * 1.15);
        ctx.drawImage(auraStamp, sx - ar, sy - liftPx - artH * 0.48 - ar * 0.85, ar * 2, ar * 1.7);
        ctx.restore();
      }
    }
  } else {
    if (engine.player?.targetId === actor.id) {
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(sx, sy + 2, width * 0.45, Math.max(5, tilePx * 0.24), 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const shadowScale = isGliding ? 0.72 : 1;
    drawSoftContactShadow(
      ctx,
      sx,
      sy + 1,
      width * 0.42 * shadowScale,
      Math.max(4, tilePx * 0.16 * shadowScale),
      isGliding ? 0.48 : 0.7,
    );
  }

  ctx.save();
  ctx.translate(sx, sy - liftPx);
  if (isGhost) {
    ctx.globalAlpha = Math.max(0, Math.min(1, ghostAlpha));
    if (engine.perfTier !== 'low') {
      ctx.globalCompositeOperation = 'lighter';
    }
  } else if (isInvincibleBlink) {
    ctx.globalAlpha = 0.75;
  }
  if (facingLeft) ctx.scale(-1, 1);

  const vImg = isMounted ? engine.assets?.images?.get(`veh-${actorVehicle}`) : undefined;
  const vehBob =
    actorVehicle === 'ship'
      ? Math.sin(sceneTime * 0.005) * (1.4 * zoom)
      : isMounted && actor.animState === 'walk'
        ? Math.abs(Math.sin(sceneTime * 0.014)) * (1.6 * zoom)
        : 0;

  if ((actorVehicle === 'horse' || actorVehicle === 'carriage' || actorVehicle === 'ship') && vImg) {
    ctx.imageSmoothingEnabled = true;
    const vw = (actorVehicle === 'ship' ? 3.2 : actorVehicle === 'carriage' ? 3.1 : 2.75) * tilePx;
    const vh = vw * (vImg.naturalHeight / Math.max(1, vImg.naturalWidth));
    ctx.drawImage(vImg, -vw * 0.5, -vh * 0.84 + vehBob, vw, vh);
  }

  if (isHitFlashing) {
    ctx.globalAlpha = Math.min(ctx.globalAlpha, 0.72);
  }

  const riderSeatOffsetY =
    actorVehicle === 'horse'
      ? -tilePx * 0.36 + vehBob
      : actorVehicle === 'carriage'
        ? -tilePx * 0.56 + vehBob
        : actorVehicle === 'ship'
          ? -tilePx * 0.52 + vehBob
          : actorVehicle === 'paraglider'
            ? -tilePx * 0.06
            : 0;

  if (isMounted) {
    ctx.save();
    ctx.translate(0, riderSeatOffsetY);
    if (actorVehicle !== 'paraglider') {
      const clipTop = -artH * 1.45;
      const clipBottom = -artH * (actorVehicle === 'horse' ? 0.28 : 0.34);
      ctx.beginPath();
      ctx.rect(-tilePx * 2.3, clipTop, tilePx * 4.6, Math.max(8, clipBottom - clipTop));
      ctx.clip();
    }
  }

  const playerShapeshiftForm =
    actor.kind === 'player' && !isMounted ? getActiveDiaShapeshiftForm(undefined, now) : 'human';
  const beastKey =
    playerShapeshiftForm === 'werewolf'
      ? 'hero_dru_werewolf'
      : playerShapeshiftForm === 'werebear'
        ? 'hero_dru_werebear'
        : null;
  const beastFieldSheet = beastKey ? getDiaSummonSheetImage(beastKey) : null;
  const beastFieldImg = beastKey && !beastFieldSheet ? getDiaCombatSpriteImage(beastKey) : null;

  const activeDiaClassId =
    actor.kind === 'player' && playerShapeshiftForm === 'human'
      ? getDiaRpgState().profile.classId
      : null;
  const activeDiaClassSheet = activeDiaClassId ? getDiaClassAnimSheetImage(activeDiaClassId) : null;

  if (beastFieldSheet || beastFieldImg) {
    const walk = sceneTime > 0 && actor.animState === 'walk';
    const attacking = actor.animState === 'atk';
    const tSec = sceneTime * 0.001;
    const hop = walk ? Math.abs(Math.sin(tSec * (playerShapeshiftForm === 'werewolf' ? 14 : 10.5))) * tilePx * 0.08 : 0;
    const lunge = attacking ? tilePx * 0.24 : 0;
    const lean = sceneTime > 0 ? (attacking ? 0.12 : walk ? Math.sin(tSec * 12) * 0.035 : 0) : 0;
    const breathScaleY = !walk && !attacking && sceneTime > 0 ? 1 + Math.sin(tSec * 4.2) * 0.024 : 1;
    const beastSize = artH * (playerShapeshiftForm === 'werebear' ? 1.34 : 1.22) * (attacking ? 1.06 : 1);

    const WALK_CYCLE = [1, 0, 2, 0] as const;
    let frameIdx = 0;
    if (attacking) {
      frameIdx = 3;
    } else if (walk) {
      const fps = playerShapeshiftForm === 'werewolf' ? 9.5 : 7.2;
      frameIdx = WALK_CYCLE[Math.floor(tSec * fps) % 4];
    }

    ctx.imageSmoothingEnabled = true;
    ctx.save();
    ctx.strokeStyle =
      playerShapeshiftForm === 'werebear' ? 'rgba(217, 119, 6, 0.72)' : 'rgba(245, 158, 11, 0.72)';
    ctx.lineWidth = Math.max(1.5, zoom * 1.1);
    ctx.beginPath();
    ctx.ellipse(0, 1, beastSize * 0.36, beastSize * 0.15, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.translate(lunge, -hop);
    if (lean) ctx.rotate(lean);
    if (breathScaleY !== 1) {
      ctx.scale(1, breathScaleY);
    }
    if (beastFieldSheet) {
      const fw = Math.floor(beastFieldSheet.naturalWidth / DIA_SUMMON_SHEET_FRAME_COUNT);
      const fh = beastFieldSheet.naturalHeight;
      ctx.drawImage(beastFieldSheet, frameIdx * fw, 0, fw, fh, -beastSize * 0.5, -beastSize * 0.94, beastSize, beastSize);
    } else if (beastFieldImg) {
      ctx.drawImage(beastFieldImg, -beastSize * 0.5, -beastSize * 0.94, beastSize, beastSize);
    }
    if (attacking && sceneTime > 0) {
      const swipeProg = (sceneTime % 240) / 240;
      const slashAlpha = Math.sin(swipeProg * Math.PI) * 0.9;
      ctx.save();
      ctx.globalAlpha = slashAlpha;
      ctx.lineCap = 'round';
      const clawOffsets = [-4 * zoom, 0, 4 * zoom];
      for (let ci = 0; ci < clawOffsets.length; ci++) {
        ctx.strokeStyle = ci === 1 ? '#fef08a' : playerShapeshiftForm === 'werebear' ? '#ea580c' : '#f59e0b';
        ctx.lineWidth = Math.max(1.4, (ci === 1 ? 2.1 : 1.5) * zoom * 0.7);
        ctx.beginPath();
        ctx.arc(beastSize * 0.12, -beastSize * 0.45 + clawOffsets[ci], beastSize * 0.36, -0.75 + swipeProg * 0.45, 0.5 + swipeProg * 0.45);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  } else if (activeDiaClassSheet) {
    const { frameW, frameH, walkRow, actionRow, idleRow, walkFrames, actionFrames, idleFrames } =
      DIA_CLASS_ANIM_META;
    const isWalking = !isMounted && sceneTime > 0 && actor.animState === 'walk';
    const isAtk = !isMounted && sceneTime > 0 && actor.animState === 'atk';
    const tSec = sceneTime * 0.001;
    let row: number = idleRow;
    let col = sceneTime > 0 ? Math.floor(sceneTime / 160) % idleFrames : 0;
    if (isWalking) {
      row = walkRow;
      col = Math.floor(sceneTime / 82) % walkFrames;
    } else if (isAtk) {
      row = actionRow;
      col = Math.floor(sceneTime / 65) % actionFrames;
    }

    const drawSize = artH * (256 / 224);
    const footPad = drawSize * (10 / 256);
    const hopY = isWalking ? -Math.abs(Math.sin((sceneTime / 82) * Math.PI / 3)) * (3.2 * zoom) : 0;
    const recoilX = isHitFlashing ? -2.4 * zoom : 0;
    const lungeX = isAtk ? 3.2 * zoom : 0;
    const sxMot = isAtk ? 1.07 : isWalking ? 1 + Math.cos(tSec * 28) * 0.04 : sceneTime > 0 ? 1 - Math.sin(tSec * 4.2) * 0.015 : 1;
    const syMot = isAtk ? 0.93 : isWalking ? 1 - Math.cos(tSec * 28) * 0.04 : sceneTime > 0 ? 1 + Math.sin(tSec * 4.2) * 0.024 : 1;
    const leanMot = isAtk ? 0.08 : isWalking ? Math.sin(tSec * 14) * 0.035 : 0;

    ctx.save();
    ctx.translate(lungeX + recoilX, hopY);
    if (leanMot) ctx.rotate(leanMot);
    if (sxMot !== 1 || syMot !== 1) ctx.scale(sxMot, syMot);
    ctx.imageSmoothingEnabled = true;
    if (zoom >= 2.2) ctx.imageSmoothingQuality = 'low';
    ctx.drawImage(
      activeDiaClassSheet,
      col * frameW,
      row * frameH,
      frameW,
      frameH,
      -drawSize * 0.5,
      -drawSize + footPad,
      drawSize,
      drawSize,
    );
    ctx.restore();
  } else if (sheetImg && smeta) {
    let col = smeta.idleStart;
    let row = smeta.idleRow;
    if (sceneTime > 0) {
      if (!isMounted && actor.animState === 'walk') {
        row = smeta.walkRow;
        col = (actor.animFrame || 0) % Math.max(1, smeta.walkFrames);
      } else if (actor.animState === 'atk') {
        row = smeta.atkRow;
        col = smeta.atkStart + ((actor.animFrame || 0) % Math.max(1, smeta.atkFrames));
      } else {
        row = smeta.idleRow;
        col = smeta.idleStart + ((actor.animFrame || 0) % Math.max(1, smeta.idleFrames));
      }
    }
    const drawSize = artH * (256 / 232);
    const footPad = drawSize * (8 / 256);
    const tSec = sceneTime * 0.001;
    const seedOff = ((actor.id ? String(actor.id).charCodeAt(0) : 7) % 13) * 0.53;
    const isWalking = !isMounted && sceneTime > 0 && actor.animState === 'walk';
    const isAtk = !isMounted && sceneTime > 0 && actor.animState === 'atk';
    const hopY = isWalking ? -Math.abs(Math.sin(tSec * 14 + seedOff)) * (2.8 * zoom) : 0;
    const recoilX = isHitFlashing ? -2.4 * zoom : 0;
    const lungeX = isAtk ? 3.2 * zoom : 0;
    const sxMot = isAtk ? 1.08 : isWalking ? 1 + Math.cos(tSec * 28 + seedOff) * 0.042 : sceneTime > 0 ? 1 - Math.sin(tSec * 4.2 + seedOff) * 0.016 : 1;
    const syMot = isAtk ? 0.93 : isWalking ? 1 - Math.cos(tSec * 28 + seedOff) * 0.042 : sceneTime > 0 ? 1 + Math.sin(tSec * 4.2 + seedOff) * 0.026 : 1;
    const leanMot = isAtk ? 0.08 : isWalking ? Math.sin(tSec * 14 + seedOff) * 0.04 : 0;

    ctx.save();
    ctx.translate(lungeX + recoilX, hopY);
    if (leanMot) ctx.rotate(leanMot);
    if (sxMot !== 1 || syMot !== 1) ctx.scale(sxMot, syMot);
    ctx.imageSmoothingEnabled = true;
    if (zoom >= 2.2) ctx.imageSmoothingQuality = 'low';
    ctx.drawImage(
      sheetImg,
      col * smeta.frameW,
      row * smeta.frameH,
      smeta.frameW,
      smeta.frameH,
      -drawSize * 0.5,
      -drawSize + footPad,
      drawSize,
      drawSize,
    );
    if (actor.kind === 'player' && (engine.save?.selectedHero || 'kadan') === 'kadan' && engine.cachedKadanSkin !== 'default') {
      ctx.save();
      ctx.translate(0, footPad);
      drawKadanSkinOverlay(ctx, engine.cachedKadanSkin, artH, sceneTime);
      ctx.restore();
    }
    ctx.restore();
  } else if (img) {
    const walk = !isMounted && sceneTime > 0 && actor.animState === 'walk';
    const attacking = actor.animState === 'atk';
    const tSec = sceneTime * 0.001;
    const phase = sceneTime / 66;
    const hop = walk ? Math.abs(Math.sin(phase)) * tilePx * 0.1 : 0;
    const lean = sceneTime > 0 ? (attacking ? 0.13 : walk ? Math.sin(phase) * 0.05 : 0) : 0;
    const sxMot = attacking ? 1.09 : walk ? 1 + Math.cos(phase * 2) * 0.045 : sceneTime > 0 ? 1 - Math.sin(tSec * 4.1) * 0.016 : 1;
    const syMot = attacking ? 0.92 : walk ? 1 - Math.cos(phase * 2) * 0.045 : sceneTime > 0 ? 1 + Math.sin(tSec * 4.1) * 0.025 : 1;
    ctx.imageSmoothingEnabled = true;
    if (zoom >= 2.2) ctx.imageSmoothingQuality = 'low';
    ctx.save();
    ctx.translate(attacking ? 3 * zoom : isHitFlashing ? -2.2 * zoom : 0, -hop);
    if (lean) ctx.rotate(lean);
    ctx.scale(sxMot, syMot);
    ctx.drawImage(img, -width * 0.5, -artH, width, artH);
    if (actor.kind === 'player' && (engine.save?.selectedHero || 'kadan') === 'kadan' && engine.cachedKadanSkin !== 'default') {
      drawKadanSkinOverlay(ctx, engine.cachedKadanSkin, artH, sceneTime);
    }
    ctx.restore();
  }

  if (isHitFlashing) {
    const critFlash = getDiaZeldaVfxImage('vfx_crit_flash');
    if (critFlash) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.62;
      const fs = Math.max(width, artH) * 0.85;
      ctx.drawImage(critFlash, -fs * 0.5, -artH * 0.55 - fs * 0.5, fs, fs);
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(255, 240, 200, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, -artH * 0.48, width * 0.34, artH * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (isMounted) {
    ctx.restore();
  }

  if (isGliding && vImg) {
    const gw = 3.0 * tilePx;
    const gh = gw * (vImg.naturalHeight / Math.max(1, vImg.naturalWidth));
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(vImg, -gw * 0.5, -artH - gh * 0.62, gw, gh);
  }

  ctx.restore();

  if (isGhost) return;

  const headY = sy - liftPx - artH - 6;
  const isMob = actor.kind === 'mob';
  const isPlayer = actor.kind === 'player';
  const isCompanion = actor.kind === 'companion';
  const isNpc = actor.kind === 'npc';
  const displayName = actor.__diaHideNameplate
    ? ''
    : isCompanion
      ? engine.lang === 'ko'
        ? actor.nameKo || actor.name
        : actor.nameEn || actor.name
      : actor.name || '';
  const color = isPlayer
    ? '#fef08a'
    : isCompanion
      ? '#a7f3d0'
      : isNpc
        ? '#fde68a'
        : isMob
          ? isBoss
            ? '#fde68a'
            : isElite
              ? '#fca5a5'
              : '#fecaca'
          : '#a5f3fc';
  const borderColor = isPlayer
    ? '#eab308'
    : isCompanion
      ? '#10b981'
      : isNpc
        ? '#f59e0b'
        : isMob
          ? isBoss
            ? '#d4af37'
            : '#dc2626'
          : '#06b6d4';
  const showHp = isMob || isPlayer;
  drawNameplateAndHp(ctx, sx, headY, displayName, color, borderColor, zoom, actor.hp, actor.maxHp, showHp);
}

/**
 * Renders ONLY pure ground tiles onto the 2:1 isometric ground plane, while separating
 * standing tilemap objects (trees, houses, rocks, tents, fences, pillars, high-layer tiles)
 * and 3D extruded walls (caveWall, citadelWall) so they render upright in Pass 2!
 */
function renderFieldGroundAndCollectStanding(
  engine: any,
  ctx: CanvasRenderingContext2D,
  tilePx: number,
  zoom: number,
  minTx: number,
  minTy: number,
  maxTx: number,
  maxTy: number,
  uMin: number,
  uMax: number,
  vMin: number,
  vMax: number,
): {
  standingCells: Map<string, StandingTileEntry[]>;
  wallBlocks: Array<{ gx: number; gy: number; kind: 'caveWall' | 'citadelWall' }>;
  campfires: Array<{ gx: number; gy: number }>;
  flatOverlays: StandingTileEntry[];
  waterCells: Array<{ gx: number; gy: number; cellIdx: number }>;
  animatedGround: StandingTileEntry[];
  animPalace: Array<{ gx: number; gy: number; kind: string }>;
} {
  const standingCells = new Map<string, StandingTileEntry[]>();
  const wallBlocks: Array<{ gx: number; gy: number; kind: 'caveWall' | 'citadelWall' }> = [];
  const campfires: Array<{ gx: number; gy: number }> = [];
  const waterCells: Array<{ gx: number; gy: number; cellIdx: number }> = [];
  const animatedGround: StandingTileEntry[] = [];
  const animPalace: Array<{ gx: number; gy: number; kind: string }> = [];

  const world = engine.assets?.world;
  const tilesheet: HTMLImageElement | undefined = engine.assets?.tilesheet;
  if (!world || !tilesheet || tilesheet.width <= 0) {
    return { standingCells, wallBlocks, campfires, flatOverlays: [], waterCells, animatedGround, animPalace };
  }

  const artTile = Math.max(TILE_SIZE, Math.round(tilesheet.width / 20));
  const tilesetCols = Math.max(1, Math.floor(tilesheet.width / artTile));
  const highSet: Set<number> | undefined = engine.highSet;
  const collisionGrid: Uint8Array | undefined = engine.collisionGrid;
  const mapW: number = engine.width;
  const mapH: number = engine.height;
  const siegeBox = world.siegeCastle;

  const flatMap = new Map<string, StandingTileEntry[]>();

  const addStanding = (gx: number, gy: number, tid: number) => {
    const key = `${gx},${gy}`;
    let arr = standingCells.get(key);
    if (!arr) {
      arr = [];
      standingCells.set(key, arr);
    }
    arr.push({ gx, gy, tid });
  };

  const addFlat = (gx: number, gy: number, tid: number) => {
    const key = `${gx},${gy}`;
    let arr = flatMap.get(key);
    if (!arr) {
      arr = [];
      flatMap.set(key, arr);
    }
    arr.push({ gx, gy, tid });
  };

  const mapBqGroundTidToZeldaTile = (tid: number): DiaZeldaTileKey | null => {
    if (tid === 179 || tid === 180 || tid === 199 || tid === 200 || tid === 159 || tid === 160) {
      return 'meadow_grass';
    }
    if (
      tid === 15 ||
      tid === 16 ||
      tid === 35 ||
      tid === 36 ||
      tid === 871 ||
      tid === 872 ||
      tid === 891 ||
      tid === 892
    ) {
      return 'field_sand_path';
    }
    if (tid === 552 || tid === 572) {
      return 'field_earth_cobble';
    }
    if (tid === 299 || tid === 300 || tid === 319 || tid === 320) {
      return 'field_snow_ground';
    }
    if (tid === 546 || tid === 547 || tid === 566 || tid === 567) {
      return 'field_autumn_grass';
    }
    if (tid === 415 || tid === 416 || tid === 435 || tid === 436) {
      return 'village_cobble';
    }
    return null;
  };

  const zeldaPatMap = new Map<DiaZeldaTileKey, CanvasPattern | null>();
  const getGroundPat = (key: DiaZeldaTileKey): CanvasPattern | null => {
    if (!zeldaPatMap.has(key)) {
      zeldaPatMap.set(key, getDiaZeldaTilePattern(ctx, key, 0.14));
    }
    return zeldaPatMap.get(key) || null;
  };

  const drawStaticGroundTile = (tid: number, gx: number, gy: number) => {
    const zeldaKey = mapBqGroundTidToZeldaTile(tid);
    if (zeldaKey) {
      const pat = getGroundPat(zeldaKey);
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fillRect(
          gx * tilePx,
          gy * tilePx,
          Math.ceil(tilePx) + 0.6,
          Math.ceil(tilePx) + 0.6,
        );
        return;
      }
    }
    const tileId = tid - 1;
    if (tileId < 0) return;
    const sx = (tileId % tilesetCols) * artTile;
    const sy = Math.floor(tileId / tilesetCols) * artTile;
    ctx.drawImage(
      tilesheet,
      sx,
      sy,
      artTile,
      artTile,
      gx * tilePx,
      gy * tilePx,
      Math.ceil(tilePx) + 0.5,
      Math.ceil(tilePx) + 0.5,
    );
  };

  const inUvFrustum = (gx: number, gy: number) => {
    const u = gx - gy;
    const v = gx + gy;
    return u >= uMin && u <= uMax && v >= vMin && v <= vMax;
  };

  // Scan with a 6-tile margin for cohesive standing structures near cache edges
  const scanMargin = 6;
  const scanMinTx = Math.max(0, minTx - scanMargin);
  const scanMaxTx = Math.min(mapW - 1, maxTx + scanMargin);
  const scanMinTy = Math.max(0, minTy - scanMargin);
  const scanMaxTy = Math.min(mapH - 1, maxTy + scanMargin);

  for (let gy = scanMinTy; gy <= scanMaxTy; gy++) {
    const inViewY = gy >= minTy && gy <= maxTy;
    for (let gx = scanMinTx; gx <= scanMaxTx; gx++) {
      const inView = inViewY && gx >= minTx && gx <= maxTx && inUvFrustum(gx, gy);
      const cellIdx = gy * mapW + gx;

      if (
        siegeBox &&
        gx >= siegeBox.x &&
        gx < siegeBox.x + siegeBox.w &&
        gy >= siegeBox.y &&
        gy < siegeBox.y + siegeBox.h
      ) {
        if (inView) {
          ctx.fillStyle = (gx + gy) % 2 === 0 ? '#5b564e' : '#524d46';
          ctx.fillRect(gx * tilePx, gy * tilePx, Math.ceil(tilePx) + 0.5, Math.ceil(tilePx) + 0.5);
        }
        continue;
      }

      const palaceKind = world.palaceCells?.[String(cellIdx)];
      if (palaceKind && world.palaceCells && typeof engine.drawPalaceOrCastleTile === 'function') {
        if (inView) {
          if (/water|lava|fountain|torch|portal|fire|anim/i.test(String(palaceKind))) {
            animPalace.push({ gx, gy, kind: String(palaceKind) });
          } else {
            engine.drawPalaceOrCastleTile(ctx, palaceKind, gx, gy, tilePx, 0, world.palaceCells);
          }
        }
        continue;
      }

      const raw = world.data[cellIdx];
      if (raw === undefined || raw === null) continue;

      const baseTid = typeof raw === 'number' ? raw : raw[0];
      const scenery = world.sceneryTiles?.[baseTid];
      const isBlocked = Boolean(collisionGrid && collisionGrid[cellIdx]);

      if (scenery === 'water') {
        if (inView) waterCells.push({ gx, gy, cellIdx });
        if (Array.isArray(raw)) {
          for (let oi = 1; oi < raw.length; oi++) {
            const ovTid = raw[oi];
            if (ovTid > 0) {
              if (highSet?.has(ovTid) || isBlocked) {
                addStanding(gx, gy, ovTid);
              } else {
                addFlat(gx, gy, ovTid);
              }
            }
          }
        }
        continue;
      }

      if (scenery === 'caveWall' || scenery === 'citadelWall') {
        if (inView) {
          if (baseTid > 0) {
            const animDef = world.animated?.[String(baseTid)];
            if (animDef && animDef.l > 1) {
              drawStaticGroundTile(baseTid, gx, gy);
              animatedGround.push({ gx, gy, tid: baseTid });
            } else {
              drawStaticGroundTile(baseTid, gx, gy);
            }
          }
          wallBlocks.push({ gx, gy, kind: scenery });
        }
        continue;
      }

      if (Array.isArray(raw)) {
        const hasCampfire = raw.includes(CAMPFIRE_TILE_ID);
        if (hasCampfire && inView) {
          campfires.push({ gx, gy });
        }
        if (raw.length > 0 && raw[0] > 0 && raw[0] !== CAMPFIRE_TILE_ID) {
          if (highSet?.has(raw[0])) {
            addStanding(gx, gy, raw[0]);
          } else if (inView) {
            const animDef = world.animated?.[String(raw[0])];
            drawStaticGroundTile(raw[0], gx, gy);
            if (animDef && animDef.l > 1) {
              animatedGround.push({ gx, gy, tid: raw[0] });
            }
          }
        }
        for (let oi = 1; oi < raw.length; oi++) {
          const ovTid = raw[oi];
          if (ovTid <= 0 || ovTid === CAMPFIRE_TILE_ID) continue;
          if (highSet?.has(ovTid) || (isBlocked && !hasCampfire)) {
            addStanding(gx, gy, ovTid);
          } else {
            addFlat(gx, gy, ovTid);
          }
        }
      } else if (typeof raw === 'number' && raw > 0) {
        if (raw === CAMPFIRE_TILE_ID) {
          if (inView) campfires.push({ gx, gy });
        } else if (highSet?.has(raw)) {
          addStanding(gx, gy, raw);
        } else if (inView) {
          const animDef = world.animated?.[String(raw)];
          drawStaticGroundTile(raw, gx, gy);
          if (animDef && animDef.l > 1) {
            animatedGround.push({ gx, gy, tid: raw });
          }
        }
      }
    }
  }

  // Subtle Zelda-chibi hand-painted meadow texture overlay batched in 1 fillRect (skipped at high zoom >= 2.4)
  if (zoom < 2.4) {
    const meadowPat = getDiaZeldaTilePattern(ctx, 'meadow_grass', 0.14);
    if (meadowPat) {
      ctx.save();
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = meadowPat;
      ctx.fillRect(
        minTx * tilePx,
        minTy * tilePx,
        (maxTx - minTx + 1) * tilePx,
        (maxTy - minTy + 1) * tilePx,
      );
      ctx.restore();
    }
  }

  // Promote tilesheet-continuous flat overlays (house roof eaves, doorways, rock bases) into standingCells
  if (standingCells.size > 0 && flatMap.size > 0) {
    const promoteQueue: Array<[number, number]> = [];
    for (const entries of standingCells.values()) {
      promoteQueue.push([entries[0].gx, entries[0].gy]);
    }
    const dirs: ReadonlyArray<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    while (promoteQueue.length > 0) {
      const [cx, cy] = promoteQueue.shift()!;
      const cEntries = standingCells.get(`${cx},${cy}`);
      if (!cEntries) continue;
      for (const [dx, dy] of dirs) {
        const nx = cx + dx;
        const ny = cy + dy;
        const nKey = `${nx},${ny}`;
        const fEntries = flatMap.get(nKey);
        if (!fEntries) continue;
        if (areCellsTilesheetContinuous(cEntries, fEntries, dx, dy, tilesetCols)) {
          for (let i = 0; i < fEntries.length; i++) {
            addStanding(nx, ny, fEntries[i].tid);
          }
          flatMap.delete(nKey);
          promoteQueue.push([nx, ny]);
        }
      }
    }
  }

  // Region ground tint filters on pure ground layer
  if (typeof engine.drawRegionGroundFilters === 'function') {
    engine.drawRegionGroundFilters(ctx, tilePx, 0, minTx, minTy, maxTx, maxTy);
  }

  // Base ocean fill baked into static ground cache
  if (waterCells.length > 0) {
    const ceilTile = Math.ceil(tilePx) + 0.5;
    ctx.fillStyle = UNIFIED_OCEAN_COLOR;
    for (let i = 0; i < waterCells.length; i++) {
      const wc = waterCells[i];
      ctx.fillRect(wc.gx * tilePx, wc.gy * tilePx, ceilTile, ceilTile);
    }
  }

  // Draw static flat walkable overlays (bridges, roads, flowers, ground decals) into ground cache
  const flatOverlays: StandingTileEntry[] = [];
  for (const entries of flatMap.values()) {
    for (let i = 0; i < entries.length; i++) {
      const ov = entries[i];
      if (ov.gx < minTx || ov.gx > maxTx || ov.gy < minTy || ov.gy > maxTy || !inUvFrustum(ov.gx, ov.gy)) continue;
      flatOverlays.push(ov);
      const animDef = world.animated?.[String(ov.tid)];
      if (animDef && animDef.l > 1) {
        animatedGround.push(ov);
      } else {
        drawStaticGroundTile(ov.tid, ov.gx, ov.gy);
      }
    }
  }

  return { standingCells, wallBlocks, campfires, flatOverlays, waterCells, animatedGround, animPalace };
}

function renderFieldAnimatedGroundOverlays(
  engine: any,
  ctx: CanvasRenderingContext2D,
  tilePx: number,
  minTx: number,
  minTy: number,
  maxTx: number,
  maxTy: number,
  uMin: number,
  uMax: number,
  vMin: number,
  vMax: number,
  sceneTime: number,
  waterCells: Array<{ gx: number; gy: number; cellIdx: number }>,
  animatedGround: StandingTileEntry[],
  animPalace: Array<{ gx: number; gy: number; kind: string }>,
): void {
  const world = engine.assets?.world;
  const tilesheet: HTMLImageElement | undefined = engine.assets?.tilesheet;
  if (!world || !tilesheet || tilesheet.width <= 0) return;

  const mapW: number = engine.width;
  const mapH: number = engine.height;
  const collisionGrid: Uint8Array | undefined = engine.collisionGrid;

  // Animated palace cells (if any)
  if (animPalace.length > 0 && world.palaceCells && typeof engine.drawPalaceOrCastleTile === 'function') {
    for (let i = 0; i < animPalace.length; i++) {
      const ap = animPalace[i];
      if (ap.gx < minTx || ap.gx > maxTx || ap.gy < minTy || ap.gy > maxTy) continue;
      const u = ap.gx - ap.gy;
      const v = ap.gx + ap.gy;
      if (u < uMin || u > uMax || v < vMin || v > vMax) continue;
      engine.drawPalaceOrCastleTile(ctx, ap.kind, ap.gx, ap.gy, tilePx, sceneTime, world.palaceCells);
    }
  }

  // Black lava cells if present
  if (Array.isArray(world.blackLavaCells) && typeof engine.drawBlackLavaCell === 'function') {
    for (let i = 0; i < world.blackLavaCells.length; i++) {
      const cellIdx = world.blackLavaCells[i];
      const gx = cellIdx % mapW;
      const gy = Math.floor(cellIdx / mapW);
      if (gx < minTx || gx > maxTx || gy < minTy || gy > maxTy) continue;
      const u = gx - gy;
      const v = gx + gy;
      if (u < uMin || u > uMax || v < vMin || v > vMax) continue;
      engine.drawBlackLavaCell(ctx, gx, gy, tilePx, sceneTime);
    }
  }

  // Coastal foam & animated ocean waves (only for in-viewport water cells)
  if (waterCells.length > 0) {
    const waveFrames = getOceanWaveTileFrames();
    const ceilTile = Math.ceil(tilePx) + 0.5;
    const uPx = tilePx / 16;

    for (let i = 0; i < waterCells.length; i++) {
      const { gx, gy, cellIdx } = waterCells[i];
      if (gx < minTx || gx > maxTx || gy < minTy || gy > maxTy) continue;
      const u = gx - gy;
      const v = gx + gy;
      if (u < uMin || u > uMax || v < vMin || v > vMax) continue;

      const px = gx * tilePx;
      const py = gy * tilePx;
      const hasNorth = collisionGrid && gy > 0 && !collisionGrid[cellIdx - mapW];
      const hasSouth = collisionGrid && gy < mapH - 1 && !collisionGrid[cellIdx + mapW];
      const hasWest = collisionGrid && gx > 0 && !collisionGrid[cellIdx - 1];
      const hasEast = collisionGrid && gx < mapW - 1 && !collisionGrid[cellIdx + 1];

      if (hasNorth || hasSouth || hasWest || hasEast) {
        const wave = (sceneTime / 240 + gx * 0.31 + gy * 0.43) % 6;
        const inset = (1 + Math.floor(wave / 2)) * uPx;
        const span = (6 + ((gx + gy) % 6)) * uPx;
        ctx.fillStyle = wave < 3.5 ? UNIFIED_OCEAN_FOAM : UNIFIED_OCEAN_WAVE_MID;
        if (hasNorth) ctx.fillRect(px + 2 * uPx, py + inset, span, uPx);
        if (hasSouth) ctx.fillRect(px + 3 * uPx, py + tilePx - inset - uPx, span, uPx);
        if (hasWest) ctx.fillRect(px + inset, py + 3 * uPx, uPx, span);
        if (hasEast) ctx.fillRect(px + tilePx - inset - uPx, py + 2 * uPx, uPx, span);
      } else if (waveFrames.length > 0) {
        const waveState = getOceanWaveState(gx, gy, sceneTime);
        if (waveState) {
          const frameCanvas = waveFrames[waveState.frame];
          if (frameCanvas) {
            ctx.save();
            ctx.globalAlpha = waveState.alpha;
            ctx.drawImage(frameCanvas, px, py, ceilTile, ceilTile);
            ctx.restore();
          }
        }
      }
    }
  }

  // Animated ground / flat overlay tiles
  if (animatedGround.length > 0) {
    const artTile = Math.max(TILE_SIZE, Math.round(tilesheet.width / 20));
    const tilesetCols = Math.max(1, Math.floor(tilesheet.width / artTile));
    const ceilTile = Math.ceil(tilePx) + 0.5;
    for (let i = 0; i < animatedGround.length; i++) {
      const ag = animatedGround[i];
      if (ag.gx < minTx || ag.gx > maxTx || ag.gy < minTy || ag.gy > maxTy) continue;
      const u = ag.gx - ag.gy;
      const v = ag.gx + ag.gy;
      if (u < uMin || u > uMax || v < vMin || v > vMax) continue;

      const animDef = world.animated?.[String(ag.tid)];
      if (!animDef || animDef.l <= 1) continue;
      const delay = animDef.d || 160;
      const offset = Math.floor(sceneTime / delay + (ag.gx * 2 + ag.gy) / 3) % animDef.l;
      const tileId = ag.tid - 1 + offset;
      if (tileId < 0) continue;
      const sx = (tileId % tilesetCols) * artTile;
      const sy = Math.floor(tileId / tilesetCols) * artTile;
      ctx.drawImage(tilesheet, sx, sy, artTile, artTile, ag.gx * tilePx, ag.gy * tilePx, ceilTile, ceilTile);
    }
  }
}

function renderHubOrInteriorGroundIso(
  engine: any,
  ctx: CanvasRenderingContext2D,
  tilePx: number,
  minTx: number,
  minTy: number,
  maxTx: number,
  maxTy: number,
): void {
  const tilesheet = engine.assets?.tilesheet;
  const isHub = engine.worldMode === 'elwin_hub';
  const isTavern = engine.worldMode === 'tavern_interior';
  const isLibrary = engine.worldMode === 'library_interior';

  const hubTileSrc = tilesheet ? Math.max(16, Math.round(tilesheet.width / 20)) : 16;
  const tilesetCols = tilesheet ? Math.max(1, Math.floor(tilesheet.width / hubTileSrc)) : 20;

  const drawBqTile = (tid: number, gx: number, gy: number) => {
    if (!tilesheet || tilesheet.width <= 0) return;
    const idx = Math.max(0, tid - 1);
    const sx = (idx % tilesetCols) * hubTileSrc;
    const sy = Math.floor(idx / tilesetCols) * hubTileSrc;
    ctx.imageSmoothingEnabled = hubTileSrc > 16;
    ctx.drawImage(
      tilesheet,
      sx,
      sy,
      hubTileSrc,
      hubTileSrc,
      gx * tilePx,
      gy * tilePx,
      Math.ceil(tilePx) + 0.5,
      Math.ceil(tilePx) + 0.5,
    );
  };

  const grass2x2 = [2, 3, 22, 23];
  const tuft2x2 = [4, 5, 24, 25];
  const road2x2 = [132, 133, 152, 153];
  const hubGrassPat = isHub ? getDiaZeldaTilePattern(ctx, 'meadow_grass', 0.14) : null;
  const hubRoadPat = isHub ? getDiaZeldaTilePattern(ctx, 'village_cobble', 0.14) : null;

  for (let gy = minTy; gy <= maxTy; gy++) {
    for (let gx = minTx; gx <= maxTx; gx++) {
      if (isHub) {
        const kind = getElwinHubTileKind(gx, gy);
        const patIdx = ((gy & 1) << 1) | (gx & 1);
        if (kind === 'road' || kind === 'plaza') {
          drawBqTile(road2x2[patIdx], gx, gy);
          if (hubRoadPat) {
            ctx.save();
            ctx.globalAlpha = 0.42;
            ctx.fillStyle = hubRoadPat;
            ctx.fillRect(gx * tilePx, gy * tilePx, Math.ceil(tilePx) + 0.5, Math.ceil(tilePx) + 0.5);
            ctx.restore();
          }
        } else if (kind === 'water') {
          ctx.fillStyle = UNIFIED_OCEAN_COLOR;
          ctx.fillRect(gx * tilePx, gy * tilePx, Math.ceil(tilePx) + 0.5, Math.ceil(tilePx) + 0.5);
        } else {
          const useTuft = ((gx * 31 + gy * 17) & 7) === 0;
          drawBqTile(useTuft ? tuft2x2[patIdx] : grass2x2[patIdx], gx, gy);
          if (hubGrassPat) {
            ctx.save();
            ctx.globalAlpha = 0.34;
            ctx.fillStyle = hubGrassPat;
            ctx.fillRect(gx * tilePx, gy * tilePx, Math.ceil(tilePx) + 0.5, Math.ceil(tilePx) + 0.5);
            ctx.restore();
          }
        }
      } else if (isTavern) {
        const inRug = gx >= 5 && gx <= engine.width - 6 && gy >= 5 && gy <= engine.height - 6;
        ctx.fillStyle = inRug
          ? (gx + gy) % 2 === 0
            ? '#8c2d2d'
            : '#7c2525'
          : (gx + gy) % 2 === 0
            ? '#6b472b'
            : '#603f25';
        ctx.fillRect(gx * tilePx, gy * tilePx, Math.ceil(tilePx) + 0.5, Math.ceil(tilePx) + 0.5);
      } else if (isLibrary) {
        const inCarpet = gx >= 4 && gx <= engine.width - 5 && gy >= 4 && gy <= engine.height - 5;
        ctx.fillStyle = inCarpet
          ? (gx + gy) % 2 === 0
            ? '#4c2c6b'
            : '#42255e'
          : (gx + gy) % 2 === 0
            ? '#475569'
            : '#3f4c5e';
        ctx.fillRect(gx * tilePx, gy * tilePx, Math.ceil(tilePx) + 0.5, Math.ceil(tilePx) + 0.5);
      }
    }
  }
}

function renderQuarterViewSnshero(engine: any, now: number): void {
  if (!engine.ctx || !engine.canvas) return;
  nameplatePlacedRects.length = 0;
  preloadDiaZeldaWorldAssets();
  tickDiaShapeshiftState(now);
  const ctx: CanvasRenderingContext2D = engine.ctx;
  const state = getIsoState(engine);
  const sceneTime = engine.reducedMotion?.matches ? 0 : now;

  const playerTx = (engine.player?.x ?? 0) / TILE_SIZE + 0.5;
  const playerTy = (engine.player?.y ?? 0) / TILE_SIZE + 0.5;
  const dt = Math.min(0.1, Math.max(0.004, (now - state.lastFrameAt) / 1000));
  state.lastFrameAt = now;

  const modeChanged = state.lastWorldMode !== engine.worldMode;
  const camDist = Math.hypot(playerTx - state.camTx, playerTy - state.camTy);
  if (modeChanged || state.facing.size > 400) {
    state.facing.clear();
  }
  if (!state.initialized || modeChanged || camDist > 12) {
    state.camTx = playerTx;
    state.camTy = playerTy;
    state.lastWorldMode = engine.worldMode;
    state.initialized = true;
  } else {
    const smooth = 1 - Math.exp(-11 * dt);
    state.camTx += (playerTx - state.camTx) * smooth;
    state.camTy += (playerTy - state.camTy) * smooth;
  }

  const proj = makeProjection(engine, state);
  const { isoW, isoH, halfW, halfH, tilePx, zoom } = proj;
  const vw = engine.viewportW || 800;
  const vh = engine.viewportH || 600;
  const dpr = engine.dpr || 1;
  const world = engine.assets?.world;
  const tilesheet: HTMLImageElement | undefined = engine.assets?.tilesheet;
  const mapW: number = engine.width || 64;
  const mapH: number = engine.height || 64;

  const c0 = proj.screenToWorld(-isoW * 2, -isoH * 2);
  const c1 = proj.screenToWorld(vw + isoW * 2, -isoH * 2);
  const c2 = proj.screenToWorld(vw + isoW * 2, vh + isoH * 3);
  const c3 = proj.screenToWorld(-isoW * 2, vh + isoH * 3);
  const minTx = Math.max(0, Math.floor(Math.min(c0.tx, c1.tx, c2.tx, c3.tx)) - 1);
  const maxTx = Math.min(mapW - 1, Math.ceil(Math.max(c0.tx, c1.tx, c2.tx, c3.tx)) + 1);
  const minTy = Math.max(0, Math.floor(Math.min(c0.ty, c1.ty, c2.ty, c3.ty)) - 1);
  const maxTy = Math.min(mapH - 1, Math.ceil(Math.max(c0.ty, c1.ty, c2.ty, c3.ty)) + 1);

  const isField = engine.worldMode === 'field';
  const isHub = engine.worldMode === 'elwin_hub';
  const clockHour = typeof engine.worldClockHour === 'number' ? engine.worldClockHour : 12;
  const skyInfo =
    (isField || isHub) && !engine.worldMapOverview
      ? computeIsoSkyVisibility(proj, mapW, mapH, vw, vh, Number(engine.gliderAltitude) || 0)
      : null;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = isField ? UNIFIED_OCEAN_COLOR : '#0c0e14';
  ctx.fillRect(0, 0, vw, vh);
  if (skyInfo && skyInfo.maxSkyY > 2) {
    drawSkyHorizonBackdrop(ctx, vw, vh, clockHour, now, skyInfo.maxSkyY);
    // Draw horizon Sun/Moon behind terrain Pass 1 so the diagonal map horizon & trees naturally occlude it
    if (skyInfo.visible && !skyInfo.isParagliding) {
      drawSkyCelestialBody(ctx, vw, vh, clockHour, now, skyInfo, false);
    }
  }

  // =========================================================================
  // PASS 1: PURE SNSHero GROUND LAYER PROJECTED ONTO 2:1 ISOMETRIC PLANE
  // Uses offscreen static ground cache (3-tile pad) + u/v frustum culling!
  // =========================================================================
  const sxScale = halfW / tilePx;
  const syScale = halfH / tilePx;
  const tx0 = proj.viewCenterX - (proj.camTx - proj.camTy) * halfW;
  const ty0 = proj.viewCenterY - (proj.camTx + proj.camTy) * halfH;

  let wallBlocks: Array<{ gx: number; gy: number; kind: 'caveWall' | 'citadelWall' }> = [];
  let campfires: Array<{ gx: number; gy: number }> = [];

  const tilesheetW = tilesheet?.width || 0;
  const zeldaAssetsVer = getDiaZeldaAssetsVersion();
  const liveUMin = Math.floor((state.camTx - state.camTy) + (-isoW - proj.viewCenterX) / halfW) - 1;
  const liveUMax = Math.ceil((state.camTx - state.camTy) + (vw + isoW - proj.viewCenterX) / halfW) + 1;
  const liveVMin = Math.floor((state.camTx + state.camTy) + (-isoH - proj.viewCenterY) / halfH) - 1;
  const liveVMax = Math.ceil((state.camTx + state.camTy) + (vh + isoH - proj.viewCenterY) / halfH) + 1;

  if (engine.worldMode === 'field') {
    if (tilesheetW > 0) {
      const pad = Math.ceil(isoW * 3);
      const dCamX = state.camTx - state.groundCacheCamTx;
      const dCamY = state.camTy - state.groundCacheCamTy;
      const offX = -(dCamX - dCamY) * halfW;
      const offY = -(dCamX + dCamY) * halfH;

      const cacheHit =
        state.groundCacheValid &&
        state.groundCacheWorldMode === 'field' &&
        state.groundCacheWorld === world &&
        state.groundCacheTilesheetW === tilesheetW &&
        state.groundCacheZeldaVer === zeldaAssetsVer &&
        Math.abs(zoom - state.groundCacheZoom) < 0.001 &&
        dpr === state.groundCacheDpr &&
        vw === state.groundCacheVw &&
        vh === state.groundCacheVh &&
        state.groundCachePad === pad &&
        Math.abs(offX) <= pad - isoW &&
        Math.abs(offY) <= pad - isoH &&
        state.groundCacheCanvas !== null;

      if (!cacheHit) {
        const cacheCssW = vw + pad * 2;
        const cacheCssH = vh + pad * 2;
        const targetW = Math.ceil(cacheCssW * dpr);
        const targetH = Math.ceil(cacheCssH * dpr);

        if (!state.groundCacheCanvas) {
          state.groundCacheCanvas = document.createElement('canvas');
          state.groundCacheCtx = state.groundCacheCanvas.getContext('2d');
        }
        const gc = state.groundCacheCanvas;
        if (gc.width !== targetW || gc.height !== targetH) {
          gc.width = targetW;
          gc.height = targetH;
        }
        const gctx = state.groundCacheCtx;
        if (gctx) {
          gctx.save();
          gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          gctx.clearRect(0, 0, cacheCssW, cacheCssH);

          gctx.setTransform(
            sxScale * dpr,
            syScale * dpr,
            -sxScale * dpr,
            syScale * dpr,
            (tx0 + pad) * dpr,
            (ty0 + pad) * dpr,
          );
          gctx.imageSmoothingEnabled = true;

          const cacheUMin = Math.floor((state.camTx - state.camTy) + (-pad - isoW - proj.viewCenterX) / halfW) - 1;
          const cacheUMax = Math.ceil((state.camTx - state.camTy) + (vw + pad + isoW - proj.viewCenterX) / halfW) + 1;
          const cacheVMin = Math.floor((state.camTx + state.camTy) + (-pad - isoH - proj.viewCenterY) / halfH) - 1;
          const cacheVMax = Math.ceil((state.camTx + state.camTy) + (vh + pad + isoH - proj.viewCenterY) / halfH) + 1;
          const cacheMinTx = Math.max(0, Math.floor((cacheUMin + cacheVMin) * 0.5) - 1);
          const cacheMaxTx = Math.min(mapW - 1, Math.ceil((cacheUMax + cacheVMax) * 0.5) + 1);
          const cacheMinTy = Math.max(0, Math.floor((cacheVMin - cacheUMax) * 0.5) - 1);
          const cacheMaxTy = Math.min(mapH - 1, Math.ceil((cacheVMax - cacheUMin) * 0.5) + 1);

          const res = renderFieldGroundAndCollectStanding(
            engine,
            gctx,
            tilePx,
            zoom,
            cacheMinTx,
            cacheMinTy,
            cacheMaxTx,
            cacheMaxTy,
            cacheUMin,
            cacheUMax,
            cacheVMin,
            cacheVMax,
          );
          gctx.restore();

          const artTile = Math.max(TILE_SIZE, Math.round(tilesheetW / 20));
          const tilesetCols = Math.max(1, Math.floor(tilesheetW / artTile));
          if (state.groundCacheTilesheetW !== tilesheetW || state.groundCacheWorld !== world) {
            state.clusterSpriteCache.clear();
          }
          state.cachedFlatOverlays = res.flatOverlays;
          state.cachedWaterCells = res.waterCells;
          state.cachedAnimatedGround = res.animatedGround;
          state.cachedAnimPalace = res.animPalace;
          state.cachedWallBlocks = res.wallBlocks;
          state.cachedCampfires = res.campfires;
          state.cachedStandingClusters =
            res.standingCells.size > 0 ? clusterStandingTiles(res.standingCells, tilesetCols) : [];
          state.groundCacheCamTx = state.camTx;
          state.groundCacheCamTy = state.camTy;
          state.groundCacheZoom = zoom;
          state.groundCacheDpr = dpr;
          state.groundCacheVw = vw;
          state.groundCacheVh = vh;
          state.groundCachePad = pad;
          state.groundCacheTilesheetW = tilesheetW;
          state.groundCacheZeldaVer = zeldaAssetsVer;
          state.groundCacheWorldMode = 'field';
          state.groundCacheWorld = world;
          state.groundCacheValid = true;
        }
      }

      // 1-draw blit of cached static isometric ground layer
      if (state.groundCacheValid && state.groundCacheCanvas) {
        const drawOffX = -((state.camTx - state.groundCacheCamTx) - (state.camTy - state.groundCacheCamTy)) * halfW;
        const drawOffY = -((state.camTx - state.groundCacheCamTx) + (state.camTy - state.groundCacheCamTy)) * halfH;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(
          state.groundCacheCanvas,
          -state.groundCachePad + drawOffX,
          -state.groundCachePad + drawOffY,
          state.groundCacheCanvas.width / dpr,
          state.groundCacheCanvas.height / dpr,
        );

        // Overlay ONLY live animated water/lava/ground tiles in current isometric viewport
        ctx.save();
        ctx.setTransform(sxScale * dpr, syScale * dpr, -sxScale * dpr, syScale * dpr, tx0 * dpr, ty0 * dpr);
        ctx.imageSmoothingEnabled = true;
        renderFieldAnimatedGroundOverlays(
          engine,
          ctx,
          tilePx,
          minTx,
          minTy,
          maxTx,
          maxTy,
          liveUMin,
          liveUMax,
          liveVMin,
          liveVMax,
          sceneTime,
          state.cachedWaterCells,
          state.cachedAnimatedGround,
          state.cachedAnimPalace,
        );
        ctx.restore();
      }
      wallBlocks = state.cachedWallBlocks;
      campfires = state.cachedCampfires;
    }
  } else {
    state.standingCacheKey = '';
    state.groundCacheValid = false;
    state.cachedStandingClusters = [];
    state.cachedFlatOverlays = [];
    state.cachedWaterCells = [];
    state.cachedAnimatedGround = [];
    state.cachedAnimPalace = [];
    state.cachedWallBlocks = [];
    state.cachedCampfires = [];
    ctx.save();
    ctx.setTransform(sxScale * dpr, syScale * dpr, -sxScale * dpr, syScale * dpr, tx0 * dpr, ty0 * dpr);
    ctx.imageSmoothingEnabled = true;
    renderHubOrInteriorGroundIso(engine, ctx, tilePx, minTx, minTy, maxTx, maxTy);
    ctx.restore();
  }

  // =========================================================================
  // PASS 2: UPRIGHT 2.5D MAP OBJECTS, 3D WALLS, LANDMARKS, BUILDINGS & ACTORS
  // =========================================================================
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;

  // Sunlit & Moonlit Water Specular Shimmers (sparkling glints on visible lakes & ocean tiles day and night)
  const waterLowPerf = engine.perfTier === 'low';
  const waterReduced = Boolean(engine.reducedMotion?.matches);
  if (
    isField &&
    !waterLowPerf &&
    !waterReduced &&
    state.cachedWaterCells.length > 0
  ) {
    const isDayWindow = clockHour >= 6.2 && clockHour <= 18.8;
    const daySun = isDayWindow
      ? clockHour < 8.0
        ? (clockHour - 6.2) / 1.8
        : clockHour > 16.8
          ? (18.8 - clockHour) / 2.0
          : 1.0
      : 0;
    const nightMoon = !isDayWindow
      ? clockHour > 18.8
        ? Math.min(1, (clockHour - 18.8) / 1.6)
        : Math.min(1, (6.2 - clockHour) / 1.6)
      : 0;
    const weatherGlint = engine.weather === 'rain' ? 0.35 : engine.weather === 'snow' ? 0.45 : 1.0;
    const glintStrength = (isDayWindow ? daySun : nightMoon * 0.72) * weatherGlint;
    if (glintStrength > 0.08) {
      const cells = state.cachedWaterCells;
      const stride = Math.max(1, Math.floor(cells.length / (isDayWindow ? 26 : 20)));
      const tSecW = (sceneTime > 0 ? sceneTime : 0) * 0.001;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < cells.length; i += stride) {
        const cell = cells[i];
        const seed = (cell.gx * 73.1 + cell.gy * 151.7) % 100;
        const pulse = Math.pow(Math.max(0, Math.sin(tSecW * (isDayWindow ? 1.7 : 1.25 + (seed % 5) * 0.24) + seed)), 6);
        if (pulse < 0.22) continue;
        const wPos = proj.worldToScreen(
          cell.gx + 0.25 + ((seed * 0.13) % 0.5),
          cell.gy + 0.25 + ((seed * 0.29) % 0.5),
        );
        if (wPos.sx < -12 || wPos.sx > vw + 12 || wPos.sy < -12 || wPos.sy > vh + 12) continue;
        const rx = (2.8 + pulse * 4.2) * (halfW / 32);
        const ry = Math.max(1.1, rx * 0.28);
        ctx.globalAlpha = Math.min(0.68, pulse * 0.58 * glintStrength);
        ctx.fillStyle = isDayWindow
          ? clockHour > 16.0 || clockHour < 8.2
            ? '#fde68a'
            : '#fffbeb'
          : seed % 2 === 0
            ? '#dbeafe'
            : '#e0e7ff';
        ctx.beginPath();
        ctx.ellipse(wPos.sx, wPos.sy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Drifting Ground-Projected Cloud Shadows (anchored to isometric ground plane, below buildings/trees/actors)
  if (engine.worldMode === 'field' || engine.worldMode === 'elwin_hub') {
    const cloudCamX = Math.floor((proj.camTx - proj.camTy) * halfW);
    const cloudCamY = Math.floor((proj.camTx + proj.camTy) * halfH);
    ctx.save();
    ctx.translate(-cloudCamX, -cloudCamY);
    engine.renderGroundCloudShadows?.(ctx, tilePx, cloudCamX, cloudCamY, sceneTime, false);
    ctx.restore();
  }

  // Tap Marker (Isometric Gold Diamond)
  if (engine.tapMarker && engine.tapMarker.expiresAt > now) {
    const { sx, sy } = proj.worldToScreen(engine.tapMarker.x + 0.5, engine.tapMarker.y + 0.5);
    const pulse = sceneTime > 0 ? 0.65 + 0.35 * Math.sin(sceneTime * 0.015) : 0.85;
    drawIsoDiamondOutline(
      ctx,
      sx,
      sy,
      halfW * (0.65 + pulse * 0.25),
      halfH * (0.65 + pulse * 0.25),
      `rgba(250, 204, 21, ${(0.9 * pulse).toFixed(2)})`,
      'rgba(250, 204, 21, 0.18)',
      2,
    );
  }

  const drawQueue: Array<{ sortKey: number; draw: () => void }> = [];
  const isTavern = engine.worldMode === 'tavern_interior';
  const isLibrary = engine.worldMode === 'library_interior';

  if (isField) {
    // 2a. 3D Extruded Cave / Citadel Wall Blocks (frustum-culled)
    const wallH = isoH * 1.15;
    for (const wb of wallBlocks) {
      if (wb.gx < minTx - 1 || wb.gx > maxTx + 1 || wb.gy < minTy - 1 || wb.gy > maxTy + 1) continue;
      const { sx, sy } = proj.worldToScreen(wb.gx + 0.5, wb.gy + 0.5);
      if (sx + halfW < -24 || sx - halfW > vw + 24 || sy + halfH < -24 || sy - wallH > vh + 24) continue;
      const isCave = wb.kind === 'caveWall';
      drawQueue.push({
        sortKey: wb.gx + wb.gy + 0.6,
        draw: () => {
          drawIsoWallBlock(
            ctx,
            sx,
            sy,
            halfW,
            halfH,
            wallH,
            isCave ? '#5a5578' : '#7b586d',
            isCave ? '#3f3a59' : '#593d4e',
            isCave ? '#2d2942' : '#422c3a',
          );
        },
      });
    }

    // 2b. Cohesive Upright 2.5D Standing Tilemap Objects (screen-culled & baked into 1-draw sprites)
    if (tilesheet && tilesheet.width > 0 && state.cachedStandingClusters.length > 0) {
      const artTile = Math.max(TILE_SIZE, Math.round(tilesheet.width / 20));
      const tilesetCols = Math.max(1, Math.floor(tilesheet.width / artTile));
      const clusters = state.cachedStandingClusters;

      for (const cl of clusters) {
        if (cl.bx1 < minTx - 2 || cl.bx0 > maxTx + 2 || cl.by1 < minTy - 2 || cl.by0 > maxTy + 2) continue;
        const spanTilesW = cl.bx1 - cl.bx0 + 1;
        const spanTilesH = cl.by1 - cl.by0 + 1;
        // Skip legacy baked pixel-house, rock, and tree clusters whenever ANY Nano Banana 3 hub facility occupies that plot
        if ((world?.hubFacilities || []).length > 0) {
          const cxTile = (cl.bx0 + cl.bx1 + 1) * 0.5;
          const cyTile = (cl.by0 + cl.by1 + 1) * 0.5;
          const coveredByFac = (world?.hubFacilities || []).some((fac) => {
            const hasArt =
              fac.id === 'class_sanctuary' ||
              Boolean(engine.assets?.images?.get(`fac-${fac.id}`)?.complete);
            if (!hasArt) return false;
            const footY = (fac.doorY ?? fac.y + 8) + 1.5;
            return (
              cxTile >= fac.x - 1.8 &&
              cxTile <= fac.x + 8.5 &&
              cyTile >= fac.y - 1.8 &&
              cyTile <= footY
            );
          });
          if (coveredByFac) continue;
        }
        // Keep a clean battle clearing around all 3 World Raid Boss spawn arenas + live active raid boss so boulders/trees never poke through
        {
          const cxTile = (cl.bx0 + cl.bx1 + 1) * 0.5;
          const cyTile = (cl.by0 + cl.by1 + 1) * 0.5;
          const raidBossDefs = Object.values(WORLD_RAID_BOSS_DEFS);
          let blocksRaidArena = false;
          for (let ri = 0; ri < raidBossDefs.length; ri++) {
            const rb = raidBossDefs[ri];
            if (Math.hypot(cxTile - rb.spawnX, cyTile - rb.spawnY) < 6.4) {
              blocksRaidArena = true;
              break;
            }
          }
          const liveRaid = engine.worldRaid;
          if (!blocksRaidArena && liveRaid && liveRaid.status === 'active' && liveRaid.hp > 0) {
            const rtx = Number.isFinite(liveRaid.x) ? liveRaid.x / TILE_SIZE : liveRaid.gridX;
            const rty = Number.isFinite(liveRaid.y) ? liveRaid.y / TILE_SIZE : liveRaid.gridY;
            if (Math.hypot(cxTile - rtx, cyTile - rty) < 6.4) {
              blocksRaidArena = true;
            }
          }
          if (blocksRaidArena) continue;
        }
        const objScale = spanTilesW >= 5 ? tilePx * 1.08 : tilePx * 1.14;
        const cx = (cl.bx0 + cl.bx1 + 1) * 0.5;
        const footTy = cl.by1 + 0.85;
        const { sx, sy } = proj.worldToScreen(cx, footTy);
        const spanW = spanTilesW * objScale;
        const spanH = spanTilesH * objScale;
        if (sx + spanW * 0.6 < -48 || sx - spanW * 0.6 > vw + 48 || sy + 24 < -48 || sy - spanH > vh + 48) {
          continue;
        }

        let hasAnimatedTile = false;
        if (world?.animated) {
          for (let i = 0; i < cl.tiles.length; i++) {
            const animDef = world.animated[String(cl.tiles[i].tid)];
            if (animDef && animDef.l > 1) {
              hasAnimatedTile = true;
              break;
            }
          }
        }

        let hdPropImg: HTMLImageElement | null = null;
        let hdPropKind: 'tree' | 'rock' | 'house' | null = null;
        let hdScaleW = 1.15;
        let hdScaleH = 1.18;

        // Classify legacy BrowserQuest standing tile clusters and replace with crisp Nano Banana 3 Zelda-chibi HD assets
        if (!hasAnimatedTile && cl.tiles.length > 0) {
          let oakTreeHits = 0;
          let pineTreeHits = 0;
          let palmTreeHits = 0;
          let cliffRockHits = 0;
          let cobblePadHits = 0;
          let obeliskHits = 0;
          let cactusHits = 0;
          let cryptArchHits = 0;
          let marbleColHits = 0;
          let houseHits = 0;
          for (let i = 0; i < cl.tiles.length; i++) {
            const z = cl.tiles[i].tid - 1;
            if (z < 0) continue;
            const c = z % tilesetCols;
            const r = Math.floor(z / tilesetCols);
            if (c >= 12 && c <= 15 && r >= 10 && r <= 14) {
              oakTreeHits++;
            } else if (c >= 12 && c <= 15 && r >= 40 && r <= 44) {
              pineTreeHits++;
            } else if ((c >= 12 && c <= 19 && r >= 70 && r <= 79) || (c <= 4 && r >= 92 && r <= 96)) {
              palmTreeHits++;
            } else if (c >= 16 && c <= 19 && r >= 0 && r <= 4) {
              cliffRockHits++;
            } else if (c === 0 && (r === 5 || r === 6)) {
              obeliskHits++;
            } else if ((c === 11 || c === 12) && (r === 16 || r === 17)) {
              cactusHits++;
            } else if (c >= 16 && c <= 19 && r >= 92 && r <= 96) {
              cryptArchHits++;
            } else if (c <= 4 && r >= 80 && r <= 84) {
              marbleColHits++;
            } else if (c >= 14 && c <= 15 && r >= 20 && r <= 21) {
              cobblePadHits++;
            } else if ((c <= 11 && r >= 0 && r <= 19) || (c >= 12 && r >= 78 && r <= 82)) {
              houseHits++;
            }
          }
          const totalT = cl.tiles.length;
          const posHash = Math.abs((cl.bx0 * 31 + cl.by0 * 17) | 0);
          const cxT = (cl.bx0 + cl.bx1 + 1) * 0.5;
          const cyT = (cl.by0 + cl.by1 + 1) * 0.5;
          const r7 = (world?.regions || []).find((rg: any) => rg?.id === 7);
          const inBlackSwamp = r7
            ? cxT >= r7.x && cxT < r7.x + r7.w && cyT >= r7.y && cyT < r7.y + r7.h
            : cxT >= 66 && cxT < 126 && cyT >= 2 && cyT < 46;
          if (oakTreeHits >= Math.max(3, totalT * 0.45)) {
            hdPropImg =
              (inBlackSwamp ? getDiaZeldaPropImage('prop_swamp_tree') : null) ||
              getDiaZeldaPropImage('prop_oak_tree') ||
              engine.assets?.images?.get('elwin-oak-tree') ||
              null;
            hdPropKind = 'tree';
            hdScaleW = 1.24;
            hdScaleH = 1.22;
          } else if (pineTreeHits >= Math.max(2, totalT * 0.45)) {
            hdPropImg =
              (inBlackSwamp ? getDiaZeldaPropImage('prop_swamp_tree') : null) ||
              getDiaZeldaPropImage('prop_pine_tree') ||
              null;
            hdPropKind = 'tree';
            hdScaleW = 1.22;
            hdScaleH = 1.24;
          } else if (palmTreeHits >= Math.max(2, totalT * 0.45)) {
            hdPropImg = getDiaZeldaPropImage('prop_desert_palm') || null;
            hdPropKind = 'tree';
            hdScaleW = 1.25;
            hdScaleH = 1.25;
          } else if (cryptArchHits >= Math.max(2, totalT * 0.45)) {
            hdPropImg = getDiaUiVfxImage('prop_crypt_archway');
            hdPropKind = 'house';
            hdScaleW = 1.32;
            hdScaleH = 1.24;
          } else if (marbleColHits >= Math.max(2, totalT * 0.45)) {
            hdPropImg = getDiaUiVfxImage('prop_marble_column');
            hdPropKind = 'rock';
            hdScaleW = 1.55;
            hdScaleH = 1.38;
          } else if (obeliskHits >= Math.max(1, totalT * 0.5)) {
            hdPropImg = getDiaUiVfxImage('prop_world_obelisk');
            hdPropKind = 'rock';
            hdScaleW = 2.05;
            hdScaleH = 1.42;
          } else if (cactusHits >= Math.max(2, totalT * 0.5)) {
            hdPropImg = getDiaUiVfxImage('prop_desert_cactus');
            hdPropKind = 'tree';
            hdScaleW = 1.38;
            hdScaleH = 1.48;
          } else if (cliffRockHits >= Math.max(2, totalT * 0.4)) {
            hdPropImg =
              spanTilesW >= 2 || spanTilesH >= 2
                ? getDiaZeldaPropImage('prop_cliff_rock') || getDiaZeldaPropImage('prop_moss_rocks')
                : getDiaZeldaPropImage('prop_moss_rocks') || getDiaZeldaPropImage('prop_cliff_rock');
            hdPropKind = 'rock';
            hdScaleW = 1.18;
            hdScaleH = 1.14;
          } else if (cobblePadHits >= Math.max(2, totalT * 0.6)) {
            // Flat stone plaza tiles accidentally promoted into standing cluster: skip noisy sprite
            continue;
          } else if (spanTilesW >= 3 && spanTilesH >= 3 && houseHits >= Math.max(4, totalT * 0.35)) {
            const housePool: Array<HTMLImageElement | null> = [
              getDiaZeldaPropImage('prop_cottage_stone'),
              getDiaZeldaPropImage('prop_cottage_wood'),
              engine.assets?.images?.get('elwin-house-red') || null,
              engine.assets?.images?.get('elwin-house-blue') || null,
            ].filter(Boolean);
            if (housePool.length > 0) {
              hdPropImg = housePool[posHash % housePool.length];
              hdPropKind = 'house';
              hdScaleW = 1.22;
              hdScaleH = 1.2;
            }
          }
        }

        let bakedCanvas: HTMLCanvasElement | null = null;
        if (!hdPropImg && !hasAnimatedTile) {
          const ck = `${tilesheetW}:${cl.bx0},${cl.by0},${cl.bx1},${cl.by1}:${cl.tiles.length}`;
          bakedCanvas = state.clusterSpriteCache.get(ck) || null;
          if (!bakedCanvas) {
            if (state.clusterSpriteCache.size >= 160) {
              state.clusterSpriteCache.clear();
            }
            const off = document.createElement('canvas');
            off.width = spanTilesW * artTile;
            off.height = spanTilesH * artTile;
            const octx = off.getContext('2d');
            if (octx) {
              for (let i = 0; i < cl.tiles.length; i++) {
                const t = cl.tiles[i];
                const tileId = t.tid - 1;
                if (tileId < 0) continue;
                const srcX = (tileId % tilesetCols) * artTile;
                const srcY = Math.floor(tileId / tilesetCols) * artTile;
                octx.drawImage(
                  tilesheet,
                  srcX,
                  srcY,
                  artTile,
                  artTile,
                  (t.gx - cl.bx0) * artTile,
                  (t.gy - cl.by0) * artTile,
                  artTile,
                  artTile,
                );
              }
              state.clusterSpriteCache.set(ck, off);
              bakedCanvas = off;
            }
          }
        }

        drawQueue.push({
          sortKey: cx + footTy,
          draw: () => {
            if (hdPropImg) {
              const drawW = spanW * hdScaleW;
              const drawH = spanH * hdScaleH;
              const sinkFrac =
                hdPropKind === 'rock' ? 0.115 : hdPropKind === 'house' ? 0.095 : 0.085;
              const shadowY = sy - drawH * (hdPropKind === 'rock' ? 0.035 : 0.025);
              const shadowRx =
                drawW * (hdPropKind === 'tree' ? 0.28 : hdPropKind === 'rock' ? 0.39 : 0.41);
              const shadowRy = Math.max(
                4,
                Math.min(drawH * (hdPropKind === 'tree' ? 0.08 : 0.105), isoH * 0.46),
              );
              // Subtle feathered contact shadow right beneath base/roots
              drawSoftContactShadow(ctx, sx, shadowY, shadowRx * 1.12, shadowRy * 0.96, 0.68);

              ctx.drawImage(
                hdPropImg,
                sx - drawW * 0.5,
                sy - drawH + drawH * sinkFrac,
                drawW,
                drawH,
              );
            } else {
              // Subtle feathered contact shadow for legacy tilesheet clusters
              drawSoftContactShadow(ctx, sx, sy - 2, spanW * 0.42, Math.max(4, Math.min(spanH * 0.12, isoH * 0.44)), 0.62);
              if (bakedCanvas) {
                ctx.drawImage(bakedCanvas, sx - spanW * 0.5, sy - spanH, spanW, spanH);
              } else {
                for (let i = 0; i < cl.tiles.length; i++) {
                  const t = cl.tiles[i];
                  let tileId = t.tid - 1;
                  if (tileId < 0) continue;
                  const animDef = world?.animated?.[String(t.tid)];
                  if (animDef && animDef.l > 1) {
                    const delay = animDef.d || 160;
                    tileId += Math.floor(sceneTime / delay + (t.gx * 2 + t.gy) / 3) % animDef.l;
                  }
                  const srcX = (tileId % tilesetCols) * artTile;
                  const srcY = Math.floor(tileId / tilesetCols) * artTile;
                  const dx = (t.gx - cx) * objScale;
                  const dy = (t.gy - (cl.by1 + 1)) * objScale;
                  ctx.drawImage(
                    tilesheet,
                    srcX,
                    srcY,
                    artTile,
                    artTile,
                    sx + dx,
                    sy + dy,
                    Math.ceil(objScale) + 0.5,
                    Math.ceil(objScale) + 0.5,
                  );
                }
              }
            }
          },
        });
      }
    }

    // 2c. Sealed Gates (Bespoke 2K Obsidian & Amber-Crystal Rune Barrier Pylons)
    const gatePulse = sceneTime > 0 ? 0.5 + Math.sin(sceneTime / 190) * 0.18 : 0.58;
    const gatePylonImg = getDiaUiVfxImage('prop_sealed_gate_pillar');
    for (const gate of world?.gates || []) {
      if (typeof engine.isGateUnlocked === 'function' && engine.isGateUnlocked(gate)) continue;
      for (const [gx, gy] of gate.tiles || []) {
        if (gx < minTx || gx > maxTx || gy < minTy || gy > maxTy) continue;
        const { sx, sy } = proj.worldToScreen(gx + 0.5, gy + 0.5);
        drawQueue.push({
          sortKey: gx + gy + 0.72,
          draw: () => {
            if (gatePylonImg) {
              const pw = tilePx * 2.15;
              const glowR = tilePx * 1.15;
              const aura = ctx.createRadialGradient(sx, sy - pw * 0.56, 2, sx, sy - pw * 0.56, glowR);
              aura.addColorStop(0, `rgba(251, 191, 36, ${(gatePulse * 0.52).toFixed(2)})`);
              aura.addColorStop(0.55, `rgba(220, 38, 38, ${(gatePulse * 0.24).toFixed(2)})`);
              aura.addColorStop(1, 'rgba(220, 38, 38, 0)');
              ctx.fillStyle = aura;
              ctx.beginPath();
              ctx.arc(sx, sy - pw * 0.56, glowR, 0, Math.PI * 2);
              ctx.fill();

              drawSoftContactShadow(ctx, sx, sy + tilePx * 0.06, pw * 0.3, pw * 0.1, 0.66);
              ctx.drawImage(gatePylonImg, sx - pw * 0.5, sy - pw * 0.88, pw, pw);
            } else {
              drawIsoWallBlock(
                ctx,
                sx,
                sy,
                halfW * 0.92,
                halfH * 0.92,
                isoH * 1.1,
                `rgba(250, 204, 21, ${(gatePulse * 0.7).toFixed(2)})`,
                `rgba(185, 28, 28, ${(gatePulse * 0.8).toFixed(2)})`,
                `rgba(127, 29, 29, ${(gatePulse * 0.85).toFixed(2)})`,
                'rgba(254, 240, 138, 0.9)',
              );
            }
          },
        });
      }
    }

    // 2c-2. Upright 2.5D Generated Campfires (upgraded to Zelda-chibi campfire)
    if (campfires.length > 0) {
      const cfImg = getDiaZeldaPropImage('prop_campfire') || getDiaCampfireImg();
      for (const cf of campfires) {
        if (cf.gx < minTx - 2 || cf.gx > maxTx + 2 || cf.gy < minTy - 2 || cf.gy > maxTy + 2) continue;
        const { sx, sy } = proj.worldToScreen(cf.gx + 0.5, cf.gy + 0.5);
        drawQueue.push({
          sortKey: cf.gx + cf.gy + 0.72,
          draw: () => {
            const glowR = tilePx * 1.35;
            const glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, glowR);
            glow.addColorStop(0, 'rgba(255, 175, 64, 0.34)');
            glow.addColorStop(0.55, 'rgba(249, 115, 22, 0.16)');
            glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.ellipse(sx, sy, glowR, glowR * 0.5, 0, 0, Math.PI * 2);
            ctx.fill();

            drawSoftContactShadow(ctx, sx, sy + tilePx * 0.06, tilePx * 0.64, tilePx * 0.24, 0.62);

            if (cfImg) {
              const cw = tilePx * 1.75;
              const ch = cw * (cfImg.naturalHeight / Math.max(1, cfImg.naturalWidth));
              ctx.drawImage(cfImg, sx - cw * 0.5, sy - ch * 0.8 + tilePx * 0.16, cw, ch);
            }
          },
        });
      }
    }

    // 2d. SNSHero World Landmarks (with grounded shadow)
    for (const lm of world?.landmarks || []) {
      if (lm.x + lm.wTiles < minTx - 2 || lm.x > maxTx + 2 || lm.y + lm.hTiles < minTy - 2 || lm.y > maxTy + 2) continue;
      const img = engine.assets?.images?.get(`bldg-${lm.key}`) || engine.assets?.images?.get(lm.key);
      if (!img || !img.complete || img.naturalWidth <= 0) continue;
      const cx = lm.x + lm.wTiles * 0.5;
      const cy = lm.y + lm.hTiles * 0.5;
      const { sx, sy } = proj.worldToScreen(cx, cy);
      const dw = lm.wTiles * tilePx * 1.25;
      const dh = dw * (img.naturalHeight / Math.max(1, img.naturalWidth));
      drawQueue.push({
        sortKey: cx + cy + lm.hTiles * 0.35,
        draw: () => {
          drawGroundedBuildingShadow(ctx, sx, sy, dw, dh, 'rgba(15, 23, 42, 0.36)');
          ctx.drawImage(img, sx - dw * 0.5, sy - dh * 0.80, dw, dh);
        },
      });
    }

    // 2e. SNSHero World Props (with grounded shadow)
    for (const pr of world?.props || []) {
      if (pr.x < minTx - 2 || pr.x > maxTx + 2 || pr.y < minTy - 2 || pr.y > maxTy + 2) continue;
      const img = engine.assets?.images?.get(pr.key) || engine.assets?.images?.get(`bldg-${pr.key}`);
      if (!img || !img.complete || img.naturalWidth <= 0) continue;
      const { sx, sy } = proj.worldToScreen(pr.x + 0.5, pr.y + 0.5);
      const sc = (pr.scaleTiles || 1.6) * tilePx;
      const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
      const dw = sc * aspect;
      const dh = sc;
      drawQueue.push({
        sortKey: pr.x + pr.y + 0.78,
        draw: () => {
          drawSoftContactShadow(ctx, sx, sy + 2, dw * 0.4, Math.max(4, dh * 0.12), 0.62);
          ctx.drawImage(img, sx - dw * 0.5, sy - dh * 0.88, dw, dh);
        },
      });
    }

    // 2f. Siege Castle Building (lazy-loaded /quest-assets/buildings/siege_castle.webp)
    if (world?.siegeCastle) {
      const sc = world.siegeCastle;
      const cx = sc.x + sc.w * 0.5;
      const cy = sc.y + sc.h * 0.5;
      if (cx >= minTx - 16 && cx <= maxTx + 16 && cy >= minTy - 16 && cy <= maxTy + 16) {
        const cImg = getDiaSiegeCastleImg(engine);
        const { sx, sy } = proj.worldToScreen(cx, cy);
        const dw = sc.w * tilePx * 0.82;
        const dh = cImg ? dw * (cImg.naturalHeight / Math.max(1, cImg.naturalWidth)) : sc.h * tilePx * 0.82;
        drawQueue.push({
          sortKey: cx + cy + 2,
          draw: () => {
            drawSoftContactShadow(ctx, sx, sy + tilePx * 0.35, dw * 0.46, Math.max(10, dh * 0.14), 0.74);
            if (cImg) {
              ctx.drawImage(cImg, sx - dw * 0.5, sy - dh * 0.72, dw, dh);
            }
            const label = engine.lang === 'ko' ? sc.nameKo : sc.nameEn;
            drawNameplateAndHp(ctx, sx, sy - dh * 0.76, label, '#fef3c7', '#f59e0b', zoom);
          },
        });
      }
    }

    // 2g. 4 Field Town-Management Houses
    engine.fieldTownHouseHitRects = [];
    const fieldTownState = loadTownState();
    const FIELD_TOWN_HOUSES: Array<{ id: TownDistrictId; assetKey: string; tileX: number; tileY: number; flagColor: string }> = [
      { id: 'hall', assetKey: 'town-hall', tileX: 132.5, tileY: 211.5, flagColor: '#f59e0b' },
      { id: 'mine', assetKey: 'frost-mine', tileX: 142.5, tileY: 212.5, flagColor: '#60a5fa' },
      { id: 'farm', assetKey: 'elwin-farm', tileX: 149.5, tileY: 212.5, flagColor: '#22c55e' },
      { id: 'trade', assetKey: 'harbor-trade', tileX: 156.5, tileY: 215.2, flagColor: '#38bdf8' },
    ];
    for (const cfg of FIELD_TOWN_HOUSES) {
      if (cfg.tileX + 8 < minTx || cfg.tileX - 4 > maxTx || cfg.tileY + 8 < minTy || cfg.tileY - 4 > maxTy) continue;
      const { sx, sy } = proj.worldToScreen(cfg.tileX + 3, cfg.tileY + 3);
      const houseSize = 5.4 * tilePx;
      const def = TOWN_DISTRICT_DEFS[cfg.id];
      const dist = fieldTownState.districts[cfg.id];
      const ready = isDistrictRewardReady(fieldTownState, cfg.id);
      const pendingGold = Math.floor(dist.pendingGold);
      const isSelected = engine.selectedTownDistrictId === cfg.id;

      engine.fieldTownHouseHitRects.push({
        id: cfg.id,
        labelKo: def.nameKo,
        labelEn: def.nameEn,
        x: sx - houseSize * 0.45,
        y: sy - houseSize * 0.85,
        w: houseSize * 0.9,
        h: houseSize * 0.95,
        ready,
        pendingGold,
      });

      const bldgImg = engine.assets?.images?.get(cfg.assetKey);
      drawQueue.push({
        sortKey: cfg.tileX + cfg.tileY + 6.0,
        draw: () => {
          drawGroundedBuildingShadow(ctx, sx, sy, houseSize, houseSize, 'rgba(18, 36, 20, 0.42)');

          if (isSelected || ready) {
            const selPulse = sceneTime > 0 ? 0.65 + 0.35 * Math.sin(sceneTime * 0.008) : 0.85;
            ctx.strokeStyle = isSelected
              ? `rgba(250, 204, 21, ${selPulse.toFixed(2)})`
              : `rgba(52, 211, 153, ${selPulse.toFixed(2)})`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(sx, sy - houseSize * 0.08, houseSize * 0.46, Math.max(8, houseSize * 0.15), 0, 0, Math.PI * 2);
            ctx.stroke();
          }

          if (bldgImg && bldgImg.complete && bldgImg.naturalWidth > 0) {
            ctx.drawImage(bldgImg, sx - houseSize * 0.5, sy - houseSize * 0.82, houseSize, houseSize);
          }

          const label = `${engine.lang === 'ko' ? def.nameKo : def.nameEn} Lv.${dist.level}${ready ? ' ★' : ''}`;
          ctx.save();
          ctx.font = `900 ${Math.max(10, Math.round(4.6 * zoom))}px ui-monospace, monospace`;
          const sw = Math.max(ctx.measureText(label).width + 16, 68);
          const sh = 20;
          const bx = sx - sw * 0.5;
          const by = sy + 4;
          ctx.fillStyle = isSelected ? '#fef9c3' : '#ddd7c2';
          ctx.fillRect(bx, by, sw, sh);
          ctx.strokeStyle = isSelected ? '#ca8a04' : '#231e19';
          ctx.lineWidth = 2;
          ctx.strokeRect(bx, by, sw, sh);
          ctx.fillStyle = cfg.flagColor;
          ctx.fillRect(bx + 2, by + 2, 4, sh - 4);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#1c1917';
          ctx.fillText(label, sx + 2, by + sh * 0.5 + 0.5);
          ctx.restore();
        },
      });
    }

    // 2g-bis. Base Village Class Altar Building (전직 제단) & Facility Nameplates in 3D Quarter-View
    engine.__diaFieldSanctuaryHitRect = null;
    if ((world?.hubFacilities || []).length > 0 && engine.assets && !engine.assets.images?.has('fac-tavern')) {
      void ensureLandmarkAssetsLoaded(engine.assets);
    }
    for (const fac of world?.hubFacilities || []) {
      if (fac.id === 'class_sanctuary') {
        if (fac.x + 8 < minTx || fac.x - 4 > maxTx || fac.y + 8 < minTy || fac.y - 4 > maxTy) continue;
        const { sx, sy } = proj.worldToScreen(fac.x + 3, fac.y + 3);
        const door = proj.worldToScreen(fac.doorX + 0.5, fac.doorY + 0.5);
        const size = 5.4 * tilePx;
        const bImg =
          engine.assets?.images?.get('elwin-house-gold') ||
          engine.assets?.images?.get('town-hall');
        engine.__diaFieldSanctuaryHitRect = {
          x: sx - size * 0.48,
          y: sy - size * 0.88,
          w: size * 0.96,
          h: size * 0.98,
        };
        drawQueue.push({
          sortKey: fac.x + fac.y + 6.0,
          draw: () => {
            drawIsoDiamondOutline(
              ctx,
              door.sx,
              door.sy,
              halfW * 0.85,
              halfH * 0.85,
              'rgba(16, 185, 129, 0.9)',
              'rgba(16, 185, 129, 0.24)',
              1.8,
            );
            drawGroundedBuildingShadow(ctx, sx, sy, size, size);
            const pulse = sceneTime > 0 ? 0.65 + 0.35 * Math.sin(sceneTime * 0.006) : 0.85;
            const wpSeal = getDiaUiVfxImage('vfx_waypoint_circle');
            if (wpSeal) {
              ctx.save();
              ctx.translate(sx, sy - size * 0.06);
              ctx.scale(1, 0.5);
              ctx.rotate((sceneTime || 0) * 0.0005);
              ctx.globalAlpha = 0.52 + 0.25 * pulse;
              const sealD = size * 0.92;
              ctx.drawImage(wpSeal, -sealD * 0.5, -sealD * 0.5, sealD, sealD);
              ctx.restore();
            } else {
              ctx.strokeStyle = `rgba(16, 185, 129, ${pulse.toFixed(2)})`;
              ctx.lineWidth = 2.6;
              ctx.beginPath();
              ctx.ellipse(sx, sy - size * 0.08, size * 0.46, Math.max(9, size * 0.15), 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            if (bImg && bImg.complete && bImg.naturalWidth > 0) {
              ctx.drawImage(bImg, sx - size * 0.5, sy - size * 0.82, size, size);
            }
            const label = engine.lang === 'ko' ? '전직 제단' : 'Class Altar';
            drawNameplateAndHp(ctx, sx, sy - size * 0.86, label, '#a7f3d0', '#10b981', zoom);
          },
        });
      } else {
        if (fac.x + 8 < minTx || fac.x - 4 > maxTx || fac.y + 10 < minTy || fac.y - 4 > maxTy) continue;
        const anchorY = Math.max(fac.y + 5.2, (fac.doorY ?? fac.y + 8) - 1.5);
        const { sx, sy } = proj.worldToScreen(fac.x + 3.5, anchorY);
        const door = proj.worldToScreen(fac.doorX + 0.5, fac.doorY + 0.5);
        const size = 6.6 * tilePx;
        const bImg = engine.assets?.images?.get(`fac-${fac.id}`);
        const label = engine.lang === 'ko' ? fac.labelKo : fac.labelEn;
        drawQueue.push({
          sortKey: fac.x + anchorY + 2.5,
          draw: () => {
            if (bImg && bImg.complete && bImg.naturalWidth > 0) {
              drawIsoDiamondOutline(
                ctx,
                door.sx,
                door.sy,
                halfW * 0.8,
                halfH * 0.8,
                'rgba(250, 204, 21, 0.85)',
                'rgba(250, 204, 21, 0.22)',
                1.5,
              );
              drawGroundedBuildingShadow(ctx, sx, sy, size, size);
              ctx.drawImage(bImg, sx - size * 0.5, sy - size * 0.82, size, size);
              drawNameplateAndHp(ctx, sx, sy - size * 0.86, label, '#fef3c7', fac.flagColor || '#f59e0b', zoom);
            } else {
              drawNameplateAndHp(ctx, sx, sy - tilePx * 2.2, label, '#fef3c7', fac.flagColor || '#f59e0b', zoom);
            }
          },
        });
      }
    }

    // 2g-ter. Map-Wide Christmas Festival Decorations & Elwin Town-Square 2K Starlight Fountain
    {
      const hubX = world?.hubSpawn?.x ?? 62;
      const hubY = world?.hubSpawn?.y ?? 42;
      // Seamless Open-World Elwin Base Village Centerpiece Starlight Fountain (clear of spawn, Tavern & Ranking Tower)
      const fTx = hubX - 4.0;
      const fTy = hubY - 1.8;
      if (fTx >= minTx - 5 && fTx <= maxTx + 5 && fTy >= minTy - 5 && fTy <= maxTy + 5) {
        const fPos = proj.worldToScreen(fTx + 0.5, fTy + 0.5);
        drawQueue.push({
          sortKey: fTx + fTy + 0.72,
          draw: () => {
            const fImg = getDiaUiVfxImage('prop_elwin_fountain');
            if (!fImg) return;
            const fw = 3.2 * tilePx;
            const pulse = 0.86 + 0.14 * Math.sin(now * 0.004);
            const waterGlow = ctx.createRadialGradient(
              fPos.sx,
              fPos.sy - fw * 0.24,
              2,
              fPos.sx,
              fPos.sy - fw * 0.24,
              fw * 0.54 * pulse,
            );
            waterGlow.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
            waterGlow.addColorStop(0.6, 'rgba(125, 211, 252, 0.10)');
            waterGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = waterGlow;
            ctx.beginPath();
            ctx.ellipse(fPos.sx, fPos.sy - fw * 0.16, fw * 0.54 * pulse, fw * 0.26 * pulse, 0, 0, Math.PI * 2);
            ctx.fill();

            drawSoftContactShadow(ctx, fPos.sx, fPos.sy + tilePx * 0.06, fw * 0.44, fw * 0.15, 0.62);
            ctx.drawImage(fImg, fPos.sx - fw * 0.5, fPos.sy - fw * 0.86, fw, fw);
          },
        });
      }
      const xmasSpots: Array<{ tx: number; ty: number; scale: number; withGifts?: boolean }> = [
        { tx: hubX + 4.2, ty: hubY + 9.8, scale: 0.96, withGifts: true },   // Between Tavern & Farm Altar
        { tx: hubX - 16.8, ty: hubY + 10.8, scale: 0.98, withGifts: true }, // West plaza (Supply/Colosseum)
        { tx: hubX + 15.8, ty: hubY + 10.6, scale: 0.96, withGifts: false }, // East plaza (Arcade)
        { tx: hubX - 1.5, ty: hubY - 3.8, scale: 1.0, withGifts: true },    // North plaza (Ranking/Inf Tower)
      ];
      for (const wp of world?.waypoints || []) {
        if (typeof wp.x === 'number' && typeof wp.y === 'number') {
          xmasSpots.push({ tx: wp.x + 3.2, ty: wp.y - 1.6, scale: 0.92, withGifts: wp.regionId % 2 === 0 });
        }
      }
      const giftsImg = getXmasPropImg('xmas_gifts');
      for (const sp of xmasSpots) {
        if (sp.tx < minTx - 4 || sp.tx > maxTx + 4 || sp.ty < minTy - 4 || sp.ty > maxTy + 4) continue;
        const { sx, sy } = proj.worldToScreen(sp.tx + 0.5, sp.ty + 0.5);
        drawQueue.push({
          sortKey: sp.tx + sp.ty + 0.72,
          draw: () => {
            drawXmasTreeWithGlow(ctx, sx, sy, tilePx, now, sp.scale);
            if (sp.withGifts && giftsImg) {
              const gw = 1.45 * tilePx * sp.scale;
              ctx.drawImage(giftsImg, sx + gw * 0.28, sy - gw * 0.62, gw, gw);
            }
          },
        });
      }
    }

    // 2h. World Vehicle Spots (Harbor docks aligned to ocean edge + screen-space click hitboxes)
    const vehicleHitRects: Array<{ spot: (typeof WORLD_VEHICLE_SPOTS)[number]; dockTx: number; dockTy: number; x: number; y: number; w: number; h: number }> = [];
    engine.__diaVehicleSpotHitRects = vehicleHitRects;
    let needVehicleLoad = false;
    for (const spot of WORLD_VEHICLE_SPOTS) {
      const isShip = spot.kind === 'ship';
      const anchor = isShip ? getShipDockRenderAnchor(world, spot) : null;
      const refTx = anchor ? anchor.dockX : spot.x + 0.5;
      const refTy = anchor ? anchor.dockY : spot.y + 0.5;
      if (refTx < minTx - 5 || refTx > maxTx + 5 || refTy < minTy - 5 || refTy > maxTy + 5) continue;

      const primaryKey =
        spot.kind === 'ship'
          ? 'veh-harbor_dock'
          : spot.kind === 'paraglider'
            ? 'veh-cliff_launch'
            : `veh-${spot.kind}`;
      const primaryImg = engine.assets?.images?.get(primaryKey) || engine.assets?.images?.get(`veh-${spot.kind}`);
      const shipImg = isShip ? engine.assets?.images?.get('veh-ship') : undefined;
      if (!primaryImg || (isShip && !shipImg)) needVehicleLoad = true;

      const { sx, sy } = proj.worldToScreen(refTx, refTy);
      const shipPos = anchor ? proj.worldToScreen(anchor.shipX, anchor.shipY) : null;
      const hitLeft = Math.min(sx, shipPos ? shipPos.sx : sx) - tilePx * 1.9;
      const hitRight = Math.max(sx, shipPos ? shipPos.sx : sx) + tilePx * 1.9;
      const hitTop = Math.min(sy, shipPos ? shipPos.sy : sy) - tilePx * 3.1;
      const hitBottom = Math.max(sy, shipPos ? shipPos.sy : sy) + tilePx * 0.9;
      vehicleHitRects.push({
        spot,
        dockTx: Math.round(refTx),
        dockTy: Math.round(refTy),
        x: hitLeft,
        y: hitTop,
        w: hitRight - hitLeft,
        h: hitBottom - hitTop,
      });

      drawQueue.push({
        sortKey: refTx + refTy + 0.75,
        draw: () => {
          drawIsoDiamondOutline(ctx, sx, sy, halfW * 0.9, halfH * 0.9, 'rgba(56, 189, 248, 0.82)', 'rgba(56, 189, 248, 0.18)', 1.6);
          if (primaryImg && primaryImg.complete && primaryImg.naturalWidth > 0) {
            const vw = (isShip || spot.kind === 'carriage' ? 2.9 : 2.5) * tilePx;
            const vh = vw * (primaryImg.naturalHeight / Math.max(1, primaryImg.naturalWidth));
            ctx.drawImage(primaryImg, sx - vw * 0.5, sy - vh * 0.78, vw, vh);
          }
          if (isShip && shipPos && shipImg && shipImg.complete && shipImg.naturalWidth > 0) {
            const bob = sceneTime > 0 ? Math.sin(sceneTime * 0.003 + spot.x) * (2.2 * zoom) : 0;
            const sw = 2.75 * tilePx;
            const sh = sw * (shipImg.naturalHeight / Math.max(1, shipImg.naturalWidth));
            drawSoftContactShadow(ctx, shipPos.sx, shipPos.sy + tilePx * 0.12, sw * 0.38, sh * 0.12, 0.64);
            ctx.drawImage(shipImg, shipPos.sx - sw * 0.5, shipPos.sy - sh * 0.8 + bob, sw, sh);
          }
          const vLabel = engine.lang === 'ko' ? spot.nameKo : spot.nameEn;
          drawNameplateAndHp(ctx, sx, sy - tilePx * 2.35, vLabel, '#a7f3d0', '#10b981', zoom);
        },
      });
    }
    if (needVehicleLoad && engine.assets) {
      void ensureVehicleAssetsLoaded(engine.assets);
    }

    // 2i. Swirling Portal Visual
    if (engine.portalVisual && now - engine.portalVisual.createdAt < 2500 && typeof engine.drawDiabloPortal === 'function') {
      const { sx, sy } = proj.worldToScreen(engine.portalVisual.x + 0.5, engine.portalVisual.y + 0.5);
      drawQueue.push({
        sortKey: engine.portalVisual.x + engine.portalVisual.y + 0.8,
        draw: () => engine.drawDiabloPortal(ctx, sx, sy, tilePx, engine.portalVisual.color, now),
      });
    }

    // 2j. Chests (upgraded to Zelda-chibi treasure chest!)
    const zeldaChestImg = getDiaZeldaPropImage('prop_chest');
    const chestImg = engine.assets?.images?.get('chest');
    for (const chest of engine.chests || []) {
      if (chest.opened) continue;
      if (chest.gridX < minTx - 1 || chest.gridX > maxTx + 1 || chest.gridY < minTy - 1 || chest.gridY > maxTy + 1) continue;
      const { sx, sy } = proj.worldToScreen(chest.gridX + 0.5, chest.gridY + 0.5);
      drawQueue.push({
        sortKey: chest.gridX + chest.gridY + 0.65,
        draw: () => {
          drawSoftContactShadow(ctx, sx, sy + 2, tilePx * 0.44, tilePx * 0.14, 0.62);
          if (zeldaChestImg) {
            const sz = tilePx * 1.28;
            ctx.drawImage(zeldaChestImg, sx - sz * 0.5, sy - sz * 0.84, sz, sz);
          } else if (chestImg && chestImg.complete && chestImg.naturalWidth > 0) {
            const sz = tilePx * 1.15;
            ctx.drawImage(chestImg, 0, 0, chestImg.naturalWidth, chestImg.naturalHeight, sx - sz * 0.5, sy - sz * 0.82, sz, sz);
          }
        },
      });
    }

    // 2k. Ground Items (including Authentic Diablo II __diaDrop icons, beams & nameplates)
    const d2ImgCache: Record<string, HTMLImageElement> =
      (engine.__diaDropImgCache = engine.__diaDropImgCache || {});
    const getD2DropImg = (url?: string): HTMLImageElement | null => {
      if (!url || typeof Image === 'undefined') return null;
      let im = d2ImgCache[url];
      if (!im) {
        im = new Image();
        im.src = url;
        d2ImgCache[url] = im;
      }
      return im.complete && im.naturalWidth > 0 ? im : null;
    };

    const sparksImg = engine.assets?.images?.get('sparks');
    const sparksFrame = sceneTime > 0 ? Math.floor(sceneTime / 120) % 6 : 0;
    for (const item of engine.items || []) {
      if (item.gridX < minTx - 1 || item.gridX > maxTx + 1 || item.gridY < minTy - 1 || item.gridY > maxTy + 1) continue;
      const { sx, sy } = proj.worldToScreen(item.gridX + 0.5, item.gridY + 0.5);
      const d2 = (item as any).__diaDrop;
      const d2CustomImg = d2 ? getD2DropImg(d2.iconUrl) : null;
      const sprName = getItemSpriteName(item.kind);
      const itemImg = d2CustomImg || engine.assets?.images?.get(sprName);
      const bob = sceneTime > 0 ? Math.sin(sceneTime * 0.005 + item.gridX) * (1.5 * zoom) : 0;
      const isGearDrop =
        Boolean(d2) ||
        item.droppedByPlayerKill ||
        item.fromChest ||
        (item.kind !== 'flask' && item.kind !== 'burger' && item.kind !== 'cake');
      const beamCol = d2
        ? d2.beamColor || 'rgba(212, 175, 55, 0.58)'
        : item.kind === 'goldensword' || item.kind === 'goldenarmor' || item.kind === 'firefox'
          ? 'rgba(251, 146, 60, 0.5)'
          : item.kind === 'redsword' || item.kind === 'redarmor' || item.kind === 'bluesword' || item.kind === 'platearmor'
            ? 'rgba(250, 204, 21, 0.44)'
            : item.droppedByPlayerKill || item.fromChest
              ? 'rgba(56, 189, 248, 0.38)'
              : 'rgba(167, 243, 208, 0.28)';

      drawQueue.push({
        sortKey: item.gridX + item.gridY + 0.68,
        draw: () => {
          if (isGearDrop) {
            const beamHeight = d2 && (d2.kind === 'rune' || d2.item?.rarity === 'unique' || d2.item?.rarity === 'set' || d2.item?.rarity === 'runeword')
              ? tilePx * 2.8
              : tilePx * 2.0;
            const lGrad = ctx.createLinearGradient(sx, sy - beamHeight, sx, sy);
            lGrad.addColorStop(0, 'rgba(0,0,0,0)');
            lGrad.addColorStop(1, beamCol);
            ctx.fillStyle = lGrad;
            ctx.fillRect(sx - tilePx * 0.16, sy - beamHeight, tilePx * 0.32, beamHeight);
          }
          drawSoftContactShadow(ctx, sx, sy + 2, tilePx * 0.34, tilePx * 0.11, 0.6);
          if (d2CustomImg) {
            const sz = tilePx * 1.15;
            ctx.drawImage(d2CustomImg, sx - sz * 0.5, sy - sz * 0.88 + bob, sz, sz);
          } else if (itemImg && itemImg.complete && itemImg.naturalWidth > 0) {
            const ih = itemImg.naturalHeight || 16;
            const iw = itemImg.naturalWidth >= ih * 2 ? ih : itemImg.naturalWidth || 16;
            const sz = tilePx * 1.05;
            ctx.drawImage(itemImg, 0, 0, iw, ih, sx - sz * 0.5, sy - sz * 0.85 + bob, sz, sz);
          }
          if (sparksImg && sparksImg.complete && sparksImg.naturalWidth > 0) {
            ctx.drawImage(sparksImg, sparksFrame * 16, 0, 16, 16, sx - tilePx * 0.5, sy - tilePx * 0.85, tilePx, tilePx);
          }
          if (d2) {
            const lbl = engine.lang === 'en' ? d2.labelEn : d2.labelKo;
            drawNameplateAndHp(
              ctx,
              sx,
              sy - tilePx * 1.18 + bob,
              lbl,
              d2.groundColor || '#f5d67b',
              d2.beamColor || '#d4af37',
              zoom,
            );
          }
        },
      });
    }

    // 2l. Raid Ground Loot Drops
    for (const drop of engine.raidGroundDrops || []) {
      if (drop.collected) continue;
      if (drop.gridX < minTx - 2 || drop.gridX > maxTx + 2 || drop.gridY < minTy - 2 || drop.gridY > maxTy + 2) continue;
      const { sx, sy } = proj.worldToScreen(drop.gridX + 0.5, drop.gridY + 0.5);
      drawQueue.push({
        sortKey: drop.gridX + drop.gridY + 0.72,
        draw: () => {
          const beamH = tilePx * 3.0;
          const col = drop.rarity === 'mythic' ? 'rgba(249, 115, 22, 0.78)' : 'rgba(192, 132, 252, 0.68)';
          const grad = ctx.createLinearGradient(sx, sy - beamH, sx, sy);
          grad.addColorStop(0, 'rgba(0,0,0,0)');
          grad.addColorStop(1, col);
          ctx.fillStyle = grad;
          ctx.fillRect(sx - tilePx * 0.16, sy - beamH, tilePx * 0.32, beamH);
          const dropLabel = drop.label || (engine.lang === 'ko' ? drop.item?.nameKo : drop.item?.nameEn) || 'RAID LOOT';
          drawNameplateAndHp(ctx, sx, sy - tilePx * 1.1, dropLabel, '#fed7aa', '#f97316', zoom);
        },
      });
    }

    // 2l-bis. Field Stage Boss Line Blast & Blink Strike Telegraphs
    const fieldBossTels: any[] | undefined = engine.__diaFieldBossTelegraphs;
    if (fieldBossTels && fieldBossTels.length > 0) {
      for (const ft of fieldBossTels) {
        const progress = Math.max(0, Math.min(1, (now - ft.startedAt) / Math.max(1, ft.endsAt - ft.startedAt)));
        drawQueue.push({
          sortKey: ft.x + ft.y + 0.12,
          draw: () => {
            ctx.save();
            if (ft.kind === 'line_beam') {
              const ux = Math.cos(ft.angle);
              const uy = Math.sin(ft.angle);
              const nx = -uy * ft.halfWidthTiles;
              const ny = ux * ft.halfWidthTiles;
              const cx = ft.x + 0.5;
              const cy = ft.y + 0.5;
              const p0 = proj.worldToScreen(cx + nx, cy + ny);
              const p1 = proj.worldToScreen(cx + ux * ft.lengthTiles + nx, cy + uy * ft.lengthTiles + ny);
              const p2 = proj.worldToScreen(cx + ux * ft.lengthTiles - nx, cy + uy * ft.lengthTiles - ny);
              const p3 = proj.worldToScreen(cx - nx, cy - ny);
              ctx.fillStyle = 'rgba(249, 115, 22, 0.22)';
              ctx.beginPath();
              ctx.moveTo(p0.sx, p0.sy);
              ctx.lineTo(p1.sx, p1.sy);
              ctx.lineTo(p2.sx, p2.sy);
              ctx.lineTo(p3.sx, p3.sy);
              ctx.closePath();
              ctx.fill();
              const f1 = proj.worldToScreen(cx + ux * ft.lengthTiles * progress + nx, cy + uy * ft.lengthTiles * progress + ny);
              const f2 = proj.worldToScreen(cx + ux * ft.lengthTiles * progress - nx, cy + uy * ft.lengthTiles * progress - ny);
              ctx.fillStyle = 'rgba(249, 115, 22, 0.34)';
              ctx.beginPath();
              ctx.moveTo(p0.sx, p0.sy);
              ctx.lineTo(f1.sx, f1.sy);
              ctx.lineTo(f2.sx, f2.sy);
              ctx.lineTo(p3.sx, p3.sy);
              ctx.closePath();
              ctx.fill();
              const fireBeamImg = getDiaUiVfxImage('vfx_fire_beam');
              if (fireBeamImg && progress > 0.15) {
                const startMid = proj.worldToScreen(cx, cy);
                const endMid = proj.worldToScreen(cx + ux * ft.lengthTiles * progress, cy + uy * ft.lengthTiles * progress);
                const dxB = endMid.sx - startMid.sx;
                const dyB = endMid.sy - startMid.sy;
                const distB = Math.hypot(dxB, dyB);
                if (distB > 8) {
                  ctx.save();
                  ctx.translate(startMid.sx, startMid.sy);
                  ctx.rotate(Math.atan2(dyB, dxB));
                  ctx.globalCompositeOperation = 'lighter';
                  ctx.globalAlpha = 0.45 + 0.4 * progress;
                  const beamH = Math.max(18, ft.halfWidthTiles * tilePx * 1.45);
                  ctx.drawImage(fireBeamImg, 0, -beamH * 0.5, distB, beamH);
                  ctx.restore();
                }
              }
              ctx.strokeStyle = '#fb923c';
              ctx.lineWidth = Math.max(2, 2 * zoom);
              ctx.setLineDash([7, 5]);
              ctx.beginPath();
              ctx.moveTo(p0.sx, p0.sy);
              ctx.lineTo(p1.sx, p1.sy);
              ctx.lineTo(p2.sx, p2.sy);
              ctx.lineTo(p3.sx, p3.sy);
              ctx.closePath();
              ctx.stroke();
              ctx.setLineDash([]);
            } else {
              const srcP = proj.worldToScreen(ft.x + 0.5, ft.y + 0.5);
              const dstP = proj.worldToScreen(ft.destX + 0.5, ft.destY + 0.5);
              ctx.strokeStyle = 'rgba(192, 132, 252, 0.85)';
              ctx.lineWidth = Math.max(2.2, 2.2 * zoom);
              ctx.setLineDash([6, 5]);
              ctx.beginPath();
              ctx.moveTo(srcP.sx, srcP.sy);
              ctx.lineTo(dstP.sx, dstP.sy);
              ctx.stroke();
              ctx.setLineDash([]);
              const rx = ft.radiusTiles * halfW * 1.4;
              const ry = rx * 0.5;
              const curseSealImg = getDiaUiVfxImage('vfx_curse_sigil') || getDiaUiVfxImage('vfx_act_boss_seal');
              if (curseSealImg) {
                ctx.save();
                ctx.translate(dstP.sx, dstP.sy);
                ctx.scale(1, 0.5);
                ctx.rotate(now * 0.0018);
                ctx.globalAlpha = 0.4 + 0.45 * progress;
                const d = rx * (0.65 + 0.4 * progress) * 2;
                ctx.drawImage(curseSealImg, -d * 0.5, -d * 0.5, d, d);
                ctx.restore();
              } else {
                ctx.fillStyle = 'rgba(168, 85, 247, 0.25)';
                ctx.beginPath();
                ctx.ellipse(dstP.sx, dstP.sy, rx * (0.25 + 0.75 * progress), ry * (0.25 + 0.75 * progress), 0, 0, Math.PI * 2);
                ctx.fill();
              }
              ctx.strokeStyle = '#c084fc';
              ctx.lineWidth = Math.max(2, 2 * zoom);
              ctx.beginPath();
              ctx.ellipse(dstP.sx, dstP.sy, rx, ry, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();
          },
        });
      }
    }

    // 2m. Giant Periodic World Raid Boss (8x3 animated sprite sheet + AoE telegraph + static fallback)
    const raid = engine.worldRaid;
    if (raid && raid.status === 'active' && raid.hp > 0) {
      const raidTx = (Number.isFinite(raid.x) ? raid.x / TILE_SIZE : raid.gridX) + 0.5;
      const raidTy = (Number.isFinite(raid.y) ? raid.y / TILE_SIZE : raid.gridY) + 0.5;
      if (raidTx >= minTx - 8 && raidTx <= maxTx + 8 && raidTy >= minTy - 8 && raidTy <= maxTy + 8) {
        const raidKind = raid.def?.kind;
        const raidSheetKey = raidKind ? `raid_${raidKind}` : '';
        const raidSheet = raidSheetKey ? engine.assets?.sheets?.get(raidSheetKey) : undefined;
        const raidMeta = raidSheetKey ? engine.assets?.sheetsMeta?.[raidSheetKey] : undefined;
        const spriteKey = raid.def?.sprites?.[raid.animState] || raid.def?.sprites?.idle;
        const bossImg =
          (spriteKey ? engine.assets?.images?.get(spriteKey) : undefined) ||
          (raid.def?.sprites?.idle ? engine.assets?.images?.get(raid.def.sprites.idle) : undefined) ||
          engine.assets?.images?.get('boss');
        if (!raidSheet && engine.assets && raidKind) {
          void ensureWorldRaidAssetsLoaded(engine.assets, raidKind);
        }

        const { sx, sy } = proj.worldToScreen(raidTx, raidTy);
        const drawW = (raid.def?.scaleTiles || 4.4) * tilePx;
        drawQueue.push({
          sortKey: raidTx + raidTy + 1.4,
          draw: () => {
            ctx.save();
            const raidLowPerf = engine.perfTier === 'low';
            const isEnraged = Boolean(raid.enraged);
            const staggerVal = Number(raid.stagger) || 0;
            const maxStaggerVal = Math.max(1, Number(raid.maxStagger) || 100);
            const staggerRatio = Math.max(0, Math.min(1, staggerVal / maxStaggerVal));
            const staggerBroken = typeof raid.staggerBrokenUntil === 'number' && raid.staggerBrokenUntil > now;
            const baseY = sy + tilePx * 0.18;

            // 1. Telegraphed Danger Zone (Line Breath / Cross Shockwave / Blink Slam / Circle) — AAA-030 timing & dodge-window readability
            if (raid.aoeChargingUntil > now && raid.def) {
              const chargeDurationMs = isEnraged ? 1300 : 1500;
              const progress = Math.max(0, Math.min(1, 1 - (raid.aoeChargingUntil - now) / chargeDurationMs));
              const dodgeWindowHot = progress >= 0.72;
              const pat = raid.__diaPattern || 'circle';
              const ang = Number(raid.__diaAngle) || 0;
              const drawIsoLane = (lenT: number, hwT: number, a: number, fill: string, stroke: string) => {
                const ux = Math.cos(a);
                const uy = Math.sin(a);
                const nx = -uy * hwT;
                const ny = ux * hwT;
                const cx = raid.aoeCenterX + 0.5;
                const cy = raid.aoeCenterY + 0.5;
                const p0 = proj.worldToScreen(cx + nx, cy + ny);
                const p1 = proj.worldToScreen(cx + ux * lenT + nx, cy + uy * lenT + ny);
                const p2 = proj.worldToScreen(cx + ux * lenT - nx, cy + uy * lenT - ny);
                const p3 = proj.worldToScreen(cx - nx, cy - ny);
                ctx.fillStyle = fill;
                ctx.beginPath();
                ctx.moveTo(p0.sx, p0.sy);
                ctx.lineTo(p1.sx, p1.sy);
                ctx.lineTo(p2.sx, p2.sy);
                ctx.lineTo(p3.sx, p3.sy);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = dodgeWindowHot ? '#fef08a' : stroke;
                ctx.lineWidth = Math.max(2.2, (dodgeWindowHot ? 2.9 : 2.2) * zoom);
                ctx.setLineDash([8, 6]);
                ctx.stroke();
                ctx.setLineDash([]);

                const fillLen = lenT * progress;
                const f1 = proj.worldToScreen(cx + ux * fillLen + nx, cy + uy * fillLen + ny);
                const f2 = proj.worldToScreen(cx + ux * fillLen - nx, cy + uy * fillLen - ny);
                ctx.globalAlpha = dodgeWindowHot ? 0.46 : 0.35;
                ctx.fillStyle = stroke;
                ctx.beginPath();
                ctx.moveTo(p0.sx, p0.sy);
                ctx.lineTo(f1.sx, f1.sy);
                ctx.lineTo(f2.sx, f2.sy);
                ctx.lineTo(p3.sx, p3.sy);
                ctx.closePath();
                ctx.fill();
                ctx.globalAlpha = 1;
                const fireBeamImg = getDiaUiVfxImage('vfx_fire_beam');
                if (fireBeamImg && progress > 0.15) {
                  const sMid = proj.worldToScreen(cx, cy);
                  const eMid = proj.worldToScreen(cx + ux * fillLen, cy + uy * fillLen);
                  const dLen = Math.hypot(eMid.sx - sMid.sx, eMid.sy - sMid.sy);
                  if (dLen > 8) {
                    ctx.save();
                    ctx.translate(sMid.sx, sMid.sy);
                    ctx.rotate(Math.atan2(eMid.sy - sMid.sy, eMid.sx - sMid.sx));
                    ctx.globalCompositeOperation = 'lighter';
                    ctx.globalAlpha = 0.45 + 0.4 * progress;
                    const beamH = Math.max(22, hwT * tilePx * 1.45);
                    ctx.drawImage(fireBeamImg, 0, -beamH * 0.5, dLen, beamH);
                    ctx.restore();
                  }
                }
              };

              if (pat === 'line_beam') {
                drawIsoLane(9.5, 1.65, ang, raid.def.aoeColor || 'rgba(249, 115, 22, 0.25)', raid.def.aoeBorderColor || '#fb923c');
              } else if (pat === 'cross_beam') {
                for (let arm = 0; arm < 4; arm++) {
                  drawIsoLane(8.5, 1.45, ang + (arm * Math.PI) / 2, 'rgba(239, 68, 68, 0.22)', '#f87171');
                }
              } else {
                const aoePos = proj.worldToScreen(raid.aoeCenterX + 0.5, raid.aoeCenterY + 0.5);
                if (pat === 'blink_slam') {
                  ctx.strokeStyle = 'rgba(192, 132, 252, 0.85)';
                  ctx.lineWidth = Math.max(2.4, 2.4 * zoom);
                  ctx.setLineDash([8, 6]);
                  ctx.beginPath();
                  ctx.moveTo(sx, sy);
                  ctx.lineTo(aoePos.sx, aoePos.sy);
                  ctx.stroke();
                  ctx.setLineDash([]);
                }
                const rx = raid.def.aoeRadiusTiles * halfW * 1.4;
                const ry = rx * 0.5;
                const aoeSeal = getDiaUiVfxImage(pat === 'blink_slam' ? 'vfx_curse_sigil' : 'vfx_act_boss_seal');
                if (aoeSeal) {
                  ctx.save();
                  ctx.translate(aoePos.sx, aoePos.sy);
                  ctx.scale(1, 0.5);
                  ctx.rotate(now * (isEnraged ? 0.0022 : 0.0014));
                  ctx.globalAlpha = 0.35 + 0.5 * progress;
                  const sealD = rx * (0.55 + 0.5 * progress) * 2;
                  ctx.drawImage(aoeSeal, -sealD * 0.5, -sealD * 0.5, sealD, sealD);
                  ctx.restore();
                } else {
                  ctx.fillStyle = pat === 'blink_slam' ? 'rgba(168, 85, 247, 0.28)' : raid.def.aoeColor || 'rgba(239, 68, 68, 0.25)';
                  ctx.beginPath();
                  ctx.ellipse(aoePos.sx, aoePos.sy, rx * (0.25 + 0.75 * progress), ry * (0.25 + 0.75 * progress), 0, 0, Math.PI * 2);
                  ctx.fill();
                }
                ctx.strokeStyle = dodgeWindowHot ? '#fef08a' : pat === 'blink_slam' ? '#c084fc' : raid.def.aoeBorderColor || '#ef4444';
                ctx.lineWidth = Math.max(2.2, (dodgeWindowHot ? 3.0 : 2.2) * zoom);
                ctx.setLineDash([8, 6]);
                ctx.beginPath();
                ctx.ellipse(aoePos.sx, aoePos.sy, rx, ry, 0, 0, Math.PI * 2);
                ctx.stroke();
                ctx.setLineDash([]);
                if (dodgeWindowHot && !raidLowPerf) {
                  const rimPulse = 0.94 + 0.08 * progress;
                  ctx.save();
                  ctx.globalAlpha = 0.55 + 0.35 * ((progress - 0.72) / 0.28);
                  ctx.strokeStyle = '#faf7f0';
                  ctx.lineWidth = Math.max(1.4, 1.4 * zoom);
                  ctx.beginPath();
                  ctx.ellipse(aoePos.sx, aoePos.sy, rx * rimPulse, ry * rimPulse, 0, 0, Math.PI * 2);
                  ctx.stroke();
                  ctx.restore();
                }
              }
            }

            // 2. Subtle feathered grounded contact shadow, Phase 2 Enrage crimson aura & boss threat seal (AAA-030)
            drawSoftContactShadow(ctx, sx, baseY, drawW * 0.45, drawW * 0.15, 0.84);
            const pulse = sceneTime > 0 ? 0.55 + 0.35 * Math.sin(sceneTime * (isEnraged ? 0.011 : 0.007)) : 0.72;
            if (isEnraged && !raidLowPerf) {
              ctx.save();
              ctx.translate(sx, baseY);
              ctx.scale(1, 0.48);
              const auraR = drawW * (0.62 + 0.08 * pulse);
              const enrageGrad = ctx.createRadialGradient(0, 0, drawW * 0.1, 0, 0, auraR);
              enrageGrad.addColorStop(0, `rgba(239, 68, 68, ${(0.28 + 0.14 * pulse).toFixed(2)})`);
              enrageGrad.addColorStop(0.58, `rgba(249, 115, 22, ${(0.14 + 0.08 * pulse).toFixed(2)})`);
              enrageGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
              ctx.fillStyle = enrageGrad;
              ctx.beginPath();
              ctx.arc(0, 0, auraR, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
            const bossSealImg = getDiaUiVfxImage('vfx_act_boss_seal');
            if (bossSealImg) {
              ctx.save();
              ctx.translate(sx, baseY);
              ctx.scale(1, 0.46);
              ctx.rotate((sceneTime || 0) * (isEnraged ? 0.0016 : 0.0008));
              ctx.globalAlpha = Math.min(0.95, (isEnraged ? 0.68 : 0.58) + 0.28 * pulse);
              const sealD = drawW * (isEnraged ? 1.2 : 1.12);
              ctx.drawImage(bossSealImg, -sealD * 0.5, -sealD * 0.5, sealD, sealD);
              ctx.restore();
            } else {
              ctx.strokeStyle = `rgba(239, 68, 68, ${pulse.toFixed(2)})`;
              ctx.lineWidth = isEnraged ? 3.2 : 2.6;
              ctx.beginPath();
              ctx.ellipse(sx, baseY, drawW * 0.44, drawW * 0.2, 0, 0, Math.PI * 2);
              ctx.stroke();
            }

            // 2b. Isometric Diegetic Stagger / Guard-Break Arc beneath World Raid Boss feet (AAA-030)
            if (staggerBroken || staggerRatio > 0.01) {
              const arcRx = drawW * 0.49;
              const arcRy = drawW * 0.215;
              const startAng = Math.PI * 0.5;
              ctx.save();
              ctx.strokeStyle = 'rgba(36, 28, 23, 0.68)';
              ctx.lineWidth = Math.max(3.6, 2.8 * zoom);
              ctx.beginPath();
              ctx.ellipse(sx, baseY, arcRx, arcRy, 0, 0, Math.PI * 2);
              ctx.stroke();

              if (staggerBroken) {
                const breakRem = Math.max(0, Math.min(1, (raid.staggerBrokenUntil - now) / 3600));
                ctx.strokeStyle = sceneTime > 0 && Math.floor(sceneTime / 140) % 2 === 0 ? '#faf7f0' : '#fde047';
                ctx.lineWidth = Math.max(3.0, 2.3 * zoom);
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.ellipse(sx, baseY, arcRx, arcRy, 0, startAng, startAng + Math.PI * 2 * breakRem);
                ctx.stroke();
              } else {
                ctx.strokeStyle = staggerRatio >= 0.75 ? '#fde047' : '#f59e0b';
                ctx.lineWidth = Math.max(2.6, 2.0 * zoom);
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.ellipse(sx, baseY, arcRx, arcRy, 0, startAng, startAng + Math.PI * 2 * staggerRatio);
                ctx.stroke();
              }
              ctx.restore();
            }

            const bob = staggerBroken
              ? tilePx * 0.05
              : raid.animState === 'move'
                ? (sceneTime > 0 ? Math.abs(Math.sin(sceneTime * 0.012)) * (-tilePx * 0.25) : 0)
                : raid.animState === 'attack'
                  ? -tilePx * 0.18
                  : (sceneTime > 0 ? Math.sin(sceneTime * 0.004) * (tilePx * 0.08) : 0);
            const scaleBoost = staggerBroken ? 0.98 : raid.animState === 'attack' ? 1.07 : 1.0;
            const isHitFlash = raid.hitFlashUntil > now;

            ctx.save();
            ctx.translate(sx, baseY + bob);
            if (raidSheet && raidMeta && ('naturalWidth' in raidSheet ? raidSheet.naturalWidth : raidSheet.width) > 0) {
              ctx.scale(raid.orientation === 'left' ? -scaleBoost : scaleBoost, scaleBoost);
              if (isHitFlash) ctx.globalAlpha = 0.74;
              const row =
                raid.animState === 'attack'
                  ? raidMeta.atkRow
                  : raid.animState === 'move'
                    ? raidMeta.walkRow
                    : raidMeta.idleRow;
              const frames =
                raid.animState === 'attack'
                  ? raidMeta.atkFrames
                  : raid.animState === 'move'
                    ? raidMeta.walkFrames
                    : raidMeta.idleFrames;
              const col = sceneTime > 0 ? Math.floor(sceneTime / 110) % Math.max(1, frames) : 0;
              ctx.drawImage(
                raidSheet,
                col * raidMeta.frameW,
                row * raidMeta.frameH,
                raidMeta.frameW,
                raidMeta.frameH,
                -drawW * 0.5,
                -drawW * 0.92,
                drawW,
                drawW,
              );
              if (isHitFlash) {
                const hitSparkImg = getDiaUiVfxImage('vfx_hit_spark');
                if (hitSparkImg) {
                  ctx.save();
                  ctx.globalCompositeOperation = 'lighter';
                  ctx.globalAlpha = 0.78;
                  const spSz = drawW * 0.52;
                  ctx.drawImage(hitSparkImg, -spSz * 0.5, -drawW * 0.48 - spSz * 0.5, spSz, spSz);
                  ctx.restore();
                }
              }
            } else if (bossImg && bossImg.complete && bossImg.naturalWidth > 0) {
              ctx.scale(raid.orientation === 'right' ? -scaleBoost : scaleBoost, scaleBoost);
              if (isHitFlash) ctx.globalAlpha = 0.74;
              const aspect = bossImg.naturalWidth / Math.max(1, bossImg.naturalHeight);
              const h = drawW / Math.max(0.5, aspect);
              ctx.drawImage(bossImg, -drawW * 0.5, -h * 0.88, drawW, h);
            } else {
              // Fallback colossal silhouette if image not loaded yet
              ctx.fillStyle = '#dc2626';
              ctx.beginPath();
              ctx.arc(0, -drawW * 0.35, drawW * 0.34, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();

            // 2c. Guard-Break Stun Halo above Boss Head (AAA-030)
            if (staggerBroken) {
              const haloY = sy - drawW * 0.82;
              const haloRx = drawW * 0.22;
              const haloRy = drawW * 0.068;
              ctx.save();
              ctx.strokeStyle = 'rgba(253, 224, 71, 0.78)';
              ctx.lineWidth = Math.max(1.5, 1.2 * zoom);
              ctx.beginPath();
              ctx.ellipse(sx, haloY, haloRx, haloRy, 0, 0, Math.PI * 2);
              ctx.stroke();
              if (sceneTime > 0 && !raidLowPerf) {
                for (let oi = 0; oi < 3; oi++) {
                  const a = sceneTime * 0.0052 + (oi * Math.PI * 2) / 3;
                  const ox = sx + Math.cos(a) * haloRx;
                  const oy = haloY + Math.sin(a) * haloRy;
                  ctx.fillStyle = oi === 0 ? '#faf7f0' : '#fde047';
                  ctx.beginPath();
                  ctx.arc(ox, oy, Math.max(2.2, 1.6 * zoom), 0, Math.PI * 2);
                  ctx.fill();
                }
              }
              ctx.restore();
            }

            const bossName =
              engine.lang === 'ko'
                ? raid.def?.nameKo || raid.nameKo || '월드 레이드 보스'
                : raid.def?.nameEn || raid.nameEn || 'WORLD RAID BOSS';
            drawNameplateAndHp(
              ctx,
              sx,
              sy - drawW * 0.94,
              bossName,
              isEnraged ? '#fca5a5' : '#fde68a',
              isEnraged ? '#ef4444' : '#d4af37',
              zoom,
              raid.hp,
              raid.maxHp,
              true,
              0.5,
            );
            ctx.restore();
          },
        });
      }
    }

    // 2n. Santa Treasure Goblin & Whimsydale Portal
    const rg = engine.rainbowGoblin;
    if (rg && rg.hp > 0 && rg.gridX >= minTx - 2 && rg.gridX <= maxTx + 2 && rg.gridY >= minTy - 2 && rg.gridY <= maxTy + 2) {
      const { sx, sy } = proj.worldToScreen(rg.x / TILE_SIZE + 0.5, rg.y / TILE_SIZE + 0.5);
      const rgSheet = engine.assets?.sheets?.get('rainbow_goblin');
      const rgMeta = engine.assets?.sheetsMeta?.['rainbow_goblin'];
      if (!rgSheet && engine.assets) {
        void ensureQuestSpriteSheets(engine.assets, ['rainbow_goblin']);
      }
      const gobImg = engine.assets?.images?.get('goblin');
      drawQueue.push({
        sortKey: rg.x / TILE_SIZE + rg.y / TILE_SIZE + 0.9,
        draw: () => {
          const sz = tilePx * 2.1;
          const hue = sceneTime > 0 ? (sceneTime * 0.24) % 360 : 0;
          ctx.save();
          ctx.strokeStyle = `hsla(${hue}, 95%, 64%, 0.9)`;
          ctx.lineWidth = Math.max(2, zoom);
          ctx.beginPath();
          ctx.ellipse(sx, sy + tilePx * 0.14, tilePx * 0.72, tilePx * 0.34, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.save();
          ctx.translate(sx, sy);
          if (rg.orientation === 'left') ctx.scale(-1, 1);
          if (rgSheet && rgMeta) {
            const col = sceneTime > 0 ? Math.floor(sceneTime / 85) % Math.max(1, rgMeta.walkFrames) : 0;
            ctx.drawImage(
              rgSheet,
              col * rgMeta.frameW,
              0,
              rgMeta.frameW,
              rgMeta.frameH,
              -sz * 0.5,
              -sz * 0.88,
              sz,
              sz,
            );
          } else if (gobImg && gobImg.complete && gobImg.naturalWidth > 0) {
            ctx.drawImage(gobImg, -sz * 0.5, -sz * 0.88, sz, sz);
          }
          ctx.restore();

          drawNameplateAndHp(
            ctx,
            sx,
            sy - sz * 0.98,
            engine.lang === 'ko' ? '산타 고블린' : 'Santa Goblin',
            '#fecaca',
            '#ef4444',
            zoom,
            rg.hp,
            rg.maxHp,
            true,
          );
          ctx.restore();
        },
      });
    }
    const wp = engine.whimsyPortal;
    if (wp && (wp.active || (typeof wp.expiresAt === 'number' && now < wp.expiresAt))) {
      const { sx, sy } = proj.worldToScreen(wp.gridX + 0.5, wp.gridY + 0.5);
      const wpImg = getDiaWhimsyPortalImg(engine);
      drawQueue.push({
        sortKey: wp.gridX + wp.gridY + 0.85,
        draw: () => {
          if (wpImg) {
            const ps = tilePx * 2.85;
            const bob = Math.sin(now * 0.0045) * 2.5;
            ctx.save();
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(wpImg, sx - ps * 0.5, sy - ps * 0.86 + bob, ps, ps);
            ctx.restore();
          } else if (typeof engine.drawDiabloPortal === 'function') {
            engine.drawDiabloPortal(ctx, sx, sy, tilePx * 1.25, '#e879f9', now);
          }
          drawNameplateAndHp(
            ctx,
            sx,
            sy - tilePx * 2.55,
            engine.lang === 'ko' ? '무지개 동산 포탈' : 'Whimsydale Portal',
            '#f0abfc',
            '#d946ef',
            zoom,
          );
        },
      });
    }
  } else if (isHub) {
    // Elwin Hub Decor Trees (prefer HD elwin-oak-tree, fallback to tilesheet)
    const elwinTreeImg = engine.assets?.images?.get('elwin-oak-tree');
    const hubTileSrc = tilesheet ? Math.max(16, Math.round(tilesheet.width / 20)) : 16;
    const tilesetCols = tilesheet ? Math.max(1, Math.floor(tilesheet.width / hubTileSrc)) : 20;
    for (const t of ELWIN_HUB_DECOR_TREES) {
      if (t.x < minTx - 3 || t.x > maxTx + 3 || t.y < minTy - 3 || t.y > maxTy + 3) continue;
      const { sx, sy } = proj.worldToScreen(t.x + 0.5, t.y + 0.5);
      drawQueue.push({
        sortKey: t.x + t.y + 0.7,
        draw: () => {
          drawSoftContactShadow(ctx, sx, sy + 2, tilePx * 1.02, tilePx * 0.32, 0.62);
          if (elwinTreeImg && elwinTreeImg.complete && elwinTreeImg.naturalWidth > 0) {
            const tw = tilePx * 2.8;
            const th = tw * (elwinTreeImg.naturalHeight / Math.max(1, elwinTreeImg.naturalWidth));
            ctx.drawImage(elwinTreeImg, sx - tw * 0.5, sy - th * 0.88, tw, th);
          } else if (tilesheet && tilesheet.width > 0) {
            const idx = 212;
            const tsx = (idx % tilesetCols) * hubTileSrc;
            const tsy = Math.floor(idx / tilesetCols) * hubTileSrc;
            const tw = tilePx * 2.4;
            const th = tilePx * 3.0;
            ctx.drawImage(tilesheet, tsx, tsy, hubTileSrc * 4, hubTileSrc * 5, sx - tw * 0.5, sy - th * 0.88, tw, th);
          }
        },
      });
    }

    // Elwin Hub 14 Facilities (with grounded shadow)
    for (const fac of ELWIN_HUB_FACILITIES) {
      const cx = fac.x + fac.wTiles * 0.5;
      const cy = fac.y + fac.hTiles * 0.5;
      if (cx < minTx - 6 || cx > maxTx + 6 || cy < minTy - 6 || cy > maxTy + 6) continue;
      const { sx, sy } = proj.worldToScreen(cx, cy);
      const door = proj.worldToScreen(fac.doorX + 0.5, fac.doorY + 0.5);
      const bImg = engine.assets?.images?.get(fac.buildingKey);
      const bw = Math.max(3.6, fac.wTiles * 0.92) * tilePx;
      const bh = Math.max(3.6, fac.hTiles * 0.92) * tilePx;
      drawQueue.push({
        sortKey: cx + cy + 1.5,
        draw: () => {
          drawIsoDiamondOutline(ctx, door.sx, door.sy, halfW * 0.75, halfH * 0.75, 'rgba(250, 204, 21, 0.85)', 'rgba(250, 204, 21, 0.22)', 1.5);
          drawGroundedBuildingShadow(ctx, sx, sy, bw, bh);
          if (bImg && bImg.complete && bImg.naturalWidth > 0) {
            ctx.drawImage(bImg, sx - bw * 0.5, sy - bh * 0.80, bw, bh);
          }
          const label = engine.lang === 'ko' ? fac.labelKo : fac.labelEn;
          drawNameplateAndHp(ctx, sx, sy - bh * 0.84, label, '#fef3c7', '#f59e0b', zoom);
        },
      });
    }

    // Diablo II Class Sanctuary Building in Elwin Village (전직 제단 - swapped to eastern wing x:17.5, y:18)
    {
      const sxTile = 17.5;
      const syTile = 18.0;
      const swTiles = 4.8;
      const shTiles = 3.8;
      const cx = sxTile + swTiles * 0.5;
      const cy = syTile + shTiles * 0.5;
      if (cx >= minTx - 6 && cx <= maxTx + 6 && cy >= minTy - 6 && cy <= maxTy + 6) {
        const { sx, sy } = proj.worldToScreen(cx, cy);
        const door = proj.worldToScreen(20 + 0.5, 23 + 0.5);
        const bImg = engine.assets?.images?.get('elwin-house-gold') || engine.assets?.images?.get('town-hall');
        const bw = Math.max(3.6, swTiles * 0.92) * tilePx;
        const bh = Math.max(3.6, shTiles * 0.92) * tilePx;
        engine.__diaSanctuaryHitRect = { x: sx - bw * 0.5, y: sy - bh * 0.86, w: bw, h: bh };
        drawQueue.push({
          sortKey: cx + cy + 1.5,
          draw: () => {
            drawIsoDiamondOutline(
              ctx,
              door.sx,
              door.sy,
              halfW * 0.78,
              halfH * 0.78,
              'rgba(16, 185, 129, 0.9)',
              'rgba(16, 185, 129, 0.24)',
              1.6,
            );
            drawGroundedBuildingShadow(ctx, sx, sy, bw, bh);
            const hubWpSeal = getDiaUiVfxImage('vfx_waypoint_circle');
            if (hubWpSeal) {
              ctx.save();
              ctx.translate(sx, sy - bh * 0.06);
              ctx.scale(1, 0.5);
              ctx.rotate((sceneTime || 0) * 0.0005);
              ctx.globalAlpha = 0.68;
              const sealD = bw * 0.94;
              ctx.drawImage(hubWpSeal, -sealD * 0.5, -sealD * 0.5, sealD, sealD);
              ctx.restore();
            }
            if (bImg && bImg.complete && bImg.naturalWidth > 0) {
              ctx.drawImage(bImg, sx - bw * 0.5, sy - bh * 0.80, bw, bh);
            }
            const label = engine.lang === 'ko' ? '전직 제단' : 'Class Altar';
            drawNameplateAndHp(ctx, sx, sy - bh * 0.84, label, '#a7f3d0', '#10b981', zoom);
          },
        });
      } else {
        engine.__diaSanctuaryHitRect = null;
      }
    }

    // Bespoke Google Flow Nano Banana 3 (2K) Elwin Town-Square Starlight Fountain Centerpiece
    {
      const fPos = proj.worldToScreen(17.8, 12.2);
      drawQueue.push({
        sortKey: 17.8 + 12.2 + 0.65,
        draw: () => {
          const fImg = getDiaUiVfxImage('prop_elwin_fountain');
          if (!fImg) return;
          const fw = 3.15 * tilePx;
          // Soft ambient azure water shimmer beneath the fountain basin
          const pulse = 0.86 + 0.14 * Math.sin(now * 0.004);
          const waterGlow = ctx.createRadialGradient(
            fPos.sx,
            fPos.sy - fw * 0.28,
            2,
            fPos.sx,
            fPos.sy - fw * 0.28,
            fw * 0.54 * pulse,
          );
          waterGlow.addColorStop(0, 'rgba(56, 189, 248, 0.26)');
          waterGlow.addColorStop(0.6, 'rgba(125, 211, 252, 0.10)');
          waterGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = waterGlow;
          ctx.beginPath();
          ctx.ellipse(fPos.sx, fPos.sy - fw * 0.18, fw * 0.54 * pulse, fw * 0.26 * pulse, 0, 0, Math.PI * 2);
          ctx.fill();

          drawSoftContactShadow(ctx, fPos.sx, fPos.sy + tilePx * 0.06, fw * 0.44, fw * 0.15, 0.62);
          ctx.drawImage(fImg, fPos.sx - fw * 0.5, fPos.sy - fw * 0.86, fw, fw);
        },
      });
    }

    // Elwin Hub Christmas Festival Trees & Gift Piles
    const hubXmasSpots: Array<{ tx: number; ty: number; scale: number }> = [
      { tx: 16.5, ty: 14.5, scale: 1.0 },
      { tx: 23.5, ty: 14.5, scale: 1.0 },
      { tx: 10.2, ty: 21.6, scale: 0.95 }, // Next to 🎄 선술집(홈)
    ];
    const hubGiftsImg = getXmasPropImg('xmas_gifts');
    for (const hs of hubXmasSpots) {
      const { sx, sy } = proj.worldToScreen(hs.tx + 0.5, hs.ty + 0.5);
      drawQueue.push({
        sortKey: hs.tx + hs.ty + 0.75,
        draw: () => {
          drawXmasTreeWithGlow(ctx, sx, sy, tilePx, now, hs.scale);
          if (hubGiftsImg) {
            const gw = 1.4 * tilePx * hs.scale;
            ctx.drawImage(hubGiftsImg, sx + gw * 0.28, sy - gw * 0.6, gw, gw);
          }
        },
      });
    }

    const portal = proj.worldToScreen(ELWIN_HUB_SIZE.portalX + 0.5, ELWIN_HUB_SIZE.portalY + 0.5);
    drawQueue.push({
      sortKey: ELWIN_HUB_SIZE.portalX + ELWIN_HUB_SIZE.portalY + 0.8,
      draw: () => {
        if (typeof engine.drawDiabloPortal === 'function') {
          engine.drawDiabloPortal(ctx, portal.sx, portal.sy, tilePx * 1.2, '#38bdf8', now);
        }
        drawNameplateAndHp(
          ctx,
          portal.sx,
          portal.sy - tilePx * 2.0,
          engine.lang === 'ko' ? '오픈월드로 출정' : 'Open World Portal',
          '#bae6fd',
          '#38bdf8',
          zoom,
        );
      },
    });
  } else if (isTavern || isLibrary) {
    // 3D Extruded Perimeter Back Walls (top & left walls give crisp diorama interior depth!)
    const wallH = isoH * 1.35;
    for (let gx = minTx; gx <= maxTx; gx++) {
      const { sx, sy } = proj.worldToScreen(gx + 0.5, 0.5);
      drawQueue.push({
        sortKey: gx + 0.5,
        draw: () =>
          drawIsoWallBlock(
            ctx,
            sx,
            sy,
            halfW,
            halfH,
            wallH,
            isTavern ? '#784e30' : '#64748b',
            isTavern ? '#593720' : '#475569',
            isTavern ? '#422816' : '#334155',
          ),
      });
    }
    for (let gy = Math.max(1, minTy); gy <= maxTy; gy++) {
      const { sx, sy } = proj.worldToScreen(0.5, gy + 0.5);
      drawQueue.push({
        sortKey: gy + 0.5,
        draw: () =>
          drawIsoWallBlock(
            ctx,
            sx,
            sy,
            halfW,
            halfH,
            wallH,
            isTavern ? '#784e30' : '#64748b',
            isTavern ? '#593720' : '#475569',
            isTavern ? '#422816' : '#334155',
          ),
      });
    }

    if (isTavern) {
      // Christmas Fireplace (north wall visible on 390px mobile), Holly Wreaths, Grand Christmas Tree & Gift Piles in 3D Tavern
      const fpPos = proj.worldToScreen(6.2, 1.5);
      drawQueue.push({
        sortKey: 7.7,
        draw: () => {
          const fpImg = getXmasPropImg('xmas_fireplace');
          const fw = 3.2 * tilePx;
          if (fpImg) {
            ctx.drawImage(fpImg, fpPos.sx - fw * 0.5, fpPos.sy - fw * 0.85, fw, fw);
          }
          const wrImg = getXmasPropImg('xmas_wreath');
          if (wrImg) {
            for (const wx of [3.2, 9.8]) {
              const wPos = proj.worldToScreen(wx, 1.25);
              const ww = 1.55 * tilePx;
              ctx.drawImage(wrImg, wPos.sx - ww * 0.5, wPos.sy - ww * 0.85, ww, ww);
            }
          }
        },
      });
      // Place Grand Tavern Christmas Tree in cozy far-left hearth corner so Innkeeper Balian (12,4), fireplace & wreaths are 100% unobstructed
      const treePos = proj.worldToScreen(3.4, 4.4);
      drawQueue.push({
        sortKey: 7.8,
        draw: () => drawXmasTreeWithGlow(ctx, treePos.sx, treePos.sy, tilePx, now, 1.15),
      });
      for (const [gx, gy] of [
        [2.4, 5.4],
        [4.6, 5.2],
        [3.4, 9.2],
        [20.4, 9.2],
      ]) {
        const gPos = proj.worldToScreen(gx, gy);
        drawQueue.push({
          sortKey: gx + gy + 0.4,
          draw: () => {
            const gImg = getXmasPropImg('xmas_gifts');
            if (gImg) {
              const gw = 1.75 * tilePx;
              ctx.drawImage(gImg, gPos.sx - gw * 0.5, gPos.sy - gw * 0.82, gw, gw);
            }
          },
        });
      }

      // Bespoke Google Flow Nano Banana 3 (2K) Elwin Tavern Furniture Diorama Props
      const barImg = getDiaUiVfxImage('prop_tavern_bar');
      const tableImg = getDiaUiVfxImage('prop_tavern_table');
      const kegsImg = getDiaUiVfxImage('prop_tavern_kegs');

      // 1. Stacked Oak Ale Kegs & Supply Crate tucked in the warm hearth-right corner
      const kegPos = proj.worldToScreen(10.8, 3.6);
      drawQueue.push({
        sortKey: 10.8 + 3.6 + 0.35,
        draw: () => {
          if (!kegsImg) return;
          const kw = 2.25 * tilePx;
          drawSoftContactShadow(ctx, kegPos.sx, kegPos.sy + tilePx * 0.08, kw * 0.4, kw * 0.12, 0.64);
          ctx.drawImage(kegsImg, kegPos.sx - kw * 0.5, kegPos.sy - kw * 0.86, kw, kw);
        },
      });

      // 2. Oak Tavern Bar Counter directly in front of Innkeeper Balian (9,5) with warm brass lantern glow
      const barPos = proj.worldToScreen(10.2, 6.5);
      drawQueue.push({
        sortKey: 10.2 + 6.5 + 0.35,
        draw: () => {
          if (!barImg) return;
          const bw = 2.75 * tilePx;
          drawSoftContactShadow(ctx, barPos.sx, barPos.sy + tilePx * 0.08, bw * 0.44, bw * 0.13, 0.66);
          ctx.drawImage(barImg, barPos.sx - bw * 0.5, barPos.sy - bw * 0.86, bw, bw);
          const flick = 0.88 + 0.12 * Math.sin(now * 0.0085);
          const glow = ctx.createRadialGradient(
            barPos.sx + bw * 0.19,
            barPos.sy - bw * 0.64,
            2,
            barPos.sx + bw * 0.19,
            barPos.sy - bw * 0.64,
            bw * 0.44 * flick,
          );
          glow.addColorStop(0, 'rgba(253, 224, 71, 0.32)');
          glow.addColorStop(0.55, 'rgba(249, 115, 22, 0.12)');
          glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(barPos.sx + bw * 0.19, barPos.sy - bw * 0.64, bw * 0.44 * flick, 0, Math.PI * 2);
          ctx.fill();
        },
      });

      // 3. Two Cozy Round Oak Feast Tables framing the tavern floor with warm candlelight
      for (const [tx, ty, ph] of [
        [5.4, 11.4, 0.4],
        [13.4, 9.4, 2.3],
      ] as Array<[number, number, number]>) {
        const tPos = proj.worldToScreen(tx, ty);
        drawQueue.push({
          sortKey: tx + ty + 0.35,
          draw: () => {
            if (!tableImg) return;
            const tw = 2.65 * tilePx;
            drawSoftContactShadow(ctx, tPos.sx, tPos.sy + tilePx * 0.08, tw * 0.4, tw * 0.13, 0.64);
            ctx.drawImage(tableImg, tPos.sx - tw * 0.5, tPos.sy - tw * 0.86, tw, tw);
            const flick = 0.88 + 0.12 * Math.sin(now * 0.0095 + ph);
            const cGlow = ctx.createRadialGradient(
              tPos.sx - tw * 0.06,
              tPos.sy - tw * 0.66,
              2,
              tPos.sx - tw * 0.06,
              tPos.sy - tw * 0.66,
              tw * 0.42 * flick,
            );
            cGlow.addColorStop(0, 'rgba(253, 224, 71, 0.30)');
            cGlow.addColorStop(0.55, 'rgba(249, 115, 22, 0.10)');
            cGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
            ctx.fillStyle = cGlow;
            ctx.beginPath();
            ctx.arc(tPos.sx - tw * 0.06, tPos.sy - tw * 0.66, tw * 0.42 * flick, 0, Math.PI * 2);
            ctx.fill();
          },
        });
      }

      const ex = proj.worldToScreen(TAVERN_INTERIOR_SIZE.exitX + 0.5, TAVERN_INTERIOR_SIZE.exitY + 0.5);
      drawQueue.push({
        sortKey: TAVERN_INTERIOR_SIZE.exitX + TAVERN_INTERIOR_SIZE.exitY + 0.7,
        draw: () => {
          if (typeof engine.drawDiabloPortal === 'function') {
            engine.drawDiabloPortal(ctx, ex.sx, ex.sy, tilePx * 1.1, '#38bdf8', now);
          }
          drawNameplateAndHp(ctx, ex.sx, ex.sy - tilePx * 1.8, engine.lang === 'ko' ? '마을로 나가기' : 'Exit Tavern', '#bae6fd', '#38bdf8', zoom);
        },
      });
      for (const n of TAVERN_NPCS) {
        const p = proj.worldToScreen(n.x + 0.5, n.y + 0.5);
        drawQueue.push({
          sortKey: n.x + n.y + 0.9,
          draw: () => {
            drawSnsheroActorUpright(
              engine,
              ctx,
              {
                id: `tavern-${n.id}`,
                kind: 'npc',
                name: engine.lang === 'ko' ? n.nameKo : n.nameEn,
                spriteId: n.spriteId,
                animState: 'idle',
                animFrame: 0,
                orientation: 'down',
              },
              p.sx,
              p.sy,
              tilePx,
              zoom,
              sceneTime,
              now,
              false,
            );
          },
        });
      }
    } else {
      // Bespoke Google Flow Nano Banana 3 (2K) Elwin Grand Library Interior Diorama
      const shelfImg = getDiaUiVfxImage('prop_lib_bookshelf');
      const lecternImg = getDiaUiVfxImage('prop_lib_lectern');
      const candImg = getDiaUiVfxImage('prop_lib_candelabra');
      const libSealImg = getDiaUiVfxImage('vfx_waypoint_circle');

      // 1. Grand Oak Bookshelves lining the north & west stone walls
      const shelfSpots: Array<[number, number, number]> = [
        [3.4, 2.0, 2.7],
        [6.6, 2.0, 2.7],
        [9.8, 2.0, 2.7],
        [2.0, 5.2, 2.55],
        [2.0, 8.4, 2.55],
      ];
      for (const [bx, by, sc] of shelfSpots) {
        const sPos = proj.worldToScreen(bx, by);
        drawQueue.push({
          sortKey: bx + by + 0.3,
          draw: () => {
            if (!shelfImg) return;
            const sw = sc * tilePx;
            drawSoftContactShadow(ctx, sPos.sx, sPos.sy + tilePx * 0.08, sw * 0.4, sw * 0.12, 0.64);
            ctx.drawImage(shelfImg, sPos.sx - sw * 0.5, sPos.sy - sw * 0.88, sw, sw);
          },
        });
      }

      // 2. Central Enchanted Grimoire Lectern over Arcane Floor Seal
      const lecPos = proj.worldToScreen(8.8, 5.4);
      drawQueue.push({
        sortKey: 8.8 + 5.4 + 0.4,
        draw: () => {
          const lw = 2.15 * tilePx;
          if (libSealImg) {
            ctx.save();
            ctx.translate(lecPos.sx, lecPos.sy + tilePx * 0.04);
            ctx.scale(1, 0.5);
            ctx.rotate((sceneTime || 0) * 0.00045);
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.42 + 0.16 * Math.sin(now * 0.003);
            const sd = lw * 1.35;
            ctx.drawImage(libSealImg, -sd * 0.5, -sd * 0.5, sd, sd);
            ctx.restore();
          }
          drawSoftContactShadow(ctx, lecPos.sx, lecPos.sy + tilePx * 0.06, lw * 0.34, lw * 0.11, 0.62);
          if (lecternImg) {
            ctx.drawImage(lecternImg, lecPos.sx - lw * 0.5, lecPos.sy - lw * 0.86, lw, lw);
          }
          const pageGlow = ctx.createRadialGradient(
            lecPos.sx,
            lecPos.sy - lw * 0.62,
            2,
            lecPos.sx,
            lecPos.sy - lw * 0.62,
            lw * 0.55,
          );
          const gPulse = 0.22 + 0.12 * Math.sin(now * 0.004);
          pageGlow.addColorStop(0, `rgba(125, 211, 252, ${gPulse.toFixed(2)})`);
          pageGlow.addColorStop(0.55, `rgba(251, 191, 36, ${(gPulse * 0.45).toFixed(2)})`);
          pageGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = pageGlow;
          ctx.beginPath();
          ctx.arc(lecPos.sx, lecPos.sy - lw * 0.62, lw * 0.55, 0, Math.PI * 2);
          ctx.fill();
        },
      });

      // 3. Twin Standing Brass Candelabras symmetrically framing the royal lectern inside 390px viewports
      for (const [cx, cy, phase] of [
        [4.8, 5.6, 0],
        [10.8, 4.8, 1.9],
      ] as Array<[number, number, number]>) {
        const cPos = proj.worldToScreen(cx, cy);
        drawQueue.push({
          sortKey: cx + cy + 0.45,
          draw: () => {
            const cw = 1.65 * tilePx;
            const ch = cw * 1.5;
            const flick = 0.88 + 0.12 * Math.sin(now * 0.009 + phase);
            const warm = ctx.createRadialGradient(
              cPos.sx,
              cPos.sy - ch * 0.68,
              2,
              cPos.sx,
              cPos.sy - ch * 0.68,
              cw * 1.45 * flick,
            );
            warm.addColorStop(0, 'rgba(253, 224, 71, 0.34)');
            warm.addColorStop(0.5, 'rgba(249, 115, 22, 0.14)');
            warm.addColorStop(1, 'rgba(249, 115, 22, 0)');
            ctx.fillStyle = warm;
            ctx.beginPath();
            ctx.arc(cPos.sx, cPos.sy - ch * 0.68, cw * 1.45 * flick, 0, Math.PI * 2);
            ctx.fill();

            drawSoftContactShadow(ctx, cPos.sx, cPos.sy + tilePx * 0.06, cw * 0.3, cw * 0.1, 0.6);
            if (candImg) {
              ctx.drawImage(candImg, cPos.sx - cw * 0.5, cPos.sy - ch * 0.88, cw, ch);
            }
          },
        });
      }

      const ex = proj.worldToScreen(LIBRARY_INTERIOR_SIZE.exitX + 0.5, LIBRARY_INTERIOR_SIZE.exitY + 0.5);
      drawQueue.push({
        sortKey: LIBRARY_INTERIOR_SIZE.exitX + LIBRARY_INTERIOR_SIZE.exitY + 0.7,
        draw: () => {
          if (typeof engine.drawDiabloPortal === 'function') {
            engine.drawDiabloPortal(ctx, ex.sx, ex.sy, tilePx * 1.1, '#a855f7', now);
          }
          drawNameplateAndHp(ctx, ex.sx, ex.sy - tilePx * 1.8, engine.lang === 'ko' ? '마을로 나가기' : 'Exit Library', '#ddd6fe', '#8b5cf6', zoom);
        },
      });
      for (const n of LIBRARY_LIBRARIANS) {
        const p = proj.worldToScreen(n.x + 0.5, n.y + 0.5);
        drawQueue.push({
          sortKey: n.x + n.y + 0.9,
          draw: () => {
            drawSnsheroActorUpright(
              engine,
              ctx,
              {
                id: `lib-${n.id}`,
                kind: 'npc',
                name: engine.lang === 'ko' ? n.nameKo : n.nameEn,
                spriteId: n.spriteId,
                animState: 'idle',
                animFrame: 0,
                orientation: 'down',
              },
              p.sx,
              p.sy,
              tilePx,
              zoom,
              sceneTime,
              now,
              false,
            );
          },
        });
      }
    }
  }

  // 2o. Queue ALL Live SNSHero Actors (with AI density cap & overlapping label suppression)
  const placedAiLabels: Array<{ sx: number; sy: number }> = [];
  const queueActor = (actor: any, forcedKind?: string) => {
    if (!actor) return;
    if ('isDead' in actor && actor.isDead && !actor.isDyingAnim) return;
    const tx = (actor.x ?? actor.gridX * TILE_SIZE) / TILE_SIZE + 0.5;
    const ty = (actor.y ?? actor.gridY * TILE_SIZE) / TILE_SIZE + 0.5;
    if (tx < minTx - 3 || tx > maxTx + 3 || ty < minTy - 3 || ty > maxTy + 3) return;

    const { sx, sy } = proj.worldToScreen(tx, ty);
    const actorId = String(actor.id || `${forcedKind || actor.kind}-${Math.round(tx)}-${Math.round(ty)}`);
    const facingLeft = updateActorFacingLeft(state, actorId, actor.x ?? tx * TILE_SIZE, actor.y ?? ty * TILE_SIZE, actor.orientation, actor.animState);
    let hideNameplate = false;
    if ((actor.isAiPlayer || actor.isRaidAi) && zoom >= 1.8) {
      for (let li = 0; li < placedAiLabels.length; li++) {
        const p = placedAiLabels[li];
        if (Math.abs(sx - p.sx) < 76 && Math.abs(sy - p.sy) < 24) {
          hideNameplate = true;
          break;
        }
      }
      if (!hideNameplate) {
        placedAiLabels.push({ sx, sy });
      }
    }
    const proxy =
      forcedKind || hideNameplate
        ? { ...actor, ...(forcedKind ? { kind: forcedKind } : {}), ...(hideNameplate ? { __diaHideNameplate: true } : {}) }
        : actor;

    drawQueue.push({
      sortKey: tx + ty + 0.95,
      draw: () => {
        if (actor === engine.player) {
          renderDiaFieldHeroPresence(ctx, sx, sy, zoom, now);
        }
        drawSnsheroActorUpright(engine, ctx, proxy, sx, sy, tilePx, zoom, sceneTime, now, facingLeft);
      },
    });
  };

  queueActor(engine.player);

  // Open World Dash Ghost Afterimages (pure visual state tracked on IsoCameraState WeakMap)
  if (engine.player) {
    const dashTime = Number(engine.lastDashAt) || 0;
    if (modeChanged || !state.hasPrevPlayerPos) {
      state.prevPlayerTx = playerTx;
      state.prevPlayerTy = playerTy;
      state.hasPrevPlayerPos = true;
      state.lastDashAtSeen = dashTime;
      state.dashGhosts.length = 0;
    } else {
      const dTx = playerTx - state.prevPlayerTx;
      const dTy = playerTy - state.prevPlayerTy;
      const deltaTiles = Math.hypot(dTx, dTy);
      const isBurstMove =
        deltaTiles >= 0.85 &&
        deltaTiles <= 5.5 &&
        (engine.activeVehicle === 'none' || !engine.activeVehicle);
      const isFlagDash =
        (Boolean(engine.player.isDashing) && deltaTiles > 0.16 && now - state.lastDashGhostAt > 75) ||
        (dashTime > state.lastDashAtSeen && deltaTiles > 0.2);

      if (sceneTime > 0 && deltaTiles <= 6.5 && (isFlagDash || isBurstMove)) {
        const dScreenX = dTx - dTy;
        const pId = String(engine.player.id || 'player');
        const pFacing = state.facing.get(pId)?.facingLeft ?? engine.player.orientation === 'left';
        const ghostFacingLeft = Math.abs(dScreenX) > 0.04 ? dScreenX < 0 : pFacing;
        const ghostFracs = [0.08, 0.4, 0.72];
        for (let g = 0; g < ghostFracs.length; g++) {
          const frac = ghostFracs[g];
          state.dashGhosts.push({
            tx: state.prevPlayerTx + dTx * frac,
            ty: state.prevPlayerTy + dTy * frac,
            facingLeft: ghostFacingLeft,
            createdAt: now,
            durationMs: 180 + g * 20, // fades crisply over ~220ms
            stepFrac: frac,
          });
        }
        if (state.dashGhosts.length > 9) {
          state.dashGhosts.splice(0, state.dashGhosts.length - 9);
        }
        state.lastDashGhostAt = now;
      }
      state.prevPlayerTx = playerTx;
      state.prevPlayerTy = playerTy;
      if (dashTime > state.lastDashAtSeen) {
        state.lastDashAtSeen = dashTime;
      }
    }

    if (state.dashGhosts.length > 0) {
      let gWrite = 0;
      for (let i = 0; i < state.dashGhosts.length; i++) {
        const gh = state.dashGhosts[i];
        const ageMs = now - gh.createdAt;
        if (ageMs >= 0 && ageMs < gh.durationMs) {
          state.dashGhosts[gWrite++] = gh;
          const lifeFrac = 1 - ageMs / gh.durationMs;
          const gPos = proj.worldToScreen(gh.tx, gh.ty);
          const gAlpha = lifeFrac * (0.28 + gh.stepFrac * 0.24);
          drawQueue.push({
            sortKey: gh.tx + gh.ty + 0.9,
            draw: () => {
              drawSnsheroActorUpright(
                engine,
                ctx,
                engine.player,
                gPos.sx,
                gPos.sy,
                tilePx,
                zoom,
                sceneTime,
                now,
                gh.facingLeft,
                gAlpha,
              );
            },
          });
        }
      }
      state.dashGhosts.length = gWrite;
    }
  }
  const isSailingShip = engine.activeVehicle === 'ship' || engine.player?.vehicle === 'ship';
  if ((!isField || engine.activeVehicle === 'none') && !isSailingShip) {
    for (const c of engine.companions || []) queueActor(c, 'companion');
  }
  for (const p of (engine.peers?.values ? Array.from(engine.peers.values()) : []) as any[]) {
    if ((p.worldMode || 'field') !== engine.worldMode) continue;
    queueActor(p);
  }
  if (isField) {
    const px = engine.player?.x ?? 0;
    const py = engine.player?.y ?? 0;
    const aiList: any[] = Array.isArray(engine.aiPlayers) ? [...engine.aiPlayers] : [];
    if (aiList.length > 3) {
      aiList.sort((a, b) => Math.hypot((a.x ?? 0) - px, (a.y ?? 0) - py) - Math.hypot((b.x ?? 0) - px, (b.y ?? 0) - py));
    }
    for (let i = 0; i < Math.min(3, aiList.length); i++) queueActor(aiList[i]);

    const raidAllies: any[] = Array.isArray(engine.raidAiAllies) ? engine.raidAiAllies : [];
    for (let i = 0; i < Math.min(4, raidAllies.length); i++) queueActor({ ...raidAllies[i], isRaidAi: true });

    for (const n of engine.npcs || []) queueActor(n);
    for (const n of engine.ambientNpcs || []) queueActor(n);
    for (const m of engine.questMobs || []) queueActor(m);
    for (const m of engine.eliteMobs || []) queueActor(m);
    for (const m of engine.roamingMobs || []) queueActor(m);
  } else if (isHub) {
    for (const r of engine.elwinRoamingNpcs || []) queueActor(r, 'npc');
  }

  // Update & render Field footstep dust puffs for moving player
  if (sceneTime > 0 && engine.player) {
    if (engine.player.animState === 'walk' && engine.activeVehicle === 'none' && now - state.lastDustAt > 125) {
      state.lastDustAt = now;
      state.dustPuffs.push({
        x: (engine.player.x ?? 0) / TILE_SIZE + 0.5 + (Math.random() - 0.5) * 0.25,
        y: (engine.player.y ?? 0) / TILE_SIZE + 0.5 + (Math.random() - 0.5) * 0.25,
        life: 0.36,
        maxLife: 0.36,
        size: 5 + Math.random() * 4,
      });
      if (state.dustPuffs.length > 16) state.dustPuffs.shift();
    }
    for (let i = state.dustPuffs.length - 1; i >= 0; i--) {
      const df = state.dustPuffs[i];
      df.life -= dt;
      if (df.life <= 0) {
        state.dustPuffs.splice(i, 1);
        continue;
      }
      const pPos = proj.worldToScreen(df.x, df.y);
      const frac = 1 - df.life / df.maxLife;
      ctx.save();
      ctx.globalAlpha = (1 - frac) * 0.38;
      ctx.fillStyle = '#efe7d6';
      const r = df.size * (0.7 + frac * 0.9) * zoom;
      ctx.beginPath();
      ctx.ellipse(pPos.sx, pPos.sy - frac * 5 * zoom, r, r * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  const airWildlifeToDraw =
    isField || isHub
      ? updateAndCollectLivingWorld3D(
          ctx,
          engine,
          proj,
          minTx,
          maxTx,
          minTy,
          maxTy,
          tilePx,
          now,
          drawQueue,
        )
      : [];

  // Depth sort back-to-front by isometric depth (tx + ty) and render!
  // Defer entity/building nameplates so taller boss/NPC sprites never paint over a hero's label
  deferredNameplateQueue.length = 0;
  deferNameplates = true;
  drawQueue.sort((a, b) => a.sortKey - b.sortKey);
  try {
    for (let i = 0; i < drawQueue.length; i++) {
      drawQueue[i].draw();
    }
    if (airWildlifeToDraw.length > 0) {
      drawAirWildlife3D(ctx, airWildlifeToDraw, proj, tilePx, now);
    }
  } finally {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    flushDeferredNameplates();
  }

  // =========================================================================
  // PASS 3: SNSHero SKILL VFX, FLOATING DAMAGE TEXTS, SPEECH BUBBLES & LIGHTING
  // =========================================================================
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  for (const vfx of engine.activeVfxs || []) {
    const img = engine.assets?.images?.get(`pfx-${vfx.vfxId}`);
    const pmeta = engine.assets?.pixelfxMeta?.[vfx.vfxId];
    if (!img || !pmeta) continue;
    const progress = Math.max(0, Math.min(0.999, (now - vfx.createdAt) / vfx.durationMs));
    const frameIdx = Math.floor(progress * pmeta.frames);
    const col = frameIdx % pmeta.columns;
    const row = Math.floor(frameIdx / pmeta.columns);
    const { sx, sy } = proj.worldToScreen(vfx.x / TILE_SIZE + 0.5, vfx.y / TILE_SIZE + 0.5);
    const scale = 0.38 * zoom;
    const dw = pmeta.frameWidth * scale;
    const dh = pmeta.frameHeight * scale;
    const pivX = (pmeta.pivot?.[0] ?? pmeta.frameWidth / 2) * scale;
    const pivY = (pmeta.pivot?.[1] ?? pmeta.frameHeight / 2) * scale;
    ctx.drawImage(
      img,
      col * pmeta.frameWidth,
      row * pmeta.frameHeight,
      pmeta.frameWidth,
      pmeta.frameHeight,
      sx - pivX,
      sy - pivY - isoH * 0.4,
      dw,
      dh,
    );
  }

  // AAA Quarter-View Combat Kinesthetics: Dash Afterimages, Isometric Shockwaves, Velocity Sparks & Edge Vignettes
  if (!engine.worldMapOverview) {
    const lowPerf = engine.perfTier === 'low';
    const reduced = Boolean(engine.reducedMotion?.matches);
    const dashGhosts = engine.fieldDashGhosts as Array<{ x: number; y: number; color: string; life: number; maxLife: number }> | undefined;
    const shockwaves = engine.fieldShockwaves as Array<{ x: number; y: number; maxRadius: number; color: string; life: number; maxLife: number; lineWidth: number }> | undefined;
    const sparks = engine.fieldSparks as Array<{ x: number; y: number; vx: number; vy: number; color: string; size: number; life: number; maxLife: number }> | undefined;

    if (dashGhosts && dashGhosts.length > 0 && !reduced) {
      ctx.save();
      if (!lowPerf) ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < dashGhosts.length; i++) {
        const g = dashGhosts[i];
        const alpha = Math.max(0, Math.min(1, g.life / Math.max(0.001, g.maxLife)));
        const { sx, sy } = proj.worldToScreen(g.x / TILE_SIZE, g.y / TILE_SIZE);
        ctx.globalAlpha = alpha * 0.42;
        ctx.fillStyle = g.color;
        ctx.beginPath();
        ctx.ellipse(sx, sy - tilePx * 0.55, tilePx * 0.24 * (0.7 + 0.3 * alpha), tilePx * 0.58 * (0.75 + 0.25 * alpha), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = alpha * 0.28;
        ctx.beginPath();
        ctx.ellipse(sx, sy, tilePx * 0.34, tilePx * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (shockwaves && shockwaves.length > 0) {
      ctx.save();
      if (!lowPerf) ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < shockwaves.length; i++) {
        const sw = shockwaves[i];
        const prog = 1 - Math.max(0, sw.life / Math.max(0.001, sw.maxLife));
        const eased = 1 - (1 - prog) * (1 - prog);
        const rx = Math.max(4, (sw.maxRadius / TILE_SIZE) * halfW * (0.28 + 0.85 * eased));
        const ry = rx * 0.48;
        const alpha = Math.max(0, (1 - prog) * 0.82);
        const { sx, sy } = proj.worldToScreen(sw.x / TILE_SIZE, sw.y / TILE_SIZE);
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = Math.max(1.4, sw.lineWidth * (1 - prog * 0.55) * (zoom * 0.55));
        ctx.beginPath();
        ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        if (!lowPerf && prog < 0.6) {
          ctx.globalAlpha = alpha * 0.55;
          ctx.strokeStyle = '#fffbeb';
          ctx.lineWidth = Math.max(1, ctx.lineWidth * 0.5);
          ctx.beginPath();
          ctx.ellipse(sx, sy, rx * 0.78, ry * 0.78, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    if (sparks && sparks.length > 0 && !reduced) {
      ctx.save();
      if (!lowPerf) ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = 0; i < sparks.length; i++) {
        const p = sparks[i];
        const alpha = Math.max(0, Math.min(1, p.life / Math.max(0.001, p.maxLife)));
        const { sx, sy } = proj.worldToScreen(p.x / TILE_SIZE, p.y / TILE_SIZE);
        const tailX = sx - ((p.vx - p.vy) / TILE_SIZE) * halfW * 0.045;
        const tailY = sy - ((p.vx + p.vy) / TILE_SIZE) * halfH * 0.045;
        const py = sy - tilePx * 0.35;
        ctx.globalAlpha = alpha * 0.92;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.2, p.size * (0.55 + 0.45 * alpha) * (zoom * 0.48));
        ctx.beginPath();
        ctx.moveTo(tailX, tailY - tilePx * 0.35);
        ctx.lineTo(sx, py);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (!lowPerf && !reduced) {
      const critFlash = Number(engine.fieldCritFlash || 0);
      const dmgFlash = Number(engine.fieldDamageFlash || 0);
      if (critFlash > 0.02 || dmgFlash > 0.02) {
        ctx.save();
        const outerR = Math.hypot(vw, vh) * 0.56;
        if (critFlash > 0.02) {
          const g = ctx.createRadialGradient(vw * 0.5, vh * 0.5, outerR * 0.56, vw * 0.5, vh * 0.5, outerR);
          g.addColorStop(0, 'rgba(253, 224, 71, 0)');
          g.addColorStop(1, `rgba(253, 224, 71, ${(Math.min(1, critFlash) * 0.22).toFixed(3)})`);
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, vw, vh);
        }
        if (dmgFlash > 0.02) {
          const g = ctx.createRadialGradient(vw * 0.5, vh * 0.5, outerR * 0.52, vw * 0.5, vh * 0.5, outerR);
          g.addColorStop(0, 'rgba(225, 29, 72, 0)');
          g.addColorStop(1, `rgba(225, 29, 72, ${(Math.min(1, dmgFlash) * 0.28).toFixed(3)})`);
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, vw, vh);
        }
        ctx.restore();
      }
    }
  }

  if (!engine.worldMapOverview && (engine.floatingTexts || []).length > 0) {
    ctx.save();
    const fontSize = Math.max(12, Math.round(7.5 * zoom));
    ctx.font = `800 ${fontSize}px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(12, 10, 8, 0.94)';
    for (const ft of engine.floatingTexts) {
      const progress = (now - ft.createdAt) / ft.duration;
      const alpha = Math.max(0, 1 - progress);
      const { sx, sy } = proj.worldToScreen(ft.x / TILE_SIZE + 0.5, ft.y / TILE_SIZE + 0.5);
      const fy = sy - tilePx * 1.4 - progress * 24 * zoom;
      ctx.globalAlpha = alpha;
      // Brighten muted low-quality grey pickup labels so they stay crisp over light beach sand & snow
      const fillCol = String(ft.color || '').toLowerCase() === '#9ca3af' ? '#f3f4f6' : ft.color;
      ctx.strokeText(ft.text, sx, fy);
      ctx.fillStyle = fillCol;
      ctx.fillText(ft.text, sx, fy);
    }
    ctx.restore();
  }

  if (!engine.bossCutin && (!engine.activeChoice || engine.activeChoice.kind === 'blessing') && (engine.bubbles || []).length > 0) {
    ctx.save();
    const isNarrowViewport = vw < 520;
    const fontSize = isNarrowViewport
      ? Math.max(11, Math.min(12, Math.round(5.4 * zoom)))
      : Math.max(11, Math.min(14, Math.round(6.0 * zoom)));
    ctx.font = `700 ${fontSize}px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const maxTextW = isNarrowViewport
      ? Math.max(120, Math.min(220, vw - 156))
      : Math.max(120, Math.min(250, vw - 44));
    const lineH = fontSize + 4;
    for (const b of engine.bubbles) {
      let owner: any = b.entityId === engine.player?.id ? engine.player : undefined;
      if (!owner) owner = (engine.npcs || []).find((x: any) => x.id === b.entityId);
      if (!owner) owner = (engine.ambientNpcs || []).find((x: any) => x.id === b.entityId);
      if (!owner) owner = (engine.questMobs || []).find((x: any) => x.id === b.entityId);
      if (!owner) owner = (engine.eliteMobs || []).find((x: any) => x.id === b.entityId);
      if (!owner) owner = (engine.companions || []).find((x: any) => x.id === b.entityId);
      if (!owner) continue;

      const { sx, sy } = proj.worldToScreen(owner.x / TILE_SIZE + 0.5, owner.y / TILE_SIZE + 0.5);
      if (sx < -48 || sx > vw + 48 || sy < -48 || sy > vh + 48) continue;

      const rawText = String(b.text || '').trim().slice(0, 56);
      if (!rawText) continue;
      // Word-boundary wrap into at most 2 clean lines (falls back to char wrap only for extra-long single tokens)
      const lines: string[] = [];
      let cur = '';
      let truncated = false;
      const tokens = rawText.split(/(\s+)/).filter((t) => t.length > 0);
      for (let ti = 0; ti < tokens.length; ti++) {
        const tok = tokens[ti];
        const candidate = cur + tok;
        if (ctx.measureText(candidate).width <= maxTextW) {
          cur = candidate;
          continue;
        }
        if (cur.trim().length > 0) {
          lines.push(cur.trimEnd());
          cur = '';
          if (lines.length >= 2) {
            truncated = true;
            break;
          }
        }
        const trimmedTok = tok.trimStart();
        if (!trimmedTok) continue;
        if (ctx.measureText(trimmedTok).width <= maxTextW) {
          cur = trimmedTok;
        } else {
          for (const ch of trimmedTok) {
            if (ctx.measureText(cur + ch).width <= maxTextW) {
              cur += ch;
            } else {
              if (cur.length > 0) {
                lines.push(cur);
                if (lines.length >= 2) {
                  truncated = true;
                  cur = '';
                  break;
                }
              }
              cur = ch;
            }
          }
          if (truncated) break;
        }
      }
      if (lines.length < 2 && cur.trim()) {
        lines.push(cur.trim());
      } else if (truncated || (lines.length === 2 && cur.trim())) {
        let last = lines[1] || '';
        while (last.length > 2 && ctx.measureText(`${last}…`).width > maxTextW) {
          last = last.slice(0, -1);
        }
        lines[1] = `${last.trimEnd()}…`;
      }

      const widest = lines.reduce((m, l) => Math.max(m, ctx.measureText(l).width), 0);
      const sidePad = isNarrowViewport ? 72 : 10;
      const bw = Math.min(vw - sidePad * 2, widest + 18);
      const bh = lines.length * lineH + 10;
      const bx = Math.max(bw * 0.5 + sidePad, Math.min(vw - bw * 0.5 - sidePad, sx));
      const minTopSafe = isNarrowViewport ? 124 : 72;
      const by = Math.max(minTopSafe + bh * 0.5, Math.min(vh - 110 - bh * 0.5, sy - tilePx * 2.4 - (lines.length - 1) * 7));

      ctx.fillStyle = 'rgba(250, 245, 232, 0.96)';
      ctx.strokeStyle = 'rgba(84, 58, 34, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(bx - bw * 0.5, by - bh * 0.5, bw, bh, 6);
      } else {
        ctx.rect(bx - bw * 0.5, by - bh * 0.5, bw, bh);
      }
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1f160f';
      const firstY = by - ((lines.length - 1) * lineH) * 0.5 + 0.5;
      for (let li = 0; li < lines.length; li++) {
        ctx.fillText(lines[li], bx, firstY + li * lineH);
      }
    }
    ctx.restore();
  }

  const lighting = getTimeOfDayLighting(clockHour);
  const isReducedMotion = Boolean(engine.reducedMotion?.matches);
  const isLowPerf = engine.perfTier === 'low';
  const isIndoor =
    isTavern ||
    isLibrary ||
    (isField && typeof engine.isIndoorTile === 'function' && engine.player
      ? Boolean(engine.isIndoorTile(engine.player.gridX, engine.player.gridY))
      : false);

  if (!isIndoor && lighting.tintAlpha > 0.01) {
    ctx.fillStyle = lighting.tintColor;
    ctx.globalAlpha = lighting.tintAlpha;
    ctx.fillRect(0, 0, vw, vh);
    ctx.globalAlpha = 1;
  }

  // Dynamic Night / Dusk / Indoor Additive Light Pools (cached offscreen radial stamps)
  const glowStrength = isIndoor ? Math.max(lighting.lampGlowAlpha, 0.44) : lighting.lampGlowAlpha;
  if (glowStrength > 0.04) {
    const warmStamp = getOpenWorldLightStamp('warm');
    const arcaneStamp = getOpenWorldLightStamp('arcane');
    if (warmStamp) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const drawLightPool = (
        stamp: HTMLCanvasElement,
        sx: number,
        sy: number,
        rx: number,
        alpha: number,
      ) => {
        const ry = rx * 0.64;
        if (sx + rx < -16 || sx - rx > vw + 16 || sy + ry < -16 || sy - ry > vh + 16) return;
        ctx.globalAlpha = Math.max(0, Math.min(0.85, alpha));
        ctx.drawImage(stamp, sx - rx, sy - ry, rx * 2, ry * 2);
      };

      // 1) Player warm flickering torchlight aura (always kept on low perf when dark)
      if (engine.player && (!isLowPerf || glowStrength > 0.25)) {
        const pPos = proj.worldToScreen(playerTx, playerTy);
        const flicker = isReducedMotion ? 1 : 0.92 + Math.sin(now * 0.0085) * 0.08;
        const playerR = (engine.activeVehicle === 'carriage' ? 4.8 : 3.7) * tilePx;
        drawLightPool(warmStamp, pPos.sx, pPos.sy - tilePx * 0.25, playerR, 0.36 * glowStrength * flicker);
      }

      if (!isLowPerf) {
        // 1b) Ambient Dusk/Night Golden Fireflies drifting gently in outdoor fields
        if (isField && !isIndoor && !isReducedMotion && (clockHour >= 18.2 || clockHour <= 5.8) && engine.weather !== 'rain') {
          const tFf = now * 0.001;
          for (let fi = 0; fi < 14; fi++) {
            const seed = fi * 1.73205;
            const fx = ((Math.sin(seed * 7.1 + tFf * 0.19) * 0.44 + 0.5) * vw + Math.cos(tFf * 0.55 + seed * 3.1) * 26 + vw) % vw;
            const fy = ((Math.cos(seed * 5.3 + tFf * 0.15) * 0.42 + 0.5) * vh + Math.sin(tFf * 0.72 + seed * 2.4) * 18 + vh) % vh;
            const blink = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(tFf * (1.4 + (fi % 4) * 0.35) + seed * 4.2)), 3);
            const r = 1.6 + (fi % 3) * 0.55;
            ctx.globalAlpha = blink * 0.62 * glowStrength;
            ctx.fillStyle = fi % 3 === 0 ? '#fef08a' : '#fde047';
            ctx.beginPath();
            ctx.arc(fx, fy, r * 2.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = blink * 0.92 * glowStrength;
            ctx.fillStyle = '#fffbeb';
            ctx.beginPath();
            ctx.arc(fx, fy, r * 0.85, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 2) Visible Campfires (rich flickering orange-gold firelight pools)
        for (let i = 0; i < campfires.length; i++) {
          const cf = campfires[i];
          const cfPos = proj.worldToScreen(cf.gx + 0.5, cf.gy + 0.5);
          const cfFlicker = isReducedMotion ? 1 : 0.88 + Math.sin(now * 0.011 + cf.gx * 1.7 + cf.gy) * 0.12;
          drawLightPool(warmStamp, cfPos.sx, cfPos.sy - tilePx * 0.2, 4.1 * tilePx * cfFlicker, 0.48 * glowStrength);
        }

        // 3) Street Lamps & Harbor Beacons (Field)
        if (isField) {
          const streetLamps: Array<{ x: number; y: number }> = Array.isArray(engine.streetLampProps)
            ? engine.streetLampProps
            : [];
          for (let i = 0; i < streetLamps.length; i++) {
            const pr = streetLamps[i];
            if (pr.x < minTx - 5 || pr.x > maxTx + 5 || pr.y < minTy - 5 || pr.y > maxTy + 5) continue;
            const pos = proj.worldToScreen(pr.x + 0.5, pr.y + 0.5);
            const fl = isReducedMotion ? 1 : 0.94 + Math.sin(now * 0.007 + pr.x * 0.9) * 0.06;
            drawLightPool(warmStamp, pos.sx, pos.sy - tilePx * 0.55, 3.3 * tilePx, 0.34 * glowStrength * fl);
          }

          const beacons: Array<{ x: number; y: number }> = Array.isArray(engine.harborBeacons)
            ? engine.harborBeacons
            : [];
          for (let i = 0; i < beacons.length; i++) {
            const sp = beacons[i];
            if (sp.x < minTx - 5 || sp.x > maxTx + 5 || sp.y < minTy - 5 || sp.y > maxTy + 5) continue;
            const pos = proj.worldToScreen(sp.x + 0.5, sp.y + 0.5);
            drawLightPool(warmStamp, pos.sx, pos.sy - tilePx * 0.4, 3.6 * tilePx, 0.30 * glowStrength);
          }

          // Waypoints & Shrines subtle arcane-blue sanctuary glow
          if (arcaneStamp) {
            for (const wp of world?.waypoints || []) {
              if (wp.x < minTx - 5 || wp.x > maxTx + 5 || wp.y < minTy - 5 || wp.y > maxTy + 5) continue;
              const pos = proj.worldToScreen(wp.x + 0.5, wp.y + 0.5);
              const pulse = isReducedMotion ? 1 : 0.9 + Math.sin(now * 0.004 + wp.x) * 0.1;
              drawLightPool(arcaneStamp, pos.sx, pos.sy - tilePx * 0.3, 3.4 * tilePx * pulse, 0.32 * glowStrength);
            }
            for (const sh of world?.shrines || []) {
              if (sh.x < minTx - 5 || sh.x > maxTx + 5 || sh.y < minTy - 5 || sh.y > maxTy + 5) continue;
              const pos = proj.worldToScreen(sh.x + 0.5, sh.y + 0.5);
              drawLightPool(arcaneStamp, pos.sx, pos.sy - tilePx * 0.3, 3.2 * tilePx, 0.30 * glowStrength);
            }
          }
        } else if (isHub && arcaneStamp) {
          // Elwin Starlight Fountain & Open World Portal arcane glows
          const fPos = proj.worldToScreen(17.8, 12.2);
          drawLightPool(arcaneStamp, fPos.sx, fPos.sy - tilePx * 0.4, 3.8 * tilePx, 0.30 * glowStrength);
          const pPos = proj.worldToScreen(ELWIN_HUB_SIZE.portalX + 0.5, ELWIN_HUB_SIZE.portalY + 0.5);
          drawLightPool(arcaneStamp, pPos.sx, pPos.sy - tilePx * 0.5, 4.0 * tilePx, 0.34 * glowStrength);
        } else if (isTavern) {
          // Cozy crackling fireplace hearth light in Tavern interior
          const fpPos = proj.worldToScreen(6.2, 1.5);
          const fpFlicker = isReducedMotion ? 1 : 0.9 + Math.sin(now * 0.012) * 0.1;
          drawLightPool(warmStamp, fpPos.sx, fpPos.sy - tilePx * 0.3, 5.2 * tilePx * fpFlicker, 0.46 * glowStrength);
        }

        // 4) Nearby NPC warm lantern pools (capped to 14 visible)
        let npcLightsDrawn = 0;
        const drawNpcLightList = (list: any[] | undefined, isGridBased = false) => {
          if (!Array.isArray(list)) return;
          for (let i = 0; i < list.length && npcLightsDrawn < 14; i++) {
            const n = list[i];
            if (!n) continue;
            const ntx = isGridBased ? n.x + 0.5 : (n.x ?? n.gridX * TILE_SIZE) / TILE_SIZE + 0.5;
            const nty = isGridBased ? n.y + 0.5 : (n.y ?? n.gridY * TILE_SIZE) / TILE_SIZE + 0.5;
            if (ntx < minTx - 3 || ntx > maxTx + 3 || nty < minTy - 3 || nty > maxTy + 3) continue;
            const pos = proj.worldToScreen(ntx, nty);
            drawLightPool(warmStamp, pos.sx, pos.sy - tilePx * 0.3, 2.35 * tilePx, 0.22 * glowStrength);
            npcLightsDrawn++;
          }
        };
        if (isField) {
          drawNpcLightList(engine.npcs);
          drawNpcLightList(engine.ambientNpcs);
        } else if (isHub) {
          drawNpcLightList(engine.elwinRoamingNpcs);
        } else if (isTavern) {
          drawNpcLightList(TAVERN_NPCS, true);
        } else if (isLibrary) {
          drawNpcLightList(LIBRARY_LIBRARIANS, true);
        }
      }

      ctx.restore();
    }
  }

  // Floating Sweating Sun (daytime) / Smiling Moon (nighttime) when high-altitude paragliding above terrain
  if ((isField || isHub) && !engine.worldMapOverview && skyInfo?.isParagliding) {
    drawSkyCelestialBody(ctx, vw, vh, clockHour, now, skyInfo, true);
  }

  // Full Open-World Weather & Ambient Atmosphere (Snow, Rain + Puddle Ripples, Wind Ribbons, Night Fireflies & Day Pollen)
  if ((isField || isHub) && !isIndoor && !engine.worldMapOverview) {
    const tSec = (sceneTime > 0 ? sceneTime : 0) * 0.001;
    const worldOrigin = proj.worldToScreen(0, 0);

    if (engine.weather === 'snow') {
      const flakeCount = isLowPerf ? 56 : 115;
      const spanX = vw + 40;
      const spanY = vh + 40;
      ctx.save();
      for (let layer = 0; layer < 3; layer++) {
        ctx.fillStyle =
          layer === 2
            ? 'rgba(255, 255, 255, 0.72)'
            : layer === 1
              ? 'rgba(224, 242, 254, 0.52)'
              : 'rgba(186, 230, 253, 0.34)';
        ctx.beginPath();
        const speedY = 44 + layer * 36;
        const speedX = 14 + layer * 12;
        const radiusBase = 1.15 + layer * 0.82;
        const parallax = 0.72 + layer * 0.14;
        const camAnchorX = worldOrigin.sx * parallax;
        const camAnchorY = worldOrigin.sy * parallax;
        for (let i = layer; i < flakeCount; i += 3) {
          const rawX =
            camAnchorX + i * 173.7 + Math.sin(tSec * 1.15 + i * 0.7) * (18 + layer * 10) + tSec * speedX;
          const rawY = camAnchorY + i * 131.9 + tSec * speedY;
          const sx = (((rawX % spanX) + spanX) % spanX) - 20;
          const sy = (((rawY % spanY) + spanY) % spanY) - 20;
          const r = radiusBase + (i % 2) * 0.5;
          ctx.moveTo(sx + r, sy);
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      ctx.restore();
    } else if (engine.weather === 'rain') {
      const tMs = sceneTime > 0 ? sceneTime : 0;
      const spanX = vw + 48;
      const spanY = vh + 48;
      const wrap = (v: number, m: number) => ((v % m) + m) % m;

      ctx.save();
      // Subtle overcast storm tint
      ctx.fillStyle = 'rgba(15, 23, 42, 0.11)';
      ctx.fillRect(0, 0, vw, vh);
      if (!isReducedMotion && !isLowPerf) {
        if (now - state.lastRainLightningAt > 11000) {
          state.lastRainLightningAt = now;
        }
        if (now - state.lastRainLightningAt < 110) {
          ctx.fillStyle = 'rgba(224, 242, 254, 0.14)';
          ctx.fillRect(0, 0, vw, vh);
        }
      }

      ctx.lineCap = 'round';
      // Far diagonal translucent rain streaks
      const farCount = isLowPerf ? 30 : 58;
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      for (let i = 0; i < farCount; i++) {
        const spdY = 0.58 + (i % 5) * 0.05;
        const spdX = -0.14;
        const len = 12 + (i % 4) * 2.0;
        const rx = wrap(worldOrigin.sx * 0.4 + i * 193.7 + tMs * spdX, spanX) - 24;
        const ry = wrap(worldOrigin.sy * 0.4 + i * 117.3 + tMs * spdY, spanY) - 24;
        const dx = (spdX / spdY) * len;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + dx, ry + len);
      }
      ctx.stroke();

      // Near crisp diagonal rain streaks
      const nearCount = isLowPerf ? 18 : 38;
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.50)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < nearCount; i++) {
        const spdY = 0.92 + (i % 4) * 0.08;
        const spdX = -0.22;
        const len = 17 + (i % 3) * 3.0;
        const rx = wrap(worldOrigin.sx * 0.7 + i * 251.9 + 47 + tMs * spdX, spanX) - 24;
        const ry = wrap(worldOrigin.sy * 0.7 + i * 149.3 + 29 + tMs * spdY, spanY) - 24;
        const dx = (spdX / spdY) * len;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + dx, ry + len);
      }
      ctx.stroke();

      // Subtle expanding elliptical ground puddle ripples
      if (!isReducedMotion) {
        const rippleCount = isLowPerf ? 6 : 16;
        ctx.lineWidth = 1.05;
        for (let i = 0; i < rippleCount; i++) {
          const period = 540 + (i % 5) * 105;
          const phase = ((tMs + i * 179) % period) / period;
          const cycle = Math.floor((tMs + i * 179) / period);
          const rx = wrap((i * 137.5 + cycle * 91.3) * 1.7, Math.max(40, vw - 28)) + 14;
          const ry = wrap((i * 89.1 + cycle * 67.7) * 1.9, Math.max(40, vh - 28)) + 14;
          const radius = 2.0 + phase * 7.2;
          ctx.strokeStyle = `rgba(224, 242, 254, ${((1 - phase) * 0.36).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(rx, ry, radius, radius * 0.44, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    } else if (engine.weather === 'wind') {
      const boostActive = engine.activeVehicle === 'paraglider';
      const ribbonCount = isLowPerf ? 10 : boostActive ? 26 : 16;
      const speed = boostActive ? 340 : 210;
      const spanX = vw + 180;
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < ribbonCount; i++) {
        const ribbonLen = (boostActive ? 86 : 62) + (i % 4) * 18;
        const rawX = i * 217.3 + tSec * (speed + (i % 3) * 45);
        const sx = (((rawX % spanX) + spanX) % spanX) - 100;
        const sy =
          (((i * 129.7 + Math.sin(tSec * 1.4 + i * 0.9) * 28) % vh) + vh) % vh;
        const wave = Math.sin(tSec * 3.1 + i * 1.3) * 7;
        const alpha = (boostActive ? 0.42 : 0.28) * (0.65 + 0.35 * Math.sin(tSec * 2.2 + i));
        ctx.strokeStyle = boostActive
          ? `rgba(125, 211, 252, ${alpha.toFixed(3)})`
          : `rgba(209, 250, 229, ${alpha.toFixed(3)})`;
        ctx.lineWidth = boostActive ? 2.1 : 1.5;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + ribbonLen * 0.5, sy + wave, sx + ribbonLen, sy - wave * 0.45);
        ctx.stroke();
      }
      ctx.restore();
    } else if (!isReducedMotion) {
      // Calm Atmosphere: Warm bobbing golden fireflies at night, sunlit pollen/petals by day
      const spanX = vw + 48;
      const spanY = vh + 48;
      if (lighting.lampGlowAlpha > 0.25) {
        const fireflyCount = isLowPerf ? 10 : 22;
        ctx.save();
        if (!isLowPerf) ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < fireflyCount; i++) {
          const par = 0.65 + (i % 3) * 0.16;
          const rawX =
            worldOrigin.sx * par + i * 163.9 + Math.sin(tSec * (0.65 + (i % 4) * 0.18) + i * 1.4) * 32;
          const rawY =
            worldOrigin.sy * par + i * 119.3 + Math.cos(tSec * (0.55 + (i % 3) * 0.2) + i * 1.9) * 22;
          const fx = (((rawX % spanX) + spanX) % spanX) - 24;
          const fy = (((rawY % spanY) + spanY) % spanY) - 24;
          const blink = 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(tSec * 2.1 + i * 1.73), 2);
          const r = 1.7 + (i % 3) * 0.55;
          ctx.globalAlpha = blink * 0.88;
          ctx.fillStyle = i % 3 === 0 ? '#fef08a' : '#fbbf24';
          ctx.beginPath();
          ctx.arc(fx, fy, r, 0, Math.PI * 2);
          ctx.fill();
          if (!isLowPerf) {
            ctx.globalAlpha = blink * 0.26;
            ctx.beginPath();
            ctx.arc(fx, fy, r * 3.1, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      } else {
        const moteCount = isLowPerf ? 8 : 18;
        ctx.save();
        for (let i = 0; i < moteCount; i++) {
          const par = 0.6 + (i % 3) * 0.15;
          const rawX =
            worldOrigin.sx * par + i * 181.3 + tSec * (11 + (i % 3) * 4) + Math.sin(tSec * 1.1 + i) * 16;
          const rawY =
            worldOrigin.sy * par + i * 137.1 + tSec * (6 + (i % 4) * 2.5) + Math.cos(tSec * 0.9 + i * 1.3) * 12;
          const mx = (((rawX % spanX) + spanX) % spanX) - 24;
          const my = (((rawY % spanY) + spanY) % spanY) - 24;
          const shimmer = 0.35 + 0.35 * Math.sin(tSec * 1.9 + i * 2.1);
          ctx.globalAlpha = shimmer;
          if (i % 4 === 0) {
            // Soft fluttering sunlit leaf / blossom petal
            ctx.save();
            ctx.translate(mx, my);
            ctx.rotate(tSec * 1.4 + i);
            ctx.fillStyle = i % 8 === 0 ? '#fde68a' : '#bbf7d0';
            ctx.beginPath();
            ctx.ellipse(0, 0, 3.0, 1.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else {
            ctx.fillStyle = '#fef9c3';
            ctx.beginPath();
            ctx.arc(mx, my, 1.3 + (i % 2) * 0.55, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    // Volumetric diagonal sunbeams (god rays) during dawn & golden hour, aligned with upper-right Sun
    if (!isLowPerf && (engine.weather === 'clear' || engine.weather === 'wind')) {
      let rayStrength = 0;
      if (clockHour >= 5.5 && clockHour <= 8.6) {
        rayStrength = Math.sin(((clockHour - 5.5) / 3.1) * Math.PI);
      } else if (clockHour >= 15.8 && clockHour <= 19.2) {
        rayStrength = Math.sin(((clockHour - 15.8) / 3.4) * Math.PI);
      }
      if (rayStrength > 0.06) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const rayCount = vw < 640 ? 2 : 3;
        for (let i = 0; i < rayCount; i++) {
          const sway = isReducedMotion ? 0 : Math.sin(tSec * 0.42 + i * 2.15) * 24;
          const topX = vw * (0.48 + i * 0.22) + sway;
          const topY = -24;
          const beamW = (vw < 640 ? 48 : 66) + i * 18;
          const slantX = vh * 0.44;
          const rayGrad = ctx.createLinearGradient(topX, topY, topX - slantX * 0.85, vh * 0.86);
          const peakA = (0.048 + (i % 2) * 0.018) * rayStrength;
          rayGrad.addColorStop(0, `rgba(255, 226, 158, ${peakA.toFixed(3)})`);
          rayGrad.addColorStop(0.62, `rgba(251, 191, 96, ${(peakA * 0.36).toFixed(3)})`);
          rayGrad.addColorStop(1, 'rgba(251, 191, 96, 0)');
          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(topX, topY);
          ctx.lineTo(topX + beamW, topY);
          ctx.lineTo(topX + beamW - slantX, vh * 0.92);
          ctx.lineTo(topX - slantX - beamW * 0.35, vh * 0.92);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // Nocturnal Volumetric Lunar Moonbeams during clear/windy nights (AAA-026)
    if (!isLowPerf && (engine.weather === 'clear' || engine.weather === 'wind')) {
      let moonStrength = 0;
      if (clockHour >= 20.0 || clockHour <= 5.0) {
        const nightPos = clockHour >= 20.0 ? (clockHour - 20.0) / 9.0 : (clockHour + 4.0) / 9.0;
        moonStrength = Math.sin(Math.max(0, Math.min(1, nightPos)) * Math.PI);
      }
      if (moonStrength > 0.08) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const rayCount = vw < 640 ? 2 : 3;
        for (let i = 0; i < rayCount; i++) {
          const sway = isReducedMotion ? 0 : Math.sin(tSec * 0.34 + i * 2.4) * 18;
          const topX = vw * (0.2 + i * 0.28) + sway;
          const topY = -24;
          const beamW = (vw < 640 ? 44 : 62) + i * 16;
          const slantX = vh * 0.36;
          const rayGrad = ctx.createLinearGradient(topX, topY, topX + slantX * 0.78, vh * 0.84);
          const peakA = (0.042 + (i % 2) * 0.015) * moonStrength;
          rayGrad.addColorStop(0, `rgba(196, 222, 255, ${peakA.toFixed(3)})`);
          rayGrad.addColorStop(0.58, `rgba(147, 197, 253, ${(peakA * 0.34).toFixed(3)})`);
          rayGrad.addColorStop(1, 'rgba(147, 197, 253, 0)');
          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(topX, topY);
          ctx.lineTo(topX + beamW, topY);
          ctx.lineTo(topX + beamW + slantX, vh * 0.88);
          ctx.lineTo(topX + slantX - beamW * 0.3, vh * 0.88);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // Atmospheric Horizon Mist Veil for rain, snow, and early dawn aerial perspective (AAA-026)
    if (!isLowPerf) {
      const isDawnMist =
        (engine.weather === 'clear' || engine.weather === 'wind') && clockHour >= 5.0 && clockHour <= 7.6;
      const isWeatherMist = engine.weather === 'rain' || engine.weather === 'snow';
      if (isDawnMist || isWeatherMist) {
        const mistH = Math.round(vh * 0.26);
        const mistAlpha =
          engine.weather === 'rain'
            ? 0.14
            : engine.weather === 'snow'
              ? 0.15
              : 0.11 * Math.sin(((clockHour - 5.0) / 2.6) * Math.PI);
        if (mistAlpha > 0.015) {
          ctx.save();
          const mistGrad = ctx.createLinearGradient(0, 0, 0, mistH);
          const rgb =
            engine.weather === 'rain'
              ? '182, 198, 214'
              : engine.weather === 'snow'
                ? '234, 242, 252'
                : '252, 232, 198';
          mistGrad.addColorStop(0, `rgba(${rgb}, ${mistAlpha.toFixed(3)})`);
          mistGrad.addColorStop(0.55, `rgba(${rgb}, ${(mistAlpha * 0.42).toFixed(3)})`);
          mistGrad.addColorStop(1, `rgba(${rgb}, 0)`);
          ctx.fillStyle = mistGrad;
          ctx.fillRect(0, 0, vw, mistH);
          ctx.restore();
        }
      }
    }
  }

  // Subtle cached biome depth edge vignette for AAA 2.5D contrast & framing
  if (!engine.worldMapOverview) {
    const vig = getOpenWorldVignetteCanvas();
    if (vig) {
      ctx.save();
      ctx.globalAlpha = isLowPerf ? 0.38 : lighting.lampGlowAlpha > 0.5 ? 0.78 : 0.56;
      ctx.drawImage(vig, 0, 0, vw, vh);
      ctx.restore();
    }
  }

  ctx.restore();
}

export function installQuarterViewMode(): void {
  if (installed) return;
  installed = true;

  const proto = BrowserQuestEngine.prototype as any;
  const origRender = proto.render;
  const origHandleCanvasTap = proto.handleCanvasTap;
  const origSetJoystickVector = proto.setJoystickVector;
  const origUpdatePlayerMovement = proto.updatePlayerMovement;

  proto.render = function patchedRender(now: number): void {
    if (this.__diaPendingVehicleSpot && this.worldMode === 'field' && this.player) {
      const pend = this.__diaPendingVehicleSpot as { spot: (typeof WORLD_VEHICLE_SPOTS)[number]; dockTx: number; dockTy: number };
      const dSpot = Math.abs(this.player.gridX - pend.spot.x) + Math.abs(this.player.gridY - pend.spot.y);
      const dDock = Math.abs(this.player.gridX - pend.dockTx) + Math.abs(this.player.gridY - pend.dockTy);
      if (Math.min(dSpot, dDock) <= 5 || (!this.player.path?.length && Math.min(dSpot, dDock) <= 8)) {
        this.__diaPendingVehicleSpot = null;
        if (pend.spot.kind === 'ship' && dSpot > 4) {
          const nearWalk = typeof this.findNearestWalkableTile === 'function'
            ? this.findNearestWalkableTile(pend.dockTx, pend.dockTy)
            : { x: pend.spot.x, y: pend.spot.y };
          this.player.gridX = nearWalk.x;
          this.player.gridY = nearWalk.y;
          this.player.x = nearWalk.x * TILE_SIZE;
          this.player.y = nearWalk.y * TILE_SIZE;
        }
        this.mountVehicle?.(pend.spot.kind, pend.spot);
      }
    }
    if (!isDiaQuarterViewEnabled() || this.worldMapOverview) {
      return origRender.call(this, now);
    }
    renderQuarterViewSnshero(this, now);
  };

  proto.handleCanvasTap = function patchedHandleCanvasTap(clientX: number, clientY: number): void {
    if (!this.started || !this.canvas) return;
    if (!isDiaQuarterViewEnabled() || this.worldMapOverview) {
      return origHandleCanvasTap.call(this, clientX, clientY);
    }

    const rect = this.canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;

    if (this.worldMode === 'field' && Array.isArray(this.fieldTownHouseHitRects)) {
      const fPad = 6;
      const clickedFieldHouse = this.fieldTownHouseHitRects.find(
        (r: any) => px >= r.x - fPad && px <= r.x + r.w + fPad && py >= r.y - fPad && py <= r.y + r.h + fPad,
      );
      if (clickedFieldHouse) {
        this.audio?.unlock?.();
        this.onTownDistrictClickCb?.(clickedFieldHouse.id);
        return;
      }
    }

    if (this.worldMode === 'field' && Array.isArray(this.__diaVehicleSpotHitRects)) {
      const vPad = 8;
      const hit = this.__diaVehicleSpotHitRects.find(
        (r: any) => px >= r.x - vPad && px <= r.x + r.w + vPad && py >= r.y - vPad && py <= r.y + r.h + vPad,
      );
      if (hit) {
        this.audio?.unlock?.();
        this.player.targetId = null;
        this.tapMarker = { x: hit.dockTx, y: hit.dockTy, expiresAt: Date.now() + 900 };
        const dSpot = Math.abs(this.player.gridX - hit.spot.x) + Math.abs(this.player.gridY - hit.spot.y);
        const dDock = Math.abs(this.player.gridX - hit.dockTx) + Math.abs(this.player.gridY - hit.dockTy);
        if (Math.min(dSpot, dDock) <= 8) {
          this.__diaPendingVehicleSpot = null;
          if (hit.spot.kind === 'ship' && dSpot > 4) {
            const nearWalk = typeof this.findNearestWalkableTile === 'function'
              ? this.findNearestWalkableTile(hit.dockTx, hit.dockTy)
              : { x: hit.spot.x, y: hit.spot.y };
            this.player.gridX = nearWalk.x;
            this.player.gridY = nearWalk.y;
            this.player.x = nearWalk.x * TILE_SIZE;
            this.player.y = nearWalk.y * TILE_SIZE;
          }
          this.mountVehicle?.(hit.spot.kind, hit.spot);
        } else {
          this.__diaPendingVehicleSpot = { spot: hit.spot, dockTx: hit.dockTx, dockTy: hit.dockTy };
          const dest = typeof this.findNearestWalkableTile === 'function'
            ? this.findNearestWalkableTile(hit.dockTx, hit.dockTy)
            : { x: hit.spot.x, y: hit.spot.y };
          if (typeof this.findLongPath === 'function') {
            this.player.path = this.findLongPath(dest.x, dest.y);
          }
        }
        return;
      }
    }
    if (this.worldMode === 'field' && Array.isArray(this.__diaFishHitRects)) {
      const fishPad = 16;
      const hitFish = this.__diaFishHitRects.find(
        (r: any) =>
          px >= r.x - fishPad && px <= r.x + r.w + fishPad && py >= r.y - fishPad && py <= r.y + r.h + fishPad,
      );
      if (hitFish) {
        this.triggerLakeFishing?.(hitFish.tx, hitFish.ty);
        return;
      }
    }
    this.__diaPendingVehicleSpot = null;

    const state = getIsoState(this);
    const proj = makeProjection(this, state);
    const { tx, ty } = proj.screenToWorld(px, py);

    // Check clicking "전직 제단" (Class Altar) building inside Base Village (dynamic hubFacilities coords)
    if (this.worldMode === 'field') {
      const sanctuaryFac = (this.assets?.world?.hubFacilities || []).find((f: any) => f?.id === 'class_sanctuary');
      const fRect = this.__diaFieldSanctuaryHitRect;
      const hitRect =
        fRect &&
        px >= fRect.x - 8 &&
        px <= fRect.x + fRect.w + 8 &&
        py >= fRect.y - 8 &&
        py <= fRect.y + fRect.h + 8;
      const sx0 = sanctuaryFac?.x ?? 88;
      const sy0 = sanctuaryFac?.y ?? 44;
      const doorX = sanctuaryFac?.doorX ?? sx0 + 3;
      const doorY = sanctuaryFac?.doorY ?? sy0 + 8;
      const hitTiles = tx >= sx0 - 0.5 && tx <= sx0 + 6.5 && ty >= sy0 - 0.5 && ty <= doorY + 0.5;
      if (hitRect || hitTiles) {
        this.audio?.unlock?.();
        this.tapMarker = { x: doorX, y: doorY, expiresAt: Date.now() + 900 };
        this.player.targetId = null;
        this.autoPlay = false;
        this.pendingHubFacilityWalkId = null;
        const doorPt =
          typeof this.findNearestWalkableTile === 'function'
            ? this.findNearestWalkableTile(doorX, doorY)
            : { x: doorX, y: doorY };
        this.player.gridX = doorPt.x;
        this.player.gridY = doorPt.y;
        this.player.x = doorPt.x * TILE_SIZE;
        this.player.y = doorPt.y * TILE_SIZE;
        this.player.path = [];
        this.player.animState = 'idle';
        this.resetTrailAroundPlayer?.();
        this.centerCameraImmediate?.();
        this.audio?.play?.('teleport');
        this.broadcastSelfState?.(true);
        this.openFacility?.('class_sanctuary');
        return;
      }
    }

    // Check clicking "전직 제단" (Class Altar) building inside Elwin Village (swapped to x:17.5, y:18)
    if (this.worldMode === 'elwin_hub') {
      const sRect = this.__diaSanctuaryHitRect;
      const hitRect =
        sRect &&
        px >= sRect.x - 8 &&
        px <= sRect.x + sRect.w + 8 &&
        py >= sRect.y - 8 &&
        py <= sRect.y + sRect.h + 8;
      const hitTiles = tx >= 17.0 && tx <= 23.0 && ty >= 17.6 && ty <= 23.2;
      if (hitRect || hitTiles) {
        this.audio?.unlock?.();
        this.tapMarker = { x: 20, y: 23, expiresAt: Date.now() + 900 };
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('snshero:dia-open-sanctuary'));
        }
        return;
      }
    }

    const tilePx = TILE_SIZE * Math.max(0.75, Math.min(3.5, Number(this.zoom) || 2));
    const fakeClientX = rect.left + (tx - this.cameraX) * tilePx;
    const fakeClientY = rect.top + (ty - this.cameraY) * tilePx;

    const savedRects = this.fieldTownHouseHitRects;
    this.fieldTownHouseHitRects = [];
    try {
      origHandleCanvasTap.call(this, fakeClientX, fakeClientY);
    } finally {
      this.fieldTownHouseHitRects = savedRects;
    }
  };

  proto.setJoystickVector = function patchedSetJoystickVector(dx: number, dy: number): void {
    if (!isDiaQuarterViewEnabled() || this.worldMapOverview || (dx === 0 && dy === 0)) {
      return origSetJoystickVector.call(this, dx, dy);
    }
    const isoDx = (dx + dy) * Math.SQRT1_2;
    const isoDy = (dy - dx) * Math.SQRT1_2;
    return origSetJoystickVector.call(this, isoDx, isoDy);
  };

  if (typeof origUpdatePlayerMovement === 'function') {
    proto.updatePlayerMovement = function patchedUpdatePlayerMovement(dt: number, now: number): void {
      if (!isDiaQuarterViewEnabled() || this.worldMapOverview || !this.keysDown) {
        return origUpdatePlayerMovement.call(this, dt, now);
      }

      let kx = 0;
      let ky = 0;
      if (this.keysDown.has('ArrowLeft') || this.keysDown.has('KeyA')) kx -= 1;
      if (this.keysDown.has('ArrowRight') || this.keysDown.has('KeyD')) kx += 1;
      if (this.keysDown.has('ArrowUp') || this.keysDown.has('KeyW')) ky -= 1;
      if (this.keysDown.has('ArrowDown') || this.keysDown.has('KeyS')) ky += 1;

      if (kx === 0 && ky === 0) {
        return origUpdatePlayerMovement.call(this, dt, now);
      }

      const isoDx = (kx + ky) * Math.SQRT1_2;
      const isoDy = (ky - kx) * Math.SQRT1_2;

      const savedJoyX = this.joystickVec.x;
      const savedJoyY = this.joystickVec.y;
      const heldDirKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS'].filter((k) =>
        this.keysDown.has(k),
      );
      for (const k of heldDirKeys) this.keysDown.delete(k);
      this.joystickVec.x = isoDx;
      this.joystickVec.y = isoDy;

      try {
        return origUpdatePlayerMovement.call(this, dt, now);
      } finally {
        for (const k of heldDirKeys) this.keysDown.add(k);
        this.joystickVec.x = savedJoyX;
        this.joystickVec.y = savedJoyY;
      }
    };
  }
}
