-- V2 etapa 10: relevo del control del vivo. Additive only: nothing already
-- versioned is redefined. Taking control still goes through the existing
-- public.take_live_control (same authorization); this adds a heartbeat from
-- the controller's console, a read that tells every authorized console when
-- that signal went silent, a compare-and-swap take so two people tapping at
-- once leave a single winner, and an optional substitute chosen before start.

-- Last sign of life of the console that holds control. Kept apart from
-- private.live_control so a heartbeat every few seconds never fires its
-- Realtime broadcast trigger. A row counts only while it belongs to the
-- current controller and is newer than the take instant.
create table private.live_heartbeat(
 meeting_id uuid primary key references public.meetings(id),
 user_id uuid not null references auth.users(id),
 seen_at timestamptz not null);
alter table private.live_heartbeat enable row level security;
revoke all on private.live_heartbeat from public,anon,authenticated;
create index live_heartbeat_user_idx on private.live_heartbeat(user_id);

-- Optional substitute (a person whose warning is highlighted). Only a pointer:
-- it grants nothing.
create table private.live_substitute(
 meeting_id uuid primary key references public.meetings(id),
 user_id uuid not null references auth.users(id));
alter table private.live_substitute enable row level security;
revoke all on private.live_substitute from public,anon,authenticated;
create index live_substitute_user_idx on private.live_substitute(user_id);

-- Same read scope as get_live_control. Silence is measured with the server
-- clock, so a skewed phone clock cannot invent or hide a disconnection.
create function public.get_live_relay(p_meeting uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.meetings; c private.live_control; hb private.live_heartbeat; sub private.live_substitute;
 holder text; subname text; seen timestamptz; silent integer;
begin
 select * into m from public.meetings where id=p_meeting;
 if not found or not(private.can(m.org_id,'read_agenda') or private.can(m.org_id,'plan') or private.can(m.org_id,'operate_live')) then raise exception 'Forbidden';end if;
 select * into c from private.live_control where meeting_id=m.id;
 if c.controller_user_id is not null then
  select display_name into holder from public.profiles where user_id=c.controller_user_id;
  select * into hb from private.live_heartbeat where meeting_id=m.id;
  seen=c.taken_at;
  if hb.user_id is not distinct from c.controller_user_id and hb.seen_at>seen then seen=hb.seen_at;end if;
  silent=greatest(0,floor(extract(epoch from (clock_timestamp()-seen))))::integer;
 end if;
 select * into sub from private.live_substitute where meeting_id=m.id;
 if sub.user_id is not null then select display_name into subname from public.profiles where user_id=sub.user_id;end if;
 return jsonb_build_object('hasController',c.controller_user_id is not null,
  'isMe',c.controller_user_id is not null and c.controller_user_id=auth.uid(),'takenAt',c.taken_at,
  'controllerName',holder,'silentSeconds',silent,'lost',coalesce(silent>=30,false),
  'substituteName',subname,'isSubstitute',sub.user_id is not null and sub.user_id=auth.uid());
end $$;

-- Signal from the controller's console. Anyone else gets the current state
-- (a stale screen learns that control moved) and nothing is written.
create function public.live_heartbeat(p_meeting uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.meetings; c private.live_control; live public.meeting_live_state;
begin
 select * into m from public.meetings where id=p_meeting;
 if not found or not private.can(m.org_id,'operate_live') then raise exception 'Forbidden';end if;
 select * into live from public.meeting_live_state where meeting_id=m.id;
 select * into c from private.live_control where meeting_id=m.id;
 if live.status='running' and c.controller_user_id is not null and c.controller_user_id=auth.uid() then
  insert into private.live_heartbeat(meeting_id,user_id,seen_at) values(m.id,auth.uid(),clock_timestamp())
   on conflict(meeting_id) do update set user_id=excluded.user_id,seen_at=excluded.seen_at;
 end if;
 return public.get_live_relay(m.id);
end $$;

-- Manual take with the screen's last known take instant: if someone else took
-- (or released) after that screen last read, nothing changes and the caller
-- gets who holds it now. Authorization and the write are take_live_control's.
create function public.claim_live_control(p_meeting uuid,p_seen_taken_at timestamptz) returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.meetings; c private.live_control;
begin
 select * into m from public.meetings where id=p_meeting for update;
 if not found then raise exception 'Forbidden';end if;
 select * into c from private.live_control where meeting_id=m.id;
 -- A released (controller-less) live is free to take, whatever the screen saw.
 if c.controller_user_id is not null and c.controller_user_id is distinct from auth.uid() and c.taken_at is distinct from p_seen_taken_at then
  if not private.can(m.org_id,'operate_live') then raise exception 'Forbidden';end if;
  return jsonb_build_object('ok',false,'reason','already_taken','control',public.get_live_relay(m.id));
 end if;
 perform public.take_live_control(m.id);
 return jsonb_build_object('ok',true,'control',public.get_live_relay(m.id));
end $$;

-- Optional substitute, before the live starts. Same authority as starting it;
-- the person must be someone who could take control anyway.
create function public.set_live_substitute(p_meeting uuid,p_user uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.meetings;
begin
 select * into m from public.meetings where id=p_meeting for update;
 if not found or not private.can_lead_live(m.org_id) then raise exception 'Forbidden';end if;
 if exists(select 1 from public.meeting_live_state where meeting_id=m.id) then raise exception 'Live already started';end if;
 if p_user is null then
  delete from private.live_substitute where meeting_id=m.id;
 else
  if not private.user_is_live_delegate(m.org_id,p_user) then raise exception 'Invalid substitute';end if;
  insert into private.live_substitute(meeting_id,user_id) values(m.id,p_user)
   on conflict(meeting_id) do update set user_id=excluded.user_id;
 end if;
 return public.get_live_relay(m.id);
end $$;

revoke all on function public.get_live_relay(uuid),public.live_heartbeat(uuid),public.claim_live_control(uuid,timestamptz),public.set_live_substitute(uuid,uuid) from public,anon;
grant execute on function public.get_live_relay(uuid),public.live_heartbeat(uuid),public.claim_live_control(uuid,timestamptz),public.set_live_substitute(uuid,uuid) to authenticated;
