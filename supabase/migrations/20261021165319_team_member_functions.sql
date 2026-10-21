-- Habitual team functions are independent from Auth grants and meeting positions.
alter table public.team_memberships
  add constraint team_memberships_org_team_person_key unique(org_id,team_id,person_id);
create table public.team_member_roles (
  org_id uuid not null,
  team_id uuid not null,
  person_id uuid not null,
  role_id uuid not null,
  primary key(org_id,team_id,person_id,role_id),
  foreign key(org_id,team_id,person_id)
    references public.team_memberships(org_id,team_id,person_id) on delete cascade,
  foreign key(org_id,role_id) references public.roles(org_id,id) on delete cascade
);
create index team_member_roles_role_idx on public.team_member_roles(org_id,role_id);
create index team_member_roles_person_idx on public.team_member_roles(org_id,person_id);
alter table public.team_member_roles enable row level security;
revoke all on public.team_member_roles from public,anon,authenticated;
grant select,insert,update,delete on public.team_member_roles to authenticated;
create policy team_functions_read on public.team_member_roles for select to authenticated
using (private.can(org_id,'read_people',team_id));
create policy team_functions_insert on public.team_member_roles for insert to authenticated
with check (private.can(org_id,'assign',team_id));
create policy team_functions_update on public.team_member_roles for update to authenticated
using (private.can(org_id,'assign',team_id))
with check (private.can(org_id,'assign',team_id));
create policy team_functions_delete on public.team_member_roles for delete to authenticated
using (private.can(org_id,'assign',team_id));

-- Cross-table invariant must also hold when a role is moved through a direct
-- table API. Invariant triggers see all references, independent of caller RLS.
create function private.validate_team_member_role() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='roles' then
   if exists (
     select 1 from public.team_member_roles f
     where f.org_id=old.org_id and f.role_id=old.id
       and (f.org_id is distinct from new.org_id
         or (new.team_id is not null and f.team_id is distinct from new.team_id))
   ) then raise exception 'Function belongs to another team'; end if;
 else
   -- SHARE also serializes against concurrent changes of roles.team_id.
   perform 1 from public.roles r where r.org_id=new.org_id and r.id=new.role_id
     and r.active and (r.team_id is null or r.team_id=new.team_id) for share;
   if not found then raise exception 'Invalid active team function'; end if;
 end if;
 return new;
end $$;
revoke all on function private.validate_team_member_role() from public,anon,authenticated;
create trigger team_function_applicability before insert or update on public.team_member_roles
for each row execute function private.validate_team_member_role();
create trigger team_function_role_move before update of org_id,team_id on public.roles
for each row execute function private.validate_team_member_role();
