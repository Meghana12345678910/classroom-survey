-- Phase 9: run ENTIRE file once in Supabase SQL Editor as postgres.
-- Adds an instructor-only, read-only aggregation RPC. Existing tables/RLS stay intact.
begin;
create function public.get_survey_results(p_survey_id uuid)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare v_result jsonb;
begin
  if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false')::boolean then
    raise exception using message='AUTHENTICATION_REQUIRED',errcode='42501';
  end if;
  -- All aggregates are computed in one statement/snapshot. No API row-limit
  -- truncation, browser-side downloads of individual answers, or token disclosure.
  with totals as (
    select count(*) as total from public.responses where survey_id=p_survey_id
  ), answer_totals as (
    select a.question_id,count(*) as answered,
      count(*) filter(where c.id is null) as unavailable
    from public.answers a join public.responses r on r.id=a.response_id
    left join public.choices c on c.id=a.choice_id and c.question_id=a.question_id
    where r.survey_id=p_survey_id group by a.question_id
  ), choice_totals as (
    select a.question_id,a.choice_id,count(*) as count
    from public.answers a join public.responses r on r.id=a.response_id
    where r.survey_id=p_survey_id group by a.question_id,a.choice_id
  ), choice_json as (
    select q.id as question_id,coalesce(jsonb_agg(jsonb_build_object(
      'choice_id',c.id,'choice_text',c.choice_text,'count',coalesce(ct.count,0),
      'percentage',case when t.total=0 then 0 else round(100.0*coalesce(ct.count,0)/t.total,1) end
    ) order by c.position,c.id) filter(where c.id is not null),'[]'::jsonb) as choices
    from public.questions q cross join totals t
    left join public.choices c on c.question_id=q.id
    left join choice_totals ct on ct.question_id=q.id and ct.choice_id=c.id
    where q.survey_id=p_survey_id group by q.id,t.total
  ), question_json as (
    select coalesce(jsonb_agg(jsonb_build_object(
      'question_id',q.id,'question_text',q.question_text,
      'response_count',coalesce(at.answered,0),
      'unanswered_count',t.total-coalesce(at.answered,0),
      'unavailable_count',coalesce(at.unavailable,0),'choices',cj.choices
    ) order by q.position,q.id),'[]'::jsonb) as questions
    from public.questions q cross join totals t
    left join answer_totals at on at.question_id=q.id
    join choice_json cj on cj.question_id=q.id
    where q.survey_id=p_survey_id
  )
  select jsonb_build_object('survey_id',s.id,'title',s.title,'status',s.status,
    'response_count',t.total,'questions',qj.questions)
  into v_result from public.surveys s cross join totals t cross join question_json qj
  where s.id=p_survey_id;
  if v_result is null then raise exception using message='SURVEY_NOT_FOUND',errcode='P0001'; end if;
  return v_result;
end;
$$;
revoke all on function public.get_survey_results(uuid) from public,anon,authenticated;
grant execute on function public.get_survey_results(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
select 'PASS: get_survey_results(uuid) installed.' as result
where to_regprocedure('public.get_survey_results(uuid)') is not null;
