-- V2 etapa 3 (1/2): who invites what, the invitation lifecycle for people who
-- are not administrators, Administración by invitation, and an invitation to an
-- account that already exists.
--
--  * private.user_may_invite is the ONE rule of «who may invite what». It is
--    evaluated when an invitation is created, whenever someone manages it, and
--    again when the invitee claims it, for the person who created it: if that
--    person lost the right in the meantime, the invitation does not enter.
--  * Administración by invitation enters directly (owner decision 11/11/2026):
--    only Administración can create it, the email must be verified, and the
--    creator must still be an administrator when it is claimed.
--  * An account that already has access receives the invitation ADDITIVELY
--    (highest level per team, special role kept, Pastor added): nothing it has
--    is removed or replaced.
--  * Everyone who is not an administrator writes through definer functions, not
--    through the table; the table's read policy widens to the invitations each
--    person may manage.
-- Effective definitions confirmed from PGlite with every migration applied.

create function private.user_is_admin(p_org uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(
    select 1 from public.memberships m
    join public.permission_grants g on g.org_id = m.org_id and g.subject_user_id = m.user_id
    where m.org_id = p_org and m.user_id = p_user and m.status = 'approved'
      and g.permission = 'administer' and g.team_id is null)
$$;

-- Administración: anything. Responsable de Programa: Integrantes, Responsables
-- (not of Programa itself), Integrantes de Programa and Pastor. Responsable de
-- equipo: only Integrantes of their own team, from their own nómina. Nobody
-- else invites. p_person null means «any person» (the one-use link has none).
create function private.user_may_invite(p_org uuid, p_user uuid, p_special text, p_areas jsonb, p_person uuid)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare prog uuid; n integer; ok_prog boolean := false; ok_team boolean := false; team uuid;
begin
  if p_user is null or p_areas is null or jsonb_typeof(p_areas) <> 'array' then return false; end if;
  if not exists(select 1 from public.memberships where org_id = p_org and user_id = p_user and status = 'approved') then return false; end if;
  if private.user_is_admin(p_org, p_user) then return true; end if;
  if p_special is not null and p_special <> 'consulta' then return false; end if;
  if not private.valid_area_levels(p_areas) then return false; end if;
  n := jsonb_array_length(p_areas);
  if exists(select 1 from jsonb_array_elements(p_areas) e where e ->> 'level' not in ('responsible', 'collaborator')) then return false; end if;
  if (select count(*) from jsonb_array_elements(p_areas) e join public.teams t on t.id = (e ->> 'team')::uuid and t.org_id = p_org and t.active) <> n then return false; end if;
  select id into prog from public.teams where org_id = p_org and area_key = 'program';
  if prog is not null and exists(select 1 from public.area_roles where org_id = p_org and user_id = p_user and team_id = prog and level = 'responsible') then
    ok_prog := not exists(select 1 from jsonb_array_elements(p_areas) e where (e ->> 'team')::uuid = prog and e ->> 'level' = 'responsible');
  end if;
  if p_special is null and n = 1 and p_areas -> 0 ->> 'level' = 'collaborator' then
    team := (p_areas -> 0 ->> 'team')::uuid;
    ok_team := team is distinct from prog
      and exists(select 1 from public.area_roles where org_id = p_org and user_id = p_user and team_id = team and level = 'responsible')
      and (p_person is null or exists(select 1 from public.team_memberships where org_id = p_org and team_id = team and person_id = p_person));
  end if;
  return ok_prog or ok_team;
end $$;
revoke all on function private.user_is_admin(uuid, uuid), private.user_may_invite(uuid, uuid, text, jsonb, uuid) from public, anon, authenticated;

-- Used by the read policy (runs as the caller) and by the lifecycle functions.
create function private.may_manage_request(p_org uuid, p_special text, p_areas jsonb, p_person uuid, p_legacy_role text)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.user_is_admin(p_org, auth.uid())
    or (p_legacy_role is null and private.user_may_invite(p_org, auth.uid(), p_special, p_areas, p_person))
$$;
create function private.can_manage_invitation(p_org uuid, p_request uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select private.may_manage_request(r.org_id, r.special_role, r.area_levels, r.person_id, r.requested_role)
                     from public.directory_access_requests r where r.id = p_request and r.org_id = p_org), false)
$$;
revoke all on function private.may_manage_request(uuid, text, jsonb, uuid, text), private.can_manage_invitation(uuid, uuid) from public, anon;
grant execute on function private.may_manage_request(uuid, text, jsonb, uuid, text), private.can_manage_invitation(uuid, uuid) to authenticated;

drop policy access_request_read on public.directory_access_requests;
create policy access_request_read on public.directory_access_requests for select to authenticated
using (private.may_manage_request(org_id, special_role, area_levels, person_id, requested_role));

-- Creating (or re-creating) an invitation. One row per person: a draft, a
-- cancelled or an accepted one is reused; one in progress is not.
create function public.invite_person_access(p_org uuid, p_person uuid, p_email text, p_special text, p_levels jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare r public.directory_access_requests; v_email text := nullif(btrim(p_email), ''); v_levels jsonb := coalesce(p_levels, '[]'::jsonb); v_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not private.user_may_invite(p_org, auth.uid(), p_special, v_levels, p_person) then raise exception 'Forbidden'; end if;
  if p_special is not null and p_special not in ('admin', 'consulta') then raise exception 'Invalid special role'; end if;
  if not exists(select 1 from public.people where id = p_person and org_id = p_org) then raise exception 'Invalid person'; end if;
  select * into r from public.directory_access_requests where org_id = p_org and person_id = p_person for update;
  if found then
    if r.status in ('pending', 'sending', 'needs_review') then raise exception 'Invitation in progress'; end if;
    if r.status = 'draft' and not private.can_manage_invitation(p_org, r.id) then raise exception 'Forbidden'; end if;
    update public.directory_access_requests
       set email = v_email, special_role = p_special, area_levels = v_levels, requested_role = null, team_id = null,
           status = 'draft', user_id = null, attempt_id = null, attempted_at = null, invited_at = null, expires_at = null,
           approved_via = null, approved_at = null, created_by = auth.uid()
     where id = r.id returning id into v_id;
    return v_id;
  end if;
  insert into public.directory_access_requests(org_id, person_id, email, special_role, area_levels, created_by)
  values (p_org, p_person, v_email, p_special, v_levels, auth.uid()) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.invite_person_access(uuid, uuid, text, text, jsonb) from public, anon;
grant execute on function public.invite_person_access(uuid, uuid, text, text, jsonb) to authenticated;

-- The lifecycle, now for whoever may manage the invitation (they were invoker
-- functions behind the administrator-only table policies).
create or replace function public.claim_directory_invitation(p_org uuid, p_request uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.directory_access_requests; attempt uuid;
begin
  if not private.can_manage_invitation(p_org, p_request) then raise exception 'Forbidden'; end if;
  select * into r from public.directory_access_requests where org_id = p_org and id = p_request for update;
  if r.id is null then raise exception 'Request unavailable'; end if;
  if r.status = 'sending' and r.attempted_at < now() - interval '5 minutes' then
    update public.directory_access_requests set status = 'needs_review' where id = r.id;
    return jsonb_build_object('ready', false, 'status', 'needs_review', 'userId', r.user_id);
  end if;
  if r.status <> 'draft' then return jsonb_build_object('ready', false, 'status', r.status, 'userId', r.user_id); end if;
  if r.email is null then raise exception 'Invitation email required'; end if;
  attempt = gen_random_uuid();
  update public.directory_access_requests set status = 'sending', attempt_id = attempt, attempted_at = now() where id = r.id;
  return jsonb_build_object('ready', true, 'status', 'sending', 'attemptId', attempt, 'email', r.email, 'personId', r.person_id);
end $$;

-- Registering the account is part of finishing: a non-administrator cannot call
-- register_invited_member, and the account must be the invited email.
create or replace function public.finish_directory_invitation(p_org uuid, p_request uuid, p_attempt uuid, p_user uuid, p_registered boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare r public.directory_access_requests;
begin
  if not private.can_manage_invitation(p_org, p_request) then raise exception 'Forbidden'; end if;
  select * into r from public.directory_access_requests where org_id = p_org and id = p_request for update;
  if p_registered then
    if p_user is null then raise exception 'Membership unavailable'; end if;
    if not private.user_is_admin(p_org, auth.uid())
       and not exists(select 1 from auth.users u where u.id = p_user and r.email is not null and lower(u.email) = lower(r.email)) then
      raise exception 'Account does not match the invitation';
    end if;
    insert into public.memberships(org_id, user_id) values (p_org, p_user) on conflict (org_id, user_id) do nothing;
  end if;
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
returns void language plpgsql security definer set search_path = '' as $$
declare r public.directory_access_requests;
begin
  if not private.can_manage_invitation(p_org, p_request) then raise exception 'Forbidden'; end if;
  select * into r from public.directory_access_requests where org_id = p_org and id = p_request for update;
  if r.status <> 'needs_review' or r.user_id is null then raise exception 'Reconciliation required'; end if;
  insert into public.memberships(org_id, user_id) values (p_org, r.user_id) on conflict (org_id, user_id) do nothing;
  update public.directory_access_requests
     set status = 'pending', invited_at = coalesce(invited_at, now()), expires_at = coalesce(expires_at, now() + interval '30 days')
   where id = r.id;
end $$;
create or replace function public.cancel_directory_invitation(p_org uuid, p_request uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_manage_invitation(p_org, p_request) then raise exception 'Forbidden'; end if;
  update public.directory_access_requests set status = 'cancelled'
   where org_id = p_org and id = p_request and status in ('draft', 'pending', 'needs_review');
  return found;
end $$;
create or replace function public.renew_directory_invitation(p_org uuid, p_request uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_manage_invitation(p_org, p_request) then raise exception 'Forbidden'; end if;
  update public.directory_access_requests set expires_at = now() + interval '30 days'
   where org_id = p_org and id = p_request and status = 'pending';
  return found;
end $$;

-- Adds an access to an account without taking anything away: highest level per
-- team, the special role it has (Administración only if the invitation says so),
-- Pastor only added. p_by is who the grants are attributed to.
create function private.apply_access_additive(p_org uuid, p_user uuid, p_person uuid, p_special text, p_areas jsonb, p_by uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare merged jsonb; sp text;
begin
  select coalesce(jsonb_agg(jsonb_build_object('team', team_id, 'level', level)), '[]'::jsonb) into merged from (
    select team_id, case when bool_or(level = 'responsible') then 'responsible' else 'collaborator' end as level
      from (select team_id, level from public.area_roles where org_id = p_org and user_id = p_user
            union all
            select (e ->> 'team')::uuid, e ->> 'level' from jsonb_array_elements(p_areas) e) x
     group by team_id) y;
  select role into sp from public.special_roles where org_id = p_org and user_id = p_user;
  if p_special = 'admin' then sp := 'admin'; end if;
  perform private.link_member_person_core(p_org, p_user, p_person);
  perform private.save_member_access_core(p_org, p_user, p_person, sp, merged, p_by, case when p_special = 'consulta' then true else null end);
end $$;
revoke all on function private.apply_access_additive(uuid, uuid, uuid, text, jsonb, uuid) from public, anon, authenticated;

-- The person's side. Own invitation only, verified email equal to the invited
-- one, live, and from someone who still may give it. Administración by
-- invitation enters directly; an old editor/planner request still waits for an
-- administrator (it only links the identity).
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
  if r.requested_role is null then v_special := r.special_role; v_areas := r.area_levels;
  elsif r.requested_role = 'admin' then v_special := 'admin'; v_areas := '[]'::jsonb;
  elsif r.requested_role = 'member' then v_special := null; v_areas := '[]'::jsonb;
  else v_special := null; v_areas := jsonb_build_array(jsonb_build_object('team', r.team_id, 'level', 'responsible'));
  end if;
  if not private.user_may_invite(r.org_id, r.created_by, v_special, v_areas, r.person_id) then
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
revoke all on function public.claim_my_invitation() from public, anon;
grant execute on function public.claim_my_invitation() to authenticated;
