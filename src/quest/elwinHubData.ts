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

export const ELWIN_HUB_SIZE = {
  width: 40,
  height: 28,
  spawnX: 20,
  spawnY: 16,
  portalX: 20,
  portalY: 14,
};

export const ELWIN_HUB_FACILITIES: ElwinHubFacilityDef[] = [
  {
    id: 'bank',
    buildingKey: 'ch0_cottage',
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
    buildingKey: 'ch2_keep',
    x: 17,
    y: 3,
    wTiles: 5.5,
    hTiles: 4.2,
    doorX: 20,
    doorY: 7,
    npcX: 19,
    npcY: 8,
    npcSpriteId: 'forestnpc',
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
    buildingKey: 'ch1_shrine',
    x: 29,
    y: 4,
    wTiles: 4.5,
    hTiles: 3.8,
    doorX: 31,
    doorY: 8,
    npcX: 31,
    npcY: 9,
    npcSpriteId: 'portrait_titania',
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
    buildingKey: 'ch1_smithy',
    x: 5,
    y: 17,
    wTiles: 5.0,
    hTiles: 3.8,
    doorX: 7,
    doorY: 21,
    npcX: 8,
    npcY: 22,
    npcSpriteId: 'portrait_ironforge',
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
    id: 'tavern',
    buildingKey: 'ch1_inn',
    x: 17,
    y: 18,
    wTiles: 6.0,
    hTiles: 4.5,
    doorX: 20,
    doorY: 23,
    npcX: 19,
    npcY: 23,
    npcSpriteId: 'guard',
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
    buildingKey: 'ch2_tower',
    x: 30,
    y: 17,
    wTiles: 4.6,
    hTiles: 4.8,
    doorX: 32,
    doorY: 22,
    npcX: 31,
    npcY: 23,
    npcSpriteId: 'portrait_gandar',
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
    buildingKey: 'ch8_portal',
    x: 31,
    y: 11,
    wTiles: 4.2,
    hTiles: 3.8,
    doorX: 33,
    doorY: 15,
    npcX: 30,
    npcY: 15,
    npcSpriteId: 'king',
    npcPortraitUrl: PORTRAITS.aeolus,
    npcNameKo: '아이올로스',
    npcNameEn: 'Aeolus',
    labelKo: '실시간 랭킹탑',
    labelEn: 'Live Ranking Tower',
    descKo: '에피소드 1~40별 최고 점수 영웅 기록을 실시간으로 확인합니다.',
    descEn: 'View real-time top scores across Episodes 1–40.',
    accentColor: '#fde047',
  },
];

export const ELWIN_HUB_DECOR_TREES: Array<{ key: string; x: number; y: number }> = [
  { key: 'snowy_pine1', x: 2, y: 2 },
  { key: 'snowy_pine2', x: 13, y: 3 },
  { key: 'snowy_pine1', x: 25, y: 3 },
  { key: 'snowy_pine2', x: 36, y: 3 },
  { key: 'street_lamp', x: 15, y: 12 },
  { key: 'street_lamp', x: 25, y: 12 },
  { key: 'street_lamp', x: 15, y: 19 },
  { key: 'street_lamp', x: 25, y: 19 },
  { key: 'snowy_pine1', x: 2, y: 24 },
  { key: 'snowy_pine2', x: 37, y: 24 },
];

export const TAVERN_INTERIOR_SIZE = {
  width: 24,
  height: 16,
  spawnX: 12,
  spawnY: 13,
  exitX: 12,
  exitY: 14,
};

export const TAVERN_NPCS: TavernNpcDef[] = [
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
    gameUrl: '/game.html?mode=ranked&from=quest',
    accentColor: '#fbbf24',
  },
  {
    id: 'tavern_gamble',
    action: 'gamble',
    x: 12,
    y: 4,
    spriteId: 'portrait_walker',
    portraitUrl: PORTRAITS.walker,
    nameKo: '워커',
    nameEn: 'Walker',
    roleKo: '보가트 도박장',
    roleEn: 'Bogart Gamble Hall',
    descKo: '골드를 걸고 짜릿한 일확천금 도박 대전을 펼칩니다.',
    descEn: 'Wager Gold in high-stakes Bogart Gamble duels.',
    gameUrl: '/game.html?mode=gamble&from=quest',
    accentColor: '#f43f5e',
  },
  {
    id: 'tavern_pack',
    action: 'pack',
    x: 19,
    y: 5,
    spriteId: 'portrait_aila',
    portraitUrl: PORTRAITS.aila,
    nameKo: '아일라',
    nameEn: 'Aila',
    roleKo: '카드팩 개봉소 (팩구매)',
    roleEn: 'Card Pack Merchant',
    descKo: '눈히어로 카드팩을 구매하고 개봉합니다.',
    descEn: 'Purchase and open SNSHero card packs.',
    gameUrl: '/game.html?mode=pack&from=quest',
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
    gameUrl: '/game.html?mode=quests&from=quest',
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
    gameUrl: '/game.html?mode=collection&from=quest',
    accentColor: '#a78bfa',
  },
  {
    id: 'tavern_gold',
    action: 'gold',
    x: 19,
    y: 10,
    spriteId: 'villager',
    portraitUrl: PORTRAITS.gilgamesh,
    nameKo: '길가메시',
    nameEn: 'Gilgamesh',
    roleKo: '선술집 골드 구매소',
    roleEn: 'Gold & Supply Shop',
    descKo: '선술집 상점에서 골드 및 팩 상품을 구매합니다.',
    descEn: 'Visit the Tavern shop for Gold & bundle supplies.',
    gameUrl: '/game.html?open=shop&category=gold&from=quest',
    accentColor: '#fb923c',
  },
];

export function isElwinHubTileWalkable(x: number, y: number): boolean {
  if (x < 1 || y < 1 || x >= ELWIN_HUB_SIZE.width - 1 || y >= ELWIN_HUB_SIZE.height - 1) {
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
  // Bar counter at top center
  if (y === 3 && x >= 7 && x <= 16) return false;
  // Two wooden tables
  if ((x === 7 || x === 8) && (y === 7 || y === 8)) return false;
  if ((x === 15 || x === 16) && (y === 7 || y === 8)) return false;
  return true;
}
