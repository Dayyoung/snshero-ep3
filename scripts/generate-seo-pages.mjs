import fs from 'fs';
import path from 'path';

const SITE_ORIGIN = 'https://snshero.com';
const GA_MEASUREMENT_ID = 'G-MT60DTV1KJ';
const GOOGLE_ADS_ID = 'AW-980426001';
const TODAY_ISO = new Date().toISOString().slice(0, 10);

// Root-level static HTML files served at 200 OK without trailing slash on GitHub Pages.
// All directory-based routes (written as <path>/index.html) MUST use trailing slashes
// so GitHub Pages returns 200 OK directly instead of a 301 redirect loop.
const EXTENSIONLESS_ROOT_PATHS = new Set(['/', '/game', '/book', '/webtoon', '/sns', '/community', '/license']);

function toCanonicalPath(urlPath) {
  if (!urlPath || urlPath === '/') return '/';
  const cleaned = `/${String(urlPath).replace(/^\/+|\/+$/g, '')}`;
  if (EXTENSIONLESS_ROOT_PATHS.has(cleaned)) return cleaned;
  return `${cleaned}/`;
}

const GA_HEAD_SNIPPET = `  <!-- Google tag (gtag.js) - GA4 + Google Ads snshero.com -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    if (!/^(localhost|127\\.0\\.0\\.1|.*\\.ts\\.net)$/i.test(location.hostname) || /[?&]ga_debug=1\\b/.test(location.search)) {
      gtag('config', '${GA_MEASUREMENT_ID}');
      gtag('config', '${GOOGLE_ADS_ID}');
    }
  </script>`;

const FAVICON_VERSION = '20261127';
const FAVICON_HEAD_SNIPPET = `  <link rel="icon" href="/favicon.ico?v=${FAVICON_VERSION}" sizes="48x48" />
  <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png?v=${FAVICON_VERSION}" />
  <link rel="icon" type="image/png" sizes="96x96" href="/favicon-96x96.png?v=${FAVICON_VERSION}" />
  <link rel="icon" type="image/png" sizes="192x192" href="/favicon-192x192.png?v=${FAVICON_VERSION}" />
  <link rel="apple-touch-icon" sizes="192x192" href="/hs-assets/brand/pwa-icon-192.png?v=20261223" />`;

const GLOBAL_SHOWCASE_LOCALES = [
  {
    langCode: 'ja',
    path: '/ja/',
    hreflang: 'ja',
    htmlLang: 'ja',
    ogLocale: 'ja_JP',
    label: '日本語',
    title: 'SNSHero : カダンの旅 (눈히어로) — オリジナル作品ベースのインストール不要アクションRPG | 公式サイト',
    description:
      'ダウンロード・登録不要で今すぐブラウザで遊べる本格アクションRPG！カダンとなって40話のオープンワールド・タワーウェーブ戦闘・エルウィン拠点村を冒険。美しいキャラクターデザインと10曲のオリジナルOST、片手AUTO成長対応。',
    h1: 'SNSHero : カダンの旅 — オリジナル作品ベース・インストール不要アクションRPG',
    lead: 'カダン自身となって40話の大叙事詩を体験するブラウザアクションRPG。フィールド冒険・タワー戦闘・エルウィン拠点村、美しい7頭身イラストと10曲のオリジナルOSTを登録なしで今すぐ無料で楽しめます。',
    playCta: '⚔️ 今すぐ無料でプレイ (/game)',
    gameHref: '/game?lang=ja',
    guideHref: '/en/community/',
    codexHref: '/en/book/',
  },
  {
    langCode: 'zh-CN',
    path: '/zh-cn/',
    hreflang: 'zh-Hans',
    htmlLang: 'zh-CN',
    ogLocale: 'zh_CN',
    label: '简体中文',
    title: 'SNSHero : 卡丹的旅程 — 原创剧情免下载正统动作RPG | 官方网站',
    description:
      '无需安装与注册，浏览器即刻畅玩原创正统动作RPG！化身卡丹体验40话开放世界、高塔波次战斗与艾尔温基地村，更有精美角色立绘、10首原创OST原声带与单手AUTO自动成长。',
    h1: 'SNSHero : 卡丹的旅程 — 原创剧情免下载正统动作RPG',
    lead: '化身主角卡丹亲历40话原创史诗！自由探索开放世界与坐骑、挑战高塔波次与Boss、畅游艾尔温基地村与10首原创OST，电脑与手机浏览器即点即玩。',
    playCta: '⚔️ 立即免费开玩 (/game)',
    gameHref: '/game?lang=zh-CN',
    guideHref: '/en/community/',
    codexHref: '/en/book/',
  },
  {
    langCode: 'zh-TW',
    path: '/zh-tw/',
    hreflang: 'zh-Hant',
    htmlLang: 'zh-TW',
    ogLocale: 'zh_TW',
    label: '繁體中文',
    title: 'SNSHero : 卡丹的旅程 — 原創劇情免下載正統動作RPG | 官方網站',
    description:
      '免安裝免註冊，瀏覽器立即暢玩原創正統動作RPG！化身卡丹體驗40話開放世界、高塔波次戰鬥與艾爾溫基地村，收錄精美角色設計、10首原創OST與單手AUTO自動成長。',
    h1: 'SNSHero : 卡丹的旅程 — 原創劇情免下載正統動作RPG',
    lead: '化身主角卡丹親歷40話原創史詩！暢玩開放世界騎乘探險、高塔波次與免費拉霸必殺技、艾爾溫基地村與10首原創OST，免下載立即遊玩。',
    playCta: '⚔️ 立即免費暢玩 (/game)',
    gameHref: '/game?lang=zh-TW',
    guideHref: '/en/community/',
    codexHref: '/en/book/',
  },
  {
    langCode: 'es',
    path: '/es/',
    hreflang: 'es',
    htmlLang: 'es',
    ogLocale: 'es_ES',
    label: 'Español',
    title: 'SNSHero : El Viaje de Kadan — RPG de Acción Original Gratis en Navegador (Sin Descarga)',
    description:
      '¡Juega gratis en tu navegador sin descargar ni registrarte! Conviértete en Kadan en un RPG de acción de 40 episodios: mundo abierto con monturas, combates de torre por oleadas, aldea base de Elwin, arte espectacular y 10 pistas OST originales.',
    h1: 'SNSHero : El Viaje de Kadan — RPG de Acción Original en Navegador',
    lead: 'Vive los 40 episodios de la historia original como Kadan junto a Silia, Ignis y Grimli. Explora el mundo abierto, conquista la torre y disfruta de 10 temas OST originales gratis y sin instalación.',
    playCta: '⚔️ Jugar Gratis Ahora (/game)',
    gameHref: '/game?lang=es',
    guideHref: '/en/community/',
    codexHref: '/en/book/',
  },
  {
    langCode: 'fr',
    path: '/fr/',
    hreflang: 'fr',
    htmlLang: 'fr',
    ogLocale: 'fr_FR',
    label: 'Français',
    title: 'SNSHero : Le Voyage de Kadan — Action-RPG Original Gratuit sur Navigateur (Sans Téléchargement)',
    description:
      "Jouez gratuitement dans votre navigateur sans téléchargement ni inscription ! Incarnez Kadan dans un Action-RPG original en 40 épisodes : monde ouvert, combats de tour par vagues, village d'Elwin et 10 pistes OST originales.",
    h1: 'SNSHero : Le Voyage de Kadan — Action-RPG Original sur Navigateur',
    lead: "Vivez les 40 épisodes de la saga originale dans la peau de Kadan aux côtés de Silia, Ignis et Grimli. Explorez le monde ouvert, affrontez des boss épiques et profitez de 10 pistes OST originales sans installation.",
    playCta: '⚔️ Jouer Gratuitement (/game)',
    gameHref: '/game?lang=fr',
    guideHref: '/en/community/',
    codexHref: '/en/book/',
  },
  {
    langCode: 'de',
    path: '/de/',
    hreflang: 'de',
    htmlLang: 'de',
    ogLocale: 'de_DE',
    label: 'Deutsch',
    title: 'SNSHero : Kadans Reise — Kostenloses Original-Story Action-RPG im Browser (Ohne Download)',
    description:
      'Sofort kostenlos im Browser spielen ohne Download oder Anmeldung! Erlebe als Kadan ein 40-Episoden Action-RPG mit offener Welt, Turm-Wellenkämpfen, Elwin-Basisdorf, ausdrucksstarkem Charakterdesign und 10 Original-OST-Tracks.',
    h1: 'SNSHero : Kadans Reise — Kostenloses Action-RPG im Browser',
    lead: 'Schlüpfe in die Rolle von Kadan und erlebe die 40-teilige Original-Saga mit Silia, Ignis und Grimli. Offene Welt, Turm-Action, Elwin-Dorf und 10 Original-OST-Tracks — direkt im Browser ohne Download.',
    playCta: '⚔️ Jetzt Kostenlos Spielen (/game)',
    gameHref: '/game?lang=de',
    guideHref: '/en/community/',
    codexHref: '/en/book/',
  },
  {
    langCode: 'pt',
    path: '/pt/',
    hreflang: 'pt',
    htmlLang: 'pt',
    ogLocale: 'pt_BR',
    label: 'Português',
    title: 'SNSHero : A Jornada de Kadan — Action RPG Original Grátis no Navegador (Sem Download)',
    description:
      'Jogue grátis direto no navegador sem download ou cadastro! Torne-se Kadan em um Action RPG de 40 episódios com mundo aberto, batalhas de torre em ondas, Vila Base de Elwin, arte marcante e 10 faixas de OST original.',
    h1: 'SNSHero : A Jornada de Kadan — Action RPG Original no Navegador',
    lead: 'Viva os 40 episódios da saga original como Kadan ao lado de Silia, Ignis e Grimli. Explore o mundo aberto, enfrente ondas e chefes na torre e curta 10 faixas de OST original sem instalação.',
    playCta: '⚔️ Jogar Grátis Agora (/game)',
    gameHref: '/game?lang=pt',
    guideHref: '/en/community/',
    codexHref: '/en/book/',
  },
  {
    langCode: 'ru',
    path: '/ru/',
    hreflang: 'ru',
    htmlLang: 'ru',
    ogLocale: 'ru_RU',
    label: 'Русский',
    title: 'SNSHero : Путь Кадана — Бесплатная браузерная Action RPG по оригинальному сюжету (Без скачивания)',
    description:
      'Играйте бесплатно прямо в браузере без установки и регистрации! Станьте Каданом в 40-серийной Action RPG: открытый мир с транспортом, волны башни, деревня Элвин, выразительный арт и 10 оригинальных OST-треков.',
    h1: 'SNSHero : Путь Кадана — Бесплатная браузерная Action RPG',
    lead: 'Пройдите 40 глав оригинальной саги в роли Кадана вместе с Силией, Игнисом и Гримли. Открытый мир, штурм башни, деревня Элвин и 10 оригинальных OST-треков прямо в браузере.',
    playCta: '⚔️ Играть Бесплатно (/game)',
    gameHref: '/game?lang=ru',
    guideHref: '/en/community/',
    codexHref: '/en/book/',
  },
];

const SHOWCASE_HREFLANGS = [
  { hreflang: 'ko', path: '/' },
  { hreflang: 'en', path: '/en/' },
  ...GLOBAL_SHOWCASE_LOCALES.map((l) => ({ hreflang: l.hreflang, path: l.path })),
  { hreflang: 'x-default', path: '/en/' },
];

function renderHreflangLinks(alternates) {
  return alternates
    .map((a) => `<link rel="alternate" hreflang="${a.hreflang}" href="${SITE_ORIGIN}${a.path}" />`)
    .join('\n  ');
}

const FACTIONS = [
  {
    slug: 'faction-human',
    cardClass: 'PRIEST',
    heroKo: '카단',
    heroEn: 'Kadan',
    titleKo: '인간종족 · 성기사 카단 25종 카드 도감 & 수호 회복 덱 공략',
    titleEn: 'Human Faction · Paladin Kadan 25-Card Codex & Control Deck Guide',
    nameKo: '인간종족 (라이트헤븐)',
    nameEn: 'Human Faction (Lighthaven)',
    powerKo: '설원의 치유 (2마나: 생명력 +2 회복)',
    powerEn: 'Snowfield Heal (2 Mana: Restore +2 Health)',
    portrait: '/hs-assets/characters/cutouts/041_Kadan.webp',
    strategyKo:
      '성기사 카단이 이끄는 인간종족은 생명력 회복·최대 체력 증폭·적 하수인 제압 주문으로 중후반 전장을 지배하는 정통 컨트롤 & 버프 진영입니다. 스토리모드에서 핵심 수호병 3장을 모으면 3배 각성 체력으로 난공불락의 성벽을 구축할 수 있습니다.',
    strategyEn:
      'Led by Paladin Kadan of Elwin Village, the Human Faction dominates mid-to-late board states through healing synergies, max-Health buffs, and high-value removal spells. Collecting 3 copies in Story Mode unlocks 3x Awakened stats for an unbreakable frontline.',
  },
  {
    slug: 'faction-water',
    cardClass: 'MAGE',
    heroKo: '포세이돈',
    heroEn: 'Poseidon',
    titleKo: '물종족 · 바다신 포세이돈 25종 카드 도감 & 빙결 주문 덱 공략',
    titleEn: 'Water Faction · Sea God Poseidon 25-Card Codex & Freeze Spell Deck Guide',
    nameKo: '물종족 (심연 해역)',
    nameEn: 'Water Faction (Abyssal Sea)',
    powerKo: '심해 수압탄 (2마나: 피해 1)',
    powerEn: 'Abyssal Waterbolt (2 Mana: Deal 1 damage)',
    portrait: '/hs-assets/characters/cutouts/010_Poseidon.webp',
    strategyKo:
      '바다신 포세이돈의 물종족은 광역 빙결(Freeze)과 강력한 직격 수압·해일 주문으로 적의 공격 템포를 완전히 묶고 일격에 마무리하는 주문 컨트롤 & 번(Burn) 진영입니다.',
    strategyEn:
      'Commanded by Sea God Poseidon, the Water Faction locks down enemy boards with AoE Freeze mechanics while unleashing high-damage tidal spells and precision burst finishers.',
  },
  {
    slug: 'faction-fire',
    cardClass: 'WARRIOR',
    heroKo: '이그니스',
    heroEn: 'Ignis',
    titleKo: '불종족 · 태양황제 이그니스 25종 카드 도감 & 무기 격노 덱 공략',
    titleEn: 'Fire Faction · Sun Emperor Ignis 25-Card Codex & Weapon Enrage Guide',
    nameKo: '불종족 (불꽃 궁정)',
    nameEn: 'Fire Faction (Flame Court)',
    powerKo: '태양 갑주 (2마나: 방어도 +2)',
    powerEn: 'Solar Aegis (2 Mana: Gain +2 Armor)',
    portrait: '/hs-assets/characters/cutouts/011_Ignis.webp',
    strategyKo:
      '태양황제 이그니스의 불종족은 두터운 방어도 누적과 강력한 화염 대검 무기, 피해를 입을수록 공격력이 폭발하는 격노(Enrage)·돌진 시너지로 적 영웅을 압살하는 공방 일체형 진영입니다.',
    strategyEn:
      'Ruled by Sun Emperor Ignis, the Fire Faction stacks resilient Armor while wielding heavy flame weapons, Charge finishers, and Enrage minions whose Attack skyrockets upon taking damage.',
  },
  {
    slug: 'faction-wind',
    cardClass: 'HUNTER',
    heroKo: '바람신 토람',
    heroEn: 'Wind God Toram',
    titleKo: '바람종족 · 바람신 토람 25종 카드 도감 & 초고속 어그로 덱 공략',
    titleEn: 'Wind Faction · Wind God Toram 25-Card Codex & Tempo Aggro Deck Guide',
    nameKo: '바람종족 (폭풍 바람섬)',
    nameEn: 'Wind Faction (Storm Wind Isle)',
    powerKo: '폭풍 저격 (2마나: 적 영웅에게 피해 2)',
    powerEn: 'Tempest Snipe (2 Mana: Deal 2 damage to enemy Hero)',
    portrait: '/hs-assets/characters/cutouts/030_Wind_God_Toram.webp',
    strategyKo:
      '바람신 토람의 바람종족은 매 턴 적 본체를 꿰뚫는 폭풍 저격과 속공·비밀 함정·야수 연계로 상대가 후반 플랜을 완성하기 전에 승부를 결정짓는 초고속 템포 어그로 진영입니다.',
    strategyEn:
      'Guided by Wind God Toram, the Wind Faction pressures the enemy Hero relentlessly every turn with Tempest Snipe, Charge strikers, tactical Secrets, and beast tribe synergies.',
  },
  {
    slug: 'faction-earth',
    cardClass: 'PALADIN',
    heroKo: '콜로서스',
    heroEn: 'Colossus',
    titleKo: '땅종족 · 태고거신 콜로서스 25종 카드 도감 & 천상의 보호막 덱 공략',
    titleEn: 'Earth Faction · Ancient Colossus 25-Card Codex & Divine Shield Midrange Guide',
    nameKo: '땅종족 (대지 성채)',
    nameEn: 'Earth Faction (Earth Bastion)',
    powerKo: '성채 수호병 소집 (2마나: 1/1 수호병 소환)',
    powerEn: 'Bastion Call (2 Mana: Summon a 1/1 Guardian)',
    portrait: '/hs-assets/characters/cutouts/040_Colossus.webp',
    strategyKo:
      '태고거신 콜로서스의 땅종족은 매 턴 토큰 수호병을 전개하고 천상의 보호막(Divine Shield)과 전체 공격력/체력 축복 버프를 씌워 필드 교환비를 압도하는 정석 미드레인지 진영입니다.',
    strategyEn:
      'Anchored by Ancient Colossus, the Earth Faction floods the board with Bastion tokens and fortifies allies with Divine Shields and potent stat-buff blessings for unbeatable trades.',
  },
  {
    slug: 'faction-undead',
    cardClass: 'ROGUE',
    heroKo: '아르투스',
    heroEn: 'Artus',
    titleKo: '언데드종족 · 데스나이트 아르투스 25종 카드 도감 & 연계 암살 덱 공략',
    titleEn: 'Undead Faction · Death Knight Artus 25-Card Codex & Combo Miracle Guide',
    nameKo: '언데드종족 (섀도우렐름)',
    nameEn: 'Undead Faction (Shadow Realm)',
    powerKo: '섀도우 단검술 (2마나: 1/2 단검 장착)',
    powerEn: 'Shadow Blades (2 Mana: Equip a 1/2 Dagger)',
    portrait: '/hs-assets/characters/cutouts/060_Death_Knight_Artus.webp',
    strategyKo:
      '데스나이트 섭정 아르투스의 언데드종족은 0~2코스트 저비용 주문과 연계(Combo) 키워드, 무기 강화 및 은신 암살자를 폭발적으로 연결해 단 한 턴에 전세를 뒤집는 하이엔드 템포·미라클 진영입니다.',
    strategyEn:
      'Commanded by Regent Death Knight Artus, the Undead Faction chains low-cost spells, Combo burst triggers, poisoned blades, and Stealth assassins for explosive one-turn swings.',
  },
  {
    slug: 'faction-elf',
    cardClass: 'SHAMAN',
    heroKo: '에일라',
    heroEn: 'Aila',
    titleKo: '엘프종족 · 대마도사 에일라 25종 카드 도감 & 정령석 질풍 덱 공략',
    titleEn: 'Elf Faction · Archmage Aila 25-Card Codex & Spirit Stone Windfury Guide',
    nameKo: '엘프종족 (달빛 실반)',
    nameEn: 'Elf Faction (Moonlit Sylvan)',
    powerKo: '정령석 소환 (2마나: 무작위 기본 정령석 소환)',
    powerEn: 'Summon Spirit Stone (2 Mana: Summon a random Spirit Totem)',
    portrait: '/hs-assets/characters/cutouts/070_Aila.webp',
    strategyKo:
      '초승달 대마도사 에일라의 엘프종족은 정령석 토템 전개, 마나 과부하(Overload)를 활용한 오버스탯 정령 소환, 그리고 질풍(Windfury)·전체 공격력 증폭 피니시로 순식간에 킬각을 잡는 하이브리드 진영입니다.',
    strategyEn:
      'Led by Crescent Archmage Aila, the Elf Faction summons Spirit Stones, cheats out over-statted elementals via Overload, and closes games instantly with Windfury and board-wide Attack surges.',
  },
  {
    slug: 'faction-dwarf',
    cardClass: 'WARLOCK',
    heroKo: '아이언포지',
    heroEn: 'Ironforge',
    titleKo: '드워프종족 · 황금거신 아이언포지 25종 카드 도감 & 드로우 위니/핸드락 공략',
    titleEn: 'Dwarf Faction · Golden Titan Ironforge 25-Card Codex & Card-Draw Deck Guide',
    nameKo: '드워프종족 (딥포지 공방)',
    nameEn: 'Dwarf Faction (Deepforge Foundry)',
    powerKo: '용광로 마력 전환 (2마나: 피해 2 입고 카드 1장 드로우)',
    powerEn: 'Foundry Tap (2 Mana: Take 2 damage and draw a card)',
    portrait: '/hs-assets/characters/cutouts/080_Ironforge.webp',
    strategyKo:
      '황금 거신병 아이언포지의 드워프종족은 영웅 능력으로 매 턴 패를 보충하여 저코스트 물량 공세(위니 덱) 또는 거대 거신병 전개(핸드 덱) 두 가지 극단적 메타를 모두 구사하는 최상위 티어 진영입니다.',
    strategyEn:
      'Powered by Golden Titan Ironforge, the Dwarf Faction converts Health into relentless card draw—enabling both hyper-fast swarming Zoo decks and massive Giant-fueled Hand control decks.',
  },
  {
    slug: 'faction-beast',
    cardClass: 'DRUID',
    heroKo: '펜릴',
    heroEn: 'Fenrir',
    titleKo: '동물종족 · 빙결늑대왕 펜릴 25종 카드 도감 & 마나 가속 램프 덱 공략',
    titleEn: 'Beastkin Faction · Frostwolf King Fenrir 25-Card Codex & Mana Ramp Guide',
    nameKo: '동물종족 (야성의 대지)',
    nameEn: 'Beastkin Faction (Wildlands)',
    powerKo: '영수 각성 (2마나: 이번 턴 공격력 +1, 방어도 +1)',
    powerEn: 'Primal Awakening (2 Mana: +1 Attack this turn and +1 Armor)',
    portrait: '/hs-assets/characters/cutouts/081_Fenrir.webp',
    strategyKo:
      '빙결늑대왕 펜릴의 동물종족은 마나 수정 가속(Ramp)으로 남들보다 빠르게 고코스트 고대 영수를 소환하고, 상황에 따라 두 가지 효과 중 하나를 고르는 선택(Choose One) 유연성으로 모든 상성에 대응하는 올라운더 진영입니다.',
    strategyEn:
      'Commanded by Frostwolf King Fenrir, the Beastkin Faction accelerates Mana crystals early to drop towering ancients ahead of curve while adapting on the fly with versatile Choose One cards.',
  },
];

function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cleanCardText(txt) {
  return String(txt || '')
    .replace(/<\/?b>/gi, '')
    .replace(/\$/g, '')
    .replace(/\[x\]/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function writeHtmlFile(distDir, urlPath, html) {
  const clean = urlPath.replace(/^\/+|\/+$/g, '');
  if (!clean) {
    fs.writeFileSync(path.join(distDir, 'index.html'), html, 'utf8');
    return;
  }
  const dir = path.join(distDir, clean);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
}

function injectHreflangIntoExistingHtml(htmlPath, koUrl, enUrl, customAlternates = null) {
  if (!fs.existsSync(htmlPath)) return;
  let html = fs.readFileSync(htmlPath, 'utf8');
  const normKo = toCanonicalPath(koUrl);
  const normEn = toCanonicalPath(enUrl);
  html = html.replace(/\s*<link rel="alternate" hreflang="[^"]*"[^>]*>\s*/gi, '\n  ');
  const alternates =
    customAlternates || [
      { hreflang: 'ko', path: normKo },
      { hreflang: 'en', path: normEn },
      { hreflang: 'x-default', path: normEn },
    ];
  const tags = renderHreflangLinks(alternates);
  html = html.replace(/(<link rel="canonical"[^>]*>)/i, `$1\n  ${tags}`);
  fs.writeFileSync(htmlPath, html, 'utf8');
}

function extractAssetTags(distHtml) {
  const links = (distHtml.match(/<link[^>]+href=["']\.?\/assets\/[^"']+["'][^>]*>/g) || []).map((t) =>
    t.replace(/href=(["'])\.\/assets\//g, 'href=$1/assets/'),
  );
  const scripts = (
    distHtml.match(/<script[^>]+src=["']\.?\/assets\/[^"']+["'][^>]*><\/script>/g) || []
  ).map((t) => t.replace(/src=(["'])\.\/assets\//g, 'src=$1/assets/'));
  return { links: links.join('\n  '), scripts: scripts.join('\n  ') };
}

function parseEnglishEpisodesMap(rootDir) {
  const filePath = path.join(rootDir, 'src/content/novelRawEpisodesEn.ts');
  if (!fs.existsSync(filePath)) return {};
  const raw = fs.readFileSync(filePath, 'utf8');
  const startIdx = raw.indexOf('{');
  const endIdx = raw.lastIndexOf('}');
  if (startIdx === -1 || endIdx === -1) return {};
  try {
    return JSON.parse(raw.slice(startIdx, endIdx + 1));
  } catch {
    return {};
  }
}

function extractMarkdownParagraphs(md, maxParagraphs = 3) {
  const lines = String(md || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(
      (l) =>
        l &&
        !l.startsWith('#') &&
        !l.startsWith('===') &&
        !l.startsWith('---') &&
        !/^https?:\/\/snshero\.com/i.test(l) &&
        !/want to play the card game/i.test(l) &&
        !/play now at the official site/i.test(l),
    );
  return lines.slice(0, maxParagraphs);
}

function buildRedirectHtml({ targetPath, canonicalPath, title }) {
  const canonicalUrl = `${SITE_ORIGIN}${canonicalPath}`;
  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
${GA_HEAD_SNIPPET}
  <meta http-equiv="refresh" content="0; url=${targetPath}" />
  <meta name="robots" content="noindex, follow" />
  <link rel="canonical" href="${canonicalUrl}" />
  <title>${escHtml(title)}</title>
  <script>
    (function () {
      var target = ${JSON.stringify(targetPath)};
      var incomingQ = window.location.search || '';
      var h = window.location.hash || '';
      if (incomingQ) {
        target += (target.indexOf('?') >= 0 ? '&' : '?') + incomingQ.slice(1);
      }
      window.location.replace(target + h);
    })();
  </script>
</head>
<body style="background:#120b06;color:#f8ebd2;font-family:sans-serif;padding:32px;text-align:center;">
  <p><a href="${targetPath}" style="color:#fcd34d;">${escHtml(canonicalUrl)}</a> 페이지로 이동합니다.</p>
</body>
</html>`;
}

function renderWikiShell({ lang, title, description, koPath, enPath, ogImage, jsonLdObj, bodyHtml }) {
  const isKo = lang === 'ko';
  const normKo = toCanonicalPath(koPath);
  const normEn = toCanonicalPath(enPath);
  const selfPath = isKo ? normKo : normEn;
  const canonicalUrl = `${SITE_ORIGIN}${selfPath}`;
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
${GA_HEAD_SNIPPET}
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="theme-color" content="#120b06" />
  <title>${escHtml(title)}</title>
  <meta name="description" content="${escHtml(description)}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
  <link rel="canonical" href="${canonicalUrl}" />
  <link rel="alternate" hreflang="ko" href="${SITE_ORIGIN}${normKo}" />
  <link rel="alternate" hreflang="en" href="${SITE_ORIGIN}${normEn}" />
  <link rel="alternate" hreflang="x-default" href="${SITE_ORIGIN}${normEn}" />
${FAVICON_HEAD_SNIPPET}
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="${isKo ? '눈히어로 (SNSHero.com)' : 'SNSHero.com'}" />
  <meta property="og:locale" content="${isKo ? 'ko_KR' : 'en_US'}" />
  <meta property="og:title" content="${escHtml(title)}" />
  <meta property="og:description" content="${escHtml(description)}" />
  <meta property="og:url" content="${canonicalUrl}" />
  <meta property="og:image" content="${SITE_ORIGIN}${ogImage}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escHtml(title)}" />
  <meta name="twitter:description" content="${escHtml(description)}" />
  <meta name="twitter:image" content="${SITE_ORIGIN}${ogImage}" />
  <script type="application/ld+json">${JSON.stringify(jsonLdObj)}</script>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body { margin: 0; background: #090d16; color: #fdfcfc; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Nanum Gothic', monospace; line-height: 1.65; overflow-x: hidden; }
    .wrap { max-width: 960px; margin: 0 auto; padding: 24px 16px 72px; }
    .topbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding-bottom: 16px; margin-bottom: 24px; border-bottom: 1px solid rgba(255,255,255,0.14); }
    .nav-links { display: flex; flex-wrap: wrap; gap: 8px; }
    .btn { display: inline-flex; align-items: center; justify-content: center; min-height: 46px; padding: 10px 16px; border-radius: 4px; border: 1px solid rgba(255,255,255,0.2); background: #201d1d; color: #fdfcfc; text-decoration: none; font-weight: 700; font-size: 13px; }
    .btn-cta { background: #f59e0b; color: #120b06; border-color: #fbbf24; font-size: 14px; }
    .eyebrow { color: #fcd34d; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
    h1 { font-size: clamp(22px, 5vw, 30px); line-height: 1.3; margin: 8px 0 12px; color: #ffffff; }
    h2 { font-size: 19px; color: #fde68a; margin: 32px 0 12px; padding-left: 10px; border-left: 3px solid #f59e0b; }
    .panel { background: #131824; border: 1px solid rgba(255,255,255,0.12); padding: 18px; margin: 16px 0; }
    .hero-banner { display: flex; flex-wrap: wrap; gap: 18px; align-items: center; }
    .hero-banner img { width: 96px; height: 96px; object-fit: contain; background: #090d16; border: 1px solid rgba(252,211,77,0.35); padding: 4px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; margin-top: 14px; }
    .card-box { background: #0d121d; border: 1px solid rgba(255,255,255,0.12); padding: 12px; display: flex; gap: 12px; align-items: flex-start; }
    .card-box img { width: 56px; height: 56px; object-fit: cover; border: 1px solid rgba(252,211,77,0.3); flex-shrink: 0; }
    .badge { display: inline-block; padding: 2px 6px; font-size: 11px; border-radius: 3px; background: #1e293b; color: #fcd34d; border: 1px solid rgba(252,211,77,0.3); margin-right: 4px; }
    .faction-nav { display: flex; flex-wrap: wrap; gap: 8px; margin: 16px 0; }
    .table-wrap { width: 100%; overflow-x: auto; margin: 14px 0; border: 1px solid rgba(255,255,255,0.12); background: #0d121d; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; text-align: left; }
    th, td { padding: 11px 12px; border-bottom: 1px solid rgba(255,255,255,0.1); vertical-align: top; }
    th { background: #131824; color: #fcd34d; font-weight: 700; white-space: nowrap; }
    .shot-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; margin: 16px 0; }
    .shot-box { background: #0d121d; border: 1px solid rgba(255,255,255,0.12); padding: 10px; }
    .shot-box img { width: 100%; height: auto; display: block; border: 1px solid rgba(255,255,255,0.1); }
    .faq-item { background: #131824; border: 1px solid rgba(255,255,255,0.12); padding: 14px 16px; margin: 10px 0; }
    .faq-item h3 { margin: 0 0 6px; font-size: 15px; color: #fde68a; }
    .faq-item p { margin: 0; font-size: 13px; color: #e2e8f0; }
    footer { margin-top: 44px; padding-top: 20px; border-top: 1px solid rgba(255,255,255,0.12); font-size: 12px; color: #a8a29e; }
  </style>
</head>
<body>
  <div class="wrap">
    <nav class="topbar" aria-label="SNSHero Navigation">
      <div class="nav-links">
        <a class="btn" href="${isKo ? '/' : '/en/'}">${isKo ? '공식 소개' : 'Showcase'}</a>
        <a class="btn btn-cta" href="${isKo ? '/game' : '/en/game/'}">${isKo ? '⚔️ 무설치 액션 RPG 바로 시작' : '⚔️ Play Action RPG Free Now'}</a>
        <a class="btn" href="${isKo ? '/wiki/guide/' : '/en/wiki/guide/'}">${isKo ? '액션 RPG 공략' : 'Action RPG Guide'}</a>
        <a class="btn" href="${isKo ? '/book' : '/en/book/'}">${isKo ? '웹소설 40화' : 'Web Novel'}</a>
        <a class="btn" href="${isKo ? '/webtoon' : '/en/webtoon/'}">${isKo ? '보이스 웹툰' : 'Webtoon'}</a>
      </div>
      <a class="btn" href="${isKo ? normEn : normKo}">${isKo ? '🌐 English' : '🌐 한국어'}</a>
    </nav>
    ${bodyHtml}
    <footer>
      <p>${isKo ? '추천 검색 가이드: ' : 'Action RPG Guides: '}<a href="${isKo ? '/free-browser-action-rpg/' : '/en/free-browser-action-rpg/'}" style="color:#fcd34d;">${isKo ? '무설치 웹 액션 RPG' : 'Free Browser Action RPG'}</a> · <a href="${isKo ? '/no-download-pixel-rpg/' : '/en/no-download-pixel-rpg/'}" style="color:#fcd34d;">${isKo ? '무설치 오픈월드·타워 RPG' : 'No-Download Pixel Action RPG'}</a> · <a href="${isKo ? '/wiki/guide/' : '/en/wiki/guide/'}" style="color:#fcd34d;">${isKo ? '실전 공략 가이드' : 'Complete RPG Guide'}</a></p>
      <p>${isKo ? '눈히어로 : 카단의 여정 (SNSHero.com) — 오리지널 작품 기반 40화 무설치 정통 액션 RPG 공식 아카이브' : "SNSHero : Kadan's Journey (SNSHero.com) — 40-Episode Original Browser Action RPG Archive"}</p>
      <p>${isKo ? '본 게임·웹소설·웹툰은 저작권 및 라이선스가 적용된 눈히어로 독자 저작물입니다.' : 'This game, web novel, and webtoon are original works protected by SNSHero copyright & license.'} <a href="${isKo ? '/license' : '/en/license/'}" style="color:#fcd34d;">${isKo ? '자세히 보기' : 'Learn More'}</a></p>
    </footer>
  </div>
</body>
</html>`;
}

export function generateAllSeoPages({ rootDir, distDir, publicDir }) {
  const sitemapEntries = [];
  const addSitemapPair = (koPath, enPath, priority = '0.8', changefreq = 'weekly', customAlternates = null) => {
    const normKo = toCanonicalPath(koPath);
    const normEn = toCanonicalPath(enPath);
    sitemapEntries.push({ loc: normKo, koPath: normKo, enPath: normEn, priority, changefreq, alternates: customAlternates });
    sitemapEntries.push({ loc: normEn, koPath: normKo, enPath: normEn, priority, changefreq, alternates: customAlternates });
  };

  // ── STEP 1: Recover 100% of Legacy Indexed Google URLs (Zero 404 Leaks) ──
  const legacyRedirects = [
    { from: '/home', to: '/', canonical: '/', title: 'Redirecting to SNSHero.com (/)...' },
    { from: '/main', to: '/', canonical: '/', title: 'Redirecting to SNSHero.com (/)...' },
    { from: '/play', to: '/game', canonical: '/game', title: 'Redirecting to SNSHero Game (/game)...' },
    { from: '/card-play', to: '/game', canonical: '/game', title: 'Redirecting to SNSHero Game (/game)...' },
    { from: '/deck', to: '/game?open=collection', canonical: '/game', title: 'Redirecting to SNSHero Deck Builder (/game)...' },
    { from: '/ranking', to: '/game', canonical: '/game', title: 'Redirecting to SNSHero Ranked Arena (/game)...' },
    { from: '/setting', to: '/game', canonical: '/game', title: 'Redirecting to SNSHero Game (/game)...' },
    { from: '/animation', to: '/webtoon', canonical: '/webtoon', title: 'Redirecting to SNSHero Voice Webtoon (/webtoon)...' },
    { from: '/cinema', to: '/webtoon', canonical: '/webtoon', title: 'Redirecting to SNSHero Voice Webtoon (/webtoon)...' },
    { from: '/movie', to: '/webtoon', canonical: '/webtoon', title: 'Redirecting to SNSHero Voice Webtoon (/webtoon)...' },
  ];
  for (const item of legacyRedirects) {
    writeHtmlFile(
      distDir,
      item.from,
      buildRedirectHtml({ targetPath: item.to, canonicalPath: item.canonical, title: item.title }),
    );
  }

  // ── STEP 2A: Add hreflang to Core KO Pages & Generate Dedicated English Core Hubs (/en/*) ──
  const corePairs = [
    { file: 'index.html', koPath: '/', enPath: '/en', priority: '1.0', changefreq: 'daily' },
    { file: 'game/index.html', koPath: '/game', enPath: '/en/game', priority: '0.95', changefreq: 'daily' },
    { file: 'book/index.html', koPath: '/book', enPath: '/en/book', priority: '0.9', changefreq: 'weekly' },
    { file: 'webtoon/index.html', koPath: '/webtoon', enPath: '/en/webtoon', priority: '0.9', changefreq: 'weekly' },
    { file: 'sns/index.html', koPath: '/sns', enPath: '/en/sns', priority: '0.9', changefreq: 'daily' },
    { file: 'community/index.html', koPath: '/community', enPath: '/en/community', priority: '0.95', changefreq: 'daily' },
    { file: 'license/index.html', koPath: '/license', enPath: '/en/license', priority: '0.6', changefreq: 'monthly' },
    { file: 'wiki/tip/index.html', koPath: '/wiki/tip', enPath: '/en/wiki/tip', priority: '0.85', changefreq: 'weekly' },
  ];
  for (const p of corePairs) {
    const customAlts = p.koPath === '/' ? SHOWCASE_HREFLANGS : null;
    injectHreflangIntoExistingHtml(path.join(distDir, p.file), p.koPath, p.enPath, customAlts);
    if (p.koPath === '/game') injectHreflangIntoExistingHtml(path.join(distDir, 'game.html'), p.koPath, p.enPath);
    if (p.koPath === '/book') injectHreflangIntoExistingHtml(path.join(distDir, 'book.html'), p.koPath, p.enPath);
    if (p.koPath === '/webtoon') injectHreflangIntoExistingHtml(path.join(distDir, 'webtoon.html'), p.koPath, p.enPath);
    if (p.koPath === '/sns') injectHreflangIntoExistingHtml(path.join(distDir, 'sns.html'), p.koPath, p.enPath);
    if (p.koPath === '/community') injectHreflangIntoExistingHtml(path.join(distDir, 'community.html'), p.koPath, p.enPath);
    if (p.koPath === '/license') injectHreflangIntoExistingHtml(path.join(distDir, 'license.html'), p.koPath, p.enPath);
    addSitemapPair(p.koPath, p.enPath, p.priority, p.changefreq, customAlts);
  }

  // Build /en/ (English Official Showcase, x-default) & 8 Country/Language Showcase Hubs
  const indexDistHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
  const indexAssets = extractAssetTags(indexDistHtml);
  const showcaseLocaleNavLinks = [
    '<a href="/">한국어 (/)</a>',
    '<a href="/en/">English (/en/)</a>',
    ...GLOBAL_SHOWCASE_LOCALES.map((l) => `<a href="${l.path}">${escHtml(l.label)} (${l.path})</a>`),
  ].join(' · ');

  writeHtmlFile(
    distDir,
    '/en',
    `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
${GA_HEAD_SNIPPET}
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="theme-color" content="#1b120b" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  <meta name="apple-mobile-web-app-title" content="SNSHero" />
  <link rel="manifest" href="/manifest.json?v=20261223" />
${FAVICON_HEAD_SNIPPET}
  <title>SNSHero : Kadan's Journey — Original Story Free Browser Action RPG (No Download) | Official Site</title>
  <meta name="description" content="Play SNSHero: Kadan's Journey instantly in your browser with zero download or sign-up! Step into Kadan's boots across a 40-episode open-world Action RPG linked with our free Full-Color Webtoon, 40-EP Official Anime & Full Movie, Tower wave battles, Elwin Base Village, and 4 core heroes (Kadan, Silia, Ignis, Grimli)." />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
  <link rel="canonical" href="${SITE_ORIGIN}/en/" />
  ${renderHreflangLinks(SHOWCASE_HREFLANGS)}
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="SNSHero.com" />
  <meta property="og:locale" content="en_US" />
  <meta property="og:url" content="${SITE_ORIGIN}/en/" />
  <meta property="og:title" content="SNSHero : Kadan's Journey — Original Story Free Browser Action RPG" />
  <meta property="og:description" content="40-Episode Open-World Action RPG, Full-Color Official Webtoon, 40-EP Anime & Full Movie, Tower Wave Combat, and Elwin Base Village — Play Free Instantly on Desktop & Mobile." />
  <meta property="og:image" content="${SITE_ORIGIN}/promo-assets/screenshots/hero_tower_1_en.webp" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="SNSHero : Kadan's Journey — Free Browser Action RPG (No Install)" />
  <meta name="twitter:description" content="Walk the 40-episode original saga as Kadan! Enjoy the open-world RPG alongside our free Full-Color Webtoon, 40-EP Official Anime & Full Movie." />
  <meta name="twitter:image" content="${SITE_ORIGIN}/promo-assets/screenshots/hero_tower_1_en.webp" />
  <script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        name: 'SNSHero Studio',
        alternateName: ['SNSHero.com', "SNSHero : Kadan's Journey"],
        url: `${SITE_ORIGIN}/en/`,
        logo: `${SITE_ORIGIN}/hs-assets/brand/logo-en.webp`,
      },
      {
        '@type': 'VideoGame',
        name: "SNSHero : Kadan's Journey Action RPG",
        url: `${SITE_ORIGIN}/en/`,
        genre: ['Action RPG', 'Open World RPG', 'Browser Game'],
        gamePlatform: ['Web Browser', 'Mobile Web', 'Desktop Web', 'PWA'],
        applicationCategory: 'Game',
        operatingSystem: 'Any',
        inLanguage: 'en',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: "What is SNSHero : Kadan's Journey and how can I play for free?",
            acceptedAnswer: {
              '@type': 'Answer',
              text: "SNSHero is a free zero-install, zero-signup 40-episode browser Action RPG. Visit https://snshero.com/en/game/ on desktop or mobile to explore the open-world field with mounts, fight Tower wave battles with Kadan, Silia, Ignis, and Grimli, and visit Elwin Base Village.",
            },
          },
          {
            '@type': 'Question',
            name: 'What are the 3 core play modes in SNSHero Action RPG?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Field Play (40-chapter open world, mounts, world raids, real-time co-op/PK, one-handed AUTO mode), Tower Play (4-hero wave combat, level-up awakenings, free 10s ultimate slot roulette), and Elwin Base Village (Bank, Blacksmith, 3D Library, 3D Cinema, 10-track OST Concert Hall, Arcade, and Tavern).',
            },
          },
        ],
      },
    ],
  })}</script>
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6937094123258335" crossorigin="anonymous"></script>
  <style>
    ins.adsbygoogle[data-anchor-status],ins.adsbygoogle[data-ad-status="unfilled"],body:not(.snshero-h5-ad-active) > ins.adsbygoogle,.google-auto-placed,.ap_container,.adsbygoogle-noab-wrap,#promo-root main ins.adsbygoogle,body:not(.snshero-h5-ad-active) > div[id^="aswift_"],body:not(.snshero-h5-ad-active) > iframe[id^="aswift_"],.grippy-host{display:none!important;height:0!important;min-height:0!important;max-height:0!important;margin:0!important;padding:0!important;overflow:hidden!important;pointer-events:none!important;}
  </style>
  ${indexAssets.links}
</head>
<body style="margin:0;background:#090604;color:#f8ebd2;">
  <div id="promo-root">
    <main style="max-width:960px;margin:0 auto;padding:32px 20px;font-family:sans-serif;">
      <h1>SNSHero : Kadan's Journey — Original Story Free Browser Action RPG</h1>
      <p>Play directly in your desktop or mobile browser with zero installation and zero sign-up. Step into Kadan's boots across 40 open-world chapters with mounts, Tower wave battles &amp; free slot ultimates, Elwin Base Village (3D Library, 3D Cinema, 10-Track OST Concert Hall), and 4 core heroes (Kadan, Silia, Ignis, Grimli).</p>
      <nav aria-label="English Quick Links">
        <a href="/en/game/">Play Action RPG Now</a> · <a href="/en/community/">Community</a> · <a href="/en/book/">40-Episode Web Novel</a> · <a href="/en/webtoon/">Full-Color Webtoon</a>
      </nav>
      <nav aria-label="Languages" style="margin-top:12px;">
        ${showcaseLocaleNavLinks}
      </nav>
    </main>
  </div>
  <script>
    window.__SNSHERO_DEFERRED_PWA_PROMPT__ = null;
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      window.__SNSHERO_DEFERRED_PWA_PROMPT__ = e;
    });
  </script>
  ${indexAssets.scripts}
  <script>
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(function () {});
      });
    }
  </script>
</body>
</html>`,
  );

  for (const loc of GLOBAL_SHOWCASE_LOCALES) {
    sitemapEntries.push({
      loc: loc.path,
      koPath: '/',
      enPath: '/en/',
      priority: '0.95',
      changefreq: 'daily',
      alternates: SHOWCASE_HREFLANGS,
    });
    writeHtmlFile(
      distDir,
      loc.path,
      `<!DOCTYPE html>
<html lang="${loc.htmlLang}">
<head>
  <meta charset="UTF-8" />
${GA_HEAD_SNIPPET}
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="theme-color" content="#1b120b" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  <meta name="apple-mobile-web-app-title" content="SNSHero" />
  <link rel="manifest" href="/manifest.json?v=20261223" />
${FAVICON_HEAD_SNIPPET}
  <title>${escHtml(loc.title)}</title>
  <meta name="description" content="${escHtml(loc.description)}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
  <link rel="canonical" href="${SITE_ORIGIN}${loc.path}" />
  ${renderHreflangLinks(SHOWCASE_HREFLANGS)}
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="SNSHero.com" />
  <meta property="og:locale" content="${loc.ogLocale}" />
  <meta property="og:url" content="${SITE_ORIGIN}${loc.path}" />
  <meta property="og:title" content="${escHtml(loc.title)}" />
  <meta property="og:description" content="${escHtml(loc.description)}" />
  <meta property="og:image" content="${SITE_ORIGIN}/promo-assets/screenshots/hero_tower_1_en.webp" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escHtml(loc.title)}" />
  <meta name="twitter:description" content="${escHtml(loc.description)}" />
  <meta name="twitter:image" content="${SITE_ORIGIN}/promo-assets/screenshots/hero_tower_1_en.webp" />
  <script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'VideoGame',
    name: "SNSHero : Kadan's Journey Action RPG",
    url: `${SITE_ORIGIN}${loc.path}`,
    genre: ['Action RPG', 'Open World RPG', 'Browser Game'],
    gamePlatform: ['Web Browser', 'Mobile Web', 'Desktop Web'],
    applicationCategory: 'Game',
    operatingSystem: 'Any',
    inLanguage: loc.htmlLang,
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  })}</script>
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6937094123258335" crossorigin="anonymous"></script>
  <style>
    ins.adsbygoogle[data-anchor-status],ins.adsbygoogle[data-ad-status="unfilled"],body:not(.snshero-h5-ad-active) > ins.adsbygoogle,.google-auto-placed,.ap_container,.adsbygoogle-noab-wrap,#promo-root main ins.adsbygoogle,body:not(.snshero-h5-ad-active) > div[id^="aswift_"],body:not(.snshero-h5-ad-active) > iframe[id^="aswift_"],.grippy-host{display:none!important;height:0!important;min-height:0!important;max-height:0!important;margin:0!important;padding:0!important;overflow:hidden!important;pointer-events:none!important;}
  </style>
  ${indexAssets.links}
</head>
<body style="margin:0;background:#090604;color:#f8ebd2;">
  <div id="promo-root">
    <main style="max-width:960px;margin:0 auto;padding:32px 20px;font-family:sans-serif;">
      <h1>${escHtml(loc.h1)}</h1>
      <p>${escHtml(loc.lead)}</p>
      <p><a href="${loc.gameHref}" style="color:#fcd34d;font-weight:bold;">${escHtml(loc.playCta)}</a></p>
      <nav aria-label="Quick Links">
        <a href="${loc.guideHref}">Community</a> · <a href="/en/book/">40-Episode Web Novel</a> · <a href="/en/webtoon/">Full-Color Webtoon</a>
      </nav>
      <nav aria-label="Languages" style="margin-top:12px;">
        ${showcaseLocaleNavLinks}
      </nav>
    </main>
  </div>
  <script>
    window.__SNSHERO_DEFERRED_PWA_PROMPT__ = null;
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      window.__SNSHERO_DEFERRED_PWA_PROMPT__ = e;
    });
  </script>
  ${indexAssets.scripts}
  <script>
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(function () {});
      });
    }
  </script>
</body>
</html>`,
    );
  }

  // Build /en/game from dist/game/index.html
  const gameDistHtml = fs.readFileSync(path.join(distDir, 'game/index.html'), 'utf8');
  const enGameHtml = gameDistHtml
    .replace(/<title>[\s\S]*?<\/title>/i, "<title>Play SNSHero Free — 40-Episode Original Story Action RPG | SNSHero.com</title>")
    .replace(/<meta name="description" content="[^"]*"\s*\/>/i, '<meta name="description" content="Launch SNSHero: Kadan\'s Journey directly in your browser! Explore a 40-episode open-world Action RPG with mounts, Tower wave battles, Elwin Base Village, 10-track OST, and one-handed AUTO mode." />')
    .replace(/<link rel="canonical" href="[^"]*"\s*\/>/i, `<link rel="canonical" href="${SITE_ORIGIN}/en/game/" />`);
  writeHtmlFile(distDir, '/en/game', enGameHtml);

  // Build /en/sns from dist/sns/index.html
  const snsDistHtml = fs.readFileSync(path.join(distDir, 'sns/index.html'), 'utf8');
  const enSnsHtml = snsDistHtml
    .replace('<html lang="ko">', '<html lang="en">')
    .replace(/<title>[\s\S]*?<\/title>/i, '<title>SNSHero AI TCG Benchmark — Claude vs ChatGPT vs Gemini 1,000-Match Arena (/en/sns)</title>')
    .replace(/<meta name="description" content="[^"]*"\s*\/>/i, '<meta name="description" content="Live 1,000-match tactical card battle benchmark comparing SNSHero Native AI against Claude, ChatGPT, and Gemini via the open /mcp JSON-RPC Arena protocol." />')
    .replace(/<link rel="canonical" href="[^"]*"\s*\/>/i, `<link rel="canonical" href="${SITE_ORIGIN}/en/sns/" />`);
  writeHtmlFile(distDir, '/en/sns', enSnsHtml);

  // Build /en/community from dist/community/index.html
  const commDistHtml = fs.readFileSync(path.join(distDir, 'community/index.html'), 'utf8');
  const enCommSeed = `
  <div id="community-root">
    <header style="padding:16px 24px;border-bottom:1px solid #9c7432;background:#0b152d;">
      <nav aria-label="Primary Navigation">
        <a href="/en/">SNSHero Home</a> ·
        <a href="/en/game/">Play Action RPG</a> ·
        <a href="/en/community/">Community &amp; Action RPG Guides</a> ·
        <a href="/en/book/">40-Ep Novel</a> ·
        <a href="/en/webtoon/">40-Ep Webtoon</a>
      </nav>
    </header>
    <main style="max-width:960px;margin:0 auto;padding:24px;line-height:1.7;">
      <h1>SNSHero Official Action RPG Community · Guides · Global Rankings &amp; Guilds</h1>
      <p>Zero-install, zero-signup 40-episode browser Action RPG community, field &amp; tower strategy guides, global leaderboard, and guilds.</p>
      <section>
        <h2>Core Action RPG Strategy Guides</h2>
        <article><h3>1. Action RPG Quick Start &amp; AUTO Growth</h3><p>Learn one-handed movement, Scarecrow Tutorial, and 1-tap AUTO progression across 40 open-world chapters.</p></article>
        <article><h3>2. Open-World Field, Mounts &amp; World Events</h3><p>Unlock horses, carriages, ships, and paragliders, and conquer 30-minute World Raids and Siege Castle events.</p></article>
        <article><h3>3. Tower Wave Combat &amp; Free Slot Ultimates</h3><p>Command Kadan, Silia, Ignis, and Grimli through Tower boss waves and spin the free 10s Ultimate Slot Roulette.</p></article>
        <article><h3>4. Elwin Base Village &amp; 10-Track OST</h3><p>Upgrade gear at the Blacksmith &amp; Armory, read in the 3D Library, watch in the 3D Cinema, and relax at the Tavern &amp; Arcade.</p></article>
      </section>
    </main>
  </div>`;
  const enCommHtml = commDistHtml
    .replace('<html lang="ko">', '<html lang="en">')
    .replace(/<title>[\s\S]*?<\/title>/i, '<title>SNSHero Action RPG Community · Official Strategy Guides · Rankings &amp; Guilds (/en/community)</title>')
    .replace(/<meta name="description" content="[^"]*"\s*\/>/i, '<meta name="description" content="Official SNSHero Action RPG community hub with Field, Tower Wave, Boss, and Elwin Base Village guides, player posts, Global Top 100 Rankings, and Guilds." />')
    .replace(/<link rel="canonical" href="[^"]*"\s*\/>/i, `<link rel="canonical" href="${SITE_ORIGIN}/en/community/" />`)
    .replace(/<meta property="og:locale" content="ko_KR"\s*\/>/i, '<meta property="og:locale" content="en_US" />')
    .replace(/<meta property="og:url" content="[^"]*"\s*\/>/i, `<meta property="og:url" content="${SITE_ORIGIN}/en/community/" />`)
    .replace(/<meta property="og:title" content="[^"]*"\s*\/>/i, '<meta property="og:title" content="SNSHero Official Action RPG Community · Guides · Rankings &amp; Guilds" />')
    .replace(/<meta property="og:description" content="[^"]*"\s*\/>/i, '<meta property="og:description" content="Explore official 40-episode Action RPG guides, share screenshots without registration, and check Global Rankings &amp; Guilds." />')
    .replace(/hero_tower_1_ko\.webp/g, 'hero_tower_1_en.webp')
    .replace(/<div id="community-root">[\s\S]*?<\/div>\s*(?=<script type="module")/i, `${enCommSeed}\n  `);
  writeHtmlFile(distDir, '/en/community', enCommHtml);

  // Build /en/license from dist/license/index.html
  const licenseDistHtml = fs.readFileSync(path.join(distDir, 'license/index.html'), 'utf8');
  const enLicenseHtml = licenseDistHtml
    .replace('<html lang="ko">', '<html lang="en">')
    .replace(/<title>[\s\S]*?<\/title>/i, '<title>SNSHero License, Copyright, IP Transfer &amp; Privacy Policy (/en/license)</title>')
    .replace(/<meta name="description" content="[^"]*"\s*\/>/i, '<meta name="description" content="Official copyright notice, paid license reuse terms, full IP transfer inquiry (dryudryu@gmail.com), and Privacy Policy for SNSHero." />')
    .replace(/<link rel="canonical" href="[^"]*"\s*\/>/i, `<link rel="canonical" href="${SITE_ORIGIN}/en/license/" />`);
  writeHtmlFile(distDir, '/en/license', enLicenseHtml);

  // Build /wiki/tip/ and /en/wiki/tip/ Action RPG Official Strategy Guide
  for (const tipLang of ['ko', 'en']) {
    const isKoTip = tipLang === 'ko';
    writeHtmlFile(
      distDir,
      isKoTip ? '/wiki/tip' : '/en/wiki/tip',
      renderWikiShell({
        lang: tipLang,
        title: isKoTip
          ? '눈히어로 액션 RPG 공식 공략 가이드 — 오픈월드 · 타워 웨이브 · 엘윈 기지마을 | SNSHero.com'
          : "SNSHero Action RPG Official Strategy Guide — Open World, Tower Waves & Base Village | SNSHero.com",
        description: isKoTip
          ? '설치·가입 없는 40화 정통 액션 RPG 눈히어로(SNSHero.com) 완벽 공략! 오픈월드 필드·탈것·월드 레이드, 카단·실리아·이그니스·그림리 4인 파티 타워 웨이브 & 10초 무료 필살기 슬롯, 엘윈 기지마을 공략집.'
          : "Complete beginner-to-master guide for SNSHero's 40-episode browser Action RPG: Open-World Field & Mounts, 4-Hero Tower Wave Combat, Free 10s Ultimate Roulette, and Elwin Base Village.",
        koPath: '/wiki/tip/',
        enPath: '/en/wiki/tip/',
        ogImage: isKoTip ? '/promo-assets/screenshots/openworld_ko.webp' : '/promo-assets/screenshots/openworld_en.webp',
        jsonLdObj: {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: isKoTip
            ? '눈히어로 : 카단의 여정 — 40화 무설치 액션 RPG 공식 공략 가이드'
            : 'SNSHero Official 40-Episode Browser Action RPG Guide',
          inLanguage: tipLang,
          url: `${SITE_ORIGIN}${isKoTip ? '/wiki/tip/' : '/en/wiki/tip/'}`,
        },
        bodyHtml: isKoTip
          ? `
        <span class="eyebrow">공식 액션 RPG 가이드 · 40화 대서사시</span>
        <h1>눈히어로 : 카단의 여정 — 무설치 정통 액션 RPG 공략집</h1>
        <div class="panel">
          <p><strong>0초 무설치 즉시 실행:</strong> 별도 다운로드나 로그인 없이 <a href="/game" style="color:#fcd34d;">/game</a> 에 접속하면 바로 주인공 카단이 되어 모험을 시작할 수 있습니다. 원핸드 조작과 1터치 AUTO 자동 성장도 완벽 지원합니다.</p>
          <p><a class="btn btn-cta" href="/game">⚔️ 무설치 액션 RPG 바로 시작하기 (/game)</a></p>
        </div>
        <h2>1. 필드 플레이 · 40화 오픈월드 &amp; 탈것</h2>
        <p>엘윈 마을과 제국 전역 40개 에피소드 필드를 자유롭게 누비며 말·마차·선박·패러글라이더 탈것을 해금하고, 30분 주기 월드 레이드와 성체 공성전, 실시간 접속 유저 협동/PK에 참여하세요. AUTO 사냥 중 월드 이벤트가 끝나면 원래 에피소드 맵으로 자동 복귀합니다.</p>
        <h2>2. 타워 플레이 · 4인 파티 웨이브 &amp; 10초 무료 필살기 슬롯</h2>
        <p>카단(눈보라)·실리아(녹풍)·이그니스(백색화염)·그림리 4인 파티가 힘을 합쳐 웨이브와 보스를 돌파합니다. 10초마다 무료로 돌릴 수 있는 로열 3×3 필살기 슬롯으로 전체 화면 궁극기를 발동해 전세를 뒤집으세요.</p>
        <h2>3. 엘윈 기지마을 · 장비 성장 &amp; 미디어 허브</h2>
        <p>은행·무기고·성진의 제단·대장간·보급소로 전투력을 키우고, 인게임 3D 도서관(웹소설), 3D 영화관(애니메이션), 10곡 OST 음악연주장, 오락실 미니게임을 자유롭게 이용하세요.</p>`
          : `
        <span class="eyebrow">Official Action RPG Manual · 40 Episodes</span>
        <h1>SNSHero : Kadan's Journey — Complete Browser Action RPG Guide</h1>
        <div class="panel">
          <p><strong>Zero-Install Free Play:</strong> Launch directly in any desktop or mobile browser with zero download and zero sign-up. One-handed controls and 1-tap AUTO growth are built in.</p>
          <p><a class="btn btn-cta" href="/en/game/">⚔️ Launch Browser Action RPG Now</a></p>
        </div>
        <h2>1. Field Play — 40-Episode Open World &amp; Mounts</h2>
        <p>Explore 40 seamless chapters across Lighthaven, unlock Horses, Carriages, Ships, and Paragliders, and join 30-minute World Raids, Siege Castle battles, and real-time WebSocket co-op/PK.</p>
        <h2>2. Tower Play — 4-Hero Party Waves &amp; Free 10s Slot Ultimates</h2>
        <p>Fight alongside Kadan, Silia, Ignis, and Grimli through Tower boss waves. Spin the free 10-second Royal 3×3 Slot Roulette to unleash Glacial Blizzard, Emerald Gale, or White Flame Judgment Ultimates.</p>
        <h2>3. Elwin Base Village — Gear, 3D Library, 3D Cinema &amp; 10-Track OST</h2>
        <p>Upgrade gear at the Blacksmith &amp; Armory, read the 40-episode web novel inside the 3D Library, watch the official anime in the 3D Cinema, and play arcade minigames.</p>`,
      }),
    );
  }

  // ── STEP 2B: Generate 80 Web Novel + 80 Webtoon Episode Pages (KO & EN) ──
  const episodes = JSON.parse(fs.readFileSync(path.join(rootDir, 'src/content/episodes.json'), 'utf8'));
  const enEpisodesRaw = parseEnglishEpisodesMap(rootDir);
  const webtoonManifest = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'src/content/webtoonEpisodeManifest.json'), 'utf8'),
  );
  const bookDistHtml = fs.readFileSync(path.join(distDir, 'book/index.html'), 'utf8');
  const webtoonDistHtml = fs.readFileSync(path.join(distDir, 'webtoon/index.html'), 'utf8');
  const bookAssets = extractAssetTags(bookDistHtml);
  const webtoonAssets = extractAssetTags(webtoonDistHtml);

  // Also generate /en/book/ and /en/webtoon/ hubs
  const READER_BOOT_HEAD_CSS = `<style>
    .reader-seo-sr{position:absolute!important;width:1px!important;height:1px!important;padding:0!important;margin:-1px!important;overflow:hidden!important;clip:rect(0,0,0,0)!important;white-space:nowrap!important;border:0!important;}
    @keyframes readerBootReveal{from{opacity:0;transform:translateY(4px);}to{opacity:1;transform:translateY(0);}}
    @keyframes readerBootSlide{0%{transform:translateX(-100%);}100%{transform:translateX(260%);}}
    #reader-boot-shell{position:fixed;inset:0;z-index:40;display:grid;place-items:center;padding:calc(16px + env(safe-area-inset-top,0px)) calc(16px + env(safe-area-inset-right,0px)) calc(16px + env(safe-area-inset-bottom,0px)) calc(16px + env(safe-area-inset-left,0px));background-color:#e9dfc9;background-image:radial-gradient(rgba(161,138,102,0.24) 1px,transparent 1px);background-size:12px 12px;color:#241c17;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,"Liberation Mono","Courier New",monospace;}
    #reader-boot-card{width:100%;max-width:360px;border:1px solid #9b886d;background:#faf7f0;padding:24px;text-align:center;animation:readerBootReveal 180ms ease-out forwards;}
    #reader-boot-bar-track{position:relative;height:8px;width:100%;margin-top:14px;overflow:hidden;background:#e6dac4;border:1px solid #c7b89f;}
    #reader-boot-bar-fill{position:absolute;inset:0 auto 0 0;width:38%;background:#a12f35;animation:readerBootSlide 1.25s ease-in-out infinite;}
    @media (prefers-reduced-motion:reduce){#reader-boot-card{animation:none;opacity:1;}#reader-boot-bar-fill{animation:none;width:60%;}}
  </style>`;
  const renderReaderBootShellHtml = (isBook, isKo) => `
  <div id="reader-boot-shell" role="status" aria-live="polite">
    <div id="reader-boot-card">
      <div id="reader-boot-title" style="font-size:15px;font-weight:800;letter-spacing:0.01em;color:#241c17;">${isKo ? '눈히어로 : 카단의 여정' : "SNSHero : Kadan's Journey"}</div>
      <div id="reader-boot-status" style="margin-top:8px;font-size:12px;font-weight:700;color:#6c5e50;">${isKo ? (isBook ? '웹소설을 준비하고 있습니다…' : '웹툰을 준비하고 있습니다…') : isBook ? 'Preparing the web novel…' : 'Preparing the webtoon…'}</div>
      <div id="reader-boot-bar-track" aria-hidden="true"><div id="reader-boot-bar-fill"></div></div>
    </div>
  </div>`;

  const buildReaderHubEn = (kind) => {
    const isBook = kind === 'book';
    const assets = isBook ? bookAssets : webtoonAssets;
    const koPath = isBook ? '/book' : '/webtoon';
    const enPath = isBook ? '/en/book/' : '/en/webtoon/';
    const enEpBase = isBook ? '/en/book' : '/en/webtoon';
    const title = isBook
      ? "Kadan's Journey — Free 40-Episode Dark Fantasy Web Novel | SNSHero.com"
      : "Kadan's Journey — Free 40-Episode Full-Color Voice Webtoon (840+ Panels) | SNSHero.com";
    const desc = isBook
      ? "Read all 40 chapters of SNSHero's dark fantasy web novel Kadan's Journey free with no sign-up, then explore all 40 episodes in the zero-install browser Action RPG (/en/game/)!"
      : "Read all 40 episodes (840+ full-color panels & 200 voiced scenes) of SNSHero's official fantasy webtoon free online, and play the 40-episode browser Action RPG!";
    const ogImg = isBook ? '/novel-assets/kadan_novel_cover.webp' : '/webtoon-assets/episode_01/scene_00.webp';
    const epLinks = episodes
      .map(
        (e) =>
          `<li><a href="${enEpBase}/ep-${e.ep}/" style="color:#fcd34d;">Episode ${e.ep}: ${escHtml(e.titleEn)}</a></li>`,
      )
      .join('');
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
${GA_HEAD_SNIPPET}
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="theme-color" content="#1b120b" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  <meta name="apple-mobile-web-app-title" content="SNSHero" />
  <link rel="manifest" href="/manifest.json?v=20261223" />
${FAVICON_HEAD_SNIPPET}
  <title>${escHtml(title)}</title>
  <meta name="description" content="${escHtml(desc)}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
  <link rel="canonical" href="${SITE_ORIGIN}${enPath}" />
  <link rel="alternate" hreflang="ko" href="${SITE_ORIGIN}${koPath}" />
  <link rel="alternate" hreflang="en" href="${SITE_ORIGIN}${enPath}" />
  <link rel="alternate" hreflang="x-default" href="${SITE_ORIGIN}${enPath}" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${escHtml(title)}" />
  <meta property="og:description" content="${escHtml(desc)}" />
  <meta property="og:url" content="${SITE_ORIGIN}${enPath}" />
  <meta property="og:image" content="${SITE_ORIGIN}${ogImg}" />
  <meta name="twitter:card" content="summary_large_image" />
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6937094123258335" crossorigin="anonymous"></script>
  ${READER_BOOT_HEAD_CSS}
  ${assets.links}
</head>
<body class="bg-[#e9dfc9] text-[#241c17]">
  <div id="reader-root">
    ${renderReaderBootShellHtml(isBook, false)}
    <main class="reader-seo-sr">
      <h1>${escHtml(title)}</h1>
      <p>${escHtml(desc)}</p>
      <ul>${epLinks}</ul>
    </main>
  </div>
  ${assets.scripts}
</body>
</html>`;
  };
  writeHtmlFile(distDir, '/en/book', buildReaderHubEn('book'));
  writeHtmlFile(distDir, '/en/webtoon', buildReaderHubEn('webtoon'));

  for (const epObj of episodes) {
    const ep = epObj.ep;
    const pad = String(ep).padStart(2, '0');
    const koMdPath = path.join(publicDir, `novel-assets/episode_${pad}.md`);
    const koMd = fs.existsSync(koMdPath) ? fs.readFileSync(koMdPath, 'utf8') : '';
    const enMd = enEpisodesRaw[String(ep)] || '';
    const koParas = extractMarkdownParagraphs(koMd, 3);
    const enParas = extractMarkdownParagraphs(enMd, 3);

    const prevEp = ep > 1 ? ep - 1 : null;
    const nextEp = ep < 40 ? ep + 1 : null;

    // 1) Web Novel KO & EN Episode Pages (/book/ep-N/ & /en/book/ep-N/)
    const koBookPath = `/book/ep-${ep}/`;
    const enBookPath = `/en/book/ep-${ep}/`;
    addSitemapPair(koBookPath, enBookPath, '0.8', 'monthly');

    for (const lang of ['ko', 'en']) {
      const isKo = lang === 'ko';
      const selfPath = isKo ? koBookPath : enBookPath;
      const epTitle = isKo ? epObj.titleKo : epObj.titleEn;
      const fullTitle = isKo
        ? `제${ep}화 ${epTitle} — 눈히어로 공식 웹소설 카단의 여정 (무료 완결) | SNSHero.com`
        : `Episode ${ep}: ${epTitle} — Kadan's Journey Dark Fantasy Web Novel | SNSHero.com`;
      const paras = isKo ? koParas : enParas;
      const snippetDesc = (paras[0] || '').slice(0, 150);
      const desc = isKo
        ? `《카단의 여정》 제${ep}화 「${epTitle}」 무료 감상: ${snippetDesc}... 소설 속 카단과 동료들이 활약하는 40화 무설치 정통 액션 RPG(/game)를 지금 바로 플레이하세요!`
        : `Read Kadan's Journey Episode ${ep} "${epTitle}" free online: ${snippetDesc}... Play this chapter directly in our zero-install 40-episode browser Action RPG!`;
      const prevHref = prevEp ? (isKo ? `/book/ep-${prevEp}/` : `/en/book/ep-${prevEp}/`) : null;
      const nextHref = nextEp ? (isKo ? `/book/ep-${nextEp}/` : `/en/book/ep-${nextEp}/`) : null;
      const gameBossHref = isKo ? `/game?ep=${ep}` : `/en/game/?ep=${ep}`;

      writeHtmlFile(
        distDir,
        selfPath,
        `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
${GA_HEAD_SNIPPET}
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="theme-color" content="#1b120b" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  <meta name="apple-mobile-web-app-title" content="SNSHero" />
  <link rel="manifest" href="/manifest.json?v=20261223" />
${FAVICON_HEAD_SNIPPET}
  <title>${escHtml(fullTitle)}</title>
  <meta name="description" content="${escHtml(desc)}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
  <link rel="canonical" href="${SITE_ORIGIN}${selfPath}" />
  <link rel="alternate" hreflang="ko" href="${SITE_ORIGIN}${koBookPath}" />
  <link rel="alternate" hreflang="en" href="${SITE_ORIGIN}${enBookPath}" />
  <link rel="alternate" hreflang="x-default" href="${SITE_ORIGIN}${enBookPath}" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${escHtml(fullTitle)}" />
  <meta property="og:description" content="${escHtml(desc)}" />
  <meta property="og:url" content="${SITE_ORIGIN}${selfPath}" />
  <meta property="og:image" content="${SITE_ORIGIN}/webtoon-assets/episode_${pad}/scene_00.webp" />
  <meta name="twitter:card" content="summary_large_image" />
  <script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Chapter',
    name: isKo ? `제${ep}화: ${epTitle}` : `Episode ${ep}: ${epTitle}`,
    position: ep,
    inLanguage: lang,
    isAccessibleForFree: true,
    url: `${SITE_ORIGIN}${selfPath}`,
    isPartOf: {
      '@type': 'Book',
      name: isKo ? '눈히어로: 카단의 여정 (전 40화)' : "SNSHero: Kadan's Journey (40 Episodes)",
      url: `${SITE_ORIGIN}${isKo ? '/book' : '/en/book/'}`,
    },
  })}</script>
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6937094123258335" crossorigin="anonymous"></script>
  ${READER_BOOT_HEAD_CSS}
  ${bookAssets.links}
</head>
<body class="bg-[#e9dfc9] text-[#241c17]">
  <div id="reader-root">
    ${renderReaderBootShellHtml(true, isKo)}
    <article class="reader-seo-sr">
      <h1>${escHtml(isKo ? `제${ep}화: ${epTitle} — 눈히어로 공식 웹소설 카단의 여정` : `Episode ${ep}: ${epTitle} — Kadan's Journey Web Novel`)}</h1>
      ${paras.map((p) => `<p>${escHtml(p)}</p>`).join('\n      ')}
      <p><a href="${gameBossHref}" style="color:#fcd34d;font-weight:bold;">${isKo ? `⚔️ 제${ep}화 무설치 액션 RPG 바로 플레이하기 (/game)` : `⚔️ Play Episode ${ep} Free in Browser Action RPG`}</a></p>
      <nav aria-label="Episode Navigation">
        ${prevHref ? `<a href="${prevHref}" style="color:#93c5fd;">← ${isKo ? `제${prevEp}화` : `Episode ${prevEp}`}</a> · ` : ''}
        <a href="${isKo ? '/book' : '/en/book/'}" style="color:#fcd34d;">${isKo ? '전 40화 목록' : 'All 40 Episodes'}</a>
        ${nextHref ? ` · <a href="${nextHref}" style="color:#93c5fd;">${isKo ? `제${nextEp}화` : `Episode ${nextEp}`} →</a>` : ''}
      </nav>
    </article>
  </div>
  ${bookAssets.scripts}
</body>
</html>`,
      );
    }

    // 2) Webtoon KO & EN Episode Pages (/webtoon/ep-N/ & /en/webtoon/ep-N/)
    const koToonPath = `/webtoon/ep-${ep}/`;
    const enToonPath = `/en/webtoon/ep-${ep}/`;
    addSitemapPair(koToonPath, enToonPath, '0.8', 'monthly');

    const manifestEp = webtoonManifest[String(ep)] || { totalImages: 21, images: [] };
    const sampleLinesKo = [];
    const sampleLinesEn = [];
    for (const img of (manifestEp.images || []).slice(0, 4)) {
      if (img.narrationKo) sampleLinesKo.push(img.narrationKo);
      if (img.narrationEn) sampleLinesEn.push(img.narrationEn);
      for (const d of (img.dialogues || []).slice(0, 2)) {
        if (d.textKo) sampleLinesKo.push(`${d.speakerKo || ''}: ${d.textKo}`);
        if (d.textEn) sampleLinesEn.push(`${d.speakerEn || ''}: ${d.textEn}`);
      }
    }

    for (const lang of ['ko', 'en']) {
      const isKo = lang === 'ko';
      const selfPath = isKo ? koToonPath : enToonPath;
      const epTitle = isKo ? epObj.titleKo : epObj.titleEn;
      const panelCount = manifestEp.totalImages || 21;
      const fullTitle = isKo
        ? `제${ep}화 ${epTitle} — 눈히어로 풀컬러 보이스 웹툰 (${panelCount}컷 무료) | SNSHero.com`
        : `Episode ${ep}: ${epTitle} — SNSHero Full-Color Voice Webtoon (${panelCount} Panels) | SNSHero.com`;
      const lines = (isKo ? sampleLinesKo : sampleLinesEn).slice(0, 4);
      const previewStr = (lines[0] || (isKo ? koParas[0] : enParas[0]) || '').slice(0, 140);
      const desc = isKo
        ? `눈히어로 공식 풀컬러 보이스 웹툰 《카단의 여정》 제${ep}화 「${epTitle}」 (${panelCount}컷 무로그인 무료 공개). ${previewStr}... 웹툰 속 카단·실리아·이그니스와 함께 무설치 액션 RPG(/game)에서 보스를 격파하세요!`
        : `Read SNSHero's full-color voiced fantasy webtoon Episode ${ep} "${epTitle}" (${panelCount} panels, free no sign-up). ${previewStr}... Play this episode in our free browser Action RPG!`;
      const prevHref = prevEp ? (isKo ? `/webtoon/ep-${prevEp}/` : `/en/webtoon/ep-${prevEp}/`) : null;
      const nextHref = nextEp ? (isKo ? `/webtoon/ep-${nextEp}/` : `/en/webtoon/ep-${nextEp}/`) : null;
      const gameBossHref = isKo ? `/game?ep=${ep}` : `/en/game/?ep=${ep}`;
      const coverImg = `/webtoon-assets/episode_${pad}/scene_00.webp`;

      writeHtmlFile(
        distDir,
        selfPath,
        `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
${GA_HEAD_SNIPPET}
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="theme-color" content="#1b120b" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  <meta name="apple-mobile-web-app-title" content="SNSHero" />
  <link rel="manifest" href="/manifest.json?v=20261223" />
${FAVICON_HEAD_SNIPPET}
  <title>${escHtml(fullTitle)}</title>
  <meta name="description" content="${escHtml(desc)}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
  <link rel="canonical" href="${SITE_ORIGIN}${selfPath}" />
  <link rel="alternate" hreflang="ko" href="${SITE_ORIGIN}${koToonPath}" />
  <link rel="alternate" hreflang="en" href="${SITE_ORIGIN}${enToonPath}" />
  <link rel="alternate" hreflang="x-default" href="${SITE_ORIGIN}${enToonPath}" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${escHtml(fullTitle)}" />
  <meta property="og:description" content="${escHtml(desc)}" />
  <meta property="og:url" content="${SITE_ORIGIN}${selfPath}" />
  <meta property="og:image" content="${SITE_ORIGIN}${coverImg}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:image" content="${SITE_ORIGIN}${coverImg}" />
  <script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ComicIssue',
    name: isKo ? `제${ep}화: ${epTitle}` : `Episode ${ep}: ${epTitle}`,
    issueNumber: String(ep),
    inLanguage: lang,
    isAccessibleForFree: true,
    image: `${SITE_ORIGIN}${coverImg}`,
    url: `${SITE_ORIGIN}${selfPath}`,
    isPartOf: {
      '@type': 'ComicSeries',
      name: isKo ? '눈히어로 공식 웹툰 — 카단의 여정' : "SNSHero Official Webtoon — Kadan's Journey",
      url: `${SITE_ORIGIN}${isKo ? '/webtoon' : '/en/webtoon/'}`,
    },
  })}</script>
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6937094123258335" crossorigin="anonymous"></script>
  ${READER_BOOT_HEAD_CSS}
  ${webtoonAssets.links}
</head>
<body class="bg-[#e9dfc9] text-[#241c17]">
  <div id="reader-root">
    ${renderReaderBootShellHtml(false, isKo)}
    <article class="reader-seo-sr">
      <h1>${escHtml(isKo ? `제${ep}화: ${epTitle} — 눈히어로 공식 보이스 웹툰` : `Episode ${ep}: ${epTitle} — SNSHero Official Voice Webtoon`)}</h1>
      <img src="${coverImg}" alt="${escHtml(epTitle)}" style="max-width:100%;height:auto;border-radius:4px;" loading="eager" />
      ${lines.map((l) => `<p>${escHtml(l)}</p>`).join('\n      ')}
      <p><a href="${gameBossHref}" style="color:#fcd34d;font-weight:bold;">${isKo ? `⚔️ 제${ep}화 보스 무설치 액션 RPG에서 직접 격파하기 (/game)` : `⚔️ Fight Episode ${ep} Boss in Free Browser Action RPG`}</a></p>
      <nav aria-label="Webtoon Episode Navigation">
        ${prevHref ? `<a href="${prevHref}" style="color:#93c5fd;">← ${isKo ? `제${prevEp}화` : `Episode ${prevEp}`}</a> · ` : ''}
        <a href="${isKo ? '/webtoon' : '/en/webtoon/'}" style="color:#fcd34d;">${isKo ? '전 40화 웹툰 목록' : 'All 40 Webtoon Episodes'}</a> ·
        <a href="${isKo ? koBookPath : enBookPath}" style="color:#a7f3d0;">${isKo ? `제${ep}화 원작 웹소설 읽기` : `Read Episode ${ep} Novel`}</a>
        ${nextHref ? ` · <a href="${nextHref}" style="color:#93c5fd;">${isKo ? `제${nextEp}화` : `Episode ${nextEp}`} →</a>` : ''}
      </nav>
    </article>
  </div>
  ${webtoonAssets.scripts}
</body>
</html>`,
      );
    }
  }

  // ── STEP 2C: De-index Legacy Card-Game Slugs Cleanly (noindex redirect, excluded from sitemap) ──
  const legacyCardPaths = [
    { from: '/wiki/cards/', to: '/', title: '눈히어로 : 카단의 여정 공식 사이트로 이동 중...' },
    { from: '/en/wiki/cards/', to: '/en/', title: 'Redirecting to SNSHero Official Action RPG Showcase...' },
    { from: '/free-browser-card-game/', to: '/free-browser-action-rpg/', title: '눈히어로 무설치 액션 RPG 가이드로 이동 중...' },
    { from: '/en/free-browser-card-game/', to: '/en/free-browser-action-rpg/', title: 'Redirecting to SNSHero Browser Action RPG Guide...' },
    { from: '/games-like-hearthstone-browser/', to: '/', title: '눈히어로 공식 홈페이지로 이동 중...' },
    { from: '/en/games-like-hearthstone-browser/', to: '/en/', title: 'Redirecting to SNSHero Official Action RPG...' },
    { from: '/free-deckbuilder-game/', to: '/no-download-pixel-rpg/', title: '눈히어로 오픈월드 · 타워 RPG 가이드로 이동 중...' },
    { from: '/en/free-deckbuilder-game/', to: '/en/no-download-pixel-rpg/', title: 'Redirecting to SNSHero Pixel Action RPG Guide...' },
    ...FACTIONS.flatMap((f) => [
      { from: `/wiki/${f.slug}/`, to: '/wiki/guide/', title: '눈히어로 액션 RPG 가이드로 이동 중...' },
      { from: `/en/wiki/${f.slug}/`, to: '/en/wiki/guide/', title: 'Redirecting to SNSHero Action RPG Guide...' },
    ]),
  ];
  for (const item of legacyCardPaths) {
    writeHtmlFile(
      distDir,
      item.from,
      buildRedirectHtml({ targetPath: item.to, canonicalPath: item.to, title: item.title }),
    );
  }

  // ── STEP 2C-2: Action RPG SEO / GEO / AEO Landing Guides (KO & EN = 6 Canonical URLs) ──
  const ACTION_RPG_LANDINGS = [
    {
      koPath: '/free-browser-action-rpg/',
      enPath: '/en/free-browser-action-rpg/',
      eyebrowKo: '무설치 · 무가입 정통 웹 액션 RPG 가이드',
      eyebrowEn: 'Zero-Install Browser Action RPG Guide',
      titleKo: '무설치 웹 액션 RPG 추천 — 다운로드·가입 0초 40화 오픈월드 눈히어로',
      titleEn: 'Free Browser Action RPG (No Download, No Signup) — 40-Episode SNSHero',
      descKo:
        '다운로드·회원가입 없이 PC와 모바일 브라우저에서 3초 만에 시작하는 40화 무설치 정통 액션 RPG 눈히어로(SNSHero). 오픈월드 필드, 4인 파티 타워 웨이브, 엘윈 기지마을 무료 플레이.',
      descEn:
        "Play SNSHero: Kadan's Journey — a 40-episode open-world & Tower wave Action RPG directly in your desktop or mobile browser with zero download and zero sign-up.",
      leadKo:
        '대용량 게임 클라이언트 설치나 번거로운 회원가입 없이, 웹 브라우저 탭을 열자마자 직접 성기사 카단이 되어 40화 오픈월드 필드·4인 파티 타워 웨이브·엘윈 기지마을을 무료로 탐험하세요.',
      leadEn:
        'Skip multi-gigabyte installers and mandatory sign-ups. Launch SNSHero in Chrome or Safari to explore a 40-episode open-world field, conquer Tower wave bosses with 4 heroes, and visit Elwin Base Village.',
      h2CompareKo: '일반 설치형 RPG vs 눈히어로 무설치 정통 액션 RPG 비교',
      h2CompareEn: 'Client Action RPGs vs SNSHero Zero-Install Browser Action RPG',
      rowsKo: [
        ['설치 · 용량', '10GB 이상 클라이언트 설치 필요', '0MB — 클릭 즉시 브라우저 실행 (PWA 지원)'],
        ['회원가입', '계정 생성 · 이메일 · 본인인증 필수', '가입 0초 — LocalStorage 자동 저장 및 JSON/QR 백업'],
        ['핵심 3대 모드', '단일 던전 또는 자동사냥 위주', '40화 오픈월드 필드 + 4인 파티 타워 웨이브 + 엘윈 기지마을'],
        ['무료 필살기 & 성장', '유료 뽑기·과금 허들', '10초 무료 타워 슬롯 필살기 + 원핸드 AUTO 자동 성장'],
        ['원작 세계관 연동', '짧은 단편 텍스트', '공식 40화 웹소설·풀컬러 웹툰·애니메이션 & 10곡 OST 연동'],
      ],
      rowsEn: [
        ['Install & Storage', '10GB+ desktop or app download', '0 MB — Instant play in Chrome, Safari & mobile browsers'],
        ['Account & Login', 'Mandatory email registration', 'Zero signup — Instant LocalStorage save with JSON/QR backup'],
        ['Core Gameplay', 'Single repetitive loop', '40-EP Open World Field + 4-Hero Tower Waves + Elwin Base Village'],
        ['Ultimates & Growth', 'Heavy paywall gating', 'Free 10s Royal Slot Ultimates + one-handed AUTO progression'],
        ['Story Universe', 'Minimal flavor text', 'Linked to 40-EP Web Novel, Full-Color Webtoon, Anime & 10-Track OST'],
      ],
      faqsKo: [
        [
          '정말 다운로드나 회원가입 없이 무료 액션 RPG가 실행되나요?',
          '네. https://snshero.com/game 에 접속하면 별도 설치나 로그인 없이 바로 카단으로 오픈월드 탐험, 타워 웨이브 전투, 엘윈 기지마을을 즐길 수 있습니다.',
        ],
        [
          '아이폰·안드로이드 모바일에서도 한 손으로 조작할 수 있나요?',
          '네. 모바일 세로 화면에 맞춘 가상 조이스틱·원터치 스킬과 1터치 AUTO 모드를 지원해 한 손으로도 쾌적하게 플레이할 수 있습니다.',
        ],
        [
          '저장된 내 캐릭터 레벨과 장비는 사라지지 않나요?',
          '모든 진행도는 브라우저 로컬스토리지에 자동 영구 저장되며, 언제든 설정에서 JSON 파일이나 QR 코드로 백업·복원할 수 있습니다.',
        ],
      ],
      faqsEn: [
        [
          'Can I play this Action RPG without installing anything or making an account?',
          'Yes! Opening /en/game/ drops you straight into Kadan’s 40-episode open world and Tower combat with 0 MB download and 0 sign-up. Progress saves locally in your browser.',
        ],
        [
          'Does it support one-handed mobile play and AUTO combat?',
          'Yes. Both desktop (WASD/mouse) and mobile vertical touchscreens are supported, including a 1-tap AUTO mode that hunts, loots, and returns to your episode map after world events.',
        ],
        [
          'Who are the playable heroes and companions?',
          'You play as Paladin Kadan alongside wind mage Silia, flame prince Ignis, and iron warrior Grimli—each unleashing signature ultimates.',
        ],
      ],
    },
    {
      koPath: '/no-download-pixel-rpg/',
      enPath: '/en/no-download-pixel-rpg/',
      eyebrowKo: '무설치 오픈월드 · 타워 디펜스 액션 RPG',
      eyebrowEn: 'No-Download Open-World & Tower Wave RPG',
      titleKo: '설치 없는 도트·웹툰풍 오픈월드 액션 RPG — 필드·타워·기지마을 눈히어로',
      titleEn: 'No-Download 2D Pixel Action RPG in Browser — Open World & Tower Waves',
      descKo:
        '모바일·PC 웹에서 즉시 즐기는 오픈월드 탈것 모험, 30분 주기 월드 레이드·성체 공성전, 4인 파티 타워 웨이브 액션 RPG 눈히어로(SNSHero.com).',
      descEn:
        'Explore a 40-chapter browser open world with horses, ships, and paragliders, join 30-min World Raids and Siege Castle events, and fight Tower waves with 4 heroes.',
      leadKo:
        '말·마차·선박·패러글라이더를 타고 40화 대륙을 횡단하는 오픈월드 필드, 실시간 접속 모험가와 함께 싸우는 월드 레이드와 성체 공성전, 그리고 카단·실리아·이그니스·그림리 4인 타워 웨이브를 한 게임에서 즐기세요.',
      leadEn:
        'Ride horses, carriages, ships, and paragliders across 40 open-world chapters, fight alongside online adventurers in World Raids & Siege Castles, and clear Tower wave bosses.',
      h2CompareKo: '눈히어로 필드 · 타워 · 엘윈 기지마을 3대 핵심 콘텐츠',
      h2CompareEn: 'Field, Tower & Elwin Base Village Highlights',
      rowsKo: [
        ['필드 오픈월드', '40개 에피소드 대륙 탐험 & 탈것 4종', '말·마차·선박·패러글라이더로 대륙·해양 횡단'],
        ['월드 이벤트', '30분 주기 월드 레이드 & 성체 공성전', 'AUTO 사냥 중 참여 후 완료 시 원래 에피소드 맵 자동 복귀'],
        ['타워 웨이브', '4인 파티 + 10초 무료 필살기 슬롯', '눈보라·녹풍·백색화염 필살기와 레벨업 스킬 각성'],
        ['엘윈 기지마을', '정비 시설 + 3D 문화 공간 & 오락실', '대장간·무기고·은행·3D 도서관·3D 영화관·10곡 OST 연주장'],
        ['실시간 멀티', 'WebSocket 동시 접속 협동 & PK', '다른 모험가와 보스 협동 사냥 및 명예 결투 가능'],
      ],
      rowsEn: [
        ['Open-World Field', '40 chapters & 4 mount types', 'Traverse land, seas & skies via horse, carriage, ship & paraglider'],
        ['World Events', '30-min World Raids & Siege Castle', 'Seamless entry with automatic return to your episode after completion'],
        ['Tower Wave Mode', '4-Hero Party & Free 10s Slot Ultimates', 'Blizzard, Emerald Gale & Flame ultimates plus skill awakenings'],
        ['Elwin Base Village', 'Gear Hub + 3D Cinema/Library + OST Hall', 'Bank, Blacksmith, Armory, 3D Novel/Anime theaters & 10-track OST'],
        ['Live Co-op & PvP', 'Real-time WebSocket multiplayer', 'Cooperate in field hunts or challenge nearby online players'],
      ],
      faqsKo: [
        [
          '필드에서 자동전투(AUTO) 중 월드 레이드나 공성전을 돌면 어떻게 되나요?',
          '월드 레이드나 성체 공성전이 끝나면 자동으로 직전 에피소드 맵으로 복귀해 AUTO 성장을 중단 없이 이어갑니다.',
        ],
        [
          '타워 플레이의 10초 필살기 룰렛은 유료인가요?',
          '아니요. 10초 쿨타임마다 100% 무료로 회전할 수 있으며 카단·실리아·이그니스 필살기나 체력 회복/공격력 버프를 발동합니다.',
        ],
      ],
      faqsEn: [
        [
          'Do I lose my episode progress if I join a World Raid during AUTO play?',
          'No! When a World Raid or Siege event finishes during AUTO mode, the game automatically returns you to your active episode map to continue.',
        ],
        [
          'Does the Royal 3x3 Tower Ultimate Slot cost money or gems?',
          'No, it is 100% free with a 10-second cooldown and features Kadan, Silia, and Ignis in-game hero sprites.',
        ],
      ],
    },
    {
      koPath: '/wiki/guide/',
      enPath: '/en/wiki/guide/',
      eyebrowKo: '공식 40화 액션 RPG 완벽 공략 위키',
      eyebrowEn: 'Official 40-Episode Action RPG Strategy Wiki',
      titleKo: '눈히어로 액션 RPG 공략 가이드 — 초반 육성 · 타워 보스 · 엘윈 기지마을',
      titleEn: 'SNSHero Action RPG Complete Guide — Leveling, Tower Bosses & Elwin Village',
      descKo:
        '눈히어로(SNSHero.com) 초보자부터 40화 클리어·무한 환생까지: 허수아비 튜토리얼, 무기·방어구 강화, 성진의 제단, 타워 필살기 타이밍, 엘윈 기지마을 활용법.',
      descEn:
        'Master SNSHero from Episode 1 to Episode 40 & Endless Reincarnation: Scarecrow Tutorial, Blacksmith & Armory upgrades, Star Altar, Tower Ultimate timing, and Elwin Village.',
      leadKo:
        '에피소드 1 엘윈 마을 허수아비 튜토리얼부터 제40화 심연화신 루시안 토벌과 무한 환생까지, 빠르게 강해지는 실전 성장 루트를 한눈에 확인하세요.',
      leadEn:
        'From the Episode 1 Scarecrow Tutorial in Elwin Village to defeating Abyss Incarnate Lucian at Episode 40 and unlocking Reincarnation, follow this clear progression roadmap.',
      h2CompareKo: '에피소드별 성장 루틴 & 핵심 기능 요약',
      h2CompareEn: 'Progression Roadmap & Core System Breakdown',
      rowsKo: [
        ['EP 1~3 입문', '허수아비 튜토리얼 + 기본 장비 착용', '기초 조작 습득 후 원핸드 AUTO로 골드와 경험치 확보'],
        ['EP 4~15 중반', '카단 각성 + 엘윈 기지마을 대장간·제단', '성진의 제단과 무기고 업그레이드로 공격력·체력 대폭 상승'],
        ['타워 모드 공략', '10초 필살기 슬롯 & 레벨업 스킬 각성', '보스 웨이브 진입 직전 필살기 슬롯을 돌려 광역 제압'],
        ['월드 이벤트', '월드 레이드 & 중앙 성체 공성전', '고효율 전리품 획득 후 현재 에피소드로 자동 복귀'],
        ['EP 40 이후', '엔딩 크레딧 & 무한 환생', '더 강력한 적과 보상으로 끝없는 성장 도전'],
      ],
      rowsEn: [
        ['EP 1–3 Basics', 'Scarecrow Tutorial + Starter Gear', 'Learn movement & skills, then use AUTO mode to farm early gold'],
        ['EP 4–15 Midgame', 'Kadan Awakening + Elwin Blacksmith/Altar', 'Upgrade weapons, armor & Star Altar inside Elwin Base Village'],
        ['Tower Bosses', '10s Free Slot Roulette + Skill Perks', 'Spin Royal 3x3 Slot right as elite waves or bosses spawn'],
        ['World Events', 'World Raid & Central Castle Siege', 'Earn bonus loot & buffs, then auto-return to your episode'],
        ['Post EP 40', 'Ending Credits & Infinite Reincarnation', 'Start a higher-tier Reincarnation cycle for stronger challenges'],
      ],
      faqsKo: [
        [
          '초반에 막힐 때 가장 먼저 확인해야 할 곳은 어디인가요?',
          '엘윈 기지마을의 무기고·대장간·성진의 제단에서 골드로 장비를 업그레이드하고, 유물 보너스를 확인하면 바로 돌파할 수 있습니다.',
        ],
        [
          '공식 웹소설·웹툰·OST도 게임 안에서 볼 수 있나요?',
          '네. 엘윈 기지마을의 3D 도서관에서 웹소설을, 3D 영화관에서 애니메이션을, 음악연주장에서 10곡 오리지널 OST를 바로 감상할 수 있습니다.',
        ],
      ],
      faqsEn: [
        [
          'What should I upgrade first if I hit a tough boss wall?',
          'Visit Elwin Base Village to upgrade weapons and armor at the Blacksmith & Armory, empower stats at the Star Altar, and check collected Story Relics.',
        ],
        [
          'Can I read the story and listen to the 10-track OST inside the game?',
          'Yes! Step inside Elwin Base Village to visit the 3D Library, 3D Cinema, and Original OST Concert Hall at any time.',
        ],
      ],
    },
  ];

  for (const item of ACTION_RPG_LANDINGS) {
    addSitemapPair(item.koPath, item.enPath, '0.92', 'weekly');
    for (const lang of ['ko', 'en']) {
      const isKo = lang === 'ko';
      const pageTitle = `${isKo ? item.titleKo : item.titleEn} | SNSHero.com`;
      const pageDesc = isKo ? item.descKo : item.descEn;
      const selfPath = isKo ? item.koPath : item.enPath;
      const gameCtaHref = isKo ? '/game' : '/en/game/';
      const shots = isKo
        ? [
            { src: '/promo-assets/screenshots/openworld_ko.webp', alt: '눈히어로 40화 오픈월드 필드 액션 RPG 화면' },
            { src: '/promo-assets/screenshots/tower_ko.webp', alt: '눈히어로 4인 파티 타워 웨이브 전투 화면' },
            { src: '/promo-assets/screenshots/village_ko.webp', alt: '눈히어로 엘윈 기지마을 탐험 화면' },
          ]
        : [
            { src: '/promo-assets/screenshots/openworld_en.webp', alt: 'SNSHero 40-episode open-world Action RPG screen' },
            { src: '/promo-assets/screenshots/tower_en.webp', alt: 'SNSHero 4-hero party Tower wave combat screen' },
            { src: '/promo-assets/screenshots/village_en.webp', alt: 'SNSHero Elwin Base Village exploration screen' },
          ];
      const rows = isKo ? item.rowsKo : item.rowsEn;
      const faqs = isKo ? item.faqsKo : item.faqsEn;

      writeHtmlFile(
        distDir,
        selfPath,
        renderWikiShell({
          lang,
          title: pageTitle,
          description: pageDesc,
          koPath: item.koPath,
          enPath: item.enPath,
          ogImage: shots[0].src,
          jsonLdObj: {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'VideoGame',
                name: isKo ? '눈히어로 : 카단의 여정 (SNSHero Action RPG)' : "SNSHero : Kadan's Journey Action RPG",
                url: `${SITE_ORIGIN}${selfPath}`,
                applicationCategory: 'Game',
                operatingSystem: 'Web Browser (Desktop, iOS, Android)',
                genre: ['Action RPG', 'Open World RPG', 'Browser Game'],
                inLanguage: isKo ? 'ko' : 'en',
                isAccessibleForFree: true,
                offers: {
                  '@type': 'Offer',
                  price: '0',
                  priceCurrency: 'USD',
                  availability: 'https://schema.org/InStock',
                },
              },
              {
                '@type': 'FAQPage',
                mainEntity: faqs.map(([q, a]) => ({
                  '@type': 'Question',
                  name: q,
                  acceptedAnswer: { '@type': 'Answer', text: a },
                })),
              },
            ],
          },
          bodyHtml: `
          <span class="eyebrow">${escHtml(isKo ? item.eyebrowKo : item.eyebrowEn)}</span>
          <h1>${escHtml(isKo ? item.titleKo : item.titleEn)}</h1>
          <div class="panel">
            <p style="margin-top:0;font-size:15px;color:#f1f5f9;">${escHtml(isKo ? item.leadKo : item.leadEn)}</p>
            <div class="nav-links" style="margin-top:14px;">
              <a class="btn btn-cta" href="${gameCtaHref}">${isKo ? '⚔️ 설치 없이 바로 액션 RPG 시작 (/game)' : '⚔️ Play Browser Action RPG Free Now'}</a>
              <a class="btn" href="${isKo ? '/book' : '/en/book/'}">${isKo ? '📖 40화 공식 웹소설' : '📖 40-EP Official Web Novel'}</a>
            </div>
          </div>

          <h2>${escHtml(isKo ? item.h2CompareKo : item.h2CompareEn)}</h2>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>${isKo ? '항목' : 'Feature'}</th>
                  <th>${isKo ? '기존 / 일반 게임' : 'Typical Comparison'}</th>
                  <th>SNSHero.com</th>
                </tr>
              </thead>
              <tbody>
                ${rows
                  .map(
                    ([k, col1, col2]) => `<tr>
                  <td><strong>${escHtml(k)}</strong></td>
                  <td style="color:#cbd5e1;">${escHtml(col1)}</td>
                  <td style="color:#fde68a;">${escHtml(col2)}</td>
                </tr>`,
                  )
                  .join('')}
              </tbody>
            </table>
          </div>

          <h2>${isKo ? '실제 인게임 플레이 화면 (무설치 웹 실행)' : 'Real In-Game Browser Screenshots (Zero Install)'}</h2>
          <div class="shot-grid">
            ${shots
              .map(
                (s) => `<div class="shot-box">
              <img src="${s.src}" alt="${escHtml(s.alt)}" loading="lazy" />
              <div style="font-size:12px;color:#cbd5e1;margin-top:6px;">${escHtml(s.alt)}</div>
            </div>`,
              )
              .join('')}
          </div>

          <h2>${isKo ? '공식 허브 & 액션 RPG 가이드' : 'Official Hubs & Action RPG Guides'}</h2>
          <div class="faction-nav">
            <a class="btn" href="${isKo ? '/free-browser-action-rpg/' : '/en/free-browser-action-rpg/'}">${isKo ? '무설치 웹 액션 RPG' : 'Free Browser Action RPG'}</a>
            <a class="btn" href="${isKo ? '/no-download-pixel-rpg/' : '/en/no-download-pixel-rpg/'}">${isKo ? '오픈월드 · 타워 RPG' : 'Open-World & Tower RPG'}</a>
            <a class="btn" href="${isKo ? '/wiki/guide/' : '/en/wiki/guide/'}">${isKo ? '액션 RPG 완벽 공략' : 'Complete Strategy Guide'}</a>
            <a class="btn" href="${isKo ? '/webtoon' : '/en/webtoon/'}">${isKo ? '풀컬러 보이스 웹툰' : 'Full-Color Webtoon'}</a>
          </div>

          <h2>${isKo ? '자주 묻는 질문 (FAQ)' : 'Frequently Asked Questions (FAQ)'}</h2>
          ${faqs
            .map(
              ([q, a]) => `<div class="faq-item">
            <h3>${escHtml(q)}</h3>
            <p>${escHtml(a)}</p>
          </div>`,
            )
            .join('')}
          <div class="panel" style="text-align:center;">
            <p style="margin-top:0;">${isKo ? '지금 브라우저에서 설치·로그인 없이 카단과 4인 파티의 모험을 시작하세요.' : 'Jump straight into Kadan’s 40-episode open world and Tower battles right in your browser.'}</p>
            <a class="btn btn-cta" href="${gameCtaHref}">${isKo ? '⚔️ 지금 바로 SNSHero 액션 RPG 시작하기' : '⚔️ Launch SNSHero Action RPG Free'}</a>
          </div>`,
        }),
      );
    }
  }

  // ── STEP 2D: Generate Complete Multilingual sitemap.xml (10-Locale & Bilingual xhtml:link hreflang, English x-default) ──
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemapEntries
  .map((u) => {
    const alts =
      u.alternates || [
        { hreflang: 'ko', path: u.koPath },
        { hreflang: 'en', path: u.enPath },
        { hreflang: 'x-default', path: u.enPath },
      ];
    const xhtmlLinks = alts
      .map((a) => `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${SITE_ORIGIN}${a.path}" />`)
      .join('\n');
    return `  <url>
    <loc>${SITE_ORIGIN}${u.loc}</loc>
${xhtmlLinks}
    <lastmod>${TODAY_ISO}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`;
  })
  .join('\n')}
</urlset>
`;
  fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf8');
  if (fs.existsSync(publicDir)) {
    fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), sitemapXml, 'utf8');
  }

  console.log(
    `[seo-generator] Generated ${legacyRedirects.length} legacy 200-redirect routes + ${sitemapEntries.length} canonical multilingual SEO pages in sitemap.xml.`,
  );
}
