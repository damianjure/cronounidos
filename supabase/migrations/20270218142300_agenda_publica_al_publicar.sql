-- Decisión del propietario (31/12/2026) · Lo que se ve en la agenda pública se
-- elige una sola vez, al publicar, y no en cada actividad. Migración aditiva.
--
-- · meeting_blocks.public_name: cómo se lee afuera una actividad («Prédica» →
--   «Mensaje»). Vacío: su nombre.
-- · meeting_revisions.public_lines: renglones propios, sin actividad detrás:
--   [{"text", "offsetMinutes"}], minutos desde el comienzo (negativo: antes). Hasta 10.
-- · `visibility` sigue diciendo si una actividad se ve; «no publicar en la
--   agenda» es ninguna visible y ningún renglón. El enlace público, su
--   encabezado y «Ahora» ya respondían vacío en ese caso.
-- · private.public_agenda_templates: la plantilla de la iglesia. Se lee y se
--   guarda solo por public_agenda_template / save_public_agenda_template, con
--   permiso para publicar o administrar.
--
-- Lo nuevo que puede ver el anónimo es solo lo que escribió quien publica, y
-- solo de una reunión publicada.
--
-- Reversa: volver a crear las cinco funciones con su versión anterior;
-- drop function public.public_agenda_template(uuid);
-- drop function public.save_public_agenda_template(uuid, jsonb);
-- drop table private.public_agenda_templates;
-- alter table public.meeting_revisions drop column public_lines;
-- alter table public.meeting_blocks drop column public_name;
-- drop function private.clean_public_lines(jsonb);
alter table public.meeting_blocks
  add column if not exists public_name text
  check (public_name is null or char_length(public_name) between 1 and 200);
alter table public.meeting_revisions
  add column if not exists public_lines jsonb not null default '[]'::jsonb
  check (jsonb_typeof(public_lines) = 'array');

-- Los renglones como se guardan: recortados, en orden y sin claves de más.
create or replace function private.clean_public_lines(p_lines jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare line jsonb; clean jsonb := '[]'::jsonb;
begin
  if p_lines is null or jsonb_typeof(p_lines) = 'null' then return clean; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) > 10 then
    raise exception 'Invalid public lines';
  end if;
  for line in select value from jsonb_array_elements(p_lines) loop
    if jsonb_typeof(line) <> 'object'
      or length(btrim(coalesce(line->>'text', ''))) not between 1 and 200
      or coalesce(line->>'offsetMinutes', '') !~ '^-?[0-9]{1,4}$'
      or (line->>'offsetMinutes')::integer not between -360 and 1440 then
      raise exception 'Invalid public lines';
    end if;
    clean := clean || jsonb_build_object(
      'text', btrim(line->>'text'),
      'offsetMinutes', (line->>'offsetMinutes')::integer);
  end loop;
  return clean;
end $$;
revoke all on function private.clean_public_lines(jsonb) from public, anon, authenticated;

-- Iguales a las vigentes, más publicName y publicLines.
CREATE OR REPLACE FUNCTION private.write_editor_revision(p_meeting uuid, p_metadata jsonb, p_blocks jsonb, p_reset_people boolean DEFAULT false)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; rev uuid; sequence integer; b jsonb; sub jsonb; person jsonb; key uuid; new_block_id uuid; old_block uuid; existing_assignment uuid; ref uuid; idx integer=0; old public.meeting_blocks; definition jsonb; selected_team uuid; selected_role uuid; guest jsonb; guest_index integer; part jsonb; part_index integer; part_total integer;
begin
 select * into m from public.meetings where id=p_meeting;
 if length(p_blocks::text)>524288 then raise exception 'Snapshot too large';end if;
 if jsonb_typeof(p_blocks)<>'array' or jsonb_array_length(p_blocks)>200 or jsonb_typeof(p_metadata)<>'object' then raise exception 'Invalid snapshot';end if;
 if length(trim(p_metadata->>'title')) not between 1 and 200 or (p_metadata->>'startLocalTime') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or (p_metadata->>'date') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Invalid meeting metadata' using errcode = 'CU316';end if;
 if p_metadata->>'timezone' is distinct from 'America/Argentina/Buenos_Aires' and not exists(select 1 from pg_catalog.pg_timezone_names where name=p_metadata->>'timezone') then raise exception 'Invalid IANA timezone';end if;
 select coalesce(max(revision),0)+1 into sequence from public.meeting_revisions where meeting_id=m.id;
 insert into public.meeting_revisions(org_id,meeting_id,revision,created_by,scheduled_start,timezone,title,local_date,start_local_time,meeting_type_id,series_id,public_lines)
 values(m.org_id,m.id,sequence,auth.uid(),((p_metadata->>'date')::date+(p_metadata->>'startLocalTime')::time) at time zone (p_metadata->>'timezone'),p_metadata->>'timezone',trim(p_metadata->>'title'),(p_metadata->>'date')::date,(p_metadata->>'startLocalTime')::time,(p_metadata->>'meetingTypeId')::uuid,(p_metadata->>'seriesId')::uuid,private.clean_public_lines(p_metadata->'publicLines')) returning id into rev;
 for b in select value from jsonb_array_elements(p_blocks) loop
 if length(trim(b->>'name')) not between 1 and 200 or coalesce(b->>'visibility','public') not in ('public','internal') or length(btrim(coalesce(b->>'publicName','')))>200 or length(coalesce(b->>'notes',''))>12000 or length(btrim(coalesce(b->>'liveNote','')))>140 or coalesce(b->>'kind','activity') not in ('activity','free','header') or (b->>'kind'='header' and coalesce((b->>'durationSeconds')::integer,0)<>0) or jsonb_typeof(coalesce(b->'guests','[]'))<>'array' or jsonb_array_length(coalesce(b->'guests','[]'))>20 or (b->>'kind' in ('free','header') and (jsonb_array_length(coalesce(b->'responsibles','[]'))>0 or jsonb_array_length(coalesce(b->'subactivities','[]'))>0 or jsonb_array_length(coalesce(b->'guests','[]'))>0)) then raise exception 'Invalid block';end if;
 old_block=(b->>'id')::uuid; old=null;
 if old_block is not null then
 select * into old from public.meeting_blocks where id=old_block and org_id=m.org_id;
 if old.id is null or (not p_reset_people and not exists(select 1 from public.meeting_revisions where id=old.revision_id and meeting_id=m.id)) then raise exception 'Invalid source block';end if;
 end if;
 definition=coalesce(b->'fieldSchema','[]'::jsonb);
 perform private.check_fields(definition,coalesce(b->'customFields','{}'::jsonb));
 insert into public.meeting_blocks(org_id,revision_id,block_type_id,team_id,sort_order,name,duration_seconds,visibility,client_key,live_note,kind,public_name)
 values(m.org_id,rev,(b->>'blockTypeId')::uuid,(b->>'teamId')::uuid,idx,trim(b->>'name'),(b->>'durationSeconds')::integer,coalesce(b->>'visibility','public'),coalesce((b->>'clientKey')::uuid,gen_random_uuid()),nullif(btrim(coalesce(b->>'liveNote','')),''),coalesce(b->>'kind','activity'),nullif(btrim(coalesce(b->>'publicName','')),'')) returning id into new_block_id;
 update public.meeting_blocks set field_schema_snapshot=definition,type_version=case when old.block_type_id is not distinct from (b->>'blockTypeId')::uuid and definition is distinct from (select t.field_schema_json from public.block_types t where t.id=(b->>'blockTypeId')::uuid and t.org_id=m.org_id) then coalesce(old.type_version,type_version) else type_version end where id=new_block_id;
 insert into public.block_details(org_id,block_id,notes,custom_fields_json) values(m.org_id,new_block_id,coalesce(b->>'notes',''),coalesce(b->'customFields','{}'::jsonb));
 for ref in select value::text::uuid from jsonb_array_elements_text(coalesce(b->'songIds','[]')) loop if b->'songLeads'->>ref::text is not null and not exists(select 1 from public.people where id=(b->'songLeads'->>ref::text)::uuid and org_id=m.org_id) then raise exception 'Invalid song lead';end if;
 insert into public.block_songs(org_id,block_id,song_id,sort_order,musical_key,lead_person_id,part_client_key) values(m.org_id,new_block_id,ref,(select count(*) from public.block_songs where block_id=new_block_id),nullif(btrim(coalesce(b->'songKeys'->>ref::text,'')),''),(b->'songLeads'->>ref::text)::uuid,(b->'songParts'->>ref::text)::uuid);end loop;
 for ref in select value::text::uuid from jsonb_array_elements_text(coalesce(b->'announcementIds','[]')) loop insert into public.block_announcements(org_id,block_id,announcement_id,sort_order) values(m.org_id,new_block_id,ref,(select count(*) from public.block_announcements where block_id=new_block_id));end loop;
 for ref in select value::text::uuid from jsonb_array_elements_text(coalesce(b->'messageIds','[]')) loop insert into public.block_messages(org_id,block_id,message_id) values(m.org_id,new_block_id,ref);end loop;
 for ref in select value::text::uuid from jsonb_array_elements_text(coalesce(b->'resourceIds','[]')) loop insert into public.resource_links(org_id,block_id,resource_id) values(m.org_id,new_block_id,ref);end loop;
 guest_index=0;
 for guest in select value from jsonb_array_elements(coalesce(b->'guests','[]')) loop
 if jsonb_typeof(guest)<>'object' or length(btrim(coalesce(guest->>'name',''))) not between 1 and 120 or length(btrim(coalesce(guest->>'role','')))>80 then raise exception 'Invalid block';end if;
 insert into public.block_guests(org_id,block_id,name,role,sort_order) values(m.org_id,new_block_id,btrim(guest->>'name'),btrim(coalesce(guest->>'role','')),guest_index);
 guest_index=guest_index+1;
 end loop;
 for person in select value from jsonb_array_elements(coalesce(b->'responsibles','[]')) loop
 existing_assignment=null;selected_team=(person->>'teamId')::uuid;selected_role=(person->>'roleId')::uuid;
 if selected_role is not null and not exists(select 1 from public.roles where id=selected_role and org_id=m.org_id and (team_id is null or team_id is not distinct from selected_team)) then raise exception 'Invalid responsible role' using errcode = 'CU522';end if;
 if not p_reset_people and person->>'assignmentId' is not null then
 select a.id into existing_assignment from public.assignments a where a.id=(person->>'assignmentId')::uuid and a.org_id=m.org_id and a.meeting_id=m.id and a.person_id=(person->>'personId')::uuid and a.team_id is not distinct from selected_team and a.role_id is not distinct from selected_role and (a.block_id=old_block or exists(select 1 from public.block_assignment_links l where l.assignment_id=a.id and l.block_id=old_block));
 if existing_assignment is null then raise exception 'Invalid canonical assignment';end if;
 end if;
 if existing_assignment is null then
 insert into public.assignments(org_id,meeting_id,block_id,person_id,team_id,role_id,status,responded_at) values(m.org_id,m.id,new_block_id,(person->>'personId')::uuid,selected_team,selected_role,'pending',null) returning id into existing_assignment;
 end if;
 insert into public.block_assignment_links(org_id,block_id,assignment_id) values(m.org_id,new_block_id,existing_assignment);
 end loop;
 for sub in select value from jsonb_array_elements(coalesce(b->'subactivities','[]')) loop
 if (sub->>'offsetSeconds')::integer+(sub->>'durationSeconds')::integer>(b->>'durationSeconds')::integer or length(trim(sub->>'title')) not between 1 and 200 or length(coalesce(sub->>'notes',''))>12000 then raise exception 'Invalid parallel activity';end if;
 perform private.check_fields(coalesce(sub->'fieldSchema','[]'),coalesce(sub->'customFields','{}'));
 insert into public.block_subactivities(org_id,block_id,team_id,person_id,title,offset_seconds,duration_seconds,notes,custom_fields_json,client_key,field_schema_snapshot) values(m.org_id,new_block_id,(sub->>'teamId')::uuid,(sub->>'personId')::uuid,trim(sub->>'title'),(sub->>'offsetSeconds')::integer,(sub->>'durationSeconds')::integer,coalesce(sub->>'notes',''),coalesce(sub->'customFields','{}'),coalesce((sub->>'clientKey')::uuid,gen_random_uuid()),coalesce(sub->'fieldSchema','[]'));
 end loop;
 part_index=0;part_total=0;
 if jsonb_typeof(coalesce(b->'parts','[]'))<>'array' or jsonb_array_length(coalesce(b->'parts','[]'))>30 or (jsonb_array_length(coalesce(b->'parts','[]'))>0 and coalesce(b->>'kind','activity') in ('free','header')) then raise exception 'Invalid parts';end if;
 for part in select value from jsonb_array_elements(coalesce(b->'parts','[]')) loop
 if jsonb_typeof(part)<>'object' or length(btrim(coalesce(part->>'title','')))not between 1 and 200 or (part->>'durationSeconds')::integer not between 0 and 86400 or length(coalesce(part->>'note',''))>500 or jsonb_typeof(coalesce(part->'areaNotes','{}'::jsonb))<>'object' then raise exception 'Invalid parts';end if;
 if part->>'personId' is not null and not exists(select 1 from public.people where id=(part->>'personId')::uuid and org_id=m.org_id) then raise exception 'Invalid parts';end if;
 if exists(select 1 from jsonb_each(coalesce(part->'areaNotes','{}'::jsonb)) x where jsonb_typeof(x.value)<>'string' or length(btrim(x.value#>>'{}'))>140 or not exists(select 1 from public.teams t where t.id::text=x.key and t.org_id=m.org_id)) then raise exception 'Invalid parts';end if;
 insert into public.block_parts(org_id,block_id,client_key,sort_order,title,person_id,duration_seconds,note,area_notes) values(m.org_id,new_block_id,coalesce((part->>'clientKey')::uuid,gen_random_uuid()),part_index,btrim(part->>'title'),(part->>'personId')::uuid,(part->>'durationSeconds')::integer,coalesce(part->>'note',''),coalesce((select jsonb_object_agg(x.key,btrim(x.value#>>'{}')) from jsonb_each(coalesce(part->'areaNotes','{}'::jsonb)) x where btrim(x.value#>>'{}')<>''),'{}'::jsonb));
 part_total=part_total+(part->>'durationSeconds')::integer;part_index=part_index+1;
 end loop;
 if part_index>0 and part_total<>(b->>'durationSeconds')::integer then raise exception 'Invalid parts';end if;
 update public.block_songs bs set part_client_key=null where bs.block_id=new_block_id and bs.part_client_key is not null and not exists(select 1 from public.block_parts bp where bp.block_id=new_block_id and bp.client_key=bs.part_client_key);
 idx=idx+1;
 end loop;
 return rev;end
$function$;
CREATE OR REPLACE FUNCTION private.editor_snapshot(p_meeting uuid, p_revision uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select jsonb_build_object('meetingId',m.id,'version',m.version,'revisionId',r.id,'publishedRevisionId',m.published_revision_id,
 'metadata',jsonb_build_object('title',coalesce(r.title,m.title),'date',coalesce(r.local_date,m.date)::text,'startLocalTime',to_char(coalesce(r.start_local_time,m.start_local_time),'HH24:MI'),'timezone',coalesce(r.timezone,m.timezone),'meetingTypeId',case when r.title is null then m.meeting_type_id else r.meeting_type_id end,'seriesId',case when r.title is null then m.series_id else r.series_id end)||case when jsonb_array_length(coalesce(r.public_lines,'[]'))>0 then jsonb_build_object('publicLines',r.public_lines) else '{}'::jsonb end,
 'blocks',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'clientKey',b.client_key,'blockTypeId',b.block_type_id,'teamId',b.team_id,'name',b.name,'durationSeconds',b.duration_seconds,'visibility',b.visibility,'kind',b.kind,'notes',coalesce(d.notes,''),'liveNote',coalesce(b.live_note,''),'fieldSchema',b.field_schema_snapshot,'customFields',coalesce(d.custom_fields_json,'{}'),
 'songIds',coalesce((select jsonb_agg(song_id order by sort_order) from public.block_songs where block_id=b.id),'[]'),
 'songLeads',coalesce((select jsonb_object_agg(song_id,lead_person_id) from public.block_songs where block_id=b.id and lead_person_id is not null),'{}'),'songKeys',coalesce((select jsonb_object_agg(song_id,musical_key) from public.block_songs where block_id=b.id and musical_key is not null),'{}'),'songParts',coalesce((select jsonb_object_agg(song_id,part_client_key) from public.block_songs where block_id=b.id and part_client_key is not null),'{}'),
 'announcementIds',coalesce((select jsonb_agg(announcement_id order by sort_order) from public.block_announcements where block_id=b.id),'[]'),
 'messageIds',coalesce((select jsonb_agg(message_id order by sort_order) from public.block_messages where block_id=b.id),'[]'),
 'resourceIds',coalesce((select jsonb_agg(resource_id) from public.resource_links where block_id=b.id),'[]'),
 'parts',coalesce((select jsonb_agg(jsonb_build_object('clientKey',p.client_key,'title',p.title,'personId',p.person_id,'durationSeconds',p.duration_seconds,'note',p.note,'areaNotes',p.area_notes) order by p.sort_order,p.id) from public.block_parts p where p.block_id=b.id),'[]'),'guests',coalesce((select jsonb_agg(jsonb_build_object('name',g.name,'role',g.role) order by g.sort_order) from public.block_guests g where g.block_id=b.id),'[]'),
 'responsibles',coalesce((select jsonb_agg(jsonb_build_object('assignmentId',a.id,'personId',a.person_id,'teamId',a.team_id,'roleId',a.role_id)) from public.assignments a where a.org_id=m.org_id and a.meeting_id=m.id and a.replaced_by_id is null and (a.block_id=b.id or exists(select 1 from public.block_assignment_links l where l.assignment_id=a.id and l.block_id=b.id))),'[]'),
 'subactivities',coalesce((select jsonb_agg(jsonb_build_object('clientKey',s.client_key,'title',s.title,'teamId',s.team_id,'personId',s.person_id,'offsetSeconds',s.offset_seconds,'durationSeconds',s.duration_seconds,'notes',coalesce(s.notes,''),'fieldSchema',s.field_schema_snapshot,'customFields',s.custom_fields_json)) from public.block_subactivities s where s.block_id=b.id),'[]'))||case when b.public_name is null then '{}'::jsonb else jsonb_build_object('publicName',b.public_name) end order by b.sort_order) from public.meeting_blocks b left join public.block_details d on d.block_id=b.id where b.revision_id=r.id),'[]'))
 from public.meetings m left join public.meeting_revisions r on r.id=coalesce(p_revision,m.draft_revision_id,m.published_revision_id) and r.meeting_id=m.id where m.id=p_meeting
$function$;

-- Un renglón propio no dura nada y su orden es negativo: nunca coincide con el
-- de una actividad, que es lo que «Ahora» compara.
create or replace function public.public_agenda(p_meeting uuid default null::uuid)
returns table(meeting_id uuid, activity text, starts_at timestamptz, duration_seconds integer, timezone text, sort_order integer, is_free boolean)
language sql stable security definer set search_path = '' as $$
  with shown as (
    select m.id, r.id revision_id, r.timezone, r.scheduled_start, r.public_lines
      from public.meetings m
      join public.meeting_revisions r on r.id = m.published_revision_id and r.meeting_id = m.id
     where m.id = p_meeting and m.owner_team_id is null and m.parent_meeting_id is null
       and m.status = 'published' and r.published_at is not null
  ), timed as (
    select s.id, s.timezone, coalesce(b.public_name, b.name) name, b.kind, b.visibility, b.sort_order, b.duration_seconds,
           s.scheduled_start + coalesce(sum(b.duration_seconds) over (order by b.sort_order
             rows between unbounded preceding and 1 preceding), 0) * interval '1 second' s
      from shown s join public.meeting_blocks b on b.revision_id = s.revision_id
  ), listed as (
    select id, case when kind = 'free' then 'Libre' else name end activity, s, duration_seconds,
           timezone, sort_order, kind = 'free' is_free
      from timed where visibility = 'public' and kind <> 'header'
    union all
    select s.id, l.value->>'text', s.scheduled_start + (l.value->>'offsetMinutes')::integer * interval '1 minute',
           0, s.timezone, -l.ordinality::integer, false
      from shown s, jsonb_array_elements(s.public_lines) with ordinality l(value, ordinality)
  )
  select * from listed order by 3, 6
$$;

create or replace function public.public_now(p_meeting uuid default null::uuid)
returns table(meeting_id uuid, activity text, sort_order integer, is_free boolean)
language sql stable security definer set search_path = '' as $$
  select s.meeting_id, case when b.kind = 'free' then 'Libre' else coalesce(b.public_name, b.name) end, b.sort_order, b.kind = 'free'
    from public.meeting_live_state s
    join public.meetings m on m.id = s.meeting_id and m.owner_team_id is null
     and m.parent_meeting_id is null and m.status = 'published'
    join lateral (
      select x.* from public.meeting_blocks x
        join private.block_executions e on e.block_id = x.id
       where x.revision_id = s.revision_id and x.visibility = 'public'
       order by e.actual_started_at desc, x.sort_order desc limit 1
    ) b on true
   where s.status = 'running' and s.meeting_id = p_meeting
$$;

-- El enlace existe si hay algo que mostrar: una actividad visible o un renglón.
-- Su hora es la de lo primero que se ve.
create or replace function public.public_meeting_card(p_meeting uuid)
returns table(status text, church text, title text, series text, address text, starts_at timestamptz, timezone text, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.status::text, o.name, r.title,
         case when m.status = 'published' then s.title end,
         case when m.status = 'published' then o.address end,
         f.starts_at,
         r.timezone,
         case when m.status = 'published' then r.published_at end
    from public.meetings m
    join public.meeting_revisions r on r.id = m.published_revision_id and r.meeting_id = m.id
    join public.organizations o on o.id = m.org_id
    join lateral (
      select min(seen.begins) starts_at from (
        select r.scheduled_start + coalesce(sum(x.duration_seconds) over (order by x.sort_order
                 rows between unbounded preceding and 1 preceding), 0) * interval '1 second' as begins,
               x.visibility = 'public' and x.kind <> 'header' shown
          from public.meeting_blocks x where x.revision_id = r.id
        union all
        select r.scheduled_start + (l->>'offsetMinutes')::integer * interval '1 minute', true
          from jsonb_array_elements(r.public_lines) l
      ) seen where seen.shown
    ) f on f.starts_at is not null
    left join public.series s on s.id = r.series_id and s.org_id = r.org_id
   where m.id = p_meeting and m.owner_team_id is null and m.parent_meeting_id is null
     and m.status in ('published', 'finished', 'cancelled') and r.published_at is not null
$$;

-- La plantilla de la iglesia: una fila, sin acceso directo.
create table if not exists private.public_agenda_templates (
  org_id uuid primary key references public.organizations(id) on delete cascade,
  definition jsonb not null check (jsonb_typeof(definition) = 'object'),
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table private.public_agenda_templates enable row level security;
revoke all on private.public_agenda_templates from public, anon, authenticated;

create or replace function public.public_agenda_template(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not (private.can(p_org, 'publish') or private.can(p_org, 'administer')) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return (select t.definition from private.public_agenda_templates t where t.org_id = p_org);
end $$;
revoke all on function public.public_agenda_template(uuid) from public, anon;
grant execute on function public.public_agenda_template(uuid) to authenticated;

create or replace function public.save_public_agenda_template(p_org uuid, p_definition jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare item jsonb; items jsonb := '[]'::jsonb;
begin
  if auth.uid() is null or not (private.can(p_org, 'publish') or private.can(p_org, 'administer')) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  if p_definition is null or jsonb_typeof(p_definition) <> 'object'
    or jsonb_typeof(p_definition->'on') is distinct from 'boolean'
    or jsonb_typeof(p_definition->'items') is distinct from 'array'
    or jsonb_array_length(p_definition->'items') > 200 then
    raise exception 'Invalid agenda template';
  end if;
  for item in select value from jsonb_array_elements(p_definition->'items') loop
    if jsonb_typeof(item) <> 'object'
      or length(btrim(coalesce(item->>'name', ''))) not between 1 and 200
      or length(btrim(coalesce(item->>'publicName', ''))) > 200
      or jsonb_typeof(item->'show') is distinct from 'boolean' then
      raise exception 'Invalid agenda template';
    end if;
    items := items || jsonb_build_object(
      'name', btrim(item->>'name'),
      'publicName', btrim(coalesce(item->>'publicName', '')),
      'show', item->'show');
  end loop;
  insert into private.public_agenda_templates(org_id, definition, updated_by)
  values (p_org, jsonb_build_object('on', p_definition->'on', 'items', items,
    'lines', private.clean_public_lines(p_definition->'lines')), auth.uid())
  on conflict (org_id) do update
    set definition = excluded.definition, updated_at = now(), updated_by = excluded.updated_by;
end $$;
revoke all on function public.save_public_agenda_template(uuid, jsonb) from public, anon;
grant execute on function public.save_public_agenda_template(uuid, jsonb) to authenticated;

-- Same function as before plus the public agenda of what was added (grants kept).
CREATE OR REPLACE FUNCTION public.apply_live_changes(p_meeting uuid, p_revision uuid, p_include_current boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; live public.meeting_live_state; p private.live_pending_changes; r public.meeting_revisions;
  holder uuid; key uuid; d jsonb; instant timestamptz; old_active uuid; new_active uuid; new_part uuid;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting) for update;
  if not found or not private.can(m.org_id, 'operate_live') then raise exception 'Forbidden' using errcode = '42501'; end if;
  select * into live from public.meeting_live_state where meeting_id = m.id for update;
  if live.meeting_id is null or live.status is distinct from 'running' then raise exception 'Meeting not running' using errcode = 'CU204'; end if;
  -- Only whoever controls now applies (L1116): a stale screen cannot.
  select controller_user_id into holder from private.live_control where meeting_id = m.id for share;
  if holder is null or holder is distinct from auth.uid() then raise exception 'Another operator has control' using errcode = 'CU201'; end if;
  select * into p from private.live_pending_changes where meeting_id = m.id for update;
  if p.meeting_id is null or p_revision is null or p.revision_id is distinct from p_revision then raise exception 'Pending changes changed' using errcode = 'CU223'; end if;
  select * into r from public.meeting_revisions where id = p.revision_id and meeting_id = m.id and published_at is null;
  if r.id is null then raise exception 'Pending changes changed' using errcode = 'CU223'; end if;
  old_active = live.active_block_id;
  select client_key into key from public.meeting_blocks where id = old_active;
  d = private.live_revision_diff(m.id, live.revision_id, r.id, key);
  if private.live_diff_is_empty(d) then raise exception 'Pending changes changed' using errcode = 'CU223'; end if;
  if (d ->> 'currentRemoved')::boolean and not coalesce(p_include_current, false) then raise exception 'Current activity removed: confirmation required' using errcode = 'CU213'; end if;
  instant = clock_timestamp();
  -- The current activity stays as it is running unless the changes to it were confirmed.
  if key is not null and (d ->> 'currentChanged')::boolean and not coalesce(p_include_current, false) then
    update public.meeting_blocks nb set name = ob.name, duration_seconds = ob.duration_seconds, kind = ob.kind
      from public.meeting_blocks ob
     where ob.id = old_active and nb.revision_id = r.id and nb.client_key = ob.client_key;
  end if;
  -- Re-point what already ran to the new revision's blocks and parts.
  update private.part_executions pe set part_id = np.id, block_id = nb.id
    from public.block_parts op
    join public.meeting_blocks ob on ob.id = op.block_id
    join public.meeting_blocks nb on nb.revision_id = r.id and nb.client_key = ob.client_key
    join public.block_parts np on np.block_id = nb.id and np.client_key = op.client_key
   where pe.part_id = op.id and pe.meeting_id = m.id and ob.revision_id = live.revision_id;
  update private.block_executions e set block_id = nb.id
    from public.meeting_blocks ob
    join public.meeting_blocks nb on nb.revision_id = r.id and nb.client_key = ob.client_key
   where e.block_id = ob.id and e.meeting_id = m.id and ob.revision_id = live.revision_id;
  -- Parts that have no counterpart in the new revision cannot stay running.
  update private.part_executions pe set actual_ended_at = instant
   where pe.meeting_id = m.id and pe.actual_ended_at is null
     and not exists (select 1 from public.meeting_blocks nb where nb.id = pe.block_id and nb.revision_id = r.id);
  select id into new_active from public.meeting_blocks where revision_id = r.id and client_key = key;
  if old_active is not null and new_active is null then
    -- The current activity was removed (confirmed): it ends now and nothing is current.
    update private.block_executions set actual_ended_at = instant where meeting_id = m.id and block_id = old_active and actual_ended_at is null;
    update private.part_executions set actual_ended_at = instant where meeting_id = m.id and block_id = old_active and actual_ended_at is null;
  elsif new_active is not null then
    select part_id into new_part from private.part_executions
     where meeting_id = m.id and block_id = new_active and actual_ended_at is null order by actual_started_at desc limit 1;
  end if;
  -- Publish like publish_revision, but without its draft/permission checks (the
  -- draft was already checked when it was sent) and moving the live first.
  insert into public.assignment_events(org_id, assignment_id, event, actor_user_id, details_json)
  select m.org_id, a.id, 'removed_from_published_plan', auth.uid(), jsonb_build_object('previous_revision', m.published_revision_id, 'revision', r.id)
  from public.assignments a where a.meeting_id = m.id
   and exists (select 1 from public.meeting_blocks b where b.revision_id = m.published_revision_id and (a.block_id = b.id or exists (select 1 from public.block_assignment_links l where l.assignment_id = a.id and l.block_id = b.id)))
   and not exists (select 1 from public.meeting_blocks b where b.revision_id = r.id and (a.block_id = b.id or exists (select 1 from public.block_assignment_links l where l.assignment_id = a.id and l.block_id = b.id)));
  -- Nobody was asked about the public agenda here: what was not in the live
  -- program stays out of it until somebody chooses it when publishing.
  update public.meeting_blocks nb set visibility = 'internal'
   where nb.revision_id = r.id and nb.visibility = 'public'
     and not exists (select 1 from public.meeting_blocks ob where ob.revision_id = live.revision_id and ob.client_key = nb.client_key);
  update public.meeting_revisions set published_at = now() where id = r.id;
  update public.meeting_live_state set revision_id = r.id, active_block_id = new_active,
    active_part_id = case when new_active is null then null else new_part end, version = version + 1 where meeting_id = m.id;
  update public.meetings set published_revision_id = r.id,
    draft_revision_id = case when draft_revision_id = r.id then null else draft_revision_id end,
    status = 'published', version = version + 1,
    title = coalesce(r.title, m.title), date = coalesce(r.local_date, m.date),
    start_local_time = coalesce(r.start_local_time, m.start_local_time), timezone = r.timezone,
    meeting_type_id = case when r.title is null then m.meeting_type_id else r.meeting_type_id end,
    series_id = case when r.title is null then m.series_id else r.series_id end where id = m.id;
  delete from private.live_pending_changes where meeting_id = m.id;
  insert into private.live_change_events(meeting_id, kind, revision_id, actor_user_id, include_current, summary)
  values (m.id, 'applied', r.id, auth.uid(), coalesce(p_include_current, false), d);
  return jsonb_build_object('ok', true);
end $function$;
