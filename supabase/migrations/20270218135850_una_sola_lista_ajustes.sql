-- Two adjustments to one list of songs per meeting (20270218135700).
--
-- A. Joining the programme's songs to the Setlist raises its version. Choosing
--    voices or sharing joins them without saving the list: a screen opened before
--    kept a version that was still good, and saving it dropped those songs.
-- B. get_worship_view read the draft of a meeting never published to any member
--    who had its id. Now only to who may open that draft or loads the Setlist;
--    the rest get the empty answer.
--
-- No data is touched. The code published today keeps working with it.
--
-- Reverse: run again, from 20270218135700_una_sola_lista_de_canciones.sql, the
-- create or replace of private.adopt_program_songs and public.get_worship_view.

-- Called by the actions of who loads (save, voices, share): keeps in the Setlist
-- what it was showing and stops reading the programme.
create or replace function private.adopt_program_songs(p_meeting uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; keys uuid[]; before jsonb; changed uuid[]; rep public.meeting_repertoire;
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
  -- The list grew: a screen that saw the shorter one has an old version now. The
  -- row is put again and not updated: updating the version is how a save is
  -- logged (log_repertoire_saved), and nobody saved the list here.
  if keys is not null then
    delete from public.meeting_repertoire r where r.meeting_id = m.id returning * into rep;
    insert into public.meeting_repertoire(meeting_id, org_id, playlist_url, updated_by, updated_at, version)
    values (m.id, m.org_id, rep.playlist_url, rep.updated_by, coalesce(rep.updated_at, now()), coalesce(rep.version, 0) + 1);
  end if;
  -- An activity Multimedia already prepared with these same songs stays prepared.
  select array_agg(k) into changed from unnest(keys) k
   where not exists (select 1 from public.material_state t where t.meeting_id = m.id and t.block_key = k)
      or before ->> k::text is distinct from private.material_fingerprint(m.id, k);
  if changed is not null then perform private.on_material_input_changed(m.org_id, m.id, changed); end if;
end $$;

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
  -- publicada y, al final, la que se está editando (solo quien puede leerla).
  select s.revision_id into live_revision from public.meeting_live_state s
  where s.meeting_id = m.id;
  revision := coalesce(live_revision, m.published_revision_id);
  if revision is null then
    revision := coalesce(m.draft_revision_id,
      (select r.id from public.meeting_revisions r where r.meeting_id = m.id order by r.revision desc limit 1));
    -- Un borrador lo lee quien ya puede abrirlo (quien planifica o, en un ensayo,
    -- su equipo) y quien carga el Setlist. Para los demás no hay nada, ni la fecha.
    if not (private.revision_visible(revision) or private.can_load_setlist(m.org_id)) then
      return jsonb_build_object('date', '', 'hasBlock', false, 'blockId', null, 'blockTypeId', type_id, 'blockTitle', null,
        'shared', jsonb_build_object('shared', false, 'version', null, 'sharedAt', null),
        'source', null, 'programSongs', true, 'leaderName', null, 'songs', '[]'::jsonb);
    end if;
  end if;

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
