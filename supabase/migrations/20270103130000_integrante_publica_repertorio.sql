-- Owner decision (10/12/2026): the Música Integrante publishes the repertoire too
-- (before: only the Responsable and Administración, decision of 28/10/2026). The
-- decision came with a change log and an undo for Música's writes (separate work).
--
-- * share_repertoire: guard is_music_writer (Responsable, Integrante, Admin).
-- * get_repertoire: its «canShare» flag follows the same rule, so the screen shows
--   the «Compartir» button to the same people the function lets in.
-- * The three advance-repertoire functions end by sharing, so they follow the same
--   rule (on a database where a branch had restricted them to the Responsable this
--   file undoes that; where they were never restricted nothing changes).
--
-- The live definitions are patched, not re-created from an older file: later
-- migrations patched them too (20261229100000_restore_rehearsal_gates.sql put the
-- rehearsal gate back on share_repertoire), and copying an old body would drop it.
-- Additive; signatures and grants are kept.
--
-- Reversion: replace private.is_music_writer( by private.is_music_lead( in the
-- «canShare» flag of get_repertoire and in the guard of share_repertoire.

do $$
declare f record; definition text; patched text;
begin
  for f in
    select * from (values
      ('public.share_repertoire(uuid)', true),
      ('public.get_repertoire(uuid)', true),
      ('public.save_advance_repertoire(uuid,text,date,uuid,jsonb,text)', false),
      ('public.choose_advance_meeting(uuid,uuid)', false),
      ('public.retry_advance_repertoire(uuid)', false)
    ) as targets(signature, required)
  loop
    definition := pg_catalog.pg_get_functiondef(f.signature::regprocedure);
    patched := replace(definition, 'private.is_music_lead(', 'private.is_music_writer(');
    if patched = definition then
      if f.required then raise exception 'Música lead guard not found in %', f.signature; end if;
    else
      execute patched;
    end if;
  end loop;
end $$;
