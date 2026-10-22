-- Read-only projection: the caller's existing table grants and RLS still apply.
-- Published metadata wins; only an initial draft uses its current revision.
create view public.meeting_list with (security_invoker = true) as
select m.id, m.org_id, coalesce(r.title,m.title) as title,
       coalesce(r.local_date,m.date) as date, m.status, m.version,
       m.draft_revision_id, m.published_revision_id,
       coalesce(r.start_local_time,m.start_local_time) as start_local_time,
       coalesce(r.timezone,m.timezone) as timezone
from public.meetings m
join public.meeting_revisions r
  on r.id=coalesce(m.published_revision_id,m.draft_revision_id)
 and r.meeting_id=m.id and r.org_id=m.org_id;
revoke all on public.meeting_list from public,anon,authenticated;
grant select on public.meeting_list to authenticated;
comment on view public.meeting_list is 'Caller-RLS protected operational meeting metadata, no notes or people; read only.';
notify pgrst, 'reload schema';
