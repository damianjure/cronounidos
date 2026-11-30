-- «Hacer responsable» from the member sheet (owner decision 30/11/2026). That sheet
-- works with a PERSON, while naming a Responsable needs an ACCOUNT, and the client
-- cannot read other people's profiles. This resolves person -> account here and
-- delegates to the existing rule (set_team_responsible): still a proposal the
-- person accepts, same who-may (administer, or Programa on a team it runs), never
-- a direct appointment. It widens nothing.
create function public.set_team_responsible_for_person(p_team uuid, p_person uuid, p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare t public.teams; v_user uuid;
begin
  select * into t from public.teams where id = p_team;
  if auth.uid() is null or t.id is null or p_person is null or p_enabled is null then raise exception 'Forbidden'; end if;
  -- Same gate as set_team_responsible, checked first so an unauthorised caller
  -- learns nothing about whether the person has an account.
  if not (private.can(t.org_id, 'administer')
          or (t.area_key is null and private.program_runs_team(t.org_id, p_team))) then
    raise exception 'Forbidden';
  end if;
  select pr.user_id into v_user
    from public.profiles pr
    join public.memberships m on m.org_id = pr.org_id and m.user_id = pr.user_id
   where pr.person_id = p_person and pr.org_id = t.org_id
     and m.status = 'approved' and pr.approved_at is not null
   limit 1;
  if v_user is null then raise exception 'Invalid account'; end if;
  perform public.set_team_responsible(p_team, v_user, p_enabled);
end $$;
revoke all on function public.set_team_responsible_for_person(uuid, uuid, boolean) from public, anon;
grant execute on function public.set_team_responsible_for_person(uuid, uuid, boolean) to authenticated;
