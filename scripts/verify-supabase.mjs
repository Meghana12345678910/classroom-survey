import { createServer } from 'vite';

let server;
try {
  server = await createServer({
    logLevel: 'silent',
    server: { middlewareMode: true },
  });
  const { getSupabaseClient } = await server.ssrLoadModule(
    '/src/lib/supabase.ts',
  );
  const client = getSupabaseClient();
  if (client !== getSupabaseClient() || typeof client.rpc !== 'function') {
    throw new Error();
  }
  await client.auth.stopAutoRefresh();
  console.log(
    'PASS: Supabase client initialized from local environment configuration.',
  );
  console.log(
    'No configuration values were displayed; no remote database request was made.',
  );
} catch {
  console.error(
    'FAIL: Supabase client initialization. Check the two required local variables.',
  );
  process.exitCode = 1;
} finally {
  await server?.close();
}
