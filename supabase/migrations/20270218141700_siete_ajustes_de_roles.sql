-- Siete ajustes de roles (30/12/2026, aprobados por el propietario):
--  * Coordinación (Responsable e Integrantes) lee el setlist en preparación.
--  * Transmisión lee el setlist como Multimedia.
--  * El Pastor lee el setlist compartido de las reuniones generales publicadas.
--  * El Integrante de Coordinación abre el material de Multimedia, solo lectura.
--  * Solo quien ve al predicador oculto lo reemplaza o lo quita.
--  * Los Responsables listan los borradores generales que ya podían leer.
-- Aditiva: ningún alcance existente cambia de nombre ni pierde campos.

create or replace function private.is_coordination(p_org uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select coalesce(private.is_production(p_org)
    or private.area_level(p_org, private.area_team(p_org, 'program')) is not null, false)
$$;
revoke all on function private.is_coordination(uuid) from public, anon;
grant execute on function private.is_coordination(uuid) to authenticated;

-- What an Integrante de Coordinación reads of a meeting stops at the private
-- rehearsals of a team, even with a post there; the Responsable keeps what they had.
create or replace function private.coordinates_meeting(p_org uuid, p_owner_team uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select coalesce(private.is_production(p_org) or (p_owner_team is null and private.is_coordination(p_org)), false)
$$;
revoke all on function private.coordinates_meeting(uuid, uuid) from public, anon;
grant execute on function private.coordinates_meeting(uuid, uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.can_open_material(p_org uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(private.is_member(p_org)
    and (private.can(p_org, 'administer') or private.is_coordination(p_org) or private.is_multimedia_member(p_org)), false)
$function$
;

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
    or not (private.can(m.org_id, 'administer') or private.coordinates_meeting(m.org_id, m.owner_team_id) or private.is_multimedia_member(m.org_id)) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  select id into rv from public.meeting_revisions where meeting_id = m.id order by revision desc limit 1;
  return jsonb_build_object('locked', private.meeting_locked(m.id), 'blocks', coalesce((
    select jsonb_agg(jsonb_build_object('blockKey', b.client_key, 'name', b.name, 'position', b.sort_order,
      'contentVersion', private.material_fingerprint(m.id,b.client_key), 'state', coalesce(st.state, 'new'), 'preparedBy', st.prepared_by, 'preparedAt', st.prepared_at,
      'songs', coalesce((select jsonb_agg(jsonb_build_object('songId', s.id, 'title', s.title, 'lyrics', private.item_lyrics(m.id, s.id, s.lyrics)) order by i.position)
         from private.setlist_items(m.id, false) i join public.songs s on s.org_id = i.org_id and s.id = i.song_id
         where i.meeting_id = m.id and i.block_key = b.client_key), '[]'::jsonb),
      'notes', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'title', n.title, 'lyrics', coalesce(n.lyrics, ''), 'byProduction', n.by_production) order by n.created_at)
         from public.material_notes n where n.meeting_id = m.id and n.block_key = b.client_key), '[]'::jsonb))
      order by b.sort_order)
    from public.meeting_blocks b
    left join public.material_state st on st.meeting_id = m.id and st.block_key = b.client_key
    where b.revision_id = rv and (st.block_key is not null
      or exists(select 1 from private.setlist_items(m.id, false) i where i.meeting_id = m.id and i.block_key = b.client_key)
      or exists(select 1 from public.material_notes n where n.meeting_id = m.id and n.block_key = b.client_key))), '[]'::jsonb));
end $function$
;

CREATE OR REPLACE FUNCTION public.get_message_slides(p_meeting uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.is_member(m.org_id) or not private.rehearsal_ok(m.id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if not (private.coordinates_meeting(m.org_id, m.owner_team_id) or private.is_multimedia_writer(m.org_id)) or m.published_revision_id is null then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('blockKey', x.client_key, 'name', x.name, 'position', x.sort_order, 'url', x.url)
      order by x.sort_order, x.first_order, x.url)
    from (select b.client_key, b.name, b.sort_order, ms.slides_url as url, min(bm.sort_order) as first_order
      from public.message_slides_shares s
      join public.meeting_blocks b on b.client_key = s.block_key and b.revision_id = m.published_revision_id
      join public.block_messages bm on bm.block_id = b.id
      join public.messages ms on ms.id = bm.message_id and ms.org_id = bm.org_id
      where s.meeting_id = m.id and ms.slides_url is not null
      group by b.client_key, b.name, b.sort_order, ms.slides_url) x), '[]'::jsonb);
end $function$
;

CREATE OR REPLACE FUNCTION public.get_repertoire(p_meeting uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; sh public.repertoire_shared; rep public.meeting_repertoire; draft jsonb;
  mm_team uuid; music_team uuid; sound_team uuid; stream_team uuid; broadcast_team uuid; coordination boolean;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting);
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  select * into sh from public.repertoire_shared where meeting_id = m.id;
  select * into rep from public.meeting_repertoire where meeting_id = m.id;
  music_team := private.area_team(m.org_id, 'music'); mm_team := private.area_team(m.org_id, 'multimedia');
  sound_team := private.area_team(m.org_id, 'sound'); stream_team := private.area_team(m.org_id, 'sound_stream');
  broadcast_team := private.area_team(m.org_id, 'stream');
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
  -- Transmisión reads what Multimedia reads: song, lyrics and links. Who is also
  -- in Coordinación keeps the wider reading of Coordinación, below.
  if private.area_level(m.org_id, mm_team) is not null
    or (m.owner_team_id is null and private.area_level(m.org_id, broadcast_team) is not null and not private.is_coordination(m.org_id)) then
    draft := private.repertoire_projection(m.id, false);
    return jsonb_build_object('scope', 'multimedia', 'playlist', rep.playlist_url, 'items', private.repertoire_with_links(draft, m.org_id),
      'inPreparation', sh.meeting_id is null or (
        select coalesce(jsonb_agg(o - 'artist' order by (o->>'position')::int), '[]') from jsonb_array_elements(draft) o) is distinct from (
        select coalesce(jsonb_agg(o - 'key' - 'artist' order by (o->>'position')::int), '[]') from jsonb_array_elements(sh.items) o)) || private.setlist_repeats_json(m.id, false, coalesce(sh.items, '[]'));
  end if;
  -- An invited team still waits for the shared copy of a private rehearsal.
  coordination := m.owner_team_id is null and private.is_coordination(m.org_id);
  if coordination then draft := private.repertoire_projection(m.id, true); end if;
  if coordination or private.in_meeting_audience(m.id)
    or (private.is_pastor(m.org_id, auth.uid()) and m.owner_team_id is null and m.parent_meeting_id is null
      and m.published_revision_id is not null and m.status <> 'cancelled') then
    return jsonb_build_object('scope', 'shared', 'programSongs', not exists (select 1 from private.setlist_adopted d where d.meeting_id = m.id), 'shared', case when sh.meeting_id is null then null else
      jsonb_build_object('version', sh.version, 'sharedAt', sh.shared_at, 'playlist', sh.playlist_url, 'items', sh.items) end)
      -- Coordinación also gets the list Música is preparing while it differs from
      -- the shared copy: with the key, never chords or private notes.
      || case when not coordination then private.setlist_repeats_json(m.id, false, coalesce(sh.items, '[]'))
        else private.setlist_repeats_json(m.id, false) || jsonb_build_object('preparation', case
          when sh.meeting_id is null or (
            select coalesce(jsonb_agg(o - 'artist' order by (o->>'position')::int), '[]') from jsonb_array_elements(draft) o) is distinct from (
            select coalesce(jsonb_agg(o - 'artist' order by (o->>'position')::int), '[]') from jsonb_array_elements(sh.items) o)
          then jsonb_build_object('playlist', rep.playlist_url, 'items', private.repertoire_with_links(draft, m.org_id)) end) end;
  end if;
  raise exception 'Forbidden' using errcode = '42501';
end $function$
;

CREATE OR REPLACE FUNCTION public.list_block_links(p_meeting uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; my_area text; coordination boolean;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting);
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  -- Reading only: block_link_area still decides who adds or removes a link.
  -- An Integrante de Coordinación reads the ones of Multimedia besides their own.
  my_area := private.block_link_area(m.org_id);
  coordination := private.coordinates_meeting(m.org_id, m.owner_team_id);
  if my_area is null and not coordination then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'blockKey', l.block_key, 'area', l.area, 'label', l.label, 'url', l.url) order by l.created_at)
    from public.block_links l where l.meeting_id = m.id and (my_area = 'production' or l.area = my_area or l.area = 'production' or (coordination and l.area = 'multimedia'))), '[]'::jsonb);
end $function$
;

CREATE OR REPLACE FUNCTION public.lyrics_review_changes(p_meeting uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting);
  if m.id is null or not private.is_member(m.org_id)
    or not (private.can(m.org_id, 'administer') or private.coordinates_meeting(m.org_id, m.owner_team_id) or private.is_multimedia_member(m.org_id)) then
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
end $function$
;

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
    or not (private.can(m.org_id, 'administer') or private.coordinates_meeting(m.org_id, m.owner_team_id) or private.is_multimedia_member(m.org_id)) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('songId', l.song_id, 'title', s.title, 'status', l.status, 'via', l.via,
      'by', (select p.display_name from public.profiles p where p.user_id = l.reviewed_by), 'at', l.reviewed_at, 'changedAt', l.changed_at)
      order by l.changed_at desc)
    from private.lyrics_reviews l join public.songs s on s.id = l.song_id
    where l.meeting_id = m.id and exists (select 1 from private.setlist_items(m.id, false) i where i.song_id = l.song_id)), '[]'::jsonb);
end $function$
;

CREATE OR REPLACE FUNCTION public.set_message_preacher(p_message uuid, p_person uuid, p_hidden boolean, p_clear boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.messages; cur public.message_preachers;
begin
  -- Locks the message: the first time somebody hides a name there is no row to lock.
  select * into m from public.messages where id = p_message for no key update;
  if m.id is null or auth.uid() is null or not private.is_member(m.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if (p_person is not null or p_clear) and not private.can(m.org_id, 'plan') then raise exception 'Forbidden' using errcode = '42501'; end if;
  if p_hidden is not null and not private.can_hide_preacher(m.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  select * into cur from public.message_preachers where message_id = m.id for update;
  -- A hidden preacher is only changed by who can see the name.
  if cur.hidden and (p_person is not null or p_clear) and not private.can_see_preacher(m.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  insert into public.message_preachers(message_id, org_id, person_id, hidden)
  values (m.id, m.org_id, case when p_clear then null else p_person end, coalesce(p_hidden, false))
  on conflict (message_id) do update set
    person_id = case when p_clear then null when p_person is not null then p_person else public.message_preachers.person_id end,
    hidden = coalesce(p_hidden, public.message_preachers.hidden), updated_at = now();
  delete from public.message_preachers where message_id = m.id and person_id is null and not hidden;
end $function$
;


create or replace function public.led_drafts(p_org uuid)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if auth.uid() is null or not private.is_member(p_org) then raise exception 'Forbidden' using errcode = '42501'; end if;
  -- The Responsables get_draft_snapshot admits; who edits already lists them.
  if not private.is_team_responsible(p_org) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'title', coalesce(r.title, m.title),
      'date', coalesce(r.local_date, m.date), 'startLocalTime', to_char(coalesce(r.start_local_time, m.start_local_time), 'HH24:MI'))
      order by coalesce(r.local_date, m.date), coalesce(r.start_local_time, m.start_local_time), m.id)
    from public.meetings m join public.meeting_revisions r on r.id = m.draft_revision_id and r.meeting_id = m.id
    where m.org_id = p_org and m.status = 'draft' and m.published_revision_id is null
      and m.owner_team_id is null and m.parent_meeting_id is null
      and coalesce(r.local_date, m.date) >= (now() at time zone m.timezone)::date), '[]'::jsonb);
end $$;
revoke all on function public.led_drafts(uuid) from public, anon;
grant execute on function public.led_drafts(uuid) to authenticated;

-- What a team Responsable reads of a general draft: the programme with its
-- people and parts. No notes, live notes, private fields nor unshared songs, and
-- a hidden preacher stays out for whoever may not see it.
create or replace function public.led_draft(p_meeting uuid)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare m public.meetings; r public.meeting_revisions; me uuid; sees boolean;
begin
  select * into m from public.meetings where id = p_meeting;
  select * into r from public.meeting_revisions where id = m.draft_revision_id and meeting_id = m.id;
  if auth.uid() is null or r.id is null or not private.is_team_responsible(m.org_id)
    or m.status <> 'draft' or m.published_revision_id is not null
    or m.owner_team_id is not null or m.parent_meeting_id is not null
    or coalesce(r.local_date, m.date) < (now() at time zone m.timezone)::date then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  select p.person_id into me from public.profiles p where p.user_id = auth.uid() and p.org_id = m.org_id;
  sees := private.can_see_preacher(m.org_id);
  return jsonb_build_object('title', coalesce(r.title, m.title), 'date', coalesce(r.local_date, m.date),
    'startLocalTime', to_char(coalesce(r.start_local_time, m.start_local_time), 'HH24:MI'),
    'scheduledStart', r.scheduled_start, 'timezone', r.timezone, 'personalized', me is not null,
    'blocks', coalesce((
      with staffed as (
        select b.id as block_id, a.id, p.id as person_id, p.first_name || ' ' || p.last_name as name, o.name as role, t.id as team_id, t.name as team
        from public.meeting_blocks b
        join public.assignments a on a.org_id = b.org_id and a.meeting_id = m.id and a.replaced_by_id is null and a.status <> 'unavailable'
          and (a.block_id = b.id or exists (select 1 from public.block_assignment_links l where l.assignment_id = a.id and l.block_id = b.id))
        join public.people p on p.id = a.person_id and p.org_id = a.org_id
        left join public.teams t on t.id = a.team_id and t.org_id = a.org_id
        left join public.roles o on o.id = a.role_id and o.org_id = a.org_id
        where b.revision_id = r.id
      ), hidden as (
        select bm.block_id, mp.person_id from public.block_messages bm
        join public.message_preachers mp on mp.message_id = bm.message_id and mp.org_id = bm.org_id
        where mp.hidden and not sees and bm.org_id = m.org_id
      )
      select jsonb_agg(jsonb_build_object('blockKey', b.client_key, 'name', b.name, 'kind', b.kind, 'durationSeconds', b.duration_seconds,
        'teamId', b.team_id, 'teamName', (select t.name from public.teams t where t.id = b.team_id),
        'mine', me is not null and exists (select 1 from staffed s where s.block_id = b.id and s.person_id = me)
          or me is not null and exists (select 1 from public.block_parts bp where bp.block_id = b.id and bp.person_id = me),
        'myTeam', exists (select 1 from public.teams t where t.org_id = m.org_id and private.in_team(m.org_id, t.id)
          and (t.id = b.team_id or exists (select 1 from staffed s where s.block_id = b.id and s.team_id = t.id
            -- Not a hint about the hidden preacher.
            and (s.person_id is not distinct from me or not exists (select 1 from hidden h where h.block_id = b.id and coalesce(h.person_id, s.person_id) = s.person_id))))),
        'people', coalesce((select jsonb_agg(jsonb_build_object('personId', s.person_id, 'name', s.name, 'role', s.role, 'teamId', s.team_id, 'teamName', s.team) order by s.name, s.id)
          from staffed s where s.block_id = b.id and not exists (select 1 from hidden h where h.block_id = b.id and coalesce(h.person_id, s.person_id) = s.person_id)), '[]'::jsonb),
        'guests', coalesce((select jsonb_agg(jsonb_build_object('name', g.name, 'role', g.role) order by g.sort_order) from public.block_guests g where g.block_id = b.id
          and not exists (select 1 from hidden h where h.block_id = b.id and h.person_id is null)), '[]'::jsonb),
        'parts', coalesce((select jsonb_agg(jsonb_build_object('key', bp.client_key, 'title', bp.title, 'durationSeconds', bp.duration_seconds,
            'person', (select p.first_name || ' ' || p.last_name from public.people p where p.id = bp.person_id and p.org_id = m.org_id
              and (private.can_view_directory_person(p.org_id, p.id) or private.my_person(p.org_id, p.id))
              and not exists (select 1 from hidden h where h.block_id = b.id and coalesce(h.person_id, p.id) = p.id))) order by bp.sort_order, bp.id)
          from public.block_parts bp where bp.block_id = b.id), '[]'::jsonb)) order by b.sort_order)
      from public.meeting_blocks b where b.revision_id = r.id), '[]'::jsonb));
end $$;
revoke all on function public.led_draft(uuid) from public, anon;
grant execute on function public.led_draft(uuid) to authenticated;
