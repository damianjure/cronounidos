-- V2 etapa 7: resumen de Programa por reunión. Separa «sin asignar» de «por
-- confirmar» y trae hasta tres asuntos que necesitan atención: crítico,
-- requerido y tarea, en ese orden.
create function public.meeting_summary(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  m public.meetings;
  result jsonb;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or auth.uid() is null or not private.is_member(m.org_id)
    or not (private.can(m.org_id, 'plan') or private.can(m.org_id, 'administer')) then
    raise exception 'Forbidden';
  end if;
  with pos as (
    select p.id, p.priority, r.name role_name, t.name team_name,
      case
        when a.id is null then 'unassigned'
        when a.status = 'confirmed' then 'confirmed'
        else 'pending'
      end state
    from public.meeting_required_positions p
    join public.roles r on r.id = p.role_id and r.org_id = p.org_id
    join public.teams t on t.id = p.team_id and t.org_id = p.org_id
    left join lateral (
      select x.id, x.status from public.assignments x
      where x.position_id = p.id and x.replaced_by_id is null and x.status <> 'unavailable'
      limit 1) a on true
    where p.meeting_id = m.id and p.priority <> 'optional'
  ), tsk as (
    select k.id, k.title, k.required, k.done,
      not exists (select 1 from public.area_task_assignees a where a.task_id = k.id and a.is_responsible) unclaimed
    from public.area_tasks k
    where k.meeting_id = m.id and k.status = 'active'
  ), att as (
    select 1 ord, 'critical' kind, role_name || ' · ' || team_name || case state when 'unassigned' then ' · sin asignar' else ' · por confirmar' end label
      from pos where priority = 'critical' and state <> 'confirmed'
    union all
    select 2, 'required', role_name || ' · ' || team_name || case state when 'unassigned' then ' · sin asignar' else ' · por confirmar' end
      from pos where priority = 'required' and state <> 'confirmed'
    union all
    select 3, 'task', title from tsk where required and not done
  )
  select jsonb_build_object(
    'meetingId', m.id, 'title', m.title, 'date', m.date, 'status', m.status,
    'positions', jsonb_build_object(
      'total', (select count(*) from pos),
      'unassigned', (select count(*) from pos where state = 'unassigned'),
      'pending', (select count(*) from pos where state = 'pending'),
      'confirmed', (select count(*) from pos where state = 'confirmed'),
      'criticalUnassigned', (select count(*) from pos where priority = 'critical' and state = 'unassigned')),
    'tasks', jsonb_build_object(
      'total', (select count(*) from tsk),
      'required', (select count(*) from tsk where required),
      'requiredDone', (select count(*) from tsk where required and done),
      'unclaimed', (select count(*) from tsk where unclaimed and not done)),
    'attention', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'label', label) order by ord, label)
      from (select * from att order by ord, label limit 3) x), '[]'::jsonb),
    'live', (select s.status from public.meeting_live_state s where s.meeting_id = m.id))
  into result;
  return result;
end
$$;
revoke all on function public.meeting_summary(uuid) from public, anon, authenticated;
grant execute on function public.meeting_summary(uuid) to authenticated;
