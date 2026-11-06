-- Phase 5 only. Run this entire file once in Supabase SQL Editor as postgres.
-- Adds one instructor RPC; existing tables, policies, and lifecycle RPCs stay intact.
begin;
create function public.save_survey_draft(
  p_survey_id uuid, p_title text, p_description text, p_questions jsonb,
  p_expected_updated_at timestamptz default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_survey public.surveys;
  v_question jsonb;
  v_choice jsonb;
  v_q_position integer := 0;
  v_c_position integer;
  v_question_id uuid;
  v_choice_id uuid;
begin
  if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false')::boolean then
    raise exception using message='AUTHENTICATION_REQUIRED', errcode='42501';
  end if;
  if p_survey_id is null or p_title is null or length(btrim(p_title))=0 then
    raise exception using message='INVALID_SURVEY', errcode='P0001';
  end if;
  if p_questions is null or jsonb_typeof(p_questions)<>'array' then
    raise exception using message='INVALID_QUESTIONS', errcode='P0001';
  end if;
  if jsonb_array_length(p_questions)=0 then
    raise exception using message='MISSING_QUESTION', errcode='P0001';
  end if;

  select * into v_survey from public.surveys where id=p_survey_id for update;
  if found then
    if v_survey.status='active' then raise exception using message='SURVEY_ACTIVE', errcode='P0001'; end if;
    if v_survey.status='archived' then raise exception using message='SURVEY_ARCHIVED', errcode='P0001'; end if;
    if exists(select 1 from public.responses where survey_id=p_survey_id) then
      raise exception using message='SURVEY_STRUCTURE_LOCKED', errcode='P0001';
    end if;
    if p_expected_updated_at is null or p_expected_updated_at<>v_survey.updated_at then
      raise exception using message='SURVEY_CHANGED', errcode='P0001';
    end if;
  elsif p_expected_updated_at is not null then
    raise exception using message='SURVEY_CHANGED', errcode='P0001';
  end if;

  -- Validate the entire payload before changing existing data. Remaining UUID,
  -- uniqueness and relationship constraints also roll back the whole function.
  for v_question in select value from jsonb_array_elements(p_questions) loop
    if jsonb_typeof(v_question)<>'object' or coalesce(length(btrim(v_question->>'question_text')),0)=0
      or coalesce(v_question->>'question_type','') not in ('multiple_choice','true_false') then
      raise exception using message='INVALID_QUESTION', errcode='P0001';
    end if;
    if jsonb_typeof(v_question->'choices') is distinct from 'array' then
      raise exception using message='INVALID_CHOICES', errcode='P0001';
    end if;
    if jsonb_array_length(v_question->'choices')<2 then
      raise exception using message='INVALID_CHOICES', errcode='P0001';
    end if;
    for v_choice in select value from jsonb_array_elements(v_question->'choices') loop
      if jsonb_typeof(v_choice)<>'object' or coalesce(length(btrim(v_choice->>'choice_text')),0)=0 then
        raise exception using message='INVALID_CHOICE', errcode='P0001';
      end if;
    end loop;
    if v_question->>'question_type'='true_false' and (
      jsonb_array_length(v_question->'choices')<>2 or
      (select count(distinct lower(btrim(value->>'choice_text'))) from jsonb_array_elements(v_question->'choices')
        where lower(btrim(value->>'choice_text')) in ('true','false'))<>2
    ) then raise exception using message='INVALID_CHOICES', errcode='P0001'; end if;
  end loop;

  if v_survey.id is null then
    insert into public.surveys(id,title,description,status)
      values(p_survey_id,btrim(p_title),nullif(btrim(p_description),''),'draft');
  else
    -- No responses exist and the parent row is locked. Replacement cannot damage
    -- historical answers, race activation/submission, or leave a partial save.
    delete from public.questions where survey_id=p_survey_id;
    update public.surveys set title=btrim(p_title),description=nullif(btrim(p_description),''),status='draft'
      where id=p_survey_id;
  end if;
  for v_question in select value from jsonb_array_elements(p_questions) loop
    v_q_position:=v_q_position+1;
    v_question_id:=(v_question->>'id')::uuid;
    insert into public.questions(id,survey_id,question_text,question_type,position)
      values(v_question_id,p_survey_id,btrim(v_question->>'question_text'),v_question->>'question_type',v_q_position);
    v_c_position:=0;
    for v_choice in select value from jsonb_array_elements(v_question->'choices') loop
      v_c_position:=v_c_position+1;
      v_choice_id:=(v_choice->>'id')::uuid;
      insert into public.choices(id,question_id,choice_text,position)
        values(v_choice_id,v_question_id,btrim(v_choice->>'choice_text'),v_c_position);
    end loop;
  end loop;
  select * into v_survey from public.surveys where id=p_survey_id;
  return jsonb_build_object('id',v_survey.id,'status',v_survey.status,'updated_at',v_survey.updated_at);
end;
$$;
revoke all on function public.save_survey_draft(uuid,text,text,jsonb,timestamptz) from public,anon,authenticated;
grant execute on function public.save_survey_draft(uuid,text,text,jsonb,timestamptz) to authenticated;
notify pgrst,'reload schema';
commit;
