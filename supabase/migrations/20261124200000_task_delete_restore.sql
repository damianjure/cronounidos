-- E18 T13 (S11) · Delete and restore tasks.
-- Deleting is for tasks created by mistake: the task leaves every list but its
-- row, people and history stay (status 'deleted'); the history keeps who deleted
-- it, when and why. Who deletes: Administración, the team Responsable and, with
-- no Responsable, the Responsable de Programa that runs it
-- (private.can_manage_faculties). Only Administración restores: the task comes
-- back pending with its assignments; the assignment of a person who is no longer
-- in the team waits for review (not reactivated, not responsible, gives no
-- access); reminders already past are not sent, the ones ahead are.
-- The legacy delete_area_task(uuid) now removes the same way (reason fixed), so
-- no path destroys the history.

alter table public.area_tasks add column if not exists deleted_at timestamptz;
alter table public.area_tasks add column if not exists deleted_by uuid references auth.users(id);
alter table public.area_tasks add column if not exists delete_reason text check (delete_reason is null or length(delete_reason) <= 300);
alter table public.area_tasks drop constraint if exists area_tasks_status_check;
alter table public.area_tasks add constraint area_tasks_status_check check (status in ('active', 'proposed', 'cancelled', 'deleted'));
alter table public.area_task_assignees add column if not exists review_pending boolean not null default false;

-- Deleted rows are readable only by Administración; cancelled ones by who runs the area.
drop policy if exists read_rows on public.area_tasks;
create policy read_rows on public.area_tasks for select to authenticated using (
  (private.can_see_area(org_id, meeting_id, team_id)
    and (status = 'active'
      or (status = 'cancelled' and (private.can_manage_faculties(org_id, team_id) or private.is_production(org_id)))))
  or (status = 'proposed' and private.can_see_area(org_id, meeting_id, team_id)
      and (private.can_manage_faculties(org_id, team_id) or private.is_production(org_id) or proposed_by = auth.uid()))
  or (status = 'proposed' and proposed_by = auth.uid() and private.is_member(org_id))
  or (status = 'deleted' and private.is_member(org_id) and private.can(org_id, 'administer')));

-- Reminders skip an assignment waiting for review.
create or replace function private.dispatch_task_reminders(p_now timestamptz default clock_timestamp()) returns integer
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
      where t.status = 'active' and not t.done and t.due_date is not null and not a.review_pending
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

-- A task assignment waiting for review gives no access to the area.
create or replace function private.has_task_access(p_org uuid, p_meeting uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_person_id(p_org) is not null, false) and exists(
    select 1 from public.area_tasks t
    join public.area_task_assignees a on a.task_id = t.id
    where t.org_id = p_org and t.meeting_id = p_meeting and t.team_id = p_team and t.status = 'active'
      and not a.review_pending
      and a.person_id = private.my_person_id(p_org))
$$;

create or replace function private.notify_task_people(p_task public.area_tasks, p_kind public.assignment_notice_kind, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select m.org_id, pr.user_id, m.id, p_kind,
    jsonb_strip_nulls(jsonb_build_object('title', m.title, 'date', m.date::text, 'team', t.name, 'activity', p_task.title, 'reason', p_reason))
  from public.area_task_assignees a
  join public.meetings m on m.id = p_task.meeting_id
  join public.teams t on t.id = p_task.team_id
  join public.profiles pr on pr.person_id = a.person_id and pr.org_id = m.org_id
  join public.memberships ms on ms.org_id = m.org_id and ms.user_id = pr.user_id and ms.status = 'approved'
  where a.task_id = p_task.id and not a.review_pending and pr.approved_at is not null and pr.user_id is distinct from auth.uid();
end $$;

create function private.remove_task(p_task uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.area_tasks; m public.meetings; mid uuid; r text := btrim(coalesce(p_reason, '')); person uuid;
begin
  select meeting_id into mid from public.area_tasks where id = p_task;
  if mid is null or auth.uid() is null then raise exception 'Forbidden'; end if;
  m := private.open_meeting(mid);
  select * into t from public.area_tasks where id = p_task for update;
  if t.id is null or not private.can_manage_faculties(t.org_id, t.team_id) then raise exception 'Forbidden'; end if;
  if t.status = 'deleted' then return; end if;
  if t.status = 'proposed' then raise exception 'Forbidden'; end if;
  if length(r) not between 1 and 300 then raise exception 'Invalid reason'; end if;
  update public.area_tasks set status = 'deleted', delete_reason = r, deleted_at = now(), deleted_by = auth.uid(), updated_at = now()
    where id = t.id;
  perform private.log_task_event(t, 'deleted', r, jsonb_build_object('wasStatus', t.status, 'wasDone', t.done));
  for person in select person_id from public.area_task_assignees where task_id = t.id and not review_pending loop
    perform private.notify_task(t.org_id, t.meeting_id, t.team_id, t.title, person, 'task_removed');
  end loop;
  perform private.recompute_area_state(t.org_id, t.meeting_id, t.team_id, false);
end $$;
revoke all on function private.remove_task(uuid, text) from public, anon, authenticated;

create function public.remove_area_task(p_task uuid, p_reason text) returns void
language sql security definer set search_path = '' as $$ select private.remove_task(p_task, p_reason) $$;

create or replace function public.delete_area_task(p_task uuid) returns void
language sql security definer set search_path = '' as $$ select private.remove_task(p_task, 'Quitada de la reunión') $$;

-- Reminders whose time already passed are marked as handled, so restoring
-- sends only the ones still ahead.
create function private.skip_past_reminders(p_task public.area_tasks) returns void
language plpgsql security definer set search_path = '' as $$
declare local_now timestamp := now() at time zone 'America/Argentina/Buenos_Aires';
begin
  if p_task.due_date is null then return; end if;
  insert into private.area_task_reminders(task_id, user_id, kind, due_date)
  select p_task.id, pr.user_id, k.kind, p_task.due_date
  from public.area_task_assignees a
  join public.profiles pr on pr.person_id = a.person_id and pr.org_id = a.org_id
  cross join lateral (values ('eve'), ('overdue')) k(kind)
  where a.task_id = p_task.id
    and ((k.kind = 'eve' and local_now >= (p_task.due_date - 1)::timestamp + make_interval(hours => private.task_reminder_hour(pr.user_id)))
      or (k.kind = 'overdue' and local_now >= (p_task.due_date + 1)::timestamp))
  on conflict do nothing;
end $$;
revoke all on function private.skip_past_reminders(public.area_tasks) from public, anon, authenticated;

create function public.restore_area_task(p_task uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.area_tasks; m public.meetings; mid uuid; had_resp_leave boolean;
begin
  select meeting_id into mid from public.area_tasks where id = p_task;
  if mid is null or auth.uid() is null then raise exception 'Forbidden'; end if;
  m := private.open_meeting(mid);
  select * into t from public.area_tasks where id = p_task for update;
  if t.id is null or not private.can(t.org_id, 'administer') then raise exception 'Forbidden'; end if;
  if t.status = 'active' then return; end if;
  if t.status <> 'deleted' then raise exception 'Forbidden'; end if;
  update public.area_tasks set status = 'active', done = false, done_at = null, done_by = null, done_by_production = false,
    delete_reason = null, deleted_at = null, deleted_by = null,
    cancel_reason = null, cancelled_at = null, cancelled_by = null, updated_at = now() where id = t.id;
  -- People who left the team: their assignment waits for review.
  select exists(select 1 from public.area_task_assignees a where a.task_id = t.id and a.is_responsible
      and not exists(select 1 from public.team_memberships tm where tm.org_id = t.org_id and tm.team_id = t.team_id and tm.person_id = a.person_id))
    into had_resp_leave;
  update public.area_task_assignees a set review_pending = true, is_responsible = false
    where a.task_id = t.id and not exists(select 1 from public.team_memberships tm where tm.org_id = t.org_id and tm.team_id = t.team_id and tm.person_id = a.person_id);
  if had_resp_leave then update public.area_tasks set needs_responsible = true where id = t.id; end if;
  perform private.skip_past_reminders((select x from public.area_tasks x where x.id = t.id));
  perform private.log_task_event(t, 'restored', null);
  perform private.recompute_area_state(t.org_id, t.meeting_id, t.team_id, true);
end $$;

revoke all on function public.remove_area_task(uuid, text), public.restore_area_task(uuid), public.delete_area_task(uuid) from public, anon;
grant execute on function public.remove_area_task(uuid, text), public.restore_area_task(uuid), public.delete_area_task(uuid) to authenticated;

-- list_area_prep (definition of 20261124090000) plus the deleted list (Administración) and review-pending assignees.
create or replace function public.list_area_prep(p_meeting uuid, p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; me uuid; manage boolean; prod boolean; st text; today date;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.can_see_area(m.org_id, m.id, p_team) then raise exception 'Forbidden'; end if;
  me := private.my_person_id(m.org_id);
  manage := private.can_manage_area(m.org_id, p_team);
  prod := private.is_production(m.org_id);
  today := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  select state into st from public.meeting_area_state where meeting_id = m.id and team_id = p_team;
  return jsonb_build_object(
    'meetingId', m.id, 'teamId', p_team, 'state', coalesce(st, 'pending'), 'canManage', manage,
    'canCancel', private.can_manage_faculties(m.org_id, p_team),
    'tasks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'title', t.title, 'note', t.note, 'required', t.required, 'done', t.done,
        'doneAt', t.done_at, 'doneByProduction', t.done_by_production,
        'dueDate', t.due_date, 'overdue', t.due_date is not null and t.due_date < today and not t.done,
        'needsResponsible', t.needs_responsible,
        'offer', (select jsonb_build_object('id', h.id, 'personName', private.person_name(t.org_id, h.to_person),
            'mine', h.to_person = me, 'canCancel', private.can_manage_faculties(t.org_id, t.team_id))
          from public.area_task_handoffs h where h.task_id = t.id and h.status = 'pending'),
        'canClose', manage or exists(select 1 from public.area_task_assignees a where a.task_id = t.id and a.is_responsible and a.person_id = me)
          or (prod and not exists(
            select 1 from public.area_task_assignees a
            join public.profiles pr on pr.person_id = a.person_id and pr.org_id = t.org_id
            join public.memberships ms on ms.user_id = pr.user_id and ms.org_id = pr.org_id and ms.status = 'approved'
            where a.task_id = t.id and a.is_responsible)),
        'canSayCantDo', exists(select 1 from public.area_task_assignees a where a.task_id = t.id and a.is_responsible and a.person_id = me),
        'assignees', coalesce((
          select jsonb_agg(jsonb_build_object('personId', a.person_id, 'name', p.first_name || ' ' || p.last_name,
            'responsible', a.is_responsible, 'reviewPending', a.review_pending, 'hasAccount', exists(select 1 from public.profiles pr where pr.person_id = a.person_id and pr.org_id = t.org_id))
            order by a.is_responsible desc, p.first_name)
          from public.area_task_assignees a join public.people p on p.id = a.person_id where a.task_id = t.id), '[]'::jsonb))
        order by t.required desc, t.created_at)
      from public.area_tasks t where t.meeting_id = m.id and t.team_id = p_team and t.status = 'active'), '[]'::jsonb),
    'proposals', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'note', t.note, 'required', t.required,
        'mine', t.proposed_by = auth.uid(), 'canDecide', manage) order by t.created_at)
      from public.area_tasks t where t.meeting_id = m.id and t.team_id = p_team and t.status = 'proposed'
        and (manage or prod or t.proposed_by = auth.uid())), '[]'::jsonb),
    'cancelled', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'reason', t.cancel_reason, 'cancelledAt', t.cancelled_at)
        order by t.cancelled_at)
      from public.area_tasks t where t.meeting_id = m.id and t.team_id = p_team and t.status = 'cancelled'
        and (manage or prod or private.can_manage_faculties(m.org_id, p_team))), '[]'::jsonb),
    'deleted', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'reason', t.delete_reason, 'deletedAt', t.deleted_at)
        order by t.deleted_at)
      from public.area_tasks t where t.meeting_id = m.id and t.team_id = p_team and t.status = 'deleted'
        and private.can(m.org_id, 'administer')), '[]'::jsonb));
end $$;
