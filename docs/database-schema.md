# H22RG Intelligence — Database Schema Documentation

## Overview
The database schema is implemented in versioned migrations under `/supabase/migrations/` targeting Supabase PostgreSQL 15+:
- `0001_initial_schema.sql`: Enums, 16 normalized tables, foreign keys, check constraints, unique constraints, and indexes.
- `0002_rls_and_security_triggers.sql`: Deny-by-default RLS policies, `SECURITY DEFINER` helpers, self-role escalation prevention, workflow state machine guards, immutable audit log trigger, and secure Owner bootstrap RPC.
- `0003_storage_and_seed_categories.sql`: `public-editorial` & `private-drafts` storage buckets, `storage.objects` RLS policies, and the 8 core editorial categories across `en`, `fr`, and `ar`.

## Normalized Tables (16 Tables)
| Table | Purpose | Key Constraints & Deletion Rules |
| :--- | :--- | :--- |
| `profiles` | User display settings & MFA/active state | PK/FK `id -> auth.users(id) ON DELETE CASCADE` |
| `user_roles` | Canonical staff role assignment (`owner`, `admin`, `editor`, `author`, `reviewer`) | `UNIQUE(user_id)`, `ON DELETE CASCADE` from `profiles` |
| `media_assets` | Tracked files in `public-editorial` or `private-drafts` | MIME allowlist, `<= 10 MB`, no `..` path traversal, `ON DELETE RESTRICT` on `uploaded_by` |
| `authors` | Public/staff author bios in EN/FR/AR | `UNIQUE(slug)`, `UNIQUE(profile_id)`, `ON DELETE SET NULL` on profile/avatar |
| `categories` | Hierarchical topics (`parent_id` for subcategories) | Self-referential `parent_id ON DELETE RESTRICT`, `parent_id IS DISTINCT FROM id` |
| `category_translations` | Localized category names, descriptions & SEO metadata | `UNIQUE(category_id, lang)`, `ON DELETE CASCADE` |
| `articles` | Parent container linking translation groups, category, primary author & sponsor disclosure | `translation_group_id` UUID, `ON DELETE RESTRICT` on category/author/creator |
| `article_translations` | Independent EN/FR/AR editions with structured `content_blocks` (`fact`, `estimate`, `analysis`, `opinion`, `prose`, `heading`, `list`, `quote`) and workflow `status` | `UNIQUE(article_id, lang)`, `UNIQUE(lang, slug)`, `ON DELETE CASCADE` from `articles` |
| `tags` | Multilingual topic tags (`en`, `fr`, `ar`) | `UNIQUE(slug)` |
| `article_tags` | Many-to-many article-tag join | Composite PK `(article_id, tag_id)`, `ON DELETE CASCADE` |
| `editorial_reviews` | Editorial & fact-check review log (`approved`, `changes_requested`, `rejected`) | FK `article_translation_id ON DELETE CASCADE`, `reviewer_id ON DELETE RESTRICT` |
| `article_sources` | Verified references (`https://`/`http://` only) linked to translations | FK `article_translation_id ON DELETE CASCADE` |
| `publication_schedule` | Scheduled future releases | `UNIQUE(article_translation_id)`, `ON DELETE CASCADE` |
| `advertising_placements` | Configurable ad slot metadata (disabled by default) | `UNIQUE(slot_key)` |
| `site_settings` | Platform configuration (`is_public` split) | PK `key` |
| `audit_logs` | Append-only administrative & editorial audit trail | `actor_id ON DELETE SET NULL`; UPDATE/DELETE blocked by trigger |
