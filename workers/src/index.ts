import {errorResponse, jsonResponse} from './lib/errors';
import {assertOriginAllowedForMutation} from './lib/validation';
import {handleApiRequest, WorkerApiDependencies} from './routes/api';
import {buildSecurityHeaders, WorkerEnv} from './security/middleware';

function applySecurityHeaders(response: Response, origin?: string, allowedOrigins?: string): Response {
  const secHeaders = buildSecurityHeaders(origin, allowedOrigins);
  const merged = new Headers(response.headers);
  secHeaders.forEach((value, key) => {
    merged.set(key, value);
  });
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: merged,
  });
}

export function createWorkerHandler(deps?: WorkerApiDependencies) {
  return {
    async fetch(request: Request, env: WorkerEnv): Promise<Response> {
      const origin = request.headers.get('Origin') ?? undefined;

      try {
        if (request.method === 'OPTIONS') {
          const headers = buildSecurityHeaders(origin, env.ALLOWED_ORIGINS);
          headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
          headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
          return new Response(null, {status: 204, headers});
        }

        assertOriginAllowedForMutation(request, env.ALLOWED_ORIGINS);

        const apiResponse = await handleApiRequest(request, env, deps);
        if (apiResponse) {
          return apiResponse;
        }

        if (env.ASSETS) {
          const assetResponse = await env.ASSETS.fetch(request);
          return applySecurityHeaders(assetResponse, origin, env.ALLOWED_ORIGINS);
        }

        return jsonResponse({error: 'Not found.'}, 404, origin, env.ALLOWED_ORIGINS);
      } catch (err) {
        return errorResponse(err, origin, env.ALLOWED_ORIGINS);
      }
    },
  };
}

export default createWorkerHandler();
