-- V2 etapa 4: disponibilidad por fecha y equipo.
-- El Responsable consulta fechas; cada persona responde «puedo» o «no puedo».
-- Una ausencia cargada responde «no puedo» sola. Todo el acceso es por RPC:
-- la tabla no se concede a ningún rol de cliente.

create table private.availability_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  team_id uuid not null,
  person_id uuid not null,
  date date not null,
  response text check (response in ('can', 'cannot')),
  responded_at timestamptz,
  meeting_id uuid,
  requested_by uuid references auth.users(id) on delete set null,
  requested_at timestamptz not null default clock_timestamp(),
  resent_at timestamptz,
  unique (team_id, person_id, date),
  foreign key (org_id, team_id) references public.teams(org_id, id) on delete cascade,
  foreign key (org_id, person_id) references public.people(org_id, id) on delete cascade,
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete set null
);
create index availability_requests_by_person
  on private.availability_requests(org_id, person_id, date);
create index availability_requests_by_team
  on private.availability_requests(org_id, team_id, date);
alter table private.availability_requests enable row level security;
revoke all on private.availability_requests from public, anon, authenticated;

-- Quien consulta o ve el tablero de un equipo: planificación o quien asigna.
create function private.can_ask_availability(p_org uuid, p_team uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.can(p_org, 'plan') or private.can(p_org, 'assign', p_team)
$$;

-- Fecha efectiva de una reunión (igual que el guardia de ausencias).
create function private.meeting_day(p_meeting uuid)
returns date language sql stable security definer set search_path = '' as $$
  select coalesce(r.local_date, m.date)
  from public.meetings m
  left join public.meeting_revisions r
    on r.id = coalesce(m.draft_revision_id, m.published_revision_id)
  where m.id = p_meeting
$$;

create function public.request_availability(
  p_team uuid, p_dates date[], p_people uuid[] default null
) returns integer language plpgsql security definer set search_path = '' as $$
declare
  t public.teams;
  dates date[];
  people uuid[];
  created integer;
begin
  select * into t from public.teams where id = p_team;
  if t.id is null or auth.uid() is null
    or not private.can_ask_availability(t.org_id, t.id) then
    raise exception 'Forbidden';
  end if;
  select coalesce(array_agg(distinct x order by x), '{}') into dates
    from unnest(coalesce(p_dates, '{}')) x;
  if cardinality(dates) = 0 or cardinality(dates) > 31
    or dates[1] < current_date or dates[cardinality(dates)] > current_date + 366
    or exists (select 1 from unnest(coalesce(p_dates, '{}')) x where x is null) then
    raise exception 'Invalid dates';
  end if;
  select array_agg(tm.person_id) into people
  from public.team_memberships tm
  join public.people pe on pe.id = tm.person_id and pe.org_id = tm.org_id
  where tm.org_id = t.org_id and tm.team_id = t.id and pe.active
    and (p_people is null or tm.person_id = any (p_people));
  if p_people is not null and (
    cardinality(coalesce(people, '{}')) <> (
      select count(distinct x) from unnest(p_people) x where x is not null)
    or exists (select 1 from unnest(p_people) x where x is null)) then
    raise exception 'Invalid people';
  end if;
  with ins as (
    insert into private.availability_requests
      (org_id, team_id, person_id, date, meeting_id, requested_by)
    select t.org_id, t.id, p.person_id, d,
      (select m.id from public.meetings m
        where m.org_id = t.org_id and private.meeting_day(m.id) = d
        order by m.id limit 1),
      auth.uid()
    from unnest(coalesce(people, '{}')) p(person_id), unnest(dates) d
    on conflict (team_id, person_id, date) do nothing
    returning 1)
  select count(*) into created from ins;
  return created;
end
$$;

-- Reenvío manual: la consulta vuelve a aparecer arriba de la lista de la
-- persona. No hay recordatorios automáticos.
create function public.resend_availability(p_team uuid, p_date date)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  t public.teams;
  n integer;
begin
  select * into t from public.teams where id = p_team;
  if t.id is null or auth.uid() is null
    or not private.can_ask_availability(t.org_id, t.id) then
    raise exception 'Forbidden';
  end if;
  update private.availability_requests
     set resent_at = clock_timestamp()
   where team_id = t.id and date = p_date and response is null;
  get diagnostics n = row_count;
  return n;
end
$$;

create function public.respond_availability(p_team uuid, p_date date, p_response text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  req private.availability_requests;
begin
  if auth.uid() is null then raise exception 'Forbidden'; end if;
  if p_response is null or p_response not in ('can', 'cannot') then
    raise exception 'Invalid response';
  end if;
  select r.* into req from private.availability_requests r
  where r.team_id = p_team and r.date = p_date
    and private.my_person(r.org_id, r.person_id)
  for update;
  if req.id is null then raise exception 'Not requested'; end if;
  if exists (
    select 1 from public.assignments a
    left join public.meeting_required_positions pos on pos.id = a.position_id
    left join public.meeting_blocks b on b.id = a.block_id
    where a.org_id = req.org_id and a.person_id = req.person_id
      and a.replaced_by_id is null and a.status <> 'unavailable'
      and coalesce(pos.team_id, b.team_id) = req.team_id
      and private.meeting_day(a.meeting_id) = req.date) then
    raise exception 'Already assigned';
  end if;
  update private.availability_requests
     set response = p_response, responded_at = clock_timestamp()
   where id = req.id;
end
$$;

-- Respuesta efectiva: una ausencia gana sobre lo respondido. La nota nunca sale.
create function public.list_my_availability_requests()
returns table (
  team_id uuid, team_name text, date date, answer text, auto_absence boolean,
  responded_at timestamptz, meeting_id uuid, meeting_title text, start_local_time time
) language sql stable security definer set search_path = '' as $$
  select r.team_id, t.name, r.date,
    case when ab.absent then 'cannot' else coalesce(r.response, 'pending') end,
    ab.absent, r.responded_at, r.meeting_id, m.title, m.start_local_time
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

create function public.team_availability(p_team uuid, p_dates date[] default null)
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

-- Al crear una reunión, las consultas de esa fecha se vinculan a ella.
create function private.link_availability_to_meeting()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update private.availability_requests r
     set meeting_id = new.id
   where r.org_id = new.org_id and r.meeting_id is null
     and r.date = coalesce(private.meeting_day(new.id), new.date);
  return null;
end
$$;
create trigger link_availability_to_meeting
  after insert on public.meetings
  for each row execute function private.link_availability_to_meeting();

-- Quien ya dijo «puedo» (sin ausencia cargada) entra confirmado: no confirma
-- otra vez. La convocatoria sigue saliendo al publicar.
create function private.confirm_if_available()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  team uuid;
  day date;
begin
  if new.status <> 'pending' then return new; end if;
  select coalesce(
    (select p.team_id from public.meeting_required_positions p where p.id = new.position_id),
    (select b.team_id from public.meeting_blocks b where b.id = new.block_id))
  into team;
  day := private.meeting_day(new.meeting_id);
  if team is not null and day is not null and exists (
    select 1 from private.availability_requests r
    where r.team_id = team and r.person_id = new.person_id and r.date = day
      and r.response = 'can')
    and not exists (
      select 1 from public.person_unavailability u
      where u.org_id = new.org_id and u.person_id = new.person_id
        and day between u.starts_on and u.ends_on) then
    new.status := 'confirmed';
    new.responded_at := clock_timestamp();
  end if;
  return new;
end
$$;
create trigger confirm_if_available
  before insert on public.assignments
  for each row execute function private.confirm_if_available();

revoke all on function private.can_ask_availability(uuid, uuid),
  private.meeting_day(uuid), private.link_availability_to_meeting(),
  private.confirm_if_available(),
  public.request_availability(uuid, date[], uuid[]),
  public.resend_availability(uuid, date),
  public.respond_availability(uuid, date, text),
  public.list_my_availability_requests(),
  public.team_availability(uuid, date[])
  from public, anon, authenticated;
grant execute on function public.request_availability(uuid, date[], uuid[]),
  public.resend_availability(uuid, date),
  public.respond_availability(uuid, date, text),
  public.list_my_availability_requests(),
  public.team_availability(uuid, date[])
  to authenticated;
