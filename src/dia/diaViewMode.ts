export type DiaViewMode = '3d' | '2d';

const VIEW_MODE_STORAGE_KEY = 'snshero_view_mode_v1';

let cachedViewMode: DiaViewMode | null = null;
const listeners = new Set<(mode: DiaViewMode) => void>();

function readInitialViewMode(): DiaViewMode {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
      if (raw === '2d' || raw === '3d') return raw;
    } catch {
      // ignore storage read errors
    }
  }
  return '3d';
}

export function getDiaViewMode(): DiaViewMode {
  if (cachedViewMode === null) {
    cachedViewMode = readInitialViewMode();
  }
  return cachedViewMode;
}

export function isDiaQuarterViewEnabled(): boolean {
  return getDiaViewMode() === '3d';
}

export function setDiaViewMode(mode: DiaViewMode): void {
  const next: DiaViewMode = mode === '2d' ? '2d' : '3d';
  if (getDiaViewMode() === next) return;
  cachedViewMode = next;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, next);
    } catch {
      // ignore storage write errors
    }
  }
  for (const fn of listeners) {
    fn(next);
  }
}

export function subscribeDiaViewMode(listener: (mode: DiaViewMode) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function markDiaRuntimeActive(): void {
  if (typeof window !== 'undefined') {
    (window as any).__DIA_RPG_ACTIVE__ = true;
  }
}

export function isDiaRuntimeActive(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as any).__DIA_RPG_ACTIVE__ || window.location.pathname.startsWith('/dia'));
}
