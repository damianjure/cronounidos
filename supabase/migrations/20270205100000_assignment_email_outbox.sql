-- Stage 6 of docs/PLAN-UX-POR-ROL.md: mail for four assignment facts. It hangs
-- from the in-app notice, which already derives from the published plan, so a
-- draft never gets here and a mail failure never touches the bell. Dormant until
-- the server worker, off by default, claims the queue. Not applied anywhere yet.
create table private.assignment_email_outbox(
 id uuid primary key default gen_random_uuid(),
 org_id uuid not null references public.organizations(id),
 user_id uuid not null references auth.users(id) on delete cascade,
 meeting_id uuid not null,
 kind text not null check(kind in('assigned','schedule_changed','removed','planner_unavailable_response')),
 -- One send per fact, version, person and channel.
 fact text not null,version text not null,channel text not null default 'email' check(channel='email'),
 -- What the notices said, one item per assignment. Never notes or reasons.
 items jsonb not null,
 status text not null default 'pending' check(status in('pending','processing','retry','accepted','review','failed','cancelled')),
 attempts integer not null default 0 check(attempts between 0 and 5),
 first_attempt_at timestamptz,next_attempt_at timestamptz not null default clock_timestamp(),
 lease_token uuid,lease_until timestamptz,
 recipient_email text,sender_email text,app_origin text,
 accepted_at timestamptz,provider_message_id text,last_outcome text,last_error text,
 created_at timestamptz not null default clock_timestamp(),
 unique(user_id,kind,fact,version,channel)
);
create index assignment_email_due on private.assignment_email_outbox(next_attempt_at) where status in('pending','retry','processing');
alter table private.assignment_email_outbox enable row level security;
revoke all on private.assignment_email_outbox from public,anon,authenticated;

-- How a mail names a task: team and role (or activity).
create function private.mail_role(p jsonb) returns text language sql immutable set search_path='' as $$
 select concat_ws(' · ',p->>'team',coalesce(p->>'role',p->>'activity'))
$$;
revoke all on function private.mail_role(jsonb) from public,anon,authenticated;

-- While nothing has been attempted yet, newer facts correct the queue, so that
-- leaving and coming back does not mail two contradicting things.
create function private.enqueue_assignment_email() returns trigger language plpgsql security definer set search_path='' as $$
declare p jsonb := new.payload_json; item jsonb; fact_kind text := new.kind::text; old private.assignment_email_outbox; rest jsonb; hit integer;
begin
 -- «schedule_changed» also covers order, length and songs: mail only date or time.
 if new.meeting_id is null or new.assignment_id is null
   or (fact_kind='schedule_changed' and (coalesce(p->>'previousDate',p->>'date'),coalesce(p->>'previousTime',p->>'time'))
       is not distinct from (p->>'date',p->>'time')) then
  return null;
 end if;
 item:=jsonb_strip_nulls(jsonb_build_object('assignmentId',new.assignment_id,'team',p->>'team','role',p->>'role',
  'activity',p->>'activity','date',p->>'date','time',p->>'time',
  'previousDate',p->>'previousDate','previousTime',p->>'previousTime'));
 if fact_kind in('assigned','removed') then
  -- The opposite fact about the same task cancels out: neither is sent. Coming
  -- back on another date or time is news; an unsent «assigned» dies either way.
  for old in select * from private.assignment_email_outbox q
    where q.user_id=new.user_id and q.meeting_id=new.meeting_id and q.status='pending' and q.attempts=0
    and q.kind=case when new.kind::text='assigned' then 'removed' else 'assigned' end
    order by q.created_at for update
  loop
   select min(e.n) into hit from jsonb_array_elements(old.items) with ordinality e(v,n) where private.mail_role(e.v)=private.mail_role(item)
    and (fact_kind='removed' or (e.v->>'date',e.v->>'time') is not distinct from (item->>'date',item->>'time'));
   if hit is not null then
    rest:=old.items-(hit-1);
    if jsonb_array_length(rest)=0 then delete from private.assignment_email_outbox where id=old.id;
    else update private.assignment_email_outbox set items=rest where id=old.id; end if;
    return null;
   end if;
  end loop;
 elsif fact_kind='schedule_changed' then
  -- Keep the date the person actually heard of, not the one in between.
  select * into old from private.assignment_email_outbox q
   where q.user_id=new.user_id and q.meeting_id=new.meeting_id and q.kind='schedule_changed' and q.status='pending' and q.attempts=0
   and q.version<>txid_current()::text order by q.created_at limit 1 for update;
  if found then
   item:=item||jsonb_build_object('previousDate',old.items->0->>'previousDate','previousTime',old.items->0->>'previousTime');
   delete from private.assignment_email_outbox where id=old.id;
  end if;
 else
  delete from private.assignment_email_outbox q
   where q.user_id=new.user_id and q.kind=new.kind::text and q.fact=new.assignment_id::text and q.status='pending' and q.attempts=0
   and q.version<>txid_current()::text;
 end if;
 insert into private.assignment_email_outbox as q(org_id,user_id,meeting_id,kind,fact,version,items)
 values(new.org_id,new.user_id,new.meeting_id,fact_kind,
  case when fact_kind='planner_unavailable_response' then new.assignment_id else new.meeting_id end::text,
  txid_current()::text,jsonb_build_array(item))
 on conflict (user_id,kind,fact,version,channel) do update set items=q.items||excluded.items;
 return null;
end $$;
revoke all on function private.enqueue_assignment_email() from public,anon,authenticated;
create trigger enqueue_assignment_email after insert on public.assignment_notifications
 for each row when (new.kind::text in('assigned','schedule_changed','removed','planner_unavailable_response'))
 execute function private.enqueue_assignment_email();

-- What may be said right now, or null when the item no longer holds: account,
-- published meeting, assignment and permission are all checked here.
create function private.assignment_email_content(q private.assignment_email_outbox) returns jsonb
language plpgsql security definer set search_path='' as $$
declare m record; roles jsonb; person text;
begin
 if not exists(select 1 from auth.users u
   join public.profiles p on p.user_id=u.id and p.approved_at is not null
   join public.memberships ms on ms.user_id=u.id and ms.org_id=q.org_id and ms.status='approved'
   where u.id=q.user_id and u.email is not null and u.email_confirmed_at is not null) then return null; end if;
 -- Same audience as the bell: a private rehearsal stays private.
 if not private.rehearsal_ok(q.meeting_id) then return null; end if;
 select coalesce(r.title,mt.title) title, coalesce(r.local_date,mt.date) date,
   to_char(coalesce(r.start_local_time,mt.start_local_time),'HH24:MI') time into m
 from public.meetings mt join public.meeting_revisions r on r.id=mt.published_revision_id
 where mt.id=q.meeting_id and mt.org_id=q.org_id and mt.status='published'
   and coalesce(r.local_date,mt.date)>=(clock_timestamp() at time zone 'America/Argentina/Buenos_Aires')::date;
 if not found then return null; end if;

 if q.kind='planner_unavailable_response' then
  -- Only what the published plan holds: a block that exists in a draft says nothing.
  select concat(pe.first_name,' ',pe.last_name), jsonb_build_array(concat_ws(' · ',t.name,coalesce(ro.name,blk.name)))
    into person, roles
  from public.assignments a
  join public.meetings mt on mt.id=a.meeting_id
  join public.people pe on pe.id=a.person_id
  left join public.meeting_required_positions p on p.id=a.position_id
  left join lateral (select b.id,b.name,b.team_id from public.meeting_blocks b
    where b.revision_id=mt.published_revision_id and (b.id=a.block_id or exists(
      select 1 from public.block_assignment_links l where l.block_id=b.id and l.assignment_id=a.id))
    order by b.sort_order limit 1) blk on true
  left join public.teams t on t.id=coalesce(p.team_id,a.team_id,blk.team_id)
  left join public.roles ro on ro.id=coalesce(p.role_id,a.role_id)
  where a.id=(q.items->0->>'assignmentId')::uuid and a.meeting_id=q.meeting_id
    and a.status='unavailable' and a.replaced_by_id is null and (a.position_id is not null or blk.id is not null)
    and exists(select 1 from private.planner_recipients(q.org_id,coalesce(p.team_id,a.team_id,blk.team_id),null) x where x.user_id=q.user_id);
  if person is null then return null; end if;
 elsif q.kind='removed' then
  select jsonb_agg(distinct private.mail_role(i)) into roles
  from jsonb_array_elements(q.items) i
  where not exists(select 1 from private.notice_visible_assignments(q.meeting_id) v
    where v.user_id=q.user_id and (v.assignment_id=(i->>'assignmentId')::uuid or private.mail_role(v.payload)=private.mail_role(i)));
  if roles is null then return null; end if;
 else
  select jsonb_agg(distinct private.mail_role(v.payload)) into roles
  from private.notice_visible_assignments(q.meeting_id) v
  join public.assignments a on a.id=v.assignment_id and a.status<>'unavailable'
  where v.user_id=q.user_id and v.approved
    and (q.kind='schedule_changed' or exists(select 1 from jsonb_array_elements(q.items) i where (i->>'assignmentId')::uuid=v.assignment_id));
  if roles is null then return null; end if;
  -- A later move makes this one old news, and a date that came back is no news.
  if q.kind='schedule_changed' and (
    exists(select 1 from private.assignment_email_outbox n
      where n.user_id=q.user_id and n.meeting_id=q.meeting_id and n.kind=q.kind and n.created_at>q.created_at)
    or (q.items->0->>'previousDate',q.items->0->>'previousTime') is not distinct from (m.date::text,m.time)) then return null; end if;
 end if;

 return jsonb_strip_nulls(jsonb_build_object('kind',q.kind,'meetingId',q.meeting_id,'title',m.title,'date',m.date::text,'time',m.time,
  'previousDate',case when q.kind='schedule_changed' then q.items->0->>'previousDate' end,
  'previousTime',case when q.kind='schedule_changed' then q.items->0->>'previousTime' end,
  'person',person,'roles',roles));
end $$;
revoke all on function private.assignment_email_content(private.assignment_email_outbox) from public,anon,authenticated;

-- The worker has no user. The app's visibility rules read auth.uid(), so they
-- are asked as the recipient, and the caller's identity is put back after.
create function private.assignment_email_message(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare q private.assignment_email_outbox; caller text; content jsonb;
begin
 select * into q from private.assignment_email_outbox where id=p_id;
 caller:=coalesce(current_setting('request.jwt.claim.sub',true),'');
 perform set_config('request.jwt.claim.sub',q.user_id::text,true);
 content:=private.assignment_email_content(q);
 perform set_config('request.jwt.claim.sub',caller,true);
 return content;
end $$;
revoke all on function private.assignment_email_message(uuid) from public,anon,authenticated;

create function public.claim_assignment_emails(p_sender text,p_origin text,p_limit integer default 5) returns jsonb
language plpgsql security definer set search_path='' as $$
declare job private.assignment_email_outbox; token uuid; recipient text; message jsonb; payload jsonb:='[]';
begin
 if p_sender is null or p_sender not like '%@%' or p_sender~E'[\\r\\n]' or length(p_sender)>254 or p_origin is null or p_origin!~'^https?://' or length(p_origin)>2048 then raise exception 'Invalid mail configuration';end if;
 -- Nothing old goes out when the switch is turned on.
 update private.assignment_email_outbox set status='cancelled',last_error='expired'
 where status='pending' and attempts=0 and created_at<clock_timestamp()-interval '24 hours';
 update private.assignment_email_outbox set status='review',last_error='expired_window'
 where (status='retry' or (status='processing' and lease_until<clock_timestamp())) and
 (attempts>=5 or first_attempt_at+interval '10 minutes'<=clock_timestamp());
 for job in select * from private.assignment_email_outbox q
  where (q.status in('pending','retry') or (q.status='processing' and q.lease_until<clock_timestamp())) and q.next_attempt_at<=clock_timestamp()
  order by q.next_attempt_at,q.created_at,q.id limit 50 for update skip locked
 loop
  exit when jsonb_array_length(payload)>=greatest(1,least(coalesce(p_limit,5),5));
  message:=private.assignment_email_message(job.id);
  if message is null then
   update private.assignment_email_outbox set status='cancelled',last_error='no_longer_valid',lease_until=null where id=job.id;continue;
  end if;
  select lower(btrim(u.email)) into recipient from auth.users u where u.id=job.user_id;
  if job.recipient_email is not null and job.recipient_email<>recipient then
   update private.assignment_email_outbox set status='review',last_error='identity_changed' where id=job.id;continue;
  end if;
  token:=gen_random_uuid();
  update private.assignment_email_outbox set status='processing',attempts=attempts+1,
  first_attempt_at=coalesce(first_attempt_at,clock_timestamp()),lease_token=token,lease_until=clock_timestamp()+interval '2 minutes',
  recipient_email=recipient,sender_email=coalesce(sender_email,p_sender),app_origin=coalesce(app_origin,p_origin)
  where id=job.id;
  payload:=payload||jsonb_build_array(jsonb_build_object('id',job.id,'leaseToken',token,'recipient',recipient,
   'sender',coalesce(job.sender_email,p_sender),'origin',coalesce(job.app_origin,p_origin),'message',message));
 end loop;
 return payload;
end $$;

create function public.finish_assignment_email(p_id uuid,p_lease uuid,p_outcome text,p_message_id text default null) returns void
language plpgsql security definer set search_path='' as $$
declare job private.assignment_email_outbox; result text;
begin
 if p_outcome is null or p_outcome not in('accepted','duplicate','retry','uncertain','rejected','invalid_response','invalid_recipient','configuration_changed') or length(p_message_id)>256 or p_message_id~E'[\\r\\n]' then raise exception 'Invalid mail outcome';end if;
 select * into job from private.assignment_email_outbox where id=p_id for update;
 if not found or job.lease_token is distinct from p_lease then raise exception 'Stale mail lease';end if;
 if job.status<>'processing' and job.last_outcome=p_outcome then return;end if;
 if job.status<>'processing' then raise exception 'Mail not processing';end if;
 if p_outcome='accepted' and nullif(p_message_id,'') is null then raise exception 'Provider message ID required';end if;
 result:=case when p_outcome='configuration_changed' then 'review' when p_outcome in('accepted','duplicate') then 'accepted' when p_outcome in('rejected','invalid_recipient') then 'failed' else 'retry' end;
 if result='retry' and (job.attempts>=5 or clock_timestamp()+make_interval(secs=>60*(2^(job.attempts-1))::integer)>=job.first_attempt_at+interval '10 minutes') then result:='review';end if;
 update private.assignment_email_outbox set status=result,last_outcome=p_outcome,
 last_error=case when p_outcome='accepted' then null else p_outcome end,
 next_attempt_at=clock_timestamp()+make_interval(secs=>60*(2^(job.attempts-1))::integer),
 accepted_at=case when result='accepted' then clock_timestamp() end,
 provider_message_id=case when p_outcome='accepted' then p_message_id end,
 lease_until=null where id=job.id;
end $$;
revoke all on function public.claim_assignment_emails(text,text,integer),public.finish_assignment_email(uuid,uuid,text,text) from public,anon,authenticated;
do $$begin
 if exists(select 1 from pg_roles where rolname='service_role') then
  grant execute on function public.claim_assignment_emails(text,text,integer),public.finish_assignment_email(uuid,uuid,text,text) to service_role;
 end if;
end $$;

-- Retention: an address is kept only while a send can still be retried, and the
-- row goes with its meeting's operational notices, 48 h after the close.
create function private.forget_assignment_email_recipient() returns trigger language plpgsql set search_path='' as $$
begin
 new.recipient_email:=null;
 return new;
end $$;
revoke all on function private.forget_assignment_email_recipient() from public,anon,authenticated;
create trigger forget_assignment_email_recipient before update of status on private.assignment_email_outbox
 for each row when (new.status in('accepted','review','failed','cancelled'))
 execute function private.forget_assignment_email_recipient();

do $do$
declare d text; n text; anchor text := 'get diagnostics v_removed = row_count;';
begin
 d:=pg_get_functiondef('private.expire_operational_notices(timestamptz)'::regprocedure);
 n:=replace(d,anchor,anchor||$a$
  delete from private.assignment_email_outbox o using public.meetings m
   where m.org_id = o.org_id and m.id = o.meeting_id
     and ((m.status = 'finished' and m.closed_at <= p_now - interval '48 hours')
       or (m.status = 'cancelled' and m.cancelled_at <= p_now - interval '48 hours'));$a$);
 if n=d then raise exception 'expire_operational_notices patch did not apply'; end if;
 execute n;
end $do$;
revoke all on function private.expire_operational_notices(timestamptz) from public,anon,authenticated;

-- Same cron job, secrets and route: the dispatcher of 20261019051614 also wakes
-- the worker when assignment mail is due, only if the Vault flag
-- crono_unidos_assignment_email_enabled is 'true' (the app switch is not visible
-- from the database).
do $do$
declare d text; n text;
begin
 d:=pg_get_functiondef('private.kick_feedback_email_worker()'::regprocedure);
 n:=replace(d,
  $a$if not exists(select 1 from private.feedback_email_outbox q $a$,
  $a$if not exists(select 1 from private.assignment_email_outbox a where a.next_attempt_at<=clock_timestamp() and a.created_at>clock_timestamp()-interval '24 hours' and (a.status in('pending','retry') or (a.status='processing' and a.lease_until<clock_timestamp())) and exists(select 1 from vault.decrypted_secrets where name='crono_unidos_assignment_email_enabled' and decrypted_secret='true')) and not exists(select 1 from private.feedback_email_outbox q $a$);
 if n=d then raise exception 'kick_feedback_email_worker patch did not apply'; end if;
 execute n;
end $do$;
revoke all on function private.kick_feedback_email_worker() from public,anon,authenticated;
