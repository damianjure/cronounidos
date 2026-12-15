-- save_repertoire took the meeting row lock before checking permission, so any
-- signed-in user who knew a meeting id could hold that row for an instant.
-- Check who is asking first; the lock and everything else stay as they were.
do $migration$
declare
  definition text;
  lock_line text := '  perform 1 from public.meetings where id = p_meeting for update;';
begin
  definition = pg_catalog.pg_get_functiondef('public.save_repertoire(uuid,jsonb,text,integer)'::regprocedure);
  if (length(definition) - length(replace(definition, lock_line, ''))) <> length(lock_line) then
    raise exception 'save_repertoire lock line not found exactly once';
  end if;
  execute replace(definition, lock_line,
    '  if auth.uid() is null or not exists (select 1 from public.meetings m where m.id = p_meeting and private.is_music_writer(m.org_id)) then raise exception ''Forbidden''; end if;' || chr(10) || lock_line);
end
$migration$;
