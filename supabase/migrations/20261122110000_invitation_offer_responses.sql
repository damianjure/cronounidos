-- V2 E16 T4/T5: answer and cancel an invitation offer, one team at a time.
--
--  * respond_invitation_offer(offer, accept): only the invited account, with a
--    verified email (the invited one for an invitation), a live offer, a person
--    that is not tied to somebody else, and an inviter who may still give it.
--    Accepting adds that team with the additive rule (nothing the account has is
--    removed) and puts the person in the team's roster; rejecting changes
--    nothing. Both notify whoever invited. Answering twice is a no-op.
--  * cancel_invitation_offer(offer): whoever created the invitation or
--    Administración, only while the offer is pending; the person is told.
--  * my_invitation_offers(): the account's own pending offers with team name.
-- Offers are serialized by a row lock, so accepting and cancelling the same
-- offer have exactly one winner.

create function private.notify_invitation(p_org uuid, p_user uuid, p_kind public.assignment_notice_kind, p_person text, p_team text)
returns void language sql security definer set search_path = '' as $$
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  values (p_org, p_user, null, p_kind,
          jsonb_build_object('title', 'Invitación a ' || coalesce(p_team, 'un equipo'), 'date', to_char(current_date, 'YYYY-MM-DD'), 'person', p_person, 'team', p_team))
$$;
revoke all on function private.notify_invitation(uuid, uuid, public.assignment_notice_kind, text, text) from public, anon, authenticated;

create function public.respond_invitation_offer(p_offer uuid, p_accept boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.invitation_team_offers; r public.directory_access_requests; u record; mem public.member_status;
  prof public.profiles; v_team text; v_who text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_accept is null then raise exception 'Answer required'; end if;
  select * into o from public.invitation_team_offers where id = p_offer for update;
  if not found or o.user_id <> auth.uid() then raise exception 'Forbidden'; end if;
  if o.status <> 'pending' then return jsonb_build_object('ok', false, 'reason', o.status); end if;
  if o.expires_at < now() then
    update public.invitation_team_offers set status = 'expired' where id = o.id;
    return jsonb_build_object('ok', false, 'reason', 'expired');
  end if;
  select lower(email) as email, email_confirmed_at into u from auth.users where id = auth.uid();
  if u.email is null or u.email_confirmed_at is null then return jsonb_build_object('ok', false, 'reason', 'unverified'); end if;
  if o.request_id is not null then
    select * into r from public.directory_access_requests where id = o.request_id;
    if r.email is null or lower(r.email) <> u.email then return jsonb_build_object('ok', false, 'reason', 'email_mismatch'); end if;
  end if;
  select name into v_team from public.teams where id = o.team_id and org_id = o.org_id;
  v_who := coalesce(private.person_label(o.org_id, auth.uid()), 'Una persona');

  if not p_accept then
    update public.invitation_team_offers set status = 'rejected', responded_by = auth.uid(), responded_at = now() where id = o.id;
    if o.created_by <> auth.uid() then
      perform private.notify_invitation(o.org_id, o.created_by, 'invitation_rejected', v_who, v_team);
    end if;
    return jsonb_build_object('ok', true, 'accepted', false);
  end if;

  select status into mem from public.memberships where org_id = o.org_id and user_id = auth.uid();
  if mem is null or mem = 'suspended' then return jsonb_build_object('ok', false, 'reason', 'no_membership'); end if;
  if not private.user_may_invite(o.org_id, o.created_by, null,
       jsonb_build_array(jsonb_build_object('team', o.team_id, 'level', o.level)), o.person_id) then
    return jsonb_build_object('ok', false, 'reason', 'inviter_revoked');
  end if;
  select * into prof from public.profiles where user_id = auth.uid() for update;
  if (prof.person_id is not null and (prof.person_id <> o.person_id or prof.org_id is distinct from o.org_id))
     or exists(select 1 from public.profiles where person_id = o.person_id and user_id <> auth.uid()) then
    return jsonb_build_object('ok', false, 'reason', 'identity_conflict');
  end if;
  insert into public.team_memberships(org_id, team_id, person_id) values (o.org_id, o.team_id, o.person_id)
  on conflict (team_id, person_id) do nothing;
  perform private.apply_access_additive(o.org_id, auth.uid(), o.person_id, null,
    jsonb_build_array(jsonb_build_object('team', o.team_id, 'level', o.level)), o.created_by);
  update public.invitation_team_offers set status = 'accepted', responded_by = auth.uid(), responded_at = now() where id = o.id;
  if o.created_by <> auth.uid() then
    perform private.notify_invitation(o.org_id, o.created_by, 'invitation_accepted', v_who, v_team);
  end if;
  return jsonb_build_object('ok', true, 'accepted', true);
end $$;
revoke all on function public.respond_invitation_offer(uuid, boolean) from public, anon;
grant execute on function public.respond_invitation_offer(uuid, boolean) to authenticated;

create function public.cancel_invitation_offer(p_offer uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare o public.invitation_team_offers; v_team text; v_who text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into o from public.invitation_team_offers where id = p_offer for update;
  if not found or not (o.created_by = auth.uid() or private.user_is_admin(o.org_id, auth.uid())) then
    raise exception 'Forbidden';
  end if;
  if o.status <> 'pending' then return false; end if;
  update public.invitation_team_offers set status = 'cancelled' where id = o.id;
  select name into v_team from public.teams where id = o.team_id and org_id = o.org_id;
  v_who := coalesce(private.person_label(o.org_id, auth.uid()), 'Administración');
  perform private.notify_invitation(o.org_id, o.user_id, 'invitation_cancelled', v_who, v_team);
  return true;
end $$;
revoke all on function public.cancel_invitation_offer(uuid) from public, anon;
grant execute on function public.cancel_invitation_offer(uuid) to authenticated;

create function public.my_invitation_offers()
returns table(id uuid, team_id uuid, team text, level text, expires_at timestamptz, invited_by text)
language sql stable security definer set search_path = '' as $$
  select o.id, o.team_id, t.name, o.level, o.expires_at, private.person_label(o.org_id, o.created_by)
    from public.invitation_team_offers o
    join public.teams t on t.id = o.team_id and t.org_id = o.org_id
   where o.user_id = auth.uid() and o.status = 'pending' and o.expires_at > now()
   order by o.expires_at, t.name
$$;
revoke all on function public.my_invitation_offers() from public, anon;
grant execute on function public.my_invitation_offers() to authenticated;
