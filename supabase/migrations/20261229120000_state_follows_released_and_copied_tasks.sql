-- Two writers changed tasks without recalculating the team state, so a team
-- could stay «Lista» with a necesaria task pending: releasing a finished task
-- and copying template tasks into a meeting.
-- Additive: patches the effective definitions, keeping earlier changes.
do $$
declare def text; patched text;
begin
  def := pg_get_functiondef('public.release_area_task(uuid)'::regprocedure);
  patched := regexp_replace(def, '(where id = t\.id and done;)',
    E'\\1\n  perform private.recompute_area_state(t.org_id, t.meeting_id, t.team_id, false);');
  if patched = def then raise exception 'release_area_task patch did not apply'; end if;
  execute patched;

  def := pg_get_functiondef('public.copy_template_area_prep(uuid,uuid,boolean,jsonb)'::regprocedure);
  patched := regexp_replace(def, '(\s+if not p_copy_indications then)',
    E'\n  perform private.recompute_area_state(m.org_id, m.id, a.team_id, true)\n'
    || E'    from (select distinct team_id from public.area_tasks where meeting_id = m.id) a;\\1');
  if patched = def then raise exception 'copy_template_area_prep patch did not apply'; end if;
  execute patched;
end $$;
