import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  ANONYMOUS_TOKEN_KEY,
  getAnonymousBrowserToken,
} from './anonymous-token';

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('generates and persists a cryptographic anonymous token', async () => {
  const token = await getAnonymousBrowserToken();
  expect(token).toMatch(/^[a-f0-9]{32}$/);
  expect(localStorage.getItem(ANONYMOUS_TOKEN_KEY)).toBe(token);
  expect(localStorage.length).toBe(1);
});
it('reuses a stored token across calls without rotating it', async () => {
  const stored = 'a'.repeat(32);
  localStorage.setItem(ANONYMOUS_TOKEN_KEY, stored);
  const write = vi.spyOn(Storage.prototype, 'setItem');
  expect(await getAnonymousBrowserToken()).toBe(stored);
  expect(await getAnonymousBrowserToken()).toBe(stored);
  expect(write).not.toHaveBeenCalled();
});
it('serializes token initialization through Web Locks when available', async () => {
  const request = vi.fn(async (_name: string, callback: () => string) =>
    callback(),
  );
  vi.stubGlobal('navigator', { locks: { request } });
  const [first, second] = await Promise.all([
    getAnonymousBrowserToken(),
    getAnonymousBrowserToken(),
  ]);
  expect(first).toBe(second);
  expect(request).toHaveBeenCalledWith(
    ANONYMOUS_TOKEN_KEY,
    expect.any(Function),
  );
});
it('works with local storage when Web Locks is unavailable', async () => {
  vi.stubGlobal('navigator', {});
  expect(await getAnonymousBrowserToken()).toMatch(/^[a-f0-9]{32}$/);
});
it('does not replace malformed existing identities', async () => {
  localStorage.setItem(ANONYMOUS_TOKEN_KEY, 'invalid');
  await expect(getAnonymousBrowserToken()).rejects.toThrow('saved identity');
  expect(localStorage.getItem(ANONYMOUS_TOKEN_KEY)).toBe('invalid');
});
it.each(['getItem', 'setItem'] as const)(
  'fails closed if storage %s throws',
  async (method) => {
    vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new Error('PRIVATE_DETAIL');
    });
    await expect(getAnonymousBrowserToken()).rejects.toThrow(
      'storage permissions',
    );
  },
);
it('requires the generated token to be readable back from storage', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => undefined);
  await expect(getAnonymousBrowserToken()).rejects.toThrow('saved identity');
});
