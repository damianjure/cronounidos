-- Quiet hours for mail: from 22:00 to 07:59 America/Argentina/Buenos_Aires no
-- first attempt of a mail starts, in any of the three queues. Held rows stay
-- pending and untouched, and are served from 08:00. Not held: a send that
-- already began (attempts > 0; its 10-minute window would expire), mail_outbox
-- class «account» (security mail goes out always), and «meeting_reminder»
-- (each person picks its hour in Mi cuenta, so waiting until 8 would make the
-- text «Mañana te toca» false). Additive and safe to run again.

-- The rule. mail_quiet_now() is the only place that reads the clock, so a test
-- can replace it.
create or replace function private.mail_quiet(p_now timestamptz) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce(extract(hour from p_now at time zone 'America/Argentina/Buenos_Aires')>=22
  or extract(hour from p_now at time zone 'America/Argentina/Buenos_Aires')<8,false)
$$;
revoke all on function private.mail_quiet(timestamptz) from public,anon,authenticated;

create or replace function private.mail_quiet_now() returns boolean
language sql volatile security definer set search_path='' as $$
 select private.mail_quiet(clock_timestamp())
$$;
revoke all on function private.mail_quiet_now() from public,anon,authenticated;

-- The three claims keep the body of their current definition. One condition is
-- added to the SELECT's WHERE (never inside the loop: a held row must not use
-- up the LIMIT of rows read).
do $do$
declare d text; n text;
begin
 d:=pg_get_functiondef('public.claim_assignment_emails(text,text,integer)'::regprocedure);
 if position('private.mail_quiet_now' in d)=0 then
  n:=replace(d,
   E'q.next_attempt_at<=clock_timestamp()\n  order by q.next_attempt_at,q.created_at,q.id limit 50',
   E'q.next_attempt_at<=clock_timestamp() and not (private.mail_quiet_now() and q.status=\'pending\' and q.attempts=0)\n  order by q.next_attempt_at,q.created_at,q.id limit 50');
  if n=d then raise exception 'claim_assignment_emails quiet-hours patch did not apply'; end if;
  execute n;
 end if;
end $do$;
revoke all on function public.claim_assignment_emails(text,text,integer) from public,anon,authenticated;
do $$begin
 if exists(select 1 from pg_roles where rolname='service_role') then
  grant execute on function public.claim_assignment_emails(text,text,integer) to service_role;
 end if;
end $$;

do $do$
declare d text; n text;
begin
 d:=pg_get_functiondef('public.claim_mail_emails(text,text,integer,text[])'::regprocedure);
 if position('private.mail_quiet_now' in d)=0 then
  n:=replace(d,
   E'q.next_attempt_at<=clock_timestamp()\n  order by case q.class',
   E'q.next_attempt_at<=clock_timestamp()\n  and not (private.mail_quiet_now() and q.status=\'pending\' and q.attempts=0 and q.class<>\'account\' and q.kind<>\'meeting_reminder\')\n  order by case q.class');
  if n=d then raise exception 'claim_mail_emails quiet-hours patch did not apply'; end if;
  execute n;
 end if;
end $do$;
revoke all on function public.claim_mail_emails(text,text,integer,text[]) from public,anon,authenticated;
do $$begin
 if exists(select 1 from pg_roles where rolname='service_role') then
  grant execute on function public.claim_mail_emails(text,text,integer,text[]) to service_role;
 end if;
end $$;

do $do$
declare d text; n text;
begin
 d:=pg_get_functiondef('public.claim_feedback_emails(text,text,integer)'::regprocedure);
 if position('private.mail_quiet_now' in d)=0 then
  n:=replace(d,
   E'q.next_attempt_at<=clock_timestamp()\n order by q.next_attempt_at,q.request_id',
   E'q.next_attempt_at<=clock_timestamp()\n and not (private.mail_quiet_now() and q.status=\'pending\' and q.attempts=0)\n order by q.next_attempt_at,q.request_id');
  if n=d then raise exception 'claim_feedback_emails quiet-hours patch did not apply'; end if;
  execute n;
 end if;
end $do$;
revoke all on function public.claim_feedback_emails(text,text,integer) from public,anon,authenticated;
do $$begin
 if exists(select 1 from pg_roles where rolname='service_role') then
  grant execute on function public.claim_feedback_emails(text,text,integer) to service_role;
 end if;
end $$;

-- The dispatcher must not wake the worker for rows that are only held: the
-- same condition goes into each of its three «is something due» checks.
do $do$
declare d text; n text;
begin
 d:=pg_get_functiondef('private.kick_feedback_email_worker()'::regprocedure);
 if position('private.mail_quiet_now' in d)=0 then
  n:=replace(d,
   'from private.mail_outbox m where m.next_attempt_at<=clock_timestamp() and ',
   'from private.mail_outbox m where m.next_attempt_at<=clock_timestamp() and not (private.mail_quiet_now() and m.status=''pending'' and m.attempts=0 and m.class<>''account'' and m.kind<>''meeting_reminder'') and ');
  if n=d then raise exception 'kick_feedback_email_worker mail_outbox quiet-hours patch did not apply'; end if;
  d:=n;
  n:=replace(d,
   'from private.assignment_email_outbox a where a.next_attempt_at<=clock_timestamp() and ',
   'from private.assignment_email_outbox a where a.next_attempt_at<=clock_timestamp() and not (private.mail_quiet_now() and a.status=''pending'' and a.attempts=0) and ');
  if n=d then raise exception 'kick_feedback_email_worker assignment quiet-hours patch did not apply'; end if;
  d:=n;
  n:=replace(d,
   'where r.submitted_at is null and q.next_attempt_at<=clock_timestamp() and ',
   'where r.submitted_at is null and q.next_attempt_at<=clock_timestamp() and not (private.mail_quiet_now() and q.status=''pending'' and q.attempts=0) and ');
  if n=d then raise exception 'kick_feedback_email_worker feedback quiet-hours patch did not apply'; end if;
  execute n;
 end if;
end $do$;
revoke all on function private.kick_feedback_email_worker() from public,anon,authenticated;
