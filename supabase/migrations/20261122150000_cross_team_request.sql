-- V2 E16 T9: a Responsable asks for one of their people to join ANOTHER team.
--
-- The Responsable does not grant it. The request goes to the destination team's
-- Responsable (Responsable de Programa and Administración when the team has
-- none); the requester can never resolve it. Approving does not give access: it
-- leaves the person an OFFER to accept (two steps), created by whoever approved.
--  * team_join_requests.requested_by: who asked (null = the person's own request).
--  * invitation_team_offers.join_request_id: a third source of an offer.
--  * public.request_team_for_person(org, person, team, note).
--  * list_team_join_requests also lists these to Programa for a team without
--    Responsable; resolve_team_request refuses the requester and, for these
--    requests, accepts the same readers (and creates the offer on approval).
-- Own requests (requested_by null) keep their behavior from 20261122140000.
alter table public.team_join_requests add column requested_by uuid references auth.users(id);
create index team_join_requests_requested_by_idx on public.team_join_requests(requested_by);

alter table public.invitation_team_offers
  add column join_request_id uuid references public.team_join_requests(id) on delete cascade;
alter table public.invitation_team_offers drop constraint invitation_team_offers_check;
alter table public.invitation_team_offers
  add constraint invitation_team_offers_one_source check (num_nonnulls(request_id, link_id, join_request_id) = 1);
create unique index invitation_team_offers_pending_join_request
  on public.invitation_team_offers(join_request_id) where status = 'pending' and join_request_id is not null;
create index invitation_team_offers_join_request_idx on public.invitation_team_offers(join_request_id);

create function public.request_team_for_person(p_org uuid, p_person uuid, p_team uuid, p_note text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_note text := nullif(btrim(p_note), ''); v_id uuid;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if v_note is not null and char_length(v_note) > 500 then raise exception 'Note too long'; end if;
  -- Only a Responsable (or Administración), for a person of a team they lead.
  if not (private.can(p_org, 'administer') or exists(
       select 1 from public.team_memberships m
        where m.org_id = p_org and m.person_id = p_person and private.leads_team(p_org, m.team_id))) then
    raise exception 'Not allowed';
  end if;
  if not exists(select 1 from public.teams t where t.id = p_team and t.org_id = p_org and t.active) then raise exception 'Unknown team'; end if;
  if exists(select 1 from public.team_memberships m where m.team_id = p_team and m.person_id = p_person) then raise exception 'Already in the team'; end if;
  select user_id into v_user from public.profiles where person_id = p_person and org_id = p_org;
  if v_user is null then raise exception 'Person has no account'; end if;
  if v_user = auth.uid() then raise exception 'Not allowed'; end if;
  if exists (select 1 from public.memberships m where m.org_id = p_org and m.user_id = v_user and m.status = 'suspended') then
    raise exception 'Suspended account';
  end if;
  insert into public.team_join_requests(org_id, team_id, person_id, user_id, requested_by, note)
  values (p_org, p_team, p_person, v_user, auth.uid(), v_note)
  on conflict (org_id, user_id, team_id) do update
    set status = 'pending', requested_at = now(), decided_by = null, decided_at = null,
        requested_by = auth.uid(), note = v_note
    where public.team_join_requests.status in ('cancelled', 'rejected')
  returning id into v_id;
  if v_id is null then raise exception 'Request already exists'; end if;
  return v_id;
end $$;
revoke all on function public.request_team_for_person(uuid, uuid, uuid, text) from public, anon;
grant execute on function public.request_team_for_person(uuid, uuid, uuid, text) to authenticated;

create or replace function public.list_team_join_requests(p_org uuid, p_team uuid default null)
returns table (id uuid, "personName" text, "teamName" text)
language sql stable security definer set search_path = '' as $$
  select r.id,
         pg_catalog.concat_ws(' ', p.first_name, p.last_name) as "personName",
         t.name as "teamName"
  from public.team_join_requests r
  join public.people p on p.org_id = r.org_id and p.id = r.person_id
  join public.teams t on t.org_id = r.org_id and t.id = r.team_id
  where r.org_id = p_org and r.status = 'pending'
    and (p_team is null or r.team_id = p_team)
    and (private.can(r.org_id, 'administer')
         or private.leads_team(r.org_id, r.team_id)
         or (r.requested_by is not null and private.can_read_request_note(r.org_id, r.team_id)))
    and r.requested_by is distinct from auth.uid()
  order by r.requested_at, r.id
$$;

create or replace function public.resolve_team_request(p_request uuid, p_approve boolean)
returns void
language plpgsql security definer set search_path = '' as $$
declare r public.team_join_requests; mem public.member_status;
begin
  select * into r from public.team_join_requests where id = p_request for update;
  if not found then raise exception 'Request not found'; end if;
  if r.requested_by is not null and r.requested_by = auth.uid() then raise exception 'Not allowed'; end if;
  if not (private.can(r.org_id, 'administer')
          or private.leads_team(r.org_id, r.team_id)
          or (r.requested_by is not null and private.can_read_request_note(r.org_id, r.team_id))) then
    raise exception 'Not allowed';
  end if;
  if r.status <> 'pending' then raise exception 'Request already decided'; end if;
  if p_approve and r.requested_by is not null then
    -- Asked by a Responsable: approving makes the person an offer to accept.
    if not exists(select 1 from public.teams where id = r.team_id and org_id = r.org_id and active) then
      raise exception 'Unknown team';
    end if;
    if exists (select 1 from public.memberships m where m.org_id = r.org_id and m.user_id = r.user_id and m.status = 'suspended') then
      raise exception 'Suspended account';
    end if;
    insert into public.invitation_team_offers(org_id, join_request_id, person_id, user_id, team_id, level, expires_at, created_by)
    values (r.org_id, r.id, r.person_id, r.user_id, r.team_id, 'collaborator', now() + interval '30 days', auth.uid())
    on conflict do nothing;
  elsif p_approve then
    insert into public.team_memberships(org_id, team_id, person_id)
    values (r.org_id, r.team_id, r.person_id)
    on conflict (team_id, person_id) do nothing;
    select status into mem from public.memberships where org_id = r.org_id and user_id = r.user_id;
    if mem = 'approved'
       and exists(select 1 from public.teams where id = r.team_id and org_id = r.org_id and active)
       and not exists(
         select 1 from public.area_roles where org_id = r.org_id and user_id = r.user_id and team_id = r.team_id) then
      perform private.apply_access_additive(r.org_id, r.user_id, r.person_id, null,
        jsonb_build_array(jsonb_build_object('team', r.team_id, 'level', 'collaborator')), auth.uid());
    end if;
  end if;
  update public.team_join_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         decided_by = auth.uid(), decided_at = now()
   where id = p_request;
end $$;

-- respond_invitation_offer (20261122110000) with one change: the inviter check
-- ignores the person's roster for offers that come from a link or from a
-- Responsable's request, where the roster entry is made on accepting.
create or replace function public.respond_invitation_offer(p_offer uuid, p_accept boolean) returns jsonb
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
  -- A link or a Responsable's request has no roster entry yet (it is made on
  -- accepting), so the person is not part of the «may still give it» check.
  if not private.user_may_invite(o.org_id, o.created_by, null,
       jsonb_build_array(jsonb_build_object('team', o.team_id, 'level', o.level)),
       case when o.request_id is null then null else o.person_id end) then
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

-- submit_my_team_requests (20261122140000) with one change: a person who sends
-- their own request again resets requested_by, so a request a Responsable made
-- and the person withdrew does not come back as the Responsable's.
create or replace function public.submit_my_team_requests(p_org uuid, p_teams uuid[], p_note text default null)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_person uuid;
  v_team uuid;
  v_count integer := 0;
  v_n integer;
  v_note text := nullif(btrim(p_note), '');
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if v_note is not null and char_length(v_note) > 500 then raise exception 'Note too long'; end if;
  select r.person_id into v_person
  from public.directory_access_requests r
  where r.org_id = p_org and r.user_id = auth.uid()
    and r.status in ('pending', 'approved')
    and (r.expires_at is null or r.expires_at > now())
  order by r.invited_at desc nulls last limit 1;
  if v_person is null then raise exception 'No invitation'; end if;
  if exists (select 1 from public.memberships m where m.org_id = p_org and m.user_id = auth.uid() and m.status = 'suspended') then
    raise exception 'Suspended account';
  end if;

  update public.team_join_requests
     set status = 'cancelled', decided_at = now()
   where org_id = p_org and user_id = auth.uid() and status = 'pending'
     and team_id <> all (coalesce(p_teams, '{}'));

  for v_team in select distinct unnest(coalesce(p_teams, '{}')) loop
    if not exists (select 1 from public.teams t where t.id = v_team and t.org_id = p_org and t.active) then
      raise exception 'Unknown team';
    end if;
    if exists (select 1 from public.team_memberships m where m.team_id = v_team and m.person_id = v_person) then
      continue;
    end if;
    insert into public.team_join_requests(org_id, team_id, person_id, user_id, note)
    values (p_org, v_team, v_person, auth.uid(), v_note)
    on conflict (org_id, user_id, team_id) do update
      set status = 'pending', requested_at = now(), decided_by = null, decided_at = null, note = v_note,
          requested_by = null
      where public.team_join_requests.status = 'cancelled';
    get diagnostics v_n = row_count;
    -- A request that is still pending keeps being pending: only its note follows the latest submission.
    update public.team_join_requests set note = v_note
     where org_id = p_org and user_id = auth.uid() and team_id = v_team and status = 'pending';
    v_count := v_count + v_n;
  end loop;
  return v_count;
end $$;
