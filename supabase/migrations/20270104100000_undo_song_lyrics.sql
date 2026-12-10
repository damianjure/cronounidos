-- Deshacer letras (decisión del propietario, 10/12/2026, tanda 2). Restaura la
-- letra anterior a partir de private.song_lyrics_history. Aditiva.
--   · Solo quien hoy puede escribir letras (private.is_library_writer).
--   · El deshacer es en sí un cambio registrado: pasa por el mismo disparador que
--     toda corrección (historial, copia de la reunión compartida, revisión de
--     Multimedia, avisos) y queda marcado con `undoes_id` para que el Historial
--     lo muestre como «deshizo».
--   · Si la letra actual ya no es la que dejó esa entrada, avisa
--     («Lyrics changed since», 40001) en vez de pisar el cambio de otra persona.
--     Solo se deshace la entrada más reciente de la canción.
alter table private.song_lyrics_history
  add column undoes_id uuid references private.song_lyrics_history(id) on delete set null;
create index song_lyrics_history_undoes on private.song_lyrics_history(undoes_id) where undoes_id is not null;

create function public.undo_song_lyrics(p_org uuid, p_entry uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare h private.song_lyrics_history; s public.songs;
begin
  if auth.uid() is null or not private.is_library_writer(p_org) then raise exception 'Forbidden'; end if;
  select * into h from private.song_lyrics_history where id = p_entry and org_id = p_org;
  if h.id is null then raise exception 'Invalid entry'; end if;
  select * into s from public.songs where id = h.song_id and org_id = p_org for update;
  if s.id is null then raise exception 'Invalid song'; end if;
  -- Only the newest entry of the song: matching by text alone would let an old
  -- entry (A→B … B→A … A→B) skip the changes in between.
  if s.lyrics is distinct from h.new_lyrics or h.id is distinct from (
    select x.id from private.song_lyrics_history x where x.song_id = s.id order by x.changed_at desc, x.id limit 1) then
    raise exception 'Lyrics changed since' using errcode = '40001';
  end if;
  if h.previous_lyrics is not distinct from s.lyrics then raise exception 'Nothing to undo'; end if;
  update public.songs set lyrics = h.previous_lyrics where id = s.id;
  -- The row the trigger just wrote is this song's newest one (clock_timestamp);
  -- the song row is locked above, so nobody else can write one in between.
  update private.song_lyrics_history set undoes_id = h.id
   where id = (select x.id from private.song_lyrics_history x where x.song_id = s.id order by x.changed_at desc, x.id limit 1);
end $$;

-- The entries of a song for a library writer, newest first (at most 50, each with
-- both texts). `canUndo`: it is the newest entry and the song still has its lyrics.
create function public.list_song_lyrics_history(p_org uuid, p_song uuid, p_limit integer default 20) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare cur text; found_song boolean;
begin
  if auth.uid() is null or not private.is_library_writer(p_org) then raise exception 'Forbidden'; end if;
  select s.lyrics, true into cur, found_song from public.songs s where s.id = p_song and s.org_id = p_org;
  if found_song is not true then raise exception 'Invalid song'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'id', e.id, 'at', e.changed_at, 'actorId', e.changed_by, 'actorName', p.display_name,
        'previous', e.previous_lyrics, 'new', e.new_lyrics, 'isUndo', e.undoes_id is not null,
        'canUndo', e.new_lyrics is not distinct from cur
          and e.id = (select x.id from private.song_lyrics_history x where x.song_id = p_song order by x.changed_at desc, x.id limit 1))
        order by e.changed_at desc, e.id)
      from (select * from private.song_lyrics_history h
             where h.song_id = p_song and h.org_id = p_org
             order by h.changed_at desc, h.id limit least(greatest(coalesce(p_limit, 20), 1), 50)) e
      left join public.profiles p on p.user_id = e.changed_by), '[]'::jsonb);
end $$;

revoke all on function public.undo_song_lyrics(uuid, uuid), public.list_song_lyrics_history(uuid, uuid, integer) from public, anon;
grant execute on function public.undo_song_lyrics(uuid, uuid), public.list_song_lyrics_history(uuid, uuid, integer) to authenticated;

-- Historial: la corrección deshecha se cuenta aparte («lyrics_undone»).
do $migration$
declare definition text; patched text;
begin
  definition := pg_get_functiondef('public.action_history(uuid,uuid,text,uuid,timestamptz,timestamptz,integer,integer)'::regprocedure);
  patched := replace(definition, '''lyrics'', ''lyrics_changed'',',
    '''lyrics'', case when h.undoes_id is not null then ''lyrics_undone'' else ''lyrics_changed'' end,');
  if patched = definition then raise exception 'Expected lyrics history block not found'; end if;
  execute patched;
end $migration$;
