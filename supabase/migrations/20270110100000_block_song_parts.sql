-- Canciones dentro de una parte (12/12/2026, propietario): una canción del
-- bloque puede quedar asignada a una de sus partes («Especial › Coro › canción
-- del coro»). La canción sigue siendo del bloque (block_id): la Alabanza, la
-- biblioteca y el vivo la ven igual que antes. `part_client_key` solo dice en
-- qué parte se toca; no hay clave foránea porque las partes se reescriben en
-- cada revisión y se identifican por su client_key.
alter table public.block_songs add column if not exists part_client_key uuid;

do $do$
declare fid oid; def text; patched text;
begin
  -- Lectura: songParts = { songId: partClientKey }.
  select p.oid into fid from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and p.proname = 'editor_snapshot';
  if fid is null then raise exception 'editor_snapshot: function not found'; end if;
  def := pg_catalog.pg_get_functiondef(fid);
  if position($q$'songParts'$q$ in def) = 0 then
    patched := replace(def,
      $a$'songKeys',coalesce((select jsonb_object_agg(song_id,musical_key) from public.block_songs where block_id=b.id and musical_key is not null),'{}'),$a$,
      $a$'songKeys',coalesce((select jsonb_object_agg(song_id,musical_key) from public.block_songs where block_id=b.id and musical_key is not null),'{}'),'songParts',coalesce((select jsonb_object_agg(song_id,part_client_key) from public.block_songs where block_id=b.id and part_client_key is not null),'{}'),$a$);
    if patched = def then raise exception 'editor_snapshot: anchor not found'; end if;
    execute patched;
  end if;

  -- Escritura: guarda la parte de cada canción y suelta las que apuntan a una
  -- parte que ya no existe (se borró la parte): quedan como canción del bloque.
  select p.oid into fid from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and p.proname = 'write_editor_revision';
  if fid is null then raise exception 'write_editor_revision: function not found'; end if;
  def := pg_catalog.pg_get_functiondef(fid);
  if position($q$part_client_key$q$ in def) = 0 then
    patched := replace(def,
      $a$insert into public.block_songs(org_id,block_id,song_id,sort_order,musical_key,lead_person_id) values(m.org_id,new_block_id,ref,(select count(*) from public.block_songs where block_id=new_block_id),nullif(btrim(coalesce(b->'songKeys'->>ref::text,'')),''),(b->'songLeads'->>ref::text)::uuid);$a$,
      $a$insert into public.block_songs(org_id,block_id,song_id,sort_order,musical_key,lead_person_id,part_client_key) values(m.org_id,new_block_id,ref,(select count(*) from public.block_songs where block_id=new_block_id),nullif(btrim(coalesce(b->'songKeys'->>ref::text,'')),''),(b->'songLeads'->>ref::text)::uuid,(b->'songParts'->>ref::text)::uuid);$a$);
    if patched = def then raise exception 'write_editor_revision: song anchor not found'; end if;
    def := patched;
    patched := replace(def,
      $a$if part_index>0 and part_total<>(b->>'durationSeconds')::integer then raise exception 'Invalid parts';end if;$a$,
      $a$if part_index>0 and part_total<>(b->>'durationSeconds')::integer then raise exception 'Invalid parts';end if;
 update public.block_songs bs set part_client_key=null where bs.block_id=new_block_id and bs.part_client_key is not null and not exists(select 1 from public.block_parts bp where bp.block_id=new_block_id and bp.client_key=bs.part_client_key);$a$);
    if patched = def then raise exception 'write_editor_revision: parts anchor not found'; end if;
    execute patched;
  end if;
end
$do$;
