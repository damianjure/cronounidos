-- E15 T5 · resume an interrupted live meeting and «Cerrar jornada» (acta
-- L2042-2052). transition_live is NOT redefined (it keeps refusing everything
-- while the status is 'interrupted').
--   * Only Administración or the Responsable de Programa (private.can_lead_live).
--   * Resuming either CONTINUES the interrupted activity or moves to another
--     pending one. Continuing counts only execution time: the activity's real
--     start is moved forward by the time the live was interrupted (the screen
--     and the report both measure «now − actual_started_at»), and the remaining
--     time can be increased (never above the planned duration, never below the
--     proposed planned − executed; an activity already past its plan needs an
--     explicit additional time).
--     The original start is kept in first_started_at.
--   * Moving to another activity ends the interrupted one at the instant it was
--     interrupted (the pause is not execution).
--   * Resuming marks nothing as closed, so no feedback clock starts: feedback is
--     scheduled only from status 'finished' (dispatch_due_feedback).
--   * «Cerrar jornada» finishes an interrupted live for good. The interrupted
--     activity ends when it was interrupted, who closed is recorded like any
--     close, and the same notice «meeting_closed» goes out.

alter table private.block_executions add column first_started_at timestamptz;

-- The close record also applies when the live is closed from «interrupted».
create or replace function private.live_close_record() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_by text; v_cut text; m public.meetings;
begin
  if not (old.status in ('running', 'interrupted') and new.status = 'finished' and new.closed_at is not null) then return new; end if;
  update private.block_executions set ended_by_close = true
   where meeting_id = new.meeting_id and actual_ended_at = new.closed_at;
  select b.name into v_cut from private.block_executions e
    join public.meeting_blocks b on b.id = e.block_id
   where e.meeting_id = new.meeting_id and e.ended_by_close order by e.actual_started_at desc limit 1;
  select coalesce(private.person_label(new.org_id, auth.uid()),
    (select nullif(btrim(display_name), '') from public.profiles where user_id = auth.uid()), 'Alguien') into v_by;
  select * into m from public.meetings where id = new.meeting_id;
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select distinct on (s.user_id) new.org_id, s.user_id, case when m.owner_team_id is null then new.meeting_id end,
    'meeting_closed'::public.assignment_notice_kind,
    jsonb_strip_nulls(jsonb_build_object('title', s.payload_json -> 'title', 'date', s.payload_json -> 'date',
      'time', s.payload_json -> 'time', 'team', s.payload_json -> 'team', 'person', v_by, 'activity', v_cut))
  from private.assignment_notice_state s
  where s.meeting_id = new.meeting_id and s.visible and s.user_id is distinct from auth.uid()
  order by s.user_id, s.assignment_id;
  return new;
end $$;

create or replace function public.get_live_resume_options(p_meeting uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare m public.meetings; live public.meeting_live_state; e private.block_executions; b public.meeting_blocks; executed integer;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting);
  if not found or not private.can_lead_live(m.org_id) then raise exception 'Forbidden'; end if;
  select * into live from public.meeting_live_state where meeting_id = m.id;
  if live.status is distinct from 'interrupted' then raise exception 'Meeting not interrupted'; end if;
  select * into e from private.block_executions
   where meeting_id = m.id and block_id = live.active_block_id and interrupted_at is not null and actual_ended_at is null;
  if found then
    select * into b from public.meeting_blocks where id = e.block_id;
    executed = greatest(0, floor(extract(epoch from (e.interrupted_at - e.actual_started_at))))::integer;
  end if;
  return jsonb_build_object(
    'interrupted', case when e.block_id is null then null else jsonb_build_object('id', b.id, 'name', b.name,
      'durationSeconds', b.duration_seconds, 'executedSeconds', executed,
      'remainingSeconds', greatest(0, b.duration_seconds - executed)) end,
    'pending', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'durationSeconds', x.duration_seconds)
        order by x.sort_order, x.id)
      from public.meeting_blocks x
      where x.revision_id = live.revision_id and x.kind <> 'header'
        and not exists (select 1 from private.block_executions ex where ex.block_id = x.id)), '[]'::jsonb));
end $$;

-- p_block: the interrupted activity (continue it), a pending one (move on), or
-- null (only when no activity was left interrupted). p_remaining: seconds left
-- for the continued activity; null proposes planned − executed.
create or replace function public.resume_live(p_meeting uuid, p_block uuid, p_remaining integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; live public.meeting_live_state; e private.block_executions; b public.meeting_blocks;
  instant timestamptz; executed integer; remaining integer; shift interval; part uuid; new_block uuid; who text;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting) for update;
  if not found or not private.can_lead_live(m.org_id) then raise exception 'Forbidden'; end if;
  select * into live from public.meeting_live_state where meeting_id = m.id for update;
  if live.status is distinct from 'interrupted' then raise exception 'Meeting not interrupted'; end if;
  instant = clock_timestamp();
  select * into e from private.block_executions
   where meeting_id = m.id and block_id = live.active_block_id and interrupted_at is not null and actual_ended_at is null for update;
  if found and p_block is null then raise exception 'Activity choice required'; end if;
  if found and p_block = e.block_id then
    select * into b from public.meeting_blocks where id = e.block_id;
    executed = greatest(0, floor(extract(epoch from (e.interrupted_at - e.actual_started_at))))::integer;
    remaining = coalesce(p_remaining, greatest(0, b.duration_seconds - executed));
    -- Only MORE time than planned − executed can be given (up to the planned
    -- duration): less would mean moving the real start backwards and falsifying
    -- the report. Elapsed after resuming = planned − remaining; the pause is
    -- never counted.
    if remaining < greatest(1, b.duration_seconds - executed) or remaining > b.duration_seconds then raise exception 'Invalid remaining time'; end if;
    shift = instant - (b.duration_seconds - remaining) * interval '1 second' - e.actual_started_at;
    update private.block_executions set first_started_at = coalesce(first_started_at, actual_started_at),
      actual_started_at = actual_started_at + shift, interrupted_at = null where meeting_id = m.id and block_id = e.block_id;
    -- A part that started late in the activity must not end up after now.
    update private.part_executions set actual_started_at = least(actual_started_at + shift, instant)
     where meeting_id = m.id and block_id = e.block_id and actual_ended_at is null;
    new_block = e.block_id;
    select part_id into part from private.part_executions
     where meeting_id = m.id and block_id = e.block_id and actual_ended_at is null order by actual_started_at desc limit 1;
  else
    if found then
      -- The interrupted activity ends when it was interrupted.
      update private.block_executions set actual_ended_at = e.interrupted_at where meeting_id = m.id and block_id = e.block_id;
      update private.part_executions set actual_ended_at = e.interrupted_at
       where meeting_id = m.id and block_id = e.block_id and actual_ended_at is null;
    end if;
    if p_block is not null then
      if not exists (select 1 from public.meeting_blocks x where x.id = p_block and x.revision_id = live.revision_id and x.kind <> 'header')
         or exists (select 1 from private.block_executions ex where ex.block_id = p_block) then
        raise exception 'Invalid activity';
      end if;
      insert into private.block_executions(meeting_id, block_id, actual_started_at) values (m.id, p_block, instant);
      select id into part from public.block_parts where block_id = p_block order by sort_order, id limit 1;
      if part is not null then
        insert into private.part_executions(meeting_id, part_id, block_id, actual_started_at) values (m.id, part, p_block, instant);
      end if;
      new_block = p_block;
    end if;
  end if;
  update public.meeting_live_state set status = 'running', active_block_id = new_block,
    active_part_id = case when new_block is null then null else part end, version = version + 1 where meeting_id = m.id;
  -- The controller's silence clock restarts: nobody was operating while interrupted.
  update private.live_control set taken_at = instant where meeting_id = m.id and controller_user_id is not null;
  select coalesce(private.person_label(m.org_id, auth.uid()), (select nullif(btrim(display_name), '') from public.profiles where user_id = auth.uid()), 'Alguien') into who;
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select distinct on (s.user_id) m.org_id, s.user_id, case when m.owner_team_id is null then m.id end,
    'live_resumed'::public.assignment_notice_kind,
    jsonb_strip_nulls(jsonb_build_object('title', s.payload_json -> 'title', 'date', s.payload_json -> 'date',
      'time', s.payload_json -> 'time', 'team', s.payload_json -> 'team', 'person', who))
  from private.assignment_notice_state s
  where s.meeting_id = m.id and s.visible and s.user_id is distinct from auth.uid()
  order by s.user_id, s.assignment_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.close_interrupted_live(p_meeting uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; live public.meeting_live_state; e private.block_executions; instant timestamptz;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting) for update;
  if not found or not private.can_lead_live(m.org_id) then raise exception 'Forbidden'; end if;
  select * into live from public.meeting_live_state where meeting_id = m.id for update;
  if live.status is distinct from 'interrupted' then raise exception 'Meeting not interrupted'; end if;
  instant = clock_timestamp();
  select * into e from private.block_executions
   where meeting_id = m.id and block_id = live.active_block_id and interrupted_at is not null and actual_ended_at is null;
  if found then
    update private.block_executions set actual_ended_at = e.interrupted_at where meeting_id = m.id and block_id = e.block_id;
    update private.part_executions set actual_ended_at = e.interrupted_at
     where meeting_id = m.id and block_id = e.block_id and actual_ended_at is null;
  end if;
  update public.meeting_live_state set status = 'finished', closed_at = instant, active_block_id = null, active_part_id = null,
    version = version + 1 where meeting_id = m.id;
  update public.meetings set status = 'finished', closed_at = instant, version = version + 1 where id = m.id;
  insert into private.meeting_live_events(meeting_id, request_id, command, expected_version, actor_user_id, at)
  values (m.id, gen_random_uuid(), 'close', live.version, auth.uid(), instant);
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.get_live_resume_options(uuid), public.resume_live(uuid, uuid, integer),
  public.close_interrupted_live(uuid) from public, anon;
grant execute on function public.get_live_resume_options(uuid), public.resume_live(uuid, uuid, integer),
  public.close_interrupted_live(uuid) to authenticated;
