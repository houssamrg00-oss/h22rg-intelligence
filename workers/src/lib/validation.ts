import {ZodSchema} from 'zod';
import {ApiHttpError} from './errors';

const DEFAULT_MAX_BODY_BYTES = 32_768;

export async function parseJsonBody<T>(
  request: Request,
  schema: ZodSchema<T>,
  maxBytes = DEFAULT_MAX_BODY_BYTES,
): Promise<T> {
  const contentType = request.headers.get('Content-Type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new ApiHttpError(
      415,
      'unsupported_media_type',
      'Content-Type must be application/json.',
    );
  }

  const rawText = await request.text();
  if (rawText.length > maxBytes) {
    throw new ApiHttpError(413, 'payload_too_large', 'Request payload exceeds size limit.');
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = rawText.trim().length > 0 ? JSON.parse(rawText) : {};
  } catch {
    throw new ApiHttpError(400, 'invalid_json', 'Malformed JSON request body.');
  }

  const result = schema.safeParse(parsedRaw);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      path: issue.path.join('.') || 'body',
      message: issue.message,
    }));
    throw new ApiHttpError(
      400,
      'validation_error',
      details[0]?.message ?? 'Invalid request input.',
      details,
    );
  }

  return result.data;
}

export function getAllowedOriginsList(allowedOriginsRaw?: string): string[] {
  if (!allowedOriginsRaw) {
    return [];
  }
  return allowedOriginsRaw
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export function assertOriginAllowedForMutation(
  request: Request,
  allowedOriginsRaw?: string,
): void {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return;
  }

  const origin = request.headers.get('Origin');
  if (!origin) {
    return;
  }

  const requestOrigin = new URL(request.url).origin;
  if (origin === requestOrigin) {
    return;
  }

  const allowed = getAllowedOriginsList(allowedOriginsRaw);
  if (!allowed.includes(origin)) {
    throw new ApiHttpError(403, 'origin_forbidden', 'Request origin is not permitted.');
  }
}

export function isSafeRedirectTarget(
  redirectTo: string,
  requestOrigin: string,
  allowedOriginsRaw?: string,
): boolean {
  try {
    const parsed = new URL(redirectTo);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    if (parsed.origin === requestOrigin) {
      return true;
    }
    const allowed = getAllowedOriginsList(allowedOriginsRaw);
    return allowed.includes(parsed.origin);
  } catch {
    return false;
  }
}
