-- E18 T8 (S5): reemplazo durante la reunión. «Necesita reemplazo» deja el puesto
-- sin cubrir (la asignación pasa a «no disponible» y recuerda su estado previo)
-- hasta que una persona concreta acepta o quien asigna registra a alguien sin
-- cuenta. Una propuesta por vez; la persona original puede volver. El reemplazo
-- reutiliza la cadena de asignaciones y private.block_replacements.
create table public.live_replacements (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id),
  meeting_id uuid not null,
  team_id uuid not null references public.teams(id),
  position_id uuid not null references public.meeting_required_positions(id),
  assignment_id uuid not null references public.assignments(id),
  original_person_id uuid not null,
  prior_status public.confirmation_status not null,
  prior_responded_at timestamptz,
  reason text check (reason is null or length(reason) <= 300),
  status text not null default 'needed' check (status in ('needed', 'proposed', 'accepted', 'cancelled', 'returned')),
  proposed_person_id uuid,
  proposed_by uuid references auth.users(id),
  replacement_assignment_id uuid references public.assignments(id),
  manual boolean not null default false,
  requested_by uuid not null references auth.users(id),
  requested_at timestamptz not null default clock_timestamp(),
  decided_at timestamptz,
  foreign key (org_id, meeting_id) references public.meetings(org_id, id),
  foreign key (org_id, original_person_id) references public.people(org_id, id),
  foreign key (org_id, proposed_person_id) references public.people(org_id, id)
);
create unique index one_open_live_replacement on public.live_replacements(assignment_id)
  where status in ('needed', 'proposed');
alter table public.live_replacements enable row level security;
revoke all on public.live_replacements from public, anon, authenticated;
grant select on public.live_replacements to authenticated;
create policy read_rows on public.live_replacements for select to authenticated
  using (private.is_member(org_id) and (
    coalesce(private.can(org_id, 'assign', team_id) and private.can(org_id, 'read_people', team_id), false)
    or private.my_person(org_id, original_person_id)
    or (proposed_person_id is not null and private.my_person(org_id, proposed_person_id))));
create policy rehearsal_audience on public.live_replacements as restrictive for select to authenticated
  using ((select private.rehearsal_ok(meeting_id)));

create function private.can_staff_team(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.can(p_org, 'assign', p_team) and private.can(p_org, 'read_people', p_team), false)
$$;

create function private.notify_replacement(p_rq public.live_replacements, p_user uuid, p_kind public.assignment_notice_kind, p_person text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.assignment_notifications(org_id, user_id, meeting_id, assignment_id, kind, payload_json)
  select m.org_id, p_user, m.id, p_rq.assignment_id, p_kind,
    jsonb_strip_nulls(jsonb_build_object('title', m.title, 'date', m.date::text, 'team', t.name,
      'role', r.name, 'person', p_person, 'reason', p_rq.reason))
  from public.meetings m
  join public.teams t on t.id = p_rq.team_id
  join public.meeting_required_positions pos on pos.id = p_rq.position_id
  join public.roles r on r.id = pos.role_id
  where m.id = p_rq.meeting_id
    and exists(select 1 from public.memberships ms where ms.org_id = m.org_id and ms.user_id = p_user and ms.status = 'approved');
end $$;

create function private.notify_person_replacement(p_rq public.live_replacements, p_person uuid, p_kind public.assignment_notice_kind, p_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare u uuid;
begin
  for u in select pr.user_id from public.profiles pr where pr.person_id = p_person and pr.org_id = p_rq.org_id loop
    perform private.notify_replacement(p_rq, u, p_kind, p_name);
  end loop;
end $$;

-- Loads the request and its meeting in the lock order meeting -> request.
create function private.open_live_replacement(p_request uuid)
returns public.live_replacements language plpgsql security definer set search_path = '' as $$
declare mid uuid; rq public.live_replacements; m public.meetings;
begin
  select meeting_id into mid from public.live_replacements where id = p_request;
  if mid is null then raise exception 'Forbidden'; end if;
  m := private.open_meeting(mid);
  select * into rq from public.live_replacements where id = p_request for update;
  if not exists (select 1 from public.meeting_live_state s where s.meeting_id = m.id and s.status = 'running') then
    raise exception 'Not live';
  end if;
  return rq;
end $$;

create function public.request_live_replacement(p_assignment uuid, p_reason text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare a public.assignments; m public.meetings; rq public.live_replacements; reason text := nullif(btrim(coalesce(p_reason, '')), ''); u uuid;
begin
  if auth.uid() is null then raise exception 'Forbidden'; end if;
  select * into a from public.assignments where id = p_assignment;
  if a.id is null or a.position_id is null then raise exception 'Forbidden'; end if;
  m := private.open_meeting(a.meeting_id);
  select * into a from public.assignments where id = p_assignment for update;
  if not (private.my_person(a.org_id, a.person_id) or private.can_staff_team(a.org_id, a.team_id)) then
    raise exception 'Forbidden';
  end if;
  if not exists (select 1 from public.meeting_live_state s where s.meeting_id = m.id and s.status = 'running') then
    raise exception 'Not live';
  end if;
  if a.replaced_by_id is not null or a.status = 'unavailable' then raise exception 'Invalid replacement'; end if;
  if length(reason) > 300 then raise exception 'Invalid reason'; end if;
  insert into public.live_replacements(org_id, meeting_id, team_id, position_id, assignment_id, original_person_id,
    prior_status, prior_responded_at, reason, requested_by)
  values (a.org_id, a.meeting_id, a.team_id, a.position_id, a.id, a.person_id, a.status, a.responded_at, reason, auth.uid())
  returning * into rq;
  update public.assignments set status = 'unavailable', responded_at = clock_timestamp() where id = a.id;
  update public.meetings set version = version + 1 where id = m.id;
  for u in select private.team_managers(a.org_id, a.team_id) loop
    perform private.notify_replacement(rq, u, 'live_replacement_needed', private.person_name(a.org_id, a.person_id));
  end loop;
  return rq.id;
end $$;

create function public.propose_live_replacement(p_request uuid, p_person uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare rq public.live_replacements;
begin
  if auth.uid() is null then raise exception 'Forbidden'; end if;
  rq := private.open_live_replacement(p_request);
  if not private.can_staff_team(rq.org_id, rq.team_id) then raise exception 'Forbidden'; end if;
  if rq.status <> 'needed' then raise exception 'Replacement changed'; end if;
  if p_person = rq.original_person_id or not exists (
    select 1 from public.people pe join public.team_memberships tm on tm.person_id = pe.id and tm.org_id = pe.org_id
    where pe.id = p_person and pe.org_id = rq.org_id and pe.active and tm.team_id = rq.team_id) then
    raise exception 'Person must belong to team';
  end if;
  update public.live_replacements set status = 'proposed', proposed_person_id = p_person, proposed_by = auth.uid()
   where id = rq.id returning * into rq;
  perform private.notify_person_replacement(rq, p_person, 'live_replacement_proposed', private.person_name(rq.org_id, rq.original_person_id));
end $$;

-- Makes `p_person` the current holder of the position, replacing exactly the
-- assignment `p_expected` (the one this request is about).
create function private.apply_live_replacement(p_rq public.live_replacements, p_expected uuid, p_person uuid, p_status public.confirmation_status, p_responded timestamptz)
returns uuid language plpgsql security definer set search_path = '' as $$
declare head public.assignments; heads integer; successor uuid := gen_random_uuid();
begin
  select count(*) into heads from public.assignments where position_id = p_rq.position_id and replaced_by_id is null;
  if heads > 1 then raise exception 'Ambiguous position history'; end if;
  select * into head from public.assignments where position_id = p_rq.position_id and replaced_by_id is null for update;
  if head.id is distinct from p_expected then raise exception 'Replacement changed'; end if;
  if not exists (
    select 1 from public.people pe join public.team_memberships tm on tm.person_id = pe.id and tm.org_id = pe.org_id
    where pe.id = p_person and pe.org_id = p_rq.org_id and pe.active and tm.team_id = p_rq.team_id) then
    raise exception 'Person must belong to team';
  end if;
  -- Same order as staff_meeting_position: free the slot, then insert the successor.
  update public.assignments set replaced_by_id = successor where id = head.id;
  insert into public.assignments(id, org_id, meeting_id, position_id, person_id, team_id, role_id)
  select successor, head.org_id, head.meeting_id, head.position_id, p_person, head.team_id, head.role_id;
  update public.assignments set status = p_status, responded_at = p_responded where id = successor;
  insert into private.block_replacements(old_assignment, new_assignment) values (head.id, successor);
  update public.meetings set version = version + 1 where id = head.meeting_id;
  return successor;
end $$;

create function public.respond_live_replacement(p_request uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare rq public.live_replacements; succ uuid; u uuid;
begin
  if auth.uid() is null or p_accept is null then raise exception 'Forbidden'; end if;
  rq := private.open_live_replacement(p_request);
  if rq.proposed_person_id is null or not private.my_person(rq.org_id, rq.proposed_person_id) then raise exception 'Forbidden'; end if;
  if rq.status <> 'proposed' then raise exception 'Replacement changed'; end if;
  if p_accept then
    succ := private.apply_live_replacement(rq, rq.assignment_id, rq.proposed_person_id, 'confirmed', clock_timestamp());
    update public.live_replacements set status = 'accepted', replacement_assignment_id = succ, decided_at = clock_timestamp()
     where id = rq.id returning * into rq;
    for u in select private.team_managers(rq.org_id, rq.team_id) loop
      perform private.notify_replacement(rq, u, 'live_replacement_accepted', private.person_name(rq.org_id, rq.proposed_person_id));
    end loop;
  else
    update public.live_replacements set status = 'needed', proposed_person_id = null, proposed_by = null where id = rq.id;
  end if;
end $$;

create function public.record_live_replacement(p_request uuid, p_person uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare rq public.live_replacements; succ uuid;
begin
  if auth.uid() is null then raise exception 'Forbidden'; end if;
  rq := private.open_live_replacement(p_request);
  if not private.can_staff_team(rq.org_id, rq.team_id) then raise exception 'Forbidden'; end if;
  if rq.status not in ('needed', 'proposed') then raise exception 'Replacement changed'; end if;
  if p_person = rq.original_person_id or not exists (
    select 1 from public.people pe join public.team_memberships tm on tm.person_id = pe.id and tm.org_id = pe.org_id
    where pe.id = p_person and pe.org_id = rq.org_id and pe.active and tm.team_id = rq.team_id) then
    raise exception 'Person must belong to team';
  end if;
  succ := private.apply_live_replacement(rq, rq.assignment_id, p_person, 'confirmed', clock_timestamp());
  update public.live_replacements set status = 'accepted', proposed_person_id = p_person, proposed_by = auth.uid(),
    manual = true, replacement_assignment_id = succ, decided_at = clock_timestamp() where id = rq.id;
end $$;

create function public.cancel_live_replacement_proposal(p_request uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare rq public.live_replacements;
begin
  if auth.uid() is null then raise exception 'Forbidden'; end if;
  rq := private.open_live_replacement(p_request);
  if not private.can_staff_team(rq.org_id, rq.team_id) then raise exception 'Forbidden'; end if;
  if rq.status <> 'proposed' then raise exception 'Replacement changed'; end if;
  update public.live_replacements set status = 'needed', proposed_person_id = null, proposed_by = null where id = rq.id;
end $$;

-- The original person (or whoever assigns) takes the position back.
create function public.return_live_replacement(p_request uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare rq public.live_replacements; cur public.assignments;
begin
  if auth.uid() is null then raise exception 'Forbidden'; end if;
  rq := private.open_live_replacement(p_request);
  if not (private.my_person(rq.org_id, rq.original_person_id) or private.can_staff_team(rq.org_id, rq.team_id)) then
    raise exception 'Forbidden';
  end if;
  if rq.status in ('needed', 'proposed') then
    update public.assignments set status = rq.prior_status, responded_at = rq.prior_responded_at where id = rq.assignment_id and replaced_by_id is null;
    if not found then raise exception 'Replacement changed'; end if;
    update public.meetings set version = version + 1 where id = rq.meeting_id;
  elsif rq.status = 'accepted' then
    select * into cur from public.assignments where id = rq.replacement_assignment_id and replaced_by_id is null for update;
    if cur.id is null or exists (
      select 1 from public.live_replacements o where o.assignment_id = cur.id and o.status in ('needed', 'proposed')) then
      raise exception 'Replacement changed';
    end if;
    perform private.apply_live_replacement(rq, rq.replacement_assignment_id, rq.original_person_id, rq.prior_status, rq.prior_responded_at);
  else
    raise exception 'Replacement changed';
  end if;
  update public.live_replacements set status = 'returned', decided_at = clock_timestamp() where id = rq.id;
end $$;

revoke all on function private.can_staff_team(uuid, uuid),
  private.notify_replacement(public.live_replacements, uuid, public.assignment_notice_kind, text),
  private.notify_person_replacement(public.live_replacements, uuid, public.assignment_notice_kind, text),
  private.open_live_replacement(uuid),
  private.apply_live_replacement(public.live_replacements, uuid, uuid, public.confirmation_status, timestamptz)
  from public, anon, authenticated;
revoke all on function public.request_live_replacement(uuid, text), public.propose_live_replacement(uuid, uuid),
  public.respond_live_replacement(uuid, boolean), public.record_live_replacement(uuid, uuid),
  public.cancel_live_replacement_proposal(uuid), public.return_live_replacement(uuid) from public, anon;
grant execute on function public.request_live_replacement(uuid, text), public.propose_live_replacement(uuid, uuid),
  public.respond_live_replacement(uuid, boolean), public.record_live_replacement(uuid, uuid),
  public.cancel_live_replacement_proposal(uuid), public.return_live_replacement(uuid) to authenticated;

-- Proposals addressed to me (my own person only), for the confirmations screen.
create function public.my_live_replacement_proposals()
returns table (id uuid, meeting_id uuid, meeting_title text, team_name text, role_name text, original_name text)
language sql stable security definer set search_path = '' as $$
  select r.id, r.meeting_id, m.title, t.name, ro.name, private.person_name(r.org_id, r.original_person_id)
  from public.live_replacements r
  join public.meetings m on m.id = r.meeting_id and m.org_id = r.org_id
  join public.teams t on t.id = r.team_id
  join public.meeting_required_positions pos on pos.id = r.position_id
  join public.roles ro on ro.id = pos.role_id
  where auth.uid() is not null and r.status = 'proposed'
    and r.proposed_person_id is not null and private.my_person(r.org_id, r.proposed_person_id)
    and m.status not in ('finished', 'cancelled')
  order by r.requested_at
$$;
revoke all on function public.my_live_replacement_proposals() from public, anon;
grant execute on function public.my_live_replacement_proposals() to authenticated;
