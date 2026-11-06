import assert from 'node:assert/strict';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { preview } from 'vite';
assert.ok(!existsSync('public/_redirects'));
assert.ok(!existsSync('dist/_redirects'));
assert.ok(!existsSync('dist/404.html'));
const assets = readdirSync('dist/assets');
assert.ok(
  assets.some((file) => file.endsWith('.js')) &&
    assets.some((file) => file.endsWith('.css')),
);
assert.ok(
  assets.every(
    (file) => statSync(`dist/assets/${file}`).size < 25 * 1024 * 1024,
  ),
);
const server = await preview({
  preview: { host: '127.0.0.1', port: 4175, strictPort: true },
});
try {
  const base = 'http://127.0.0.1:4175';
  for (const path of [
    '/',
    '/login',
    '/dashboard',
    '/surveys/test/edit',
    '/surveys/test/present',
    '/surveys/test/results',
    '/surveys/test/duplicate',
    '/s/test-slug',
  ]) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200);
    assert.match(await response.text(), /<div id="root"><\/div>/);
  }
  for (const file of assets) {
    const response = await fetch(`${base}/assets/${file}`);
    assert.equal(response.status, 200);
    assert.ok(!response.headers.get('content-type')?.includes('text/html'));
  }
  console.log(
    'PASS: production HTML/deep links/static assets served; no custom _redirects or top-level 404, preserving Cloudflare native SPA fallback; all assets below Pages size limit. Cloudflare edge routing still requires the live URL.',
  );
} finally {
  await new Promise((done) => server.httpServer.close(done));
}
