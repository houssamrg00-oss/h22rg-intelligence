# H22RG Intelligence — RBAC Matrix & Row Level Security (RLS)

## 1. Role-Based Permission Matrix
All roles are enforced at **both** the PostgreSQL RLS/trigger layer (`0002_rls_and_security_triggers.sql`) and the portable server/Worker layer (`src/security/rbac.ts`, `workers/src/security/middleware.ts`).

| Capability | Owner | Admin | Editor | Reviewer | Author | Public (`anon`) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Read published articles, sources, categories, public authors | Yes | Yes | Yes | Yes | Yes | Yes |
| Create draft articles & upload to `private-drafts` | Yes | Yes | Yes | No | Yes (own) | No |
| Edit own draft / submit to `editorial_review` | Yes | Yes | Yes | No | Yes (own) | No |
| Review & return to `draft` or advance to `fact_check` | Yes | Yes | Yes | Yes | No | No |
| Approve, schedule, publish, archive articles & `public-editorial` media | Yes | Yes | Yes | No | No | No |
| Manage categories, tags & author profiles | Yes | Yes | Yes | No | No | No |
| Delete articles or media assets | Yes | Yes | No | No | No | No |
| Manage advertising placements | Yes | Yes | No | No | No | No |
| Assign/revoke `editor`, `author`, `reviewer` roles (not self) | Yes | Yes | No | No | No | No |
| Assign/revoke `admin` or `owner` roles | Yes | No | No | No | No | No |
| Read immutable `audit_logs` | Yes | Yes | No | No | No | No |
| Modify sensitive `site_settings` (`is_public = false`) | Yes | No | No | No | No | No |

## 2. Mandatory Anti-Escalation Safeguards
1. **Zero Public Admin/Staff Registration**: `handle_new_auth_user()` creates a `profiles` row only and inserts **zero** rows into `user_roles`.
2. **No Self-Role Modification**: `guard_user_role_mutation()` raises an exception if `COALESCE(NEW.user_id, OLD.user_id) = auth.uid()`.
3. **Owner Boundary**: `guard_user_role_mutation()` blocks `admin` accounts from inserting, updating, or deleting `owner` or `admin` role records.
4. **Workflow Enforcement**: `guard_article_workflow()` prevents `author` and `reviewer` accounts from setting `status` to `approved`, `scheduled`, or `published`, even if an API payload is crafted manually.
5. **Append-Only Audit Trail**: `prevent_audit_log_tampering()` blocks all `UPDATE` and `DELETE` statements on `audit_logs` at the database level.
6. **Deny-by-Default RLS**: Every table in `public` has `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` with explicit permissive policies only. Any unlisted operation is denied automatically.
