-- Corrections to the mail provider block (20270218124200 and 20270218124300).
-- A refused mail with an earlier try goes back to retry, not pending, so the
-- ten minute window still applies to it: it is never sent again hours later. A
-- probe that ends in a doubt frees the next one. Admin counts only the general
-- mail of their own organisation. Additive and safe to run again.

-- Latest definition: 20270218124200.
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
  update private.feedback_email_outbox set status=case when job.attempts>1 then 'retry' else 'pending' end,attempts=job.attempts-1,last_error=p_outcome,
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
 -- A probe that proved nothing is not spent: the next run may try again.
 if p_outcome in('retry','uncertain','invalid_response') then
  update private.mail_provider_block set last_probe_at=null where blocked_since is not null;
 end if;
end $$;

-- Latest definition: 20270218124200.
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
  update private.assignment_email_outbox set status=case when job.attempts>1 then 'retry' else 'pending' end,attempts=job.attempts-1,last_outcome=p_outcome,last_error=p_outcome,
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
 -- A probe that proved nothing is not spent: the next run may try again.
 if p_outcome in('retry','uncertain','invalid_response') then
  update private.mail_provider_block set last_probe_at=null where blocked_since is not null;
 end if;
end $$;

-- Latest definition: 20270218124200.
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
  update private.mail_outbox set status=case when job.attempts>1 then 'retry' else 'pending' end,attempts=job.attempts-1,last_outcome=p_outcome,last_error=p_outcome,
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
 -- A probe that proved nothing is not spent: the next run may try again.
 if p_outcome in('retry','uncertain','invalid_response') then
  update private.mail_provider_block set last_probe_at=null where blocked_since is not null;
 end if;
end $$;
revoke all on function public.finish_feedback_email(uuid,uuid,text,text),public.finish_assignment_email(uuid,uuid,text,text),public.finish_mail_email(uuid,uuid,text,text) from public,anon,authenticated;
do $$begin
 if exists(select 1 from pg_roles where rolname='service_role') then
  grant execute on function public.finish_feedback_email(uuid,uuid,text,text),public.finish_assignment_email(uuid,uuid,text,text),public.finish_mail_email(uuid,uuid,text,text) to service_role;
 end if;
end $$;

create or replace function public.mail_provider_status(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare since timestamptz; zone text; counts record;
begin
 if not private.can(p_org,'administer') then raise exception 'Forbidden' using errcode='42501';end if;
 select blocked_since into since from private.mail_provider_block;
 select timezone into zone from public.organizations where id=p_org;
 select count(*) filter(where q.status='failed') failed,count(*) filter(where q.status='review') review into counts
 from(
  select f.status from private.feedback_email_outbox f join private.feedback_requests r on r.id=f.request_id where r.org_id=p_org
  union all select a.status from private.assignment_email_outbox a where a.org_id=p_org
  union all select m.status from private.mail_outbox m
   where exists(select 1 from public.memberships ms where ms.user_id=m.user_id and ms.org_id=p_org)
 ) q;
 return jsonb_build_object('blockedSince',since,'timezone',zone,'failed',counts.failed,'review',counts.review);
end $$;
revoke all on function public.mail_provider_status(uuid) from public,anon;
grant execute on function public.mail_provider_status(uuid) to authenticated;
