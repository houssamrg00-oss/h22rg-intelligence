import {SupabaseClient} from '@supabase/supabase-js';
import {ProfileSelfUpdateSchema} from '@/src/security/apiSchemas';
import {AppRole, ArticleStatus} from '@/src/security/rbac';
import {Database} from '@/src/types/database';
import {ArticleCardItem, SupportedLanguage} from '@/src/types/editorial';

export interface StaffProfileRecord {
  id: string;
  displayName: string;
  preferredLanguage: SupportedLanguage;
  mfaEnforced: boolean;
  isActive: boolean;
}

export interface AuthUserContext {
  profile: StaffProfileRecord | null;
  role: AppRole | null;
}

export interface EditorialQueueRow {
  translationId: string;
  articleId: string;
  lang: SupportedLanguage;
  slug: string;
  title: string;
  excerpt: string;
  status: ArticleStatus;
  readingTimeMinutes: number;
  updatedAt: string;
  publishedAt: string | null;
  createdBy: string;
}

export async function fetchCurrentAuthProfile(
  client: SupabaseClient<Database>,
  userId: string,
): Promise<AuthUserContext> {
  const [{data: profileRow, error: profileErr}, {data: roleRow, error: roleErr}] = await Promise.all([
    client
      .from('profiles')
      .select('id, display_name, preferred_language, mfa_enforced, is_active')
      .eq('id', userId)
      .maybeSingle(),
    client
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .maybeSingle(),
  ]);

  if (profileErr) {
    throw new Error('Unable to load account profile.');
  }
  if (roleErr) {
    throw new Error('Unable to load role assignment.');
  }

  return {
    profile: profileRow
      ? {
          id: profileRow.id,
          displayName: profileRow.display_name,
          preferredLanguage: profileRow.preferred_language,
          mfaEnforced: profileRow.mfa_enforced,
          isActive: profileRow.is_active,
        }
      : null,
    role: (roleRow?.role as AppRole | undefined) ?? null,
  };
}

export async function updateOwnSafeProfile(
  client: SupabaseClient<Database>,
  userId: string,
  input: {displayName: string; preferredLanguage: SupportedLanguage},
): Promise<StaffProfileRecord> {
  const parsed = ProfileSelfUpdateSchema.parse(input);
  const {data, error} = await client
    .from('profiles')
    .update({
      display_name: parsed.displayName,
      preferred_language: parsed.preferredLanguage,
    })
    .eq('id', userId)
    .select('id, display_name, preferred_language, mfa_enforced, is_active')
    .single();

  if (error || !data) {
    throw new Error('Unable to update profile.');
  }

  return {
    id: data.id,
    displayName: data.display_name,
    preferredLanguage: data.preferred_language,
    mfaEnforced: data.mfa_enforced,
    isActive: data.is_active,
  };
}

export async function fetchPublishedBriefs(
  client: SupabaseClient<Database>,
  lang: SupportedLanguage,
  limit = 6,
): Promise<ArticleCardItem[]> {
  const {data, error} = await client
    .from('article_translations')
    .select('id, slug, lang, title, excerpt, published_at, reading_time_minutes, article_id')
    .eq('lang', lang)
    .eq('status', 'published')
    .order('published_at', {ascending: false})
    .limit(limit);

  if (error || !data) {
    return [];
  }

  return data.map((row) => ({
    id: row.id,
    slug: row.slug,
    lang: row.lang,
    title: row.title,
    excerpt: row.excerpt,
    categorySlug: 'latest',
    categoryName: 'H22RG Intelligence',
    publishedAt: row.published_at ?? new Date().toISOString().slice(0, 10),
    readingTimeMinutes: row.reading_time_minutes,
    authorName: 'H22RG Editorial Desk',
  }));
}
