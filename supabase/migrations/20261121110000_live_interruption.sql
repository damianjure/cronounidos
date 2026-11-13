-- E15 T3 · interrupt the live meeting («Interrumpir jornada», acta L2036-2052).
-- transition_live is NOT redefined: a new status 'interrupted' makes every
-- transition raise 'Meeting not running', which is exactly the freeze wanted.
--   * Only Administración or the Responsable de Programa (private.can_lead_live)
--     request, confirm or cancel. Whoever controls does not gain that power by
--     controlling.
--   * If another person controls, they are asked whether the activity in
--     progress finished or was interrupted; the leader confirms after the
--     answer or after 2 minutes without one. Until then the live continues.
--   * Confirming freezes the live (status 'interrupted'), either ends the
--     activity in progress or marks it interrupted (real start kept), notifies
--     the assigned people (not the confirmer) and records who requested and who
--     confirmed. Activities not started stay as they are: nothing is deleted.
--   * Cancelling before confirming changes nothing and notifies nobody.
-- Resuming and «Cerrar jornada» are E15 T5.

alter table public.meeting_live_state drop constraint meeting_live_state_status_check;
alter table public.meeting_live_state add constraint meeting_live_state_status_check
  check (status in ('running', 'interrupted', 'finished'));
alter table private.block_executions add column interrupted_at timestamptz;

create table private.live_interruptions(
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id),
  requested_by uuid not null references auth.users(id),
  requested_at timestamptz not null default clock_timestamp(),
  answer text check (answer in ('finish', 'interrupt')),
  answered_by uuid references auth.users(id),
  answered_at timestamptz,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled')),
  confirmed_by uuid references auth.users(id),
  confirmed_at timestamptz,
  activity text check (activity in ('finish', 'interrupt')),
  cancelled_by uuid references auth.users(id),
  cancelled_at timestamptz
);
alter table private.live_interruptions enable row level security;
revoke all on private.live_interruptions from public, anon, authenticated;
create unique index live_interruptions_one_pending on private.live_interruptions(meeting_id) where status = 'pending';

-- Silence is only measured while the live is running: an interrupted live has
-- no heartbeat and must not look like a lost connection.
create or replace function private.live_silent_seconds(p_meeting uuid) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare c private.live_control; hb private.live_heartbeat; seen timestamptz;
begin
  if not exists (select 1 from public.meeting_live_state where meeting_id = p_meeting and status = 'running') then return null; end if;
  select * into c from private.live_control where meeting_id = p_meeting;
  if c.controller_user_id is null then return null; end if;
  select * into hb from private.live_heartbeat where meeting_id = p_meeting;
  seen = c.taken_at;
  if hb.user_id is not distinct from c.controller_user_id and hb.seen_at > seen then seen = hb.seen_at; end if;
  return greatest(0, floor(extract(epoch from (clock_timestamp() - seen))))::integer;
end $$;

create or replace function public.get_live_interruption(p_meeting uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; i private.live_interruptions; holder uuid; asker text; secs integer; can_confirm boolean;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting);
  if not found or not (private.can(m.org_id, 'read_agenda') or private.can(m.org_id, 'plan') or private.can(m.org_id, 'operate_live')) then raise exception 'Forbidden'; end if;
  select * into i from private.live_interruptions where meeting_id = m.id and status = 'pending';
  if not found then
    return jsonb_build_object('pending', false, 'requestedByName', null, 'answer', null, 'secondsSinceRequest', null, 'canConfirm', false, 'isController', false);
  end if;
  select controller_user_id into holder from private.live_control where meeting_id = m.id;
  secs = greatest(0, floor(extract(epoch from (clock_timestamp() - i.requested_at))))::integer;
  can_confirm = private.can_lead_live(m.org_id)
    and (holder is null or holder = auth.uid() or i.answer is not null or secs >= 120);
  select display_name into asker from public.profiles where user_id = i.requested_by;
  return jsonb_build_object('pending', true, 'requestedByName', asker, 'answer', i.answer,
    'secondsSinceRequest', secs, 'canConfirm', can_confirm, 'isController', holder is not null and holder = auth.uid());
end $$;

create or replace function public.request_live_interruption(p_meeting uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; live public.meeting_live_state;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting) for update;
  if not found or not private.can_lead_live(m.org_id) then raise exception 'Forbidden'; end if;
  select * into live from public.meeting_live_state where meeting_id = m.id;
  if live.status is distinct from 'running' then raise exception 'Meeting not running'; end if;
  if exists (select 1 from private.live_interruptions where meeting_id = m.id and status = 'pending') then raise exception 'Interruption already requested'; end if;
  insert into private.live_interruptions(meeting_id, requested_by) values (m.id, auth.uid());
  return public.get_live_interruption(m.id);
end $$;

-- Only whoever controls answers, and only while a request is pending.
create or replace function public.answer_live_interruption(p_meeting uuid, p_answer text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; holder uuid;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting) for update;
  if not found or not private.can(m.org_id, 'operate_live') then raise exception 'Forbidden'; end if;
  select controller_user_id into holder from private.live_control where meeting_id = m.id;
  if holder is null or holder is distinct from auth.uid() then raise exception 'Forbidden'; end if;
  if p_answer is null or p_answer not in ('finish', 'interrupt') then raise exception 'Invalid answer'; end if;
  update private.live_interruptions set answer = p_answer, answered_by = auth.uid(), answered_at = clock_timestamp()
   where meeting_id = m.id and status = 'pending';
  if not found then raise exception 'No pending interruption'; end if;
  return public.get_live_interruption(m.id);
end $$;

create or replace function public.cancel_live_interruption(p_meeting uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting) for update;
  if not found or not private.can_lead_live(m.org_id) then raise exception 'Forbidden'; end if;
  update private.live_interruptions set status = 'cancelled', cancelled_by = auth.uid(), cancelled_at = clock_timestamp()
   where meeting_id = m.id and status = 'pending';
  if not found then raise exception 'No pending interruption'; end if;
  return public.get_live_interruption(m.id);
end $$;

-- p_activity: what to do with the activity in progress when the confirmer is
-- also the controller (or nobody controls), or when the controller never
-- answered. If the controller answered, their answer wins and p_activity is ignored.
create or replace function public.confirm_live_interruption(p_meeting uuid, p_activity text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; live public.meeting_live_state; i private.live_interruptions; holder uuid;
  secs integer; chosen text; instant timestamptz; who text;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting) for update;
  if not found or not private.can_lead_live(m.org_id) then raise exception 'Forbidden'; end if;
  select * into live from public.meeting_live_state where meeting_id = m.id for update;
  if live.status is distinct from 'running' then raise exception 'Meeting not running'; end if;
  select * into i from private.live_interruptions where meeting_id = m.id and status = 'pending' for update;
  if not found then raise exception 'No pending interruption'; end if;
  select controller_user_id into holder from private.live_control where meeting_id = m.id;
  secs = greatest(0, floor(extract(epoch from (clock_timestamp() - i.requested_at))))::integer;
  if holder is not null and holder is distinct from auth.uid() and i.answer is null and secs < 120 then
    raise exception 'Controller answer required';
  end if;
  chosen = coalesce(i.answer, p_activity, case when holder is not null and holder is distinct from auth.uid() then 'interrupt' end);
  if chosen is null or chosen not in ('finish', 'interrupt') then raise exception 'Invalid activity choice'; end if;
  instant = clock_timestamp();
  if live.active_block_id is not null then
    if chosen = 'finish' then
      update private.block_executions set actual_ended_at = instant where meeting_id = m.id and block_id = live.active_block_id and actual_ended_at is null;
      update private.part_executions set actual_ended_at = instant where meeting_id = m.id and block_id = live.active_block_id and actual_ended_at is null;
    else
      update private.block_executions set interrupted_at = instant where meeting_id = m.id and block_id = live.active_block_id and actual_ended_at is null;
    end if;
  end if;
  update public.meeting_live_state set status = 'interrupted', version = version + 1 where meeting_id = m.id;
  update private.live_interruptions set status = 'confirmed', confirmed_by = auth.uid(), confirmed_at = instant, activity = chosen where id = i.id;
  select coalesce(private.person_label(m.org_id, auth.uid()), (select nullif(btrim(display_name), '') from public.profiles where user_id = auth.uid()), 'Alguien') into who;
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select distinct on (s.user_id) m.org_id, s.user_id, case when m.owner_team_id is null then m.id end,
    'live_interrupted'::public.assignment_notice_kind,
    jsonb_strip_nulls(jsonb_build_object('title', s.payload_json -> 'title', 'date', s.payload_json -> 'date',
      'time', s.payload_json -> 'time', 'team', s.payload_json -> 'team', 'person', who))
  from private.assignment_notice_state s
  where s.meeting_id = m.id and s.visible and s.user_id is distinct from auth.uid()
  order by s.user_id, s.assignment_id;
  return jsonb_build_object('ok', true, 'activity', chosen);
end $$;

revoke all on function public.get_live_interruption(uuid), public.request_live_interruption(uuid),
  public.answer_live_interruption(uuid, text), public.cancel_live_interruption(uuid),
  public.confirm_live_interruption(uuid, text) from public, anon;
grant execute on function public.get_live_interruption(uuid), public.request_live_interruption(uuid),
  public.answer_live_interruption(uuid, text), public.cancel_live_interruption(uuid),
  public.confirm_live_interruption(uuid, text) to authenticated;
