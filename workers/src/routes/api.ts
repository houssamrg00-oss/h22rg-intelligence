import {SupabaseClient} from '@supabase/supabase-js';
import {
  EditorialTransitionSchema,
  LoginPreflightSchema,
  OwnerSettingUpsertSchema,
  PasswordResetRequestSchema,
  RoleAssignmentSchema,
  UserActivationSchema,
} from '../../../src/security/apiSchemas';
import {isMfaSatisfied, requiresMfaForRole} from '../../../src/security/authPolicy';
import {
  AppRole,
  ArticleStatus,
  ROLE_PERMISSION_MATRIX,
  canAssignOrModifyRole,
  canTransitionArticleStatus,
} from '../../../src/security/rbac';
import {Database, Json} from '../../../src/types/database';
import {ApiHttpError, jsonResponse} from '../lib/errors';
import {isSafeRedirectTarget, parseJsonBody} from '../lib/validation';
import {
  VerifiedCaller,
  WorkerEnv,
  authorizeWorkerCaller,
  authorizeWorkerPermission,
  checkDistributedLoginRateLimit,
  createWorkerServiceClient,
  verifySupabaseBearerToken,
} from '../security/middleware';

const ALL_STAFF_ROLES: readonly AppRole[] = ['owner', 'admin', 'editor', 'reviewer', 'author'];

export interface WorkerApiDependencies {
  verifyBearerToken?: (authHeader: string | null, env: WorkerEnv) => Promise<VerifiedCaller | null>;
  createServiceClient?: (env: WorkerEnv) => SupabaseClient<Database>;
}

function getClientIp(request: Request): string {
  return (
    request.headers.get('CF-Connecting-IP') ??
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ??
    '127.0.0.1'
  );
}

function assertSupabaseBackendConfigured(env: WorkerEnv): void {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new ApiHttpError(
      503,
      'backend_unconfigured',
      'Authentication and database backend is not configured.',
    );
  }
}

function assertAuthResult(
  authz: {authorized: true} | {authorized: false; status: 401 | 403; message: string},
): void {
  if (!authz.authorized) {
    throw new ApiHttpError(
      authz.status,
      authz.status === 401 ? 'unauthenticated' : 'forbidden',
      authz.message,
    );
  }
}

export async function handleApiRequest(
  request: Request,
  env: WorkerEnv,
  deps?: WorkerApiDependencies,
): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/api/')) {
    return null;
  }

  const origin = request.headers.get('Origin') ?? undefined;
  const verifyToken = deps?.verifyBearerToken ?? verifySupabaseBearerToken;
  const getServiceClient = deps?.createServiceClient ?? createWorkerServiceClient;

  // Stage 03 health probe (kept intact for Stage 03 CI verification)
  if (url.pathname === '/api/security/health' && request.method === 'GET') {
    return jsonResponse(
      {
        ok: true,
        stage: 'stage04_backend_auth_active',
        environment: env.ENVIRONMENT ?? 'unknown',
        distributedRateLimiterBound: Boolean(env.LOGIN_RATE_LIMITER),
      },
      200,
      origin,
      env.ALLOWED_ORIGINS,
    );
  }

  // Stage 03 distributed rate limit probe (kept intact for Stage 03 CI verification)
  if (url.pathname === '/api/security/rate-limit-probe' && request.method === 'POST') {
    let email = 'anonymous@probe.invalid';
    try {
      const parsed = (await request.json()) as {email?: unknown};
      if (typeof parsed.email === 'string' && parsed.email.trim().length > 0) {
        email = parsed.email.trim().toLowerCase();
      }
    } catch {
      // Default probe identifier when body is omitted
    }

    if (env.ENVIRONMENT === 'production' && !env.LOGIN_RATE_LIMITER) {
      throw new ApiHttpError(
        503,
        'rate_limiter_unavailable',
        'Distributed rate limiter binding is required in production.',
      );
    }

    const limitOutcome = await checkDistributedLoginRateLimit(getClientIp(request), email, env);
    if (!limitOutcome.allowed) {
      return jsonResponse(
        {
          allowed: false,
          mode: limitOutcome.mode,
          error: 'Too many authentication attempts. Please retry later.',
        },
        429,
        origin,
        env.ALLOWED_ORIGINS,
        {
          'Retry-After': String(limitOutcome.retryAfterSeconds),
          'X-RateLimit-Mode': limitOutcome.mode,
        },
      );
    }

    return jsonResponse(
      {
        allowed: true,
        mode: limitOutcome.mode,
      },
      200,
      origin,
      env.ALLOWED_ORIGINS,
      {'X-RateLimit-Mode': limitOutcome.mode},
    );
  }

  // Stage 03 strict session + MFA check
  if (url.pathname === '/api/security/session-check' && request.method === 'GET') {
    assertSupabaseBackendConfigured(env);
    const caller = await verifyToken(request.headers.get('Authorization'), env);
    assertAuthResult(authorizeWorkerCaller(caller, ALL_STAFF_ROLES));

    return jsonResponse(
      {
        authenticated: true,
        role: caller?.role ?? null,
        aal: caller?.aal ?? null,
      },
      200,
      origin,
      env.ALLOWED_ORIGINS,
    );
  }

  // Stage 04 Auth preflight guard for login attempts
  if (url.pathname === '/api/auth/login-guard' && request.method === 'POST') {
    if (env.ENVIRONMENT === 'production' && !env.LOGIN_RATE_LIMITER) {
      throw new ApiHttpError(
        503,
        'rate_limiter_unavailable',
        'Distributed rate limiter binding is required in production.',
      );
    }

    const payload = await parseJsonBody(request, LoginPreflightSchema);
    const limitOutcome = await checkDistributedLoginRateLimit(
      getClientIp(request),
      payload.email,
      env,
    );

    if (!limitOutcome.allowed) {
      return jsonResponse(
        {
          allowed: false,
          mode: limitOutcome.mode,
          error: 'Too many sign-in attempts. Please wait before retrying.',
        },
        429,
        origin,
        env.ALLOWED_ORIGINS,
        {
          'Retry-After': String(limitOutcome.retryAfterSeconds),
          'X-RateLimit-Mode': limitOutcome.mode,
        },
      );
    }

    return jsonResponse(
      {allowed: true, mode: limitOutcome.mode},
      200,
      origin,
      env.ALLOWED_ORIGINS,
      {'X-RateLimit-Mode': limitOutcome.mode},
    );
  }

  // Stage 04 Password reset preflight guard (rate limit + open-redirect check)
  if (url.pathname === '/api/auth/password-reset-guard' && request.method === 'POST') {
    if (env.ENVIRONMENT === 'production' && !env.LOGIN_RATE_LIMITER) {
      throw new ApiHttpError(
        503,
        'rate_limiter_unavailable',
        'Distributed rate limiter binding is required in production.',
      );
    }

    const payload = await parseJsonBody(request, PasswordResetRequestSchema);
    if (
      payload.redirectTo &&
      !isSafeRedirectTarget(payload.redirectTo, url.origin, env.ALLOWED_ORIGINS)
    ) {
      throw new ApiHttpError(
        400,
        'invalid_redirect',
        'Password reset redirect URL is not on an allowed origin.',
      );
    }

    const limitOutcome = await checkDistributedLoginRateLimit(
      getClientIp(request),
      `reset::${payload.email}`,
      env,
    );
    if (!limitOutcome.allowed) {
      return jsonResponse(
        {
          allowed: false,
          mode: limitOutcome.mode,
          error: 'Too many password reset requests. Please retry later.',
        },
        429,
        origin,
        env.ALLOWED_ORIGINS,
        {
          'Retry-After': String(limitOutcome.retryAfterSeconds),
          'X-RateLimit-Mode': limitOutcome.mode,
        },
      );
    }

    return jsonResponse(
      {allowed: true, mode: limitOutcome.mode},
      200,
      origin,
      env.ALLOWED_ORIGINS,
      {'X-RateLimit-Mode': limitOutcome.mode},
    );
  }

  // Stage 04 Verified session introspection (allows AAL1 so privileged staff can reach MFA enrollment/challenge)
  if (url.pathname === '/api/auth/session' && request.method === 'GET') {
    assertSupabaseBackendConfigured(env);
    const caller = await verifyToken(request.headers.get('Authorization'), env);
    if (!caller) {
      throw new ApiHttpError(401, 'unauthenticated', 'Authentication required.');
    }

    const permissions = caller.role ? Array.from(ROLE_PERMISSION_MATRIX[caller.role]) : [];
    const mfaRequired = requiresMfaForRole(caller.role);
    const mfaSatisfied = isMfaSatisfied(caller.role, caller.aal);

    return jsonResponse(
      {
        authenticated: true,
        userId: caller.userId,
        email: caller.email ?? null,
        role: caller.role,
        aal: caller.aal,
        requiresMfa: mfaRequired,
        mfaSatisfied,
        permissions,
        profile: {
          displayName: caller.displayName ?? null,
          preferredLanguage: caller.preferredLanguage ?? 'en',
          mfaEnforced: caller.mfaEnforced ?? mfaRequired,
          isActive: caller.isActive ?? true,
        },
      },
      200,
      origin,
      env.ALLOWED_ORIGINS,
    );
  }

  // Non-sensitive owner bootstrap status (boolean only, never exposes emails or user IDs)
  if (url.pathname === '/api/bootstrap/status' && request.method === 'GET') {
    assertSupabaseBackendConfigured(env);
    const adminClient = getServiceClient(env);
    const {count, error} = await adminClient
      .from('user_roles')
      .select('id', {count: 'exact', head: true})
      .eq('role', 'owner');

    if (error) {
      throw new ApiHttpError(500, 'bootstrap_status_failed', 'Unable to verify owner status.');
    }

    return jsonResponse(
      {
        ownerInitialized: (count ?? 0) > 0,
      },
      200,
      origin,
      env.ALLOWED_ORIGINS,
    );
  }

  // List staff users & roles (Owner / Admin with AAL2 only)
  if (url.pathname === '/api/admin/users' && request.method === 'GET') {
    assertSupabaseBackendConfigured(env);
    const caller = await verifyToken(request.headers.get('Authorization'), env);
    assertAuthResult(authorizeWorkerPermission(caller, 'users:manage_editorial_roles', true));

    const adminClient = getServiceClient(env);
    const [{data: profiles, error: profErr}, {data: roles, error: roleErr}] = await Promise.all([
      adminClient
        .from('profiles')
        .select('id, display_name, preferred_language, mfa_enforced, is_active, created_at')
        .order('created_at', {ascending: true}),
      adminClient.from('user_roles').select('user_id, role, granted_by'),
    ]);

    if (profErr || roleErr) {
      throw new ApiHttpError(500, 'users_fetch_failed', 'Unable to retrieve staff accounts.');
    }

    const roleByUser = new Map<string, AppRole>();
    for (const row of roles ?? []) {
      roleByUser.set(row.user_id, row.role);
    }

    const actorRole = caller!.role!;
    const users = (profiles ?? [])
      .map((profile) => {
        const targetRole = roleByUser.get(profile.id) ?? null;
        // F-03: Administrators cannot view/manage Owner or Administrator profiles in admin roster
        if (actorRole === 'admin' && (targetRole === 'owner' || targetRole === 'admin')) {
          return null;
        }
        const canManage =
          profile.id !== caller!.userId &&
          (actorRole === 'owner' || (targetRole !== 'owner' && targetRole !== 'admin'));
        return {
          id: profile.id,
          displayName: profile.display_name,
          preferredLanguage: profile.preferred_language,
          mfaEnforced: profile.mfa_enforced,
          isActive: profile.is_active,
          role: targetRole,
          canManage,
          createdAt: profile.created_at,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

    return jsonResponse({users}, 200, origin, env.ALLOWED_ORIGINS);
  }

  // Assign or revoke staff role (Owner / Admin with AAL2; enforces canAssignOrModifyRole server-side)
  if (url.pathname === '/api/admin/users/role' && request.method === 'POST') {
    assertSupabaseBackendConfigured(env);
    const caller = await verifyToken(request.headers.get('Authorization'), env);
    assertAuthResult(authorizeWorkerPermission(caller, 'users:manage_editorial_roles', true));

    const payload = await parseJsonBody(request, RoleAssignmentSchema);
    const adminClient = getServiceClient(env);

    const [{data: targetProfile}, {data: currentRoleRow}] = await Promise.all([
      adminClient
        .from('profiles')
        .select('id, display_name')
        .eq('id', payload.targetUserId)
        .maybeSingle(),
      adminClient
        .from('user_roles')
        .select('role')
        .eq('user_id', payload.targetUserId)
        .maybeSingle(),
    ]);

    if (!targetProfile) {
      throw new ApiHttpError(404, 'user_not_found', 'Target staff profile does not exist.');
    }

    const currentTargetRole = (currentRoleRow?.role as AppRole | undefined) ?? null;
    const guard = canAssignOrModifyRole({
      actorId: caller!.userId,
      actorRole: caller!.role,
      targetUserId: payload.targetUserId,
      currentTargetRole,
      nextRole: payload.role,
    });

    if (!guard.allowed) {
      throw new ApiHttpError(403, 'role_mutation_denied', guard.reason ?? 'Role change denied.');
    }

    if (payload.role === null) {
      const {error: delErr} = await adminClient
        .from('user_roles')
        .delete()
        .eq('user_id', payload.targetUserId);
      if (delErr) {
        throw new ApiHttpError(500, 'role_update_failed', 'Unable to revoke role.');
      }
    } else {
      const {error: upsertErr} = await adminClient.from('user_roles').upsert(
        {
          user_id: payload.targetUserId,
          role: payload.role,
          granted_by: caller!.userId,
        },
        {onConflict: 'user_id'},
      );
      if (upsertErr) {
        throw new ApiHttpError(500, 'role_update_failed', 'Unable to assign role.');
      }
      if (requiresMfaForRole(payload.role)) {
        await adminClient
          .from('profiles')
          .update({mfa_enforced: true})
          .eq('id', payload.targetUserId);
      }
    }

    await adminClient.from('audit_logs').insert({
      actor_id: caller!.userId,
      actor_role: caller!.role,
      action: payload.role === null ? 'worker_revoke_role' : 'worker_assign_role',
      target_table: 'user_roles',
      target_id: payload.targetUserId,
      metadata: {
        previous_role: currentTargetRole,
        next_role: payload.role,
      },
    });

    return jsonResponse(
      {
        updated: true,
        targetUserId: payload.targetUserId,
        role: payload.role,
      },
      200,
      origin,
      env.ALLOWED_ORIGINS,
    );
  }

  // Activate/deactivate staff account (Owner / Admin with AAL2; protects Owner/Admin profiles from Admin)
  if (url.pathname === '/api/admin/users/status' && request.method === 'PATCH') {
    assertSupabaseBackendConfigured(env);
    const caller = await verifyToken(request.headers.get('Authorization'), env);
    assertAuthResult(authorizeWorkerPermission(caller, 'users:manage_editorial_roles', true));

    const payload = await parseJsonBody(request, UserActivationSchema);
    if (payload.targetUserId === caller!.userId) {
      throw new ApiHttpError(403, 'self_status_denied', 'Users cannot deactivate their own account.');
    }

    const adminClient = getServiceClient(env);
    const [{data: targetProfile}, {data: currentRoleRow}] = await Promise.all([
      adminClient
        .from('profiles')
        .select('id, is_active')
        .eq('id', payload.targetUserId)
        .maybeSingle(),
      adminClient
        .from('user_roles')
        .select('role')
        .eq('user_id', payload.targetUserId)
        .maybeSingle(),
    ]);

    if (!targetProfile) {
      throw new ApiHttpError(404, 'user_not_found', 'Target staff profile does not exist.');
    }

    const targetRole = (currentRoleRow?.role as AppRole | undefined) ?? null;
    if (caller!.role === 'admin' && (targetRole === 'owner' || targetRole === 'admin')) {
      throw new ApiHttpError(
        403,
        'protected_profile_denied',
        'Administrators cannot modify Owner or Administrator profiles.',
      );
    }

    const {error: updErr} = await adminClient
      .from('profiles')
      .update({is_active: payload.isActive})
      .eq('id', payload.targetUserId);

    if (updErr) {
      throw new ApiHttpError(500, 'status_update_failed', 'Unable to update staff account status.');
    }

    await adminClient.from('audit_logs').insert({
      actor_id: caller!.userId,
      actor_role: caller!.role,
      action: payload.isActive ? 'worker_activate_profile' : 'worker_deactivate_profile',
      target_table: 'profiles',
      target_id: payload.targetUserId,
      metadata: {
        previous_active: targetProfile.is_active,
        next_active: payload.isActive,
      },
    });

    return jsonResponse(
      {
        updated: true,
        targetUserId: payload.targetUserId,
        isActive: payload.isActive,
      },
      200,
      origin,
      env.ALLOWED_ORIGINS,
    );
  }

  // Editorial Queue Read (all 5 staff roles; Author restricted to own articles)
  if (url.pathname === '/api/editorial/articles' && request.method === 'GET') {
    assertSupabaseBackendConfigured(env);
    const caller = await verifyToken(request.headers.get('Authorization'), env);
    assertAuthResult(authorizeWorkerCaller(caller, ALL_STAFF_ROLES, true));

    const adminClient = getServiceClient(env);
    const [{data: articlesData, error: artErr}, {data: transData, error: transErr}] =
      await Promise.all([
        adminClient.from('articles').select('id, created_by, category_id, is_featured, is_sponsored'),
        adminClient
          .from('article_translations')
          .select(
            'id, article_id, lang, slug, title, excerpt, status, reading_time_minutes, published_at, updated_at',
          )
          .order('updated_at', {ascending: false})
          .limit(100),
      ]);

    if (artErr || transErr) {
      throw new ApiHttpError(500, 'editorial_fetch_failed', 'Unable to load editorial queue.');
    }

    const articleMap = new Map<string, {created_by: string; is_featured: boolean}>();
    for (const art of articlesData ?? []) {
      articleMap.set(art.id, {created_by: art.created_by, is_featured: art.is_featured});
    }

    const items = (transData ?? [])
      .filter((tr) => {
        if (caller!.role === 'author') {
          const parent = articleMap.get(tr.article_id);
          return parent?.created_by === caller!.userId;
        }
        return true;
      })
      .map((tr) => {
        const parent = articleMap.get(tr.article_id);
        return {
          translationId: tr.id,
          articleId: tr.article_id,
          lang: tr.lang,
          slug: tr.slug,
          title: tr.title,
          excerpt: tr.excerpt,
          status: tr.status,
          readingTimeMinutes: tr.reading_time_minutes,
          publishedAt: tr.published_at,
          updatedAt: tr.updated_at,
          createdBy: parent?.created_by ?? '',
          isFeatured: parent?.is_featured ?? false,
        };
      });

    return jsonResponse({items}, 200, origin, env.ALLOWED_ORIGINS);
  }

  // Editorial Workflow Transition (server-side RBAC + ownership + transition guard)
  if (url.pathname === '/api/editorial/articles/transition' && request.method === 'POST') {
    assertSupabaseBackendConfigured(env);
    const caller = await verifyToken(request.headers.get('Authorization'), env);
    assertAuthResult(authorizeWorkerCaller(caller, ALL_STAFF_ROLES, true));

    const payload = await parseJsonBody(request, EditorialTransitionSchema);
    const adminClient = getServiceClient(env);

    const {data: translationRow, error: trErr} = await adminClient
      .from('article_translations')
      .select('id, article_id, status, lang, published_at, approved_by, reviewer_id')
      .eq('id', payload.translationId)
      .maybeSingle();

    if (trErr || !translationRow) {
      throw new ApiHttpError(404, 'translation_not_found', 'Article translation not found.');
    }

    const {data: parentArticle} = await adminClient
      .from('articles')
      .select('id, created_by')
      .eq('id', translationRow.article_id)
      .maybeSingle();

    if (!parentArticle) {
      throw new ApiHttpError(404, 'article_not_found', 'Parent article not found.');
    }

    const isOwnerOfArticle = parentArticle.created_by === caller!.userId;
    const transitionCheck = canTransitionArticleStatus({
      actorId: caller!.userId,
      actorRole: caller!.role,
      isOwnerOfArticle,
      fromStatus: translationRow.status as ArticleStatus,
      toStatus: payload.toStatus,
    });

    if (!transitionCheck.allowed) {
      throw new ApiHttpError(
        403,
        'transition_denied',
        transitionCheck.reason ?? 'Workflow transition not permitted.',
      );
    }

    const updateFields: Database['public']['Tables']['article_translations']['Update'] = {
      status: payload.toStatus,
    };
    if (caller!.role === 'reviewer') {
      updateFields.reviewer_id = caller!.userId;
    }
    if (
      (caller!.role === 'editor' || caller!.role === 'admin' || caller!.role === 'owner') &&
      (payload.toStatus === 'approved' ||
        payload.toStatus === 'scheduled' ||
        payload.toStatus === 'published')
    ) {
      updateFields.approved_by = caller!.userId;
      if (payload.toStatus === 'published' && !translationRow.published_at) {
        updateFields.published_at = new Date().toISOString();
      }
    }

    const {data: updated, error: updErr} = await adminClient
      .from('article_translations')
      .update(updateFields)
      .eq('id', payload.translationId)
      .select('id, status, published_at')
      .single();

    if (updErr || !updated) {
      throw new ApiHttpError(500, 'transition_failed', 'Unable to update workflow status.');
    }

    if (
      payload.notes &&
      payload.notes.trim().length >= 5 &&
      caller!.role !== 'author'
    ) {
      const stage =
        translationRow.status === 'fact_check' || payload.toStatus === 'fact_check'
          ? 'fact_check'
          : 'editorial_review';
      const decision =
        payload.toStatus === 'draft'
          ? 'changes_requested'
          : payload.toStatus === 'archived'
            ? 'rejected'
            : 'approved';
      await adminClient.from('editorial_reviews').insert({
        article_translation_id: translationRow.id,
        reviewer_id: caller!.userId,
        stage,
        decision,
        notes: payload.notes.trim(),
      });
    }

    await adminClient.from('audit_logs').insert({
      actor_id: caller!.userId,
      actor_role: caller!.role,
      action: 'worker_editorial_transition',
      target_table: 'article_translations',
      target_id: translationRow.id,
      metadata: {
        lang: translationRow.lang,
        from_status: translationRow.status,
        to_status: payload.toStatus,
      },
    });

    return jsonResponse(
      {
        translationId: updated.id,
        status: updated.status,
        publishedAt: updated.published_at,
      },
      200,
      origin,
      env.ALLOWED_ORIGINS,
    );
  }

  // Owner-Only Platform Settings (STRICTLY Owner + AAL2)
  if (url.pathname === '/api/owner/settings' && request.method === 'GET') {
    assertSupabaseBackendConfigured(env);
    const caller = await verifyToken(request.headers.get('Authorization'), env);
    assertAuthResult(authorizeWorkerPermission(caller, 'settings:manage_owner_only', true));

    const adminClient = getServiceClient(env);
    const {data, error} = await adminClient
      .from('site_settings')
      .select('key, value, is_public, updated_at')
      .order('key', {ascending: true});

    if (error) {
      throw new ApiHttpError(500, 'settings_fetch_failed', 'Unable to read platform settings.');
    }

    return jsonResponse({settings: data ?? []}, 200, origin, env.ALLOWED_ORIGINS);
  }

  if (url.pathname === '/api/owner/settings' && request.method === 'PUT') {
    assertSupabaseBackendConfigured(env);
    const caller = await verifyToken(request.headers.get('Authorization'), env);
    assertAuthResult(authorizeWorkerPermission(caller, 'settings:manage_owner_only', true));

    const payload = await parseJsonBody(request, OwnerSettingUpsertSchema);
    const adminClient = getServiceClient(env);

    const {data, error} = await adminClient
      .from('site_settings')
      .upsert(
        {
          key: payload.key,
          value: payload.value as Json,
          is_public: payload.isPublic,
          updated_by: caller!.userId,
        },
        {onConflict: 'key'},
      )
      .select('key, value, is_public, updated_at')
      .single();

    if (error || !data) {
      throw new ApiHttpError(500, 'settings_save_failed', 'Unable to save platform setting.');
    }

    await adminClient.from('audit_logs').insert({
      actor_id: caller!.userId,
      actor_role: caller!.role,
      action: 'worker_upsert_site_setting',
      target_table: 'site_settings',
      target_id: null,
      metadata: {
        key: payload.key,
        is_public: payload.isPublic,
      },
    });

    return jsonResponse({setting: data}, 200, origin, env.ALLOWED_ORIGINS);
  }

  // Audit Logs Read-Only View (Owner & Admin + AAL2)
  if (url.pathname === '/api/admin/audit-logs' && request.method === 'GET') {
    assertSupabaseBackendConfigured(env);
    const caller = await verifyToken(request.headers.get('Authorization'), env);
    assertAuthResult(authorizeWorkerPermission(caller, 'audit:read', true));

    const adminClient = getServiceClient(env);
    const {data, error} = await adminClient
      .from('audit_logs')
      .select('id, actor_id, actor_role, action, target_table, target_id, metadata, created_at')
      .order('created_at', {ascending: false})
      .limit(50);

    if (error) {
      throw new ApiHttpError(500, 'audit_fetch_failed', 'Unable to load security audit logs.');
    }

    return jsonResponse({logs: data ?? []}, 200, origin, env.ALLOWED_ORIGINS);
  }

  return jsonResponse({error: 'API route not found.'}, 404, origin, env.ALLOWED_ORIGINS);
}
