-- Review fix: a child still in draft is read only by planners and Administración;
-- people assigned to it (in_meeting counts draft rows) see it once it is published.
create or replace function private.program_ok(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists(
    select 1 from public.meetings m where m.id = p_meeting and m.parent_meeting_id is not null and private.is_member(m.org_id)
      and (private.can(m.org_id, 'administer') or private.can(m.org_id, 'plan')
        or (m.published_revision_id is not null and (private.in_meeting(m.id)
          or exists(select 1 from public.meeting_blocks b where b.revision_id = m.published_revision_id and b.team_id is not null
                    and private.in_team(m.org_id, b.team_id))))))
$$;
