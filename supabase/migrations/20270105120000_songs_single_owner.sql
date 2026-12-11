-- Permissions plan, stage 2. Owner decision (10/12/2026): whoever loads songs
-- (private.is_library_writer: Música Responsable or Integrante, any Multimedia
-- member, Administración) creates and edits them, same rule as title and artist
-- (20270103120000). Only the Música Responsable and Admin delete
-- (private.is_music_lead). Until now the foundation policies asked for
-- can(org,'plan'): the Integrante de Programa wrote the whole library and the
-- Música Responsable could not delete.
--
-- Not touched: songs.read_rows (20261223090000), guard_song_lyrics (lyrics keep
-- their Música-only guard), the security-definer RPCs that write songs
-- (add_library_song, update_song_details, update_song_media, lyrics/chords) and
-- the tables that hang from a song (their own policies).
--
-- Reversion: drop the three policies and recreate them from
-- 20261014033407_foundation.sql lines 373-375; drop function public.can_delete_song(uuid).

drop policy insert_rows on public.songs;
drop policy update_rows on public.songs;
drop policy delete_rows on public.songs;

create policy insert_rows on public.songs for insert to authenticated
  with check (private.is_library_writer(org_id));
create policy update_rows on public.songs for update to authenticated
  using (private.is_library_writer(org_id))
  with check (private.is_library_writer(org_id));
create policy delete_rows on public.songs for delete to authenticated
  using (private.is_music_lead(org_id));

-- UI gate: may the caller delete songs? Same predicate as the delete policy.
create function public.can_delete_song(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.uid() is not null and private.is_music_lead(p_org), false)
$$;
revoke all on function public.can_delete_song(uuid) from public, anon;
grant execute on function public.can_delete_song(uuid) to authenticated;
