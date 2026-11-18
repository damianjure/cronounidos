-- Puestos and the team editor read «Aún no sabe» and the manager's note
-- (owner decision 17/11/2026). 20261206100000 left the team editor showing
-- `unsure` as pending because its schema knew three statuses; the screens now
-- know the fourth, so the real status travels.
-- No read is widened. Each function already limits its rows to whoever can
-- `assign` (and `read_people`) for the assignment's team, the same people
-- `set_assignment_note` lets write the note; the note is one more field of rows
-- they already see (it was readable by them through public.assignments).
do $do$
declare r record; fid oid; def text; patched text;
begin
  for r in select * from (values
    ('public', 'get_meeting_staffing',
      $a$'respondedAt',a.responded_at) from public.assignments a$a$,
      $a$'respondedAt',a.responded_at,'note',a.manager_note) from public.assignments a$a$),
    ('public', 'get_block_staffing',
      $a$'status',a.status) order by b.sort_order$a$,
      $a$'status',a.status,'note',a.manager_note) order by b.sort_order$a$),
    ('public', 'get_team_block_responsibles',
      $a$'status', case when a.status = 'unsure' then 'pending' else a.status::text end)$a$,
      $a$'status', a.status, 'note', a.manager_note)$a$)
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
