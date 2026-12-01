import {z} from 'zod';

export const ALLOWED_MEDIA_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;

export const MAX_MEDIA_BYTES = 10 * 1024 * 1024; // 10 MB

export const EpistemicBlockTypeSchema = z.enum([
  'fact',
  'estimate',
  'analysis',
  'opinion',
  'prose',
  'heading',
  'list',
  'quote',
]);

export const ArticleContentBlockSchema = z.object({
  id: z.string().min(1).max(64),
  type: EpistemicBlockTypeSchema,
  text: z.string().min(1).max(12000),
  attribution: z.string().max(300).optional(),
  items: z.array(z.string().min(1).max(1000)).max(50).optional(),
});

export const ArticleSourcesSchema = z.object({
  title: z.string().trim().min(2).max(240),
  publisher: z.string().trim().min(2).max(160),
  url: z
    .string()
    .trim()
    .url()
    .refine((val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    }, 'Only http:// and https:// source URLs are allowed.'),
  sourceType: z.enum(['primary_data', 'official_report', 'academic', 'institutional', 'archive']),
});

export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeStoragePath(storagePath: string): boolean {
  if (!storagePath || storagePath.startsWith('/') || storagePath.startsWith('\\')) {
    return false;
  }
  if (storagePath.includes('\0') || storagePath.includes('..') || storagePath.includes('\\')) {
    return false;
  }
  return /^[a-zA-Z0-9/_.-]+$/.test(storagePath);
}

export const MediaAssetUploadSchema = z.object({
  storageBucket: z.enum(['public-editorial', 'private-drafts']),
  storagePath: z.string().min(3).max(255).refine(isSafeStoragePath, {
    message: 'Invalid or unsafe storage path.',
  }),
  mimeType: z.enum(ALLOWED_MEDIA_MIME_TYPES),
  byteSize: z.number().int().positive().max(MAX_MEDIA_BYTES),
  visibility: z.enum(['public', 'private']),
  altText: z.string().trim().max(300).optional(),
  credit: z.string().trim().max(200).optional(),
}).refine(
  (data) =>
    (data.visibility === 'public' && data.storageBucket === 'public-editorial') ||
    (data.visibility === 'private' && data.storageBucket === 'private-drafts'),
  {
    message: 'Public assets must use public-editorial bucket; private assets must use private-drafts.',
  },
);

export const StrongPasswordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters long.')
  .max(128, 'Password exceeds maximum allowed length.')
  .refine((p) => /[A-Z]/.test(p), 'Password must contain at least one uppercase letter.')
  .refine((p) => /[a-z]/.test(p), 'Password must contain at least one lowercase letter.')
  .refine((p) => /[0-9]/.test(p), 'Password must contain at least one number.')
  .refine((p) => /[^A-Za-z0-9]/.test(p), 'Password must contain at least one special character.');

export const SlugSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must contain lowercase alphanumeric segments only.');

export const ArticleTranslationInputSchema = z.object({
  lang: z.enum(['en', 'fr', 'ar']),
  slug: SlugSchema,
  title: z.string().trim().min(3).max(200),
  excerpt: z.string().trim().min(10).max(500),
  contentBlocks: z.array(ArticleContentBlockSchema).min(1).max(200),
  readingTimeMinutes: z.number().int().min(1).max(180),
  sources: z.array(ArticleSourcesSchema).max(50).optional(),
});
