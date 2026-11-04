-- Slice 5 · Org-wide grants derived from the Programa area role (S1, S5).
-- Responsable de Programa keeps EXACTLY the Producción package (plan, assign,
-- edit_roles, confirm, read_people, read_content, operate_live, publish);
-- Colabora de Programa gets plan, edit_schedule, read_people, read_content.
-- Colabora does NOT get publish: until the per-area switches (slice 6) and
-- "Enviar a revisión" (slice 12) exist, publishing stays with the Responsable
-- (open decision L9, documented in DECISIONS.md). The grants carry
-- source='area_role', so a level change or removal retires them.
-- private.can ignores team-scoped grants when called without a team, which is
-- why these are organization-wide rows.

create or replace function private.program_package(p_level text) returns public.permission_action[]
language sql immutable set search_path = '' as $$
  select case p_level
    when 'responsible' then array['plan','assign','edit_roles','confirm','read_people','read_content','operate_live','publish']::public.permission_action[]
    when 'collaborator' then array['plan','edit_schedule','read_people','read_content']::public.permission_action[]
    else array[]::public.permission_action[] end
$$;
revoke all on function private.program_package(text) from public, anon, authenticated;

-- Single owner of the org-wide derived grants of an account: special role admin
-- and production plus the Programa area level. Loose grants (source null) are
-- never touched.
create or replace function private.sync_org_derived_grants(p_org uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare wanted public.permission_action[] := array[]::public.permission_action[]; lvl text; sp text;
begin
  if not exists(select 1 from public.memberships where org_id = p_org and user_id = p_user) then return; end if;
  select role into sp from public.special_roles where org_id = p_org and user_id = p_user;
  if sp = 'admin' then wanted := wanted || array['administer']::public.permission_action[]; end if;
  if sp = 'production' then wanted := wanted || private.program_package('responsible'); end if;
  select a.level into lvl from public.area_roles a join public.teams t on t.org_id = a.org_id and t.id = a.team_id
    where a.org_id = p_org and a.user_id = p_user and t.area_key = 'program'
    order by (a.level = 'responsible') desc, (a.level = 'collaborator') desc limit 1;
  wanted := wanted || private.program_package(lvl);
  delete from public.permission_grants
    where org_id = p_org and subject_user_id = p_user and team_id is null and source = 'area_role' and not (permission = any(wanted));
  insert into public.permission_grants(org_id, subject_user_id, team_id, permission, granted_by, source)
    select p_org, p_user, null, w, auth.uid(), 'area_role' from unnest(wanted) w
    on conflict do nothing;
end $$;
revoke all on function private.sync_org_derived_grants(uuid, uuid) from public, anon, authenticated;

-- Every path that edits area_roles (save_member_access, save_area_member,
-- remove_area_member, direct SQL) keeps the derived grants in step.
create or replace function private.area_roles_sync_grants() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then perform private.sync_org_derived_grants(old.org_id, old.user_id); end if;
  if tg_op in ('INSERT', 'UPDATE') then perform private.sync_org_derived_grants(new.org_id, new.user_id); end if;
  return null;
end $$;
revoke all on function private.area_roles_sync_grants() from public, anon, authenticated;
drop trigger if exists area_roles_sync_grants on public.area_roles;
create trigger area_roles_sync_grants after insert or update or delete on public.area_roles
  for each row execute function private.area_roles_sync_grants();

-- save_member_access: same contract as 20261028091000 (+ publish, 20261103090200);
-- the org-wide derived block now lives in private.sync_org_derived_grants.
create or replace function public.save_member_access(p_org uuid, p_user uuid, p_person uuid, p_special text, p_areas jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare item jsonb; action public.permission_action; seen uuid[] := array[]::uuid[]; t uuid; lvl text; st public.member_status;
begin
 if not private.can(p_org, 'administer') then raise exception 'Forbidden'; end if;
 select status into st from public.memberships where org_id = p_org and user_id = p_user for update;
 if st is null then raise exception 'Membership required'; end if;
 if st = 'suspended' then raise exception 'Suspended account'; end if;
 if p_special is not null and p_special not in ('production','consulta','admin') then raise exception 'Invalid special role'; end if;
 if p_areas is null or jsonb_typeof(p_areas) <> 'array' then raise exception 'Invalid areas'; end if;
 if p_person is not null and not exists(select 1 from public.people where id = p_person and org_id = p_org) then raise exception 'Invalid person'; end if;
 if p_user = auth.uid() and p_special is distinct from 'admin' and exists(select 1 from public.special_roles where org_id = p_org and user_id = p_user and role = 'admin') then raise exception 'Cannot remove own admin role'; end if;
 for item in select * from jsonb_array_elements(p_areas) loop
  t := (item->>'team')::uuid; lvl := item->>'level';
  if lvl is null or lvl not in ('responsible','collaborator','viewer') then raise exception 'Invalid level'; end if;
  if not exists(select 1 from public.teams where id = t and org_id = p_org) then raise exception 'Invalid team'; end if;
  if t = any(seen) then raise exception 'Duplicate area'; end if;
  seen := seen || t;
 end loop;
 if p_person is not null then
  if exists(select 1 from public.profiles where user_id = p_user and person_id is not null and person_id <> p_person and org_id <> p_org) then raise exception 'Identity already linked in another organization'; end if;
  update public.profiles set org_id = p_org, person_id = p_person where user_id = p_user;
 end if;
 if st = 'pending' then
  update public.memberships set status = 'approved' where org_id = p_org and user_id = p_user;
  update public.profiles set approved_at = coalesce(approved_at, now()) where user_id = p_user;
 end if;
 insert into public.permission_grants(org_id, subject_user_id, permission, granted_by) values(p_org, p_user, 'read_agenda', auth.uid()) on conflict do nothing;
 delete from public.area_roles where org_id = p_org and user_id = p_user;
 delete from public.special_roles where org_id = p_org and user_id = p_user;
 for item in select * from jsonb_array_elements(p_areas) loop
  insert into public.area_roles(org_id, user_id, team_id, level, granted_by) values(p_org, p_user, (item->>'team')::uuid, item->>'level', auth.uid());
 end loop;
 if p_special is not null then
  insert into public.special_roles(org_id, user_id, role, granted_by) values(p_org, p_user, p_special, auth.uid());
 end if;
 -- Resync derived grants only; rows with source null stay as they are.
 delete from public.permission_grants where org_id = p_org and subject_user_id = p_user and source = 'area_role';
 perform private.sync_org_derived_grants(p_org, p_user);
 for item in select * from jsonb_array_elements(p_areas) where value->>'level' = 'responsible' loop
  foreach action in array array['assign','edit_roles','confirm','read_people','read_content']::public.permission_action[] loop
   insert into public.permission_grants(org_id, subject_user_id, team_id, permission, granted_by, source) values(p_org, p_user, (item->>'team')::uuid, action, auth.uid(), 'area_role') on conflict do nothing;
  end loop;
 end loop;
end $$;
revoke all on function public.save_member_access(uuid, uuid, uuid, text, jsonb) from public, anon;
grant execute on function public.save_member_access(uuid, uuid, uuid, text, jsonb) to authenticated;
