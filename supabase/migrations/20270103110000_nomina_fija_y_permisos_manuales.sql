-- Follow-up of 20270103100000, from its RLS review (10/12/2026).
--
-- * A team list row is who is in which team. An API caller who could edit the
--   list could UPDATE person_id/team_id/org_id directly and move people without
--   the rules of add_team_members / remove_team_member. The existing audit
--   trigger now keeps those columns too, with the same «force the stored value»
--   approach. System context (auth.uid() is null) is not affected.
-- * A manual team «assign» grant (source is null, never created by a faculty or
--   an area level) keeps editing that team list, as it did before the split.
--
-- Reversion: re-create private.keep_team_membership_audit from
-- 20261103090500_team_membership_audit_lock.sql and private.can_edit_team_list
-- from 20270103100000_facultad_manejar_integrantes.sql.

create or replace function private.keep_team_membership_audit() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null then
    new.org_id := old.org_id;
    new.team_id := old.team_id;
    new.person_id := old.person_id;
    new.added_by := old.added_by;
    new.added_at := old.added_at;
  end if;
  return new;
end $$;

create or replace function private.can_edit_team_list(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    private.can(p_org, 'assign')
    or private.can_manage_area(p_org, p_team)
    or (private.area_level(p_org, p_team) = 'collaborator'
        and exists(select 1 from public.member_faculties f
                    where f.org_id = p_org and f.team_id = p_team and f.user_id = auth.uid() and f.faculty = 'manage_members'))
    or (private.can(p_org, 'assign', p_team)
        and exists(select 1 from public.permission_grants g
                    where g.org_id = p_org and g.team_id = p_team and g.subject_user_id = auth.uid()
                      and g.permission = 'assign' and g.source is null)),
    false)
$$;
