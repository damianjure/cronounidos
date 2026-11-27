-- Alabanza (S4) 🔒 · «Carga en Música»: el equipo de alabanza del día con quién
-- lidera, y la aclaración de salida. Aditiva: dos tablas nuevas y tres funciones
-- nuevas. No toca ninguna función existente, ni las asignaciones, ni los
-- participantes de la actividad, ni la privacidad de los cifrados (S11), y no
-- agrega ningún permiso por persona: escribe quien ya carga el repertorio.
--
-- Por qué una tabla nueva y no lo que ya existe (se revisó antes de crearla):
--   · public.assignments y public.block_participants son «las personas de la
--     actividad», pero las escribe el editor (private.editor_allowed) o
--     Producción (private.is_production), y reconciliarlas exige el snapshot
--     entero (private.write_editor_revision). Meter una fila por dentro sería
--     reescribir un estado que otros comandos ya crean y leen, y abrirle a un
--     Integrante de Música el poder del editor (S8).
--   · public.meeting_teams guarda equipos (a qué equipo pertenece la reunión),
--     no personas ni quién lidera.
--   · public.meeting_song_leads (T2) son las voces de cada canción, que se
--     eligen después del equipo y pueden no cubrirlo entero.
--   Así que el equipo del día es propio de la carga de Música, se lee y se
--   escribe solo por función, y la base topa el conjunto (20 personas, un solo
--   líder) igual que el T2 topó las voces en tres.
--
--   1. meeting_worship_team: hasta 20 personas por reunión, en orden, una sola
--      vez la misma persona y a lo sumo un líder (`leads`). Se guardan ids de
--      persona; el nombre se resuelve con los permisos de siempre.
--   2. meeting_worship_note: la aclaración de salida, una por reunión. Es de
--      Música y no viaja con el repertorio compartido.
--   3. get_worship_day: la lectura de la pantalla de carga. Devuelve el equipo,
--      quiénes se pueden elegir (integrantes activos del equipo de Música de la
--      iglesia) y la nota, más `canWrite`.
--   4. save_worship_day_team y save_worship_note: escriben solo Música
--      (private.is_music_writer, igual que save_repertoire y las voces), fallan
--      cerrado y no dejan nada escrito cuando rechazan.
--
-- Audiencia: la misma que ya lee el repertorio de Música y sus voces
-- (private.can_read_song_leads), con la guarda de ensayos y reuniones en
-- paralelo de las tablas que cuelgan de una reunión.
--
-- No se aplicó nunca. Reversión:
-- drop function public.save_worship_note(uuid, text);
-- drop function public.save_worship_day_team(uuid, uuid[], uuid);
-- drop function public.get_worship_day(uuid);
-- drop table public.meeting_worship_note;
-- drop table public.meeting_worship_team;

create table public.meeting_worship_team (
  org_id uuid not null,
  meeting_id uuid not null,
  person_id uuid not null,
  -- 0..19: el tope de veinte personas también vive en la base.
  position smallint not null constraint meeting_worship_team_position_check
    check (position >= 0 and position < 20),
  -- Quién lidera el equipo del día. Uno solo por reunión (índice de abajo).
  leads boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (meeting_id, person_id),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete cascade,
  foreign key (org_id, person_id) references public.people(org_id, id)
);
create unique index meeting_worship_team_position
  on public.meeting_worship_team(meeting_id, position);
create unique index meeting_worship_team_leader
  on public.meeting_worship_team(meeting_id) where leads;
create index meeting_worship_team_person
  on public.meeting_worship_team(org_id, person_id);

create table public.meeting_worship_note (
  meeting_id uuid primary key,
  org_id uuid not null,
  -- Sin texto no hay fila: borrar la aclaración es borrar la fila.
  note text not null constraint meeting_worship_note_length_check
    check (length(btrim(note)) between 1 and 500),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete cascade
);

alter table public.meeting_worship_team enable row level security;
alter table public.meeting_worship_note enable row level security;
revoke all on public.meeting_worship_team, public.meeting_worship_note from public, anon, authenticated;
grant select on public.meeting_worship_team, public.meeting_worship_note to authenticated;
-- El equipo del día lo lee la misma audiencia que el repertorio de Música.
create policy read_rows on public.meeting_worship_team for select to authenticated
  using (private.can_read_song_leads(org_id, meeting_id));
-- La aclaración es de Música: no es letra ni material para otras áreas.
create policy read_rows on public.meeting_worship_note for select to authenticated
  using (private.is_music_writer(org_id));
-- Convención de las tablas que cuelgan de una reunión (E20 T8): ensayos de
-- otros equipos y reuniones en paralelo quedan afuera.
create policy rehearsal_audience on public.meeting_worship_team as restrictive for select to authenticated
  using (meeting_id is null or private.rehearsal_ok(meeting_id));
create policy rehearsal_audience on public.meeting_worship_note as restrictive for select to authenticated
  using (meeting_id is null or private.rehearsal_ok(meeting_id));

-- La lectura de la pantalla de carga (S4): el equipo del día, quiénes se pueden
-- elegir y la aclaración. Los nombres se resuelven con la misma regla de la
-- política de public.people (private.can_view_directory_person o la propia
-- ficha): quien no puede ver a la persona recibe el id sin nombre y sin error
-- (S3). Nunca devuelve letras, cifrados ni enlaces.
create function public.get_worship_day(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; music_team uuid; writer boolean;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.can_read_song_leads(m.org_id, m.id)
     or not private.rehearsal_ok(m.id) then
    raise exception 'Forbidden';
  end if;
  writer := private.is_music_writer(m.org_id);
  music_team := private.area_team(m.org_id, 'music');
  return jsonb_build_object(
    'canWrite', writer,
    'team', coalesce((
      select jsonb_agg(jsonb_build_object(
        'personId', t.person_id,
        'leads', t.leads,
        'name', case when private.can_view_directory_person(t.org_id, t.person_id)
                       or private.my_person(t.org_id, t.person_id)
                     then nullif(pg_catalog.concat_ws(' ', p.first_name, p.last_name), '')
                end) order by t.position, t.person_id)
      from public.meeting_worship_team t
      join public.people p on p.org_id = t.org_id and p.id = t.person_id
      where t.meeting_id = m.id), '[]'::jsonb),
    -- Quiénes se pueden elegir: los integrantes activos del equipo de Música de
    -- esta iglesia. No se ofrece la nómina entera (no hay permiso nuevo).
    'candidates', coalesce((
      select jsonb_agg(jsonb_build_object(
        'personId', p.id,
        'name', case when private.can_view_directory_person(p.org_id, p.id)
                       or private.my_person(p.org_id, p.id)
                     then nullif(pg_catalog.concat_ws(' ', p.first_name, p.last_name), '')
                end) order by p.first_name, p.last_name, p.id)
      from public.team_memberships tm
      join public.people p on p.org_id = tm.org_id and p.id = tm.person_id
      where tm.org_id = m.org_id and music_team is not null
        and tm.team_id = music_team and p.active), '[]'::jsonb),
    'note', case when writer then
      (select n.note from public.meeting_worship_note n where n.meeting_id = m.id) end
  );
end $$;

-- Guarda el equipo del día entero (o la lista vacía, que es una respuesta
-- válida: es opcional). Camino único de escritura, igual que save_repertoire:
-- solo Música, reunión sin vivo, y todo o nada.
create function public.save_worship_day_team(p_meeting uuid, p_people uuid[], p_leader uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  m public.meetings;
  person uuid;
  idx smallint := 0;
  seen uuid[] := array[]::uuid[];
begin
  select * into m from public.meetings where id = p_meeting for update;
  if m.id is null or not private.is_music_writer(m.org_id) then raise exception 'Forbidden'; end if;
  if private.meeting_locked(m.id) then raise exception 'Live started'; end if;
  if p_people is null or array_length(p_people, 1) > 20 then raise exception 'Invalid worship team'; end if;
  foreach person in array p_people loop
    if person is null or person = any(seen) then raise exception 'Invalid worship team'; end if;
    if not exists(select 1 from public.people where id = person and org_id = m.org_id and active) then
      raise exception 'Invalid person';
    end if;
    seen := seen || person;
  end loop;
  -- El líder se marca entre los elegidos: sin equipo no hay a quién marcar.
  if p_leader is not null and not (p_leader = any(seen)) then raise exception 'Invalid leader'; end if;
  delete from public.meeting_worship_team where meeting_id = m.id;
  foreach person in array p_people loop
    insert into public.meeting_worship_team(org_id, meeting_id, person_id, position, leads, created_by)
    values (m.org_id, m.id, person, idx, person = p_leader, auth.uid());
    idx := idx + 1;
  end loop;
  return public.get_worship_day(m.id);
end $$;

-- La aclaración de salida. No bloquea nada: se guarda, se corrige y se borra
-- (texto vacío) sin tocar el repertorio ni el «Compartir».
create function public.save_worship_note(p_meeting uuid, p_note text) returns text
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; txt text := nullif(btrim(coalesce(p_note, '')), '');
begin
  select * into m from public.meetings where id = p_meeting for update;
  if m.id is null or not private.is_music_writer(m.org_id) then raise exception 'Forbidden'; end if;
  if private.meeting_locked(m.id) then raise exception 'Live started'; end if;
  if txt is null then
    delete from public.meeting_worship_note where meeting_id = m.id;
    return null;
  end if;
  if length(txt) > 500 then raise exception 'Invalid note'; end if;
  insert into public.meeting_worship_note(meeting_id, org_id, note, updated_by)
  values (m.id, m.org_id, txt, auth.uid())
  on conflict (meeting_id) do update
    set note = excluded.note, updated_by = excluded.updated_by, updated_at = now();
  return txt;
end $$;

revoke all on function public.get_worship_day(uuid),
  public.save_worship_day_team(uuid, uuid[], uuid), public.save_worship_note(uuid, text)
  from public, anon;
grant execute on function public.get_worship_day(uuid),
  public.save_worship_day_team(uuid, uuid[], uuid), public.save_worship_note(uuid, text)
  to authenticated;
