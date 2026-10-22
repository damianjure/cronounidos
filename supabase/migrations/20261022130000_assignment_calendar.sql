-- Ola 3 · P2: the caller's own upcoming assignments for a calendar file.
-- Published plan only, never notes; declined assignments are left out.
create function public.my_assignment_calendar()
returns table (
  assignment_id uuid, meeting_id uuid, title text, starts_at timestamptz,
  ends_at timestamptz, team text, role text, activity text,
  status public.confirmation_status
) language sql stable security definer set search_path = '' as $$
  select v.assignment_id, m.id, v.payload ->> 'title', r.scheduled_start,
    r.scheduled_start + make_interval(secs => coalesce(nullif((
      select sum(b.duration_seconds) from public.meeting_blocks b
      where b.revision_id = r.id), 0), 7200)),
    v.payload ->> 'team', v.payload ->> 'role', v.payload ->> 'activity',
    a.status
  from public.profiles me
  join public.meetings m on m.org_id = me.org_id and m.status = 'published'
  join public.meeting_revisions r on r.id = m.published_revision_id
  cross join lateral private.notice_visible_assignments(m.id) v
  join public.assignments a on a.id = v.assignment_id
  where me.user_id = auth.uid() and me.person_id is not null
    and private.is_member(me.org_id)
    and coalesce(r.local_date, m.date) >= current_date
    and exists (select 1 from public.assignments mine
      where mine.meeting_id = m.id and mine.person_id = me.person_id)
    and v.user_id = auth.uid() and v.approved
    and a.status <> 'unavailable'
  order by r.scheduled_start
$$;
revoke all on function public.my_assignment_calendar() from public, anon, authenticated;
grant execute on function public.my_assignment_calendar() to authenticated;
