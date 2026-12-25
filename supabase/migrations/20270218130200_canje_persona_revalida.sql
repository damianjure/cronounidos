-- Enlace para una persona: dos huecos del canje (revisión del 24/12/2026).
--  * may_link_person corría antes de bloquear la ficha: si otro equipo sumaba a
--    la persona entre ambos pasos, el canje pasaba igual. Se repite con la ficha
--    ya bloqueada.
--  * Una cuenta eliminada terminaba en un error genérico (o en «ya está
--    vinculada»): ahora responde account_deleted sin escribir nada.
-- Body otherwise as in 20270218130100.
--
-- Reverse: recreate public.redeem_person_link from 20270218130100.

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
  -- A deleted account cannot write its profile (20261128100000): say so.
  if mem = 'deleted' or private.account_is_gone(auth.uid()) then
    return jsonb_build_object('joined', false, 'reason', 'account_deleted');
  end if;
  select * into prof from public.profiles where user_id = auth.uid() for update;
  if prof.person_id is not null then return jsonb_build_object('joined', false, 'reason', 'account_linked'); end if;
  -- Same lock key as the general redemption: one winner per record.
  perform pg_advisory_xact_lock(hashtext(l.person_id::text));
  select active into v_active from public.people where id = l.person_id and org_id = l.org_id for update;
  if not coalesce(v_active, false) then return jsonb_build_object('joined', false, 'reason', 'person_inactive'); end if;
  -- Again, now that the record is locked: inserting a team_memberships row needs
  -- a key share on it, so a new one waits until we commit, and one committed
  -- while we waited is visible to this check.
  if not private.may_link_person(l.created_by, l.org_id, l.team_id, l.person_id) then
    return jsonb_build_object('joined', false, 'reason', 'person_scope');
  end if;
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
