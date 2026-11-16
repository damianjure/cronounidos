-- CONF-11: /confirmaciones called get_meeting_staffing (the full staffing
-- snapshot: teams, roles, people, positions, history) only to learn whether the
-- caller may staff the meeting. can_staff_meeting answers just that, with the
-- very same condition get_meeting_staffing checks before it builds anything.
create function public.can_staff_meeting(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select (private.can(m.org_id, 'assign') and private.can(m.org_id, 'read_people'))
      or exists(select 1 from public.teams t where t.org_id = m.org_id
        and private.can(m.org_id, 'assign', t.id) and private.can(m.org_id, 'read_people', t.id))
    from public.meetings m where m.id = p_meeting
  ), false)
$$;
revoke all on function public.can_staff_meeting(uuid) from public, anon;
grant execute on function public.can_staff_meeting(uuid) to authenticated;
