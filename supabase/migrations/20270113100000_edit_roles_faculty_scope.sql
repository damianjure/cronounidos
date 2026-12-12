-- Permissions audit 10/12/2026, stage 3b. Owner decision: the faculty «Editar funciones»
-- of an Integrante de Programa (it becomes an org-wide `edit_roles` grant,
-- source = 'area_role', see 20261112130000_facultades_individuales.sql) keeps working
-- over Programa and over the teams Programa runs (teams.program_managed), but it no
-- longer renames, deletes or creates roles in Música, Sonido or any other team, and
-- no longer renames or deletes a custom team that Programa does not run.
--
-- * private.can_edit_roles_in(org, team): Administración; or an `edit_roles` grant on that
--   very team; or a global `edit_roles` grant that is NOT derived from a faculty of someone
--   who is not Responsable de Programa (source is distinct from 'area_role', or the user is
--   Responsable de Programa), or that is derived but the team is Programa or program_managed.
--   Roles with no team (team_id null) count as "another team" for a faculty-derived grant.
-- * public.roles insert/update/delete and public.teams update/delete use it.
--   public.teams insert is left as it was (a faculty holder may still create a team).
-- * Base teams stay locked by guard_base_team; guard_role_code is untouched; the global
--   `confirm` grant is untouched.
--
-- Nobody is backfilled and no data changes.
--
-- Reversion: drop the policies below and re-create them with
-- private.can(org_id,'edit_roles',team_id | id) as in foundation.sql:297-303 (teams insert
-- unchanged); drop function private.can_edit_roles_in(uuid, uuid).

create function private.can_edit_roles_in(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    private.is_member(p_org)
    and exists(
      select 1 from public.permission_grants g
       where g.org_id = p_org and g.subject_user_id = auth.uid()
         and ((g.permission = 'administer' and g.team_id is null)
              or (g.permission = 'edit_roles'
                  and (g.team_id = p_team
                       or (g.team_id is null
                           and (g.source is distinct from 'area_role'
                                or private.user_is_program_responsible(p_org, auth.uid())
                                or exists(select 1 from public.teams t
                                           where t.org_id = p_org and t.id = p_team
                                             and (t.area_key = 'program' or t.program_managed)))))))),
    false)
$$;
revoke all on function private.can_edit_roles_in(uuid, uuid) from public, anon;
grant execute on function private.can_edit_roles_in(uuid, uuid) to authenticated;

drop policy insert_rows on public.roles;
drop policy update_rows on public.roles;
drop policy delete_rows on public.roles;
create policy insert_rows on public.roles for insert to authenticated
  with check (private.can_edit_roles_in(org_id, team_id));
create policy update_rows on public.roles for update to authenticated
  using (private.can_edit_roles_in(org_id, team_id))
  with check (private.can_edit_roles_in(org_id, team_id));
create policy delete_rows on public.roles for delete to authenticated
  using (private.can_edit_roles_in(org_id, team_id));

drop policy update_rows on public.teams;
drop policy delete_rows on public.teams;
create policy update_rows on public.teams for update to authenticated
  using (private.can_edit_roles_in(org_id, id))
  with check (private.can_edit_roles_in(org_id, id));
create policy delete_rows on public.teams for delete to authenticated
  using (private.can_edit_roles_in(org_id, id));
