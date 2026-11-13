-- V2 E20 T6 (S5) · corregir una letra.
-- La letra vive en la biblioteca (songs.lyrics) y los repertorios la leen de ahí,
-- así que una corrección ya llega a las reuniones futuras o en curso. Esta
-- migración agrega lo que faltaba del acta (L1727–L1731):
--   · una reunión terminada conserva la letra que tenía (copia congelada al primer
--     cambio posterior al cierre);
--   · la copia compartida de reuniones no terminadas recibe la letra nueva, sin
--     tocar los demás campos ni la versión;
--   · historial con la versión anterior y quién corrigió;
--   · durante el vivo, aviso a Multimedia, Sonido y Sonido Stream (sin la letra).
create table private.song_lyrics_history (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id),
  song_id uuid not null references public.songs(id),
  previous_lyrics text,
  new_lyrics text,
  changed_by uuid references auth.users(id),
  changed_at timestamptz not null default clock_timestamp()
);
create index song_lyrics_history_song on private.song_lyrics_history(song_id, changed_at desc);
create index song_lyrics_history_org on private.song_lyrics_history(org_id);
create index song_lyrics_history_author on private.song_lyrics_history(changed_by);
create table private.repertoire_lyrics_frozen (
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  song_id uuid not null references public.songs(id),
  org_id uuid not null references public.organizations(id),
  lyrics text,
  frozen_at timestamptz not null default clock_timestamp(),
  primary key (meeting_id, song_id)
);
create index repertoire_lyrics_frozen_song on private.repertoire_lyrics_frozen(song_id);
create index repertoire_lyrics_frozen_org on private.repertoire_lyrics_frozen(org_id);
alter table private.song_lyrics_history enable row level security;
alter table private.repertoire_lyrics_frozen enable row level security;
revoke all on private.song_lyrics_history, private.repertoire_lyrics_frozen from public, anon, authenticated;

create function private.meeting_closed(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.meetings where id = p_meeting and status in ('finished', 'cancelled'))
    or exists (select 1 from public.meeting_live_state where meeting_id = p_meeting and status = 'finished')
$$;
create function private.item_lyrics(p_meeting uuid, p_song uuid, p_current text) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select f.lyrics from private.repertoire_lyrics_frozen f where f.meeting_id = p_meeting and f.song_id = p_song), p_current)
$$;
revoke all on function private.meeting_closed(uuid), private.item_lyrics(uuid, uuid, text) from public, anon, authenticated;

create function private.song_lyrics_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if new.lyrics is not distinct from old.lyrics then return null; end if;
  insert into private.song_lyrics_history(org_id, song_id, previous_lyrics, new_lyrics, changed_by)
  values (new.org_id, new.id, old.lyrics, new.lyrics, auth.uid());
  for r in select i.meeting_id from public.repertoire_items i where i.song_id = new.id and i.org_id = new.org_id loop
    if private.meeting_closed(r.meeting_id) then
      insert into private.repertoire_lyrics_frozen(meeting_id, song_id, org_id, lyrics)
      values (r.meeting_id, new.id, new.org_id, old.lyrics) on conflict do nothing;
    else
      update public.repertoire_shared s set items = (
        select coalesce(jsonb_agg(case when o ->> 'songId' = new.id::text then jsonb_set(o, '{lyrics}', coalesce(to_jsonb(new.lyrics), 'null'::jsonb)) else o end
          order by ord), '[]'::jsonb) from jsonb_array_elements(s.items) with ordinality t(o, ord))
      where s.meeting_id = r.meeting_id and s.items @> jsonb_build_array(jsonb_build_object('songId', new.id::text));
      if exists (select 1 from public.meeting_live_state where meeting_id = r.meeting_id and status = 'running') then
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
end $$;
revoke all on function private.song_lyrics_changed() from public, anon, authenticated;
create trigger song_lyrics_changed after update of lyrics on public.songs
for each row execute function private.song_lyrics_changed();

create function public.save_song_lyrics(p_org uuid, p_song uuid, p_lyrics text) returns void
language plpgsql security definer set search_path = '' as $$
declare txt text := nullif(btrim(coalesce(p_lyrics, '')), '');
begin
  if not private.is_music_writer(p_org) then raise exception 'Forbidden'; end if;
  if txt is null or char_length(txt) > 20000 then raise exception 'Invalid lyrics'; end if;
  update public.songs set lyrics = txt where id = p_song and org_id = p_org;
  if not found then raise exception 'Invalid song'; end if;
end $$;

-- «Letra actualizada» en el vivo: canciones del repertorio corregidas desde el inicio.
create function public.live_lyrics_updates(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; started timestamptz;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.is_member(m.org_id) or not (
    private.can(m.org_id, 'administer') or private.in_meeting_audience(m.id) or private.is_music_writer(m.org_id)
    or private.area_level(m.org_id, private.area_team(m.org_id, 'sound')) is not null
    or private.area_level(m.org_id, private.area_team(m.org_id, 'sound_stream')) is not null
    or private.area_level(m.org_id, private.area_team(m.org_id, 'multimedia')) is not null) then
    raise exception 'Forbidden';
  end if;
  select started_at into started from public.meeting_live_state where meeting_id = m.id;
  if started is null then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('songId', x.song_id, 'title', x.title, 'at', x.at) order by x.at desc)
    from (select h.song_id, s.title, max(h.changed_at) at from private.song_lyrics_history h
      join public.songs s on s.id = h.song_id
      where h.changed_at >= started and h.org_id = m.org_id
        and exists (select 1 from public.repertoire_items i where i.meeting_id = m.id and i.song_id = h.song_id)
      group by h.song_id, s.title) x), '[]'::jsonb);
end $$;
revoke all on function public.save_song_lyrics(uuid, uuid, text), public.live_lyrics_updates(uuid) from public, anon;
grant execute on function public.save_song_lyrics(uuid, uuid, text), public.live_lyrics_updates(uuid) to authenticated;

-- Los lectores de la letra respetan la copia congelada de las reuniones terminadas.
do $migration$
declare definition text; patched text; spec record;
begin
  for spec in select * from (values
    ('public.get_repertoire(uuid)', '''lyrics'', s.lyrics', '''lyrics'', private.item_lyrics(m.id, i.song_id, s.lyrics)'),
    ('private.repertoire_projection(uuid,boolean)', '''lyrics'', s.lyrics', '''lyrics'', private.item_lyrics(p_meeting, i.song_id, s.lyrics)'),
    ('public.get_material(uuid)', '''lyrics'', s.lyrics', '''lyrics'', private.item_lyrics(m.id, s.id, s.lyrics)'),
    ('private.material_fingerprint(uuid,uuid)', '''lyrics'',s.lyrics', '''lyrics'',private.item_lyrics(p_meeting,s.id,s.lyrics)')
  ) v(fn, old_text, new_text) loop
    definition := pg_get_functiondef(spec.fn::regprocedure);
    patched := replace(definition, spec.old_text, spec.new_text);
    if patched = definition then raise exception 'Expected lyrics reader not found: %', spec.fn; end if;
    execute patched;
  end loop;
end $migration$;
