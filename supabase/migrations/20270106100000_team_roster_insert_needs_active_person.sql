-- Auditoría de permisos del 10/12/2026: la política de inserción de
-- `team_memberships` solo pedía poder editar la nómina del equipo. Quien tenía
-- «Manejar integrantes» podía sumar por la tabla a una persona inactiva, algo
-- que `add_team_members` rechaza con «Invalid person».
--
-- La política NO se puede quitar: `create_directory_person` (la usa la app al
-- crear personas) es `security invoker` e inserta con los permisos de quien la
-- llama. Se agrega solo la condición que ya exige la función: persona activa.
--
-- Fuera de este cambio queda darle acceso a quien tiene cuenta: no se puede
-- expresar en una política y deja a la persona con menos acceso, no más.

create function private.roster_person_active(p_org uuid, p_person uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.people p where p.org_id = p_org and p.id = p_person and p.active)
$$;
revoke all on function private.roster_person_active(uuid, uuid) from public, anon;
grant execute on function private.roster_person_active(uuid, uuid) to authenticated;

drop policy insert_rows on public.team_memberships;
create policy insert_rows on public.team_memberships for insert to authenticated
  with check (private.can_edit_team_list(org_id, team_id) and private.roster_person_active(org_id, person_id));
