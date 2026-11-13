-- E18 T4 (S2, P12) · Personal hour for task reminders and the 24 h cut for
-- meeting reminders.
-- Only the preference: an hour 0-23 (Buenos Aires) for the «day before» reminder,
-- 17:00 when empty. Each person reads and writes their own.

alter table public.profiles add column if not exists task_reminder_hour smallint
  check (task_reminder_hour is null or task_reminder_hour between 0 and 23);

create or replace function private.task_reminder_hour(p_user uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce((select min(task_reminder_hour) from public.profiles where user_id = p_user), 17)
$$;

create function public.my_task_reminder_hour() returns integer
language sql stable security definer set search_path = '' as $$
  select case when auth.uid() is null then null else private.task_reminder_hour(auth.uid()) end
$$;

create function public.set_task_reminder_hour(p_hour integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Forbidden'; end if;
  if p_hour is not null and p_hour not between 0 and 23 then raise exception 'Invalid hour'; end if;
  update public.profiles set task_reminder_hour = p_hour where user_id = auth.uid();
end $$;
revoke all on function public.my_task_reminder_hour(), public.set_task_reminder_hour(integer) from public, anon;
grant execute on function public.my_task_reminder_hour(), public.set_task_reminder_hour(integer) to authenticated;

-- 24 h cut: a meeting that starts in less than 24 hours gets no new «confirm
-- your assignment» reminder. Everything else is the definition of
-- 20261022120100 unchanged (once per assignment, pending only, next 3 days).
create or replace function private.send_assignment_reminders()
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
    and (r.scheduled_start is null or r.scheduled_start >= now() + interval '24 hours')
    and v.approved and a.status = 'pending'
    and not exists (
      select 1 from public.assignment_notifications n
      where n.assignment_id = v.assignment_id and n.user_id = v.user_id
        and n.kind = 'reminder_pending');
  get diagnostics sent = row_count;
  return sent;
end
$$;
