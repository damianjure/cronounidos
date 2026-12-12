-- Permisos 3b, screens. /personas showed «Gestionar equipo» and «Agregar rol»
-- on every team to whoever held a global `edit_roles`, although the database
-- (20270113100000) refuses it outside Programa and its teams for a
-- faculty-derived grant. Screens now ask the database the same question:
-- public.can_edit_roles_in(org, team); a null team asks about general roles.
-- Read only, false for anon, non-members and other organizations.
--
-- Reversion: drop function public.can_edit_roles_in(uuid, uuid).

create function public.can_edit_roles_in(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.can_edit_roles_in(p_org, p_team), false)
$$;
revoke all on function public.can_edit_roles_in(uuid, uuid) from public, anon;
grant execute on function public.can_edit_roles_in(uuid, uuid) to authenticated;
