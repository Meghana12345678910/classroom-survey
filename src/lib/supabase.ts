import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | undefined;
let publicClient: SupabaseClient | undefined;

/** Initialize once, without logging configuration or contacting the database. */
export function getSupabaseClient(): SupabaseClient {
  if (client) return client;

  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key) {
    throw new Error('Supabase public environment configuration is missing.');
  }

  try {
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error();
    client = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  } catch {
    // SDK errors may contain configuration values. Never forward them.
    throw new Error('Supabase public environment configuration is invalid.');
  }

  return client;
}

/** Public student requests must never inherit a saved instructor session. */
export function getPublicSupabaseClient(): SupabaseClient {
  if (publicClient) return publicClient;
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key) throw new Error('Public survey configuration is missing.');
  try {
    publicClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: 'classroom-survey-public',
      },
    });
  } catch {
    throw new Error('Public survey configuration is invalid.');
  }
  return publicClient;
}
