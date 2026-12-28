/**
 * Google AdSense H5 Games Ads — Official Ad Placement API Rewarded Wrapper for /game & /dia
 *
 * Strictly complies with Google Ad Placement API (`type: 'reward'`) and Publisher Rewarded Policies:
 *   1. Explicitly calls `beforeReward(showAdFn)` so the user triggers an opt-in confirmation prompt before playback.
 *   2. Grants non-monetary, non-transferable in-game Gold (+500G) and 1 Bronze Chest ONLY when `adViewed()` or `adBreakDone({ breakStatus: 'viewed' })` fires.
 *   3. Never grants rewards on `adDismissed()` or unavailable/error `adBreakDone()` states.
 *   4. Suspends game audio on `beforeAd` and restores it cleanly on `afterAd` / `adBreakDone`.
 *   5. Used exclusively inside the Supply Depot (`QuestSupplyShopModal`) — zero interstitial/preroll ads elsewhere.
 */

import type { QuestAudioManager } from '../audio';

export type QuestH5BreakStatus =
  | 'notReady'
  | 'timeout'
  | 'invalid'
  | 'error'
  | 'noAdPreloaded'
  | 'frequencyCapped'
  | 'ignored'
  | 'other'
  | 'dismissed'
  | 'viewed';

interface QuestH5AdPlacementInfo {
  breakType: 'preroll' | 'start' | 'pause' | 'next' | 'browse' | 'reward';
  breakName?: string;
  breakFormat?: 'interstitial' | 'reward';
  breakStatus: QuestH5BreakStatus;
}

interface QuestH5AdConfigOptions {
  preloadAdBreaks?: 'on' | 'auto';
  sound?: 'on' | 'off';
  onReady?: () => void;
}

interface QuestH5AdBreakOptions {
  type: 'preroll' | 'start' | 'pause' | 'next' | 'browse' | 'reward';
  name?: string;
  beforeAd?: () => void;
  afterAd?: () => void;
  beforeReward?: (showAdFn: () => void) => void;
  adDismissed?: () => void;
  adViewed?: () => void;
  adBreakDone?: (placementInfo: QuestH5AdPlacementInfo) => void;
}

declare global {
  interface Window {
    adsbygoogle?: unknown[];
    adBreak?: (opts: QuestH5AdBreakOptions) => void;
    adConfig?: (opts: QuestH5AdConfigOptions) => void;
  }
}

export const QUEST_REWARDED_AD_STORAGE_KEY = 'snshero_quest_rewarded_ad_log';
export const QUEST_REWARDED_AD_GOLD_AMOUNT = 500;
export const QUEST_REWARDED_AD_CHEST_TIER = 'bronze' as const;
export const QUEST_REWARDED_AD_MAX_DAILY = Number.POSITIVE_INFINITY;
export const QUEST_REWARDED_AD_COOLDOWN_MS = 0;

const H5_AD_ACTIVE_CLASS = 'snshero-h5-ad-active';
const RESCUE_CLOSE_TEST_ID = 'quest-h5-ad-rescue-close';
let h5PreloadInitialized = false;
let activeAdAbortHandler: (() => void) | null = null;
let rescueButtonEl: HTMLButtonElement | null = null;
let rescueEscapeHandler: ((e: KeyboardEvent) => void) | null = null;

export interface QuestRewardedAdQuotaStatus {
  usedToday: number;
  remainingToday: number;
  maxDaily: number;
  cooldownSecondsLeft: number;
  goldPerAd: number;
}

interface RewardedAdLog {
  date: string;
  used: number;
  lastClaimAt: number;
}

function getLocalDateKey(nowMs = Date.now()): string {
  const now = new Date(nowMs);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getQuestRewardedAdQuotaStatus(nowMs = Date.now()): QuestRewardedAdQuotaStatus {
  const today = getLocalDateKey(nowMs);
  try {
    const raw = window.localStorage.getItem(QUEST_REWARDED_AD_STORAGE_KEY);
    if (!raw) {
      return {
        usedToday: 0,
        remainingToday: QUEST_REWARDED_AD_MAX_DAILY,
        maxDaily: QUEST_REWARDED_AD_MAX_DAILY,
        cooldownSecondsLeft: 0,
        goldPerAd: QUEST_REWARDED_AD_GOLD_AMOUNT,
      };
    }
    const parsed = JSON.parse(raw) as Partial<RewardedAdLog>;
    const usedToday = parsed?.date === today && typeof parsed.used === 'number'
      ? Math.max(0, Math.floor(parsed.used))
      : 0;
    return {
      usedToday,
      remainingToday: Number.POSITIVE_INFINITY,
      maxDaily: QUEST_REWARDED_AD_MAX_DAILY,
      cooldownSecondsLeft: 0,
      goldPerAd: QUEST_REWARDED_AD_GOLD_AMOUNT,
    };
  } catch {
    return {
      usedToday: 0,
      remainingToday: Number.POSITIVE_INFINITY,
      maxDaily: QUEST_REWARDED_AD_MAX_DAILY,
      cooldownSecondsLeft: 0,
      goldPerAd: QUEST_REWARDED_AD_GOLD_AMOUNT,
    };
  }
}

export function recordQuestRewardedAdClaim(nowMs = Date.now()): {
  ok: boolean;
  goldAdded: number;
  quota: QuestRewardedAdQuotaStatus;
} {
  const current = getQuestRewardedAdQuotaStatus(nowMs);
  const log: RewardedAdLog = {
    date: getLocalDateKey(nowMs),
    used: current.usedToday + 1,
    lastClaimAt: nowMs,
  };
  try {
    window.localStorage.setItem(QUEST_REWARDED_AD_STORAGE_KEY, JSON.stringify(log));
  } catch {
    // ignore quota errors
  }
  return {
    ok: true,
    goldAdded: QUEST_REWARDED_AD_GOLD_AMOUNT,
    quota: getQuestRewardedAdQuotaStatus(nowMs),
  };
}

function unmountH5AdRescueCloseButton(): void {
  activeAdAbortHandler = null;
  if (rescueButtonEl && rescueButtonEl.parentNode) {
    try {
      rescueButtonEl.parentNode.removeChild(rescueButtonEl);
    } catch {
      // ignore removal errors
    }
  }
  rescueButtonEl = null;
  if (rescueEscapeHandler && typeof window !== 'undefined') {
    window.removeEventListener('keydown', rescueEscapeHandler);
    rescueEscapeHandler = null;
  }
}

export function purgeStuckGoogleFullscreenAdOverlays(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  try {
    document.body?.removeAttribute('aria-hidden');
    document.getElementById('quest-root')?.removeAttribute('aria-hidden');
    document.body?.classList.remove('google-vignette-active');
    document.body?.style.removeProperty('overflow');
    document.body?.style.removeProperty('pointer-events');
    document.body?.style.removeProperty('padding-top');
    document.body?.style.removeProperty('margin-top');
  } catch {
    // ignore DOM cleanup errors
  }

  try {
    if (window.location.hash.includes('google_vignette')) {
      const cleanedHash = window.location.hash.replace(/#?google_vignette/gi, '').replace(/^#\/?/, '').trim();
      const nextUrl = `${window.location.pathname}${window.location.search}${cleanedHash ? `#${cleanedHash}` : ''}`;
      window.history.replaceState(null, '', nextUrl);
    }
  } catch {
    // ignore history errors
  }

  try {
    const bodyChildren = Array.from(document.body?.children || []) as HTMLElement[];
    for (const child of bodyChildren) {
      if (!child || child.id === 'quest-root' || child.dataset?.testid === RESCUE_CLOSE_TEST_ID) continue;
      if (child.closest('#adsense-desktop-left, #adsense-desktop-right, #adsense-mobile-top, .adsense-container')) continue;
      const isGoogleTag =
        child.matches(
          'ins.adsbygoogle, div[id^="aswift_"], iframe[id^="aswift_"], div[id^="google_ads_"], .google-auto-placed, .grippy-host, [data-vignette-loaded]',
        ) ||
        Boolean(
          child.querySelector(
            'ins.adsbygoogle, iframe[id^="aswift_"], iframe[src*="googlesyndication"], iframe[src*="doubleclick"], iframe[src*="safeframe"]',
          ),
        );
      if (!isGoogleTag) {
        const cs = window.getComputedStyle(child);
        const z = Number(cs.zIndex || '0');
        const isHighFixed = cs.position === 'fixed' && Number.isFinite(z) && z >= 10000;
        if (!isHighFixed) continue;
      }
      try {
        child.remove();
      } catch {
        child.style.setProperty('display', 'none', 'important');
        child.style.setProperty('pointer-events', 'none', 'important');
      }
    }
  } catch {
    // ignore child sweep errors
  }
}

function mountH5AdRescueCloseButton(onAbort: () => void): void {
  if (typeof document === 'undefined' || !document.body) return;
  activeAdAbortHandler = onAbort;
  if (rescueButtonEl && rescueButtonEl.isConnected) return;

  const isKo = (document.documentElement?.lang || '').toLowerCase().startsWith('ko');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.dataset.testid = RESCUE_CLOSE_TEST_ID;
  btn.className = 'snshero-h5-rescue-close-btn';
  btn.setAttribute('aria-label', isKo ? '전체 광고 닫고 게임 계속하기' : 'Close full-screen ad and resume game');
  btn.textContent = isKo ? '✕ 광고 닫기' : '✕ Close Ad';

  const triggerAbort = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
    const fn = activeAdAbortHandler;
    if (fn) {
      fn();
    } else {
      setH5AdActive(false);
      purgeStuckGoogleFullscreenAdOverlays();
    }
  };
  btn.addEventListener('click', triggerAbort);
  document.body.appendChild(btn);
  rescueButtonEl = btn;

  if (!rescueEscapeHandler && typeof window !== 'undefined') {
    rescueEscapeHandler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Esc') {
        const fn = activeAdAbortHandler;
        if (fn) fn();
      }
    };
    window.addEventListener('keydown', rescueEscapeHandler);
  }
}

/**
 * Immediately strips unrequested Google Auto-Ad vignettes or stray fullscreen ad overlays
 * whenever gameplay is running outside a user-triggered rewarded ad.
 */
export function dismissUnwantedGameplayVignettes(): void {
  if (typeof document === 'undefined' || !document.body) return;
  if (document.body.classList.contains(H5_AD_ACTIVE_CLASS)) return;
  const hasVignetteState =
    (typeof window !== 'undefined' && window.location.hash.includes('google_vignette')) ||
    document.body.getAttribute('aria-hidden') === 'true' ||
    document.body.classList.contains('google-vignette-active');
  const hasRogueOverlay = Array.from(document.body.children).some((node) => {
    const el = node as HTMLElement;
    if (!el || el.id === 'quest-root' || el.dataset?.testid === RESCUE_CLOSE_TEST_ID) return false;
    return (
      el.matches(
        'ins.adsbygoogle, div[id^="aswift_"], iframe[id^="aswift_"], div[id^="google_ads_"], .google-auto-placed, [data-vignette-loaded]',
      ) ||
      Boolean(
        el.querySelector(
          'iframe[id^="aswift_"], iframe[src*="googlesyndication"], iframe[src*="doubleclick"], iframe[src*="safeframe"]',
        ),
      )
    );
  });
  if (hasVignetteState || hasRogueOverlay) {
    purgeStuckGoogleFullscreenAdOverlays();
  }
}

function setH5AdActive(active: boolean, onAbort?: () => void): void {
  if (typeof document === 'undefined' || !document.body) return;
  document.body.classList.toggle(H5_AD_ACTIVE_CLASS, active);
  if (active && onAbort) {
    mountH5AdRescueCloseButton(onAbort);
  } else if (!active) {
    unmountH5AdRescueCloseButton();
  }
}

function ensureAdPlacementGlobals(): boolean {
  if (typeof window === 'undefined') return false;
  window.adsbygoogle = window.adsbygoogle || [];
  if (typeof window.adConfig !== 'function' || typeof window.adBreak !== 'function') {
    const queuePush = (o: unknown) => {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push(o);
    };
    if (typeof window.adConfig !== 'function') {
      window.adConfig = queuePush as (o: QuestH5AdConfigOptions) => void;
    }
    if (typeof window.adBreak !== 'function') {
      window.adBreak = queuePush as (o: QuestH5AdBreakOptions) => void;
    }
  }
  return true;
}

/**
 * Configures H5 Games Ad Placement API once per session (`preloadAdBreaks: 'on'` may only be set once).
 */
export function initQuestH5GamesAds(soundOn: boolean): void {
  if (!ensureAdPlacementGlobals() || typeof window.adConfig !== 'function') return;
  if (!h5PreloadInitialized) {
    h5PreloadInitialized = true;
    try {
      window.adConfig({
        preloadAdBreaks: 'on',
        sound: soundOn ? 'on' : 'off',
      });
    } catch {
      // ignore script load failure
    }
    return;
  }
  syncQuestH5AdSound(soundOn);
}

/**
 * Synchronizes current /game and /dia mute preference with H5 Ad Placement API sound configuration.
 */
export function syncQuestH5AdSound(soundOn: boolean): void {
  if (typeof window === 'undefined' || typeof window.adConfig !== 'function') return;
  try {
    window.adConfig({ sound: soundOn ? 'on' : 'off' });
  } catch {
    // ignore
  }
}

export interface QuestRewardedGoldCallbacks {
  getAudioManager?: () => QuestAudioManager | null;
  onBeforeRewardPrompt: (showAdFn: () => void, cancelPrompt: () => void) => void;
  onAdShowing?: () => void;
  onRewardGranted: (goldAdded: number, quota: QuestRewardedAdQuotaStatus) => void;
  onDismissed: () => void;
  onUnavailable: (breakStatus: QuestH5BreakStatus | 'adblocker_timeout' | 'quota_limit') => void;
}

/**
 * Initiates a Google AdSense H5 Games rewarded ad request (`type: 'reward'`).
 * Never simulates rewards when the script or Google H5 Games inventory is unavailable.
 */
export function requestQuestRewardedGoldAd(callbacks: QuestRewardedGoldCallbacks): void {
  if (!ensureAdPlacementGlobals() || typeof window.adBreak !== 'function') {
    callbacks.onUnavailable('notReady');
    return;
  }

  let settled = false;
  let rewardGranted = false;
  let audioSuspended = false;

  const restoreAudioIfSuspended = () => {
    if (audioSuspended) {
      audioSuspended = false;
      callbacks.getAudioManager?.()?.resumeAfterAd();
    }
  };

  const tryGrantReward = () => {
    if (rewardGranted) return;
    rewardGranted = true;
    settled = true;
    const result = recordQuestRewardedAdClaim();
    if (result.ok) {
      callbacks.onRewardGranted(result.goldAdded, result.quota);
    } else {
      callbacks.onUnavailable('quota_limit');
    }
  };

  // Recover gracefully if adblocker or unapproved H5 Games domain prevents Google callbacks within 6.5s
  const safetyTimer = window.setTimeout(() => {
    if (settled) return;
    settled = true;
    setH5AdActive(false);
    restoreAudioIfSuspended();
    callbacks.onUnavailable('adblocker_timeout');
  }, 6500);

  const clearSafetyTimer = () => {
    window.clearTimeout(safetyTimer);
  };

  const abortEarlyFromRescue = () => {
    clearSafetyTimer();
    setH5AdActive(false);
    purgeStuckGoogleFullscreenAdOverlays();
    restoreAudioIfSuspended();
    if (settled || rewardGranted) return;
    settled = true;
    callbacks.onDismissed();
  };

  try {
    window.adBreak({
      type: 'reward',
      name: 'supply_gold_recharge',
      beforeAd: () => {
        clearSafetyTimer();
        setH5AdActive(true, abortEarlyFromRescue);
        audioSuspended = true;
        callbacks.getAudioManager?.()?.suspendForAd();
        callbacks.onAdShowing?.();
      },
      afterAd: () => {
        setH5AdActive(false);
        purgeStuckGoogleFullscreenAdOverlays();
        restoreAudioIfSuspended();
      },
      beforeReward: (showAdFn) => {
        clearSafetyTimer();
        if (settled) return;
        const wrappedShow = () => {
          if (settled) return;
          setH5AdActive(true, abortEarlyFromRescue);
          callbacks.onAdShowing?.();
          try {
            showAdFn();
          } catch {
            settled = true;
            setH5AdActive(false);
            purgeStuckGoogleFullscreenAdOverlays();
            restoreAudioIfSuspended();
            callbacks.onUnavailable('error');
          }
        };
        const cancelPrompt = () => {
          if (settled) return;
          settled = true;
          setH5AdActive(false);
          callbacks.onDismissed();
        };
        callbacks.onBeforeRewardPrompt(wrappedShow, cancelPrompt);
      },
      adViewed: () => {
        clearSafetyTimer();
        setH5AdActive(false);
        purgeStuckGoogleFullscreenAdOverlays();
        restoreAudioIfSuspended();
        tryGrantReward();
      },
      adDismissed: () => {
        clearSafetyTimer();
        setH5AdActive(false);
        purgeStuckGoogleFullscreenAdOverlays();
        restoreAudioIfSuspended();
        if (settled || rewardGranted) return;
        settled = true;
        callbacks.onDismissed();
      },
      adBreakDone: (placementInfo) => {
        clearSafetyTimer();
        setH5AdActive(false);
        purgeStuckGoogleFullscreenAdOverlays();
        restoreAudioIfSuspended();
        const status = placementInfo?.breakStatus || 'other';
        if (status === 'viewed') {
          tryGrantReward();
          return;
        }
        if (settled || rewardGranted) return;
        settled = true;
        if (status === 'dismissed' || status === 'ignored') {
          callbacks.onDismissed();
        } else {
          callbacks.onUnavailable(status);
        }
      },
    });
  } catch {
    clearSafetyTimer();
    setH5AdActive(false);
    purgeStuckGoogleFullscreenAdOverlays();
    restoreAudioIfSuspended();
    if (!settled) {
      settled = true;
      callbacks.onUnavailable('error');
    }
  }
}

export interface QuestReviveAdCallbacks {
  getAudioManager?: () => QuestAudioManager | null;
  onAdShowing?: () => void;
  onReviveGranted: () => void;
  onDismissed: () => void;
  onUnavailable: (breakStatus: QuestH5BreakStatus | 'adblocker_timeout') => void;
}

/**
 * Initiates a Google AdSense H5 Games rewarded ad (`type: 'reward'`, name: `'death_revive'`)
 * after the player consents or triggers the 5s death revive auto-play timeout.
 * Automatically calls `showAdFn()` when `beforeReward` fires, and revives only on `adViewed` / `viewed`.
 */
export function requestQuestReviveAd(callbacks: QuestReviveAdCallbacks): void {
  if (!ensureAdPlacementGlobals() || typeof window.adBreak !== 'function') {
    callbacks.onUnavailable('notReady');
    return;
  }

  let settled = false;
  let reviveGranted = false;
  let audioSuspended = false;

  const restoreAudioIfSuspended = () => {
    if (audioSuspended) {
      audioSuspended = false;
      callbacks.getAudioManager?.()?.resumeAfterAd();
    }
  };

  const tryGrantRevive = () => {
    if (reviveGranted) return;
    reviveGranted = true;
    settled = true;
    callbacks.onReviveGranted();
  };

  const safetyTimer = window.setTimeout(() => {
    if (settled) return;
    settled = true;
    setH5AdActive(false);
    restoreAudioIfSuspended();
    callbacks.onUnavailable('adblocker_timeout');
  }, 6000);

  const clearSafetyTimer = () => {
    window.clearTimeout(safetyTimer);
  };

  const abortEarlyFromRescue = () => {
    clearSafetyTimer();
    setH5AdActive(false);
    purgeStuckGoogleFullscreenAdOverlays();
    restoreAudioIfSuspended();
    if (settled || reviveGranted) return;
    settled = true;
    callbacks.onDismissed();
  };

  try {
    window.adBreak({
      type: 'reward',
      name: 'death_revive',
      beforeAd: () => {
        clearSafetyTimer();
        setH5AdActive(true, abortEarlyFromRescue);
        audioSuspended = true;
        callbacks.getAudioManager?.()?.suspendForAd();
        callbacks.onAdShowing?.();
      },
      afterAd: () => {
        setH5AdActive(false);
        purgeStuckGoogleFullscreenAdOverlays();
        restoreAudioIfSuspended();
      },
      beforeReward: (showAdFn) => {
        clearSafetyTimer();
        if (settled) return;
        setH5AdActive(true, abortEarlyFromRescue);
        callbacks.onAdShowing?.();
        try {
          showAdFn();
        } catch {
          settled = true;
          setH5AdActive(false);
          purgeStuckGoogleFullscreenAdOverlays();
          restoreAudioIfSuspended();
          callbacks.onUnavailable('error');
        }
      },
      adViewed: () => {
        clearSafetyTimer();
        setH5AdActive(false);
        purgeStuckGoogleFullscreenAdOverlays();
        restoreAudioIfSuspended();
        tryGrantRevive();
      },
      adDismissed: () => {
        clearSafetyTimer();
        setH5AdActive(false);
        purgeStuckGoogleFullscreenAdOverlays();
        restoreAudioIfSuspended();
        if (settled || reviveGranted) return;
        settled = true;
        callbacks.onDismissed();
      },
      adBreakDone: (placementInfo) => {
        clearSafetyTimer();
        setH5AdActive(false);
        purgeStuckGoogleFullscreenAdOverlays();
        restoreAudioIfSuspended();
        const status = placementInfo?.breakStatus || 'other';
        if (status === 'viewed') {
          tryGrantRevive();
          return;
        }
        if (settled || reviveGranted) return;
        settled = true;
        if (status === 'dismissed' || status === 'ignored') {
          callbacks.onDismissed();
        } else {
          callbacks.onUnavailable(status);
        }
      },
    });
  } catch {
    clearSafetyTimer();
    setH5AdActive(false);
    purgeStuckGoogleFullscreenAdOverlays();
    restoreAudioIfSuspended();
    if (!settled) {
      settled = true;
      callbacks.onUnavailable('error');
    }
  }
}
