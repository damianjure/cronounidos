-- Per-actor retry receipts contain no contact plaintext. They are not identities.
create table public.directory_create_receipts (
 org_id uuid not null references public.organizations(id),
 actor_id uuid not null references auth.users(id) on delete cascade,
 request_id uuid not null,
 fingerprint text not null,
 person_id uuid,
 primary key(org_id,actor_id,request_id),
 foreign key(org_id,person_id) references public.people(org_id,id) on delete set null(person_id)
);
alter table public.directory_create_receipts enable row level security;
revoke all on public.directory_create_receipts from public,anon,authenticated;
grant select,insert,update on public.directory_create_receipts to authenticated;
create policy receipt_read on public.directory_create_receipts for select to authenticated
using (actor_id=auth.uid() and private.can(org_id,'assign'));
create policy receipt_insert on public.directory_create_receipts for insert to authenticated
with check (actor_id=auth.uid() and private.can(org_id,'assign'));
create policy receipt_update on public.directory_create_receipts for update to authenticated
using (actor_id=auth.uid() and private.can(org_id,'assign'))
with check (actor_id=auth.uid() and private.can(org_id,'assign'));

-- Requested access is private administration data, never an effective grant.
create table public.directory_access_requests (
 id uuid primary key default gen_random_uuid(),
 org_id uuid not null references public.organizations(id),
 person_id uuid not null,
 email text check(email is null or (email=btrim(email) and length(email)<=254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')),
 requested_role text not null check(requested_role in ('member','leader','editor','planner','admin')),
 team_id uuid,
 status text not null default 'draft' check(status in ('draft','sending','pending','needs_review','approved')),
 user_id uuid references auth.users(id),
 attempt_id uuid,
 attempted_at timestamptz,
 created_by uuid not null references auth.users(id),
 unique(org_id,person_id),
 foreign key(org_id,person_id) references public.people(org_id,id) on delete cascade,
 foreign key(org_id,team_id) references public.teams(org_id,id),
 check(requested_role<>'leader' or team_id is not null)
);
alter table public.directory_access_requests enable row level security;
revoke all on public.directory_access_requests from public,anon,authenticated;
grant select,insert,update on public.directory_access_requests to authenticated;
create policy access_request_read on public.directory_access_requests for select to authenticated using(private.can(org_id,'administer'));
create policy access_request_insert on public.directory_access_requests for insert to authenticated with check(private.can(org_id,'administer'));
create policy access_request_update on public.directory_access_requests for update to authenticated using(private.can(org_id,'administer')) with check(private.can(org_id,'administer'));

create function public.create_directory_person(p_org uuid,p_request uuid,p_data jsonb)
returns uuid language plpgsql security invoker set search_path='' as $$
declare receipt public.directory_create_receipts; fresh boolean=false; person uuid;
 fingerprint text; groups jsonb; selection jsonb; role_ref jsonb; access_data jsonb;
 selected_team uuid; selected_role uuid; contact_email text; contact_phone text;
begin
 if auth.uid() is null or not private.can(p_org,'assign') then raise exception 'Forbidden';end if;
 if p_request is null or jsonb_typeof(p_data)<>'object' or length(p_data::text)>65536 then raise exception 'Invalid input';end if;
 if length(btrim(p_data->>'firstName')) not between 1 and 100 or length(btrim(p_data->>'lastName')) not between 1 and 100
   or jsonb_typeof(p_data->'active') is distinct from 'boolean' then raise exception 'Invalid person';end if;
 contact_email=nullif(btrim(p_data->>'email'),'');contact_phone=nullif(btrim(p_data->>'phone'),'');
 if (contact_email is not null or contact_phone is not null) and not private.can(p_org,'manage_contacts') then raise exception 'Forbidden contacts';end if;
 groups=coalesce(p_data->'teams','[]'::jsonb);
 if jsonb_typeof(groups)<>'array' or jsonb_array_length(groups)>50 then raise exception 'Invalid teams';end if;
 access_data=nullif(p_data->'access','null'::jsonb);
 if access_data is not null and not private.can(p_org,'administer') then raise exception 'Forbidden access';end if;
 fingerprint=encode(sha256(convert_to(p_data::text,'utf8')),'hex');
 insert into public.directory_create_receipts(org_id,actor_id,request_id,fingerprint)
 values(p_org,auth.uid(),p_request,fingerprint) on conflict do nothing returning true into fresh;
 select * into receipt from public.directory_create_receipts where org_id=p_org and actor_id=auth.uid() and request_id=p_request for update;
 if receipt.fingerprint is distinct from fingerprint then raise exception 'Retry input changed';end if;
 if not coalesce(fresh,false) then
   if receipt.person_id is null then raise exception 'Receipt unavailable';end if;
   return receipt.person_id;
 end if;
 insert into public.people(org_id,first_name,last_name,active)
 values(p_org,btrim(p_data->>'firstName'),btrim(p_data->>'lastName'),(p_data->>'active')::boolean) returning id into person;
 if contact_email is not null or contact_phone is not null then
   insert into public.person_contacts(org_id,person_id,email,phone) values(p_org,person,contact_email,contact_phone);
 end if;
 for selection in select value from jsonb_array_elements(groups) loop
   selected_team=(selection->>'teamId')::uuid;
   if not exists(select 1 from public.teams where org_id=p_org and id=selected_team and active) then raise exception 'Invalid team';end if;
   if jsonb_typeof(selection->'roleIds') is distinct from 'array' or jsonb_array_length(selection->'roleIds')>20 then raise exception 'Invalid functions';end if;
   insert into public.team_memberships(org_id,team_id,person_id) values(p_org,selected_team,person);
   for role_ref in select value from jsonb_array_elements(selection->'roleIds') loop
     selected_role=(role_ref#>>'{}')::uuid;
     insert into public.team_member_roles(org_id,team_id,person_id,role_id) values(p_org,selected_team,person,selected_role);
   end loop;
 end loop;
 if access_data is not null then
   if jsonb_typeof(access_data)<>'object' then raise exception 'Invalid access';end if;
   if access_data->>'role'='leader' and not exists(select 1 from public.team_memberships where org_id=p_org and person_id=person and team_id=(access_data->>'teamId')::uuid) then raise exception 'Leader team required';end if;
   insert into public.directory_access_requests(org_id,person_id,email,requested_role,team_id,created_by)
   values(p_org,person,nullif(btrim(access_data->>'email'),''),access_data->>'role',case when access_data->>'role'='leader' then (access_data->>'teamId')::uuid else null end,auth.uid());
 end if;
 update public.directory_create_receipts set person_id=person where org_id=p_org and actor_id=auth.uid() and request_id=p_request;
 return person;
end $$;
revoke all on function public.create_directory_person(uuid,uuid,jsonb) from public,anon;
grant execute on function public.create_directory_person(uuid,uuid,jsonb) to authenticated;

create function public.set_person_team_functions(p_org uuid,p_team uuid,p_person uuid,p_expected uuid[],p_roles uuid[])
returns void language plpgsql security invoker set search_path='' as $$
declare current_roles uuid[];
begin
 if not private.can(p_org,'assign',p_team) then raise exception 'Forbidden';end if;
 perform 1 from public.team_memberships where org_id=p_org and team_id=p_team and person_id=p_person for update;
 if not found then raise exception 'Membership unavailable';end if;
 if p_roles is null or cardinality(p_roles)>20 or array_position(p_roles,null) is not null
   or cardinality(p_roles)<>(select count(distinct r) from unnest(p_roles) r) then raise exception 'Invalid functions';end if;
 select array(select role_id from public.team_member_roles where org_id=p_org and team_id=p_team and person_id=p_person order by role_id) into current_roles;
 if current_roles is distinct from array(select r from unnest(p_expected) r order by r) then raise exception 'Functions changed';end if;
 delete from public.team_member_roles where org_id=p_org and team_id=p_team and person_id=p_person and not(role_id=any(p_roles));
 insert into public.team_member_roles(org_id,team_id,person_id,role_id)
 select p_org,p_team,p_person,r from unnest(p_roles) r
 where not exists(select 1 from public.team_member_roles where org_id=p_org and team_id=p_team and person_id=p_person and role_id=r);
end $$;
revoke all on function public.set_person_team_functions(uuid,uuid,uuid,uuid[],uuid[]) from public,anon;
grant execute on function public.set_person_team_functions(uuid,uuid,uuid,uuid[],uuid[]) to authenticated;

create or replace function private.validate_team_member_role() returns trigger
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
   -- Every direct table mutation cooperates with the setter's membership lock.
   if tg_op='INSERT' then
     perform 1 from public.team_memberships where org_id=new.org_id and team_id=new.team_id and person_id=new.person_id for update;
   elsif tg_op='DELETE' then
     perform 1 from public.team_memberships where org_id=old.org_id and team_id=old.team_id and person_id=old.person_id for update;
     return old;
   else
     perform 1 from public.team_memberships where (org_id,team_id,person_id) in ((old.org_id,old.team_id,old.person_id),(new.org_id,new.team_id,new.person_id)) order by org_id,team_id,person_id for update;
   end if;
   -- SHARE also serializes against concurrent changes of roles.team_id.
   perform 1 from public.roles r where r.org_id=new.org_id and r.id=new.role_id
     and r.active and (r.team_id is null or r.team_id=new.team_id) for share;
   if not found then raise exception 'Invalid active team function'; end if;
 end if;
 return new;
end $$;
drop trigger team_function_applicability on public.team_member_roles;
create trigger team_function_applicability before insert or update or delete on public.team_member_roles
for each row execute function private.validate_team_member_role();
