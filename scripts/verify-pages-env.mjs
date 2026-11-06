// Cloudflare supplies CF_PAGES=1. Local builds retain their existing behavior.
if (process.env.CF_PAGES === '1') {
  const url = process.env.VITE_SUPABASE_URL?.trim();
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  let validUrl = false;
  try {
    const parsed = new URL(url);
    validUrl =
      parsed.protocol === 'https:' &&
      !['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
  } catch {
    /* Report names only below. */
  }
  if (!validUrl || !key?.startsWith('sb_publishable_')) {
    console.error(
      'Cloudflare build requires VITE_SUPABASE_URL (HTTPS project URL) and VITE_SUPABASE_PUBLISHABLE_KEY (public publishable key). Values withheld. Never use a secret or service-role key.',
    );
    process.exitCode = 1;
  } else
    console.log(
      'PASS: Cloudflare public environment configuration is present; values withheld.',
    );
}
