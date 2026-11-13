-- V2 E16 T6: who invited is told when the account is activated, and the
-- invitation history is readable.
--  * private.notify_activation: one «completó su cuenta» notice to whoever
--    created the invitation, naming the teams still pending. Called by
--    claim_my_invitation (redefined from 20261122100000, same body) exactly when
--    the request becomes approved, so it fires once.
--  * public.invitation_history(org): one row per offer (or one row for a direct
--    Administración/Pastor invitation): who, who invited, access, state, when it
--    was activated. Administración reads all of them; anyone else only the
--    invitations they created. anon has no access.

create function private.notify_activation(p_request uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.directory_access_requests; v_teams text; v_who text;
begin
  select * into r from public.directory_access_requests where id = p_request;
  if r.id is null or r.created_by is null or r.created_by = r.user_id then return; end if;
  select string_agg(t.name, ', ' order by t.name) into v_teams
    from public.invitation_team_offers o join public.teams t on t.id = o.team_id and t.org_id = o.org_id
   where o.request_id = r.id and o.status = 'pending';
  v_who := coalesce(private.person_label(r.org_id, r.user_id), 'Una persona');
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  values (r.org_id, r.created_by, null, 'invitation_activated',
          jsonb_build_object('title', 'Cuenta activada', 'date', to_char(current_date, 'YYYY-MM-DD'), 'person', v_who)
            || case when v_teams is null then '{}'::jsonb else jsonb_build_object('team', v_teams) end);
end $$;
revoke all on function private.notify_activation(uuid) from public, anon, authenticated;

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
    perform private.notify_activation(r.id);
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
  perform private.notify_activation(r.id);
  return jsonb_build_object('approved', true, 'orgId', r.org_id, 'merged', true);
end $$;

create function public.invitation_history(p_org uuid)
returns table(request_id uuid, offer_id uuid, person text, invited_by text, created_by uuid, request_status text,
              special_role text, team text, level text, offer_status text, invited_at timestamptz,
              activated_at timestamptz, responded_at timestamptz, expires_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare v_admin boolean;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  v_admin := private.user_is_admin(p_org, auth.uid());
  return query
  select r.id, o.id, coalesce(private.person_label(r.org_id, r.user_id), btrim(pe.first_name || ' ' || pe.last_name)),
         coalesce(private.person_label(r.org_id, r.created_by), 'Administración'), r.created_by,
         r.status, r.special_role, t.name, o.level, o.status, r.invited_at, r.approved_at, o.responded_at, coalesce(o.expires_at, r.expires_at)
    from public.directory_access_requests r
    join public.people pe on pe.id = r.person_id
    left join public.invitation_team_offers o on o.request_id = r.id
    left join public.teams t on t.id = o.team_id and t.org_id = o.org_id
   where r.org_id = p_org and r.requested_role is null and r.status in ('pending', 'approved', 'cancelled')
     and (v_admin or r.created_by = auth.uid())
   order by r.invited_at desc nulls last, t.name;
end $$;
revoke all on function public.invitation_history(uuid) from public, anon;
grant execute on function public.invitation_history(uuid) to authenticated;
