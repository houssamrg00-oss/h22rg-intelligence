import {createClient, SupabaseClient} from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;

function assertNotServiceRoleKey(key: string): void {
  // Supabase JWT payloads for service_role keys decode with role === 'service_role'.
  // Guard against accidental misconfiguration in client VITE_ variables.
  const parts = key.split('.');
  if (parts.length === 3) {
    try {
      const payloadJson = atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'));
      const payload = JSON.parse(payloadJson) as {role?: string};
      if (payload.role === 'service_role') {
        throw new Error('SECURITY ERROR: service_role key must never be exposed in VITE_SUPABASE_ANON_KEY.');
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('SECURITY ERROR:')) {
        throw err;
      }
    }
  }
}

export function getPublicSupabaseConfig(): {url: string; anonKey: string} | null {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey || url.includes('YOUR_PROJECT_REF') || anonKey.includes('YOUR_SUPABASE')) {
    return null;
  }

  assertNotServiceRoleKey(anonKey);
  return {url, anonKey};
}

export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (cachedClient) {
    return cachedClient;
  }

  const config = getPublicSupabaseConfig();
  if (!config) {
    return null;
  }

  cachedClient = createClient(config.url, config.anonKey, {
    auth: {
      flowType: 'pkce',
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
  });

  return cachedClient;
}
