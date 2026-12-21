-- Tanda 5 of docs/PLAN-CORREOS.md: mail 13, «Invitación por vencer».
--   * invitation_expiring (class account): to the INVITED person, once per
--     invitation, when it expires within the next 3 days and is still pending
--     (window 0-3 days, so a missed daily run is made up). Account mail: it is
--     not muted and shows no «Elegir qué avisos recibir».
--   * invitation_expired (class notice): to whoever INVITED, once per
--     invitation, after it expired without being accepted (up to 5 days after
--     the expiry). The inviter can mute it.
-- Only a still 'pending' invitation gets mail: accepted ('approved'), revoked
-- ('cancelled') and re-created ones leave 'pending', and a renewed one moves
-- expires_at out of the window, so none of them is mailed. The fact carries the
-- moment the invitation was sent, so a person invited again later is a new
-- invitation. Queued only through private.enqueue_mail; a mail problem never
-- blocks the job: every body turns its errors into a warning.
--
-- An invited person usually has an auth.users row whose email is NOT confirmed
-- yet (inviteUserByEmail creates it; it is confirmed when they open the link),
-- and claim_mail_emails only serves confirmed addresses. This migration lets
-- the worker serve an unconfirmed address for the kind invitation_expiring and
-- only while the recipient is the address of that account's own live invitation
-- (status pending, not expired, same email). No other kind or address changes.
-- Not applied anywhere yet. Re-runnable: every statement checks before it
-- changes.

insert into private.mail_kinds(kind,class)
values('invitation_expiring','account'),('invitation_expired','notice')
on conflict(kind) do nothing;

-- claim_mail_emails (20270218122200, versioned): same body, the recipient query
-- widened for the one kind above.
do $do$
declare d text; n text;
begin
 d:=pg_get_functiondef('public.claim_mail_emails(text,text,integer,text[])'::regprocedure);
 if position('invitation_expiring' in d)>0 then return; end if;
 n:=replace(d,
  $a$and u.email is not null and u.email_confirmed_at is not null;$a$,
  $a$and u.email is not null and (u.email_confirmed_at is not null or (job.kind='invitation_expiring' and exists(select 1 from public.directory_access_requests r where r.user_id=u.id and r.status='pending' and r.expires_at>clock_timestamp() and lower(btrim(r.email))=lower(btrim(u.email)))));$a$);
 if n=d then raise exception 'claim_mail_emails patch did not apply'; end if;
 execute n;
end $do$;
revoke all on function public.claim_mail_emails(text,text,integer,text[]) from public,anon,authenticated;
do $$begin
 if exists(select 1 from pg_roles where rolname='service_role') then
  grant execute on function public.claim_mail_emails(text,text,integer,text[]) to service_role;
 end if;
end $$;

-- Teams an invitation offers (pending or expired offers, plus its own team).
create or replace function private.invitation_team_names(p_request uuid) returns text[]
language sql stable security definer set search_path='' as $$
 select coalesce(array_agg(n.name order by n.name),'{}') from (
  select distinct t.name from public.teams t
  where t.id in (select o.team_id from public.invitation_team_offers o where o.request_id=p_request and o.status in('pending','expired'))
   or t.id=(select r.team_id from public.directory_access_requests r where r.id=p_request)) n
$$;
revoke all on function private.invitation_team_names(uuid) from public,anon,authenticated;

-- Both mails. The invited address is never put in a payload: the invited
-- person's mail reads it from the account it is sent to, and the inviter's
-- address is never shown. Returns how many mails were queued.
create or replace function private.dispatch_invitation_mails(p_now timestamptz default clock_timestamp()) returns integer
language plpgsql security definer set search_path='' as $$
declare g record; sent integer:=0; teams text[];
begin
 -- Expires within 3 days, still pending: to the invited person.
 for g in
  select r.id,r.user_id,r.created_by,r.expires_at,
   coalesce(r.invited_at,r.expires_at-interval '30 days') invited_at,
   pe.first_name,(select p.display_name from public.profiles p where p.user_id=r.created_by) inviter
  from public.directory_access_requests r
  join public.people pe on pe.id=r.person_id and pe.org_id=r.org_id
  where r.status='pending' and r.user_id is not null and r.email is not null
   and r.expires_at>p_now and r.expires_at<=p_now+interval '3 days'
 loop
  begin
   teams:=private.invitation_team_names(g.id);
   if private.enqueue_mail(g.user_id,'invitation_expiring',g.id::text||':'||extract(epoch from g.invited_at)::bigint::text,
    jsonb_strip_nulls(jsonb_build_object('person',nullif(btrim(g.first_name),''),
     'inviter',nullif(btrim(g.inviter),''),
     'teams',case when cardinality(teams)>0 then to_jsonb(teams) end,
     'expires',((g.expires_at at time zone 'America/Argentina/Buenos_Aires')::date)::text,
     'days',greatest(0,floor(extract(epoch from p_now-g.invited_at)/86400)::integer)))) is not null then
    sent:=sent+1;
   end if;
  exception when others then raise warning 'dispatch_invitation_mails: %',sqlerrm;
  end;
 end loop;
 -- Expired without an answer, up to 5 days ago: to whoever invited.
 for g in
  select r.id,r.created_by,r.expires_at,
   coalesce(r.invited_at,r.expires_at-interval '30 days') invited_at,pe.first_name
  from public.directory_access_requests r
  join public.people pe on pe.id=r.person_id and pe.org_id=r.org_id
  where r.status='pending' and r.created_by is not null and r.user_id is distinct from r.created_by
   and r.expires_at<=p_now and r.expires_at>p_now-interval '5 days'
 loop
  begin
   teams:=private.invitation_team_names(g.id);
   if private.enqueue_mail(g.created_by,'invitation_expired',g.id::text||':'||extract(epoch from g.invited_at)::bigint::text,
    jsonb_strip_nulls(jsonb_build_object('person',nullif(btrim(g.first_name),''),
     'teams',case when cardinality(teams)>0 then to_jsonb(teams) end,
     'days',greatest(1,floor(extract(epoch from g.expires_at-g.invited_at)/86400)::integer)))) is not null then
    sent:=sent+1;
   end if;
  exception when others then raise warning 'dispatch_invitation_mails: %',sqlerrm;
  end;
 end loop;
 return sent;
end $$;
revoke all on function private.dispatch_invitation_mails(timestamptz) from public,anon,authenticated;

-- Like the other schedulers: embedded engines ship no pg_cron. 13:00 UTC is
-- 10:00 in Buenos Aires.
do $$
begin
 if exists(select 1 from pg_catalog.pg_available_extensions where name='pg_cron') then
  create extension if not exists pg_cron with schema pg_catalog;
  perform cron.schedule('crono-unidos-invitation-mails','0 13 * * *','select private.dispatch_invitation_mails()');
 else
  raise notice 'pg_cron unavailable: the invitation mails are NOT scheduled. Verify deployment gate before production.';
 end if;
end $$;
