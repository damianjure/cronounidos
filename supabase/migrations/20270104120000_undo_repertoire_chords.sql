-- Deshacer del repertorio y de los acordes (decisión del propietario, 10/12/2026).
--   · Repertorio: foto de la lista de Música (canciones, orden, bloque, tono y
--     playlist) en cada guardado que la cambia; se guardan las últimas 10 por
--     reunión. Deshacer restaura la anterior, no vuelve a compartir y se bloquea
--     con el vivo, porque pasa por el mismo guardado de siempre.
--   · Acordes: cifrado y tono juntos; la nota interna no se toca.
--   · Solo se deshace la última entrada, y si lo guardado ya no es lo que ella
--     dejó, avisa (40001) en vez de pisar el cambio de otra persona.
--   · Solo quien hoy escribe en Música (private.is_music_writer) lee las fotos.
-- Aditiva. El guardado público vigente no se reescribe: se envuelve.
-- Reversión: drop de las funciones y tablas de este archivo y devolver
-- private.save_repertoire_versioned a public.save_repertoire.

create table private.repertoire_history (
  id uuid primary key default gen_random_uuid(),
  -- Orden real de los cambios: dos fotos pueden compartir `changed_at`.
  seq bigint generated always as identity,
  org_id uuid not null references public.organizations(id) on delete cascade,
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  changed_at timestamptz not null default clock_timestamp(),
  changed_by uuid references auth.users(id) on delete set null,
  -- null: antes de este guardado no había repertorio.
  previous_items jsonb,
  previous_playlist text,
  new_items jsonb not null,
  new_playlist text,
  undoes_id uuid references private.repertoire_history(id) on delete set null
);
create index repertoire_history_meeting on private.repertoire_history(meeting_id, seq desc);
alter table private.repertoire_history enable row level security;
revoke all on private.repertoire_history from public, anon, authenticated;

create table private.song_chords_history (
  id uuid primary key default gen_random_uuid(),
  -- Orden real de los cambios: dos fotos pueden compartir `changed_at`.
  seq bigint generated always as identity,
  org_id uuid not null references public.organizations(id) on delete cascade,
  song_id uuid not null references public.songs(id) on delete cascade,
  changed_at timestamptz not null default clock_timestamp(),
  changed_by uuid references auth.users(id) on delete set null,
  previous_chords text,
  previous_key text,
  new_chords text,
  new_key text,
  undoes_id uuid references private.song_chords_history(id) on delete set null
);
create index song_chords_history_song on private.song_chords_history(song_id, seq desc);
alter table private.song_chords_history enable row level security;
revoke all on private.song_chords_history from public, anon, authenticated;

create function private.repertoire_snapshot(p_meeting uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('songId', i.song_id, 'blockKey', i.block_key, 'key', i.musical_key)
      order by i.position, i.song_id), '[]'::jsonb)
    from public.repertoire_items i where i.meeting_id = p_meeting
$$;
revoke all on function private.repertoire_snapshot(uuid) from public, anon, authenticated;

-- Guardado: el vigente pasa a private y el público lo envuelve con la foto.
alter function public.save_repertoire(uuid, jsonb, text, integer) set schema private;
alter function private.save_repertoire(uuid, jsonb, text, integer) rename to save_repertoire_versioned;
revoke all on function private.save_repertoire_versioned(uuid, jsonb, text, integer) from public, anon, authenticated;

create function public.save_repertoire(p_meeting uuid, p_items jsonb, p_playlist text, p_expected_version integer)
returns void language plpgsql security definer set search_path = '' as $$
declare had boolean; before_items jsonb; before_playlist text; after_items jsonb; after_playlist text;
begin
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
end $$;

create function public.undo_repertoire(p_meeting uuid, p_entry uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; h private.repertoire_history; cur_playlist text; cur_version integer;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting) for update;
  if auth.uid() is null or m.id is null or not private.is_music_writer(m.org_id) then raise exception 'Forbidden'; end if;
  select * into h from private.repertoire_history where id = p_entry and meeting_id = m.id;
  if h.id is null then raise exception 'Invalid entry'; end if;
  select r.playlist_url, r.version into cur_playlist, cur_version from public.meeting_repertoire r where r.meeting_id = m.id;
  if h.id is distinct from (select x.id from private.repertoire_history x where x.meeting_id = m.id order by x.seq desc limit 1)
     or private.repertoire_snapshot(m.id) is distinct from h.new_items
     or cur_playlist is distinct from h.new_playlist then
    raise exception 'Repertoire changed since' using errcode = '40001';
  end if;
  if h.previous_items is null then raise exception 'Nothing to undo'; end if;

  perform public.save_repertoire(m.id, h.previous_items, h.previous_playlist, coalesce(cur_version, 0));

  update private.repertoire_history set undoes_id = h.id
   where id = (select x.id from private.repertoire_history x where x.meeting_id = m.id order by x.seq desc limit 1);
  update private.music_change_events set kind = 'repertoire_undone'
   where txid = txid_current() and org_id = m.org_id and meeting_id = m.id and kind = 'repertoire_saved';
end $$;

create function public.list_repertoire_history(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; cur_items jsonb; cur_playlist text;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting);
  if auth.uid() is null or m.id is null or not private.is_music_writer(m.org_id) then raise exception 'Forbidden'; end if;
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
end $$;

-- Acordes: la foto la toma un disparador, venga de donde venga el cambio.
create function private.keep_song_chords() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o public.song_private;
begin
  if tg_op = 'UPDATE' then o := old; end if;
  if (new.chords, new.chords_key) is not distinct from (o.chords, o.chords_key) then return null; end if;
  insert into private.song_chords_history(org_id, song_id, changed_by, previous_chords, previous_key, new_chords, new_key)
  values (new.org_id, new.song_id, auth.uid(), o.chords, o.chords_key, new.chords, new.chords_key);
  return null;
end $$;
revoke all on function private.keep_song_chords() from public, anon, authenticated;
create trigger keep_song_chords after insert or update on public.song_private
  for each row execute function private.keep_song_chords();

create function public.undo_song_chords(p_org uuid, p_entry uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare h private.song_chords_history; s public.song_private;
begin
  if auth.uid() is null or not private.is_music_writer(p_org) then raise exception 'Forbidden'; end if;
  select * into h from private.song_chords_history where id = p_entry and org_id = p_org;
  if h.id is null then raise exception 'Invalid entry'; end if;
  select * into s from public.song_private where song_id = h.song_id and org_id = p_org for update;
  if s.song_id is null then raise exception 'Invalid song'; end if;
  if h.id is distinct from (select x.id from private.song_chords_history x where x.song_id = h.song_id order by x.seq desc limit 1)
     or (s.chords, s.chords_key) is distinct from (h.new_chords, h.new_key) then
    raise exception 'Chords changed since' using errcode = '40001';
  end if;
  if (h.previous_chords, h.previous_key) is not distinct from (s.chords, s.chords_key) then raise exception 'Nothing to undo'; end if;
  update public.song_private set chords = h.previous_chords, chords_key = h.previous_key,
    updated_by = auth.uid(), updated_at = now() where song_id = h.song_id;
  update private.song_chords_history set undoes_id = h.id
   where id = (select x.id from private.song_chords_history x where x.song_id = h.song_id order by x.seq desc limit 1);
  update private.music_change_events set kind = 'chords_undone'
   where txid = txid_current() and org_id = p_org and song_id = h.song_id and kind = 'chords_saved';
end $$;

create function public.list_song_chords_history(p_org uuid, p_song uuid, p_limit integer default 20) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare cur public.song_private;
begin
  if auth.uid() is null or not private.is_music_writer(p_org) then raise exception 'Forbidden'; end if;
  if not exists(select 1 from public.songs where id = p_song and org_id = p_org) then raise exception 'Invalid song'; end if;
  select * into cur from public.song_private where song_id = p_song and org_id = p_org;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'id', e.id, 'at', e.changed_at, 'actorId', e.changed_by, 'actorName', p.display_name,
        'chords', e.new_chords, 'key', e.new_key, 'isUndo', e.undoes_id is not null,
        'canUndo', (e.new_chords, e.new_key) is not distinct from (cur.chords, cur.chords_key)
          and (e.previous_chords, e.previous_key) is distinct from (cur.chords, cur.chords_key)
          and e.id = (select x.id from private.song_chords_history x where x.song_id = p_song order by x.seq desc limit 1))
        order by e.seq desc)
      from (select * from private.song_chords_history h where h.song_id = p_song and h.org_id = p_org
             order by h.seq desc limit least(greatest(coalesce(p_limit, 20), 1), 50)) e
      left join public.profiles p on p.user_id = e.changed_by), '[]'::jsonb);
end $$;

revoke all on function public.save_repertoire(uuid, jsonb, text, integer), public.undo_repertoire(uuid, uuid),
  public.list_repertoire_history(uuid), public.undo_song_chords(uuid, uuid),
  public.list_song_chords_history(uuid, uuid, integer) from public, anon;
grant execute on function public.save_repertoire(uuid, jsonb, text, integer), public.undo_repertoire(uuid, uuid),
  public.list_repertoire_history(uuid), public.undo_song_chords(uuid, uuid),
  public.list_song_chords_history(uuid, uuid, integer) to authenticated;
