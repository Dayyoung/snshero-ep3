import { PORTRAITS } from './storyCampaign';

export type ArenaQuoteTrigger = 'opening' | 'boss_intro' | 'boss_half' | 'boss_defeat';
export type ArenaQuoteRole = 'ally' | 'villain';

export interface EpisodeArenaQuote {
  episode: number;
  speakerKo: string;
  speakerEn: string;
  role: ArenaQuoteRole;
  trigger: ArenaQuoteTrigger;
  quoteKo: string;
  quoteEn: string;
  portraitUrl: string;
}

export const EPISODE_ARENA_QUOTES: Record<number, EpisodeArenaQuote> = {
  1: {
    episode: 1,
    speakerKo: '엘윈',
    speakerEn: 'Elwin',
    role: 'ally',
    trigger: 'opening',
    quoteKo:
      '아가야, 너는 증오와 복수 때문에 태어나는 것이 아니란다. 다만 어떤 불의와 거짓 앞에서도 비겁하게 고개를 숙이지 않는 사람으로 자라다오.',
    quoteEn:
      'My child, you are not born for hatred or vengeance. Only grow into someone who never bows cowardly before falsehood or injustice.',
    portraitUrl: PORTRAITS.elwin,
  },
  2: {
    episode: 2,
    speakerKo: '가웨인',
    speakerEn: 'Gawain',
    role: 'ally',
    trigger: 'opening',
    quoteKo:
      '우리는 대륙의 그림자 속을 걷는 거친 사냥꾼들이오. 하지만 의로운 영웅의 피가 북풍 속에서 얼어 죽는 꼴은 차마 두고 볼 수 없지.',
    quoteEn:
      'We are rough hunters who walk in the shadows of the continent. Yet we cannot bear to watch a righteous hero’s bloodline freeze in the north wind.',
    portraitUrl: PORTRAITS.gawain,
  },
  3: {
    episode: 3,
    speakerKo: '로비냐드',
    speakerEn: 'Robinyard',
    role: 'ally',
    trigger: 'boss_defeat',
    quoteKo: '형제들이여... 울지 마라. 내 목숨 하나로 괴물을 꺾었으니 남는 장사 아닌가.',
    quoteEn: 'Brothers... do not weep. Trading one life to bring down a monster is a bargain well struck.',
    portraitUrl: PORTRAITS.robinyard,
  },
  4: {
    episode: 4,
    speakerKo: '카단',
    speakerEn: 'Kadan',
    role: 'ally',
    trigger: 'opening',
    quoteKo:
      '누구의 아들이든, 눈앞에서 피를 흘리는 아이를 버려두고 도망치는 것은 부끄러운 짓이라 어머니께 배웠습니다.',
    quoteEn:
      'No matter whose son he is, my mother taught me it is shameful to abandon a bleeding child before your eyes and flee.',
    portraitUrl: PORTRAITS.kadan,
  },
  5: {
    episode: 5,
    speakerKo: '메두사 고르고',
    speakerEn: 'Medusa Gorgo',
    role: 'villain',
    trigger: 'boss_intro',
    quoteKo:
      '너희가 이 북방 구석에 처박혀 있는 동안, 남쪽 붉은 유리 궁정에선 발리안의 아들이 루시안 경의 가장 치명적인 살인귀로 자라나고 있으니!',
    quoteEn:
      'While you rot in this frozen corner of the north, Valian’s son is growing in the Crimson Glass Court as Lord Lucian’s deadliest killer!',
    portraitUrl: PORTRAITS.gorgo,
  },
  6: {
    episode: 6,
    speakerKo: '카단',
    speakerEn: 'Kadan',
    role: 'ally',
    trigger: 'boss_half',
    quoteKo:
      '제 방패는 제 목숨을 지키기 위함이 아니라, 등 뒤에서 추위에 떨고 있는 사람들의 온기를 지키기 위함입니다.',
    quoteEn:
      'My shield does not exist to guard my own life, but to protect the warmth of those shivering behind my back.',
    portraitUrl: PORTRAITS.kadan,
  },
  7: {
    episode: 7,
    speakerKo: '펜릴',
    speakerEn: 'Fenrir',
    role: 'ally',
    trigger: 'opening',
    quoteKo:
      '아이들이 해마다 같은 우물을 놓고 피를 흘리는 비극을 끝내려는 거다. 전통이 무덤의 숫자를 늘리는 핑계에 불과하다면 내 손으로 깨부숴야지.',
    quoteEn:
      'I mean to end the tragedy of children spilling blood over the same well each year. If tradition is merely an excuse to dig more graves, I will shatter it myself.',
    portraitUrl: PORTRAITS.fenrir,
  },
  8: {
    episode: 8,
    speakerKo: '카단',
    speakerEn: 'Kadan',
    role: 'ally',
    trigger: 'opening',
    quoteKo: '이겼다면 더 이상 증명할 게 없잖아. 왜 패자를 모욕하지?',
    quoteEn: 'Once you have won, there is nothing left to prove. Why humiliate the defeated?',
    portraitUrl: PORTRAITS.kadan,
  },
  9: {
    episode: 9,
    speakerKo: '이그니스',
    speakerEn: 'Ignis',
    role: 'villain',
    trigger: 'boss_intro',
    quoteKo:
      '일개 떠돌이 거지가 황실 기사단의 명예로운 결투에 난입하다니, 죽음을 자초하는구나. 그 녹슨 방패가 네 마지막 관짝이 될 것이다!',
    quoteEn:
      'A lowly wandering beggar daring to intrude upon the Royal Knights’ duel invites his own death. That rusted shield will be your final coffin!',
    portraitUrl: PORTRAITS.ignis,
  },
  10: {
    episode: 10,
    speakerKo: '루시안',
    speakerEn: 'Lucian',
    role: 'villain',
    trigger: 'boss_intro',
    quoteKo:
      '훌륭하구나, 이그니스. 네 검에 서린 백색 화염이야말로 우리 황실의 영원한 수호석이다. 하지만 충성은 검끝이 아니라 복종으로 증명하는 법이지.',
    quoteEn:
      'Splendid, Ignis. The white flame on your blade is the eternal wardstone of our court. Yet loyalty is proven not by swordcraft, but by obedience.',
    portraitUrl: PORTRAITS.lucian,
  },
  11: {
    episode: 11,
    speakerKo: '발리안',
    speakerEn: 'Valian',
    role: 'ally',
    trigger: 'boss_defeat',
    quoteKo: '엄지손가락을 그렇게 치켜세우면 불꽃이 네 손목 혈관을 태운단다.',
    quoteEn: 'If you raise your thumb like that, the flame will scorch the veins in your wrist.',
    portraitUrl: PORTRAITS.balian,
  },
  12: {
    episode: 12,
    speakerKo: '루시안',
    speakerEn: 'Lucian',
    role: 'villain',
    trigger: 'boss_intro',
    quoteKo:
      '발리안 경, 비참하게 무너진 돌무더기 속에서 쥐새끼처럼 숨을 헐떡이는 꼴이 참으로 볼만하군! 이셀라를 순순히 내놓고 성기사단의 옥좌 문양을 넘긴다면, 네놈에게 고통 없는 편안한 죽음만은 허락해 주마!',
    quoteEn:
      'What a sight, Lord Valian—gasping like a cornered rat beneath shattered stones! Hand over Ysela and the Paladin Throne Crest, and I shall grant you a painless death!',
    portraitUrl: PORTRAITS.lucian,
  },
  13: {
    episode: 13,
    speakerKo: '카단',
    speakerEn: 'Kadan',
    role: 'ally',
    trigger: 'opening',
    quoteKo:
      '어깨의 상처는 아물지만, 거짓 속에 갇힌 영혼은 영원히 썩어가는 법이다. 나는 원수를 갚으러 남쪽으로 온 게 아니다. 부서진 맹세를 다시 잇기 위해 온 거지.',
    quoteEn:
      'A wound on the shoulder heals, but a soul trapped in lies rots forever. I did not come south for revenge—I came to mend a broken oath.',
    portraitUrl: PORTRAITS.kadan,
  },
  14: {
    episode: 14,
    speakerKo: '론돌',
    speakerEn: 'Rondol',
    role: 'ally',
    trigger: 'boss_defeat',
    quoteKo: '사람이 사람에게 따뜻한 밥을 건네는 데 신분이 무슨 상관이냐? 마셔라, 식으면 맛없다.',
    quoteEn: 'What does rank matter when one human offers another a warm bowl? Drink up before it goes cold.',
    portraitUrl: PORTRAITS.rondol,
  },
  15: {
    episode: 15,
    speakerKo: '레오나르',
    speakerEn: 'Leonar',
    role: 'ally',
    trigger: 'boss_defeat',
    quoteKo: '울지 마라, 얘들아... 늙은 사자는 그저 잠시 눈을 붙이는 것뿐이다...',
    quoteEn: 'Do not cry, little ones... the old lion is merely closing his eyes for a brief rest...',
    portraitUrl: PORTRAITS.leonar,
  },
  16: {
    episode: 16,
    speakerKo: '카단',
    speakerEn: 'Kadan',
    role: 'ally',
    trigger: 'boss_defeat',
    quoteKo: '칼을 버리는 것은 패배가 아니다. 잡았던 손을 비워야만 비로소 진정으로 쥐어야 할 것을 품을 수 있는 법이다.',
    quoteEn: 'Laying down a sword is not defeat. Only by emptying your grip can you hold what truly matters.',
    portraitUrl: PORTRAITS.kadan,
  },
  17: {
    episode: 17,
    speakerKo: '론돌',
    speakerEn: 'Rondol',
    role: 'ally',
    trigger: 'opening',
    quoteKo:
      '하하! 북방의 늑대 녀석이 늙은 바다표범의 심장에 다시 불을 지르는구나. 좋다! 이 론돌의 외다리가 아직 녹슬지 않았음을 증명해 보이마!',
    quoteEn:
      'Haha! This northern wolf stokes fire in an old sea dog’s heart again. Very well—I will prove Rondol’s wooden leg has not rusted yet!',
    portraitUrl: PORTRAITS.rondol,
  },
  18: {
    episode: 18,
    speakerKo: '카단',
    speakerEn: 'Kadan',
    role: 'ally',
    trigger: 'opening',
    quoteKo: '종이로 된 역사는 권력자의 붓끝에 의해 얼마든지 조작되지만, 대지의 돌은 결코 거짓을 말하지 않는 법이다.',
    quoteEn: 'History written on paper can be rewritten by any tyrant’s brush, yet the stones of the earth never lie.',
    portraitUrl: PORTRAITS.kadan,
  },
  19: {
    episode: 19,
    speakerKo: '실리아',
    speakerEn: 'Celia',
    role: 'ally',
    trigger: 'boss_half',
    quoteKo: '아버지! 진실을 보지 못하는 맹목적인 칼날이라면, 제 심장을 먼저 꿰뚫으세요!',
    quoteEn: 'Father! If your blade is too blind to see the truth, then pierce my heart first!',
    portraitUrl: PORTRAITS.celia,
  },
  20: {
    episode: 20,
    speakerKo: '제피르',
    speakerEn: 'Zephyr',
    role: 'villain',
    trigger: 'boss_intro',
    quoteKo: '어리석은 에올루스와 철없는 왕녀여! 바람 속삭임 섬은 오늘부로 신세계를 열어젖힐 거대한 제물이 될 것이다!',
    quoteEn:
      'Foolish Aeolus and naive princess! From this day on, Windwhisper Isle becomes the grand sacrifice to usher in a new world!',
    portraitUrl: PORTRAITS.zephyr,
  },
  21: {
    episode: 21,
    speakerKo: '이그니스',
    speakerEn: 'Ignis',
    role: 'ally',
    trigger: 'opening',
    quoteKo:
      '루시안의 은혜란 무고한 백성들의 고혈을 짜내 만든 모래성에 불과하다. 돌아가서 전해라. 성기사의 방패와 순백의 화염이 곧 황궁의 옥좌를 부수러 갈 것이라고!',
    quoteEn:
      'Lucian’s grace is a sandcastle built on innocent blood. Go back and tell him: the Paladin’s Shield and the White Flame are coming to shatter his throne!',
    portraitUrl: PORTRAITS.ignis,
  },
  22: {
    episode: 22,
    speakerKo: '카단',
    speakerEn: 'Kadan',
    role: 'ally',
    trigger: 'opening',
    quoteKo:
      '스승님께서는 기술이란 파괴가 아니라, 소중한 이들을 지키기 위한 지혜의 발현이라고 가르치셨습니다. 이 투석기는 길을 막아선 폭력을 부수고 사람들을 살릴 문을 여는 열쇠입니다.',
    quoteEn:
      'My master taught me that craft is not for ruin, but wisdom made to protect those we cherish. This catapult is the key that breaks tyranny and opens a path to save lives.',
    portraitUrl: PORTRAITS.kadan,
  },
  23: {
    episode: 23,
    speakerKo: '카단',
    speakerEn: 'Kadan',
    role: 'ally',
    trigger: 'opening',
    quoteKo:
      '자책하지 마라, 이그니스. 숙부님께서 이 지도를 남기신 이유는 네가 과거를 후회하길 바라신 게 아니라, 네 손으로 그 지옥의 문을 부수길 바라셨기 때문이다.',
    quoteEn:
      'Do not blame yourself, Ignis. Your father left this map not for you to mourn the past, but for your own hands to shatter those gates of hell.',
    portraitUrl: PORTRAITS.kadan,
  },
  24: {
    episode: 24,
    speakerKo: '이그니스',
    speakerEn: 'Ignis',
    role: 'ally',
    trigger: 'boss_half',
    quoteKo: '황실의 거짓된 명예를 버리고 참된 속죄를 다짐한 내 영혼의 불꽃으로 이 문을 열겠다.',
    quoteEn:
      'Casting aside false royal honor, I open this seal with the flame of a soul sworn to true atonement.',
    portraitUrl: PORTRAITS.ignis,
  },
  25: {
    episode: 25,
    speakerKo: '루시안',
    speakerEn: 'Lucian',
    role: 'villain',
    trigger: 'boss_intro',
    quoteKo:
      '제국의 백성들이여! 오늘 이 거룩한 혼례를 통해 대륙의 모든 반란의 불씨는 꺼지고, 영원한 황실의 평화가 선포될 것이다! 신부 실비아는 순종의 뜻으로 피의 맹세서에 서명하라!',
    quoteEn:
      'Citizens of the Empire! Today’s sacred wedding extinguishes every ember of rebellion and proclaims eternal imperial peace! Bride Sylvia, sign the blood oath in obedience!',
    portraitUrl: PORTRAITS.lucian,
  },
  26: {
    episode: 26,
    speakerKo: '발타자르 백작',
    speakerEn: 'Count Balthazar',
    role: 'villain',
    trigger: 'boss_intro',
    quoteKo: '명예 따위는 패배자들의 변명일 뿐이다! 힘이야말로 이 제국의 절대적인 법이다!',
    quoteEn: 'Honor is nothing more than an excuse for losers! Power is the only absolute law of this empire!',
    portraitUrl: PORTRAITS.balthazar,
  },
  27: {
    episode: 27,
    speakerKo: '이그니스',
    speakerEn: 'Ignis',
    role: 'ally',
    trigger: 'opening',
    quoteKo:
      '너는 대륙의 백성들을 지킬 방패다. 실리아는 새로운 시대를 이끌 바람의 여왕이고. 하지만 나는 과거의 죄업을 씻어내야 할 황실의 마지막 죄인이다. 만약 내게 무슨 일이 생기거든... 이 불씨를 쥐고 끝까지 살아남아 다오.',
    quoteEn:
      'You are the shield who will guard the people, and Celia the Wind Queen of a new era. I am the last sinner of the court who must burn away old guilt—if I fall, hold this ember and survive.',
    portraitUrl: PORTRAITS.ignis,
  },
  28: {
    episode: 28,
    speakerKo: '이그니스',
    speakerEn: 'Ignis',
    role: 'ally',
    trigger: 'boss_defeat',
    quoteKo:
      '카단... 내 형제여... 알렉산다르 숙부님과 발리안 아버지께 전해다오... 이그니스는 마지막 순간에... 비겁하지 않았노라고... 실리아... 카단을... 부탁하오...',
    quoteEn:
      'Kadan... my brother... tell Uncle Aleksandar and Father Valian... at the very end, Ignis was no coward... Celia... watch over Kadan...',
    portraitUrl: PORTRAITS.ignis,
  },
  29: {
    episode: 29,
    speakerKo: '실리아',
    speakerEn: 'Celia',
    role: 'ally',
    trigger: 'opening',
    quoteKo: '나를 여왕이라 부르지 마세요. 바람은 결코 왕좌에 앉지 않는 법입니다.',
    quoteEn: 'Do not call me queen. The wind never sits upon a throne.',
    portraitUrl: PORTRAITS.celia,
  },
  30: {
    episode: 30,
    speakerKo: '바르가스트',
    speakerEn: 'Vargast',
    role: 'villain',
    trigger: 'boss_intro',
    quoteKo: '애송이 놈들! 이 최후의 맹독의 지옥불은 바위도 녹여버린다! 잿더미가 되어 늪지의 거름이나 되어라!',
    quoteEn: 'Whelps! This final venomous hellfire melts even stone! Turn to ash and feed the mire!',
    portraitUrl: PORTRAITS.karg,
  },
  31: {
    episode: 31,
    speakerKo: '고블린 왕 보가트',
    speakerEn: 'Goblin King Bogart',
    role: 'villain',
    trigger: 'boss_intro',
    quoteKo:
      '금화 따위는 시시해! 내기를 하자, 기사 양반! 내 주사위 놀음에서 네놈이 이기면 나룻배 백 척을 무상으로 내어주지. 하지만 네놈이 진다면... 그 전설의 방패를 쥔 네 왼팔을 통째로 잘라 내 도박장의 장식품으로 걸어두겠다!',
    quoteEn:
      'Gold is boring! Let’s wager, knight! Beat my dice and you get a hundred ferries free—lose, and I sever your shield-bearing left arm as a trophy for my gambling den!',
    portraitUrl: PORTRAITS.bolton,
  },
  32: {
    episode: 32,
    speakerKo: '카단',
    speakerEn: 'Kadan',
    role: 'ally',
    trigger: 'boss_half',
    quoteKo: '네가 흔들릴 때 내가 방패가 되어주고, 내가 지칠 때 네 바람이 나를 일으켜 세우는 것이다. 그것이 우리가 함께 걸어가는 이유다.',
    quoteEn:
      'When you waver, I become your shield; when I falter, your wind lifts me back up. That is why we walk this road together.',
    portraitUrl: PORTRAITS.kadan,
  },
  33: {
    episode: 33,
    speakerKo: '루시안',
    speakerEn: 'Lucian',
    role: 'villain',
    trigger: 'boss_intro',
    quoteKo:
      '하하하! 기어코 여기까지 기어왔구나, 반역자 벌레들아! 하지만 이 성문은 신의 힘으로도 열 수 없다! 네놈들은 이 문턱을 넘지도 못한 채 지하의 붕괴와 함께 생매장당할 것이다!',
    quoteEn:
      'Hahaha! You crawled all the way here, rebel vermin! Not even the gods can open this gate—you will be buried alive beneath its collapse!',
    portraitUrl: PORTRAITS.lucian,
  },
  34: {
    episode: 34,
    speakerKo: '그림리',
    speakerEn: 'Grimli',
    role: 'ally',
    trigger: 'boss_half',
    quoteKo:
      '드워프의 모루는 천 번을 두들겨 맞아야 제 몫을 하는 법이지! 내 인생의 마지막 망치질이 이 대륙을 구할 수 있다면 이보다 더 값진 마무리가 어디 있겠느냐!',
    quoteEn:
      'A dwarf’s anvil earns its worth only after a thousand blows! If my final hammer strike saves this continent, could there be any prouder end?!',
    portraitUrl: PORTRAITS.grimli,
  },
  35: {
    episode: 35,
    speakerKo: '데스나이트 아르투스',
    speakerEn: 'Death Knight Artus',
    role: 'villain',
    trigger: 'boss_intro',
    quoteKo:
      '스승들을 무덤에 묻고 온 가련한 고아들이여... 산 자는 결코 죽은 자들의 미로를 빠져나갈 수 없다. 네놈들의 헛된 신념도 이 안개 속에서 썩어 문드러질 것이다!',
    quoteEn:
      'Pitiful orphans who buried your masters... the living can never escape the labyrinth of the dead. Your vain faith will rot away in this fog!',
    portraitUrl: PORTRAITS.artus,
  },
  36: {
    episode: 36,
    speakerKo: '카단',
    speakerEn: 'Kadan',
    role: 'ally',
    trigger: 'opening',
    quoteKo: '스승님께서는 결코 죽음을 두려워하지 않으셨다. 오직 등 뒤에 남겨진 아이들이 걸어갈 미래의 빛만을 걱정하셨지.',
    quoteEn: 'My master never feared death. His only thought was the light waiting ahead for the children left behind.',
    portraitUrl: PORTRAITS.kadan,
  },
  37: {
    episode: 37,
    speakerKo: '카단',
    speakerEn: 'Kadan',
    role: 'ally',
    trigger: 'boss_half',
    quoteKo:
      '너희의 피는 타인을 짓밟기 위해 흘린 피지만, 이 방패에 깃든 피는 약한 자들을 지키기 위해 흘린 고결한 영웅들의 맹세이기 때문이다. 칼을 거두어라.',
    quoteEn:
      'Your blood was spilled to trample the weak, while the blood etched into this shield is the noble oath of heroes who died protecting them. Lower your blade.',
    portraitUrl: PORTRAITS.kadan,
  },
  38: {
    episode: 38,
    speakerKo: '루시안',
    speakerEn: 'Lucian',
    role: 'villain',
    trigger: 'boss_half',
    quoteKo: '내가 죽더라도 네놈들을 길동무로 삼겠다! 심연의 군주 벨페고르여, 내 영혼을 바치니 저놈들을 영원한 지옥으로 끌고 가라!',
    quoteEn:
      'Even in death I will drag you down with me! Abyssal Lord Belphegor, take my soul and cast these fools into eternal torment!',
    portraitUrl: PORTRAITS.abyssLucian,
  },
  39: {
    episode: 39,
    speakerKo: '아르투스',
    speakerEn: 'Artus',
    role: 'ally',
    trigger: 'boss_defeat',
    quoteKo:
      '고맙다... 알렉산다르의 아이여... 내 영혼이... 드디어 빛의 품으로 돌아가는구나... 이 세상은... 여전히 목숨을 바쳐... 지킬 만한 가치가 있는 곳이었어...',
    quoteEn:
      'Thank you... child of Aleksandar... my soul finally returns to the light... This world... was still worth giving one’s life to protect...',
    portraitUrl: PORTRAITS.artus,
  },
  40: {
    episode: 40,
    speakerKo: '카단',
    speakerEn: 'Kadan',
    role: 'ally',
    trigger: 'boss_defeat',
    quoteKo:
      '방패는 권좌를 지키기 위해 든 것이 아니라, 추위에 떠는 어린아이들의 손을 잡아주기 위해 들었던 것입니다. 제 자리는 궁정이 아니라 흙냄새 나는 고향의 대지 위입니다.',
    quoteEn:
      'I raised a shield not to defend a throne, but to hold the hands of freezing children. My place is not in a marble court, but upon the soil of my homeland.',
    portraitUrl: PORTRAITS.kadan,
  },
};

export function getEpisodeArenaQuote(episode: number): EpisodeArenaQuote {
  const ep = Math.max(1, Math.min(40, Math.floor(episode || 1)));
  return EPISODE_ARENA_QUOTES[ep] || EPISODE_ARENA_QUOTES[1];
}
