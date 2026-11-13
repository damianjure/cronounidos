-- E15 T8 · facultad de vivo del Integrante de Programa (acta L1431-1447).
-- The individual `operate_live` faculty of an Integrante de Programa (a
-- Colabora of the Programa team) now means:
--   * start and close the meeting, and operate it, ONLY if confirmed in that
--     meeting for the start and for taking control directly;
--   * it does NOT mean handing control over or taking it back from someone who
--     is present: they take only a free control, a lost one (30 s without
--     signal) or the offer made to them as substitute;
--   * turning the faculty off while they control removes the control and warns
--     them («Ya no tenés el control», dismissed with «Entendido»).
-- private.can_lead_live is NOT widened: it still guards interrupt, resume,
-- send changes and the substitute, which stay with the Responsable de Programa
-- and Administración (acta L2038). A new predicate covers start and close.
-- An Integrante takes another's control only when it was lost (30 s without
-- signal) and, while the substitute's exclusive window is open, only as that
-- substitute. `reason = 'confirmation'` of live_control_loss is for E15 T10.
-- Everything is a patch over the definition in force, so later changes to those
-- functions are not lost; each anchor is checked.

-- Who needs to be confirmed: a delegate that is neither Admin nor Responsable.
create or replace function private.live_needs_confirmation(p_org uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.user_is_live_delegate(p_org, p_user)
    and not exists (select 1 from public.permission_grants g where g.org_id = p_org and g.subject_user_id = p_user and g.permission = 'administer' and g.team_id is null)
    and not exists (select 1 from public.area_roles a join public.teams t on t.org_id = a.org_id and t.id = a.team_id
      where a.org_id = p_org and a.user_id = p_user and a.level = 'responsible' and t.area_key = 'program' and t.active)
$$;
revoke all on function private.live_needs_confirmation(uuid, uuid) from public, anon, authenticated;

create or replace function private.live_confirmed(p_meeting uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.assignments a
    join public.profiles pr on pr.person_id = a.person_id and pr.org_id = a.org_id
    where a.meeting_id = p_meeting and pr.user_id = p_user and a.status = 'confirmed' and a.replaced_by_id is null)
$$;
revoke all on function private.live_confirmed(uuid, uuid) from public, anon, authenticated;

-- Ready to start / take: Admin and Responsable always; the Integrante if confirmed.
create or replace function private.live_member_ready(p_meeting uuid, p_org uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not private.live_needs_confirmation(p_org, p_user) or private.live_confirmed(p_meeting, p_user)
$$;
revoke all on function private.live_member_ready(uuid, uuid, uuid) from public, anon, authenticated;

create or replace function private.can_start_close_live(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_lead_live(p_org)
    or (private.can(p_org, 'operate_live') and private.live_needs_confirmation(p_org, auth.uid()))
$$;
revoke all on function private.can_start_close_live(uuid) from public, anon;
grant execute on function private.can_start_close_live(uuid) to authenticated;

alter table private.live_control_events drop constraint live_control_events_action_check;
alter table private.live_control_events add constraint live_control_events_action_check
  check (action in ('start', 'take', 'release', 'handover', 'revoke'));

create table private.live_control_loss(
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id),
  user_id uuid not null references auth.users(id),
  reason text not null check (reason in ('faculty', 'confirmation')),
  at timestamptz not null default clock_timestamp(),
  dismissed_at timestamptz
);
create index live_control_loss_meeting_idx on private.live_control_loss(meeting_id);
create index live_control_loss_user_idx on private.live_control_loss(user_id);
alter table private.live_control_loss enable row level security;
revoke all on private.live_control_loss from public, anon, authenticated;

-- «Entendido»: only the person's own warnings.
create or replace function public.dismiss_live_control_loss(p_meeting uuid) returns void
language sql security definer set search_path = '' as $$
  update private.live_control_loss set dismissed_at = clock_timestamp()
   where meeting_id = p_meeting and user_id = auth.uid() and dismissed_at is null
$$;
revoke all on function public.dismiss_live_control_loss(uuid) from public, anon;
grant execute on function public.dismiss_live_control_loss(uuid) to authenticated;

-- The control goes to nobody: the faculty was the only thing that let them
-- control. Decided with the deleted row (grants are recomputed after this).
create or replace function private.live_faculty_removed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record; instant timestamptz = clock_timestamp();
begin
  if old.faculty <> 'operate_live' then return old; end if;
  if exists (select 1 from public.permission_grants g where g.org_id = old.org_id and g.subject_user_id = old.user_id and g.permission = 'administer' and g.team_id is null)
     or exists (select 1 from public.area_roles a join public.teams t on t.org_id = a.org_id and t.id = a.team_id
       where a.org_id = old.org_id and a.user_id = old.user_id and a.level = 'responsible' and t.area_key = 'program' and t.active) then
    return old;
  end if;
  for r in
    -- Lock the meeting first, like take / hand over, so a concurrent hand over
    -- is not overwritten.
    select m.id as meeting_id from public.meetings m
      join private.live_control c on c.meeting_id = m.id
      join public.meeting_live_state s on s.meeting_id = m.id and s.status in ('running', 'interrupted')
     where c.controller_user_id = old.user_id and m.org_id = old.org_id
     for update of m
  loop
    update private.live_control set controller_user_id = null, taken_at = instant
     where meeting_id = r.meeting_id and controller_user_id = old.user_id;
    if found then
      insert into private.live_control_events(meeting_id, user_id, previous_user_id, action, at)
      values (r.meeting_id, old.user_id, old.user_id, 'revoke', instant);
      insert into private.live_control_loss(meeting_id, user_id, reason, at) values (r.meeting_id, old.user_id, 'faculty', instant);
    end if;
  end loop;
  return old;
end $$;
revoke all on function private.live_faculty_removed() from public, anon, authenticated;
create trigger live_faculty_removed after delete on public.member_faculties
  for each row execute function private.live_faculty_removed();

do $$
declare definition text; old_text text;
begin
  -- Start and close: the new predicate; start also needs the confirmation.
  definition = pg_catalog.pg_get_functiondef('public.transition_live(uuid,integer,uuid,text)'::regprocedure);
  old_text = 'if p_command in (''start'',''close'') and not private.can_lead_live(m.org_id) then raise exception ''Only the Responsable or Admin can start or close the meeting'';end if;';
  if position(old_text in definition) = 0 then raise exception 'Expected start/close check not found in transition_live'; end if;
  execute replace(definition, old_text, 'if p_command in (''start'',''close'') and not private.can_start_close_live(m.org_id) then raise exception ''Only the Responsable or Admin can start or close the meeting'';end if;
 if p_command in (''start'',''close'') and not private.live_member_ready(m.id,m.org_id,auth.uid()) then raise exception ''Confirmation required to start or close the meeting'';end if;');

  -- Taking control (take, claim and accepting the offer all go through here).
  definition = pg_catalog.pg_get_functiondef('public.take_live_control(uuid)'::regprocedure);
  old_text = 'if c.controller_user_id is not distinct from auth.uid() and c.meeting_id is not null then return public.get_live_control(m.id);end if;';
  if position(old_text in definition) = 0 then raise exception 'Expected own-control return not found in take_live_control'; end if;
  execute replace(definition, old_text, old_text || '
 if not private.live_member_ready(m.id,m.org_id,auth.uid()) then raise exception ''Confirmation required to take control'';end if;
 if private.live_needs_confirmation(m.org_id,auth.uid()) and c.controller_user_id is not null and (not coalesce(private.live_silent_seconds(m.id)>=30,false) or (private.live_offer_active(m.id) and not exists(select 1 from private.live_substitute sb where sb.meeting_id=m.id and sb.user_id=auth.uid()))) then raise exception ''Forbidden'';end if;');

  -- Handing over: an Integrante does not, and cannot hand to an unconfirmed one.
  definition = pg_catalog.pg_get_functiondef('public.hand_over_live_control(uuid,uuid)'::regprocedure);
  old_text = 'if not found or not private.can(m.org_id, ''operate_live'') then raise exception ''Forbidden''; end if;';
  if position(old_text in definition) = 0 then raise exception 'Expected authorization not found in hand_over_live_control'; end if;
  definition = replace(definition, old_text, old_text || '
  if private.live_needs_confirmation(m.org_id, auth.uid()) then raise exception ''Forbidden''; end if;');
  old_text = 'raise exception ''Invalid recipient''; end if;';
  if position(old_text in definition) = 0 then raise exception 'Expected recipient check not found in hand_over_live_control'; end if;
  execute replace(definition, old_text, old_text || '
  if not private.live_member_ready(m.id, m.org_id, p_to) then raise exception ''Invalid recipient''; end if;');

  -- The console learns who can start and close, and that control was removed.
  definition = pg_catalog.pg_get_functiondef('public.get_live_snapshot(uuid)'::regprocedure);
  old_text = '''canLead'',private.can_lead_live(m.org_id),';
  if position(old_text in definition) = 0 then raise exception 'Expected canLead not found in get_live_snapshot'; end if;
  execute replace(definition, old_text, old_text || '''canStartClose'',private.can_start_close_live(m.org_id),');

  definition = pg_catalog.pg_get_functiondef('public.get_live_relay(uuid)'::regprocedure);
  old_text = '''offerActive'',offer,';
  if position(old_text in definition) = 0 then raise exception 'Expected offerActive not found in get_live_relay'; end if;
  execute replace(definition, old_text, '''controlRevoked'',exists(select 1 from private.live_control_loss l where l.meeting_id=m.id and l.user_id=auth.uid() and l.dismissed_at is null),' || old_text);
end $$;
