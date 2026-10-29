-- QA fixes on A11 (Música change resets the affected areas).
-- 1. Re-sharing an identical repertoire must not reset anything.
-- 2. A reset area stays Pendiente until its Responsable or Admin sets it again
--    (set_area_state); closing unrelated tasks no longer flips it back to Lista.
-- 3. The Responsables of the areas that were reset get a notice with what changed.
-- Additive: new column, replaced functions with the same signatures.
alter table public.meeting_area_state add column review_pending boolean not null default false;

create or replace function private.recompute_area_state(p_org uuid, p_meeting uuid, p_team uuid, p_new_work boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare cur text; held boolean; req integer; req_done integer;
begin
  select state, review_pending into cur, held from public.meeting_area_state where meeting_id = p_meeting and team_id = p_team;
  cur := coalesce(cur, 'pending'); held := coalesce(held, false);
  select count(*) filter (where required), count(*) filter (where required and done)
    into req, req_done from public.area_tasks where meeting_id = p_meeting and team_id = p_team;
  if p_new_work and cur = 'not_involved' then cur := 'pending'; end if;
  -- A reset area waits for its Responsable (A11): no automatic promotion.
  if cur = 'pending' and req > 0 and req = req_done and not held then cur := 'ready';
  elsif cur = 'ready' and req > req_done then cur := 'pending';
  end if;
  insert into public.meeting_area_state(org_id, meeting_id, team_id, state, updated_by)
  values (p_org, p_meeting, p_team, cur, auth.uid())
  on conflict (meeting_id, team_id) do update
    set state = excluded.state, updated_by = excluded.updated_by, updated_at = now()
    where public.meeting_area_state.state is distinct from excluded.state;
end $$;

create or replace function public.set_area_state(p_meeting uuid, p_team uuid, p_state text) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.meetings;
begin
  m := private.open_meeting(p_meeting);
  if not exists(select 1 from public.teams where id = p_team and org_id = m.org_id)
    or not private.can_manage_area(m.org_id, p_team) then raise exception 'Forbidden'; end if;
  if p_state is null or p_state not in ('pending', 'ready', 'not_involved') then raise exception 'Invalid state'; end if;
  insert into public.meeting_area_state(org_id, meeting_id, team_id, state, updated_by, review_pending)
  values (m.org_id, m.id, p_team, p_state, auth.uid(), false)
  on conflict (meeting_id, team_id) do update
    set state = excluded.state, updated_by = excluded.updated_by, updated_at = now(), review_pending = false;
end $$;

-- Resets Música and Multimedia (A11/A39) and tells their Responsables what changed.
-- The 2-argument hook from 20261030110500 keeps working and delegates here.
create function private.on_music_relevant_change(p_org uuid, p_meeting uuid, p_payload jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare reset_teams uuid[];
begin
  with u as (
    update public.meeting_area_state s
    set state = 'pending', review_pending = true, updated_by = auth.uid(), updated_at = now()
    from public.teams t
    where s.meeting_id = p_meeting and s.org_id = p_org
      and t.id = s.team_id and t.org_id = s.org_id
      and t.area_key in ('music', 'multimedia')
      and s.state in ('ready', 'not_involved')
    returning s.team_id)
  select coalesce(array_agg(team_id), array[]::uuid[]) into reset_teams from u;
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select p_org, ar.user_id, m.id, 'area_reset',
    jsonb_build_object('title', m.title, 'date', to_char(m.date, 'YYYY-MM-DD'), 'team', t.name) || coalesce(p_payload, '{}'::jsonb)
  from public.area_roles ar
  join public.teams t on t.id = ar.team_id and t.org_id = ar.org_id
  join public.meetings m on m.id = p_meeting and m.org_id = p_org
  join public.memberships ms on ms.org_id = ar.org_id and ms.user_id = ar.user_id and ms.status = 'approved'
  where ar.org_id = p_org and ar.team_id = any(reset_teams) and ar.level = 'responsible'
    and ar.user_id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid);
end $$;
revoke all on function private.on_music_relevant_change(uuid, uuid, jsonb) from public, anon, authenticated;

create or replace function private.on_music_relevant_change(p_org uuid, p_meeting uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.on_music_relevant_change(p_org, p_meeting, '{}'::jsonb);
end $$;

create or replace function public.share_repertoire(p_meeting uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; old public.repertoire_shared; fresh jsonb; ver integer; rep public.meeting_repertoire;
        added jsonb; removed jsonb; changed jsonb; relevant boolean;
begin
  select * into m from public.meetings where id = p_meeting for update;
  if m.id is null or not private.is_music_lead(m.org_id) then raise exception 'Forbidden'; end if;
  if private.meeting_locked(m.id) then raise exception 'Live started'; end if;
  fresh := private.repertoire_projection(m.id, true);
  if jsonb_array_length(fresh) = 0 then raise exception 'Empty repertoire'; end if;
  select * into rep from public.meeting_repertoire where meeting_id = m.id;
  select * into old from public.repertoire_shared where meeting_id = m.id;
  ver := coalesce(old.version, 0) + 1;
  select coalesce(jsonb_agg(n->>'title' order by (n->>'position')::int), '[]') into added from jsonb_array_elements(fresh) n
    where old.meeting_id is null or not exists(select 1 from jsonb_array_elements(old.items) o where o->>'songId' = n->>'songId');
  select coalesce(jsonb_agg(o->>'title' order by (o->>'position')::int), '[]') into removed from jsonb_array_elements(coalesce(old.items, '[]')) o
    where not exists(select 1 from jsonb_array_elements(fresh) n where o->>'songId' = n->>'songId');
  select coalesce(jsonb_agg(n->>'title' order by (n->>'position')::int), '[]') into changed from jsonb_array_elements(fresh) n
    join jsonb_array_elements(coalesce(old.items, '[]')) o on o->>'songId' = n->>'songId'
    where (o->>'key') is distinct from (n->>'key') or (o->>'lyrics') is distinct from (n->>'lyrics')
       or (o->>'blockKey') is distinct from (n->>'blockKey') or (o->>'title') is distinct from (n->>'title');
  -- Anything that differs from the previous shared copy: songs, order, keys, lyrics or playlist.
  relevant := old.meeting_id is null or old.items is distinct from fresh or old.playlist_url is distinct from rep.playlist_url;
  insert into public.repertoire_shared(meeting_id, org_id, version, shared_by, playlist_url, items)
  values (m.id, m.org_id, ver, auth.uid(), rep.playlist_url, fresh)
  on conflict (meeting_id) do update set version = excluded.version, shared_by = excluded.shared_by, shared_at = now(), playlist_url = excluded.playlist_url, items = excluded.items;
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select m.org_id, a.user_id, m.id, 'repertoire_shared',
    jsonb_build_object('title', m.title, 'date', to_char(m.date, 'YYYY-MM-DD'), 'time', to_char(m.start_local_time, 'HH24:MI'),
      'reshared', old.meeting_id is not null, 'added', added, 'removed', removed, 'changed', changed)
  from private.meeting_audience(m.id) a where a.user_id <> auth.uid();
  if relevant then
    perform private.on_music_relevant_change(m.org_id, m.id,
      jsonb_build_object('added', added, 'removed', removed, 'changed', changed,
        'playlistChanged', old.meeting_id is not null and old.playlist_url is distinct from rep.playlist_url));
  end if;
  return ver;
end $$;
