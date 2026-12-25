-- save_member_access replaces the special role with whatever the caller sends,
-- and save_member_access_checked only compares area_roles: a form (or a server
-- read) from before Admin was removed gave it back, and one from before Admin
-- was given took it away. This wrapper also compares the special role the
-- caller saw (null = none) and refuses on a mismatch.
--
-- save_member_access and save_member_access_checked are not redefined: code
-- already deployed keeps working.
--
-- Rollback: drop function public.save_member_access_guarded(
--   uuid, uuid, uuid, text, jsonb, boolean, jsonb, text);
create or replace function public.save_member_access_guarded(
  p_org uuid, p_user uuid, p_person uuid, p_special text, p_areas jsonb,
  p_pastor boolean, p_expected jsonb, p_expected_special text
) returns void language plpgsql security definer set search_path = '' as $$
declare current_special text;
begin
  if private.can(p_org, 'administer') is not true then raise exception 'Forbidden' using errcode = '42501'; end if;
  -- Same locks, in the same order, as save_member_access_checked and its core.
  -- The membership row is what every other writer of roles locks.
  perform pg_advisory_xact_lock(hashtextextended('member_access:' || p_org::text || ':' || p_user::text, 0));
  perform 1 from public.memberships where org_id = p_org and user_id = p_user for update;
  select role into current_special from public.special_roles where org_id = p_org and user_id = p_user;
  if current_special is distinct from p_expected_special then
    raise exception 'Roles changed' using errcode = 'CU527';
  end if;
  perform public.save_member_access_checked(p_org, p_user, p_person, p_special, p_areas, p_pastor, p_expected);
end $$;
revoke all on function public.save_member_access_guarded(uuid, uuid, uuid, text, jsonb, boolean, jsonb, text) from public, anon;
grant execute on function public.save_member_access_guarded(uuid, uuid, uuid, text, jsonb, boolean, jsonb, text) to authenticated;
