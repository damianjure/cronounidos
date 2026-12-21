-- A private rehearsal of a team is not told to someone outside its audience:
-- the function is security definer, so it must ask what the meetings policy asks
-- (same body as before, plus the audience test).
create or replace function public.team_stepped_down(p_org uuid, p_team uuid, p_meeting uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_member(p_org)
    or not (private.is_responsible_of(p_org, p_team) or private.can(p_org, 'plan')) then
    raise exception 'Forbidden';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'personName', concat_ws(' ', pe.first_name, pe.last_name),
      'roleName', ro.name) order by ro.name, pe.last_name, pe.first_name)
    from public.meetings m
    join public.meeting_required_positions p on p.meeting_id = m.id and p.team_id = p_team
      and p.org_id = p_org
    join public.teams tm on tm.id = p.team_id and tm.org_id = p_org
    join public.roles ro on ro.id = p.role_id
    join public.assignments a on a.position_id = p.id and a.meeting_id = m.id and a.org_id = p_org
      and a.status = 'unavailable' and a.replaced_by_id is null
    join public.people pe on pe.id = a.person_id and pe.org_id = p_org
    where m.id = p_meeting and m.org_id = p_org and m.status = 'published'
      and m.published_revision_id is not null
      and private.rehearsal_ok(m.id)
      and not exists (select 1 from public.assignments o
        where o.position_id = p.id and o.replaced_by_id is null and o.status <> 'unavailable')
  ), '[]'::jsonb);
end $$;
revoke all on function public.team_stepped_down(uuid, uuid, uuid) from public, anon;
grant execute on function public.team_stepped_down(uuid, uuid, uuid) to authenticated;
