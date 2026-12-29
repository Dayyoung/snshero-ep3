import type { QuestEquipItem, QuestLang } from './types';
import { rollDiaSupplyChestDrops } from '../dia/diaDropEngine';
import { getDiaRpgState } from '../dia/diaRpgState';
import { makeFakeArenaEquipFromD2 } from '../dia/diaArenaSkillsBridge';

export type TownSectorId = 'farming' | 'mining' | 'trade';
export type TownDistrictId = 'hall' | 'mine' | 'farm' | 'trade';

export interface TownDistrictDef {
  id: TownDistrictId;
  nameKo: string;
  nameEn: string;
  shortKo: string;
  shortEn: string;
  descKo: string;
  descEn: string;
  icon: string;
  accent: string;
  baseGoldPerMin: number;
  workerGoldPerMin: number;
  baseCap: number;
  readyThreshold: number;
  upgradeBaseCost: number;
  workerBaseCost: number;
}

export interface TownDistrictState {
  id: TownDistrictId;
  level: number; // 1..10
  workers: number; // 0..5
  pendingGold: number;
  lastCollectedAt: number;
}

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
  districts: Record<TownDistrictId, TownDistrictState>;
}

export const TOWN_STORAGE_KEY = 'snshero_quest_kingsmarch_v1';
export const MAX_DISTRICT_LEVEL = 10;
export const MAX_DISTRICT_WORKERS = 5;

export const TOWN_DISTRICT_ORDER: TownDistrictId[] = ['hall', 'mine', 'farm', 'trade'];

export const TOWN_DISTRICT_DEFS: Record<TownDistrictId, TownDistrictDef> = {
  hall: {
    id: 'hall',
    nameKo: '마을 회관',
    nameEn: 'Town Hall',
    shortKo: '회관',
    shortEn: 'Hall',
    descKo: '마을 세금 징수 · 레벨당 전 구역 효율 +15%',
    descEn: 'Town taxes · +15% all district output per Lv',
    icon: 'hall',
    accent: '#eab308',
    baseGoldPerMin: 40,
    workerGoldPerMin: 26,
    baseCap: 600,
    readyThreshold: 30,
    upgradeBaseCost: 220,
    workerBaseCost: 160,
  },
  mine: {
    id: 'mine',
    nameKo: '서리 광산',
    nameEn: 'Frost Mine',
    shortKo: '광산',
    shortEn: 'Mine',
    descKo: '미스릴·금광석 자동 채굴 및 골드 정산',
    descEn: 'Auto-mines mithril & ore into Gold',
    icon: 'mine',
    accent: '#38bdf8',
    baseGoldPerMin: 52,
    workerGoldPerMin: 34,
    baseCap: 750,
    readyThreshold: 25,
    upgradeBaseCost: 200,
    workerBaseCost: 150,
  },
  farm: {
    id: 'farm',
    nameKo: '엘윈 농장',
    nameEn: 'Elwin Farm',
    shortKo: '농장',
    shortEn: 'Farm',
    descKo: '서리베리·곡물 자동 재배 및 수확 골드',
    descEn: 'Auto-grows frostberries & crops into Gold',
    icon: 'farm',
    accent: '#22c55e',
    baseGoldPerMin: 48,
    workerGoldPerMin: 32,
    baseCap: 700,
    readyThreshold: 25,
    upgradeBaseCost: 180,
    workerBaseCost: 140,
  },
  trade: {
    id: 'trade',
    nameKo: '항구 교역소',
    nameEn: 'Trade Post',
    shortKo: '교역소',
    shortEn: 'Trade',
    descKo: '원정 무역 수익 자동 정산 · 250G↑ 장비 보너스',
    descEn: 'Auto trade profits · Bonus gear at 250G+',
    icon: 'trade',
    accent: '#f97316',
    baseGoldPerMin: 60,
    workerGoldPerMin: 40,
    baseCap: 950,
    readyThreshold: 40,
    upgradeBaseCost: 260,
    workerBaseCost: 180,
  },
};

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

function createInitialDistricts(now: number): Record<TownDistrictId, TownDistrictState> {
  return {
    hall: { id: 'hall', level: 1, workers: 1, pendingGold: 45, lastCollectedAt: now },
    mine: { id: 'mine', level: 1, workers: 1, pendingGold: 95, lastCollectedAt: now },
    farm: { id: 'farm', level: 1, workers: 1, pendingGold: 120, lastCollectedAt: now },
    trade: { id: 'trade', level: 1, workers: 1, pendingGold: 15, lastCollectedAt: now },
  };
}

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
    districts: createInitialDistricts(now),
  };
}

export function loadTownState(now = Date.now()): TownManagementState {
  if (typeof window === 'undefined') return createInitialTownState(now);
  try {
    const raw = window.localStorage.getItem(TOWN_STORAGE_KEY);
    if (!raw) return createInitialTownState(now);
    const parsed = JSON.parse(raw) as Partial<TownManagementState>;
    const base = createInitialTownState(now);
    const rawDistricts = parsed.districts as Partial<Record<TownDistrictId, Partial<TownDistrictState>>> | undefined;
    const districts: Record<TownDistrictId, TownDistrictState> = { ...base.districts };
    for (const id of TOWN_DISTRICT_ORDER) {
      const saved = rawDistricts?.[id];
      if (saved) {
        districts[id] = {
          id,
          level: Math.max(1, Math.min(MAX_DISTRICT_LEVEL, Math.floor(Number(saved.level) || 1))),
          workers: Math.max(0, Math.min(MAX_DISTRICT_WORKERS, Math.floor(Number(saved.workers) || 0))),
          pendingGold: Math.max(0, Number(saved.pendingGold) || 0),
          lastCollectedAt: typeof saved.lastCollectedAt === 'number' ? saved.lastCollectedAt : now,
        };
      }
    }
    const merged: TownManagementState = {
      ...base,
      ...parsed,
      workers: Array.isArray(parsed.workers) && parsed.workers.length > 0 ? parsed.workers : base.workers,
      lastTickAt: typeof parsed.lastTickAt === 'number' ? parsed.lastTickAt : now,
      districts,
    };
    return tickTownProduction(merged, now);
  } catch {
    return createInitialTownState(now);
  }
}

export interface TownProsperityTier {
  minTotalLevel: number;
  nameKo: string;
  nameEn: string;
  atkMult: number;
  hpMult: number;
  goldBonus: number;
  expBonus: number;
}

export interface TownProsperitySummary {
  totalDistrictLevel: number;
  activeTier: TownProsperityTier | null;
  nextTier: TownProsperityTier | null;
}

export const KINGSMARCH_PROSPERITY_TIERS: TownProsperityTier[] = [
  {
    minTotalLevel: 8,
    nameKo: '개척지 번영',
    nameEn: 'Frontier Prosperity',
    atkMult: 1.04,
    hpMult: 1.05,
    goldBonus: 10,
    expBonus: 8,
  },
  {
    minTotalLevel: 16,
    nameKo: '성채 교역로',
    nameEn: 'Citadel Tradeway',
    atkMult: 1.09,
    hpMult: 1.1,
    goldBonus: 20,
    expBonus: 16,
  },
  {
    minTotalLevel: 26,
    nameKo: '황금 영지',
    nameEn: 'Golden Domain',
    atkMult: 1.14,
    hpMult: 1.16,
    goldBonus: 30,
    expBonus: 24,
  },
  {
    minTotalLevel: 36,
    nameKo: '불멸의 왕도',
    nameEn: 'Sovereign Capital',
    atkMult: 1.2,
    hpMult: 1.22,
    goldBonus: 40,
    expBonus: 32,
  },
];

let cachedTownProsperity: TownProsperitySummary | null = null;

export function getTownProsperitySummary(
  state: Pick<TownManagementState, 'districts'> | null | undefined,
): TownProsperitySummary {
  const totalDistrictLevel = TOWN_DISTRICT_ORDER.reduce(
    (sum, id) => sum + Math.max(1, Math.floor(state?.districts?.[id]?.level || 1)),
    0,
  );
  let activeTier: TownProsperityTier | null = null;
  let nextTier: TownProsperityTier | null = null;
  for (const tier of KINGSMARCH_PROSPERITY_TIERS) {
    if (totalDistrictLevel >= tier.minTotalLevel) {
      activeTier = tier;
    } else if (!nextTier) {
      nextTier = tier;
    }
  }
  return { totalDistrictLevel, activeTier, nextTier };
}

export function getCachedTownProsperitySummary(): TownProsperitySummary {
  if (cachedTownProsperity) return cachedTownProsperity;
  if (typeof window === 'undefined') {
    return {
      totalDistrictLevel: 4,
      activeTier: null,
      nextTier: KINGSMARCH_PROSPERITY_TIERS[0],
    };
  }
  try {
    const raw = window.localStorage.getItem(TOWN_STORAGE_KEY);
    if (!raw) {
      cachedTownProsperity = {
        totalDistrictLevel: 4,
        activeTier: null,
        nextTier: KINGSMARCH_PROSPERITY_TIERS[0],
      };
      return cachedTownProsperity;
    }
    const parsed = JSON.parse(raw) as Partial<TownManagementState>;
    cachedTownProsperity = getTownProsperitySummary(parsed as TownManagementState);
    return cachedTownProsperity;
  } catch {
    cachedTownProsperity = {
      totalDistrictLevel: 4,
      activeTier: null,
      nextTier: KINGSMARCH_PROSPERITY_TIERS[0],
    };
    return cachedTownProsperity;
  }
}

export function saveTownState(state: TownManagementState): void {
  cachedTownProsperity = getTownProsperitySummary(state);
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

export function getDistrictGoldPerMin(state: TownManagementState, id: TownDistrictId): number {
  const def = TOWN_DISTRICT_DEFS[id];
  const dist = state.districts[id];
  const hallLevel = state.districts.hall?.level || 1;
  const hallMult = 1 + (hallLevel - 1) * 0.15;
  const raw = def.baseGoldPerMin * (1 + (dist.level - 1) * 0.4) + dist.workers * def.workerGoldPerMin;
  return Math.round(raw * hallMult);
}

export function getDistrictCap(state: TownManagementState, id: TownDistrictId): number {
  const def = TOWN_DISTRICT_DEFS[id];
  const dist = state.districts[id];
  const hallLevel = state.districts.hall?.level || 1;
  const hallCapMult = 1 + (hallLevel - 1) * 0.1;
  return Math.round(def.baseCap * (1 + (dist.level - 1) * 0.55) * (1 + dist.workers * 0.25) * hallCapMult);
}

export function isDistrictRewardReady(state: TownManagementState, id: TownDistrictId): boolean {
  const def = TOWN_DISTRICT_DEFS[id];
  const dist = state.districts[id];
  return Math.floor(dist?.pendingGold || 0) >= def.readyThreshold;
}

export function getReadyDistrictCount(state: TownManagementState): number {
  return TOWN_DISTRICT_ORDER.filter((id) => isDistrictRewardReady(state, id)).length;
}

export function getTotalPendingTownGold(state: TownManagementState): number {
  return TOWN_DISTRICT_ORDER.reduce((sum, id) => sum + Math.floor(state.districts[id]?.pendingGold || 0), 0);
}

export function getDistrictUpgradeCost(state: TownManagementState, id: TownDistrictId): number | null {
  const dist = state.districts[id];
  if (!dist || dist.level >= MAX_DISTRICT_LEVEL) return null;
  const def = TOWN_DISTRICT_DEFS[id];
  return Math.round(def.upgradeBaseCost * Math.pow(1.65, dist.level - 1));
}

export function getDistrictWorkerCost(state: TownManagementState, id: TownDistrictId): number | null {
  const dist = state.districts[id];
  if (!dist || dist.workers >= MAX_DISTRICT_WORKERS) return null;
  const def = TOWN_DISTRICT_DEFS[id];
  return Math.round(def.workerBaseCost * Math.pow(1.75, dist.workers));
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

/**
 * Timestamp-based real-time & offline production accumulator (up to 24h offline cap).
 */
export function tickTownProduction(state: TownManagementState, now = Date.now()): TownManagementState {
  const elapsedMs = Math.max(0, Math.min(now - state.lastTickAt, 1000 * 60 * 60 * 24));
  if (elapsedMs < 800) return state;
  const elapsedMin = elapsedMs / 60000;
  const farmRate = getSectorOutputPerMin(state, 'farming');
  const mineRate = getSectorOutputPerMin(state, 'mining');
  const nextCrops = Math.min(state.cropsCap, state.crops + farmRate * elapsedMin);
  const nextOre = Math.min(state.oreCap, state.ore + mineRate * elapsedMin);

  const nextDistricts = { ...state.districts };
  for (const id of TOWN_DISTRICT_ORDER) {
    const dist = state.districts[id];
    const ratePerMin = getDistrictGoldPerMin(state, id);
    const cap = getDistrictCap(state, id);
    const nextGold = Math.min(cap, dist.pendingGold + ratePerMin * elapsedMin);
    nextDistricts[id] = {
      ...dist,
      pendingGold: Number(nextGold.toFixed(2)),
    };
  }

  return {
    ...state,
    crops: Number(nextCrops.toFixed(2)),
    ore: Number(nextOre.toFixed(2)),
    districts: nextDistricts,
    lastTickAt: now,
  };
}

export function collectDistrictReward(
  state: TownManagementState,
  id: TownDistrictId,
  heroLevel: number,
  lang: QuestLang,
  now = Date.now(),
): {
  nextState: TownManagementState;
  gold: number;
  items: QuestEquipItem[];
  toast: string;
} {
  const dist = state.districts[id];
  const def = TOWN_DISTRICT_DEFS[id];
  const gold = Math.floor(dist.pendingGold);
  if (gold <= 0) {
    return { nextState: state, gold: 0, items: [], toast: '' };
  }

  const items: QuestEquipItem[] = [];
  if (id === 'trade' && gold >= 250) {
    const diaState = getDiaRpgState();
    const reinc = diaState.profile.reincarnation || 0;
    const mlvl = Math.max(12, Math.min(99, heroLevel + dist.level * 4 + reinc * 15));
    const rolled = rollDiaSupplyChestDrops(dist.level >= 4 ? 'silver' : 'bronze', mlvl, reinc, diaState.derived.magicFind);
    if (rolled[0]) {
      items.push(makeFakeArenaEquipFromD2(rolled[0], mlvl));
    }
  }

  const nextState: TownManagementState = {
    ...state,
    totalGoldEarned: state.totalGoldEarned + gold,
    totalShipmentsDone: id === 'trade' ? state.totalShipmentsDone + 1 : state.totalShipmentsDone,
    districts: {
      ...state.districts,
      [id]: {
        ...dist,
        pendingGold: 0,
        lastCollectedAt: now,
      },
    },
  };

  const name = lang === 'ko' ? def.nameKo : def.nameEn;
  const gearSuffix =
    items.length > 0
      ? lang === 'ko'
        ? ` + 보너스 장비 ${items.length}종!`
        : ` + ${items.length} bonus gear!`
      : '';
  const toast =
    lang === 'ko'
      ? `[${name}] 보상 수령: +${gold.toLocaleString()} Gold${gearSuffix}`
      : `[${name}] collected: +${gold.toLocaleString()} Gold${gearSuffix}`;

  return { nextState, gold, items, toast };
}

export function upgradeDistrictState(
  state: TownManagementState,
  id: TownDistrictId,
): TownManagementState {
  const dist = state.districts[id];
  if (!dist || dist.level >= MAX_DISTRICT_LEVEL) return state;
  return {
    ...state,
    districts: {
      ...state.districts,
      [id]: {
        ...dist,
        level: dist.level + 1,
      },
    },
  };
}

export function assignDistrictWorkerState(
  state: TownManagementState,
  id: TownDistrictId,
): TownManagementState {
  const dist = state.districts[id];
  if (!dist || dist.workers >= MAX_DISTRICT_WORKERS) return state;
  return {
    ...state,
    districts: {
      ...state.districts,
      [id]: {
        ...dist,
        workers: dist.workers + 1,
      },
    },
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
  const diaState = getDiaRpgState();
  const reinc = diaState.profile.reincarnation || 0;
  const mlvl = Math.max(15, Math.min(99, heroLevel + (route.id === 'dragonspire' ? 15 : route.id === 'avalon' ? 8 : 2) + reinc * 15));
  const tier = route.id === 'dragonspire' ? 'gold' : route.id === 'avalon' ? 'silver' : 'bronze';
  const rolled = rollDiaSupplyChestDrops(tier, mlvl, reinc, diaState.derived.magicFind);
  const items: QuestEquipItem[] = rolled
    .slice(0, Math.max(1, route.itemCount))
    .map((d) => makeFakeArenaEquipFromD2(d, mlvl));
  const routeName = lang === 'ko' ? route.nameKo : route.nameEn;
  const summary =
    lang === 'ko'
      ? `[${routeName}] 무역선 귀환: +${gold.toLocaleString()}G & 장비 ${items.length}종 획득`
      : `[${routeName}] ship returned: +${gold.toLocaleString()}G & ${items.length} gear item(s)`;
  return { gold, items, summary };
}
