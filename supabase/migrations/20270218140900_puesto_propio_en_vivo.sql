-- «No puedo seguir» in the middle of a meeting (spec 9, 29/12/2026).
-- request_live_replacement already lets a person open a request on their OWN
-- post of a running meeting (20261124150000) and is not touched. What was
-- missing: reading the own posts with who is told, showing the request to who
-- has to choose the replacement, and closing the undo once somebody accepted.
-- Permissions:
--  * my_live_posts: only the caller's own posts, in one running meeting they may
--    see. It says the names of who will be told (the team's Responsables, or who
--    covers the team when it has none) and nothing else about them.
--  * live_replacements_to_choose: open requests of running meetings, only for
--    who is told AND may staff that team.
--  * return_live_replacement NARROWS: once a replacement accepted, only who
--    staffs the team gives the post back. Before, the original person could take
--    it from who had accepted (E18).
-- Additive. Reverse: create return_live_replacement again as in 20261124150000
-- with the error codes of its last version, and drop the two new functions.

create or replace function public.my_live_posts(p_meeting uuid)
returns table(assignment_id uuid, team_id uuid, team_name text, role_name text,
  request_id uuid, told text[], has_lead boolean, only_me boolean)
language sql stable security definer set search_path = '' as $$
  select a.id, t.id, t.name, r.name, rq.id,
    coalesce((select array_agg(coalesce(nullif(p.display_name, ''), 'Cuenta') order by p.display_name)
      from private.team_managers(a.org_id, a.team_id) u(id)
      join public.memberships ms on ms.org_id = a.org_id and ms.user_id = u.id and ms.status = 'approved'
      join public.profiles p on p.user_id = u.id
      where u.id <> auth.uid()), '{}'),
    exists(select 1 from public.area_roles ar
      where ar.org_id = a.org_id and ar.team_id = a.team_id and ar.level = 'responsible'),
    exists(select 1 from private.team_managers(a.org_id, a.team_id) u(id) where u.id = auth.uid())
      and not exists(select 1 from private.team_managers(a.org_id, a.team_id) u(id)
        join public.memberships ms on ms.org_id = a.org_id and ms.user_id = u.id and ms.status = 'approved'
        where u.id <> auth.uid())
  from public.assignments a
  join public.meetings m on m.id = a.meeting_id and m.status not in ('finished', 'cancelled')
  join public.meeting_live_state s on s.meeting_id = m.id and s.status = 'running'
  join public.teams t on t.id = a.team_id
  join public.roles r on r.id = a.role_id
  left join public.live_replacements rq on rq.assignment_id = a.id
    and rq.status in ('needed', 'proposed') and rq.requested_by = auth.uid()
  where a.meeting_id = p_meeting
    and private.rehearsal_ok(p_meeting)
    and private.my_person(a.org_id, a.person_id)
    and a.position_id is not null and a.replaced_by_id is null
    and (a.status <> 'unavailable' or rq.id is not null)
  order by t.name, r.name, a.id
$$;
revoke all on function public.my_live_posts(uuid) from public, anon;
grant execute on function public.my_live_posts(uuid) to authenticated;

create or replace function public.live_replacements_to_choose(p_org uuid)
returns table(id uuid, assignment_id uuid, meeting_id uuid, title text, team_id uuid,
  team_name text, role_name text, person_name text)
language sql stable security definer set search_path = '' as $$
  select rq.id, rq.assignment_id, m.id, m.title, t.id, t.name, r.name,
    private.person_name(rq.org_id, rq.original_person_id)
  from public.live_replacements rq
  join public.meetings m on m.id = rq.meeting_id and m.status not in ('finished', 'cancelled')
  join public.meeting_live_state s on s.meeting_id = m.id and s.status = 'running'
  join public.assignments a on a.id = rq.assignment_id and a.replaced_by_id is null and a.status = 'unavailable'
  join public.teams t on t.id = rq.team_id
  join public.roles r on r.id = a.role_id
  where rq.org_id = p_org and rq.status = 'needed'
    and private.is_member(p_org)
    and private.rehearsal_ok(m.id)
    and private.can_staff_team(rq.org_id, rq.team_id)
    and exists(select 1 from private.team_managers(rq.org_id, rq.team_id) u(id) where u.id = auth.uid())
  order by rq.requested_at, rq.id
$$;
revoke all on function public.live_replacements_to_choose(uuid) from public, anon;
grant execute on function public.live_replacements_to_choose(uuid) to authenticated;

create or replace function public.return_live_replacement(p_request uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare rq public.live_replacements; cur public.assignments;
begin
  if auth.uid() is null then raise exception 'Forbidden' using errcode = '42501'; end if;
  rq := private.open_live_replacement(p_request);
  if not (private.my_person(rq.org_id, rq.original_person_id) or private.can_staff_team(rq.org_id, rq.team_id)) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  if rq.status in ('needed', 'proposed') then
    -- Nobody answered yet: only the need is cancelled and the prior answer returns.
    update public.assignments set status = rq.prior_status, responded_at = rq.prior_responded_at
      where id = rq.assignment_id and replaced_by_id is null;
    if not found then raise exception 'Replacement changed' using errcode = 'CU104'; end if;
    update public.meetings set version = version + 1 where id = rq.meeting_id;
    -- Nothing left to solve: its notices stop asking for it.
    update public.assignment_notifications set read_at = clock_timestamp()
      where assignment_id = rq.assignment_id and meeting_id = rq.meeting_id and read_at is null
        and kind in ('live_replacement_needed', 'live_replacement_proposed');
  elsif rq.status = 'accepted' then
    -- Somebody took the post: only who staffs the team gives it back.
    if not private.can_staff_team(rq.org_id, rq.team_id) then
      raise exception 'Replacement changed' using errcode = 'CU104';
    end if;
    select * into cur from public.assignments where id = rq.replacement_assignment_id and replaced_by_id is null for update;
    if cur.id is null or exists (select 1 from public.live_replacements o where o.assignment_id = cur.id and o.status in ('needed', 'proposed')) then
      raise exception 'Replacement changed' using errcode = 'CU104';
    end if;
    perform private.apply_live_replacement(rq, rq.replacement_assignment_id, rq.original_person_id, rq.prior_status, rq.prior_responded_at);
  else
    raise exception 'Replacement changed' using errcode = 'CU104';
  end if;
  update public.live_replacements set status = 'returned', decided_at = clock_timestamp() where id = rq.id;
end $$;
