-- «En revisión» de una tarea restaurada (E18 T13, PENDIENTES h:134): quien salió del
-- equipo antes de restaurarla queda con `review_pending`. Hasta hoy la única salida
-- era editar la tarea y guardar de nuevo a todas las personas. Esta función resuelve
-- UNA persona: la quita de la tarea, o la cambia por otra persona activa del equipo.
--
-- Quién: el mismo permiso que ya edita las tareas del área (`can_manage_area`) y solo
-- en una reunión abierta, igual que `save_area_task`. No cambia el responsable: si la
-- tarea necesita responsable, sigue necesitándolo (`needs_responsible` no se toca).
-- A quien entra se le avisa como a cualquier asignación de tarea; a quien se quita no
-- (ya no está en el equipo, y `restore_area_task` tampoco le avisó).
create function public.resolve_task_review(p_task uuid, p_person uuid, p_replacement uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare t public.area_tasks; m public.meetings; mid uuid;
begin
  select meeting_id into mid from public.area_tasks where id = p_task;
  if mid is null or auth.uid() is null then raise exception 'Forbidden'; end if;
  m := private.open_meeting(mid);
  select * into t from public.area_tasks where id = p_task for update;
  if t.id is null or t.status <> 'active' or not private.can_manage_area(t.org_id, t.team_id) then
    raise exception 'Forbidden';
  end if;
  if not exists (select 1 from public.area_task_assignees a
                  where a.task_id = t.id and a.person_id = p_person and a.review_pending) then
    raise exception 'Invalid task';
  end if;
  if p_replacement is not null then
    if p_replacement = p_person
       or exists (select 1 from public.area_task_assignees a where a.task_id = t.id and a.person_id = p_replacement)
       or not exists (select 1 from public.team_memberships tm join public.people pe on pe.id = tm.person_id and pe.org_id = tm.org_id
                       where tm.org_id = t.org_id and tm.team_id = t.team_id and tm.person_id = p_replacement and pe.active) then
      raise exception 'Invalid task';
    end if;
    insert into public.area_task_assignees(task_id, org_id, person_id, is_responsible)
    values (t.id, t.org_id, p_replacement, false);
    perform private.notify_task(t.org_id, m.id, t.team_id, t.title, p_replacement, 'task_assigned');
  end if;
  delete from public.area_task_assignees where task_id = t.id and person_id = p_person;
  perform private.recompute_area_state(t.org_id, t.meeting_id, t.team_id, false);
end $$;
revoke all on function public.resolve_task_review(uuid, uuid, uuid) from public, anon;
grant execute on function public.resolve_task_review(uuid, uuid, uuid) to authenticated;
