-- A request can precede membership in the team, so its person's name is not
-- yet visible through people RLS to the responsible. Expose only the pending
-- request's display names, never the directory or private contact/profile data.
-- Reuse exactly the administrator/responsible predicates of resolve_team_request.
create function public.list_team_join_requests(p_org uuid, p_team uuid default null)
returns table (id uuid, "personName" text, "teamName" text)
language sql stable security definer set search_path = '' as $$
  select r.id,
         pg_catalog.concat_ws(' ', p.first_name, p.last_name) as "personName",
         t.name as "teamName"
  from public.team_join_requests r
  join public.people p on p.org_id = r.org_id and p.id = r.person_id
  join public.teams t on t.org_id = r.org_id and t.id = r.team_id
  where r.org_id = p_org and r.status = 'pending'
    and (p_team is null or r.team_id = p_team)
    and (private.can(r.org_id, 'administer')
         or private.leads_team(r.org_id, r.team_id))
  order by r.requested_at, r.id
$$;
revoke all on function public.list_team_join_requests(uuid, uuid) from public, anon;
grant execute on function public.list_team_join_requests(uuid, uuid) to authenticated;
