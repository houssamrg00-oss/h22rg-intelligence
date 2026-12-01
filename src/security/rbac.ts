export type AppRole = 'owner' | 'admin' | 'editor' | 'author' | 'reviewer';

export type ArticleStatus =
  | 'draft'
  | 'editorial_review'
  | 'fact_check'
  | 'approved'
  | 'scheduled'
  | 'published'
  | 'archived';

export type Permission =
  | 'article:create_draft'
  | 'article:edit_own_draft'
  | 'article:edit_any'
  | 'article:submit_review'
  | 'article:review_return'
  | 'article:fact_check'
  | 'article:approve'
  | 'article:schedule'
  | 'article:publish'
  | 'article:archive'
  | 'article:delete'
  | 'category:manage'
  | 'author:manage'
  | 'media:upload_private'
  | 'media:publish_public'
  | 'media:delete'
  | 'ads:manage'
  | 'users:manage_editorial_roles'
  | 'users:manage_admin_owner_roles'
  | 'settings:manage_owner_only'
  | 'audit:read';

export const ROLE_PERMISSION_MATRIX: Record<AppRole, ReadonlySet<Permission>> = {
  owner: new Set<Permission>([
    'article:create_draft',
    'article:edit_own_draft',
    'article:edit_any',
    'article:submit_review',
    'article:review_return',
    'article:fact_check',
    'article:approve',
    'article:schedule',
    'article:publish',
    'article:archive',
    'article:delete',
    'category:manage',
    'author:manage',
    'media:upload_private',
    'media:publish_public',
    'media:delete',
    'ads:manage',
    'users:manage_editorial_roles',
    'users:manage_admin_owner_roles',
    'settings:manage_owner_only',
    'audit:read',
  ]),
  admin: new Set<Permission>([
    'article:create_draft',
    'article:edit_own_draft',
    'article:edit_any',
    'article:submit_review',
    'article:review_return',
    'article:fact_check',
    'article:approve',
    'article:schedule',
    'article:publish',
    'article:archive',
    'article:delete',
    'category:manage',
    'author:manage',
    'media:upload_private',
    'media:publish_public',
    'media:delete',
    'ads:manage',
    'users:manage_editorial_roles',
    'audit:read',
  ]),
  editor: new Set<Permission>([
    'article:create_draft',
    'article:edit_own_draft',
    'article:edit_any',
    'article:submit_review',
    'article:review_return',
    'article:fact_check',
    'article:approve',
    'article:schedule',
    'article:publish',
    'article:archive',
    'category:manage',
    'author:manage',
    'media:upload_private',
    'media:publish_public',
  ]),
  reviewer: new Set<Permission>([
    'article:review_return',
    'article:fact_check',
  ]),
  author: new Set<Permission>([
    'article:create_draft',
    'article:edit_own_draft',
    'article:submit_review',
    'media:upload_private',
  ]),
};

export function hasPermission(role: AppRole | null | undefined, permission: Permission): boolean {
  if (!role) {
    return false;
  }
  return ROLE_PERMISSION_MATRIX[role].has(permission);
}

export interface RoleMutationContext {
  actorId: string;
  actorRole: AppRole | null;
  targetUserId: string;
  currentTargetRole: AppRole | null;
  nextRole: AppRole | null; // null means revoking role
}

export function canAssignOrModifyRole(ctx: RoleMutationContext): {allowed: boolean; reason?: string} {
  if (!ctx.actorRole) {
    return {allowed: false, reason: 'Authentication and active role required.'};
  }
  if (ctx.actorId === ctx.targetUserId) {
    return {allowed: false, reason: 'Users cannot assign, upgrade, or remove their own role.'};
  }
  if (ctx.actorRole !== 'owner' && ctx.actorRole !== 'admin') {
    return {allowed: false, reason: 'Only Owner or Administrator may manage user roles.'};
  }
  if (ctx.actorRole === 'admin') {
    if (
      ctx.nextRole === 'owner' ||
      ctx.nextRole === 'admin' ||
      ctx.currentTargetRole === 'owner' ||
      ctx.currentTargetRole === 'admin'
    ) {
      return {
        allowed: false,
        reason: 'Administrators cannot assign, modify, or revoke Owner or Administrator roles.',
      };
    }
  }
  return {allowed: true};
}

const VALID_TRANSITIONS: Record<ArticleStatus, ReadonlySet<ArticleStatus>> = {
  draft: new Set<ArticleStatus>(['draft', 'editorial_review', 'archived']),
  editorial_review: new Set<ArticleStatus>(['draft', 'editorial_review', 'fact_check', 'archived']),
  fact_check: new Set<ArticleStatus>(['draft', 'fact_check', 'approved', 'archived']),
  approved: new Set<ArticleStatus>(['draft', 'scheduled', 'published', 'archived']),
  scheduled: new Set<ArticleStatus>(['approved', 'scheduled', 'published', 'archived']),
  published: new Set<ArticleStatus>(['published', 'archived']),
  archived: new Set<ArticleStatus>(['draft', 'archived']),
};

export interface WorkflowTransitionContext {
  actorId: string;
  actorRole: AppRole | null;
  isOwnerOfArticle: boolean;
  fromStatus: ArticleStatus;
  toStatus: ArticleStatus;
}

export function canTransitionArticleStatus(
  ctx: WorkflowTransitionContext,
): {allowed: boolean; reason?: string} {
  if (!ctx.actorRole) {
    return {allowed: false, reason: 'Authenticated staff role required.'};
  }

  if (!VALID_TRANSITIONS[ctx.fromStatus].has(ctx.toStatus)) {
    return {
      allowed: false,
      reason: `Invalid workflow transition from ${ctx.fromStatus} to ${ctx.toStatus}.`,
    };
  }

  if (ctx.actorRole === 'author') {
    if (!ctx.isOwnerOfArticle) {
      return {allowed: false, reason: 'Authors may only modify articles they own.'};
    }
    if (ctx.toStatus !== 'draft' && ctx.toStatus !== 'editorial_review') {
      return {
        allowed: false,
        reason: 'Authors cannot approve, schedule, publish, or archive articles directly.',
      };
    }
    if (ctx.fromStatus !== 'draft' && ctx.fromStatus !== 'editorial_review') {
      return {
        allowed: false,
        reason: 'Authors cannot modify articles after editorial review begins.',
      };
    }
    return {allowed: true};
  }

  if (ctx.actorRole === 'reviewer') {
    if (
      ctx.fromStatus !== 'editorial_review' &&
      ctx.fromStatus !== 'fact_check'
    ) {
      return {
        allowed: false,
        reason: 'Reviewers can only act on articles in editorial_review or fact_check.',
      };
    }
    if (
      ctx.toStatus !== 'draft' &&
      ctx.toStatus !== 'editorial_review' &&
      ctx.toStatus !== 'fact_check'
    ) {
      return {
        allowed: false,
        reason: 'Reviewers can return articles for correction or advance to fact_check, not publish.',
      };
    }
    return {allowed: true};
  }

  // Editor, Admin, and Owner may perform full editorial workflow transitions
  return {allowed: true};
}
