-- Alabanza (S7, S8) 🔒 · «La función de creación es estrecha».
-- Si el día no tiene programa, Música arma un borrador con la actividad
-- Alabanza ya puesta, para que Coordinación lo retome con el editor que ya
-- tiene y no queden dos reuniones (S7). Crear un programa hoy exige
-- private.editor_allowed (leer personas, editar el cronograma, asignar), así que
-- un Integrante de Música no pasa y reutilizar esa puerta le daría poder de más
-- (S8). Esta función es la puerta angosta:
--
--   1. Solo Música: private.is_music_writer (Responsable de Música o
--      Integrante, más Administración). Nadie más, editor completo de
--      Coordinación incluido, y el anónimo no la ejecuta (sin grant).
--   2. Un bloqueo por iglesia y fecha (hashtextextended) antes de mirar el día:
--      dos creaciones simultáneas dejan una sola reunión.
--   3. Idempotente: si el día ya tiene esta reunión —borrador, sin publicar, sin
--      equipo dueño, sin serie y con la actividad Alabanza adentro—, devuelve su
--      id y no escribe nada: ni segunda revisión ni segundo bloque.
--   4. Rechaza, sin escribir nada, el día con reunión publicada, en vivo, en
--      paralelo o armada por Coordinación ('Meeting exists'), el día con un
--      ensayo de equipo ('Rehearsal'), una fecha pasada ('Past date', sin
--      tolerancia: hoy se puede armar, ayer no) y un tipo de reunión de otra
--      iglesia ('Invalid meeting type').
--   5. La forma es fija: reunión nueva en borrador, sin publicar, sin equipo
--      dueño, sin serie, sin meeting_teams; una revisión con un único bloque del
--      tipo propio de la actividad (block_types.kind = 'worship', creado una vez
--      por iglesia y reusado, S2) llamado «Alabanza», público, de 20 minutos, y
--      sin canciones, subactividades, mensajes ni asignaciones (S1, S11). La
--      revisión y el bloque se escriben con private.write_editor_revision, el
--      mismo camino que el editor, así que el borrador es uno común.
--   6. No da nada más: no publica, no asigna, no lee personas, no edita el
--      cronograma y no adopta otra reunión.
--
-- El título se arma con el tipo de reunión cuando se conoce (es como la app ya
-- nombra las reuniones y el día se muestra aparte, src/lib/live/recap.ts:86) y,
-- sin tipo, con el día: «Reunión de domingo», el ejemplo del propietario. La
-- hora es 10:00 en la zona de siempre, porque la función no recibe hora:
-- Coordinación la ajusta al retomar el borrador con el editor.
--
-- No se aplicó nunca. Reversión: drop function public.create_worship_draft_program(uuid, date, uuid);

create function public.create_worship_draft_program(
  p_org uuid, p_date date, p_meeting_type uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  tz constant text := 'America/Argentina/Buenos_Aires';
  start_time constant time := '10:00';
  day_names constant text[] := array['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
  type_id uuid;
  type_name text;
  seen integer;
  m public.meetings;
  draft uuid;
  revision uuid;
  metadata jsonb;
begin
  if auth.uid() is null or not private.is_music_writer(p_org) then raise exception 'Forbidden'; end if;
  if p_date is null then raise exception 'Invalid date'; end if;
  -- Sin tolerancia: una reunión que ya pasó no se arma; hoy todavía sí.
  if p_date < current_date then raise exception 'Past date'; end if;
  if p_meeting_type is not null and not exists(
      select 1 from public.meeting_types t where t.id = p_meeting_type and t.org_id = p_org)
    then raise exception 'Invalid meeting type'; end if;

  -- Una creación por iglesia y fecha, también entre sesiones.
  perform pg_advisory_xact_lock(hashtextextended(p_org::text || ':worship:' || p_date::text, 0));

  select count(*) into seen from public.meetings x
  where x.org_id = p_org and x.date = p_date and x.status <> 'cancelled';
  if seen > 0 then
    if seen > 1 then raise exception 'Meeting exists'; end if;
    select * into m from public.meetings x
    where x.org_id = p_org and x.date = p_date and x.status <> 'cancelled';
    if m.owner_team_id is not null then raise exception 'Rehearsal'; end if;
    if m.status <> 'draft' or m.published_revision_id is not null
      or m.parent_meeting_id is not null
      or exists(select 1 from public.meeting_live_state l where l.meeting_id = m.id)
      then raise exception 'Meeting exists'; end if;
    if m.meeting_type_id is distinct from p_meeting_type then raise exception 'Meeting exists'; end if;
    -- Es este borrador si la revisión vigente lleva la actividad Alabanza: una
    -- reunión de Coordinación con otras actividades no se adopta.
    if exists(
        select 1 from public.meeting_blocks b
        join public.block_types t on t.id = b.block_type_id
        where b.revision_id = coalesce(m.draft_revision_id, m.published_revision_id)
          and t.org_id = p_org and t.kind = 'worship')
      then return m.id; end if;
    raise exception 'Meeting exists';
  end if;

  -- El tipo de la actividad: uno por iglesia. Si otra sesión lo crea en el mismo
  -- instante, el índice único parcial lo delata y la vuelta siguiente lo lee.
  for attempt in 1..3 loop
    select t.id into type_id from public.block_types t
    where t.org_id = p_org and t.kind = 'worship';
    exit when type_id is not null;
    begin
      insert into public.block_types(org_id, name, kind) values (p_org, 'Alabanza', 'worship')
      returning id into type_id;
      exit;
    exception when unique_violation then
      null;
    end;
  end loop;
  if type_id is null then raise exception 'Worship type unavailable'; end if;

  select t.name into type_name from public.meeting_types t
  where t.id = p_meeting_type and t.org_id = p_org;
  metadata := jsonb_build_object(
    'title', left(coalesce(nullif(btrim(type_name), ''), 'Reunión de ' || day_names[extract(dow from p_date)::integer + 1]), 200),
    'date', p_date::text,
    'startLocalTime', to_char(start_time, 'HH24:MI'),
    'timezone', tz,
    'meetingTypeId', p_meeting_type,
    'seriesId', null);

  insert into public.meetings(org_id, title, date, start_local_time, timezone, meeting_type_id)
  values (p_org, metadata ->> 'title', p_date, start_time, tz, p_meeting_type)
  returning id into draft;
  revision := private.write_editor_revision(draft, metadata, jsonb_build_array(jsonb_build_object(
    'name', 'Alabanza',
    'durationSeconds', 1200,
    'visibility', 'public',
    'clientKey', gen_random_uuid(),
    'blockTypeId', type_id)), true);
  update public.meetings set draft_revision_id = revision where id = draft;
  return draft;
end $$;

revoke all on function public.create_worship_draft_program(uuid, date, uuid) from public, anon;
grant execute on function public.create_worship_draft_program(uuid, date, uuid) to authenticated;
