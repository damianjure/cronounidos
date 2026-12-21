-- Second mail outbox, for mail that hangs from no meeting (account, security,
-- summaries). Same work shape as private.assignment_email_outbox: claim, send,
-- finish, retry, with the sender and origin frozen at the first claim. The text
-- is built by the worker at send time from `payload`. Dormant until a kind is
-- registered in private.mail_kinds and the worker switch is on. Not applied
-- anywhere yet. Re-runnable: every statement checks before it changes.

-- One place that says what a kind is. class: 'account' is account and security
-- mail (never muted, no «Elegir qué avisos recibir»); 'notice' is an urgent or
-- personal notice; 'bulk' is a summary sent to many people. A new kind is one
-- row here plus its entry in src/lib/mail/kinds.ts. Rows of notice and bulk
-- can be muted by the person; rows of account cannot.
create table if not exists private.mail_kinds(
 kind text primary key check(kind~'^[a-z][a-z_]*$'),
 class text not null check(class in('account','notice','bulk'))
);
alter table private.mail_kinds enable row level security;
revoke all on private.mail_kinds from public,anon,authenticated;

create table if not exists private.mail_outbox(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 kind text not null references private.mail_kinds(kind),
 -- Copied from the kind when queued, so priority never depends on a later edit.
 class text not null check(class in('account','notice','bulk')),
 -- One send per person, kind and fact.
 fact text not null,
 -- What the kind needs to word the mail. No notes, reasons or addresses.
 payload jsonb not null default '{}',
 status text not null default 'pending' check(status in('pending','processing','retry','accepted','review','failed','cancelled')),
 attempts integer not null default 0 check(attempts between 0 and 5),
 first_attempt_at timestamptz,next_attempt_at timestamptz not null default clock_timestamp(),
 lease_token uuid,lease_until timestamptz,
 recipient_email text,sender_email text,app_origin text,
 accepted_at timestamptz,provider_message_id text,last_outcome text,last_error text,
 created_at timestamptz not null default clock_timestamp(),
 unique(user_id,kind,fact)
);
create index if not exists mail_outbox_due on private.mail_outbox(next_attempt_at) where status in('pending','retry','processing');
alter table private.mail_outbox enable row level security;
revoke all on private.mail_outbox from public,anon,authenticated;

-- The single place for the daily numbers: Brevo's free plan allows 300 a day
-- counting Supabase Auth mail, which the database cannot see, so bulk stops at
-- 250 and leaves 50 for account, security and urgent notices.
create or replace function private.mail_daily_limit(p_class text) returns integer
language sql immutable set search_path='' as $$
 select case when p_class='bulk' then 250 else 300 end
$$;
revoke all on function private.mail_daily_limit(text) from public,anon,authenticated;

-- Mail accepted by the provider since midnight in Buenos Aires, over every
-- outbox the app sends from.
create or replace function private.mail_sent_today() returns integer
language sql stable security definer set search_path='' as $$
 with d as (select date_trunc('day',clock_timestamp() at time zone 'America/Argentina/Buenos_Aires') at time zone 'America/Argentina/Buenos_Aires' since)
 select ((select count(*) from private.feedback_email_outbox q,d where q.status='accepted' and q.accepted_at>=d.since)
  +(select count(*) from private.assignment_email_outbox q,d where q.status='accepted' and q.accepted_at>=d.since)
  +(select count(*) from private.mail_outbox q,d where q.status='accepted' and q.accepted_at>=d.since))::integer
$$;
revoke all on function private.mail_sent_today() from public,anon,authenticated;

-- What a person may mute: the kinds that existed before this queue, plus every
-- registered kind that is not account or security mail.
create or replace function private.mutable_mail_kinds() returns text[]
language sql stable security definer set search_path='' as $$
 select array['assigned','schedule_changed','removed','meeting_cancelled','availability_asked',
  'planner_unavailable_response','feedback_requested']::text[]
  ||coalesce((select array_agg(k.kind order by k.kind) from private.mail_kinds k where k.class<>'account'),'{}')
$$;
revoke all on function private.mutable_mail_kinds() from public,anon,authenticated;

-- The list lives in private.mutable_mail_kinds(): the table check could not see
-- a kind registered later. set_my_mail_muted is the only writer.
alter table private.mail_preferences drop constraint if exists mail_preferences_muted_check;
create or replace function public.set_my_mail_muted(p_muted text[]) returns void
language plpgsql security definer set search_path='' as $$
declare kinds text[];
begin
 if auth.uid() is null then raise exception 'Forbidden' using errcode='42501'; end if;
 select coalesce(array_agg(distinct k order by k),'{}') into kinds from unnest(coalesce(p_muted,'{}')) k;
 if not kinds <@ private.mutable_mail_kinds() then raise exception 'Invalid mail kind'; end if;
 if cardinality(kinds)=0 then delete from private.mail_preferences where user_id=auth.uid();
 else
  insert into private.mail_preferences as m(user_id,muted) values(auth.uid(),kinds)
  on conflict(user_id) do update set muted=excluded.muted,updated_at=clock_timestamp();
 end if;
end $$;
revoke all on function public.set_my_mail_muted(text[]) from public,anon;
grant execute on function public.set_my_mail_muted(text[]) to authenticated;

-- Queue one mail. Queuing the same fact twice is a no-op, so a trigger or a
-- scheduled task can call it again safely.
create or replace function private.enqueue_mail(p_user uuid,p_kind text,p_fact text,p_payload jsonb default '{}') returns uuid
language plpgsql security definer set search_path='' as $$
declare cls text; qid uuid;
begin
 select k.class into cls from private.mail_kinds k where k.kind=p_kind;
 if cls is null then raise exception 'Unknown mail kind'; end if;
 insert into private.mail_outbox(user_id,kind,class,fact,payload)
 values(p_user,p_kind,cls,p_fact,coalesce(p_payload,'{}'))
 on conflict(user_id,kind,fact) do nothing returning id into qid;
 return qid;
end $$;
revoke all on function private.enqueue_mail(uuid,text,text,jsonb) from public,anon,authenticated;

-- Same shape as claim_assignment_emails. p_classes lets the worker serve account
-- mail before the other queues and bulk last; inside one call the order is
-- always account, notice, bulk. Over the day's cap a job is left as it is.
create or replace function public.claim_mail_emails(p_sender text,p_origin text,p_limit integer default 5,p_classes text[] default array['account','notice','bulk']) returns jsonb
language plpgsql security definer set search_path='' as $$
declare job private.mail_outbox; token uuid; recipient text; payload jsonb:='[]'; sent integer;
begin
 if p_sender is null or p_sender not like '%@%' or p_sender~E'[\\r\\n]' or length(p_sender)>254 or p_origin is null or p_origin!~'^https?://' or length(p_origin)>2048 then raise exception 'Invalid mail configuration';end if;
 if not coalesce(p_classes,'{}') <@ array['account','notice','bulk']::text[] then raise exception 'Invalid mail class';end if;
 -- Nothing old goes out when the switch is turned on.
 update private.mail_outbox set status='cancelled',last_error='expired'
 where status='pending' and attempts=0 and created_at<clock_timestamp()-interval '24 hours';
 update private.mail_outbox set status='review',last_error='expired_window'
 where (status='retry' or (status='processing' and lease_until<clock_timestamp())) and
 (attempts>=5 or first_attempt_at+interval '10 minutes'<=clock_timestamp());
 sent:=private.mail_sent_today();
 for job in select * from private.mail_outbox q
  where q.class=any(p_classes) and (q.status in('pending','retry') or (q.status='processing' and q.lease_until<clock_timestamp())) and q.next_attempt_at<=clock_timestamp()
  order by case q.class when 'account' then 0 when 'notice' then 1 else 2 end,q.next_attempt_at,q.created_at,q.id limit 50 for update skip locked
 loop
  exit when jsonb_array_length(payload)>=greatest(1,least(coalesce(p_limit,5),5));
  -- Account and security mail ignores the person's mute list.
  if job.class<>'account' and private.mail_muted(job.user_id,job.kind) then
   update private.mail_outbox set status=case when attempts=0 then 'cancelled' else 'review' end,last_error='muted_by_user',lease_until=null where id=job.id;continue;
  end if;
  select lower(btrim(u.email)) into recipient from auth.users u where u.id=job.user_id and u.email is not null and u.email_confirmed_at is not null;
  if recipient is null then
   update private.mail_outbox set status='cancelled',last_error='no_longer_valid',lease_until=null where id=job.id;continue;
  end if;
  if job.recipient_email is not null and job.recipient_email<>recipient then
   update private.mail_outbox set status='review',last_error='identity_changed' where id=job.id;continue;
  end if;
  if sent+jsonb_array_length(payload)>=private.mail_daily_limit(job.class) then continue;end if;
  token:=gen_random_uuid();
  update private.mail_outbox set status='processing',attempts=attempts+1,
  first_attempt_at=coalesce(first_attempt_at,clock_timestamp()),lease_token=token,lease_until=clock_timestamp()+interval '2 minutes',
  recipient_email=recipient,sender_email=coalesce(sender_email,p_sender),app_origin=coalesce(app_origin,p_origin)
  where id=job.id;
  payload:=payload||jsonb_build_array(jsonb_build_object('id',job.id,'leaseToken',token,'recipient',recipient,
   'sender',coalesce(job.sender_email,p_sender),'origin',coalesce(job.app_origin,p_origin),
   'kind',job.kind,'class',job.class,'payload',job.payload));
 end loop;
 return payload;
end $$;

create or replace function public.finish_mail_email(p_id uuid,p_lease uuid,p_outcome text,p_message_id text default null) returns void
language plpgsql security definer set search_path='' as $$
declare job private.mail_outbox; result text;
begin
 if p_outcome is null or p_outcome not in('accepted','duplicate','retry','uncertain','rejected','invalid_response','invalid_recipient','configuration_changed') or length(p_message_id)>256 or p_message_id~E'[\\r\\n]' then raise exception 'Invalid mail outcome';end if;
 select * into job from private.mail_outbox where id=p_id for update;
 if not found or job.lease_token is distinct from p_lease then raise exception 'Stale mail lease';end if;
 if job.status<>'processing' and job.last_outcome=p_outcome then return;end if;
 if job.status<>'processing' then raise exception 'Mail not processing';end if;
 if p_outcome='accepted' and nullif(p_message_id,'') is null then raise exception 'Provider message ID required';end if;
 result:=case when p_outcome='configuration_changed' then 'review' when p_outcome in('accepted','duplicate') then 'accepted' when p_outcome in('rejected','invalid_recipient') then 'failed' else 'retry' end;
 if result='retry' and (job.attempts>=5 or clock_timestamp()+make_interval(secs=>60*(2^(job.attempts-1))::integer)>=job.first_attempt_at+interval '10 minutes') then result:='review';end if;
 update private.mail_outbox set status=result,last_outcome=p_outcome,
 last_error=case when p_outcome='accepted' then null else p_outcome end,
 next_attempt_at=clock_timestamp()+make_interval(secs=>60*(2^(job.attempts-1))::integer),
 accepted_at=case when result='accepted' then clock_timestamp() end,
 provider_message_id=case when p_outcome='accepted' then p_message_id end,
 lease_until=null where id=job.id;
end $$;
revoke all on function public.claim_mail_emails(text,text,integer,text[]),public.finish_mail_email(uuid,uuid,text,text) from public,anon,authenticated;
do $$begin
 if exists(select 1 from pg_roles where rolname='service_role') then
  grant execute on function public.claim_mail_emails(text,text,integer,text[]),public.finish_mail_email(uuid,uuid,text,text) to service_role;
 end if;
end $$;

-- An address is kept only while a send can still be retried.
drop trigger if exists forget_mail_outbox_recipient on private.mail_outbox;
create trigger forget_mail_outbox_recipient before update of status on private.mail_outbox
 for each row when (new.status in('accepted','review','failed','cancelled'))
 execute function private.forget_assignment_email_recipient();

-- Same cron job, secrets and route: the dispatcher also wakes the worker when
-- mail_outbox mail is due, only if the Vault flag crono_unidos_mail_outbox_enabled
-- is 'true' (the app switch is not visible from the database).
do $do$
declare d text; n text;
begin
 d:=pg_get_functiondef('private.kick_feedback_email_worker()'::regprocedure);
 if position('private.mail_outbox' in d)>0 then return; end if;
 n:=replace(d,
  $a$if not exists(select 1 from private.assignment_email_outbox a $a$,
  $a$if not exists(select 1 from private.mail_outbox m where m.next_attempt_at<=clock_timestamp() and m.created_at>clock_timestamp()-interval '24 hours' and (m.status in('pending','retry') or (m.status='processing' and m.lease_until<clock_timestamp())) and private.mail_sent_today()<private.mail_daily_limit(m.class) and exists(select 1 from vault.decrypted_secrets where name='crono_unidos_mail_outbox_enabled' and decrypted_secret='true')) and not exists(select 1 from private.assignment_email_outbox a $a$);
 if n=d then raise exception 'kick_feedback_email_worker patch did not apply'; end if;
 execute n;
end $do$;
revoke all on function private.kick_feedback_email_worker() from public,anon,authenticated;
