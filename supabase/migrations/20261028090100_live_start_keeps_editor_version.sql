-- Decision 1 (owner, 26/10/2026): starting the live no longer bumps
-- meetings.version. An editor opened before the start can keep saving its
-- draft (DECISIONS.md, Sprint 4); the published revision stays frozen by
-- private.guard_started_meeting. Everything else is the Sprint 4 definition.
create or replace function public.transition_live(p_meeting uuid,p_version integer,p_request uuid,p_command text) returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.meetings; live public.meeting_live_state; prior private.meeting_live_events; block uuid; instant timestamptz;
begin
 select * into m from public.meetings where id=p_meeting for update;
 if not found or not private.can(m.org_id,'operate_live') then raise exception 'Forbidden';end if;
 if p_request is null or p_version is null or p_command is null or p_command not in ('start','next','finish_block','close') then raise exception 'Invalid live command';end if;
 select * into prior from private.meeting_live_events where meeting_id=m.id and request_id=p_request;
 if found then
 if prior.command<>p_command or prior.expected_version<>p_version then raise exception 'Request conflict';end if;
 return public.get_live_snapshot(m.id);
 end if;
 select * into live from public.meeting_live_state where meeting_id=m.id for update;
 if coalesce(live.version,0)<>p_version then raise exception 'Live version conflict';end if;
 instant=clock_timestamp();
 if p_command='start' then
 if live.meeting_id is not null or m.status<>'published' or m.published_revision_id is null then raise exception 'Published unstarted meeting required';end if;
 select id into block from public.meeting_blocks where revision_id=m.published_revision_id order by sort_order,id limit 1;
 if block is null then raise exception 'Meeting has no activities';end if;
 insert into public.meeting_live_state(meeting_id,org_id,revision_id,active_block_id,status,started_at,version) values(m.id,m.org_id,m.published_revision_id,block,'running',instant,1);
 insert into private.block_executions(meeting_id,block_id,actual_started_at) values(m.id,block,instant);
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
