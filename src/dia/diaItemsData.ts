import type { DiaClassId } from './diaSkillsData';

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

export type DiaItemRarity =
  | 'low'
  | 'normal'
  | 'superior'
  | 'socketed'
  | 'magic'
  | 'rare'
  | 'crafted'
  | 'set'
  | 'unique'
  | 'runeword';

export type DiaBaseTier = 'normal' | 'exceptional' | 'elite';

export type DiaBaseSubtype =
  | 'sword'
  | 'axe'
  | 'mace'
  | 'dagger'
  | 'polearm'
  | 'spear'
  | 'bow'
  | 'staff'
  | 'wand'
  | 'scepter'
  | 'orb'
  | 'claw'
  | 'shield'
  | 'paladin_shield'
  | 'necro_head'
  | 'barb_helm'
  | 'druid_pelt'
  | 'helm'
  | 'circlet'
  | 'armor'
  | 'gloves'
  | 'belt'
  | 'boots'
  | 'ring'
  | 'amulet'
  | 'jewel'
  | 'charm_small'
  | 'charm_large'
  | 'charm_grand';

export type DiaItemCategory = 'equip' | 'charm' | 'jewel';

export type DiaSunderElement = 'fire' | 'cold' | 'lightning' | 'poison' | 'physical' | 'magic';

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
  maxFireRes?: number;
  maxColdRes?: number;
  maxLightRes?: number;
  maxPoisonRes?: number;
  enemyFireRes?: number; // -X% to Enemy Fire Resistance
  enemyColdRes?: number; // -X% to Enemy Cold Resistance
  enemyLightRes?: number; // -X% to Enemy Lightning Resistance
  enemyPoisonRes?: number; // -X% to Enemy Poison Resistance
  // Authentic Diablo II Extended Affixes
  edPct?: number; // +X% Enhanced Damage
  edefPct?: number; // +X% Enhanced Defense
  allSkills?: number; // +X to All Skills
  iasPct?: number; // +X% Increased Attack Speed
  fcrPct?: number; // +X% Faster Cast Rate
  frwPct?: number; // +X% Faster Run/Walk
  fhrPct?: number; // +X% Faster Hit Recovery
  lifeStealPct?: number; // X% Life Stolen per Hit
  manaStealPct?: number; // X% Mana Stolen per Hit
  laek?: number; // +X Life After Each Kill (처생)
  maek?: number; // +X Mana After Each Kill (마생)
  cbPct?: number; // +X% Chance of Crushing Blow
  dsPct?: number; // +X% Deadly Strike
  owPct?: number; // +X% Chance of Open Wounds
  drPct?: number; // Physical Damage Reduced by X%
  mfPct?: number; // +X% Better Chance of Getting Magic Items
  gfPct?: number; // +X% Extra Gold from Monsters
  reqPct?: number; // Requirements -X% (e.g. -15, -20)
  cannotBeFrozen?: boolean;
  indestructible?: boolean;
  teleport?: boolean; // +1 to Teleport (Enigma)
  convictionAura?: boolean; // Lv.12 Conviction Aura (Infinity)
  meditationAura?: boolean; // Lv.17 Meditation Aura (Insight)
  sunderElement?: DiaSunderElement;
}

export interface DiaSocketEntry {
  kind: 'rune' | 'gem' | 'jewel';
  refId: string;
  codeLabel: string;
  nameKo: string;
  nameEn: string;
  iconUrl: string;
  appliedStats: DiaItemStats;
}

export interface DiaEquipItem {
  id: string;
  slot: DiaEquipSlot;
  itemCategory?: DiaItemCategory;
  rarity: DiaItemRarity;
  nameKo: string;
  nameEn: string;
  baseTypeKo: string;
  baseTypeEn: string;
  baseId?: string;
  subtype?: DiaBaseSubtype;
  tier?: DiaBaseTier;
  qlvl?: number;
  ilvl?: number;
  iconUrl?: string;
  reqLevel: number;
  reqStr: number;
  reqDex: number;
  reqClass?: DiaClassId;
  baseReqStr?: number;
  baseReqDex?: number;
  ethereal?: boolean;
  durability?: number;
  maxDurability?: number;
  maxSockets?: number;
  socketed?: DiaSocketEntry[];
  baseStats?: DiaItemStats;
  stats: DiaItemStats;
  setId?: string;
  setPieceId?: string;
  uniqueId?: string;
  runewordId?: string;
  runewordFormula?: string;
  failedQualityNote?: 'failed_unique' | 'failed_set';
  // Authentic D2R weapon min-max damage & Weapon Speed Modifier (WSM: -30 Very Fast .. +20 Very Slow)
  dmgMin?: number;
  dmgMax?: number;
  weaponSpeed?: number;
  protected?: boolean;
}

export interface DiaD2BaseDef {
  id: string;
  slot: DiaEquipSlot;
  category: DiaItemCategory;
  subtype: DiaBaseSubtype;
  tier: DiaBaseTier;
  nameKo: string;
  nameEn: string;
  qlvl: number;
  reqLevel: number;
  reqStr: number;
  reqDex: number;
  maxSockets: number;
  durability: number; // 0 = no durability (bows, phase blade, jewelry, charms)
  canBeEthereal: boolean;
  isClassSpecific?: boolean;
  reqClass?: DiaClassId;
  iconUrl: string;
  baseAtk?: [number, number];
  twoHandAtk?: [number, number];
  weaponSpeed?: number; // Authentic D2R weapons.txt `speed` (WSM)
  baseRanged?: [number, number];
  baseSpellPct?: number;
  baseDef?: [number, number];
  baseBlockPct?: number;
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
  low: {
    color: '#9ca3af',
    border: 'rgba(156, 163, 175, 0.45)',
    bg: 'rgba(28, 25, 23, 0.72)',
    labelKo: '저품질',
    labelEn: 'Low Quality',
  },
  normal: {
    color: '#f5f5f4',
    border: 'rgba(214, 211, 209, 0.5)',
    bg: 'rgba(28, 25, 23, 0.74)',
    labelKo: '일반',
    labelEn: 'Normal',
  },
  superior: {
    color: '#ffffff',
    border: 'rgba(245, 245, 244, 0.65)',
    bg: 'rgba(32, 29, 26, 0.78)',
    labelKo: '고급',
    labelEn: 'Superior',
  },
  socketed: {
    color: '#9ca3af',
    border: 'rgba(156, 163, 175, 0.62)',
    bg: 'rgba(24, 24, 27, 0.82)',
    labelKo: '홈 있음',
    labelEn: 'Socketed',
  },
  magic: {
    color: '#60a5fa',
    border: 'rgba(96, 165, 250, 0.65)',
    bg: 'rgba(15, 23, 42, 0.82)',
    labelKo: '매직',
    labelEn: 'Magic',
  },
  rare: {
    color: '#facc15',
    border: 'rgba(250, 204, 21, 0.72)',
    bg: 'rgba(36, 28, 12, 0.84)',
    labelKo: '레어',
    labelEn: 'Rare',
  },
  crafted: {
    color: '#fb923c',
    border: 'rgba(251, 146, 60, 0.82)',
    bg: 'rgba(46, 22, 10, 0.88)',
    labelKo: '제작(크래프트)',
    labelEn: 'Crafted',
  },
  set: {
    color: '#22c55e',
    border: 'rgba(34, 197, 94, 0.78)',
    bg: 'rgba(12, 38, 22, 0.86)',
    labelKo: '세트',
    labelEn: 'Set',
  },
  unique: {
    color: '#d4af37',
    border: 'rgba(212, 175, 55, 0.88)',
    bg: 'rgba(42, 30, 12, 0.9)',
    labelKo: '유니크',
    labelEn: 'Unique',
  },
  runeword: {
    color: '#f59e0b',
    border: 'rgba(245, 158, 11, 0.92)',
    bg: 'rgba(45, 26, 8, 0.92)',
    labelKo: '룬어',
    labelEn: 'Runeword',
  },
};

/* ============================================================================
 * 82 AUTHENTIC DIABLO II NORMAL / EXCEPTIONAL / ELITE BASE ITEMS + JEWELRY & CHARMS
 * ========================================================================== */

export const DIA_D2_BASES: DiaD2BaseDef[] = [
  // --- WEAPONS: SWORDS (Exact D2R 3.4.95032 weapons.txt min-max & WSM) ---
  { id: 'short_sword', slot: 'weapon', category: 'equip', subtype: 'sword', tier: 'normal', nameKo: '숏 소드', nameEn: 'Short Sword', qlvl: 1, reqLevel: 1, reqStr: 0, reqDex: 0, maxSockets: 2, durability: 24, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_short_sword.png', baseAtk: [2, 7], weaponSpeed: 0 },
  { id: 'broad_sword', slot: 'weapon', category: 'equip', subtype: 'sword', tier: 'normal', nameKo: '브로드 소드', nameEn: 'Broad Sword', qlvl: 15, reqLevel: 8, reqStr: 48, reqDex: 0, maxSockets: 4, durability: 32, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_short_sword.png', baseAtk: [7, 14], weaponSpeed: 0 },
  { id: 'crystal_sword', slot: 'weapon', category: 'equip', subtype: 'sword', tier: 'normal', nameKo: '크리스탈 소드', nameEn: 'Crystal Sword', qlvl: 11, reqLevel: 9, reqStr: 43, reqDex: 0, maxSockets: 6, durability: 20, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_crystal_sword.png', baseAtk: [5, 15], weaponSpeed: 0 },
  { id: 'dimensional_blade', slot: 'weapon', category: 'equip', subtype: 'sword', tier: 'exceptional', nameKo: '디멘셔널 블레이드', nameEn: 'Dimensional Blade', qlvl: 37, reqLevel: 25, reqStr: 85, reqDex: 60, maxSockets: 6, durability: 20, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_crystal_sword.png', baseAtk: [13, 35], weaponSpeed: 0 },
  { id: 'phase_blade', slot: 'weapon', category: 'equip', subtype: 'sword', tier: 'elite', nameKo: '페이즈 블레이드', nameEn: 'Phase Blade', qlvl: 73, reqLevel: 54, reqStr: 25, reqDex: 136, maxSockets: 6, durability: 0, canBeEthereal: false, iconUrl: '/dia-assets/items/wpn_phase_blade.png', baseAtk: [31, 35], weaponSpeed: -30 },
  { id: 'colossus_blade', slot: 'weapon', category: 'equip', subtype: 'sword', tier: 'elite', nameKo: '콜로서스 블레이드', nameEn: 'Colossus Blade', qlvl: 85, reqLevel: 63, reqStr: 189, reqDex: 110, maxSockets: 6, durability: 50, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_colossus_blade.png', baseAtk: [25, 65], twoHandAtk: [58, 115], weaponSpeed: 5 },

  // --- WEAPONS: DAGGERS ---
  { id: 'dagger', slot: 'weapon', category: 'equip', subtype: 'dagger', tier: 'normal', nameKo: '대거', nameEn: 'Dagger', qlvl: 3, reqLevel: 1, reqStr: 0, reqDex: 0, maxSockets: 1, durability: 16, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_dagger.png', baseAtk: [1, 4], baseRanged: [4, 8], weaponSpeed: -20 },
  { id: 'kris', slot: 'weapon', category: 'equip', subtype: 'dagger', tier: 'normal', nameKo: '크리스', nameEn: 'Kris', qlvl: 17, reqLevel: 10, reqStr: 0, reqDex: 45, maxSockets: 3, durability: 24, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_dagger.png', baseAtk: [2, 11], baseRanged: [8, 17], weaponSpeed: -20 },
  { id: 'bone_knife', slot: 'weapon', category: 'equip', subtype: 'dagger', tier: 'elite', nameKo: '본 나이프', nameEn: 'Bone Knife', qlvl: 58, reqLevel: 43, reqStr: 38, reqDex: 75, maxSockets: 1, durability: 26, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_dagger.png', baseAtk: [23, 49], baseRanged: [28, 55], weaponSpeed: -20 },

  // --- WEAPONS: AXES ---
  { id: 'hand_axe', slot: 'weapon', category: 'equip', subtype: 'axe', tier: 'normal', nameKo: '핸드 액스', nameEn: 'Hand Axe', qlvl: 3, reqLevel: 1, reqStr: 0, reqDex: 0, maxSockets: 2, durability: 28, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_axe.png', baseAtk: [3, 6], weaponSpeed: 0 },
  { id: 'naga', slot: 'weapon', category: 'equip', subtype: 'axe', tier: 'exceptional', nameKo: '나가', nameEn: 'Naga', qlvl: 48, reqLevel: 25, reqStr: 121, reqDex: 0, maxSockets: 6, durability: 26, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_axe.png', baseAtk: [16, 45], weaponSpeed: 0 },
  { id: 'berserker_axe', slot: 'weapon', category: 'equip', subtype: 'axe', tier: 'elite', nameKo: '버서커 액스', nameEn: 'Berserker Axe', qlvl: 85, reqLevel: 64, reqStr: 138, reqDex: 59, maxSockets: 6, durability: 26, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_axe.png', baseAtk: [24, 71], weaponSpeed: 0 },

  // --- WEAPONS: MACES / FLAILS / SCEPTERS ---
  { id: 'flail', slot: 'weapon', category: 'equip', subtype: 'mace', tier: 'normal', nameKo: '프레일', nameEn: 'Flail', qlvl: 19, reqLevel: 10, reqStr: 41, reqDex: 35, maxSockets: 5, durability: 30, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_mace_flail.png', baseAtk: [1, 24], weaponSpeed: -10 },
  { id: 'knout', slot: 'weapon', category: 'equip', subtype: 'mace', tier: 'exceptional', nameKo: '나우트', nameEn: 'Knout', qlvl: 43, reqLevel: 25, reqStr: 82, reqDex: 73, maxSockets: 5, durability: 30, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_mace_flail.png', baseAtk: [13, 35], weaponSpeed: -10 },
  { id: 'scourge', slot: 'weapon', category: 'equip', subtype: 'mace', tier: 'elite', nameKo: '스컬지', nameEn: 'Scourge', qlvl: 76, reqLevel: 57, reqStr: 125, reqDex: 77, maxSockets: 5, durability: 65, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_mace_flail.png', baseAtk: [3, 80], weaponSpeed: -10 },
  { id: 'thunder_maul', slot: 'weapon', category: 'equip', subtype: 'mace', tier: 'elite', nameKo: '썬더 마울', nameEn: 'Thunder Maul', qlvl: 85, reqLevel: 65, reqStr: 253, reqDex: 0, maxSockets: 6, durability: 60, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_mace_flail.png', baseAtk: [33, 180], weaponSpeed: 20 },
  { id: 'caduceus', slot: 'weapon', category: 'equip', subtype: 'scepter', tier: 'elite', nameKo: '카두세우스', nameEn: 'Caduceus', qlvl: 85, reqLevel: 66, reqStr: 97, reqDex: 70, maxSockets: 5, durability: 70, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_mace_flail.png', baseAtk: [37, 43], weaponSpeed: -10 },

  // --- WEAPONS: POLEARMS & SPEARS/JAVELINS ---
  { id: 'voulge', slot: 'weapon', category: 'equip', subtype: 'polearm', tier: 'normal', nameKo: '불즈', nameEn: 'Voulge', qlvl: 11, reqLevel: 6, reqStr: 50, reqDex: 0, maxSockets: 4, durability: 50, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_polearm.png', baseAtk: [6, 21], weaponSpeed: 0 },
  { id: 'bill', slot: 'weapon', category: 'equip', subtype: 'polearm', tier: 'exceptional', nameKo: '빌', nameEn: 'Bill', qlvl: 37, reqLevel: 25, reqStr: 95, reqDex: 0, maxSockets: 4, durability: 50, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_polearm.png', baseAtk: [14, 53], weaponSpeed: 0 },
  { id: 'thresher', slot: 'weapon', category: 'equip', subtype: 'polearm', tier: 'elite', nameKo: '쓰레셔', nameEn: 'Thresher', qlvl: 71, reqLevel: 53, reqStr: 152, reqDex: 118, maxSockets: 5, durability: 65, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_polearm.png', baseAtk: [12, 141], weaponSpeed: -10 },
  { id: 'giant_thresher', slot: 'weapon', category: 'equip', subtype: 'polearm', tier: 'elite', nameKo: '자이언트 쓰레셔', nameEn: 'Giant Thresher', qlvl: 85, reqLevel: 66, reqStr: 188, reqDex: 140, maxSockets: 6, durability: 55, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_polearm.png', baseAtk: [40, 114], weaponSpeed: -10 },
  { id: 'ceremonial_javelin', slot: 'weapon', category: 'equip', subtype: 'spear', tier: 'exceptional', nameKo: '세러모니얼 재벌린', nameEn: 'Ceremonial Javelin', qlvl: 35, reqLevel: 26, reqStr: 25, reqDex: 109, maxSockets: 0, durability: 0, canBeEthereal: true, isClassSpecific: true, reqClass: 'amazon', iconUrl: '/dia-assets/items/wpn_jav_spear.png', baseAtk: [18, 35], baseRanged: [18, 54], weaponSpeed: -10 },
  { id: 'matriarchal_javelin', slot: 'weapon', category: 'equip', subtype: 'spear', tier: 'elite', nameKo: '메이트리어컬 재벌린', nameEn: 'Matriarchal Javelin', qlvl: 65, reqLevel: 48, reqStr: 107, reqDex: 151, maxSockets: 0, durability: 0, canBeEthereal: true, isClassSpecific: true, reqClass: 'amazon', iconUrl: '/dia-assets/items/wpn_jav_spear.png', baseAtk: [30, 54], baseRanged: [35, 66], weaponSpeed: -10 },

  // --- WEAPONS: BOWS (Never Ethereal in D2!) ---
  { id: 'hunters_bow', slot: 'weapon', category: 'equip', subtype: 'bow', tier: 'normal', nameKo: '헌터 보우', nameEn: "Hunter's Bow", qlvl: 5, reqLevel: 2, reqStr: 0, reqDex: 28, maxSockets: 4, durability: 0, canBeEthereal: false, iconUrl: '/dia-assets/items/wpn_bow.png', baseAtk: [2, 6], baseRanged: [2, 6], weaponSpeed: -10 },
  { id: 'cedar_bow', slot: 'weapon', category: 'equip', subtype: 'bow', tier: 'exceptional', nameKo: '시더 보우', nameEn: 'Cedar Bow', qlvl: 35, reqLevel: 23, reqStr: 53, reqDex: 49, maxSockets: 5, durability: 0, canBeEthereal: false, iconUrl: '/dia-assets/items/wpn_bow.png', baseAtk: [10, 29], baseRanged: [10, 29], weaponSpeed: 0 },
  { id: 'hydra_bow', slot: 'weapon', category: 'equip', subtype: 'bow', tier: 'elite', nameKo: '히드라 보우', nameEn: 'Hydra Bow', qlvl: 85, reqLevel: 63, reqStr: 134, reqDex: 167, maxSockets: 6, durability: 0, canBeEthereal: false, iconUrl: '/dia-assets/items/wpn_bow.png', baseAtk: [10, 68], baseRanged: [10, 68], weaponSpeed: 10 },
  { id: 'grand_matron_bow', slot: 'weapon', category: 'equip', subtype: 'bow', tier: 'elite', nameKo: '그랜드 메이트런 보우', nameEn: 'Grand Matron Bow', qlvl: 78, reqLevel: 58, reqStr: 108, reqDex: 152, maxSockets: 5, durability: 0, canBeEthereal: false, isClassSpecific: true, reqClass: 'amazon', iconUrl: '/dia-assets/items/wpn_bow.png', baseAtk: [14, 72], baseRanged: [14, 72], weaponSpeed: 10 },
  { id: 'matriarchal_bow', slot: 'weapon', category: 'equip', subtype: 'bow', tier: 'elite', nameKo: '메이트리어컬 보우', nameEn: 'Matriarchal Bow', qlvl: 53, reqLevel: 39, reqStr: 87, reqDex: 187, maxSockets: 5, durability: 0, canBeEthereal: false, isClassSpecific: true, reqClass: 'amazon', iconUrl: '/dia-assets/items/wpn_bow.png', baseAtk: [20, 47], baseRanged: [20, 47], weaponSpeed: -10 },

  // --- WEAPONS: STAVES, WANDS, ORBS, CLAWS ---
  { id: 'short_staff', slot: 'weapon', category: 'equip', subtype: 'staff', tier: 'normal', nameKo: '숏 스태프', nameEn: 'Short Staff', qlvl: 1, reqLevel: 1, reqStr: 0, reqDex: 0, maxSockets: 2, durability: 20, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_staff.png', baseAtk: [1, 5], baseSpellPct: 12, weaponSpeed: -10 },
  { id: 'battle_staff', slot: 'weapon', category: 'equip', subtype: 'staff', tier: 'normal', nameKo: '배틀 스태프', nameEn: 'Battle Staff', qlvl: 17, reqLevel: 10, reqStr: 0, reqDex: 0, maxSockets: 4, durability: 40, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_staff.png', baseAtk: [6, 13], baseSpellPct: 20, weaponSpeed: 0 },
  { id: 'archon_staff', slot: 'weapon', category: 'equip', subtype: 'staff', tier: 'elite', nameKo: '아콘 스태프', nameEn: 'Archon Staff', qlvl: 85, reqLevel: 66, reqStr: 34, reqDex: 0, maxSockets: 6, durability: 26, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_staff.png', baseAtk: [83, 99], baseSpellPct: 48, weaponSpeed: 10 },
  { id: 'bone_wand', slot: 'weapon', category: 'equip', subtype: 'wand', tier: 'normal', nameKo: '본 완드', nameEn: 'Bone Wand', qlvl: 18, reqLevel: 10, reqStr: 0, reqDex: 0, maxSockets: 2, durability: 15, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_wand.png', baseAtk: [3, 7], baseSpellPct: 18, weaponSpeed: -20 },
  { id: 'unearthed_wand', slot: 'weapon', category: 'equip', subtype: 'wand', tier: 'elite', nameKo: '언어스드 완드', nameEn: 'Unearthed Wand', qlvl: 86, reqLevel: 64, reqStr: 25, reqDex: 0, maxSockets: 2, durability: 18, canBeEthereal: true, iconUrl: '/dia-assets/items/wpn_wand.png', baseAtk: [22, 28], baseSpellPct: 44, weaponSpeed: 0 },
  { id: 'swirling_crystal', slot: 'weapon', category: 'equip', subtype: 'orb', tier: 'exceptional', nameKo: '스월링 크리스탈', nameEn: 'Swirling Crystal', qlvl: 50, reqLevel: 37, reqStr: 0, reqDex: 0, maxSockets: 3, durability: 40, canBeEthereal: true, isClassSpecific: true, reqClass: 'sorceress', iconUrl: '/dia-assets/items/wpn_orb.png', baseAtk: [18, 42], baseSpellPct: 36, weaponSpeed: 10 },
  { id: 'dimensional_shard', slot: 'weapon', category: 'equip', subtype: 'orb', tier: 'elite', nameKo: '디멘셔널 샤드', nameEn: 'Dimensional Shard', qlvl: 85, reqLevel: 66, reqStr: 0, reqDex: 0, maxSockets: 3, durability: 50, canBeEthereal: true, isClassSpecific: true, reqClass: 'sorceress', iconUrl: '/dia-assets/items/wpn_orb.png', baseAtk: [30, 53], baseSpellPct: 54, weaponSpeed: 10 },
  { id: 'greater_talons', slot: 'weapon', category: 'equip', subtype: 'claw', tier: 'exceptional', nameKo: '그레이터 탈런', nameEn: 'Greater Talons', qlvl: 50, reqLevel: 37, reqStr: 79, reqDex: 79, maxSockets: 3, durability: 69, canBeEthereal: true, isClassSpecific: true, reqClass: 'assassin', iconUrl: '/dia-assets/items/wpn_claw.png', baseAtk: [21, 35], baseRanged: [21, 35], weaponSpeed: -30 },
  { id: 'suwayyah', slot: 'weapon', category: 'equip', subtype: 'claw', tier: 'elite', nameKo: '수와이야', nameEn: 'Suwayyah', qlvl: 59, reqLevel: 44, reqStr: 99, reqDex: 99, maxSockets: 3, durability: 48, canBeEthereal: true, isClassSpecific: true, reqClass: 'assassin', iconUrl: '/dia-assets/items/wpn_claw.png', baseAtk: [39, 52], baseRanged: [39, 52], weaponSpeed: 0 },
  { id: 'runic_talons', slot: 'weapon', category: 'equip', subtype: 'claw', tier: 'elite', nameKo: '루닉 탈런', nameEn: 'Runic Talons', qlvl: 81, reqLevel: 60, reqStr: 115, reqDex: 115, maxSockets: 3, durability: 69, canBeEthereal: true, isClassSpecific: true, reqClass: 'assassin', iconUrl: '/dia-assets/items/wpn_claw.png', baseAtk: [24, 44], baseRanged: [24, 44], weaponSpeed: -30 },

  // --- OFFHAND: SHIELDS, PALADIN SHIELDS, NECRO HEADS (Exact D2R 3.4.95032 armor.txt baseDef & baseBlockPct) ---
  { id: 'buckler', slot: 'offhand', category: 'equip', subtype: 'shield', tier: 'normal', nameKo: '버클러', nameEn: 'Buckler', qlvl: 1, reqLevel: 1, reqStr: 12, reqDex: 0, maxSockets: 1, durability: 12, canBeEthereal: true, iconUrl: '/dia-assets/items/off_buckler.png', baseDef: [4, 6], baseBlockPct: 12 },
  { id: 'large_shield', slot: 'offhand', category: 'equip', subtype: 'shield', tier: 'normal', nameKo: '라지 실드', nameEn: 'Large Shield', qlvl: 11, reqLevel: 6, reqStr: 34, reqDex: 0, maxSockets: 3, durability: 24, canBeEthereal: true, iconUrl: '/dia-assets/items/off_buckler.png', baseDef: [12, 14], baseBlockPct: 12 },
  { id: 'kite_shield', slot: 'offhand', category: 'equip', subtype: 'shield', tier: 'normal', nameKo: '카이트 실드', nameEn: 'Kite Shield', qlvl: 15, reqLevel: 8, reqStr: 47, reqDex: 0, maxSockets: 3, durability: 30, canBeEthereal: true, iconUrl: '/dia-assets/items/off_monarch.png', baseDef: [16, 18], baseBlockPct: 8 },
  { id: 'grim_shield', slot: 'offhand', category: 'equip', subtype: 'shield', tier: 'exceptional', nameKo: '그림 실드', nameEn: 'Grim Shield', qlvl: 48, reqLevel: 25, reqStr: 58, reqDex: 0, maxSockets: 2, durability: 40, canBeEthereal: true, iconUrl: '/dia-assets/items/off_monarch.png', baseDef: [50, 150], baseBlockPct: 20 },
  { id: 'monarch', slot: 'offhand', category: 'equip', subtype: 'shield', tier: 'elite', nameKo: '모너크', nameEn: 'Monarch', qlvl: 72, reqLevel: 54, reqStr: 156, reqDex: 0, maxSockets: 4, durability: 86, canBeEthereal: true, iconUrl: '/dia-assets/items/off_monarch.png', baseDef: [133, 148], baseBlockPct: 22 },
  { id: 'heraldic_shield', slot: 'offhand', category: 'equip', subtype: 'paladin_shield', tier: 'normal', nameKo: '헤럴딕 실드', nameEn: 'Heraldic Shield', qlvl: 16, reqLevel: 12, reqStr: 40, reqDex: 0, maxSockets: 4, durability: 40, canBeEthereal: true, isClassSpecific: true, reqClass: 'paladin', iconUrl: '/dia-assets/items/off_paladin_shield.png', baseDef: [16, 26], baseBlockPct: 20 },
  { id: 'gilded_shield', slot: 'offhand', category: 'equip', subtype: 'paladin_shield', tier: 'exceptional', nameKo: '길디드 실드', nameEn: 'Gilded Shield', qlvl: 51, reqLevel: 38, reqStr: 89, reqDex: 0, maxSockets: 4, durability: 50, canBeEthereal: true, isClassSpecific: true, reqClass: 'paladin', iconUrl: '/dia-assets/items/off_paladin_shield.png', baseDef: [144, 168], baseBlockPct: 22 },
  { id: 'sacred_targe', slot: 'offhand', category: 'equip', subtype: 'paladin_shield', tier: 'elite', nameKo: '세이크리드 타지', nameEn: 'Sacred Targe', qlvl: 63, reqLevel: 47, reqStr: 86, reqDex: 0, maxSockets: 4, durability: 45, canBeEthereal: true, isClassSpecific: true, reqClass: 'paladin', iconUrl: '/dia-assets/items/off_paladin_shield.png', baseDef: [126, 158], baseBlockPct: 30 },
  { id: 'vortex_shield', slot: 'offhand', category: 'equip', subtype: 'paladin_shield', tier: 'elite', nameKo: '볼텍스 실드', nameEn: 'Vortex Shield', qlvl: 85, reqLevel: 66, reqStr: 148, reqDex: 0, maxSockets: 4, durability: 90, canBeEthereal: true, isClassSpecific: true, reqClass: 'paladin', iconUrl: '/dia-assets/items/off_paladin_shield.png', baseDef: [182, 225], baseBlockPct: 19 },
  { id: 'hierophant_trophy', slot: 'offhand', category: 'equip', subtype: 'necro_head', tier: 'exceptional', nameKo: '하이어로팬트 트로피', nameEn: 'Hierophant Trophy', qlvl: 54, reqLevel: 40, reqStr: 58, reqDex: 0, maxSockets: 2, durability: 20, canBeEthereal: true, isClassSpecific: true, reqClass: 'necromancer', iconUrl: '/dia-assets/items/off_shrunken_head.png', baseDef: [58, 70], baseBlockPct: 12, baseSpellPct: 18 },
  { id: 'bloodlord_skull', slot: 'offhand', category: 'equip', subtype: 'necro_head', tier: 'elite', nameKo: '블러드로드 스컬', nameEn: 'Bloodlord Skull', qlvl: 85, reqLevel: 65, reqStr: 106, reqDex: 0, maxSockets: 2, durability: 20, canBeEthereal: true, isClassSpecific: true, reqClass: 'necromancer', iconUrl: '/dia-assets/items/off_shrunken_head.png', baseDef: [103, 148], baseBlockPct: 12, baseSpellPct: 26 },

  // --- BARBARIAN PRIMAL HELMS & DRUID PELTS (Class-Specific!) ---
  { id: 'avenger_guard', slot: 'helm', category: 'equip', subtype: 'barb_helm', tier: 'normal', nameKo: '어벤져 가드', nameEn: 'Avenger Guard', qlvl: 24, reqLevel: 18, reqStr: 65, reqDex: 0, maxSockets: 3, durability: 55, canBeEthereal: true, isClassSpecific: true, reqClass: 'barbarian', iconUrl: '/dia-assets/items/hlm_great_helm.png', baseDef: [35, 50] },
  { id: 'slayer_guard', slot: 'helm', category: 'equip', subtype: 'barb_helm', tier: 'exceptional', nameKo: '슬레이어 가드', nameEn: 'Slayer Guard', qlvl: 54, reqLevel: 40, reqStr: 118, reqDex: 0, maxSockets: 3, durability: 55, canBeEthereal: true, isClassSpecific: true, reqClass: 'barbarian', iconUrl: '/dia-assets/items/hlm_great_helm.png', baseDef: [93, 120] },
  { id: 'conqueror_crown', slot: 'helm', category: 'equip', subtype: 'barb_helm', tier: 'elite', nameKo: '컨커러 크라운', nameEn: 'Conqueror Crown', qlvl: 80, reqLevel: 60, reqStr: 174, reqDex: 0, maxSockets: 3, durability: 50, canBeEthereal: true, isClassSpecific: true, reqClass: 'barbarian', iconUrl: '/dia-assets/items/hlm_great_helm.png', baseDef: [114, 159] },
  { id: 'antlers', slot: 'helm', category: 'equip', subtype: 'druid_pelt', tier: 'normal', nameKo: '앤틀러', nameEn: 'Antlers', qlvl: 16, reqLevel: 12, reqStr: 24, reqDex: 0, maxSockets: 3, durability: 20, canBeEthereal: true, isClassSpecific: true, reqClass: 'druid', iconUrl: '/dia-assets/items/hlm_bone_visage.png', baseDef: [18, 24] },
  { id: 'totemic_mask', slot: 'helm', category: 'equip', subtype: 'druid_pelt', tier: 'exceptional', nameKo: '토테믹 마스크', nameEn: 'Totemic Mask', qlvl: 55, reqLevel: 41, reqStr: 65, reqDex: 0, maxSockets: 3, durability: 20, canBeEthereal: true, isClassSpecific: true, reqClass: 'druid', iconUrl: '/dia-assets/items/hlm_bone_visage.png', baseDef: [72, 98] },
  { id: 'earth_spirit', slot: 'helm', category: 'equip', subtype: 'druid_pelt', tier: 'elite', nameKo: '어스 스피릿', nameEn: 'Earth Spirit', qlvl: 76, reqLevel: 57, reqStr: 104, reqDex: 0, maxSockets: 3, durability: 20, canBeEthereal: true, isClassSpecific: true, reqClass: 'druid', iconUrl: '/dia-assets/items/hlm_bone_visage.png', baseDef: [107, 152] },

  // --- HELMS & CIRCLETS ---
  { id: 'cap', slot: 'helm', category: 'equip', subtype: 'helm', tier: 'normal', nameKo: '캡', nameEn: 'Cap', qlvl: 1, reqLevel: 1, reqStr: 0, reqDex: 0, maxSockets: 2, durability: 12, canBeEthereal: true, iconUrl: '/dia-assets/items/hlm_shako.png', baseDef: [3, 6] },
  { id: 'skull_cap', slot: 'helm', category: 'equip', subtype: 'helm', tier: 'normal', nameKo: '스컬 캡', nameEn: 'Skull Cap', qlvl: 5, reqLevel: 3, reqStr: 15, reqDex: 0, maxSockets: 2, durability: 18, canBeEthereal: true, iconUrl: '/dia-assets/items/hlm_shako.png', baseDef: [8, 12] },
  { id: 'great_helm', slot: 'helm', category: 'equip', subtype: 'helm', tier: 'normal', nameKo: '그레이트 헬름', nameEn: 'Great Helm', qlvl: 23, reqLevel: 15, reqStr: 63, reqDex: 0, maxSockets: 3, durability: 40, canBeEthereal: true, iconUrl: '/dia-assets/items/hlm_great_helm.png', baseDef: [30, 36] },
  { id: 'death_mask', slot: 'helm', category: 'equip', subtype: 'helm', tier: 'exceptional', nameKo: '데스 마스크', nameEn: 'Death Mask', qlvl: 48, reqLevel: 25, reqStr: 55, reqDex: 0, maxSockets: 3, durability: 20, canBeEthereal: true, iconUrl: '/dia-assets/items/hlm_bone_visage.png', baseDef: [54, 86] },
  { id: 'shako', slot: 'helm', category: 'equip', subtype: 'helm', tier: 'elite', nameKo: '샤코', nameEn: 'Shako', qlvl: 58, reqLevel: 43, reqStr: 50, reqDex: 0, maxSockets: 2, durability: 12, canBeEthereal: true, iconUrl: '/dia-assets/items/hlm_shako.png', baseDef: [98, 141] },
  { id: 'bone_visage', slot: 'helm', category: 'equip', subtype: 'helm', tier: 'elite', nameKo: '본 비지즈', nameEn: 'Bone Visage', qlvl: 84, reqLevel: 63, reqStr: 106, reqDex: 0, maxSockets: 3, durability: 40, canBeEthereal: true, iconUrl: '/dia-assets/items/hlm_bone_visage.png', baseDef: [100, 157] },
  { id: 'corona', slot: 'helm', category: 'equip', subtype: 'helm', tier: 'elite', nameKo: '코로나', nameEn: 'Corona', qlvl: 85, reqLevel: 66, reqStr: 174, reqDex: 0, maxSockets: 3, durability: 50, canBeEthereal: true, iconUrl: '/dia-assets/items/hlm_great_helm.png', baseDef: [111, 165] },
  { id: 'circlet', slot: 'helm', category: 'equip', subtype: 'circlet', tier: 'normal', nameKo: '서클릿', nameEn: 'Circlet', qlvl: 24, reqLevel: 16, reqStr: 0, reqDex: 0, maxSockets: 2, durability: 35, canBeEthereal: true, iconUrl: '/dia-assets/items/hlm_diadem.png', baseDef: [20, 30] },
  { id: 'tiara', slot: 'helm', category: 'equip', subtype: 'circlet', tier: 'exceptional', nameKo: '티아라', nameEn: 'Tiara', qlvl: 70, reqLevel: 52, reqStr: 0, reqDex: 0, maxSockets: 3, durability: 25, canBeEthereal: true, iconUrl: '/dia-assets/items/hlm_diadem.png', baseDef: [40, 50] },
  { id: 'diadem', slot: 'helm', category: 'equip', subtype: 'circlet', tier: 'elite', nameKo: '다이어뎀', nameEn: 'Diadem', qlvl: 85, reqLevel: 64, reqStr: 0, reqDex: 0, maxSockets: 3, durability: 20, canBeEthereal: true, iconUrl: '/dia-assets/items/hlm_diadem.png', baseDef: [50, 60] },

  // --- BODY ARMORS ---
  { id: 'quilted_armor', slot: 'armor', category: 'equip', subtype: 'armor', tier: 'normal', nameKo: '퀼티드 아머', nameEn: 'Quilted Armor', qlvl: 1, reqLevel: 1, reqStr: 12, reqDex: 0, maxSockets: 2, durability: 20, canBeEthereal: true, iconUrl: '/dia-assets/items/arm_quilted.png', baseDef: [8, 12] },
  { id: 'breast_plate', slot: 'armor', category: 'equip', subtype: 'armor', tier: 'normal', nameKo: '브레스트 플레이트', nameEn: 'Breast Plate', qlvl: 18, reqLevel: 10, reqStr: 30, reqDex: 0, maxSockets: 3, durability: 50, canBeEthereal: true, iconUrl: '/dia-assets/items/arm_archon_plate.png', baseDef: [65, 68] },
  { id: 'gothic_plate', slot: 'armor', category: 'equip', subtype: 'armor', tier: 'normal', nameKo: '고딕 플레이트', nameEn: 'Gothic Plate', qlvl: 32, reqLevel: 18, reqStr: 70, reqDex: 0, maxSockets: 4, durability: 55, canBeEthereal: true, iconUrl: '/dia-assets/items/arm_archon_plate.png', baseDef: [128, 135] },
  { id: 'serpentskin_armor', slot: 'armor', category: 'equip', subtype: 'armor', tier: 'exceptional', nameKo: '서펀트스킨 아머', nameEn: 'Serpentskin Armor', qlvl: 36, reqLevel: 24, reqStr: 43, reqDex: 0, maxSockets: 2, durability: 24, canBeEthereal: true, iconUrl: '/dia-assets/items/arm_vipermagi.png', baseDef: [111, 126] },
  { id: 'mage_plate', slot: 'armor', category: 'equip', subtype: 'armor', tier: 'exceptional', nameKo: '메이지 플레이트', nameEn: 'Mage Plate', qlvl: 60, reqLevel: 25, reqStr: 55, reqDex: 0, maxSockets: 3, durability: 60, canBeEthereal: true, iconUrl: '/dia-assets/items/arm_archon_plate.png', baseDef: [225, 261] },
  { id: 'dusk_shroud', slot: 'armor', category: 'equip', subtype: 'armor', tier: 'elite', nameKo: '더스크 슈라우드', nameEn: 'Dusk Shroud', qlvl: 65, reqLevel: 49, reqStr: 77, reqDex: 0, maxSockets: 4, durability: 20, canBeEthereal: true, iconUrl: '/dia-assets/items/arm_quilted.png', baseDef: [361, 467] },
  { id: 'archon_plate', slot: 'armor', category: 'equip', subtype: 'armor', tier: 'elite', nameKo: '아콘 플레이트', nameEn: 'Archon Plate', qlvl: 84, reqLevel: 63, reqStr: 103, reqDex: 0, maxSockets: 4, durability: 60, canBeEthereal: true, iconUrl: '/dia-assets/items/arm_archon_plate.png', baseDef: [410, 524] },
  { id: 'sacred_armor', slot: 'armor', category: 'equip', subtype: 'armor', tier: 'elite', nameKo: '세이크리드 아머', nameEn: 'Sacred Armor', qlvl: 85, reqLevel: 66, reqStr: 232, reqDex: 0, maxSockets: 4, durability: 60, canBeEthereal: true, iconUrl: '/dia-assets/items/arm_sacred_gold.png', baseDef: [487, 600] },

  // --- GLOVES (0 sockets in authentic D2!) ---
  { id: 'leather_gloves', slot: 'gloves', category: 'equip', subtype: 'gloves', tier: 'normal', nameKo: '가죽 장갑', nameEn: 'Leather Gloves', qlvl: 3, reqLevel: 1, reqStr: 0, reqDex: 0, maxSockets: 0, durability: 12, canBeEthereal: true, iconUrl: '/dia-assets/items/glv_leather.png', baseDef: [2, 4] },
  { id: 'heavy_gloves', slot: 'gloves', category: 'equip', subtype: 'gloves', tier: 'normal', nameKo: '헤비 글러브', nameEn: 'Heavy Gloves', qlvl: 7, reqLevel: 4, reqStr: 0, reqDex: 0, maxSockets: 0, durability: 14, canBeEthereal: true, iconUrl: '/dia-assets/items/glv_leather.png', baseDef: [5, 7] },
  { id: 'gauntlets', slot: 'gloves', category: 'equip', subtype: 'gloves', tier: 'normal', nameKo: '건틀릿', nameEn: 'Gauntlets', qlvl: 27, reqLevel: 16, reqStr: 60, reqDex: 0, maxSockets: 0, durability: 24, canBeEthereal: true, iconUrl: '/dia-assets/items/glv_gauntlets.png', baseDef: [12, 16] },
  { id: 'heavy_bracers', slot: 'gloves', category: 'equip', subtype: 'gloves', tier: 'exceptional', nameKo: '헤비 브레이서', nameEn: 'Heavy Bracers', qlvl: 43, reqLevel: 25, reqStr: 58, reqDex: 0, maxSockets: 0, durability: 16, canBeEthereal: true, iconUrl: '/dia-assets/items/glv_gauntlets.png', baseDef: [37, 44] },
  { id: 'bramble_mitts', slot: 'gloves', category: 'equip', subtype: 'gloves', tier: 'elite', nameKo: '브램블 미트', nameEn: 'Bramble Mitts', qlvl: 57, reqLevel: 42, reqStr: 50, reqDex: 0, maxSockets: 0, durability: 12, canBeEthereal: true, iconUrl: '/dia-assets/items/glv_leather.png', baseDef: [54, 62] },
  { id: 'vampirebone_gloves', slot: 'gloves', category: 'equip', subtype: 'gloves', tier: 'elite', nameKo: '뱀파이어본 글러브', nameEn: 'Vampirebone Gloves', qlvl: 63, reqLevel: 47, reqStr: 50, reqDex: 0, maxSockets: 0, durability: 14, canBeEthereal: true, iconUrl: '/dia-assets/items/glv_gauntlets.png', baseDef: [56, 65] },

  // --- BELTS (0 sockets in authentic D2!) ---
  { id: 'sash', slot: 'belt', category: 'equip', subtype: 'belt', tier: 'normal', nameKo: '새시', nameEn: 'Sash', qlvl: 3, reqLevel: 1, reqStr: 0, reqDex: 0, maxSockets: 0, durability: 12, canBeEthereal: true, iconUrl: '/dia-assets/items/blt_sash.png', baseDef: [2, 3] },
  { id: 'plated_belt', slot: 'belt', category: 'equip', subtype: 'belt', tier: 'normal', nameKo: '플레이티드 벨트', nameEn: 'Plated Belt', qlvl: 27, reqLevel: 16, reqStr: 60, reqDex: 0, maxSockets: 0, durability: 24, canBeEthereal: true, iconUrl: '/dia-assets/items/blt_sash.png', baseDef: [8, 12] },
  { id: 'war_belt', slot: 'belt', category: 'equip', subtype: 'belt', tier: 'exceptional', nameKo: '워 벨트', nameEn: 'War Belt', qlvl: 54, reqLevel: 25, reqStr: 110, reqDex: 0, maxSockets: 0, durability: 24, canBeEthereal: true, iconUrl: '/dia-assets/items/blt_sash.png', baseDef: [41, 52] },
  { id: 'spiderweb_sash', slot: 'belt', category: 'equip', subtype: 'belt', tier: 'elite', nameKo: '스파이더웹 새시', nameEn: 'Spiderweb Sash', qlvl: 61, reqLevel: 46, reqStr: 50, reqDex: 0, maxSockets: 0, durability: 12, canBeEthereal: true, iconUrl: '/dia-assets/items/blt_arachnid.png', baseDef: [55, 62] },
  { id: 'mithril_coil', slot: 'belt', category: 'equip', subtype: 'belt', tier: 'elite', nameKo: '미스릴 코일', nameEn: 'Mithril Coil', qlvl: 75, reqLevel: 56, reqStr: 106, reqDex: 0, maxSockets: 0, durability: 16, canBeEthereal: true, iconUrl: '/dia-assets/items/blt_arachnid.png', baseDef: [58, 65] },

  // --- BOOTS (0 sockets in authentic D2!) ---
  { id: 'boots', slot: 'boots', category: 'equip', subtype: 'boots', tier: 'normal', nameKo: '부츠', nameEn: 'Boots', qlvl: 3, reqLevel: 1, reqStr: 0, reqDex: 0, maxSockets: 0, durability: 12, canBeEthereal: true, iconUrl: '/dia-assets/items/bts_boots.png', baseDef: [2, 4] },
  { id: 'greaves', slot: 'boots', category: 'equip', subtype: 'boots', tier: 'normal', nameKo: '그리브', nameEn: 'Greaves', qlvl: 27, reqLevel: 16, reqStr: 70, reqDex: 0, maxSockets: 0, durability: 24, canBeEthereal: true, iconUrl: '/dia-assets/items/bts_greaves.png', baseDef: [12, 16] },
  { id: 'battle_boots', slot: 'boots', category: 'equip', subtype: 'boots', tier: 'exceptional', nameKo: '배틀 부츠', nameEn: 'Battle Boots', qlvl: 49, reqLevel: 25, reqStr: 95, reqDex: 0, maxSockets: 0, durability: 18, canBeEthereal: true, iconUrl: '/dia-assets/items/bts_greaves.png', baseDef: [39, 47] },
  { id: 'war_boots', slot: 'boots', category: 'equip', subtype: 'boots', tier: 'exceptional', nameKo: '워 부츠', nameEn: 'War Boots', qlvl: 54, reqLevel: 25, reqStr: 125, reqDex: 0, maxSockets: 0, durability: 24, canBeEthereal: true, iconUrl: '/dia-assets/items/bts_greaves.png', baseDef: [43, 53] },
  { id: 'scarabshell_boots', slot: 'boots', category: 'equip', subtype: 'boots', tier: 'elite', nameKo: '스캐럽쉘 부츠', nameEn: 'Scarabshell Boots', qlvl: 66, reqLevel: 49, reqStr: 91, reqDex: 0, maxSockets: 0, durability: 14, canBeEthereal: true, iconUrl: '/dia-assets/items/bts_boots.png', baseDef: [56, 65] },
  { id: 'myrmidon_greaves', slot: 'boots', category: 'equip', subtype: 'boots', tier: 'elite', nameKo: '미르미돈 그리브', nameEn: 'Myrmidon Greaves', qlvl: 85, reqLevel: 65, reqStr: 208, reqDex: 0, maxSockets: 0, durability: 24, canBeEthereal: true, iconUrl: '/dia-assets/items/bts_greaves.png', baseDef: [62, 71] },

  // --- JEWELRY, JEWELS & CHARMS ---
  { id: 'ring', slot: 'ring1', category: 'equip', subtype: 'ring', tier: 'normal', nameKo: '반지', nameEn: 'Ring', qlvl: 1, reqLevel: 1, reqStr: 0, reqDex: 0, maxSockets: 0, durability: 0, canBeEthereal: false, iconUrl: '/dia-assets/items/ring_gold.png' },
  { id: 'amulet', slot: 'amulet', category: 'equip', subtype: 'amulet', tier: 'normal', nameKo: '목걸이', nameEn: 'Amulet', qlvl: 1, reqLevel: 1, reqStr: 0, reqDex: 0, maxSockets: 0, durability: 0, canBeEthereal: false, iconUrl: '/dia-assets/items/amulet_sun.png' },
  { id: 'jewel', slot: 'amulet', category: 'jewel', subtype: 'jewel', tier: 'normal', nameKo: '주얼', nameEn: 'Jewel', qlvl: 1, reqLevel: 1, reqStr: 0, reqDex: 0, maxSockets: 0, durability: 0, canBeEthereal: false, iconUrl: '/dia-assets/items/jewel_facet.png' },
  { id: 'small_charm', slot: 'amulet', category: 'charm', subtype: 'charm_small', tier: 'normal', nameKo: '작은 부적', nameEn: 'Small Charm', qlvl: 28, reqLevel: 14, reqStr: 0, reqDex: 0, maxSockets: 0, durability: 0, canBeEthereal: false, iconUrl: '/dia-assets/items/charm_small.png' },
  { id: 'large_charm', slot: 'amulet', category: 'charm', subtype: 'charm_large', tier: 'normal', nameKo: '큰 부적', nameEn: 'Large Charm', qlvl: 14, reqLevel: 9, reqStr: 0, reqDex: 0, maxSockets: 0, durability: 0, canBeEthereal: false, iconUrl: '/dia-assets/items/charm_large.png' },
  { id: 'grand_charm', slot: 'amulet', category: 'charm', subtype: 'charm_grand', tier: 'normal', nameKo: '거대 부적', nameEn: 'Grand Charm', qlvl: 1, reqLevel: 1, reqStr: 0, reqDex: 0, maxSockets: 0, durability: 0, canBeEthereal: false, iconUrl: '/dia-assets/items/charm_grand.png' },
];

export const DIA_D2_BASE_MAP: Record<string, DiaD2BaseDef> = Object.fromEntries(
  DIA_D2_BASES.map((b) => [b.id, b]),
);

/** Authentic D2R weapon class display name (e.g. 도검 계열 / Sword Class) */
export function getD2WeaponClassLabel(subtype: DiaBaseSubtype | undefined, lang: 'ko' | 'en'): string {
  const ko = lang === 'ko';
  switch (subtype) {
    case 'sword': return ko ? '도검 계열' : 'Sword Class';
    case 'axe': return ko ? '도끼 계열' : 'Axe Class';
    case 'mace': return ko ? '철퇴 계열' : 'Mace Class';
    case 'scepter': return ko ? '홀 계열' : 'Scepter Class';
    case 'dagger': return ko ? '단검 계열' : 'Dagger Class';
    case 'polearm': return ko ? '미늘창 계열' : 'Polearm Class';
    case 'spear': return ko ? '창/투창 계열' : 'Javelin/Spear Class';
    case 'bow': return ko ? '활 계열' : 'Bow Class';
    case 'staff': return ko ? '지팡이 계열' : 'Staff Class';
    case 'wand': return ko ? '완드 계열' : 'Wand Class';
    case 'orb': return ko ? '오브 계열' : 'Orb Class';
    case 'claw': return ko ? '클러 계열' : 'Claw Class';
    default: return ko ? '무기' : 'Weapon';
  }
}

/** Authentic D2R Weapon Speed Modifier (WSM) tier label & color */
export function getD2WeaponSpeedMeta(
  wsm: number | undefined,
  lang: 'ko' | 'en',
): { label: string; color: string; wsm: number } {
  const s = typeof wsm === 'number' && Number.isFinite(wsm) ? wsm : 0;
  const ko = lang === 'ko';
  if (s <= -25) return { label: ko ? '매우 빠른 공격 속도' : 'Very Fast Attack Speed', color: '#15803d', wsm: s };
  if (s <= -10) return { label: ko ? '빠른 공격 속도' : 'Fast Attack Speed', color: '#047857', wsm: s };
  if (s <= 0) return { label: ko ? '보통 공격 속도' : 'Normal Attack Speed', color: '#574b42', wsm: s };
  if (s <= 10) return { label: ko ? '느린 공격 속도' : 'Slow Attack Speed', color: '#b45309', wsm: s };
  return { label: ko ? '매우 느린 공격 속도' : 'Very Slow Attack Speed', color: '#a12f35', wsm: s };
}

/** Authentic D2R charstats.txt class innate shield block bonus (%) */
export function getD2ClassShieldBlockBonus(classId: DiaClassId | null | undefined): number {
  if (classId === 'paladin') return 30;
  if (classId === 'amazon' || classId === 'assassin' || classId === 'barbarian') return 25;
  return 20;
}

/**
 * Computes authentic D2R weapon display min–max damage including Ethereal (+50%),
 * Enhanced Damage (+% ED), and flat +Damage bonuses.
 */
export function computeDiaWeaponDisplayRange(
  item: Pick<DiaEquipItem, 'slot' | 'baseId' | 'ethereal' | 'dmgMin' | 'dmgMax' | 'stats'>,
): { min: number; max: number; wsm: number } | null {
  if (item.slot !== 'weapon') return null;
  const base = item.baseId ? DIA_D2_BASE_MAP[item.baseId] : undefined;
  const wsm = base?.weaponSpeed ?? 0;
  if (typeof item.dmgMin === 'number' && typeof item.dmgMax === 'number' && item.dmgMax > 0) {
    return { min: item.dmgMin, max: item.dmgMax, wsm };
  }
  if (base?.baseAtk) {
    const ethMult = item.ethereal ? 1.5 : 1.0;
    const edMult = 1 + Math.max(0, item.stats.edPct || 0) / 100;
    const baseAvg = Math.floor(((base.baseAtk[0] + base.baseAtk[1]) / 2) * ethMult);
    const flatBonus = Math.max(0, (item.stats.atk || 0) - baseAvg);
    const min = Math.max(1, Math.floor(Math.floor(base.baseAtk[0] * ethMult) * edMult) + flatBonus);
    const max = Math.max(min, Math.floor(Math.floor(base.baseAtk[1] * ethMult) * edMult) + flatBonus);
    return { min, max, wsm };
  }
  const fallback = Math.max(1, item.stats.atk || item.stats.rangedAtk || 1);
  return { min: Math.max(1, Math.floor(fallback * 0.7)), max: Math.max(1, Math.ceil(fallback * 1.3)), wsm };
}

/**
 * Resolves class restriction (`reqClass`) for a Diablo II item or base.
 */
export function getDiaItemRequiredClass(
  item: Pick<DiaEquipItem, 'reqClass' | 'baseId' | 'subtype'>,
): DiaClassId | undefined {
  if (item.reqClass) return item.reqClass;
  if (item.baseId && DIA_D2_BASE_MAP[item.baseId]?.reqClass) {
    return DIA_D2_BASE_MAP[item.baseId].reqClass;
  }
  if (item.subtype === 'paladin_shield') return 'paladin';
  if (item.subtype === 'necro_head') return 'necromancer';
  if (item.subtype === 'barb_helm') return 'barbarian';
  if (item.subtype === 'druid_pelt') return 'druid';
  if (item.subtype === 'orb') return 'sorceress';
  if (item.subtype === 'claw') return 'assassin';
  return undefined;
}

/* ============================================================================
 * STAT MERGING & SOCKET RECOMPUTATION HELPERS
 * ========================================================================== */

const NUMERIC_STAT_KEYS: Array<keyof DiaItemStats> = [
  'atk',
  'rangedAtk',
  'spellPct',
  'def',
  'blockPct',
  'ar',
  'hp',
  'mp',
  'str',
  'dex',
  'vit',
  'ene',
  'critPct',
  'allRes',
  'fireRes',
  'coldRes',
  'lightRes',
  'poisonRes',
  'maxFireRes',
  'maxColdRes',
  'maxLightRes',
  'maxPoisonRes',
  'enemyFireRes',
  'enemyColdRes',
  'enemyLightRes',
  'enemyPoisonRes',
  'edPct',
  'edefPct',
  'allSkills',
  'iasPct',
  'fcrPct',
  'frwPct',
  'fhrPct',
  'lifeStealPct',
  'manaStealPct',
  'laek',
  'maek',
  'cbPct',
  'dsPct',
  'owPct',
  'drPct',
  'mfPct',
  'gfPct',
  'reqPct',
];

export function mergeDiaStats(a: DiaItemStats, b?: DiaItemStats): DiaItemStats {
  if (!b) return { ...a };
  const out: DiaItemStats = { ...a };
  for (const key of NUMERIC_STAT_KEYS) {
    const va = (a[key] as number | undefined) || 0;
    const vb = (b[key] as number | undefined) || 0;
    if (va + vb !== 0) {
      (out as Record<string, unknown>)[key] = va + vb;
    }
  }
  if (b.cannotBeFrozen) out.cannotBeFrozen = true;
  if (b.indestructible) out.indestructible = true;
  if (b.teleport) out.teleport = true;
  if (b.convictionAura) out.convictionAura = true;
  if (b.meditationAura) out.meditationAura = true;
  if (b.sunderElement) out.sunderElement = b.sunderElement;
  return out;
}

/* ============================================================================
 * STARTER GEAR & BACKWARD-COMPATIBLE generateDiaDropItem
 * ========================================================================== */

export function createStarterEquipmentAndBag(): {
  equipment: Record<DiaEquipSlot, DiaEquipItem | null>;
  inventory: DiaEquipItem[];
} {
  const equipment: Record<DiaEquipSlot, DiaEquipItem | null> = {
    weapon: {
      id: 'dia-init-weapon',
      slot: 'weapon',
      itemCategory: 'equip',
      rarity: 'normal',
      nameKo: '숏 소드',
      nameEn: 'Short Sword',
      baseTypeKo: '숏 소드',
      baseTypeEn: 'Short Sword',
      baseId: 'short_sword',
      subtype: 'sword',
      tier: 'normal',
      iconUrl: '/dia-assets/items/wpn_short_sword.png',
      reqLevel: 1,
      reqStr: 0,
      reqDex: 0,
      durability: 24,
      maxDurability: 24,
      maxSockets: 2,
      socketed: [],
      baseStats: { atk: 9, ar: 25 },
      stats: { atk: 9, ar: 25 },
    },
    offhand: {
      id: 'dia-init-offhand',
      slot: 'offhand',
      itemCategory: 'equip',
      rarity: 'normal',
      nameKo: '버클러',
      nameEn: 'Buckler',
      baseTypeKo: '버클러',
      baseTypeEn: 'Buckler',
      baseId: 'buckler',
      subtype: 'shield',
      tier: 'normal',
      iconUrl: '/dia-assets/items/off_buckler.png',
      reqLevel: 1,
      reqStr: 12,
      reqDex: 0,
      durability: 12,
      maxDurability: 12,
      maxSockets: 0,
      socketed: [],
      baseStats: { def: 8, blockPct: 12 },
      stats: { def: 8, blockPct: 12 },
    },
    helm: null,
    armor: {
      id: 'dia-init-armor',
      slot: 'armor',
      itemCategory: 'equip',
      rarity: 'socketed',
      nameKo: '홈 있는 퀼티드 아머 (2홈)',
      nameEn: 'Socketed Quilted Armor (2os)',
      baseTypeKo: '퀼티드 아머',
      baseTypeEn: 'Quilted Armor',
      baseId: 'quilted_armor',
      subtype: 'armor',
      tier: 'normal',
      iconUrl: '/dia-assets/items/arm_quilted.png',
      reqLevel: 1,
      reqStr: 12,
      reqDex: 0,
      durability: 20,
      maxDurability: 20,
      maxSockets: 2,
      socketed: [],
      baseStats: { def: 12 },
      stats: { def: 12 },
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
      id: 'dia-bag-crystal-4os',
      slot: 'weapon',
      itemCategory: 'equip',
      rarity: 'socketed',
      nameKo: '홈 있는 크리스탈 소드 (4홈)',
      nameEn: 'Socketed Crystal Sword (4os)',
      baseTypeKo: '크리스탈 소드',
      baseTypeEn: 'Crystal Sword',
      baseId: 'crystal_sword',
      subtype: 'sword',
      tier: 'normal',
      iconUrl: '/dia-assets/items/wpn_crystal_sword.png',
      reqLevel: 9,
      reqStr: 43,
      reqDex: 0,
      durability: 20,
      maxDurability: 20,
      maxSockets: 4,
      socketed: [],
      baseStats: { atk: 15, ar: 30 },
      stats: { atk: 15, ar: 30 },
    },
    {
      id: 'dia-bag-charm-1',
      slot: 'amulet',
      itemCategory: 'charm',
      rarity: 'magic',
      nameKo: '생명의 작은 부적',
      nameEn: 'Small Charm of Vita',
      baseTypeKo: '작은 부적',
      baseTypeEn: 'Small Charm',
      baseId: 'small_charm',
      subtype: 'charm_small',
      tier: 'normal',
      iconUrl: '/dia-assets/items/charm_small.png',
      reqLevel: 1,
      reqStr: 0,
      reqDex: 0,
      baseStats: { hp: 20, mfPct: 7 },
      stats: { hp: 20, mfPct: 7 },
    },
  ];

  return { equipment, inventory };
}

export function generateDiaDropItem(level: number, preferredSlot?: DiaEquipSlot): DiaEquipItem {
  const safeLv = Math.max(1, Math.floor(level || 1));
  const pool = DIA_D2_BASES.filter(
    (b) =>
      b.category === 'equip' &&
      (!preferredSlot || b.slot === preferredSlot || (preferredSlot === 'ring2' && b.slot === 'ring1')) &&
      b.reqLevel <= Math.max(6, safeLv + 6),
  );
  const base = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : DIA_D2_BASES[0];
  const stats: DiaItemStats = {};
  if (base.baseAtk) {
    stats.atk = Math.round((base.baseAtk[0] + base.baseAtk[1]) * 0.65 + safeLv * 1.4);
  }
  if (base.baseRanged) {
    stats.rangedAtk = Math.round((base.baseRanged[0] + base.baseRanged[1]) * 0.65 + safeLv * 1.2);
  }
  if (base.baseSpellPct) stats.spellPct = base.baseSpellPct;
  if (base.baseDef) {
    stats.def = Math.round(base.baseDef[0] + Math.random() * (base.baseDef[1] - base.baseDef[0]));
  }
  if (base.baseBlockPct) stats.blockPct = base.baseBlockPct;

  return {
    id: `dia-drop-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    slot: preferredSlot || base.slot,
    itemCategory: base.category,
    rarity: 'normal',
    nameKo: base.nameKo,
    nameEn: base.nameEn,
    baseTypeKo: base.nameKo,
    baseTypeEn: base.nameEn,
    baseId: base.id,
    subtype: base.subtype,
    tier: base.tier,
    qlvl: base.qlvl,
    ilvl: safeLv,
    iconUrl: base.iconUrl,
    reqLevel: base.reqLevel,
    reqStr: base.reqStr,
    reqDex: base.reqDex,
    reqClass: base.reqClass,
    durability: base.durability || undefined,
    maxDurability: base.durability || undefined,
    maxSockets: 0,
    socketed: [],
    baseStats: { ...stats },
    stats,
  };
}
