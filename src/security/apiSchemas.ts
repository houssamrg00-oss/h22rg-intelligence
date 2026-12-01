import {z} from 'zod';
import {StrongPasswordSchema} from '@/src/security/validation';

export const AppRoleSchema = z.enum(['owner', 'admin', 'editor', 'reviewer', 'author']);

export const ArticleStatusSchema = z.enum([
  'draft',
  'editorial_review',
  'fact_check',
  'approved',
  'scheduled',
  'published',
  'archived',
]);

export const EmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Enter a valid email address.')
  .max(254, 'Email address is too long.');

export const LoginPreflightSchema = z.object({
  email: EmailSchema,
});

export const LoginCredentialsSchema = z.object({
  email: EmailSchema,
  password: z.string().min(1, 'Password is required.').max(128),
});

export const PasswordResetRequestSchema = z.object({
  email: EmailSchema,
  redirectTo: z.string().trim().max(500).optional(),
});

export const UpdatePasswordSchema = z
  .object({
    password: StrongPasswordSchema,
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const MfaCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit verification code from your authenticator app.'),
});

export const RoleAssignmentSchema = z.object({
  targetUserId: z.string().uuid('Invalid target user identifier.'),
  role: AppRoleSchema.nullable(),
});

export const UserActivationSchema = z.object({
  targetUserId: z.string().uuid('Invalid target user identifier.'),
  isActive: z.boolean(),
});

export const ProfileSelfUpdateSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Display name must be at least 2 characters.')
    .max(120, 'Display name cannot exceed 120 characters.'),
  preferredLanguage: z.enum(['en', 'fr', 'ar']),
});

export const EditorialTransitionSchema = z.object({
  translationId: z.string().uuid('Invalid article translation identifier.'),
  toStatus: ArticleStatusSchema,
  notes: z.string().trim().max(1000).optional(),
});

export const OwnerSettingKeySchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9_.-]+$/, 'Setting key must use lowercase letters, numbers, dots, underscores, or hyphens.')
  .min(2)
  .max(80);

export const OwnerSettingUpsertSchema = z.object({
  key: OwnerSettingKeySchema,
  value: z.record(z.string(), z.unknown()),
  isPublic: z.boolean().default(false),
});

export function sanitizeInternalReturnPath(rawPath: unknown, fallback: string): string {
  if (typeof rawPath !== 'string') {
    return fallback;
  }
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback;
  }
  if (/^\/(en|fr|ar)(\/|$)/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}
