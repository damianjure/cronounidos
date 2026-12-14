-- Owner decision (05/12/2026): the team list and the account's access go
-- together. An account approved as Integrante of a team was left out of that
-- team's list, so nobody could assign that person: neither when Admin linked the
-- person in the same step, nor when the person was created on the first visit.
-- Two places join account, person and team; both now keep the list in step.
-- Only Integrante (as save_area_member does), only approved accounts, active
-- teams and active people. Both triggers wait for the end of the transaction:
-- a save rewrites the person and every role, and only the final roles count.

-- Adds the person of one account to the active teams where it is Integrante.
create function private.sync_member_team_list(p_org uuid, p_user uuid, p_team uuid default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.team_memberships(org_id, team_id, person_id)
  select ar.org_id, ar.team_id, p.id
    from public.area_roles ar
    join public.memberships m on m.org_id = ar.org_id and m.user_id = ar.user_id and m.status = 'approved'
    join public.teams t on t.org_id = ar.org_id and t.id = ar.team_id and t.active
    join public.profiles pr on pr.org_id = ar.org_id and pr.user_id = ar.user_id
    join public.people p on p.org_id = pr.org_id and p.id = pr.person_id and p.active
   where ar.org_id = p_org and ar.user_id = p_user and ar.level = 'collaborator'
     and (p_team is null or ar.team_id = p_team)
  on conflict (team_id, person_id) do nothing
$$;
revoke all on function private.sync_member_team_list(uuid, uuid, uuid) from public, anon, authenticated;

create function private.team_list_follows_role() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.sync_member_team_list(new.org_id, new.user_id, new.team_id);
  return null;
end $$;
revoke all on function private.team_list_follows_role() from public, anon, authenticated;
create constraint trigger team_list_follows_role after insert on public.area_roles
  deferrable initially deferred
  for each row when (new.level = 'collaborator')
  execute function private.team_list_follows_role();

create function private.team_list_follows_link() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.sync_member_team_list(new.org_id, new.user_id);
  return null;
end $$;
revoke all on function private.team_list_follows_link() from public, anon, authenticated;
create constraint trigger team_list_follows_link after update of person_id on public.profiles
  deferrable initially deferred
  for each row when (new.person_id is not null and new.person_id is distinct from old.person_id)
  execute function private.team_list_follows_link();
