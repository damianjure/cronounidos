-- V2 stage 5 · team rehearsals (T3): every definer function that reads a
-- meeting by itself (they bypass RLS) now respects the rehearsal audience.
-- The live definitions are rewritten mechanically so that no function is
-- forgotten: three read shapes are covered and the migration fails if a
-- function still reads public.meetings unguarded (private.* trigger helpers
-- and the stage-5 functions are excluded on purpose, see below).
--  1. `from public.meetings where id = X`      → adds `and private.rehearsal_ok(X)`
--  2. `join public.meetings m on …`            → adds the audience test to the ON
--  3. `from public.meetings m` / unaliased list → reads through an audience filter
-- Trigger and guard helpers in `private` run inside the caller's own session
-- and stay as they are, except the read helpers listed in `readers`.
do $$
declare
  r record; d text; n text; patched integer := 0; unknown text[] := '{}';
  readers text[] := array['meeting_day','notice_visible_assignments','live_topic_readable','open_meeting'];
  -- Creators (insert general meetings) and a function that reaches the meeting only through open_meeting.
  skipped text[] := array['create_editor_meeting','claim_area_task'];
begin
  for r in
    select p.oid, n2.nspname sch, p.proname
    from pg_proc p join pg_namespace n2 on n2.oid = p.pronamespace
    where n2.nspname in ('public', 'private') and p.prokind = 'f'
      and pg_get_functiondef(p.oid) ~ 'public\.meetings'
      and pg_get_functiondef(p.oid) !~ 'rehearsal_ok|owner_team_id'
      and p.proname !~ 'rehearsal' and not (p.proname = any(skipped))
      and (n2.nspname = 'public' or p.proname = any(readers))
  loop
    d := pg_get_functiondef(r.oid);
    n := d;
    n := regexp_replace(n, '(from\s+public\.meetings\s+where\s+id\s*=\s*)([A-Za-z_][A-Za-z0-9_.]*)(::\w+)?', '\1\2\3 and private.rehearsal_ok(\2)', 'gi');
    n := regexp_replace(n, '(from\s+public\.meetings\s+where\s+id\s*=\s*)(\(target->>''id''\)::uuid)', '\1\2 and private.rehearsal_ok(\2)', 'gi');
    n := regexp_replace(n, '(from\s+)public\.meetings(\s+where\s+)(?!id\s*=)', '\1(select * from public.meetings where owner_team_id is null or private.rehearsal_ok(id)) meetings\2', 'gi');
    n := regexp_replace(n, '(join\s+public\.meetings\s+)(?!on\y)([A-Za-z_]\w*)(\s+on\s+)', '\1\2\3(\2.owner_team_id is null or private.rehearsal_ok(\2.id)) and ', 'gi');
    n := regexp_replace(n, '(from\s+)public\.meetings(\s+)(?!(?:where|join|left|inner|order|group|limit|for|on)\y)([A-Za-z_]\w*)', '\1(select * from public.meetings where owner_team_id is null or private.rehearsal_ok(id))\2\3', 'gi');
    if n = d then
      -- Only a variable declaration (the meeting is reached through a patched helper): nothing to guard here.
      if not exists(select 1 from regexp_split_to_table(d, E'\n') l where l ~* 'public\.meetings' and l !~* 'declare' and l !~* '^\s*\w+\s+public\.meetings\s*;') then continue; end if;
      unknown := unknown || (r.sch || '.' || r.proname || ': ' || (select string_agg(trim(l), ' | ') from regexp_split_to_table(d, E'\n') l where l ~* 'public\.meetings' and l !~* 'declare'));
      continue;
    end if;
    begin execute n; exception when others then raise exception 'patching %.% failed: %', r.sch, r.proname, sqlerrm; end;
    patched := patched + 1;
  end loop;
  if cardinality(unknown) > 0 then raise exception 'unpatched readers: %', array_to_string(unknown, E'\n'); end if;
  raise notice 'rehearsal audience: % functions patched', patched;
end $$;
