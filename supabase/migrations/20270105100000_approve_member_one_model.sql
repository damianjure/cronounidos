-- Stage 5 of docs/PLAN-PERMISOS.md · approving an account uses the one access
-- model (DECISIONS 03/11). Until now private.approve_member_core applied the old
-- presets: «leader» wrote team-scoped grants and no area_roles row, and
-- «planner» / «editor» still existed. Now:
--   * leader  -> an area_roles row (level responsible) on the chosen team; the
--                existing triggers enforce the cap of 4 responsibles per team and
--                derive the grants (private.area_roles_sync_grants);
--   * admin   -> unchanged (the administer grant);
--   * member  -> unchanged (read_agenda only);
--   * planner / editor -> refused (Invalid role). Existing grants are untouched.
-- Same signature, so public.approve_member and the invitation path keep working.
create or replace function private.approve_member_core(p_org uuid, p_user uuid, p_role text, p_team uuid, p_by uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_role not in ('admin', 'leader', 'member') then raise exception 'Invalid role'; end if;
  if p_role = 'leader' and p_team is null then raise exception 'Team required'; end if;
  if p_team is not null and not exists(select 1 from public.teams where id = p_team and org_id = p_org) then raise exception 'Invalid team'; end if;
  update public.memberships set status = 'approved' where org_id = p_org and user_id = p_user;
  if not found then raise exception 'Membership required'; end if;
  update public.profiles set approved_at = coalesce(approved_at, now()) where user_id = p_user;
  -- Choosing a role ADDS access. It never claims to revoke an existing grant.
  insert into public.permission_grants(org_id, subject_user_id, permission, granted_by)
  values (p_org, p_user, 'read_agenda', p_by) on conflict do nothing;
  if p_role = 'admin' then
    insert into public.permission_grants(org_id, subject_user_id, team_id, permission, granted_by)
    values (p_org, p_user, null, 'administer', p_by) on conflict do nothing;
  elsif p_role = 'leader' then
    -- «responsible» is the highest level, so this never lowers an existing one.
    insert into public.area_roles(org_id, user_id, team_id, level, granted_by)
    values (p_org, p_user, p_team, 'responsible', p_by)
    on conflict (org_id, user_id, team_id) do update
      set level = 'responsible', granted_by = excluded.granted_by, updated_at = now();
  end if;
end $$;
revoke all on function private.approve_member_core(uuid, uuid, text, uuid, uuid) from public, anon, authenticated;
