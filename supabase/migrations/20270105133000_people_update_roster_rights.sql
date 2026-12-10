-- Permissions audit 10/12/2026, stage 3 (owner decision): updating a person in the
-- directory (rename, deactivate) asks for the same org-wide roster rights as
-- inserting and deleting one (20270105130000_assign_faculty_scope.sql), so the
-- faculty «Asignar puestos» of an Integrante de Programa no longer renames or
-- deactivates people either. Administración, a Responsable de Programa and a
-- manually granted org-wide `assign` keep working.
--
-- Reversion: drop and re-create update_rows on public.people with
-- `private.can(org_id,'assign')` as in foundation.sql:310.

drop policy update_rows on public.people;
create policy update_rows on public.people for update to authenticated
  using (private.has_org_roster_rights(org_id))
  with check (private.has_org_roster_rights(org_id));
