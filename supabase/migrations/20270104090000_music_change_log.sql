-- Registro de cambios de Música y Multimedia (decisión del propietario,
-- 10/12/2026): quien escribe contenido sin facultad sigue pudiendo hacerlo, pero
-- cada cambio queda en el Historial (public.action_history) con quién, qué y
-- cuándo. Aditiva: no se redefine ninguna función de escritura; los cambios se
-- observan con disparadores sobre las tablas que ya escriben. Las letras ya
-- tienen su historial (private.song_lyrics_history) y no se duplican acá.
--
-- Nunca se copia contenido: el evento guarda tipo, autor, equipo, reunión y el
-- título de la canción, no las notas internas, los acordes ni las aclaraciones.
-- Un cambio sin usuario (sistema, semillas, propagaciones) no se registra.
create table private.music_change_events (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations(id) on delete cascade,
  at timestamptz not null default clock_timestamp(),
  source text not null check (source in ('music', 'multimedia')),
  kind text not null check (kind ~ '^[a-z_]{1,40}$'),
  -- Historial indefinido (E21): si se borrara la cuenta, el evento queda sin autor.
  actor_user_id uuid references auth.users(id) on delete set null,
  team_id uuid references public.teams(id) on delete set null,
  meeting_id uuid,
  song_id uuid,
  -- Título de la canción en el momento del cambio (sobrevive si se la elimina).
  subject text,
  txid bigint not null default txid_current()
);
create index music_change_events_org_at on private.music_change_events(org_id, at desc);
create index music_change_events_actor on private.music_change_events(actor_user_id);
create index music_change_events_team on private.music_change_events(team_id) where team_id is not null;
alter table private.music_change_events enable row level security;
revoke all on private.music_change_events from public, anon, authenticated;

-- Quien escribe una canción de la biblioteca: Música o, si no, Multimedia.
create function private.library_event_source(p_org uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when private.is_music_writer(p_org) then 'music' else 'multimedia' end
$$;

-- Camino único de registro. `p_once` junta en un solo evento las escrituras que
-- reemplazan un conjunto entero (borrar y volver a insertar filas) dentro de la
-- misma transacción. `p_admin_only` deja el evento sin equipo (solo Administración).
-- Solo se registra lo que hace la persona desde su propia llamada (profundidad 1):
-- lo que otro disparador propaga (p. ej. vincular un repertorio previo al crear
-- una reunión) no se le atribuye a quien creó la reunión. Un fallo al registrar
-- nunca frena una escritura válida: queda como aviso del servidor.
create function private.log_music_event(
  p_org uuid, p_source text, p_kind text, p_meeting uuid, p_song uuid,
  p_once boolean default false, p_admin_only boolean default false
) returns void
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_team uuid; v_title text;
begin
  if v_actor is null or pg_trigger_depth() > 1 then return; end if;
  if p_once and exists (
    select 1 from private.music_change_events e
     where e.txid = txid_current() and e.org_id = p_org and e.kind = p_kind and e.actor_user_id = v_actor
       and e.meeting_id is not distinct from p_meeting and e.song_id is not distinct from p_song) then
    return;
  end if;
  begin
    if not p_admin_only then
      v_team := private.area_team(p_org, case p_source when 'music' then 'music' else 'multimedia' end);
    end if;
    if p_song is not null then select s.title into v_title from public.songs s where s.id = p_song; end if;
    insert into private.music_change_events(org_id, source, kind, actor_user_id, team_id, meeting_id, song_id, subject)
    values (p_org, p_source, p_kind, v_actor, v_team, p_meeting, p_song, v_title);
  exception when others then
    raise warning 'music change log skipped: %', sqlerrm;
  end;
end $$;
revoke all on function private.library_event_source(uuid), private.log_music_event(uuid, text, text, uuid, uuid, boolean, boolean)
  from public, anon, authenticated;

-- Biblioteca ------------------------------------------------------------------
create function private.log_song_added() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.log_music_event(new.org_id, private.library_event_source(new.org_id), 'song_added', null, new.id);
  return null;
end $$;
create trigger log_song_added after insert on public.songs
  for each row execute function private.log_song_added();

create function private.log_song_media() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.bpm, new.spotify_url, new.youtube_url) is not distinct from (old.bpm, old.spotify_url, old.youtube_url) then return null; end if;
  perform private.log_music_event(new.org_id, private.library_event_source(new.org_id), 'song_media_changed', null, new.id);
  return null;
end $$;
create trigger log_song_media after update of bpm, spotify_url, youtube_url on public.songs
  for each row execute function private.log_song_media();

create function private.log_song_private() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o public.song_private;
begin
  if tg_op = 'UPDATE' then o := old; end if;
  if (new.chords, new.chords_key) is distinct from (o.chords, o.chords_key) then
    perform private.log_music_event(new.org_id, 'music', 'chords_saved', null, new.song_id);
  end if;
  if new.notes is distinct from o.notes then
    perform private.log_music_event(new.org_id, 'music', 'song_note_saved', null, new.song_id);
  end if;
  return null;
end $$;
create trigger log_song_private after insert or update on public.song_private
  for each row execute function private.log_song_private();

-- Repertorio de la reunión ---------------------------------------------------
-- El guardado público termina con `update ... set version = ...` (también la primera
-- vez, aunque el valor no cambie): una sola vez por guardado, items y lista juntos.
-- Vincular un repertorio previo solo inserta la fila y no pasa por acá.
create function private.log_repertoire_saved() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.log_music_event(new.org_id, 'music', 'repertoire_saved', new.meeting_id, null);
  return null;
end $$;
create trigger log_repertoire_saved after update of version on public.meeting_repertoire
  for each row execute function private.log_repertoire_saved();

create function private.log_lead_voices() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.meeting_song_leads := case when tg_op = 'DELETE' then old else new end;
begin
  if not exists (select 1 from public.meetings where id = r.meeting_id) then return null; end if;
  perform private.log_music_event(r.org_id, 'music', 'lead_voices_saved', r.meeting_id, r.song_id, true);
  return null;
end $$;
create trigger log_lead_voices after insert or delete on public.meeting_song_leads
  for each row execute function private.log_lead_voices();

create function private.log_worship_team() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.meeting_worship_team := case when tg_op = 'DELETE' then old else new end;
begin
  if not exists (select 1 from public.meetings where id = r.meeting_id) then return null; end if;
  perform private.log_music_event(r.org_id, 'music', 'worship_team_saved', r.meeting_id, null, true);
  return null;
end $$;
create trigger log_worship_team after insert or delete on public.meeting_worship_team
  for each row execute function private.log_worship_team();

create function private.log_worship_note() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.meeting_worship_note := case when tg_op = 'DELETE' then old else new end;
begin
  if tg_op = 'UPDATE' and new.note is not distinct from old.note then return null; end if;
  if not exists (select 1 from public.meetings where id = r.meeting_id) then return null; end if;
  perform private.log_music_event(r.org_id, 'music', 'worship_note_saved', r.meeting_id, null);
  return null;
end $$;
create trigger log_worship_note after insert or update or delete on public.meeting_worship_note
  for each row execute function private.log_worship_note();

-- Repertorio previo --------------------------------------------------------------
create function private.log_advance_saved() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.log_music_event(new.org_id, 'music', 'advance_saved', null, null);
  return null;
end $$;
create trigger log_advance_saved after insert on public.advance_repertoires
  for each row execute function private.log_advance_saved();

-- Elegir la reunión y reintentar el compartido, vistos desde la propia llamada
-- (los vínculos automáticos corren dentro de otro disparador y no se registran).
-- link_advance pasa siempre por «partial» y después por «linked»: elegir es
-- choose→partial; reintentar es partial→linked en una transacción que ni eligió
-- ni acaba de guardar el repertorio previo (guardar con una sola reunión posible
-- también lo vincula en el acto).
-- No se redefinen las funciones públicas: otras ramas las cambian.
create function private.log_advance_transition() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'choose' and new.status = 'partial' then
    perform private.log_music_event(new.org_id, 'music', 'advance_chosen', new.meeting_id, null);
  elsif old.status = 'partial' and new.status = 'linked' and not exists (
    select 1 from private.music_change_events e
     where e.txid = txid_current() and e.org_id = new.org_id
       and (e.kind = 'advance_saved' or (e.kind = 'advance_chosen' and e.meeting_id is not distinct from new.meeting_id))) then
    perform private.log_music_event(new.org_id, 'music', 'advance_retried', new.meeting_id, null);
  end if;
  return null;
end $$;
create trigger log_advance_transition after update of status on public.advance_repertoires
  for each row execute function private.log_advance_transition();

-- Multimedia --------------------------------------------------------------------
create function private.log_material_prepared() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.state <> 'prepared' or new.prepared_by is null
    or (old.state = 'prepared' and new.prepared_at is not distinct from old.prepared_at) then return null; end if;
  perform private.log_music_event(new.org_id, 'multimedia', 'material_prepared', new.meeting_id, null);
  return null;
end $$;
create trigger log_material_prepared after update on public.material_state
  for each row execute function private.log_material_prepared();

create function private.log_lyrics_reviewed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'reviewed' or (old.status = 'reviewed' and new.reviewed_at is not distinct from old.reviewed_at) then return null; end if;
  perform private.log_music_event(new.org_id, 'multimedia',
    case new.via when 'propresenter' then 'propresenter_updated' else 'lyrics_reviewed' end, new.meeting_id, new.song_id);
  return null;
end $$;
create trigger log_lyrics_reviewed after update on private.lyrics_reviews
  for each row execute function private.log_lyrics_reviewed();

-- El texto de la etiqueta no entra: cada área lee solo sus enlaces. Los enlaces
-- de Producción/Administración quedan sin equipo (los lee solo Administración).
create function private.log_block_link() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.block_links := case when tg_op = 'DELETE' then old else new end;
begin
  if not exists (select 1 from public.meetings where id = r.meeting_id) then return null; end if;
  perform private.log_music_event(r.org_id, case r.area when 'music' then 'music' else 'multimedia' end,
    case when tg_op = 'DELETE' then 'link_removed' else 'link_added' end, r.meeting_id, null, false, r.area = 'production');
  return null;
end $$;
create trigger log_block_link after insert or delete on public.block_links
  for each row execute function private.log_block_link();

revoke all on function private.log_song_added(), private.log_song_media(), private.log_song_private(),
  private.log_repertoire_saved(), private.log_lead_voices(), private.log_worship_team(), private.log_worship_note(),
  private.log_advance_saved(), private.log_advance_transition(), private.log_material_prepared(), private.log_lyrics_reviewed(), private.log_block_link()
  from public, anon, authenticated;

-- Lectura: mismas reglas que el resto del Historial (Administración todo; cada
-- Responsable lo de su equipo). Definición vigente de 20261220090000 con una sola
-- suma: el bloque de private.music_change_events.
do $migration$
declare definition text; patched text;
begin
  definition := pg_get_functiondef('public.action_history(uuid,uuid,text,uuid,timestamptz,timestamptz,integer,integer)'::regprocedure);
  patched := replace(definition,
    E'     where h.org_id = p_org\n  ),',
    E'     where h.org_id = p_org\n    union all\n    select c.at, c.source, c.kind, ''m'' || c.id::text, c.team_id, c.meeting_id, c.actor_user_id, c.subject, ''{}''::jsonb\n      from private.music_change_events c\n     where c.org_id = p_org\n  ),');
  if patched = definition then raise exception 'Expected action_history tail not found'; end if;
  execute patched;
end $migration$;
