-- Cancelling a meeting with parallel programmes mails each person once: the
-- family shares one `fact`, so the queue's unique key merges them. The parent's
-- title wins when the person serves in it too.
do $do$
declare d text; n text;
  fact_anchor text := $a$case when fact_kind='planner_unavailable_response' then new.assignment_id else new.meeting_id end::text,$a$;
  merge_anchor text := $a$do update set items=q.items||excluded.items;$a$;
begin
  d := pg_get_functiondef('private.enqueue_assignment_email()'::regprocedure);
  if (length(d) - length(replace(d, fact_anchor, ''))) <> length(fact_anchor)
    or (length(d) - length(replace(d, merge_anchor, ''))) <> length(merge_anchor) then
    raise exception 'enqueue_assignment_email patch did not apply';
  end if;
  n := replace(d, fact_anchor, $a$case when fact_kind='planner_unavailable_response' then new.assignment_id
   when fact_kind='meeting_cancelled' then (select coalesce(f.parent_meeting_id,f.id) from public.meetings f where f.id=new.meeting_id)
   else new.meeting_id end::text,$a$);
  n := replace(n, merge_anchor, $a$do update set items=q.items||excluded.items,
  meeting_id=case when excluded.meeting_id::text=excluded.fact then excluded.meeting_id else q.meeting_id end;$a$);
  execute n;
end $do$;
