-- Only Admin names or removes the Responsable of a team (owner decision,
-- 29/12/2026). Until now the Coordinador could too, in the teams Coordinación
-- runs, by four ways: naming or removing, taking the person off the team list,
-- a proposal still waiting for an answer, and inviting somebody as Responsable.
-- Inviting again somebody who has not answered Admin's offer to be Responsable
-- took over that invitation, and cancelling it withdrew the offer: closed too.
-- The Coordinador keeps the rest: that team's list while nobody leads it, and
-- inviting Integrantes and a Pastor.
--
-- No data is touched. Same signatures, grants and errors.
-- Reverse: create these seven functions again as they were, from
-- private.can_name_team_responsible (20261112180000), public.set_team_responsible
-- (20261227090000), public.respond_team_responsible (20261123110000),
-- public.withdraw_team_responsible_proposal (20270218130000),
-- public.remove_team_member (20270103100000, as patched later up to
-- 20270218135100), private.user_may_invite (20270121103000) and
-- public.invite_person_access (20270218135900).

CREATE OR REPLACE FUNCTION private.can_name_team_responsible(p_org uuid, p_team uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(exists(select 1 from public.teams t where t.id = p_team and t.org_id = p_org
      and t.area_key is distinct from 'program'
      and private.can(p_org, 'administer')), false)
$function$;

CREATE OR REPLACE FUNCTION public.set_team_responsible(p_team uuid, p_user uuid, p_enabled boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t public.teams; v_who text; v_id uuid;
begin
  select * into t from public.teams where id = p_team;
  if auth.uid() is null or t.id is null or p_enabled is null then raise exception 'Forbidden' using errcode = '42501'; end if;
  if not private.can_name_team_responsible(t.org_id, p_team) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if not exists(select 1 from public.memberships m join public.profiles pr on pr.user_id = m.user_id
      where m.org_id = t.org_id and m.user_id = p_user and m.status = 'approved' and pr.approved_at is not null) then
    raise exception 'Invalid account';
  end if;
  perform 1 from public.memberships where org_id = t.org_id and user_id = p_user for update;
  if p_enabled then
    -- Already the Responsable: nothing to propose.
    if exists(select 1 from public.area_roles a where a.org_id = t.org_id and a.team_id = p_team and a.user_id = p_user and a.level = 'responsible') then
      return;
    end if;
    update public.team_responsible_proposals set status = 'cancelled', responded_at = now()
      where team_id = p_team and status = 'pending';
    insert into public.team_responsible_proposals(org_id, team_id, user_id, proposed_by)
      values (t.org_id, p_team, p_user, auth.uid()) returning id into v_id;
    v_who := coalesce(private.person_label(t.org_id, auth.uid()), 'Administración');
    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    values (t.org_id, p_user, null, 'responsible_proposed',
            jsonb_build_object('title', 'Te propusieron como Responsable de ' || t.name, 'date', to_char(current_date, 'YYYY-MM-DD'),
                               'team', t.name, 'person', v_who));
  else
    update public.team_responsible_proposals set status = 'cancelled', responded_at = now()
      where team_id = p_team and user_id = p_user and status = 'pending';
    if exists(select 1 from public.area_roles a where a.org_id = t.org_id and a.team_id = p_team and a.user_id = p_user and a.level = 'responsible') then
      delete from public.permission_grants where org_id = t.org_id and subject_user_id = p_user and team_id = p_team and source = 'area_role';
      update public.area_roles set level = 'collaborator', granted_by = auth.uid(), updated_at = now()
        where org_id = t.org_id and user_id = p_user and team_id = p_team and level = 'responsible';
      perform private.sync_org_derived_grants(t.org_id, p_user);
      perform private.notify_team_manager_change(t.org_id, p_team, p_user);
    end if;
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.respond_team_responsible(p_proposal uuid, p_accept boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare pr public.team_responsible_proposals; t public.teams; action public.permission_action;
        v_name text; n int;
begin
  if auth.uid() is null or p_accept is null then raise exception 'Forbidden' using errcode = '42501'; end if;
  -- Same lock order as set_team_responsible: the account row first, then the proposal.
  select * into pr from public.team_responsible_proposals where id = p_proposal;
  if pr.id is null or pr.user_id <> auth.uid() then raise exception 'Forbidden' using errcode = '42501'; end if;
  perform 1 from public.memberships where org_id = pr.org_id and user_id = pr.user_id for update;
  select * into pr from public.team_responsible_proposals where id = p_proposal for update;
  if pr.status <> 'pending' then raise exception 'Invalid proposal'; end if;
  select * into t from public.teams where id = pr.team_id;
  v_name := coalesce(private.person_label(pr.org_id, pr.user_id), 'Una persona');
  if not p_accept then
    update public.team_responsible_proposals set status = 'declined', responded_at = now() where id = pr.id;
    if pr.proposed_by is not null then
      insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
      values (pr.org_id, pr.proposed_by, null, 'responsible_declined',
              jsonb_build_object('title', v_name || ' no aceptó ser Responsable de ' || t.name, 'date', to_char(current_date, 'YYYY-MM-DD'),
                                 'team', t.name, 'person', v_name));
    end if;
    return;
  end if;
  -- Whoever proposed must still be able to name a Responsable of this team.
  if pr.proposed_by is null or not private.user_is_admin(pr.org_id, pr.proposed_by) then
    update public.team_responsible_proposals set status = 'cancelled', responded_at = now() where id = pr.id;
    return;
  end if;
  if not t.active or not exists(select 1 from public.memberships m join public.profiles p on p.user_id = m.user_id
      where m.org_id = pr.org_id and m.user_id = pr.user_id and m.status = 'approved' and p.approved_at is not null) then
    raise exception 'Invalid proposal';
  end if;
  delete from public.member_faculties where org_id = pr.org_id and team_id = pr.team_id and user_id = pr.user_id;
  insert into public.area_roles(org_id, user_id, team_id, level, granted_by)
  values (pr.org_id, pr.user_id, pr.team_id, 'responsible', pr.proposed_by)
  on conflict (org_id, user_id, team_id) do update set level = 'responsible', granted_by = excluded.granted_by, updated_at = now();
  foreach action in array array['assign','edit_roles','confirm','read_people','read_content']::public.permission_action[] loop
    insert into public.permission_grants(org_id, subject_user_id, team_id, permission, granted_by, source)
    values (pr.org_id, pr.user_id, pr.team_id, action, pr.proposed_by, 'area_role') on conflict do nothing;
  end loop;
  perform private.sync_org_derived_grants(pr.org_id, pr.user_id);
  update public.team_responsible_proposals set status = 'accepted', responded_at = now() where id = pr.id;
  if pr.proposed_by is not null then
    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    values (pr.org_id, pr.proposed_by, null, 'responsible_accepted',
            jsonb_build_object('title', v_name || ' aceptó ser Responsable de ' || t.name, 'date', to_char(current_date, 'YYYY-MM-DD'),
                               'team', t.name, 'person', v_name));
  end if;
  perform private.notify_team_manager_change(pr.org_id, pr.team_id, pr.user_id);
  select count(*) into n from public.member_faculties f where f.org_id = pr.org_id and f.team_id = pr.team_id;
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  values (pr.org_id, pr.user_id, null, 'faculties_summary',
          jsonb_build_object('title', 'Revisá las facultades de ' || t.name, 'date', to_char(current_date, 'YYYY-MM-DD'), 'team', t.name,
                             'message', case when n = 0 then 'Ningún Integrante tiene facultades individuales activas.'
                                             else n || ' facultades individuales activas para revisar.' end));
end $function$;

CREATE OR REPLACE FUNCTION public.withdraw_team_responsible_proposal(p_team uuid, p_user uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t public.teams;
begin
  select * into t from public.teams where id = p_team;
  if auth.uid() is null or t.id is null or p_user is null then raise exception 'Forbidden' using errcode = '42501'; end if;
  if not private.can_name_team_responsible(t.org_id, p_team) then raise exception 'Forbidden' using errcode = '42501'; end if;
  -- Same lock order as respond_team_responsible: the account row, then the proposal.
  perform 1 from public.memberships where org_id = t.org_id and user_id = p_user for update;
  update public.team_responsible_proposals set status = 'cancelled', responded_at = now()
    where team_id = p_team and user_id = p_user and status = 'pending';
  if found then return 'withdrawn'; end if;
  if exists(select 1 from public.area_roles a
             where a.org_id = t.org_id and a.team_id = p_team and a.user_id = p_user and a.level = 'responsible') then
    return 'accepted';
  end if;
  return 'gone';
end $function$;

CREATE OR REPLACE FUNCTION public.remove_team_member(p_org uuid, p_team uuid, p_person uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t public.teams; v_user uuid; v_name text; v_level text; v_keep boolean := false; v_n int := 0; a record; v_actor text;
        v_today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
        v_now time := (now() at time zone 'America/Argentina/Buenos_Aires')::time;
begin
  select * into t from public.teams where id = p_team and org_id = p_org;
  if auth.uid() is null or t.id is null or not private.can_edit_team_list(p_org, p_team) then raise exception 'Forbidden' using errcode = '42501'; end if;
  -- Lock the account first, then the list row (same order as remove_area_member).
  perform 1 from public.memberships m join public.profiles pr on pr.org_id = m.org_id and pr.user_id = m.user_id
    where pr.org_id = p_org and pr.person_id = p_person for update of m;
  perform 1 from public.team_memberships where org_id = p_org and team_id = p_team and person_id = p_person for update;
  if not found then return jsonb_build_object('removed', false, 'removed_assignments', 0); end if;
  select btrim(first_name || ' ' || coalesce(last_name, '')) into v_name from public.people where id = p_person and org_id = p_org;
  select user_id into v_user from public.profiles where person_id = p_person and org_id = p_org limit 1;

  -- Only Admin takes a Responsible off the team.
  select level into v_level from public.area_roles where org_id = p_org and team_id = p_team and user_id = v_user;
  if v_level = 'responsible' then
    if not private.can(p_org, 'administer') then
      raise exception 'Responsible' using errcode = 'CU523';
    end if;
    -- A suspended account keeps the role until it is approved again.
    v_keep := exists(select 1 from public.memberships where org_id = p_org and user_id = v_user and status = 'suspended');
  end if;
  -- Programa levels carry planning permissions: whoever cannot take that access
  -- cannot take the person off the list either.
  if v_level is not null and t.area_key = 'program' and not private.can_manage_area(p_org, p_team) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;

  for a in
    select x.id from public.assignments x
      join public.meetings m on m.id = x.meeting_id and m.org_id = x.org_id
      left join public.meeting_required_positions p on p.id = x.position_id
      left join public.meeting_blocks b on b.id = x.block_id
     where x.org_id = p_org and x.person_id = p_person and x.replaced_by_id is null and x.status <> 'unavailable'
       and coalesce(x.team_id, p.team_id, b.team_id) = p_team
       and m.status not in ('finished', 'cancelled')
       and (m.date > v_today or (m.date = v_today and m.start_local_time >= v_now))
     for update of x
  loop
    insert into public.assignment_events(org_id, assignment_id, event, actor_user_id, details_json)
    values (p_org, a.id, 'removed_from_team', auth.uid(), jsonb_build_object('team_id', p_team));
    update public.assignments set status = 'unavailable', responded_at = now() where id = a.id;
    v_n := v_n + 1;
  end loop;

  delete from public.team_memberships where org_id = p_org and team_id = p_team and person_id = p_person;

  -- Leaving the team also takes the account's access to it.
  if v_user is not null and not v_keep then
    update public.team_responsible_proposals set status = 'cancelled', responded_at = now()
      where team_id = p_team and user_id = v_user and status = 'pending';
    delete from public.member_faculties where org_id = p_org and team_id = p_team and user_id = v_user;
    delete from public.permission_grants where org_id = p_org and team_id = p_team and subject_user_id = v_user and source = 'area_role';
    delete from public.area_roles where org_id = p_org and team_id = p_team and user_id = v_user;
    perform private.sync_org_derived_grants(p_org, v_user);
    if v_level = 'responsible' then
      perform private.notify_team_manager_change(p_org, p_team, v_user);
    end if;
  end if;

  insert into public.team_member_removals(org_id, team_id, person_id, removed_by, removed_assignments)
  values (p_org, p_team, p_person, auth.uid(), v_n);

  v_actor := coalesce(private.person_label(p_org, auth.uid()), 'Administración');
  if v_user is not null and v_user is distinct from auth.uid() then
    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    values (p_org, v_user, null, 'member_removed',
            jsonb_build_object('title', 'Te quitaron del equipo ' || t.name, 'date', to_char(v_today, 'YYYY-MM-DD'),
                               'team', t.name, 'person', v_actor,
                               'message', 'Conservás tu cuenta y tus otros equipos.'));
  end if;
  if v_n > 0 then
    perform private.notify_team_left(p_org, p_team, p_person);
  end if;
  return jsonb_build_object('removed', true, 'removed_assignments', v_n);
end $function$;

CREATE OR REPLACE FUNCTION private.user_may_invite(p_org uuid, p_user uuid, p_special text, p_areas jsonb, p_person uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare prog uuid; n integer; ok_prog boolean := false; ok_team boolean := false; team uuid;
begin
  if p_user is null or p_areas is null or jsonb_typeof(p_areas) <> 'array' then return false; end if;
  if not exists(select 1 from public.memberships where org_id = p_org and user_id = p_user and status = 'approved') then return false; end if;
  if private.user_is_admin(p_org, p_user) then return true; end if;
  if p_special is not null and p_special <> 'consulta' then return false; end if;
  if not private.valid_area_levels(p_areas) then return false; end if;
  n := jsonb_array_length(p_areas);
  -- Who leads a team is named by Admin only.
  if exists(select 1 from jsonb_array_elements(p_areas) e where e ->> 'level' is distinct from 'collaborator') then return false; end if;
  if (select count(*) from jsonb_array_elements(p_areas) e join public.teams t on t.id = (e ->> 'team')::uuid and t.org_id = p_org and t.active) <> n then return false; end if;
  select id into prog from public.teams where org_id = p_org and area_key = 'program';
  if prog is not null and exists(select 1 from public.area_roles where org_id = p_org and user_id = p_user and team_id = prog and level = 'responsible') then
    ok_prog := true;
  end if;
  if p_special is null and n = 1 and p_areas -> 0 ->> 'level' = 'collaborator' then
    team := (p_areas -> 0 ->> 'team')::uuid;
    ok_team := team is distinct from prog
      and exists(select 1 from public.area_roles where org_id = p_org and user_id = p_user and team_id = team and level = 'responsible')
      and (p_person is null or exists(select 1 from public.team_memberships where org_id = p_org and team_id = team and person_id = p_person));
  end if;
  return ok_prog or ok_team;
end $function$;

CREATE OR REPLACE FUNCTION public.invite_person_access(p_org uuid, p_person uuid, p_email text, p_special text, p_levels jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.directory_access_requests; v_email text := nullif(btrim(p_email), ''); v_levels jsonb := coalesce(p_levels, '[]'::jsonb); v_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not private.user_may_invite(p_org, auth.uid(), p_special, v_levels, p_person) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if exists(select 1 from jsonb_array_elements(v_levels) e
             where e ->> 'level' = 'collaborator'
               and not private.adds_to_team_directly(p_org, auth.uid(), (e ->> 'team')::uuid)) then
    raise exception 'Team confirmation required' using errcode = 'CU531';
  end if;
  if p_special is not null and p_special not in ('admin', 'consulta') then raise exception 'Invalid special role'; end if;
  if not exists(select 1 from public.people where id = p_person and org_id = p_org) then raise exception 'Invalid person'; end if;
  select * into r from public.directory_access_requests where org_id = p_org and person_id = p_person for update;
  if found then
    if r.status in ('pending', 'sending', 'needs_review') then raise exception 'Invitation in progress' using errcode = 'CU512'; end if;
    -- Inviting again would take over the request, and with it what Admin offered.
    if not private.user_is_admin(p_org, auth.uid())
       and exists(select 1 from public.invitation_team_offers o
                   where o.request_id = r.id and o.status = 'pending' and o.level = 'responsible') then
      raise exception 'Invitation in progress' using errcode = 'CU512';
    end if;
    if r.status = 'draft' and not private.can_manage_invitation(p_org, r.id) then raise exception 'Forbidden' using errcode = '42501'; end if;
    update public.directory_access_requests
       set email = v_email, special_role = p_special, area_levels = v_levels, requested_role = null, team_id = null,
           status = 'draft', user_id = null, attempt_id = null, attempted_at = null, invited_at = null, expires_at = null,
           approved_via = null, approved_at = null, created_by = auth.uid()
     where id = r.id returning id into v_id;
    return v_id;
  end if;
  insert into public.directory_access_requests(org_id, person_id, email, special_role, area_levels, created_by)
  values (p_org, p_person, v_email, p_special, v_levels, auth.uid()) returning id into v_id;
  return v_id;
end $function$;
