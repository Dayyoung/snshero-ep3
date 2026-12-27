/**
 * SNSHero Revolution - Service Worker (Media Cache Only)
 * 이미지 및 사운드 에셋만 영구 캐싱하고,
 * HTML, JS 번들, CSS, JSON, API 등 모든 코드/데이터는 실시간 네트워크에서 즉시 받아옵니다.
 */

const MEDIA_CACHE_NAME = 'snshero-media-v52-20261228-r32-harbor-ice-wind-floors-inv-shop-polish';
const STATIC_ASSET_CACHE_NAME = 'snshero-assets-v52-20261228-r32-harbor-ice-wind-floors-inv-shop-polish';

// 정적 이미지 및 불변 데이터 에셋 (iOS Safari AVPlayer의 HTTP 206 Range 오디오 스트림 충돌 원천 차단!)
const MEDIA_EXT_REGEX = /\.(png|jpg|jpeg|webp|gif|svg|ico|avif)(\?.*)?$/i;
const HASHED_ASSET_REGEX = /^\/assets\/[^/]+\.(js|css)(\?.*)?$/i;
const QUEST_JSON_REGEX = /^\/quest-assets\/.*\.json(\?.*)?$/i;

function isValidCacheResponse(res, allowedTypes = []) {
  if (!res || res.status !== 200) return false;
  if (res.type !== 'basic' && res.type !== 'cors') return false;
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('text/html')) return false;
  if (allowedTypes.length > 0) {
    return allowedTypes.some((t) => ct.includes(t));
  }
  return true;
}

function isValidMediaResponse(res) {
  return isValidCacheResponse(res);
}

self.addEventListener('install', (event) => {
  // 새 서비스 워커 즉시 활성화
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          // 구버전 캐시 정리 (현재 MEDIA + STATIC_ASSET 캐시만 유지)
          if (key !== MEDIA_CACHE_NAME && key !== STATIC_ASSET_CACHE_NAME) {
            console.log('[SW] Deleting stale cache:', key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;

  // GET 요청만 처리하고, 네비게이션·Range 부분 요청·오디오/비디오 스트림은 브라우저 표준 스택으로 직접 통과
  if (
    request.method !== 'GET' ||
    request.mode === 'navigate' ||
    request.headers.has('range') ||
    request.destination === 'audio' ||
    request.destination === 'video'
  ) {
    return;
  }

  const url = new URL(request.url);

  // 외부 도메인(Google Analytics, GTM, AdSense 등) 요청은 서비스 워커가 절대 가로채지 않고 브라우저 직접 통과
  if (url.origin !== self.location.origin) {
    return;
  }

  // 1. Vite 콘텐츠 해시 불변 번들(/assets/*.js, /assets/*.css): Cache-First 전략
  // HTML 네비게이션이 최신 해시 URL을 가리키므로 재방문/새로고침 시 GitHub Pages 재요청 차단
  if (HASHED_ASSET_REGEX.test(url.pathname)) {
    event.respondWith(
      caches.open(STATIC_ASSET_CACHE_NAME).then((cache) =>
        cache.match(request).then((cachedResponse) => {
          if (isValidCacheResponse(cachedResponse)) {
            return cachedResponse;
          }
          return fetch(request).then((networkResponse) => {
            if (isValidCacheResponse(networkResponse)) {
              cache.put(request, networkResponse.clone()).catch(() => {});
            }
            return networkResponse;
          });
        })
      )
    );
    return;
  }

  // 2. 정적 게임 데이터 JSON(/quest-assets/**/*.json): Network-First 전략 (맵/데이터 리모델링 즉시 반영, 오프라인 시 캐시 폴백)
  if (QUEST_JSON_REGEX.test(url.pathname)) {
    event.respondWith(
      caches.open(MEDIA_CACHE_NAME).then((cache) =>
        fetch(request)
          .then((networkResponse) => {
            if (isValidCacheResponse(networkResponse)) {
              cache.put(request, networkResponse.clone()).catch(() => {});
            }
            return networkResponse;
          })
          .catch(() => cache.match(request))
      )
    );
    return;
  }

  // 2.5. 스킬 VFX 스프라이트(/dia-assets/skill-vfx/), UI-VFX(/dia-assets/ui-vfx/), 보스 초상화(/quest-assets/portraits/) 및 픽셀 에셋(/pixel-assets/): Stale-While-Revalidate 전략
  if (
    url.pathname.startsWith('/dia-assets/skill-vfx/') ||
    url.pathname.startsWith('/dia-assets/ui-vfx/') ||
    url.pathname.startsWith('/quest-assets/portraits/') ||
    url.pathname.startsWith('/pixel-assets/')
  ) {
    event.respondWith(
      caches.open(MEDIA_CACHE_NAME).then((cache) =>
        cache.match(request).then((cachedResponse) => {
          const networkPromise = fetch(request)
            .then((networkResponse) => {
              if (isValidMediaResponse(networkResponse)) {
                cache.put(request, networkResponse.clone()).catch(() => {});
              }
              return networkResponse;
            })
            .catch(() => cachedResponse || new Response(null, { status: 404 }));
          return isValidMediaResponse(cachedResponse) ? cachedResponse : networkPromise;
        })
      )
    );
    return;
  }

  // 3. 정적 이미지·캐릭터·브랜드·아이콘 파일 일괄: Cache-First 전략 (캐시 버전 갱신 시 자동 최신화, 반복 요청 429 방어)
  if (
    MEDIA_EXT_REGEX.test(url.pathname) ||
    MEDIA_EXT_REGEX.test(url.href) ||
    url.pathname === '/favicon.png' ||
    url.pathname === '/icon.png'
  ) {
    event.respondWith(
      caches.open(MEDIA_CACHE_NAME).then((cache) =>
        cache.match(request).then((cachedResponse) => {
          if (isValidMediaResponse(cachedResponse)) {
            return cachedResponse;
          }
          return fetch(request)
            .then((networkResponse) => {
              if (isValidMediaResponse(networkResponse)) {
                cache.put(request, networkResponse.clone()).catch(() => {});
              }
              return networkResponse;
            })
            .catch(() => {
              return new Response(null, { status: 404 });
            });
        })
      )
    );
    return;
  }

  // 2. 그 외 모든 리소스 (HTML, JS, CSS, JSON, API, WebSocket 등):
  // 서비스 워커가 인터셉트하지 않고 브라우저 표준 네트워크 스택으로 즉시 전달 (Pass-through)
  // fetch(request, { cache: 'no-store' })로 인한 navigation TypeError 및 503 반환 원천 차단
  return;
});

// ─── Web Push Notification Handlers ────────────────────────────────
self.addEventListener('push', (event) => {
  let data = {
    title: 'SNS히어로 (SNSHero)',
    body: '새로운 랭킹 대전 및 이벤트 소식이 도착했습니다!',
    icon: '/hs-assets/brand/pwa-icon-192.png',
    badge: '/hs-assets/brand/pwa-icon-192.png',
    data: { url: '/' }
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      data = { ...data, ...parsed };
    } catch {
      data.body = event.data.text();
    }
  }

  // iOS(WebKit Safari PWA)는 actions 및 vibrate를 지원하지 않으며 포함 시 TypeError가 발생하여 알림이 취소됩니다.
  const isIOS = typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent || '') || 
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

  const origin = self.location ? self.location.origin : '';
  const iconUrl = (data.icon && data.icon.startsWith('http')) ? data.icon : (origin + (data.icon || '/hs-assets/brand/pwa-icon-192.png'));
  const badgeUrl = (data.badge && data.badge.startsWith('http')) ? data.badge : (origin + (data.badge || '/hs-assets/brand/pwa-icon-192.png'));

  const options = {
    body: data.body || '',
    icon: iconUrl,
    badge: badgeUrl,
    data: data.data || { url: '/' },
    tag: data.tag || ('snshero-' + Date.now()),
  };

  // Android/데스크톱에서만 actions, vibrate 확장
  if (!isIOS) {
    options.vibrate = [100, 50, 100];
    options.actions = [
      { action: 'open', title: '게임 접속하기' }
    ];
  }

  event.waitUntil(
    (async () => {
      try {
        await self.registration.showNotification(data.title || 'SNS히어로', options);
      } catch (err) {
        // iOS WebKit TypeError 방어: 미지원 필드 전면 제거 후 최소 옵션으로 강제 표시
        try {
          await self.registration.showNotification(data.title || 'SNS히어로', {
            body: data.body || '',
            data: data.data || { url: '/' },
          });
        } catch (fallbackErr) {
          console.error('[SW] Notification fallback error:', fallbackErr);
        }
      }
    })()
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) ? event.notification.data.url : '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url && client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
