-- Speed only: the same answer without reading the whole list (26/12/2026).
--
-- `pg_timezone_names` opens every time zone file of the server on each read:
-- about 220 ms the first time in a connection and 18 ms after that, measured on
-- the real database. Saving a meeting read it three times, and every change to
-- `meetings` (publish, assign, move the live on) read it once.
-- The usual zone is accepted at once; any other one, or none, is still looked up
-- in the same list, with the same error when it is not there.
--
-- `create or replace` keeps the owner and the grants of the three functions.
-- Reverse: take the added condition out of them.

do $patch$
declare
  target record;
  body text;
  lookup text;
  patched text;
begin
  for target in
    select * from (values
      ('private.validate_meeting()', 'new.timezone'),
      ('private.validate_revision()', 'new.timezone'),
      ('private.write_editor_revision(uuid,jsonb,jsonb,boolean)', 'p_metadata->>''timezone''')
    ) as t(fn, zone)
  loop
    body = pg_get_functiondef(target.fn::regprocedure);
    lookup = 'not exists(select 1 from pg_catalog.pg_timezone_names where name=' || target.zone || ')';
    if position('is distinct from ''America/Argentina/Buenos_Aires''' in body) > 0 then continue; end if;
    patched = replace(body, 'if ' || lookup || ' then',
      'if ' || target.zone || ' is distinct from ''America/Argentina/Buenos_Aires'' and ' || lookup || ' then');
    if patched = body then raise exception '%: time zone check not found', target.fn; end if;
    execute patched;
  end loop;
end $patch$;
