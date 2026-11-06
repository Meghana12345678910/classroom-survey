-- Remote Phase 2 verification: run this ENTIRE file in Supabase SQL Editor as postgres.
-- Run AFTER 001_initial_schema.sql. No credentials are used or displayed.
-- Tests impersonate database roles/claims; they do not test Auth login (Phase 3).
-- All fixture data, lifecycle changes, and helper functions are ROLLED BACK.
-- An error means verification failed: do not commit or mark that test complete.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';
select set_config('request.jwt.claim.sub', '', true);
create function pg_temp.assert_true(p_ok boolean, p_label text)
returns void language plpgsql as $$
begin
  if p_ok is distinct from true then raise exception 'FAIL: %', p_label; end if;
end;
$$;
create function pg_temp.expect_error(p_sql text, p_message text)
returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if position(p_message in sqlerrm) > 0 then return; end if;
    raise exception 'Wrong failure for %: %', p_message, sqlerrm;
  end;
  raise exception 'Expected failure: %', p_message;
end;
$$;

select set_config('request.jwt.claims', '{"sub":"90000000-0000-0000-0000-000000000001","is_anonymous":false}', true);
set local role authenticated;
insert into public.surveys(id, title) values
  ('10000000-0000-0000-0000-000000000001', 'Phase 2 temporary test A'),
  ('10000000-0000-0000-0000-000000000002', 'Phase 2 temporary test B'),
  ('10000000-0000-0000-0000-000000000003', 'Empty draft');
insert into public.questions(id, survey_id, question_text, question_type, position) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'True?', 'true_false', 1),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'Choose', 'multiple_choice', 1);
insert into public.choices(id, question_id, choice_text, position) values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'True', 1),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'False', 2),
  ('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000002', 'A', 1),
  ('30000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000002', 'B', 2);
-- Exercise instructor updates and deletes on draft content, not just reads.
update public.surveys set description='Temporary verification' where id='10000000-0000-0000-0000-000000000001';
update public.questions set question_text='True or false?' where id='20000000-0000-0000-0000-000000000001';
update public.choices set choice_text='true' where id='30000000-0000-0000-0000-000000000001';
insert into public.questions(id,survey_id,question_text,question_type,position)
values ('20000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000003','Temporary','multiple_choice',1);
insert into public.choices(id,question_id,choice_text,position)
values ('30000000-0000-0000-0000-000000000005','20000000-0000-0000-0000-000000000003','Temporary',1);
delete from public.choices where id='30000000-0000-0000-0000-000000000005';
select pg_temp.assert_true(not exists(select 1 from public.choices where id='30000000-0000-0000-0000-000000000005'), 'instructor choice delete');
delete from public.questions where id='20000000-0000-0000-0000-000000000003';
select pg_temp.assert_true(not exists(select 1 from public.questions where id='20000000-0000-0000-0000-000000000003'), 'instructor question delete');
select pg_temp.assert_true((select description='Temporary verification' from public.surveys where id='10000000-0000-0000-0000-000000000001'), 'instructor survey update');
select pg_temp.assert_true((select question_text='True or false?' from public.questions where id='20000000-0000-0000-0000-000000000001'), 'instructor question update');
select pg_temp.assert_true((select choice_text='true' from public.choices where id='30000000-0000-0000-0000-000000000001'), 'instructor choice update');
set constraints all immediate;
select pg_temp.expect_error($q$insert into public.surveys(title,status) values ('Invalid','invalid')$q$, 'check constraint');
select pg_temp.expect_error($q$select public.activate_survey('10000000-0000-0000-0000-000000000003')$q$, 'SURVEY_HAS_NO_QUESTIONS');
select public.activate_survey('10000000-0000-0000-0000-000000000002');
select public.activate_survey('10000000-0000-0000-0000-000000000001');
select pg_temp.assert_true((select status = 'closed' from public.surveys where id = '10000000-0000-0000-0000-000000000002'), 'activation closes previous');
select pg_temp.assert_true((select public_slug is not null and updated_at is not null from public.surveys where id = '10000000-0000-0000-0000-000000000001'), 'slug and timestamp');
select pg_temp.expect_error($q$update public.surveys set status='active',public_slug='test-second' where id='10000000-0000-0000-0000-000000000002'$q$, 'only_one_active_survey');
select pg_temp.expect_error($q$update public.questions set question_text='Changed' where id='20000000-0000-0000-0000-000000000001'$q$, 'SURVEY_STRUCTURE_LOCKED');

reset role;
select set_config('request.jwt.claims', '{}', true);
set local role anon;
select pg_temp.assert_true((select count(*) = 1 from public.surveys), 'anon active surveys only');
select pg_temp.assert_true((select count(*) = 1 from public.questions), 'anon active questions only');
select pg_temp.assert_true((select count(*) = 2 from public.choices), 'anon active choices only');
select pg_temp.expect_error('select * from public.responses', 'permission denied');
select pg_temp.expect_error('select * from public.answers', 'permission denied');
select pg_temp.expect_error($q$insert into public.responses(survey_id,anonymous_token) values ('10000000-0000-0000-0000-000000000001','local-token-00001')$q$, 'permission denied');
select pg_temp.expect_error($q$insert into public.answers(response_id,question_id) values (gen_random_uuid(),gen_random_uuid())$q$, 'permission denied');
select pg_temp.expect_error($q$update public.surveys set title='Hacked'$q$, 'permission denied');
select pg_temp.expect_error($q$select public.activate_survey('10000000-0000-0000-0000-000000000001')$q$, 'permission denied');
select pg_temp.expect_error($q$select public.close_survey('10000000-0000-0000-0000-000000000001')$q$, 'permission denied');
select pg_temp.expect_error($q$select public.submit_survey_response('10000000-0000-0000-0000-000000000001','short','[]')$q$, 'INVALID_ANONYMOUS_TOKEN');
select pg_temp.expect_error($q$select public.submit_survey_response('10000000-0000-0000-0000-000000000001','local-token-00001','{}')$q$, 'INVALID_ANSWERS');
select pg_temp.expect_error($q$select public.submit_survey_response('10000000-0000-0000-0000-000000000001','local-token-00001','[]')$q$, 'MISSING_REQUIRED_ANSWER');
select pg_temp.expect_error($q$select public.submit_survey_response('10000000-0000-0000-0000-000000000001','local-token-00001','[{"question_id":"bad","choice_id":"bad"}]')$q$, 'INVALID_QUESTION');
select pg_temp.expect_error($q$select public.submit_survey_response('10000000-0000-0000-0000-000000000001','local-token-00001','[{"question_id":"20000000-0000-0000-0000-000000000002","choice_id":"30000000-0000-0000-0000-000000000003"}]')$q$, 'INVALID_QUESTION');
select pg_temp.expect_error($q$select public.submit_survey_response('10000000-0000-0000-0000-000000000001','local-token-00001','[{"question_id":"20000000-0000-0000-0000-000000000001","choice_id":"30000000-0000-0000-0000-000000000003"}]')$q$, 'INVALID_CHOICE');
select pg_temp.expect_error($q$select public.submit_survey_response('10000000-0000-0000-0000-000000000001','local-token-00001','[{"question_id":"20000000-0000-0000-0000-000000000001","choice_id":"30000000-0000-0000-0000-000000000001"},{"question_id":"20000000-0000-0000-0000-000000000001","choice_id":"30000000-0000-0000-0000-000000000001"}]')$q$, 'INVALID_QUESTION');
select pg_temp.assert_true((public.submit_survey_response(
  '10000000-0000-0000-0000-000000000001', 'local-token-00001',
  '[{"question_id":"20000000-0000-0000-0000-000000000001","choice_id":"30000000-0000-0000-0000-000000000001"}]'
)->>'success')::boolean, 'valid submission');
select pg_temp.expect_error($q$select public.submit_survey_response('10000000-0000-0000-0000-000000000001','local-token-00001','[{"question_id":"20000000-0000-0000-0000-000000000001","choice_id":"30000000-0000-0000-0000-000000000001"}]')$q$, 'DUPLICATE_RESPONSE');

reset role;
select set_config('request.jwt.claims', '{"sub":"90000000-0000-0000-0000-000000000001","is_anonymous":true}', true);
set local role authenticated;
select pg_temp.assert_true((select count(*) = 0 from public.responses where survey_id='10000000-0000-0000-0000-000000000001'), 'anonymous Auth user cannot read results');
select pg_temp.assert_true((select count(*) = 0 from public.surveys), 'anonymous Auth user has no instructor access');
select pg_temp.expect_error($q$select public.close_survey('10000000-0000-0000-0000-000000000001')$q$, 'AUTHENTICATION_REQUIRED');

reset role;
select set_config('request.jwt.claims', '{"sub":"90000000-0000-0000-0000-000000000001","is_anonymous":false}', true);
set local role authenticated;
select pg_temp.assert_true((select count(*) = 1 from public.responses where survey_id='10000000-0000-0000-0000-000000000001'), 'no partial or duplicate responses');
select pg_temp.assert_true((select count(*) = 1 from public.answers where question_id='20000000-0000-0000-0000-000000000001'), 'no partial or duplicate answers');
-- Instructor result-table CRUD also runs through authenticated grants/RLS.
insert into public.responses(id,survey_id,anonymous_token)
values ('40000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','instructor-test-token-0001');
insert into public.answers(id,response_id,question_id,choice_id)
values ('50000000-0000-0000-0000-000000000002','40000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001');
update public.responses set anonymous_token='instructor-test-token-0002' where id='40000000-0000-0000-0000-000000000002';
update public.answers set choice_id='30000000-0000-0000-0000-000000000002' where id='50000000-0000-0000-0000-000000000002';
select pg_temp.assert_true((select anonymous_token='instructor-test-token-0002' from public.responses where id='40000000-0000-0000-0000-000000000002'), 'instructor response insert/read/update');
select pg_temp.assert_true((select choice_id='30000000-0000-0000-0000-000000000002' from public.answers where id='50000000-0000-0000-0000-000000000002'), 'instructor answer insert/read/update');
delete from public.answers where id='50000000-0000-0000-0000-000000000002';
delete from public.responses where id='40000000-0000-0000-0000-000000000002';
select pg_temp.assert_true(not exists(select 1 from public.answers where id='50000000-0000-0000-0000-000000000002'), 'instructor answer delete');
select pg_temp.assert_true(not exists(select 1 from public.responses where id='40000000-0000-0000-0000-000000000002'), 'instructor response delete');
select public.close_survey('10000000-0000-0000-0000-000000000001');
select pg_temp.expect_error($q$delete from public.choices where id='30000000-0000-0000-0000-000000000001'$q$, 'SURVEY_STRUCTURE_LOCKED');
update public.surveys set status='archived' where id='10000000-0000-0000-0000-000000000001';
select pg_temp.assert_true((select count(*) = 1 from public.responses where survey_id='10000000-0000-0000-0000-000000000001'), 'archive retains data');
select pg_temp.expect_error($q$select public.activate_survey('10000000-0000-0000-0000-000000000001')$q$, 'SURVEY_ARCHIVED');
reset role;
select set_config('request.jwt.claims', '{}', true);
set local role anon;
select pg_temp.assert_true((select count(*) = 0 from public.surveys), 'closed surveys hidden');
select pg_temp.expect_error($q$select public.submit_survey_response('10000000-0000-0000-0000-000000000001','local-token-00002','[]')$q$, 'SURVEY_NOT_ACTIVE');
reset role;
select set_config('request.jwt.claims', '{"sub":"90000000-0000-0000-0000-000000000001","is_anonymous":false}', true);
set local role authenticated;
delete from public.surveys where id='10000000-0000-0000-0000-000000000001';
select pg_temp.assert_true((select count(*) = 0 from public.responses where survey_id='10000000-0000-0000-0000-000000000001'), 'survey delete cascades responses');
select pg_temp.assert_true((select count(*) = 0 from public.answers where question_id='20000000-0000-0000-0000-000000000001'), 'survey delete cascades answers');
select pg_temp.assert_true((select count(*) = 0 from public.questions where survey_id='10000000-0000-0000-0000-000000000001'), 'survey delete cascades questions');
reset role;
rollback;
select 'PASS: Remote Phase 2 database-role verification; all fixture changes rolled back.' as result;
