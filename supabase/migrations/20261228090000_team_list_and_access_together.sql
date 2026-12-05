-- Owner decision (05/12/2026): the team list and the account's access to the team
-- go together. Removing takes both; adding a person with an account gives member
-- access. Only who may unname a Responsible may remove one. Replaced functions
-- keep their signature, so their grants are preserved.
create or replace function public.remove_team_member(p_org uuid, p_team uuid, p_person uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t public.teams; v_user uuid; v_name text; v_level text; v_keep boolean := false; v_n int := 0; a record; v_actor text;
        v_today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
        v_now time := (now() at time zone 'America/Argentina/Buenos_Aires')::time;
begin
  select * into t from public.teams where id = p_team and org_id = p_org;
  if auth.uid() is null or t.id is null or not private.can(p_org, 'assign', p_team) then raise exception 'Forbidden'; end if;
  -- Lock the account first, then the list row (same order as remove_area_member).
  perform 1 from public.memberships m join public.profiles pr on pr.org_id = m.org_id and pr.user_id = m.user_id
    where pr.org_id = p_org and pr.person_id = p_person for update of m;
  perform 1 from public.team_memberships where org_id = p_org and team_id = p_team and person_id = p_person for update;
  if not found then return jsonb_build_object('removed', false, 'removed_assignments', 0); end if;
  select btrim(first_name || ' ' || coalesce(last_name, '')) into v_name from public.people where id = p_person and org_id = p_org;
  select user_id into v_user from public.profiles where person_id = p_person and org_id = p_org limit 1;

  -- Only who may unname a Responsible may remove one (same rule as set_team_responsible).
  select level into v_level from public.area_roles where org_id = p_org and team_id = p_team and user_id = v_user;
  if v_level = 'responsible' then
    if not (private.can(p_org, 'administer') or (t.area_key is null and private.program_runs_team(p_org, p_team))) then
      raise exception 'Responsible';
    end if;
    -- A suspended account keeps the role until it is approved again.
    v_keep := exists(select 1 from public.memberships where org_id = p_org and user_id = v_user and status = 'suspended');
  end if;
  -- Programa levels carry planning permissions: whoever cannot take that access
  -- cannot take the person off the list either.
  if v_level is not null and t.area_key = 'program' and not private.can_manage_area(p_org, p_team) then
    raise exception 'Forbidden';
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
    update public.assignments set status = 'unavailable', responded_at = now() where id = a.id;
    insert into public.assignment_events(org_id, assignment_id, event, actor_user_id, details_json)
    values (p_org, a.id, 'removed_from_team', auth.uid(), jsonb_build_object('team_id', p_team));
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
    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    select distinct p_org, r.user_id, null::uuid, 'replacement_needed'::public.assignment_notice_kind,
           jsonb_build_object('title', 'Buscá reemplazo en ' || t.name, 'date', to_char(v_today, 'YYYY-MM-DD'),
                              'team', t.name, 'person', v_name,
                              'message', v_name || ' dejó el equipo y quedaron ' || v_n || ' asignaciones futuras por cubrir.')
      from public.area_roles r
      join public.teams pt on pt.org_id = r.org_id and pt.id = r.team_id
     where r.org_id = p_org and r.level = 'responsible'
       and (r.team_id = p_team or pt.area_key = 'program')
       and r.user_id is distinct from auth.uid();
  end if;
  return jsonb_build_object('removed', true, 'removed_assignments', v_n);
end $$;

create or replace function public.save_area_member(p_team uuid, p_user uuid, p_level text) returns void
language plpgsql security definer set search_path = '' as $$
declare org uuid; cur text;
begin
  select org_id into org from public.teams where id = p_team;
  if org is null or not private.can_manage_area(org, p_team) then raise exception 'Forbidden'; end if;
  if p_level is null or p_level not in ('collaborator') then raise exception 'Invalid level'; end if;
  if p_user = auth.uid() then raise exception 'Forbidden'; end if;
  if not exists(select 1 from public.memberships m join public.profiles pr on pr.user_id = m.user_id
      where m.org_id = org and m.user_id = p_user and m.status = 'approved' and pr.approved_at is not null) then
    raise exception 'Invalid account';
  end if;
  select level into cur from public.area_roles where org_id = org and user_id = p_user and team_id = p_team;
  if cur = 'responsible' then raise exception 'Forbidden'; end if;
  insert into public.area_roles(org_id, user_id, team_id, level, granted_by)
  values (org, p_user, p_team, p_level, auth.uid())
  on conflict (org_id, user_id, team_id) do update
    set level = excluded.level, granted_by = excluded.granted_by, updated_at = now();
  -- Access and the team list go together.
  if p_level = 'collaborator' then
    insert into public.team_memberships(org_id, team_id, person_id)
    select org, p_team, p.id from public.profiles pr
      join public.people p on p.org_id = pr.org_id and p.id = pr.person_id and p.active
     where pr.org_id = org and pr.user_id = p_user
    on conflict (team_id, person_id) do nothing;
  end if;
end $$;

create or replace function public.remove_area_member(p_team uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare org uuid; cur text; v_person uuid;
begin
  select org_id into org from public.teams where id = p_team;
  if org is null or not private.can_manage_area(org, p_team) then raise exception 'Forbidden'; end if;
  perform 1 from public.memberships where org_id = org and user_id = p_user for update;
  select level into cur from public.area_roles where org_id = org and user_id = p_user and team_id = p_team;
  if cur = 'responsible' then raise exception 'Forbidden'; end if;
  select person_id into v_person from public.profiles where org_id = org and user_id = p_user;
  if v_person is not null and private.can(org, 'assign', p_team) then
    perform public.remove_team_member(org, p_team, v_person);
  end if;
  delete from public.member_faculties where org_id = org and user_id = p_user and team_id = p_team;
  delete from public.area_roles where org_id = org and user_id = p_user and team_id = p_team;
end $$;

create function public.add_team_members(p_org uuid, p_team uuid, p_people uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.teams;
begin
  select * into t from public.teams where id = p_team and org_id = p_org;
  if auth.uid() is null or t.id is null or not private.can(p_org, 'assign', p_team) then raise exception 'Forbidden'; end if;
  if coalesce(cardinality(p_people), 0) = 0 or exists(
      select 1 from unnest(p_people) x(id)
       where not exists(select 1 from public.people p where p.id = x.id and p.org_id = p_org and p.active)) then
    raise exception 'Invalid person';
  end if;
  -- One statement: a duplicate rejects the whole selection.
  insert into public.team_memberships(org_id, team_id, person_id)
  select p_org, p_team, x.id from unnest(p_people) x(id);
  -- A person with an approved account also gets member access. A role they already
  -- have is left alone. Programa levels carry planning permissions.
  if t.area_key is distinct from 'program' or private.can_manage_area(p_org, p_team) then
    insert into public.area_roles(org_id, user_id, team_id, level, granted_by)
    select p_org, pr.user_id, p_team, 'collaborator', auth.uid()
      from public.profiles pr
      join public.memberships m on m.org_id = pr.org_id and m.user_id = pr.user_id and m.status = 'approved'
     where pr.org_id = p_org and pr.person_id = any(p_people) and pr.approved_at is not null
       -- Assigning is not a way to give yourself access.
       and (pr.user_id <> auth.uid() or private.can_manage_area(p_org, p_team))
    on conflict (org_id, user_id, team_id) do nothing;
  end if;
end $$;
revoke all on function public.add_team_members(uuid, uuid, uuid[]) from public, anon;
grant execute on function public.add_team_members(uuid, uuid, uuid[]) to authenticated;
