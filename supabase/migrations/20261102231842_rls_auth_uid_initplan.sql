-- Performance only: evaluate the current user once per statement, not per row.
-- Each predicate is otherwise unchanged; roles and commands stay as they are.
-- Fail fast instead of queueing reads behind a long transaction.
set local lock_timeout = '5s';
alter policy read_rows on public.area_roles
  using ((user_id = (select auth.uid())) OR private.can(org_id, 'administer'::permission_action));
alter policy delete_rows on public.assignment_conflict_exceptions
  using (private.can(org_id, 'assign'::permission_action) AND (approved_by = (select auth.uid())));
alter policy insert_rows on public.assignment_conflict_exceptions
  with check (private.can(org_id, 'assign'::permission_action) AND (approved_by = (select auth.uid())));
alter policy update_rows on public.assignment_conflict_exceptions
  using (private.can(org_id, 'assign'::permission_action) AND (approved_by = (select auth.uid())))
  with check (private.can(org_id, 'assign'::permission_action) AND (approved_by = (select auth.uid())));
alter policy assignment_notifications_mark_read on public.assignment_notifications
  using ((user_id = (select auth.uid())) AND private.is_member(org_id))
  with check ((user_id = (select auth.uid())) AND private.is_member(org_id));
alter policy assignment_notifications_read on public.assignment_notifications
  using ((user_id = (select auth.uid())) AND private.is_member(org_id));
alter policy receipt_insert on public.directory_create_receipts
  with check ((actor_id = (select auth.uid())) AND private.can(org_id, 'assign'::permission_action));
alter policy receipt_read on public.directory_create_receipts
  using ((actor_id = (select auth.uid())) AND private.can(org_id, 'assign'::permission_action));
alter policy receipt_update on public.directory_create_receipts
  using ((actor_id = (select auth.uid())) AND private.can(org_id, 'assign'::permission_action))
  with check ((actor_id = (select auth.uid())) AND private.can(org_id, 'assign'::permission_action));
alter policy insert_rows on public.meeting_revisions
  with check (private.can(org_id, 'plan'::permission_action) AND (created_by = (select auth.uid())) AND (published_at IS NULL));
alter policy read_memberships on public.memberships
  using ((user_id = (select auth.uid())) OR private.can(org_id, 'administer'::permission_action));
alter policy insert_rows on public.permission_grants
  with check (private.can(org_id, 'administer'::permission_action) AND (granted_by = (select auth.uid())));
alter policy read_rows on public.permission_grants
  using ((subject_user_id = (select auth.uid())) OR private.can(org_id, 'administer'::permission_action));
alter policy update_rows on public.permission_grants
  using (private.can(org_id, 'administer'::permission_action) AND (granted_by = (select auth.uid())))
  with check (private.can(org_id, 'administer'::permission_action) AND (granted_by = (select auth.uid())));
alter policy read_profiles on public.profiles
  using ((user_id = (select auth.uid())) OR private.shared_profile(user_id));
alter policy read_rows on public.special_roles
  using ((user_id = (select auth.uid())) OR private.can(org_id, 'administer'::permission_action));
alter policy swap_requests_read on public.swap_requests
  using (private.is_member(org_id) AND ((requested_by = (select auth.uid())) OR private.can(org_id, 'assign'::permission_action, team_id)));
