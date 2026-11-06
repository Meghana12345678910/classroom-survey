// @vitest-environment node
import { expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
function run(overrides: Record<string, string>) {
  const env = {
    ...process.env,
    CF_PAGES: '1',
    VITE_SUPABASE_URL: '',
    VITE_SUPABASE_PUBLISHABLE_KEY: '',
    ...overrides,
  };
  return spawnSync(process.execPath, ['scripts/verify-pages-env.mjs'], {
    env,
    encoding: 'utf8',
    windowsHide: true,
  });
}
it('fails Cloudflare builds with missing configuration without revealing values', () => {
  const result = run({});
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('VITE_SUPABASE_URL');
});
it('accepts HTTPS production public configuration without printing it', () => {
  const url = 'https://synthetic-project.supabase.co';
  const key = 'sb_publishable_synthetic_test_only';
  const result = run({
    VITE_SUPABASE_URL: url,
    VITE_SUPABASE_PUBLISHABLE_KEY: key,
  });
  expect(result.status).toBe(0);
  expect(result.stdout).not.toContain(url);
  expect(result.stdout).not.toContain(key);
});
it.each(['sb_secret_synthetic_forbidden', 'eyJservice_role_synthetic'])(
  'rejects secret/privileged values %s',
  (key) => {
    const result = run({
      VITE_SUPABASE_URL: 'https://project.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: key,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).not.toContain(key);
  },
);
it('leaves local builds available without Cloudflare configuration', () => {
  expect(run({ CF_PAGES: '' }).status).toBe(0);
});
it('uses Cloudflare native SPA routing without custom redirects or a top-level 404', () => {
  expect(existsSync('public/_redirects')).toBe(false);
  expect(existsSync('public/404.html')).toBe(false);
  expect(readFileSync('.node-version', 'utf8').trim()).toBe('24.14.0');
});
