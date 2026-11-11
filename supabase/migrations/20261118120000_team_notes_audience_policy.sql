-- V2 stage 8 · team_notes hangs from a meeting: same audience guard as every
-- table with meeting_id (invariant of stage 5). The table has no grants and no
-- permissive policy; this keeps the invariant uniform and fail-closed.
create policy rehearsal_audience on public.team_notes as restrictive for select to authenticated
  using (meeting_id is null or private.rehearsal_ok(meeting_id));
