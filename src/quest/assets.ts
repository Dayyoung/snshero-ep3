import type { OpenWorldMapData, PixelFxSheetMeta, SpriteBundle } from './types';

export interface LoadedQuestAssets {
  world: OpenWorldMapData;
  sprites: SpriteBundle;
  tilesheet: HTMLImageElement;
  pixelfxMeta: Record<string, PixelFxSheetMeta>;
  images: Map<string, HTMLImageElement>;
}

const CORE_SPRITES = [
  'clotharmor',
  'leatherarmor',
  'mailarmor',
  'platearmor',
  'redarmor',
  'goldenarmor',
  'firefox',
  'sword1',
  'sword2',
  'axe',
  'morningstar',
  'bluesword',
  'redsword',
  'goldensword',
  'companion_celia',
  'companion_ignis',
  'companion_grimli',
  'rat',
  'crab',
  'bat',
  'goblin',
  'skeleton',
  'skeleton2',
  'snake',
  'ogre',
  'eye',
  'wizard',
  'spectre',
  'deathknight',
  'boss',
  'scarecrow',
  'frostwolf',
  'crimsonraider',
  'managolem',
  'mistassassin',
  'corsair',
  'palaceguard',
  'swampcolossus',
  'abyssal_lucian',
  'guard',
  'king',
  'villagegirl',
  'villager',
  'coder',
  'scientist',
  'priest',
  'rick',
  'nyan',
  'sorcerer',
  'agent',
  'octocat',
  'beachnpc',
  'forestnpc',
  'desertnpc',
  'lavanpc',
  'ysela',
  'hercul_spar',
];

const CORE_ITEMS = [
  'item-flask',
  'item-burger',
  'item-cake',
  'item-firepotion',
  'item-sword1',
  'item-sword2',
  'item-axe',
  'item-morningstar',
  'item-bluesword',
  'item-redsword',
  'item-goldensword',
  'item-clotharmor',
  'item-leatherarmor',
  'item-mailarmor',
  'item-platearmor',
  'item-redarmor',
  'item-goldenarmor',
  'item-firefox',
];

const CORE_VFX = [
  'shadow16',
  'sparks',
  'death',
  'target',
  'chest',
  'npc-quest-mark',
  'npc-quest-done',
];

const SN_BUILDINGS = [
  'ch0_cabin',
  'ch0_cottage',
  'ch0_barn',
  'ch1_shrine',
  'ch1_inn',
  'ch1_smithy',
  'ch2_keep',
  'ch2_tower',
  'ch3_grotto',
  'ch3_hall',
  'ch4_lakehut',
  'ch4_isle',
  'ch4_ferry',
  'ch5_fort',
  'ch5_castellum',
  'ch6_court',
  'ch6_palace',
  'ch7_marshhut',
  'ch7_temple',
  'ch8_citadel',
  'ch8_portal',
];

const SN_PROPS = [
  'snowy_pine1',
  'snowy_pine2',
  'pine',
  'birch',
  'palm_tree',
  'willow',
  'street_lamp',
  'windmill',
  'petals',
];

const SN_PIXELFX = ['celia_gust', 'ignis_flame', 'grimli_axe', 'kadan_slash'];

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

export async function loadQuestAssets(
  onProgress?: (pct: number) => void,
): Promise<LoadedQuestAssets> {
  onProgress?.(10);
  const [world, sprites, tilesheet, pixelfxMeta] = await Promise.all([
    fetch('/quest-assets/snshero/snshero_world.json').then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} loading snshero_world.json`);
      return r.json() as Promise<OpenWorldMapData>;
    }),
    fetch('/quest-assets/snshero/sprites_bundle.json').then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} loading sprites_bundle.json`);
      return r.json() as Promise<SpriteBundle>;
    }),
    loadImage('/quest-assets/snshero/tilesheet.png'),
    fetch('/quest-assets/snshero/pixelfx_meta.json').then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} loading pixelfx_meta.json`);
      return r.json() as Promise<Record<string, PixelFxSheetMeta>>;
    }),
  ]);

  onProgress?.(35);
  const images = new Map<string, HTMLImageElement>();
  const totalTasks =
    CORE_SPRITES.length +
    CORE_ITEMS.length +
    CORE_VFX.length +
    SN_BUILDINGS.length +
    SN_PROPS.length +
    SN_PIXELFX.length;
  let loadedCount = 0;

  const bump = () => {
    loadedCount += 1;
    const pct = 35 + Math.round((loadedCount / totalTasks) * 65);
    onProgress?.(pct);
  };

  await Promise.all([
    ...CORE_SPRITES.map(async (name) => {
      try {
        const img = await loadImage(`/quest-assets/snshero/sprites/${name}.png`);
        images.set(name, img);
      } catch {
        // Non-fatal fallback
      } finally {
        bump();
      }
    }),
    ...CORE_ITEMS.map(async (name) => {
      try {
        const img = await loadImage(`/quest-assets/snshero/items/${name}.png`);
        images.set(name, img);
      } catch {
        // Non-fatal fallback
      } finally {
        bump();
      }
    }),
    ...CORE_VFX.map(async (name) => {
      try {
        const img = await loadImage(`/quest-assets/snshero/vfx/${name}.png`);
        images.set(name, img);
      } catch {
        // Non-fatal fallback
      } finally {
        bump();
      }
    }),
    ...SN_BUILDINGS.map(async (key) => {
      try {
        const img = await loadImage(`/quest-assets/snshero/buildings/${key}.png`);
        images.set(`bldg-${key}`, img);
      } catch {
        // Non-fatal fallback
      } finally {
        bump();
      }
    }),
    ...SN_PROPS.map(async (key) => {
      try {
        const img = await loadImage(`/quest-assets/snshero/props/${key}.png`);
        images.set(`tree-${key}`, img);
      } catch {
        // Non-fatal fallback
      } finally {
        bump();
      }
    }),
    ...SN_PIXELFX.map(async (key) => {
      try {
        const img = await loadImage(`/quest-assets/snshero/vfx/${key}.png`);
        images.set(`pfx-${key}`, img);
      } catch {
        // Non-fatal fallback
      } finally {
        bump();
      }
    }),
  ]);

  return {
    world,
    sprites,
    tilesheet,
    pixelfxMeta,
    images,
  };
}
