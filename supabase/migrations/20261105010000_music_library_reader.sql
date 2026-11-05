-- FB-E-02: the Música team (Responsable and Colabora) can read the shared
-- song library. Private chords/notes remain guarded by song_private RLS.
alter policy read_rows on public.songs
  using (private.can(org_id, 'read_content')
    or private.is_music_writer(org_id)
    or exists (
      select 1 from public.block_songs bs
      where bs.song_id = songs.id
        and private.block_can(bs.block_id, 'read_content')
    ));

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
 and (private.can(p_org,'read_content',null) or private.is_music_writer(p_org))
 and (p_tag is null or s.area_tag=p_tag)
 and strpos(
   translate(lower(s.title||' '||coalesce(s.artist,'')),'áéíóúüñ','aeiouun'),
   translate(lower(left(coalesce(p_query,''),200)),'áéíóúüñ','aeiouun')
 )>0
 order by s.title,s.id
 limit 51 offset ((greatest(1,least(coalesce(p_page,1),100000))-1)::bigint*50);
$$;
