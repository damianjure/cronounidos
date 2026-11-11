-- V2 etapa 4: correcciones de la revisión de seguridad.
-- 1) Borrar una reunión solo desvincula meeting_id (no anula org_id).
alter table private.availability_requests
  drop constraint availability_requests_org_id_meeting_id_fkey;
alter table private.availability_requests
  add constraint availability_requests_org_id_meeting_id_fkey
  foreign key (org_id, meeting_id) references public.meetings(org_id, id)
  on delete set null (meeting_id);

-- 2) La persona consultada no ve datos de una reunión sin publicar.
create or replace function public.list_my_availability_requests()
returns table (
  team_id uuid, team_name text, date date, answer text, auto_absence boolean,
  responded_at timestamptz, meeting_id uuid, meeting_title text, start_local_time time
) language sql stable security definer set search_path = '' as $$
  select r.team_id, t.name, r.date,
    case when ab.absent then 'cannot' else coalesce(r.response, 'pending') end,
    ab.absent, r.responded_at,
    case when m.status = 'published' then m.id end,
    case when m.status = 'published' then m.title end,
    case when m.status = 'published' then m.start_local_time end
  from private.availability_requests r
  join public.teams t on t.id = r.team_id and t.org_id = r.org_id
  left join public.meetings m on m.id = r.meeting_id
  cross join lateral (
    select exists (
      select 1 from public.person_unavailability u
      where u.org_id = r.org_id and u.person_id = r.person_id
        and r.date between u.starts_on and u.ends_on) absent) ab
  where auth.uid() is not null
    and private.my_person(r.org_id, r.person_id)
    and r.date >= current_date
  order by r.date, coalesce(r.resent_at, r.requested_at) desc, t.name
$$;

-- 3) El tablero solo lista a quienes siguen en el equipo.
create or replace function public.team_availability(p_team uuid, p_dates date[] default null)
returns table (
  person_id uuid, name text, date date, answer text, auto_absence boolean,
  assigned boolean, meeting_id uuid
) language plpgsql stable security definer set search_path = '' as $$
declare
  t public.teams;
begin
  select * into t from public.teams where id = p_team;
  if t.id is null or auth.uid() is null
    or not private.can_ask_availability(t.org_id, t.id) then
    raise exception 'Forbidden';
  end if;
  return query
  select r.person_id, concat(pe.first_name, ' ', pe.last_name), r.date,
    case when ab.absent then 'cannot' else coalesce(r.response, 'pending') end,
    ab.absent,
    exists (
      select 1 from public.assignments a
      left join public.meeting_required_positions pos on pos.id = a.position_id
      left join public.meeting_blocks b on b.id = a.block_id
      where a.org_id = r.org_id and a.person_id = r.person_id
        and a.replaced_by_id is null and a.status <> 'unavailable'
        and coalesce(pos.team_id, b.team_id) = r.team_id
        and private.meeting_day(a.meeting_id) = r.date),
    r.meeting_id
  from private.availability_requests r
  join public.people pe on pe.id = r.person_id and pe.org_id = r.org_id
  join public.team_memberships tm
    on tm.org_id = r.org_id and tm.team_id = r.team_id and tm.person_id = r.person_id
  cross join lateral (
    select exists (
      select 1 from public.person_unavailability u
      where u.org_id = r.org_id and u.person_id = r.person_id
        and r.date between u.starts_on and u.ends_on) absent) ab
  where r.team_id = t.id and r.date >= current_date
    and (p_dates is null or r.date = any (p_dates))
  order by r.date, pe.first_name, pe.last_name, r.person_id;
end
$$;
