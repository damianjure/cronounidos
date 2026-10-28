-- U13 · People matrix, available people for an empty position, and the calendar
-- by role. The matrix is for Producción and Admin; everybody else sees in the
-- calendar only the meetings where they take part. Existing assignment rules
-- (cross-assignment detection, justified unavailability) are untouched.

-- A person «takes part» in a meeting through a current assignment, a
-- participant row, or by being the referent of a participating group.
create function private.in_meeting(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.assignments a
      where a.meeting_id = p_meeting and a.replaced_by_id is null and private.my_person(a.org_id, a.person_id))
    or exists(select 1 from public.block_participants x
      where x.meeting_id = p_meeting and (
        (x.person_id is not null and private.my_person(x.org_id, x.person_id))
        or (x.group_id is not null and private.my_person(x.org_id,
            (select g.referent_person_id from public.meeting_groups g where g.id = x.group_id)))))
$$;
revoke all on function private.in_meeting(uuid) from public, anon;
grant execute on function private.in_meeting(uuid) to authenticated;

-- Calendar by role and coverage matrix for Producción/Admin, rewritten in place.
do $migration$
declare definition text; patched text;
begin
  definition = pg_catalog.pg_get_functiondef('public.calendar_overview(uuid,date,date)'::regprocedure);
  patched = replace(definition, 'and (planner or m.published_revision_id is not null)',
    'and (planner or private.is_production(p_org) or (m.published_revision_id is not null and private.in_meeting(m.id)))');
  if patched = definition then raise exception 'Expected calendar filter not found'; end if;
  execute patched;
  definition = pg_catalog.pg_get_functiondef('public.coverage_matrix(uuid,date,date)'::regprocedure);
  patched = replace(definition, 'if not (private.can(p_org,''plan'') or private.can(p_org,''read_agenda''))',
    'if not (private.is_production(p_org) or private.can(p_org,''plan''))');
  if patched = definition then raise exception 'Expected coverage gate not found'; end if;
  execute patched;
end
$migration$;

-- State of every active person for one meeting. Priority: Confirmó > Asignado
-- sin responder > No disponible > Libre (available and in a team that still has
-- an empty position) > No asignado.
create function public.people_matrix(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; day date; result jsonb;
begin
  select * into m from public.meetings where id = p_meeting;
  if not found or not (private.is_production(m.org_id) or private.can(m.org_id, 'plan')) then raise exception 'Forbidden'; end if;
  select coalesce(r.local_date, m.date) into day from public.meeting_revisions r where r.id = coalesce(m.draft_revision_id, m.published_revision_id);
  day = coalesce(day, m.date);
  with mine as (
    select a.person_id, a.status from public.assignments a where a.meeting_id = m.id and a.replaced_by_id is null
    union all
    select x.person_id, x.status from public.block_participants x where x.meeting_id = m.id and x.person_id is not null
  ), empty_teams as (
    select p.team_id from public.meeting_required_positions p where p.meeting_id = m.id
      and not exists(select 1 from public.assignments a where a.position_id = p.id and a.replaced_by_id is null and a.status <> 'unavailable')
  ), calc as (
    select pe.id, concat(pe.first_name, ' ', pe.last_name) name,
      coalesce((select array_agg(distinct t.name order by t.name) from public.team_memberships tm join public.teams t on t.id = tm.team_id where tm.person_id = pe.id and tm.org_id = pe.org_id), '{}') teams,
      case
        when exists(select 1 from mine where mine.person_id = pe.id and mine.status = 'confirmed') then 'confirmed'
        when exists(select 1 from mine where mine.person_id = pe.id and mine.status = 'pending') then 'pending'
        when exists(select 1 from mine where mine.person_id = pe.id and mine.status = 'unavailable')
          or exists(select 1 from public.person_unavailability u where u.org_id = pe.org_id and u.person_id = pe.id and day between u.starts_on and u.ends_on) then 'unavailable'
        when exists(select 1 from public.team_memberships tm join empty_teams e on e.team_id = tm.team_id where tm.person_id = pe.id and tm.org_id = pe.org_id) then 'free'
        else 'unassigned' end state
    from public.people pe where pe.org_id = m.org_id and pe.active
  )
  select coalesce(jsonb_agg(jsonb_build_object('personId', id, 'name', name, 'teams', to_jsonb(teams), 'state', state) order by name, id), '[]'::jsonb) into result from calc;
  return result;
end $$;

-- A30: tap an EMPTY position, get the people of its team who are not marked
-- unavailable. `busy` flags someone already placed elsewhere in the meeting so
-- the planner can still choose them through the existing conflict flow (A08).
create function public.available_people_for_position(p_position uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare pos public.meeting_required_positions; m public.meetings; day date; result jsonb;
begin
  select * into pos from public.meeting_required_positions where id = p_position;
  if not found then raise exception 'Forbidden'; end if;
  select * into m from public.meetings where id = pos.meeting_id;
  if not (private.is_production(m.org_id) or private.can(m.org_id, 'plan')) then raise exception 'Forbidden'; end if;
  if exists(select 1 from public.assignments a where a.position_id = pos.id and a.replaced_by_id is null and a.status <> 'unavailable') then raise exception 'Position taken'; end if;
  select coalesce(r.local_date, m.date) into day from public.meeting_revisions r where r.id = coalesce(m.draft_revision_id, m.published_revision_id);
  day = coalesce(day, m.date);
  select coalesce(jsonb_agg(jsonb_build_object('personId', pe.id, 'name', concat(pe.first_name, ' ', pe.last_name),
      'busy', exists(select 1 from public.assignments a where a.meeting_id = m.id and a.person_id = pe.id and a.replaced_by_id is null and a.status <> 'unavailable'))
      order by pe.first_name, pe.last_name, pe.id), '[]'::jsonb) into result
  from public.team_memberships tm join public.people pe on pe.id = tm.person_id and pe.org_id = tm.org_id
  where tm.org_id = m.org_id and tm.team_id = pos.team_id and pe.active
    and not exists(select 1 from public.person_unavailability u where u.org_id = pe.org_id and u.person_id = pe.id and day between u.starts_on and u.ends_on)
    and not exists(select 1 from public.assignments a where a.meeting_id = m.id and a.person_id = pe.id and a.replaced_by_id is null and a.status = 'unavailable');
  return result;
end $$;
revoke all on function public.people_matrix(uuid), public.available_people_for_position(uuid) from public, anon;
grant execute on function public.people_matrix(uuid), public.available_people_for_position(uuid) to authenticated;
