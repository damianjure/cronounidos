-- Reconciles roles-programa with «invitation = pre-approval» (20261104100000),
-- which rewrote the approval functions on the old role model after our changes:
--  * private.approve_member_core lost `publish` in the planner and editor presets
--    (20261103090200). Restored here.
--  * private.approve_directory_request applied the old presets (approve_member_core)
--    to every request. It follows the new model again: new requests carry
--    special_role + area_levels and go through save_member_access; old pending
--    rows map conservatively (admin, member, leader) and editor/planner stay blocked.
--  * the invitation path has no administrator session (auth.uid() is the invited
--    person), so save_member_access gets a core without the «caller is Admin» guard,
--    like link_member_person_core / approve_member_core. p_by is the administrator
--    the grants are attributed to. Derived rows written by
--    private.sync_org_derived_grants still stamp auth.uid() as granted_by.
--  * claim_my_invitation never approves automatically an invitation whose
--    special role is admin, nor a blocked old editor/planner request.
-- Re-runnable: every step is create-or-replace or guarded.

create or replace function private.save_member_access_core(p_org uuid, p_user uuid, p_person uuid, p_special text, p_areas jsonb, p_by uuid)
returns void language plpgsql security definer set search_path='' as $$
declare item jsonb; action public.permission_action; seen uuid[] := array[]::uuid[]; t uuid; lvl text; st public.member_status;
begin
 select status into st from public.memberships where org_id = p_org and user_id = p_user for update;
 if st is null then raise exception 'Membership required'; end if;
 if st = 'suspended' then raise exception 'Suspended account'; end if;
 if p_special is not null and p_special not in ('production','consulta','admin') then raise exception 'Invalid special role'; end if;
 if p_areas is null or jsonb_typeof(p_areas) <> 'array' then raise exception 'Invalid areas'; end if;
 if p_person is not null and not exists(select 1 from public.people where id = p_person and org_id = p_org) then raise exception 'Invalid person'; end if;
 if p_user = p_by and p_special is distinct from 'admin' and exists(select 1 from public.special_roles where org_id = p_org and user_id = p_user and role = 'admin') then raise exception 'Cannot remove own admin role'; end if;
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
 insert into public.permission_grants(org_id, subject_user_id, permission, granted_by) values(p_org, p_user, 'read_agenda', p_by) on conflict do nothing;
 delete from public.area_roles where org_id = p_org and user_id = p_user;
 delete from public.special_roles where org_id = p_org and user_id = p_user;
 for item in select * from jsonb_array_elements(p_areas) loop
  insert into public.area_roles(org_id, user_id, team_id, level, granted_by) values(p_org, p_user, (item->>'team')::uuid, item->>'level', p_by);
 end loop;
 if p_special is not null then
  insert into public.special_roles(org_id, user_id, role, granted_by) values(p_org, p_user, p_special, p_by);
 end if;
 -- Resync derived grants only; rows with source null stay as they are.
 delete from public.permission_grants where org_id = p_org and subject_user_id = p_user and source = 'area_role';
 perform private.sync_org_derived_grants(p_org, p_user);
 for item in select * from jsonb_array_elements(p_areas) where value->>'level' = 'responsible' loop
  foreach action in array array['assign','edit_roles','confirm','read_people','read_content']::public.permission_action[] loop
   insert into public.permission_grants(org_id, subject_user_id, team_id, permission, granted_by, source) values(p_org, p_user, (item->>'team')::uuid, action, p_by, 'area_role') on conflict do nothing;
  end loop;
 end loop;
end $$;
revoke all on function private.save_member_access_core(uuid, uuid, uuid, text, jsonb, uuid) from public, anon, authenticated;

create or replace function public.save_member_access(p_org uuid, p_user uuid, p_person uuid, p_special text, p_areas jsonb)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not private.can(p_org, 'administer') then raise exception 'Forbidden'; end if;
 perform private.save_member_access_core(p_org, p_user, p_person, p_special, p_areas, auth.uid());
end $$;
revoke all on function public.save_member_access(uuid, uuid, uuid, text, jsonb) from public, anon;
grant execute on function public.save_member_access(uuid, uuid, uuid, text, jsonb) to authenticated;

-- publish back in the old presets (same patch as 20261103090200, on the core).
do $$
declare definition text; old_text text;
begin
  definition = pg_catalog.pg_get_functiondef('private.approve_member_core(uuid,uuid,text,uuid,uuid)'::regprocedure);
  if position('''publish''' in definition) = 0 then
    old_text = '''read_content'',''operate_live'',''manage_contacts'']::public.permission_action[]';
    if position(old_text in definition) = 0 then raise exception 'Expected planner preset not found in approve_member_core'; end if;
    definition = replace(definition, old_text, '''read_content'',''operate_live'',''manage_contacts'',''publish'']::public.permission_action[]');
    old_text = '''plan'',''edit_schedule'',''read_people'',''read_content'']::public.permission_action[]';
    if position(old_text in definition) = 0 then raise exception 'Expected editor preset not found in approve_member_core'; end if;
    execute replace(definition, old_text, '''plan'',''edit_schedule'',''read_people'',''read_content'',''publish'']::public.permission_action[]');
  end if;
end $$;

-- One approval for the manual button and the automatic path (p_via, p_by).
create or replace function private.approve_directory_request(p_org uuid, p_request uuid, p_via text, p_by uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.directory_access_requests; existing public.profiles; special text; areas jsonb;
begin
  select * into r from public.directory_access_requests where org_id = p_org and id = p_request for update;
  if r.status = 'approved' then return; end if;
  if r.status <> 'pending' or r.user_id is null then raise exception 'Invitation is not pending'; end if;
  if r.requested_role is null then special = r.special_role; areas = r.area_levels;
  elsif r.requested_role = 'admin' then special = 'admin'; areas = '[]'::jsonb;
  elsif r.requested_role = 'member' then special = null; areas = '[]'::jsonb;
  elsif r.requested_role = 'leader' and r.team_id is not null then
    special = null; areas = jsonb_build_array(jsonb_build_object('team', r.team_id, 'level', 'responsible'));
  else raise exception 'Legacy request: choose the new access';
  end if;
  select * into existing from public.profiles where user_id = r.user_id for update;
  if existing.person_id is not null and (existing.person_id <> r.person_id or existing.org_id <> p_org) then raise exception 'Identity already linked'; end if;
  -- An account that already has a special role or area levels is not overwritten.
  if exists(select 1 from public.area_roles where org_id = p_org and user_id = r.user_id)
     or exists(select 1 from public.special_roles where org_id = p_org and user_id = r.user_id) then raise exception 'Access already defined'; end if;
  perform private.link_member_person_core(p_org, r.user_id, r.person_id);
  perform private.save_member_access_core(p_org, r.user_id, r.person_id, special, areas, p_by);
  update public.directory_access_requests set status = 'approved', approved_via = p_via, approved_at = now() where id = r.id;
end $$;
revoke all on function private.approve_directory_request(uuid, uuid, text, uuid) from public, anon, authenticated;

-- Never approve automatically: an admin invitation (old or new shape) or an old
-- editor/planner request that an administrator must redo.
do $$
declare definition text;
  old_text text := 'if r.requested_role = ''admin'' then return jsonb_build_object(''approved'', false, ''reason'', ''needs_admin''); end if;';
  new_text text := 'if r.requested_role in (''admin'', ''editor'', ''planner'') or r.special_role = ''admin'' then return jsonb_build_object(''approved'', false, ''reason'', ''needs_admin''); end if;';
begin
  definition = pg_catalog.pg_get_functiondef('public.claim_my_invitation()'::regprocedure);
  if position('r.special_role' in definition) = 0 then
    if position(old_text in definition) = 0 then raise exception 'Expected admin guard not found in claim_my_invitation'; end if;
    execute replace(definition, old_text, new_text);
  end if;
end $$;
