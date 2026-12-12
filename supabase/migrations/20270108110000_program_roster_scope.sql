-- F2.3 (faltafinal), owner-approved 12/12/2026. The Responsable de Programa no
-- longer holds the roster of every team in the organization
-- (private.has_org_roster_rights, 20270105130000). Programa edits the roster of:
--   * the program team itself, and
--   * teams with program_managed = true that have NO Responsable
--     (same rule as private.can_manage_faculties, 20261112140000).
-- Once such a team gets its own Responsable, Programa loses its roster.
--
-- private.can_edit_team_roster(org, team) is true for:
--   * administer at org level;
--   * an org-level `assign` grant whose source is NOT 'area_role' (manual
--     delegation by Administración): every team, as before;
--   * the Responsable de Programa, only under the two cases above.
--
-- private.can_edit_team_list and the insert_rows policy of team_memberships use
-- it in place of has_org_roster_rights (which is left as it was; after this
-- migration only tests call it, and it can be dropped later).
-- create_directory_person is untouched.
-- Behavior change: a Responsable de Programa who creates an INACTIVE person
-- straight into a team the rule above does not cover is now refused by the
-- insert policy (the person is created active, or Administración adds them).
--
-- Nobody gains access; no data changes.
--
-- Reversion: re-create private.can_edit_team_list as in
-- 20270105130000_assign_faculty_scope.sql and the insert_rows policy as in
-- 20270106190000_roster_insert_policy_roster_rights.sql; drop function
-- private.can_edit_team_roster(uuid, uuid).

create function private.can_edit_team_roster(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    private.is_member(p_org)
    and (
      exists(
        select 1 from public.permission_grants g
         where g.org_id = p_org and g.subject_user_id = auth.uid() and g.team_id is null
           and (g.permission = 'administer'
                or (g.permission = 'assign' and g.source is distinct from 'area_role')))
      or (
        private.user_is_program_responsible(p_org, auth.uid())
        and (
          exists(select 1 from public.teams t
                  where t.id = p_team and t.org_id = p_org and t.area_key = 'program' and t.active)
          or (private.program_runs_team(p_org, p_team)
              and not exists(select 1 from public.area_roles a
                              where a.org_id = p_org and a.team_id = p_team and a.level = 'responsible'))
        )
      )
    ),
    false)
$$;
revoke all on function private.can_edit_team_roster(uuid, uuid) from public, anon;
grant execute on function private.can_edit_team_roster(uuid, uuid) to authenticated;

create or replace function private.can_edit_team_list(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    private.can_edit_team_roster(p_org, p_team)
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

drop policy insert_rows on public.team_memberships;
create policy insert_rows on public.team_memberships for insert to authenticated
  with check (
    private.can_edit_team_list(org_id, team_id)
    and (private.can_edit_team_roster(org_id, team_id) or private.roster_person_active(org_id, person_id))
  );
