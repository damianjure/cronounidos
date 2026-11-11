-- V2 stage 2 · Pastor becomes its own access, combinable with Administración and
-- with any team level. Until now Pastor was the special role «consulta»: one
-- special role per account, so it excluded Administración and Producción.
--
-- * public.pastor_access(org_id, user_id): one row = that account is Pastor in that
--   organization. It carries no permission by itself (read_agenda is already given
--   to every member by save_member_access); it only identifies the Pastor for the
--   requests inbox and for the later stages (hidden preacher, draft reading).
-- * Existing «consulta» rows are copied to pastor_access and removed from
--   special_roles, whose check no longer admits the value.
-- * private.is_pastor and public.pastor_recipients read the new table.
-- * save_member_access gets an optional p_pastor (null = leave as is). The old
--   p_special = 'consulta' keeps working as «make Pastor» so invitation requests
--   (directory_access_requests.special_role) need no change.
-- * public.my_welcome reports special «consulta» for a Pastor without another
--   special role, so the welcome card keeps showing.

create table public.pastor_access (
  org_id uuid not null,
  user_id uuid not null,
  granted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (org_id, user_id),
  foreign key (org_id, user_id) references public.memberships(org_id, user_id) on delete cascade
);
alter table public.pastor_access enable row level security;
revoke all on public.pastor_access from public, anon, authenticated;
grant select on public.pastor_access to authenticated;
create policy read_rows on public.pastor_access for select to authenticated
  using (user_id = (select auth.uid()) or private.can(org_id, 'administer'));

insert into public.pastor_access(org_id, user_id, granted_by)
  select s.org_id, s.user_id, s.granted_by from public.special_roles s where s.role = 'consulta'
  on conflict do nothing;
delete from public.special_roles where role = 'consulta';
alter table public.special_roles drop constraint if exists special_roles_role_check;
alter table public.special_roles add constraint special_roles_role_check check (role in ('production', 'admin'));

create or replace function private.is_pastor(p_org uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.pastor_access s join public.memberships m on m.org_id = s.org_id and m.user_id = s.user_id and m.status = 'approved'
    where s.org_id = p_org and s.user_id = p_user)
$$;

create or replace function public.pastor_recipients(p_org uuid)
returns table(user_id uuid, name text) language plpgsql stable security definer set search_path = '' as $$
begin
  if not (private.can(p_org, 'administer') or private.is_production(p_org) or private.is_pastor(p_org, auth.uid())
      or exists(select 1 from public.area_roles a where a.org_id = p_org and a.user_id = auth.uid() and a.level = 'responsible' and private.is_member(p_org))) then
    raise exception 'Forbidden';
  end if;
  return query select s.user_id, coalesce(private.person_label(p_org, s.user_id), 'Pastor') from public.pastor_access s
    where s.org_id = p_org and s.user_id <> auth.uid() and private.is_pastor(p_org, s.user_id);
end $$;

-- Core: same contract as 20261104100100 plus p_pastor; 'consulta' is no longer a special role.
drop function private.save_member_access_core(uuid, uuid, uuid, text, jsonb, uuid);
create function private.save_member_access_core(p_org uuid, p_user uuid, p_person uuid, p_special text, p_areas jsonb, p_by uuid, p_pastor boolean default null)
returns void language plpgsql security definer set search_path = '' as $$
declare item jsonb; action public.permission_action; seen uuid[] := array[]::uuid[]; t uuid; lvl text; st public.member_status; make_pastor boolean := p_pastor;
begin
 select status into st from public.memberships where org_id = p_org and user_id = p_user for update;
 if st is null then raise exception 'Membership required'; end if;
 if st = 'suspended' then raise exception 'Suspended account'; end if;
 if p_special is not null and p_special not in ('production','consulta','admin') then raise exception 'Invalid special role'; end if;
 -- Legacy vocabulary: 'consulta' means «Pastor» and is not stored as a special role.
 if p_special = 'consulta' then make_pastor := true; end if;
 if p_areas is null or jsonb_typeof(p_areas) <> 'array' then raise exception 'Invalid areas'; end if;
 if p_person is not null and not exists(select 1 from public.people where id = p_person and org_id = p_org) then raise exception 'Invalid person'; end if;
 if p_user = p_by and p_special is distinct from 'admin' and exists(select 1 from public.special_roles where org_id = p_org and user_id = p_user and role = 'admin') then raise exception 'Cannot remove own admin role'; end if;
 for item in select * from jsonb_array_elements(p_areas) loop
  t := (item->>'team')::uuid; lvl := item->>'level';
  if lvl is null or lvl not in ('responsible','collaborator') then raise exception 'Invalid level'; end if;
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
 if p_special in ('production', 'admin') then
  insert into public.special_roles(org_id, user_id, role, granted_by) values(p_org, p_user, p_special, p_by);
 end if;
 if make_pastor is true then
  insert into public.pastor_access(org_id, user_id, granted_by) values(p_org, p_user, p_by) on conflict do nothing;
 elsif make_pastor is false then
  delete from public.pastor_access where org_id = p_org and user_id = p_user;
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
revoke all on function private.save_member_access_core(uuid, uuid, uuid, text, jsonb, uuid, boolean) from public, anon, authenticated;

drop function public.save_member_access(uuid, uuid, uuid, text, jsonb);
create function public.save_member_access(p_org uuid, p_user uuid, p_person uuid, p_special text, p_areas jsonb, p_pastor boolean default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
 if not private.can(p_org, 'administer') then raise exception 'Forbidden'; end if;
 perform private.save_member_access_core(p_org, p_user, p_person, p_special, p_areas, auth.uid(), p_pastor);
end $$;
revoke all on function public.save_member_access(uuid, uuid, uuid, text, jsonb, boolean) from public, anon;
grant execute on function public.save_member_access(uuid, uuid, uuid, text, jsonb, boolean) to authenticated;

do $$
declare def text; patched text;
begin
  def := pg_get_functiondef('public.my_welcome()'::regprocedure);
  patched := replace(def,
    $a$'special', (select s.role from public.special_roles s where s.org_id = org and s.user_id = auth.uid()),$a$,
    $b$'special', coalesce((select s.role from public.special_roles s where s.org_id = org and s.user_id = auth.uid()),
      case when private.is_pastor(org, auth.uid()) then 'consulta' end),$b$);
  if patched = def then raise exception 'pastor_combinable: my_welcome no contiene la expresión esperada'; end if;
  execute patched;
end $$;
