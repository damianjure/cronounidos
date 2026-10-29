-- U6 · Blocks with sequential parts and «Siguiente parte» in the live.
-- Parts belong to the revision like guests (written by the editor, frozen once
-- published). They are sequential: the parallel sub-activities are untouched.
-- Live execution of parts is kept in a private table; the active part lives in
-- meeting_live_state so each transition stays one versioned, idempotent command.
create table public.block_parts(
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  block_id uuid not null,
  client_key uuid not null default gen_random_uuid(),
  sort_order integer not null check (sort_order >= 0),
  title text not null check (length(btrim(title)) between 1 and 200),
  person_id uuid,
  duration_seconds integer not null check (duration_seconds between 0 and 86400),
  note text not null default '' check (length(note) <= 500),
  area_notes jsonb not null default '{}' check (jsonb_typeof(area_notes) = 'object'),
  foreign key (org_id, block_id) references public.meeting_blocks(org_id, id),
  foreign key (org_id, person_id) references public.people(org_id, id)
);
create index block_parts_block on public.block_parts(block_id, sort_order);
create index block_parts_person on public.block_parts(org_id, person_id) where person_id is not null;
alter table public.block_parts enable row level security;
revoke all on public.block_parts from public, anon, authenticated;
grant select on public.block_parts to authenticated;
create policy read_rows on public.block_parts for select to authenticated
  using (private.block_can(block_id, 'read_content'));
create trigger freeze_content before insert or update or delete on public.block_parts
  for each row execute function private.freeze_block();

create table private.part_executions(
  part_id uuid primary key references public.block_parts(id),
  meeting_id uuid not null references public.meetings(id),
  block_id uuid not null references public.meeting_blocks(id),
  actual_started_at timestamptz not null,
  actual_ended_at timestamptz,
  check (actual_ended_at is null or actual_ended_at >= actual_started_at)
);
create index part_executions_meeting_idx on private.part_executions(meeting_id);
create index part_executions_block_idx on private.part_executions(block_id);
alter table private.part_executions enable row level security;
revoke all on private.part_executions from public, anon, authenticated;
alter table public.meeting_live_state add column active_part_id uuid references public.block_parts(id);
create index meeting_live_state_active_part_idx on public.meeting_live_state(active_part_id) where active_part_id is not null;

-- The editor writes and returns parts: the two functions are rewritten in
-- place from their current definition so every earlier clause is kept.
do $migration$
declare definition text; patched text;
begin
  definition = pg_catalog.pg_get_functiondef('private.write_editor_revision(uuid,jsonb,jsonb,boolean)'::regprocedure);
  patched = replace(definition, 'guest_index integer;', 'guest_index integer; part jsonb; part_index integer; part_total integer;');
  if patched = definition then raise exception 'Expected editor declaration not found'; end if;
  definition = patched;
  patched = replace(definition, 'idx=idx+1;', $part$part_index=0;part_total=0;
 if jsonb_typeof(coalesce(b->'parts','[]'))<>'array' or jsonb_array_length(coalesce(b->'parts','[]'))>30 or (jsonb_array_length(coalesce(b->'parts','[]'))>0 and coalesce(b->>'kind','activity')='free') then raise exception 'Invalid parts';end if;
 for part in select value from jsonb_array_elements(coalesce(b->'parts','[]')) loop
 if jsonb_typeof(part)<>'object' or length(btrim(coalesce(part->>'title','')))not between 1 and 200 or (part->>'durationSeconds')::integer not between 0 and 86400 or length(coalesce(part->>'note',''))>500 or jsonb_typeof(coalesce(part->'areaNotes','{}'::jsonb))<>'object' then raise exception 'Invalid parts';end if;
 if part->>'personId' is not null and not exists(select 1 from public.people where id=(part->>'personId')::uuid and org_id=m.org_id) then raise exception 'Invalid parts';end if;
 if exists(select 1 from jsonb_each(coalesce(part->'areaNotes','{}'::jsonb)) x where jsonb_typeof(x.value)<>'string' or length(btrim(x.value#>>'{}'))>140 or not exists(select 1 from public.teams t where t.id::text=x.key and t.org_id=m.org_id)) then raise exception 'Invalid parts';end if;
 insert into public.block_parts(org_id,block_id,client_key,sort_order,title,person_id,duration_seconds,note,area_notes) values(m.org_id,new_block_id,coalesce((part->>'clientKey')::uuid,gen_random_uuid()),part_index,btrim(part->>'title'),(part->>'personId')::uuid,(part->>'durationSeconds')::integer,coalesce(part->>'note',''),coalesce((select jsonb_object_agg(x.key,btrim(x.value#>>'{}')) from jsonb_each(coalesce(part->'areaNotes','{}'::jsonb)) x where btrim(x.value#>>'{}')<>''),'{}'::jsonb));
 part_total=part_total+(part->>'durationSeconds')::integer;part_index=part_index+1;
 end loop;
 if part_index>0 and part_total<>(b->>'durationSeconds')::integer then raise exception 'Invalid parts';end if;
 idx=idx+1;$part$);
  if patched = definition then raise exception 'Expected editor loop end not found'; end if;
  execute patched;
  definition = pg_catalog.pg_get_functiondef('private.editor_snapshot(uuid,uuid)'::regprocedure);
  patched = replace(definition, '''guests'',coalesce(', '''parts'',coalesce((select jsonb_agg(jsonb_build_object(''clientKey'',p.client_key,''title'',p.title,''personId'',p.person_id,''durationSeconds'',p.duration_seconds,''note'',p.note,''areaNotes'',p.area_notes) order by p.sort_order,p.id) from public.block_parts p where p.block_id=b.id),''[]''),''guests'',coalesce(');
  if patched = definition then raise exception 'Expected snapshot guests key not found'; end if;
  execute patched;
end
$migration$;

-- Live: both functions are their current definitions plus parts.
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
 'files',coalesce((select jsonb_agg(jsonb_build_object('id',rs.id,'title',rs.title,'url',rs.url,'hasFile',rs.storage_path is not null) order by rs.title)
   from public.resource_links rl join public.resources rs on rs.id=rl.resource_id
   where rl.block_id=b.id and (private.can(rs.org_id,'read_content') or private.block_can(b.id,'read_content'))),'[]'::jsonb)
 ) order by b.sort_order,b.id) from planned b left join private.block_executions e on e.block_id=b.id),'[]'::jsonb)) into result;
 return result;
end $$;

create or replace function public.transition_live(p_meeting uuid,p_version integer,p_request uuid,p_command text) returns jsonb language plpgsql security definer set search_path='' as $$
declare effective text; part uuid; holder uuid; m public.meetings; live public.meeting_live_state; prior private.meeting_live_events; block uuid; instant timestamptz;
begin
 select * into m from public.meetings where id=p_meeting for update;
 if not found or not private.can(m.org_id,'operate_live') then raise exception 'Forbidden';end if;
 if p_request is null or p_version is null or p_command is null or p_command not in ('start','next','finish_block','close','next_part') then raise exception 'Invalid live command';end if;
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
 select id into block from public.meeting_blocks where revision_id=m.published_revision_id order by sort_order,id limit 1;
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
 select b.id into block from public.meeting_blocks b where b.revision_id=live.revision_id and not exists(select 1 from private.block_executions e where e.block_id=b.id) order by b.sort_order,b.id limit 1;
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
end $$;

revoke all on function public.get_live_snapshot(uuid),public.transition_live(uuid,integer,uuid,text) from public,anon;
grant execute on function public.get_live_snapshot(uuid),public.transition_live(uuid,integer,uuid,text) to authenticated;
