import type { QuestEquipItem, QuestLang } from './types';
import { createEnigmaMythicArmor, rollEquipmentDrop } from './rpgData';

export type TownSectorId = 'farming' | 'mining' | 'trade';

export interface TownWorker {
  id: string;
  nameKo: string;
  nameEn: string;
  sector: TownSectorId;
  rank: 1 | 2 | 3; // 1=견습, 2=숙련, 3=장인
  outputPerMin: number;
  hireCost: number;
}

export interface TradeRouteDef {
  id: 'lumen' | 'avalon' | 'dragonspire';
  nameKo: string;
  nameEn: string;
  descKo: string;
  descEn: string;
  durationSec: number;
  cropCost: number;
  oreCost: number;
  goldRewardBase: number;
  itemCount: number;
  mythicChance: number;
}

export interface ActiveShipment {
  routeId: TradeRouteDef['id'];
  startedAt: number;
  arrivesAt: number;
  cropSent: number;
  oreSent: number;
  tradePower: number;
}

export interface TownManagementState {
  crops: number;
  ore: number;
  cropsCap: number;
  oreCap: number;
  workers: TownWorker[];
  activeShipment: ActiveShipment | null;
  totalShipmentsDone: number;
  totalGoldEarned: number;
  lastTickAt: number;
}

export const TOWN_STORAGE_KEY = 'snshero_quest_kingsmarch_v1';

export const TRADE_ROUTES: TradeRouteDef[] = [
  {
    id: 'lumen',
    nameKo: '루멘 근해 항로',
    nameEn: 'Lumen Coastal Route',
    descKo: '빠른 근해 무역 · 골드 + 희귀~전설 장비 1종',
    descEn: 'Quick coastal trade · Gold + 1 Rare–Legendary item',
    durationSec: 25,
    cropCost: 15,
    oreCost: 10,
    goldRewardBase: 320,
    itemCount: 1,
    mythicChance: 0.03,
  },
  {
    id: 'avalon',
    nameKo: '아발론 황금 항로',
    nameEn: 'Avalon Golden Route',
    descKo: '중거리 교역 · 대량 골드 + 전설 장비 1~2종 (수수께끼 확률)',
    descEn: 'Mid-range trade · High Gold + 2 Legendary items (Enigma chance)',
    durationSec: 65,
    cropCost: 45,
    oreCost: 35,
    goldRewardBase: 980,
    itemCount: 2,
    mythicChance: 0.12,
  },
  {
    id: 'dragonspire',
    nameKo: '드래곤스파이어 원정 항로',
    nameEn: 'Dragonspire Expedition',
    descKo: '최상급 원정 무역 · 초대량 골드 + 전설~초전설(수수께끼) 장비 2종',
    descEn: 'Elite expedition · Massive Gold + 2 Legendary–Mythic (Enigma) items',
    durationSec: 120,
    cropCost: 90,
    oreCost: 75,
    goldRewardBase: 2400,
    itemCount: 2,
    mythicChance: 0.35,
  },
];

const WORKER_NAMES: Record<TownSectorId, Array<{ ko: string; en: string }>> = {
  farming: [
    { ko: '농부 토마스', en: 'Farmer Thomas' },
    { ko: '원예사 한나', en: 'Grower Hannah' },
    { ko: '수확장 밀러', en: 'Harvester Miller' },
    { ko: '서리농부 클로이', en: 'Frost-Grower Chloe' },
    { ko: '대농장주 오웬', en: 'Master Planter Owen' },
  ],
  mining: [
    { ko: '광부 브론', en: 'Miner Bron' },
    { ko: '채굴공 도린', en: 'Digger Dorin' },
    { ko: '미스릴공 카일', en: 'Mithril-Hand Kyle' },
    { ko: '광맥지기 발더', en: 'Vein-Keeper Balder' },
    { ko: '성진채굴장 토르', en: 'Star-Miner Thor' },
  ],
  trade: [
    { ko: '항해사 클라라', en: 'Sailor Clara' },
    { ko: '무역상 마르코', en: 'Trader Marco' },
    { ko: '선장 에드워드', en: 'Captain Edward' },
    { ko: '대항해가 셀레나', en: 'Navigator Selena' },
    { ko: '길드선단장 레온', en: 'Fleet Master Leon' },
  ],
};

export function createInitialTownState(now = Date.now()): TownManagementState {
  return {
    crops: 25,
    ore: 20,
    cropsCap: 300,
    oreCap: 300,
    workers: [
      {
        id: 'w_farm_0',
        nameKo: WORKER_NAMES.farming[0].ko,
        nameEn: WORKER_NAMES.farming[0].en,
        sector: 'farming',
        rank: 1,
        outputPerMin: 18,
        hireCost: 0,
      },
      {
        id: 'w_mine_0',
        nameKo: WORKER_NAMES.mining[0].ko,
        nameEn: WORKER_NAMES.mining[0].en,
        sector: 'mining',
        rank: 1,
        outputPerMin: 14,
        hireCost: 0,
      },
    ],
    activeShipment: null,
    totalShipmentsDone: 0,
    totalGoldEarned: 0,
    lastTickAt: now,
  };
}

export function loadTownState(): TownManagementState {
  if (typeof window === 'undefined') return createInitialTownState();
  try {
    const raw = window.localStorage.getItem(TOWN_STORAGE_KEY);
    if (!raw) return createInitialTownState();
    const parsed = JSON.parse(raw) as Partial<TownManagementState>;
    const base = createInitialTownState();
    return {
      ...base,
      ...parsed,
      workers: Array.isArray(parsed.workers) && parsed.workers.length > 0 ? parsed.workers : base.workers,
      lastTickAt: typeof parsed.lastTickAt === 'number' ? parsed.lastTickAt : Date.now(),
    };
  } catch {
    return createInitialTownState();
  }
}

export function saveTownState(state: TownManagementState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TOWN_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota error
  }
}

export function getSectorOutputPerMin(state: TownManagementState, sector: TownSectorId): number {
  return state.workers
    .filter((w) => w.sector === sector)
    .reduce((sum, w) => sum + w.outputPerMin, 0);
}

export function getNextWorkerOffer(state: TownManagementState, sector: TownSectorId): TownWorker | null {
  const existing = state.workers.filter((w) => w.sector === sector);
  if (existing.length >= 5) return null;
  const idx = existing.length;
  const rank: 1 | 2 | 3 = idx >= 3 ? 3 : idx >= 1 ? 2 : 1;
  const baseOut = sector === 'farming' ? 20 : sector === 'mining' ? 16 : 25;
  const outputPerMin = Math.round(baseOut * (1 + idx * 0.45));
  const hireCost = Math.round(180 * Math.pow(1.85, idx));
  const nm = WORKER_NAMES[sector][idx] || { ko: `주민 #${idx + 1}`, en: `Worker #${idx + 1}` };
  return {
    id: `w_${sector}_${idx}_${Date.now()}`,
    nameKo: nm.ko,
    nameEn: nm.en,
    sector,
    rank,
    outputPerMin,
    hireCost,
  };
}

export function tickTownProduction(state: TownManagementState, now = Date.now()): TownManagementState {
  const elapsedMs = Math.max(0, Math.min(now - state.lastTickAt, 1000 * 60 * 60 * 12));
  if (elapsedMs < 800) return state;
  const elapsedMin = elapsedMs / 60000;
  const farmRate = getSectorOutputPerMin(state, 'farming');
  const mineRate = getSectorOutputPerMin(state, 'mining');
  const nextCrops = Math.min(state.cropsCap, state.crops + farmRate * elapsedMin);
  const nextOre = Math.min(state.oreCap, state.ore + mineRate * elapsedMin);
  return {
    ...state,
    crops: Number(nextCrops.toFixed(2)),
    ore: Number(nextOre.toFixed(2)),
    lastTickAt: now,
  };
}

export function resolveShipmentRewards(
  shipment: ActiveShipment,
  heroLevel: number,
  lang: QuestLang,
): { gold: number; items: QuestEquipItem[]; summary: string } {
  const route = TRADE_ROUTES.find((r) => r.id === shipment.routeId) || TRADE_ROUTES[0];
  const mult = 1 + shipment.tradePower * 0.015;
  const gold = Math.round(route.goldRewardBase * mult * (0.92 + Math.random() * 0.22));
  const items: QuestEquipItem[] = [];
  for (let i = 0; i < route.itemCount; i++) {
    if (Math.random() < route.mythicChance) {
      items.push(createEnigmaMythicArmor(Math.max(1, heroLevel)));
    } else {
      const magicFindBonus = route.id === 'lumen' ? 40 : route.id === 'avalon' ? 95 : 160;
      items.push(rollEquipmentDrop(Math.max(1, heroLevel), route.id !== 'lumen', magicFindBonus));
    }
  }
  const routeName = lang === 'ko' ? route.nameKo : route.nameEn;
  const summary =
    lang === 'ko'
      ? `⛵ ${routeName} 무역선 귀환! +${gold.toLocaleString()}G & 장비 ${items.length}종 획득`
      : `⛵ ${routeName} returned! +${gold.toLocaleString()}G & ${items.length} gear item(s)`;
  return { gold, items, summary };
}
