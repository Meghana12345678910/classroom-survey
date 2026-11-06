// Local synthetic data only. Requires Windows and an installed desktop Excel.
import { mkdtemp, writeFile, unlink, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createServer } from 'vite';

const directory = await mkdtemp(join(tmpdir(), 'classroom-csv-check-'));
const files = ['responses.csv', 'empty.csv'];
let server;
try {
  server = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    envDir: './src/test/fixtures',
  });
  const { buildSurveyCsv } = await server.ssrLoadModule(
    '/src/lib/csv-export.ts',
  );
  const fixture = {
    survey: {
      id: 'synthetic-survey',
      title: 'R\u00e9sum\u00e9, "Quiz"',
      description: 'Line 1\nLine 2',
      status: 'archived',
      created_at: '2026-01-01T00:00:00Z',
    },
    questions: [
      { id: 'q', question_text: '=1+1' },
      { id: 'tf', question_text: 'True / False?' },
    ],
    choices: [
      { id: 'c', question_id: 'q', choice_text: '\u65e5\u672c\u8a9e, "yes"' },
      { id: 't', question_id: 'tf', choice_text: 'True' },
    ],
    responses: [
      { id: 'r1', submitted_at: '2026-01-02T00:00:00Z' },
      { id: 'r2', submitted_at: '2026-01-03T00:00:00Z' },
    ],
    answers: [
      {
        response_id: 'r1',
        question_id: 'q',
        choice_id: 'c',
        text_answer: null,
      },
      {
        response_id: 'r1',
        question_id: 'tf',
        choice_id: 't',
        text_answer: null,
      },
      {
        response_id: 'r2',
        question_id: 'q',
        choice_id: null,
        text_answer: '=1+1',
      },
    ],
  };
  await writeFile(join(directory, files[0]), buildSurveyCsv(fixture), 'utf8');
  await writeFile(
    join(directory, files[1]),
    buildSurveyCsv({ ...fixture, responses: [] }),
    'utf8',
  );
  const result = spawnSync(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-File',
      resolve('scripts/verify-csv-excel.ps1'),
      '-FixtureDirectory',
      directory,
    ],
    { encoding: 'utf8', windowsHide: true, timeout: 60000 },
  );
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0 || result.error)
    throw new Error(
      'Excel verification failed or timed out. Check Excel installation/activation and the verification output.',
    );
} finally {
  await server?.close();
  for (const file of files) await unlink(join(directory, file)).catch(() => {});
  await rmdir(directory);
}
