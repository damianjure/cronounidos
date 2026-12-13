-- Tanda 6 (people management): «Consultar» one person from their row in «Equipo»
-- needs their directory id, and profiles are readable only by their owner and
-- Administración. Additive: list_area_team returns the same data plus
-- 'personId' per member, to the same callers. It is null for someone who is not
-- on the team list or is inactive: request_availability refuses those. Grants
-- are kept by «create or replace».
create or replace function public.list_area_team(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare org uuid; t public.teams;
begin
  select * into t from public.teams where id = p_team;
  org := t.org_id;
  if org is null or not private.can_manage_faculties(org, p_team) then raise exception 'Forbidden'; end if;
  return jsonb_build_object(
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('userId', a.user_id, 'personId', (select pe.id from public.people pe
            join public.team_memberships tm on tm.org_id = pe.org_id and tm.person_id = pe.id and tm.team_id = p_team
            where pe.org_id = org and pe.id = pr.person_id and pe.active), 'name', pr.display_name, 'level', a.level,
          'faculties', coalesce((select jsonb_agg(f.faculty order by f.faculty) from public.member_faculties f
            where f.org_id = org and f.team_id = p_team and f.user_id = a.user_id), '[]'::jsonb))
        order by (a.level = 'responsible') desc, pr.display_name)
      from public.area_roles a join public.profiles pr on pr.user_id = a.user_id
      where a.org_id = org and a.team_id = p_team), '[]'::jsonb),
    'candidates', case when not (private.can_manage_area(org, p_team) or private.can_name_team_responsible(org, p_team)) then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('userId', pr.user_id, 'name', pr.display_name) order by pr.display_name)
      from public.memberships m join public.profiles pr on pr.user_id = m.user_id
      where m.org_id = org and m.status = 'approved' and pr.approved_at is not null
        and not exists(select 1 from public.area_roles a where a.org_id = org and a.user_id = m.user_id and a.team_id = p_team)), '[]'::jsonb) end,
    'canManageMembers', coalesce(private.can_manage_area(org, p_team), false),
    'canNameResponsible', private.can_name_team_responsible(org, p_team),
    'isProgramTeam', t.area_key = 'program');
end $$;
