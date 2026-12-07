-- Interruptions were not announced: who asked, and who controls the live
-- meeting, only learned of each step on the 45 s safety poll.
--
-- The event is the one control changes already use on the same private channel,
-- because the console answers it by reading everything again, interruption
-- included. The payload carries no data about who asked or what was answered.
create function private.broadcast_live_interruption() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin
    if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null then
      execute 'select realtime.send($1,$2,$3,true)' using
        jsonb_build_object('interruption', true),
        'live_control', 'meeting-live:' || new.meeting_id;
    end if;
  exception when others then
    -- A broadcast failure never blocks the interruption itself.
    raise warning 'live interruption broadcast failed: %', sqlstate;
  end;
  return null;
end $$;
revoke all on function private.broadcast_live_interruption() from public, anon, authenticated;

create trigger live_interruption_broadcast
  after insert or update on private.live_interruptions
  for each row execute function private.broadcast_live_interruption();
