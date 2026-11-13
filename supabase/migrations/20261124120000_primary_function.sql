-- E18 T5 (S3) · Primary function per person and team.
-- A person can have one habitual (principal) function in each team, chosen among
-- the functions they already have there (team_member_roles). It lives in its own
-- table whose foreign key cascades: losing the function from the team clears
-- the choice. Who changes it: the person themself, or who assigns in the team
-- (private.can(..., 'assign', team)). The other side gets an in-app notice.
-- Reading a person's functions still needs read_people; the person reads their
-- own through my_team_functions().

create table public.team_primary_functions (
  org_id uuid not null,
  team_id uuid not null,
  person_id uuid not null,
  role_id uuid not null,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  primary key (org_id, team_id, person_id),
  foreign key (org_id, team_id, person_id, role_id)
    references public.team_member_roles(org_id, team_id, person_id, role_id) on delete cascade
);
alter table public.team_primary_functions enable row level security;
revoke all on public.team_primary_functions from public, anon, authenticated;
grant select on public.team_primary_functions to authenticated;
create policy read_rows on public.team_primary_functions for select to authenticated
  using ((select private.can(org_id, 'read_people', team_id))
    or person_id = (select private.my_person_id(org_id)));

create function public.set_primary_function(p_team uuid, p_person uuid, p_role uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.teams; me uuid; cur uuid; v_role text; by_self boolean; u uuid; v_person text;
begin
  select * into t from public.teams where id = p_team;
  if t.id is null or auth.uid() is null or not private.is_member(t.org_id) then raise exception 'Forbidden'; end if;
  me := private.my_person_id(t.org_id);
  by_self := me is not null and me = p_person;
  if not (by_self or private.can(t.org_id, 'assign', p_team)) then raise exception 'Forbidden'; end if;
  perform 1 from public.team_memberships where org_id = t.org_id and team_id = p_team and person_id = p_person for update;
  if not found then raise exception 'Forbidden'; end if;
  if p_role is not null and not exists(select 1 from public.team_member_roles
      where org_id = t.org_id and team_id = p_team and person_id = p_person and role_id = p_role) then
    raise exception 'Invalid function';
  end if;
  select role_id into cur from public.team_primary_functions where org_id = t.org_id and team_id = p_team and person_id = p_person;
  if cur is not distinct from p_role then return; end if;
  if p_role is null then
    delete from public.team_primary_functions where org_id = t.org_id and team_id = p_team and person_id = p_person;
  else
    insert into public.team_primary_functions(org_id, team_id, person_id, role_id, updated_by)
    values (t.org_id, p_team, p_person, p_role, auth.uid())
    on conflict (org_id, team_id, person_id) do update set role_id = excluded.role_id, updated_by = excluded.updated_by, updated_at = now();
  end if;
  v_person := private.person_name(t.org_id, p_person);
  select name into v_role from public.roles where id = coalesce(p_role, cur);
  -- Tell the other side: the person when someone else changed it, the managers when the person did.
  if by_self then
    for u in select * from private.team_managers(t.org_id, p_team) loop
      if u is distinct from auth.uid() then
        insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
        values (t.org_id, u, null, 'primary_function_changed',
          jsonb_build_object('title', 'Función principal', 'date', to_char(current_date, 'YYYY-MM-DD'), 'team', t.name,
            'person', v_person, 'role', case when p_role is null then null else v_role end, 'message', case when p_role is null then 'la quitó' else 'la eligió' end));
      end if;
    end loop;
  else
    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    select t.org_id, pr.user_id, null, 'primary_function_changed',
      jsonb_build_object('title', 'Función principal', 'date', to_char(current_date, 'YYYY-MM-DD'), 'team', t.name,
        'person', v_person, 'role', case when p_role is null then null else v_role end, 'message', case when p_role is null then 'te la quitaron' else 'te la cambiaron' end)
    from public.profiles pr
    join public.memberships ms on ms.org_id = pr.org_id and ms.user_id = pr.user_id and ms.status = 'approved'
    where pr.person_id = p_person and pr.org_id = t.org_id and pr.approved_at is not null;
  end if;
end $$;

create function public.my_team_functions()
returns table (team_id uuid, team_name text, role_id uuid, role_name text, is_primary boolean, person_id uuid)
language sql stable security definer set search_path = '' as $$
  select f.team_id, t.name, f.role_id, r.name, (p.role_id is not null), f.person_id
  from public.team_member_roles f
  join public.teams t on t.id = f.team_id and t.org_id = f.org_id
  join public.roles r on r.id = f.role_id and r.org_id = f.org_id
  left join public.team_primary_functions p on p.org_id = f.org_id and p.team_id = f.team_id and p.person_id = f.person_id and p.role_id = f.role_id
  where auth.uid() is not null and private.is_member(f.org_id) and f.person_id = private.my_person_id(f.org_id)
  order by t.name, r.name
$$;
revoke all on function public.set_primary_function(uuid, uuid, uuid), public.my_team_functions() from public, anon;
grant execute on function public.set_primary_function(uuid, uuid, uuid), public.my_team_functions() to authenticated;
