-- Owner decision (10/12/2026): the hidden preacher name is seen only by
-- Administración, the Pastor and the Responsable de Programa (before: also the
-- Responsable de Multimedia, V2 stage 9). Who may hide it does not change
-- (Administración and the Responsable de Programa). A name that is not hidden is
-- still readable by whoever reads the message.
--
-- Patches the live definition of private.can_see_preacher (area_key list only);
-- create or replace keeps its grants and owner. Additive.
--
-- Reversion: put 'multimedia' back in the area_key list of can_see_preacher.
do $$
declare definition text; patched text;
begin
  definition := pg_catalog.pg_get_functiondef('private.can_see_preacher(uuid)'::regprocedure);
  patched := replace(definition, 't.area_key in (''program'', ''multimedia'')', 't.area_key = ''program''');
  if patched = definition then
    raise exception 'can_see_preacher area list not found';
  end if;
  execute patched;
end $$;
