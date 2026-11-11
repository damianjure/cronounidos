-- V2 stage 2 · hardening after the second rls-reviewer pass (T6-T8).
--
-- * is_team_responsible (draft reading) ignores Responsables of teams that Programa
--   runs (program_managed, no base key): Programa could otherwise delegate the
--   reading of every draft by creating a team and naming a Responsable. Only the
--   Responsables of base teams (area_key) and of teams that are not program_managed
--   keep it (a program_managed team never gives it, even if Administración names
--   its Responsable).
-- * set_team_responsible takes the same membership lock as set_member_faculty and
--   remove_area_member, so a faculty cannot be inserted after the promotion.
-- * create_team refuses names that map to a base team key (no look-alike team).
-- * list_area_team returns the account names (candidates) only to who can use them:
--   add members (Responsable/Admin) or name a Responsable.

create or replace function private.is_team_responsible(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_member(p_org) and exists(
    select 1 from public.area_roles a join public.teams t on t.org_id = a.org_id and t.id = a.team_id
    where a.org_id = p_org and a.user_id = auth.uid() and a.level = 'responsible' and t.active
      and (t.area_key is not null or not t.program_managed))
$$;

create or replace function private.can_name_team_responsible(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(exists(select 1 from public.teams t where t.id = p_team and t.org_id = p_org
      and t.area_key is distinct from 'program'
      and (private.can(p_org, 'administer') or (t.area_key is null and private.program_runs_team(p_org, p_team)))), false)
$$;
revoke all on function private.can_name_team_responsible(uuid, uuid) from public, anon;
grant execute on function private.can_name_team_responsible(uuid, uuid) to authenticated;

create or replace function public.set_team_responsible(p_team uuid, p_user uuid, p_enabled boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.teams; action public.permission_action;
begin
  select * into t from public.teams where id = p_team;
  if auth.uid() is null or t.id is null or p_enabled is null then raise exception 'Forbidden'; end if;
  if not (private.can(t.org_id, 'administer')
          or (t.area_key is null and private.program_runs_team(t.org_id, p_team))) then
    raise exception 'Forbidden';
  end if;
  if t.area_key = 'program' then raise exception 'Forbidden'; end if;
  if not exists(select 1 from public.memberships m join public.profiles pr on pr.user_id = m.user_id
      where m.org_id = t.org_id and m.user_id = p_user and m.status = 'approved' and pr.approved_at is not null) then
    raise exception 'Invalid account';
  end if;
  perform 1 from public.memberships where org_id = t.org_id and user_id = p_user for update;
  if p_enabled then
    delete from public.member_faculties where org_id = t.org_id and team_id = p_team and user_id = p_user;
    insert into public.area_roles(org_id, user_id, team_id, level, granted_by)
    values (t.org_id, p_user, p_team, 'responsible', auth.uid())
    on conflict (org_id, user_id, team_id) do update set level = 'responsible', granted_by = excluded.granted_by, updated_at = now();
    foreach action in array array['assign','edit_roles','confirm','read_people','read_content']::public.permission_action[] loop
      insert into public.permission_grants(org_id, subject_user_id, team_id, permission, granted_by, source)
      values (t.org_id, p_user, p_team, action, auth.uid(), 'area_role') on conflict do nothing;
    end loop;
  else
    delete from public.permission_grants where org_id = t.org_id and subject_user_id = p_user and team_id = p_team and source = 'area_role';
    delete from public.area_roles where org_id = t.org_id and user_id = p_user and team_id = p_team and level = 'responsible';
  end if;
  perform private.sync_org_derived_grants(t.org_id, p_user);
end $$;

create or replace function public.create_team(p_org uuid, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare nm text := btrim(coalesce(p_name, '')); tid uuid;
begin
  if auth.uid() is null or not private.is_member(p_org)
     or not (private.can(p_org, 'administer') or private.user_is_program_responsible(p_org, auth.uid())) then
    raise exception 'Forbidden';
  end if;
  if length(nm) not between 1 and 60 then raise exception 'Invalid name'; end if;
  if private.area_key_for(nm) is not null then raise exception 'Invalid name'; end if;
  insert into public.teams(org_id, name) values (p_org, nm) returning id into tid;
  return tid;
end $$;

create or replace function public.list_area_team(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare org uuid; t public.teams;
begin
  select * into t from public.teams where id = p_team;
  org := t.org_id;
  if org is null or not private.can_manage_faculties(org, p_team) then raise exception 'Forbidden'; end if;
  return jsonb_build_object(
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('userId', a.user_id, 'name', pr.display_name, 'level', a.level,
          'faculties', coalesce((select jsonb_agg(f.faculty order by f.faculty) from public.member_faculties f
            where f.org_id = org and f.team_id = p_team and f.user_id = a.user_id), '[]'::jsonb))
        order by (a.level = 'responsible') desc, pr.display_name)
      from public.area_roles a join public.profiles pr on pr.user_id = a.user_id
      where a.org_id = org and a.team_id = p_team), '[]'::jsonb),
    'candidates', case when not (private.can_manage_area(org, p_team) or private.can_name_team_responsible(org, p_team)) then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('userId', pr.user_id, 'name', pr.display_name) order by pr.display_name)
      from public.memberships m join public.profiles pr on pr.user_id = m.user_id
      where m.org_id = org and m.status = 'approved' and pr.approved_at is not null
        and not exists(select 1 from public.area_roles a where a.org_id = org and a.user_id = m.user_id and a.team_id = p_team)), '[]'::jsonb) end,
    'canManageMembers', coalesce(private.can_manage_area(org, p_team), false),
    'canNameResponsible', private.can_name_team_responsible(org, p_team),
    'isProgramTeam', t.area_key = 'program');
end $$;
