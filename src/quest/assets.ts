import type { OpenWorldMapData, PixelFxSheetMeta, SpriteBundle, WebtoonSheetMeta } from './types';
import { ensureDiaZeldaCriticalWorldAssetsLoaded } from '../dia/diaZeldaWorldAssets';
import { ensureDiaWorldPropsVfxLoaded } from '../dia/diaUiVfxAssets';
import { preloadAllLivingWorldAssets } from '../dia/diaLivingWorldWildlife';

export const QUEST_ART_SCALE = 1;
const WEBTOON_ROOT = '/quest-assets/webtoon';

export type QuestImageSource = HTMLImageElement | ImageBitmap;

export interface LoadedQuestAssets {
  world: OpenWorldMapData;
  sprites: SpriteBundle;
  tilesheet: QuestImageSource;
  pixelfxMeta: Record<string, PixelFxSheetMeta>;
  images: Map<string, HTMLImageElement>;
  sheets: Map<string, QuestImageSource>;
  sheetsMeta: Record<string, WebtoonSheetMeta>;
  actorPortraits: Record<string, string>;
  hdSheetKeys: Set<string>;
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
  'chancellor_lucian',
  'redglass_lancer',
  'obsidian_crystal_golem',
  'redhorse_raider',
  'necrotic_viper',
  'lake_serpent',
  'sand_goblin',
  'willow_wraith',
  'iron_hound',
  'bone_drake',
  'blood_knight',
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
  'scarecrow',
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

// BrowserQuest sequel rule: NO external vendor buildings or trees.
// Only the Red Palace exterior facade (crafted in 16x16 BrowserQuest pixel art) is loaded as a custom landmark.
const CUSTOM_PIXEL_LANDMARKS: Record<string, string> = {
  'bldg-red_palace_facade': '/quest-assets/landmarks/lm_flame_court.webp',
  // Official Web Novel (Ep. 1-40) 8 Canonical Field Landmarks (Nano Banana 3 2K Zelda-chibi)
  'bldg-lm_elwin_sanctuary': '/quest-assets/landmarks/lm_elwin_sanctuary.webp',
  'bldg-lm_flame_court': '/quest-assets/landmarks/lm_flame_court.webp',
  'bldg-lm_mist_cliff_lake': '/quest-assets/landmarks/lm_mist_cliff_lake.webp',
  'bldg-lm_mist_lake_shrine': '/dia-assets/world/props/prop_shrine.webp',
  'bldg-lm_silver_willow_garden': '/quest-assets/landmarks/lm_silver_willow_garden.webp',
  'bldg-lm_castaway_catapult': '/quest-assets/landmarks/lm_castaway_catapult.webp',
  'bldg-lm_dragonhorn_cavern': '/quest-assets/landmarks/lm_dragonhorn_cavern.webp',
  'bldg-lm_black_sanctum': '/quest-assets/landmarks/lm_black_sanctum.webp',
  'bldg-lm_black_citadel': '/quest-assets/landmarks/lm_black_citadel.webp',
  'elwin-house-red': '/quest-assets/buildings/elwin_house_red.webp',
  'elwin-house-blue': '/quest-assets/buildings/elwin_house_blue.webp',
  'elwin-house-gold': '/quest-assets/buildings/elwin_house_gold.webp',
  'elwin-oak-tree': '/quest-assets/buildings/elwin_oak_tree.webp',
  'town-hall': '/quest-assets/buildings/town_hall.webp',
  'frost-mine': '/quest-assets/buildings/frost_mine.webp',
  'elwin-farm': '/quest-assets/buildings/elwin_farm.webp',
  'harbor-trade': '/quest-assets/buildings/harbor_trade.webp',
  'fac-bank': '/quest-assets/buildings/fac_bank.webp',
  'fac-armory': '/quest-assets/buildings/fac_armory.webp',
  'fac-altar': '/quest-assets/buildings/fac_altar.webp',
  'fac-mailbox': '/quest-assets/buildings/fac_mailbox.webp',
  'fac-shop': '/quest-assets/buildings/fac_shop.webp',
  'fac-supply_shop': '/quest-assets/buildings/fac_supply_shop.webp',
  'fac-ranking_tower': '/quest-assets/buildings/fac_ranking_tower.webp',
  'fac-infinite_tower': '/quest-assets/buildings/fac_infinite_tower.webp',
  'fac-library': '/quest-assets/buildings/fac_library.webp',
  'fac-cinema': '/quest-assets/buildings/fac_cinema.webp',
  'fac-concert_hall': '/quest-assets/buildings/fac_concert_hall.webp',
  'fac-arcade': '/quest-assets/buildings/fac_arcade.webp',
  'fac-tavern': '/quest-assets/buildings/fac_tavern.webp',
  'fac-colosseum': '/quest-assets/buildings/fac_colosseum.webp',
  'fac-kingsmarch': '/quest-assets/buildings/town_hall.webp',
  'fac-farm_altar': '/quest-assets/buildings/fac_farm_altar.webp',
};

const VENDOR_PIXELFX = ['celia_gust', 'ignis_flame', 'grimli_axe', 'kadan_slash'];

const ARENA_CUSTOM_TEXTURES: Record<string, string> = {
  'arena-floor-snow': '/quest-assets/arena/floor_snow.webp',
  'arena-floor-forest': '/quest-assets/arena/floor_forest.webp',
  'arena-floor-desert': '/quest-assets/arena/floor_desert.webp',
  'arena-floor-palace': '/quest-assets/arena/floor_palace.webp',
  'arena-floor-cave': '/quest-assets/arena/floor_cave.webp',
  'arena-floor-lake': '/quest-assets/arena/floor_lake.webp?v=2',
  'arena-floor-swamp': '/quest-assets/arena/floor_swamp.webp',
  'arena-floor-lava': '/quest-assets/arena/floor_lava.webp',
  'arena-floor-abyss': '/quest-assets/arena/floor_abyss.webp',
  'arena-floor-whimsydale': '/quest-assets/arena/whimsy_floor_tile.webp',
  'arena-floor-colosseum': '/quest-assets/arena/floor_colosseum.webp',
  'arena-floor-snow-bridge': '/quest-assets/arena/ep_tiles/ep_tile_snow_bridge.webp',
  'arena-floor-harbor-dock': '/quest-assets/arena/ep_tiles/ep_tile_harbor_dock.webp',
  'arena-floor-ice-riverbank': '/quest-assets/arena/ep_tiles/ep_tile_ice_riverbank.webp',
  'arena-floor-starlight-shrine': '/quest-assets/arena/ep_tiles/ep_tile_starlight_shrine.webp',
  'arena-floor-obsidian-cliff': '/quest-assets/arena/ep_tiles/ep_tile_obsidian_cliff.webp',
  'arena-floor-pegasus-valley': '/quest-assets/arena/ep_tiles/ep_tile_pegasus_valley.webp',
  'arena-floor-red-palace': '/quest-assets/arena/ep_tiles/ep_tile_red_palace.webp',
  'arena-floor-lava-prison': '/quest-assets/arena/ep_tiles/ep_tile_lava_prison.webp',
  'arena-floor-cedar-forest': '/quest-assets/arena/ep_tiles/ep_tile_cedar_forest.webp',
  'arena-floor-mist-lake': '/quest-assets/arena/ep_tiles/ep_tile_mist_lake.webp',
  'arena-floor-wind-isle': '/quest-assets/arena/ep_tiles/ep_tile_wind_isle.webp',
  'arena-floor-dark-sanctum': '/quest-assets/arena/ep_tiles/ep_tile_dark_sanctum.webp',
  'arena-floor-venom-marsh': '/quest-assets/arena/ep_tiles/ep_tile_venom_marsh.webp',
  'arena-floor-sand-river': '/quest-assets/arena/ep_tiles/ep_tile_sand_river.webp',
  'arena-floor-willow-dream': '/quest-assets/arena/ep_tiles/ep_tile_willow_dream.webp',
  'arena-floor-abyss-citadel': '/quest-assets/arena/ep_tiles/ep_tile_abyss_citadel.webp',
  'arena-whimsy-portal': '/quest-assets/arena/whimsy_portal.webp',
  'arena-vfx-star_circle': '/quest-assets/arena/vfx_star_circle.webp',
  'arena-vfx-meteor_crater': '/quest-assets/arena/vfx_meteor_crater.webp',
  'arena-vfx-frost_nova': '/quest-assets/arena/vfx_frost_nova.webp',
  'arena-vfx-abyss_vortex': '/quest-assets/arena/vfx_abyss_vortex.webp',
  'arena-ult-kadan_shield': '/quest-assets/arena/ult_kadan_shield.webp',
  'arena-ult-silia_wind': '/quest-assets/arena/ult_silia_wind.webp',
  'arena-ult-ignis_meteor': '/quest-assets/arena/ult_ignis_meteor.webp',
  'arena-ult-ignis_crater': '/quest-assets/arena/ult_ignis_crater.webp',
  'arena-ult-grimli_quake': '/quest-assets/arena/ult_grimli_quake.webp',
  'vfx-d2-portal-blue': '/quest-assets/webtoon/vfx/d2_portal_blue.webp',
  'vfx-d2-portal-red': '/quest-assets/webtoon/vfx/d2_portal_red.webp',
};

const VEHICLE_ASSETS: Record<string, string> = {
  'veh-horse': '/quest-assets/vehicles/horse.webp?v=3',
  'veh-carriage': '/quest-assets/vehicles/carriage.webp?v=3',
  'veh-ship': '/quest-assets/vehicles/ship.webp?v=3',
  'veh-paraglider': '/quest-assets/vehicles/paraglider.webp?v=3',
  'veh-harbor_dock': '/quest-assets/vehicles/harbor_dock.webp?v=3',
  'veh-cliff_launch': '/quest-assets/vehicles/cliff_launch.webp?v=3',
};

const WORLD_RAID_BOSS_ASSETS: Record<string, string> = {
  'raid-flame_dragon-idle': '/quest-assets/raid-bosses/flame_dragon_idle.webp',
  'raid-flame_dragon-move': '/quest-assets/raid-bosses/flame_dragon_move.webp',
  'raid-flame_dragon-attack': '/quest-assets/raid-bosses/flame_dragon_attack.webp',
  'raid-iron_golem-idle': '/quest-assets/raid-bosses/iron_golem_idle.webp',
  'raid-iron_golem-move': '/quest-assets/raid-bosses/iron_golem_move.webp',
  'raid-iron_golem-attack': '/quest-assets/raid-bosses/iron_golem_attack.webp',
  'raid-cyclops_giant-idle': '/quest-assets/raid-bosses/cyclops_giant_idle.webp',
  'raid-cyclops_giant-move': '/quest-assets/raid-bosses/cyclops_giant_move.webp',
  'raid-cyclops_giant-attack': '/quest-assets/raid-bosses/cyclops_giant_attack.webp',
};

// High-craft Nano Banana 3 8x3 Zelda-Chibi Hero Sprite Sheets (2048x768, 256x256/cell):
// Row 0: 8-frame run cycle | Row 1: 8-frame attack combo | Row 2: 8-frame breathing idle loop
const HERO_NB3_8X3_META: WebtoonSheetMeta = {
  cols: 8,
  rows: 3,
  frameW: 256,
  frameH: 256,
  walkRow: 0,
  walkFrames: 8,
  atkRow: 1,
  atkStart: 0,
  atkFrames: 8,
  idleRow: 2,
  idleStart: 0,
  idleFrames: 8,
  aiForged: true,
};

const NANO_BANANA_HD_HERO_SHEETS: Array<{ url: string; keys: string[]; meta: WebtoonSheetMeta }> = [
  {
    url: '/quest-assets/snshero/hd-sprites/kadan_8x3.webp',
    keys: ['clotharmor', 'leatherarmor', 'mailarmor', 'platearmor', 'redarmor', 'goldenarmor', 'firefox'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/celia_8x3.webp',
    keys: ['companion_celia'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/ignis_8x3.webp',
    keys: ['companion_ignis'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/grimli_8x3.webp',
    keys: ['companion_grimli'],
    meta: HERO_NB3_8X3_META,
  },
  // Batch 1 — 8 World-Unified Combat / Elite Monsters (with legacy mob fallbacks)
  {
    url: '/quest-assets/snshero/hd-sprites/crimsonraider_8x3.webp',
    keys: ['crimsonraider', 'rat'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/palaceguard_8x3.webp',
    keys: ['palaceguard'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/frostwolf_8x3.webp',
    keys: ['frostwolf', 'skeleton', 'portrait_fenrir'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/managolem_8x3.webp',
    keys: ['managolem', 'bat', 'swampcolossus'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/mistassassin_8x3.webp',
    keys: ['mistassassin'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/corsair_8x3.webp',
    keys: ['corsair'],
    meta: HERO_NB3_8X3_META,
  },
  // Novel/Webtoon Episode Monsters (Flow Nano Banana 3 Zelda-Chibi 8x3 Sheets)
  {
    url: '/quest-assets/snshero/hd-sprites/redglass_lancer_8x3.webp',
    keys: ['redglass_lancer'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/obsidian_crystal_golem_8x3.webp',
    keys: ['obsidian_crystal_golem'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/redhorse_raider_8x3.webp',
    keys: ['redhorse_raider'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/necrotic_viper_8x3.webp',
    keys: ['necrotic_viper', 'snake'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/lake_serpent_8x3.webp',
    keys: ['lake_serpent', 'crab'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/sand_goblin_8x3.webp',
    keys: ['sand_goblin', 'goblin'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/willow_wraith_8x3.webp',
    keys: ['willow_wraith'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/iron_hound_8x3.webp',
    keys: ['iron_hound', 'ogre'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/bone_drake_8x3.webp',
    keys: ['bone_drake'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/blood_knight_8x3.webp',
    keys: ['blood_knight', 'skeleton2'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/wizard_8x3.webp',
    keys: ['wizard'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/spectre_8x3.webp',
    keys: ['spectre', 'eye'],
    meta: HERO_NB3_8X3_META,
  },
  // Batch 2 — Major Bosses + 3 World Raid Bosses (with boss/portrait fallbacks)
  // Note: boss_artus shares the unified dark-horned Death Knight sheet so EP 1 matches EP 7+ and 060_Death_Knight_Artus.webp
  {
    url: '/quest-assets/snshero/hd-sprites/deathknight_8x3.webp',
    keys: ['deathknight', 'boss_artus'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/boss_gorgo_8x3.webp',
    keys: ['boss_gorgo'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/boss_arachne_8x3.webp',
    keys: ['boss_arachne', 'portrait_arachne'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/boss_belphegor_8x3.webp?v=3',
    keys: ['boss_belphegor', 'portrait_belphegor'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/boss_leviathan_8x3.webp',
    keys: ['boss_leviathan', 'portrait_leviathan'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/boss_morgana_8x3.webp',
    keys: ['boss_morgana', 'portrait_morgana'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/boss_gandar_8x3.webp?v=3',
    keys: ['boss_gandar', 'portrait_gandar'],
    meta: HERO_NB3_8X3_META,
  },
  // Batch 2b — Dedicated Flow Nano Banana 3 Zelda-Chibi Boss & Story NPC Sheets (100% Portrait-Matched)
  {
    url: '/quest-assets/snshero/hd-sprites/boss_balthazar_8x3.webp',
    keys: ['boss_balthazar', 'portrait_balthazar'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/boss_karg_8x3.webp',
    keys: ['boss_karg', 'portrait_karg'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/boss_bolton_8x3.webp',
    keys: ['boss_bolton', 'portrait_bolton'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/boss_ironforge_8x3.webp',
    keys: ['boss_ironforge', 'portrait_ironforge'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/boss_aqualord_8x3.webp',
    keys: ['boss_aqualord'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/boss_krakenlord_8x3.webp',
    keys: ['boss_krakenlord'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/boss_zephyr_8x3.webp',
    keys: ['boss_zephyr', 'portrait_zephyr'],
    meta: HERO_NB3_8X3_META,
  },
  // Batch 2c — Novel-Canon Boss & King Fenrir Sheets (Flow Nano Banana 3)
  {
    url: '/quest-assets/snshero/hd-sprites/boss_bogart_8x3.webp',
    keys: ['boss_bogart', 'portrait_bogart'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/boss_bargast_8x3.webp',
    keys: ['boss_bargast', 'portrait_bargast'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/boss_lilith_8x3.webp',
    keys: ['boss_lilith', 'portrait_lilith'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/boss_barto_8x3.webp',
    keys: ['boss_barto', 'portrait_barto'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/boss_bonedragon_8x3.webp',
    keys: ['boss_bonedragon', 'portrait_bonedragon'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/boss_karnak_8x3.webp',
    keys: ['boss_karnak', 'portrait_karnak'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/fenrir_8x3.webp',
    keys: ['npc_fenrir', 'fenrir'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/boss_aeolus_8x3.webp',
    keys: ['boss_aeolus'],
    meta: HERO_NB3_8X3_META,
  },
  // Whimsydale Secret Dungeon & Field Santa Goblin (Flow Nano Banana 3 Zelda-Chibi 8x3 Sheets)
  {
    url: '/quest-assets/snshero/hd-sprites/santa_goblin_8x3.webp',
    keys: ['rainbow_goblin'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/whimsy_unicorn_8x3.webp',
    keys: ['whimsy_unicorn'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/whimsy_teddy_8x3.webp',
    keys: ['whimsy_teddy'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/whimsy_boss_king_8x3.webp',
    keys: ['whimsy_boss_king'],
    meta: HERO_NB3_8X3_META,
  },
  // Peaceful Unarmed Elwin Base Village Civilians (Flow Nano Banana 3 Zelda-Chibi 8x3 Sheets)
  {
    url: '/quest-assets/snshero/hd-sprites/npc_villager_baker_8x3.webp',
    keys: ['npc_villager_baker'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/npc_villager_farmer_8x3.webp',
    keys: ['npc_villager_farmer'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/npc_villager_florist_8x3.webp',
    keys: ['npc_villager_florist'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/npc_villager_elder_8x3.webp',
    keys: ['npc_villager_elder'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/npc_villager_merchant_8x3.webp',
    keys: ['npc_villager_merchant'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/npc_villager_scholar_8x3.webp',
    keys: ['npc_villager_scholar'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/boss_malakai_8x3.webp',
    keys: ['boss_malakai', 'portrait_malakai'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/npc_gilgamesh_8x3.webp',
    keys: ['npc_gilgamesh'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/npc_balian_8x3.webp',
    keys: ['npc_balian'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/npc_sylphid_8x3.webp',
    keys: ['npc_sylphid'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/chancellor_lucian_8x3.webp',
    keys: ['chancellor_lucian', 'portrait_lucian'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/abyssal_lucian_8x3.webp',
    keys: ['abyssal_lucian', 'boss'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/raid_flame_dragon_8x3.webp',
    keys: ['raid_flame_dragon'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/raid_iron_golem_8x3.webp',
    keys: ['raid_iron_golem'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/raid_cyclops_giant_8x3.webp',
    keys: ['raid_cyclops_giant'],
    meta: HERO_NB3_8X3_META,
  },
  // Batch 3 — 9 Supporting Heroes & Village/Field NPCs (with legacy NPC & portrait fallbacks)
  {
    url: '/quest-assets/snshero/hd-sprites/aleksandar_8x3.webp',
    keys: ['aleksandar'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/hercul_spar_8x3.webp',
    keys: ['hercul_spar'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/gawain_8x3.webp',
    keys: ['gawain'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/ysela_8x3.webp',
    keys: ['ysela', 'portrait_aila'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/villagegirl_8x3.webp',
    keys: ['villagegirl', 'portrait_titania', 'portrait_eliana'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/villager_8x3.webp',
    keys: ['villager', 'portrait_walker', 'portrait_rondol', 'rick', 'coder', 'scientist'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/sorcerer_8x3.webp',
    keys: ['sorcerer', 'priest', 'beachnpc'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/kaze_8x3.webp',
    keys: ['kaze', 'agent', 'forestnpc', 'desertnpc', 'lavanpc', 'nyan', 'octocat'],
    meta: HERO_NB3_8X3_META,
  },
  {
    url: '/quest-assets/snshero/hd-sprites/king_8x3.webp',
    keys: ['king', 'guard', 'portrait_leonar'],
    meta: HERO_NB3_8X3_META,
  },
];

const TIER1_HD_SHEET_URLS = new Set<string>([
  '/quest-assets/snshero/hd-sprites/kadan_8x3.webp',
  '/quest-assets/snshero/hd-sprites/celia_8x3.webp',
  '/quest-assets/snshero/hd-sprites/ignis_8x3.webp',
  '/quest-assets/snshero/hd-sprites/grimli_8x3.webp',
  '/quest-assets/snshero/hd-sprites/aleksandar_8x3.webp',
  '/quest-assets/snshero/hd-sprites/hercul_spar_8x3.webp',
  '/quest-assets/snshero/hd-sprites/gawain_8x3.webp',
  '/quest-assets/snshero/hd-sprites/crimsonraider_8x3.webp',
  '/quest-assets/snshero/hd-sprites/redglass_lancer_8x3.webp',
  '/quest-assets/snshero/hd-sprites/deathknight_8x3.webp',
  '/quest-assets/snshero/hd-sprites/frostwolf_8x3.webp',
  '/quest-assets/snshero/hd-sprites/villager_8x3.webp',
  '/quest-assets/snshero/hd-sprites/villagegirl_8x3.webp',
  '/quest-assets/snshero/hd-sprites/kaze_8x3.webp',
  '/quest-assets/snshero/hd-sprites/npc_villager_baker_8x3.webp',
  '/quest-assets/snshero/hd-sprites/npc_villager_farmer_8x3.webp',
  '/quest-assets/snshero/hd-sprites/npc_villager_florist_8x3.webp',
  '/quest-assets/snshero/hd-sprites/npc_villager_elder_8x3.webp',
  '/quest-assets/snshero/hd-sprites/npc_villager_merchant_8x3.webp',
  '/quest-assets/snshero/hd-sprites/npc_villager_scholar_8x3.webp',
]);

const TIER1_BQ_ITEM_IDS = new Set<string>([
  'item-flask',
  'item-firepotion',
  'item-sword2',
  'item-leatherarmor',
]);

const TIER1_LEGACY_SHEET_IDS = new Set<string>(['scarecrow']);

const TIER1_ARENA_TEXTURE_IDS = new Set<string>(['vfx-d2-portal-blue', 'vfx-d2-portal-red', 'arena-floor-colosseum']);

const TIER1_ACTOR_STILL_IDS = new Set<string>([
  'clotharmor',
  'villagegirl',
  'villager',
  'scarecrow',
  'elwin',
]);

const TIER1_VEHICLE_IDS = new Set<string>([
  'veh-horse',
  'veh-carriage',
  'veh-ship',
  'veh-paraglider',
  'veh-harbor_dock',
  'veh-cliff_launch',
]);

const HD_SHEET_BY_KEY = new Map<
  string,
  { url: string; keys: string[]; meta: WebtoonSheetMeta }
>();
for (const entry of NANO_BANANA_HD_HERO_SHEETS) {
  for (const key of entry.keys) {
    HD_SHEET_BY_KEY.set(key, entry);
  }
}

const inflightRegistry = new WeakMap<LoadedQuestAssets, Map<string, Promise<void>>>();

function getInflightMap(assets: LoadedQuestAssets): Map<string, Promise<void>> {
  let map = inflightRegistry.get(assets);
  if (!map) {
    map = new Map<string, Promise<void>>();
    inflightRegistry.set(assets, map);
  }
  return map;
}

function runDeduped(
  assets: LoadedQuestAssets,
  taskKey: string,
  loader: () => Promise<void>,
): Promise<void> {
  const map = getInflightMap(assets);
  const existing = map.get(taskKey);
  if (existing) return existing;
  const p = loader().finally(() => {
    map.delete(taskKey);
  });
  map.set(taskKey, p);
  return p;
}

const ASSET_LOAD_TIMEOUT_MS = 10000;
const IMAGE_DECODE_TIMEOUT_MS = 2500;

function appendRetryParam(src: string, _attempt: number): string {
  // Never append cache-busting query strings on retry; keep URLs identical so browser/SW cache hits reuse responses.
  return src;
}

async function fetchJsonWithTimeout<T>(
  url: string,
  label: string,
  timeoutMs = ASSET_LOAD_TIMEOUT_MS,
  retries = 1,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const res = await fetch(
        appendRetryParam(url, attempt),
        controller ? { signal: controller.signal } : undefined,
      );
      if (!res.ok) throw new Error(`HTTP ${res.status} loading ${label}`);
      return (await res.json()) as T;
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
      }
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }
  throw lastError instanceof Error ? lastError : new Error(`Failed loading ${label}`);
}

function loadImageOnce(src: string, timeoutMs: number): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      fn();
    };
    const timer = setTimeout(() => {
      finish(() => reject(new Error(`Timed out loading image: ${src}`)));
    }, timeoutMs);
    img.onload = () => {
      finish(() => {
        if (typeof img.decode === 'function') {
          void Promise.race([
            img.decode().catch(() => undefined),
            new Promise<void>((r) => setTimeout(r, IMAGE_DECODE_TIMEOUT_MS)),
          ]).then(() => resolve(img));
        } else {
          resolve(img);
        }
      });
    };
    img.onerror = () => finish(() => reject(new Error(`Failed to load image: ${src}`)));
    img.src = src;
  });
}

async function loadImage(
  src: string,
  timeoutMs = ASSET_LOAD_TIMEOUT_MS,
  retries = 1,
): Promise<HTMLImageElement> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await loadImageOnce(appendRetryParam(src, attempt), timeoutMs);
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error(`Failed to load image: ${src}`);
}

async function loadSheetBitmap(
  src: string,
  timeoutMs = ASSET_LOAD_TIMEOUT_MS,
): Promise<QuestImageSource> {
  if (typeof createImageBitmap === 'function' && typeof fetch === 'function') {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const res = await fetch(src, controller ? { signal: controller.signal } : undefined);
      if (res.ok) {
        const blob = await res.blob();
        return await createImageBitmap(blob);
      }
    } catch {
      // Fallback to HTMLImageElement decoding
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }
  return loadImage(src, timeoutMs, 1);
}

function yieldBetweenBatches(ms = 35): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(() => resolve(), { timeout: ms + 45 });
    } else {
      setTimeout(resolve, ms);
    }
  });
}

async function runInThrottledBatches(
  tasks: Array<() => Promise<void>>,
  batchSize = 3,
  yieldMs = 35,
): Promise<void> {
  for (let i = 0; i < tasks.length; i += batchSize) {
    const batch = tasks.slice(i, i + batchSize);
    await Promise.all(batch.map((fn) => fn()));
    if (i + batchSize < tasks.length) {
      await yieldBetweenBatches(yieldMs);
    }
  }
}

export async function loadQuestAssets(
  onProgress?: (pct: number) => void,
): Promise<LoadedQuestAssets> {
  onProgress?.(10);
  const [world, sprites, tilesheet, pixelfxMeta, actorPortraits, sheetsMeta] = await Promise.all([
    fetchJsonWithTimeout<OpenWorldMapData>(
      '/quest-assets/maps/snshero_world.json?v=20261225-kadan-ship',
      'snshero_world.json',
    ),
    fetchJsonWithTimeout<SpriteBundle>(
      '/quest-assets/sprites/sprites_bundle.json',
      'sprites_bundle.json',
    ),
    loadSheetBitmap('/quest-assets/img/1/tilesheet.webp').catch(() =>
      loadSheetBitmap('/quest-assets/img/1/tilesheet.png'),
    ),
    fetchJsonWithTimeout<Record<string, PixelFxSheetMeta>>(
      '/quest-assets/vendor/pixelfx/pixelfx_meta.json',
      'pixelfx_meta.json',
    ),
    fetchJsonWithTimeout<Record<string, string>>(
      `${WEBTOON_ROOT}/actor-portraits.json`,
      'actor portraits',
    ),
    fetchJsonWithTimeout<Record<string, WebtoonSheetMeta>>(
      `${WEBTOON_ROOT}/sheets-meta.json`,
      'sheets-meta.json',
    ).catch(() => ({} as Record<string, WebtoonSheetMeta>)),
  ]);

  onProgress?.(35);
  const images = new Map<string, HTMLImageElement>();
  const sheets = new Map<string, QuestImageSource>();
  const actorIds = Array.from(new Set([...CORE_SPRITES, ...Object.values(actorPortraits)]));
  const sheetIds = Object.keys(sheetsMeta);
  const hdCoveredKeys = new Set(NANO_BANANA_HD_HERO_SHEETS.flatMap((entry) => entry.keys));
  const hdSheetKeys = new Set<string>([...hdCoveredKeys, ...sheetIds]);
  const legacyOnlySheetIds = sheetIds.filter((id) => !hdCoveredKeys.has(id));

  const tier1ActorIds = actorIds.filter((id) => TIER1_ACTOR_STILL_IDS.has(id));
  const tier1VehicleEntries = Object.entries(VEHICLE_ASSETS).filter(([id]) =>
    TIER1_VEHICLE_IDS.has(id),
  );

  const tier1ImageEntries: Array<[string, string]> = [
    ...tier1ActorIds.map((id): [string, string] => [id, `${WEBTOON_ROOT}/actors/${id}.webp`]),
    ...Object.entries(BQ_ITEMS).filter(([id]) => TIER1_BQ_ITEM_IDS.has(id)),
    ...BQ_VFX.map((id): [string, string] => [id, `/quest-assets/img/1/${id}.png`]),
    ...Object.entries(STORY_UI),
  ];

  const tier1HdSheets = NANO_BANANA_HD_HERO_SHEETS.filter((s) => TIER1_HD_SHEET_URLS.has(s.url));
  const tier1LegacySheets = legacyOnlySheetIds.filter((id) => TIER1_LEGACY_SHEET_IDS.has(id));
  const tier1ArenaEntries = Object.entries(ARENA_CUSTOM_TEXTURES).filter(([id]) =>
    TIER1_ARENA_TEXTURE_IDS.has(id),
  );

  const tier1LandmarkEntries = Object.entries(CUSTOM_PIXEL_LANDMARKS);
  const totalCount =
    tier1ImageEntries.length +
    tier1LegacySheets.length +
    tier1HdSheets.length +
    tier1VehicleEntries.length +
    tier1ArenaEntries.length +
    tier1LandmarkEntries.length +
    3;
  let loadedCount = 0;

  const bump = () => {
    loadedCount += 1;
    const pct = 35 + Math.round((loadedCount / Math.max(1, totalCount)) * 65);
    onProgress?.(Math.min(100, pct));
  };

  // Tier 1: Critical startup assets + Zelda-chibi world tiles/props/buildings (prevents post-load 2D fallback flash)
  const partialAssets = {
    images,
    sheets,
    sheetsMeta,
  } as Pick<LoadedQuestAssets, 'images' | 'sheets' | 'sheetsMeta'> as LoadedQuestAssets;

  const tier1Tasks: Array<() => Promise<void>> = [
    ...tier1ImageEntries.map(([id, url]) => async () => {
      try {
        images.set(id, await loadImage(url));
      } catch {
        // Non-fatal fallback so a single stalled sprite never freezes boot
      } finally {
        bump();
      }
    }),
    ...tier1LandmarkEntries.map(([id, url]) => async () => {
      try {
        images.set(id, await loadImage(url));
      } catch {
        // Non-fatal fallback
      } finally {
        bump();
      }
    }),
    ...tier1ArenaEntries.map(([id, url]) => async () => {
      try {
        images.set(id, await loadImage(url));
      } catch {
        // Non-fatal fallback
      } finally {
        bump();
      }
    }),
    ...tier1VehicleEntries.map(([id, url]) => async () => {
      try {
        images.set(id, await loadImage(url));
      } catch {
        // Non-fatal fallback to Canvas vector vehicles if optional asset absent
      } finally {
        bump();
      }
    }),
    ...tier1LegacySheets.map((id) => async () => {
      try {
        sheets.set(id, await loadSheetBitmap(`${WEBTOON_ROOT}/sheets/${id}.webp`));
      } catch {
        // Non-fatal fallback to static actor still
      } finally {
        bump();
      }
    }),
    ...tier1HdSheets.map((entry) => async () => {
      await loadHdSheetIntoAssets(partialAssets, entry);
      bump();
    }),
  ];

  await Promise.all([
    runInThrottledBatches(tier1Tasks, 8, 5),
    ensureDiaZeldaCriticalWorldAssetsLoaded().finally(bump),
    ensureDiaWorldPropsVfxLoaded().finally(bump),
    preloadAllLivingWorldAssets().finally(bump),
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
    hdSheetKeys,
  };
}

async function loadHdSheetIntoAssets(
  assets: LoadedQuestAssets,
  entry: { url: string; keys: string[]; meta: WebtoonSheetMeta },
): Promise<void> {
  try {
    const hdImg = await loadSheetBitmap(entry.url);
    for (const k of entry.keys) {
      assets.sheets.set(k, hdImg);
      assets.sheetsMeta[k] = { ...entry.meta };
    }
  } catch {
    await Promise.all(
      entry.keys.map(async (k) => {
        if (assets.sheetsMeta[k] && !assets.sheets.has(k)) {
          try {
            assets.sheets.set(k, await loadSheetBitmap(`${WEBTOON_ROOT}/sheets/${k}.webp`));
          } catch {
            // Non-fatal fallback to static actor still
          }
        }
        if (assets.images && !assets.images.has(k)) {
          try {
            assets.images.set(k, await loadImage(`${WEBTOON_ROOT}/actors/${k}.webp`));
          } catch {
            // Non-fatal fallback
          }
        }
      }),
    );
  }
}

/**
 * Lazily hydrates only the HD or legacy sprite sheets needed for the active stage, region, or battle.
 */
export async function ensureQuestSpriteSheets(
  assets: LoadedQuestAssets,
  keys: Iterable<string>,
): Promise<void> {
  const tasks: Array<() => Promise<void>> = [];
  const queuedUrls = new Set<string>();
  const queuedLegacy = new Set<string>();
  const queuedStills = new Set<string>();
  const validStillIds = new Set<string>([
    ...CORE_SPRITES,
    ...Object.values(assets.actorPortraits || {}),
  ]);

  for (const rawKey of keys) {
    if (!rawKey) continue;
    if (!assets.images.has(rawKey) && validStillIds.has(rawKey) && !queuedStills.has(rawKey)) {
      queuedStills.add(rawKey);
      tasks.push(() =>
        runDeduped(assets, `still:${rawKey}`, async () => {
          if (assets.images.has(rawKey)) return;
          try {
            assets.images.set(rawKey, await loadImage(`${WEBTOON_ROOT}/actors/${rawKey}.webp`));
          } catch {
            // Non-fatal fallback
          }
        }),
      );
    }
    if (assets.sheets.has(rawKey)) continue;
    const hdEntry = HD_SHEET_BY_KEY.get(rawKey);
    if (hdEntry) {
      if (queuedUrls.has(hdEntry.url)) continue;
      queuedUrls.add(hdEntry.url);
      tasks.push(() =>
        runDeduped(assets, `sheet:${hdEntry.url}`, () => loadHdSheetIntoAssets(assets, hdEntry)),
      );
    } else if (assets.sheetsMeta[rawKey] && !queuedLegacy.has(rawKey)) {
      queuedLegacy.add(rawKey);
      tasks.push(() =>
        runDeduped(assets, `legacy:${rawKey}`, async () => {
          if (assets.sheets.has(rawKey)) return;
          try {
            assets.sheets.set(rawKey, await loadSheetBitmap(`${WEBTOON_ROOT}/sheets/${rawKey}.webp`));
          } catch {
            // Non-fatal fallback to static actor still
          }
        }),
      );
    }
  }

  if (tasks.length > 0) {
    await runInThrottledBatches(tasks, 2);
  }
}

/**
 * Lazily hydrates non-EP1 vehicles (carriage, ship, paraglider, docks) when entering outer regions or mounting.
 */
export async function ensureVehicleAssetsLoaded(assets: LoadedQuestAssets): Promise<void> {
  const tasks: Array<() => Promise<void>> = [];
  for (const [id, url] of Object.entries(VEHICLE_ASSETS)) {
    if (assets.images.has(id)) continue;
    tasks.push(() =>
      runDeduped(assets, `vehicle:${id}`, async () => {
        if (assets.images.has(id)) return;
        try {
          assets.images.set(id, await loadImage(url));
        } catch {
          // Non-fatal fallback
        }
      }),
    );
  }
  if (tasks.length > 0) {
    await runInThrottledBatches(tasks, 3);
  }
}

/**
 * Lazily hydrates companion/hero PixelFX sprite sheets on first active skill/interaction.
 */
export async function ensurePixelFxLoaded(
  assets: LoadedQuestAssets,
  vfxIds?: Iterable<string>,
): Promise<void> {
  const targetIds = vfxIds ? Array.from(new Set(vfxIds)) : VENDOR_PIXELFX;
  const tasks: Array<() => Promise<void>> = [];
  for (const id of targetIds) {
    if (!VENDOR_PIXELFX.includes(id)) continue;
    const key = `pfx-${id}`;
    if (assets.images.has(key)) continue;
    tasks.push(() =>
      runDeduped(assets, key, async () => {
        if (assets.images.has(key)) return;
        try {
          assets.images.set(
            key,
            await loadImage(`/quest-assets/vendor/pixelfx/${id}.webp`).catch(() =>
              loadImage(`/quest-assets/vendor/pixelfx/${id}.png`),
            ),
          );
        } catch {
          // Non-fatal fallback
        }
      }),
    );
  }
  if (tasks.length > 0) {
    await runInThrottledBatches(tasks, 2);
  }
}

/**
 * Lazily hydrates Elwin Base Village buildings, oak trees, and Palace facades on hub/outer-region entry.
 */
export async function ensureLandmarkAssetsLoaded(assets: LoadedQuestAssets): Promise<void> {
  const tasks: Array<() => Promise<void>> = [];
  for (const [id, url] of Object.entries(CUSTOM_PIXEL_LANDMARKS)) {
    if (assets.images.has(id)) continue;
    tasks.push(() =>
      runDeduped(assets, `landmark:${id}`, async () => {
        if (assets.images.has(id)) return;
        try {
          assets.images.set(id, await loadImage(url));
        } catch {
          // Non-fatal fallback to BQ tilesheet block
        }
      }),
    );
  }
  if (tasks.length > 0) {
    await runInThrottledBatches(tasks, 2);
  }
}

/**
 * Lazily hydrates Tower/Arena floor, gear drop icons, and spell textures when entering battle mode.
 */
export async function ensureArenaAssetsLoaded(
  assets: LoadedQuestAssets,
  priorityTextureKey?: string,
): Promise<void> {
  if (
    priorityTextureKey &&
    ARENA_CUSTOM_TEXTURES[priorityTextureKey] &&
    !assets.images.has(priorityTextureKey)
  ) {
    void runDeduped(assets, `arena:${priorityTextureKey}`, async () => {
      if (assets.images.has(priorityTextureKey)) return;
      try {
        assets.images.set(priorityTextureKey, await loadImage(ARENA_CUSTOM_TEXTURES[priorityTextureKey]));
      } catch {
        // Non-fatal fallback
      }
    });
  }
  const tasks: Array<() => Promise<void>> = [];
  for (const [id, url] of Object.entries(ARENA_CUSTOM_TEXTURES)) {
    if (TIER1_ARENA_TEXTURE_IDS.has(id) || assets.images.has(id)) continue;
    tasks.push(() =>
      runDeduped(assets, `arena:${id}`, async () => {
        if (assets.images.has(id)) return;
        try {
          assets.images.set(id, await loadImage(url));
        } catch {
          // Non-fatal fallback
        }
      }),
    );
  }
  for (const [id, url] of Object.entries(BQ_ITEMS)) {
    if (TIER1_BQ_ITEM_IDS.has(id) || assets.images.has(id)) continue;
    tasks.push(() =>
      runDeduped(assets, `item:${id}`, async () => {
        if (assets.images.has(id)) return;
        try {
          assets.images.set(id, await loadImage(url));
        } catch {
          // Non-fatal fallback
        }
      }),
    );
  }
  await Promise.all([
    tasks.length > 0 ? runInThrottledBatches(tasks, 4) : Promise.resolve(),
    ensurePixelFxLoaded(assets),
  ]);
}

/**
 * Lazily hydrates World Raid Boss sprites only when that raid spawns or is joined.
 */
export async function ensureWorldRaidAssetsLoaded(
  assets: LoadedQuestAssets,
  bossKind?: string,
): Promise<void> {
  const prefix = bossKind ? `raid-${bossKind}-` : 'raid-';
  const tasks: Array<() => Promise<void>> = [];
  for (const [id, url] of Object.entries(WORLD_RAID_BOSS_ASSETS)) {
    if (!id.startsWith(prefix) || assets.images.has(id)) continue;
    tasks.push(() =>
      runDeduped(assets, `raid:${id}`, async () => {
        if (assets.images.has(id)) return;
        try {
          assets.images.set(id, await loadImage(url));
        } catch {
          // Non-fatal fallback
        }
      }),
    );
  }
  const sheetKeys = bossKind
    ? [`raid_${bossKind}`]
    : ['raid_flame_dragon', 'raid_iron_golem', 'raid_cyclops_giant'];
  await Promise.all([
    tasks.length > 0 ? runInThrottledBatches(tasks, 3) : Promise.resolve(),
    ensureQuestSpriteSheets(assets, sheetKeys),
  ]);
}
