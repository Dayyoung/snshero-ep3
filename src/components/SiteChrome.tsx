import React, { useState } from 'react';
import { Menu, Play, X } from 'lucide-react';
import { getSnsLogoUrl } from '../hearthstone/components/SnsHeroArtKit';
import { appendAttributionToGameUrl } from '../hearthstone/services/analyticsEvents';

export type SiteLang = 'en' | 'ko';
export type SiteActivePage = 'home' | 'webtoon' | 'book' | 'license';

const GITHUB_URL = 'https://github.com/Dayyoung/snshero';

export interface SiteHeaderProps {
  lang: SiteLang;
  activePage: SiteActivePage;
  onChangeLang: (lang: SiteLang) => void;
  onPlayClick?: () => void;
}

export const SiteHeader: React.FC<SiteHeaderProps> = ({
  lang,
  activePage,
  onChangeLang,
  onPlayClick,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isKo = lang === 'ko';
  const L = (en: string, ko: string) => (isKo ? ko : en);
  const gameHref = appendAttributionToGameUrl(`/game?lang=${lang}`);
  const homeHref = activePage === 'home' ? '#top' : `/?lang=${lang}`;

  const links = [
    { href: `/?lang=${lang}`, label: L('Home', '홈'), active: activePage === 'home' },
    { href: `/webtoon?lang=${lang}`, label: L('Webtoon', '웹툰'), active: activePage === 'webtoon' },
    { href: `/book?lang=${lang}`, label: L('Web Novel', '웹소설'), active: activePage === 'book' },
    { href: `/license?lang=${lang}`, label: L('License', '라이선스'), active: activePage === 'license' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b-2 border-[#231e19] bg-[#fdfcfc]/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <a href={homeHref} className="flex min-h-[44px] shrink-0 items-center no-underline" aria-label="SNSHero">
          <img
            src={getSnsLogoUrl(lang)}
            alt="SNSHero"
            className="h-9 w-auto sm:h-10"
            width={140}
            height={40}
          />
        </a>

        <nav aria-label={L('Main', '메인')} data-testid="site-header-nav" className="hidden items-center gap-1 md:flex">
          {links.map((n) => (
            <a
              key={n.href}
              href={n.href}
              aria-current={n.active ? 'page' : undefined}
              className={`inline-flex min-h-[44px] items-center rounded-sm px-3 text-sm font-bold no-underline transition ${
                n.active
                  ? 'border border-[#231e19] bg-[#ddd7c2] font-black text-[#231e19]'
                  : 'text-[#3d342b] hover:bg-[#ddd7c2]/60 hover:text-[#231e19]'
              }`}
            >
              {n.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Language"
            data-testid="promo-lang-switch"
            className="flex overflow-hidden rounded-sm border-2 border-[#231e19] bg-[#fdfcfc]"
          >
            {(['en', 'ko'] as SiteLang[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onChangeLang(code)}
                aria-pressed={lang === code}
                data-testid={
                  activePage === 'license' ? `license-lang-${code}` : `promo-lang-${code}`
                }
                className={`min-h-[44px] min-w-[44px] cursor-pointer px-2.5 font-mono text-xs font-black transition ${
                  lang === code
                    ? 'bg-[#231e19] text-[#f5d27a]'
                    : 'text-[#231e19] hover:bg-[#ddd7c2]'
                }`}
              >
                {code === 'en' ? 'EN' : '한국어'}
              </button>
            ))}
          </div>
          <div className="hidden sm:block">
            <a
              href={gameHref}
              onClick={onPlayClick}
              data-testid="promo-header-play"
              className="inline-flex min-h-[44px] whitespace-nowrap items-center justify-center gap-2 rounded-sm border-2 border-[#231e19] bg-[#9f1d20] px-4 text-sm font-black text-[#fdfcfc] no-underline shadow-[3px_3px_0_#231e19] transition hover:-translate-y-0.5 hover:bg-[#b4252a] active:translate-y-0 active:shadow-[1px_1px_0_#231e19]"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>{L('Play Now', '지금 플레이')}</span>
            </a>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={L('Toggle Menu', '메뉴 열기')}
            aria-expanded={mobileMenuOpen}
            data-testid="site-header-mobile-menu-btn"
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-sm border-2 border-[#231e19] bg-[#fdfcfc] text-[#231e19] hover:bg-[#ddd7c2] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="border-t-2 border-[#231e19] bg-[#faf7f0] px-4 py-4 md:hidden">
          <div className="grid grid-cols-2 gap-2 text-sm font-black">
            <a
              href={`/?lang=${lang}`}
              onClick={() => setMobileMenuOpen(false)}
              className={`flex min-h-[44px] items-center justify-center rounded-sm border-2 border-[#231e19] px-3 text-[#231e19] no-underline ${
                activePage === 'home' ? 'bg-[#f5d27a]' : 'bg-[#fdfcfc] hover:bg-[#ddd7c2]'
              }`}
            >
              {L('Home', '홈')}
            </a>
            <a
              href={gameHref}
              onClick={() => {
                setMobileMenuOpen(false);
                onPlayClick?.();
              }}
              className="flex min-h-[44px] items-center justify-center rounded-sm border-2 border-[#231e19] bg-[#9f1d20] px-3 text-[#fdfcfc] no-underline shadow-[2px_2px_0_#231e19]"
            >
              {L('Play Now', '지금 플레이')}
            </a>
            <a
              href={`/webtoon?lang=${lang}`}
              onClick={() => setMobileMenuOpen(false)}
              className={`flex min-h-[44px] items-center justify-center rounded-sm border-2 border-[#231e19] px-3 text-[#231e19] no-underline ${
                activePage === 'webtoon' ? 'bg-[#f5d27a]' : 'bg-[#fdfcfc] hover:bg-[#ddd7c2]'
              }`}
            >
              {L('Webtoon', '웹툰 40부작')}
            </a>
            <a
              href={`/book?lang=${lang}`}
              onClick={() => setMobileMenuOpen(false)}
              className={`flex min-h-[44px] items-center justify-center rounded-sm border-2 border-[#231e19] px-3 text-[#231e19] no-underline ${
                activePage === 'book' ? 'bg-[#f5d27a]' : 'bg-[#fdfcfc] hover:bg-[#ddd7c2]'
              }`}
            >
              {L('Web Novel', '웹소설 40부작')}
            </a>
            <a
              href={`/card?lang=${lang}`}
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-[44px] items-center justify-center rounded-sm border-2 border-[#231e19] bg-[#fdfcfc] px-3 text-[#231e19] no-underline hover:bg-[#ddd7c2]"
            >
              {L('Card Game', '카드게임')}
            </a>
            <a
              href={`/license?lang=${lang}`}
              onClick={() => setMobileMenuOpen(false)}
              className={`flex min-h-[44px] items-center justify-center rounded-sm border-2 border-[#231e19] px-3 text-[#231e19] no-underline ${
                activePage === 'license' ? 'bg-[#f5d27a]' : 'bg-[#fdfcfc] hover:bg-[#ddd7c2]'
              }`}
            >
              {L('License', '라이선스')}
            </a>
          </div>
        </div>
      )}
    </header>
  );
};

export interface SiteFooterProps {
  lang: SiteLang;
}

export const SiteFooter: React.FC<SiteFooterProps> = ({ lang }) => {
  const isKo = lang === 'ko';
  const L = (en: string, ko: string) => (isKo ? ko : en);
  const gameHref = appendAttributionToGameUrl(`/game?lang=${lang}`);
  const cardHref = appendAttributionToGameUrl(`/card?lang=${lang}`);
  const webtoonHref = isKo ? '/webtoon?lang=ko' : '/webtoon?lang=en';
  const bookHref = isKo ? '/book?lang=ko' : '/book?lang=en';
  const communityHref = isKo ? '/community' : '/en/community/?lang=en';
  const licenseHref = `/license?lang=${lang}`;

  const footerLinks = [
    { href: `/?lang=${lang}`, label: L('Home', '홈') },
    { href: gameHref, label: L('Play', '플레이') },
    { href: cardHref, label: L('Card Game', '카드게임') },
    { href: webtoonHref, label: L('Webtoon', '웹툰') },
    { href: bookHref, label: L('Web Novel', '웹소설') },
    { href: communityHref, label: L('Community', '커뮤니티') },
    { href: licenseHref, label: L('License', '라이선스') },
    { href: GITHUB_URL, label: 'GitHub', external: true },
  ];

  return (
    <footer className="mt-auto border-t-2 border-[#231e19] bg-[#fdfcfc] px-4 py-8 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <img
            src={getSnsLogoUrl(lang)}
            alt="SNSHero"
            className="h-8 w-auto"
            width={112}
            height={32}
            loading="lazy"
          />
          <span className="font-mono text-[11px] text-[#5b5146]">© SNSHero.com</span>
        </div>
        <nav
          aria-label={L('Footer', '하단')}
          className="flex flex-wrap gap-x-1 text-sm font-bold text-[#3d342b]"
        >
          {footerLinks.map((n) => (
            <a
              key={n.label}
              href={n.href}
              {...(n.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-2 text-[#3d342b] no-underline hover:text-[#9f1d20]"
            >
              {n.label}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
};
