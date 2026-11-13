-- E15 T2 · complete close of a live meeting. transition_live is NOT redefined:
-- on 'close' it already ends the activity in progress at the close instant and
-- records who closed (private.meeting_live_events.actor_user_id). This adds,
-- around it and additively:
--   * the activity that ended BECAUSE of the close is marked, so the report can
--     say «terminó por el cierre de la reunión» (its real start is kept);
--   * a notice «meeting_closed» to the people assigned to the meeting (not to
--     whoever closed it), with the name of whoever closed and, if any, the
--     activity that was cut by the close;
--   * the timing report says who closed and which activity ended by the close.

alter table private.block_executions add column ended_by_close boolean not null default false;

create or replace function private.live_close_record() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_by text; v_cut text; m public.meetings;
begin
  if not (old.status = 'running' and new.status = 'finished' and new.closed_at is not null) then return new; end if;
  -- Only the activity that was still running when the close came ends exactly at
  -- the close instant; earlier ones ended at their own transition.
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
    -- Allow-list of keys: only what the notice shows, never the rest of the payload.
    jsonb_strip_nulls(jsonb_build_object('title', s.payload_json -> 'title', 'date', s.payload_json -> 'date',
      'time', s.payload_json -> 'time', 'team', s.payload_json -> 'team', 'person', v_by, 'activity', v_cut))
  from private.assignment_notice_state s
  where s.meeting_id = new.meeting_id and s.visible and s.user_id is distinct from auth.uid()
  order by s.user_id, s.assignment_id;
  return new;
end $$;
revoke all on function private.live_close_record() from public, anon, authenticated;
create trigger live_close_record after update of status on public.meeting_live_state
  for each row execute function private.live_close_record();

-- Same function as the one in force (it already reads rehearsal-aware meetings)
-- plus who closed and the activity cut by the close.
create or replace function public.timing_report(p_org uuid, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  result jsonb;
begin
  if not private.can(p_org, 'administer') then raise exception 'Forbidden'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 730 then
    raise exception 'Invalid range';
  end if;
  with meetings as (
    select m.id, coalesce(r.title, m.title) as title,
      coalesce(r.local_date, m.date) as day, r.id as revision_id,
      r.scheduled_start, live.started_at, live.closed_at,
      (select coalesce(private.person_label(m.org_id, ev.actor_user_id),
         (select nullif(btrim(pr.display_name), '') from public.profiles pr where pr.user_id = ev.actor_user_id))
         from private.meeting_live_events ev where ev.meeting_id = m.id and ev.command = 'close'
         order by ev.at desc limit 1) as closed_by
    from (select * from public.meetings where owner_team_id is null or private.rehearsal_ok(id)) m
    join public.meeting_live_state live on live.meeting_id = m.id and live.status = 'finished'
      and live.closed_at is not null
    join public.meeting_revisions r on r.id = live.revision_id
    where m.org_id = p_org and coalesce(r.local_date, m.date) between p_from and p_to
  ), blocks as (
    select mt.id as meeting_id, b.id, b.name, b.kind, b.sort_order, b.duration_seconds,
      mt.scheduled_start + coalesce(sum(b.duration_seconds) over (
        partition by mt.id order by b.sort_order, b.id
        rows between unbounded preceding and 1 preceding), 0) * interval '1 second' as planned_start,
      e.actual_started_at, e.actual_ended_at, coalesce(e.ended_by_close, false) as ended_by_close
    from meetings mt
    join public.meeting_blocks b on b.revision_id = mt.revision_id and b.kind <> 'header'
    left join private.block_executions e on e.block_id = b.id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'meetingId', mt.id, 'title', mt.title, 'date', mt.day::text,
    'plannedStart', mt.scheduled_start, 'startedAt', mt.started_at, 'closedAt', mt.closed_at,
    'closedBy', mt.closed_by,
    'plannedSeconds', (select coalesce(sum(duration_seconds), 0) from blocks where meeting_id = mt.id),
    'actualSeconds', round(extract(epoch from mt.closed_at - mt.started_at)),
    'blocks', (select coalesce(jsonb_agg(jsonb_build_object(
        'name', bl.name,
        'free', bl.kind = 'free',
        'plannedStart', bl.planned_start,
        'plannedSeconds', bl.duration_seconds,
        'actualStart', bl.actual_started_at,
        'endedByClose', bl.ended_by_close,
        'actualSeconds', case when bl.actual_ended_at is not null
          then round(extract(epoch from bl.actual_ended_at - bl.actual_started_at)) end
      ) order by bl.sort_order, bl.id), '[]'::jsonb) from blocks bl where bl.meeting_id = mt.id)
  ) order by mt.day desc, mt.id), '[]'::jsonb)
  into result
  from meetings mt;
  return result;
end $$;
