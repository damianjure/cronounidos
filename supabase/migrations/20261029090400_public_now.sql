-- U12 · «Ahora» on the anonymous surface. For each published meeting that is
-- running it returns ONLY the title of the current public block; while an
-- internal block runs it keeps the last public one that started. No names,
-- songs, notes, internal blocks, times or counts: four columns, nothing else.
-- Meeting ids come from the already public public_agenda.
create function public.public_now(p_meeting uuid default null)
returns table(meeting_id uuid, activity text, sort_order integer, is_free boolean)
language sql stable security definer set search_path = '' as $$
  select s.meeting_id, case when b.kind = 'free' then 'Libre' else b.name end, b.sort_order, b.kind = 'free'
  from public.meeting_live_state s
  join public.meetings m on m.id = s.meeting_id and m.status = 'published'
  join lateral (
    select x.* from public.meeting_blocks x
    join private.block_executions e on e.block_id = x.id
    where x.revision_id = s.revision_id and x.visibility = 'public'
    order by e.actual_started_at desc, x.sort_order desc limit 1
  ) b on true
  where s.status = 'running' and (p_meeting is null or s.meeting_id = p_meeting)
  order by s.started_at desc
  limit 20
$$;
revoke all on function public.public_now(uuid) from public;
grant execute on function public.public_now(uuid) to anon, authenticated;
