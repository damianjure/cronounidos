-- ADM-2: the ficha saves ALL area roles as a full replacement. If the person
-- accepted a proposal (or anyone else changed their roles) after the form was
-- opened, the old save silently deleted the new role. This wrapper compares the
-- roles the form was built from with the current ones and refuses on a mismatch.
-- save_member_access is not redefined: same effect, signature and grants.
create function public.save_member_access_checked(
  p_org uuid, p_user uuid, p_person uuid, p_special text, p_areas jsonb,
  p_pastor boolean, p_expected jsonb
) returns void language plpgsql security definer set search_path = '' as $$
declare current_roles jsonb;
begin
  if private.can(p_org, 'administer') is not true then raise exception 'Forbidden'; end if;
  if jsonb_typeof(p_expected) is distinct from 'object' then raise exception 'Invalid expected roles'; end if;
  -- Serialize concurrent saves of the same account so the check and the save are one step.
  perform pg_advisory_xact_lock(hashtextextended('member_access:' || p_org::text || ':' || p_user::text, 0));
  select coalesce(jsonb_object_agg(team_id::text, level), '{}'::jsonb) into current_roles
    from public.area_roles where org_id = p_org and user_id = p_user;
  if current_roles is distinct from p_expected then raise exception 'Roles changed'; end if;
  perform public.save_member_access(p_org, p_user, p_person, p_special, p_areas, p_pastor);
end $$;
revoke all on function public.save_member_access_checked(uuid, uuid, uuid, text, jsonb, boolean, jsonb) from public, anon;
grant execute on function public.save_member_access_checked(uuid, uuid, uuid, text, jsonb, boolean, jsonb) to authenticated;
