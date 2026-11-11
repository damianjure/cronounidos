-- V2 etapa 4: el aviso de cruce ignora reuniones canceladas o terminadas.
-- Decisión: sí cuenta reuniones en borrador (el aviso sirve para armar el
-- equipo antes de publicar); solo trae el nombre del otro equipo.
create or replace function public.team_cross_assignments(p_team uuid, p_dates date[] default null)
returns table (person_id uuid, date date, other_team text)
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
  select distinct tm.person_id, private.meeting_day(a.meeting_id), ot.name
  from public.team_memberships tm
  join public.assignments a on a.org_id = tm.org_id and a.person_id = tm.person_id
    and a.replaced_by_id is null and a.status <> 'unavailable'
  join public.meetings m on m.id = a.meeting_id and m.org_id = a.org_id
    and m.status in ('draft', 'published')
  left join public.meeting_required_positions pos on pos.id = a.position_id
  left join public.meeting_blocks b on b.id = a.block_id
  join public.teams ot on ot.id = coalesce(pos.team_id, b.team_id) and ot.org_id = tm.org_id
  where tm.org_id = t.org_id and tm.team_id = t.id and ot.id <> t.id
    and private.meeting_day(a.meeting_id) >= current_date
    and (p_dates is null or private.meeting_day(a.meeting_id) = any (p_dates))
  order by 2, 1;
end
$$;
