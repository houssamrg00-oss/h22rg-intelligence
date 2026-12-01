import {getWorkerApiBaseUrl} from '@/src/config/env';
import {sanitizePublicErrorMessage} from '@/src/security/authPolicy';
import {AppRole, ArticleStatus} from '@/src/security/rbac';
import {Json} from '@/src/types/database';
import {SupportedLanguage} from '@/src/types/editorial';

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

export interface WorkerSessionContextResponse {
  authenticated: boolean;
  userId: string;
  email: string | null;
  role: AppRole | null;
  aal: string | null;
  requiresMfa: boolean;
  mfaSatisfied: boolean;
  permissions: string[];
  profile: {
    displayName: string | null;
    preferredLanguage: SupportedLanguage;
    mfaEnforced: boolean;
    isActive: boolean;
  };
}

export interface StaffUserSummary {
  id: string;
  displayName: string;
  preferredLanguage: SupportedLanguage;
  mfaEnforced: boolean;
  isActive: boolean;
  role: AppRole | null;
  canManage: boolean;
  createdAt: string;
}

export interface WorkerEditorialArticleItem {
  translationId: string;
  articleId: string;
  lang: SupportedLanguage;
  slug: string;
  title: string;
  excerpt: string;
  status: ArticleStatus;
  readingTimeMinutes: number;
  publishedAt: string | null;
  updatedAt: string;
  createdBy: string;
  isFeatured: boolean;
}

export interface OwnerSettingRecord {
  key: string;
  value: Json;
  is_public: boolean;
  updated_at: string;
}

export interface AuditLogRecord {
  id: string;
  actor_id: string | null;
  actor_role: string | null;
  action: string;
  target_table: string;
  target_id: string | null;
  metadata: Json;
  created_at: string;
}

async function requestWorkerJson<T>(
  path: string,
  init: RequestInit & {accessToken?: string} = {},
): Promise<T> {
  const baseUrl = getWorkerApiBaseUrl();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (init.accessToken) {
    headers.set('Authorization', `Bearer ${init.accessToken}`);
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers,
    });
  } catch {
    throw new ApiClientError(0, 'network_unavailable', 'Backend API service is unreachable.');
  }

  const contentType = response.headers.get('Content-Type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new ApiClientError(
      response.status || 502,
      'unexpected_response',
      'Worker API endpoint is not active on this server.',
    );
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    throw new ApiClientError(response.status, 'invalid_json', 'Malformed server response.');
  }

  if (!response.ok) {
    const retryHeader = response.headers.get('Retry-After');
    const retryAfterSeconds = retryHeader ? Number.parseInt(retryHeader, 10) : undefined;
    const rawMsg =
      typeof payload.error === 'string' && payload.error.trim().length > 0
        ? payload.error
        : sanitizePublicErrorMessage(new Error('Request failed'));
    const code = typeof payload.code === 'string' ? payload.code : 'api_error';
    throw new ApiClientError(
      response.status,
      code,
      rawMsg,
      Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : undefined,
    );
  }

  return payload as T;
}

export const workerApiClient = {
  loginGuard(email: string): Promise<{allowed: boolean; mode: string}> {
    return requestWorkerJson('/api/auth/login-guard', {
      method: 'POST',
      body: JSON.stringify({email}),
    });
  },

  passwordResetGuard(email: string, redirectTo?: string): Promise<{allowed: boolean; mode: string}> {
    return requestWorkerJson('/api/auth/password-reset-guard', {
      method: 'POST',
      body: JSON.stringify({email, ...(redirectTo ? {redirectTo} : {})}),
    });
  },

  getSessionContext(accessToken: string): Promise<WorkerSessionContextResponse> {
    return requestWorkerJson('/api/auth/session', {
      method: 'GET',
      accessToken,
    });
  },

  getBootstrapStatus(): Promise<{ownerInitialized: boolean}> {
    return requestWorkerJson('/api/bootstrap/status', {
      method: 'GET',
    });
  },

  listStaffUsers(accessToken: string): Promise<{users: StaffUserSummary[]}> {
    return requestWorkerJson('/api/admin/users', {
      method: 'GET',
      accessToken,
    });
  },

  assignStaffRole(
    accessToken: string,
    payload: {targetUserId: string; role: AppRole | null},
  ): Promise<{updated: boolean; targetUserId: string; role: AppRole | null}> {
    return requestWorkerJson('/api/admin/users/role', {
      method: 'POST',
      accessToken,
      body: JSON.stringify(payload),
    });
  },

  updateStaffActiveStatus(
    accessToken: string,
    payload: {targetUserId: string; isActive: boolean},
  ): Promise<{updated: boolean; targetUserId: string; isActive: boolean}> {
    return requestWorkerJson('/api/admin/users/status', {
      method: 'PATCH',
      accessToken,
      body: JSON.stringify(payload),
    });
  },

  listEditorialArticles(accessToken: string): Promise<{items: WorkerEditorialArticleItem[]}> {
    return requestWorkerJson('/api/editorial/articles', {
      method: 'GET',
      accessToken,
    });
  },

  transitionArticleStatus(
    accessToken: string,
    payload: {translationId: string; toStatus: ArticleStatus; notes?: string},
  ): Promise<{translationId: string; status: ArticleStatus; publishedAt: string | null}> {
    return requestWorkerJson('/api/editorial/articles/transition', {
      method: 'POST',
      accessToken,
      body: JSON.stringify(payload),
    });
  },

  getOwnerSettings(accessToken: string): Promise<{settings: OwnerSettingRecord[]}> {
    return requestWorkerJson('/api/owner/settings', {
      method: 'GET',
      accessToken,
    });
  },

  upsertOwnerSetting(
    accessToken: string,
    payload: {key: string; value: Record<string, unknown>; isPublic: boolean},
  ): Promise<{setting: OwnerSettingRecord}> {
    return requestWorkerJson('/api/owner/settings', {
      method: 'PUT',
      accessToken,
      body: JSON.stringify(payload),
    });
  },

  listAuditLogs(accessToken: string): Promise<{logs: AuditLogRecord[]}> {
    return requestWorkerJson('/api/admin/audit-logs', {
      method: 'GET',
      accessToken,
    });
  },
};
