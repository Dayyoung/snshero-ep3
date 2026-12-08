import type { OpenWorldMapData, PixelFxSheetMeta, SpriteBundle, WebtoonSheetMeta } from './types';

export const QUEST_ART_SCALE = 1;
const WEBTOON_ROOT = '/quest-assets/webtoon';

export interface LoadedQuestAssets {
  world: OpenWorldMapData;
  sprites: SpriteBundle;
  tilesheet: HTMLImageElement;
  pixelfxMeta: Record<string, PixelFxSheetMeta>;
  images: Map<string, HTMLImageElement>;
  sheets: Map<string, HTMLImageElement>;
  sheetsMeta: Record<string, WebtoonSheetMeta>;
  actorPortraits: Record<string, string>;
}

const CORE_SPRITES = [
  'clotharmor',
  'leatherarmor',
  'mailarmor',
  'platearmor',
  'redarmor',
  'goldenarmor',
  'firefox',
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
  'aleksandar',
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
  'gawain',
];

const BQ_ITEMS: Record<string, string> = {
  'item-flask': '/quest-assets/img/1/item-flask.png',
  'item-burger': '/quest-assets/img/1/item-burger.png',
  'item-cake': '/quest-assets/img/1/item-cake.png',
  'item-firepotion': '/quest-assets/img/1/item-firepotion.png',
  'item-sword1': '/quest-assets/img/1/item-sword2.png',
  'item-sword2': '/quest-assets/img/1/item-sword2.png',
  'item-axe': '/quest-assets/img/1/item-axe.png',
  'item-morningstar': '/quest-assets/img/1/item-morningstar.png',
  'item-bluesword': '/quest-assets/img/1/item-bluesword.png',
  'item-redsword': '/quest-assets/img/1/item-redsword.png',
  'item-goldensword': '/quest-assets/img/1/item-goldensword.png',
  'item-clotharmor': '/quest-assets/img/1/item-leatherarmor.png',
  'item-leatherarmor': '/quest-assets/img/1/item-leatherarmor.png',
  'item-mailarmor': '/quest-assets/img/1/item-mailarmor.png',
  'item-platearmor': '/quest-assets/img/1/item-platearmor.png',
  'item-redarmor': '/quest-assets/img/1/item-redarmor.png',
  'item-goldenarmor': '/quest-assets/img/1/item-goldenarmor.png',
  'item-firefox': '/quest-assets/snshero/items/item-firefox.png',
};

const BQ_VFX = ['shadow16', 'sparks', 'death', 'target', 'chest'];

const STORY_UI: Record<string, string> = {
  'npc-quest-mark': '/quest-assets/img/story/ui/npc-quest-mark.png',
  'npc-quest-done': '/quest-assets/img/story/ui/npc-quest-done.png',
};

const VENDOR_BUILDINGS = [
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
  'elwin_cinema',
  'elwin_concert',
  'elwin_arcade',
  'elwin_library',
  'elwin_tavern',
  'elwin_smithy',
  'elwin_bank',
  'elwin_armory',
  'elwin_altar',
  'elwin_mailbox',
  'elwin_ranking',
  'elwin_tower',
];

const VENDOR_PROPS = [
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

const VENDOR_PIXELFX = ['celia_gust', 'ignis_flame', 'grimli_axe', 'kadan_slash'];

const ARENA_CUSTOM_TEXTURES: Record<string, string> = {
  'arena-floor-snow': '/quest-assets/arena/floor_snow.webp',
  'arena-floor-forest': '/quest-assets/arena/floor_forest.webp',
  'arena-floor-desert': '/quest-assets/arena/floor_desert.webp',
  'arena-floor-palace': '/quest-assets/arena/floor_palace.webp',
  'arena-floor-cave': '/quest-assets/arena/floor_cave.webp',
  'arena-floor-lake': '/quest-assets/arena/floor_lake.webp',
  'arena-floor-swamp': '/quest-assets/arena/floor_swamp.webp',
  'arena-floor-lava': '/quest-assets/arena/floor_lava.webp',
  'arena-floor-abyss': '/quest-assets/arena/floor_abyss.webp',
  'arena-vfx-star_circle': '/quest-assets/arena/vfx_star_circle.webp',
  'arena-vfx-meteor_crater': '/quest-assets/arena/vfx_meteor_crater.webp',
  'arena-vfx-frost_nova': '/quest-assets/arena/vfx_frost_nova.webp',
  'arena-vfx-abyss_vortex': '/quest-assets/arena/vfx_abyss_vortex.webp',
  'vfx-d2-portal-blue': '/quest-assets/webtoon/vfx/d2_portal_blue.webp',
  'vfx-d2-portal-red': '/quest-assets/webtoon/vfx/d2_portal_red.webp',
};

const VEHICLE_ASSETS: Record<string, string> = {
  'veh-horse': '/quest-assets/vehicles/horse.webp',
  'veh-carriage': '/quest-assets/vehicles/carriage.webp',
  'veh-ship': '/quest-assets/vehicles/ship.webp',
  'veh-paraglider': '/quest-assets/vehicles/paraglider.webp',
  'veh-harbor_dock': '/quest-assets/vehicles/harbor_dock.webp',
  'veh-cliff_launch': '/quest-assets/vehicles/cliff_launch.webp',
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
  const [world, sprites, tilesheet, pixelfxMeta, actorPortraits, sheetsMeta] = await Promise.all([
    fetch('/quest-assets/maps/snshero_world.json').then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} loading snshero_world.json`);
      return r.json() as Promise<OpenWorldMapData>;
    }),
    fetch('/quest-assets/sprites/sprites_bundle.json').then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} loading sprites_bundle.json`);
      return r.json() as Promise<SpriteBundle>;
    }),
    loadImage('/quest-assets/img/1/tilesheet.png'),
    fetch('/quest-assets/vendor/pixelfx/pixelfx_meta.json').then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} loading pixelfx_meta.json`);
      return r.json() as Promise<Record<string, PixelFxSheetMeta>>;
    }),
    fetch(`${WEBTOON_ROOT}/actor-portraits.json`).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} loading actor portraits`);
      return r.json() as Promise<Record<string, string>>;
    }),
    fetch(`${WEBTOON_ROOT}/sheets-meta.json`)
      .then((r) => (r.ok ? (r.json() as Promise<Record<string, WebtoonSheetMeta>>) : {}))
      .catch(() => ({} as Record<string, WebtoonSheetMeta>)),
  ]);

  onProgress?.(35);
  const images = new Map<string, HTMLImageElement>();
  const sheets = new Map<string, HTMLImageElement>();
  const actorIds = Array.from(new Set([...CORE_SPRITES, ...Object.values(actorPortraits)]));
  const sheetIds = Object.keys(sheetsMeta);

  const imageEntries: Array<[string, string]> = [
    ...actorIds.map((id): [string, string] => [id, `${WEBTOON_ROOT}/actors/${id}.webp`]),
    ...Object.entries(BQ_ITEMS),
    ...BQ_VFX.map((id): [string, string] => [id, `/quest-assets/img/1/${id}.png`]),
    ...Object.entries(STORY_UI),
    ...VENDOR_BUILDINGS.map((id): [string, string] => [`bldg-${id}`, `${WEBTOON_ROOT}/buildings/${id}.webp`]),
    ...VENDOR_PROPS.map((id): [string, string] => [`tree-${id}`, `${WEBTOON_ROOT}/props/${id}.webp`]),
    ...VENDOR_PIXELFX.map((id): [string, string] => [`pfx-${id}`, `/quest-assets/vendor/pixelfx/${id}.png`]),
  ];

  const totalCount = imageEntries.length + sheetIds.length;
  let loadedCount = 0;

  const bump = () => {
    loadedCount += 1;
    const pct = 35 + Math.round((loadedCount / Math.max(1, totalCount)) * 65);
    onProgress?.(pct);
  };

  await Promise.all([
    ...imageEntries.map(async ([id, url]) => {
      images.set(id, await loadImage(url));
      bump();
    }),
    ...Object.entries(ARENA_CUSTOM_TEXTURES).map(async ([id, url]) => {
      try {
        images.set(id, await loadImage(url));
      } catch {
        // Non-fatal fallback to procedural Canvas floor/VFX if optional texture absent
      }
    }),
    ...Object.entries(VEHICLE_ASSETS).map(async ([id, url]) => {
      try {
        images.set(id, await loadImage(url));
      } catch {
        // Non-fatal fallback to Canvas vector vehicles if optional asset absent
      }
    }),
    ...sheetIds.map(async (id) => {
      try {
        sheets.set(id, await loadImage(`${WEBTOON_ROOT}/sheets/${id}.webp`));
      } catch {
        // Non-fatal fallback to static actor still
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
    sheets,
    sheetsMeta,
    actorPortraits,
  };
}
