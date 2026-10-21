-- Preserve existing global planners' effective contact access. Team-only plan
-- grants did not grant global contact access and must not be expanded here.
insert into public.permission_grants(org_id,subject_user_id,permission,granted_by)
select org_id,subject_user_id,'manage_contacts',granted_by
from public.permission_grants where permission='plan' and team_id is null
on conflict do nothing;

drop policy contact_read on public.person_contacts;
drop policy contact_insert on public.person_contacts;
drop policy contact_update on public.person_contacts;
drop policy contact_delete on public.person_contacts;
create policy contact_read on public.person_contacts for select to authenticated
using (
  private.can(org_id,'manage_contacts')
  or exists (
    select 1 from public.team_memberships tm
    where tm.org_id=person_contacts.org_id and tm.person_id=person_contacts.person_id
      and private.can(tm.org_id,'read_people',tm.team_id)
      and private.can(tm.org_id,'assign',tm.team_id)
  )
);
create policy contact_insert on public.person_contacts for insert to authenticated
with check (private.can(org_id,'manage_contacts'));
create policy contact_update on public.person_contacts for update to authenticated
using (private.can(org_id,'manage_contacts'))
with check (private.can(org_id,'manage_contacts'));
create policy contact_delete on public.person_contacts for delete to authenticated
using (private.can(org_id,'manage_contacts'));

-- Keep the legacy composed contract working. Editors receive no assign grant,
-- so nominal directory CRUD and team administration remain denied by RLS.
create or replace function private.editor_allowed(p_org uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and private.can(p_org,'plan')
   and private.can(p_org,'read_content') and private.can(p_org,'read_people')
   and (private.can(p_org,'assign') or private.can(p_org,'edit_schedule'))
$$;

create or replace function public.approve_member(p_org uuid,p_user uuid,p_role text,p_team uuid default null)
returns void language plpgsql security definer set search_path='' as $$
declare actions public.permission_action[]; action public.permission_action;
begin
 if not private.can(p_org,'administer') then raise exception 'Forbidden'; end if;
 if p_role not in ('admin','planner','editor','leader','member') then raise exception 'Invalid role'; end if;
 if p_role='leader' and p_team is null then raise exception 'Team required'; end if;
 if p_team is not null and not exists(select 1 from public.teams where id=p_team and org_id=p_org) then raise exception 'Invalid team'; end if;
 update public.memberships set status='approved' where org_id=p_org and user_id=p_user;
 if not found then raise exception 'Membership required'; end if;
 update public.profiles set approved_at=coalesce(approved_at,now()) where user_id=p_user;
 -- Presets ADD grants. Choosing Editor never claims to revoke an existing grant.
 insert into public.permission_grants(org_id,subject_user_id,permission,granted_by)
 values(p_org,p_user,'read_agenda',auth.uid()) on conflict do nothing;
 actions=case p_role
 when 'admin' then array['administer']::public.permission_action[]
 when 'planner' then array['plan','assign','edit_roles','confirm','read_people','read_content','operate_live','manage_contacts']::public.permission_action[]
 when 'editor' then array['plan','edit_schedule','read_people','read_content']::public.permission_action[]
 when 'leader' then array['assign','edit_roles','confirm','read_people','read_content']::public.permission_action[]
 else array[]::public.permission_action[] end;
 foreach action in array actions loop
   insert into public.permission_grants(org_id,subject_user_id,team_id,permission,granted_by)
   values(p_org,p_user,case when p_role='leader' then p_team else null end,action,auth.uid()) on conflict do nothing;
 end loop;
end $$;
