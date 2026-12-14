-- A «puedo» given to a question about a draft can be changed until the plan is
-- published. private.my_open_asks keeps meaning «still to answer» (the mail
-- relies on it); my_asks adds what was already answered «puedo».
create function private.my_asks(p_meeting uuid default null)
returns table (assignment_id uuid, meeting_id uuid, date date, batch uuid, status public.confirmation_status)
language sql stable security definer set search_path = '' as $$
  select a.id, a.meeting_id, k.date, k.batch, a.status
  from private.assignment_asks k
  join public.assignments a on a.id = k.assignment_id and a.person_id = k.person_id
  join public.meetings m on m.id = a.meeting_id
  where (p_meeting is null or m.id = p_meeting)
    and private.my_person(k.org_id, k.person_id)
    and (m.parent_meeting_id is not null or private.rehearsal_ok(m.id))
    and private.in_current_plan(a.id)
    and a.replaced_by_id is null and a.status in ('pending', 'unsure', 'confirmed')
    and m.status not in ('finished', 'cancelled')
    and k.date = private.meeting_day(m.id)
    and k.date >= (clock_timestamp() at time zone 'America/Argentina/Buenos_Aires')::date
    and not private.in_published_plan(a.id)
$$;
revoke all on function private.my_asks(uuid) from public, anon, authenticated;

create or replace function private.my_open_asks(p_meeting uuid default null)
returns table (assignment_id uuid, meeting_id uuid, date date, batch uuid, status public.confirmation_status)
language sql stable security definer set search_path = '' as $$
  select * from private.my_asks(p_meeting) a where a.status <> 'confirmed'
$$;

-- What an answer applies to: the open questions of each meeting and day, or,
-- with none open, the «puedo» already given.
create function private.my_answerable_asks(p_meeting uuid default null)
returns table (assignment_id uuid, meeting_id uuid, date date, batch uuid, status public.confirmation_status)
language sql stable security definer set search_path = '' as $$
  select s.assignment_id, s.meeting_id, s.date, s.batch, s.status
  from (
    select a.*, bool_or(a.status <> 'confirmed')
      over (partition by a.meeting_id, a.date) as some_open
    from private.my_asks(p_meeting) a
  ) s
  where s.status <> 'confirmed' or not s.some_open
$$;
revoke all on function private.my_answerable_asks(uuid) from public, anon, authenticated;

create or replace function public.list_my_asks()
returns table (meeting_id uuid, date date, new_items text, answer text)
language sql stable security definer set search_path = '' as $$
  select o.meeting_id, o.date,
    string_agg(distinct private.ask_item(o.assignment_id), ', ') filter (where exists (
      select 1 from private.assignment_asks e
      join private.assignment_asks mine on mine.assignment_id = o.assignment_id
      where e.meeting_id = o.meeting_id and e.person_id = mine.person_id
        and e.date = o.date and e.batch <> o.batch and e.asked_at < mine.asked_at)),
    case when bool_and(o.status = 'confirmed') then 'confirmed'
      when bool_and(o.status = 'unsure') then 'unsure' else 'pending' end
  from private.my_answerable_asks() o
  where auth.uid() is not null
  group by o.meeting_id, o.date
  order by o.date
$$;

create or replace function public.answer_my_ask(p_meeting uuid, p_status public.confirmation_status, p_reason text default null)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  reason text := nullif(btrim(p_reason), '');
  item record;
  changed integer := 0;
begin
  if auth.uid() is null or not exists (select 1 from private.my_asks(p_meeting)) then
    raise exception 'Not asked: not found';
  end if;
  if p_status is null or p_status not in ('confirmed', 'unavailable', 'unsure') then
    raise exception 'Invalid response';
  end if;
  if char_length(coalesce(reason, '')) > 300 then raise exception 'Reason too long'; end if;
  perform 1 from public.meetings where id = p_meeting for update;
  for item in select * from private.my_answerable_asks(p_meeting) order by assignment_id loop
    if p_status = 'unavailable' then
      insert into private.assignment_decline_reasons(assignment_id, reason, at)
        values (item.assignment_id, reason, now());
    end if;
    update public.assignments set status = p_status, responded_at = now()
      where id = item.assignment_id and status is distinct from p_status;
    changed := changed + 1;
  end loop;
  -- Nothing of mine was asked there: the same answer for any meeting.
  if changed = 0 then raise exception 'Not asked'; end if;
  return changed;
end $$;
