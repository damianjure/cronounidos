-- Decisión del propietario (29/11/2026) · la hora del borrador de Alabanza pasa
-- de 10:00 a 11:00 de Buenos Aires.
--
-- Mismo cuerpo exacto que 20261216230000_worship_draft_program.sql (única
-- definición): solo cambia `start_time` y el comentario de la hora. La hora
-- entra también en los metadatos de la revisión ('startLocalTime'), así que el
-- borrador nace a las 11:00 y Coordinación lo ajusta al retomarlo con el
-- editor. Las reuniones ya creadas no cambian.
--
-- Idempotente (create or replace); mismos grants.
-- Reversa: create or replace function public.create_worship_draft_program(uuid,
-- date, uuid) con la definición de 20261216230000_worship_draft_program.sql:40.
create or replace function public.create_worship_draft_program(
  p_org uuid, p_date date, p_meeting_type uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  tz constant text := 'America/Argentina/Buenos_Aires';
  start_time constant time := '11:00';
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
