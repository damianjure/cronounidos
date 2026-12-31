-- A refused or suspended account that holds no role comes back with one:
-- approving it alone let it in with nothing, and its roles cannot be saved
-- while it is suspended. Both steps happen here, or neither does. It is its own
-- function on purpose: saving roles must keep refusing a suspended account, or
-- a page opened before the suspension would let that person back in.
create or replace function public.readmit_member_access(p_org uuid, p_user uuid, p_person uuid, p_special text, p_areas jsonb, p_pastor boolean, p_expected jsonb, p_expected_special text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_status public.member_status;
begin
  if private.can(p_org, 'administer') is not true then raise exception 'Forbidden' using errcode = '42501'; end if;
  -- Same locks, in the same order, as save_member_access_guarded.
  perform pg_advisory_xact_lock(hashtextextended('member_access:' || p_org::text || ':' || p_user::text, 0));
  select status into v_status from public.memberships where org_id = p_org and user_id = p_user for update;
  if v_status is distinct from 'suspended' then raise exception 'Not a suspended account'; end if;
  if p_special is distinct from 'admin' and p_pastor is not true and not exists(
    select 1 from jsonb_array_elements(p_areas) a
      join public.teams t on t.id = (a ->> 'team')::uuid and t.org_id = p_org and t.active
  ) then raise exception 'Role required'; end if;
  perform private.approve_member_core(p_org, p_user, 'member', null, auth.uid());
  perform public.save_member_access_guarded(p_org, p_user, p_person, p_special, p_areas, p_pastor, p_expected, p_expected_special);
end $$;
revoke all on function public.readmit_member_access(uuid, uuid, uuid, text, jsonb, boolean, jsonb, text) from public, anon;
grant execute on function public.readmit_member_access(uuid, uuid, uuid, text, jsonb, boolean, jsonb, text) to authenticated;
