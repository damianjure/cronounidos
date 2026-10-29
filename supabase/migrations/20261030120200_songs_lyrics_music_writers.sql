-- QA fix · songs.lyrics is written only by Música writers (is_music_writer). The
-- foundation policies let every `plan` holder update songs directly, which skipped
-- that check and fired the song_text_changed material reset. Other columns keep
-- their policies. Calls without a user (service role, migrations) are unaffected.
create function private.guard_song_lyrics() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not private.is_music_writer(new.org_id)
    and (tg_op = 'INSERT' and new.lyrics is not null or tg_op = 'UPDATE' and new.lyrics is distinct from old.lyrics) then
    raise exception 'Forbidden';
  end if;
  return new;
end $$;
revoke all on function private.guard_song_lyrics() from public, anon, authenticated;
create trigger guard_song_lyrics before insert or update of lyrics on public.songs
  for each row execute function private.guard_song_lyrics();
