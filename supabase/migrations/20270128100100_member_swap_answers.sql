-- Tanda 4 (gestión de personas, 13/12/2026).
-- 1. After «No puedo» the person can still propose who covers them, and that
--    request can be approved. What makes a request stale is somebody else
--    having taken the post (replaced_by_id), not the decline.
-- 2. Approving tells whoever asked, as rejecting already did.
do $do$
declare r record; fid oid; def text; patched text;
begin
  for r in select * from (values
    ('public', 'request_swap',
      $a$or a.replaced_by_id is not null or a.status = 'unavailable' then$a$,
      $a$or a.replaced_by_id is not null then$a$),
    ('public', 'decide_swap',
      $a$or a.replaced_by_id is not null or a.status = 'unavailable'$a$,
      $a$or a.replaced_by_id is not null$a$),
    ('public', 'decide_swap',
      $a$decided_at = clock_timestamp() where id = r.id;
end$a$,
      $a$decided_at = clock_timestamp() where id = r.id;
  insert into public.assignment_notifications
    (org_id, user_id, meeting_id, assignment_id, kind, payload_json)
  select r.org_id, r.requested_by, r.meeting_id, r.assignment_id, 'swap_approved',
    p.payload || jsonb_build_object('proposedPerson',
      (select concat(first_name, ' ', last_name) from public.people
        where id = r.proposed_person_id))
  from private.planner_notice_payload(r.assignment_id) p;
end$a$),
    -- Like the other operational notices, it expires 48 h after the meeting closes.
    ('private', 'expire_operational_notices',
      $a$'swap_rejected', 'planner_swap_request',$a$,
      $a$'swap_rejected', 'swap_approved', 'planner_swap_request',$a$)
  ) as v(sch, fname, old_text, new_text)
  loop
    select p.oid into fid from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
      where n.nspname = r.sch and p.proname = r.fname;
    if fid is null then raise exception '%.%: function not found', r.sch, r.fname; end if;
    def := pg_catalog.pg_get_functiondef(fid);
    patched := replace(def, r.old_text, r.new_text);
    if patched = def then raise exception '%.%: anchor not found', r.sch, r.fname; end if;
    execute patched;
  end loop;
end
$do$;
