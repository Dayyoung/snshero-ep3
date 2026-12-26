/**
 * src/dia/diaActBossConfig.ts
 *
 * Authentic Diablo II-style Special Act Boss Registry for SNSHero's 4 Act Finales:
 *   - ACT 1 (EP 10): 재상 루시안 (Chancellor Lucian)         — Andariel archetype
 *   - ACT 2 (EP 20): 심연용 리바이어던 (Abyss Dragon Leviathan) — Duriel archetype
 *   - ACT 3 (EP 30): 반역 맹장 바르가스트 (Bargast)           — Mephisto archetype
 *   - ACT 4 (EP 38): 심연화신 루시안 (Abyss Avatar Lucian)    — Diablo Prime Evil archetype
 */

export type DiaActBossId =
  | 'act1_lucian'
  | 'act2_leviathan'
  | 'act3_bargast'
  | 'act4_abyss_lucian';

export interface DiaActBossDropProfile {
  picks: number;
  maxDrops: number;
  qualityFactor: number;
  mlvlBonus: number;
  guaranteedUniqueOrSet: number;
  guaranteedRune: boolean;
  bonusJewelryBias?: boolean;
}

export interface DiaActBossSpec {
  id: DiaActBossId;
  act: 1 | 2 | 3 | 4;
  episode: 10 | 20 | 30 | 38;
  nameKo: string;
  nameEn: string;
  d2ArchetypeKo: string;
  d2ArchetypeEn: string;
  hpMult: number;
  dmgMult: number;
  radius: number;
  scaleMult: number;
  telegraphIntervalMult: number;
  accentColor: string;
  secondaryColor: string;
  auraColor: string;
  barBg: string;
  barFillFrom: string;
  barFillTo: string;
  skillTagsKo: string[];
  skillTagsEn: string[];
  entranceQuoteKo: string;
  entranceQuoteEn: string;
  dropProfile: DiaActBossDropProfile;
}

export const DIA_ACT_BOSS_LIST: DiaActBossSpec[] = [
  {
    id: 'act1_lucian',
    act: 1,
    episode: 10,
    nameKo: '재상 루시안',
    nameEn: 'Chancellor Lucian',
    d2ArchetypeKo: 'ACT I 특별 보스 · 붉은 궁정의 권신 (안다리엘형)',
    d2ArchetypeEn: 'ACT I BOSS · LORD OF THE RED COURT',
    hpMult: 1.25,
    dmgMult: 1.08,
    radius: 46,
    scaleMult: 1.38,
    telegraphIntervalMult: 0.92,
    accentColor: '#10b981',
    secondaryColor: '#f43f5e',
    auraColor: 'rgba(16, 185, 129, 0.48)',
    barBg: '#161b18',
    barFillFrom: '#059669',
    barFillTo: '#e11d48',
    skillTagsKo: ['독성 노바', '5갈래 맹독탄', '진홍 처형 광선'],
    skillTagsEn: ['Poison Nova', '5-Way Venom Bolts', 'Crimson Beam'],
    entranceQuoteKo: '호랑이 굴에 제 발로 들어왔구나! 진홍의 독과 불꽃 속에 잿더미가 되어라!',
    entranceQuoteEn: 'You walked straight into the lion’s den! Burn in crimson flame and venom!',
    dropProfile: {
      picks: 6,
      maxDrops: 6,
      qualityFactor: 840,
      mlvlBonus: 2,
      guaranteedUniqueOrSet: 1,
      guaranteedRune: false,
      bonusJewelryBias: true,
    },
  },
  {
    id: 'act2_leviathan',
    act: 2,
    episode: 20,
    nameKo: '심연용 리바이어던',
    nameEn: 'Abyss Dragon Leviathan',
    d2ArchetypeKo: 'ACT II 특별 보스 · 심해의 지배자 (듀리엘형)',
    d2ArchetypeEn: 'ACT II BOSS · SOVEREIGN OF THE DEEP',
    hpMult: 1.35,
    dmgMult: 1.12,
    radius: 48,
    scaleMult: 1.42,
    telegraphIntervalMult: 0.89,
    accentColor: '#38bdf8',
    secondaryColor: '#06b6d4',
    auraColor: 'rgba(56, 189, 248, 0.50)',
    barBg: '#0f1c24',
    barFillFrom: '#0284c7',
    barFillTo: '#22d3ee',
    skillTagsKo: ['홀리 프리즈 오라', '심연 돌진 강타', '빙결 해일 십자포'],
    skillTagsEn: ['Holy Freeze Aura', 'Abyssal Charge', 'Tidal Frost Cross'],
    entranceQuoteKo: '크아아아—!! 차가운 심연의 오라 아래 모든 움직임이 얼어붙으리라!',
    entranceQuoteEn: 'ROOOAAR—!! Beneath my freezing abyssal aura, all life turns still!',
    dropProfile: {
      picks: 6,
      maxDrops: 6,
      qualityFactor: 880,
      mlvlBonus: 3,
      guaranteedUniqueOrSet: 1,
      guaranteedRune: true,
    },
  },
  {
    id: 'act3_bargast',
    act: 3,
    episode: 30,
    nameKo: '반역 맹장 바르가스트',
    nameEn: 'Bargast (Venom Hellfire)',
    d2ArchetypeKo: 'ACT III 특별 보스 · 증오의 지옥불 (메피스토형)',
    d2ArchetypeEn: 'ACT III BOSS · LORD OF VENOM HELLFIRE',
    hpMult: 1.45,
    dmgMult: 1.16,
    radius: 48,
    scaleMult: 1.44,
    telegraphIntervalMult: 0.86,
    accentColor: '#a855f7',
    secondaryColor: '#f59e0b',
    auraColor: 'rgba(168, 85, 247, 0.52)',
    barBg: '#1a1224',
    barFillFrom: '#7c3aed',
    barFillTo: '#f59e0b',
    skillTagsKo: ['빙결 해골 오브', '7갈래 뇌전 연사', '독무 순간이동'],
    skillTagsEn: ['Skull Frost Orb', '7-Way Lightning', 'Toxic Blink'],
    entranceQuoteKo: '네 수문의 증오와 지옥불을 온몸으로 받아 내 보아라! 뼈조차 남지 않으리라!',
    entranceQuoteEn: 'Taste the hatred and hellfire of the Four Sluices! Not even ash will remain!',
    dropProfile: {
      picks: 6,
      maxDrops: 6,
      qualityFactor: 980,
      mlvlBonus: 4,
      guaranteedUniqueOrSet: 2,
      guaranteedRune: true,
    },
  },
  {
    id: 'act4_abyss_lucian',
    act: 4,
    episode: 38,
    nameKo: '심연화신 루시안',
    nameEn: 'Abyss Avatar Lucian',
    d2ArchetypeKo: 'ACT IV 대악마 · 심연의 화신 (디아블로형)',
    d2ArchetypeEn: 'ACT IV PRIME EVIL · AVATAR OF THE ABYSS',
    hpMult: 1.6,
    dmgMult: 1.22,
    radius: 52,
    scaleMult: 1.5,
    telegraphIntervalMult: 0.82,
    accentColor: '#f43f5e',
    secondaryColor: '#fb923c',
    auraColor: 'rgba(244, 63, 94, 0.56)',
    barBg: '#1c0b10',
    barFillFrom: '#be123c',
    barFillTo: '#fb923c',
    skillTagsKo: ['붉은 번개 브레스', '360° 파이어스톰 노바', '대종말 십자화염'],
    skillTagsEn: ['Red Lightning Hose', 'Firestorm Ring', 'Apocalypse Cross'],
    entranceQuoteKo: '봉인은 부서졌다!! 공포와 파멸의 심연 앞에 무릎 꿇어라, 알렉산다르의 핏줄이여!!',
    entranceQuoteEn: 'Not even death can save you now!! Kneel before the Abyss, son of Aleksandar!!',
    dropProfile: {
      picks: 7,
      maxDrops: 6,
      qualityFactor: 1120,
      mlvlBonus: 6,
      guaranteedUniqueOrSet: 2,
      guaranteedRune: true,
    },
  },
];

const ACT_BOSS_BY_EPISODE = new Map<number, DiaActBossSpec>(
  DIA_ACT_BOSS_LIST.map((b) => [b.episode, b]),
);

const ACT_BOSS_BY_ACT = new Map<number, DiaActBossSpec>(
  DIA_ACT_BOSS_LIST.map((b) => [b.act, b]),
);

export function getDiaActBossForEpisode(episode: number, mode?: string): DiaActBossSpec | null {
  if (mode && mode !== 'episode') return null;
  const ep = Math.round(Number(episode) || 0);
  return ACT_BOSS_BY_EPISODE.get(ep) || null;
}

export function getDiaActBossForAct(act: number): DiaActBossSpec | null {
  return ACT_BOSS_BY_ACT.get(Math.round(Number(act) || 0)) || null;
}
