-- Ola 3 · P5: the assigned person proposes a replacement from the same team
-- for a meeting position; whoever can staff that position decides. Approval
-- replaces exactly like Puestos (staff_meeting_position): history kept, new
-- assignment pending, meeting version bumped, availability rules apply.
create type public.swap_status as enum ('pending', 'approved', 'rejected', 'cancelled');
create table public.swap_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id),
  meeting_id uuid not null,
  team_id uuid not null,
  assignment_id uuid not null references public.assignments(id),
  proposed_person_id uuid not null,
  requested_by uuid not null references auth.users(id),
  note text check (note is null or length(note) <= 300),
  status public.swap_status not null default 'pending',
  decided_by uuid references auth.users(id),
  decided_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id),
  foreign key (org_id, proposed_person_id) references public.people(org_id, id)
);
create unique index one_pending_swap_per_assignment
  on public.swap_requests(assignment_id) where status = 'pending';
alter table public.swap_requests enable row level security;
revoke all on public.swap_requests from public, anon, authenticated;
grant select on public.swap_requests to authenticated;
create policy swap_requests_read on public.swap_requests for select to authenticated
  using (private.is_member(org_id) and (requested_by = auth.uid()
    or private.can(org_id, 'assign', team_id)));

create function public.request_swap(p_assignment uuid, p_person uuid, p_note text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  a public.assignments;
  p public.meeting_required_positions;
  m public.meetings;
  created uuid;
  note text := nullif(btrim(coalesce(p_note, '')), '');
  base jsonb;
begin
  select * into a from public.assignments where id = p_assignment;
  if a.id is null or a.position_id is null or not private.my_person(a.org_id, a.person_id) then
    raise exception 'Forbidden';
  end if;
  select * into p from public.meeting_required_positions where id = a.position_id;
  select * into m from public.meetings where id = a.meeting_id;
  if m.status <> 'published' or a.replaced_by_id is not null or a.status = 'unavailable' then
    raise exception 'Invalid swap';
  end if;
  if p_person = a.person_id or not exists (
    select 1 from public.people pe
    join public.team_memberships tm on tm.person_id = pe.id and tm.org_id = pe.org_id
    where pe.id = p_person and pe.org_id = m.org_id and pe.active and tm.team_id = p.team_id) then
    raise exception 'Proposed person must belong to the same team';
  end if;
  if length(note) > 300 then raise exception 'Invalid note'; end if;
  if exists (select 1 from public.swap_requests where assignment_id = a.id and status = 'pending') then
    raise exception 'A swap is already pending';
  end if;
  insert into public.swap_requests
    (org_id, meeting_id, team_id, assignment_id, proposed_person_id, requested_by, note)
  values (m.org_id, m.id, p.team_id, a.id, p_person, auth.uid(), note)
  returning id into created;
  select payload into base from private.planner_notice_payload(a.id);
  insert into public.assignment_notifications
    (org_id, user_id, meeting_id, assignment_id, kind, payload_json)
  select m.org_id, rcpt.user_id, m.id, a.id, 'planner_swap_request',
    base || jsonb_build_object('proposedPerson',
      (select concat(first_name, ' ', last_name) from public.people where id = p_person))
  from private.planner_recipients(m.org_id, p.team_id, auth.uid()) rcpt
  -- Only who can decide (same rule as decide_swap and Puestos).
  where exists (
    select 1 from public.permission_grants g
    where g.org_id = m.org_id and g.subject_user_id = rcpt.user_id
      and ((g.permission = 'administer' and g.team_id is null)
        or (g.permission = 'assign' and (g.team_id is null or g.team_id = p.team_id))));
  return created;
end
$$;

create function public.decide_swap(p_request uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r public.swap_requests;
  a public.assignments;
  m public.meetings;
  successor uuid := gen_random_uuid();
begin
  select * into r from public.swap_requests where id = p_request for update;
  if r.id is null or not (private.can(r.org_id, 'assign', r.team_id)
    and private.can(r.org_id, 'read_people', r.team_id)) then
    raise exception 'Forbidden';
  end if;
  if r.status <> 'pending' then raise exception 'Swap not pending'; end if;
  if not p_approve then
    update public.swap_requests set status = 'rejected', decided_by = auth.uid(),
      decided_at = clock_timestamp() where id = r.id;
    insert into public.assignment_notifications
      (org_id, user_id, meeting_id, assignment_id, kind, payload_json)
    select r.org_id, r.requested_by, r.meeting_id, r.assignment_id, 'swap_rejected', p.payload
    from private.planner_notice_payload(r.assignment_id) p;
    return;
  end if;
  select * into m from public.meetings where id = r.meeting_id for update;
  select * into a from public.assignments where id = r.assignment_id for update;
  if m.status <> 'published' or a.replaced_by_id is not null or a.status = 'unavailable' then
    raise exception 'Swap is stale';
  end if;
  update public.assignments set replaced_by_id = successor where id = a.id;
  insert into public.assignments(id, org_id, meeting_id, position_id, person_id, team_id, role_id)
  select successor, m.org_id, m.id, p.id, r.proposed_person_id, p.team_id, p.role_id
  from public.meeting_required_positions p where p.id = a.position_id;
  update public.meetings set version = version + 1 where id = m.id;
  update public.swap_requests set status = 'approved', decided_by = auth.uid(),
    decided_at = clock_timestamp() where id = r.id;
end
$$;

create function public.cancel_swap(p_request uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.swap_requests set status = 'cancelled', decided_at = clock_timestamp()
  where id = p_request and requested_by = auth.uid() and status = 'pending';
  if not found then raise exception 'Forbidden'; end if;
end
$$;

revoke all on function public.request_swap(uuid, uuid, text),
  public.decide_swap(uuid, boolean), public.cancel_swap(uuid)
  from public, anon, authenticated;
grant execute on function public.request_swap(uuid, uuid, text),
  public.decide_swap(uuid, boolean), public.cancel_swap(uuid) to authenticated;

-- Teammates the assigned person may propose: same team, active, not
-- themself. Names only, for the assignee of that position.
create function public.swap_candidates(p_assignment uuid)
returns table (person_id uuid, name text)
language sql stable security definer set search_path = '' as $$
  select pe.id, concat(pe.first_name, ' ', pe.last_name)
  from public.assignments a
  join public.meeting_required_positions p on p.id = a.position_id
  join public.team_memberships tm on tm.team_id = p.team_id and tm.org_id = a.org_id
  join public.people pe on pe.id = tm.person_id and pe.active
  where a.id = p_assignment and private.my_person(a.org_id, a.person_id)
    and pe.id <> a.person_id
  order by pe.first_name, pe.last_name
$$;
revoke all on function public.swap_candidates(uuid) from public, anon, authenticated;
grant execute on function public.swap_candidates(uuid) to authenticated;
