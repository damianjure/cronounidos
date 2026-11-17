-- «Respuestas» assignment card (owner request 16/11/2026, wireframe 1b):
--   1. an optional note from whoever runs the team, written on the assignment;
--   2. «Aún no lo sé» (status `unsure`, added by 20261206090000), which keeps
--      counting as PENDING everywhere a count of «what still waits» is shown,
--      and gets two reminders: 7 and 2 days before the meeting.
-- Nothing here widens who can read an assignment: the note lives in a column of
-- public.assignments, whose read policy (read_assignments) already limits it to
-- the assigned person and those who can `assign` or `confirm` for the team.

-- 1. The note --------------------------------------------------------------------
alter table public.assignments add column manager_note text;
alter table public.assignments add constraint assignments_manager_note_check
  check (manager_note is null or char_length(manager_note) between 1 and 300);

-- Who writes it: whoever can `assign` for the assignment's team (Responsable of
-- that team, Programa/Producción, Admin). The assigned person cannot write it.
-- Same meeting rules as the rest of the staffing: not on a closed meeting, not on
-- an assignment that was already replaced.
create function public.set_assignment_note(p_assignment uuid, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.assignments; m public.meetings; note text := nullif(btrim(p_note), '');
begin
  if auth.uid() is null then raise exception 'Forbidden'; end if;
  select * into a from public.assignments where id = p_assignment;
  if a.id is null or not private.assignment_can(a.id, 'assign') then raise exception 'Forbidden'; end if;
  select * into m from public.meetings
    where id = a.meeting_id and private.rehearsal_ok(id) for update;
  if m.id is null then raise exception 'Forbidden'; end if;
  if m.status in ('finished', 'cancelled') then raise exception 'Meeting closed'; end if;
  if char_length(coalesce(note, '')) > 300 then raise exception 'Note too long'; end if;
  select * into a from public.assignments where id = p_assignment for update;
  if a.replaced_by_id is not null then raise exception 'Assignment no longer current'; end if;
  update public.assignments set manager_note = note
    where id = a.id and manager_note is distinct from note;
end $$;
revoke all on function public.set_assignment_note(uuid, text) from public, anon;
grant execute on function public.set_assignment_note(uuid, text) to authenticated;

-- 2. «Aún no lo sé» reminders ------------------------------------------------------
-- One in-app reminder per (assignment, person, stage): 7 days before the meeting
-- and 2 days before. It reuses the `reminder_pending` notice with `reminder:
-- 'unsure'` in its payload (the existing notice, other text), and the existing
-- daily job (`private.send_assignment_reminders`, 09:00 Buenos Aires) runs it, so
-- no new job or queue exists. A person who answers «Aún no lo sé» when the meeting
-- is already less than 7 days away gets the first reminder right then (trigger
-- below) instead of waiting for the next day's job. As with the existing reminder,
-- a meeting that starts in less than 24 hours gets none, and nothing is sent twice.
create function private.send_unsure_reminders(p_assignment uuid default null)
returns integer language plpgsql security definer set search_path = '' as $$
declare sent integer; today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  insert into public.assignment_notifications
    (org_id, user_id, meeting_id, assignment_id, kind, payload_json)
  select d.org_id, d.user_id, d.meeting_id, d.assignment_id, 'reminder_pending',
    d.payload || jsonb_build_object('reminder', 'unsure', 'stage', d.stage, 'daysLeft', d.days)
  from (
    select m.org_id, m.id meeting_id, v.user_id, v.assignment_id, v.payload,
      coalesce(r.local_date, m.date) - today as days,
      case when coalesce(r.local_date, m.date) - today <= 2 then 2 else 7 end as stage
    from public.meetings m
    join public.meeting_revisions r on r.id = m.published_revision_id
    cross join lateral private.notice_visible_assignments(m.id) v
    join public.assignments a on a.id = v.assignment_id
    where m.status = 'published' and v.approved and a.status = 'unsure'
      and (p_assignment is null or a.id = p_assignment)
      and coalesce(r.local_date, m.date) between today and today + 7
      and (r.scheduled_start is null or r.scheduled_start >= now() + interval '24 hours')
  ) d
  where not exists (
    select 1 from public.assignment_notifications n
    where n.assignment_id = d.assignment_id and n.user_id = d.user_id
      and n.kind = 'reminder_pending' and n.payload_json ->> 'reminder' = 'unsure'
      and n.payload_json ->> 'stage' = d.stage::text);
  get diagnostics sent = row_count;
  return sent;
end $$;
revoke all on function private.send_unsure_reminders(uuid) from public, anon, authenticated;

create function private.notify_unsure_response() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.send_unsure_reminders(new.id);
  return null;
end $$;
revoke all on function private.notify_unsure_response() from public, anon, authenticated;
create trigger notify_unsure_response
  after update of status on public.assignments
  for each row
  when (new.status = 'unsure' and old.status is distinct from 'unsure')
  execute function private.notify_unsure_response();

-- 3. Redefine the existing functions from their CURRENT text -------------------------
-- (pg_get_functiondef: parameters, security definer, search_path, owner and grants
-- stay as they are; every replacement must apply or the migration fails.)
do $do$
declare r record; fid oid; def text; patched text;
begin
  for r in select * from (values
    -- «Aún no lo sé» is a valid current status for an assignment being answered.
    ('public', 'respond_assignments',
      $a$x->>'status' not in ('pending','confirmed','unavailable')$a$,
      $a$x->>'status' not in ('pending','confirmed','unavailable','unsure')$a$),
    -- The card reads the note and whether the viewer may edit it.
    ('public', 'get_meeting_confirmations',
      $a$'status',a.status,'respondedAt',a.responded_at,$a$,
      $a$'status',a.status,'respondedAt',a.responded_at,'note',a.manager_note,'canEditNote',private.assignment_can(a.id,'assign'),$a$),
    -- Writing a note is not a status change: it leaves no history row.
    ('private', 'audit_assignment',
      $a$insert into public.assignment_events(org_id,assignment_id,event,actor_user_id,details_json)$a$,
      $a$if tg_op='UPDATE' and (to_jsonb(new)-'manager_note')=(to_jsonb(old)-'manager_note') then return new;end if;
 insert into public.assignment_events(org_id,assignment_id,event,actor_user_id,details_json)$a$),
    -- The note travels in the assignment notice (frozen at creation, like the rest).
    ('private', 'notice_visible_assignments',
      $a$'songs', blk.songs))$a$,
      $a$'songs', blk.songs,
      'note', a.manager_note))$a$),
    -- The existing daily reminder also runs the «Aún no lo sé» ones, and its
    -- «once per assignment» check ignores those.
    ('private', 'send_assignment_reminders',
      $a$and n.kind = 'reminder_pending');$a$,
      $a$and n.kind = 'reminder_pending'
        and n.payload_json ->> 'reminder' is null);$a$),
    ('private', 'send_assignment_reminders',
      $a$return sent;$a$,
      $a$sent := sent + private.send_unsure_reminders();
  return sent;$a$),
    -- «Aún no lo sé» keeps counting as pending.
    ('public', 'get_live_snapshot',
      $a$and a.status='pending'$a$,
      $a$and a.status in ('pending','unsure')$a$),
    ('public', 'calendar_overview',
      $a$count(*) filter(where a.status='pending')$a$,
      $a$count(*) filter(where a.status in ('pending','unsure'))$a$),
    ('public', 'people_matrix',
      $a$mine.status = 'pending'$a$,
      $a$mine.status in ('pending','unsure')$a$),
    -- The team editor's schema only knows three statuses: there it reads as pending.
    ('public', 'get_team_block_responsibles',
      $a$'status', a.status)$a$,
      $a$'status', case when a.status = 'unsure' then 'pending' else a.status::text end)$a$)
  ) as v(sch, fname, old_text, new_text)
  loop
    select p.oid into fid from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
      where n.nspname = r.sch and p.proname = r.fname;
    if fid is null then raise exception '%.%: function not found', r.sch, r.fname; end if;
    def := pg_catalog.pg_get_functiondef(fid);
    patched := replace(def, r.old_text, r.new_text);
    if patched = def then raise exception '%.%: anchor not found (%)', r.sch, r.fname, left(r.old_text, 40); end if;
    execute patched;
  end loop;
end
$do$;
