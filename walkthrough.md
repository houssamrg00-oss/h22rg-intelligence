# Security Summary

**Reviewed Files**: 12 (4 SQL migrations, 5 TypeScript security/auth/Worker modules, 1 environment template, 1 HTML shell, 1 static init script)
**Issues Resolved**: 12 (5 initial Stage 03 fixes + 7 Stage 03 remediation fixes F-01..F-07)

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Admin Profile Privilege Boundary | `supabase/migrations/0002_rls_and_security_triggers.sql` | 285 | The `profiles` update policy allowed Administrators to update any profile, including deactivating the Owner profile or toggling their own `mfa_enforced` flag. | High | Fixed | Split into Owner-only full update and Admin editorial-staff-only update (`id <> auth.uid()` and target not `owner`/`admin`), backed by `guard_profile_mutation()`. |
| Unqualified Columns in Subqueries (F-01, F-02, F-03) | `supabase/migrations/0004_stage03_security_remediation.sql` | 14, 29, 44 | Unqualified `article_id` (`article_tags_public_read`) and `id` (`articles_public_read_published`, `profiles_admin_manage_editorial_staff`) resolved to the inner subquery table instead of the outer policy table. | High | Fixed | Replaced all three policies in additive migration `0004` with explicit table-qualified correlations: `public.article_tags.article_id`, `public.articles.id`, and `public.profiles.id`. |
| Post-Publish Author Edits & Media Immutability (F-05) | `supabase/migrations/0004_stage03_security_remediation.sql` | 71, 113, 144, 173 | Authors could still update parent `articles` rows or `article_tags` after publication/approval/scheduling, and `media_assets` storage fields lacked an immutability trigger. | Medium | Fixed | Locked `articles` and `article_tags` against author writes once any translation enters `approved`, `scheduled`, `published`, or `archived`; locked `created_by` & `translation_group_id`; added `guard_media_assets_immutability()`. |
| Bootstrap Concurrency & Missing Translation Audit Trigger (F-06) | `supabase/migrations/0004_stage03_security_remediation.sql` | 205, 247, 294 | `bootstrap_initial_owner()` lacked a transaction advisory lock against concurrent execution, `trg_audit_article_translations` was not attached, and `INSERT`/`DELETE` triggers referenced `NEW`/`OLD` in shared expressions. | Medium | Fixed | Added `pg_advisory_xact_lock`, refactored `guard_user_role_mutation()` & `record_security_audit_event()` into explicit `INSERT`/`UPDATE`/`DELETE` branches, and attached `trg_audit_article_translations`. |
| Inline Script vs. Worker CSP Conflict (F-07) | `index.html`, `public/theme-init.js` | 24 | An inline `<script>` in `index.html` conflicted with the Worker CSP `script-src 'self'` policy (no `'unsafe-inline'`). | Medium | Fixed | Moved pre-paint theme and URL language/RTL initialization to same-origin `/public/theme-init.js` and replaced the inline block with `<script src="/theme-init.js"></script>`. |
| Distributed Rate Limiting Contract (F-04) | `workers/src/security/middleware.ts`, `docs/supabase-setup-and-bootstrap.md` | 24, 71 | In-memory `SlidingWindowRateLimiter` resets across Worker isolates/cold starts and is unsuitable for production brute-force protection. | Medium | Documented + Binding Ready | Marked `checkLoginRateLimit` explicitly as `in_memory_non_production`, added `LOGIN_RATE_LIMITER` binding support via `checkDistributedLoginRateLimit()`, and documented free-tier Cloudflare WAF rate limiting setup. |
| JWT Claims & MFA Extraction | `workers/src/security/middleware.ts` | 100 | `verifySupabaseBearerToken` read `app_metadata?.aal` instead of the top-level JWT `aal` claim and did not assert `iss`, `aud`, `exp`, or `email_confirmed_at`. | High | Fixed | Added `parseAndValidateSupabaseJwtClaims()` validating `iss`, `aud`, `exp`, `sub`, extracting top-level `aal`, and requiring confirmed emails. |
| Author/Reviewer Workflow & Source Tampering | `supabase/migrations/0002_rls_and_security_triggers.sql` | 220, 546 | Authors could modify `article_sources` after publication or alter `is_featured`/`is_sponsored`/`reviewer_id` fields on owned records. | Medium | Fixed | Added `guard_articles_metadata()`, column locks in `guard_article_workflow()`, and restricted `article_sources_author_draft_manage` to `draft`/`editorial_review` with `verified_by IS NULL`. |
| Client Audit Log Forgery | `supabase/migrations/0002_rls_and_security_triggers.sql` | 602 | Any authenticated staff member could insert arbitrary `action` and `actor_role` text directly into `audit_logs`. | Medium | Fixed | Removed direct authenticated `INSERT` policy on `audit_logs` and added server-enforced `record_security_audit_event()` triggers on sensitive tables. |
| Direct Storage Path Traversal Check | `supabase/migrations/0003_storage_and_seed_categories.sql` | 36, 60 | Path traversal checks (`..`, leading `/`) were enforced on `media_assets` and Zod, but not directly in `storage.objects` `INSERT` policies. | Medium | Fixed | Added `name NOT LIKE '%..%'` and `name !~ '^[/\\\\]'` directly in `storage.objects` policies plus `DROP POLICY IF EXISTS` idempotency. |

### Safeguards Verified
| Area | File | How It's Protected |
| :--- | :--- | :--- |
| API Keys & Secrets | `.env.example`, `src/lib/supabase/client.ts` | `SUPABASE_SERVICE_ROLE_KEY` stays strictly server/Worker-side with no `VITE_` prefix; browser client rejects `service_role` JWTs. |
| SQL & Query Safety | `supabase/migrations/0001_initial_schema.sql`, `0002`, `0004` | Normalized constraints, `SECURITY DEFINER` helpers with locked `search_path`, table-qualified RLS correlations, and parameterized SDK queries. |
| Role Escalation & Owner Bootstrap | `supabase/migrations/0002`, `0004`, `src/security/rbac.ts` | Signup trigger grants zero roles; `guard_user_role_mutation()` prevents self-role edits and Admin-to-Owner escalation; `bootstrap_initial_owner` uses `pg_advisory_xact_lock`, is locked to `service_role`, and is single-use. |
| Audit Log Immutability | `supabase/migrations/0002`, `0004` | `prevent_audit_log_tampering()` blocks all `UPDATE` and `DELETE` operations; `trg_audit_article_translations` records editorial status transitions; only Owner/Admin can read. |

## PoC Verification

### 1. Admin Deactivating Owner Profile & Self-MFA Disablement (F-03)
#### Summary
| Field | Value |
| :--- | :--- |
| Issue Type | Privilege Boundary Overreach & Unqualified `id` in `public.profiles` RLS |
| Impact | High |
| Affected File | `supabase/migrations/0004_stage03_security_remediation.sql:44` |
| Test Scenario | An `admin` session runs `UPDATE public.profiles SET is_active = false WHERE id = '<OWNER_UUID>'` or sets `mfa_enforced = false` on itself. |
#### How It Was Fixed
Qualified `ur.user_id = public.profiles.id` inside `profiles_admin_manage_editorial_staff`, backed by trigger `guard_profile_mutation()`.
#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
| :--- | :--- | :--- |
| 1 | Admin submits `UPDATE public.profiles` targeting Owner UUID or self | Enters PostgreSQL RLS filter |
| 2 | `profiles_admin_manage_editorial_staff` checks `id <> auth.uid()` and `ur.user_id = public.profiles.id` not in `('owner','admin')` | **0 rows match RLS** |
| 3 | Trigger `guard_profile_mutation()` also raises exception on Owner/Admin targets | **Blocked at DB layer** |
#### Conclusion
**Fix Verified** (structurally in SQL + unit tests; live PostgreSQL execution pending disposable Supabase test DB run).

### 2. Draft Tag Leakage & Broken Published Article Reads for Anonymous Users (F-01 & F-02)
#### Summary
| Field | Value |
| :--- | :--- |
| Issue Type | Inner-Subquery Column Shadowing in RLS Policies |
| Impact | High |
| Affected File | `supabase/migrations/0004_stage03_security_remediation.sql:14, 29` |
| Test Scenario | Unauthenticated `anon` user queries `public.articles` and `public.article_tags` across draft and published rows. |
#### How It Was Fixed
Replaced both policies so correlations explicitly reference `public.article_tags.article_id` (F-01) and `public.articles.id` (F-02).
#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
| :--- | :--- | :--- |
| 1 | `anon` queries `public.article_tags` | `EXISTS` checks `atx.article_id = public.article_tags.article_id AND atx.status = 'published'` |
| 2 | `anon` queries `public.articles` | `EXISTS` checks `atx.article_id = public.articles.id AND atx.status = 'published'` |
| 3 | Draft articles and their tags evaluate to `false`; published articles and tags evaluate to `true` | **Least-privilege read behavior restored** |
#### Conclusion
**Fix Verified** (structurally in SQL + regression assertions; live PostgreSQL execution script updated in `supabase/tests/live_rls_verification.sql`).

### 3. Forged JWT Claims, Strict CSP & Distributed Rate Limiting (F-04 & F-07)
#### Summary
| Field | Value |
| :--- | :--- |
| Issue Type | JWT Claim Validation, CSP Inline Script Compliance, and Edge Rate Limiting |
| Impact | High / Medium |
| Affected Files | `workers/src/security/middleware.ts`, `index.html`, `public/theme-init.js` |
| Test Scenario | Caller sends invalid/missing `aal2` JWT, loads `index.html` under `script-src 'self'`, or triggers login rate limits. |
#### How It Was Fixed
`parseAndValidateSupabaseJwtClaims()` validates `iss`, `aud`, `exp`, and top-level `aal`; `index.html` loads external `/theme-init.js` with zero inline scripts; `checkDistributedLoginRateLimit()` uses `LOGIN_RATE_LIMITER` binding when present and clearly flags the local fallback as `in_memory_non_production`.
#### Conclusion
**Fix Verified** via automated Vitest unit checks (`tests/security-rbac.test.ts`).

