export type OstTrackId =
  | 'main_theme_mr'
  | 'ending_theme_mr'
  | 'kadan'
  | 'silia'
  | 'ignis'
  | 'kaze_elwin'
  | 'hercul'
  | 'balian'
  | 'leonar'
  | 'abyss_lucian'
  | 'elwin_winter_carol'
  | 'snowy_hearth_jazz'
  | 'tower_wave_1'
  | 'tower_wave_2'
  | 'tower_boss_1'
  | 'tower_boss_2';

export interface OstTrackMeta {
  trackNo: string;
  id: OstTrackId;
  titleKo: string;
  titleEn: string;
  characterKo: string;
  characterEn: string;
  roleKo: string;
  roleEn: string;
  durationSec: number;
  url: string;
  source: 'vocal_removed_mr' | 'flow_music_instrumental' | 'flow_music_vocal';
  cueKo: string;
  cueEn: string;
  lyricsKo?: string;
  lyricsEn?: string;
}

export const SNSHERO_OST_ALBUM: OstTrackMeta[] = [
  {
    trackNo: '01',
    id: 'main_theme_mr',
    titleKo: 'Main Theme — Catchy Vibe (MR)',
    titleEn: 'Main Theme — Catchy Vibe (Instrumental MR)',
    characterKo: '타이틀 · 메인 오프닝',
    characterEn: 'Title & Main Opening',
    roleKo: '메인 테마',
    roleEn: 'Main Theme',
    durationSec: 177,
    url: '/quest-assets/ost/01_main_theme_mr.mp3?v=stem2',
    source: 'flow_music_instrumental',
    cueKo: '게임 시작 타이틀 화면 & OST 앨범 오프닝',
    cueEn: 'Game Title Screen & OST Opener',
  },
  {
    trackNo: '02',
    id: 'ending_theme_mr',
    titleKo: 'Ending Theme — 별빛 아래 새벽 (MR)',
    titleEn: 'Ending Theme — Dawn of Peace (Instrumental MR)',
    characterKo: '40화 피날레 엔딩',
    characterEn: 'EP 40 Finale Ending',
    roleKo: '엔딩 테마',
    roleEn: 'Ending Theme',
    durationSec: 180,
    url: '/quest-assets/ost/02_ending_theme_mr.mp3?v=stem2',
    source: 'flow_music_instrumental',
    cueKo: 'EP 40 완결 엔딩 크레딧 & 환생 화면',
    cueEn: 'EP 40 Ending Credits & Reincarnation Modal',
  },
  {
    trackNo: '03',
    id: 'kadan',
    titleKo: '별빛의 서약 (Starlight Vow)',
    titleEn: 'Starlight Vow (Kadan Theme)',
    characterKo: '카단 (Kadan)',
    characterEn: 'Kadan',
    roleKo: '주인공',
    roleEn: 'Hero',
    durationSec: 178,
    url: '/quest-assets/ost/03_kadan_starlight.mp3',
    source: 'flow_music_instrumental',
    cueKo: '해안·설원 전투 필드 & 카단 각성 테마',
    cueEn: 'Coastal / Field Combat & Kadan Theme',
  },
  {
    trackNo: '04',
    id: 'silia',
    titleKo: '바람의 소녀 (Breeze of Silia)',
    titleEn: 'Breeze of Silia (Silia Theme)',
    characterKo: '실리아 (Silia)',
    characterEn: 'Silia',
    roleKo: '주인공',
    roleEn: 'Heroine',
    durationSec: 175,
    url: '/quest-assets/ost/04_silia_gale.mp3',
    source: 'flow_music_instrumental',
    cueKo: '에메랄드 숲 탐색 필드 BGM',
    cueEn: 'Emerald Forest Exploration BGM',
  },
  {
    trackNo: '05',
    id: 'ignis',
    titleKo: '백색 화염의 춤 (White Flame)',
    titleEn: 'Dance of White Flame (Ignis Theme)',
    characterKo: '이그니스 (Ignis)',
    characterEn: 'Ignis',
    roleKo: '주인공 · 동료',
    roleEn: 'Companion',
    durationSec: 179,
    url: '/quest-assets/ost/05_ignis_white_flame.mp3',
    source: 'flow_music_instrumental',
    cueKo: '사막·황야 전장 필드 BGM',
    cueEn: 'Mistfall Steppe & Desert Battle BGM',
  },
  {
    trackNo: '06',
    id: 'kaze_elwin',
    titleKo: '엘윈 마을의 화롯가 (Elwin Hearth)',
    titleEn: 'Elwin Village Hearth (Kaze Theme)',
    characterKo: '카제 & 엘윈 마을',
    characterEn: 'Kaze & Elwin Village',
    roleKo: '거점 · 스승',
    roleEn: 'Hub & Mentor',
    durationSec: 181,
    url: '/quest-assets/ost/06_kaze_elwin_village.mp3',
    source: 'flow_music_instrumental',
    cueKo: '엘윈 마을 허브 · 오락실 · 도서관 · 메일함',
    cueEn: 'Elwin Village Hub & Peaceful Town Theme',
  },
  {
    trackNo: '07',
    id: 'hercul',
    titleKo: '강철 선봉대장 (Iron Vanguard)',
    titleEn: 'Iron Vanguard (Hercul Boss Theme)',
    characterKo: '헤르쿨 (Hercul)',
    characterEn: 'Hercul',
    roleKo: '악당 · 보스',
    roleEn: 'Villain / Boss',
    durationSec: 177,
    url: '/quest-assets/ost/07_hercul_iron_vanguard.mp3',
    source: 'flow_music_instrumental',
    cueKo: '헤르쿨 및 초반 기사단 보스전',
    cueEn: 'Hercul & Vanguard Boss Battles',
  },
  {
    trackNo: '08',
    id: 'balian',
    titleKo: '진홍 기사단의 음모 (Crimson Order)',
    titleEn: 'Crimson Order (Balian Boss Theme)',
    characterKo: '발리안 (Balian)',
    characterEn: 'Balian',
    roleKo: '기사단 · 지휘관',
    roleEn: 'Crimson Order Commander',
    durationSec: 177,
    url: '/quest-assets/ost/08_balian_crimson_order.mp3',
    source: 'flow_music_instrumental',
    cueKo: '지하 동굴·감옥 및 발리안 보스전',
    cueEn: 'Cavern Dungeons & Balian Boss Battles',
  },
  {
    trackNo: '09',
    id: 'leonar',
    titleKo: '천공의 대사제 (Sky Grandmaster)',
    titleEn: 'Sky Grandmaster (Leonar Boss Theme)',
    characterKo: '레오나르 (Leonar)',
    characterEn: 'Leonar',
    roleKo: '대사제 · 대적자',
    roleEn: 'Sky Grandmaster / Rival',
    durationSec: 179,
    url: '/quest-assets/ost/09_leonar_sky_grandmaster.mp3',
    source: 'flow_music_instrumental',
    cueKo: '후반 붉은 유리 궁전·화산 지대 및 레오나르 결전',
    cueEn: 'Red Palace, Lava Zone & Leonar Duel',
  },
  {
    trackNo: '10',
    id: 'abyss_lucian',
    titleKo: '심연의 결전 (Abyssal Finale)',
    titleEn: 'Abyssal Finale (Abyss Lucian Theme)',
    characterKo: '심연 루시안 (Abyss Lucian)',
    characterEn: 'Abyss Lucian',
    roleKo: '최종 보스',
    roleEn: 'Final Boss',
    durationSec: 177,
    url: '/quest-assets/ost/10_abyss_lucian_finale.mp3',
    source: 'flow_music_instrumental',
    cueKo: '심연 보스 타워모드 · 무한의 탑 최종 결전',
    cueEn: 'Final Boss Tower Mode & Chaos Abyss Battles',
  },
  {
    trackNo: '11',
    id: 'elwin_winter_carol',
    titleKo: '엘윈의 겨울 축제 (Elwin Winter Carol)',
    titleEn: 'Elwin Winter Carol — Festive Starlight',
    characterKo: '카단 · 실리아 · 이그니스 · 그림리',
    characterEn: 'Kadan · Silia · Ignis · Grimli',
    roleKo: '신나는 겨울 캐롤',
    roleEn: 'Upbeat Winter Carol',
    durationSec: 139,
    url: '/quest-assets/ost/11_elwin_winter_carol.mp3',
    source: 'flow_music_vocal',
    cueKo: '엘윈 기지마을 겨울 축제 · 무지개 동산 보너스 OST (Flow Music 보컬)',
    cueEn: 'Elwin Village Winter Festival & Whimsydale Special Carol (Flow Music Vocal)',
    lyricsKo:
      '[Verse 1] 하얀 눈이 소복이 쌓인 엘윈 광장 위로 / 따뜻한 빵 냄새가 바람 타고 번져가네 / 카단의 별빛 방패에 반짝이는 종소리 / 오늘 밤은 모험을 멈추고 다 함께 노래해\n[Chorus] 징글벨 울려라 엘윈의 겨울 축제야 / 실리아의 순풍 타고 눈꽃이 춤을 춰 / 이그니스의 따뜻한 불꽃 그림리의 종소리 / 우리 모두 손을 잡고 메리 눈히어로 크리스마스\n[Verse 2] 무지개 동산 너머로 반짝이는 별빛 선물 / 항구에는 황금빛 무역선이 돌아오네 / 어둠은 멀리 사라지고 웃음꽃 피어나는 밤 / 너와 나의 서약이 하얀 눈 위에 빛나네',
    lyricsEn:
      '[Verse 1] Soft white snow falls upon Elwin Plaza, warm bread drifts on the breeze, bells chime on Kadan’s starlight shield—tonight we pause our quest and sing.\n[Chorus] Ring the jingle bells for Elwin’s Winter Festival! Snowflakes dance on Silia’s tailwind, Ignis’s warm flame and Grimli’s chimes—Merry SNSHero Christmas!\n[Verse 2] Starlight gifts sparkle beyond Whimsydale, golden trade ships return to harbor, darkness fades as our vow shines bright upon the snow.',
  },
  {
    trackNo: '12',
    id: 'snowy_hearth_jazz',
    titleKo: '눈 내리는 밤의 성진 (Snowy Hearth Jazz Carol)',
    titleEn: 'Snowy Hearth — Romantic Starlight Jazz Carol',
    characterKo: '엘윈 선술집 화롯가',
    characterEn: 'Elwin Tavern Hearth',
    roleKo: '낭만 재즈 캐롤',
    roleEn: 'Romantic Jazz Carol',
    durationSec: 224,
    url: '/quest-assets/ost/12_snowy_hearth_jazz_carol.mp3',
    source: 'flow_music_vocal',
    cueKo: '엘윈 선술집 화롯가 · 겨울밤 감성 스페셜 OST (Flow Music 재즈 보컬)',
    cueEn: 'Elwin Tavern Cozy Fireplace & Snowy Night Special (Flow Music Jazz Vocal)',
    lyricsKo:
      '[Verse 1] 창밖에 소리 없이 하얀 눈이 내리면 / 엘윈 선술집 작은 화롯가에 모여 앉아 / 긴 여정의 먼지를 털어내고 잔을 부딪혀 / 은은한 별빛이 우리 두 뺨을 감싸네\n[Chorus] 눈 내리는 밤의 성진 너와 나의 겨울 노래 / 차가운 바람도 여기선 포근한 선율이 돼 / 별빛 아래 속삭인 그날의 서약처럼 / 이 겨울이 지나도 우린 함께 빛날 거야\n[Verse 2] 살랑이는 은빛 눈꽃 위로 피아노가 흐르고 / 멀리 들려오는 성당의 고요한 종소리 / 실리아의 미소처럼 부드러운 밤공기 속에 / 내일의 모험을 꿈꾸며 천천히 눈을 감아',
    lyricsEn:
      '[Verse 1] As silent snow falls outside, we gather by Elwin Tavern’s glowing hearth, brushing off the dust of our journey under gentle starlight.\n[Chorus] Starlight on a snowy night, our winter jazz melody—even the cold wind turns warm here, shining together beyond this winter like our whispered vow.\n[Verse 2] Piano notes drift over silver snowflakes as distant chimes ring softly; in the tender night air we close our eyes and dream of tomorrow’s quest.',
  },
  {
    trackNo: '13',
    id: 'tower_wave_1',
    titleKo: '별빛의 질주 (Starlight Blitz · 타워 웨이브 I)',
    titleEn: 'Starlight Blitz — Tower Wave Battle I',
    characterKo: '타워모드 일반 웨이브 I',
    characterEn: 'Tower Mode — Normal Wave I',
    roleKo: '타워 액션 배틀 (인스트)',
    roleEn: 'Tower Action Battle (Inst.)',
    durationSec: 203,
    url: '/quest-assets/ost/13_tower_rush_blade.mp3',
    source: 'flow_music_instrumental',
    cueKo: '무한의 탑 · 시련 아레나 일반 웨이브 로테이션 I (Flow Music 인스트)',
    cueEn: 'Infinite Tower & Trial Arena Normal Wave Rotation I (Flow Music Inst.)',
  },
  {
    trackNo: '14',
    id: 'tower_wave_2',
    titleKo: '질풍의 진격 (Gale Stride · 타워 웨이브 II)',
    titleEn: 'Gale Stride — Tower Wave Battle II',
    characterKo: '타워모드 일반 웨이브 II',
    characterEn: 'Tower Mode — Normal Wave II',
    roleKo: '타워 액션 배틀 (인스트)',
    roleEn: 'Tower Action Battle (Inst.)',
    durationSec: 210,
    url: '/quest-assets/ost/14_tower_gale_stride.mp3',
    source: 'flow_music_instrumental',
    cueKo: '무한의 탑 · 시련 아레나 일반 웨이브 로테이션 II (Flow Music 인스트)',
    cueEn: 'Infinite Tower & Trial Arena Normal Wave Rotation II (Flow Music Inst.)',
  },
  {
    trackNo: '15',
    id: 'tower_boss_1',
    titleKo: '수호자의 포위 (Warden’s Siege · 타워 보스 I)',
    titleEn: "Warden's Siege — Tower Boss Battle I",
    characterKo: '타워모드 보스전 I',
    characterEn: 'Tower Mode — Boss Battle I',
    roleKo: '타워 보스 배틀 (인스트)',
    roleEn: 'Tower Boss Battle (Inst.)',
    durationSec: 239,
    url: '/quest-assets/ost/15_tower_warden_clash.mp3',
    source: 'flow_music_instrumental',
    cueKo: '무한의 탑 · 시련 아레나 보스전 로테이션 I (Flow Music 인스트)',
    cueEn: 'Infinite Tower & Trial Arena Boss Battle Rotation I (Flow Music Inst.)',
  },
  {
    trackNo: '16',
    id: 'tower_boss_2',
    titleKo: '심연의 폭주 (Abyssal Overdrive · 타워 보스 II)',
    titleEn: 'Abyssal Overdrive — Tower Boss Battle II',
    characterKo: '타워모드 보스전 II',
    characterEn: 'Tower Mode — Boss Battle II',
    roleKo: '타워 보스 배틀 (인스트)',
    roleEn: 'Tower Boss Battle (Inst.)',
    durationSec: 196,
    url: '/quest-assets/ost/16_tower_abyss_overdrive.mp3',
    source: 'flow_music_instrumental',
    cueKo: '무한의 탑 · 시련 아레나 보스전 로테이션 II (Flow Music 인스트)',
    cueEn: 'Infinite Tower & Trial Arena Boss Battle Rotation II (Flow Music Inst.)',
  },
];

export const TOWER_WAVE_OST_IDS: readonly OstTrackId[] = ['tower_wave_1', 'tower_wave_2'];
export const TOWER_BOSS_OST_IDS: readonly OstTrackId[] = ['tower_boss_1', 'tower_boss_2'];

export const QUEST_OST_TRACKS = SNSHERO_OST_ALBUM;

export function getOstTrackById(id: OstTrackId): OstTrackMeta {
  return SNSHERO_OST_ALBUM.find((t) => t.id === id) || SNSHERO_OST_ALBUM[0];
}
