import {createClient, SupabaseClient} from '@supabase/supabase-js';
import {getPublicEnvConfig} from '@/src/config/env';
import {Database} from '@/src/types/database';

let cachedClient: SupabaseClient<Database> | null = null;
let cachedConfigKey = '';

export function getPublicSupabaseConfig(): {url: string; anonKey: string} | null {
  const config = getPublicEnvConfig();
  if (!config) {
    return null;
  }
  return {url: config.supabaseUrl, anonKey: config.supabaseAnonKey};
}

export function getSupabaseBrowserClient(): SupabaseClient<Database> | null {
  const config = getPublicSupabaseConfig();
  if (!config) {
    cachedClient = null;
    cachedConfigKey = '';
    return null;
  }

  const configKey = `${config.url}::${config.anonKey}`;
  if (cachedClient && cachedConfigKey === configKey) {
    return cachedClient;
  }

  cachedClient = createClient<Database>(config.url, config.anonKey, {
    auth: {
      flowType: 'pkce',
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
  });
  cachedConfigKey = configKey;

  return cachedClient;
}

export function requireSupabaseBrowserClient(): SupabaseClient<Database> {
  const client = getSupabaseBrowserClient();
  if (!client) {
    throw new Error(
      'Supabase client is not configured. Provide VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
    );
  }
  return client;
}

export function resetSupabaseBrowserClientForTests(): void {
  cachedClient = null;
  cachedConfigKey = '';
}
