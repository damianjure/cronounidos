-- Role test of /mi-area (05/12/2026): later redefinitions dropped the private
-- rehearsal gate, so people outside a team's rehearsal could read its tasks,
-- notes and names, and a Music lead could reach sharing its repertoire.
-- Additive: puts `private.rehearsal_ok` back on the live definitions.
-- Ordinary meetings are unaffected (the gate is true without an owner team).
-- Parallel-program children follow private.program_ok through the same gate,
-- as they did before the redefinitions.
do $$
declare f record; definition text; patched text;
begin
  for f in
    select * from (values
      ('public.list_area_prep(uuid,uuid)'),
      ('public.get_team_block_notes(uuid,uuid)'),
      ('public.share_repertoire(uuid)')
    ) as targets(signature)
  loop
    definition := pg_catalog.pg_get_functiondef(f.signature::regprocedure);
    patched := regexp_replace(definition,
      '(from\s+public\.meetings\s+where\s+id\s*=\s*p_meeting)(?!\s+and\s+private\.rehearsal_ok)',
      '\1 and private.rehearsal_ok(p_meeting)', 'gi');
    if patched = definition then
      raise exception 'Meeting lookup not found in %', f.signature;
    end if;
    execute patched;
  end loop;
end $$;
