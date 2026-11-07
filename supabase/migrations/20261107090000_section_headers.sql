-- Section headers: a block kind `header` beside `activity` and `free`.
-- A header has a name and no time (duration 0), takes no responsibles, guests,
-- parts or parallel activities, and groups the rows that follow it in the editor
-- and the internal agenda. It never reaches live, the public agenda, the next
-- block logic or Puntualidad. Additive: older rows and clients are unchanged
-- (a client that omits `kind` still writes activities).
alter table public.meeting_blocks drop constraint meeting_blocks_kind_check;
alter table public.meeting_blocks
  add constraint meeting_blocks_kind_check check (kind in ('activity', 'free', 'header'));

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
 if length(trim(p_metadata->>'title')) not between 1 and 200 or (p_metadata->>'startLocalTime') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or (p_metadata->>'date') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Invalid meeting metadata';end if;
 if not exists(select 1 from pg_catalog.pg_timezone_names where name=p_metadata->>'timezone') then raise exception 'Invalid IANA timezone';end if;
 select coalesce(max(revision),0)+1 into sequence from public.meeting_revisions where meeting_id=m.id;
 insert into public.meeting_revisions(org_id,meeting_id,revision,created_by,scheduled_start,timezone,title,local_date,start_local_time,meeting_type_id,series_id)
 values(m.org_id,m.id,sequence,auth.uid(),((p_metadata->>'date')::date+(p_metadata->>'startLocalTime')::time) at time zone (p_metadata->>'timezone'),p_metadata->>'timezone',trim(p_metadata->>'title'),(p_metadata->>'date')::date,(p_metadata->>'startLocalTime')::time,(p_metadata->>'meetingTypeId')::uuid,(p_metadata->>'seriesId')::uuid) returning id into rev;
 for b in select value from jsonb_array_elements(p_blocks) loop
 if length(trim(b->>'name')) not between 1 and 200 or coalesce(b->>'visibility','public') not in ('public','internal') or length(coalesce(b->>'notes',''))>12000 or length(btrim(coalesce(b->>'liveNote','')))>140 or coalesce(b->>'kind','activity') not in ('activity','free','header') or (b->>'kind'='header' and coalesce((b->>'durationSeconds')::integer,0)<>0) or jsonb_typeof(coalesce(b->'guests','[]'))<>'array' or jsonb_array_length(coalesce(b->'guests','[]'))>20 or (b->>'kind' in ('free','header') and (jsonb_array_length(coalesce(b->'responsibles','[]'))>0 or jsonb_array_length(coalesce(b->'subactivities','[]'))>0 or jsonb_array_length(coalesce(b->'guests','[]'))>0)) then raise exception 'Invalid block';end if;
 old_block=(b->>'id')::uuid; old=null;
 if old_block is not null then
 select * into old from public.meeting_blocks where id=old_block and org_id=m.org_id;
 if old.id is null or (not p_reset_people and not exists(select 1 from public.meeting_revisions where id=old.revision_id and meeting_id=m.id)) then raise exception 'Invalid source block';end if;
 end if;
 definition=coalesce(b->'fieldSchema','[]'::jsonb);
 perform private.check_fields(definition,coalesce(b->'customFields','{}'::jsonb));
 insert into public.meeting_blocks(org_id,revision_id,block_type_id,team_id,sort_order,name,duration_seconds,visibility,client_key,live_note,kind)
 values(m.org_id,rev,(b->>'blockTypeId')::uuid,(b->>'teamId')::uuid,idx,trim(b->>'name'),(b->>'durationSeconds')::integer,coalesce(b->>'visibility','public'),coalesce((b->>'clientKey')::uuid,gen_random_uuid()),nullif(btrim(coalesce(b->>'liveNote','')),''),coalesce(b->>'kind','activity')) returning id into new_block_id;
 update public.meeting_blocks set field_schema_snapshot=definition,type_version=case when old.block_type_id is not distinct from (b->>'blockTypeId')::uuid and definition is distinct from (select t.field_schema_json from public.block_types t where t.id=(b->>'blockTypeId')::uuid and t.org_id=m.org_id) then coalesce(old.type_version,type_version) else type_version end where id=new_block_id;
 insert into public.block_details(org_id,block_id,notes,custom_fields_json) values(m.org_id,new_block_id,coalesce(b->>'notes',''),coalesce(b->'customFields','{}'::jsonb));
 for ref in select value::text::uuid from jsonb_array_elements_text(coalesce(b->'songIds','[]')) loop insert into public.block_songs(org_id,block_id,song_id,sort_order,musical_key) values(m.org_id,new_block_id,ref,(select count(*) from public.block_songs where block_id=new_block_id),nullif(btrim(coalesce(b->'songKeys'->>ref::text,'')),''));end loop;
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
 if selected_role is not null and not exists(select 1 from public.roles where id=selected_role and org_id=m.org_id and (team_id is null or team_id is not distinct from selected_team)) then raise exception 'Invalid responsible role';end if;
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
 idx=idx+1;
 end loop;
 return rev;end
$function$;

CREATE OR REPLACE FUNCTION public.get_live_snapshot(p_meeting uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; live public.meeting_live_state; r public.meeting_revisions; result jsonb; operator boolean;
begin
 select * into m from public.meetings where id=p_meeting;
 if not found or not(private.can(m.org_id,'read_agenda') or private.can(m.org_id,'plan') or private.can(m.org_id,'operate_live')) then raise exception 'Forbidden';end if;
 select * into live from public.meeting_live_state where meeting_id=m.id;
 if live.meeting_id is null and (m.published_revision_id is null or m.status<>'published') then raise exception 'Published meeting required';end if;
 select * into r from public.meeting_revisions where id=coalesce(live.revision_id,m.published_revision_id);
 operator=private.can(m.org_id,'operate_live') or private.can(m.org_id,'plan');
 with planned as (
 select b.*,r.scheduled_start+coalesce(sum(b.duration_seconds) over(order by b.sort_order,b.id rows between unbounded preceding and 1 preceding),0)*interval '1 second' planned_start
 from public.meeting_blocks b where b.revision_id=r.id and b.kind<>'header')
 select jsonb_build_object('meetingId',m.id,'title',coalesce(r.title,m.title),'revisionId',r.id,'timezone',r.timezone,
 'version',coalesce(live.version,0),'status',coalesce(live.status,'ready'),'canOperate',private.can(m.org_id,'operate_live'),'canLead',private.can_lead_live(m.org_id),
 'startedAt',live.started_at,'closedAt',live.closed_at,'activeBlockId',live.active_block_id,'activePartId',live.active_part_id,'serverNow',clock_timestamp(),
 -- The stage view is public to everyone who can open the live screen.
 'stageMessage',(select jsonb_build_object('id',lm.id,'body',lm.body,'at',lm.created_at) from public.live_messages lm
   where lm.meeting_id=m.id and lm.target='stage' and lm.cleared_at is null order by lm.created_at desc limit 1),
 'messageTeams',case when private.can(m.org_id,'operate_live') then coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'name',t.name) order by t.name) from private.live_message_teams(m.id) t),'[]'::jsonb) else '[]'::jsonb end,
 -- Only before the start, and only for who can still act on it.
 'confirmations',case when live.meeting_id is null and operator then jsonb_build_object(
   'unavailable',(select count(*) from public.assignments a where a.meeting_id=m.id and a.replaced_by_id is null and a.status='unavailable'),
   'pending',(select count(*) from public.assignments a where a.meeting_id=m.id and a.replaced_by_id is null and a.status='pending')) end,
 'blocks',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'name',b.name,'kind',b.kind,'durationSeconds',b.duration_seconds,'plannedStart',b.planned_start,
 'actualStart',e.actual_started_at,'actualEnd',e.actual_ended_at,'status',case when e.actual_ended_at is not null then 'finished' when e.actual_started_at is not null then 'running' else 'pending' end,
 'liveNote',case when operator then b.live_note end,
 'parts',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'title',p.title,'durationSeconds',p.duration_seconds,
   'status',case when pe.actual_ended_at is not null or e.actual_ended_at is not null then 'finished' when pe.actual_started_at is not null then 'running' else 'pending' end,
   'actualStart',pe.actual_started_at,'actualEnd',pe.actual_ended_at,
   'personName',case when pp.id is not null and (private.my_person(m.org_id,pp.id) or private.can(m.org_id,'read_people')) then concat(pp.first_name,' ',pp.last_name) end,
   'note',case when operator then nullif(p.note,'') end,
   'areaNotes',case when operator then p.area_notes else coalesce((select jsonb_object_agg(x.key,x.value) from jsonb_each(p.area_notes) x
      where exists(select 1 from public.area_roles ar where ar.org_id=m.org_id and ar.user_id=auth.uid() and ar.team_id::text=x.key)),'{}'::jsonb) end
  ) order by p.sort_order,p.id)
  from public.block_parts p left join public.people pp on pp.id=p.person_id left join private.part_executions pe on pe.part_id=p.id where p.block_id=b.id),'[]'::jsonb),
 'guests',coalesce((select jsonb_agg(jsonb_build_object('name',g.name,'role',g.role) order by g.sort_order) from public.block_guests g where g.block_id=b.id),'[]'::jsonb),
 'people',coalesce((select jsonb_agg(jsonb_build_object(
     'name',case when private.my_person(a.org_id,a.person_id) or private.can(a.org_id,'read_people',coalesce(pos.team_id,a.team_id,b.team_id)) then concat(pe.first_name,' ',pe.last_name) end,
     'team',t.name,'role',ro.name) order by t.name nulls last,ro.name nulls last,pe.first_name,pe.last_name)
   from public.assignments a
   join public.people pe on pe.id=a.person_id
   left join public.meeting_required_positions pos on pos.id=a.position_id
   left join public.teams t on t.id=coalesce(pos.team_id,a.team_id,b.team_id)
   left join public.roles ro on ro.id=a.role_id
   where a.meeting_id=m.id and a.replaced_by_id is null and a.status<>'unavailable'
     and (a.block_id=b.id or exists(select 1 from public.block_assignment_links l where l.assignment_id=a.id and l.block_id=b.id))),'[]'::jsonb),
 'participants',coalesce((select jsonb_agg(jsonb_build_object(
     'kind',case when bp.group_id is null then 'person' else 'group' end,
     'name',case when bp.person_id is not null and (private.is_production(m.org_id) or private.can(m.org_id,'read_people') or private.my_person(bp.org_id,bp.person_id)) then concat(pp.first_name,' ',pp.last_name) end,
     'role',case when bp.group_id is null then bp.function else g.name end) order by bp.created_at,bp.id)
   from public.block_participants bp
   left join public.people pp on pp.id=bp.person_id
   left join public.meeting_groups g on g.id=bp.group_id
   where bp.meeting_id=m.id and bp.block_key=b.client_key and bp.status<>'unavailable'),'[]'::jsonb),
 'files',coalesce((select jsonb_agg(jsonb_build_object('id',rs.id,'title',rs.title,'url',rs.url,'hasFile',rs.storage_path is not null) order by rs.title)
   from public.resource_links rl join public.resources rs on rs.id=rl.resource_id
   where rl.block_id=b.id and (private.can(rs.org_id,'read_content') or private.block_can(b.id,'read_content'))),'[]'::jsonb)
 ) order by b.sort_order,b.id) from planned b left join private.block_executions e on e.block_id=b.id),'[]'::jsonb)) into result;
 return result;
end $function$;

CREATE OR REPLACE FUNCTION public.transition_live(p_meeting uuid, p_version integer, p_request uuid, p_command text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare effective text; part uuid; holder uuid; m public.meetings; live public.meeting_live_state; prior private.meeting_live_events; block uuid; instant timestamptz;
begin
 select * into m from public.meetings where id=p_meeting for update;
 if not found or not private.can(m.org_id,'operate_live') then raise exception 'Forbidden';end if;
 if p_request is null or p_version is null or p_command is null or p_command not in ('start','next','finish_block','close','next_part') then raise exception 'Invalid live command';end if;
 if p_command in ('start','close') and not private.can_lead_live(m.org_id) then raise exception 'Only the Responsable or Admin can start or close the meeting';end if;
 select * into prior from private.meeting_live_events where meeting_id=m.id and request_id=p_request;
 if found then
 if prior.command<>p_command or prior.expected_version<>p_version then raise exception 'Request conflict';end if;
 return public.get_live_snapshot(m.id);
 end if;
 select controller_user_id into holder from private.live_control where meeting_id=m.id;
 -- One controller at a time (plan 26/10, step 5): the others must take control first.
 if p_command<>'start' and holder is not null and holder is distinct from auth.uid() then raise exception 'Another operator has control';end if;
 select * into live from public.meeting_live_state where meeting_id=m.id for update;
 if coalesce(live.version,0)<>p_version then raise exception 'Live version conflict';end if;
 instant=clock_timestamp();
 if p_command='start' then
 if live.meeting_id is not null or m.status<>'published' or m.published_revision_id is null then raise exception 'Published unstarted meeting required';end if;
 select id into block from public.meeting_blocks where revision_id=m.published_revision_id and kind<>'header' order by sort_order,id limit 1;
 if block is null then raise exception 'Meeting has no activities';end if;
 insert into public.meeting_live_state(meeting_id,org_id,revision_id,active_block_id,status,started_at,version) values(m.id,m.org_id,m.published_revision_id,block,'running',instant,1);
 insert into private.block_executions(meeting_id,block_id,actual_started_at) values(m.id,block,instant);
 select id into part from public.block_parts where block_id=block order by sort_order,id limit 1;
 if part is not null then insert into private.part_executions(meeting_id,part_id,block_id,actual_started_at) values(m.id,part,block,instant);update public.meeting_live_state set active_part_id=part where meeting_id=m.id;end if;
 insert into private.live_control(meeting_id,controller_user_id,taken_at) values(m.id,auth.uid(),instant);
 insert into private.live_control_events(meeting_id,user_id,previous_user_id,action,at) values(m.id,auth.uid(),null,'start',instant);
 else
 if live.status is distinct from 'running' then raise exception 'Meeting not running';end if;
 effective=p_command;
 if p_command in ('finish_block','next_part') and live.active_block_id is null then raise exception 'No active activity';end if;
 if p_command='next_part' then
 if not exists(select 1 from public.block_parts where block_id=live.active_block_id) then raise exception 'No parts in this activity';end if;
 select p.id into part from public.block_parts p where p.block_id=live.active_block_id and not exists(select 1 from private.part_executions e where e.part_id=p.id) order by p.sort_order,p.id limit 1;
 if part is not null then
 update private.part_executions set actual_ended_at=instant where block_id=live.active_block_id and actual_ended_at is null;
 insert into private.part_executions(meeting_id,part_id,block_id,actual_started_at) values(m.id,part,live.active_block_id,instant);
 update public.meeting_live_state set active_part_id=part,version=version+1 where meeting_id=m.id;
 insert into private.meeting_live_events(meeting_id,request_id,command,expected_version,actor_user_id,at) values(m.id,p_request,p_command,p_version,auth.uid(),instant);
 return public.get_live_snapshot(m.id);
 end if;
 effective='next';
 end if;
 if live.active_block_id is not null then update private.block_executions set actual_ended_at=instant where block_id=live.active_block_id and actual_ended_at is null;update private.part_executions set actual_ended_at=instant where block_id=live.active_block_id and actual_ended_at is null;end if;
 block=null;
 if effective='next' then
 select b.id into block from public.meeting_blocks b where b.revision_id=live.revision_id and b.kind<>'header' and not exists(select 1 from private.block_executions e where e.block_id=b.id) order by b.sort_order,b.id limit 1;
 if block is null and live.active_block_id is null then raise exception 'No pending activities';end if;
 if block is not null then insert into private.block_executions(meeting_id,block_id,actual_started_at) values(m.id,block,instant);
 select id into part from public.block_parts where block_id=block order by sort_order,id limit 1;
 if part is not null then insert into private.part_executions(meeting_id,part_id,block_id,actual_started_at) values(m.id,part,block,instant);end if;end if;
 end if;
 update public.meeting_live_state set active_block_id=block,active_part_id=case when block is null then null else part end,status=case when p_command='close' then 'finished' else 'running' end,
 closed_at=case when p_command='close' then instant else null end,version=version+1 where meeting_id=m.id;
 if p_command='close' then update public.meetings set status='finished',closed_at=instant,version=version+1 where id=m.id;end if;
 end if;
 insert into private.meeting_live_events(meeting_id,request_id,command,expected_version,actor_user_id,at) values(m.id,p_request,p_command,p_version,auth.uid(),instant);
 return public.get_live_snapshot(m.id);
end $function$;

CREATE OR REPLACE FUNCTION public.public_agenda(p_meeting uuid DEFAULT NULL::uuid)
 RETURNS TABLE(meeting_id uuid, activity text, starts_at timestamp with time zone, duration_seconds integer, timezone text, sort_order integer, is_free boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 with upcoming as (
 select m.id,r.id revision_id,r.scheduled_start,r.timezone from public.meetings m join public.meeting_revisions r on r.id=m.published_revision_id and r.meeting_id=m.id
 where m.status='published' and r.published_at is not null and (p_meeting is null or m.id=p_meeting) and (p_meeting is not null or r.scheduled_start>=now()-interval '1 day') order by r.scheduled_start limit 20
 ), timed as (
 select u.id,u.timezone,b.name,b.kind,b.visibility,b.sort_order,b.duration_seconds,u.scheduled_start+coalesce(sum(b.duration_seconds) over(partition by u.id order by b.sort_order rows between unbounded preceding and 1 preceding),0)*interval '1 second' s
 from upcoming u join public.meeting_blocks b on b.revision_id=u.revision_id
 ) select id,case when kind='free' then 'Libre' else name end,s,duration_seconds,timezone,sort_order,kind='free' from timed where visibility='public' and kind<>'header' order by s,sort_order
$function$;

CREATE OR REPLACE FUNCTION public.timing_report(p_org uuid, p_from date, p_to date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  result jsonb;
begin
  if not private.can(p_org, 'administer') then raise exception 'Forbidden'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 730 then
    raise exception 'Invalid range';
  end if;
  with meetings as (
    select m.id, coalesce(r.title, m.title) as title,
      coalesce(r.local_date, m.date) as day, r.id as revision_id,
      r.scheduled_start, live.started_at, live.closed_at
    from public.meetings m
    join public.meeting_live_state live on live.meeting_id = m.id and live.status = 'finished'
      and live.closed_at is not null
    join public.meeting_revisions r on r.id = live.revision_id
    where m.org_id = p_org and coalesce(r.local_date, m.date) between p_from and p_to
  ), blocks as (
    select mt.id as meeting_id, b.id, b.name, b.kind, b.sort_order, b.duration_seconds,
      mt.scheduled_start + coalesce(sum(b.duration_seconds) over (
        partition by mt.id order by b.sort_order, b.id
        rows between unbounded preceding and 1 preceding), 0) * interval '1 second' as planned_start,
      e.actual_started_at, e.actual_ended_at
    from meetings mt
    join public.meeting_blocks b on b.revision_id = mt.revision_id and b.kind <> 'header'
    left join private.block_executions e on e.block_id = b.id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'meetingId', mt.id, 'title', mt.title, 'date', mt.day::text,
    'plannedStart', mt.scheduled_start, 'startedAt', mt.started_at, 'closedAt', mt.closed_at,
    'plannedSeconds', (select coalesce(sum(duration_seconds), 0) from blocks where meeting_id = mt.id),
    'actualSeconds', round(extract(epoch from mt.closed_at - mt.started_at)),
    'blocks', (select coalesce(jsonb_agg(jsonb_build_object(
        'name', bl.name,
        'free', bl.kind = 'free',
        'plannedStart', bl.planned_start,
        'plannedSeconds', bl.duration_seconds,
        'actualStart', bl.actual_started_at,
        'actualSeconds', case when bl.actual_ended_at is not null
          then round(extract(epoch from bl.actual_ended_at - bl.actual_started_at)) end
      ) order by bl.sort_order, bl.id), '[]'::jsonb) from blocks bl where bl.meeting_id = mt.id)
  ) order by mt.day desc, mt.id), '[]'::jsonb)
  into result
  from meetings mt;
  return result;
end
$function$;

-- The area-prep picker lists activities, not section titles.
CREATE OR REPLACE FUNCTION public.list_area_blocks(p_meeting uuid, p_team uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.can_see_area(m.org_id, m.id, p_team) then raise exception 'Forbidden'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('blockKey', b.client_key, 'name', b.name, 'durationSeconds', b.duration_seconds) order by b.sort_order)
    from public.meeting_blocks b where b.revision_id = coalesce(m.draft_revision_id, m.published_revision_id) and b.kind <> 'header'), '[]'::jsonb);
end $function$;
