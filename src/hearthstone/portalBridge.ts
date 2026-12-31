/**
 * HTML5 Web Game Portal Bridge (CrazyGames SDK v3 & itch.io compliance).
 * Safely suppresses external AdSense banners inside portal iframes, initializes
 * CrazyGames SDK v3, synchronizes CrazyGames audio mute settings, and dispatches
 * lifecycle events (`loadingStart`, `loadingStop`, `gameplayStart`, `gameplayStop`, `happytime`).
 */

export type PortalPlatform = 'crazygames' | 'itchio' | 'web';

type CrazyGamesSettings = {
  disableChat?: boolean;
  muteAudio?: boolean;
};

type CrazyGamesSettingsListener = (settings: CrazyGamesSettings) => void;

declare global {
  interface Window {
    __SNSHERO_PORTAL__?: PortalPlatform;
    CrazyGames?: {
      SDK?: {
        init?: () => Promise<void>;
        environment?: string;
        game?: {
          loadingStart?: () => void;
          loadingStop?: () => void;
          gameplayStart?: () => void;
          gameplayStop?: () => void;
          happytime?: () => void;
          settings?: CrazyGamesSettings;
          addSettingsChangeListener?: (listener: CrazyGamesSettingsListener) => void;
          removeSettingsChangeListener?: (listener: CrazyGamesSettingsListener) => void;
        };
      };
    };
  }
}

let cgInitPromise: Promise<void> | null = null;
let cgGameplayActive = false;

export function detectPortalPlatform(): PortalPlatform {
  if (typeof window === 'undefined') return 'web';
  if (window.__SNSHERO_PORTAL__ === 'crazygames' || window.__SNSHERO_PORTAL__ === 'itchio') {
    return window.__SNSHERO_PORTAL__;
  }
  try {
    const q = new URLSearchParams(window.location.search).get('portal')?.toLowerCase();
    if (q === 'crazygames') return 'crazygames';
    if (q === 'itchio' || q === 'itch') return 'itchio';
    const host = (window.location.hostname || '').toLowerCase();
    if (host.includes('crazygames.') || host.includes('1001juegos.') || host.includes('crazygames-usercontent.')) {
      return 'crazygames';
    }
    if (host.includes('itch.zone') || host.includes('itch.io') || host.includes('hwcdn.net')) {
      return 'itchio';
    }
  } catch {
    // ignore URL/host parsing issues
  }
  return 'web';
}

export function isCrazyGamesPortal(): boolean {
  return detectPortalPlatform() === 'crazygames';
}

export function isPortalNoAdsEnvironment(): boolean {
  const p = detectPortalPlatform();
  return p === 'crazygames' || p === 'itchio';
}

export function initCrazyGamesSdk(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (cgInitPromise) return cgInitPromise;
  const sdk = window.CrazyGames?.SDK;
  if (!sdk || typeof sdk.init !== 'function') {
    return Promise.resolve();
  }
  cgInitPromise = sdk
    .init()
    .catch(() => {
      // Safe fallback when running outside CrazyGames QA/production iframe
    });
  return cgInitPromise;
}

export function getCrazyGamesMuteAudio(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(window.CrazyGames?.SDK?.game?.settings?.muteAudio);
  } catch {
    return false;
  }
}

export function subscribeCrazyGamesAudioMute(onMuteChange: (muted: boolean) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  let disposed = false;
  const listener: CrazyGamesSettingsListener = (settings) => {
    if (disposed) return;
    if (typeof settings?.muteAudio === 'boolean') {
      onMuteChange(settings.muteAudio);
    }
  };
  void initCrazyGamesSdk().then(() => {
    if (disposed) return;
    try {
      const game = window.CrazyGames?.SDK?.game;
      if (typeof game?.settings?.muteAudio === 'boolean' && game.settings.muteAudio) {
        onMuteChange(true);
      }
      game?.addSettingsChangeListener?.(listener);
    } catch {
      // no-op outside CrazyGames
    }
  });
  return () => {
    disposed = true;
    try {
      window.CrazyGames?.SDK?.game?.removeSettingsChangeListener?.(listener);
    } catch {
      // no-op
    }
  };
}

/**
 * Detects whether the game is running inside an external portal iframe (e.g. itch.io wrapper)
 * where gently prompting players to continue on the main SNSHero.com site is policy-compliant.
 * Always returns null on CrazyGames to strictly comply with CrazyGames external-link guidelines.
 */
export function detectEmbedSource(): 'itchio' | 'portal' | null {
  if (typeof window === 'undefined') return null;
  if (detectPortalPlatform() === 'crazygames') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const embed = (params.get('embed') || '').toLowerCase();
    if (embed === 'itchio' || embed === 'itch') return 'itchio';
    if (embed === 'portal' || embed === 'iframe') return 'portal';
    if (window.self !== window.top) {
      const ref = (document.referrer || '').toLowerCase();
      if (ref.includes('crazygames.') || ref.includes('1001juegos.') || ref.includes('poki.')) {
        return null;
      }
      if (ref.includes('itch.io') || ref.includes('itch.zone') || ref.includes('hwcdn.net')) {
        return 'itchio';
      }
      if (ref && !ref.includes('snshero.com') && !ref.includes('localhost') && !ref.includes('127.0.0.1')) {
        return 'portal';
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function getFullSiteLaunchUrl(source: string, lang: string): string {
  const safeLang = encodeURIComponent(lang || 'en');
  const safeSrc = encodeURIComponent(source || 'itchio');
  return `https://snshero.com/game?lang=${safeLang}&from=${safeSrc}&utm_source=${safeSrc}&utm_medium=iframe_cta`;
}

export function portalLoadingStart(): void {
  if (typeof window === 'undefined') return;
  try {
    window.CrazyGames?.SDK?.game?.loadingStart?.();
  } catch {
    // no-op outside CrazyGames
  }
}

export function portalLoadingStop(): void {
  if (typeof window === 'undefined') return;
  try {
    window.CrazyGames?.SDK?.game?.loadingStop?.();
  } catch {
    // no-op outside CrazyGames
  }
}

export function portalGameplayStart(): void {
  if (typeof window === 'undefined' || cgGameplayActive) return;
  cgGameplayActive = true;
  try {
    window.CrazyGames?.SDK?.game?.gameplayStart?.();
  } catch {
    // no-op outside CrazyGames
  }
}

export function portalGameplayStop(): void {
  if (typeof window === 'undefined' || !cgGameplayActive) return;
  cgGameplayActive = false;
  try {
    window.CrazyGames?.SDK?.game?.gameplayStop?.();
  } catch {
    // no-op outside CrazyGames
  }
}

export function portalHappyTime(): void {
  if (typeof window === 'undefined') return;
  try {
    window.CrazyGames?.SDK?.game?.happytime?.();
  } catch {
    // no-op outside CrazyGames
  }
}
