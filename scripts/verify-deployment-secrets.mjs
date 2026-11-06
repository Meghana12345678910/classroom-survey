// Read-only repository/environment audit. Never prints environment values.
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { loadEnv } from 'vite';
function git(args, input) {
  return execFileSync('git', args, {
    input,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    windowsHide: true,
  });
}
const env = loadEnv('production', process.cwd(), '');
const localValues = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY']
  .map((key) => env[key]?.trim())
  .filter((v) => v && v.length > 12);
const findings = new Set();
function inspect(content, label) {
  if (localValues.some((v) => content.includes(v)))
    findings.add(`${label}: local configuration value`);
  if (
    /sb_secret_[A-Za-z0-9_-]{20,}|AKIA[A-Z0-9]{16}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----\r?\n[A-Za-z0-9+/]/.test(
      content,
    )
  )
    findings.add(`${label}: secret pattern`);
  for (const token of content.match(
    /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,
  ) ?? []) {
    try {
      if (
        JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
          .role === 'service_role'
      )
        findings.add(`${label}: privileged JWT`);
    } catch {
      /* Not a JWT payload. */
    }
  }
}
const tracked = git(['ls-files', '-z']).split('\0').filter(Boolean);
const untracked = git(['ls-files', '--others', '--exclude-standard', '-z'])
  .split('\0')
  .filter(Boolean);
for (const file of [...tracked, ...untracked]) {
  if (/(^|\/)\.env(?:\.|$)/.test(file) && !file.endsWith('.env.example'))
    findings.add('tracked private environment file');
  if (existsSync(file)) inspect(readFileSync(file, 'utf8'), 'working tree');
}
const hashes = git(['rev-list', '--objects', '--all'])
  .trim()
  .split('\n')
  .map((row) => row.split(' ')[0]);
const blobs = git(
  ['cat-file', '--batch-check=%(objectname) %(objecttype)'],
  hashes.join('\n') + '\n',
)
  .trim()
  .split('\n')
  .filter((row) => row.endsWith(' blob'))
  .map((row) => row.split(' ')[0]);
const batch = execFileSync('git', ['cat-file', '--batch'], {
  input: blobs.join('\n') + '\n',
  maxBuffer: 64 * 1024 * 1024,
  windowsHide: true,
});
let cursor = 0;
for (const hash of blobs) {
  const end = batch.indexOf(10, cursor);
  const [name, type, size] = batch.subarray(cursor, end).toString().split(' ');
  if (name !== hash || type !== 'blob')
    throw new Error('Git audit batch response failed');
  cursor = end + 1;
  inspect(
    batch.subarray(cursor, cursor + Number(size)).toString('utf8'),
    'Git history',
  );
  cursor += Number(size) + 1;
}
const blobCount = blobs.length;
if (findings.size) {
  console.error(
    `FAIL: ${findings.size} credential/configuration audit category finding(s); values withheld.`,
  );
  process.exitCode = 1;
} else
  console.log(
    `PASS: ${tracked.length} tracked working files and ${blobCount} Git-history blobs contain no configured local values or checked secret patterns.`,
  );
const ignored = git(['check-ignore', '.env.local', 'dist/index.html'])
  .trim()
  .split('\n');
if (ignored.length !== 2)
  throw new Error('Environment/build ignore verification failed');
console.log(
  'PASS: .env.local and build output are ignored; no environment values displayed.',
);
