-- U11 · A25: control of the live can be handed over only to Producción or Admin
-- accounts. Taking and releasing keep working as before (the existing
-- operate_live rule); this adds the nominated transfer. The recipient is
-- checked with the U1 special roles, never with the function a person fills.
alter table private.live_control_events drop constraint live_control_events_action_check;
alter table private.live_control_events add constraint live_control_events_action_check
  check (action in ('start', 'take', 'release', 'handover'));

create function private.user_is_production(p_org uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.memberships ms where ms.org_id = p_org and ms.user_id = p_user and ms.status = 'approved')
    and (exists(select 1 from public.special_roles s where s.org_id = p_org and s.user_id = p_user and s.role in ('production', 'admin'))
      or exists(select 1 from public.permission_grants g where g.org_id = p_org and g.subject_user_id = p_user and g.permission = 'administer' and g.team_id is null))
    and exists(select 1 from public.permission_grants g where g.org_id = p_org and g.subject_user_id = p_user and g.team_id is null and g.permission in ('operate_live', 'administer'))
$$;
revoke all on function private.user_is_production(uuid, uuid) from public, anon, authenticated;

create function public.hand_over_live_control(p_meeting uuid, p_to uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; live public.meeting_live_state; c private.live_control; instant timestamptz = clock_timestamp();
begin
  select * into m from public.meetings where id = p_meeting for update;
  if not found or not private.can(m.org_id, 'operate_live') then raise exception 'Forbidden'; end if;
  select * into live from public.meeting_live_state where meeting_id = m.id for update;
  if live.meeting_id is null or live.status <> 'running' then raise exception 'Meeting not running'; end if;
  select * into c from private.live_control where meeting_id = m.id for update;
  if c.controller_user_id is distinct from auth.uid() and not private.can(m.org_id, 'administer') then raise exception 'Not the controller'; end if;
  if p_to is null or not private.user_is_production(m.org_id, p_to) then raise exception 'Invalid recipient'; end if;
  if c.controller_user_id is not distinct from p_to then return public.get_live_control(m.id); end if;
  insert into private.live_control(meeting_id, controller_user_id, taken_at) values(m.id, p_to, instant)
    on conflict(meeting_id) do update set controller_user_id = excluded.controller_user_id, taken_at = excluded.taken_at;
  insert into private.live_control_events(meeting_id, user_id, previous_user_id, action, at) values(m.id, p_to, c.controller_user_id, 'handover', instant);
  return public.get_live_control(m.id);
end $$;

-- Who can receive control: accounts with the Producción or Admin role.
create function public.live_control_candidates(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if not found or not private.can(m.org_id, 'operate_live') then raise exception 'Forbidden'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('userId', ms.user_id, 'name', coalesce(nullif(pr.display_name, ''), 'Cuenta')) order by pr.display_name, ms.user_id)
    from public.memberships ms join public.profiles pr on pr.user_id = ms.user_id
    where ms.org_id = m.org_id and private.user_is_production(m.org_id, ms.user_id)), '[]'::jsonb);
end $$;
revoke all on function public.hand_over_live_control(uuid, uuid), public.live_control_candidates(uuid) from public, anon;
grant execute on function public.hand_over_live_control(uuid, uuid), public.live_control_candidates(uuid) to authenticated;
