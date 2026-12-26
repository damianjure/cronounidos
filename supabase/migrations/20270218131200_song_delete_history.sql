-- A song that no meeting uses can be deleted even if its lyrics were ever saved
-- (owner decision 26/12/2026). Use is a setlist (repertoire_items) or an
-- activity (block_songs): those two keys still refuse. What only hangs from the
-- song goes with it, as its chords history already does: lyrics history,
-- Multimedia's lyrics review, the lyrics copy kept for a finished meeting and
-- the lead voices kept for a song taken off a setlist. Who may delete does not
-- change (policy delete_rows).
-- Reverse: add the four keys again without `on delete cascade`. Re-runnable.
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
