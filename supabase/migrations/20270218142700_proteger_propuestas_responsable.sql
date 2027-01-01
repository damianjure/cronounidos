-- Pending proposals are subject to the same Admin authority as an appointment.
do $$
declare
  definition text := pg_get_functiondef('public.remove_team_member(uuid, uuid, uuid)'::regprocedure);
  anchor text := $anchor$  -- Programa levels carry planning permissions: whoever cannot take that access$anchor$;
  guarded text := $guard$  if not private.can(p_org, 'administer') and exists (
    select 1 from public.team_responsible_proposals p
    where p.org_id = p_org and p.team_id = p_team and p.user_id = v_user
      and p.status = 'pending'
  ) then
    raise exception 'Responsible' using errcode = 'CU523';
  end if;

  -- Programa levels carry planning permissions: whoever cannot take that access$guard$;
begin
  if strpos(definition, guarded) > 0 then
    return;
  end if;
  if strpos(definition, anchor) = 0 then
    raise exception 'remove_team_member proposal protection did not match the current definition';
  end if;
  execute replace(definition, anchor, guarded);
end $$;

-- Keep the list and the resolver aligned on which invitations may be retried.
create or replace function private.team_person_invitation_can_retry(r public.team_person_requests)
returns boolean language sql stable set search_path = '' as $$
  select r.status = 'accepted' and r.email is not null
    and exists(select 1 from public.teams t
               where t.org_id = r.org_id and t.id = r.team_id and t.active)
    and exists(select 1 from public.team_memberships m
               where m.org_id = r.org_id and m.team_id = r.team_id and m.person_id = r.person_id)
    and not exists(select 1 from public.profiles pr where pr.org_id = r.org_id and pr.person_id = r.person_id)
    and not exists(select 1 from public.directory_access_requests d
                   where d.org_id = r.org_id and d.person_id = r.person_id and d.status <> 'draft'
                     and (d.status in ('pending', 'sending', 'needs_review') or d.attempted_at is null
                          or d.attempted_at >= r.decided_at))
$$;
revoke all on function private.team_person_invitation_can_retry(public.team_person_requests)
  from public, anon, authenticated;

do $$
declare
  definition text := pg_get_functiondef('public.resolve_team_person_request(uuid, boolean, text, boolean)'::regprocedure);
  anchor text := $anchor$  if r.status = 'accepted' and p_accept and r.email is not null
     and exists(select 1 from public.team_memberships m where m.team_id = r.team_id and m.person_id = r.person_id)
     and not exists(select 1 from public.profiles pr where pr.org_id = r.org_id and pr.person_id = r.person_id)
     and not exists(select 1 from public.directory_access_requests d
                     where d.org_id = r.org_id and d.person_id = r.person_id and d.status <> 'draft'
                       and (d.status in ('pending', 'sending', 'needs_review') or d.attempted_at is null
                            or d.attempted_at >= r.decided_at)) then$anchor$;
  guarded text := '  if p_accept and private.team_person_invitation_can_retry(r) then';
begin
  if strpos(definition, guarded) > 0 then
    return;
  end if;
  if strpos(definition, anchor) = 0 then
    raise exception 'resolve_team_person_request invitation retry did not match the current definition';
  end if;
  execute replace(definition, anchor, guarded);
end $$;

drop function if exists public.list_team_person_requests(uuid, uuid);
create or replace function public.list_team_person_requests(p_org uuid, p_team uuid default null)
returns table (id uuid, "teamId" uuid, "teamName" text, "personName" text, note text, status text,
               void boolean, "requestedByName" text, "mine" boolean, "requestedAt" timestamptz,
               "expiresAt" timestamptz, "decisionNote" text, "decidedAt" timestamptz,
               email text, existing boolean, confirmer text, "invitationRetry" boolean)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_member(p_org) then return; end if;
  perform private.settle_team_person_requests(p_org);
  return query
  select q.id, q.team_id, t.name, q.first_name || ' ' || q.last_name, q.note, q.status, q.void,
         coalesce(private.person_label(q.org_id, q.requested_by), 'Coordinación'), q.requested_by = auth.uid(),
         q.requested_at, q.expires_at, q.decision_note, q.decided_at,
         q.email, q.person_ref is not null,
         (select string_agg(coalesce(private.person_label(q.org_id, x.user_id), 'Responsable'), ' o ' order by x.user_id)
            from private.team_responsibles(q.org_id, q.team_id, null) x),
         q.requested_by <> auth.uid() and private.team_person_invitation_can_retry(q)
    from public.team_person_requests q
    join public.teams t on t.org_id = q.org_id and t.id = q.team_id
   where q.org_id = p_org and (p_team is null or q.team_id = p_team)
     and (q.status = 'pending' or q.decided_at > now() - interval '30 days')
     and (q.requested_by = auth.uid() or private.can(q.org_id, 'administer') or private.leads_team(q.org_id, q.team_id))
   order by (q.status = 'pending') desc, q.requested_at desc, q.id;
end $$;
revoke all on function public.list_team_person_requests(uuid, uuid) from public, anon;
grant execute on function public.list_team_person_requests(uuid, uuid) to authenticated;
