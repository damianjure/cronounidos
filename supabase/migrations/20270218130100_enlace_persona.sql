-- Enlace para una persona puntual (DECISIONS 24/12/2026).
--
-- A one-use link (or its QR) tied to one directory record without an account,
-- so the person who redeems it keeps that record and its positions instead of
-- becoming a duplicate. It is the same member_invite_links row with person_id
-- set: same token handling, expiry, cancellation and team list.
--  * Admin may create it for any record; a Responsable only when the record is
--    on their team and on no other. Checked on create AND on redeem.
--  * Always Integrante. Nothing is ever matched by name.
--  * redeem_member_link refuses these rows without spending them, so a screen
--    that does not show the name cannot link anybody.
--
-- Reverse:
--   drop function public.redeem_person_link(text);
--   drop function public.create_person_link(uuid, uuid, uuid, text);
--   drop function public.person_link_targets(uuid, uuid[]);
--   drop function private.may_link_person(uuid, uuid, uuid, uuid);
--   drop function private.person_record_reserved(uuid);
--   delete from public.member_invite_links where person_id is not null;
--   alter table public.member_invite_links drop column person_id;
--   and recreate public.redeem_member_link and public.peek_member_link without
--   the person branch.

alter table public.member_invite_links add column if not exists person_id uuid;
alter table public.member_invite_links
  drop constraint if exists member_invite_links_person_fkey,
  drop constraint if exists member_invite_links_person_level;
alter table public.member_invite_links
  add constraint member_invite_links_person_fkey
    foreign key (org_id, person_id) references public.people(org_id, id) on delete cascade,
  add constraint member_invite_links_person_level
    check (person_id is null or level = 'collaborator');
create index if not exists member_invite_links_person_idx
  on public.member_invite_links(org_id, person_id) where person_id is not null;

-- Who may hand out this record. Says nothing about the record's own state
-- (inactive, already has an account): each caller reports that on its own.
create or replace function private.may_link_person(p_user uuid, p_org uuid, p_team uuid, p_person uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.may_manage_link_as(p_user, p_org, p_team)
     and exists(select 1 from public.teams where id = p_team and org_id = p_org and active)
     and exists(select 1 from public.people where id = p_person and org_id = p_org)
     and (private.user_is_admin(p_org, p_user)
       or (exists(select 1 from public.area_roles
                   where org_id = p_org and user_id = p_user and team_id = p_team and level = 'responsible')
         and exists(select 1 from public.team_memberships
                     where org_id = p_org and team_id = p_team and person_id = p_person)
         and not exists(select 1 from public.team_memberships m
                          join public.teams t on t.id = m.team_id and t.active
                         where m.org_id = p_org and m.person_id = p_person and m.team_id <> p_team)))
$$;
revoke all on function private.may_link_person(uuid, uuid, uuid, uuid) from public, anon, authenticated;

-- A sent, unanswered email invitation reserves the record for its invitee, as
-- it already does for the general redemption.
create or replace function private.person_record_reserved(p_person uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.directory_access_requests r
                 where r.person_id = p_person and r.status in ('pending', 'sending')
                   and r.user_id is distinct from auth.uid()
                   and (r.expires_at is null or r.expires_at > now()))
$$;
revoke all on function private.person_record_reserved(uuid) from public, anon, authenticated;

-- The (person, team) pairs the caller may create a link for, out of the people
-- asked for: the screens only offer what this returns. A record on no team
-- lists every active team (only Admin passes the check for those).
create or replace function public.person_link_targets(p_org uuid, p_people uuid[])
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or coalesce(cardinality(p_people), 0) not between 1 and 1000 then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('person', p.id, 'team', t.id, 'name', t.name, 'areaKey', t.area_key)
                     order by p.id, t.name)
      from public.people p
      join public.teams t on t.org_id = p.org_id and t.active
     where p.org_id = p_org and p.id = any(p_people) and p.active
       and not exists(select 1 from public.profiles f where f.person_id = p.id)
       and not private.person_record_reserved(p.id)
       and (exists(select 1 from public.team_memberships m
                    where m.org_id = p_org and m.team_id = t.id and m.person_id = p.id)
         or not exists(select 1 from public.team_memberships m
                         join public.teams a on a.id = m.team_id and a.active
                        where m.org_id = p_org and m.person_id = p.id))
       and private.may_link_person(auth.uid(), p_org, t.id, p.id)), '[]'::jsonb);
end $$;
revoke all on function public.person_link_targets(uuid, uuid[]) from public, anon;
grant execute on function public.person_link_targets(uuid, uuid[]) to authenticated;

create or replace function public.create_person_link(p_org uuid, p_person uuid, p_team uuid, p_purpose text default 'link')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_token text; v_id uuid; v_exp timestamptz; v_name text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_purpose is null or p_purpose not in ('link', 'qr') then raise exception 'Invalid purpose'; end if;
  -- Same answer for a record that does not exist: permission first.
  if not private.may_link_person(auth.uid(), p_org, p_team, p_person) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  select left(first_name || ' ' || last_name, 80) into v_name
    from public.people
   where id = p_person and org_id = p_org and active
     and not exists(select 1 from public.profiles f where f.person_id = p_person)
     and not private.person_record_reserved(p_person);
  if v_name is null then raise exception 'Record not linkable'; end if;
  -- One live QR per creator and record.
  if p_purpose = 'qr' then
    delete from public.member_invite_links
     where org_id = p_org and person_id = p_person and created_by = auth.uid()
       and purpose = 'qr' and redeemed_at is null;
  end if;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.member_invite_links(org_id, team_id, person_id, token_hash, created_by, reference, purpose, expires_at)
  values (p_org, p_team, p_person, encode(sha256(convert_to(v_token, 'utf8')), 'hex'), auth.uid(), v_name, p_purpose,
          now() + case when p_purpose = 'qr' then interval '10 minutes' else interval '30 days' end)
  returning id, expires_at into v_id, v_exp;
  return jsonb_build_object('id', v_id, 'token', v_token, 'expiresAt', v_exp, 'level', 'collaborator');
end $$;
revoke all on function public.create_person_link(uuid, uuid, uuid, text) from public, anon;
grant execute on function public.create_person_link(uuid, uuid, uuid, text) to authenticated;

-- The general redemption (body of 20261216180000), now refusing person rows
-- before anything is written.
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
  if l.person_id is not null then return jsonb_build_object('joined', false, 'reason', 'person_link'); end if;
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

  -- F1-18 / 20261212090000: with a pending offer of the same team and level the
  -- link is not spent and nothing is written.
  if exists(select 1 from public.invitation_team_offers
            where user_id = auth.uid() and org_id = l.org_id and team_id = l.team_id
              and level = l.level and status = 'pending' and expires_at > now()) then
    return jsonb_build_object('joined', false, 'reason', 'offer_pending');
  end if;

  v_person := prof.person_id;
  if v_person is null then
    select array_agg(pc.person_id) into v_matches
      from public.person_contacts pc
      join public.people p on p.org_id = pc.org_id and p.id = pc.person_id and p.active
     where pc.org_id = l.org_id and lower(pc.email) = u.email;
    -- Defensive: serialize concurrent redemptions that match the same person.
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
  -- E16: links the identity, approves the account and leaves an OFFER for the
  -- team; team access is given when the person accepts it.
  perform private.apply_access_additive(l.org_id, auth.uid(), v_person, null, '[]'::jsonb, l.created_by);
  insert into public.invitation_team_offers(org_id, link_id, person_id, user_id, team_id, level, expires_at, created_by)
  values (l.org_id, l.id, v_person, auth.uid(), l.team_id, l.level, now() + interval '30 days', l.created_by);
  update public.member_invite_links set redeemed_by = auth.uid(), redeemed_at = now() where id = l.id;
  return jsonb_build_object('joined', true, 'orgId', l.org_id, 'teamId', l.team_id, 'offer', true);
end $$;
revoke all on function public.redeem_member_link(text) from public, anon;
grant execute on function public.redeem_member_link(text) to authenticated;

-- Redeeming a person link: the screen that calls it has shown the name.
-- Every refusal returns before the first write, so the link is not spent.
create or replace function public.redeem_person_link(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  u record; l public.member_invite_links; mem public.member_status; prof public.profiles;
  v_active boolean;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select lower(email) as email, email_confirmed_at into u from auth.users where id = auth.uid();
  if u.email is null or u.email_confirmed_at is null then return jsonb_build_object('joined', false, 'reason', 'unverified'); end if;
  if p_token is null or length(p_token) not between 20 and 200 then return jsonb_build_object('joined', false, 'reason', 'invalid'); end if;
  select * into l from public.member_invite_links where token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex') for update;
  if not found or l.person_id is null then return jsonb_build_object('joined', false, 'reason', 'invalid'); end if;
  if l.redeemed_at is not null then return jsonb_build_object('joined', false, 'reason', 'used'); end if;
  if l.cancelled_at is not null then return jsonb_build_object('joined', false, 'reason', 'cancelled'); end if;
  if l.expires_at < now() then return jsonb_build_object('joined', false, 'reason', 'expired'); end if;
  if not exists(select 1 from public.teams where id = l.team_id and org_id = l.org_id and active) then
    return jsonb_build_object('joined', false, 'reason', 'invalid');
  end if;
  if not private.may_manage_link_as(l.created_by, l.org_id, l.team_id) then
    return jsonb_build_object('joined', false, 'reason', 'inviter_revoked');
  end if;
  if not private.may_link_person(l.created_by, l.org_id, l.team_id, l.person_id) then
    return jsonb_build_object('joined', false, 'reason', 'person_scope');
  end if;
  select status into mem from public.memberships where org_id = l.org_id and user_id = auth.uid();
  if mem = 'suspended' then return jsonb_build_object('joined', false, 'reason', 'suspended'); end if;
  select * into prof from public.profiles where user_id = auth.uid() for update;
  if prof.person_id is not null then return jsonb_build_object('joined', false, 'reason', 'account_linked'); end if;
  -- Same lock key as the general redemption: one winner per record.
  perform pg_advisory_xact_lock(hashtext(l.person_id::text));
  select active into v_active from public.people where id = l.person_id and org_id = l.org_id for update;
  if not coalesce(v_active, false) then return jsonb_build_object('joined', false, 'reason', 'person_inactive'); end if;
  if exists(select 1 from public.profiles where person_id = l.person_id) then
    return jsonb_build_object('joined', false, 'reason', 'person_taken');
  end if;
  if private.person_record_reserved(l.person_id) then
    return jsonb_build_object('joined', false, 'reason', 'person_invited');
  end if;
  if exists(select 1 from public.person_contacts
             where org_id = l.org_id and lower(email) = u.email and person_id <> l.person_id) then
    return jsonb_build_object('joined', false, 'reason', 'email_other_person');
  end if;
  if exists(select 1 from public.invitation_team_offers
             where user_id = auth.uid() and org_id = l.org_id and team_id = l.team_id
               and level = l.level and status = 'pending' and expires_at > now()) then
    return jsonb_build_object('joined', false, 'reason', 'offer_pending');
  end if;

  insert into public.memberships(org_id, user_id) values (l.org_id, auth.uid()) on conflict (org_id, user_id) do nothing;
  -- As in the general link: identity and approval now, the team as an offer.
  perform private.apply_access_additive(l.org_id, auth.uid(), l.person_id, null, '[]'::jsonb, l.created_by);
  insert into public.invitation_team_offers(org_id, link_id, person_id, user_id, team_id, level, expires_at, created_by)
  values (l.org_id, l.id, l.person_id, auth.uid(), l.team_id, l.level, now() + interval '30 days', l.created_by);
  update public.member_invite_links set redeemed_by = auth.uid(), redeemed_at = now() where id = l.id;
  return jsonb_build_object('joined', true, 'orgId', l.org_id, 'teamId', l.team_id, 'offer', true);
end $$;
revoke all on function public.redeem_person_link(text) from public, anon;
grant execute on function public.redeem_person_link(text) to authenticated;

-- A pending person link also says whose record it is, and nothing else about
-- it. When the redemption would be refused for the record, no name is shown.
create or replace function public.peek_member_link(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare l public.member_invite_links; v_person text; v_active boolean;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_token is null or length(p_token) not between 20 and 200 then return jsonb_build_object('state', 'invalid'); end if;
  select * into l from public.member_invite_links where token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex');
  if not found then return jsonb_build_object('state', 'invalid'); end if;
  if l.redeemed_at is not null then return jsonb_build_object('state', 'accepted'); end if;
  if l.cancelled_at is not null then return jsonb_build_object('state', 'cancelled'); end if;
  if l.expires_at < now() then return jsonb_build_object('state', 'expired'); end if;
  if l.person_id is not null then
    select first_name || ' ' || last_name, active into v_person, v_active
      from public.people where id = l.person_id and org_id = l.org_id;
    if not coalesce(v_active, false) then return jsonb_build_object('state', 'person_inactive'); end if;
    if exists(select 1 from public.profiles where person_id = l.person_id) then
      return jsonb_build_object('state', 'person_taken');
    end if;
    if private.person_record_reserved(l.person_id) then
      return jsonb_build_object('state', 'person_invited');
    end if;
    if not private.may_manage_link_as(l.created_by, l.org_id, l.team_id) then
      return jsonb_build_object('state', 'inviter_revoked');
    end if;
    if not private.may_link_person(l.created_by, l.org_id, l.team_id, l.person_id) then
      return jsonb_build_object('state', 'person_scope');
    end if;
  end if;
  return jsonb_strip_nulls(jsonb_build_object('person', v_person)) || jsonb_build_object('state', 'pending',
    'team', (select t.name from public.teams t where t.id = l.team_id),
    'org', (select o.name from public.organizations o where o.id = l.org_id),
    'level', l.level,
    'areaKey', (select t.area_key from public.teams t where t.id = l.team_id));
end $$;
revoke all on function public.peek_member_link(text) from public, anon;
grant execute on function public.peek_member_link(text) to authenticated;
