import React, { useEffect, useRef, useState } from 'react';
import {
  ADSENSE_CONFIG,
  cleanupUncontainedAds,
  protectLinksFromVignette,
} from '../../hearthstone/services/adsenseManager';
import { isHsGameAdRemoved } from '../../hearthstone/paymentGateway';
import { isPortalNoAdsEnvironment } from '../../hearthstone/portalBridge';
import { dismissUnwantedGameplayVignettes } from '../services/h5RewardedAds';
import type { QuestLang } from '../types';

export interface QuestAdSenseShellProps {
  pageKey: string;
  lang?: QuestLang;
  onOpenSupplyShop?: () => void;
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

function safePushVisibleSlot(container: HTMLElement | null, format: 'vertical' | 'horizontal'): void {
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
      ins.style.cssText = 'display:block; width:100%; max-width:160px; min-height:600px; margin:0 auto;';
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

export const QuestAdSenseShell: React.FC<QuestAdSenseShellProps> = React.memo(({
  pageKey,
  lang = 'ko',
  onOpenSupplyShop,
  children,
}) => {
  const portalNoAds = isPortalNoAdsEnvironment();
  const [adRemoved, setAdRemoved] = useState<boolean>(() => portalNoAds || isHsGameAdRemoved());
  const [vp, setVp] = useState<{ isLandscape: boolean; isWide: boolean }>(() => getViewportLandscape());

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
      setAdRemoved(portalNoAds || isHsGameAdRemoved());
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
    if (portalNoAds) return;
    if (rootRef.current) {
      protectLinksFromVignette(rootRef.current);
    }
    cleanupUncontainedAds();
    dismissUnwantedGameplayVignettes();

    // Continuously protect interactive UI from Google Auto-Ads Vignettes & clean unrequested fullscreen overlays
    let bodySweepTimer: number | null = null;
    const scheduleBodySweep = () => {
      if (bodySweepTimer !== null) return;
      bodySweepTimer = window.setTimeout(() => {
        bodySweepTimer = null;
        cleanupUncontainedAds();
        dismissUnwantedGameplayVignettes();
        if (rootRef.current) {
          protectLinksFromVignette(rootRef.current);
        }
      }, 250);
    };

    let bodyObserver: MutationObserver | null = null;
    if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined' && document.body) {
      bodyObserver = new MutationObserver(() => scheduleBodySweep());
      bodyObserver.observe(document.body, {
        childList: true,
        subtree: false,
        attributes: true,
        attributeFilter: ['aria-hidden', 'class'],
      });
    }
    window.addEventListener('hashchange', scheduleBodySweep);

    if (adRemoved) {
      return () => {
        if (bodySweepTimer !== null) window.clearTimeout(bodySweepTimer);
        bodyObserver?.disconnect();
        window.removeEventListener('hashchange', scheduleBodySweep);
      };
    }

    const enforceShellGeometry = () => {
      const rootEl = rootRef.current;
      if (rootEl && rootEl.style.height && rootEl.style.height !== '100dvh') {
        rootEl.style.setProperty('height', '100dvh', 'important');
      }
      const topEl = topBannerRef.current;
      if (topEl) {
        if (
          topEl.style.height !== '52px' ||
          topEl.style.minHeight !== '52px' ||
          topEl.style.maxHeight !== '52px'
        ) {
          topEl.style.setProperty('height', '52px', 'important');
          topEl.style.setProperty('min-height', '52px', 'important');
          topEl.style.setProperty('max-height', '52px', 'important');
        }
        const insEl = topEl.querySelector<HTMLElement>('ins.adsbygoogle');
        if (insEl && insEl.style.maxHeight !== '50px') {
          insEl.style.setProperty('height', '50px', 'important');
          insEl.style.setProperty('min-height', '50px', 'important');
          insEl.style.setProperty('max-height', '50px', 'important');
        }
      }
    };

    enforceShellGeometry();
    let observer: MutationObserver | null = null;
    if (typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(() => enforceShellGeometry());
      if (rootRef.current) {
        observer.observe(rootRef.current, { attributes: true, attributeFilter: ['style'] });
      }
      if (topBannerRef.current) {
        observer.observe(topBannerRef.current, {
          attributes: true,
          attributeFilter: ['style'],
          subtree: true,
        });
      }
    }

    const timer = window.setTimeout(() => {
      if (vp.isLandscape) {
        safePushVisibleSlot(leftWingRef.current, 'vertical');
        safePushVisibleSlot(rightWingRef.current, 'vertical');
      } else {
        safePushVisibleSlot(topBannerRef.current, 'horizontal');
      }
      enforceShellGeometry();
    }, 120);

    return () => {
      window.clearTimeout(timer);
      if (bodySweepTimer !== null) window.clearTimeout(bodySweepTimer);
      observer?.disconnect();
      bodyObserver?.disconnect();
      window.removeEventListener('hashchange', scheduleBodySweep);
    };
  }, [pageKey, adRemoved, vp.isLandscape, vp.isWide]);

  const showWings = !adRemoved && vp.isLandscape;
  const showTopBanner = !adRemoved && !vp.isLandscape;
  const wingWidthClass = vp.isWide ? 'w-[176px]' : 'w-[124px]';
  const isKo = lang === 'ko';

  return (
    <div
      ref={rootRef}
      data-testid={`quest-adsense-shell-${pageKey}`}
      data-ad-mode={adRemoved ? 'removed' : vp.isLandscape ? 'landscape-wings' : 'portrait-top'}
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}
      className="fixed inset-0 flex h-[100dvh] w-full flex-col overflow-hidden bg-[#e9dfc9] text-[#241c17]"
    >
      {/* Portrait (Height >= Width): 52px Top Ad Banner */}
      {showTopBanner && (
        <div
          id="adsense-mobile-top"
          ref={topBannerRef}
          data-testid="quest-ad-top-banner"
          data-nosnippet=""
          style={{ height: 52, minHeight: 52, maxHeight: 52, isolation: 'isolate' }}
          className="adsense-banner-top relative z-0 w-full shrink-0 select-none overflow-hidden border-b border-[#cfc3b5] bg-[#f5eee3] px-0 min-[412px]:px-1 text-center"
          aria-label="Google AdSense Top Banner"
        >
          <div className="adsense-banner-inner relative mx-auto flex h-[50px] w-full items-center justify-center overflow-hidden">
            <div className="adsense-slot-wrapper relative flex h-[50px] max-h-[50px] min-h-[50px] w-[320px] min-w-[320px] max-w-full shrink-0 items-center justify-center overflow-hidden" />
            {onOpenSupplyShop ? (
              <button
                type="button"
                data-testid="quest-ad-remove-shortcut-top"
                onClick={onOpenSupplyShop}
                title={isKo ? '보급소에서 광고 영구 제거' : 'Remove Ads in Supply Shop'}
                className="hidden min-[412px]:inline-flex absolute right-1.5 top-1/2 z-10 -translate-y-1/2 min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-sm border border-[#9c7432] bg-[#faf7f0] px-2 text-[11px] font-extrabold text-[#704c24] transition-colors hover:bg-[#efe4cf]"
              >
                {isKo ? 'AD제거' : 'No Ads'}
              </button>
            ) : (
              <span className="hidden min-[412px]:inline-block absolute right-1.5 top-1/2 z-10 -translate-y-1/2 shrink-0 rounded-sm border border-[#cfc3b5] bg-[#faf7f0] px-1 py-0.5 text-[8px] font-extrabold tracking-wider text-[#6c5e50] uppercase">
                AD
              </span>
            )}
          </div>
        </div>
      )}

      {/* Main Row: Landscape Left Wing + Contained Playable Viewport + Landscape Right Wing */}
      <div className="relative z-10 flex min-h-0 w-full flex-1 flex-row overflow-hidden bg-[#e9dfc9]">
        {showWings && (
          <aside
            id="adsense-desktop-left"
            ref={leftWingRef}
            data-testid="quest-ad-left-wing"
            data-nosnippet=""
            style={{ isolation: 'isolate' }}
            className={`adsense-gutter adsense-desktop-left relative z-0 ${wingWidthClass} shrink-0 select-none flex flex-col items-center justify-center overflow-hidden border-r border-[#cfc3b5] bg-[#f5eee3] px-1.5 py-3 text-center`}
            aria-label="Google AdSense Left Wing"
          >
            <div className="w-full max-w-[160px] overflow-hidden border border-[#cfc3b5] bg-[#faf7f0] p-1.5">
              <div className="mb-1 flex items-center justify-between gap-1 border-b border-[#cfc3b5] pb-1 text-[10px] font-bold tracking-wider text-[#6c5e50] uppercase">
                <span>AD</span>
                {onOpenSupplyShop ? (
                  <button
                    type="button"
                    data-testid="quest-ad-remove-shortcut-left"
                    onClick={onOpenSupplyShop}
                    className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-sm border border-[#9c7432] bg-[#f5eee3] px-2 text-[11px] font-extrabold text-[#704c24] transition-colors hover:bg-[#efe4cf]"
                  >
                    {isKo ? '광고제거' : 'No Ads'}
                  </button>
                ) : (
                  <span>Google Ads</span>
                )}
              </div>
              <div className="adsense-slot-wrapper relative flex min-h-[600px] w-full items-center justify-center overflow-hidden" />
            </div>
          </aside>
        )}

        <main
          id="quest-game-viewport"
          data-testid="quest-game-viewport"
          style={{ transform: 'translateZ(0)' }}
          className="relative z-20 min-h-0 min-w-0 flex-1 overflow-hidden"
        >
          {children}
        </main>

        {showWings && (
          <aside
            id="adsense-desktop-right"
            ref={rightWingRef}
            data-testid="quest-ad-right-wing"
            data-nosnippet=""
            style={{ isolation: 'isolate' }}
            className={`adsense-gutter adsense-desktop-right relative z-0 ${wingWidthClass} shrink-0 select-none flex flex-col items-center justify-center overflow-hidden border-l border-[#cfc3b5] bg-[#f5eee3] px-1.5 py-3 text-center`}
            aria-label="Google AdSense Right Wing"
          >
            <div className="w-full max-w-[160px] overflow-hidden border border-[#cfc3b5] bg-[#faf7f0] p-1.5">
              <div className="mb-1 flex items-center justify-between gap-1 border-b border-[#cfc3b5] pb-1 text-[10px] font-bold tracking-wider text-[#6c5e50] uppercase">
                <span>AD</span>
                {onOpenSupplyShop ? (
                  <button
                    type="button"
                    data-testid="quest-ad-remove-shortcut-right"
                    onClick={onOpenSupplyShop}
                    className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-sm border border-[#9c7432] bg-[#f5eee3] px-2 text-[11px] font-extrabold text-[#704c24] transition-colors hover:bg-[#efe4cf]"
                  >
                    {isKo ? '광고제거' : 'No Ads'}
                  </button>
                ) : (
                  <span>Google Ads</span>
                )}
              </div>
              <div className="adsense-slot-wrapper relative flex min-h-[600px] w-full items-center justify-center overflow-hidden" />
            </div>
          </aside>
        )}
      </div>
    </div>
  );
});
