-- E18 T3 (S2) · Task reminders.
-- A pending task with a due date reminds its assigned people the day before at
-- 17:00 (Buenos Aires; T4 makes the hour a personal preference) and again when it
-- expires (after 23:59 of the due day). Reminders are grouped per person, kind
-- and due day, and never repeat: every (task, person, kind, due date) is claimed
-- once before it is sent. Done, cancelled, deleted or proposed tasks and
-- finished or cancelled meetings send nothing.

-- The hour (0-23) a person wants the eve reminder; T4 redefines it with the preference.
create function private.task_reminder_hour(p_user uuid) returns integer
language sql stable security definer set search_path = '' as $$ select 17 $$;
revoke all on function private.task_reminder_hour(uuid) from public, anon, authenticated;

create table private.area_task_reminders (
  task_id uuid not null,
  user_id uuid not null,
  kind text not null check (kind in ('eve', 'overdue')),
  due_date date not null,
  sent_at timestamptz not null default clock_timestamp(),
  primary key (task_id, user_id, kind, due_date)
);
alter table private.area_task_reminders enable row level security;
revoke all on private.area_task_reminders from public, anon, authenticated;

create function private.dispatch_task_reminders(p_now timestamptz default clock_timestamp()) returns integer
language plpgsql security definer set search_path = '' as $$
declare local_now timestamp := p_now at time zone 'America/Argentina/Buenos_Aires'; sent integer := 0; g record;
begin
  for g in
    with due as (
      select t.id task_id, t.title, t.due_date, t.meeting_id, t.org_id, pr.user_id,
        case when local_now >= (t.due_date + 1)::timestamp then 'overdue'
             when local_now >= (t.due_date - 1)::timestamp + make_interval(hours => private.task_reminder_hour(pr.user_id)) then 'eve'
        end kind
      from public.area_tasks t
      join public.meetings m on m.id = t.meeting_id and m.org_id = t.org_id and m.status not in ('cancelled', 'finished')
      join public.area_task_assignees a on a.task_id = t.id and a.org_id = t.org_id
      join public.profiles pr on pr.person_id = a.person_id and pr.org_id = t.org_id and pr.approved_at is not null
      join public.memberships ms on ms.org_id = t.org_id and ms.user_id = pr.user_id and ms.status = 'approved'
      join public.people pe on pe.id = a.person_id and pe.org_id = t.org_id and pe.active
      where t.status = 'active' and not t.done and t.due_date is not null
    ), fresh as (
      insert into private.area_task_reminders(task_id, user_id, kind, due_date)
      select task_id, user_id, kind, due_date from due where kind is not null
      on conflict do nothing
      returning task_id, user_id, kind, due_date
    )
    select d.user_id, d.kind, d.due_date, d.org_id, count(*) cnt,
      string_agg(d.title, ' · ' order by d.title) titles,
      (array_agg(d.meeting_id order by d.title))[1] meeting_id
    from fresh f join due d on d.task_id = f.task_id and d.user_id = f.user_id
    group by d.user_id, d.kind, d.due_date, d.org_id
  loop
    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    select g.org_id, g.user_id, g.meeting_id,
      case when g.kind = 'eve' then 'task_reminder' else 'task_overdue' end::public.assignment_notice_kind,
      jsonb_build_object('title', m.title, 'date', g.due_date::text, 'activity', g.titles, 'count', g.cnt)
    from public.meetings m where m.id = g.meeting_id;
    sent := sent + 1;
  end loop;
  return sent;
end $$;
revoke all on function private.dispatch_task_reminders(timestamptz) from public, anon, authenticated;

-- Who runs the team sets or clears the due date. Changing it schedules the reminders again.
create function public.set_area_task_due(p_task uuid, p_due date) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.area_tasks; m public.meetings; mid uuid;
begin
  select meeting_id into mid from public.area_tasks where id = p_task;
  if mid is null or auth.uid() is null then raise exception 'Forbidden'; end if;
  m := private.open_meeting(mid);
  select * into t from public.area_tasks where id = p_task for update;
  if t.id is null or t.status <> 'active' or not private.can_manage_area(t.org_id, t.team_id) then raise exception 'Forbidden'; end if;
  if t.due_date is not distinct from p_due then return; end if;
  update public.area_tasks set due_date = p_due, updated_at = now() where id = t.id;
  delete from private.area_task_reminders where task_id = t.id;
end $$;
revoke all on function public.set_area_task_due(uuid, date) from public, anon;
grant execute on function public.set_area_task_due(uuid, date) to authenticated;

-- Embedded SQL test engines do not ship pg_cron. Real Supabase environments
-- must expose this extension and must be checked for an active job after push.
do $$
begin
  if exists (select 1 from pg_catalog.pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('crono-unidos-task-reminders', '*/15 * * * *', 'select private.dispatch_task_reminders()');
  else
    raise notice 'pg_cron unavailable: task reminders are NOT scheduled. Verify deployment gate before production.';
  end if;
end $$;
