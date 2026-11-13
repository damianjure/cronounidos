-- E15 T1: when the controller goes silent (30 s, etapa 10) the substitute chosen
-- before the start is OFFERED the control and accepts with one tap. The offer is
-- exclusive until 60 s since the last signal; after that anyone authorized may
-- take it, as before. Nothing is stored: the window is computed from the same
-- server clock as the 30 s warning, so no table or column changes. Additive:
-- get_live_relay and claim_live_control are redefined (same signature, same
-- authorization) and public.accept_live_offer is new. take_live_control is not
-- touched; the exclusive window is enforced on the compare-and-swap take
-- (claim_live_control), which is the path the console uses.

create or replace function private.live_silent_seconds(p_meeting uuid) returns integer
language plpgsql volatile security definer set search_path='' as $$
declare c private.live_control; hb private.live_heartbeat; seen timestamptz;
begin
 select * into c from private.live_control where meeting_id=p_meeting;
 if c.controller_user_id is null then return null;end if;
 select * into hb from private.live_heartbeat where meeting_id=p_meeting;
 seen=c.taken_at;
 if hb.user_id is not distinct from c.controller_user_id and hb.seen_at>seen then seen=hb.seen_at;end if;
 return greatest(0,floor(extract(epoch from (clock_timestamp()-seen))))::integer;
end $$;
revoke all on function private.live_silent_seconds(uuid) from public,anon,authenticated;

-- True while the substitute alone may take the control: silent for 30 s or more,
-- less than 60 s, and a substitute exists.
create or replace function private.live_offer_active(p_meeting uuid) returns boolean
language sql volatile security definer set search_path='' as $$
 select coalesce(private.live_silent_seconds(p_meeting) between 30 and 59,false)
  and exists(select 1 from public.meeting_live_state where meeting_id=p_meeting and status='running')
  and exists(select 1 from private.live_substitute where meeting_id=p_meeting)
$$;
revoke all on function private.live_offer_active(uuid) from public,anon,authenticated;

create or replace function public.get_live_relay(p_meeting uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.meetings; c private.live_control; sub private.live_substitute;
 holder text; subname text; silent integer; offer boolean;
begin
 select * into m from public.meetings where id=p_meeting;
 if not found or not(private.can(m.org_id,'read_agenda') or private.can(m.org_id,'plan') or private.can(m.org_id,'operate_live')) then raise exception 'Forbidden';end if;
 select * into c from private.live_control where meeting_id=m.id;
 if c.controller_user_id is not null then
  select display_name into holder from public.profiles where user_id=c.controller_user_id;
  silent=private.live_silent_seconds(m.id);
 end if;
 select * into sub from private.live_substitute where meeting_id=m.id;
 if sub.user_id is not null then select display_name into subname from public.profiles where user_id=sub.user_id;end if;
 offer=private.live_offer_active(m.id);
 return jsonb_build_object('hasController',c.controller_user_id is not null,
  'isMe',c.controller_user_id is not null and c.controller_user_id=auth.uid(),'takenAt',c.taken_at,
  'controllerName',holder,'silentSeconds',silent,'lost',coalesce(silent>=30,false),
  'substituteName',subname,'isSubstitute',sub.user_id is not null and sub.user_id=auth.uid(),
  'offerActive',offer,'offerSecondsLeft',case when offer then 60-silent end);
end $$;

create or replace function public.claim_live_control(p_meeting uuid,p_seen_taken_at timestamptz) returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.meetings; c private.live_control; sub private.live_substitute;
begin
 select * into m from public.meetings where id=p_meeting for update;
 if not found then raise exception 'Forbidden';end if;
 select * into c from private.live_control where meeting_id=m.id;
 if c.controller_user_id is not null and c.controller_user_id is distinct from auth.uid() and c.taken_at is distinct from p_seen_taken_at then
  if not private.can(m.org_id,'operate_live') then raise exception 'Forbidden';end if;
  return jsonb_build_object('ok',false,'reason','already_taken','control',public.get_live_relay(m.id));
 end if;
 -- Exclusive window of the offered substitute.
 if c.controller_user_id is not null and c.controller_user_id is distinct from auth.uid() and private.live_offer_active(m.id) then
  select * into sub from private.live_substitute where meeting_id=m.id;
  if sub.user_id is distinct from auth.uid() then
   if not private.can(m.org_id,'operate_live') then raise exception 'Forbidden';end if;
   return jsonb_build_object('ok',false,'reason','offered_to_substitute','control',public.get_live_relay(m.id));
  end if;
 end if;
 perform public.take_live_control(m.id);
 return jsonb_build_object('ok',true,'control',public.get_live_relay(m.id));
end $$;

-- One tap for the substitute while the offer is open. Same take as everybody
-- (take_live_control checks the authorization); outside the window it refuses.
create or replace function public.accept_live_offer(p_meeting uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.meetings; sub private.live_substitute;
begin
 select * into m from public.meetings where id=p_meeting for update;
 if not found then raise exception 'Forbidden';end if;
 select * into sub from private.live_substitute where meeting_id=m.id;
 if sub.user_id is null or sub.user_id is distinct from auth.uid() then raise exception 'Forbidden';end if;
 if not private.live_offer_active(m.id) then
  return jsonb_build_object('ok',false,'reason','no_offer','control',public.get_live_relay(m.id));
 end if;
 perform public.take_live_control(m.id);
 return jsonb_build_object('ok',true,'control',public.get_live_relay(m.id));
end $$;
revoke all on function public.accept_live_offer(uuid) from public,anon;
grant execute on function public.accept_live_offer(uuid) to authenticated;
