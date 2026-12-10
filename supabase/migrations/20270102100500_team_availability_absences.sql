-- Team availability: the days each person of the team marked «no puedo» (loaded
-- absences) are listed up front, without querying a date first.
-- Same visibility as team_availability(): only who may ask this team's
-- availability (planner, or assigner of the team), and only people who belong to
-- that team. Dates only: the private note is never returned.
create function public.team_absences(p_team uuid)
returns table (person_id uuid, name text, starts_on date, ends_on date)
language plpgsql stable security definer set search_path = '' as $$
declare
  t public.teams;
begin
  select * into t from public.teams where id = p_team;
  if t.id is null or auth.uid() is null
    or not private.can_ask_availability(t.org_id, t.id) then
    raise exception 'Forbidden';
  end if;
  return query
  select pe.id, concat(pe.first_name, ' ', pe.last_name), u.starts_on, u.ends_on
  from public.person_unavailability u
  join public.people pe on pe.id = u.person_id and pe.org_id = u.org_id
  join public.team_memberships tm
    on tm.org_id = u.org_id and tm.team_id = t.id and tm.person_id = u.person_id
  where u.org_id = t.org_id
    and u.ends_on >= current_date
    and u.starts_on <= current_date + 120
  order by pe.first_name, pe.last_name, pe.id, u.starts_on;
end
$$;

revoke all on function public.team_absences(uuid) from public, anon;
grant execute on function public.team_absences(uuid) to authenticated;
