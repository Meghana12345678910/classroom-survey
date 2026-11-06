// Read-only public-route check against the configured project. No values/data logged.
import { randomUUID } from 'node:crypto';
import { createServer } from 'vite';

let server;
try {
  server = await createServer({
    logLevel: 'silent',
    server: { middlewareMode: true },
  });
  const { loadStudentSurvey } = await server.ssrLoadModule(
    '/src/lib/student-survey.ts',
  );
  const result = await loadStudentSurvey(`phase7-missing-${randomUUID()}`);
  if (result.kind !== 'not_found') throw new Error();
  console.log(
    'PASS: configured Supabase project supports the public student lookup and missing-link status flow.',
  );
  console.log(
    'No credentials, survey data, or remote writes were displayed/performed.',
  );
} catch {
  console.error(
    'FAIL: public student lookup. Check connectivity and installation of 003_public_survey_status.sql in the configured project. Raw details withheld.',
  );
  process.exitCode = 1;
} finally {
  await server?.close();
}
