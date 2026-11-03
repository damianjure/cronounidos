-- Slice 4 · Responsable de Programa predicate. Based on area_roles (level
-- 'responsible') in the active team with area_key 'program', not on
-- special_roles. private.is_production and private.user_is_production are NOT
-- changed here: they keep answering from special_roles, so nobody gains or
-- loses a permission in this slice. Slice 5 migrates the Producción accounts and
-- then points those two functions at these predicates.
-- Depends on private.area_team (20261030110000) and private.area_level
-- (20261030100100); Admin is not implied (use private.can(…, 'administer')).

create or replace function private.user_is_program_responsible(p_org uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.memberships ms where ms.org_id = p_org and ms.user_id = p_user and ms.status = 'approved')
    and exists(select 1 from public.area_roles a join public.teams t on t.org_id = a.org_id and t.id = a.team_id
      where a.org_id = p_org and a.user_id = p_user and a.level = 'responsible' and t.area_key = 'program' and t.active)
$$;
revoke all on function private.user_is_program_responsible(uuid, uuid) from public, anon, authenticated;

create or replace function private.is_program_responsible(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.area_level(p_org, private.area_team(p_org, 'program')) = 'responsible', false)
$$;
revoke all on function private.is_program_responsible(uuid) from public, anon;
grant execute on function private.is_program_responsible(uuid) to authenticated;
