-- Revisión RLS del 10/12/2026: `/personas` decidía si mostrar «Agregar» y
-- «Quitar» con «asignar» del equipo, pero la base decide con
-- `private.can_edit_team_list` (asignar de la organización, Responsable del
-- equipo, o Integrante con «Manejar integrantes»). Mostraba botones que
-- fallaban y rechazaba a quien la base sí deja.
--
-- Esta función deja que la pantalla le pregunte a la base en vez de copiar la
-- regla. Es `security invoker` y responde solo por quien llama (igual que
-- `has_permission`): no revela nada de otras personas.
--
-- Reversión: drop function public.can_edit_team_list(uuid, uuid);

create function public.can_edit_team_list(p_org uuid, p_team uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select coalesce(private.can_edit_team_list(p_org, p_team), false)
$$;
revoke all on function public.can_edit_team_list(uuid, uuid) from public, anon;
grant execute on function public.can_edit_team_list(uuid, uuid) to authenticated;
