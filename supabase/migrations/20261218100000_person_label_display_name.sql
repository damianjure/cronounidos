-- Decisión del propietario (29/11/2026) · avisos e historial muestran el nombre
-- real de quien actuó, no «Administración».
--
-- private.person_label(p_org, p_user) devolvía NULL cuando la cuenta todavía no
-- tenía fila en public.people, así que save_member_access,
-- cancel_invitation_offer, set_team_responsible, remove_team_member e
-- invitation_history caían a 'Administración'. Ahora, sin nombre en people, cae
-- a profiles.display_name —el nombre que la cuenta eligió— salvo que esté vacío
-- o sea el texto por defecto de las cuentas nuevas, «Nueva cuenta»
-- (20261014033407_foundation.sql:53).
--
-- Misma firma, misma volatilidad (stable), security definer y search_path
-- vacío. El nombre de public.people sigue ganando cuando existe: para quien ya
-- tiene fila en people la función devuelve lo mismo que antes.
-- private.team_manager_label no cambia: ahí «Administración» significa quién
-- gestiona el equipo, no la persona que actuó.
--
-- Idempotente (create or replace); los grants no cambian.
-- Reversa: create or replace function private.person_label(uuid, uuid) con la
-- definición de 20261030110000_music_library.sql:82-87.
create or replace function private.person_label(p_org uuid, p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select btrim(pe.first_name || ' ' || coalesce(pe.last_name, ''))
       from public.profiles pr
       join public.people pe on pe.id = pr.person_id and pe.org_id = p_org
      where pr.user_id = p_user),
    (select nullif(btrim(pr.display_name), '')
       from public.profiles pr
      where pr.user_id = p_user and btrim(pr.display_name) not in ('', 'Nueva cuenta')))
$$;
revoke all on function private.person_label(uuid, uuid) from public, anon;
