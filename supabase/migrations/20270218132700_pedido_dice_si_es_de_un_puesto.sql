-- «Pedir {puesto}»: the list of requests says which ones ask for a post, so the
-- card can lead to choosing who covers it. Same function as 20270218132600 with
-- one more key; whoever could read a request reads the same ones.
--
-- Additive: no row is touched. Reverse: run list_requests() from 20270218132600.

create or replace function public.list_requests() returns jsonb
language sql stable security definer set search_path = '' as $$
  -- The people addressed are the same for every request of a team (of a post: of
  -- that team in that meeting): worked out once for each, not once per request.
  with addressed as materialized (
    select g.org_id, g.to_team, g.to_user, g.post_meeting, array(select a.user_id from private.request_audience(g.sample) a) as people
      from (select distinct on (r.org_id, r.to_team, r.to_user, case when r.about_post then r.meeting_id end)
                   r.org_id, r.to_team, r.to_user, case when r.about_post then r.meeting_id end as post_meeting, r as sample
              from public.meeting_requests r where private.is_member(r.org_id)) g
  ), org as materialized (
    select o.org_id, private.can(o.org_id, 'administer') as admin, private.is_production(o.org_id) as production
      from (select distinct org_id from addressed) o
  ), seen as materialized (
    select r as req, m.title, m.date, o.admin, auth.uid() = any(d.people) as asked,
           d.people <@ array[auth.uid()] as only_me
      from public.meeting_requests r
      join addressed d on d.org_id = r.org_id and d.to_team is not distinct from r.to_team
       and d.to_user is not distinct from r.to_user
       and d.post_meeting is not distinct from case when r.about_post then r.meeting_id end
      join org o on o.org_id = r.org_id
      join public.meetings m on (m.owner_team_id is null or private.rehearsal_ok(m.id)) and m.id = r.meeting_id and m.org_id = r.org_id
     where r.sender_user = auth.uid() or auth.uid() = any(d.people) or o.admin or o.production
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'meetingId', r.meeting_id, 'meetingTitle', s.title, 'date', to_char(s.date, 'YYYY-MM-DD'),
    'body', r.body,
    'state', case when x.outcome = 'pending' then 'pending' else 'answered' end,
    -- Why it is closed; `state` stays for whoever only needs open or closed.
    'outcome', x.outcome,
    -- It asks for a post: the card offers to choose who.
    'aboutPost', r.about_post,
    'answer', case when x.outcome = 'pending' then null when x.written then r.answer
      when x.outcome = 'covered' then 'Puesto cubierto.'
      when x.outcome = 'cancelled' then 'La reunión se canceló.'
      when x.outcome = 'past' then 'La reunión ya pasó.' end,
    'createdAt', r.created_at,
    'answeredAt', case when x.written then r.answered_at end,
    'sender', private.person_label(r.org_id, r.sender_user), 'senderKind', r.sender_kind,
    'to', coalesce((select name from public.teams where id = r.to_team), 'Pastor'),
    'answeredBy', case when x.written then private.person_label(r.org_id, r.answered_by) end,
    'mine', coalesce(r.sender_user = auth.uid(), false),
    -- Nobody else could answer it: a request to the Pastor has no team.
    'alone', r.to_user is not null or s.only_me,
    'canAnswer', coalesce(x.outcome = 'pending' and (s.asked or (r.to_team is not null and not r.about_post and s.admin)), false)
  ) order by r.created_at desc), '[]'::jsonb)
  from seen s
  cross join lateral (select (s.req).*) r
  cross join lateral (select case when r.position_id is null then r.state else private.request_outcome(s.req) end as outcome) o
  -- What somebody wrote is still read once the post is covered.
  cross join lateral (select o.outcome, r.state = 'answered' and o.outcome in ('answered', 'covered') as written) x
$$;

-- Same as 20270218120800; «requestedBy» is now whoever asked for that very post,
-- else the latest open request to the team.
create or replace function public.list_my_open_posts(p_org uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'meetingId', m.id,
    'title', m.title,
    'date', to_char(coalesce(rev.local_date, m.date), 'YYYY-MM-DD'),
    'teamId', t.id,
    'teamName', t.name,
    'positionId', p.id,
    'role', r.name,
    'priority', p.priority,
    'requestedBy', (
      select private.person_label(q.org_id, q.sender_user)
        from public.meeting_requests q
       where q.org_id = m.org_id and q.meeting_id = m.id and q.to_team = t.id
         and (not q.about_post or q.position_id = p.id) and private.request_outcome(q) = 'pending'
       order by q.about_post desc, q.created_at desc limit 1)
  ) order by coalesce(rev.local_date, m.date), m.id, r.name, p.quantity_index), '[]'::jsonb)
  from public.meeting_required_positions p
  join public.meetings m on m.id = p.meeting_id and m.org_id = p.org_id
  join public.teams t on t.id = p.team_id and t.org_id = p.org_id
  join public.roles r on r.id = p.role_id and r.org_id = p.org_id
  left join public.meeting_revisions rev on rev.id = m.draft_revision_id
  where p.org_id = p_org
    and private.is_member(p_org)
    and m.published_revision_id is null
    and m.status not in ('finished', 'cancelled')
    and t.active
    and p.priority <> 'optional'
    and not exists (select 1 from public.assignments a where a.position_id = p.id and a.replaced_by_id is null)
    and private.user_in_team(auth.uid(), p_org, t.id)
    and private.can_assign_in_team(p_org, t.id)
    and private.can(p_org, 'read_people', t.id)
$$;

-- The post stopped being empty: whoever asked is told, and the notice that asked
-- for it is read. Only a message: the state of the request does not depend on it,
-- and a failure never stops the assignment.
create or replace function private.notify_request_covered() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.meeting_requests;
begin
  -- It was covered already: the same person answering, or a replacement.
  if tg_op = 'UPDATE' and old.replaced_by_id is null and old.status <> 'unavailable' then return null; end if;
  if tg_op = 'INSERT' and exists(select 1 from public.assignments a
      where a.replaced_by_id = new.id and a.status <> 'unavailable') then return null; end if;
  begin
    for r in select q.* from public.meeting_requests q where q.position_id = new.position_id loop
      update public.assignment_notifications set read_at = now()
       where meeting_id = r.meeting_id and kind = 'request_received' and read_at is null
         and payload_json ->> 'requestId' = r.id::text;
      continue when private.request_answer_stands(r)
        or not exists(select 1 from public.memberships ms where ms.org_id = r.org_id and ms.user_id = r.sender_user and ms.status = 'approved')
        or not private.rehearsal_ok_as(r.sender_user, r.meeting_id);
      select 'Puesto cubierto: ' || ro.name || ' en ' || t.name || '.' into r.answer
        from public.meeting_required_positions p
        join public.roles ro on ro.id = p.role_id join public.teams t on t.id = p.team_id
       where p.id = r.position_id;
      perform private.request_notice(r, 'request_answered', array[r.sender_user], private.person_label(r.org_id, auth.uid()));
    end loop;
  exception when others then raise warning 'notify_request_covered: %', sqlerrm;
  end;
  return null;
end $$;

revoke all on function public.list_requests() from public, anon;
grant execute on function public.list_requests() to authenticated;
