-- Alabanza (S9, S10) 🔒 · «Lectura acotada para la tarjeta cerrada y "Sigue"».
-- La copia compartida del repertorio (public.repertoire_shared) lleva la letra
-- completa y el artista: apuntar ahí la tarjeta cerrada del programa y «Sigue»
-- en En vivo pondría las letras en el vivo. Esta migración crea una lectura
-- propia y acotada para esas dos pantallas. No cambia ni reemplaza
-- public.get_repertoire, no toca la letra, el artista, los acordes ni ninguna
-- política: es una función nueva, de solo lectura, que nunca se otorga a anon.
--
-- Qué devuelve, para una reunión:
--   · date        la fecha de la reunión.
--   · hasBlock / blockId / blockTypeId / blockTitle
--                 si ese día tiene la actividad Alabanza, reconocida por el
--                 tipo guardado (block_types.kind = 'worship', S2) —nunca por el
--                 título ni por meeting_blocks.kind—, con su título editable.
--                 El id y el id del tipo son lo único que permite a las dos
--                 pantallas saber qué actividad es, sin mirar nombres.
--   · shared      { shared, version, sharedAt }: el estado del «Compartir» que
--                 ya existe (S5). Antes del OK el programa no muestra la lista.
--   · source      'shared' | 'block_songs' | null: de dónde salieron las
--                 canciones. Las dos fuentes nunca se mezclan en un payload.
--   · leaderName  el responsable del día, con el nombre resuelto (fue pedido).
--                 Es el único nombre que viaja: se resuelve con la función que
--                 diga «líder» o «responsable» en la asignación de la actividad
--                 —la misma regla del «Responsable: …» que la tarjeta del vivo
--                 ya usa (src/lib/live/songs.ts)—. Sin función marcada, null.
--   · songs       por canción: position, title, hasLyrics (derivado, sin el
--                 texto), youtubeUrl y spotifyUrl solo cuando existen, y
--                 leadIds con las voces principales como ids de persona, en
--                 orden y topadas en tres. Nunca letra, artista, acordes ni
--                 otros nombres resueltos.
--
-- De dónde salen las canciones (decidido, no se mezcla):
--   1. Si la reunión tiene copia compartida, manda public.repertoire_shared
--      (posición y orden de Música) y las voces de public.meeting_song_leads.
--      Antes del OK solo hay borrador de Música y el programa no lo ve.
--   2. Si no hay copia compartida, las reuniones ya armadas siguen leyendo
--      public.block_songs de la actividad, con su voz única de siempre
--      (block_songs.lead_person_id) como una lista de un id. Así lo viejo sigue
--      leyéndose como hoy (S1, S11), sin migrar ni tocar nada.
--   3. Con las dos fuentes en la misma reunión gana la copia compartida: nunca
--      se suman ni se intercalan canciones de las dos.
--   4. Sin copia compartida y sin canciones en el bloque, la lista es vacía y
--      no es un error.
--
-- Audiencia: la misma puerta que public.get_repertoire (miembro de la iglesia y
-- private.rehearsal_ok), así que un ensayo de otro equipo y otra iglesia quedan
-- afuera, y el anónimo no ejecuta la función (sin grant). La letra y el
-- artista quedan donde estaban: privados de Música, y el borrador de Música
-- nunca llega al programa por acá.
--
-- No se aplicó nunca. Reversión: drop function public.get_worship_view(uuid);

create function public.get_worship_view(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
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
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden'; end if;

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
                  else jsonb_build_object('spotifyUrl', s.spotify_url) end as song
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
    'leaderName', leader_name,
    'songs', songs);
end $$;

revoke all on function public.get_worship_view(uuid) from public, anon;
grant execute on function public.get_worship_view(uuid) to authenticated;
