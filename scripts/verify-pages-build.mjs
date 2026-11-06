// Simulate Pages build-time inputs locally without printing their values.
import { loadEnv } from 'vite';
import { spawnSync } from 'node:child_process';
const local = loadEnv('production', process.cwd(), '');
const result = spawnSync(
  process.platform === 'win32' ? 'cmd.exe' : 'npm',
  process.platform === 'win32'
    ? ['/d', '/s', '/c', 'npm run build']
    : ['run', 'build'],
  {
    windowsHide: true,
    stdio: 'inherit',
    env: {
      ...process.env,
      CF_PAGES: '1',
      VITE_SUPABASE_URL: local.VITE_SUPABASE_URL ?? '',
      VITE_SUPABASE_PUBLISHABLE_KEY: local.VITE_SUPABASE_PUBLISHABLE_KEY ?? '',
    },
  },
);
if (result.error) {
  console.error('Unable to start the simulated Pages build; details withheld.');
  process.exitCode = 1;
} else process.exitCode = result.status ?? 1;
