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
  | 'abyss_lucian';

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
  source: 'vocal_removed_mr' | 'flow_music_instrumental';
  cueKo: string;
  cueEn: string;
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
];

export const QUEST_OST_TRACKS = SNSHERO_OST_ALBUM;

export function getOstTrackById(id: OstTrackId): OstTrackMeta {
  return SNSHERO_OST_ALBUM.find((t) => t.id === id) || SNSHERO_OST_ALBUM[0];
}
