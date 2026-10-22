-- Fixes from independent verification of Ola 2/3:
-- * B1: the guard read the day of the previous revision when one save
--   changed the date and added a person (write_editor_revision inserts
--   assignments before moving draft_revision_id). Use the newest revision.
-- * B2: only a current, not declined row exempts someone already in the
--   meeting; a declined or replaced row no longer skips the reason.
-- * A4: approving a swap re-checks that the proposed person is still active
--   and on the position's team.
create or replace function private.guard_unavailable_assignment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  m public.meetings;
  day date;
begin
  if new.status = 'unavailable' then return new; end if;
  if tg_op = 'UPDATE' and new.person_id = old.person_id then return new; end if;
  select * into m from public.meetings where id = new.meeting_id;
  select coalesce((
    select r.local_date from public.meeting_revisions r
    where r.meeting_id = m.id order by r.revision desc limit 1), m.date)
  into day;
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
      and a.id <> new.id and a.replaced_by_id is null
      and a.status <> 'unavailable') then
    return new;
  end if;
  raise exception 'Person unavailable' using hint = new.person_id::text;
end
$$;

create or replace function public.decide_swap(p_request uuid, p_approve boolean)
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
  if m.status <> 'published' or a.replaced_by_id is not null or a.status = 'unavailable'
    or not exists (
      select 1 from public.people pe
      join public.team_memberships tm on tm.person_id = pe.id and tm.org_id = pe.org_id
      where pe.id = r.proposed_person_id and pe.active and tm.team_id = r.team_id) then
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
