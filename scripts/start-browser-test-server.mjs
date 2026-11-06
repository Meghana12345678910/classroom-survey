// Isolated synthetic public config: never loads .env.local or contacts Supabase.
import { createServer } from 'vite';
const server = await createServer({
  envDir: './e2e/empty-env',
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(
      'https://survey-test.invalid',
    ),
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(
      'sb_publishable_synthetic_test_only',
    ),
  },
  server: { host: '127.0.0.1', port: 4174, strictPort: true },
});
await server.listen();
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, async () => {
    await server.close();
    process.exit(0);
  });
