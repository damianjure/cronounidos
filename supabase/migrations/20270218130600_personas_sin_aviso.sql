-- Who no notice can reach (S14 and S15): the screens that assign people need
-- it, and whoever is not Admin cannot read memberships.
--
-- Per active person of the organization, one of two words: «none» (no account)
-- or «blocked» (account suspended or deleted; which of the two is not told).
-- Whoever may edit meetings reads the whole organization; whoever may only
-- assign in some teams reads the people of those teams. Anybody else is
-- refused, and anon cannot execute it.
--
-- Additive: one new function. Reverse:
--   drop function public.unreachable_people(uuid);

create or replace function public.unreachable_people(p_org uuid)
returns table (person_id uuid, reason text)
language plpgsql stable security definer set search_path = '' as $$
declare everyone boolean; teams uuid[];
begin
  everyone := auth.uid() is not null and coalesce(private.editor_allowed(p_org), false);
  select coalesce(array_agg(t.id), '{}') into teams from public.teams t
   where t.org_id = p_org and auth.uid() is not null and private.can(p_org, 'assign', t.id);
  if not everyone and cardinality(teams) = 0 then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return query
  select p.id, case when exists (
      select 1 from public.profiles f where f.org_id = p.org_id and f.person_id = p.id)
    then 'blocked' else 'none' end
  from public.people p
  where p.org_id = p_org and p.active
    and (everyone or exists (
      select 1 from public.team_memberships m
      where m.org_id = p.org_id and m.person_id = p.id and m.team_id = any (teams)))
    and (not exists (
        select 1 from public.profiles f where f.org_id = p.org_id and f.person_id = p.id)
      or exists (
        select 1 from public.profiles f
        join public.memberships ms on ms.org_id = f.org_id and ms.user_id = f.user_id
        where f.org_id = p.org_id and f.person_id = p.id
          and ms.status in ('suspended', 'deleted')));
end $$;
revoke all on function public.unreachable_people(uuid) from public, anon;
grant execute on function public.unreachable_people(uuid) to authenticated;
