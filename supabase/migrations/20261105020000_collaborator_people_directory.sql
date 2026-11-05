-- Slice 8 product decision (05/11/2026): Collaborators may see their own
-- teammates, every team's Responsable, and people with the Admin role. This
-- is a names/teams directory only; private person tables keep their audience.
create or replace function private.can_view_directory_person(p_org uuid, p_person uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_member(p_org) and (
    private.can(p_org, 'read_people')
    or private.can_read_person_private(p_org, p_person)
    or exists (
      select 1 from public.team_memberships target
      join public.teams t on t.org_id=target.org_id and t.id=target.team_id and t.active
      join public.area_roles mine on mine.org_id=target.org_id and mine.team_id=target.team_id
      where target.org_id=p_org and target.person_id=p_person
        and mine.user_id=auth.uid() and mine.level='collaborator'
    )
    or exists (
      select 1 from public.profiles profile
      where profile.org_id=p_org and profile.person_id=p_person
        and (exists(select 1 from public.special_roles special
          where special.org_id=p_org and special.user_id=profile.user_id and special.role='admin')
          or exists(select 1 from public.permission_grants admin_grant
          where admin_grant.org_id=p_org and admin_grant.subject_user_id=profile.user_id
            and admin_grant.permission='administer' and admin_grant.team_id is null))
    )
    or exists (
      select 1 from public.profiles profile
      join public.area_roles lead on lead.user_id=profile.user_id and lead.org_id=p_org and lead.level='responsible'
      join public.teams t on t.id=lead.team_id and t.org_id=p_org and t.active
      where profile.org_id=p_org and profile.person_id=p_person
    )
  )
$$;
revoke all on function private.can_view_directory_person(uuid, uuid) from public, anon;
grant execute on function private.can_view_directory_person(uuid, uuid) to authenticated;

drop policy read_rows on public.people;
create policy read_rows on public.people for select to authenticated
  using (private.can_view_directory_person(org_id, id) or private.my_person(org_id,id));
drop policy read_rows on public.team_memberships;
create policy read_rows on public.team_memberships for select to authenticated
  using (private.can_view_directory_person(org_id, person_id) or private.my_person(org_id,person_id));

create or replace function public.can_view_people(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_member(p_org) and (
    private.can(p_org, 'read_people')
    or exists(select 1 from public.permission_grants g
      where g.org_id=p_org and g.subject_user_id=auth.uid() and g.permission='read_people')
    or exists(select 1 from public.area_roles a
      where a.org_id=p_org and a.user_id=auth.uid() and a.level='collaborator')
  )
$$;

-- Return only the public reference label needed to identify team controllers.
create function public.directory_team_references(p_org uuid)
returns table(person_id uuid, label text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.can_view_people(p_org) then raise exception 'Forbidden'; end if;
  return query
    select p.person_id, 'Responsable · ' || t.name
    from public.area_roles lead
    join public.teams t on t.id=lead.team_id and t.org_id=lead.org_id and t.active
    join public.profiles p on p.user_id=lead.user_id and p.org_id=lead.org_id
    where lead.org_id=p_org and lead.level='responsible' and p.person_id is not null
    union
    select p.person_id, 'Administración'
    from public.profiles p
    where p.org_id=p_org and p.person_id is not null and (
      exists(select 1 from public.special_roles s where s.org_id=p_org and s.user_id=p.user_id and s.role='admin')
      or exists(select 1 from public.permission_grants g where g.org_id=p_org and g.subject_user_id=p.user_id and g.permission='administer' and g.team_id is null)
    );
end $$;
revoke all on function public.directory_team_references(uuid) from public, anon;
grant execute on function public.directory_team_references(uuid) to authenticated;
