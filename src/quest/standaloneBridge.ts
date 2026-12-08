import { createDefaultSave, loadQuestSave, loadQuestSettings, writeQuestSave, writeQuestSettings } from './storage';
import { detectInitialQuestLang } from './i18n';
import type { QuestLang, WorldMode } from './types';

export type QuestStandaloneSlug = 'library' | 'cinema' | 'slot' | 'lastwar' | 'slime-race';

export const QUEST_STANDALONE_URLS: Record<QuestStandaloneSlug, string> = {
  library: '/quest/library',
  cinema: '/quest/cinema',
  slot: '/quest/slot',
  lastwar: '/quest/lastwar',
  'slime-race': '/quest/slime-race',
};

export const QUEST_RETURN_SNAPSHOT_KEY = 'quest_return_snapshot_v1';

export interface QuestReturnSnapshot {
  worldMode: WorldMode;
  x: number;
  y: number;
  stage: number;
  started: boolean;
  savedFieldReturn?: { x: number; y: number; stage: number } | null;
  elwinHubUnlocked?: boolean;
  fromSlug?: QuestStandaloneSlug;
  ts: number;
}

export function saveQuestReturnSnapshot(snapshot: QuestReturnSnapshot): void {
  try {
    window.localStorage.setItem(QUEST_RETURN_SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage quota errors
  }
}

export function peekQuestReturnSnapshot(): QuestReturnSnapshot | null {
  try {
    const raw = window.localStorage.getItem(QUEST_RETURN_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<QuestReturnSnapshot>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.ts !== 'number') return null;
    // Expire snapshots older than 2 hours
    if (Date.now() - parsed.ts > 2 * 60 * 60 * 1000) return null;
    if (
      parsed.worldMode !== 'field' &&
      parsed.worldMode !== 'elwin_hub' &&
      parsed.worldMode !== 'tavern_interior' &&
      parsed.worldMode !== 'library_interior'
    ) {
      return null;
    }
    return {
      worldMode: parsed.worldMode,
      x: typeof parsed.x === 'number' ? parsed.x : 20,
      y: typeof parsed.y === 'number' ? parsed.y : 16,
      stage: typeof parsed.stage === 'number' ? parsed.stage : 1,
      started: Boolean(parsed.started),
      savedFieldReturn: parsed.savedFieldReturn ?? null,
      elwinHubUnlocked: Boolean(parsed.elwinHubUnlocked),
      fromSlug: parsed.fromSlug,
      ts: parsed.ts,
    };
  } catch {
    return null;
  }
}

export function consumeQuestReturnSnapshot(): QuestReturnSnapshot | null {
  const snap = peekQuestReturnSnapshot();
  try {
    window.localStorage.removeItem(QUEST_RETURN_SNAPSHOT_KEY);
  } catch {
    // ignore
  }
  return snap;
}

export function getStandaloneLang(): QuestLang {
  try {
    const q = new URLSearchParams(window.location.search).get('lang');
    if (q === 'ko' || q === 'en') return q;
  } catch {
    // ignore
  }
  const settings = loadQuestSettings();
  return detectInitialQuestLang(settings.lang);
}

export function persistStandaloneLang(lang: QuestLang): void {
  try {
    const cur = loadQuestSettings();
    writeQuestSettings({
      lang,
      muted: Boolean(cur.muted),
      autoPlay: Boolean(cur.autoPlay),
      zoom: typeof cur.zoom === 'number' ? cur.zoom : 2.2,
    });
    window.localStorage.setItem('hero_language', lang);
  } catch {
    // ignore
  }
}

export function readQuestGold(): number {
  const save = loadQuestSave();
  if (save) return Math.max(0, Math.floor(save.gold || 0));
  const fresh = createDefaultSave();
  writeQuestSave(fresh);
  return fresh.gold;
}

export function adjustQuestGold(delta: number): number {
  const save = loadQuestSave() || createDefaultSave();
  const nextGold = Math.max(0, Math.floor((save.gold || 0) + Math.round(delta)));
  save.gold = nextGold;
  writeQuestSave(save);
  return nextGold;
}

export function navigateToStandalone(
  slug: QuestStandaloneSlug,
  lang: QuestLang,
  extraParams?: Record<string, string>,
): void {
  const baseUrl = QUEST_STANDALONE_URLS[slug];
  const sp = new URLSearchParams();
  sp.set('lang', lang);
  if (extraParams) {
    for (const [k, v] of Object.entries(extraParams)) {
      sp.set(k, v);
    }
  }
  const sep = baseUrl.includes('?') ? '&' : '?';
  window.location.href = `${baseUrl}${sep}${sp.toString()}`;
}

export function returnToQuestFromStandalone(slug: QuestStandaloneSlug, lang: QuestLang): void {
  persistStandaloneLang(lang);
  window.location.href = `/quest?from=${encodeURIComponent(slug)}&lang=${lang}`;
}
