-- E18 T12 (S10) · Cancel and reactivate tasks.
-- A cancelled task stays in the history with its reason, stops counting for the
-- area preparation and for reminders, and its assignees are told. Who cancels or
-- reactivates: Administración, the team Responsable and, when the team has no
-- Responsable, the Responsable de Programa that runs it (private.can_manage_faculties).
-- Existing rows are 'active' or 'proposed' and stay valid.
--
-- Also adds `due_date` (the deadline, a Buenos Aires calendar day; E18 T3 builds
-- reminders on it) and the append-only `area_task_events` history shared by the
-- cancel/delete actions.

alter table public.area_tasks add column if not exists due_date date;
alter table public.area_tasks add column if not exists cancel_reason text check (cancel_reason is null or length(cancel_reason) <= 300);
alter table public.area_tasks add column if not exists cancelled_at timestamptz;
alter table public.area_tasks add column if not exists cancelled_by uuid references auth.users(id);
alter table public.area_tasks drop constraint if exists area_tasks_status_check;
alter table public.area_tasks add constraint area_tasks_status_check check (status in ('active', 'proposed', 'cancelled'));
-- Only a proposal needs its proposer.
alter table public.area_tasks drop constraint if exists area_tasks_proposal_author;
alter table public.area_tasks add constraint area_tasks_proposal_author check (status <> 'proposed' or proposed_by is not null);

-- History. No foreign key to the task: it must outlive a later deletion.
create table public.area_task_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id),
  task_id uuid not null,
  meeting_id uuid not null,
  team_id uuid not null,
  kind text not null check (kind in ('cancelled', 'reactivated', 'deleted', 'restored', 'cant_do', 'proposed', 'accepted', 'declined', 'proposal_cancelled')),
  actor_user_id uuid references auth.users(id),
  reason text check (reason is null or length(reason) <= 300),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default clock_timestamp()
);
create index area_task_events_task_idx on public.area_task_events(task_id, created_at);
alter table public.area_task_events enable row level security;
revoke all on public.area_task_events from public, anon, authenticated;
grant select on public.area_task_events to authenticated;
create policy read_rows on public.area_task_events for select to authenticated
  using ((select private.is_member(org_id)) and (select private.can_manage_faculties(org_id, team_id)));

create policy rehearsal_audience on public.area_task_events as restrictive for select to authenticated
  using (meeting_id is null or (select private.rehearsal_ok(meeting_id)));

create function private.log_task_event(p_task public.area_tasks, p_kind text, p_reason text, p_details jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.area_task_events(org_id, task_id, meeting_id, team_id, kind, actor_user_id, reason, details)
  values (p_task.org_id, p_task.id, p_task.meeting_id, p_task.team_id, p_kind, auth.uid(), p_reason, coalesce(p_details, '{}'::jsonb))
$$;
revoke all on function private.log_task_event(public.area_tasks, text, text, jsonb) from public, anon, authenticated;

-- Tell every assignee with an account about something that happened to a task.
create function private.notify_task_people(p_task public.area_tasks, p_kind public.assignment_notice_kind, p_reason text)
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
  where a.task_id = p_task.id and pr.approved_at is not null and pr.user_id is distinct from auth.uid();
end $$;
revoke all on function private.notify_task_people(public.area_tasks, public.assignment_notice_kind, text) from public, anon, authenticated;

create function public.cancel_area_task(p_task uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.area_tasks; m public.meetings; mid uuid; r text := btrim(coalesce(p_reason, ''));
begin
  -- Lock order: meeting first, then the task (same as set_area_task_done).
  select meeting_id into mid from public.area_tasks where id = p_task;
  if mid is null or auth.uid() is null then raise exception 'Forbidden'; end if;
  m := private.open_meeting(mid);
  select * into t from public.area_tasks where id = p_task for update;
  if t.id is null then raise exception 'Forbidden'; end if;
  if not private.can_manage_faculties(t.org_id, t.team_id) then raise exception 'Forbidden'; end if;
  if t.status = 'cancelled' then return; end if;
  if t.status <> 'active' then raise exception 'Forbidden'; end if;
  if length(r) not between 1 and 300 then raise exception 'Invalid reason'; end if;
  update public.area_tasks set status = 'cancelled', cancel_reason = r, cancelled_at = now(), cancelled_by = auth.uid(), updated_at = now()
    where id = t.id;
  perform private.log_task_event(t, 'cancelled', r);
  perform private.notify_task_people(t, 'task_cancelled', r);
  perform private.recompute_area_state(t.org_id, t.meeting_id, t.team_id, false);
end $$;

-- Idempotent: reactivating an active task changes nothing. The task comes back
-- pending (not done); a past due_date makes it show «Vencida» (list_area_prep).
create function public.reactivate_area_task(p_task uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.area_tasks; m public.meetings; mid uuid;
begin
  -- Lock order: meeting first, then the task (same as set_area_task_done).
  select meeting_id into mid from public.area_tasks where id = p_task;
  if mid is null or auth.uid() is null then raise exception 'Forbidden'; end if;
  m := private.open_meeting(mid);
  select * into t from public.area_tasks where id = p_task for update;
  if t.id is null then raise exception 'Forbidden'; end if;
  if not private.can_manage_faculties(t.org_id, t.team_id) then raise exception 'Forbidden'; end if;
  if t.status = 'active' then return; end if;
  if t.status <> 'cancelled' then raise exception 'Forbidden'; end if;
  update public.area_tasks set status = 'active', done = false, done_at = null, done_by = null, done_by_production = false,
    cancel_reason = null, cancelled_at = null, cancelled_by = null, updated_at = now()
    where id = t.id;
  perform private.log_task_event(t, 'reactivated', null,
    jsonb_build_object('wasDone', t.done, 'doneAt', t.done_at, 'doneBy', t.done_by));
  perform private.notify_task_people(t, 'task_reactivated', null);
  perform private.recompute_area_state(t.org_id, t.meeting_id, t.team_id, true);
end $$;

revoke all on function public.cancel_area_task(uuid, text), public.reactivate_area_task(uuid) from public, anon;
grant execute on function public.cancel_area_task(uuid, text), public.reactivate_area_task(uuid) to authenticated;

-- Programa that runs a team without Responsable must see and manage its tasks
-- (S10 permissions). can_see_area gains can_manage_faculties; the read policy
-- shows cancelled rows to the same people.
create or replace function private.can_see_area(p_org uuid, p_meeting uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.is_member(p_org) and (
    private.can(p_org, 'administer') or private.is_production(p_org)
    or private.area_level(p_org, p_team) = 'responsible'
    or private.can_manage_faculties(p_org, p_team)
    or private.has_task_access(p_org, p_meeting, p_team)), false)
$$;
drop policy if exists read_rows on public.area_tasks;
create policy read_rows on public.area_tasks for select to authenticated using (
  (private.can_see_area(org_id, meeting_id, team_id)
    and (status = 'active' or private.can_manage_faculties(org_id, team_id) or private.is_production(org_id)))
  or (status = 'proposed' and proposed_by = auth.uid() and private.is_member(org_id)));

-- list_area_prep: «Vencida» flag, due date and the cancelled tasks (for who manages).
-- Everything else is the definition of 20261103091700 unchanged.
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
        'canClose', manage or exists(select 1 from public.area_task_assignees a where a.task_id = t.id and a.is_responsible and a.person_id = me)
          or (prod and not exists(
            select 1 from public.area_task_assignees a
            join public.profiles pr on pr.person_id = a.person_id and pr.org_id = t.org_id
            join public.memberships ms on ms.user_id = pr.user_id and ms.org_id = pr.org_id and ms.status = 'approved'
            where a.task_id = t.id and a.is_responsible)),
        'assignees', coalesce((
          select jsonb_agg(jsonb_build_object('personId', a.person_id, 'name', p.first_name || ' ' || p.last_name,
            'responsible', a.is_responsible, 'hasAccount', exists(select 1 from public.profiles pr where pr.person_id = a.person_id and pr.org_id = t.org_id))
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
        and (manage or prod or private.can_manage_faculties(m.org_id, p_team))), '[]'::jsonb));
end $$;
