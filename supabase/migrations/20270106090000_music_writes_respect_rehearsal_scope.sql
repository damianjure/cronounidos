-- Auditoría de permisos del 10/12/2026: dos funciones de escritura de Música
-- revisaban `is_music_writer` pero no `rehearsal_ok`, que sí revisa la lectura.
-- Quien escribe en Música podía guardar la aclaración de salida o las voces de
-- una canción en el ensayo privado de OTRO equipo, aunque no pudiera leerlo.
--
-- Solo se agrega la misma revisión que ya usa la lectura. El resto del cuerpo
-- queda igual. `save_worship_day_team` y `save_repertoire` no cambian: terminan
-- leyendo la reunión con `rehearsal_ok`, que ya revierte la escritura completa.

create or replace function public.save_worship_note(p_meeting uuid, p_note text) returns text
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; txt text := nullif(btrim(coalesce(p_note, '')), '');
begin
  select * into m from public.meetings where id = p_meeting for update;
  if m.id is null or not private.is_music_writer(m.org_id) or not private.rehearsal_ok(m.id) then raise exception 'Forbidden'; end if;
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

create or replace function public.save_song_lead_voices(p_meeting uuid, p_song uuid, p_people uuid[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare m public.meetings; person uuid; idx smallint := 0; seen uuid[] := array[]::uuid[];
begin
  select * into m from public.meetings where id = p_meeting for update;
  if m.id is null or not private.is_music_writer(m.org_id) or not private.rehearsal_ok(m.id) then raise exception 'Forbidden'; end if;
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
