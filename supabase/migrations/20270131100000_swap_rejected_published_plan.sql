-- The rejection notice goes to a member: like the approval one, it speaks of the
-- published plan, never of an unpublished draft.
do $do$
declare fid oid; def text; patched text;
begin
  select p.oid into fid from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'decide_swap';
  if fid is null then raise exception 'public.decide_swap: function not found'; end if;
  def := pg_catalog.pg_get_functiondef(fid);
  patched := replace(def,
    $a$'swap_rejected', p.payload
    from private.planner_notice_payload(r.assignment_id) p;$a$,
    $a$'swap_rejected', p.payload || jsonb_build_object(
      'title', coalesce(v.title, mm.title),
      'date', coalesce(v.local_date, mm.date)::text,
      'time', to_char(coalesce(v.start_local_time, mm.start_local_time), 'HH24:MI'))
    from private.planner_notice_payload(r.assignment_id) p
    join public.meetings mm on mm.id = r.meeting_id
    left join public.meeting_revisions v on v.id = mm.published_revision_id;$a$);
  if patched = def then raise exception 'public.decide_swap: anchor not found'; end if;
  execute patched;
end
$do$;
