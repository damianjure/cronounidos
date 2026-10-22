-- Ola 2 · T1 hardening after independent verification:
-- * losing account access (suspension) is not "removed from the plan";
-- * reconcile once per meeting per transaction instead of once per row;
-- * serialize concurrent reconciles of the same meeting.

-- Same projection as before, now including linked people whose account is
-- not currently approved, flagged with `approved`.
drop function private.notice_visible_assignments(uuid);
create function private.notice_visible_assignments(p_meeting uuid)
returns table (assignment_id uuid, user_id uuid, approved boolean, payload jsonb)
language sql stable security definer set search_path = '' as $$
  select a.id, pr.user_id,
    pr.approved_at is not null and coalesce(ms.status = 'approved', false),
    jsonb_strip_nulls(jsonb_build_object(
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
  join public.profiles pr on pr.person_id = a.person_id and pr.org_id = m.org_id
  left join public.memberships ms on ms.org_id = m.org_id and ms.user_id = pr.user_id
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

create or replace function private.reconcile_assignment_notices(p_meeting uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  m public.meetings;
begin
  -- Concurrent commits touching the same meeting reconcile one after the
  -- other; READ COMMITTED statements below then see the other's state.
  perform pg_advisory_xact_lock(hashtextextended('assignment-notices:' || p_meeting::text, 0));
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or m.status = 'finished' then return; end if;

  create temporary table if not exists pg_temp.notice_plan (
    assignment_id uuid, user_id uuid, approved boolean, payload jsonb
  ) on commit drop;
  truncate pg_temp.notice_plan;
  insert into pg_temp.notice_plan
  select * from private.notice_visible_assignments(p_meeting);

  insert into public.assignment_notifications
    (org_id, user_id, meeting_id, assignment_id, kind, payload_json)
  select m.org_id, v.user_id, m.id, v.assignment_id, 'assigned', v.payload
  from pg_temp.notice_plan v
  left join private.assignment_notice_state s
    on s.assignment_id = v.assignment_id and s.user_id = v.user_id
  where v.approved and (s.assignment_id is null or not s.visible);

  insert into public.assignment_notifications
    (org_id, user_id, meeting_id, assignment_id, kind, payload_json)
  select m.org_id, v.user_id, m.id, v.assignment_id, 'schedule_changed',
    v.payload || jsonb_strip_nulls(jsonb_build_object(
      'previousDate', s.payload_json ->> 'date',
      'previousTime', s.payload_json ->> 'time'))
  from pg_temp.notice_plan v
  join private.assignment_notice_state s
    on s.assignment_id = v.assignment_id and s.user_id = v.user_id
  where v.approved and s.visible
    and (s.payload_json ->> 'date', s.payload_json ->> 'time')
      is distinct from (v.payload ->> 'date', v.payload ->> 'time');

  -- Removed only when the assignment really left this person's plan. A
  -- suspended account keeps its state untouched; nothing is faked.
  insert into public.assignment_notifications
    (org_id, user_id, meeting_id, assignment_id, kind, payload_json)
  select s.org_id, s.user_id, s.meeting_id, s.assignment_id,
    case when m.status = 'cancelled' then 'meeting_cancelled'
      else 'removed' end::public.assignment_notice_kind,
    s.payload_json
  from private.assignment_notice_state s
  where s.meeting_id = p_meeting and s.visible
    and not exists (
      select 1 from pg_temp.notice_plan v
      where v.assignment_id = s.assignment_id and v.user_id = s.user_id)
    and not exists (
      select 1 from public.assignments a
      where a.id = s.assignment_id and a.status = 'unavailable');

  update private.assignment_notice_state s set visible = false
  where s.meeting_id = p_meeting and s.visible
    and not exists (
      select 1 from pg_temp.notice_plan v
      where v.assignment_id = s.assignment_id and v.user_id = s.user_id);

  insert into private.assignment_notice_state
    (assignment_id, user_id, org_id, meeting_id, visible, payload_json)
  select v.assignment_id, v.user_id, m.org_id, m.id, true, v.payload
  from pg_temp.notice_plan v
  where v.approved
  on conflict (assignment_id, user_id)
    do update set visible = true, payload_json = excluded.payload_json;
end
$$;

-- Deferred row triggers all fire at commit, after every row change is
-- applied: the first one per meeting sees the final state, so later ones
-- for the same meeting in the same transaction can skip. This relies on the
-- triggers staying deferred: never SET CONSTRAINTS ... IMMEDIATE on them.
create or replace function private.queue_assignment_notices()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  done text;
begin
  if tg_table_name = 'meetings' then
    target := new.id;
  elsif tg_table_name = 'assignments' then
    target := case when tg_op = 'DELETE' then old.meeting_id else new.meeting_id end;
  else
    select a.meeting_id into target from public.assignments a
    where a.id = case when tg_op = 'DELETE' then old.assignment_id else new.assignment_id end;
  end if;
  if target is null then return null; end if;
  done := coalesce(current_setting('crono.notice_reconciled', true), '');
  if position(target::text in done) > 0 then return null; end if;
  perform set_config('crono.notice_reconciled', done || target::text || ',', true);
  perform private.reconcile_assignment_notices(target);
  return null;
end
$$;

revoke all on function private.notice_visible_assignments(uuid),
  private.reconcile_assignment_notices(uuid),
  private.queue_assignment_notices() from public, anon, authenticated;
