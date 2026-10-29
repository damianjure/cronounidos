-- U8 · Per-meeting repertoire and the «Compartir repertorio» copy.
-- Tables are deny-all for every API role: they are read and written only by
-- the SECURITY DEFINER functions below, which check who the caller is.
--   Música (any level) and Admin  -> full draft, chords and private notes
--   Multimedia (any level)        -> song + lyrics «en preparación», nothing else
--   rest of the meeting audience  -> the frozen shared copy (no chords, no notes)
-- Sharing is independent from publishing the program and locks once the live starts.

create table public.meeting_repertoire (
  meeting_id uuid primary key,
  org_id uuid not null,
  playlist_url text check (playlist_url is null or playlist_url ~ '^https://(open[.]spotify[.]com/playlist/[A-Za-z0-9]{22}|www[.]youtube[.]com/playlist[?]list=[-A-Za-z0-9_]{10,64})$'),
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete cascade
);
create table public.repertoire_items (
  meeting_id uuid not null,
  org_id uuid not null,
  song_id uuid not null,
  position integer not null check (position >= 0),
  block_key uuid not null,
  musical_key text check (musical_key is null or length(musical_key) between 1 and 12),
  primary key (meeting_id, song_id),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete cascade,
  foreign key (org_id, song_id) references public.songs(org_id, id)
);
create table public.repertoire_shared (
  meeting_id uuid primary key,
  org_id uuid not null,
  version integer not null check (version > 0),
  shared_by uuid references auth.users(id),
  shared_at timestamptz not null default now(),
  playlist_url text,
  items jsonb not null,
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete cascade
);
create index repertoire_items_song_idx on public.repertoire_items(song_id);
alter table public.meeting_repertoire enable row level security;
alter table public.repertoire_items enable row level security;
alter table public.repertoire_shared enable row level security;
revoke all on public.meeting_repertoire, public.repertoire_items, public.repertoire_shared from public, anon, authenticated;

create function private.meeting_locked(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.meeting_live_state where meeting_id = p_meeting)
      or exists(select 1 from public.meetings where id = p_meeting and status in ('finished','cancelled'))
$$;

-- Accounts that belong to the meeting: Admin and Producción, people assigned to
-- it, members of areas that staff it, and Multimedia (the material recipient).
create function private.meeting_audience(p_meeting uuid) returns table(user_id uuid)
language sql stable security definer set search_path = '' as $$
  with m as (select id, org_id from public.meetings where id = p_meeting)
  select distinct u.user_id from (
    select s.user_id from public.special_roles s, m where s.org_id = m.org_id and s.role in ('production','admin')
    union select g.subject_user_id from public.permission_grants g, m where g.org_id = m.org_id and g.permission = 'administer' and g.team_id is null
    union select p.user_id from public.assignments a join m on a.meeting_id = m.id
      join public.profiles p on p.person_id = a.person_id and p.org_id = m.org_id
      where a.status <> 'unavailable' and a.replaced_by_id is null
    union select r.user_id from public.area_roles r, m where r.org_id = m.org_id and r.team_id in (
      select a.team_id from public.assignments a where a.meeting_id = m.id and a.team_id is not null and a.status <> 'unavailable' and a.replaced_by_id is null
      union select q.team_id from public.meeting_required_positions q where q.meeting_id = m.id)
    union select r.user_id from public.area_roles r, m where r.org_id = m.org_id and r.team_id = private.area_team(m.org_id, 'multimedia') and r.level in ('responsible','collaborator')
  ) u
  join public.memberships ms on ms.user_id = u.user_id and ms.org_id = (select org_id from m) and ms.status = 'approved'
$$;
create function private.in_meeting_audience(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists(select 1 from private.meeting_audience(p_meeting) a where a.user_id = auth.uid())
$$;

-- A11/A39 · Hook for «a relevant Música change resets a Lista area to Pendiente».
-- The area-state model belongs to the Multimedia branch (meeting_area_state); it
-- replaces this body with create or replace. Until then nothing happens here.
create function private.on_music_relevant_change(p_org uuid, p_meeting uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  null;
end $$;
-- U9 replaces this: a song or lyrics change on these blocks sets Multimedia's
-- material back to «Nuevo». No-op until the material state exists.
create function private.on_material_input_changed(p_org uuid, p_meeting uuid, p_block_keys uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  null;
end $$;

create function private.repertoire_projection(p_meeting uuid, p_with_key boolean) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(
    jsonb_build_object('songId', i.song_id, 'title', s.title, 'artist', s.artist, 'lyrics', s.lyrics,
      'blockKey', i.block_key, 'position', i.position)
      || case when p_with_key then jsonb_build_object('key', i.musical_key) else '{}'::jsonb end
    order by i.position), '[]'::jsonb)
  from public.repertoire_items i join public.songs s on s.org_id = i.org_id and s.id = i.song_id
  where i.meeting_id = p_meeting
$$;

create function public.save_repertoire(p_meeting uuid, p_items jsonb, p_playlist text)
returns void language plpgsql security definer set search_path = '' as $$
declare m public.meetings; it jsonb; idx integer := 0; seen uuid[] := array[]::uuid[]; sid uuid; bkey uuid; k text;
        old_ids uuid[]; old_keys uuid[]; relevant boolean; touched uuid[];
begin
  select * into m from public.meetings where id = p_meeting for update;
  if m.id is null or not private.is_music_writer(m.org_id) then raise exception 'Forbidden'; end if;
  if private.meeting_locked(m.id) then raise exception 'Live started'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 60 then raise exception 'Invalid items'; end if;
  if p_playlist is not null and p_playlist !~ '^https://(open[.]spotify[.]com/playlist/[A-Za-z0-9]{22}|www[.]youtube[.]com/playlist[?]list=[-A-Za-z0-9_]{10,64})$' then raise exception 'Invalid playlist'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    sid := (it->>'songId')::uuid; bkey := (it->>'blockKey')::uuid; k := nullif(btrim(coalesce(it->>'key', '')), '');
    if not exists(select 1 from public.songs where id = sid and org_id = m.org_id and active) then raise exception 'Invalid song'; end if;
    if not exists(select 1 from public.meeting_blocks b join public.meeting_revisions r on r.id = b.revision_id where r.meeting_id = m.id and b.client_key = bkey) then raise exception 'Invalid block'; end if;
    if k is not null and length(k) > 12 then raise exception 'Invalid key'; end if;
    if sid = any(seen) then raise exception 'Duplicate song'; end if;
    seen := seen || sid;
  end loop;
  select coalesce(array_agg(song_id order by position), array[]::uuid[]), coalesce(array_agg(block_key order by position), array[]::uuid[])
    into old_ids, old_keys from public.repertoire_items where meeting_id = m.id;
  touched := old_keys;
  delete from public.repertoire_items where meeting_id = m.id;
  for it in select * from jsonb_array_elements(p_items) loop
    insert into public.repertoire_items(meeting_id, org_id, song_id, position, block_key, musical_key)
    values (m.id, m.org_id, (it->>'songId')::uuid, idx, (it->>'blockKey')::uuid, nullif(btrim(coalesce(it->>'key', '')), ''));
    touched := touched || (it->>'blockKey')::uuid;
    idx := idx + 1;
  end loop;
  insert into public.meeting_repertoire(meeting_id, org_id, playlist_url, updated_by) values (m.id, m.org_id, p_playlist, auth.uid())
  on conflict (meeting_id) do update set playlist_url = excluded.playlist_url, updated_by = excluded.updated_by, updated_at = now();
  -- Song set, order or block changed (keys, playlist and private notes are not relevant to other areas).
  relevant := old_ids is distinct from (select coalesce(array_agg(song_id order by position), array[]::uuid[]) from public.repertoire_items where meeting_id = m.id)
           or old_keys is distinct from (select coalesce(array_agg(block_key order by position), array[]::uuid[]) from public.repertoire_items where meeting_id = m.id);
  if relevant then
    perform private.on_material_input_changed(m.org_id, m.id, (select array_agg(distinct x) from unnest(touched) x));
  end if;
end $$;

create function public.share_repertoire(p_meeting uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; old public.repertoire_shared; fresh jsonb; ver integer; rep public.meeting_repertoire;
        added jsonb; removed jsonb; changed jsonb;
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
  insert into public.repertoire_shared(meeting_id, org_id, version, shared_by, playlist_url, items)
  values (m.id, m.org_id, ver, auth.uid(), rep.playlist_url, fresh)
  on conflict (meeting_id) do update set version = excluded.version, shared_by = excluded.shared_by, shared_at = now(), playlist_url = excluded.playlist_url, items = excluded.items;
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select m.org_id, a.user_id, m.id, 'repertoire_shared',
    jsonb_build_object('title', m.title, 'date', to_char(m.date, 'YYYY-MM-DD'), 'time', to_char(m.start_local_time, 'HH24:MI'),
      'reshared', old.meeting_id is not null, 'added', added, 'removed', removed, 'changed', changed)
  from private.meeting_audience(m.id) a where a.user_id <> auth.uid();
  perform private.on_music_relevant_change(m.org_id, m.id);
  return ver;
end $$;

create function public.get_repertoire(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; sh public.repertoire_shared; rep public.meeting_repertoire; draft jsonb; mm_team uuid; music_team uuid;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden'; end if;
  select * into sh from public.repertoire_shared where meeting_id = m.id;
  select * into rep from public.meeting_repertoire where meeting_id = m.id;
  music_team := private.area_team(m.org_id, 'music'); mm_team := private.area_team(m.org_id, 'multimedia');
  if private.can(m.org_id, 'administer') or private.area_level(m.org_id, music_team) is not null then
    return jsonb_build_object('scope', 'music', 'playlist', rep.playlist_url, 'locked', private.meeting_locked(m.id),
      'canWrite', private.is_music_writer(m.org_id), 'canShare', private.is_music_lead(m.org_id),
      'blocks', coalesce((select jsonb_agg(jsonb_build_object('blockKey', b.client_key, 'name', b.name) order by b.sort_order)
        from public.meeting_blocks b where b.revision_id = (select r.id from public.meeting_revisions r where r.meeting_id = m.id order by r.revision desc limit 1)), '[]'::jsonb),
      'sharedVersion', sh.version, 'sharedAt', sh.shared_at,
      'items', coalesce((select jsonb_agg(jsonb_build_object('songId', i.song_id, 'title', s.title, 'artist', s.artist, 'lyrics', s.lyrics,
          'blockKey', i.block_key, 'position', i.position, 'key', i.musical_key, 'chords', case when private.is_music_writer(m.org_id) then p.chords end, 'notes', case when private.is_music_writer(m.org_id) then p.notes end) order by i.position)
        from public.repertoire_items i join public.songs s on s.org_id = i.org_id and s.id = i.song_id
        left join public.song_private p on p.song_id = i.song_id where i.meeting_id = m.id), '[]'::jsonb));
  end if;
  if private.area_level(m.org_id, mm_team) is not null then
    draft := private.repertoire_projection(m.id, false);
    return jsonb_build_object('scope', 'multimedia', 'items', draft,
      'inPreparation', sh.meeting_id is null or (
        select coalesce(jsonb_agg(o - 'artist' order by (o->>'position')::int), '[]') from jsonb_array_elements(draft) o) is distinct from (
        select coalesce(jsonb_agg(o - 'key' - 'artist' order by (o->>'position')::int), '[]') from jsonb_array_elements(sh.items) o));
  end if;
  if private.in_meeting_audience(m.id) then
    return jsonb_build_object('scope', 'shared', 'shared', case when sh.meeting_id is null then null else
      jsonb_build_object('version', sh.version, 'sharedAt', sh.shared_at, 'playlist', sh.playlist_url, 'items', sh.items) end);
  end if;
  raise exception 'Forbidden';
end $$;

revoke all on function private.meeting_locked(uuid), private.meeting_audience(uuid), private.in_meeting_audience(uuid),
  private.on_music_relevant_change(uuid, uuid), private.on_material_input_changed(uuid, uuid, uuid[]), private.repertoire_projection(uuid, boolean) from public, anon;
grant execute on function private.meeting_locked(uuid), private.in_meeting_audience(uuid) to authenticated;
revoke all on function public.save_repertoire(uuid, jsonb, text), public.share_repertoire(uuid), public.get_repertoire(uuid) from public, anon;
grant execute on function public.save_repertoire(uuid, jsonb, text), public.share_repertoire(uuid), public.get_repertoire(uuid) to authenticated;
