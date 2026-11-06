-- Cover the foreign keys of the newly introduced request table and avoid
-- evaluating auth.uid() once per visible row in its direct-read policy.
create index if not exists team_join_requests_decided_by_idx
  on public.team_join_requests (decided_by);
create index if not exists team_join_requests_org_person_idx
  on public.team_join_requests (org_id, person_id);
create index if not exists team_join_requests_org_team_idx
  on public.team_join_requests (org_id, team_id);
create index if not exists team_join_requests_user_idx
  on public.team_join_requests (user_id);

drop policy if exists read_rows on public.team_join_requests;
create policy read_rows on public.team_join_requests for select to authenticated
using (
  user_id = (select auth.uid())
  or private.can(org_id, 'administer')
);
