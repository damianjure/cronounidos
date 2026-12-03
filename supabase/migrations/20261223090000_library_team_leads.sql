-- Song library (owner decisions of 03/12/2026):
--   * every team Responsable may READ it;
--   * everyone in Multimedia (Responsable and Integrante) reads it and loads
--     songs and lyrics, because they work with the lyrics.
-- Chords, Música's private notes (song_private) and the repertoire stay with
-- Música: can_write_music is unchanged. LOCAL PREPARATION: not applied to the
-- real Supabase without the owner's explicit OK.
-- Reversal: restore the songs read_rows policy (20261105010000),
-- search_song_library (20261105010000), library_song_meta,
-- add_library_song and suggest_library_songs (20261030110000) and
-- save_song_lyrics (20261126130000) and private.guard_song_lyrics
-- (20261030120200), then drop public.can_read_song_library,
-- public.can_write_library, private.is_library_writer and
-- private.leads_any_team.

-- Policies run as the caller, who cannot execute led_teams directly.
create function private.leads_any_team(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from private.led_teams(p_org))
$$;
revoke all on function private.leads_any_team(uuid) from public, anon;
grant execute on function private.leads_any_team(uuid) to authenticated;

-- Música Responsable or Integrante (and Admin), or anyone in Multimedia.
create function private.is_library_writer(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.is_music_writer(p_org)
    or (private.is_member(p_org)
      and private.area_level(p_org, private.area_team(p_org, 'multimedia')) in ('responsible','collaborator')), false)
$$;
revoke all on function private.is_library_writer(uuid) from public, anon;
grant execute on function private.is_library_writer(uuid) to authenticated;

-- UI gate: may the caller add songs and lyrics?
create function public.can_write_library(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_library_writer(p_org)
$$;
revoke all on function public.can_write_library(uuid) from public, anon;
grant execute on function public.can_write_library(uuid) to authenticated;

alter policy read_rows on public.songs
  using (private.can(org_id, 'read_content')
    or private.is_library_writer(org_id)
    or private.leads_any_team(org_id)
    or exists (
      select 1 from public.block_songs bs
      where bs.song_id = songs.id
        and private.block_can(bs.block_id, 'read_content')
    ));

-- One answer for the screen and the functions below.
create function public.can_read_song_library(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.can(p_org, 'read_content', null)
    or private.is_library_writer(p_org)
    or private.leads_any_team(p_org), false)
$$;
revoke all on function public.can_read_song_library(uuid) from public, anon;
grant execute on function public.can_read_song_library(uuid) to authenticated;

create or replace function public.search_song_library(
  p_org uuid,
  p_query text default '',
  p_page integer default 1,
  p_tag text default null
)
returns table(id uuid,title text,artist text,active boolean,spotify_url text,youtube_url text)
language sql stable security invoker set search_path = '' as $$
 select s.id,s.title,s.artist,s.active,s.spotify_url,s.youtube_url
 from public.songs s
 where s.org_id=p_org
 and public.can_read_song_library(p_org)
 and (p_tag is null or s.area_tag=p_tag)
 and strpos(
   translate(lower(s.title||' '||coalesce(s.artist,'')),'áéíóúüñ','aeiouun'),
   translate(lower(left(coalesce(p_query,''),200)),'áéíóúüñ','aeiouun')
 )>0
 order by s.title,s.id
 limit 51 offset ((greatest(1,least(coalesce(p_page,1),100000))-1)::bigint*50);
$$;

create or replace function public.library_song_meta(p_org uuid, p_ids uuid[])
returns table(id uuid, area_tag text, added_by_name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_read_song_library(p_org) then raise exception 'Forbidden'; end if;
  if coalesce(array_length(p_ids, 1), 0) > 100 then raise exception 'Too many ids'; end if;
  return query select s.id, s.area_tag, private.person_label(s.org_id, s.added_by) from public.songs s where s.org_id = p_org and s.id = any(p_ids);
end $$;

-- Same bodies as before; only who may load changes.
create or replace function public.add_library_song(p_org uuid, p_title text, p_artist text, p_tag text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare t text := btrim(coalesce(p_title, '')); a text := nullif(btrim(coalesce(p_artist, '')), ''); found uuid; new_id uuid;
begin
  if not private.is_library_writer(p_org) then raise exception 'Forbidden'; end if;
  if length(t) not between 1 and 200 then raise exception 'Invalid title'; end if;
  if a is not null and length(a) > 200 then raise exception 'Invalid artist'; end if;
  if p_tag is null or p_tag not in ('choir','music','both') then raise exception 'Invalid tag'; end if;
  select s.id into found from public.songs s
   where s.org_id = p_org and s.active
     and private.normalize_text(s.title) = private.normalize_text(t)
     and private.normalize_text(s.artist) = private.normalize_text(a)
   order by s.id limit 1;
  if found is not null then return found; end if;
  insert into public.songs(org_id, title, artist, area_tag, added_by) values (p_org, t, a, p_tag, auth.uid()) returning id into new_id;
  return new_id;
end $$;

create or replace function public.suggest_library_songs(p_org uuid, p_query text)
returns table(id uuid, title text, artist text, area_tag text, added_by uuid)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_library_writer(p_org) then raise exception 'Forbidden'; end if;
  if length(private.normalize_text(left(p_query, 200))) < 2 then return; end if;
  return query select s.id, s.title, s.artist, s.area_tag, s.added_by from public.songs s
   where s.org_id = p_org and s.active
     and strpos(private.normalize_text(s.title || ' ' || coalesce(s.artist, '')), private.normalize_text(left(p_query, 200))) > 0
   order by s.title, s.id limit 8;
end $$;

create or replace function public.save_song_lyrics(p_org uuid, p_song uuid, p_lyrics text) returns void
language plpgsql security definer set search_path = '' as $$
declare txt text := nullif(btrim(coalesce(p_lyrics, '')), '');
begin
  if not private.is_library_writer(p_org) then raise exception 'Forbidden'; end if;
  if txt is null or char_length(txt) > 20000 then raise exception 'Invalid lyrics'; end if;
  update public.songs set lyrics = txt where id = p_song and org_id = p_org;
  if not found then raise exception 'Invalid song'; end if;
end $$;

-- The trigger behind every lyrics write (direct updates included).
create or replace function private.guard_song_lyrics() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not private.is_library_writer(new.org_id)
    and (tg_op = 'INSERT' and new.lyrics is not null or tg_op = 'UPDATE' and new.lyrics is distinct from old.lyrics) then
    raise exception 'Forbidden';
  end if;
  return new;
end $$;
