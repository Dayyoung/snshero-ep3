/**
 * Lazy loader & canvas pattern cache for Google Flow (Nano Banana 3)
 * Zelda-chibi RPG tiles, props, and stylized VFX sprites under /dia-assets/world/.
 */

export type DiaZeldaTileKey =
  | 'meadow_grass'
  | 'village_cobble'
  | 'sanctuary_stone'
  | 'crystal_cavern';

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
  | 'prop_chest';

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

function getOrLoadImage(url: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = imgCache.get(url);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = url;
    imgCache.set(url, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function preloadDiaZeldaWorldAssets(): void {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  for (const k of TILE_KEYS) getOrLoadImage(`/dia-assets/world/tiles/${k}.webp`);
  for (const k of PROP_KEYS) getOrLoadImage(`/dia-assets/world/props/${k}.webp`);
  for (const k of VFX_KEYS) getOrLoadImage(`/dia-assets/world/vfx/${k}.webp`);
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
