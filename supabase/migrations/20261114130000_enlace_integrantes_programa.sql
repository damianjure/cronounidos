-- Etapa 3: the one-use link may also grant Integrante de Programa (owner decision 11/11/2026).
-- Only the Programa exclusion is removed; everything else in both functions is unchanged.
-- The inviter is still checked by private.may_manage_link / may_manage_link_as, so only
-- Administración and Responsable de Programa can create a link for Programa.

create or replace function public.create_member_link(p_org uuid, p_team uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_token text; v_id uuid; v_exp timestamptz;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.teams where id = p_team and org_id = p_org and active) then
    raise exception 'Invalid team';
  end if;
  if not private.may_manage_link(p_org, p_team) then raise exception 'Forbidden'; end if;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.member_invite_links(org_id, team_id, token_hash, created_by)
  values (p_org, p_team, encode(sha256(convert_to(v_token, 'utf8')), 'hex'), auth.uid())
  returning id, expires_at into v_id, v_exp;
  return jsonb_build_object('id', v_id, 'token', v_token, 'expiresAt', v_exp);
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
