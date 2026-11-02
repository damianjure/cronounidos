-- Wrap auth.uid() in a scalar subquery so Postgres evaluates it once per
-- statement instead of once per row. Same semantics, no access change.
alter policy read_memberships on public.memberships
  using ((user_id = (select auth.uid())) or private.can(org_id, 'administer'::permission_action));

alter policy read_profiles on public.profiles
  using ((user_id = (select auth.uid())) or private.shared_profile(user_id));

alter policy read_rows on public.permission_grants
  using ((subject_user_id = (select auth.uid())) or private.can(org_id, 'administer'::permission_action));

alter policy insert_rows on public.permission_grants
  with check (private.can(org_id, 'administer'::permission_action) and (granted_by = (select auth.uid())));

alter policy update_rows on public.permission_grants
  using (private.can(org_id, 'administer'::permission_action) and (granted_by = (select auth.uid())))
  with check (private.can(org_id, 'administer'::permission_action) and (granted_by = (select auth.uid())));
