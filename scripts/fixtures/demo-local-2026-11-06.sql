-- SOLO LOCAL (Supabase en Docker, proyecto cronounidos-ux-audit). Datos sintéticos de demostración.
-- NO es una migración, NO se corre contra la base remota/linked. Letras inventadas para la demo.
-- Idempotente: se puede reaplicar. Completa lo que ya existe en vez de duplicarlo:
--   * equipo «Intercesión» con 2 roles y 4 personas ficticias
--   * letras, BPM, etiqueta y enlaces de ejemplo para las 8 canciones existentes + 4 canciones nuevas
--   * programa BORRADOR «Culto de domingo · 22 de noviembre» completado (bloques, puestos, asignaciones, canciones, notas)
--   * programa PUBLICADO «Culto de domingo · 15 de noviembre» con enlaces y notas por bloque
-- Aplicar: docker exec -i supabase_db_cronounidos-ux-audit psql -U postgres -v ON_ERROR_STOP=1 < scripts/fixtures/demo-local-2026-11-06.sql
begin;

-- 1) Equipo, roles y personas -------------------------------------------------
insert into public.teams(id,org_id,name) values
 ('10000000-0000-4000-8000-000000000211','10000000-0000-4000-8000-000000000001','Intercesión')
on conflict do nothing;
insert into public.roles(id,org_id,team_id,name) values
 ('10000000-0000-4000-8000-000000000311','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000211','Líder de intercesión'),
 ('10000000-0000-4000-8000-000000000312','10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000211','Intercesor')
on conflict do nothing;
insert into public.people(id,org_id,first_name,last_name) values
 ('10000000-0000-4000-8000-000000000111','10000000-0000-4000-8000-000000000001','Carolina','Vera'),
 ('10000000-0000-4000-8000-000000000112','10000000-0000-4000-8000-000000000001','Gonzalo','Pereyra'),
 ('10000000-0000-4000-8000-000000000113','10000000-0000-4000-8000-000000000001','Marina','Lozano'),
 ('10000000-0000-4000-8000-000000000114','10000000-0000-4000-8000-000000000001','Hernán','Cabral')
on conflict do nothing;
insert into public.team_memberships(org_id,team_id,person_id)
select '10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000211',p
from unnest(array['10000000-0000-4000-8000-000000000111','10000000-0000-4000-8000-000000000112',
                  '10000000-0000-4000-8000-000000000113','10000000-0000-4000-8000-000000000114']::uuid[]) p
where not exists (select 1 from public.team_memberships m
                  where m.team_id='10000000-0000-4000-8000-000000000211' and m.person_id=p) on conflict (team_id,person_id) do nothing;

-- 2) Canciones: letra, BPM, etiqueta y enlaces de ejemplo -------------------------
insert into public.songs(id,org_id,title,artist,active)
select v.id::uuid,'10000000-0000-4000-8000-000000000001',v.title,v.artist,true
from (values
 ('10000000-0000-4000-8000-000000000611','Luz en la mañana','Coro de ejemplo'),
 ('10000000-0000-4000-8000-000000000612','Casa de paz','Artista ficticio'),
 ('10000000-0000-4000-8000-000000000613','Caminaré contigo','Banda de prueba'),
 ('10000000-0000-4000-8000-000000000614','Ofrenda de gratitud','Coro de ejemplo')
) v(id,title,artist)
where not exists (select 1 from public.songs s where s.id=v.id::uuid or s.title=v.title);

update public.songs s set
 lyrics=d.lyrics, bpm=d.bpm, area_tag=d.tag,
 spotify_url='https://open.spotify.com/track/'||substr(md5(d.slug),1,22),
 youtube_url='https://www.youtube.com/watch?v='||substr(md5('yt'||d.slug),1,11),
 lyrics_url='https://letras.example.org/demo/'||d.slug
from (values
 ('Canción de prueba','cancion-de-prueba',72,'music',$l$Verso 1
Esta es una canción de prueba
para ensayar con calma el repertorio.
Cada línea es inventada
y sirve solo para la demostración.

Coro
Cantamos juntos, sin apuro,
la letra cabe en la pantalla.$l$),
 ('Melodía de ejemplo','melodia-de-ejemplo',80,'music',$l$Verso 1
Una melodía sencilla
despierta la mañana,
las voces se acomodan
y el salón se llena de calma.

Coro
Melodía, melodía,
llévanos a casa.$l$),
 ('Grande es tu fidelidad','grande-es-tu-fidelidad',68,'choir',$l$Verso 1
Cada amanecer trae algo nuevo,
la mesa puesta, la puerta abierta.
Nada se pierde en el camino
si se camina en compañía.

Coro
Grande, grande es la fidelidad,
firme como el río que no se detiene.$l$),
 ('Sobre toda la tierra','sobre-toda-la-tierra',76,'choir',$l$Verso 1
Sobre toda la tierra se oye un canto,
de los cerros a la orilla del mar.
Los pueblos se levantan sin miedo
y aprenden a cantar.

Coro
Sobre toda la tierra, un solo canto,
una sola voz.$l$),
 ('Santo, santo','santo-santo',64,'both',$l$Verso 1
Santo, santo, dice la mañana,
santo, santo, el viento al pasar.
El silencio también es una alabanza
cuando no hay nada más que decir.

Coro
Santo, santo, santo,
todo lo creado lo dirá.$l$),
 ('Tu presencia basta','tu-presencia-basta',70,'music',$l$Verso 1
No hace falta mucho para empezar:
una voz, una guitarra, un lugar.
Si estás cerca, la prisa se va
y el corazón vuelve a respirar.

Coro
Tu presencia basta,
tu presencia basta hoy.$l$),
 ('Cantaré de tu amor','cantare-de-tu-amor',84,'choir',$l$Verso 1
Cantaré de tu amor en la tarde,
cantaré cuando llegue la noche.
Con las manos abiertas y livianas
recordaré cada favor.

Coro
Cantaré, cantaré,
mientras tenga voz.$l$),
 ('Mi esperanza está en ti','mi-esperanza-esta-en-ti',66,'music',$l$Verso 1
Cuando el camino se hace largo
y el cansancio pesa en los hombros,
descanso en una promesa sencilla:
no estoy solo en este viaje.

Coro
Mi esperanza está en ti,
mi esperanza está en ti.$l$),
 ('Luz en la mañana','luz-en-la-manana',92,'both',$l$Verso 1
Luz en la mañana sobre la ciudad,
las ventanas se abren una a una.
Se oye el pan, se oye la calle,
empieza otro día para dar gracias.

Coro
Luz, luz en la mañana,
nos llamas por el nombre.$l$),
 ('Casa de paz','casa-de-paz',74,'choir',$l$Verso 1
Hay una casa con la mesa larga,
donde caben todos los que llegan.
Se comparte el pan y la palabra
y nadie se queda afuera.

Coro
Casa de paz, casa de paz,
abierta a quien quiera entrar.$l$),
 ('Caminaré contigo','caminare-contigo',78,'music',$l$Verso 1
Caminaré contigo por la calle
y por el campo, bajo el sol y la lluvia.
Si el paso se hace lento,
iremos juntos hasta el final.

Coro
Caminaré contigo,
no me soltaré de tu mano.$l$),
 ('Ofrenda de gratitud','ofrenda-de-gratitud',60,'choir',$l$Verso 1
Traemos lo que tenemos,
poco o mucho, con las manos limpias.
No es el tamaño lo que importa
sino el corazón al darlo.

Coro
Gracias, gracias,
esta es nuestra ofrenda.$l$)
) d(title,slug,bpm,tag,lyrics)
where s.title=d.title and s.org_id='10000000-0000-4000-8000-000000000001' and s.lyrics is null;

-- 3) Programa BORRADOR: «Culto de domingo · 22 de noviembre» ----------------------------
do $draft$
declare
 m constant uuid := 'edbec3a6-a2d8-4f0b-bbdf-7a66c801b1af';
 org constant uuid := '10000000-0000-4000-8000-000000000001';
 rev uuid;
 worship constant uuid := 'c62f3401-5b69-43e9-91c6-b2145986d194';
begin
 select draft_revision_id into rev from public.meetings where id=m and status='draft';
 if rev is null then raise notice 'borrador no encontrado, se omite'; return; end if;

 -- Bloques que faltan (el borrador trae Prueba de sonido, Bienvenida, Alabanza y Anuncios)
 insert into public.meeting_blocks(id,org_id,revision_id,block_type_id,team_id,sort_order,name,duration_seconds,visibility,type_version,field_schema_snapshot,client_key,kind)
 select v.id::uuid,org,rev,v.bt::uuid,v.team::uuid,v.ord,v.nm,v.dur,v.vis,1,'[]'::jsonb,v.ck::uuid,'activity'
 from (values
  ('10000000-0000-4000-8000-0000000007a1','10000000-0000-4000-8000-000000000502','10000000-0000-4000-8000-000000000211',4,'Oración',300,'public','10000000-0000-4000-8000-0000000007b1'),
  ('10000000-0000-4000-8000-0000000007a2','10000000-0000-4000-8000-000000000504','58236321-2d7c-460f-a3c1-2b062adba5f6',5,'Ofrendas',300,'public','10000000-0000-4000-8000-0000000007b2'),
  ('10000000-0000-4000-8000-0000000007a3','10000000-0000-4000-8000-000000000507','79949de2-72d6-4ece-9f93-2d60a4889141',6,'Mensaje',2100,'public','10000000-0000-4000-8000-0000000007b3'),
  ('10000000-0000-4000-8000-0000000007a4','10000000-0000-4000-8000-000000000508','79949de2-72d6-4ece-9f93-2d60a4889141',7,'Cierre',300,'public','10000000-0000-4000-8000-0000000007b4')
 ) v(id,bt,team,ord,nm,dur,vis,ck)
 where not exists (select 1 from public.meeting_blocks b where b.revision_id=rev and b.name=v.nm);

 -- Puestos requeridos (los mismos del programa publicado + Intercesión)
 insert into public.meeting_required_positions(org_id,meeting_id,team_id,role_id,priority,quantity_index)
 select org,m,v.team::uuid,v.role::uuid,v.pr::public.position_priority,v.q
 from (values
  ('d073c49d-9200-4a6c-afa5-96146eff1915','f9186eb2-5c99-4207-9d42-03ce611731a5','critical',1),
  ('d073c49d-9200-4a6c-afa5-96146eff1915','2cec8fd4-2a38-4763-abe7-69e6f5db6efb','required',1),
  ('d073c49d-9200-4a6c-afa5-96146eff1915','2cec8fd4-2a38-4763-abe7-69e6f5db6efb','required',2),
  ('d073c49d-9200-4a6c-afa5-96146eff1915','947a1d97-9cf3-44a2-8c03-5529ac9089ef','optional',1),
  ('2827df30-af9f-45b5-8b2f-3b7ddd079a3f','618c7fe3-cef5-40d3-9f73-38ef2d11148f','critical',1),
  ('d3578e66-76e8-4662-8d31-02dbe54358e4','14c7d42f-b5d3-433e-bd6c-1039cb699151','critical',1),
  ('10000000-0000-4000-8000-000000000201','c45c16ce-e719-4b6c-abb7-a88db8bde993','required',1),
  ('58236321-2d7c-460f-a3c1-2b062adba5f6','c477956b-bd03-45d7-8998-04225640178b','required',1),
  ('79949de2-72d6-4ece-9f93-2d60a4889141','91f1cafd-1b5a-4225-afbf-1c30acb63e9a','critical',1),
  ('79949de2-72d6-4ece-9f93-2d60a4889141','a0500170-233c-4194-8e71-909aca6c1194','critical',1),
  ('10000000-0000-4000-8000-000000000211','10000000-0000-4000-8000-000000000311','required',1)
 ) v(team,role,pr,q)
 where not exists (select 1 from public.meeting_required_positions r
   where r.meeting_id=m and r.team_id=v.team::uuid and r.role_id=v.role::uuid and r.quantity_index=v.q);

 -- Canción extra en el bloque de alabanza
 insert into public.block_songs(org_id,block_id,song_id,sort_order,musical_key)
 select org,worship,s.id,3,'G' from public.songs s
 where s.title='Tu presencia basta' and not exists (select 1 from public.block_songs x where x.block_id=worship and x.song_id=s.id);
 update public.block_songs set musical_key='D' where block_id=worship and sort_order=0 and musical_key is null;
 update public.block_songs set musical_key='A' where block_id=worship and sort_order=1 and musical_key is null;
 update public.block_songs set musical_key='E' where block_id=worship and sort_order=2 and musical_key is null;

 -- Asignaciones de los bloques nuevos y del Mensaje
 insert into public.assignments(org_id,meeting_id,block_id,person_id,status,team_id,role_id)
 select org,m,b.id,v.person::uuid,'pending'::public.confirmation_status,v.team::uuid,v.role::uuid
 from (values
  ('Oración','10000000-0000-4000-8000-000000000111','10000000-0000-4000-8000-000000000211','10000000-0000-4000-8000-000000000311'),
  ('Oración','10000000-0000-4000-8000-000000000112','10000000-0000-4000-8000-000000000211','10000000-0000-4000-8000-000000000312'),
  ('Ofrendas','18b58468-fa52-4f1b-856b-2338a3493dd8','58236321-2d7c-460f-a3c1-2b062adba5f6','0a1d166c-d25f-4499-b574-1f9ef4dc43ae'),
  ('Mensaje','4641b2f8-30ae-443d-ae94-713713a9bb87','79949de2-72d6-4ece-9f93-2d60a4889141','a0500170-233c-4194-8e71-909aca6c1194'),
  ('Cierre','ca094124-3c39-4fa7-8fab-0bb850143b53','79949de2-72d6-4ece-9f93-2d60a4889141','91f1cafd-1b5a-4225-afbf-1c30acb63e9a')
 ) v(blk,person,team,role)
 join public.meeting_blocks b on b.revision_id=rev and b.name=v.blk
 where not exists (select 1 from public.assignments a
   where a.meeting_id=m and a.block_id=b.id and a.person_id=v.person::uuid and a.role_id=v.role::uuid);

 -- Notas por bloque
 insert into public.block_details(org_id,block_id,notes)
 select org,b.id,v.nt
 from (values
  ('Prueba de sonido','Llegar 45 minutos antes. Revisar monitores y micrófonos inalámbricos.'),
  ('Alabanza y Adoración','Cuatro canciones. Tonalidades acordadas en el ensayo del jueves.'),
  ('Mensaje','Tema de la semana: la mesa larga. Proyectar el versículo al comienzo.'),
  ('Oración','Oración por las familias del barrio, dirigida por Intercesión.')
 ) v(blk,nt)
 join public.meeting_blocks b on b.revision_id=rev and b.name=v.blk
 where not exists (select 1 from public.block_details d where d.block_id=b.id);
end
$draft$;

-- 4) Programa PUBLICADO: «Culto de domingo · 15 de noviembre» -----------------------------
do $pub$
declare
 m constant uuid := '69bec87a-184c-45f8-adcf-bba9fef3b8f1';
 org constant uuid := '10000000-0000-4000-8000-000000000001';
begin
 if not exists (select 1 from public.meetings where id=m and status='published') then
   raise notice 'programa publicado no encontrado, se omite'; return;
 end if;
 insert into public.block_links(org_id,meeting_id,block_key,area,label,url)
 select org,m,b.client_key,v.area,v.label,v.url
 from (values
  ('Mensaje','multimedia','Presentación del mensaje','https://docs.example.org/demo/mensaje-15-nov'),
  ('Anuncios','production','Hoja de anuncios','https://docs.example.org/demo/anuncios-15-nov'),
  ('Alabanza y Adoración','music','Repertorio y acordes','https://docs.example.org/demo/repertorio-15-nov')
 ) v(blk,area,label,url)
 join public.meeting_blocks b on b.revision_id=(select published_revision_id from public.meetings where id=m) and b.name=v.blk
 where b.client_key is not null
   and not exists (select 1 from public.block_links l where l.meeting_id=m and l.url=v.url);
exception when others then
 raise notice 'enlaces del publicado omitidos: %', sqlerrm;
end
$pub$;

-- 5) Cobertura de críticos ------------------------------------------------------------
-- Publicado: 20 puestos críticos (4 previos + 16 nuevos), 19 confirmados y 1 pendiente (95 %).
do $crit_pub$
declare
 m constant uuid := '69bec87a-184c-45f8-adcf-bba9fef3b8f1';
 org constant uuid := '10000000-0000-4000-8000-000000000001';
 free uuid[];
 i int := 0;
 r record;
 pos uuid;
begin
 if not exists (select 1 from public.meetings where id=m and status='published') then return; end if;
 select array_agg(id order by id) into free from public.people p
  where p.org_id=org and p.active
    and not exists (select 1 from public.assignments a where a.meeting_id=m and a.person_id=p.id)
    and not exists (select 1 from public.person_unavailability u where u.person_id=p.id);
 for r in
  select * from (values
   (1,'d073c49d-9200-4a6c-afa5-96146eff1915','17d00ca4-a949-4994-92b2-1d38f1553cca',1,true),   -- Música · Batería
   (2,'d073c49d-9200-4a6c-afa5-96146eff1915','6df15815-676e-499b-b6d2-6a913dd81eb4',1,true),   -- Música · Teclado
   (3,'d073c49d-9200-4a6c-afa5-96146eff1915','947a1d97-9cf3-44a2-8c03-5529ac9089ef',2,true),   -- Música · Guitarra 2
   (4,'10000000-0000-4000-8000-000000000201','d7de87d3-f1fd-404b-899f-0134ac9e4ca6',1,true),   -- Multimedia · Cámara
   (5,'10000000-0000-4000-8000-000000000201','10000000-0000-4000-8000-000000000302',1,true),   -- Multimedia · Operador de multimedia
   (6,'2827df30-af9f-45b5-8b2f-3b7ddd079a3f','76578203-2d79-4c71-ba4c-fd77fbfdac32',1,true),   -- Sonido · Monitores
   (7,'d3578e66-76e8-4662-8d31-02dbe54358e4','e76dbe41-a269-4bb9-b979-bbd0a38310be',1,true),   -- Stream · Moderador de chat
   (8,'58236321-2d7c-460f-a3c1-2b062adba5f6','0a1d166c-d25f-4499-b574-1f9ef4dc43ae',1,true),   -- Recepción · Ujier
   (9,'58236321-2d7c-460f-a3c1-2b062adba5f6','c477956b-bd03-45d7-8998-04225640178b',2,true),   -- Recepción · Bienvenida 2
   (10,'79949de2-72d6-4ece-9f93-2d60a4889141','7e594b54-6cf8-473a-aceb-15268af7d764',1,true),  -- Programa · Oración
   (11,'79949de2-72d6-4ece-9f93-2d60a4889141','a0500170-233c-4194-8e71-909aca6c1194',1,true),  -- Programa · Predicación
   (12,'fa874a03-79da-49c9-af38-c34972688429','d158f5f7-a4fd-47ab-a4ae-ff18e0ee5e38',1,true),  -- Niños · Maestra
   (13,'10000000-0000-4000-8000-000000000211','10000000-0000-4000-8000-000000000311',1,true),  -- Intercesión · Líder
   (14,'d073c49d-9200-4a6c-afa5-96146eff1915','2cec8fd4-2a38-4763-abe7-69e6f5db6efb',3,true),  -- Música · Voz 3
   (15,'10000000-0000-4000-8000-000000000201','c45c16ce-e719-4b6c-abb7-a88db8bde993',2,true),  -- Multimedia · Proyección 2
   (16,'2827df30-af9f-45b5-8b2f-3b7ddd079a3f','618c7fe3-cef5-40d3-9f73-38ef2d11148f',2,false)  -- Sonido · FOH 2 (pendiente)
  ) v(n,team,role,q,ok) order by n
 loop
  select id into pos from public.meeting_required_positions
   where meeting_id=m and team_id=r.team::uuid and role_id=r.role::uuid and quantity_index=r.q;
  if pos is null then
   insert into public.meeting_required_positions(org_id,meeting_id,team_id,role_id,priority,quantity_index)
   values(org,m,r.team::uuid,r.role::uuid,'critical',r.q) returning id into pos;
  end if;
  if not exists (select 1 from public.assignments a where a.position_id=pos) then
   i := i + 1;
   insert into public.team_memberships(org_id,team_id,person_id)
   select org,r.team::uuid,free[i] where not exists
    (select 1 from public.team_memberships x where x.team_id=r.team::uuid and x.person_id=free[i]) on conflict (team_id,person_id) do nothing;
   insert into public.assignments(org_id,meeting_id,position_id,person_id,status,team_id,role_id)
   values(org,m,pos,free[i],case when r.ok then 'confirmed' else 'pending' end::public.confirmation_status,r.team::uuid,r.role::uuid);
  end if;
 end loop;
end
$crit_pub$;

-- Borrador: 6 críticos, exactamente 3 confirmados (Director musical, Sonidista FOH, Conducción).
do $crit_draft$
declare
 m constant uuid := 'edbec3a6-a2d8-4f0b-bbdf-7a66c801b1af';
 org constant uuid := '10000000-0000-4000-8000-000000000001';
 r record;
 pos uuid;
begin
 if not exists (select 1 from public.meetings where id=m and status='draft') then return; end if;
 for r in
  select * from (values
   (1,'d073c49d-9200-4a6c-afa5-96146eff1915','f9186eb2-5c99-4207-9d42-03ce611731a5','039a1db5-1bd0-4567-9044-dc1c941353dc',true),   -- Director musical
   (2,'2827df30-af9f-45b5-8b2f-3b7ddd079a3f','618c7fe3-cef5-40d3-9f73-38ef2d11148f','ff9cc746-d28e-4265-a010-178c4b4afb3d',true),   -- Sonidista FOH
   (3,'79949de2-72d6-4ece-9f93-2d60a4889141','91f1cafd-1b5a-4225-afbf-1c30acb63e9a','ca094124-3c39-4fa7-8fab-0bb850143b53',true),   -- Conducción
   (4,'79949de2-72d6-4ece-9f93-2d60a4889141','a0500170-233c-4194-8e71-909aca6c1194','4641b2f8-30ae-443d-ae94-713713a9bb87',false),  -- Predicación
   (5,'d3578e66-76e8-4662-8d31-02dbe54358e4','14c7d42f-b5d3-433e-bd6c-1039cb699151','45576db0-7ced-43f5-bc43-dd86b7ec026f',false),  -- Operador de stream
   (6,'d073c49d-9200-4a6c-afa5-96146eff1915','17d00ca4-a949-4994-92b2-1d38f1553cca','5eb00d00-d5cc-40f2-8ab7-0834c2340c85',false)   -- Batería (nuevo crítico)
  ) v(n,team,role,person,ok) order by n
 loop
  select id into pos from public.meeting_required_positions
   where meeting_id=m and team_id=r.team::uuid and role_id=r.role::uuid and quantity_index=1;
  if pos is null then
   insert into public.meeting_required_positions(org_id,meeting_id,team_id,role_id,priority,quantity_index)
   values(org,m,r.team::uuid,r.role::uuid,'critical',1) returning id into pos;
  end if;
  if not exists (select 1 from public.assignments a where a.position_id=pos) then
   -- reutiliza la asignación ya cargada para esa persona y rol, si existe
   update public.assignments set position_id=pos
    where id=(select a.id from public.assignments a where a.meeting_id=m and a.person_id=r.person::uuid
              and a.role_id=r.role::uuid and a.position_id is null limit 1);
   if not found then
    insert into public.team_memberships(org_id,team_id,person_id)
    select org,r.team::uuid,r.person::uuid where not exists
     (select 1 from public.team_memberships x where x.team_id=r.team::uuid and x.person_id=r.person::uuid) on conflict (team_id,person_id) do nothing;
    insert into public.assignments(org_id,meeting_id,position_id,person_id,status,team_id,role_id)
    values(org,m,pos,r.person::uuid,'pending',r.team::uuid,r.role::uuid);
   end if;
  end if;
  update public.assignments set status=(case when r.ok then 'confirmed' else 'pending' end)::public.confirmation_status
   where position_id=pos and status is distinct from (case when r.ok then 'confirmed' else 'pending' end)::public.confirmation_status;
 end loop;
end
$crit_draft$;

commit;
