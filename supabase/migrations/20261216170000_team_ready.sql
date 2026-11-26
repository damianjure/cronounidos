-- Reordenar 6.1 🔒 · «Equipo listo» (DECISIONS 25/11/2026). PREPARACIÓN LOCAL:
-- no se aplica al Supabase real sin el OK puntual del propietario.
-- Se guarda una sola cosa: la marca del Responsable (tabla privada). El estado
-- que muestran Puestos y «Mi equipo» —«Listo», «Armando · n de m», «Sin
-- empezar»— se deriva en cada lectura con los datos que ya existen, así que una
-- baja posterior devuelve el equipo a «Armando» sin escribir nada y sin tocar el
-- camino que quita una asignación.
-- Reversa: drop function public.team_ready_meetings(uuid),
-- public.mark_team_ready(uuid, uuid), public.team_ready_board(uuid),
-- private.team_ready_state(uuid, uuid); drop table private.team_ready_marks;

create table private.team_ready_marks (
  org_id uuid not null,
  meeting_id uuid not null,
  team_id uuid not null,
  marked_at timestamptz not null default clock_timestamp(),
  marked_by uuid references auth.users(id) on delete set null,
  primary key (meeting_id, team_id),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete cascade,
  foreign key (org_id, team_id) references public.teams(org_id, id) on delete cascade
);
alter table private.team_ready_marks enable row level security;
revoke all on private.team_ready_marks from public, anon, authenticated;

-- El estado de un equipo en una reunión. Tres casos:
-- * ready: hay marca y nadie se bajó después de la marca.
-- * building: hay marca (aunque una baja la haya vencido) o ya hay gente
--   convocada en la reunión.
-- * none: ni marca ni gente.
-- «Se baja» = una asignación del equipo en esa reunión que quedó «no puede» con
-- fecha posterior a la marca (respond_assignments, reemplazo en vivo o salida
-- del equipo: todos escriben status y responded_at).
create function private.team_ready_state(p_meeting uuid, p_team uuid)
returns table (state text, confirmed integer, required integer)
language sql stable security definer set search_path = '' as $$
  with positions as (
    select p.priority,
      (select a.status from public.assignments a
        where a.position_id = p.id and a.replaced_by_id is null
        order by a.id limit 1) as status
    from public.meeting_required_positions p
    where p.meeting_id = p_meeting and p.team_id = p_team
  ), mark as (
    select m.marked_at from private.team_ready_marks m
    where m.meeting_id = p_meeting and m.team_id = p_team
  ), worked as (
    select exists (
      select 1 from public.assignments a
      left join public.meeting_required_positions p on p.id = a.position_id
      left join public.meeting_blocks b on b.id = a.block_id
      where a.meeting_id = p_meeting
        and coalesce(p.team_id, b.team_id) = p_team) as started
  ), dropped as (
    select exists (
      select 1 from public.assignments a
      left join public.meeting_required_positions p on p.id = a.position_id
      left join public.meeting_blocks b on b.id = a.block_id
      cross join mark
      where a.meeting_id = p_meeting
        and coalesce(p.team_id, b.team_id) = p_team
        and a.status = 'unavailable' and a.responded_at is not null
        and a.responded_at > mark.marked_at) as after_mark
  )
  select case
      when (select marked_at from mark) is not null
        and not (select after_mark from dropped) then 'ready'
      when (select marked_at from mark) is not null
        or (select started from worked) then 'building'
      else 'none'
    end,
    (select count(*)::int from positions
      where priority <> 'optional' and status = 'confirmed'),
    (select count(*)::int from positions where priority <> 'optional');
$$;
revoke all on function private.team_ready_state(uuid, uuid) from public, anon, authenticated;

-- Lo que lee Puestos: un renglón por equipo de la reunión. Solo los equipos que
-- quien mira puede armar (la misma regla con la que ve los puestos); los demás
-- no aparecen, ni siquiera como número.
create function public.team_ready_board(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or auth.uid() is null or not private.can_read_meeting(m.id) then
    raise exception 'Forbidden';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'teamId', t.id, 'name', t.name, 'state', s.state,
      'confirmed', s.confirmed, 'required', s.required) order by t.name)
    from public.teams t
    cross join lateral private.team_ready_state(m.id, t.id) s
    where t.org_id = m.org_id and t.active
      and (exists (select 1 from public.meeting_required_positions p
                   where p.meeting_id = m.id and p.team_id = t.id)
        or exists (select 1 from public.meeting_teams mt
                   where mt.meeting_id = m.id and mt.team_id = t.id))
      and (private.is_responsible_of(m.org_id, t.id)
        or private.can(m.org_id, 'plan')
        or (private.can(m.org_id, 'assign', t.id)
          and private.can(m.org_id, 'read_people', t.id)))
  ), '[]'::jsonb);
end $$;

-- El Responsable marca su equipo. Solo él; la reunión tiene que estar abierta y
-- ser una que él pueda ver (no borradores ajenos). Marcar dos veces no repite el
-- aviso: se avisa cuando el estado pasa a «Listo».
create function public.mark_team_ready(p_meeting uuid, p_team uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  m public.meetings;
  t public.teams;
  before_state text;
  after_state text;
  confirmed integer;
  required integer;
begin
  select * into m from public.meetings where id = p_meeting;
  select * into t from public.teams where id = p_team;
  if auth.uid() is null or m.id is null or t.id is null or t.org_id <> m.org_id
    or not private.is_responsible_of(m.org_id, t.id)
    or not private.can_read_meeting(m.id) then
    raise exception 'Forbidden';
  end if;
  if m.status in ('finished', 'cancelled') then raise exception 'Meeting closed'; end if;
  select s.state into before_state from private.team_ready_state(m.id, t.id) s;
  insert into private.team_ready_marks(org_id, meeting_id, team_id, marked_by)
  values (m.org_id, m.id, t.id, auth.uid())
  on conflict (meeting_id, team_id) do update
    set marked_at = clock_timestamp(), marked_by = auth.uid();
  select s.state, s.confirmed, s.required into after_state, confirmed, required
    from private.team_ready_state(m.id, t.id) s;
  -- El aviso va al Coordinador por el mismo camino que los avisos de
  -- planificación (private.planner_recipients): no hay un canal nuevo.
  if before_state is distinct from 'ready' then
    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    select m.org_id, rcpt.user_id, m.id, 'team_ready',
      jsonb_build_object(
        'title', m.title,
        'date', private.meeting_day(m.id)::text,
        'time', to_char(m.start_local_time, 'HH24:MI'),
        'team', t.name)
    from private.planner_recipients(m.org_id, t.id, auth.uid()) rcpt;
  end if;
  return jsonb_build_object(
    'state', after_state, 'confirmed', confirmed, 'required', required);
end $$;

-- Las reuniones que el Responsable puede marcar para su equipo, con su estado.
create function public.team_ready_meetings(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare t public.teams;
begin
  select * into t from public.teams where id = p_team;
  if t.id is null or auth.uid() is null or not private.is_responsible_of(t.org_id, t.id) then
    raise exception 'Forbidden';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'meetingId', m.id, 'title', m.title,
      'date', private.meeting_day(m.id)::text,
      'time', to_char(m.start_local_time, 'HH24:MI'),
      'state', s.state, 'confirmed', s.confirmed, 'required', s.required)
      order by private.meeting_day(m.id), m.start_local_time, m.id)
    from public.meetings m
    cross join lateral private.team_ready_state(m.id, t.id) s
    where m.org_id = t.org_id and m.parent_meeting_id is null
      and m.status not in ('finished', 'cancelled')
      and private.meeting_day(m.id) >= current_date
      and private.rehearsal_ok(m.id) and private.can_read_meeting(m.id)
      and (exists (select 1 from public.meeting_required_positions p
                   where p.meeting_id = m.id and p.team_id = t.id)
        or exists (select 1 from public.meeting_teams mt
                   where mt.meeting_id = m.id and mt.team_id = t.id))
  ), '[]'::jsonb);
end $$;

revoke all on function public.team_ready_board(uuid),
  public.mark_team_ready(uuid, uuid),
  public.team_ready_meetings(uuid)
  from public, anon, authenticated;
grant execute on function public.team_ready_board(uuid),
  public.mark_team_ready(uuid, uuid),
  public.team_ready_meetings(uuid)
  to authenticated;
