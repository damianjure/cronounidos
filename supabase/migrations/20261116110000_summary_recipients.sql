-- V2 etapa 7: a cuántas personas se avisa al publicar (ventana de publicación).
-- Personas con un puesto vigente en la reunión y cuenta aprobada, una vez cada una.
-- La lectura anterior pasa a ser interna; la pública la envuelve y suma el conteo.
alter function public.meeting_summary(uuid) rename to meeting_summary_core;
revoke all on function public.meeting_summary_core(uuid) from public, anon, authenticated;

create function public.meeting_summary(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  base jsonb;
  m public.meetings;
begin
  -- La misma puerta y la misma lectura que antes; el conteo se suma encima.
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or auth.uid() is null or not private.is_member(m.org_id)
    or not (private.can(m.org_id, 'plan') or private.can(m.org_id, 'administer')) then
    raise exception 'Forbidden';
  end if;
  base := public.meeting_summary_core(p_meeting);
  return base || jsonb_build_object('recipients', (
    select count(distinct a.person_id)
    from public.assignments a
    join public.profiles pr on pr.person_id = a.person_id and pr.org_id = a.org_id
    join public.memberships ms on ms.user_id = pr.user_id and ms.org_id = pr.org_id and ms.status = 'approved'
    where a.meeting_id = m.id and a.replaced_by_id is null and a.status <> 'unavailable'));
end
$$;

revoke all on function public.meeting_summary(uuid) from public, anon, authenticated;
grant execute on function public.meeting_summary(uuid) to authenticated;
