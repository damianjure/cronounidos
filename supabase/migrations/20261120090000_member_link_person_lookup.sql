-- E12 T4: redeeming the one-use team link no longer invents «Nueva persona» nor
-- duplicates a person who is already in the directory.
--
-- Rules (owner decisions of 12/11/2026, P6):
--   * an account with a person keeps it (unchanged);
--   * an account without one is linked to the directory person whose contact
--     email is the account's VERIFIED email, with the same rule as
--     public.my_person_suggestion: exactly one active person in the link's
--     organization, not linked to another account, and without a live
--     invitation for another account. Never guessed between two;
--   * otherwise a new person is made from the profile's name. If the profile has
--     no name (first name empty and the display name is the «Nueva cuenta»
--     placeholder) NOTHING is written and the link is not consumed: the result is
--     reason 'needs_name', and /unirse sends the person to «Completá tus datos»
--     and back.
--
-- Everything else of public.redeem_member_link is the effective definition of
-- 20261114130000_enlace_integrantes_programa.sql: verified email, token hash,
-- one use, 30 days, inviter still allowed, suspension, identity conflict. The
-- signature, the grants and the access given (Integrante of that team, nothing
-- more) do not change. Additive: a new function body, no table or data change.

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
  insert into public.team_memberships(org_id, team_id, person_id) values (l.org_id, l.team_id, v_person)
  on conflict (team_id, person_id) do nothing;
  perform private.apply_access_additive(l.org_id, auth.uid(), v_person, null,
    jsonb_build_array(jsonb_build_object('team', l.team_id, 'level', 'collaborator')), l.created_by);
  update public.member_invite_links set redeemed_by = auth.uid(), redeemed_at = now() where id = l.id;
  return jsonb_build_object('joined', true, 'orgId', l.org_id, 'teamId', l.team_id);
end $$;
