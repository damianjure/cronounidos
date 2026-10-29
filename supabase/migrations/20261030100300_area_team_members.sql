-- U3 · Team of the area. The area Responsable (or Admin) adds, changes
-- (Colabora / Solo ve) and removes people who ALREADY have an approved account.
-- Never creates accounts, never names or removes responsables, never touches
-- special roles or other areas. Colabora / Solo ve carry no permission grants
-- (U1), so nothing is derived here.
create function public.save_area_member(p_team uuid, p_user uuid, p_level text) returns void
language plpgsql security definer set search_path = '' as $$
declare org uuid; cur text;
begin
  select org_id into org from public.teams where id = p_team;
  if org is null or not private.can_manage_area(org, p_team) then raise exception 'Forbidden'; end if;
  if p_level is null or p_level not in ('collaborator', 'viewer') then raise exception 'Invalid level'; end if;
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
end $$;

create function public.remove_area_member(p_team uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare org uuid; cur text;
begin
  select org_id into org from public.teams where id = p_team;
  if org is null or not private.can_manage_area(org, p_team) then raise exception 'Forbidden'; end if;
  select level into cur from public.area_roles where org_id = org and user_id = p_user and team_id = p_team;
  if cur = 'responsible' then raise exception 'Forbidden'; end if;
  delete from public.area_roles where org_id = org and user_id = p_user and team_id = p_team;
end $$;

create function public.list_area_team(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare org uuid;
begin
  select org_id into org from public.teams where id = p_team;
  if org is null or not private.can_manage_area(org, p_team) then raise exception 'Forbidden'; end if;
  return jsonb_build_object(
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('userId', a.user_id, 'name', pr.display_name, 'level', a.level)
        order by (a.level = 'responsible') desc, pr.display_name)
      from public.area_roles a join public.profiles pr on pr.user_id = a.user_id
      where a.org_id = org and a.team_id = p_team), '[]'::jsonb),
    'candidates', coalesce((
      select jsonb_agg(jsonb_build_object('userId', pr.user_id, 'name', pr.display_name) order by pr.display_name)
      from public.memberships m join public.profiles pr on pr.user_id = m.user_id
      where m.org_id = org and m.status = 'approved' and pr.approved_at is not null
        and not exists(select 1 from public.area_roles a where a.org_id = org and a.user_id = m.user_id and a.team_id = p_team)), '[]'::jsonb));
end $$;

revoke all on function public.save_area_member(uuid, uuid, text), public.remove_area_member(uuid, uuid),
  public.list_area_team(uuid) from public, anon;
grant execute on function public.save_area_member(uuid, uuid, text), public.remove_area_member(uuid, uuid),
  public.list_area_team(uuid) to authenticated;
