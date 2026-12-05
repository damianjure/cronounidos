-- A team cannot be marked «Lista» while it has necesaria tasks without doing
-- (owner decision, 05/12/2026). Optional tasks do not block, and «Pendiente»
-- and «No interviene» stay available. Existing states are not rewritten.
-- Additive: patches the effective definition, keeping earlier changes.
do $$
declare
  def text := pg_get_functiondef('public.set_area_state(uuid,uuid,text)'::regprocedure);
  patched text;
begin
  patched := regexp_replace(def,
    '(raise exception ''Invalid state''; end if;)',
    E'\\1\n  -- open_meeting already holds the meeting row, so task writes wait.\n'
    || E'  if p_state = ''ready'' and exists(select 1 from public.area_tasks t\n'
    || E'    where t.meeting_id = m.id and t.team_id = p_team and t.status = ''active''\n'
    || E'      and t.required and not t.done) then\n'
    || E'    raise exception ''Pending tasks'';\n'
    || E'  end if;');
  if patched = def then raise exception 'set_area_state patch did not apply'; end if;
  execute patched;
end $$;
