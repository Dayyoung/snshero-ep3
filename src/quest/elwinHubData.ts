import { PORTRAITS } from './storyCampaign';
import type { ElwinFacilityId, TavernNpcAction } from './types';

export interface ElwinHubFacilityDef {
  id: ElwinFacilityId;
  buildingKey: string;
  x: number;
  y: number;
  wTiles: number;
  hTiles: number;
  doorX: number;
  doorY: number;
  npcX: number;
  npcY: number;
  npcSpriteId: string;
  npcPortraitUrl: string;
  npcNameKo: string;
  npcNameEn: string;
  labelKo: string;
  labelEn: string;
  descKo: string;
  descEn: string;
  accentColor: string;
}

export interface TavernNpcDef {
  id: string;
  action: TavernNpcAction;
  x: number;
  y: number;
  spriteId: string;
  portraitUrl: string;
  nameKo: string;
  nameEn: string;
  roleKo: string;
  roleEn: string;
  descKo: string;
  descEn: string;
  gameUrl: string;
  accentColor: string;
}

export type ElwinHubTileKind =
  | 'border'
  | 'grass'
  | 'road'
  | 'plaza'
  | 'terrace_grass'
  | 'cliff_wall'
  | 'stairs'
  | 'water'
  | 'bridge';

export interface ElwinHubDecorProp {
  key: string;
  x: number;
  y: number;
  scale?: number;
  kind?: 'tree' | 'lamp' | 'windmill' | 'barrel' | 'sign';
}

export interface ElwinHubFenceSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface ElwinHubFlowerCluster {
  x: number;
  y: number;
  color: string;
}

export const ELWIN_HUB_SIZE = {
  width: 40,
  height: 28,
  spawnX: 20,
  spawnY: 16,
  portalX: 20,
  portalY: 14,
};

export function getElwinHubTileKind(x: number, y: number): ElwinHubTileKind {
  if (x <= 0 || y <= 0 || x >= ELWIN_HUB_SIZE.width - 1 || y >= ELWIN_HUB_SIZE.height - 1) {
    return 'border';
  }

  // Carved stone staircase passages & cliff retaining wall at y === 10
  if (y === 10) {
    if ((x >= 7 && x <= 9) || (x >= 19 && x <= 21) || (x >= 30 && x <= 32)) {
      return 'stairs';
    }
    return 'cliff_wall';
  }

  // Wooden bridge spanning the southern brook
  if (x >= 12 && x <= 14 && y >= 21 && y <= 22) {
    return 'bridge';
  }

  // West meadow pond & southern village brook
  if (x >= 2 && x <= 4 && y >= 12 && y <= 15) {
    return 'water';
  }
  if ((x === 12 || x === 13) && y >= 19 && y <= 26) {
    return 'water';
  }

  // Central cobblestone courtyard around the Diablo Return Portal
  if (x >= 16 && x <= 24 && y >= 12 && y <= 17) {
    return 'plaza';
  }

  // Village avenues & facility walkways
  const isMainVertical = x >= 19 && x <= 21 && y >= 7 && y <= 24;
  const isMainHorizontal = y >= 15 && y <= 16 && x >= 6 && x <= 34;
  const isTerraceWalkway =
    y === 9 && x >= 7 && x <= 32;
  const isBankBranch = x >= 7 && x <= 9 && y >= 8 && y <= 15;
  const isAltarBranch = x >= 30 && x <= 32 && y >= 8 && y <= 14;
  const isSouthShopRoad = y >= 21 && y <= 22 && x >= 6 && x <= 15;
  const isSouthTavernRoad = y >= 23 && y <= 24 && x >= 15 && x <= 24;
  const isSouthTowerRoad = y >= 22 && y <= 23 && x >= 25 && x <= 33;

  if (
    isMainVertical ||
    isMainHorizontal ||
    isTerraceWalkway ||
    isBankBranch ||
    isAltarBranch ||
    isSouthShopRoad ||
    isSouthTavernRoad ||
    isSouthTowerRoad
  ) {
    return 'road';
  }

  // Elevated northern plateau
  if (y >= 1 && y <= 9) {
    return 'terrace_grass';
  }

  return 'grass';
}

export const ELWIN_HUB_FACILITIES: ElwinHubFacilityDef[] = [
  {
    id: 'bank',
    buildingKey: 'elwin_bank',
    x: 6,
    y: 4,
    wTiles: 4.5,
    hTiles: 3.6,
    doorX: 8,
    doorY: 8,
    npcX: 8,
    npcY: 9,
    npcSpriteId: 'villagegirl',
    npcPortraitUrl: PORTRAITS.elwin,
    npcNameKo: '엘윈',
    npcNameEn: 'Elwin',
    labelKo: '엘윈 금고 (은행)',
    labelEn: 'Elwin Bank',
    descKo: '사망 시 소지 골드가 바닥에 떨어집니다. 은행에 예치해 안전하게 보관하세요.',
    descEn: 'Unbanked gold drops on death. Deposit gold here for safekeeping.',
    accentColor: '#fbbf24',
  },
  {
    id: 'armory',
    buildingKey: 'elwin_armory',
    x: 17,
    y: 3,
    wTiles: 5.5,
    hTiles: 4.2,
    doorX: 20,
    doorY: 7,
    npcX: 19,
    npcY: 8,
    npcSpriteId: 'gawain',
    npcPortraitUrl: PORTRAITS.gawain,
    npcNameKo: '가웨인',
    npcNameEn: 'Gawain',
    labelKo: '기사단 무기고',
    labelEn: 'Order Armory',
    descKo: '주 캐릭터(카단/셀리아/이그니스/그림리) 전환 및 SNSHero 직업 특성을 연마합니다.',
    descEn: 'Switch playable hero and upgrade SNSHero class traits.',
    accentColor: '#f59e0b',
  },
  {
    id: 'altar',
    buildingKey: 'elwin_altar',
    x: 29,
    y: 4,
    wTiles: 4.5,
    hTiles: 3.8,
    doorX: 31,
    doorY: 8,
    npcX: 31,
    npcY: 9,
    npcSpriteId: 'villagegirl',
    npcPortraitUrl: PORTRAITS.titania,
    npcNameKo: '티타니아',
    npcNameEn: 'Titania',
    labelKo: '성진의 제단',
    labelEn: 'Star Altar',
    descKo: '골드를 바쳐 영웅의 영구 축복(체력·공격·운)을 각성시킵니다.',
    descEn: 'Offer Gold to awaken permanent Starlight blessings.',
    accentColor: '#38bdf8',
  },
  {
    id: 'shop',
    buildingKey: 'elwin_smithy',
    x: 5,
    y: 17,
    wTiles: 5.0,
    hTiles: 3.8,
    doorX: 7,
    doorY: 21,
    npcX: 8,
    npcY: 22,
    npcSpriteId: 'boss_ironforge',
    npcPortraitUrl: PORTRAITS.ironforge,
    npcNameKo: '아이언포지',
    npcNameEn: 'Ironforge',
    labelKo: '대장간 · 상점',
    labelEn: 'Forge & Shop',
    descKo: '장비·물약을 골드로 거래하고 보유 무구와 방어구를 강화합니다.',
    descEn: 'Buy/sell gear and potions, or reinforce equipped items.',
    accentColor: '#fb7185',
  },
  {
    id: 'supply_shop',
    buildingKey: 'elwin_supply_shop',
    x: 24.5,
    y: 18,
    wTiles: 4.2,
    hTiles: 3.6,
    doorX: 26,
    doorY: 22,
    npcX: 26,
    npcY: 23,
    npcSpriteId: 'villager',
    npcPortraitUrl: PORTRAITS.elwin,
    npcNameKo: '보급관 세라',
    npcNameEn: 'Quartermaster Sera',
    labelKo: '눈히어로 보급소',
    labelEn: 'Supply Shop',
    descKo: '광고 영구 제거 및 카단 전용 스킨 3종(산타·알렉산더·팬더)을 구매·장착합니다. (/game · /card 통합 공유)',
    descEn: 'Purchase Ad Removal & Kadan Skins (Santa, Alexander, Panda) synced across /game & /card.',
    accentColor: '#fbbf24',
  },
  {
    id: 'tavern',
    buildingKey: 'elwin_tavern',
    x: 17,
    y: 18,
    wTiles: 6.0,
    hTiles: 4.5,
    doorX: 20,
    doorY: 23,
    npcX: 19,
    npcY: 23,
    npcSpriteId: 'npc_balian',
    npcPortraitUrl: PORTRAITS.balian,
    npcNameKo: '발리안',
    npcNameEn: 'Balian',
    labelKo: '엘윈 선술집 (입장)',
    labelEn: 'Elwin Tavern (Enter)',
    descKo: '선술집 문으로 직접 걸어 들어가 카드 대전·도박장·상점 NPC들을 만나보세요.',
    descEn: 'Walk inside the Tavern to meet NPCs for Card Duels, Gamble, Packs & Quests.',
    accentColor: '#34d399',
  },
  {
    id: 'infinite_tower',
    buildingKey: 'elwin_tower',
    x: 30,
    y: 17,
    wTiles: 4.6,
    hTiles: 4.8,
    doorX: 32,
    doorY: 22,
    npcX: 31,
    npcY: 23,
    npcSpriteId: 'boss_gandar',
    npcPortraitUrl: PORTRAITS.gandar,
    npcNameKo: '간다르',
    npcNameEn: 'Gandar',
    labelKo: '무한의 탑',
    labelEn: 'Infinite Tower',
    descKo: '40화 클리어 후 해금되는 끝없는 심연 카오스 도전 던전입니다.',
    descEn: 'Endless chaos dungeon unlocked after clearing Episode 40.',
    accentColor: '#c084fc',
  },
  {
    id: 'ranking_tower',
    buildingKey: 'elwin_ranking',
    x: 31,
    y: 11,
    wTiles: 4.2,
    hTiles: 3.8,
    doorX: 33,
    doorY: 15,
    npcX: 30,
    npcY: 15,
    npcSpriteId: 'boss_aeolus',
    npcPortraitUrl: PORTRAITS.aeolus,
    npcNameKo: '아이올로스',
    npcNameEn: 'Aeolus',
    labelKo: '실시간 랭킹탑',
    labelEn: 'Live Ranking Tower',
    descKo: '에피소드 1~40별 최고 점수 영웅 기록을 실시간으로 확인합니다.',
    descEn: 'View real-time top scores across Episodes 1–40.',
    accentColor: '#fde047',
  },
  {
    id: 'arcade',
    buildingKey: 'elwin_arcade',
    x: 11,
    y: 11,
    wTiles: 4.5,
    hTiles: 3.6,
    doorX: 13,
    doorY: 15,
    npcX: 12,
    npcY: 15,
    npcSpriteId: 'companion_celia',
    npcPortraitUrl: PORTRAITS.celia,
    npcNameKo: '실리아',
    npcNameEn: 'Silia',
    labelKo: '엘윈 오락실',
    labelEn: 'Elwin Arcade',
    descKo: '슬롯머신 연습·라스트 워 서바이벌·슬라임 경주로 골드를 획득하세요.',
    descEn: 'Play Slot Practice, Last War Survival & Slime Race for Gold.',
    accentColor: '#f472b6',
  },
  {
    id: 'mailbox',
    buildingKey: 'elwin_mailbox',
    x: 25,
    y: 11,
    wTiles: 3.2,
    hTiles: 3.0,
    doorX: 26,
    doorY: 15,
    npcX: 25,
    npcY: 15,
    npcSpriteId: 'kaze',
    npcPortraitUrl: PORTRAITS.kaze,
    npcNameKo: '카제',
    npcNameEn: 'Kaze',
    labelKo: '보상 메일함',
    labelEn: 'Reward Mailbox',
    descKo: '보상메일 수령 및 이메일·푸시 알림(구글 시트 연동)을 설정합니다.',
    descEn: 'Claim reward mails & opt in to Email/Push alerts (Google Sheets).',
    accentColor: '#38bdf8',
  },
  {
    id: 'library',
    buildingKey: 'elwin_library',
    x: 11,
    y: 4,
    wTiles: 4.5,
    hTiles: 3.6,
    doorX: 13,
    doorY: 8,
    npcX: 13,
    npcY: 9,
    npcSpriteId: 'villagegirl',
    npcPortraitUrl: PORTRAITS.titania,
    npcNameKo: '사서 아리아',
    npcNameEn: 'Librarian Aria',
    labelKo: '엘윈 도서관 (3D VR)',
    labelEn: 'Elwin 3D Library',
    descKo: 'Three.js 3D VR 서재에서 40화 웹소설과 웹툰을 펼쳐 읽어보세요.',
    descEn: 'Explore 40 episodes of Web Novel & Webtoon inside the 3D VR Library.',
    accentColor: '#a78bfa',
  },
  {
    id: 'cinema',
    buildingKey: 'elwin_cinema',
    x: 23,
    y: 4,
    wTiles: 4.8,
    hTiles: 3.6,
    doorX: 25,
    doorY: 8,
    npcX: 25,
    npcY: 9,
    npcSpriteId: 'king',
    npcPortraitUrl: PORTRAITS.leonar,
    npcNameKo: '영사기사 맥스',
    npcNameEn: 'Projectionist Max',
    labelKo: '엘윈 영화관 (3D VR)',
    labelEn: 'Elwin 3D Cinema',
    descKo: '20개 좌석 중 원하는 자리를 골라 3D VR 실사 극장에서 극장판을 감상하세요.',
    descEn: 'Pick any of 20 seats to watch the SNSHero Movie in a 3D VR theater.',
    accentColor: '#f43f5e',
  },
  {
    id: 'concert_hall',
    buildingKey: 'elwin_concert',
    x: 5,
    y: 11,
    wTiles: 4.5,
    hTiles: 3.6,
    doorX: 7,
    doorY: 15,
    npcX: 7,
    npcY: 16,
    npcSpriteId: 'villager',
    npcPortraitUrl: PORTRAITS.kaze,
    npcNameKo: '음유시인 릭',
    npcNameEn: 'Bard Rick',
    labelKo: '엘윈 음악연주장 (OST)',
    labelEn: 'Elwin Concert Hall (OST)',
    descKo: 'NPC에게 연주할 카단 OST 곡을 선택해 3D 음악연주장에서 감상하세요.',
    descEn: 'Pick a Kadan OST track with Bard Rick and enjoy it inside the 3D Concert Hall.',
    accentColor: '#f59e0b',
  },
  {
    id: 'kingsmarch',
    buildingKey: 'elwin_kingsmarch',
    x: 24,
    y: 11,
    wTiles: 4.5,
    hTiles: 3.6,
    doorX: 26,
    doorY: 15,
    npcX: 25,
    npcY: 15,
    npcSpriteId: 'npc_gilgamesh',
    npcPortraitUrl: PORTRAITS.gilgamesh,
    npcNameKo: '경영관 요한',
    npcNameEn: 'Steward Johan',
    labelKo: '엘윈 경영소 (킹스마치)',
    labelEn: 'Town Hall (Kingsmarch)',
    descKo: '주민을 고용해 농사·채광 자원을 모으고 항구 무역선으로 골드와 초전설 장비를 획득합니다.',
    descEn: 'Hire villagers to farm & mine, then dispatch trade ships for Gold and Mythic gear.',
    accentColor: '#10b981',
  },
];

export const ELWIN_HUB_DECOR_TREES: ElwinHubDecorProp[] = [
  // Authentic BrowserQuest lush green oak trees framing Elwin Village
  { key: 'pine', x: 1, y: 1, scale: 1.2, kind: 'tree' },
  { key: 'pine', x: 4, y: 1, scale: 1.15, kind: 'tree' },
  { key: 'pine', x: 12, y: 2, scale: 1.1, kind: 'tree' },
  { key: 'pine', x: 14, y: 3, scale: 1.15, kind: 'tree' },
  { key: 'pine', x: 24, y: 3, scale: 1.15, kind: 'tree' },
  { key: 'pine', x: 26, y: 2, scale: 1.1, kind: 'tree' },
  { key: 'pine', x: 35, y: 2, scale: 1.2, kind: 'tree' },
  { key: 'pine', x: 37, y: 5, scale: 1.15, kind: 'tree' },

  // Authentic BrowserQuest stone village well overlooking the western meadow
  { key: 'windmill', x: 2, y: 6, scale: 1.15, kind: 'windmill' },

  // Pond & brookside authentic BrowserQuest oak trees
  { key: 'pine', x: 1, y: 11, scale: 1.2, kind: 'tree' },
  { key: 'pine', x: 5, y: 12, scale: 1.05, kind: 'tree' },
  { key: 'pine', x: 10, y: 18, scale: 1.15, kind: 'tree' },
  { key: 'pine', x: 15, y: 20, scale: 1.05, kind: 'tree' },

  // Southern & eastern woodland BrowserQuest oak trees
  { key: 'pine', x: 1, y: 24, scale: 1.2, kind: 'tree' },
  { key: 'pine', x: 4, y: 24, scale: 1.05, kind: 'tree' },
  { key: 'pine', x: 36, y: 12, scale: 1.1, kind: 'tree' },
  { key: 'pine', x: 37, y: 17, scale: 1.15, kind: 'tree' },
  { key: 'pine', x: 37, y: 24, scale: 1.2, kind: 'tree' },
  { key: 'pine', x: 26, y: 24, scale: 1.05, kind: 'tree' },

  // Warm village streetlamps lighting avenues, bridge & tavern entrance
  { key: 'street_lamp', x: 15, y: 12, scale: 0.9, kind: 'lamp' },
  { key: 'street_lamp', x: 25, y: 12, scale: 0.9, kind: 'lamp' },
  { key: 'street_lamp', x: 15, y: 17, scale: 0.9, kind: 'lamp' },
  { key: 'street_lamp', x: 25, y: 17, scale: 0.9, kind: 'lamp' },
  { key: 'street_lamp', x: 11, y: 20, scale: 0.9, kind: 'lamp' },
  { key: 'street_lamp', x: 23, y: 22, scale: 0.9, kind: 'lamp' },
];

export const ELWIN_HUB_FENCES: ElwinHubFenceSegment[] = [
  // Bank cottage garden fence
  { x1: 3, y1: 8, x2: 5, y2: 8 },
  // Star Altar sanctuary fence
  { x1: 34, y1: 8, x2: 37, y2: 8 },
  // Forge & Shop yard fence
  { x1: 3, y1: 23, x2: 5, y2: 23 },
  // Southern plaza rail flanking the brook overlook
  { x1: 9, y1: 18, x2: 11, y2: 18 },
];

export const ELWIN_HUB_FLOWERS: ElwinHubFlowerCluster[] = [
  { x: 12, y: 6, color: '#fde047' },
  { x: 13, y: 7, color: '#f472b6' },
  { x: 26, y: 6, color: '#60a5fa' },
  { x: 27, y: 7, color: '#fde047' },
  { x: 6, y: 12, color: '#f472b6' },
  { x: 7, y: 13, color: '#fb923c' },
  { x: 26, y: 13, color: '#fde047' },
  { x: 27, y: 12, color: '#60a5fa' },
  { x: 10, y: 24, color: '#f472b6' },
  { x: 15, y: 25, color: '#fde047' },
  { x: 28, y: 24, color: '#60a5fa' },
  { x: 35, y: 22, color: '#fb923c' },
];

export const TAVERN_INTERIOR_SIZE = {
  width: 24,
  height: 16,
  spawnX: 12,
  spawnY: 13,
  exitX: 12,
  exitY: 14,
};

export interface LibraryLibrarianDef {
  id: 'lib_novel' | 'lib_webtoon';
  shelf: 'novel' | 'webtoon';
  x: number;
  y: number;
  spriteId: string;
  portraitUrl: string;
  nameKo: string;
  nameEn: string;
  roleKo: string;
  roleEn: string;
  descKo: string;
  descEn: string;
  accentColor: string;
}

export const LIBRARY_INTERIOR_SIZE = {
  width: 24,
  height: 16,
  spawnX: 12,
  spawnY: 13,
  exitX: 12,
  exitY: 14,
};

export const LIBRARY_LIBRARIANS: LibraryLibrarianDef[] = [
  {
    id: 'lib_novel',
    shelf: 'novel',
    x: 6,
    y: 7,
    spriteId: 'villagegirl',
    portraitUrl: PORTRAITS.titania,
    nameKo: '왼쪽 사서 · 아리아',
    nameEn: 'Left Librarian · Aria',
    roleKo: '웹소설 40권 서고',
    roleEn: '40-Vol Web Novel Wing',
    descKo: '『카단의 여정』 웹소설 40권을 선택해 3D 하드커버 도서관에서 읽어보세요.',
    descEn: 'Choose from 40 Web Novel volumes of Kadan’s Journey to read in 3D.',
    accentColor: '#fbbf24',
  },
  {
    id: 'lib_webtoon',
    shelf: 'webtoon',
    x: 18,
    y: 7,
    spriteId: 'villagegirl',
    portraitUrl: PORTRAITS.eliana,
    nameKo: '오른쪽 사서 · 엘리아나',
    nameEn: 'Right Librarian · Eliana',
    roleKo: '웹툰 40화 화첩 서고',
    roleEn: '40-Ep Webtoon Wing',
    descKo: '『눈히어로』 웹툰 40화를 선택해 3D 하드커버 도서관에서 감상하세요.',
    descEn: 'Choose from 40 Webtoon episodes of SNSHero to view in 3D.',
    accentColor: '#38bdf8',
  },
];

export function isLibraryTileWalkable(x: number, y: number): boolean {
  if (x < 1 || y < 3 || x >= LIBRARY_INTERIOR_SIZE.width - 1 || y >= LIBRARY_INTERIOR_SIZE.height - 1) {
    return false;
  }
  // Left & Right bookshelves along west/east walls
  if ((x === 1 || x === 22) && y >= 3 && y <= 11) return false;
  // Left & Right librarian reading desks (just behind the librarians at y=6)
  if (y === 6 && ((x >= 5 && x <= 7) || (x >= 17 && x <= 19))) return false;
  // Center display podium
  if (y === 5 && x >= 11 && x <= 12) return false;
  return true;
}

export const ELWIN_HUB_STORY_NPC: TavernNpcDef = {
  id: 'hub_story',
  action: 'story',
  x: 17,
  y: 15,
  spriteId: 'hercul_spar',
  portraitUrl: PORTRAITS.hercul,
  nameKo: '헤르쿨 (스토리모드)',
  nameEn: 'Hercul (Story Mode)',
  roleKo: '카드 스토리모드 · 카단의 여정',
  roleEn: "Card Story Mode · Kadan's Journey",
  descKo: '40화 풀보이스 카드 배틀 스토리모드(카단의 여정)로 바로 출격합니다.',
  descEn: "Launch directly into the 40-episode voiced Card Story Mode (Kadan's Journey).",
  gameUrl: '/card?mode=story&from=hub',
  accentColor: '#10b981',
};

export const TAVERN_NPCS: TavernNpcDef[] = [
  {
    id: 'tavern_story',
    action: 'story',
    x: 12,
    y: 6,
    spriteId: 'hercul_spar',
    portraitUrl: PORTRAITS.hercul,
    nameKo: '헤르쿨 (스토리모드)',
    nameEn: 'Hercul (Story Mode)',
    roleKo: '카드 스토리모드 · 카단의 여정',
    roleEn: "Card Story Mode · Kadan's Journey",
    descKo: '40화 풀보이스 카드 배틀 스토리모드(카단의 여정)로 바로 출격합니다.',
    descEn: "Launch directly into the 40-episode voiced Card Story Mode (Kadan's Journey).",
    gameUrl: '/card?mode=story&from=game',
    accentColor: '#10b981',
  },
  {
    id: 'tavern_ranked',
    action: 'ranked',
    x: 5,
    y: 5,
    spriteId: 'aleksandar',
    portraitUrl: PORTRAITS.aleksandar,
    nameKo: '알렉산다르',
    nameEn: 'Aleksandar',
    roleKo: '랭킹대전 안내인',
    roleEn: 'Ranked Duel Master',
    descKo: '실전 카드 랭킹대전으로 입장합니다.',
    descEn: 'Enter Ranked Card Battle Arena.',
    gameUrl: '/card?mode=ranked&from=game',
    accentColor: '#fbbf24',
  },
  {
    id: 'tavern_gamble',
    action: 'gamble',
    x: 12,
    y: 4,
    spriteId: 'villager',
    portraitUrl: PORTRAITS.walker,
    nameKo: '워커',
    nameEn: 'Walker',
    roleKo: '보가트 도박장',
    roleEn: 'Bogart Gamble Hall',
    descKo: '골드를 걸고 짜릿한 일확천금 도박 대전을 펼칩니다.',
    descEn: 'Wager Gold in high-stakes Bogart Gamble duels.',
    gameUrl: '/card?mode=gamble&from=game',
    accentColor: '#f43f5e',
  },
  {
    id: 'tavern_pack',
    action: 'pack',
    x: 19,
    y: 5,
    spriteId: 'ysela',
    portraitUrl: PORTRAITS.aila,
    nameKo: '아일라',
    nameEn: 'Aila',
    roleKo: '카드팩 개봉소 (팩구매)',
    roleEn: 'Card Pack Merchant',
    descKo: '눈히어로 카드팩을 구매하고 개봉합니다.',
    descEn: 'Purchase and open SNSHero card packs.',
    gameUrl: '/card?mode=pack&from=game',
    accentColor: '#38bdf8',
  },
  {
    id: 'tavern_quests',
    action: 'quests',
    x: 5,
    y: 10,
    spriteId: 'ysela',
    portraitUrl: PORTRAITS.ysela,
    nameKo: '이셀라',
    nameEn: 'Ysela',
    roleKo: '모험가 의뢰일지',
    roleEn: 'Quest Log',
    descKo: '일일 의뢰일지와 보상을 확인합니다.',
    descEn: 'Inspect daily Tavern quests and claim rewards.',
    gameUrl: '/card?mode=quests&from=game',
    accentColor: '#34d399',
  },
  {
    id: 'tavern_collection',
    action: 'collection',
    x: 12,
    y: 9,
    spriteId: 'sorcerer',
    portraitUrl: PORTRAITS.malfuon,
    nameKo: '말푸온',
    nameEn: 'Malfuon',
    roleKo: '내 카드첩 · 덱 편성',
    roleEn: 'My Card Collection',
    descKo: '수집한 카드첩을 열람하고 덱을 편성합니다.',
    descEn: 'Browse your card collection and build decks.',
    gameUrl: '/card?mode=collection&from=game',
    accentColor: '#a78bfa',
  },
  {
    id: 'tavern_gold',
    action: 'gold',
    x: 19,
    y: 10,
    spriteId: 'npc_gilgamesh',
    portraitUrl: PORTRAITS.gilgamesh,
    nameKo: '길가메시',
    nameEn: 'Gilgamesh',
    roleKo: '선술집 골드 구매소',
    roleEn: 'Gold & Supply Shop',
    descKo: '선술집 상점에서 골드 및 팩 상품을 구매합니다.',
    descEn: 'Visit the Tavern shop for Gold & bundle supplies.',
    gameUrl: '/card?open=shop&category=gold&from=game',
    accentColor: '#fb923c',
  },
];

export interface ElwinRoamingNpcDef {
  id: string;
  spriteId: string;
  nameKo: string;
  nameEn: string;
  roleKo: string;
  roleEn: string;
  color: string;
  speed: number;
  waypoints: Array<{ x: number; y: number }>;
  linesKo: string[];
  linesEn: string[];
}

export const ELWIN_ROAMING_NPCS: ElwinRoamingNpcDef[] = [
  {
    id: 'roam_baker',
    spriteId: 'npc_villager_baker',
    nameKo: '제빵사 브루노',
    nameEn: 'Baker Bruno',
    roleKo: '엘윈 빵집',
    roleEn: 'Town Baker',
    color: '#fde68a',
    speed: 1.25,
    waypoints: [
      { x: 16, y: 15 },
      { x: 24, y: 15 },
      { x: 24, y: 12 },
      { x: 16, y: 12 },
    ],
    linesKo: [
      '갓 구운 바게트 냄새가 광장까지 퍼지네!',
      '모험 떠나기 전에 따뜻한 빵 하나 챙겨 가!',
      '오늘 반죽이 유난히 잘 부풀었구먼~',
    ],
    linesEn: [
      'Freshly baked baguettes right out of the oven!',
      'Grab a warm loaf before heading out, friend!',
      'The dough rose wonderfully today~',
    ],
  },
  {
    id: 'roam_farmer',
    spriteId: 'npc_villager_farmer',
    nameKo: '농부 토마스',
    nameEn: 'Farmer Thomas',
    roleKo: '킹스마치 농부',
    roleEn: 'Town Farmer',
    color: '#86efac',
    speed: 1.35,
    waypoints: [
      { x: 9, y: 15 },
      { x: 15, y: 15 },
      { x: 15, y: 22 },
      { x: 9, y: 22 },
    ],
    linesKo: [
      '올해 서리베리 풍작이야! 마을 경영소에서 수확해 가!',
      '주민을 더 고용하면 농산물이 쑥쑥 쌓이지.',
      '황금사과는 무역선에 실으면 엄청난 값이 나가!',
    ],
    linesEn: [
      'Frostberries are thriving! Harvest them at the Town Hall!',
      'Hire more workers to grow crops even faster.',
      'Golden Apples fetch a fortune on trade ships!',
    ],
  },
  {
    id: 'roam_elder',
    spriteId: 'npc_villager_elder',
    nameKo: '마을 어르신 오스틴',
    nameEn: 'Elder Austin',
    roleKo: '엘윈 원로',
    roleEn: 'Village Elder',
    color: '#fdba74',
    speed: 0.95,
    waypoints: [
      { x: 20, y: 9 },
      { x: 31, y: 9 },
      { x: 31, y: 15 },
      { x: 22, y: 15 },
    ],
    linesKo: [
      '허허, 오늘도 엘윈 마을이 평화롭구나.',
      '필드에 무지개 고블린이 나타났다는 소문이 있네!',
      '전설의 "수수께끼 갑옷"은 1초마다 대시한다더군!',
    ],
    linesEn: [
      'Haha, Elwin Village is peaceful as ever today.',
      'Rumor says a Rainbow Goblin was spotted in the field!',
      'They say the Mythic Enigma Armor grants a 1s Dash!',
    ],
  },
  {
    id: 'roam_merchant',
    spriteId: 'npc_villager_merchant',
    nameKo: '무역상 클라라',
    nameEn: 'Trader Clara',
    roleKo: '항구 무역 길드',
    roleEn: 'Trade Guild',
    color: '#fde047',
    speed: 1.5,
    waypoints: [
      { x: 19, y: 23 },
      { x: 26, y: 23 },
      { x: 26, y: 16 },
      { x: 19, y: 16 },
    ],
    linesKo: [
      '아발론행 무역선이 곧 출항합니다!',
      '농작물과 광석을 함께 보내면 전설 장비가 돌아와요.',
      '보급소에서 스킨과 광고제거도 확인해 보세요!',
    ],
    linesEn: [
      'Trade ship to Avalon departing soon!',
      'Ship crops and ore together for Mythic loot crates!',
      'Check out Skins & Ad-Free in the Supply Depot!',
    ],
  },
  {
    id: 'roam_florist',
    spriteId: 'npc_villager_florist',
    nameKo: '꽃집 아가씨 리나',
    nameEn: 'Florist Lina',
    roleKo: '엘윈 꽃집',
    roleEn: 'Village Florist',
    color: '#f9a8d4',
    speed: 1.38,
    waypoints: [
      { x: 17, y: 16 },
      { x: 17, y: 13 },
      { x: 23, y: 13 },
      { x: 23, y: 16 },
    ],
    linesKo: [
      '카단님! 무지개 동산에 핑크 곰이랑 유니콘이 산대요!',
      '해바라기랑 데이지가 활짝 피었어요~',
      '선술집 미니게임도 한 판 해보세요!',
    ],
    linesEn: [
      'Kadan! I heard Pink Bears & Unicorns live in Whimsydale!',
      'The sunflowers and daisies are in full bloom~',
      'Try the minigames inside the Tavern too!',
    ],
  },
  {
    id: 'roam_scholar',
    spriteId: 'npc_villager_scholar',
    nameKo: '견습 학자 에린',
    nameEn: 'Scholar Erin',
    roleKo: '엘윈 도서관',
    roleEn: 'Village Scholar',
    color: '#c4b5fd',
    speed: 1.28,
    waypoints: [
      { x: 8, y: 9 },
      { x: 18, y: 9 },
      { x: 20, y: 12 },
      { x: 12, y: 15 },
      { x: 8, y: 15 },
    ],
    linesKo: [
      '도서관 3D 서재에서 소설 연대기를 읽고 왔어요!',
      '성진의 제단에서 축복을 올리면 전투력이 쑥쑥 올라가요!',
      '무지개 포탈이 열리면 꼭 들어가 보세요!',
    ],
    linesEn: [
      'Just finished reading the chronicles in the 3D Library!',
      'Blessings at the Star Altar boost your combat power!',
      'Never miss a Rainbow Portal when one opens!',
    ],
  },
];

export function isElwinHubTileWalkable(x: number, y: number): boolean {
  const kind = getElwinHubTileKind(x, y);
  if (kind === 'border' || kind === 'cliff_wall' || kind === 'water') {
    return false;
  }
  // Western windmill foundation (x: 2..3, y: 6..7)
  if (x >= 2 && x <= 3 && y >= 6 && y <= 7) {
    return false;
  }
  for (const f of ELWIN_HUB_FACILITIES) {
    const bw = Math.floor(f.wTiles);
    const bh = Math.floor(f.hTiles);
    // Keep front doorway row walkable
    if (x >= f.x && x < f.x + bw && y >= f.y && y < f.y + bh - 1) {
      return false;
    }
  }
  return true;
}

export function isTavernTileWalkable(x: number, y: number): boolean {
  if (x < 1 || y < 2 || x >= TAVERN_INTERIOR_SIZE.width - 1 || y >= TAVERN_INTERIOR_SIZE.height - 1) {
    return false;
  }
  // Corner oak ale barrels
  if (y === 3 && (x === 2 || x === 21)) return false;
  // Bar counter at top center
  if (y === 3 && x >= 7 && x <= 16) return false;
  // Two wooden tables
  if ((x === 7 || x === 8) && (y === 7 || y === 8)) return false;
  if ((x === 15 || x === 16) && (y === 7 || y === 8)) return false;
  return true;
}
