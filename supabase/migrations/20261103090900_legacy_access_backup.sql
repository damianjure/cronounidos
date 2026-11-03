-- Slice 5 · Safety copy of the legacy access state, taken BEFORE Producción and
-- Editor move into the Programa team (20261103091100). Idempotent: the copy is
-- taken once; a second run never overwrites it with the migrated state.
-- API roles cannot read these tables (private schema, no grants).
--
-- Revert (manual, per organization, service role):
--   1. restore the grants:
--        delete from public.permission_grants where org_id = :org;
--        insert into public.permission_grants(id, org_id, subject_user_id, team_id, permission, granted_by, source)
--          select id, org_id, subject_user_id, team_id, permission, granted_by, source
--          from private.legacy_access_backup_permission_grants where org_id = :org;
--      (extra columns added later must be listed too; check the table definition)
--   2. restore the area roles: delete rows of public.area_roles that are not in
--      private.legacy_access_backup_area_roles and put the backed-up level back
--      on the ones that changed (Producción -> Responsable de Programa).
--   3. public.special_roles was never modified by the migration.
do $$
begin
  if to_regclass('private.legacy_access_backup_special_roles') is null then
    create table private.legacy_access_backup_special_roles as
      select now() as backed_up_at, * from public.special_roles;
    create table private.legacy_access_backup_permission_grants as
      select now() as backed_up_at, * from public.permission_grants;
    create table private.legacy_access_backup_area_roles as
      select now() as backed_up_at, * from public.area_roles;
    revoke all on private.legacy_access_backup_special_roles,
      private.legacy_access_backup_permission_grants,
      private.legacy_access_backup_area_roles from public, anon, authenticated;
  end if;
end $$;
