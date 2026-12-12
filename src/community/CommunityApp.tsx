import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Compass,
  Edit3,
  Eye,
  Heart,
  ImagePlus,
  Languages,
  Lock,
  MessageSquare,
  RefreshCw,
  Search,
  Share2,
  Shield,
  Sparkles,
  Trash2,
  Trophy,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  HERO_LANGUAGES,
  HeroLanguage,
  getLanguageMeta,
  useHeroLanguage,
} from '../i18n/heroLang';
import {
  getTranslateUiLabels,
  useAutoTranslatedText,
} from '../lib/autoTranslate';
import { getSnsLogoUrl } from '../hearthstone/components/SnsHeroArtKit';
import {
  SUPABASE_STATUS_EVENT,
  SupabaseCircuitStatus,
  flushSupabaseSyncQueue,
  getSupabaseCircuitStatus,
  probeSupabaseHealth,
  uploadCommunityImage,
} from '../lib/supabaseClient';
import {
  CommunityCategory,
  CommunityComment,
  CommunityGuildItem,
  CommunityPost,
  GlobalRankingEntry,
  createCommunityPost,
  createPostComment,
  deleteCommunityPost,
  deletePostComment,
  fetchCommunityGuilds,
  fetchCommunityPostBySlugOrId,
  fetchCommunityPosts,
  fetchCommunityRankings,
  fetchPostComments,
  getGuideLocalFallbackUrl,
  getPostImagesForLanguage,
  getSavedNickname,
  hasLikedPost,
  likeCommunityPost,
  recordPostView,
  updateCommunityPost,
} from './communityService';

type ActiveHubTab = 'board' | 'rankings' | 'guilds';

function formatInlineMarkdown(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      return (
        <strong key={i} className="font-extrabold text-amber-200">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
      return <code key={i}>{tok.slice(1, -1)}</code>;
    }
    return <React.Fragment key={i}>{tok}</React.Fragment>;
  });
}

function SafeMarkdownBody({ content }: { content: string }) {
  const lines = useMemo(() => content.split('\n'), [content]);
  const elements: React.ReactNode[] = [];
  let listItems: { ordered: boolean; text: string }[] = [];

  const flushList = (keyBase: number) => {
    if (listItems.length === 0) return;
    const isOrdered = listItems[0].ordered;
    const Tag = isOrdered ? 'ol' : 'ul';
    elements.push(
      <Tag key={`list_${keyBase}`}>
        {listItems.map((item, idx) => (
          <li key={idx}>{formatInlineMarkdown(item.text)}</li>
        ))}
      </Tag>,
    );
    listItems = [];
  };

  lines.forEach((raw, idx) => {
    const line = raw.trim();
    if (!line) {
      flushList(idx);
      return;
    }
    if (line.startsWith('## ')) {
      flushList(idx);
      elements.push(<h2 key={idx}>{formatInlineMarkdown(line.slice(3))}</h2>);
      return;
    }
    if (line.startsWith('### ')) {
      flushList(idx);
      elements.push(<h3 key={idx}>{formatInlineMarkdown(line.slice(4))}</h3>);
      return;
    }
    if (line.startsWith('- ') || line.startsWith('* ')) {
      if (listItems.length > 0 && listItems[0].ordered) flushList(idx);
      listItems.push({ ordered: false, text: line.slice(2) });
      return;
    }
    const olMatch = line.match(/^\d+\.\s+(.+)$/);
    if (olMatch) {
      if (listItems.length > 0 && !listItems[0].ordered) flushList(idx);
      listItems.push({ ordered: true, text: olMatch[1] });
      return;
    }
    flushList(idx);
    elements.push(<p key={idx}>{formatInlineMarkdown(line)}</p>);
  });
  flushList(lines.length);

  return <div className="comm-markdown text-sm sm:text-[15px]">{elements}</div>;
}

function formatDateLabel(iso: string, isKo: boolean): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
    return d.toLocaleDateString(isKo ? 'ko-KR' : 'en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(0, 10);
  }
}

function resolveBasePostText(post: CommunityPost, lang: HeroLanguage): {
  title: string;
  summary: string;
  body: string;
  shouldAutoTranslate: boolean;
} {
  if (post.is_official_guide) {
    if (lang === 'ko') {
      return {
        title: post.title_ko,
        summary: post.summary_ko || '',
        body: post.body_ko,
        shouldAutoTranslate: false,
      };
    }
    if (lang === 'en') {
      return {
        title: post.title_en || post.title_ko,
        summary: post.summary_en || post.summary_ko || '',
        body: post.body_en || post.body_ko,
        shouldAutoTranslate: false,
      };
    }
    return {
      title: post.title_en || post.title_ko,
      summary: post.summary_en || post.summary_ko || '',
      body: post.body_en || post.body_ko,
      shouldAutoTranslate: true,
    };
  }
  return {
    title: post.title_ko || post.title_en || '',
    summary: post.summary_ko || post.summary_en || '',
    body: post.body_ko || post.body_en || '',
    shouldAutoTranslate: true,
  };
}

const GuideFeedCard: React.FC<{
  guide: CommunityPost;
  lang: HeroLanguage;
  isKo: boolean;
  tr: (ko: string, en: string) => string;
  onOpen: (post: CommunityPost) => void;
}> = ({ guide, lang, isKo, tr, onOpen }) => {
  const imgs = getPostImagesForLanguage(guide, isKo);
  const thumb = imgs[0];
  const base = resolveBasePostText(guide, lang);
  const [showOriginal, setShowOriginal] = useState(false);

  const titleTx = useAutoTranslatedText(base.title, lang, base.shouldAutoTranslate);
  const summaryTx = useAutoTranslatedText(base.summary, lang, base.shouldAutoTranslate);
  const labels = getTranslateUiLabels(lang);

  useEffect(() => {
    setShowOriginal(false);
  }, [guide.id, lang]);

  const hasTranslation = titleTx.isTranslated || summaryTx.isTranslated;
  const displayTitle =
    hasTranslation && !showOriginal && titleTx.translatedText ? titleTx.translatedText : base.title;
  const displaySummary =
    hasTranslation && !showOriginal && summaryTx.translatedText
      ? summaryTx.translatedText
      : base.summary;

  return (
    <article
      data-testid={`guide-card-${guide.guide_key || guide.slug}`}
      className="comm-sanctuary-card group flex flex-col overflow-hidden rounded-xl transition hover:-translate-y-0.5"
    >
      {thumb && (
        <button
          type="button"
          onClick={() => onOpen(guide)}
          className="relative aspect-video w-full cursor-pointer overflow-hidden bg-black/50"
        >
          <img
            src={thumb}
            alt={displayTitle}
            loading="lazy"
            onError={(e) => {
              const fb = getGuideLocalFallbackUrl(thumb);
              if (fb !== thumb && e.currentTarget.dataset.fb !== '1') {
                e.currentTarget.dataset.fb = '1';
                e.currentTarget.src = fb;
              }
            }}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
          <span className="absolute left-2 top-2 rounded-md border border-amber-300/70 bg-[#090d16]/85 px-2 py-0.5 text-[10px] font-extrabold text-amber-300">
            {tr('공식 가이드', 'OFFICIAL GUIDE')}
          </span>
        </button>
      )}
      <div className="flex flex-1 flex-col p-4">
        <button
          type="button"
          onClick={() => onOpen(guide)}
          className="text-left cursor-pointer"
        >
          <h3 className="text-sm font-extrabold leading-snug text-amber-100 group-hover:text-amber-300 line-clamp-2">
            {displayTitle}
          </h3>
        </button>
        <p className="mt-2 flex-1 text-xs leading-relaxed text-stone-300 line-clamp-3">
          {displaySummary}
        </p>
        {hasTranslation && (
          <div className="mt-2 flex items-center gap-2">
            <span className="rounded bg-sky-500/15 border border-sky-400/35 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
              {labels.autoTranslated}
            </span>
            <button
              type="button"
              data-testid={`toggle-original-post-${guide.slug || guide.id}`}
              onClick={() => setShowOriginal((p) => !p)}
              className="inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded border border-amber-400/40 bg-black/35 px-2 py-0.5 text-[10.5px] font-extrabold text-amber-200 hover:border-amber-300"
            >
              <Languages className="h-3 w-3" />
              <span>{showOriginal ? labels.showTranslation : labels.showOriginal}</span>
            </button>
          </div>
        )}
        <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-[11px] text-stone-400">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3.5 w-3.5" /> {guide.views}
            </span>
            <span className="inline-flex items-center gap-1">
              <Heart className="h-3.5 w-3.5 text-rose-400" /> {guide.likes}
            </span>
            <span className="inline-flex items-center gap-1">
              <MessageSquare className="h-3.5 w-3.5" /> {guide.comment_count}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpen(guide)}
            className="min-h-[36px] cursor-pointer font-extrabold text-sky-300 hover:text-sky-200"
          >
            {tr('자세히 보기 →', 'Read Guide →')}
          </button>
        </div>
      </div>
    </article>
  );
};

const UserPostRow: React.FC<{
  post: CommunityPost;
  lang: HeroLanguage;
  isKo: boolean;
  categoryLabel: string;
  tr: (ko: string, en: string) => string;
  onOpen: (post: CommunityPost) => void;
}> = ({ post, lang, isKo, categoryLabel, tr, onOpen }) => {
  const imgs = getPostImagesForLanguage(post, isKo);
  const base = resolveBasePostText(post, lang);
  const [showOriginal, setShowOriginal] = useState(false);

  const titleTx = useAutoTranslatedText(base.title, lang, base.shouldAutoTranslate);
  const summaryTx = useAutoTranslatedText(base.summary, lang, base.shouldAutoTranslate);
  const labels = getTranslateUiLabels(lang);

  useEffect(() => {
    setShowOriginal(false);
  }, [post.id, lang]);

  const hasTranslation = titleTx.isTranslated || summaryTx.isTranslated;
  const displayTitle =
    hasTranslation && !showOriginal && titleTx.translatedText ? titleTx.translatedText : base.title;
  const displaySummary =
    hasTranslation && !showOriginal && summaryTx.translatedText
      ? summaryTx.translatedText
      : base.summary;

  return (
    <article
      data-testid={`post-row-${post.slug || post.id}`}
      className="comm-sanctuary-card flex flex-col gap-3 rounded-xl p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-[11px] mb-1">
          <span className="rounded bg-sky-500/20 border border-sky-400/40 px-2 py-0.5 font-extrabold text-sky-200">
            {categoryLabel}
          </span>
          {post.isLocalOnly && (
            <span className="rounded bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 font-bold text-amber-200">
              {tr('로컬 저장됨', 'Local Sync Pending')}
            </span>
          )}
          <span className="font-bold text-amber-200">{post.author_nickname}</span>
          <span className="text-stone-400">{formatDateLabel(post.created_at, isKo)}</span>
          {hasTranslation && (
            <button
              type="button"
              data-testid={`toggle-original-post-${post.slug || post.id}`}
              onClick={() => setShowOriginal((p) => !p)}
              className="inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded border border-amber-400/40 bg-black/35 px-2 py-0.5 text-[10.5px] font-extrabold text-amber-200 hover:border-amber-300"
            >
              <Languages className="h-3 w-3" />
              <span>{showOriginal ? labels.showTranslation : labels.showOriginal}</span>
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => onOpen(post)}
          className="block w-full text-left cursor-pointer"
        >
          <h3 className="truncate text-sm font-extrabold text-amber-50 hover:text-amber-300 sm:text-base">
            {displayTitle}
          </h3>
          <p className="mt-1 truncate text-xs text-stone-300">{displaySummary}</p>
        </button>
      </div>

      <div className="flex items-center justify-between gap-4 sm:justify-end shrink-0">
        {imgs[0] && (
          <img
            src={imgs[0]}
            alt=""
            onClick={() => onOpen(post)}
            className="h-14 w-20 cursor-pointer rounded-lg border border-amber-400/30 object-cover"
          />
        )}
        <div className="flex items-center gap-3 text-xs text-stone-300">
          <span className="inline-flex items-center gap-1">
            <Eye className="h-3.5 w-3.5" /> {post.views}
          </span>
          <span className="inline-flex items-center gap-1">
            <Heart className="h-3.5 w-3.5 text-rose-400" /> {post.likes}
          </span>
          <span className="inline-flex items-center gap-1">
            <MessageSquare className="h-3.5 w-3.5" /> {post.comment_count}
          </span>
        </div>
      </div>
    </article>
  );
};

const CommentItemRow: React.FC<{
  cmt: CommunityComment;
  lang: HeroLanguage;
  isKo: boolean;
  tr: (ko: string, en: string) => string;
  onDeleteRequest: (cmt: CommunityComment) => void;
}> = ({ cmt, lang, isKo, tr, onDeleteRequest }) => {
  const tx = useAutoTranslatedText(cmt.body, lang, true);

  return (
    <li
      data-testid={`comment-item-${cmt.id}`}
      className="rounded-lg border border-white/10 bg-[#0b152d]/80 p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] mb-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-extrabold text-amber-200">{cmt.author_nickname}</span>
          <span className="text-stone-400">{formatDateLabel(cmt.created_at, isKo)}</span>
          {cmt.isLocalOnly && (
            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-200">
              {tr('로컬', 'Local')}
            </span>
          )}
          {tx.isTranslated && (
            <button
              type="button"
              data-testid={`comment-toggle-original-${cmt.id}`}
              onClick={tx.toggleOriginal}
              className="inline-flex min-h-[26px] cursor-pointer items-center gap-1 rounded border border-amber-400/40 bg-black/35 px-2 py-0.5 text-[10px] font-extrabold text-amber-200 hover:border-amber-300"
            >
              <Languages className="h-3 w-3" />
              <span>{tx.showOriginal ? tx.labels.showTranslation : tx.labels.showOriginal}</span>
            </button>
          )}
        </div>
        <button
          type="button"
          data-testid={`comment-delete-btn-${cmt.id}`}
          onClick={() => onDeleteRequest(cmt)}
          className="min-h-[36px] min-w-[44px] cursor-pointer text-[11px] font-bold text-rose-300 hover:text-rose-200"
        >
          {tr('삭제', 'Delete')}
        </button>
      </div>
      <p className="whitespace-pre-wrap text-xs leading-relaxed text-stone-200">
        {tx.displayText}
      </p>
    </li>
  );
};

const PostDetailHeaderAndBody: React.FC<{
  post: CommunityPost;
  lang: HeroLanguage;
  isKo: boolean;
  categoryLabel: string;
  tr: (ko: string, en: string) => string;
  onImageClick: (src: string) => void;
}> = ({ post, lang, isKo, categoryLabel, tr, onImageClick }) => {
  const base = resolveBasePostText(post, lang);
  const [showOriginal, setShowOriginal] = useState(false);

  const titleTx = useAutoTranslatedText(base.title, lang, base.shouldAutoTranslate);
  const bodyTx = useAutoTranslatedText(base.body, lang, base.shouldAutoTranslate);
  const labels = getTranslateUiLabels(lang);

  useEffect(() => {
    setShowOriginal(false);
  }, [post.id, lang]);

  const hasTranslation = titleTx.isTranslated || bodyTx.isTranslated;
  const displayTitle =
    hasTranslation && !showOriginal && titleTx.translatedText ? titleTx.translatedText : base.title;
  const displayBody =
    hasTranslation && !showOriginal && bodyTx.translatedText ? bodyTx.translatedText : base.body;

  const galleryImgs = getPostImagesForLanguage(post, isKo);

  return (
    <>
      <div>
        <div className="flex flex-wrap items-center gap-2 text-xs mb-2">
          <span className="rounded bg-amber-400/20 border border-amber-300/50 px-2.5 py-0.5 font-extrabold text-amber-300">
            {categoryLabel}
          </span>
          <span className="font-bold text-amber-100">{post.author_nickname}</span>
          <span className="text-stone-400">{formatDateLabel(post.created_at, isKo)}</span>
          <span className="text-stone-400">· {tr('조회', 'Views')} {post.views}</span>
          {(titleTx.isTranslating || bodyTx.isTranslating) && (
            <span className="rounded bg-sky-500/20 px-2 py-0.5 text-[11px] font-bold text-sky-200">
              {labels.translating}
            </span>
          )}
          {hasTranslation && (
            <button
              type="button"
              data-testid="detail-toggle-original-btn"
              onClick={() => setShowOriginal((p) => !p)}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300/55 bg-black/45 px-2.5 py-1 text-xs font-extrabold text-amber-200 hover:border-amber-200"
            >
              <Languages className="h-3.5 w-3.5" />
              <span>{showOriginal ? labels.showTranslation : labels.showOriginal}</span>
            </button>
          )}
        </div>
        <h1 className="text-xl font-extrabold leading-snug text-amber-100 sm:text-2xl">
          {displayTitle}
        </h1>
      </div>

      {galleryImgs.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {galleryImgs.map((src, idx) => (
            <button
              key={`${src}_${idx}`}
              type="button"
              onClick={() => onImageClick(src)}
              className="group relative overflow-hidden rounded-xl border border-amber-400/35 bg-black/50 cursor-pointer"
            >
              <img
                src={src}
                alt={`${displayTitle} - ${idx + 1}`}
                data-testid={`detail-image-${idx}`}
                onError={(e) => {
                  const fb = getGuideLocalFallbackUrl(src);
                  if (fb !== src && e.currentTarget.dataset.fb !== '1') {
                    e.currentTarget.dataset.fb = '1';
                    e.currentTarget.src = fb;
                  }
                }}
                className="aspect-video w-full object-cover transition duration-300 group-hover:scale-[1.02]"
              />
            </button>
          ))}
        </div>
      )}

      <SafeMarkdownBody content={displayBody} />
    </>
  );
};

export const CommunityApp: React.FC = () => {
  const { lang, isKo, setLang, tr } = useHeroLanguage();
  const [langMenuOpen, setLangMenuOpen] = useState(false);

  const [circuitStatus, setCircuitStatus] = useState<SupabaseCircuitStatus>(() =>
    getSupabaseCircuitStatus(),
  );

  const [activeTab, setActiveTab] = useState<ActiveHubTab>(() => {
    if (typeof window !== 'undefined') {
      const tab = new URLSearchParams(window.location.search).get('tab');
      if (tab === 'rankings' || tab === 'guilds') return tab;
    }
    return 'board';
  });

  const [category, setCategory] = useState<CommunityCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [isFallbackMode, setIsFallbackMode] = useState(false);

  // Detail state
  const [selectedPost, setSelectedPost] = useState<CommunityPost | null>(null);
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [likedLocal, setLikedLocal] = useState(false);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

  // Write / Edit modal
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<CommunityPost | null>(null);
  const [draftCategory, setDraftCategory] = useState<CommunityCategory>('free');
  const [draftNickname, setDraftNickname] = useState(() => getSavedNickname());
  const [draftPassword, setDraftPassword] = useState('');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftImages, setDraftImages] = useState<string[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [submittingPost, setSubmittingPost] = useState(false);
  const [composerNotice, setComposerNotice] = useState<string | null>(null);

  // Comment composer
  const [cmtNickname, setCmtNickname] = useState(() => getSavedNickname());
  const [cmtPassword, setCmtPassword] = useState('');
  const [cmtBody, setCmtBody] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentNotice, setCommentNotice] = useState<string | null>(null);

  // Password confirmation modal (for post delete or comment delete)
  const [pwPrompt, setPwPrompt] = useState<{
    mode: 'delete_post' | 'delete_comment';
    targetId: string;
    label: string;
  } | null>(null);
  const [pwPromptInput, setPwPromptInput] = useState('');
  const [pwPromptError, setPwPromptError] = useState<string | null>(null);
  const [pwPromptBusy, setPwPromptBusy] = useState(false);

  // Rankings & Guilds
  const [rankings, setRankings] = useState<GlobalRankingEntry[]>([]);
  const [loadingRankings, setLoadingRankings] = useState(false);
  const [guilds, setGuilds] = useState<CommunityGuildItem[]>([]);
  const [loadingGuilds, setLoadingGuilds] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<SupabaseCircuitStatus>).detail;
      if (detail) setCircuitStatus(detail);
    };
    window.addEventListener(SUPABASE_STATUS_EVENT, handler);
    return () => window.removeEventListener(SUPABASE_STATUS_EVENT, handler);
  }, []);

  const loadPosts = useCallback(async () => {
    setLoadingPosts(true);
    const res = await fetchCommunityPosts(category, searchQuery);
    setPosts(res.posts);
    setIsFallbackMode(res.fromFallback);
    setCircuitStatus(getSupabaseCircuitStatus());
    setLoadingPosts(false);
  }, [category, searchQuery]);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  // Deep link ?post=<slug-or-id>
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const postParam = params.get('post');
    if (postParam) {
      void (async () => {
        const res = await fetchCommunityPostBySlugOrId(postParam);
        if (res.post) {
          setSelectedPost(res.post);
          setLikedLocal(hasLikedPost(res.post.id));
          void recordPostView(res.post.id);
        }
      })();
    }
  }, []);

  // Load comments when selectedPost changes
  const loadComments = useCallback(async (postId: string) => {
    setLoadingComments(true);
    const res = await fetchPostComments(postId);
    setComments(res.comments);
    setLoadingComments(false);
  }, []);

  useEffect(() => {
    if (selectedPost) {
      void loadComments(selectedPost.id);
    } else {
      setComments([]);
    }
  }, [selectedPost, loadComments]);

  const loadRankings = useCallback(async () => {
    setLoadingRankings(true);
    const res = await fetchCommunityRankings();
    setRankings(res.rankings);
    setIsFallbackMode((prev) => prev || res.fromFallback);
    setCircuitStatus(getSupabaseCircuitStatus());
    setLoadingRankings(false);
  }, []);

  const loadGuilds = useCallback(async () => {
    setLoadingGuilds(true);
    const res = await fetchCommunityGuilds();
    setGuilds(res.guilds);
    setIsFallbackMode((prev) => prev || res.fromFallback);
    setCircuitStatus(getSupabaseCircuitStatus());
    setLoadingGuilds(false);
  }, []);

  useEffect(() => {
    if (activeTab === 'rankings') void loadRankings();
    if (activeTab === 'guilds') void loadGuilds();
  }, [activeTab, loadRankings, loadGuilds]);

  const openPostDetail = (post: CommunityPost) => {
    setSelectedPost(post);
    setLikedLocal(hasLikedPost(post.id));
    setCommentNotice(null);
    void recordPostView(post.id);
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('post', post.slug || post.id);
        window.history.replaceState(window.history.state, '', url.toString());
      } catch {
        // ignore
      }
    }
  };

  const closePostDetail = () => {
    setSelectedPost(null);
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('post');
        window.history.replaceState(window.history.state, '', url.toString());
      } catch {
        // ignore
      }
    }
  };

  const openCreateModal = () => {
    setEditingPost(null);
    setDraftCategory('free');
    setDraftNickname(getSavedNickname());
    setDraftPassword('');
    setDraftTitle('');
    setDraftBody('');
    setDraftImages([]);
    setComposerNotice(null);
    setComposerOpen(true);
  };

  const openEditModal = (post: CommunityPost) => {
    setEditingPost(post);
    setDraftCategory(post.category);
    setDraftNickname(post.author_nickname);
    setDraftPassword('');
    setDraftTitle(isKo ? post.title_ko : post.title_en || post.title_ko);
    setDraftBody(isKo ? post.body_ko : post.body_en || post.body_ko);
    setDraftImages(post.image_urls || []);
    setComposerNotice(null);
    setComposerOpen(true);
  };

  const handleImageFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;
    setUploadingImage(true);
    setComposerNotice(null);
    try {
      const nextUrls: string[] = [];
      let usedFallback = false;
      for (const file of files.slice(0, Math.max(0, 4 - draftImages.length))) {
        const res = await uploadCommunityImage(file);
        nextUrls.push(res.url);
        if (res.isLocalFallback) usedFallback = true;
      }
      setDraftImages((prev) => [...prev, ...nextUrls].slice(0, 4));
      setCircuitStatus(getSupabaseCircuitStatus());
      if (usedFallback) {
        setComposerNotice(
          tr(
            '오프라인/저장소 폴백 모드로 로컬 압축 이미지가 첨부되었습니다.',
            'Attached locally compressed image (Storage fallback mode).',
          ),
        );
      }
    } catch {
      setComposerNotice(
        tr('이미지를 처리할 수 없습니다. 다른 파일을 선택해 주세요.', 'Could not process image file.'),
      );
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleComposerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setComposerNotice(null);
    if (!draftTitle.trim() || !draftBody.trim()) {
      setComposerNotice(tr('제목과 내용을 모두 입력해 주세요.', 'Please enter both title and content.'));
      return;
    }
    if (draftPassword.trim().length < 4) {
      setComposerNotice(
        tr('비밀번호는 4자 이상 입력해 주세요.', 'Password must be at least 4 characters.'),
      );
      return;
    }

    setSubmittingPost(true);
    try {
      if (editingPost) {
        const res = await updateCommunityPost(editingPost.id, draftPassword, {
          category: draftCategory,
          titleKo: draftTitle,
          titleEn: draftTitle,
          bodyKo: draftBody,
          bodyEn: draftBody,
          imageUrls: draftImages,
        });
        if (!res.ok) {
          setComposerNotice(
            res.error === 'WRONG_PASSWORD'
              ? tr('비밀번호가 일치하지 않습니다.', 'Incorrect password.')
              : tr('수정 중 오류가 발생했습니다.', 'Failed to update post.'),
          );
          return;
        }
        setComposerOpen(false);
        showToast(tr('게시글이 수정되었습니다.', 'Post updated successfully.'));
        await loadPosts();
        const refreshed = await fetchCommunityPostBySlugOrId(editingPost.id);
        if (refreshed.post) setSelectedPost(refreshed.post);
      } else {
        const res = await createCommunityPost({
          category: draftCategory,
          authorNickname: draftNickname || tr('엘윈모험가', 'ElwinHero'),
          password: draftPassword,
          titleKo: draftTitle,
          titleEn: draftTitle,
          bodyKo: draftBody,
          bodyEn: draftBody,
          imageUrls: draftImages,
        });
        if (!res.ok || !res.post) {
          setComposerNotice(tr('게시글 작성에 실패했습니다.', 'Failed to publish post.'));
          return;
        }
        setComposerOpen(false);
        showToast(
          res.isLocalFallback
            ? tr(
                '오프라인/로컬 폴백으로 임시 저장되었습니다. 복구 시 자동 동기화됩니다.',
                'Saved locally in fallback mode. Will auto-sync on recovery.',
              )
            : tr('게시글이 등록되었습니다!', 'Post published!'),
        );
        await loadPosts();
        openPostDetail(res.post);
      }
    } finally {
      setSubmittingPost(false);
      setCircuitStatus(getSupabaseCircuitStatus());
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPost) return;
    setCommentNotice(null);
    if (!cmtBody.trim()) {
      setCommentNotice(tr('댓글 내용을 입력해 주세요.', 'Please enter a comment.'));
      return;
    }
    if (cmtPassword.trim().length < 4) {
      setCommentNotice(
        tr('댓글 삭제용 비밀번호를 4자 이상 입력해 주세요.', 'Password (4+ chars) is required.'),
      );
      return;
    }
    setSubmittingComment(true);
    try {
      const res = await createPostComment({
        postId: selectedPost.id,
        authorNickname: cmtNickname || tr('모험가', 'Adventurer'),
        password: cmtPassword,
        body: cmtBody,
      });
      if (!res.ok || !res.comment) {
        setCommentNotice(tr('댓글 등록에 실패했습니다.', 'Failed to post comment.'));
        return;
      }
      setCmtBody('');
      setComments((prev) => [...prev, res.comment!]);
      setSelectedPost((prev) =>
        prev ? { ...prev, comment_count: prev.comment_count + 1 } : prev,
      );
      showToast(
        res.isLocalFallback
          ? tr('로컬 폴백에 댓글이 저장되었습니다.', 'Comment saved locally in fallback mode.')
          : tr('댓글이 등록되었습니다.', 'Comment added.'),
      );
    } finally {
      setSubmittingComment(false);
      setCircuitStatus(getSupabaseCircuitStatus());
    }
  };

  const handlePwPromptConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwPrompt) return;
    setPwPromptError(null);
    if (pwPromptInput.trim().length < 4) {
      setPwPromptError(tr('비밀번호 4자 이상을 입력해 주세요.', 'Enter your 4+ char password.'));
      return;
    }
    setPwPromptBusy(true);
    try {
      if (pwPrompt.mode === 'delete_post') {
        const res = await deleteCommunityPost(pwPrompt.targetId, pwPromptInput);
        if (!res.ok) {
          setPwPromptError(
            res.error === 'WRONG_PASSWORD'
              ? tr('비밀번호가 일치하지 않습니다.', 'Incorrect password.')
              : tr('삭제에 실패했습니다.', 'Delete failed.'),
          );
          return;
        }
        setPwPrompt(null);
        closePostDetail();
        await loadPosts();
        showToast(tr('게시글이 삭제되었습니다.', 'Post deleted.'));
      } else {
        const res = await deletePostComment(pwPrompt.targetId, pwPromptInput);
        if (!res.ok) {
          setPwPromptError(
            res.error === 'WRONG_PASSWORD'
              ? tr('비밀번호가 일치하지 않습니다.', 'Incorrect password.')
              : tr('댓글 삭제에 실패했습니다.', 'Failed to delete comment.'),
          );
          return;
        }
        setComments((prev) => prev.filter((c) => c.id !== pwPrompt.targetId));
        setSelectedPost((prev) =>
          prev ? { ...prev, comment_count: Math.max(0, prev.comment_count - 1) } : prev,
        );
        setPwPrompt(null);
        showToast(tr('댓글이 삭제되었습니다.', 'Comment deleted.'));
      }
    } finally {
      setPwPromptBusy(false);
    }
  };

  const handleLikePost = async () => {
    if (!selectedPost || likedLocal) return;
    setLikedLocal(true);
    const nextLikes = await likeCommunityPost(selectedPost.id, selectedPost.likes);
    setSelectedPost((prev) => (prev ? { ...prev, likes: nextLikes } : prev));
    setPosts((prev) =>
      prev.map((p) => (p.id === selectedPost.id ? { ...p, likes: nextLikes } : p)),
    );
  };

  const handleManualReconnect = async () => {
    const ok = await probeSupabaseHealth();
    if (ok) {
      const flushed = await flushSupabaseSyncQueue();
      showToast(
        flushed > 0
          ? tr(`서버 연결 복구 완료 (${flushed}건 동기화됨)`, `Reconnected & synced ${flushed} items`)
          : tr('Supabase 서버 연결이 정상입니다.', 'Supabase connection restored.'),
      );
      await loadPosts();
      if (activeTab === 'rankings') await loadRankings();
      if (activeTab === 'guilds') await loadGuilds();
    } else {
      showToast(
        tr('서버 응답 없음 — 로컬스토리지 단독 모드로 계속 동작합니다.', 'Server unreachable — continuing in LocalStorage mode.'),
      );
    }
    setCircuitStatus(getSupabaseCircuitStatus());
  };

  const categoryLabels: Record<CommunityCategory | 'all', { ko: string; en: string }> = {
    all: { ko: '전체', en: 'All' },
    guide: { ko: '6대 공식 가이드', en: '6 Official Guides' },
    free: { ko: '자유 게시판', en: 'General' },
    deck: { ko: '덱 공유', en: 'Decklists' },
    qna: { ko: '질문·답변', en: 'Q&A' },
    notice: { ko: '공지사항', en: 'Notices' },
  };

  const officialGuides = useMemo(
    () => posts.filter((p) => p.is_official_guide),
    [posts],
  );
  const communityPostsList = useMemo(
    () => posts.filter((p) => !p.is_official_guide),
    [posts],
  );

  const isOfflineOrDegraded = circuitStatus.isOfflineFallback || isFallbackMode;

  return (
    <div className="min-h-screen bg-[#090d16] text-[#f8ebd2] flex flex-col">
      {/* Sticky Header */}
      <header className="comm-nav-glass sticky top-0 z-40 w-full">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2 sm:px-6">
          <div className="flex items-center gap-2 sm:gap-4">
            <a href={isKo ? '/' : `/en/?lang=${lang}`} className="flex items-center gap-2 shrink-0">
              <img
                src={getSnsLogoUrl(lang)}
                alt={tr('눈히어로', 'SNSHero')}
                className="h-9 w-auto object-contain sm:h-11"
              />
            </a>
            <nav className="hidden md:flex items-center gap-4 text-xs font-extrabold text-amber-100/85">
              <a href={isKo ? '/' : '/en/'} className="hover:text-amber-300 py-2">
                {tr('홈', 'Home')}
              </a>
              <a href={`/game?lang=${lang}`} className="hover:text-amber-300 py-2">
                {tr('게임 플레이', 'Play Game')}
              </a>
              <a href={isKo ? '/community' : '/en/community/'} className="text-amber-300 border-b-2 border-amber-300 py-2">
                {tr('커뮤니티·공략', 'Community')}
              </a>
              <a href={isKo ? '/book' : '/en/book/'} className="hover:text-amber-300 py-2">
                {tr('웹소설', 'Novel')}
              </a>
              <a href={isKo ? '/webtoon' : '/en/webtoon/'} className="hover:text-amber-300 py-2">
                {tr('웹툰', 'Webtoon')}
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {/* Connection Status Pill */}
            <button
              type="button"
              data-testid="community-connection-status"
              onClick={handleManualReconnect}
              title={tr('연결 상태 확인 및 대기열 동기화', 'Check connection & sync queue')}
              className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition ${
                isOfflineOrDegraded
                  ? 'border-amber-400/60 bg-amber-950/70 text-amber-200'
                  : 'border-emerald-400/50 bg-emerald-950/60 text-emerald-200'
              }`}
            >
              {isOfflineOrDegraded ? (
                <WifiOff className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Wifi className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="hidden sm:inline">
                {isOfflineOrDegraded
                  ? tr('로컬 폴백 모드', 'Local Fallback')
                  : tr('실시간 동기화', 'Online Sync')}
              </span>
              {circuitStatus.pendingQueueCount > 0 && (
                <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] text-[#1b120b]">
                  {circuitStatus.pendingQueueCount}
                </span>
              )}
            </button>

            {/* Language Switcher */}
            <div className="relative">
              <button
                type="button"
                data-testid="community-lang-toggle"
                onClick={() => setLangMenuOpen((p) => !p)}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-amber-400/40 bg-black/55 px-3 py-1.5 text-xs font-extrabold text-amber-100 hover:border-amber-300"
              >
                <span>{getLanguageMeta(lang).flag}</span>
                <span>{getLanguageMeta(lang).shortLabel}</span>
              </button>
              {langMenuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setLangMenuOpen(false)} />
                  <div className="absolute right-0 z-50 mt-2 grid w-60 grid-cols-2 gap-1 rounded-xl border border-amber-400/40 bg-[#0d1834] p-2 shadow-2xl">
                    {HERO_LANGUAGES.map((item) => (
                      <button
                        key={item.code}
                        type="button"
                        data-testid={`community-lang-${item.code}`}
                        onClick={() => {
                          setLang(item.code);
                          setLangMenuOpen(false);
                        }}
                        className={`flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg px-2 text-left text-xs font-bold ${
                          lang === item.code
                            ? 'bg-amber-400 text-[#1b120b]'
                            : 'text-amber-100 hover:bg-white/10'
                        }`}
                      >
                        <span>{item.flag}</span>
                        <span className="truncate">{item.nativeName}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <a
              href={`/game?lang=${lang}`}
              className="comm-btn-a inline-flex min-h-[44px] items-center gap-1 rounded-full px-3.5 py-2 text-xs font-extrabold sm:px-4"
            >
              <span>{tr('출정', 'Play')}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Mobile Quick Links */}
        <div className="flex md:hidden items-center gap-2 overflow-x-auto border-t border-amber-400/15 px-3 py-1.5 text-[11px] font-bold text-amber-100/80">
          <a href={isKo ? '/' : '/en/'} className="shrink-0 px-2.5 py-2 rounded-md hover:bg-white/5">
            {tr('홈', 'Home')}
          </a>
          <a href={`/game?lang=${lang}`} className="shrink-0 px-2.5 py-2 rounded-md hover:bg-white/5">
            {tr('게임', 'Game')}
          </a>
          <a href={isKo ? '/community' : '/en/community/'} className="shrink-0 px-2.5 py-2 rounded-md bg-amber-400/15 text-amber-300">
            {tr('커뮤니티', 'Community')}
          </a>
          <a href={isKo ? '/book' : '/en/book/'} className="shrink-0 px-2.5 py-2 rounded-md hover:bg-white/5">
            {tr('웹소설', 'Novel')}
          </a>
          <a href={isKo ? '/webtoon' : '/en/webtoon/'} className="shrink-0 px-2.5 py-2 rounded-md hover:bg-white/5">
            {tr('웹툰', 'Webtoon')}
          </a>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-5 sm:px-6 sm:py-8">
        {/* Hero / Title Banner */}
        <section className="comm-sanctuary-card rounded-xl p-4 sm:p-6 mb-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/10 px-3 py-1 text-[11px] font-extrabold text-amber-300 mb-2">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{tr('SNSHero 공식 커뮤니티 · 전략 백과', 'SNSHero Official Community & Strategy Hub')}</span>
              </div>
              <h1 className="text-xl font-extrabold text-amber-100 sm:text-2xl">
                {tr(
                  '눈히어로 커뮤니티 · 6대 공식 공략 · 글로벌 랭킹 & 길드',
                  'SNSHero Community · 6 Official Guides · Rankings & Guilds',
                )}
              </h1>
              <p className="mt-1 text-xs text-stone-300 sm:text-sm">
                {tr(
                  '회원가입 없이 닉네임과 비밀번호만으로 공략·덱·질문을 자유롭게 남기고, 실시간 랭킹과 길드 현황을 확인하세요.',
                  'Post guides, decks, and questions with just a nickname and password—no account required.',
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="community-write-btn"
                onClick={openCreateModal}
                className="comm-btn-c inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs sm:text-sm"
              >
                <Edit3 className="h-4 w-4" />
                <span>{tr('글쓰기', 'Write Post')}</span>
              </button>
            </div>
          </div>

          {isOfflineOrDegraded && (
            <div
              data-testid="community-fallback-banner"
              className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400/40 bg-amber-950/60 px-3 py-2 text-xs text-amber-100"
            >
              <div className="flex items-center gap-2">
                <WifiOff className="h-4 w-4 text-amber-300 shrink-0" />
                <span>
                  {tr(
                    '현재 오프라인/서버 폴백 모드입니다. 6대 공식 가이드 열람 및 로컬 게시글·댓글·이미지 작성이 중단 없이 동작하며 복구 시 자동 동기화됩니다.',
                    'Running in LocalStorage fallback mode. Official guides and local posting/commenting continue seamlessly and sync automatically upon recovery.',
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={handleManualReconnect}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-md border border-amber-300/50 bg-black/40 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-black/60"
              >
                <RefreshCw className="h-3 w-3" />
                <span>{tr('재연결 시도', 'Retry Sync')}</span>
              </button>
            </div>
          )}
        </section>

        {/* 3 Core Hub Tabs */}
        <div className="grid grid-cols-3 gap-2 mb-5" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'board'}
            data-testid="tab-board"
            onClick={() => {
              setActiveTab('board');
              closePostDetail();
            }}
            className={`flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-extrabold transition sm:text-sm ${
              activeTab === 'board'
                ? 'comm-btn-a'
                : 'border-amber-400/25 bg-[#0f1d3d]/70 text-stone-300 hover:border-amber-300/50'
            }`}
          >
            <BookOpen className="h-4 w-4 shrink-0" />
            <span className="truncate">{tr('게시판·공략', 'Board & Guides')}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'rankings'}
            data-testid="tab-rankings"
            onClick={() => {
              setActiveTab('rankings');
              closePostDetail();
            }}
            className={`flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-extrabold transition sm:text-sm ${
              activeTab === 'rankings'
                ? 'comm-btn-a'
                : 'border-amber-400/25 bg-[#0f1d3d]/70 text-stone-300 hover:border-amber-300/50'
            }`}
          >
            <Trophy className="h-4 w-4 shrink-0" />
            <span className="truncate">{tr('글로벌 랭킹', 'Rankings')}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'guilds'}
            data-testid="tab-guilds"
            onClick={() => {
              setActiveTab('guilds');
              closePostDetail();
            }}
            className={`flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-extrabold transition sm:text-sm ${
              activeTab === 'guilds'
                ? 'comm-btn-a'
                : 'border-amber-400/25 bg-[#0f1d3d]/70 text-stone-300 hover:border-amber-300/50'
            }`}
          >
            <Shield className="h-4 w-4 shrink-0" />
            <span className="truncate">{tr('길드 디렉터리', 'Guilds')}</span>
          </button>
        </div>

        {/* ================================================================
            TAB 1: BOARD & 6 OFFICIAL GUIDES
        ================================================================ */}
        {activeTab === 'board' && !selectedPost && (
          <div className="space-y-6">
            {/* Search & Category Filter */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'guide', 'free', 'deck', 'qna', 'notice'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    data-testid={`filter-cat-${cat}`}
                    onClick={() => setCategory(cat)}
                    className={`min-h-[44px] cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-extrabold transition ${
                      category === cat
                        ? 'border-amber-300 bg-amber-400 text-[#1b120b]'
                        : 'border-amber-400/25 bg-[#0f1c3a] text-stone-200 hover:border-amber-300/60'
                    }`}
                  >
                    {isKo ? categoryLabels[cat].ko : categoryLabels[cat].en}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="search"
                  data-testid="community-search-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={tr('제목·내용·태그 검색...', 'Search guides & posts...')}
                  className="min-h-[44px] w-full rounded-lg border border-amber-400/30 bg-[#0d1733] pl-9 pr-3 text-xs text-amber-50 placeholder-stone-400 focus:border-amber-300 focus:outline-none"
                />
              </div>
            </div>

            {loadingPosts ? (
              <div className="comm-sanctuary-card rounded-xl p-8 text-center text-sm text-stone-300">
                {tr('게시글과 전략 가이드를 불러오는 중...', 'Loading guides and posts...')}
              </div>
            ) : (
              <>
                {/* 6 Official Guides Showcase */}
                {officialGuides.length > 0 && (
                  <section aria-labelledby="official-guides-heading">
                    <div className="mb-3 flex items-center justify-between">
                      <h2
                        id="official-guides-heading"
                        className="flex items-center gap-2 text-base font-extrabold text-amber-300 sm:text-lg"
                      >
                        <Compass className="h-5 w-5" />
                        <span>{tr('6대 공식 전략 가이드 (실제 인게임 스크린샷)', '6 Official Strategy Guides (In-Game Screenshots)')}</span>
                      </h2>
                      <span className="text-xs font-bold text-stone-400">
                        {officialGuides.length} {tr('편', 'Guides')}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {officialGuides.map((guide) => (
                        <GuideFeedCard
                          key={guide.id}
                          guide={guide}
                          lang={lang}
                          isKo={isKo}
                          tr={tr}
                          onOpen={openPostDetail}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {/* User Community Posts */}
                <section aria-labelledby="community-feed-heading">
                  <div className="mb-3 flex items-center justify-between">
                    <h2
                      id="community-feed-heading"
                      className="text-base font-extrabold text-sky-200 sm:text-lg"
                    >
                      {tr('유저 게시판 (자유 · 덱 공유 · Q&A)', 'Player Posts (General · Decks · Q&A)')}
                    </h2>
                    <span className="text-xs text-stone-400">
                      {communityPostsList.length} {tr('건', 'posts')}
                    </span>
                  </div>

                  {communityPostsList.length === 0 ? (
                    <div className="comm-sanctuary-card rounded-xl p-8 text-center">
                      <p className="text-sm text-stone-300">
                        {tr(
                          '등록된 일반 게시글이 아직 없습니다. 첫 번째 공략·덱·질문을 남겨보세요!',
                          'No player posts yet. Be the first to share a deck or question!',
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={openCreateModal}
                        className="comm-btn-b mt-4 inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold"
                      >
                        <Edit3 className="h-4 w-4" />
                        <span>{tr('첫 글 작성하기', 'Write First Post')}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {communityPostsList.map((post) => (
                        <UserPostRow
                          key={post.id}
                          post={post}
                          lang={lang}
                          isKo={isKo}
                          categoryLabel={
                            isKo
                              ? categoryLabels[post.category].ko
                              : categoryLabels[post.category].en
                          }
                          tr={tr}
                          onOpen={openPostDetail}
                        />
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        )}

        {/* ================================================================
            POST DETAIL VIEW
        ================================================================ */}
        {activeTab === 'board' && selectedPost && (
          <article
            data-testid="post-detail-view"
            className="comm-sanctuary-card rounded-xl p-4 sm:p-7 space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <button
                type="button"
                data-testid="post-back-btn"
                onClick={closePostDetail}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-amber-400/30 bg-black/30 px-3 py-1.5 text-xs font-extrabold text-amber-200 hover:border-amber-300"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>{tr('목록으로', 'Back to List')}</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="post-like-btn"
                  onClick={handleLikePost}
                  className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-extrabold transition ${
                    likedLocal
                      ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                      : 'border-white/20 bg-black/30 text-stone-200 hover:border-rose-300'
                  }`}
                >
                  <Heart className="h-4 w-4" />
                  <span>{selectedPost.likes}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const url = window.location.href;
                    navigator.clipboard?.writeText(url).catch(() => {});
                    showToast(tr('게시글 링크가 복사되었습니다.', 'Post link copied.'));
                  }}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-white/20 bg-black/30 px-3 py-1.5 text-xs font-bold text-stone-200 hover:border-amber-300"
                >
                  <Share2 className="h-4 w-4" />
                  <span>{tr('공유', 'Share')}</span>
                </button>
                {!selectedPost.is_official_guide && (
                  <>
                    <button
                      type="button"
                      data-testid="post-edit-btn"
                      onClick={() => openEditModal(selectedPost)}
                      className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-950/50 px-3 py-1.5 text-xs font-bold text-sky-200 hover:border-sky-300"
                    >
                      <Edit3 className="h-4 w-4" />
                      <span>{tr('수정', 'Edit')}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="post-delete-btn"
                      onClick={() => {
                        setPwPrompt({
                          mode: 'delete_post',
                          targetId: selectedPost.id,
                          label: tr('게시글 삭제 비밀번호 확인', 'Confirm Password to Delete Post'),
                        });
                        setPwPromptInput('');
                        setPwPromptError(null);
                      }}
                      className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-950/50 px-3 py-1.5 text-xs font-bold text-rose-200 hover:border-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>{tr('삭제', 'Delete')}</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            <PostDetailHeaderAndBody
              post={selectedPost}
              lang={lang}
              isKo={isKo}
              categoryLabel={
                isKo
                  ? categoryLabels[selectedPost.category].ko
                  : categoryLabels[selectedPost.category].en
              }
              tr={tr}
              onImageClick={setLightboxImg}
            />

            {/* Play CTA Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/35 bg-black/35 p-4">
              <p className="text-xs font-bold text-amber-100 sm:text-sm">
                {tr(
                  '지금 바로 눈히어로(/game)에 접속해 무료 3팩과 250골드를 받고 공략을 실전에 적용해 보세요!',
                  'Jump into SNSHero (/game) right now with 3 Free Packs + 250 Gold and put this guide into action!',
                )}
              </p>
              <a
                href={`/game?lang=${lang}`}
                className="comm-btn-a inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold"
              >
                <span>{tr('무료 게임 시작', 'Play Free Now')}</span>
                <ChevronRight className="h-4 w-4" />
              </a>
            </div>

            {/* Comments Section */}
            <section className="border-t border-white/10 pt-5 space-y-4">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-amber-200">
                <MessageSquare className="h-4 w-4" />
                <span>
                  {tr('댓글', 'Comments')} ({comments.length})
                </span>
              </h2>

              <form onSubmit={handleCommentSubmit} className="space-y-3 rounded-xl border border-white/10 bg-black/30 p-3.5">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    data-testid="comment-nickname-input"
                    value={cmtNickname}
                    onChange={(e) => setCmtNickname(e.target.value)}
                    placeholder={tr('닉네임 (예: 엘윈기사)', 'Nickname')}
                    maxLength={24}
                    className="min-h-[44px] rounded-lg border border-amber-400/25 bg-[#090d16] px-3 text-xs text-amber-50 placeholder-stone-400 focus:border-amber-300 focus:outline-none"
                  />
                  <input
                    type="password"
                    data-testid="comment-password-input"
                    value={cmtPassword}
                    onChange={(e) => setCmtPassword(e.target.value)}
                    placeholder={tr('비밀번호 (삭제용 4자+)', 'Password (4+ chars)')}
                    className="min-h-[44px] rounded-lg border border-amber-400/25 bg-[#090d16] px-3 text-xs text-amber-50 placeholder-stone-400 focus:border-amber-300 focus:outline-none"
                  />
                </div>
                <textarea
                  data-testid="comment-body-input"
                  value={cmtBody}
                  onChange={(e) => setCmtBody(e.target.value)}
                  rows={2}
                  placeholder={tr('공략 후기나 질문을 남겨주세요...', 'Share feedback or ask a question...')}
                  className="w-full rounded-lg border border-amber-400/25 bg-[#090d16] p-3 text-xs text-amber-50 placeholder-stone-400 focus:border-amber-300 focus:outline-none"
                />
                {commentNotice && <p className="text-xs font-bold text-rose-300">{commentNotice}</p>}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    data-testid="comment-submit-btn"
                    disabled={submittingComment}
                    className="comm-btn-b min-h-[44px] cursor-pointer rounded-lg px-4 py-2 text-xs font-extrabold disabled:opacity-60"
                  >
                    {submittingComment ? tr('등록 중...', 'Posting...') : tr('댓글 등록', 'Post Comment')}
                  </button>
                </div>
              </form>

              {loadingComments ? (
                <p className="text-xs text-stone-400">{tr('댓글을 불러오는 중...', 'Loading comments...')}</p>
              ) : comments.length === 0 ? (
                <p className="text-xs text-stone-400">
                  {tr('아직 댓글이 없습니다. 첫 댓글을 남겨보세요!', 'No comments yet.')}
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {comments.map((cmt) => (
                    <CommentItemRow
                      key={cmt.id}
                      cmt={cmt}
                      lang={lang}
                      isKo={isKo}
                      tr={tr}
                      onDeleteRequest={(target) => {
                        setPwPrompt({
                          mode: 'delete_comment',
                          targetId: target.id,
                          label: tr('댓글 삭제 비밀번호 확인', 'Confirm Password to Delete Comment'),
                        });
                        setPwPromptInput('');
                        setPwPromptError(null);
                      }}
                    />
                  ))}
                </ul>
              )}
            </section>
          </article>
        )}

        {/* ================================================================
            TAB 2: GLOBAL RANKINGS
        ================================================================ */}
        {activeTab === 'rankings' && (
          <section className="comm-sanctuary-card rounded-xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-amber-300">
                  <Trophy className="h-5 w-5" />
                  <span>{tr('SNSHero 공식 글로벌 랭킹 TOP 100', 'SNSHero Global Leaderboard TOP 100')}</span>
                </h2>
                <p className="text-xs text-stone-300 mt-0.5">
                  {tr(
                    '실시간 랭킹대전 승수 · 등급 · 보가트 정복 · 카단의 여정 진행도를 합산한 공식 순위입니다.',
                    'Official rankings combining Ranked wins, Ladder tier, Bogart mastery, and Story progression.',
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={loadRankings}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-amber-400/35 bg-black/35 px-3 py-1.5 text-xs font-bold text-amber-200 hover:border-amber-300"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{tr('새로고침', 'Refresh')}</span>
              </button>
            </div>

            {loadingRankings ? (
              <p className="py-8 text-center text-sm text-stone-300">
                {tr('글로벌 랭킹을 불러오는 중...', 'Loading rankings...')}
              </p>
            ) : rankings.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-black/30 p-8 text-center">
                <p className="text-sm text-stone-300">
                  {tr(
                    '아직 등록된 랭킹 데이터가 없습니다. /game 에서 첫 대전 또는 스토리 플레이 후 자동으로 랭킹에 등재됩니다!',
                    'No ranked entries yet. Play a match in /game to register on the Global Leaderboard!',
                  )}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-amber-400/25 text-amber-300">
                      <th className="py-2.5 pr-2">#</th>
                      <th className="py-2.5 pr-3">{tr('모험가', 'Player')}</th>
                      <th className="py-2.5 pr-3">{tr('등급', 'Tier')}</th>
                      <th className="py-2.5 pr-3">{tr('랭킹 전적', 'Ranked')}</th>
                      <th className="py-2.5 pr-3">{tr('여정', 'Story')}</th>
                      <th className="py-2.5 text-right">{tr('점수', 'Score')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rankings.map((row, idx) => (
                      <tr key={row.peer_id} className="border-b border-white/10 hover:bg-white/5">
                        <td className="py-2.5 pr-2 font-extrabold text-amber-300">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 pr-3 font-bold text-amber-50">
                          <span className="mr-1.5">{row.badge_icon || '⚔️'}</span>
                          {row.guild_tag && (
                            <span className="mr-1.5 rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] text-sky-200">
                              [{row.guild_tag}]
                            </span>
                          )}
                          <span>{row.nickname}</span>
                        </td>
                        <td className="py-2.5 pr-3 text-sky-200">
                          {row.rank_tier === 0
                            ? tr('전설', 'Legend')
                            : `${row.rank_tier}${tr('급', '')}`}{' '}
                          ★{row.rank_stars}
                        </td>
                        <td className="py-2.5 pr-3 text-stone-200">
                          {row.ranked_wins}{tr('승', 'W')} {row.ranked_losses}{tr('패', 'L')} ({Number(row.win_rate || 0).toFixed(0)}%)
                        </td>
                        <td className="py-2.5 pr-3 text-stone-300">
                          EP.{row.journey_episode}
                          {row.journey_reincarnation > 0 ? ` (R${row.journey_reincarnation})` : ''}
                        </td>
                        <td className="py-2.5 text-right font-extrabold text-amber-300">
                          {row.score.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* ================================================================
            TAB 3: GUILD DIRECTORY
        ================================================================ */}
        {activeTab === 'guilds' && (
          <section className="comm-sanctuary-card rounded-xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-amber-300">
                  <Shield className="h-5 w-5" />
                  <span>{tr('SNSHero 공식 · 유저 길드 디렉터리', 'SNSHero Official & Player Guilds')}</span>
                </h2>
                <p className="text-xs text-stone-300 mt-0.5">
                  {tr(
                    '게임 내 LIVE 채팅 위젯에서 길드에 가입하거나 새 길드를 창설하면 영구 저장 및 길드 채팅이 연동됩니다.',
                    'Join or create a guild in the in-game LIVE Chat widget for persistent membership and guild chat.',
                  )}
                </p>
              </div>
              <a
                href={`/game?lang=${lang}`}
                className="comm-btn-b inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold"
              >
                <span>{tr('게임에서 길드 가입', 'Join in /game')}</span>
                <ChevronRight className="h-4 w-4" />
              </a>
            </div>

            {loadingGuilds ? (
              <p className="py-8 text-center text-sm text-stone-300">
                {tr('길드 목록을 불러오는 중...', 'Loading guilds...')}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {guilds.map((g) => (
                  <div
                    key={g.id}
                    data-testid={`guild-card-${g.id}`}
                    className="rounded-xl border border-amber-400/30 bg-[#0c1836]/90 p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-2xl">{g.icon || '🛡️'}</span>
                          <div>
                            <h3 className="text-sm font-extrabold text-amber-100 sm:text-base">
                              {g.name}
                            </h3>
                            <span className="inline-block rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                              [{g.tag}]
                            </span>
                          </div>
                        </div>
                        <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 text-xs font-bold text-sky-200">
                          {g.member_count} {tr('명', 'Members')}
                        </span>
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-stone-300">
                        {isKo ? g.description_ko : g.description_en || g.description_ko}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-amber-400/20 bg-[#060911] px-4 py-8 text-center text-xs text-stone-400">
        <div className="mx-auto max-w-4xl space-y-3">
          <div className="flex flex-wrap justify-center gap-4 font-bold text-stone-300">
            <a href={isKo ? '/' : '/en/'} className="hover:text-amber-300 py-1">
              {tr('공식 홈', 'Home')}
            </a>
            <a href={`/game?lang=${lang}`} className="hover:text-amber-300 py-1">
              {tr('게임 시작', 'Play Game')}
            </a>
            <a href={isKo ? '/community' : '/en/community/'} className="hover:text-amber-300 py-1">
              {tr('커뮤니티·6대 공략', 'Community & Guides')}
            </a>
            <a href={isKo ? '/wiki/tip' : '/en/wiki/tip/'} className="hover:text-amber-300 py-1">
              {tr('위키 공략집', 'Wiki Guide')}
            </a>
            <a href={isKo ? '/book' : '/en/book/'} className="hover:text-amber-300 py-1">
              {tr('웹소설', 'Novel')}
            </a>
            <a href={isKo ? '/webtoon' : '/en/webtoon/'} className="hover:text-amber-300 py-1">
              {tr('웹툰', 'Webtoon')}
            </a>
            <a href={isKo ? '/license' : `/license?lang=${lang}`} className="hover:text-amber-300 py-1">
              {tr('라이선스·개인정보', 'License & Privacy')}
            </a>
          </div>
          <p className="text-[11px] text-stone-500">
            © SNSHero (snshero.com) — {tr('엘윈마을과 카단의 여정 공식 커뮤니티', "Heroes of Elwin Village Official Community")}
          </p>
        </div>
      </footer>

      {/* Write / Edit Post Modal */}
      {composerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm">
          <div
            data-testid="composer-modal"
            className="comm-sanctuary-card max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-xl p-4 sm:p-6"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
              <h2 className="text-base font-extrabold text-amber-200 sm:text-lg">
                {editingPost ? tr('게시글 수정', 'Edit Post') : tr('새 게시글 작성', 'Write New Post')}
              </h2>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-lg text-stone-300 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleComposerSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <select
                  data-testid="composer-category"
                  value={draftCategory}
                  onChange={(e) => setDraftCategory(e.target.value as CommunityCategory)}
                  className="min-h-[44px] rounded-lg border border-amber-400/30 bg-[#090d16] px-3 text-xs font-bold text-amber-50"
                >
                  <option value="free">{tr('자유 게시판', 'General')}</option>
                  <option value="deck">{tr('덱 공유', 'Decklists')}</option>
                  <option value="qna">{tr('질문·답변', 'Q&A')}</option>
                  <option value="guide">{tr('유저 공략', 'User Guide')}</option>
                </select>
                <input
                  type="text"
                  data-testid="composer-nickname"
                  value={draftNickname}
                  onChange={(e) => setDraftNickname(e.target.value)}
                  disabled={Boolean(editingPost)}
                  placeholder={tr('닉네임', 'Nickname')}
                  maxLength={24}
                  className="min-h-[44px] rounded-lg border border-amber-400/30 bg-[#090d16] px-3 text-xs text-amber-50 placeholder-stone-400 disabled:opacity-60"
                />
                <input
                  type="password"
                  data-testid="composer-password"
                  value={draftPassword}
                  onChange={(e) => setDraftPassword(e.target.value)}
                  placeholder={
                    editingPost
                      ? tr('작성 시 비밀번호 입력', 'Author password')
                      : tr('비밀번호 (4자 이상)', 'Password (4+ chars)')
                  }
                  className="min-h-[44px] rounded-lg border border-amber-400/30 bg-[#090d16] px-3 text-xs text-amber-50 placeholder-stone-400"
                />
              </div>

              <input
                type="text"
                data-testid="composer-title"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder={tr('제목을 입력하세요', 'Post title')}
                maxLength={120}
                className="min-h-[44px] w-full rounded-lg border border-amber-400/30 bg-[#090d16] px-3 text-sm font-bold text-amber-50 placeholder-stone-400"
              />

              <textarea
                data-testid="composer-body"
                value={draftBody}
                onChange={(e) => setDraftBody(e.target.value)}
                rows={6}
                placeholder={tr(
                  '전략, 덱 코드, 질문 등을 자유롭게 작성하세요. (## 소제목, **강조** 지원)',
                  'Write your strategy, deck code, or question...',
                )}
                className="w-full rounded-lg border border-amber-400/30 bg-[#090d16] p-3 text-xs leading-relaxed text-amber-50 placeholder-stone-400 sm:text-sm"
              />

              {/* Image Upload */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-950/50 px-3 py-2 text-xs font-extrabold text-sky-200 hover:border-sky-300">
                    <ImagePlus className="h-4 w-4" />
                    <span>
                      {uploadingImage
                        ? tr('업로드 중...', 'Uploading...')
                        : tr(`사진 첨부 (${draftImages.length}/4)`, `Attach Image (${draftImages.length}/4)`)}
                    </span>
                    <input
                      type="file"
                      data-testid="composer-image-input"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      multiple
                      disabled={uploadingImage || draftImages.length >= 4}
                      onChange={handleImageFileSelect}
                      className="hidden"
                    />
                  </label>
                  <span className="text-[11px] text-stone-400">
                    {tr('자동 압축 · 오프라인 시 로컬 저장 폴백', 'Auto-compressed · Local fallback if offline')}
                  </span>
                </div>

                {draftImages.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {draftImages.map((imgUrl, idx) => (
                      <div key={idx} className="relative overflow-hidden rounded-lg border border-amber-400/35">
                        <img src={imgUrl} alt="" className="h-20 w-full object-cover" />
                        <button
                          type="button"
                          onClick={() =>
                            setDraftImages((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="absolute right-1 top-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-black/80 text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {composerNotice && (
                <p className="rounded-lg border border-amber-400/40 bg-amber-950/60 px-3 py-2 text-xs font-bold text-amber-200">
                  {composerNotice}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="min-h-[44px] cursor-pointer rounded-xl border border-white/20 px-4 py-2 text-xs font-bold text-stone-300 hover:bg-white/10"
                >
                  {tr('취소', 'Cancel')}
                </button>
                <button
                  type="submit"
                  data-testid="composer-submit-btn"
                  disabled={submittingPost || uploadingImage}
                  className="comm-btn-c min-h-[44px] cursor-pointer rounded-xl px-5 py-2 text-xs font-extrabold disabled:opacity-60"
                >
                  {submittingPost
                    ? tr('저장 중...', 'Saving...')
                    : editingPost
                      ? tr('수정 완료', 'Save Changes')
                      : tr('게시하기', 'Publish')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Password Confirmation Modal */}
      {pwPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm">
          <div className="comm-sanctuary-card w-full max-w-sm rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-amber-200 font-extrabold text-sm">
              <Lock className="h-4 w-4" />
              <span>{pwPrompt.label}</span>
            </div>
            <form onSubmit={handlePwPromptConfirm} className="space-y-3">
              <input
                type="password"
                data-testid="pw-prompt-input"
                autoFocus
                value={pwPromptInput}
                onChange={(e) => setPwPromptInput(e.target.value)}
                placeholder={tr('작성 시 설정한 비밀번호', 'Enter author password')}
                className="min-h-[44px] w-full rounded-lg border border-amber-400/35 bg-[#090d16] px-3 text-xs text-amber-50"
              />
              {pwPromptError && <p className="text-xs font-bold text-rose-300">{pwPromptError}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPwPrompt(null)}
                  className="min-h-[44px] cursor-pointer rounded-lg border border-white/20 px-3.5 py-2 text-xs font-bold text-stone-300"
                >
                  {tr('취소', 'Cancel')}
                </button>
                <button
                  type="submit"
                  data-testid="pw-prompt-confirm-btn"
                  disabled={pwPromptBusy}
                  className="min-h-[44px] cursor-pointer rounded-lg border border-rose-400 bg-rose-600 px-4 py-2 text-xs font-extrabold text-white"
                >
                  {pwPromptBusy ? tr('처리 중...', 'Processing...') : tr('삭제 확인', 'Confirm Delete')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Image Lightbox */}
      {lightboxImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightboxImg(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImg(null)}
            className="absolute right-4 top-4 flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full bg-white/15 text-white"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={lightboxImg}
            alt=""
            onError={(e) => {
              const fb = getGuideLocalFallbackUrl(lightboxImg);
              if (fb !== lightboxImg && e.currentTarget.dataset.fb !== '1') {
                e.currentTarget.dataset.fb = '1';
                e.currentTarget.src = fb;
              }
            }}
            className="max-h-[90vh] max-w-full rounded-xl border border-amber-400/50 object-contain"
          />
        </div>
      )}

      {/* Toast */}
      {toastMsg && (
        <div
          data-testid="community-toast"
          className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-amber-300/60 bg-[#0d1a3a]/95 px-4 py-2.5 text-xs font-extrabold text-amber-100 shadow-2xl"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
};
