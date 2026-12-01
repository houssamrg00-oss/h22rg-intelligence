export interface PublicEnvConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  workerApiBaseUrl: string;
}

function assertNotServiceRoleKey(key: string): void {
  const parts = key.split('.');
  if (parts.length !== 3) {
    return;
  }
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payloadJson = atob(padded);
    const payload = JSON.parse(payloadJson) as {role?: string};
    if (payload.role === 'service_role') {
      throw new Error(
        'SECURITY ERROR: service_role key must never be exposed in VITE_SUPABASE_ANON_KEY.',
      );
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('SECURITY ERROR:')) {
      throw err;
    }
  }
}

export function isValidEndpointUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:') {
      return true;
    }
    return (
      parsed.protocol === 'http:' &&
      (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost')
    );
  } catch {
    return false;
  }
}

export function getWorkerApiBaseUrl(): string {
  const raw = import.meta.env.VITE_WORKER_API_URL?.trim();
  if (!raw) {
    return '';
  }
  if (!isValidEndpointUrl(raw)) {
    throw new Error('SECURITY ERROR: Invalid VITE_WORKER_API_URL scheme or host.');
  }
  return raw.replace(/\/+$/, '');
}

export function getPublicEnvConfig(): PublicEnvConfig | null {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey || url.includes('YOUR_PROJECT_REF') || anonKey.includes('YOUR_SUPABASE')) {
    return null;
  }

  assertNotServiceRoleKey(anonKey);

  if (!isValidEndpointUrl(url)) {
    throw new Error('SECURITY ERROR: VITE_SUPABASE_URL must use HTTPS or loopback HTTP.');
  }

  return {
    supabaseUrl: url.replace(/\/+$/, ''),
    supabaseAnonKey: anonKey,
    workerApiBaseUrl: getWorkerApiBaseUrl(),
  };
}
