import {
  authorizeWorkerCaller,
  buildSecurityHeaders,
  checkDistributedLoginRateLimit,
  verifySupabaseBearerToken,
  WorkerEnv,
} from './security/middleware';

function applySecurityHeaders(response: Response, origin?: string, allowedOrigins?: string): Response {
  const secHeaders = buildSecurityHeaders(origin, allowedOrigins);
  const merged = new Headers(response.headers);
  secHeaders.forEach((value, key) => {
    merged.set(key, value);
  });
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: merged,
  });
}

function jsonResponse(
  body: unknown,
  status: number,
  origin?: string,
  allowedOrigins?: string,
  extraHeaders?: Record<string, string>,
): Response {
  const headers = buildSecurityHeaders(origin, allowedOrigins);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      headers.set(k, v);
    }
  }
  return new Response(JSON.stringify(body), {status, headers});
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') ?? undefined;

    if (request.method === 'OPTIONS') {
      const headers = buildSecurityHeaders(origin, env.ALLOWED_ORIGINS);
      headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      return new Response(null, {status: 204, headers});
    }

    if (url.pathname === '/api/security/health' && request.method === 'GET') {
      return jsonResponse(
        {
          ok: true,
          stage: 'stage03_security_validation',
          environment: env.ENVIRONMENT ?? 'unknown',
          distributedRateLimiterBound: Boolean(env.LOGIN_RATE_LIMITER),
        },
        200,
        origin,
        env.ALLOWED_ORIGINS,
      );
    }

    if (url.pathname === '/api/security/rate-limit-probe' && request.method === 'POST') {
      const clientIp =
        request.headers.get('CF-Connecting-IP') ??
        request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ??
        '127.0.0.1';

      let email = 'anonymous@probe.invalid';
      try {
        const parsed = (await request.json()) as {email?: unknown};
        if (typeof parsed.email === 'string' && parsed.email.trim().length > 0) {
          email = parsed.email.trim().toLowerCase();
        }
      } catch {
        // Default probe identifier when body is omitted
      }

      if (env.ENVIRONMENT === 'production' && !env.LOGIN_RATE_LIMITER) {
        return jsonResponse(
          {error: 'Distributed rate limiter binding is required in production.'},
          503,
          origin,
          env.ALLOWED_ORIGINS,
        );
      }

      const limitOutcome = await checkDistributedLoginRateLimit(clientIp, email, env);
      if (!limitOutcome.allowed) {
        return jsonResponse(
          {
            allowed: false,
            mode: limitOutcome.mode,
            error: 'Too many authentication attempts. Please retry later.',
          },
          429,
          origin,
          env.ALLOWED_ORIGINS,
          {
            'Retry-After': String(limitOutcome.retryAfterSeconds),
            'X-RateLimit-Mode': limitOutcome.mode,
          },
        );
      }

      return jsonResponse(
        {
          allowed: true,
          mode: limitOutcome.mode,
        },
        200,
        origin,
        env.ALLOWED_ORIGINS,
        {'X-RateLimit-Mode': limitOutcome.mode},
      );
    }

    if (url.pathname === '/api/security/session-check' && request.method === 'GET') {
      if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
        return jsonResponse(
          {error: 'Auth verification backend is not configured.'},
          503,
          origin,
          env.ALLOWED_ORIGINS,
        );
      }

      const caller = await verifySupabaseBearerToken(request.headers.get('Authorization'), env);
      const authz = authorizeWorkerCaller(caller, ['owner', 'admin', 'editor', 'reviewer', 'author']);
      if (!authz.authorized) {
        return jsonResponse({error: authz.message}, authz.status, origin, env.ALLOWED_ORIGINS);
      }

      return jsonResponse(
        {
          authenticated: true,
          role: caller?.role ?? null,
          aal: caller?.aal ?? null,
        },
        200,
        origin,
        env.ALLOWED_ORIGINS,
      );
    }

    if (env.ASSETS) {
      const assetResponse = await env.ASSETS.fetch(request);
      return applySecurityHeaders(assetResponse, origin, env.ALLOWED_ORIGINS);
    }

    return jsonResponse({error: 'Not found.'}, 404, origin, env.ALLOWED_ORIGINS);
  },
};
