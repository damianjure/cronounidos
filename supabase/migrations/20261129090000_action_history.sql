-- V2 · E21 T1: historial de acciones, SOLO LECTURA (política A, propietario 13/11/2026).
-- Une los registros de cambios que ya existen; no crea tablas ni triggers ni
-- ninguna ruta de borrado (P16: el borrado del historial queda diferido).
--
-- Quién lee (acta L2195): Administración de la organización lo ve completo; cada
-- Responsable de equipo ve solo las filas de los equipos que lidera. Las fuentes
-- sin equipo (en vivo, invitados, cuentas, notas, letras) son solo de
-- Administración. Una fila ligada a un ensayo de equipo respeta la misma audiencia
-- que ya aplican esas tablas (private.rehearsal_ok) para quien no es Administración.
--
-- Qué NO devuelve (nunca): cuerpo ni motivos de notas, notas de participación,
-- resúmenes de cambios en vivo, datos de invitados, texto de letras, motivos de
-- tareas ni el JSON crudo de ningún registro. Solo tipo de acción, autor, fecha,
-- equipo, reunión y un detalle corto con valores de estado.
create function public.action_history(
  p_org uuid,
  p_team uuid default null,
  p_source text default null,
  p_actor uuid default null,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_limit integer default 50,
  p_offset integer default 0
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_admin boolean;
  v_led uuid[] := '{}';
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_result jsonb;
begin
  if auth.uid() is null then raise exception 'Forbidden'; end if;
  v_admin := private.can(p_org, 'administer');
  if not v_admin then
    v_led := coalesce(array(select private.led_teams(p_org)), '{}');
    if cardinality(v_led) = 0 then raise exception 'Forbidden'; end if;
    if p_team is not null and p_team <> all (v_led) then raise exception 'Forbidden'; end if;
  end if;

  with ev as (
    -- asignaciones: confirmación, cambio, reemplazo, baja de equipo
    select e.at, 'assignments'::text as source, e.event as kind, e.id::text as ref,
           coalesce(a.team_id, pos.team_id, blk.team_id) as team_id, a.meeting_id,
           e.actor_user_id, pe.first_name || ' ' || pe.last_name as subject,
           jsonb_strip_nulls(jsonb_build_object('status',
             case when e.details_json ->> 'status' ~ '^[a-z_]{1,20}$' then e.details_json ->> 'status' end)) as detail
      from public.assignment_events e
      join public.assignments a on a.org_id = e.org_id and a.id = e.assignment_id
      left join public.meeting_required_positions pos on pos.id = a.position_id
      left join public.meeting_blocks blk on blk.id = a.block_id
      left join public.people pe on pe.org_id = a.org_id and pe.id = a.person_id
     where e.org_id = p_org
    union all
    select r.at, 'removals', 'member_removed', r.id::text, r.team_id, null::uuid, r.removed_by,
           pe.first_name || ' ' || pe.last_name,
           jsonb_build_object('removedAssignments', r.removed_assignments)
      from public.team_member_removals r
      left join public.people pe on pe.org_id = r.org_id and pe.id = r.person_id
     where r.org_id = p_org
    union all
    select f.at, 'faculties', f.action, f.id::text, f.team_id, null::uuid, f.actor_user_id,
           pu.display_name, jsonb_build_object('faculty', f.faculty)
      from private.member_faculty_events f
      left join public.profiles pu on pu.user_id = f.user_id
     where f.org_id = p_org
    union all
    select t.created_at, 'tasks', t.kind, t.id::text, t.team_id, t.meeting_id, t.actor_user_id, null, '{}'::jsonb
      from public.area_task_events t
     where t.org_id = p_org
    union all
    select i.at, 'rehearsals', i.event, i.id::text, i.team_id, i.meeting_id, i.actor_user_id, null, '{}'::jsonb
      from public.rehearsal_invitation_events i
     where i.org_id = p_org
    union all
    select pr.at, 'participation', 'state_recorded', pr.sequence::text, pr.team_id, pr.meeting_id, pr.actor_user_id,
           pe.first_name || ' ' || pe.last_name,
           jsonb_strip_nulls(jsonb_build_object('previous', pr.previous_state, 'state', pr.state))
      from private.participation_events pr
      left join public.people pe on pe.org_id = pr.org_id and pe.id = pr.person_id
     where pr.org_id = p_org
    -- solo Administración (sin equipo) ------------------------------------------------
    union all
    select l.at, 'live', l.command, l.meeting_id::text || ':' || l.request_id::text, null::uuid, l.meeting_id,
           l.actor_user_id, null, '{}'::jsonb
      from private.meeting_live_events l join public.meetings m on m.id = l.meeting_id
     where m.org_id = p_org
    union all
    select c.at, 'live', 'control_' || c.action, 'c' || c.id::text, null::uuid, c.meeting_id, c.user_id, null, '{}'::jsonb
      from private.live_control_events c join public.meetings m on m.id = c.meeting_id
     where m.org_id = p_org
    union all
    select lc.at, 'live', 'changes_' || lc.kind, 'x' || lc.id::text, null::uuid, lc.meeting_id, lc.actor_user_id, null, '{}'::jsonb
      from private.live_change_events lc join public.meetings m on m.id = lc.meeting_id
     where m.org_id = p_org
    union all
    select pa.at, 'participants', pa.event, 'p' || pa.sequence::text, null::uuid, pa.meeting_id, pa.actor_user_id, null, '{}'::jsonb
      from private.participant_events pa
     where pa.org_id = p_org
    union all
    select s.at, 'accounts', s.status, 's' || s.id::text, null::uuid, null::uuid, s.actor_user_id, pu.display_name,
           jsonb_build_object('affectedAssignments', s.affected_assignments)
      from public.account_status_events s
      left join public.profiles pu on pu.user_id = s.user_id
     where s.org_id = p_org
    union all
    select n.created_at, 'notes', n.kind, 'n' || n.id::text, null::uuid, null::uuid, null::uuid, pu.display_name, '{}'::jsonb
      from public.team_note_access_events n
      left join public.profiles pu on pu.user_id = n.user_id
     where n.org_id = p_org
    union all
    select h.changed_at, 'lyrics', 'lyrics_changed', 'y' || h.id::text, null::uuid, null::uuid, h.changed_by, so.title, '{}'::jsonb
      from private.song_lyrics_history h
      left join public.songs so on so.id = h.song_id
     where h.org_id = p_org
  ),
  vis as (
    select ev.* from ev
     where (v_admin or ev.team_id = any (v_led))
       and (v_admin or ev.meeting_id is null or private.rehearsal_ok(ev.meeting_id))
       and (p_team is null or ev.team_id = p_team)
       and (p_source is null or ev.source = p_source)
       and (p_actor is null or ev.actor_user_id = p_actor)
       and (p_from is null or ev.at >= p_from)
       and (p_to is null or ev.at <= p_to)
  ),
  page as (
    select * from vis order by at desc, source, ref limit v_limit offset v_offset
  )
  select jsonb_build_object(
    'total', (select count(*) from vis),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
          'at', pg.at, 'source', pg.source, 'kind', pg.kind,
          'teamId', pg.team_id, 'teamName', t.name,
          'meetingId', pg.meeting_id, 'meetingTitle', m.title, 'meetingDate', m.date,
          'actorId', pg.actor_user_id, 'actorName', pa.display_name,
          'subject', pg.subject, 'detail', pg.detail)
        order by pg.at desc, pg.source, pg.ref)
        from page pg
        left join public.teams t on t.id = pg.team_id
        left join public.meetings m on m.id = pg.meeting_id
        left join public.profiles pa on pa.user_id = pg.actor_user_id), '[]'::jsonb))
    into v_result;
  return v_result;
end $$;
revoke all on function public.action_history(uuid, uuid, text, uuid, timestamptz, timestamptz, integer, integer) from public, anon;
grant execute on function public.action_history(uuid, uuid, text, uuid, timestamptz, timestamptz, integer, integer) to authenticated;
