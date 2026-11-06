-- A direct SELECT reveals more than the manager inbox should: person/user IDs,
-- decision metadata, and non-pending history. Keep direct table access for a
-- requester to see their own rows and for administrators; responsible users
-- use list_team_join_requests(), which returns only pending name labels.
drop policy read_rows on public.team_join_requests;
create policy read_rows on public.team_join_requests for select to authenticated
using (
  user_id = auth.uid()
  or private.can(org_id, 'administer')
);
