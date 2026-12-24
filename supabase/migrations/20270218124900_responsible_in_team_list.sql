-- Owner decision 23/12/2026: every Responsable is in their own team's list,
-- Programa included, because they also serve (play, run sound, lead a song).
-- Until now only an Integrante was added, so a Responsable could not be
-- assigned to a post of the team they lead.
--
-- 1. private.sync_member_team_list stops filtering by level (the table only
--    holds 'responsible' and 'collaborator').
-- 2. The trigger also runs for a Responsable and when a level changes (someone
--    accepts leading a team they were not listed in).
-- 3. The Responsables of today are added once.
--
-- Same conditions as before: approved account, active team, active linked
-- person, no repeated rows. It only adds rows to team_memberships: no
-- permission, answer or assignment changes, and nobody is removed.
--
-- Reverse: recreate the function and the trigger from 20270206100200. Rows
-- already added stay: they are indistinguishable from ones added by hand.

create or replace function private.sync_member_team_list(p_org uuid, p_user uuid, p_team uuid default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.team_memberships(org_id, team_id, person_id)
  select ar.org_id, ar.team_id, p.id
    from public.area_roles ar
    join public.memberships m on m.org_id = ar.org_id and m.user_id = ar.user_id and m.status = 'approved'
    join public.teams t on t.org_id = ar.org_id and t.id = ar.team_id and t.active
    join public.profiles pr on pr.org_id = ar.org_id and pr.user_id = ar.user_id
    join public.people p on p.org_id = pr.org_id and p.id = pr.person_id and p.active
   where ar.org_id = p_org and ar.user_id = p_user
     and (p_team is null or ar.team_id = p_team)
  on conflict (team_id, person_id) do nothing
$$;
revoke all on function private.sync_member_team_list(uuid, uuid, uuid) from public, anon, authenticated;

drop trigger team_list_follows_role on public.area_roles;
create constraint trigger team_list_follows_role after insert or update of level on public.area_roles
  deferrable initially deferred
  for each row execute function private.team_list_follows_role();

select private.sync_member_team_list(ar.org_id, ar.user_id, ar.team_id)
  from public.area_roles ar where ar.level = 'responsible';
