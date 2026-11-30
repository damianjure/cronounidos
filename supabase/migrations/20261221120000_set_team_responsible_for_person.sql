-- «Hacer responsable» from the member sheet (owner decision 30/11/2026). That sheet
-- works with a PERSON, while naming a Responsable needs an ACCOUNT, and the client
-- cannot read other people's profiles. This resolves person -> account here and
-- delegates to the existing rule (set_team_responsible): still a proposal the
-- person accepts, same who-may (Administración; Programa only on a team with no Responsable), never
-- a direct appointment. It widens nothing.
-- From the member sheet, Programa may name only where the team has NO Responsable
-- (owner decision 30/11/2026); Administración may always. The older rule
-- (set_team_responsible) lets Programa name on any team it runs, so this is the
-- stricter one for this entry point.
create function private.can_name_from_sheet(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_name_team_responsible(p_org, p_team)
    and (private.can(p_org, 'administer')
         or not exists(select 1 from public.area_roles a
                        where a.org_id = p_org and a.team_id = p_team and a.level = 'responsible'))
$$;
revoke all on function private.can_name_from_sheet(uuid, uuid) from public, anon;
grant execute on function private.can_name_from_sheet(uuid, uuid) to authenticated;

create function public.set_team_responsible_for_person(p_team uuid, p_person uuid, p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare t public.teams; v_user uuid;
begin
  select * into t from public.teams where id = p_team;
  if auth.uid() is null or t.id is null or p_person is null or p_enabled is null then raise exception 'Forbidden'; end if;
  -- Gate checked first so an unauthorised caller
  -- learns nothing about whether the person has an account.
  if not private.can_name_from_sheet(t.org_id, p_team) then raise exception 'Forbidden'; end if;
  select pr.user_id into v_user
    from public.profiles pr
    join public.memberships m on m.org_id = pr.org_id and m.user_id = pr.user_id
    join public.team_memberships tm on tm.team_id = p_team and tm.person_id = pr.person_id
   where pr.person_id = p_person and pr.org_id = t.org_id
     and m.status = 'approved' and pr.approved_at is not null
   order by pr.user_id
   limit 1;
  -- The person must belong to THIS team (the sheet only offers its own members) and
  -- have an active account; both failures answer the same, so neither is probed.
  if v_user is null then raise exception 'Invalid account'; end if;
  perform public.set_team_responsible(p_team, v_user, p_enabled);
end $$;
revoke all on function public.set_team_responsible_for_person(uuid, uuid, boolean) from public, anon;
grant execute on function public.set_team_responsible_for_person(uuid, uuid, boolean) to authenticated;

-- What the member sheet needs to decide whether to offer «Hacer responsable»:
-- may THIS viewer name a Responsable for the team (Administración, or Programa on
-- a team with no Responsable: private.can_name_from_sheet), and which of the team's
-- own members have an active account to propose to. Both are answered only to
-- someone who may name, and the list is limited to that team's members, so no
-- account existence leaks outside the team.
create function public.responsible_naming_info(p_team uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare t public.teams;
begin
  if auth.uid() is null then raise exception 'Forbidden'; end if;
  select * into t from public.teams where id = p_team;
  if t.id is null or not private.can_name_from_sheet(t.org_id, p_team) then
    return jsonb_build_object('canName', false);
  end if;
  return jsonb_build_object('canName', true, 'accounts', coalesce((
    select jsonb_agg(distinct pr.person_id)
      from public.team_memberships tm
      join public.profiles pr on pr.person_id = tm.person_id and pr.org_id = t.org_id
      join public.memberships m on m.org_id = pr.org_id and m.user_id = pr.user_id
     where tm.team_id = p_team and m.status = 'approved' and pr.approved_at is not null
  ), '[]'::jsonb));
end $$;
revoke all on function public.responsible_naming_info(uuid) from public, anon;
grant execute on function public.responsible_naming_info(uuid) to authenticated;
