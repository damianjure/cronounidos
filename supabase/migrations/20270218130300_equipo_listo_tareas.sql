-- «Equipo listo» y las tareas necesarias (decisión del propietario, 25/12/2026):
-- * con una necesaria sin hacer no se puede marcar (hasta acá lo cuidaba solo la app);
-- * si después de la marca se reabre una, o se suma otra, el equipo vuelve solo a
--   «Armando», igual que cuando alguien se baja. Al terminarla se marca de nuevo:
--   por eso también cuenta la que se terminó después de la marca.
-- Las opcionales, las propuestas y las canceladas no cuentan. No escribe ni borra
-- nada guardado: el estado se deriva en cada lectura. Modifica la definición vigente
-- de cada función, así conserva los cambios anteriores (códigos de error) y permisos.
-- Se puede aplicar dos veces; si un texto esperado no está, falla y no cambia nada.
do $do$
declare d text; anchor text; result text := 'and not (select after_mark from dropped) then';
begin
  -- 1. El estado: una necesaria sin hacer, o terminada después de la marca.
  d := pg_get_functiondef('private.team_ready_state(uuid,uuid)'::regprocedure);
  if position('after_mark from tasks' in d) = 0 then
    anchor := '), dropped as (';
    if position(anchor in d) = 0 or position(result in d) = 0 then
      raise exception 'team_ready_state patch did not apply';
    end if;
    d := replace(d, anchor, $a$), tasks as (
    select exists (
      select 1 from public.area_tasks t cross join mark
      where t.meeting_id = p_meeting and t.team_id = p_team
        and t.status = 'active' and t.required
        and (not t.done or t.done_at > mark.marked_at)) as after_mark
  $a$ || anchor);
    execute replace(d, result, $a$and not (select after_mark from dropped)
        and not (select after_mark from tasks) then$a$);
  end if;

  -- 2. La marca: después de «Forbidden», para no contar nada a quien no puede marcar.
  d := pg_get_functiondef('public.mark_team_ready(uuid,uuid)'::regprocedure);
  if position('Pending tasks' in d) = 0 then
    anchor := '  select s.state into before_state';
    if position(anchor in d) = 0 then
      raise exception 'mark_team_ready patch did not apply';
    end if;
    execute replace(d, anchor, $a$  if exists (select 1 from public.area_tasks a
    where a.meeting_id = m.id and a.team_id = p_team
      and a.status = 'active' and a.required and not a.done) then
    raise exception 'Pending tasks' using errcode = 'CU528';
  end if;
$a$ || anchor);
  end if;

  -- 3. El mismo error en «Lista», con el mismo código.
  d := pg_get_functiondef('public.set_area_state(uuid,uuid,text)'::regprocedure);
  if position('CU528' in d) = 0 then
    anchor := 'raise exception ''Pending tasks'';';
    if position(anchor in d) = 0 then
      raise exception 'set_area_state patch did not apply';
    end if;
    execute replace(d, anchor, 'raise exception ''Pending tasks'' using errcode = ''CU528'';');
  end if;

  -- 4. Volver a cerrar una tarea ya hecha conserva su hora: no vence la marca.
  d := pg_get_functiondef('public.set_area_task_done(uuid,boolean)'::regprocedure);
  if position('coalesce(t.done_at, now())' in d) = 0 then
    anchor := 'done_at = case when p_done then now() end';
    if position(anchor in d) = 0 then
      raise exception 'set_area_task_done patch did not apply';
    end if;
    execute replace(d, anchor, 'done_at = case when p_done then coalesce(t.done_at, now()) end');
  end if;
end $do$;
