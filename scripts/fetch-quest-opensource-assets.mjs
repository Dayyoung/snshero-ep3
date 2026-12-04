#!/usr/bin/env node
/**
 * Fetch CC0 open-source pixel-art assets & bake MIT pixelfx VFX sheets for /quest:
 *  - HoangLong256/pixel-buildings (CC0) -> public/quest-assets/vendor/buildings/
 *  - doficia/project-cordon-sprites (CC0) -> public/quest-assets/vendor/cordon/
 *  - SpriteCook/spritecook-free-game-assets (CC0) -> public/quest-assets/vendor/spritecook/
 *  - patch-gg/pixelfx (MIT, from /tmp/pixelfx) -> public/quest-assets/vendor/pixelfx/
 */
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const VENDOR_DIR = join(ROOT, 'public', 'quest-assets', 'vendor');

const BUILDINGS = {
  ch0_cabin: 'https://raw.githubusercontent.com/HoangLong256/pixel-buildings/main/buildings/01-08-woodcutters-log-cabin/winter.png',
  ch1_shrine: 'https://raw.githubusercontent.com/HoangLong256/pixel-buildings/main/buildings/27-14-many-domed-log-church/winter.png',
  ch1_inn: 'https://raw.githubusercontent.com/HoangLong256/pixel-buildings/main/buildings/06-00-inn/winter.png',
  ch2_keep: 'https://raw.githubusercontent.com/HoangLong256/pixel-buildings/main/buildings/06-08-old-keep-turned-into-an-inn/summer.png',
  ch3_grotto: 'https://raw.githubusercontent.com/HoangLong256/pixel-buildings/main/buildings/24-15-crystal-grotto/summer.png',
  ch4_lakehut: 'https://raw.githubusercontent.com/HoangLong256/pixel-buildings/main/buildings/01-06-reed-fishers-hut-on-stilts-over-a-pond-with-a-plank-walkway/summer.png',
  ch4_isle: 'https://raw.githubusercontent.com/HoangLong256/pixel-buildings/main/buildings/28-02-waterfall-isle/summer.png',
  ch5_fort: 'https://raw.githubusercontent.com/HoangLong256/pixel-buildings/main/buildings/26-05-basalt-crib-fort/summer.png',
  ch6_court: 'https://raw.githubusercontent.com/HoangLong256/pixel-buildings/main/buildings/28-05-geode-chapel/summer.png',
  ch7_marshhut: 'https://raw.githubusercontent.com/HoangLong256/pixel-buildings/main/buildings/28-11-bog-stilt-hut/summer.png',
  ch8_citadel: 'https://raw.githubusercontent.com/HoangLong256/pixel-buildings/main/buildings/29-18-polygon-citadel/summer.png',
};

const CORDON_TREES = {
  snowy_pine1: 'https://raw.githubusercontent.com/doficia/project-cordon-sprites/master/sprites/trees/snowy-pine1.png',
  snowy_pine2: 'https://raw.githubusercontent.com/doficia/project-cordon-sprites/master/sprites/trees/snowy-pine2.png',
  pine: 'https://raw.githubusercontent.com/doficia/project-cordon-sprites/master/sprites/trees/pine.png',
  birch: 'https://raw.githubusercontent.com/doficia/project-cordon-sprites/master/sprites/trees/birch.png',
  palm_tree: 'https://raw.githubusercontent.com/doficia/project-cordon-sprites/master/sprites/trees/palm_tree.png',
  willow: 'https://raw.githubusercontent.com/doficia/project-cordon-sprites/master/sprites/trees/willow.png',
};

const SPRITECOOK_ICONS = {
  spell_gust: 'https://raw.githubusercontent.com/SpriteCook/spritecook-free-game-assets/master/examples/spell-icon-set/icon_1.png',
  spell_flame: 'https://raw.githubusercontent.com/SpriteCook/spritecook-free-game-assets/master/examples/spell-icon-set/icon_2.png',
  spell_axe: 'https://raw.githubusercontent.com/SpriteCook/spritecook-free-game-assets/master/examples/spell-icon-set/icon_3.png',
  spell_slash: 'https://raw.githubusercontent.com/SpriteCook/spritecook-free-game-assets/master/examples/spell-icon-set/icon_4.png',
};

async function downloadFile(url, destPath) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(destPath, buf);
}

async function main() {
  for (const sub of ['buildings', 'cordon', 'spritecook', 'pixelfx']) {
    mkdirSync(join(VENDOR_DIR, sub), { recursive: true });
  }

  console.log('[1/4] Downloading HoangLong256/pixel-buildings (CC0)...');
  for (const [key, url] of Object.entries(BUILDINGS)) {
    await downloadFile(url, join(VENDOR_DIR, 'buildings', `${key}.png`));
  }
  console.log(`      -> ${Object.keys(BUILDINGS).length} buildings downloaded.`);

  console.log('[2/4] Downloading doficia/project-cordon-sprites trees (CC0)...');
  for (const [key, url] of Object.entries(CORDON_TREES)) {
    await downloadFile(url, join(VENDOR_DIR, 'cordon', `${key}.png`));
  }
  console.log(`      -> ${Object.keys(CORDON_TREES).length} trees downloaded.`);

  console.log('[3/4] Downloading SpriteCook spell icons (CC0)...');
  for (const [key, url] of Object.entries(SPRITECOOK_ICONS)) {
    await downloadFile(url, join(VENDOR_DIR, 'spritecook', `${key}.png`));
  }
  console.log(`      -> ${Object.keys(SPRITECOOK_ICONS).length} icons downloaded.`);

  console.log('[4/4] Baking patch-gg/pixelfx VFX sprite sheets (MIT)...');
  const fxlibPath = '/tmp/pixelfx/tools/lib/fxlib.mjs';
  if (!existsSync(fxlibPath)) {
    throw new Error('Missing /tmp/pixelfx; clone patch-gg/pixelfx into /tmp/pixelfx first.');
  }
  const { loadEffect, renderFrames, spriteSheet } = await import(pathToFileURL(fxlibPath).href);

  const fxMap = {
    celia_gust: 'nature/tornado',
    ignis_flame: 'fire/fireball',
    grimli_axe: 'melee/heavy-cleave',
    kadan_slash: 'melee/sword-slash',
  };

  const metaOut = {};
  for (const [outKey, fxId] of Object.entries(fxMap)) {
    const fx = await loadEffect(fxId);
    const rendered = renderFrames(fx, { bg: 'none' });
    const sheet = spriteSheet(fx, rendered, outKey);
    writeFileSync(join(VENDOR_DIR, 'pixelfx', `${outKey}.png`), sheet.png);
    const pfx = sheet.json.meta.pixelfx;
    metaOut[outKey] = {
      id: fxId,
      frameWidth: pfx.frameSize[0],
      frameHeight: pfx.frameSize[1],
      frames: pfx.frames,
      columns: pfx.columns,
      fps: pfx.fps,
      pivot: pfx.pivot,
    };
    console.log(`      -> ${outKey} (${fxId}): ${pfx.frames} frames @ ${pfx.frameSize[0]}x${pfx.frameSize[1]} (cols=${pfx.columns})`);
  }
  writeFileSync(join(VENDOR_DIR, 'pixelfx', 'pixelfx_meta.json'), JSON.stringify(metaOut, null, 2));
  console.log('[DONE] All vendor assets ready in public/quest-assets/vendor/');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
