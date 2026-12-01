import {sanitizePublicErrorMessage} from '../../../src/security/authPolicy';
import {buildSecurityHeaders} from '../security/middleware';

export class ApiHttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: ReadonlyArray<{path: string; message: string}>,
  ) {
    super(message);
    this.name = 'ApiHttpError';
  }
}

export function jsonResponse(
  body: unknown,
  status: number,
  origin?: string,
  allowedOrigins?: string,
  extraHeaders?: Record<string, string>,
): Response {
  const headers = buildSecurityHeaders(origin, allowedOrigins);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      headers.set(k, v);
    }
  }
  return new Response(JSON.stringify(body), {status, headers});
}

export function errorResponse(
  err: unknown,
  origin?: string,
  allowedOrigins?: string,
): Response {
  if (err instanceof ApiHttpError) {
    return jsonResponse(
      {
        error: err.message,
        code: err.code,
        ...(err.details ? {details: err.details} : {}),
      },
      err.status,
      origin,
      allowedOrigins,
    );
  }

  return jsonResponse(
    {
      error: sanitizePublicErrorMessage(err),
      code: 'internal_error',
    },
    500,
    origin,
    allowedOrigins,
  );
}
