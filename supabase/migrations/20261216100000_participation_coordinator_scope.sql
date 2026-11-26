-- Plan 3.6 · registro de asistencia por equipo para Coordinación.
-- La autorización anterior (Administración / Responsable de su equipo) no
-- cambia. Solo se abre una segunda vía para equipos a cargo de Coordinación.
-- Reversa: en ambos RPC, quitar la rama can_coordinate_team_participation
-- y restaurar la guarda can_record_participation como única vía (definiciones
-- de 20261126110000 con los ajustes 20261126157000 y 20261204110000); luego
-- borrar el helper privado. Los registros y eventos ya guardados se conservan.

create function private.can_coordinate_team_participation(p_meeting uuid, p_team uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.meetings m
    left join public.meeting_live_state live on live.meeting_id = m.id and live.org_id = m.org_id
    where m.id = p_meeting and m.status in ('published', 'finished')
      and coalesce(live.revision_id, m.published_revision_id) is not null
      and private.is_member(m.org_id) and private.rehearsal_ok(m.id)
      and private.program_runs_team(m.org_id, p_team)
      -- meeting_has_team también considera bloques de borrador. Este permiso
      -- solo se apoya en puestos y en bloques del programa congelado/publicado.
      and (exists (select 1 from public.meeting_required_positions p
                   where p.meeting_id = m.id and p.org_id = m.org_id and p.team_id = p_team)
        or exists (select 1 from public.meeting_blocks b
                   where b.revision_id = coalesce(live.revision_id, m.published_revision_id)
                     and b.org_id = m.org_id and b.team_id = p_team))
      and not exists (
        select 1 from public.area_roles a
        join public.memberships ms on ms.org_id = a.org_id and ms.user_id = a.user_id and ms.status = 'approved'
        join public.profiles pr on pr.user_id = a.user_id and pr.approved_at is not null
        left join public.people pe on pe.id = pr.person_id and pe.org_id = a.org_id
        where a.org_id = m.org_id and a.team_id = p_team and a.level = 'responsible'
          and (pe.id is null or pe.active))
  )
$$;
revoke all on function private.can_coordinate_team_participation(uuid, uuid) from public, anon, authenticated;

-- Cambiar solo la guarda en las definiciones vigentes: las filas mostradas,
-- validación, bloqueo, auditoría y efectos en feedback siguen siendo los mismos.
do $migration$
declare
  rpc regprocedure;
  definition text;
  old_gate constant text := 'or not private.can_record_participation(m.org_id, p_team) then';
  new_gate constant text := 'or not (private.can_record_participation(m.org_id, p_team)
      or private.can_coordinate_team_participation(m.id, p_team)) then';
begin
  foreach rpc in array array[
    'public.list_participation(uuid, uuid)'::regprocedure,
    'public.set_participation(uuid, uuid, uuid, text, text)'::regprocedure
  ] loop
    definition := pg_catalog.pg_get_functiondef(rpc);
    if position(old_gate in definition) = 0 then
      raise exception 'Expected participation gate not found in %', rpc;
    end if;
    execute replace(definition, old_gate, new_gate);
  end loop;
end
$migration$;
revoke all on function public.list_participation(uuid, uuid), public.set_participation(uuid, uuid, uuid, text, text) from public, anon;
grant execute on function public.list_participation(uuid, uuid), public.set_participation(uuid, uuid, uuid, text, text) to authenticated;
