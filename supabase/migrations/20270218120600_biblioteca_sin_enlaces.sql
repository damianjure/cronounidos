-- Biblioteca de canciones (plan UI/UX, tanda 6, 17/12/2026): chips «Sin letra N» y
-- «Sin enlaces N» sobre la lista. «Sin letra» ya era un filtro (`p_lyrics`);
-- «Sin enlaces» no existía, así que se agrega:
--
--   1. `search_song_library` suma `p_links` ('with' | 'without'; sin valor = sin
--      filtro). Una canción «sin enlaces» no tiene Spotify ni YouTube, que son los
--      que muestra el ▶ de la fila. Mismos parámetros anteriores, mismo orden,
--      mismas filas y mismos permisos: toda llamada vieja responde igual.
--      Cambia la lista de parámetros, por eso hay que re-crear la función.
--   2. `library_song_gaps(p_org)` devuelve cuántas canciones no tienen letra y
--      cuántas no tienen enlaces, para los números de los chips, sin traer filas.
--      Con el mismo permiso de lectura de la biblioteca; sin permiso devuelve ceros.
--
-- Reversión: re-crear `search_song_library` con el cuerpo de 20270106160000 y
--   drop function public.library_song_gaps(uuid);

-- `if exists` en las dos firmas: se puede aplicar dos veces (ver
-- tests/integration/codigos-error-contrato.test.ts).
drop function if exists public.search_song_library(uuid,text,integer,text,text[],text,text);
drop function if exists public.search_song_library(uuid,text,integer,text,text[],text,text,text);

create function public.search_song_library(
  p_org uuid,
  p_query text default '',
  p_page integer default 1,
  p_tag text default null,
  p_tags text[] default null,
  p_lyrics text default null,
  p_artist text default null,
  p_links text default null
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
revoke all on function public.search_song_library(uuid,text,integer,text,text[],text,text,text) from public,anon;
grant execute on function public.search_song_library(uuid,text,integer,text,text[],text,text,text) to authenticated;

create or replace function public.library_song_gaps(p_org uuid)
returns table(without_lyrics bigint, without_links bigint)
language sql stable security invoker set search_path = '' as $$
 select
   count(*) filter (where btrim(coalesce(s.lyrics,''))='') as without_lyrics,
   count(*) filter (where btrim(coalesce(s.spotify_url,''))='' and btrim(coalesce(s.youtube_url,''))='') as without_links
 from public.songs s
 where s.org_id=p_org
 and public.can_read_song_library(p_org);
$$;
revoke all on function public.library_song_gaps(uuid) from public,anon;
grant execute on function public.library_song_gaps(uuid) to authenticated;
