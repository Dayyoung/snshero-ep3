export type DiaTileKind =
  | 'grass'
  | 'stone'
  | 'desert'
  | 'magma'
  | 'snow'
  | 'swamp'
  | 'road'
  | 'wood'
  | 'carpet'
  | 'water0'
  | 'water1';

export interface DiaAssetBank {
  heroKadan: HTMLImageElement;
  heroCelia: HTMLImageElement;
  heroIgnis: HTMLImageElement;
  heroGrimli: HTMLImageElement;
  monsters: HTMLImageElement;
  props: HTMLImageElement;
  tilesAtlas: HTMLImageElement;
  diamonds: Record<DiaTileKind, HTMLCanvasElement | null>;
  ready: boolean;
}

const DIAMOND_W = 128;
const DIAMOND_H = 64;

function loadImage(src: string, onLoad?: () => void): HTMLImageElement {
  const img = new Image();
  img.decoding = 'async';
  if (onLoad) {
    img.addEventListener('load', onLoad, { once: true });
  }
  img.src = src;
  return img;
}

function makeDiamondTile(
  drawFill: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  borderColor = 'rgba(0, 0, 0, 0.22)',
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = DIAMOND_W;
  canvas.height = DIAMOND_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const hw = DIAMOND_W / 2;
  const hh = DIAMOND_H / 2;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(hw, 0);
  ctx.lineTo(DIAMOND_W, hh);
  ctx.lineTo(hw, DIAMOND_H);
  ctx.lineTo(0, hh);
  ctx.closePath();
  ctx.clip();

  drawFill(ctx, DIAMOND_W, DIAMOND_H);

  // Subtle top-left bevel highlight & bottom-right dark fantasy edge
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.06)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(1, hh);
  ctx.lineTo(hw, 1);
  ctx.lineTo(DIAMOND_W - 1, hh);
  ctx.stroke();

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(hw, 0.5);
  ctx.lineTo(DIAMOND_W - 0.5, hh);
  ctx.lineTo(hw, DIAMOND_H - 0.5);
  ctx.lineTo(0.5, hh);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  return canvas;
}

function bakeDiamondsFromAtlas(atlas: HTMLImageElement, target: Record<DiaTileKind, HTMLCanvasElement | null>): void {
  const hasAtlas = atlas.complete && atlas.naturalWidth >= 512 && atlas.naturalHeight >= 512;
  const halfSrcW = hasAtlas ? Math.floor(atlas.naturalWidth / 2) : 512;
  const halfSrcH = hasAtlas ? Math.floor(atlas.naturalHeight / 2) : 512;

  const drawQuad = (
    ctx: CanvasRenderingContext2D,
    qx: number,
    qy: number,
    tint?: string,
    fallbackColor = '#2a3324',
  ) => {
    if (hasAtlas) {
      ctx.drawImage(atlas, qx * halfSrcW, qy * halfSrcH, halfSrcW, halfSrcH, 0, 0, DIAMOND_W, DIAMOND_H);
    } else {
      ctx.fillStyle = fallbackColor;
      ctx.fillRect(0, 0, DIAMOND_W, DIAMOND_H);
    }
    if (tint) {
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, DIAMOND_W, DIAMOND_H);
    }
  };

  // (0,0) Blood Moor dark grass/mud
  target.grass = makeDiamondTile((ctx) => drawQuad(ctx, 0, 0, 'rgba(10, 14, 8, 0.14)', '#2a3422'));
  // (1,0) Catacomb cracked stone
  target.stone = makeDiamondTile((ctx) => drawQuad(ctx, 1, 0, 'rgba(12, 10, 14, 0.12)', '#33302e'));
  // (0,1) Lut Gholein desert sandstone
  target.desert = makeDiamondTile((ctx) => drawQuad(ctx, 0, 1, 'rgba(20, 12, 4, 0.10)', '#6b5336'));
  // (1,1) Chaos Sanctuary obsidian magma
  target.magma = makeDiamondTile((ctx) => drawQuad(ctx, 1, 1, 'rgba(24, 6, 4, 0.10)', '#2b1614'));

  // Biome variations derived cleanly from the Nano Banana atlas
  target.snow = makeDiamondTile((ctx) => drawQuad(ctx, 0, 0, 'rgba(195, 218, 240, 0.62)', '#9cb4c9'));
  target.swamp = makeDiamondTile((ctx) => drawQuad(ctx, 0, 0, 'rgba(18, 36, 26, 0.48)', '#1d2b22'));
  target.road = makeDiamondTile((ctx) => drawQuad(ctx, 1, 0, 'rgba(84, 66, 46, 0.34)', '#4d4134'));

  // Warm dark oak floorboards for Tavern interior
  target.wood = makeDiamondTile((ctx, w, h) => {
    drawQuad(ctx, 0, 1, 'rgba(42, 22, 10, 0.68)', '#3c2516');
    ctx.strokeStyle = 'rgba(18, 8, 4, 0.45)';
    ctx.lineWidth = 1.5;
    for (let i = -h; i < w + h; i += 14) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i - h * 0.5, h);
      ctx.stroke();
    }
  });

  // Crimson-gold rug/marble for Library / Royal halls
  target.carpet = makeDiamondTile((ctx) => drawQuad(ctx, 1, 0, 'rgba(115, 24, 28, 0.58)', '#591b1f'));

  // Animated dark-fantasy ocean water (2 frames)
  const makeWater = (phase: number) =>
    makeDiamondTile((ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, phase === 0 ? '#10253a' : '#132b42');
      grad.addColorStop(0.5, phase === 0 ? '#163552' : '#193b5a');
      grad.addColorStop(1, '#0d1e30');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = phase === 0 ? 'rgba(147, 197, 253, 0.16)' : 'rgba(186, 230, 253, 0.22)';
      ctx.lineWidth = 1.5;
      const offset = phase * 10;
      ctx.beginPath();
      ctx.moveTo(28 + offset, 26);
      ctx.quadraticCurveTo(54 + offset, 21, 82 + offset, 27);
      ctx.moveTo(36 - offset * 0.5, 42);
      ctx.quadraticCurveTo(64 - offset * 0.5, 38, 92 - offset * 0.5, 43);
      ctx.stroke();
    }, 'rgba(8, 22, 36, 0.28)');

  target.water0 = makeWater(0);
  target.water1 = makeWater(1);
}

let cachedBank: DiaAssetBank | null = null;

export function getDiaAssets(): DiaAssetBank {
  if (cachedBank) return cachedBank;

  const diamonds: Record<DiaTileKind, HTMLCanvasElement | null> = {
    grass: null,
    stone: null,
    desert: null,
    magma: null,
    snow: null,
    swamp: null,
    road: null,
    wood: null,
    carpet: null,
    water0: null,
    water1: null,
  };

  const bank: DiaAssetBank = {
    heroKadan: loadImage('/dia-assets/hero_kadan_8dir.webp'),
    heroCelia: loadImage('/dia-assets/hero_celia_8dir.webp'),
    heroIgnis: loadImage('/dia-assets/hero_ignis_8dir.webp'),
    heroGrimli: loadImage('/dia-assets/hero_grimli_8dir.webp'),
    monsters: loadImage('/dia-assets/monsters_iso.webp'),
    props: loadImage('/dia-assets/props_iso.webp'),
    tilesAtlas: loadImage('/dia-assets/tiles_atlas.webp', () => {
      bakeDiamondsFromAtlas(bank.tilesAtlas, bank.diamonds);
      bank.ready = true;
    }),
    diamonds,
    ready: false,
  };

  // Bake immediate fallback diamonds so first frame before image decode still looks cohesive
  bakeDiamondsFromAtlas(bank.tilesAtlas, bank.diamonds);
  cachedBank = bank;
  return bank;
}

/**
 * Maps a screen-space movement vector (svx, svy) to our 8-directional sprite sheet cell index:
 * Row 0: 0=S, 1=SW, 2=W, 3=NW
 * Row 1: 4=N, 5=NE, 6=E, 7=SE
 */
export function dir8FromScreenDelta(svx: number, svy: number, fallbackDir = 0): number {
  if (Math.hypot(svx, svy) < 0.001) return fallbackDir;
  // atan2: 0 = E, +pi/2 = S, +-pi = W, -pi/2 = N
  const angle = Math.atan2(svy, svx);
  // Normalize so S (+pi/2) = 0, moving clockwise: S(0), SW(1), W(2), NW(3), N(4), NE(5), E(6), SE(7)
  let deg = (angle * 180) / Math.PI - 90;
  while (deg < 0) deg += 360;
  const octant = Math.round(deg / 45) % 8;
  return octant;
}

export function dir8FromOrientation(orientation: string | undefined): number {
  switch (orientation) {
    case 'down':
      return 0; // S
    case 'left':
      return 2; // W
    case 'up':
      return 4; // N
    case 'right':
      return 6; // E
    default:
      return 0;
  }
}

export function pickMonsterCell(spriteName?: string, name?: string): number {
  const s = `${spriteName || ''} ${name || ''}`.toLowerCase();
  if (s.includes('lucian') || s.includes('루시안') || s.includes('lich') || s.includes('demon') || s.includes('마왕')) return 7;
  if (s.includes('artus') || s.includes('아르투스') || s.includes('boss') || s.includes('군주') || s.includes('chief')) return 6;
  if (s.includes('golem') || s.includes('골렘') || s.includes('dragon') || s.includes('드래곤') || s.includes('titan')) return 5;
  if (s.includes('ogre') || s.includes('오거') || s.includes('orc') || s.includes('오크') || s.includes('troll')) return 4;
  if (s.includes('deathknight') || s.includes('knight') || s.includes('기사') || s.includes('guard')) return 3;
  if (s.includes('spectre') || s.includes('wizard') || s.includes('cultist') || s.includes('eye') || s.includes('주술') || s.includes('교단')) return 2;
  if (s.includes('skeleton') || s.includes('해골') || s.includes('undead') || s.includes('ghost') || s.includes('망령')) return 1;
  return 0; // goblin / bat / rat / crab / default
}
