import type { OpenWorldMapData, SpriteBundle } from './types';

export interface LoadedQuestAssets {
  world: OpenWorldMapData;
  sprites: SpriteBundle;
  tilesheet: HTMLImageElement;
  images: Map<string, HTMLImageElement>;
}

const SPRITE_KEYS = [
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
];

const ITEM_KEYS = [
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

const VFX_SOURCES: Record<string, string> = {
  shadow16: '/quest-assets/openworld/vfx/shadow16.png',
  sparks: '/quest-assets/openworld/vfx/sparks.png',
  death: '/quest-assets/openworld/vfx/death.png',
  chest: '/quest-assets/openworld/vfx/chest_closed.png',
  chest_open: '/quest-assets/openworld/vfx/chest_open.png',
  'npc-quest-mark': '/quest-assets/openworld/vfx/npc_quest_mark.png',
  'npc-quest-done': '/quest-assets/openworld/vfx/npc_quest_done.png',
  vfx_celia_gust: '/quest-assets/openworld/vfx/vfx_celia_gust.png',
  vfx_ignis_flame: '/quest-assets/openworld/vfx/vfx_ignis_flame.png',
  vfx_grimli_axe: '/quest-assets/openworld/vfx/vfx_grimli_axe.png',
  vfx_kadan_slash: '/quest-assets/openworld/vfx/vfx_kadan_slash.png',
};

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
  const [world, sprites, tilesheet] = await Promise.all([
    fetch('/quest-assets/maps/snshero_world.json').then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} loading snshero_world.json`);
      return r.json() as Promise<OpenWorldMapData>;
    }),
    fetch('/quest-assets/openworld/sprites_bundle.json').then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} loading openworld/sprites_bundle.json`);
      return r.json() as Promise<SpriteBundle>;
    }),
    loadImage('/quest-assets/openworld/tilesheet.png'),
  ]);

  onProgress?.(40);
  const images = new Map<string, HTMLImageElement>();
  const totalTasks = SPRITE_KEYS.length + ITEM_KEYS.length + Object.keys(VFX_SOURCES).length;
  let loadedCount = 0;

  const bump = () => {
    loadedCount += 1;
    const pct = 40 + Math.round((loadedCount / totalTasks) * 60);
    onProgress?.(pct);
  };

  await Promise.all([
    ...SPRITE_KEYS.map(async (name) => {
      try {
        const img = await loadImage(`/quest-assets/openworld/sprites/${name}.png`);
        images.set(name, img);
      } catch {
        // Non-fatal fallback
      } finally {
        bump();
      }
    }),
    ...ITEM_KEYS.map(async (name) => {
      try {
        const img = await loadImage(`/quest-assets/openworld/items/${name}.png`);
        images.set(name, img);
      } catch {
        // Non-fatal fallback
      } finally {
        bump();
      }
    }),
    ...Object.entries(VFX_SOURCES).map(async ([key, path]) => {
      try {
        const img = await loadImage(path);
        images.set(key, img);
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
    images,
  };
}
