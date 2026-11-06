// Read-only public Auth-settings check. Uses configuration without logging it.
import { loadEnv } from 'vite';
const env = loadEnv('production', process.cwd(), '');
try {
  const response = await fetch(
    new URL('/auth/v1/settings', env.VITE_SUPABASE_URL),
    {
      headers: { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY },
      signal: AbortSignal.timeout(15000),
    },
  );
  if (!response.ok) throw new Error();
  const settings = await response.json();
  if (settings.disable_signup === false)
    console.log(
      'ACTION REQUIRED: Public signup is currently enabled. Disable Allow new users to sign up in Supabase Auth before production use.',
    );
  const checks = [
    ['Email/password provider enabled', settings.external?.email === true],
    ['Public signup disabled', settings.disable_signup === true],
    [
      'Anonymous Auth accounts disabled',
      settings.external?.anonymous_users === false ||
        settings.anonymous_users_enabled === false,
    ],
  ];
  for (const [label, ok] of checks)
    console.log(`${ok ? 'PASS' : 'MANUAL CHECK REQUIRED'}: ${label}`);
  console.log(
    'Auth Site URL, redirect allowlist, permanent instructor account, and live login still require dashboard/browser verification. No credentials or raw settings displayed.',
  );
} catch {
  console.log(
    'MANUAL CHECK REQUIRED: Could not verify public Auth settings. Inspect production Supabase Auth settings in the dashboard. No configuration values displayed.',
  );
}
