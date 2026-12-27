-- A stage message sent before the start was not announced: the send updates
-- meeting_live_state, which does not exist until the meeting starts, so the
-- other screens only showed it on their 45 s safety read.
--
-- It uses the event control changes and interruptions already use on the same
-- private channel: the screens answer it by reading everything again. The text
-- is not in the payload. Once the meeting runs, meeting_live_state announces it.
--
-- Reverse: drop trigger live_message_broadcast on public.live_messages;
--          drop function private.broadcast_waiting_stage_message();
create or replace function private.broadcast_waiting_stage_message() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin
    if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null
      and not exists (select 1 from public.meeting_live_state s
        where s.meeting_id = new.meeting_id) then
      execute 'select realtime.send($1,$2,$3,true)' using
        jsonb_build_object('message', true),
        'live_control', 'meeting-live:' || new.meeting_id;
    end if;
  exception when others then
    -- A broadcast failure never blocks the message itself.
    raise warning 'live message broadcast failed: %', sqlstate;
  end;
  return null;
end $$;
revoke all on function private.broadcast_waiting_stage_message()
  from public, anon, authenticated;

create or replace trigger live_message_broadcast
  after insert or update of cleared_at on public.live_messages
  for each row when (new.target = 'stage')
  execute function private.broadcast_waiting_stage_message();
