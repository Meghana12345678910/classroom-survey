-- LOCAL disposable PostgreSQL acceptance regression. All fixtures roll back.
begin;
select set_config('request.jwt.claims','{"sub":"90000000-0000-0000-0000-000000000001","is_anonymous":false}',true);
set local role authenticated;
do $$
declare
  s uuid := gen_random_uuid(); q uuid := gen_random_uuid(); c uuid := gen_random_uuid();
  copy_id uuid := gen_random_uuid(); copy_q uuid := gen_random_uuid(); copy_c uuid := gen_random_uuid();
  old_rows jsonb; copied jsonb;
begin
  perform public.save_survey_draft(s,'Phase14 source','Description',jsonb_build_array(jsonb_build_object(
    'id',q,'question_text','Pick one','question_type','multiple_choice','choices',jsonb_build_array(
      jsonb_build_object('id',c,'choice_text','A'),jsonb_build_object('id',gen_random_uuid(),'choice_text','B')))),null);
  perform public.activate_survey(s);
  set local role anon;
  perform set_config('request.jwt.claims','{}',true);
  perform public.submit_survey_response(s,'phase14-synthetic-token',jsonb_build_array(jsonb_build_object('question_id',q,'choice_id',c)));
  set local role authenticated;
  perform set_config('request.jwt.claims','{"sub":"90000000-0000-0000-0000-000000000001","is_anonymous":false}',true);
  perform public.close_survey(s);
  update public.surveys set status='archived' where id=s;
  old_rows:=public.get_survey_results(s);
  -- Same fresh-identity payload used by the frontend duplication serializer.
  perform public.save_survey_draft(copy_id,'Copy of Phase14 source','Description',jsonb_build_array(jsonb_build_object(
    'id',copy_q,'question_text','Pick one','question_type','multiple_choice','choices',jsonb_build_array(
      jsonb_build_object('id',copy_c,'choice_text','A'),jsonb_build_object('id',gen_random_uuid(),'choice_text','B')))),null);
  copied:=public.get_survey_results(copy_id);
  if copied->>'status'<>'draft' or (copied->>'response_count')::int<>0 then raise exception 'FAIL: copy is not an empty Draft'; end if;
  if public.get_survey_results(s)<>old_rows then raise exception 'FAIL: original results changed'; end if;
  if (select public_slug from public.surveys where id=copy_id) is not null then raise exception 'FAIL: public slug copied'; end if;
  if not exists(select 1 from public.questions where id=copy_q and survey_id=copy_id and question_text='Pick one') then raise exception 'FAIL: question not copied'; end if;
  if not exists(select 1 from public.choices where id=copy_c and question_id=copy_q and choice_text='A') then raise exception 'FAIL: choice not copied'; end if;
  if exists(select 1 from public.responses where survey_id=copy_id) then raise exception 'FAIL: responses copied'; end if;
end; $$;
reset role;
rollback;
select 'PASS: Full save/activate/submit/close/archive/duplicate workflow preserves source data; fixture changes rolled back.' as result;
