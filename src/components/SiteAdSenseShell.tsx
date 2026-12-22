import React, { useEffect, useRef, useState } from 'react';
import {
  ADSENSE_CONFIG,
  cleanupUncontainedAds,
  protectLinksFromVignette,
} from '../hearthstone/services/adsenseManager';
import { isHsGameAdRemoved } from '../hearthstone/paymentGateway';

export interface SiteAdSenseShellProps {
  pageKey: string;
  children: React.ReactNode;
}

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
    win.adsbygoogle.push({});
  } catch {
    ins.removeAttribute('data-snshero-pushed');
  }
}

/**
 * Scrollable Google AdSense shell matching /game's exact aspect-ratio rule:
 * - Landscape (width > height): Left & Right sticky skyscraper ad wings.
 * - Portrait (height >= width): Fixed 52px top banner + 32px safe-zone buffer.
 * - Styled in SNSHero's warm-cream & parchment-ink commercial landing theme.
 */
export const SiteAdSenseShell: React.FC<SiteAdSenseShellProps> = ({
  pageKey,
  children,
}) => {
  const [adRemoved, setAdRemoved] = useState<boolean>(() => isHsGameAdRemoved());
  const [vp, setVp] = useState<{ isLandscape: boolean; isWide: boolean }>(() =>
    getViewportLandscape(),
  );

  const rootRef = useRef<HTMLDivElement | null>(null);
  const topBannerRef = useRef<HTMLDivElement | null>(null);
  const leftWingRef = useRef<HTMLElement | null>(null);
  const rightWingRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const syncViewport = () => {
      const next = getViewportLandscape();
      setVp((prev) =>
        prev.isLandscape === next.isLandscape && prev.isWide === next.isWide ? prev : next,
      );
    };
    const syncAdRemoval = () => {
      setAdRemoved(isHsGameAdRemoved());
    };

    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    window.addEventListener('storage', syncAdRemoval);
    window.addEventListener('snshero_ad_removed_updated', syncAdRemoval);
    window.addEventListener('snshero_supply_updated', syncAdRemoval);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      window.removeEventListener('storage', syncAdRemoval);
      window.removeEventListener('snshero_ad_removed_updated', syncAdRemoval);
      window.removeEventListener('snshero_supply_updated', syncAdRemoval);
    };
  }, []);

  useEffect(() => {
    if (rootRef.current) {
      protectLinksFromVignette(rootRef.current);
    }
    cleanupUncontainedAds();
    if (adRemoved) return;

    const timer = window.setTimeout(() => {
      if (vp.isLandscape) {
        safePushVisibleSlot(leftWingRef.current, 'vertical');
        safePushVisibleSlot(rightWingRef.current, 'vertical');
      } else {
        safePushVisibleSlot(topBannerRef.current, 'horizontal');
      }
    }, 120);

    return () => window.clearTimeout(timer);
  }, [pageKey, adRemoved, vp.isLandscape, vp.isWide]);

  // Continuously strip mid-page Google Auto Ads (.google-auto-placed, stray ins.adsbygoogle)
  // injected asynchronously outside our 1-2 designated containers.
  useEffect(() => {
    if (typeof document === 'undefined' || !document.body) return;
    cleanupUncontainedAds();
    const timers = [500, 1500, 3500].map((ms) =>
      window.setTimeout(() => cleanupUncontainedAds(), ms),
    );
    let rafId: number | null = null;
    const scheduleCleanup = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        cleanupUncontainedAds();
      });
    };
    const isStrayAutoAdNode = (node: Node): boolean => {
      if (!(node instanceof HTMLElement)) return false;
      if (node.closest('#adsense-desktop-left, #adsense-desktop-right, #adsense-mobile-top, .adsense-container')) {
        return false;
      }
      if (
        node.matches('.google-auto-placed, .ap_container, .adsbygoogle-noab-wrap, .grippy-host, ins.adsbygoogle') ||
        node.id.startsWith('aswift_') ||
        node.id.startsWith('google_ads_')
      ) {
        return true;
      }
      return Boolean(node.querySelector('.google-auto-placed, .ap_container, .adsbygoogle-noab-wrap, ins.adsbygoogle, iframe[id^="aswift_"]'));
    };
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (isStrayAutoAdNode(node)) {
            scheduleCleanup();
            return;
          }
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      timers.forEach((t) => window.clearTimeout(t));
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [pageKey, adRemoved]);

  const showWings = !adRemoved && vp.isLandscape;
  const showTopBanner = !adRemoved && !vp.isLandscape;
  const wingWidthClass = vp.isWide ? 'w-[176px]' : 'w-[124px]';

  return (
    <div
      ref={rootRef}
      data-testid={`site-adsense-shell-${pageKey}`}
      data-ad-mode={adRemoved ? 'removed' : vp.isLandscape ? 'landscape-wings' : 'portrait-top'}
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}
      className="box-border flex min-h-screen w-full flex-col bg-[#faf7f0] text-[#231e19]"
    >
      {showTopBanner && (
        <>
          <div
            id="adsense-mobile-top"
            ref={topBannerRef}
            data-testid="site-ad-top-banner"
            data-nosnippet=""
            style={{ height: 52, minHeight: 52, maxHeight: 52, isolation: 'isolate' }}
            className="adsense-banner-top relative z-0 w-full shrink-0 select-none overflow-hidden border-b-2 border-[#231e19] bg-[#f1ecdf] px-1 text-center"
            aria-label="Google AdSense Top Banner"
          >
            <div className="adsense-banner-inner relative mx-auto flex h-[50px] max-w-[380px] items-center justify-center gap-1.5 overflow-hidden">
              <span className="shrink-0 rounded-sm border border-[#231e19] bg-[#ddd7c2] px-1.5 py-0.5 font-mono text-[9px] font-black tracking-wider text-[#231e19] uppercase">
                AD
              </span>
              <div className="adsense-slot-wrapper relative flex h-[50px] max-h-[50px] min-h-[50px] flex-1 items-center justify-center overflow-hidden" />
            </div>
          </div>
          {/* 32px safe-zone buffer separating top ad from interactive header */}
          <div
            aria-hidden="true"
            data-testid="site-ad-top-safezone"
            className="h-8 w-full shrink-0 bg-[#faf7f0]"
          />
        </>
      )}

      <div className="flex min-w-0 flex-1 flex-row items-stretch">
        {showWings && (
          <aside
            id="adsense-desktop-left"
            ref={leftWingRef}
            data-testid="site-ad-left-wing"
            data-nosnippet=""
            style={{ isolation: 'isolate' }}
            className={`adsense-gutter adsense-desktop-left relative z-0 ${wingWidthClass} shrink-0 select-none flex flex-col items-center justify-start border-r-2 border-[#231e19]/15 bg-[#f1ecdf] px-2 py-4 text-center`}
            aria-label="Google AdSense Left Wing"
          >
            <div className="sticky top-20 w-full max-w-[160px] overflow-hidden rounded-sm border-2 border-[#231e19] bg-[#fdfcfc] p-1.5 shadow-[3px_3px_0_#231e19]">
              <div className="mb-1 flex items-center justify-between border-b border-[#231e19]/20 pb-1 font-mono text-[9px] font-black tracking-wider text-[#5b5146] uppercase">
                <span className="rounded-sm bg-[#ddd7c2] px-1 text-[#231e19]">AD</span>
                <span>Google Ads</span>
              </div>
              <div className="adsense-slot-wrapper relative flex min-h-[600px] w-full items-center justify-center overflow-hidden" />
            </div>
          </aside>
        )}

        <div className="min-w-0 flex-1">{children}</div>

        {showWings && (
          <aside
            id="adsense-desktop-right"
            ref={rightWingRef}
            data-testid="site-ad-right-wing"
            data-nosnippet=""
            style={{ isolation: 'isolate' }}
            className={`adsense-gutter adsense-desktop-right relative z-0 ${wingWidthClass} shrink-0 select-none flex flex-col items-center justify-start border-l-2 border-[#231e19]/15 bg-[#f1ecdf] px-2 py-4 text-center`}
            aria-label="Google AdSense Right Wing"
          >
            <div className="sticky top-20 w-full max-w-[160px] overflow-hidden rounded-sm border-2 border-[#231e19] bg-[#fdfcfc] p-1.5 shadow-[3px_3px_0_#231e19]">
              <div className="mb-1 flex items-center justify-between border-b border-[#231e19]/20 pb-1 font-mono text-[9px] font-black tracking-wider text-[#5b5146] uppercase">
                <span className="rounded-sm bg-[#ddd7c2] px-1 text-[#231e19]">AD</span>
                <span>Google Ads</span>
              </div>
              <div className="adsense-slot-wrapper relative flex min-h-[600px] w-full items-center justify-center overflow-hidden" />
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
