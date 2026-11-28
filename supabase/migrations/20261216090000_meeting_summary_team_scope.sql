-- Plan 3.5 · el Responsable de un equipo lee el resumen de la reunión solo con
-- las filas de su equipo (DECISIONS «Cierre en una sola pantalla», 25/11/2026:
-- su recap, lo que necesita atención, puestos y tareas de su equipo).
--
-- Aditiva y de mínimo privilegio:
--   * Quien hoy lee el resumen completo (`plan` o `administer`) recibe EXACTAMENTE
--     el mismo JSON que antes: mismas claves, mismos números; no se le agrega
--     ninguna clave nueva.
--   * Quien no tiene `plan`/`administer` pero es Responsable (area_roles
--     level 'responsible', equipo activo; `private.is_responsible_of`) de un
--     equipo que tiene filas en la reunión (puestos, o bloques) recibe solo las
--     filas de ESE equipo, más `scope = 'team'` y `teamIds`. La reunión debe
--     estar publicada y pasar la puerta de ensayos privados (`rehearsal_ok`).
--     No recibe `recipients`, `assignedWithoutAccount`, `onPublicAgenda` ni
--     `closedBy` (son de toda la reunión) ni nada de otros equipos.
--   * Integrante, Colabora, Pastor sin Responsable, anónimo y cualquier cuenta de
--     otra organización siguen con `Forbidden` (el mismo error para una reunión
--     que no existe, de otra organización o sin filas del equipo: no revela
--     existencia).
--   * El cliente no manda ningún equipo: los equipos salen de la sesión
--     (`auth.uid()`) y de la organización de la reunión.
-- Misma declaración que las funciones vigentes: SECURITY DEFINER, search_path
-- vacío, `meeting_summary` solo para `authenticated`, `meeting_summary_core`
-- sin ejecución para clientes.
--
-- Reversa: recrear `meeting_summary_core` desde 20261204090000 (+ la puerta de
-- 20261204100000) y `meeting_summary` desde 20261120100000 (+ puerta y
-- `closedBy` de 20261204100000 y 20261128110000), y borrar
-- `private.summary_team_ids(uuid)`. No toca tablas ni datos.

-- Equipos cuyas filas puede leer quien llama en esta reunión como Responsable;
-- null si no corresponde (no es Responsable de ninguno, la reunión no está
-- publicada, o no es de su organización).
create or replace function private.summary_team_ids(p_meeting uuid) returns uuid[]
language sql stable security definer set search_path = '' as $$
  select (select array_agg(t.id order by t.id)
            from public.teams t
           where t.org_id = m.org_id and t.active
             and private.is_responsible_of(m.org_id, t.id)
             and private.meeting_has_team(m.id, t.id))
    from public.meetings m
   where m.id = p_meeting and auth.uid() is not null and private.is_member(m.org_id)
     and m.published_revision_id is not null and private.rehearsal_ok(m.id)
$$;
revoke all on function private.summary_team_ids(uuid) from public, anon, authenticated;

-- Lectura interna: el cuerpo de 20261204090000 con la puerta de ensayos de
-- 20261204100000; solo cambia la puerta (v_teams) y el filtro por equipo.
create or replace function public.meeting_summary_core(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  m public.meetings;
  result jsonb;
  v_full boolean;
  v_teams uuid[];
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting);
  if m.id is not null and auth.uid() is not null and private.is_member(m.org_id) then
    v_full := private.can(m.org_id, 'plan') or private.can(m.org_id, 'administer');
    if not v_full then v_teams := private.summary_team_ids(p_meeting); end if;
  end if;
  if m.id is null or auth.uid() is null or not private.is_member(m.org_id)
    or not (v_full or v_teams is not null) then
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
      and (v_teams is null or p.team_id = any(v_teams))
  ), tsk as (
    select k.id, k.title, k.required, k.done,
      not exists (select 1 from public.area_task_assignees a where a.task_id = k.id and a.is_responsible) unclaimed
    from public.area_tasks k
    where k.meeting_id = m.id and k.status = 'active'
      and (v_teams is null or k.team_id = any(v_teams))
  ), grp as (
    -- Los cupos de un mismo rol y equipo en el mismo estado se cuentan juntos.
    select priority, role_name, team_name, state, count(*) n
    from pos where state <> 'confirmed' and priority <> 'optional'
    group by priority, role_name, team_name, state
  ), att as (
    select case priority when 'critical' then 1 else 2 end ord,
      case priority when 'critical' then 'critical' else 'required' end kind,
      role_name || ' · ' || team_name || ' · ' || case when n > 1 then n || ' ' else '' end
        || case state when 'unassigned' then 'sin asignar' else 'por confirmar' end label
      from grp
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
  -- Solo la lectura por equipo lleva la marca: la completa queda idéntica.
  if v_teams is not null then
    result := result || jsonb_build_object('scope', 'team', 'teamIds', to_jsonb(v_teams));
  end if;
  return result;
end
$$;
revoke all on function public.meeting_summary_core(uuid) from public, anon, authenticated;

-- Envoltorio: se parchea desde su definición vigente (como 20261204100000 y
-- 20261128110000) para no perder `closedBy` ni la puerta de ensayos. Quien no
-- planifica ni administra pero es Responsable recibe la lectura por equipo tal
-- cual sale de `meeting_summary_core`, sin las claves de toda la reunión.
do $$
declare definition text; old_gate text; old_call text;
begin
  definition = pg_catalog.pg_get_functiondef('public.meeting_summary(uuid)'::regprocedure);
  if position('summary_team_ids' in definition) > 0 then return; end if;
  old_gate = 'or not (private.can(m.org_id, ''plan'') or private.can(m.org_id, ''administer'')) then';
  old_call = 'base := public.meeting_summary_core(p_meeting);';
  if position(old_gate in definition) = 0 then raise exception 'Expected plan/administer gate not found in meeting_summary'; end if;
  if position(old_call in definition) = 0 then raise exception 'Expected core call not found in meeting_summary'; end if;
  definition = replace(definition, old_gate,
    'or not (private.can(m.org_id, ''plan'') or private.can(m.org_id, ''administer'') or private.summary_team_ids(p_meeting) is not null) then');
  definition = replace(definition, old_call,
    old_call || '
  if not (private.can(m.org_id, ''plan'') or private.can(m.org_id, ''administer'')) then return base; end if;');
  execute definition;
end $$;
revoke all on function public.meeting_summary(uuid) from public, anon, authenticated;
grant execute on function public.meeting_summary(uuid) to authenticated;
