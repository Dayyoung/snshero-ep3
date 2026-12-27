import { QuestArenaEngine } from '../quest/arenaEngine';
import { drawKadanSkinOverlay } from '../quest/kadanSkinRenderer';
import { getDiaRpgState } from './diaRpgState';
import { renderDiaArenaPlayerUnderfootAura } from './diaArenaSkillsBridge';
import { isDiaQuarterViewEnabled } from './diaViewMode';
import {
  getDiaZeldaTilePattern,
  getDiaZeldaVfxImage,
  preloadDiaZeldaWorldAssets,
  type DiaZeldaTileKey,
} from './diaZeldaWorldAssets';
import { getDiaUiVfxImage } from './diaUiVfxAssets';

// Beveled polygon vertex tables matching QuestArenaEngine
const BLADE_OUTER_PTS: ReadonlyArray<[number, number]> = [
  [13, -2.6],
  [13, 2.6],
  [3, 7.6],
  [-11, 5.2],
  [-6, 0],
  [-11, -5.2],
  [3, -7.6],
];
const BLADE_CORE_PTS: ReadonlyArray<[number, number]> = [
  [8.5, -1.4],
  [8.5, 1.4],
  [2.5, 3.8],
  [-4.5, 0],
  [2.5, -3.8],
];
const SLASH_SPARK_PTS: ReadonlyArray<[number, number]> = [
  [6, -1.5],
  [6, 1.5],
  [0, 4.5],
  [-6, 1.5],
  [-6, -1.5],
  [0, -4.5],
];
const ARROW_PTS: ReadonlyArray<[number, number]> = [
  [11.5, -1.8],
  [11.5, 1.8],
  [-4, 6.8],
  [-10, 0],
  [-4, -6.8],
];
const FLAME_OUTER_PTS: ReadonlyArray<[number, number]> = [
  [10.5, -2.8],
  [10.5, 2.8],
  [1, 8.2],
  [-11, 4.2],
  [-14, 0],
  [-11, -4.2],
  [1, -8.2],
];
const FLAME_CORE_PTS: ReadonlyArray<[number, number]> = [
  [7.2, -1.5],
  [7.2, 1.5],
  [1.2, 4.4],
  [-7.5, 0],
  [1.2, -4.4],
];
const LANCE_PTS: ReadonlyArray<[number, number]> = [
  [11.5, -2.2],
  [11.5, 2.2],
  [2.5, 6.6],
  [-9.5, 3.8],
  [-6.5, 0],
  [-9.5, -3.8],
  [2.5, -6.6],
];
const LANCE_CORE_PTS: ReadonlyArray<[number, number]> = [
  [8.5, -1.1],
  [8.5, 1.1],
  [2, 3.1],
  [-5.2, 0],
  [2, -3.1],
];

const SQRT1_2 = Math.SQRT1_2;
const MOVE_KEY_CODES = [
  'ArrowLeft',
  'KeyA',
  'ArrowRight',
  'KeyD',
  'ArrowUp',
  'KeyW',
  'ArrowDown',
  'KeyS',
] as const;

let installed = false;
let arenaReducedMotionMql: MediaQueryList | null = null;

function isArenaReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  if (!arenaReducedMotionMql) {
    arenaReducedMotionMql = window.matchMedia('(prefers-reduced-motion: reduce)');
  }
  return arenaReducedMotionMql.matches;
}

interface DepthItem {
  depth: number;
  kind: 'mob' | 'comp' | 'player' | 'drop' | 'shield';
  ref?: any;
}

function getMobAnimPhase(id: unknown): number {
  if (typeof id === 'number' && Number.isFinite(id)) return id * 0.71;
  if (typeof id === 'string' && id.length > 0) {
    let h = 0;
    for (let k = 0; k < id.length; k++) {
      h = (h * 31 + id.charCodeAt(k)) | 0;
    }
    return ((Math.abs(h) % 997) + 1) * 0.71;
  }
  return 0.71;
}

function computeIsoPerimeterDist(engine: any, ang: number, marginX = 72, marginY = 64): number {
  const w =
    engine.viewportW > 0
      ? engine.viewportW
      : typeof window !== 'undefined'
        ? window.innerWidth
        : 960;
  const h =
    engine.viewportH > 0
      ? engine.viewportH
      : typeof window !== 'undefined'
        ? window.innerHeight
        : 640;
  const zoomScale = Math.max(0.5, Number(engine.zoom) || 1.1);
  const isoX = 0.74 * zoomScale;
  const isoY = 0.37 * zoomScale;
  const ux = Math.abs((Math.cos(ang) - Math.sin(ang)) * isoX);
  const uy = Math.abs((Math.cos(ang) + Math.sin(ang)) * isoY);
  const reqX = ux > 1e-4 ? (w * 0.5 + marginX) / ux : Infinity;
  const reqY = uy > 1e-4 ? (h * 0.5 + marginY) / uy : Infinity;
  const edgeDist = Math.min(reqX, reqY);
  return Math.max(460, Math.min(edgeDist, 980));
}

type ArenaGroundDecalKind = 'scorch' | 'frost' | 'blood_rune' | 'lightning' | 'poison';
interface ArenaGroundDecal {
  x: number;
  y: number;
  radius: number;
  kind: ArenaGroundDecalKind;
  createdAt: number;
  duration: number;
  seed: number;
}

type ArenaDecalStampKey =
  | 'scorch'
  | 'scorch_ember'
  | 'frost'
  | 'blood_rune'
  | 'lightning'
  | 'lightning_glow'
  | 'poison';

type ArenaOverlayVignetteKind = 'base' | 'boss' | 'damage' | 'crit';
type ArenaBiomeAtmosphere = 'ember' | 'firefly' | 'snow' | 'ash';

const arenaDecalStampCache = new Map<ArenaDecalStampKey, HTMLCanvasElement>();
const arenaVignetteCache = new Map<ArenaOverlayVignetteKind, HTMLCanvasElement>();

function resolveArenaHexColor(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw)) {
    return raw;
  }
  return fallback;
}

function classifyArenaBiomeAtmosphere(floorTextureKey: unknown, mode: unknown): ArenaBiomeAtmosphere {
  if (mode === 'siege') return 'ember';
  const fk = String(floorTextureKey || '').toLowerCase();
  if (
    fk.includes('lava') ||
    fk.includes('abyss') ||
    fk.includes('inferno') ||
    fk.includes('red-palace') ||
    fk.includes('obsidian')
  ) {
    return 'ember';
  }
  if (
    fk.includes('forest') ||
    fk.includes('meadow') ||
    fk.includes('lake') ||
    fk.includes('willow') ||
    fk.includes('marsh') ||
    fk.includes('wind') ||
    fk.includes('pegasus') ||
    fk.includes('whimsy')
  ) {
    return 'firefly';
  }
  if (
    fk.includes('snow') ||
    fk.includes('frost') ||
    fk.includes('ice') ||
    fk.includes('crystal') ||
    fk.includes('harbor')
  ) {
    return 'snow';
  }
  return 'ash';
}

function getArenaDecalStamp(key: ArenaDecalStampKey): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = arenaDecalStampCache.get(key);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  if (!g) return null;
  const cx = 64;
  const cy = 64;

  if (key === 'scorch') {
    const grad = g.createRadialGradient(cx, cy, 4, cx, cy, 60);
    grad.addColorStop(0, 'rgba(12, 9, 8, 0.78)');
    grad.addColorStop(0.45, 'rgba(26, 18, 14, 0.56)');
    grad.addColorStop(0.76, 'rgba(38, 28, 22, 0.24)');
    grad.addColorStop(1, 'rgba(12, 9, 8, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(cx, cy, 60, 0, Math.PI * 2);
    g.fill();

    // Radial charred cracks
    g.strokeStyle = 'rgba(8, 6, 5, 0.65)';
    g.lineWidth = 2.2;
    g.lineCap = 'round';
    for (let k = 0; k < 7; k++) {
      const ang = (k * Math.PI * 2) / 7 + (k % 2) * 0.22;
      const len = 30 + (k % 3) * 9;
      const midA = ang + (k % 2 === 0 ? 0.16 : -0.14);
      g.beginPath();
      g.moveTo(cx + Math.cos(ang) * 6, cy + Math.sin(ang) * 6);
      g.lineTo(cx + Math.cos(midA) * (len * 0.56), cy + Math.sin(midA) * (len * 0.56));
      g.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
      g.stroke();
    }
  } else if (key === 'scorch_ember') {
    const grad = g.createRadialGradient(cx, cy, 2, cx, cy, 44);
    grad.addColorStop(0, 'rgba(254, 215, 170, 0.72)');
    grad.addColorStop(0.42, 'rgba(249, 115, 22, 0.44)');
    grad.addColorStop(1, 'rgba(234, 88, 12, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(cx, cy, 44, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = 'rgba(253, 186, 116, 0.9)';
    g.lineWidth = 1.8;
    g.lineCap = 'round';
    for (let k = 0; k < 7; k++) {
      const ang = (k * Math.PI * 2) / 7 + (k % 2) * 0.22;
      const len = 26 + (k % 3) * 7;
      const midA = ang + (k % 2 === 0 ? 0.16 : -0.14);
      g.beginPath();
      g.moveTo(cx + Math.cos(ang) * 5, cy + Math.sin(ang) * 5);
      g.lineTo(cx + Math.cos(midA) * (len * 0.56), cy + Math.sin(midA) * (len * 0.56));
      g.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
      g.stroke();
    }
  } else if (key === 'frost') {
    const grad = g.createRadialGradient(cx, cy, 4, cx, cy, 58);
    grad.addColorStop(0, 'rgba(224, 242, 254, 0.52)');
    grad.addColorStop(0.58, 'rgba(125, 211, 252, 0.34)');
    grad.addColorStop(0.84, 'rgba(186, 230, 253, 0.24)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(cx, cy, 58, 0, Math.PI * 2);
    g.fill();

    // Hexagonal crystal perimeter + 6-point ice star facets
    g.strokeStyle = 'rgba(224, 242, 254, 0.72)';
    g.lineWidth = 1.8;
    g.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      const r = 46;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (k === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.stroke();

    g.strokeStyle = 'rgba(186, 230, 253, 0.78)';
    g.lineWidth = 1.5;
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(a) * 49, cy + Math.sin(a) * 49);
      const bx = cx + Math.cos(a) * 29;
      const by = cy + Math.sin(a) * 29;
      g.moveTo(bx, by);
      g.lineTo(bx + Math.cos(a + 0.65) * 11, by + Math.sin(a + 0.65) * 11);
      g.moveTo(bx, by);
      g.lineTo(bx + Math.cos(a - 0.65) * 11, by + Math.sin(a - 0.65) * 11);
      g.stroke();
    }
  } else if (key === 'blood_rune') {
    const grad = g.createRadialGradient(cx, cy, 4, cx, cy, 56);
    grad.addColorStop(0, 'rgba(42, 6, 16, 0.70)');
    grad.addColorStop(0.55, 'rgba(127, 29, 29, 0.44)');
    grad.addColorStop(0.85, 'rgba(159, 18, 57, 0.16)');
    grad.addColorStop(1, 'rgba(69, 10, 10, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(cx, cy, 56, 0, Math.PI * 2);
    g.fill();

    // Double crimson-obsidian arcane sigil ring + inscribed triad
    g.strokeStyle = 'rgba(225, 29, 72, 0.76)';
    g.lineWidth = 2.2;
    g.beginPath();
    g.arc(cx, cy, 42, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 1.3;
    g.strokeStyle = 'rgba(251, 113, 133, 0.56)';
    g.beginPath();
    g.arc(cx, cy, 34, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI * 2) / 3 - Math.PI * 0.5;
      const px = cx + Math.cos(a) * 34;
      const py = cy + Math.sin(a) * 34;
      if (k === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.stroke();
    g.fillStyle = 'rgba(136, 19, 55, 0.68)';
    for (let k = 0; k < 6; k++) {
      const a = k * 1.07 + 0.3;
      const d = 46 + (k % 3) * 4;
      g.beginPath();
      g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2.2 + (k % 2) * 1.4, 0, Math.PI * 2);
      g.fill();
    }
  } else if (key === 'lightning') {
    const grad = g.createRadialGradient(cx, cy, 4, cx, cy, 58);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.76)');
    grad.addColorStop(0.5, 'rgba(30, 41, 59, 0.48)');
    grad.addColorStop(0.82, 'rgba(14, 116, 144, 0.20)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(cx, cy, 58, 0, Math.PI * 2);
    g.fill();

    // Branched Lichtenberg charred scorch arcs
    g.strokeStyle = 'rgba(10, 15, 28, 0.78)';
    g.lineWidth = 2.0;
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 + 0.15;
      const p1x = cx + Math.cos(a) * 18;
      const p1y = cy + Math.sin(a) * 18;
      const p2x = cx + Math.cos(a + 0.24) * 35;
      const p2y = cy + Math.sin(a + 0.24) * 35;
      const p3x = cx + Math.cos(a - 0.08) * 52;
      const p3y = cy + Math.sin(a - 0.08) * 52;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(p1x, p1y);
      g.lineTo(p2x, p2y);
      g.lineTo(p3x, p3y);
      g.moveTo(p2x, p2y);
      g.lineTo(cx + Math.cos(a + 0.54) * 46, cy + Math.sin(a + 0.54) * 46);
      g.stroke();
    }
  } else if (key === 'lightning_glow') {
    const grad = g.createRadialGradient(cx, cy, 2, cx, cy, 48);
    grad.addColorStop(0, 'rgba(224, 242, 254, 0.72)');
    grad.addColorStop(0.45, 'rgba(56, 189, 248, 0.42)');
    grad.addColorStop(1, 'rgba(14, 165, 233, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(cx, cy, 48, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = 'rgba(186, 230, 253, 0.92)';
    g.lineWidth = 1.6;
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 + 0.15;
      const p1x = cx + Math.cos(a) * 18;
      const p1y = cy + Math.sin(a) * 18;
      const p2x = cx + Math.cos(a + 0.24) * 35;
      const p2y = cy + Math.sin(a + 0.24) * 35;
      const p3x = cx + Math.cos(a - 0.08) * 50;
      const p3y = cy + Math.sin(a - 0.08) * 50;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(p1x, p1y);
      g.lineTo(p2x, p2y);
      g.lineTo(p3x, p3y);
      g.stroke();
    }
  } else {
    // 'poison' bubbling emerald-chartreuse acid stain with dark rim
    const grad = g.createRadialGradient(cx, cy, 4, cx, cy, 56);
    grad.addColorStop(0, 'rgba(163, 230, 53, 0.56)');
    grad.addColorStop(0.55, 'rgba(34, 197, 94, 0.48)');
    grad.addColorStop(0.84, 'rgba(5, 46, 22, 0.68)');
    grad.addColorStop(1, 'rgba(5, 46, 22, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(cx, cy, 56, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = 'rgba(6, 78, 59, 0.72)';
    g.lineWidth = 2.2;
    g.beginPath();
    g.arc(cx, cy, 45, 0, Math.PI * 2);
    g.stroke();

    // Acid splatter lobes
    g.fillStyle = 'rgba(74, 222, 128, 0.42)';
    for (let k = 0; k < 5; k++) {
      const a = k * 1.26 + 0.4;
      const d = 32 + (k % 2) * 11;
      g.beginPath();
      g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 5.5 + (k % 3) * 2.2, 0, Math.PI * 2);
      g.fill();
    }
  }

  arenaDecalStampCache.set(key, c);
  return c;
}

function getArenaOverlayVignette(kind: ArenaOverlayVignetteKind): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = arenaVignetteCache.get(kind);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  if (!g) return null;
  const grad = g.createRadialGradient(128, 128, 56, 128, 128, 178);
  if (kind === 'base') {
    grad.addColorStop(0, 'rgba(4, 6, 12, 0)');
    grad.addColorStop(0.54, 'rgba(4, 6, 12, 0)');
    grad.addColorStop(0.82, 'rgba(4, 6, 12, 0.24)');
    grad.addColorStop(1, 'rgba(4, 6, 12, 0.56)');
  } else if (kind === 'boss') {
    grad.addColorStop(0, 'rgba(88, 12, 46, 0)');
    grad.addColorStop(0.48, 'rgba(88, 12, 46, 0)');
    grad.addColorStop(0.78, 'rgba(136, 19, 55, 0.54)');
    grad.addColorStop(1, 'rgba(59, 7, 100, 0.96)');
  } else if (kind === 'damage') {
    grad.addColorStop(0, 'rgba(220, 38, 38, 0)');
    grad.addColorStop(0.46, 'rgba(220, 38, 38, 0)');
    grad.addColorStop(0.76, 'rgba(220, 38, 38, 0.52)');
    grad.addColorStop(1, 'rgba(153, 27, 27, 0.96)');
  } else {
    // 'crit' golden corner gleam
    grad.addColorStop(0, 'rgba(253, 224, 71, 0)');
    grad.addColorStop(0.56, 'rgba(253, 224, 71, 0)');
    grad.addColorStop(0.82, 'rgba(251, 191, 36, 0.42)');
    grad.addColorStop(1, 'rgba(245, 158, 11, 0.95)');
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  arenaVignetteCache.set(kind, c);
  return c;
}

export function installArenaQuarterViewMode(): void {
  if (installed) return;
  installed = true;

  const proto = QuestArenaEngine.prototype as any;
  const origSetJoystickVector = proto.setJoystickVector;
  const origUpdate = proto.update;
  const origTriggerDash = proto.triggerDash;
  const origSpawnWaveMob = proto.spawnWaveMob;
  const origSpawnBoss = proto.spawnBoss;
  const origRender = proto.render;

  if (typeof origSpawnWaveMob === 'function') {
    proto.spawnWaveMob = function (this: any, customDist?: number, customAngle?: number) {
      if (!isDiaQuarterViewEnabled()) {
        return origSpawnWaveMob.call(this, customDist, customAngle);
      }
      const ang = customAngle ?? Math.random() * Math.PI * 2;
      const edgeDist = computeIsoPerimeterDist(this, ang, 72, 64);
      const isOpening = Number(this.elapsedSec || 0) < 0.25;
      const minQuarterViewDist = isOpening
        ? edgeDist + Math.random() * 110
        : edgeDist + 30 + Math.random() * 150;
      const resolvedDist = Math.max(Number(customDist) || 0, minQuarterViewDist);
      return origSpawnWaveMob.call(this, resolvedDist, ang);
    };
  }

  if (typeof origSpawnBoss === 'function') {
    proto.spawnBoss = function (this: any) {
      if (!isDiaQuarterViewEnabled()) {
        return origSpawnBoss.call(this);
      }
      const res = origSpawnBoss.call(this);
      const ang = -Math.PI * 0.18;
      const bossDist = Math.max(480, Math.min(computeIsoPerimeterDist(this, ang, 10, 10) * 0.92, 760));
      const bx = this.playerX + Math.cos(ang) * bossDist;
      const by = this.playerY + Math.sin(ang) * bossDist;
      if (Array.isArray(this.mobs)) {
        for (let i = this.mobs.length - 1; i >= 0; i--) {
          if (this.mobs[i]?.isBoss) {
            this.mobs[i].x = bx;
            this.mobs[i].y = by;
            break;
          }
        }
      }
      if (Array.isArray(this.zones)) {
        for (let i = this.zones.length - 1; i >= 0; i--) {
          if (this.zones[i]?.kind === 'abyss_vortex') {
            this.zones[i].x = bx;
            this.zones[i].y = by;
            break;
          }
        }
      }
      return res;
    };
  }

  // 1. Rotate virtual joystick vector by 45° so screen-up/right/down/left match isometric axes
  proto.setJoystickVector = function (this: any, dx: number, dy: number) {
    if (!isDiaQuarterViewEnabled()) {
      return origSetJoystickVector.call(this, dx, dy);
    }
    if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) {
      return origSetJoystickVector.call(this, 0, 0);
    }
    const wx = (dx + dy) * SQRT1_2;
    const wy = (dy - dx) * SQRT1_2;
    return origSetJoystickVector.call(this, wx, wy);
  };

  // 2. Rotate held WASD / Arrow keys by 45° during update(), leaving AUTO AI intact
  proto.update = function (this: any, dt: number, now: number) {
    if (!isDiaQuarterViewEnabled()) {
      return origUpdate.call(this, dt, now);
    }
    const keys: Set<string> | undefined = this.keysDown;
    let kx = 0;
    let ky = 0;
    if (keys) {
      if (keys.has('ArrowLeft') || keys.has('KeyA')) kx -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) kx += 1;
      if (keys.has('ArrowUp') || keys.has('KeyW')) ky -= 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) ky += 1;
    }

    const prevX = this.playerX;
    const prevY = this.playerY;

    if (keys && (kx !== 0 || ky !== 0)) {
      const len = Math.hypot(kx, ky) || 1;
      const nx = kx / len;
      const ny = ky / len;
      const wx = (nx + ny) * SQRT1_2;
      const wy = (ny - nx) * SQRT1_2;

      const savedKeys: string[] = [];
      for (let i = 0; i < MOVE_KEY_CODES.length; i++) {
        const code = MOVE_KEY_CODES[i];
        if (keys.has(code)) {
          savedKeys.push(code);
          keys.delete(code);
        }
      }
      const prevJoyX = this.joystickVec.x;
      const prevJoyY = this.joystickVec.y;
      this.joystickVec.x = wx;
      this.joystickVec.y = wy;

      try {
        origUpdate.call(this, dt, now);
      } finally {
        this.joystickVec.x = prevJoyX;
        this.joystickVec.y = prevJoyY;
        for (let i = 0; i < savedKeys.length; i++) {
          keys.add(savedKeys[i]);
        }
      }
    } else {
      origUpdate.call(this, dt, now);
    }

    // Align player horizontal facing with isometric screen movement direction
    const moveDist = Math.hypot(this.playerX - prevX, this.playerY - prevY);
    const dScreenX = (this.playerX - prevX) - (this.playerY - prevY);
    if (Math.abs(dScreenX) > 0.08) {
      this.playerFacingLeft = dScreenX < 0;
    } else if (now < this.playerAtkUntil) {
      // Stationary attack: face nearest mob in isometric screen X (dx - dy) instead of world X
      const tgt = typeof this.findNearestMob === 'function' ? this.findNearestMob() : null;
      if (tgt) {
        const tScreenX = (tgt.x - this.playerX) - (tgt.y - this.playerY);
        if (Math.abs(tScreenX) > 2) this.playerFacingLeft = tScreenX < 0;
      }
    }

    // Tick AAA footstep dust puffs, dash ghosts & dash swoosh
    const reduceMotion = isArenaReducedMotion();
    if (!reduceMotion && this.status === 'running') {
      if (!this.__diaDustPuffs) this.__diaDustPuffs = [];
      if (moveDist > 0.45 && now - (this.__diaLastDustAt || 0) > 105) {
        this.__diaLastDustAt = now;
        this.__diaDustPuffs.push({
          x: this.playerX + (Math.random() - 0.5) * 10,
          y: this.playerY + (Math.random() - 0.5) * 10,
          life: 0.36,
          maxLife: 0.36,
          size: 6 + Math.random() * 4,
        });
        if (this.__diaDustPuffs.length > 20) this.__diaDustPuffs.shift();
      }
      for (let i = this.__diaDustPuffs.length - 1; i >= 0; i--) {
        this.__diaDustPuffs[i].life -= dt;
        if (this.__diaDustPuffs[i].life <= 0) this.__diaDustPuffs.splice(i, 1);
      }
      if (Array.isArray(this.__diaDashGhosts)) {
        for (let i = this.__diaDashGhosts.length - 1; i >= 0; i--) {
          this.__diaDashGhosts[i].life -= dt;
          if (this.__diaDashGhosts[i].life <= 0) this.__diaDashGhosts.splice(i, 1);
        }
      }
      if (Array.isArray(this.__diaDashSwooshes)) {
        for (let i = this.__diaDashSwooshes.length - 1; i >= 0; i--) {
          this.__diaDashSwooshes[i].life -= dt;
          if (this.__diaDashSwooshes[i].life <= 0) this.__diaDashSwooshes.splice(i, 1);
        }
      }
    }
  };

  // 3. Make Dash move horizontally along the isometric screen axis (instead of diagonal world-X) + spawn AAA ghosts/swoosh
  proto.triggerDash = function (this: any) {
    if (!isDiaQuarterViewEnabled()) {
      return origTriggerDash.call(this);
    }
    if (this.status !== 'running' || this.dashCooldown > 0) return;
    const beforeX = this.playerX;
    const beforeY = this.playerY;
    const dir = this.playerFacingLeft ? -1 : 1;
    this.__diaDashHandledBySkill = false;
    origTriggerDash.call(this);
    if (this.__diaDashHandledBySkill) {
      this.__diaDashHandledBySkill = false;
      return;
    }
    // Replace pure world-X dash offset with isometric horizontal screen dash (wx = +dir*74, wy = -dir*74)
    if (this.playerX !== beforeX) {
      this.playerX = beforeX + dir * 74;
      this.playerY -= dir * 74;
      if (!isArenaReducedMotion()) {
        if (!this.__diaDashGhosts) this.__diaDashGhosts = [];
        // Tracer-style Blink: 6 staggered afterimages fading from origin to destination
        const ghostCount = 6;
        for (let g = 0; g < ghostCount; g++) {
          const t = g / ghostCount;
          const life = 0.24 + t * 0.20;
          this.__diaDashGhosts.push({
            x: beforeX + (this.playerX - beforeX) * t,
            y: beforeY + (this.playerY - beforeY) * t,
            facingLeft: this.playerFacingLeft,
            dir,
            stepFrac: t,
            life,
            maxLife: 0.44,
          });
        }
        if (this.__diaDashGhosts.length > 14) {
          this.__diaDashGhosts.splice(0, this.__diaDashGhosts.length - 14);
        }
        if (!this.__diaDashSwooshes) this.__diaDashSwooshes = [];
        this.__diaDashSwooshes.push({
          x: (beforeX + this.playerX) * 0.5,
          y: (beforeY + this.playerY) * 0.5,
          fromX: beforeX,
          fromY: beforeY,
          toX: this.playerX,
          toY: this.playerY,
          dir,
          life: 0.38,
          maxLife: 0.38,
        });
        if (this.__diaDashSwooshes.length > 4) {
          this.__diaDashSwooshes.splice(0, this.__diaDashSwooshes.length - 4);
        }
      }
    }
  };

  // 4. 2:1 Isometric Quarter-View Renderer for all Tower & Siege Arena modes
  proto.render = function (this: any, now: number) {
    if (!isDiaQuarterViewEnabled()) {
      return origRender.call(this, now);
    }
    if (!this.ctx || !this.canvas || !this.assets?.images) return;
    preloadDiaZeldaWorldAssets();
    const ctx: CanvasRenderingContext2D = this.ctx;
    const dpr: number = this.dpr || 1;
    const w: number = this.viewportW;
    const h: number = this.viewportH;
    const { theme } = this.config;
    const zoomScale: number = Math.max(0.5, Number(this.zoom) || 1.1);

    // 2:1 Diamond Isometric Scale (matches /dia Field & Village perspective)
    const ISO_X = 0.74 * zoomScale;
    const ISO_Y = 0.37 * zoomScale;

    const reduceMotion = isArenaReducedMotion();
    const shakeFactor =
      !reduceMotion && this.shakeTime > 0 && this.shakeDuration > 0
        ? this.shakeTime / this.shakeDuration
        : 0;
    const effShake = this.shakeIntensity * shakeFactor;
    const shakeX = effShake > 0 ? (Math.random() - 0.5) * effShake * 2 * zoomScale : 0;
    const shakeY = effShake > 0 ? (Math.random() - 0.5) * effShake * 2 * zoomScale : 0;

    const rawKickX = !reduceMotion ? Number((this as any).__diaCamKickX) || 0 : 0;
    const rawKickY = !reduceMotion ? Number((this as any).__diaCamKickY) || 0 : 0;
    const camKickX = Math.max(-36, Math.min(36, rawKickX));
    const camKickY = Math.max(-36, Math.min(36, rawKickY));

    const camBaseX: number = this.camInitialized ? this.camX : this.playerX;
    const camBaseY: number = this.camInitialized ? this.camY : this.playerY;
    const cx0 = w * 0.5 + shakeX + camKickX;
    const cy0 = h * 0.5 + shakeY + camKickY;

    // Share exact current-frame 2:1 isometric projection with diaArenaSkillsBridge renderDiaEntities
    this.__arenaIsoView = {
      dpr,
      zoomScale,
      isoX: ISO_X,
      isoY: ISO_Y,
      camBaseX,
      camBaseY,
      cx0,
      cy0,
    };

    const worldToScreenX = (wx: number, wy: number) => cx0 + (wx - camBaseX - (wy - camBaseY)) * ISO_X;
    const worldToScreenY = (wx: number, wy: number) => cy0 + (wx - camBaseX + (wy - camBaseY)) * ISO_Y;

    // Compute inverse-projected world bounding box covering all 4 screen corners
    const invCorner = (sx: number, sy: number): [number, number] => {
      const u = (sx - cx0) / ISO_X;
      const v = (sy - cy0) / ISO_Y;
      return [camBaseX + 0.5 * (u + v), camBaseY + 0.5 * (v - u)];
    };
    const c00 = invCorner(0, 0);
    const c10 = invCorner(w, 0);
    const c01 = invCorner(0, h);
    const c11 = invCorner(w, h);
    const padW = 180;
    const minWX = Math.min(c00[0], c10[0], c01[0], c11[0]) - padW;
    const maxWX = Math.max(c00[0], c10[0], c01[0], c11[0]) + padW;
    const minWY = Math.min(c00[1], c10[1], c01[1], c11[1]) - padW;
    const maxWY = Math.max(c00[1], c10[1], c01[1], c11[1]) + padW;

    const useAdditive = this.perfTier !== 'low';

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Base backdrop fill so zero blank corners ever appear
    ctx.fillStyle = this.config.mode === 'siege' ? '#5c564e' : theme.floorBg;
    ctx.fillRect(0, 0, w, h);

    // =========================================================================
    // PASS 1: 2:1 ISOMETRIC GROUND PLANE
    // =========================================================================
    const eX = cx0 - (camBaseX - camBaseY) * ISO_X;
    const eY = cy0 - (camBaseX + camBaseY) * ISO_Y;
    ctx.save();
    ctx.setTransform(
      ISO_X * dpr,
      ISO_Y * dpr,
      -ISO_X * dpr,
      ISO_Y * dpr,
      eX * dpr,
      eY * dpr,
    );

    // 1a. Episode/Biome-Specific Zelda-Chibi Hand-Painted Floor Texture (3D Quarter-View Fixed!)
    const floorIdx = Math.max(1, Number(this.floor || 1));
    const zeldaTileKey: DiaZeldaTileKey =
      this.config.mode === 'siege'
        ? 'village_cobble'
        : theme.floorTextureKey?.includes('crystal') || theme.floorTextureKey?.includes('ice')
          ? 'crystal_cavern'
          : (['meadow_grass', 'village_cobble', 'sanctuary_stone', 'crystal_cavern'] as const)[
              (floorIdx - 1) % 4
            ];
    const zeldaPat = getDiaZeldaTilePattern(ctx, zeldaTileKey, 0.46);

    if (this.config.mode === 'colosseum') {
      const colRadius = 430;
      const fullHalf = colRadius + 85;
      ctx.fillStyle = '#16120e';
      ctx.fillRect(minWX, minWY, maxWX - minWX, maxWY - minWY);
      const colImg = this.assets?.images?.get('arena-floor-colosseum');
      if (colImg && colImg.naturalWidth > 0) {
        ctx.drawImage(colImg, -fullHalf, -fullHalf, fullHalf * 2, fullHalf * 2);
      } else {
        ctx.fillStyle = '#8c7250';
        ctx.beginPath();
        ctx.arc(0, 0, colRadius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.78)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, colRadius, 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.config.mode === 'siege') {
      this.drawSiegeCourtyardBackground(ctx, minWX, minWY, maxWX - minWX, maxWY - minWY, now);
      if (zeldaPat) {
        ctx.save();
        ctx.globalAlpha = 0.24;
        ctx.fillStyle = zeldaPat;
        ctx.fillRect(minWX, minWY, maxWX - minWX, maxWY - minWY);
        ctx.restore();
      }
    } else {
      const bakedPat = this.getBakedFloorPattern(ctx, theme.floorTextureKey, theme.floorBg);
      if (bakedPat) {
        if (typeof bakedPat.setTransform === 'function' && typeof DOMMatrix !== 'undefined') {
          bakedPat.setTransform(new DOMMatrix().scale(0.54, 0.54));
        }
        ctx.fillStyle = bakedPat;
        ctx.fillRect(minWX, minWY, maxWX - minWX, maxWY - minWY);
      } else if (zeldaPat) {
        ctx.fillStyle = zeldaPat;
        ctx.fillRect(minWX, minWY, maxWX - minWX, maxWY - minWY);
        ctx.save();
        ctx.globalAlpha = 0.42;
        ctx.fillStyle = theme.floorBg;
        ctx.fillRect(minWX, minWY, maxWX - minWX, maxWY - minWY);
        ctx.restore();
      } else {
        ctx.fillStyle = theme.floorBg;
        ctx.fillRect(minWX, minWY, maxWX - minWX, maxWY - minWY);
        const step = 64;
        const startX = Math.floor(minWX / step) * step;
        const startY = Math.floor(minWY / step) * step;
        ctx.strokeStyle = theme.tileLine;
        ctx.lineWidth = 1.2;
        for (let x = startX; x < maxWX + step; x += step) {
          ctx.beginPath();
          ctx.moveTo(x, minWY);
          ctx.lineTo(x, maxWY);
          ctx.stroke();
        }
        for (let y = startY; y < maxWY + step; y += step) {
          ctx.beginPath();
          ctx.moveTo(minWX, y);
          ctx.lineTo(maxWX, y);
          ctx.stroke();
        }
      }
    }

    // 1b. Infinite Battlefield Ambient Ground Rune Anchors (Zelda Sanctuary Rune Decals)
    ctx.save();
    const cellStep = 420;
    const minGX = Math.floor((minWX - cellStep) / cellStep) * cellStep;
    const maxGX = maxWX + cellStep;
    const minGY = Math.floor((minWY - cellStep) / cellStep) * cellStep;
    const maxGY = maxWY + cellStep;
    const runeStamp = this.getGlowStamp(theme.accent, 0.16);
    const zeldaRuneImg = getDiaZeldaVfxImage('vfx_arcane_rune');
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1.25;
    for (let gy = minGY; gy <= maxGY; gy += cellStep) {
      for (let gx = minGX; gx <= maxGX; gx += cellStep) {
        const seed = Math.sin(gx * 0.013 + gy * 0.029);
        const rx = gx + seed * 85;
        const ry = gy + Math.cos(gx * 0.019 - gy * 0.017) * 85;
        if (rx < minWX || rx > maxWX || ry < minWY || ry > maxWY) continue;
        const glowR = 46 + Math.sin(this.elapsedSec * 1.6 + gx) * 6;
        if (runeStamp) {
          ctx.drawImage(runeStamp, rx - glowR, ry - glowR, glowR * 2, glowR * 2);
        }
        if (zeldaRuneImg) {
          ctx.save();
          ctx.translate(rx, ry);
          ctx.rotate(this.elapsedSec * 0.18 + seed);
          ctx.globalAlpha = 0.28;
          ctx.drawImage(zeldaRuneImg, -42, -42, 84, 84);
          ctx.restore();
        } else {
          ctx.globalAlpha = 0.24;
          ctx.beginPath();
          ctx.arc(rx, ry, 22, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
    }
    ctx.restore();

    // 1b-2. Persistent Isometric Ground Battle Decals (flat on 2:1 isometric ground plane)
    const groundDecals: ArenaGroundDecal[] | undefined = (this as any).__diaGroundDecals;
    if (Array.isArray(groundDecals) && groundDecals.length > 0) {
      let writeIdx = 0;
      for (let i = 0; i < groundDecals.length; i++) {
        const d = groundDecals[i];
        if (!d || typeof d.duration !== 'number' || d.duration <= 0) continue;
        if (now - d.createdAt <= d.duration) {
          groundDecals[writeIdx++] = d;
        }
      }
      groundDecals.length = writeIdx;

      if (this.perfTier !== 'low' && groundDecals.length > 0) {
        const startDecal = Math.max(0, groundDecals.length - 48);
        ctx.save();
        for (let i = startDecal; i < groundDecals.length; i++) {
          const d = groundDecals[i];
          const rad = Math.max(12, Math.min(180, Number(d.radius) || 34));
          if (d.x + rad < minWX || d.x - rad > maxWX || d.y + rad < minWY || d.y - rad > maxWY) {
            continue;
          }
          const age = Math.max(0, now - d.createdAt);
          const frac = Math.min(1, age / d.duration);
          const fadeIn = Math.min(1, age / 45);
          const fadeOut = frac > 0.65 ? Math.max(0, (1 - frac) / 0.35) : 1;
          const alpha = fadeIn * fadeOut;
          if (alpha <= 0.01) continue;

          const rot = ((Number(d.seed) || 0) * 6.2831853) % 6.2831853;
          const baseStamp = getArenaDecalStamp(d.kind);
          ctx.save();
          ctx.translate(d.x, d.y);
          ctx.rotate(rot);
          if (baseStamp) {
            ctx.globalAlpha = alpha * (d.kind === 'frost' ? 0.86 : 0.9);
            ctx.drawImage(baseStamp, -rad, -rad, rad * 2, rad * 2);
          }

          if (d.kind === 'scorch' && frac < 0.55) {
            const emberStamp = getArenaDecalStamp('scorch_ember');
            if (emberStamp) {
              const emberAlpha = Math.max(0, 1 - frac / 0.55) * fadeIn;
              ctx.globalCompositeOperation = 'lighter';
              ctx.globalAlpha = emberAlpha * 0.85;
              ctx.drawImage(emberStamp, -rad * 0.92, -rad * 0.92, rad * 1.84, rad * 1.84);
            }
          } else if (d.kind === 'lightning' && frac < 0.45) {
            const boltStamp = getArenaDecalStamp('lightning_glow');
            if (boltStamp) {
              const zapAlpha = Math.max(0, 1 - frac / 0.45) * fadeIn;
              ctx.globalCompositeOperation = 'lighter';
              ctx.globalAlpha = zapAlpha * 0.88;
              ctx.drawImage(boltStamp, -rad, -rad, rad * 2, rad * 2);
            }
          } else if (d.kind === 'poison' && !reduceMotion) {
            // Subtle animated bubbling emerald-chartreuse acid highlights
            ctx.fillStyle = '#bef264';
            for (let b = 0; b < 3; b++) {
              const phase = (this.elapsedSec * 1.65 + (d.seed || 0) * 3.1 + b * 0.37) % 1;
              const ang = b * 2.1 + (d.seed || 0) * 4.3;
              const dist = rad * (0.2 + ((b + 1) % 3) * 0.16);
              const br = (2.2 + phase * 3.4) * (rad / 42);
              ctx.globalAlpha = alpha * (1 - phase) * 0.65;
              ctx.beginPath();
              ctx.arc(Math.cos(ang) * dist, Math.sin(ang) * dist, br, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.restore();
        }
        ctx.restore();
      }
    }

    // 1c. Ground-Flat VFX Zones & Boss Telegraphs (tilt into exact 2:1 isometric ellipses)
    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i];
      if (z.x + z.radius < minWX || z.x - z.radius > maxWX || z.y + z.radius < minWY || z.y - z.radius > maxWY) {
        continue;
      }
      if (z.kind === 'dragon_shield') {
        const fade = Math.min(1, z.life / 0.35);
        const pulse = 0.97 + Math.sin(this.elapsedSec * 7.0) * 0.03;
        const r = z.radius * pulse;
        ctx.save();
        ctx.translate(z.x, z.y);
        const shieldGrad = ctx.createRadialGradient(0, 0, r * 0.12, 0, 0, r);
        shieldGrad.addColorStop(0, `rgba(56, 189, 248, ${(0.08 * fade).toFixed(3)})`);
        shieldGrad.addColorStop(0.74, `rgba(125, 211, 252, ${(0.24 * fade).toFixed(3)})`);
        shieldGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = shieldGrad;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        const frostSeal = getDiaUiVfxImage('vfx_boss_frost_seal');
        if (frostSeal) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.imageSmoothingEnabled = true;
          ctx.globalAlpha = 0.62 * fade;
          ctx.rotate(this.elapsedSec * 0.72);
          ctx.drawImage(frostSeal, -r * 1.06, -r * 1.06, r * 2.12, r * 2.12);
        }
        ctx.restore();
        continue;
      }

      if (z.kind === 'wind_song') {
        const fade = Math.min(1, z.life / 0.35);
        const windImg =
          getDiaUiVfxImage('vfx_silia_gale_vortex') ||
          this.assets.images.get('arena-ult-silia_wind');
        const pulse = 0.97 + Math.sin(this.elapsedSec * 5.2) * 0.03;
        ctx.save();
        ctx.translate(z.x, z.y);
        if (windImg && windImg.naturalWidth > 0) {
          ctx.imageSmoothingEnabled = true;
          const drawR = z.radius * 1.12 * pulse;
          ctx.save();
          ctx.globalAlpha = 0.72 * fade;
          ctx.rotate(this.elapsedSec * 1.65);
          ctx.drawImage(windImg, -drawR, -drawR, drawR * 2, drawR * 2);
          ctx.restore();
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.34 * fade;
          ctx.rotate(-this.elapsedSec * 1.1);
          const innerR = drawR * 0.78;
          ctx.drawImage(windImg, -innerR, -innerR, innerR * 2, innerR * 2);
          ctx.restore();
        } else {
          ctx.fillStyle = `rgba(34, 197, 94, ${(0.12 * fade).toFixed(3)})`;
          ctx.strokeStyle = `rgba(74, 222, 128, ${(0.58 * fade).toFixed(3)})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
        continue;
      }

      if (z.kind === 'meteor_burn') {
        const fade = Math.min(1, z.life / 0.45);
        const craterImg = this.assets.images.get('arena-ult-ignis_crater');
        const flicker = 0.96 + Math.sin(this.elapsedSec * 11 + z.x * 0.1) * 0.04;
        ctx.save();
        ctx.translate(z.x, z.y);
        if (craterImg && craterImg.naturalWidth > 0) {
          ctx.globalAlpha = 0.48 * fade;
          const drawR = z.radius * 1.12 * flicker;
          ctx.drawImage(craterImg, -drawR, -drawR, drawR * 2, drawR * 2);
        } else {
          ctx.fillStyle = `rgba(249, 115, 22, ${(0.22 * fade).toFixed(3)})`;
          ctx.strokeStyle = `rgba(251, 146, 60, ${(0.55 * fade).toFixed(3)})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
        continue;
      }

      if (z.kind === 'quake_slam') {
        const fade = Math.min(1, z.life / 0.35);
        const quakeImg = this.assets.images.get('arena-ult-grimli_quake');
        ctx.save();
        ctx.translate(z.x, z.y);
        if (quakeImg && quakeImg.naturalWidth > 0) {
          ctx.globalAlpha = 0.52 * fade;
          const drawR = z.radius * 1.05;
          ctx.drawImage(quakeImg, -drawR, -drawR, drawR * 2, drawR * 2);
        } else {
          ctx.fillStyle = `rgba(120, 53, 15, ${(0.18 * fade).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
          ctx.fill();
        }
        const wavePct = (this.elapsedSec * 1.6) % 1;
        const quakeRing = getDiaUiVfxImage('vfx_quake_shock_ring');
        if (quakeRing) {
          ctx.save();
          if (useAdditive) ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = (1 - wavePct * 0.72) * 0.85 * fade;
          const qR = z.radius * (0.45 + wavePct * 0.68);
          ctx.rotate(this.elapsedSec * 0.35);
          ctx.drawImage(quakeRing, -qR, -qR, qR * 2, qR * 2);
          ctx.restore();
        } else {
          ctx.strokeStyle = `rgba(251, 191, 36, ${((1 - wavePct) * 0.58 * fade).toFixed(3)})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, z.radius * (0.25 + wavePct * 0.75), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        continue;
      }

      if (z.kind === 'boss_telegraph') {
        const pct = 1 - Math.max(0, z.life / z.maxLife);
        const sigilImg = getDiaUiVfxImage('vfx_boss_telegraph_sigil');
        ctx.save();
        if (sigilImg) {
          ctx.save();
          ctx.translate(z.x, z.y);
          ctx.rotate(this.elapsedSec * 0.55);
          ctx.globalAlpha = 0.52 + pct * 0.38;
          const sz = z.radius * 2.18;
          ctx.drawImage(sigilImg, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
        const warnGrad = ctx.createRadialGradient(z.x, z.y, 2, z.x, z.y, z.radius * Math.max(0.18, pct));
        warnGrad.addColorStop(0, `rgba(244, 63, 94, ${(0.18 + pct * 0.34).toFixed(3)})`);
        warnGrad.addColorStop(0.72, `rgba(220, 38, 38, ${(0.12 + pct * 0.22).toFixed(3)})`);
        warnGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = warnGrad;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius * Math.max(0.22, pct), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }

      const vfxKey = `arena-vfx-${z.kind}`;
      const zImg = this.assets.images.get(vfxKey);
      const lifeRatio = Math.max(0, z.life / z.maxLife);
      const easeIn = Math.min(1, (1 - lifeRatio) * 5 + 0.25);
      ctx.save();
      if (useAdditive) ctx.globalCompositeOperation = 'lighter';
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

    // 1d. Ground Target Warning Rings for Ignis Meteors & Siege Cannonballs (Bespoke Nano Banana 3 Molten Seal)
    const meteorSeal = getDiaUiVfxImage('vfx_meteor_impact_ring');
    for (let i = 0; i < this.ultMeteors.length; i++) {
      const mt = this.ultMeteors[i];
      const t = Math.max(0, Math.min(1, mt.progress));
      ctx.save();
      if (meteorSeal) {
        ctx.translate(mt.targetX, mt.targetY);
        ctx.rotate(this.elapsedSec * 0.9 + i);
        if (useAdditive) ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.42 + t * 0.52;
        const mR = mt.radius * (0.55 + t * 0.55);
        ctx.drawImage(meteorSeal, -mR, -mR, mR * 2, mR * 2);
      } else {
        ctx.fillStyle = `rgba(239, 68, 68, ${(0.07 + t * 0.12).toFixed(3)})`;
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.58)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(mt.targetX, mt.targetY, mt.radius * (0.35 + t * 0.65), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    if (this.config.mode === 'siege') {
      for (let i = 0; i < this.siegeCannonballs.length; i++) {
        const cb = this.siegeCannonballs[i];
        const t = Math.max(0, Math.min(1, cb.progress));
        ctx.save();
        if (meteorSeal) {
          ctx.translate(cb.targetX, cb.targetY);
          ctx.rotate(-this.elapsedSec * 0.75 + i);
          if (useAdditive) ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.45 + t * 0.5;
          const cR = cb.radius * (0.65 + t * 0.42);
          ctx.drawImage(meteorSeal, -cR, -cR, cR * 2, cR * 2);
        } else {
          ctx.beginPath();
          ctx.arc(cb.targetX, cb.targetY, cb.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(220, 38, 38, ${(0.12 + t * 0.22).toFixed(2)})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(248, 113, 113, ${(0.55 + t * 0.45).toFixed(2)})`;
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(cb.targetX, cb.targetY, cb.radius * t, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 1e. Orbiting Starlight Track & Ground Trails (disabled once D2 class is chosen so class skills shine)
    const orbitLv = getDiaRpgState().profile.classId ? 0 : (this.activeSkills['skill_star_slash'] || 0);
    if (orbitLv > 0) {
      const bladeCount = Math.min(5, 1 + Math.floor((orbitLv + 1) / 2));
      const orbitR = 68 + Math.min(22, (orbitLv - 1) * 3);
      ctx.save();
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'bevel';
      const segCount = this.perfTier === 'low' ? 3 : 6;
      if (useAdditive) ctx.globalCompositeOperation = 'lighter';
      for (let b = 0; b < bladeCount; b++) {
        const ang = this.orbitAngle + (b * Math.PI * 2) / bladeCount;
        for (let seg = segCount; seg >= 1; seg--) {
          const aStart = ang - seg * 0.11;
          const aEnd = aStart + 0.12;
          ctx.strokeStyle = seg <= 2 ? 'rgba(253, 224, 71, 0.50)' : 'rgba(56, 189, 248, 0.32)';
          ctx.globalAlpha = (1 - seg / (segCount + 1)) * 0.65;
          ctx.lineWidth = Math.max(2.5, (segCount + 1 - seg) * 1.35);
          ctx.beginPath();
          ctx.arc(this.playerX, this.playerY, orbitR, aStart, aEnd);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 1f. Ground-Hugging Combat Effects (slash, beam, ring, nova)
    for (let i = 0; i < this.effects.length; i++) {
      const ef = this.effects[i];
      if (ef.kind === 'lightning') continue;
      if (ef.x + ef.radius < minWX || ef.x - ef.radius > maxWX || ef.y + ef.radius < minWY || ef.y - ef.radius > maxWY) {
        continue;
      }
      const alpha = Math.max(0, ef.life / ef.maxLife);
      ctx.save();
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'bevel';
      if (useAdditive) ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;
      if (ef.kind === 'slash' && ef.angle !== undefined) {
        const colLow = String(ef.color || '').toLowerCase();
        const slashKey =
          colLow.includes('34d399') ||
          colLow.includes('22c55e') ||
          colLow.includes('10b981') ||
          colLow.includes('38bdf8') ||
          colLow.includes('22d3ee') ||
          colLow.includes('06b6d4') ||
          colLow.includes('67e8f9') ||
          colLow.includes('93c5fd') ||
          colLow.includes('a7f3d0') ||
          colLow.includes('5eead4')
            ? 'vfx_slash_emerald'
            : colLow.includes('ef4444') ||
                colLow.includes('dc2626') ||
                colLow.includes('f97316') ||
                colLow.includes('fb7185') ||
                colLow.includes('f43f5e') ||
                colLow.includes('a855f7') ||
                colLow.includes('c084fc') ||
                colLow.includes('9333ea') ||
                colLow.includes('e879f9') ||
                colLow.includes('ec4899')
              ? 'vfx_slash_crimson'
              : 'vfx_slash_gold';
        const slashImg = getDiaUiVfxImage(slashKey);
        if (slashImg) {
          const progress = 1 - alpha;
          const sweepOff = (progress - 0.5) * 0.28;
          const sz = ef.radius * (2.25 + progress * 0.28);
          ctx.save();
          ctx.translate(ef.x, ef.y);
          ctx.rotate(ef.angle + sweepOff);
          ctx.globalAlpha = Math.min(1, alpha * 1.15);
          ctx.drawImage(slashImg, -sz * 0.34, -sz * 0.5, sz, sz);
          ctx.restore();
        } else {
          ctx.strokeStyle = ef.color;
          ctx.lineWidth = 9 * alpha + 3;
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, ef.radius, ef.angle - 0.85, ef.angle + 0.85);
          ctx.stroke();

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3 * alpha + 1;
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, ef.radius * 0.88, ef.angle - 0.72, ef.angle + 0.78);
          ctx.stroke();
        }
      } else if (ef.kind === 'beam' && ef.angle !== undefined) {
        const len = Math.max(24, ef.radius - 6);
        const hw = Math.max(4, 13 * alpha);
        const colLow = String(ef.color || '').toLowerCase();
        const isFireBeam =
          colLow.includes('ef4444') ||
          colLow.includes('dc2626') ||
          colLow.includes('f97316') ||
          colLow.includes('fb923c') ||
          colLow.includes('f59e0b') ||
          colLow.includes('fb7185');
        const beamImg = getDiaUiVfxImage(isFireBeam ? 'vfx_fire_beam' : 'vfx_lightning_beam');
        ctx.translate(ef.x, ef.y);
        ctx.rotate(ef.angle);
        if (beamImg) {
          const bh = Math.max(28, hw * 3.8);
          ctx.globalAlpha = Math.min(1, alpha * 1.15);
          ctx.drawImage(beamImg, 4, -bh * 0.5, len, bh);
        } else {
          const hwCore = Math.max(1.8, hw * 0.42);
          ctx.globalAlpha = alpha * 0.52;
          ctx.fillStyle = ef.color;
          ctx.beginPath();
          ctx.moveTo(8, -hw * 0.55);
          ctx.lineTo(14, -hw);
          ctx.lineTo(len - 6, -hw);
          ctx.lineTo(len, -hw * 0.45);
          ctx.lineTo(len, hw * 0.45);
          ctx.lineTo(len - 6, hw);
          ctx.lineTo(14, hw);
          ctx.lineTo(8, hw * 0.55);
          ctx.closePath();
          ctx.fill();

          ctx.globalAlpha = alpha * 0.92;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(10, -hwCore * 0.5);
          ctx.lineTo(14, -hwCore);
          ctx.lineTo(len * 0.92 - 4, -hwCore);
          ctx.lineTo(len * 0.92, 0);
          ctx.lineTo(len * 0.92 - 4, hwCore);
          ctx.lineTo(14, hwCore);
          ctx.lineTo(10, hwCore * 0.5);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        const rCur = ef.radius * (1.1 - alpha * 0.25);
        const rStamp = this.getGlowStamp(ef.color, 0.26);
        if (rStamp) ctx.drawImage(rStamp, ef.x - rCur, ef.y - rCur, rCur * 2, rCur * 2);

        const colLower = String(ef.color || '').toLowerCase();
        const isHolyBurst =
          colLower.includes('fef08a') ||
          colLower.includes('fde047') ||
          colLower.includes('facc15') ||
          colLower.includes('fbbf24') ||
          colLower.includes('fffbeb') ||
          colLower.includes('fef9c3') ||
          colLower.includes('ffffff');
        const isWindBurst =
          colLower.includes('2dd4bf') ||
          colLower.includes('14b8a6') ||
          colLower.includes('34d399') ||
          colLower.includes('5eead4');
        const isCoolBurst =
          colLower.includes('38bdf8') ||
          colLower.includes('60a5fa') ||
          colLower.includes('06b6d4') ||
          colLower.includes('22d3ee');
        const isPoisonBurst =
          colLower.includes('22c55e') ||
          colLower.includes('4ade80') ||
          colLower.includes('10b981');
        const ringSprite = isHolyBurst
          ? getDiaUiVfxImage('vfx_holy_nova_ring')
          : isWindBurst
            ? getDiaUiVfxImage('vfx_silia_gale_vortex')
            : isCoolBurst
              ? getDiaUiVfxImage('vfx_boss_frost_seal')
              : isPoisonBurst
                ? getDiaUiVfxImage('vfx_boss_poison_ring')
                : getDiaUiVfxImage('vfx_flame_nova_ring');

        ctx.save();
        ctx.translate(ef.x, ef.y);
        if (ringSprite) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.imageSmoothingEnabled = true;
          ctx.rotate(this.elapsedSec * 1.65);
          ctx.globalAlpha = Math.min(0.92, alpha * 1.15);
          const d = rCur * 2.15;
          ctx.drawImage(ringSprite, -d * 0.5, -d * 0.5, d, d);
        } else {
          const fallbackGrad = ctx.createRadialGradient(0, 0, rCur * 0.4, 0, 0, rCur);
          fallbackGrad.addColorStop(0, 'rgba(0,0,0,0)');
          fallbackGrad.addColorStop(0.75, `${ef.color}66`);
          fallbackGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = fallbackGrad;
          ctx.beginPath();
          ctx.arc(0, 0, rCur, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();
    }

    // 1.35 Bespoke Nano Banana 3 Boss Pattern Telegraphs & Energy Beams (zero crude strokeRect boxes!)
    const diaBossTelegraphs: any[] | undefined = this.__diaBossTelegraphs;
    if (diaBossTelegraphs && diaBossTelegraphs.length > 0) {
      const fireBeamImg = getDiaUiVfxImage('vfx_fire_beam');
      const lightBeamImg = getDiaUiVfxImage('vfx_lightning_beam');
      const frostSealImg = getDiaUiVfxImage('vfx_boss_frost_seal');
      const poisonRingImg = getDiaUiVfxImage('vfx_boss_poison_ring');
      const abyssSealImg = getDiaUiVfxImage('vfx_act_boss_seal');

      const drawBeamCorridor = (
        len: number,
        halfW: number,
        pct: number,
        rgb: string,
        beamImg: HTMLImageElement | null,
      ) => {
        // Soft tapered floor danger corridor (no flat strokeRect!)
        const laneGrad = ctx.createLinearGradient(0, -halfW, 0, halfW);
        laneGrad.addColorStop(0, `rgba(${rgb}, 0)`);
        laneGrad.addColorStop(0.2, `rgba(${rgb}, 0.24)`);
        laneGrad.addColorStop(0.5, `rgba(${rgb}, 0.44)`);
        laneGrad.addColorStop(0.8, `rgba(${rgb}, 0.24)`);
        laneGrad.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = laneGrad;
        ctx.fillRect(0, -halfW, len, halfW * 2);

        // Advancing charge crest along corridor
        const chargeLen = Math.max(12, len * pct);
        const chargeGrad = ctx.createLinearGradient(0, 0, chargeLen, 0);
        chargeGrad.addColorStop(0, `rgba(${rgb}, 0.18)`);
        chargeGrad.addColorStop(0.82, `rgba(${rgb}, 0.56)`);
        chargeGrad.addColorStop(1, 'rgba(255, 248, 220, 0.85)');
        ctx.fillStyle = chargeGrad;
        ctx.fillRect(0, -halfW * 0.72, chargeLen, halfW * 1.44);

        if (beamImg) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.imageSmoothingEnabled = true;
          ctx.globalAlpha = 0.55 + pct * 0.42;
          const beamH = Math.max(halfW * 2.5, 42);
          ctx.drawImage(beamImg, -8, -beamH * 0.5, chargeLen + 16, beamH);
          ctx.restore();
        }
      };

      for (let i = 0; i < diaBossTelegraphs.length; i++) {
        const bt = diaBossTelegraphs[i];
        const pct = Math.max(0, Math.min(1, 1 - bt.life / Math.max(0.01, bt.maxLife)));
        ctx.save();
        if (bt.kind === 'line_beam') {
          ctx.translate(bt.x, bt.y);
          ctx.rotate(bt.angle);
          drawBeamCorridor(bt.length, bt.halfWidth, pct, '249, 115, 22', fireBeamImg);
        } else if (bt.kind === 'cross_beam') {
          ctx.translate(bt.x, bt.y);
          ctx.rotate(bt.angle);
          for (let arm = 0; arm < 4; arm++) {
            ctx.save();
            ctx.rotate((arm * Math.PI) / 2);
            drawBeamCorridor(bt.length, bt.halfWidth, pct, '239, 68, 68', fireBeamImg);
            ctx.restore();
          }
        } else if (bt.kind === 'blink_strike' || bt.kind === 'frost_charge') {
          const isFrost = bt.kind === 'frost_charge';
          // Tapered glowing path line
          const pathGrad = ctx.createLinearGradient(bt.x, bt.y, bt.destX, bt.destY);
          pathGrad.addColorStop(0, isFrost ? 'rgba(56, 189, 248, 0.08)' : 'rgba(192, 132, 252, 0.08)');
          pathGrad.addColorStop(1, isFrost ? 'rgba(125, 211, 252, 0.78)' : 'rgba(216, 180, 254, 0.78)');
          ctx.strokeStyle = pathGrad;
          ctx.lineWidth = isFrost ? 4 : 3;
          ctx.beginPath();
          ctx.moveTo(bt.x, bt.y);
          ctx.lineTo(bt.destX, bt.destY);
          ctx.stroke();

          // Landing seal using Nano Banana 3 Frost / Abyssal Rune Seal
          const destRad = bt.radius;
          const landGrad = ctx.createRadialGradient(bt.destX, bt.destY, destRad * 0.1, bt.destX, bt.destY, destRad);
          landGrad.addColorStop(0, isFrost ? 'rgba(56, 189, 248, 0.34)' : 'rgba(168, 85, 247, 0.32)');
          landGrad.addColorStop(0.75, isFrost ? 'rgba(14, 165, 233, 0.16)' : 'rgba(147, 51, 234, 0.16)');
          landGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = landGrad;
          ctx.beginPath();
          ctx.arc(bt.destX, bt.destY, destRad, 0, Math.PI * 2);
          ctx.fill();

          const landingSeal = isFrost ? frostSealImg : abyssSealImg;
          if (landingSeal) {
            ctx.save();
            ctx.translate(bt.destX, bt.destY);
            ctx.rotate(this.elapsedSec * (isFrost ? 1.1 : -1.2));
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.58 + pct * 0.36;
            const s = destRad * (1.85 + pct * 0.3);
            ctx.drawImage(landingSeal, -s * 0.5, -s * 0.5, s, s);
            ctx.restore();
          }
        } else if (bt.kind === 'poison_nova' || bt.kind === 'firestorm_ring') {
          const isPoison = bt.kind === 'poison_nova';
          const outerGrad = ctx.createRadialGradient(bt.x, bt.y, bt.radius * 0.12, bt.x, bt.y, bt.radius);
          outerGrad.addColorStop(0, isPoison ? 'rgba(16, 185, 129, 0.05)' : 'rgba(251, 146, 60, 0.06)');
          outerGrad.addColorStop(0.78, isPoison ? 'rgba(16, 185, 129, 0.24)' : 'rgba(251, 146, 60, 0.26)');
          outerGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = outerGrad;
          ctx.beginPath();
          ctx.arc(bt.x, bt.y, bt.radius, 0, Math.PI * 2);
          ctx.fill();

          const ringSprite = isPoison ? poisonRingImg : abyssSealImg;
          if (ringSprite) {
            ctx.save();
            ctx.translate(bt.x, bt.y);
            ctx.rotate(this.elapsedSec * (isPoison ? 0.9 : -1.1));
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.55 + pct * 0.4;
            const d = Math.max(48, bt.radius * (0.65 + pct * 1.45));
            ctx.drawImage(ringSprite, -d * 0.5, -d * 0.5, d, d);
            ctx.restore();
          }
        } else if (bt.kind === 'red_lightning_hose') {
          ctx.translate(bt.x, bt.y);
          ctx.rotate(bt.angle);
          drawBeamCorridor(bt.length, bt.halfWidth, Math.max(0.78, pct), '244, 63, 94', lightBeamImg);
          // Secondary high-frequency electric filament over the Nano Banana lightning beam
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = 'rgba(255, 228, 230, 0.9)';
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          for (let seg = 1; seg <= 10; seg++) {
            const jx = (bt.length / 10) * seg;
            const jy = Math.sin(this.elapsedSec * 42 + seg * 2.3) * (bt.halfWidth * 0.36);
            ctx.lineTo(jx, jy);
          }
          ctx.stroke();
          ctx.restore();
        } else if (bt.kind === 'bolt_barrage' || bt.kind === 'skull_orb') {
          const baseCol = bt.color || '#a855f7';
          ctx.translate(bt.x, bt.y);
          ctx.rotate(bt.angle);
          const halfArc = bt.kind === 'skull_orb' ? 0.18 : 0.56;
          const coneLen = bt.length || 290;
          const coneGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, coneLen);
          coneGrad.addColorStop(0, `${baseCol}55`);
          coneGrad.addColorStop(0.72, `${baseCol}28`);
          coneGrad.addColorStop(1, `${baseCol}00`);
          ctx.fillStyle = coneGrad;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, coneLen, -halfArc, halfArc);
          ctx.closePath();
          ctx.fill();
          if (bt.kind === 'skull_orb' && lightBeamImg) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.45 + pct * 0.35;
            ctx.drawImage(lightBeamImg, 0, -24, coneLen * pct, 48);
            ctx.restore();
          }
        }
        ctx.restore();
      }
    }

    // 1.36 Special Act Boss Bespoke Nano Banana 3 Arcane Ground Seal (zero harsh vector rings!)
    if (Array.isArray(this.mobs)) {
      const abyssSeal = getDiaUiVfxImage('vfx_act_boss_seal');
      const frostSeal = getDiaUiVfxImage('vfx_boss_frost_seal');
      const fallbackSigil = getDiaUiVfxImage('vfx_boss_telegraph_sigil');
      for (let i = 0; i < this.mobs.length; i++) {
        const m = this.mobs[i];
        const actSpec = m?.__actBossSpec;
        if (!m || !m.isBoss || m.hp <= 0 || !actSpec) continue;
        const pulse = 1 + Math.sin(this.elapsedSec * 4.4) * 0.06;
        const isFrostBoss =
          actSpec.actNumber === 2 ||
          String(actSpec.accentColor || '').toLowerCase().includes('38bdf8') ||
          String(actSpec.accentColor || '').toLowerCase().includes('06b6d4');
        const sealImg = isFrostBoss ? (frostSeal || fallbackSigil) : (abyssSeal || fallbackSigil);

        ctx.save();
        ctx.translate(m.x, m.y);
        // Soft radial atmospheric floor aura
        const auraR = 76 * pulse;
        const auraGrad = ctx.createRadialGradient(0, 0, auraR * 0.1, 0, 0, auraR);
        auraGrad.addColorStop(0, isFrostBoss ? 'rgba(56, 189, 248, 0.32)' : 'rgba(220, 38, 38, 0.34)');
        auraGrad.addColorStop(0.62, isFrostBoss ? 'rgba(14, 165, 233, 0.14)' : 'rgba(180, 83, 9, 0.15)');
        auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(0, 0, auraR, 0, Math.PI * 2);
        ctx.fill();

        if (sealImg) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.imageSmoothingEnabled = true;
          ctx.rotate(this.elapsedSec * 0.52);
          ctx.globalAlpha = 0.72 + 0.14 * Math.sin(this.elapsedSec * 3.8);
          const sealD = 148 * pulse;
          ctx.drawImage(sealImg, -sealD * 0.5, -sealD * 0.5, sealD, sealD);
        }
        ctx.restore();
      }
    }

    ctx.restore(); // End Pass 1 Isometric Ground Transform

    // =========================================================================
    // PASS 2: DEPTH-SORTED UPRIGHT 2.5D SPRITES, DROPS, PROJECTILES & VFX
    // =========================================================================
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1.5. Footstep dust puffs & Dash Swoosh / Afterimage Ghosts
    if (!reduceMotion) {
      const puffs: Array<{ x: number; y: number; life: number; maxLife: number; size: number }> | undefined =
        this.__diaDustPuffs;
      if (puffs && puffs.length > 0) {
        ctx.save();
        for (let i = 0; i < puffs.length; i++) {
          const pf = puffs[i];
          const sx = worldToScreenX(pf.x, pf.y);
          const sy = worldToScreenY(pf.x, pf.y);
          const frac = 1 - Math.max(0, pf.life / pf.maxLife);
          ctx.globalAlpha = (1 - frac) * 0.42;
          ctx.fillStyle = '#f5efe6';
          const r = pf.size * (0.7 + frac * 0.85) * zoomScale;
          ctx.beginPath();
          ctx.ellipse(sx, sy - frac * 6 * zoomScale, r, r * 0.48, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      const swooshes:
        | Array<{
            x: number;
            y: number;
            fromX?: number;
            fromY?: number;
            toX?: number;
            toY?: number;
            dir: number;
            life: number;
            maxLife: number;
          }>
        | undefined = this.__diaDashSwooshes;
      const swooshImg = getDiaZeldaVfxImage('vfx_dash_swoosh');
      if (swooshes && swooshes.length > 0) {
        for (let i = 0; i < swooshes.length; i++) {
          const sw = swooshes[i];
          const alpha = Math.max(0, sw.life / sw.maxLife);
          const fsx = worldToScreenX(sw.fromX ?? sw.x, sw.fromY ?? sw.y);
          const fsy = worldToScreenY(sw.fromX ?? sw.x, sw.fromY ?? sw.y) - 20 * zoomScale;
          const tsx = worldToScreenX(sw.toX ?? sw.x, sw.toY ?? sw.y);
          const tsy = worldToScreenY(sw.toX ?? sw.x, sw.toY ?? sw.y) - 20 * zoomScale;

          // Tracer Blink Chrono-Warp Ribbons & Departure/Arrival Flash
          ctx.save();
          if (useAdditive) ctx.globalCompositeOperation = 'lighter';
          const ribbonGrad = ctx.createLinearGradient(fsx, fsy, tsx, tsy);
          ribbonGrad.addColorStop(0, `rgba(14, 165, 233, ${alpha * 0.12})`);
          ribbonGrad.addColorStop(0.45, `rgba(56, 189, 248, ${alpha * 0.72})`);
          ribbonGrad.addColorStop(0.85, `rgba(186, 230, 253, ${alpha * 0.92})`);
          ribbonGrad.addColorStop(1, `rgba(255, 255, 255, ${alpha * 0.65})`);

          // 3 parallel high-speed chrono light streaks at head, torso, and knee height
          const ribbonOffsets = [-11, 0, 10];
          const ribbonWidths = [3.4, 6.2, 3.0];
          for (let r = 0; r < ribbonOffsets.length; r++) {
            const oy = ribbonOffsets[r] * zoomScale;
            ctx.strokeStyle = ribbonGrad;
            ctx.lineWidth = ribbonWidths[r] * zoomScale * (0.45 + alpha * 0.55);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(fsx, fsy + oy);
            ctx.quadraticCurveTo(
              (fsx + tsx) * 0.5,
              (fsy + tsy) * 0.5 + oy - (r === 1 ? 3.5 : -2.5) * zoomScale,
              tsx,
              tsy + oy,
            );
            ctx.stroke();
          }

          // Crisp white inner chrono filament
          ctx.strokeStyle = `rgba(240, 249, 255, ${alpha * 0.85})`;
          ctx.lineWidth = 1.8 * zoomScale;
          ctx.beginPath();
          ctx.moveTo(fsx + (tsx - fsx) * 0.15, fsy);
          ctx.lineTo(tsx, tsy);
          ctx.stroke();

          // Arrival & departure chrono burst glow (no hard outline rings)
          const burstR = (16 + (1 - alpha) * 14) * zoomScale;
          const arrGrad = ctx.createRadialGradient(tsx, tsy, 0, tsx, tsy, burstR);
          arrGrad.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.78})`);
          arrGrad.addColorStop(0.38, `rgba(56, 189, 248, ${alpha * 0.52})`);
          arrGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
          ctx.fillStyle = arrGrad;
          ctx.beginPath();
          ctx.arc(tsx, tsy, burstR, 0, Math.PI * 2);
          ctx.fill();

          // Drifting chrono sparks along the blink vector
          for (let s = 0; s < 5; s++) {
            const sf = (s + 0.5) / 5;
            const spx = fsx + (tsx - fsx) * sf - sw.dir * (1 - alpha) * 14 * zoomScale;
            const spy = fsy + (tsy - fsy) * sf + Math.sin(s * 2.3 + alpha * 6) * 8 * zoomScale;
            const sr = (1.6 + (s % 2) * 1.1) * zoomScale * alpha;
            ctx.fillStyle = s % 2 === 0 ? `rgba(224, 242, 254, ${alpha * 0.9})` : `rgba(56, 189, 248, ${alpha * 0.8})`;
            ctx.beginPath();
            ctx.arc(spx, spy, sr, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          if (swooshImg) {
            const sx = worldToScreenX(sw.x, sw.y);
            const sy = worldToScreenY(sw.x, sw.y) - 18 * zoomScale;
            ctx.save();
            ctx.translate(sx, sy);
            if (sw.dir < 0) ctx.scale(-1, 1);
            if (useAdditive) ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = alpha * 0.55;
            const sz = 82 * zoomScale;
            ctx.drawImage(swooshImg, -sz * 0.5, -sz * 0.5, sz, sz);
            ctx.restore();
          }
        }
      }
      const ghosts:
        | Array<{
            x: number;
            y: number;
            facingLeft: boolean;
            dir?: number;
            stepFrac?: number;
            life: number;
            maxLife: number;
          }>
        | undefined = this.__diaDashGhosts;
      if (ghosts && ghosts.length > 0) {
        const gSprite = this.getPlayerSpriteId();
        const gSz = 54 * zoomScale;
        for (let i = 0; i < ghosts.length; i++) {
          const gh = ghosts[i];
          const gsx = worldToScreenX(gh.x, gh.y);
          const gsy = worldToScreenY(gh.x, gh.y);
          const lifeFrac = Math.max(0, Math.min(1, gh.life / gh.maxLife));
          const stepWeight = 0.55 + (gh.stepFrac ?? 0.5) * 0.45;
          const stretchX = 1.0 + (1 - lifeFrac) * 0.14 + 0.08;
          const gDir = gh.dir ?? (gh.facingLeft ? -1 : 1);

          // 1) Chrono cyan holographic halo behind each afterimage
          ctx.save();
          if (useAdditive) ctx.globalCompositeOperation = 'lighter';
          const haloR = gSz * 0.46;
          const haloGrad = ctx.createRadialGradient(gsx, gsy - gSz * 0.24, 0, gsx, gsy - gSz * 0.24, haloR);
          haloGrad.addColorStop(0, `rgba(125, 211, 252, ${lifeFrac * stepWeight * 0.42})`);
          haloGrad.addColorStop(0.55, `rgba(14, 165, 233, ${lifeFrac * stepWeight * 0.22})`);
          haloGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
          ctx.fillStyle = haloGrad;
          ctx.beginPath();
          ctx.ellipse(gsx, gsy - gSz * 0.24, haloR * 1.15, haloR * 0.85, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 2) Motion-stretched afterimage sprite
          ctx.save();
          ctx.translate(gsx, gsy - gSz * 0.22);
          ctx.scale(stretchX, 0.96);
          ctx.globalAlpha = lifeFrac * stepWeight * 0.52;
          this.drawArenaSprite(ctx, gSprite, 0, 0, gSz, gh.facingLeft, false, 'walk');
          if (useAdditive) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = lifeFrac * stepWeight * 0.34;
            this.drawArenaSprite(ctx, gSprite, -gDir * 4 * zoomScale, 0, gSz, gh.facingLeft, false, 'walk');
          }
          ctx.restore();
        }
      }
    }

    const depthQueue: DepthItem[] = [];

    // 2a. Collect upright planted Dragon Shields
    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i];
      if (z.kind === 'dragon_shield') {
        depthQueue.push({ depth: z.x + z.y, kind: 'shield', ref: z });
      }
    }

    // 2b. Collect visible Loot Drops
    for (let i = 0; i < this.drops.length; i++) {
      const dr = this.drops[i];
      const dsx = worldToScreenX(dr.x, dr.y);
      const dsy = worldToScreenY(dr.x, dr.y);
      if (dsx < -120 || dsx > w + 120 || dsy < -120 || dsy > h + 400) continue;
      depthQueue.push({ depth: dr.x + dr.y - 4, kind: 'drop', ref: dr });
    }

    // 2c. Collect visible Mobs
    for (let i = 0; i < this.mobs.length; i++) {
      const mob = this.mobs[i];
      if (mob.hp <= 0) continue;
      const msx = worldToScreenX(mob.x, mob.y);
      const msy = worldToScreenY(mob.x, mob.y);
      if (msx < -140 || msx > w + 140 || msy < -140 || msy > h + 160) continue;
      depthQueue.push({ depth: mob.x + mob.y, kind: 'mob', ref: mob });
    }

    // 2d. Collect Companions & Player
    for (let i = 0; i < this.companions.length; i++) {
      const comp = this.companions[i];
      depthQueue.push({ depth: comp.x + comp.y, kind: 'comp', ref: comp });
    }
    depthQueue.push({ depth: this.playerX + this.playerY, kind: 'player' });

    // Sort back-to-front by isometric depth (wx + wy)
    depthQueue.sort((a, b) => a.depth - b.depth);

    const xpStamp = this.getGlowStamp('#38bdf8', 0.45);
    const hpStamp = this.getGlowStamp('#4ade80', 0.35);
    const playerSprite = this.getPlayerSpriteId();
    const playerAnim = this.getPlayerAnimState(now);
    const playerAtkElapsed = Math.max(0, now - this.playerAtkStartedAt);
    const pendingLootLabels: Array<{
      lbl: string;
      sx: number;
      sy: number;
      bob: number;
      beamCol: string;
      labelCol: string;
      priority: number;
      distSq: number;
    }> = [];
    let activeBossScreenBox: { x1: number; y1: number; x2: number; y2: number } | null = null;
    for (let mi = 0; mi < this.mobs.length; mi++) {
      const m = this.mobs[mi];
      if (m.isBoss && m.hp > 0) {
        const bsx = worldToScreenX(m.x, m.y);
        const bsy = worldToScreenY(m.x, m.y);
        const bsz = 86 * (m.__actBossSpec?.scaleMult || 1) * zoomScale;
        activeBossScreenBox = {
          x1: bsx - bsz * 0.42,
          y1: bsy - bsz * 0.92,
          x2: bsx + bsz * 0.42,
          y2: bsy + bsz * 0.1,
        };
        break;
      }
    }

    for (let i = 0; i < depthQueue.length; i++) {
      const item = depthQueue[i];

      if (item.kind === 'shield') {
        const z = item.ref;
        const sx = worldToScreenX(z.x, z.y);
        const sy = worldToScreenY(z.x, z.y);
        const fade = Math.min(1, z.life / 0.35);
        const shieldImg = this.assets.images.get('arena-ult-kadan_shield');
        const plantPop = Math.min(1, (z.maxLife - z.life) * 8);
        const shieldSize = 74 * zoomScale * (0.85 + 0.15 * plantPop);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.globalAlpha = 0.78 * fade;
        if (shieldImg && shieldImg.naturalWidth > 0) {
          ctx.drawImage(shieldImg, -shieldSize * 0.5, -shieldSize * 0.78, shieldSize, shieldSize);
        } else {
          ctx.fillStyle = '#1d4ed8';
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2.5 * zoomScale;
          ctx.beginPath();
          ctx.arc(0, -shieldSize * 0.25, 18 * zoomScale, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.globalAlpha = 0.9 * fade;
        ctx.font = `900 ${Math.round(11 * zoomScale)}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.82)';
        const label = this.lang === 'ko' ? `방어막 ${z.life.toFixed(1)}s` : `SHIELD ${z.life.toFixed(1)}s`;
        ctx.strokeText(label, 0, -shieldSize * 0.84);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillText(label, 0, -shieldSize * 0.84);
        ctx.restore();
        continue;
      }

      if (item.kind === 'drop') {
        const dr = item.ref;
        const sx = worldToScreenX(dr.x, dr.y);
        const sy = worldToScreenY(dr.x, dr.y);
        const bob = reduceMotion ? 0 : Math.sin(this.elapsedSec * 4.4 + dr.x * 0.08 + dr.y * 0.05) * 3.2 * zoomScale;
        const spawnAt = Number((dr as any).spawnAt) || 0;
        const arcHeight = Math.max(8, Number((dr as any).arcHeight) || 28);
        const dropAge = spawnAt > 0 ? now - spawnAt : 9999;
        let bounceLift = 0;
        if (!reduceMotion && spawnAt > 0 && dropAge >= 0 && dropAge <= 440) {
          if (dropAge <= 280) {
            bounceLift = Math.sin((dropAge / 280) * Math.PI) * arcHeight;
          } else {
            bounceLift = Math.sin(((dropAge - 280) / 160) * Math.PI) * (arcHeight * 0.34);
          }
        }
        const liftPx = bounceLift * zoomScale;
        const dropY = bob - liftPx;
        const shadowAirScale = bounceLift > 0.1 ? Math.max(0.56, 1 - (bounceLift / arcHeight) * 0.36) : 1;
        if (dr.kind === 'equip' && dr.equip) {
          const d2 = (dr.equip as any).__diaDrop;
          const tier = d2?.visualTier as string | undefined;
          const isHighDrop =
            tier === 'unique' ||
            tier === 'rune' ||
            tier === 'mythic' ||
            (!d2 && dr.equip.rarity === 'mythic');
          const isSetDrop =
            tier === 'set' ||
            tier === 'legendary' ||
            (!d2 && dr.equip.rarity === 'legendary');
          const isRareDrop = tier === 'rare' || (!d2 && dr.equip.rarity === 'rare');
          const showBeam = isHighDrop || isSetDrop || isRareDrop;
          const beamCol = d2?.beamColor
            ? d2.beamColor
            : isHighDrop
              ? '#f59e0b'
              : isSetDrop
                ? '#22c55e'
                : isRareDrop
                  ? '#facc15'
                  : '#60a5fa';
          const labelCol = d2?.groundColor || beamCol;
          const midGlow =
            tier === 'set'
              ? 'rgba(34,197,94,0.48)'
              : tier === 'rune'
                ? 'rgba(249,115,22,0.52)'
                : isHighDrop
                  ? 'rgba(245,158,11,0.52)'
                  : 'rgba(250,204,21,0.32)';

          if (showBeam) {
            const beamLaunchMult =
              !reduceMotion && spawnAt > 0 && dropAge >= 0 && dropAge < 260
                ? 0.35 + 0.65 * (dropAge / 260)
                : 1;
            const beamH = (isHighDrop ? 320 : isSetDrop ? 230 : 96) * zoomScale;
            const beamW = (isHighDrop ? 32 : isSetDrop ? 22 : 11) * zoomScale;
            ctx.save();
            if (useAdditive) ctx.globalCompositeOperation = 'lighter';
            const beamGrad = ctx.createLinearGradient(sx, sy + 4 * zoomScale, sx, sy - beamH);
            beamGrad.addColorStop(0, beamCol);
            beamGrad.addColorStop(0.45, midGlow);
            beamGrad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.globalAlpha = (isHighDrop ? 0.68 : isSetDrop ? 0.54 : 0.34) * beamLaunchMult;
            ctx.fillStyle = beamGrad;
            ctx.fillRect(sx - beamW / 2, sy - beamH, beamW, beamH + 4 * zoomScale);
            ctx.globalAlpha = (isHighDrop ? 0.88 : isSetDrop ? 0.74 : 0.48) * beamLaunchMult;
            ctx.fillStyle = '#ffffff';
            const spineW = (isHighDrop ? 6 : isSetDrop ? 4.5 : 2.5) * zoomScale;
            ctx.fillRect(sx - spineW * 0.5, sy - beamH * 0.68, spineW, beamH * 0.68 + 4 * zoomScale);
            ctx.globalAlpha = 0.9 * beamLaunchMult;
            const haloPulse =
              ((isHighDrop ? 25 : isSetDrop ? 20 : 14) +
                (reduceMotion ? 0 : Math.sin(this.elapsedSec * 5.5 + dr.x) * 3.2)) *
              zoomScale;
            const glowR = haloPulse * (isHighDrop || isSetDrop ? 1.45 : 1.15);
            ctx.save();
            ctx.translate(sx, sy + 4 * zoomScale);
            ctx.scale(1, 0.48);
            const lootBaseGrad = ctx.createRadialGradient(0, 0, glowR * 0.08, 0, 0, glowR);
            lootBaseGrad.addColorStop(0, beamCol);
            lootBaseGrad.addColorStop(0.55, midGlow);
            lootBaseGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.globalAlpha = (isHighDrop ? 0.72 : isSetDrop ? 0.58 : 0.42) * beamLaunchMult;
            ctx.fillStyle = lootBaseGrad;
            ctx.beginPath();
            ctx.arc(0, 0, glowR, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            ctx.restore();
          }

          // Landing impact shockwave ring for high-rarity drops (260..460ms)
          if (
            !reduceMotion &&
            (isHighDrop || isSetDrop) &&
            spawnAt > 0 &&
            dropAge >= 260 &&
            dropAge <= 460
          ) {
            const ringProg = (dropAge - 260) / 200;
            const easeOut = 1 - (1 - ringProg) * (1 - ringProg);
            const ringR = (10 + easeOut * (isHighDrop ? 44 : 34)) * zoomScale;
            const ringAlpha = Math.max(0, 1 - ringProg);
            const shockCol =
              tier === 'rune'
                ? '#fb923c'
                : tier === 'mythic' || dr.equip.rarity === 'mythic'
                  ? '#f43f5e'
                  : isHighDrop
                    ? '#fbbf24'
                    : beamCol;
            ctx.save();
            if (useAdditive) ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = ringAlpha * 0.92;
            ctx.strokeStyle = shockCol;
            ctx.lineWidth = Math.max(1.6, (3.6 - ringProg * 2.1) * zoomScale);
            ctx.beginPath();
            ctx.ellipse(sx, sy + 4 * zoomScale, ringR, ringR * 0.48, 0, 0, Math.PI * 2);
            ctx.stroke();
            if (ringProg < 0.55) {
              ctx.globalAlpha = (1 - ringProg / 0.55) * 0.78;
              ctx.strokeStyle = '#fef9c3';
              ctx.lineWidth = Math.max(1.1, 1.8 * zoomScale);
              ctx.beginPath();
              ctx.ellipse(sx, sy + 4 * zoomScale, ringR * 0.72, ringR * 0.34, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();
          }

          ctx.fillStyle = 'rgba(0,0,0,0.48)';
          ctx.beginPath();
          ctx.ellipse(
            sx,
            sy + 4 * zoomScale,
            11 * shadowAirScale * zoomScale,
            5 * shadowAirScale * zoomScale,
            0,
            0,
            Math.PI * 2,
          );
          ctx.fill();

          const eqCustomImg = this.getItemIconImage(d2?.iconUrl || dr.equip.iconUrl);
          const eqSpriteKey = this.getEquipDropSpriteKey(dr.equip);
          const eqImg = eqCustomImg || this.assets.images.get(eqSpriteKey);
          const iconSz = (d2 ? 34 : 30) * zoomScale;
          if (isHighDrop || isSetDrop) {
            const sparkleImg = getDiaZeldaVfxImage('vfx_loot_sparkle');
            if (sparkleImg) {
              ctx.save();
              ctx.translate(sx, sy - 6 * zoomScale + dropY);
              if (!reduceMotion) ctx.rotate(this.elapsedSec * 1.1);
              if (useAdditive) ctx.globalCompositeOperation = 'lighter';
              ctx.globalAlpha = 0.72;
              const spSz = iconSz * 1.55;
              ctx.drawImage(sparkleImg, -spSz * 0.5, -spSz * 0.5, spSz, spSz);
              ctx.restore();
            }
          }
          if (eqImg && (eqImg.naturalWidth > 0 || eqImg.width > 0)) {
            ctx.save();
            if (d2?.item?.ethereal) ctx.globalAlpha = 0.58;
            ctx.drawImage(eqImg, sx - iconSz * 0.5, sy - iconSz * 0.74 + dropY, iconSz, iconSz);
            ctx.restore();
          } else {
            ctx.fillStyle = beamCol;
            ctx.beginPath();
            ctx.arc(sx, sy - 6 * zoomScale + dropY, 9 * zoomScale, 0, Math.PI * 2);
            ctx.fill();
          }
          const dxp = dr.x - this.playerX;
          const dyp = dr.y - this.playerY;
          const distSq = dxp * dxp + dyp * dyp;
          if (d2 || distSq < 250 * 250) {
            const rawLbl = d2
              ? this.lang === 'ko'
                ? d2.labelKo
                : d2.labelEn
              : this.lang === 'ko'
                ? dr.equip.nameKo
                : dr.equip.nameEn;
            const lbl = String(rawLbl || '').replace(/\s*\[1\]$/, '');
            const priority =
              isHighDrop || isSetDrop || tier === 'runeword'
                ? 3
                : isRareDrop || tier === 'socketed' || tier === 'crafted'
                  ? 2
                  : tier === 'magic' || tier === 'gem' || tier === 'charm'
                    ? 1
                    : 0;
            pendingLootLabels.push({ lbl, sx, sy, bob: dropY, beamCol, labelCol, priority, distSq });
          }
          continue;
        }

        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath();
        ctx.ellipse(
          sx,
          sy + 3 * zoomScale,
          7 * shadowAirScale * zoomScale,
          3.2 * shadowAirScale * zoomScale,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();

        if (dr.kind === 'hp') {
          const stSz = 30 * zoomScale;
          if (hpStamp) ctx.drawImage(hpStamp, sx - stSz * 0.5, sy - stSz * 0.65 + dropY, stSz, stSz);
          const elixirImg = getDiaUiVfxImage('icon_hp_elixir');
          const fSz = 22 * zoomScale;
          if (elixirImg) {
            ctx.drawImage(elixirImg, sx - fSz * 0.5, sy - fSz * 0.78 + dropY, fSz, fSz);
          } else {
            const flaskImg = this.assets.images.get('item-flask');
            if (flaskImg && flaskImg.width > 0 && flaskImg.height > 0) {
              const frameCount = flaskImg.width > flaskImg.height * 1.5 ? Math.max(1, Math.floor(flaskImg.width / flaskImg.height)) : 1;
              const frameSize = frameCount > 1 ? flaskImg.height : flaskImg.width;
              const frameIdx = frameCount > 1 ? Math.floor(this.elapsedSec * 5) % frameCount : 0;
              ctx.drawImage(
                flaskImg,
                frameIdx * frameSize,
                0,
                frameSize,
                flaskImg.height,
                sx - fSz * 0.5,
                sy - fSz * 0.7 + dropY,
                fSz,
                fSz,
              );
            } else {
              ctx.fillStyle = '#ef4444';
              ctx.beginPath();
              ctx.arc(sx, sy - 4 * zoomScale + dropY, 6 * zoomScale, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        } else if (dr.kind === 'gold') {
          const coinsImg = getDiaUiVfxImage('vfx_gold_coins');
          if (coinsImg) {
            const cSz = 22 * zoomScale;
            ctx.drawImage(coinsImg, sx - cSz * 0.5, sy - cSz * 0.72 + dropY, cSz, cSz);
          } else {
            const spinW = Math.max(0.32, Math.abs(Math.cos(this.elapsedSec * 5.2 + dr.x * 0.1))) * 6.5 * zoomScale;
            ctx.fillStyle = '#b45309';
            ctx.beginPath();
            ctx.ellipse(sx + 1, sy - 4 * zoomScale + dropY, spinW + 1, 7 * zoomScale, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#facc15';
            ctx.beginPath();
            ctx.ellipse(sx, sy - 4 * zoomScale + dropY, spinW, 6.2 * zoomScale, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          const xpOrbImg = getDiaUiVfxImage('vfx_xp_orb');
          if (xpOrbImg) {
            const oSz = 24 * zoomScale;
            ctx.save();
            if (useAdditive) ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.92;
            ctx.drawImage(xpOrbImg, sx - oSz * 0.5, sy - oSz * 0.68 + dropY, oSz, oSz);
            ctx.restore();
          } else {
            const stSz = 24 * zoomScale;
            if (xpStamp) ctx.drawImage(xpStamp, sx - stSz * 0.5, sy - stSz * 0.65 + dropY, stSz, stSz);
            ctx.fillStyle = '#0284c7';
            ctx.beginPath();
            ctx.arc(sx, sy - 4 * zoomScale + dropY, 5.2 * zoomScale, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#bae6fd';
            ctx.beginPath();
            ctx.arc(sx - 1.2 * zoomScale, sy - 5.4 * zoomScale + dropY, 2.3 * zoomScale, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        continue;
      }

      if (item.kind === 'mob') {
        const mob = item.ref;
        const actBossSpec = mob.__actBossSpec;
        const sx = worldToScreenX(mob.x, mob.y);
        const sy = worldToScreenY(mob.x, mob.y);
        const sz = (mob.isBoss ? 86 * (actBossSpec?.scaleMult || 1) : 48) * zoomScale;
        const anim: 'idle' | 'walk' | 'atk' =
          now < mob.atkUntil ? 'atk' : mob.isMoving ? 'walk' : 'idle';
        const vScreenX = mob.vx - mob.vy;
        const isoFacingLeft = Math.abs(vScreenX) > 2 ? vScreenX < 0 : mob.facingLeft;
        const hitFlashing = mob.hitFlashUntil > now;
        const phase = getMobAnimPhase(mob.id);
        const t = this.elapsedSec;
        const rawHopY = !reduceMotion && anim === 'walk' ? -Math.abs(Math.sin(t * 14 + phase)) * 4.5 * zoomScale : 0;
        const hopY = Number.isFinite(rawHopY) ? rawHopY : 0;
        const atkLunge = !reduceMotion && anim === 'atk' ? (isoFacingLeft ? -5 : 5) * zoomScale : 0;
        const recoilX = !reduceMotion && hitFlashing ? (isoFacingLeft ? 4 : -4) * zoomScale : 0;
        const rawScaleX = reduceMotion ? 1 : anim === 'atk' ? 1.1 : anim === 'walk' ? 1 + Math.cos(t * 28 + phase) * 0.05 : 1 - Math.sin(t * 4.2 + phase) * 0.018;
        const rawScaleY = reduceMotion ? 1 : anim === 'atk' ? 0.91 : anim === 'walk' ? 1 - Math.cos(t * 28 + phase) * 0.05 : 1 + Math.sin(t * 4.2 + phase) * 0.028;
        const mScaleX = Number.isFinite(rawScaleX) ? rawScaleX : 1;
        const mScaleY = Number.isFinite(rawScaleY) ? rawScaleY : 1;

        ctx.save();
        ctx.translate(sx + atkLunge + recoilX, sy - sz * 0.22 + hopY);
        ctx.scale(mScaleX, mScaleY);
        this.drawArenaSprite(
          ctx,
          mob.spriteId,
          0,
          0,
          sz,
          isoFacingLeft,
          hitFlashing,
          anim,
          mob.isBoss ? (actBossSpec?.accentColor || '#f43f5e') : undefined,
        );
        if (hitFlashing) {
          const impactImg = mob.isBoss
            ? getDiaUiVfxImage('vfx_hit_slash_crit') || getDiaZeldaVfxImage('vfx_crit_flash')
            : getDiaUiVfxImage('vfx_hit_spark') || getDiaZeldaVfxImage('vfx_crit_flash');
          if (impactImg) {
            ctx.save();
            if (useAdditive) ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = mob.isBoss ? 0.86 : 0.78;
            const cSz = sz * (mob.isBoss ? 1.02 : 0.88);
            ctx.drawImage(impactImg, -cSz * 0.5, -cSz * 0.62, cSz, cSz);
            ctx.restore();
          }
        }
        ctx.restore();
        if ((mob.burnTimer || 0) > 0) {
          const br = (mob.isBoss ? 38 : 22) * zoomScale;
          ctx.save();
          ctx.translate(sx, sy + 2 * zoomScale);
          ctx.scale(1, 0.46);
          const burnGlow = ctx.createRadialGradient(0, 0, br * 0.1, 0, 0, br);
          burnGlow.addColorStop(0, 'rgba(251, 146, 60, 0.44)');
          burnGlow.addColorStop(0.6, 'rgba(239, 68, 68, 0.22)');
          burnGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
          ctx.fillStyle = burnGlow;
          ctx.beginPath();
          ctx.arc(0, 0, br, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        if (mob.chillUntil > now || (mob.slowTimer || 0) > 0) {
          const cr = (mob.isBoss ? 36 : 20) * zoomScale;
          ctx.save();
          ctx.translate(sx, sy + 2 * zoomScale);
          ctx.scale(1, 0.46);
          const chillGlow = ctx.createRadialGradient(0, 0, cr * 0.1, 0, 0, cr);
          chillGlow.addColorStop(0, 'rgba(125, 211, 252, 0.42)');
          chillGlow.addColorStop(0.6, 'rgba(56, 189, 248, 0.20)');
          chillGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = chillGlow;
          ctx.beginPath();
          ctx.arc(0, 0, cr, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        if (this.config.mode !== 'siege' && !mob.isBoss && mob.hp < mob.maxHp) {
          const bw = 40 * zoomScale;
          const bh = 5 * zoomScale;
          const by = sy - sz * 0.92;
          ctx.fillStyle = 'rgba(0,0,0,0.8)';
          ctx.fillRect(sx - bw * 0.5, by, bw, bh);
          ctx.fillStyle = mob.chillUntil > now || (mob.slowTimer || 0) > 0 ? '#38bdf8' : '#ef4444';
          ctx.fillRect(sx - bw * 0.5, by, bw * Math.max(0, mob.hp / mob.maxHp), bh);
        }
        continue;
      }

      if (item.kind === 'comp') {
        const comp = item.ref;
        const sx = worldToScreenX(comp.x, comp.y);
        const sy = worldToScreenY(comp.x, comp.y);
        const sz = 46 * zoomScale;
        const anim: 'idle' | 'walk' | 'atk' =
          now < comp.atkUntil ? 'atk' : comp.isMoving ? 'walk' : 'idle';
        const compAuraImg = getDiaUiVfxImage('vfx_companion_aura');
        if (compAuraImg) {
          const aSz = sz * 1.02;
          ctx.save();
          if (useAdditive) ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.42;
          ctx.drawImage(compAuraImg, sx - aSz * 0.5, sy - aSz * 0.52, aSz, aSz);
          ctx.restore();
        }
        this.drawArenaSprite(
          ctx,
          comp.spriteId,
          sx,
          sy - sz * 0.22,
          sz,
          comp.facingLeft,
          false,
          anim,
          undefined,
        );
        ctx.save();
        ctx.font = `800 ${Math.round(10 * zoomScale)}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = 'rgba(0,0,0,0.9)';
        const cName = this.lang === 'ko' ? comp.nameKo : comp.nameEn;
        ctx.strokeText(cName, sx, sy - sz * 0.9);
        ctx.fillStyle = comp.color;
        ctx.fillText(cName, sx, sy - sz * 0.9);
        ctx.restore();
        continue;
      }

      // Player Hero (with Zelda-chibi 3-phase attack lunge, walk squash-stretch & slash arc)
      const psx = worldToScreenX(this.playerX, this.playerY);
      const psy = worldToScreenY(this.playerX, this.playerY);
      const psz = 56 * zoomScale;
      const pFacingDir = this.playerFacingLeft ? -1 : 1;
      const t = this.elapsedSec;
      const pHopY = !reduceMotion && playerAnim === 'walk' ? -Math.abs(Math.sin(t * 15)) * 5.2 * zoomScale : 0;
      let pLungeX = 0;
      let pScaleX = 1;
      let pScaleY = 1;
      let pLean = 0;
      if (!reduceMotion) {
        if (playerAnim === 'atk') {
          const atkFrac = Math.min(1, playerAtkElapsed / 220);
          if (atkFrac < 0.24) {
            const w = atkFrac / 0.24;
            pLungeX = -pFacingDir * 4.5 * zoomScale * w;
            pScaleX = 1 - 0.08 * w;
            pScaleY = 1 + 0.08 * w;
          } else if (atkFrac < 0.58) {
            const s = (atkFrac - 0.24) / 0.34;
            pLungeX = pFacingDir * 10 * zoomScale * Math.sin(s * Math.PI * 0.5);
            pScaleX = 1.12;
            pScaleY = 0.89;
            pLean = pFacingDir * 0.11;
          } else {
            const r = (atkFrac - 0.58) / 0.42;
            pLungeX = pFacingDir * 10 * zoomScale * (1 - r);
            pScaleX = 1 + 0.05 * (1 - r);
            pScaleY = 1 - 0.04 * (1 - r);
          }
        } else if (playerAnim === 'walk') {
          pScaleX = 1 + Math.cos(t * 30) * 0.055;
          pScaleY = 1 - Math.cos(t * 30) * 0.055;
          pLean = pFacingDir * 0.045;
        } else {
          pScaleY = 1 + Math.sin(t * 4.2) * 0.028;
          pScaleX = 1 - Math.sin(t * 4.2) * 0.018;
        }
      }

      ctx.save();
      ctx.translate(psx, psy + 3 * zoomScale);
      ctx.scale(1, 0.48);
      const footGlow = ctx.createRadialGradient(0, 0, 3 * zoomScale, 0, 0, 24 * zoomScale);
      footGlow.addColorStop(0, 'rgba(250, 204, 21, 0.24)');
      footGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = footGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 24 * zoomScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      renderDiaArenaPlayerUnderfootAura(ctx, psx, psy + 4 * zoomScale, 46 * zoomScale, now);
      this.__diaPlayerAuraDrawnThisFrame = true;
      this.__drawingPlayerSprite = true;
      ctx.save();
      ctx.translate(psx + pLungeX, psy - psz * 0.22 + pHopY);
      if (pLean) ctx.rotate(pLean);
      ctx.scale(pScaleX, pScaleY);
      try {
        this.drawArenaSprite(
          ctx,
          playerSprite,
          0,
          0,
          psz,
          this.playerFacingLeft,
          false,
          playerAnim,
          undefined,
          playerAtkElapsed,
        );
      } finally {
        ctx.restore();
        this.__drawingPlayerSprite = false;
      }
      if ((this.saveSnapshot.selectedHero || 'kadan') === 'kadan') {
        const skin = this.cachedKadanSkin;
        if (skin !== 'default') {
          ctx.save();
          ctx.translate(psx, psy + 4 * zoomScale);
          if (this.playerFacingLeft) ctx.scale(-1, 1);
          drawKadanSkinOverlay(ctx, skin, psz, now);
          ctx.restore();
        }
      }
      // Celestial Level-Up Pillar (Nano Banana 3) for 1.25s upon level increase
      const curLv = Number(this.level || 1);
      if (typeof this.__diaLastSeenLevel !== 'number') {
        this.__diaLastSeenLevel = curLv;
      } else if (curLv > this.__diaLastSeenLevel) {
        this.__diaLastSeenLevel = curLv;
        this.__diaLevelUpFxUntil = now + 1250;
      }
      if (typeof this.__diaLevelUpFxUntil === 'number' && this.__diaLevelUpFxUntil > now) {
        const pillarImg = getDiaUiVfxImage('vfx_levelup_pillar');
        if (pillarImg) {
          const frac = 1 - (this.__diaLevelUpFxUntil - now) / 1250;
          const fade = frac < 0.2 ? frac / 0.2 : Math.max(0, 1 - (frac - 0.2) / 0.8);
          const pw = psz * (1.85 + frac * 0.35);
          const ph = psz * (2.6 + frac * 0.4);
          ctx.save();
          if (useAdditive) ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = fade * 0.92;
          ctx.drawImage(pillarImg, psx - pw * 0.5, psy - ph * 0.82, pw, ph);
          ctx.restore();
        }
      }
    }

    // 2e. Upright Orbiting Starlight Wing-Blades (Bespoke Google Flow Nano Banana 3 Silver-Sapphire Rune Shield)
    if (orbitLv > 0) {
      const bladeCount = Math.min(5, 1 + Math.floor((orbitLv + 1) / 2));
      const orbitR = 68 + Math.min(22, (orbitLv - 1) * 3);
      const starShieldImg = getDiaUiVfxImage('vfx_kadan_star_shield');
      ctx.save();
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'bevel';
      for (let b = 0; b < bladeCount; b++) {
        const ang = this.orbitAngle + (b * Math.PI * 2) / bladeCount;
        const bx = this.playerX + Math.cos(ang) * orbitR;
        const by = this.playerY + Math.sin(ang) * orbitR;
        const bsx = worldToScreenX(bx, by);
        const bsy = worldToScreenY(bx, by) - 12 * zoomScale;
        ctx.save();
        if (starShieldImg) {
          const bob = Math.sin(this.elapsedSec * 6.5 + b * 2.1) * 2.2 * zoomScale;
          const sz = 36 * zoomScale;
          // Subtle starlight halo behind the hand-painted shield
          if (useAdditive) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const glow = ctx.createRadialGradient(bsx, bsy + bob, 2, bsx, bsy + bob, sz * 0.62);
            glow.addColorStop(0, 'rgba(125, 211, 252, 0.45)');
            glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(bsx, bsy + bob, sz * 0.62, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          ctx.translate(bsx, bsy + bob);
          ctx.rotate(Math.sin(this.elapsedSec * 4.2 + b) * 0.16);
          ctx.drawImage(starShieldImg, -sz * 0.5, -sz * 0.5, sz, sz);
        } else {
          const tx = (-Math.sin(ang) - Math.cos(ang)) * ISO_X;
          const ty = (-Math.sin(ang) + Math.cos(ang)) * ISO_Y;
          const screenAng = Math.atan2(ty, tx);
          if (useAdditive) ctx.globalCompositeOperation = 'lighter';
          ctx.translate(bsx, bsy);
          ctx.rotate(screenAng);
          ctx.globalAlpha = 0.28;
          ctx.fillStyle = '#38bdf8';
          this.tracePoly(ctx, BLADE_OUTER_PTS, 1.24 * zoomScale);
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#38bdf8';
          this.tracePoly(ctx, BLADE_OUTER_PTS, zoomScale);
          ctx.fill();
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 1.2 * zoomScale;
          ctx.stroke();
          ctx.fillStyle = '#fef9c3';
          this.tracePoly(ctx, BLADE_CORE_PTS, zoomScale);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();
    }

    // 2f. Lightning Chain Effects (arcing between character torsos in screen space)
    for (let i = 0; i < this.effects.length; i++) {
      const ef = this.effects[i];
      if (ef.kind !== 'lightning' || !ef.points || ef.points.length <= 1) continue;
      const alpha = Math.max(0, ef.life / ef.maxLife);
      ctx.save();
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'bevel';
      if (useAdditive) ctx.globalCompositeOperation = 'lighter';
      const liftY = 16 * zoomScale;
      const traceBolt = () => {
        ctx.beginPath();
        ctx.moveTo(
          worldToScreenX(ef.points[0].x, ef.points[0].y),
          worldToScreenY(ef.points[0].x, ef.points[0].y) - liftY,
        );
        for (let k = 1; k < ef.points.length; k++) {
          const p0x = worldToScreenX(ef.points[k - 1].x, ef.points[k - 1].y);
          const p0y = worldToScreenY(ef.points[k - 1].x, ef.points[k - 1].y) - liftY;
          const p1x = worldToScreenX(ef.points[k].x, ef.points[k].y);
          const p1y = worldToScreenY(ef.points[k].x, ef.points[k].y) - liftY;
          const jit = Math.sin(k * 7.3 + this.elapsedSec * 42) * 13 * zoomScale;
          const perp = Math.cos(k * 5.1 + this.elapsedSec * 37) * 13 * zoomScale;
          ctx.lineTo((p0x + p1x) * 0.5 + jit, (p0y + p1y) * 0.5 + perp);
          ctx.lineTo(p1x, p1y);
        }
      };
      ctx.globalAlpha = alpha * 0.48;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 7 * zoomScale;
      traceBolt();
      ctx.stroke();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#f0f9ff';
      ctx.lineWidth = 2.6 * zoomScale;
      traceBolt();
      ctx.stroke();
      ctx.restore();
    }

    // 2g. Bespoke Nano Banana 3 Projectiles (Emerald Arrow / Fireball Comet / Frost Bolt / Abyssal Chaos Orb)
    const projArrowImg = getDiaUiVfxImage('vfx_proj_arrow');
    const projFlameImg = getDiaUiVfxImage('vfx_proj_flame');
    const projLanceImg = getDiaUiVfxImage('vfx_proj_lance');
    const projAbyssImg = getDiaUiVfxImage('vfx_proj_abyss_orb');

    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      const psx = worldToScreenX(p.x, p.y);
      const psy = worldToScreenY(p.x, p.y) - 12 * zoomScale;
      if (psx < -80 || psx > w + 80 || psy < -80 || psy > h + 80) continue;
      const svx = (p.vx - p.vy) * ISO_X;
      const svy = (p.vx + p.vy) * ISO_Y;
      const ang = Math.atan2(svy, svx);
      const shape = p.shape || (p.fromEnemy ? 'boss_shard' : 'lance');
      const scale = Math.max(0.85, p.radius / 8) * zoomScale;

      ctx.save();
      ctx.translate(psx, psy);
      ctx.rotate(ang);
      ctx.imageSmoothingEnabled = true;
      if (useAdditive) ctx.globalCompositeOperation = 'lighter';

      if (shape === 'arrow') {
        if (projArrowImg) {
          const pw = 54 * scale;
          const ph = 24 * scale;
          ctx.drawImage(projArrowImg, -pw * 0.68, -ph * 0.5, pw, ph);
        } else {
          ctx.fillStyle = p.color;
          this.tracePoly(ctx, ARROW_PTS, scale);
          ctx.fill();
        }
      } else if (shape === 'flame') {
        if (projFlameImg) {
          const pw = 56 * scale;
          const ph = 28 * scale;
          ctx.drawImage(projFlameImg, -pw * 0.72, -ph * 0.5, pw, ph);
        } else {
          ctx.fillStyle = '#ea580c';
          this.tracePoly(ctx, FLAME_OUTER_PTS, scale);
          ctx.fill();
        }
      } else if (shape === 'boss_shard') {
        if (projAbyssImg) {
          ctx.rotate(this.elapsedSec * 4.2);
          const orbSz = 30 * scale;
          ctx.drawImage(projAbyssImg, -orbSz * 0.5, -orbSz * 0.5, orbSz, orbSz);
        } else {
          const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 11 * scale);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.5, p.color || '#f43f5e');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, 11 * scale, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        if (projLanceImg) {
          const pw = 52 * scale;
          const ph = 24 * scale;
          ctx.drawImage(projLanceImg, -pw * 0.68, -ph * 0.5, pw, ph);
        } else {
          ctx.fillStyle = p.color;
          this.tracePoly(ctx, LANCE_PTS, scale);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 2h. Ignis Falling Ultimate Meteors (dropping from sky onto tilted target rings)
    const meteorImg = this.assets.images.get('arena-ult-ignis_meteor');
    for (let i = 0; i < this.ultMeteors.length; i++) {
      const mt = this.ultMeteors[i];
      const t = Math.max(0, Math.min(1, mt.progress));
      const tsx = worldToScreenX(mt.targetX, mt.targetY);
      const tsy = worldToScreenY(mt.targetX, mt.targetY);
      const mx = tsx - (1 - t) * 145 * zoomScale;
      const my = tsy - (1 - t) * 290 * zoomScale;
      ctx.save();
      if (meteorImg && meteorImg.naturalWidth > 0) {
        ctx.globalAlpha = 0.78;
        const mSize = (112 + t * 24) * zoomScale;
        ctx.drawImage(meteorImg, mx - mSize * 0.72, my - mSize * 0.72, mSize, mSize);
      } else {
        ctx.fillStyle = '#7c2d12';
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 3 * zoomScale;
        ctx.beginPath();
        ctx.arc(mx, my, 15 * zoomScale, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2i. Siege Arrows & Falling Parabolic Cannonballs
    if (this.config.mode === 'siege') {
      ctx.save();
      const arrowSprite = getDiaUiVfxImage('vfx_proj_arrow');
      const flameTipSprite = getDiaUiVfxImage('vfx_proj_flame');
      for (let i = 0; i < this.siegeArrows.length; i++) {
        const a = this.siegeArrows[i];
        const asx = worldToScreenX(a.x, a.y);
        const asy = worldToScreenY(a.x, a.y) - (a.stuck ? 2 : 14) * zoomScale;
        if (asx < -80 || asx > w + 80 || asy < -80 || asy > h + 80) continue;
        const alpha = a.stuck ? Math.min(1, a.life * 1.1) : 1;
        const svx = (a.vx - a.vy) * ISO_X;
        const svy = (a.vx + a.vy) * ISO_Y;
        const sAng = Math.atan2(svy, svx);
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.translate(asx, asy);
        ctx.rotate(sAng);
        if (arrowSprite) {
          ctx.imageSmoothingEnabled = true;
          const aw = (a.stuck ? 26 : 36) * zoomScale;
          const ah = (a.stuck ? 12 : 16) * zoomScale;
          ctx.drawImage(arrowSprite, -aw * 0.55, -ah * 0.5, aw, ah);
          if (a.flaming && flameTipSprite) {
            ctx.globalCompositeOperation = 'lighter';
            const fw = 18 * zoomScale;
            ctx.drawImage(flameTipSprite, aw * 0.12, -fw * 0.5, fw, fw);
          }
        } else {
          if (!a.stuck) {
            ctx.strokeStyle = a.flaming ? 'rgba(251, 146, 60, 0.72)' : 'rgba(241, 245, 249, 0.55)';
            ctx.lineWidth = (a.flaming ? 2.4 : 1.5) * zoomScale;
            ctx.beginPath();
            ctx.moveTo(-36 * zoomScale, 0);
            ctx.lineTo(-10 * zoomScale, 0);
            ctx.stroke();
          }
          ctx.strokeStyle = '#d6b384';
          ctx.lineWidth = 2 * zoomScale;
          ctx.beginPath();
          ctx.moveTo(-12 * zoomScale, 0);
          ctx.lineTo(10 * zoomScale, 0);
          ctx.stroke();
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 1.6 * zoomScale;
          ctx.beginPath();
          ctx.moveTo(-12 * zoomScale, 0);
          ctx.lineTo(-16 * zoomScale, -3.5 * zoomScale);
          ctx.moveTo(-12 * zoomScale, 0);
          ctx.lineTo(-16 * zoomScale, 3.5 * zoomScale);
          ctx.stroke();
          ctx.fillStyle = a.flaming ? '#fde047' : '#e2e8f0';
          ctx.beginPath();
          ctx.moveTo(13 * zoomScale, 0);
          ctx.lineTo(7 * zoomScale, -3 * zoomScale);
          ctx.lineTo(7 * zoomScale, 3 * zoomScale);
          ctx.closePath();
          ctx.fill();
          if (a.flaming) {
            ctx.fillStyle = 'rgba(249, 115, 22, 0.8)';
            ctx.beginPath();
            const flamePulse = reduceMotion ? 0 : Math.sin(now * 0.04 + i) * 1.2;
            ctx.arc(10 * zoomScale, 0, (4.2 + flamePulse) * zoomScale, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      const flameOrbImg = getDiaUiVfxImage('vfx_proj_flame');
      for (let i = 0; i < this.siegeCannonballs.length; i++) {
        const cb = this.siegeCannonballs[i];
        const t = Math.max(0, Math.min(1, cb.progress));
        const stx = worldToScreenX(cb.startX, cb.startY);
        const sty = worldToScreenY(cb.startX, cb.startY);
        const ttx = worldToScreenX(cb.targetX, cb.targetY);
        const tty = worldToScreenY(cb.targetX, cb.targetY);
        const arcLift = Math.sin(t * Math.PI) * 140 * zoomScale + (1 - t) * 180 * zoomScale;
        const cx = stx + (ttx - stx) * t;
        const cy = sty + (tty - sty) * t - arcLift;

        ctx.save();
        if (flameOrbImg) {
          const dx = ttx - stx;
          const dy = tty - sty + 110 * zoomScale;
          ctx.translate(cx, cy);
          ctx.rotate(Math.atan2(dy, dx));
          ctx.imageSmoothingEnabled = true;
          const sz = 44 * zoomScale;
          ctx.drawImage(flameOrbImg, -sz * 0.55, -sz * 0.5, sz * 1.1, sz);
        } else {
          ctx.strokeStyle = 'rgba(251, 146, 60, 0.78)';
          ctx.lineWidth = 6 * zoomScale;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx - (ttx - stx) * 0.1, cy - 28 * zoomScale);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(cx, cy, 11 * zoomScale, 0, Math.PI * 2);
          ctx.fillStyle = '#1c1917';
          ctx.fill();
          ctx.strokeStyle = '#f97316';
          ctx.lineWidth = 2 * zoomScale;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(cx - 3.5 * zoomScale, cy - 3.5 * zoomScale, 3 * zoomScale, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();
    }

    // 2i-b. Priority-Sorted, Non-Overlapping & Boss-Safe Ground Loot Labels
    if (pendingLootLabels.length > 0) {
      pendingLootLabels.sort((a, b) => b.priority - a.priority || a.distSq - b.distSq);
      const isCompactMobile = w < 540;
      const maxTags = isCompactMobile ? (activeBossScreenBox ? 4 : 6) : 11;
      const placedRects: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
      ctx.save();
      ctx.font = `800 ${Math.round(10 * zoomScale)}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      const bh = 16 * zoomScale;
      let drawnCount = 0;

      for (let li = 0; li < pendingLootLabels.length && drawnCount < maxTags; li++) {
        const it = pendingLootLabels[li];
        // Suppress low-tier potion/white clutter during intense mobile Boss fights so Boss sprite stays unobstructed
        if (isCompactMobile && activeBossScreenBox && it.priority === 0) continue;
        const tw = ctx.measureText(it.lbl).width + 12;
        const baseY = it.sy - 38 * zoomScale + it.bob;
        const inMidSideControls = isCompactMobile && baseY > h * 0.34 && baseY < h * 0.66;
        const sideMargin = inMidSideControls ? 68 : 8;
        const minX = sideMargin + tw * 0.5;
        const maxX = Math.max(minX, w - sideMargin - tw * 0.5);
        const clampedX = Math.max(minX, Math.min(maxX, it.sx));

        let finalY = baseY;
        let ok = false;
        const overlaps = (r1: { x1: number; y1: number; x2: number; y2: number }, r2: { x1: number; y1: number; x2: number; y2: number }) =>
          r1.x1 < r2.x2 + 2 && r1.x2 + 2 > r2.x1 && r1.y1 < r2.y2 + 2 && r1.y2 + 2 > r2.y1;

        for (let step = 0; step < 5; step++) {
          const candY = baseY - step * (bh + 3);
          if (candY < (isCompactMobile ? 126 : 86)) break;
          const rect = { x1: clampedX - tw * 0.5, y1: candY, x2: clampedX + tw * 0.5, y2: candY + bh };
          let hit = false;
          for (let pi = 0; pi < placedRects.length; pi++) {
            if (overlaps(rect, placedRects[pi])) {
              hit = true;
              break;
            }
          }
          if (!hit && activeBossScreenBox && it.priority < 3 && overlaps(rect, activeBossScreenBox)) {
            hit = true;
          }
          if (!hit) {
            finalY = candY;
            ok = true;
            placedRects.push(rect);
            break;
          }
        }
        if (!ok && it.priority < 3) continue;
        if (!ok) {
          placedRects.push({ x1: clampedX - tw * 0.5, y1: finalY, x2: clampedX + tw * 0.5, y2: finalY + bh });
        }

        ctx.fillStyle = 'rgba(8, 11, 20, 0.90)';
        ctx.fillRect(clampedX - tw / 2, finalY, tw, bh);
        ctx.strokeStyle = it.beamCol;
        ctx.lineWidth = 1;
        ctx.strokeRect(clampedX - tw / 2, finalY, tw, bh);
        ctx.fillStyle = it.labelCol;
        ctx.fillText(it.lbl, clampedX, finalY + 11 * zoomScale);
        drawnCount++;
      }
      ctx.restore();
    }

    // 2j. Upright Countdown Labels for Wind Song & Quake Slam Zones
    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i];
      if (z.kind !== 'wind_song' && z.kind !== 'quake_slam') continue;
      const fade = Math.min(1, z.life / 0.35);
      const sx = worldToScreenX(z.x, z.y);
      const sy = worldToScreenY(z.x, z.y) - 20 * zoomScale;
      ctx.save();
      ctx.globalAlpha = 0.88 * fade;
      ctx.font = `900 ${Math.round(11 * zoomScale)}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.82)';
      const label =
        z.kind === 'wind_song'
          ? `+HP ${z.life.toFixed(1)}s`
          : `SLOW ${z.life.toFixed(1)}s`;
      ctx.strokeText(label, sx, sy);
      ctx.fillStyle = z.kind === 'wind_song' ? '#bbf7d0' : '#fde68a';
      ctx.fillText(label, sx, sy);
      ctx.restore();
    }

    // 2k. Velocity-Aligned Luminous Spark Streaks
    if (this.particles.length > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      if (useAdditive) ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.particles.length; i++) {
        const pt = this.particles[i];
        const sx = worldToScreenX(pt.x, pt.y);
        const sy = worldToScreenY(pt.x, pt.y) - 12 * zoomScale;
        if (sx < -48 || sx > w + 48 || sy < -48 || sy > h + 48) continue;
        const lifeRatio = Math.max(0, Math.min(1, pt.life / Math.max(0.001, pt.maxLife)));
        const svx = (pt.vx - pt.vy) * ISO_X;
        const svy = (pt.vx + pt.vy) * ISO_Y;
        const spd = Math.hypot(svx, svy);
        if (!reduceMotion && spd > 6) {
          const invSpd = 1 / spd;
          const nx = svx * invSpd;
          const ny = svy * invSpd;
          const tailLen = Math.min(28 * zoomScale, Math.max(4.5 * zoomScale, spd * 0.068 * lifeRatio));
          const x0 = sx - nx * tailLen;
          const y0 = sy - ny * tailLen;
          const x1 = sx + nx * tailLen * 0.2;
          const y1 = sy + ny * tailLen * 0.2;

          ctx.globalAlpha = lifeRatio * 0.86;
          ctx.strokeStyle = pt.color;
          ctx.lineWidth = Math.max(1.5, pt.size * (0.62 + 0.58 * lifeRatio) * zoomScale);
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();

          if (useAdditive) {
            ctx.globalAlpha = lifeRatio * 0.94;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = Math.max(0.95, pt.size * 0.34 * zoomScale);
            ctx.beginPath();
            ctx.moveTo(sx - nx * tailLen * 0.45, sy - ny * tailLen * 0.45);
            ctx.lineTo(x1, y1);
            ctx.stroke();
          }
        } else {
          ctx.globalAlpha = lifeRatio;
          ctx.fillStyle = pt.color;
          const r = Math.max(1.2, pt.size * (0.45 + 0.45 * lifeRatio) * zoomScale);
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 2k-b. Dynamic Additive Light Pools, Biome Parallax Motes, Cinematic Boss Vignette & Hit/Crit Edge Flashes
    {
      const lastMoodNow = Number((this as any).__diaLastMoodRenderNow) || now;
      const moodDt = Math.min(0.1, Math.max(0.004, (now - lastMoodNow) * 0.001));
      (this as any).__diaLastMoodRenderNow = now;
      let hasActiveBoss = false;

      // 1) Dynamic Additive Light Pools (cached getGlowStamp blits — zero per-frame gradients!)
      if (useAdditive) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Warm amber player lantern aura
        const playerGlow = this.getGlowStamp('#fbbf24', 0.24);
        if (playerGlow) {
          const pPulse = reduceMotion ? 1 : 0.94 + Math.sin(this.elapsedSec * 4.4) * 0.06;
          const psx = worldToScreenX(this.playerX, this.playerY);
          const psy = worldToScreenY(this.playerX, this.playerY);
          const prx = 86 * zoomScale * pPulse;
          const pry = 46 * zoomScale * pPulse;
          ctx.globalAlpha = 0.85;
          ctx.drawImage(playerGlow, psx - prx, psy - pry, prx * 2, pry * 2);
        }

        // Elemental pools under up to 10 active meteors & projectiles
        let lightPoolCount = 0;
        if (Array.isArray(this.ultMeteors)) {
          const meteorGlow = this.getGlowStamp('#f97316', 0.34);
          if (meteorGlow) {
            for (let i = 0; i < this.ultMeteors.length && lightPoolCount < 4; i++) {
              const mt = this.ultMeteors[i];
              const msx = worldToScreenX(mt.targetX, mt.targetY);
              const msy = worldToScreenY(mt.targetX, mt.targetY);
              if (msx < -120 || msx > w + 120 || msy < -120 || msy > h + 120) continue;
              const prog = Math.max(0.2, Math.min(1, Number(mt.progress) || 0.5));
              const mrx = (44 + prog * 48) * zoomScale;
              const mry = mrx * 0.52;
              ctx.globalAlpha = 0.45 + prog * 0.45;
              ctx.drawImage(meteorGlow, msx - mrx, msy - mry, mrx * 2, mry * 2);
              lightPoolCount++;
            }
          }
        }
        if (Array.isArray(this.projectiles)) {
          for (let i = 0; i < this.projectiles.length && lightPoolCount < 10; i++) {
            const p = this.projectiles[i];
            const psx = worldToScreenX(p.x, p.y);
            const psy = worldToScreenY(p.x, p.y);
            if (psx < -80 || psx > w + 80 || psy < -80 || psy > h + 80) continue;
            const elemHex = p.fromEnemy
              ? '#f43f5e'
              : p.shape === 'flame'
                ? '#f97316'
                : p.shape === 'arrow'
                  ? '#4ade80'
                  : resolveArenaHexColor(p.color, '#38bdf8');
            const pStamp = this.getGlowStamp(elemHex, 0.24);
            if (pStamp) {
              const rx = Math.max(30, (Number(p.radius) || 8) * 4.4) * zoomScale;
              const ry = rx * 0.52;
              ctx.globalAlpha = 0.72;
              ctx.drawImage(pStamp, psx - rx, psy - ry, rx * 2, ry * 2);
              lightPoolCount++;
            }
          }
        }

        // Pulsing ominous crimson/violet ground light under active bosses
        for (let i = 0; i < this.mobs.length; i++) {
          const mob = this.mobs[i];
          if (!mob.isBoss || mob.hp <= 0) continue;
          hasActiveBoss = true;
          const bsx = worldToScreenX(mob.x, mob.y);
          const bsy = worldToScreenY(mob.x, mob.y);
          if (bsx < -220 || bsx > w + 220 || bsy < -220 || bsy > h + 220) continue;
          const scaleMult = mob.__actBossSpec?.scaleMult || 1;
          const bPulse = reduceMotion ? 1 : 0.9 + Math.sin(this.elapsedSec * 3.4) * 0.12;
          const bossHex = resolveArenaHexColor(mob.__actBossSpec?.accentColor, '#e11d48');
          const bossGlow = this.getGlowStamp(bossHex, 0.34);
          const violetGlow = this.getGlowStamp('#9333ea', 0.24);
          const brx = 148 * scaleMult * zoomScale * bPulse;
          const bry = 76 * scaleMult * zoomScale * bPulse;
          if (violetGlow) {
            ctx.globalAlpha = 0.62;
            ctx.drawImage(violetGlow, bsx - brx * 1.15, bsy - bry * 1.15, brx * 2.3, bry * 2.3);
          }
          if (bossGlow) {
            ctx.globalAlpha = 0.85;
            ctx.drawImage(bossGlow, bsx - brx, bsy - bry, brx * 2, bry * 2);
          }
        }

        ctx.restore();
      } else {
        for (let i = 0; i < this.mobs.length; i++) {
          if (this.mobs[i].isBoss && this.mobs[i].hp > 0) {
            hasActiveBoss = true;
            break;
          }
        }
      }

      // 2) Biome Ambient Floating Particles (deterministic zero-allocation parallax motes)
      if (!reduceMotion) {
        const biomeKind = classifyArenaBiomeAtmosphere(theme.floorTextureKey, this.config.mode);
        const moteCount = this.perfTier === 'low' ? 12 : w < 540 ? 26 : 34;
        const tSec = this.elapsedSec;
        const camParX = -(camBaseX - camBaseY) * ISO_X * 0.35;
        const camParY = -(camBaseX + camBaseY) * ISO_Y * 0.35;
        const spanW = w + 48;
        const spanH = h + 48;
        ctx.save();
        if (useAdditive && (biomeKind === 'ember' || biomeKind === 'firefly')) {
          ctx.globalCompositeOperation = 'lighter';
        }
        for (let i = 0; i < moteCount; i++) {
          const depth = 0.65 + (i % 3) * 0.22;
          const seedA = i * 167.31 + 19.7;
          const seedB = i * 113.17 + 43.1;
          let mx: number;
          let my: number;
          let r: number;
          let alpha: number;
          let col: string;

          if (biomeKind === 'ember') {
            mx = camParX * depth + seedA + Math.sin(tSec * (1.2 + (i % 4) * 0.35) + i) * 22 + tSec * (8 * depth);
            my = camParY * depth + seedB - tSec * (26 + (i % 4) * 11) * depth;
            r = (1.3 + (i % 3) * 0.75) * Math.min(1.2, zoomScale);
            const flicker = 0.45 + 0.55 * Math.abs(Math.sin(tSec * 4.2 + i * 2.1));
            alpha = flicker * 0.78;
            col = i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#fb923c' : '#f97316';
          } else if (biomeKind === 'firefly') {
            mx = camParX * depth + seedA + Math.sin(tSec * (0.7 + (i % 3) * 0.25) + i * 1.3) * 34;
            my = camParY * depth + seedB + Math.cos(tSec * (0.55 + (i % 4) * 0.2) + i * 1.9) * 24;
            r = (1.6 + (i % 3) * 0.65) * Math.min(1.2, zoomScale);
            const pulse = 0.22 + 0.78 * Math.pow(0.5 + 0.5 * Math.sin(tSec * 2.1 + i * 1.7), 2);
            alpha = pulse * 0.82;
            col = i % 2 === 0 ? '#fde047' : '#86efac';
          } else if (biomeKind === 'snow') {
            mx = camParX * depth + seedA + Math.sin(tSec * 1.1 + i * 0.8) * 18 + tSec * 12 * depth;
            my = camParY * depth + seedB + tSec * (22 + (i % 3) * 10) * depth;
            r = (1.25 + (i % 3) * 0.6) * Math.min(1.15, zoomScale);
            alpha = 0.35 + (i % 3) * 0.16;
            col = i % 2 === 0 ? '#e0f2fe' : '#bae6fd';
          } else {
            // Arcane dust / cathedral ash
            mx = camParX * depth + seedA + Math.sin(tSec * 0.65 + i * 1.4) * 20 + tSec * 6 * depth;
            my = camParY * depth + seedB - tSec * (9 + (i % 3) * 5) * depth;
            r = (1.2 + (i % 3) * 0.55) * Math.min(1.15, zoomScale);
            alpha = 0.26 + 0.28 * Math.abs(Math.sin(tSec * 1.6 + i * 1.3));
            col = i % 3 === 0 ? resolveArenaHexColor(theme.accent, '#cbd5e1') : '#e2e8f0';
          }

          const sx = (((mx % spanW) + spanW) % spanW) - 24;
          const sy = (((my % spanH) + spanH) % spanH) - 24;
          ctx.globalAlpha = alpha;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.fill();
          if (useAdditive && (biomeKind === 'ember' || biomeKind === 'firefly') && r >= 1.7) {
            ctx.globalAlpha = alpha * 0.28;
            ctx.beginPath();
            ctx.arc(sx, sy, r * 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // 3) Cached Cinematic Dark Vignette + Smooth Boss Mood Shift
      const baseVig = getArenaOverlayVignette('base');
      if (baseVig) {
        ctx.save();
        ctx.globalAlpha = this.perfTier === 'low' ? 0.46 : 0.74;
        ctx.drawImage(baseVig, 0, 0, w, h);
        ctx.restore();
      }

      const curBossMood = Number((this as any).__diaBossMoodAlpha) || 0;
      const targetBossMood = hasActiveBoss ? 1 : 0;
      const nextBossMood = curBossMood + (targetBossMood - curBossMood) * Math.min(1, moodDt * 3.2);
      (this as any).__diaBossMoodAlpha = nextBossMood < 0.002 && targetBossMood === 0 ? 0 : nextBossMood;
      if (nextBossMood > 0.01) {
        const bossVig = getArenaOverlayVignette('boss');
        if (bossVig) {
          ctx.save();
          ctx.globalAlpha = Math.min(0.26, nextBossMood * 0.26);
          ctx.drawImage(bossVig, 0, 0, w, h);
          ctx.restore();
        }
      }

      // 4) Damage & Crit Screen Edge Feedback (from Track 1 shared runtime contract)
      if (!reduceMotion) {
        const dmgFlash = Math.max(0, Math.min(1, Number((this as any).__diaDamageFlash) || 0));
        if (dmgFlash > 0.01) {
          const dmgVig = getArenaOverlayVignette('damage');
          if (dmgVig) {
            ctx.save();
            ctx.globalAlpha = Math.min(0.58, dmgFlash * 0.58);
            ctx.drawImage(dmgVig, 0, 0, w, h);
            ctx.restore();
          }
        }
        const critFlash = Math.max(0, Math.min(1, Number((this as any).__diaCritFlash) || 0));
        if (critFlash > 0.01 && useAdditive) {
          const critVig = getArenaOverlayVignette('crit');
          if (critVig) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = Math.min(0.14, critFlash * 0.14);
            ctx.drawImage(critVig, 0, 0, w, h);
            ctx.restore();
          }
        }
      }
    }

    // 2l. Elastic Impact Floating Damage & Loot Typography (fan-out anti-clump + crit priority pass)
    if (this.floatingNums.length > 0) {
      const compactMobile = w < 540;
      const numScale = compactMobile ? 0.84 : 1.0;
      const maxDraw = compactMobile ? 16 : 28;
      const startIdx = Math.max(0, this.floatingNums.length - maxDraw);
      const placedCallouts: Array<{ l: number; r: number; t: number; b: number }> = [];
      const placedNumeric: Array<{ l: number; r: number; t: number; b: number }> = [];
      ctx.save();
      // Pass 0 = normal hits first, Pass 1 = crits on top so crits always stand out crystal-clear
      for (let pass = 0; pass < 2; pass++) {
        const wantCrit = pass === 1;
        for (let i = startIdx; i < this.floatingNums.length; i++) {
          const f = this.floatingNums[i];
          if (Boolean(f.isCrit) !== wantCrit) continue;
          if (f.__diaMaxLife === undefined) {
            f.__diaMaxLife = Math.max(0.35, Number(f.life) || 0.78);
            this.__diaFloatSeq = ((this.__diaFloatSeq || 0) + 1) | 0;
            f.__diaSeq = this.__diaFloatSeq;
          }
          const ageSec = Math.max(0, f.__diaMaxLife - f.life);
          const isCallout = /[A-Za-z가-힣\[]/.test(f.text);

          // Deterministic radial/horizontal fan-out for dense siege damage numbers
          let fanX = 0;
          let fanY = 0;
          if (!isCallout) {
            const seq: number = f.__diaSeq || i;
            const slot = seq % 7; // 0..6 -> -1..+1
            const fanDir = (slot - 3) / 3;
            const spreadRamp = reduceMotion ? 0.7 : Math.min(1, 0.32 + ageSec * 3.8);
            fanX = fanDir * (f.isCrit ? 22 : 18) * zoomScale * spreadRamp;
            fanY = ((seq % 3) - 1) * 6.5 * zoomScale - (f.isCrit ? 9 * zoomScale : 0);
          }

          // Parabolic arc deceleration lift
          const arcProg = Math.min(1, ageSec / 0.34);
          const arcLift = reduceMotion
            ? 0
            : Math.sin(arcProg * Math.PI * 0.5) * (f.isCrit ? 15 : 8.5) * zoomScale;

          const fx = Math.round(worldToScreenX(f.x, f.y) + fanX);
          let fy = Math.round(worldToScreenY(f.x, f.y) - 24 * zoomScale - arcLift + fanY);
          if (fx < -120 || fx > w + 120 || fy < -60 || fy > h + 60) continue;

          // Crisp elastic pop-in overshoot in first 120-145ms
          let popScale = f.isCrit ? 1.04 : 0.96;
          if (!reduceMotion && !isCallout) {
            if (ageSec < 0.06) {
              const tIn = ageSec / 0.06;
              const easeOut = 1 - (1 - tIn) * (1 - tIn);
              popScale = f.isCrit
                ? 0.68 + (1.44 - 0.68) * easeOut
                : 0.8 + (1.18 - 0.8) * easeOut;
            } else if (ageSec < 0.14) {
              const tSettle = (ageSec - 0.06) / 0.08;
              const easeOut = 1 - (1 - tSettle) * (1 - tSettle);
              popScale = f.isCrit
                ? 1.44 + (1.04 - 1.44) * easeOut
                : 1.18 + (0.96 - 1.18) * easeOut;
            }
          } else if (isCallout && f.isCrit && ageSec < 0.12 && !reduceMotion) {
            const tIn = ageSec / 0.12;
            popScale = 1.16 - 0.12 * tIn;
          } else if (isCallout) {
            popScale = 1.0;
          }

          let sc = zoomScale * numScale * popScale;
          ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.65));
          const stamp = this.getFloatingTextSprite(ctx, f.text, f.color, Boolean(f.isCrit));
          if (stamp) {
            const maxBannerW = Math.max(120, w - (compactMobile ? 132 : 64));
            if (stamp.w * sc > maxBannerW) {
              sc = maxBannerW / Math.max(1, stamp.w);
            }
            const drawW = stamp.w * sc;
            const drawH = stamp.h * sc;
            const sidePad = compactMobile && drawW > 120 ? 64 : 10;
            const clampedFx = Math.max(drawW * 0.5 + sidePad, Math.min(w - drawW * 0.5 - sidePad, fx));
            if (isCallout) {
              const boxL = clampedFx - drawW * 0.5;
              const boxR = clampedFx + drawW * 0.5;
              for (let attempt = 0; attempt < 4; attempt++) {
                const boxT = fy - drawH * 0.5;
                const boxB = fy + drawH * 0.5;
                const overlaps = placedCallouts.some(
                  (b) => boxL < b.r + 4 && boxR > b.l - 4 && boxT < b.b + 2 && boxB > b.t - 2,
                );
                if (!overlaps) break;
                fy -= Math.round(drawH + 3);
              }
              placedCallouts.push({
                l: boxL,
                r: boxR,
                t: fy - drawH * 0.5,
                b: fy + drawH * 0.5,
              });
            } else {
              // Lightweight de-clump pass for numeric hits so dense siege bursts stay crisp
              const boxL = clampedFx - drawW * 0.42;
              const boxR = clampedFx + drawW * 0.42;
              for (let attempt = 0; attempt < 3; attempt++) {
                const boxT = fy - drawH * 0.4;
                const boxB = fy + drawH * 0.4;
                const overlaps = placedNumeric.some(
                  (b) => boxL < b.r && boxR > b.l && boxT < b.b && boxB > b.t,
                );
                if (!overlaps) break;
                fy -= Math.round(drawH * 0.72);
              }
              placedNumeric.push({
                l: boxL,
                r: boxR,
                t: fy - drawH * 0.4,
                b: fy + drawH * 0.4,
              });
            }
            ctx.drawImage(
              stamp.canvas,
              clampedFx - drawW * 0.5,
              fy - drawH * 0.5,
              drawW,
              drawH,
            );
          } else {
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineJoin = 'round';
            ctx.font = f.isCrit
              ? `900 ${Math.round(17 * sc)}px ui-monospace, monospace`
              : `800 ${Math.round(13 * sc)}px ui-monospace, monospace`;
            ctx.lineWidth = (f.isCrit ? 4.0 : 3.0) * sc;
            ctx.strokeStyle = 'rgba(6, 10, 18, 0.94)';
            ctx.strokeText(f.text, fx, fy);
            ctx.fillStyle = f.color;
            ctx.fillText(f.text, fx, fy);
          }
        }
      }
      ctx.restore();
    }

    ctx.restore();
  };
}
