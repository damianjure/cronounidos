-- Alabanza (S3) 🔒 · «Voces principales: de una a tres por canción».
-- Hoy cada canción lleva una sola voz (block_songs.lead_person_id, 20261213090000)
-- y esa lectura no se toca: la columna y el mapa `songLeads` del editor siguen
-- igual, y las reuniones ya armadas conservan lo que tienen (S1, S11).
--
-- Aditiva: una tabla nueva con las voces de las canciones del repertorio de la
-- reunión, guardadas como ids de persona y en orden. Se cuelga de la reunión y
-- de la canción —no de la fila de repertoire_items, que private.save_repertoire
-- borra y reinserta en cada guardado—, así que reordenar o volver a guardar el
-- repertorio no pierde las voces. Solo se escriben voces de canciones que están
-- en el repertorio; si una canción sale, sus voces quedan guardadas (quien la
-- vuelve a sumar las recupera) y las pantallas leen siempre las canciones del
-- repertorio.
--
--   1. meeting_song_leads: hasta tres filas por reunión y canción (posición 0, 1
--      y 2; la clave primaria y el CHECK topan el conjunto en tres), una sola vez
--      la misma persona por canción y todo dentro de la misma iglesia.
--   2. Lectura por la audiencia que ya leía el repertorio de Música: quien
--      administra, el área de Música y la audiencia de la reunión. RLS con una
--      política explícita; la tabla no se escribe directamente.
--   3. save_song_lead_voices: solo Música (Responsable, Colabora o Admin), igual
--      que private.is_music_writer y el resto de la carga del repertorio (S4);
--      reemplaza el conjunto de una canción de forma atómica y falla cerrado
--      (más de tres, repetidas, alguna persona de otra iglesia o una canción que
--      no está en el repertorio de la reunión).
--   4. get_song_lead_voices: devuelve los ids y el nombre resuelto con los
--      permisos de siempre. Se ejecuta con los permisos de quien llama, así que
--      el nombre lo decide la política de public.people: quien no puede ver a la
--      persona recibe el id sin nombre y sin error.
--
-- Reversión: drop function public.get_song_lead_voices(uuid);
-- drop function public.save_song_lead_voices(uuid, uuid, uuid[]);
-- drop function private.can_read_song_leads(uuid, uuid);
-- drop table public.meeting_song_leads;

create table public.meeting_song_leads (
  org_id uuid not null,
  meeting_id uuid not null,
  song_id uuid not null,
  -- 0, 1 y 2: el tope de tres voces por canción también vive en la base.
  position smallint not null constraint meeting_song_leads_position_check
    check (position >= 0 and position < 3),
  person_id uuid not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  primary key (meeting_id, song_id, position),
  unique (meeting_id, song_id, person_id),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete cascade,
  foreign key (org_id, song_id) references public.songs(org_id, id),
  foreign key (org_id, person_id) references public.people(org_id, id)
);
create index meeting_song_leads_person_idx on public.meeting_song_leads(org_id, person_id);

-- Quién lee: la misma audiencia del repertorio de Música (public.get_repertoire):
-- Administración, el área de Música y la audiencia de la reunión.
create function private.can_read_song_leads(p_org uuid, p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and private.is_member(p_org)
    and (private.can(p_org, 'administer')
      or private.area_level(p_org, private.area_team(p_org, 'music')) is not null
      or private.in_meeting_audience(p_meeting))
$$;

alter table public.meeting_song_leads enable row level security;

-- Convención de las tablas que cuelgan de una reunión (E20 T8): la audiencia de
-- ensayos también manda acá. Una voz de un ensayo privado de otro equipo no se
-- lee por saber el id.
create policy rehearsal_audience on public.meeting_song_leads as restrictive for select to authenticated
  using (meeting_id is null or private.rehearsal_ok(meeting_id));
revoke all on public.meeting_song_leads from public, anon, authenticated;
grant select on public.meeting_song_leads to authenticated;
create policy read_rows on public.meeting_song_leads for select to authenticated
  using (private.can_read_song_leads(org_id, meeting_id));

-- Las voces de una canción de la reunión. Reemplaza el conjunto entero para que
-- vaciar la lista sea explícito; sin permiso de Música no escribe nada.
create function public.save_song_lead_voices(p_meeting uuid, p_song uuid, p_people uuid[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare m public.meetings; person uuid; idx smallint := 0; seen uuid[] := array[]::uuid[];
begin
  select * into m from public.meetings where id = p_meeting for update;
  if m.id is null or not private.is_music_writer(m.org_id) then raise exception 'Forbidden'; end if;
  if private.meeting_locked(m.id) then raise exception 'Live started'; end if;
  if not exists(select 1 from public.songs where id = p_song and org_id = m.org_id and active) then raise exception 'Invalid song'; end if;
  if not exists(select 1 from public.repertoire_items where meeting_id = m.id and song_id = p_song) then raise exception 'Invalid song'; end if;
  if p_people is null or array_length(p_people, 1) > 3 then raise exception 'Invalid lead voices'; end if;
  foreach person in array p_people loop
    if person is null or person = any(seen) then raise exception 'Invalid lead voices'; end if;
    if not exists(select 1 from public.people where id = person and org_id = m.org_id) then raise exception 'Invalid person'; end if;
    seen := seen || person;
  end loop;
  delete from public.meeting_song_leads where meeting_id = m.id and song_id = p_song;
  foreach person in array p_people loop
    insert into public.meeting_song_leads(org_id, meeting_id, song_id, position, person_id, created_by)
    values (m.org_id, m.id, p_song, idx, person, auth.uid());
    idx := idx + 1;
  end loop;
  return jsonb_build_object('songId', p_song, 'leads', coalesce((
    select jsonb_agg(person_id order by position) from public.meeting_song_leads
    where meeting_id = m.id and song_id = p_song), '[]'::jsonb));
end $$;

-- Lectura de las voces de la reunión con el nombre resuelto. Sin SECURITY
-- DEFINER a propósito: la política de public.people decide si hay nombre.
create function public.get_song_lead_voices(p_meeting uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('songId', x.song_id, 'leads', x.leads) order by x.song_id), '[]'::jsonb)
  from (
    select l.song_id,
      jsonb_agg(jsonb_build_object('personId', l.person_id,
        'name', case when p.id is null then null
          else pg_catalog.concat_ws(' ', p.first_name, p.last_name) end) order by l.position) as leads
    from public.meeting_song_leads l
    left join public.people p on p.org_id = l.org_id and p.id = l.person_id
    where l.meeting_id = p_meeting
    group by l.song_id
  ) x
$$;

revoke all on function private.can_read_song_leads(uuid, uuid) from public, anon;
grant execute on function private.can_read_song_leads(uuid, uuid) to authenticated;
revoke all on function public.save_song_lead_voices(uuid, uuid, uuid[]), public.get_song_lead_voices(uuid) from public, anon;
grant execute on function public.save_song_lead_voices(uuid, uuid, uuid[]), public.get_song_lead_voices(uuid) to authenticated;
