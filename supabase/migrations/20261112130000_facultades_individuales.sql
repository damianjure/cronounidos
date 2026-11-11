-- V2 stage 2 · individual faculties replace the per-team switches.
--
-- A faculty is given to ONE person (an Integrante) in ONE team and is off by
-- default: «puede asignar» (assign), «puede confirmar a otros» (confirm),
-- «puede editar funciones» (edit_roles) and, only in Programa, «control del vivo»
-- (operate_live). Responsable of that team or Administración manage them.
--
-- * member_faculties holds them; they derive permission_grants (source
--   'area_role') in private.collaborator_team_grants (teams other than Programa,
--   team-scoped) and private.collaborator_org_grants (Programa, org-wide as the
--   rest of the Programa package).
-- * The switches (area_switches) are retired WITHOUT conversion (owner decision,
--   11/11/2026): set_area_switch and area_switch_states are dropped and every
--   switch-derived grant is recomputed away. The table is kept, read-only, for one
--   reason: a Programa switch that had read_people/read_content OFF keeps that
--   restriction, so retiring the switches cannot give anyone more than they had.
-- * Faculties of a person disappear when they stop being Integrante of that team
--   (removal by the Responsable, re-saving the ficha without that team, or being
--   named Responsable). Re-saving the ficha WITH the team keeps them.

create table public.member_faculties (
  org_id uuid not null,
  team_id uuid not null,
  user_id uuid not null,
  faculty text not null check (faculty in ('assign', 'confirm', 'edit_roles', 'operate_live')),
  granted_by uuid references auth.users(id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (org_id, team_id, user_id, faculty),
  foreign key (org_id, team_id) references public.teams(org_id, id) on delete cascade,
  foreign key (org_id, user_id) references public.memberships(org_id, user_id) on delete cascade
);
create index member_faculties_user_idx on public.member_faculties(org_id, user_id);
alter table public.member_faculties enable row level security;
revoke all on public.member_faculties from public, anon, authenticated;
grant select on public.member_faculties to authenticated;

-- Who manages faculties of a team. Responsable of the team or Administración
-- (stage 2 / T6 widens it for teams Programa runs).
create or replace function private.can_manage_faculties(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.can_manage_area(p_org, p_team), false)
$$;
revoke all on function private.can_manage_faculties(uuid, uuid) from public, anon;
grant execute on function private.can_manage_faculties(uuid, uuid) to authenticated;

create policy read_rows on public.member_faculties for select to authenticated
  using (user_id = (select auth.uid()) or private.can_manage_faculties(org_id, team_id));

create function public.set_member_faculty(p_org uuid, p_team uuid, p_user uuid, p_faculty text, p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare t public.teams;
begin
  select * into t from public.teams where id = p_team and org_id = p_org;
  if auth.uid() is null or t.id is null or not private.can_manage_faculties(p_org, p_team) then raise exception 'Forbidden'; end if;
  if p_faculty is null or p_faculty not in ('assign', 'confirm', 'edit_roles', 'operate_live')
     or (p_faculty = 'operate_live' and t.area_key is distinct from 'program') or p_enabled is null then
    raise exception 'Invalid faculty';
  end if;
  if not exists(select 1 from public.area_roles a where a.org_id = p_org and a.team_id = p_team and a.user_id = p_user and a.level = 'collaborator') then
    raise exception 'Invalid member';
  end if;
  if p_enabled then
    insert into public.member_faculties(org_id, team_id, user_id, faculty, granted_by, granted_at)
    values (p_org, p_team, p_user, p_faculty, auth.uid(), now())
    on conflict (org_id, team_id, user_id, faculty) do update set granted_by = excluded.granted_by, granted_at = excluded.granted_at;
  else
    delete from public.member_faculties where org_id = p_org and team_id = p_team and user_id = p_user and faculty = p_faculty;
  end if;
  perform private.sync_org_derived_grants(p_org, p_user);
end $$;
revoke all on function public.set_member_faculty(uuid, uuid, uuid, text, boolean) from public, anon;
grant execute on function public.set_member_faculty(uuid, uuid, uuid, text, boolean) to authenticated;

create or replace function private.collaborator_org_grants(p_org uuid, p_user uuid) returns public.permission_action[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(distinct x.p::public.permission_action), array[]::public.permission_action[])
  from (
    -- The Programa package of an Integrante: read_people and read_content, unless a
    -- retired switch had turned them off (kept so nobody gains).
    select sw as p from public.area_roles a
      join public.teams t on t.org_id = a.org_id and t.id = a.team_id
      cross join unnest(array['read_people', 'read_content']) sw
      where a.org_id = p_org and a.user_id = p_user and a.level = 'collaborator' and t.area_key = 'program'
        and coalesce((select s.enabled from public.area_switches s where s.org_id = a.org_id and s.team_id = a.team_id and s.switch = sw), true)
    union
    select f.faculty from public.member_faculties f
      join public.area_roles a on a.org_id = f.org_id and a.user_id = f.user_id and a.team_id = f.team_id and a.level = 'collaborator'
      join public.teams t on t.org_id = f.org_id and t.id = f.team_id and t.area_key = 'program'
      where f.org_id = p_org and f.user_id = p_user
  ) x
$$;

create or replace function private.collaborator_team_grants(p_org uuid, p_user uuid)
returns table(team_id uuid, permission public.permission_action)
language sql stable security definer set search_path = '' as $$
  select f.team_id, f.faculty::public.permission_action
  from public.member_faculties f
  join public.area_roles a on a.org_id = f.org_id and a.user_id = f.user_id and a.team_id = f.team_id and a.level = 'collaborator'
  join public.teams t on t.org_id = f.org_id and t.id = f.team_id
  where f.org_id = p_org and f.user_id = p_user and f.faculty in ('assign', 'confirm', 'edit_roles')
    and t.area_key is distinct from 'program'
$$;

drop function public.set_area_switch(uuid, uuid, text, boolean);
drop function public.area_switch_states(uuid, uuid);

-- remove_area_member: same contract, plus the faculties of that team go with the role.
create or replace function public.remove_area_member(p_team uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare org uuid; cur text;
begin
  select org_id into org from public.teams where id = p_team;
  if org is null or not private.can_manage_area(org, p_team) then raise exception 'Forbidden'; end if;
  select level into cur from public.area_roles where org_id = org and user_id = p_user and team_id = p_team;
  if cur = 'responsible' then raise exception 'Forbidden'; end if;
  delete from public.member_faculties where org_id = org and user_id = p_user and team_id = p_team;
  delete from public.area_roles where org_id = org and user_id = p_user and team_id = p_team;
end $$;

-- save_member_access_core: after rewriting the levels, drop the faculties of any team
-- where the person is no longer Integrante. The live definition is patched in place.
do $$
declare def text; patched text;
begin
  def := pg_get_functiondef('private.save_member_access_core(uuid,uuid,uuid,text,jsonb,uuid,boolean)'::regprocedure);
  patched := replace(def, '-- Resync derived grants only; rows with source null stay as they are.',
    E'delete from public.member_faculties f where f.org_id = p_org and f.user_id = p_user\n   and not exists(select 1 from public.area_roles a where a.org_id = f.org_id and a.user_id = f.user_id and a.team_id = f.team_id and a.level = ''collaborator'');\n -- Resync derived grants only; rows with source null stay as they are.');
  if patched = def then raise exception 'facultades: save_member_access_core no contiene el ancla esperada'; end if;
  execute patched;
end $$;

-- Recompute every derived grant: whatever a retired switch had given disappears.
do $$
declare r record;
begin
  for r in select distinct org_id, user_id from public.area_roles loop
    perform private.sync_org_derived_grants(r.org_id, r.user_id);
  end loop;
end $$;
