-- Library search filters (acortar-pantallas T5): several tags at once (so «both»
-- songs show under Música and under Coro), with or without lyrics, and one
-- performer. Additive: p_tag keeps its exact-match meaning; every new
-- parameter defaults to «no filter», so existing calls answer as before.
drop function public.search_song_library(uuid,text,integer,text);

create function public.search_song_library(
  p_org uuid,
  p_query text default '',
  p_page integer default 1,
  p_tag text default null,
  p_tags text[] default null,
  p_lyrics text default null,
  p_artist text default null
)
returns table(id uuid,title text,artist text,active boolean,spotify_url text,youtube_url text)
language sql stable security invoker set search_path = '' as $$
 select s.id,s.title,s.artist,s.active,s.spotify_url,s.youtube_url
 from public.songs s
 where s.org_id=p_org
 and public.can_read_song_library(p_org)
 and (p_tag is null or s.area_tag=p_tag)
 and (p_tags is null or s.area_tag=any(p_tags))
 and (p_lyrics is null
   or (p_lyrics='with' and btrim(coalesce(s.lyrics,''))<>'')
   or (p_lyrics='without' and btrim(coalesce(s.lyrics,''))=''))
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
revoke all on function public.search_song_library(uuid,text,integer,text,text[],text,text) from public,anon;
grant execute on function public.search_song_library(uuid,text,integer,text,text[],text,text) to authenticated;

-- The performers the filter offers: same visibility as the search itself.
create function public.library_song_artists(p_org uuid)
returns table(artist text)
language sql stable security invoker set search_path = '' as $$
 select min(btrim(s.artist)) as artist
 from public.songs s
 where s.org_id=p_org
 and public.can_read_song_library(p_org)
 and btrim(coalesce(s.artist,''))<>''
 group by translate(lower(btrim(s.artist)),'áéíóúüñ','aeiouun')
 order by 1
 limit 500;
$$;
revoke all on function public.library_song_artists(uuid) from public,anon;
grant execute on function public.library_song_artists(uuid) to authenticated;
