-- Ficha 6 · «Cuenta no aprobada» is not «suspendida».
-- Admin says no to a new account with the same status as a suspension
-- (memberships.status = 'suspended'), so the person read «suspendida» without
-- ever having had access. The status does NOT change: every access rule keeps
-- comparing it, and a refused account stays with no access at all. What is new
-- is one date next to it:
--
--   memberships.rejected_at: when Admin refused an account that never had
--   access. Null in any other case, a real suspension included.
--
-- «Never had access» is profiles.approved_at is null: private.is_member needs
-- it, every approval writes it and nothing clears it.
-- Additive, and safe to run twice. Who may read or write memberships does not change (own row or
-- `administer`; no client writes). The only access rule touched gets stricter:
-- the notice with the name is read only by who can still approve accounts.
-- reverse> drop policy account_review_only_admin on public.assignment_notifications;
-- reverse> drop function public.dismiss_account_review(uuid, uuid);
-- reverse> drop trigger stamp_membership_rejected on public.memberships;
-- reverse> drop function private.stamp_membership_rejected();
-- reverse> alter table public.memberships drop column rejected_at;
-- reverse> and restore request_account_review (20261221100100), queue_request_mail
-- reverse> and request_mail_open (20270218122600).

alter table public.memberships add column if not exists rejected_at timestamptz;
alter table public.memberships drop constraint if exists memberships_rejected_only_suspended;
alter table public.memberships add constraint memberships_rejected_only_suspended
  check (rejected_at is null or status = 'suspended');

-- Accounts from before: only the ones that provably never had access (never
-- approved) AND whose refusal has a recorded date. The rest stay «suspendida».
update public.memberships m
   set rejected_at = e.at
  from (select org_id, user_id, max(at) as at from public.account_status_events
         where status = 'suspended' group by org_id, user_id) e,
       public.profiles p
 where e.org_id = m.org_id and e.user_id = m.user_id and p.user_id = m.user_id
   and m.status = 'suspended' and m.rejected_at is null and p.approved_at is null;

create or replace function private.stamp_membership_rejected() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = old.status then return new; end if;
  new.rejected_at := case
    when old.status = 'pending' and new.status = 'suspended'
     and exists(select 1 from public.profiles p where p.user_id = new.user_id and p.approved_at is null)
    then clock_timestamp() end;
  -- Leaving the suspension answers the review: a later one starts clean.
  if old.status = 'suspended' then
    update public.assignment_notifications n
       set payload_json = n.payload_json || '{"resolved":true}'::jsonb
     where n.org_id = new.org_id and n.kind = 'account_review_requested'
       and n.payload_json ->> 'requested_by' = new.user_id::text;
  end if;
  -- A deleted account leaves no name behind, as its profile does not either.
  if new.status = 'deleted' then
    update public.assignment_notifications n
       set payload_json = (n.payload_json - 'person')
             || '{"title":"Una cuenta eliminada pidió que la revisen"}'::jsonb
     where n.org_id = new.org_id and n.kind = 'account_review_requested'
       and n.payload_json ->> 'requested_by' = new.user_id::text;
  end if;
  return new;
end $$;
revoke all on function private.stamp_membership_rejected() from public, anon, authenticated;
drop trigger if exists stamp_membership_rejected on public.memberships;
create trigger stamp_membership_rejected before update of status on public.memberships
  for each row execute function private.stamp_membership_rejected();

-- Requests already answered before this existed.
update public.assignment_notifications n
   set payload_json = n.payload_json || '{"resolved":true}'::jsonb
 where n.kind = 'account_review_requested'
   and not exists(select 1 from public.memberships m
                   where m.org_id = n.org_id and m.status = 'suspended'
                     and m.user_id::text = n.payload_json ->> 'requested_by');

-- The name is only for who can approve accounts: whoever stopped being Admin
-- stops reading the notices they had received. Restrictive: it only takes away.
drop policy if exists account_review_only_admin on public.assignment_notifications;
create policy account_review_only_admin on public.assignment_notifications
  as restrictive for select to authenticated
  using (kind <> 'account_review_requested' or private.can(org_id, 'administer'));

-- Same guard and same answers as before. One a day too, but only since the last
-- time the account was suspended: a request Admin already answered by approving
-- must not silence the one of a later suspension. New as well: the name of
-- an account with no directory person (a refused one has none), and the date of
-- the refusal. The email is not copied here: the app reads it from the profile.
create or replace function public.request_account_review() returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  m record;
  v_name text;
  v_sent boolean := false;
  v_rows int;
  v_asked boolean := false;
begin
  if uid is null then raise exception 'Forbidden' using errcode = '42501'; end if;
  if not exists(select 1 from public.memberships where user_id = uid and status = 'suspended') then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  -- A double tap must not notify twice: calls from the same person queue here.
  perform pg_advisory_xact_lock(hashtext('request_account_review:' || uid::text));
  for m in
    select ms.org_id, pr.person_id, pr.first_name, pr.last_name, pr.display_name,
           to_char(ms.rejected_at at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD') as rejected_on
      from public.memberships ms
      left join public.profiles pr on pr.user_id = ms.user_id
     where ms.user_id = uid and ms.status = 'suspended'
  loop
    if exists(select 1 from public.assignment_notifications n
               where n.org_id = m.org_id and n.kind = 'account_review_requested'
                 and n.payload_json->>'requested_by' = uid::text
                 and n.created_at > now() - interval '1 day'
                 and n.created_at >= coalesce(
                   (select max(e.at) from public.account_status_events e
                     where e.org_id = m.org_id and e.user_id = uid and e.status = 'suspended'),
                   '-infinity'::timestamptz)) then
      v_asked := true;
      continue;
    end if;
    v_name := coalesce(private.person_name(m.org_id, m.person_id),
                       nullif(btrim(concat_ws(' ', m.first_name, m.last_name)), ''),
                       nullif(nullif(btrim(m.display_name), ''), 'Nueva cuenta'),
                       'Una cuenta');
    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    select distinct m.org_id, g.subject_user_id, null::uuid, 'account_review_requested'::public.assignment_notice_kind,
           jsonb_strip_nulls(jsonb_build_object(
             'title', v_name || ' pidió que revisen su cuenta', 'date', to_char(current_date, 'YYYY-MM-DD'),
             'person', v_name, 'requested_by', uid::text, 'rejected_on', m.rejected_on,
             'message', case when m.rejected_on is null
               then 'Su cuenta está suspendida. Si corresponde, reactivala desde Personas.'
               else 'Su cuenta no fue aprobada. Si corresponde, aprobala desde su ficha.' end))
      from public.permission_grants g
      join public.memberships am on am.org_id = g.org_id and am.user_id = g.subject_user_id and am.status = 'approved'
     where g.org_id = m.org_id and g.permission = 'administer' and g.team_id is null
       and g.subject_user_id <> uid;
    get diagnostics v_rows = row_count;
    if v_rows > 0 then v_sent := true; end if;
  end loop;
  -- 'nobody': no administrator to tell, so nothing was recorded and the person
  -- must not be told it was sent. 'already': asked within the last day.
  return case when v_sent then 'sent' when v_asked then 'already' else 'nobody' end;
end $$;
revoke all on function public.request_account_review() from public, anon;
grant execute on function public.request_account_review() to authenticated;

-- «Dejarla como está»: Admin looked and changes nothing. It answers the request
-- for every administrator; the account stays exactly as it was.
create or replace function public.dismiss_account_review(p_org uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not coalesce(private.can(p_org, 'administer'), false) then raise exception 'Forbidden' using errcode = '42501'; end if;
  update public.assignment_notifications n
     set payload_json = n.payload_json || '{"resolved":true}'::jsonb,
         read_at = coalesce(n.read_at, clock_timestamp())
   where n.org_id = p_org and n.kind = 'account_review_requested'
     and n.payload_json ->> 'requested_by' = p_user::text;
end $$;
revoke all on function public.dismiss_account_review(uuid, uuid) from public, anon;
grant execute on function public.dismiss_account_review(uuid, uuid) to authenticated;

-- The mail of that notice: which account, and the date it was refused. Still no
-- address. And it is not sent once the request was answered.
-- Patched, not copied, so the other requests of these functions stay as they are.
do $do$
declare d text; n text;
begin
  d := pg_get_functiondef('private.queue_request_mail()'::regprocedure);
  if position('rejectedOn' in d) = 0 then
    n := replace(d, $a$pl:=jsonb_build_object('person',n->>'person');$a$,
      $a$pl:=jsonb_build_object('person',n->>'person','userId',n->>'requested_by','rejectedOn',n->>'rejected_on');$a$);
    if n = d then raise exception 'queue_request_mail patch did not apply'; end if;
    execute n;
  end if;
  d := pg_get_functiondef('private.request_mail_open(uuid,text)'::regprocedure);
  if position($a$n.payload_json->>'resolved' is null$a$ in d) = 0 then
    n := replace(d, $a$n.kind='account_review_requested'$a$,
      $a$n.kind='account_review_requested' and n.payload_json->>'resolved' is null$a$);
    if n = d then raise exception 'request_mail_open patch did not apply'; end if;
    execute n;
  end if;
end $do$;
revoke all on function private.queue_request_mail(), private.request_mail_open(uuid, text) from public, anon, authenticated;
