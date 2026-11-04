-- T9 · Access requests in the new model (S1, S3, S11).
-- A request now carries an optional global special role (admin | consulta) and a
-- list of per-team levels [{team, level}] with level responsible | collaborator |
-- viewer, the exact shape save_member_access(org, user, person, special, areas)
-- takes. requested_role stays (nullable) only for rows created before this
-- migration; new rows leave it null.
--
-- Old pending rows (requested_role set) are mapped conservatively at approval,
-- never through the approve_member presets:
--   admin  -> special role admin            member -> no extra access
--   leader -> Responsable of the row's team editor / planner -> BLOCKED
-- Blocked rows stay pending; the Admin redoes the access with the new model.
-- approve_member itself is untouched (still used for existing accounts).

create or replace function private.valid_area_levels(v jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare e jsonb; seen text[] := array[]::text[];
begin
 if jsonb_typeof(v) is distinct from 'array' or jsonb_array_length(v) > 50 then return false; end if;
 for e in select value from jsonb_array_elements(v) loop
  if jsonb_typeof(e) <> 'object'
     or jsonb_typeof(e->'team') is distinct from 'string'
     or lower(e->>'team') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or e->>'level' is null or e->>'level' not in ('responsible','collaborator','viewer')
     or lower(e->>'team') = any(seen) then return false; end if;
  seen := seen || lower(e->>'team');
 end loop;
 return true;
end $$;
revoke all on function private.valid_area_levels(jsonb) from public, anon;
grant execute on function private.valid_area_levels(jsonb) to authenticated;

alter table public.directory_access_requests
  alter column requested_role drop not null,
  add column if not exists special_role text check (special_role is null or special_role in ('admin','consulta')),
  add column if not exists area_levels jsonb not null default '[]'::jsonb check (private.valid_area_levels(area_levels));
alter table public.directory_access_requests drop constraint if exists access_request_model;
alter table public.directory_access_requests
  add constraint access_request_model check (requested_role is null or (special_role is null and area_levels = '[]'::jsonb));

-- create_directory_person: the access object is {email, special, levels:[{teamId, level}]}.
-- The legacy {role, teamId} shape is refused. Every level team must be a team of the
-- person being created. Requesting access still needs administer (S3: only Admin).
do $$
declare definition text;
  decl text := 'declare receipt public.directory_create_receipts; fresh boolean=false; person uuid;';
  old_block text := E'   if access_data->>''role''=''leader'' and not exists(select 1 from public.team_memberships where org_id=p_org and person_id=person and team_id=(access_data->>''teamId'')::uuid) then raise exception ''Leader team required'';end if;\n   insert into public.directory_access_requests(org_id,person_id,email,requested_role,team_id,created_by)\n   values(p_org,person,nullif(btrim(access_data->>''email''),''''),access_data->>''role'',case when access_data->>''role''=''leader'' then (access_data->>''teamId'')::uuid else null end,auth.uid());\n';
  new_block text := E'   if access_data ? ''role'' or access_data ? ''teamId'' then raise exception ''Legacy access profile no longer accepted'';end if;\n   special_req=access_data->>''special'';\n   if special_req is not null and special_req not in (''admin'',''consulta'') then raise exception ''Invalid special role'';end if;\n   levels_req=coalesce(access_data->''levels'',''[]''::jsonb);\n   if jsonb_typeof(levels_req)<>''array'' or jsonb_array_length(levels_req)>50 then raise exception ''Invalid levels'';end if;\n   for selection in select value from jsonb_array_elements(levels_req) loop\n     if jsonb_typeof(selection)<>''object'' or selection->>''level'' is null or selection->>''level'' not in (''responsible'',''collaborator'',''viewer'') then raise exception ''Invalid level'';end if;\n     selected_team=(selection->>''teamId'')::uuid;\n     if selected_team=any(seen_teams) then raise exception ''Duplicate area'';end if;\n     if not exists(select 1 from public.team_memberships where org_id=p_org and person_id=person and team_id=selected_team) then raise exception ''Level team must be a person team'';end if;\n     seen_teams=seen_teams||selected_team;\n     built_levels=built_levels||jsonb_build_object(''team'',selected_team,''level'',selection->>''level'');\n   end loop;\n   insert into public.directory_access_requests(org_id,person_id,email,special_role,area_levels,created_by)\n   values(p_org,person,nullif(btrim(access_data->>''email''),''''),special_req,built_levels,auth.uid());\n';
begin
  definition = pg_catalog.pg_get_functiondef('public.create_directory_person(uuid,uuid,jsonb)'::regprocedure);
  if position('Legacy access profile' in definition) > 0 then return; end if;
  if position(decl in definition) = 0 then raise exception 'Expected declare block not found in create_directory_person'; end if;
  if position(old_block in definition) = 0 then raise exception 'Expected access insert not found in create_directory_person'; end if;
  definition = replace(definition, decl, decl || ' special_req text; levels_req jsonb; built_levels jsonb=''[]''::jsonb; seen_teams uuid[]=array[]::uuid[];');
  execute replace(definition, old_block, new_block);
end $$;

-- approve_directory_access: new rows go through save_member_access (Admin only,
-- same guards as the access editor); legacy rows follow the policy above.
-- An account that already has a special role or area levels is not overwritten.
create or replace function private.approve_directory_access(p_org uuid,p_request uuid)
returns void language plpgsql security definer set search_path='' as $$
declare r public.directory_access_requests; existing public.profiles; special text; areas jsonb;
begin
 if not private.can(p_org,'administer') then raise exception 'Forbidden';end if;
 select * into r from public.directory_access_requests where org_id=p_org and id=p_request for update;
 if r.status='approved' then return;end if;
 if r.status<>'pending' or r.user_id is null then raise exception 'Invitation is not pending';end if;
 if r.requested_role is null then special=r.special_role; areas=r.area_levels;
 elsif r.requested_role='admin' then special='admin'; areas='[]'::jsonb;
 elsif r.requested_role='member' then special=null; areas='[]'::jsonb;
 elsif r.requested_role='leader' and r.team_id is not null then
   special=null; areas=jsonb_build_array(jsonb_build_object('team',r.team_id,'level','responsible'));
 else raise exception 'Legacy request: choose the new access';
 end if;
 select * into existing from public.profiles where user_id=r.user_id for update;
 if existing.person_id is not null and (existing.person_id<>r.person_id or existing.org_id<>p_org) then raise exception 'Identity already linked';end if;
 if exists(select 1 from public.area_roles where org_id=p_org and user_id=r.user_id)
    or exists(select 1 from public.special_roles where org_id=p_org and user_id=r.user_id) then raise exception 'Access already defined';end if;
 -- Link and approve only at this explicit administrative confirmation, not by email.
 perform public.link_member_person(p_org,r.user_id,r.person_id);
 perform public.save_member_access(p_org,r.user_id,r.person_id,special,areas);
 update public.directory_access_requests set status='approved' where id=r.id;
end $$;
