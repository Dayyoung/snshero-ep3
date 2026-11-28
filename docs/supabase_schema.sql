-- ============================================================================
-- SNSHero Official Supabase Reset & Full Schema Setup
-- Project: wejvbrmytnaplxweapag (https://wejvbrmytnaplxweapag.supabase.co)
-- ============================================================================

-- 1. Reset existing public schema objects (tables, views, functions) & storage
DO $$
DECLARE
  r RECORD;
BEGIN
  -- Drop views
  FOR r IN (SELECT table_name FROM information_schema.views WHERE table_schema = 'public') LOOP
    EXECUTE 'DROP VIEW IF EXISTS public.' || quote_ident(r.table_name) || ' CASCADE';
  END LOOP;

  -- Drop tables
  FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
    EXECUTE 'DROP TABLE IF EXISTS public.' || quote_ident(r.tablename) || ' CASCADE';
  END LOOP;

  -- Drop routines/functions in public
  FOR r IN (
    SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
  ) LOOP
    EXECUTE 'DROP FUNCTION IF EXISTS public.' || quote_ident(r.proname) || '(' || r.args || ') CASCADE';
  END LOOP;
END $$;

-- Clean storage objects & old buckets/policies safely
DO $$
BEGIN
  DELETE FROM storage.objects;
  DELETE FROM storage.buckets;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'Storage cleanup fallback: %', SQLERRM;
END $$;

DO $$
DECLARE
  p RECORD;
BEGIN
  FOR p IN (
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname LIKE 'snshero_community_images_%'
  ) LOOP
    EXECUTE 'DROP POLICY IF EXISTS ' || quote_ident(p.policyname) || ' ON storage.objects';
  END LOOP;
END $$;

-- 2. Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 3. Tables (7 Core Tables)

-- 3.1 Community Posts (including 6 Official Guides & User Posts)
CREATE TABLE public.community_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE,
  category text NOT NULL CHECK (category IN ('guide', 'free', 'deck', 'qna', 'notice')),
  is_official_guide boolean NOT NULL DEFAULT false,
  guide_key text UNIQUE,
  title_ko text NOT NULL,
  title_en text,
  body_ko text NOT NULL,
  body_en text,
  summary_ko text,
  summary_en text,
  author_nickname text NOT NULL,
  author_peer_id text,
  password_hash text NOT NULL,
  image_urls jsonb NOT NULL DEFAULT '[]'::jsonb,
  image_urls_en jsonb NOT NULL DEFAULT '[]'::jsonb,
  tags text[] NOT NULL DEFAULT '{}',
  views integer NOT NULL DEFAULT 0,
  likes integer NOT NULL DEFAULT 0,
  comment_count integer NOT NULL DEFAULT 0,
  pinned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.2 Community Comments
CREATE TABLE public.community_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  author_nickname text NOT NULL,
  author_peer_id text,
  password_hash text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.3 Game Saves (LocalStorage Primary + Cloud Backup & Recovery Code)
CREATE TABLE public.game_saves (
  peer_id text PRIMARY KEY,
  recovery_code text UNIQUE,
  nickname text NOT NULL,
  level integer NOT NULL DEFAULT 1,
  gold integer NOT NULL DEFAULT 0,
  dust integer NOT NULL DEFAULT 0,
  packs integer NOT NULL DEFAULT 0,
  rank_tier integer NOT NULL DEFAULT 25,
  rank_stars integer NOT NULL DEFAULT 0,
  ranked_wins integer NOT NULL DEFAULT 0,
  ranked_losses integer NOT NULL DEFAULT 0,
  journey_episode integer NOT NULL DEFAULT 1,
  journey_reincarnation integer NOT NULL DEFAULT 0,
  bogart_wins integer NOT NULL DEFAULT 0,
  bogart_net_gold integer NOT NULL DEFAULT 0,
  profile_json jsonb NOT NULL,
  collection_json jsonb NOT NULL,
  golden_collection_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  decks_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  quests_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  pity_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  client_updated_at bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.4 Global Rankings
CREATE TABLE public.rankings (
  peer_id text PRIMARY KEY,
  nickname text NOT NULL,
  badge_icon text NOT NULL DEFAULT '⚔️',
  title_text text NOT NULL DEFAULT '',
  guild_id text,
  guild_tag text,
  rank_tier integer NOT NULL DEFAULT 25,
  rank_stars integer NOT NULL DEFAULT 0,
  ranked_wins integer NOT NULL DEFAULT 0,
  ranked_losses integer NOT NULL DEFAULT 0,
  win_rate numeric(5,2) NOT NULL DEFAULT 0,
  bogart_wins integer NOT NULL DEFAULT 0,
  bogart_net_gold integer NOT NULL DEFAULT 0,
  journey_episode integer NOT NULL DEFAULT 1,
  journey_reincarnation integer NOT NULL DEFAULT 0,
  score integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.5 Guilds
CREATE TABLE public.guilds (
  id text PRIMARY KEY,
  name text NOT NULL,
  tag text NOT NULL,
  icon text NOT NULL DEFAULT '🛡️',
  description_ko text NOT NULL DEFAULT '',
  description_en text NOT NULL DEFAULT '',
  created_by text,
  member_count integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.6 Guild Members
CREATE TABLE public.guild_members (
  guild_id text NOT NULL REFERENCES public.guilds(id) ON DELETE CASCADE,
  peer_id text NOT NULL,
  nickname text NOT NULL,
  badge_icon text NOT NULL DEFAULT '⚔️',
  rank_tier integer NOT NULL DEFAULT 25,
  role text NOT NULL DEFAULT 'MEMBER',
  joined_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (guild_id, peer_id)
);

-- 3.7 Guild Messages
CREATE TABLE public.guild_messages (
  id text PRIMARY KEY,
  guild_id text NOT NULL REFERENCES public.guilds(id) ON DELETE CASCADE,
  sender_id text NOT NULL,
  sender_name text NOT NULL,
  sender_badge text NOT NULL DEFAULT '⚔️',
  sender_rank integer NOT NULL DEFAULT 25,
  guild_tag text,
  kind text NOT NULL DEFAULT 'TEXT',
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Indexes
CREATE INDEX idx_community_posts_feed ON public.community_posts (pinned DESC, created_at DESC);
CREATE INDEX idx_community_posts_category ON public.community_posts (category, created_at DESC);
CREATE INDEX idx_community_comments_post ON public.community_comments (post_id, created_at ASC);
CREATE INDEX idx_rankings_leaderboard ON public.rankings (score DESC, ranked_wins DESC, updated_at DESC);
CREATE INDEX idx_guild_messages_recent ON public.guild_messages (guild_id, created_at DESC);
CREATE INDEX idx_guild_members_peer ON public.guild_members (peer_id);

-- 5. Triggers for comment_count & member_count & updated_at
CREATE OR REPLACE FUNCTION public.tg_sync_comment_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.community_posts
      SET comment_count = GREATEST(0, comment_count + 1)
      WHERE id = NEW.post_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.community_posts
      SET comment_count = GREATEST(0, comment_count - 1)
      WHERE id = OLD.post_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_community_comments_count
AFTER INSERT OR DELETE ON public.community_comments
FOR EACH ROW EXECUTE FUNCTION public.tg_sync_comment_count();

CREATE OR REPLACE FUNCTION public.tg_sync_guild_member_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.guilds
      SET member_count = (SELECT COUNT(*)::integer FROM public.guild_members WHERE guild_id = NEW.guild_id),
          updated_at = now()
      WHERE id = NEW.guild_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.guilds
      SET member_count = GREATEST(1, (SELECT COUNT(*)::integer FROM public.guild_members WHERE guild_id = OLD.guild_id)),
          updated_at = now()
      WHERE id = OLD.guild_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_guild_members_count
AFTER INSERT OR DELETE ON public.guild_members
FOR EACH ROW EXECUTE FUNCTION public.tg_sync_guild_member_count();

-- 6. SECURITY DEFINER RPC Functions (Password-verified edits/deletes & counters)
CREATE OR REPLACE FUNCTION public.update_community_post(
  p_id uuid,
  p_password_hash text,
  p_title_ko text,
  p_title_en text,
  p_body_ko text,
  p_body_en text,
  p_category text,
  p_image_urls jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated integer;
BEGIN
  IF p_category NOT IN ('guide', 'free', 'deck', 'qna', 'notice') THEN
    RETURN false;
  END IF;
  UPDATE public.community_posts
  SET
    title_ko = COALESCE(NULLIF(trim(p_title_ko), ''), title_ko),
    title_en = COALESCE(p_title_en, title_en),
    body_ko = COALESCE(NULLIF(trim(p_body_ko), ''), body_ko),
    body_en = COALESCE(p_body_en, body_en),
    category = p_category,
    image_urls = COALESCE(p_image_urls, image_urls),
    updated_at = now()
  WHERE id = p_id
    AND password_hash = p_password_hash
    AND is_official_guide = false;
  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_community_post(
  p_id uuid,
  p_password_hash text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted integer;
BEGIN
  DELETE FROM public.community_posts
  WHERE id = p_id
    AND password_hash = p_password_hash
    AND is_official_guide = false;
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_community_comment(
  p_id uuid,
  p_password_hash text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted integer;
BEGIN
  DELETE FROM public.community_comments
  WHERE id = p_id
    AND password_hash = p_password_hash;
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_post_views(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.community_posts
  SET views = views + 1
  WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_post_likes(p_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_likes integer;
BEGIN
  UPDATE public.community_posts
  SET likes = likes + 1
  WHERE id = p_id
  RETURNING likes INTO v_likes;
  RETURN COALESCE(v_likes, 0);
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_community_post(uuid, text, text, text, text, text, text, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_community_post(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_community_comment(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_post_views(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_post_likes(uuid) TO anon, authenticated;

-- 7. Row Level Security (RLS) Policies for Anonymous Access
ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_saves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rankings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guilds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guild_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guild_messages ENABLE ROW LEVEL SECURITY;

-- community_posts: public read, anon insert (guide seeding via upsert uses anon insert/update only for official guides or RPC for user posts)
CREATE POLICY "community_posts_select_all" ON public.community_posts
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "community_posts_insert_anon" ON public.community_posts
  FOR INSERT TO anon, authenticated WITH CHECK (true);

-- community_comments: public read, anon insert
CREATE POLICY "community_comments_select_all" ON public.community_comments
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "community_comments_insert_anon" ON public.community_comments
  FOR INSERT TO anon, authenticated WITH CHECK (true);

-- game_saves: anon select/insert/update
CREATE POLICY "game_saves_select_all" ON public.game_saves
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "game_saves_insert_anon" ON public.game_saves
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "game_saves_update_anon" ON public.game_saves
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

-- rankings: anon select/insert/update
CREATE POLICY "rankings_select_all" ON public.rankings
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "rankings_insert_anon" ON public.rankings
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "rankings_update_anon" ON public.rankings
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

-- guilds: anon select/insert/update
CREATE POLICY "guilds_select_all" ON public.guilds
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "guilds_insert_anon" ON public.guilds
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "guilds_update_anon" ON public.guilds
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

-- guild_members: anon select/insert/update/delete
CREATE POLICY "guild_members_select_all" ON public.guild_members
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "guild_members_insert_anon" ON public.guild_members
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "guild_members_update_anon" ON public.guild_members
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "guild_members_delete_anon" ON public.guild_members
  FOR DELETE TO anon, authenticated USING (true);

-- guild_messages: anon select/insert
CREATE POLICY "guild_messages_select_all" ON public.guild_messages
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "guild_messages_insert_anon" ON public.guild_messages
  FOR INSERT TO anon, authenticated WITH CHECK (true);

-- 8. Storage Bucket (community-images) & Policies
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'community-images',
  'community-images',
  true,
  5242880,
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "snshero_community_images_select" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'community-images');

CREATE POLICY "snshero_community_images_insert" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'community-images');

CREATE POLICY "snshero_community_images_update" ON storage.objects
  FOR UPDATE TO anon, authenticated
  USING (bucket_id = 'community-images')
  WITH CHECK (bucket_id = 'community-images');

CREATE POLICY "snshero_community_images_delete" ON storage.objects
  FOR DELETE TO anon, authenticated
  USING (bucket_id = 'community-images');

-- 9. Seed 4 Official Guilds
INSERT INTO public.guilds (id, name, tag, icon, description_ko, description_en, created_by, member_count)
VALUES
  (
    'guild_elwin_vanguard',
    '엘윈 수호 기사단',
    'ELWN',
    '🛡️',
    '엘윈 마을과 수호자들의 첫 번째 방패. 신규/베테랑 모험가 모두 환영합니다.',
    'First shield of Elwin Village and its Guardians. Beginners and veterans alike are welcome.',
    'SYSTEM',
    1
  ),
  (
    'guild_kadan_frost',
    '카단의 눈보라 결사',
    'KADN',
    '❄️',
    '혹한의 마력을 다스리는 전술 길드. 3배 각성 덱 연구 및 실전 스파링 중심.',
    'Tactical frost guild devoted to 3x Awakened deck theorycrafting and ranked sparring.',
    'SYSTEM',
    1
  ),
  (
    'guild_silia_gale',
    '실리아 질풍단',
    'SILA',
    '🌪️',
    '신속한 템포와 합동 필살기 연계를 사랑하는 랭킹 아레나 길드.',
    'Fast-tempo Ranked Arena guild focused on Silia dual-ultimate combo mastery.',
    'SYSTEM',
    1
  ),
  (
    'guild_deepforge',
    '심층 대장간 연맹',
    'FORG',
    '⚒️',
    '보가트의 도박장과 황금 주화 경제, 가루 제작 효율을 공유하는 전략 길드.',
    'Strategy guild sharing Bogart Den bankroll odds, Gold Prestige tips, and dust crafting.',
    'SYSTEM',
    1
  )
ON CONFLICT (id) DO NOTHING;

-- Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';
