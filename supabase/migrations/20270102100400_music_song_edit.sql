-- Música (Responsable o Colabora, y Admin) edita el BPM y los enlaces de
-- Spotify/YouTube de una canción de la biblioteca (DECISIONS: «Precisión
-- posterior para Música»). La política de `songs` sigue pidiendo `plan`, así
-- que este camino es una función propia que toca solo esas tres columnas;
-- título, letra y eliminación no cambian de dueño. Aditiva.
create function public.update_song_media(p_song uuid, p_bpm integer, p_spotify text, p_youtube text)
returns void
language plpgsql security definer set search_path = '' as $$
declare s public.songs;
begin
  select * into s from public.songs where id = p_song;
  if s.id is null or auth.uid() is null or not private.is_member(s.org_id)
    or not private.is_music_writer(s.org_id) then
    raise exception 'Forbidden';
  end if;
  if p_bpm is not null and p_bpm not between 20 and 300 then raise exception 'Invalid bpm'; end if;
  -- The table checks (songs_spotify_url_check, songs_youtube_url_check) keep the link shape.
  update public.songs
     set bpm = p_bpm,
         spotify_url = nullif(btrim(p_spotify), ''),
         youtube_url = nullif(btrim(p_youtube), '')
   where id = s.id;
end $$;
revoke all on function public.update_song_media(uuid, integer, text, text) from public, anon;
grant execute on function public.update_song_media(uuid, integer, text, text) to authenticated;

-- UI gate: may the caller open «Material de Multimedia»? Same audience as get_material.
create function public.can_open_material(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.is_member(p_org)
    and (private.can(p_org, 'administer') or private.is_production(p_org) or private.is_multimedia_member(p_org)), false)
$$;
revoke all on function public.can_open_material(uuid) from public, anon;
grant execute on function public.can_open_material(uuid) to authenticated;
