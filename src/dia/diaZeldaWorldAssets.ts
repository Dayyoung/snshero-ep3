/**
 * Lazy loader & canvas pattern cache for Google Flow (Nano Banana 3)
 * Zelda-chibi RPG tiles, props, and stylized VFX sprites under /dia-assets/world/.
 */

export type DiaZeldaTileKey =
  | 'meadow_grass'
  | 'village_cobble'
  | 'sanctuary_stone'
  | 'crystal_cavern'
  | 'field_sand_path'
  | 'field_earth_cobble'
  | 'field_snow_ground'
  | 'field_autumn_grass';

export type DiaZeldaPropKey =
  | 'prop_oak_tree'
  | 'prop_pine_tree'
  | 'prop_flower_bush'
  | 'prop_moss_rocks'
  | 'prop_signpost'
  | 'prop_shrine'
  | 'prop_lantern'
  | 'prop_barrel_crate'
  | 'prop_pillar'
  | 'prop_mana_crystal'
  | 'prop_campfire'
  | 'prop_chest'
  | 'prop_cliff_rock'
  | 'prop_cottage_stone'
  | 'prop_cottage_wood'
  | 'prop_desert_palm'
  | 'prop_swamp_tree';

export type DiaZeldaVfxKey =
  | 'vfx_fire_burst'
  | 'vfx_frost_nova'
  | 'vfx_lightning_orb'
  | 'vfx_holy_wave'
  | 'vfx_poison_nova'
  | 'vfx_arcane_rune'
  | 'vfx_whirlwind_arc'
  | 'vfx_meteor_ring'
  | 'vfx_heal_aura'
  | 'vfx_dash_swoosh'
  | 'vfx_loot_sparkle'
  | 'vfx_crit_flash';

const TILE_KEYS: DiaZeldaTileKey[] = [
  'meadow_grass',
  'village_cobble',
  'sanctuary_stone',
  'crystal_cavern',
];

const PROP_KEYS: DiaZeldaPropKey[] = [
  'prop_oak_tree',
  'prop_pine_tree',
  'prop_flower_bush',
  'prop_moss_rocks',
  'prop_signpost',
  'prop_shrine',
  'prop_lantern',
  'prop_barrel_crate',
  'prop_pillar',
  'prop_mana_crystal',
  'prop_campfire',
  'prop_chest',
];

const VFX_KEYS: DiaZeldaVfxKey[] = [
  'vfx_fire_burst',
  'vfx_frost_nova',
  'vfx_lightning_orb',
  'vfx_holy_wave',
  'vfx_poison_nova',
  'vfx_arcane_rune',
  'vfx_whirlwind_arc',
  'vfx_meteor_ring',
  'vfx_heal_aura',
  'vfx_dash_swoosh',
  'vfx_loot_sparkle',
  'vfx_crit_flash',
];

const imgCache = new Map<string, HTMLImageElement>();
const patternCache = new WeakMap<CanvasRenderingContext2D, Map<string, CanvasPattern>>();
let preloaded = false;
let assetLoadVersion = 0;

export function getDiaZeldaAssetsVersion(): number {
  return assetLoadVersion;
}

function getOrLoadImage(url: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = imgCache.get(url);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      assetLoadVersion += 1;
    };
    img.src = url;
    imgCache.set(url, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function preloadDiaZeldaWorldAssets(): void {
  // No-op: tiles, props, and VFX lazy-load on demand via getOrLoadImage
  // to avoid bursting 28+ image requests on startup (prevents HTTP 429).
  preloaded = true;
}

const CRITICAL_WORLD_TILES: DiaZeldaTileKey[] = [
  'meadow_grass',
  'village_cobble',
  'sanctuary_stone',
  'crystal_cavern',
  'field_sand_path',
  'field_earth_cobble',
  'field_snow_ground',
  'field_autumn_grass',
];

const CRITICAL_WORLD_PROPS: DiaZeldaPropKey[] = [
  'prop_oak_tree',
  'prop_pine_tree',
  'prop_moss_rocks',
  'prop_cliff_rock',
  'prop_cottage_stone',
  'prop_cottage_wood',
  'prop_desert_palm',
  'prop_swamp_tree',
  'prop_campfire',
  'prop_chest',
  'prop_shrine',
];

function waitForImageUrl(url: string, timeoutMs = 4000): Promise<void> {
  if (typeof Image === 'undefined') return Promise.resolve();
  return new Promise<void>((resolve) => {
    const existing = imgCache.get(url);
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
      if (img.naturalWidth > 0) {
        assetLoadVersion += 1;
      }
      resolve();
    };
    const timer = window.setTimeout(done, timeoutMs);
    img.addEventListener(
      'load',
      () => {
        if (typeof img.decode === 'function') {
          void Promise.race([
            img.decode().catch(() => undefined),
            new Promise<void>((r) => window.setTimeout(r, 1200)),
          ]).then(done);
        } else {
          done();
        }
      },
      { once: true },
    );
    img.addEventListener('error', done, { once: true });
    if (!existing) {
      img.src = url;
      imgCache.set(url, img);
    }
  });
}

/**
 * Ensures all 8 Zelda-chibi terrain tiles and 11 standing world props are decoded before hiding the loading screen
 * so the player never sees a brief fallback flash of old 2D BrowserQuest tilesheet art.
 */
export async function ensureDiaZeldaCriticalWorldAssetsLoaded(): Promise<void> {
  preloaded = true;
  const urls = [
    ...CRITICAL_WORLD_TILES.map((k) => `/dia-assets/world/tiles/${k}.webp`),
    ...CRITICAL_WORLD_PROPS.map((k) => `/dia-assets/world/props/${k}.webp`),
  ];
  await Promise.all(urls.map((u) => waitForImageUrl(u, 4500)));
}

export function getDiaZeldaTileImage(key: DiaZeldaTileKey): HTMLImageElement | null {
  return getOrLoadImage(`/dia-assets/world/tiles/${key}.webp`);
}

export function getDiaZeldaPropImage(key: DiaZeldaPropKey): HTMLImageElement | null {
  return getOrLoadImage(`/dia-assets/world/props/${key}.webp`);
}

export function getDiaZeldaVfxImage(key: DiaZeldaVfxKey): HTMLImageElement | null {
  return getOrLoadImage(`/dia-assets/world/vfx/${key}.webp`);
}

export function getDiaZeldaTilePattern(
  ctx: CanvasRenderingContext2D,
  key: DiaZeldaTileKey,
  scale = 0.45,
): CanvasPattern | null {
  const img = getDiaZeldaTileImage(key);
  if (!img) return null;
  let ctxMap = patternCache.get(ctx);
  if (!ctxMap) {
    ctxMap = new Map();
    patternCache.set(ctx, ctxMap);
  }
  const cacheKey = `${key}:${scale}`;
  const cached = ctxMap.get(cacheKey);
  if (cached) return cached;

  const pat = ctx.createPattern(img, 'repeat');
  if (pat) {
    if (typeof pat.setTransform === 'function' && typeof DOMMatrix !== 'undefined') {
      pat.setTransform(new DOMMatrix().scale(scale, scale));
    }
    ctxMap.set(cacheKey, pat);
  }
  return pat;
}
