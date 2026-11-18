-- Aviso a Producción: alguien sigue en «Aún no lo sé» a 2 días de la reunión.
-- Reutiliza el mecanismo de los avisos `planner_*` y el trabajo diario de
-- recordatorios (private.send_assignment_reminders, 09:00 Buenos Aires): no hay
-- cola nueva. Los destinatarios son los mismos que reciben `planner_*`
-- (private.planner_recipients): administración o planificación de toda la
-- organización, y quien tiene `assign` en general o para el equipo del puesto.
-- No se amplía ninguna lectura: el aviso va a la bandeja de cada destinatario
-- (RLS propia de assignment_notifications) y su contenido es el de
-- private.planner_notice_payload: título, fecha, hora, equipo, puesto y nombre de
-- la persona; nunca la nota del encargado ni el motivo.
-- Una sola vez por asignación y destinatario (la reunión va implícita en la
-- asignación). No sale si la persona ya respondió (solo `unsure`), si la
-- asignación fue reemplazada, si la reunión no está publicada, si faltan más de
-- 2 días o si empieza en menos de 24 h.
create function private.send_planner_unsure_notices()
returns integer language plpgsql security definer set search_path = '' as $$
declare sent integer; today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  insert into public.assignment_notifications
    (org_id, user_id, meeting_id, assignment_id, kind, payload_json)
  select p.org_id, rcpt.user_id, p.meeting_id, a.id, 'planner_unsure_pending',
    -- The published plan, not a draft: this notice is about what people were told.
    p.payload || jsonb_build_object('daysLeft', coalesce(r.local_date, m.date) - today,
      'title', coalesce(r.title, m.title),
      'date', coalesce(r.local_date, m.date)::text,
      'time', to_char(coalesce(r.start_local_time, m.start_local_time), 'HH24:MI'))
  from public.assignments a
  join public.meetings m on m.id = a.meeting_id
  join public.meeting_revisions r on r.id = m.published_revision_id
  cross join lateral private.planner_notice_payload(a.id) p
  cross join lateral private.planner_recipients(p.org_id, p.team_id, null) rcpt
  where m.status = 'published' and a.status = 'unsure' and a.replaced_by_id is null
    and coalesce(r.local_date, m.date) between today and today + 2
    and (r.scheduled_start is null or r.scheduled_start >= now() + interval '24 hours')
    and not exists (
      select 1 from public.assignment_notifications n
      where n.assignment_id = a.id and n.user_id = rcpt.user_id
        and n.kind = 'planner_unsure_pending');
  get diagnostics sent = row_count;
  return sent;
end $$;
revoke all on function private.send_planner_unsure_notices() from public, anon, authenticated;

do $do$
declare r record; fid oid; def text; patched text;
begin
  for r in select * from (values
    ('private', 'send_assignment_reminders',
      $a$sent := sent + private.send_unsure_reminders();$a$,
      $a$sent := sent + private.send_unsure_reminders() + private.send_planner_unsure_notices();$a$),
    -- Like the other operational notices, it expires 48 h after the meeting closes.
    ('private', 'expire_operational_notices',
      $a$'planner_unavailability_conflict', 'planner_unavailable_response',$a$,
      $a$'planner_unavailability_conflict', 'planner_unavailable_response', 'planner_unsure_pending',$a$)
  ) as v(sch, fname, old_text, new_text)
  loop
    select p.oid into fid from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
      where n.nspname = r.sch and p.proname = r.fname;
    if fid is null then raise exception '%.%: function not found', r.sch, r.fname; end if;
    def := pg_catalog.pg_get_functiondef(fid);
    patched := replace(def, r.old_text, r.new_text);
    if patched = def then raise exception '%.%: anchor not found', r.sch, r.fname; end if;
    execute patched;
  end loop;
end
$do$;
