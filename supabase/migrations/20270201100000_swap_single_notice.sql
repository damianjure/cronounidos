-- Whoever asked for a swap that was approved gets the approval notice only:
-- «you no longer hold the post» would say the same thing twice.
do $do$
declare fid oid; def text; patched text;
begin
  select p.oid into fid from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and p.proname = 'reconcile_assignment_notices';
  if fid is null then
    raise exception 'private.reconcile_assignment_notices: function not found';
  end if;
  def := pg_catalog.pg_get_functiondef(fid);
  patched := replace(def,
    $a$where a.id = s.assignment_id and a.status = 'unavailable');$a$,
    $a$where a.id = s.assignment_id and a.status = 'unavailable')
    and not exists (
      select 1 from public.swap_requests r
      where r.assignment_id = s.assignment_id and r.requested_by = s.user_id
        and r.status = 'approved');$a$);
  if patched = def then
    raise exception 'private.reconcile_assignment_notices: anchor not found';
  end if;
  execute patched;
end
$do$;
