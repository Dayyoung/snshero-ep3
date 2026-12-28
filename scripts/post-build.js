import fs from 'fs';
import path from 'path';
import { generateAllSeoPages } from './generate-seo-pages.mjs';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const publicDir = path.join(rootDir, 'public');

console.log('[post-build] Running streamlined post-build enhancements...');

if (!fs.existsSync(distDir)) {
  fs.mkdirSync(distDir, { recursive: true });
}

// 1. Detect primary game entry script from dist/game.html or dist/index.html
let entryScript = '';
for (const name of ['game.html', 'index.html']) {
  const htmlPath = path.join(distDir, name);
  if (fs.existsSync(htmlPath)) {
    const htmlContent = fs.readFileSync(htmlPath, 'utf8');
    const match = htmlContent.match(/\/assets\/((?:main|game)-[A-Za-z0-9_-]+\.js)/);
    if (match?.[1]) {
      entryScript = `/assets/${match[1]}`;
      break;
    }
  }
}

// 2. Generate version.json
const buildTimestamp = Date.now();
const versionData = {
  version: `2.1.0-${buildTimestamp}`,
  buildTime: new Date(buildTimestamp).toISOString(),
  buildTimestamp,
  service: 'snshero-revolution',
  minRequiredVersion: '2.0.0',
  entryScript: entryScript || '/assets/main.js',
};
fs.writeFileSync(path.join(distDir, 'version.json'), JSON.stringify(versionData, null, 2), 'utf8');
if (fs.existsSync(publicDir)) {
  fs.writeFileSync(path.join(publicDir, 'version.json'), JSON.stringify(versionData, null, 2), 'utf8');
}

// 3. Copy metadata.json if present
const metaSource = path.join(rootDir, 'metadata.json');
if (fs.existsSync(metaSource)) {
  fs.copyFileSync(metaSource, path.join(distDir, 'metadata.json'));
  if (fs.existsSync(publicDir)) {
    fs.copyFileSync(metaSource, path.join(publicDir, 'metadata.json'));
  }
}

// 4. Mirror clean URL directories (/game/, /stone/, /promo/, /book/, /novel/, /webtoon/, /sns/) with absolute root paths
const ensureAbsoluteAssetPaths = (html) =>
  html
    .replace(/(src|href)=["']\.\/assets\//g, '$1="/assets/')
    .replace(/(src|href)=["']assets\//g, '$1="/assets/')
    .replace(/(src|href)=["']\.\/game-manifest\.json/g, '$1="/game-manifest.json')
    .replace(/(src|href)=["']\.\/manifest\.json/g, '$1="/manifest.json')
    .replace(/(src|href)=["']\.\/favicon\.png/g, '$1="/favicon.png')
    .replace(/(src|href)=["']\.\/hs-assets\//g, '$1="/hs-assets/')
    .replace(/(src|href)=["']\.\/quest-assets\//g, '$1="/quest-assets/')
    .replace(/(src|href)=["']\.\/slot-runtime\//g, '$1="/slot-runtime/')
    .replace(/(src|href)=["']\.\/novel-assets\//g, '$1="/novel-assets/')
    .replace(/(src|href)=["']\.\/webtoon-assets\//g, '$1="/webtoon-assets/');

// Remove retired /dia build outputs when emptyOutDir is false
fs.rmSync(path.join(distDir, 'dia.html'), { force: true });
fs.rmSync(path.join(distDir, 'dia'), { recursive: true, force: true });

for (const page of ['game', 'stone', 'quest', 'slot', 'promo', 'round', 'book', 'novel', 'webtoon', 'sns', 'community', 'license']) {
  const htmlPath = path.join(distDir, `${page}.html`);
  if (!fs.existsSync(htmlPath)) continue;
  const fixed = ensureAbsoluteAssetPaths(fs.readFileSync(htmlPath, 'utf8'));
  fs.writeFileSync(htmlPath, fixed, 'utf8');
  const dirPath = path.join(distDir, page);
  fs.mkdirSync(dirPath, { recursive: true });
  fs.writeFileSync(path.join(dirPath, 'index.html'), fixed, 'utf8');

  // Mirror /promo.html -> /promotion/index.html & /promotion.html for canonical /promotion URL
  if (page === 'promo') {
    const promotionDir = path.join(distDir, 'promotion');
    fs.mkdirSync(promotionDir, { recursive: true });
    fs.writeFileSync(path.join(promotionDir, 'index.html'), fixed, 'utf8');
    fs.writeFileSync(path.join(distDir, 'promotion.html'), fixed, 'utf8');
  }
}

// 4b. Mirror /quest-<slug>.html -> /game/<slug>/index.html AND /quest/<slug>/index.html for clean GitHub Pages URLs
for (const slug of ['library', 'cinema', 'slot', 'lastwar', 'slime-race']) {
  const htmlPath = path.join(distDir, `quest-${slug}.html`);
  if (!fs.existsSync(htmlPath)) continue;
  const fixed = ensureAbsoluteAssetPaths(fs.readFileSync(htmlPath, 'utf8'));
  fs.writeFileSync(htmlPath, fixed, 'utf8');
  for (const prefix of ['game', 'quest']) {
    const subDir = path.join(distDir, prefix, slug);
    fs.mkdirSync(subDir, { recursive: true });
    fs.writeFileSync(path.join(subDir, 'index.html'), fixed, 'utf8');
  }
}

// 5. Static /mcp discovery fallback for GitHub Pages (on Vite/Node servers, mcp-arena-server-plugin handles live JSON-RPC)
const mcpDir = path.join(distDir, 'mcp');
fs.mkdirSync(mcpDir, { recursive: true });
const mcpGuideSrc = path.join(publicDir, 'mcp-guide.md');
if (fs.existsSync(mcpGuideSrc)) {
  fs.copyFileSync(mcpGuideSrc, path.join(mcpDir, 'guide.md'));
}
fs.writeFileSync(
  path.join(mcpDir, 'index.html'),
  `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SNSHero /mcp Protocol Discovery</title>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-MT60DTV1KJ"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    if (!/^(localhost|127\\.0\\.0\\.1|.*\\.ts\\.net)$/i.test(location.hostname) || /[?&]ga_debug=1\\b/.test(location.search)) {
      gtag('config', 'G-MT60DTV1KJ');
      gtag('config', 'AW-980426001');
    }
  </script>
</head>
<body style="background:#090d16;color:#fdfcfc;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;padding:24px;line-height:1.6;">
  <h1 style="font-size:18px;margin:0 0 12px;color:#fcd34d;">SNSHero /mcp Arena Server Discovery</h1>
  <p style="font-size:13px;color:#d6d3d1;margin:0 0 16px;">정적 호스팅(GitHub Pages) 경로입니다. 실시간 JSON-RPC 2.0 <code>POST /mcp</code> 대결은 로컬/노드 MCP 서버(<code>npm run mcp:http</code> 또는 <code>http://localhost:3000/mcp</code>) 및 <a href="/sns" style="color:#38bdf8;">/sns 벤치마크 &amp; 시뮬레이터 허브</a>에서 지원됩니다.</p>
  <ul style="font-size:13px;">
    <li><a href="/sns" style="color:#34d399;">/sns — AI 지능 1,000판 벤치마크 &amp; 100점 평가 리포트 열기</a></li>
    <li><a href="/mcp-guide.md" style="color:#fcd34d;">/mcp-guide.md — AI 전달용 MCP 플레이 &amp; 채점 지침서 (Markdown)</a></li>
    <li><a href="/data/mcp-benchmark-store.json" style="color:#a78bfa;">/data/mcp-benchmark-store.json — 벤치마크 리더보드 원본 JSON</a></li>
  </ul>
</body>
</html>`,
  'utf8',
);

// 6. Smart 404.html clean-URL & case-insensitive route normalizer for GitHub Pages
fs.writeFileSync(
  path.join(distDir, '404.html'),
  `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <title>Redirecting... | SNSHero</title>
  <script>
    (function () {
      var p = (window.location.pathname || '/').replace(/\\/+$/, '').toLowerCase();
      var q = window.location.search || '';
      var h = window.location.hash || '';
      var routes = {
        '/sns': '/sns',
        '/benchmark': '/sns',
        '/arena': '/sns',
        '/mcp/guide': '/mcp-guide.md',
        '/mcp/guide.md': '/mcp-guide.md',
        '/promo': '/',
        '/promo.html': '/',
        '/promotion': '/',
        '/promotion.html': '/',
        '/home': '/',
        '/main': '/',
        '/play': '/game',
        '/quest': '/game',
        '/quest.html': '/game',
        '/card': '/game',
        '/card.html': '/game',
        '/card-play': '/game',
        '/ranking': '/game',
        '/setting': '/game',
        '/deck': '/game?open=collection',
        '/animation': '/webtoon',
        '/cinema': '/webtoon',
        '/movie': '/webtoon',
        '/book': '/book',
        '/novel': '/book',
        '/webtoon': '/webtoon',
        '/game': '/game',
        '/round': '/round',
        '/round.html': '/round',
        '/dia': '/game',
        '/dia.html': '/game',
        '/game/library': '/game/library/',
        '/game/cinema': '/game/cinema/',
        '/game/slot': '/game/slot/',
        '/game/lastwar': '/game/lastwar/',
        '/game/slime-race': '/game/slime-race/',
        '/quest': '/quest',
        '/quest/library': '/quest/library/',
        '/quest/cinema': '/quest/cinema/',
        '/quest/slot': '/quest/slot/',
        '/quest/lastwar': '/quest/lastwar/',
        '/quest/slime-race': '/quest/slime-race/',
        '/community': '/community',
        '/license': '/license',
        '/privacy': '/license'
      };
      if (routes[p] && routes[p] !== window.location.pathname) {
        var dest = routes[p];
        if (q) {
          dest += (dest.indexOf('?') >= 0 ? '&' : '?') + q.slice(1);
        }
        window.location.replace(dest + h);
        return;
      }
      if (p === '/shop' || p.indexOf('/shop/') === 0) {
        window.location.replace('/game?open=shop' + (q ? '&' + q.slice(1) : ''));
        return;
      }
      if (p.indexOf('/deck/') === 0) {
        window.location.replace('/game?open=collection' + (q ? '&' + q.slice(1) : ''));
        return;
      }
      if (
        p.indexOf('/dia/') === 0 ||
        p.indexOf('/play/') === 0 ||
        p.indexOf('/card-play/') === 0 ||
        p.indexOf('/ranking/') === 0 ||
        p.indexOf('/setting/') === 0
      ) {
        window.location.replace('/game' + q + h);
        return;
      }
      if (
        p.indexOf('/animation/') === 0 ||
        p.indexOf('/cinema/') === 0 ||
        p.indexOf('/movie/') === 0
      ) {
        window.location.replace('/webtoon' + q + h);
        return;
      }
      if (
        p === '/reddit' || p.indexOf('/reddit/') === 0 ||
        p.indexOf('/r/') === 0 ||
        p.indexOf('/home/') === 0 ||
        p.indexOf('/main/') === 0 ||
        p === '/wiki' ||
        p === '/bench' || p.indexOf('/bench/') === 0
      ) {
        window.location.replace('/' + q + h);
        return;
      }
      if (p.indexOf('/sns/') === 0) {
        window.location.replace('/sns' + q + h);
        return;
      }
    })();
  </script>
</head>
<body style="background:#090d16;color:#fdfcfc;font-family:ui-monospace,monospace;padding:32px;">
  <p>요청하신 경로를 찾을 수 없습니다. 주요 페이지로 이동하세요:</p>
  <ul>
    <li><a href="/" style="color:#fcd34d;">/ — 눈히어로 공식 게임 소개 (액션 RPG)</a></li>
    <li><a href="/game" style="color:#38bdf8;">/game — 눈히어로 40화 무설치 정통 액션 RPG</a></li>
    <li><a href="/book" style="color:#a78bfa;">/book — 카단의 여정 웹소설 40화</a></li>
    <li><a href="/webtoon" style="color:#fb7185;">/webtoon — 공식 보이스 웹툰 40화</a></li>
    <li><a href="/community" style="color:#34d399;">/community — 공식 커뮤니티 &amp; 공략</a></li>
  </ul>
</body>
</html>`,
  'utf8',
);

// 7. Generate Legacy 200 Redirects + 192 Bilingual Programmatic SEO Pages & Sitemap
generateAllSeoPages({ rootDir, distDir, publicDir });

console.log('[post-build] Streamlined post-build completed (/, /game, /sns, /book, /webtoon, /mcp, /en/*, /wiki/* + 404 router).');
