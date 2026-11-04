-- Slice 7 · S8. Live control after the area roles.
--  * Start ('start') and close ('close') of the meeting are only for the
--    Responsable de Programa or Admin, on top of operate_live. The other
--    transition_live commands (next, next_part, finish_block) keep operate_live.
--  * Control can be handed to (and taken by) a Responsable or Colabora de
--    Programa, or Admin, who also hold operate_live (the Colabora via the area
--    switch). The special roles production/admin no longer decide this.
--  * get_live_snapshot adds canLead so the console can hide start and close.

create or replace function private.user_is_live_delegate(p_org uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.memberships ms where ms.org_id = p_org and ms.user_id = p_user and ms.status = 'approved')
    and (exists(select 1 from public.permission_grants g where g.org_id = p_org and g.subject_user_id = p_user and g.permission = 'administer' and g.team_id is null)
      or exists(select 1 from public.area_roles a join public.teams t on t.org_id = a.org_id and t.id = a.team_id
        where a.org_id = p_org and a.user_id = p_user and a.level in ('responsible', 'collaborator') and t.area_key = 'program' and t.active))
    and exists(select 1 from public.permission_grants g where g.org_id = p_org and g.subject_user_id = p_user and g.team_id is null and g.permission in ('operate_live', 'administer'))
$$;
revoke all on function private.user_is_live_delegate(uuid, uuid) from public, anon, authenticated;

create or replace function private.can_lead_live(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can(p_org, 'operate_live') and (private.can(p_org, 'administer') or private.is_program_responsible(p_org))
$$;
revoke all on function private.can_lead_live(uuid) from public, anon;
grant execute on function private.can_lead_live(uuid) to authenticated;

do $$
declare definition text; old_text text; new_text text;
begin
  definition = pg_catalog.pg_get_functiondef('public.transition_live(uuid,integer,uuid,text)'::regprocedure);
  old_text = 'select * into prior from private.meeting_live_events where meeting_id=m.id and request_id=p_request;';
  new_text = E'if p_command in (''start'',''close'') and not private.can_lead_live(m.org_id) then raise exception ''Only the Responsable or Admin can start or close the meeting'';end if;\n ' || old_text;
  if position('private.can_lead_live' in definition) = 0 then
    if position(old_text in definition) = 0 then raise exception 'Expected prior lookup not found in transition_live'; end if;
    execute replace(definition, old_text, new_text);
  end if;

  definition = pg_catalog.pg_get_functiondef('public.hand_over_live_control(uuid,uuid)'::regprocedure);
  old_text = 'private.user_is_production(m.org_id, p_to)';
  if position(old_text in definition) > 0 then execute replace(definition, old_text, 'private.user_is_live_delegate(m.org_id, p_to)'); end if;

  definition = pg_catalog.pg_get_functiondef('public.live_control_candidates(uuid)'::regprocedure);
  old_text = 'private.user_is_production(m.org_id, ms.user_id)';
  if position(old_text in definition) > 0 then execute replace(definition, old_text, 'private.user_is_live_delegate(m.org_id, ms.user_id)'); end if;

  definition = pg_catalog.pg_get_functiondef('public.take_live_control(uuid)'::regprocedure);
  old_text = 'not private.can(m.org_id,''operate_live'')';
  if position(old_text in definition) > 0 then
    execute replace(definition, old_text, 'not (private.can(m.org_id,''operate_live'') and private.user_is_live_delegate(m.org_id,auth.uid()))');
  end if;

  definition = pg_catalog.pg_get_functiondef('public.get_live_snapshot(uuid)'::regprocedure);
  old_text = '''canOperate'',private.can(m.org_id,''operate_live''),';
  if position('canLead' in definition) = 0 then
    if position(old_text in definition) = 0 then raise exception 'Expected canOperate not found in get_live_snapshot'; end if;
    execute replace(definition, old_text, old_text || '''canLead'',private.can_lead_live(m.org_id),');
  end if;
end $$;
