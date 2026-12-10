-- Registro de cambios: el título y el artista de una canción (los cambia
-- public.update_song_details de la rama feat/musica-edita-titulo, y antes quien
-- edita con `plan`). Disparador sobre songs, igual que el resto del registro:
-- no depende de esa función ni la redefine. El evento lleva el título nuevo.
create function private.log_song_details() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.title, new.artist) is not distinct from (old.title, old.artist) then return null; end if;
  perform private.log_music_event(new.org_id, private.library_event_source(new.org_id), 'song_details_changed', null, new.id);
  return null;
end $$;
revoke all on function private.log_song_details() from public, anon, authenticated;
create trigger log_song_details after update of title, artist on public.songs
  for each row execute function private.log_song_details();
