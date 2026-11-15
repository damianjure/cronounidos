-- T4-c / VIVO-2: the snapshot never said whether this person can take the
-- control, so the button showed to everyone who operates and the server refused
-- ("Confirmation required to take control" / "Forbidden"). This read-only
-- function repeats take_live_control's authorization rule so the screen can
-- hide the button. take_live_control stays the authority; nothing is redefined.
create function public.live_can_take_control(p_meeting uuid) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; c private.live_control;
begin
  select * into m from public.meetings where id = p_meeting;
  if not found then return false; end if;
  -- Same two-part check take_live_control carries (20261103091400 patch).
  if private.can(m.org_id, 'operate_live') is not true or private.user_is_live_delegate(m.org_id, auth.uid()) is not true then return false; end if;
  select * into c from private.live_control where meeting_id = m.id;
  -- Already mine: take_live_control returns before any further check.
  if c.controller_user_id = auth.uid() then return true; end if;
  if not private.live_member_ready(m.id, m.org_id, auth.uid()) then return false; end if;
  -- Nobody holds it: allowed.
  if c.controller_user_id is null then return true; end if;
  -- An Integrante may only take over a silent controller (30 s), and during the
  -- substitute's exclusive window only as that substitute.
  if private.live_needs_confirmation(m.org_id, auth.uid()) then
    if not coalesce(private.live_silent_seconds(m.id) >= 30, false) then return false; end if;
    if private.live_offer_active(m.id)
       and not exists (select 1 from private.live_substitute sb where sb.meeting_id = m.id and sb.user_id = auth.uid()) then
      return false;
    end if;
  end if;
  return true;
end $$;
revoke all on function public.live_can_take_control(uuid) from public, anon;
grant execute on function public.live_can_take_control(uuid) to authenticated;
