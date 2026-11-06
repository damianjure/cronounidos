-- Team requests from an invited person (owner request of 05/11/2026).
-- What the person chooses is a REQUEST, never a permission: it stays pending and
-- grants nothing until an administrator, or the responsable of that very team,
-- resolves it. Writes only go through the two functions below; the table has no
-- insert/update/delete policy.

-- Policies run as the caller, who cannot execute led_teams directly.
create function private.leads_team(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(p_team in (select private.led_teams(p_org)), false)
$$;
revoke all on function private.leads_team(uuid, uuid) from public, anon;
grant execute on function private.leads_team(uuid, uuid) to authenticated;

create table public.team_join_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id),
  team_id uuid not null,
  person_id uuid not null,
  user_id uuid not null references auth.users(id),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  requested_at timestamptz not null default now(),
  decided_by uuid references auth.users(id),
  decided_at timestamptz,
  foreign key (org_id, team_id) references public.teams(org_id, id),
  foreign key (org_id, person_id) references public.people(org_id, id),
  unique (org_id, user_id, team_id)
);
alter table public.team_join_requests enable row level security;

-- Own rows, every row for an administrator, and only the rows of the teams a
-- responsable leads.
create policy read_rows on public.team_join_requests for select to authenticated
using (
  user_id = auth.uid()
  or private.can(org_id, 'administer')
  or private.leads_team(org_id, team_id)
);
revoke all on public.team_join_requests from public, anon, authenticated;
grant select on public.team_join_requests to authenticated;

-- The invited person replaces their own pending set. Only someone with a live
-- invitation (pending, not expired, their own account) can request.
create function public.submit_my_team_requests(p_org uuid, p_teams uuid[])
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_person uuid;
  v_team uuid;
  v_count integer := 0;
  v_n integer;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  select r.person_id into v_person
  from public.directory_access_requests r
  where r.org_id = p_org and r.user_id = auth.uid()
    and r.status in ('pending', 'approved')
    and (r.expires_at is null or r.expires_at > now())
  order by r.invited_at desc nulls last limit 1;
  if v_person is null then raise exception 'No invitation'; end if;
  if exists (select 1 from public.memberships m where m.org_id = p_org and m.user_id = auth.uid() and m.status = 'suspended') then
    raise exception 'Suspended account';
  end if;

  update public.team_join_requests
     set status = 'cancelled', decided_at = now()
   where org_id = p_org and user_id = auth.uid() and status = 'pending'
     and team_id <> all (coalesce(p_teams, '{}'));

  for v_team in select distinct unnest(coalesce(p_teams, '{}')) loop
    if not exists (select 1 from public.teams t where t.id = v_team and t.org_id = p_org and t.active) then
      raise exception 'Unknown team';
    end if;
    if exists (select 1 from public.team_memberships m where m.team_id = v_team and m.person_id = v_person) then
      continue;
    end if;
    insert into public.team_join_requests(org_id, team_id, person_id, user_id)
    values (p_org, v_team, v_person, auth.uid())
    on conflict (org_id, user_id, team_id) do update
      set status = 'pending', requested_at = now(), decided_by = null, decided_at = null
      where public.team_join_requests.status = 'cancelled';
    get diagnostics v_n = row_count;
    v_count := v_count + v_n;
  end loop;
  return v_count;
end $$;
revoke all on function public.submit_my_team_requests(uuid, uuid[]) from public, anon;
grant execute on function public.submit_my_team_requests(uuid, uuid[]) to authenticated;

-- An administrator, or the responsable of that team, decides a pending request.
create function public.resolve_team_request(p_request uuid, p_approve boolean)
returns void
language plpgsql security definer set search_path = '' as $$
declare r public.team_join_requests;
begin
  select * into r from public.team_join_requests where id = p_request for update;
  if not found then raise exception 'Request not found'; end if;
  if not (private.can(r.org_id, 'administer')
          or private.leads_team(r.org_id, r.team_id)) then
    raise exception 'Not allowed';
  end if;
  if r.status <> 'pending' then raise exception 'Request already decided'; end if;
  if p_approve then
    insert into public.team_memberships(org_id, team_id, person_id)
    values (r.org_id, r.team_id, r.person_id)
    on conflict (team_id, person_id) do nothing;
  end if;
  update public.team_join_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         decided_by = auth.uid(), decided_at = now()
   where id = p_request;
end $$;
revoke all on function public.resolve_team_request(uuid, boolean) from public, anon;
grant execute on function public.resolve_team_request(uuid, boolean) to authenticated;
