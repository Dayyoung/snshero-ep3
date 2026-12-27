export type DiaGraphicsMode = 'original' | 'pixel';

const GRAPHICS_MODE_STORAGE_KEY = 'snshero_graphics_mode_v1';
const PIXEL_PREFIX = '/pixel-assets';
const PIXEL_ASSET_VERSION = '32v2';
const PIXEL_STYLE_ID = 'snshero-pixel-graphics-style';

const TARGET_ASSET_PREFIXES = ['/dia-assets/', '/quest-assets/'];
const IMAGE_EXT_RE = /\.(png|webp|jpe?g)$/i;

let cachedGraphicsMode: DiaGraphicsMode | null = null;
let bridgeInstalled = false;
const listeners = new Set<(mode: DiaGraphicsMode) => void>();

function readInitialGraphicsMode(): DiaGraphicsMode {
  if (typeof window !== 'undefined') {
    try {
      const qs = new URLSearchParams(window.location.search).get('graphics');
      if (qs === 'pixel' || qs === 'original') {
        window.localStorage?.setItem(GRAPHICS_MODE_STORAGE_KEY, qs);
        return qs;
      }
      const raw = window.localStorage?.getItem(GRAPHICS_MODE_STORAGE_KEY);
      if (raw === 'pixel' || raw === 'original') return raw;
    } catch {
      // ignore storage read errors
    }
  }
  return 'original';
}

export function getDiaGraphicsMode(): DiaGraphicsMode {
  if (cachedGraphicsMode === null) {
    cachedGraphicsMode = readInitialGraphicsMode();
  }
  return cachedGraphicsMode;
}

export function isDiaPixelModeEnabled(): boolean {
  return getDiaGraphicsMode() === 'pixel';
}

/**
 * Resolve an asset URL to its pixel-art counterpart under /pixel-assets/... when Pixel mode is active.
 * Non-matching URLs (data:, blob:, external hosts, non-images, already /pixel-assets/) are returned unchanged.
 */
export function resolvePixelAssetUrl(url: string, mode: DiaGraphicsMode = getDiaGraphicsMode()): string {
  if (!url || typeof url !== 'string') return url;
  if (url.startsWith('data:') || url.startsWith('blob:')) return url;

  let origin = '';
  let pathname = url;
  let suffix = '';

  try {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      const parsed = new URL(url);
      if (typeof window !== 'undefined' && parsed.origin !== window.location.origin) {
        return url;
      }
      origin = parsed.origin;
      pathname = parsed.pathname;
      suffix = `${parsed.search}${parsed.hash}`;
    } else {
      const qIdx = url.search(/[?#]/);
      if (qIdx >= 0) {
        pathname = url.slice(0, qIdx);
        suffix = url.slice(qIdx);
      }
    }
  } catch {
    return url;
  }

  if (mode !== 'pixel') {
    return url;
  }

  if (pathname.startsWith(`${PIXEL_PREFIX}/`)) {
    return url;
  }

  const normalized = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const isTarget = TARGET_ASSET_PREFIXES.some((prefix) => normalized.startsWith(prefix));
  if (!isTarget || !IMAGE_EXT_RE.test(normalized)) {
    return url;
  }

  const pixelPath = `${PIXEL_PREFIX}${normalized.replace(IMAGE_EXT_RE, '.png')}`;
  const hashIdx = suffix.indexOf('#');
  const queryPart = hashIdx >= 0 ? suffix.slice(0, hashIdx) : suffix;
  const hashPart = hashIdx >= 0 ? suffix.slice(hashIdx) : '';
  const sep = queryPart.includes('?') ? '&' : '?';
  const versionedQuery = queryPart.includes('pxv=') ? queryPart : `${queryPart}${sep}pxv=${PIXEL_ASSET_VERSION}`;
  return `${origin}${pixelPath}${versionedQuery}${hashPart}`;
}

function syncDocumentGraphicsAttribute(mode: DiaGraphicsMode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.graphicsMode = mode;

  if (!document.getElementById(PIXEL_STYLE_ID)) {
    const style = document.createElement('style');
    style.id = PIXEL_STYLE_ID;
    style.textContent = `
html[data-graphics-mode="pixel"] img,
html[data-graphics-mode="pixel"] canvas {
  image-rendering: -moz-crisp-edges;
  image-rendering: crisp-edges;
  image-rendering: pixelated;
}
`;
    (document.head || document.documentElement).appendChild(style);
  }
}

export function setDiaGraphicsMode(
  mode: DiaGraphicsMode,
  options: { reload?: boolean } = { reload: true },
): void {
  const next: DiaGraphicsMode = mode === 'pixel' ? 'pixel' : 'original';
  const changed = getDiaGraphicsMode() !== next;
  cachedGraphicsMode = next;

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(GRAPHICS_MODE_STORAGE_KEY, next);
    } catch {
      // ignore storage write errors
    }
  }

  syncDocumentGraphicsAttribute(next);

  // Immediately refresh existing DOM <img> elements that track their original src
  if (typeof document !== 'undefined') {
    document.querySelectorAll<HTMLImageElement>('img[data-orig-src]').forEach((img) => {
      const orig = img.dataset.origSrc;
      if (!orig) return;
      delete img.dataset.pixelFallback;
      img.src = orig;
    });
  }

  for (const fn of listeners) {
    fn(next);
  }

  if (changed && options.reload !== false && typeof window !== 'undefined') {
    window.setTimeout(() => {
      window.location.reload();
    }, 60);
  }
}

export function subscribeDiaGraphicsMode(listener: (mode: DiaGraphicsMode) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Install a lightweight global bridge so that in Pixel mode:
 * 1. All <img> / new Image() loads targeting /dia-assets/ or /quest-assets/ automatically load /pixel-assets/...png
 *    with transparent fallback to the original URL if any pixel asset is missing (404).
 * 2. All fetch() calls for target image assets (used by createImageBitmap sprite sheet loaders) transparently
 *    load /pixel-assets/...png with automatic fallback to original.
 * 3. Canvas 2D drawImage enforces imageSmoothingEnabled = false for crisp pixel art rendering.
 */
export function installDiaPixelGraphicsBridge(): void {
  if (typeof window === 'undefined') return;
  const currentMode = getDiaGraphicsMode();
  syncDocumentGraphicsAttribute(currentMode);

  if (bridgeInstalled) return;
  bridgeInstalled = true;

  // 1. HTMLImageElement.prototype.src interceptor + safe 404 fallback
  const imgProto = window.HTMLImageElement?.prototype;
  const srcDesc = imgProto ? Object.getOwnPropertyDescriptor(imgProto, 'src') : undefined;

  if (imgProto && srcDesc && srcDesc.set && srcDesc.get) {
    const origSet = srcDesc.set;
    const origGet = srcDesc.get;
    const origSetAttribute = imgProto.setAttribute;

    const attachFallbackListener = (img: HTMLImageElement) => {
      if ((img as any).__diaPixelErrBound) return;
      (img as any).__diaPixelErrBound = true;
      img.addEventListener(
        'error',
        () => {
          const orig = img.dataset?.origSrc;
          if (!orig || img.dataset.pixelFallback === '1') return;
          const current = origGet.call(img);
          if (current && current.includes(`${PIXEL_PREFIX}/`)) {
            img.dataset.pixelFallback = '1';
            origSet.call(img, orig);
          }
        },
        true,
      );
    };

    Object.defineProperty(imgProto, 'src', {
      configurable: true,
      enumerable: true,
      get() {
        return origGet.call(this);
      },
      set(value: string) {
        const strVal = typeof value === 'string' ? value : String(value ?? '');
        if (!strVal.includes(`${PIXEL_PREFIX}/`)) {
          if (this.dataset) {
            this.dataset.origSrc = strVal;
            delete this.dataset.pixelFallback;
          }
        }
        const resolved = isDiaPixelModeEnabled() ? resolvePixelAssetUrl(strVal, 'pixel') : strVal;
        if (resolved !== strVal) {
          attachFallbackListener(this);
        }
        origSet.call(this, resolved);
      },
    });

    imgProto.setAttribute = function patchedSetAttribute(name: string, value: string): void {
      if (name.toLowerCase() === 'src') {
        const strVal = typeof value === 'string' ? value : String(value ?? '');
        if (!strVal.includes(`${PIXEL_PREFIX}/`) && this.dataset) {
          this.dataset.origSrc = strVal;
          delete this.dataset.pixelFallback;
        }
        const resolved = isDiaPixelModeEnabled() ? resolvePixelAssetUrl(strVal, 'pixel') : strVal;
        if (resolved !== strVal) {
          attachFallbackListener(this);
        }
        origSetAttribute.call(this, name, resolved);
        return;
      }
      origSetAttribute.call(this, name, value);
    };
  }

  // 2. window.fetch interceptor for createImageBitmap sprite sheet loaders
  if (typeof window.fetch === 'function') {
    const origFetch = window.fetch.bind(window);
    window.fetch = async function patchedFetch(
      input: RequestInfo | URL,
      init?: RequestInit,
    ): Promise<Response> {
      if (!isDiaPixelModeEnabled()) {
        return origFetch(input, init);
      }
      const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const resolved = resolvePixelAssetUrl(rawUrl, 'pixel');
      if (resolved === rawUrl) {
        return origFetch(input, init);
      }
      try {
        const pixelRes = await origFetch(resolved, init);
        if (pixelRes.ok) {
          return pixelRes;
        }
      } catch {
        // fall through to original asset
      }
      return origFetch(input, init);
    };
  }

  // 3. Canvas 2D drawImage: enforce crisp nearest-neighbor scaling in Pixel mode
  const ctxProto = window.CanvasRenderingContext2D?.prototype;
  if (ctxProto && typeof ctxProto.drawImage === 'function') {
    const origDrawImage = ctxProto.drawImage;
    ctxProto.drawImage = function patchedDrawImage(...args: any[]): void {
      if (isDiaPixelModeEnabled() && this.imageSmoothingEnabled) {
        this.imageSmoothingEnabled = false;
      }
      return (origDrawImage as any).apply(this, args);
    };
  }
}
