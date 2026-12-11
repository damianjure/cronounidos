-- Seguimiento de la revisión de #369 (F3.1). La política de alta de
-- `team_memberships` (20270106130000) exceptúa la regla de persona activa con
-- `private.can(org, 'assign')`. Ese permiso también lo da, derivado, la
-- facultad «Asignar puestos» de un Integrante de Programa, que no es un
-- derecho de nómina (20270105130000). Quien tiene esa facultad y además
-- «Manejar integrantes» en un equipo podía sumar por la tabla a una persona
-- inactiva.
--
-- La excepción pasa a `private.has_org_roster_rights(org)`: Administración,
-- el Responsable de Programa y el «asignar» suelto de la organización. Es la
-- misma regla que `can_edit_team_list` usa para la nómina, y cubre a quien
-- llama `create_directory_person` (security invoker, que exige «asignar»)
-- con una persona inactiva y equipo. Nadie gana acceso: solo se estrecha la
-- excepción, sin tocar datos.
--
-- Reversión: re-crear la política con el cuerpo de 20270106130000.

drop policy insert_rows on public.team_memberships;
create policy insert_rows on public.team_memberships for insert to authenticated
  with check (
    private.can_edit_team_list(org_id, team_id)
    and (private.has_org_roster_rights(org_id) or private.roster_person_active(org_id, person_id))
  );
