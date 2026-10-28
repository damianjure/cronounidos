-- U1 · Area roles per person and special role. Additive: private.can and the
-- existing grants are untouched. Roles are written only by save_member_access
-- (Admin), which mirrors them into permission_grants rows tagged
-- source='area_role', so manual/legacy grants are never removed by a sync.
alter table public.permission_grants add column source text check (source is null or source = 'area_role');

create table public.area_roles (
 org_id uuid not null references public.organizations(id),
 user_id uuid not null,
 team_id uuid not null,
 level text not null check (level in ('responsible','collaborator','viewer')),
 granted_by uuid references auth.users(id),
 updated_at timestamptz not null default now(),
 primary key (org_id, user_id, team_id),
 foreign key (org_id, user_id) references public.memberships(org_id, user_id) on delete cascade,
 foreign key (org_id, team_id) references public.teams(org_id, id)
);
create table public.special_roles (
 org_id uuid not null references public.organizations(id),
 user_id uuid not null,
 role text not null check (role in ('production','consulta','admin')),
 granted_by uuid references auth.users(id),
 updated_at timestamptz not null default now(),
 primary key (org_id, user_id),
 foreign key (org_id, user_id) references public.memberships(org_id, user_id) on delete cascade
);
alter table public.area_roles enable row level security;
alter table public.special_roles enable row level security;
revoke all on public.area_roles, public.special_roles from anon, authenticated;
grant select on public.area_roles, public.special_roles to authenticated;
create policy read_rows on public.area_roles for select to authenticated using (user_id = auth.uid() or private.can(org_id, 'administer'));
create policy read_rows on public.special_roles for select to authenticated using (user_id = auth.uid() or private.can(org_id, 'administer'));
create index area_roles_team_idx on public.area_roles(org_id, team_id);

-- Role → grant mapping (documented in docs/DATABASE.md):
--   Admin        administer (org-wide; implies every action)
--   Producción   plan, assign, edit_roles, confirm, read_people, read_content, operate_live (org-wide; no manage_contacts)
--   Consulta     nothing beyond the base read_agenda
--   Responsable  assign, edit_roles, confirm, read_people, read_content scoped to the area
--   Colabora / Solo ve  nothing: area membership never opens meetings (A27)
create function public.save_member_access(p_org uuid, p_user uuid, p_person uuid, p_special text, p_areas jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare item jsonb; actions public.permission_action[]; action public.permission_action; seen uuid[] := array[]::uuid[]; t uuid; lvl text; st public.member_status;
begin
 if not private.can(p_org, 'administer') then raise exception 'Forbidden'; end if;
 -- Row lock serializes concurrent saves for the same account.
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
 actions := case p_special
  when 'admin' then array['administer']::public.permission_action[]
  when 'production' then array['plan','assign','edit_roles','confirm','read_people','read_content','operate_live']::public.permission_action[]
  else array[]::public.permission_action[] end;
 foreach action in array actions loop
  insert into public.permission_grants(org_id, subject_user_id, team_id, permission, granted_by, source) values(p_org, p_user, null, action, auth.uid(), 'area_role') on conflict do nothing;
 end loop;
 for item in select * from jsonb_array_elements(p_areas) where value->>'level' = 'responsible' loop
  foreach action in array array['assign','edit_roles','confirm','read_people','read_content']::public.permission_action[] loop
   insert into public.permission_grants(org_id, subject_user_id, team_id, permission, granted_by, source) values(p_org, p_user, (item->>'team')::uuid, action, auth.uid(), 'area_role') on conflict do nothing;
  end loop;
 end loop;
end $$;
revoke all on function public.save_member_access(uuid, uuid, uuid, text, jsonb) from public, anon;
grant execute on function public.save_member_access(uuid, uuid, uuid, text, jsonb) to authenticated;
