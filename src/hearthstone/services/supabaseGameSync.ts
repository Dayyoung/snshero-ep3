import { isKoreanLanguage } from '../../i18n/heroLang';
import {
  enqueueSupabaseSync,
  getSupabaseCircuitStatus,
  supabaseRestDelete,
  supabaseRestGet,
  supabaseRestPost,
} from '../../lib/supabaseClient';
import type { GlobalRankingEntry } from '../../community/communityService';
import { DEFAULT_RANKINGS_SEED } from '../../community/rankingsSeed';
import {
  exportLinkedGamesBackup,
  LinkedGamesBackupPayload,
  restoreLinkedGamesBackup,
} from './linkedGameStorage';

const SYNC_KEYS = {
  PROFILE: 'hero_hs_profile',
  COLLECTION: 'hero_hs_collection',
  GOLDEN_COLLECTION: 'hero_hs_golden_collection',
  DECKS: 'hero_hs_decks',
  QUESTS: 'hero_hs_quests',
  PITY: 'hero_hs_pack_pity',
  PEER_ID: 'hero_hs_live_peer_id',
  NICKNAME: 'hero_hs_live_nickname',
  GUILD: 'hero_hs_guild_state',
  RECOVERY_CODE: 'hero_hs_recovery_code',
  LAST_CLOUD_SYNC: 'hero_hs_last_cloud_sync_at',
  CACHED_RANKINGS: 'hero_hs_cached_rankings_v1',
};

let syncDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let inFlightSync = false;

function readLsJson<T>(key: string, fallback: T): T {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getOrCreateSyncPeerId(): string {
  if (typeof localStorage === 'undefined') return 'u_local';
  try {
    let id = localStorage.getItem(SYNC_KEYS.PEER_ID);
    if (!id) {
      id = `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(SYNC_KEYS.PEER_ID, id);
    }
    return id;
  } catch {
    return 'u_local';
  }
}

export function getOrCreateRecoveryCode(): string {
  if (typeof localStorage === 'undefined') return 'SNS-OFFLINE';
  try {
    let code = localStorage.getItem(SYNC_KEYS.RECOVERY_CODE);
    if (!code) {
      const partA = Math.random().toString(36).substring(2, 6).toUpperCase().padEnd(4, 'X');
      const partB = Math.random().toString(36).substring(2, 6).toUpperCase().padEnd(4, '9');
      code = `SNS-${partA}-${partB}`;
      localStorage.setItem(SYNC_KEYS.RECOVERY_CODE, code);
    }
    return code;
  } catch {
    return 'SNS-LOCAL-0001';
  }
}

export function getLastCloudSyncAt(): number | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const v = Number(localStorage.getItem(SYNC_KEYS.LAST_CLOUD_SYNC));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

function getSyncNickname(_peerId: string): string {
  const defaultName = isKoreanLanguage() ? '카단' : 'Kadan';
  if (typeof localStorage === 'undefined') return defaultName;
  try {
    const saved = localStorage.getItem(SYNC_KEYS.NICKNAME);
    if (saved && saved.trim()) return saved.trim().slice(0, 24);
    return defaultName;
  } catch {
    return defaultName;
  }
}

export function scheduleGameSaveSync(): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  if (syncDebounceTimer) {
    clearTimeout(syncDebounceTimer);
  }
  syncDebounceTimer = setTimeout(() => {
    syncDebounceTimer = null;
    void syncGameSaveAndRankingImmediate();
  }, 1200);
}

export async function syncGameSaveAndRankingImmediate(): Promise<{ ok: boolean; fromFallback: boolean }> {
  if (typeof localStorage === 'undefined' || inFlightSync) {
    return { ok: false, fromFallback: true };
  }
  const profileRaw = localStorage.getItem(SYNC_KEYS.PROFILE);
  if (!profileRaw) return { ok: false, fromFallback: false };

  inFlightSync = true;
  try {
    const profile = readLsJson<Record<string, any>>(SYNC_KEYS.PROFILE, {});
    const collection = readLsJson<Record<string, number>>(SYNC_KEYS.COLLECTION, {});
    const goldenCollection = readLsJson<Record<string, number>>(SYNC_KEYS.GOLDEN_COLLECTION, {});
    const decks = readLsJson<unknown[]>(SYNC_KEYS.DECKS, []);
    const quests = readLsJson<unknown[]>(SYNC_KEYS.QUESTS, []);
    const pity = readLsJson<Record<string, unknown>>(SYNC_KEYS.PITY, {});
    const guild = readLsJson<{ id?: string; tag?: string } | null>(SYNC_KEYS.GUILD, null);

    const peerId = getOrCreateSyncPeerId();
    const recoveryCode = getOrCreateRecoveryCode();
    const nickname = getSyncNickname(peerId);

    const rankedWins = Math.max(0, Number(profile.rankedWins) || 0);
    const totalGames = Math.max(rankedWins, Number(profile.totalGames) || 0);
    const rankedLosses = Math.max(0, totalGames - rankedWins);
    const winRate = totalGames > 0 ? Number(((rankedWins / totalGames) * 100).toFixed(2)) : 0;
    const rankTier = Number.isFinite(Number(profile.rank)) ? Number(profile.rank) : 25;
    const rankStars = Math.max(0, Number(profile.stars) || 0);
    const bogartWins = Math.max(0, Number(profile.bogartStats?.wins) || 0);
    const bogartNetGold = Number(profile.bogartStats?.netGoldProfit) || 0;
    const journeyEpisode = Math.max(1, Number(profile.journeyEpisode) || 1);
    const journeyReincarnation = Math.max(0, Number(profile.journeyReincarnation) || 0);

    // Composite leaderboard score
    const score =
      (26 - Math.min(25, Math.max(0, rankTier))) * 120 +
      rankStars * 35 +
      rankedWins * 40 +
      bogartWins * 25 +
      journeyEpisode * 15 +
      journeyReincarnation * 500;

    let linkedBackup = await exportLinkedGamesBackup();
    try {
      if (JSON.stringify(linkedBackup).length > 524_288) {
        linkedBackup = { tower: linkedBackup.tower, slotIdbfs: [] };
      }
    } catch {
      linkedBackup = { tower: linkedBackup.tower, slotIdbfs: [] };
    }

    const savePayload = {
      peer_id: peerId,
      recovery_code: recoveryCode,
      nickname,
      level: Math.max(1, Number(profile.level) || 1),
      gold: Math.max(0, Number(profile.gold) || 0),
      dust: Math.max(0, Number(profile.dust) || 0),
      packs: Math.max(0, Number(profile.packs) || 0),
      rank_tier: rankTier,
      rank_stars: rankStars,
      ranked_wins: rankedWins,
      ranked_losses: rankedLosses,
      journey_episode: journeyEpisode,
      journey_reincarnation: journeyReincarnation,
      bogart_wins: bogartWins,
      bogart_net_gold: bogartNetGold,
      profile_json: profile,
      collection_json: collection,
      golden_collection_json: goldenCollection,
      decks_json: decks,
      quests_json: quests,
      pity_json: {
        ...pity,
        _linkedGamesBackup: linkedBackup,
      },
      client_updated_at: Date.now(),
      updated_at: new Date().toISOString(),
    };

    const rankingPayload = {
      peer_id: peerId,
      nickname,
      badge_icon: String(profile.prestige?.equippedBadge || '⚔️'),
      title_text: String(profile.prestige?.equippedTitle || ''),
      guild_id: guild?.id || null,
      guild_tag: guild?.tag || null,
      rank_tier: rankTier,
      rank_stars: rankStars,
      ranked_wins: rankedWins,
      ranked_losses: rankedLosses,
      win_rate: winRate,
      bogart_wins: bogartWins,
      bogart_net_gold: bogartNetGold,
      journey_episode: journeyEpisode,
      journey_reincarnation: journeyReincarnation,
      score,
      updated_at: new Date().toISOString(),
    };

    const saveRes = await supabaseRestPost('game_saves?on_conflict=peer_id', savePayload, {
      prefer: 'resolution=merge-duplicates,return=minimal',
    });

    if (!saveRes.ok) {
      enqueueSupabaseSync({ id: `save_${peerId}`, kind: 'game_save', payload: savePayload });
    }

    const rankRes = await supabaseRestPost('rankings?on_conflict=peer_id', rankingPayload, {
      prefer: 'resolution=merge-duplicates,return=minimal',
    });

    if (!rankRes.ok) {
      enqueueSupabaseSync({ id: `rank_${peerId}`, kind: 'ranking', payload: rankingPayload });
    }

    if (saveRes.ok && rankRes.ok) {
      try {
        localStorage.setItem(SYNC_KEYS.LAST_CLOUD_SYNC, String(Date.now()));
      } catch {
        // ignore
      }
      return { ok: true, fromFallback: false };
    }

    return { ok: false, fromFallback: saveRes.fromFallback || rankRes.fromFallback };
  } finally {
    inFlightSync = false;
  }
}

export async function restoreGameSaveByRecoveryCode(rawCode: string): Promise<{
  ok: boolean;
  nickname?: string;
  gold?: number;
  packs?: number;
  error?: string;
}> {
  const cleanCode = rawCode.trim().toUpperCase();
  if (!cleanCode) return { ok: false, error: 'EMPTY_CODE' };

  const res = await supabaseRestGet<Array<Record<string, any>>>(
    `game_saves?recovery_code=eq.${encodeURIComponent(cleanCode)}&limit=1`,
  );

  if (!res.ok) {
    return {
      ok: false,
      error: res.fromFallback ? 'SERVER_OFFLINE' : res.error || 'FETCH_ERROR',
    };
  }
  const row = Array.isArray(res.data) ? res.data[0] : null;
  if (!row) {
    return { ok: false, error: 'NOT_FOUND' };
  }

  try {
    if (row.profile_json) localStorage.setItem(SYNC_KEYS.PROFILE, JSON.stringify(row.profile_json));
    if (row.collection_json) localStorage.setItem(SYNC_KEYS.COLLECTION, JSON.stringify(row.collection_json));
    if (row.golden_collection_json) {
      localStorage.setItem(SYNC_KEYS.GOLDEN_COLLECTION, JSON.stringify(row.golden_collection_json));
    }
    if (Array.isArray(row.decks_json)) localStorage.setItem(SYNC_KEYS.DECKS, JSON.stringify(row.decks_json));
    if (Array.isArray(row.quests_json)) localStorage.setItem(SYNC_KEYS.QUESTS, JSON.stringify(row.quests_json));
    let linkedBackup: Partial<LinkedGamesBackupPayload> | null = null;
    if (row.pity_json && typeof row.pity_json === 'object') {
      const { _linkedGamesBackup, ...cleanPity } = row.pity_json as Record<string, unknown>;
      if (_linkedGamesBackup && typeof _linkedGamesBackup === 'object') {
        linkedBackup = _linkedGamesBackup as Partial<LinkedGamesBackupPayload>;
      }
      localStorage.setItem(SYNC_KEYS.PITY, JSON.stringify(cleanPity));
    }
    if (row.nickname) localStorage.setItem(SYNC_KEYS.NICKNAME, String(row.nickname));
    localStorage.setItem(SYNC_KEYS.RECOVERY_CODE, cleanCode);
    localStorage.setItem(SYNC_KEYS.LAST_CLOUD_SYNC, String(Date.now()));
    if (linkedBackup) {
      await restoreLinkedGamesBackup(linkedBackup);
    }

    return {
      ok: true,
      nickname: String(row.nickname || ''),
      gold: Number(row.gold) || 0,
      packs: Number(row.packs) || 0,
    };
  } catch {
    return { ok: false, error: 'STORAGE_WRITE_ERROR' };
  }
}

export async function fetchGlobalRankingsForGame(limit = 50): Promise<{
  rankings: GlobalRankingEntry[];
  fromFallback: boolean;
}> {
  const res = await supabaseRestGet<GlobalRankingEntry[]>(
    `rankings?select=*&order=score.desc,ranked_wins.desc,updated_at.desc&limit=${limit}`,
  );
  if (res.ok && Array.isArray(res.data)) {
    const merged = res.data.length > 0 ? res.data : DEFAULT_RANKINGS_SEED.slice(0, limit);
    try {
      localStorage.setItem(SYNC_KEYS.CACHED_RANKINGS, JSON.stringify(merged));
    } catch {
      // ignore
    }
    return { rankings: merged, fromFallback: false };
  }
  const cached = readLsJson<GlobalRankingEntry[]>(SYNC_KEYS.CACHED_RANKINGS, []);
  return {
    rankings: cached.length > 0 ? cached : DEFAULT_RANKINGS_SEED.slice(0, limit),
    fromFallback: true,
  };
}

// ============================================================================
// Guild & Guild Chat Supabase Persistence Helpers
// ============================================================================

export interface RemoteGuildRow {
  id: string;
  name: string;
  tag: string;
  icon: string;
  description_ko: string;
  description_en: string;
  created_by: string | null;
  member_count: number;
  created_at: string;
}

export interface RemoteGuildMessageRow {
  id: string;
  guild_id: string;
  sender_id: string;
  sender_name: string;
  sender_badge: string;
  sender_rank: number;
  guild_tag: string | null;
  kind: string;
  body: string;
  created_at: string;
}

export async function fetchRemoteGuilds(): Promise<RemoteGuildRow[]> {
  const res = await supabaseRestGet<RemoteGuildRow[]>(
    'guilds?select=*&order=member_count.desc,created_at.asc&limit=60',
  );
  return res.ok && Array.isArray(res.data) ? res.data : [];
}

export async function syncGuildCreateRemote(guild: {
  id: string;
  name: string;
  tag: string;
  icon: string;
  descriptionKo: string;
  descriptionEn: string;
  createdBy?: string;
}): Promise<void> {
  const payload = {
    id: guild.id,
    name: guild.name,
    tag: guild.tag,
    icon: guild.icon,
    description_ko: guild.descriptionKo,
    description_en: guild.descriptionEn,
    created_by: guild.createdBy || null,
    member_count: 1,
  };
  const res = await supabaseRestPost('guilds?on_conflict=id', payload, {
    prefer: 'resolution=merge-duplicates,return=minimal',
  });
  if (!res.ok) {
    enqueueSupabaseSync({ id: `gcreate_${guild.id}`, kind: 'guild_create', payload });
  }
}

export async function syncGuildJoinRemote(params: {
  guildId: string;
  peerId: string;
  nickname: string;
  badgeIcon: string;
  rankTier: number;
}): Promise<void> {
  const payload = {
    guild_id: params.guildId,
    peer_id: params.peerId,
    nickname: params.nickname,
    badge_icon: params.badgeIcon || '⚔️',
    rank_tier: params.rankTier,
    last_seen_at: new Date().toISOString(),
  };
  const res = await supabaseRestPost('guild_members?on_conflict=guild_id,peer_id', payload, {
    prefer: 'resolution=merge-duplicates,return=minimal',
  });
  if (!res.ok) {
    enqueueSupabaseSync({ id: `gjoin_${params.peerId}`, kind: 'guild_join', payload });
  }
  scheduleGameSaveSync();
}

export async function syncGuildLeaveRemote(guildId: string, peerId: string): Promise<void> {
  const res = await supabaseRestDelete(
    `guild_members?guild_id=eq.${encodeURIComponent(guildId)}&peer_id=eq.${encodeURIComponent(peerId)}`,
  );
  if (!res.ok) {
    enqueueSupabaseSync({
      id: `gleave_${peerId}`,
      kind: 'guild_leave',
      payload: { guild_id: guildId, peer_id: peerId },
    });
  }
  scheduleGameSaveSync();
}

export async function syncGuildMessageRemote(msg: {
  id: string;
  guildId: string;
  senderId: string;
  senderName: string;
  senderBadge: string;
  senderRank: number;
  guildTag?: string;
  kind: string;
  text: string;
  timestamp: number;
}): Promise<void> {
  const payload = {
    id: msg.id,
    guild_id: msg.guildId,
    sender_id: msg.senderId,
    sender_name: msg.senderName,
    sender_badge: msg.senderBadge || '⚔️',
    sender_rank: msg.senderRank,
    guild_tag: msg.guildTag || null,
    kind: msg.kind || 'TEXT',
    body: msg.text,
    created_at: new Date(msg.timestamp || Date.now()).toISOString(),
  };
  const res = await supabaseRestPost('guild_messages?on_conflict=id', payload, {
    prefer: 'resolution=ignore-duplicates,return=minimal',
  });
  if (!res.ok) {
    enqueueSupabaseSync({ id: `gmsg_${msg.id}`, kind: 'guild_message', payload });
  }
}

export async function fetchRemoteGuildMessages(guildId: string): Promise<RemoteGuildMessageRow[]> {
  const res = await supabaseRestGet<RemoteGuildMessageRow[]>(
    `guild_messages?guild_id=eq.${encodeURIComponent(guildId)}&order=created_at.desc&limit=50`,
  );
  return res.ok && Array.isArray(res.data) ? res.data.slice().reverse() : [];
}

export { getSupabaseCircuitStatus };
