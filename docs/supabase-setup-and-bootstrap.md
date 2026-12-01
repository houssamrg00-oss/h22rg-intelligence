# H22RG Intelligence — Supabase Setup, Owner Bootstrap & Recovery Plan

## 1. Environment Configuration
1. Create a free-tier Supabase project (and a **separate disposable Supabase test project** for pre-deployment RLS validation).
2. Copy `.env.example` to `.env` locally (never commit `.env`) and configure secrets via your secret manager:
   - **Client-safe (`VITE_*`)**: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` only.
   - **Server/Worker-only (NEVER prefix with `VITE_`)**: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ALLOWED_ORIGINS`.
   - **Disposable Test Runner (`.env.test`, copied from `.env.test.example`)**: `H22RG_TEST_ENV="disposable_stage03"`, `DISPOSABLE_SUPABASE_URL`, `DISPOSABLE_SUPABASE_ANON_KEY`, `DISPOSABLE_SUPABASE_SERVICE_ROLE_KEY`, `DISPOSABLE_DB_URL`, `WORKER_TEST_URL`.
3. Verify `VITE_SUPABASE_ANON_KEY` is the public **anon** key, never the `service_role` key (`src/lib/supabase/client.ts` explicitly rejects `service_role` JWTs).

## 2. Supabase Auth Hardening Checklist (Dashboard Settings)
Apply these settings in the Supabase Dashboard under **Authentication**:
- **Public Signups**: Disable open signups for admin/staff access (**Authentication → Providers → Email → Disable "Allow new users to sign up"** or keep invitation-only via Admin/Owner API).
- **Email Confirmations**: Enable **Confirm email** (`Enable email confirmations = ON`).
- **Password Policy**: Minimum length **12 characters**; require uppercase, lowercase, numbers, and symbols (matching `StrongPasswordSchema`).
- **MFA (TOTP)**: Enable **Multi-Factor Authentication (App Authenticator / TOTP)** and enforce `aal2` for `owner`, `admin`, and `editor` sessions (`src/security/authPolicy.ts`).
- **Rate Limits**: Keep Supabase Auth rate limits enabled for sign-in, password reset, and email OTP. For Cloudflare production (0 DH free tier), configure **both**:
  1. **Cloudflare Dashboard → Security → WAF → Rate limiting rules**: Create the 1 included free-tier edge-wide rule protecting `/api/auth/*` (e.g., 10 requests / 10 seconds per IP, `Block` or `Managed Challenge`) so brute-force traffic is dropped across all PoPs before invoking a Worker.
  2. **Cloudflare Worker Rate Limiting Binding (`LOGIN_RATE_LIMITER`)**: Configured in `wrangler.toml` via `[[ratelimits]]` (`limit = 5`, `period = 60`, `namespace_id = "1001"`) and invoked by `workers/src/index.ts` via `checkDistributedLoginRateLimit(ip, email, env)`. The in-memory `SlidingWindowRateLimiter` (`mode: 'in_memory_non_production'`) is a **local/dev fallback only** and is rejected in `ENVIRONMENT === 'production'` if `LOGIN_RATE_LIMITER` is missing.
- **Strict Content Security Policy (CSP)**: `buildSecurityHeaders()` enforces `script-src 'self'` with **no `'unsafe-inline'`**. Pre-paint theme and RTL initialization runs from `/public/theme-init.js` (same-origin static file). `workers/src/index.ts` wraps static `[assets]` responses with `buildSecurityHeaders()`.
- **Session & Recovery**: Use PKCE flow (`flowType: 'pkce'`), short JWT expiry (e.g., 3600s), and rotate refresh tokens.

## 3. Running Migrations & Automated Validation Safely
Execute migrations in exact numerical order against the **disposable test project first** using `scripts/run-disposable-db-validation.mjs`, Supabase CLI (`supabase db push`), or the SQL Editor inside a transaction:
1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_rls_and_security_triggers.sql`
3. `supabase/migrations/0003_storage_and_seed_categories.sql`
4. `supabase/migrations/0004_stage03_security_remediation.sql`

To verify RLS and trigger enforcement across all 6 roles (`anon`, `Author`, `Reviewer`, `Editor`, `Administrator`, `Owner`) on a **disposable test project** (zero persisted rows thanks to `ROLLBACK`), execute `supabase/tests/live_rls_verification.sql` (or run `node scripts/run-disposable-db-validation.mjs` with `.env.test` configured).

To verify Worker CSP headers, external `/theme-init.js`, and distributed `LOGIN_RATE_LIMITER` enforcement against a running Worker (`wrangler dev` or staging URL), execute:
```bash
WORKER_URL=http://127.0.0.1:8787 node scripts/verify-csp-and-ratelimit.mjs
```


## 4. Secure Manual Initial Owner Bootstrap
No hardcoded Owner/Admin password or auto-seeded privileged account exists in code or SQL.
To assign the **first** Owner manually:
1. In **Supabase Dashboard → Authentication → Users**, invite or create the Owner account using the Owner's real email (email verification + MFA TOTP enrolled).
2. Copy the Owner's generated user UUID (`<OWNER_UUID>`).
3. In **Supabase Dashboard → SQL Editor** (running with `service_role` privilege), execute:
   ```sql
   SELECT public.bootstrap_initial_owner('<OWNER_UUID>'::uuid);
   ```
4. The function verifies that **no `owner` already exists**, sets `mfa_enforced = true`, assigns `owner`, logs `owner_bootstrap_initialized` in `audit_logs`, and locks itself against any subsequent calls (`Owner already exists. Bootstrap locked.`).

## 5. Rollback & Recovery Plan
- **Non-Destructive Rollback Principle**: Never run `DROP TABLE` or `TRUNCATE` on production data.
- **Schema Rollback**: Before applying any future migration (`0004+`), capture a logical backup (`pg_dump --schema-only` and `pg_dump --data-only`) or enable Supabase Point-in-Time / daily snapshots. Roll back additive changes using explicit `ALTER TABLE ... DROP COLUMN IF EXISTS` or policy replacement scripts reviewed in staging first.
- **Compromised Key / Account Recovery**:
  1. Rotate `SUPABASE_SERVICE_ROLE_KEY` in Supabase Dashboard → Project Settings → API and update Cloudflare Worker secrets immediately.
  2. Disable compromised staff accounts via `UPDATE public.profiles SET is_active = false WHERE id = '<UUID>';` and revoke sessions in Supabase Auth (`auth.admin.signOut`).
  3. Inspect `public.audit_logs` for all actions attributed to the affected `actor_id` around the incident window.
