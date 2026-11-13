-- E18 T9/T10 · revisión de acceso: ambas lecturas respetan la audiencia de la
-- reunión (los ensayos de equipo y sus borradores no se filtran a quien solo
-- planifica) y reintentar el vínculo se limita a los equipos de quien lo pide.
create or replace function public.meeting_time_overlaps(p_org uuid, p_date date, p_start time)
returns table (id uuid, title text, starts_at time, ends_at time, kind text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_member(p_org) or not private.can(p_org, 'plan') then
    raise exception 'Forbidden';
  end if;
  return query
  select m.id, m.title, m.start_local_time, m.start_local_time + make_interval(secs => d.secs),
    case when m.start_local_time = p_start then 'identical' else 'partial' end
  from public.meetings m
  cross join lateral (
    select coalesce(sum(b.duration_seconds), 0)::int secs
    from public.meeting_blocks b
    where b.revision_id = coalesce(m.draft_revision_id, m.published_revision_id)) d
  where m.org_id = p_org and m.date = p_date and m.status <> 'cancelled'
    and (m.owner_team_id is null or private.rehearsal_ok(m.id))
    and (m.start_local_time = p_start
      or (d.secs > 0 and p_start > m.start_local_time
          and p_start < m.start_local_time + make_interval(secs => d.secs)))
  order by m.start_local_time, m.id;
end $$;

-- Planificación ve todo el día; quien solo asigna ve y recupera lo de sus equipos.
create or replace function public.availability_link_status(p_meeting uuid)
returns table (pending integer)
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; planner boolean;
begin
  select * into m from public.meetings where id = p_meeting;
  if auth.uid() is null or m.id is null or not private.can_recover_availability(m.org_id)
     or not private.rehearsal_ok(m.id) then
    raise exception 'Forbidden';
  end if;
  planner := coalesce(private.can(m.org_id, 'plan'), false);
  return query
  select count(*)::int from private.availability_requests r
  where r.org_id = m.org_id and r.meeting_id is null
    and r.date = coalesce(private.meeting_day(m.id), m.date)
    and (planner or private.can_staff_team(r.org_id, r.team_id));
end $$;

create or replace function public.retry_availability_link(p_meeting uuid)
returns table (linked integer, pending integer)
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; n integer; left_over integer; planner boolean;
begin
  select * into m from public.meetings where id = p_meeting for update;
  if auth.uid() is null or m.id is null or not private.can_recover_availability(m.org_id)
     or not private.rehearsal_ok(m.id) then
    raise exception 'Forbidden';
  end if;
  if m.status in ('finished', 'cancelled') then raise exception 'Meeting closed'; end if;
  planner := coalesce(private.can(m.org_id, 'plan'), false);
  update private.availability_requests r set meeting_id = m.id
   where r.org_id = m.org_id and r.meeting_id is null
     and r.date = coalesce(private.meeting_day(m.id), m.date)
     and (planner or private.can_staff_team(r.org_id, r.team_id));
  get diagnostics n = row_count;
  select count(*)::int into left_over from private.availability_requests r
   where r.org_id = m.org_id and r.meeting_id is null
     and r.date = coalesce(private.meeting_day(m.id), m.date)
     and (planner or private.can_staff_team(r.org_id, r.team_id));
  return query select n, left_over;
end $$;
