-- Slice 6 · Per-area switches for the Colabora level (S4).
-- Six switches per team: assign, confirm, read_people, read_content, edit_roles
-- and operate_live. They are per area, never per person, and govern what the
-- Colabora of THAT team can do. Fixed "only Responsable" powers (manage the
-- team, approve proposed tasks, name Responsables, accounts, contacts) are not
-- switches.
--
-- Defaults ("start on what they can already do today"): a Colabora outside
-- Programa has no grants today, so every switch starts off; the Colabora of
-- Programa already carries read_people and read_content (slice 5), so those two
-- start on in the Programa team. assign and operate_live start off everywhere
-- (the Programa Colabora has no assign grant today; S5 "puede asignar" is a
-- decision left to Admin/Responsable). A team without a row uses the default.
--
-- Grants derived for a Colabora (source='area_role', never touching rows with
-- source null):
--  * Programa team: its enabled switches are organization-wide rows, exactly
--    like the Responsable de Programa package (private.can without a team
--    ignores team-scoped rows).
--  * Any other team: enabled switches except operate_live are rows scoped to
--    that team, as the Responsables get them in save_member_access.
--  * operate_live is checked WITHOUT a team in the live functions, so whenever
--    the Colabora of any team has it on, it is an organization-wide row.
-- The fixed Colabora package of Programa shrinks to plan and edit_schedule;
-- read_people and read_content now come from the switches (default on, so the
-- starting state is unchanged).

create table if not exists public.area_switches (
  org_id uuid not null references public.organizations(id),
  team_id uuid not null,
  switch text not null check (switch in ('assign', 'confirm', 'read_people', 'read_content', 'edit_roles', 'operate_live')),
  enabled boolean not null,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  primary key (org_id, team_id, switch),
  foreign key (org_id, team_id) references public.teams(org_id, id)
);
alter table public.area_switches enable row level security;
revoke all on public.area_switches from anon, authenticated;
grant select on public.area_switches to authenticated;
drop policy if exists read_switches on public.area_switches;
create policy read_switches on public.area_switches for select to authenticated
  using (private.can(org_id, 'administer') or private.area_level(org_id, team_id) is not null);

create or replace function private.area_switch_default(p_area_key text, p_switch text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(p_area_key = 'program' and p_switch in ('read_people', 'read_content'), false)
$$;
revoke all on function private.area_switch_default(text, text) from public, anon, authenticated;

create or replace function private.area_switch_enabled(p_org uuid, p_team uuid, p_switch text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select s.enabled from public.area_switches s where s.org_id = p_org and s.team_id = p_team and s.switch = p_switch),
    private.area_switch_default((select t.area_key from public.teams t where t.org_id = p_org and t.id = p_team), p_switch))
$$;
revoke all on function private.area_switch_enabled(uuid, uuid, text) from public, anon, authenticated;

-- Team-scoped grants a user's Colabora levels entitle them to (non-Programa teams).
create or replace function private.collaborator_team_grants(p_org uuid, p_user uuid)
returns table(team_id uuid, permission public.permission_action)
language sql stable security definer set search_path = '' as $$
  select a.team_id, sw::public.permission_action
  from public.area_roles a
  join public.teams t on t.org_id = a.org_id and t.id = a.team_id
  cross join unnest(array['assign', 'confirm', 'read_people', 'read_content', 'edit_roles']) sw
  where a.org_id = p_org and a.user_id = p_user and a.level = 'collaborator'
    and t.area_key is distinct from 'program'
    and private.area_switch_enabled(p_org, a.team_id, sw)
$$;
revoke all on function private.collaborator_team_grants(uuid, uuid) from public, anon, authenticated;

-- Organization-wide grants a user's Colabora levels entitle them to: every
-- enabled switch of a Programa team plus operate_live of any team.
create or replace function private.collaborator_org_grants(p_org uuid, p_user uuid) returns public.permission_action[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(distinct sw::public.permission_action), array[]::public.permission_action[])
  from public.area_roles a
  join public.teams t on t.org_id = a.org_id and t.id = a.team_id
  cross join unnest(array['assign', 'confirm', 'read_people', 'read_content', 'edit_roles', 'operate_live']) sw
  where a.org_id = p_org and a.user_id = p_user and a.level = 'collaborator'
    and (t.area_key = 'program' or sw = 'operate_live')
    and private.area_switch_enabled(p_org, a.team_id, sw)
$$;
revoke all on function private.collaborator_org_grants(uuid, uuid) from public, anon, authenticated;

create or replace function private.program_package(p_level text) returns public.permission_action[]
language sql immutable set search_path = '' as $$
  select case p_level
    when 'responsible' then array['plan','assign','edit_roles','confirm','read_people','read_content','operate_live','publish']::public.permission_action[]
    when 'collaborator' then array['plan','edit_schedule']::public.permission_action[]
    else array[]::public.permission_action[] end
$$;

create or replace function private.sync_org_derived_grants(p_org uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare wanted public.permission_action[] := array[]::public.permission_action[]; lvl text; sp text;
begin
  if not exists(select 1 from public.memberships where org_id = p_org and user_id = p_user) then return; end if;
  select role into sp from public.special_roles where org_id = p_org and user_id = p_user;
  if sp = 'admin' then wanted := wanted || array['administer']::public.permission_action[]; end if;
  if sp = 'production' then wanted := wanted || private.program_package('responsible'); end if;
  select a.level into lvl from public.area_roles a join public.teams t on t.org_id = a.org_id and t.id = a.team_id
    where a.org_id = p_org and a.user_id = p_user and t.area_key = 'program'
    order by (a.level = 'responsible') desc, (a.level = 'collaborator') desc limit 1;
  wanted := wanted || private.program_package(lvl) || private.collaborator_org_grants(p_org, p_user);
  delete from public.permission_grants
    where org_id = p_org and subject_user_id = p_user and team_id is null and source = 'area_role' and not (permission = any(wanted));
  insert into public.permission_grants(org_id, subject_user_id, team_id, permission, granted_by, source)
    select p_org, p_user, null, w, auth.uid(), 'area_role' from unnest(wanted) w
    on conflict do nothing;
  -- Team-scoped rows: only the ones a Colabora level owns. Rows of a team where
  -- the user is Responsable (save_member_access) are left alone.
  delete from public.permission_grants g
    where g.org_id = p_org and g.subject_user_id = p_user and g.team_id is not null and g.source = 'area_role'
      and not exists(select 1 from public.area_roles a where a.org_id = p_org and a.user_id = p_user and a.team_id = g.team_id and a.level = 'responsible')
      and not exists(select 1 from private.collaborator_team_grants(p_org, p_user) w where w.team_id = g.team_id and w.permission = g.permission);
  insert into public.permission_grants(org_id, subject_user_id, team_id, permission, granted_by, source)
    select p_org, p_user, w.team_id, w.permission, auth.uid(), 'area_role' from private.collaborator_team_grants(p_org, p_user) w
    on conflict do nothing;
end $$;
revoke all on function private.sync_org_derived_grants(uuid, uuid) from public, anon, authenticated;

-- A switch change resyncs everyone with a level in that team.
create or replace function private.area_switches_sync_grants() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record; t_org uuid := coalesce(new.org_id, old.org_id); t_team uuid := coalesce(new.team_id, old.team_id);
begin
  for r in select user_id from public.area_roles where org_id = t_org and team_id = t_team loop
    perform private.sync_org_derived_grants(t_org, r.user_id);
  end loop;
  return null;
end $$;
revoke all on function private.area_switches_sync_grants() from public, anon, authenticated;
drop trigger if exists area_switches_sync_grants on public.area_switches;
create trigger area_switches_sync_grants after insert or update or delete on public.area_switches
  for each row execute function private.area_switches_sync_grants();

-- Only Admin and the Responsable of THAT team change a switch.
create or replace function public.set_area_switch(p_org uuid, p_team uuid, p_switch text, p_enabled boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists(select 1 from public.teams where id = p_team and org_id = p_org)
     or not private.can_manage_area(p_org, p_team) then raise exception 'Forbidden'; end if;
  if p_switch is null or p_switch not in ('assign', 'confirm', 'read_people', 'read_content', 'edit_roles', 'operate_live')
     or p_enabled is null then raise exception 'Invalid switch'; end if;
  insert into public.area_switches(org_id, team_id, switch, enabled, updated_by, updated_at)
  values (p_org, p_team, p_switch, p_enabled, auth.uid(), now())
  on conflict (org_id, team_id, switch) do update
    set enabled = excluded.enabled, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
end $$;

-- Effective state (defaults included) for Admin and people with a level in the team.
create or replace function public.area_switch_states(p_org uuid, p_team uuid)
returns table(switch text, enabled boolean, updated_by uuid, updated_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists(select 1 from public.teams where id = p_team and org_id = p_org)
     or not (private.can(p_org, 'administer') or private.area_level(p_org, p_team) is not null) then raise exception 'Forbidden'; end if;
  return query
    select sw, private.area_switch_enabled(p_org, p_team, sw), s.updated_by, s.updated_at
    from unnest(array['assign', 'confirm', 'read_people', 'read_content', 'edit_roles', 'operate_live']) sw
    left join public.area_switches s on s.org_id = p_org and s.team_id = p_team and s.switch = sw
    order by array_position(array['assign', 'confirm', 'read_people', 'read_content', 'edit_roles', 'operate_live'], sw);
end $$;

revoke all on function public.set_area_switch(uuid, uuid, text, boolean), public.area_switch_states(uuid, uuid) from public, anon;
grant execute on function public.set_area_switch(uuid, uuid, text, boolean), public.area_switch_states(uuid, uuid) to authenticated;

-- Existing Colabora: align their derived grants with the (default) switches.
do $$
declare r record;
begin
  for r in select distinct org_id, user_id from public.area_roles where level = 'collaborator' loop
    perform private.sync_org_derived_grants(r.org_id, r.user_id);
  end loop;
end $$;
