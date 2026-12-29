-- «¿Podés el…?», after the permissions review of 20270218134100 (29/12/2026):
-- * a rehearsal of another team is no reason to ask this one: it is not linked to
--   its questions and, where it already was, it does not close them;
-- * whoever may no longer ask that team loses its «Respondieron 3 de 5» notice (a
--   suspended account keeps it and is looked at again when it comes back, as in
--   private.prune_request_notices), and whoever asks again takes over the
--   questions left without anybody to tell;
-- * a team turned off shows no posts nor days, and tells nobody;
-- * a question asked for the published day of a meeting whose draft moved is
--   linked to it, so publishing the move closes it; and one for a meeting that
--   finished today asks no more;
-- * private.has_team_post looks at the day first instead of calling
--   private.meeting_day for every past assignment.
--
-- Additive and re-runnable. No row is rewritten; the only rows deleted, from now
-- on, are the notices above.
--
-- Reverse:
--   drop trigger answered_notices_on_grant_end on public.permission_grants;
--   drop trigger answered_notices_on_team_off on public.teams;
--   drop trigger answered_notices_on_return on public.memberships;
--   drop function private.answered_notices_on_change(), private.prune_answered_notices(uuid, uuid);
--   run again 20270218134100 (it recreates has_team_post, meeting_on_day,
--   ask_stands, request_availability, team_day_posts, team_asked_days and
--   tell_availability_answered); recreate private.link_availability_to_meeting
--   from 20261125120000; in retry_availability_link and availability_link_status
--   take out «and (m.owner_team_id is null or m.owner_team_id = r.team_id)»;
--   drop function private.ask_renews(private.availability_requests),
--     private.asks_team(uuid, uuid, uuid), private.live_meetings(uuid, uuid, date).

-- Same rule and same day as before (private.meeting_day, written out so that the
-- day is compared before anything else is looked at).
create or replace function private.has_team_post(p_org uuid, p_team uuid, p_person uuid, p_day date)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.assignments a
    join public.meetings m on m.id = a.meeting_id and m.status <> 'cancelled'
    left join public.meeting_revisions v on v.id = coalesce(m.draft_revision_id, m.published_revision_id)
    left join public.meeting_required_positions pos on pos.id = a.position_id
    left join public.meeting_blocks b on b.id = a.block_id
    where a.org_id = p_org and a.person_id = p_person
      and a.replaced_by_id is null and a.status <> 'unavailable'
      and coalesce(v.local_date, m.date) = p_day
      and coalesce(pos.team_id, b.team_id) = p_team
      and (m.owner_team_id is null or private.rehearsal_ok(m.id)))
$$;

-- As before, and a finished meeting is over.
create or replace function private.meeting_on_day(p_meeting uuid, p_day date)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select m.status not in ('cancelled', 'finished') and coalesce(p_day in (d.local_date, p.local_date),
      case when d.id is null and p.id is null then m.date = p_day end, false)
    from public.meetings m
    left join public.meeting_revisions d on d.id = m.draft_revision_id
    left join public.meeting_revisions p on p.id = m.published_revision_id
    where m.id = p_meeting), false)
$$;

-- The meetings a team can be asked for on a day, as published or as their draft
-- says: the general ones and its own rehearsals. Whoever looks does not matter.
create or replace function private.live_meetings(p_org uuid, p_team uuid, p_day date)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select m.id from public.meetings m
  left join public.meeting_revisions d on d.id = m.draft_revision_id
  left join public.meeting_revisions p on p.id = m.published_revision_id
  where m.org_id = p_org and m.parent_meeting_id is null and m.status not in ('cancelled', 'finished')
    and (m.owner_team_id is null or m.owner_team_id = p_team)
    and (p_day in (d.local_date, p.local_date)
      or (d.id is null and p.id is null and m.date = p_day))
$$;

-- A question still asks: it was never for a meeting of this team (another
-- team's rehearsal is not), or one is left that day.
create or replace function private.ask_stands(p_org uuid, p_team uuid, p_meeting uuid, p_day date)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_meeting is null or private.meeting_on_day(p_meeting, p_day)
    or exists (select 1 from public.meetings m where m.id = p_meeting and m.owner_team_id <> p_team)
    or exists (select 1 from private.live_meetings(p_org, p_team, p_day))
$$;

-- private.can_ask_availability for somebody who is not the caller, and only
-- while the team is on.
create or replace function private.asks_team(p_user uuid, p_org uuid, p_team uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships ms
    join public.profiles pr on pr.user_id = ms.user_id and pr.approved_at is not null
    join public.permission_grants g on g.org_id = ms.org_id and g.subject_user_id = ms.user_id
    join public.teams t on t.id = p_team and t.org_id = ms.org_id and t.active
    where ms.org_id = p_org and ms.user_id = p_user and ms.status = 'approved'
      and ((g.permission in ('administer', 'plan') and g.team_id is null)
        or (g.permission = 'assign' and (g.team_id is null or g.team_id = p_team))))
$$;

-- Asking again is a new question when the old one asks no more, or when nobody
-- is left to be told its answers.
create or replace function private.ask_renews(q private.availability_requests)
returns boolean language sql stable security definer set search_path = '' as $$
  select not private.ask_stands(q.org_id, q.team_id, q.meeting_id, q.date)
    or not private.asks_team(q.requested_by, q.org_id, q.team_id)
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
  with days as materialized (
    select d as day, (select l from private.live_meetings(t.org_id, t.id, d) l
      where private.rehearsal_ok(l) order by l limit 1) as meeting_id
    from unnest(dates) d
  ), who as materialized (
    select p as person_id from unnest(coalesce(people, '{}')) p
    where not private.my_person(t.org_id, p)
  ), pairs as materialized (
    select who.person_id, days.day, days.meeting_id,
      private.has_team_post(t.org_id, t.id, who.person_id, days.day) as placed
    from who, days
  ), ins as (
    insert into private.availability_requests as q
      (org_id, team_id, person_id, date, meeting_id, requested_by, role_id, batch)
    select t.org_id, t.id, p.person_id, p.day, p.meeting_id, auth.uid(),
      case when p_functions is null then null
        else nullif(p_functions ->> p.person_id::text, '')::uuid end,
      v_batch
    from pairs p where not p.placed
    -- Asked before: only the function changes, unless asking again is a new
    -- question (private.ask_renews). An answer given stays.
    on conflict (team_id, person_id, date) do update
      set role_id = case when q.response is null then coalesce(excluded.role_id, q.role_id) else q.role_id end,
          (meeting_id, requested_by, requested_at, batch) = (
            select case when c.renews then excluded.meeting_id else q.meeting_id end,
              case when c.renews then excluded.requested_by else q.requested_by end,
              case when c.renews then excluded.requested_at else q.requested_at end,
              case when c.renews then excluded.batch else q.batch end
            from (select private.ask_renews(q) as renews) c)
      where (q.response is null and excluded.role_id is not null) or private.ask_renews(q)
    returning 1)
  select (select count(*) from ins), count(*) filter (where not placed), count(*) filter (where placed)
    into created, open_pairs, placed_pairs from pairs;
  if open_pairs = 0 and placed_pairs > 0 then
    raise exception 'Nobody to ask' using errcode = 'CU117';
  end if;
  return created;
end
$$;

create or replace function private.link_availability_to_meeting()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update private.availability_requests r
     set meeting_id = new.id
   where r.org_id = new.org_id and r.meeting_id is null and r.base_id is null
     and (new.owner_team_id is null or new.owner_team_id = r.team_id)
     and r.date = coalesce(private.meeting_day(new.id), new.date);
  return null;
end
$$;

-- Linking again by hand, and what it says is left to link: the same meetings.
do $do$
declare
  sig text;
  d text;
begin
  foreach sig in array array[
    'public.retry_availability_link(uuid)', 'public.availability_link_status(uuid)'] loop
    d := pg_get_functiondef(sig::regprocedure);
    continue when position('m.owner_team_id = r.team_id' in d) > 0;
    if position('and r.meeting_id is null' in d) = 0 then raise exception '% patch did not apply', sig; end if;
    execute replace(d, 'and r.meeting_id is null',
      'and r.meeting_id is null and (m.owner_team_id is null or m.owner_team_id = r.team_id)');
  end loop;
end $do$;

create or replace function public.team_day_posts(p_team uuid, p_dates date[] default null)
returns table (person_id uuid, date date, role_name text)
language plpgsql stable security definer set search_path = '' as $$
declare
  t public.teams;
begin
  select * into t from public.teams where id = p_team and active;
  if t.id is null or auth.uid() is null
    or not private.can_ask_availability(t.org_id, t.id) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return query
  select distinct a.person_id, x.day, ro.name
  from public.meetings m
  left join public.meeting_revisions v on v.id = coalesce(m.draft_revision_id, m.published_revision_id)
  cross join lateral (select coalesce(v.local_date, m.date) as day) x
  join public.assignments a on a.meeting_id = m.id and a.org_id = m.org_id
    and a.replaced_by_id is null and a.status <> 'unavailable'
  join public.team_memberships tm
    on tm.org_id = a.org_id and tm.team_id = t.id and tm.person_id = a.person_id
  left join public.meeting_required_positions pos on pos.id = a.position_id
  left join public.meeting_blocks b on b.id = a.block_id
  left join public.roles ro on ro.org_id = a.org_id and ro.id = coalesce(pos.role_id, a.role_id)
  where m.org_id = t.org_id and m.status <> 'cancelled'
    and x.day >= current_date and (p_dates is null or x.day = any (p_dates))
    and coalesce(pos.team_id, b.team_id) = t.id
    and (m.owner_team_id is null or private.rehearsal_ok(m.id))
  order by 2, 1, 3;
end
$$;

-- As before; a day whose meeting finished did not change.
create or replace function public.team_asked_days(p_team uuid)
returns table (date date, change text, moved_to date)
language plpgsql stable security definer set search_path = '' as $$
declare
  t public.teams;
begin
  select * into t from public.teams where id = p_team and active;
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
    and not bool_or(m.status = 'finished')
    and bool_and(m.owner_team_id is null or private.rehearsal_ok(m.id))
  order by r.date;
end
$$;

create or replace function private.tell_availability_answered() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_key text := coalesce(new.batch::text, new.team_id::text || ':' || new.date::text);
  c record;
  v_payload jsonb;
begin
  if new.requested_by is null or new.requested_by is not distinct from auth.uid()
    or not private.asks_team(new.requested_by, new.org_id, new.team_id)
    or not private.ask_stands(new.org_id, new.team_id, new.meeting_id, new.date) then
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

-- Deletes the notices of whoever may no longer ask that team (one person's, or
-- the whole church's). Never of a suspended account: that is undone.
create or replace function private.prune_answered_notices(p_org uuid, p_user uuid) returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.assignment_notifications n using public.memberships ms
   where n.kind = 'availability_answered' and n.org_id = p_org and (p_user is null or n.user_id = p_user)
     and ms.org_id = n.org_id and ms.user_id = n.user_id and ms.status = 'approved'
     and not private.asks_team(n.user_id, n.org_id, (n.payload_json ->> 'teamId')::uuid)
$$;

create or replace function private.answered_notices_on_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'teams' then perform private.prune_answered_notices(new.org_id, null);
  elsif tg_table_name = 'permission_grants' then perform private.prune_answered_notices(old.org_id, old.subject_user_id);
  else perform private.prune_answered_notices(old.org_id, old.user_id);
  end if;
  return null;
end
$$;
-- Deferred: saving an account's access deletes every grant and writes it again.
drop trigger if exists answered_notices_on_grant_end on public.permission_grants;
create constraint trigger answered_notices_on_grant_end after delete or update on public.permission_grants
  deferrable initially deferred for each row when (old.permission in ('administer', 'plan', 'assign'))
  execute function private.answered_notices_on_change();
drop trigger if exists answered_notices_on_team_off on public.teams;
create constraint trigger answered_notices_on_team_off after update on public.teams
  deferrable initially deferred for each row when (old.active and not new.active)
  execute function private.answered_notices_on_change();
drop trigger if exists answered_notices_on_return on public.memberships;
create constraint trigger answered_notices_on_return after update on public.memberships
  deferrable initially deferred for each row when (new.status = 'approved' and old.status <> 'approved')
  execute function private.answered_notices_on_change();

revoke all on function private.live_meetings(uuid, uuid, date),
  private.asks_team(uuid, uuid, uuid),
  private.ask_renews(private.availability_requests),
  private.prune_answered_notices(uuid, uuid),
  private.answered_notices_on_change()
  from public, anon, authenticated;
