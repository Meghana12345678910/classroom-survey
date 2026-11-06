// Read-only/expected-rejection remote checks using only the public project key.
// Never print configuration, response data, URLs, or raw exceptions.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { loadEnv } from 'vite';
import { createClient } from '@supabase/supabase-js';

let failures = 0;
async function check(label, run) {
  try {
    await run();
    console.log(`PASS: ${label}`);
  } catch {
    failures += 1;
    console.error(
      `FAIL: ${label} (details withheld to protect configuration/data)`,
    );
  }
}

try {
  const env = loadEnv('development', process.cwd(), 'VITE_');
  if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_PUBLISHABLE_KEY) {
    throw new Error();
  }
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

  await check(
    'Anonymous survey query succeeds and returns only active rows',
    async () => {
      const { data, error } = await client
        .from('surveys')
        .select('status')
        .limit(100);
      assert.equal(error, null);
      assert.ok(Array.isArray(data));
      assert.ok(data.every((survey) => survey.status === 'active'));
      console.log(
        data.length > 0
          ? 'INFO: Active rows exist; positive fixture-based visibility still needs the SQL verifier.'
          : 'PENDING: No active rows returned; positive active-survey visibility is not yet verified.',
      );
    },
  );

  for (const table of ['questions', 'choices']) {
    await check(`Anonymous ${table} read endpoint is accessible`, async () => {
      const { error } = await client.from(table).select('id').limit(0);
      assert.equal(error, null);
    });
  }

  for (const table of ['responses', 'answers']) {
    await check(`Anonymous reads of ${table} are denied`, async () => {
      const { error, status } = await client.from(table).select('id').limit(1);
      assert.equal(error?.code, '42501');
      assert.equal(status, 401);
    });
  }

  for (const rpc of ['activate_survey', 'close_survey']) {
    await check(`Anonymous ${rpc} execution is denied`, async () => {
      const { error } = await client.rpc(rpc, { p_survey_id: randomUUID() });
      assert.equal(error?.code, '42501');
    });
  }

  await check(
    'Submission RPC is reachable and rejects a nonexistent survey',
    async () => {
      const { error } = await client.rpc('submit_survey_response', {
        p_survey_id: randomUUID(),
        p_anonymous_token: randomUUID(),
        p_answers: [],
      });
      assert.equal(error?.code, 'P0001');
      assert.equal(error?.message, 'SURVEY_NOT_ACTIVE');
    },
  );
  console.log(
    'PENDING: Instructor access, positive submissions, duplicates, invalid answers, and active-survey exclusivity require privileged fixture-based verification.',
  );
} catch {
  failures += 1;
  console.error(
    'FAIL: Remote verification could not initialize; configuration and error details withheld.',
  );
}
process.exitCode = failures ? 1 : 0;
