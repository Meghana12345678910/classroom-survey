import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const sdk = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock('@supabase/supabase-js', () => sdk);
afterEach(() => vi.unstubAllEnvs());
beforeEach(() => {
  vi.resetModules();
  sdk.createClient.mockReset().mockImplementation(() => ({ auth: {} }));
  vi.stubEnv('VITE_SUPABASE_URL', 'https://project.example.test');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_synthetic');
});
it('keeps the student client anonymous even when an instructor client already exists', async () => {
  const { getSupabaseClient, getPublicSupabaseClient } =
    await import('./supabase');
  const instructor = getSupabaseClient();
  const student = getPublicSupabaseClient();
  expect(student).not.toBe(instructor);
  expect(getPublicSupabaseClient()).toBe(student);
  expect(sdk.createClient.mock.calls[1][2]).toEqual({
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: 'classroom-survey-public',
    },
  });
  expect(sdk.createClient.mock.calls[0][2].auth.persistSession).toBe(true);
});
