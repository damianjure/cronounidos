-- Invitation = pre-approval. An administrator who invites an email address has
-- already decided who that person is and what they may do. When someone whose
-- email is VERIFIED (by Google, or by opening the invitation link) is the very
-- account that was invited, with a live invitation, the approval the
-- administrator would press is applied for them, with the role and team the
-- administrator chose. Everything else still waits for a human:
--   * a different email, or no invitation, is never approved;
--   * an expired or cancelled invitation is never approved (30 days);
--   * an invitation for the admin role is never approved automatically.
alter table public.directory_access_requests
  add column invited_at timestamptz,
  add column expires_at timestamptz,
  add column approved_via text check (approved_via in ('admin', 'invitation')),
  add column approved_at timestamptz;
do $$
declare c text;
begin
  for c in select conname from pg_constraint
    where conrelid = 'public.directory_access_requests'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%status%'
  loop
    execute format('alter table public.directory_access_requests drop constraint %I', c);
  end loop;
end $$;
alter table public.directory_access_requests add constraint directory_access_requests_status_check
  check (status in ('draft', 'sending', 'pending', 'needs_review', 'approved', 'cancelled'));
-- Invitations already out keep working for 30 days from today.
update public.directory_access_requests
   set invited_at = coalesce(attempted_at, now()), expires_at = now() + interval '30 days'
 where status = 'pending';
update public.directory_access_requests set approved_via = 'admin' where status = 'approved';

-- The two steps of an approval, without the "caller is an administrator" check,
-- so the manual and the automatic path run the very same rules. p_by is who the
-- grants are attributed to.
create function private.link_member_person_core(p_org uuid, p_user uuid, p_person uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select 1 from public.memberships where org_id = p_org and user_id = p_user) then raise exception 'Membership required'; end if;
  if p_person is not null and not exists(select 1 from public.people where id = p_person and org_id = p_org) then raise exception 'Invalid person'; end if;
  if exists(select 1 from public.profiles where user_id = p_user and person_id is not null and org_id <> p_org) then raise exception 'Identity already linked in another organization'; end if;
  update public.profiles set org_id = case when p_person is null then null else p_org end, person_id = p_person where user_id = p_user;
end $$;
create or replace function public.link_member_person(p_org uuid, p_user uuid, p_person uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can(p_org, 'administer') then raise exception 'Forbidden'; end if;
  perform private.link_member_person_core(p_org, p_user, p_person);
end $$;

create function private.approve_member_core(p_org uuid, p_user uuid, p_role text, p_team uuid, p_by uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare actions public.permission_action[]; action public.permission_action;
begin
  if p_role not in ('admin', 'planner', 'editor', 'leader', 'member') then raise exception 'Invalid role'; end if;
  if p_role = 'leader' and p_team is null then raise exception 'Team required'; end if;
  if p_team is not null and not exists(select 1 from public.teams where id = p_team and org_id = p_org) then raise exception 'Invalid team'; end if;
  update public.memberships set status = 'approved' where org_id = p_org and user_id = p_user;
  if not found then raise exception 'Membership required'; end if;
  update public.profiles set approved_at = coalesce(approved_at, now()) where user_id = p_user;
  -- Presets ADD grants. Choosing a preset never claims to revoke an existing grant.
  insert into public.permission_grants(org_id, subject_user_id, permission, granted_by)
  values (p_org, p_user, 'read_agenda', p_by) on conflict do nothing;
  actions = case p_role
    when 'admin' then array['administer']::public.permission_action[]
    when 'planner' then array['plan','assign','edit_roles','confirm','read_people','read_content','operate_live','manage_contacts']::public.permission_action[]
    when 'editor' then array['plan','edit_schedule','read_people','read_content']::public.permission_action[]
    when 'leader' then array['assign','edit_roles','confirm','read_people','read_content']::public.permission_action[]
    else array[]::public.permission_action[] end;
  foreach action in array actions loop
    insert into public.permission_grants(org_id, subject_user_id, team_id, permission, granted_by)
    values (p_org, p_user, case when p_role = 'leader' then p_team else null end, action, p_by) on conflict do nothing;
  end loop;
end $$;
create or replace function public.approve_member(p_org uuid, p_user uuid, p_role text, p_team uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.can(p_org, 'administer') then raise exception 'Forbidden'; end if;
  perform private.approve_member_core(p_org, p_user, p_role, p_team, auth.uid());
end $$;

-- The approval of an invitation, shared by the administrator's button and the
-- automatic path. p_via records which one it was.
create function private.approve_directory_request(p_org uuid, p_request uuid, p_via text, p_by uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.directory_access_requests; existing public.profiles;
begin
  select * into r from public.directory_access_requests where org_id = p_org and id = p_request for update;
  if r.status = 'approved' then return; end if;
  if r.status <> 'pending' or r.user_id is null then raise exception 'Invitation is not pending'; end if;
  select * into existing from public.profiles where user_id = r.user_id for update;
  if existing.person_id is not null and (existing.person_id <> r.person_id or existing.org_id <> p_org) then raise exception 'Identity already linked'; end if;
  perform private.link_member_person_core(p_org, r.user_id, r.person_id);
  perform private.approve_member_core(p_org, r.user_id, r.requested_role, r.team_id, p_by);
  update public.directory_access_requests set status = 'approved', approved_via = p_via, approved_at = now() where id = r.id;
end $$;
create or replace function private.approve_directory_access(p_org uuid, p_request uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.can(p_org, 'administer') then raise exception 'Forbidden'; end if;
  perform private.approve_directory_request(p_org, p_request, 'admin', auth.uid());
end $$;
revoke all on function private.link_member_person_core(uuid, uuid, uuid), private.approve_member_core(uuid, uuid, text, uuid, uuid),
  private.approve_directory_request(uuid, uuid, text, uuid) from public, anon, authenticated;

-- A new invitation is valid for 30 days from the moment it is registered.
create or replace function public.finish_directory_invitation(p_org uuid, p_request uuid, p_attempt uuid, p_user uuid, p_registered boolean)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if not private.can(p_org, 'administer') then raise exception 'Forbidden'; end if;
  if p_registered and (p_user is null or not exists(select 1 from public.memberships where org_id = p_org and user_id = p_user)) then raise exception 'Membership unavailable'; end if;
  update public.directory_access_requests
     set user_id = p_user,
         status = case when p_registered then 'pending' else 'needs_review' end,
         invited_at = case when p_registered then now() else invited_at end,
         expires_at = case when p_registered then now() + interval '30 days' else expires_at end
   where org_id = p_org and id = p_request and status in ('sending', 'needs_review') and attempt_id = p_attempt
     and (user_id is null or user_id = p_user);
  return found;
end $$;
create or replace function public.resume_directory_membership(p_org uuid, p_request uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare r public.directory_access_requests;
begin
  if not private.can(p_org, 'administer') then raise exception 'Forbidden'; end if;
  select * into r from public.directory_access_requests where org_id = p_org and id = p_request for update;
  if r.status <> 'needs_review' or r.user_id is null then raise exception 'Reconciliation required'; end if;
  perform public.register_invited_member(p_org, r.user_id);
  update public.directory_access_requests
     set status = 'pending', invited_at = coalesce(invited_at, now()), expires_at = coalesce(expires_at, now() + interval '30 days')
   where id = r.id;
end $$;

-- The person's side. Only their own invitation, only with a verified email that
-- equals the invited one, only while it is live, never for the admin role.
create function public.claim_my_invitation() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u record; r public.directory_access_requests;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select lower(email) as email, email_confirmed_at into u from auth.users where id = auth.uid();
  if u.email is null or u.email_confirmed_at is null then return jsonb_build_object('approved', false, 'reason', 'unverified'); end if;
  select * into r from public.directory_access_requests
   where user_id = auth.uid() and lower(email) = u.email and status = 'pending'
   order by invited_at desc nulls last limit 1 for update;
  if r.id is null then return jsonb_build_object('approved', false, 'reason', 'none'); end if;
  if r.expires_at is null or r.expires_at < now() then return jsonb_build_object('approved', false, 'reason', 'expired'); end if;
  if r.requested_role = 'admin' then return jsonb_build_object('approved', false, 'reason', 'needs_admin'); end if;
  if not exists(select 1 from public.memberships where org_id = r.org_id and user_id = auth.uid() and status = 'pending') then
    return jsonb_build_object('approved', false, 'reason', 'no_membership');
  end if;
  perform private.approve_directory_request(r.org_id, r.id, 'invitation', r.created_by);
  return jsonb_build_object('approved', true, 'orgId', r.org_id);
end $$;
revoke all on function public.claim_my_invitation() from public, anon;
grant execute on function public.claim_my_invitation() to authenticated;

-- The administrator's side: cancel a live invitation, or renew its 30 days.
create function public.cancel_directory_invitation(p_org uuid, p_request uuid) returns boolean
language plpgsql security invoker set search_path = '' as $$
begin
  if not private.can(p_org, 'administer') then raise exception 'Forbidden'; end if;
  update public.directory_access_requests set status = 'cancelled'
   where org_id = p_org and id = p_request and status in ('draft', 'pending', 'needs_review');
  return found;
end $$;
create function public.renew_directory_invitation(p_org uuid, p_request uuid) returns boolean
language plpgsql security invoker set search_path = '' as $$
begin
  if not private.can(p_org, 'administer') then raise exception 'Forbidden'; end if;
  update public.directory_access_requests set expires_at = now() + interval '30 days'
   where org_id = p_org and id = p_request and status = 'pending';
  return found;
end $$;
revoke all on function public.cancel_directory_invitation(uuid, uuid), public.renew_directory_invitation(uuid, uuid) from public, anon;
grant execute on function public.cancel_directory_invitation(uuid, uuid), public.renew_directory_invitation(uuid, uuid) to authenticated;
