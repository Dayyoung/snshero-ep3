/**
 * W3C Web Push Standard (RFC 8292) VAPID Public Configuration.
 * Only the public key is bundled into client builds; private key lives strictly in `.env` / server scripts.
 */

export const VAPID_PUBLIC_KEY = (
  import.meta.env?.VITE_VAPID_PUBLIC_KEY ||
  'BOLx_CMtokwucPE_me2JCzDdn07T_AQlBYOibweklIjI46ceCtobzPaVpWjJx8vZo_MrnxXeA5at5Yc72shEdZ0'
).trim();

/**
 * Convert a URL-safe base64 VAPID public key into a Uint8Array for PushManager.subscribe().
 */
export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = typeof window !== 'undefined' ? window.atob(base64) : Buffer.from(base64, 'base64').toString('binary');
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
