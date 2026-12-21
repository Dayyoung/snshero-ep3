export type DiaEquipSlot =
  | 'weapon'
  | 'offhand'
  | 'helm'
  | 'armor'
  | 'gloves'
  | 'belt'
  | 'boots'
  | 'amulet'
  | 'ring1'
  | 'ring2';

export type DiaItemRarity = 'normal' | 'magic' | 'rare' | 'unique';

export interface DiaItemStats {
  atk?: number;
  rangedAtk?: number;
  spellPct?: number;
  def?: number;
  blockPct?: number;
  ar?: number;
  hp?: number;
  mp?: number;
  str?: number;
  dex?: number;
  vit?: number;
  ene?: number;
  critPct?: number;
  allRes?: number;
  fireRes?: number;
  coldRes?: number;
  lightRes?: number;
  poisonRes?: number;
}

export interface DiaEquipItem {
  id: string;
  slot: DiaEquipSlot;
  rarity: DiaItemRarity;
  nameKo: string;
  nameEn: string;
  baseTypeKo: string;
  baseTypeEn: string;
  reqLevel: number;
  reqStr: number;
  reqDex: number;
  stats: DiaItemStats;
}

export const DIA_EQUIP_SLOTS: Array<{
  slot: DiaEquipSlot;
  labelKo: string;
  labelEn: string;
}> = [
  { slot: 'helm', labelKo: '투구', labelEn: 'Helm' },
  { slot: 'amulet', labelKo: '목걸이', labelEn: 'Amulet' },
  { slot: 'weapon', labelKo: '무기', labelEn: 'Weapon' },
  { slot: 'armor', labelKo: '갑옷', labelEn: 'Armor' },
  { slot: 'offhand', labelKo: '보조무기', labelEn: 'Off-Hand' },
  { slot: 'gloves', labelKo: '장갑', labelEn: 'Gloves' },
  { slot: 'ring1', labelKo: '반지 1', labelEn: 'Ring 1' },
  { slot: 'belt', labelKo: '벨트', labelEn: 'Belt' },
  { slot: 'ring2', labelKo: '반지 2', labelEn: 'Ring 2' },
  { slot: 'boots', labelKo: '부츠', labelEn: 'Boots' },
];

export const DIA_RARITY_STYLE: Record<
  DiaItemRarity,
  { color: string; border: string; bg: string; labelKo: string; labelEn: string }
> = {
  normal: {
    color: '#e7e5e4',
    border: 'rgba(168, 162, 158, 0.45)',
    bg: 'rgba(28, 25, 23, 0.72)',
    labelKo: '일반',
    labelEn: 'Normal',
  },
  magic: {
    color: '#60a5fa',
    border: 'rgba(96, 165, 250, 0.55)',
    bg: 'rgba(15, 23, 42, 0.78)',
    labelKo: '마법',
    labelEn: 'Magic',
  },
  rare: {
    color: '#facc15',
    border: 'rgba(250, 204, 21, 0.62)',
    bg: 'rgba(36, 28, 12, 0.8)',
    labelKo: '희귀',
    labelEn: 'Rare',
  },
  unique: {
    color: '#d4af37',
    border: 'rgba(212, 175, 55, 0.85)',
    bg: 'rgba(42, 30, 12, 0.88)',
    labelKo: '유니크',
    labelEn: 'Unique',
  },
};

export function createStarterEquipmentAndBag(): {
  equipment: Record<DiaEquipSlot, DiaEquipItem | null>;
  inventory: DiaEquipItem[];
} {
  const equipment: Record<DiaEquipSlot, DiaEquipItem | null> = {
    weapon: {
      id: 'dia-init-weapon',
      slot: 'weapon',
      rarity: 'normal',
      nameKo: '수련자의 강철 검',
      nameEn: 'Initiate Steel Blade',
      baseTypeKo: '장검',
      baseTypeEn: 'Long Sword',
      reqLevel: 1,
      reqStr: 10,
      reqDex: 0,
      stats: { atk: 12, ar: 25 },
    },
    offhand: {
      id: 'dia-init-offhand',
      slot: 'offhand',
      rarity: 'normal',
      nameKo: '엘윈 나무 방패',
      nameEn: 'Elwin Buckler',
      baseTypeKo: '소형 방패',
      baseTypeEn: 'Buckler',
      reqLevel: 1,
      reqStr: 10,
      reqDex: 0,
      stats: { def: 14, blockPct: 12, allRes: 4 },
    },
    helm: null,
    armor: {
      id: 'dia-init-armor',
      slot: 'armor',
      rarity: 'normal',
      nameKo: '가죽 흉갑',
      nameEn: 'Quilted Leather Armor',
      baseTypeKo: '경갑',
      baseTypeEn: 'Light Armor',
      reqLevel: 1,
      reqStr: 10,
      reqDex: 0,
      stats: { def: 18, hp: 20 },
    },
    gloves: null,
    belt: null,
    boots: null,
    amulet: null,
    ring1: null,
    ring2: null,
  };

  const inventory: DiaEquipItem[] = [
    {
      id: 'dia-bag-helm-1',
      slot: 'helm',
      rarity: 'magic',
      nameKo: '현자의 청동 투구',
      nameEn: 'Bronze Helm of Clarity',
      baseTypeKo: '투구',
      baseTypeEn: 'Helm',
      reqLevel: 1,
      reqStr: 12,
      reqDex: 0,
      stats: { def: 16, mp: 18, ene: 3, coldRes: 8 },
    },
    {
      id: 'dia-bag-boots-1',
      slot: 'boots',
      rarity: 'magic',
      nameKo: '질풍의 가죽 부츠',
      nameEn: 'Gale Leather Boots',
      baseTypeKo: '부츠',
      baseTypeEn: 'Boots',
      reqLevel: 1,
      reqStr: 0,
      reqDex: 15,
      stats: { def: 12, dex: 3, lightRes: 10, ar: 20 },
    },
    {
      id: 'dia-bag-ring-1',
      slot: 'ring1',
      rarity: 'rare',
      nameKo: '카단의 황금 반지',
      nameEn: "Kadan's Golden Signet",
      baseTypeKo: '반지',
      baseTypeEn: 'Ring',
      reqLevel: 1,
      reqStr: 0,
      reqDex: 0,
      stats: { atk: 6, hp: 18, mp: 12, critPct: 3, allRes: 5 },
    },
    {
      id: 'dia-bag-amulet-1',
      slot: 'amulet',
      rarity: 'rare',
      nameKo: '새벽빛 성소 목걸이',
      nameEn: 'Dawn Sanctuary Amulet',
      baseTypeKo: '목걸이',
      baseTypeEn: 'Amulet',
      reqLevel: 1,
      reqStr: 0,
      reqDex: 0,
      stats: { spellPct: 8, vit: 3, ene: 3, fireRes: 10, poisonRes: 8 },
    },
    {
      id: 'dia-bag-gloves-1',
      slot: 'gloves',
      rarity: 'magic',
      nameKo: '사냥꾼의 사슬 장갑',
      nameEn: "Hunter's Chain Gloves",
      baseTypeKo: '장갑',
      baseTypeEn: 'Gloves',
      reqLevel: 1,
      reqStr: 15,
      reqDex: 15,
      stats: { def: 14, atk: 5, rangedAtk: 8, critPct: 2 },
    },
    {
      id: 'dia-bag-belt-1',
      slot: 'belt',
      rarity: 'magic',
      nameKo: '강철 버클 허리띠',
      nameEn: 'Iron Buckle Belt',
      baseTypeKo: '벨트',
      baseTypeEn: 'Belt',
      reqLevel: 1,
      reqStr: 15,
      reqDex: 0,
      stats: { def: 14, str: 3, vit: 4, hp: 24 },
    },
  ];

  return { equipment, inventory };
}

const SLOT_TEMPLATES: Record<
  DiaEquipSlot,
  Array<{ ko: string; en: string; baseKo: string; baseEn: string; strBase: number; dexBase: number }>
> = {
  weapon: [
    { ko: '룬 대검', en: 'Rune Broadsword', baseKo: '검', baseEn: 'Sword', strBase: 20, dexBase: 10 },
    { ko: '폭풍 장궁', en: 'Tempest Longbow', baseKo: '활', baseEn: 'Bow', strBase: 14, dexBase: 22 },
    { ko: '비술 지팡이', en: 'Arcane Battle Staff', baseKo: '지팡이', baseEn: 'Staff', strBase: 10, dexBase: 0 },
  ],
  offhand: [
    { ko: '성기사 문장 방패', en: 'Heraldic Tower Shield', baseKo: '방패', baseEn: 'Shield', strBase: 22, dexBase: 0 },
    { ko: '심연의 마도서', en: 'Abyssal Grimoire', baseKo: '보조구', baseEn: 'Focus', strBase: 10, dexBase: 0 },
  ],
  helm: [
    { ko: '강철 투구', en: 'Great Helm', baseKo: '투구', baseEn: 'Helm', strBase: 18, dexBase: 0 },
    { ko: '왕관 서클릿', en: 'Royal Circlet', baseKo: '서클릿', baseEn: 'Circlet', strBase: 0, dexBase: 0 },
  ],
  armor: [
    { ko: '고대 판금 갑옷', en: 'Ancient Plate Mail', baseKo: '판금갑', baseEn: 'Plate', strBase: 26, dexBase: 0 },
    { ko: '그림자 로브', en: 'Shadow Shroud', baseKo: '로브', baseEn: 'Shroud', strBase: 12, dexBase: 14 },
  ],
  gloves: [
    { ko: '전투 건틀릿', en: 'War Gauntlets', baseKo: '건틀릿', baseEn: 'Gauntlets', strBase: 18, dexBase: 12 },
  ],
  belt: [
    { ko: '미스릴 코일 벨트', en: 'Mithril Coil Belt', baseKo: '벨트', baseEn: 'Belt', strBase: 16, dexBase: 0 },
  ],
  boots: [
    { ko: '전쟁 그리브', en: 'War Greaves', baseKo: '부츠', baseEn: 'Boots', strBase: 16, dexBase: 14 },
  ],
  amulet: [
    { ko: '별빛 부적 목걸이', en: 'Starlight Talisman', baseKo: '목걸이', baseEn: 'Amulet', strBase: 0, dexBase: 0 },
  ],
  ring1: [
    { ko: '용사의 인장 반지', en: "Champion's Band", baseKo: '반지', baseEn: 'Ring', strBase: 0, dexBase: 0 },
  ],
  ring2: [
    { ko: '별자리 마력 반지', en: 'Astral Loop', baseKo: '반지', baseEn: 'Ring', strBase: 0, dexBase: 0 },
  ],
};

const PREFIXES: Record<DiaItemRarity, Array<{ ko: string; en: string }>> = {
  normal: [{ ko: '정교한', en: 'Fine' }],
  magic: [
    { ko: '푸른 번개의', en: 'Shocking' },
    { ko: '서리 서린', en: 'Glacial' },
    { ko: '불타는', en: 'Blazing' },
    { ko: '수호자의', en: 'Stalwart' },
  ],
  rare: [
    { ko: '황금 사자의', en: 'Gilded Lion' },
    { ko: '심연 군주의', en: 'Dreadlord' },
    { ko: '성역 수호의', en: 'Sanctuary' },
  ],
  unique: [
    { ko: '전설의', en: 'Mythic' },
    { ko: '태양왕의', en: 'Solarius' },
  ],
};

export function generateDiaDropItem(level: number, preferredSlot?: DiaEquipSlot): DiaEquipItem {
  const safeLv = Math.max(1, Math.floor(level || 1));
  const allSlots: DiaEquipSlot[] = [
    'weapon',
    'offhand',
    'helm',
    'armor',
    'gloves',
    'belt',
    'boots',
    'amulet',
    'ring1',
    'ring2',
  ];
  const slot = preferredSlot || allSlots[Math.floor(Math.random() * allSlots.length)];
  const roll = Math.random();
  const rarity: DiaItemRarity =
    roll > 0.92 ? 'unique' : roll > 0.65 ? 'rare' : roll > 0.2 ? 'magic' : 'normal';
  const mult = rarity === 'unique' ? 1.85 : rarity === 'rare' ? 1.45 : rarity === 'magic' ? 1.15 : 0.9;

  const tplList = SLOT_TEMPLATES[slot];
  const tpl = tplList[Math.floor(Math.random() * tplList.length)];
  const prefList = PREFIXES[rarity];
  const pref = prefList[Math.floor(Math.random() * prefList.length)];

  const reqLevel = Math.max(1, safeLv - 1);
  const reqStr = tpl.strBase > 0 ? Math.round(tpl.strBase + Math.max(0, safeLv - 1) * 1.4) : 0;
  const reqDex = tpl.dexBase > 0 ? Math.round(tpl.dexBase + Math.max(0, safeLv - 1) * 1.2) : 0;

  const stats: DiaItemStats = {};
  if (slot === 'weapon') {
    stats.atk = Math.round((10 + safeLv * 3.2) * mult);
    stats.rangedAtk = Math.round((8 + safeLv * 2.4) * mult);
    stats.ar = Math.round((20 + safeLv * 6) * mult);
    if (rarity !== 'normal') stats.critPct = Math.round(2 * mult);
    if (tpl.baseEn === 'Staff') stats.spellPct = Math.round((8 + safeLv * 1.8) * mult);
  } else if (slot === 'offhand') {
    stats.def = Math.round((14 + safeLv * 3) * mult);
    stats.blockPct = Math.min(35, Math.round((10 + safeLv * 0.6) * mult));
    stats.allRes = Math.round((4 + safeLv * 0.6) * mult);
    if (tpl.baseEn === 'Focus') stats.spellPct = Math.round((6 + safeLv * 1.4) * mult);
  } else if (slot === 'armor' || slot === 'helm' || slot === 'gloves' || slot === 'belt' || slot === 'boots') {
    stats.def = Math.round((12 + safeLv * 2.8) * mult);
    stats.hp = Math.round((14 + safeLv * 4.5) * mult);
    if (slot === 'gloves') stats.atk = Math.round((4 + safeLv * 1.2) * mult);
    if (slot === 'boots') stats.dex = Math.max(1, Math.round((2 + safeLv * 0.4) * mult));
    if (slot === 'belt') stats.vit = Math.max(1, Math.round((2 + safeLv * 0.45) * mult));
    if (rarity === 'rare' || rarity === 'unique') {
      stats.allRes = Math.round((3 + safeLv * 0.5) * mult);
    }
  } else {
    // amulet / ring1 / ring2
    stats.hp = Math.round((12 + safeLv * 3.5) * mult);
    stats.mp = Math.round((10 + safeLv * 3) * mult);
    stats.allRes = Math.round((4 + safeLv * 0.6) * mult);
    if (slot === 'amulet') {
      stats.spellPct = Math.round((6 + safeLv * 1.5) * mult);
      stats.ene = Math.max(1, Math.round((2 + safeLv * 0.4) * mult));
    } else {
      stats.atk = Math.round((4 + safeLv * 1.3) * mult);
      stats.critPct = Math.max(1, Math.round(1.5 * mult));
      stats.str = Math.max(1, Math.round((1 + safeLv * 0.35) * mult));
    }
  }

  return {
    id: `dia-drop-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    slot,
    rarity,
    nameKo: `${pref.ko} ${tpl.ko}`,
    nameEn: `${pref.en} ${tpl.en}`,
    baseTypeKo: tpl.baseKo,
    baseTypeEn: tpl.baseEn,
    reqLevel,
    reqStr,
    reqDex,
    stats,
  };
}
