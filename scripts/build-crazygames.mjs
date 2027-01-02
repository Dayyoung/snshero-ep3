#!/usr/bin/env node
/**
 * Builds a policy-compliant CrazyGames HTML5 package for `/game` ("SNSHero: Kadan's Journey").
 *
 * Outputs:
 *  - `dist-portals/crazygames-upload/` (ready for CrazyGames "Select folder" upload)
 *  - `dist-portals/snshero-crazygames.zip` (ZIP archive of the exact same root contents)
 *
 * Enforces CrazyGames technical & policy requirements:
 *  - Root `index.html` with relative paths only (no absolute `/...` paths)
 *  - Total files <= 1,500 and total size <= 250 MB
 *  - Injects CrazyGames SDK v3 (`https://sdk.crazygames.com/crazygames-sdk-v3.js`)
 *  - Strips Google AdSense, Google Analytics / GTM, Service Worker registration, and external site links
 *  - Forces English (`en`) as default language & `"SNSHero: Kadan's Journey"` as title
 *  - Runtime relative-path safety net for fetch, Image.src, Audio.src
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const OUT_ROOT = path.join(ROOT, 'dist-portals');
const UPLOAD_DIR = path.join(OUT_ROOT, 'crazygames-upload');
const ZIP_PATH = path.join(OUT_ROOT, 'snshero-crazygames.zip');

if (!fs.existsSync(path.join(DIST, 'game.html'))) {
  console.error('dist/game.html not found. Run `npm run build` first.');
  process.exit(1);
}

fs.mkdirSync(OUT_ROOT, { recursive: true });
fs.rmSync(UPLOAD_DIR, { recursive: true, force: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function copyDir(src, dest, skipRelPrefixes = []) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name === '.DS_Store') continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    const relFromDist = path.relative(DIST, srcPath).replace(/\\/g, '/');
    if (skipRelPrefixes.some((p) => relFromDist === p || relFromDist.startsWith(p + '/'))) {
      continue;
    }
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath, skipRelPrefixes);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function copyFileSafe(relFromDist) {
  const src = path.join(DIST, relFromDist);
  if (!fs.existsSync(src)) return false;
  const dest = path.join(UPLOAD_DIR, relFromDist);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  return true;
}

function countFilesAndBytes(dir) {
  let files = 0;
  let bytes = 0;
  function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) {
        files += 1;
        bytes += fs.statSync(p).size;
      }
    }
  }
  walk(dir);
  return { files, bytes, mb: +(bytes / (1024 * 1024)).toFixed(2) };
}

function rewriteRootPathsInTextFiles(dir) {
  if (!fs.existsSync(dir)) return;
  const prefixPattern = /(["'`(])\/(quest-assets|dia-assets|hs-assets|promo-assets|assets)\//g;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      rewriteRootPathsInTextFiles(p);
    } else if (entry.isFile() && /\.(js|css|json)$/i.test(entry.name)) {
      const raw = fs.readFileSync(p, 'utf-8');
      if (
        raw.includes('/quest-assets/') ||
        raw.includes('/dia-assets/') ||
        raw.includes('/hs-assets/') ||
        raw.includes('/promo-assets/') ||
        raw.includes('/assets/')
      ) {
        const patched = raw.replace(prefixPattern, '$1./$2/');
        if (patched !== raw) {
          fs.writeFileSync(p, patched, 'utf-8');
        }
      }
    }
  }
}

function buildCrazyGamesHtml(rawHtml) {
  let out = rawHtml;
  // Strip Google Analytics / GTM / Google Ads / AdSense
  out = out.replace(/<!--\s*Google tag[\s\S]*?-->\s*/gi, '');
  out = out.replace(/<script[^>]*googletagmanager\.com[^>]*><\/script>\s*/gi, '');
  out = out.replace(/<script[^>]*pagead2\.googlesyndication\.com[^>]*><\/script>\s*/gi, '');
  out = out.replace(/<script>\s*window\.dataLayer[\s\S]*?<\/script>\s*/gi, '');
  out = out.replace(/<script>\s*window\.adsbygoogle[\s\S]*?<\/script>\s*/gi, '');
  // Strip Service Worker & PWA install prompt & manifest
  out = out.replace(/<link[^>]*rel="manifest"[^>]*>\s*/gi, '');
  out = out.replace(/<script>\s*window\.__SNSHERO_DEFERRED_PWA_PROMPT__[\s\S]*?<\/script>\s*/gi, '');
  out = out.replace(/<script>\s*if \('serviceWorker' in navigator\)[\s\S]*?<\/script>\s*/gi, '');
  // Strip external canonical / hreflang / llms / noscript outbound links
  out = out.replace(/<link[^>]*rel="(canonical|alternate)"[^>]*>\s*/gi, '');
  out = out.replace(/<noscript>[\s\S]*?<\/noscript>\s*/gi, '');
  // Force English HTML lang & exact CrazyGames title
  out = out.replace(/<html[^>]*>/i, '<html lang="en">');
  out = out.replace(/<title>[\s\S]*?<\/title>/i, "<title>SNSHero: Kadan's Journey</title>");
  // Rewrite root-relative asset paths to relative paths
  out = out.replace(
    /(src|href)="\/(assets\/|quest-assets\/|dia-assets\/|hs-assets\/|promo-assets\/|favicon[^"]*)/g,
    '$1="./$2',
  );
  out = out.replace(
    /document\.title\s*=\s*"Play SNSHero Free[^"]*";/i,
    'document.title = "SNSHero: Kadan\'s Journey";',
  );
  // Update boot splash title/status to English by default
  out = out.replace(
    /(<div id="quest-boot-title"[^>]*>)[^<]*(<\/div>)/i,
    "$1SNSHero: Kadan's Journey$2",
  );
  out = out.replace(
    /(<div id="quest-boot-status"[^>]*>)[^<]*(<\/div>)/i,
    '$1Preparing the game…$2',
  );
  out = out.replace(
    /(<button id="quest-boot-retry"[^>]*>)[^<]*(<\/button>)/i,
    '$1Reload$2',
  );

  const sdkSnippet = `  <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>
  <script>
    window.__SNSHERO_PORTAL__ = 'crazygames';
    try {
      localStorage.setItem('hero_language', 'en');
      localStorage.setItem('snshero_lang', 'en');
    } catch (e) {}
    (function () {
      var PREFIXES = ['/quest-assets/', '/dia-assets/', '/hs-assets/', '/promo-assets/', '/assets/'];
      function toRelative(url) {
        if (typeof url !== 'string') return url;
        for (var i = 0; i < PREFIXES.length; i++) {
          if (url.indexOf(PREFIXES[i]) === 0) return '.' + url;
        }
        return url;
      }
      var origFetch = window.fetch;
      if (typeof origFetch === 'function') {
        window.fetch = function (input, init) {
          if (typeof input === 'string') input = toRelative(input);
          return origFetch.call(this, input, init);
        };
      }
      function patchSrcDescriptor(proto) {
        try {
          var desc = Object.getOwnPropertyDescriptor(proto, 'src');
          if (!desc || !desc.set || !desc.get) return;
          Object.defineProperty(proto, 'src', {
            configurable: true,
            enumerable: desc.enumerable,
            get: function () { return desc.get.call(this); },
            set: function (v) { return desc.set.call(this, toRelative(v)); }
          });
        } catch (e) {}
      }
      if (window.HTMLImageElement) patchSrcDescriptor(window.HTMLImageElement.prototype);
      if (window.HTMLMediaElement) patchSrcDescriptor(window.HTMLMediaElement.prototype);
      if (window.HTMLSourceElement) patchSrcDescriptor(window.HTMLSourceElement.prototype);
    })();
  </script>\n`;

  out = out.replace('<head>', `<head>\n${sdkSnippet}`);
  return out;
}

// 1. Copy ONLY the exact JS/CSS chunks transitively referenced by dist/game.html
const assetsSrc = path.join(DIST, 'assets');
const assetsDest = path.join(UPLOAD_DIR, 'assets');
fs.mkdirSync(assetsDest, { recursive: true });
const rawGameHtml = fs.readFileSync(path.join(DIST, 'game.html'), 'utf-8');
const neededAssets = new Set();
const assetQueue = [];
function enqueueAssetMatches(text) {
  const re = /(?:\/assets\/|\.\/)([A-Za-z0-9._-]+\.(?:js|css))/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const file = m[1];
    if (!neededAssets.has(file) && fs.existsSync(path.join(assetsSrc, file))) {
      neededAssets.add(file);
      assetQueue.push(file);
    }
  }
}
enqueueAssetMatches(rawGameHtml);
while (assetQueue.length > 0) {
  const file = assetQueue.shift();
  const srcPath = path.join(assetsSrc, file);
  fs.copyFileSync(srcPath, path.join(assetsDest, file));
  if (file.endsWith('.js') || file.endsWith('.css')) {
    enqueueAssetMatches(fs.readFileSync(srcPath, 'utf-8'));
  }
}

// 2. Copy favicons
for (const f of ['favicon.ico', 'favicon.png', 'favicon-48x48.png', 'favicon-192x192.png']) {
  copyFileSafe(f);
}

// 3. Copy /game asset directories (skipping verified 0-ref legacy folders to stay safely under 1,500 files)
copyDir(path.join(DIST, 'quest-assets'), path.join(UPLOAD_DIR, 'quest-assets'), [
  'quest-assets/webtoon/sheets',
  'quest-assets/webtoon/buildings',
  'quest-assets/webtoon/items',
  'quest-assets/webtoon/props',
  'quest-assets/snshero/buildings',
  'quest-assets/img/2',
  'quest-assets/img/3',
]);
copyDir(path.join(DIST, 'dia-assets'), path.join(UPLOAD_DIR, 'dia-assets'));
copyDir(path.join(DIST, 'hs-assets', 'upper-hd'), path.join(UPLOAD_DIR, 'hs-assets', 'upper-hd'));
copyDir(path.join(DIST, 'hs-assets', 'bosses'), path.join(UPLOAD_DIR, 'hs-assets', 'bosses'));
copyDir(path.join(DIST, 'hs-assets', 'brand'), path.join(UPLOAD_DIR, 'hs-assets', 'brand'));

// 4. Copy ONLY the 13 hs-assets/characters/cutouts files referenced by /game
const USED_CHAR_CUTOUTS = [
  'hs-assets/characters/cutouts/011_Ignis.webp',
  'hs-assets/characters/cutouts/023_Sylphid.webp',
  'hs-assets/characters/cutouts/034_Ysela.webp',
  'hs-assets/characters/cutouts/042_Elwin.webp',
  'hs-assets/characters/cutouts/044_Kaze.webp',
  'hs-assets/characters/cutouts/046_Rondol.webp',
  'hs-assets/characters/cutouts/047_Gilgamesh.webp',
  'hs-assets/characters/cutouts/048_Robinyard.webp',
  'hs-assets/characters/cutouts/051_Walker.webp',
  'hs-assets/characters/cutouts/060_Death_Knight_Artus.webp',
  'hs-assets/characters/cutouts/063_Eliana.webp',
  'hs-assets/characters/cutouts/064_Titania.webp',
  'hs-assets/characters/cutouts/090_Pegasus.webp',
];
for (const rel of USED_CHAR_CUTOUTS) {
  copyFileSafe(rel);
}
copyFileSafe('quest-assets/webtoon/sheets/scarecrow.webp');

// 5. Rewrite root-relative paths inside bundled JS/CSS/JSON
rewriteRootPathsInTextFiles(path.join(UPLOAD_DIR, 'assets'));
rewriteRootPathsInTextFiles(path.join(UPLOAD_DIR, 'quest-assets'));

// 6. Write CrazyGames-compliant root index.html
const cgHtml = buildCrazyGamesHtml(rawGameHtml);
fs.writeFileSync(path.join(UPLOAD_DIR, 'index.html'), cgHtml, 'utf-8');

const stats = countFilesAndBytes(UPLOAD_DIR);

// Check CrazyGames hard caps
const FILE_LIMIT = 1500;
const SIZE_LIMIT_MB = 250;
if (stats.files > FILE_LIMIT) {
  console.error(`ERROR: CrazyGames file limit exceeded (${stats.files} > ${FILE_LIMIT})`);
  process.exit(1);
}
if (stats.mb > SIZE_LIMIT_MB) {
  console.error(`ERROR: CrazyGames size limit exceeded (${stats.mb} MB > ${SIZE_LIMIT_MB} MB)`);
  process.exit(1);
}

// 7. Create ZIP archive
fs.rmSync(ZIP_PATH, { force: true });
execSync(`cd "${UPLOAD_DIR}" && zip -qr "${ZIP_PATH}" .`);
const zipMb = +(fs.statSync(ZIP_PATH).size / (1024 * 1024)).toFixed(2);

console.log(
  JSON.stringify(
    {
      uploadDir: UPLOAD_DIR,
      zipPath: ZIP_PATH,
      files: stats.files,
      fileLimit: FILE_LIMIT,
      uncompressedMb: stats.mb,
      sizeLimitMb: SIZE_LIMIT_MB,
      zipMb,
      compliant: true,
    },
    null,
    2,
  ),
);
