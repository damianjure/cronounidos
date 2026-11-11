-- V2 stage 2 (S8): data for the «Equipo del área» screen.
--
-- * list_area_team is now gated by private.can_manage_faculties (Responsable,
--   Administración, or Programa for a team it runs without Responsable) instead of
--   can_manage_area, and also reports each member's faculties and what the caller
--   may do (members / naming Responsables). Adding or removing people keeps its
--   own gate (can_manage_area) in save_area_member / remove_area_member.
-- * list_manageable_teams(org): the active teams whose faculties the caller manages.

create or replace function public.list_area_team(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare org uuid; t public.teams;
begin
  select * into t from public.teams where id = p_team;
  org := t.org_id;
  if org is null or not private.can_manage_faculties(org, p_team) then raise exception 'Forbidden'; end if;
  return jsonb_build_object(
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('userId', a.user_id, 'name', pr.display_name, 'level', a.level,
          'faculties', coalesce((select jsonb_agg(f.faculty order by f.faculty) from public.member_faculties f
            where f.org_id = org and f.team_id = p_team and f.user_id = a.user_id), '[]'::jsonb))
        order by (a.level = 'responsible') desc, pr.display_name)
      from public.area_roles a join public.profiles pr on pr.user_id = a.user_id
      where a.org_id = org and a.team_id = p_team), '[]'::jsonb),
    'candidates', coalesce((
      select jsonb_agg(jsonb_build_object('userId', pr.user_id, 'name', pr.display_name) order by pr.display_name)
      from public.memberships m join public.profiles pr on pr.user_id = m.user_id
      where m.org_id = org and m.status = 'approved' and pr.approved_at is not null
        and not exists(select 1 from public.area_roles a where a.org_id = org and a.user_id = m.user_id and a.team_id = p_team)), '[]'::jsonb),
    'canManageMembers', coalesce(private.can_manage_area(org, p_team), false),
    'canNameResponsible', t.area_key is distinct from 'program'
      and (private.can(org, 'administer') or (t.area_key is null and private.program_runs_team(org, p_team))),
    'isProgramTeam', t.area_key = 'program');
end $$;
revoke all on function public.list_area_team(uuid) from public, anon;
grant execute on function public.list_area_team(uuid) to authenticated;

create function public.list_manageable_teams(p_org uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('teamId', t.id, 'name', t.name, 'areaKey', t.area_key,
      'programManaged', t.program_managed,
      'hasResponsible', exists(select 1 from public.area_roles a where a.org_id = t.org_id and a.team_id = t.id and a.level = 'responsible'))
    order by t.name), '[]'::jsonb)
  from public.teams t
  where t.org_id = p_org and t.active and auth.uid() is not null and private.is_member(p_org)
    and private.can_manage_faculties(p_org, t.id)
$$;
revoke all on function public.list_manageable_teams(uuid) from public, anon;
grant execute on function public.list_manageable_teams(uuid) to authenticated;
