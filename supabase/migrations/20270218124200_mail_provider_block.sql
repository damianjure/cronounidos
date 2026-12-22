-- The provider rejecting the key or the credit (401/402/403) used to discard
-- mail for good. Now the job goes back to its queue with the attempt given back,
-- and the three queues pause: one probe every 15 minutes until a send is
-- accepted. Unsent mail still dies at 24 hours, feedback mail now too.
-- Additive and safe to run again: nothing already versioned is edited.
create table if not exists private.mail_provider_block(
 id boolean primary key default true check(id),
 blocked_since timestamptz,
 last_probe_at timestamptz
);
insert into private.mail_provider_block default values on conflict do nothing;
alter table private.mail_provider_block enable row level security;
revoke all on private.mail_provider_block from public,anon,authenticated;

-- How many mails a claim may hand out: all it asked for, or while blocked one
-- when a probe is due and none otherwise. The row lock makes the probe unique
-- across the three queues.
create or replace function private.mail_provider_room(p_limit integer) returns integer
language plpgsql security definer set search_path='' as $$
declare s private.mail_provider_block; asked integer:=greatest(1,least(coalesce(p_limit,5),5));
begin
 if not exists(select 1 from private.mail_provider_block where blocked_since is not null) then return asked;end if;
 select * into s from private.mail_provider_block for update;
 if s.blocked_since is null then return asked;end if;
 return case when s.last_probe_at>clock_timestamp()-interval '15 minutes' then 0 else 1 end;
end $$;
revoke all on function private.mail_provider_room(integer) from public,anon,authenticated;

-- A probe is spent only when a mail is really handed out.
create or replace function private.mail_provider_probed() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 update private.mail_provider_block set last_probe_at=clock_timestamp() where blocked_since is not null;
 return null;
end $$;
revoke all on function private.mail_provider_probed() from public,anon,authenticated;
drop trigger if exists probe_mail_provider on private.mail_outbox;
create trigger probe_mail_provider after update of status on private.mail_outbox
 for each row when (new.status='processing') execute function private.mail_provider_probed();
drop trigger if exists probe_mail_provider on private.assignment_email_outbox;
create trigger probe_mail_provider after update of status on private.assignment_email_outbox
 for each row when (new.status='processing') execute function private.mail_provider_probed();
drop trigger if exists probe_mail_provider on private.feedback_email_outbox;
create trigger probe_mail_provider after update of status on private.feedback_email_outbox
 for each row when (new.status='processing') execute function private.mail_provider_probed();

create or replace function private.mail_provider_blocked() returns void
language sql security definer set search_path='' as $$
 update private.mail_provider_block set blocked_since=clock_timestamp(),last_probe_at=clock_timestamp() where blocked_since is null
$$;
revoke all on function private.mail_provider_blocked() from public,anon,authenticated;

create or replace function private.mail_provider_accepted() returns void
language sql security definer set search_path='' as $$
 update private.mail_provider_block set blocked_since=null,last_probe_at=null where blocked_since is not null
$$;
revoke all on function private.mail_provider_accepted() from public,anon,authenticated;

alter table private.feedback_email_outbox drop constraint if exists feedback_email_outbox_last_error_check;
alter table private.feedback_email_outbox add constraint feedback_email_outbox_last_error_check check(last_error in('transport_uncertain','provider_retry','provider_rejected','provider_duplicate','invalid_response','expired_window','identity_changed','request_answered','invalid_recipient','configuration_changed','muted_by_user','expired','provider_blocked'));

-- The three claims keep the body of their current definition (mute, quiet
-- hours, daily cap, re-checks); they ask for room before handing anything out.
-- A mail given back stays pending with its attempts, so the 24 h limit covers
-- every pending row, not only the never tried ones.
do $do$
declare d text; n text; f text;
begin
 foreach f in array array['public.claim_assignment_emails(text,text,integer)','public.claim_mail_emails(text,text,integer,text[])'] loop
  d:=pg_get_functiondef(f::regprocedure);
  continue when position('mail_provider_room' in d)>0;
  n:=replace(d,E'declare job ',E'declare room integer; job ');
  if n=d then raise exception '% room declaration patch did not apply',f;end if;d:=n;
  n:=replace(d,E'exit when jsonb_array_length(payload)>=greatest(1,least(coalesce(p_limit,5),5));',E'exit when jsonb_array_length(payload)>=room;');
  if n=d then raise exception '% room limit patch did not apply',f;end if;d:=n;
  n:=replace(d,E'for job in ',E'room:=private.mail_provider_room(p_limit);\n for job in ');
  if n=d then raise exception '% room call patch did not apply',f;end if;d:=n;
  n:=replace(d,E'status=\'pending\' and attempts=0 and created_at<',E'status=\'pending\' and created_at<');
  if n=d then raise exception '% 24 h patch did not apply',f;end if;
  execute n;
 end loop;

 d:=pg_get_functiondef('public.claim_feedback_emails(text,text,integer)'::regprocedure);
 if position('mail_provider_room' in d)>0 then return;end if;
 n:=replace(d,E'declare job ',E'declare room integer; job ');
 if n=d then raise exception 'claim_feedback_emails declaration patch did not apply';end if;d:=n;
 -- A mail given back is not expired by the ten minute window of earlier tries.
 n:=replace(d,E'(attempts>=5 or first_attempt_at+interval \'10 minutes\'<=clock_timestamp());',
  E'(attempts>=5 or first_attempt_at+interval \'10 minutes\'<=clock_timestamp()) and not (status=\'pending\' and coalesce(last_error,\'\')=\'provider_blocked\');\n update private.feedback_email_outbox set status=\'cancelled\',last_error=\'expired\'\n where status=\'pending\' and created_at<clock_timestamp()-interval \'24 hours\';\n room:=private.mail_provider_room(p_limit);');
 if n=d then raise exception 'claim_feedback_emails window patch did not apply';end if;d:=n;
 n:=replace(d,E'recipient:=lower(btrim(job.email));',E'exit when jsonb_array_length(payload)>=room;\n recipient:=lower(btrim(job.email));');
 if n=d then raise exception 'claim_feedback_emails limit patch did not apply';end if;d:=n;
 -- The attempt number given back is used again.
 n:=replace(d,E'values(job.request_id,job.attempts+1,token);',E'values(job.request_id,job.attempts+1,token)\n on conflict(request_id,attempt) do update set lease_token=excluded.lease_token,started_at=clock_timestamp(),finished_at=null,outcome=null;');
 if n=d then raise exception 'claim_feedback_emails attempt patch did not apply';end if;
 execute n;
end $do$;
revoke all on function public.claim_assignment_emails(text,text,integer),public.claim_mail_emails(text,text,integer,text[]),public.claim_feedback_emails(text,text,integer) from public,anon,authenticated;
do $$begin
 if exists(select 1 from pg_roles where rolname='service_role') then
  grant execute on function public.claim_assignment_emails(text,text,integer),public.claim_mail_emails(text,text,integer,text[]),public.claim_feedback_emails(text,text,integer) to service_role;
 end if;
end $$;

-- Latest definition: 20261016211855.
create or replace function public.finish_feedback_email(p_request uuid,p_lease uuid,p_outcome text,p_message_id text default null) returns void language plpgsql security definer set search_path='' as $$
declare job private.feedback_email_outbox; result text; problem text;
begin
 if p_outcome is null or p_outcome not in('accepted','duplicate','retry','uncertain','rejected','invalid_response','invalid_recipient','configuration_changed','provider_blocked') or length(p_message_id)>256 or p_message_id~E'[\\r\\n]' then raise exception 'Invalid mail outcome';end if;
 select * into job from private.feedback_email_outbox where request_id=p_request for update;
 -- An old worker cannot acknowledge or fail another worker's newer lease.
 if not found or job.lease_token is distinct from p_lease then raise exception 'Stale mail lease';end if;
 if job.status in('pending','accepted','retry','review','failed') and exists(select 1 from private.feedback_email_attempts where lease_token=p_lease and outcome=p_outcome) then return;end if;
 if job.status<>'processing' then raise exception 'Mail not processing';end if;
 if p_outcome='accepted' and nullif(p_message_id,'') is null then raise exception 'Provider message ID required';end if;
 if p_outcome='provider_blocked' then
  -- Back to the queue as it was; a never tried mail forgets the frozen data.
  update private.feedback_email_outbox set status='pending',attempts=job.attempts-1,last_error=p_outcome,
  first_attempt_at=case when job.attempts>1 then job.first_attempt_at end,
  recipient_email=case when job.attempts>1 then job.recipient_email end,
  sender_email=case when job.attempts>1 then job.sender_email end,
  app_origin=case when job.attempts>1 then job.app_origin end,
  next_attempt_at=clock_timestamp(),lease_until=null where request_id=job.request_id;
  update private.feedback_email_attempts set finished_at=clock_timestamp(),outcome=p_outcome where lease_token=p_lease;
  perform private.mail_provider_blocked();
  return;
 end if;
 result:=case when p_outcome='configuration_changed' then 'review' when p_outcome in('accepted','duplicate') then 'accepted' when p_outcome in('rejected','invalid_recipient') then 'failed' else 'retry' end;
 problem:=case p_outcome when 'accepted' then null when 'duplicate' then 'provider_duplicate' when 'retry' then 'provider_retry' when 'uncertain' then 'transport_uncertain' when 'rejected' then 'provider_rejected' else p_outcome end;
 -- Never automatically resend outside our conservative ten-minute window,
 -- even if the provider's idempotency TTL has already elapsed during downtime.
 if result='retry' and (job.attempts>=5 or clock_timestamp()+make_interval(secs=>60*(2^(job.attempts-1))::integer)>=job.first_attempt_at+interval '10 minutes') then result:='review';end if;
 update private.feedback_email_outbox set status=result,last_error=problem,
 next_attempt_at=clock_timestamp()+make_interval(secs=>60*(2^(job.attempts-1))::integer),
 accepted_at=case when result='accepted' then clock_timestamp() else null end,
 provider_message_id=case when p_outcome='accepted' then p_message_id else null end,
 lease_until=null where request_id=job.request_id;
 update private.feedback_email_attempts set finished_at=clock_timestamp(),outcome=p_outcome where lease_token=p_lease;
 if result='accepted' then perform private.mail_provider_accepted();end if;
end $$;

-- Latest definition: 20270205100000.
create or replace function public.finish_assignment_email(p_id uuid,p_lease uuid,p_outcome text,p_message_id text default null) returns void
language plpgsql security definer set search_path='' as $$
declare job private.assignment_email_outbox; result text;
begin
 if p_outcome is null or p_outcome not in('accepted','duplicate','retry','uncertain','rejected','invalid_response','invalid_recipient','configuration_changed','provider_blocked') or length(p_message_id)>256 or p_message_id~E'[\\r\\n]' then raise exception 'Invalid mail outcome';end if;
 select * into job from private.assignment_email_outbox where id=p_id for update;
 if not found or job.lease_token is distinct from p_lease then raise exception 'Stale mail lease';end if;
 if job.status<>'processing' and job.last_outcome=p_outcome then return;end if;
 if job.status<>'processing' then raise exception 'Mail not processing';end if;
 if p_outcome='accepted' and nullif(p_message_id,'') is null then raise exception 'Provider message ID required';end if;
 if p_outcome='provider_blocked' then
  update private.assignment_email_outbox set status='pending',attempts=job.attempts-1,last_outcome=p_outcome,last_error=p_outcome,
  first_attempt_at=case when job.attempts>1 then job.first_attempt_at end,
  recipient_email=case when job.attempts>1 then job.recipient_email end,
  sender_email=case when job.attempts>1 then job.sender_email end,
  app_origin=case when job.attempts>1 then job.app_origin end,
  next_attempt_at=clock_timestamp(),lease_until=null where id=job.id;
  perform private.mail_provider_blocked();
  return;
 end if;
 result:=case when p_outcome='configuration_changed' then 'review' when p_outcome in('accepted','duplicate') then 'accepted' when p_outcome in('rejected','invalid_recipient') then 'failed' else 'retry' end;
 if result='retry' and (job.attempts>=5 or clock_timestamp()+make_interval(secs=>60*(2^(job.attempts-1))::integer)>=job.first_attempt_at+interval '10 minutes') then result:='review';end if;
 update private.assignment_email_outbox set status=result,last_outcome=p_outcome,
 last_error=case when p_outcome='accepted' then null else p_outcome end,
 next_attempt_at=clock_timestamp()+make_interval(secs=>60*(2^(job.attempts-1))::integer),
 accepted_at=case when result='accepted' then clock_timestamp() end,
 provider_message_id=case when p_outcome='accepted' then p_message_id end,
 lease_until=null where id=job.id;
 if result='accepted' then perform private.mail_provider_accepted();end if;
end $$;

-- Latest definition: 20270218122200.
create or replace function public.finish_mail_email(p_id uuid,p_lease uuid,p_outcome text,p_message_id text default null) returns void
language plpgsql security definer set search_path='' as $$
declare job private.mail_outbox; result text;
begin
 if p_outcome is null or p_outcome not in('accepted','duplicate','retry','uncertain','rejected','invalid_response','invalid_recipient','configuration_changed','provider_blocked') or length(p_message_id)>256 or p_message_id~E'[\\r\\n]' then raise exception 'Invalid mail outcome';end if;
 select * into job from private.mail_outbox where id=p_id for update;
 if not found or job.lease_token is distinct from p_lease then raise exception 'Stale mail lease';end if;
 if job.status<>'processing' and job.last_outcome=p_outcome then return;end if;
 if job.status<>'processing' then raise exception 'Mail not processing';end if;
 if p_outcome='accepted' and nullif(p_message_id,'') is null then raise exception 'Provider message ID required';end if;
 if p_outcome='provider_blocked' then
  update private.mail_outbox set status='pending',attempts=job.attempts-1,last_outcome=p_outcome,last_error=p_outcome,
  first_attempt_at=case when job.attempts>1 then job.first_attempt_at end,
  recipient_email=case when job.attempts>1 then job.recipient_email end,
  sender_email=case when job.attempts>1 then job.sender_email end,
  app_origin=case when job.attempts>1 then job.app_origin end,
  next_attempt_at=clock_timestamp(),lease_until=null where id=job.id;
  perform private.mail_provider_blocked();
  return;
 end if;
 result:=case when p_outcome='configuration_changed' then 'review' when p_outcome in('accepted','duplicate') then 'accepted' when p_outcome in('rejected','invalid_recipient') then 'failed' else 'retry' end;
 if result='retry' and (job.attempts>=5 or clock_timestamp()+make_interval(secs=>60*(2^(job.attempts-1))::integer)>=job.first_attempt_at+interval '10 minutes') then result:='review';end if;
 update private.mail_outbox set status=result,last_outcome=p_outcome,
 last_error=case when p_outcome='accepted' then null else p_outcome end,
 next_attempt_at=clock_timestamp()+make_interval(secs=>60*(2^(job.attempts-1))::integer),
 accepted_at=case when result='accepted' then clock_timestamp() end,
 provider_message_id=case when p_outcome='accepted' then p_message_id end,
 lease_until=null where id=job.id;
 if result='accepted' then perform private.mail_provider_accepted();end if;
end $$;
revoke all on function public.finish_feedback_email(uuid,uuid,text,text),public.finish_assignment_email(uuid,uuid,text,text),public.finish_mail_email(uuid,uuid,text,text) from public,anon,authenticated;
do $$begin
 if exists(select 1 from pg_roles where rolname='service_role') then
  grant execute on function public.finish_feedback_email(uuid,uuid,text,text),public.finish_assignment_email(uuid,uuid,text,text),public.finish_mail_email(uuid,uuid,text,text) to service_role;
 end if;
end $$;
