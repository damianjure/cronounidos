-- The person who sends an availability question is not asked it, and the
-- leader's board says which people have an account (those without one cannot
-- answer for themselves). Additive: request_availability keeps its signature,
-- every check and its security settings, and only skips the caller's own
-- person; request_availability_for_base and request_availability_from_formation
-- call it, so they inherit the exclusion. team_availability gains one column.
-- Reversa: restore the bodies from 20261214090000_availability_function.sql.

create or replace function public.request_availability(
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
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  select coalesce(array_agg(distinct x order by x), '{}') into dates
    from unnest(coalesce(p_dates, '{}')) x;
  if cardinality(dates) = 0 or cardinality(dates) > 31
    or dates[1] < current_date or dates[cardinality(dates)] > current_date + 366
    or exists (select 1 from unnest(coalesce(p_dates, '{}')) x where x is null) then
    raise exception 'Invalid dates' using errcode = 'CU107';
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
    -- Whoever sends the question is not asked it.
    where not private.my_person(t.org_id, p.person_id)
    on conflict (team_id, person_id, date) do update
      set role_id = excluded.role_id
      where private.availability_requests.response is null
        and excluded.role_id is not null
    returning 1)
  select count(*) into created from ins;
  return created;
end
$$;

drop function public.team_availability(uuid, date[]);
create function public.team_availability(p_team uuid, p_dates date[] default null)
returns table (
  person_id uuid, name text, date date, answer text, auto_absence boolean,
  assigned boolean, meeting_id uuid, role_name text, has_account boolean
) language plpgsql stable security definer set search_path = '' as $$
declare
  t public.teams;
begin
  select * into t from public.teams where id = p_team;
  if t.id is null or auth.uid() is null
    or not private.can_ask_availability(t.org_id, t.id) then
    raise exception 'Forbidden' using errcode = '42501';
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
    ro.name,
    exists (
      select 1 from public.profiles pr
      where pr.org_id = r.org_id and pr.person_id = r.person_id)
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

revoke all on function public.team_availability(uuid, date[]) from public, anon;
grant execute on function public.team_availability(uuid, date[]) to authenticated;
