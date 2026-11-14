-- V2 · E21 T4: caducidad de avisos operativos (política A, propietario 13/11/2026;
-- acta L824). Los avisos operativos vinculados a una reunión se retiran 48 horas
-- después de su cierre efectivo (meetings.closed_at, con la reunión en
-- 'finished'); si se cancela, 48 horas después de la cancelación. Una reunión
-- que no se cerró ni se canceló conserva los suyos. Una reunión reanudada
-- (vuelve a 'running') deja de estar 'finished' y también los conserva.
--
-- Solo se borran filas de public.assignment_notifications de los tipos listados
-- abajo. NO se tocan: historial ni auditoría, invitaciones, notas, mensajes,
-- feedback, observaciones, pedidos, cuentas ni avisos sin reunión.

-- La reunión no guardaba cuándo se canceló: una columna aditiva, fijada por un
-- trigger cuando status pasa a 'cancelled' (la rutina de cancelación no cambia).
alter table public.meetings add column cancelled_at timestamptz;
-- Las ya canceladas no tienen fecha real: cuentan desde esta migración, así sus
-- avisos duran 48 h más y no desaparecen de golpe al aplicarla.
update public.meetings set cancelled_at = now() where status = 'cancelled' and cancelled_at is null;

create function private.stamp_meeting_cancelled() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    new.cancelled_at := clock_timestamp();
  elsif new.status is distinct from 'cancelled' then
    new.cancelled_at := null;
  end if;
  return new;
end $$;
revoke all on function private.stamp_meeting_cancelled() from public, anon, authenticated;
create trigger stamp_meeting_cancelled before update of status on public.meetings
  for each row execute function private.stamp_meeting_cancelled();

-- Tipos «operativos vinculados a una reunión»: lo que avisa de una asignación, un
-- cambio de horario, la reunión en vivo, un reemplazo, un recordatorio, una tarea
-- o un material de esa reunión. Se compara como texto para no depender del orden
-- de los valores del enum. Quedan fuera a propósito: note_received, note_reply
-- (contenido de notas), feedback_mention y meeting_observation (feedback y
-- observaciones), invitation_*, rehearsal_team_withdrawn y request_* (invitaciones
-- y pedidos), responsible_*, member_removed, team_*, access_reduced,
-- suspension_review, team_lead_suspended, primary_function_changed, faculties_summary, area_reset y
-- program_teams_managed (cuentas y equipos, no una reunión), y review_pending y
-- lyrics_review_pending (pendientes de trabajo: se resuelven, no caducan por
-- fecha). Un aviso sin reunión (meeting_id nulo, p. ej. de una reunión de equipo)
-- nunca caduca por esta vía.
create function private.expire_operational_notices(p_now timestamptz default clock_timestamp())
returns integer language plpgsql security definer set search_path = '' as $$
declare v_removed integer;
begin
  delete from public.assignment_notifications n
   using public.meetings m
   where m.org_id = n.org_id and m.id = n.meeting_id
     and n.kind::text = any (array[
       'assigned', 'removed', 'meeting_cancelled', 'schedule_changed', 'meeting_closed',
       'live_interrupted', 'live_message', 'live_resumed', 'live_replacement_needed',
       'live_replacement_proposed', 'live_replacement_accepted', 'replacement_needed',
       'reminder_pending', 'swap_rejected', 'planner_swap_request',
       'planner_unavailability_conflict', 'planner_unavailable_response',
       'task_assigned', 'task_cancelled', 'task_needs_responsible', 'task_overdue',
       'task_reactivated', 'task_reminder', 'task_removed', 'task_reset',
       'task_responsible_declined', 'task_responsible_offer',
       'material_new', 'repertoire_shared', 'lyrics_updated', 'review_returned'])
     and ((m.status = 'finished' and m.closed_at is not null and m.closed_at <= p_now - interval '48 hours')
       or (m.status = 'cancelled' and m.cancelled_at is not null and m.cancelled_at <= p_now - interval '48 hours'));
  get diagnostics v_removed = row_count;
  return v_removed;
end $$;
revoke all on function private.expire_operational_notices(timestamptz) from public, anon, authenticated;

-- Entornos sin pg_cron (los motores SQL embebidos de las pruebas, y cualquier base
-- que no lo ofrezca): no se programa nada y los avisos NO caducan, que es el lado
-- seguro (no se borra de más). Verificar el trabajo programado después de aplicar.
do $$
begin
  if exists (select 1 from pg_catalog.pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('crono-unidos-notice-expiry', '17 * * * *', 'select private.expire_operational_notices()');
  else
    raise notice 'pg_cron unavailable: operational notices will NOT expire. Verify deployment gate before production.';
  end if;
end $$;
