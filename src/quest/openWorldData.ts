import { PORTRAITS } from './storyCampaign';
import type {
  OpenWorldMapData,
  TimeOfDayPhase,
  WeatherKind,
  WorldAmbientNpcDef,
  WorldVehicleSpot,
  ZoneId,
} from './types';

/**
 * SNSHero GTA5-style Seamless Open-World Vehicle Spots:
 * - Horse (말): Fast land travel across roads and plains
 * - Carriage (마차): High-speed companion convoy wagon
 * - Ship (배): Harbor/coastal piers for direct ocean/water navigation between continents
 * - Paraglider (패러글라이딩): Cliff/watchtower launch pads to glide over trees, rivers & obstacles
 */
export const WORLD_VEHICLE_SPOTS: WorldVehicleSpot[] = [
  // Horses (decorative stables — note: Horse can also be summoned anywhere outdoors!)
  { id: 'veh-horse-elwin', kind: 'horse', regionId: 0, x: 64, y: 58, nameKo: '적갈기 군마 (엘윈 마을)', nameEn: 'Crimson-Mane Steed (Elwin Village)' },
  { id: 'veh-horse-desert', kind: 'horse', regionId: 1, x: 146, y: 56, nameKo: '황야의 군마', nameEn: 'Wastes Warhorse' },
  { id: 'veh-horse-emerald', kind: 'horse', regionId: 2, x: 152, y: 136, nameKo: '안개 호수 순찰마', nameEn: 'Mist Lake Patrol Horse' },
  { id: 'veh-horse-palace', kind: 'horse', regionId: 4, x: 112, y: 136, nameKo: '불꽃 궁정 근위마', nameEn: 'Flame Court Guard Steed' },
  { id: 'veh-horse-dawn', kind: 'horse', regionId: 6, x: 52, y: 174, nameKo: '검은 성채 외곽 군마', nameEn: 'Black Citadel Frontier Steed' },

  // Carriages (Guild Convoy Stations across the novel continent)
  { id: 'veh-carriage-elwin', kind: 'carriage', regionId: 0, x: 56, y: 58, nameKo: '엘윈 마을 마차 정류장', nameEn: 'Elwin Village Carriage Station' },
  { id: 'veh-carriage-desert', kind: 'carriage', regionId: 1, x: 122, y: 80, nameKo: '안개 절벽 마차역', nameEn: 'Mist Cliff Coach Stop' },
  { id: 'veh-carriage-emerald', kind: 'carriage', regionId: 2, x: 158, y: 134, nameKo: '안개 호수 마차 정류장', nameEn: 'Mist Lake Coach Stop' },
  { id: 'veh-carriage-palace', kind: 'carriage', regionId: 4, x: 136, y: 164, nameKo: '용의 뿔 산맥 마차역', nameEn: "Dragon's Horn Carriage Stop" },
  { id: 'veh-carriage-dawn', kind: 'carriage', regionId: 5, x: 184, y: 118, nameKo: '검은 성전 마차역', nameEn: 'Black Sanctum Coach Stop' },

  // Ships & Harbors facing Siren Strait & outer seas
  { id: 'veh-ship-hub', kind: 'ship', regionId: 5, x: 194, y: 130, nameKo: '검은 성전 동해안 선착장 (사이렌 해협)', nameEn: 'Black Sanctum East Dock (Siren Strait)' },
  { id: 'veh-ship-elwin', kind: 'ship', regionId: 0, x: 18, y: 54, nameKo: '엘윈 서북해안 빙하 선착장', nameEn: 'Elwin NW Ice Coast Dock' },
  { id: 'veh-ship-emerald', kind: 'ship', regionId: 3, x: 214, y: 154, nameKo: '바람섬 서해안 선착장', nameEn: 'Wind Isle West Dock' },
  { id: 'veh-ship-mist', kind: 'ship', regionId: 3, x: 244, y: 102, nameKo: '무인도 표류 해변 선착장', nameEn: 'Deserted Island Cove Dock' },
  { id: 'veh-ship-dawn', kind: 'ship', regionId: 4, x: 162, y: 184, nameKo: '용의 석굴 남해안 선착장', nameEn: "Dragon's Cavern South Dock" },

  // Paraglider Cliff / Watchtower Launch Pads
  { id: 'veh-glider-elwin', kind: 'paraglider', regionId: 0, x: 76, y: 64, nameKo: '엘윈 설원 활공 발사대', nameEn: 'Elwin Snowfield Glider Pad' },
  { id: 'veh-glider-desert', kind: 'paraglider', regionId: 1, x: 114, y: 80, nameKo: '안개 절벽 바람 벼랑', nameEn: 'Mist Cliff Launch Pad' },
  { id: 'veh-glider-emerald', kind: 'paraglider', regionId: 2, x: 164, y: 120, nameKo: '안개 호수 동쪽 절벽 망루', nameEn: 'Mist Lake Eastern Cliff Tower' },
  { id: 'veh-glider-wind', kind: 'paraglider', regionId: 3, x: 234, y: 170, nameKo: '바람섬 은버들 정원 활공대', nameEn: 'Wind Isle Willow Glider Pad' },
  { id: 'veh-glider-dawn', kind: 'paraglider', regionId: 6, x: 96, y: 172, nameKo: '검은 성채 고지대 활공대', nameEn: 'Black Citadel Ridge Glider Launch' },
];

/**
 * SNSHero Webtoon & Novel Ambient NPCs across all continents, towns, roads & harbors.
 */
export const WORLD_AMBIENT_NPCS: WorldAmbientNpcDef[] = [
  {
    id: 'amb-elwin-elder',
    regionId: 0,
    x: 58,
    y: 54,
    spriteId: 'villager',
    nameKo: '엘윈 마을 수호 대장',
    nameEn: 'Elwin Village Warden',
    roleKo: '설원 마을 수호자',
    roleEn: 'Elwin Frontier Warden',
    portraitUrl: PORTRAITS.elwin,
    lines: [
      {
        speakerKo: '엘윈 마을 수호 대장',
        speakerEn: 'Elwin Village Warden',
        portraitUrl: PORTRAITS.elwin,
        textKo: '열여덟 해 전 눈보라가 휩쓸고 간 자리에 다시 따뜻한 화로 연기가 피어올랐네. 북방 설원부터 동쪽 바다까지 이제 모든 길이 트여 있으니 마음껏 걸어보게.',
        textEn: 'Warm hearth smoke rises once more where the blizzard swept eighteen winters ago. Every road from the northern snowfields to the eastern sea now stands open.',
      },
      {
        speakerKo: '엘윈 마을 수호 대장',
        speakerEn: 'Elwin Village Warden',
        portraitUrl: PORTRAITS.elwin,
        textKo: '다만 붉은 유리 궁정의 잔당과 사령 마수들이 아직 들판을 배회하고 있다네. 알렉산다르 경이 남긴 맹세를 잊지 말고 발걸음을 조심하게나.',
        textEn: 'Yet Red Glass remnants and necrotic beasts still prowl the wilds. Keep Sir Aleksandar’s oath close to your heart and watch your footing.',
      },
    ],
  },
  {
    id: 'amb-harbor-master',
    regionId: 0,
    x: 22,
    y: 52,
    spriteId: 'kaze',
    nameKo: '설원 남항 항해사 마린',
    nameEn: 'Harbor Navigator Marin',
    roleKo: '대륙 간 해상 안내',
    roleEn: 'Sea Route Navigator',
    portraitUrl: PORTRAITS.aqualord,
    lines: [
      {
        speakerKo: '항해사 마린',
        speakerEn: 'Navigator Marin',
        portraitUrl: PORTRAITS.aqualord,
        textKo: '남쪽 부두에 돛을 올린 범선이 순풍을 기다리고 있소. 파도 너머 안개 호수와 세븐브리지 항구로 건너가려면 언제든 부두로 내려오시오.',
        textEn: 'A rigged ship waits for a fair wind at the south pier. Step down to the dock whenever you wish to sail toward Mist Lake and Sevenbridge Port.',
      },
    ],
  },
  {
    id: 'amb-cliff-ranger',
    regionId: 1,
    x: 120,
    y: 76,
    spriteId: 'kaze',
    nameKo: '안개절벽 풍향 감시자',
    nameEn: 'Mistfall Wind Ranger',
    roleKo: '바람길 감시자',
    roleEn: 'Wind-Path Watcher',
    portraitUrl: PORTRAITS.celia,
    lines: [
      {
        speakerKo: '풍향 감시자',
        speakerEn: 'Wind Ranger',
        portraitUrl: PORTRAITS.celia,
        textKo: '미스트폴 절벽은 한때 일곱 추적자가 벨페고르와 피를 흘리며 싸웠던 곳이지. 지금도 실리아 왕녀의 바람 비단을 펼치면 저 깊은 협곡 너머까지 단숨에 날아오를 수 있소.',
        textEn: 'Mistfall Cliff is where the Seven Pursuers once bled against Belphegor. Unfurl Princess Celia’s wind-silk glider here, and the gales will carry you clean over the gorge.',
      },
    ],
  },
  {
    id: 'amb-ironforge-smith',
    regionId: 0,
    x: 34,
    y: 51,
    spriteId: 'king',
    spriteOverride: 'companion_grimli',
    nameKo: '대장장이 그림리',
    nameEn: 'Master Smith Grimli',
    roleKo: '일곱 추적자의 대장장이',
    roleEn: 'Blacksmith of the Seven',
    portraitUrl: PORTRAITS.grimli,
    lines: [
      {
        speakerKo: '그림리',
        speakerEn: 'Grimli',
        portraitUrl: PORTRAITS.grimli,
        textKo: '크하하! 쇠는 달군 만큼 단단해지고 부딪친 만큼 불꽃이 튀는 법이지! 네 방패가 이가 빠지거든 언제든 내 모루로 들고 오너라.',
        textEn: 'Bwaha! Iron hardens in the fire and sparks where it strikes! Bring your shield back to my anvil whenever its edge wears thin.',
      },
    ],
  },
  {
    id: 'amb-crimson-stable',
    regionId: 1,
    x: 151,
    y: 59,
    spriteId: 'villager',
    nameKo: '적갈기 마구간 지기',
    nameEn: 'Crimson-Mane Stablehand',
    roleKo: '페가수스 밸리 조련사',
    roleEn: 'Pegasus Valley Trainer',
    portraitUrl: PORTRAITS.kaze,
    lines: [
      {
        speakerKo: '마구간 지기',
        speakerEn: 'Stablehand',
        portraitUrl: PORTRAITS.kaze,
        textKo: '페가수스 밸리에서 채찍도 없이 숨결만으로 적갈기를 진정시킨 청년 이야기가 아직도 장터에 자자하오. 그 명마라면 거친 사막과 화산길도 눈 깜짝할 새에 달릴 걸세.',
        textEn: 'Folks at the market still talk about the youth who calmed Crimson Mane with breath alone. With a steed like that, even desert and volcanic trails fly past in a heartbeat.',
      },
    ],
  },
  {
    id: 'amb-mistlake-ferryman',
    regionId: 3,
    x: 221,
    y: 158,
    spriteId: 'villager',
    nameKo: '안개호수 뱃사공 론돌',
    nameEn: 'Mist Lake Ferryman Rondol',
    roleKo: '미풍의날개호 선장',
    roleEn: 'Captain of Wind’s Wing',
    portraitUrl: PORTRAITS.rondol,
    lines: [
      {
        speakerKo: '뱃사공 론돌',
        speakerEn: 'Ferryman Rondol',
        portraitUrl: PORTRAITS.rondol,
        textKo: '일흔두 개의 현무암 석주 너머로 바람 속삭임 섬이 숨어 있지. 내 외다리에 새겨진 바람 룬이 녹슬기 전까진 어떤 거친 파도라도 뚫고 건네주마!',
        textEn: 'Beyond these seventy-two basalt pillars lies Whispering Wind Isle. So long as the wind rune on my wooden leg holds, no storm can stop my boat!',
      },
    ],
  },
  {
    id: 'amb-sevenbridge-captain',
    regionId: 3,
    x: 236,
    y: 166,
    spriteId: 'king',
    nameKo: '구름장원 노장 레오나르',
    nameEn: 'Veteran Leonar of Mist Lake',
    roleKo: '유랑민 연맹 수장',
    roleEn: 'Nomad Coalition Elder',
    portraitUrl: PORTRAITS.leonar,
    lines: [
      {
        speakerKo: '노장 레오나르',
        speakerEn: 'Veteran Leonar',
        portraitUrl: PORTRAITS.leonar,
        textKo: '세븐브리지 항구는 전쟁으로 집을 잃은 이들이 다시 일어서던 희망의 관문이다. 녹옥 지팡이의 뜻은 힘으로 군림하는 게 아니라 약한 이들을 품는 데 있느니라.',
        textEn: 'Sevenbridge Port is where the displaced found hope again. The Jade Staff was never meant to rule by force, but to shelter the weary.',
      },
    ],
  },
  {
    id: 'amb-emerald-scholar',
    regionId: 2,
    x: 154,
    y: 132,
    spriteId: 'sorcerer',
    spriteOverride: 'npc_sylphid',
    nameKo: '바람섬 기록관 실피드',
    nameEn: 'Wind Isle Chronicler Sylphid',
    roleKo: '성좌 기록관',
    roleEn: 'Starlight Chronicler',
    portraitUrl: PORTRAITS.sylphid,
    lines: [
      {
        speakerKo: '기록관 실피드',
        speakerEn: 'Chronicler Sylphid',
        portraitUrl: PORTRAITS.sylphid,
        textKo: '종이로 적힌 역사는 권력자의 붓끝에 지워지지만, 바람과 대지의 돌은 결코 거짓을 말하지 않는답니다. 별빛이 머무는 밤길에도 흔들리지 말고 나아가세요.',
        textEn: 'History on paper can be rewritten by tyrants, yet the wind and stones of the earth never lie. Walk steady even beneath the starlit night.',
      },
    ],
  },
  {
    id: 'amb-sungate-sentinel',
    regionId: 4,
    x: 119,
    y: 133,
    spriteId: 'king',
    spriteOverride: 'companion_ignis',
    nameKo: '백색 화염 기사 이그니스',
    nameEn: 'White Flame Knight Ignis',
    roleKo: '태양 철문 수호자',
    roleEn: 'Sun Gate Guardian',
    portraitUrl: PORTRAITS.ignis,
    lines: [
      {
        speakerKo: '이그니스',
        speakerEn: 'Ignis',
        portraitUrl: PORTRAITS.ignis,
        textKo: '아버지 발리안께서는 내 검이 왕좌가 아니라 추위에 떠는 아이들의 손을 향해야 한다고 하셨지. 태양 철문 너머는 루시안의 독기가 짙으니 단단히 각오하고 들어서라.',
        textEn: 'My father Balian told me my blade must serve shivering children, not a tyrant’s throne. Lucian’s shadow grows thick beyond the Sun Gate—steady yourself.',
      },
    ],
  },
  {
    id: 'amb-blackmarsh-scout',
    regionId: 5,
    x: 184,
    y: 114,
    spriteId: 'kaze',
    nameKo: '모래강 정찰병 워커',
    nameEn: 'Flowing Sands Scout Walker',
    roleKo: '검은 늪지 감시자',
    roleEn: 'Black Marsh Scout',
    portraitUrl: PORTRAITS.walker,
    lines: [
      {
        speakerKo: '정찰병 워커',
        speakerEn: 'Scout Walker',
        portraitUrl: PORTRAITS.walker,
        textKo: '흐르는 모래강 너머 검은 늪지에는 고르고의 산성 독무와 언데드 떼가 도사리고 있소. 한 발만 헛디뎌도 수렁에 빠지니 방패를 단단히 고쳐 쥐시오.',
        textEn: 'Beyond the Flowing Sands, Gorgo’s acid mist and undead hordes prowl the Black Marsh. One misstep pulls you under—keep your shield raised.',
      },
    ],
  },
  {
    id: 'amb-citadel-knight',
    regionId: 6,
    x: 80,
    y: 170,
    spriteId: 'gawain',
    nameKo: '맹인 검사 가웨인',
    nameEn: 'Blind Swordsman Gawain',
    roleKo: '일곱 추적자의 수장',
    roleEn: 'Leader of the Seven Pursuers',
    portraitUrl: PORTRAITS.gawain,
    lines: [
      {
        speakerKo: '가웨인',
        speakerEn: 'Gawain',
        portraitUrl: PORTRAITS.gawain,
        textKo: '검은 성채의 안개는 산 자의 슬픔을 파고드는 환각의 독이다. 눈앞이 흐려질수록 시각을 버리고 대지의 맥박과 바람의 결에 귀를 기울여라, 카단.',
        textEn: 'The Black Citadel’s mist feeds on grief and illusion. When your sight fails, close your eyes and listen to the pulse of the earth and wind, Kadan.',
      },
    ],
  },
  {
    id: 'amb-dawn-eliana',
    regionId: 6,
    x: 55,
    y: 173,
    spriteId: 'villagegirl',
    nameKo: '새벽의 성녀 엘리아나',
    nameEn: 'Eliana of the Dawn',
    roleKo: '새벽 언덕 수호자',
    roleEn: 'Dawn Sanctuary Keeper',
    portraitUrl: PORTRAITS.eliana,
    lines: [
      {
        speakerKo: '성녀 엘리아나',
        speakerEn: 'Saintess Eliana',
        portraitUrl: PORTRAITS.eliana,
        textKo: '긴 겨울을 견뎌 낸 끝에 비로소 두 무덤 사이에도 하얀 설강화가 피어났군요. 이 새벽 언덕의 온기가 엘윈 마을의 모닥불까지 오래도록 이어지길 기도합니다.',
        textEn: 'After so long a winter, white snowdrops have finally bloomed between the graves. May the warmth of this dawn hill reach Elwin’s hearth forever.',
      },
    ],
  },
];

export interface TimeOfDayLighting {
  phase: TimeOfDayPhase;
  tintColor: string;
  tintAlpha: number;
  lampGlowAlpha: number;
  labelKo: string;
  labelEn: string;
  icon: string;
}

export function getTimeOfDayPhase(clockHour: number): TimeOfDayPhase {
  const h = ((clockHour % 24) + 24) % 24;
  if (h >= 5 && h < 11) return 'morning';
  if (h >= 11 && h < 17) return 'noon';
  if (h >= 17 && h < 21) return 'evening';
  return 'night';
}

export function getTimeOfDayLighting(clockHour: number): TimeOfDayLighting {
  const phase = getTimeOfDayPhase(clockHour);
  switch (phase) {
    case 'morning':
      return {
        phase,
        tintColor: 'rgba(253, 186, 116, 0.14)',
        tintAlpha: 0.14,
        lampGlowAlpha: 0.25,
        labelKo: '아침',
        labelEn: 'Morning',
        icon: 'sunrise',
      };
    case 'noon':
      return {
        phase,
        tintColor: 'rgba(255, 255, 255, 0.0)',
        tintAlpha: 0,
        lampGlowAlpha: 0,
        labelKo: '점심',
        labelEn: 'Noon',
        icon: 'sun',
      };
    case 'evening':
      return {
        phase,
        tintColor: 'rgba(180, 62, 28, 0.24)',
        tintAlpha: 0.24,
        lampGlowAlpha: 0.65,
        labelKo: '저녁',
        labelEn: 'Evening',
        icon: 'sunset',
      };
    case 'night':
    default:
      return {
        phase: 'night',
        tintColor: 'rgba(10, 18, 48, 0.44)',
        tintAlpha: 0.44,
        lampGlowAlpha: 1,
        labelKo: '밤',
        labelEn: 'Night',
        icon: 'moon',
      };
  }
}

export function pickNextWeather(zone: ZoneId, prev: WeatherKind): WeatherKind {
  // Christmas Festival: snow frequently falls across all zones (~50% chance)
  if (prev !== 'snow' && Math.random() < 0.52) {
    return 'snow';
  }
  if (zone === 'village' || zone === 'cave') {
    const pool: WeatherKind[] = zone === 'village' ? ['clear', 'snow', 'wind', 'snow'] : ['clear', 'wind', 'snow'];
    const filtered = pool.filter((w) => w !== prev);
    return filtered[Math.floor(Math.random() * filtered.length)] || 'snow';
  }
  if (zone === 'beach' || zone === 'forest') {
    const pool: WeatherKind[] = ['clear', 'snow', 'rain', 'wind'];
    const filtered = pool.filter((w) => w !== prev);
    return filtered[Math.floor(Math.random() * filtered.length)] || 'snow';
  }
  if (zone === 'desert' || zone === 'lavaland') {
    const pool: WeatherKind[] = ['clear', 'wind', 'snow'];
    const filtered = pool.filter((w) => w !== prev);
    return filtered[Math.floor(Math.random() * filtered.length)] || 'snow';
  }
  const pool: WeatherKind[] = ['clear', 'rain', 'wind', 'snow'];
  const filtered = pool.filter((w) => w !== prev);
  return filtered[Math.floor(Math.random() * filtered.length)] || 'snow';
}

export function getWeatherMeta(weather: WeatherKind): { labelKo: string; labelEn: string; icon: string } {
  switch (weather) {
    case 'rain':
      return { labelKo: '비', labelEn: 'Rain', icon: 'rain' };
    case 'wind':
      return { labelKo: '바람', labelEn: 'Wind', icon: 'wind' };
    case 'snow':
      return { labelKo: '눈', labelEn: 'Snow', icon: 'snow' };
    case 'clear':
    default:
      return { labelKo: '맑음', labelEn: 'Clear', icon: 'clear' };
  }
}

/**
 * Determine whether a map tile is navigable by Ship (coastal sea channels, beach waters,
 * open ocean gaps between continent blocks, or harbor docks).
 */
export function isWaterTile(world: OpenWorldMapData, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= world.width || y >= world.height) return false;
  const raw = world.data[y * world.width + x];
  if (Array.isArray(raw)) {
    return raw[0] === 1820;
  }
  return raw === 1820;
}

/**
 * Determine whether a map tile is strictly navigable by Ship:
 * ONLY open ocean/water tiles (1820 / coastal bridges) or within 2 tiles of a coastal Harbor Dock.
 * Prevents ships from ever sailing on inland terrain.
 */
export function isShipNavigableTile(
  world: OpenWorldMapData,
  _collisionGrid: Uint8Array,
  x: number,
  y: number,
): boolean {
  if (x <= 1 || y <= 1 || x >= world.width - 2 || y >= world.height - 2) return false;
  if (isWaterTile(world, x, y)) return true;
  return WORLD_VEHICLE_SPOTS.some(
    (s) => s.kind === 'ship' && Math.abs(s.x - x) + Math.abs(s.y - y) <= 2,
  );
}
