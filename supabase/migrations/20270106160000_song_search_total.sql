-- Canciones: páginas de 10 con «1–10 de 120» (decisión del 10/12/2026). La
-- búsqueda no devolvía el total, así que la pantalla solo podía contar la página.
--
-- Se agrega la columna `total` con `count(*) over()`: cuenta sobre los MISMOS
-- filtros dentro de la misma consulta (sin una segunda función que se
-- desincronice) y antes del `limit`. Mismos parámetros, mismas filas, mismo
-- orden y mismos permisos; solo cambia el tipo de retorno, por eso hay que
-- re-crear la función. Quien la llama sin conocer la columna nueva la ignora, y la
-- pantalla nueva sin la columna muestra la paginación sin «de N».
--
-- Reversión: re-crear la función con el cuerpo de 20261230100000.

drop function public.search_song_library(uuid,text,integer,text,text[],text,text);

create function public.search_song_library(
  p_org uuid,
  p_query text default '',
  p_page integer default 1,
  p_tag text default null,
  p_tags text[] default null,
  p_lyrics text default null,
  p_artist text default null
)
returns table(id uuid,title text,artist text,active boolean,spotify_url text,youtube_url text,total bigint)
language sql stable security invoker set search_path = '' as $$
 select s.id,s.title,s.artist,s.active,s.spotify_url,s.youtube_url,count(*) over() as total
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
