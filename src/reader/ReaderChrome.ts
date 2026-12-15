import { getCurrentLanguage, SupportedLanguage, tr } from './i18n';
import {
  ADSENSE_CONFIG,
  cleanupUncontainedAds,
  protectLinksFromVignette,
} from '../hearthstone/services/adsenseManager';
import { isHsGameAdRemoved } from '../hearthstone/paymentGateway';

export type ReaderMode = 'book' | 'webtoon';

const SNS_LOGO_KO_URL = '/hs-assets/brand/logo-ko.webp';
const SNS_LOGO_EN_URL = '/hs-assets/brand/logo-en.webp';
const GITHUB_URL = 'https://github.com/Dayyoung/snshero';

const getLogoUrl = (lang: SupportedLanguage) =>
  lang === 'ko' ? SNS_LOGO_KO_URL : SNS_LOGO_EN_URL;

let mobileMenuOpen = false;

export function toggleReaderMobileMenu(): void {
  mobileMenuOpen = !mobileMenuOpen;
}

export function closeReaderMobileMenu(): void {
  mobileMenuOpen = false;
}

const PLAY_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 shrink-0"><polygon points="6 3 20 12 6 21 6 3"/></svg>`;

function getViewportLandscape(): { isLandscape: boolean; isWide: boolean } {
  if (typeof window === 'undefined') return { isLandscape: true, isWide: true };
  const w = window.innerWidth;
  const h = window.innerHeight;
  return {
    isLandscape: w > h,
    isWide: w >= 1024,
  };
}

function safePushVisibleSlot(
  container: HTMLElement | null,
  format: 'vertical' | 'horizontal',
): void {
  if (!container || typeof window === 'undefined') return;
  const wrapper = container.querySelector<HTMLElement>('.adsense-slot-wrapper');
  if (!wrapper) return;

  const rect = wrapper.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  let ins = wrapper.querySelector<HTMLElement>('ins.adsbygoogle');
  if (!ins) {
    ins = document.createElement('ins');
    ins.className = 'adsbygoogle';
    ins.setAttribute('data-ad-client', ADSENSE_CONFIG.client);
    ins.setAttribute('data-ad-slot', ADSENSE_CONFIG.slots[format]);
    ins.setAttribute('data-ad-max-content-rating', 'PG');
    if (format === 'vertical') {
      ins.style.cssText =
        'display:block; width:100%; max-width:160px; min-height:600px; margin:0 auto;';
      ins.setAttribute('data-ad-format', 'vertical');
      ins.setAttribute('data-full-width-responsive', 'false');
    } else {
      ins.style.cssText =
        'display:inline-block; width:320px; max-width:100%; height:50px; min-height:50px; max-height:50px; margin:0 auto; overflow:hidden;';
      ins.setAttribute('data-ad-format', 'horizontal');
      ins.setAttribute('data-full-width-responsive', 'false');
    }
    wrapper.appendChild(ins);
  }

  const status = ins.getAttribute('data-adsbygoogle-status');
  const pushed = ins.getAttribute('data-snshero-pushed');
  if (status === 'done' || pushed === '1' || ins.children.length > 0) return;

  try {
    const win = window as unknown as { adsbygoogle?: unknown[] };
    win.adsbygoogle = win.adsbygoogle || [];
    ins.setAttribute('data-snshero-pushed', '1');
    win.adsbygoogle.push({ params: { google_max_ad_content_rating: 'PG' } });
  } catch {
    ins.removeAttribute('data-snshero-pushed');
  }
}

export function renderReaderHeader(mode: ReaderMode): string {
  const lang = getCurrentLanguage();
  const isKo = lang === 'ko';
  const langParam = isKo ? 'ko' : 'en';

  const navLink = (href: string, label: string, active: boolean) => `
    <a
      href="${href}"
      ${active ? 'aria-current="page"' : ''}
      class="inline-flex min-h-[44px] items-center rounded-sm px-3 text-sm font-bold no-underline transition ${
        active
          ? 'border border-[#231e19] bg-[#ddd7c2] font-black text-[#231e19]'
          : 'text-[#3d342b] hover:bg-[#ddd7c2]/60 hover:text-[#231e19]'
      }"
    >${label}</a>
  `;

  const langBtn = (code: SupportedLanguage, text: string) => {
    const active = (code === 'ko' && isKo) || (code === 'en' && !isKo);
    return `<button
      type="button"
      data-action="reader-set-lang"
      data-lang="${code}"
      data-testid="promo-lang-${code}"
      aria-pressed="${active ? 'true' : 'false'}"
      class="min-h-[44px] min-w-[44px] cursor-pointer px-2.5 font-mono text-xs font-black transition ${
        active ? 'bg-[#231e19] text-[#f5d27a]' : 'text-[#231e19] hover:bg-[#ddd7c2]'
      }"
    >${text}</button>`;
  };

  return `
    <header class="sticky top-0 z-40 border-b-2 border-[#231e19] bg-[#fdfcfc]/95 backdrop-blur">
      <div class="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <a href="/?lang=${langParam}" class="flex min-h-[44px] shrink-0 items-center no-underline" aria-label="SNSHero">
          <img
            src="${getLogoUrl(lang)}"
            alt="SNSHero"
            class="h-9 w-auto sm:h-10"
            width="140"
            height="40"
          />
        </a>

        <nav aria-label="${tr('메인', 'Main')}" data-testid="site-header-nav" class="hidden items-center gap-1 md:flex">
          ${navLink(`/?lang=${langParam}`, tr('홈', 'Home'), false)}
          ${navLink(`/webtoon?lang=${langParam}`, tr('웹툰', 'Webtoon'), mode === 'webtoon')}
          ${navLink(`/book?lang=${langParam}`, tr('웹소설', 'Web Novel'), mode === 'book')}
          ${navLink(`/license?lang=${langParam}`, tr('라이선스', 'License'), false)}
        </nav>

        <div class="flex items-center gap-2">
          <div
            role="group"
            aria-label="Language"
            data-testid="promo-lang-switch"
            class="flex overflow-hidden rounded-sm border-2 border-[#231e19] bg-[#fdfcfc]"
          >
            ${langBtn('en', 'EN')}
            ${langBtn('ko', '한국어')}
          </div>

          <a
            href="/game?lang=${langParam}"
            data-testid="promo-header-play"
            class="hidden sm:inline-flex min-h-[44px] items-center justify-center gap-2 rounded-sm border-2 border-[#231e19] bg-[#9f1d20] px-4 text-sm font-black text-[#fdfcfc] no-underline shadow-[3px_3px_0_#231e19] transition hover:-translate-y-0.5 hover:bg-[#b4252a]"
          >
            ${PLAY_ICON}
            <span>${tr('지금 플레이', 'Play Now')}</span>
          </a>

          <button
            type="button"
            data-action="reader-toggle-menu"
            aria-label="${tr('메뉴 열기', 'Toggle Menu')}"
            class="inline-flex h-11 w-11 items-center justify-center rounded-sm border-2 border-[#231e19] bg-[#fdfcfc] text-base font-black text-[#231e19] hover:bg-[#ddd7c2] md:hidden cursor-pointer"
          >
            ${mobileMenuOpen ? '✕' : '☰'}
          </button>
        </div>
      </div>

      ${
        mobileMenuOpen
          ? `
        <div class="border-t-2 border-[#231e19] bg-[#faf7f0] px-4 py-4 md:hidden">
          <div class="grid grid-cols-2 gap-2 text-sm font-black">
            <a href="/?lang=${langParam}" data-action="reader-close-menu" class="flex min-h-[44px] items-center justify-center rounded-sm border-2 border-[#231e19] bg-[#fdfcfc] px-3 text-[#231e19] no-underline hover:bg-[#ddd7c2]">${tr('홈', 'Home')}</a>
            <a href="/game?lang=${langParam}" data-action="reader-close-menu" class="flex min-h-[44px] items-center justify-center rounded-sm border-2 border-[#231e19] bg-[#9f1d20] px-3 text-[#fdfcfc] no-underline shadow-[2px_2px_0_#231e19]">${tr('지금 플레이', 'Play Now')}</a>
            <a href="/webtoon?lang=${langParam}" class="flex min-h-[44px] items-center justify-center rounded-sm border-2 border-[#231e19] ${mode === 'webtoon' ? 'bg-[#f5d27a]' : 'bg-[#fdfcfc]'} px-3 text-[#231e19] no-underline">${tr('웹툰 40부작', 'Webtoon')}</a>
            <a href="/book?lang=${langParam}" class="flex min-h-[44px] items-center justify-center rounded-sm border-2 border-[#231e19] ${mode === 'book' ? 'bg-[#f5d27a]' : 'bg-[#fdfcfc]'} px-3 text-[#231e19] no-underline">${tr('웹소설 40부작', 'Web Novel')}</a>
            <a href="/card?lang=${langParam}" class="flex min-h-[44px] items-center justify-center rounded-sm border-2 border-[#231e19] bg-[#fdfcfc] px-3 text-[#231e19] no-underline hover:bg-[#ddd7c2]">${tr('카드게임', 'Card Game')}</a>
            <a href="/license?lang=${langParam}" class="flex min-h-[44px] items-center justify-center rounded-sm border-2 border-[#231e19] bg-[#fdfcfc] px-3 text-[#231e19] no-underline hover:bg-[#ddd7c2]">${tr('라이선스', 'License')}</a>
          </div>
        </div>
      `
          : ''
      }
    </header>
  `;
}

export function renderReaderFooter(): string {
  const lang = getCurrentLanguage();
  const isKo = lang === 'ko';
  const langParam = isKo ? 'ko' : 'en';
  const communityHref = isKo ? '/community' : '/en/community/?lang=en';

  const link = (href: string, label: string, external = false) => `
    <a
      href="${href}"
      ${external ? 'target="_blank" rel="noopener noreferrer"' : ''}
      class="inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-2 text-[#3d342b] no-underline hover:text-[#9f1d20]"
    >${label}</a>
  `;

  return `
    <footer class="mt-auto border-t-2 border-[#231e19] bg-[#fdfcfc] px-4 py-8 sm:px-6">
      <div class="mx-auto flex max-w-6xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-center gap-3">
          <img
            src="${getLogoUrl(lang)}"
            alt="SNSHero"
            class="h-8 w-auto"
            width="112"
            height="32"
            loading="lazy"
          />
          <span class="font-mono text-[11px] text-[#5b5146]">© SNSHero.com</span>
        </div>
        <nav aria-label="${tr('하단', 'Footer')}" class="flex flex-wrap gap-x-1 text-sm font-bold text-[#3d342b]">
          ${link(`/?lang=${langParam}`, tr('홈', 'Home'))}
          ${link(`/game?lang=${langParam}`, tr('플레이', 'Play'))}
          ${link(`/card?lang=${langParam}`, tr('카드게임', 'Card Game'))}
          ${link(`/webtoon?lang=${langParam}`, tr('웹툰', 'Webtoon'))}
          ${link(`/book?lang=${langParam}`, tr('웹소설', 'Web Novel'))}
          ${link(communityHref, tr('커뮤니티', 'Community'))}
          ${link(`/license?lang=${langParam}`, tr('라이선스', 'License'))}
          ${link(GITHUB_URL, 'GitHub', true)}
        </nav>
      </div>
    </footer>
  `;
}

let readerShellBoundMode: ReaderMode | null = null;

function syncReaderAdShell(): void {
  if (typeof document === 'undefined') return;
  const shell = document.getElementById('reader-adsense-shell');
  if (!shell) return;

  const adRemoved = isHsGameAdRemoved();
  const { isLandscape, isWide } = getViewportLandscape();
  const showWings = !adRemoved && isLandscape;
  const showTop = !adRemoved && !isLandscape;

  shell.setAttribute(
    'data-ad-mode',
    adRemoved ? 'removed' : isLandscape ? 'landscape-wings' : 'portrait-top',
  );

  const topWrap = document.getElementById('reader-ad-top-wrap');
  const topBanner = document.getElementById('adsense-mobile-top');
  const leftWing = document.getElementById('adsense-desktop-left');
  const rightWing = document.getElementById('adsense-desktop-right');

  if (topWrap) topWrap.style.display = showTop ? 'block' : 'none';
  const wingWidth = isWide ? '176px' : '124px';
  if (leftWing) {
    leftWing.style.display = showWings ? 'flex' : 'none';
    leftWing.style.width = wingWidth;
  }
  if (rightWing) {
    rightWing.style.display = showWings ? 'flex' : 'none';
    rightWing.style.width = wingWidth;
  }

  cleanupUncontainedAds();
  if (adRemoved) return;

  window.setTimeout(() => {
    if (showWings) {
      safePushVisibleSlot(leftWing, 'vertical');
      safePushVisibleSlot(rightWing, 'vertical');
    } else if (showTop) {
      safePushVisibleSlot(topBanner, 'horizontal');
    }
  }, 120);
}

/**
 * Ensures the persistent Google AdSense wrapper (#adsense-mobile-top / #adsense-desktop-left/right)
 * wraps #reader-root's mount child once without wiping live ad iframes on episode switches.
 * Matches /game's exact aspect-ratio rule: width > height -> left/right wings; height >= width -> top banner.
 */
export function ensureReaderContentMount(mode: ReaderMode): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const root = document.getElementById('reader-root');
  if (!root) return null;

  let mount = document.getElementById('reader-content-host');
  if (!mount) {
    const adRemoved = isHsGameAdRemoved();
    const { isLandscape, isWide } = getViewportLandscape();
    const showWings = !adRemoved && isLandscape;
    const showTop = !adRemoved && !isLandscape;
    const wingWidth = isWide ? '176px' : '124px';
    const adMode = adRemoved ? 'removed' : isLandscape ? 'landscape-wings' : 'portrait-top';

    root.innerHTML = `
      <div
        id="reader-adsense-shell"
        data-testid="site-adsense-shell-${mode}"
        data-ad-mode="${adMode}"
        class="flex min-h-screen w-full flex-col bg-[#faf7f0] text-[#231e19]"
      >
        <div id="reader-ad-top-wrap" style="display:${showTop ? 'block' : 'none'};" class="w-full shrink-0">
          <div
            id="adsense-mobile-top"
            data-testid="site-ad-top-banner"
            data-nosnippet=""
            style="height:52px;min-height:52px;max-height:52px;isolation:isolate;"
            class="adsense-banner-top relative z-0 w-full shrink-0 select-none overflow-hidden border-b-2 border-[#231e19] bg-[#f1ecdf] px-1 text-center"
            aria-label="Google AdSense Top Banner"
          >
            <div class="adsense-banner-inner relative mx-auto flex h-[50px] max-w-[380px] items-center justify-center gap-1.5 overflow-hidden">
              <span class="shrink-0 rounded-sm border border-[#231e19] bg-[#ddd7c2] px-1.5 py-0.5 font-mono text-[9px] font-black tracking-wider text-[#231e19] uppercase">AD</span>
              <div class="adsense-slot-wrapper relative flex h-[50px] max-h-[50px] min-h-[50px] flex-1 items-center justify-center overflow-hidden"></div>
            </div>
          </div>
          <div aria-hidden="true" data-testid="site-ad-top-safezone" class="h-8 w-full shrink-0 bg-[#faf7f0]"></div>
        </div>

        <div class="flex min-w-0 flex-1 flex-row items-stretch">
          <aside
            id="adsense-desktop-left"
            data-testid="site-ad-left-wing"
            data-nosnippet=""
            style="display:${showWings ? 'flex' : 'none'};width:${wingWidth};isolation:isolate;"
            class="adsense-gutter adsense-desktop-left relative z-0 shrink-0 select-none flex-col items-center justify-start border-r-2 border-[#231e19]/15 bg-[#f1ecdf] px-2 py-4 text-center"
            aria-label="Google AdSense Left Wing"
          >
            <div class="sticky top-20 w-full max-w-[160px] overflow-hidden rounded-sm border-2 border-[#231e19] bg-[#fdfcfc] p-1.5 shadow-[3px_3px_0_#231e19]">
              <div class="mb-1 flex items-center justify-between border-b border-[#231e19]/20 pb-1 font-mono text-[9px] font-black tracking-wider text-[#5b5146] uppercase">
                <span class="rounded-sm bg-[#ddd7c2] px-1 text-[#231e19]">AD</span>
                <span>Google Ads</span>
              </div>
              <div class="adsense-slot-wrapper relative flex min-h-[600px] w-full items-center justify-center overflow-hidden"></div>
            </div>
          </aside>

          <div id="reader-content-host" class="min-w-0 flex-1"></div>

          <aside
            id="adsense-desktop-right"
            data-testid="site-ad-right-wing"
            data-nosnippet=""
            style="display:${showWings ? 'flex' : 'none'};width:${wingWidth};isolation:isolate;"
            class="adsense-gutter adsense-desktop-right relative z-0 shrink-0 select-none flex-col items-center justify-start border-l-2 border-[#231e19]/15 bg-[#f1ecdf] px-2 py-4 text-center"
            aria-label="Google AdSense Right Wing"
          >
            <div class="sticky top-20 w-full max-w-[160px] overflow-hidden rounded-sm border-2 border-[#231e19] bg-[#fdfcfc] p-1.5 shadow-[3px_3px_0_#231e19]">
              <div class="mb-1 flex items-center justify-between border-b border-[#231e19]/20 pb-1 font-mono text-[9px] font-black tracking-wider text-[#5b5146] uppercase">
                <span class="rounded-sm bg-[#ddd7c2] px-1 text-[#231e19]">AD</span>
                <span>Google Ads</span>
              </div>
              <div class="adsense-slot-wrapper relative flex min-h-[600px] w-full items-center justify-center overflow-hidden"></div>
            </div>
          </aside>
        </div>
      </div>
    `;
    mount = document.getElementById('reader-content-host');
  }

  if (readerShellBoundMode !== mode) {
    readerShellBoundMode = mode;
    syncReaderAdShell();
    window.addEventListener('resize', syncReaderAdShell);
    window.addEventListener('orientationchange', syncReaderAdShell);
    window.addEventListener('storage', syncReaderAdShell);
    window.addEventListener('snshero_ad_removed_updated', syncReaderAdShell);
    window.addEventListener('snshero_supply_updated', syncReaderAdShell);
  }

  if (mount) {
    protectLinksFromVignette(mount);
  }
  return mount;
}
