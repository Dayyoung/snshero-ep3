import type { DiaItemStats } from './diaItemsData';

/* ============================================================================
 * 1. ALL 21 DIABLO II POTIONS (Healing T1-T5, Mana T1-T5, Rejuv 1-2, Utility 3, Throwing 6)
 * ========================================================================== */

export type DiaPotionKind =
  | 'healing'
  | 'mana'
  | 'rejuv'
  | 'utility'
  | 'throwing_fire'
  | 'throwing_gas';

export interface DiaD2PotionDef {
  id: string;
  code: string;
  kind: DiaPotionKind;
  tier: number;
  nameKo: string;
  nameEn: string;
  iconUrl: string;
  hpRestoreFlat?: number;
  hpRestorePct?: number;
  mpRestoreFlat?: number;
  mpRestorePct?: number;
  instant?: boolean;
  buffType?: 'stamina' | 'antidote' | 'thawing';
  buffResBonus?: number;
  buffDurationSec?: number;
  throwDmgMin?: number;
  throwDmgMax?: number;
  reqLevel: number;
  buyGold: number;
  cubeNextId?: string;
  descKo: string;
  descEn: string;
}

export const DIA_D2_POTIONS: DiaD2PotionDef[] = [
  // Healing Potions (T1 - T5: Authentic D2R 1x base values; scaled 1x/1.5x/2x by class in useDiaPotion!)
  {
    id: 'hp1',
    code: 'hp1',
    kind: 'healing',
    tier: 1,
    nameKo: '최하급 치유 물약',
    nameEn: 'Minor Healing Potion',
    iconUrl: '/dia-assets/items/pot_heal_1.png',
    hpRestoreFlat: 30,
    reqLevel: 1,
    buyGold: 30,
    cubeNextId: 'hp2',
    descKo: '생명력 +30~60 회복 (직업별 1~2배 · 활력 비례 2배 크리티컬 치유)',
    descEn: 'Restores 30–60 Life by class (1x/1.5x/2x · VIT scales 2x crit heal)',
  },
  {
    id: 'hp2',
    code: 'hp2',
    kind: 'healing',
    tier: 2,
    nameKo: '하급 치유 물약',
    nameEn: 'Light Healing Potion',
    iconUrl: '/dia-assets/items/pot_heal_2.png',
    hpRestoreFlat: 60,
    reqLevel: 3,
    buyGold: 75,
    cubeNextId: 'hp3',
    descKo: '생명력 +60~120 회복 (직업별 1~2배)',
    descEn: 'Restores 60–120 Life by class (1x/1.5x/2x)',
  },
  {
    id: 'hp3',
    code: 'hp3',
    kind: 'healing',
    tier: 3,
    nameKo: '치유 물약',
    nameEn: 'Healing Potion',
    iconUrl: '/dia-assets/items/pot_heal_3.png',
    hpRestoreFlat: 100,
    reqLevel: 8,
    buyGold: 150,
    cubeNextId: 'hp4',
    descKo: '생명력 +100~200 회복 (3개 + 마나 물약 3개 + 최하급 보석 = 활력 물약)',
    descEn: 'Restores 100–200 Life by class (3 HP + 3 MP + Chipped Gem = Rejuv)',
  },
  {
    id: 'hp4',
    code: 'hp4',
    kind: 'healing',
    tier: 4,
    nameKo: '상급 치유 물약',
    nameEn: 'Greater Healing Potion',
    iconUrl: '/dia-assets/items/pot_heal_4.png',
    hpRestoreFlat: 180,
    reqLevel: 15,
    buyGold: 300,
    cubeNextId: 'hp5',
    descKo: '생명력 +180~360 회복 (직업별 1~2배)',
    descEn: 'Restores 180–360 Life by class (1x/1.5x/2x)',
  },
  {
    id: 'hp5',
    code: 'hp5',
    kind: 'healing',
    tier: 5,
    nameKo: '최상급 치유 물약',
    nameEn: 'Super Healing Potion',
    iconUrl: '/dia-assets/items/pot_heal_5.png',
    hpRestoreFlat: 320,
    reqLevel: 24,
    buyGold: 550,
    descKo: '생명력 +320~640 대량 회복 (야만용사 2배 · 성기사/아마존/암살자 1.5배)',
    descEn: 'Restores 320–640 Life by class (Barb 2x, Pal/Ama/Sin 1.5x)',
  },
  // Mana Potions (T1 - T5: Authentic D2R 1x base values; scaled 1x/1.5x/2x by class in useDiaPotion!)
  {
    id: 'mp1',
    code: 'mp1',
    kind: 'mana',
    tier: 1,
    nameKo: '최하급 마나 물약',
    nameEn: 'Minor Mana Potion',
    iconUrl: '/dia-assets/items/pot_mana_1.png',
    mpRestoreFlat: 20,
    reqLevel: 1,
    buyGold: 40,
    cubeNextId: 'mp2',
    descKo: '마나 +20~40 회복 (직업별 1~2배 · 에너지 비례 2배 크리티컬 회복)',
    descEn: 'Restores 20–40 Mana by class (1x/1.5x/2x · ENE scales 2x crit)',
  },
  {
    id: 'mp2',
    code: 'mp2',
    kind: 'mana',
    tier: 2,
    nameKo: '하급 마나 물약',
    nameEn: 'Light Mana Potion',
    iconUrl: '/dia-assets/items/pot_mana_2.png',
    mpRestoreFlat: 40,
    reqLevel: 3,
    buyGold: 90,
    cubeNextId: 'mp3',
    descKo: '마나 +40~80 회복 (직업별 1~2배)',
    descEn: 'Restores 40–80 Mana by class (1x/1.5x/2x)',
  },
  {
    id: 'mp3',
    code: 'mp3',
    kind: 'mana',
    tier: 3,
    nameKo: '마나 물약',
    nameEn: 'Mana Potion',
    iconUrl: '/dia-assets/items/pot_mana_3.png',
    mpRestoreFlat: 80,
    reqLevel: 8,
    buyGold: 180,
    cubeNextId: 'mp4',
    descKo: '마나 +80~160 회복 (직업별 1~2배)',
    descEn: 'Restores 80–160 Mana by class (1x/1.5x/2x)',
  },
  {
    id: 'mp4',
    code: 'mp4',
    kind: 'mana',
    tier: 4,
    nameKo: '상급 마나 물약',
    nameEn: 'Greater Mana Potion',
    iconUrl: '/dia-assets/items/pot_mana_4.png',
    mpRestoreFlat: 150,
    reqLevel: 15,
    buyGold: 360,
    cubeNextId: 'mp5',
    descKo: '마나 +150~300 회복 (직업별 1~2배)',
    descEn: 'Restores 150–300 Mana by class (1x/1.5x/2x)',
  },
  {
    id: 'mp5',
    code: 'mp5',
    kind: 'mana',
    tier: 5,
    nameKo: '최상급 마나 물약',
    nameEn: 'Super Mana Potion',
    iconUrl: '/dia-assets/items/pot_mana_5.png',
    mpRestoreFlat: 250,
    reqLevel: 24,
    buyGold: 650,
    descKo: '마나 +250~500 대량 회복 (원소/강령/드루 2배 · 성기사/아마존/암살자 1.5배)',
    descEn: 'Restores 250–500 Mana by class (Sorc/Nec/Dru 2x, Pal/Ama/Sin 1.5x)',
  },
  // Rejuvenation Potions (Drop & Horadric Cube Only!)
  {
    id: 'rvs',
    code: 'rvs',
    kind: 'rejuv',
    tier: 3,
    nameKo: '활력 물약',
    nameEn: 'Rejuvenation Potion',
    iconUrl: '/dia-assets/items/pot_rejuv_1.png',
    hpRestorePct: 35,
    mpRestorePct: 35,
    instant: true,
    reqLevel: 1,
    buyGold: 0,
    cubeNextId: 'rvl',
    descKo: '생명력 35% 및 마나 35% 즉시 회복 (3개 큐브 조합 → 온전한 활력 물약)',
    descEn: 'Instantly restores 35% Max Life & 35% Max Mana (Cube 3x -> Full Rejuvenation)',
  },
  {
    id: 'rvl',
    code: 'rvl',
    kind: 'rejuv',
    tier: 5,
    nameKo: '온전한 활력 물약',
    nameEn: 'Full Rejuvenation Potion',
    iconUrl: '/dia-assets/items/pot_rejuv_2.png',
    hpRestorePct: 100,
    mpRestorePct: 100,
    instant: true,
    reqLevel: 1,
    buyGold: 0,
    descKo: '생명력 100% 및 마나 100% 즉시 완전 회복',
    descEn: 'Instantly restores 100% Max Life & 100% Max Mana',
  },
  // Utility Potions
  {
    id: 'vps',
    code: 'vps',
    kind: 'utility',
    tier: 2,
    nameKo: '스태미나 물약',
    nameEn: 'Stamina Potion',
    iconUrl: '/dia-assets/items/pot_stamina.png',
    hpRestoreFlat: 30,
    buffType: 'stamina',
    buffDurationSec: 30,
    reqLevel: 1,
    buyGold: 50,
    descKo: '스태미나 100% 회복 및 30초간 무한 스태미나 버프 (누적 중첩 가능)',
    descEn: 'Restores 100% Stamina & grants 30s infinite stamina buff (duration stacks)',
  },
  {
    id: 'yps',
    code: 'yps',
    kind: 'utility',
    tier: 2,
    nameKo: '해독 물약',
    nameEn: 'Antidote Potion',
    iconUrl: '/dia-assets/items/pot_antidote.png',
    hpRestoreFlat: 25,
    buffType: 'antidote',
    buffResBonus: 50,
    buffDurationSec: 30,
    reqLevel: 1,
    buyGold: 65,
    descKo: '중독 즉시 해제 및 30초간 독 저항 +50% (최대 독 저항 +10%)',
    descEn: 'Cures Poison immediately & grants +50% Poison Resist (+10% Max) for 30s',
  },
  {
    id: 'wms',
    code: 'wms',
    kind: 'utility',
    tier: 2,
    nameKo: '해빙 물약',
    nameEn: 'Thawing Potion',
    iconUrl: '/dia-assets/items/pot_thawing.png',
    hpRestoreFlat: 25,
    buffType: 'thawing',
    buffResBonus: 50,
    buffDurationSec: 30,
    reqLevel: 1,
    buyGold: 65,
    descKo: '결빙/냉기 감속 즉시 해제 및 30초간 냉기 저항 +50% (최대 냉기 저항 +10%)',
    descEn: 'Removes Freeze/Chill & grants +50% Cold Resist (+10% Max) for 30s',
  },
  // Throwing Fire Potions (3)
  {
    id: 'opl',
    code: 'opl',
    kind: 'throwing_fire',
    tier: 1,
    nameKo: '전격 물약',
    nameEn: 'Fulminating Potion',
    iconUrl: '/dia-assets/items/pot_oil_1.png',
    throwDmgMin: 10,
    throwDmgMax: 30,
    reqLevel: 1,
    buyGold: 80,
    descKo: '투척 시 화염 폭발 피해 10~30',
    descEn: 'Thrown fire bomb dealing 10-30 Fire explosion damage',
  },
  {
    id: 'opm',
    code: 'opm',
    kind: 'throwing_fire',
    tier: 2,
    nameKo: '폭발 물약',
    nameEn: 'Exploding Potion',
    iconUrl: '/dia-assets/items/pot_oil_2.png',
    throwDmgMin: 32,
    throwDmgMax: 72,
    reqLevel: 12,
    buyGold: 180,
    descKo: '투척 시 화염 폭발 피해 32~72',
    descEn: 'Thrown fire bomb dealing 32-72 Fire explosion damage',
  },
  {
    id: 'ops',
    code: 'ops',
    kind: 'throwing_fire',
    tier: 3,
    nameKo: '기름 물약',
    nameEn: 'Oil Potion',
    iconUrl: '/dia-assets/items/pot_oil_3.png',
    throwDmgMin: 72,
    throwDmgMax: 148,
    reqLevel: 20,
    buyGold: 320,
    descKo: '투척 시 화염 폭발 및 화상 지대 피해 72~148',
    descEn: 'Thrown oil bomb dealing 72-148 Fire explosion & burn damage',
  },
  // Throwing Gas Potions (3)
  {
    id: 'gpl',
    code: 'gpl',
    kind: 'throwing_gas',
    tier: 1,
    nameKo: '교살 가스 물약',
    nameEn: 'Strangling Gas Potion',
    iconUrl: '/dia-assets/items/pot_gas_1.png',
    throwDmgMin: 24,
    throwDmgMax: 36,
    reqLevel: 6,
    buyGold: 95,
    descKo: '투척 시 독구름 생성 (독 피해 24~36)',
    descEn: 'Creates a poison cloud dealing 24-36 Poison damage',
  },
  {
    id: 'gpm',
    code: 'gpm',
    kind: 'throwing_gas',
    tier: 2,
    nameKo: '질식 가스 물약',
    nameEn: 'Choking Gas Potion',
    iconUrl: '/dia-assets/items/pot_gas_2.png',
    throwDmgMin: 72,
    throwDmgMax: 96,
    reqLevel: 16,
    buyGold: 210,
    descKo: '투척 시 맹독 구름 생성 (독 피해 72~96)',
    descEn: 'Creates a dense poison cloud dealing 72-96 Poison damage',
  },
  {
    id: 'gps',
    code: 'gps',
    kind: 'throwing_gas',
    tier: 3,
    nameKo: '산패 가스 물약',
    nameEn: 'Rancid Gas Potion',
    iconUrl: '/dia-assets/items/pot_gas_3.png',
    throwDmgMin: 132,
    throwDmgMax: 192,
    reqLevel: 24,
    buyGold: 380,
    descKo: '투척 시 치명적 산패 독구름 생성 (독 피해 132~192)',
    descEn: 'Creates a lethal poison cloud dealing 132-192 Poison damage',
  },
];

export const DIA_D2_POTION_MAP: Record<string, DiaD2PotionDef> = Object.fromEntries(
  DIA_D2_POTIONS.map((p) => [p.id, p]),
);

/* ============================================================================
 * 2. ALL 35 DIABLO II GEMS & SKULLS (7 Types x 5 Grades, Weapon vs Armor/Helm vs Shield)
 * ========================================================================== */

export type DiaGemFamily =
  | 'amethyst'
  | 'sapphire'
  | 'emerald'
  | 'ruby'
  | 'diamond'
  | 'topaz'
  | 'skull';

export type DiaGemGrade = 1 | 2 | 3 | 4 | 5;

export interface DiaD2GemDef {
  id: string;
  family: DiaGemFamily;
  grade: DiaGemGrade;
  nameKo: string;
  nameEn: string;
  iconUrl: string;
  reqLevel: number;
  dropWeightInGrade: number; // Out of 20: 3 for each gem (15%), 2 for skull (10%)
  cubeNextId?: string;
  weaponStats: DiaItemStats;
  armorHelmStats: DiaItemStats;
  shieldStats: DiaItemStats;
  weaponDescKo: string;
  armorDescKo: string;
  shieldDescKo: string;
}

const GEM_GRADE_META: Record<
  DiaGemGrade,
  { prefixKo: string; prefixEn: string; reqLv: number }
> = {
  1: { prefixKo: '최하급', prefixEn: 'Chipped', reqLv: 1 },
  2: { prefixKo: '하급', prefixEn: 'Flawed', reqLv: 5 },
  3: { prefixKo: '', prefixEn: '', reqLv: 12 },
  4: { prefixKo: '상급', prefixEn: 'Flawless', reqLv: 15 },
  5: { prefixKo: '최상급', prefixEn: 'Perfect', reqLv: 18 },
};

const GEM_FAMILY_META: Record<
  DiaGemFamily,
  {
    ko: string;
    en: string;
    weight: number;
    arVals: [number, number, number, number, number];
    strVals?: [number, number, number, number, number];
    defVals?: [number, number, number, number, number];
  }
> = {
  amethyst: { ko: '자수정', en: 'Amethyst', weight: 3, arVals: [40, 60, 80, 100, 150], strVals: [3, 4, 6, 8, 10], defVals: [8, 12, 18, 24, 30] },
  sapphire: { ko: '사파이어', en: 'Sapphire', weight: 3, arVals: [2, 4, 7, 11, 16] },
  emerald: { ko: '에메랄드', en: 'Emerald', weight: 3, arVals: [4, 7, 12, 18, 28] },
  ruby: { ko: '루비', en: 'Ruby', weight: 3, arVals: [4, 6, 9, 13, 18] },
  diamond: { ko: '다이아몬드', en: 'Diamond', weight: 3, arVals: [20, 40, 60, 80, 100] },
  topaz: { ko: '토파즈', en: 'Topaz', weight: 3, arVals: [5, 8, 12, 18, 25] },
  skull: { ko: '해골', en: 'Skull', weight: 2, arVals: [2, 2, 3, 3, 4] },
};

function buildAll35Gems(): DiaD2GemDef[] {
  const list: DiaD2GemDef[] = [];
  const families: DiaGemFamily[] = [
    'amethyst',
    'sapphire',
    'emerald',
    'ruby',
    'diamond',
    'topaz',
    'skull',
  ];
  const grades: DiaGemGrade[] = [1, 2, 3, 4, 5];

  for (const fam of families) {
    const fm = GEM_FAMILY_META[fam];
    for (const g of grades) {
      const idx = g - 1;
      const gm = GEM_GRADE_META[g];
      const id = `gem_${fam}_${g}`;
      const cubeNextId = g < 5 ? `gem_${fam}_${g + 1}` : undefined;
      const nameKo = gm.prefixKo ? `${gm.prefixKo} ${fm.ko}` : fm.ko;
      const nameEn = gm.prefixEn ? `${gm.prefixEn} ${fm.en}` : fm.en;
      const iconUrl = `/dia-assets/items/gem_${fam}_${g}.png`;

      let weaponStats: DiaItemStats = {};
      let armorHelmStats: DiaItemStats = {};
      let shieldStats: DiaItemStats = {};
      let weaponDescKo = '';
      let armorDescKo = '';
      let shieldDescKo = '';

      if (fam === 'amethyst') {
        const ar = [40, 60, 80, 100, 150][idx];
        const str = [3, 4, 6, 8, 10][idx];
        const def = [8, 12, 18, 24, 30][idx];
        weaponStats = { ar };
        armorHelmStats = { str };
        shieldStats = { def };
        weaponDescKo = `명중률 +${ar}`;
        armorDescKo = `힘 +${str}`;
        shieldDescKo = `방어력 +${def}`;
      } else if (fam === 'sapphire') {
        const wAtk = [3, 5, 9, 13, 18][idx];
        const mp = [10, 17, 24, 31, 38][idx];
        const cRes = [12, 16, 22, 28, 40][idx];
        weaponStats = { atk: wAtk };
        armorHelmStats = { mp };
        shieldStats = { coldRes: cRes };
        weaponDescKo = `냉기 공격력 +${wAtk}`;
        armorDescKo = `최대 마나 +${mp}`;
        shieldDescKo = `냉기 저항 +${cRes}%`;
      } else if (fam === 'emerald') {
        const wAtk = [5, 9, 16, 24, 35][idx];
        const dex = [3, 4, 6, 8, 10][idx];
        const pRes = [12, 16, 22, 28, 40][idx];
        weaponStats = { atk: wAtk, rangedAtk: wAtk };
        armorHelmStats = { dex };
        shieldStats = { poisonRes: pRes };
        weaponDescKo = `독 공격력 +${wAtk}`;
        armorDescKo = `민첩 +${dex}`;
        shieldDescKo = `독 저항 +${pRes}%`;
      } else if (fam === 'ruby') {
        const wAtk = [4, 7, 11, 16, 22][idx];
        const hp = [10, 17, 24, 31, 38][idx];
        const fRes = [12, 16, 22, 28, 40][idx];
        weaponStats = { atk: wAtk };
        armorHelmStats = { hp };
        shieldStats = { fireRes: fRes };
        weaponDescKo = `화염 공격력 +${wAtk}`;
        armorDescKo = `최대 생명력 +${hp}`;
        shieldDescKo = `화염 저항 +${fRes}%`;
      } else if (fam === 'diamond') {
        const ed = [14, 19, 26, 34, 44][idx];
        const ar = [20, 40, 60, 80, 100][idx];
        const allRes = [6, 8, 11, 14, 19][idx];
        weaponStats = { edPct: ed };
        armorHelmStats = { ar };
        shieldStats = { allRes };
        weaponDescKo = `언데드 피해 +${ed}%`;
        armorDescKo = `명중률 +${ar}`;
        shieldDescKo = `모든 저항 +${allRes}%`;
      } else if (fam === 'topaz') {
        const wAtk = [5, 8, 13, 19, 26][idx];
        const mf = [9, 13, 16, 20, 24][idx];
        const lRes = [12, 16, 22, 28, 40][idx];
        weaponStats = { atk: wAtk };
        armorHelmStats = { mfPct: mf };
        shieldStats = { lightRes: lRes };
        weaponDescKo = `번개 공격력 +${wAtk}`;
        armorDescKo = `매직 아이템 발견 확률 +${mf}%`;
        shieldDescKo = `번개 저항 +${lRes}%`;
      } else {
        // Skull
        const ll = [2, 2, 3, 3, 4][idx];
        const ml = [1, 2, 2, 3, 3][idx];
        const hpReg = [8, 12, 16, 20, 26][idx];
        const def = [6, 10, 14, 18, 24][idx];
        weaponStats = { lifeStealPct: ll, manaStealPct: ml };
        armorHelmStats = { hp: hpReg, mp: hpReg };
        shieldStats = { def };
        weaponDescKo = `생명력 흡수 ${ll}% · 마나 흡수 ${ml}%`;
        armorDescKo = `생명력·마나 회복 +${hpReg}`;
        shieldDescKo = `공격자 반사 · 방어 +${def}`;
      }

      list.push({
        id,
        family: fam,
        grade: g,
        nameKo,
        nameEn,
        iconUrl,
        reqLevel: gm.reqLv,
        dropWeightInGrade: fm.weight,
        cubeNextId,
        weaponStats,
        armorHelmStats,
        shieldStats,
        weaponDescKo,
        armorDescKo,
        shieldDescKo,
      });
    }
  }
  return list;
}

export const DIA_D2_GEMS: DiaD2GemDef[] = buildAll35Gems();
export const DIA_D2_GEM_MAP: Record<string, DiaD2GemDef> = Object.fromEntries(
  DIA_D2_GEMS.map((g) => [g.id, g]),
);

/* ============================================================================
 * 3. ALL 33 DIABLO II RUNES (#1 El .. #33 Zod) & EXACT RUNES 1..17 CASCADE
 * ========================================================================== */

export interface DiaD2RuneDef {
  num: number; // 1 .. 33
  id: string; // 'r01' .. 'r33'
  key: string; // 'El' .. 'Zod'
  nameKo: string; // '엘 룬' .. '조드 룬'
  shortKo: string; // '엘' .. '조드'
  nameEn: string; // 'El Rune' .. 'Zod Rune'
  reqLevel: number;
  iconUrl: string;
  weaponStats: DiaItemStats;
  armorHelmStats: DiaItemStats;
  shieldStats: DiaItemStats;
  weaponDescKo: string;
  armorDescKo: string;
  shieldDescKo: string;
  cubeUpgrade?: {
    runeCount: 2 | 3;
    gemId?: string;
    nextRuneId: string;
  };
  r17DropPct: number; // Exact Patch 1.13c+ / D2R conditional probability inside Runes 17 (%)
}

export const DIA_D2_RUNES: DiaD2RuneDef[] = [
  {
    num: 1,
    id: 'r01',
    key: 'El',
    shortKo: '엘',
    nameKo: '엘 룬',
    nameEn: 'El Rune',
    reqLevel: 11,
    iconUrl: '/dia-assets/items/rune_01.png',
    weaponStats: { ar: 50 },
    armorHelmStats: { def: 15 },
    shieldStats: { def: 15 },
    weaponDescKo: '명중률 +50, 시야 +1',
    armorDescKo: '방어력 +15, 시야 +1',
    shieldDescKo: '방어력 +15, 시야 +1',
    cubeUpgrade: { runeCount: 3, nextRuneId: 'r02' },
    r17DropPct: 2.0258,
  },
  {
    num: 2,
    id: 'r02',
    key: 'Eld',
    shortKo: '엘드',
    nameKo: '엘드 룬',
    nameEn: 'Eld Rune',
    reqLevel: 11,
    iconUrl: '/dia-assets/items/rune_02.png',
    weaponStats: { edPct: 25, ar: 50 },
    armorHelmStats: { hp: 12 },
    shieldStats: { blockPct: 7 },
    weaponDescKo: '언데드 피해 +75%, 명중률 +50',
    armorDescKo: '스태미나 소모 15% 감소',
    shieldDescKo: '막기 확률 +7%',
    cubeUpgrade: { runeCount: 3, nextRuneId: 'r03' },
    r17DropPct: 1.3505,
  },
  {
    num: 3,
    id: 'r03',
    key: 'Tir',
    shortKo: '티르',
    nameKo: '티르 룬',
    nameEn: 'Tir Rune',
    reqLevel: 13,
    iconUrl: '/dia-assets/items/rune_03.png',
    weaponStats: { maek: 2 },
    armorHelmStats: { maek: 2 },
    shieldStats: { maek: 2 },
    weaponDescKo: '적 처치 시 마나 +2',
    armorDescKo: '적 처치 시 마나 +2',
    shieldDescKo: '적 처치 시 마나 +2',
    cubeUpgrade: { runeCount: 3, nextRuneId: 'r04' },
    r17DropPct: 5.0644,
  },
  {
    num: 4,
    id: 'r04',
    key: 'Nef',
    shortKo: '네프',
    nameKo: '네프 룬',
    nameEn: 'Nef Rune',
    reqLevel: 13,
    iconUrl: '/dia-assets/items/rune_04.png',
    weaponStats: { atk: 6 },
    armorHelmStats: { def: 30 },
    shieldStats: { def: 30 },
    weaponDescKo: '밀쳐내기 (Knockback)',
    armorDescKo: '원거리 공격 방어력 +30',
    shieldDescKo: '원거리 공격 방어력 +30',
    cubeUpgrade: { runeCount: 3, nextRuneId: 'r05' },
    r17DropPct: 3.3763,
  },
  {
    num: 5,
    id: 'r05',
    key: 'Eth',
    shortKo: '에드',
    nameKo: '에드 룬',
    nameEn: 'Eth Rune',
    reqLevel: 15,
    iconUrl: '/dia-assets/items/rune_05.png',
    weaponStats: { ar: 75 },
    armorHelmStats: { mp: 18 },
    shieldStats: { mp: 18 },
    weaponDescKo: '대상 방어력 -25%',
    armorDescKo: '마나 재생 +15%',
    shieldDescKo: '마나 재생 +15%',
    cubeUpgrade: { runeCount: 3, nextRuneId: 'r06' },
    r17DropPct: 7.0902,
  },
  {
    num: 6,
    id: 'r06',
    key: 'Ith',
    shortKo: '아이드',
    nameKo: '아이드 룬',
    nameEn: 'Ith Rune',
    reqLevel: 15,
    iconUrl: '/dia-assets/items/rune_06.png',
    weaponStats: { atk: 9 },
    armorHelmStats: { mp: 20 },
    shieldStats: { mp: 20 },
    weaponDescKo: '최대 피해 +9',
    armorDescKo: '받는 피해의 15%만큼 마나 회복',
    shieldDescKo: '받는 피해의 15%만큼 마나 회복',
    cubeUpgrade: { runeCount: 3, nextRuneId: 'r07' },
    r17DropPct: 4.7268,
  },
  {
    num: 7,
    id: 'r07',
    key: 'Tal',
    shortKo: '탈',
    nameKo: '탈 룬',
    nameEn: 'Tal Rune',
    reqLevel: 17,
    iconUrl: '/dia-assets/items/rune_07.png',
    weaponStats: { atk: 18 },
    armorHelmStats: { poisonRes: 30 },
    shieldStats: { poisonRes: 35 },
    weaponDescKo: '독 피해 +75 (5초)',
    armorDescKo: '독 저항 +30%',
    shieldDescKo: '독 저항 +35%',
    cubeUpgrade: { runeCount: 3, nextRuneId: 'r08' },
    r17DropPct: 10.1289,
  },
  {
    num: 8,
    id: 'r08',
    key: 'Ral',
    shortKo: '랄',
    nameKo: '랄 룬',
    nameEn: 'Ral Rune',
    reqLevel: 19,
    iconUrl: '/dia-assets/items/rune_08.png',
    weaponStats: { atk: 17 },
    armorHelmStats: { fireRes: 30 },
    shieldStats: { fireRes: 35 },
    weaponDescKo: '화염 피해 5~30 추가',
    armorDescKo: '화염 저항 +30%',
    shieldDescKo: '화염 저항 +35%',
    cubeUpgrade: { runeCount: 3, nextRuneId: 'r09' },
    r17DropPct: 6.7526,
  },
  {
    num: 9,
    id: 'r09',
    key: 'Ort',
    shortKo: '오르트',
    nameKo: '오르트 룬',
    nameEn: 'Ort Rune',
    reqLevel: 21,
    iconUrl: '/dia-assets/items/rune_09.png',
    weaponStats: { atk: 25 },
    armorHelmStats: { lightRes: 30 },
    shieldStats: { lightRes: 35 },
    weaponDescKo: '번개 피해 1~50 추가',
    armorDescKo: '번개 저항 +30%',
    shieldDescKo: '번개 저항 +35%',
    cubeUpgrade: { runeCount: 3, nextRuneId: 'r10' },
    r17DropPct: 10.1289,
  },
  {
    num: 10,
    id: 'r10',
    key: 'Thul',
    shortKo: '주울',
    nameKo: '주울 룬',
    nameEn: 'Thul Rune',
    reqLevel: 23,
    iconUrl: '/dia-assets/items/rune_10.png',
    weaponStats: { atk: 12 },
    armorHelmStats: { coldRes: 30 },
    shieldStats: { coldRes: 35 },
    weaponDescKo: '냉기 피해 3~14 추가',
    armorDescKo: '냉기 저항 +30%',
    shieldDescKo: '냉기 저항 +35%',
    cubeUpgrade: { runeCount: 3, gemId: 'gem_topaz_1', nextRuneId: 'r11' },
    r17DropPct: 6.7526,
  },
  {
    num: 11,
    id: 'r11',
    key: 'Amn',
    shortKo: '앰',
    nameKo: '앰 룬',
    nameEn: 'Amn Rune',
    reqLevel: 25,
    iconUrl: '/dia-assets/items/rune_11.png',
    weaponStats: { lifeStealPct: 7 },
    armorHelmStats: { def: 14 },
    shieldStats: { def: 14 },
    weaponDescKo: '적중당 생명력 7% 훔침',
    armorDescKo: '공격자가 피해를 14 받음',
    shieldDescKo: '공격자가 피해를 14 받음',
    cubeUpgrade: { runeCount: 3, gemId: 'gem_amethyst_1', nextRuneId: 'r12' },
    r17DropPct: 8.8878,
  },
  {
    num: 12,
    id: 'r12',
    key: 'Sol',
    shortKo: '솔',
    nameKo: '솔 룬',
    nameEn: 'Sol Rune',
    reqLevel: 27,
    iconUrl: '/dia-assets/items/rune_12.png',
    weaponStats: { atk: 9 },
    armorHelmStats: { drPct: 4 },
    shieldStats: { drPct: 4 },
    weaponDescKo: '최소 피해 +9',
    armorDescKo: '피해 7 감소',
    shieldDescKo: '피해 7 감소',
    cubeUpgrade: { runeCount: 3, gemId: 'gem_sapphire_1', nextRuneId: 'r13' },
    r17DropPct: 5.9252,
  },
  {
    num: 13,
    id: 'r13',
    key: 'Shael',
    shortKo: '샤엘',
    nameKo: '샤엘 룬',
    nameEn: 'Shael Rune',
    reqLevel: 29,
    iconUrl: '/dia-assets/items/rune_13.png',
    weaponStats: { iasPct: 20 },
    armorHelmStats: { fhrPct: 20 },
    shieldStats: { blockPct: 10 },
    weaponDescKo: '공격 속도 +20%',
    armorDescKo: '타격 회복 속도 +20%',
    shieldDescKo: '막기 속도 +20%',
    cubeUpgrade: { runeCount: 3, gemId: 'gem_ruby_1', nextRuneId: 'r14' },
    r17DropPct: 5.9252,
  },
  {
    num: 14,
    id: 'r14',
    key: 'Dol',
    shortKo: '돌',
    nameKo: '돌 룬',
    nameEn: 'Dol Rune',
    reqLevel: 31,
    iconUrl: '/dia-assets/items/rune_14.png',
    weaponStats: { atk: 8 },
    armorHelmStats: { hp: 21 },
    shieldStats: { hp: 21 },
    weaponDescKo: '적중 시 괴물 도주 25%',
    armorDescKo: '생명력 회복 +7',
    shieldDescKo: '생명력 회복 +7',
    cubeUpgrade: { runeCount: 3, gemId: 'gem_emerald_1', nextRuneId: 'r15' },
    r17DropPct: 3.9501,
  },
  {
    num: 15,
    id: 'r15',
    key: 'Hel',
    shortKo: '헬',
    nameKo: '헬 룬',
    nameEn: 'Hel Rune',
    reqLevel: 0,
    iconUrl: '/dia-assets/items/rune_15.png',
    weaponStats: { reqPct: -20 },
    armorHelmStats: { reqPct: -15 },
    shieldStats: { reqPct: -15 },
    weaponDescKo: '착용 요구치 -20% (큐브로 소켓 내용물 제거 가능)',
    armorDescKo: '착용 요구치 -15%',
    shieldDescKo: '착용 요구치 -15%',
    cubeUpgrade: { runeCount: 3, gemId: 'gem_diamond_1', nextRuneId: 'r16' },
    r17DropPct: 3.2918,
  },
  {
    num: 16,
    id: 'r16',
    key: 'Io',
    shortKo: '이오',
    nameKo: '이오 룬',
    nameEn: 'Io Rune',
    reqLevel: 35,
    iconUrl: '/dia-assets/items/rune_16.png',
    weaponStats: { vit: 10 },
    armorHelmStats: { vit: 10 },
    shieldStats: { vit: 10 },
    weaponDescKo: '활력 +10',
    armorDescKo: '활력 +10',
    shieldDescKo: '활력 +10',
    cubeUpgrade: { runeCount: 3, gemId: 'gem_topaz_2', nextRuneId: 'r17' },
    r17DropPct: 2.1945,
  },
  {
    num: 17,
    id: 'r17',
    key: 'Lum',
    shortKo: '룸',
    nameKo: '룸 룬',
    nameEn: 'Lum Rune',
    reqLevel: 37,
    iconUrl: '/dia-assets/items/rune_17.png',
    weaponStats: { ene: 10 },
    armorHelmStats: { ene: 10 },
    shieldStats: { ene: 10 },
    weaponDescKo: '마력 +10',
    armorDescKo: '마력 +10',
    shieldDescKo: '마력 +10',
    cubeUpgrade: { runeCount: 3, gemId: 'gem_amethyst_2', nextRuneId: 'r18' },
    r17DropPct: 1.8288,
  },
  {
    num: 18,
    id: 'r18',
    key: 'Ko',
    shortKo: '코',
    nameKo: '코 룬',
    nameEn: 'Ko Rune',
    reqLevel: 39,
    iconUrl: '/dia-assets/items/rune_18.png',
    weaponStats: { dex: 10 },
    armorHelmStats: { dex: 10 },
    shieldStats: { dex: 10 },
    weaponDescKo: '민첩 +10',
    armorDescKo: '민첩 +10',
    shieldDescKo: '민첩 +10',
    cubeUpgrade: { runeCount: 3, gemId: 'gem_sapphire_2', nextRuneId: 'r19' },
    r17DropPct: 1.2192,
  },
  {
    num: 19,
    id: 'r19',
    key: 'Fal',
    shortKo: '팔',
    nameKo: '팔 룬',
    nameEn: 'Fal Rune',
    reqLevel: 41,
    iconUrl: '/dia-assets/items/rune_19.png',
    weaponStats: { str: 10 },
    armorHelmStats: { str: 10 },
    shieldStats: { str: 10 },
    weaponDescKo: '힘 +10',
    armorDescKo: '힘 +10',
    shieldDescKo: '힘 +10',
    cubeUpgrade: { runeCount: 3, gemId: 'gem_ruby_2', nextRuneId: 'r20' },
    r17DropPct: 0.9271,
  },
  {
    num: 20,
    id: 'r20',
    key: 'Lem',
    shortKo: '렘',
    nameKo: '렘 룬',
    nameEn: 'Lem Rune',
    reqLevel: 43,
    iconUrl: '/dia-assets/items/rune_20.png',
    weaponStats: { gfPct: 75 },
    armorHelmStats: { gfPct: 50 },
    shieldStats: { gfPct: 50 },
    weaponDescKo: '괴물에게서 얻는 금화 +75%',
    armorDescKo: '괴물에게서 얻는 금화 +50%',
    shieldDescKo: '괴물에게서 얻는 금화 +50%',
    cubeUpgrade: { runeCount: 3, gemId: 'gem_emerald_2', nextRuneId: 'r21' },
    r17DropPct: 0.6181,
  },
  {
    num: 21,
    id: 'r21',
    key: 'Pul',
    shortKo: '풀',
    nameKo: '풀 룬',
    nameEn: 'Pul Rune',
    reqLevel: 45,
    iconUrl: '/dia-assets/items/rune_21.png',
    weaponStats: { edPct: 30, ar: 100 },
    armorHelmStats: { edefPct: 30 },
    shieldStats: { edefPct: 30 },
    weaponDescKo: '악마 피해 +75%, 악마 명중률 +100',
    armorDescKo: '방어력 +30%',
    shieldDescKo: '방어력 +30%',
    cubeUpgrade: { runeCount: 2, gemId: 'gem_diamond_2', nextRuneId: 'r22' },
    r17DropPct: 0.4668,
  },
  {
    num: 22,
    id: 'r22',
    key: 'Um',
    shortKo: '우움',
    nameKo: '우움 룬',
    nameEn: 'Um Rune',
    reqLevel: 47,
    iconUrl: '/dia-assets/items/rune_22.png',
    weaponStats: { owPct: 25 },
    armorHelmStats: { allRes: 15 },
    shieldStats: { allRes: 22 },
    weaponDescKo: '상처 악화 확률 25%',
    armorDescKo: '모든 저항 +15%',
    shieldDescKo: '모든 저항 +22%',
    cubeUpgrade: { runeCount: 2, gemId: 'gem_topaz_3', nextRuneId: 'r23' },
    r17DropPct: 0.3112,
  },
  {
    num: 23,
    id: 'r23',
    key: 'Mal',
    shortKo: '말',
    nameKo: '말 룬',
    nameEn: 'Mal Rune',
    reqLevel: 49,
    iconUrl: '/dia-assets/items/rune_23.png',
    weaponStats: { atk: 14 },
    armorHelmStats: { drPct: 5 },
    shieldStats: { drPct: 5 },
    weaponDescKo: '괴물 회복 저지',
    armorDescKo: '마법 피해 7 감소',
    shieldDescKo: '마법 피해 7 감소',
    cubeUpgrade: { runeCount: 2, gemId: 'gem_amethyst_3', nextRuneId: 'r24' },
    r17DropPct: 0.3159,
  },
  {
    num: 24,
    id: 'r24',
    key: 'Ist',
    shortKo: '이스트',
    nameKo: '이스트 룬',
    nameEn: 'Ist Rune',
    reqLevel: 51,
    iconUrl: '/dia-assets/items/rune_24.png',
    weaponStats: { mfPct: 30 },
    armorHelmStats: { mfPct: 25 },
    shieldStats: { mfPct: 25 },
    weaponDescKo: '매직 아이템 발견 확률 +30%',
    armorDescKo: '매직 아이템 발견 확률 +25%',
    shieldDescKo: '매직 아이템 발견 확률 +25%',
    cubeUpgrade: { runeCount: 2, gemId: 'gem_sapphire_3', nextRuneId: 'r25' },
    r17DropPct: 0.2106,
  },
  {
    num: 25,
    id: 'r25',
    key: 'Gul',
    shortKo: '굴',
    nameKo: '굴 룬',
    nameEn: 'Gul Rune',
    reqLevel: 53,
    iconUrl: '/dia-assets/items/rune_25.png',
    weaponStats: { ar: 120 },
    armorHelmStats: { maxPoisonRes: 5 },
    shieldStats: { maxPoisonRes: 5 },
    weaponDescKo: '명중률 보너스 +20%',
    armorDescKo: '최대 독 저항 +5%',
    shieldDescKo: '최대 독 저항 +5%',
    cubeUpgrade: { runeCount: 2, gemId: 'gem_ruby_3', nextRuneId: 'r26' },
    r17DropPct: 0.2221,
  },
  {
    num: 26,
    id: 'r26',
    key: 'Vex',
    shortKo: '벡스',
    nameKo: '벡스 룬',
    nameEn: 'Vex Rune',
    reqLevel: 55,
    iconUrl: '/dia-assets/items/rune_26.png',
    weaponStats: { manaStealPct: 7 },
    armorHelmStats: { maxFireRes: 5 },
    shieldStats: { maxFireRes: 5 },
    weaponDescKo: '적중당 마나 7% 훔침',
    armorDescKo: '최대 화염 저항 +5%',
    shieldDescKo: '최대 화염 저항 +5%',
    cubeUpgrade: { runeCount: 2, gemId: 'gem_emerald_3', nextRuneId: 'r27' },
    r17DropPct: 0.1481,
  },
  {
    num: 27,
    id: 'r27',
    key: 'Ohm',
    shortKo: '오움',
    nameKo: '오움 룬',
    nameEn: 'Ohm Rune',
    reqLevel: 57,
    iconUrl: '/dia-assets/items/rune_27.png',
    weaponStats: { edPct: 50 },
    armorHelmStats: { maxColdRes: 5 },
    shieldStats: { maxColdRes: 5 },
    weaponDescKo: '피해 +50%',
    armorDescKo: '최대 냉기 저항 +5%',
    shieldDescKo: '최대 냉기 저항 +5%',
    cubeUpgrade: { runeCount: 2, gemId: 'gem_diamond_3', nextRuneId: 'r28' },
    r17DropPct: 0.1558,
  },
  {
    num: 28,
    id: 'r28',
    key: 'Lo',
    shortKo: '로',
    nameKo: '로 룬',
    nameEn: 'Lo Rune',
    reqLevel: 59,
    iconUrl: '/dia-assets/items/rune_28.png',
    weaponStats: { dsPct: 20 },
    armorHelmStats: { maxLightRes: 5 },
    shieldStats: { maxLightRes: 5 },
    weaponDescKo: '치명적 공격 +20%',
    armorDescKo: '최대 번개 저항 +5%',
    shieldDescKo: '최대 번개 저항 +5%',
    cubeUpgrade: { runeCount: 2, gemId: 'gem_topaz_4', nextRuneId: 'r29' },
    r17DropPct: 0.1038,
  },
  {
    num: 29,
    id: 'r29',
    key: 'Sur',
    shortKo: '수르',
    nameKo: '수르 룬',
    nameEn: 'Sur Rune',
    reqLevel: 61,
    iconUrl: '/dia-assets/items/rune_29.png',
    weaponStats: { ar: 90 },
    armorHelmStats: { mp: 45 },
    shieldStats: { mp: 50 },
    weaponDescKo: '적중 시 대상 실명',
    armorDescKo: '최대 마나 +5%',
    shieldDescKo: '최대 마나 +50',
    cubeUpgrade: { runeCount: 2, gemId: 'gem_amethyst_4', nextRuneId: 'r30' },
    r17DropPct: 0.1017,
  },
  {
    num: 30,
    id: 'r30',
    key: 'Ber',
    shortKo: '베르',
    nameKo: '베르 룬',
    nameEn: 'Ber Rune',
    reqLevel: 63,
    iconUrl: '/dia-assets/items/rune_30.png',
    weaponStats: { cbPct: 20 },
    armorHelmStats: { drPct: 8 },
    shieldStats: { drPct: 8 },
    weaponDescKo: '강타 확률 +20% (Crushing Blow)',
    armorDescKo: '받는 물리 피해 8% 감소',
    shieldDescKo: '받는 물리 피해 8% 감소',
    cubeUpgrade: { runeCount: 2, gemId: 'gem_sapphire_4', nextRuneId: 'r31' },
    r17DropPct: 0.0678,
  },
  {
    num: 31,
    id: 'r31',
    key: 'Jah',
    shortKo: '자',
    nameKo: '자 룬',
    nameEn: 'Jah Rune',
    reqLevel: 65,
    iconUrl: '/dia-assets/items/rune_31.png',
    weaponStats: { ar: 250 },
    armorHelmStats: { hp: 55 },
    shieldStats: { hp: 50 },
    weaponDescKo: '대상의 방어력 무시 (ITD)',
    armorDescKo: '최대 생명력 +5%',
    shieldDescKo: '생명력 +50',
    cubeUpgrade: { runeCount: 2, gemId: 'gem_ruby_4', nextRuneId: 'r32' },
    r17DropPct: 0.0757,
  },
  {
    num: 32,
    id: 'r32',
    key: 'Cham',
    shortKo: '참',
    nameKo: '참 룬',
    nameEn: 'Cham Rune',
    reqLevel: 67,
    iconUrl: '/dia-assets/items/rune_32.png',
    weaponStats: { atk: 24 },
    armorHelmStats: { cannotBeFrozen: true },
    shieldStats: { cannotBeFrozen: true },
    weaponDescKo: '대상 빙결 +3',
    armorDescKo: '빙결되지 않음 (Cannot Be Frozen)',
    shieldDescKo: '빙결되지 않음 (Cannot Be Frozen)',
    cubeUpgrade: { runeCount: 2, gemId: 'gem_emerald_4', nextRuneId: 'r33' },
    r17DropPct: 0.0505,
  },
  {
    num: 33,
    id: 'r33',
    key: 'Zod',
    shortKo: '조드',
    nameKo: '조드 룬',
    nameEn: 'Zod Rune',
    reqLevel: 69,
    iconUrl: '/dia-assets/items/rune_33.png',
    weaponStats: { indestructible: true },
    armorHelmStats: { indestructible: true },
    shieldStats: { indestructible: true },
    weaponDescKo: '파괴 불가 (에테리얼 장착 가능)',
    armorDescKo: '파괴 불가 (에테리얼 장착 가능)',
    shieldDescKo: '파괴 불가 (에테리얼 장착 가능)',
    r17DropPct: 0.0193,
  },
];

export const DIA_D2_RUNE_MAP: Record<string, DiaD2RuneDef> = Object.fromEntries(
  DIA_D2_RUNES.map((r) => [r.id, r]),
);

export const DIA_D2_RUNE_BY_KEY: Record<string, DiaD2RuneDef> = Object.fromEntries(
  DIA_D2_RUNES.map((r) => [r.key.toLowerCase(), r]),
);

/**
 * Authentic Diablo II Patch 1.13c+ / D2R `Runes 1 .. Runes 17` recursive cascade table
 * from `TreasureClassEx.txt`! Unaffected by Magic Find (0% MF influence).
 */
export const DIA_RUNE_TC_CASCADE: ReadonlyArray<{
  tcTier: number; // 1 .. 17
  highRuneId: string;
  highWeight: number;
  lowRuneId?: string;
  lowWeight?: number;
  prevTcWeight: number;
}> = [
  { tcTier: 1, highRuneId: 'r01', highWeight: 3, lowRuneId: 'r02', lowWeight: 2, prevTcWeight: 0 },
  { tcTier: 2, highRuneId: 'r03', highWeight: 3, lowRuneId: 'r04', lowWeight: 2, prevTcWeight: 2 },
  { tcTier: 3, highRuneId: 'r05', highWeight: 3, lowRuneId: 'r06', lowWeight: 2, prevTcWeight: 5 },
  { tcTier: 4, highRuneId: 'r07', highWeight: 3, lowRuneId: 'r08', lowWeight: 2, prevTcWeight: 7 },
  { tcTier: 5, highRuneId: 'r09', highWeight: 3, lowRuneId: 'r10', lowWeight: 2, prevTcWeight: 12 },
  { tcTier: 6, highRuneId: 'r11', highWeight: 3, lowRuneId: 'r12', lowWeight: 2, prevTcWeight: 22 },
  { tcTier: 7, highRuneId: 'r13', highWeight: 3, lowRuneId: 'r14', lowWeight: 2, prevTcWeight: 45 },
  { tcTier: 8, highRuneId: 'r15', highWeight: 3, lowRuneId: 'r16', lowWeight: 2, prevTcWeight: 90 },
  { tcTier: 9, highRuneId: 'r17', highWeight: 3, lowRuneId: 'r18', lowWeight: 2, prevTcWeight: 180 },
  { tcTier: 10, highRuneId: 'r19', highWeight: 3, lowRuneId: 'r20', lowWeight: 2, prevTcWeight: 360 },
  { tcTier: 11, highRuneId: 'r21', highWeight: 3, lowRuneId: 'r22', lowWeight: 2, prevTcWeight: 720 },
  { tcTier: 12, highRuneId: 'r23', highWeight: 3, lowRuneId: 'r24', lowWeight: 2, prevTcWeight: 1066 }, // Countess (H) Cap
  { tcTier: 13, highRuneId: 'r25', highWeight: 3, lowRuneId: 'r26', lowWeight: 2, prevTcWeight: 1519 },
  { tcTier: 14, highRuneId: 'r27', highWeight: 3, lowRuneId: 'r28', lowWeight: 2, prevTcWeight: 2170 },
  { tcTier: 15, highRuneId: 'r29', highWeight: 3, lowRuneId: 'r30', lowWeight: 2, prevTcWeight: 2941 },
  { tcTier: 16, highRuneId: 'r31', highWeight: 3, lowRuneId: 'r32', lowWeight: 2, prevTcWeight: 3957 },
  { tcTier: 17, highRuneId: 'r33', highWeight: 1, prevTcWeight: 5170 },
];

export function rollAuthenticD2RuneCascade(maxRuneTcTier: number, rng = Math.random): DiaD2RuneDef {
  let tier = Math.max(1, Math.min(17, Math.floor(maxRuneTcTier)));
  while (tier >= 1) {
    const row = DIA_RUNE_TC_CASCADE[tier - 1];
    const total = row.highWeight + (row.lowWeight || 0) + row.prevTcWeight;
    const roll = rng() * total;
    if (roll < row.highWeight) {
      return DIA_D2_RUNE_MAP[row.highRuneId];
    }
    if (row.lowRuneId && row.lowWeight && roll < row.highWeight + row.lowWeight) {
      return DIA_D2_RUNE_MAP[row.lowRuneId];
    }
    tier -= 1;
  }
  return DIA_D2_RUNE_MAP.r01;
}
