-- 20261204090000 redefined meeting_summary_core from its original text and so
-- dropped the private-rehearsal gate that 20261117110000 had patched into it:
-- someone with `plan` could read the summary of another team's rehearsal by id.
-- Additive: restore the gate in the live definition (same mechanical patch as
-- the readers migration), leaving the rest of the function as it is. The
-- wrapper gets the same gate (defence in depth): it was created after that
-- patch and so never had it.
do $$
declare definition text; old_text text;
begin
  definition = pg_catalog.pg_get_functiondef('public.meeting_summary_core(uuid)'::regprocedure);
  if position('private.rehearsal_ok(p_meeting)' in definition) > 0 then return; end if;
  old_text = 'from public.meetings where id = p_meeting;';
  if position(old_text in definition) = 0 then raise exception 'Expected meetings lookup not found in meeting_summary_core'; end if;
  execute replace(definition, old_text, 'from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting);');
end $$;

do $$
declare definition text; old_text text;
begin
  definition = pg_catalog.pg_get_functiondef('public.meeting_summary(uuid)'::regprocedure);
  if position('private.rehearsal_ok(p_meeting)' in definition) > 0 then return; end if;
  old_text = 'select * into m from public.meetings where id = p_meeting;';
  if position(old_text in definition) = 0 then raise exception 'Expected meetings lookup not found in meeting_summary'; end if;
  execute replace(definition, old_text, 'select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting);');
end $$;

revoke all on function public.meeting_summary_core(uuid) from public, anon, authenticated;
grant execute on function public.meeting_summary(uuid) to authenticated;
