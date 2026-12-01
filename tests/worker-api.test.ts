import {describe, expect, it, vi} from 'vitest';
import {createWorkerHandler} from '@/workers/src/index';
import {VerifiedCaller, WorkerEnv} from '@/workers/src/security/middleware';

const BASE_ENV: WorkerEnv = {
  SUPABASE_URL: 'https://demo.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-placeholder',
  ALLOWED_ORIGINS: 'https://h22rg.example',
  ENVIRONMENT: 'staging',
};

function makeFakeServiceClient(overrides?: {
  profiles?: Array<Record<string, unknown>>;
  userRoles?: Array<Record<string, unknown>>;
  articles?: Array<Record<string, unknown>>;
  translations?: Array<Record<string, unknown>>;
  siteSettings?: Array<Record<string, unknown>>;
  auditLogs?: Array<Record<string, unknown>>;
}) {
  const insertedAuditLogs: Array<Record<string, unknown>> = [];
  const upsertedRoles: Array<Record<string, unknown>> = [];
  const updatedTranslations: Array<Record<string, unknown>> = [];

  const profiles = overrides?.profiles ?? [
    {id: '00000000-0000-4000-8000-000000000001', display_name: 'Owner User', preferred_language: 'en', mfa_enforced: true, is_active: true, created_at: '2026-12-01'},
    {id: '00000000-0000-4000-8000-000000000002', display_name: 'Admin User', preferred_language: 'en', mfa_enforced: true, is_active: true, created_at: '2026-12-01'},
    {id: '00000000-0000-4000-8000-000000000005', display_name: 'Author User', preferred_language: 'en', mfa_enforced: false, is_active: true, created_at: '2026-12-01'},
  ];
  const userRoles = overrides?.userRoles ?? [
    {user_id: '00000000-0000-4000-8000-000000000001', role: 'owner', granted_by: '00000000-0000-4000-8000-000000000001'},
    {user_id: '00000000-0000-4000-8000-000000000002', role: 'admin', granted_by: '00000000-0000-4000-8000-000000000001'},
    {user_id: '00000000-0000-4000-8000-000000000005', role: 'author', granted_by: '00000000-0000-4000-8000-000000000002'},
  ];
  const articles = overrides?.articles ?? [
    {id: '10000000-0000-4000-8000-000000000001', created_by: '00000000-0000-4000-8000-000000000005', category_id: 'cat-1', is_featured: false, is_sponsored: false},
    {id: '10000000-0000-4000-8000-000000000002', created_by: '00000000-0000-4000-8000-000000000099', category_id: 'cat-1', is_featured: false, is_sponsored: false},
  ];
  const translations = overrides?.translations ?? [
    {id: '20000000-0000-4000-8000-000000000001', article_id: '10000000-0000-4000-8000-000000000001', lang: 'en', slug: 'author-draft', title: 'Author Draft', excerpt: 'Excerpt one', status: 'draft', reading_time_minutes: 4, published_at: null, updated_at: '2026-12-01'},
    {id: '20000000-0000-4000-8000-000000000002', article_id: '10000000-0000-4000-8000-000000000002', lang: 'en', slug: 'review-piece', title: 'Review Piece', excerpt: 'Excerpt two', status: 'editorial_review', reading_time_minutes: 5, published_at: null, updated_at: '2026-12-01'},
  ];

  const client = {
    from: (table: string) => {
      if (table === 'profiles') {
        return {
          select: () => ({
            order: async () => ({data: profiles, error: null}),
            eq: (_col: string, val: string) => ({
              maybeSingle: async () => ({data: profiles.find((p) => p.id === val) ?? null, error: null}),
            }),
          }),
          update: () => ({
            eq: async () => ({error: null}),
          }),
        };
      }
      if (table === 'user_roles') {
        return {
          select: (_cols: string, opts?: {count?: string; head?: boolean}) => {
            if (opts?.head) {
              return {
                eq: async (_c: string, v: string) => ({
                  count: userRoles.filter((r) => r.role === v).length,
                  error: null,
                }),
              };
            }
            return Object.assign(Promise.resolve({data: userRoles, error: null}), {
              eq: (_c: string, val: string) => ({
                maybeSingle: async () => ({
                  data: userRoles.find((r) => r.user_id === val) ?? null,
                  error: null,
                }),
              }),
            });
          },
          upsert: async (row: Record<string, unknown>) => {
            upsertedRoles.push(row);
            return {error: null};
          },
          delete: () => ({
            eq: async () => ({error: null}),
          }),
        };
      }
      if (table === 'articles') {
        return {
          select: () =>
            Object.assign(Promise.resolve({data: articles, error: null}), {
              eq: (_c: string, val: string) => ({
                maybeSingle: async () => ({
                  data: articles.find((a) => a.id === val) ?? null,
                  error: null,
                }),
              }),
            }),
        };
      }
      if (table === 'article_translations') {
        return {
          select: () => ({
            eq: (_c: string, val: string) => ({
              maybeSingle: async () => ({data: translations.find((t) => t.id === val) ?? null, error: null}),
            }),
            order: () => ({
              limit: async () => ({data: translations, error: null}),
            }),
          }),
          update: (fields: Record<string, unknown>) => ({
            eq: () => ({
              select: () => ({
                single: async () => {
                  updatedTranslations.push(fields);
                  return {data: {id: translations[0].id, status: fields.status, published_at: fields.published_at ?? null}, error: null};
                },
              }),
            }),
          }),
        };
      }
      if (table === 'editorial_reviews') {
        return {insert: async () => ({error: null})};
      }
      if (table === 'site_settings') {
        return {
          select: () => ({
            order: async () => ({
              data: overrides?.siteSettings ?? [{key: 'editorial.mode', value: {strict: true}, is_public: false, updated_at: '2026-12-01'}],
              error: null,
            }),
          }),
          upsert: (row: Record<string, unknown>) => ({
            select: () => ({
              single: async () => ({data: row, error: null}),
            }),
          }),
        };
      }
      if (table === 'audit_logs') {
        return {
          insert: async (row: Record<string, unknown>) => {
            insertedAuditLogs.push(row);
            return {error: null};
          },
          select: () => ({
            order: () => ({
              limit: async () => ({data: overrides?.auditLogs ?? insertedAuditLogs, error: null}),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
  };

  return {client: client as never, insertedAuditLogs, upsertedRoles, updatedTranslations};
}

describe('Stage 04 — Cloudflare Worker API Authentication, RBAC & Validation', () => {
  it('rejects unauthenticated requests across protected endpoints with 401', async () => {
    const fakeDb = makeFakeServiceClient();
    const worker = createWorkerHandler({
      verifyBearerToken: async () => null,
      createServiceClient: () => fakeDb.client,
    });

    for (const [method, url] of [
      ['GET', 'https://h22rg.example/api/auth/session'],
      ['GET', 'https://h22rg.example/api/admin/users'],
      ['GET', 'https://h22rg.example/api/editorial/articles'],
      ['GET', 'https://h22rg.example/api/owner/settings'],
      ['GET', 'https://h22rg.example/api/admin/audit-logs'],
    ] as const) {
      const res = await worker.fetch(new Request(url, {method}), BASE_ENV);
      expect(res.status).toBe(401);
    }
  });

  it('allows AAL1 introspection on /api/auth/session while blocking privileged Worker routes without AAL2', async () => {
    const fakeDb = makeFakeServiceClient();
    const aal1Admin: VerifiedCaller = {
      userId: '00000000-0000-4000-8000-000000000002',
      email: 'admin@h22rg.example',
      role: 'admin',
      aal: 'aal1',
      displayName: 'Admin User',
      preferredLanguage: 'en',
      mfaEnforced: true,
      isActive: true,
    };

    const worker = createWorkerHandler({
      verifyBearerToken: async () => aal1Admin,
      createServiceClient: () => fakeDb.client,
    });

    const sessionRes = await worker.fetch(
      new Request('https://h22rg.example/api/auth/session', {
        headers: {Authorization: 'Bearer valid'},
      }),
      BASE_ENV,
    );
    expect(sessionRes.status).toBe(200);
    const sessionBody = (await sessionRes.json()) as {requiresMfa: boolean; mfaSatisfied: boolean};
    expect(sessionBody).toMatchObject({requiresMfa: true, mfaSatisfied: false});

    const usersRes = await worker.fetch(
      new Request('https://h22rg.example/api/admin/users', {
        headers: {Authorization: 'Bearer valid'},
      }),
      BASE_ENV,
    );
    expect(usersRes.status).toBe(403);
  });

  it('enforces F-03 admin isolation, blocks self-role modification, and locks owner settings to Owner only', async () => {
    const fakeDb = makeFakeServiceClient();
    let currentCaller: VerifiedCaller = {
      userId: '00000000-0000-4000-8000-000000000002',
      email: 'admin@h22rg.example',
      role: 'admin',
      aal: 'aal2',
    };

    const worker = createWorkerHandler({
      verifyBearerToken: async () => currentCaller,
      createServiceClient: () => fakeDb.client,
    });

    // Admin list excludes owner & admin rows (F-03)
    const usersRes = await worker.fetch(
      new Request('https://h22rg.example/api/admin/users', {
        headers: {Authorization: 'Bearer admin-aal2'},
      }),
      BASE_ENV,
    );
    expect(usersRes.status).toBe(200);
    const usersBody = (await usersRes.json()) as {users: Array<{role: string}>};
    expect(usersBody.users.every((u) => u.role !== 'owner' && u.role !== 'admin')).toBe(true);

    // Admin cannot assign owner role or modify owner profile
    const escalateRes = await worker.fetch(
      new Request('https://h22rg.example/api/admin/users/role', {
        method: 'POST',
        headers: {Authorization: 'Bearer admin-aal2', 'Content-Type': 'application/json'},
        body: JSON.stringify({
          targetUserId: '00000000-0000-4000-8000-000000000005',
          role: 'owner',
        }),
      }),
      BASE_ENV,
    );
    expect(escalateRes.status).toBe(403);

    const deactivateOwnerRes = await worker.fetch(
      new Request('https://h22rg.example/api/admin/users/status', {
        method: 'PATCH',
        headers: {Authorization: 'Bearer admin-aal2', 'Content-Type': 'application/json'},
        body: JSON.stringify({
          targetUserId: '00000000-0000-4000-8000-000000000001',
          isActive: false,
        }),
      }),
      BASE_ENV,
    );
    expect(deactivateOwnerRes.status).toBe(403);

    // Admin CANNOT access Owner-only settings
    const adminSettingsRes = await worker.fetch(
      new Request('https://h22rg.example/api/owner/settings', {
        headers: {Authorization: 'Bearer admin-aal2'},
      }),
      BASE_ENV,
    );
    expect(adminSettingsRes.status).toBe(403);

    // Admin CAN promote Author -> Editor and it writes an audit log
    const assignEditorRes = await worker.fetch(
      new Request('https://h22rg.example/api/admin/users/role', {
        method: 'POST',
        headers: {Authorization: 'Bearer admin-aal2', 'Content-Type': 'application/json'},
        body: JSON.stringify({
          targetUserId: '00000000-0000-4000-8000-000000000005',
          role: 'editor',
        }),
      }),
      BASE_ENV,
    );
    expect(assignEditorRes.status).toBe(200);
    expect(fakeDb.upsertedRoles).toHaveLength(1);
    expect(fakeDb.insertedAuditLogs).toHaveLength(1);

    // Owner with AAL2 CAN read and update owner settings
    currentCaller = {
      userId: '00000000-0000-4000-8000-000000000001',
      email: 'owner@h22rg.example',
      role: 'owner',
      aal: 'aal2',
    };
    const ownerSettingsRes = await worker.fetch(
      new Request('https://h22rg.example/api/owner/settings', {
        method: 'PUT',
        headers: {Authorization: 'Bearer owner-aal2', 'Content-Type': 'application/json'},
        body: JSON.stringify({
          key: 'editorial.strict_sources',
          value: {enabled: true},
          isPublic: false,
        }),
      }),
      BASE_ENV,
    );
    expect(ownerSettingsRes.status).toBe(200);
  });

  it('enforces editorial workflow boundaries on server for Author, Reviewer, and Editor', async () => {
    const fakeDb = makeFakeServiceClient();
    let currentCaller: VerifiedCaller = {
      userId: '00000000-0000-4000-8000-000000000005',
      email: 'author@h22rg.example',
      role: 'author',
      aal: 'aal1',
    };

    const worker = createWorkerHandler({
      verifyBearerToken: async () => currentCaller,
      createServiceClient: () => fakeDb.client,
    });

    // Author only sees their own draft in /api/editorial/articles
    const authorQueue = await worker.fetch(
      new Request('https://h22rg.example/api/editorial/articles', {
        headers: {Authorization: 'Bearer author'},
      }),
      BASE_ENV,
    );
    expect(authorQueue.status).toBe(200);
    const authorItems = ((await authorQueue.json()) as {items: Array<{slug: string}>}).items;
    expect(authorItems.map((i) => i.slug)).toEqual(['author-draft']);

    // Author cannot publish directly
    const authorPub = await worker.fetch(
      new Request('https://h22rg.example/api/editorial/articles/transition', {
        method: 'POST',
        headers: {Authorization: 'Bearer author', 'Content-Type': 'application/json'},
        body: JSON.stringify({
          translationId: '20000000-0000-4000-8000-000000000001',
          toStatus: 'published',
        }),
      }),
      BASE_ENV,
    );
    expect(authorPub.status).toBe(403);

    // Reviewer cannot publish, but can move editorial_review -> fact_check
    currentCaller = {
      userId: '00000000-0000-4000-8000-000000000004',
      email: 'reviewer@h22rg.example',
      role: 'reviewer',
      aal: 'aal1',
    };
    const reviewerPub = await worker.fetch(
      new Request('https://h22rg.example/api/editorial/articles/transition', {
        method: 'POST',
        headers: {Authorization: 'Bearer reviewer', 'Content-Type': 'application/json'},
        body: JSON.stringify({
          translationId: '20000000-0000-4000-8000-000000000002',
          toStatus: 'published',
        }),
      }),
      BASE_ENV,
    );
    expect(reviewerPub.status).toBe(403);

    const reviewerFactCheck = await worker.fetch(
      new Request('https://h22rg.example/api/editorial/articles/transition', {
        method: 'POST',
        headers: {Authorization: 'Bearer reviewer', 'Content-Type': 'application/json'},
        body: JSON.stringify({
          translationId: '20000000-0000-4000-8000-000000000002',
          toStatus: 'fact_check',
          notes: 'Sources verified cleanly.',
        }),
      }),
      BASE_ENV,
    );
    expect(reviewerFactCheck.status).toBe(200);
  });

  it('validates JSON payloads, rejects untrusted origins, blocks open redirects, and rate-limits login/reset guards', async () => {
    const fakeDb = makeFakeServiceClient();
    const mockLimiter = {
      limit: vi.fn().mockResolvedValueOnce({success: true}).mockResolvedValueOnce({success: false}),
    };
    const worker = createWorkerHandler({
      verifyBearerToken: async () => null,
      createServiceClient: () => fakeDb.client,
    });

    // Reject untrusted CSRF origin on mutating endpoint
    const badOriginRes = await worker.fetch(
      new Request('https://h22rg.example/api/auth/login-guard', {
        method: 'POST',
        headers: {Origin: 'https://evil.example', 'Content-Type': 'application/json'},
        body: JSON.stringify({email: 'staff@h22rg.example'}),
      }),
      BASE_ENV,
    );
    expect(badOriginRes.status).toBe(403);

    // Reject open redirect on password-reset-guard
    const badRedirectRes = await worker.fetch(
      new Request('https://h22rg.example/api/auth/password-reset-guard', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          email: 'staff@h22rg.example',
          redirectTo: 'https://evil.example/steal-token',
        }),
      }),
      BASE_ENV,
    );
    expect(badRedirectRes.status).toBe(400);

    // Reject invalid JSON & wrong content-type
    const badTypeRes = await worker.fetch(
      new Request('https://h22rg.example/api/auth/login-guard', {
        method: 'POST',
        headers: {'Content-Type': 'text/plain'},
        body: 'hello',
      }),
      BASE_ENV,
    );
    expect(badTypeRes.status).toBe(415);

    const badEmailRes = await worker.fetch(
      new Request('https://h22rg.example/api/auth/login-guard', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({email: 'not-an-email'}),
      }),
      BASE_ENV,
    );
    expect(badEmailRes.status).toBe(400);

    // Distributed rate-limit enforcement on /api/auth/login-guard
    const envWithLimiter = {...BASE_ENV, LOGIN_RATE_LIMITER: mockLimiter};
    const okRes = await worker.fetch(
      new Request('https://h22rg.example/api/auth/login-guard', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({email: 'staff@h22rg.example'}),
      }),
      envWithLimiter,
    );
    expect(okRes.status).toBe(200);

    const blockedRes = await worker.fetch(
      new Request('https://h22rg.example/api/auth/login-guard', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({email: 'staff@h22rg.example'}),
      }),
      envWithLimiter,
    );
    expect(blockedRes.status).toBe(429);
  });
});
