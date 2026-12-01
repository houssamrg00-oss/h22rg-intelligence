import fs from 'fs';
import path from 'path';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {getPublicSupabaseConfig} from '@/src/lib/supabase/client';
import {
  isMfaSatisfied,
  requiresMfaForRole,
  sanitizePublicErrorMessage,
} from '@/src/security/authPolicy';
import {
  AppRole,
  canAssignOrModifyRole,
  canTransitionArticleStatus,
  hasPermission,
} from '@/src/security/rbac';
import {
  ArticleContentBlockSchema,
  ArticleSourcesSchema,
  MediaAssetUploadSchema,
  StrongPasswordSchema,
} from '@/src/security/validation';
import {
  authorizeWorkerCaller,
  buildSecurityHeaders,
  checkDistributedLoginRateLimit,
  checkLoginRateLimit,
  parseAndValidateSupabaseJwtClaims,
} from '@/workers/src/security/middleware';

describe('Stage 03 — RBAC, Escalation Prevention & Workflow Security', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('enforces explicit permissions for all 5 roles and denies unauthenticated callers', () => {
    const roles: AppRole[] = ['owner', 'admin', 'editor', 'reviewer', 'author'];
    for (const role of roles) {
      expect(typeof hasPermission(role, 'article:create_draft')).toBe('boolean');
    }

    // Owner vs Admin sensitive boundary
    expect(hasPermission('owner', 'settings:manage_owner_only')).toBe(true);
    expect(hasPermission('owner', 'users:manage_admin_owner_roles')).toBe(true);
    expect(hasPermission('admin', 'settings:manage_owner_only')).toBe(false);
    expect(hasPermission('admin', 'users:manage_admin_owner_roles')).toBe(false);
    expect(hasPermission('admin', 'users:manage_editorial_roles')).toBe(true);

    // Editor vs Reviewer vs Author
    expect(hasPermission('editor', 'article:publish')).toBe(true);
    expect(hasPermission('editor', 'ads:manage')).toBe(false);
    expect(hasPermission('reviewer', 'article:fact_check')).toBe(true);
    expect(hasPermission('reviewer', 'article:publish')).toBe(false);
    expect(hasPermission('author', 'article:create_draft')).toBe(true);
    expect(hasPermission('author', 'article:publish')).toBe(false);

    // Unauthenticated / null role
    expect(hasPermission(null, 'article:create_draft')).toBe(false);
  });

  it('blocks self-role assignment and admin-to-owner privilege escalation', () => {
    // Self-role modification blocked for everyone
    expect(
      canAssignOrModifyRole({
        actorId: 'u1',
        actorRole: 'admin',
        targetUserId: 'u1',
        currentTargetRole: 'admin',
        nextRole: 'owner',
      }).allowed,
    ).toBe(false);

    // Admin cannot promote someone to admin or owner, nor demote an owner
    expect(
      canAssignOrModifyRole({
        actorId: 'u1',
        actorRole: 'admin',
        targetUserId: 'u2',
        currentTargetRole: 'editor',
        nextRole: 'admin',
      }).allowed,
    ).toBe(false);

    expect(
      canAssignOrModifyRole({
        actorId: 'u1',
        actorRole: 'admin',
        targetUserId: 'u2',
        currentTargetRole: 'owner',
        nextRole: 'author',
      }).allowed,
    ).toBe(false);

    // Admin CAN assign editorial roles to other users
    expect(
      canAssignOrModifyRole({
        actorId: 'u1',
        actorRole: 'admin',
        targetUserId: 'u2',
        currentTargetRole: 'author',
        nextRole: 'editor',
      }).allowed,
    ).toBe(true);

    // Editor/Author/Reviewer cannot manage roles
    expect(
      canAssignOrModifyRole({
        actorId: 'u1',
        actorRole: 'editor',
        targetUserId: 'u2',
        currentTargetRole: null,
        nextRole: 'author',
      }).allowed,
    ).toBe(false);

    // Owner can assign admin role
    expect(
      canAssignOrModifyRole({
        actorId: 'owner-1',
        actorRole: 'owner',
        targetUserId: 'u2',
        currentTargetRole: 'editor',
        nextRole: 'admin',
      }).allowed,
    ).toBe(true);
  });

  it('enforces author ownership and blocks unauthorized publishing by authors and reviewers', () => {
    // Author editing another author's draft (IDOR attempt)
    expect(
      canTransitionArticleStatus({
        actorId: 'author-1',
        actorRole: 'author',
        isOwnerOfArticle: false,
        fromStatus: 'draft',
        toStatus: 'editorial_review',
      }).allowed,
    ).toBe(false);

    // Author attempting to publish own draft directly
    expect(
      canTransitionArticleStatus({
        actorId: 'author-1',
        actorRole: 'author',
        isOwnerOfArticle: true,
        fromStatus: 'draft',
        toStatus: 'published',
      }).allowed,
    ).toBe(false);

    // Author submitting own draft to editorial_review
    expect(
      canTransitionArticleStatus({
        actorId: 'author-1',
        actorRole: 'author',
        isOwnerOfArticle: true,
        fromStatus: 'draft',
        toStatus: 'editorial_review',
      }).allowed,
    ).toBe(true);

    // Reviewer can return to draft or move to fact_check, but cannot publish
    expect(
      canTransitionArticleStatus({
        actorId: 'rev-1',
        actorRole: 'reviewer',
        isOwnerOfArticle: false,
        fromStatus: 'editorial_review',
        toStatus: 'draft',
      }).allowed,
    ).toBe(true);

    expect(
      canTransitionArticleStatus({
        actorId: 'rev-1',
        actorRole: 'reviewer',
        isOwnerOfArticle: false,
        fromStatus: 'fact_check',
        toStatus: 'published',
      }).allowed,
    ).toBe(false);

    // Editor can approve and publish after fact_check
    expect(
      canTransitionArticleStatus({
        actorId: 'ed-1',
        actorRole: 'editor',
        isOwnerOfArticle: false,
        fromStatus: 'fact_check',
        toStatus: 'approved',
      }).allowed,
    ).toBe(true);
    expect(
      canTransitionArticleStatus({
        actorId: 'ed-1',
        actorRole: 'editor',
        isOwnerOfArticle: false,
        fromStatus: 'approved',
        toStatus: 'published',
      }).allowed,
    ).toBe(true);
  });

  it('enforces MFA, authentication checks, login rate limiting, and safe headers in Worker middleware', () => {
    expect(requiresMfaForRole('owner')).toBe(true);
    expect(requiresMfaForRole('admin')).toBe(true);
    expect(requiresMfaForRole('editor')).toBe(true);
    expect(requiresMfaForRole('author')).toBe(false);

    expect(isMfaSatisfied('admin', 'aal1')).toBe(false);
    expect(isMfaSatisfied('admin', 'aal2')).toBe(true);

    // Unauthenticated rejected with 401
    expect(authorizeWorkerCaller(null, ['editor'])).toEqual({
      authorized: false,
      status: 401,
      message: 'Authentication required.',
    });

    // Missing MFA rejected with 403
    expect(
      authorizeWorkerCaller(
        {userId: 'u1', email: 'ed@h22rg.example', role: 'editor', aal: 'aal1'},
        ['editor'],
      ),
    ).toEqual({
      authorized: false,
      status: 403,
      message: 'Multi-factor authentication required.',
    });

    // Authenticated + valid role + aal2 succeeds
    expect(
      authorizeWorkerCaller(
        {userId: 'u1', email: 'ed@h22rg.example', role: 'editor', aal: 'aal2'},
        ['editor', 'admin'],
      ),
    ).toEqual({authorized: true});

    // Rate limiting after 5 login attempts
    for (let i = 0; i < 5; i++) {
      expect(checkLoginRateLimit('203.0.113.10', 'user@example.com').allowed).toBe(true);
    }
    const blocked = checkLoginRateLimit('203.0.113.10', 'user@example.com');
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Security headers never use wildcard CORS; allowlisted origin matches exactly
    const blockedCors = buildSecurityHeaders('https://evil.example', 'https://h22rg.example');
    expect(blockedCors.get('Access-Control-Allow-Origin')).toBeNull();
    expect(blockedCors.get('X-Content-Type-Options')).toBe('nosniff');
    expect(blockedCors.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");

    const allowedCors = buildSecurityHeaders('https://h22rg.example', 'https://h22rg.example');
    expect(allowedCors.get('Access-Control-Allow-Origin')).toBe('https://h22rg.example');

    // JWT claims validation (iss, aud, exp, top-level aal)
    const makeJwt = (payload: Record<string, unknown>) =>
      `hdr.${btoa(JSON.stringify(payload))}.sig`;
    const nowSec = 1700000000;

    expect(
      parseAndValidateSupabaseJwtClaims(
        makeJwt({
          sub: 'user-1',
          iss: 'https://demo.supabase.co/auth/v1',
          aud: 'authenticated',
          exp: nowSec + 300,
          aal: 'aal2',
        }),
        'https://demo.supabase.co',
        nowSec,
      ),
    ).toEqual({
      sub: 'user-1',
      iss: 'https://demo.supabase.co/auth/v1',
      aud: 'authenticated',
      exp: nowSec + 300,
      aal: 'aal2',
    });

    expect(
      parseAndValidateSupabaseJwtClaims(
        makeJwt({
          sub: 'user-1',
          iss: 'https://attacker.supabase.co/auth/v1',
          aud: 'authenticated',
          exp: nowSec + 300,
        }),
        'https://demo.supabase.co',
        nowSec,
      ),
    ).toBeNull();

    expect(
      parseAndValidateSupabaseJwtClaims(
        makeJwt({
          sub: 'user-1',
          iss: 'https://demo.supabase.co/auth/v1',
          aud: 'anon',
          exp: nowSec + 300,
        }),
        'https://demo.supabase.co',
        nowSec,
      ),
    ).toBeNull();

    expect(
      parseAndValidateSupabaseJwtClaims(
        makeJwt({
          sub: 'user-1',
          iss: 'https://demo.supabase.co/auth/v1',
          aud: 'authenticated',
          exp: nowSec - 10,
        }),
        'https://demo.supabase.co',
        nowSec,
      ),
    ).toBeNull();
  });

  it('rejects service_role keys in VITE_SUPABASE_ANON_KEY and sanitizes internal error messages', () => {
    const fakeServiceRolePayload = btoa(JSON.stringify({role: 'service_role'}));
    vi.stubEnv('VITE_SUPABASE_URL', 'https://demo.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', `header.${fakeServiceRolePayload}.sig`);

    expect(() => getPublicSupabaseConfig()).toThrow(/service_role/i);

    const sanitized = sanitizePublicErrorMessage(
      new Error('violates row-level security policy for table user_roles'),
    );
    expect(sanitized).not.toContain('row-level security');
    expect(sanitized).toBe('Request could not be authorized or processed.');
  });

  it('blocks XSS URLs, storage path traversal, mismatched buckets, and weak passwords', () => {
    // Reject javascript: and data: URLs in article sources
    expect(
      ArticleSourcesSchema.safeParse({
        title: 'XSS Test',
        publisher: 'Untrusted',
        url: 'javascript:alert(1)',
        sourceType: 'institutional',
      }).success,
    ).toBe(false);

    // Reject path traversal & wrong bucket for private media
    expect(
      MediaAssetUploadSchema.safeParse({
        storageBucket: 'public-editorial',
        storagePath: '../../etc/passwd',
        mimeType: 'image/png',
        byteSize: 1024,
        visibility: 'private',
      }).success,
    ).toBe(false);

    // Reject executable MIME type
    expect(
      MediaAssetUploadSchema.safeParse({
        storageBucket: 'private-drafts',
        storagePath: 'drafts/payload.html',
        mimeType: 'text/html',
        byteSize: 512,
        visibility: 'private',
      }).success,
    ).toBe(false);

    // Accept valid private draft asset
    expect(
      MediaAssetUploadSchema.safeParse({
        storageBucket: 'private-drafts',
        storagePath: '2026/12/chart-summary.webp',
        mimeType: 'image/webp',
        byteSize: 45000,
        visibility: 'private',
      }).success,
    ).toBe(true);

    // Distinguish facts, estimates, analysis, and opinion
    expect(
      ArticleContentBlockSchema.safeParse({
        id: 'b1',
        type: 'fact',
        text: 'Central bank policy rate stood at 2.75% in Q3.',
      }).success,
    ).toBe(true);
    expect(
      ArticleContentBlockSchema.safeParse({
        id: 'b2',
        type: 'estimate',
        text: 'Projected range between 2.2% and 2.6%.',
      }).success,
    ).toBe(true);

    // Strong password enforcement
    expect(StrongPasswordSchema.safeParse('weakpass').success).toBe(false);
    expect(StrongPasswordSchema.safeParse('Strong!Pass2026').success).toBe(true);
  });

  it('supports Cloudflare distributed login rate limiting and marks in-memory mode as non-production (F-04)', async () => {
    const localResult = checkLoginRateLimit('198.51.100.7', 'local@example.com');
    expect(localResult.mode).toBe('in_memory_non_production');
    expect(localResult.allowed).toBe(true);

    const mockLimiter = {
      limit: vi.fn().mockResolvedValueOnce({success: true}).mockResolvedValueOnce({success: false}),
    };

    const allowedDistributed = await checkDistributedLoginRateLimit(
      '198.51.100.8',
      'staff@h22rg.example',
      {LOGIN_RATE_LIMITER: mockLimiter},
    );
    expect(allowedDistributed).toEqual({
      allowed: true,
      retryAfterSeconds: 0,
      mode: 'cloudflare_distributed',
    });

    const blockedDistributed = await checkDistributedLoginRateLimit(
      '198.51.100.8',
      'staff@h22rg.example',
      {LOGIN_RATE_LIMITER: mockLimiter},
    );
    expect(blockedDistributed).toEqual({
      allowed: false,
      retryAfterSeconds: 60,
      mode: 'cloudflare_distributed',
    });
    expect(mockLimiter.limit).toHaveBeenCalledTimes(2);
    expect(mockLimiter.limit).toHaveBeenCalledWith({key: '198.51.100.8::staff@h22rg.example'});
  });

  it('keeps index.html free of inline scripts to satisfy strict script-src self CSP (F-07)', () => {
    const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    const themeScriptPath = path.resolve(process.cwd(), 'public/theme-init.js');
    expect(fs.existsSync(themeScriptPath)).toBe(true);

    // Every <script> tag in index.html must use an external src attribute (no inline script bodies)
    const scriptTags = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    expect(scriptTags.length).toBeGreaterThanOrEqual(2);
    for (const [, attrs, body] of scriptTags) {
      expect(attrs).toMatch(/\bsrc=["']\/[^"']+["']/i);
      expect(body.trim()).toBe('');
    }
    expect(html).toContain('<script src="/theme-init.js"></script>');

    const headers = buildSecurityHeaders('https://h22rg.example', 'https://h22rg.example');
    const csp = headers.get('Content-Security-Policy') ?? '';
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
  });

  it('configures wrangler.toml [[ratelimits]] binding and Worker fetch entrypoint enforces 429 & CSP headers', async () => {
    const wranglerToml = fs.readFileSync(path.resolve(process.cwd(), 'wrangler.toml'), 'utf8');
    expect(wranglerToml).toContain('[[ratelimits]]');
    expect(wranglerToml).toContain('name = "LOGIN_RATE_LIMITER"');
    expect(wranglerToml).toContain('period = 60');
    expect(wranglerToml).toContain('directory = "./dist"');

    const workerModule = await import('@/workers/src/index');
    const worker = workerModule.default;

    const mockLimiter = {
      limit: vi.fn().mockResolvedValueOnce({success: true}).mockResolvedValueOnce({success: false}),
    };
    const mockAssets = {
      fetch: vi.fn().mockResolvedValue(
        new Response('<!doctype html><script src="/theme-init.js"></script>', {
          status: 200,
          headers: {'Content-Type': 'text/html'},
        }),
      ),
    };
    const env = {
      SUPABASE_URL: 'https://demo.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-placeholder',
      ALLOWED_ORIGINS: 'https://h22rg.example',
      ENVIRONMENT: 'staging',
      ASSETS: mockAssets,
      LOGIN_RATE_LIMITER: mockLimiter,
    };

    const assetRes = await worker.fetch(new Request('https://h22rg.example/'), env);
    expect(assetRes.status).toBe(200);
    expect(assetRes.headers.get('Content-Security-Policy')).toContain("script-src 'self'");

    const okProbe = await worker.fetch(
      new Request('https://h22rg.example/api/security/rate-limit-probe', {
        method: 'POST',
        headers: {'CF-Connecting-IP': '198.51.100.9', 'Content-Type': 'application/json'},
        body: JSON.stringify({email: 'test@h22rg.example'}),
      }),
      env,
    );
    expect(okProbe.status).toBe(200);
    expect(okProbe.headers.get('X-RateLimit-Mode')).toBe('cloudflare_distributed');

    const limitedProbe = await worker.fetch(
      new Request('https://h22rg.example/api/security/rate-limit-probe', {
        method: 'POST',
        headers: {'CF-Connecting-IP': '198.51.100.9', 'Content-Type': 'application/json'},
        body: JSON.stringify({email: 'test@h22rg.example'}),
      }),
      env,
    );
    expect(limitedProbe.status).toBe(429);
  });
});
