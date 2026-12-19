-- Indicaciones en vivo para quien sirve en la reunión (recorrido 19/12/2026).
--
-- DECISIONS, «Indicaciones por área» (27/10/2026): en el vivo cada persona ve
-- la indicación general y la de su área. get_live_snapshot entregaba la general
-- solo a quien opera o planifica, y nunca entregaba las de block_indications.
--
-- Regla nueva, solo de lectura: la general la ve quien ya la ve en «Equipo»
-- (private.sees_any_area) o tiene una asignación vigente y no rechazada en esa
-- reunión; la de un equipo, quien ya la ve (private.can_see_area) o está
-- asignado con ese equipo. Leer la agenda sola sigue sin abrir ninguna.
-- Las notas de las partes no cambian.
--
-- Aditiva: no toca datos; create or replace conserva dueño y permisos.
-- Reversión: en get_live_snapshot volver a
-- `'liveNote',case when operator then b.live_note end,`, quitar
-- 'areaIndications' y borrar private.serves_in_live.

-- Devuelve si quien llama sirve en la reunión (p_team null: con cualquier equipo).
create or replace function private.serves_in_live(p_org uuid, p_meeting uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.is_member(p_org), false) and exists(
    select 1 from public.assignments a
    where a.org_id = p_org and a.meeting_id = p_meeting
      and a.person_id = private.my_person_id(p_org)
      and (p_team is null or a.team_id = p_team)
      and a.status <> 'unavailable'
      and private.confirmation_current(a.id))
$$;
revoke all on function private.serves_in_live(uuid, uuid, uuid) from public, anon, authenticated;

do $$
declare
  definition text := pg_catalog.pg_get_functiondef('public.get_live_snapshot(uuid)'::regprocedure);
  old_text text := '''liveNote'',case when operator then b.live_note end,';
  new_text text := '''liveNote'',case when operator or (select private.sees_any_area(m.org_id,m.id) or private.serves_in_live(m.org_id,m.id,null)) then b.live_note end,
 ''areaIndications'',coalesce((select jsonb_agg(jsonb_build_object(''team'',t.name,''body'',i.body) order by t.name)
   from public.block_indications i join public.teams t on t.id=i.team_id and t.org_id=m.org_id
   where i.meeting_id=m.id and i.org_id=m.org_id and i.block_key=b.client_key
     and (private.can_see_area(m.org_id,m.id,i.team_id) or private.serves_in_live(m.org_id,m.id,i.team_id))),''[]''::jsonb),';
begin
  -- Idempotente: si ya se aplicó, la definición trae la función y no hay nada que parchear.
  if position('private.serves_in_live' in definition) > 0 then
    return;
  end if;
  if (length(definition) - length(replace(definition, old_text, ''))) / length(old_text) <> 1 then
    raise exception 'Expected one live note in get_live_snapshot';
  end if;
  execute replace(definition, old_text, new_text);
end $$;
