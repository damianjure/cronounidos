-- U9 · Multimedia «Material» per block with a Nuevo/Preparado state, and the
-- song + lyrics that groups or special numbers hand over (loaded by Producción
-- when nobody with an account does). Tables are deny-all; everything goes
-- through the functions below. Blocks are keyed by meeting_blocks.client_key.
create table public.material_state (
  meeting_id uuid not null,
  block_key uuid not null,
  org_id uuid not null,
  state text not null check (state in ('new','prepared')),
  changed_at timestamptz not null default now(),
  prepared_by uuid references auth.users(id),
  prepared_at timestamptz,
  primary key (meeting_id, block_key),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete cascade
);
create table public.material_notes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  meeting_id uuid not null,
  block_key uuid not null,
  title text not null check (length(btrim(title)) between 1 and 120),
  lyrics text not null check (length(btrim(lyrics)) between 1 and 20000),
  added_by uuid references auth.users(id),
  by_production boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete cascade
);
create index material_notes_meeting_idx on public.material_notes(meeting_id, block_key);
alter table public.material_state enable row level security;
alter table public.material_notes enable row level security;
revoke all on public.material_state, public.material_notes from public, anon, authenticated;

create function private.is_multimedia_member(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.area_level(p_org, private.area_team(p_org, 'multimedia')) is not null
$$;
create function private.is_multimedia_writer(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.can(p_org, 'administer')
    or private.area_level(p_org, private.area_team(p_org, 'multimedia')) in ('responsible','collaborator'), false)
$$;

-- Real body of the U8 stub: back to «Nuevo» (and a notice) only when the block
-- was Preparado or had no state yet; already-Nuevo blocks do not notify again.
create or replace function private.on_material_input_changed(p_org uuid, p_meeting uuid, p_block_keys uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare k uuid; prev text; m public.meetings; mm uuid := private.area_team(p_org, 'multimedia'); activity text;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null then return; end if;
  for k in select distinct x from unnest(p_block_keys) x loop
    select state into prev from public.material_state where meeting_id = p_meeting and block_key = k for update;
    if prev = 'new' then continue; end if;
    insert into public.material_state(meeting_id, block_key, org_id, state) values (p_meeting, k, p_org, 'new')
    on conflict (meeting_id, block_key) do update set state = 'new', changed_at = now(), prepared_by = null, prepared_at = null;
    select b.name into activity from public.meeting_blocks b join public.meeting_revisions r on r.id = b.revision_id
      where r.meeting_id = p_meeting and b.client_key = k order by r.revision desc limit 1;
    insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
    select p_org, r.user_id, p_meeting, 'material_new',
      jsonb_build_object('title', m.title, 'date', to_char(m.date, 'YYYY-MM-DD'), 'time', to_char(m.start_local_time, 'HH24:MI'),
        'activity', coalesce(activity, 'Bloque'), 'reshared', prev is not null)
    from public.area_roles r join public.memberships ms on ms.org_id = r.org_id and ms.user_id = r.user_id and ms.status = 'approved'
    where r.org_id = p_org and r.team_id = mm and r.level in ('responsible','collaborator') and r.user_id is distinct from auth.uid();
  end loop;
end $$;

-- Lyrics or title edited in the library: every open repertoire using the song.
create function private.song_text_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if new.lyrics is not distinct from old.lyrics and new.title is not distinct from old.title then return null; end if;
  for r in select i.meeting_id, i.org_id, array_agg(i.block_key) as keys from public.repertoire_items i
           where i.song_id = new.id group by i.meeting_id, i.org_id loop
    if not private.meeting_locked(r.meeting_id) then
      perform private.on_material_input_changed(r.org_id, r.meeting_id, r.keys);
    end if;
  end loop;
  return null;
end $$;
create trigger song_text_changed after update of lyrics, title on public.songs for each row execute function private.song_text_changed();

create function public.get_material(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; rv uuid;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.is_member(m.org_id)
    or not (private.can(m.org_id, 'administer') or private.is_production(m.org_id) or private.is_multimedia_member(m.org_id)) then
    raise exception 'Forbidden';
  end if;
  select id into rv from public.meeting_revisions where meeting_id = m.id order by revision desc limit 1;
  return jsonb_build_object('locked', private.meeting_locked(m.id), 'blocks', coalesce((
    select jsonb_agg(jsonb_build_object('blockKey', b.client_key, 'name', b.name, 'position', b.sort_order,
      'state', coalesce(st.state, 'new'), 'preparedBy', st.prepared_by, 'preparedAt', st.prepared_at,
      'songs', coalesce((select jsonb_agg(jsonb_build_object('songId', s.id, 'title', s.title, 'lyrics', s.lyrics) order by i.position)
         from public.repertoire_items i join public.songs s on s.org_id = i.org_id and s.id = i.song_id
         where i.meeting_id = m.id and i.block_key = b.client_key), '[]'::jsonb),
      'notes', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'title', n.title, 'lyrics', n.lyrics, 'byProduction', n.by_production) order by n.created_at)
         from public.material_notes n where n.meeting_id = m.id and n.block_key = b.client_key), '[]'::jsonb))
      order by b.sort_order)
    from public.meeting_blocks b
    left join public.material_state st on st.meeting_id = m.id and st.block_key = b.client_key
    where b.revision_id = rv and (st.block_key is not null
      or exists(select 1 from public.repertoire_items i where i.meeting_id = m.id and i.block_key = b.client_key)
      or exists(select 1 from public.material_notes n where n.meeting_id = m.id and n.block_key = b.client_key))), '[]'::jsonb));
end $$;

create function public.mark_material_prepared(p_meeting uuid, p_block uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting for update;
  if m.id is null or not private.is_multimedia_writer(m.org_id) then raise exception 'Forbidden'; end if;
  if private.meeting_locked(m.id) then raise exception 'Live started'; end if;
  update public.material_state set state = 'prepared', prepared_by = auth.uid(), prepared_at = now()
  where meeting_id = m.id and block_key = p_block;
  if not found then raise exception 'No material'; end if;
end $$;

create function public.add_material_note(p_meeting uuid, p_block uuid, p_title text, p_lyrics text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; nid uuid; prod boolean; mine boolean;
begin
  select * into m from public.meetings where id = p_meeting for update;
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden'; end if;
  prod := private.can(m.org_id, 'administer') or private.is_production(m.org_id);
  mine := exists(select 1 from public.assignments a
    join public.meeting_blocks b on b.id = a.block_id join public.meeting_revisions r on r.id = b.revision_id
    where a.meeting_id = m.id and r.meeting_id = m.id and b.client_key = p_block
      and a.person_id = private.my_person_id(m.org_id) and a.status <> 'unavailable' and a.replaced_by_id is null);
  if not (prod or mine) then raise exception 'Forbidden'; end if;
  if private.meeting_locked(m.id) then raise exception 'Live started'; end if;
  if length(btrim(coalesce(p_title, ''))) not between 1 and 120 or length(btrim(coalesce(p_lyrics, ''))) not between 1 and 20000 then raise exception 'Invalid note'; end if;
  if not exists(select 1 from public.meeting_blocks b join public.meeting_revisions r on r.id = b.revision_id where r.meeting_id = m.id and b.client_key = p_block) then raise exception 'Invalid block'; end if;
  insert into public.material_notes(org_id, meeting_id, block_key, title, lyrics, added_by, by_production)
  values (m.org_id, m.id, p_block, btrim(p_title), btrim(p_lyrics), auth.uid(), prod and not mine) returning id into nid;
  perform private.on_material_input_changed(m.org_id, m.id, array[p_block]);
  return nid;
end $$;

revoke all on function private.is_multimedia_member(uuid), private.is_multimedia_writer(uuid), private.song_text_changed() from public, anon;
grant execute on function private.is_multimedia_member(uuid), private.is_multimedia_writer(uuid) to authenticated;
revoke all on function public.get_material(uuid), public.mark_material_prepared(uuid, uuid), public.add_material_note(uuid, uuid, text, text) from public, anon;
grant execute on function public.get_material(uuid), public.mark_material_prepared(uuid, uuid), public.add_material_note(uuid, uuid, text, text) to authenticated;
