-- «¿Podés el…?», step 4 of docs/PLAN-ANTES-DE-TESTERS.md (owner, 29/12/2026):
-- * whoever already has a post with the team that day is not asked, and a post
--   in a cancelled meeting is not a post;
-- * the question goes away when no meeting is left on that day, if it was asked
--   for one. By reading only: the row and any «Puedo» given stay, and asking
--   again for that day brings it back;
-- * whoever asked reads who has a post and what became of each day, drafts too;
-- * whoever asked is told «Respondieron 3 de 5», one notice per consultation
--   that is updated. In the app only: no mail trigger reacts to this kind.
--
-- Additive and re-runnable: one nullable column, new functions and one trigger.
-- No stored row is deleted or rewritten; rows asked before this keep `batch`
-- null and count as one consultation per team, day and who asked.
--
-- Reverse:
--   drop trigger tell_availability_answered on private.availability_requests;
--   drop function private.tell_availability_answered(),
--     public.team_day_posts(uuid, date[]), public.team_asked_days(uuid);
--   recreate request_availability from 20270218121800, resend_availability from
--   20261115090000 (with errcode 42501, 20270218120200), and in
--   list_my_availability_requests, respond_availability, team_availability and
--   team_offered_days put back the subquery of 20270208100200 in place of
--   private.has_team_post (and drop the ask_stands condition of the first);
--   drop function private.has_team_post(uuid, uuid, uuid, date),
--     private.ask_stands(uuid, uuid, uuid, date), private.meeting_on_day(uuid, date);
--   alter table private.availability_requests drop column batch;

alter table private.availability_requests add column if not exists batch uuid;
create index if not exists availability_requests_by_batch
  on private.availability_requests(batch) where batch is not null;

-- The one rule for «ya tiene puesto»: what respond_availability,
-- list_my_availability_requests and team_availability each repeated, now
-- without cancelled meetings (as load_position already did).
create or replace function private.has_team_post(p_org uuid, p_team uuid, p_person uuid, p_day date)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.assignments a
    join public.meetings m on m.id = a.meeting_id and m.status <> 'cancelled'
    left join public.meeting_required_positions pos on pos.id = a.position_id
    left join public.meeting_blocks b on b.id = a.block_id
    where a.org_id = p_org and a.person_id = p_person
      and a.replaced_by_id is null and a.status <> 'unavailable'
      and coalesce(pos.team_id, b.team_id) = p_team
      and private.meeting_day(a.meeting_id) = p_day)
$$;

-- The meeting stands on that day, as published or as its draft says: moving a
-- draft does not close a question people can still read the old day for. It does
-- not depend on who looks, unlike meeting_day.
create or replace function private.meeting_on_day(p_meeting uuid, p_day date)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select m.status <> 'cancelled' and coalesce(p_day in (d.local_date, p.local_date),
      case when d.id is null and p.id is null then m.date = p_day end, false)
    from public.meetings m
    left join public.meeting_revisions d on d.id = m.draft_revision_id
    left join public.meeting_revisions p on p.id = m.published_revision_id
    where m.id = p_meeting), false)
$$;

-- A question still asks: it was never for a meeting, or one is left that day (a
-- rehearsal counts only for the team that owns it).
create or replace function private.ask_stands(p_org uuid, p_team uuid, p_meeting uuid, p_day date)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_meeting is null or private.meeting_on_day(p_meeting, p_day) or exists (
    select 1 from public.meetings m
    left join public.meeting_revisions d on d.id = m.draft_revision_id
    left join public.meeting_revisions p on p.id = m.published_revision_id
    where m.org_id = p_org and m.parent_meeting_id is null and m.status <> 'cancelled'
      and (m.owner_team_id is null or m.owner_team_id = p_team)
      and (p_day in (d.local_date, p.local_date)
        or (d.id is null and p.id is null and m.date = p_day)))
$$;

create or replace function public.request_availability(
  p_team uuid, p_dates date[], p_people uuid[] default null, p_functions jsonb default null
) returns integer language plpgsql security definer set search_path = '' as $$
declare
  t public.teams;
  dates date[];
  people uuid[];
  created integer;
  open_pairs integer;
  placed_pairs integer;
  v_batch uuid := gen_random_uuid();
begin
  select * into t from public.teams where id = p_team;
  if t.id is null or auth.uid() is null
    or not private.can_ask_availability(t.org_id, t.id) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  select coalesce(array_agg(distinct x order by x), '{}') into dates
    from unnest(coalesce(p_dates, '{}')) x;
  if cardinality(dates) = 0 or cardinality(dates) > 31
    or dates[1] < current_date or dates[cardinality(dates)] > current_date + 366
    or exists (select 1 from unnest(coalesce(p_dates, '{}')) x where x is null) then
    raise exception 'Invalid dates' using errcode = 'CU107';
  end if;
  select array_agg(tm.person_id) into people
  from public.team_memberships tm
  join public.people pe on pe.id = tm.person_id and pe.org_id = tm.org_id
  where tm.org_id = t.org_id and tm.team_id = t.id and pe.active
    and (p_people is null or tm.person_id = any (p_people));
  if p_people is not null and (
    cardinality(coalesce(people, '{}')) <> (
      select count(distinct x) from unnest(p_people) x where x is not null)
    or exists (select 1 from unnest(p_people) x where x is null)) then
    raise exception 'Invalid people';
  end if;
  if p_functions is not null then
    if jsonb_typeof(p_functions) <> 'object' then raise exception 'Invalid function'; end if;
    -- UUIDs compare in lower case everywhere below, so normalize them once.
    p_functions := (select coalesce(jsonb_object_agg(lower(f.key), lower(f.value)), '{}'::jsonb) from jsonb_each_text(p_functions) f);
    -- Every pair must be a function that person really has in this team.
    if exists (
      select 1 from jsonb_each_text(p_functions) f
      where f.key !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        or f.value !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        or not exists (
          select 1 from public.team_member_roles r
          where r.org_id = t.org_id and r.team_id = t.id
            and r.person_id::text = lower(f.key) and r.role_id::text = lower(f.value)
            and r.person_id = any (coalesce(people, '{}')))) then
      raise exception 'Invalid function';
    end if;
  end if;
  -- Whoever sends the question is not asked it, nor is whoever has a post.
  select count(*) filter (where not x.placed), count(*) filter (where x.placed)
    into open_pairs, placed_pairs
  from (select private.has_team_post(t.org_id, t.id, p.person_id, d) as placed
    from unnest(coalesce(people, '{}')) p(person_id), unnest(dates) d
    where not private.my_person(t.org_id, p.person_id)) x;
  if open_pairs = 0 and placed_pairs > 0 then
    raise exception 'Nobody to ask' using errcode = 'CU117';
  end if;
  with ins as (
    insert into private.availability_requests as q
      (org_id, team_id, person_id, date, meeting_id, requested_by, role_id, batch)
    select t.org_id, t.id, p.person_id, d,
      (select m.id from public.meetings m
        where m.org_id = t.org_id and private.meeting_day(m.id) = d
          and m.parent_meeting_id is null and m.status <> 'cancelled'
          and (m.owner_team_id is null or private.rehearsal_ok(m.id))
        order by m.id limit 1),
      auth.uid(),
      case when p_functions is null then null
        else nullif(p_functions ->> p.person_id::text, '')::uuid end,
      v_batch
    from unnest(coalesce(people, '{}')) p(person_id), unnest(dates) d
    where not private.my_person(t.org_id, p.person_id)
      and not private.has_team_post(t.org_id, t.id, p.person_id, d)
    -- Asked before: only the function changes. If the meeting it was for is no
    -- longer on that day, this is a new question; an answer given stays.
    on conflict (team_id, person_id, date) do update
      set role_id = case when q.response is null then coalesce(excluded.role_id, q.role_id) else q.role_id end,
          meeting_id = case when private.meeting_on_day(q.meeting_id, q.date) or q.meeting_id is null then q.meeting_id else excluded.meeting_id end,
          requested_by = case when private.meeting_on_day(q.meeting_id, q.date) or q.meeting_id is null then q.requested_by else excluded.requested_by end,
          requested_at = case when private.meeting_on_day(q.meeting_id, q.date) or q.meeting_id is null then q.requested_at else excluded.requested_at end,
          batch = case when private.meeting_on_day(q.meeting_id, q.date) or q.meeting_id is null then q.batch else excluded.batch end
      where (q.response is null and excluded.role_id is not null)
        or (q.meeting_id is not null and not private.meeting_on_day(q.meeting_id, q.date))
    returning 1)
  select count(*) into created from ins;
  return created;
end
$$;

-- A reminder reaches only who still sees the question.
create or replace function public.resend_availability(p_team uuid, p_date date)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  t public.teams;
  n integer;
begin
  select * into t from public.teams where id = p_team;
  if t.id is null or auth.uid() is null
    or not private.can_ask_availability(t.org_id, t.id) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  update private.availability_requests r
     set resent_at = clock_timestamp()
   where r.team_id = t.id and r.date = p_date and r.response is null
     and private.ask_stands(r.org_id, r.team_id, r.meeting_id, r.date)
     and not private.has_team_post(r.org_id, r.team_id, r.person_id, r.date);
  get diagnostics n = row_count;
  return n;
end
$$;

-- Patched in place, so every earlier patch stays: the repeated subquery becomes
-- the one rule, and an unanswered question that no longer stands is not listed.
do $do$
declare
  sig text;
  d text;
  n text;
  rule text := 'exists \(\s*select 1 from public\.assignments a\s+left join public\.meeting_required_positions pos on pos\.id = a\.position_id\s+left join public\.meeting_blocks b on b\.id = a\.block_id\s+where a\.org_id = (\w+)\.org_id and a\.person_id = \w+\.person_id\s+and a\.replaced_by_id is null and a\.status <> ''unavailable''\s+and coalesce\(pos\.team_id, b\.team_id\) = (\w+\.\w+)\s+and private\.meeting_day\(a\.meeting_id\) = (\w+\.\w+)\)';
begin
  foreach sig in array array[
    'public.list_my_availability_requests()', 'public.respond_availability(uuid,date,text)',
    'public.team_availability(uuid,date[])', 'public.team_offered_days(uuid)'] loop
    d := pg_get_functiondef(sig::regprocedure);
    continue when position('private.has_team_post' in d) > 0;
    n := regexp_replace(d, rule, 'private.has_team_post(\1.org_id, \2, \1.person_id, \3)');
    if sig = 'public.list_my_availability_requests()' then
      if n !~ 'and r\.date >= current_date' then raise exception '% patch did not apply', sig; end if;
      n := replace(n, 'and r.date >= current_date', 'and r.date >= current_date
    and (r.response is not null or private.ask_stands(r.org_id, r.team_id, r.meeting_id, r.date))');
    end if;
    if position('private.has_team_post' in n) = 0 then raise exception '% patch did not apply', sig; end if;
    execute n;
  end loop;
end $do$;

-- Who has a post with the team, on which day and as what; also in a draft the
-- viewer cannot open. For whoever may ask that team, and nothing else about the
-- meeting: no title, no activity, no id. A private rehearsal stays private
-- (meeting_day).
create or replace function public.team_day_posts(p_team uuid, p_dates date[] default null)
returns table (person_id uuid, date date, role_name text)
language plpgsql stable security definer set search_path = '' as $$
declare
  t public.teams;
begin
  select * into t from public.teams where id = p_team;
  if t.id is null or auth.uid() is null
    or not private.can_ask_availability(t.org_id, t.id) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return query
  select distinct a.person_id, x.day, ro.name
  from public.team_memberships tm
  join public.assignments a on a.org_id = tm.org_id and a.person_id = tm.person_id
    and a.replaced_by_id is null and a.status <> 'unavailable'
  join public.meetings m on m.id = a.meeting_id and m.org_id = a.org_id
    and m.status <> 'cancelled' and (m.status <> 'finished' or m.date >= current_date)
  left join public.meeting_required_positions pos on pos.id = a.position_id
  left join public.meeting_blocks b on b.id = a.block_id
  left join public.roles ro on ro.org_id = a.org_id and ro.id = coalesce(pos.role_id, a.role_id)
  cross join lateral (select private.meeting_day(m.id) as day) x
  where tm.org_id = t.org_id and tm.team_id = t.id
    and coalesce(pos.team_id, b.team_id) = t.id
    and x.day >= current_date and (p_dates is null or x.day = any (p_dates))
  order by 2, 1, 3;
end
$$;

-- The asked days that ask no more, and why: the meeting was cancelled or is on
-- another day (only the day, never which meeting). Days that stand are not
-- listed, nor is one whose rehearsal the viewer may not see.
create or replace function public.team_asked_days(p_team uuid)
returns table (date date, change text, moved_to date)
language plpgsql stable security definer set search_path = '' as $$
declare
  t public.teams;
begin
  select * into t from public.teams where id = p_team;
  if t.id is null or auth.uid() is null
    or not private.can_ask_availability(t.org_id, t.id) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return query
  select r.date,
    case when min(x.day) is null then 'cancelled' else 'moved' end, min(x.day)
  from private.availability_requests r
  join public.team_memberships tm
    on tm.org_id = r.org_id and tm.team_id = r.team_id and tm.person_id = r.person_id
  left join public.meetings m on m.id = r.meeting_id
  left join public.meeting_revisions v on v.id = coalesce(m.published_revision_id, m.draft_revision_id)
  cross join lateral (select case when m.status <> 'cancelled' then coalesce(v.local_date, m.date) end as day) x
  where r.team_id = t.id and r.date >= current_date
  group by r.date
  having not bool_or(private.ask_stands(r.org_id, r.team_id, r.meeting_id, r.date))
    and bool_and(m.owner_team_id is null or private.rehearsal_ok(m.id))
  order by r.date;
end
$$;

-- One notice per consultation, for whoever sent it while they may still ask
-- that team: how many people answered, of those it still waits for or got an
-- answer from. Each answer updates it and it is unread again.
create or replace function private.tell_availability_answered() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_key text := coalesce(new.batch::text, new.team_id::text || ':' || new.date::text);
  c record;
  v_payload jsonb;
begin
  if new.requested_by is null or new.requested_by is not distinct from auth.uid()
    or not private.ask_stands(new.org_id, new.team_id, new.meeting_id, new.date)
    or not exists (
      select 1 from public.memberships ms
      join public.profiles pr on pr.user_id = ms.user_id and pr.approved_at is not null
      join public.permission_grants g on g.org_id = ms.org_id and g.subject_user_id = ms.user_id
      where ms.org_id = new.org_id and ms.user_id = new.requested_by and ms.status = 'approved'
        and ((g.permission in ('administer', 'plan') and g.team_id is null)
          or (g.permission = 'assign' and (g.team_id is null or g.team_id = new.team_id)))) then
    return null;
  end if;
  -- Two answers at once: the second waits here and counts the first.
  perform pg_advisory_xact_lock(hashtextextended(new.requested_by::text || v_key, 0));
  select count(distinct r.person_id) as asked,
    count(distinct r.person_id) filter (where r.response is not null) as answered,
    count(*) filter (where r.response is null) as missing,
    count(distinct r.date) as days, min(r.date) as first_day into c
  from private.availability_requests r
  join public.team_memberships tm
    on tm.org_id = r.org_id and tm.team_id = r.team_id and tm.person_id = r.person_id
  where r.org_id = new.org_id and r.team_id = new.team_id
    and r.requested_by = new.requested_by and r.batch is not distinct from new.batch
    and (new.batch is not null or r.date = new.date)
    and (r.response is not null or (r.date >= current_date
      and private.ask_stands(r.org_id, r.team_id, r.meeting_id, r.date)
      and not private.has_team_post(r.org_id, r.team_id, r.person_id, r.date)
      and not exists (
        select 1 from public.person_unavailability u
        where u.org_id = r.org_id and u.person_id = r.person_id
          and r.date between u.starts_on and u.ends_on)));
  if c.answered = 0 then return null; end if;
  select jsonb_build_object('ask', v_key, 'date', c.first_day::text, 'days', c.days,
    'team', tm.name, 'teamId', tm.id, 'answered', c.answered, 'asked', c.asked, 'missing', c.missing)
    into v_payload from public.teams tm where tm.id = new.team_id;
  update public.assignment_notifications n
     set payload_json = v_payload, created_at = clock_timestamp(), read_at = null
   where n.user_id = new.requested_by and n.org_id = new.org_id
     and n.kind = 'availability_answered' and n.payload_json ->> 'ask' = v_key;
  if not found then
    insert into public.assignment_notifications(org_id, user_id, kind, payload_json)
    values (new.org_id, new.requested_by, 'availability_answered', v_payload);
  end if;
  return null;
end
$$;
drop trigger if exists tell_availability_answered on private.availability_requests;
create trigger tell_availability_answered after update of response on private.availability_requests
  for each row when (new.response is not null and new.response is distinct from old.response)
  execute function private.tell_availability_answered();

revoke all on function private.has_team_post(uuid, uuid, uuid, date),
  private.meeting_on_day(uuid, date), private.ask_stands(uuid, uuid, uuid, date),
  private.tell_availability_answered(),
  public.team_day_posts(uuid, date[]), public.team_asked_days(uuid)
  from public, anon, authenticated;
grant execute on function public.team_day_posts(uuid, date[]), public.team_asked_days(uuid)
  to authenticated;
