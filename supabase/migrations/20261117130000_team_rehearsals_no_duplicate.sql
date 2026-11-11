-- V2 stage 5 · verifier finding: duplicating a rehearsal would create a normal
-- (public) meeting with its blocks. Rehearsals are not duplicated.
do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.duplicate_editor_meeting(uuid,jsonb,jsonb)'::regprocedure);
  n := regexp_replace(d, '(raise exception ''Forbidden'';end if;)', '\1 if m.owner_team_id is not null then raise exception ''Rehearsal cannot be duplicated'';end if;');
  if n = d then raise exception 'duplicate_editor_meeting patch did not apply'; end if;
  execute n;
end $$;
