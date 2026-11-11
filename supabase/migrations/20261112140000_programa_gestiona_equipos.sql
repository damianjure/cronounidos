-- V2 stage 2 · Programa creates teams, names their Responsables and manages the
-- individual faculties of the teams it runs.
--
-- "Programa runs a team" = teams.program_managed. It is set to true when a Responsable
-- de Programa creates the team (trigger below, whatever the path), or when
-- Administración authorizes it (authorize_program_team). It is NOT inferred from
-- "the team has no Responsable": a team without Responsable that Programa did not
-- create and Administración did not authorize stays out of Programa's reach.
-- Existing teams start at false (nobody gains anything on migration).
--
-- Programa manages the faculties (private.can_manage_faculties) of a program_managed
-- team only while that team has no Responsable; with a Responsable, he/she manages.
-- Programa can name/remove Responsables of its program_managed teams (never of base
-- teams or of Programa itself); Administración can name for any team.

alter table public.teams add column program_managed boolean not null default false;

create or replace function private.teams_set_program_managed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or private.can(new.org_id, 'administer') then
    -- service paths and Administración choose the value (default false)
    return new;
  end if;
  new.program_managed := private.user_is_program_responsible(new.org_id, auth.uid());
  return new;
end $$;
revoke all on function private.teams_set_program_managed() from public, anon, authenticated;
create trigger teams_set_program_managed before insert on public.teams
  for each row execute function private.teams_set_program_managed();

create or replace function private.teams_guard_program_managed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.program_managed is distinct from old.program_managed
     and auth.uid() is not null and not private.can(old.org_id, 'administer') then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function private.teams_guard_program_managed() from public, anon, authenticated;
create trigger teams_guard_program_managed before update on public.teams
  for each row execute function private.teams_guard_program_managed();

-- Programa runs this team and it has no Responsable: Programa manages its faculties.
create or replace function private.program_runs_team(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
    and private.user_is_program_responsible(p_org, auth.uid())
    and exists(select 1 from public.teams t where t.id = p_team and t.org_id = p_org and t.active and t.program_managed and t.area_key is distinct from 'program')
$$;
revoke all on function private.program_runs_team(uuid, uuid) from public, anon;
grant execute on function private.program_runs_team(uuid, uuid) to authenticated;

create or replace function private.can_manage_faculties(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.can_manage_area(p_org, p_team), false)
    or (private.program_runs_team(p_org, p_team)
        and not exists(select 1 from public.area_roles a where a.org_id = p_org and a.team_id = p_team and a.level = 'responsible'))
$$;

create function public.create_team(p_org uuid, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare nm text := btrim(coalesce(p_name, '')); tid uuid;
begin
  if auth.uid() is null or not private.is_member(p_org)
     or not (private.can(p_org, 'administer') or private.user_is_program_responsible(p_org, auth.uid())) then
    raise exception 'Forbidden';
  end if;
  if length(nm) not between 1 and 60 then raise exception 'Invalid name'; end if;
  insert into public.teams(org_id, name) values (p_org, nm) returning id into tid;
  return tid;
end $$;
revoke all on function public.create_team(uuid, text) from public, anon;
grant execute on function public.create_team(uuid, text) to authenticated;

create function public.authorize_program_team(p_team uuid, p_enabled boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.teams;
begin
  select * into t from public.teams where id = p_team;
  if auth.uid() is null or t.id is null or not private.can(t.org_id, 'administer') then raise exception 'Forbidden'; end if;
  if p_enabled is null or t.area_key = 'program' then raise exception 'Invalid team'; end if;
  update public.teams set program_managed = p_enabled where id = p_team;
end $$;
revoke all on function public.authorize_program_team(uuid, boolean) from public, anon;
grant execute on function public.authorize_program_team(uuid, boolean) to authenticated;

create function public.set_team_responsible(p_team uuid, p_user uuid, p_enabled boolean) returns void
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
revoke all on function public.set_team_responsible(uuid, uuid, boolean) from public, anon;
grant execute on function public.set_team_responsible(uuid, uuid, boolean) to authenticated;
