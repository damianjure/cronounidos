-- A request or a rehearsal invitation needs somebody who can receive it. Until
-- now both were stored and the screen said «Pedido enviado» even when nobody of
-- the team had an account, so no notice was ever created.
--
-- Counts the approved accounts of each active team: everyone linked to it
-- (`accounts`), who receives and answers its requests (`answerers`, the same
-- people create_request notifies) and who answers its rehearsal invitations
-- (`responsibles`, the same rule as private.is_responsible_of).
create or replace function private.team_accounts(p_org uuid, p_team uuid default null)
returns table(team_id uuid, accounts bigint, answerers bigint, responsibles bigint)
language sql stable security definer set search_path = '' as $$
  with approved as (
    select m.user_id, p.person_id, p.org_id
      from public.memberships m join public.profiles p on p.user_id = m.user_id
     where m.org_id = p_org and m.status = 'approved' and p.approved_at is not null
  ), linked as (
    select a.team_id, a.user_id, a.level
      from public.area_roles a join approved ap on ap.user_id = a.user_id
     where a.org_id = p_org
    union all
    select tm.team_id, ap.user_id, null
      from public.team_memberships tm join approved ap on ap.person_id = tm.person_id and ap.org_id = tm.org_id
     where tm.org_id = p_org
  )
  select t.id, count(distinct l.user_id),
         count(distinct l.user_id) filter (where l.level in ('responsible', 'collaborator')),
         count(distinct l.user_id) filter (where l.level = 'responsible')
    from public.teams t left join linked l on l.team_id = t.id
   where t.org_id = p_org and t.active and (p_team is null or t.id = p_team)
   group by t.id
$$;
revoke all on function private.team_accounts(uuid, uuid) from public, anon, authenticated;

-- What the forms need to mark a team: yes or no, never how many nor who. Same
-- callers as pastor_recipients: whoever may send a request, which includes
-- everyone who may invite a team to a rehearsal.
create or replace function public.team_reach(p_org uuid)
returns table(team_id uuid, has_account boolean, answers_requests boolean, answers_invitations boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(private.is_member(p_org) and (private.can(p_org, 'administer') or private.is_production(p_org) or private.is_pastor(p_org, auth.uid())
      or exists(select 1 from public.area_roles a where a.org_id = p_org and a.user_id = auth.uid() and a.level = 'responsible')), false) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return query select c.team_id, c.accounts > 0, c.answerers > 0, c.responsibles > 0 from private.team_accounts(p_org) c;
end $$;
revoke all on function public.team_reach(uuid) from public, anon;
grant execute on function public.team_reach(uuid) to authenticated;

-- Same body as before plus the check; grants stay as they were.
CREATE OR REPLACE FUNCTION public.create_request(p_meeting uuid, p_to_team uuid, p_to_user uuid, p_body text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; kind text; steam uuid; rid uuid; r public.meeting_requests; rcpt uuid[];
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting);
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if private.can(m.org_id, 'administer') or private.is_production(m.org_id) then kind := 'production';
  elsif private.is_pastor(m.org_id, auth.uid()) then kind := 'pastor';
  else
    select a.team_id into steam from public.area_roles a where a.org_id = m.org_id and a.user_id = auth.uid() and a.level = 'responsible' order by a.team_id limit 1;
    if steam is null then raise exception 'Forbidden' using errcode = '42501'; end if;
    kind := 'area';
  end if;
  if m.status in ('finished','cancelled') then raise exception 'Closed meeting' using errcode = 'CU002'; end if;
  if (p_to_team is null) = (p_to_user is null) then raise exception 'Invalid recipient' using errcode = 'CU220'; end if;
  if p_to_team is not null and not exists(select 1 from public.teams where id = p_to_team and org_id = m.org_id and active) then raise exception 'Invalid recipient' using errcode = 'CU220'; end if;
  if p_to_user is not null and (p_to_user = auth.uid() or not private.is_pastor(m.org_id, p_to_user)) then raise exception 'Invalid recipient' using errcode = 'CU220'; end if;
  if length(btrim(coalesce(p_body, ''))) not between 1 and 1000 then raise exception 'Invalid text'; end if;
  -- Whoever gets the notice below: with nobody there, the request reached no one.
  if p_to_team is not null and not exists(select 1 from private.team_accounts(m.org_id, p_to_team) c where c.answerers > 0) then
    raise exception 'Team has nobody to answer' using errcode = 'CU540';
  end if;
  insert into public.meeting_requests(org_id, meeting_id, sender_user, sender_kind, sender_team, to_team, to_user, body)
  values (m.org_id, m.id, auth.uid(), kind, steam, p_to_team, p_to_user, btrim(p_body)) returning * into r;
  rcpt := case when p_to_user is not null then array[p_to_user]
    else coalesce((select array_agg(a.user_id) from public.area_roles a join public.memberships ms on ms.org_id = a.org_id and ms.user_id = a.user_id and ms.status = 'approved'
      where a.org_id = m.org_id and a.team_id = p_to_team and a.level in ('responsible','collaborator')), array[]::uuid[]) end;
  perform private.request_notice(r, 'request_received', rcpt, private.person_label(m.org_id, auth.uid()));
  return r.id;
end $function$;

CREATE OR REPLACE FUNCTION public.invite_team_to_rehearsal(p_meeting uuid, p_team uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; inv public.rehearsal_invitations; result uuid;
begin
  if auth.uid() is null or not private.rehearsal_owner_manager(p_meeting) then raise exception 'Forbidden' using errcode = '42501'; end if;
  select * into m from public.meetings where id = p_meeting for update;
  if m.status in ('finished', 'cancelled') then raise exception 'Meeting closed' using errcode = 'CU002'; end if;
  if p_team = m.owner_team_id or not exists(select 1 from public.teams t where t.id = p_team and t.org_id = m.org_id and t.active) then raise exception 'Invalid team' using errcode = 'CU517'; end if;
  select * into inv from public.rehearsal_invitations where meeting_id = p_meeting and team_id = p_team for update;
  if inv.id is not null and inv.status in ('pending', 'accepted') then raise exception 'Already invited' using errcode = 'CU510'; end if;
  -- Only a Responsable sees and answers the invitation.
  if not exists(select 1 from private.team_accounts(m.org_id, p_team) c where c.responsibles > 0) then
    raise exception 'Team has nobody to answer' using errcode = 'CU540';
  end if;
  if inv.id is null then
    insert into public.rehearsal_invitations(org_id, meeting_id, team_id, invited_by) values (m.org_id, p_meeting, p_team, auth.uid()) returning id into result;
  else
    update public.rehearsal_invitations set status = 'pending', invited_by = auth.uid(), invited_at = now(), responded_by = null, responded_at = null where id = inv.id returning id into result;
  end if;
  return result;
end $function$;
