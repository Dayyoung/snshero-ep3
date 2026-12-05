import type { LiveRankEntry, QuestHeroId } from './types';

const RANKING_STORAGE_KEY = 'quest_live_rankings_v1';

const SEED_ADVENTURERS: Array<{ name: string; heroId: QuestHeroId; mult: number }> = [
  { name: 'Balian_Elwin', heroId: 'kadan', mult: 1.08 },
  { name: 'Celia_Wind', heroId: 'celia', mult: 1.02 },
  { name: 'Ignis_Pyre', heroId: 'ignis', mult: 0.96 },
  { name: 'Grimli_Anvil', heroId: 'grimli', mult: 0.91 },
  { name: 'Walker_Blade', heroId: 'kadan', mult: 0.85 },
];

function createSeedEntriesForEpisode(episode: number): LiveRankEntry[] {
  const baseScore = 1200 + episode * 420;
  const now = Date.now();
  return SEED_ADVENTURERS.map((adv, idx) => ({
    id: `seed_ep${episode}_${idx}`,
    episode,
    playerName: adv.name,
    heroId: adv.heroId,
    score: Math.round(baseScore * adv.mult),
    level: Math.max(1, Math.min(60, episode + 2 - idx)),
    clearedAt: now - (idx + 1) * 3600_000,
    isSeed: true,
  }));
}

function loadRawRankings(): Record<number, LiveRankEntry[]> {
  try {
    const raw = window.localStorage.getItem(RANKING_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, LiveRankEntry[]>;
    const out: Record<number, LiveRankEntry[]> = {};
    for (const [k, list] of Object.entries(parsed || {})) {
      const ep = Number(k);
      if (ep >= 1 && ep <= 40 && Array.isArray(list)) {
        out[ep] = list;
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writeRawRankings(map: Record<number, LiveRankEntry[]>): void {
  try {
    window.localStorage.setItem(RANKING_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

export function getEpisodeRankings(episode: number): LiveRankEntry[] {
  const ep = Math.max(1, Math.min(40, Math.floor(episode || 1)));
  const store = loadRawRankings();
  const saved = store[ep];
  const merged = saved && saved.length > 0 ? saved : createSeedEntriesForEpisode(ep);
  return [...merged].sort((a, b) => b.score - a.score || b.clearedAt - a.clearedAt).slice(0, 10);
}

export function recordEpisodeRankEntry(entry: Omit<LiveRankEntry, 'id'> & { id?: string }): LiveRankEntry[] {
  const ep = Math.max(1, Math.min(40, Math.floor(entry.episode || 1)));
  const store = loadRawRankings();
  const current = store[ep] && store[ep].length > 0 ? [...store[ep]] : createSeedEntriesForEpisode(ep);
  const fullEntry: LiveRankEntry = {
    ...entry,
    episode: ep,
    id: entry.id || `rk_${ep}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
  };

  // Replace existing non-seed entry from same player if new score is higher, or add new
  const existingIdx = current.findIndex(
    (item) => !item.isSeed && item.playerName === fullEntry.playerName && Boolean(item.isSelf) === Boolean(fullEntry.isSelf),
  );
  if (existingIdx >= 0) {
    if (fullEntry.score >= current[existingIdx].score) {
      current[existingIdx] = fullEntry;
    }
  } else {
    current.push(fullEntry);
  }

  const sorted = current.sort((a, b) => b.score - a.score || b.clearedAt - a.clearedAt).slice(0, 10);
  store[ep] = sorted;
  writeRawRankings(store);
  return sorted;
}

export function computeArenaScore(params: {
  episode: number;
  kills: number;
  remainingHpPct: number;
  timeBonusSec: number;
  level: number;
}): number {
  const base = 1000 + params.episode * 400;
  const killPts = params.kills * 25;
  const hpPts = Math.round(Math.max(0, Math.min(100, params.remainingHpPct)) * 8);
  const timePts = Math.round(Math.max(0, params.timeBonusSec) * 18);
  const lvPts = params.level * 30;
  return base + killPts + hpPts + timePts + lvPts;
}
