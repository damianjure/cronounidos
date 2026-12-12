-- Permissions audit 10/12/2026, stage 3b (owner option B). A team created by an
-- Integrante de Programa holding the faculty «Editar funciones» (a member_faculties row
-- 'edit_roles' of an Integrante of the Programa team, which derives the global
-- edit_roles grant) is marked program_managed, like the teams the Responsable de
-- Programa creates, so its creator can still rename it, delete it and create roles in it
-- under 20270113100000_edit_roles_faculty_scope.sql.
--
-- The check reads the faculty itself, not just a global edit_roles grant with
-- source = 'area_role': other derived global grants must not make a team managed.
-- Only the insert trigger changes. A loose global grant (source null), a team-scoped
-- faculty and Administración are not affected (Administración still chooses the value;
-- default false). program_managed itself stays guarded against manual flips by
-- teams_guard_program_managed. Nobody is backfilled and no data changes.
--
-- Reversion: re-create private.teams_set_program_managed from
-- 20261112140000_programa_gestiona_equipos.sql.

create or replace function private.teams_set_program_managed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or private.can(new.org_id, 'administer') then
    -- service paths and Administración choose the value (default false)
    return new;
  end if;
  new.program_managed := private.user_is_program_responsible(new.org_id, auth.uid())
    or exists(select 1 from public.member_faculties f
                join public.area_roles a on a.org_id = f.org_id and a.user_id = f.user_id
                                        and a.team_id = f.team_id and a.level = 'collaborator'
                join public.teams pt on pt.org_id = f.org_id and pt.id = f.team_id and pt.area_key = 'program'
               where f.org_id = new.org_id and f.user_id = auth.uid() and f.faculty = 'edit_roles');
  return new;
end $$;
