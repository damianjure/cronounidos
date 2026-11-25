-- Reordenar 0.3. PREPARATION ONLY: remote application needs separate owner OK.
-- No promotion or compatibility grants: even a Programa Responsable may have
-- special-role-dependent access. Without a proof of strict equivalence, abort.
-- One DO statement keeps the guard and DDL atomic even outside a transaction.
do $$
begin
  -- Prevent a concurrent access save from introducing production after the guard.
  lock table public.special_roles in access exclusive mode;
  if exists (select 1 from public.special_roles where role = 'production') then
    raise exception 'Production cleanup aborted: access equivalence is not proven.';
  end if;

  -- The guard proves there are no production rows to delete. Do not rederive
  -- permission_grants or modify memberships, people, Pastor or team roles.
  alter table public.special_roles drop constraint special_roles_role_check;
  alter table public.special_roles add constraint special_roles_role_check
    check (role = 'admin');

  -- Explicit list, no CASCADE: unknown dependencies must stop the migration.
  drop table if exists private.legacy_access_backup_special_roles;
  drop table if exists private.legacy_access_backup_permission_grants;
  drop table if exists private.legacy_access_backup_area_roles;
  drop table if exists private.legacy_access_unmapped;
end $$;
