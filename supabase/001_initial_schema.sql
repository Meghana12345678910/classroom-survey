-- Phase 2: run this entire file ONCE in the Supabase SQL Editor as postgres.
-- Intended for a new project. No DROP or IF NOT EXISTS: existing objects fail
-- safely rather than silently accepting a different schema. All changes are atomic.
-- Single-instructor model: disable public signup and anonymous Auth sign-in.
begin;

create table public.surveys (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) > 0),
  description text,
  status text not null default 'draft'
    check (status in ('draft', 'active', 'closed', 'archived')),
  public_slug text unique check (public_slug is null or length(btrim(public_slug)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'active' or public_slug is not null)
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys(id) on delete cascade,
  question_text text not null check (length(btrim(question_text)) > 0),
  question_type text not null check (question_type in ('multiple_choice', 'true_false')),
  position integer not null check (position >= 0),
  created_at timestamptz not null default now(),
  unique (survey_id, position) deferrable initially deferred
);

create table public.choices (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  choice_text text not null check (length(btrim(choice_text)) > 0),
  position integer not null check (position >= 0),
  created_at timestamptz not null default now(),
  unique (question_id, position) deferrable initially deferred
);

create table public.responses (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys(id) on delete cascade,
  anonymous_token text not null
    check (length(anonymous_token) between 16 and 128 and anonymous_token = btrim(anonymous_token)),
  submitted_at timestamptz not null default now(),
  constraint responses_unique_student_per_survey unique (survey_id, anonymous_token)
);

create table public.answers (
  id uuid primary key default gen_random_uuid(),
  response_id uuid not null references public.responses(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  choice_id uuid references public.choices(id) on delete set null,
  text_answer text,
  created_at timestamptz not null default now(),
  unique (response_id, question_id)
);

create index surveys_status_idx on public.surveys(status);
create unique index only_one_active_survey on public.surveys(status) where status = 'active';
create index questions_survey_id_idx on public.questions(survey_id);
create index choices_question_id_idx on public.choices(question_id);
create index responses_survey_id_idx on public.responses(survey_id);
create index responses_submitted_at_idx on public.responses(submitted_at);
create index answers_response_id_idx on public.answers(response_id);
create index answers_question_id_idx on public.answers(question_id);
create index answers_choice_id_idx on public.answers(choice_id);

create function public.update_updated_at_column()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger surveys_updated_at before update on public.surveys
for each row execute function public.update_updated_at_column();

-- Freeze question structure while active or after responses exist. A survey
-- deletion still cascades because the parent is already absent in its triggers.
create function public.guard_survey_structure()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_survey_id uuid;
  v_question_id uuid;
  v_status text;
begin
  if tg_table_name = 'questions' then
    if tg_op = 'UPDATE' and new.survey_id <> old.survey_id then
      raise exception using message = 'CANNOT_MOVE_QUESTION', errcode = 'P0001';
    end if;
    if tg_op = 'DELETE' then v_survey_id := old.survey_id;
    else v_survey_id := new.survey_id;
    end if;
  else
    if tg_op = 'UPDATE' and new.question_id <> old.question_id then
      raise exception using message = 'CANNOT_MOVE_CHOICE', errcode = 'P0001';
    end if;
    if tg_op = 'DELETE' then v_question_id := old.question_id;
    else v_question_id := new.question_id;
    end if;
    select survey_id into v_survey_id from public.questions where id = v_question_id;
  end if;

  select status into v_status from public.surveys where id = v_survey_id for update;
  if found and (v_status = 'active' or exists (
    select 1 from public.responses where survey_id = v_survey_id
  )) then
    raise exception using message = 'SURVEY_STRUCTURE_LOCKED', errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
create trigger questions_guard before insert or update or delete on public.questions
for each row execute function public.guard_survey_structure();
create trigger choices_guard before insert or update or delete on public.choices
for each row execute function public.guard_survey_structure();

-- Also protect relationship integrity for instructor table writes.
create function public.validate_answer_relationships()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1 from public.responses r join public.questions q on q.survey_id = r.survey_id
    where r.id = new.response_id and q.id = new.question_id
  ) then
    raise exception using message = 'INVALID_QUESTION', errcode = 'P0001';
  end if;
  if new.choice_id is not null and not exists (
    select 1 from public.choices where id = new.choice_id and question_id = new.question_id
  ) then
    raise exception using message = 'INVALID_CHOICE', errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger answers_validate before insert or update on public.answers
for each row execute function public.validate_answer_relationships();

alter table public.surveys enable row level security;
alter table public.questions enable row level security;
alter table public.choices enable row level security;
alter table public.responses enable row level security;
alter table public.answers enable row level security;

-- Explicit grants override permissive defaults on some Supabase projects.
revoke all on public.surveys, public.questions, public.choices, public.responses, public.answers
from public, anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.surveys, public.questions, public.choices to anon;
grant select, insert, update, delete on public.surveys, public.questions, public.choices,
  public.responses, public.answers to authenticated;

create policy students_read_active_surveys on public.surveys for select to anon
using (status = 'active');
create policy students_read_active_questions on public.questions for select to anon
using (exists (select 1 from public.surveys s where s.id = survey_id and s.status = 'active'));
create policy students_read_active_choices on public.choices for select to anon
using (exists (
  select 1 from public.questions q join public.surveys s on s.id = q.survey_id
  where q.id = question_id and s.status = 'active'
));

-- Any permanent authenticated account is an instructor in this single-user MVP.
-- Anonymous Auth users are deliberately denied instructor access.
create policy instructors_manage_surveys on public.surveys for all to authenticated
using ((select auth.uid()) is not null and not coalesce((select auth.jwt())->>'is_anonymous', 'false')::boolean)
with check ((select auth.uid()) is not null and not coalesce((select auth.jwt())->>'is_anonymous', 'false')::boolean);
create policy instructors_manage_questions on public.questions for all to authenticated
using ((select auth.uid()) is not null and not coalesce((select auth.jwt())->>'is_anonymous', 'false')::boolean)
with check ((select auth.uid()) is not null and not coalesce((select auth.jwt())->>'is_anonymous', 'false')::boolean);
create policy instructors_manage_choices on public.choices for all to authenticated
using ((select auth.uid()) is not null and not coalesce((select auth.jwt())->>'is_anonymous', 'false')::boolean)
with check ((select auth.uid()) is not null and not coalesce((select auth.jwt())->>'is_anonymous', 'false')::boolean);
create policy instructors_manage_responses on public.responses for all to authenticated
using ((select auth.uid()) is not null and not coalesce((select auth.jwt())->>'is_anonymous', 'false')::boolean)
with check ((select auth.uid()) is not null and not coalesce((select auth.jwt())->>'is_anonymous', 'false')::boolean);
create policy instructors_manage_answers on public.answers for all to authenticated
using ((select auth.uid()) is not null and not coalesce((select auth.jwt())->>'is_anonymous', 'false')::boolean)
with check ((select auth.uid()) is not null and not coalesce((select auth.jwt())->>'is_anonymous', 'false')::boolean);

create function public.activate_survey(p_survey_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_survey public.surveys;
begin
  if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous', 'false')::boolean then
    raise exception using message = 'AUTHENTICATION_REQUIRED', errcode = '42501';
  end if;
  -- Serialize competing lifecycle RPCs before taking survey row locks.
  perform pg_catalog.pg_advisory_xact_lock(72631001);
  select * into v_survey from public.surveys where id = p_survey_id for update;
  if not found then raise exception using message = 'SURVEY_NOT_FOUND', errcode = 'P0001'; end if;
  if v_survey.status = 'archived' then
    raise exception using message = 'SURVEY_ARCHIVED', errcode = 'P0001';
  end if;
  if not exists (select 1 from public.questions where survey_id = p_survey_id) then
    raise exception using message = 'SURVEY_HAS_NO_QUESTIONS', errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.questions q where q.survey_id = p_survey_id and (
      (select count(*) from public.choices c where c.question_id = q.id) < 2
      or (q.question_type = 'true_false' and (
        (select count(*) from public.choices c where c.question_id = q.id) <> 2
        or (select count(distinct lower(btrim(c.choice_text))) from public.choices c
            where c.question_id = q.id and lower(btrim(c.choice_text)) in ('true', 'false')) <> 2
      ))
    )
  ) then raise exception using message = 'INVALID_SURVEY_CHOICES', errcode = 'P0001'; end if;

  update public.surveys set status = 'closed' where status = 'active' and id <> p_survey_id;
  update public.surveys
    set status = 'active', public_slug = coalesce(public_slug, gen_random_uuid()::text)
    where id = p_survey_id returning * into v_survey;
  return jsonb_build_object('id', v_survey.id, 'status', v_survey.status, 'public_slug', v_survey.public_slug);
end;
$$;

create function public.close_survey(p_survey_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_survey public.surveys;
begin
  if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous', 'false')::boolean then
    raise exception using message = 'AUTHENTICATION_REQUIRED', errcode = '42501';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(72631001);
  select * into v_survey from public.surveys where id = p_survey_id for update;
  if not found then raise exception using message = 'SURVEY_NOT_FOUND', errcode = 'P0001'; end if;
  if v_survey.status not in ('active', 'closed') then
    raise exception using message = 'SURVEY_NOT_ACTIVE', errcode = 'P0001';
  end if;
  update public.surveys set status = 'closed' where id = p_survey_id;
  return jsonb_build_object('id', p_survey_id, 'status', 'closed');
end;
$$;

create function public.submit_survey_response(
  p_survey_id uuid, p_anonymous_token text, p_answers jsonb
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_status text;
  v_answer jsonb;
  v_question_id uuid;
  v_choice_id uuid;
  v_seen uuid[] := array[]::uuid[];
  v_response_id uuid;
  v_constraint text;
begin
  -- SHARE permits parallel students, but blocks status changes until commit.
  select status into v_status from public.surveys where id = p_survey_id for share;
  if not found or v_status <> 'active' then
    raise exception using message = 'SURVEY_NOT_ACTIVE', errcode = 'P0001';
  end if;
  if p_anonymous_token is null or length(p_anonymous_token) not between 16 and 128
    or p_anonymous_token <> btrim(p_anonymous_token) then
    raise exception using message = 'INVALID_ANONYMOUS_TOKEN', errcode = 'P0001';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'array' then
    raise exception using message = 'INVALID_ANSWERS', errcode = 'P0001';
  end if;
  if jsonb_array_length(p_answers) > (select count(*) from public.questions where survey_id = p_survey_id) then
    raise exception using message = 'INVALID_QUESTION', errcode = 'P0001';
  end if;

  for v_answer in select value from jsonb_array_elements(p_answers) loop
    if jsonb_typeof(v_answer) <> 'object' then
      raise exception using message = 'INVALID_ANSWERS', errcode = 'P0001';
    end if;
    begin
      v_question_id := (v_answer->>'question_id')::uuid;
    exception when invalid_text_representation then
      raise exception using message = 'INVALID_QUESTION', errcode = 'P0001';
    end;
    if v_question_id is null or v_question_id = any(v_seen) or not exists (
      select 1 from public.questions where id = v_question_id and survey_id = p_survey_id
    ) then raise exception using message = 'INVALID_QUESTION', errcode = 'P0001'; end if;
    v_seen := array_append(v_seen, v_question_id);
    begin
      v_choice_id := (v_answer->>'choice_id')::uuid;
    exception when invalid_text_representation then
      raise exception using message = 'INVALID_CHOICE', errcode = 'P0001';
    end;
    if v_choice_id is null or not exists (
      select 1 from public.choices where id = v_choice_id and question_id = v_question_id
    ) then raise exception using message = 'INVALID_CHOICE', errcode = 'P0001'; end if;
  end loop;
  if cardinality(v_seen) = 0 or cardinality(v_seen) <> (
    select count(*) from public.questions where survey_id = p_survey_id
  ) then raise exception using message = 'MISSING_REQUIRED_ANSWER', errcode = 'P0001'; end if;

  insert into public.responses(survey_id, anonymous_token)
    values (p_survey_id, p_anonymous_token) returning id into v_response_id;
  insert into public.answers(response_id, question_id, choice_id)
    select v_response_id, (a->>'question_id')::uuid, (a->>'choice_id')::uuid
    from jsonb_array_elements(p_answers) a;
  return jsonb_build_object('success', true, 'response_id', v_response_id);
exception when unique_violation then
  get stacked diagnostics v_constraint = constraint_name;
  if v_constraint = 'responses_unique_student_per_survey' then
    raise exception using message = 'DUPLICATE_RESPONSE', errcode = 'P0001';
  end if;
  raise exception using message = 'SUBMISSION_FAILED', errcode = 'P0001';
end;
$$;

-- Do not inherit default function execution permissions, including Supabase defaults.
revoke all on function public.update_updated_at_column() from public, anon, authenticated;
revoke all on function public.guard_survey_structure() from public, anon, authenticated;
revoke all on function public.validate_answer_relationships() from public, anon, authenticated;
revoke all on function public.activate_survey(uuid) from public, anon, authenticated;
revoke all on function public.close_survey(uuid) from public, anon, authenticated;
revoke all on function public.submit_survey_response(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.activate_survey(uuid), public.close_survey(uuid) to authenticated;
grant execute on function public.submit_survey_response(uuid, text, jsonb) to anon;

notify pgrst, 'reload schema';
commit;
