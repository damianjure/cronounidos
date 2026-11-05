-- Responsable de área (owner decisions of 04/11/2026, UX audit):
--   * edits the content of the blocks of their own team, even though the roles
--     by team never grant them the `plan` permission (it is team scoped and only
--     Programa has it);
--   * can share a meeting (the published program);
--   * sees the coverage of their own team: the positions matrix is filtered to
--     the teams they lead (the people matrix and participants stay with Producción).
-- Plus three read-only predicates so each screen can hide what the person cannot
-- use. Colabora / Solo ve / Consulta get none of this.

-- ---- helpers ----
create function private.led_teams(p_org uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select a.team_id from public.area_roles a
  join public.teams t on t.id = a.team_id and t.active
  where private.is_member(p_org) and a.org_id = p_org and a.user_id = auth.uid()
    and a.level = 'responsible'
$$;
revoke all on function private.led_teams(uuid) from public, anon, authenticated;

create function private.can_edit_team_content(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.can(p_org, 'plan', p_team) or private.area_level(p_org, p_team) = 'responsible', false)
$$;
revoke all on function private.can_edit_team_content(uuid, uuid) from public, anon, authenticated;

-- ---- predicates for the screens ----
create function public.can_share_program(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_member(p_org)
    and (public.can_edit_meetings(p_org) or exists(select 1 from private.led_teams(p_org)))
$$;
create function public.can_view_coverage(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_member(p_org)
    and (private.is_production(p_org) or private.can(p_org, 'plan') or exists(select 1 from private.led_teams(p_org)))
$$;
-- Personas is for whoever may read people: org-wide or for some team.
create function public.can_view_people(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_member(p_org)
    and (private.can(p_org, 'read_people') or exists(
      select 1 from public.permission_grants g
      where g.org_id = p_org and g.subject_user_id = auth.uid() and g.permission = 'read_people'))
$$;
revoke all on function public.can_share_program(uuid), public.can_view_coverage(uuid), public.can_view_people(uuid) from public, anon;
grant execute on function public.can_share_program(uuid), public.can_view_coverage(uuid), public.can_view_people(uuid) to authenticated;

-- ---- team content: the team-scoped `plan` check also accepts the Responsable ----
-- Patched on the live definition so any later redefinition is kept. Every
-- function must change, otherwise the migration fails instead of passing silently.
do $$
declare fn regprocedure; def text; patched text;
begin
  foreach fn in array array[
    'public.team_note_editor_teams(uuid)'::regprocedure,
    'public.get_team_block_notes(uuid,uuid)'::regprocedure,
    'public.save_team_block_notes(uuid,uuid,uuid,integer,text)'::regprocedure,
    'public.save_team_block_fields(uuid,uuid,uuid,integer,jsonb)'::regprocedure,
    'public.add_team_block_url(uuid,uuid,uuid,integer,text,text)'::regprocedure,
    'public.remove_team_block_resource(uuid,uuid,uuid,integer,uuid)'::regprocedure,
    'private.team_responsibles_allowed(uuid,uuid)'::regprocedure
  ] loop
    def := pg_get_functiondef(fn);
    patched := regexp_replace(def, 'private\.can\((\w+(?:\.\w+)?),\s*''plan'',\s*(\w+(?:\.\w+)?)\)', 'private.can_edit_team_content(\1, \2)', 'g');
    if patched = def then raise exception 'responsable_area_permissions: nothing to patch in %', fn; end if;
    execute patched;
  end loop;
end $$;

-- ---- coverage: the Responsable reads the teams they lead ----
do $$
declare def text; patched text;
begin
  -- coverage_matrix: gate and rows.
  def := pg_get_functiondef('public.coverage_matrix(uuid,date,date)'::regprocedure);
  patched := replace(def,
    'if not (private.is_production(p_org) or private.can(p_org,''plan'')) then',
    'if not (private.is_production(p_org) or private.can(p_org,''plan'') or exists(select 1 from private.led_teams(p_org))) then');
  if patched = def then raise exception 'responsable_area_permissions: coverage_matrix gate not found'; end if;
  def := patched;
  patched := replace(def,
    'where m.org_id=p_org and m.status',
    'where m.org_id=p_org and (private.is_production(p_org) or private.can(p_org,''plan'') or p.team_id in (select private.led_teams(p_org))) and m.status');
  if patched = def then raise exception 'responsable_area_permissions: coverage_matrix rows not found'; end if;
  execute patched;

  -- calendar_overview: the Responsable sees the published meetings (needed to
  -- pick the meeting in the coverage screens); everyone else keeps their own.
  def := pg_get_functiondef('public.calendar_overview(uuid,date,date)'::regprocedure);
  patched := replace(def,
    '(m.published_revision_id is not null and private.in_meeting(m.id))',
    '(m.published_revision_id is not null and (private.in_meeting(m.id) or exists(select 1 from private.led_teams(p_org))))');
  if patched = def then raise exception 'responsable_area_permissions: calendar_overview filter not found'; end if;
  execute patched;
end $$;
