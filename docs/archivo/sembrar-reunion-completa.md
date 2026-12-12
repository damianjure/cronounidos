# Reunión completa de prueba (base local)

Archivado el 12/12/2026. Datos ficticios; solo para la base local. Para usarlo, guardar el bloque como `scripts/sembrar-reunion-completa.sql`.

```sql
-- Reunión completa de prueba para la base LOCAL (datos ficticios, org `pasada-android`).
-- Pre-reunión, Alabanza con 5 canciones, Especial › Coro (subactividad), Santa Cena con
-- subgrupo (subactividad) y Cierre. Nivel único de anidación: un bloque tiene
-- subactividades en paralelo y partes en serie (que deben sumar la duración del bloque),
-- pero una subactividad no tiene hijas.
-- Uso: docker exec -i supabase_db_cronounidos psql -U postgres -v ON_ERROR_STOP=1 < scripts/sembrar-reunion-completa.sql
begin;
select set_config('request.jwt.claim.sub','2f3e6950-510d-462e-a3b6-480c1887cf7f',true);
set local role authenticated;
create or replace function pg_temp.blk(p_name text, p_secs int, p_type uuid, p_team uuid,
  p_songs uuid[] default '{}', p_subs jsonb default '[]', p_parts jsonb default '[]') returns jsonb
language sql as $$
  select jsonb_build_object('id',null,'clientKey',gen_random_uuid(),'blockTypeId',p_type,'teamId',p_team,
    'name',p_name,'durationSeconds',p_secs,'visibility','public','kind','activity','notes','','liveNote','',
    'fieldSchema','[]'::jsonb,'customFields','{}'::jsonb,'songIds',to_jsonb(p_songs),'songKeys','{}'::jsonb,
    'songLeads','{}'::jsonb,'announcementIds','[]'::jsonb,'messageIds','[]'::jsonb,'resourceIds','[]'::jsonb,
    'responsibles','[]'::jsonb,'guests','[]'::jsonb,'parts',p_parts,'subactivities',p_subs)
$$;
create or replace function pg_temp.sub(p_title text, p_off int, p_secs int, p_team uuid) returns jsonb
language sql as $$
  select jsonb_build_object('clientKey',gen_random_uuid(),'title',p_title,'teamId',p_team,'personId',null,
    'offsetSeconds',p_off,'durationSeconds',p_secs,'notes','','fieldSchema','[]'::jsonb,'customFields','{}'::jsonb)
$$;
do $$
declare
  org constant uuid := '136b49ec-5b35-4d22-809f-77acef7e25c5';
  musica constant uuid := 'bd9c1e34-5624-4597-b48e-c58077812bbf';
  sonido constant uuid := '6cbb7f23-6530-4a92-845f-fa6944cda4be';
  programa constant uuid := '7f4b9871-98ae-47e2-9fe0-c04e0e0ea3b7';
  ninos constant uuid := '6990fce9-49e7-4b69-8fb0-57bc50e3811a';
  s uuid[]; snap jsonb; mid uuid; ver int; blocks jsonb;
begin
  select array_agg(id) into s from (select id from public.songs where org_id=org order by title limit 5) x;
  snap := public.create_editor_meeting(org, jsonb_build_object('title','Reunión completa de prueba',
    'date',(current_date + 7)::text,'startLocalTime','10:00','timezone','America/Argentina/Buenos_Aires',
    'meetingTypeId','12d64373-b4e7-4dfb-9865-70448977d305','seriesId',null), null);
  mid := coalesce(snap->>'meetingId', snap->>'id')::uuid; ver := (snap->>'version')::int;
  blocks := jsonb_build_array(
    pg_temp.blk('Pre-reunión', 900, null, programa, '{}', '[]',
      jsonb_build_array(
        jsonb_build_object('clientKey',gen_random_uuid(),'title','Oración del equipo','personId',null,'durationSeconds',300,'note','','areaNotes','{}'::jsonb),
        jsonb_build_object('clientKey',gen_random_uuid(),'title','Prueba de sonido','personId',null,'durationSeconds',600,'note','','areaNotes','{}'::jsonb))),
    pg_temp.blk('Alabanza', 1500, '05f3c7d8-a437-41a9-9ea4-6d4a4b5501fa', musica, s),
    pg_temp.blk('Especial', 600, null, musica, '{}',
      jsonb_build_array(pg_temp.sub('Coro', 0, 600, musica))),
    pg_temp.blk('Santa Cena', 900, '738f327e-60dd-41f4-8610-122f327471d1', programa, '{}',
      jsonb_build_array(pg_temp.sub('Subgrupo: distribución', 0, 600, ninos))),
    pg_temp.blk('Cierre', 300, null, programa));
  perform public.save_editor_snapshot(mid, ver, jsonb_build_object('title','Reunión completa de prueba',
    'date',(current_date + 7)::text,'startLocalTime','10:00','timezone','America/Argentina/Buenos_Aires',
    'meetingTypeId','12d64373-b4e7-4dfb-9865-70448977d305','seriesId',null), blocks);
  raise notice 'Reunión creada: %', mid;
end $$;
commit;

```
