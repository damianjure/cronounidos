-- V2 E16 T3: claiming an invitation creates OFFERS instead of team access.
--
-- Owner decisions: aceptación por equipo siempre (P1); Administración y Pastor
-- entran directas (P2). Effective definitions confirmed against the previous
-- migrations (finish/resume: 20261114120000; claim/renew: 20261114090000;
-- approve: 20261104100100; redeem: E12 20261120090000).
--  * finish_directory_invitation / resume_directory_membership: once the invited
--    account is registered, one pending offer per team is created (expiry = the
--    invitation's).
--  * renew_directory_invitation also renews its pending offers.
--  * claim_my_invitation / approve_directory_request apply only Administración
--    (with the invitation's areas, as before) and Pastor; the verified account
--    is linked to its person and approved, with no team access.
--  * redeem_member_link links the identity and leaves an offer (link_id).
-- Signatures and grants are unchanged.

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
    perform private.create_offers_for_request(p_request);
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
  perform private.create_offers_for_request(r.id);
end $$;

create or replace function public.renew_directory_invitation(p_org uuid, p_request uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_manage_invitation(p_org, p_request) then raise exception 'Forbidden'; end if;
  update public.directory_access_requests set expires_at = now() + interval '30 days'
   where org_id = p_org and id = p_request and status = 'pending';
  if not found then return false; end if;
  update public.invitation_team_offers set expires_at = now() + interval '30 days'
   where request_id = p_request and status = 'pending';
  return true;
end $$;

create or replace function private.approve_directory_request(p_org uuid, p_request uuid, p_via text, p_by uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.directory_access_requests; existing public.profiles; special text; areas jsonb;
begin
  select * into r from public.directory_access_requests where org_id = p_org and id = p_request for update;
  if r.status = 'approved' then return; end if;
  if r.status <> 'pending' or r.user_id is null then raise exception 'Invitation is not pending'; end if;
  -- E16: through the invitee's own claim (p_via = 'invitation') Administración and
  -- Pastor are direct and every team is an offer. An administrator who approves
  -- the request by hand is giving the access explicitly: it is applied whole
  -- and the invitation's pending offers are superseded (cancelled).
  if r.requested_role is null then special = r.special_role; areas = case when r.special_role = 'admin' or p_via <> 'invitation' then r.area_levels else '[]'::jsonb end;
  elsif r.requested_role = 'admin' then special = 'admin'; areas = '[]'::jsonb;
  elsif r.requested_role = 'member' then special = null; areas = '[]'::jsonb;
  elsif r.requested_role = 'leader' and r.team_id is not null then
    special = null; areas = jsonb_build_array(jsonb_build_object('team', r.team_id, 'level', 'responsible'));
  else raise exception 'Legacy request: choose the new access';
  end if;
  select * into existing from public.profiles where user_id = r.user_id for update;
  if existing.person_id is not null and (existing.person_id <> r.person_id or existing.org_id <> p_org) then raise exception 'Identity already linked'; end if;
  -- An account that already has a special role or area levels is not overwritten.
  if exists(select 1 from public.area_roles where org_id = p_org and user_id = r.user_id)
     or exists(select 1 from public.special_roles where org_id = p_org and user_id = r.user_id) then raise exception 'Access already defined'; end if;
  perform private.link_member_person_core(p_org, r.user_id, r.person_id);
  perform private.save_member_access_core(p_org, r.user_id, r.person_id, special, areas, p_by);
  update public.directory_access_requests set status = 'approved', approved_via = p_via, approved_at = now() where id = r.id;
  if p_via <> 'invitation' then
    update public.invitation_team_offers set status = 'cancelled' where request_id = r.id and status = 'pending';
  end if;
end $$;

create or replace function public.claim_my_invitation() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u record; r public.directory_access_requests; v_linked boolean := false; mem public.member_status;
  v_special text; v_areas jsonb; prof public.profiles; has_access boolean;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select lower(email) as email, email_confirmed_at into u from auth.users where id = auth.uid();
  if u.email is null or u.email_confirmed_at is null then return jsonb_build_object('approved', false, 'reason', 'unverified'); end if;
  select * into r from public.directory_access_requests
   where user_id = auth.uid() and lower(email) = u.email and status = 'pending'
   order by invited_at desc nulls last limit 1 for update;
  if r.id is null then return jsonb_build_object('approved', false, 'reason', 'none'); end if;
  if r.expires_at is null or r.expires_at < now() then return jsonb_build_object('approved', false, 'reason', 'expired'); end if;
  -- Idempotent safety net: an invitation made pending without going through
  -- finish_directory_invitation still gets its offers.
  perform private.create_offers_for_request(r.id);
  if r.requested_role in ('editor', 'planner') then
    -- Link, never grant: the access stays with an administrator.
    if exists(select 1 from public.memberships where org_id = r.org_id and user_id = auth.uid() and status <> 'suspended')
       and exists(select 1 from public.profiles where user_id = auth.uid() and (person_id is null or person_id = r.person_id))
       and not exists(select 1 from public.profiles where person_id = r.person_id and user_id <> auth.uid()) then
      perform private.link_member_person_core(r.org_id, auth.uid(), r.person_id);
      v_linked := true;
    end if;
    return jsonb_build_object('approved', false, 'reason', 'needs_admin', 'linked', v_linked);
  end if;
  -- E16: only Administración (and Pastor) is applied here; teams are offers.
  if r.requested_role is null then v_special := r.special_role; v_areas := case when r.special_role = 'admin' then r.area_levels else '[]'::jsonb end;
  elsif r.requested_role = 'admin' then v_special := 'admin'; v_areas := '[]'::jsonb;
  elsif r.requested_role = 'member' then v_special := null; v_areas := '[]'::jsonb;
  else v_special := null; v_areas := jsonb_build_array(jsonb_build_object('team', r.team_id, 'level', 'responsible'));
  end if;
  if not private.user_may_invite(r.org_id, r.created_by, v_special, case when r.requested_role is null then r.area_levels else v_areas end, r.person_id) then
    return jsonb_build_object('approved', false, 'reason', 'inviter_revoked');
  end if;
  select status into mem from public.memberships where org_id = r.org_id and user_id = auth.uid();
  if mem is null or mem = 'suspended' then return jsonb_build_object('approved', false, 'reason', 'no_membership'); end if;
  has_access := exists(select 1 from public.area_roles where org_id = r.org_id and user_id = auth.uid())
    or exists(select 1 from public.special_roles where org_id = r.org_id and user_id = auth.uid())
    or exists(select 1 from public.pastor_access where org_id = r.org_id and user_id = auth.uid());
  if mem = 'pending' and not has_access then
    perform private.approve_directory_request(r.org_id, r.id, 'invitation', r.created_by);
    return jsonb_build_object('approved', true, 'orgId', r.org_id);
  end if;
  -- An account that already has access: the invitation adds, never replaces.
  select * into prof from public.profiles where user_id = auth.uid() for update;
  if (prof.person_id is not null and (prof.person_id <> r.person_id or prof.org_id is distinct from r.org_id))
     or exists(select 1 from public.profiles where person_id = r.person_id and user_id <> auth.uid()) then
    return jsonb_build_object('approved', false, 'reason', 'identity_conflict');
  end if;
  perform private.apply_access_additive(r.org_id, auth.uid(), r.person_id, v_special, v_areas, r.created_by);
  update public.directory_access_requests set status = 'approved', approved_via = 'invitation', approved_at = now() where id = r.id;
  return jsonb_build_object('approved', true, 'orgId', r.org_id, 'merged', true);
end $$;

create or replace function public.redeem_member_link(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  u record; l public.member_invite_links; mem public.member_status; prof public.profiles;
  v_person uuid; v_matches uuid[]; v_first text;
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
  if not exists(select 1 from public.teams where id = l.team_id and org_id = l.org_id and active) then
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

  v_person := prof.person_id;
  if v_person is null then
    select array_agg(pc.person_id) into v_matches
      from public.person_contacts pc
      join public.people p on p.org_id = pc.org_id and p.id = pc.person_id and p.active
     where pc.org_id = l.org_id and lower(pc.email) = u.email;
    -- Defensive: serialize concurrent redemptions that match the same person so
    -- the loser falls back to a new person instead of failing on the unique
    -- profiles.person_id (auth emails are unique, so it is not expected).
    if coalesce(cardinality(v_matches), 0) = 1 then
      perform pg_advisory_xact_lock(hashtext(v_matches[1]::text));
    end if;
    if coalesce(cardinality(v_matches), 0) = 1
       and not exists(select 1 from public.profiles where person_id = v_matches[1])
       and not exists(
         select 1 from public.directory_access_requests r
          where r.person_id = v_matches[1] and r.status in ('pending', 'sending')
            and r.user_id is distinct from auth.uid() and (r.expires_at is null or r.expires_at > now())
       ) then
      v_person := v_matches[1];
    end if;
  end if;
  if v_person is null then
    v_first := coalesce(
      nullif(btrim(prof.first_name), ''),
      case when btrim(prof.display_name) in ('', 'Nueva cuenta') then null else nullif(btrim(prof.display_name), '') end);
    -- Nothing was written yet: the link stays usable once the name is known.
    if v_first is null then return jsonb_build_object('joined', false, 'reason', 'needs_name'); end if;
  end if;

  insert into public.memberships(org_id, user_id) values (l.org_id, auth.uid()) on conflict (org_id, user_id) do nothing;
  if v_person is null then
    insert into public.people(org_id, first_name, last_name)
    values (l.org_id, v_first, coalesce(nullif(btrim(prof.last_name), ''), '(sin apellido)'))
    returning id into v_person;
  end if;
  -- E16: the link links the identity, approves the account (the inviter vouched
  -- for it, nothing it already has changes) and leaves an OFFER for the team;
  -- team access and the roster entry are given when the person accepts it.
  perform private.apply_access_additive(l.org_id, auth.uid(), v_person, null, '[]'::jsonb, l.created_by);
  insert into public.invitation_team_offers(org_id, link_id, person_id, user_id, team_id, level, expires_at, created_by)
  values (l.org_id, l.id, v_person, auth.uid(), l.team_id, 'collaborator', now() + interval '30 days', l.created_by);
  update public.member_invite_links set redeemed_by = auth.uid(), redeemed_at = now() where id = l.id;
  return jsonb_build_object('joined', true, 'orgId', l.org_id, 'teamId', l.team_id, 'offer', true);
end $$;

-- Cancelling an invitation withdraws every offer still pending (the accepted
-- ones stay, as the plan's S3 requires for the per-team cancel).
create or replace function public.cancel_directory_invitation(p_org uuid, p_request uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_manage_invitation(p_org, p_request) then raise exception 'Forbidden'; end if;
  update public.directory_access_requests set status = 'cancelled'
   where org_id = p_org and id = p_request and status in ('draft', 'pending', 'needs_review');
  if not found then return false; end if;
  update public.invitation_team_offers set status = 'cancelled' where request_id = p_request and status = 'pending';
  return true;
end $$;
