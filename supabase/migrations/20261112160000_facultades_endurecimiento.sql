-- V2 stage 2 · hardening of the faculties found by rls-reviewer.
-- * set_member_faculty and remove_area_member lock the target's membership row
--   (the same lock save_member_access_core takes), so a faculty cannot be inserted
--   after the role was removed by a concurrent call. The target must be approved.
-- * The read policy wraps the helper in a sub-select (initplan, like auth.uid()).

create or replace function public.set_member_faculty(p_org uuid, p_team uuid, p_user uuid, p_faculty text, p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare t public.teams; st public.member_status;
begin
  select * into t from public.teams where id = p_team and org_id = p_org;
  if auth.uid() is null or t.id is null or not private.can_manage_faculties(p_org, p_team) then raise exception 'Forbidden'; end if;
  if p_faculty is null or p_faculty not in ('assign', 'confirm', 'edit_roles', 'operate_live')
     or (p_faculty = 'operate_live' and t.area_key is distinct from 'program') or p_enabled is null then
    raise exception 'Invalid faculty';
  end if;
  select status into st from public.memberships where org_id = p_org and user_id = p_user for update;
  if st is distinct from 'approved'
     or not exists(select 1 from public.area_roles a where a.org_id = p_org and a.team_id = p_team and a.user_id = p_user and a.level = 'collaborator') then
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

create or replace function public.remove_area_member(p_team uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare org uuid; cur text;
begin
  select org_id into org from public.teams where id = p_team;
  if org is null or not private.can_manage_area(org, p_team) then raise exception 'Forbidden'; end if;
  perform 1 from public.memberships where org_id = org and user_id = p_user for update;
  select level into cur from public.area_roles where org_id = org and user_id = p_user and team_id = p_team;
  if cur = 'responsible' then raise exception 'Forbidden'; end if;
  delete from public.member_faculties where org_id = org and user_id = p_user and team_id = p_team;
  delete from public.area_roles where org_id = org and user_id = p_user and team_id = p_team;
end $$;

drop policy read_rows on public.member_faculties;
create policy read_rows on public.member_faculties for select to authenticated
  using (user_id = (select auth.uid()) or (select private.can_manage_faculties(org_id, team_id)));
