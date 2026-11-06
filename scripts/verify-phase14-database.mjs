// Disposable local PostgreSQL only. Never reads app environment files.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
const container = `classroom-survey-phase14-${process.pid}`;
function docker(args, input) {
  return execFileSync('docker', args, {
    input,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 90000,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
}
let started = false;
try {
  docker([
    'run',
    '--detach',
    '--rm',
    '--name',
    container,
    '--env',
    'POSTGRES_HOST_AUTH_METHOD=trust',
    'postgres:17',
    '-c',
    'max_connections=300',
  ]);
  started = true;
  let ready = false;
  for (let i = 0; i < 40; i++) {
    try {
      docker(['exec', container, 'pg_isready', '-U', 'postgres']);
      ready = true;
      break;
    } catch {
      await new Promise((done) => setTimeout(done, 250));
    }
  }
  if (!ready) throw new Error('Local database did not become ready');
  const files = [
    'supabase/tests/local_bootstrap.sql',
    'supabase/001_initial_schema.sql',
    'supabase/002_save_survey_draft.sql',
    'supabase/003_public_survey_status.sql',
    'supabase/004_survey_results.sql',
    'supabase/tests/phase2.sql',
    'supabase/tests/phase5.sql',
    'supabase/verify_phase2.sql',
    'supabase/verify_phase5.sql',
    'supabase/verify_phase7.sql',
    'supabase/tests/phase8.sql',
    'supabase/verify_phase9.sql',
    'supabase/tests/phase10.sql',
    'supabase/tests/phase14.sql',
  ];
  for (const file of files) {
    docker(
      [
        'exec',
        '-i',
        container,
        'psql',
        '-X',
        '-U',
        'postgres',
        '-v',
        'ON_ERROR_STOP=1',
        '-q',
      ],
      readFileSync(file, 'utf8'),
    );
    console.log(`PASS: ${file}`);
  }
  const result = execFileSync(
    process.execPath,
    ['scripts/test-database-concurrency.mjs'],
    {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 90000,
      env: { ...process.env, SURVEY_TEST_CONTAINER: container },
    },
  );
  process.stdout.write(result);
  const [survey, question, choice] = Array.from({ length: 3 }, () =>
    randomUUID(),
  );
  const psql = (input) =>
    docker(
      [
        'exec',
        '-i',
        container,
        'psql',
        '-X',
        '-U',
        'postgres',
        '-v',
        'ON_ERROR_STOP=1',
        '-q',
        '-t',
        '-A',
      ],
      input,
    );
  psql(`set role authenticated; set request.jwt.claims='{"sub":"90000000-0000-0000-0000-000000000001","is_anonymous":false}';
    insert into public.surveys(id,title) values('${survey}','Phase14 local load');
    insert into public.questions(id,survey_id,question_text,question_type,position) values('${question}','${survey}','Pick one','multiple_choice',1);
    insert into public.choices(id,question_id,choice_text,position) values('${choice}','${question}','A',1),(gen_random_uuid(),'${question}','B',2);
    select public.activate_survey('${survey}');`);
  const benchmark = `set role anon;
    select public.submit_survey_response('${survey}', 'phase14-load-token-' || :client_id, '[{"question_id":"${question}","choice_id":"${choice}"}]'::jsonb);`;
  docker(
    ['exec', '-i', container, 'sh', '-c', 'cat > /tmp/phase14-load.sql'],
    benchmark,
  );
  const loadResult = docker([
    'exec',
    container,
    'pgbench',
    '-U',
    'postgres',
    '-n',
    '-c',
    '200',
    '-j',
    '8',
    '-t',
    '1',
    '-f',
    '/tmp/phase14-load.sql',
    'postgres',
  ]);
  if (!/number of transactions actually processed: 200\/200/.test(loadResult))
    throw new Error('200-client load did not complete');
  const counts = psql(
    `select count(*) || ',' || (select count(*) from public.answers a join public.responses r on r.id=a.response_id where r.survey_id='${survey}') from public.responses where survey_id='${survey}';`,
  ).trim();
  if (counts !== '200,200')
    throw new Error('200-client stored counts do not match');
  console.log(
    'PASS: 200 concurrent local pgbench clients; 200/200 submissions and answers stored.',
  );
  console.log(
    'PASS: Phase 14 local database verification; no remote data accessed.',
  );
} catch (error) {
  if (error.stderr) process.stderr.write(error.stderr);
  throw error;
} finally {
  if (started) docker(['stop', container]);
}
