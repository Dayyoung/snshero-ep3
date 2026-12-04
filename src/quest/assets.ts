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

const STORY_MOB_SOURCES: Record<string, { path: string; baseSprite: string }> = {
  scarecrow: { path: '/quest-assets/img/story/mobs/scarecrow.png', baseSprite: 'goblin' },
  frostwolf: { path: '/quest-assets/img/story/mobs/frostwolf.png', baseSprite: 'rat' },
  crimsonraider: { path: '/quest-assets/img/story/mobs/crimsonraider.png', baseSprite: 'goblin' },
  managolem: { path: '/quest-assets/img/story/mobs/managolem.png', baseSprite: 'ogre' },
  mistassassin: { path: '/quest-assets/img/story/mobs/mistassassin.png', baseSprite: 'spectre' },
  corsair: { path: '/quest-assets/img/story/mobs/corsair.png', baseSprite: 'skeleton2' },
  palaceguard: { path: '/quest-assets/img/story/mobs/palaceguard.png', baseSprite: 'deathknight' },
  swampcolossus: { path: '/quest-assets/img/story/mobs/swampcolossus.png', baseSprite: 'boss' },
  abyssal_lucian: { path: '/quest-assets/img/story/mobs/abyssal_lucian.png', baseSprite: 'boss' },
};

const STORY_UI_SOURCES: Record<string, string> = {
  'npc-quest-mark': '/quest-assets/img/story/ui/npc-quest-mark.png',
  'npc-quest-done': '/quest-assets/img/story/ui/npc-quest-done.png',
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

  // Register story mob sprite metadata cloned from their exact BrowserQuest base templates
  for (const [mobId, spec] of Object.entries(STORY_MOB_SOURCES)) {
    const base = sprites[spec.baseSprite];
    if (base) {
      sprites[mobId] = {
        ...base,
        id: mobId,
      };
    }
  }

  onProgress?.(40);
  const images = new Map<string, HTMLImageElement>();
  const totalTasks =
    CORE_IMAGES.length +
    Object.keys(STORY_MOB_SOURCES).length +
    Object.keys(STORY_UI_SOURCES).length;
  let loadedCount = 0;

  const bump = () => {
    loadedCount += 1;
    const pct = 40 + Math.round((loadedCount / totalTasks) * 60);
    onProgress?.(pct);
  };

  await Promise.all([
    ...CORE_IMAGES.map(async (name) => {
      try {
        const img = await loadImage(`/quest-assets/img/1/${name}.png`);
        images.set(name, img);
      } catch {
        // Non-fatal fallback
      } finally {
        bump();
      }
    }),
    ...Object.entries(STORY_MOB_SOURCES).map(async ([mobId, spec]) => {
      try {
        const img = await loadImage(spec.path);
        images.set(mobId, img);
      } catch {
        // Non-fatal fallback
      } finally {
        bump();
      }
    }),
    ...Object.entries(STORY_UI_SOURCES).map(async ([key, path]) => {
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
    worldClient,
    worldServer,
    sprites,
    tilesheet,
    images,
  };
}
