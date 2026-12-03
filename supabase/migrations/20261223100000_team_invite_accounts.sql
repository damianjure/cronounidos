-- Email invitations must skip people who already have an account. A Responsable
-- cannot read other profiles, so this answers only that, only for the roster of a
-- team the caller manages (same gate as list_area_team). is_member says whether
-- the account already belongs to the team; the screen decides what to hide.
create function public.team_invite_accounts(p_team uuid)
returns table(person_id uuid, is_member boolean)
language plpgsql stable security definer set search_path = '' as $$
declare org uuid;
begin
  select t.org_id into org from public.teams t where t.id = p_team;
  if auth.uid() is null or org is null or not private.is_member(org)
     or not coalesce(private.can_manage_faculties(org, p_team), false) then
    raise exception 'Forbidden';
  end if;
  return query
    select x.person_id, x.is_member
    from (
      select m.person_id, pr.user_id, pr.approved_at,
        exists(select 1 from public.area_roles a
          where a.org_id = org and a.team_id = p_team and a.user_id = pr.user_id) as is_member
      from public.team_memberships m
      join public.profiles pr on pr.org_id = m.org_id and pr.person_id = m.person_id
      where m.org_id = org and m.team_id = p_team
    ) x
    -- Outside the team only an account that can be added directly counts (the
    -- same rule as list_area_team candidates).
    where x.is_member or (x.approved_at is not null and exists(
      select 1 from public.memberships s
      where s.org_id = org and s.user_id = x.user_id and s.status = 'approved'));
end $$;
revoke all on function public.team_invite_accounts(uuid) from public, anon;
grant execute on function public.team_invite_accounts(uuid) to authenticated;
