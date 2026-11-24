-- Disponibilidad con función: quien consulta elige, por persona, para qué
-- función pregunta (por defecto la principal) y la persona la ve en su consulta.
-- Additive: a nullable column and new function signatures. Without a stored
-- function the behaviour is the previous one (the person's primary function).

alter table private.availability_requests add column role_id uuid;
alter table private.availability_requests
  add constraint availability_requests_function_fk
  foreign key (org_id, team_id, person_id, role_id)
  references public.team_member_roles(org_id, team_id, person_id, role_id)
  on delete set null (role_id);

create index availability_requests_function_idx
  on private.availability_requests (org_id, team_id, person_id, role_id)
  where role_id is not null;

-- 1) request_availability: p_functions = {"<person id>": "<role id>"}.
drop function public.request_availability(uuid, date[], uuid[]);
create function public.request_availability(
  p_team uuid, p_dates date[], p_people uuid[] default null, p_functions jsonb default null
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
  if p_functions is not null then
    if jsonb_typeof(p_functions) <> 'object' then raise exception 'Invalid function'; end if;
    -- UUIDs compare in lower case everywhere below, so normalize them once.
    p_functions := (select coalesce(jsonb_object_agg(lower(f.key), lower(f.value)), '{}'::jsonb) from jsonb_each_text(p_functions) f);
    -- Every pair must be a function that person really has in this team.
    if exists (
      select 1 from jsonb_each_text(p_functions) f
      where f.key !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        or f.value !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        or not exists (
          select 1 from public.team_member_roles r
          where r.org_id = t.org_id and r.team_id = t.id
            and r.person_id::text = lower(f.key) and r.role_id::text = lower(f.value)
            and r.person_id = any (coalesce(people, '{}')))) then
      raise exception 'Invalid function';
    end if;
  end if;
  with ins as (
    insert into private.availability_requests
      (org_id, team_id, person_id, date, meeting_id, requested_by, role_id)
    select t.org_id, t.id, p.person_id, d,
      (select m.id from public.meetings m
        where m.org_id = t.org_id and private.meeting_day(m.id) = d
          and m.parent_meeting_id is null
          and (m.owner_team_id is null or private.rehearsal_ok(m.id))
        order by m.id limit 1),
      auth.uid(),
      case when p_functions is null then null
        else nullif(p_functions ->> p.person_id::text, '')::uuid end
    from unnest(coalesce(people, '{}')) p(person_id), unnest(dates) d
    on conflict (team_id, person_id, date) do update
      set role_id = excluded.role_id
      where private.availability_requests.response is null
        and excluded.role_id is not null
    returning 1)
  select count(*) into created from ins;
  return created;
end
$$;

-- 2) The habitual-base variant passes the functions through.
drop function public.request_availability_for_base(uuid, uuid, date[], uuid[]);
create function public.request_availability_for_base(
  p_base uuid, p_team uuid, p_dates date[], p_people uuid[] default null, p_functions jsonb default null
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
  created := public.request_availability(p_team, p_dates, p_people, p_functions);
  update private.availability_requests set base_id = p_base
  where team_id = p_team and date = any (p_dates) and base_id is null and meeting_id is null
    and requested_at >= started;
  return created;
end $$;

-- 3) respond_availability: assigns to the function that was asked, or to the
--    primary one when the request carries none.
create or replace function public.respond_availability(p_team uuid, p_date date, p_response text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  req private.availability_requests;
  fn uuid;
  m record;
  pos uuid;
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

  if p_response <> 'can' then return; end if;
  fn := req.role_id;
  if fn is null then
    select f.role_id into fn from public.team_primary_functions f
    where f.org_id = req.org_id and f.team_id = req.team_id and f.person_id = req.person_id;
  end if;
  if fn is null then return; end if;
  if not exists (
    select 1 from public.people pe
    join public.team_memberships tm on tm.person_id = pe.id and tm.org_id = pe.org_id
    where pe.id = req.person_id and pe.org_id = req.org_id and pe.active and tm.team_id = req.team_id) then
    return;
  end if;

  for m in
    select mt.id from public.meetings mt
    where mt.org_id = req.org_id and mt.status not in ('finished', 'cancelled')
      and private.meeting_day(mt.id) = req.date
    order by mt.id
  loop
    perform 1 from public.meetings where id = m.id for update;
    select p.id into pos from public.meeting_required_positions p
    where p.meeting_id = m.id and p.team_id = req.team_id and p.role_id = fn
      and not exists (
        select 1 from public.assignments a where a.position_id = p.id and a.replaced_by_id is null)
    order by p.quantity_index, p.id limit 1;
    if pos is null then continue; end if;
    begin
      insert into public.assignments(org_id, meeting_id, position_id, person_id, team_id, role_id)
      values (req.org_id, m.id, pos, req.person_id, req.team_id, fn);
      if exists (
        select 1 from private.staffing_pairs(m.id) c
        where c.person_id = req.person_id
          and not exists (
            select 1 from private.staffing_exceptions e
            where e.org_id = c.org_id and e.fingerprint = c.fingerprint)) then
        raise exception 'auto-assign conflict' using errcode = 'P0900';
      end if;
      update public.meetings set version = version + 1 where id = m.id;
      exit;
    exception when others then
      null;
    end;
  end loop;
end
$$;

-- 4) What each side reads: the function asked (stored, or the primary one).
drop function public.list_my_availability_requests();
create function public.list_my_availability_requests()
returns table (
  team_id uuid, team_name text, date date, answer text, auto_absence boolean,
  responded_at timestamptz, meeting_id uuid, meeting_title text, start_local_time time,
  role_name text
) language sql stable security definer set search_path = '' as $$
  select r.team_id, t.name, r.date,
    case when ab.absent then 'cannot' else coalesce(r.response, 'pending') end,
    ab.absent, r.responded_at,
    case when m.status = 'published' then m.id end,
    case when m.status = 'published' then m.title end,
    case when m.status = 'published' then m.start_local_time end,
    ro.name
  from private.availability_requests r
  join public.teams t on t.id = r.team_id and t.org_id = r.org_id
  left join public.meetings m on m.id = r.meeting_id
    and m.parent_meeting_id is null
    and (m.owner_team_id is null or private.rehearsal_ok(m.id))
  left join public.team_primary_functions pf
    on pf.org_id = r.org_id and pf.team_id = r.team_id and pf.person_id = r.person_id
  left join public.roles ro on ro.org_id = r.org_id and ro.id = coalesce(r.role_id, pf.role_id)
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

drop function public.team_availability(uuid, date[]);
create function public.team_availability(p_team uuid, p_dates date[] default null)
returns table (
  person_id uuid, name text, date date, answer text, auto_absence boolean,
  assigned boolean, meeting_id uuid, role_name text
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
    r.meeting_id,
    ro.name
  from private.availability_requests r
  join public.people pe on pe.id = r.person_id and pe.org_id = r.org_id
  join public.team_memberships tm
    on tm.org_id = r.org_id and tm.team_id = r.team_id and tm.person_id = r.person_id
  left join public.team_primary_functions pf
    on pf.org_id = r.org_id and pf.team_id = r.team_id and pf.person_id = r.person_id
  left join public.roles ro on ro.org_id = r.org_id and ro.id = coalesce(r.role_id, pf.role_id)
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

-- 5) The people of a team with the functions each one has, for the asking form.
create function public.team_askable_people(p_team uuid)
returns table (
  person_id uuid, name text, role_id uuid, role_name text, is_primary boolean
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
  select pe.id, concat(pe.first_name, ' ', pe.last_name), ro.id, ro.name,
    coalesce(pf.role_id = ro.id, false)
  from public.team_memberships tm
  join public.people pe on pe.id = tm.person_id and pe.org_id = tm.org_id and pe.active
  left join public.team_member_roles mr
    on mr.org_id = tm.org_id and mr.team_id = tm.team_id and mr.person_id = tm.person_id
  left join public.roles ro on ro.org_id = mr.org_id and ro.id = mr.role_id
  left join public.team_primary_functions pf
    on pf.org_id = tm.org_id and pf.team_id = tm.team_id and pf.person_id = tm.person_id
  where tm.team_id = t.id and tm.org_id = t.org_id
  order by pe.first_name, pe.last_name, pe.id, ro.name;
end
$$;

revoke all on function
  public.request_availability(uuid, date[], uuid[], jsonb),
  public.request_availability_for_base(uuid, uuid, date[], uuid[], jsonb),
  public.list_my_availability_requests(),
  public.team_availability(uuid, date[]),
  public.team_askable_people(uuid)
  from public, anon;
grant execute on function
  public.request_availability(uuid, date[], uuid[], jsonb),
  public.request_availability_for_base(uuid, uuid, date[], uuid[], jsonb),
  public.list_my_availability_requests(),
  public.team_availability(uuid, date[]),
  public.team_askable_people(uuid)
  to authenticated;
