// Anonymous rejection probe only. Configuration and raw errors stay private.
import { loadEnv } from 'vite';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

try {
  const env = loadEnv('development', process.cwd(), 'VITE_');
  const client = createClient(
    env.VITE_SUPABASE_URL,
    env.VITE_SUPABASE_PUBLISHABLE_KEY,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        fetch: (input, init) =>
          fetch(input, { ...init, signal: AbortSignal.timeout(15000) }),
      },
    },
  );
  const { error } = await client.rpc('save_survey_draft', {
    p_survey_id: randomUUID(),
    p_title: 'Permission probe',
    p_description: null,
    p_questions: [],
    p_expected_updated_at: null,
  });
  if (error?.code !== '42501') throw new Error();
  console.log(
    'PASS: remote Save Draft RPC rejects anonymous callers. No survey was created.',
  );
  console.log(
    'Positive saves require the rollback-only SQL verifier; no configuration values were displayed.',
  );
} catch {
  console.error(
    'FAIL: remote Save Draft permission check. Configuration and raw details withheld.',
  );
  process.exitCode = 1;
}
