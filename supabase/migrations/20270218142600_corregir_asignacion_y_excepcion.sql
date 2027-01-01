-- A staffing conflict used to leave the availability override written by the
-- first RPC. Submit the reason and the guarded write in one transaction.
-- Scope both assignment and participant guards to the recorded meeting day.
begin;

alter table private.assignment_unavailability_overrides
  add column if not exists meeting_day date;

alter table public.assignments
  add column if not exists availability_day date;

-- Keep ambiguous and unused reasons as history. An old failed write could
-- have left a reason even though nobody was assigned or added.
update private.assignment_unavailability_overrides o
set meeting_day = m.date
from public.meetings m
where m.id = o.meeting_id and m.org_id = o.org_id and o.meeting_day is null
  and not exists (
    select 1 from public.meeting_revisions r
    where r.meeting_id = m.id and r.local_date is distinct from m.date
  )
  and (
    exists (
      select 1 from public.assignments a
      where a.meeting_id = m.id and a.person_id = o.person_id
        and a.replaced_by_id is null and a.status <> 'unavailable'
    ) or exists (
      select 1 from public.block_participants p
      join public.meeting_blocks b on b.client_key = p.block_key
        and b.revision_id = coalesce(m.published_revision_id, m.draft_revision_id)
      where p.meeting_id = m.id and p.person_id = o.person_id
        and p.status <> 'unavailable'
    )
  );

alter table private.assignment_unavailability_overrides
  drop constraint if exists assignment_unavailability_overrides_pkey;
create unique index if not exists assignment_unavailability_overrides_by_day
  on private.assignment_unavailability_overrides (meeting_id, person_id, meeting_day) nulls not distinct;

create or replace function private.record_unavailable_assignment_reason(
  p_meeting uuid, p_person uuid, p_reason text, p_for_participant boolean, p_day date default null
) returns void language plpgsql security definer set search_path = '' as $$
declare
  m public.meetings;
  reason text := btrim(coalesce(p_reason, ''));
  day date;
begin
  select * into m from public.meetings
    where id = p_meeting and private.rehearsal_ok(p_meeting);
  if m.id is null or not (
    private.can(m.org_id, 'plan') or exists (
      select 1 from public.team_memberships tm
      where tm.org_id = m.org_id and tm.person_id = p_person
        and private.can(m.org_id, 'assign', tm.team_id))
  ) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  if p_day is not null and not (
    private.editor_allowed(m.org_id) or private.rehearsal_editor_allowed(m.id)
  ) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  if length(reason) < 3 or length(reason) > 300 then
    raise exception 'Invalid reason' using errcode = 'CU009';
  end if;
  select * into strict m from public.meetings where id = p_meeting for update;
  if p_day is not null then
    day := p_day;
  elsif p_for_participant then
    select coalesce((
      select r.local_date from public.meeting_revisions r
      where r.id = coalesce(m.published_revision_id, m.draft_revision_id)
    ), m.date) into day;
  else
    select coalesce((
      select r.local_date from public.meeting_revisions r
      where r.meeting_id = m.id order by r.revision desc limit 1
    ), m.date) into day;
  end if;

  insert into private.assignment_unavailability_overrides
    (meeting_id, person_id, org_id, reason, created_by, meeting_day)
  values (m.id, p_person, m.org_id, reason, auth.uid(), day)
  on conflict (meeting_id, person_id, meeting_day) do update
    set reason = excluded.reason, created_by = excluded.created_by,
        created_at = clock_timestamp();
end
$$;

revoke all on function private.record_unavailable_assignment_reason(uuid, uuid, text, boolean, date)
  from public, anon, authenticated;

create or replace function public.justify_unavailable_assignment(
  p_meeting uuid, p_person uuid, p_reason text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.record_unavailable_assignment_reason(p_meeting, p_person, p_reason, false);
end
$$;

-- The editor can collect a reason for a day still in its unsaved draft.
create or replace function public.justify_unavailable_assignment_on(
  p_meeting uuid, p_person uuid, p_reason text, p_day date
) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.record_unavailable_assignment_reason(p_meeting, p_person, p_reason, false, p_day);
end
$$;

revoke all on function public.justify_unavailable_assignment_on(uuid, uuid, text, date)
  from public, anon, authenticated;
grant execute on function public.justify_unavailable_assignment_on(uuid, uuid, text, date)
  to authenticated;

create or replace function private.guard_unavailable_assignment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  m public.meetings;
  day date;
begin
  if tg_op = 'UPDATE' and new.person_id = old.person_id
      and new.meeting_id = old.meeting_id then
    new.availability_day := old.availability_day;
    return new;
  end if;
  select * into m from public.meetings where id = new.meeting_id;
  select coalesce((
    select r.local_date from public.meeting_revisions r
    where r.meeting_id = m.id order by r.revision desc limit 1), m.date)
  into day;
  new.availability_day := day;
  if new.status = 'unavailable' then return new; end if;
  if not exists (
    select 1 from public.person_unavailability u
    where u.org_id = m.org_id and u.person_id = new.person_id
      and day between u.starts_on and u.ends_on) then
    return new;
  end if;
  if exists (
    select 1 from private.assignment_unavailability_overrides o
    where o.org_id = m.org_id and o.meeting_id = new.meeting_id
      and o.person_id = new.person_id and o.meeting_day = day)
  or exists (
    select 1 from public.assignments a
    where a.meeting_id = new.meeting_id and a.person_id = new.person_id
      and a.id <> new.id and a.replaced_by_id is null
      and a.status <> 'unavailable'
      and (a.availability_day = day or (a.availability_day is null and not exists (
        select 1 from public.meeting_revisions r
        where r.meeting_id = m.id and r.local_date is distinct from day
      )))) then
    return new;
  end if;
  raise exception 'Person unavailable' using errcode = 'CU101', hint = new.person_id::text;
end
$$;

-- Existing assignees can be carried forward within the same day. Guard the
-- stored day from edits through table updates as well.
drop trigger if exists guard_unavailable_assignment on public.assignments;
create trigger guard_unavailable_assignment
  before insert or update of person_id, meeting_id, availability_day on public.assignments
  for each row execute function private.guard_unavailable_assignment();

create or replace function private.require_participant_available(
  p_org uuid, p_meeting uuid, p_person uuid, p_day date
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_person is null then return; end if;
  if not exists (
    select 1 from public.people
    where id = p_person and org_id = p_org and active
  ) then raise exception 'Person inactive'; end if;
  if exists (
    select 1 from public.person_unavailability
    where org_id = p_org and person_id = p_person and p_day between starts_on and ends_on
  ) and not exists (
    select 1 from private.assignment_unavailability_overrides
    where meeting_id = p_meeting and person_id = p_person and org_id = p_org and meeting_day = p_day
  ) then
    raise exception 'Person unavailable' using errcode = 'CU101';
  end if;
end
$$;

create or replace function public.staff_meeting_position_with_reason(
  p_position uuid, p_version integer, p_person uuid, p_expected uuid,
  p_status public.confirmation_status, p_responded_at timestamptz, p_reason text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare meeting_id uuid;
begin
  select p.meeting_id into meeting_id from public.meeting_required_positions p
    where p.id = p_position;
  perform private.record_unavailable_assignment_reason(meeting_id, p_person, p_reason, false);
  return public.staff_meeting_position(p_position, p_version, p_person, p_expected, p_status, p_responded_at);
end
$$;

create or replace function public.replace_block_person_with_reason(
  p_meeting uuid, p_version integer, p_assignment uuid, p_person uuid, p_reason text
) returns void language plpgsql security invoker set search_path = '' as $$
begin
  perform public.justify_unavailable_assignment(p_meeting, p_person, p_reason);
  perform public.replace_block_person(p_meeting, p_version, p_assignment, p_person);
end
$$;

create or replace function public.add_block_participant_with_reason(
  p_meeting uuid, p_block_key uuid, p_person uuid, p_function text, p_reason text
) returns uuid language plpgsql security definer set search_path = '' as $$
begin
  perform private.record_unavailable_assignment_reason(p_meeting, p_person, p_reason, true);
  return public.add_block_participant(p_meeting, p_block_key, p_person, null, p_function);
end
$$;

revoke all on function
  public.staff_meeting_position_with_reason(uuid, integer, uuid, uuid, public.confirmation_status, timestamptz, text),
  public.replace_block_person_with_reason(uuid, integer, uuid, uuid, text),
  public.add_block_participant_with_reason(uuid, uuid, uuid, text, text)
  from public, anon, authenticated;
grant execute on function
  public.staff_meeting_position_with_reason(uuid, integer, uuid, uuid, public.confirmation_status, timestamptz, text),
  public.replace_block_person_with_reason(uuid, integer, uuid, uuid, text),
  public.add_block_participant_with_reason(uuid, uuid, uuid, text, text)
  to authenticated;

commit;
