-- H51 (revisión por roles, docs/pruebas/RUTA-REVISION-POR-ROLES.md, Grupo A):
-- la persona asignada a una tarea (assignee simple, is_responsible = false)
-- ve la tarea en Inicio, la campana y Mi servicio, pero no podía marcarla
-- lista: el botón «Marcar lista» y set_area_task_done solo se lo daban a la
-- persona responsable de la tarea o al responsable del equipo. Quien ejecuta
-- la tarea cierra su propia tarea. Producción sigueype cerrando solo tareas
-- sin responsable con cuenta (regla E18 sin cambios).
--
-- Reversa: recrear las dos funciones como estaban (20261124200000 +
-- 20261203140000) sin el exists del asignado simple.

create or replace function public.set_area_task_done(p_task uuid, p_done boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.area_tasks; m public.meetings; mid uuid; resp uuid; resp_has_account boolean; by_prod boolean := false;
begin
  select meeting_id into mid from public.area_tasks where id = p_task;
  if mid is null or p_done is null then raise exception 'Forbidden'; end if;
  m := private.open_meeting(mid);
  select * into t from public.area_tasks where id = p_task for update;
  if t.id is null or t.status <> 'active' then raise exception 'Forbidden'; end if;
  select person_id into resp from public.area_task_assignees where task_id = t.id and is_responsible;
  resp_has_account := resp is not null and exists(
    select 1 from public.profiles pr join public.memberships ms on ms.user_id = pr.user_id and ms.org_id = pr.org_id
    where pr.person_id = resp and pr.org_id = t.org_id and ms.status = 'approved');
  if private.can_manage_area(t.org_id, t.team_id)
    or exists(select 1 from public.area_task_assignees a where a.task_id = t.id and a.person_id = private.my_person_id(t.org_id))
  then
    by_prod := false;
  elsif private.is_production(t.org_id) and resp is not null and not resp_has_account then
    by_prod := true;
  else
    raise exception 'Forbidden';
  end if;
  update public.area_tasks set done = p_done, done_at = case when p_done then now() end,
    done_by = case when p_done then auth.uid() end, done_by_production = p_done and by_prod, updated_at = now()
  where id = t.id;
  perform private.recompute_area_state(t.org_id, t.meeting_id, t.team_id, false);
end $$;

create or replace function public.list_area_prep(p_meeting uuid, p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; me uuid; manage boolean; prod boolean; st text; today date;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.can_see_area(m.org_id, m.id, p_team) then raise exception 'Forbidden'; end if;
  me := private.my_person_id(m.org_id);
  manage := private.can_manage_area(m.org_id, p_team);
  prod := private.is_production(m.org_id);
  today := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  select state into st from public.meeting_area_state where meeting_id = m.id and team_id = p_team;
  return jsonb_build_object(
    'meetingId', m.id, 'teamId', p_team, 'state', coalesce(st, 'pending'), 'canManage', manage,
    'canCancel', private.can_manage_faculties(m.org_id, p_team),
    'tasks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'title', t.title, 'note', t.note, 'required', t.required, 'done', t.done,
        'doneAt', t.done_at, 'doneByProduction', t.done_by_production,
        'dueDate', t.due_date, 'overdue', t.due_date is not null and t.due_date < today and not t.done,
        'needsResponsible', t.needs_responsible,
        'offer', (select jsonb_build_object('id', h.id, 'personName', private.person_name(t.org_id, h.to_person),
            'mine', h.to_person = me, 'canCancel', private.can_manage_faculties(t.org_id, t.team_id))
          from public.area_task_handoffs h where h.task_id = t.id and h.status = 'pending'),
        'canClose', manage or exists(select 1 from public.area_task_assignees a where a.task_id = t.id and a.person_id = me)
          or (prod and not exists(
            select 1 from public.area_task_assignees a
            join public.profiles pr on pr.person_id = a.person_id and pr.org_id = t.org_id
            join public.memberships ms on ms.user_id = pr.user_id and ms.org_id = pr.org_id and ms.status = 'approved'
            where a.task_id = t.id and a.is_responsible)),
        'canSayCantDo', exists(select 1 from public.area_task_assignees a where a.task_id = t.id and a.is_responsible and a.person_id = me),
        'assignees', coalesce((
          select jsonb_agg(jsonb_build_object('personId', a.person_id, 'name', p.first_name || ' ' || p.last_name,
            'responsible', a.is_responsible, 'reviewPending', a.review_pending, 'hasAccount', exists(select 1 from public.profiles pr where pr.person_id = a.person_id and pr.org_id = t.org_id))
            order by a.is_responsible desc, p.first_name)
          from public.area_task_assignees a join public.people p on p.id = a.person_id where a.task_id = t.id), '[]'::jsonb))
        order by t.required desc, t.created_at)
      from public.area_tasks t where t.meeting_id = m.id and t.team_id = p_team and t.status = 'active'), '[]'::jsonb),
    'proposals', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'note', t.note, 'required', t.required,
        'mine', t.proposed_by = auth.uid(), 'canDecide', manage) order by t.created_at)
      from public.area_tasks t where t.meeting_id = m.id and t.team_id = p_team and t.status = 'proposed'
        and (manage or prod or t.proposed_by = auth.uid())), '[]'::jsonb),
    'cancelled', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'reason', t.cancel_reason, 'cancelledAt', t.cancelled_at)
        order by t.cancelled_at)
      from public.area_tasks t where t.meeting_id = m.id and t.team_id = p_team and t.status = 'cancelled'
        and (manage or prod or private.can_manage_faculties(m.org_id, p_team))), '[]'::jsonb),
    'deleted', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'reason', t.delete_reason, 'deletedAt', t.deleted_at)
        order by t.deleted_at)
      from public.area_tasks t where t.meeting_id = m.id and t.team_id = p_team and t.status = 'deleted'
        and private.can(m.org_id, 'administer')), '[]'::jsonb));
end $$;

-- Misma superficie de acceso que ya tenían: re-ejecutar los grants que copian
-- 20261030100100 / 20261124200000.
revoke all on function public.set_area_task_done(uuid, boolean) from public, anon;
revoke all on function public.list_area_prep(uuid, uuid) from public, anon;
grant execute on function public.set_area_task_done(uuid, boolean) to authenticated;
grant execute on function public.list_area_prep(uuid, uuid) to authenticated;
