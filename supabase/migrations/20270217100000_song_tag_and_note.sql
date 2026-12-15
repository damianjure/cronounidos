-- Owner decision (14/12/2026): the song tag can be changed after the song was
-- added, and the meeting setlist edits only the internal note (chords belong to
-- the song, where they are saved with their key). Additive: two new functions.
--
-- Reversion: drop function public.update_song_tag(uuid, text);
--            drop function public.save_song_note(uuid, uuid, text);

-- Same audience as update_song_details: whoever loads songs.
create function public.update_song_tag(p_song uuid, p_tag text)
returns void
language plpgsql security definer set search_path = '' as $$
declare s public.songs;
begin
  select * into s from public.songs where id = p_song;
  if s.id is null or auth.uid() is null or not private.is_member(s.org_id)
    or not private.is_library_writer(s.org_id) then
    raise exception 'Forbidden';
  end if;
  if p_tag is null or p_tag not in ('choir', 'music', 'both') then raise exception 'Invalid tag'; end if;
  update public.songs set area_tag = p_tag where id = s.id and area_tag <> p_tag;
end $$;
revoke all on function public.update_song_tag(uuid, text) from public, anon;
grant execute on function public.update_song_tag(uuid, text) to authenticated;

-- Same gate as save_song_private, writing only the note: the chords stay as they are.
create function public.save_song_note(p_org uuid, p_song uuid, p_notes text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_music_writer(p_org) then raise exception 'Forbidden'; end if;
  if not exists (select 1 from public.songs where id = p_song and org_id = p_org) then
    raise exception 'Invalid song';
  end if;
  if length(coalesce(p_notes, '')) > 5000 then raise exception 'Invalid notes'; end if;
  insert into public.song_private(org_id, song_id, notes, updated_by)
  values (p_org, p_song, p_notes, auth.uid())
  on conflict (song_id) do update
    set notes = excluded.notes, updated_by = excluded.updated_by, updated_at = now();
end $$;
revoke all on function public.save_song_note(uuid, uuid, text) from public, anon;
grant execute on function public.save_song_note(uuid, uuid, text) to authenticated;
