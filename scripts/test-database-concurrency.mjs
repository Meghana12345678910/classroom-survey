// Local disposable database only. No environment files or remote services used.
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';

function sql(query) {
  return new Promise((resolve, reject) => {
    const child = spawn('docker', [
      'exec',
      '-i',
      process.env.SURVEY_TEST_CONTAINER ?? 'classroom-survey-phase2-test',
      'psql',
      '-X',
      '-U',
      'postgres',
      '-v',
      'ON_ERROR_STOP=1',
      '-t',
      '-A',
      '-q',
    ]);
    let output = '';
    let errors = '';
    child.stdout.on('data', (data) => {
      output += data;
    });
    child.stderr.on('data', (data) => {
      errors += data;
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve(output.trim());
      else reject(new Error(errors));
    });
    child.stdin.end(query);
  });
}

const instructor = `set role authenticated;
  set request.jwt.claims = '{"sub":"90000000-0000-0000-0000-000000000001","is_anonymous":false}';`;
const [a, b, qa, qb, ca, cb] = Array.from({ length: 6 }, () => randomUUID());

async function waitForSleeper(name) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    const ready = await sql(`select count(*) from pg_stat_activity
      where application_name='${name}' and wait_event='PgSleep';`);
    if (ready === '1') return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error('Timed out waiting for the test transaction.');
}

try {
  await sql(`${instructor}
    insert into public.surveys(id,title) values ('${a}','Concurrency A'),('${b}','Concurrency B');
    insert into public.questions(id,survey_id,question_text,question_type,position)
      values ('${qa}','${a}','Choose','multiple_choice',1),('${qb}','${b}','Choose','multiple_choice',1);
    insert into public.choices(id,question_id,choice_text,position)
      values ('${ca}','${qa}','A',1),(gen_random_uuid(),'${qa}','B',2),
             ('${cb}','${qb}','A',1),(gen_random_uuid(),'${qb}','B',2);`);

  // Hold the first activation open so the second must serialize behind it.
  const first = sql(`set application_name='phase2-activation'; begin;
    ${instructor} select public.activate_survey('${a}'); select pg_sleep(2); commit;`);
  await waitForSleeper('phase2-activation');
  await Promise.all([
    first,
    sql(`${instructor} select public.activate_survey('${b}');`),
  ]);
  assert.equal(
    await sql("select count(*) from public.surveys where status='active';"),
    '1',
  );
  assert.equal(
    await sql(`select status from public.surveys where id='${b}';`),
    'active',
  );

  const answer = JSON.stringify([{ question_id: qb, choice_id: cb }]);
  const submit = (token) =>
    `set role anon; select public.submit_survey_response('${b}','${token}','${answer}');`;
  const duplicates = await Promise.allSettled([
    sql(submit('local-race-token-0001')),
    sql(submit('local-race-token-0001')),
  ]);
  assert.equal(duplicates.filter((r) => r.status === 'fulfilled').length, 1);
  assert.ok(
    duplicates.some(
      (r) =>
        r.status === 'rejected' &&
        r.reason.message.includes('DUPLICATE_RESPONSE'),
    ),
  );
  assert.equal(
    await sql(`select count(*) from public.responses where survey_id='${b}';`),
    '1',
  );

  // Closing must wait until an already-accepted submission commits.
  const pending = sql(`set application_name='phase2-submission'; begin;
    ${submit('local-race-token-0002')} select pg_sleep(2); commit;`);
  await waitForSleeper('phase2-submission');
  await Promise.all([
    pending,
    sql(`${instructor} select public.close_survey('${b}');`),
  ]);
  await assert.rejects(
    sql(submit('local-race-token-0003')),
    /SURVEY_NOT_ACTIVE/,
  );
  assert.equal(
    await sql(`select count(*) from public.responses where survey_id='${b}';`),
    '2',
  );
  assert.equal(
    await sql(`select count(*) from public.answers ans join public.responses r
    on r.id=ans.response_id where r.survey_id='${b}';`),
    '2',
  );
  console.log(
    'PASS: concurrent activations, duplicate submissions, and closing during submission.',
  );
} finally {
  await sql(`delete from public.surveys where id in ('${a}','${b}');`);
}
