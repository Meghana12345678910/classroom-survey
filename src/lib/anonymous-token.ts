import { newSubmissionRequestToken } from './student-survey';

export const ANONYMOUS_TOKEN_KEY = 'classroom-survey.anonymous-token.v1';
const validToken = (value: string | null): value is string =>
  value !== null && /^[a-f0-9]{32}$/.test(value);

export class AnonymousTokenError extends Error {}

function readOrCreate(): string {
  const storage = window.localStorage;
  const stored = storage.getItem(ANONYMOUS_TOKEN_KEY);
  if (validToken(stored)) return stored;
  // Never silently rotate a corrupt identity or proceed with an unsaved token.
  if (stored !== null) throw new Error();
  storage.setItem(ANONYMOUS_TOKEN_KEY, newSubmissionRequestToken());
  const persisted = storage.getItem(ANONYMOUS_TOKEN_KEY);
  if (!validToken(persisted)) throw new Error();
  return persisted;
}

/** One opaque identity per origin/profile, reused across surveys and reloads. */
export async function getAnonymousBrowserToken(): Promise<string> {
  try {
    // Serialize first-use initialization across tabs where Web Locks is available.
    if (navigator.locks?.request) {
      return await navigator.locks.request(ANONYMOUS_TOKEN_KEY, readOrCreate);
    }
    return readOrCreate();
  } catch {
    throw new AnonymousTokenError(
      'Unable to use this browser’s saved identity. Check this site’s storage permissions, then retry. Your answers are still here.',
    );
  }
}
