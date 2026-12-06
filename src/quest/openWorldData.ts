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
  // Horses (5)
  { id: 'veh-horse-ep1', kind: 'horse', regionId: 0, x: 18, y: 147, nameKo: '적갈기 군마 (설원 초입)', nameEn: 'Crimson-Mane Steed (Snowfield)' },
  { id: 'veh-horse-ep5', kind: 'horse', regionId: 4, x: 178, y: 147, nameKo: '은빛 질풍마 (북부 역참)', nameEn: 'Silver Gale Horse (Outpost)' },
  { id: 'veh-horse-ep8', kind: 'horse', regionId: 7, x: 298, y: 147, nameKo: '적갈기의 기수 애마', nameEn: 'Crimson Rider Warhorse' },
  { id: 'veh-horse-ep12', kind: 'horse', regionId: 11, x: 178, y: 115, nameKo: '푸른숲 순찰마', nameEn: 'Spring Grove Patrol Horse' },
  { id: 'veh-horse-ep26', kind: 'horse', regionId: 25, x: 258, y: 51, nameKo: '태양철문 사막마', nameEn: 'Sun-Gate Desert Charger' },
  { id: 'veh-horse-ep40', kind: 'horse', regionId: 39, x: 298, y: 19, nameKo: '엘윈 왕국 백마', nameEn: 'Elwin Royal White Steed' },

  // Carriages (5)
  { id: 'veh-carriage-ep1', kind: 'carriage', regionId: 0, x: 26, y: 147, nameKo: '엘윈 길드 호송 마차', nameEn: 'Elwin Guild Convoy Carriage' },
  { id: 'veh-carriage-ep6', kind: 'carriage', regionId: 5, x: 218, y: 147, nameKo: '성진수련 상단 마차', nameEn: 'Star-Breathing Merchant Coach' },
  { id: 'veh-carriage-ep13', kind: 'carriage', regionId: 12, x: 138, y: 115, nameKo: '에메랄드 숲 귀족 마차', nameEn: 'Emerald Forest Noble Coach' },
  { id: 'veh-carriage-ep25', kind: 'carriage', regionId: 24, x: 298, y: 51, nameKo: '황금빛 약탈 마차', nameEn: 'Gilded Raider Carriage' },
  { id: 'veh-carriage-ep35', kind: 'carriage', regionId: 34, x: 98, y: 19, nameKo: '성채 원정대 마차', nameEn: 'Citadel Expedition Wagon' },

  // Ships & Harbors (7, including early EP1 southern coast dock for immediate sea exploration)
  { id: 'veh-ship-ep1', kind: 'ship', regionId: 0, x: 22, y: 155, nameKo: '설원 남부 항구 (별빛 범선)', nameEn: 'Snowfield South Harbor (Starlight Ship)' },
  { id: 'veh-ship-ep14', kind: 'ship', regionId: 13, x: 102, y: 119, nameKo: '안개호수 선착장 (범선)', nameEn: 'Mist Lake Pier (Sailing Ship)' },
  { id: 'veh-ship-ep16', kind: 'ship', regionId: 15, x: 22, y: 119, nameKo: '고대 유적 해안 부두', nameEn: 'Ruins Coast Harbor Dock' },
  { id: 'veh-ship-ep17', kind: 'ship', regionId: 16, x: 22, y: 86, nameKo: '바람섬 여객 항구', nameEn: 'Wind Isle Ferry Dock' },
  { id: 'veh-ship-ep20', kind: 'ship', regionId: 19, x: 142, y: 86, nameKo: '꽃잎 함대 기함 정박지', nameEn: 'Flower Fleet Anchorage' },
  { id: 'veh-ship-ep21', kind: 'ship', regionId: 20, x: 182, y: 86, nameKo: '칠교항구 대형 선착장', nameEn: 'Sevenbridge Grand Harbor' },
  { id: 'veh-ship-ep30', kind: 'ship', regionId: 29, x: 102, y: 55, nameKo: '사수문 수로 나루터', nameEn: 'Four Sluices Ferry Wharf' },

  // Paraglider Cliff / Watchtower Launch Pads (6)
  { id: 'veh-glider-ep1', kind: 'paraglider', regionId: 0, x: 16, y: 142, nameKo: '엘윈 언덕 활공 발사대', nameEn: 'Elwin Ridge Glider Pad' },
  { id: 'veh-glider-ep3', kind: 'paraglider', regionId: 2, x: 102, y: 141, nameKo: '안개절벽 바람 벼랑', nameEn: 'Mistfall Cliff Launch Pad' },
  { id: 'veh-glider-ep11', kind: 'paraglider', regionId: 10, x: 222, y: 109, nameKo: '단검 협곡 풍향 망루', nameEn: 'Dagger Gorge Wind Watchtower' },
  { id: 'veh-glider-ep18', kind: 'paraglider', regionId: 17, x: 62, y: 78, nameKo: '암흑성소 절벽 활공대', nameEn: 'Dark Sanctum Cliff Launcher' },
  { id: 'veh-glider-ep28', kind: 'paraglider', regionId: 27, x: 182, y: 45, nameKo: '옥좌 봉우리 활공 발사대', nameEn: 'Jade Peak Glider Launch' },
  { id: 'veh-glider-ep34', kind: 'paraglider', regionId: 33, x: 62, y: 14, nameKo: '무너지는 성채 첨탑 활공대', nameEn: 'Falling Citadel Spire Launch' },
];

/**
 * SNSHero Webtoon & Novel Ambient NPCs across all continents, towns, roads & harbors.
 */
export const WORLD_AMBIENT_NPCS: WorldAmbientNpcDef[] = [
  {
    id: 'amb-elwin-elder',
    regionId: 0,
    x: 20,
    y: 144,
    spriteId: 'villager',
    nameKo: '엘윈 마을 수호 대장',
    nameEn: 'Elwin Village Warden',
    roleKo: '오픈월드 안내관',
    roleEn: 'Open-World Guide',
    portraitUrl: PORTRAITS.elwin,
    lines: [
      {
        speakerKo: '엘윈 마을 수호 대장',
        speakerEn: 'Elwin Village Warden',
        portraitUrl: PORTRAITS.elwin,
        textKo: '카단과 동료들의 여정이 담긴 40개 영지가 이제 하나로 열려 있다네! 말·마차·배·패러글라이딩으로 어느 대륙이든 자유롭게 탐험해보게.',
        textEn: 'All 40 realms of Kadan’s journey are now seamlessly open! Ride horses, carriages, ships, or paraglide across any continent freely.',
      },
      {
        speakerKo: '엘윈 마을 수호 대장',
        speakerEn: 'Elwin Village Warden',
        portraitUrl: PORTRAITS.elwin,
        textKo: '단, 메인 퀘스트(!)는 1화부터 순서대로만 개방된다네. 필드의 몬스터와 부딪히면 타워 소탕전으로 즉시 전환되니 대비하게!',
        textEn: 'Main Story Quests (!) still unlock strictly in episode order. Engaging field monsters launches an instant Tower Skirmish!',
      },
    ],
  },
  {
    id: 'amb-harbor-master',
    regionId: 0,
    x: 24,
    y: 154,
    spriteId: 'beachnpc',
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
        textKo: '남쪽 부두에 별빛 범선이 정박해 있어. 배 버튼을 누르거나 부두로 걸어오면 즉시 바다를 항해해 안개호수와 칠교항구로 건너갈 수 있지!',
        textEn: 'The Starlight Ship is moored right at the south pier. Tap Ship or step onto the dock to sail straight toward Mist Lake and Sevenbridge Port!',
      },
    ],
  },
  {
    id: 'amb-cliff-ranger',
    regionId: 2,
    x: 100,
    y: 142,
    spriteId: 'forestnpc',
    nameKo: '안개절벽 풍향 감시자',
    nameEn: 'Mistfall Wind Ranger',
    roleKo: '활공 교관',
    roleEn: 'Glider Instructor',
    portraitUrl: PORTRAITS.celia,
    lines: [
      {
        speakerKo: '풍향 감시자',
        speakerEn: 'Wind Ranger',
        portraitUrl: PORTRAITS.celia,
        textKo: '실리아의 바람 비단으로 짠 패러글라이더라면 절벽이나 숲, 담장 위도 문제없어! 특히 [바람] 날씨가 불면 활공 속도가 폭발적으로 빨라지지.',
        textEn: 'Celia’s wind-silk paraglider soars right over forests, rivers, and walls! Catch [Wind] weather to surge ahead at supercharged glide speed.',
      },
    ],
  },
  {
    id: 'amb-ironforge-smith',
    regionId: 4,
    x: 184,
    y: 144,
    spriteId: 'guard',
    nameKo: '대장장이 아이언포지',
    nameEn: 'Master Smith Ironforge',
    roleKo: '무기 장인',
    roleEn: 'Master Blacksmith',
    portraitUrl: PORTRAITS.ironforge,
    lines: [
      {
        speakerKo: '아이언포지',
        speakerEn: 'Ironforge',
        portraitUrl: PORTRAITS.ironforge,
        textKo: '호송 마차 바퀴부터 카단의 별검까지 내 손에서 다듬어졌지! 밤이 깊어지면 마차와 가로등 등불이 길을 밝혀줄 걸세.',
        textEn: 'From convoy carriage wheels to Kadan’s starblade, my forge shaped them all! At night, lanterns and carriage lamps light the wild roads.',
      },
    ],
  },
  {
    id: 'amb-crimson-stable',
    regionId: 7,
    x: 300,
    y: 145,
    spriteId: 'desertnpc',
    nameKo: '적갈기 마구간 지기',
    nameEn: 'Crimson-Mane Stablehand',
    roleKo: '기마 조련사',
    roleEn: 'Cavalry Trainer',
    portraitUrl: PORTRAITS.kaze,
    lines: [
      {
        speakerKo: '마구간 지기',
        speakerEn: 'Stablehand',
        portraitUrl: PORTRAITS.kaze,
        textKo: '붉은 사막과 화산지대를 횡단할 땐 적갈기 군마만 한 게 없지. 언제든 말 버튼 한 번이면 즉시 안장에 오를 수 있다네.',
        textEn: 'Nothing beats a Crimson-Mane steed across the dunes and lava trails. Tap the Horse button anytime to mount up immediately.',
      },
    ],
  },
  {
    id: 'amb-mistlake-ferryman',
    regionId: 13,
    x: 100,
    y: 118,
    spriteId: 'beachnpc',
    nameKo: '안개호수 뱃사공 로빈',
    nameEn: 'Mist Lake Ferryman Robin',
    roleKo: '항구 선착장지기',
    roleEn: 'Pier Master',
    portraitUrl: PORTRAITS.robinyard,
    lines: [
      {
        speakerKo: '뱃사공 로빈',
        speakerEn: 'Ferryman Robin',
        portraitUrl: PORTRAITS.robinyard,
        textKo: '안개호수 너머로 바람섬과 암흑성소가 이어져 있어. 선착장에서 배를 타고 파도를 가르며 숨겨진 보물상자도 찾아보라고!',
        textEn: 'Beyond Mist Lake lie Wind Isle and the Dark Sanctum. Set sail from the pier and hunt down coastal treasure chests!',
      },
    ],
  },
  {
    id: 'amb-sevenbridge-captain',
    regionId: 20,
    x: 180,
    y: 85,
    spriteId: 'king',
    nameKo: '칠교항구 제독 레오나르',
    nameEn: 'Admiral Leonar of Sevenbridge',
    roleKo: '칠교함대 사령관',
    roleEn: 'Fleet Commander',
    portraitUrl: PORTRAITS.leonar,
    lines: [
      {
        speakerKo: '제독 레오나르',
        speakerEn: 'Admiral Leonar',
        portraitUrl: PORTRAITS.leonar,
        textKo: '칠교항구는 동부 대륙과 중앙 해역을 잇는 최대 요충지다. 이 넓은 단일 오픈월드 어딘가에서 다른 모험가들과 함께 싸울 수도 있지!',
        textEn: 'Sevenbridge Port links the eastern continents and central seas. Meet fellow online adventurers anywhere across this single seamless world!',
      },
    ],
  },
  {
    id: 'amb-emerald-scholar',
    regionId: 12,
    x: 140,
    y: 113,
    spriteId: 'sorcerer',
    nameKo: '에메랄드 숲 현자 실피드',
    nameEn: 'Emerald Sage Sylphid',
    roleKo: '성좌 기록관',
    roleEn: 'Starlight Chronicler',
    portraitUrl: PORTRAITS.sylphid,
    lines: [
      {
        speakerKo: '현자 실피드',
        speakerEn: 'Sage Sylphid',
        portraitUrl: PORTRAITS.sylphid,
        textKo: '아침의 여명부터 밤의 성좌까지, 세상의 시간과 날씨는 쉬지 않고 순환한답니다. 비와 눈이 내려도 모험가의 발걸음은 멈추지 않죠.',
        textEn: 'From morning dawn to starlit night, time and weather flow endlessly here. Neither rain nor snow can slow an SNSHero adventurer!',
      },
    ],
  },
  {
    id: 'amb-sungate-sentinel',
    regionId: 25,
    x: 260,
    y: 49,
    spriteId: 'lavanpc',
    nameKo: '태양철문 수비대장 이그니스',
    nameEn: 'Sun-Gate Captain Ignis',
    roleKo: '용암 관문 수비대',
    roleEn: 'Volcanic Guard',
    portraitUrl: PORTRAITS.ignis,
    lines: [
      {
        speakerKo: '이그니스',
        speakerEn: 'Ignis',
        portraitUrl: PORTRAITS.ignis,
        textKo: '예전엔 관문이 봉인되어 있었지만, 이젠 모든 대륙이 하나로 이어졌다! 다만 정예 군단과 스토리 보스전은 만만치 않으니 장비를 꼭 챙겨라!',
        textEn: 'The old seals are gone and every realm stands connected! Still, elite legions and story bosses hit hard—gear up before charging in!',
      },
    ],
  },
  {
    id: 'amb-blackmarsh-scout',
    regionId: 30,
    x: 62,
    y: 49,
    spriteId: 'forestnpc',
    nameKo: '유사강 정찰병 워커',
    nameEn: 'Quicksand Scout Walker',
    roleKo: '수몰지대 감시자',
    roleEn: 'Marshland Scout',
    portraitUrl: PORTRAITS.walker,
    lines: [
      {
        speakerKo: '정찰병 워커',
        speakerEn: 'Scout Walker',
        portraitUrl: PORTRAITS.walker,
        textKo: '검은 습지의 몬스터 무리에 접근하면 즉시 짧은 타워 소탕전으로 돌입합니다. 보스까지 쓰러뜨리면 푸짐한 전리품이 쏟아지죠.',
        textEn: 'Approaching marsh monsters triggers a swift Tower Skirmish. Defeat the pack leader to claim gold, gear, and runes!',
      },
    ],
  },
  {
    id: 'amb-citadel-knight',
    regionId: 34,
    x: 102,
    y: 18,
    spriteId: 'guard',
    nameKo: '안개회랑 성기사 가웨인',
    nameEn: 'Paladin Gawain of Mist Corridor',
    roleKo: '성채 선봉 기사',
    roleEn: 'Citadel Vanguard',
    portraitUrl: PORTRAITS.gawain,
    lines: [
      {
        speakerKo: '성기사 가웨인',
        speakerEn: 'Paladin Gawain',
        portraitUrl: PORTRAITS.gawain,
        textKo: '루시안의 그림자가 성채 최상층을 덮고 있소. 1화부터 차례차례 역사의 매듭을 풀어야만 진정한 결전에 닿을 수 있을 거요.',
        textEn: 'Lucian’s shadow looms over the high citadel. Only by clearing each main story episode in sequence can you reach the final clash.',
      },
    ],
  },
  {
    id: 'amb-dawn-eliana',
    regionId: 39,
    x: 300,
    y: 17,
    spriteId: 'villagegirl',
    nameKo: '새벽의 성녀 엘리아나',
    nameEn: 'Eliana of the Dawn',
    roleKo: '에필로그 수호자',
    roleEn: 'Dawn Sanctuary Keeper',
    portraitUrl: PORTRAITS.eliana,
    lines: [
      {
        speakerKo: '성녀 엘리아나',
        speakerEn: 'Saintess Eliana',
        portraitUrl: PORTRAITS.eliana,
        textKo: '긴 여정의 끝, 새벽이 밝아오는 이 언덕에 오신 것을 환영합니다. 세계의 어디서든 동료들과 함께 새로운 전설을 써 내려가세요.',
        textEn: 'Welcome to the hills where dawn breaks at journey’s end. Write new legends alongside friends across every corner of this open world.',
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
        icon: '🌅',
      };
    case 'noon':
      return {
        phase,
        tintColor: 'rgba(255, 255, 255, 0.0)',
        tintAlpha: 0,
        lampGlowAlpha: 0,
        labelKo: '점심',
        labelEn: 'Noon',
        icon: '☀️',
      };
    case 'evening':
      return {
        phase,
        tintColor: 'rgba(180, 62, 28, 0.24)',
        tintAlpha: 0.24,
        lampGlowAlpha: 0.65,
        labelKo: '저녁',
        labelEn: 'Evening',
        icon: '🌇',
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
        icon: '🌙',
      };
  }
}

export function pickNextWeather(zone: ZoneId, prev: WeatherKind): WeatherKind {
  if (zone === 'village' || zone === 'cave') {
    const pool: WeatherKind[] = zone === 'village' ? ['clear', 'snow', 'wind'] : ['clear', 'wind'];
    const filtered = pool.filter((w) => w !== prev);
    return filtered[Math.floor(Math.random() * filtered.length)] || 'snow';
  }
  if (zone === 'beach' || zone === 'forest') {
    const pool: WeatherKind[] = ['clear', 'rain', 'wind'];
    const filtered = pool.filter((w) => w !== prev);
    return filtered[Math.floor(Math.random() * filtered.length)] || 'rain';
  }
  if (zone === 'desert' || zone === 'lavaland') {
    const pool: WeatherKind[] = ['clear', 'wind', 'rain'];
    const filtered = pool.filter((w) => w !== prev);
    return filtered[Math.floor(Math.random() * filtered.length)] || 'wind';
  }
  const pool: WeatherKind[] = ['clear', 'rain', 'wind', 'snow'];
  const filtered = pool.filter((w) => w !== prev);
  return filtered[Math.floor(Math.random() * filtered.length)] || 'wind';
}

export function getWeatherMeta(weather: WeatherKind): { labelKo: string; labelEn: string; icon: string } {
  switch (weather) {
    case 'rain':
      return { labelKo: '비', labelEn: 'Rain', icon: '🌧️' };
    case 'wind':
      return { labelKo: '바람', labelEn: 'Wind', icon: '🍃' };
    case 'snow':
      return { labelKo: '눈', labelEn: 'Snow', icon: '❄️' };
    case 'clear':
    default:
      return { labelKo: '맑음', labelEn: 'Clear', icon: '✨' };
  }
}

/**
 * Determine whether a map tile is navigable by Ship (coastal sea channels, beach waters,
 * open ocean gaps between continent blocks, or harbor docks).
 */
export function isShipNavigableTile(
  world: OpenWorldMapData,
  collisionGrid: Uint8Array,
  x: number,
  y: number,
): boolean {
  if (x <= 1 || y <= 1 || x >= world.width - 2 || y >= world.height - 2) return false;
  const idx = y * world.width + x;
  if (collisionGrid[idx] === 0) {
    // Allow ships to glide smoothly near harbor piers / shallow beach coastlines
    const nearDock = WORLD_VEHICLE_SPOTS.some(
      (s) => s.kind === 'ship' && Math.abs(s.x - x) <= 4 && Math.abs(s.y - y) <= 4,
    );
    if (nearDock) return true;
    const reg = world.regions.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
    return reg?.zone === 'beach';
  }

  // Inter-region ocean / river channels (4-tile borders between region blocks) or beach water tiles
  const inAnyRegion = world.regions.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  if (!inAnyRegion) return true;

  const reg = world.regions.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  if (!reg) return true;
  if (reg.zone === 'beach') return true;

  // Southern coast sea lane below EP1..EP8 and coastal edge strips inside regions
  if (y >= 153 || y <= 5 || x <= 6 || x >= world.width - 7) return true;
  const localX = x - reg.x;
  const localY = y - reg.y;
  if (localX <= 2 || localX >= reg.w - 3 || localY <= 2 || localY >= reg.h - 3) {
    return true;
  }

  return false;
}
