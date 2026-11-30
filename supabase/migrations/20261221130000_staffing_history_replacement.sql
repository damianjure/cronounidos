-- Puestos history says WHO replaced a person (owner decision 30/11/2026), so the
-- screen can link «Reemplazado» to the replacement. It adds the replacement's
-- id and name to each history row of get_meeting_staffing. Same audience as the
-- rest of that read: whoever already sees the position also sees who holds it now
-- (the current assignment of the same position already carries that name).
do $do$
declare fid oid; def text; patched text;
begin
  select p.oid into fid from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'get_meeting_staffing';
  if fid is null then raise exception 'get_meeting_staffing: function not found'; end if;
  def := pg_catalog.pg_get_functiondef(fid);
  patched := replace(def,
    $a$'replaced',a.replaced_by_id is not null,$a$,
    $a$'replaced',a.replaced_by_id is not null,
      'replacementPersonId',(select s.person_id from public.assignments s where s.id=a.replaced_by_id),
      'replacementName',(select rp.first_name||' '||rp.last_name from public.assignments s join public.people rp on rp.id=s.person_id where s.id=a.replaced_by_id),$a$);
  if patched = def then raise exception 'get_meeting_staffing: anchor not found'; end if;
  execute patched;
end
$do$;
