-- E20: ajustes tras la revisión de RLS y la verificación independiente.
-- 1) live_lyrics_updates: quien no es de Música, Sonido ni Multimedia solo ve títulos de canciones ya compartidas.
-- 2) list_participation: mismo chequeo de equipo de la organización que set_participation.
-- 3) El aviso de letra corregida también sale con el vivo interrumpido.
do $m$
declare def text; patched text;
begin
  def := pg_get_functiondef('public.live_lyrics_updates(uuid)'::regprocedure);
  patched := replace(def, 'and exists (select 1 from public.repertoire_items i where i.meeting_id = m.id and i.song_id = h.song_id)',
    'and exists (select 1 from public.repertoire_items i where i.meeting_id = m.id and i.song_id = h.song_id)
        and (staff or exists (select 1 from public.repertoire_shared rs where rs.meeting_id = m.id
          and rs.items @> jsonb_build_array(jsonb_build_object(''songId'', h.song_id::text))))');
  if patched = def then raise exception 'live_lyrics_updates: patrón no encontrado'; end if;
  patched := replace(patched, 'declare m public.meetings; started timestamptz;', 'declare m public.meetings; started timestamptz; staff boolean;');
  patched := replace(patched, 'select started_at into started from public.meeting_live_state where meeting_id = m.id;',
    'staff := private.can(m.org_id, ''administer'') or private.is_music_writer(m.org_id)
    or private.area_level(m.org_id, private.area_team(m.org_id, ''sound'')) is not null
    or private.area_level(m.org_id, private.area_team(m.org_id, ''sound_stream'')) is not null
    or private.area_level(m.org_id, private.area_team(m.org_id, ''multimedia'')) is not null;
  select started_at into started from public.meeting_live_state where meeting_id = m.id;');
  execute patched;

  def := pg_get_functiondef('public.list_participation(uuid, uuid)'::regprocedure);
  patched := replace(def, 'if m.id is null or not private.can_record_participation(m.org_id, p_team) then',
    'if m.id is null or not exists (select 1 from public.teams where id = p_team and org_id = m.org_id)
    or not private.can_record_participation(m.org_id, p_team) then');
  if patched = def then raise exception 'list_participation: patrón no encontrado'; end if;
  execute patched;

  def := pg_get_functiondef('private.song_lyrics_changed()'::regprocedure);
  patched := replace(def, 'status = ''running'')', 'status in (''running'', ''interrupted''))');
  if patched = def then raise exception 'song_lyrics_changed: patrón no encontrado'; end if;
  execute patched;
end $m$;
