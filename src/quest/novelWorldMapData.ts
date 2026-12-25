/**
 * Official Web Novel 《SNSHero: Kadan's Journey (눈히어로: 카단의 여정)》 Ep. 1–40
 * Canonical World Map Regions, Landmarks & Journey Route Data.
 * Purely grounded in the web novel text (no wiki/system jargon).
 */

export interface NovelMapRegionZone {
  id: string;
  order: 1 | 2 | 3 | 4;
  titleKo: string;
  titleEn: string;
  epRange: string;
  summaryKo: string;
  summaryEn: string;
  accentColor: string;
  /** Linked snshero_world.json region IDs */
  worldRegionIds: number[];
}

export interface NovelMapLandmarkPin {
  id: string;
  order: number;
  zoneOrder: 1 | 2 | 3 | 4;
  /** Target regionId in snshero_world.json for Fast Travel */
  worldRegionId: number;
  /** Normalized SVG coordinates on 16:9 (1000 x 562) World Map canvas */
  mapX: number;
  mapY: number;
  /** Field map tile coordinates (280 x 228 snshero_world.json) */
  fieldX: number;
  fieldY: number;
  nameKo: string;
  nameEn: string;
  subKo: string;
  subEn: string;
  epBadge: string;
  descKo: string;
  descEn: string;
  /** Landmark sprite key under /quest-assets/landmarks/ (or red_palace_facade) */
  landmarkAssetKey: string;
  isSeaRoute?: boolean;
}

export const NOVEL_MAP_ZONES: NovelMapRegionZone[] = [
  {
    id: 'zone_north_snow',
    order: 1,
    titleKo: '① 본토 최북단 설원 · 라이트헤븐 변경',
    titleEn: '① Far North Snowfield · Lighthaven Border',
    epRange: 'EP 1–7',
    summaryKo: '라이트헤븐 왕국(제국) 변경의 눈보라 몰아치는 출발지 엘윈 마을. 불타는 성소 사건으로 카단의 여정이 시작됩니다.',
    summaryEn: 'Blizzard-swept border village of Elwin in Lighthaven Kingdom, where Kadan begins his journey after the burning sanctuary.',
    accentColor: '#38bdf8',
    worldRegionIds: [0],
  },
  {
    id: 'zone_inland_road',
    order: 2,
    titleKo: '② 본토 중부 내륙 육로',
    titleEn: '② Central Inland Overland Route',
    epRange: 'EP 8–18',
    summaryKo: '안개 절벽과 황야를 거쳐 불꽃 궁정, 동쪽 절벽의 안개 호수, 비밀 유적 검은 성전으로 이어지는 격전의 육로입니다.',
    summaryEn: 'The harsh overland path through Mist Cliff, Barren Wastes, Flame Court, Mist Lake, and the secret ruins of Black Sanctum.',
    accentColor: '#f59e0b',
    worldRegionIds: [1, 2, 4, 5],
  },
  {
    id: 'zone_coast_sea',
    order: 3,
    titleKo: '③ 본토 해안 · 사이렌 해협과 외해 도서',
    titleEn: '③ Coast, Siren Strait & Outer Isles',
    epRange: 'EP 17–29',
    summaryKo: '사이렌 해협 너머의 바람섬(은버들 정원)과 표류지 무인도를 지나, 썰물 해식 동굴 용의 석굴이 있는 용의 뿔 산맥으로 복귀합니다.',
    summaryEn: 'Across Siren Strait to Wind Isle (Silver Willow Garden) and Castaway Isle, returning to the coastal Dragonhorn Mountains & Dragon Cavern.',
    accentColor: '#2dd4bf',
    worldRegionIds: [3, 4],
  },
  {
    id: 'zone_abyss_citadel',
    order: 4,
    titleKo: '④ 본토 최심부 · 어둠의 권역',
    titleEn: '④ Deepest Heartland · Dark Domain',
    epRange: 'EP 30–40',
    summaryKo: '유황 바위 지하 회랑과 환영의 회랑 끝에 심연화신 루시안이 기다리는 최종 결전지 검은 성채(파멸의 제단)입니다.',
    summaryEn: 'The final battleground of Black Citadel (Altar of Ruin & Hall of Illusions), where Abyssal Lucian awaits.',
    accentColor: '#c084fc',
    worldRegionIds: [5, 6],
  },
];

export const NOVEL_WORLD_MAP_IMAGE_URL = '/quest-assets/maps/kadan_journey_world_map.webp';

export const NOVEL_MAP_LANDMARKS: NovelMapLandmarkPin[] = [
  {
    id: 'lm_elwin_village',
    order: 1,
    zoneOrder: 1,
    worldRegionId: 0,
    mapX: 256,
    mapY: 132,
    fieldX: 66,
    fieldY: 60,
    nameKo: '엘윈 마을',
    nameEn: 'Elwin Village',
    subKo: '라이트헤븐 왕국 변경 · 출발점',
    subEn: 'Lighthaven Border · Starting Point',
    epBadge: 'EP 1',
    descKo: '눈보라가 몰아치는 라이트헤븐 변경의 외딴 마을. 견습 성기사 카단이 스승 카제와 지내다 불타는 성소 사건을 겪고 여정을 시작합니다.',
    descEn: 'Remote snowbound border village of Lighthaven where apprentice paladin Kadan sets out after the burning sanctuary.',
    landmarkAssetKey: 'lm_elwin_sanctuary',
  },
  {
    id: 'lm_mist_cliff',
    order: 2,
    zoneOrder: 2,
    worldRegionId: 1,
    mapX: 358,
    mapY: 226,
    fieldX: 114,
    fieldY: 82,
    nameKo: '안개 절벽',
    nameEn: 'Mist Cliff',
    subKo: '본토 중부 변경 협곡',
    subEn: 'Central Frontier Mist Canyon',
    epBadge: 'EP 3–6',
    descKo: '엘윈 마을을 떠난 카단이 추격자들을 피해 숨어들어 몸을 단련하는 짙은 안개의 절벽 지대입니다.',
    descEn: 'Fog-shrouded frontier cliffs where Kadan evades pursuers and hardens his resolve.',
    landmarkAssetKey: 'lm_mist_cliff_lake',
  },
  {
    id: 'lm_barren_wastes',
    order: 3,
    zoneOrder: 2,
    worldRegionId: 1,
    mapX: 522,
    mapY: 196,
    fieldX: 152,
    fieldY: 54,
    nameKo: '황야',
    nameEn: 'The Wastes',
    subKo: '거친 중부 내륙 고원',
    subEn: 'Harsh Central Plateau',
    epBadge: 'EP 7–9',
    descKo: '안개 절벽 너머로 펼쳐진 척박한 내륙 황야. 카단이 동료를 만나고 본격적인 모험가로 성장하는 길목입니다.',
    descEn: 'Arid central plateau beyond Mist Cliff where Kadan forges alliances and grows into a seasoned adventurer.',
    landmarkAssetKey: 'lm_mist_cliff_lake',
  },
  {
    id: 'lm_flame_court',
    order: 4,
    zoneOrder: 2,
    worldRegionId: 4,
    mapX: 398,
    mapY: 300,
    fieldX: 112,
    fieldY: 134,
    nameKo: '불꽃 궁정',
    nameEn: 'Flame Court',
    subKo: '중부 내륙 세력 거점',
    subEn: 'Inland Fortress Stronghold',
    epBadge: 'EP 10',
    descKo: '제10화 「불꽃 궁정의 포로」의 무대가 되는 붉은 첨탑의 거대 궁정 요새입니다.',
    descEn: 'The crimson-spired fortress stronghold featured in Episode 10, Prisoner of the Flame Court.',
    landmarkAssetKey: 'lm_flame_court',
  },
  {
    id: 'lm_mist_lake',
    order: 5,
    zoneOrder: 2,
    worldRegionId: 2,
    mapX: 520,
    mapY: 258,
    fieldX: 150,
    fieldY: 134,
    nameKo: '안개 호수',
    nameEn: 'Mist Lake',
    subKo: '동쪽 산악 절벽 격전지',
    subEn: 'Eastern Mountain Cliff Battleground',
    epBadge: 'EP 15',
    descKo: '제15화 「독사와 사자의 밤」에서 동쪽 산악 절벽의 거센 밤바람이 몰아치던 격전지입니다.',
    descEn: 'Site of the fierce nocturnal cliffside battle in Episode 15, Night of Viper and Lion.',
    landmarkAssetKey: 'lm_mist_cliff_lake',
  },
  {
    id: 'lm_black_sanctum',
    order: 6,
    zoneOrder: 2,
    worldRegionId: 5,
    mapX: 622,
    mapY: 274,
    fieldX: 184,
    fieldY: 118,
    nameKo: '검은 성전',
    nameEn: 'Black Sanctum',
    subKo: '고대 비밀 유적',
    subEn: 'Ancient Secret Ruins',
    epBadge: 'EP 18',
    descKo: '제18화 「검은 성전의 비밀」에서 숨겨진 진실이 드러나는 고대 비밀 유적입니다.',
    descEn: 'Hidden ancient ruins where long-buried secrets come to light in Episode 18.',
    landmarkAssetKey: 'lm_black_sanctum',
  },
  {
    id: 'lm_wind_isle',
    order: 7,
    zoneOrder: 3,
    worldRegionId: 3,
    mapX: 828,
    mapY: 416,
    fieldX: 232,
    fieldY: 174,
    nameKo: '바람섬 (은버들 정원)',
    nameEn: 'Wind Isle (Silver Willow Garden)',
    subKo: '실피드와 아이올로스의 성지',
    subEn: 'Sacred Garden of Sylphid & Aeolus',
    epBadge: 'EP 17 · 34',
    descKo: '실리아의 부모가 사랑을 맹세한 신성한 숲 은버들 정원이 자리한 섬. 제34화에서 심연 세력의 침공을 받습니다.',
    descEn: 'Home to the sacred Silver Willow Garden of Sylphid and Aeolus; later besieged by abyssal forces in Episode 34.',
    landmarkAssetKey: 'lm_silver_willow_garden',
    isSeaRoute: true,
  },
  {
    id: 'lm_castaway_isle',
    order: 8,
    zoneOrder: 3,
    worldRegionId: 3,
    mapX: 864,
    mapY: 238,
    fieldX: 242,
    fieldY: 90,
    nameKo: '무인도',
    nameEn: 'Deserted Island',
    subKo: '불탄 배와 투석기의 표류지',
    subEn: 'Shipwreck & Catapult Refuge',
    epBadge: 'EP 21–22',
    descKo: '배가 불타 난파된 뒤 일행 네 명이 표류해 생존과 투석기 탈출을 도모한 외딴섬입니다.',
    descEn: 'Isolated islet where the four companions survive after their ship burns and build a catapult to escape.',
    landmarkAssetKey: 'lm_castaway_catapult',
    isSeaRoute: true,
  },
  {
    id: 'lm_siren_strait',
    order: 9,
    zoneOrder: 3,
    worldRegionId: 3,
    mapX: 718,
    mapY: 356,
    fieldX: 203,
    fieldY: 141,
    nameKo: '사이렌 해협',
    nameEn: 'Siren Strait',
    subKo: '본토 복귀의 험난한 바닷길',
    subEn: 'Treacherous Sea Passage',
    epBadge: 'EP 22–23',
    descKo: '무인도를 탈출한 일행이 대륙 본토로 돌아가기 위해 돌파하는 거친 해협입니다.',
    descEn: 'Perilous strait crossed by the companions to return from the islands to the mainland.',
    landmarkAssetKey: 'lm_castaway_catapult',
    isSeaRoute: true,
  },
  {
    id: 'lm_dragonhorn_cavern',
    order: 10,
    zoneOrder: 3,
    worldRegionId: 4,
    mapX: 556,
    mapY: 448,
    fieldX: 154,
    fieldY: 184,
    nameKo: '용의 뿔 산맥 · 용의 석굴',
    nameEn: "Dragon's Horn Mountains & Cavern",
    subKo: '썰물 해식 동굴 · 옛 성기사단 사령부',
    subEn: 'Low-Tide Sea Cave · Old Paladin HQ',
    epBadge: 'EP 23',
    descKo: '사이렌 해협을 건너 닿는 해안 산악 지대. 썰물 때만 열리는 용의 석굴은 제1차 성전 당시 성기사단의 후방 사령부였습니다.',
    descEn: 'Rugged coastal peaks housing a tidal sea cave that once served as the First Crusade Paladin command hideout.',
    landmarkAssetKey: 'lm_dragonhorn_cavern',
  },
  {
    id: 'lm_black_citadel',
    order: 11,
    zoneOrder: 4,
    worldRegionId: 6,
    mapX: 305,
    mapY: 454,
    fieldX: 80,
    fieldY: 174,
    nameKo: '검은 성채 (파멸의 제단)',
    nameEn: 'Black Citadel (Altar of Ruin)',
    subKo: '환영의 회랑 · 최종 결전지',
    subEn: 'Hall of Illusions · Final Battle',
    epBadge: 'EP 34–40',
    descKo: '유황 바위가 쏟아지는 지하 회랑과 환영의 회랑 끝에 최종 보스 심연화신 루시안이 자리한 심연의 본거지입니다.',
    descEn: 'Stronghold of the abyss where Abyssal Lucian awaits beyond sulfur-choked halls and the Hall of Illusions.',
    landmarkAssetKey: 'lm_black_citadel',
  },
];

/** Ordered journey polyline connecting Ep. 1 -> Ep. 40 on the 1000x562 World Map */
export const NOVEL_JOURNEY_ROUTE_IDS: string[] = [
  'lm_elwin_village',
  'lm_mist_cliff',
  'lm_barren_wastes',
  'lm_flame_court',
  'lm_mist_lake',
  'lm_black_sanctum',
  'lm_wind_isle',
  'lm_castaway_isle',
  'lm_siren_strait',
  'lm_dragonhorn_cavern',
  'lm_black_citadel',
];
