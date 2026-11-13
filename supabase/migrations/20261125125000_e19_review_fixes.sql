-- E19 review fixes (rls-reviewer on T3–T6).
-- 1. request_availability_for_base: the team must belong to the base's
--    organization (the permission to ask is checked in the team's org).
--    Effective definition: 20261125110000.
create or replace function public.request_availability_for_base(
  p_base uuid, p_team uuid, p_dates date[], p_people uuid[] default null
) returns integer language plpgsql security definer set search_path = '' as $$
declare b public.meeting_bases; started timestamptz := clock_timestamp(); created integer;
begin
  select * into b from public.meeting_bases where id = p_base;
  if b.id is null or auth.uid() is null or not private.can_see_base(b.org_id, b.team_id) then raise exception 'Forbidden'; end if;
  if not exists(select 1 from public.teams t where t.id = p_team and t.org_id = b.org_id) then raise exception 'Forbidden'; end if;
  if b.team_id is not null and b.team_id <> p_team then raise exception 'Forbidden'; end if;
  if b.archived_at is not null then raise exception 'Invalid base'; end if;
  if p_dates is null or exists(select 1 from unnest(p_dates) d where d is null or extract(dow from d)::smallint <> all (b.weekdays)) then
    raise exception 'Invalid dates';
  end if;
  created := public.request_availability(p_team, p_dates, p_people);
  update private.availability_requests set base_id = p_base
  where team_id = p_team and date = any (p_dates) and base_id is null and meeting_id is null
    and requested_at >= started;
  return created;
end $$;

-- 2. create_meeting_from_base: a missing date is refused before taking the lock.
--    Effective definition: 20261125120000.
create or replace function public.create_meeting_from_base(
  p_org uuid, p_base uuid, p_metadata jsonb, p_template uuid default null, p_force boolean default false
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare b public.meeting_bases; day date; existing uuid; snapshot jsonb; mid uuid; n integer;
begin
  if auth.uid() is null or not private.editor_allowed(p_org) then raise exception 'Forbidden'; end if;
  select * into b from public.meeting_bases where id = p_base and org_id = p_org;
  if b.id is null or b.archived_at is not null then raise exception 'Invalid base'; end if;
  if not private.can_see_base(b.org_id, b.team_id) then raise exception 'Forbidden'; end if;
  day := (p_metadata ->> 'date')::date;
  if day is null then raise exception 'Invalid date'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_base::text || day::text, 0));
  select m.id into existing from public.meetings m
  where m.base_id = p_base and m.date = day and m.status <> 'cancelled'
  order by exists(select 1 from private.availability_requests r where r.meeting_id = m.id and r.base_id = p_base) desc, m.id limit 1;
  if existing is not null and not p_force then
    return jsonb_build_object('duplicate', true, 'meetingId', existing);
  end if;
  snapshot := public.create_editor_meeting(p_org, p_metadata, p_template);
  mid := (snapshot ->> 'meetingId')::uuid;
  update public.meetings set base_id = p_base where id = mid;
  if existing is null then
    update private.availability_requests set meeting_id = mid
    where base_id = p_base and date = day and meeting_id is null;
    get diagnostics n = row_count;
  else
    n := 0;
  end if;
  return snapshot || jsonb_build_object('duplicate', false, 'linked', n,
    'outsidePattern', extract(dow from day)::smallint <> all (b.weekdays));
end $$;

-- 3. Proposed tasks move with the meeting too. Effective definition: 20261125100000.
create or replace function private.shift_task_deadlines() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.date is distinct from old.date then
    delete from private.area_task_reminders r using public.area_tasks t
    where r.task_id = t.id and t.meeting_id = new.id and t.due_date is not null
      and t.status in ('active', 'proposed') and not t.done;
    update public.area_tasks
    set due_date = due_date + (new.date - old.date), updated_at = now()
    where meeting_id = new.id and due_date is not null and status in ('active', 'proposed') and not done;
  end if;
  return new;
end $$;

-- 4. Block templates: bounded size.
alter table public.block_templates add constraint block_templates_size check (pg_column_size(definition_json) < 100000);
