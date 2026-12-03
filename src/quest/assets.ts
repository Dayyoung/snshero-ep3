import type { SpriteBundle, WorldClientData, WorldServerData } from './types';

export interface LoadedQuestAssets {
  worldClient: WorldClientData;
  worldServer: WorldServerData;
  sprites: SpriteBundle;
  tilesheet: HTMLImageElement;
  images: Map<string, HTMLImageElement>;
}

const CORE_IMAGES = [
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
  'shadow16',
  'sparks',
  'death',
  'target',
  'chest',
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
  'item-flask',
  'item-burger',
  'item-cake',
  'item-firepotion',
  'item-sword2',
  'item-axe',
  'item-morningstar',
  'item-bluesword',
  'item-redsword',
  'item-goldensword',
  'item-leatherarmor',
  'item-mailarmor',
  'item-platearmor',
  'item-redarmor',
  'item-goldenarmor',
];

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
  const [worldClient, worldServer, sprites, tilesheet] = await Promise.all([
    fetch('/quest-assets/maps/world_client.json').then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} loading world_client.json`);
      return r.json() as Promise<WorldClientData>;
    }),
    fetch('/quest-assets/maps/world_server.json').then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} loading world_server.json`);
      return r.json() as Promise<WorldServerData>;
    }),
    fetch('/quest-assets/sprites/sprites_bundle.json').then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} loading sprites_bundle.json`);
      return r.json() as Promise<SpriteBundle>;
    }),
    loadImage('/quest-assets/img/1/tilesheet.png'),
  ]);

  onProgress?.(40);
  const images = new Map<string, HTMLImageElement>();
  let loadedCount = 0;

  await Promise.all(
    CORE_IMAGES.map(async (name) => {
      try {
        const img = await loadImage(`/quest-assets/img/1/${name}.png`);
        images.set(name, img);
      } catch {
        // Non-fatal fallback
      } finally {
        loadedCount += 1;
        const pct = 40 + Math.round((loadedCount / CORE_IMAGES.length) * 60);
        onProgress?.(pct);
      }
    }),
  );

  return {
    worldClient,
    worldServer,
    sprites,
    tilesheet,
    images,
  };
}
