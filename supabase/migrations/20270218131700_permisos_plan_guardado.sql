-- Speed only: the same answers, with less work per row (26/12/2026).
--
-- 1) `private.can` and `private.is_member` run once per row in almost every
--    access rule. A `language sql` function that is SECURITY DEFINER cannot be
--    inlined, so Postgres plans it again on each call; plpgsql keeps the plan for
--    the whole connection. Same expression, owner, grants and volatility.
-- 2) The song library asked for the same permission once per song, and the rule
--    on `songs` asked for it again. The two functions now ask once and read the
--    table directly. `can_read_song_library` is the part of the rule on `songs`
--    that covers the whole library, so whoever passes it already saw every song,
--    and whoever does not gets nothing, as before.
--    They no longer go through the rule on `songs`: whoever tightens that rule
--    has to tighten `can_read_song_library` too.
--
-- Reverse: recreate the four functions as they were in foundation,
-- library_search_filters and biblioteca_sin_enlaces.

create or replace function private.is_member(p_org uuid) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  return (
    select auth.uid() is not null and exists(
      select 1 from public.memberships m
      join public.profiles p on p.user_id = m.user_id
      where m.org_id = p_org and m.user_id = auth.uid()
        and m.status = 'approved' and p.approved_at is not null)
  );
end $$;

create or replace function private.can(
  p_org uuid, p_permission public.permission_action, p_team uuid default null
) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  return (
    select private.is_member(p_org) and exists(
      select 1 from public.permission_grants g
      where g.org_id = p_org and g.subject_user_id = auth.uid()
        and ((g.permission = 'administer' and g.team_id is null)
          or (g.permission = p_permission
            and (g.team_id is null or (p_team is not null and g.team_id = p_team)))))
  );
end $$;

create or replace function public.search_song_library(
  p_org uuid, p_query text default '', p_page integer default 1,
  p_tag text default null, p_tags text[] default null, p_lyrics text default null,
  p_artist text default null, p_links text default null
) returns table(id uuid, title text, artist text, active boolean,
  spotify_url text, youtube_url text, total bigint)
language sql stable security definer set search_path = '' as $$
 select s.id,s.title,s.artist,s.active,s.spotify_url,s.youtube_url,count(*) over() as total
 from public.songs s
 where s.org_id=p_org
 and (select auth.uid() is not null and public.can_read_song_library(p_org))
 and (p_tag is null or s.area_tag=p_tag)
 and (p_tags is null or s.area_tag=any(p_tags))
 and (p_lyrics is null
   or (p_lyrics='with' and btrim(coalesce(s.lyrics,''))<>'')
   or (p_lyrics='without' and btrim(coalesce(s.lyrics,''))=''))
 and (p_links is null
   or (p_links='with' and (btrim(coalesce(s.spotify_url,''))<>'' or btrim(coalesce(s.youtube_url,''))<>''))
   or (p_links='without' and btrim(coalesce(s.spotify_url,''))='' and btrim(coalesce(s.youtube_url,''))=''))
 and (p_artist is null
   or translate(lower(btrim(coalesce(s.artist,''))),'áéíóúüñ','aeiouun')
    = translate(lower(btrim(left(p_artist,200))),'áéíóúüñ','aeiouun'))
 and strpos(
   translate(lower(s.title||' '||coalesce(s.artist,'')),'áéíóúüñ','aeiouun'),
   translate(lower(left(coalesce(p_query,''),200)),'áéíóúüñ','aeiouun')
 )>0
 order by s.title,s.id
 limit 51 offset ((greatest(1,least(coalesce(p_page,1),100000))-1)::bigint*50);
$$;

create or replace function public.library_song_artists(p_org uuid)
returns table(artist text)
language sql stable security definer set search_path = '' as $$
 select min(btrim(s.artist)) as artist
 from public.songs s
 where s.org_id=p_org
 and (select auth.uid() is not null and public.can_read_song_library(p_org))
 and btrim(coalesce(s.artist,''))<>''
 group by translate(lower(btrim(s.artist)),'áéíóúüñ','aeiouun')
 order by 1
 limit 500;
$$;
