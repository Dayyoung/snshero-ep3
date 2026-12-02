import {
  AltarUpgradeDef,
  EquipItem,
  EquipSlot,
  HeroId,
  ItemAffix,
  ItemRarity,
  LegendaryPower,
  RuneDef,
  RuneId,
  StatKey,
} from '../types';

export const RUNES: RuneDef[] = [
  {
    id: 'ruby',
    nameKo: '루비 룬',
    nameEn: 'Ruby Rune',
    descKo: '공격력 +14',
    descEn: 'Attack Power +14',
    color: '#ef4444',
    iconKey: 'Ruby3',
    stat: 'attackPower',
    value: 14,
  },
  {
    id: 'sapphire',
    nameKo: '사파이어 룬',
    nameEn: 'Sapphire Rune',
    descKo: '재사용 대기시간 감소 +5%',
    descEn: 'Cooldown Reduction +5%',
    color: '#3b82f6',
    iconKey: 'Sapphire3',
    stat: 'cooldownReduction',
    value: 5,
    isPercent: true,
  },
  {
    id: 'topaz',
    nameKo: '토파즈 룬',
    nameEn: 'Topaz Rune',
    descKo: '매직 아이템 발견 +25%',
    descEn: 'Magic Find +25%',
    color: '#facc15',
    iconKey: 'Topaz3',
    stat: 'magicFind',
    value: 25,
    isPercent: true,
  },
  {
    id: 'emerald',
    nameKo: '에메랄드 룬',
    nameEn: 'Emerald Rune',
    descKo: '치명타 피해 +30%',
    descEn: 'Crit Damage +30%',
    color: '#22c55e',
    iconKey: 'Emerald3',
    stat: 'critDamage',
    value: 30,
    isPercent: true,
  },
  {
    id: 'amethyst',
    nameKo: '자수정 룬',
    nameEn: 'Amethyst Rune',
    descKo: '생명력 흡수 +2.5%',
    descEn: 'Life Steal +2.5%',
    color: '#a855f7',
    iconKey: 'Amethyst3',
    stat: 'lifesteal',
    value: 2.5,
    isPercent: true,
  },
  {
    id: 'diamond',
    nameKo: '다이아몬드 룬',
    nameEn: 'Diamond Rune',
    descKo: '방어력 +12',
    descEn: 'Armor +12',
    color: '#e0f2fe',
    iconKey: 'Diamond3',
    stat: 'armor',
    value: 12,
  },
  {
    id: 'chaos',
    nameKo: '혼돈의 고대 룬',
    nameEn: 'Ancient Chaos Rune',
    descKo: '치명타 확률 +6%',
    descEn: 'Crit Chance +6%',
    color: '#ff8c24',
    iconKey: 'Rune024',
    stat: 'critChance',
    value: 6,
    isPercent: true,
  },
];

export function getRuneDef(id: RuneId): RuneDef {
  return RUNES.find((r) => r.id === id) || RUNES[0];
}

export interface RunewordDef {
  id: string;
  runes: [RuneId, RuneId];
  nameKo: string;
  nameEn: string;
  descKo: string;
  descEn: string;
  bonuses: {
    skillDamagePct?: number;
    extraPierce?: number;
    cooldownReduction?: number;
    attackSpeed?: number;
    critDamage?: number;
    lifesteal?: number;
    maxHpPct?: number;
    armorPct?: number;
    critChance?: number;
    attackPowerPct?: number;
    moveSpeed?: number;
  };
}

export const RUNEWORD_SETS: RunewordDef[] = [
  {
    id: 'rw_hellfire',
    runes: ['ruby', 'chaos'],
    nameKo: '지옥불 각성',
    nameEn: 'Hellfire Awakening',
    descKo: '스킬 피해 +35%, 모든 투사체 관통 +1',
    descEn: 'Skill Damage +35%, All Projectiles Pierce +1',
    bonuses: { skillDamagePct: 35, extraPierce: 1 },
  },
  {
    id: 'rw_astral',
    runes: ['sapphire', 'topaz'],
    nameKo: '성좌의 폭풍',
    nameEn: 'Astral Tempest',
    descKo: '재사용 대기시간 -12%, 공격 속도 +22%',
    descEn: 'Cooldown Reduction +12%, Attack Speed +22%',
    bonuses: { cooldownReduction: 12, attackSpeed: 22 },
  },
  {
    id: 'rw_crimson',
    runes: ['ruby', 'emerald'],
    nameKo: '핏빛 수확',
    nameEn: 'Crimson Harvest',
    descKo: '치명타 피해 +35%, 생명력 흡수 +2.5%',
    descEn: 'Crit Damage +35%, Lifesteal +2.5%',
    bonuses: { critDamage: 35, lifesteal: 2.5 },
  },
  {
    id: 'rw_immortal',
    runes: ['diamond', 'amethyst'],
    nameKo: '불멸의 성채',
    nameEn: 'Immortal Aegis',
    descKo: '최대 생명력 +28%, 방어력 +25%',
    descEn: 'Max HP +28%, Armor +25%',
    bonuses: { maxHpPct: 28, armorPct: 25 },
  },
  {
    id: 'rw_thunderlord',
    runes: ['topaz', 'chaos'],
    nameKo: '뇌제의 권능',
    nameEn: 'Thunderlord Decree',
    descKo: '치명타 확률 +10%, 총 공격력 +25%',
    descEn: 'Crit Chance +10%, Attack Power +25%',
    bonuses: { critChance: 10, attackPowerPct: 25 },
  },
  {
    id: 'rw_frost_shadow',
    runes: ['emerald', 'sapphire'],
    nameKo: '서리 그림자',
    nameEn: 'Frost Shadow',
    descKo: '이동 속도 +15%, 스킬 피해 +25%',
    descEn: 'Move Speed +15%, Skill Damage +25%',
    bonuses: { moveSpeed: 15, skillDamagePct: 25 },
  },
];

export function findActiveRuneword(socketedRunes: RuneId[]): RunewordDef | undefined {
  if (!socketedRunes || socketedRunes.length < 2) return undefined;
  const set = new Set(socketedRunes);
  return RUNEWORD_SETS.find((rw) => set.has(rw.runes[0]) && set.has(rw.runes[1]));
}

export const ALTAR_UPGRADES: AltarUpgradeDef[] = [
  {
    id: 'vitality',
    nameKo: '생명의 성배',
    nameEn: 'Chalice of Vitality',
    descKo: '최대 생명력 +28 및 총 생명력 +4%/Lv 영구 증가',
    descEn: '+28 Max HP & +4% Total HP/Lv permanently',
    stat: 'maxHp',
    perLevel: 28,
    maxLevel: 50,
    baseCost: 80,
    costGrowth: 1.2,
  },
  {
    id: 'might',
    nameKo: '파괴의 제단',
    nameEn: 'Altar of Might',
    descKo: '기본 공격력 +5 및 총 공격력 +4%/Lv 영구 증가',
    descEn: '+5 Attack Power & +4% Total Attack/Lv permanently',
    stat: 'attackPower',
    perLevel: 5,
    maxLevel: 50,
    baseCost: 100,
    costGrowth: 1.2,
  },
  {
    id: 'haste',
    nameKo: '질풍의 깃털',
    nameEn: 'Plume of Haste',
    descKo: '공격 속도 영구 증가',
    descEn: 'Permanently increases Attack Speed',
    stat: 'attackSpeed',
    perLevel: 4,
    isPercent: true,
    maxLevel: 20,
    baseCost: 120,
    costGrowth: 1.28,
  },
  {
    id: 'precision',
    nameKo: '매의 눈',
    nameEn: 'Hawk Precision',
    descKo: '치명타 확률 영구 증가',
    descEn: 'Permanently increases Critical Chance',
    stat: 'critChance',
    perLevel: 1.5,
    isPercent: true,
    maxLevel: 20,
    baseCost: 130,
    costGrowth: 1.28,
  },
  {
    id: 'ferocity',
    nameKo: '학살의 맹세',
    nameEn: 'Oath of Ferocity',
    descKo: '치명타 피해 배율 증가',
    descEn: 'Permanently increases Critical Damage',
    stat: 'critDamage',
    perLevel: 10,
    isPercent: true,
    maxLevel: 20,
    baseCost: 110,
    costGrowth: 1.26,
  },
  {
    id: 'fortitude',
    nameKo: '수호의 방벽',
    nameEn: 'Bulwark of Fortitude',
    descKo: '방어력 영구 증가',
    descEn: 'Permanently increases Armor',
    stat: 'armor',
    perLevel: 4,
    maxLevel: 25,
    baseCost: 90,
    costGrowth: 1.24,
  },
  {
    id: 'swiftness',
    nameKo: '그림자 걸음',
    nameEn: 'Shadow Stride',
    descKo: '이동 속도 영구 증가',
    descEn: 'Permanently increases Move Speed',
    stat: 'moveSpeed',
    perLevel: 3,
    isPercent: true,
    maxLevel: 15,
    baseCost: 95,
    costGrowth: 1.26,
  },
  {
    id: 'greed',
    nameKo: '황금의 탐욕',
    nameEn: 'Avarice of Babel',
    descKo: '골드 획득량 영구 증가',
    descEn: 'Permanently increases Gold Gain',
    stat: 'goldGain',
    perLevel: 12,
    isPercent: true,
    maxLevel: 20,
    baseCost: 75,
    costGrowth: 1.24,
  },
  {
    id: 'wisdom',
    nameKo: '고대의 지혜',
    nameEn: 'Ancient Wisdom',
    descKo: '경험치 획득량 영구 증가',
    descEn: 'Permanently increases EXP Gain',
    stat: 'expGain',
    perLevel: 10,
    isPercent: true,
    maxLevel: 20,
    baseCost: 80,
    costGrowth: 1.24,
  },
  {
    id: 'fortune',
    nameKo: '행운의 유물',
    nameEn: 'Relic of Fortune',
    descKo: '매직/전설 아이템 발견 확률 증가',
    descEn: 'Increases Magic Find',
    stat: 'magicFind',
    perLevel: 15,
    isPercent: true,
    maxLevel: 20,
    baseCost: 110,
    costGrowth: 1.27,
  },
];

export function getAltarUpgradeCost(def: AltarUpgradeDef, currentLevel: number): number {
  return Math.round(def.baseCost * Math.pow(def.costGrowth, currentLevel));
}

export const LEGENDARY_POWERS: LegendaryPower[] = [
  {
    id: 'leg_extra_proj',
    nameKo: '천갈래 별의 창',
    nameEn: 'Starfall Barrage',
    descKo: '모든 투사체 스킬 발사 수 +1',
    descEn: '+1 extra projectile for all projectile skills',
    effectKey: 'extra_projectile',
    value: 1,
  },
  {
    id: 'leg_crit_heal',
    nameKo: '흡혈귀의 맹약',
    nameEn: 'Vampiric Pact',
    descKo: '치명타 적중 시 최대 생명력의 1.5% 즉시 회복',
    descEn: 'Critical hits restore 1.5% Max HP immediately',
    effectKey: 'crit_heal',
    value: 1.5,
  },
  {
    id: 'leg_blood_magic',
    nameKo: '혈마법의 서약',
    nameEn: 'Blood Covenant',
    descKo: '마나 소모량 0 (스킬이 마나 대신 피의 분노로 시전) 및 스킬 피해 +25%',
    descEn: 'Zero Mana cost on all skills and +25% Skill Damage',
    effectKey: 'blood_magic',
    value: 25,
  },
  {
    id: 'leg_dmg_red',
    nameKo: '불멸왕의 수호',
    nameEn: 'Immortal Bastion',
    descKo: '받는 모든 피해 22% 추가 감소',
    descEn: 'Reduces all incoming damage by 22%',
    effectKey: 'damage_reduction',
    value: 22,
  },
  {
    id: 'leg_chain_split',
    nameKo: '폭풍군주의 분노',
    nameEn: 'Stormlord Conduit',
    descKo: '번개 계열 스킬 연쇄 횟수 +2 및 감전 피해 +30%',
    descEn: '+2 Chain jumps and +30% Lightning skill damage',
    effectKey: 'chain_split',
    value: 30,
  },
  {
    id: 'leg_phoenix_cdr',
    nameKo: '불사조의 재',
    nameEn: 'Ashes of the Phoenix',
    descKo: '화염 계열 스킬 피해 +35% 및 재사용 대기시간 15% 단축',
    descEn: '+35% Fire damage and 15% faster Fire cooldowns',
    effectKey: 'phoenix_cdr',
    value: 35,
  },
  {
    id: 'leg_frost_nova',
    nameKo: '서리심판관의 심장',
    nameEn: 'Frost Judicator Core',
    descKo: '피격 시 주변 적을 동결시키는 서리 폭발 자동 발동',
    descEn: 'Taking damage triggers an AoE Frost Nova that slows foes',
    effectKey: 'frost_nova_on_hit',
    value: 1,
  },
  {
    id: 'leg_soul_harvest',
    nameKo: '망자 수확자의 낫',
    nameEn: 'Soul Harvester',
    descKo: '적 20처치마다 공격력 +3% 중첩 (최대 +45%)',
    descEn: '+3% Attack Power every 20 kills in a run (up to +45%)',
    effectKey: 'soul_harvest',
    value: 45,
  },
  {
    id: 'leg_execute_boss',
    nameKo: '거인 학살자',
    nameEn: 'Giantslayer Edge',
    descKo: '보스 및 정예 몬스터 대상 피해량 +40%',
    descEn: '+40% bonus damage against Elites and Bosses',
    effectKey: 'execute_boss',
    value: 40,
  },
  {
    id: 'leg_berserk',
    nameKo: '광기의 혼돈 심장',
    nameEn: 'Heart of Chaos',
    descKo: '생명력이 50% 이하일 때 공격 속도 +40%, 치명타 확률 +20%',
    descEn: 'Below 50% HP: +40% Attack Speed & +20% Crit Chance',
    effectKey: 'berserk_fury',
    value: 40,
  },
  {
    id: 'leg_lightning_storm',
    nameKo: '뇌제의 하늘 심판',
    nameEn: 'Skybreaker Tempest',
    descKo: '2.5초마다 주변 적에게 벼락 폭풍 자동 낙하',
    descEn: 'Every 2.5s calls down a sky lightning bolt onto nearby foes',
    effectKey: 'lightning_storm',
    value: 1,
  },
  {
    id: 'leg_gold_surge',
    nameKo: '바벨 황금왕의 서약',
    nameEn: 'Avarice Sovereign',
    descKo: '골드 획득량 +35% 및 이번 판 500골드마다 공격력 +15% (최대 +60%)',
    descEn: '+35% Gold Gain & +15% Attack Power per 500 run gold (up to +60%)',
    effectKey: 'gold_surge',
    value: 60,
  },
];

interface BaseSlotConfig {
  slot: EquipSlot;
  baseNamesKo: string[];
  baseNamesEn: string[];
  primaryStat: StatKey;
  baseScale: number;
  iconKey: string;
}

const SLOT_CONFIGS: Record<EquipSlot, BaseSlotConfig> = {
  weapon: {
    slot: 'weapon',
    baseNamesKo: ['철제 도끼', '룬 대검', '전쟁 망치', '혼돈의 낫', '심연의 파멸검'],
    baseNamesEn: ['Iron Battleaxe', 'Runed Greatsword', 'War Maul', 'Chaos Scythe', 'Abyssal Cleaver'],
    primaryStat: 'attackPower',
    baseScale: 12,
    iconKey: 'DropItem_Weapon',
  },
  offhand: {
    slot: 'offhand',
    baseNamesKo: ['참나무 방패', '고대 마도서', '강철 타워실드', '수호자의 보주', '용린 성물'],
    baseNamesEn: ['Oak Buckler', 'Ancient Grimoire', 'Tower Shield', 'Guardian Orb', 'Dragonscale Focus'],
    primaryStat: 'armor',
    baseScale: 9,
    iconKey: 'ArmorIcon',
  },
  helmet: {
    slot: 'helmet',
    baseNamesKo: ['가죽 두건', '철제 투구', '왕관 투구', '악마 사냥꾼 가면', '대천사의 면류관'],
    baseNamesEn: ['Leather Hood', 'Iron Helm', 'Crown Visor', 'Demon Visage', 'Seraphic Crown'],
    primaryStat: 'maxHp',
    baseScale: 35,
    iconKey: 'DropItem_Helmet',
  },
  armor: {
    slot: 'armor',
    baseNamesKo: ['사슬 갑옷', '판금 흉갑', '비전 로브', '그림자 흉갑', '바벨의 성갑'],
    baseNamesEn: ['Chainmail', 'Plate Cuirass', 'Arcane Robe', 'Shadow Brigandine', 'Babel Bastion Plate'],
    primaryStat: 'armor',
    baseScale: 12,
    iconKey: 'DropItem_Armor',
  },
  gloves: {
    slot: 'gloves',
    baseNamesKo: ['전투 장갑', '판금 건틀릿', '비단 마법장갑', '암살자 손목보호대', '파괴자의 건틀릿'],
    baseNamesEn: ['Battle Gloves', 'Steel Gauntlets', 'Silk Wraps', 'Assassin Grips', 'Ravager Gauntlets'],
    primaryStat: 'attackSpeed',
    baseScale: 4,
    iconKey: 'DropItem_Gloves',
  },
  boots: {
    slot: 'boots',
    baseNamesKo: ['여행자 장화', '철갑 각반', '바람의 장화', '그림자 군화', '천둥걸음 장화'],
    baseNamesEn: ['Traveler Boots', 'Greaves', 'Windstrider Boots', 'Shadow Treads', 'Stormstep Greaves'],
    primaryStat: 'moveSpeed',
    baseScale: 4,
    iconKey: 'DropItem_Boots',
  },
  ring: {
    slot: 'ring',
    baseNamesKo: ['은 반지', '루비 반지', '용사의 인장', '혼돈의 고리', '별빛 서약 반지'],
    baseNamesEn: ['Silver Band', 'Ruby Signet', 'Champion Seal', 'Ring of Chaos', 'Starlight Band'],
    primaryStat: 'critChance',
    baseScale: 2.5,
    iconKey: 'DropItem_Ring',
  },
  amulet: {
    slot: 'amulet',
    baseNamesKo: ['뼈 목걸이', '사파이어 펜던트', '성스러운 부적', '심연의 아뮬렛', '불멸의 성물'],
    baseNamesEn: ['Bone Charm', 'Sapphire Pendant', 'Sacred Talisman', 'Abyssal Amulet', 'Immortal Relic'],
    primaryStat: 'critDamage',
    baseScale: 12,
    iconKey: 'DropItem_Necklace',
  },
};

const AFFIX_POOL: { stat: StatKey; min: number; max: number; isPercent?: boolean }[] = [
  { stat: 'attackPower', min: 4, max: 11 },
  { stat: 'maxHp', min: 18, max: 52 },
  { stat: 'maxMp', min: 8, max: 24 },
  { stat: 'attackSpeed', min: 2.5, max: 7.5, isPercent: true },
  { stat: 'critChance', min: 1.5, max: 5.0, isPercent: true },
  { stat: 'critDamage', min: 8, max: 26, isPercent: true },
  { stat: 'moveSpeed', min: 2, max: 6, isPercent: true },
  { stat: 'armor', min: 3, max: 10 },
  { stat: 'hpRegen', min: 0.8, max: 2.6 },
  { stat: 'cooldownReduction', min: 2, max: 6, isPercent: true },
  { stat: 'goldGain', min: 8, max: 22, isPercent: true },
  { stat: 'expGain', min: 6, max: 18, isPercent: true },
  { stat: 'magicFind', min: 8, max: 24, isPercent: true },
  { stat: 'lifesteal', min: 0.6, max: 2.0, isPercent: true },
];

const RARITY_MULT: Record<ItemRarity, number> = {
  common: 1.0,
  magic: 1.25,
  rare: 1.6,
  legendary: 2.15,
};

let uidCounter = 1000;

export function generateEquipment(
  itemLevel: number,
  forcedRarity?: ItemRarity,
  forcedSlot?: EquipSlot,
  hero?: HeroId,
  magicFindPct = 0,
): EquipItem {
  const slots: EquipSlot[] = ['weapon', 'offhand', 'helmet', 'armor', 'gloves', 'boots', 'ring', 'amulet'];
  const slot = forcedSlot || slots[Math.floor(Math.random() * slots.length)];
  const cfg = SLOT_CONFIGS[slot];

  let rarity: ItemRarity = forcedRarity || 'common';
  if (!forcedRarity) {
    const mf = 1 + magicFindPct / 100;
    const roll = Math.random();
    const legChance = Math.min(0.18, 0.035 * mf);
    const rareChance = Math.min(0.42, 0.18 * mf);
    const magicChance = Math.min(0.75, 0.45 * mf);
    if (roll < legChance) rarity = 'legendary';
    else if (roll < legChance + rareChance) rarity = 'rare';
    else if (roll < legChance + rareChance + magicChance) rarity = 'magic';
    else rarity = 'common';
  }

  const tierIdx = Math.min(4, Math.floor((itemLevel - 1) / 6));
  const rMult = RARITY_MULT[rarity];
  // Authentic exponential item-level curve (matches Chaos/Monster power progression up to Lv.41+)
  const lvScale = Math.pow(1.135, Math.max(0, itemLevel - 1));

  const baseVal =
    cfg.primaryStat === 'attackSpeed' || cfg.primaryStat === 'moveSpeed' || cfg.primaryStat === 'critChance'
      ? Number((cfg.baseScale * (1 + tierIdx * 0.38 + Math.min(1.8, (itemLevel - 1) * 0.035)) * rMult).toFixed(1))
      : Math.round(cfg.baseScale * lvScale * rMult);

  const affixCount = rarity === 'common' ? 0 : rarity === 'magic' ? 2 : rarity === 'rare' ? 3 : 4;
  const shuffledPool = [...AFFIX_POOL].sort(() => Math.random() - 0.5);
  const affixes: ItemAffix[] = [];
  for (let i = 0; i < affixCount; i++) {
    const a = shuffledPool[i];
    const raw = a.min + Math.random() * (a.max - a.min);
    const scaled = a.isPercent ? Number((raw * (1 + tierIdx * 0.25) * (rMult * 0.85)).toFixed(1)) : Math.round(raw * lvScale * rMult);
    affixes.push({ stat: a.stat, value: Math.max(1, scaled), isPercent: a.isPercent });
  }

  let legendaryPower: LegendaryPower | undefined;
  let nameKo = cfg.baseNamesKo[tierIdx];
  let nameEn = cfg.baseNamesEn[tierIdx];

  if (rarity === 'legendary') {
    legendaryPower = LEGENDARY_POWERS[Math.floor(Math.random() * LEGENDARY_POWERS.length)];
    nameKo = `${legendaryPower.nameKo} (${cfg.baseNamesKo[tierIdx]})`;
    nameEn = `${legendaryPower.nameEn}`;
  } else if (rarity === 'rare') {
    nameKo = `고대의 ${nameKo}`;
    nameEn = `Ancient ${nameEn}`;
  } else if (rarity === 'magic') {
    nameKo = `마법의 ${nameKo}`;
    nameEn = `Enchanted ${nameEn}`;
  }

  const sockets = rarity === 'legendary' ? (Math.random() < 0.7 ? 2 : 1) : rarity === 'rare' ? (Math.random() < 0.5 ? 1 : 0) : 0;

  // Map authentic equipment sprite if weapon/helmet/armor
  let iconKey = cfg.iconKey;
  const heroPrefix =
    hero === 'wizard' ? 'WizardUI' : hero === 'brawler' ? 'FighterUI' : hero === 'hunter' ? 'HunterUI' : 'BarbarianUI';
  const idxPad = String(Math.max(1, Math.min(11, tierIdx * 2 + (rarity === 'legendary' ? 3 : 1)))).padStart(3, '0');
  if (slot === 'weapon') iconKey = `${heroPrefix}_Weapon${idxPad}`;
  else if (slot === 'helmet') iconKey = `${heroPrefix}_Helmet${idxPad}`;
  else if (slot === 'armor') iconKey = `${heroPrefix}_Body${idxPad}`;

  uidCounter += 1;
  return {
    uid: `eq_${Date.now().toString(36)}_${uidCounter}`,
    baseId: `${slot}_${tierIdx}`,
    slot,
    rarity,
    level: itemLevel,
    enhanceLevel: 0,
    nameKo,
    nameEn,
    iconKey,
    baseStat: {
      stat: cfg.primaryStat,
      value: baseVal,
      isPercent: cfg.primaryStat === 'attackSpeed' || cfg.primaryStat === 'moveSpeed' || cfg.primaryStat === 'critChance',
    },
    affixes,
    sockets,
    socketedRunes: [],
    legendaryPower,
    sellValue: Math.round((18 + itemLevel * 12) * rMult * (1 + sockets * 0.25)),
  };
}

export function createStarterWeapon(): EquipItem {
  return {
    uid: 'eq_starter_axe',
    baseId: 'weapon_0',
    slot: 'weapon',
    rarity: 'magic',
    level: 1,
    enhanceLevel: 0,
    nameKo: '수습생의 철제 도끼',
    nameEn: 'Initiate Iron Axe',
    iconKey: 'BarbarianUI_Weapon001',
    baseStat: { stat: 'attackPower', value: 14 },
    affixes: [
      { stat: 'critChance', value: 2.5, isPercent: true },
      { stat: 'maxHp', value: 25 },
    ],
    sockets: 1,
    socketedRunes: [],
    sellValue: 25,
  };
}
