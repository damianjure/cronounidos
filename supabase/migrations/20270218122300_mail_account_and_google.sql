-- Tanda 2 of docs/PLAN-CORREOS.md: two account kinds for private.mail_outbox.
--   * account_approved (mail 08): once per person, when ANOTHER person approves
--     the account (profiles.approved_at goes from null to a value). An account
--     approved by itself, or with nobody signed in (the pre-approved invitation
--     path), already got its invitation and gets nothing.
--   * google_identity (mail 14): Google connected to an account that already
--     existed with another way in, or disconnected while the account still
--     exists. Signing up with Google, and deleting the account, send nothing.
-- Both are class 'account': never muted. Queued only through
-- private.enqueue_mail. A mail problem never blocks an approval, a sign-in or a
-- deletion: every trigger body swallows its errors. Not applied anywhere yet.
-- Re-runnable: every statement checks before it changes.

insert into private.mail_kinds(kind,class)
values('account_approved','account'),('google_identity','account')
on conflict(kind) do nothing;

-- Runs when the transaction commits (deferred), so the team the approval just
-- gave the person is already there. auth.uid() is read at that point: PostgREST
-- keeps its transaction-local claim until commit, and no function that approves
-- a profile switches the claim in between. Only teams of the approver's
-- organization are named. The payload carries names only: no address.
create or replace function private.queue_account_approved_mail() returns trigger
language plpgsql security definer set search_path='' as $$
declare approver uuid:=auth.uid(); who text; names text[]; resp boolean;
begin
 begin
  if approver is null or approver=new.user_id then return null; end if;
  select nullif(btrim(p.display_name),'') into who from public.profiles p where p.user_id=approver;
  select coalesce(array_agg(distinct t.name order by t.name),'{}'),coalesce(bool_or(s.responsible),false) into names,resp
  from (
   select tm.team_id,false responsible from public.team_memberships tm where new.person_id is not null and tm.person_id=new.person_id
   union all
   select ar.team_id,ar.level='responsible' from public.area_roles ar where ar.user_id=new.user_id
  ) s join public.teams t on t.id=s.team_id
  -- profiles.org_id can be empty: the approver's organization is the one that
  -- approved, so only its teams (and roles in them) are named.
  where exists(select 1 from public.memberships m where m.org_id=t.org_id and m.user_id=approver and m.status='approved');
  perform private.enqueue_mail(new.user_id,'account_approved','approved',
   jsonb_strip_nulls(jsonb_build_object('approver',who,'teams',to_jsonb(names),'role',case when resp then 'responsible' else 'member' end)));
 exception when others then null;
 end;
 return null;
end $$;
revoke all on function private.queue_account_approved_mail() from public,anon,authenticated;

drop trigger if exists mail_account_approved on public.profiles;
create constraint trigger mail_account_approved after update of approved_at on public.profiles
 deferrable initially deferred for each row
 when (old.approved_at is null and new.approved_at is not null)
 execute function private.queue_account_approved_mail();

-- The identity id in the fact lets a later reconnect (a new identity) send again.
create or replace function private.queue_google_identity_mail() returns trigger
language plpgsql security definer set search_path='' as $$
declare uid uuid; iid uuid; act text;
begin
 begin
  if tg_op='INSERT' then
   uid:=new.user_id; iid:=new.id; act:='connected';
   -- Signing up with Google is the first way in: nothing to warn about.
   if not exists(select 1 from auth.identities i where i.user_id=uid and i.id<>iid) then return null; end if;
  else
   uid:=old.user_id; iid:=old.id; act:='disconnected';
   -- Deleting the account cascades here after the user row is already gone.
   if not exists(select 1 from auth.users u where u.id=uid) then return null; end if;
  end if;
  perform private.enqueue_mail(uid,'google_identity',act||':'||iid,
   jsonb_build_object('action',act,'at',to_char(clock_timestamp() at time zone 'utc','YYYY-MM-DD"T"HH24:MI:SS"Z"')));
 exception when others then null;
 end;
 return null;
end $$;
revoke all on function private.queue_google_identity_mail() from public,anon,authenticated;

-- auth.identities belongs to Supabase Auth; the table is absent in a database
-- without it (some test setups), where there is nothing to watch.
do $do$
begin
 if to_regclass('auth.identities') is not null then
  drop trigger if exists mail_google_connected on auth.identities;
  create trigger mail_google_connected after insert on auth.identities
   for each row when (new.provider='google') execute function private.queue_google_identity_mail();
  drop trigger if exists mail_google_disconnected on auth.identities;
  create trigger mail_google_disconnected after delete on auth.identities
   for each row when (old.provider='google') execute function private.queue_google_identity_mail();
 end if;
end $do$;
