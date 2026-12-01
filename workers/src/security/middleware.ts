import {createClient, SupabaseClient} from '@supabase/supabase-js';
import {SlidingWindowRateLimiter, isMfaSatisfied} from '../../../src/security/authPolicy';
import {AppRole, Permission, hasPermission} from '../../../src/security/rbac';
import {Database} from '../../../src/types/database';
import {SupportedLanguage} from '../../../src/types/editorial';

export interface CloudflareRateLimitBinding {
  limit: (options: {key: string}) => Promise<{success: boolean}>;
}

export interface StaticAssetFetcher {
  fetch: (input: Request | string, init?: RequestInit) => Promise<Response>;
}

export interface WorkerEnv {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  ALLOWED_ORIGINS?: string;
  ENVIRONMENT?: string;
  ASSETS?: StaticAssetFetcher;
  /** Required in Cloudflare production for global cross-isolate rate limiting (Cloudflare [[ratelimits]] binding). */
  LOGIN_RATE_LIMITER?: CloudflareRateLimitBinding;
}

export interface VerifiedCaller {
  userId: string;
  email: string | undefined;
  role: AppRole | null;
  aal: string | null;
  displayName?: string;
  preferredLanguage?: SupportedLanguage;
  mfaEnforced?: boolean;
  isActive?: boolean;
}

/**
 * NON-PRODUCTION FALLBACK ONLY:
 * In-memory rate limiting is isolated per Worker instance/PoP and resets on cold starts.
 * Production deployments MUST configure `env.LOGIN_RATE_LIMITER` (Cloudflare Rate Limiting binding
 * or Cloudflare WAF Rate Limiting Rule on free tier) alongside Supabase Auth's built-in limits.
 */
const devInMemoryLoginRateLimiter = new SlidingWindowRateLimiter(5, 15 * 60 * 1000);

export function buildSecurityHeaders(origin?: string, allowedOriginsRaw?: string): Headers {
  const headers = new Headers({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'Content-Security-Policy':
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' https: data:; connect-src 'self' https://*.supabase.co; frame-ancestors 'none'; base-uri 'self'; form-action 'self';",
  });

  if (origin && allowedOriginsRaw) {
    const allowed = allowedOriginsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (allowed.includes(origin)) {
      headers.set('Access-Control-Allow-Origin', origin);
      headers.set('Vary', 'Origin');
      headers.set('Access-Control-Allow-Credentials', 'true');
    }
  }

  return headers;
}

export function checkLoginRateLimit(ipAddress: string, email: string): {
  allowed: boolean;
  retryAfterSeconds: number;
  mode: 'in_memory_non_production';
} {
  const key = `${ipAddress.trim()}::${email.trim().toLowerCase()}`;
  const res = devInMemoryLoginRateLimiter.check(key);
  return {
    allowed: res.allowed,
    retryAfterSeconds: res.retryAfterSeconds,
    mode: 'in_memory_non_production',
  };
}

export async function checkDistributedLoginRateLimit(
  ipAddress: string,
  email: string,
  env?: Pick<WorkerEnv, 'LOGIN_RATE_LIMITER'>,
): Promise<{
  allowed: boolean;
  retryAfterSeconds: number;
  mode: 'cloudflare_distributed' | 'in_memory_non_production';
}> {
  const key = `${ipAddress.trim()}::${email.trim().toLowerCase()}`;
  if (env?.LOGIN_RATE_LIMITER) {
    const outcome = await env.LOGIN_RATE_LIMITER.limit({key});
    return {
      allowed: outcome.success,
      retryAfterSeconds: outcome.success ? 0 : 60,
      mode: 'cloudflare_distributed',
    };
  }
  return checkLoginRateLimit(ipAddress, email);
}

export interface VerifiedJwtClaims {
  sub: string;
  iss: string;
  aud: string | string[];
  exp: number;
  aal: string | null;
}

export function parseAndValidateSupabaseJwtClaims(
  token: string,
  supabaseUrl: string,
  nowEpochSeconds = Math.floor(Date.now() / 1000),
): VerifiedJwtClaims | null {
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(atob(padded)) as Partial<VerifiedJwtClaims>;

    const expectedIssuer = `${supabaseUrl.replace(/\/+$/, '')}/auth/v1`;
    if (payload.iss !== expectedIssuer) {
      return null;
    }

    const rawAud = payload.aud;
    const isValidAud =
      rawAud === 'authenticated' ||
      (Array.isArray(rawAud) && rawAud.includes('authenticated'));
    if (!isValidAud || !rawAud) {
      return null;
    }

    if (typeof payload.exp !== 'number' || payload.exp <= nowEpochSeconds) {
      return null;
    }

    if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
      return null;
    }

    return {
      sub: payload.sub,
      iss: payload.iss,
      aud: rawAud,
      exp: payload.exp,
      aal: typeof payload.aal === 'string' ? payload.aal : null,
    };
  } catch {
    return null;
  }
}

export function createWorkerServiceClient(env: WorkerEnv): SupabaseClient<Database> {
  return createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {autoRefreshToken: false, persistSession: false},
  });
}

export async function verifySupabaseBearerToken(
  authHeader: string | null,
  env: WorkerEnv,
): Promise<VerifiedCaller | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    return null;
  }

  const claims = parseAndValidateSupabaseJwtClaims(token, env.SUPABASE_URL);
  if (!claims) {
    return null;
  }

  const adminClient = createWorkerServiceClient(env);

  // Supabase Auth server validates the cryptographic JWT signature & session revocation
  const {data: userData, error: userErr} = await adminClient.auth.getUser(token);
  if (userErr || !userData.user || userData.user.id !== claims.sub) {
    return null;
  }

  // Require verified email before granting any staff access
  if (!userData.user.email_confirmed_at) {
    return null;
  }

  const [{data: roleRow}, {data: profileRow}] = await Promise.all([
    adminClient.from('user_roles').select('role').eq('user_id', userData.user.id).maybeSingle(),
    adminClient
      .from('profiles')
      .select('display_name, preferred_language, mfa_enforced, is_active')
      .eq('id', userData.user.id)
      .maybeSingle(),
  ]);

  if (!profileRow || profileRow.is_active === false) {
    return null;
  }

  return {
    userId: userData.user.id,
    email: userData.user.email,
    role: (roleRow?.role as AppRole | undefined) ?? null,
    aal: claims.aal,
    displayName: profileRow.display_name,
    preferredLanguage: profileRow.preferred_language,
    mfaEnforced: profileRow.mfa_enforced,
    isActive: profileRow.is_active,
  };
}

export function authorizeWorkerCaller(
  caller: VerifiedCaller | null,
  allowedRoles: readonly AppRole[],
  requireMfa = true,
): {authorized: true} | {authorized: false; status: 401 | 403; message: string} {
  if (!caller) {
    return {authorized: false, status: 401, message: 'Authentication required.'};
  }
  if (!caller.role || !allowedRoles.includes(caller.role)) {
    return {authorized: false, status: 403, message: 'Insufficient role permissions.'};
  }
  if (requireMfa && !isMfaSatisfied(caller.role, caller.aal)) {
    return {authorized: false, status: 403, message: 'Multi-factor authentication required.'};
  }
  return {authorized: true};
}

export function authorizeWorkerPermission(
  caller: VerifiedCaller | null,
  permission: Permission,
  requireMfa = true,
): {authorized: true} | {authorized: false; status: 401 | 403; message: string} {
  if (!caller) {
    return {authorized: false, status: 401, message: 'Authentication required.'};
  }
  if (!caller.role || !hasPermission(caller.role, permission)) {
    return {authorized: false, status: 403, message: 'Insufficient role permissions.'};
  }
  if (requireMfa && !isMfaSatisfied(caller.role, caller.aal)) {
    return {authorized: false, status: 403, message: 'Multi-factor authentication required.'};
  }
  return {authorized: true};
}
