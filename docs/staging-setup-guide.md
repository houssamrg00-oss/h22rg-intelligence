# H22RG Intelligence — Stage 04 Minimal Staging Setup Guide (Owner)

> **Security Guardrails**
> - Use a **dedicated non-production Supabase Staging project** and **Cloudflare Staging Worker** only.
> - **Never** paste `SUPABASE_SERVICE_ROLE_KEY`, database passwords, or tokens into Google AI Studio chat or commit `.env` / `.dev.vars`.
> - **Never** expose `SUPABASE_SERVICE_ROLE_KEY` in any `VITE_*` variable (`src/config/env.ts` rejects `service_role` JWTs).
> - Run all commands below on your local workstation terminal after syncing from GitHub.

---

## 1. Repository & Package Manager Verification

This repository uses **Bun (`1.4.4`)** with **`bun.lock`** (matching `.github/workflows/stage03-security-ci.yml`).

```bash
bun install --frozen-lockfile
```

*(Node.js `22+` is used alongside Bun for CLI tooling such as `npx supabase` and `npx wrangler`.)*

---

## 2. Create & Migrate the Supabase Staging Project

1. In Supabase Dashboard, create or open your **Staging** project (confirm the project reference is **not** Production).
2. Apply migrations `0001` through `0004` in exact numerical order (via `supabase db push` linked to Staging or **Supabase SQL Editor**):
   1. `supabase/migrations/0001_initial_schema.sql`
   2. `supabase/migrations/0002_rls_and_security_triggers.sql`
   3. `supabase/migrations/0003_storage_and_seed_categories.sql`
   4. `supabase/migrations/0004_stage03_security_remediation.sql`

---

## 3. Configure Staging Authentication Settings (Supabase Dashboard)

Under **Authentication** in your **Staging** Supabase project:

1. **Providers → Email**:
   - **Enable Email provider**: `ON`
   - **Allow new users to sign up**: `OFF` *(invite-only staff model; zero public signup)*
   - **Confirm email**: `ON`
2. **Password Policy**:
   - **Minimum password length**: `12`
   - **Password requirements**: Uppercase, lowercase, digits, and symbols *(matches `UpdatePasswordSchema`)*
3. **Multi-Factor Authentication (MFA)**:
   - **App Authenticator (TOTP)**: `ON` *(required for `owner`, `admin`, and `editor` sessions)*
4. **URL Configuration**:
   - **Site URL**: Your Staging app URL (e.g., `http://127.0.0.1:8787` for local Worker preview or `https://<your-staging-worker>.workers.dev`)
   - **Redirect URLs** (add all localized auth callbacks for your Staging origin):
     - `<STAGING_ORIGIN>/en/auth/verify-email`
     - `<STAGING_ORIGIN>/fr/auth/verify-email`
     - `<STAGING_ORIGIN>/ar/auth/verify-email`
     - `<STAGING_ORIGIN>/en/auth/reset-password`
     - `<STAGING_ORIGIN>/fr/auth/reset-password`
     - `<STAGING_ORIGIN>/ar/auth/reset-password`

---

## 4. Configure Local or Staging Non-Secret & Secret Environment Variables

### Option A — Local Full-Stack Staging Test (`wrangler dev` on `http://127.0.0.1:8787`)
1. Copy `.env.example` to `.env` (gitignored) and set **only public values**:
   - `VITE_SUPABASE_URL="https://<STAGING_PROJECT_REF>.supabase.co"`
   - `VITE_SUPABASE_ANON_KEY="<STAGING_ANON_PUBLIC_KEY>"`
   - `VITE_WORKER_API_URL=""` *(empty = same-origin `/api/*`)*
2. Build the frontend bundle so Cloudflare Worker `[assets]` serves `./dist`:
   ```bash
   bun run build
   ```
3. Copy `.dev.vars.example` to `.dev.vars` (gitignored) on your machine and set:
   - `SUPABASE_URL="https://<STAGING_PROJECT_REF>.supabase.co"`
   - `SUPABASE_SERVICE_ROLE_KEY="<STAGING_SERVICE_ROLE_KEY>"`
4. Start the Staging Worker locally:
   ```bash
   npx wrangler dev --port 8787 --ip 127.0.0.1
   ```

### Option B — Deployed Cloudflare Staging Worker (`wrangler.toml`)
1. Update `[vars]` in `wrangler.toml` (non-secret) if using a custom Staging hostname so `ALLOWED_ORIGINS` includes `<STAGING_ORIGIN>`.
2. Set Staging Worker secrets directly via Wrangler (never in `wrangler.toml` or Git):
   ```bash
   npx wrangler secret put SUPABASE_URL
   npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
   ```

---

## 5. One-Time Initial Owner Bootstrap (Local Machine Only)

1. In **Staging Supabase Dashboard → Authentication → Users**, invite or create the single initial Owner account and confirm their email.
2. Copy the Owner user's **UUID** (`<OWNER_USER_UUID>`).
3. From your local terminal (keeping `SUPABASE_SERVICE_ROLE_KEY` out of AI Studio and Git), run the one-time bootstrap script once:
   ```bash
   SUPABASE_URL="https://<STAGING_PROJECT_REF>.supabase.co" \
   SUPABASE_SERVICE_ROLE_KEY="<STAGING_SERVICE_ROLE_KEY>" \
   node scripts/bootstrap-owner.mjs <OWNER_USER_UUID>
   ```
4. Confirm output reads `OWNER_BOOTSTRAP_COMPLETED`. Subsequent calls are permanently locked by PostgreSQL (`bootstrap_initial_owner`).

---

## 6. Stage 04 Live Staging Verification Checklist

Verify these flows against your Staging environment before authorizing Stage 05:

- [ ] `GET /api/bootstrap/status` returns `{"ownerInitialized":true}` with no PII.
- [ ] Unauthenticated visit to `/en/studio` redirects to `/en/auth/login`.
- [ ] Owner signs in at `/en/auth/login` → redirected to `/en/auth/mfa` (`aal1` → enroll TOTP → verify 6-digit code → `aal2`).
- [ ] `/en/studio` loads with `worker_verified` mode (`role: owner`, `aal: aal2`), **Editorial Queue**, **Staff & Roles**, and **Platform Settings & Audit** tabs.
- [ ] Invite-only test: Author signs in without MFA (`aal1` allowed for `author`), Admin (`aal2`) cannot view/modify Owner or Admin accounts, and `/en/auth/forgot-password` → `/en/auth/reset-password` enforces 12-character strong password rules.
- [ ] `WORKER_URL=<STAGING_URL> node scripts/verify-csp-and-ratelimit.mjs` passes CSP + distributed rate limit checks (`429`).
