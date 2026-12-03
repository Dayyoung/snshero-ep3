/**
 * Linked Storage Backup / Restore / Reset Helper (/game <-> /slot & /tower)
 *
 * - /tower: localStorage keys prefixed with `tower_babel_`
 * - /slot : Emscripten IDBFS IndexedDB `/home/web_user/love` (v21, store `FILE_DATA`)
 * - Preserves /stone.html (`stone_hs_*`), shared `hero_language`, and `EM_PRELOAD_CACHE`.
 */

export const TOWER_KEY_PREFIX = 'tower_babel_';
export const SLOT_IDBFS_DB_NAME = '/home/web_user/love';
export const SLOT_IDBFS_DB_VERSION = 21;
export const SLOT_IDBFS_STORE_NAME = 'FILE_DATA';

export interface SlotIdbfsBackupEntry {
  path: string;
  mode: number;
  timestampMs: number;
  contentsBase64?: string;
}

export interface LinkedGamesBackupPayload {
  tower: Record<string, string>;
  slotIdbfs: SlotIdbfsBackupEntry[];
}

interface IdbfsRecord {
  timestamp?: Date | number;
  mode?: number;
  contents?: Uint8Array | ArrayBuffer | number[];
}

function uint8ToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, Math.min(bytes.length, i + chunkSize));
    parts.push(String.fromCharCode(...sub));
  }
  return btoa(parts.join(''));
}

function base64ToUint8(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function toUint8Array(raw: IdbfsRecord['contents']): Uint8Array | null {
  if (!raw) return null;
  if (raw instanceof Uint8Array) return raw;
  if (raw instanceof ArrayBuffer) return new Uint8Array(raw);
  if (ArrayBuffer.isView(raw)) {
    return new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
  }
  if (Array.isArray(raw)) return new Uint8Array(raw);
  return null;
}

export function exportTowerLocalStorage(): Record<string, string> {
  const out: Record<string, string> = {};
  if (typeof localStorage === 'undefined') return out;
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(TOWER_KEY_PREFIX)) continue;
      const val = localStorage.getItem(key);
      if (val !== null && val !== '') {
        out[key] = val;
      }
    }
  } catch {
    // ignore storage read error
  }
  return out;
}

export function resetTowerLocalStorage(): number {
  if (typeof localStorage === 'undefined') return 0;
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(TOWER_KEY_PREFIX)) {
        keys.push(key);
      }
    }
    keys.forEach((k) => localStorage.removeItem(k));
    return keys.length;
  } catch {
    return 0;
  }
}

export function restoreTowerLocalStorage(data: Record<string, unknown>): number {
  if (typeof localStorage === 'undefined' || !data || typeof data !== 'object') return 0;
  const validEntries: Array<[string, string]> = [];
  for (const [key, val] of Object.entries(data)) {
    if (typeof key === 'string' && key.startsWith(TOWER_KEY_PREFIX) && typeof val === 'string') {
      validEntries.push([key, val]);
    }
  }
  if (validEntries.length === 0) return 0;
  resetTowerLocalStorage();
  let count = 0;
  try {
    for (const [key, val] of validEntries) {
      localStorage.setItem(key, val);
      count += 1;
    }
  } catch {
    // ignore storage write error
  }
  return count;
}

export function openSlotIdbfsDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(SLOT_IDBFS_DB_NAME, SLOT_IDBFS_DB_VERSION);
      req.onupgradeneeded = () => {
        try {
          const db = req.result;
          const tx = req.transaction;
          const store = db.objectStoreNames.contains(SLOT_IDBFS_STORE_NAME)
            ? tx?.objectStore(SLOT_IDBFS_STORE_NAME) || null
            : db.createObjectStore(SLOT_IDBFS_STORE_NAME);
          if (store && !store.indexNames.contains('timestamp')) {
            store.createIndex('timestamp', 'timestamp', { unique: false });
          }
        } catch {
          // ignore upgrade error
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function exportSlotIdbfsBackup(): Promise<SlotIdbfsBackupEntry[]> {
  const db = await openSlotIdbfsDb();
  if (!db) return [];
  return new Promise((resolve) => {
    const entries: SlotIdbfsBackupEntry[] = [];
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      try {
        db.close();
      } catch {
        // ignore close error
      }
      resolve(entries);
    };

    try {
      if (!db.objectStoreNames.contains(SLOT_IDBFS_STORE_NAME)) {
        finish();
        return;
      }
      const tx = db.transaction([SLOT_IDBFS_STORE_NAME], 'readonly');
      const store = tx.objectStore(SLOT_IDBFS_STORE_NAME);
      const req = store.openCursor();

      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) return;
        const path = typeof cursor.key === 'string' ? cursor.key : String(cursor.key || '');
        const val = cursor.value as IdbfsRecord | null;
        if (path && val && typeof val === 'object') {
          const tsRaw = val.timestamp;
          const tsMs =
            tsRaw instanceof Date
              ? tsRaw.getTime()
              : typeof tsRaw === 'number' && Number.isFinite(tsRaw)
                ? tsRaw
                : Date.now();
          const mode = typeof val.mode === 'number' && Number.isFinite(val.mode) ? val.mode : 16895;
          const bytes = toUint8Array(val.contents);
          const item: SlotIdbfsBackupEntry = {
            path,
            mode,
            timestampMs: tsMs,
          };
          if (bytes) {
            item.contentsBase64 = uint8ToBase64(bytes);
          }
          entries.push(item);
        }
        cursor.continue();
      };

      tx.oncomplete = finish;
      tx.onabort = finish;
      tx.onerror = finish;
      req.onerror = finish;
    } catch {
      finish();
    }
  });
}

export async function restoreSlotIdbfsBackup(entries: SlotIdbfsBackupEntry[]): Promise<number> {
  if (!Array.isArray(entries)) return 0;
  const validEntries = entries.filter(
    (e) => e && typeof e.path === 'string' && e.path.length > 0 && typeof e.mode === 'number',
  );
  if (validEntries.length === 0) return 0;

  const db = await openSlotIdbfsDb();
  if (!db) return 0;

  return new Promise((resolve) => {
    let written = 0;
    let settled = false;
    const finish = (resultCount: number) => {
      if (settled) return;
      settled = true;
      try {
        db.close();
      } catch {
        // ignore close error
      }
      resolve(resultCount);
    };

    try {
      if (!db.objectStoreNames.contains(SLOT_IDBFS_STORE_NAME)) {
        finish(0);
        return;
      }
      const tx = db.transaction([SLOT_IDBFS_STORE_NAME], 'readwrite');
      const store = tx.objectStore(SLOT_IDBFS_STORE_NAME);
      const clearReq = store.clear();

      clearReq.onsuccess = () => {
        for (const item of validEntries) {
          const tsMs =
            typeof item.timestampMs === 'number' && Number.isFinite(item.timestampMs)
              ? item.timestampMs
              : Date.now();
          const record: { timestamp: Date; mode: number; contents?: Uint8Array } = {
            timestamp: new Date(tsMs),
            mode: item.mode,
          };
          if (typeof item.contentsBase64 === 'string') {
            record.contents = base64ToUint8(item.contentsBase64);
          }
          store.put(record, item.path);
          written += 1;
        }
      };

      tx.oncomplete = () => finish(written);
      tx.onabort = () => finish(0);
      tx.onerror = () => finish(0);
      clearReq.onerror = () => finish(0);
    } catch {
      finish(0);
    }
  });
}

export async function resetSlotIdbfsData(): Promise<number> {
  const db = await openSlotIdbfsDb();
  if (!db) return 0;

  return new Promise((resolve) => {
    let clearedCount = 0;
    let settled = false;
    const finish = (count: number) => {
      if (settled) return;
      settled = true;
      try {
        db.close();
      } catch {
        // ignore close error
      }
      resolve(count);
    };

    try {
      if (!db.objectStoreNames.contains(SLOT_IDBFS_STORE_NAME)) {
        finish(0);
        return;
      }
      const tx = db.transaction([SLOT_IDBFS_STORE_NAME], 'readwrite');
      const store = tx.objectStore(SLOT_IDBFS_STORE_NAME);
      const countReq = store.count();

      countReq.onsuccess = () => {
        clearedCount = Number(countReq.result) || 0;
        store.clear();
      };
      countReq.onerror = () => {
        store.clear();
      };

      tx.oncomplete = () => finish(clearedCount);
      tx.onabort = () => finish(0);
      tx.onerror = () => finish(0);
    } catch {
      finish(0);
    }
  });
}

export async function exportLinkedGamesBackup(): Promise<LinkedGamesBackupPayload> {
  const tower = exportTowerLocalStorage();
  const slotIdbfs = await exportSlotIdbfsBackup();
  return { tower, slotIdbfs };
}

export async function restoreLinkedGamesBackup(
  payload?: Partial<LinkedGamesBackupPayload> | null,
): Promise<{ towerCount: number; slotCount: number }> {
  if (!payload || typeof payload !== 'object') {
    return { towerCount: 0, slotCount: 0 };
  }
  const towerCount = payload.tower ? restoreTowerLocalStorage(payload.tower) : 0;
  const slotCount = Array.isArray(payload.slotIdbfs)
    ? await restoreSlotIdbfsBackup(payload.slotIdbfs)
    : 0;
  return { towerCount, slotCount };
}

export async function resetLinkedGamesData(): Promise<{ towerCount: number; slotCount: number }> {
  const towerCount = resetTowerLocalStorage();
  const slotCount = await resetSlotIdbfsData();
  return { towerCount, slotCount };
}
