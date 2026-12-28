import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Music,
  Pause,
  Play,
  PlayCircle,
} from 'lucide-react';
import { SiteAdSenseShell } from '../components/SiteAdSenseShell';
import { SiteFooter, SiteHeader } from '../components/SiteChrome';
import { PwaPushSetupModal } from '../components/PwaPushSetupModal';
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
  github: 'https://github.com/Dayyoung/snshero-ep3',
} as const;

const PROMO_ASSET_VER = '20261228a';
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
    key: 'classes',
    tagEn: '8 Classes · 50 Builds',
    tagKo: '8대 직업 · 50종 빌드',
    titleEn: 'Choose Kadan’s Class & 50 Meta Builds',
    titleKo: '카단 8대 클래스 전직 · 50종 추천 빌드',
    lineEn: 'Pick from 8 Diablo-like classes — Sorceress, Paladin, Necromancer, Barbarian, Amazon, Assassin, Druid & Warlock — with 50 iconic build presets and AI auto-skill investment.',
    lineKo: '원소술사·성기사·강령술사·야만용사·아마존·암살자·드루이드·악마술사 8대 직업과 50종 메타 빌드 프리셋·AI 자동 육성을 즐기세요.',
  },
  {
    key: 'skilltree',
    tagEn: 'Skill Trees',
    tagKo: '3계통 스킬트리',
    titleEn: '3-Branch Skill Trees & Synergies',
    titleKo: '직업별 3계통 스킬트리 · 시너지',
    lineEn: 'Invest points across 3 dedicated branches with -1 refund, assign skills to the 4-slot bar, or let build AI level prerequisites automatically.',
    lineKo: '직업별 3계통 스킬트리에 투자하고 -1 환불·4슬롯 스킬바와 50종 빌드 자동 투자로 전투를 설계하세요.',
  },
  {
    key: 'loot',
    tagEn: 'Loot · Cube · Grail',
    tagKo: '장비 · 큐브 · 성배 도감',
    titleEn: '133 Remastered Icons, 83 Runewords & Cube',
    titleKo: '133종 리마스터 아이템 · 83 룬워드 · 큐브',
    lineEn: 'Farm Uniques, 69 Set pieces, and 83 Runewords with 133 handcrafted 2K icons, transmute in the Horadric Cube, and track your Holy Grail.',
    lineKo: '2K 리마스터 장비·물약·보석·룬 133종과 83종 룬워드·69종 세트를 파밍하고 호라드릭 큐브 조합과 성배 도감을 채우세요.',
  },
  {
    key: 'openworld',
    tagEn: '3D Quarter-View / 2D',
    tagKo: '3D 쿼터뷰 · 2D 전환',
    titleEn: '2.5D Lighting, Obsidian HUD & 25 2K Biomes',
    titleKo: '2.5D 라이팅 · 옵시디언 HUD · 25종 2K 지형',
    lineEn: 'Explore 25 seamless 2K biomes with unified Obsidian HUD, ornate 2K orb bezels, spinning AI Auto medallion, or toggle 2D Classic view anytime.',
    lineKo: '25종 심리스 2K 지형과 통합 옵시디언 HUD·2K 오브 베젤·회전 AI 자동 메달리온을 즐기고 언제든 2D 클래식으로 전환하세요.',
  },
  {
    key: 'pixelmode',
    tagEn: 'Dual Graphics Mode',
    tagKo: '듀얼 그래픽 모드',
    titleEn: 'Switch 2K HD Art or 32×32 Pixel Mode',
    titleKo: '2K 오리지널 ↔ 32×32 픽셀 그래픽 전환',
    lineEn: 'Toggle anytime in Settings between crisp 2K Zelda-chibi HD artwork and 1,056 standardized 32×32 retro pixel-art sprites and tiles.',
    lineKo: '설정에서 고화질 2K 오리지널 아트워크와 1,056종 정밀 32×32 레트로 픽셀 그래픽을 실시간으로 전환해 플레이하세요.',
  },
  {
    key: 'village',
    tagEn: 'Base Village',
    tagKo: '엘윈 기지마을',
    titleEn: '16 HD Village Facilities & Plaza Hub',
    titleKo: '16대 HD 시설이 모인 엘윈 기지마을',
    lineEn: 'Visit the Class Altar, Forge, Supply Shop, Farm Altar, Ranking Tower, Infinite Tower, 3D Library, 3D Cinema, Arcade & OST Concert Hall.',
    lineKo: '엘윈 광장 분수대를 중심으로 전직 제단·대장간·앵벌 제단·랭킹탑·무한의탑·3D 도서관·영화관·음악연주장을 탐험하세요.',
  },
  {
    key: 'tower',
    tagEn: 'Tower · Hell Mode',
    tagKo: '타워 · 악몽/지옥 환생',
    titleEn: 'Act Bosses, Infinite Tower & Hell Mode',
    titleKo: '액트 보스전 · 무한의 탑 · 악몽/지옥 환생',
    lineEn: 'Conquer Special Act Bosses (EP 10/20/30/38), climb Infinite Tower waves with 2K skill VFX, and push through Normal, Nightmare & Hell Reincarnation.',
    lineKo: '특수 액트 보스(EP 10·20·30·38)와 무한의 탑을 2K 스킬 연출로 돌파하고 노멀·악몽·지옥 환생 난이도에 도전하세요.',
  },
  {
    key: 'colosseum',
    tagEn: 'Colosseum Arena',
    tagKo: '콜로세움 무한 투기장',
    titleEn: 'Endless Colosseum & Boss Farm Altar',
    titleKo: '콜로세움 무한 연승 · 액트 보스 앵벌 제단',
    lineEn: 'Prove your build in endless Colosseum AI champion kill streaks and live PvP duels, or repeat-hunt any Act boss at the Farm Altar.',
    lineKo: '콜로세움 무한 투기장에서 AI 챔피언 연승 기록과 실시간 PvP에 도전하고, 앵벌 제단에서 보스 반복 파밍을 자동화하세요.',
  },
];

const ACTIVITY_FEATURES: Feature[] = [
  {
    key: 'mounts',
    tagEn: '4 Mounts',
    tagKo: '탈것 4종',
    titleEn: 'Horse · Carriage · Ship · Glider',
    titleKo: '말 · 마차 · 배 · 패러글라이딩',
    lineEn: 'Gallop, ride, sail and glide across all 40 episodes of the sunlit 2K continent.',
    lineKo: '달리고, 타고, 항해하고, 활공하며 40화 2K 대륙 전역을 자유롭게 누비세요.',
  },
  {
    key: 'fishing',
    tagEn: 'Sea Fishing',
    tagKo: '바다 낚시',
    titleEn: 'Set Sail & Sea Fishing',
    titleKo: '배 타고 바다 낚시',
    lineEn: 'Board a ship at coastal docks, reel in 7 species of fish and salvage rare treasure.',
    lineKo: '해안 선착장에서 배를 타고 출항해 7종 물고기와 희귀 보물을 낚아 올리세요.',
  },
  {
    key: 'worldboss',
    tagEn: 'World Raid',
    tagKo: '월드 레이드',
    titleEn: 'Giant World Raids with Multi-Class Allies',
    titleKo: '다직업 동맹과 함께하는 거대 월드 레이드',
    lineEn: 'Rally with online players and multi-class AI allies to fell colossal raid bosses.',
    lineKo: '접속 모험가 및 다직업 기사단 동맹과 함께 주기적으로 등장하는 거대 보스를 토벌하세요.',
  },
  {
    key: 'siege',
    tagEn: 'Siege War',
    tagKo: '성채 공성전',
    titleEn: '30-Minute Castle Siege & Vanguard',
    titleKo: '30분마다 열리는 중앙 성채 공성전',
    lineEn: 'Storm 3 siege phases alongside vanguard heroes, dodge 2K flame cannonballs and topple the Citadel Warlord.',
    lineKo: '선봉 영웅들과 3페이즈 웨이브를 돌파하고 화염 포격을 뚫어 성채 총사령관 보스를 제압하세요.',
  },
  {
    key: 'whimsydale',
    tagEn: 'Secret Dungeon',
    tagKo: '비밀 무지개 동산',
    titleEn: 'Santa Goblin & Whimsydale (2x Drops)',
    titleKo: '산타 고블린 · 무지개 동산 (드랍 2배)',
    lineEn: 'Hunt roaming Santa Goblins to open the secret Whimsydale Rainbow Portal with a 2x item drop blessing and festive carol OST.',
    lineKo: '전장을 누비는 산타 고블린을 처치해 비밀 무지개 동산 포탈과 아이템 드랍 2배 축복·겨울 캐롤 OST를 열어보세요.',
  },
  {
    key: 'kingsmarch',
    tagEn: 'Town Management',
    tagKo: '엘윈 마을 경영',
    titleEn: 'Town Hall, Frost Mine & Harbor Trade',
    titleKo: '마을 회관 · 서리 광산 · 항구 교역 경영',
    lineEn: 'Upgrade Town Hall, Frost Mine, Elwin Farm and Harbor Trading Post right on the coast, assign workers, and collect passive gold & gear.',
    lineKo: '해안가의 마을 회관·서리 광산·엘윈 농장·항구 교역소를 증축하고 일꾼을 배정해 방치형 골드와 장비를 수확하세요.',
  },
];

const ARCADE_FEATURES: Feature[] = [
  {
    key: 'arcade',
    tagEn: 'Royal Arcade',
    tagKo: '엘윈 오락실',
    titleEn: '4-Hero Othello, Slots, Last War & Slime Race',
    titleKo: '4영웅 AI 오델로 · 슬롯 · 라스트 워 · 슬라임 경주',
    lineEn: 'Unwind in 2K panorama mini-games: 4-Hero AI Othello, Royal 5-Reel Slots, Last War Survival and Slime Grand Prix Stadium.',
    lineKo: '2K 파노라마 배경의 4영웅 AI 오델로·로열 5릴 슬롯·라스트 워 서바이벌·슬라임 그랑프리 경주를 즐기세요.',
    href: '/game',
  },
  {
    key: 'worldmap',
    tagEn: '280×228 Lore Atlas',
    tagKo: '280×228 원작 월드맵',
    titleEn: 'Official Continent Atlas & 1-Tap Travel',
    titleKo: '원작 고증 280×228 대륙 지도 · 원탭 이동',
    lineEn: 'Zoom and pan across the official 280×228 continent mapped to the web novel with 11 lore landmarks, Ep.1–40 route and 1-tap fast travel.',
    lineKo: '원작 소설 지형을 1:1 구현한 280×228 대륙 지도에서 11대 랜드마크와 1~40화 여정을 확인하고 원탭으로 순간이동하세요.',
    href: '/game',
  },
  {
    key: 'diorama',
    tagEn: '2K Indoor Dioramas',
    tagKo: '2K 실내 디오라마',
    titleEn: 'Cozy Tavern, 3D Grand Library & Cinema',
    titleKo: '선술집 · 3D 대도서관 · 3D 영화관 · 연주장',
    lineEn: 'Step inside handcrafted 2K dioramas: warm fireplace Tavern, twin-librarian 3D Grand Library, 3D VR Cinema and 16-track OST Concert Hall.',
    lineKo: '따뜻한 화롯가 선술집, 쌍둥이 사서의 3D 대도서관, 3D VR 영화관과 16곡 OST 음악연주장을 직접 걸어 다니며 감상하세요.',
    href: '/game',
  },
  {
    key: 'story',
    tagEn: '40-EP Novel Saga',
    tagKo: '40화 원작 스토리',
    titleEn: "Kadan's Journey, Playable End-to-End",
    titleKo: '직접 플레이하는 40화 카단의 여정',
    lineEn: 'Play through the full 40-episode web novel dialogue rewrite with crisp portraits, cinematic Act summaries and boss duels.',
    lineKo: '원작 웹소설 40화 전편 대사 리라이트, 캐릭터 초상화 이벤트, 시네마틱 액트 요약과 보스 결투로 대서사를 완주하세요.',
    href: '/game',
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
  { key: 'hero_tower_1', en: '3D Quarter-View · 2K Skill VFX', ko: '3D 쿼터뷰 · 2K 스킬 연출' },
  { key: 'hero_tower_2', en: 'Obsidian HUD & 2.5D Combat', ko: '옵시디언 HUD · 2.5D 타격감' },
  { key: 'hero_tower_3', en: '8 Classes · 50 Meta Builds', ko: '8대 전직 · 50종 추천 빌드' },
  { key: 'hero_tower_4', en: 'Act Bosses & Hell Reincarnation', ko: '액트 보스전 · 악몽/지옥 환생' },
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
          {isKo ? '3D 쿼터뷰' : '3D Quarter-View'} · <span data-testid="promo-hero-slide-caption">{isKo ? active.ko : active.en}</span>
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

  const handleInstallPwa = useCallback(() => {
    trackHeroEvent('hero_pwa_install_click', {
      page: 'promo',
      lang,
      native_prompt: pwa.canNativePrompt,
    });
    setShowPwaGuide(true);
  }, [lang, pwa.canNativePrompt]);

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
  const bookHref = isKo ? '/book?lang=ko' : '/en/book/';
  const webtoonHref = isKo ? '/webtoon?lang=ko' : '/en/webtoon/';

  const trackCta = (id: string) => () => trackHeroEvent('hero_promo_cta_click', { cta_id: id, lang });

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
                {L('Free · Browser · 2K HD & Pixel', '무료 · 무설치 · 2K HD & 픽셀 모드')}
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
                  'A 3D Quarter-View action RPG with 2K HD / 32×32 Pixel modes, 8 Diablo-like classes, 50 build presets, 83 runewords, Colosseum & Town Management — playable free in your browser.',
                  '2K HD·32×32 픽셀 듀얼 그래픽, 8대 전직·50종 추천 빌드, 83종 룬워드·큐브·성배 도감, 콜로세움과 마을 경영까지 — 브라우저에서 바로 즐기는 정통 액션 RPG.',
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
                <button
                  type="button"
                  onClick={handleInstallPwa}
                  data-testid="promo-pwa-install-btn"
                  className="inline-flex min-h-[52px] whitespace-nowrap cursor-pointer items-center justify-center gap-2 rounded-sm border-2 border-[#231e19] bg-[#f5d27a] px-5 text-base font-black text-[#231e19] shadow-[3px_3px_0_#231e19] transition hover:-translate-y-0.5 hover:bg-[#f7dc92] active:translate-y-0 active:shadow-[1px_1px_0_#231e19]"
                >
                  <Bell className="h-5 w-5 text-[#9f1d20]" aria-hidden="true" />
                  <span>{L('Push Notifications', '푸시알림설정')}</span>
                </button>
              </div>
              <ul className="flex flex-wrap gap-2 pt-1 font-mono text-[11px] font-bold text-[#5b5146]">
                {[
                  L('8 Classes · 50 Builds', '8대 직업 · 50종 빌드'),
                  L('2K HD / 32×32 Pixel', '2K HD / 32×32 픽셀'),
                  L('83 Runewords · Cube', '83종 룬워드 · 큐브'),
                  L('Normal · NM · Hell', '노멀 · 악몽 · 지옥'),
                ].map(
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
              eyebrow={L('RPG & Dual Graphics Core', '핵심 RPG · 신규 업그레이드')}
              title={L('8 classes, 50 builds, 2K HD & Pixel modes', '8대 전직·50종 빌드부터 2K HD/픽셀 모드·콜로세움까지')}
              sub={L(
                'Pick your class and build preset around the campfire, farm 133 remastered items & 83 runewords, toggle 2K HD or 32×32 Pixel art anytime, and battle through Hell Reincarnation & Endless Colosseum.',
                '모닥불에서 8대 직업과 50종 추천 빌드를 고르고, 133종 리마스터 아이템·83종 룬워드·큐브 파밍, 2K HD/픽셀 모드 전환, 악몽·지옥 환생과 무한 콜로세움까지 한 번에 즐기세요.',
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
              eyebrow={L('Open-World & Endgame Activities', '오픈월드 · 엔드게임 콘텐츠')}
              title={L('Ride, sail, raid, manage & hunt goblins', '타고, 항해하고, 토벌하고, 마을을 경영하라')}
              sub={L(
                'From 4 mounts and 30-minute raids/sieges to Santa Goblin Whimsydale portals and coastal Town Hall management.',
                '탈것 4종과 30분 주기 레이드·공성전부터 산타 고블린 무지개 동산, 해안 마을 경영소까지 대륙에서는 언제나 새로운 이벤트가 펼쳐집니다.',
              )}
            />
            <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {ACTIVITY_FEATURES.map((f) => (
                <FeatureCard key={f.key} feature={f} lang={lang} />
              ))}
            </div>
          </div>
        </section>

        {/* ========================= ARCADE & STORY ========================= */}
        <section id="arcade" className="scroll-mt-20 px-4 py-14 sm:px-6 sm:py-20" aria-labelledby="sec-arcade">
          <div className="mx-auto max-w-6xl">
            <SectionHeader
              id="sec-arcade"
              index="03"
              eyebrow={L('Arcade, World Atlas & Story', '오락실 · 공식 월드맵 · 스토리')}
              title={L('Mini-games, 280×228 lore atlas & 2K dioramas', '2K 오락실·원작 공식 월드맵·디오라마부터 40화 스토리까지')}
              sub={L(
                'Play 4 arcade mini-games, explore the remodeled 280×228 continent map and indoor Tavern/Library dioramas, and relive all 40 chapters.',
                '4대 오락실 미니게임, 원작 고증 280×228 대륙 지도, 선술집·3D 대도서관 실내 디오라마와 40화 스토리 결투까지 모두 게임 안에서 즐기세요.',
              )}
            />
            <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2">
              {ARCADE_FEATURES.map((f) => (
                <FeatureCard
                  key={f.key}
                  feature={{ ...f, href: gameHref }}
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
                actions={[
                  { href: bookHref, label: L('Read Now', '바로보기') },
                  { href: LINKS.naverNovel, label: L('Naver Novel', '네이버소설'), external: true },
                  { href: LINKS.munpia, label: L('Munpia', '문피아'), external: true },
                ]}
              />
              <MediaCard
                href={webtoonHref}
                img={isKo ? '/webtoon-v2/thumb_webtoon_ko.webp' : '/webtoon-v2/thumb_webtoon_en.webp'}
                tag={L('Webtoon', '웹툰')}
                title={L('Full-color webtoon', '풀컬러 공식 웹툰')}
                testId="promo-media-webtoon"
                actions={[
                  { href: webtoonHref, label: L('Read Now', '바로보기') },
                  { href: LINKS.naverWebtoon, label: L('Naver Webtoon', '네이버웹툰'), external: true },
                ]}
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
                    {(['main_theme_mr', 'kadan', 'tower_wave_1', 'elwin_winter_carol'] as OstTrackId[])
                      .map((id) => SNSHERO_OST_ALBUM.find((x) => x.id === id))
                      .filter((t): t is NonNullable<typeof t> => Boolean(t))
                      .map((t) => {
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
        <PwaPushSetupModal
          lang={lang}
          playerName={isKo ? '카단' : 'Kadan'}
          onClose={() => setShowPwaGuide(false)}
        />
      )}
      </div>
    </SiteAdSenseShell>
  );
};

interface MediaAction {
  href: string;
  label: string;
  external?: boolean;
}

const MediaCard: React.FC<{
  href: string;
  img: string;
  tag: string;
  title: string;
  testId: string;
  actions: MediaAction[];
}> = ({ href, img, tag, title, testId, actions }) => (
  <div
    data-testid={testId}
    className="flex min-w-0 flex-col rounded-sm border-2 border-[#ddd7c2] bg-[#2e2822]"
  >
    <a
      href={href}
      className="group block aspect-video overflow-hidden border-b-2 border-[#ddd7c2] bg-black"
    >
      <img
        src={img}
        alt={title}
        loading="lazy"
        className="h-full w-full object-cover transition group-hover:scale-[1.03]"
      />
    </a>
    <div className="flex flex-1 flex-col gap-2 p-4">
      <span className="font-mono text-[11px] font-black uppercase tracking-[0.12em] text-[#f5d27a]">{tag}</span>
      <h3 className="font-black">{title}</h3>
      <div className="mt-auto flex flex-wrap gap-2 pt-1">
        {actions.map((act) => (
          <a
            key={act.label}
            href={act.href}
            {...(act.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className="inline-flex min-h-[44px] items-center rounded-sm border border-[#ddd7c2]/60 px-3 text-xs font-black hover:bg-[#ddd7c2] hover:text-[#231e19]"
          >
            {act.label}
          </a>
        ))}
      </div>
    </div>
  </div>
);
