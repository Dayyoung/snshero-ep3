import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms?: string[];
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __SNSHERO_DEFERRED_PWA_PROMPT__?: BeforeInstallPromptEvent | null;
  }
}

export type PwaPlatform = 'ios' | 'android' | 'desktop';
export type PwaInstallOutcome = 'accepted' | 'dismissed' | 'unavailable';

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let initialized = false;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // ignore listener errors
    }
  });
}

function absorbWindowPrompt(): void {
  if (typeof window === 'undefined') return;
  if (window.__SNSHERO_DEFERRED_PWA_PROMPT__ && !deferredPrompt) {
    deferredPrompt = window.__SNSHERO_DEFERRED_PWA_PROMPT__;
  }
}

export function initPwaInstall(): void {
  if (typeof window === 'undefined') return;
  absorbWindowPrompt();
  if (initialized) return;
  initialized = true;

  window.addEventListener('beforeinstallprompt', (event: Event) => {
    event.preventDefault();
    const promptEvent = event as BeforeInstallPromptEvent;
    deferredPrompt = promptEvent;
    window.__SNSHERO_DEFERRED_PWA_PROMPT__ = promptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    window.__SNSHERO_DEFERRED_PWA_PROMPT__ = null;
    notifyListeners();
  });

  const displayModes = ['(display-mode: standalone)', '(display-mode: fullscreen)'];
  displayModes.forEach((query) => {
    const mql = window.matchMedia?.(query);
    if (!mql) return;
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', notifyListeners);
    } else if (typeof mql.addListener === 'function') {
      mql.addListener(notifyListeners);
    }
  });
}

export function subscribePwaInstall(listener: () => void): () => void {
  initPwaInstall();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    Boolean(window.matchMedia?.('(display-mode: standalone)').matches) ||
    Boolean(window.matchMedia?.('(display-mode: fullscreen)').matches) ||
    Boolean(nav.standalone)
  );
}

export function getPwaPlatform(): PwaPlatform {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIos) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

export function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /KAKAOTALK|Instagram|NAVER|FBAN|FBAV|Line\//i.test(ua);
}

export function canPromptNativePwaInstall(): boolean {
  initPwaInstall();
  return Boolean(deferredPrompt) && !isStandalonePwa();
}

export async function triggerPwaInstall(): Promise<PwaInstallOutcome> {
  initPwaInstall();
  if (!deferredPrompt || isStandalonePwa()) {
    return 'unavailable';
  }
  const promptEvt = deferredPrompt;
  deferredPrompt = null;
  if (typeof window !== 'undefined') {
    window.__SNSHERO_DEFERRED_PWA_PROMPT__ = null;
  }
  notifyListeners();

  try {
    await promptEvt.prompt();
    const choice = await promptEvt.userChoice;
    notifyListeners();
    return choice.outcome === 'accepted' ? 'accepted' : 'dismissed';
  } catch {
    notifyListeners();
    return 'unavailable';
  }
}

export function usePwaInstall() {
  const [, setVersion] = useState(0);

  useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    const unsub = subscribePwaInstall(bump);
    bump();
    return unsub;
  }, []);

  const install = useCallback(async () => {
    return triggerPwaInstall();
  }, []);

  return {
    isInstalled: isStandalonePwa(),
    canNativePrompt: canPromptNativePwaInstall(),
    platform: getPwaPlatform(),
    inAppBrowser: isInAppBrowser(),
    install,
  };
}
