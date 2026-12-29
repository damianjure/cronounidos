-- One list of songs per meeting: the Setlist (owner, 29/12/2026, step 8).
--
-- 1. Reading joins both sources. Meetings whose songs live only in the programme
--    (block_songs) show them in the Setlist and in Material without anything
--    being copied: private.setlist_items reads the Setlist plus the programme
--    songs that are not in it. Nothing stored is rewritten by this migration.
--    The first time somebody SAVES the Setlist of a meeting, the joined list is
--    what gets saved and the meeting enters private.setlist_adopted; from there
--    on only the Setlist counts, so a removed song does not come back. The rows
--    of block_songs are never touched.
--    Only who loads reads the songs of a draft programme; for everybody else the
--    programme's songs are the ones of the PUBLISHED revision.
--    While the programme still adds songs, the version of the Setlist is a number
--    made from them: a screen opened before this migration, or before somebody
--    changed those songs, is refused instead of dropping them silently.
-- 2. Who loads: Música and Admin as until now, and the Responsable of the
--    programme team (Coordinador) while Música has no Responsable with an
--    account. Chords and internal notes stay in Música.
-- 3. "In which part it is played" lives in the Setlist (part_client_key). A
--    client that does not know it sends no partKey and the stored one is kept.
-- 4. Copying a meeting copies no songs. The option is still accepted.
-- 5. setlist_songs: the songs per meeting, for the screens that count or list
--    where a song was used. Only of the meetings the person may read.
-- 6. The Setlist holds each song once. One the published programme plays in two
--    activities is still shown in both (private.setlist_repeats).
-- 7. An advance repertoire shares only its own songs.
--
-- The code published today keeps working with it, so it goes before the code.
--
-- Reverse (data stays): put back the previous body of every function below (last
-- definition before this file) and then
--   drop function public.setlist_songs(uuid, uuid[], uuid[]);
--   drop function private.adopt_program_songs(uuid);
--   drop function private.setlist_version(uuid);
--   drop function private.setlist_repeats_json(uuid, boolean, jsonb);
--   drop function private.setlist_repeats(uuid, boolean);
--   drop function private.setlist_settled(uuid);
--   drop function private.meetings_with_song(uuid, uuid);
--   drop function private.setlist_items(uuid, boolean);
--   drop function private.setlist_revision(uuid, boolean);
--   drop function private.can_load_setlist(uuid);
--   alter table public.repertoire_items drop column part_client_key;
--   drop table private.setlist_adopted;

alter table public.repertoire_items add column if not exists part_client_key uuid;
create table if not exists private.setlist_adopted (
  meeting_id uuid primary key references public.meetings(id) on delete cascade,
  adopted_at timestamptz not null default now()
);
alter table private.setlist_adopted enable row level security;
revoke all on private.setlist_adopted from public, anon, authenticated;
comment on column public.repertoire_items.part_client_key is 'Part of the activity the song belongs to (block_parts.client_key); null or unknown = the whole activity.';
comment on table private.setlist_adopted is 'Meetings whose Setlist was saved after joining the programme songs: only repertoire_items counts.';

create or replace function private.can_load_setlist(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.is_music_writer(p_org)
    or (private.is_member(p_org) and private.is_program_responsible(p_org)
      and not private.team_has_responsible(p_org, private.area_team(p_org, 'music'))), false)
$$;

-- The programme's songs that still count for a meeting: of the last revision for
-- who loads (p_draft), of the published one for everybody else.
create or replace function private.setlist_revision(p_meeting uuid, p_draft boolean) returns uuid
language sql stable security definer set search_path = '' as $$
  select case when p_draft then (select r.id from public.meeting_revisions r where r.meeting_id = p_meeting order by r.revision desc limit 1)
    else (select m.published_revision_id from public.meetings m where m.id = p_meeting) end
$$;

-- The Setlist everybody reads: its own rows and, until it is saved, the songs
-- loaded in the programme that are not in it.
create or replace function private.setlist_items(p_meeting uuid, p_draft boolean)
returns table(meeting_id uuid, org_id uuid, song_id uuid, "position" integer, block_key uuid, musical_key text, part_client_key uuid)
language sql stable security definer set search_path = '' as $$
  with program as (
    select distinct on (bs.song_id) bs.org_id, bs.song_id, b.client_key, bs.part_client_key,
        nullif(left(btrim(coalesce(bs.musical_key, '')), 12), '') as musical_key, b.sort_order as block_order, bs.sort_order
      from public.meeting_blocks b
      join public.block_songs bs on bs.block_id = b.id and bs.org_id = b.org_id
     where b.revision_id = private.setlist_revision(p_meeting, p_draft)
       and not exists (select 1 from private.setlist_adopted d where d.meeting_id = p_meeting)
     order by bs.song_id, b.sort_order, bs.sort_order, bs.id
  )
  select i.meeting_id, i.org_id, i.song_id, i.position, i.block_key, i.musical_key,
      coalesce(i.part_client_key, (select p.part_client_key from program p where p.song_id = i.song_id and p.client_key = i.block_key))
    from public.repertoire_items i where i.meeting_id = p_meeting
  union all
  select p_meeting, p.org_id, p.song_id,
      ((select coalesce(max(i.position) + 1, 0) from public.repertoire_items i where i.meeting_id = p_meeting)
        + row_number() over (order by p.block_order, p.sort_order, p.song_id) - 1)::integer,
      p.client_key, p.musical_key, p.part_client_key
    from program p
   where not exists (select 1 from public.repertoire_items i where i.meeting_id = p_meeting and i.song_id = p.song_id)
$$;

-- The version who loads has to send back: the stored one or, while the programme
-- still adds songs, a number made from them (far above any stored version).
create or replace function private.setlist_version(p_meeting uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select 1000000000 + (hashtextextended(string_agg(s.song_id::text || s.block_key::text, ',' order by s.song_id)
        || coalesce((select r.version from public.meeting_repertoire r where r.meeting_id = p_meeting), 0)::text, 0) & 1073741823)::integer
      from private.setlist_items(p_meeting, true) s
     where not exists (select 1 from public.repertoire_items i where i.meeting_id = p_meeting and i.song_id = s.song_id)
    having count(*) > 0),
    (select r.version from public.meeting_repertoire r where r.meeting_id = p_meeting), 0)
$$;

-- Settled: Música saved the joined list and shared it. The programme's own songs
-- are not shown any more, in any activity.
create or replace function private.setlist_settled(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.setlist_adopted d join public.repertoire_shared s on s.meeting_id = d.meeting_id where d.meeting_id = p_meeting)
$$;

-- A song the programme plays in two activities: the Setlist keeps it in one
-- (block_key) and it is shown in the other (also_key) too, while it is there.
create or replace function private.setlist_repeats(p_meeting uuid, p_draft boolean)
returns table(song_id uuid, block_key uuid, also_key uuid)
language sql stable security definer set search_path = '' as $$
  with placed as (
    select distinct bs.song_id, b.client_key
      from public.meeting_blocks b join public.block_songs bs on bs.block_id = b.id and bs.org_id = b.org_id
     where b.revision_id = private.setlist_revision(p_meeting, p_draft)
  )
  select a.song_id, a.client_key, o.client_key from placed a join placed o on o.song_id = a.song_id and o.client_key <> a.client_key
$$;
-- p_shared: what Música shared, for who may know only that; null = every song.
create or replace function private.setlist_repeats_json(p_meeting uuid, p_draft boolean, p_shared jsonb default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when count(*) = 0 then '{}'::jsonb else jsonb_build_object('repeats', jsonb_agg(
      jsonb_build_object('songId', r.song_id, 'blockKey', r.block_key, 'alsoIn', r.also_key))) end
    from private.setlist_repeats(p_meeting, p_draft) r
   where p_shared is null or p_shared @> jsonb_build_array(jsonb_build_object('songId', r.song_id))
$$;

-- The meetings where a song is, for what happens when its lyrics or title change.
create or replace function private.meetings_with_song(p_org uuid, p_song uuid)
returns table(meeting_id uuid, block_key uuid)
language sql stable security definer set search_path = '' as $$
  select i.meeting_id, i.block_key from public.repertoire_items i where i.org_id = p_org and i.song_id = p_song
  union
  select m.id, s.block_key
    from public.meetings m cross join lateral private.setlist_items(m.id, false) s
   where m.org_id = p_org and s.song_id = p_song
     and exists (select 1 from public.meeting_blocks b join public.block_songs bs on bs.block_id = b.id
       where b.revision_id = m.published_revision_id and bs.song_id = p_song)
$$;

-- Called by the actions of who loads (save, voices, share): keeps in the Setlist
-- what it was showing, voices included, and stops reading the programme. The
-- activities whose songs are new for Multimedia are told as in any other change.
create or replace function private.adopt_program_songs(p_meeting uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; keys uuid[]; before jsonb; changed uuid[];
begin
  if exists (select 1 from private.setlist_adopted d where d.meeting_id = p_meeting) then return; end if;
  select * into m from public.meetings where id = p_meeting;
  select array_agg(distinct s.block_key) into keys from private.setlist_items(m.id, true) s
   where not exists (select 1 from public.repertoire_items i where i.meeting_id = m.id and i.song_id = s.song_id);
  select jsonb_object_agg(k, private.material_fingerprint(m.id, k)) into before from unnest(keys) k;
  insert into public.meeting_song_leads(org_id, meeting_id, song_id, position, person_id, created_by)
  select distinct on (bs.song_id) m.org_id, m.id, bs.song_id, 0, bs.lead_person_id, auth.uid()
    from public.meeting_blocks b join public.block_songs bs on bs.block_id = b.id and bs.org_id = b.org_id
   where b.revision_id = private.setlist_revision(m.id, true)
     and bs.lead_person_id is not null
     and not exists (select 1 from public.meeting_song_leads l where l.meeting_id = m.id and l.song_id = bs.song_id)
   order by bs.song_id, b.sort_order, bs.sort_order, bs.id;
  insert into public.repertoire_items(meeting_id, org_id, song_id, position, block_key, musical_key, part_client_key)
  select s.meeting_id, s.org_id, s.song_id, s.position, s.block_key, s.musical_key, s.part_client_key
    from private.setlist_items(m.id, true) s
  on conflict (meeting_id, song_id) do update set part_client_key = excluded.part_client_key
    where public.repertoire_items.part_client_key is distinct from excluded.part_client_key;
  insert into private.setlist_adopted(meeting_id) values (m.id) on conflict do nothing;
  -- An activity Multimedia already prepared with these same songs stays prepared.
  select array_agg(k) into changed from unnest(keys) k
   where not exists (select 1 from public.material_state t where t.meeting_id = m.id and t.block_key = k)
      or before ->> k::text is distinct from private.material_fingerprint(m.id, k);
  if changed is not null then perform private.on_material_input_changed(m.org_id, m.id, changed); end if;
end $$;

revoke all on function private.can_load_setlist(uuid), private.setlist_revision(uuid, boolean),
  private.setlist_items(uuid, boolean), private.setlist_version(uuid), private.setlist_settled(uuid),
  private.setlist_repeats(uuid, boolean), private.setlist_repeats_json(uuid, boolean, jsonb), private.meetings_with_song(uuid, uuid),
  private.adopt_program_songs(uuid) from public, anon, authenticated;
grant execute on function private.can_load_setlist(uuid) to authenticated;



-- Who loads: songs and lyrics of the library too, so a new song can be added.

CREATE OR REPLACE FUNCTION private.is_library_writer(p_org uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(private.can_load_setlist(p_org)
    or (private.is_member(p_org)
      and private.area_level(p_org, private.area_team(p_org, 'multimedia')) in ('responsible','collaborator')), false)
$function$;


-- Reading the Setlist.

CREATE OR REPLACE FUNCTION public.get_repertoire(p_meeting uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; sh public.repertoire_shared; rep public.meeting_repertoire; draft jsonb;
  mm_team uuid; music_team uuid; sound_team uuid; stream_team uuid;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting);
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  select * into sh from public.repertoire_shared where meeting_id = m.id;
  select * into rep from public.meeting_repertoire where meeting_id = m.id;
  music_team := private.area_team(m.org_id, 'music'); mm_team := private.area_team(m.org_id, 'multimedia');
  sound_team := private.area_team(m.org_id, 'sound'); stream_team := private.area_team(m.org_id, 'sound_stream');
  if private.can(m.org_id, 'administer') or private.area_level(m.org_id, music_team) is not null or private.can_load_setlist(m.org_id) then
    return jsonb_build_object('scope', 'music', 'version', case when private.can_load_setlist(m.org_id) then private.setlist_version(m.id) else coalesce(rep.version, 0) end, 'playlist', rep.playlist_url, 'locked', private.meeting_locked(m.id),
      'canWrite', private.can_load_setlist(m.org_id), 'canShare', private.can_load_setlist(m.org_id),
      -- Chords and internal notes stay in Música.
      'canPrivate', private.is_music_writer(m.org_id), 'programSongs', not exists (select 1 from private.setlist_adopted d where d.meeting_id = m.id),
      'blocks', coalesce((select jsonb_agg(jsonb_build_object('blockKey', b.client_key, 'name', b.name,
          'parts', coalesce((select jsonb_agg(jsonb_build_object('key', bp.client_key, 'title', bp.title) order by bp.sort_order, bp.id)
            from public.block_parts bp where bp.block_id = b.id), '[]'::jsonb)) order by b.sort_order)
        from public.meeting_blocks b where b.revision_id = (select r.id from public.meeting_revisions r where r.meeting_id = m.id order by r.revision desc limit 1)), '[]'::jsonb),
      'sharedVersion', sh.version, 'sharedAt', sh.shared_at,
      'items', coalesce((select jsonb_agg(jsonb_build_object('songId', i.song_id, 'title', s.title, 'artist', s.artist, 'lyrics', private.item_lyrics(m.id, i.song_id, s.lyrics),
          'blockKey', i.block_key, 'position', i.position, 'key', i.musical_key, 'chords', case when private.is_music_writer(m.org_id) then p.chords end, 'chordsKey', case when private.is_music_writer(m.org_id) then p.chords_key end, 'notes', case when private.is_music_writer(m.org_id) then p.notes end)
          || case when i.part_client_key is null then '{}'::jsonb else jsonb_build_object('partKey', i.part_client_key) end order by i.position)
        from private.setlist_items(m.id, private.can_load_setlist(m.org_id)) i join public.songs s on s.org_id = i.org_id and s.id = i.song_id
        left join public.song_private p on p.song_id = i.song_id where i.meeting_id = m.id), '[]'::jsonb)) || private.setlist_repeats_json(m.id, private.can_load_setlist(m.org_id));
  end if;
  if private.area_level(m.org_id, sound_team) is not null then
    return jsonb_build_object('scope', 'sound', 'playlist', rep.playlist_url, 'items', coalesce((
      select jsonb_agg(jsonb_build_object('songId', i.song_id, 'title', s.title, 'artist', s.artist, 'lyrics', private.item_lyrics(m.id, i.song_id, s.lyrics),
        'blockKey', i.block_key, 'position', i.position, 'key', i.musical_key, 'chords', p.chords, 'chordsKey', p.chords_key,
        'spotifyUrl', s.spotify_url, 'youtubeUrl', s.youtube_url) order by i.position)
      from private.setlist_items(m.id, false) i join public.songs s on s.org_id = i.org_id and s.id = i.song_id
      left join public.song_private p on p.song_id = i.song_id where i.meeting_id = m.id), '[]'::jsonb)) || private.setlist_repeats_json(m.id, false);
  end if;
  if private.area_level(m.org_id, stream_team) is not null then
    return jsonb_build_object('scope', 'sound_stream', 'playlist', rep.playlist_url, 'items', coalesce((
      select jsonb_agg(jsonb_build_object('songId', i.song_id, 'title', s.title, 'artist', s.artist, 'lyrics', private.item_lyrics(m.id, i.song_id, s.lyrics),
        'blockKey', i.block_key, 'position', i.position, 'key', i.musical_key,
        'spotifyUrl', s.spotify_url, 'youtubeUrl', s.youtube_url) order by i.position)
      from private.setlist_items(m.id, false) i join public.songs s on s.org_id = i.org_id and s.id = i.song_id
      where i.meeting_id = m.id), '[]'::jsonb)) || private.setlist_repeats_json(m.id, false);
  end if;
  if private.area_level(m.org_id, mm_team) is not null then
    draft := private.repertoire_projection(m.id, false);
    return jsonb_build_object('scope', 'multimedia', 'playlist', rep.playlist_url, 'items', private.repertoire_with_links(draft, m.org_id),
      'inPreparation', sh.meeting_id is null or (
        select coalesce(jsonb_agg(o - 'artist' order by (o->>'position')::int), '[]') from jsonb_array_elements(draft) o) is distinct from (
        select coalesce(jsonb_agg(o - 'key' - 'artist' order by (o->>'position')::int), '[]') from jsonb_array_elements(sh.items) o)) || private.setlist_repeats_json(m.id, false, coalesce(sh.items, '[]'));
  end if;
  if private.in_meeting_audience(m.id) then
    return jsonb_build_object('scope', 'shared', 'programSongs', not exists (select 1 from private.setlist_adopted d where d.meeting_id = m.id), 'shared', case when sh.meeting_id is null then null else
      jsonb_build_object('version', sh.version, 'sharedAt', sh.shared_at, 'playlist', sh.playlist_url, 'items', sh.items) end) || private.setlist_repeats_json(m.id, false, coalesce(sh.items, '[]'));
  end if;
  raise exception 'Forbidden' using errcode = '42501';
end $function$;

CREATE OR REPLACE FUNCTION private.repertoire_projection(p_meeting uuid, p_with_key boolean)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(
    jsonb_build_object('songId', i.song_id, 'title', s.title, 'artist', s.artist, 'lyrics', private.item_lyrics(p_meeting, i.song_id, s.lyrics),
      'blockKey', i.block_key, 'position', i.position)
      || case when p_with_key then jsonb_build_object('key', i.musical_key) else '{}'::jsonb end
      || case when i.part_client_key is null then '{}'::jsonb else jsonb_build_object('partKey', i.part_client_key) end
    order by i.position), '[]'::jsonb)
  from private.setlist_items(p_meeting, false) i join public.songs s on s.org_id = i.org_id and s.id = i.song_id
  where i.meeting_id = p_meeting
$function$;

CREATE OR REPLACE FUNCTION private.repertoire_snapshot(p_meeting uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('songId', i.song_id, 'blockKey', i.block_key, 'key', i.musical_key)
      || case when i.part_client_key is null then '{}'::jsonb else jsonb_build_object('partKey', i.part_client_key) end
      order by i.position, i.song_id), '[]'::jsonb)
    from private.setlist_items(p_meeting, true) i where i.meeting_id = p_meeting
$function$;


-- Material: the same list.

CREATE OR REPLACE FUNCTION public.get_material(p_meeting uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; rv uuid;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting);
  if m.id is null or not private.is_member(m.org_id)
    or not (private.can(m.org_id, 'administer') or private.is_production(m.org_id) or private.is_multimedia_member(m.org_id)) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  select id into rv from public.meeting_revisions where meeting_id = m.id order by revision desc limit 1;
  return jsonb_build_object('locked', private.meeting_locked(m.id), 'blocks', coalesce((
    select jsonb_agg(jsonb_build_object('blockKey', b.client_key, 'name', b.name, 'position', b.sort_order,
      'contentVersion', private.material_fingerprint(m.id,b.client_key), 'state', coalesce(st.state, 'new'), 'preparedBy', st.prepared_by, 'preparedAt', st.prepared_at,
      'songs', coalesce((select jsonb_agg(jsonb_build_object('songId', s.id, 'title', s.title, 'lyrics', private.item_lyrics(m.id, s.id, s.lyrics)) order by i.position)
         from private.setlist_items(m.id, false) i join public.songs s on s.org_id = i.org_id and s.id = i.song_id
         where i.meeting_id = m.id and i.block_key = b.client_key), '[]'::jsonb),
      'notes', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'title', n.title, 'lyrics', n.lyrics, 'byProduction', n.by_production) order by n.created_at)
         from public.material_notes n where n.meeting_id = m.id and n.block_key = b.client_key), '[]'::jsonb))
      order by b.sort_order)
    from public.meeting_blocks b
    left join public.material_state st on st.meeting_id = m.id and st.block_key = b.client_key
    where b.revision_id = rv and (st.block_key is not null
      or exists(select 1 from private.setlist_items(m.id, false) i where i.meeting_id = m.id and i.block_key = b.client_key)
      or exists(select 1 from public.material_notes n where n.meeting_id = m.id and n.block_key = b.client_key))), '[]'::jsonb));
end $function$;

CREATE OR REPLACE FUNCTION private.material_fingerprint(p_meeting uuid, p_block uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select md5(jsonb_build_object(
    'songs',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'title',s.title,'lyrics',private.item_lyrics(p_meeting,s.id,s.lyrics)) order by i.position,i.song_id)
      from private.setlist_items(p_meeting, false) i join public.songs s on s.id=i.song_id and s.org_id=i.org_id
      where i.meeting_id=p_meeting and i.block_key=p_block),'[]'::jsonb),
    'notes',coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'title',n.title,'lyrics',n.lyrics) order by n.created_at,n.id)
      from public.material_notes n where n.meeting_id=p_meeting and n.block_key=p_block),'[]'::jsonb),
    'links',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'label',l.label,'url',l.url) order by l.id)
      from public.block_links l where l.meeting_id=p_meeting and l.block_key=p_block and l.area in ('multimedia','production')),'[]'::jsonb)
  )::text)
$function$;

CREATE OR REPLACE FUNCTION public.meeting_content_by_team(p_meeting uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; rv uuid;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.is_member(m.org_id) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  -- Misma audiencia que get_material: sin permiso de contenido no hay estado.
  if not (private.can(m.org_id, 'administer') or private.is_production(m.org_id)
          or private.is_multimedia_member(m.org_id)) then
    return '[]'::jsonb;
  end if;
  select id into rv from public.meeting_revisions
   where meeting_id = m.id order by revision desc limit 1;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'teamId', t.id,
      'songs', (select count(*) from private.setlist_items(m.id, false) i
                 join public.meeting_blocks b on b.revision_id = rv and b.team_id = t.id
                                              and b.client_key = i.block_key
                where i.meeting_id = m.id),
      'material', case
        when not exists(select 1 from public.material_state st
                          join public.meeting_blocks b on b.revision_id = rv and b.team_id = t.id
                                                       and b.client_key = st.block_key
                         where st.meeting_id = m.id) then 'none'
        when exists(select 1 from public.material_state st
                      join public.meeting_blocks b on b.revision_id = rv and b.team_id = t.id
                                                   and b.client_key = st.block_key
                     where st.meeting_id = m.id and st.state <> 'prepared') then 'pending'
        else 'prepared' end
    ) order by t.name)
    from public.teams t
    where t.org_id = m.org_id and t.active
      and exists(select 1 from public.meeting_blocks b where b.revision_id = rv and b.team_id = t.id)
  ), '[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.mark_material_prepared(p_meeting uuid, p_block uuid, p_expected_content text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings;
begin
  select * into m from public.meetings where id=p_meeting and private.rehearsal_ok(p_meeting) for update;
  if m.id is null or not private.is_multimedia_writer(m.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if private.meeting_locked(m.id) then raise exception 'Live started' using errcode = 'CU407'; end if;
  -- The programme's songs reach Material without having told it: say it is new.
  insert into public.material_state(meeting_id, block_key, org_id, state)
  select m.id, p_block, m.org_id, 'new' where exists (select 1 from private.setlist_items(m.id, false) i where i.block_key = p_block)
  on conflict do nothing;
  -- Input invalidation takes this same row lock (including lyrics triggers).
  -- Compare after obtaining it so a change committed while waiting is seen.
  perform 1 from public.material_state where meeting_id=m.id and block_key=p_block for update;
  if not found then raise exception 'No material' using errcode = 'CU416'; end if;
  if p_expected_content is null or p_expected_content is distinct from private.material_fingerprint(m.id,p_block) then
    raise exception 'Material version conflict' using errcode='CU402';
  end if;
  perform private.mark_material_prepared(p_meeting,p_block);
end $function$;


-- Writing the Setlist.

CREATE OR REPLACE FUNCTION public.save_repertoire(p_meeting uuid, p_items jsonb, p_playlist text, p_expected_version integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare had boolean; before_items jsonb; before_playlist text; after_items jsonb; after_playlist text;
begin
  if auth.uid() is null or not exists (select 1 from public.meetings m where m.id = p_meeting and private.can_load_setlist(m.org_id)) then raise exception 'Forbidden' using errcode = '42501'; end if;
  perform 1 from public.meetings where id = p_meeting for update;
  select r.playlist_url, true into before_playlist, had from public.meeting_repertoire r where r.meeting_id = p_meeting;
  before_items := private.repertoire_snapshot(p_meeting);
  if had is not true and before_items = '[]'::jsonb then before_items := null; end if;

  perform private.save_repertoire_versioned(p_meeting, p_items, p_playlist, p_expected_version);

  after_items := private.repertoire_snapshot(p_meeting);
  select r.playlist_url into after_playlist from public.meeting_repertoire r where r.meeting_id = p_meeting;
  if before_items is not distinct from after_items and before_playlist is not distinct from after_playlist then return; end if;
  insert into private.repertoire_history(org_id, meeting_id, changed_by, previous_items, previous_playlist, new_items, new_playlist)
  select m.org_id, m.id, auth.uid(), before_items, before_playlist, after_items, after_playlist
    from public.meetings m where m.id = p_meeting;
  delete from private.repertoire_history where meeting_id = p_meeting and id not in (
    select h.id from private.repertoire_history h where h.meeting_id = p_meeting order by h.seq desc limit 10);
end $function$;

CREATE OR REPLACE FUNCTION private.save_repertoire_versioned(p_meeting uuid, p_items jsonb, p_playlist text, p_expected_version integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; current_version integer;
begin
  select * into m from public.meetings where id=p_meeting and private.rehearsal_ok(p_meeting) for update;
  if m.id is null or not private.can_load_setlist(m.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  select version into current_version from public.meeting_repertoire where meeting_id=m.id;
  current_version := coalesce(current_version,0);
  if p_expected_version is null or private.setlist_version(m.id)<>p_expected_version then
    raise exception 'Repertoire version conflict' using errcode='CU401';
  end if;
  perform private.save_repertoire(p_meeting,p_items,p_playlist);
  update public.meeting_repertoire set version=current_version+1 where meeting_id=m.id;
end $function$;

CREATE OR REPLACE FUNCTION private.save_repertoire(p_meeting uuid, p_items jsonb, p_playlist text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; it jsonb; idx integer := 0; seen uuid[] := array[]::uuid[]; sid uuid; bkey uuid; k text;
        old_ids uuid[]; old_keys uuid[]; relevant boolean; touched uuid[]; old_parts jsonb; part uuid;
begin
  select * into m from public.meetings where id = p_meeting for update;
  if m.id is null or not private.can_load_setlist(m.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if private.meeting_locked(m.id) then raise exception 'Live started' using errcode = 'CU407'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 60 then raise exception 'Invalid items'; end if;
  if p_playlist is not null and p_playlist !~ '^https://(open[.]spotify[.]com/playlist/[A-Za-z0-9]{22}|www[.]youtube[.]com/playlist[?]list=[-A-Za-z0-9_]{10,64})$' then raise exception 'Invalid playlist' using errcode = 'CU413'; end if;
  perform private.adopt_program_songs(m.id);
  select coalesce(jsonb_object_agg(i.song_id, jsonb_build_object('block', i.block_key, 'part', i.part_client_key)), '{}'::jsonb)
    into old_parts from public.repertoire_items i where i.meeting_id = m.id;
  for it in select * from jsonb_array_elements(p_items) loop
    sid := (it->>'songId')::uuid; bkey := (it->>'blockKey')::uuid; k := nullif(btrim(coalesce(it->>'key', '')), '');
    -- A song already in the list may stay even if the library retired it.
    if not exists(select 1 from public.songs where id = sid and org_id = m.org_id and (active or old_parts ? id::text)) then raise exception 'Invalid song'; end if;
    if not exists(select 1 from public.meeting_blocks b join public.meeting_revisions r on r.id = b.revision_id where r.meeting_id = m.id and b.client_key = bkey) then raise exception 'Invalid block'; end if;
    if k is not null and length(k) > 12 then raise exception 'Invalid key' using errcode = 'CU409'; end if;
    if sid = any(seen) then raise exception 'Duplicate song' using errcode = 'CU418'; end if;
    seen := seen || sid;
  end loop;
  select coalesce(array_agg(song_id order by position), array[]::uuid[]), coalesce(array_agg(block_key order by position), array[]::uuid[])
    into old_ids, old_keys from public.repertoire_items where meeting_id = m.id;
  touched := old_keys;
  delete from public.repertoire_items where meeting_id = m.id;
  for it in select * from jsonb_array_elements(p_items) loop
    -- Without partKey the stored part stays; one that is not of the activity is none.
    part := case when it ? 'partKey' then (it->>'partKey')::uuid
      when old_parts->(it->>'songId')->>'block' = it->>'blockKey' then (old_parts->(it->>'songId')->>'part')::uuid end;
    if part is not null and not exists(select 1 from public.block_parts bp join public.meeting_blocks b on b.id = bp.block_id
        where bp.client_key = part and b.client_key = (it->>'blockKey')::uuid
          and b.revision_id = (select r.id from public.meeting_revisions r where r.meeting_id = m.id order by r.revision desc limit 1)) then part := null; end if;
    insert into public.repertoire_items(meeting_id, org_id, song_id, position, block_key, musical_key, part_client_key)
    values (m.id, m.org_id, (it->>'songId')::uuid, idx, (it->>'blockKey')::uuid, nullif(btrim(coalesce(it->>'key', '')), ''), part);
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
end $function$;

CREATE OR REPLACE FUNCTION public.undo_repertoire(p_meeting uuid, p_entry uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; h private.repertoire_history; cur_playlist text; cur_version integer;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting) for update;
  if auth.uid() is null or m.id is null or not private.can_load_setlist(m.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  select * into h from private.repertoire_history where id = p_entry and meeting_id = m.id;
  if h.id is null then raise exception 'Invalid entry'; end if;
  select r.playlist_url, r.version into cur_playlist, cur_version from public.meeting_repertoire r where r.meeting_id = m.id;
  if h.id is distinct from (select x.id from private.repertoire_history x where x.meeting_id = m.id order by x.seq desc limit 1)
     or private.repertoire_snapshot(m.id) is distinct from h.new_items
     or cur_playlist is distinct from h.new_playlist then
    raise exception 'Repertoire changed since' using errcode = 'CU403';
  end if;
  if h.previous_items is null then raise exception 'Nothing to undo' using errcode = 'CU417'; end if;

  -- An entry without a part means it had none: say it, or the current one stays.
  perform public.save_repertoire(m.id, (select coalesce(jsonb_agg(jsonb_build_object('partKey', null) || e.item order by e.n), '[]'::jsonb)
    from jsonb_array_elements(h.previous_items) with ordinality e(item, n)), h.previous_playlist, private.setlist_version(m.id));

  update private.repertoire_history set undoes_id = h.id
   where id = (select x.id from private.repertoire_history x where x.meeting_id = m.id order by x.seq desc limit 1);
  update private.music_change_events set kind = 'repertoire_undone'
   where txid = txid_current() and org_id = m.org_id and meeting_id = m.id and kind = 'repertoire_saved';
end $function$;


-- An advance repertoire shares its own songs, not the ones the programme adds.

CREATE OR REPLACE FUNCTION private.share_advance(p_meeting uuid, p_actor uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; rep public.meeting_repertoire; fresh jsonb;
begin
  select * into m from public.meetings where id = p_meeting;
  if exists (select 1 from public.repertoire_shared where meeting_id = m.id) then return; end if;
  select coalesce(jsonb_agg(o order by (o ->> 'position')::int), '[]'::jsonb) into fresh
    from jsonb_array_elements(private.repertoire_projection(m.id, true)) o
   where exists (select 1 from public.repertoire_items i where i.meeting_id = m.id and i.song_id = (o ->> 'songId')::uuid)
     and exists (select 1 from public.advance_repertoires a, jsonb_array_elements(a.items) x
       where a.meeting_id = m.id and a.status in ('linked', 'partial') and x ->> 'songId' = o ->> 'songId');
  if jsonb_array_length(fresh) = 0 then raise exception 'Empty repertoire' using errcode = 'CU415'; end if;
  select * into rep from public.meeting_repertoire where meeting_id = m.id;
  insert into public.repertoire_shared(meeting_id, org_id, version, shared_by, playlist_url, items)
  values (m.id, m.org_id, 1, p_actor, rep.playlist_url, fresh);
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select m.org_id, a.user_id, m.id, 'repertoire_shared',
    jsonb_build_object('title', m.title, 'date', to_char(m.date, 'YYYY-MM-DD'), 'time', to_char(m.start_local_time, 'HH24:MI'),
      'reshared', false, 'added', (select coalesce(jsonb_agg(n ->> 'title' order by (n ->> 'position')::int), '[]') from jsonb_array_elements(fresh) n),
      'removed', '[]'::jsonb, 'changed', '[]'::jsonb)
  from private.meeting_audience(m.id) a where a.user_id is distinct from p_actor;
end $function$;

CREATE OR REPLACE FUNCTION public.list_repertoire_history(p_meeting uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; cur_items jsonb; cur_playlist text;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting);
  if auth.uid() is null or m.id is null or not private.can_load_setlist(m.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  cur_items := private.repertoire_snapshot(m.id);
  select r.playlist_url into cur_playlist from public.meeting_repertoire r where r.meeting_id = m.id;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'id', e.id, 'at', e.changed_at, 'actorId', e.changed_by, 'actorName', p.display_name,
        'items', e.new_items, 'playlist', e.new_playlist, 'isUndo', e.undoes_id is not null,
        'canUndo', e.previous_items is not null and not private.meeting_locked(m.id)
          and e.new_items is not distinct from cur_items and e.new_playlist is not distinct from cur_playlist
          and e.id = (select x.id from private.repertoire_history x where x.meeting_id = m.id order by x.seq desc limit 1))
        order by e.seq desc)
      from private.repertoire_history e
      left join public.profiles p on p.user_id = e.changed_by
     where e.meeting_id = m.id), '[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.share_repertoire(p_meeting uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; old public.repertoire_shared; fresh jsonb; ver integer; rep public.meeting_repertoire;
        added jsonb; removed jsonb; changed jsonb; relevant boolean;
        songs_total integer; songs_without_lyrics integer;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting) for update;
  if m.id is null or not private.can_load_setlist(m.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if private.meeting_locked(m.id) then raise exception 'Live started' using errcode = 'CU407'; end if;
  perform private.adopt_program_songs(m.id);
  fresh := private.repertoire_projection(m.id, true);
  if jsonb_array_length(fresh) = 0 then raise exception 'Empty repertoire' using errcode = 'CU415'; end if;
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
  -- Conteos del aviso «alabanza habilitada»: cuántas canciones hay y cuántas
  -- todavía no tienen letra. La letra no viaja: solo los dos números.
  select count(*), count(*) filter (where length(btrim(coalesce(private.item_lyrics(m.id, i.song_id, s.lyrics), ''))) = 0)
    into songs_total, songs_without_lyrics
    from public.repertoire_items i join public.songs s on s.org_id = m.org_id and s.id = i.song_id
    where i.meeting_id = m.id;
  -- El general sigue igual para toda la audiencia, salvo la gente que recibe el
  -- aviso nuevo: así Multimedia tiene un solo mensaje por el mismo OK.
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select m.org_id, a.user_id, m.id, 'repertoire_shared',
    jsonb_build_object('title', m.title, 'date', to_char(m.date, 'YYYY-MM-DD'), 'time', to_char(m.start_local_time, 'HH24:MI'),
      'reshared', old.meeting_id is not null, 'added', added, 'removed', removed, 'changed', changed)
  from private.meeting_audience(m.id) a
  where a.user_id <> auth.uid()
    and not exists(select 1 from private.alabanza_notice_audience(m.id) x where x.user_id = a.user_id);
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select m.org_id, x.user_id, m.id, 'alabanza_habilitada',
    jsonb_build_object('title', m.title, 'date', to_char(m.date, 'YYYY-MM-DD'), 'time', to_char(m.start_local_time, 'HH24:MI'),
      'songsCount', songs_total, 'lyricsMissing', songs_without_lyrics)
  from private.alabanza_notice_audience(m.id) x
  where x.user_id <> auth.uid()
    and not exists(select 1 from public.assignment_notifications n where n.org_id = m.org_id and n.user_id = x.user_id
      and n.meeting_id = m.id and n.kind = 'alabanza_habilitada' and n.read_at is null);
  if relevant then
    perform private.on_music_relevant_change(m.org_id, m.id,
      jsonb_build_object('added', added, 'removed', removed, 'changed', changed,
        'playlistChanged', old.meeting_id is not null and old.playlist_url is distinct from rep.playlist_url));
  end if;
  return ver;
end $function$;

CREATE OR REPLACE FUNCTION public.save_song_lead_voices(p_meeting uuid, p_song uuid, p_people uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; person uuid; idx smallint := 0; seen uuid[] := array[]::uuid[];
begin
  select * into m from public.meetings where id = p_meeting for update;
  if m.id is null or not private.can_load_setlist(m.org_id) or not private.rehearsal_ok(m.id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if private.meeting_locked(m.id) then raise exception 'Live started' using errcode = 'CU407'; end if;
  if not exists(select 1 from public.songs where id = p_song and org_id = m.org_id and active) then raise exception 'Invalid song'; end if;
  perform private.adopt_program_songs(m.id);
  if not exists(select 1 from public.repertoire_items where meeting_id = m.id and song_id = p_song) then raise exception 'Invalid song'; end if;
  if p_people is null or array_length(p_people, 1) > 3 then raise exception 'Invalid lead voices' using errcode = 'CU410'; end if;
  foreach person in array p_people loop
    if person is null or person = any(seen) then raise exception 'Invalid lead voices' using errcode = 'CU410'; end if;
    if not exists(select 1 from public.people where id = person and org_id = m.org_id) then raise exception 'Invalid person'; end if;
    seen := seen || person;
  end loop;
  delete from public.meeting_song_leads where meeting_id = m.id and song_id = p_song;
  foreach person in array p_people loop
    insert into public.meeting_song_leads(org_id, meeting_id, song_id, position, person_id, created_by)
    values (m.org_id, m.id, p_song, idx, person, auth.uid());
    idx := idx + 1;
  end loop;
  return jsonb_build_object('songId', p_song, 'leads', coalesce((
    select jsonb_agg(person_id order by position) from public.meeting_song_leads
    where meeting_id = m.id and song_id = p_song), '[]'::jsonb));
end $function$;

CREATE OR REPLACE FUNCTION public.get_worship_day(p_meeting uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; music_team uuid; writer boolean;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.can_read_song_leads(m.org_id, m.id)
     or not private.rehearsal_ok(m.id) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  writer := private.can_load_setlist(m.org_id);
  music_team := private.area_team(m.org_id, 'music');
  return jsonb_build_object(
    'canWrite', writer,
    'team', coalesce((
      select jsonb_agg(jsonb_build_object(
        'personId', t.person_id,
        'leads', t.leads,
        'name', case when private.can_view_directory_person(t.org_id, t.person_id)
                       or private.my_person(t.org_id, t.person_id)
                     then nullif(pg_catalog.concat_ws(' ', p.first_name, p.last_name), '')
                end) order by t.position, t.person_id)
      from public.meeting_worship_team t
      join public.people p on p.org_id = t.org_id and p.id = t.person_id
      where t.meeting_id = m.id), '[]'::jsonb),
    -- Quiénes se pueden elegir: los integrantes activos del equipo de Música de
    -- esta iglesia. No se ofrece la nómina entera (no hay permiso nuevo).
    'candidates', coalesce((
      select jsonb_agg(jsonb_build_object(
        'personId', p.id,
        'name', case when private.can_view_directory_person(p.org_id, p.id)
                       or private.my_person(p.org_id, p.id)
                     then nullif(pg_catalog.concat_ws(' ', p.first_name, p.last_name), '')
                end) order by p.first_name, p.last_name, p.id)
      from public.team_memberships tm
      join public.people p on p.org_id = tm.org_id and p.id = tm.person_id
      where tm.org_id = m.org_id and music_team is not null
        and tm.team_id = music_team and p.active), '[]'::jsonb),
    'note', case when writer then
      (select n.note from public.meeting_worship_note n where n.meeting_id = m.id) end
  );
end $function$;

CREATE OR REPLACE FUNCTION public.save_worship_day_team(p_meeting uuid, p_people uuid[], p_leader uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  m public.meetings;
  person uuid;
  idx smallint := 0;
  seen uuid[] := array[]::uuid[];
begin
  select * into m from public.meetings where id = p_meeting for update;
  if m.id is null or not private.can_load_setlist(m.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if private.meeting_locked(m.id) then raise exception 'Live started' using errcode = 'CU407'; end if;
  if p_people is null or array_length(p_people, 1) > 20 then raise exception 'Invalid worship team' using errcode = 'CU414'; end if;
  foreach person in array p_people loop
    if person is null or person = any(seen) then raise exception 'Invalid worship team' using errcode = 'CU414'; end if;
    if not exists(select 1 from public.people where id = person and org_id = m.org_id and active) then
      raise exception 'Invalid person';
    end if;
    seen := seen || person;
  end loop;
  -- El líder se marca entre los elegidos: sin equipo no hay a quién marcar.
  if p_leader is not null and not (p_leader = any(seen)) then raise exception 'Invalid leader' using errcode = 'CU411'; end if;
  delete from public.meeting_worship_team where meeting_id = m.id;
  foreach person in array p_people loop
    insert into public.meeting_worship_team(org_id, meeting_id, person_id, position, leads, created_by)
    values (m.org_id, m.id, person, idx, coalesce(person = p_leader, false), auth.uid());
    idx := idx + 1;
  end loop;
  return public.get_worship_day(m.id);
end $function$;

CREATE OR REPLACE FUNCTION public.save_worship_note(p_meeting uuid, p_note text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; txt text := nullif(btrim(coalesce(p_note, '')), '');
begin
  select * into m from public.meetings where id = p_meeting for update;
  if m.id is null or not private.can_load_setlist(m.org_id) or not private.rehearsal_ok(m.id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if private.meeting_locked(m.id) then raise exception 'Live started' using errcode = 'CU407'; end if;
  if txt is null then
    delete from public.meeting_worship_note where meeting_id = m.id;
    return null;
  end if;
  if length(txt) > 500 then raise exception 'Invalid note' using errcode = 'CU109'; end if;
  insert into public.meeting_worship_note(meeting_id, org_id, note, updated_by)
  values (m.id, m.org_id, txt, auth.uid())
  on conflict (meeting_id) do update
    set note = excluded.note, updated_by = excluded.updated_by, updated_at = now();
  return txt;
end $function$;


-- The parts of the programme read the Setlist Música shared; the programme songs
-- stay for the meetings that still have them there.

CREATE OR REPLACE FUNCTION public.get_program_parts(p_revision uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object(
    'blockKey', b.client_key,
    'parts', (
      select jsonb_agg(jsonb_build_object(
        'key', p.client_key,
        'title', p.title,
        'durationSeconds', p.duration_seconds,
        'person', (
          select pe.first_name || ' ' || pe.last_name from public.people pe
          where pe.id = p.person_id and pe.org_id = p.org_id
            and (private.can_view_directory_person(pe.org_id, pe.id)
              or private.my_person(pe.org_id, pe.id))),
        'songIds', coalesce((
          select jsonb_agg(x.song_id order by x.source, x.n)
          from (
            select 0 as source, (o ->> 'position')::int as n, (o ->> 'songId')::uuid as song_id
            from public.repertoire_shared sh, jsonb_array_elements(sh.items) o
            where sh.meeting_id = r.meeting_id and o ->> 'blockKey' = b.client_key::text
              and o ->> 'partKey' = p.client_key::text
            union all
            select 1, s.sort_order, s.song_id
            from public.block_songs s
            where s.block_id = b.id and s.part_client_key = p.client_key
              and private.block_can(b.id, 'read_content')
              and not exists (select 1 from public.repertoire_shared sh where sh.meeting_id = r.meeting_id)
          ) x), '[]'::jsonb)
      )
        -- Titles: who reads the programme may not read the library.
        || coalesce((
          select jsonb_build_object('songTitles', jsonb_agg(o ->> 'title' order by (o ->> 'position')::int))
          from public.repertoire_shared sh, jsonb_array_elements(sh.items) o
          where sh.meeting_id = r.meeting_id and o ->> 'blockKey' = b.client_key::text
            and o ->> 'partKey' = p.client_key::text having count(*) > 0), '{}'::jsonb)
        order by p.sort_order, p.id)
      from public.block_parts p where p.block_id = b.id)
  )), '[]'::jsonb)
  from public.meeting_blocks b
  join public.meeting_revisions r on r.id = b.revision_id
  where b.revision_id = p_revision
    and private.revision_visible(b.revision_id)
    and exists (select 1 from public.block_parts p where p.block_id = b.id);
$function$;


-- En vivo: which activity each shared song belongs to (blockId, when it is in the programme).

CREATE OR REPLACE FUNCTION public.get_worship_view(p_meeting uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  m public.meetings;
  sh public.repertoire_shared;
  live_revision uuid;
  revision uuid;
  type_id uuid;
  block public.meeting_blocks;
  leader_name text;
  songs jsonb := '[]'::jsonb;
begin
  select * into m from public.meetings
  where id = p_meeting and private.rehearsal_ok(p_meeting);
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;

  -- El tipo propio de la actividad: uno por iglesia (S2).
  select t.id into type_id from public.block_types t
  where t.org_id = m.org_id and t.kind = 'worship';

  -- La revisión que miran las pantallas: la del vivo si está en vivo, después la
  -- publicada y, al final, la que se está editando.
  select s.revision_id into live_revision from public.meeting_live_state s
  where s.meeting_id = m.id;
  revision := coalesce(live_revision, m.published_revision_id, m.draft_revision_id,
    (select r.id from public.meeting_revisions r where r.meeting_id = m.id order by r.revision desc limit 1));

  if revision is not null and type_id is not null then
    select b.* into block from public.meeting_blocks b
    where b.revision_id = revision and b.org_id = m.org_id and b.block_type_id = type_id
    order by b.sort_order, b.id
    limit 1;
  end if;

  -- El responsable del día: el nombre sí va resuelto (fue pedido).
  -- Primero el líder que Música marca al elegir el equipo del día (S4/S10): es
  -- el que el propietario pidió ver en la tarjeta, y desde la pantalla de carga
  -- vive en meeting_worship_team.
  -- Quién lo ve: la audiencia de la reunión que ya pasó la puerta de arriba
  -- (miembro + rehearsal_ok), el mismo alcance que tenía el responsable de la
  -- actividad en la primera versión de esta función. Las voces de cada canción
  -- NO van con nombre: esas viajan como id y el nombre lo resuelve el cliente
  -- con la política de personas de siempre (S3).
  select nullif(pg_catalog.concat_ws(' ', p.first_name, p.last_name), '') into leader_name
  from public.meeting_worship_team w
  join public.people p on p.org_id = w.org_id and p.id = w.person_id
  where w.org_id = m.org_id and w.meeting_id = m.id and w.leads
  limit 1;

  -- Sin marca de Música, el responsable de la actividad como hasta ahora.
  if leader_name is null and block.id is not null then
    select nullif(pg_catalog.concat_ws(' ', p.first_name, p.last_name), '') into leader_name
    from public.assignments a
    join public.people p on p.org_id = m.org_id and p.id = a.person_id
    join public.roles r on r.org_id = m.org_id and r.id = a.role_id
    where a.org_id = m.org_id and a.meeting_id = m.id
      and a.replaced_by_id is null and a.status <> 'unavailable'
      and (a.block_id = block.id
        or exists(select 1 from public.block_assignment_links l where l.assignment_id = a.id and l.block_id = block.id))
      and r.name ~* '(l[íi]der|responsable)'
    order by p.first_name, p.last_name, a.id
    limit 1;
  end if;

  select * into sh from public.repertoire_shared where meeting_id = m.id;

  if sh.meeting_id is not null then
    -- Las canciones del OK de Música, con las voces nuevas (ids, en orden).
    songs := coalesce((
      select jsonb_agg(x.song order by x.position, x.title)
      from (
        select (o ->> 'position')::int as position, o ->> 'title' as title,
          jsonb_build_object(
            'position', (o ->> 'position')::int,
            'title', o ->> 'title',
            -- Solo si tiene letra: el texto no viaja por acá.
            'hasLyrics', length(btrim(coalesce(private.item_lyrics(m.id, s.id, s.lyrics), ''))) > 0,
            'leadIds', coalesce((
              select jsonb_agg(l.person_id order by l.position)
              from public.meeting_song_leads l
              where l.meeting_id = m.id and l.song_id = s.id and l.position < 3), '[]'::jsonb))
          || case when s.youtube_url is null then '{}'::jsonb
                  else jsonb_build_object('youtubeUrl', s.youtube_url) end
          || case when s.spotify_url is null then '{}'::jsonb
                  else jsonb_build_object('spotifyUrl', s.spotify_url) end
          || coalesce((select jsonb_build_object('blockId', x.id) from public.meeting_blocks x
              where x.revision_id = revision and x.client_key = (o ->> 'blockKey')::uuid), '{}'::jsonb)
          || coalesce((select jsonb_build_object('alsoBlockIds', jsonb_agg(x.id order by x.sort_order, x.id)) from public.meeting_blocks x
              join private.setlist_repeats(m.id, false) also on also.song_id = s.id and also.block_key = (o ->> 'blockKey')::uuid and also.also_key = x.client_key
              where x.revision_id = revision having count(*) > 0), '{}'::jsonb) as song
        from jsonb_array_elements(sh.items) o
        join public.songs s on s.org_id = m.org_id and s.id = (o ->> 'songId')::uuid
      ) x), '[]'::jsonb);
  elsif block.id is not null then
    -- Las reuniones ya armadas conservan sus canciones en el bloque (S1, S11).
    songs := coalesce((
      select jsonb_agg(x.song order by x.position, x.title)
      from (
        select bs.sort_order as position, s.title,
          jsonb_build_object(
            'position', bs.sort_order,
            'title', s.title,
            'hasLyrics', length(btrim(coalesce(private.item_lyrics(m.id, s.id, s.lyrics), ''))) > 0,
            'leadIds', coalesce(jsonb_agg(distinct bs.lead_person_id)
              filter (where bs.lead_person_id is not null), '[]'::jsonb))
          || case when s.youtube_url is null then '{}'::jsonb
                  else jsonb_build_object('youtubeUrl', s.youtube_url) end
          || case when s.spotify_url is null then '{}'::jsonb
                  else jsonb_build_object('spotifyUrl', s.spotify_url) end as song
        from public.block_songs bs
        join public.songs s on s.org_id = bs.org_id and s.id = bs.song_id
        where bs.org_id = m.org_id and bs.block_id = block.id
        group by bs.sort_order, s.id
      ) x), '[]'::jsonb);
  end if;

  return jsonb_build_object(
    'date', m.date::text,
    'hasBlock', block.id is not null,
    'blockId', block.id,
    'blockTypeId', type_id,
    'blockTitle', block.name,
    'shared', jsonb_build_object('shared', sh.meeting_id is not null,
      'version', sh.version, 'sharedAt', sh.shared_at),
    'source', case when sh.meeting_id is not null then 'shared'
      when jsonb_array_length(songs) > 0 then 'block_songs' end,
    -- False: the Setlist was saved and shared; the programme's songs do not count.
    'programSongs', not private.setlist_settled(m.id),
    'leaderName', leader_name,
    'songs', songs);
end $function$;


-- /ver and the public page: once Música saved and shared the Setlist, an activity
-- shows nothing of what the programme had. A song played in two is in both.

CREATE OR REPLACE FUNCTION public.get_program_songs(p_revision uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object(
    'blockKey', x.client_key, 'shared', jsonb_array_length(x.songs) > 0 or (x.settled and not x.listed), 'songs', x.songs,
    'programSongs', not x.settled)), '[]'::jsonb)
  from (
    select b.client_key,
      coalesce((
        select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
          'title', o ->> 'title',
          'youtubeUrl', s.youtube_url,
          'spotifyUrl', s.spotify_url)) order by (o ->> 'position')::int, o ->> 'title')
        from jsonb_array_elements(sh.items) o
        left join public.songs s on s.org_id = b.org_id and s.id = (o ->> 'songId')::uuid
        where o ->> 'blockKey' = b.client_key::text
          or exists (select 1 from private.setlist_repeats(m.id, false) also where also.song_id = (o ->> 'songId')::uuid
            and also.block_key = (o ->> 'blockKey')::uuid and also.also_key = b.client_key)), '[]'::jsonb) as songs,
      private.setlist_settled(m.id) as settled,
      exists (select 1 from public.repertoire_items ri
          where ri.meeting_id = m.id and ri.block_key = b.client_key) as listed,
      exists (select 1 from public.block_songs bs where bs.block_id = b.id) as programmed
    from public.meeting_blocks b
    join public.meeting_revisions v on v.id = b.revision_id
    join public.meetings m on m.id = v.meeting_id
    left join public.repertoire_shared sh on sh.meeting_id = m.id
    where b.revision_id = p_revision
      and b.revision_id in (m.draft_revision_id, m.published_revision_id)
      and private.revision_visible(b.revision_id)
  ) x
  where jsonb_array_length(x.songs) > 0 or x.listed or x.programmed;
$function$;


-- Lyrics: reminders, reviews and notices look at the same list.

CREATE OR REPLACE FUNCTION private.dispatch_lyrics_reminders(p_now timestamp with time zone DEFAULT clock_timestamp())
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare sent integer := 0; g record;
begin
  for g in
    with due as (
      select m.id meeting_id, m.org_id, m.title, m.date, m.start_local_time,
        count(*) total,
        count(*) filter (where length(btrim(coalesce(private.item_lyrics(m.id, i.song_id, s.lyrics), ''))) = 0) missing
      from public.meetings m
      cross join lateral private.setlist_items(m.id, false) i
      join public.songs s on s.org_id = m.org_id and s.id = i.song_id
      where m.status not in ('cancelled', 'finished')
        and not private.meeting_locked(m.id)
        and ((m.date + m.start_local_time) at time zone m.timezone) > p_now
        and ((m.date + m.start_local_time) at time zone m.timezone) <= p_now + interval '48 hours'
      group by m.id
    ), eligible as (
      select d.meeting_id, r.user_id, r.level
      from due d
      join public.area_roles r on r.org_id = d.org_id and r.team_id = private.area_team(d.org_id, 'music')
        and r.level in ('responsible', 'collaborator')
      join public.memberships ms on ms.org_id = r.org_id and ms.user_id = r.user_id and ms.status = 'approved'
      where d.missing > 0
    ), want as (
      select d.*, e.user_id
      from due d
      join eligible e on e.meeting_id = d.meeting_id
      left join public.meeting_repertoire mr on mr.meeting_id = d.meeting_id
      where d.missing > 0
        and (
          e.user_id = mr.updated_by
          or (e.level = 'responsible'
              and not exists (select 1 from eligible b where b.meeting_id = d.meeting_id and b.user_id = mr.updated_by))
        )
    ), fresh as (
      insert into private.worship_lyrics_reminders(org_id, meeting_id, user_id)
      select org_id, meeting_id, user_id from want
      on conflict do nothing
      returning meeting_id, user_id
    )
    select w.* from fresh f join want w on w.meeting_id = f.meeting_id and w.user_id = f.user_id
  loop
    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    values (g.org_id, g.user_id, g.meeting_id, 'lyrics_missing_reminder',
      jsonb_build_object('title', g.title, 'date', to_char(g.date, 'YYYY-MM-DD'),
        'time', to_char(g.start_local_time, 'HH24:MI'),
        'songsCount', g.total, 'lyricsMissing', g.missing));
    sent := sent + 1;
  end loop;
  return sent;
end $function$;

CREATE OR REPLACE FUNCTION private.song_lyrics_review()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r record;
begin
  if new.lyrics is not distinct from old.lyrics then return null; end if;
  for r in select distinct i.meeting_id from private.meetings_with_song(new.org_id, new.id) i loop
    if private.meeting_closed(r.meeting_id) then continue; end if;
    insert into private.lyrics_reviews(meeting_id, song_id, org_id, status) values (r.meeting_id, new.id, new.org_id, 'pending')
    on conflict (meeting_id, song_id) do update set status = 'pending', via = null, reviewed_by = null, reviewed_at = null, changed_at = clock_timestamp();
    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    select new.org_id, u.user_id, r.meeting_id, 'lyrics_review_pending', jsonb_build_object('title', m.title, 'date', m.date::text)
    from public.meetings m, (
      select ar.user_id from public.area_roles ar join public.teams t on t.id = ar.team_id and t.org_id = ar.org_id
        where ar.org_id = new.org_id and t.area_key = 'multimedia' and ar.level = 'responsible'
      union select pr.user_id from public.assignments a
        join public.meeting_required_positions mp on mp.id = a.position_id
        join public.teams t on t.id = mp.team_id and t.area_key = 'multimedia'
        join public.profiles pr on pr.person_id = a.person_id and pr.org_id = a.org_id
        where a.meeting_id = r.meeting_id and a.replaced_by_id is null and a.status <> 'unavailable') u
    join public.memberships ms on ms.org_id = new.org_id and ms.user_id = u.user_id and ms.status = 'approved'
    where m.id = r.meeting_id and u.user_id is distinct from auth.uid()
      and not exists (select 1 from public.assignment_notifications n where n.user_id = u.user_id and n.meeting_id = r.meeting_id
        and n.kind = 'lyrics_review_pending' and n.read_at is null);
  end loop;
  return null;
end $function$;

CREATE OR REPLACE FUNCTION private.song_lyrics_changed()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r record;
begin
  if new.lyrics is not distinct from old.lyrics then return null; end if;
  insert into private.song_lyrics_history(org_id, song_id, previous_lyrics, new_lyrics, changed_by)
  values (new.org_id, new.id, old.lyrics, new.lyrics, auth.uid());
  for r in select distinct i.meeting_id from private.meetings_with_song(new.org_id, new.id) i loop
    if private.meeting_closed(r.meeting_id) then
      insert into private.repertoire_lyrics_frozen(meeting_id, song_id, org_id, lyrics)
      values (r.meeting_id, new.id, new.org_id, old.lyrics) on conflict do nothing;
    else
      update public.repertoire_shared s set items = (
        select coalesce(jsonb_agg(case when o ->> 'songId' = new.id::text then jsonb_set(o, '{lyrics}', coalesce(to_jsonb(new.lyrics), 'null'::jsonb)) else o end
          order by ord), '[]'::jsonb) from jsonb_array_elements(s.items) with ordinality t(o, ord))
      where s.meeting_id = r.meeting_id and s.items @> jsonb_build_array(jsonb_build_object('songId', new.id::text));
      if exists (select 1 from public.meeting_live_state where meeting_id = r.meeting_id and status in ('running', 'interrupted')) then
        insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
        select new.org_id, u.user_id, r.meeting_id, 'lyrics_updated',
          jsonb_build_object('title', m.title, 'date', m.date::text, 'songId', new.id, 'song', new.title)
        from public.meetings m,
          (select distinct ar.user_id from public.area_roles ar join public.teams t on t.id = ar.team_id and t.org_id = ar.org_id
            join public.memberships ms on ms.org_id = ar.org_id and ms.user_id = ar.user_id and ms.status = 'approved'
            where ar.org_id = new.org_id and t.area_key in ('multimedia', 'sound', 'sound_stream') and ar.level in ('responsible', 'collaborator')) u
        where m.id = r.meeting_id and u.user_id is distinct from auth.uid()
          and not exists (select 1 from public.assignment_notifications n where n.user_id = u.user_id and n.meeting_id = r.meeting_id
            and n.kind = 'lyrics_updated' and n.read_at is null and n.payload_json ->> 'songId' = new.id::text);
      end if;
    end if;
  end loop;
  return null;
end $function$;

CREATE OR REPLACE FUNCTION private.song_text_changed()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r record;
begin
  if new.lyrics is not distinct from old.lyrics and new.title is not distinct from old.title then return null; end if;
  for r in select i.meeting_id, new.org_id as org_id, array_agg(i.block_key) as keys from private.meetings_with_song(new.org_id, new.id) i
           group by i.meeting_id loop
    if not private.meeting_locked(r.meeting_id) then
      perform private.on_material_input_changed(r.org_id, r.meeting_id, r.keys);
    end if;
  end loop;
  return null;
end $function$;

CREATE OR REPLACE FUNCTION public.lyrics_review_changes(p_meeting uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.is_member(m.org_id)
    or not (private.can(m.org_id, 'administer') or private.is_production(m.org_id) or private.is_multimedia_member(m.org_id)) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'songId', l.song_id,
      'previous', h.previous_lyrics,
      'current', s.lyrics,
      'by', (select p.display_name from public.profiles p where p.user_id = h.changed_by),
      'at', h.changed_at,
      'otherMeetings', (select count(*) from private.lyrics_reviews o
          where o.song_id = l.song_id and o.org_id = l.org_id and o.status = 'pending' and o.meeting_id <> l.meeting_id
            and not private.meeting_closed(o.meeting_id)
            and exists (select 1 from private.setlist_items(o.meeting_id, false) i where i.song_id = o.song_id))
    ) order by l.changed_at desc)
    from private.lyrics_reviews l
    join public.songs s on s.id = l.song_id
    left join lateral (select x.previous_lyrics, x.changed_by, x.changed_at from private.song_lyrics_history x
      where x.song_id = l.song_id order by x.changed_at desc limit 1) h on true
    where l.meeting_id = m.id and l.status = 'pending' and not private.meeting_closed(m.id)
      and exists (select 1 from private.setlist_items(m.id, false) i where i.song_id = l.song_id)), '[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.lyrics_review_status(p_meeting uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting);
  if m.id is null or not private.is_member(m.org_id)
    or not (private.can(m.org_id, 'administer') or private.is_production(m.org_id) or private.is_multimedia_member(m.org_id)) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('songId', l.song_id, 'title', s.title, 'status', l.status, 'via', l.via,
      'by', (select p.display_name from public.profiles p where p.user_id = l.reviewed_by), 'at', l.reviewed_at, 'changedAt', l.changed_at)
      order by l.changed_at desc)
    from private.lyrics_reviews l join public.songs s on s.id = l.song_id
    where l.meeting_id = m.id and exists (select 1 from private.setlist_items(m.id, false) i where i.song_id = l.song_id)), '[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.mark_lyrics_reviewed_everywhere(p_song uuid, p_via text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s public.songs; n integer;
begin
  select * into s from public.songs where id = p_song;
  if s.id is null or not private.is_multimedia_writer(s.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if p_via is null or p_via not in ('reviewed', 'propresenter') then raise exception 'Invalid review'; end if;
  update private.lyrics_reviews l set status = 'reviewed', via = p_via, reviewed_by = auth.uid(), reviewed_at = clock_timestamp()
  where l.song_id = s.id and l.org_id = s.org_id and l.status = 'pending'
    and not private.meeting_closed(l.meeting_id)
    and exists (select 1 from private.setlist_items(l.meeting_id, false) i where i.song_id = l.song_id);
  get diagnostics n = row_count;
  if n = 0 then raise exception 'No pending review' using errcode = 'CU304'; end if;
  return n;
end $function$;

CREATE OR REPLACE FUNCTION public.live_lyrics_updates(p_meeting uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; started timestamptz; staff boolean;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting);
  if m.id is null or not private.is_member(m.org_id) or not (
    private.can(m.org_id, 'administer') or private.in_meeting_audience(m.id) or private.is_music_writer(m.org_id)
    or private.area_level(m.org_id, private.area_team(m.org_id, 'sound')) is not null
    or private.area_level(m.org_id, private.area_team(m.org_id, 'sound_stream')) is not null
    or private.area_level(m.org_id, private.area_team(m.org_id, 'multimedia')) is not null) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  staff := private.can(m.org_id, 'administer') or private.is_music_writer(m.org_id)
    or private.area_level(m.org_id, private.area_team(m.org_id, 'sound')) is not null
    or private.area_level(m.org_id, private.area_team(m.org_id, 'sound_stream')) is not null
    or private.area_level(m.org_id, private.area_team(m.org_id, 'multimedia')) is not null;
  select started_at into started from public.meeting_live_state where meeting_id = m.id;
  if started is null then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('songId', x.song_id, 'title', x.title, 'at', x.at) order by x.at desc)
    from (select h.song_id, s.title, max(h.changed_at) at from private.song_lyrics_history h
      join public.songs s on s.id = h.song_id
      where h.changed_at >= started and h.org_id = m.org_id
        and exists (select 1 from private.setlist_items(m.id, false) i where i.song_id = h.song_id)
        and (staff or exists (select 1 from public.repertoire_shared rs where rs.meeting_id = m.id
          and rs.items @> jsonb_build_array(jsonb_build_object('songId', h.song_id::text))))
      group by h.song_id, s.title) x), '[]'::jsonb);
end $function$;


-- Copying a meeting copies no songs.

CREATE OR REPLACE FUNCTION public.duplicate_editor_meeting(p_source uuid, p_metadata jsonb, p_options jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; target uuid; revision uuid; snapshot jsonb; blocks jsonb='[]'; b jsonb; opt text; pos public.meeting_required_positions; new_position uuid; a public.assignments;
begin
 select * into m from public.meetings where id=p_source and private.rehearsal_ok(p_source);
 if m.id is null or not private.editor_allowed(m.org_id) then raise exception 'Forbidden' using errcode = '42501';end if; if m.owner_team_id is not null then raise exception 'Rehearsal cannot be duplicated' using errcode = 'CU516';end if;
 foreach opt in array array['structure','responsibles','songs','announcements','notes','resources'] loop if coalesce(jsonb_typeof(p_options->opt),'missing')<>'boolean' then raise exception 'Invalid copy options';end if;end loop;
 snapshot=private.editor_snapshot(m.id);
 if (p_options->>'structure')::boolean then
 for b in select value from jsonb_array_elements(snapshot->'blocks') loop
 b=jsonb_set(b,'{clientKey}',to_jsonb(gen_random_uuid()));
 if not (p_options->>'notes')::boolean then b=jsonb_set(jsonb_set(jsonb_set(b,'{notes}','""'),'{customFields}','{}'),'{messageIds}','[]');b=jsonb_set(b,'{subactivities}',coalesce((select jsonb_agg(jsonb_set(jsonb_set(jsonb_set(s,'{notes}','""'),'{customFields}','{}'),'{clientKey}',to_jsonb(gen_random_uuid()))) from jsonb_array_elements(b->'subactivities') s),'[]'));end if;
 if not (p_options->>'responsibles')::boolean then b=jsonb_set(jsonb_set(b,'{responsibles}','[]'),'{guests}','[]'); b=jsonb_set(b,'{subactivities}',coalesce((select jsonb_agg(jsonb_set(s,'{personId}','null'::jsonb)) from jsonb_array_elements(b->'subactivities') s),'[]'::jsonb));end if;
 -- The Setlist is loaded per meeting: the option is accepted and does nothing.
 b=jsonb_set(b,'{songIds}','[]');
 if not (p_options->>'announcements')::boolean then b=jsonb_set(b,'{announcementIds}','[]');end if;
 if not (p_options->>'resources')::boolean then b=jsonb_set(b,'{resourceIds}','[]');end if;
 blocks=blocks||jsonb_build_array(b);
 end loop;end if;
 insert into public.meetings(org_id,title,date,start_local_time,timezone,meeting_type_id,series_id) values(m.org_id,p_metadata->>'title',(p_metadata->>'date')::date,(p_metadata->>'startLocalTime')::time,p_metadata->>'timezone',(p_metadata->>'meetingTypeId')::uuid,(p_metadata->>'seriesId')::uuid) returning id into target;
 revision=private.write_editor_revision(target,p_metadata,blocks,true);
 if (p_options->>'structure')::boolean then
 null;
 end if;
 
 update public.meetings set draft_revision_id=revision where id=target;
 perform private.copy_meeting_origin(m.id,target);
 if (p_options->>'structure')::boolean then
 perform private.copy_meeting_staffing(m.id,target,(p_options->>'responsibles')::boolean);
 end if;
 return private.editor_snapshot(target);end
$function$;


-- Where each song is used.

CREATE OR REPLACE FUNCTION public.song_last_played(p_org uuid, p_ids uuid[] DEFAULT NULL::uuid[])
 RETURNS TABLE(song_id uuid, last_played date)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select bs.song_id, max(coalesce(r.local_date, m.date))
  from (select * from public.meetings where (parent_meeting_id is null and (owner_team_id is null or private.rehearsal_ok(id)))) m
  join public.meeting_revisions r on r.id = m.published_revision_id
  join lateral (
    select x.song_id from public.meeting_blocks b join public.block_songs x on x.block_id = b.id where b.revision_id = r.id
    union
    select i.song_id from public.repertoire_items i where i.meeting_id = m.id) bs on true
  where m.org_id = p_org and private.is_member(p_org)
    and m.status in ('published', 'finished')
    and coalesce(r.local_date, m.date) <= current_date
    and (p_ids is null or bs.song_id = any(p_ids))
  group by bs.song_id
$function$;


-- The songs of each meeting the person may read. Who plans or loads sees them all;
-- anybody else who reads the library, only what Música shared. Titles of songs do
-- not travel. `published`: the song is in what was published, not only in a draft.
create or replace function public.setlist_songs(p_org uuid, p_meetings uuid[] default null, p_songs uuid[] default null)
returns table(meeting_id uuid, title text, meeting_date date, published boolean, block_key uuid, song_id uuid)
language sql stable security definer set search_path = '' as $$
  with scope as (
    select (private.editor_allowed(p_org) or private.can_load_setlist(p_org)) as every_song
     where auth.uid() is not null and private.is_member(p_org)
       and (private.editor_allowed(p_org) or public.can_read_song_library(p_org))
  )
  select m.id, coalesce(r.title, m.title), coalesce(r.local_date, m.date),
      r.id is not null and exists (select 1 from private.setlist_items(m.id, false) p where p.song_id = i.song_id), i.block_key, i.song_id
    from scope
    join public.meetings m on m.org_id = p_org and (p_meetings is null or m.id = any(p_meetings)) and private.can_read_meeting(m.id)
    left join public.meeting_revisions r on r.id = m.published_revision_id
    cross join lateral private.setlist_items(m.id, scope.every_song) i
   where (p_songs is null or i.song_id = any(p_songs))
     and (scope.every_song or exists (select 1 from public.repertoire_shared sh, jsonb_array_elements(sh.items) o
       where sh.meeting_id = m.id and o ->> 'songId' = i.song_id::text))
   order by 3, 1, i.position
$$;
revoke all on function public.setlist_songs(uuid, uuid[], uuid[]) from public, anon;
grant execute on function public.setlist_songs(uuid, uuid[], uuid[]) to authenticated;
