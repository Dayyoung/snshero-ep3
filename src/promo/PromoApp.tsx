import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  Compass,
  Flame,
  Gamepad2,
  Home,
  Layers,
  Music,
  Palette,
  Pause,
  Play,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import { SNS_LOCATIONS, getSnsLogoUrl } from '../hearthstone/components/SnsHeroArtKit';
import { SharedAdSenseShell } from '../components/SharedAdSenseShell';
import { appendAttributionToGameUrl, trackHeroEvent } from '../hearthstone/services/analyticsEvents';
import { SNSHERO_OST_ALBUM, type OstTrackId } from '../quest/ostCatalog';
import { getLanguageMeta, HERO_LANGUAGES, tr, useHeroLanguage } from '../i18n/heroLang';

type GameplayTabId = 'field' | 'tower' | 'village';
type MainHeroId = 'kadan' | 'silia' | 'ignis' | 'grimli';

const ANIME_FULL_MOVIE_URL = 'https://www.youtube.com/watch?v=mVP53tgfqx8';
const ANIME_PLAYLIST_URL = 'https://www.youtube.com/watch?v=tdSziYqQizs&list=PLaC0BkxD80Nk';
const ANIME_SHORTS_PLAYLIST_URL = 'https://www.youtube.com/watch?v=y8UkYlyJnOM&list=PLZY8bsYRl0sc';

interface MainHeroProfile {
  id: MainHeroId;
  nameKo: string;
  nameEn: string;
  titleKo: string;
  titleEn: string;
  roleKo: string;
  roleEn: string;
  elementKo: string;
  elementEn: string;
  cutoutUrl: string;
  accentColor: string;
  frameGradient: string;
  storyKo: string;
  storyEn: string;
  ultimateNameKo: string;
  ultimateNameEn: string;
  ultimateDescKo: string;
  ultimateDescEn: string;
  quoteKo: string;
  quoteEn: string;
}

const MAIN_RPG_HEROES: MainHeroProfile[] = [
  {
    id: 'kadan',
    nameKo: '카단',
    nameEn: 'Kadan',
    titleKo: '별빛의 성기사 · 여정의 주인공',
    titleEn: 'Starlight Paladin · Protagonist',
    roleKo: '플레이어블 주인공 · 빙결/성진 근접 딜러',
    roleEn: 'Playable Hero · Frost & Starlight Striker',
    elementKo: '❄️ 빙결 · 성진호흡법',
    elementEn: '❄️ Frost · Starlight Breathing',
    cutoutUrl: '/hs-assets/characters/cutouts/041_Kadan.webp',
    accentColor: '#38bdf8',
    frameGradient: 'linear-gradient(135deg, rgba(56,189,248,0.65), rgba(14,116,144,0.45), rgba(251,191,36,0.5))',
    storyKo:
      '혹한의 설원 마을 엘윈에서 자란 청년 검사. 플레이어는 직접 카단이 되어 40화 대서사시의 갈림길을 걸으며, 원작 웹소설·웹툰의 모든 인연과 진실을 몸소 체험합니다.',
    storyEn:
      'A young swordsman raised in snowy Elwin Village. Step directly into Kadan’s boots across all 40 story episodes and experience every bond and revelation of the original saga firsthand.',
    ultimateNameKo: '절대영도 대눈보라',
    ultimateNameEn: 'Glacial Blizzard',
    ultimateDescKo: '화면 전체를 얼리는 광역 빙결 폭풍과 55% 둔화로 몰려오는 적과 보스를 압도합니다.',
    ultimateDescEn: 'Unleashes a full-screen frost storm dealing massive AoE damage and 55% chill.',
    quoteKo: '“눈보라가 아무리 거세도, 별빛의 서약은 꺼지지 않는다.”',
    quoteEn: '“No matter how fierce the blizzard, the Starlight Vow never fades.”',
  },
  {
    id: 'silia',
    nameKo: '실리아',
    nameEn: 'Silia',
    titleKo: '에메랄드 숲의 바람 소녀',
    titleEn: 'Wind Maiden of Emerald Forest',
    roleKo: '핵심 동료 · 광역 질풍 원거리/지원',
    roleEn: 'Core Companion · Gale Ranger & Support',
    elementKo: '🌪 바람 · 에메랄드 질풍',
    elementEn: '🌪 Wind · Emerald Gale',
    cutoutUrl: '/hs-assets/characters/cutouts/062_Celia.webp',
    accentColor: '#2dd4bf',
    frameGradient: 'linear-gradient(135deg, rgba(45,212,191,0.65), rgba(16,185,129,0.45), rgba(251,191,36,0.45))',
    storyKo:
      '바람의 정령과 교감하는 신비로운 동반자. 카단과 나란히 필드를 누비며 질풍탄으로 적진을 꿰뚫고, 엘윈 기지마을의 오락실과 패러글라이더 모험을 이끕니다.',
    storyEn:
      'A spirited maiden attuned to the wind spirits. She fights beside Kadan with piercing gale volleys and guides your gliding adventures and Elwin Village Arcade.',
    ultimateNameKo: '녹풍 대폭풍 참격',
    ultimateNameEn: 'Emerald Gale Tempest',
    ultimateDescKo: '전장을 휩쓰는 에메랄드 회오리 참격으로 웨이브 전체를 단숨에 베어 넘깁니다.',
    ultimateDescEn: 'Summons a sweeping emerald cyclone that slices across the entire wave.',
    quoteKo: '“바람의 정령이여, 모든 적을 베어가르는 폭풍이 되어라!”',
    quoteEn: '“Spirits of the Gale, tear through every foe as an Emerald Tempest!”',
  },
  {
    id: 'ignis',
    nameKo: '이그니스',
    nameEn: 'Ignis',
    titleKo: '백색 화염의 황자',
    titleEn: 'Prince of the White Flame',
    roleKo: '핵심 동료 · 화염 폭딜 & 전선 돌파',
    roleEn: 'Core Companion · White Flame Burst',
    elementKo: '🔥 백색 화염 · 태양 대검',
    elementEn: '🔥 White Flame · Solar Greatsword',
    cutoutUrl: '/hs-assets/characters/cutouts/011_Ignis.webp',
    accentColor: '#fb923c',
    frameGradient: 'linear-gradient(135deg, rgba(251,146,60,0.7), rgba(220,38,38,0.5), rgba(253,224,71,0.5))',
    storyKo:
      '과거의 죄업을 짊어진 채 카단과 형제의 의리를 맺은 불꽃의 전사. 강렬한 백색 화염 대검으로 보스의 방어를 불태우며 서사의 가장 뜨거운 순간을 함께합니다.',
    storyEn:
      'A fiery warrior bound to Kadan by brotherhood and redemption. Wielding a greatsword of white flame, he incinerates boss defenses through the story’s fiercest turning points.',
    ultimateNameKo: '백색화염 메테오 심판',
    ultimateNameEn: 'White Flame Judgment',
    ultimateDescKo: '태양보다 뜨거운 백색 화염 폭발과 6초 극화상으로 강적을 완전히 불태웁니다.',
    ultimateDescEn: 'Detonates a blazing white-flame nova that inflicts a devastating 6-second burn.',
    quoteKo: '“태양보다 뜨거운 백색화염이여, 어둠을 남김없이 태워라!”',
    quoteEn: '“White Flame hotter than the sun, incinerate all darkness!”',
  },
  {
    id: 'grimli',
    nameKo: '그림리',
    nameEn: 'Grimli',
    titleKo: '흑철 대장장이 · 강철 전사',
    titleEn: 'Ironforge Berserker · Vanguard',
    roleKo: '핵심 동료 · 대지 분쇄 탱커 & 근접 광역',
    roleEn: 'Core Companion · Seismic Vanguard',
    elementKo: '⚡ 흑철 천둥 · 대지 분쇄',
    elementEn: '⚡ Iron Thunder · Earthshatter',
    cutoutUrl: '/hs-assets/characters/cutouts/074_Grimli.webp',
    accentColor: '#c084fc',
    frameGradient: 'linear-gradient(135deg, rgba(192,132,252,0.65), rgba(124,58,237,0.45), rgba(251,191,36,0.55))',
    storyKo:
      '든든한 갑옷과 거대한 흑철 도끼로 파티의 최전선을 지키는 드워프 전사. 거친 전장에서도 흔들리지 않는 뚝심으로 카단 파티의 든든한 방패가 되어줍니다.',
    storyEn:
      'A stalwart dwarf warrior guarding the frontline with heavy armor and a thunderous iron axe. His unyielding grit anchors Kadan’s party through the toughest waves.',
    ultimateNameKo: '흑철 천둥 대지분쇄',
    ultimateNameEn: 'Iron Thunder Cleave',
    ultimateDescKo: '대지를 가르는 지진 낙뢰 충격파로 주변의 적을 한꺼번에 분쇄합니다.',
    ultimateDescEn: 'Shatters the battlefield with a seismic lightning shockwave.',
    quoteKo: '“대지가 갈라질 때까지! 내 강철 도끼의 일격을 받아라!”',
    quoteEn: '“Shatter the earth! Taste the wrath of my Iron Thunder Axe!”',
  },
];

const PROMO_LANGUAGES = HERO_LANGUAGES.filter(
  (item) => item.code === 'en' || item.code === 'ko',
);

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const PromoApp: React.FC = () => {
  const { lang, setLang } = useHeroLanguage();
  const isKo = lang === 'ko';
  const [langMenuOpen, setLangMenuOpen] = useState(false);

  const [activeGameplayTab, setActiveGameplayTab] = useState<GameplayTabId>('field');
  const [selectedHeroId, setSelectedHeroId] = useState<MainHeroId>('kadan');

  // Trailer controls (Click-to-Play Facade)
  const [activeClipIdx, setActiveClipIdx] = useState(0);
  const [trailerFacadePlaying, setTrailerFacadePlaying] = useState(false);

  // OST Preview Player
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingTrackId, setPlayingTrackId] = useState<OstTrackId | null>(null);

  useEffect(() => {
    document.documentElement.lang = getLanguageMeta(lang).htmlLang;
    document.title = tr(
      '눈히어로 : 카단의 여정 (SNSHero) — 오리지널 작품 기반 무설치 정통 액션 RPG',
      "SNSHero : Kadan's Journey — Original Story Free Browser Action RPG",
    );
  }, [lang]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const toggleOstTrack = (trackId: OstTrackId, url: string) => {
    if (playingTrackId === trackId && audioRef.current) {
      audioRef.current.pause();
      setPlayingTrackId(null);
      return;
    }
    if (audioRef.current) {
      audioRef.current.pause();
    }
    const audio = new Audio(url);
    audio.volume = 0.55;
    audio.onended = () => setPlayingTrackId(null);
    audio.onerror = () => setPlayingTrackId(null);
    audioRef.current = audio;
    setPlayingTrackId(trackId);
    audio.play().catch(() => {
      setPlayingTrackId(null);
    });
  };

  const gameplayPillars = useMemo(
    () => [
      {
        id: 'field' as GameplayTabId,
        eyebrow: tr('01 · OPEN WORLD FIELD', '01 · OPEN WORLD FIELD'),
        title: tr('필드 플레이', 'Field Play'),
        headline: tr(
          '40화 오픈월드 탐험 · 탈것 · 실시간 협동 & AUTO 성장',
          '40-Episode Open World · Mounts · Live Co-op & AUTO Growth',
        ),
        desc: tr(
          '설원 마을에서 에메랄드 숲, 붉은 유리 궁전까지 40화의 대륙을 직접 탐험하세요. 말·마차·선박·패러글라이더를 자유롭게 갈아타며 실시간 접속 모험가들과 협동/PK를 즐기고, 허수아비 튜토리얼과 원핸드 AUTO 모드로 누구나 손쉽게 성장할 수 있습니다.',
          'Explore all 40 story regions from snowy Elwin Village to Emerald Forest and the Red Glass Palace. Ride horses, carriages, ships, and paragliders, encounter live online adventurers in co-op or PK, and progress effortlessly with the Scarecrow Tutorial and one-handed AUTO mode.',
        ),
        highlights: [
          tr('40화 대륙 오픈월드 탐험', '40-Chapter Open World'),
          tr('말·마차·선박·패러글라이더', 'Horse · Carriage · Ship · Glider'),
          tr('실시간 접속 모험가 협동/PK', 'Live Online Co-op & PK'),
          tr('허수아비 튜토리얼 & AUTO 성장', 'Scarecrow Guide & AUTO Play'),
        ],
        imageUrl: isKo
          ? '/hs-assets/screenshots/rpg_field_ko.webp'
          : '/hs-assets/screenshots/rpg_field_en.webp',
        ctaText: tr('필드 모험 시작하기', 'Start Field Adventure'),
        ctaHref: appendAttributionToGameUrl('/game'),
      },
      {
        id: 'tower' as GameplayTabId,
        eyebrow: tr('02 · TOWER & WAVE ACTION', '02 · TOWER & WAVE ACTION'),
        title: tr('타워 플레이', 'Tower Play'),
        headline: tr(
          '몰려오는 웨이브 · 보스전 · 스킬 각성 & 무료 슬롯 필살기',
          'Wave Combat · Boss Raids · Skill Awakening & Free Slot Ultimates',
        ),
        desc: tr(
          '사방에서 몰려드는 적 웨이브를 카단·실리아·이그니스·그림리 4인 파티로 호쾌하게 쓸어버리세요. 전투 중 레벨업마다 새로운 스킬을 조합해 각성하고, 10초마다 무료로 당기는 타워 슬롯머신으로 화면 전체를 뒤덮는 초강력 필살기를 터뜨려 보스를 격파하세요.',
          'Mow down relentless enemy waves alongside Kadan, Silia, Ignis, and Grimli. Awaken synergistic skills every level-up, pull the free Tower Slot Machine every 10 seconds to unleash screen-clearing hero ultimates, and conquer epic story bosses and the Infinite Tower.',
        ),
        highlights: [
          tr('4인 파티 호쾌한 웨이브 전투', '4-Hero Wave Action'),
          tr('40화 스토리 보스 & 무한의 탑', '40 Story Bosses & Infinite Tower'),
          tr('레벨업 스킬 조합 & 각성', 'Roguelite Skill Awakening'),
          tr('10초 무료 슬롯머신 필살기', 'Free Slot Machine Ultimates'),
        ],
        imageUrl: isKo
          ? '/hs-assets/screenshots/rpg_tower_ko.webp'
          : '/hs-assets/screenshots/rpg_tower_en.webp',
        ctaText: tr('타워 전투 도전하기', 'Enter Tower Battle'),
        ctaHref: appendAttributionToGameUrl('/game'),
      },
      {
        id: 'village' as GameplayTabId,
        eyebrow: tr('03 · ELWIN BASE VILLAGE', '03 · ELWIN BASE VILLAGE'),
        title: tr('엘윈 기지마을', 'Elwin Base Village'),
        headline: tr(
          '은행·대장간·보급소부터 3D 도서관·영화관·음악연주장까지',
          'Bank, Forge & Supply Shop to 3D Library, Cinema & Concert Hall',
        ),
        desc: tr(
          '모험의 휴식처이자 성장의 중심인 엘윈 기지마을에서 은행·무기고·성진의 제단·대장간·보급소(광고제거·카단 스킨)로 장비를 완성하세요. 3D 도서관에서 원작 소설을 읽고, 3D 영화관과 음악연주장(10곡 OST), 오락실, 선술집까지 한 마을 안에서 모두 즐길 수 있습니다.',
          'Return to Elwin Base Village to gear up at the Bank, Armory, Starlight Altar, Forge, and Supply Shop (Ad-Free & Kadan Skins). Visit the 3D Library, 3D Cinema, Concert Hall (10-Track OST), Elwin Arcade, and Tavern all in one living hub.',
        ),
        tavernNote: true,
        highlights: [
          tr('은행·무기고·성진의 제단·대장간', 'Bank · Armory · Altar · Forge'),
          tr('보급소 (광고제거 · 카단 스킨)', 'Supply Shop (No Ads · Skins)'),
          tr('3D 도서관 · 3D 영화관 · 음악연주장', '3D Library · Cinema · OST Hall'),
          tr('오락실 · 보상 메일함 · 엘윈 선술집', 'Arcade · Mailbox · Tavern'),
        ],
        imageUrl: isKo
          ? '/hs-assets/screenshots/rpg_village_ko.webp'
          : '/hs-assets/screenshots/rpg_village_en.webp',
        ctaText: tr('엘윈 기지마을 입장', 'Visit Elwin Village'),
        ctaHref: appendAttributionToGameUrl('/game'),
      },
    ],
    [lang, isKo],
  );

  const trailerClips = useMemo(
    () => [
      {
        id: 'fullmovie',
        label: tr('극장판 풀버전', 'Full Movie (EP01–40)'),
        youtubeId: 'mVP53tgfqx8',
        listId: '',
        thumb: '/hs-assets/screenshots/promo_anime_fullmovie.webp',
      },
      {
        id: 'anime',
        label: tr('40화 애니메이션', '40-EP Anime'),
        youtubeId: 'tdSziYqQizs',
        listId: 'PLaC0BkxD80Nk',
        thumb: '/hs-assets/screenshots/promo_anime_playlist.webp',
      },
      {
        id: 'shorts',
        label: tr('40화 쇼츠', '40-EP Shorts'),
        youtubeId: 'y8UkYlyJnOM',
        listId: 'PLZY8bsYRl0sc',
        thumb: '/hs-assets/screenshots/promo_anime_shorts.webp',
      },
    ],
    [lang],
  );

  const activeGameplay =
    gameplayPillars.find((item) => item.id === activeGameplayTab) || gameplayPillars[0];
  const selectedHero =
    MAIN_RPG_HEROES.find((hero) => hero.id === selectedHeroId) || MAIN_RPG_HEROES[0];
  const activeClip = trailerClips[activeClipIdx] || trailerClips[0];

  const gameHref = appendAttributionToGameUrl('/game');
  const communityHref =
    lang === 'ko' ? '/community' : `/en/community/?lang=${encodeURIComponent(lang)}`;
  const licenseHref =
    lang === 'ko' ? '/license' : `/license?lang=${encodeURIComponent(lang)}`;

  return (
    <SharedAdSenseShell pageKey="promo" theme="tavern">
      <div className="min-h-screen w-full overflow-x-hidden bg-[#120b06] text-[#f8ebd2]">
        {/* Mobile AdSense Safe Buffer (>= 32px separation above interactive header) */}
        <div aria-hidden="true" className="h-6 w-full bg-[#120b06] sm:hidden" />

        {/* =====================================================================
            1. Clean Sticky Header
        ===================================================================== */}
        <header className="hs-promo-nav sticky top-0 z-50 w-full">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:h-[68px] sm:px-6">
            <a href="#hero" className="group flex items-center gap-2.5">
              <img
                src={getSnsLogoUrl(lang)}
                alt={tr('눈히어로', 'SNSHero')}
                className="h-10 w-auto object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] transition-transform group-hover:scale-105 sm:h-12"
              />
            </a>

            <nav className="hidden items-center gap-5 text-xs font-extrabold text-amber-100/85 lg:flex">
              <a href="#world" className="hover:text-amber-300">
                {tr('극장판·세계관', 'Anime & World')}
              </a>
              <a href="#strengths" className="hover:text-amber-300">
                {tr('RPG 강점', 'Why RPG')}
              </a>
              <a href="#gameplay" className="hover:text-amber-300">
                {tr('3대 핵심 플레이', 'Gameplay')}
              </a>
              <a href="#heroes" className="hover:text-amber-300">
                {tr('주역 4인', '4 Heroes')}
              </a>
              <a href="#universe" className="hover:text-amber-300">
                {tr('웹툰·애니·웹소설', 'Webtoon & Anime')}
              </a>
              <a
                href={communityHref}
                data-testid="nav-community-link"
                className="hover:text-amber-300"
              >
                {tr('커뮤니티', 'Community')}
              </a>
            </nav>

            <div className="flex items-center gap-2 sm:gap-2.5">
              <div className="relative">
                <button
                  type="button"
                  data-testid="header-lang-toggle"
                  aria-expanded={langMenuOpen}
                  aria-label={tr('언어 선택', 'Select Language')}
                  onClick={() => setLangMenuOpen((prev) => !prev)}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-amber-400/40 bg-black/55 px-3 py-1.5 text-xs font-extrabold text-amber-100 transition hover:border-amber-300/70 hover:bg-black/75"
                >
                  <span aria-hidden="true" className="text-sm leading-none">
                    {getLanguageMeta(isKo ? 'ko' : 'en').flag}
                  </span>
                  <span>{getLanguageMeta(isKo ? 'ko' : 'en').shortLabel}</span>
                  <span aria-hidden="true" className="text-[10px] text-amber-300/80">
                    {langMenuOpen ? '▲' : '▼'}
                  </span>
                </button>
                {langMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setLangMenuOpen(false)}
                    />
                    <div
                      data-testid="header-lang-menu"
                      className="absolute right-0 z-50 mt-2 flex w-40 flex-col gap-1 rounded-2xl border border-amber-400/40 bg-[#1a130e]/95 p-2 shadow-2xl backdrop-blur-md"
                    >
                      {PROMO_LANGUAGES.map((item) => {
                        const active = item.code === 'ko' ? isKo : !isKo;
                        return (
                          <button
                            key={item.code}
                            type="button"
                            data-testid={`header-lang-${item.code}`}
                            onClick={() => {
                              setLang(item.code);
                              setLangMenuOpen(false);
                            }}
                            className={`flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-left text-xs font-extrabold transition ${
                              active
                                ? 'bg-amber-400 text-[#1b120b] shadow-sm'
                                : 'text-amber-100/85 hover:bg-white/10 hover:text-amber-100'
                            }`}
                          >
                            <span aria-hidden="true" className="text-sm leading-none">
                              {item.flag}
                            </span>
                            <span className="truncate">{item.nativeName}</span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
              <a
                href={gameHref}
                data-testid="header-play-now-btn"
                onClick={() =>
                  trackHeroEvent('hero_promo_cta_click', { cta_id: 'header_play_now', lang })
                }
                className="hs-promo-cta-purple inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold tracking-wide sm:px-6 sm:text-sm"
              >
                <span>{tr('바로 플레이', 'Play Now')}</span>
                <ChevronRight className="h-4 w-4" />
              </a>
            </div>
          </div>
        </header>

        {/* =====================================================================
            2. Hero Banner (#hero) — Original Action RPG First Impression
        ===================================================================== */}
        <section
          id="hero"
          style={{ backgroundImage: `url(${SNS_LOCATIONS.TAVERN_EXTERIOR})` }}
          className="relative flex min-h-[480px] w-full items-center justify-center overflow-hidden bg-cover bg-center px-4 py-14 sm:min-h-[560px] sm:py-20"
        >
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 50% 44%, rgba(251, 191, 36, 0.2) 0%, rgba(20, 11, 5, 0.74) 55%, rgba(10, 6, 3, 0.96) 100%)',
            }}
          />

          <img
            src="/hs-assets/characters/cutouts/041_Kadan.webp"
            alt=""
            aria-hidden="true"
            decoding="async"
            className="pointer-events-none absolute -left-12 bottom-0 h-[210px] w-auto object-contain opacity-25 sm:-left-10 sm:h-[300px] sm:opacity-60 lg:-left-4 lg:h-[390px] lg:opacity-95"
          />
          <img
            src="/hs-assets/characters/cutouts/062_Celia.webp"
            alt=""
            aria-hidden="true"
            decoding="async"
            className="pointer-events-none absolute -right-12 bottom-0 h-[210px] w-auto object-contain opacity-25 sm:-right-10 sm:h-[300px] sm:opacity-60 lg:-right-4 lg:h-[390px] lg:opacity-95"
          />

          <div className="relative z-10 mx-auto flex max-w-3xl flex-col items-center text-center">
            <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-amber-300/60 bg-amber-950/85 px-3.5 py-1 text-[11px] font-extrabold tracking-wider text-amber-200 uppercase sm:text-xs">
              <Swords className="h-3.5 w-3.5 text-amber-300" />
              <span>
                {tr(
                  '오리지널 작품 기반 정통 액션 RPG',
                  'ORIGINAL STORY ACTION RPG',
                )}
              </span>
            </span>

            <img
              src={getSnsLogoUrl(lang)}
              alt=""
              aria-hidden="true"
              className="mb-3 w-[230px] max-w-[74vw] drop-shadow-[0_14px_28px_rgba(0,0,0,0.95)] sm:w-[340px]"
            />

            <h1 className="promo-outline break-keep text-2xl font-black leading-tight text-white sm:text-4xl lg:text-5xl">
              {isKo
                ? '눈히어로 : 카단의 여정'
                : "SNSHero : Kadan's Journey"}
            </h1>

            <p className="promo-outline mt-3 max-w-2xl break-keep text-sm font-bold leading-relaxed text-amber-100/95 sm:text-base">
              {tr(
                '직접 카단이 되어 40화 대서사시를 걷는 무설치 정통 액션 RPG · 풀컬러 공식 웹툰 · 40화 애니메이션 & 극장판 · PC/모바일 원핸드 AUTO 성장',
                'Step into Kadan’s boots across a 40-episode original action RPG · Full-color official webtoon · 40-EP anime & full movie · Zero-install browser play with one-handed AUTO growth',
              )}
            </p>

            <div
              data-testid="promo-rpg-highlights"
              className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px] font-extrabold sm:text-xs"
            >
              <a
                href="#gameplay"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-amber-300/65 bg-amber-950/85 px-3.5 py-1.5 text-amber-100 shadow transition hover:border-yellow-200 hover:bg-amber-900/90"
              >
                <Compass className="h-3.5 w-3.5 text-amber-300" />
                <span>
                  {tr(
                    '필드 오픈월드 · 타워 웨이브 · 엘윈 기지마을',
                    'Open World · Tower Waves · Elwin Village',
                  )}
                </span>
              </a>
              <a
                href="#universe"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-sky-300/60 bg-sky-950/85 px-3.5 py-1.5 text-sky-100 shadow transition hover:border-sky-200 hover:bg-sky-900/90"
              >
                <Layers className="h-3.5 w-3.5 text-sky-300" />
                <span>
                  {tr(
                    '공식 풀컬러 웹툰 · 40화 애니메이션 & 극장판',
                    'Official Full-Color Webtoon · 40-EP Anime & Movie',
                  )}
                </span>
              </a>
            </div>

            <div
              data-testid="promo-hero-cta-pair"
              className="mt-6 flex flex-wrap items-center justify-center gap-3"
            >
              <a
                href={gameHref}
                data-testid="promo-hero-primary-cta"
                onClick={() =>
                  trackHeroEvent('hero_promo_cta_click', { cta_id: 'hero_primary_play', lang })
                }
                className="hs-promo-cta-purple inline-flex min-h-[52px] items-center gap-2 rounded-full px-8 py-3 text-base font-extrabold tracking-wide sm:text-lg"
              >
                <Gamepad2 className="h-5 w-5" />
                <span>{tr('지금 무료로 플레이', 'Play Free Now')}</span>
              </a>
              <a
                href="#gameplay"
                data-testid="promo-hero-secondary-cta"
                className="inline-flex min-h-[52px] items-center gap-2 rounded-full border-2 border-amber-300/80 bg-amber-950/85 px-6 py-3 text-sm font-extrabold text-amber-100 shadow-lg transition hover:bg-amber-900 sm:text-base"
              >
                <Sparkles className="h-4 w-4 text-yellow-300" />
                <span>{tr('인게임 플레이 살펴보기', 'Explore Gameplay')}</span>
              </a>
            </div>
          </div>
        </section>

        <div className="hs-promo-divider" />

        {/* =====================================================================
            3. Original Story World & Official Anime (#world)
        ===================================================================== */}
        <section
          id="world"
          style={{ backgroundImage: `url(${SNS_LOCATIONS.BOX_TABLE})` }}
          className="relative bg-cover bg-center py-12 sm:py-16"
        >
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(18, 10, 5, 0.92) 0%, rgba(28, 16, 8, 0.86) 50%, rgba(16, 9, 4, 0.94) 100%)',
            }}
          />
          <div className="relative z-10 mx-auto grid max-w-6xl grid-cols-1 items-center gap-8 px-4 sm:px-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="text-xs font-extrabold uppercase tracking-[0.2em] text-amber-400">
                ORIGINAL STORY ACTION RPG
              </div>
              <h2 className="promo-outline mt-1 break-keep text-2xl font-black text-amber-50 sm:text-3xl">
                {tr(
                  '직접 카단이 되어 체험하는 40화 대서사시',
                  'Live the 40-Episode Saga as Kadan',
                )}
              </h2>
              <p className="mt-3 break-keep text-sm leading-relaxed text-amber-100/85 sm:text-base">
                {tr(
                  '『눈히어로 : 카단의 여정』은 원작 웹소설·풀컬러 웹툰·40화 공식 애니메이션을 바탕으로 제작된 정통 액션 RPG입니다. 직접 필드를 달리고 보스를 돌파하며 플레이하는 동안, 원작의 방대한 세계관과 인물들의 서사를 가장 깊고 생생하게 이해할 수 있습니다.',
                  'SNSHero: Kadan’s Journey is a true action RPG built on an original 40-episode web novel, full-color webtoon, and official anime. As you explore the continent and battle story bosses yourself, you naturally experience every character bond and plot twist in full depth.',
                )}
              </p>
              <div className="mt-5 grid grid-cols-2 gap-2.5 text-xs font-extrabold">
                <div className="rounded-xl border border-amber-400/30 bg-black/45 p-3">
                  <div className="text-base text-amber-300 sm:text-lg">
                    {tr('40화 정통 RPG', '40-EP Action RPG')}
                  </div>
                  <div className="mt-0.5 text-amber-100/75">
                    {tr('필드 · 타워 · 엘윈 기지마을', 'Field · Tower · Base Village')}
                  </div>
                </div>
                <div className="rounded-xl border border-amber-400/30 bg-black/45 p-3">
                  <div className="text-base text-sky-300 sm:text-lg">
                    {tr('풀컬러 웹툰 & 40화 애니', 'Full-Color Webtoon & Anime')}
                  </div>
                  <div className="mt-0.5 text-amber-100/75">
                    {tr('극장판 풀버전 · 40화 쇼츠 · 웹소설', 'Full Movie · 40 Shorts · Novel')}
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div
                data-nosnippet
                className="hs-promo-gold-frame overflow-hidden rounded-2xl bg-black"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-black">
                  {trailerFacadePlaying ? (
                    <iframe
                      key={`${lang}-${activeClip.youtubeId}-${activeClip.listId}`}
                      src={`https://www.youtube-nocookie.com/embed/${activeClip.youtubeId}?${activeClip.listId ? `list=${activeClip.listId}&` : ''}autoplay=1&rel=0&modestbranding=1&enablejsapi=1&origin=${encodeURIComponent(typeof window !== 'undefined' ? window.location.origin : 'https://snshero.com')}`}
                      title={`${tr('눈히어로 공식 애니메이션', 'SNSHero Official Anime')} - ${activeClip.label}`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allowFullScreen
                      className="h-full w-full border-0"
                    />
                  ) : (
                    <button
                      type="button"
                      data-testid="promo-youtube-facade"
                      onClick={() => setTrailerFacadePlaying(true)}
                      className="group relative flex h-full w-full cursor-pointer flex-col items-center justify-center overflow-hidden bg-stone-950 text-center"
                    >
                      <img
                        src={activeClip.thumb}
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 h-full w-full object-cover opacity-80 transition duration-300 group-hover:scale-105 group-hover:opacity-95"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/35" />
                      <span className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full border-2 border-amber-300 bg-amber-500/95 text-xl font-black text-stone-950 shadow-xl transition group-hover:scale-110">
                        ▶
                      </span>
                      <span className="relative z-10 mt-2.5 rounded-full border border-amber-300/60 bg-black/75 px-3.5 py-1 text-xs font-extrabold text-amber-100">
                        {`${tr('공식 극장판·애니메이션 감상', 'Watch Official Anime')} (${activeClip.label})`}
                      </span>
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-500/40 bg-[#1a0f07] px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href={ANIME_FULL_MOVIE_URL}
                      data-testid="promo-youtube-fullmovie-link"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center text-xs font-extrabold text-yellow-300 underline decoration-yellow-400/50 underline-offset-4 hover:text-yellow-200"
                    >
                      {tr('극장판 풀버전 ↗', 'Full Movie (EP01–40) ↗')}
                    </a>
                    <a
                      href={ANIME_PLAYLIST_URL}
                      data-testid="promo-youtube-playlist-link"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center text-xs font-extrabold text-amber-300 underline decoration-amber-400/50 underline-offset-4 hover:text-amber-200"
                    >
                      {tr('40화 애니 ↗', '40-EP Anime ↗')}
                    </a>
                    <a
                      href={ANIME_SHORTS_PLAYLIST_URL}
                      data-testid="promo-youtube-shorts-link"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center text-xs font-extrabold text-sky-300 underline decoration-sky-400/50 underline-offset-4 hover:text-sky-200"
                    >
                      {tr('40화 쇼츠 ↗', '40-EP Shorts ↗')}
                    </a>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {trailerClips.map((clip, idx) => (
                      <button
                        key={clip.id}
                        type="button"
                        onClick={() => {
                          setActiveClipIdx(idx);
                          setTrailerFacadePlaying(false);
                        }}
                        className={`min-h-[44px] cursor-pointer rounded-lg px-3 py-1 text-xs font-extrabold transition ${
                          idx === activeClipIdx
                            ? 'bg-amber-500 text-[#1b0f05]'
                            : 'bg-black/40 text-amber-200/80 hover:bg-amber-950'
                        }`}
                      >
                        {clip.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="hs-promo-divider" />

        {/* =====================================================================
            4. 4 Core Strengths of SNSHero Action RPG (#strengths)
        ===================================================================== */}
        <section id="strengths" className="hs-promo-cosmic py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center">
              <div className="text-xs font-extrabold uppercase tracking-[0.22em] text-indigo-300">
                WHY SNSHERO ACTION RPG
              </div>
              <h2 className="promo-outline mt-1 break-keep text-2xl font-black text-white sm:text-4xl">
                {tr(
                  '눈히어로 액션 RPG만의 4가지 핵심 매력',
                  '4 Reasons to Play SNSHero Action RPG',
                )}
              </h2>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  icon: <BookOpen className="h-6 w-6 text-amber-300" />,
                  title: tr('직접 걷는 40화 오리지널 여정', 'Walk the 40-EP Original Saga'),
                  desc: tr(
                    '플레이어가 직접 카단이 되어 40개 챕터를 돌파하며, 원작 『카단의 여정』의 세계관과 명장면을 게임 속에서 깊이 이해합니다.',
                    'Play directly as Kadan across 40 chapters and immerse yourself in the lore, rivalries, and turning points of the original saga.',
                  ),
                },
                {
                  icon: <Palette className="h-6 w-6 text-emerald-300" />,
                  title: tr('아름다운 캐릭터 디자인', 'Expressive Character Art'),
                  desc: tr(
                    '7등신 웹툰 감성 원화부터 정교한 인게임 스프라이트, 엘윈 보급소에서 커스터마이징하는 카단 전용 스킨까지 완성도 높게 담았습니다.',
                    'Featuring 7-head webtoon-style portraits, handcrafted in-game sprites, and customizable Kadan skins at the Elwin Supply Shop.',
                  ),
                },
                {
                  icon: <Layers className="h-6 w-6 text-sky-300" />,
                  title: tr('풀컬러 웹툰 & 40화 애니메이션', 'Full-Color Webtoon & 40-EP Anime'),
                  desc: tr(
                    '무료 풀컬러 웹툰·극장판 풀버전·40화 애니메이션·쇼츠가 게임과 하나로 이어지며, 10곡 오리지널 OST까지 함께 감상할 수 있습니다.',
                    'Enjoy the free full-color webtoon, full-length anime movie, 40 episodes & Shorts alongside the game—plus a 10-track original OST.',
                  ),
                },
                {
                  icon: <Zap className="h-6 w-6 text-purple-300" />,
                  title: tr('무설치 즉시 실행 & 원핸드 AUTO', 'Zero-Install & One-Handed AUTO'),
                  desc: tr(
                    '설치나 로그인 없이 PC·모바일 브라우저에서 3초 만에 시작하며, 한 손 조작과 AUTO 자동 전투·성장으로 언제 어디서나 쾌적합니다.',
                    'Jump into /game in seconds on PC or mobile with no download or sign-up. One-handed controls and smart AUTO combat make growth effortless.',
                  ),
                },
              ].map((pillar) => (
                <div
                  key={pillar.title}
                  className="hs-promo-gold-frame flex flex-col rounded-2xl bg-[#181230]/90 p-5"
                >
                  <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-amber-300/40 bg-black/40">
                    {pillar.icon}
                  </div>
                  <h3 className="break-keep text-base font-extrabold text-amber-200">
                    {pillar.title}
                  </h3>
                  <p className="mt-1.5 break-keep text-xs leading-relaxed text-indigo-100/85 sm:text-sm">
                    {pillar.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="hs-promo-divider" />

        {/* =====================================================================
            5. 3 Core Gameplay Modes (#gameplay) — Fresh KO/EN /game Captures
        ===================================================================== */}
        <section id="gameplay" className="hs-promo-parchment py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center">
              <div className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#8b5a1b]">
                3 CORE GAMEPLAY PILLARS
              </div>
              <h2 className="promo-outline-dark mt-1 break-keep text-2xl font-black text-[#2b1707] sm:text-4xl">
                {tr(
                  '필드 · 타워 · 엘윈 기지마을 3대 핵심 플레이',
                  'Field Play · Tower Play · Elwin Base Village',
                )}
              </h2>
              <p className="mx-auto mt-2 max-w-2xl break-keep text-xs font-bold text-[#5c3a1a] sm:text-sm">
                {tr(
                  '실제 /game 인게임 화면으로 확인하는 눈히어로 정통 액션 RPG의 3대 핵심 무대',
                  'Captured live from /game — discover the three interconnected stages of SNSHero Action RPG',
                )}
              </p>
            </div>

            {/* Interactive 3-Pillar Selector Tabs */}
            <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {gameplayPillars.map((tab) => {
                const active = tab.id === activeGameplayTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`gameplay-tab-${tab.id}`}
                    onClick={() => setActiveGameplayTab(tab.id)}
                    className={`min-h-[56px] cursor-pointer rounded-xl border-2 px-4 py-3 text-left transition ${
                      active
                        ? 'border-[#8b5a1b] bg-[#2a1709] text-amber-100 shadow-lg'
                        : 'border-[#c39b56] bg-[#fbf1da]/85 text-[#3c230d] hover:bg-[#fff8e8]'
                    }`}
                  >
                    <div
                      className={`text-[11px] font-extrabold ${
                        active ? 'text-amber-300' : 'text-[#8b5a1b]'
                      }`}
                    >
                      {tab.eyebrow}
                    </div>
                    <div className="mt-0.5 text-sm font-extrabold sm:text-base">{tab.title}</div>
                  </button>
                );
              })}
            </div>

            {/* Active Pillar Showcase Panel */}
            <div
              data-testid="gameplay-active-panel"
              className="hs-promo-gold-frame mt-4 overflow-hidden rounded-2xl bg-[#241409] text-amber-50"
            >
              <div className="grid grid-cols-1 items-center lg:grid-cols-12">
                <div className="relative aspect-video w-full overflow-hidden bg-black lg:col-span-7">
                  <img
                    key={activeGameplay.imageUrl}
                    src={activeGameplay.imageUrl}
                    alt={activeGameplay.title}
                    data-testid="gameplay-active-screenshot"
                    decoding="async"
                    className="h-full w-full object-cover object-center"
                  />
                </div>
                <div className="p-5 sm:p-7 lg:col-span-5">
                  <div className="text-xs font-extrabold tracking-wider text-amber-400">
                    {activeGameplay.eyebrow}
                  </div>
                  <h3 className="mt-1.5 break-keep text-xl font-black text-white sm:text-2xl">
                    {activeGameplay.headline}
                  </h3>
                  <p className="mt-2.5 break-keep text-sm leading-relaxed text-amber-100/85">
                    {activeGameplay.desc}
                  </p>

                  {activeGameplay.tavernNote && (
                    <p
                      data-testid="village-tavern-card-note"
                      className="mt-2.5 rounded-lg border border-amber-400/25 bg-black/35 px-3 py-2 text-xs font-semibold text-amber-200/90"
                    >
                      {tr(
                        '※ 엘윈 선술집 안에서는 미니게임으로 ',
                        '※ Inside Elwin Tavern, you can also play the ',
                      )}
                      <a
                        href="/card"
                        className="font-extrabold text-amber-300 underline underline-offset-4 hover:text-yellow-200"
                      >
                        {tr('눈히어로 전략 카드게임(/card)', 'SNSHero Strategy Card Game (/card)')}
                      </a>
                      {tr('도 가볍게 즐길 수 있습니다.', ' as a tavern mini-game.')}
                    </p>
                  )}

                  <ul className="mt-4 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {activeGameplay.highlights.map((h) => (
                      <li
                        key={h}
                        className="flex items-center gap-1.5 rounded-lg border border-amber-400/20 bg-black/35 px-2.5 py-1.5 text-[11px] font-bold text-amber-100"
                      >
                        <span className="text-amber-300">✦</span>
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-5">
                    <a
                      href={activeGameplay.ctaHref}
                      className="hs-promo-cta-purple inline-flex min-h-[46px] items-center gap-2 rounded-full px-6 py-2.5 text-sm font-extrabold"
                    >
                      <span>{activeGameplay.ctaText}</span>
                      <ChevronRight className="h-4 w-4" />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* All 3 Gameplay Screenshots Overview Grid */}
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
              {gameplayPillars.map((item) => (
                <div
                  key={`card-${item.id}`}
                  className="hs-promo-gold-frame flex flex-col justify-between overflow-hidden rounded-2xl bg-[#1a0f07] text-amber-50"
                >
                  <div>
                    <div className="aspect-video w-full overflow-hidden bg-black">
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        data-testid={`gameplay-card-img-${item.id}`}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="p-4">
                      <div className="text-[11px] font-extrabold text-amber-300">
                        {item.eyebrow}
                      </div>
                      <h3 className="mt-1 text-lg font-black text-white">{item.title}</h3>
                      <p className="mt-1.5 break-keep text-xs leading-relaxed text-amber-100/80">
                        {item.headline}
                      </p>
                    </div>
                  </div>
                  <div className="px-4 pb-4">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveGameplayTab(item.id);
                        document
                          .getElementById('gameplay')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-amber-400/45 bg-black/45 px-4 py-2 text-xs font-extrabold text-amber-200 transition hover:border-amber-300 hover:bg-amber-950/60"
                    >
                      <span>{tr('자세히 보기', 'Inspect Details')}</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="hs-promo-divider" />

        {/* =====================================================================
            6. 4 Main Action RPG Heroes (#heroes) — Kadan · Silia · Ignis · Grimli
        ===================================================================== */}
        <section id="heroes" className="hs-promo-tavern py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center">
              <div className="text-xs font-extrabold uppercase tracking-[0.22em] text-amber-400">
                4 MAIN RPG HEROES
              </div>
              <h2 className="promo-outline mt-1 break-keep text-2xl font-black text-white sm:text-4xl">
                {tr('카단의 여정을 함께하는 주역 4인', 'Meet the 4 Core Action RPG Heroes')}
              </h2>
              <p className="mx-auto mt-2 max-w-xl break-keep text-xs font-bold text-amber-200/80 sm:text-sm">
                {tr(
                  '7등신 웹툰 감성 원화와 고유 필살기로 무장한 카단·실리아·이그니스·그림리 4인 파티',
                  'Battle side by side with Kadan, Silia, Ignis, and Grimli—each with expressive artwork and signature ultimates',
                )}
              </p>
            </div>

            <div className="mt-6 flex flex-wrap justify-center gap-2.5">
              {MAIN_RPG_HEROES.map((hero) => {
                const isSelected = hero.id === selectedHeroId;
                return (
                  <button
                    key={hero.id}
                    type="button"
                    data-testid={`hero-tab-${hero.id}`}
                    onClick={() => setSelectedHeroId(hero.id)}
                    className={`flex min-h-[46px] cursor-pointer items-center gap-2 rounded-full border-2 px-4 py-2 text-xs font-extrabold transition sm:px-5 sm:text-sm ${
                      isSelected
                        ? 'border-amber-300 bg-amber-500/25 text-white shadow-[0_0_16px_rgba(251,191,36,0.4)]'
                        : 'border-amber-600/40 bg-black/45 text-amber-200/85 hover:border-amber-400 hover:text-white'
                    }`}
                  >
                    <img
                      src={hero.cutoutUrl}
                      alt=""
                      aria-hidden="true"
                      className="h-6 w-6 rounded-full border border-amber-300/60 bg-black/50 object-cover object-top"
                    />
                    <span>{isKo ? hero.nameKo : hero.nameEn}</span>
                  </button>
                );
              })}
            </div>

            <div
              style={{ background: selectedHero.frameGradient }}
              className="hs-promo-gold-frame mt-6 overflow-hidden rounded-3xl p-[2px]"
            >
              <div className="grid grid-cols-1 items-center gap-6 rounded-[21px] bg-[#140c07]/95 p-5 sm:p-8 lg:grid-cols-12">
                <div className="relative flex flex-col items-center justify-center lg:col-span-5">
                  <div
                    style={{ backgroundColor: selectedHero.accentColor }}
                    className="pointer-events-none absolute inset-6 rounded-full opacity-20 blur-3xl"
                  />
                  <img
                    key={selectedHero.cutoutUrl}
                    src={selectedHero.cutoutUrl}
                    alt={isKo ? selectedHero.nameKo : selectedHero.nameEn}
                    loading="lazy"
                    decoding="async"
                    className="relative max-h-[300px] w-auto object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.85)] sm:max-h-[360px]"
                  />
                </div>

                <div className="lg:col-span-7">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-amber-400/50 bg-black/45 px-3 py-1 text-xs font-extrabold text-amber-300">
                      {isKo ? selectedHero.roleKo : selectedHero.roleEn}
                    </span>
                    <span className="rounded-full border border-sky-400/40 bg-sky-950/60 px-3 py-1 text-xs font-extrabold text-sky-200">
                      {isKo ? selectedHero.elementKo : selectedHero.elementEn}
                    </span>
                  </div>

                  <h3 className="mt-3 text-2xl font-black text-white sm:text-3xl">
                    {isKo ? selectedHero.nameKo : selectedHero.nameEn}
                    <span className="ml-2 block text-sm font-bold text-amber-300 sm:inline sm:text-base">
                      — {isKo ? selectedHero.titleKo : selectedHero.titleEn}
                    </span>
                  </h3>

                  <p className="mt-3 break-keep text-sm leading-relaxed text-amber-100/90 sm:text-base">
                    {isKo ? selectedHero.storyKo : selectedHero.storyEn}
                  </p>

                  <blockquote className="mt-3 border-l-2 border-amber-400/70 pl-3 text-xs font-bold italic text-amber-200/85 sm:text-sm">
                    {isKo ? selectedHero.quoteKo : selectedHero.quoteEn}
                  </blockquote>

                  <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-amber-400/35 bg-black/45 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-sky-300">
                        {tr('시그니처 필살기', 'Signature Ultimate')}
                      </div>
                      <div className="mt-0.5 text-sm font-black text-white sm:text-base">
                        {isKo ? selectedHero.ultimateNameKo : selectedHero.ultimateNameEn}
                      </div>
                      <p className="mt-1 break-keep text-xs text-amber-200/85">
                        {isKo ? selectedHero.ultimateDescKo : selectedHero.ultimateDescEn}
                      </p>
                    </div>
                    <a
                      href={gameHref}
                      className="hs-promo-cta-purple inline-flex min-h-[46px] shrink-0 items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-extrabold sm:text-sm"
                    >
                      <span>{tr('파티 출격하기', 'Join the Party')}</span>
                      <ChevronRight className="h-4 w-4" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="hs-promo-divider" />

        {/* =====================================================================
            7. Featured Official Webtoon, 40-EP Anime & Original Universe (#universe)
        ===================================================================== */}
        <section
          id="universe"
          data-testid="promo-universe-section"
          className="bg-gradient-to-b from-[#0b1636] to-[#0b101d] py-12 sm:py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center">
              <div className="text-xs font-extrabold uppercase tracking-[0.22em] text-sky-400">
                OFFICIAL WEBTOON &amp; 40-EP ANIME
              </div>
              <h2 className="promo-outline mt-1 break-keep text-2xl font-black text-white sm:text-4xl">
                {tr(
                  '공식 풀컬러 웹툰 · 40화 애니메이션 & 극장판',
                  'Official Full-Color Webtoon · 40-EP Anime & Movie',
                )}
              </h2>
              <p className="mx-auto mt-2 max-w-2xl break-keep text-xs font-bold text-sky-100/85 sm:text-sm">
                {tr(
                  '게임 속 카단의 여정을 풀컬러 웹툰과 40화 애니메이션·극장판 풀버전으로 함께 감상하세요. 엘윈 기지마을의 3D 영화관·3D 도서관에서도 바로 이어 볼 수 있습니다.',
                  'Experience Kadan’s saga through our free full-color webtoon, 40-episode anime series, and full-length movie—on the web or right inside Elwin Village’s 3D Cinema & 3D Library.',
                )}
              </p>
            </div>

            {/* Primary 2-Column Spotlight: Full-Color Webtoon + 40-EP Anime & Full Movie */}
            <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div
                data-testid="promo-featured-webtoon-card"
                className="hs-promo-gold-frame group flex flex-col justify-between overflow-hidden rounded-3xl bg-[#12192c]"
              >
                <div>
                  <a href="/webtoon.html" className="block aspect-video overflow-hidden bg-black">
                    <img
                      src={
                        isKo
                          ? '/webtoon-v2/thumb_webtoon_ko.webp'
                          : '/webtoon-v2/thumb_webtoon_en.webp'
                      }
                      alt={tr('눈히어로 공식 풀컬러 웹툰', 'SNSHero Official Full-Color Webtoon')}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  </a>
                  <div className="p-5 sm:p-6">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/50 bg-sky-950/75 px-3 py-1 text-[11px] font-extrabold text-sky-200">
                      <Layers className="h-3.5 w-3.5 text-sky-300" />
                      <span>{tr('전 40화 풀컬러 무료 연재', 'All 40 Chapters Free Full-Color')}</span>
                    </span>
                    <h3 className="mt-3 text-xl font-black text-white sm:text-2xl">
                      {tr('공식 풀컬러 웹툰 : 카단의 여정', "Official Full-Color Webtoon : Kadan's Journey")}
                    </h3>
                    <p className="mt-2 break-keep text-xs leading-relaxed text-slate-200/85 sm:text-sm">
                      {tr(
                        '7등신 캐릭터 원화와 박진감 넘치는 컷 연출로 그려낸 카단·실리아·이그니스·그림리의 대서사시! 로그인 없이 지금 바로 1화부터 정주행하세요.',
                        'Follow Kadan, Silia, Ignis, and Grimli through richly illustrated full-color chapters—free to read from Episode 1 with zero sign-up.',
                      )}
                    </p>
                  </div>
                </div>
                <div className="px-5 pb-5 sm:px-6 sm:pb-6">
                  <a
                    href="/webtoon.html"
                    className="hs-promo-cta-purple inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-extrabold"
                  >
                    <span>{tr('풀컬러 웹툰 바로 보기', 'Read Full-Color Webtoon')}</span>
                    <ChevronRight className="h-4 w-4" />
                  </a>
                </div>
              </div>

              <div
                data-testid="promo-featured-anime-card"
                className="hs-promo-gold-frame group flex flex-col justify-between overflow-hidden rounded-3xl bg-[#12192c]"
              >
                <div>
                  <a
                    href={ANIME_FULL_MOVIE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="relative block aspect-video overflow-hidden bg-black"
                  >
                    <img
                      src="/hs-assets/screenshots/promo_anime_fullmovie.webp"
                      alt={tr('눈히어로 공식 극장판 & 40화 애니메이션', 'SNSHero Official Movie & 40-EP Anime')}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full border border-amber-300/70 bg-black/80 px-3 py-1 text-[11px] font-extrabold text-amber-200">
                      ▶ {tr('EP 01–40 극장판', 'EP 01–40 Movie')}
                    </span>
                  </a>
                  <div className="p-5 sm:p-6">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-950/75 px-3 py-1 text-[11px] font-extrabold text-amber-200">
                      <Sparkles className="h-3.5 w-3.5 text-yellow-300" />
                      <span>{tr('극장판 풀버전 + 40화 본편 + 40화 쇼츠', 'Full Movie + 40 Episodes + 40 Shorts')}</span>
                    </span>
                    <h3 className="mt-3 text-xl font-black text-white sm:text-2xl">
                      {tr('공식 40화 애니메이션 & 극장판 풀버전', 'Official 40-EP Anime & Full-Length Movie')}
                    </h3>
                    <p className="mt-2 break-keep text-xs leading-relaxed text-slate-200/85 sm:text-sm">
                      {tr(
                        '엘윈 설원의 첫 서약부터 심연의 최종 결전까지 40화 전편을 애니메이션으로 완성했습니다. 극장판 몰아보기와 에피소드별 감상을 모두 지원합니다.',
                        'Watch the entire 40-episode saga animated from Elwin’s snowy oath to the Abyssal finale—available as a full movie or episode playlist.',
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 px-5 pb-5 sm:px-6 sm:pb-6">
                  <a
                    href={ANIME_FULL_MOVIE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hs-promo-cta-purple inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-extrabold"
                  >
                    <span>{tr('극장판 풀버전 ↗', 'Full Movie ↗')}</span>
                  </a>
                  <a
                    href={ANIME_PLAYLIST_URL}
                    data-testid="promo-universe-anime-card"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-full border border-amber-400/60 bg-amber-950/70 px-5 py-2.5 text-sm font-extrabold text-amber-100 transition hover:bg-amber-900/80"
                  >
                    <span>{tr('40화 애니 ↗', '40-EP Anime ↗')}</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Secondary 2-Column Cards: 40-EP Anime Shorts + 40-EP Official Web Novel */}
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <a
                href={ANIME_SHORTS_PLAYLIST_URL}
                data-testid="promo-universe-shorts-card"
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col overflow-hidden rounded-2xl border border-sky-400/45 bg-[#12192c] transition hover:-translate-y-0.5 hover:border-sky-300 sm:flex-row"
              >
                <div className="aspect-video w-full shrink-0 overflow-hidden bg-black sm:w-48">
                  <img
                    src="/hs-assets/screenshots/promo_anime_shorts.webp"
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-col justify-center p-4">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-sky-200">
                    <Flame className="h-4 w-4 text-sky-300" />
                    <span>{tr('에피소드 40화 애니메이션 쇼츠 ↗', '40-EP Anime Shorts ↗')}</span>
                  </div>
                  <p className="mt-1 break-keep text-xs leading-relaxed text-slate-300/85">
                    {tr(
                      '바쁜 순간에도 빠르게 즐기는 9:16 세로 숏폼 하이라이트 40편 모음',
                      '40 vertical 9:16 highlight Shorts capturing the best battle & story moments.',
                    )}
                  </p>
                </div>
              </a>

              <a
                href="/book.html"
                className="group flex flex-col overflow-hidden rounded-2xl border border-amber-400/35 bg-[#12192c] transition hover:-translate-y-0.5 hover:border-amber-300 sm:flex-row"
              >
                <div className="aspect-video w-full shrink-0 overflow-hidden bg-black sm:w-48">
                  <img
                    src="/webtoon-assets/episode_01/scene_04.webp"
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-col justify-center p-4">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-amber-200">
                    <BookOpen className="h-4 w-4 text-amber-300" />
                    <span>{tr('공식 완결 웹소설 (1~40화)', 'Official 40-EP Web Novel')}</span>
                  </div>
                  <p className="mt-1 break-keep text-xs leading-relaxed text-slate-300/85">
                    {tr(
                      '세계관의 디테일과 인물 심리를 깊이 담은 40화 원작 소설 전 회차 무료 열람',
                      'Read all 40 chapters of the original fantasy novel free with full lore & dialogue.',
                    )}
                  </p>
                </div>
              </a>
            </div>

            {/* Compact 1-Line OST Preview Bar (Subtle Complement) */}
            <div
              data-testid="promo-ost-compact-bar"
              className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/25 bg-black/45 px-4 py-3"
            >
              <div className="flex items-center gap-2.5 text-xs font-extrabold text-amber-200">
                <Music className="h-4 w-4 shrink-0 text-amber-300" />
                <span>
                  {tr(
                    '오리지널 OST 10곡 (인게임 3D 음악연주장 수록) :',
                    '10-Track Original OST (In-Game 3D Concert Hall):',
                  )}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {SNSHERO_OST_ALBUM.slice(0, 4).map((track) => {
                  const isPlaying = playingTrackId === track.id;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      data-testid={`ost-play-${track.id}`}
                      onClick={() => toggleOstTrack(track.id, track.url)}
                      className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold transition ${
                        isPlaying
                          ? 'border-yellow-200 bg-amber-400 text-[#1b0f05]'
                          : 'border-amber-400/35 bg-stone-950/80 text-amber-100 hover:border-amber-300'
                      }`}
                    >
                      {isPlaying ? (
                        <Pause className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {isKo ? track.characterKo.split(' ')[0] : track.characterEn.split(' ')[0]} ·{' '}
                        {formatDuration(track.durationSec)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold">
              <a
                href="https://comic.naver.com/challenge/list?titleId=857363"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center rounded-full border border-slate-700 bg-[#12192c] px-4 py-1.5 text-amber-100 transition hover:border-amber-300"
              >
                {tr('네이버 도전만화 ↗', 'Naver Webtoon ↗')}
              </a>
              <a
                href="https://novel.naver.com/challenge/list?novelId=1250635"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center rounded-full border border-slate-700 bg-[#12192c] px-4 py-1.5 text-amber-100 transition hover:border-amber-300"
              >
                {tr('네이버 웹소설 ↗', 'Naver Novel ↗')}
              </a>
              <a
                href="https://nlink.munpia.com/link/munpia/novel/616551"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center rounded-full border border-slate-700 bg-[#12192c] px-4 py-1.5 text-amber-100 transition hover:border-amber-300"
              >
                {tr('문피아 ↗', 'Munpia ↗')}
              </a>
              <a
                href={ANIME_FULL_MOVIE_URL}
                data-testid="promo-youtube-fullmovie-channel-link"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center rounded-full border border-amber-400/60 bg-[#12192c] px-4 py-1.5 text-yellow-200 transition hover:border-yellow-300"
              >
                {tr('유튜브 극장판 풀버전 ↗', 'YouTube Full Movie ↗')}
              </a>
              <a
                href={ANIME_PLAYLIST_URL}
                data-testid="promo-youtube-channel-link"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center rounded-full border border-slate-700 bg-[#12192c] px-4 py-1.5 text-amber-100 transition hover:border-amber-300"
              >
                {tr('40화 애니메이션 ↗', '40-EP Anime ↗')}
              </a>
              <a
                href={ANIME_SHORTS_PLAYLIST_URL}
                data-testid="promo-youtube-shorts-channel-link"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center rounded-full border border-slate-700 bg-[#12192c] px-4 py-1.5 text-sky-200 transition hover:border-sky-300"
              >
                {tr('40화 쇼츠 ↗', '40-EP Shorts ↗')}
              </a>
              <a
                href="https://github.com/Dayyoung/snshero"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center rounded-full border border-slate-700 bg-[#12192c] px-4 py-1.5 text-amber-100 transition hover:border-amber-300"
              >
                {tr('GitHub 오픈소스 ↗', 'GitHub ↗')}
              </a>
            </div>
          </div>
        </section>

        <div className="hs-promo-divider" />

        {/* =====================================================================
            8. Zero-Install RPG Launch Banner (#play-now)
        ===================================================================== */}
        <section
          id="play-now"
          style={{ backgroundImage: `url(${SNS_LOCATIONS.PACK_ALTAR})` }}
          className="relative overflow-hidden bg-cover bg-center py-14 sm:py-20"
        >
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(251, 191, 36, 0.22) 0%, rgba(16, 9, 4, 0.88) 68%, rgba(8, 5, 2, 0.96) 100%)',
            }}
          />
          <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center px-4 text-center sm:px-6">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/50 bg-black/55 px-4 py-1 text-xs font-extrabold text-amber-200">
              <Home className="h-3.5 w-3.5 text-amber-300" />
              <span>
                {tr(
                  'PC · 모바일 웹 브라우저 무설치 즉시 실행',
                  'Instant Zero-Install Play on PC & Mobile',
                )}
              </span>
            </div>

            <h2 className="promo-outline mt-4 break-keep text-2xl font-black text-white sm:text-4xl">
              {tr(
                '지금 엘윈 마을로 입장해 카단의 여정을 시작하세요!',
                "Enter Elwin Village and Begin Kadan's Journey!",
              )}
            </h2>
            <p className="mt-2.5 max-w-xl break-keep text-xs font-bold text-amber-100/85 sm:text-sm">
              {tr(
                '회원가입과 다운로드 없이 바로 필드 오픈월드·타워 웨이브·엘윈 기지마을을 무료로 플레이할 수 있습니다.',
                'No download, no sign-up—jump straight into the 40-episode open world, tower waves, and Elwin Base Village for free.',
              )}
            </p>
            <a
              href={gameHref}
              data-testid="promo-bottom-play-cta"
              onClick={() =>
                trackHeroEvent('hero_promo_cta_click', { cta_id: 'bottom_enter_village', lang })
              }
              className="hs-promo-cta-purple mt-6 inline-flex min-h-[52px] items-center gap-2 rounded-full px-9 py-3.5 text-base font-extrabold tracking-wide sm:text-lg"
            >
              <Gamepad2 className="h-5 w-5" />
              <span>{tr('카단의 여정 바로 시작', "Start Kadan's Journey")}</span>
            </a>
          </div>
        </section>

        {/* =====================================================================
            Global Footer
        ===================================================================== */}
        <footer className="border-t border-amber-900/50 bg-[#151210] px-4 py-10 text-center text-xs text-stone-400">
          <div className="mx-auto max-w-4xl">
            <img
              src={getSnsLogoUrl(lang)}
              alt=""
              aria-hidden="true"
              className="mx-auto h-9 w-auto opacity-90"
            />
            <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 font-bold text-stone-300">
              <a href="/game" className="inline-flex min-h-[44px] items-center hover:text-amber-300">
                {tr('게임 시작', 'Play Action RPG')}
              </a>
              <a href="#gameplay" className="inline-flex min-h-[44px] items-center hover:text-amber-300">
                {tr('3대 핵심 플레이', 'Core Gameplay')}
              </a>
              <a href="#heroes" className="inline-flex min-h-[44px] items-center hover:text-amber-300">
                {tr('주역 4인', '4 Heroes')}
              </a>
              <a href="/webtoon.html" className="inline-flex min-h-[44px] items-center hover:text-amber-300">
                {tr('풀컬러 웹툰', 'Webtoon')}
              </a>
              <a
                href={ANIME_FULL_MOVIE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center hover:text-amber-300"
              >
                {tr('40화 애니·극장판 ↗', '40-EP Anime ↗')}
              </a>
              <a href="/book.html" className="inline-flex min-h-[44px] items-center hover:text-amber-300">
                {tr('웹소설', 'Novel')}
              </a>
              <a
                href={communityHref}
                data-testid="footer-community-link"
                className="inline-flex min-h-[44px] items-center hover:text-amber-300"
              >
                {tr('커뮤니티', 'Community')}
              </a>
              <a
                href={licenseHref}
                className="inline-flex min-h-[44px] items-center hover:text-amber-300"
              >
                {tr('라이선스 · 개인정보', 'License & Privacy')}
              </a>
            </div>

            <div
              data-testid="footer-language-switcher"
              className="mt-4 flex items-center justify-center"
            >
              <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-amber-400/30 bg-black/35 p-1.5">
                {PROMO_LANGUAGES.map((item) => {
                  const active = item.code === 'ko' ? isKo : !isKo;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      data-testid={`footer-lang-${item.code}`}
                      onClick={() => setLang(item.code)}
                      className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                        active
                          ? 'bg-amber-400 text-[#1b120b] shadow-sm'
                          : 'text-amber-200/80 hover:bg-white/10 hover:text-amber-100'
                      }`}
                    >
                      <span aria-hidden="true">{item.flag}</span>
                      <span>{item.nativeName}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <p
              id="kr-official-directory"
              className="mx-auto mt-4 max-w-3xl text-[11px] leading-relaxed text-stone-400"
            >
              {tr(
                '눈히어로 : 카단의 여정 (SNSHero.com) — 오리지널 작품 기반 무설치 정통 액션 RPG · 40화 오픈월드 필드 탐험(말·마차·선박·패러글라이더 · 실시간 협동/PK · AUTO 성장) · 타워 웨이브 전투 & 무료 슬롯머신 필살기 · 엘윈 기지마을(은행·무기고·성진의 제단·대장간·보급소·3D 도서관·영화관·10곡 OST 음악연주장·오락실·선술집) · 주역 4인(카단·실리아·이그니스·그림리) · 공식 웹소설·웹툰·극장판 애니메이션',
                "SNSHero : Kadan's Journey (SNSHero.com) — Original Story Free Browser Action RPG · 40-Episode Open World Field (Mounts, Live Co-op/PK, AUTO Growth) · Tower Wave Action & Free Slot Ultimates · Elwin Base Village (Bank, Armory, Altar, Forge, Supply Shop, 3D Library, Cinema, 10-Track OST Concert Hall, Arcade & Tavern) · 4 Core Heroes (Kadan, Silia, Ignis, Grimli) · Official Web Novel, Webtoon & Anime",
              )}
            </p>
            <p className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] text-stone-400">
              <span>
                {tr(
                  '본 게임·웹소설·웹툰은 저작권 및 라이선스가 적용된 눈히어로 독자 저작물입니다.',
                  'This game, web novel, and webtoon are original works protected by SNSHero copyright & license.',
                )}
              </span>
              <a
                href={licenseHref}
                data-testid="footer-license-link"
                className="inline-flex min-h-[44px] items-center font-bold text-amber-300 underline underline-offset-4 hover:text-amber-200"
              >
                {tr('자세히 보기', 'Learn More')}
              </a>
            </p>
            <p className="mt-1 text-[11px] text-stone-500">
              © 2026 SNSHero (SNSHero.com) · Kadan&apos;s Journey Action RPG.
            </p>
          </div>
        </footer>
      </div>
    </SharedAdSenseShell>
  );
};
