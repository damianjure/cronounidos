-- Audit 16/12/2026 (docs/diagnostico-codigo-2026-12-16.md, point 8): four public
-- functions that nothing in the app, in another SQL function, in a policy, in a
-- view, in supabase/functions or in scripts/ calls. Any signed-in user could still
-- execute them: surplus attack surface, no known failure.
--
-- Only the permission goes away. The functions stay, so this is reversible.
--   public.can_manage_church_calendar(uuid)
--   public.feedback_mention_options(uuid)   (replaced by feedback_request_mention_options)
--   public.list_task_suggestions(uuid)
--   public.series_renumber_preview(uuid, date, time, uuid)
--
-- Revert (one statement per function):
--   grant execute on function public.<name>(<args>) to authenticated;
-- Revoking from `public` and `anon` too is a no-op where they never had it.
revoke execute on function public.can_manage_church_calendar(uuid) from public, anon, authenticated;
revoke execute on function public.feedback_mention_options(uuid) from public, anon, authenticated;
revoke execute on function public.list_task_suggestions(uuid) from public, anon, authenticated;
revoke execute on function public.series_renumber_preview(uuid, date, time, uuid) from public, anon, authenticated;
