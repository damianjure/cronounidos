-- V2 E20 T5 (S4) · Sonido y Sonido Stream ven las canciones desde la carga, sin
-- esperar a que Música comparta. Multimedia suma los enlaces.
--   Sonido:        nombre, artista, letra, tonalidad, enlaces y cifrados.
--   Sonido Stream: nombre, artista, letra, tonalidad y enlaces (sin cifrados).
--   Multimedia:    nombre, artista, letra y enlaces (sin tonalidad ni cifrados).
-- Las notas internas privadas de Música no salen de esta función. La tabla
-- song_private y su política de lectura no cambian.
create function private.repertoire_with_links(p_items jsonb, p_org uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(o || jsonb_build_object('spotifyUrl', s.spotify_url, 'youtubeUrl', s.youtube_url)
    order by (o ->> 'position')::int), '[]'::jsonb)
  from jsonb_array_elements(p_items) o
  left join public.songs s on s.org_id = p_org and s.id = (o ->> 'songId')::uuid
$$;
revoke all on function private.repertoire_with_links(jsonb, uuid) from public, anon, authenticated;

create or replace function public.get_repertoire(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; sh public.repertoire_shared; rep public.meeting_repertoire; draft jsonb;
  mm_team uuid; music_team uuid; sound_team uuid; stream_team uuid;
begin
  select * into m from public.meetings where id = p_meeting;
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
      'items', coalesce((select jsonb_agg(jsonb_build_object('songId', i.song_id, 'title', s.title, 'artist', s.artist, 'lyrics', s.lyrics,
          'blockKey', i.block_key, 'position', i.position, 'key', i.musical_key, 'chords', case when private.is_music_writer(m.org_id) then p.chords end, 'notes', case when private.is_music_writer(m.org_id) then p.notes end) order by i.position)
        from public.repertoire_items i join public.songs s on s.org_id = i.org_id and s.id = i.song_id
        left join public.song_private p on p.song_id = i.song_id where i.meeting_id = m.id), '[]'::jsonb));
  end if;
  if private.area_level(m.org_id, sound_team) is not null then
    return jsonb_build_object('scope', 'sound', 'playlist', rep.playlist_url, 'items', coalesce((
      select jsonb_agg(jsonb_build_object('songId', i.song_id, 'title', s.title, 'artist', s.artist, 'lyrics', s.lyrics,
        'blockKey', i.block_key, 'position', i.position, 'key', i.musical_key, 'chords', p.chords,
        'spotifyUrl', s.spotify_url, 'youtubeUrl', s.youtube_url) order by i.position)
      from public.repertoire_items i join public.songs s on s.org_id = i.org_id and s.id = i.song_id
      left join public.song_private p on p.song_id = i.song_id where i.meeting_id = m.id), '[]'::jsonb));
  end if;
  if private.area_level(m.org_id, stream_team) is not null then
    return jsonb_build_object('scope', 'sound_stream', 'playlist', rep.playlist_url, 'items', coalesce((
      select jsonb_agg(jsonb_build_object('songId', i.song_id, 'title', s.title, 'artist', s.artist, 'lyrics', s.lyrics,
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
