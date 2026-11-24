-- Fase 3 de la UI en el celular: voz principal de cada canción dentro de un
-- bloque. Aditivo: la columna es opcional (null = sin voz principal), así que
-- las filas y los clientes anteriores no cambian. Mismo patrón que
-- block_parts.person_id: clave foránea compuesta (org_id, person_id) con
-- MATCH SIMPLE, por lo que un null no se valida. RLS no cambia: block_songs ya
-- lee por private.block_can y escribe por private.can(org_id,'plan'), y el
-- trigger freeze_content sigue protegiendo las revisiones publicadas.
alter table public.block_songs
  add column lead_person_id uuid,
  add constraint block_songs_lead_person_fk
    foreign key (org_id, lead_person_id) references public.people(org_id, id);
create index block_songs_lead_person_idx on public.block_songs(org_id, lead_person_id)
  where lead_person_id is not null;

-- El editor guarda y devuelve el mapa opcional `songLeads` (id de canción ->
-- id de persona), igual que `songKeys`. Las dos funciones se reescriben desde
-- su definición vigente para conservar todas las cláusulas anteriores.
do $migration$
declare definition text; patched text;
begin
  definition = pg_catalog.pg_get_functiondef('private.write_editor_revision(uuid,jsonb,jsonb,boolean)'::regprocedure);
  patched = replace(definition,
    $old$insert into public.block_songs(org_id,block_id,song_id,sort_order,musical_key) values(m.org_id,new_block_id,ref,(select count(*) from public.block_songs where block_id=new_block_id),nullif(btrim(coalesce(b->'songKeys'->>ref::text,'')),''));$old$,
    $new$if b->'songLeads'->>ref::text is not null and not exists(select 1 from public.people where id=(b->'songLeads'->>ref::text)::uuid and org_id=m.org_id) then raise exception 'Invalid song lead';end if;
 insert into public.block_songs(org_id,block_id,song_id,sort_order,musical_key,lead_person_id) values(m.org_id,new_block_id,ref,(select count(*) from public.block_songs where block_id=new_block_id),nullif(btrim(coalesce(b->'songKeys'->>ref::text,'')),''),(b->'songLeads'->>ref::text)::uuid);$new$);
  if patched = definition then raise exception 'Expected block_songs insert not found'; end if;
  execute patched;

  definition = pg_catalog.pg_get_functiondef('private.editor_snapshot(uuid,uuid)'::regprocedure);
  patched = replace(definition, '''songKeys'',coalesce(',
    '''songLeads'',coalesce((select jsonb_object_agg(song_id,lead_person_id) from public.block_songs where block_id=b.id and lead_person_id is not null),''{}''),''songKeys'',coalesce(');
  if patched = definition then raise exception 'Expected snapshot songKeys not found'; end if;
  execute patched;
end
$migration$;
