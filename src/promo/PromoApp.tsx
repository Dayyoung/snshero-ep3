import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Github,
  Music,
  Pause,
  Play,
  PlayCircle,
  Smartphone,
  Youtube,
} from 'lucide-react';
import { SiteAdSenseShell } from '../components/SiteAdSenseShell';
import { SiteFooter, SiteHeader } from '../components/SiteChrome';
import { PwaInstallModal } from '../components/PwaInstallModal';
import { appendAttributionToGameUrl, trackHeroEvent } from '../hearthstone/services/analyticsEvents';
import { usePwaInstall } from '../lib/pwaInstall';
import { SNSHERO_OST_ALBUM, type OstTrackId } from '../quest/ostCatalog';
import { setLanguage } from '../i18n/heroLang';

/* ==========================================================================
 * SNSHero commercial landing (/) — bright cream base + in-game parchment
 * signature (#ddd7c2 · 2px solid #231e19 · gold / crimson accents).
 * Languages: English (default) / Korean only.
 * ========================================================================== */

type PromoLang = 'en' | 'ko';

const LANG_STORAGE_KEY = 'hero_language';

const LINKS = {
  naverWebtoon: 'https://comic.naver.com/challenge/list?titleId=857363',
  naverNovel: 'https://novel.naver.com/challenge/list?novelId=1250635',
  munpia: 'https://nlink.munpia.com/link/munpia/novel/616551',
  animeFullMovie: 'https://www.youtube.com/watch?v=mVP53tgfqx8',
  animePlaylist: 'https://www.youtube.com/watch?v=tdSziYqQizs&list=PLaC0BkxD80Nk',
  animeShorts: 'https://www.youtube.com/watch?v=y8UkYlyJnOM&list=PLZY8bsYRl0sc',
  github: 'https://github.com/Dayyoung/snshero',
} as const;

const PROMO_ASSET_VER = '20261212d';
const SHOT_BASE = '/promo-assets/screenshots';
const DECOR_BASE = '/promo-assets/decor';
const shot = (key: string, lang: PromoLang) => `${SHOT_BASE}/${key}_${lang}.webp?v=${PROMO_ASSET_VER}`;
const decor = (key: string) => `${DECOR_BASE}/${key}.webp?v=${PROMO_ASSET_VER}`;

function isKoreanBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const primary =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages[0]
      : navigator.language || '';
  return primary.toLowerCase().startsWith('ko');
}

function resolveInitialLang(): PromoLang {
  if (typeof window === 'undefined') return 'en';
  try {
    const q = new URLSearchParams(window.location.search).get('lang');
    if (q) return q.toLowerCase().startsWith('ko') ? 'ko' : 'en';
    const stored = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (stored) return stored.toLowerCase().startsWith('ko') ? 'ko' : 'en';
  } catch {
    // ignore storage / URL errors
  }
  return isKoreanBrowser() ? 'ko' : 'en';
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

interface Feature {
  key: string;
  tagEn: string;
  tagKo: string;
  titleEn: string;
  titleKo: string;
  lineEn: string;
  lineKo: string;
  href?: string;
}

const CORE_FEATURES: Feature[] = [
  {
    key: 'openworld',
    tagEn: 'Open World',
    tagKo: '오픈월드',
    titleEn: 'One Seamless Continent',
    titleKo: '하나로 이어진 통합 대륙',
    lineEn: 'Cross the central river bridges into webtoon-born regions, from snowfields to deserts.',
    lineKo: '중앙 강과 다리를 건너 설원부터 사막까지, 웹툰 속 지역을 자유롭게 탐험하세요.',
  },
  {
    key: 'village',
    tagEn: 'Base Village',
    tagKo: '기지마을',
    titleEn: '3-Zone Base Village',
    titleKo: '3구역 기지마을',
    lineEn: 'Gear up, battle and play across Basic, Combat and Entertainment zones.',
    lineKo: '기본·전투·오락 3구역에서 정비하고, 싸우고, 즐기세요.',
  },
  {
    key: 'tower',
    tagEn: 'Tower Mode',
    tagKo: '타워모드',
    titleEn: 'Story Bosses & Infinite Tower',
    titleKo: '40화 보스전 · 무한의 탑',
    lineEn: 'Crush enemy waves, awaken new skills and topple all 40 story bosses.',
    lineKo: '몰려오는 웨이브를 쓸어내고 스킬을 각성해 40화 보스를 격파하세요.',
  },
  {
    key: 'party',
    tagEn: 'Live Party',
    tagKo: '실시간 파티',
    titleEn: 'Real-Time Party Hunting',
    titleKo: '실시간 파티사냥',
    lineEn: 'Team up with live adventurers, or challenge them in real-time PvP.',
    lineKo: '접속 중인 모험가와 협동 사냥하고, 실시간 PvP로 겨뤄보세요.',
  },
  {
    key: 'story',
    tagEn: '40-EP Story',
    tagKo: '40화 스토리',
    titleEn: "Kadan's Journey, Playable",
    titleKo: '직접 플레이하는 카단의 여정',
    lineEn: 'Live the 40-episode saga of the webtoon and web novel as Kadan.',
    lineKo: '웹툰·웹소설 40화 대서사를 카단이 되어 직접 체험하세요.',
  },
];

const ACTIVITY_FEATURES: Feature[] = [
  {
    key: 'mounts',
    tagEn: '4 Mounts',
    tagKo: '탈것 4종',
    titleEn: 'Horse · Carriage · Ship · Glider',
    titleKo: '말 · 마차 · 배 · 패러글라이딩',
    lineEn: 'Gallop, ride, sail and glide across the whole continent.',
    lineKo: '달리고, 타고, 항해하고, 활공하며 대륙을 누비세요.',
  },
  {
    key: 'fishing',
    tagEn: 'Sea Fishing',
    tagKo: '바다 낚시',
    titleEn: 'Set Sail & Fish',
    titleKo: '배 타고 바다 낚시',
    lineEn: 'Board a ship, reel in 7 kinds of fish and salvage rare treasure.',
    lineKo: '배를 타고 출항해 물고기 7종과 희귀 보물을 낚아 올리세요.',
  },
  {
    key: 'worldboss',
    tagEn: 'World Boss',
    tagKo: '월드보스',
    titleEn: 'Giant World Raids',
    titleKo: '거대 월드보스 레이드',
    lineEn: 'Rally with everyone online when a colossal raid boss appears.',
    lineKo: '주기적으로 나타나는 거대 보스를 모두와 함께 토벌하세요.',
  },
  {
    key: 'siege',
    tagEn: 'Siege War',
    tagKo: '공성전',
    titleEn: 'Siege Every 30 Minutes',
    titleKo: '30분마다 열리는 공성전',
    lineEn: 'Fight through 3 siege waves and defeat the Citadel Warlord.',
    lineKo: '3페이즈 웨이브를 돌파하고 성채 총사령관 보스를 토벌하세요.',
  },
];

const ARCADE_FEATURES: Feature[] = [
  {
    key: 'arcade',
    tagEn: 'Arcade',
    tagKo: '오락실',
    titleEn: 'Arcade & Mini-Games',
    titleKo: '오락요소 & 미니게임',
    lineEn: 'Character AI Othello, Royal Slots, Last War and Slime Racing.',
    lineKo: '캐릭터 AI 오델로 · 로열 슬롯 · 라스트 워 · 슬라임 경주.',
    href: '/game',
  },
  {
    key: 'card',
    tagEn: 'Card Game',
    tagKo: '카드게임',
    titleEn: 'Strategy Card Battles',
    titleKo: '전략 카드 대전',
    lineEn: 'Build a deck and duel in a Hearthstone-style card battler.',
    lineKo: '덱을 짜고 하스스톤식 전략 카드 대전으로 승부하세요.',
    href: '/card',
  },
];

/* ---------------------------------- UI ---------------------------------- */

const ShotFrame: React.FC<{
  src: string;
  alt: string;
  eager?: boolean;
  testId?: string;
  className?: string;
}> = ({ src, alt, eager, testId, className = '' }) => (
  <div
    className={`promo-shot-frame relative rounded-sm border-2 border-[#231e19] bg-[#ddd7c2] p-1.5 shadow-[4px_4px_0_#231e19] ${className}`}
  >
    <img
      src={decor('snow_cap_bar')}
      alt=""
      aria-hidden="true"
      loading="lazy"
      decoding="async"
      className="pointer-events-none absolute -top-2.5 left-1 right-1 z-10 h-4 w-[calc(100%-0.5rem)] select-none object-fill opacity-90 sm:-top-3 sm:h-5"
    />
    <div className="relative aspect-video w-full overflow-hidden rounded-[2px] border border-[#231e19]/60 bg-[#231e19]">
      <img
        src={src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        width={1280}
        height={720}
        data-testid={testId}
        className="promo-shot h-full w-full object-cover"
      />
    </div>
  </div>
);

const SectionHeader: React.FC<{ index: string; eyebrow: string; title: string; sub: string; id: string }> = ({
  index,
  eyebrow,
  title,
  sub,
  id,
}) => (
  <div className="mb-8 flex flex-col gap-3 sm:mb-10">
    <span className="inline-flex w-fit items-center gap-2 rounded-sm border-2 border-[#231e19] bg-[#ddd7c2] px-2.5 py-1 font-mono text-[11px] font-black uppercase tracking-[0.14em] text-[#231e19]">
      <span className="text-[#9f1d20]">{index}</span>
      <span aria-hidden="true">·</span>
      <span>{eyebrow}</span>
    </span>
    <h2 id={id} className="break-keep text-2xl font-black tracking-tight text-[#231e19] sm:text-3xl lg:text-4xl">
      {title}
    </h2>
    <p className="max-w-2xl break-keep text-sm leading-relaxed text-[#5b5146] sm:text-base">{sub}</p>
  </div>
);

const FeatureCard: React.FC<{ feature: Feature; lang: PromoLang; featured?: boolean }> = ({
  feature,
  lang,
  featured,
}) => {
  const isKo = lang === 'ko';
  const title = isKo ? feature.titleKo : feature.titleEn;
  const body = (
    <>
      <ShotFrame src={shot(feature.key, lang)} alt={title} testId={`promo-shot-${feature.key}`} />
      <div className="mt-4 flex flex-col gap-1.5 px-0.5">
        <span className="font-mono text-[11px] font-black uppercase tracking-[0.12em] text-[#a06d12]">
          {isKo ? feature.tagKo : feature.tagEn}
        </span>
        <h3
          className={`break-keep font-black tracking-tight text-[#231e19] ${featured ? 'text-xl sm:text-2xl' : 'text-lg'}`}
        >
          {title}
        </h3>
        <p className="break-keep text-sm leading-relaxed text-[#5b5146]">{isKo ? feature.lineKo : feature.lineEn}</p>
        {feature.href && (
          <span className="mt-1 inline-flex min-h-[44px] items-center gap-1 text-sm font-black text-[#9f1d20]">
            {isKo ? '바로 플레이' : 'Play now'}
            <ChevronRight className="h-4 w-4" />
          </span>
        )}
      </div>
    </>
  );
  const cls = `group block min-w-0 ${featured ? 'lg:col-span-2' : ''}`;
  if (feature.href) {
    return (
      <a
        href={appendAttributionToGameUrl(feature.href)}
        className={cls}
        data-testid={`promo-feature-${feature.key}`}
        onClick={() => trackHeroEvent('hero_promo_cta_click', { cta_id: `feature_${feature.key}`, lang })}
      >
        {body}
      </a>
    );
  }
  return (
    <article className={cls} data-testid={`promo-feature-${feature.key}`}>
      {body}
    </article>
  );
};

const PrimaryCta: React.FC<{ href: string; label: string; onClick?: () => void; testId?: string; size?: 'md' | 'lg' }> = ({
  href,
  label,
  onClick,
  testId,
  size = 'lg',
}) => (
  <a
    href={href}
    onClick={onClick}
    data-testid={testId}
    className={`inline-flex whitespace-nowrap items-center justify-center gap-2 rounded-sm border-2 border-[#231e19] bg-[#9f1d20] font-black text-[#fdfcfc] shadow-[3px_3px_0_#231e19] transition hover:-translate-y-0.5 hover:bg-[#b4252a] active:translate-y-0 active:shadow-[1px_1px_0_#231e19] ${
      size === 'lg' ? 'min-h-[52px] px-6 text-base' : 'min-h-[44px] px-4 text-sm'
    }`}
  >
    <Play className={size === 'lg' ? 'h-5 w-5 fill-current' : 'h-4 w-4 fill-current'} />
    <span>{label}</span>
  </a>
);


/* ----------------------- Hero: tower-mode gameplay slider ----------------------- */

const TOWER_SLIDES: { key: string; en: string; ko: string }[] = [
  { key: 'hero_tower_1', en: 'Wave Battle', ko: '웨이브 전투' },
  { key: 'hero_tower_2', en: 'Hero Ultimate', ko: '영웅 필살기' },
  { key: 'hero_tower_3', en: 'Story Boss Fight', ko: '스토리 보스전' },
  { key: 'hero_tower_4', en: 'Free Ultimate Slot', ko: '무료 필살기 슬롯' },
];
const SLIDE_INTERVAL_MS = 4500;

const TowerHeroSlider: React.FC<{ lang: PromoLang }> = ({ lang }) => {
  const isKo = lang === 'ko';
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const count = TOWER_SLIDES.length;
  const go = useCallback((next: number) => setIdx(((next % count) + count) % count), [count]);

  useEffect(() => {
    if (paused) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') setIdx((i) => (i + 1) % count);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [paused, count]);

  const active = TOWER_SLIDES[idx];
  return (
    <div
      className="promo-shot-frame relative rounded-sm border-2 border-[#231e19] bg-[#ddd7c2] p-1.5 shadow-[6px_6px_0_#231e19]"
      data-testid="promo-hero-slider"
      aria-roledescription="carousel"
      aria-label={isKo ? '타워모드 플레이 화면' : 'Tower mode gameplay'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => {
        touchX.current = e.touches[0]?.clientX ?? null;
        setPaused(true);
      }}
      onTouchEnd={(e) => {
        const start = touchX.current;
        const end = e.changedTouches[0]?.clientX;
        touchX.current = null;
        setPaused(false);
        if (start == null || end == null) return;
        if (Math.abs(end - start) > 40) go(idx + (end < start ? 1 : -1));
      }}
    >
      {/* Zelda-style fallen snowdrift cap & hanging ivy vine along the top frame edge */}
      <img
        src={decor('snow_cap_bar')}
        alt=""
        aria-hidden="true"
        decoding="async"
        className="pointer-events-none absolute -top-3.5 left-1 right-1 z-20 h-6 w-[calc(100%-0.5rem)] select-none object-fill drop-shadow-sm sm:-top-4 sm:h-7"
      />
      <img
        src={decor('vine_corner_tl')}
        alt=""
        aria-hidden="true"
        decoding="async"
        className="pointer-events-none absolute -top-2.5 -right-2.5 z-20 h-16 w-16 -scale-x-100 select-none object-contain opacity-95 sm:-top-3 sm:-right-3 sm:h-24 sm:w-24"
      />
      <div className="relative aspect-video w-full overflow-hidden rounded-[2px] border border-[#231e19]/60 bg-[#231e19]">
        {TOWER_SLIDES.map((sl, i) => (
          <img
            key={sl.key}
            src={shot(sl.key, lang)}
            alt={`${isKo ? '타워모드' : 'Tower mode'} — ${isKo ? sl.ko : sl.en}`}
            loading={i === 0 ? 'eager' : 'lazy'}
            decoding="async"
            width={1600}
            height={900}
            aria-hidden={i !== idx}
            data-testid={i === 0 ? 'promo-shot-hero' : `promo-shot-hero-${i + 1}`}
            className={`promo-shot absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
              i === idx ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ))}
        <span className="pointer-events-none absolute left-2 top-2 rounded-sm border-2 border-[#231e19] bg-[#f5d27a] px-2 py-0.5 font-mono text-[10px] font-black uppercase tracking-[0.12em] text-[#231e19] sm:text-[11px]">
          {isKo ? '타워모드' : 'Tower Mode'} · <span data-testid="promo-hero-slide-caption">{isKo ? active.ko : active.en}</span>
        </span>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => go(idx - 1)}
          aria-label={isKo ? '이전 화면' : 'Previous slide'}
          data-testid="promo-hero-prev"
          className="flex h-11 w-11 items-center justify-center rounded-sm border-2 border-[#231e19] bg-[#fdfcfc] text-[#231e19] hover:bg-[#f5d27a]"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="flex items-center" role="tablist" aria-label={isKo ? '슬라이드 선택' : 'Choose slide'}>
          {TOWER_SLIDES.map((sl, i) => (
            <button
              key={sl.key}
              type="button"
              role="tab"
              aria-selected={i === idx}
              aria-label={isKo ? sl.ko : sl.en}
              data-testid={`promo-hero-dot-${i + 1}`}
              onClick={() => go(i)}
              className="flex h-11 w-11 items-center justify-center"
            >
              <span
                className={`block h-2.5 rounded-sm border border-[#231e19] transition-all ${
                  i === idx ? 'w-6 bg-[#9f1d20]' : 'w-2.5 bg-[#fdfcfc]'
                }`}
              />
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => go(idx + 1)}
          aria-label={isKo ? '다음 화면' : 'Next slide'}
          data-testid="promo-hero-next"
          className="flex h-11 w-11 items-center justify-center rounded-sm border-2 border-[#231e19] bg-[#fdfcfc] text-[#231e19] hover:bg-[#f5d27a]"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
};

/* --------------------------------- Page --------------------------------- */

export const PromoApp: React.FC = () => {
  const [lang, setLangState] = useState<PromoLang>(resolveInitialLang);
  const isKo = lang === 'ko';
  const L = useCallback((en: string, ko: string) => (lang === 'ko' ? ko : en), [lang]);
  const pwa = usePwaInstall();
  const [showPwaGuide, setShowPwaGuide] = useState(false);

  const handleInstallPwa = useCallback(async () => {
    trackHeroEvent('hero_pwa_install_click', {
      page: 'promo',
      lang,
      native_prompt: pwa.canNativePrompt,
    });
    if (pwa.canNativePrompt) {
      const outcome = await pwa.install();
      if (outcome !== 'unavailable') return;
    }
    setShowPwaGuide(true);
  }, [lang, pwa]);

  const changeLang = (next: PromoLang) => {
    if (next === lang) return;
    setLangState(next);
    setLanguage(next); // persists localStorage + ?lang= URL param
    trackHeroEvent('hero_promo_lang_switch', { lang: next });
  };

  useEffect(() => {
    document.documentElement.lang = isKo ? 'ko' : 'en';
    document.title = L(
      "SNSHero: Kadan's Journey — Free Open-World Browser RPG",
      '눈히어로: 카단의 여정 — 무료 오픈월드 브라우저 RPG',
    );
  }, [lang, isKo, L]);

  // Persist resolved language so every sub-page opened from here follows the landing language.
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get('lang') !== lang) {
        url.searchParams.set('lang', lang);
        window.history.replaceState(window.history.state, '', url.toString());
      }
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  // OST preview
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingTrackId, setPlayingTrackId] = useState<OstTrackId | null>(null);
  useEffect(
    () => () => {
      audioRef.current?.pause();
      audioRef.current = null;
    },
    [],
  );
  const toggleTrack = (trackId: OstTrackId, url: string) => {
    if (playingTrackId === trackId && audioRef.current) {
      audioRef.current.pause();
      setPlayingTrackId(null);
      return;
    }
    audioRef.current?.pause();
    const audio = new Audio(url);
    audio.volume = 0.55;
    audio.onended = () => setPlayingTrackId(null);
    audio.onerror = () => setPlayingTrackId(null);
    audioRef.current = audio;
    setPlayingTrackId(trackId);
    audio.play().catch(() => setPlayingTrackId(null));
  };

  const gameHref = appendAttributionToGameUrl(`/game?lang=${lang}`);
  const cardHref = appendAttributionToGameUrl(`/card?lang=${lang}`);
  const bookHref = isKo ? '/book?lang=ko' : '/en/book/';
  const webtoonHref = isKo ? '/webtoon?lang=ko' : '/en/webtoon/';

  const trackCta = (id: string) => () => trackHeroEvent('hero_promo_cta_click', { cta_id: id, lang });

  const externalLinks = [
    { href: LINKS.naverWebtoon, label: L('Naver Webtoon', '네이버웹툰'), sub: L('Webtoon', '웹툰'), icon: BookOpen },
    { href: LINKS.naverNovel, label: L('Naver Series Novel', '네이버소설(시리즈)'), sub: L('Web Novel', '웹소설'), icon: BookOpen },
    { href: LINKS.munpia, label: L('Munpia', '문피아'), sub: L('Web Novel', '웹소설'), icon: BookOpen },
    { href: LINKS.animePlaylist, label: L('YouTube Official', '유튜브 공식 채널'), sub: L('Anime & Shorts', '애니메이션 · 쇼츠'), icon: Youtube },
    { href: LINKS.github, label: L('GitHub Open Source', '오픈소스 GitHub'), sub: 'Dayyoung/snshero', icon: Github },
  ];

  return (
    <SiteAdSenseShell pageKey="promo">
      <div className="promo-landing min-h-screen w-full overflow-x-clip bg-[#faf7f0] text-[#231e19]">
        {/* ============================ HEADER ============================ */}
        <SiteHeader
          lang={lang}
          activePage="home"
          onChangeLang={changeLang}
          onPlayClick={trackCta('header_play_now')}
        />

      <main id="top">
        {/* ============================= HERO ============================= */}
        <section className="relative overflow-hidden border-b-2 border-[#231e19]/10" aria-labelledby="promo-hero-title">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.42]"
            style={{
              backgroundImage:
                'radial-gradient(circle at 85% 10%, rgba(186,230,253,0.42), transparent 46%), radial-gradient(circle at 12% 85%, rgba(200,161,88,0.20), transparent 44%), radial-gradient(circle at 50% 0%, rgba(255,255,255,0.65), transparent 40%)',
            }}
          />
          {/* Zelda-RPG corner ivy vines & winter snow atmosphere */}
          <img
            src={decor('vine_corner_tl')}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="pointer-events-none absolute top-0 left-0 z-10 h-28 w-28 select-none object-contain opacity-75 sm:h-44 sm:w-44 lg:h-52 lg:w-52 lg:opacity-85"
          />
          <img
            src={decor('vine_corner_tl')}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="pointer-events-none absolute top-0 right-0 z-10 h-24 w-24 -scale-x-100 select-none object-contain opacity-65 sm:h-40 sm:w-40 lg:h-48 lg:w-48 lg:opacity-80"
          />
          <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[5fr_7fr] lg:gap-12 lg:py-20">
            <div className="flex min-w-0 flex-col gap-5">
              <span className="inline-flex w-fit items-center gap-2 rounded-sm border-2 border-[#231e19] bg-[#f5d27a] px-2.5 py-1 font-mono text-[11px] font-black uppercase tracking-[0.12em] text-[#231e19]">
                {L('Free · Browser · No Install', '무료 · 브라우저 · 무설치')}
              </span>
              <h1
                id="promo-hero-title"
                className="break-keep text-4xl font-black leading-[1.08] tracking-tight text-[#231e19] sm:text-5xl lg:text-[3.4rem]"
              >
                {isKo ? (
                  <>
                    눈히어로:
                    <br />
                    <span className="text-[#9f1d20]">카단의 여정</span>
                  </>
                ) : (
                  <>
                    SNSHero:
                    <br />
                    <span className="text-[#9f1d20]">Kadan&apos;s Journey</span>
                  </>
                )}
              </h1>
              <p className="max-w-md break-keep text-base leading-relaxed text-[#4a4037] sm:text-lg">
                {L(
                  'The open-world RPG that continues the webtoon & anime saga — right in your browser.',
                  '웹툰·애니메이션의 이야기가 이어지는 오픈월드 RPG, 지금 브라우저에서 바로.',
                )}
              </p>
              <div className="flex flex-col flex-wrap gap-3 sm:flex-row sm:items-center">
                <PrimaryCta href={gameHref} label={L('Play Now', '지금 플레이')} onClick={trackCta('hero_primary_play')} testId="promo-hero-play" />
                <a
                  href="#media"
                  onClick={trackCta('hero_watch_media')}
                  data-testid="promo-hero-watch"
                  className="inline-flex min-h-[52px] whitespace-nowrap items-center justify-center gap-2 rounded-sm border-2 border-[#231e19] bg-[#fdfcfc] px-5 text-base font-black text-[#231e19] transition hover:bg-[#ddd7c2]"
                >
                  <PlayCircle className="h-5 w-5 text-[#9f1d20]" />
                  <span>{L('Watch Anime / Webtoon', '애니메이션 / 웹툰 보기')}</span>
                </a>
                {!pwa.isInstalled && (
                  <button
                    type="button"
                    onClick={handleInstallPwa}
                    data-testid="promo-pwa-install-btn"
                    className="inline-flex min-h-[52px] whitespace-nowrap cursor-pointer items-center justify-center gap-2 rounded-sm border-2 border-[#231e19] bg-[#f5d27a] px-5 text-base font-black text-[#231e19] shadow-[3px_3px_0_#231e19] transition hover:-translate-y-0.5 hover:bg-[#f7dc92] active:translate-y-0 active:shadow-[1px_1px_0_#231e19]"
                  >
                    <Smartphone className="h-5 w-5 text-[#9f1d20]" aria-hidden="true" />
                    <span>{L('Install App', '홈 화면에 앱 설치')}</span>
                  </button>
                )}
              </div>
              <ul className="flex flex-wrap gap-2 pt-1 font-mono text-[11px] font-bold text-[#5b5146]">
                {[L('40 Episodes', '40화 스토리'), L('Live Co-op & PvP', '실시간 협동·PvP'), L('Siege every 30 min', '30분 공성전')].map(
                  (chip) => (
                    <li key={chip} className="rounded-sm border border-[#231e19]/30 bg-[#fdfcfc] px-2 py-1">
                      {chip}
                    </li>
                  ),
                )}
              </ul>
            </div>
            <div className="min-w-0">
              <TowerHeroSlider lang={lang} />
            </div>
          </div>
        </section>

        {/* ========================= CORE GAMEPLAY ========================= */}
        <section id="features" className="relative scroll-mt-20 px-4 py-14 sm:px-6 sm:py-20" aria-labelledby="sec-core">
          <img
            src={decor('vine_snow_garland')}
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            className="pointer-events-none absolute -top-3.5 left-1/2 z-10 h-7 w-[92%] max-w-4xl -translate-x-1/2 select-none object-contain opacity-90 sm:-top-5 sm:h-10"
          />
          <div className="mx-auto max-w-6xl">
            <SectionHeader
              id="sec-core"
              index="01"
              eyebrow={L('Core Gameplay', '핵심 기능')}
              title={L('An open world worth exploring', '탐험할 가치가 있는 오픈월드')}
              sub={L(
                'Explore, build up your village, climb the tower and fight together in real time.',
                '탐험하고, 마을에서 성장하고, 탑을 오르고, 실시간으로 함께 싸우세요.',
              )}
            />
            <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {CORE_FEATURES.map((f, i) => (
                <FeatureCard key={f.key} feature={f} lang={lang} featured={i === 0} />
              ))}
            </div>
          </div>
        </section>

        {/* ======================= OPEN-WORLD ACTIVITIES ======================= */}
        <section
          id="activities"
          className="relative scroll-mt-20 border-y-2 border-[#231e19] bg-[#f1ecdf] px-4 py-14 sm:px-6 sm:py-20"
          aria-labelledby="sec-activities"
        >
          <img
            src={decor('snow_cap_bar')}
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            className="pointer-events-none absolute -top-3.5 left-1/2 z-10 h-7 w-[96%] max-w-5xl -translate-x-1/2 select-none object-fill opacity-95 sm:-top-4 sm:h-8"
          />
          <div className="mx-auto max-w-6xl">
            <SectionHeader
              id="sec-activities"
              index="02"
              eyebrow={L('Open-World Activities', '부가 기능')}
              title={L('Ride, sail, raid and conquer', '타고, 항해하고, 토벌하고, 점령하라')}
              sub={L('Something is always happening on the continent.', '대륙에서는 언제나 무언가가 벌어집니다.')}
            />
            <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2">
              {ACTIVITY_FEATURES.map((f) => (
                <FeatureCard key={f.key} feature={f} lang={lang} />
              ))}
            </div>
          </div>
        </section>

        {/* ========================= ARCADE & CARDS ========================= */}
        <section id="arcade" className="scroll-mt-20 px-4 py-14 sm:px-6 sm:py-20" aria-labelledby="sec-arcade">
          <div className="mx-auto max-w-6xl">
            <SectionHeader
              id="sec-arcade"
              index="03"
              eyebrow={L('Arcade & Card Game', '추가 기능')}
              title={L('Take a break, then play some more', '잠시 쉬어가며 또 다른 재미를')}
              sub={L('Mini-games in the village arcade and a full strategy card game.', '마을 오락실의 미니게임과 본격 전략 카드게임까지.')}
            />
            <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2">
              {ARCADE_FEATURES.map((f) => (
                <FeatureCard
                  key={f.key}
                  feature={{ ...f, href: f.key === 'card' ? cardHref : gameHref }}
                  lang={lang}
                />
              ))}
            </div>
          </div>
        </section>

        {/* ========================= MEDIA UNIVERSE ========================= */}
        <section
          id="media"
          className="relative scroll-mt-20 border-t-2 border-[#231e19] bg-[#231e19] px-4 py-14 text-[#f6efe0] sm:px-6 sm:py-20"
          aria-labelledby="sec-media"
        >
          <img
            src={decor('vine_snow_garland')}
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            className="pointer-events-none absolute -top-4 left-1/2 z-10 h-8 w-[94%] max-w-5xl -translate-x-1/2 select-none object-contain opacity-95 sm:-top-5 sm:h-10"
          />
          <div className="mx-auto max-w-6xl">
            <div className="mb-8 flex flex-col gap-3 sm:mb-10">
              <span className="inline-flex w-fit items-center gap-2 rounded-sm border-2 border-[#ddd7c2] bg-[#ddd7c2] px-2.5 py-1 font-mono text-[11px] font-black uppercase tracking-[0.14em] text-[#231e19]">
                <span className="text-[#9f1d20]">04</span>
                <span aria-hidden="true">·</span>
                <span>{L('Media Universe', '미디어 유니버스')}</span>
              </span>
              <h2 id="sec-media" className="break-keep text-2xl font-black tracking-tight sm:text-3xl lg:text-4xl">
                {L('Read it. Watch it. Play it.', '읽고, 보고, 플레이하세요.')}
              </h2>
              <p className="max-w-2xl break-keep text-sm leading-relaxed text-[#d8cfbd] sm:text-base">
                {L(
                  'One story across a web novel, a full-color webtoon, a 40-episode anime and an original soundtrack.',
                  '웹소설 · 풀컬러 웹툰 · 40화 애니메이션 · 오리지널 OST로 이어지는 하나의 이야기.',
                )}
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <MediaCard
                href={bookHref}
                img="/webtoon-assets/episode_01/scene_04.webp"
                tag={L('Web Novel', '웹소설')}
                title={L('Read all 40 chapters', '40화 완결 웹소설')}
                testId="promo-media-book"
              />
              <MediaCard
                href={webtoonHref}
                img={isKo ? '/webtoon-v2/thumb_webtoon_ko.webp' : '/webtoon-v2/thumb_webtoon_en.webp'}
                tag={L('Webtoon', '웹툰')}
                title={L('Full-color webtoon', '풀컬러 공식 웹툰')}
                testId="promo-media-webtoon"
              />
              <div className="flex min-w-0 flex-col rounded-sm border-2 border-[#ddd7c2] bg-[#2e2822]" data-testid="promo-media-anime">
                <a href={LINKS.animeFullMovie} target="_blank" rel="noopener noreferrer" className="relative block aspect-video overflow-hidden border-b-2 border-[#ddd7c2] bg-black">
                  <img
                    src="/hs-assets/screenshots/promo_anime_fullmovie.webp"
                    alt={L('SNSHero anime full movie', '눈히어로 애니메이션 극장판')}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute inset-0 flex items-center justify-center bg-black/20">
                    <PlayCircle className="h-12 w-12 text-[#fdfcfc] drop-shadow" />
                  </span>
                </a>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <span className="font-mono text-[11px] font-black uppercase tracking-[0.12em] text-[#f5d27a]">
                    {L('Anime & Movie', '애니메이션 · 극장판')}
                  </span>
                  <h3 className="font-black">{L('40-episode anime', '40화 애니메이션')}</h3>
                  <div className="mt-auto flex flex-wrap gap-2 pt-1">
                    {[
                      { href: LINKS.animeFullMovie, label: L('Full Movie', '극장판') },
                      { href: LINKS.animePlaylist, label: L('40 Episodes', '40화') },
                      { href: LINKS.animeShorts, label: L('Shorts', '쇼츠') },
                    ].map((v) => (
                      <a
                        key={v.label}
                        href={v.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center rounded-sm border border-[#ddd7c2]/60 px-3 text-xs font-black hover:bg-[#ddd7c2] hover:text-[#231e19]"
                      >
                        {v.label}
                      </a>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex min-w-0 flex-col rounded-sm border-2 border-[#ddd7c2] bg-[#2e2822]" data-testid="promo-media-ost">
                <div className="flex aspect-video items-center justify-center gap-3 border-b-2 border-[#ddd7c2] bg-[#ddd7c2] text-[#231e19]">
                  <Music className="h-10 w-10 text-[#9f1d20]" />
                  <div className="font-mono text-xs font-black uppercase leading-tight tracking-[0.1em]">
                    {L('Original', '오리지널')}
                    <br />
                    {L('Soundtrack', '사운드트랙')}
                    <br />
                    <span className="text-[#9f1d20]">{SNSHERO_OST_ALBUM.length} {L('tracks', '곡')}</span>
                  </div>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <span className="font-mono text-[11px] font-black uppercase tracking-[0.12em] text-[#f5d27a]">
                    {L('Official OST', '공식 OST')}
                  </span>
                  <ul className="flex flex-col gap-1.5">
                    {SNSHERO_OST_ALBUM.slice(0, 3).map((t) => {
                      const playing = playingTrackId === t.id;
                      return (
                        <li key={t.id}>
                          <button
                            type="button"
                            onClick={() => toggleTrack(t.id, t.url)}
                            data-testid={`ost-play-${t.id}`}
                            aria-pressed={playing}
                            className={`flex min-h-[44px] w-full items-center gap-2 rounded-sm border px-2.5 text-left text-xs font-bold transition ${
                              playing
                                ? 'border-[#f5d27a] bg-[#f5d27a] text-[#231e19]'
                                : 'border-[#ddd7c2]/40 hover:border-[#ddd7c2]'
                            }`}
                          >
                            {playing ? <Pause className="h-4 w-4 shrink-0" /> : <Play className="h-4 w-4 shrink-0" />}
                            <span className="min-w-0 flex-1 truncate">{isKo ? t.roleKo : t.roleEn}</span>
                            <span className="font-mono text-[10px] opacity-75">{formatDuration(t.durationSec)}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            </div>

            {/* External platforms & open source */}
            <div className="mt-12 border-t border-[#ddd7c2]/25 pt-10" aria-labelledby="sec-links">
              <h3 id="sec-links" className="mb-5 font-mono text-xs font-black uppercase tracking-[0.14em] text-[#f5d27a]">
                {L('Also on', '외부 플랫폼 & 오픈소스')}
              </h3>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" data-testid="promo-external-links">
                {externalLinks.map(({ href, label, sub, icon: Icon }) => (
                  <li key={href} className="min-w-0">
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-[56px] items-center gap-3 rounded-sm border-2 border-[#ddd7c2]/50 bg-[#2e2822] px-3 py-2 transition hover:border-[#f5d27a] hover:bg-[#3a332b]"
                    >
                      <Icon className="h-5 w-5 shrink-0 text-[#f5d27a]" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-black">{label}</span>
                        <span className="block truncate font-mono text-[10px] text-[#d8cfbd]">{sub}</span>
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* =========================== FINAL CTA =========================== */}
        <section className="bg-[#ddd7c2] px-4 py-14 sm:px-6 sm:py-16" aria-labelledby="sec-final">
          <div className="mx-auto flex max-w-3xl flex-col items-center gap-5 text-center">
            <h2 id="sec-final" className="break-keep text-2xl font-black tracking-tight text-[#231e19] sm:text-3xl">
              {L('Your journey starts in 3 seconds.', '3초면 모험이 시작됩니다.')}
            </h2>
            <p className="break-keep text-sm text-[#4a4037] sm:text-base">
              {L('No download. No sign-up. Just press play.', '다운로드도, 가입도 필요 없습니다. 바로 플레이하세요.')}
            </p>
            <PrimaryCta href={gameHref} label={L('Play Now', '지금 플레이')} onClick={trackCta('final_play_now')} testId="promo-final-play" />
          </div>
        </section>
      </main>

      {/* ============================= FOOTER ============================= */}
      <SiteFooter lang={lang} />

      {/* Mobile sticky Play CTA (keeps the primary action one tap away) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 p-3 sm:hidden">
        <a
          href={gameHref}
          onClick={trackCta('mobile_sticky_play')}
          data-testid="promo-mobile-sticky-play"
          className="pointer-events-auto flex min-h-[52px] w-full items-center justify-center gap-2 rounded-sm border-2 border-[#231e19] bg-[#9f1d20] text-base font-black text-[#fdfcfc] shadow-[3px_3px_0_#231e19]"
        >
          <Play className="h-5 w-5 fill-current" />
          {L('Play Now — Free', '무료로 지금 플레이')}
        </a>
      </div>
      <div aria-hidden="true" className="h-20 sm:hidden" />
      {showPwaGuide && (
        <PwaInstallModal
          lang={lang}
          onClose={() => setShowPwaGuide(false)}
        />
      )}
      </div>
    </SiteAdSenseShell>
  );
};

const MediaCard: React.FC<{ href: string; img: string; tag: string; title: string; testId: string }> = ({
  href,
  img,
  tag,
  title,
  testId,
}) => (
  <a
    href={href}
    data-testid={testId}
    className="group flex min-w-0 flex-col rounded-sm border-2 border-[#ddd7c2] bg-[#2e2822] transition hover:border-[#f5d27a]"
  >
    <div className="aspect-video overflow-hidden border-b-2 border-[#ddd7c2] bg-black">
      <img src={img} alt={title} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-[1.03]" />
    </div>
    <div className="flex flex-1 flex-col gap-2 p-4">
      <span className="font-mono text-[11px] font-black uppercase tracking-[0.12em] text-[#f5d27a]">{tag}</span>
      <h3 className="font-black">{title}</h3>
      <span className="mt-auto inline-flex min-h-[44px] items-center gap-1 text-sm font-black text-[#f5d27a]">
        <ChevronRight className="h-4 w-4" />
      </span>
    </div>
  </a>
);
