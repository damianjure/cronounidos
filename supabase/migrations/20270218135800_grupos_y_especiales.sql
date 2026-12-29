-- Groups and special numbers in one place (owner, 29/12/2026, step 8).
--
-- The Responsable of Música and the Coordinador may always load the song of a
-- choir, a quintet or a special; who sings it may too, if they have an account and
-- the meeting was published. Admin always can. The song may be saved without its
-- lyrics, which are completed later from the same place.
--
-- 1. material_notes.lyrics may be empty (null). Existing rows do not change.
-- 2. add_material_note follows the new rule; update_material_note completes or
--    corrects one, and is refused when somebody changed it since it was read;
--    get_group_songs is what the Setlist screen shows.
-- 3. get_material answers '' for a song without lyrics, which the code published
--    today already reads.
--
-- It goes before the code. Until the code is out, the old form in Material asks
-- the new rule: the Integrantes of Programa who are not singing are refused.
--
-- Reverse: complete the empty lyrics first (select id, title from
--   public.material_notes where lyrics is null), then
--   alter table public.material_notes alter column lyrics set not null;
--   drop function public.get_group_songs(uuid);
--   drop function public.update_material_note(uuid, text, text, text);
--   previous bodies of public.get_material (20270218135700) and
--   public.add_material_note (last one before this file);
--   drop function private.note_version(text, text);
--   drop function private.can_load_group_song(uuid, uuid);
--   drop function private.sings_in(uuid, uuid);

alter table public.material_notes alter column lyrics drop not null;

-- Whether this person sings in an activity of the PUBLISHED programme. There is no
-- mark for "sings": an assignment made for a technical team (Sonido, Transmisión,
-- Sonido Stream, Multimedia, Programa) or for one of their functions does not; any
-- other one, or one without team or function, does.
create or replace function private.sings_in(p_meeting uuid, p_block uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.meetings m
      join public.meeting_blocks b on b.revision_id = m.published_revision_id and b.client_key = p_block
      join public.assignments a on a.meeting_id = m.id and a.person_id = private.my_person_id(m.org_id)
        and a.status <> 'unavailable' and a.replaced_by_id is null
        and (a.block_id = b.id or exists (select 1 from public.block_assignment_links l where l.block_id = b.id and l.assignment_id = a.id))
      left join public.meeting_required_positions p on p.id = a.position_id
      left join public.roles f on f.id = coalesce(p.role_id, a.role_id)
     where m.id = p_meeting
       and not exists (select 1 from public.teams t where t.id in (p.team_id, a.team_id, f.team_id) and t.area_key <> 'music'))
$$;

create or replace function private.can_load_group_song(p_meeting uuid, p_block uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select private.is_member(m.org_id) and private.rehearsal_ok(m.id) and (private.is_music_lead(m.org_id)
        or private.is_program_responsible(m.org_id) or private.sings_in(m.id, p_block))
      from public.meetings m where m.id = p_meeting), false)
$$;
revoke all on function private.sings_in(uuid, uuid), private.can_load_group_song(uuid, uuid) from public, anon, authenticated;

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
      'notes', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'title', n.title, 'lyrics', coalesce(n.lyrics, ''), 'byProduction', n.by_production) order by n.created_at)
         from public.material_notes n where n.meeting_id = m.id and n.block_key = b.client_key), '[]'::jsonb))
      order by b.sort_order)
    from public.meeting_blocks b
    left join public.material_state st on st.meeting_id = m.id and st.block_key = b.client_key
    where b.revision_id = rv and (st.block_key is not null
      or exists(select 1 from private.setlist_items(m.id, false) i where i.meeting_id = m.id and i.block_key = b.client_key)
      or exists(select 1 from public.material_notes n where n.meeting_id = m.id and n.block_key = b.client_key))), '[]'::jsonb));
end $function$;

CREATE OR REPLACE FUNCTION public.add_material_note(p_meeting uuid, p_block uuid, p_title text, p_lyrics text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; nid uuid; prod boolean; mine boolean;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting) for update;
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  prod := private.can(m.org_id, 'administer') or private.is_production(m.org_id);
  mine := private.sings_in(m.id, p_block);
  if not private.can_load_group_song(m.id, p_block) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if private.meeting_locked(m.id) then raise exception 'Live started' using errcode = 'CU407'; end if;
  if length(btrim(coalesce(p_title, ''))) not between 1 and 120 or length(btrim(coalesce(p_lyrics, ''))) > 20000 then raise exception 'Invalid note' using errcode = 'CU109'; end if;
  if not exists(select 1 from public.meeting_blocks b join public.meeting_revisions r on r.id = b.revision_id where r.meeting_id = m.id and b.client_key = p_block) then raise exception 'Invalid block'; end if;
  insert into public.material_notes(org_id, meeting_id, block_key, title, lyrics, added_by, by_production)
  values (m.org_id, m.id, p_block, btrim(p_title), nullif(btrim(coalesce(p_lyrics, '')), ''), auth.uid(), prod and not mine) returning id into nid;
  perform private.on_material_input_changed(m.org_id, m.id, array[p_block]);
  return nid;
end $function$;

-- p_expected: the version of the song this person was looking at.
create or replace function private.note_version(p_title text, p_lyrics text) returns text
language sql immutable set search_path = '' as $$ select md5(jsonb_build_array(p_title, coalesce(p_lyrics, ''))::text) $$;
revoke all on function private.note_version(text, text) from public, anon, authenticated;

create or replace function public.update_material_note(p_note uuid, p_title text, p_lyrics text, p_expected text) returns void
language plpgsql security definer set search_path = '' as $$
declare n public.material_notes; m public.meetings; new_title text := btrim(coalesce(p_title, '')); new_lyrics text := nullif(btrim(coalesce(p_lyrics, '')), '');
begin
  select * into n from public.material_notes where id = p_note;
  select * into m from public.meetings where id = n.meeting_id for update;
  if m.id is null or not private.can_load_group_song(m.id, n.block_key) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if private.meeting_locked(m.id) then raise exception 'Live started' using errcode = 'CU407'; end if;
  if length(new_title) not between 1 and 120 or length(coalesce(new_lyrics, '')) > 20000 then raise exception 'Invalid note' using errcode = 'CU109'; end if;
  -- Read again with the meeting locked: a change saved while waiting is seen.
  select * into n from public.material_notes where id = p_note;
  if p_expected is distinct from private.note_version(n.title, n.lyrics) then raise exception 'Material version conflict' using errcode = 'CU402'; end if;
  update public.material_notes set title = new_title, lyrics = new_lyrics
   where id = n.id and (title, lyrics) is distinct from (new_title, new_lyrics);
  if found then perform private.on_material_input_changed(m.org_id, m.id, array[n.block_key]); end if;
end $$;

-- What the Setlist screen shows under "Grupos y especiales". The Responsable of
-- Música, the Coordinador and Admin see every activity; who sings, their own ones
-- of the published programme, never the ones of a draft.
-- Anybody else of the church gets an empty list, never an error.
create or replace function public.get_group_songs(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; watches boolean;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting);
  if auth.uid() is null or m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  watches := private.is_music_lead(m.org_id) or private.is_program_responsible(m.org_id);
  return jsonb_build_object('locked', private.meeting_locked(m.id), 'watches', watches, 'blocks', coalesce((
    select jsonb_agg(jsonb_build_object('blockKey', b.client_key, 'name', b.name, 'canLoad', b.can_load, 'songs', b.songs) order by b.sort_order)
    from (
      select x.client_key, x.name, x.sort_order, private.can_load_group_song(m.id, x.client_key) as can_load,
        coalesce((select t.kind = 'worship' from public.block_types t where t.id = x.block_type_id), false) as worship,
        coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'title', n.title, 'lyrics', coalesce(n.lyrics, ''),
            'version', private.note_version(n.title, n.lyrics)) order by n.created_at, n.id)
          from public.material_notes n where n.meeting_id = m.id and n.block_key = x.client_key), '[]'::jsonb) as songs
      from public.meeting_blocks x
      where x.revision_id = private.setlist_revision(m.id, watches) and x.kind = 'activity'
    ) b
    -- The worship activity has the Setlist: it is listed only for what it already had.
    where b.can_load and (jsonb_array_length(b.songs) > 0 or not b.worship)), '[]'::jsonb));
end $$;
revoke all on function public.update_material_note(uuid, text, text, text), public.get_group_songs(uuid) from public, anon;
grant execute on function public.update_material_note(uuid, text, text, text), public.get_group_songs(uuid) to authenticated;
