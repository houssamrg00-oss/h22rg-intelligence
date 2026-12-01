-- ============================================================================
-- H22RG Intelligence — Migration 0004: Stage 03 Security Remediation
-- Additive, non-destructive corrective migration resolving:
--   F-01: Unqualified article_id in article_tags_public_read
--   F-02: Unqualified id in articles_public_read_published
--   F-03: Unqualified id in profiles_admin_manage_editorial_staff
--   F-05: Post-publish author locks on articles/article_tags + immutable media_assets fields
--   F-06: Advisory lock in bootstrap_initial_owner() + article_translations audit trigger
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. F-01: Fix article_tags_public_read table qualification
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS article_tags_public_read ON public.article_tags;
CREATE POLICY article_tags_public_read ON public.article_tags
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.article_translations atx
      WHERE atx.article_id = public.article_tags.article_id
        AND atx.status = 'published'
    )
  );

-- ----------------------------------------------------------------------------
-- 2. F-02: Fix articles_public_read_published table qualification
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS articles_public_read_published ON public.articles;
CREATE POLICY articles_public_read_published ON public.articles
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.article_translations atx
      WHERE atx.article_id = public.articles.id
        AND atx.status = 'published'
    )
  );

-- ----------------------------------------------------------------------------
-- 3. F-03: Fix profiles_admin_manage_editorial_staff table qualification
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS profiles_admin_manage_editorial_staff ON public.profiles;
CREATE POLICY profiles_admin_manage_editorial_staff ON public.profiles
  FOR UPDATE TO authenticated
  USING (
    public.has_any_role(ARRAY['admin']::public.app_role[])
    AND id <> auth.uid()
    AND NOT EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = public.profiles.id
        AND ur.role IN ('owner', 'admin')
    )
  )
  WITH CHECK (
    public.has_any_role(ARRAY['admin']::public.app_role[])
    AND id <> auth.uid()
    AND NOT EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = public.profiles.id
        AND ur.role IN ('owner', 'admin')
    )
  );

-- ----------------------------------------------------------------------------
-- 4. F-05: Lock post-approval/publication author edits & immutable media fields
-- ----------------------------------------------------------------------------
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
      IF EXISTS (
        SELECT 1
        FROM public.article_translations atx
        WHERE atx.article_id = OLD.id
          AND atx.status IN ('approved', 'scheduled', 'published', 'archived')
      ) THEN
        RAISE EXCEPTION 'Authors cannot modify article metadata after approval, scheduling, or publication.';
      END IF;

      NEW.created_by := OLD.created_by;
      NEW.translation_group_id := OLD.translation_group_id;
      NEW.is_featured := OLD.is_featured;
      NEW.is_sponsored := OLD.is_sponsored;
      NEW.sponsor_name := OLD.sponsor_name;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP POLICY IF EXISTS articles_update_owner_or_editor ON public.articles;
CREATE POLICY articles_update_owner_or_editor ON public.articles
  FOR UPDATE TO authenticated
  USING (
    public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[])
    OR (
      public.is_article_owner(public.articles.id)
      AND public.has_any_role(ARRAY['author']::public.app_role[])
      AND NOT EXISTS (
        SELECT 1
        FROM public.article_translations atx
        WHERE atx.article_id = public.articles.id
          AND atx.status IN ('approved', 'scheduled', 'published', 'archived')
      )
    )
  )
  WITH CHECK (
    public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[])
    OR (
      public.is_article_owner(public.articles.id)
      AND public.has_any_role(ARRAY['author']::public.app_role[])
      AND NOT EXISTS (
        SELECT 1
        FROM public.article_translations atx
        WHERE atx.article_id = public.articles.id
          AND atx.status IN ('approved', 'scheduled', 'published', 'archived')
      )
    )
  );

DROP POLICY IF EXISTS article_tags_staff_write ON public.article_tags;
DROP POLICY IF EXISTS article_tags_author_draft_write ON public.article_tags;
CREATE POLICY article_tags_author_draft_write ON public.article_tags
  FOR ALL TO authenticated
  USING (
    public.is_article_owner(public.article_tags.article_id)
    AND public.has_any_role(ARRAY['author']::public.app_role[])
    AND NOT EXISTS (
      SELECT 1
      FROM public.article_translations atx
      WHERE atx.article_id = public.article_tags.article_id
        AND atx.status IN ('approved', 'scheduled', 'published', 'archived')
    )
  )
  WITH CHECK (
    public.is_article_owner(public.article_tags.article_id)
    AND public.has_any_role(ARRAY['author']::public.app_role[])
    AND NOT EXISTS (
      SELECT 1
      FROM public.article_translations atx
      WHERE atx.article_id = public.article_tags.article_id
        AND atx.status IN ('approved', 'scheduled', 'published', 'archived')
    )
  );

DROP POLICY IF EXISTS article_tags_editorial_write ON public.article_tags;
CREATE POLICY article_tags_editorial_write ON public.article_tags
  FOR ALL TO authenticated
  USING (public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[]))
  WITH CHECK (public.has_any_role(ARRAY['owner', 'admin', 'editor']::public.app_role[]));

CREATE OR REPLACE FUNCTION public.guard_media_assets_immutability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF current_setting('role', true) = 'service_role' OR auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF NEW.storage_bucket IS DISTINCT FROM OLD.storage_bucket
     OR NEW.storage_path IS DISTINCT FROM OLD.storage_path
     OR NEW.mime_type IS DISTINCT FROM OLD.mime_type
     OR NEW.byte_size IS DISTINCT FROM OLD.byte_size
     OR NEW.uploaded_by IS DISTINCT FROM OLD.uploaded_by THEN
    RAISE EXCEPTION 'Immutable media_assets storage metadata fields cannot be altered after upload.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_media_assets_immutability ON public.media_assets;
CREATE TRIGGER trg_guard_media_assets_immutability
  BEFORE UPDATE ON public.media_assets
  FOR EACH ROW EXECUTE FUNCTION public.guard_media_assets_immutability();

-- ----------------------------------------------------------------------------
-- 5. F-06: Transaction-level advisory lock in bootstrap_initial_owner,
--          safe NEW/OLD trigger handling, and article_translations audit trigger
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.bootstrap_initial_owner(target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  -- Serialize concurrent bootstrap attempts within the transaction
  PERFORM pg_advisory_xact_lock(hashtext('h22rg_bootstrap_initial_owner'));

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

CREATE OR REPLACE FUNCTION public.guard_user_role_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_actor_role public.app_role;
  v_target_user_id uuid;
BEGIN
  IF current_setting('role', true) = 'service_role' OR auth.role() = 'service_role' THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;

  v_actor_role := public.current_user_role();

  IF v_actor_role NOT IN ('owner', 'admin') THEN
    RAISE EXCEPTION 'Insufficient privileges to modify roles.';
  END IF;

  IF TG_OP = 'DELETE' THEN
    v_target_user_id := OLD.user_id;
  ELSE
    v_target_user_id := NEW.user_id;
  END IF;

  IF v_target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Self-role modification is prohibited.';
  END IF;

  IF v_actor_role = 'admin' THEN
    IF (TG_OP IN ('INSERT', 'UPDATE') AND NEW.role IN ('owner', 'admin'))
       OR (TG_OP IN ('UPDATE', 'DELETE') AND OLD.role IN ('owner', 'admin')) THEN
      RAISE EXCEPTION 'Administrators cannot manage Owner or Administrator roles.';
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  NEW.granted_by := auth.uid();
  RETURN NEW;
END;
$$;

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
  v_details jsonb;
BEGIN
  v_actor := auth.uid();
  v_role := COALESCE(public.current_user_role()::text, auth.role());
  v_target_id := NULL;
  v_details := jsonb_build_object('op', TG_OP);

  IF TG_OP = 'INSERT' THEN
    IF TG_TABLE_NAME IN ('user_roles', 'article_translations', 'advertising_placements') THEN
      v_target_id := NEW.id;
    END IF;
    IF TG_TABLE_NAME = 'article_translations' THEN
      v_details := v_details || jsonb_build_object(
        'lang', NEW.lang,
        'from_status', NULL,
        'to_status', NEW.status
      );
    ELSIF TG_TABLE_NAME = 'user_roles' THEN
      v_details := v_details || jsonb_build_object('role', NEW.role);
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF TG_TABLE_NAME IN ('user_roles', 'article_translations', 'advertising_placements') THEN
      v_target_id := NEW.id;
    END IF;
    IF TG_TABLE_NAME = 'article_translations' THEN
      IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
        -- Audit status transitions, approvals, and deletions without noisy draft keystroke logs
        RETURN NEW;
      END IF;
      v_details := v_details || jsonb_build_object(
        'lang', NEW.lang,
        'from_status', OLD.status,
        'to_status', NEW.status
      );
    ELSIF TG_TABLE_NAME = 'user_roles' THEN
      v_details := v_details || jsonb_build_object('role', NEW.role);
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    IF TG_TABLE_NAME IN ('user_roles', 'article_translations', 'advertising_placements') THEN
      v_target_id := OLD.id;
    END IF;
    IF TG_TABLE_NAME = 'article_translations' THEN
      v_details := v_details || jsonb_build_object(
        'lang', OLD.lang,
        'from_status', OLD.status,
        'to_status', NULL
      );
    ELSIF TG_TABLE_NAME = 'user_roles' THEN
      v_details := v_details || jsonb_build_object('role', OLD.role);
    END IF;
  END IF;

  INSERT INTO public.audit_logs (actor_id, actor_role, action, target_table, target_id, metadata)
  VALUES (
    v_actor,
    v_role,
    lower(TG_OP) || '_' || TG_TABLE_NAME,
    TG_TABLE_NAME,
    v_target_id,
    v_details
  );

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_article_translations ON public.article_translations;
CREATE TRIGGER trg_audit_article_translations
  AFTER INSERT OR UPDATE OR DELETE ON public.article_translations
  FOR EACH ROW EXECUTE FUNCTION public.record_security_audit_event();
