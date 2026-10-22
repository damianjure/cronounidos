-- Ola 2 · T5: reminders for pending assignments and notices to planning.

-- Who plans for an assignment: org-wide planning or administration, or
-- `assign` on the assignment's team. Approved accounts only; never the actor.
create function private.planner_recipients(p_org uuid, p_team uuid, p_actor uuid)
returns table (user_id uuid)
language sql stable security definer set search_path = '' as $$
  select distinct g.subject_user_id
  from public.permission_grants g
  join public.memberships ms
    on ms.org_id = g.org_id and ms.user_id = g.subject_user_id and ms.status = 'approved'
  join public.profiles pr
    on pr.user_id = g.subject_user_id and pr.approved_at is not null
  where g.org_id = p_org
    and ((g.permission in ('plan', 'administer') and g.team_id is null)
      or (g.permission = 'assign' and (g.team_id is null or g.team_id = p_team)))
    and g.subject_user_id is distinct from p_actor
$$;

-- Payload for planning: the current plan (draft, else published) plus the
-- person's directory name. Never notes nor the unavailability note.
create function private.planner_notice_payload(p_assignment uuid)
returns table (org_id uuid, meeting_id uuid, team_id uuid, payload jsonb)
language sql stable security definer set search_path = '' as $$
  select m.org_id, m.id, coalesce(p.team_id, a.team_id, anchor.team_id),
    jsonb_strip_nulls(jsonb_build_object(
      'title', coalesce(r.title, m.title),
      'date', coalesce(r.local_date, m.date)::text,
      'time', to_char(coalesce(r.start_local_time, m.start_local_time), 'HH24:MI'),
      'team', t.name,
      'role', ro.name,
      'person', concat(pe.first_name, ' ', pe.last_name)))
  from public.assignments a
  join public.meetings m on m.id = a.meeting_id
  join public.people pe on pe.id = a.person_id
  left join public.meeting_revisions r
    on r.id = coalesce(m.draft_revision_id, m.published_revision_id)
  left join public.meeting_required_positions p on p.id = a.position_id
  left join public.meeting_blocks anchor on anchor.id = a.block_id
  left join public.teams t on t.id = coalesce(p.team_id, a.team_id, anchor.team_id)
  left join public.roles ro on ro.id = coalesce(p.role_id, a.role_id)
  where a.id = p_assignment and m.status not in ('finished', 'cancelled')
$$;

-- Daily: pending assignments in published meetings within three days get
-- one reminder each.
create function private.send_assignment_reminders()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  sent integer;
begin
  insert into public.assignment_notifications
    (org_id, user_id, meeting_id, assignment_id, kind, payload_json)
  select m.org_id, v.user_id, m.id, v.assignment_id, 'reminder_pending', v.payload
  from public.meetings m
  join public.meeting_revisions r on r.id = m.published_revision_id
  cross join lateral private.notice_visible_assignments(m.id) v
  join public.assignments a on a.id = v.assignment_id
  where m.status = 'published'
    and coalesce(r.local_date, m.date) between current_date and current_date + 3
    and v.approved and a.status = 'pending'
    and not exists (
      select 1 from public.assignment_notifications n
      where n.assignment_id = v.assignment_id and n.user_id = v.user_id
        and n.kind = 'reminder_pending');
  get diagnostics sent = row_count;
  return sent;
end
$$;

create function private.notify_unavailable_response()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.assignment_notifications
    (org_id, user_id, meeting_id, assignment_id, kind, payload_json)
  select p.org_id, rcpt.user_id, p.meeting_id, new.id,
    'planner_unavailable_response', p.payload
  from private.planner_notice_payload(new.id) p
  cross join lateral private.planner_recipients(p.org_id, p.team_id, auth.uid()) rcpt;
  return null;
end
$$;
create trigger notify_unavailable_response
  after update of status on public.assignments
  for each row
  when (new.status = 'unavailable' and old.status is distinct from 'unavailable')
  execute function private.notify_unavailable_response();

-- A newly marked range that overlaps current assignments warns planning.
-- An unread notice for the same assignment is not repeated.
create function private.notify_unavailability_conflict()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.assignment_notifications
    (org_id, user_id, meeting_id, assignment_id, kind, payload_json)
  select p.org_id, rcpt.user_id, p.meeting_id, a.id,
    'planner_unavailability_conflict', p.payload
  from public.assignments a
  join public.meetings m on m.id = a.meeting_id
  left join public.meeting_revisions r
    on r.id = coalesce(m.draft_revision_id, m.published_revision_id)
  cross join lateral private.planner_notice_payload(a.id) p
  cross join lateral private.planner_recipients(p.org_id, p.team_id, auth.uid()) rcpt
  where a.org_id = new.org_id and a.person_id = new.person_id
    and a.replaced_by_id is null and a.status <> 'unavailable'
    and coalesce(r.local_date, m.date) between new.starts_on and new.ends_on
    and not exists (
      select 1 from public.assignment_notifications n
      where n.assignment_id = a.id and n.user_id = rcpt.user_id
        and n.kind = 'planner_unavailability_conflict' and n.read_at is null);
  return null;
end
$$;
create trigger notify_unavailability_conflict
  after insert on public.person_unavailability
  for each row execute function private.notify_unavailability_conflict();

revoke all on function private.planner_recipients(uuid, uuid, uuid),
  private.planner_notice_payload(uuid),
  private.send_assignment_reminders(),
  private.notify_unavailable_response(),
  private.notify_unavailability_conflict()
  from public, anon, authenticated;

-- Embedded SQL test engines do not ship pg_cron. Real Supabase environments
-- must expose it and be checked for this job after push. 12:00 UTC = 09:00 ART.
do $$
begin
  if exists (select 1 from pg_catalog.pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('crono-unidos-assignment-reminders', '0 12 * * *',
      'select private.send_assignment_reminders()');
  else
    raise notice 'pg_cron unavailable: assignment reminders are NOT scheduled.';
  end if;
end $$;
