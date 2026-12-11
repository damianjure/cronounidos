-- Corrige 20270106100000. Verificación independiente (10/12/2026): la política
-- que exige persona activa también rechaza el alta unificada de una persona
-- INACTIVA con equipo. `create_directory_person` es `security invoker`: inserta
-- la persona y su pertenencia con los permisos de quien la llama, y el
-- formulario deja desmarcar «Persona activa».
--
-- Quien llama a esa función ya exige «asignar» de la organización. La regla de
-- persona activa se mantiene para quien edita la nómina por otro camino (el
-- Responsable del equipo o un Integrante con «Manejar integrantes»), que era el
-- hueco original; con «asignar» de la organización la política vuelve a lo de
-- antes.
--
-- Reversión: re-crear la política con el cuerpo de 20270106100000.

drop policy insert_rows on public.team_memberships;
create policy insert_rows on public.team_memberships for insert to authenticated
  with check (
    private.can_edit_team_list(org_id, team_id)
    and (private.can(org_id, 'assign') or private.roster_person_active(org_id, person_id))
  );
