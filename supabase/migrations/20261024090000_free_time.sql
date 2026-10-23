-- Free time between activities (option A): a block kind `free` beside
-- `activity`. Times stay the sum of durations everywhere, so a free time
-- moves later activities exactly like an activity does.
-- * Editor: writes and returns `kind`; free time takes no responsibles or
--   parallel activities. Older clients without `kind` write activities.
-- * Public agenda: free time reads «Libre» with `is_free`; internal free
--   time is hidden but still counts for the following times.
-- * Live snapshot: each block carries its kind.
-- * Puntualidad: free time is not listed as an activity.
-- The functions below are their current definitions (20261023090000,
-- 20261023100100, 20261023110000) with only `kind` added.
alter table public.meeting_blocks
  add column kind text not null default 'activity' check (kind in ('activity', 'free'));

create or replace function private.write_editor_revision(p_meeting uuid,p_metadata jsonb,p_blocks jsonb,p_reset_people boolean default false)
returns uuid language plpgsql security definer set search_path='' as $$
declare m public.meetings; rev uuid; sequence integer; b jsonb; sub jsonb; person jsonb; key uuid; new_block_id uuid; old_block uuid; existing_assignment uuid; ref uuid; idx integer=0; old public.meeting_blocks; definition jsonb; selected_team uuid; selected_role uuid;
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
 if length(trim(b->>'name')) not between 1 and 200 or coalesce(b->>'visibility','public') not in ('public','internal') or length(coalesce(b->>'notes',''))>12000 or length(btrim(coalesce(b->>'liveNote','')))>140 or coalesce(b->>'kind','activity') not in ('activity','free') or (b->>'kind'='free' and (jsonb_array_length(coalesce(b->'responsibles','[]'))>0 or jsonb_array_length(coalesce(b->'subactivities','[]'))>0)) then raise exception 'Invalid block';end if;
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
 idx=idx+1;
 end loop;
 return rev;end
$$;

create or replace function private.editor_snapshot(p_meeting uuid,p_revision uuid default null) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('meetingId',m.id,'version',m.version,'revisionId',r.id,'publishedRevisionId',m.published_revision_id,
 'metadata',jsonb_build_object('title',coalesce(r.title,m.title),'date',coalesce(r.local_date,m.date)::text,'startLocalTime',to_char(coalesce(r.start_local_time,m.start_local_time),'HH24:MI'),'timezone',coalesce(r.timezone,m.timezone),'meetingTypeId',case when r.title is null then m.meeting_type_id else r.meeting_type_id end,'seriesId',case when r.title is null then m.series_id else r.series_id end),
 'blocks',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'clientKey',b.client_key,'blockTypeId',b.block_type_id,'teamId',b.team_id,'name',b.name,'durationSeconds',b.duration_seconds,'visibility',b.visibility,'kind',b.kind,'notes',coalesce(d.notes,''),'liveNote',coalesce(b.live_note,''),'fieldSchema',b.field_schema_snapshot,'customFields',coalesce(d.custom_fields_json,'{}'),
 'songIds',coalesce((select jsonb_agg(song_id order by sort_order) from public.block_songs where block_id=b.id),'[]'),
 'songKeys',coalesce((select jsonb_object_agg(song_id,musical_key) from public.block_songs where block_id=b.id and musical_key is not null),'{}'),
 'announcementIds',coalesce((select jsonb_agg(announcement_id order by sort_order) from public.block_announcements where block_id=b.id),'[]'),
 'messageIds',coalesce((select jsonb_agg(message_id order by sort_order) from public.block_messages where block_id=b.id),'[]'),
 'resourceIds',coalesce((select jsonb_agg(resource_id) from public.resource_links where block_id=b.id),'[]'),
 'responsibles',coalesce((select jsonb_agg(jsonb_build_object('assignmentId',a.id,'personId',a.person_id,'teamId',a.team_id,'roleId',a.role_id)) from public.assignments a where a.org_id=m.org_id and a.meeting_id=m.id and a.replaced_by_id is null and (a.block_id=b.id or exists(select 1 from public.block_assignment_links l where l.assignment_id=a.id and l.block_id=b.id))),'[]'),
 'subactivities',coalesce((select jsonb_agg(jsonb_build_object('clientKey',s.client_key,'title',s.title,'teamId',s.team_id,'personId',s.person_id,'offsetSeconds',s.offset_seconds,'durationSeconds',s.duration_seconds,'notes',coalesce(s.notes,''),'fieldSchema',s.field_schema_snapshot,'customFields',s.custom_fields_json)) from public.block_subactivities s where s.block_id=b.id),'[]')) order by b.sort_order) from public.meeting_blocks b left join public.block_details d on d.block_id=b.id where b.revision_id=r.id),'[]'))
 from public.meetings m left join public.meeting_revisions r on r.id=coalesce(p_revision,m.draft_revision_id,m.published_revision_id) and r.meeting_id=m.id where m.id=p_meeting
$$;

create or replace function public.get_live_snapshot(p_meeting uuid) returns jsonb language plpgsql security definer set search_path='' as $$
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
 from public.meeting_blocks b where b.revision_id=r.id)
 select jsonb_build_object('meetingId',m.id,'title',coalesce(r.title,m.title),'revisionId',r.id,'timezone',r.timezone,
 'version',coalesce(live.version,0),'status',coalesce(live.status,'ready'),'canOperate',private.can(m.org_id,'operate_live'),
 'startedAt',live.started_at,'closedAt',live.closed_at,'activeBlockId',live.active_block_id,'serverNow',clock_timestamp(),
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
 'files',coalesce((select jsonb_agg(jsonb_build_object('id',rs.id,'title',rs.title,'url',rs.url,'hasFile',rs.storage_path is not null) order by rs.title)
   from public.resource_links rl join public.resources rs on rs.id=rl.resource_id
   where rl.block_id=b.id and (private.can(rs.org_id,'read_content') or private.block_can(b.id,'read_content'))),'[]'::jsonb)
 ) order by b.sort_order,b.id) from planned b left join private.block_executions e on e.block_id=b.id),'[]'::jsonb)) into result;
 return result;
end $$;

create or replace function public.timing_report(p_org uuid, p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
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
    join public.meeting_blocks b on b.revision_id = mt.revision_id
    left join private.block_executions e on e.block_id = b.id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'meetingId', mt.id, 'title', mt.title, 'date', mt.day::text,
    'plannedStart', mt.scheduled_start, 'startedAt', mt.started_at, 'closedAt', mt.closed_at,
    'plannedSeconds', (select coalesce(sum(duration_seconds), 0) from blocks where meeting_id = mt.id),
    'actualSeconds', round(extract(epoch from mt.closed_at - mt.started_at)),
    'blocks', (select coalesce(jsonb_agg(jsonb_build_object(
        'name', bl.name,
        'plannedStart', bl.planned_start,
        'plannedSeconds', bl.duration_seconds,
        'actualStart', bl.actual_started_at,
        'actualSeconds', case when bl.actual_ended_at is not null
          then round(extract(epoch from bl.actual_ended_at - bl.actual_started_at)) end
      ) order by bl.sort_order, bl.id), '[]'::jsonb) from blocks bl where bl.meeting_id = mt.id and bl.kind <> 'free')
  ) order by mt.day desc, mt.id), '[]'::jsonb)
  into result
  from meetings mt;
  return result;
end
$$;

-- The return type gains `is_free`, so the function is recreated.
drop function public.public_agenda(uuid);
create function public.public_agenda(p_meeting uuid default null) returns table(meeting_id uuid,activity text,starts_at timestamptz,duration_seconds integer,timezone text,sort_order integer,is_free boolean) language sql stable security definer set search_path='' as $$
 with upcoming as (
 select m.id,r.id revision_id,r.scheduled_start,r.timezone from public.meetings m join public.meeting_revisions r on r.id=m.published_revision_id and r.meeting_id=m.id
 where m.status='published' and r.published_at is not null and (p_meeting is null or m.id=p_meeting) and (p_meeting is not null or r.scheduled_start>=now()-interval '1 day') order by r.scheduled_start limit 20
 ), timed as (
 select u.id,u.timezone,b.name,b.kind,b.visibility,b.sort_order,b.duration_seconds,u.scheduled_start+coalesce(sum(b.duration_seconds) over(partition by u.id order by b.sort_order rows between unbounded preceding and 1 preceding),0)*interval '1 second' s
 from upcoming u join public.meeting_blocks b on b.revision_id=u.revision_id
 ) select id,case when kind='free' then 'Libre' else name end,s,duration_seconds,timezone,sort_order,kind='free' from timed where visibility='public' order by s,sort_order
$$;
revoke all on function public.public_agenda(uuid) from public;
grant execute on function public.public_agenda(uuid) to anon,authenticated;
