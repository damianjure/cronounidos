-- Live mode v2 · T4: did the meetings keep the planned times? For each
-- finished meeting in the period: every activity's planned start and
-- duration (from the frozen live revision) against the real ones recorded by
-- the live console, with the differences in minutes. Administrators only.
create function public.timing_report(p_org uuid, p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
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
      r.scheduled_start, live.started_at, live.closed_at
    from public.meetings m
    join public.meeting_live_state live on live.meeting_id = m.id and live.status = 'finished'
      and live.closed_at is not null
    join public.meeting_revisions r on r.id = live.revision_id
    where m.org_id = p_org and coalesce(r.local_date, m.date) between p_from and p_to
  ), blocks as (
    select mt.id as meeting_id, b.id, b.name, b.sort_order, b.duration_seconds,
      mt.scheduled_start + coalesce(sum(b.duration_seconds) over (
        partition by mt.id order by b.sort_order, b.id
        rows between unbounded preceding and 1 preceding), 0) * interval '1 second' as planned_start,
      e.actual_started_at, e.actual_ended_at
    from meetings mt
    join public.meeting_blocks b on b.revision_id = mt.revision_id
    left join private.block_executions e on e.block_id = b.id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'meetingId', mt.id, 'title', mt.title, 'date', mt.day::text,
    'plannedStart', mt.scheduled_start, 'startedAt', mt.started_at, 'closedAt', mt.closed_at,
    'plannedSeconds', (select coalesce(sum(duration_seconds), 0) from blocks where meeting_id = mt.id),
    'actualSeconds', round(extract(epoch from mt.closed_at - mt.started_at)),
    'blocks', (select coalesce(jsonb_agg(jsonb_build_object(
        'name', bl.name,
        'plannedStart', bl.planned_start,
        'plannedSeconds', bl.duration_seconds,
        'actualStart', bl.actual_started_at,
        'actualSeconds', case when bl.actual_ended_at is not null
          then round(extract(epoch from bl.actual_ended_at - bl.actual_started_at)) end
      ) order by bl.sort_order, bl.id), '[]'::jsonb) from blocks bl where bl.meeting_id = mt.id)
  ) order by mt.day desc, mt.id), '[]'::jsonb)
  into result
  from meetings mt;
  return result;
end
$$;
revoke all on function public.timing_report(uuid, date, date) from public, anon, authenticated;
grant execute on function public.timing_report(uuid, date, date) to authenticated;
