-- 7.4 🔒 · «Acordes por canción con transponer» (DECISIONS 25/11/2026).
-- Los acordes se guardan UNA vez en la canción, con acordes entre corchetes
-- dentro de la letra y separados por secciones; cada reunión elige solo el tono.
--
-- Aditiva: no mueve datos y no cambia ninguna política. Los acordes siguen en
-- public.song_private, cuya lectura sigue siendo solo de Música (Responsable,
-- Colabora) y Administración —la decisión no amplía esa visibilidad—, y el tono
-- de cada reunión sigue en repertoire_items.musical_key, que ya existía.
--   1. song_private.chords_key: el tono en que está escrito el cifrado (sin él
--      no se puede transportar). Vive con los acordes, no en public.songs, para
--      no asomar dato musical a quien hoy no ve ninguno.
--   2. save_song_chords: guarda los acordes y su tono sin tocar la nota interna
--      (save_song_private sigue siendo el camino de la reunión, y conserva el
--      tono). Falla cerrado: sin corchetes balanceados, sin tono inexistente o
--      con más de 20000 caracteres no guarda nada.
--   3. El tono que elige una reunión se valida contra la misma lista que ofrece
--      la pantalla (26 nombres); el resto de la escritura es la de siempre,
--      private.save_repertoire.
--   4. get_repertoire devuelve el tono escrito junto a los acordes donde los
--      acordes ya viajaban (Música y Sonido). Multimedia, Sonido Stream y la
--      copia compartida no reciben ni acordes ni tono escrito.
--
-- Reversión: drop function public.save_song_chords(uuid, uuid, text, text);
-- drop trigger check_repertoire_item_key on public.repertoire_items;
-- drop function private.check_repertoire_item_key(), private.chords_format_ok(text),
--   private.song_key_ok(text); alter table public.song_private drop column chords_key;
-- y restaurar public.get_repertoire desde 20261126120000_sound_reads_songs.sql.

-- Los 26 tonos que ya ofrecía el repertorio (mayor y menor de cada fundamental).
create function private.song_key_ok(p_key text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(p_key = any (array[
    'C','Cm','C#','C#m','Db','Dbm','D','Dm','Eb','Ebm','E','Em','F','Fm',
    'F#','F#m','G','Gm','Ab','Abm','A','Am','Bb','Bbm','B','Bm']), false)
$$;

-- Formato del cifrado: corchetes balanceados, sin anidar y sin `[]` vacíos.
create function private.chords_format_ok(p_chords text) returns boolean
language plpgsql immutable set search_path = '' as $$
declare i integer; inside boolean := false; token text := ''; ch text;
begin
  if p_chords is null or length(btrim(p_chords)) = 0 or length(p_chords) > 20000 then
    return false;
  end if;
  for i in 1..length(p_chords) loop
    ch := substr(p_chords, i, 1);
    if ch = '[' then
      if inside then return false; end if;
      inside := true; token := '';
    elsif ch = ']' then
      if not inside or btrim(token) = '' then return false; end if;
      inside := false;
    elsif inside then
      token := token || ch;
    end if;
  end loop;
  return not inside;
end $$;

alter table public.song_private add column chords_key text
  check (chords_key is null or private.song_key_ok(chords_key));

-- El tono elegido por una reunión se valida al escribir, con el mensaje que la
-- pantalla ya sabe traducir. No se tocan las filas viejas.
create function private.check_repertoire_item_key() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.musical_key is not null and not private.song_key_ok(new.musical_key) then
    raise exception 'Invalid key';
  end if;
  return new;
end $$;
create trigger check_repertoire_item_key before insert or update on public.repertoire_items
  for each row execute function private.check_repertoire_item_key();

revoke all on function private.song_key_ok(text), private.chords_format_ok(text), private.check_repertoire_item_key() from public, anon;
grant execute on function private.song_key_ok(text), private.chords_format_ok(text) to authenticated;

-- Guarda el cifrado de una canción y el tono en que está escrito. La nota
-- interna de Música no se toca; el tono se limpia solo si se pide explícitamente.
create function public.save_song_chords(p_org uuid, p_song uuid, p_chords text, p_key text)
returns void language plpgsql security definer set search_path = '' as $$
declare c text := nullif(btrim(coalesce(p_chords, '')), ''); k text := nullif(btrim(coalesce(p_key, '')), '');
begin
  if not private.is_music_writer(p_org) then raise exception 'Forbidden'; end if;
  if not exists(select 1 from public.songs where id = p_song and org_id = p_org) then raise exception 'Invalid song'; end if;
  if not private.chords_format_ok(coalesce(p_chords, '')) then raise exception 'Invalid chords'; end if;
  if k is not null and not private.song_key_ok(k) then raise exception 'Invalid key'; end if;
  insert into public.song_private(org_id, song_id, chords, chords_key, updated_by)
  values (p_org, p_song, c, k, auth.uid())
  on conflict (song_id) do update set chords = excluded.chords, chords_key = excluded.chords_key,
    updated_by = excluded.updated_by, updated_at = now();
end $$;
revoke all on function public.save_song_chords(uuid, uuid, text, text) from public, anon;
grant execute on function public.save_song_chords(uuid, uuid, text, text) to authenticated;

-- Definición vigente de 20261126120000_sound_reads_songs.sql con una sola suma:
-- el tono en que está escrito el cifrado, en los alcances que ya veían cifrados.
create or replace function public.get_repertoire(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; sh public.repertoire_shared; rep public.meeting_repertoire; draft jsonb;
  mm_team uuid; music_team uuid; sound_team uuid; stream_team uuid;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting);
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden'; end if;
  select * into sh from public.repertoire_shared where meeting_id = m.id;
  select * into rep from public.meeting_repertoire where meeting_id = m.id;
  music_team := private.area_team(m.org_id, 'music'); mm_team := private.area_team(m.org_id, 'multimedia');
  sound_team := private.area_team(m.org_id, 'sound'); stream_team := private.area_team(m.org_id, 'sound_stream');
  if private.can(m.org_id, 'administer') or private.area_level(m.org_id, music_team) is not null then
    return jsonb_build_object('scope', 'music', 'version', coalesce(rep.version, 0), 'playlist', rep.playlist_url, 'locked', private.meeting_locked(m.id),
      'canWrite', private.is_music_writer(m.org_id), 'canShare', private.is_music_lead(m.org_id),
      'blocks', coalesce((select jsonb_agg(jsonb_build_object('blockKey', b.client_key, 'name', b.name) order by b.sort_order)
        from public.meeting_blocks b where b.revision_id = (select r.id from public.meeting_revisions r where r.meeting_id = m.id order by r.revision desc limit 1)), '[]'::jsonb),
      'sharedVersion', sh.version, 'sharedAt', sh.shared_at,
      'items', coalesce((select jsonb_agg(jsonb_build_object('songId', i.song_id, 'title', s.title, 'artist', s.artist, 'lyrics', private.item_lyrics(m.id, i.song_id, s.lyrics),
          'blockKey', i.block_key, 'position', i.position, 'key', i.musical_key, 'chords', case when private.is_music_writer(m.org_id) then p.chords end, 'chordsKey', case when private.is_music_writer(m.org_id) then p.chords_key end, 'notes', case when private.is_music_writer(m.org_id) then p.notes end) order by i.position)
        from public.repertoire_items i join public.songs s on s.org_id = i.org_id and s.id = i.song_id
        left join public.song_private p on p.song_id = i.song_id where i.meeting_id = m.id), '[]'::jsonb));
  end if;
  if private.area_level(m.org_id, sound_team) is not null then
    return jsonb_build_object('scope', 'sound', 'playlist', rep.playlist_url, 'items', coalesce((
      select jsonb_agg(jsonb_build_object('songId', i.song_id, 'title', s.title, 'artist', s.artist, 'lyrics', private.item_lyrics(m.id, i.song_id, s.lyrics),
        'blockKey', i.block_key, 'position', i.position, 'key', i.musical_key, 'chords', p.chords, 'chordsKey', p.chords_key,
        'spotifyUrl', s.spotify_url, 'youtubeUrl', s.youtube_url) order by i.position)
      from public.repertoire_items i join public.songs s on s.org_id = i.org_id and s.id = i.song_id
      left join public.song_private p on p.song_id = i.song_id where i.meeting_id = m.id), '[]'::jsonb));
  end if;
  if private.area_level(m.org_id, stream_team) is not null then
    return jsonb_build_object('scope', 'sound_stream', 'playlist', rep.playlist_url, 'items', coalesce((
      select jsonb_agg(jsonb_build_object('songId', i.song_id, 'title', s.title, 'artist', s.artist, 'lyrics', private.item_lyrics(m.id, i.song_id, s.lyrics),
        'blockKey', i.block_key, 'position', i.position, 'key', i.musical_key,
        'spotifyUrl', s.spotify_url, 'youtubeUrl', s.youtube_url) order by i.position)
      from public.repertoire_items i join public.songs s on s.org_id = i.org_id and s.id = i.song_id
      where i.meeting_id = m.id), '[]'::jsonb));
  end if;
  if private.area_level(m.org_id, mm_team) is not null then
    draft := private.repertoire_projection(m.id, false);
    return jsonb_build_object('scope', 'multimedia', 'items', private.repertoire_with_links(draft, m.org_id),
      'inPreparation', sh.meeting_id is null or (
        select coalesce(jsonb_agg(o - 'artist' order by (o->>'position')::int), '[]') from jsonb_array_elements(draft) o) is distinct from (
        select coalesce(jsonb_agg(o - 'key' - 'artist' order by (o->>'position')::int), '[]') from jsonb_array_elements(sh.items) o));
  end if;
  if private.in_meeting_audience(m.id) then
    return jsonb_build_object('scope', 'shared', 'shared', case when sh.meeting_id is null then null else
      jsonb_build_object('version', sh.version, 'sharedAt', sh.shared_at, 'playlist', sh.playlist_url, 'items', sh.items) end);
  end if;
  raise exception 'Forbidden';
end $$;
