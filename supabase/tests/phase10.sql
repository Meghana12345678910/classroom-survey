-- LOCAL disposable PostgreSQL regression test. No schema changes; fixtures roll back.
begin;
select set_config('request.jwt.claims','{"sub":"90000000-0000-0000-0000-000000000001","is_anonymous":false}',true);
set local role authenticated;
do $$
declare
  s uuid := gen_random_uuid(); q uuid := gen_random_uuid();
  c uuid := gen_random_uuid(); r uuid := gen_random_uuid();
  original jsonb; snapshot jsonb; original_rows jsonb;
begin
  insert into public.surveys(id,title) values(s,'Phase 10 historical fixture');
  insert into public.questions(id,survey_id,question_text,question_type,position)
    values(q,s,'Historical question','multiple_choice',0);
  insert into public.choices(id,question_id,choice_text,position) values(c,q,'Selected',0),(gen_random_uuid(),q,'Other',1);
  insert into public.responses(id,survey_id,anonymous_token) values(r,s,'phase10-history-token');
  insert into public.answers(response_id,question_id,choice_id) values(r,q,c);
  original := public.get_survey_results(s) - 'status';
  original_rows := jsonb_build_object('response',(select to_jsonb(x) from public.responses x where id=r),
    'answers',(select jsonb_agg(to_jsonb(x)) from public.answers x where response_id=r));
  perform public.activate_survey(s);
  perform public.close_survey(s);
  snapshot := public.get_survey_results(s);
  if snapshot->>'status' <> 'closed' or snapshot - 'status' <> original then
    raise exception 'FAIL: Closed results changed';
  end if;
  update public.surveys set status='archived' where id=s;
  snapshot := public.get_survey_results(s);
  if snapshot->>'status' <> 'archived' or snapshot - 'status' <> original then
    raise exception 'FAIL: Archived results changed';
  end if;
  if original_rows <> jsonb_build_object('response',(select to_jsonb(x) from public.responses x where id=r),
    'answers',(select jsonb_agg(to_jsonb(x)) from public.answers x where response_id=r)) then
    raise exception 'FAIL: Historical response/answer data changed';
  end if;
end; $$;
reset role;
rollback;
select 'PASS: Closed/Archived aggregates and complete response/answer rows preserved; fixtures rolled back.' as result;
