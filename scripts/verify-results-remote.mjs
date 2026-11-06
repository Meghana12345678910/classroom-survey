// Read-only rejection check. Never print environment values or result data.
import { randomUUID } from 'node:crypto';
import { createServer } from 'vite';

let server;
try {
  server = await createServer({
    logLevel: 'silent',
    server: { middlewareMode: true },
  });
  const { getPublicSupabaseClient } = await server.ssrLoadModule(
    '/src/lib/supabase.ts',
  );
  const { error } = await getPublicSupabaseClient().rpc('get_survey_results', {
    p_survey_id: randomUUID(),
  });
  if (error?.code !== '42501') throw new Error();
  console.log(
    'PASS: configured Supabase results RPC rejects anonymous callers; no results retrieved or data written.',
  );
} catch {
  console.error(
    'FAIL: results privacy check. Check connectivity and Phase 9 SQL installation in the configured project. Raw details withheld.',
  );
  process.exitCode = 1;
} finally {
  await server?.close();
}
