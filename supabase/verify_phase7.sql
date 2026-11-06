-- Run ENTIRE file as postgres after 003 (local PostgreSQL or Supabase SQL Editor).
-- Uses database roles and synthetic fixtures. All changes roll back.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
do $$
begin
  if to_regprocedure('public.get_public_survey_status(text)') is null then
    raise exception 'PHASE_7_STATUS_LOOKUP_NOT_INSTALLED: Run supabase/003_public_survey_status.sql in this same project first.';
  end if;
end;
$$;
select set_config('request.jwt.claim.sub','',true);
create function pg_temp.assert_ok(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'FAIL: %',label; end if; end; $$;
create function pg_temp.expect_error(query text,message text) returns void language plpgsql as $$
begin
  begin execute query;
  exception when others then if position(message in sqlerrm)>0 then return; end if; raise; end;
  raise exception 'Expected error: %',message;
end; $$;
select set_config('request.jwt.claims','{"sub":"90000000-0000-0000-0000-000000000001","is_anonymous":false}',true);
set local role authenticated;
insert into public.surveys(id,title,status,public_slug) values
('10000000-0000-0000-0000-000000000007','Phase 7 active fixture','draft','phase7-active-fixture'),
('10000000-0000-0000-0000-000000000008','Phase 7 draft fixture','draft','phase7-draft-fixture'),
('10000000-0000-0000-0000-000000000009','Phase 7 closed fixture','closed','phase7-closed-fixture'),
('10000000-0000-0000-0000-000000000010','Phase 7 archived fixture','archived','phase7-archived-fixture');
insert into public.questions(id,survey_id,question_text,question_type,position) values
('20000000-0000-0000-0000-000000000007','10000000-0000-0000-0000-000000000007','Choose','multiple_choice',1),
('20000000-0000-0000-0000-000000000008','10000000-0000-0000-0000-000000000007','True?','true_false',2);
insert into public.choices(id,question_id,choice_text,position) values
('30000000-0000-0000-0000-000000000007','20000000-0000-0000-0000-000000000007','A',1),
('30000000-0000-0000-0000-000000000008','20000000-0000-0000-0000-000000000007','B',2),
('30000000-0000-0000-0000-000000000009','20000000-0000-0000-0000-000000000008','True',1),
('30000000-0000-0000-0000-000000000010','20000000-0000-0000-0000-000000000008','False',2);
select public.activate_survey('10000000-0000-0000-0000-000000000007');
reset role;
select set_config('request.jwt.claims','{}',true);
set local role anon;
select pg_temp.assert_ok(public.get_public_survey_status('phase7-active-fixture')='active','active status');
select pg_temp.assert_ok(public.get_public_survey_status('phase7-closed-fixture')='closed','closed status');
select pg_temp.assert_ok(public.get_public_survey_status('phase7-archived-fixture')='closed','archived status');
select pg_temp.assert_ok(public.get_public_survey_status('phase7-draft-fixture')='not_found','draft hidden');
select pg_temp.assert_ok(public.get_public_survey_status('phase7-missing-fixture')='not_found','missing hidden');
select pg_temp.assert_ok((select count(*)=1 from public.surveys where public_slug like 'phase7-%-fixture'),'only active content visible');
select pg_temp.assert_ok((select count(*)=2 from public.questions where survey_id='10000000-0000-0000-0000-000000000007'),'question reads');
select pg_temp.assert_ok((select count(*)=4 from public.choices where question_id in ('20000000-0000-0000-0000-000000000007','20000000-0000-0000-0000-000000000008')),'choice reads');
select pg_temp.expect_error('select * from public.responses','permission denied');
select pg_temp.expect_error('select * from public.answers','permission denied');
select pg_temp.assert_ok((public.submit_survey_response('10000000-0000-0000-0000-000000000007','phase7-request-token-0001',
'[{"question_id":"20000000-0000-0000-0000-000000000007","choice_id":"30000000-0000-0000-0000-000000000007"},{"question_id":"20000000-0000-0000-0000-000000000008","choice_id":"30000000-0000-0000-0000-000000000009"}]')->>'success')::boolean,'anonymous atomic submission');
reset role;
select pg_temp.assert_ok((select count(*)=1 from public.responses where survey_id='10000000-0000-0000-0000-000000000007'),'one response recorded');
select pg_temp.assert_ok((select count(*)=2 from public.answers a join public.responses r on r.id=a.response_id where r.survey_id='10000000-0000-0000-0000-000000000007'),'all answers recorded');
select pg_temp.assert_ok((select relrowsecurity from pg_class where oid='public.surveys'::regclass),'survey RLS remains enabled');
select pg_temp.assert_ok(pg_get_function_result('public.get_public_survey_status(text)'::regprocedure)='text','lookup returns status only');
select set_config('request.jwt.claims','{"sub":"90000000-0000-0000-0000-000000000001","is_anonymous":false}',true);
set local role authenticated;
select public.close_survey('10000000-0000-0000-0000-000000000007');
reset role;
select set_config('request.jwt.claims','{}',true);
set local role anon;
select pg_temp.assert_ok(public.get_public_survey_status('phase7-active-fixture')='closed','closure visible');
select pg_temp.assert_ok((select count(*)=0 from public.surveys where public_slug='phase7-active-fixture'),'closed content hidden');
select pg_temp.expect_error($q$select public.submit_survey_response('10000000-0000-0000-0000-000000000007','phase7-request-token-0002','[]')$q$,'SURVEY_NOT_ACTIVE');
reset role;
rollback;
select 'PASS: Remote Phase 7 status lookup, anonymous reads/submission, results privacy, and closure; all fixture changes rolled back.' as result;
