-- Mi servicio › Disponibilidad: one tap «puedo», two taps «no puedo», and both
-- are sent together. Until now each answer had its own function, so a save could
-- keep one half, and a day could hold both answers at once.
-- set_day_answers saves everything or nothing and leaves one answer on the days it receives.
-- Days inside a trip (an absence of more than one day) are never split: the trip
-- is removed first. A day that is already «no puedo» keeps its note.
-- Additive: one new function; tables, policies and existing functions stay.
-- Reversa: drop function public.set_day_answers(uuid, date[], date[], date[]).

create or replace function public.set_day_answers(
  p_person uuid, p_can date[], p_cannot date[], p_clear date[]
) returns integer language plpgsql security definer set search_path = '' as $$
declare
  person public.people;
  can date[] := coalesce(p_can, '{}');
  cannot date[] := coalesce(p_cannot, '{}');
  clear date[] := coalesce(p_clear, '{}');
  touched date[];
  freed date[];
  mid uuid;
begin
  select * into person from public.people where id = p_person;
  if person.id is null or auth.uid() is null
    or not private.can_manage_person(person.org_id, person.id) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  touched := can || cannot || clear;
  -- One answer per day: the same day twice, in one list or in two, is refused.
  if cardinality(touched) = 0 or cardinality(touched) > 62
    or exists (select 1 from unnest(touched) d
                where d is null or d < current_date or d > current_date + 366)
    or (select count(distinct d) from unnest(touched) d) <> cardinality(touched) then
    raise exception 'Invalid dates' using errcode = 'CU107';
  end if;
  -- Two saves for the same person go one after the other.
  perform pg_advisory_xact_lock(hashtextextended('day_answers:' || person.id::text, 0));
  if exists (
    select 1 from public.person_unavailability u
    join unnest(can || clear) d on d between u.starts_on and u.ends_on
    where u.org_id = person.org_id and u.person_id = person.id
      and u.ends_on > u.starts_on) then
    raise exception 'Person unavailable' using errcode = 'CU101';
  end if;

  with gone as (
    delete from public.person_unavailability u
     where u.org_id = person.org_id and u.person_id = person.id
       and u.starts_on = u.ends_on and u.starts_on = any (can || clear)
    returning u.starts_on)
  select coalesce(array_agg(distinct starts_on), '{}') into freed from gone;
  delete from private.person_offered_days o
   where o.org_id = person.org_id and o.person_id = person.id
     and o.day = any (cannot || clear);
  -- A removed absence loads the person again, as remove_unavailability does
  -- (20270123100000). Before the new «puedo» are written: offering a day has
  -- never loaded a meeting that already exists.
  for mid in
    select m.id from public.meetings m
     where m.org_id = person.org_id and m.status not in ('finished', 'cancelled')
       and private.meeting_day(m.id) = any (freed)
     order by m.id
  loop
    perform 1 from public.meetings where id = mid for update;
    if (select bool_or(private.load_position(x.id, null, true, person.id)) from (
          select q.id from public.meeting_required_positions q
           where q.meeting_id = mid order by q.role_id, q.quantity_index, q.id) x) then
      update public.meetings set version = version + 1 where id = mid;
    end if;
  end loop;
  insert into private.person_offered_days (org_id, person_id, day, created_by)
  select person.org_id, person.id, d, auth.uid() from unnest(can) d
  on conflict (org_id, person_id, day) do nothing;
  insert into public.person_unavailability (org_id, person_id, starts_on, ends_on, created_by)
  select person.org_id, person.id, d, d, auth.uid() from unnest(cannot) d
   where not exists (
     select 1 from public.person_unavailability u
      where u.org_id = person.org_id and u.person_id = person.id
        and d between u.starts_on and u.ends_on);
  return cardinality(touched);
end
$$;

revoke all on function public.set_day_answers(uuid, date[], date[], date[]) from public, anon;
grant execute on function public.set_day_answers(uuid, date[], date[], date[]) to authenticated;
