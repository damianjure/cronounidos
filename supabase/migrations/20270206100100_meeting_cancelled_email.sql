-- Fifth assignment mail (owner's decision, 14/12/2026): a cancelled meeting.
-- The bell already writes `meeting_cancelled` for whoever had a post in the
-- published plan; this only lets that fact into the same queue. Still off until
-- the switches of 20270205100000 are on.
-- Not reversible by dropping: restore the check, trigger and function of
-- 20270205100000 after deleting the rows of this kind.
alter table private.assignment_email_outbox drop constraint assignment_email_outbox_kind_check;
alter table private.assignment_email_outbox add constraint assignment_email_outbox_kind_check
  check (kind in ('assigned','schedule_changed','removed','planner_unavailable_response','meeting_cancelled'));

drop trigger enqueue_assignment_email on public.assignment_notifications;
create trigger enqueue_assignment_email after insert on public.assignment_notifications
 for each row when (new.kind::text in('assigned','schedule_changed','removed','planner_unavailable_response','meeting_cancelled'))
 execute function private.enqueue_assignment_email();

-- The other kinds need a meeting that is still published; this one, a cancelled
-- one. Account and audience checks come first and are shared.
do $do$
declare d text; n text;
begin
 d:=pg_get_functiondef('private.assignment_email_content(private.assignment_email_outbox)'::regprocedure);
 n:=replace(d,$a$and mt.status='published'$a$,$a$and mt.status::text=case when q.kind='meeting_cancelled' then 'cancelled' else 'published' end$a$);
 if n=d then raise exception 'assignment_email_content status patch did not apply'; end if;
 d:=n;
 n:=replace(d,$a$ elsif q.kind='removed' then$a$,$a$ elsif q.kind='meeting_cancelled' then
  select jsonb_agg(distinct private.mail_role(i)) into roles from jsonb_array_elements(q.items) i;
 elsif q.kind='removed' then$a$);
 if n=d then raise exception 'assignment_email_content kind patch did not apply'; end if;
 execute n;
end $do$;
revoke all on function private.assignment_email_content(private.assignment_email_outbox) from public,anon,authenticated;
