-- A request about the private meeting of a team (owner_team_id) was stored and
-- notified to a team or a Pastor who cannot open that meeting: the notice told
-- its title, date and text, and list_requests and answer_request then hid it.
-- Now only the accounts that may open the meeting count and are notified, the
-- same rule as private.request_user_reads. Additive: no stored data changes.
--
-- To go back: run create_request again from
-- 20270218140200_pedido_necesita_quien_responda.sql, then
-- drop function public.request_reach(uuid, uuid[]); drop function private.request_team_accounts(uuid, uuid);

-- Who gets and answers the requests to a team, before looking at the meeting.
create or replace function private.request_team_accounts(p_org uuid, p_team uuid default null)
returns table(team_id uuid, user_id uuid)
language sql stable security definer set search_path = '' as $$
  select a.team_id, a.user_id
    from public.area_roles a
    join public.memberships ms on ms.org_id = a.org_id and ms.user_id = a.user_id and ms.status = 'approved'
   where a.org_id = p_org and (p_team is null or a.team_id = p_team) and a.level in ('responsible', 'collaborator')
$$;
revoke all on function private.request_team_accounts(uuid, uuid) from public, anon, authenticated;

-- Same body as before plus the filter; grants stay as they were.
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
  rcpt := case when p_to_user is not null then array[p_to_user]
    else array(select a.user_id from private.request_team_accounts(m.org_id, p_to_team) a) end;
  -- The private meeting of a team: only whoever may open it. The sender always
  -- may and is never notified, so being in that team too does not count. With
  -- nobody else in the team there is nobody to filter: it stays as it was.
  rcpt := array_remove(rcpt, auth.uid());
  if m.owner_team_id is not null and cardinality(rcpt) > 0 then
    rcpt := array(select u from unnest(rcpt) u where private.rehearsal_ok_as(u, m.id));
    if cardinality(rcpt) = 0 then raise exception 'Team has nobody to answer' using errcode = 'CU540'; end if;
  end if;
  insert into public.meeting_requests(org_id, meeting_id, sender_user, sender_kind, sender_team, to_team, to_user, body)
  values (m.org_id, m.id, auth.uid(), kind, steam, p_to_team, p_to_user, btrim(p_body)) returning * into r;
  perform private.request_notice(r, 'request_received', rcpt, private.person_label(m.org_id, auth.uid()));
  return r.id;
end $function$;

-- For the «Nuevo pedido» form: among the private meetings given, the pairs of
-- meeting and team (or Pastor) that create_request would refuse because nobody
-- there may open the meeting. A team without any account is told by team_reach.
-- Only to who may send a request, and only about meetings they may open.
create or replace function public.request_reach(p_org uuid, p_meetings uuid[]) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(private.is_member(p_org) and (private.can(p_org, 'administer') or private.is_production(p_org) or private.is_pastor(p_org, auth.uid())
      or exists(select 1 from public.area_roles a where a.org_id = p_org and a.user_id = auth.uid() and a.level = 'responsible')), false)
     or cardinality(p_meetings) > 100 then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return coalesce((
    with private_meetings as materialized (
      select m.id from public.meetings m
       where m.org_id = p_org and m.id = any(p_meetings) and m.owner_team_id is not null and private.rehearsal_ok(m.id)
    ), dest as materialized (
      select a.team_id, null::uuid as pastor, a.user_id
        from private.request_team_accounts(p_org) a join public.teams t on t.id = a.team_id and t.active
       where a.user_id <> auth.uid()
      union all
      select null, s.user_id, s.user_id from public.pastor_access s
       where s.org_id = p_org and s.user_id <> auth.uid() and private.is_pastor(p_org, s.user_id)
    ), opens as materialized (
      -- Once per account and meeting, however many teams the account has.
      select m.id, u.user_id, private.rehearsal_ok_as(u.user_id, m.id) as ok
        from private_meetings m cross join (select distinct d.user_id from dest d) u
    )
    select jsonb_agg(jsonb_build_object('meetingId', g.id, 'teamId', g.team_id, 'userId', g.pastor))
      from (select o.id, d.team_id, d.pastor from dest d join opens o on o.user_id = d.user_id
             group by o.id, d.team_id, d.pastor having not bool_or(o.ok)) g), '[]'::jsonb);
end $$;
revoke all on function public.request_reach(uuid, uuid[]) from public, anon;
grant execute on function public.request_reach(uuid, uuid[]) to authenticated;
