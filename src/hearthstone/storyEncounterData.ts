import { getJourneyEpisodeDef } from './kadanJourneyData';

export interface StoryDialogueTurn {
  side: 'LEFT' | 'RIGHT';
  speakerKo: string;
  speakerEn: string;
  textKo: string;
  textEn: string;
}

export interface StoryRelicItem {
  code: string; // e.g. 'PROP-001'
  nameKo: string;
  nameEn: string;
  imageUrl: string;
  descKo: string;
  descEn: string;
  leadInKo: string;
  leadInEn: string;
}

export interface StoryEpisodeEncounterSpec {
  episode: number;
  leftNameKo: string;
  leftNameEn: string;
  leftSpriteUrl: string;
  rightNameKo: string;
  rightNameEn: string;
  rightSpriteUrl: string;
  /** Strictly <= 6 alternating lines summarizing the episode confrontation */
  lines: StoryDialogueTurn[];
  /** Obtainable relic on victory (null if this episode has no item) */
  rewardItem: StoryRelicItem | null;
  /** Spoken when rewardItem is null (character victory ment before ending episode) */
  victoryMentKo: string;
  victoryMentEn: string;
}

const STORY_ITEMS_STORAGE_KEY = 'hero_hs_story_items';

export function getObtainedStoryItems(): Record<string, number> {
  try {
    const raw = localStorage.getItem(STORY_ITEMS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function recordStoryItemObtained(code: string, episode: number): void {
  try {
    const cur = getObtainedStoryItems();
    if (!cur[code]) {
      cur[code] = episode;
      localStorage.setItem(STORY_ITEMS_STORAGE_KEY, JSON.stringify(cur));
      window.dispatchEvent(new Event('snshero:state-changed'));
    }
  } catch {
    // ignore storage quota errors
  }
}

const HD_UPPER_PORTRAIT_FILES = new Set<string>([
  '005_Aqualord.webp',
  '006_Leviathan.webp',
  '010_Poseidon.webp',
  '011_Ignis.webp',
  '013_Belphegor.webp',
  '025_Aeolus.webp',
  '030_Wind_God_Toram.webp',
  '040_Colossus.webp',
  '041_Kadan.webp',
  '045_Gawain.webp',
  '049_Hercul.webp',
  '050_Aleksandar.webp',
  '054_Arachne.webp',
  '060_Death_Knight_Artus.webp',
  '061_Lucian.webp',
  '062_Celia.webp',
  '066_Malfuon.webp',
  '069_Gandar.webp',
  '070_Aila.webp',
  '074_Grimli.webp',
  '080_Ironforge.webp',
  '081_Fenrir.webp',
  '086_Leonar.webp',
  '089_Medusa_Gorgo.webp',
]);

/**
 * Resolves any hero/boss portrait URL to its dedicated 1024px HD transparent RGBA waist-up (`상반신`)
 * cutout so characters render razor-sharp on Retina/desktop screens without leg-crop upscaling.
 */
export function resolveDialogueSpriteUrl(rawUrl: string): string {
  if (!rawUrl) return '/hs-assets/upper-hd/041_Kadan.webp?v=hd20';
  const cleanPath = rawUrl.split('?')[0];
  const fn = cleanPath.split('/').pop() || '';
  if (cleanPath.includes('/hs-assets/characters/cutouts/') && HD_UPPER_PORTRAIT_FILES.has(fn)) {
    return `/hs-assets/upper-hd/${fn}?v=hd20`;
  }
  if (cleanPath.includes('/hs-assets/bosses/')) {
    if (fn === 'kadan_upper.webp') {
      return '/hs-assets/bosses/kadan_upper.webp?v=hd20';
    }
    if (fn) {
      return `/hs-assets/bosses/cutouts/${fn}?v=hd20`;
    }
  }
  return rawUrl;
}

/**
 * 20 Canonical Story Relics (`PROP-001` ~ `PROP-020`) mapped to their exact story episodes.
 * Episodes not in this map have `rewardItem = null` and play the character's Victory Ment instead.
 */
export const STORY_RELICS_BY_EPISODE: Record<number, StoryRelicItem> = {
  1: {
    code: 'PROP-001',
    nameKo: '은빛 단검',
    nameEn: 'Silver Dagger',
    imageUrl: '/hs-assets/items/prop_001.webp',
    descKo:
      '서리 룬이 음각된 순은 검신과 푸른 사파이어가 박힌 맹세의 단검. 달빛과 마나에 반응해 봉인된 기억과 혈통의 진실을 일깨운다.',
    descEn:
      'An heirloom silver blade etched with frost runes and a sapphire crossguard. Its azure glow awakens sealed memories and true lineage.',
    leadInKo: '루시안의 선봉을 막아냈군… 엘윈, 그리고 우리 아이에게 이 맹세의 단검을 남긴다.',
    leadInEn: 'Lucian’s vanguard is held back… Elwin, I leave this oath-bound dagger for our child.',
  },
  2: {
    code: 'PROP-019',
    nameKo: '취선루의 청동 종표',
    nameEn: 'Bronze Bell Medallion',
    imageUrl: '/hs-assets/items/prop_019.webp',
    descKo:
      '일곱 추적자와 순례 성기사 헤르쿨이 오해를 풀고 18년 뒤 별취한 종탑에서의 재회를 맹세하며 나눈 청동 대종의 증표.',
    descEn:
      'A weathered green-patina bronze bell token shared between Hercul and the Seven Pursuers as a vow to reunite eighteen years hence.',
    leadInKo: '불꽃 같은 망치질이었소, 그림리 공! 그리고… 우리 맹세의 증표를 받아 주시오.',
    leadInEn: 'A fiery hammer blow, Master Grimli! Take this bronze token of our solemn oath.',
  },
  3: {
    code: 'PROP-004',
    nameKo: '나인섀도우 코덱스',
    nameEn: 'Nine Shadows Codex',
    imageUrl: '/hs-assets/items/prop_004.webp',
    descKo:
      '안개 절벽의 혈투 끝에 벨페고르의 손아귀에서 지켜낸 고대 비전 고서. 아홉 그림자 술법의 약점과 파훼법이 기록되어 있다.',
    descEn:
      'An iron-clasped arcane grimoire wrested from Belphegor on Mist Cliff, revealing the secret weaknesses of the Nine Shadows.',
    leadInKo: '로비냐드의 희생은 결코 헛되지 않았다… 벨페고르가 남긴 이 비전서를 회수한다!',
    leadInEn: 'Robinyard’s sacrifice was not in vain… We claim the grimoire Belphegor dropped!',
  },
  6: {
    code: 'PROP-016',
    nameKo: '별빛 호흡의 두루마리',
    nameEn: 'Star-Breathing Scroll',
    imageUrl: '/hs-assets/items/prop_016.webp',
    descKo:
      '대현자 말퓨온이 전수한 천문 비전 두루마리. 여섯 스승의 흩어진 무예를 하나의 성진호흡법으로 연결해 마력을 증폭시킨다.',
    descEn:
      'An astral scroll bestowed by Archsage Malfuon, harmonizing six martial disciplines into a single Star-Breathing flow.',
    leadInKo: '여섯 갈래의 기운이 가슴속에서 하나로 이어졌어… 스승님, 이 비전서 감사히 받겠습니다!',
    leadInEn: 'All six techniques now flow as one breath… Thank you for this astral scroll, Master!',
  },
  7: {
    code: 'PROP-003',
    nameKo: '북방 전사의 무쇠 방패',
    nameEn: 'Northern Iron Shield',
    imageUrl: '/hs-assets/items/prop_003.webp',
    descKo:
      '수많은 설원 전장을 견뎌낸 강철 리벳 원형 방패. 묵직한 참나무 결 위에 북방 전사들의 불굴의 신의가 새겨져 있다.',
    descEn:
      'A battle-scarred iron-and-oak round shield forged in the northern tundra, symbolizing unyielding loyalty under siege.',
    leadInKo: '막사를 덮친 배신자들을 모두 제압했어! 전사들이 건네준 이 무쇠 방패, 든든하군.',
    leadInEn: 'The traitors are routed! This iron shield from the northern warriors feels rock-solid.',
  },
  8: {
    code: 'PROP-018',
    nameKo: '적갈기 명마의 은장식 안장',
    nameEn: 'Crimson Mane Saddle',
    imageUrl: '/hs-assets/items/prop_018.webp',
    descKo:
      '폭풍처럼 달리는 적갈기 명마를 위해 은세공과 붉은 가죽으로 제작된 명품 안장과 고삐. 기수와 명마의 호흡을 하나로 묶어준다.',
    descEn:
      'A silver-trimmed crimson leather saddle and braided reins crafted for the legendary storm-swift Crimson Mane steed.',
    leadInKo: '적갈기야, 진정해! 네 자유를 되찾아 주었으니 이제 함께 남쪽으로 달리자!',
    leadInEn: 'Easy, Crimson Mane! You’re free at last—let’s ride south together!',
  },
  9: {
    code: 'PROP-008',
    nameKo: '달빛 약초 (월광초)',
    nameEn: 'Moonlit Herb',
    imageUrl: '/hs-assets/items/prop_008.webp',
    descKo:
      '한밤의 달빛 이슬을 머금고 자라나는 은청색 영초. 깊은 내상과 마독을 정화하는 신비한 치유력을 품고 있다.',
    descEn:
      'A luminous silver-blue medicinal herb bathed in midnight dew, prized for purging dark toxins and mending deep wounds.',
    leadInKo: '오만한 귀공자의 검을 꺾었군… 다행히 품속의 달빛 약초도 무사히 지켜냈어!',
    leadInEn: 'That arrogant noble’s blade is bested… and the Moonlit Herb is still safe in my hands!',
  },
  10: {
    code: 'PROP-020',
    nameKo: '소금 결정 창과 봉인 사슬',
    nameEn: 'Salt-Crystal Spear',
    imageUrl: '/hs-assets/items/prop_020.webp',
    descKo:
      '푸른 마력 스파크가 감도는 소금 결정 창날과 아다만티움 사슬. 불꽃 궁정의 결계를 꿰뚫는 옛 아케 창술사의 유산이다.',
    descEn:
      'A cyan salt-crystal spearhead wrapped in adamantium chains—an ancient Arcane Lancer relic capable of shattering royal wards.',
    leadInKo: '친위 기사단의 포위를 뚫었다! 지하 감옥 입구에 봉인되어 있던 이 푸른 창은…!',
    leadInEn: 'We broke through the Royal Guard! Wait—this glowing cyan spear sealed by the dungeon gate…!',
  },
  12: {
    code: 'PROP-007',
    nameKo: '설강화',
    nameEn: 'Snowdrop Flower',
    imageUrl: '/hs-assets/items/prop_007.webp',
    descKo:
      '혹독한 눈보라와 얼어붙은 대지 위에서도 가장 먼저 봄을 알리며 피어나는 순백의 영초. 스러진 영웅들의 넋을 위로한다.',
    descEn:
      'A pure white blossom that pierces frozen snowfields with gentle ice-blue sparkles, heralding spring between two graves.',
    leadInKo: '황실 불꽃 근위대를 물리쳤다… 보아라, 두 무덤 사이 눈밭에 하얀 설강화가 피어났어.',
    leadInEn: 'The imperial flame guard is routed… Look, a white snowdrop has bloomed between the two graves.',
  },
  13: {
    code: 'PROP-005',
    nameKo: '녹옥 지팡이',
    nameEn: 'Jade Staff',
    imageUrl: '/hs-assets/items/prop_005.webp',
    descKo:
      '푸른 연꽃 모양의 비취 보석이 빛나는 유랑민 연맹 수장의 성물 지팡이. 흩어진 민초들의 신뢰와 대지의 수호를 상징한다.',
    descEn:
      'The sacred emerald-lotus staff of the Nomad Coalition’s leader, channeling protective earth mana and the people’s trust.',
    leadInKo: '노장 레오나르 님의 대련 시험을 통과했어! 이제 이 녹옥 지팡이의 무게를 이어받겠습니다.',
    leadInEn: 'I passed Master Leonar’s trial! I will carry the weight of this Jade Staff with honor.',
  },
  15: {
    code: 'PROP-015',
    nameKo: '네 수문의 자수정 독병',
    nameEn: 'Amethyst Venom Vial',
    imageUrl: '/hs-assets/items/prop_015.webp',
    descKo:
      '메두사 고르고가 노장 레오나르에게 보낸 고농축 보랏빛 사령 사독 병. 역으로 정제하면 치명적인 맹독을 중화하는 만병 해독제의 재료가 된다.',
    descEn:
      'A faceted amethyst vial of necrotic serpent venom sent by Medusa Gorgo—essential for distilling the ultimate antidote.',
    leadInKo: '고르고의 사령 독사들을 물리쳤다! 장원의 아이들을 해독할 자수정 약병도 확보했어!',
    leadInEn: 'Gorgo’s necrotic vipers are defeated—and I’ve secured the amethyst vial to cure the children!',
  },
  17: {
    code: 'PROP-017',
    nameKo: '바람섬 초대장과 비취 옥피리',
    nameEn: 'Wind Isle Invitation & Flute',
    imageUrl: '/hs-assets/items/prop_017.webp',
    descKo:
      '복사꽃 인장이 찍힌 서신과 맑은 음색의 비취 옥피리. 안개 해협의 미로를 가르고 바람 속삭임 섬의 결계를 여는 열쇠다.',
    descEn:
      'A peach-blossom sealed letter paired with a clear-toned jade flute that parts the sea fog around Whispering Wind Isle.',
    leadInKo: '매복 함대를 돌파했군! 갑판 위에 남은 이 복사꽃 서신과 옥피리로 바람섬에 들어간다!',
    leadInEn: 'We broke the ambush fleet! With this blossom letter and jade flute, Wind Isle awaits!',
  },
  23: {
    code: 'PROP-013',
    nameKo: '삼중 봉인패와 비취 열쇠',
    nameEn: 'Tripartite Seal & Jade Key',
    imageUrl: '/hs-assets/items/prop_013.webp',
    descKo:
      '세 조각의 고대 문양이 맞물린 비취 부적과 열쇠. 용의 석굴 깊은 곳, 잠든 성물의 석실 문을 여는 유일한 성물이다.',
    descEn:
      'An interlocking three-part jade talisman and ancient key that unlocks the deepest sealed chamber of Dragon Grotto.',
    leadInKo: '고르고의 사령 망령들을 정화했어… 석굴 제단에서 비취 열쇠가 빛나고 있다!',
    leadInEn: 'Gorgo’s necrotic wraiths are purified… Look, the jade key glows upon the grotto altar!',
  },
  24: {
    code: 'PROP-002',
    nameKo: '드래곤 브레이커 방패',
    nameEn: 'Dragon Breaker Shield',
    imageUrl: '/hs-assets/items/prop_002.webp',
    descKo:
      '눈꽃 성기사단의 전설이 깃든 백은 카이트 실드. 어떠한 용의 브레스와 심연의 마법도 튕겨내는 불멸의 수호 결계를 펼친다.',
    descEn:
      'A legendary silver-and-azure paladin shield bearing the Snowflake Crest, capable of deflecting dragonfire and abyssal curses.',
    leadInKo: '철견대장 바르토를 물리쳤다! 드디어 전설의 성물, 드래곤 브레이커 방패가 내 손에 응답했어!',
    leadInEn: 'Iron Hound Captain Barto is routed! The legendary Dragon Breaker Shield answers my call!',
  },
  27: {
    code: 'PROP-006',
    nameKo: '백유리 불씨 등불',
    nameEn: 'White Glass Ember',
    imageUrl: '/hs-assets/items/prop_006.webp',
    descKo:
      '어떠한 비바람과 흑마술 속에서도 꺼지지 않는 순백의 정화 불꽃. 내궁의 어둠을 밝히고 환술과 저주를 태워 없앤다.',
    descEn:
      'An undying white-gold purifying flame housed in brass and crystal, burning away illusions and shadow curses.',
    leadInKo: '새벽의 깃발을 지켜냈다! 이 순백의 백유리 불씨가 우리의 진격로를 밝혀 줄 거야!',
    leadInEn: 'The dawn banner stands! This pure White Glass Ember will light our march forward!',
  },
  28: {
    code: 'PROP-012',
    nameKo: '왕좌의 혈옥 인장',
    nameEn: 'Imperial Throne Seal',
    imageUrl: '/hs-assets/items/prop_012.webp',
    descKo:
      '황금 용 조각과 붉은 혈옥으로 빚어진 정통 왕실의 옥새. 찬탈자 루시안의 거짓 칙령을 무효로 돌리는 결정적 증거다.',
    descEn:
      'The legitimate gold-and-ruby imperial dragon seal, overturning usurper Lucian’s forged royal decrees.',
    leadInKo: '아르투스를 물리치고 평의회 대전각을 탈환했다! 여기, 빼앗겼던 왕좌의 인장이 있어!',
    leadInEn: 'Artus is pushed back and the Council Hall is ours! Here lies the stolen Throne Seal!',
  },
  33: {
    code: 'PROP-011',
    nameKo: '정화된 심연의 핵',
    nameEn: 'Abyssal Core Orb',
    imageUrl: '/hs-assets/items/prop_011.webp',
    descKo:
      '거신마인의 심장부에서 회수한 암흑 마도 구체. 강철 발톱 봉인구 안에 거대한 심연 마력이 소용돌이치고 있다.',
    descEn:
      'A swirling violet mana core extracted from the swamp colossus, contained within dark-iron sealing claws.',
    leadInKo: '고대 본드래곤을 격파하고 검은 성채 대성문을 열었어! 폭주하던 심연의 핵을 봉인한다!',
    leadInEn: 'The Ancient Bone Dragon falls and the Citadel Gate opens! Sealing this unstable Abyssal Core!',
  },
  35: {
    code: 'PROP-014',
    nameKo: '흑요석 마검 파편',
    nameEn: 'Obsidian Greatsword',
    imageUrl: '/hs-assets/items/prop_014.webp',
    descKo:
      '숙적 데스나이트 아르투스가 휘두르던 칠흑의 대검. 붉은 룬 혈맥이 새겨진 검신에 굴복하지 않는 무인의 집념이 서려 있다.',
    descEn:
      'A jagged black-obsidian greatsword veined with crimson runes, bearing the fierce resolve of rival Death Knight Artus.',
    leadInKo: '안개 속 진검승부는 내 승리다, 아르투스… 땅에 꽂힌 이 흑요석 대검이 오늘을 기억할 것이다.',
    leadInEn: 'This duel in the mist is mine, Artus… Your fallen Obsidian Greatsword marks our clash.',
  },
  36: {
    code: 'PROP-010',
    nameKo: '십자 성흔의 지도',
    nameEn: 'Cross-Scar Star Map',
    imageUrl: '/hs-assets/items/prop_010.webp',
    descKo:
      '별빛 기록실 깊숙이 숨겨져 있던 고대 양피지 성도. 대륙의 지맥과 최후의 결전지 파멸의 제단으로 향하는 길을 가리킨다.',
    descEn:
      'An ancient parchment star-chart from the Starlight Archive, revealing the ley-line path to the Altar of Ruin.',
    leadInKo: '흑요석 결계 수호기사를 돌파했다! 제단 위에 펼쳐진 이것이 바로… 십자 흉터의 지도!',
    leadInEn: 'The Obsidian Gate guardian falls! Spread across the altar—it’s the Cross-Scar Star Map!',
  },
  38: {
    code: 'PROP-009',
    nameKo: '세 개의 명주 봉인서',
    nameEn: 'Three Silk Seals',
    imageUrl: '/hs-assets/items/prop_009.webp',
    descKo:
      '적·청·금 삼색 매듭으로 봉인된 세 두루마리 성서. 심연화신 루시안의 불멸 주술을 영원히 잠재우는 선대 영웅들의 유산이다.',
    descEn:
      'Three sacred silk scrolls bound in crimson, azure, and gold cords—sealing away Abyss-Avatar Lucian’s dark immortality forever.',
    leadInKo: '끝났다, 루시안! 부모님과 이그니스, 모든 전우의 염원이 담긴 세 개의 명주 봉인을 완성한다!',
    leadInEn: 'It is over, Lucian! With everyone’s wishes united, the Three Silk Seals are complete!',
  },
};

type CompactDialogueSeed = {
  leftNameEn: string;
  rightNameEn: string;
  lines: [side: 'L' | 'R', ko: string, en: string][];
  victoryKo: string;
  victoryEn: string;
};

const EPISODE_DIALOGUE_SEEDS: Record<number, CompactDialogueSeed> = {
  0: {
    leftNameEn: 'Paladin Kadan',
    rightNameEn: 'Scarecrow Bot',
    lines: [
      ['L', '좋아, 엘윈 수련장의 훈련용 허수아비 로봇이군! 오늘 기초 실전을 확실히 익혀 볼까?', 'All right, the Elwin Training Grounds Scarecrow Bot! Let’s master the basics of card combat!'],
      ['R', '삐빅— 훈련 모드 가동! 체력 10 베이직 덱으로 도발과 공격의 기본기를 시험합니다!', 'BEEP— Training mode online! Testing your Taunt and attack fundamentals with 10 Health!'],
      ['L', '초록 테두리가 켜진 카드를 내고, 다음 턴에 적 영웅 체력을 0으로 만들면 승리야!', 'Play green-glowing cards, then strike next turn to drop the enemy Hero’s Health to zero!'],
      ['R', '준비 완료! 망설이지 말고 카드를 소환해 정면으로 부딪쳐 보십시오, 모험가님!', 'Ready for combat! Summon your minions and strike head-on, Adventurer!'],
    ],
    victoryKo: '훌륭해! 허수아비 로봇 훈련을 완벽히 마쳤어. 이제 제1화 진짜 모험으로 출발하자!',
    victoryEn: 'Well done! Scarecrow Bot training is complete. Now let’s head into Episode 1!',
  },
  1: {
    leftNameEn: 'Paladin Aleksandar',
    rightNameEn: 'Ambitious Lucian',
    lines: [
      ['R', '알렉산다르! 칼을 버리고 무릎 꿇어라. 반역의 죄를 인정하면 엘윈의 목숨만은 살려 두지!', 'Aleksandar! Drop your blade and kneel. Admit the treason, and I may spare Elwin’s life!'],
      ['L', '늑대의 피를 묻히고 왔으나 나는 늑대의 편이 아니다! 거짓 칙령으로 설원 마을을 불태우다니!', 'I bear wolf blood upon my cloak, yet I am no ally of wolves! Framing a frontier village to burn it down!'],
      ['R', '붉은 유리 궁정의 뜻을 거스른 대가다. 저 다리 너머로 단 한 명도 살려 보내지 않겠다!', 'Such is the price of defying the Red Glass Court. None shall cross that bridge alive!'],
      ['L', '내 아내 엘윈과 태어날 아이 ‘카단’은 이미 북방 설원으로 떠났다—은빛 단검의 진실의 룬이 아이를 지킬 걸세!', 'Elwin and our unborn son Kadan are bound for the northern snows—the Silver Dagger’s rune of truth shall guard him!'],
      ['R', '뭐라?! 네놈 혼자서 내 친위 토벌대와 불꽃 창병대를 막겠다는 거냐?!', 'What?! You think one man can hold back my entire punitive force alone?!'],
      ['L', '이 불타는 외나무다리 위에서 네 거짓 야망을 꺾어 주마—봄은 결코 길을 잃지 않을 걸세!', 'Upon this burning bridge I shatter your hollow ambition—spring will never lose its way!'],
    ],
    victoryKo: '엘윈… 아이가 끝까지 버텨 내는 방패처럼 자라, 진실의 길을 걷게 해 다오!',
    victoryEn: 'Elwin… raise our child like a shield that endures, to walk the path of truth!',
  },
  2: {
    leftNameEn: 'Pilgrim Hercul',
    rightNameEn: 'Blacksmith Grimli',
    lines: [
      ['R', '거기 서라, 망토 쓴 기사놈! 항구 고아들을 황궁에 넘기려는 궁정의 충견이냐?!', 'Halt, cloaked knight! Are you another palace hound hunting the harbor orphans?!'],
      ['L', '오해요, 그림리 공! 엘윈의 잿더미에서 반 토막 난 쌍검만 건졌을 뿐, 나는 옛 성기사 헤르쿨이오!', 'A misunderstanding, Master Grimli! From Elwin’s ashes I pulled only broken twin blades—I am Paladin Hercul!'],
      ['R', '흥, 세치 혀가 아니라 쇳덩이로 증명해 봐라! 내 룬 망치를 받아 내기 전엔 못 지나간다!', 'Hmph, prove it against iron, not silver words! None pass before weathering my runic warhammer!'],
      ['L', '좋소! 정정당당히 맞부딪쳐 아이들과 알렉산다르의 핏줄을 지키려는 내 맹세를 증명하리다!', 'Very well! Let an honest clash of arms prove my vow to guard the children and Aleksandar’s lost heir!'],
    ],
    victoryKo: '이제 오해가 풀렸군! 18년 뒤 별취한 종탑에서 반드시 다시 만납시다!',
    victoryEn: 'Our misunderstanding is cleared! Let us reunite at Drunken Bell Tower in eighteen years!',
  },
  3: {
    leftNameEn: 'Leader Gawain',
    rightNameEn: 'Crystalmancer Belphegor',
    lines: [
      ['R', '크하하하! 오합지졸 사냥꾼 놈들, 너희 심장은 내 흑요석 갑옷을 완성할 제물이 될 것이다!', 'Hahaha! Ragtag hunters, your hearts will complete my forbidden obsidian armor!'],
      ['L', '벨페고르! 로비냐드가 목숨과 맞바꿔 부순 흑요석 갑옷의 틈으로 네 숨통을 끊어 주마!', 'Belphegor! Through the obsidian fissure Robinyard cracked with his life, my blade ends you!'],
      ['R', '앞도 못 보는 맹인 검사가 내 마법 결정을 어떻게 베겠다는 거냐!', 'How can a blind swordsman hope to cleave my arcane crystals?!'],
      ['L', '로비냐드의 마지막 화살이 바람을 열었다! 일곱 추적자의 이름으로 널 처단한다!', 'Robinyard’s final arrow parted the storm! In the name of the Seven Pursuers, fall!'],
    ],
    victoryKo: '잘 가라, 로비냐드… 네가 목숨으로 지켜낸 아이는 우리가 끝까지 길러 내겠다.',
    victoryEn: 'Rest well, Robinyard… We will raise the child you saved with our very lives.',
  },
  4: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Imperial Red-Horse Captain',
    lines: [
      ['R', '크하하… 다친 유목민 꼬마를 등에 업고 어디까지 도망칠 수 있을 것 같으냐!', 'Haha… How far did you think you’d run carrying that injured nomad boy?!'],
      ['L', '눈앞에서 피를 흘리는 아이를 버리는 건 부끄러운 짓이라 어머니께 배웠어! 길가메시는 내 손으로 지킨다!', 'Mother taught me it’s shameful to leave a bleeding child behind! I’m protecting Gilgamesh!'],
      ['R', '건방진 촌뜨기 놈! 적마의 발굽 아래 얼음 둑에 같이 수장시켜 주마!', 'Cocky frontier brat! We’ll bury you both beneath red-horse hooves on this icy bank!'],
      ['L', '진흙과 얼음 덩이를 날려 시야를 가린다—펜릴 왕의 기병대가 올 때까지 절대 안 물러서!', 'Mud and ice chunks to blind your steeds—I hold the bank until King Fenrir’s riders arrive!'],
    ],
    victoryKo: '적마 암살대를 물리치고 펜릴 왕의 기병대와 합류했어! 이제 넌 내 형제야, 길가메시!',
    victoryEn: 'The Red-Horse assassins are routed and King Fenrir’s riders arrived! You’re my brother, Gilgamesh!',
  },
  5: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Medusa Gorgo',
    lines: [
      ['R', '호호호, 한 치 앞도 안 보이는 독안개 속에서 보이지 않는 내 칼길을 읽을 수 있겠니?', 'Hohoho! Think a boy can read my unseen blades inside this blinding venom fog?'],
      ['L', '가웨인 스승님과 에올루스 경의 음파의 길을 떠올려… 눈을 감고 빗방울과 공기의 결을 듣는다!', 'Remember Master Gawain and Lord Aeolus’s path of sound… Close your eyes and read every raindrop!'],
      ['R', '입만 살았구나! 사방에서 날아드는 내 사령 독화살을 피해 보시지!', 'Brave words! Let’s see you dodge poison arrows striking from every blind spot!'],
      ['L', '저기다—비바람이 끊기며 공기가 비어 있는 자리! 로비냐드 스승님의 원수를 오늘 갚는다!', 'There—the empty pocket where the storm cuts off! Today I avenge Master Robinyard!'],
    ],
    victoryKo: '폭우 속 독안개가 걷혔어! 아무리 교묘한 암살술도 흔들리지 않는 마음은 뚫지 못해!',
    victoryEn: 'The storm-shroud clears! No assassin’s trick can pierce an unshaken mind!',
  },
  6: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Archsage Malfuon',
    lines: [
      ['R', '카단아, 팔다리의 힘으로만 버티려 드니 여섯 스승의 무예가 서로 충돌하고 있구나.', 'Kadan, forcing strength into your limbs makes all six martial arts clash inside you.'],
      ['L', '제 방패는 제 목숨이 아니라, 등 뒤에서 추위에 떠는 사람들의 온기를 지키기 위함입니다, 스승님.', 'Master, my shield is not for my own life—it guards the warmth of shivering souls behind me.'],
      ['R', '밤하늘의 샛별을 보듯 숨을 비우고 내 영기 환영을 상대로 증명해 보거라!', 'Empty your breath like watching the morning star, and prove it against my astral phantom!'],
      ['L', '별을 들이마시고 대지로 눈송이를 돌려보낸다… 성진호흡으로 전력으로 맞서겠습니다!', 'Breathe in the stars, return snowflakes to the earth… Here I come with Star-Breathing!'],
    ],
    victoryKo: '여섯 갈래 기예가 성진호흡으로 하나로 이어졌어! 이제 어떤 강적 앞에서도 흔들리지 않아!',
    victoryEn: 'All six arts unite into Star-Breathing! My mana will never waver before any foe!',
  },
  7: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Traitor Warlord Bargast',
    lines: [
      ['R', '전통을 깨고 황궁의 미움을 사려 들다니! 내 반역군과 황궁 사절단이 언덕을 포위했다!', 'Breaking northern custom only invites royal wrath! Rebels and palace envoys surround this hill!'],
      ['L', '축제 술잔에 마비 독까지 타고 형제들을 팔아넘기다니! 포로를 베어 공포를 심는 건 기사의 도리가 아니다!', 'Poisoning the feast cups and selling out your blood! A knight never sows fear by slaughtering captives!'],
      ['R', '살아서 내 반역군과 룬 기사단을 막을 수 있다면 어디 막아 봐라!', 'Stop my rebels and the rune knights if you think you can survive!'],
      ['L', '북방 초원의 은혜는 이 방패로 갚는다! 펜릴 왕 님 곁엔 한 발짝도 못 간다!', 'I repay the northern plains with this shield! Not one step closer to King Fenrir!'],
    ],
    victoryKo: '바르가스트의 반역을 진압했다! 북방 천막과 펜릴 왕 님은 무사해!',
    victoryEn: 'Bargast’s mutiny is crushed! The northern camp and King Fenrir are safe!',
  },
  8: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Imperial Noble Ignis',
    lines: [
      ['R', '거기 섰거라! 저 밀가루 도둑 소녀와 거친 검은 적갈기 명마는 우리 몫이다!', 'Halt right there! That flour-thief girl and the wild Crimson Mane steed belong to us!'],
      ['L', '증거도 없이 누명을 씌우다니! 적갈기를 채찍 없이 진정시킨 건 나와 실리아다—힘없는 이들을 건드리지 마라!', 'Framing her without proof! Celia and I calmed Crimson Mane without a whip—hands off the powerless!'],
      ['R', '건방진 떠돌이 놈! 평범한 거지가 아니로군—어디 네 방패로 내 맹공을 버텨 봐라!', 'Insolent drifter! You’re no ordinary beggar—let’s test your shield against my strike!'],
      ['L', '적갈기야, 넌 이미 내 전우야! 실리아, 물러서 있어—진흙 묻은 장화일지언정 죄 없는 이는 반드시 지킨다!', 'Crimson Mane, you’re already my comrade! Stand back, Celia—I always protect the innocent!'],
    ],
    victoryKo: '적갈기의 신뢰도 얻고 실리아와도 인연을 맺었어! 이제 남쪽 왕도로 달려가자!',
    victoryEn: 'We earned Crimson Mane’s trust and met Celia! Now let’s ride south toward the capital!',
  },
  9: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Noble Ignis',
    lines: [
      ['R', '일개 떠돌이 거지가 감히 황실 기사단장의 결투에 난입하다니! 그 녹슨 방패가 네 관짝이 되리라!', 'How dare a street drifter butt into a Royal Knight Commander’s duel?! That rusted shield will be your coffin!'],
      ['L', '이미 이겼다면 왜 쓰러진 패자를 모욕하지?! 황궁 지하의 약초 달빛잎을 걸고 정식으로 붙자!', 'If you already won, why humiliate the fallen?! Wager the Moonlit Herb of the palace vaults and fight me fairly!'],
      ['R', '건방진 눈빛이로군… 백열의 섬광으로 예의범절을 뼛속까지 새겨 주마!', 'Insolent glare… White-hot Flash will carve manners straight into your bones!'],
      ['L', '실리아의 바람이 땅 밑 함정을 걷어 냈어—오만한 화염검을 정면에서 비껴 내 주마!', 'Celia’s breeze cleared your ground-rune trap—I’ll turn that proud flame-blade aside!'],
    ],
    victoryKo: '이상하군… 저 백색 화염 기사단장의 품에서도 내 것과 닮은 은빛 단검의 공명이 느껴졌어.',
    victoryEn: 'Strange… Even that white-flame knight carries a resonance like my Silver Dagger.',
  },
  10: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Chancellor Lucian',
    lines: [
      ['R', '제 발로 호랑이 굴에 들어왔구나, 알렉산다르의 핏줄이여! 충성은 복종으로 증명하는 법이지!', 'So Aleksandar’s whelp walks into the lion’s den! Loyalty is proven by obedience!'],
      ['L', '재상 루시안! 약초원의 환기구로 이미 네 음모를 꿰뚫었다—이셀라 아주머니와 발리안 숙부님을 구하러 왔다!', 'Chancellor Lucian! Your herb-vault vents gave away your plot—I’m here to free Lady Ysela and Uncle Balian!'],
      ['R', '친위 불꽃 기사단이 회랑을 에워쌌다! 네 아비와 똑같이 용암 불길 속에 묻어 주마!', 'Royal Flame Knights seal every hall! You’ll burn to ash in the lava pits just like your father!'],
      ['L', '이셀라 님의 망각 주술은 바람 룬으로 푼다! 아버지의 의지는 결코 죽지 않았어—정면으로 돌파한다!', 'Wind runes will break Ysela’s oblivion hex! My father’s will never died—breaking straight through!'],
    ],
    victoryKo: '친위대의 포위가 뚫렸다! 지금이야, 지하 용암 감옥으로 내려가자!',
    victoryEn: 'The Royal Guard line is broken! Now—straight down to the lava dungeons!',
  },
  11: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Warden Gorgo',
    lines: [
      ['R', '또 만났네, 꼬마 성기사! 죄수 놈들과 함께 이 용암 감옥 다리에서 살아 나갈 생각 마라!', 'We meet again, little paladin! Neither you nor these prisoners will cross the lava bridge alive!'],
      ['L', '메두사 고르고! 발리안 숙부님과 이셀라 아주머니의 열여덟 해 한을 오늘 내 방패로 끊어 내겠다!', 'Medusa Gorgo! Today my shield severs eighteen years of torment for Uncle Balian and Lady Ysela!'],
      ['R', '감히 루시안 경의 감옥을 깨려 들다니! 내 사령 독안개 속에 전부 녹아 버려라!', 'How dare you break Lord Lucian’s prison! Melt away inside my necrotic poison fog!'],
      ['L', '순찰 탑의 룬 렌즈가 돌아가는 삼백 호흡 안에 다리를 건넌다—모두 내 뒤를 따라오세요!', 'Cross within the three hundred breaths of the watchtower’s rune lens—everyone, behind my shield!'],
    ],
    victoryKo: '감옥장 고르고를 제압했어! 발리안 숙부님, 이셀라 아주머니—어서 지상으로 탈출해요!',
    victoryEn: 'Warden Gorgo is down! Uncle Balian, Lady Ysela—let’s escape to the surface!',
  },
  12: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Imperial Flame Guard Captain',
    lines: [
      ['R', '반역자 발리안과 애송이 놈! 성기사단의 옥좌 문양을 내놓고 네 방패째로 잿더미가 되어라!', 'Traitor Balian and his whelp! Surrender the Paladin crest and turn to ash behind that shield!'],
      ['L', '별 호흡으로 방패를 비틀어 칼날의 힘을 대지로 흘려보낸다! 지켜야 할 사람이 있는 한 한 걸음도 안 물러난다!', 'Star-Breathing grounds your blade into the earth! So long as I have loved ones to guard, I never yield!'],
      ['R', '화염 마법진이 성소 숲을 포위했다! 발리안을 끌어내어 한 놈도 살려 두지 마라!', 'Flame circles surround the shrine woods! Drag Balian out and leave none alive!'],
      ['L', '발리안 숙부님이 남기신 마지막 불꽃과 은빛 단검의 맹세—내가 끝까지 이어 간다!', 'Uncle Balian’s final ember and the oath of the Silver Dagger—I carry them to the end!'],
    ],
    victoryKo: '숙부님, 아버지… 두 무덤 사이에 피어난 하얀 설강화를 영원히 잊지 않겠어요.',
    victoryEn: 'Uncle, Father… I will never forget the white snowdrop blooming between your two graves.',
  },
  13: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Veteran Leonar',
    lines: [
      ['R', '크으, 삼나무 숲의 멧돼지 다리 고기는 겉은 바삭하고 속은 녹아내려야 제맛이지! 젊은이, 녹옥 지팡이의 자격을 시험해 볼까?', 'Hah! Forest boar leg tastes best charred crisp outside and tender within! Ready to test your worth for the Jade Staff, lad?'],
      ['L', '알고 있습니다, 레오나르 어르신. 힘이 아니라 약한 이들을 품는 뜻—제 방패로 보여 드리겠습니다!', 'I know, Elder Leonar. It is not brute strength, but sheltering the weak—let my shield prove it!'],
      ['R', '기특한 대답이다! 노장의 창끝 ‘대지의 파쇄격’이 아직 무디지 않음을 몸으로 받아 보거라!', 'Spoken like a true knight! Weather an old veteran’s Earth-Shattering Spear if you can!'],
      ['L', '실리아, 그리고 숲 뒤에 숨은 백색 화염의 기사도 보고 있어요—한 수 정중히 배웁니다, 어르신!', 'Celia and even a white-flame knight watching from the trees witness this—I humbly learn from you!'],
    ],
    victoryKo: '고맙습니다, 레오나르 어르신! 유랑민 연맹의 뜻, 결코 저버리지 않겠습니다!',
    victoryEn: 'Thank you, Elder Leonar! I will never betray the trust of the Nomad Coalition!',
  },
  14: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Abyssal Lake Serpent',
    lines: [
      ['R', '크르르… 고르고의 독기가 호수를 적셨다! 구름돌아오는장원의 피난민들을 물밑으로 끌어내려라!', 'Grrr… Gorgo’s venom stains these waters! Drag the Cloud-Return Manor refugees into the deep!'],
      ['L', '론돌 숙부님의 대지 완충 마법진은 북방 성기사단의 기예와 닮았어! 감히 무고한 피난민들을 노리지 마라!', 'Uncle Rondol’s earth-ward sigils echo the northern paladins! Keep your fangs off these refugees!'],
      ['R', '일흔두 석주 사이의 자욱한 안개 속에서 살아남을 수 있을 것 같으냐!', 'Try surviving inside the thick mist weaving through seventy-two stone pillars!'],
      ['L', '물길은 론돌 숙부님이 막아 주실 거야! 물결을 가르는 방패로 장원의 아이들을 끝까지 지킨다!', 'Uncle Rondol holds the watergate! My shield parts the waves to guard every child at the manor!'],
    ],
    victoryKo: '심연의 수룡들을 물리쳤다! 론돌 숙부님 덕분에 구름돌아오는장원의 사람들은 모두 무사해!',
    victoryEn: 'The abyssal serpents are driven back! Thanks to Uncle Rondol, everyone at the manor is safe!',
  },
  15: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Gorgo’s Necrotic Viper Lord',
    lines: [
      ['R', '치이익— 검은 돛배의 상자가 열렸다! 사령 독사 떼가 노장과 피난민들을 집어삼킨다!', 'Hssss— The black-sailed crates lie open! Necrotic vipers devour the old veteran and his flock!'],
      ['L', '레오나르 할아버지 등에서 검은 피가 흐르고 있어… 더러운 원혼들이 의로운 분을 해치게 둘 순 없어!', 'Dark blood flows from Elder Leonar’s back… I won’t let foul spirits cut down a righteous soul!'],
      ['R', '독기는 이미 장원 홀 전체에 퍼졌다! 모두 잿더미가 될지어다!', 'The venom already fills every corner of this hall! Turn to ash!'],
      ['L', '실리아가 지팡이의 바람으로 독안개를 씻어 냈어—할아버지의 뜻을 이어 지금 베어 넘긴다!', 'Celia’s Jade Staff gale swept the poison fog aside—for Elder Leonar, I strike now!'],
    ],
    victoryKo: '레오나르 어르신, 편히 쉬십시오… 어르신이 지킨 아이들은 제 방패로 영원히 수호하겠습니다.',
    victoryEn: 'Rest in peace, Elder Leonar… My shield will forever guard the children you saved.',
  },
  16: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Crimson Fang Inquisitor Captain',
    lines: [
      ['R', '이그니스! 황실의 영예로운 검을 버리고 반역자 변방 놈과 손을 잡다니!', 'Ignis! Throwing away the honor of a Royal blade to side with this frontier rebel?!'],
      ['L', '칼을 버리는 건 패배가 아니다! 무기는 약한 자들을 위해 폭풍을 막아주는 지붕이라 알렉산다르 스승님이 가르치셨다!', 'Laying down a tyrant’s sword isn’t defeat! A weapon is a roof shielding the weak from the storm!'],
      ['R', '가소로운 궤변이로군! 홍련의 이빨 감찰대가 부두에서 둘 다 끝장내 주마!', 'Pathetic excuses! Our Crimson Fang inquisitors end you both on this pier!'],
      ['L', '이그니스의 순백 화염과 내 서리 방패가 합쳐진 지금, 우리의 첫 형제 협공을 막을 자는 없다!', 'White flame beside my frost shield—nothing stops our first strike as sworn brothers!'],
    ],
    victoryKo: '해냈어, 이그니스! 우리의 첫 형제 협공으로 홍련의 이빨 기습 부대를 완전히 격퇴했다!',
    victoryEn: 'We did it, Ignis! Our first strike as brothers shattered the Crimson Fang ambush!',
  },
  17: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Grand Elder Zephyr',
    lines: [
      ['R', '외부인과 도망친 왕녀는 바람 속삭임 섬에 발을 들일 수 없다! 적선을 침몰시켜라!', 'Outsiders and runaway princesses have no place on Whispering Wind Isle! Sink their ship!'],
      ['L', '티타니아의 전서로 다 알고 있다, 제피르! 국왕 폐하를 유폐하고 비취 결계탑을 루시안에 넘기려 하다니!', 'Titania’s letter exposed it all, Zephyr! Imprisoning the king to hand the Jade Spire to Lucian!'],
      ['R', '비밀을 눈치챘다면 살려 둘 수 없지! 칼날 산호초 해협의 폭풍 해류 속에 침몰해라!', 'Since you know too much, sink beneath the tempest currents of Blade Coral Strait!'],
      ['L', '론돌의 외다리도 아직 녹슬지 않았어! 선상 난전으로 네 봉쇄 함대를 뚫고 바람섬에 닿겠다!', 'Rondol’s sea-legs haven’t rusted a bit! Across your decks we smash straight into Wind Isle!'],
    ],
    victoryKo: '제피르의 봉쇄선을 돌파했다! 안개 너머로 바람 속삭임 섬이 보인다!',
    victoryEn: 'Zephyr’s blockade is broken! Whispering Wind Isle rises beyond the mist!',
  },
  18: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Dark Sanctum Golem',
    lines: [
      ['R', '어둠의 성전 침입자들을 배제하라! 성기사들이 여왕을 시해했다는 진실 외에는 허락하지 않는다!', 'Repel all intruders of the Dark Sanctum! Only the lie that the Paladins slew the Queen may stand!'],
      ['L', '흑요석 벽면에 새겨진 푸른 기억들이 진실을 말하고 있어—여왕님을 시해한 건 제피르와 루시안의 반역이었다!', 'The blue memory-glyphs carved in obsidian tell the truth—Zephyr and Lucian murdered Queen Sylphid!'],
      ['R', '진실에 닿은 자는 살아서 성전 문턱을 넘지 못한다! 흑요석의 심판으로 부서져라!', 'None who touch that truth cross the threshold alive! Shatter beneath the obsidian wrath!'],
      ['L', '종이로 된 역사는 조작되어도 대지의 돌은 거짓을 말하지 않는다—이 방패로 거신을 깨고 진실을 밝힌다!', 'Ink on paper may be forged, yet earth and stone never lie—we shatter this colossus for the truth!'],
    ],
    victoryKo: '암흑 거신을 쓰러뜨리고 여왕님 시해의 진실이 담긴 기억 수정을 손에 넣었어!',
    victoryEn: 'The Dark Colossus fell, and we recovered the memory crystal proving who slew Queen Sylphid!',
  },
  19: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'King Aeolus',
    lines: [
      ['R', '실리아의 눈물과 기억 수정을 믿고 싶지만, 왕국의 운명이 걸린 동맹은 하늘 석교 너머 세 시험으로 증명해야 한다!', 'I wish to trust Celia’s tears and crystal, yet a kingdom’s oath demands clearing the Sky Bridge’s Three Trials!'],
      ['L', '알렉산다르 스승님의 결백과 실리아의 진심을 증명할 수 있다면, 어떤 시련이든 정면으로 받아 내겠습니다!', 'If it clears Master Aleksandar’s honor and proves Celia’s heart, I’ll meet every trial head-on!'],
      ['R', '저 우직한 하체와 대지를 품은 방패술은 틀림없는 알렉산다르의 기예… 허나 복수의 환영마저 깨뜨릴 수 있겠느냐!', 'That unyielding stance and earth-rooted shield are undeniably Aleksandar’s art… Yet can you break even phantoms of vengeance?!'],
      ['L', '이그니스와 실리아가 내 곁에 있습니다—모두의 생명이 걸린 동맹, 제 모든 무예로 증명하겠습니다!', 'Ignis and Celia stand beside me—countless lives rest on this pact, and I’ll prove it with all my strength!'],
    ],
    victoryKo: '하늘 제단의 세 가지 시험을 모두 통과했어! 바람섬 함대가 우리와 함께한다!',
    victoryEn: 'All Three Trials of the Sky Altar are cleared! Wind Isle’s fleet sails with us!',
  },
  20: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Abyss Dragon Leviathan',
    lines: [
      ['R', '크아아아—!! 제피르의 코덱스 흑마나가 심연을 열었다! 저 축제 꽃배 선단을 검은 해일로 삼키겠다!!', 'ROOOAAR—!! Zephyr’s dark codex tore open the deep! A black tsunami shall swallow your flower-ships!!'],
      ['L', '축제 꽃배들이 우리를 살릴 방주야! 론돌 숙부님과 함께 아이들부터 태우고 어둠의 핵을 정면으로 막아 낸다!', 'These festival flower-ships are our arks! Rondol guards the children while I face the dark core head-on!'],
      ['R', '바다 위 모든 인간을 빛 없는 심해의 나락으로 끌어내리겠다!!', 'Every mortal upon these waters shall plunge into the lightless abyss!!'],
      ['L', '실리아가 바람섬의 순풍으로 선단을 받치고 있어—어둠의 핵만 부수면 수호룡은 제정신을 차린다!', 'Celia’s tailwind bears the fleet forward—shatter the dark core and the guardian sea-dragon awakens!'],
    ],
    victoryKo: '리바이어던의 저주가 풀리며 바다가 잠잠해졌어! 전 선단, 본토 해안으로 전진!',
    victoryEn: 'Leviathan’s curse broke and the seas calmed! All ships, onward to the mainland!',
  },
  21: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Red Wolf Inquisitor Captain',
    lines: [
      ['R', '이그니스! 황궁의 은혜를 저버리고 반역자의 하수인이 되다니! 각하의 어명으로 모조리 소각한다!', 'Ignis! Turning on the court for a rebel?! By Lucian’s decree, purge every soul here!'],
      ['L', '피난민의 발을 묶겠다고 무료 진료소와 민간 부두까지 불태우다니—소금 창고 아이들 스무 명은 내가 지킨다!', 'Burning even clinics and fishing piers to trap refugees—I’ll shield all twenty children in the salt vault!'],
      ['R', '승리만이 정의다! 내 붉은 늑대 기사단의 포위를 뚫어 보아라!', 'Victory is the only justice! Try breaking my Red Wolf Knights!'],
      ['L', '이그니스의 순백 화염과 내 방패로 참된 기사의 정의가 무엇인지 똑똑히 새겨 주마!', 'With Ignis’s white flame beside my shield, I’ll carve true knighthood into your armor!'],
    ],
    victoryKo: '붉은 늑대 기사단을 몰아내고 서쪽 소금 창고의 아이들 스무 명을 무사히 구출했다!',
    victoryEn: 'The Red Wolf Knights are routed and all twenty children in the salt vault are safe!',
  },
  22: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Imperial 1st Ironclad Commander',
    lines: [
      ['R', '뭣이?! 조류가 거친 갈매기바위섬 절벽 위에서 서리 룬 포탄이 날아오다니?! 전 포대 사격하라!', 'What?! Frost-rune projectiles from Gullrock Crag?! All ironclad batteries, open fire!'],
      ['L', '기술이란 파괴가 아니라 소중한 이들을 지키는 지혜다—실리아의 안개 뒤에서 그림리 공의 삼중 투석기 조준 완료!', 'Craft is wisdom to protect, not destroy—Grimli’s triple catapults are locked behind Celia’s sea-mist!'],
      ['R', '마나 증기 보일러와 주 포탑이 얼어붙었다! 퇴각 나팔을 울려라!', 'Our mana steam boilers and main turrets are frozen solid! Sound the retreat!'],
      ['L', '론돌의 미풍의날개호가 들어갈 해협을 연다! 사이렌 해협의 철갑선 포대는 오늘 침묵한다!', 'Opening the strait for Rondol’s Wind’s Wing! The Ironclad battery falls silent today!'],
    ],
    victoryKo: '황실 제1철갑선을 무력화하고 사이렌 해협 물길을 활짝 열었어!',
    victoryEn: 'The 1st Ironclad is silenced—Siren Strait is wide open!',
  },
  23: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Gorgo’s Necrotic Wraith Lord',
    lines: [
      ['R', '뱀의 꼬리와 해골의 얼굴로 침입자들의 생기를 삼킨다! 감히 성기사단의 옛 거점을 밟지 마라!', 'Serpent tails and skull masks devour your warmth! Trespass no further in the old Paladin grotto!'],
      ['L', '알렉산다르 스승님과 발리안 숙부님의 작전 일지가 담긴 성역이다—자책하지 마라 이그니스, 지옥의 문을 부술 때다!', 'This grotto holds Aleksandar’s and Balian’s war log—no more guilt, Ignis, let’s shatter hell’s gate!'],
      ['R', '고르고 님의 사령 망령 열두 체가 이 석굴을 지킨다! 비취 열쇠는 못 넘긴다!', 'Gorgo’s twelve wraiths guard these stalactites! You will never claim the jade key!'],
      ['L', '이그니스의 화염과 성진의 빛으로 용의 석굴을 더럽힌 원혼들을 지금 정화한다!', 'Pure flame and starlight purify every spirit defiling Dragon Grotto!'],
    ],
    victoryKo: '사령 망령들을 성불시키고 드래곤 브레이커로 가는 비취 열쇠를 얻었어!',
    victoryEn: 'The wraiths are laid to rest, and we claimed the jade key leading to Dragon Breaker!',
  },
  24: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Iron Hound Captain Barto',
    lines: [
      ['R', '쥐새끼들이 용케도 선대의 보물창고를 찾아냈구나! 그 전설의 방패는 황실 것이다—모조리 박살 내라!', 'So the rats found the ancestral vault! That legendary shield belongs to the throne—crush them!'],
      ['L', '별빛과 비취, 순백 화염의 삼위일체로 되살아난 드래곤 브레이커다! 네 강철 둔기부터 시험해 봐라, 바르토!', 'Reborn by starlight, jade, and white flame—test your steel mace against Dragon Breaker, Barto!'],
      ['R', '일곱 겹의 강철도 내 철견대 둔기 앞에서는 가루가 될 뿐이다!', 'Even sevenfold steel crumbles beneath my Iron Hound mace!'],
      ['L', '별 호흡의 황금 충격파로 네 둔기를 부수고 비밀 수로를 뚫어 황궁으로 진격한다!', 'Star-Breathing’s golden shockwave shatters your mace—clearing the secret conduit to the palace!'],
    ],
    victoryKo: '드래곤 브레이커의 충격파로 바르토와 철견대를 격퇴했어! 이제 지하 수로를 통해 황궁으로 가자!',
    victoryEn: 'Dragon Breaker routed Barto’s Iron Hounds! Onward through the tunnels to the palace!',
  },
  25: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Death Knight Artus',
    lines: [
      ['R', '거짓 혼례로 백성들을 속이는 데 반역자 놈들이 끼어들었군! 주인이 도망칠 동안 내 흑요석 검으로 찢어 주마!', 'Rebels crashing our royal ceremony! While my master withdraws, my obsidian blade will cut you down!'],
      ['L', '실비아 영애 손목의 마비 족쇄를 풀어라! 드래곤 브레이커가 있는 한, 버림받은 꼭두각시 따위에겐 지지 않아!', 'Release Lady Sylvia’s paralyzing shackles! With Dragon Breaker in hand, I won’t yield to a cast-off puppet!'],
      ['R', '감히 황실의 거룩한 혼례식을 망친 대가를 목숨으로 치르게 해 주마!', 'Pay with your life for shattering this grand imperial ceremony!'],
      ['L', '이그니스의 진정한 백색 불꽃이 네 죄악을 밝힌다—실비아 영애를 구출한다!', 'Ignis’s true white flame exposes your sins—Lady Sylvia walks free today!'],
    ],
    victoryKo: '거짓 혼례식을 파쇄하고 실비아 영애를 구했어! 시민들이 성기사단의 귀환을 연호한다!',
    victoryEn: 'The sham wedding is shattered and Lady Sylvia is free! Citizens hail the paladins’ return!',
  },
  26: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Gatekeeper Balthazar',
    lines: [
      ['R', '어리석은 하층민 놈들과 반역자 기사들이여! 황제의 궁정을 더럽힌 대가로 오늘 밤 모조리 베어 넘기마!', 'Foolish rabble and rebel knights! Tonight I cut down everyone defiling the imperial court!'],
      ['L', '발타자르 백작님! 황실 기사는 백성을 지키는 방패라 가르치셨던 스승님이 아니십니까! 고르고의 독기에 세뇌당하신 겁니다!', 'Count Balthazar! Didn’t you teach Ignis a knight is the people’s shield?! Gorgo’s venom is clouding your mind!'],
      ['R', '크으윽… 머릿속에서 뱀의 목소리가 울린다… 태양의 철문을 지나려거든 나를 쓰러뜨려 보아라!', 'Ghhhk… The serpent’s hiss fills my skull… Strike me down if you dare pass the Sun Gate!'],
      ['L', '인간의 영혼을 마력 연료로 삼다니—썩은 살을 도려내듯 저주의 사슬만 끊어 백작님을 되찾겠습니다!', 'Turning human souls into fuel is unforgivable—we shatter only the curse’s chains to save you!'],
    ],
    victoryKo: '뱀 문신의 세뇌가 풀렸어! 발타자르 백작님, 이제 함께 황궁의 새벽을 열어요!',
    victoryEn: 'The serpent curse is broken! Count Balthazar, let’s open the dawn together!',
  },
  27: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Shadow Chief Arachne',
    lines: [
      ['R', '자정의 밤안개 속에서 나무 말 장난감이나 만지작거리며 방심했구나! 평의회 문턱을 밟기 전에 끝내 주마!', 'Dropping your guard over a wooden toy in the midnight mist! You fall before touching the Council steps!'],
      ['L', '전쟁이 끝나면 고향에 돌아가 보리를 심고 길손들을 위한 따뜻한 모닥불을 피울 거다—실리아와 나눈 봄 약속이다!', 'After the war I’ll return home to sow barley and light a warm hearth for travelers—my spring vow to Celia!'],
      ['R', '그림자 자객단 전원 기습! 내일 아침 해를 보지 못하게 만들어라!', 'Shadow assassins, strike! Make sure neither brother sees tomorrow’s sun!'],
      ['L', '목숨을 버릴 생각 마라, 이그니스! 우리는 반드시 살아서 함께 새벽을 맞이한다!', 'Don’t throw your life away, Ignis! Together we survive to greet the dawn!'],
    ],
    victoryKo: '내궁 흑철 자객단을 모두 물리쳤다! 동쪽 하늘이 밝아 오고 있어!',
    victoryEn: 'Every midnight assassin is repelled! Dawn is breaking across the eastern sky!',
  },
  28: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Death Knight Artus',
    lines: [
      ['R', '비취 평의회 심연의 핵이 폭주했다! 네 형제가 목숨을 걸고 뛰어들었어도 부질없는 발악일 뿐!', 'The Jade Council’s Abyssal Core runs wild! Even your brother’s fiery plunge was in vain!'],
      ['L', '이그니스… 네가 남긴 순백의 유리 불씨와 길을 절대 헛되이 하지 않겠다! 비켜라, 아르투스!', 'Ignis… I won’t let your white glass ember or the road you opened be in vain! Stand aside, Artus!'],
      ['R', '그 분노가 네 검을 무디게 할 뿐이다. 내 부러진 흑요석 검을 받아 보아라, 카단!', 'Grief and rage only dull your edge. Meet my obsidian blade, Kadan!'],
      ['L', '분노가 아니라 내 형제의 마지막 온기다! 네 몫까지 세상을 지키며 평의회를 탈환한다!', 'Not rage—my brother’s final warmth! Carrying his torch forward, I reclaim the Jade Council!'],
    ],
    victoryKo: '비취 평의회 대전각을 탈환했어… 이그니스, 네 순백의 불씨는 내가 끝까지 품고 간다.',
    victoryEn: 'The Jade Council Hall is reclaimed… Ignis, I carry your white ember to the very end.',
  },
  29: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Venom Queen Arachne',
    lines: [
      ['R', '해방 선언식이라니 웃기는군! 루시안 각하의 북방 길목은 내가 푼 지하 독기로 피바다가 될 것이다!', 'A Liberation Ceremony? Laughable! My subterranean venom will flood Lucian’s northern road in blood!'],
      ['L', '실리아 품속의 유리 불씨가 검은 늪 ‘네 수문’의 약점을 가리키고 있어! 맹독여왕, 백성들의 희망을 짓밟지 마라!', 'Ignis’s glass ember points straight to the Four Floodgates! Venom Queen, keep your filth off our citizens!'],
      ['R', '내 모든 생명을 불사른 맹독 폭주다! 막을 수 있으면 막아 봐라!', 'I’ve staked my very life on this venom frenzy! Stop me if you dare!'],
      ['L', '이그니스의 따스한 온기와 실리아의 정화 바람이 손끝에 있어—네 악연을 여기서 끊는다!', 'With Ignis’s warmth and Celia’s cleansing wind at our fingertips, your wicked web ends here!'],
    ],
    victoryKo: '아라크네를 완전히 처단하고 독구름을 정화했어! 수도 해방의 함성이 울려 퍼진다!',
    victoryEn: 'Arachne is vanquished and the poison mist is purged! Cheers of liberation ring out!',
  },
  30: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Bargast (Venom Hellfire)',
    lines: [
      ['R', '동서 수문이 뚫렸어도 중앙 주 수문만은 못 뚫는다! 내 최후의 맹독 지옥불로 뼈다귀도 녹여 버리마!', 'Even with East and West gates fallen, the Main Floodgate holds! This toxic hellfire will melt your bones!'],
      ['L', '산성 독무마저 유리 불씨의 거룩한 마나 방벽을 뚫지 못해! 이그니스가 열어 준 길로 간다!', 'Even acid fog can’t pierce the glass ember’s sacred barrier! We charge the path Ignis cleared!'],
      ['R', '네 개의 수문 독기로 대륙 전체를 썩게 만들어 주마!', 'The venom of the Four Gates will rot this entire continent!'],
      ['L', '드래곤 브레이커 방패의 황금 충격파로 주 수문의 핵과 화염 방사기를 박살 내겠다!', 'Dragon Breaker’s golden shockwave shatters both your projector and the Main Gate core!'],
    ],
    victoryKo: '바르가스트의 화염 방사기를 부수고 네 수문의 맹독을 모두 정화했다!',
    victoryEn: 'Bargast’s hellfire projector is shattered and all Four Gates are purified!',
  },
  31: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Goblin King Bogart',
    lines: [
      ['R', '키히힉! 황궁을 뒤집은 애송이와 왕녀님이 흐르는 모래강엔 어쩐 일이신가? 주사위 12를 넘기면 배 백 척, 지면 네 왼팔이다!', 'Kihihi! What brings the palace-breakers to the Shifting Sands? Beat my golden roll of 12 for 100 boats, or forfeit your left arm!'],
      ['L', '자철석을 심어 사기를 치다니! 별 호흡의 충격으로 두 번째 주사위를 반으로 쪼갰다—‘6’과 ‘6’, 그리고 ‘1’, 합은 13이다!', 'Rigging dice with lodestone?! Star-Breathing split the second die in half—six, six, and one makes 13!'],
      ['R', '마, 말도 안 돼! 자석 주사위가 쪼개져 13이 나오다니… 부랑배 놈들아, 모조리 쓸어 버려라!', 'I-Impossible! Splitting a rigged die to roll 13… Guards, cut these cheaters down!'],
      ['L', '이그니스가 남긴 지혜가 피를 아끼려 했지만—약속한 갈대나룻배 백 척을 순순히 내놓아라, 보가트!', 'Ignis’s wisdom tried to spare bloodshed—hand over those hundred reed boats right now, Bogart!'],
    ],
    victoryKo: '총합 13으로 보가트의 도박장을 제압하고 갈대나룻배 백 척을 확보했다!',
    victoryEn: 'With a winning roll of 13, Bogart’s den fell and we claimed 100 reed boats!',
  },
  32: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Nightmare Witch Lilith',
    lines: [
      ['R', '왜 고통스러운 현실로 돌아가려 하니? 이 버드나무 숲의 꿈속에선 어머니와 영원히 함께인데…', 'Why return to a cruel waking world when this willow dream keeps you with Mother forever…?'],
      ['L', '이그니스의 유리 불씨가 경고한다! 실리아, 네 어머니는 결코 도망치라 가르치지 않았다—저건 몽마 릴리스의 덫이다!', 'Ignis’s glass ember flickers in warning! Celia, your mother never taught you to flee—it’s Nightmare Witch Lilith’s trap!'],
      ['R', '어리석은 것! 천박한 갈대 피리 소리로 내 영혼의 셈물을 깨려 들다니!', 'Fools! Trying to shatter my soul-spring with a crude reed flute!'],
      ['L', '어머니는 하늘에서 우리의 승리를 기도하고 계셔—실리아의 맑은 바람과 갈대 피리로 환각을 부순다!', 'Queen Sylphid prays for us from above—our clear gale and reed flute shatter your mirage!'],
    ],
    victoryKo: '갈대 피리 소리가 몽마 릴리스의 환각 결계를 유리처럼 깨뜨렸어! 저 앞에 검은 성채가 보인다!',
    victoryEn: 'The reed flute shattered Lilith’s mirage like glass! The Black Citadel looms ahead!',
  },
  33: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Ancient Bone Dragon',
    lines: [
      ['R', '크아아아—!! 나인섀도우 코덱스로 깨어난 고대 본드래곤의 부식성 브레스를 받아 보아라!', 'ROOOAAR—!! Face the corrosive breath of Ancient Bone Dragons raised by the Nine Shadows Codex!'],
      ['L', '여섯 스승님이 앞장서 길을 여신다! 방패를 겹쳐 동료들의 어깨를 믿고 브레스의 중심축을 하늘로 쳐올린다!', 'Our six masters lead the breach! Locking shields together, I deflect the flame skyward!'],
      ['R', '끓는 용암 해자와 지맥의 역류 앞에서 성채 대성문은 절대 열리지 않는다!', 'Above boiling lava moats and surging leylines, the Citadel gate stays shut forever!'],
      ['L', '여섯 스승님과 실리아, 론돌의 마지막 불꽃이 하나 되었다—검은 성채 대성문을 연다!', 'The final flames of our six masters, Celia, and Rondol strike as one—breaching the Great Gate!'],
    ],
    victoryKo: '고대 본드래곤을 격파하고 검은 성채 대성문의 빗장을 부쉈다! 전군 돌격!',
    victoryEn: 'The Ancient Bone Dragons fell and the Black Citadel gate lies open! Charge!',
  },
  34: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Abyssal Dark Golem Commander',
    lines: [
      ['R', '대륙 붕괴의 룬이 지하 마나를 폭주시켰다! 무너지는 회랑에서 살아서 나갈 구멍은 없다!', 'The Ruin Rune destabilizes the leylines! None escape this collapsing hall alive!'],
      ['L', '그림리 스승님, 론돌 숙부님—안 됩니다! 스승님들과 함께 가지 않으면 제 방패는 의미가 없습니다!', 'Master Grimli, Uncle Rondol—no! Without you all, my shield means nothing!'],
      ['R', '지맥의 기둥과 함께 영원히 생매장당해라!', 'Be buried alive beneath the shattering leyline pillars!'],
      ['L', '살아서 약속을 지키는 게 제자의 도리라 외치셨던 스승님들의 뜻—대륙의 미래를 걸고 이 포위를 돌파한다!', 'Our masters bade us live to keep our promise—for the continent’s future, I break this siege!'],
    ],
    victoryKo: '여섯 스승님의 숭고한 희생으로 붕괴의 통로를 돌파했어… 반드시 루시안을 꺾겠다!',
    victoryEn: 'Through our masters’ noble sacrifice we cleared the collapsing hall… Lucian will fall!',
  },
  35: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Rival Death Knight Artus',
    lines: [
      ['R', '스승들을 무덤에 묻고 온 가련한 고아여… 다섯 분신으로 갈라진 죽음의 미로를 빠져나올 수 있겠느냐!', 'Poor orphan fresh from burying your masters… Think you can escape five shadow-phantoms in this fog?!'],
      ['L', '시각을 버려라! 알렉산다르 스승님은 눈이 가려졌을 때 비로소 대지의 맥박을 들을 수 있다 하셨다!', 'Abandon sight! Master Aleksandar taught that only blind eyes hear the true heartbeat of the earth!'],
      ['R', '망설이는 순간 심장이 꿰뚫릴 것이다. 은빛 단검의 붉은 매듭을 걸고 부딪쳐 와라!', 'Hesitate one heartbeat and your chest is pierced. Come at me with your silver dagger’s red knot!'],
      ['L', '스승님들의 넋이 우리 등 뒤에서 바람을 불어넣고 있어—실리아와 함께 네 진검을 정면으로 받아 낸다!', 'Our masters’ spirits breathe wind at our backs—Celia and I shatter your phantom blades head-on!'],
    ],
    victoryKo: '훌륭한 승부였다, 아르투스… 어긋난 길이었을지라도 네 무인의 긍지는 기억하마.',
    victoryEn: 'A fierce duel, Artus… Though our paths clashed, I’ll remember your warrior’s pride.',
  },
  36: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Obsidian Gate Ward Knight',
    lines: [
      ['R', '나인섀도우의 결계 아래 별빛 기록실의 흑요석 대문은 영원히 닫혀 있다! 한 발도 들이지 마라!', 'Beneath the Nine Shadows ward, the Starlight Archive’s obsidian gate stays sealed forever! Stand back!'],
      ['L', '북방의 눈꽃, 대해의 바람, 황실의 성화, 대지의 방패—선대 영웅들이 남긴 십자 흉터의 지도가 바로 여기다!', 'Northern frost, ocean gale, royal flame, earth shield—the Cross-Scar Map points straight here!'],
      ['R', '네 가지 힘의 지도를 해독해도 파멸의 제단 문턱은 넘지 못한다!', 'Even decoding the Cross-Scar Map won’t carry you past the Altar’s threshold!'],
      ['L', '펜릴 왕이 외곽을 맡아 주셨고 실리아가 곁에 있다—네 가지 힘의 교차점으로 대문을 부순다!', 'King Fenrir holds the perimeter and Celia stands beside me—four powers converge to shatter this gate!'],
    ],
    victoryKo: '흑요석 대문이 산산조각 났다! 이제 루시안이 기다리는 파멸의 옥좌로 간다!',
    victoryEn: 'The obsidian gate shattered! Onward to the Throne of Ruin where Lucian waits!',
  },
  37: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Blood Knight Karnak',
    lines: [
      ['R', '메두사 고르고의 피로 하나 된 백 명의 혈갑병이 옥좌 회랑을 지킨다! 살아서 지나갈 수 있겠느냐!', 'Bound by Medusa Gorgo’s blood, a hundred blood-knights guard this hall! Think you can survive?!'],
      ['L', '펜릴 왕의 백은 늑대들이 외곽을 봉쇄했다! 너희의 피는 타인을 짓밟기 위한 것이나, 이 방패는 약한 자를 지킨 맹세다!', 'King Fenrir’s white wolves seal the outer wall! Your blood tramples the weak; mine is sworn to guard them!'],
      ['R', '거룩한 척 지껄이는 위선자들! 뼈의 혈인검 앞에 산산이 부서져라!', 'Spouting sanctimonious lies! Shatter before my serrated bone greatsword!'],
      ['L', '실리아의 정화 질풍이 핏빛 독무를 걷어 냈다—생명의 구원을 걸고 정면을 돌파한다!', 'Celia’s cleansing gale dispersed the blood-mist—breaking straight through to save the living!'],
    ],
    victoryKo: '혈기사 카르낙과 혈갑병들을 무장 해제하고 파멸의 옥좌 문을 열어젖혔다!',
    victoryEn: 'Blood Knight Karnak is disarmed and the Throne of Ruin doors swing wide open!',
  },
  38: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Abyss Avatar Lucian',
    lines: [
      ['R', '크하하하!! 고르고의 날개와 벨페고르의 뿔, 심연의 권능까지 삼킨 내 앞에서 인간 따위가 무엇을 할 수 있느냐!!', 'BWAHAHA!! With Gorgo’s wings, Belphegor’s horns, and the Abyss itself inside me, what can mere mortals do?!'],
      ['L', '열여덟 해 전의 맹세가 마침내 완성된다! 불타버린 엘윈 마을과 얼어 죽은 백성, 스승님들과 이그니스의 생명으로 왔다!', 'Our eighteen-year vow ends here! I come for burned Elwin, frozen villagers, our masters, and Ignis!'],
      ['R', '네 아비 알렉산다르처럼 부질없는 정의를 외치다 심연의 먼지로 사라져라!!', 'Preach futile justice like your father Aleksandar, and vanish into abyssal dust!!'],
      ['L', '실리아의 바람 칼날과 함께 마지막 핵을 꿰뚫는다—내 등 뒤의 사람은 단 한 줌도 다치게 할 수 없다!', 'With Celia’s wind blade I pierce the final core—you won’t touch a single soul behind me!'],
    ],
    victoryKo: '길고 긴 어둠의 시대가 끝났어… 대륙 위로 마침내 진짜 태양이 떠오른다!',
    victoryEn: 'The long age of shadow is over… True sunlight rises across the continent at last!',
  },
  39: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'Phantom Knight Artus',
    lines: [
      ['R', '기사의… 맹세는 어둠 속에서도 더럽혀지지 않았다… 카단, 네 빛으로 이 끝없는 전장의 악몽을 끝내 다오!', 'A knight’s oath… was never stained inside the dark… End this endless battlefield nightmare with your light, Kadan!'],
      ['L', '아르투스 경—당신은 과거 발리안 숙부님의 친우이자 맹장이었습니다. 알렉산다르 스승님의 ‘별빛의 영혼 해방’으로 사슬을 끊겠습니다!', 'Sir Artus—once Uncle Balian’s friend and proud captain. Let Aleksandar’s Starlight Liberation free your soul!'],
      ['R', '내 검이 마지막 악몽에서 풀려날 수 있는지, 네 방패로 직접 증명해 보여라!', 'Prove with your shield that my blade may finally awaken from this endless dream!'],
      ['L', '실리아와 함께 약속합니다—이 세상은 여전히 목숨을 바쳐 지킬 가치가 있음을 보여주며 안식을 드리겠습니다!', 'Beside Celia, I swear this world was still worth dying for—granting you true knightly rest!'],
    ],
    victoryKo: '편히 잠들어라, 숙적이자 진정한 무인이여… 이제 세상에 평화의 바람이 분다.',
    victoryEn: 'Rest in peace, fierce rival and true knight… A wind of peace now blows across the land.',
  },
  40: {
    leftNameEn: 'Kadan of Elwin',
    rightNameEn: 'King Fenrir (Farewell Spar)',
    lines: [
      ['R', '크하하! 대원수 작위도 황후의 관도 훌훌 털어버리다니—진정 알렉산다르 형제보다 단단한 마음이야!', 'Bwaha! Turning down the Grand Marshal’s crown and the empress’s diadem—your hearts stand firmer than Aleksandar’s!'],
      ['L', '바람섬의 꽃배들이 평화의 무역선이 된 지금, 저는 북방 작은 오두막에서 모닥불을 지키는 사람으로 돌아가겠습니다!', 'Now that flower-ships carry peaceful trade, I’m returning to keep a warm hearth in our small northern cottage!'],
      ['R', '좋다! 북방주를 비우기 전에 긴 겨울을 이겨낸 봄을 축하하며 시원하게 작별 대련 한 판 붙어 보자!', 'Splendid! Before we empty this northern ale, let’s celebrate spring with one roaring farewell spar!'],
      ['L', '기꺼이 받아들이겠습니다, 펜릴 왕님! 긴 겨울을 이겨낸 봄과 살아 있는 대지를 위하여!', 'Gladly, King Fenrir! To the spring that never lost its way, and the living earth beneath us!'],
    ],
    victoryKo: '봄은 결코 길을 잃지 않았다… 엘윈 언덕의 오두막 모닥불 곁에서 모두를 기다릴게.',
    victoryEn: 'Spring never lost its way… I’ll wait beside the warm hearth on Elwin ridge.',
  },
};

export function getStoryEpisodeEncounter(episode: number): StoryEpisodeEncounterSpec {
  const safeEp = Math.max(0, Math.min(40, Math.round(episode || 0)));
  const epKo = getJourneyEpisodeDef(safeEp, true);
  const seed = EPISODE_DIALOGUE_SEEDS[safeEp] || EPISODE_DIALOGUE_SEEDS[1];

  const leftNameKo = epKo.playerHeroSpec.heroNameKo;
  const rightNameKo = epKo.bossHeroSpec.heroNameKo || epKo.bossNameKo;
  const leftNameEn = seed.leftNameEn;
  const rightNameEn = seed.rightNameEn;

  const leftSpriteUrl = resolveDialogueSpriteUrl(epKo.playerHeroSpec.portraitUrl);
  const rightSpriteUrl = resolveDialogueSpriteUrl(
    epKo.bossHeroSpec.portraitUrl || epKo.bossCutoutUrl,
  );

  const lines: StoryDialogueTurn[] = seed.lines.slice(0, 6).map(([side, textKo, textEn]) => ({
    side: side === 'L' ? 'LEFT' : 'RIGHT',
    speakerKo: side === 'L' ? leftNameKo : rightNameKo,
    speakerEn: side === 'L' ? leftNameEn : rightNameEn,
    textKo,
    textEn,
  }));

  return {
    episode: safeEp,
    leftNameKo,
    leftNameEn,
    leftSpriteUrl,
    rightNameKo,
    rightNameEn,
    rightSpriteUrl,
    lines,
    rewardItem: STORY_RELICS_BY_EPISODE[safeEp] || null,
    victoryMentKo: seed.victoryKo,
    victoryMentEn: seed.victoryEn,
  };
}
