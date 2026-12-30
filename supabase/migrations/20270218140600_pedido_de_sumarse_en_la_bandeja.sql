-- «Sumarse a un equipo» (owner, 29/12/2026, ficha 7 of the walk by roles):
--  * join_requests_to_answer (new): the requests this person has to answer, with
--    the note, for Bandeja › Responder. The Responsable of the team; if the team
--    has none, or the only one is who asked, whoever may answer it instead (Admin
--    and, for a team Programa runs, its Responsable when another Responsable
--    asked). Never the person's own.
--    It opens nothing new: every row could already be read and answered by the
--    same person through list_team_join_requests and resolve_team_request.
--  * resolve_team_request: the person who asked is told yes or no, and by whom.
--  * submit_my_team_requests: a «no» can be asked again at once.
--  * my_team_invitation: which teams said no and who answers the pending ones.
--  * Both of these read the person's invitation. Its deadline is the time to
--    accept it, so it no longer applies to who accepted and is still an approved
--    member: without this, 30 days later «Tus equipos» and the way to ask again
--    disappeared. Members are therefore read by the person they are linked to
--    now, not by the one in that old invitation.
--
-- Rollback: drop join_requests_to_answer and put back the definitions that were
--   live before this file: take them with pg_get_functiondef from a database
--   without it, since later migrations patched the older full texts.

create or replace function public.join_requests_to_answer(p_org uuid)
returns table (id uuid, "personName" text, "teamId" uuid, "teamName" text, "askedBy" text, note text)
language sql stable security definer set search_path = '' as $$
  select r.id, private.person_name(r.org_id, r.person_id), t.id, t.name,
         case when r.requested_by is not null then private.person_label(r.org_id, r.requested_by) end,
         r.note
    from public.team_join_requests r
    join public.teams t on t.org_id = r.org_id and t.id = r.team_id and t.active
   where r.org_id = p_org and r.status = 'pending'
     and private.is_member(r.org_id)
     and r.user_id is distinct from auth.uid()
     and r.requested_by is distinct from auth.uid()
     and (private.leads_team(r.org_id, r.team_id)
          or (not exists (select 1 from private.team_responsibles(r.org_id, r.team_id, coalesce(r.requested_by, r.user_id)))
              and (private.can(r.org_id, 'administer')
                   or (r.requested_by is not null and private.can_read_request_note(r.org_id, r.team_id)))))
   order by r.requested_at, r.id
$$;
revoke all on function public.join_requests_to_answer(uuid) from public, anon;
grant execute on function public.join_requests_to_answer(uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.resolve_team_request(p_request uuid, p_approve boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.team_join_requests; mem public.member_status;
begin
  select * into r from public.team_join_requests where id = p_request for update;
  if not found then raise exception 'Not allowed' using errcode = '42501'; end if;
  if r.requested_by is not null and r.requested_by = auth.uid() then raise exception 'Not allowed' using errcode = '42501'; end if;
  if not (private.can(r.org_id, 'administer')
          or private.leads_team(r.org_id, r.team_id)
          or (r.requested_by is not null and private.can_read_request_note(r.org_id, r.team_id))) then
    raise exception 'Not allowed' using errcode = '42501';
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
    -- An offer nobody answered in time would keep the new one from being made.
    update public.invitation_team_offers set status = 'expired'
     where join_request_id = r.id and status = 'pending' and expires_at < now();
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
  if r.requested_by is not null then
    -- «Pedir para otro equipo»: `teamId` is the team it was asked from.
    perform private.notify_answer(r.org_id, r.requested_by, null, null,
      case when p_approve then 'join_request_accepted' else 'join_request_declined' end::public.assignment_notice_kind,
      jsonb_build_object('team', (select name from public.teams where id = r.team_id),
        'person', private.person_name(r.org_id, r.person_id),
        'teamId', (select tm.team_id from public.team_memberships tm
                     join public.area_roles ar on ar.org_id = tm.org_id and ar.team_id = tm.team_id
                      and ar.user_id = r.requested_by and ar.level = 'responsible'
                    where tm.org_id = r.org_id and tm.person_id = r.person_id order by tm.team_id limit 1)));
  else
    -- The person's own request: who answered, and nothing about why.
    perform private.notify_answer(r.org_id, r.user_id, null, null,
      case when p_approve then 'join_request_accepted' else 'join_request_declined' end::public.assignment_notice_kind,
      jsonb_build_object('mine', true, 'team', (select name from public.teams where id = r.team_id),
        'person', private.person_label(r.org_id, auth.uid())));
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.submit_my_team_requests(p_org uuid, p_teams uuid[], p_note text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    and (r.expires_at is null or r.expires_at > now() or (r.status = 'approved' and private.is_member(r.org_id)))
  order by r.invited_at desc nulls last limit 1;
  if v_person is null then raise exception 'No invitation'; end if;
  -- A member asks as the person their account is linked to today, which Admin
  -- may have corrected after the invitation.
  v_person := coalesce(private.my_person_id(p_org), v_person);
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
          requested_by = null, person_id = excluded.person_id
      where public.team_join_requests.status in ('cancelled', 'rejected');
    get diagnostics v_n = row_count;
    -- A request that is still pending keeps being pending: only its note follows the latest submission.
    update public.team_join_requests set note = v_note
     where org_id = p_org and user_id = auth.uid() and team_id = v_team and status = 'pending';
    v_count := v_count + v_n;
  end loop;
  return v_count;
end $function$;

CREATE OR REPLACE FUNCTION public.my_team_invitation()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.directory_access_requests;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into r from public.directory_access_requests q
   where q.user_id = auth.uid() and q.status in ('pending', 'approved')
     and (q.expires_at is null or q.expires_at > now() or (q.status = 'approved' and private.is_member(q.org_id)))
   order by q.invited_at desc nulls last limit 1;
  if r.id is null then return null; end if;
  if exists(select 1 from public.memberships m where m.org_id = r.org_id and m.user_id = auth.uid() and m.status = 'suspended') then
    return null;
  end if;
  r.person_id := coalesce(private.my_person_id(r.org_id), r.person_id);
  return jsonb_build_object(
    'orgId', r.org_id,
    'offered', coalesce((
      select jsonb_agg(distinct t.id) from public.teams t
      where t.org_id = r.org_id and t.active
        and (t.id = r.team_id or t.id in (
          select (e ->> 'team')::uuid from jsonb_array_elements(coalesce(r.area_levels, '[]'::jsonb)) e
          where e ->> 'team' ~ '^[0-9a-fA-F-]{36}$'))
    ), '[]'::jsonb),
    'member', coalesce((
      select jsonb_agg(m.team_id) from public.team_memberships m
      where m.org_id = r.org_id and m.person_id = r.person_id), '[]'::jsonb),
    'requested', coalesce((
      select jsonb_agg(j.team_id) from public.team_join_requests j
      where j.org_id = r.org_id and j.user_id = auth.uid() and j.status = 'pending'), '[]'::jsonb),
    -- Only the person's own «no»: one somebody else asked is not told as theirs.
    'declined', coalesce((
      select jsonb_agg(j.team_id) from public.team_join_requests j
      where j.org_id = r.org_id and j.user_id = auth.uid() and j.status = 'rejected' and j.requested_by is null
        and not exists (select 1 from public.team_memberships m
                         where m.org_id = j.org_id and m.team_id = j.team_id and m.person_id = r.person_id)), '[]'::jsonb),
    -- Who answers each pending one, by first name; empty means Admin. Names are
    -- only for an approved account.
    'waiting', case when private.is_member(r.org_id) then coalesce((
      select jsonb_object_agg(j.team_id, coalesce((
          select jsonb_agg(w.name order by w.name)
            from (select split_part(private.person_label(j.org_id, tr.user_id), ' ', 1) as name
                    from private.team_responsibles(j.org_id, j.team_id, coalesce(j.requested_by, j.user_id)) tr) w
           where w.name <> ''), '[]'::jsonb))
        from public.team_join_requests j
       where j.org_id = r.org_id and j.user_id = auth.uid() and j.status = 'pending'), '{}'::jsonb) end,
    'teams', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name) order by t.name)
      from public.teams t where t.org_id = r.org_id and t.active), '[]'::jsonb)
  );
end $function$;
