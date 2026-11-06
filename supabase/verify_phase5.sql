-- Run this ENTIRE file in Supabase SQL Editor as postgres after 002. No Auth bootstrap is needed.
-- Fixtures, helper functions, and all data changes roll back.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
select set_config('request.jwt.claim.sub','',true);
create function pg_temp.assert_ok(ok boolean, label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'FAIL: %',label; end if; end; $$;
create function pg_temp.expect_error(query text, message text) returns void language plpgsql as $$
begin
  begin execute query;
  exception when others then if position(message in sqlerrm)>0 then return; end if; raise; end;
  raise exception 'Expected error: %',message;
end; $$;
select set_config('request.jwt.claims','{"sub":"90000000-0000-0000-0000-000000000001","is_anonymous":false}',true);
set local role authenticated;
select public.save_survey_draft('10000000-0000-0000-0000-000000000005',' Editor test ',null,
'[{"id":"20000000-0000-0000-0000-000000000005","question_text":"Question","question_type":"multiple_choice","choices":[{"id":"30000000-0000-0000-0000-000000000005","choice_text":"A"},{"id":"30000000-0000-0000-0000-000000000006","choice_text":"B"}]}]');
select pg_temp.assert_ok((select title='Editor test' and status='draft' from public.surveys where id='10000000-0000-0000-0000-000000000005'),'new draft');
select pg_temp.assert_ok((select count(*)=2 from public.choices where question_id='20000000-0000-0000-0000-000000000005'),'complete choices');
select pg_temp.expect_error($q$select public.save_survey_draft('10000000-0000-0000-0000-000000000005','Overwrite',null,'[]')$q$,'MISSING_QUESTION');
select pg_temp.expect_error($q$select public.save_survey_draft('10000000-0000-0000-0000-000000000005','Overwrite',null,
'[{"id":"20000000-0000-0000-0000-000000000005","question_text":"Q","question_type":"true_false","choices":[{"choice_text":"True"},{"choice_text":"True"}]}]',
(select updated_at from public.surveys where id='10000000-0000-0000-0000-000000000005'))$q$,'INVALID_CHOICES');
select pg_temp.expect_error($q$select public.save_survey_draft('10000000-0000-0000-0000-000000000005','Overwrite',null,
'[{"id":"20000000-0000-0000-0000-000000000005","question_text":"Q","question_type":"multiple_choice","choices":[{"id":"30000000-0000-0000-0000-000000000005","choice_text":"A"},{"id":"30000000-0000-0000-0000-000000000005","choice_text":"B"}]}]',
(select updated_at from public.surveys where id='10000000-0000-0000-0000-000000000005'))$q$,'duplicate key');
select pg_temp.assert_ok((select title='Editor test' from public.surveys where id='10000000-0000-0000-0000-000000000005'),'failed replacement restores metadata');
select pg_temp.assert_ok((select count(*)=2 from public.choices where question_id='20000000-0000-0000-0000-000000000005'),'failed replacement restores choices');
select pg_temp.expect_error($q$select public.save_survey_draft('10000000-0000-0000-0000-000000000005','Stale',null,
'[{"question_text":"Q","question_type":"multiple_choice","choices":[{"choice_text":"A"},{"choice_text":"B"}]}]','2000-01-01')$q$,'SURVEY_CHANGED');

update public.surveys set status='closed' where id='10000000-0000-0000-0000-000000000005';
select public.save_survey_draft('10000000-0000-0000-0000-000000000005','Edited', 'Description',
'[{"id":"20000000-0000-0000-0000-000000000005","question_text":"True?","question_type":"true_false","choices":[{"id":"30000000-0000-0000-0000-000000000006","choice_text":"False"},{"id":"30000000-0000-0000-0000-000000000005","choice_text":"True"}]}]',
(select updated_at from public.surveys where id='10000000-0000-0000-0000-000000000005'));
select pg_temp.assert_ok((select status='draft' and title='Edited' from public.surveys where id='10000000-0000-0000-0000-000000000005'),'closed without responses saves draft');
select pg_temp.assert_ok((select choice_text='False' and position=1 from public.choices where id='30000000-0000-0000-0000-000000000006'),'choice order persisted');
select public.activate_survey('10000000-0000-0000-0000-000000000005');
select pg_temp.expect_error($q$select public.save_survey_draft('10000000-0000-0000-0000-000000000005','No',null,
'[{"question_text":"Q","question_type":"multiple_choice","choices":[{"choice_text":"A"},{"choice_text":"B"}]}]')$q$,'SURVEY_ACTIVE');
update public.surveys set status='archived' where id='10000000-0000-0000-0000-000000000005';
select pg_temp.expect_error($q$select public.save_survey_draft('10000000-0000-0000-0000-000000000005','No',null,
'[{"question_text":"Q","question_type":"multiple_choice","choices":[{"choice_text":"A"},{"choice_text":"B"}]}]')$q$,'SURVEY_ARCHIVED');
update public.surveys set status='closed' where id='10000000-0000-0000-0000-000000000005';
insert into public.responses(survey_id,anonymous_token) values('10000000-0000-0000-0000-000000000005','phase5-test-token-0001');
select pg_temp.expect_error($q$select public.save_survey_draft('10000000-0000-0000-0000-000000000005','No',null,
'[{"question_text":"Q","question_type":"multiple_choice","choices":[{"choice_text":"A"},{"choice_text":"B"}]}]')$q$,'SURVEY_STRUCTURE_LOCKED');
reset role;
set local role anon;
select pg_temp.expect_error($q$select public.save_survey_draft(gen_random_uuid(),'No',null,'[]')$q$,'permission denied');
reset role;
select set_config('request.jwt.claims','{"sub":"90000000-0000-0000-0000-000000000001","is_anonymous":true}',true);
set local role authenticated;
select pg_temp.expect_error($q$select public.save_survey_draft(gen_random_uuid(),'No',null,'[]')$q$,'AUTHENTICATION_REQUIRED');
reset role;
rollback;
select 'PASS: Remote Phase 5 Save Draft verification; all fixture changes rolled back.' as result;
