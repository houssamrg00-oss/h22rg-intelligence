import {AppRole} from '@/src/security/rbac';

const PRIVILEGED_MFA_ROLES: ReadonlySet<AppRole> = new Set<AppRole>(['owner', 'admin', 'editor']);

export function requiresMfaForRole(role: AppRole | null | undefined): boolean {
  if (!role) {
    return false;
  }
  return PRIVILEGED_MFA_ROLES.has(role);
}

export function isMfaSatisfied(role: AppRole | null | undefined, aalLevel: string | null | undefined): boolean {
  if (!requiresMfaForRole(role)) {
    return true;
  }
  return aalLevel === 'aal2';
}

export function sanitizePublicErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message) {
    const lower = err.message.toLowerCase();
    if (
      lower.includes('jwt') ||
      lower.includes('postgres') ||
      lower.includes('sql') ||
      lower.includes('supabase') ||
      lower.includes('service_role') ||
      lower.includes('row-level security')
    ) {
      return 'Request could not be authorized or processed.';
    }
  }
  return 'An unexpected error occurred. Please try again.';
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export class SlidingWindowRateLimiter {
  private readonly store = new Map<string, number[]>();

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number,
  ) {}

  check(key: string, nowMs = Date.now()): RateLimitResult {
    const cutoff = nowMs - this.windowMs;
    const timestamps = (this.store.get(key) ?? []).filter((ts) => ts > cutoff);

    if (timestamps.length >= this.maxRequests) {
      const oldestInWindow = timestamps[0];
      const retryAfterMs = Math.max(1000, oldestInWindow + this.windowMs - nowMs);
      this.store.set(key, timestamps);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
      };
    }

    timestamps.push(nowMs);
    this.store.set(key, timestamps);
    return {
      allowed: true,
      remaining: this.maxRequests - timestamps.length,
      retryAfterSeconds: 0,
    };
  }
}
