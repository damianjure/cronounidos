-- Filter the song library by tag BEFORE pagination, so a page is never a
-- filtered slice of an unfiltered one. Same access rule as before (invoker,
-- read_content); a null tag keeps the old behavior and the three-argument
-- call still resolves through the default.
drop function public.search_song_library(uuid,text,integer);
create function public.search_song_library(p_org uuid,p_query text default '',p_page integer default 1,p_tag text default null)
returns table(id uuid,title text,artist text,active boolean,spotify_url text,youtube_url text)
language sql stable security invoker set search_path='' as $$
 select s.id,s.title,s.artist,s.active,s.spotify_url,s.youtube_url
 from public.songs s
 where s.org_id=p_org
 and private.can(p_org,'read_content',null)
 and (p_tag is null or s.area_tag=p_tag)
 and strpos(
   translate(lower(s.title||' '||coalesce(s.artist,'')),'áéíóúüñ','aeiouun'),
   translate(lower(left(coalesce(p_query,''),200)),'áéíóúüñ','aeiouun')
 )>0
 order by s.title,s.id
 limit 51 offset ((greatest(1,least(coalesce(p_page,1),100000))-1)::bigint*50);
$$;
revoke all on function public.search_song_library(uuid,text,integer,text) from public,anon;
grant execute on function public.search_song_library(uuid,text,integer,text) to authenticated;
