-- Slice 5 · Producción predicates answer for the Responsable de Programa (S1, S5).
-- private.is_production / private.user_is_production keep answering true for the
-- special roles production and admin (rows still exist) and now also for the
-- Responsable de Programa (area_roles). private.meeting_audience gets the same
-- addition. hand_over_live_control, participants_groups, minimal_requests and
-- the rest call these functions and need no change.

create or replace function private.is_production(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_member(p_org) and (
    private.can(p_org, 'administer')
    or exists (select 1 from public.special_roles s
      where s.org_id = p_org and s.user_id = auth.uid() and s.role in ('production', 'admin'))
    or private.user_is_program_responsible(p_org, auth.uid()))
$$;

create or replace function private.user_is_production(p_org uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.memberships ms where ms.org_id = p_org and ms.user_id = p_user and ms.status = 'approved')
    and (exists(select 1 from public.special_roles s where s.org_id = p_org and s.user_id = p_user and s.role in ('production', 'admin'))
      or exists(select 1 from public.permission_grants g where g.org_id = p_org and g.subject_user_id = p_user and g.permission = 'administer' and g.team_id is null)
      or private.user_is_program_responsible(p_org, p_user))
    and exists(select 1 from public.permission_grants g where g.org_id = p_org and g.subject_user_id = p_user and g.team_id is null and g.permission in ('operate_live', 'administer'))
$$;

do $$
declare definition text; old_text text;
begin
  definition = pg_catalog.pg_get_functiondef('private.meeting_audience(uuid)'::regprocedure);
  old_text = 'select s.user_id from public.special_roles s, m where s.org_id = m.org_id and s.role in (''production'',''admin'')';
  if position(old_text in definition) = 0 then raise exception 'Expected production branch not found in meeting_audience'; end if;
  execute replace(definition, old_text, old_text || E'\n    union select a.user_id from public.area_roles a join public.teams t on t.org_id = a.org_id and t.id = a.team_id, m where a.org_id = m.org_id and a.level = ''responsible'' and t.area_key = ''program''');
end $$;
