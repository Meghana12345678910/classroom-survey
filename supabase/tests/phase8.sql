-- Duplicate-protection verification after 001. Fixtures and helpers roll back.
-- Local disposable PostgreSQL uses tests/local_bootstrap.sql; never run that shim remotely.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
create function pg_temp.assert_ok(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'FAIL: %',label; end if; end; $$;
create function pg_temp.expect_duplicate(query text) returns void language plpgsql as $$
begin
  begin execute query;
  exception when others then if sqlerrm='DUPLICATE_RESPONSE' then return; end if; raise; end;
  raise exception 'Expected DUPLICATE_RESPONSE';
end; $$;
select pg_temp.assert_ok(exists(select 1 from pg_constraint
  where conrelid='public.responses'::regclass and conname='responses_unique_student_per_survey'
  and contype='u' and pg_get_constraintdef(oid)='UNIQUE (survey_id, anonymous_token)'), 'survey/token unique constraint');
select set_config('request.jwt.claim.sub','',true);
select set_config('request.jwt.claims','{"sub":"90000000-0000-0000-0000-000000000001","is_anonymous":false}',true);
set local role authenticated;
insert into public.surveys(id,title) values
('10000000-0000-0000-0000-000000000081','Phase 8 A'),('10000000-0000-0000-0000-000000000082','Phase 8 B');
insert into public.questions(id,survey_id,question_text,question_type,position) values
('20000000-0000-0000-0000-000000000081','10000000-0000-0000-0000-000000000081','Choose','multiple_choice',1),
('20000000-0000-0000-0000-000000000082','10000000-0000-0000-0000-000000000082','Choose','multiple_choice',1);
insert into public.choices(id,question_id,choice_text,position) values
('30000000-0000-0000-0000-000000000081','20000000-0000-0000-0000-000000000081','A',1),
('30000000-0000-0000-0000-000000000083','20000000-0000-0000-0000-000000000081','B',2),
('30000000-0000-0000-0000-000000000082','20000000-0000-0000-0000-000000000082','A',1),
('30000000-0000-0000-0000-000000000084','20000000-0000-0000-0000-000000000082','B',2);
select public.activate_survey('10000000-0000-0000-0000-000000000081');
reset role;
select set_config('request.jwt.claims','{}',true);
set local role anon;
select public.submit_survey_response('10000000-0000-0000-0000-000000000081','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
'[{"question_id":"20000000-0000-0000-0000-000000000081","choice_id":"30000000-0000-0000-0000-000000000081"}]');
select pg_temp.expect_duplicate($q$select public.submit_survey_response('10000000-0000-0000-0000-000000000081','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
'[{"question_id":"20000000-0000-0000-0000-000000000081","choice_id":"30000000-0000-0000-0000-000000000083"}]')$q$);
reset role;
select pg_temp.assert_ok((select count(*)=1 from public.responses where survey_id='10000000-0000-0000-0000-000000000081' and anonymous_token='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'),'token stored once');
select pg_temp.assert_ok((select count(*)=1 from public.answers a join public.responses r on r.id=a.response_id where r.survey_id='10000000-0000-0000-0000-000000000081'),'duplicate creates no extra answers');
select pg_temp.assert_ok((select a.choice_id='30000000-0000-0000-0000-000000000081' from public.answers a join public.responses r on r.id=a.response_id where r.survey_id='10000000-0000-0000-0000-000000000081'),'duplicate does not overwrite original');
select set_config('request.jwt.claims','{"sub":"90000000-0000-0000-0000-000000000001","is_anonymous":false}',true);
set local role authenticated;
select public.activate_survey('10000000-0000-0000-0000-000000000082');
reset role;
select set_config('request.jwt.claims','{}',true);
set local role anon;
select public.submit_survey_response('10000000-0000-0000-0000-000000000082','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
'[{"question_id":"20000000-0000-0000-0000-000000000082","choice_id":"30000000-0000-0000-0000-000000000082"}]');
reset role;
select pg_temp.assert_ok((select count(*)=2 from public.responses where survey_id in ('10000000-0000-0000-0000-000000000081','10000000-0000-0000-0000-000000000082') and anonymous_token='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'),'same token allowed for different surveys');
select set_config('request.jwt.claims','{"sub":"90000000-0000-0000-0000-000000000001","is_anonymous":false}',true);
set local role authenticated;
select public.activate_survey('10000000-0000-0000-0000-000000000081');
reset role;
select set_config('request.jwt.claims','{}',true);
set local role anon;
select pg_temp.expect_duplicate($q$select public.submit_survey_response('10000000-0000-0000-0000-000000000081','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
'[{"question_id":"20000000-0000-0000-0000-000000000081","choice_id":"30000000-0000-0000-0000-000000000081"}]')$q$);
reset role;
rollback;
select 'PASS: stored token, duplicate rejection without extra rows, different-survey reuse, and reactivation; fixtures rolled back.' as result;
