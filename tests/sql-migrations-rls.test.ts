import fs from 'fs';
import path from 'path';
import {describe, expect, it} from 'vitest';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'supabase/migrations');
const sql0001 = fs.readFileSync(path.join(MIGRATIONS_DIR, '0001_initial_schema.sql'), 'utf8');
const sql0002 = fs.readFileSync(
  path.join(MIGRATIONS_DIR, '0002_rls_and_security_triggers.sql'),
  'utf8',
);
const sql0003 = fs.readFileSync(
  path.join(MIGRATIONS_DIR, '0003_storage_and_seed_categories.sql'),
  'utf8',
);
const sql0004 = fs.readFileSync(
  path.join(MIGRATIONS_DIR, '0004_stage03_security_remediation.sql'),
  'utf8',
);

const REQUIRED_TABLES = [
  'profiles',
  'user_roles',
  'media_assets',
  'authors',
  'categories',
  'category_translations',
  'articles',
  'article_translations',
  'tags',
  'article_tags',
  'editorial_reviews',
  'article_sources',
  'publication_schedule',
  'advertising_placements',
  'site_settings',
  'audit_logs',
];

describe('Stage 03 — SQL Migrations & RLS Structural Verification', () => {
  it('defines all 16 normalized tables and enables RLS on every single table', () => {
    for (const table of REQUIRED_TABLES) {
      expect(sql0001).toMatch(new RegExp(`CREATE TABLE IF NOT EXISTS public\\.${table}\\b`));
      expect(sql0002).toMatch(
        new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY;`),
      );
    }
  });

  it('protects audit_logs against updates and deletes via RLS and database trigger', () => {
    expect(sql0002).toContain('CREATE TRIGGER trg_audit_logs_immutable');
    expect(sql0002).toContain('BEFORE UPDATE OR DELETE ON public.audit_logs');
    expect(sql0002).not.toMatch(/FOR UPDATE.*ON public\.audit_logs/);
    expect(sql0002).not.toMatch(/FOR DELETE.*ON public\.audit_logs/);
  });

  it('prevents public registration from granting roles and locks owner bootstrap to service_role with advisory lock (F-06)', () => {
    // handle_new_auth_user creates profiles only
    const signupMatch = sql0002.match(
      /CREATE OR REPLACE FUNCTION public\.handle_new_auth_user\(\)[\s\S]*?\$\$;/,
    );
    expect(signupMatch).not.toBeNull();
    expect(signupMatch?.[0]).not.toContain('INSERT INTO public.user_roles');

    // bootstrap_initial_owner is locked to service_role, uses pg_advisory_xact_lock, and checks single-owner guard
    expect(sql0004).toContain("pg_advisory_xact_lock(hashtext('h22rg_bootstrap_initial_owner'))");
    expect(sql0004).toContain(
      'REVOKE ALL ON FUNCTION public.bootstrap_initial_owner(uuid) FROM PUBLIC, anon, authenticated;',
    );
    expect(sql0004).toContain(
      'GRANT EXECUTE ON FUNCTION public.bootstrap_initial_owner(uuid) TO service_role;',
    );
    expect(sql0004).toContain("IF EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'owner')");
  });

  it('restricts public access to published articles, fixes table-qualified RLS correlations (F-01, F-02, F-03), and isolates private-drafts storage', () => {
    expect(sql0002).toContain('CREATE POLICY article_translations_public_read ON public.article_translations');
    expect(sql0002).toContain("USING (status = 'published')");
    expect(sql0003).toMatch(/\(\s*'private-drafts',\s*'private-drafts',\s*false/);
    expect(sql0003).toContain('CREATE POLICY storage_private_drafts_read ON storage.objects');
    expect(sql0003).toContain("name NOT LIKE '%..%'");

    // F-01: article_tags_public_read explicitly correlates public.article_tags.article_id
    expect(sql0004).toContain('CREATE POLICY article_tags_public_read ON public.article_tags');
    expect(sql0004).toContain('atx.article_id = public.article_tags.article_id');

    // F-02: articles_public_read_published explicitly correlates public.articles.id
    expect(sql0004).toContain('CREATE POLICY articles_public_read_published ON public.articles');
    expect(sql0004).toContain('atx.article_id = public.articles.id');

    // F-03: profiles_admin_manage_editorial_staff explicitly correlates public.profiles.id
    expect(sql0004).toContain('CREATE POLICY profiles_admin_manage_editorial_staff ON public.profiles');
    expect(sql0004).toContain('ur.user_id = public.profiles.id');
  });

  it('prevents post-publish author mutations on articles/tags, locks media_assets immutable fields (F-05), and audits article_translations transitions (F-06)', () => {
    expect(sql0002).toContain('CREATE TRIGGER trg_guard_profile_mutation');
    expect(sql0002).toContain('CREATE TRIGGER trg_guard_articles_metadata');
    expect(sql0002).not.toContain('audit_logs_insert_authenticated_staff');
    expect(sql0002).toContain('CREATE TRIGGER trg_audit_user_roles');
    expect(sql0002).toContain('CREATE POLICY article_sources_author_draft_manage ON public.article_sources');
    expect(sql0002).toContain('verified_by IS NULL');

    // F-05: Author post-approval/publish locks + created_by / translation_group_id immutability
    expect(sql0004).toContain("atx.status IN ('approved', 'scheduled', 'published', 'archived')");
    expect(sql0004).toContain('NEW.created_by := OLD.created_by;');
    expect(sql0004).toContain('NEW.translation_group_id := OLD.translation_group_id;');
    expect(sql0004).toContain('CREATE POLICY article_tags_author_draft_write ON public.article_tags');
    expect(sql0004).toContain('CREATE POLICY article_tags_editorial_write ON public.article_tags');

    // F-05: Media asset immutable storage metadata trigger
    expect(sql0004).toContain('CREATE TRIGGER trg_guard_media_assets_immutability');
    expect(sql0004).toContain('NEW.storage_bucket IS DISTINCT FROM OLD.storage_bucket');
    expect(sql0004).toContain('NEW.storage_path IS DISTINCT FROM OLD.storage_path');
    expect(sql0004).toContain('NEW.mime_type IS DISTINCT FROM OLD.mime_type');
    expect(sql0004).toContain('NEW.byte_size IS DISTINCT FROM OLD.byte_size');
    expect(sql0004).toContain('NEW.uploaded_by IS DISTINCT FROM OLD.uploaded_by');

    // F-06: Article translation audit trigger attached
    expect(sql0004).toContain('CREATE TRIGGER trg_audit_article_translations');
    expect(sql0004).toContain('AFTER INSERT OR UPDATE OR DELETE ON public.article_translations');
  });

  it('contains no hardcoded credentials or destructive DROP TABLE statements across all migrations', () => {
    const combined = `${sql0001}\n${sql0002}\n${sql0003}\n${sql0004}`;
    expect(combined).not.toMatch(/DROP TABLE/i);
    expect(combined).not.toMatch(/TRUNCATE/i);
    expect(combined).not.toMatch(/password\s*[:=]\s*['"][^'"]+['"]/i);
  });

  it('configures ephemeral local GitHub Actions CI without linking to hosted or production Supabase', () => {
    const workflow = fs.readFileSync(
      path.resolve(process.cwd(), '.github/workflows/stage03-security-ci.yml'),
      'utf8',
    );
    const configJsonc = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase/config.jsonc'),
      'utf8',
    );
    const ciScript = fs.readFileSync(
      path.resolve(process.cwd(), 'scripts/verify-local-supabase-ci.mjs'),
      'utf8',
    );

    expect(fs.existsSync(path.resolve(process.cwd(), 'bun.lock'))).toBe(true);
    expect(workflow).toContain('pull_request:');
    expect(workflow).toContain('workflow_dispatch:');
    expect(workflow).toContain('oven-sh/setup-bun@v2');
    expect(workflow).toContain('bun install --frozen-lockfile');
    expect(workflow).not.toContain('cache: "npm"');
    expect(workflow).toContain('npx supabase start');
    expect(workflow).toContain('npx supabase db reset --no-seed');
    expect(workflow).toContain('supabase/tests/live_rls_verification.sql');
    expect(workflow).toContain('scripts/verify-csp-and-ratelimit.mjs');
    expect(workflow).toContain('scripts/verify-local-supabase-ci.mjs');
    expect(workflow).not.toContain('--linked');
    expect(workflow).not.toContain('supabase db push');
    expect(workflow).not.toContain('SUPABASE_ACCESS_TOKEN');

    expect(configJsonc).toContain('"project_id": "h22rg-intelligence-local-ci"');
    expect(configJsonc).toContain('"minimum_password_length": 12');
    expect(ciScript).toContain("parsed.hostname === '127.0.0.1'");
  });
});
