/**
 * Stage 03 CSP, External Theme Script & Distributed Rate Limit Verification Script
 * Usage: WORKER_URL=http://127.0.0.1:8787 node scripts/verify-csp-and-ratelimit.mjs
 */

const baseUrl = (process.env.WORKER_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '');

async function assert(condition, message) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

async function run() {
  console.log(`Verifying Worker security headers & rate limiting against: ${baseUrl}`);

  // 1. Health & rate-limit binding check
  const healthRes = await fetch(`${baseUrl}/api/security/health`);
  await assert(healthRes.status === 200, `Expected 200 from /api/security/health, got ${healthRes.status}`);
  const health = await healthRes.json();
  await assert(health.ok === true, 'Health check ok must be true');
  await assert(
    health.distributedRateLimiterBound === true,
    'Worker LOGIN_RATE_LIMITER binding must be bound (distributedRateLimiterBound === true)',
  );

  // 2. HTML CSP & external /theme-init.js verification (no unsafe-inline)
  const htmlRes = await fetch(`${baseUrl}/`);
  await assert(htmlRes.status === 200, `Expected 200 from /, got ${htmlRes.status}`);
  const csp = htmlRes.headers.get('content-security-policy') || '';
  await assert(csp.includes("script-src 'self'"), `CSP missing script-src 'self': ${csp}`);
  await assert(!/script-src[^;]*'unsafe-inline'/.test(csp), `CSP must NOT allow unsafe-inline: ${csp}`);

  const htmlText = await htmlRes.text();
  await assert(htmlText.includes('<script src="/theme-init.js"></script>'), 'index.html missing external /theme-init.js');
  const scriptMatches = [...htmlText.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  for (const [, attrs, body] of scriptMatches) {
    await assert(/\bsrc=/.test(attrs), `Found inline <script> without src: ${attrs}`);
    await assert(body.trim() === '', 'Found non-empty inline <script> body');
  }

  const themeRes = await fetch(`${baseUrl}/theme-init.js`);
  await assert(themeRes.status === 200, `Expected 200 from /theme-init.js, got ${themeRes.status}`);
  const themeJs = await themeRes.text();
  await assert(themeJs.includes('h22rg_theme'), 'theme-init.js missing theme logic');

  // 3. Distributed rate limiter enforcement check (limit = 5 per 60s -> 6th request returns 429)
  const probeEmail = `probe-${Date.now()}@h22rg.invalid`;
  for (let i = 1; i <= 5; i += 1) {
    const res = await fetch(`${baseUrl}/api/security/rate-limit-probe`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.42'},
      body: JSON.stringify({email: probeEmail}),
    });
    const mode = res.headers.get('x-ratelimit-mode');
    await assert(mode === 'cloudflare_distributed', `Expected cloudflare_distributed mode, got ${mode}`);
    await assert(res.status === 200, `Attempt ${i}/5 expected 200, got ${res.status}`);
  }

  const blockedRes = await fetch(`${baseUrl}/api/security/rate-limit-probe`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.42'},
    body: JSON.stringify({email: probeEmail}),
  });
  await assert(blockedRes.status === 429, `Attempt 6/5 expected 429, got ${blockedRes.status}`);

  // 4. Unauthenticated session-check must return 401 (or 503 only if test backend URL intentionally unconfigured)
  const authRes = await fetch(`${baseUrl}/api/security/session-check`);
  await assert(
    authRes.status === 401 || authRes.status === 503,
    `Expected 401/503 without Bearer token, got ${authRes.status}`,
  );

  console.log('ALL_CSP_THEME_AND_RATE_LIMIT_CHECKS_PASSED');
}

run().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
