-- V2 E17 T6 · directorio para Integrantes (acta L92): además de compañeros de
-- equipo, Responsables y Administración, ven a las personas asignadas a las
-- reuniones y tareas que tienen autorizadas: quien comparte una reunión con la
-- propia asignación (vigente) y quien figura en una tarea activa que la cuenta
-- puede ver. Solo nombres y equipos: las tablas privadas (contactos, cumpleaños,
-- notas) siguen con su audiencia. Reemplaza la definición de 20261105020000;
-- mismas firma y permisos.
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
    or (
      exists(select 1 from public.area_roles r where r.org_id = p_org and r.user_id = auth.uid())
      and (
        exists (
          select 1 from public.assignments theirs
          join public.assignments mine on mine.org_id = theirs.org_id and mine.meeting_id = theirs.meeting_id
          join public.meetings m on m.org_id = theirs.org_id and m.id = theirs.meeting_id and m.status not in ('finished', 'cancelled')
          where theirs.org_id = p_org and theirs.person_id = p_person
            and theirs.replaced_by_id is null and theirs.status <> 'unavailable'
            and mine.person_id = private.my_person_id(p_org)
            and mine.replaced_by_id is null and mine.status <> 'unavailable'
        )
        or exists (
          select 1 from public.area_task_assignees ta
          join public.area_tasks t on t.org_id = ta.org_id and t.id = ta.task_id
          where ta.org_id = p_org and ta.person_id = p_person and t.status = 'active'
            and private.can_see_area(t.org_id, t.meeting_id, t.team_id)
        )
      )
    )
  )
$$;
revoke all on function private.can_view_directory_person(uuid, uuid) from public, anon;
grant execute on function private.can_view_directory_person(uuid, uuid) to authenticated;

-- The new branch looks assignments up by person.
create index if not exists assignments_person_current_idx on public.assignments(org_id, person_id) where replaced_by_id is null;
