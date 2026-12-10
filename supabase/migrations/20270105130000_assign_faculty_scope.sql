-- Permissions audit 10/12/2026, stage 3. Owner decision: the faculty «Asignar puestos»
-- of an Integrante de Programa (it becomes an org-wide `assign` grant,
-- source = 'area_role', see 20261112130000_facultades_individuales.sql) keeps
-- assigning people to posts in every meeting, but it is not a master key: it no
-- longer manages team lists and no longer inserts or deletes people in the directory.
--
-- * private.has_org_roster_rights(org): org-wide rights over rosters and the directory.
--   Counts the global `administer` grant, and a global `assign` grant unless it is
--   derived (source = 'area_role') for someone who is not Responsable de Programa:
--   an Integrante's only derived `assign` comes from a faculty (the special role
--   production no longer exists, 20261215090000). A loose
--   global `assign` (source null, set by hand) keeps working as before.
-- * private.can_edit_team_list uses it instead of any global `assign`. The other
--   branches (Responsable of the team, «Manejar integrantes», loose team `assign`)
--   are unchanged. add_team_members, remove_team_member and the team_memberships
--   write policies already ask for can_edit_team_list.
-- * public.people insert and delete policies use it instead of plain `assign`.
--   The update policy is left as it was (still `assign`): the owner has not decided it.
--   Post assignment depends on has_permission('assign') and is not touched.
--
-- Nobody is backfilled and no data changes.
--
-- Reversion: re-create private.can_edit_team_list from
-- 20270103110000_nomina_fija_y_permisos_manuales.sql; drop and re-create the policies
-- insert_rows and delete_rows on public.people with `private.can(org_id,'assign')` as in
-- foundation.sql:309,311; drop function private.has_org_roster_rights(uuid).

create function private.has_org_roster_rights(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    private.is_member(p_org)
    and exists(
      select 1 from public.permission_grants g
       where g.org_id = p_org and g.subject_user_id = auth.uid() and g.team_id is null
         and (g.permission = 'administer'
              or (g.permission = 'assign'
                  and (g.source is distinct from 'area_role'
                       or exists(select 1 from public.area_roles a
                                   join public.teams t on t.org_id = a.org_id and t.id = a.team_id
                                  where a.org_id = p_org and a.user_id = auth.uid()
                                    and t.area_key = 'program' and a.level = 'responsible'))))),
    false)
$$;
revoke all on function private.has_org_roster_rights(uuid) from public, anon;
grant execute on function private.has_org_roster_rights(uuid) to authenticated;

create or replace function private.can_edit_team_list(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    private.has_org_roster_rights(p_org)
    or private.can_manage_area(p_org, p_team)
    or (private.area_level(p_org, p_team) = 'collaborator'
        and exists(select 1 from public.member_faculties f
                    where f.org_id = p_org and f.team_id = p_team and f.user_id = auth.uid() and f.faculty = 'manage_members'))
    or (private.can(p_org, 'assign', p_team)
        and exists(select 1 from public.permission_grants g
                    where g.org_id = p_org and g.team_id = p_team and g.subject_user_id = auth.uid()
                      and g.permission = 'assign' and g.source is null)),
    false)
$$;

drop policy insert_rows on public.people;
drop policy delete_rows on public.people;
create policy insert_rows on public.people for insert to authenticated
  with check (private.has_org_roster_rights(org_id));
create policy delete_rows on public.people for delete to authenticated
  using (private.has_org_roster_rights(org_id));
