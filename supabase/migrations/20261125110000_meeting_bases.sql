-- E19 T5 (S5): habitual meeting bases. A base is a name, one or more weekdays
-- (0 = Sunday … 6 = Saturday) and a start time. General bases (team_id null)
-- are written by Administración and the Responsable de Programa; a team's own
-- base is written by that team's Responsable (or Administración) and is only
-- visible, never editable, to Programa. Asking availability from a base
-- creates requests tagged with the base: no meeting, no draft. Editing a base
-- never changes requests already sent (they keep their own dates).
create table public.meeting_bases(
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id),
  team_id uuid,
  name text not null check (length(btrim(name)) between 1 and 120),
  weekdays smallint[] not null check (cardinality(weekdays) between 1 and 7),
  start_local_time time not null,
  archived_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, team_id) references public.teams(org_id, id)
);
create index meeting_bases_org_idx on public.meeting_bases(org_id, team_id);

create function private.manages_general_bases(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.can(p_org, 'administer') or private.user_is_program_responsible(p_org, auth.uid()), false)
$$;
create function private.is_any_team_responsible(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and private.is_member(p_org) and exists(
    select 1 from public.area_roles a join public.teams t on t.org_id = a.org_id and t.id = a.team_id
    where a.org_id = p_org and a.user_id = auth.uid() and a.level = 'responsible' and t.active)
$$;
create function private.can_edit_base(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case when p_team is null then private.manages_general_bases(p_org)
    else coalesce(private.can_manage_area(p_org, p_team), false) end
$$;
create function private.can_see_base(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_edit_base(p_org, p_team)
    or (p_team is null and (private.is_any_team_responsible(p_org) or private.editor_allowed(p_org)))
    or (p_team is not null and private.manages_general_bases(p_org))
$$;
revoke all on function private.manages_general_bases(uuid), private.is_any_team_responsible(uuid),
  private.can_edit_base(uuid, uuid), private.can_see_base(uuid, uuid) from public, anon, authenticated;
grant execute on function private.manages_general_bases(uuid), private.is_any_team_responsible(uuid),
  private.can_edit_base(uuid, uuid), private.can_see_base(uuid, uuid) to authenticated;

alter table public.meeting_bases enable row level security;
revoke all on public.meeting_bases from public, anon, authenticated;
grant select on public.meeting_bases to authenticated;
create policy read_rows on public.meeting_bases for select to authenticated
  using (private.can_see_base(org_id, team_id));

create function public.save_meeting_base(
  p_org uuid, p_id uuid, p_team uuid, p_name text, p_weekdays smallint[], p_start time
) returns uuid language plpgsql security definer set search_path = '' as $$
declare b public.meeting_bases; new_id uuid; team uuid := p_team;
begin
  if auth.uid() is null then raise exception 'Forbidden'; end if;
  if p_id is not null then
    select * into b from public.meeting_bases where id = p_id and org_id = p_org for update;
    if b.id is null or not private.can_edit_base(b.org_id, b.team_id) then raise exception 'Forbidden'; end if;
    team := b.team_id;
  elsif not private.can_edit_base(p_org, p_team) then
    raise exception 'Forbidden';
  end if;
  if p_name is null or length(btrim(p_name)) not between 1 and 120 or p_start is null
    or p_weekdays is null or cardinality(p_weekdays) not between 1 and 7
    or exists(select 1 from unnest(p_weekdays) d where d is null or d not between 0 and 6)
    or (select count(distinct d) from unnest(p_weekdays) d) <> cardinality(p_weekdays) then
    raise exception 'Invalid base';
  end if;
  if p_id is null then
    insert into public.meeting_bases(org_id, team_id, name, weekdays, start_local_time, created_by)
    values (p_org, team, btrim(p_name), (select array_agg(d order by d) from unnest(p_weekdays) d), p_start, auth.uid())
    returning id into new_id;
    return new_id;
  end if;
  update public.meeting_bases set name = btrim(p_name),
    weekdays = (select array_agg(d order by d) from unnest(p_weekdays) d),
    start_local_time = p_start, updated_at = now() where id = p_id;
  return p_id;
end $$;

create function public.set_meeting_base_archived(p_id uuid, p_archived boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.meeting_bases;
begin
  select * into b from public.meeting_bases where id = p_id for update;
  if b.id is null or auth.uid() is null or not private.can_edit_base(b.org_id, b.team_id) then raise exception 'Forbidden'; end if;
  update public.meeting_bases set archived_at = case when p_archived then coalesce(archived_at, now()) else null end,
    updated_at = now() where id = p_id;
end $$;

-- Requests remember the base they were asked from (null = asked by date).
alter table private.availability_requests add column base_id uuid references public.meeting_bases(id);
create index availability_requests_by_base on private.availability_requests(base_id, date) where base_id is not null;

create function public.request_availability_for_base(
  p_base uuid, p_team uuid, p_dates date[], p_people uuid[] default null
) returns integer language plpgsql security definer set search_path = '' as $$
declare b public.meeting_bases; started timestamptz := clock_timestamp(); created integer;
begin
  select * into b from public.meeting_bases where id = p_base;
  if b.id is null or auth.uid() is null or not private.can_see_base(b.org_id, b.team_id) then raise exception 'Forbidden'; end if;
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

revoke all on function public.save_meeting_base(uuid, uuid, uuid, text, smallint[], time),
  public.set_meeting_base_archived(uuid, boolean), public.request_availability_for_base(uuid, uuid, date[], uuid[])
  from public, anon;
grant execute on function public.save_meeting_base(uuid, uuid, uuid, text, smallint[], time),
  public.set_meeting_base_archived(uuid, boolean), public.request_availability_for_base(uuid, uuid, date[], uuid[])
  to authenticated;
