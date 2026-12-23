import type {
  ArmorKind,
  ItemKind,
  MobKind,
  NpcKind,
  QuestLang,
  WeaponKind,
  ZoneId,
} from './types';

export const WEAPON_RANKS: WeaponKind[] = [
  'sword1',
  'sword2',
  'axe',
  'morningstar',
  'bluesword',
  'redsword',
  'goldensword',
];

export const ARMOR_RANKS: ArmorKind[] = [
  'clotharmor',
  'leatherarmor',
  'mailarmor',
  'platearmor',
  'redarmor',
  'goldenarmor',
];

export const ENTITY_ID_TO_ITEM: Record<number, ItemKind> = {
  20: 'firefox',
  21: 'clotharmor',
  22: 'leatherarmor',
  23: 'mailarmor',
  24: 'platearmor',
  25: 'redarmor',
  26: 'goldenarmor',
  35: 'flask',
  36: 'burger',
  38: 'firepotion',
  39: 'cake',
  60: 'sword1',
  61: 'sword2',
  62: 'redsword',
  63: 'goldensword',
  64: 'morningstar',
  65: 'axe',
  66: 'bluesword',
};

export interface MobProperty {
  hp: number;
  armor: number;
  weapon: number;
  aggroRange: number;
  attackCooldownMs: number;
  moveSpeedTilesPerSec: number;
  drops: Partial<Record<ItemKind, number>>;
}

export const MOB_PROPERTIES: Record<MobKind, MobProperty> = {
  rat: {
    hp: 25,
    armor: 1,
    weapon: 1,
    aggroRange: 5,
    attackCooldownMs: 950,
    moveSpeedTilesPerSec: 3.1,
    drops: { flask: 40, burger: 10, firepotion: 5 },
  },
  crab: {
    hp: 60,
    armor: 2,
    weapon: 1,
    aggroRange: 5,
    attackCooldownMs: 950,
    moveSpeedTilesPerSec: 2.9,
    drops: { flask: 50, axe: 20, leatherarmor: 10, firepotion: 5 },
  },
  bat: {
    hp: 80,
    armor: 2,
    weapon: 1,
    aggroRange: 6,
    attackCooldownMs: 900,
    moveSpeedTilesPerSec: 3.4,
    drops: { flask: 50, axe: 10, firepotion: 5 },
  },
  goblin: {
    hp: 90,
    armor: 2,
    weapon: 1,
    aggroRange: 6,
    attackCooldownMs: 900,
    moveSpeedTilesPerSec: 3.2,
    drops: { flask: 50, leatherarmor: 20, axe: 10, firepotion: 5 },
  },
  skeleton: {
    hp: 110,
    armor: 2,
    weapon: 2,
    aggroRange: 6,
    attackCooldownMs: 900,
    moveSpeedTilesPerSec: 3.1,
    drops: { flask: 40, mailarmor: 10, axe: 20, firepotion: 5 },
  },
  wizard: {
    hp: 100,
    armor: 2,
    weapon: 6,
    aggroRange: 6,
    attackCooldownMs: 950,
    moveSpeedTilesPerSec: 2.8,
    drops: { flask: 50, platearmor: 20, firepotion: 5 },
  },
  snake: {
    hp: 150,
    armor: 3,
    weapon: 2,
    aggroRange: 6,
    attackCooldownMs: 900,
    moveSpeedTilesPerSec: 3.4,
    drops: { flask: 50, mailarmor: 10, morningstar: 10, firepotion: 5 },
  },
  ogre: {
    hp: 200,
    armor: 3,
    weapon: 2,
    aggroRange: 6,
    attackCooldownMs: 1050,
    moveSpeedTilesPerSec: 2.7,
    drops: { burger: 15, flask: 50, platearmor: 20, morningstar: 20, firepotion: 5 },
  },
  skeleton2: {
    hp: 200,
    armor: 3,
    weapon: 3,
    aggroRange: 6,
    attackCooldownMs: 900,
    moveSpeedTilesPerSec: 3.2,
    drops: { flask: 60, platearmor: 15, bluesword: 15, firepotion: 5 },
  },
  eye: {
    hp: 200,
    armor: 3,
    weapon: 3,
    aggroRange: 7,
    attackCooldownMs: 900,
    moveSpeedTilesPerSec: 3.3,
    drops: { flask: 50, redarmor: 20, redsword: 10, firepotion: 5 },
  },
  spectre: {
    hp: 250,
    armor: 2,
    weapon: 4,
    aggroRange: 7,
    attackCooldownMs: 900,
    moveSpeedTilesPerSec: 3.3,
    drops: { flask: 30, redarmor: 40, redsword: 30, firepotion: 5 },
  },
  deathknight: {
    hp: 250,
    armor: 3,
    weapon: 3,
    aggroRange: 7,
    attackCooldownMs: 850,
    moveSpeedTilesPerSec: 3.4,
    drops: { burger: 90, firepotion: 10 },
  },
  boss: {
    hp: 700,
    armor: 6,
    weapon: 7,
    aggroRange: 9,
    attackCooldownMs: 950,
    moveSpeedTilesPerSec: 3.0,
    drops: { goldensword: 100 },
  },
  // 8 SNSHero Story Campaign Mobs & Bosses
  frostwolf: {
    hp: 55,
    armor: 1,
    weapon: 2,
    aggroRange: 7,
    attackCooldownMs: 880,
    moveSpeedTilesPerSec: 3.5,
    drops: { flask: 50, leatherarmor: 15 },
  },
  crimsonraider: {
    hp: 105,
    armor: 2,
    weapon: 2,
    aggroRange: 7,
    attackCooldownMs: 900,
    moveSpeedTilesPerSec: 3.3,
    drops: { flask: 50, axe: 20, mailarmor: 15 },
  },
  managolem: {
    hp: 220,
    armor: 3,
    weapon: 3,
    aggroRange: 7,
    attackCooldownMs: 1020,
    moveSpeedTilesPerSec: 2.8,
    drops: { flask: 55, morningstar: 20, platearmor: 20 },
  },
  mistassassin: {
    hp: 210,
    armor: 3,
    weapon: 4,
    aggroRange: 8,
    attackCooldownMs: 840,
    moveSpeedTilesPerSec: 3.5,
    drops: { flask: 50, bluesword: 25, redarmor: 15 },
  },
  corsair: {
    hp: 230,
    armor: 3,
    weapon: 4,
    aggroRange: 8,
    attackCooldownMs: 880,
    moveSpeedTilesPerSec: 3.3,
    drops: { burger: 40, redsword: 20, platearmor: 20 },
  },
  palaceguard: {
    hp: 290,
    armor: 4,
    weapon: 5,
    aggroRange: 8,
    attackCooldownMs: 850,
    moveSpeedTilesPerSec: 3.4,
    drops: { burger: 50, redarmor: 25, redsword: 25 },
  },
  swampcolossus: {
    hp: 620,
    armor: 5,
    weapon: 6,
    aggroRange: 10,
    attackCooldownMs: 980,
    moveSpeedTilesPerSec: 2.9,
    drops: { burger: 60, goldenarmor: 40 },
  },
  abyssal_lucian: {
    hp: 850,
    armor: 6,
    weapon: 7,
    aggroRange: 12,
    attackCooldownMs: 900,
    moveSpeedTilesPerSec: 3.1,
    drops: { goldensword: 100 },
  },
  redglass_lancer: {
    hp: 165,
    armor: 3,
    weapon: 3,
    aggroRange: 8,
    attackCooldownMs: 880,
    moveSpeedTilesPerSec: 3.3,
    drops: { flask: 45, redsword: 25, platearmor: 20 },
  },
  obsidian_crystal_golem: {
    hp: 260,
    armor: 4,
    weapon: 4,
    aggroRange: 7,
    attackCooldownMs: 1000,
    moveSpeedTilesPerSec: 2.7,
    drops: { flask: 50, morningstar: 25, platearmor: 25 },
  },
  redhorse_raider: {
    hp: 145,
    armor: 2,
    weapon: 3,
    aggroRange: 8,
    attackCooldownMs: 820,
    moveSpeedTilesPerSec: 3.6,
    drops: { flask: 50, bluesword: 20, mailarmor: 20 },
  },
  necrotic_viper: {
    hp: 155,
    armor: 2,
    weapon: 3,
    aggroRange: 8,
    attackCooldownMs: 800,
    moveSpeedTilesPerSec: 3.5,
    drops: { flask: 55, firepotion: 15, leatherarmor: 15 },
  },
  lake_serpent: {
    hp: 215,
    armor: 3,
    weapon: 4,
    aggroRange: 8,
    attackCooldownMs: 880,
    moveSpeedTilesPerSec: 3.4,
    drops: { burger: 45, bluesword: 25, mailarmor: 20 },
  },
  sand_goblin: {
    hp: 195,
    armor: 2,
    weapon: 4,
    aggroRange: 8,
    attackCooldownMs: 830,
    moveSpeedTilesPerSec: 3.6,
    drops: { burger: 50, axe: 30, leatherarmor: 20 },
  },
  willow_wraith: {
    hp: 240,
    armor: 3,
    weapon: 4,
    aggroRange: 9,
    attackCooldownMs: 860,
    moveSpeedTilesPerSec: 3.4,
    drops: { firepotion: 25, bluesword: 25, redarmor: 20 },
  },
  iron_hound: {
    hp: 310,
    armor: 4,
    weapon: 5,
    aggroRange: 8,
    attackCooldownMs: 920,
    moveSpeedTilesPerSec: 3.1,
    drops: { burger: 45, morningstar: 30, platearmor: 25 },
  },
  bone_drake: {
    hp: 360,
    armor: 5,
    weapon: 6,
    aggroRange: 9,
    attackCooldownMs: 890,
    moveSpeedTilesPerSec: 3.4,
    drops: { burger: 55, redsword: 25, goldenarmor: 15 },
  },
  blood_knight: {
    hp: 400,
    armor: 5,
    weapon: 6,
    aggroRange: 9,
    attackCooldownMs: 840,
    moveSpeedTilesPerSec: 3.4,
    drops: { burger: 55, goldensword: 20, redarmor: 25 },
  },
  boss_artus: {
    hp: 420,
    armor: 4,
    weapon: 5,
    aggroRange: 10,
    attackCooldownMs: 900,
    moveSpeedTilesPerSec: 3.5,
    drops: { burger: 50, goldenarmor: 30, redsword: 20 },
  },
  boss_gorgo: {
    hp: 460,
    armor: 4,
    weapon: 5,
    aggroRange: 10,
    attackCooldownMs: 850,
    moveSpeedTilesPerSec: 3.6,
    drops: { burger: 50, firepotion: 30, bluesword: 20 },
  },
  boss_arachne: {
    hp: 520,
    armor: 4,
    weapon: 6,
    aggroRange: 11,
    attackCooldownMs: 820,
    moveSpeedTilesPerSec: 3.7,
    drops: { burger: 50, redarmor: 25, firepotion: 25 },
  },
  boss_belphegor: {
    hp: 680,
    armor: 5,
    weapon: 6,
    aggroRange: 11,
    attackCooldownMs: 920,
    moveSpeedTilesPerSec: 3.2,
    drops: { burger: 50, redsword: 30, redarmor: 20 },
  },
  boss_leviathan: {
    hp: 720,
    armor: 5,
    weapon: 6,
    aggroRange: 11,
    attackCooldownMs: 940,
    moveSpeedTilesPerSec: 3.3,
    drops: { burger: 50, bluesword: 30, goldenarmor: 20 },
  },
  boss_morgana: {
    hp: 650,
    armor: 4,
    weapon: 7,
    aggroRange: 12,
    attackCooldownMs: 880,
    moveSpeedTilesPerSec: 3.4,
    drops: { burger: 40, firepotion: 35, redsword: 25 },
  },
  boss_gandar: {
    hp: 690,
    armor: 5,
    weapon: 7,
    aggroRange: 12,
    attackCooldownMs: 900,
    moveSpeedTilesPerSec: 3.1,
    drops: { burger: 45, firepotion: 35, goldensword: 20 },
  },
  boss_bogart: {
    hp: 680,
    armor: 4,
    weapon: 7,
    aggroRange: 12,
    attackCooldownMs: 880,
    moveSpeedTilesPerSec: 3.2,
    drops: { burger: 45, firepotion: 30, goldensword: 25 },
  },
  boss_bargast: {
    hp: 710,
    armor: 5,
    weapon: 7,
    aggroRange: 12,
    attackCooldownMs: 880,
    moveSpeedTilesPerSec: 3.3,
    drops: { burger: 45, redsword: 30, redarmor: 25 },
  },
  boss_lilith: {
    hp: 660,
    armor: 4,
    weapon: 7,
    aggroRange: 12,
    attackCooldownMs: 860,
    moveSpeedTilesPerSec: 3.5,
    drops: { burger: 40, firepotion: 35, redsword: 25 },
  },
  boss_barto: {
    hp: 720,
    armor: 6,
    weapon: 6,
    aggroRange: 11,
    attackCooldownMs: 940,
    moveSpeedTilesPerSec: 3.0,
    drops: { burger: 45, bluesword: 30, goldenarmor: 25 },
  },
  boss_bonedragon: {
    hp: 760,
    armor: 6,
    weapon: 7,
    aggroRange: 12,
    attackCooldownMs: 920,
    moveSpeedTilesPerSec: 3.2,
    drops: { burger: 50, redsword: 25, goldenarmor: 25 },
  },
  boss_karnak: {
    hp: 780,
    armor: 6,
    weapon: 8,
    aggroRange: 12,
    attackCooldownMs: 860,
    moveSpeedTilesPerSec: 3.4,
    drops: { burger: 50, redsword: 30, goldensword: 20 },
  },
  npc_fenrir: {
    hp: 800,
    armor: 6,
    weapon: 7,
    aggroRange: 12,
    attackCooldownMs: 880,
    moveSpeedTilesPerSec: 3.4,
    drops: { burger: 50, bluesword: 25, goldenarmor: 25 },
  },
};

export function getWeaponLevel(weapon: WeaponKind): number {
  const idx = WEAPON_RANKS.indexOf(weapon);
  return idx >= 0 ? idx + 1 : 1;
}

export function getArmorLevel(armor: ArmorKind): number {
  if (armor === 'firefox') return 2;
  const idx = ARMOR_RANKS.indexOf(armor);
  return idx >= 0 ? idx + 1 : 1;
}

export function calcMaxHp(armorLevel: number): number {
  return 80 + (armorLevel - 1) * 30;
}

export function randomInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

export function calcDamage(weaponLevel: number, armorLevel: number, bonusAtk = 0): number {
  const dealt = weaponLevel * randomInt(5, 10) + bonusAtk;
  const absorbed = armorLevel * randomInt(1, 3);
  const dmg = dealt - absorbed;
  return dmg <= 0 ? randomInt(1, 3) : dmg;
}

export function isWeapon(kind: ItemKind): kind is WeaponKind {
  return WEAPON_RANKS.includes(kind as WeaponKind);
}

export function isArmor(kind: ItemKind): kind is ArmorKind {
  return ARMOR_RANKS.includes(kind as ArmorKind) || kind === 'firefox';
}

export function getItemSpriteName(kind: ItemKind): string {
  return `item-${kind}`;
}

export function getLootMessage(kind: ItemKind, lang: QuestLang): string {
  const messages: Record<ItemKind, { en: string; ko: string }> = {
    sword1: { en: 'You pick up a basic sword', ko: '기본 검을 주웠습니다' },
    sword2: { en: 'You pick up a steel sword', ko: '강철 검을 획득했습니다!' },
    axe: { en: 'You pick up an axe', ko: '전투 도끼를 획득했습니다!' },
    morningstar: { en: 'You pick up a morning star', ko: '모닝스타를 획득했습니다!' },
    bluesword: { en: 'You pick up a magic sword', ko: '마법의 푸른 검을 획득했습니다!' },
    redsword: { en: 'You pick up a blazing sword', ko: '타오르는 붉은 검을 획득했습니다!' },
    goldensword: { en: 'You pick up the ultimate sword', ko: '궁극의 황금 검을 획득했습니다!' },
    clotharmor: { en: 'You equip a cloth armor', ko: '천 갑옷을 착용했습니다' },
    leatherarmor: { en: 'You equip a leather armor', ko: '가죽 갑옷을 착용했습니다!' },
    mailarmor: { en: 'You equip a mail armor', ko: '사슬 갑옷을 착용했습니다!' },
    platearmor: { en: 'You equip a plate armor', ko: '판금 갑옷을 착용했습니다!' },
    redarmor: { en: 'You equip a ruby armor', ko: '루비 갑옷을 착용했습니다!' },
    goldenarmor: { en: 'You equip a golden armor', ko: '황금 갑옷을 착용했습니다!' },
    firefox: { en: 'You equip the Firefox costume!', ko: '파이어폭스 코스튬을 착용했습니다!' },
    flask: { en: 'You drink a health potion (+40 HP)', ko: '체력 물약을 마셨습니다 (+40 HP)' },
    burger: { en: 'You eat a hearty ration (+100 HP)', ko: '전투 식량을 먹었습니다 (+100 HP)' },
    cake: { en: 'You eat a celebratory cake (+100 HP)', ko: '축하 케이크를 먹었습니다 (+100 HP)' },
    firepotion: { en: 'Star-Breathing Surge! (15s Invincible)', ko: '성진호흡 각성! 15초 무적 상태!' },
  };
  return messages[kind][lang];
}

export const ITEM_LABELS: Record<ItemKind, { en: string; ko: string }> = {
  sword1: { en: 'Wooden Sword', ko: '나무 검' },
  sword2: { en: 'Steel Sword', ko: '강철 검' },
  axe: { en: 'Battle Axe', ko: '전투 도끼' },
  morningstar: { en: 'Morning Star', ko: '모닝스타' },
  bluesword: { en: 'Magic Sword', ko: '마법 검' },
  redsword: { en: 'Blazing Sword', ko: '화염 검' },
  goldensword: { en: 'Golden Sword', ko: '황금 검' },
  clotharmor: { en: 'Cloth Armor', ko: '천 갑옷' },
  leatherarmor: { en: 'Leather Armor', ko: '가죽 갑옷' },
  mailarmor: { en: 'Mail Armor', ko: '사슬 갑옷' },
  platearmor: { en: 'Plate Armor', ko: '판금 갑옷' },
  redarmor: { en: 'Ruby Armor', ko: '루비 갑옷' },
  goldenarmor: { en: 'Golden Armor', ko: '황금 갑옷' },
  firefox: { en: 'Firefox Armor', ko: '파이어폭스 갑옷' },
  flask: { en: 'Health Potion', ko: '체력 물약' },
  burger: { en: 'Field Ration', ko: '전투 식량' },
  cake: { en: 'Cake', ko: '케이크' },
  firepotion: { en: 'Flame Elixir', ko: '화염 비약' },
};

export const MOB_LABELS: Record<MobKind, { en: string; ko: string }> = {
  rat: { en: 'Snow Rat', ko: '설원 들쥐' },
  crab: { en: 'Tide Crab', ko: '해안 거대 게' },
  bat: { en: 'Cavern Bat', ko: '동굴 박쥐' },
  goblin: { en: 'Scout Goblin', ko: '정찰 고블린' },
  skeleton: { en: 'Fallen Guard', ko: '타락 경비병' },
  wizard: { en: 'Dark Warlock', ko: '암흑 흑술사' },
  snake: { en: 'Venom Serpent', ko: '맹독 뱀' },
  ogre: { en: 'Siege Brute', ko: '공성 오우거' },
  skeleton2: { en: 'Bone Knight', ko: '해골 기사' },
  eye: { en: 'Abyss Eye', ko: '심연의 눈' },
  spectre: { en: 'Shadow Wraith', ko: '그림자 망령' },
  deathknight: { en: 'Death Knight', ko: '죽음의 기사' },
  boss: { en: 'Iron Colossus', ko: '강철 거신' },
  frostwolf: { en: 'Frost Wolf', ko: '서리 늑대' },
  crimsonraider: { en: 'Crimson Raider', ko: '붉은 약탈자' },
  managolem: { en: 'Mana Golem', ko: '마력 골렘' },
  mistassassin: { en: 'Mist Assassin', ko: '안개 자객' },
  corsair: { en: 'Siren Corsair', ko: '해협 해적' },
  palaceguard: { en: 'Palace Guard', ko: '황궁 친위병' },
  swampcolossus: { en: 'Swamp Colossus', ko: '검은 늪 거신' },
  abyssal_lucian: { en: 'Abyss Avatar Lucian', ko: '심연화신 루시안' },
  redglass_lancer: { en: 'Red Glass Halberdier', ko: '붉은 유리 창병' },
  obsidian_crystal_golem: { en: 'Obsidian Crystal Golem', ko: '흑요석 결정 거신' },
  redhorse_raider: { en: 'Red-Horse Marauder', ko: '적마 암살기병' },
  necrotic_viper: { en: 'Necrotic Venom Viper', ko: '사령 독사' },
  lake_serpent: { en: 'Abyssal Lake Serpent', ko: '심연의 수룡' },
  sand_goblin: { en: 'Sand-River Goblin Gambler', ko: '모래강 고블린 도박꾼' },
  willow_wraith: { en: 'Willow Mirage Wraith', ko: '버드나무 환각 망령' },
  iron_hound: { en: 'Iron Hound Bruiser', ko: '철견대 철퇴병' },
  bone_drake: { en: 'Ancient Bone Drake', ko: '고대 뼈비룡' },
  blood_knight: { en: 'Blood-Armored Knight', ko: '혈갑병' },
  boss_artus: { en: 'Commander Artus', ko: '토벌대장 아르투스' },
  boss_gorgo: { en: 'Medusa Gorgo', ko: '메두사 고르고' },
  boss_arachne: { en: 'Venom Queen Arachne', ko: '독거미 여왕 아라크네' },
  boss_belphegor: { en: 'Demon Lord Belphegor', ko: '마신 벨페고르' },
  boss_leviathan: { en: 'Abyssal Dragon Leviathan', ko: '심연용 리바이어던' },
  boss_morgana: { en: 'Illusion Witch Morgana', ko: '환각마녀 모르가나' },
  boss_gandar: { en: 'Necromancer Gandar', ko: '사령술사 간다르' },
  boss_bogart: { en: 'Goblin King Bogart', ko: '고블린 왕 보가트' },
  boss_bargast: { en: 'Traitor Warlord Bargast', ko: '반역 맹장 바르가스트' },
  boss_lilith: { en: 'Nightmare Witch Lilith', ko: '나인섀도우 몽마 릴리스' },
  boss_barto: { en: 'Iron Hound Captain Barto', ko: '철견대장 바르토' },
  boss_bonedragon: { en: 'Ancient Bone Dragon', ko: '고대 본드래곤' },
  boss_karnak: { en: 'Blood Knight Karnak', ko: '혈기사 카르낙' },
  npc_fenrir: { en: 'King Fenrir', ko: '북방 패왕 펜릴' },
};

export const NPC_LABELS: Record<NpcKind, { en: string; ko: string }> = {
  guard: { en: 'Paladin Guard', ko: '수호 기사' },
  king: { en: 'Commander', ko: '지휘관' },
  villagegirl: { en: 'Elwin Villager', ko: '엘윈 마을 주민' },
  villager: { en: 'Villager', ko: '주민' },
  coder: { en: 'Tactician', ko: '전술 교관' },
  scientist: { en: 'Alchemist', ko: '연금술사' },
  priest: { en: 'Archsage', ko: '대현자' },
  rick: { en: 'Bard', ko: '음유시인' },
  nyan: { en: 'Spirit Cat', ko: '영혼 고양이' },
  sorcerer: { en: 'Arcane Sage', ko: '비전 현자' },
  agent: { en: 'Shadow Scout', ko: '밀정' },
  octocat: { en: 'Chronicle Keeper', ko: '기록자' },
  beachnpc: { en: 'Harbor Envoy', ko: '항구 사절' },
  forestnpc: { en: 'Seven Pursuers Scout', ko: '추적자 대원' },
  desertnpc: { en: 'Nomad Elder', ko: '유랑민 장로' },
  lavanpc: { en: 'Sanctuary Watcher', ko: '성소 감시자' },
  kaze: { en: 'Scout Kaze', ko: '밀정 카제' },
  aleksandar: { en: 'Paladin Aleksandar', ko: '성기사 알렉산다르' },
  hercul_spar: { en: 'Grandmaster Hercul', ko: '대스승 헤르쿨' },
  gawain: { en: 'Blind Swordsman Gawain', ko: '맹인 검사 가웨인' },
  ysela: { en: 'Ysela', ko: '이셀라' },
};

export const ZONE_LABELS: Record<ZoneId, { en: string; ko: string }> = {
  village: { en: 'Elwin Snowfield', ko: '엘윈 마을·설원' },
  forest: { en: 'Sanctuary & Black Marsh', ko: '고대 성소·검은 늪' },
  beach: { en: 'Mist Lake & Isles', ko: '안개 호수·해협 섬' },
  desert: { en: 'Mistfall Cliff', ko: '미스트폴 절벽' },
  cave: { en: 'Prison & Dragon Cavern', ko: '지하 감옥·용의 석굴' },
  lavaland: { en: 'Red Glass Palace', ko: '붉은 유리 궁전' },
  boss: { en: 'Black Citadel', ko: '최후의 검은 성채' },
};
