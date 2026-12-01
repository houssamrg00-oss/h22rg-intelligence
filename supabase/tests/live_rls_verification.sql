-- ============================================================================
-- H22RG Intelligence — Disposable Test Project Live PostgreSQL RLS Verification
-- Run inside a transaction on a DISPOSABLE Supabase test project ONLY.
-- Ends with ROLLBACK so zero test records persist.
-- ============================================================================

BEGIN;

-- 1. Create disposable test auth users (requires Supabase SQL Editor / postgres role)
INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, raw_user_meta_data, aud, role)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'owner-test@h22rg.invalid', 'not-used', now(), '{"display_name":"Test Owner"}', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'admin-test@h22rg.invalid', 'not-used', now(), '{"display_name":"Test Admin"}', 'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'author1-test@h22rg.invalid', 'not-used', now(), '{"display_name":"Author One"}', 'authenticated', 'authenticated'),
  ('44444444-4444-4444-4444-444444444444', 'author2-test@h22rg.invalid', 'not-used', now(), '{"display_name":"Author Two"}', 'authenticated', 'authenticated'),
  ('55555555-5555-5555-5555-555555555555', 'reviewer-test@h22rg.invalid', 'not-used', now(), '{"display_name":"Reviewer One"}', 'authenticated', 'authenticated'),
  ('66666666-6666-6666-6666-666666666666', 'public-user@h22rg.invalid', 'not-used', now(), '{"display_name":"Public Signup"}', 'authenticated', 'authenticated'),
  ('77777777-7777-7777-7777-777777777777', 'editor-test@h22rg.invalid', 'not-used', now(), '{"display_name":"Editor One"}', 'authenticated', 'authenticated');

-- Verify handle_new_auth_user granted ZERO roles on signup
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = '66666666-6666-6666-6666-666666666666') THEN
    RAISE EXCEPTION 'FAIL: Public signup received a role!';
  END IF;
END $$;

-- 2. Bootstrap Owner (as service_role) & assign Admin / Authors / Reviewer / Editor
SET LOCAL role = service_role;
SELECT public.bootstrap_initial_owner('11111111-1111-1111-1111-111111111111'::uuid);

-- Verify second bootstrap call fails
DO $$
BEGIN
  PERFORM public.bootstrap_initial_owner('22222222-2222-2222-2222-222222222222'::uuid);
  RAISE EXCEPTION 'FAIL: Second Owner bootstrap should have failed!';
EXCEPTION
  WHEN OTHERS THEN
    IF SQLERRM NOT LIKE '%Owner already exists%' THEN RAISE; END IF;
END $$;

INSERT INTO public.user_roles (user_id, role, granted_by)
VALUES
  ('22222222-2222-2222-2222-222222222222', 'admin', '11111111-1111-1111-1111-111111111111'),
  ('33333333-3333-3333-3333-333333333333', 'author', '11111111-1111-1111-1111-111111111111'),
  ('44444444-4444-4444-4444-444444444444', 'author', '11111111-1111-1111-1111-111111111111'),
  ('55555555-5555-5555-5555-555555555555', 'reviewer', '11111111-1111-1111-1111-111111111111'),
  ('77777777-7777-7777-7777-777777777777', 'editor', '11111111-1111-1111-1111-111111111111');

INSERT INTO public.site_settings (key, value, is_public, updated_by)
VALUES ('owner_security_policy_test', '{"mfaRequired":true}'::jsonb, false, '11111111-1111-1111-1111-111111111111');

-- Create author profiles & seed a draft article + reviewable article + published article + tags + media
INSERT INTO public.authors (id, profile_id, slug, full_name, is_public)
VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333', 'author-one', 'Author One', true);

INSERT INTO public.tags (id, slug, name_en, name_fr, name_ar)
VALUES
  ('77777777-7777-7777-7777-777777777771', 'draft-only-tag', 'Draft Only Tag', 'Tag Brouillon', 'وسم مسودة'),
  ('77777777-7777-7777-7777-777777777772', 'published-tag', 'Published Tag', 'Tag Publié', 'وسم منشور');

INSERT INTO public.articles (id, category_id, primary_author_id, created_by)
SELECT 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', id, 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333'
FROM public.categories WHERE slug = 'markets-finance' LIMIT 1;

INSERT INTO public.articles (id, category_id, primary_author_id, created_by)
SELECT 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbc', id, 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333'
FROM public.categories WHERE slug = 'markets-finance' LIMIT 1;

INSERT INTO public.article_translations (id, article_id, lang, slug, title, excerpt, status)
VALUES
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'en', 'author-one-draft', 'Author One Draft', 'Educational draft excerpt for testing RLS.', 'draft'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccd', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbc', 'en', 'author-one-published', 'Author One Published', 'Published intelligence brief excerpt for testing RLS.', 'draft');

INSERT INTO public.article_tags (article_id, tag_id)
VALUES
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '77777777-7777-7777-7777-777777777771'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbc', '77777777-7777-7777-7777-777777777772');

INSERT INTO public.media_assets (id, storage_bucket, storage_path, mime_type, byte_size, alt_text, uploaded_by, visibility)
VALUES
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'private-drafts', '33333333-3333-3333-3333-333333333333/chart.webp', 'image/webp', 2048, 'Initial chart', '33333333-3333-3333-3333-333333333333', 'private');

-- Role 1 (Author One) submits draft -> editorial_review, and is denied self-publishing
RESET role;
SET LOCAL role = authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated","aal":"aal1"}', true);

UPDATE public.article_translations
SET status = 'editorial_review'
WHERE id = 'cccccccc-cccc-cccc-cccc-cccccccccccc';

DO $$
BEGIN
  UPDATE public.article_translations SET status = 'published' WHERE id = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  RAISE EXCEPTION 'FAIL: Author published own article!';
EXCEPTION
  WHEN OTHERS THEN
    IF SQLERRM LIKE 'FAIL%' THEN RAISE; END IF;
END $$;

-- Role 2 (Reviewer) moves editorial_review -> fact_check + logs editorial review, and is denied publishing
SELECT set_config('request.jwt.claims', '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated","aal":"aal1"}', true);

UPDATE public.article_translations
SET status = 'fact_check'
WHERE id = 'cccccccc-cccc-cccc-cccc-cccccccccccc';

INSERT INTO public.editorial_reviews (article_translation_id, reviewer_id, stage, decision, notes)
VALUES ('cccccccc-cccc-cccc-cccc-cccccccccccc', '55555555-5555-5555-5555-555555555555', 'fact_check', 'approved', 'Primary statistical tables verified.');

DO $$
BEGIN
  UPDATE public.article_translations SET status = 'published' WHERE id = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  RAISE EXCEPTION 'FAIL: Reviewer published article!';
EXCEPTION
  WHEN OTHERS THEN
    IF SQLERRM LIKE 'FAIL%' THEN RAISE; END IF;
END $$;

-- Return article 1 to draft for draft-vs-published tests
UPDATE public.article_translations
SET status = 'draft'
WHERE id = 'cccccccc-cccc-cccc-cccc-cccccccccccc';

-- Role 3 (Editor) approves and publishes article 2, and is denied managing roles or sensitive site_settings
SELECT set_config('request.jwt.claims', '{"sub":"77777777-7777-7777-7777-777777777777","role":"authenticated","aal":"aal2"}', true);

UPDATE public.article_translations
SET status = 'published'
WHERE id = 'cccccccc-cccc-cccc-cccc-cccccccccccd';

DO $$
BEGIN
  INSERT INTO public.user_roles (user_id, role) VALUES ('66666666-6666-6666-6666-666666666666', 'author');
  RAISE EXCEPTION 'FAIL: Editor assigned user role!';
EXCEPTION
  WHEN OTHERS THEN
    IF SQLERRM LIKE 'FAIL%' THEN RAISE; END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.site_settings WHERE key = 'owner_security_policy_test') THEN
    RAISE EXCEPTION 'FAIL: Editor read sensitive owner-only site_settings!';
  END IF;
END $$;

-- Role 4 (anon): F-01 & F-02 verification
RESET role;
SET LOCAL role = anon;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.article_translations WHERE id = 'cccccccc-cccc-cccc-cccc-cccccccccccc') THEN
    RAISE EXCEPTION 'FAIL: Anon could read draft article_translations!';
  END IF;

  IF EXISTS (SELECT 1 FROM public.articles WHERE id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') THEN
    RAISE EXCEPTION 'FAIL: Anon could read draft parent articles row!';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.articles WHERE id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbc') THEN
    RAISE EXCEPTION 'FAIL (F-02): Anon could NOT read published parent articles row!';
  END IF;

  IF EXISTS (SELECT 1 FROM public.article_tags WHERE article_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') THEN
    RAISE EXCEPTION 'FAIL (F-01): Anon could read tags on draft article!';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.article_tags WHERE article_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbc') THEN
    RAISE EXCEPTION 'FAIL (F-01): Anon could NOT read tags on published article!';
  END IF;
END $$;

-- Re-verify Author One post-publish locks + media_assets immutability (F-05) & Author Two isolation
RESET role;
SET LOCAL role = authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated","aal":"aal1"}', true);

DO $$
BEGIN
  UPDATE public.articles SET is_featured = false WHERE id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbc';
  IF FOUND THEN
    RAISE EXCEPTION 'FAIL (F-05): Author modified published parent article!';
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    IF SQLERRM LIKE 'FAIL%' THEN RAISE; END IF;
END $$;

DO $$
BEGIN
  INSERT INTO public.article_tags (article_id, tag_id)
  VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbc', '77777777-7777-7777-7777-777777777771');
  RAISE EXCEPTION 'FAIL (F-05): Author added tag to published article!';
EXCEPTION
  WHEN OTHERS THEN
    IF SQLERRM LIKE 'FAIL%' THEN RAISE; END IF;
END $$;

DO $$
BEGIN
  UPDATE public.media_assets
  SET mime_type = 'application/pdf', storage_path = '33333333-3333-3333-3333-333333333333/other.pdf'
  WHERE id = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
  RAISE EXCEPTION 'FAIL (F-05): Author altered immutable media_assets metadata!';
EXCEPTION
  WHEN OTHERS THEN
    IF SQLERRM LIKE 'FAIL%' THEN RAISE; END IF;
END $$;

SELECT set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated","aal":"aal1"}', true);
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.article_translations WHERE id = 'cccccccc-cccc-cccc-cccc-cccccccccccc') THEN
    RAISE EXCEPTION 'FAIL: Author Two read Author One draft!';
  END IF;
END $$;

-- Role 5 (Administrator): F-03 profile boundary + no Owner escalation + no sensitive site_settings
SELECT set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal2"}', true);
DO $$
BEGIN
  UPDATE public.user_roles SET role = 'owner' WHERE user_id = '22222222-2222-2222-2222-222222222222';
  RAISE EXCEPTION 'FAIL: Admin escalated own role to Owner!';
EXCEPTION
  WHEN OTHERS THEN
    IF SQLERRM LIKE 'FAIL%' THEN RAISE; END IF;
END $$;

DO $$
BEGIN
  UPDATE public.profiles SET is_active = false WHERE id = '11111111-1111-1111-1111-111111111111';
  IF FOUND THEN
    RAISE EXCEPTION 'FAIL (F-03): Admin deactivated Owner profile!';
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.site_settings WHERE key = 'owner_security_policy_test') THEN
    RAISE EXCEPTION 'FAIL: Admin read sensitive owner-only site_settings!';
  END IF;
END $$;

-- Role 6 (Owner): F-06 Audit log trigger verification + sensitive settings access + audit immutability
SELECT set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal2"}', true);
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.site_settings WHERE key = 'owner_security_policy_test') THEN
    RAISE EXCEPTION 'FAIL: Owner could not read sensitive site_settings!';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.audit_logs
    WHERE target_table = 'article_translations'
      AND target_id = 'cccccccc-cccc-cccc-cccc-cccccccccccd'
      AND action = 'update_article_translations'
      AND metadata ->> 'to_status' = 'published'
  ) THEN
    RAISE EXCEPTION 'FAIL (F-06): Missing audit_logs entry for article_translations publish transition!';
  END IF;
END $$;

DO $$
BEGIN
  INSERT INTO public.audit_logs (actor_id, actor_role, action, target_table)
  VALUES ('11111111-1111-1111-1111-111111111111', 'owner', 'forged_event', 'user_roles');
  RAISE EXCEPTION 'FAIL (F-06): Direct client INSERT into audit_logs succeeded!';
EXCEPTION
  WHEN OTHERS THEN
    IF SQLERRM LIKE 'FAIL%' THEN RAISE; END IF;
END $$;

DO $$
BEGIN
  DELETE FROM public.audit_logs;
  RAISE EXCEPTION 'FAIL: Audit logs were deleted!';
EXCEPTION
  WHEN OTHERS THEN
    IF SQLERRM LIKE 'FAIL%' THEN RAISE; END IF;
END $$;

ROLLBACK;
