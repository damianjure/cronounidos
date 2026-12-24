-- Owner decision 24/12/2026: whoever assigns in a team saves the functions of its
-- people. The Integrante who assigns and the Responsable de Programa in another
-- team saw the checkboxes but always got `Membership unavailable`: the function
-- ran as the caller, and its `for update` on team_memberships also asks for the
-- update policy of that table (private.can_edit_team_list), which they do not have.
--
-- It now runs as its owner, like public.set_primary_function. Its first line,
-- private.can_set_team_functions, is the same check as the policies of
-- team_member_roles, so nobody else gets in and a Responsable's functions stay
-- with that person and Administración. The team's list is not opened to anybody.
--
-- No tables or data change. Reverse: `security invoker` on the same function.
alter function public.set_person_team_functions(uuid, uuid, uuid, uuid[], uuid[]) security definer;
revoke all on function public.set_person_team_functions(uuid, uuid, uuid, uuid[], uuid[]) from public, anon;
grant execute on function public.set_person_team_functions(uuid, uuid, uuid, uuid[], uuid[]) to authenticated;
