-- «Volver a «…»» in the live (owner decision 26/12/2026): whoever holds the
-- control undoes the last advance, one step at a time. The step before keeps
-- its own start, so its clock goes on as if it had never been left; what was
-- opened by mistake goes back to pending.
-- `private.live_previous_step` is the single rule for what can be reopened: the
-- snapshot offers it and `transition_live` obeys it. It never crosses a
-- confirmed interruption (the pause would count as time of the activity), and
-- closing the meeting stays final.
-- Both functions are patched from their live body, so nothing else in them can
-- change; a missing anchor stops the migration.
-- Reverse: put back both bodies of 20270218131300 and drop the helper.
create or replace function private.live_previous_step(
  p_meeting uuid, out block_id uuid, out part_id uuid, out name text)
language plpgsql stable security definer set search_path = '' as $$
declare live public.meeting_live_state; since timestamptz; ended timestamptz;
begin
  select * into live from public.meeting_live_state s where s.meeting_id = p_meeting;
  if live.status is distinct from 'running' then return; end if;
  select max(i.confirmed_at) into since from private.live_interruptions i
   where i.meeting_id = p_meeting and i.status = 'confirmed';
  -- A part before the running one, in the same activity. Applied changes may
  -- have taken the running part away: the activity is still open.
  if live.active_block_id is not null then
    select e.block_id, e.part_id, p.title, e.actual_ended_at into block_id, part_id, name, ended
      from private.part_executions e join public.block_parts p on p.id = e.part_id
     where e.meeting_id = p_meeting and e.block_id = live.active_block_id and e.part_id is distinct from live.active_part_id
     order by e.actual_started_at desc limit 1;
  end if;
  -- Otherwise the activity before, on the part it was on (if it has parts).
  if block_id is null then
    select e.block_id, b.name, e.actual_ended_at into block_id, name, ended
      from private.block_executions e join public.meeting_blocks b on b.id = e.block_id
     where e.meeting_id = p_meeting and b.revision_id = live.revision_id
       and e.block_id is distinct from live.active_block_id
     order by e.actual_started_at desc limit 1;
    select e.part_id into part_id from private.part_executions e
     where e.meeting_id = p_meeting and e.block_id = live_previous_step.block_id
     order by e.actual_started_at desc limit 1;
  end if;
  if ended is null or ended <= since then
    block_id = null; part_id = null; name = null;
  end if;
end $$;
revoke all on function private.live_previous_step(uuid) from public, anon, authenticated;

do $patch$
declare body text; patched text;
begin
  body = pg_get_functiondef('public.transition_live(uuid,integer,uuid,text)'::regprocedure);
  if position('live_previous_step' in body) = 0 then
    patched = replace(body, $a$'close','next_part') then$a$, $a$'close','next_part','previous') then$a$);
    if patched = body then raise exception 'transition_live: command list not found'; end if;
    body = patched;
    patched = replace(body, $a$raise exception 'Meeting not running' using errcode = 'CU204';end if;$a$,
$a$raise exception 'Meeting not running' using errcode = 'CU204';end if;
 if p_command='previous' then
 -- Stricter than advancing: with nobody in control, someone takes it first.
 if holder is null then raise exception 'Another operator has control' using errcode = 'CU201';end if;
 select s.block_id,s.part_id into block,part from private.live_previous_step(m.id) s;
 if block is null then raise exception 'No previous activity';end if;
 if block is distinct from live.active_block_id then
 delete from private.part_executions where meeting_id=m.id and block_id=live.active_block_id;
 delete from private.block_executions where meeting_id=m.id and block_id=live.active_block_id;
 update private.block_executions set actual_ended_at=null where meeting_id=m.id and block_id=block;
 else
 delete from private.part_executions where meeting_id=m.id and part_id=live.active_part_id;
 end if;
 update private.part_executions set actual_ended_at=null where meeting_id=m.id and part_id=part;
 update public.meeting_live_state set active_block_id=block,active_part_id=part,version=version+1 where meeting_id=m.id;
 insert into private.meeting_live_events(meeting_id,request_id,command,expected_version,actor_user_id,at) values(m.id,p_request,p_command,p_version,auth.uid(),instant);
 return public.get_live_snapshot(m.id);
 end if;$a$);
    if patched = body then raise exception 'transition_live: running check not found'; end if;
    execute patched;
  end if;

  body = pg_get_functiondef('public.get_live_snapshot(uuid)'::regprocedure);
  if position('live_previous_step' in body) = 0 then
    patched = replace(body, $a$'activePartId',live.active_part_id,$a$,
$a$'activePartId',live.active_part_id,
 -- What «Volver» would reopen; only for who operates.
 'previousStep',case when private.can(m.org_id,'operate_live') then (select jsonb_build_object('name',s.name) from private.live_previous_step(m.id) s where s.block_id is not null) end,$a$);
    if patched = body then raise exception 'get_live_snapshot: active part not found'; end if;
    execute patched;
  end if;
end $patch$;
