import type { DiaSunderElement } from './diaItemsData';

/* ============================================================================
 * 1. AUTHENTIC DIABLO II: RESURRECTED MERCENARY SYSTEM (Act 1 / 2 / 3 / 5)
 * ========================================================================== */

export type DiaMercAuraId = 'prayer' | 'defiance' | 'might' | 'holy_freeze';

export interface DiaMercTemplate {
  id: string;
  act: 1 | 2 | 3 | 5;
  nameKo: string;
  nameEn: string;
  roleKo: string;
  roleEn: string;
  auraId?: DiaMercAuraId;
  auraNameKo: string;
  auraNameEn: string;
  attackType: 'bow_fire' | 'bow_cold' | 'polearm_jab' | 'spell_light' | 'spell_fire' | 'sword_bash';
  hireGold: number;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  iconUrl: string;
}

export const DIA_MERCENARY_TEMPLATES: DiaMercTemplate[] = [
  {
    id: 'merc_a1_fire',
    act: 1,
    nameKo: '로그 자매단 (화염 화살)',
    nameEn: 'Act 1 Rogue Scout (Fire Arrow)',
    roleKo: '원거리 화염 사격 & 내면의 시야(적 방어 감소)',
    roleEn: 'Ranged Fire Arrow & Inner Sight (-Enemy DEF)',
    auraNameKo: '내면의 시야 (적 방어 -180)',
    auraNameEn: 'Inner Sight (-180 Enemy DEF)',
    attackType: 'bow_fire',
    hireGold: 1200,
    baseHp: 210,
    baseAtk: 26,
    baseDef: 18,
    iconUrl: '/dia-assets/classes/amazon_master.webp',
  },
  {
    id: 'merc_a2_might',
    act: 2,
    nameKo: '사막 용병 — 위세(Might)',
    nameEn: 'Act 2 Desert Mercenary (Might)',
    roleKo: '근접 찌르기 + 위세 오라 (아군 물리 피해 +45%)',
    roleEn: 'Polearm Jab + Might Aura (+45% Physical DMG)',
    auraId: 'might',
    auraNameKo: '위세 오라 (공격력 +45%)',
    auraNameEn: 'Might Aura (+45% Physical ATK)',
    attackType: 'polearm_jab',
    hireGold: 2400,
    baseHp: 320,
    baseAtk: 34,
    baseDef: 32,
    iconUrl: '/dia-assets/classes/paladin_master.webp',
  },
  {
    id: 'merc_a2_holy_freeze',
    act: 2,
    nameKo: '사막 용병 — 신성한 빙결(Holy Freeze)',
    nameEn: 'Act 2 Desert Mercenary (Holy Freeze)',
    roleKo: '근접 찌르기 + 신성한 빙결 (주변 적 40% 감속·냉기 피해)',
    roleEn: 'Polearm Jab + Holy Freeze Aura (Slows enemies 40%)',
    auraId: 'holy_freeze',
    auraNameKo: '신성한 빙결 오라 (적 감속 40%)',
    auraNameEn: 'Holy Freeze Aura (Chills all nearby enemies)',
    attackType: 'polearm_jab',
    hireGold: 2600,
    baseHp: 330,
    baseAtk: 30,
    baseDef: 34,
    iconUrl: '/dia-assets/classes/paladin_master.webp',
  },
  {
    id: 'merc_a2_prayer',
    act: 2,
    nameKo: '사막 용병 — 기도(Prayer)',
    nameEn: 'Act 2 Desert Mercenary (Prayer)',
    roleKo: '근접 찌르기 + 기도 오라 (초당 생명력 회복, 통찰 시너지)',
    roleEn: 'Polearm Jab + Prayer Aura (+HP/sec, doubles with Insight)',
    auraId: 'prayer',
    auraNameKo: '기도 오라 (지속 생명력 회복)',
    auraNameEn: 'Prayer Aura (Continuous HP Regen)',
    attackType: 'polearm_jab',
    hireGold: 2200,
    baseHp: 325,
    baseAtk: 28,
    baseDef: 32,
    iconUrl: '/dia-assets/classes/paladin_master.webp',
  },
  {
    id: 'merc_a2_defiance',
    act: 2,
    nameKo: '사막 용병 — 인내(Defiance)',
    nameEn: 'Act 2 Desert Mercenary (Defiance)',
    roleKo: '근접 찌르기 + 인내 오라 (아군 방어력 +65%)',
    roleEn: 'Polearm Jab + Defiance Aura (+65% Defense)',
    auraId: 'defiance',
    auraNameKo: '인내 오라 (방어력 +65%)',
    auraNameEn: 'Defiance Aura (+65% Defense)',
    attackType: 'polearm_jab',
    hireGold: 2200,
    baseHp: 350,
    baseAtk: 28,
    baseDef: 48,
    iconUrl: '/dia-assets/classes/paladin_master.webp',
  },
  {
    id: 'merc_a3_lightning',
    act: 3,
    nameKo: '철늑대단 마법사 (번개)',
    nameEn: 'Act 3 Iron Wolf (Lightning)',
    roleKo: '원거리 스태틱 필드 · 라이트닝 연쇄 마법 지원',
    roleEn: 'Casts Lightning & Charged Bolt from safe range',
    auraNameKo: '정전기장 지원 (보스 체력 감쇠)',
    auraNameEn: 'Arcane Lightning Support',
    attackType: 'spell_light',
    hireGold: 2800,
    baseHp: 230,
    baseAtk: 36,
    baseDef: 24,
    iconUrl: '/dia-assets/classes/sorceress_master.webp',
  },
  {
    id: 'merc_a5_frenzy',
    act: 5,
    nameKo: '하로가스 야만용사 (광분)',
    nameEn: 'Act 5 Barbarian (Frenzy)',
    roleKo: '초고속 근접 난전 탱커 · 높은 체력과 전장의 함성',
    roleEn: 'High-HP Frontline Frenzy Bruiser + Battle Cry',
    auraNameKo: '전장의 함성 (적 공격력 약화)',
    auraNameEn: 'Battle Cry (Weakens nearby foes)',
    attackType: 'sword_bash',
    hireGold: 3200,
    baseHp: 420,
    baseAtk: 40,
    baseDef: 40,
    iconUrl: '/dia-assets/classes/barbarian_master.webp',
  },
];

export const DIA_MERC_TEMPLATE_MAP: Record<string, DiaMercTemplate> = Object.fromEntries(
  DIA_MERCENARY_TEMPLATES.map((m) => [m.id, m]),
);

/* ============================================================================
 * 2. AUTHENTIC DIABLO II ACT QUEST PERMANENT REWARDS
 * ========================================================================== */

export interface DiaActQuestDef {
  id: string;
  act: 1 | 2 | 3 | 4 | 5;
  nameKo: string;
  nameEn: string;
  npcKo: string;
  npcEn: string;
  reqLevel: number;
  rewardKo: string;
  rewardEn: string;
  skillPoints?: number;
  statPoints?: number;
  lifeFlat?: number;
  allRes?: number;
}

export const DIA_ACT_QUESTS: DiaActQuestDef[] = [
  {
    id: 'q_den_of_evil',
    act: 1,
    nameKo: '악의 소굴 (Den of Evil)',
    nameEn: 'Den of Evil',
    npcKo: '아카라 (Akara)',
    npcEn: 'Akara',
    reqLevel: 2,
    rewardKo: '영구 스킬 포인트 +1',
    rewardEn: '+1 Permanent Skill Point',
    skillPoints: 1,
  },
  {
    id: 'q_radament',
    act: 2,
    nameKo: '라다먼트의 소굴 (Radament)',
    nameEn: "Radament's Lair",
    npcKo: '아트마 (Atma)',
    npcEn: 'Atma',
    reqLevel: 14,
    rewardKo: '영구 스킬 포인트 +1',
    rewardEn: '+1 Permanent Skill Point',
    skillPoints: 1,
  },
  {
    id: 'q_golden_bird',
    act: 3,
    nameKo: '황금새 (The Golden Bird)',
    nameEn: 'The Golden Bird',
    npcKo: '알코어 (Alkor)',
    npcEn: 'Alkor',
    reqLevel: 20,
    rewardKo: '영구 생명력 +20',
    rewardEn: '+20 Permanent Life',
    lifeFlat: 20,
  },
  {
    id: 'q_lam_esen',
    act: 3,
    nameKo: '람 에센의 고서 (Lam Esen)',
    nameEn: "Lam Esen's Tome",
    npcKo: '알코어 (Alkor)',
    npcEn: 'Alkor',
    reqLevel: 22,
    rewardKo: '영구 스탯 포인트 +5',
    rewardEn: '+5 Permanent Stat Points',
    statPoints: 5,
  },
  {
    id: 'q_izual',
    act: 4,
    nameKo: '타락한 천사 이주얼 (Izual)',
    nameEn: 'The Fallen Angel (Izual)',
    npcKo: '티리엘 (Tyrael)',
    npcEn: 'Tyrael',
    reqLevel: 26,
    rewardKo: '영구 스킬 포인트 +2',
    rewardEn: '+2 Permanent Skill Points',
    skillPoints: 2,
  },
  {
    id: 'q_anya_scroll',
    act: 5,
    nameKo: '얼음 감옥 — 저항의 두루마리',
    nameEn: 'Prison of Ice (Malah Scroll)',
    npcKo: '말라 (Malah)',
    npcEn: 'Malah',
    reqLevel: 32,
    rewardKo: '영구 모든 저항 +10%',
    rewardEn: '+10% Permanent All Resistances',
    allRes: 10,
  },
];

/* ============================================================================
 * 3. TERROR ZONES (공포의 영역) & ENDGAME ENCOUNTERS
 * ========================================================================== */

export interface DiaTerrorZoneDef {
  id: string;
  nameKo: string;
  nameEn: string;
  bonusMf: number;
  bonusXpPct: number;
  sunderBonusNoteKo: string;
  sunderBonusNoteEn: string;
}

export const DIA_TERROR_ZONES: DiaTerrorZoneDef[] = [
  {
    id: 'tz_chaos',
    nameKo: '혼돈의 성역 (Chaos Sanctuary)',
    nameEn: 'Chaos Sanctuary',
    bonusMf: 45,
    bonusXpPct: 35,
    sunderBonusNoteKo: '유니크/룬워드 재료 + 파괴참 드랍 확률 2배',
    sunderBonusNoteEn: '2x High-Rune & Sunder Charm Drop Chance',
  },
  {
    id: 'tz_worldstone',
    nameKo: '세계석 성채 (Worldstone Keep)',
    nameEn: 'Worldstone Keep',
    bonusMf: 55,
    bonusXpPct: 40,
    sunderBonusNoteKo: '최상급 엘리트 베이스(85+ ilvl) 확정 보정',
    sunderBonusNoteEn: 'Guaranteed ilvl 85+ Elite Base Drops',
  },
  {
    id: 'tz_travincal',
    nameKo: '트라빈칼 평의회 (Travincal)',
    nameEn: 'Travincal Council',
    bonusMf: 35,
    bonusXpPct: 30,
    sunderBonusNoteKo: '하이 룬(#20~#33) & 골드 다발 보너스',
    sunderBonusNoteEn: 'High-Rune (#20-#33) & Gold Surge Bonus',
  },
  {
    id: 'tz_pit',
    nameKo: '타모에 구덩이 (The Pit)',
    nameEn: 'The Pit (Tamoe Highland)',
    bonusMf: 40,
    bonusXpPct: 28,
    sunderBonusNoteKo: '모든 TC87 유니크/세트 해금',
    sunderBonusNoteEn: 'Unlocks Full TC87 Unique & Set Pool',
  },
  {
    id: 'tz_cow',
    nameKo: '비밀의 젖소 목장 (Moo Moo Farm)',
    nameEn: 'The Secret Cow Level',
    bonusMf: 30,
    bonusXpPct: 32,
    sunderBonusNoteKo: '소켓 룬워드 재료 & 참(부적) 대량 출현',
    sunderBonusNoteEn: 'High Density Runeword Bases & Charms',
  },
];

export function getCurrentTerrorZone(nowMs = Date.now()): DiaTerrorZoneDef {
  const hourBucket = Math.floor(nowMs / (60 * 60 * 1000));
  return DIA_TERROR_ZONES[hourBucket % DIA_TERROR_ZONES.length];
}

export interface DiaEndgameEncounterDef {
  id: 'cow_level' | 'diablo_clone' | 'uber_tristram';
  nameKo: string;
  nameEn: string;
  descKo: string;
  descEn: string;
  goldCost: number;
  reqLevel: number;
  rewardUniqueId?: string;
  guaranteeRunes?: number;
  sunderElement?: DiaSunderElement;
}

export const DIA_ENDGAME_ENCOUNTERS: DiaEndgameEncounterDef[] = [
  {
    id: 'cow_level',
    nameKo: '비밀의 젖소 방 (Moo Moo Farm)',
    nameEn: 'The Secret Cow Level',
    descKo: '위트의 의족 + 포탈 책 조합! 대량의 룬·보석·소켓 재료를 획득합니다.',
    descEn: "Wirt's Leg + Tome Portal! Yields High Runes, Gems & Runeword Bases.",
    goldCost: 2500,
    reqLevel: 20,
    guaranteeRunes: 3,
  },
  {
    id: 'diablo_clone',
    nameKo: '디아블로 클론 (Uber Diablo)',
    nameEn: 'Diablo Clone (Pandemonium)',
    descKo: '우버 디아블로 토벌 보상: 유니크 스몰 참 [애니힐러스] 확정 획득!',
    descEn: 'Defeat Uber Diablo to claim Unique Small Charm [Annihilus]!',
    goldCost: 6000,
    reqLevel: 40,
    rewardUniqueId: 'u_annihilus',
  },
  {
    id: 'uber_tristram',
    nameKo: '우버 트리스트람 (3대 악마 토벌)',
    nameEn: 'Uber Tristram (Pandemonium Event)',
    descKo: '메피스토·디아블로·바알 3악마 동시 강림! 유니크 라지 참 [지옥불 횃불] 확정!',
    descEn: 'Vanquish Uber Trio to claim Unique Large Charm [Hellfire Torch]!',
    goldCost: 10000,
    reqLevel: 55,
    rewardUniqueId: 'u_hellfire_torch',
  },
];
