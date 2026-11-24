-- Días que puedo: a person marks, on their own, the days they can serve.
-- A day without a mark is «sin informar», never «no puede». An absence loaded
-- for that day still wins, so the leaders' view leaves those days out.
-- Additive: one private table and four functions; nothing existing changes.

create table private.person_offered_days (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  person_id uuid not null,
  day date not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  unique (org_id, person_id, day),
  foreign key (org_id, person_id) references public.people(org_id, id) on delete cascade
);
alter table private.person_offered_days enable row level security;
revoke all on private.person_offered_days from public, anon, authenticated;

-- The person themself, planning, or a leader of one of their teams (the same
-- rule as the days they cannot serve). Returns how many days were new.
create function public.offer_days(p_person uuid, p_days date[])
returns integer language plpgsql security definer set search_path = '' as $$
declare
  person public.people;
  days date[];
  created integer;
begin
  select * into person from public.people where id = p_person;
  if person.id is null or auth.uid() is null
    or not private.can_manage_person(person.org_id, person.id) then
    raise exception 'Forbidden';
  end if;
  if p_days is null or exists (select 1 from unnest(p_days) d where d is null) then
    raise exception 'Invalid dates';
  end if;
  select coalesce(array_agg(distinct d order by d), '{}') into days from unnest(p_days) d;
  if cardinality(days) = 0 or cardinality(days) > 31
    or days[1] < current_date or days[cardinality(days)] > current_date + 366 then
    raise exception 'Invalid dates';
  end if;
  with ins as (
    insert into private.person_offered_days (org_id, person_id, day, created_by)
    select person.org_id, person.id, d, auth.uid() from unnest(days) d
    on conflict (org_id, person_id, day) do nothing
    returning 1)
  select count(*) into created from ins;
  return created;
end
$$;

create function public.remove_offered_day(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  row private.person_offered_days;
begin
  select * into row from private.person_offered_days where id = p_id;
  if row.id is null or auth.uid() is null
    or not private.can_manage_person(row.org_id, row.person_id) then
    raise exception 'Forbidden';
  end if;
  delete from private.person_offered_days where id = p_id;
end
$$;

-- The days a person offered (today onwards), for whoever may manage them.
create function public.list_offered_days(p_person uuid)
returns table (id uuid, person_id uuid, day date)
language sql stable security definer set search_path = '' as $$
  select o.id, o.person_id, o.day
  from private.person_offered_days o
  where auth.uid() is not null and o.person_id = p_person
    and o.day >= current_date
    and private.can_manage_person(o.org_id, o.person_id)
  order by o.day, o.id
$$;

-- What a team's leaders see: members who offered a day, with the function they
-- would be asked for (the primary one) and whether they are already assigned
-- in the team that day. Days with an absence loaded are left out.
create function public.team_offered_days(p_team uuid)
returns table (
  person_id uuid, name text, day date, role_name text, assigned boolean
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
  select o.person_id, concat(pe.first_name, ' ', pe.last_name), o.day, ro.name,
    exists (
      select 1 from public.assignments a
      left join public.meeting_required_positions pos on pos.id = a.position_id
      left join public.meeting_blocks b on b.id = a.block_id
      where a.org_id = o.org_id and a.person_id = o.person_id
        and a.replaced_by_id is null and a.status <> 'unavailable'
        and coalesce(pos.team_id, b.team_id) = t.id
        and private.meeting_day(a.meeting_id) = o.day)
  from private.person_offered_days o
  join public.people pe on pe.id = o.person_id and pe.org_id = o.org_id and pe.active
  join public.team_memberships tm
    on tm.org_id = o.org_id and tm.team_id = t.id and tm.person_id = o.person_id
  left join public.team_primary_functions pf
    on pf.org_id = o.org_id and pf.team_id = t.id and pf.person_id = o.person_id
  left join public.roles ro on ro.org_id = o.org_id and ro.id = pf.role_id
  where o.org_id = t.org_id and o.day >= current_date
    and not exists (
      select 1 from public.person_unavailability u
      where u.org_id = o.org_id and u.person_id = o.person_id
        and o.day between u.starts_on and u.ends_on)
  order by o.day, pe.first_name, pe.last_name, o.person_id;
end
$$;

revoke all on function
  public.offer_days(uuid, date[]),
  public.remove_offered_day(uuid),
  public.list_offered_days(uuid),
  public.team_offered_days(uuid)
  from public, anon;
grant execute on function
  public.offer_days(uuid, date[]),
  public.remove_offered_day(uuid),
  public.list_offered_days(uuid),
  public.team_offered_days(uuid)
  to authenticated;
