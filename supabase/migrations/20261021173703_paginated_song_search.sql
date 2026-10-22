-- Literal, accent-insensitive search BEFORE pagination, under the caller's RLS.
create function public.search_song_library(p_org uuid,p_query text default '',p_page integer default 1)
returns table(id uuid,title text,artist text,active boolean,spotify_url text,youtube_url text)
language sql stable security invoker set search_path='' as $$
 select s.id,s.title,s.artist,s.active,s.spotify_url,s.youtube_url
 from public.songs s
 where s.org_id=p_org
 and private.can(p_org,'read_content',null)
 and strpos(
   translate(lower(s.title||' '||coalesce(s.artist,'')),'áéíóúüñ','aeiouun'),
   translate(lower(left(coalesce(p_query,''),200)),'áéíóúüñ','aeiouun')
 )>0
 order by s.title,s.id
 limit 51 offset ((greatest(1,least(coalesce(p_page,1),100000))-1)::bigint*50);
$$;
revoke all on function public.search_song_library(uuid,text,integer) from public,anon;
grant execute on function public.search_song_library(uuid,text,integer) to authenticated;
