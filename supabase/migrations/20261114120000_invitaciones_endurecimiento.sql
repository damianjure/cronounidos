-- V2 etapa 3: hardening after rls-reviewer.
--  * finish_directory_invitation: the invited-email check applies to ANY non-null
--    account for a non-administrator (also when it only records the account for
--    review), and the membership is written only after the attempt and state
--    matched, never before.
--  * resume_directory_membership: a non-administrator can only resume an account
--    whose email is the invited one.
--  * redeem_member_link: the membership is created only once every refusal that
--    returns without raising has been ruled out.
--  * cancel_member_link: an unknown link answers like an unauthorized one.
create or replace function public.finish_directory_invitation(p_org uuid, p_request uuid, p_attempt uuid, p_user uuid, p_registered boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare r public.directory_access_requests;
begin
  if not private.can_manage_invitation(p_org, p_request) then raise exception 'Forbidden'; end if;
  select * into r from public.directory_access_requests where org_id = p_org and id = p_request for update;
  if p_registered and p_user is null then raise exception 'Membership unavailable'; end if;
  if p_user is not null and not private.user_is_admin(p_org, auth.uid())
     and not exists(select 1 from auth.users u where u.id = p_user and r.email is not null and lower(u.email) = lower(r.email)) then
    raise exception 'Account does not match the invitation';
  end if;
  update public.directory_access_requests
     set user_id = p_user,
         status = case when p_registered then 'pending' else 'needs_review' end,
         invited_at = case when p_registered then now() else invited_at end,
         expires_at = case when p_registered then now() + interval '30 days' else expires_at end
   where org_id = p_org and id = p_request and status in ('sending', 'needs_review') and attempt_id = p_attempt
     and (user_id is null or user_id = p_user);
  if not found then return false; end if;
  if p_registered then
    insert into public.memberships(org_id, user_id) values (p_org, p_user) on conflict (org_id, user_id) do nothing;
  end if;
  return true;
end $$;

create or replace function public.resume_directory_membership(p_org uuid, p_request uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.directory_access_requests;
begin
  if not private.can_manage_invitation(p_org, p_request) then raise exception 'Forbidden'; end if;
  select * into r from public.directory_access_requests where org_id = p_org and id = p_request for update;
  if r.status <> 'needs_review' or r.user_id is null then raise exception 'Reconciliation required'; end if;
  if not private.user_is_admin(p_org, auth.uid())
     and not exists(select 1 from auth.users u where u.id = r.user_id and r.email is not null and lower(u.email) = lower(r.email)) then
    raise exception 'Account does not match the invitation';
  end if;
  insert into public.memberships(org_id, user_id) values (p_org, r.user_id) on conflict (org_id, user_id) do nothing;
  update public.directory_access_requests
     set status = 'pending', invited_at = coalesce(invited_at, now()), expires_at = coalesce(expires_at, now() + interval '30 days')
   where id = r.id;
end $$;

create or replace function public.cancel_member_link(p_org uuid, p_link uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare l public.member_invite_links;
begin
  select * into l from public.member_invite_links where id = p_link and org_id = p_org for update;
  if not found or not private.may_manage_link(l.org_id, l.team_id) then raise exception 'Forbidden'; end if;
  update public.member_invite_links set cancelled_at = now()
   where id = l.id and cancelled_at is null and redeemed_at is null;
  return found;
end $$;

create or replace function public.redeem_member_link(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u record; l public.member_invite_links; mem public.member_status; prof public.profiles; v_person uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select lower(email) as email, email_confirmed_at into u from auth.users where id = auth.uid();
  if u.email is null or u.email_confirmed_at is null then return jsonb_build_object('joined', false, 'reason', 'unverified'); end if;
  if p_token is null or length(p_token) not between 20 and 200 then return jsonb_build_object('joined', false, 'reason', 'invalid'); end if;
  select * into l from public.member_invite_links where token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex') for update;
  if not found then return jsonb_build_object('joined', false, 'reason', 'invalid'); end if;
  if l.redeemed_at is not null then return jsonb_build_object('joined', false, 'reason', 'used'); end if;
  if l.cancelled_at is not null then return jsonb_build_object('joined', false, 'reason', 'cancelled'); end if;
  if l.expires_at < now() then return jsonb_build_object('joined', false, 'reason', 'expired'); end if;
  if not exists(select 1 from public.teams where id = l.team_id and org_id = l.org_id and active and area_key is distinct from 'program') then
    return jsonb_build_object('joined', false, 'reason', 'invalid');
  end if;
  if not private.may_manage_link_as(l.created_by, l.org_id, l.team_id) then
    return jsonb_build_object('joined', false, 'reason', 'inviter_revoked');
  end if;
  select status into mem from public.memberships where org_id = l.org_id and user_id = auth.uid();
  if mem = 'suspended' then return jsonb_build_object('joined', false, 'reason', 'suspended'); end if;
  select * into prof from public.profiles where user_id = auth.uid() for update;
  if prof.person_id is not null and prof.org_id is distinct from l.org_id then
    return jsonb_build_object('joined', false, 'reason', 'identity_conflict');
  end if;
  if exists(select 1 from public.area_roles where org_id = l.org_id and user_id = auth.uid() and team_id = l.team_id) then
    return jsonb_build_object('joined', false, 'reason', 'already_member');
  end if;
  insert into public.memberships(org_id, user_id) values (l.org_id, auth.uid()) on conflict (org_id, user_id) do nothing;
  v_person := prof.person_id;
  if v_person is null then
    insert into public.people(org_id, first_name, last_name)
    values (l.org_id,
            coalesce(nullif(btrim(prof.first_name), ''), nullif(btrim(prof.display_name), ''), 'Nueva persona'),
            coalesce(nullif(btrim(prof.last_name), ''), '(sin apellido)'))
    returning id into v_person;
  end if;
  insert into public.team_memberships(org_id, team_id, person_id) values (l.org_id, l.team_id, v_person)
  on conflict (team_id, person_id) do nothing;
  perform private.apply_access_additive(l.org_id, auth.uid(), v_person, null,
    jsonb_build_array(jsonb_build_object('team', l.team_id, 'level', 'collaborator')), l.created_by);
  update public.member_invite_links set redeemed_by = auth.uid(), redeemed_at = now() where id = l.id;
  return jsonb_build_object('joined', true, 'orgId', l.org_id, 'teamId', l.team_id);
end $$;
