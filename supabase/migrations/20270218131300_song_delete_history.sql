-- A song that no meeting uses can be deleted even if its lyrics were ever saved
-- (owner decision 26/12/2026). Use is a setlist (repertoire_items) or an
-- activity (block_songs): those two keys still refuse. What only hangs from the
-- song goes with it, as its chords history already does: lyrics history,
-- Multimedia's lyrics review, the lyrics copy kept for a finished meeting and
-- the lead voices kept for a song taken off a setlist. Who may delete does not
-- change (policy delete_rows).
-- A setlist already shared keeps its songs as JSON, without a key, and is what a
-- finished meeting shows: that is use too, so a trigger refuses with the same code
-- as a key. It runs after the delete, like the keys, so theirs answer first.
-- Reverse: add the four keys again without `on delete cascade` and drop the
-- trigger and its function. Re-runnable.
alter table private.song_lyrics_history
  drop constraint if exists song_lyrics_history_song_id_fkey,
  add constraint song_lyrics_history_song_id_fkey
    foreign key (song_id) references public.songs(id) on delete cascade;
alter table private.lyrics_reviews
  drop constraint if exists lyrics_reviews_song_id_fkey,
  add constraint lyrics_reviews_song_id_fkey
    foreign key (song_id) references public.songs(id) on delete cascade;
alter table private.repertoire_lyrics_frozen
  drop constraint if exists repertoire_lyrics_frozen_song_id_fkey,
  add constraint repertoire_lyrics_frozen_song_id_fkey
    foreign key (song_id) references public.songs(id) on delete cascade;
alter table public.meeting_song_leads
  drop constraint if exists meeting_song_leads_org_id_song_id_fkey,
  add constraint meeting_song_leads_org_id_song_id_fkey
    foreign key (org_id, song_id) references public.songs(org_id, id) on delete cascade;

create or replace function private.keep_shared_song() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.repertoire_shared s
    where s.org_id = old.org_id
      and s.items @> jsonb_build_array(jsonb_build_object('songId', old.id))) then
    raise exception 'Song in use' using errcode = 'foreign_key_violation';
  end if;
  return null;
end $$;
revoke all on function private.keep_shared_song() from public, anon, authenticated;

drop trigger if exists keep_shared_song on public.songs;
create trigger keep_shared_song after delete on public.songs
  for each row execute function private.keep_shared_song();
