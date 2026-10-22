-- Ola 2 · T1: in-app assignment notices. Feedback notices
-- (public.personal_notifications) and their email pipeline are untouched.
create type public.assignment_notice_kind as enum
  ('assigned', 'removed', 'meeting_cancelled', 'schedule_changed');

create table public.assignment_notifications (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id),
  user_id uuid not null references auth.users(id) on delete cascade,
  meeting_id uuid not null,
  -- No foreign key: a removal notice must survive a deleted assignment.
  assignment_id uuid,
  kind public.assignment_notice_kind not null,
  -- Frozen at creation: title, date, time, team, role, activity. Never notes.
  payload_json jsonb not null,
  created_at timestamptz not null default clock_timestamp(),
  read_at timestamptz,
  foreign key (org_id, meeting_id) references public.meetings(org_id, id)
);
create index assignment_notifications_user
  on public.assignment_notifications(user_id, created_at desc);
create index assignment_notifications_unread
  on public.assignment_notifications(user_id) where read_at is null;
create index assignment_notifications_org
  on public.assignment_notifications(org_id);
alter table public.assignment_notifications enable row level security;
revoke all on public.assignment_notifications from public, anon, authenticated;
grant select on public.assignment_notifications to authenticated;
grant update (read_at) on public.assignment_notifications to authenticated;
create policy assignment_notifications_read on public.assignment_notifications
  for select to authenticated
  using (user_id = auth.uid() and private.is_member(org_id));
create policy assignment_notifications_mark_read on public.assignment_notifications
  for update to authenticated
  using (user_id = auth.uid() and private.is_member(org_id))
  with check (user_id = auth.uid() and private.is_member(org_id));

-- What each user was last told about each assignment. Notices are derived
-- from the difference between this state and the published plan, so
-- reconciling twice never duplicates a notice.
create table private.assignment_notice_state (
  assignment_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  org_id uuid not null,
  meeting_id uuid not null,
  visible boolean not null,
  payload_json jsonb not null,
  primary key (assignment_id, user_id)
);
create index assignment_notice_state_meeting
  on private.assignment_notice_state(meeting_id);
alter table private.assignment_notice_state enable row level security;
revoke all on private.assignment_notice_state from public, anon, authenticated;

-- Assignments a linked, approved member can see in the published plan.
-- Independent of the caller: notices are produced inside triggers.
create function private.notice_visible_assignments(p_meeting uuid)
returns table (assignment_id uuid, user_id uuid, payload jsonb)
language sql stable security definer set search_path = '' as $$
  select a.id, pr.user_id, jsonb_strip_nulls(jsonb_build_object(
    'title', coalesce(r.title, m.title),
    'date', coalesce(r.local_date, m.date)::text,
    'time', to_char(coalesce(r.start_local_time, m.start_local_time), 'HH24:MI'),
    'team', t.name,
    'role', ro.name,
    'activity', case when a.position_id is null then (
      select b.name from public.meeting_blocks b
      where b.revision_id = m.published_revision_id
        and (b.id = a.block_id or exists (
          select 1 from public.block_assignment_links l
          where l.block_id = b.id and l.assignment_id = a.id))
      order by b.sort_order limit 1) end))
  from public.meetings m
  join public.meeting_revisions r on r.id = m.published_revision_id
  join public.assignments a on a.meeting_id = m.id
  join public.profiles pr
    on pr.person_id = a.person_id and pr.org_id = m.org_id
   and pr.approved_at is not null
  join public.memberships ms
    on ms.org_id = m.org_id and ms.user_id = pr.user_id and ms.status = 'approved'
  left join public.meeting_required_positions p on p.id = a.position_id
  left join public.meeting_blocks anchor on anchor.id = a.block_id
  left join public.teams t on t.id = coalesce(p.team_id, a.team_id, anchor.team_id)
  left join public.roles ro on ro.id = coalesce(p.role_id, a.role_id)
  where m.id = p_meeting
    and m.status = 'published'
    and a.replaced_by_id is null
    and (a.position_id is not null or exists (
      select 1 from public.meeting_blocks b
      where b.revision_id = m.published_revision_id
        and (b.id = a.block_id or exists (
          select 1 from public.block_assignment_links l
          where l.block_id = b.id and l.assignment_id = a.id))))
$$;

create function private.reconcile_assignment_notices(p_meeting uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  -- A finished meeting is history: nobody is told anything about it.
  if m.id is null or m.status = 'finished' then return; end if;

  insert into public.assignment_notifications
    (org_id, user_id, meeting_id, assignment_id, kind, payload_json)
  select m.org_id, v.user_id, m.id, v.assignment_id, 'assigned', v.payload
  from private.notice_visible_assignments(p_meeting) v
  left join private.assignment_notice_state s
    on s.assignment_id = v.assignment_id and s.user_id = v.user_id
  where s.assignment_id is null or not s.visible;

  insert into public.assignment_notifications
    (org_id, user_id, meeting_id, assignment_id, kind, payload_json)
  select m.org_id, v.user_id, m.id, v.assignment_id, 'schedule_changed',
    v.payload || jsonb_strip_nulls(jsonb_build_object(
      'previousDate', s.payload_json ->> 'date',
      'previousTime', s.payload_json ->> 'time'))
  from private.notice_visible_assignments(p_meeting) v
  join private.assignment_notice_state s
    on s.assignment_id = v.assignment_id and s.user_id = v.user_id
  where s.visible
    and (s.payload_json ->> 'date', s.payload_json ->> 'time')
      is distinct from (v.payload ->> 'date', v.payload ->> 'time');

  -- Someone who answered "No disponible" already knows: no removal notice.
  insert into public.assignment_notifications
    (org_id, user_id, meeting_id, assignment_id, kind, payload_json)
  select s.org_id, s.user_id, s.meeting_id, s.assignment_id,
    case when m.status = 'cancelled' then 'meeting_cancelled'
      else 'removed' end::public.assignment_notice_kind,
    s.payload_json
  from private.assignment_notice_state s
  where s.meeting_id = p_meeting and s.visible
    and not exists (
      select 1 from private.notice_visible_assignments(p_meeting) v
      where v.assignment_id = s.assignment_id and v.user_id = s.user_id)
    and not exists (
      select 1 from public.assignments a
      where a.id = s.assignment_id and a.status = 'unavailable');

  update private.assignment_notice_state s set visible = false
  where s.meeting_id = p_meeting and s.visible
    and not exists (
      select 1 from private.notice_visible_assignments(p_meeting) v
      where v.assignment_id = s.assignment_id and v.user_id = s.user_id);

  insert into private.assignment_notice_state
    (assignment_id, user_id, org_id, meeting_id, visible, payload_json)
  select v.assignment_id, v.user_id, m.org_id, m.id, true, v.payload
  from private.notice_visible_assignments(p_meeting) v
  on conflict (assignment_id, user_id)
    do update set visible = true, payload_json = excluded.payload_json;
end
$$;

create function private.queue_assignment_notices()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
begin
  if tg_table_name = 'meetings' then
    target := new.id;
  elsif tg_table_name = 'assignments' then
    target := case when tg_op = 'DELETE' then old.meeting_id else new.meeting_id end;
  else
    select a.meeting_id into target from public.assignments a
    where a.id = case when tg_op = 'DELETE' then old.assignment_id else new.assignment_id end;
  end if;
  if target is not null then
    perform private.reconcile_assignment_notices(target);
  end if;
  return null;
end
$$;

revoke all on function private.notice_visible_assignments(uuid),
  private.reconcile_assignment_notices(uuid),
  private.queue_assignment_notices() from public, anon, authenticated;

-- Deferred to commit: a publish or replacement that passes through
-- intermediate states inside one transaction produces only final notices.
create constraint trigger notify_meeting_assignments
  after update of status, published_revision_id on public.meetings
  deferrable initially deferred
  for each row execute function private.queue_assignment_notices();
create constraint trigger notify_assignment_changes
  after insert or update or delete on public.assignments
  deferrable initially deferred
  for each row execute function private.queue_assignment_notices();
create constraint trigger notify_assignment_link_changes
  after insert or delete on public.block_assignment_links
  deferrable initially deferred
  for each row execute function private.queue_assignment_notices();
