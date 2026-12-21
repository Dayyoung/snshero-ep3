import type {
  DiaActDef,
  DiaActId,
  DiaComputedStats,
  DiaEquipSlot,
  DiaHeroClass,
  DiaHeroDef,
  DiaItem,
  DiaItemAffix,
  DiaMonsterArchetype,
  DiaPlayerStats,
  DiaRarity,
  DiaSaveData,
} from './types';

export const DIA_SAVE_KEY = 'snshero_dia_save_v1';

export const DIA_RARITY_COLORS: Record<DiaRarity, string> = {
  normal: '#e5e0d5',
  magic: '#60a5fa',
  rare: '#facc15',
  unique: '#d4af37',
  rune: '#fb923c',
};

export const DIA_RARITY_LABELS: Record<DiaRarity, string> = {
  normal: '일반',
  magic: '매직',
  rare: '레어',
  unique: '유니크',
  rune: '룬워드',
};

export const DIA_SLOT_LABELS: Record<DiaEquipSlot, string> = {
  weapon: '무기',
  offhand: '보조장비',
  helmet: '투구',
  armor: '갑옷',
  ring: '반지',
  amulet: '목걸이',
};

export const DIA_HEROES: Record<DiaHeroClass, DiaHeroDef> = {
  kadan: {
    id: 'kadan',
    name: '카단',
    title: '엘윈 성기사 (Paladin)',
    weaponLabel: '성검',
    primaryColor: '#c9a24b',
    cloakColor: '#8b1e24',
    accentColor: '#fef08a',
    attackRange: 1.75,
    attackCooldownMs: 360,
    isRanged: false,
    baseStr: 16,
    baseDex: 12,
    baseVit: 16,
    baseEne: 10,
    skills: {
      Q: {
        key: 'Q',
        id: 'kadan_whirl',
        name: '성검 회전 베기',
        subtitle: '주변 광역 참격',
        manaCost: 12,
        cooldownMs: 2200,
        damageMult: 1.85,
        range: 2.3,
        radius: 2.3,
        color: '#facc15',
        accent: '#fef9c3',
        kind: 'whirl',
        desc: '성검을 크게 휘둘러 사방의 적을 베고 밀어냅니다.',
      },
      W: {
        key: 'W',
        id: 'kadan_hammer',
        name: '심판의 망치',
        subtitle: '나선형 회전 신성 투사체',
        manaCost: 16,
        cooldownMs: 3200,
        damageMult: 1.45,
        range: 4.5,
        radius: 0.9,
        color: '#fde047',
        accent: '#ffffff',
        kind: 'orbit',
        desc: '디아블로2 성기사의 상징. 신성 망치 3개가 나선 궤도로 회전하며 적을 관통합니다.',
      },
      E: {
        key: 'E',
        id: 'kadan_charge',
        name: '천상의 돌진',
        subtitle: '방패 돌격 & 충격파',
        manaCost: 14,
        cooldownMs: 4200,
        damageMult: 2.1,
        range: 5.2,
        radius: 1.8,
        color: '#fbbf24',
        accent: '#f59e0b',
        kind: 'dash',
        desc: '커서 방향으로 고속 돌진하며 경로의 적에게 강한 타격을 입힙니다.',
      },
      R: {
        key: 'R',
        id: 'kadan_nova',
        name: '성역의 심판',
        subtitle: '광역 신성 폭발 + 회복',
        manaCost: 28,
        cooldownMs: 8500,
        damageMult: 3.1,
        range: 4.2,
        radius: 4.2,
        color: '#fef08a',
        accent: '#f59e0b',
        kind: 'nova',
        desc: '황금빛 성역 파동을 해방해 주변 모든 적을 심판하고 생명력을 20% 회복합니다.',
      },
    },
  },
  celia: {
    id: 'celia',
    name: '실리아',
    title: '서리 원소술사 (Sorceress)',
    weaponLabel: '수정 지팡이',
    primaryColor: '#38bdf8',
    cloakColor: '#1e3a8a',
    accentColor: '#e0f2fe',
    attackRange: 6.2,
    attackCooldownMs: 400,
    isRanged: true,
    baseStr: 9,
    baseDex: 13,
    baseVit: 11,
    baseEne: 21,
    skills: {
      Q: {
        key: 'Q',
        id: 'celia_orb',
        name: '프로즌 오브',
        subtitle: '얼음 보주 & 파편 방사',
        manaCost: 16,
        cooldownMs: 2600,
        damageMult: 1.75,
        range: 7.5,
        radius: 2.2,
        color: '#38bdf8',
        accent: '#e0f2fe',
        kind: 'orb',
        desc: '서리 보주를 발사해 이동 경로 사방으로 얼음 가시를 뿜으며 적을 둔화시킵니다.',
      },
      W: {
        key: 'W',
        id: 'celia_chain',
        name: '연쇄 번개',
        subtitle: '최대 5체 연쇄 전격',
        manaCost: 18,
        cooldownMs: 3000,
        damageMult: 1.95,
        range: 7.0,
        radius: 3.8,
        color: '#93c5fd',
        accent: '#ffffff',
        kind: 'chain',
        desc: '적 사이를 번개처럼 도약하며 최대 5명의 적에게 치명적인 전격을 가합니다.',
      },
      E: {
        key: 'E',
        id: 'celia_teleport',
        name: '순간이동',
        subtitle: '벽 너머 즉시 도약',
        manaCost: 12,
        cooldownMs: 2400,
        damageMult: 0.9,
        range: 5.8,
        radius: 1.6,
        color: '#a855f7',
        accent: '#e9d5ff',
        kind: 'teleport',
        desc: '지정한 지점으로 즉시 공간 도약하며 착지 지점에 냉기 충격파를 일으킵니다.',
      },
      R: {
        key: 'R',
        id: 'celia_meteor',
        name: '메테오 폴',
        subtitle: '초대형 운석 낙하',
        manaCost: 30,
        cooldownMs: 7500,
        damageMult: 3.6,
        range: 7.5,
        radius: 3.4,
        color: '#f97316',
        accent: '#fde047',
        kind: 'meteor',
        desc: '하늘에서 거대한 운석을 소환해 목표 지점을 초토화하고 화상을 남깁니다.',
      },
    },
  },
  ignis: {
    id: 'ignis',
    name: '이그니스',
    title: '심연 화염술사 (Pyromancer)',
    weaponLabel: '화염 룬봉',
    primaryColor: '#f97316',
    cloakColor: '#7c2d12',
    accentColor: '#fed7aa',
    attackRange: 5.6,
    attackCooldownMs: 390,
    isRanged: true,
    baseStr: 11,
    baseDex: 12,
    baseVit: 13,
    baseEne: 18,
    skills: {
      Q: {
        key: 'Q',
        id: 'ignis_boulder',
        name: '용암 구체',
        subtitle: '관통 폭발 화염구',
        manaCost: 14,
        cooldownMs: 2400,
        damageMult: 2.0,
        range: 7.0,
        radius: 2.0,
        color: '#ea580c',
        accent: '#fde047',
        kind: 'boulder',
        desc: '불타는 용암 바위를 굴려 경로의 적을 태우고 끝에서 폭발합니다.',
      },
      W: {
        key: 'W',
        id: 'ignis_wall',
        name: '지옥불 장벽',
        subtitle: '광역 화염 폭발선',
        manaCost: 18,
        cooldownMs: 3600,
        damageMult: 2.15,
        range: 6.0,
        radius: 2.6,
        color: '#ef4444',
        accent: '#fbbf24',
        kind: 'wall',
        desc: '목표 지점에 불기둥을 일으켜 범위 내 모든 적에게 화상 피해를 입힙니다.',
      },
      E: {
        key: 'E',
        id: 'ignis_dash',
        name: '불사조 도약',
        subtitle: '화염 돌진 회피',
        manaCost: 14,
        cooldownMs: 3800,
        damageMult: 1.7,
        range: 5.0,
        radius: 2.0,
        color: '#fb923c',
        accent: '#fef08a',
        kind: 'dash',
        desc: '화염 날개로 전장을 가로지르며 지나간 자리의 적을 불태웁니다.',
      },
      R: {
        key: 'R',
        id: 'ignis_inferno',
        name: '아마겟돈',
        subtitle: '초대형 지옥불 폭발',
        manaCost: 30,
        cooldownMs: 8000,
        damageMult: 3.5,
        range: 6.5,
        radius: 4.0,
        color: '#dc2626',
        accent: '#fde047',
        kind: 'meteor',
        desc: '지옥의 화염 운석을 떨어뜨려 넓은 영역을 불바다로 만듭니다.',
      },
    },
  },
  grimli: {
    id: 'grimli',
    name: '그림리',
    title: '광전사 야만용사 (Barbarian)',
    weaponLabel: '쌍날 전투도끼',
    primaryColor: '#dc2626',
    cloakColor: '#451a03',
    accentColor: '#fca5a5',
    attackRange: 1.9,
    attackCooldownMs: 340,
    isRanged: false,
    baseStr: 20,
    baseDex: 11,
    baseVit: 18,
    baseEne: 6,
    skills: {
      Q: {
        key: 'Q',
        id: 'grimli_whirl',
        name: '소용돌이',
        subtitle: '고속 회전 양손 도끼',
        manaCost: 10,
        cooldownMs: 1800,
        damageMult: 2.05,
        range: 2.5,
        radius: 2.5,
        color: '#ef4444',
        accent: '#fca5a5',
        kind: 'whirl',
        desc: '양손 도끼를 폭풍처럼 회전시켜 주변 적을 갈아버립니다.',
      },
      W: {
        key: 'W',
        id: 'grimli_leap',
        name: '도약 강타',
        subtitle: '목표 지점 대지 분쇄',
        manaCost: 14,
        cooldownMs: 3600,
        damageMult: 2.45,
        range: 5.5,
        radius: 2.6,
        color: '#f59e0b',
        accent: '#fef3c7',
        kind: 'dash',
        desc: '공중으로 도약해 적진을 내려찍어 충격파와 함께 큰 피해를 줍니다.',
      },
      E: {
        key: 'E',
        id: 'grimli_cry',
        name: '전투의 함성',
        subtitle: '생명력 회복 + 적 공포',
        manaCost: 12,
        cooldownMs: 5500,
        damageMult: 1.2,
        range: 3.6,
        radius: 3.6,
        color: '#fbbf24',
        accent: '#ffffff',
        kind: 'cry',
        desc: '포효하여 주변 적을 위축시키고 자신의 생명력을 28% 즉시 회복합니다.',
      },
      R: {
        key: 'R',
        id: 'grimli_berserk',
        name: '대지 분쇄',
        subtitle: '초대형 지진 충격파',
        manaCost: 22,
        cooldownMs: 7500,
        damageMult: 3.4,
        range: 4.4,
        radius: 4.4,
        color: '#b91c1c',
        accent: '#fb923c',
        kind: 'nova',
        desc: '대지를 갈라 주변 모든 적에게 파괴적인 물리 피해를 가합니다.',
      },
    },
  },
};

export const DIA_ACTS: Record<DiaActId, DiaActDef> = {
  act1_elwin: {
    id: 'act1_elwin',
    actNumber: 1,
    name: 'Act I · 엘윈 황야와 피의 숲',
    subtitle: 'Elwin Encampment & Blood Moor',
    recommendedLevel: 1,
    bossName: '피의 군주 아서스',
    bossTitle: '타락한 엘윈 수호기사',
    bossArchetype: 'boss_artus',
    palette: {
      tileA: '#262f20',
      tileB: '#212a1c',
      tileC: '#2d3522',
      road: '#4a3d2d',
      water: '#162c38',
      wallTop: '#3e3830',
      wallLeft: '#29241e',
      wallRight: '#1f1b17',
      ambientDarkness: 0.42,
      fogTint: 'rgba(8, 10, 8, 0.72)',
    },
    monsters: ['goblin', 'skeleton', 'archer', 'cultist'],
  },
  act2_catacombs: {
    id: 'act2_catacombs',
    actNumber: 2,
    name: 'Act II · 황혼의 지하묘지',
    subtitle: 'Catacombs of Ash',
    recommendedLevel: 4,
    bossName: '지하묘지 여왕 아라크네',
    bossTitle: '고대 거미 군주',
    bossArchetype: 'boss_arachne',
    palette: {
      tileA: '#26242b',
      tileB: '#201e25',
      tileC: '#2c2932',
      road: '#3d3740',
      water: '#1c182a',
      wallTop: '#47424f',
      wallLeft: '#2e2a35',
      wallRight: '#1e1b24',
      ambientDarkness: 0.56,
      fogTint: 'rgba(7, 5, 12, 0.80)',
    },
    monsters: ['skeleton', 'archer', 'spectre', 'knight'],
  },
  act3_dunes: {
    id: 'act3_dunes',
    actNumber: 3,
    name: 'Act III · 붉은 모래 사막',
    subtitle: 'Scorched Dunes of Kurast',
    recommendedLevel: 7,
    bossName: '심연의 벨페고르',
    bossTitle: '사막의 학살자',
    bossArchetype: 'boss_belphegor',
    palette: {
      tileA: '#54412b',
      tileB: '#4a3824',
      tileC: '#5e4931',
      road: '#6b5539',
      water: '#1a424d',
      wallTop: '#6e573b',
      wallLeft: '#4e3c27',
      wallRight: '#382a1b',
      ambientDarkness: 0.34,
      fogTint: 'rgba(18, 11, 6, 0.65)',
    },
    monsters: ['serpent', 'ogre', 'cultist', 'knight'],
  },
  act4_sanctum: {
    id: 'act4_sanctum',
    actNumber: 4,
    name: 'Act IV · 흑요석 화산 성채',
    subtitle: 'Obsidian Chaos Sanctum',
    recommendedLevel: 10,
    bossName: '혼돈의 군주 루시안',
    bossTitle: '심연의 대악마',
    bossArchetype: 'boss_lucian',
    palette: {
      tileA: '#1e191c',
      tileB: '#181417',
      tileC: '#261d20',
      road: '#362728',
      water: '#99220e',
      wallTop: '#3b2c2c',
      wallLeft: '#251a1b',
      wallRight: '#171011',
      ambientDarkness: 0.52,
      fogTint: 'rgba(16, 4, 4, 0.78)',
    },
    monsters: ['knight', 'spectre', 'golem', 'ogre'],
  },
};

export const DIA_ACT_ORDER: DiaActId[] = [
  'act1_elwin',
  'act2_catacombs',
  'act3_dunes',
  'act4_sanctum',
];

export interface DiaMonsterTemplate {
  archetype: DiaMonsterArchetype;
  name: string;
  title?: string;
  baseHp: number;
  baseAtk: number;
  speed: number;
  attackRange: number;
  aggroRange: number;
  attackCooldownMs: number;
  xp: number;
  gold: number;
  radius: number;
  bodyColor: string;
  accentColor: string;
  isRanged?: boolean;
  isBoss?: boolean;
}

export const DIA_MONSTER_TEMPLATES: Record<DiaMonsterArchetype, DiaMonsterTemplate> = {
  goblin: {
    archetype: 'goblin',
    name: '타락한 고블린',
    baseHp: 46,
    baseAtk: 7,
    speed: 2.3,
    attackRange: 1.25,
    aggroRange: 6.5,
    attackCooldownMs: 1100,
    xp: 22,
    gold: 14,
    radius: 0.42,
    bodyColor: '#4d7c3f',
    accentColor: '#b91c1c',
  },
  skeleton: {
    archetype: 'skeleton',
    name: '되살아난 해골병',
    baseHp: 62,
    baseAtk: 10,
    speed: 2.0,
    attackRange: 1.3,
    aggroRange: 7.0,
    attackCooldownMs: 1150,
    xp: 28,
    gold: 18,
    radius: 0.44,
    bodyColor: '#d6d3d1',
    accentColor: '#78716c',
  },
  archer: {
    archetype: 'archer',
    name: '해골 궁수',
    baseHp: 48,
    baseAtk: 11,
    speed: 1.85,
    attackRange: 5.5,
    aggroRange: 7.8,
    attackCooldownMs: 1450,
    xp: 32,
    gold: 22,
    radius: 0.42,
    bodyColor: '#cbd5e1',
    accentColor: '#f97316',
    isRanged: true,
  },
  cultist: {
    archetype: 'cultist',
    name: '혈맹 주술사',
    baseHp: 74,
    baseAtk: 14,
    speed: 1.9,
    attackRange: 5.8,
    aggroRange: 8.0,
    attackCooldownMs: 1550,
    xp: 42,
    gold: 30,
    radius: 0.46,
    bodyColor: '#7f1d1d',
    accentColor: '#c084fc',
    isRanged: true,
  },
  spectre: {
    archetype: 'spectre',
    name: '원한의 망령',
    baseHp: 88,
    baseAtk: 16,
    speed: 2.55,
    attackRange: 1.45,
    aggroRange: 8.2,
    attackCooldownMs: 1050,
    xp: 52,
    gold: 36,
    radius: 0.48,
    bodyColor: '#38bdf8',
    accentColor: '#e0f2fe',
  },
  knight: {
    archetype: 'knight',
    name: '흑철 데스나이트',
    baseHp: 138,
    baseAtk: 21,
    speed: 2.1,
    attackRange: 1.55,
    aggroRange: 7.8,
    attackCooldownMs: 1200,
    xp: 74,
    gold: 54,
    radius: 0.56,
    bodyColor: '#334155',
    accentColor: '#ef4444',
  },
  serpent: {
    archetype: 'serpent',
    name: '사막 독사',
    baseHp: 96,
    baseAtk: 18,
    speed: 2.65,
    attackRange: 1.4,
    aggroRange: 7.5,
    attackCooldownMs: 950,
    xp: 58,
    gold: 40,
    radius: 0.48,
    bodyColor: '#65a30d',
    accentColor: '#facc15',
  },
  ogre: {
    archetype: 'ogre',
    name: '파괴자 오우거',
    baseHp: 185,
    baseAtk: 27,
    speed: 1.75,
    attackRange: 1.7,
    aggroRange: 7.2,
    attackCooldownMs: 1450,
    xp: 92,
    gold: 68,
    radius: 0.68,
    bodyColor: '#92400e',
    accentColor: '#fbbf24',
  },
  golem: {
    archetype: 'golem',
    name: '흑요석 마나골렘',
    baseHp: 230,
    baseAtk: 32,
    speed: 1.6,
    attackRange: 1.75,
    aggroRange: 7.5,
    attackCooldownMs: 1500,
    xp: 120,
    gold: 88,
    radius: 0.72,
    bodyColor: '#292524',
    accentColor: '#f97316',
  },
  boss_artus: {
    archetype: 'boss_artus',
    name: '피의 군주 아서스',
    title: '타락한 엘윈 수호기사',
    baseHp: 460,
    baseAtk: 22,
    speed: 2.15,
    attackRange: 1.85,
    aggroRange: 9.5,
    attackCooldownMs: 1100,
    xp: 260,
    gold: 280,
    radius: 0.82,
    bodyColor: '#991b1b',
    accentColor: '#facc15',
    isBoss: true,
  },
  boss_arachne: {
    archetype: 'boss_arachne',
    name: '지하묘지 여왕 아라크네',
    title: '고대 거미 군주',
    baseHp: 780,
    baseAtk: 31,
    speed: 2.35,
    attackRange: 4.8,
    aggroRange: 10.0,
    attackCooldownMs: 1250,
    xp: 440,
    gold: 460,
    radius: 0.9,
    bodyColor: '#581c87',
    accentColor: '#4ade80',
    isRanged: true,
    isBoss: true,
  },
  boss_belphegor: {
    archetype: 'boss_belphegor',
    name: '심연의 벨페고르',
    title: '사막의 학살자',
    baseHp: 1180,
    baseAtk: 42,
    speed: 2.25,
    attackRange: 2.0,
    aggroRange: 10.5,
    attackCooldownMs: 1050,
    xp: 680,
    gold: 720,
    radius: 0.94,
    bodyColor: '#7c2d12',
    accentColor: '#f97316',
    isBoss: true,
  },
  boss_lucian: {
    archetype: 'boss_lucian',
    name: '혼돈의 군주 루시안',
    title: '심연의 대악마',
    baseHp: 1850,
    baseAtk: 56,
    speed: 2.4,
    attackRange: 5.5,
    aggroRange: 11.5,
    attackCooldownMs: 1150,
    xp: 1200,
    gold: 1400,
    radius: 1.02,
    bodyColor: '#450a0a',
    accentColor: '#fbbf24',
    isRanged: true,
    isBoss: true,
  },
};

const ELITE_AFFIXES = [
  '화염 강화',
  '냉기 강화',
  '번개 강화',
  '초신속',
  '돌가죽',
  '저주받은',
];

export function pickEliteAffix(): string {
  const a = ELITE_AFFIXES[Math.floor(Math.random() * ELITE_AFFIXES.length)];
  const b = ELITE_AFFIXES[Math.floor(Math.random() * ELITE_AFFIXES.length)];
  return a === b ? a : `${a} · ${b}`;
}

const SLOT_BASE_NAMES: Record<DiaEquipSlot, string[]> = {
  weapon: ['브로드소드', '클레이모어', '룬 블레이드', '수정 지팡이', '전투도끼'],
  offhand: ['성기사 방패', '타워 실드', '고대 마도서', '룬 원반'],
  helmet: ['철제 투구', '그레이트 헬름', '왕관', '해골 가면'],
  armor: ['체인 메일', '플레이트 아머', '고딕 플레이트', '아콘 플레이트'],
  ring: ['황동 반지', '루비 반지', '사파이어 반지', '요르단의 반지'],
  amulet: ['성소 목걸이', '별빛 아뮬렛', '고대 부적', '마라의 만화경'],
};

const UNIQUE_NAMES: Record<DiaEquipSlot, string[]> = {
  weapon: ['윈드포스 성검', '그랜드파더 대검', '오큘러스 수정봉', '데스 클리버'],
  offhand: ['헤럴드 오브 자카룸', '스톰실드', '스피리트 모너크'],
  helmet: ['할리퀸 크레스트 샤코', '안다리엘의 두개골', '그리폰의 눈'],
  armor: ['수수께끼 아콘 플레이트', '인내 세이크리드 아머', '탈 라샤의 수호'],
  ring: ['스톤 오브 조던', '불카토스의 결혼 반지', '레이븐 프로스트'],
  amulet: ['마라의 만화경', '하이로드의 진노', '세라핌의 찬가'],
};

const MAGIC_PREFIXES = ['잔혹한', '신성한', '서리빛', '화염의', '번개의', '불멸의', '황금의', '고대의'];

export function generateDiaItem(itemLevel: number, forceRarity?: DiaRarity, magicFindPct = 0): DiaItem {
  const slots: DiaEquipSlot[] = ['weapon', 'offhand', 'helmet', 'armor', 'ring', 'amulet'];
  const slot = slots[Math.floor(Math.random() * slots.length)];

  let rarity: DiaRarity = forceRarity || 'normal';
  if (!forceRarity) {
    const roll = Math.random() * 100;
    const mfBonus = Math.min(35, magicFindPct * 0.25);
    if (roll < 7 + mfBonus * 0.35) rarity = 'unique';
    else if (roll < 22 + mfBonus * 0.6) rarity = 'rare';
    else if (roll < 58 + mfBonus * 0.8) rarity = 'magic';
    else rarity = 'normal';
  }

  const rarityMult = rarity === 'unique' ? 1.85 : rarity === 'rare' ? 1.45 : rarity === 'magic' ? 1.2 : 1.0;
  const baseList = SLOT_BASE_NAMES[slot];
  const baseName = baseList[Math.floor(Math.random() * baseList.length)];
  const prefix = MAGIC_PREFIXES[Math.floor(Math.random() * MAGIC_PREFIXES.length)];

  let name = baseName;
  if (rarity === 'magic') name = `${prefix} ${baseName}`;
  else if (rarity === 'rare') name = `${prefix} 심판의 ${baseName}`;
  else if (rarity === 'unique') {
    const uList = UNIQUE_NAMES[slot];
    name = uList[Math.floor(Math.random() * uList.length)];
  }

  let baseStatKey: DiaItem['baseStatKey'] = 'armor';
  let baseStatLabel = '방어력';
  let baseStatValue = Math.round((8 + itemLevel * 5) * rarityMult);

  if (slot === 'weapon') {
    baseStatKey = 'atk';
    baseStatLabel = '공격력';
    baseStatValue = Math.round((10 + itemLevel * 6) * rarityMult);
  } else if (slot === 'ring') {
    baseStatKey = 'maxHp';
    baseStatLabel = '최대 생명력';
    baseStatValue = Math.round((20 + itemLevel * 12) * rarityMult);
  } else if (slot === 'amulet') {
    baseStatKey = 'maxMp';
    baseStatLabel = '최대 마나';
    baseStatValue = Math.round((16 + itemLevel * 10) * rarityMult);
  }

  const affixPool: Array<{ stat: DiaItemAffix['stat']; label: string; scale: number }> = [
    { stat: 'atk', label: '공격력', scale: 4 },
    { stat: 'armor', label: '방어력', scale: 5 },
    { stat: 'maxHp', label: '생명력', scale: 14 },
    { stat: 'maxMp', label: '마나', scale: 11 },
    { stat: 'crit', label: '치명타율 %', scale: 2.2 },
    { stat: 'lifesteal', label: '생명력 흡수 %', scale: 1.5 },
    { stat: 'magicFind', label: '매직 찬스 %', scale: 6 },
    { stat: 'speed', label: '이동 속도 %', scale: 2.5 },
  ];

  const affixCount = rarity === 'unique' ? 3 : rarity === 'rare' ? 2 : rarity === 'magic' ? 1 : 0;
  const affixes: DiaItemAffix[] = [];
  const used = new Set<string>();
  for (let i = 0; i < affixCount; i++) {
    const pick = affixPool[Math.floor(Math.random() * affixPool.length)];
    if (used.has(pick.stat)) continue;
    used.add(pick.stat);
    const val = Math.max(1, Math.round((pick.scale + itemLevel * pick.scale * 0.32) * (0.85 + Math.random() * 0.35)));
    affixes.push({ label: pick.label, stat: pick.stat, value: val });
  }

  return {
    uid: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name,
    slot,
    rarity,
    itemLevel,
    baseStatLabel,
    baseStatKey,
    baseStatValue,
    affixes,
    sellValue: Math.round((18 + itemLevel * 14) * rarityMult),
  };
}

export function xpRequiredForLevel(level: number): number {
  return Math.round(90 * Math.pow(level, 1.55));
}

export function computePlayerStats(
  heroClass: DiaHeroClass,
  level: number,
  stats: DiaPlayerStats,
  equipped: Partial<Record<DiaEquipSlot, DiaItem>>,
): DiaComputedStats {
  const hero = DIA_HEROES[heroClass];
  let atk = 12 + level * 4 + (hero.isRanged ? stats.ene * 1.45 : stats.str * 1.65) + stats.dex * 0.45;
  let armor = 8 + level * 2 + stats.dex * 0.9 + stats.str * 0.4;
  let maxHp = 95 + level * 18 + stats.vit * 9;
  let maxMp = 55 + level * 10 + stats.ene * 6;
  let critChance = 8 + stats.dex * 0.45;
  let moveSpeed = 4.25;
  let lifesteal = 2;
  let magicFind = 10;

  for (const item of Object.values(equipped)) {
    if (!item) continue;
    if (item.baseStatKey === 'atk') atk += item.baseStatValue;
    else if (item.baseStatKey === 'armor') armor += item.baseStatValue;
    else if (item.baseStatKey === 'maxHp') maxHp += item.baseStatValue;
    else if (item.baseStatKey === 'maxMp') maxMp += item.baseStatValue;

    for (const af of item.affixes) {
      if (af.stat === 'atk') atk += af.value;
      else if (af.stat === 'armor') armor += af.value;
      else if (af.stat === 'maxHp') maxHp += af.value;
      else if (af.stat === 'maxMp') maxMp += af.value;
      else if (af.stat === 'crit') critChance += af.value;
      else if (af.stat === 'lifesteal') lifesteal += af.value;
      else if (af.stat === 'magicFind') magicFind += af.value;
      else if (af.stat === 'speed') moveSpeed += af.value * 0.03;
    }
  }

  return {
    maxHp: Math.round(maxHp),
    maxMp: Math.round(maxMp),
    attackPower: Math.round(atk),
    armor: Math.round(armor),
    critChance: Math.min(75, Math.round(critChance)),
    moveSpeed: Number(Math.min(6.4, moveSpeed).toFixed(2)),
    lifesteal: Math.min(35, Math.round(lifesteal)),
    magicFind: Math.round(magicFind),
  };
}

export function createInitialSave(heroClass: DiaHeroClass = 'kadan'): DiaSaveData {
  const hero = DIA_HEROES[heroClass];
  const starterWeapon: DiaItem = {
    uid: 'starter_weapon',
    name: heroClass === 'celia' ? '초심자의 수정 지팡이' : heroClass === 'ignis' ? '잿빛 화염 룬봉' : heroClass === 'grimli' ? '강철 전투도끼' : '엘윈 수호 성검',
    slot: 'weapon',
    rarity: 'magic',
    itemLevel: 1,
    baseStatLabel: '공격력',
    baseStatKey: 'atk',
    baseStatValue: 14,
    affixes: [{ label: '치명타율 %', stat: 'crit', value: 4 }],
    sellValue: 25,
  };
  const starterArmor: DiaItem = {
    uid: 'starter_armor',
    name: '여행자의 가죽 갑옷',
    slot: 'armor',
    rarity: 'normal',
    itemLevel: 1,
    baseStatLabel: '방어력',
    baseStatKey: 'armor',
    baseStatValue: 12,
    affixes: [],
    sellValue: 18,
  };

  return {
    version: 1,
    heroClass,
    actId: 'act1_elwin',
    level: 1,
    xp: 0,
    gold: 150,
    kills: 0,
    stats: {
      str: hero.baseStr,
      dex: hero.baseDex,
      vit: hero.baseVit,
      ene: hero.baseEne,
      statPoints: 0,
    },
    equipped: {
      weapon: starterWeapon,
      armor: starterArmor,
    },
    inventory: [],
    potions: {
      hp: 6,
      mp: 4,
      rejuv: 2,
    },
    defeatedBosses: [],
  };
}

export function loadDiaSave(): DiaSaveData {
  try {
    const raw = localStorage.getItem(DIA_SAVE_KEY);
    if (!raw) return createInitialSave('kadan');
    const parsed = JSON.parse(raw) as Partial<DiaSaveData>;
    if (!parsed || !parsed.heroClass || !DIA_HEROES[parsed.heroClass]) {
      return createInitialSave('kadan');
    }
    const base = createInitialSave(parsed.heroClass);
    return {
      ...base,
      ...parsed,
      stats: { ...base.stats, ...(parsed.stats || {}) },
      potions: { ...base.potions, ...(parsed.potions || {}) },
      equipped: parsed.equipped || base.equipped,
      inventory: Array.isArray(parsed.inventory) ? parsed.inventory : [],
      defeatedBosses: Array.isArray(parsed.defeatedBosses) ? parsed.defeatedBosses : [],
    };
  } catch {
    return createInitialSave('kadan');
  }
}

export function persistDiaSave(data: DiaSaveData) {
  try {
    localStorage.setItem(DIA_SAVE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}
