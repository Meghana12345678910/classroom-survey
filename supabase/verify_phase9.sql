-- Run ENTIRE file as postgres after 004. All fixture changes roll back.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
do $$ begin
  if to_regprocedure('public.get_survey_results(uuid)') is null then
    raise exception 'PHASE_9_RESULTS_NOT_INSTALLED: Run supabase/004_survey_results.sql in this same project first.';
  end if;
end; $$;
create function pg_temp.assert_ok(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'FAIL: %',label; end if; end; $$;
create function pg_temp.expect_error(query text,message text) returns void language plpgsql as $$
begin
  begin execute query;
  exception when others then if position(message in sqlerrm)>0 then return; end if; raise; end;
  raise exception 'Expected error: %',message;
end; $$;
select set_config('request.jwt.claim.sub','',true);
select set_config('request.jwt.claims','{"sub":"90000000-0000-0000-0000-000000000001","is_anonymous":false}',true);
set local role authenticated;
insert into public.surveys(id,title) values
('10000000-0000-0000-0000-000000000091','Phase 9 results fixture'),
('10000000-0000-0000-0000-000000000092','Phase 9 empty fixture');
insert into public.questions(id,survey_id,question_text,question_type,position) values
('20000000-0000-0000-0000-000000000091','10000000-0000-0000-0000-000000000091','MC question','multiple_choice',1),
('20000000-0000-0000-0000-000000000092','10000000-0000-0000-0000-000000000091','TF question','true_false',2),
('20000000-0000-0000-0000-000000000093','10000000-0000-0000-0000-000000000091','No choices','multiple_choice',3);
insert into public.choices(id,question_id,choice_text,position) values
('30000000-0000-0000-0000-000000000091','20000000-0000-0000-0000-000000000091','A',1),
('30000000-0000-0000-0000-000000000092','20000000-0000-0000-0000-000000000091','B',2),
('30000000-0000-0000-0000-000000000093','20000000-0000-0000-0000-000000000092','True',1),
('30000000-0000-0000-0000-000000000094','20000000-0000-0000-0000-000000000092','False',2);
select pg_temp.assert_ok((public.get_survey_results('10000000-0000-0000-0000-000000000091')->>'response_count')::int=0,'zero survey count');
select pg_temp.assert_ok((public.get_survey_results('10000000-0000-0000-0000-000000000091')#>>'{questions,0,choices,0,percentage}')::numeric=0,'zero denominator');
select pg_temp.assert_ok(public.get_survey_results('10000000-0000-0000-0000-000000000092')->'questions'='[]'::jsonb,'empty question list');
insert into public.responses(id,survey_id,anonymous_token) values
('40000000-0000-0000-0000-000000000091','10000000-0000-0000-0000-000000000091','phase9-fixture-token-0001'),
('40000000-0000-0000-0000-000000000092','10000000-0000-0000-0000-000000000091','phase9-fixture-token-0002'),
('40000000-0000-0000-0000-000000000093','10000000-0000-0000-0000-000000000091','phase9-fixture-token-0003');
-- Include a legacy null choice and missing answers to test honest accounting.
insert into public.answers(response_id,question_id,choice_id) values
('40000000-0000-0000-0000-000000000091','20000000-0000-0000-0000-000000000091','30000000-0000-0000-0000-000000000091'),
('40000000-0000-0000-0000-000000000092','20000000-0000-0000-0000-000000000091','30000000-0000-0000-0000-000000000091'),
('40000000-0000-0000-0000-000000000093','20000000-0000-0000-0000-000000000091',null),
('40000000-0000-0000-0000-000000000091','20000000-0000-0000-0000-000000000092','30000000-0000-0000-0000-000000000093'),
('40000000-0000-0000-0000-000000000093','20000000-0000-0000-0000-000000000092','30000000-0000-0000-0000-000000000094');
do $$ declare v jsonb; begin
  v:=public.get_survey_results('10000000-0000-0000-0000-000000000091');
  perform pg_temp.assert_ok((v->>'response_count')::int=3,'total submissions');
  perform pg_temp.assert_ok(v#>>'{questions,0,question_text}'='MC question','question ordering');
  perform pg_temp.assert_ok(v#>>'{questions,0,choices,0,choice_text}'='A','choice ordering');
  perform pg_temp.assert_ok((v#>>'{questions,0,choices,0,count}')::int=2,'choice aggregate');
  perform pg_temp.assert_ok((v#>>'{questions,0,choices,0,percentage}')::numeric=66.7,'percentage rounding');
  perform pg_temp.assert_ok((v#>>'{questions,0,choices,1,count}')::int=0,'zero-count choice retained');
  perform pg_temp.assert_ok((v#>>'{questions,0,unavailable_count}')::int=1,'null choice labeled separately');
  perform pg_temp.assert_ok((v#>>'{questions,1,unanswered_count}')::int=1,'missing answer count');
  perform pg_temp.assert_ok((v#>>'{questions,1,choices,0,percentage}')::numeric=33.3,'percentage denominator includes unanswered');
  perform pg_temp.assert_ok((v#>>'{questions,2,unanswered_count}')::int=3,'all unanswered');
  perform pg_temp.assert_ok(v#>'{questions,2,choices}'='[]'::jsonb,'no choices returns array');
  perform pg_temp.assert_ok(position('anonymous_token' in v::text)=0 and position('response_id' in v::text)=0,'no individual response/token payload');
end; $$;
select pg_temp.expect_error($q$select public.get_survey_results('10000000-0000-0000-0000-000000000099')$q$,'SURVEY_NOT_FOUND');
reset role;
select set_config('request.jwt.claims','{}',true);
set local role anon;
select pg_temp.expect_error($q$select public.get_survey_results('10000000-0000-0000-0000-000000000091')$q$,'permission denied');
reset role;
select set_config('request.jwt.claims','{"sub":"90000000-0000-0000-0000-000000000001","is_anonymous":true}',true);
set local role authenticated;
select pg_temp.expect_error($q$select public.get_survey_results('10000000-0000-0000-0000-000000000091')$q$,'AUTHENTICATION_REQUIRED');
reset role;
select pg_temp.assert_ok(not (select prosecdef from pg_proc where oid='public.get_survey_results(uuid)'::regprocedure),'RPC preserves caller RLS');
rollback;
select 'PASS: Phase 9 instructor results, counts, percentages, unanswered/unavailable choices, and privacy; all fixture changes rolled back.' as result;
