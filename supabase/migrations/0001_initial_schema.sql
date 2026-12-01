-- ============================================================================
-- H22RG Intelligence — Migration 0001: Initial Normalized PostgreSQL Schema
-- Target: Supabase PostgreSQL 15+
-- Non-destructive, idempotent extensions & normalized relational design.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Domain Enums
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_lang') THEN
    CREATE TYPE public.app_lang AS ENUM ('en', 'fr', 'ar');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    CREATE TYPE public.app_role AS ENUM ('owner', 'admin', 'editor', 'author', 'reviewer');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'article_status') THEN
    CREATE TYPE public.article_status AS ENUM (
      'draft',
      'editorial_review',
      'fact_check',
      'approved',
      'scheduled',
      'published',
      'archived'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'review_stage') THEN
    CREATE TYPE public.review_stage AS ENUM ('editorial_review', 'fact_check');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'review_decision') THEN
    CREATE TYPE public.review_decision AS ENUM ('approved', 'changes_requested', 'rejected');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'source_type') THEN
    CREATE TYPE public.source_type AS ENUM (
      'primary_data',
      'official_report',
      'academic',
      'institutional',
      'archive'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'media_visibility') THEN
    CREATE TYPE public.media_visibility AS ENUM ('public', 'private');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'schedule_status') THEN
    CREATE TYPE public.schedule_status AS ENUM ('pending', 'executed', 'cancelled');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ad_placement_type') THEN
    CREATE TYPE public.ad_placement_type AS ENUM ('adsense', 'direct', 'house_notice');
  END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- 2. Shared Timestamp Trigger Function
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. Profiles & RBAC Roles
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(trim(display_name)) BETWEEN 2 AND 120),
  preferred_language public.app_lang NOT NULL DEFAULT 'en',
  avatar_url text CHECK (avatar_url IS NULL OR avatar_url ~ '^https://'),
  mfa_enforced boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  granted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_roles_role ON public.user_roles(role);

CREATE TRIGGER trg_user_roles_updated_at
  BEFORE UPDATE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. Media Assets (Referenced by Authors & Article Translations)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_bucket text NOT NULL CHECK (storage_bucket IN ('public-editorial', 'private-drafts')),
  storage_path text NOT NULL UNIQUE CHECK (storage_path NOT LIKE '%..%' AND storage_path NOT LIKE '/%'),
  mime_type text NOT NULL CHECK (
    mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')
  ),
  byte_size bigint NOT NULL CHECK (byte_size > 0 AND byte_size <= 10485760),
  alt_text text CHECK (alt_text IS NULL OR char_length(alt_text) <= 300),
  credit text CHECK (credit IS NULL OR char_length(credit) <= 200),
  uploaded_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  visibility public.media_visibility NOT NULL DEFAULT 'private',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_media_bucket_visibility CHECK (
    (visibility = 'public' AND storage_bucket = 'public-editorial')
    OR (visibility = 'private' AND storage_bucket = 'private-drafts')
  )
);

CREATE INDEX IF NOT EXISTS idx_media_assets_uploaded_by ON public.media_assets(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_media_assets_visibility ON public.media_assets(visibility);

CREATE TRIGGER trg_media_assets_updated_at
  BEFORE UPDATE ON public.media_assets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. Authors
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.authors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  full_name text NOT NULL CHECK (char_length(trim(full_name)) BETWEEN 2 AND 120),
  role_title_en text,
  role_title_fr text,
  role_title_ar text,
  bio_en text,
  bio_fr text,
  bio_ar text,
  avatar_asset_id uuid REFERENCES public.media_assets(id) ON DELETE SET NULL,
  is_public boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_authors_is_public ON public.authors(is_public);

CREATE TRIGGER trg_authors_updated_at
  BEFORE UPDATE ON public.authors
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. Categories & Localized Translations (Supports Subcategories via parent_id)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid REFERENCES public.categories(id) ON DELETE RESTRICT,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_category_not_self_parent CHECK (parent_id IS DISTINCT FROM id)
);

CREATE INDEX IF NOT EXISTS idx_categories_parent ON public.categories(parent_id);
CREATE INDEX IF NOT EXISTS idx_categories_sort ON public.categories(sort_order);

CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.category_translations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  lang public.app_lang NOT NULL,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 120),
  description text NOT NULL DEFAULT '',
  seo_title text,
  seo_description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (category_id, lang)
);

CREATE INDEX IF NOT EXISTS idx_category_translations_lang ON public.category_translations(lang);

CREATE TRIGGER trg_category_translations_updated_at
  BEFORE UPDATE ON public.category_translations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. Articles & Independent Language Editions
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  translation_group_id uuid NOT NULL DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  primary_author_id uuid NOT NULL REFERENCES public.authors(id) ON DELETE RESTRICT,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  is_featured boolean NOT NULL DEFAULT false,
  is_sponsored boolean NOT NULL DEFAULT false,
  sponsor_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_sponsor_name_when_sponsored CHECK (
    (is_sponsored = false AND sponsor_name IS NULL)
    OR (is_sponsored = true AND sponsor_name IS NOT NULL AND char_length(trim(sponsor_name)) > 0)
  )
);

CREATE INDEX IF NOT EXISTS idx_articles_category ON public.articles(category_id);
CREATE INDEX IF NOT EXISTS idx_articles_author ON public.articles(primary_author_id);
CREATE INDEX IF NOT EXISTS idx_articles_created_by ON public.articles(created_by);
CREATE INDEX IF NOT EXISTS idx_articles_translation_group ON public.articles(translation_group_id);

CREATE TRIGGER trg_articles_updated_at
  BEFORE UPDATE ON public.articles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.article_translations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  lang public.app_lang NOT NULL,
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 3 AND 200),
  excerpt text NOT NULL CHECK (char_length(trim(excerpt)) BETWEEN 10 AND 500),
  -- Structured JSONB blocks distinguishing:
  -- fact | estimate | analysis | opinion | prose | heading | list | quote
  content_blocks jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(content_blocks) = 'array'),
  cover_asset_id uuid REFERENCES public.media_assets(id) ON DELETE SET NULL,
  image_credit text,
  reading_time_minutes integer NOT NULL DEFAULT 3 CHECK (reading_time_minutes BETWEEN 1 AND 180),
  status public.article_status NOT NULL DEFAULT 'draft',
  seo_title text,
  seo_description text,
  reviewer_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (article_id, lang),
  UNIQUE (lang, slug)
);

CREATE INDEX IF NOT EXISTS idx_article_translations_status_lang
  ON public.article_translations(status, lang);
CREATE INDEX IF NOT EXISTS idx_article_translations_published_at
  ON public.article_translations(published_at DESC)
  WHERE status = 'published';

CREATE TRIGGER trg_article_translations_updated_at
  BEFORE UPDATE ON public.article_translations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. Tags & Article Tags
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name_en text NOT NULL,
  name_fr text NOT NULL,
  name_ar text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.article_tags (
  article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
  PRIMARY KEY (article_id, tag_id)
);

CREATE INDEX IF NOT EXISTS idx_article_tags_tag_id ON public.article_tags(tag_id);

-- ----------------------------------------------------------------------------
-- 9. Editorial Reviews & Sources (Fact-Checking Accountability)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.editorial_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_translation_id uuid NOT NULL REFERENCES public.article_translations(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  stage public.review_stage NOT NULL,
  decision public.review_decision NOT NULL,
  notes text NOT NULL CHECK (char_length(trim(notes)) >= 5),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_editorial_reviews_translation
  ON public.editorial_reviews(article_translation_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.article_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_translation_id uuid NOT NULL REFERENCES public.article_translations(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 240),
  publisher text NOT NULL CHECK (char_length(trim(publisher)) BETWEEN 2 AND 160),
  url text NOT NULL CHECK (url ~ '^https?://'),
  source_type public.source_type NOT NULL DEFAULT 'institutional',
  verified_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at timestamptz,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_article_sources_translation
  ON public.article_sources(article_translation_id, sort_order);

-- ----------------------------------------------------------------------------
-- 10. Publication Schedule
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.publication_schedule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_translation_id uuid NOT NULL UNIQUE REFERENCES public.article_translations(id) ON DELETE CASCADE,
  scheduled_for timestamptz NOT NULL,
  scheduled_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  executed_at timestamptz,
  status public.schedule_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_publication_schedule_pending
  ON public.publication_schedule(scheduled_for)
  WHERE status = 'pending';

CREATE TRIGGER trg_publication_schedule_updated_at
  BEFORE UPDATE ON public.publication_schedule
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 11. Advertising Placements & Site Settings
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.advertising_placements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_key text NOT NULL UNIQUE CHECK (slot_key ~ '^[a-z0-9_]+$'),
  placement_type public.ad_placement_type NOT NULL DEFAULT 'house_notice',
  provider_ref text,
  is_enabled boolean NOT NULL DEFAULT false,
  label_en text,
  label_fr text,
  label_ar text,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_advertising_placements_updated_at
  BEFORE UPDATE ON public.advertising_placements
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.site_settings (
  key text PRIMARY KEY CHECK (key ~ '^[a-z0-9_.-]+$'),
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_public boolean NOT NULL DEFAULT false,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_site_settings_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 12. Immutable Audit Logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role text,
  action text NOT NULL CHECK (char_length(trim(action)) BETWEEN 2 AND 100),
  target_table text NOT NULL CHECK (char_length(trim(target_table)) BETWEEN 2 AND 80),
  target_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id ON public.audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target ON public.audit_logs(target_table, target_id);
