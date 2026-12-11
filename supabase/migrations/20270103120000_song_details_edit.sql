-- Owner decision (10/12/2026): whoever may load songs (Música Responsable or
-- Integrante, any Multimedia member, Administración) may also fix the title and
-- artist of a song. Until now only who edits meetings (plan) could, so a typo
-- needed Programa. Same limits and duplicate rule as add_library_song.
-- Removal, lyrics, chords, BPM and links keep their owners: this function writes
-- only title and artist. Additive.
--
-- Reversion: drop function public.update_song_details(uuid, text, text);

create function public.update_song_details(p_song uuid, p_title text, p_artist text)
returns void
language plpgsql security definer set search_path = '' as $$
declare s public.songs; t text := btrim(coalesce(p_title, '')); a text := nullif(btrim(coalesce(p_artist, '')), '');
begin
  select * into s from public.songs where id = p_song;
  if s.id is null or auth.uid() is null or not private.is_member(s.org_id)
    or not private.is_library_writer(s.org_id) then
    raise exception 'Forbidden';
  end if;
  if length(t) not between 1 and 200 then raise exception 'Invalid title'; end if;
  if a is not null and length(a) > 200 then raise exception 'Invalid artist'; end if;
  if exists (select 1 from public.songs x
              where x.org_id = s.org_id and x.active and x.id <> s.id
                and private.normalize_text(x.title) = private.normalize_text(t)
                and private.normalize_text(x.artist) is not distinct from private.normalize_text(a)) then
    raise exception 'Duplicate song';
  end if;
  update public.songs set title = t, artist = a where id = s.id;
end $$;
revoke all on function public.update_song_details(uuid, text, text) from public, anon;
grant execute on function public.update_song_details(uuid, text, text) to authenticated;
