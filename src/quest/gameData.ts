import type {
  AchievementDef,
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
    aggroRange: 4,
    attackCooldownMs: 950,
    moveSpeedTilesPerSec: 3.1,
    drops: { flask: 40, burger: 10, firepotion: 5 },
  },
  crab: {
    hp: 60,
    armor: 2,
    weapon: 1,
    aggroRange: 4,
    attackCooldownMs: 950,
    moveSpeedTilesPerSec: 2.9,
    drops: { flask: 50, axe: 20, leatherarmor: 10, firepotion: 5 },
  },
  bat: {
    hp: 80,
    armor: 2,
    weapon: 1,
    aggroRange: 5,
    attackCooldownMs: 900,
    moveSpeedTilesPerSec: 3.4,
    drops: { flask: 50, axe: 10, firepotion: 5 },
  },
  goblin: {
    hp: 90,
    armor: 2,
    weapon: 1,
    aggroRange: 5,
    attackCooldownMs: 900,
    moveSpeedTilesPerSec: 3.2,
    drops: { flask: 50, leatherarmor: 20, axe: 10, firepotion: 5 },
  },
  skeleton: {
    hp: 110,
    armor: 2,
    weapon: 2,
    aggroRange: 5,
    attackCooldownMs: 900,
    moveSpeedTilesPerSec: 3.1,
    drops: { flask: 40, mailarmor: 10, axe: 20, firepotion: 5 },
  },
  wizard: {
    hp: 100,
    armor: 2,
    weapon: 6,
    aggroRange: 5,
    attackCooldownMs: 950,
    moveSpeedTilesPerSec: 2.8,
    drops: { flask: 50, platearmor: 20, firepotion: 5 },
  },
  snake: {
    hp: 150,
    armor: 3,
    weapon: 2,
    aggroRange: 5,
    attackCooldownMs: 900,
    moveSpeedTilesPerSec: 3.4,
    drops: { flask: 50, mailarmor: 10, morningstar: 10, firepotion: 5 },
  },
  ogre: {
    hp: 200,
    armor: 3,
    weapon: 2,
    aggroRange: 5,
    attackCooldownMs: 1050,
    moveSpeedTilesPerSec: 2.7,
    drops: { burger: 10, flask: 50, platearmor: 20, morningstar: 20, firepotion: 5 },
  },
  skeleton2: {
    hp: 200,
    armor: 3,
    weapon: 3,
    aggroRange: 5,
    attackCooldownMs: 900,
    moveSpeedTilesPerSec: 3.2,
    drops: { flask: 60, platearmor: 15, bluesword: 15, firepotion: 5 },
  },
  eye: {
    hp: 200,
    armor: 3,
    weapon: 3,
    aggroRange: 6,
    attackCooldownMs: 900,
    moveSpeedTilesPerSec: 3.3,
    drops: { flask: 50, redarmor: 20, redsword: 10, firepotion: 5 },
  },
  spectre: {
    hp: 250,
    armor: 2,
    weapon: 4,
    aggroRange: 6,
    attackCooldownMs: 900,
    moveSpeedTilesPerSec: 3.3,
    drops: { flask: 30, redarmor: 40, redsword: 30, firepotion: 5 },
  },
  deathknight: {
    hp: 250,
    armor: 3,
    weapon: 3,
    aggroRange: 6,
    attackCooldownMs: 850,
    moveSpeedTilesPerSec: 3.4,
    drops: { burger: 95, firepotion: 5 },
  },
  boss: {
    hp: 700,
    armor: 6,
    weapon: 7,
    aggroRange: 8,
    attackCooldownMs: 950,
    moveSpeedTilesPerSec: 3.0,
    drops: { goldensword: 100 },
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

export function calcDamage(weaponLevel: number, armorLevel: number): number {
  const dealt = weaponLevel * randomInt(5, 10);
  const absorbed = armorLevel * randomInt(1, 3);
  const dmg = dealt - absorbed;
  return dmg <= 0 ? randomInt(0, 3) : dmg;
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
    burger: { en: 'You can haz rat burger (+100 HP)', ko: '쥐 버거를 먹었습니다 (+100 HP)' },
    cake: { en: 'You eat a cake (+100 HP)', ko: '케이크를 먹었습니다 (+100 HP)' },
    firepotion: { en: 'You feel the power of Firefox! (15s Invincible)', ko: '파이어폭스의 힘! 15초 무적 상태!' },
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
  burger: { en: 'Rat Burger', ko: '쥐 버거' },
  cake: { en: 'Cake', ko: '케이크' },
  firepotion: { en: 'Fire Potion', ko: '화염 물약' },
};

export const MOB_LABELS: Record<MobKind, { en: string; ko: string }> = {
  rat: { en: 'Rat', ko: '들쥐' },
  crab: { en: 'Giant Crab', ko: '거대 게' },
  bat: { en: 'Bat', ko: '박쥐' },
  goblin: { en: 'Goblin', ko: '고블린' },
  skeleton: { en: 'Skeleton', ko: '스켈레톤' },
  wizard: { en: 'Wizard', ko: '마법사' },
  snake: { en: 'Snake', ko: '독사' },
  ogre: { en: 'Ogre', ko: '오우거' },
  skeleton2: { en: 'Skeleton Knight', ko: '해골 기사' },
  eye: { en: 'Evil Eye', ko: '사악한 눈' },
  spectre: { en: 'Spectre', ko: '스펙터' },
  deathknight: { en: 'Death Knight', ko: '죽음의 기사' },
  boss: { en: 'Skeleton King', ko: '스켈레톤 킹' },
};

export const NPC_LABELS: Record<NpcKind, { en: string; ko: string }> = {
  guard: { en: 'Village Guard', ko: '마을 경비병' },
  king: { en: 'King', ko: '국왕' },
  villagegirl: { en: 'Village Girl', ko: '마을 소녀' },
  villager: { en: 'Villager', ko: '마을 주민' },
  coder: { en: 'Coder', ko: '개발자' },
  scientist: { en: 'Scientist', ko: '과학자' },
  priest: { en: 'Priest', ko: '사제' },
  rick: { en: 'Rick', ko: '릭' },
  nyan: { en: 'Nyan Cat', ko: '냥 캣' },
  sorcerer: { en: 'Sorcerer', ko: '소서러' },
  agent: { en: 'Agent', ko: '요원' },
  octocat: { en: 'Octocat', ko: '옥토캣' },
  beachnpc: { en: 'Beach Traveler', ko: '해변 여행자' },
  forestnpc: { en: 'Forest Ranger', ko: '숲의 순찰자' },
  desertnpc: { en: 'Desert Nomad', ko: '사막 안내인' },
  lavanpc: { en: 'Volcano Hermit', ko: '화산 은둔자' },
};

export const ZONE_LABELS: Record<ZoneId, { en: string; ko: string }> = {
  village: { en: 'Village', ko: '평화의 마을' },
  forest: { en: 'Dark Forest', ko: '어둠의 숲' },
  beach: { en: 'South Beach', ko: '남쪽 해변' },
  desert: { en: 'Scorching Desert', ko: '작열하는 사막' },
  cave: { en: 'Underground Cave', ko: '지하 동굴' },
  lavaland: { en: 'Volcanic Mountains', ko: '화산 지대' },
  boss: { en: "Skeleton King's Lair", ko: '스켈레톤 킹의 성소' },
};

export const NPC_DIALOGUES: Record<NpcKind, { en: string[]; ko: string[] }> = {
  guard: {
    en: [
      'Hello there',
      "We don't need to see your identification",
      "You are not the player we're looking for",
      'Move along, move along...',
    ],
    ko: [
      '거기 모험가, 안녕한가.',
      '신분증은 따로 검사하지 않네.',
      '자네는 우리가 찾던 그 수상한 자가 아니군.',
      '지나가도 좋네, 어서 가보게...',
    ],
  },
  king: {
    en: [
      "Hi, I'm the King",
      'I run this place',
      'Like a boss',
      'I talk to people',
      'Like a boss',
      'I wear a crown',
      'Like a boss',
      'I do nothing all day',
      'Like a boss',
      'Now leave me alone',
      'Like a boss',
    ],
    ko: [
      '안녕, 짐이 이 나라의 왕이다.',
      '이곳을 전부 다스리지.',
      '보스처럼 말이야.',
      '백성들과 대화도 나누고,',
      '왕관도 멋지게 쓰고 있지.',
      '하루 종일 아무것도 안 하고 쉬지만,',
      '그게 바로 왕의 품격이지.',
      '이제 짐을 혼자 두도록.',
    ],
  },
  villagegirl: {
    en: [
      'Hi there, adventurer!',
      'How do you like this game?',
      "It's all happening in a single web page! Isn't it crazy?",
      'Original BrowserQuest ran on WebSockets; this edition runs 100% in your browser!',
      "I don't know much about it, after all I'm just a program.",
      'Why don\'t you read this <a target="_blank" rel="noopener noreferrer" href="https://hacks.mozilla.org/2012/03/browserquest/">blog post</a> and learn all about it?',
    ],
    ko: [
      '안녕하세요, 모험가님!',
      '이 게임 마음에 드시나요?',
      '웹페이지 하나에서 모든 모험이 펼쳐지다니 정말 놀랍죠?',
      '원작 BrowserQuest의 감성을 서버 없이 브라우저 안에서 완벽히 재현했답니다!',
      '저는 프로그램이라 자세한 원리는 잘 모르지만요.',
      '<a target="_blank" rel="noopener noreferrer" href="https://hacks.mozilla.org/2012/03/browserquest/">Mozilla 기술 블로그</a>에서 원작 이야기도 읽어보세요!',
    ],
  },
  villager: {
    en: [
      'Howdy stranger. Do you like poetry?',
      'Roses are red, violets are blue...',
      'I like hunting rats, and so do you...',
      'The rats are dead, now what to do?',
      'To be honest, I have no clue.',
      'Maybe the forest, could interest you...',
      'or instead, cook a rat stew.',
    ],
    ko: [
      '반가워요 여행자! 시 감상 좋아하시나요?',
      '장미는 붉고 제비꽃은 파랗죠...',
      '나도 쥐 사냥을 좋아하고 당신도 그렇죠...',
      '쥐들을 다 잡았다면 이제 뭘 해야 할까요?',
      '솔직히 말하면 저도 감이 안 잡히네요.',
      '북쪽 숲으로 모험을 떠나보는 건 어떨까요...',
      '아니면 따뜻한 스튜나 한 그릇 끓여 먹죠.',
    ],
  },
  agent: {
    en: [
      'Do not try to bend the sword',
      "That's impossible",
      'Instead, only try to realize the truth...',
      'There is no sword.',
    ],
    ko: [
      '검을 구부리려 하지 마시오.',
      '그것은 불가능한 일이니.',
      '대신 오직 하나의 진실만을 깨달으시오...',
      '원래 검이란 존재하지 않는다는 것을.',
    ],
  },
  rick: {
    en: [
      "We're no strangers to love",
      'You know the rules and so do I',
      "A full commitment's what I'm thinking of",
      "You wouldn't get this from any other guy",
      "I just wanna tell you how I'm feeling",
      'Gotta make you understand',
      'Never gonna give you up',
      'Never gonna let you down',
      'Never gonna run around and desert you',
      'Never gonna make you cry',
      'Never gonna say goodbye',
      'Never gonna tell a lie and hurt you',
    ],
    ko: [
      '우린 사랑이 낯설지 않지',
      '규칙은 너도 알고 나도 알잖아',
      '진심을 다해 약속할게',
      '다른 누구에게선 들을 수 없을 거야',
      '내 진심을 너에게 전하고 싶어',
      '너도 이해하게 될 거야',
      'Never gonna give you up ♪',
      'Never gonna let you down ♪',
      '절대 너를 실망시키거나 떠나지 않을게!',
    ],
  },
  scientist: {
    en: [
      'Greetings.',
      'I am the inventor of these two potions.',
      'The red one will replenish your health points...',
      'The orange one will turn you into a firefox and make you invincible...',
      'But it only lasts for a short while.',
      'So make good use of it!',
      "Now if you'll excuse me, I need to get back to my experiments...",
    ],
    ko: [
      '반갑네, 젊은이.',
      '내가 바로 이 두 가지 물약의 발명가라네.',
      '붉은 물약은 자네의 체력을 즉시 회복시켜 주지...',
      '주황색 물약은 자네를 파이어폭스로 변신시켜 잠시 무적으로 만들어 준다네!',
      '다만 효과 시간은 짧으니,',
      '결정적인 순간에 잘 활용하게나!',
      '그럼 이만 나는 실험으로 돌아가 보겠네...',
    ],
  },
  nyan: {
    en: [
      'nyan nyan nyan nyan nyan',
      'nyan nyan nyan nyan nyan nyan nyan',
      'nyan nyan nyan nyan nyan nyan',
      'nyan nyan nyan nyan nyan nyan nyan nyan',
    ],
    ko: [
      '냥 냥 냥 냥 냥 ♪',
      '냥 냥 냥 냥 냥 냥 냥 ♪',
      '냥 냥 냥 냥 냥 냥 ♪',
      '냥냥냥냥 냥냥냥냥 ♪',
    ],
  },
  priest: {
    en: [
      'Oh, hello, young man.',
      "Wisdom is everything, so I'll share a few guidelines with you.",
      'You are free to go wherever you like in this world',
      'but beware of the many foes that await you.',
      'You can find many weapons and armors by killing enemies.',
      'The tougher the enemy, the higher the potential rewards.',
      'You can also unlock achievements by exploring and hunting.',
      'Click on the trophy icon to see a list of all the achievements.',
      'Please stay a while and enjoy the many surprises of BrowserQuest',
      'Farewell, young friend.',
    ],
    ko: [
      '오, 어서 오게나 젊은 친구.',
      '지혜가 곧 힘이니 몇 가지 조언을 해주겠네.',
      '이 드넓은 세계 어디든 자유롭게 모험할 수 있지만,',
      '곳곳에 도사리는 강력한 마물들을 조심해야 하네.',
      '적을 처치하면 더 강력한 무기와 갑옷을 얻을 수 있지.',
      '강한 적일수록 더 값진 보상을 떨어뜨린다네.',
      '탐험과 사냥으로 다양한 업적도 해금할 수 있으니,',
      '상단의 트로피 아이콘을 눌러 업적 목록을 확인해 보게.',
      'BrowserQuest의 수많은 놀라움을 마음껏 즐기길 바라네.',
      '잘 가게나, 젊은 벗이여.',
    ],
  },
  sorcerer: {
    en: [
      'Ah... I had foreseen you would come to see me.',
      'Well? How do you like my new staff?',
      'Pretty cool, eh?',
      'Where did I get it, you ask?',
      "I understand. It's easy to get envious.",
      'I actually crafted it myself, using my mad wizard skills.',
      'But let me tell you one thing...',
      'There are lots of items in this game.',
      'Some more powerful than others.',
      'In order to find them, exploration is key.',
      'Good luck.',
    ],
    ko: [
      '아... 그대가 나를 찾아올 줄 이미 예견하고 있었네.',
      '어떤가? 내 새 지팡이가 꽤 근사하지 않은가?',
      '어디서 구했냐고 묻는 건가?',
      '충분히 부러울 만하지.',
      '사실 내 비전 마법 실력으로 직접 제작한 것이라네.',
      '하지만 한 가지 분명히 일러두지...',
      '이 세계에는 수많은 장비와 보물이 숨겨져 있네.',
      '그것들을 손에 넣으려면 끊임없이 탐험해야만 하네.',
      '행운을 비네.',
    ],
  },
  octocat: {
    en: [
      'Welcome to BrowserQuest!',
      'Want to see the original source code?',
      'Check out <a target="_blank" rel="noopener noreferrer" href="https://github.com/mozilla/BrowserQuest">the repository on GitHub</a>',
    ],
    ko: [
      'BrowserQuest에 오신 것을 환영합니다!',
      '오리지널 오픈소스 코드가 궁금하신가요?',
      '<a target="_blank" rel="noopener noreferrer" href="https://github.com/mozilla/BrowserQuest">GitHub 공식 저장소</a>에서 확인해 보세요!',
    ],
  },
  coder: {
    en: [
      'Hi! Do you know that you can also play BrowserQuest on your tablet or mobile?',
      "That's the beauty of HTML5!",
      'Try the virtual joystick on the left and attack button on the right!',
    ],
    ko: [
      '안녕! BrowserQuest는 PC뿐만 아니라 스마트폰 세로모드에서도 즐길 수 있답니다!',
      '그게 바로 HTML5의 매력이죠!',
      '왼손 가상 조이스틱과 오른손 공격 버튼, 두 손가락 핀치 줌을 사용해 보세요!',
    ],
  },
  beachnpc: {
    en: [
      "Don't mind me, I'm just here on vacation.",
      'I have to say...',
      'These giant crabs are somewhat annoying.',
      'Could you please get rid of them for me?',
    ],
    ko: [
      '신경 쓰지 마세요, 전 그저 휴가 중이랍니다.',
      '그런데 말이에요...',
      '저 거대한 게들이 좀 성가시군요.',
      '저를 위해 조금만 처치해 주실 수 있나요?',
    ],
  },
  forestnpc: {
    en: [
      'The dark forest ahead is swarming with goblins and skeletons.',
      'Make sure you upgrade your gear before venturing deep north!',
      'Watch out for ogres near the ruins.',
    ],
    ko: [
      '앞쪽 어둠의 숲에는 고블린과 스켈레톤이 우글거립니다.',
      '북쪽으로 깊이 들어가기 전에 장비를 단단히 챙기세요!',
      '유적지 근처의 오우거를 특히 조심하셔야 합니다.',
    ],
  },
  desertnpc: {
    en: [
      'One does not simply walk into these mountains...',
      'An ancient undead lord is said to dwell here.',
      'Nobody knows exactly what he looks like...',
      '...for none has lived to tell the tale.',
      "It's not too late to turn around and go home, kid.",
    ],
    ko: [
      '이 험준한 산맥은 아무나 발을 들일 수 있는 곳이 아니오...',
      '고대의 언데드 군주 스켈레톤 킹이 이곳 너머에 잠들어 있다고 하오.',
      '살아 돌아온 자가 없어 그 모습을 정확히 아는 이가 없소...',
      '지금이라도 마을로 돌아가는 편이 현명할 것이오, 젊은이.',
    ],
  },
  lavanpc: {
    en: [
      'Only warriors clad in ruby or golden armor survive the volcanic heat.',
      'The Skeleton King awaits inside the northern sanctuary!',
    ],
    ko: [
      '루비 갑옷이나 황금 갑옷을 입은 전사만이 이 화산의 열기를 버틸 수 있소.',
      '북쪽 성소 안에서 스켈레톤 킹이 당신을 기다리고 있소!',
    ],
  },
};

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 1, key: 'A_TRUE_WARRIOR', nameEn: 'A True Warrior', nameKo: '진정한 전사', descEn: 'Find a new weapon', descKo: '새로운 무기 획득하기' },
  { id: 2, key: 'INTO_THE_WILD', nameEn: 'Into the Wild', nameKo: '야생 속으로', descEn: 'Venture outside the village', descKo: '마을 밖 세상으로 모험 떠나기' },
  { id: 3, key: 'ANGRY_RATS', nameEn: 'Angry Rats', nameKo: '성난 들쥐들', descEn: 'Kill 10 rats', descKo: '들쥐 10마리 처치하기' },
  { id: 4, key: 'SMALL_TALK', nameEn: 'Small Talk', nameKo: '소소한 대화', descEn: 'Talk to a non-player character', descKo: 'NPC와 대화하기' },
  { id: 5, key: 'FAT_LOOT', nameEn: 'Fat Loot', nameKo: '두둑한 전리품', descEn: 'Get a new armor set', descKo: '새로운 갑옷 획득하기' },
  { id: 6, key: 'UNDERGROUND', nameEn: 'Underground', nameKo: '지하 탐험가', descEn: 'Explore at least one cave', descKo: '지하 동굴 탐험하기' },
  { id: 7, key: 'AT_WORLDS_END', nameEn: "At World's End", nameKo: '세상의 끝에서', descEn: 'Reach the south shore', descKo: '남쪽 해안가 도달하기' },
  { id: 8, key: 'COWARD', nameEn: 'Coward', nameKo: '전략적 후퇴', descEn: 'Successfully escape an enemy', descKo: '적에게서 무사히 도망치기' },
  { id: 9, key: 'TOMB_RAIDER', nameEn: 'Tomb Raider', nameKo: '묘지 도굴꾼', descEn: 'Find the graveyard', descKo: '해골 묘지 발견하기' },
  { id: 10, key: 'SKULL_COLLECTOR', nameEn: 'Skull Collector', nameKo: '해골 수집가', descEn: 'Kill 10 skeletons', descKo: '스켈레톤 10마리 처치하기' },
  { id: 11, key: 'NINJA_LOOT', nameEn: 'Ninja Loot', nameKo: '닌자 루팅', descEn: "Get hold of an item you didn't fight for", descKo: '동료(봇)가 쓰러뜨린 적의 아이템 줍기' },
  { id: 12, key: 'NO_MANS_LAND', nameEn: "No Man's Land", nameKo: '무인지대', descEn: 'Travel through the desert', descKo: '사막 지대 통과하기' },
  { id: 13, key: 'HUNTER', nameEn: 'Hunter', nameKo: '숙련된 사냥꾼', descEn: 'Kill 50 enemies', descKo: '적 50마리 처치하기' },
  { id: 14, key: 'STILL_ALIVE', nameEn: 'Still Alive', nameKo: '불굴의 의지', descEn: 'Revive your character five times', descKo: '5번 부활하기' },
  { id: 15, key: 'MEATSHIELD', nameEn: 'Meatshield', nameKo: '강철 방패', descEn: 'Take 5,000 points of damage', descKo: '누적 피해량 5,000 달성하기' },
  { id: 16, key: 'HOT_SPOT', nameEn: 'Hot Spot', nameKo: '작열하는 곳', descEn: 'Enter the volcanic mountains', descKo: '화산 지대 진입하기' },
  { id: 17, key: 'HERO', nameEn: 'Hero', nameKo: '진정한 영웅', descEn: 'Defeat the final boss', descKo: '최종 보스 스켈레톤 킹 처치하기' },
  { id: 18, key: 'FOXY', nameEn: 'Foxy', nameKo: '폭시', descEn: 'Find the Firefox costume', descKo: '파이어폭스 화염 물약 발견하기', hidden: true },
  { id: 19, key: 'FOR_SCIENCE', nameEn: 'For Science', nameKo: '과학을 위하여', descEn: 'Enter into a portal', descKo: '비밀 포탈/케이크 방 탐험하기', hidden: true },
  { id: 20, key: 'RICKROLLD', nameEn: "Rickroll'd", nameKo: '릭롤 당함', descEn: 'Take some singing lessons', descKo: '릭(Rick)의 노래 끝까지 듣기', hidden: true },
];

export const BOT_DEFINITIONS: Array<{
  id: string;
  name: string;
  armor: ArmorKind;
  weapon: WeaponKind;
  homeZone: ZoneId;
  spawnX: number;
  spawnY: number;
}> = [
  { id: 'bot-aria', name: 'Aria', armor: 'leatherarmor', weapon: 'sword2', homeZone: 'village', spawnX: 30, spawnY: 215 },
  { id: 'bot-kael', name: 'Kael', armor: 'mailarmor', weapon: 'axe', homeZone: 'forest', spawnX: 46, spawnY: 166 },
  { id: 'bot-nora', name: 'Nora', armor: 'clotharmor', weapon: 'sword2', homeZone: 'beach', spawnX: 34, spawnY: 276 },
  { id: 'bot-bram', name: 'Bram', armor: 'platearmor', weapon: 'morningstar', homeZone: 'desert', spawnX: 45, spawnY: 105 },
  { id: 'bot-lyra', name: 'Lyra', armor: 'redarmor', weapon: 'bluesword', homeZone: 'lavaland', spawnX: 52, spawnY: 36 },
  { id: 'bot-finn', name: 'Finn', armor: 'leatherarmor', weapon: 'sword1', homeZone: 'village', spawnX: 20, spawnY: 222 },
  { id: 'bot-sora', name: 'Sora', armor: 'mailarmor', weapon: 'morningstar', homeZone: 'cave', spawnX: 132, spawnY: 215 },
  { id: 'bot-toby', name: 'Toby', armor: 'goldenarmor', weapon: 'redsword', homeZone: 'forest', spawnX: 60, spawnY: 158 },
];

export const BOT_GREETINGS: Record<QuestLang, string[]> = {
  en: [
    'Hey! Good luck out there!',
    'Watch out for the Skeleton King!',
    'Happy hunting, adventurer!',
    'Need a hand with those mobs?',
    'BrowserQuest never gets old!',
    'Found any cool loot yet?',
  ],
  ko: [
    '안녕! 모험에 행운을 빌어!',
    '북쪽 화산의 스켈레톤 킹을 조심해!',
    '오늘도 즐거운 사냥 되세요!',
    '주변 몬스터 잡는 거 도와줄까?',
    '역시 BrowserQuest는 명작이야!',
    '멋진 무기나 갑옷 주웠어?',
  ],
};
