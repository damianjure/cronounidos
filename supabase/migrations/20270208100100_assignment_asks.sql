-- «Preguntar a N personas» (owner, 14/12/2026): ask whoever is already chosen,
-- also in a draft, with only the date. The answer stays in assignments.status.
create table private.assignment_asks (
  assignment_id uuid primary key references public.assignments(id) on delete cascade,
  org_id uuid not null references public.organizations(id),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  person_id uuid not null,
  date date not null,
  asked_by uuid references auth.users(id) on delete set null,
  asked_at timestamptz not null default clock_timestamp(),
  batch uuid not null
);
create index assignment_asks_meeting on private.assignment_asks(meeting_id);
create index assignment_asks_person on private.assignment_asks(org_id, person_id);
alter table private.assignment_asks enable row level security;
revoke all on private.assignment_asks from public, anon, authenticated;

create function private.assignment_team(p_assignment uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(p.team_id, a.team_id, b.team_id)
  from public.assignments a
  left join public.meeting_required_positions p on p.id = a.position_id
  left join public.meeting_blocks b on b.id = a.block_id
  where a.id = p_assignment
$$;

-- Each Responsable asks their team; whoever plans asks the activities and the
-- teams that have no Responsable.
create function private.can_ask_assignment(p_assignment uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select private.is_responsible_of(a.org_id, private.assignment_team(a.id))
      or (private.can(a.org_id, 'plan') and (a.position_id is null or not exists (
        select 1 from public.area_roles r
        where r.org_id = a.org_id and r.team_id = private.assignment_team(a.id)
          and r.level = 'responsible')))
    from public.assignments a where a.id = p_assignment), false)
$$;

-- Already in the published plan: that person got the notice and answers it there.
create function private.in_published_plan(p_assignment uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.assignments a
    join public.meetings m on m.id = a.meeting_id and m.status = 'published'
    where a.id = p_assignment and (a.position_id is not null or exists (
      select 1 from public.meeting_blocks b where b.revision_id = m.published_revision_id
        and (b.id = a.block_id or exists (select 1 from public.block_assignment_links l
          where l.block_id = b.id and l.assignment_id = a.id)))))
$$;

-- A block assignment left behind by an edit is not part of the plan.
create function private.in_current_plan(p_assignment uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.assignments a
    join public.meetings m on m.id = a.meeting_id
    where a.id = p_assignment and (a.position_id is not null or exists (
      select 1 from public.meeting_blocks b
      where b.revision_id = coalesce(m.draft_revision_id, m.published_revision_id)
        and (b.id = a.block_id or exists (select 1 from public.block_assignment_links l
          where l.block_id = b.id and l.assignment_id = a.id)))))
$$;

-- Where each assignment the viewer handles stands: the pending ones, and those
-- answered for a date the draft has left behind.
create function private.ask_states(p_meeting uuid)
returns table (assignment_id uuid, person_id uuid, state text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.person_id,
    case
      when exists (select 1 from private.assignment_asks k
        where k.assignment_id = a.id and k.date = private.meeting_day(a.meeting_id))
        then 'asked'
      when not exists (
        select 1 from public.profiles pr
        join public.memberships ms on ms.user_id = pr.user_id and ms.org_id = a.org_id
          and ms.status = 'approved'
        where pr.person_id = a.person_id and pr.org_id = a.org_id
          and pr.approved_at is not null) then 'no_account'
      when exists (select 1 from private.availability_requests r
        where r.org_id = a.org_id and r.person_id = a.person_id
          and r.team_id = private.assignment_team(a.id)
          and r.date = private.meeting_day(a.meeting_id) and r.response = 'can')
        then 'said_can'
      else 'askable'
    end
  from public.assignments a
  where a.meeting_id = p_meeting and a.replaced_by_id is null
    and (a.status = 'pending' or exists (select 1 from private.assignment_asks k
      where k.assignment_id = a.id and k.date <> private.meeting_day(a.meeting_id)))
    and private.can_ask_assignment(a.id) and not private.in_published_plan(a.id)
    and private.in_current_plan(a.id)
$$;
revoke all on function private.assignment_team(uuid), private.can_ask_assignment(uuid),
  private.in_published_plan(uuid), private.in_current_plan(uuid), private.ask_states(uuid) from public, anon, authenticated;

create function public.meeting_ask_states(p_meeting uuid)
returns table (assignment_id uuid, person_id uuid, state text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.meetings m
    where m.id = p_meeting and private.is_member(m.org_id) and private.rehearsal_ok(m.id)) then
    raise exception 'Forbidden';
  end if;
  return query select s.assignment_id, s.person_id, s.state from private.ask_states(p_meeting) s;
end $$;

create function public.ask_meeting_people(p_meeting uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  m public.meetings;
  day date;
  v_batch uuid := gen_random_uuid();
  asked integer;
begin
  -- The lock makes a double tap find everyone already asked.
  select * into m from public.meetings
    where id = p_meeting and private.rehearsal_ok(p_meeting) for update;
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden'; end if;
  day := private.meeting_day(m.id);
  if m.status in ('finished', 'cancelled')
    or day < (clock_timestamp() at time zone 'America/Argentina/Buenos_Aires')::date then
    raise exception 'Meeting closed';
  end if;

  insert into private.assignment_asks as k
    (assignment_id, org_id, meeting_id, person_id, date, asked_by, batch)
  select s.assignment_id, m.org_id, m.id, s.person_id, day, auth.uid(), v_batch
  from private.ask_states(m.id) s where s.state = 'askable'
  on conflict (assignment_id) do update
    set date = excluded.date, asked_by = excluded.asked_by,
        asked_at = clock_timestamp(), batch = excluded.batch;

  -- An answer given for the date the draft left behind no longer holds.
  update public.assignments a set status = 'pending', responded_at = null
  from private.assignment_asks k
  where k.assignment_id = a.id and k.batch = v_batch and a.status <> 'pending';

  -- One notice (and so one mail) per person and tanda. Only the date; a later
  -- tanda also names what is new. Never the title, the programme or people.
  insert into public.assignment_notifications
    (org_id, user_id, meeting_id, assignment_id, kind, payload_json)
  select m.org_id, pr.user_id, m.id, (array_agg(k.assignment_id order by k.assignment_id))[1],
    'availability_asked',
    jsonb_strip_nulls(jsonb_build_object('date', day::text, 'activity',
      case when exists (select 1 from private.assignment_asks o
        where o.meeting_id = m.id and o.person_id = k.person_id and o.date = day
          and o.batch <> v_batch)
      then string_agg(distinct private.ask_item(k.assignment_id), ', ') end))
  from private.assignment_asks k
  join public.profiles pr on pr.person_id = k.person_id and pr.org_id = m.org_id
    and pr.approved_at is not null
  join public.memberships ms on ms.org_id = m.org_id and ms.user_id = pr.user_id
    and ms.status = 'approved'
  where k.meeting_id = m.id and k.batch = v_batch
  group by pr.user_id, k.person_id;

  select count(distinct person_id) into asked from private.assignment_asks where batch = v_batch;
  return asked;
end $$;

-- How the thing somebody was picked for is named: role, or activity.
create function private.ask_item(p_assignment uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(ro.name, b.name)
  from public.assignments a
  left join public.meeting_required_positions p on p.id = a.position_id
  left join public.roles ro on ro.id = coalesce(p.role_id, a.role_id)
  left join public.meeting_blocks b on b.id = a.block_id
  where a.id = p_assignment
$$;
revoke all on function private.ask_item(uuid) from public, anon, authenticated;

-- My open questions, while the published plan does not show them to me (from
-- then on they are answered as any assignment).
create function private.my_open_asks(p_meeting uuid default null)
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
    and a.replaced_by_id is null and a.status in ('pending', 'unsure')
    and m.status not in ('finished', 'cancelled')
    and k.date = private.meeting_day(m.id)
    and k.date >= (clock_timestamp() at time zone 'America/Argentina/Buenos_Aires')::date
    and not private.in_published_plan(a.id)
$$;
revoke all on function private.my_open_asks(uuid) from public, anon, authenticated;

create function public.list_my_asks()
returns table (meeting_id uuid, date date, new_items text, answer text)
language sql stable security definer set search_path = '' as $$
  select o.meeting_id, o.date,
    string_agg(distinct private.ask_item(o.assignment_id), ', ') filter (where exists (
      select 1 from private.assignment_asks e
      join private.assignment_asks mine on mine.assignment_id = o.assignment_id
      where e.meeting_id = o.meeting_id and e.person_id = mine.person_id
        and e.date = o.date and e.batch <> o.batch and e.asked_at < mine.asked_at)),
    case when bool_and(o.status = 'unsure') then 'unsure' else 'pending' end
  from private.my_open_asks() o
  where auth.uid() is not null
  group by o.meeting_id, o.date
  order by o.date
$$;

create function public.answer_my_ask(p_meeting uuid, p_status public.confirmation_status, p_reason text default null)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  reason text := nullif(btrim(p_reason), '');
  item record;
  changed integer := 0;
begin
  if auth.uid() is null or not exists (select 1 from private.my_open_asks(p_meeting)) then
    raise exception 'Not asked: not found';
  end if;
  if p_status is null or p_status not in ('confirmed', 'unavailable', 'unsure') then
    raise exception 'Invalid response';
  end if;
  if char_length(coalesce(reason, '')) > 300 then raise exception 'Reason too long'; end if;
  perform 1 from public.meetings where id = p_meeting for update;
  for item in select * from private.my_open_asks(p_meeting) order by assignment_id loop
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

revoke all on function public.meeting_ask_states(uuid), public.ask_meeting_people(uuid),
  public.list_my_asks(), public.answer_my_ask(uuid, public.confirmation_status, text)
  from public, anon;
grant execute on function public.meeting_ask_states(uuid), public.ask_meeting_people(uuid),
  public.list_my_asks(), public.answer_my_ask(uuid, public.confirmation_status, text)
  to authenticated;

-- Replaced: the question goes with the place (a delete cascades).
create function private.forget_replaced_ask() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.assignment_asks where assignment_id = new.id;
  return null;
end $$;
revoke all on function private.forget_replaced_ask() from public, anon, authenticated;
create trigger forget_replaced_ask after update of replaced_by_id, person_id on public.assignments
  for each row when (new.replaced_by_id is not null or new.person_id is distinct from old.person_id)
  execute function private.forget_replaced_ask();

-- A «no puedo» to a question goes to whoever asked, while they may still hear
-- it; with nobody who asked, to the usual recipients.
do $do$
declare d text; n text;
  anchor text := 'cross join lateral private.planner_recipients(p.org_id, p.team_id, auth.uid()) rcpt;';
begin
  d := pg_get_functiondef('private.notify_unavailable_response()'::regprocedure);
  if (length(d) - length(replace(d, anchor, ''))) <> length(anchor) then
    raise exception 'notify_unavailable_response patch did not apply';
  end if;
  n := replace(d, anchor,
    'cross join lateral private.decline_recipients(p.org_id, p.team_id, new.id) rcpt;');
  execute n;
end $do$;

create function private.decline_recipients(p_org uuid, p_team uuid, p_assignment uuid)
returns table (user_id uuid)
language sql stable security definer set search_path = '' as $$
  with everyone as (
    select r.user_id from private.planner_recipients(p_org, p_team, auth.uid()) r
  ), asker as (
    select k.asked_by as user_id from private.assignment_asks k
    join public.memberships ms on ms.org_id = k.org_id and ms.user_id = k.asked_by
      and ms.status = 'approved'
    where k.assignment_id = p_assignment and k.asked_by is distinct from auth.uid()
      and not private.in_published_plan(p_assignment)
      and (k.asked_by in (select e.user_id from everyone e)
        or exists (select 1 from public.area_roles a where a.org_id = p_org
          and a.team_id = p_team and a.user_id = k.asked_by and a.level = 'responsible'))
  )
  select a.user_id from asker a
  union all
  select e.user_id from everyone e where not exists (select 1 from asker)
$$;
revoke all on function private.decline_recipients(uuid, uuid, uuid) from public, anon, authenticated;

-- Another date: the question no longer holds, nor what was answered to it.
create function private.reset_asks_on_date_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.meeting_live_state
              where meeting_id = new.id and status in ('running', 'interrupted')) then
    return null;
  end if;
  update public.assignments a set status = 'pending', responded_at = null
  where a.meeting_id = new.id and a.replaced_by_id is null and a.status in ('unsure', 'unavailable')
    and exists (select 1 from private.assignment_asks k
      where k.assignment_id = a.id and k.date <> new.date);
  delete from private.assignment_asks where meeting_id = new.id and date <> new.date;
  return null;
end $$;
revoke all on function private.reset_asks_on_date_change() from public, anon, authenticated;
create trigger reset_asks_on_date_change after update of date on public.meetings
  for each row when (old.date is distinct from new.date and new.status not in ('finished', 'cancelled'))
  execute function private.reset_asks_on_date_change();

-- Mail: same queue, one per person and tanda, nothing from the draft.
alter table private.assignment_email_outbox drop constraint assignment_email_outbox_kind_check;
alter table private.assignment_email_outbox add constraint assignment_email_outbox_kind_check
  check (kind in ('assigned','schedule_changed','removed','planner_unavailable_response',
    'meeting_cancelled','availability_asked'));
drop trigger enqueue_assignment_email on public.assignment_notifications;
create trigger enqueue_assignment_email after insert on public.assignment_notifications
 for each row when (new.kind::text in ('assigned','schedule_changed','removed',
   'planner_unavailable_response','meeting_cancelled','availability_asked'))
 execute function private.enqueue_assignment_email();

do $do$
declare d text; anchor text := ' -- Same audience as the bell: a private rehearsal stays private.
 if not private.rehearsal_ok(q.meeting_id) then return null; end if;';
 recipient text := 'and exists(select 1 from private.planner_recipients(q.org_id,coalesce(p.team_id,a.team_id,blk.team_id),null) x where x.user_id=q.user_id);';
begin
 d:=pg_get_functiondef('private.assignment_email_content(private.assignment_email_outbox)'::regprocedure);
 if (length(d)-length(replace(d,anchor,'')))<>length(anchor)
   or (length(d)-length(replace(d,recipient,'')))<>length(recipient) then
  raise exception 'assignment_email_content ask patch did not apply';
 end if;
 -- Whoever asked hears the «no puedo» by mail too, planner or not.
 d:=replace(d,recipient,'and (exists(select 1 from private.planner_recipients(q.org_id,coalesce(p.team_id,a.team_id,blk.team_id),null) x where x.user_id=q.user_id)
      or exists(select 1 from private.assignment_asks k where k.assignment_id=a.id and k.asked_by=q.user_id
        and not private.in_published_plan(a.id)
        and private.is_responsible_of(q.org_id,coalesce(p.team_id,a.team_id,blk.team_id))));');
 -- Before the audience check: a question carries only the date, and a draft
 -- programme would hide it from the very person asked.
 execute replace(d,anchor,$a$ if q.kind='availability_asked' then
  -- Sent only while the question is open and the plan does not show it yet.
  select o.date, jsonb_agg(distinct i->>'activity') filter (where i->>'activity' is not null) as items into m
  from private.my_open_asks(q.meeting_id) o
  cross join lateral jsonb_array_elements(q.items) i
  where o.date::text=i->>'date'
  group by o.date limit 1;
  if not found then return null; end if;
  return jsonb_strip_nulls(jsonb_build_object('kind',q.kind,'meetingId',q.meeting_id,'date',m.date::text,
   'roles',coalesce(m.items,'[]'::jsonb)));
 end if;
$a$||anchor);
end $do$;
revoke all on function private.assignment_email_content(private.assignment_email_outbox) from public,anon,authenticated;

-- Publishing moves the date after people answered for it: that «puedo» stays.
do $do$
declare d text; anchor text := 'and (status = ''confirmed'' or review_prev_status = ''confirmed'');';
begin
 d:=pg_get_functiondef('private.reset_confirmations_on_date_change()'::regprocedure);
 if (length(d)-length(replace(d,anchor,'')))<>length(anchor) then
  raise exception 'reset_confirmations_on_date_change ask patch did not apply';
 end if;
 execute replace(d,anchor,'and (status = ''confirmed'' or review_prev_status = ''confirmed'')
     and not exists (select 1 from private.assignment_asks k
       where k.assignment_id = assignments.id and k.date = new.date);');
end $do$;

-- Somebody who said «no puedo» is not then told they were assigned.
create function private.skip_declined_assigned() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.assignments a
    join private.assignment_asks k on k.assignment_id = a.id
    where a.id = new.assignment_id and a.status = 'unavailable') then
    return null;
  end if;
  return new;
end $$;
revoke all on function private.skip_declined_assigned() from public, anon, authenticated;
create trigger skip_declined_assigned before insert on public.assignment_notifications
  for each row when (new.kind::text = 'assigned')
  execute function private.skip_declined_assigned();
