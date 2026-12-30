-- Whoever offers their live control learns how it ended (spec 4, 29/12/2026).
-- Until now a refusal deleted the offer and an expired one was just ignored, so
-- the notice of the person offering disappeared without a word. The offer now
-- stays, with the refusal on it, until they acknowledge it or offer again.
--  * get_live_relay › handover adds 'outcome' ('declined' | 'expired' | null)
--    and 'toUserId', only for who has the control on offer and only while it is
--    still theirs, since the same moment. Nobody else learns who refused.
--    (Administración may offer the control somebody else has: from_user is that
--    person, as before, and it is they who keep the control and are told.)
--  * Cancelling the own offer still deletes it: there is nothing to tell.
--  * No existing permission changes. The new function deletes only the caller's
--    own finished offer.
-- Additive. Reverse: create the four functions again as they were
-- (20261121150000, with the rehearsal gate of 20261204110000), drop
-- public.dismiss_live_handover_outcome and the column.

alter table private.live_handover_offers add column if not exists declined_at timestamptz;

create or replace function private.live_handover_pending(p_meeting uuid) returns private.live_handover_offers
language sql stable security definer set search_path = '' as $$
  select o.* from private.live_handover_offers o
    join private.live_control c on c.meeting_id = o.meeting_id
   where o.meeting_id = p_meeting
     and o.declined_at is null
     and clock_timestamp() < o.offered_at + interval '120 seconds'
     and c.controller_user_id is not distinct from o.from_user
     and c.taken_at is not distinct from o.control_taken_at
$$;

-- Same as before; a new offer also forgets the previous refusal.
create or replace function public.hand_over_live_control(p_meeting uuid, p_to uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; live public.meeting_live_state; c private.live_control; instant timestamptz = clock_timestamp();
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting) for update;
  if not found or not private.can(m.org_id, 'operate_live') then raise exception 'Forbidden' using errcode = '42501'; end if;
  if private.live_needs_confirmation(m.org_id, auth.uid()) then raise exception 'Forbidden' using errcode = '42501'; end if;
  select * into live from public.meeting_live_state where meeting_id = m.id for update;
  if live.meeting_id is null or live.status <> 'running' then raise exception 'Meeting not running' using errcode = 'CU204'; end if;
  select * into c from private.live_control where meeting_id = m.id for update;
  if c.controller_user_id is distinct from auth.uid() and not private.can(m.org_id, 'administer') then raise exception 'Not the controller' using errcode = 'CU202'; end if;
  if p_to is null or not private.live_handover_eligible(m.id, m.org_id, p_to) then raise exception 'Invalid recipient' using errcode = 'CU220'; end if;
  if c.controller_user_id is not distinct from p_to then return public.get_live_control(m.id); end if;
  insert into private.live_handover_offers(meeting_id, from_user, to_user, control_taken_at, offered_at)
  values (m.id, c.controller_user_id, p_to, c.taken_at, instant)
  on conflict (meeting_id) do update set from_user = excluded.from_user, to_user = excluded.to_user,
    control_taken_at = excluded.control_taken_at, offered_at = excluded.offered_at, declined_at = null;
  insert into private.live_control_events(meeting_id, user_id, previous_user_id, action, at)
  values (m.id, p_to, auth.uid(), 'handover_offer', instant);
  return public.get_live_control(m.id);
end $$;

-- «Ahora no» (recipient) keeps the offer as refused; «Cancelar» (who offered, or
-- Administración) deletes it. The control stays where it was.
create or replace function public.decline_live_handover(p_meeting uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; o private.live_handover_offers; instant timestamptz = clock_timestamp(); live_offer boolean;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting);
  if not found or not private.can(m.org_id, 'operate_live') then raise exception 'Forbidden' using errcode = '42501'; end if;
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting) for update;
  select * into o from private.live_handover_offers where meeting_id = m.id;
  if o.meeting_id is null then return jsonb_build_object('ok', false, 'reason', 'no_offer', 'control', public.get_live_relay(m.id)); end if;
  if auth.uid() is distinct from o.to_user and auth.uid() is distinct from o.from_user
     and not private.can(m.org_id, 'administer') then raise exception 'Forbidden' using errcode = '42501'; end if;
  live_offer = exists (select 1 from private.live_handover_pending(m.id) x where x.meeting_id is not null);
  if auth.uid() is distinct from o.to_user and (live_offer or o.from_user = auth.uid()) then
    delete from private.live_handover_offers where meeting_id = m.id;
  elsif live_offer then -- the recipient
    update private.live_handover_offers set declined_at = instant where meeting_id = m.id;
  end if;
  if live_offer then
    insert into private.live_control_events(meeting_id, user_id, previous_user_id, action, at)
    values (m.id, o.to_user, auth.uid(), 'handover_decline', instant);
  end if;
  return jsonb_build_object('ok', true, 'control', public.get_live_relay(m.id));
end $$;

create or replace function private.live_handover_state(p_meeting uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select jsonb_build_object(
      'pending', true,
      'toMe', o.to_user = auth.uid(),
      -- A free control offered by Administración has no from_user.
      'byMe', coalesce(o.from_user = auth.uid(), false),
      'toName', case when o.to_user = auth.uid() or o.from_user = auth.uid() or private.can(m.org_id, 'operate_live') then coalesce(nullif(pt.display_name, ''), 'Cuenta') else null end,
      'secondsLeft', greatest(0, ceil(extract(epoch from (o.offered_at + interval '120 seconds' - clock_timestamp()))))::int,
      'outcome', null, 'toUserId', null)
    from private.live_handover_pending(p_meeting) o
    join public.meetings m on m.id = o.meeting_id
    left join public.profiles pt on pt.user_id = o.to_user
    where o.meeting_id is not null
  ), (
    -- Not pending: how the caller's own offer ended, while they keep the control.
    select jsonb_build_object(
      'pending', false, 'toMe', false, 'byMe', true,
      'toName', coalesce(nullif(pt.display_name, ''), 'Cuenta'),
      'secondsLeft', 0,
      'outcome', case when o.declined_at is null then 'expired' else 'declined' end,
      'toUserId', o.to_user)
    from private.live_handover_offers o
    join private.live_control c on c.meeting_id = o.meeting_id
    left join public.profiles pt on pt.user_id = o.to_user
    where o.meeting_id = p_meeting and o.from_user = auth.uid()
      and c.controller_user_id = o.from_user
      and c.taken_at is not distinct from o.control_taken_at
  ), jsonb_build_object('pending', false, 'toMe', false, 'byMe', false, 'toName', null, 'secondsLeft', 0,
    'outcome', null, 'toUserId', null))
$$;

-- «Entendido»: who offered closes the notice of how it ended. An offer still
-- waiting for an answer is not touched.
create or replace function public.dismiss_live_handover_outcome(p_meeting uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting) for update;
  if not found or not private.can(m.org_id, 'operate_live') then raise exception 'Forbidden' using errcode = '42501'; end if;
  delete from private.live_handover_offers o
   where o.meeting_id = m.id and o.from_user = auth.uid()
     and not exists (select 1 from private.live_handover_pending(m.id) x where x.meeting_id is not null);
end $$;
revoke all on function public.dismiss_live_handover_outcome(uuid) from public, anon;
grant execute on function public.dismiss_live_handover_outcome(uuid) to authenticated;
