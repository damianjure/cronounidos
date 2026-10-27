-- Realtime Broadcast for the live console (prototype, plan 26/10 step 1).
-- Postgres Changes authorizes every event per subscriber; Broadcast sends one
-- small message per transition. The payload carries the live state so clients
-- can react without waiting for a refetch. Polling stays as the safety net.
-- Fires from a trigger on meeting_live_state, so it covers every path through
-- public.transition_live without redefining it.

-- Who may listen on topic 'meeting-live:<meeting id>': the same people the
-- live snapshot is readable for. Malformed topics are never readable.
create function private.live_topic_readable(p_topic text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; meeting uuid;
begin
  if p_topic is null or p_topic !~ '^meeting-live:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  meeting := substr(p_topic, 14)::uuid;
  select * into m from public.meetings where id = meeting;
  if not found then return false; end if;
  return private.can(m.org_id, 'read_agenda')
    or private.can(m.org_id, 'plan')
    or private.can(m.org_id, 'operate_live');
end $$;
revoke all on function private.live_topic_readable(text) from public, anon;
grant execute on function private.live_topic_readable(text) to authenticated;

create function private.broadcast_live_state() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- A broadcast failure must never abort or slow a live transition.
  begin
    if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null then
      execute 'select realtime.send($1, $2, $3, true)' using
        jsonb_build_object(
          'version', new.version,
          'status', new.status,
          'activeBlockId', new.active_block_id,
          'serverNow', clock_timestamp(),
          'startedAt', new.started_at),
        'live_state',
        'meeting-live:' || new.meeting_id;
    end if;
  exception when others then
    raise warning 'live broadcast failed: %', sqlstate;
  end;
  return null;
end $$;
revoke all on function private.broadcast_live_state() from public, anon, authenticated;

create trigger meeting_live_state_broadcast
after insert or update on public.meeting_live_state
for each row execute function private.broadcast_live_state();

-- Private channels are authorized by RLS on realtime.messages (exists on
-- Supabase; absent in the plain Postgres used by the SQL tests).
do $$
begin
  if to_regclass('realtime.messages') is not null then
    execute $p$
      create policy live_broadcast_read on realtime.messages
      for select to authenticated
      using (
        realtime.messages.extension = 'broadcast'
        and private.live_topic_readable((select realtime.topic()))
      )
    $p$;
  end if;
end $$;
