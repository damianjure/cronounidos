-- E12 T6: la confirmación de publicar explica por qué «No se avisará a nadie» y
-- si la reunión aparece en la agenda pública. Se suman dos campos a la lectura
-- pública de la etapa 7; la puerta (`plan` o `administer`) y
-- `meeting_summary_core` no cambian, y `recipients` se calcula igual.
--   * assignedWithoutAccount: personas con un puesto vigente en la reunión y sin
--     cuenta aprobada (no reciben aviso), una vez cada una.
--   * onPublicAgenda: la reunión sale en la agenda pública (no es de un equipo
--     ni una reunión hija), la misma regla que public_agenda.
-- Aditiva: solo agrega claves al JSON; un cliente que no las conoce las ignora.
create or replace function public.meeting_summary(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  base jsonb;
  m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or auth.uid() is null or not private.is_member(m.org_id)
    or not (private.can(m.org_id, 'plan') or private.can(m.org_id, 'administer')) then
    raise exception 'Forbidden';
  end if;
  base := public.meeting_summary_core(p_meeting);
  return base || jsonb_build_object(
    'recipients', (
      select count(distinct a.person_id)
      from public.assignments a
      join public.profiles pr on pr.person_id = a.person_id and pr.org_id = a.org_id
      join public.memberships ms on ms.user_id = pr.user_id and ms.org_id = pr.org_id and ms.status = 'approved'
      where a.meeting_id = m.id and a.replaced_by_id is null and a.status <> 'unavailable'),
    'assignedWithoutAccount', (
      select count(distinct a.person_id)
      from public.assignments a
      where a.meeting_id = m.id and a.replaced_by_id is null and a.status <> 'unavailable'
        and not exists (
          select 1 from public.profiles pr
          join public.memberships ms on ms.user_id = pr.user_id and ms.org_id = pr.org_id and ms.status = 'approved'
          where pr.person_id = a.person_id and pr.org_id = a.org_id)),
    'onPublicAgenda', (m.owner_team_id is null and m.parent_meeting_id is null));
end
$$;
