-- Avisos tanda 2 (S1-S5 of odd/tasks/avisos-tanda-2.md): «Enviar a revisión»
-- and «Devuelto» are also mailed (mail kind `review`, class notice, through
-- private.enqueue_mail). `type` in the payload says which one.
--   * pending: each time a draft goes from not pending to pending (a first
--     send, or a send after a return), every person in
--     private.review_recipients gets one mail. A send while it is still
--     pending queues nothing new: it only corrects the title and the date of
--     the mail that has not begun to leave. It does not depend on the
--     in-app notice, which is skipped while an earlier one is unread.
--   * returned: whoever sent the draft gets one mail. The reason never travels
--     by mail: the sender reads it in the draft.
--   * The fact names that exact submission or return («pending:meeting:µs of
--     submitted_at», «returned:meeting:µs of returned_at»); the worker compares
--     it again at send time. Before queuing, the person's still unsent
--     (pending, attempts 0) review mail of the same meeting is cancelled
--     («replaced»): a return replaces an unsent request and the other way round.
--   * At send time (private.review_mail_open, read by claim_mail_emails) the
--     mail is cancelled if the meeting is closed or no longer exists and
--       - pending: that same submission is no longer pending, or the person is
--         no longer in review_recipients or cannot read that meeting (a
--         private team rehearsal is not open to every publisher);
--       - returned: that same return is no longer the current state, or the
--         sender is no longer approved or can no longer edit the meeting.
--   * A failure in the queue never blocks sending or returning. Payload: type,
--     meeting id, title and date of the draft (the draft revision's, else the
--     meeting's) and a first name. Never the reason or any draft content.
-- Not applied anywhere yet. Re-runnable: every statement checks before it
-- changes.

insert into private.mail_kinds(kind,class) values('review','notice')
on conflict(kind) do nothing;

-- Microseconds since the epoch: the exact moment, comparable as text.
create or replace function private.review_mail_stamp(p_at timestamptz) returns text
language sql immutable set search_path='' as $$
 select floor(extract(epoch from p_at)*1000000)::bigint::text
$$;
revoke all on function private.review_mail_stamp(timestamptz) from public,anon,authenticated;

create or replace function private.queue_review_mail() returns trigger
language plpgsql security definer set search_path='' as $$
declare m public.meetings; rv public.meeting_revisions; kind_ text; v_fact text; pl jsonb; r record;
begin
 begin
  if new.status='pending' then
   kind_:='pending';
  elsif new.status='returned' and tg_op='UPDATE' and old.status is distinct from 'returned' then
   kind_:='returned';
  else
   return null;
  end if;
  select * into m from public.meetings where id=new.meeting_id;
  if m.id is null then return null; end if;
  select * into rv from public.meeting_revisions where id=new.revision_id;
  pl:=jsonb_build_object('type',kind_,'meetingId',m.id,
   'title',coalesce(nullif(btrim(rv.title),''),m.title),
   'date',coalesce(rv.local_date,m.date)::text,
   'person',private.mail_first_name(case when kind_='pending' then new.submitted_by else new.returned_by end));
  v_fact:=kind_||':'||m.id||':'||private.review_mail_stamp(case when kind_='pending' then new.submitted_at else new.returned_at end);
  if tg_op='UPDATE' and old.status='pending' and kind_='pending' then
   -- Sent again while pending: same submission, so only what it says changes.
   update private.mail_outbox set payload=payload||jsonb_build_object('title',pl->'title','date',pl->'date')
   where kind='review' and fact=v_fact and status='pending' and attempts=0;
   return null;
  end if;
  for r in
   select x.user_id from (
    select rr.user_id from private.review_recipients(new.org_id,new.submitted_by) rr where kind_='pending'
    union all select new.submitted_by where kind_='returned') x
   order by x.user_id
  loop
   -- A return replaces an unsent request, and the other way round.
   update private.mail_outbox set status='cancelled',last_error='replaced'
   where user_id=r.user_id and kind='review' and status='pending' and attempts=0
    and split_part(fact,':',2)=m.id::text and fact<>v_fact;
   perform private.enqueue_mail(r.user_id,'review',v_fact,jsonb_strip_nulls(pl));
  end loop;
 exception when others then raise warning 'queue_review_mail: %',sqlerrm;
 end;
 return null;
end $$;
revoke all on function private.queue_review_mail() from public,anon,authenticated;

drop trigger if exists queue_review_mail on private.meeting_reviews;
create trigger queue_review_mail after insert or update on private.meeting_reviews
 for each row execute function private.queue_review_mail();

-- Is the review behind a queued mail still true for that person? Read by the
-- worker at send time. The fact is «type:meeting:stamp».
create or replace function private.review_mail_open(p_user uuid,p_fact text) returns boolean
language plpgsql volatile security definer set search_path='' as $$
declare kind_ text; mid uuid; stamp text; m public.meetings; rv private.meeting_reviews; caller text; allowed boolean;
begin
 -- Any error means «not open»: that one mail is cancelled and the worker goes on.
 begin
  kind_:=split_part(p_fact,':',1);
  mid:=split_part(p_fact,':',2)::uuid;
  stamp:=split_part(p_fact,':',3);
  select * into m from public.meetings where id=mid;
  if m.id is null or private.meeting_closed(m.id) then return false; end if;
  select * into rv from private.meeting_reviews where meeting_id=mid;
  if rv.meeting_id is null or rv.status<>kind_ then return false; end if;
  if kind_='pending' then
   if private.review_mail_stamp(rv.submitted_at)<>stamp
    or not exists(select 1 from private.review_recipients(m.org_id,rv.submitted_by) x where x.user_id=p_user) then return false; end if;
  elsif kind_='returned' then
   if private.review_mail_stamp(rv.returned_at)<>stamp or rv.submitted_by<>p_user then return false; end if;
   if not exists(select 1 from public.memberships ms join public.profiles pr on pr.user_id=ms.user_id and pr.approved_at is not null
    where ms.org_id=m.org_id and ms.user_id=p_user and ms.status='approved') then return false; end if;
  else
   return false;
  end if;
  -- The permission rules read auth.uid(): ask as the recipient, then put the
  -- caller back. An error rolls the setting back with this block.
  caller:=coalesce(current_setting('request.jwt.claim.sub',true),'');
  perform set_config('request.jwt.claim.sub',p_user::text,true);
  allowed:=private.can_read_meeting(m.id) and (kind_='pending' or private.editor_allowed(m.org_id));
  perform set_config('request.jwt.claim.sub',caller,true);
  return coalesce(allowed,false);
 exception when others then return false;
 end;
end $$;
revoke all on function private.review_mail_open(uuid,text) from public,anon,authenticated;

-- claim_mail_emails (20270218122200, patched since): same body, one check added
-- before the team_published one. A review that is no longer true is cancelled
-- as «no_longer_valid» (or left for review if a send already began).
do $do$
declare d text; n text;
begin
 d:=pg_get_functiondef('public.claim_mail_emails(text,text,integer,text[])'::regprocedure);
 if position('review_mail_open' in d)>0 then return; end if;
 n:=replace(d,
  $a$if job.kind='team_published' and not private.team_published_mail_open(job.user_id,job.fact) then$a$,
  $a$if job.kind='review' and not private.review_mail_open(job.user_id,job.fact) then
   update private.mail_outbox set status=case when attempts=0 then 'cancelled' else 'review' end,last_error='no_longer_valid',lease_until=null where id=job.id;continue;
  end if;
  if job.kind='team_published' and not private.team_published_mail_open(job.user_id,job.fact) then$a$);
 if n=d then raise exception 'claim_mail_emails patch did not apply'; end if;
 execute n;
end $do$;
revoke all on function public.claim_mail_emails(text,text,integer,text[]) from public,anon,authenticated;
do $$begin
 if exists(select 1 from pg_roles where rolname='service_role') then
  grant execute on function public.claim_mail_emails(text,text,integer,text[]) to service_role;
 end if;
end $$;
