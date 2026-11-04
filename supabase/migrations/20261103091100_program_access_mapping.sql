-- Slice 5 · Data mapping (S1): "Solo Admin es global. Todo lo demás vive dentro
-- de un equipo." Producción and Editor move into the Programa team.
--   * special_roles.role='production'  -> area_roles(responsible) in Programa
--     (the special_roles row stays: compatibility until slices 6-13; the grants
--     are the same package, now derived from the area role).
--   * org-wide package EXACTLY {plan, edit_schedule, read_people, read_content,
--     publish} (approve_member editor preset, with publish since 20261103090200)
--     and no special role -> area_roles(collaborator). Their loose package is
--     replaced by the derived Colabora grants: they LOSE publish.
--   * Planificador and any other package, loose grants, leaders and Consulta are
--     not touched; they are listed in private.legacy_access_unmapped.
-- Existing Responsables of the Programa team also receive the derived package
-- (the trigger from 20261103091000 does it), see DECISIONS.md.
-- Depends on the backup (20261103090900) having been taken first; idempotent.

create table if not exists private.legacy_access_unmapped (
  org_id uuid not null,
  user_id uuid not null,
  reason text not null,
  permissions text[] not null,
  listed_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
revoke all on private.legacy_access_unmapped from public, anon, authenticated;

do $$
declare o uuid; prog uuid; editor_set text[] := array['edit_schedule','plan','publish','read_content','read_people'];
begin
  for o in select id from public.organizations loop
    perform private.ensure_base_teams(o);
    prog := private.area_team(o, 'program');
    if prog is null then continue; end if;

    -- Producción -> Responsable de Programa
    insert into public.area_roles(org_id, user_id, team_id, level)
      select s.org_id, s.user_id, prog, 'responsible' from public.special_roles s
      join public.memberships ms on ms.org_id = s.org_id and ms.user_id = s.user_id and ms.status = 'approved'
      where s.org_id = o and s.role = 'production'
    on conflict (org_id, user_id, team_id) do update set level = 'responsible', updated_at = now()
      where public.area_roles.level <> 'responsible';

    -- Editor (exact package, no special role, not already in Programa above Colabora) -> Colabora
    insert into public.area_roles(org_id, user_id, team_id, level)
      select o, g.subject_user_id, prog, 'collaborator'
      from public.permission_grants g
      join public.memberships ms on ms.org_id = g.org_id and ms.user_id = g.subject_user_id and ms.status = 'approved'
      where g.org_id = o and g.team_id is null and g.permission <> 'read_agenda'
        and not exists(select 1 from public.special_roles s where s.org_id = o and s.user_id = g.subject_user_id)
      group by g.subject_user_id
      having array_agg(g.permission::text order by g.permission::text) = editor_set
    on conflict (org_id, user_id, team_id) do nothing;

    -- Replace the loose Editor package by the derived one (publish is dropped)
    delete from public.permission_grants g
      where g.org_id = o and g.team_id is null and g.source is null
        and g.permission::text = any(editor_set)
        and exists(select 1 from public.area_roles a where a.org_id = o and a.user_id = g.subject_user_id and a.team_id = prog and a.level = 'collaborator')
        and not exists(select 1 from public.special_roles s where s.org_id = o and s.user_id = g.subject_user_id)
        and (select array_agg(x.permission::text order by x.permission::text) from public.permission_grants x
              where x.org_id = o and x.subject_user_id = g.subject_user_id and x.team_id is null and x.permission <> 'read_agenda'
                and x.source is null) = editor_set;
  end loop;
end $$;

-- Derived grants for everyone now in Programa or holding the Producción role
-- (the trigger covers the area_roles writes above; this also repairs missing
-- rows of Producción accounts whose grants had been edited by hand).
do $$
declare r record;
begin
  for r in select org_id, user_id from public.special_roles where role = 'production'
    union select a.org_id, a.user_id from public.area_roles a join public.teams t on t.org_id = a.org_id and t.id = a.team_id where t.area_key = 'program'
  loop
    perform private.sync_org_derived_grants(r.org_id, r.user_id);
  end loop;
end $$;

-- What stays unmapped, and why (rebuilt on every run).
truncate private.legacy_access_unmapped;
insert into private.legacy_access_unmapped(org_id, user_id, reason, permissions)
select g.org_id, g.subject_user_id,
  case
    when array_agg(g.permission::text order by g.permission::text) = array['assign','confirm','edit_roles','manage_contacts','operate_live','plan','publish','read_content','read_people'] then 'planner_package'
    when exists(select 1 from public.area_roles a join public.teams t on t.org_id = a.org_id and t.id = a.team_id
      where a.org_id = g.org_id and a.user_id = g.subject_user_id and t.area_key = 'program' and a.level = 'viewer')
      and array_agg(g.permission::text order by g.permission::text) = array['edit_schedule','plan','publish','read_content','read_people'] then 'editor_with_other_program_level'
    else 'loose_grants' end,
  array_agg(g.permission::text order by g.permission::text)
from public.permission_grants g
where g.team_id is null and g.permission not in ('read_agenda', 'administer')
  and g.source is null
  and not exists(select 1 from public.permission_grants x where x.org_id = g.org_id and x.subject_user_id = g.subject_user_id and x.permission = 'administer' and x.team_id is null)
group by g.org_id, g.subject_user_id;
