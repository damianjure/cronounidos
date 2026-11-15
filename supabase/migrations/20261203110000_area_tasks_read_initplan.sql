-- DB-6: area_tasks.read_rows was the last policy with a bare auth.uid()
-- (auth_rls_initplan advisor). Same rule as 20261124200000; only the call is
-- wrapped in a sub-select so it is evaluated once per query, not per row.
alter policy read_rows on public.area_tasks using (
  (private.can_see_area(org_id, meeting_id, team_id)
    and (status = 'active'
      or (status = 'cancelled' and (private.can_manage_faculties(org_id, team_id) or private.is_production(org_id)))))
  or (status = 'proposed' and private.can_see_area(org_id, meeting_id, team_id)
      and (private.can_manage_faculties(org_id, team_id) or private.is_production(org_id) or proposed_by = (select auth.uid())))
  or (status = 'proposed' and proposed_by = (select auth.uid()) and private.is_member(org_id))
  or (status = 'deleted' and private.is_member(org_id) and private.can(org_id, 'administer')));
