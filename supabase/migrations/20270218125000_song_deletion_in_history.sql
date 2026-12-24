-- Historial: eliminar una canción queda registrado (decisión del propietario,
-- 23/12/2026) con quién, cuándo y el título. Nunca se copian la letra, los
-- acordes ni las notas.
-- Aditiva: un disparador más sobre songs, igual que el resto del registro; no
-- cambia quién puede eliminar. Va antes del borrado porque el registro lee el
-- título de la fila; si la base rechaza el borrado, el evento se deshace con él.
-- Reversa: drop trigger log_song_deleted on public.songs;
--          drop function private.log_song_deleted();
create or replace function private.log_song_deleted() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.log_music_event(old.org_id, private.library_event_source(old.org_id), 'song_deleted', null, old.id);
  return old;
end $$;
revoke all on function private.log_song_deleted() from public, anon, authenticated;
drop trigger if exists log_song_deleted on public.songs;
create trigger log_song_deleted before delete on public.songs
  for each row execute function private.log_song_deleted();
