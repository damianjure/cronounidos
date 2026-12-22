-- Owner decision of 22/12/2026: the record of a sent mail is kept 90 days, long
-- enough to look into «no me llegó». One daily job clears the three mail queues.
-- It never touches notices, feedback answers or history. Re-runnable.
--
-- The 90 days count from the send, or from the queue if it never went out. A row
-- stays longer in three cases:
-- - its send is still open (pending, processing, retry);
-- - private.mail_outbox only: its payload names a meeting date or a month still
--   to come. That row is also what stops a second mail about the same fact, so
--   removing it early could ask somebody twice. Dates are ISO text, compared as
--   text so that one odd payload cannot stop the whole job;
-- - feedback only: the request is still unanswered. It loses the address.
create or replace function private.purge_old_mail(p_now timestamptz default clock_timestamp()) returns integer
language plpgsql security definer set search_path='' as $$
declare
 v_limit timestamptz:=p_now-interval '90 days';
 v_today date:=(p_now at time zone 'America/Argentina/Buenos_Aires')::date;
 v_settled text[]:=array['accepted','review','failed','cancelled'];
 v_feedback uuid[]; v_total integer:=0; v_rows integer;
begin
 delete from private.mail_outbox q
  where q.status=any(v_settled) and coalesce(q.accepted_at,q.created_at)<v_limit
   and coalesce(q.payload->>'date','')<v_today::text
   and coalesce(q.payload->>'month','')<date_trunc('month',v_today)::date::text;
 get diagnostics v_rows=row_count; v_total:=v_total+v_rows;

 delete from private.assignment_email_outbox q
  where q.status=any(v_settled) and coalesce(q.accepted_at,q.created_at)<v_limit;
 get diagnostics v_rows=row_count; v_total:=v_total+v_rows;

 -- Locked first, so that a send finishing meanwhile cannot leave an attempt
 -- behind its mail. An unanswered request keeps its row without the address: a
 -- corrected participation can notify it again, and the row is what stops a
 -- second mail.
 select coalesce(array_agg(l.request_id),'{}') into v_feedback from (
  select q.request_id from private.feedback_email_outbox q
   where q.status=any(v_settled) and coalesce(q.accepted_at,q.created_at)<v_limit
   for update skip locked) l;
 delete from private.feedback_email_attempts a where a.request_id=any(v_feedback);
 update private.feedback_email_outbox q set recipient_email=null
  from private.feedback_requests r
  where q.request_id=any(v_feedback) and r.id=q.request_id and r.submitted_at is null and q.recipient_email is not null;
 delete from private.feedback_email_outbox q using private.feedback_requests r
  where q.request_id=any(v_feedback) and r.id=q.request_id and r.submitted_at is not null;
 get diagnostics v_rows=row_count; v_total:=v_total+v_rows;
 return v_total;
end $$;
revoke all on function private.purge_old_mail(timestamptz) from public,anon,authenticated;

-- Like the other schedulers: embedded engines ship no pg_cron. 06:30 UTC is
-- 03:30 in Buenos Aires.
do $$
begin
 if exists(select 1 from pg_catalog.pg_available_extensions where name='pg_cron') then
  create extension if not exists pg_cron with schema pg_catalog;
  perform cron.schedule('crono-unidos-mail-retention','30 6 * * *','select private.purge_old_mail()');
 else
  raise notice 'pg_cron unavailable: old mail records are NOT cleared. Verify deployment gate before production.';
 end if;
end $$;
