-- set_primary_function also requires the person to be active (pendiente «Datos y
-- permisos», h:788). Same body as 20261124120000 plus that check, placed before
-- any read or write. create or replace keeps the existing grants
-- (authenticated only; never anon).

create or replace function public.set_primary_function(p_team uuid, p_person uuid, p_role uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.teams; me uuid; cur uuid; v_role text; by_self boolean; u uuid; v_person text;
begin
  select * into t from public.teams where id = p_team;
  if t.id is null or auth.uid() is null or not private.is_member(t.org_id) then raise exception 'Forbidden'; end if;
  me := private.my_person_id(t.org_id);
  by_self := me is not null and me = p_person;
  if not (by_self or private.can(t.org_id, 'assign', p_team)) then raise exception 'Forbidden'; end if;
  perform 1 from public.team_memberships where org_id = t.org_id and team_id = p_team and person_id = p_person for update;
  if not found then raise exception 'Forbidden'; end if;
  -- An archived (inactive) person keeps their rows but nobody changes their choices.
  if not exists(select 1 from public.people where org_id = t.org_id and id = p_person and active) then
    raise exception 'Forbidden';
  end if;
  if p_role is not null and not exists(select 1 from public.team_member_roles
      where org_id = t.org_id and team_id = p_team and person_id = p_person and role_id = p_role) then
    raise exception 'Invalid function';
  end if;
  select role_id into cur from public.team_primary_functions where org_id = t.org_id and team_id = p_team and person_id = p_person;
  if cur is not distinct from p_role then return; end if;
  if p_role is null then
    delete from public.team_primary_functions where org_id = t.org_id and team_id = p_team and person_id = p_person;
  else
    insert into public.team_primary_functions(org_id, team_id, person_id, role_id, updated_by)
    values (t.org_id, p_team, p_person, p_role, auth.uid())
    on conflict (org_id, team_id, person_id) do update set role_id = excluded.role_id, updated_by = excluded.updated_by, updated_at = now();
  end if;
  v_person := private.person_name(t.org_id, p_person);
  select name into v_role from public.roles where id = coalesce(p_role, cur);
  -- Tell the other side: the person when someone else changed it, the managers when the person did.
  if by_self then
    for u in select * from private.team_managers(t.org_id, p_team) loop
      if u is distinct from auth.uid() then
        insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
        values (t.org_id, u, null, 'primary_function_changed',
          jsonb_build_object('title', 'Función principal', 'date', to_char(current_date, 'YYYY-MM-DD'), 'team', t.name,
            'person', v_person, 'role', case when p_role is null then null else v_role end, 'message', case when p_role is null then 'la quitó' else 'la eligió' end));
      end if;
    end loop;
  else
    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    select t.org_id, pr.user_id, null, 'primary_function_changed',
      jsonb_build_object('title', 'Función principal', 'date', to_char(current_date, 'YYYY-MM-DD'), 'team', t.name,
        'person', v_person, 'role', case when p_role is null then null else v_role end, 'message', case when p_role is null then 'te la quitaron' else 'te la cambiaron' end)
    from public.profiles pr
    join public.memberships ms on ms.org_id = pr.org_id and ms.user_id = pr.user_id and ms.status = 'approved'
    where pr.person_id = p_person and pr.org_id = t.org_id and pr.approved_at is not null;
  end if;
end $$;
