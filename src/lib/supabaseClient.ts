// ============================================================================
// SNSHero Supabase REST / RPC / Storage Client
// - Explicit 4s-5s AbortController timeouts
// - Circuit Breaker (CLOSED / OPEN / HALF_OPEN) for outage / 402 / 413 / 429 / 507 / 5xx / 404 / DNS errors
// - LocalStorage sync queue & automatic recovery flush
// - Client-side image compression + DataURL fallback on upload failure
// ============================================================================

export const SUPABASE_URL = (
  import.meta.env?.VITE_SUPABASE_URL || 'https://wejvbrmytnaplxweapag.supabase.co'
).replace(/\/+$/, '');

export const SUPABASE_ANON_KEY =
  import.meta.env?.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndlanZicm15dG5hcGx4d2VhcGFnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYwOTU4NTgsImV4cCI6MjA5MTY3MTg1OH0.MfH4zv2OBSapx2Uo-2ZG9Awmjo-wCW3g7WNl8QWr7Q0';

export const COMMUNITY_IMAGES_BUCKET = 'community-images';
export const SUPABASE_STATUS_EVENT = 'snshero-supabase-status';
const SYNC_QUEUE_STORAGE_KEY = 'hero_hs_supabase_sync_queue_v1';

export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface SupabaseCircuitStatus {
  state: CircuitState;
  isOfflineFallback: boolean;
  failureCount: number;
  lastError: string | null;
  lastFailureStatus: number | null;
  lastSuccessAt: number | null;
  nextRetryAt: number | null;
  pendingQueueCount: number;
}

export interface SupabaseResult<T> {
  ok: boolean;
  data: T | null;
  status: number;
  error: string | null;
  fromFallback: boolean;
}

export type SyncQueueItem =
  | { id: string; kind: 'game_save'; payload: Record<string, unknown>; createdAt: number }
  | { id: string; kind: 'ranking'; payload: Record<string, unknown>; createdAt: number }
  | { id: string; kind: 'guild_create'; payload: Record<string, unknown>; createdAt: number }
  | { id: string; kind: 'guild_join'; payload: Record<string, unknown>; createdAt: number }
  | { id: string; kind: 'guild_leave'; payload: { guild_id: string; peer_id: string }; createdAt: number }
  | { id: string; kind: 'guild_message'; payload: Record<string, unknown>; createdAt: number }
  | { id: string; kind: 'community_post'; payload: Record<string, unknown>; localId?: string; createdAt: number }
  | { id: string; kind: 'community_comment'; payload: Record<string, unknown>; localId?: string; createdAt: number };

const DEFAULT_TIMEOUT_MS = 4000;
const UPLOAD_TIMEOUT_MS = 5000;
const BASE_COOLDOWN_MS = 60_000;
const MAX_COOLDOWN_MS = 300_000;

let circuitState: CircuitState = 'CLOSED';
let consecutiveFailures = 0;
let openCooldownMs = BASE_COOLDOWN_MS;
let nextRetryAt: number | null = null;
let lastError: string | null = null;
let lastFailureStatus: number | null = null;
let lastSuccessAt: number | null = null;
let listenersBound = false;
let flushingPromise: Promise<number> | null = null;

function isNavigatorOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function readQueue(): SyncQueueItem[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SYNC_QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeQueue(items: SyncQueueItem[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const trimmed = items.slice(-120);
    localStorage.setItem(SYNC_QUEUE_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore quota error
  }
}

export function getSupabaseCircuitStatus(): SupabaseCircuitStatus {
  const queueCount = readQueue().length;
  const offline = isNavigatorOffline();
  const effectiveOpen = offline || (circuitState === 'OPEN' && nextRetryAt !== null && Date.now() < nextRetryAt);
  return {
    state: offline ? 'OPEN' : circuitState,
    isOfflineFallback: effectiveOpen,
    failureCount: consecutiveFailures,
    lastError,
    lastFailureStatus,
    lastSuccessAt,
    nextRetryAt,
    pendingQueueCount: queueCount,
  };
}

function emitStatusChange(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(SUPABASE_STATUS_EVENT, { detail: getSupabaseCircuitStatus() }));
  } catch {
    // Ignore
  }
}

function ensureNetworkListeners(): void {
  if (listenersBound || typeof window === 'undefined') return;
  listenersBound = true;
  window.addEventListener('online', () => {
    if (circuitState === 'OPEN') {
      circuitState = 'HALF_OPEN';
      nextRetryAt = null;
      emitStatusChange();
    }
    void flushSupabaseSyncQueue();
  });
  window.addEventListener('offline', () => {
    emitStatusChange();
  });
}

function isFatalOutageStatus(status: number): boolean {
  return (
    status === 402 ||
    status === 404 ||
    status === 413 ||
    status === 429 ||
    status === 507 ||
    (status >= 500 && status <= 599)
  );
}

function recordSuccess(): void {
  const prevState = circuitState;
  circuitState = 'CLOSED';
  consecutiveFailures = 0;
  openCooldownMs = BASE_COOLDOWN_MS;
  nextRetryAt = null;
  lastError = null;
  lastFailureStatus = null;
  lastSuccessAt = Date.now();
  if (prevState !== 'CLOSED') {
    emitStatusChange();
    void flushSupabaseSyncQueue();
  }
}

function recordFailure(status: number, message: string, fatal: boolean): void {
  consecutiveFailures += 1;
  lastError = message;
  lastFailureStatus = status || null;
  if (fatal || consecutiveFailures >= 2 || circuitState === 'HALF_OPEN') {
    if (circuitState === 'OPEN' || circuitState === 'HALF_OPEN') {
      openCooldownMs = Math.min(MAX_COOLDOWN_MS, openCooldownMs * 2);
    } else {
      openCooldownMs = BASE_COOLDOWN_MS;
    }
    circuitState = 'OPEN';
    nextRetryAt = Date.now() + openCooldownMs;
  }
  emitStatusChange();
}

export function resetSupabaseCircuitForTest(): void {
  circuitState = 'CLOSED';
  consecutiveFailures = 0;
  openCooldownMs = BASE_COOLDOWN_MS;
  nextRetryAt = null;
  lastError = null;
  lastFailureStatus = null;
  emitStatusChange();
}

function canAttemptNetworkRequest(): boolean {
  ensureNetworkListeners();
  if (isNavigatorOffline()) {
    return false;
  }
  if (circuitState === 'OPEN') {
    if (nextRetryAt !== null && Date.now() >= nextRetryAt) {
      circuitState = 'HALF_OPEN';
      emitStatusChange();
      return true;
    }
    return false;
  }
  return true;
}

function buildAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    ...extra,
  };
}

export async function supabaseFetch<T = unknown>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    headers?: Record<string, string>;
    body?: BodyInit | null;
    timeoutMs?: number;
    parseAs?: 'json' | 'text' | 'void';
  } = {},
): Promise<SupabaseResult<T>> {
  if (!canAttemptNetworkRequest()) {
    return {
      ok: false,
      data: null,
      status: 0,
      error: isNavigatorOffline() ? 'Browser offline' : 'Circuit breaker OPEN',
      fromFallback: true,
    };
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const url = path.startsWith('http') ? path : `${SUPABASE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
    const resp = await fetch(url, {
      method: options.method || 'GET',
      headers: buildAuthHeaders(options.headers),
      body: options.body ?? undefined,
      signal: controller.signal,
    });

    if (!resp.ok) {
      let errText = `HTTP ${resp.status}`;
      try {
        const bodyText = await resp.text();
        if (bodyText) {
          errText = bodyText.slice(0, 260);
        }
      } catch {
        // Ignore read failure
      }
      if (isFatalOutageStatus(resp.status)) {
        recordFailure(resp.status, errText, true);
      } else if (resp.status >= 400 && resp.status < 500) {
        // Client validation/conflict errors (400, 406, 409) shouldn't trip outage circuit
      } else {
        recordFailure(resp.status, errText, false);
      }
      return {
        ok: false,
        data: null,
        status: resp.status,
        error: errText,
        fromFallback: isFatalOutageStatus(resp.status),
      };
    }

    let parsed: T | null = null;
    if (options.parseAs === 'void' || resp.status === 204) {
      parsed = null;
    } else if (options.parseAs === 'text') {
      parsed = (await resp.text()) as unknown as T;
    } else {
      const text = await resp.text();
      parsed = text ? (JSON.parse(text) as T) : null;
    }

    recordSuccess();
    return {
      ok: true,
      data: parsed,
      status: resp.status,
      error: null,
      fromFallback: false,
    };
  } catch (err: unknown) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    const msg = isAbort
      ? `Request timeout (${timeoutMs}ms)`
      : err instanceof Error
        ? err.message
        : 'Network/DNS error';
    recordFailure(0, msg, true);
    return {
      ok: false,
      data: null,
      status: 0,
      error: msg,
      fromFallback: true,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function supabaseRestGet<T = unknown>(
  tableAndQuery: string,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<SupabaseResult<T>> {
  return supabaseFetch<T>(`/rest/v1/${tableAndQuery}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    timeoutMs,
  });
}

export async function supabaseRestPost<T = unknown>(
  tableAndQuery: string,
  payload: unknown,
  options: {
    prefer?: string;
    timeoutMs?: number;
  } = {},
): Promise<SupabaseResult<T>> {
  return supabaseFetch<T>(`/rest/v1/${tableAndQuery}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Prefer: options.prefer || 'return=representation',
    },
    body: JSON.stringify(payload),
    timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  });
}

export async function supabaseRestPatch<T = unknown>(
  tableAndQuery: string,
  payload: unknown,
  options: {
    prefer?: string;
    timeoutMs?: number;
  } = {},
): Promise<SupabaseResult<T>> {
  return supabaseFetch<T>(`/rest/v1/${tableAndQuery}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Prefer: options.prefer || 'return=minimal',
    },
    body: JSON.stringify(payload),
    timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  });
}

export async function supabaseRestDelete(
  tableAndQuery: string,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<SupabaseResult<null>> {
  return supabaseFetch<null>(`/rest/v1/${tableAndQuery}`, {
    method: 'DELETE',
    headers: { Prefer: 'return=minimal' },
    parseAs: 'void',
    timeoutMs,
  });
}

export async function supabaseRpc<T = unknown>(
  fnName: string,
  params: Record<string, unknown>,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<SupabaseResult<T>> {
  return supabaseFetch<T>(`/rest/v1/rpc/${fnName}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(params),
    timeoutMs,
  });
}

// ============================================================================
// Sync Queue Management
// ============================================================================

export type DistributeOmit<T, K extends keyof any> = T extends any ? Omit<T, K> : never;

export function enqueueSupabaseSync(item: DistributeOmit<SyncQueueItem, 'createdAt'>): void {
  const current = readQueue();
  const entry = { ...item, createdAt: Date.now() } as SyncQueueItem;

  // Deduplicate singleton state syncs (game_save, ranking)
  let next = current;
  if (entry.kind === 'game_save' || entry.kind === 'ranking') {
    const peerId = String((entry.payload as Record<string, unknown>).peer_id || '');
    next = current.filter(
      (q) => !(q.kind === entry.kind && String((q.payload as Record<string, unknown>).peer_id || '') === peerId),
    );
  } else if (entry.kind === 'guild_join' || entry.kind === 'guild_leave') {
    const peerId = String((entry.payload as Record<string, unknown>).peer_id || '');
    next = current.filter(
      (q) =>
        !(
          (q.kind === 'guild_join' || q.kind === 'guild_leave') &&
          String((q.payload as Record<string, unknown>).peer_id || '') === peerId
        ),
    );
  } else if (current.some((q) => q.id === entry.id)) {
    next = current.filter((q) => q.id !== entry.id);
  }

  next.push(entry);
  writeQueue(next);
  emitStatusChange();
}

export async function flushSupabaseSyncQueue(): Promise<number> {
  if (flushingPromise) return flushingPromise;
  const items = readQueue();
  if (items.length === 0 || isNavigatorOffline()) return 0;

  flushingPromise = (async () => {
    // Quick probe if circuit was OPEN
    if (circuitState === 'OPEN') {
      if (nextRetryAt !== null && Date.now() < nextRetryAt) return 0;
      circuitState = 'HALF_OPEN';
    }

    let flushed = 0;
    const remaining: SyncQueueItem[] = [];
    let abortedMidway = false;

    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (abortedMidway) {
        remaining.push(item);
        continue;
      }

      let ok = false;
      try {
        if (item.kind === 'game_save') {
          const res = await supabaseRestPost('game_saves?on_conflict=peer_id', item.payload, {
            prefer: 'resolution=merge-duplicates,return=minimal',
          });
          ok = res.ok;
        } else if (item.kind === 'ranking') {
          const res = await supabaseRestPost('rankings?on_conflict=peer_id', item.payload, {
            prefer: 'resolution=merge-duplicates,return=minimal',
          });
          ok = res.ok;
        } else if (item.kind === 'guild_create') {
          const res = await supabaseRestPost('guilds?on_conflict=id', item.payload, {
            prefer: 'resolution=merge-duplicates,return=minimal',
          });
          ok = res.ok;
        } else if (item.kind === 'guild_join') {
          const res = await supabaseRestPost('guild_members?on_conflict=guild_id,peer_id', item.payload, {
            prefer: 'resolution=merge-duplicates,return=minimal',
          });
          ok = res.ok;
        } else if (item.kind === 'guild_leave') {
          const res = await supabaseRestDelete(
            `guild_members?guild_id=eq.${encodeURIComponent(item.payload.guild_id)}&peer_id=eq.${encodeURIComponent(item.payload.peer_id)}`,
          );
          ok = res.ok;
        } else if (item.kind === 'guild_message') {
          const res = await supabaseRestPost('guild_messages?on_conflict=id', item.payload, {
            prefer: 'resolution=ignore-duplicates,return=minimal',
          });
          ok = res.ok;
        } else if (item.kind === 'community_post') {
          const res = await supabaseRestPost(
            'community_posts?select=id,slug',
            item.payload,
            { prefer: 'return=representation' },
          );
          ok = res.ok;
        } else if (item.kind === 'community_comment') {
          const res = await supabaseRestPost(
            'community_comments?select=id',
            item.payload,
            { prefer: 'return=representation' },
          );
          ok = res.ok;
        }
      } catch {
        ok = false;
      }

      if (ok) {
        flushed += 1;
      } else {
        remaining.push(item);
        if ((circuitState as CircuitState) === 'OPEN') {
          abortedMidway = true;
        }
      }
    }

    writeQueue(remaining);
    emitStatusChange();
    return flushed;
  })();

  try {
    return await flushingPromise;
  } finally {
    flushingPromise = null;
  }
}

export async function probeSupabaseHealth(): Promise<boolean> {
  if (isNavigatorOffline()) return false;
  if (circuitState === 'OPEN') {
    circuitState = 'HALF_OPEN';
  }
  const res = await supabaseRestGet('guilds?select=id&limit=1', 3500);
  return res.ok;
}

// ============================================================================
// Image Compression + Storage Upload (with DataURL Local Fallback)
// ============================================================================

async function fileToImageElement(file: Blob): Promise<HTMLImageElement> {
  const objectUrl = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = (e) => {
      URL.revokeObjectURL(objectUrl);
      reject(e);
    };
    img.src = objectUrl;
  });
}

async function compressImageBlob(
  file: Blob,
  maxDimension: number,
  quality: number,
): Promise<{ blob: Blob; dataUrl: string; ext: string; mime: string }> {
  if (typeof document === 'undefined') {
    const buf = await file.arrayBuffer();
    return {
      blob: file,
      dataUrl: `data:${file.type || 'image/jpeg'};base64,${btoa(String.fromCharCode(...new Uint8Array(buf)))}`,
      ext: 'jpg',
      mime: file.type || 'image/jpeg',
    };
  }

  const img = await fileToImageElement(file);
  let width = img.naturalWidth || img.width || 800;
  let height = img.naturalHeight || img.height || 600;
  if (width > maxDimension || height > maxDimension) {
    const ratio = Math.min(maxDimension / width, maxDimension / height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }
  ctx.drawImage(img, 0, 0, width, height);

  let mime = 'image/webp';
  let ext = 'webp';
  let dataUrl = canvas.toDataURL(mime, quality);
  if (!dataUrl.startsWith('data:image/webp')) {
    mime = 'image/jpeg';
    ext = 'jpg';
    dataUrl = canvas.toDataURL(mime, quality);
  }

  const blob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Canvas toBlob failed'))),
      mime,
      quality,
    );
  });

  return { blob, dataUrl, ext, mime };
}

export async function uploadCommunityImage(file: File | Blob): Promise<{
  url: string;
  isLocalFallback: boolean;
}> {
  let compressed = await compressImageBlob(file, 1280, 0.82);

  if (canAttemptNetworkRequest()) {
    const objectName = `posts/${Date.now()}_${Math.random().toString(36).slice(2, 9)}.${compressed.ext}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);

    try {
      const uploadUrl = `${SUPABASE_URL}/storage/v1/object/${COMMUNITY_IMAGES_BUCKET}/${objectName}`;
      const resp = await fetch(uploadUrl, {
        method: 'POST',
        headers: buildAuthHeaders({
          'Content-Type': compressed.mime,
          'x-upsert': 'true',
        }),
        body: compressed.blob,
        signal: controller.signal,
      });

      if (resp.ok) {
        recordSuccess();
        const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/${COMMUNITY_IMAGES_BUCKET}/${objectName}`;
        return { url: publicUrl, isLocalFallback: false };
      }

      if (isFatalOutageStatus(resp.status)) {
        recordFailure(resp.status, `Storage HTTP ${resp.status}`, true);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Storage upload error';
      recordFailure(0, msg, true);
    } finally {
      clearTimeout(timer);
    }
  }

  // Fallback: shrink further if needed so DataURL fits comfortably in localStorage
  if (compressed.dataUrl.length > 220_000) {
    try {
      compressed = await compressImageBlob(file, 720, 0.65);
    } catch {
      // Keep original compressed dataUrl
    }
  }
  return { url: compressed.dataUrl, isLocalFallback: true };
}

// ============================================================================
// Password Hashing Helper (SHA-256 with Pure-JS Fallback for HTTP/Insecure Contexts)
// ============================================================================

function sha256FallbackHex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(7, w[i - 15]) ^ rotr(18, w[i - 15]) ^ (w[i - 15] >>> 3);
      const s1 = rotr(17, w[i - 2]) ^ rotr(19, w[i - 2]) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }
  return H.map((v) => v.toString(16).padStart(8, '0')).join('');
}

export async function hashCommunityPassword(rawPassword: string): Promise<string> {
  const salted = `snshero_comm_v1:${rawPassword.trim()}`;
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
    try {
      const data = new TextEncoder().encode(salted);
      const buf = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // Fallback below
    }
  }
  return sha256FallbackHex(salted);
}
