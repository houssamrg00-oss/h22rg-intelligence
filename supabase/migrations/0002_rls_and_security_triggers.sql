-- ============================================================================
-- H22RG Intelligence — Migration 0002: RLS Policies, Role Functions & Triggers
-- Deny-by-default Row Level Security on EVERY table + DB-level RBAC guards.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Security-Definer Role & Ownership Helpers (search_path locked)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT ur.role
  FROM public.user_roles ur
  JOIN public.profiles p ON p.id = ur.user_id
  WHERE ur.user_id = auth.uid()
    AND p.is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.has_any_role(allowed_roles public.app_role[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT COALESCE(public.current_user_role() = ANY(allowed_roles), false);
$$;

CREATE OR REPLACE FUNCTION public.is_article_owner(p_article_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.articles a
    LEFT JOIN public.authors au ON au.id = a.primary_author_id
    WHERE a.id = p_article_id
      AND (a.created_by = auth.uid() OR au.profile_id = auth.uid())
  );
$$;

-- ----------------------------------------------------------------------------
-- 2. Auth Signup Trigger: Never Grants Any Role Automatically
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_display text;
BEGIN
  v_display := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'display_name'), ''),
    split_part(COALESCE(NEW.email, 'member'), '@', 1),
    'Reader'
  );

  INSERT INTO public.profiles (id, display_name, preferred_language, is_active)
  VALUES (NEW.id, left(v_display, 120), 'en', true)
  ON CONFLICT (id) DO NOTHING;

  -- SECURITY: Intentionally inserts NOTHING into public.user_roles.
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- ----------------------------------------------------------------------------
-- 3. Secure One-Time Initial Owner Bootstrap Function (service_role ONLY)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.bootstrap_initial_owner(target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'owner') THEN
    RAISE EXCEPTION 'Owner already exists. Bootstrap locked.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = target_user_id) THEN
    RAISE EXCEPTION 'Target auth user does not exist.';
  END IF;

  INSERT INTO public.profiles (id, display_name, mfa_enforced, is_active)
  SELECT
    u.id,
    COALESCE(NULLIF(trim(u.raw_user_meta_data ->> 'display_name'), ''), 'Platform Owner'),
    true,
    true
  FROM auth.users u
  WHERE u.id = target_user_id
  ON CONFLICT (id) DO UPDATE SET mfa_enforced = true, is_active = true;

  INSERT INTO public.user_roles (user_id, role, granted_by)
  VALUES (target_user_id, 'owner', target_user_id);

  INSERT INTO public.audit_logs (actor_id, actor_role, action, target_table, target_id, metadata)
  VALUES (
    target_user_id,
    'owner',
    'owner_bootstrap_initialized',
    'user_roles',
    target_user_id,
    jsonb_build_object('method', 'manual_service_role_bootstrap')
  );
END;
$$;

REVOKE ALL ON FUNCTION public.bootstrap_initial_owner(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bootstrap_initial_owner(uuid) TO service_role;

-- ----------------------------------------------------------------------------
-- 4. Database-Level Privilege Escalation & Workflow Guards
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_user_role_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_actor_role public.app_role;
BEGIN
  -- Allow explicit service_role server operations (such as owner bootstrap)
  IF current_setting('role', true) = 'service_role' OR auth.role() = 'service_role' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  v_actor_role := public.current_user_role();

  IF v_actor_role NOT IN ('owner', 'admin') THEN
    RAISE EXCEPTION 'Insufficient privileges to modify roles.';
  END IF;

  -- Users cannot assign, upgrade, or delete their own role
  IF COALESCE(NEW.user_id, OLD.user_id) = auth.uid() THEN
    RAISE EXCEPTION 'Self-role modification is prohibited.';
  END IF;

  -- Administrators cannot grant, alter, or revoke Owner or Admin roles
  IF v_actor_role = 'admin' THEN
    IF (TG_OP IN ('INSERT', 'UPDATE') AND NEW.role IN ('owner', 'admin'))
       OR (TG_OP IN ('UPDATE', 'DELETE') AND OLD.role IN ('owner', 'admin')) THEN
      RAISE EXCEPTION 'Administrators cannot manage Owner or Administrator roles.';
    END IF;
  END IF;

  IF TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN
    NEW.granted_by := auth.uid();
    RETURN NEW;
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_user_role_mutation ON public.user_roles;
CREATE TRIGGER trg_guard_user_role_mutation
  BEFORE INSERT OR UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.guard_user_role_mutation();

CREATE OR REPLACE FUNCTION public.guard_article_workflow()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_actor_role public.app_role;
BEGIN
  IF current_setting('role', true) = 'service_role' OR auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  v_actor_role := public.current_user_role();

  -- Authors can only create drafts or submit drafts for editorial review
  IF v_actor_role = 'author' THEN
    IF TG_OP = 'INSERT' AND NEW.status <> 'draft' THEN
      RAISE EXCEPTION 'Authors can only create articles in draft status.';
    END IF;
    IF TG_OP = 'UPDATE' AND NEW.status NOT IN ('draft', 'editorial_review') THEN
      RAISE EXCEPTION 'Authors cannot approve, schedule, or publish articles.';
    END IF;
  END IF;

  -- Reviewers can move items between editorial_review, fact_check, and draft (returned for correction)
  IF v_actor_role = 'reviewer' THEN
    IF NEW.status NOT IN ('draft', 'editorial_review', 'fact_check') THEN
      RAISE EXCEPTION 'Reviewers cannot approve, schedule, or publish articles.';
    END IF;
  END IF;

  -- Publishing or scheduling requires Editor, Admin, or Owner + reviewer/approval attribution
  IF NEW.status IN ('approved', 'scheduled', 'published') THEN
    IF v_actor_role NOT IN ('editor', 'admin', 'owner') THEN
      RAISE EXCEPTION 'Only Editor, Administrator, or Owner may approve, schedule, or publish.';
    END IF;
    IF NEW.approved_by IS NULL THEN
      NEW.approved_by := auth.uid();
    END IF;
    IF NEW.status = 'published' AND NEW.published_at IS NULL THEN
      NEW.published_at := now();
    END IF;
  END IF;

  -- Prevent column-level tampering by authors and reviewers
  IF v_actor_role = 'author' THEN
    IF TG_OP = 'INSERT' THEN
      NEW.reviewer_id := NULL;
      NEW.approved_by := NULL;
      NEW.published_at := NULL;
    ELSE
      NEW.reviewer_id := OLD.reviewer_id;
      NEW.approved_by := OLD.approved_by;
      NEW.published_at := OLD.published_at;
    END IF;
  ELSIF v_actor_role = 'reviewer' THEN
    NEW.approved_by := OLD.approved_by;
    NEW.published_at := OLD.published_at;
    IF NEW.reviewer_id IS NULL THEN
      NEW.reviewer_id := auth.uid();
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_article_workflow ON public.article_translations;
CREATE TRIGGER trg_guard_article_workflow
  BEFORE INSERT OR UPDATE ON public.article_translations
  FOR EACH ROW EXECUTE FUNCTION public.guard_article_workflow();

-- Prevent Admins from deactivating/modifying Owner or Admin profiles, or disabling MFA on privileged roles
CREATE OR REPLACE FUNCTION public.guard_profile_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_actor_role public.app_role;
  v_target_role public.app_role;
BEGIN
  IF current_setting('role', true) = 'service_role' OR auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  v_actor_role := public.current_user_role();
  SELECT ur.role INTO v_target_role FROM public.user_roles ur WHERE ur.user_id = NEW.id;

  -- Nobody can disable MFA enforcement on Owner, Admin, or Editor
  IF v_target_role IN ('owner', 'admin', 'editor') AND NEW.mfa_enforced = false THEN
    RAISE EXCEPTION 'MFA enforcement cannot be disabled on privileged staff accounts.';
  END IF;

  -- Users editing their own profile cannot alter is_active or mfa_enforced
  IF NEW.id = auth.uid() THEN
    NEW.is_active := OLD.is_active;
    NEW.mfa_enforced := OLD.mfa_enforced;
    RETURN NEW;
  END IF;

  IF v_actor_role = 'admin' AND v_target_role IN ('owner', 'admin') THEN
    RAISE EXCEPTION 'Administrators cannot modify Owner or Administrator profiles.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_mutation ON public.profiles;
CREATE TRIGGER trg_guard_profile_mutation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_mutation();

-- Prevent authors from setting featured/sponsored flags on articles
CREATE OR REPLACE FUNCTION public.guard_articles_metadata()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_actor_role public.app_role;
BEGIN
  IF current_setting('role', true) = 'service_role' OR auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  v_actor_role := public.current_user_role();
  IF v_actor_role = 'author' THEN
    IF TG_OP = 'INSERT' THEN
      NEW.is_featured := false;
      NEW.is_sponsored := false;
      NEW.sponsor_name := NULL;
    ELSE
      NEW.is_featured := OLD.is_featured;
      NEW.is_sponsored := OLD.is_sponsored;
      NEW.sponsor_name := OLD.sponsor_name;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_articles_metadata ON public.articles;
CREATE TRIGGER trg_guard_articles_metadata
  BEFORE INSERT OR UPDATE ON public.articles
  FOR EACH ROW EXECUTE FUNCTION public.guard_articles_metadata();

-- Server-generated audit log trigger for critical tables (prevents client log forgery)
CREATE OR REPLACE FUNCTION public.record_security_audit_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_actor uuid;
  v_role text;
  v_target_id uuid;
BEGIN
  v_actor := auth.uid();
  v_role := COALESCE(public.current_user_role()::text, auth.role());
  v_target_id := NULL;

  IF TG_TABLE_NAME IN ('user_roles', 'article_translations', 'advertising_placements') THEN
    v_target_id := COALESCE(NEW.id, OLD.id);
  END IF;

  INSERT INTO public.audit_logs (actor_id, actor_role, action, target_table, target_id, metadata)
  VALUES (
    v_actor,
    v_role,
    lower(TG_OP) || '_' || TG_TABLE_NAME,
    TG_TABLE_NAME,
    v_target_id,
    jsonb_build_object('op', TG_OP)
  );

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_user_roles ON public.user_roles;
CREATE TRIGGER trg_audit_user_roles
  AFTER INSERT OR UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.record_security_audit_event();

DROP TRIGGER IF EXISTS trg_audit_ad_placements ON public.advertising_placements;
CREATE TRIGGER trg_audit_ad_placements
  AFTER INSERT OR UPDATE OR DELETE ON public.advertising_placements
  FOR EACH ROW EXECUTE FUNCTION public.record_security_audit_event();

DROP TRIGGER IF EXISTS trg_audit_site_settings ON public.site_settings;
CREATE TRIGGER trg_audit_site_settings
  AFTER INSERT OR UPDATE OR DELETE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.record_security_audit_event();

-- Protect audit_logs from UPDATE or DELETE by anyone (strictly append-only)
CREATE OR REPLACE FUNCTION public.prevent_audit_log_tampering()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'Audit logs are immutable and cannot be modified or deleted.';
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_tampering();

-- ----------------------------------------------------------------------------
-- 5. Enable Row Level Security (Deny by Default) on ALL Exposed Tables
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.authors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.category_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publication_schedule ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advertising_placements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 6. Explicit RLS Policies per Table
-- ----------------------------------------------------------------------------

-- PROFILES
CREATE POLICY profiles_select_own_or_staff ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[]));

CREATE POLICY profiles_update_own_safe ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND is_active = (SELECT p.is_active FROM public.profiles p WHERE p.id = auth.uid())
    AND mfa_enforced = (SELECT p.mfa_enforced FROM public.profiles p WHERE p.id = auth.uid())
  );

CREATE POLICY profiles_owner_manage_all ON public.profiles
  FOR UPDATE TO authenticated
  USING (public.has_any_role(ARRAY['owner']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['owner']::public.app_role[]));

CREATE POLICY profiles_admin_manage_editorial_staff ON public.profiles
  FOR UPDATE TO authenticated
  USING (
    public.has_any_role(ARRAY['admin']::public.app_role[])
    AND id <> auth.uid()
    AND NOT EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = id AND ur.role IN ('owner', 'admin')
    )
  )
  WITH CHECK (
    public.has_any_role(ARRAY['admin']::public.app_role[])
    AND id <> auth.uid()
    AND NOT EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = id AND ur.role IN ('owner', 'admin')
    )
  );

-- USER_ROLES (Only Owner/Admin can read/manage; trigger blocks self-escalation & admin->owner)
CREATE POLICY user_roles_select_own_or_privileged ON public.user_roles
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_any_role(ARRAY['owner', 'admin']::public.app_role[])
  );

CREATE POLICY user_roles_insert_privileged ON public.user_roles
  FOR INSERT TO authenticated
  WITH CHECK (public.has_any_role(ARRAY['owner', 'admin']::public.app_role[]));

CREATE POLICY user_roles_update_privileged ON public.user_roles
  FOR UPDATE TO authenticated
  USING (public.has_any_role(ARRAY['owner', 'admin']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['owner', 'admin']::public.app_role[]));

CREATE POLICY user_roles_delete_privileged ON public.user_roles
  FOR DELETE TO authenticated
  USING (public.has_any_role(ARRAY['owner', 'admin']::public.app_role[]));

-- MEDIA_ASSETS
CREATE POLICY media_assets_public_read ON public.media_assets
  FOR SELECT TO anon, authenticated
  USING (visibility = 'public');

CREATE POLICY media_assets_staff_read_private ON public.media_assets
  FOR SELECT TO authenticated
  USING (
    uploaded_by = auth.uid()
    OR public.has_any_role(ARRAY['owner', 'admin', 'editor', 'reviewer']::public.app_role[])
  );

CREATE POLICY media_assets_staff_insert ON public.media_assets
  FOR INSERT TO authenticated
  WITH CHECK (
    uploaded_by = auth.uid()
    AND public.has_any_role(ARRAY['owner', 'admin', 'editor', 'author']::public.app_role[])
    AND (
      visibility = 'private'
      OR public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[])
    )
  );

CREATE POLICY media_assets_editor_admin_update ON public.media_assets
  FOR UPDATE TO authenticated
  USING (
    (uploaded_by = auth.uid() AND visibility = 'private')
    OR public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[])
  )
  WITH CHECK (
    (uploaded_by = auth.uid() AND visibility = 'private')
    OR public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[])
  );

CREATE POLICY media_assets_admin_owner_delete ON public.media_assets
  FOR DELETE TO authenticated
  USING (public.has_any_role(ARRAY['owner', 'admin']::public.app_role[]));

-- AUTHORS
CREATE POLICY authors_public_read ON public.authors
  FOR SELECT TO anon, authenticated
  USING (is_public = true);

CREATE POLICY authors_staff_read ON public.authors
  FOR SELECT TO authenticated
  USING (
    profile_id = auth.uid()
    OR public.has_any_role(ARRAY['owner', 'admin', 'editor', 'author', 'reviewer']::public.app_role[])
  );

CREATE POLICY authors_editor_admin_write ON public.authors
  FOR ALL TO authenticated
  USING (public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[]));

-- CATEGORIES & TRANSLATIONS
CREATE POLICY categories_public_read ON public.categories
  FOR SELECT TO anon, authenticated
  USING (is_active = true);

CREATE POLICY categories_staff_read_all ON public.categories
  FOR SELECT TO authenticated
  USING (public.has_any_role(ARRAY['owner', 'admin', 'editor', 'author', 'reviewer']::public.app_role[]));

CREATE POLICY categories_editor_admin_write ON public.categories
  FOR ALL TO authenticated
  USING (public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[]));

CREATE POLICY category_translations_public_read ON public.category_translations
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.categories c
      WHERE c.id = category_id AND c.is_active = true
    )
  );

CREATE POLICY category_translations_staff_read ON public.category_translations
  FOR SELECT TO authenticated
  USING (public.has_any_role(ARRAY['owner', 'admin', 'editor', 'author', 'reviewer']::public.app_role[]));

CREATE POLICY category_translations_editor_admin_write ON public.category_translations
  FOR ALL TO authenticated
  USING (public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[]));

-- ARTICLES
CREATE POLICY articles_public_read_published ON public.articles
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.article_translations atx
      WHERE atx.article_id = id AND atx.status = 'published'
    )
  );

CREATE POLICY articles_staff_read ON public.articles
  FOR SELECT TO authenticated
  USING (
    public.is_article_owner(id)
    OR public.has_any_role(ARRAY['owner', 'admin', 'editor', 'reviewer']::public.app_role[])
  );

CREATE POLICY articles_author_insert ON public.articles
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND public.has_any_role(ARRAY['owner', 'admin', 'editor', 'author']::public.app_role[])
  );

CREATE POLICY articles_update_owner_or_editor ON public.articles
  FOR UPDATE TO authenticated
  USING (
    public.is_article_owner(id)
    OR public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[])
  )
  WITH CHECK (
    public.is_article_owner(id)
    OR public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[])
  );

CREATE POLICY articles_delete_admin_owner ON public.articles
  FOR DELETE TO authenticated
  USING (public.has_any_role(ARRAY['owner', 'admin']::public.app_role[]));

-- ARTICLE_TRANSLATIONS
CREATE POLICY article_translations_public_read ON public.article_translations
  FOR SELECT TO anon, authenticated
  USING (status = 'published');

CREATE POLICY article_translations_staff_read ON public.article_translations
  FOR SELECT TO authenticated
  USING (
    public.is_article_owner(article_id)
    OR public.has_any_role(ARRAY['owner', 'admin', 'editor', 'reviewer']::public.app_role[])
  );

CREATE POLICY article_translations_insert ON public.article_translations
  FOR INSERT TO authenticated
  WITH CHECK (
    (public.is_article_owner(article_id) AND status = 'draft'
      AND public.has_any_role(ARRAY['author', 'editor', 'admin', 'owner']::public.app_role[]))
    OR public.has_any_role(ARRAY['editor', 'admin', 'owner']::public.app_role[])
  );

CREATE POLICY article_translations_update_author ON public.article_translations
  FOR UPDATE TO authenticated
  USING (
    public.is_article_owner(article_id)
    AND status IN ('draft', 'editorial_review')
    AND public.has_any_role(ARRAY['author']::public.app_role[])
  )
  WITH CHECK (
    public.is_article_owner(article_id)
    AND status IN ('draft', 'editorial_review')
  );

CREATE POLICY article_translations_update_reviewer ON public.article_translations
  FOR UPDATE TO authenticated
  USING (
    status IN ('editorial_review', 'fact_check')
    AND public.has_any_role(ARRAY['reviewer']::public.app_role[])
  )
  WITH CHECK (
    status IN ('draft', 'editorial_review', 'fact_check')
  );

CREATE POLICY article_translations_manage_editor_admin_owner ON public.article_translations
  FOR UPDATE TO authenticated
  USING (public.has_any_role(ARRAY['editor', 'admin', 'owner']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['editor', 'admin', 'owner']::public.app_role[]));

CREATE POLICY article_translations_delete_admin_owner ON public.article_translations
  FOR DELETE TO authenticated
  USING (public.has_any_role(ARRAY['owner', 'admin']::public.app_role[]));

-- TAGS & ARTICLE_TAGS
CREATE POLICY tags_public_read ON public.tags
  FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY tags_editor_admin_write ON public.tags
  FOR ALL TO authenticated
  USING (public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[]));

CREATE POLICY article_tags_public_read ON public.article_tags
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.article_translations atx
      WHERE atx.article_id = article_id AND atx.status = 'published'
    )
  );

CREATE POLICY article_tags_staff_write ON public.article_tags
  FOR ALL TO authenticated
  USING (
    public.is_article_owner(article_id)
    OR public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[])
  )
  WITH CHECK (
    public.is_article_owner(article_id)
    OR public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[])
  );

-- EDITORIAL_REVIEWS (Internal editorial accountability)
CREATE POLICY editorial_reviews_staff_read ON public.editorial_reviews
  FOR SELECT TO authenticated
  USING (
    public.has_any_role(ARRAY['owner', 'admin', 'editor', 'reviewer']::public.app_role[])
    OR EXISTS (
      SELECT 1 FROM public.article_translations atx
      WHERE atx.id = article_translation_id AND public.is_article_owner(atx.article_id)
    )
  );

CREATE POLICY editorial_reviews_reviewer_editor_insert ON public.editorial_reviews
  FOR INSERT TO authenticated
  WITH CHECK (
    reviewer_id = auth.uid()
    AND public.has_any_role(ARRAY['owner', 'admin', 'editor', 'reviewer']::public.app_role[])
  );

-- ARTICLE_SOURCES
CREATE POLICY article_sources_public_read ON public.article_sources
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.article_translations atx
      WHERE atx.id = article_translation_id AND atx.status = 'published'
    )
  );

CREATE POLICY article_sources_author_draft_manage ON public.article_sources
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.article_translations atx
      WHERE atx.id = article_translation_id
        AND atx.status IN ('draft', 'editorial_review')
        AND public.is_article_owner(atx.article_id)
        AND public.has_any_role(ARRAY['author']::public.app_role[])
    )
  )
  WITH CHECK (
    verified_by IS NULL
    AND verified_at IS NULL
    AND EXISTS (
      SELECT 1 FROM public.article_translations atx
      WHERE atx.id = article_translation_id
        AND atx.status IN ('draft', 'editorial_review')
        AND public.is_article_owner(atx.article_id)
        AND public.has_any_role(ARRAY['author']::public.app_role[])
    )
  );

CREATE POLICY article_sources_editorial_manage ON public.article_sources
  FOR ALL TO authenticated
  USING (public.has_any_role(ARRAY['owner', 'admin', 'editor', 'reviewer']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['owner', 'admin', 'editor', 'reviewer']::public.app_role[]));

-- PUBLICATION_SCHEDULE
CREATE POLICY publication_schedule_staff_read ON public.publication_schedule
  FOR SELECT TO authenticated
  USING (public.has_any_role(ARRAY['owner', 'admin', 'editor', 'author', 'reviewer']::public.app_role[]));

CREATE POLICY publication_schedule_editor_admin_write ON public.publication_schedule
  FOR ALL TO authenticated
  USING (public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[]));

-- ADVERTISING_PLACEMENTS
CREATE POLICY ad_placements_public_read_enabled ON public.advertising_placements
  FOR SELECT TO anon, authenticated
  USING (is_enabled = true);

CREATE POLICY ad_placements_admin_owner_manage ON public.advertising_placements
  FOR ALL TO authenticated
  USING (public.has_any_role(ARRAY['owner', 'admin']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['owner', 'admin']::public.app_role[]));

-- SITE_SETTINGS (Owner-only sensitive settings; public flags readable publicly)
CREATE POLICY site_settings_public_read ON public.site_settings
  FOR SELECT TO anon, authenticated
  USING (is_public = true);

CREATE POLICY site_settings_owner_only_read ON public.site_settings
  FOR SELECT TO authenticated
  USING (public.has_any_role(ARRAY['owner']::public.app_role[]));

CREATE POLICY site_settings_owner_only_insert ON public.site_settings
  FOR INSERT TO authenticated
  WITH CHECK (public.has_any_role(ARRAY['owner']::public.app_role[]));

CREATE POLICY site_settings_owner_only_update ON public.site_settings
  FOR UPDATE TO authenticated
  USING (public.has_any_role(ARRAY['owner']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['owner']::public.app_role[]));

CREATE POLICY site_settings_owner_only_delete ON public.site_settings
  FOR DELETE TO authenticated
  USING (public.has_any_role(ARRAY['owner']::public.app_role[]));

-- AUDIT_LOGS (Owner & Admin read-only; inserts strictly via service_role or SECURITY DEFINER triggers; UPDATE/DELETE blocked)
CREATE POLICY audit_logs_read_owner_admin ON public.audit_logs
  FOR SELECT TO authenticated
  USING (public.has_any_role(ARRAY['owner', 'admin']::public.app_role[]));
