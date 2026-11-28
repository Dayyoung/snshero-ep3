import {
  getSupabaseCircuitStatus,
  hashCommunityPassword,
  enqueueSupabaseSync,
  supabaseRestGet,
  supabaseRestPost,
  supabaseRpc,
} from '../lib/supabaseClient';
import { OFFICIAL_GUIDES_SEED, OfficialGuideSeed } from './officialGuidesSeed';
import { DEFAULT_RANKINGS_SEED } from './rankingsSeed';

export type CommunityCategory = 'guide' | 'free' | 'deck' | 'qna' | 'notice';

export interface CommunityPost {
  id: string;
  slug: string | null;
  category: CommunityCategory;
  is_official_guide: boolean;
  guide_key: string | null;
  title_ko: string;
  title_en: string | null;
  body_ko: string;
  body_en: string | null;
  summary_ko: string | null;
  summary_en: string | null;
  author_nickname: string;
  author_peer_id: string | null;
  image_urls: string[];
  image_urls_en: string[];
  tags: string[];
  views: number;
  likes: number;
  comment_count: number;
  pinned: boolean;
  created_at: string;
  updated_at: string;
  isLocalOnly?: boolean;
}

export interface CommunityComment {
  id: string;
  post_id: string;
  author_nickname: string;
  author_peer_id: string | null;
  body: string;
  created_at: string;
  updated_at: string;
  isLocalOnly?: boolean;
}

export interface GlobalRankingEntry {
  peer_id: string;
  nickname: string;
  badge_icon: string;
  title_text: string;
  guild_id: string | null;
  guild_tag: string | null;
  rank_tier: number;
  rank_stars: number;
  ranked_wins: number;
  ranked_losses: number;
  win_rate: number;
  bogart_wins: number;
  bogart_net_gold: number;
  journey_episode: number;
  journey_reincarnation: number;
  score: number;
  updated_at: string;
}

export interface CommunityGuildItem {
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

interface LocalStoredPost extends CommunityPost {
  password_hash: string;
}

interface LocalStoredComment extends CommunityComment {
  password_hash: string;
}

const LS_KEYS = {
  CACHED_POSTS: 'hero_hs_community_cached_posts_v1',
  LOCAL_POSTS: 'hero_hs_community_local_posts_v1',
  LOCAL_COMMENTS: 'hero_hs_community_local_comments_v1',
  CACHED_RANKINGS: 'hero_hs_cached_rankings_v1',
  CACHED_GUILDS: 'hero_hs_cached_guilds_v1',
  LIKED_POSTS: 'hero_hs_community_liked_posts_v1',
  NICKNAME: 'hero_hs_live_nickname',
  PEER_ID: 'hero_hs_live_peer_id',
};

const POST_SELECT_COLUMNS =
  'id,slug,category,is_official_guide,guide_key,title_ko,title_en,body_ko,body_en,summary_ko,summary_en,author_nickname,author_peer_id,image_urls,image_urls_en,tags,views,likes,comment_count,pinned,created_at,updated_at';

const COMMENT_SELECT_COLUMNS =
  'id,post_id,author_nickname,author_peer_id,body,created_at,updated_at';

const DEFAULT_GUILDS_FALLBACK: CommunityGuildItem[] = [
  {
    id: 'guild_elwin_vanguard',
    name: '엘윈 수호 기사단',
    tag: 'ELWN',
    icon: '🛡️',
    description_ko: '엘윈 마을과 수호자들의 첫 번째 방패. 신규/베테랑 모험가 모두 환영합니다.',
    description_en: 'First shield of Elwin Village and its Guardians. Beginners and veterans alike are welcome.',
    created_by: 'SYSTEM',
    member_count: 1,
    created_at: '2026-11-28T09:00:00Z',
  },
  {
    id: 'guild_kadan_frost',
    name: '카단의 눈보라 결사',
    tag: 'KADN',
    icon: '❄️',
    description_ko: '혹한의 마력을 다스리는 전술 길드. 3배 각성 덱 연구 및 실전 스파링 중심.',
    description_en: 'Tactical frost guild devoted to 3x Awakened deck theorycrafting and ranked sparring.',
    created_by: 'SYSTEM',
    member_count: 1,
    created_at: '2026-11-28T09:00:00Z',
  },
  {
    id: 'guild_silia_gale',
    name: '실리아 질풍단',
    tag: 'SILA',
    icon: '🌪️',
    description_ko: '신속한 템포와 합동 필살기 연계를 사랑하는 랭킹 아레나 길드.',
    description_en: 'Fast-tempo Ranked Arena guild focused on Silia dual-ultimate combo mastery.',
    created_by: 'SYSTEM',
    member_count: 1,
    created_at: '2026-11-28T09:00:00Z',
  },
  {
    id: 'guild_deepforge',
    name: '심층 대장간 연맹',
    tag: 'FORG',
    icon: '⚒️',
    description_ko: '보가트의 도박장과 황금 주화 경제, 가루 제작 효율을 공유하는 전략 길드.',
    description_en: 'Strategy guild sharing Bogart Den bankroll odds, Gold Prestige tips, and dust crafting.',
    created_by: 'SYSTEM',
    member_count: 1,
    created_at: '2026-11-28T09:00:00Z',
  },
];

function readJsonLs<T>(key: string, fallback: T): T {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonLs(key: string, value: unknown): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota error
  }
}

export function getSavedNickname(): string {
  if (typeof localStorage === 'undefined') return '';
  try {
    return localStorage.getItem(LS_KEYS.NICKNAME) || '';
  } catch {
    return '';
  }
}

export function savePreferredNickname(nickname: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    if (nickname.trim()) {
      localStorage.setItem(LS_KEYS.NICKNAME, nickname.trim().slice(0, 24));
    }
  } catch {
    // Ignore
  }
}

export function getLocalPeerId(): string | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    return localStorage.getItem(LS_KEYS.PEER_ID);
  } catch {
    return null;
  }
}

function seedToCommunityPost(seed: OfficialGuideSeed): CommunityPost {
  return {
    id: seed.id,
    slug: seed.slug,
    category: 'guide',
    is_official_guide: true,
    guide_key: seed.guide_key,
    title_ko: seed.title_ko,
    title_en: seed.title_en,
    body_ko: seed.body_ko,
    body_en: seed.body_en,
    summary_ko: seed.summary_ko,
    summary_en: seed.summary_en,
    author_nickname: seed.author_nickname,
    author_peer_id: null,
    image_urls: seed.image_urls,
    image_urls_en: seed.image_urls_en,
    tags: seed.tags,
    views: seed.views,
    likes: seed.likes,
    comment_count: seed.comment_count,
    pinned: true,
    created_at: seed.created_at,
    updated_at: seed.updated_at,
  };
}

export function getGuideLocalFallbackUrl(url: string): string {
  if (!url) return url;
  const match = url.match(/\/community-images\/guides\/([^/?#]+)$/);
  if (match?.[1]) {
    return `/hs-assets/screenshots/community/${match[1]}`;
  }
  return url;
}

export function resolvePostImageUrl(url: string): string {
  const status = getSupabaseCircuitStatus();
  if (status.isOfflineFallback) {
    return getGuideLocalFallbackUrl(url);
  }
  return url;
}

export function getPostImagesForLanguage(post: CommunityPost, isKo: boolean): string[] {
  const primary = !isKo && Array.isArray(post.image_urls_en) && post.image_urls_en.length > 0
    ? post.image_urls_en
    : Array.isArray(post.image_urls)
      ? post.image_urls
      : [];
  // Enforce strict KO/EN separation for official guides
  if (!isKo && post.is_official_guide) {
    const seed = OFFICIAL_GUIDES_SEED.find((g) => g.guide_key === post.guide_key || g.slug === post.slug);
    const enList = (post.image_urls_en && post.image_urls_en.length > 0)
      ? post.image_urls_en
      : seed?.image_urls_en || [];
    return enList.map(resolvePostImageUrl);
  }
  return primary.map(resolvePostImageUrl);
}

function mergePostsWithSeeds(remoteOrCached: CommunityPost[], localOnly: LocalStoredPost[]): CommunityPost[] {
  const map = new Map<string, CommunityPost>();
  const seenKeys = new Set<string>();

  for (const post of remoteOrCached) {
    const normalized: CommunityPost = {
      ...post,
      image_urls: Array.isArray(post.image_urls) ? post.image_urls : [],
      image_urls_en: Array.isArray(post.image_urls_en) ? post.image_urls_en : [],
      tags: Array.isArray(post.tags) ? post.tags : [],
    };
    map.set(normalized.id, normalized);
    if (normalized.guide_key) seenKeys.add(normalized.guide_key);
    if (normalized.slug) seenKeys.add(normalized.slug);
  }

  // Ensure all 6 official guides are ALWAYS present even if remote DB was cleared or offline
  for (const seed of OFFICIAL_GUIDES_SEED) {
    if (!seenKeys.has(seed.guide_key) && !seenKeys.has(seed.slug)) {
      const p = seedToCommunityPost(seed);
      map.set(p.id, p);
    }
  }

  // Merge local unsynced/fallback posts (skip if already synced with same slug)
  for (const lp of localOnly) {
    if (lp.slug && seenKeys.has(lp.slug)) continue;
    const { password_hash: _pw, ...clean } = lp;
    map.set(clean.id, { ...clean, isLocalOnly: true });
  }

  return Array.from(map.values()).sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (a.is_official_guide !== b.is_official_guide) return a.is_official_guide ? -1 : 1;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
}

function filterPosts(
  posts: CommunityPost[],
  category: CommunityCategory | 'all',
  search: string,
): CommunityPost[] {
  const q = search.trim().toLowerCase();
  return posts.filter((p) => {
    if (category !== 'all' && p.category !== category) return false;
    if (!q) return true;
    const haystack = [
      p.title_ko,
      p.title_en,
      p.summary_ko,
      p.summary_en,
      p.body_ko,
      p.body_en,
      p.author_nickname,
      ...(p.tags || []),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export async function fetchCommunityPosts(
  category: CommunityCategory | 'all' = 'all',
  search = '',
): Promise<{ posts: CommunityPost[]; fromFallback: boolean }> {
  const localPosts = readJsonLs<LocalStoredPost[]>(LS_KEYS.LOCAL_POSTS, []);
  const res = await supabaseRestGet<CommunityPost[]>(
    `community_posts?select=${POST_SELECT_COLUMNS}&order=pinned.desc,created_at.desc&limit=120`,
  );

  if (res.ok && Array.isArray(res.data)) {
    writeJsonLs(LS_KEYS.CACHED_POSTS, res.data);
    // Clean out local posts whose slug now exists on server
    const remoteSlugs = new Set(res.data.map((p) => p.slug).filter(Boolean));
    const remainingLocal = localPosts.filter((lp) => !lp.slug || !remoteSlugs.has(lp.slug));
    if (remainingLocal.length !== localPosts.length) {
      writeJsonLs(LS_KEYS.LOCAL_POSTS, remainingLocal);
    }
    const merged = mergePostsWithSeeds(res.data, remainingLocal);
    return { posts: filterPosts(merged, category, search), fromFallback: false };
  }

  const cached = readJsonLs<CommunityPost[]>(LS_KEYS.CACHED_POSTS, []);
  const merged = mergePostsWithSeeds(cached, localPosts);
  return { posts: filterPosts(merged, category, search), fromFallback: true };
}

export async function fetchCommunityPostBySlugOrId(
  slugOrId: string,
): Promise<{ post: CommunityPost | null; fromFallback: boolean }> {
  const target = slugOrId.trim();
  if (!target) return { post: null, fromFallback: false };

  // Check local posts first if local_ prefix
  const localPosts = readJsonLs<LocalStoredPost[]>(LS_KEYS.LOCAL_POSTS, []);
  const localMatch = localPosts.find((p) => p.id === target || p.slug === target);

  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(target);
  const queryFilter = isUuid
    ? `or=(id.eq.${encodeURIComponent(target)},slug.eq.${encodeURIComponent(target)})`
    : `slug=eq.${encodeURIComponent(target)}`;

  const res = await supabaseRestGet<CommunityPost[]>(
    `community_posts?select=${POST_SELECT_COLUMNS}&${queryFilter}&limit=1`,
  );

  if (res.ok && Array.isArray(res.data) && res.data.length > 0) {
    return { post: res.data[0], fromFallback: false };
  }

  if (localMatch) {
    const { password_hash: _pw, ...clean } = localMatch;
    return { post: { ...clean, isLocalOnly: true }, fromFallback: true };
  }

  const cached = readJsonLs<CommunityPost[]>(LS_KEYS.CACHED_POSTS, []);
  const cachedMatch = cached.find((p) => p.id === target || p.slug === target);
  if (cachedMatch) {
    return { post: cachedMatch, fromFallback: true };
  }

  const seedMatch = OFFICIAL_GUIDES_SEED.find(
    (g) => g.id === target || g.slug === target || g.guide_key === target,
  );
  if (seedMatch) {
    return { post: seedToCommunityPost(seedMatch), fromFallback: true };
  }

  return { post: null, fromFallback: res.fromFallback };
}

export async function createCommunityPost(input: {
  category: CommunityCategory;
  authorNickname: string;
  password: string;
  titleKo: string;
  titleEn?: string;
  bodyKo: string;
  bodyEn?: string;
  imageUrls?: string[];
  tags?: string[];
}): Promise<{ ok: boolean; post: CommunityPost | null; isLocalFallback: boolean; error?: string }> {
  const nickname = input.authorNickname.trim().slice(0, 24) || 'Adventurer';
  const titleKo = input.titleKo.trim();
  const bodyKo = input.bodyKo.trim();
  if (!titleKo || !bodyKo || input.password.trim().length < 4) {
    return { ok: false, post: null, isLocalFallback: false, error: 'INVALID_INPUT' };
  }

  savePreferredNickname(nickname);
  const passwordHash = await hashCommunityPassword(input.password);
  const slug = `post-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const summaryKo = bodyKo.replace(/[#*`>\-\n]+/g, ' ').trim().slice(0, 140);

  const payload = {
    slug,
    category: input.category,
    is_official_guide: false,
    title_ko: titleKo,
    title_en: input.titleEn?.trim() || titleKo,
    body_ko: bodyKo,
    body_en: input.bodyEn?.trim() || bodyKo,
    summary_ko: summaryKo,
    summary_en: summaryKo,
    author_nickname: nickname,
    author_peer_id: getLocalPeerId(),
    password_hash: passwordHash,
    image_urls: input.imageUrls || [],
    image_urls_en: input.imageUrls || [],
    tags: input.tags || [],
    pinned: false,
  };

  const res = await supabaseRestPost<CommunityPost[]>(
    `community_posts?select=${POST_SELECT_COLUMNS}`,
    payload,
    { prefer: 'return=representation' },
  );

  if (res.ok && Array.isArray(res.data) && res.data.length > 0) {
    return { ok: true, post: res.data[0], isLocalFallback: false };
  }

  // Fallback: save locally + enqueue for sync when Supabase recovers
  const nowIso = new Date().toISOString();
  const localPost: LocalStoredPost = {
    id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    slug,
    category: input.category,
    is_official_guide: false,
    guide_key: null,
    title_ko: payload.title_ko,
    title_en: payload.title_en,
    body_ko: payload.body_ko,
    body_en: payload.body_en,
    summary_ko: summaryKo,
    summary_en: summaryKo,
    author_nickname: nickname,
    author_peer_id: payload.author_peer_id,
    password_hash: passwordHash,
    image_urls: payload.image_urls,
    image_urls_en: payload.image_urls_en,
    tags: payload.tags,
    views: 1,
    likes: 0,
    comment_count: 0,
    pinned: false,
    created_at: nowIso,
    updated_at: nowIso,
    isLocalOnly: true,
  };

  const existingLocal = readJsonLs<LocalStoredPost[]>(LS_KEYS.LOCAL_POSTS, []);
  writeJsonLs(LS_KEYS.LOCAL_POSTS, [localPost, ...existingLocal]);
  enqueueSupabaseSync({
    id: `post_${slug}`,
    kind: 'community_post',
    payload,
    localId: localPost.id,
  });

  const { password_hash: _pw, ...clean } = localPost;
  return { ok: true, post: clean, isLocalFallback: true };
}

export async function updateCommunityPost(
  postId: string,
  password: string,
  updates: {
    category: CommunityCategory;
    titleKo: string;
    titleEn?: string;
    bodyKo: string;
    bodyEn?: string;
    imageUrls?: string[];
  },
): Promise<{ ok: boolean; error?: string }> {
  const passwordHash = await hashCommunityPassword(password);

  if (postId.startsWith('local_')) {
    const localPosts = readJsonLs<LocalStoredPost[]>(LS_KEYS.LOCAL_POSTS, []);
    const idx = localPosts.findIndex((p) => p.id === postId);
    if (idx < 0) return { ok: false, error: 'NOT_FOUND' };
    if (localPosts[idx].password_hash !== passwordHash) {
      return { ok: false, error: 'WRONG_PASSWORD' };
    }
    localPosts[idx] = {
      ...localPosts[idx],
      category: updates.category,
      title_ko: updates.titleKo.trim(),
      title_en: updates.titleEn?.trim() || updates.titleKo.trim(),
      body_ko: updates.bodyKo.trim(),
      body_en: updates.bodyEn?.trim() || updates.bodyKo.trim(),
      image_urls: updates.imageUrls ?? localPosts[idx].image_urls,
      updated_at: new Date().toISOString(),
    };
    writeJsonLs(LS_KEYS.LOCAL_POSTS, localPosts);
    return { ok: true };
  }

  const res = await supabaseRpc<boolean>('update_community_post', {
    p_id: postId,
    p_password_hash: passwordHash,
    p_title_ko: updates.titleKo.trim(),
    p_title_en: updates.titleEn?.trim() || updates.titleKo.trim(),
    p_body_ko: updates.bodyKo.trim(),
    p_body_en: updates.bodyEn?.trim() || updates.bodyKo.trim(),
    p_category: updates.category,
    p_image_urls: updates.imageUrls ?? [],
  });

  if (!res.ok) {
    return { ok: false, error: res.fromFallback ? 'OFFLINE_FALLBACK' : res.error || 'RPC_FAILED' };
  }
  if (res.data !== true) {
    return { ok: false, error: 'WRONG_PASSWORD' };
  }
  return { ok: true };
}

export async function deleteCommunityPost(
  postId: string,
  password: string,
): Promise<{ ok: boolean; error?: string }> {
  const passwordHash = await hashCommunityPassword(password);

  if (postId.startsWith('local_')) {
    const localPosts = readJsonLs<LocalStoredPost[]>(LS_KEYS.LOCAL_POSTS, []);
    const target = localPosts.find((p) => p.id === postId);
    if (!target) return { ok: false, error: 'NOT_FOUND' };
    if (target.password_hash !== passwordHash) {
      return { ok: false, error: 'WRONG_PASSWORD' };
    }
    writeJsonLs(
      LS_KEYS.LOCAL_POSTS,
      localPosts.filter((p) => p.id !== postId),
    );
    return { ok: true };
  }

  const res = await supabaseRpc<boolean>('delete_community_post', {
    p_id: postId,
    p_password_hash: passwordHash,
  });

  if (!res.ok) {
    return { ok: false, error: res.fromFallback ? 'OFFLINE_FALLBACK' : res.error || 'RPC_FAILED' };
  }
  if (res.data !== true) {
    return { ok: false, error: 'WRONG_PASSWORD' };
  }
  return { ok: true };
}

export async function fetchPostComments(
  postId: string,
): Promise<{ comments: CommunityComment[]; fromFallback: boolean }> {
  const localComments = readJsonLs<LocalStoredComment[]>(LS_KEYS.LOCAL_COMMENTS, []).filter(
    (c) => c.post_id === postId,
  );

  if (postId.startsWith('local_')) {
    return {
      comments: localComments.map(({ password_hash: _pw, ...c }) => ({ ...c, isLocalOnly: true })),
      fromFallback: true,
    };
  }

  const res = await supabaseRestGet<CommunityComment[]>(
    `community_comments?select=${COMMENT_SELECT_COLUMNS}&post_id=eq.${encodeURIComponent(postId)}&order=created_at.asc&limit=200`,
  );

  if (res.ok && Array.isArray(res.data)) {
    const merged = [...res.data];
    const remoteBodies = new Set(res.data.map((c) => `${c.author_nickname}:${c.body}`));
    for (const lc of localComments) {
      if (!remoteBodies.has(`${lc.author_nickname}:${lc.body}`)) {
        const { password_hash: _pw, ...clean } = lc;
        merged.push({ ...clean, isLocalOnly: true });
      }
    }
    return { comments: merged, fromFallback: false };
  }

  return {
    comments: localComments.map(({ password_hash: _pw, ...c }) => ({ ...c, isLocalOnly: true })),
    fromFallback: true,
  };
}

export async function createPostComment(input: {
  postId: string;
  authorNickname: string;
  password: string;
  body: string;
}): Promise<{ ok: boolean; comment: CommunityComment | null; isLocalFallback: boolean; error?: string }> {
  const nickname = input.authorNickname.trim().slice(0, 24) || 'Adventurer';
  const body = input.body.trim();
  if (!body || input.password.trim().length < 4) {
    return { ok: false, comment: null, isLocalFallback: false, error: 'INVALID_INPUT' };
  }

  savePreferredNickname(nickname);
  const passwordHash = await hashCommunityPassword(input.password);
  const payload = {
    post_id: input.postId,
    author_nickname: nickname,
    author_peer_id: getLocalPeerId(),
    password_hash: passwordHash,
    body,
  };

  if (!input.postId.startsWith('local_')) {
    const res = await supabaseRestPost<CommunityComment[]>(
      `community_comments?select=${COMMENT_SELECT_COLUMNS}`,
      payload,
      { prefer: 'return=representation' },
    );
    if (res.ok && Array.isArray(res.data) && res.data.length > 0) {
      return { ok: true, comment: res.data[0], isLocalFallback: false };
    }
  }

  const nowIso = new Date().toISOString();
  const localComment: LocalStoredComment = {
    id: `local_cmt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    post_id: input.postId,
    author_nickname: nickname,
    author_peer_id: payload.author_peer_id,
    password_hash: passwordHash,
    body,
    created_at: nowIso,
    updated_at: nowIso,
    isLocalOnly: true,
  };

  const existing = readJsonLs<LocalStoredComment[]>(LS_KEYS.LOCAL_COMMENTS, []);
  writeJsonLs(LS_KEYS.LOCAL_COMMENTS, [...existing, localComment]);

  if (!input.postId.startsWith('local_')) {
    enqueueSupabaseSync({
      id: `cmt_${localComment.id}`,
      kind: 'community_comment',
      payload,
      localId: localComment.id,
    });
  }

  const { password_hash: _pw, ...clean } = localComment;
  return { ok: true, comment: clean, isLocalFallback: true };
}

export async function deletePostComment(
  commentId: string,
  password: string,
): Promise<{ ok: boolean; error?: string }> {
  const passwordHash = await hashCommunityPassword(password);

  if (commentId.startsWith('local_')) {
    const existing = readJsonLs<LocalStoredComment[]>(LS_KEYS.LOCAL_COMMENTS, []);
    const target = existing.find((c) => c.id === commentId);
    if (!target) return { ok: false, error: 'NOT_FOUND' };
    if (target.password_hash !== passwordHash) {
      return { ok: false, error: 'WRONG_PASSWORD' };
    }
    writeJsonLs(
      LS_KEYS.LOCAL_COMMENTS,
      existing.filter((c) => c.id !== commentId),
    );
    return { ok: true };
  }

  const res = await supabaseRpc<boolean>('delete_community_comment', {
    p_id: commentId,
    p_password_hash: passwordHash,
  });
  if (!res.ok) {
    return { ok: false, error: res.fromFallback ? 'OFFLINE_FALLBACK' : res.error || 'RPC_FAILED' };
  }
  if (res.data !== true) {
    return { ok: false, error: 'WRONG_PASSWORD' };
  }
  return { ok: true };
}

export async function recordPostView(postId: string): Promise<void> {
  if (postId.startsWith('local_')) return;
  await supabaseRpc('increment_post_views', { p_id: postId }, 2500);
}

export async function likeCommunityPost(postId: string, currentLikes: number): Promise<number> {
  const likedIds = readJsonLs<string[]>(LS_KEYS.LIKED_POSTS, []);
  if (likedIds.includes(postId)) {
    return currentLikes;
  }
  writeJsonLs(LS_KEYS.LIKED_POSTS, [...likedIds, postId]);

  if (!postId.startsWith('local_')) {
    const res = await supabaseRpc<number>('increment_post_likes', { p_id: postId });
    if (res.ok && typeof res.data === 'number') {
      return res.data;
    }
  }
  return currentLikes + 1;
}

export function hasLikedPost(postId: string): boolean {
  return readJsonLs<string[]>(LS_KEYS.LIKED_POSTS, []).includes(postId);
}

export async function fetchCommunityRankings(): Promise<{
  rankings: GlobalRankingEntry[];
  fromFallback: boolean;
}> {
  const res = await supabaseRestGet<GlobalRankingEntry[]>(
    'rankings?select=*&order=score.desc,ranked_wins.desc,updated_at.desc&limit=100',
  );
  if (res.ok && Array.isArray(res.data)) {
    const merged = res.data.length > 0 ? res.data : DEFAULT_RANKINGS_SEED;
    writeJsonLs(LS_KEYS.CACHED_RANKINGS, merged);
    return { rankings: merged, fromFallback: false };
  }
  const cached = readJsonLs<GlobalRankingEntry[]>(LS_KEYS.CACHED_RANKINGS, []);
  return {
    rankings: cached.length > 0 ? cached : DEFAULT_RANKINGS_SEED,
    fromFallback: true,
  };
}

export async function fetchCommunityGuilds(): Promise<{
  guilds: CommunityGuildItem[];
  fromFallback: boolean;
}> {
  const res = await supabaseRestGet<CommunityGuildItem[]>(
    'guilds?select=*&order=member_count.desc,created_at.asc&limit=60',
  );
  if (res.ok && Array.isArray(res.data) && res.data.length > 0) {
    writeJsonLs(LS_KEYS.CACHED_GUILDS, res.data);
    return { guilds: res.data, fromFallback: false };
  }
  const cached = readJsonLs<CommunityGuildItem[]>(LS_KEYS.CACHED_GUILDS, []);
  return {
    guilds: cached.length > 0 ? cached : DEFAULT_GUILDS_FALLBACK,
    fromFallback: true,
  };
}
