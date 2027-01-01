-- La versión que recibe la hoja corresponde a la misma escritura.
create or replace function public.save_repertoire_with_version(
  p_meeting uuid, p_items jsonb, p_playlist text, p_expected_version integer
)
returns integer
language plpgsql security definer set search_path = '' as $$
begin
  perform public.save_repertoire(p_meeting, p_items, p_playlist, p_expected_version);
  return private.setlist_version(p_meeting);
end $$;
revoke all on function public.save_repertoire_with_version(uuid, jsonb, text, integer) from public, anon;
grant execute on function public.save_repertoire_with_version(uuid, jsonb, text, integer) to authenticated;

-- La ficha de acordes no edita enlaces.
create or replace function public.update_song_bpm(p_song uuid, p_bpm integer)
returns void
language plpgsql security definer set search_path = '' as $$
declare s public.songs;
begin
  select * into s from public.songs where id = p_song;
  if s.id is null or auth.uid() is null or not private.is_member(s.org_id)
    or not private.is_music_writer(s.org_id) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  if p_bpm is not null and p_bpm not between 20 and 300 then raise exception 'Invalid bpm'; end if;
  update public.songs set bpm = p_bpm where id = s.id;
end $$;
revoke all on function public.update_song_bpm(uuid, integer) from public, anon;
grant execute on function public.update_song_bpm(uuid, integer) to authenticated;

-- Una lista ya compartida se puede actualizar aunque se quite su última canción.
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
  select * into rep from public.meeting_repertoire where meeting_id = m.id;
  select * into old from public.repertoire_shared where meeting_id = m.id;
  if old.meeting_id is null and jsonb_array_length(fresh) = 0 then
    raise exception 'Empty repertoire' using errcode = 'CU415';
  end if;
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
  -- Al vaciar la copia, cerramos los avisos de habilitación anteriores.
  -- Ambas audiencias reciben la actualización con los títulos quitados.
  if songs_total = 0 then
    update public.assignment_notifications
       set read_at = now()
     where org_id = m.org_id and meeting_id = m.id
       and kind = 'alabanza_habilitada' and read_at is null;
  end if;
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select m.org_id, a.user_id, m.id, 'repertoire_shared',
    jsonb_build_object('title', m.title, 'date', to_char(m.date, 'YYYY-MM-DD'), 'time', to_char(m.start_local_time, 'HH24:MI'),
      'reshared', old.meeting_id is not null, 'added', added, 'removed', removed, 'changed', changed)
  from (
    select a.user_id from private.meeting_audience(m.id) a
    where songs_total = 0 or not exists (
      select 1 from private.alabanza_notice_audience(m.id) x where x.user_id = a.user_id
    )
    union
    select x.user_id from private.alabanza_notice_audience(m.id) x where songs_total = 0
  ) a
  where a.user_id <> auth.uid();
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select m.org_id, x.user_id, m.id, 'alabanza_habilitada',
    jsonb_build_object('title', m.title, 'date', to_char(m.date, 'YYYY-MM-DD'), 'time', to_char(m.start_local_time, 'HH24:MI'),
      'songsCount', songs_total, 'lyricsMissing', songs_without_lyrics)
  from private.alabanza_notice_audience(m.id) x
  where songs_total > 0 and x.user_id <> auth.uid()
    and not exists(select 1 from public.assignment_notifications n where n.org_id = m.org_id and n.user_id = x.user_id
      and n.meeting_id = m.id and n.kind = 'alabanza_habilitada' and n.read_at is null);
  if relevant then
    perform private.on_music_relevant_change(m.org_id, m.id,
      jsonb_build_object('added', added, 'removed', removed, 'changed', changed,
        'playlistChanged', old.meeting_id is not null and old.playlist_url is distinct from rep.playlist_url));
  end if;
  return ver;
end $function$;
