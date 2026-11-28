-- Alabanza (S6) 🔒 · «Aviso "alabanza habilitada"». Cuando Música da el OK
-- («Compartir», public.share_repertoire y su copia public.repertoire_shared) el
-- aviso alabanza_habilitada (valor del enum agregado en
-- 20261216200000_notice_kind_alabanza.sql) va a:
--   · siempre los Responsables de Multimedia;
--   · más la persona asignada ese día a la función «Letras» de Multimedia, si la
--     hay. Sin «Letras» ese día los Responsables lo reciben igual y nada falla.
-- Multimedia recibe SOLO ese aviso: los destinatarios del aviso nuevo no
-- reciben el general de «repertorio compartido», y el resto de la audiencia
-- sigue recibiendo el general sin cambios.
--
-- No se crea un camino de «Compartir» paralelo: se re-crea la misma función con
-- la misma firma y el mismo retorno (la versión de
-- 20261030120100_area_reset_sticks.sql), y la audiencia del aviso nuevo vive en
-- una función propia de solo lectura.
--
-- La función «Letras» se busca por nombre normalizado (private.normalize_text,
-- la misma regla con que el proyecto reconoce «Música» o «Sonido»), así que
-- «Letras», «LETRAS» o «letras» son la misma función. No hay hoy un marcador
-- estable: las funciones son filas de public.roles y solo llevan nombre. Si más
-- adelante hiciera falta un marcador, el camino barato es una columna de clave
-- en public.roles —no un schema ni una tabla nueva—; no se inventa acá.
--
-- El payload no lleva letra, acordes ni artista: título, fecha, hora y dos
-- conteos (canciones y canciones sin letra), con la misma regla de «tiene letra»
-- que public.get_worship_view (private.item_lyrics). Idempotente como los demás
-- avisos agrupados: con un aviso pendiente sin leer de la misma persona y
-- reunión no se duplica.
--
-- No se aplicó nunca. Reversión: volver a crear public.share_repertoire con el
-- cuerpo de 20261030120100_area_reset_sticks.sql y
-- drop function private.alabanza_notice_audience(uuid);

-- Quién recibe «alabanza habilitada»: Responsables de Multimedia + la persona
-- asignada ese día a la función «Letras» de Multimedia. Solo cuentas aprobadas,
-- igual que la audiencia de la reunión.
create function private.alabanza_notice_audience(p_meeting uuid) returns table(user_id uuid)
language sql stable security definer set search_path = '' as $$
  with m as (select id, org_id from public.meetings where id = p_meeting)
  select distinct u.user_id from (
    select r.user_id from public.area_roles r, m
      where r.org_id = m.org_id
        and r.team_id = private.area_team(m.org_id, 'multimedia')
        and r.level = 'responsible'
    union
    select pr.user_id from public.assignments a
      join m on a.meeting_id = m.id
      join public.meeting_required_positions mp on mp.id = a.position_id
      join public.teams t on t.org_id = a.org_id and t.id = mp.team_id and t.area_key = 'multimedia'
      join public.roles ro on ro.org_id = a.org_id and ro.id = coalesce(mp.role_id, a.role_id)
      join public.profiles pr on pr.org_id = a.org_id and pr.person_id = a.person_id
      where a.status <> 'unavailable' and a.replaced_by_id is null
        and private.normalize_text(ro.name) = 'letras'
  ) u
  join public.memberships ms on ms.org_id = (select org_id from m) and ms.user_id = u.user_id and ms.status = 'approved'
$$;
revoke all on function private.alabanza_notice_audience(uuid) from public, anon, authenticated;

create or replace function public.share_repertoire(p_meeting uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; old public.repertoire_shared; fresh jsonb; ver integer; rep public.meeting_repertoire;
        added jsonb; removed jsonb; changed jsonb; relevant boolean;
        songs_total integer; songs_without_lyrics integer;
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
end $$;
