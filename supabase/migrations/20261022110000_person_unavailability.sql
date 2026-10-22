-- Ola 2 · T3: days a person cannot serve, and a recorded reason to assign
-- them anyway. Writes go through RPCs; the optional note is private.

-- The person themself, planning, or a leader with `assign` on one of the
-- person's teams. `administer` is implied by private.can.
create function private.can_manage_person(p_org uuid, p_person uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.my_person(p_org, p_person)
    or private.can(p_org, 'plan')
    or exists (
      select 1 from public.team_memberships tm
      where tm.org_id = p_org and tm.person_id = p_person
        and private.can(p_org, 'assign', tm.team_id))
$$;

create table public.person_unavailability (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  person_id uuid not null,
  starts_on date not null,
  ends_on date not null,
  note text check (note is null or length(note) <= 300),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  check (ends_on >= starts_on and ends_on - starts_on <= 180),
  foreign key (org_id, person_id) references public.people(org_id, id) on delete cascade
);
create index person_unavailability_lookup
  on public.person_unavailability(org_id, person_id, starts_on, ends_on);
alter table public.person_unavailability enable row level security;
revoke all on public.person_unavailability from public, anon, authenticated;
-- Dates only; the note is read through list_unavailability.
grant select (id, org_id, person_id, starts_on, ends_on, created_at)
  on public.person_unavailability to authenticated;
create policy person_unavailability_read on public.person_unavailability
  for select to authenticated
  using (private.can_manage_person(org_id, person_id));

create function public.add_unavailability(
  p_person uuid, p_starts date, p_ends date, p_note text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  person public.people;
  created uuid;
  note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  select * into person from public.people where id = p_person;
  if person.id is null or not private.can_manage_person(person.org_id, person.id) then
    raise exception 'Forbidden';
  end if;
  if p_starts is null or p_ends is null or p_ends < p_starts
    or p_ends - p_starts > 180 or p_ends < current_date then
    raise exception 'Invalid range';
  end if;
  if length(note) > 300 then raise exception 'Invalid note'; end if;
  insert into public.person_unavailability
    (org_id, person_id, starts_on, ends_on, note, created_by)
  values (person.org_id, person.id, p_starts, p_ends, note, auth.uid())
  returning id into created;
  return created;
end
$$;

create function public.remove_unavailability(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  row public.person_unavailability;
begin
  select * into row from public.person_unavailability where id = p_id;
  if row.id is null or not private.can_manage_person(row.org_id, row.person_id) then
    raise exception 'Forbidden';
  end if;
  delete from public.person_unavailability where id = p_id;
end
$$;

-- Rows the caller may see; the note only for the person and administrators.
create function public.list_unavailability(p_person uuid default null)
returns table (
  id uuid, person_id uuid, starts_on date, ends_on date, note text,
  created_at timestamptz
) language sql stable security definer set search_path = '' as $$
  select u.id, u.person_id, u.starts_on, u.ends_on,
    case when private.my_person(u.org_id, u.person_id)
      or private.can(u.org_id, 'administer') then u.note end,
    u.created_at
  from public.person_unavailability u
  where (p_person is null or u.person_id = p_person)
    and private.can_manage_person(u.org_id, u.person_id)
  order by u.starts_on, u.id
$$;

-- One reason per meeting and person, recorded before assigning them on a
-- day they marked as unavailable.
create table private.assignment_unavailability_overrides (
  meeting_id uuid not null,
  person_id uuid not null,
  org_id uuid not null,
  reason text not null check (length(reason) between 3 and 300),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default clock_timestamp(),
  primary key (meeting_id, person_id)
);
alter table private.assignment_unavailability_overrides enable row level security;
revoke all on private.assignment_unavailability_overrides from public, anon, authenticated;

create function public.justify_unavailable_assignment(
  p_meeting uuid, p_person uuid, p_reason text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  m public.meetings;
  reason text := btrim(coalesce(p_reason, ''));
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not (
    private.can(m.org_id, 'plan') or exists (
      select 1 from public.team_memberships tm
      where tm.org_id = m.org_id and tm.person_id = p_person
        and private.can(m.org_id, 'assign', tm.team_id))
  ) then
    raise exception 'Forbidden';
  end if;
  if length(reason) < 3 or length(reason) > 300 then
    raise exception 'Invalid reason';
  end if;
  insert into private.assignment_unavailability_overrides
    (meeting_id, person_id, org_id, reason, created_by)
  values (m.id, p_person, m.org_id, reason, auth.uid())
  on conflict (meeting_id, person_id)
    do update set reason = excluded.reason, created_by = excluded.created_by,
      created_at = clock_timestamp();
end
$$;

-- A person entering a meeting on a day they marked as unavailable needs a
-- recorded reason. Rows for someone already in that meeting (the editor
-- re-inserts responsibles on every revision) are not blocked again.
create function private.guard_unavailable_assignment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  m public.meetings;
  day date;
begin
  if new.status = 'unavailable' then return new; end if;
  if tg_op = 'UPDATE' and new.person_id = old.person_id then return new; end if;
  select * into m from public.meetings where id = new.meeting_id;
  select coalesce(r.local_date, m.date) into day
  from (select 1) one
  left join public.meeting_revisions r
    on r.id = coalesce(m.draft_revision_id, m.published_revision_id);
  if not exists (
    select 1 from public.person_unavailability u
    where u.org_id = m.org_id and u.person_id = new.person_id
      and day between u.starts_on and u.ends_on) then
    return new;
  end if;
  if exists (
    select 1 from private.assignment_unavailability_overrides o
    where o.meeting_id = new.meeting_id and o.person_id = new.person_id)
  or exists (
    select 1 from public.assignments a
    where a.meeting_id = new.meeting_id and a.person_id = new.person_id
      and a.id <> new.id) then
    return new;
  end if;
  raise exception 'Person unavailable' using hint = new.person_id::text;
end
$$;
create trigger guard_unavailable_assignment
  before insert or update of person_id on public.assignments
  for each row execute function private.guard_unavailable_assignment();

revoke all on function private.can_manage_person(uuid, uuid),
  private.guard_unavailable_assignment(),
  public.add_unavailability(uuid, date, date, text),
  public.remove_unavailability(uuid),
  public.list_unavailability(uuid),
  public.justify_unavailable_assignment(uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.add_unavailability(uuid, date, date, text),
  public.remove_unavailability(uuid),
  public.list_unavailability(uuid),
  public.justify_unavailable_assignment(uuid, uuid, text)
  to authenticated;
-- Used by the read policy, which runs with the caller's role (same
-- convention as private.can and private.my_person).
grant execute on function private.can_manage_person(uuid, uuid) to authenticated;
