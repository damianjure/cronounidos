-- Ensayo de migración V2 — datos FICTICIOS con la forma de producción, para
-- cargar sobre una base local reiniciada a la versión 20261106031058.
-- Solo local: correos .invalid, nombres inventados. No usar contra remoto.
\set ON_ERROR_STOP on
begin;
insert into public.organizations(id,name,slug) values('20000000-0000-4000-8000-000000000001','Ensayo producción','ensayo-prod');
select private.ensure_base_teams('20000000-0000-4000-8000-000000000001');

-- 12 cuentas ficticias (el trigger crea sus perfiles).
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_user_meta_data,created_at,updated_at)
select ('20000000-0000-4000-8000-0000000001'||lpad(n::text,2,'0'))::uuid,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',
  'ensayo'||n||'@cronounidos.invalid','x',now(),jsonb_build_object('display_name','Cuenta '||n),now(),now()
from generate_series(1,12) n;
insert into public.memberships(org_id,user_id,status)
select '20000000-0000-4000-8000-000000000001',('20000000-0000-4000-8000-0000000001'||lpad(n::text,2,'0'))::uuid,'approved' from generate_series(1,12) n;
update public.profiles set approved_at=now(), profile_completed_at=now() where email like 'ensayo%@cronounidos.invalid';

create temp table t(k text primary key, id uuid);
insert into t select 'u'||n, ('20000000-0000-4000-8000-0000000001'||lpad(n::text,2,'0'))::uuid from generate_series(1,12) n;
insert into t select a.area_key, a.id from public.teams a where a.org_id='20000000-0000-4000-8000-000000000001' and a.area_key is not null;

create function pg_temp.u(k text) returns uuid language sql as $$ select id from t where k=$1 $$;
\set org '''20000000-0000-4000-8000-000000000001'''

-- Accesos tal como los dejó la V1/V1.5.
select private.save_member_access_core(:org::uuid, pg_temp.u('u1'),  null, 'admin',    '[]'::jsonb, pg_temp.u('u1'));
select private.save_member_access_core(:org::uuid, pg_temp.u('u2'),  null, null, jsonb_build_array(jsonb_build_object('team',pg_temp.u('program'),'level','responsible')), pg_temp.u('u1'));
select private.save_member_access_core(:org::uuid, pg_temp.u('u3'),  null, null, jsonb_build_array(jsonb_build_object('team',pg_temp.u('program'),'level','collaborator')), pg_temp.u('u1'));
-- «Observa» en Programa (se borra) y en otros equipos (pasa a Integrante).
select private.save_member_access_core(:org::uuid, pg_temp.u('u4'),  null, null, jsonb_build_array(jsonb_build_object('team',pg_temp.u('program'),'level','viewer')), pg_temp.u('u1'));
select private.save_member_access_core(:org::uuid, pg_temp.u('u5'),  null, null, jsonb_build_array(jsonb_build_object('team',pg_temp.u('program'),'level','viewer'),jsonb_build_object('team',pg_temp.u('sound'),'level','viewer')), pg_temp.u('u1'));
select private.save_member_access_core(:org::uuid, pg_temp.u('u6'),  null, null, jsonb_build_array(jsonb_build_object('team',pg_temp.u('sound'),'level','responsible')), pg_temp.u('u1'));
select private.save_member_access_core(:org::uuid, pg_temp.u('u7'),  null, null, jsonb_build_array(jsonb_build_object('team',pg_temp.u('sound'),'level','viewer')), pg_temp.u('u1'));
select private.save_member_access_core(:org::uuid, pg_temp.u('u8'),  null, null, jsonb_build_array(jsonb_build_object('team',pg_temp.u('music'),'level','collaborator')), pg_temp.u('u1'));
-- Pastores con el rol antiguo «consulta» (uno además Integrante de Sonido).
select private.save_member_access_core(:org::uuid, pg_temp.u('u9'),  null, 'consulta', '[]'::jsonb, pg_temp.u('u1'));
select private.save_member_access_core(:org::uuid, pg_temp.u('u10'), null, 'consulta', jsonb_build_array(jsonb_build_object('team',pg_temp.u('sound'),'level','collaborator')), pg_temp.u('u1'));
select private.save_member_access_core(:org::uuid, pg_temp.u('u11'), null, 'production', '[]'::jsonb, pg_temp.u('u1'));
-- Interruptores por equipo del Integrante de Música (se retiran sin conversión).
insert into public.area_switches(org_id,team_id,switch,enabled,updated_by) values
 (:org::uuid,pg_temp.u('music'),'assign',true,pg_temp.u('u1')),
 (:org::uuid,pg_temp.u('music'),'read_content',true,pg_temp.u('u1'));
select private.save_member_access_core(:org::uuid, pg_temp.u('u8'), null, null, jsonb_build_array(jsonb_build_object('team',pg_temp.u('music'),'level','collaborator')), pg_temp.u('u1'));

-- Personas del directorio y solicitudes pendientes (incluida una invitación Admin).
insert into public.people(id,org_id,first_name,last_name)
select ('20000000-0000-4000-8000-0000000002'||lpad(n::text,2,'0'))::uuid,:org::uuid,'Persona'||n,'Ficticia' from generate_series(1,8) n;
insert into public.directory_access_requests(id,org_id,person_id,email,requested_role,team_id,status,created_by,special_role,area_levels)
values
 ('20000000-0000-4000-8000-000000000301',:org::uuid,'20000000-0000-4000-8000-000000000201','admin-pendiente@cronounidos.invalid','admin',null,'pending',pg_temp.u('u1'),null,'[]'),
 ('20000000-0000-4000-8000-000000000302',:org::uuid,'20000000-0000-4000-8000-000000000202','pastor-pendiente@cronounidos.invalid',null,null,'pending',pg_temp.u('u1'),'consulta','[]'),
 ('20000000-0000-4000-8000-000000000303',:org::uuid,'20000000-0000-4000-8000-000000000203','observa-programa@cronounidos.invalid',null,null,'pending',pg_temp.u('u1'),null,
   jsonb_build_array(jsonb_build_object('team',pg_temp.u('program'),'level','viewer'))),
 ('20000000-0000-4000-8000-000000000304',:org::uuid,'20000000-0000-4000-8000-000000000204','mixta@cronounidos.invalid',null,null,'pending',pg_temp.u('u1'),null,
   jsonb_build_array(jsonb_build_object('team',pg_temp.u('sound'),'level','viewer'),jsonb_build_object('team',pg_temp.u('music'),'level','collaborator'))),
 ('20000000-0000-4000-8000-000000000305',:org::uuid,'20000000-0000-4000-8000-000000000205','lider@cronounidos.invalid','leader',pg_temp.u('sound'),'pending',pg_temp.u('u1'),null,'[]');

-- Mensajes con predicador, reuniones con revisiones y un vivo cerrado.
insert into public.messages(id,org_id,title,preacher_person_id) values
 ('20000000-0000-4000-8000-000000000401',:org::uuid,'La fe que actúa','20000000-0000-4000-8000-000000000206'),
 ('20000000-0000-4000-8000-000000000402',:org::uuid,'Esperanza firme','20000000-0000-4000-8000-000000000207'),
 ('20000000-0000-4000-8000-000000000403',:org::uuid,'Sin predicador asignado',null);
insert into public.meetings(id,org_id,title,date,start_local_time) values
 ('20000000-0000-4000-8000-000000000501',:org::uuid,'Reunión pasada cerrada',current_date-14,'10:00'),
 ('20000000-0000-4000-8000-000000000502',:org::uuid,'Reunión próxima',current_date+7,'10:00'),
 ('20000000-0000-4000-8000-000000000503',:org::uuid,'Reunión con borrador nuevo',current_date+14,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values
 ('20000000-0000-4000-8000-000000000511',:org::uuid,'20000000-0000-4000-8000-000000000501',1,pg_temp.u('u1'),now()-interval '14 days','Reunión pasada cerrada',current_date-14,'10:00'),
 ('20000000-0000-4000-8000-000000000521',:org::uuid,'20000000-0000-4000-8000-000000000502',1,pg_temp.u('u1'),now()+interval '7 days','Reunión próxima',current_date+7,'10:00'),
 ('20000000-0000-4000-8000-000000000522',:org::uuid,'20000000-0000-4000-8000-000000000502',2,pg_temp.u('u1'),now()+interval '7 days','Reunión próxima',current_date+7,'10:00'),
 ('20000000-0000-4000-8000-000000000531',:org::uuid,'20000000-0000-4000-8000-000000000503',1,pg_temp.u('u1'),now()+interval '14 days','Reunión con borrador nuevo',current_date+14,'10:00');
insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,client_key) values
 ('20000000-0000-4000-8000-000000000601',:org::uuid,'20000000-0000-4000-8000-000000000511',0,'Mensaje',1800,'20000000-0000-4000-8000-000000000701'),
 ('20000000-0000-4000-8000-000000000602',:org::uuid,'20000000-0000-4000-8000-000000000521',0,'Mensaje',1800,'20000000-0000-4000-8000-000000000702'),
 ('20000000-0000-4000-8000-000000000603',:org::uuid,'20000000-0000-4000-8000-000000000522',0,'Mensaje',1800,'20000000-0000-4000-8000-000000000703'),
 ('20000000-0000-4000-8000-000000000604',:org::uuid,'20000000-0000-4000-8000-000000000531',0,'Bienvenida',300,'20000000-0000-4000-8000-000000000704');
insert into public.block_messages(org_id,block_id,message_id) values
 (:org::uuid,'20000000-0000-4000-8000-000000000601','20000000-0000-4000-8000-000000000401'),
 (:org::uuid,'20000000-0000-4000-8000-000000000602','20000000-0000-4000-8000-000000000402'),
 (:org::uuid,'20000000-0000-4000-8000-000000000603','20000000-0000-4000-8000-000000000402');
update public.meeting_revisions set published_at=now() where id in ('20000000-0000-4000-8000-000000000511','20000000-0000-4000-8000-000000000521');
update public.meetings set published_revision_id='20000000-0000-4000-8000-000000000511',status='published' where id='20000000-0000-4000-8000-000000000501';
update public.meetings set published_revision_id='20000000-0000-4000-8000-000000000521',status='published' where id='20000000-0000-4000-8000-000000000502';
insert into public.meeting_live_state(meeting_id,org_id,revision_id,active_block_id,status,started_at,closed_at,version)
values('20000000-0000-4000-8000-000000000501',:org::uuid,'20000000-0000-4000-8000-000000000511',null,'finished',now()-interval '14 days',now()-interval '14 days'+interval '2 hours',3);
commit;
