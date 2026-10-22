-- Rollout baseline: assignments already visible in published plans count as
-- already told, so activating notices on an existing database does not send
-- "Te asignaron" for every past assignment at the next unrelated change.
-- Creates no notification rows.
insert into private.assignment_notice_state
  (assignment_id, user_id, org_id, meeting_id, visible, payload_json)
select v.assignment_id, v.user_id, m.org_id, m.id, true, v.payload
from public.meetings m
cross join lateral private.notice_visible_assignments(m.id) v
where m.status = 'published' and v.approved
on conflict (assignment_id, user_id) do nothing;
