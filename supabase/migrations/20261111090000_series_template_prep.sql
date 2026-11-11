-- V2 etapa 1 (S5): a weekly series copies the template's area preparation to
-- every date, exactly like an individual creation (area tasks always;
-- indications unless «Empezar vacías»). All or nothing, as before.
-- The effective definition is the one from 20261022160000_meeting_series.sql
-- (no later migration redefines it). The signature gains p_copy_indications
-- (default true), so the old four-argument function is replaced, not
-- overloaded: four-argument calls keep resolving to the new one.
drop function public.create_meeting_series(uuid, jsonb, uuid, date[]);
create function public.create_meeting_series(
  p_org uuid, p_metadata jsonb, p_template uuid, p_dates date[],
  p_copy_indications boolean default true
) returns uuid[] language plpgsql security definer set search_path = '' as $$
declare
  day date;
  created uuid[] := '{}';
  snapshot jsonb;
begin
  if not private.editor_allowed(p_org) then raise exception 'Forbidden'; end if;
  if p_dates is null or cardinality(p_dates) not between 2 and 12
    or exists (select 1 from unnest(p_dates) d where d is null)
    or (select count(distinct d) from unnest(p_dates) d) <> cardinality(p_dates) then
    raise exception 'Invalid series';
  end if;
  for day in select d from unnest(p_dates) d order by d loop
    snapshot := public.create_editor_meeting(
      p_org, jsonb_set(p_metadata, '{date}', to_jsonb(day::text)), p_template);
    if p_template is not null then
      perform public.copy_template_area_prep(
        (snapshot ->> 'meetingId')::uuid, p_template, p_copy_indications);
    end if;
    created := created || (snapshot ->> 'meetingId')::uuid;
  end loop;
  return created;
end
$$;
revoke all on function public.create_meeting_series(uuid, jsonb, uuid, date[], boolean)
  from public, anon, authenticated;
grant execute on function public.create_meeting_series(uuid, jsonb, uuid, date[], boolean)
  to authenticated;
