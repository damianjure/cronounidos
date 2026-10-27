-- Take and release live control (plan 26/10/2026, step 5; Planning Center LIVE
-- model). One controller at a time: whoever starts the live holds control, any
-- other operator must take it explicitly (the UI asks for confirmation) and
-- every change is logged. The holder lives in a private table so user ids are
-- never readable through the public meeting_live_state grant.
create table private.live_control(
 meeting_id uuid primary key references public.meetings(id),
 controller_user_id uuid references auth.users(id),
 taken_at timestamptz not null);
alter table private.live_control enable row level security;
revoke all on private.live_control from public,anon,authenticated;
create index live_control_user_idx on private.live_control(controller_user_id);
create table private.live_control_events(
 id bigint generated always as identity primary key,
 meeting_id uuid not null references public.meetings(id),
 user_id uuid references auth.users(id),
 previous_user_id uuid references auth.users(id),
 action text not null check(action in ('start','take','release')),
 at timestamptz not null);
alter table private.live_control_events enable row level security;
revoke all on private.live_control_events from public,anon,authenticated;
create index live_control_events_meeting_idx on private.live_control_events(meeting_id);
create index live_control_events_user_idx on private.live_control_events(user_id);
create index live_control_events_previous_idx on private.live_control_events(previous_user_id);

create function public.get_live_control(p_meeting uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare m public.meetings; c private.live_control;
begin
 select * into m from public.meetings where id=p_meeting;
 if not found or not(private.can(m.org_id,'read_agenda') or private.can(m.org_id,'plan') or private.can(m.org_id,'operate_live')) then raise exception 'Forbidden';end if;
 select * into c from private.live_control where meeting_id=m.id;
 return jsonb_build_object('hasController',c.controller_user_id is not null,
  'isMe',c.controller_user_id is not null and c.controller_user_id=auth.uid(),'takenAt',c.taken_at);
end $$;

create function public.take_live_control(p_meeting uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.meetings; live public.meeting_live_state; c private.live_control; instant timestamptz=clock_timestamp();
begin
 select * into m from public.meetings where id=p_meeting for update;
 if not found or not private.can(m.org_id,'operate_live') then raise exception 'Forbidden';end if;
 select * into live from public.meeting_live_state where meeting_id=m.id for update;
 if live.meeting_id is null or live.status<>'running' then raise exception 'Meeting not running';end if;
 select * into c from private.live_control where meeting_id=m.id;
 if c.controller_user_id is not distinct from auth.uid() and c.meeting_id is not null then return public.get_live_control(m.id);end if;
 insert into private.live_control(meeting_id,controller_user_id,taken_at) values(m.id,auth.uid(),instant)
  on conflict(meeting_id) do update set controller_user_id=excluded.controller_user_id,taken_at=excluded.taken_at;
 insert into private.live_control_events(meeting_id,user_id,previous_user_id,action,at) values(m.id,auth.uid(),c.controller_user_id,'take',instant);
 return public.get_live_control(m.id);
end $$;

create function public.release_live_control(p_meeting uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.meetings; c private.live_control; instant timestamptz=clock_timestamp();
begin
 select * into m from public.meetings where id=p_meeting for update;
 if not found or not private.can(m.org_id,'operate_live') then raise exception 'Forbidden';end if;
 select * into c from private.live_control where meeting_id=m.id for update;
 if c.controller_user_id is distinct from auth.uid() then raise exception 'Not the controller';end if;
 update private.live_control set controller_user_id=null,taken_at=instant where meeting_id=m.id;
 insert into private.live_control_events(meeting_id,user_id,previous_user_id,action,at) values(m.id,null,auth.uid(),'release',instant);
 return public.get_live_control(m.id);
end $$;
revoke all on function public.get_live_control(uuid),public.take_live_control(uuid),public.release_live_control(uuid) from public,anon;
grant execute on function public.get_live_control(uuid),public.take_live_control(uuid),public.release_live_control(uuid) to authenticated;

-- Tell the other consoles that control moved (same private channel as the state).
create function private.broadcast_live_control() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 begin
  if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null then
   execute 'select realtime.send($1,$2,$3,true)' using
    jsonb_build_object('takenAt',new.taken_at,'hasController',new.controller_user_id is not null),
    'live_control','meeting-live:'||new.meeting_id;
  end if;
 exception when others then
  raise warning 'live control broadcast failed: %',sqlstate;
 end;
 return null;
end $$;
revoke all on function private.broadcast_live_control() from public,anon,authenticated;
create trigger live_control_broadcast after insert or update on private.live_control
 for each row execute function private.broadcast_live_control();

create or replace function public.transition_live(p_meeting uuid,p_version integer,p_request uuid,p_command text) returns jsonb language plpgsql security definer set search_path='' as $$
declare holder uuid; m public.meetings; live public.meeting_live_state; prior private.meeting_live_events; block uuid; instant timestamptz;
begin
 select * into m from public.meetings where id=p_meeting for update;
 if not found or not private.can(m.org_id,'operate_live') then raise exception 'Forbidden';end if;
 if p_request is null or p_version is null or p_command is null or p_command not in ('start','next','finish_block','close') then raise exception 'Invalid live command';end if;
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
 insert into private.live_control(meeting_id,controller_user_id,taken_at) values(m.id,auth.uid(),instant);
 insert into private.live_control_events(meeting_id,user_id,previous_user_id,action,at) values(m.id,auth.uid(),null,'start',instant);
 else
 if live.status is distinct from 'running' then raise exception 'Meeting not running';end if;
 if p_command='finish_block' and live.active_block_id is null then raise exception 'No active activity';end if;
 if live.active_block_id is not null then update private.block_executions set actual_ended_at=instant where block_id=live.active_block_id and actual_ended_at is null;end if;
 block=null;
 if p_command='next' then
 select b.id into block from public.meeting_blocks b where b.revision_id=live.revision_id and not exists(select 1 from private.block_executions e where e.block_id=b.id) order by b.sort_order,b.id limit 1;
 if block is null and live.active_block_id is null then raise exception 'No pending activities';end if;
 if block is not null then insert into private.block_executions(meeting_id,block_id,actual_started_at) values(m.id,block,instant);end if;
 end if;
 update public.meeting_live_state set active_block_id=block,status=case when p_command='close' then 'finished' else 'running' end,
 closed_at=case when p_command='close' then instant else null end,version=version+1 where meeting_id=m.id;
 if p_command='close' then update public.meetings set status='finished',closed_at=instant,version=version+1 where id=m.id;end if;
 end if;
 insert into private.meeting_live_events(meeting_id,request_id,command,expected_version,actor_user_id,at) values(m.id,p_request,p_command,p_version,auth.uid(),instant);
 return public.get_live_snapshot(m.id);
end $$;
