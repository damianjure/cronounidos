-- Ola 3 · P4: create a weekly series in one transaction. Each meeting goes
-- through create_editor_meeting (same checks, template and defaults); if any
-- fails, none is created.
create function public.create_meeting_series(
  p_org uuid, p_metadata jsonb, p_template uuid, p_dates date[]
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
    created := created || (snapshot ->> 'meetingId')::uuid;
  end loop;
  return created;
end
$$;
revoke all on function public.create_meeting_series(uuid, jsonb, uuid, date[])
  from public, anon, authenticated;
grant execute on function public.create_meeting_series(uuid, jsonb, uuid, date[])
  to authenticated;
