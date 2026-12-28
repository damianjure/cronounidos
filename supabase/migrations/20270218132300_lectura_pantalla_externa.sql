-- Read-only view for an external screen (owner request, 28/12/2026): ProDeck,
-- the app of the booth, asks every few seconds for the published program and
-- the activity that is live. Crono only answers.
--
-- Same model as the calendar subscription (20261216140000): the token is the
-- credential, only its sha256 is stored, regenerating replaces the hash and
-- revoking deletes the row. It has its own table because `calendar_feed`
-- answers the church calendar to any key that is not personal.
-- One key per church, and only an Admin manages it.
--
-- `external_screen` is not granted to anon or authenticated: only the server
-- route runs it, with the service key. It builds the answer field by field:
-- no notes, indications, people, guests, parts, messages, files or drafts.
--
-- Reverse: drop function public.external_screen(text);
-- drop function public.screen_key_status(uuid);
-- drop function public.revoke_screen_key(uuid);
-- drop function public.regenerate_screen_key(uuid);
-- drop table private.external_screen_keys;

create table if not exists private.external_screen_keys (
  org_id uuid primary key references public.organizations(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  version integer not null default 1 check (version > 0),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists external_screen_keys_created_by_idx on private.external_screen_keys(created_by);
alter table private.external_screen_keys enable row level security;
revoke all on private.external_screen_keys from public, anon, authenticated;

-- Creates or replaces the key. The token is returned this once.
create or replace function public.regenerate_screen_key(p_org uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_version integer;
begin
  if not private.is_member(p_org) or not private.can(p_org, 'administer') then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  insert into private.external_screen_keys as k (org_id, token_hash, created_by)
  values (p_org, encode(sha256(convert_to(v_token, 'utf8')), 'hex'), auth.uid())
  on conflict (org_id) do update set token_hash = excluded.token_hash,
    version = k.version + 1, created_by = excluded.created_by, created_at = now()
  returning k.version into v_version;
  return jsonb_build_object('token', v_token, 'version', v_version);
end $$;
revoke all on function public.regenerate_screen_key(uuid) from public, anon;
grant execute on function public.regenerate_screen_key(uuid) to authenticated;

create or replace function public.revoke_screen_key(p_org uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_member(p_org) or not private.can(p_org, 'administer') then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  delete from private.external_screen_keys where org_id = p_org;
  return found;
end $$;
revoke all on function public.revoke_screen_key(uuid) from public, anon;
grant execute on function public.revoke_screen_key(uuid) to authenticated;

-- For the settings screen: since when there is a key, never the hash.
create or replace function public.screen_key_status(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_member(p_org) or not private.can(p_org, 'administer') then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object('createdAt',
    (select k.created_at from private.external_screen_keys k where k.org_id = p_org));
end $$;
revoke all on function public.screen_key_status(uuid) from public, anon;
grant execute on function public.screen_key_status(uuid) to authenticated;

create or replace function public.external_screen(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_org uuid;
  v_zone text;
  v_today date;
  m record;
  v_active uuid;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('found', false);
  end if;
  select o.id, o.timezone into v_org, v_zone
    from private.external_screen_keys k join public.organizations o on o.id = k.org_id
   where k.token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex');
  if v_org is null then return jsonb_build_object('found', false); end if;
  v_today := (now() at time zone v_zone)::date;

  -- Main meetings only, like the church calendar. In this order: the one that is
  -- live (one nobody closed stops counting after a day); the next of today; the
  -- one that finished today, also when it was yesterday's and closed after
  -- midnight; and then by date.
  select c.* into m from (
    select mt.id, coalesce(r.title, mt.title) as title, r.id as revision_id, r.scheduled_start,
      l.status, l.active_block_id, l.started_at,
      coalesce(r.local_date, mt.date) as day,
      r.scheduled_start + make_interval(secs => coalesce((select sum(b.duration_seconds)
        from public.meeting_blocks b where b.revision_id = r.id and b.kind <> 'header'), 0)) as planned_end
    from public.meetings mt
    left join public.meeting_live_state l on l.meeting_id = mt.id
    join public.meeting_revisions r on r.id = coalesce(l.revision_id, mt.published_revision_id)
    where mt.org_id = v_org and mt.parent_meeting_id is null and mt.owner_team_id is null
      and (
        (l.status in ('running', 'interrupted') and l.started_at > now() - interval '24 hours')
        or (l.meeting_id is null and mt.status = 'published' and coalesce(r.local_date, mt.date) >= v_today)
        or (l.status = 'finished' and v_today in (coalesce(r.local_date, mt.date), (l.closed_at at time zone v_zone)::date)))
  ) c
  order by case
      when c.status in ('running', 'interrupted') then 0
      when c.status is null and c.day = v_today and c.planned_end > now() then 1
      when c.status = 'finished' then 2
      else 3 end,
    c.started_at desc nulls last, c.scheduled_start, c.id
  limit 1;

  if m.id is null then
    return jsonb_build_object('found', true, 'serverTime', clock_timestamp(), 'meeting', null, 'live', null);
  end if;
  -- A change applied during the live can turn the running activity into a header,
  -- which is not in the list: then nothing is active.
  select b.id into v_active from public.meeting_blocks b
   where b.id = m.active_block_id and b.revision_id = m.revision_id and b.kind <> 'header';
  return jsonb_build_object(
    'found', true,
    'serverTime', clock_timestamp(),
    'meeting', jsonb_build_object(
      'id', m.id, 'title', m.title, 'startsAt', m.scheduled_start, 'timezone', v_zone,
      'blocks', coalesce((
        select jsonb_agg(jsonb_build_object(
            'id', b.id,
            'name', case when b.kind = 'free' then 'Libre' else b.name end,
            'startsAt', m.scheduled_start + make_interval(secs => b.before),
            'durationSeconds', b.duration_seconds,
            -- Only what Música shared, as in the consultation view.
            'songs', coalesce((
              select jsonb_agg(jsonb_build_object('title', s.item ->> 'title', 'artist', s.item ->> 'artist')
                order by (s.item ->> 'position')::int, s.item ->> 'title')
              from public.repertoire_shared sh, jsonb_array_elements(sh.items) s(item)
              where sh.meeting_id = m.id and s.item ->> 'blockKey' = b.client_key::text), '[]'::jsonb)
          ) order by b.sort_order, b.id)
        from (
          select x.id, x.client_key, x.name, x.kind, x.duration_seconds, x.sort_order,
            coalesce(sum(x.duration_seconds) over (order by x.sort_order, x.id
              rows between unbounded preceding and 1 preceding), 0) as before
          from public.meeting_blocks x where x.revision_id = m.revision_id and x.kind <> 'header'
        ) b), '[]'::jsonb)),
    'live', case when m.status is not null then jsonb_build_object(
      'status', m.status,
      'activeBlockId', v_active,
      'blockStartedAt', (select e.actual_started_at from private.block_executions e where e.block_id = v_active),
      'startedAt', m.started_at) end);
end $$;
revoke all on function public.external_screen(text) from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.external_screen(text) to service_role;
  end if;
end $$;
