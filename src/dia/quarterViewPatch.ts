import { BrowserQuestEngine } from '../quest/engine';
import {
  ELWIN_HUB_DECOR_TREES,
  ELWIN_HUB_FACILITIES,
  ELWIN_HUB_SIZE,
  ELWIN_HUB_STORY_NPC,
  LIBRARY_INTERIOR_SIZE,
  LIBRARY_LIBRARIANS,
  TAVERN_INTERIOR_SIZE,
  TAVERN_NPCS,
  getElwinHubTileKind,
} from '../quest/elwinHubData';
import { WORLD_VEHICLE_SPOTS, getTimeOfDayLighting, isWaterTile } from '../quest/openWorldData';
import { TOWN_DISTRICT_DEFS, isDistrictRewardReady, loadTownState, type TownDistrictId } from '../quest/townManagement';
import {
  dir8FromOrientation,
  dir8FromScreenDelta,
  getDiaAssets,
  pickMonsterCell,
  type DiaAssetBank,
  type DiaTileKind,
} from './diaAssets';

const TILE_SIZE = 16;

interface ActorMotionState {
  prevX: number;
  prevY: number;
  dir8: number;
  stridePhase: number;
  moving: boolean;
  lastMoveAt: number;
}

interface IsoCameraState {
  camTx: number;
  camTy: number;
  lastWorldMode: string;
  initialized: boolean;
  actorMotion: Map<string, ActorMotionState>;
  lastFrameAt: number;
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
  zoom: number;
  worldToScreen: (tx: number, ty: number) => { sx: number; sy: number };
  screenToWorld: (sx: number, sy: number) => { tx: number; ty: number };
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
      actorMotion: new Map<string, ActorMotionState>(),
      lastFrameAt: performance.now(),
    };
    cameraStates.set(engine, state);
  }
  return state;
}

function makeProjection(engine: any, state: IsoCameraState): IsoProjection {
  const zoom = Math.max(0.85, Math.min(3.5, Number(engine.zoom) || 2));
  const isoW = Math.round(34 * zoom);
  const isoH = Math.round(17 * zoom);
  const halfW = isoW * 0.5;
  const halfH = isoH * 0.5;
  const viewCenterX = (engine.viewportW || 800) * 0.5;
  const viewCenterY = (engine.viewportH || 600) * 0.52;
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

function hash2D(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) % 1000;
}

function resolveRegionTileKind(region: any, gx: number, gy: number): DiaTileKind {
  const id = String(region?.id || '').toLowerCase();
  const theme = String(region?.theme || region?.biome || region?.name || '').toLowerCase();
  const key = `${id} ${theme}`;
  if (key.includes('lava') || key.includes('volcan') || key.includes('abyss') || key.includes('inferno') || key.includes('obsidian') || key.includes('demon') || key.includes('마계') || key.includes('화산') || key.includes('심연')) {
    return 'magma';
  }
  if (key.includes('snow') || key.includes('ice') || key.includes('frost') || key.includes('glacier') || key.includes('설원') || key.includes('빙하') || key.includes('혹한')) {
    return 'snow';
  }
  if (key.includes('desert') || key.includes('sand') || key.includes('dune') || key.includes('canyon') || key.includes('사막') || key.includes('황야')) {
    return 'desert';
  }
  if (key.includes('swamp') || key.includes('marsh') || key.includes('mire') || key.includes('bog') || key.includes('늪') || key.includes('독')) {
    return 'swamp';
  }
  if (key.includes('castle') || key.includes('ruin') || key.includes('crypt') || key.includes('catacomb') || key.includes('citadel') || key.includes('fort') || key.includes('성채') || key.includes('유적') || key.includes('지하')) {
    return 'stone';
  }
  // Subtle dirt/stone path variation in starting plains/forest
  if (hash2D(gx >> 1, gy >> 1) < 110) return 'road';
  return 'grass';
}

function updateActorMotion(
  state: IsoCameraState,
  actorId: string,
  x: number,
  y: number,
  orientation: string | undefined,
  now: number,
): ActorMotionState {
  let m = state.actorMotion.get(actorId);
  if (!m) {
    m = {
      prevX: x,
      prevY: y,
      dir8: dir8FromOrientation(orientation),
      stridePhase: 0,
      moving: false,
      lastMoveAt: 0,
    };
    state.actorMotion.set(actorId, m);
    return m;
  }

  const dx = x - m.prevX;
  const dy = y - m.prevY;
  const dist = Math.hypot(dx, dy);

  if (dist > 0.12 && dist < 240) {
    // Project world delta into 2:1 isometric screen delta so sprite always faces its visual travel direction
    const svx = dx - dy;
    const svy = (dx + dy) * 0.5;
    m.dir8 = dir8FromScreenDelta(svx, svy, m.dir8);
    m.stridePhase = (m.stridePhase + dist * 0.24) % (Math.PI * 200);
    m.moving = true;
    m.lastMoveAt = now;
  } else {
    if (now - m.lastMoveAt > 110) {
      m.moving = false;
    }
    if (dist >= 240) {
      m.dir8 = dir8FromOrientation(orientation);
    }
  }
  m.prevX = x;
  m.prevY = y;
  return m;
}

function pickHeroSheet(actor: any, assets: DiaAssetBank, isPlayer: boolean): HTMLImageElement {
  const hint = `${actor?.id || ''} ${actor?.name || ''} ${actor?.spriteName || ''} ${actor?.role || ''}`.toLowerCase();
  if (hint.includes('celia') || hint.includes('세리아')) return assets.heroCelia;
  if (hint.includes('ignis') || hint.includes('이그니스')) return assets.heroIgnis;
  if (hint.includes('grimli') || hint.includes('그림리')) return assets.heroGrimli;
  if (isPlayer) return assets.heroKadan;
  // Distribute co-op peers / AI players across our 4 Nano Banana 8-dir hero sheets
  let sum = 0;
  const idStr = String(actor?.id || actor?.name || 'hero');
  for (let i = 0; i < idStr.length; i++) sum += idStr.charCodeAt(i);
  const sheets = [assets.heroKadan, assets.heroCelia, assets.heroIgnis, assets.heroGrimli];
  return sheets[sum % sheets.length];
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
): void {
  // Top face
  ctx.fillStyle = topCol;
  ctx.beginPath();
  ctx.moveTo(sx, sy - halfH - wallH);
  ctx.lineTo(sx + halfW, sy - wallH);
  ctx.lineTo(sx, sy + halfH - wallH);
  ctx.lineTo(sx - halfW, sy - wallH);
  ctx.closePath();
  ctx.fill();

  // Left face
  ctx.fillStyle = leftCol;
  ctx.beginPath();
  ctx.moveTo(sx - halfW, sy - wallH);
  ctx.lineTo(sx, sy + halfH - wallH);
  ctx.lineTo(sx, sy + halfH);
  ctx.lineTo(sx - halfW, sy);
  ctx.closePath();
  ctx.fill();

  // Right face
  ctx.fillStyle = rightCol;
  ctx.beginPath();
  ctx.moveTo(sx + halfW, sy - wallH);
  ctx.lineTo(sx, sy + halfH - wallH);
  ctx.lineTo(sx, sy + halfH);
  ctx.lineTo(sx + halfW, sy);
  ctx.closePath();
  ctx.fill();
}

function drawPropSprite(
  ctx: CanvasRenderingContext2D,
  assets: DiaAssetBank,
  cellIndex: number,
  sx: number,
  sy: number,
  size: number,
): void {
  const img = assets.props;
  if (!img.complete || img.naturalWidth < 256) return;
  const col = cellIndex % 4;
  const row = Math.floor(cellIndex / 4);
  const cellW = Math.floor(img.naturalWidth / 4);
  const cellH = Math.floor(img.naturalHeight / 2);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + size * 0.04, size * 0.28, size * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.drawImage(
    img,
    col * cellW,
    row * cellH,
    cellW,
    cellH,
    sx - size * 0.5,
    sy - size * 0.88,
    size,
    size,
  );
}

function drawHero8Dir(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  dir8: number,
  sx: number,
  sy: number,
  size: number,
  motion: ActorMotionState,
  animState: string | undefined,
  now: number,
  isTarget = false,
  isPlayer = false,
): void {
  const bob = motion.moving ? Math.abs(Math.sin(motion.stridePhase)) * (size * 0.065) : Math.sin(now * 0.004) * (size * 0.014);
  const sway = motion.moving ? Math.sin(motion.stridePhase) * 0.04 : 0;

  let lungeX = 0;
  let lungeY = 0;
  if (animState === 'atk') {
    const atkPulse = Math.sin((now % 260) / 260 * Math.PI);
    const rad = ((dir8 * 45 + 90) * Math.PI) / 180;
    lungeX = Math.cos(rad) * atkPulse * size * 0.14;
    lungeY = Math.sin(rad) * atkPulse * size * 0.09;
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
  ctx.beginPath();
  ctx.ellipse(sx + lungeX * 0.5, sy + size * 0.03, size * 0.24, size * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isPlayer) {
    // Subtle warm golden hero aura ring
    ctx.strokeStyle = 'rgba(245, 194, 92, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(sx, sy + size * 0.02, size * 0.29, size * 0.14, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (isTarget) {
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(sx, sy + size * 0.02, size * 0.3, size * 0.15, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (sheet.complete && sheet.naturalWidth >= 256) {
    const col = dir8 % 4;
    const row = Math.floor(dir8 / 4);
    const cellW = Math.floor(sheet.naturalWidth / 4);
    const cellH = Math.floor(sheet.naturalHeight / 2);

    ctx.save();
    ctx.translate(sx + lungeX, sy + lungeY - bob);
    if (sway !== 0) ctx.rotate(sway);
    ctx.drawImage(sheet, col * cellW, row * cellH, cellW, cellH, -size * 0.5, -size * 0.88, size, size);
    ctx.restore();
  } else {
    ctx.fillStyle = isPlayer ? '#f59e0b' : '#60a5fa';
    ctx.beginPath();
    ctx.arc(sx, sy - size * 0.35, size * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Diablo-style attack slash arc
  if (animState === 'atk') {
    const rad = ((dir8 * 45 + 90) * Math.PI) / 180;
    ctx.save();
    ctx.translate(sx + lungeX, sy - size * 0.32 + lungeY);
    ctx.strokeStyle = isPlayer ? 'rgba(254, 215, 102, 0.85)' : 'rgba(248, 113, 113, 0.78)';
    ctx.lineWidth = Math.max(2, size * 0.045);
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.42, rad - 0.85, rad + 0.85);
    ctx.stroke();
    ctx.restore();
  }
}

function drawMonsterIso(
  ctx: CanvasRenderingContext2D,
  assets: DiaAssetBank,
  cellIndex: number,
  sx: number,
  sy: number,
  size: number,
  motion: ActorMotionState,
  animState: string | undefined,
  isBoss: boolean,
  isTarget: boolean,
  now: number,
): void {
  const bob = motion.moving ? Math.abs(Math.sin(motion.stridePhase)) * (size * 0.055) : Math.sin(now * 0.005 + cellIndex) * (size * 0.015);
  const flipLeft = motion.dir8 === 1 || motion.dir8 === 2 || motion.dir8 === 3;
  let lungeY = 0;
  if (animState === 'atk') {
    lungeY = Math.sin((now % 280) / 280 * Math.PI) * size * 0.1;
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + size * 0.04, size * 0.28, size * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isBoss) {
    const pulse = 0.55 + 0.35 * Math.sin(now * 0.007);
    ctx.strokeStyle = `rgba(220, 38, 38, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(sx, sy + size * 0.03, size * 0.38, size * 0.18, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (isTarget) {
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.92)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(sx, sy + size * 0.03, size * 0.34, size * 0.16, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const sheet = assets.monsters;
  if (sheet.complete && sheet.naturalWidth >= 256) {
    const col = cellIndex % 4;
    const row = Math.floor(cellIndex / 4);
    const cellW = Math.floor(sheet.naturalWidth / 4);
    const cellH = Math.floor(sheet.naturalHeight / 2);

    ctx.save();
    ctx.translate(sx, sy - bob + lungeY);
    if (flipLeft) ctx.scale(-1, 1);
    ctx.drawImage(sheet, col * cellW, row * cellH, cellW, cellH, -size * 0.5, -size * 0.88, size, size);
    ctx.restore();
  } else {
    ctx.fillStyle = isBoss ? '#dc2626' : '#ef4444';
    ctx.beginPath();
    ctx.arc(sx, sy - size * 0.35, size * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHpBarAndLabel(
  ctx: CanvasRenderingContext2D,
  sx: number,
  topY: number,
  name: string,
  hp: number | undefined,
  maxHp: number | undefined,
  color: string,
  borderColor: string,
  zoom: number,
  showHpBar: boolean,
): void {
  let y = topY;
  if (showHpBar && typeof hp === 'number' && typeof maxHp === 'number' && maxHp > 0) {
    const bw = Math.max(30, Math.round(22 * zoom));
    const bh = 4;
    const ratio = Math.max(0, Math.min(1, hp / maxHp));
    ctx.fillStyle = 'rgba(10, 8, 8, 0.85)';
    ctx.fillRect(sx - bw * 0.5 - 1, y - 1, bw + 2, bh + 2);
    ctx.fillStyle = ratio > 0.35 ? '#dc2626' : '#f97316';
    ctx.fillRect(sx - bw * 0.5, y, bw * ratio, bh);
    y -= 9;
  }

  if (!name) return;
  const fontSize = Math.max(10, Math.min(13, Math.round(5.4 * zoom)));
  ctx.save();
  ctx.font = `700 ${fontSize}px -apple-system, BlinkMacSystemFont, "Noto Sans KR", ui-monospace, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(name).width;
  const padX = 5;
  const pillW = tw + padX * 2;
  const pillH = fontSize + 5;
  ctx.fillStyle = 'rgba(12, 9, 8, 0.82)';
  ctx.fillRect(sx - pillW * 0.5, y - pillH * 0.5, pillW, pillH);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1;
  ctx.strokeRect(sx - pillW * 0.5, y - pillH * 0.5, pillW, pillH);
  ctx.fillStyle = color;
  ctx.fillText(name, sx, y + 0.5);
  ctx.restore();
}

function renderQuarterViewScene(engine: any, now: number): void {
  if (!engine.ctx || !engine.canvas) return;
  const ctx: CanvasRenderingContext2D = engine.ctx;
  const assets = getDiaAssets();
  const state = getIsoState(engine);

  const playerTx = (engine.player?.x ?? 0) / TILE_SIZE + 0.5;
  const playerTy = (engine.player?.y ?? 0) / TILE_SIZE + 0.5;
  const dt = Math.min(0.1, Math.max(0.004, (now - state.lastFrameAt) / 1000));
  state.lastFrameAt = now;

  const modeChanged = state.lastWorldMode !== engine.worldMode;
  const camDist = Math.hypot(playerTx - state.camTx, playerTy - state.camTy);
  if (!state.initialized || modeChanged || camDist > 12) {
    state.camTx = playerTx;
    state.camTy = playerTy;
    state.lastWorldMode = engine.worldMode;
    state.initialized = true;
  } else {
    const smooth = 1 - Math.exp(-10 * dt);
    state.camTx += (playerTx - state.camTx) * smooth;
    state.camTy += (playerTy - state.camTy) * smooth;
  }

  const proj = makeProjection(engine, state);
  const { isoW, isoH, halfW, halfH, zoom } = proj;
  const vw = engine.viewportW || 800;
  const vh = engine.viewportH || 600;

  ctx.save();
  ctx.setTransform(engine.dpr || 1, 0, 0, engine.dpr || 1, 0, 0);
  ctx.imageSmoothingEnabled = true;

  // Deep Diablo II gothic backdrop
  ctx.fillStyle = engine.worldMode === 'field' ? '#091420' : '#0a0808';
  ctx.fillRect(0, 0, vw, vh);

  const world = engine.assets?.world;
  const mapW: number = engine.width || 64;
  const mapH: number = engine.height || 64;
  const waterFrame = Math.floor(now / 520) % 2 === 0 ? assets.diamonds.water0 : assets.diamonds.water1;

  // Compute tile bounds covering screen diamond corners
  const c0 = proj.screenToWorld(-isoW, -isoH);
  const c1 = proj.screenToWorld(vw + isoW, -isoH);
  const c2 = proj.screenToWorld(vw + isoW, vh + isoH * 2);
  const c3 = proj.screenToWorld(-isoW, vh + isoH * 2);
  const minTx = Math.max(0, Math.floor(Math.min(c0.tx, c1.tx, c2.tx, c3.tx)) - 1);
  const maxTx = Math.min(mapW - 1, Math.ceil(Math.max(c0.tx, c1.tx, c2.tx, c3.tx)) + 1);
  const minTy = Math.max(0, Math.floor(Math.min(c0.ty, c1.ty, c2.ty, c3.ty)) - 1);
  const maxTy = Math.min(mapH - 1, Math.ceil(Math.max(c0.ty, c1.ty, c2.ty, c3.ty)) + 1);

  const drawQueue: Array<{ sortKey: number; draw: () => void }> = [];

  // 1. Render Isometric Ground Tiles (and collect deterministic props / walls)
  const isField = engine.worldMode === 'field';
  const isHub = engine.worldMode === 'elwin_hub';
  const isTavern = engine.worldMode === 'tavern_interior';
  const isLibrary = engine.worldMode === 'library_interior';

  const collisions: Set<number> | undefined = engine.collisions;

  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      const { sx, sy } = proj.worldToScreen(tx + 0.5, ty + 0.5);
      if (sx < -isoW || sx > vw + isoW || sy < -isoH * 2 || sy > vh + isoH * 2) continue;

      let diamond: HTMLCanvasElement | null = assets.diamonds.grass;
      let isBlockedPropSpot = false;
      let isWall = false;

      if (isField) {
        const idx = ty * mapW + tx;
        const water = isWaterTile(world, tx, ty);
        if (water) {
          diamond = waterFrame;
        } else {
          const region = typeof engine.getRegionAt === 'function' ? engine.getRegionAt(tx, ty) : null;
          const kind = resolveRegionTileKind(region, tx, ty);
          diamond = assets.diamonds[kind] || assets.diamonds.grass;
          if (collisions?.has(idx)) {
            isBlockedPropSpot = true;
          }
        }
      } else if (isHub) {
        const hubKind = getElwinHubTileKind(tx, ty);
        if (hubKind === 'road' || hubKind === 'plaza') {
          diamond = assets.diamonds.road;
        } else if (hubKind === 'water') {
          diamond = waterFrame;
        } else {
          diamond = assets.diamonds.grass;
        }
        if (tx === 0 || ty === 0 || tx === mapW - 1 || ty === mapH - 1) {
          isWall = true;
        }
      } else if (isTavern) {
        const inRug = tx >= 5 && tx <= mapW - 6 && ty >= 5 && ty <= mapH - 6;
        diamond = inRug ? assets.diamonds.carpet : assets.diamonds.wood;
        if (tx === 0 || ty === 0 || tx === mapW - 1 || ty === mapH - 1) {
          isWall = true;
        }
      } else if (isLibrary) {
        const inCarpet = tx >= 4 && tx <= mapW - 5 && ty >= 4 && ty <= mapH - 5;
        diamond = inCarpet ? assets.diamonds.carpet : assets.diamonds.stone;
        if (tx === 0 || ty === 0 || tx === mapW - 1 || ty === mapH - 1) {
          isWall = true;
        }
      }

      if (diamond) {
        ctx.drawImage(diamond, sx - halfW, sy - halfH, isoW + 1, isoH + 1);
      }

      if (isWall) {
        drawQueue.push({
          sortKey: tx + ty + 0.4,
          draw: () => {
            drawIsoWallBlock(
              ctx,
              sx,
              sy,
              halfW,
              halfH,
              isoH * 1.15,
              isTavern ? '#4a3020' : '#3a3430',
              isTavern ? '#2e1d12' : '#25211f',
              isTavern ? '#21140c' : '#1b1817',
            );
          },
        });
      } else if (isBlockedPropSpot && isField) {
        // Place sparse, crisp Nano Banana isometric props on blocked field tiles
        const h = hash2D(tx, ty);
        if (h < 165) {
          const region = typeof engine.getRegionAt === 'function' ? engine.getRegionAt(tx, ty) : null;
          const kind = resolveRegionTileKind(region, tx, ty);
          let cell = 0; // pine_tree
          if (kind === 'magma' || kind === 'stone') cell = h < 85 ? 2 : 3; // stone_pillar / brazier
          else if (kind === 'desert' || kind === 'swamp') cell = h < 110 ? 1 : 2; // dead_tree / pillar
          else cell = h < 125 ? 0 : 1; // pine_tree / dead_tree
          const propSize = isoW * (cell === 3 ? 0.95 : 1.38);
          drawQueue.push({
            sortKey: tx + ty + 0.55,
            draw: () => drawPropSprite(ctx, assets, cell, sx, sy, propSize),
          });
        }
      }
    }
  }

  // 2. Tap Destination Marker (Isometric Gold Diamond Pulse)
  if (engine.tapMarker && engine.tapMarker.expiresAt > now) {
    const { sx, sy } = proj.worldToScreen(engine.tapMarker.x + 0.5, engine.tapMarker.y + 0.5);
    const pulse = 0.65 + 0.35 * Math.sin(now * 0.015);
    drawIsoDiamondOutline(
      ctx,
      sx,
      sy,
      halfW * (0.7 + pulse * 0.25),
      halfH * (0.7 + pulse * 0.25),
      `rgba(250, 204, 21, ${(0.85 * pulse).toFixed(2)})`,
      'rgba(250, 204, 21, 0.16)',
      2,
    );
  }

  // 3. Scene-Specific Landmarks & Facilities
  if (isField) {
    // 3a. 4 Field Town-Management Houses (with real screen-space hitboxes for 1-click collection!)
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
      const bSize = isoW * 2.6;
      const def = TOWN_DISTRICT_DEFS[cfg.id];
      const dist = fieldTownState.districts[cfg.id];
      const ready = isDistrictRewardReady(fieldTownState, cfg.id);
      const pendingGold = Math.floor(dist.pendingGold);
      const isSelected = engine.selectedTownDistrictId === cfg.id;

      engine.fieldTownHouseHitRects.push({
        id: cfg.id,
        labelKo: def.nameKo,
        labelEn: def.nameEn,
        x: sx - bSize * 0.45,
        y: sy - bSize * 0.85,
        w: bSize * 0.9,
        h: bSize * 0.95,
        ready,
        pendingGold,
      });

      const bldgImg = engine.assets?.images?.get(cfg.assetKey);
      drawQueue.push({
        sortKey: cfg.tileX + cfg.tileY + 6.2,
        draw: () => {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
          ctx.beginPath();
          ctx.ellipse(sx, sy + bSize * 0.04, bSize * 0.42, bSize * 0.17, 0, 0, Math.PI * 2);
          ctx.fill();

          if (isSelected || ready) {
            const p = 0.6 + 0.4 * Math.sin(now * 0.008);
            ctx.strokeStyle = isSelected ? `rgba(250, 204, 21, ${p.toFixed(2)})` : `rgba(52, 211, 153, ${p.toFixed(2)})`;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.ellipse(sx, sy + bSize * 0.04, bSize * 0.46, bSize * 0.2, 0, 0, Math.PI * 2);
            ctx.stroke();
          }

          if (bldgImg && bldgImg.complete && bldgImg.naturalWidth > 0) {
            ctx.drawImage(bldgImg, sx - bSize * 0.5, sy - bSize * 0.88, bSize, bSize);
          } else {
            drawPropSprite(ctx, assets, 4, sx, sy, bSize * 0.85);
          }
          const label = `${engine.lang === 'ko' ? def.nameKo : def.nameEn} Lv.${dist.level}${ready ? ' ★' : ''}`;
          drawHpBarAndLabel(ctx, sx, sy - bSize * 0.9, label, undefined, undefined, '#fef3c7', cfg.flagColor, zoom, false);
        },
      });
    }

    // 3b. World Vehicle Spots
    for (const spot of WORLD_VEHICLE_SPOTS) {
      if (spot.x < minTx - 2 || spot.x > maxTx + 2 || spot.y < minTy - 2 || spot.y > maxTy + 2) continue;
      const { sx, sy } = proj.worldToScreen(spot.x + 0.5, spot.y + 0.5);
      drawQueue.push({
        sortKey: spot.x + spot.y + 0.7,
        draw: () => {
          drawIsoDiamondOutline(ctx, sx, sy, halfW * 0.85, halfH * 0.85, 'rgba(56, 189, 248, 0.75)', 'rgba(56, 189, 248, 0.16)', 1.5);
          drawPropSprite(ctx, assets, 5, sx, sy, isoW * 1.0);
          const vLabel = engine.lang === 'ko' ? spot.nameKo : spot.nameEn;
          drawHpBarAndLabel(ctx, sx, sy - isoW * 0.92, vLabel, undefined, undefined, '#bae6fd', '#38bdf8', zoom, false);
        },
      });
    }

    // 3c. Diablo Swirling Portal Visual
    if (engine.portalVisual && now - engine.portalVisual.createdAt < 2500) {
      const { sx, sy } = proj.worldToScreen(engine.portalVisual.x + 0.5, engine.portalVisual.y + 0.5);
      drawQueue.push({
        sortKey: engine.portalVisual.x + engine.portalVisual.y + 0.8,
        draw: () => {
          const r = isoW * 0.55;
          const grad = ctx.createRadialGradient(sx, sy - r * 0.6, 2, sx, sy - r * 0.6, r);
          grad.addColorStop(0, '#ffffff');
          grad.addColorStop(0.35, engine.portalVisual.color || '#38bdf8');
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(sx, sy - r * 0.6, r * 0.7, r, 0, 0, Math.PI * 2);
          ctx.fill();
        },
      });
    }

    // 3d. Chests
    for (const chest of engine.chests || []) {
      if (chest.opened) continue;
      if (chest.gridX < minTx - 1 || chest.gridX > maxTx + 1 || chest.gridY < minTy - 1 || chest.gridY > maxTy + 1) continue;
      const { sx, sy } = proj.worldToScreen(chest.gridX + 0.5, chest.gridY + 0.5);
      drawQueue.push({
        sortKey: chest.gridX + chest.gridY + 0.6,
        draw: () => drawPropSprite(ctx, assets, 7, sx, sy, isoW * 0.95),
      });
    }

    // 3e. Ground Items with Diablo II Rarity Beams
    for (const item of engine.items || []) {
      if (item.gridX < minTx - 1 || item.gridX > maxTx + 1 || item.gridY < minTy - 1 || item.gridY > maxTy + 1) continue;
      const { sx, sy } = proj.worldToScreen(item.gridX + 0.5, item.gridY + 0.5);
      const bob = Math.sin(now * 0.006 + item.gridX) * (3 * zoom);
      const isMythic = item.kind === 'goldensword' || item.kind === 'goldenarmor' || item.kind === 'firefox';
      const isRare = item.kind === 'redsword' || item.kind === 'redarmor' || item.kind === 'bluesword' || item.kind === 'platearmor';
      const beamCol = isMythic
        ? 'rgba(251, 146, 60, 0.65)'
        : isRare
          ? 'rgba(250, 204, 21, 0.52)'
          : 'rgba(56, 189, 248, 0.38)';
      drawQueue.push({
        sortKey: item.gridX + item.gridY + 0.65,
        draw: () => {
          const beamH = isoW * (isMythic ? 1.8 : 1.25);
          const grad = ctx.createLinearGradient(sx, sy - beamH, sx, sy);
          grad.addColorStop(0, 'rgba(0,0,0,0)');
          grad.addColorStop(1, beamCol);
          ctx.fillStyle = grad;
          ctx.fillRect(sx - isoW * 0.1, sy - beamH, isoW * 0.2, beamH);

          ctx.fillStyle = isMythic ? '#fb923c' : isRare ? '#facc15' : '#38bdf8';
          ctx.beginPath();
          ctx.arc(sx, sy - isoH * 0.4 + bob, Math.max(4, 3.2 * zoom), 0, Math.PI * 2);
          ctx.fill();
        },
      });
    }

    // 3f. Raid Ground Loot Drops
    for (const drop of engine.raidGroundDrops || []) {
      if (drop.collected) continue;
      if (drop.gridX < minTx - 2 || drop.gridX > maxTx + 2 || drop.gridY < minTy - 2 || drop.gridY > maxTy + 2) continue;
      const { sx, sy } = proj.worldToScreen(drop.gridX + 0.5, drop.gridY + 0.5);
      drawQueue.push({
        sortKey: drop.gridX + drop.gridY + 0.72,
        draw: () => {
          const beamH = isoW * 2.4;
          const col = drop.rarity === 'mythic' ? 'rgba(249, 115, 22, 0.78)' : 'rgba(192, 132, 252, 0.68)';
          const grad = ctx.createLinearGradient(sx, sy - beamH, sx, sy);
          grad.addColorStop(0, 'rgba(0,0,0,0)');
          grad.addColorStop(1, col);
          ctx.fillStyle = grad;
          ctx.fillRect(sx - isoW * 0.14, sy - beamH, isoW * 0.28, beamH);
          drawHpBarAndLabel(ctx, sx, sy - isoH * 0.9, drop.label || 'RAID LOOT', undefined, undefined, '#fed7aa', '#f97316', zoom, false);
        },
      });
    }

    // 3g. World Raid Boss
    const raid = engine.worldRaid;
    if (raid && raid.active && raid.hp > 0 && raid.gridX >= minTx - 5 && raid.gridX <= maxTx + 5 && raid.gridY >= minTy - 5 && raid.gridY <= maxTy + 5) {
      const { sx, sy } = proj.worldToScreen(raid.gridX + 0.5, raid.gridY + 0.5);
      const rm = updateActorMotion(state, 'world-raid-boss', raid.gridX * TILE_SIZE, raid.gridY * TILE_SIZE, 'down', now);
      const bossSize = isoW * 2.55;
      drawQueue.push({
        sortKey: raid.gridX + raid.gridY + 1.2,
        draw: () => {
          drawMonsterIso(ctx, assets, 7, sx, sy, bossSize, rm, 'atk', true, true, now);
          drawHpBarAndLabel(
            ctx,
            sx,
            sy - bossSize * 0.9,
            raid.nameKo || raid.nameEn || 'WORLD RAID BOSS',
            raid.hp,
            raid.maxHp,
            '#fecaca',
            '#ef4444',
            zoom,
            true,
          );
        },
      });
    }

    // 3h. Rainbow Treasure Goblin & Whimsydale Portal
    const rg = engine.rainbowGoblin;
    if (rg && rg.alive && rg.gridX >= minTx - 2 && rg.gridX <= maxTx + 2 && rg.gridY >= minTy - 2 && rg.gridY <= maxTy + 2) {
      const { sx, sy } = proj.worldToScreen(rg.x / TILE_SIZE + 0.5, rg.y / TILE_SIZE + 0.5);
      const gm = updateActorMotion(state, 'rainbow-goblin', rg.x, rg.y, 'down', now);
      const gSize = isoW * 1.15;
      drawQueue.push({
        sortKey: rg.x / TILE_SIZE + rg.y / TILE_SIZE + 0.9,
        draw: () => {
          drawMonsterIso(ctx, assets, 0, sx, sy, gSize, gm, 'walk', true, false, now);
          drawHpBarAndLabel(ctx, sx, sy - gSize * 0.92, '★ 보물 고블린', rg.hp, rg.maxHp, '#fde047', '#f59e0b', zoom, true);
        },
      });
    }
    const wp = engine.whimsyPortal;
    if (wp && wp.active) {
      const { sx, sy } = proj.worldToScreen(wp.gridX + 0.5, wp.gridY + 0.5);
      drawQueue.push({
        sortKey: wp.gridX + wp.gridY + 0.85,
        draw: () => {
          drawPropSprite(ctx, assets, 5, sx, sy, isoW * 1.3);
          drawHpBarAndLabel(ctx, sx, sy - isoW * 1.2, '무지개 차원문', undefined, undefined, '#f0abfc', '#d946ef', zoom, false);
        },
      });
    }
  } else if (isHub) {
    // Elwin Hub Decor Trees
    for (const t of ELWIN_HUB_DECOR_TREES) {
      if (t.x < minTx - 2 || t.x > maxTx + 2 || t.y < minTy - 2 || t.y > maxTy + 2) continue;
      const { sx, sy } = proj.worldToScreen(t.x + 0.5, t.y + 0.5);
      drawQueue.push({
        sortKey: t.x + t.y + 0.6,
        draw: () => drawPropSprite(ctx, assets, 0, sx, sy, isoW * 1.35),
      });
    }
    // Elwin Hub 14 Facilities
    for (const fac of ELWIN_HUB_FACILITIES) {
      const cx = fac.x + fac.wTiles * 0.5;
      const cy = fac.y + fac.hTiles * 0.5;
      if (cx < minTx - 6 || cx > maxTx + 6 || cy < minTy - 6 || cy > maxTy + 6) continue;
      const { sx, sy } = proj.worldToScreen(cx, cy);
      const door = proj.worldToScreen(fac.doorX + 0.5, fac.doorY + 0.5);
      const bSize = isoW * Math.max(1.8, Math.min(2.6, fac.wTiles * 0.45));
      drawQueue.push({
        sortKey: cx + cy + 1.5,
        draw: () => {
          drawIsoDiamondOutline(ctx, door.sx, door.sy, halfW * 0.75, halfH * 0.75, 'rgba(250, 204, 21, 0.85)', 'rgba(250, 204, 21, 0.22)', 1.5);
          drawPropSprite(ctx, assets, 4, sx, sy, bSize);
          const label = engine.lang === 'ko' ? fac.labelKo : fac.labelEn;
          drawHpBarAndLabel(ctx, sx, sy - bSize * 0.88, label, undefined, undefined, '#fef3c7', '#d97706', zoom, false);
        },
      });
    }
    // Elwin Portal back to Open World
    const portal = proj.worldToScreen(ELWIN_HUB_SIZE.portalX + 0.5, ELWIN_HUB_SIZE.portalY + 0.5);
    drawQueue.push({
      sortKey: ELWIN_HUB_SIZE.portalX + ELWIN_HUB_SIZE.portalY + 0.8,
      draw: () => {
        drawPropSprite(ctx, assets, 5, portal.sx, portal.sy, isoW * 1.35);
        drawHpBarAndLabel(
          ctx,
          portal.sx,
          portal.sy - isoW * 1.25,
          engine.lang === 'ko' ? '오픈월드로 출정' : 'Open World Portal',
          undefined,
          undefined,
          '#bae6fd',
          '#38bdf8',
          zoom,
          false,
        );
      },
    });
    // Story NPC
    const sn = proj.worldToScreen(ELWIN_HUB_STORY_NPC.x + 0.5, ELWIN_HUB_STORY_NPC.y + 0.5);
    const sm = updateActorMotion(state, 'elwin-story-npc', ELWIN_HUB_STORY_NPC.x * TILE_SIZE, ELWIN_HUB_STORY_NPC.y * TILE_SIZE, 'down', now);
    drawQueue.push({
      sortKey: ELWIN_HUB_STORY_NPC.x + ELWIN_HUB_STORY_NPC.y + 0.9,
      draw: () => {
        drawHero8Dir(ctx, assets.heroCelia, sm.dir8, sn.sx, sn.sy, isoW * 1.2, sm, 'idle', now);
        drawHpBarAndLabel(
          ctx,
          sn.sx,
          sn.sy - isoW * 1.15,
          engine.lang === 'ko' ? ELWIN_HUB_STORY_NPC.nameKo : ELWIN_HUB_STORY_NPC.nameEn,
          undefined,
          undefined,
          '#fde68a',
          '#f59e0b',
          zoom,
          false,
        );
      },
    });
  } else if (isTavern) {
    const ex = proj.worldToScreen(TAVERN_INTERIOR_SIZE.exitX + 0.5, TAVERN_INTERIOR_SIZE.exitY + 0.5);
    drawQueue.push({
      sortKey: TAVERN_INTERIOR_SIZE.exitX + TAVERN_INTERIOR_SIZE.exitY + 0.7,
      draw: () => {
        drawPropSprite(ctx, assets, 5, ex.sx, ex.sy, isoW * 1.2);
        drawHpBarAndLabel(ctx, ex.sx, ex.sy - isoW * 1.1, engine.lang === 'ko' ? '마을로 나가기' : 'Exit Tavern', undefined, undefined, '#bae6fd', '#38bdf8', zoom, false);
      },
    });
    for (const n of TAVERN_NPCS) {
      const p = proj.worldToScreen(n.x + 0.5, n.y + 0.5);
      const m = updateActorMotion(state, `tavern-${n.id}`, n.x * TILE_SIZE, n.y * TILE_SIZE, 'down', now);
      const sheet = pickHeroSheet(n, assets, false);
      drawQueue.push({
        sortKey: n.x + n.y + 0.9,
        draw: () => {
          drawHero8Dir(ctx, sheet, m.dir8, p.sx, p.sy, isoW * 1.18, m, 'idle', now);
          drawHpBarAndLabel(ctx, p.sx, p.sy - isoW * 1.1, engine.lang === 'ko' ? n.nameKo : n.nameEn, undefined, undefined, '#fde68a', '#d97706', zoom, false);
        },
      });
    }
  } else if (isLibrary) {
    const ex = proj.worldToScreen(LIBRARY_INTERIOR_SIZE.exitX + 0.5, LIBRARY_INTERIOR_SIZE.exitY + 0.5);
    drawQueue.push({
      sortKey: LIBRARY_INTERIOR_SIZE.exitX + LIBRARY_INTERIOR_SIZE.exitY + 0.7,
      draw: () => {
        drawPropSprite(ctx, assets, 5, ex.sx, ex.sy, isoW * 1.2);
        drawHpBarAndLabel(ctx, ex.sx, ex.sy - isoW * 1.1, engine.lang === 'ko' ? '마을로 나가기' : 'Exit Library', undefined, undefined, '#bae6fd', '#38bdf8', zoom, false);
      },
    });
    for (const n of LIBRARY_LIBRARIANS) {
      const p = proj.worldToScreen(n.x + 0.5, n.y + 0.5);
      const m = updateActorMotion(state, `lib-${n.id}`, n.x * TILE_SIZE, n.y * TILE_SIZE, 'down', now);
      const sheet = pickHeroSheet(n, assets, false);
      drawQueue.push({
        sortKey: n.x + n.y + 0.9,
        draw: () => {
          drawHero8Dir(ctx, sheet, m.dir8, p.sx, p.sy, isoW * 1.18, m, 'idle', now);
          drawHpBarAndLabel(ctx, p.sx, p.sy - isoW * 1.1, engine.lang === 'ko' ? n.nameKo : n.nameEn, undefined, undefined, '#ddd6fe', '#8b5cf6', zoom, false);
        },
      });
    }
  }

  // 4. Queue All Live Actors (Player, Companions, Peers, AI, NPCs, Mobs)
  const queueActor = (actor: any, role: 'player' | 'companion' | 'ally' | 'npc' | 'mob') => {
    if (!actor) return;
    if (actor.isDead && !actor.isDyingAnim) return;
    const tx = (actor.x ?? actor.gridX * TILE_SIZE) / TILE_SIZE + 0.5;
    const ty = (actor.y ?? actor.gridY * TILE_SIZE) / TILE_SIZE + 0.5;
    if (tx < minTx - 3 || tx > maxTx + 3 || ty < minTy - 3 || ty > maxTy + 3) return;

    const { sx, sy } = proj.worldToScreen(tx, ty);
    const actorId = String(actor.id || `${role}-${Math.round(tx)}-${Math.round(ty)}`);
    const motion = updateActorMotion(state, actorId, actor.x ?? tx * TILE_SIZE, actor.y ?? ty * TILE_SIZE, actor.orientation, now);
    const isTarget = engine.player?.targetId === actor.id;

    drawQueue.push({
      sortKey: tx + ty + 0.95,
      draw: () => {
        if (role === 'mob') {
          const isBoss = Boolean(actor.isBoss || actor.isElite || (actor.maxHp && actor.maxHp >= 250));
          const cell = pickMonsterCell(actor.spriteName, actor.name);
          const mSize = isoW * (isBoss ? 1.55 : 1.18);
          drawMonsterIso(ctx, assets, cell, sx, sy, mSize, motion, actor.animState, isBoss, isTarget, now);
          drawHpBarAndLabel(
            ctx,
            sx,
            sy - mSize * 0.9,
            actor.name || '',
            actor.hp,
            actor.maxHp,
            isBoss ? '#fca5a5' : '#fecaca',
            isBoss ? '#dc2626' : '#7f1d1d',
            zoom,
            true,
          );
        } else {
          const sheet = pickHeroSheet(actor, assets, role === 'player');
          const hSize = isoW * (role === 'player' ? 1.32 : 1.2);
          // Vehicle mount aura when player rides horse / carriage / ship / paraglider
          if (role === 'player' && engine.activeVehicle && engine.activeVehicle !== 'none') {
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.ellipse(sx, sy + hSize * 0.04, hSize * 0.42, hSize * 0.2, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          drawHero8Dir(ctx, sheet, motion.dir8, sx, sy, hSize, motion, actor.animState, now, isTarget, role === 'player');
          const labelCol =
            role === 'player'
              ? '#fef08a'
              : role === 'companion'
                ? '#a7f3d0'
                : role === 'npc'
                  ? '#fde68a'
                  : '#bfdbfe';
          const borderCol =
            role === 'player'
              ? '#eab308'
              : role === 'companion'
                ? '#10b981'
                : role === 'npc'
                  ? '#d97706'
                  : '#3b82f6';
          drawHpBarAndLabel(
            ctx,
            sx,
            sy - hSize * 0.92,
            actor.name || '',
            actor.hp,
            actor.maxHp,
            labelCol,
            borderCol,
            zoom,
            role === 'player' || (role === 'companion' && actor.hp < actor.maxHp),
          );
        }
      },
    });
  };

  queueActor(engine.player, 'player');
  if (!isField || engine.activeVehicle === 'none') {
    for (const c of engine.companions || []) queueActor(c, 'companion');
  }
  for (const p of (engine.peers?.values ? Array.from(engine.peers.values()) : []) as any[]) {
    if ((p.worldMode || 'field') !== engine.worldMode) continue;
    queueActor(p, 'ally');
  }
  if (isField) {
    for (const a of engine.aiPlayers || []) queueActor(a, 'ally');
    for (const a of engine.raidAiAllies || []) queueActor(a, 'ally');
    for (const n of engine.npcs || []) queueActor(n, 'npc');
    for (const n of engine.ambientNpcs || []) queueActor(n, 'npc');
    for (const m of engine.questMobs || []) queueActor(m, 'mob');
    for (const m of engine.eliteMobs || []) queueActor(m, 'mob');
    for (const m of engine.roamingMobs || []) queueActor(m, 'mob');
  } else if (isHub) {
    for (const r of engine.elwinRoamingNpcs || []) queueActor(r, 'npc');
  }

  // 5. Back-to-Front Depth Sort & Draw
  drawQueue.sort((a, b) => a.sortKey - b.sortKey);
  for (let i = 0; i < drawQueue.length; i++) {
    drawQueue[i].draw();
  }

  // 6. PixelFX Skill VFX (projected into isometric screen space!)
  for (const vfx of engine.activeVfxs || []) {
    const img = engine.assets?.images?.get(`pfx-${vfx.vfxId}`);
    const pmeta = engine.assets?.pixelfxMeta?.[vfx.vfxId];
    if (!img || !pmeta) continue;
    const progress = Math.max(0, Math.min(0.999, (now - vfx.createdAt) / vfx.durationMs));
    const frameIdx = Math.floor(progress * pmeta.frames);
    const col = frameIdx % pmeta.columns;
    const row = Math.floor(frameIdx / pmeta.columns);
    const { sx, sy } = proj.worldToScreen(vfx.x / TILE_SIZE + 0.5, vfx.y / TILE_SIZE + 0.5);
    const scale = 0.42 * zoom;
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
      sy - pivY - isoH * 0.5,
      dw,
      dh,
    );
  }

  // 7. Floating Damage / Heal Texts
  if ((engine.floatingTexts || []).length > 0) {
    ctx.save();
    const fontSize = Math.max(13, Math.round(7.8 * zoom));
    ctx.font = `800 ${fontSize}px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#0c0a09';
    for (const ft of engine.floatingTexts) {
      const progress = (now - ft.createdAt) / ft.duration;
      const alpha = Math.max(0, 1 - progress);
      const { sx, sy } = proj.worldToScreen(ft.x / TILE_SIZE + 0.5, ft.y / TILE_SIZE + 0.5);
      const fy = sy - isoH * 1.4 - progress * 28 * zoom;
      ctx.globalAlpha = alpha;
      ctx.strokeText(ft.text, sx, fy);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, sx, fy);
    }
    ctx.restore();
  }

  // 8. Speech Bubbles (projected above actor's isometric head)
  if (!engine.bossCutin && (!engine.activeChoice || engine.activeChoice.kind === 'blessing') && (engine.bubbles || []).length > 0) {
    ctx.save();
    const fontSize = Math.max(11, Math.min(14, Math.round(6 * zoom)));
    ctx.font = `600 ${fontSize}px -apple-system, BlinkMacSystemFont, "Noto Sans KR", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const b of engine.bubbles) {
      let owner: any = b.entityId === engine.player?.id ? engine.player : undefined;
      if (!owner) owner = (engine.npcs || []).find((x: any) => x.id === b.entityId);
      if (!owner) owner = (engine.ambientNpcs || []).find((x: any) => x.id === b.entityId);
      if (!owner) owner = (engine.questMobs || []).find((x: any) => x.id === b.entityId);
      if (!owner) owner = (engine.eliteMobs || []).find((x: any) => x.id === b.entityId);
      if (!owner) owner = (engine.companions || []).find((x: any) => x.id === b.entityId);
      if (!owner) continue;

      const { sx, sy } = proj.worldToScreen(owner.x / TILE_SIZE + 0.5, owner.y / TILE_SIZE + 0.5);
      const text = String(b.text || '').slice(0, 48);
      const tw = ctx.measureText(text).width;
      const bw = tw + 18;
      const bh = fontSize + 12;
      const bx = Math.max(bw * 0.5 + 8, Math.min(vw - bw * 0.5 - 8, sx));
      const by = Math.max(bh + 8, sy - isoW * 1.55);

      ctx.fillStyle = 'rgba(18, 14, 12, 0.9)';
      ctx.strokeStyle = 'rgba(217, 169, 92, 0.78)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(bx - bw * 0.5, by - bh * 0.5, bw, bh, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.fillText(text, bx, by + 0.5);
    }
    ctx.restore();
  }

  // 9. Diablo II Torchlight Glow + Time-of-Day Tint + Gothic Vignette
  const pScreen = proj.worldToScreen(playerTx, playerTy);
  const lighting = getTimeOfDayLighting(engine.timeOfDayPhase || 'noon');

  // Warm torchlight around hero
  const torchFlicker = 0.95 + 0.05 * Math.sin(now * 0.011);
  const torchR = Math.max(150, isoW * 4.2) * torchFlicker;
  const torchGrad = ctx.createRadialGradient(pScreen.sx, pScreen.sy - isoH * 0.6, 10, pScreen.sx, pScreen.sy - isoH * 0.6, torchR);
  torchGrad.addColorStop(0, 'rgba(255, 196, 110, 0.14)');
  torchGrad.addColorStop(0.5, 'rgba(245, 158, 11, 0.05)');
  torchGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = torchGrad;
  ctx.fillRect(0, 0, vw, vh);

  if (lighting.tintAlpha > 0.02) {
    ctx.fillStyle = lighting.tintColor;
    ctx.globalAlpha = Math.min(0.45, lighting.tintAlpha);
    ctx.fillRect(0, 0, vw, vh);
    ctx.globalAlpha = 1;
  }

  // Subtle gothic edge vignette
  const vig = ctx.createRadialGradient(vw * 0.5, vh * 0.5, Math.min(vw, vh) * 0.34, vw * 0.5, vh * 0.5, Math.max(vw, vh) * 0.74);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(5, 3, 4, 0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, vw, vh);

  ctx.restore();
}

export function installQuarterViewMode(): void {
  if (installed) return;
  installed = true;

  // Preload Nano Banana 8-dir & isometric sheets immediately
  getDiaAssets();

  const proto = BrowserQuestEngine.prototype as any;
  const origRender = proto.render;
  const origHandleCanvasTap = proto.handleCanvasTap;
  const origSetJoystickVector = proto.setJoystickVector;
  const origUpdatePlayerMovement = proto.updatePlayerMovement;

  // 1. Quarter-View Isometric Renderer (falls back to original for World Map Overview)
  proto.render = function patchedRender(now: number): void {
    if (this.worldMapOverview) {
      return origRender.call(this, now);
    }
    renderQuarterViewScene(this, now);
  };

  // 2. Inverse 2:1 Isometric Pointer Tap Handler
  proto.handleCanvasTap = function patchedHandleCanvasTap(clientX: number, clientY: number): void {
    if (!this.started || !this.canvas) return;
    if (this.worldMapOverview) {
      return origHandleCanvasTap.call(this, clientX, clientY);
    }

    const rect = this.canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;

    // Check Field Town-Management Houses in real isometric screen space first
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

    const state = getIsoState(this);
    const proj = makeProjection(this, state);
    const { tx, ty } = proj.screenToWorld(px, py);
    const tilePx = TILE_SIZE * (this.zoom || 2);
    const fakeClientX = rect.left + (tx - this.cameraX) * tilePx;
    const fakeClientY = rect.top + (ty - this.cameraY) * tilePx;

    // Temporarily clear fieldTownHouseHitRects so origHandleCanvasTap doesn't match fakeClientX/Y against screen hitboxes
    const savedRects = this.fieldTownHouseHitRects;
    this.fieldTownHouseHitRects = [];
    try {
      origHandleCanvasTap.call(this, fakeClientX, fakeClientY);
    } finally {
      this.fieldTownHouseHitRects = savedRects;
    }
  };

  // 3. Screen-Aligned Isometric Joystick Rotation
  proto.setJoystickVector = function patchedSetJoystickVector(dx: number, dy: number): void {
    if (this.worldMapOverview || (dx === 0 && dy === 0)) {
      return origSetJoystickVector.call(this, dx, dy);
    }
    const isoDx = (dx + dy) * Math.SQRT1_2;
    const isoDy = (dy - dx) * Math.SQRT1_2;
    return origSetJoystickVector.call(this, isoDx, isoDy);
  };

  // 4. Screen-Aligned Isometric Keyboard Movement (WASD / Arrow Keys)
  if (typeof origUpdatePlayerMovement === 'function') {
    proto.updatePlayerMovement = function patchedUpdatePlayerMovement(dt: number, now: number): void {
      if (this.worldMapOverview || !this.keysDown) {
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

      // Rotate keyboard screen vector by -45° into isometric world space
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
