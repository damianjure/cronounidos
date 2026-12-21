-- Each person chooses which notice EMAILS they receive (Mi cuenta ›
-- Notificaciones). Muting only stops the email: the in-app notice stays. Account
-- and security mail (Supabase Auth) never goes through here. No row = all on.
-- Not applied to the real Supabase yet.
create table if not exists private.mail_preferences(
 user_id uuid primary key references auth.users(id) on delete cascade,
 muted text[] not null default '{}',
 updated_at timestamptz not null default clock_timestamp(),
 check(muted <@ array['assigned','schedule_changed','removed','meeting_cancelled','availability_asked',
  'planner_unavailable_response','feedback_requested']::text[])
);
alter table private.mail_preferences enable row level security;
revoke all on private.mail_preferences from public,anon,authenticated;

create or replace function private.mail_muted(p_user uuid,p_kind text) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select p_kind=any(m.muted) from private.mail_preferences m where m.user_id=p_user),false)
$$;
revoke all on function private.mail_muted(uuid,text) from public,anon,authenticated;

create or replace function public.my_mail_muted() returns text[]
language sql stable security definer set search_path='' as $$
 select case when auth.uid() is null then null
  else coalesce((select m.muted from private.mail_preferences m where m.user_id=auth.uid()),'{}') end
$$;

create or replace function public.set_my_mail_muted(p_muted text[]) returns void
language plpgsql security definer set search_path='' as $$
declare kinds text[];
begin
 if auth.uid() is null then raise exception 'Forbidden' using errcode='42501'; end if;
 select coalesce(array_agg(distinct k order by k),'{}') into kinds from unnest(coalesce(p_muted,'{}')) k;
 if not kinds <@ array['assigned','schedule_changed','removed','meeting_cancelled','availability_asked',
  'planner_unavailable_response','feedback_requested']::text[] then raise exception 'Invalid mail kind'; end if;
 if cardinality(kinds)=0 then delete from private.mail_preferences where user_id=auth.uid();
 else
  insert into private.mail_preferences as m(user_id,muted) values(auth.uid(),kinds)
  on conflict(user_id) do update set muted=excluded.muted,updated_at=clock_timestamp();
 end if;
end $$;
revoke all on function public.my_mail_muted(),public.set_my_mail_muted(text[]) from public,anon;
grant execute on function public.my_mail_muted(),public.set_my_mail_muted(text[]) to authenticated;

-- Send time: a job whose person muted its kind is closed without sending, even
-- if it was queued before they muted it. A job already tried once may have
-- gone out, so it goes to review instead. Nothing else in the claims changes.
do $do$
declare d text; n text; anchor text := E'  message:=private.assignment_email_message(job.id);';
begin
 d:=pg_get_functiondef('public.claim_assignment_emails(text,text,integer)'::regprocedure);
 -- Re-running the migration must not add the check twice.
 if position('private.mail_muted' in d)>0 then return; end if;
 n:=replace(d,anchor,$a$  if private.mail_muted(job.user_id,job.kind) then
   update private.assignment_email_outbox set status=case when attempts=0 then 'cancelled' else 'review' end,last_error='muted_by_user',lease_until=null where id=job.id;continue;
  end if;
$a$||anchor);
 if n=d then raise exception 'claim_assignment_emails patch did not apply'; end if;
 execute n;
end $do$;

alter table private.feedback_email_outbox drop constraint if exists feedback_email_outbox_last_error_check;
alter table private.feedback_email_outbox add constraint feedback_email_outbox_last_error_check check(last_error in('transport_uncertain','provider_retry','provider_rejected','provider_duplicate','invalid_response','expired_window','identity_changed','request_answered','invalid_recipient','configuration_changed','muted_by_user'));

do $do$
declare d text; n text; anchor text := E' recipient:=lower(btrim(job.email));';
begin
 d:=pg_get_functiondef('public.claim_feedback_emails(text,text,integer)'::regprocedure);
 if position('private.mail_muted' in d)>0 then return; end if;
 n:=replace(d,anchor,$a$ if private.mail_muted(job.user_id,'feedback_requested') then
 update private.feedback_email_outbox set status=case when attempts=0 then 'cancelled' else 'review' end,last_error='muted_by_user',lease_until=null where request_id=job.request_id;continue;
 end if;
$a$||anchor);
 if n=d then raise exception 'claim_feedback_emails patch did not apply'; end if;
 execute n;
end $do$;
