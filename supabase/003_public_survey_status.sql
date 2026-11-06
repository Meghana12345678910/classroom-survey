-- Phase 7: run once in Supabase SQL Editor as postgres after 001.
-- Only lifecycle status is disclosed; draft/nonexistent links are indistinguishable.
-- Existing active-only RLS, tables, and submission permissions are unchanged.
begin;
create function public.get_public_survey_status(p_public_slug text)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select case
    when status='active' then 'active'
    when status in ('closed','archived') then 'closed'
    else 'not_found' end
  from public.surveys where public_slug=p_public_slug), 'not_found');
$$;
revoke all on function public.get_public_survey_status(text) from public,anon,authenticated;
grant execute on function public.get_public_survey_status(text) to anon;
notify pgrst,'reload schema';
commit;
select 'PASS: get_public_survey_status(text) installed.' as result
where to_regprocedure('public.get_public_survey_status(text)') is not null;
