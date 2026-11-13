-- V2 E20 T8 (S7) · repertorio preparado antes de que exista la reunión.
-- Música lo prepara para una fecha concreta o para una «base» (tipo de reunión).
-- Al crearse la reunión correspondiente se vincula y se comparte con los equipos
-- autorizados, una sola vez, sin publicar la reunión. Con varias reuniones
-- posibles pide elegir; si falla el compartido queda parcial y se reintenta.
-- No hay plantillas de repertorio. Tabla cerrada: todo pasa por las funciones.
create table public.advance_repertoires (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id),
  kind text not null check (kind in ('date', 'type')),
  target_date date,
  meeting_type_id uuid,
  playlist_url text check (playlist_url is null or playlist_url ~ '^https://(open[.]spotify[.]com/playlist/[A-Za-z0-9]{22}|www[.]youtube[.]com/playlist[?]list=[-A-Za-z0-9_]{10,64})$'),
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 60),
  status text not null default 'waiting' check (status in ('waiting', 'choose', 'linked', 'partial')),
  meeting_id uuid references public.meetings(id) on delete set null,
  error text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default clock_timestamp(),
  linked_at timestamptz,
  foreign key (org_id, meeting_type_id) references public.meeting_types(org_id, id),
  check ((kind = 'date' and target_date is not null and meeting_type_id is null) or (kind = 'type' and meeting_type_id is not null and target_date is null))
);
create index advance_repertoires_org on public.advance_repertoires(org_id, status);
create index advance_repertoires_meeting on public.advance_repertoires(meeting_id) where meeting_id is not null;
create index advance_repertoires_author on public.advance_repertoires(created_by);
alter table public.advance_repertoires enable row level security;
revoke all on public.advance_repertoires from public, anon, authenticated;

create function private.advance_candidates(p_adv uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.id from public.advance_repertoires a join public.meetings m on m.org_id = a.org_id
  where a.id = p_adv and m.status <> 'cancelled' and not private.meeting_closed(m.id)
    and not exists (select 1 from public.repertoire_items i where i.meeting_id = m.id)
    and not exists (select 1 from public.advance_repertoires o where o.meeting_id = m.id and o.id <> a.id and o.status in ('linked', 'partial'))
    and ((a.kind = 'date' and m.date = a.target_date) or (a.kind = 'type' and m.meeting_type_id = a.meeting_type_id and m.date >= current_date))
$$;

-- Primera actividad de música (o la primera del orden) de la última revisión.
create function private.advance_block(p_meeting uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select b.client_key from public.meeting_blocks b
  where b.revision_id = (select r.id from public.meeting_revisions r where r.meeting_id = p_meeting order by r.revision desc limit 1)
  order by (b.name ~* '(alabanza|m[uú]sica|adoraci[oó]n)') desc, b.sort_order limit 1
$$;

create function private.share_advance(p_meeting uuid, p_actor uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; rep public.meeting_repertoire; fresh jsonb;
begin
  select * into m from public.meetings where id = p_meeting;
  if exists (select 1 from public.repertoire_shared where meeting_id = m.id) then return; end if;
  fresh := private.repertoire_projection(m.id, true);
  if jsonb_array_length(fresh) = 0 then raise exception 'Empty repertoire'; end if;
  select * into rep from public.meeting_repertoire where meeting_id = m.id;
  insert into public.repertoire_shared(meeting_id, org_id, version, shared_by, playlist_url, items)
  values (m.id, m.org_id, 1, p_actor, rep.playlist_url, fresh);
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select m.org_id, a.user_id, m.id, 'repertoire_shared',
    jsonb_build_object('title', m.title, 'date', to_char(m.date, 'YYYY-MM-DD'), 'time', to_char(m.start_local_time, 'HH24:MI'),
      'reshared', false, 'added', (select coalesce(jsonb_agg(n ->> 'title' order by (n ->> 'position')::int), '[]') from jsonb_array_elements(fresh) n),
      'removed', '[]'::jsonb, 'changed', '[]'::jsonb)
  from private.meeting_audience(m.id) a where a.user_id is distinct from p_actor;
end $$;

create function private.link_advance(p_adv uuid, p_meeting uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.advance_repertoires; m public.meetings; bk uuid; it jsonb; idx integer := 0;
begin
  select * into a from public.advance_repertoires where id = p_adv for update;
  select * into m from public.meetings where id = p_meeting;
  bk := private.advance_block(m.id);
  if bk is null then raise exception 'Meeting has no activities'; end if;
  for it in select * from jsonb_array_elements(a.items) loop
    if exists (select 1 from public.songs where id = (it ->> 'songId')::uuid and org_id = a.org_id and active) then
      insert into public.repertoire_items(meeting_id, org_id, song_id, position, block_key, musical_key)
      values (m.id, m.org_id, (it ->> 'songId')::uuid, idx, bk, nullif(btrim(coalesce(it ->> 'key', '')), ''))
      on conflict do nothing;
      idx := idx + 1;
    end if;
  end loop;
  insert into public.meeting_repertoire(meeting_id, org_id, playlist_url, updated_by) values (m.id, m.org_id, a.playlist_url, a.created_by)
  on conflict (meeting_id) do update set playlist_url = excluded.playlist_url, updated_at = now();
  update public.advance_repertoires set status = 'partial', error = 'share_failed', meeting_id = m.id where id = a.id;
  begin
    perform private.share_advance(m.id, auth.uid());
    update public.advance_repertoires set status = 'linked', error = null, linked_at = clock_timestamp() where id = a.id;
  exception when others then
    -- El compartido se deshace solo; las canciones vinculadas quedan y se puede reintentar.
    update public.advance_repertoires set status = 'partial', error = 'share_failed', meeting_id = m.id where id = a.id;
  end;
end $$;

create function private.resolve_advance(p_adv uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.advance_repertoires; n integer; only_one uuid;
begin
  select * into a from public.advance_repertoires where id = p_adv for update;
  if a.id is null or a.status not in ('waiting', 'choose') then return; end if;
  select count(*), min(c::text)::uuid into n, only_one from private.advance_candidates(a.id) c;
  if n = 0 then update public.advance_repertoires set status = 'waiting' where id = a.id;
  elsif n > 1 then update public.advance_repertoires set status = 'choose' where id = a.id;
  elsif private.advance_block(only_one) is null then update public.advance_repertoires set status = 'waiting' where id = a.id;
  else perform private.link_advance(a.id, only_one);
  end if;
end $$;

create function private.on_meeting_for_advance() returns trigger
language plpgsql security definer set search_path = '' as $$
declare a record;
begin
  for a in select id from public.advance_repertoires where org_id = new.org_id and status in ('waiting', 'choose')
    and ((kind = 'date' and target_date = new.date) or (kind = 'type' and meeting_type_id = new.meeting_type_id)) loop
    perform private.resolve_advance(a.id);
  end loop;
  return null;
end $$;
create function private.on_block_for_advance() returns trigger
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; a record;
begin
  if not exists (select 1 from public.advance_repertoires where org_id = new.org_id and status = 'waiting') then return null; end if;
  select mm.* into m from public.meetings mm join public.meeting_revisions r on r.meeting_id = mm.id where r.id = new.revision_id;
  if m.id is null then return null; end if;
  for a in select id from public.advance_repertoires where org_id = m.org_id and status = 'waiting'
    and ((kind = 'date' and target_date = m.date) or (kind = 'type' and meeting_type_id = m.meeting_type_id)) loop
    perform private.resolve_advance(a.id);
  end loop;
  return null;
end $$;
revoke all on function private.advance_candidates(uuid), private.advance_block(uuid), private.share_advance(uuid, uuid), private.link_advance(uuid, uuid),
  private.resolve_advance(uuid), private.on_meeting_for_advance(), private.on_block_for_advance() from public, anon, authenticated;
create trigger advance_on_meeting after insert or update of date, meeting_type_id on public.meetings
  for each row execute function private.on_meeting_for_advance();
create trigger advance_on_block after insert on public.meeting_blocks
  for each row execute function private.on_block_for_advance();

create function public.save_advance_repertoire(p_org uuid, p_kind text, p_date date, p_type uuid, p_items jsonb, p_playlist text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare it jsonb; seen uuid[] := array[]::uuid[]; sid uuid; k text; clean jsonb := '[]'::jsonb; nid uuid;
begin
  if not private.is_music_writer(p_org) then raise exception 'Forbidden'; end if;
  if p_kind is null or p_kind not in ('date', 'type') or (p_kind = 'date' and (p_date is null or p_type is not null))
    or (p_kind = 'type' and (p_type is null or p_date is not null)
      or (p_kind = 'type' and not exists (select 1 from public.meeting_types where id = p_type and org_id = p_org))) then
    raise exception 'Invalid target';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 60 then raise exception 'Invalid items'; end if;
  if p_playlist is not null and p_playlist !~ '^https://(open[.]spotify[.]com/playlist/[A-Za-z0-9]{22}|www[.]youtube[.]com/playlist[?]list=[-A-Za-z0-9_]{10,64})$' then raise exception 'Invalid playlist'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    begin sid := (it ->> 'songId')::uuid; exception when others then raise exception 'Invalid song'; end;
    k := nullif(btrim(coalesce(it ->> 'key', '')), '');
    if not exists (select 1 from public.songs where id = sid and org_id = p_org and active) then raise exception 'Invalid song'; end if;
    if k is not null and length(k) > 12 then raise exception 'Invalid key'; end if;
    if sid = any(seen) then raise exception 'Duplicate song'; end if;
    seen := seen || sid;
    clean := clean || jsonb_build_array(jsonb_build_object('songId', sid, 'key', k));
  end loop;
  insert into public.advance_repertoires(org_id, kind, target_date, meeting_type_id, playlist_url, items, created_by)
  values (p_org, p_kind, p_date, p_type, p_playlist, clean, auth.uid()) returning id into nid;
  perform private.resolve_advance(nid);
  return nid;
end $$;

create function public.list_advance_repertoires(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_music_writer(p_org) then raise exception 'Forbidden'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'kind', a.kind, 'date', a.target_date, 'typeId', a.meeting_type_id,
      'typeName', t.name, 'status', a.status, 'meetingId', a.meeting_id, 'error', a.error, 'songs', jsonb_array_length(a.items),
      'candidates', case when a.status = 'choose' then (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'date', m.date) order by m.date, m.id), '[]'::jsonb)
        from private.advance_candidates(a.id) c join public.meetings m on m.id = c) else '[]'::jsonb end) order by a.created_at desc)
    from public.advance_repertoires a left join public.meeting_types t on t.id = a.meeting_type_id and t.org_id = a.org_id
    where a.org_id = p_org), '[]'::jsonb);
end $$;

create function public.choose_advance_meeting(p_adv uuid, p_meeting uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.advance_repertoires;
begin
  select * into a from public.advance_repertoires where id = p_adv for update;
  if a.id is null or not private.is_music_writer(a.org_id) then raise exception 'Forbidden'; end if;
  if a.status <> 'choose' then raise exception 'Nothing to choose'; end if;
  if not exists (select 1 from private.advance_candidates(a.id) c where c = p_meeting) then raise exception 'Invalid meeting'; end if;
  perform private.link_advance(a.id, p_meeting);
end $$;

create function public.retry_advance_repertoire(p_adv uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.advance_repertoires;
begin
  select * into a from public.advance_repertoires where id = p_adv for update;
  if a.id is null or not private.is_music_writer(a.org_id) then raise exception 'Forbidden'; end if;
  if a.status <> 'partial' or a.meeting_id is null then return; end if;
  perform private.share_advance(a.meeting_id, auth.uid());
  update public.advance_repertoires set status = 'linked', error = null, linked_at = clock_timestamp() where id = a.id;
end $$;

create function public.discard_advance_repertoire(p_adv uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.advance_repertoires;
begin
  select * into a from public.advance_repertoires where id = p_adv for update;
  if a.id is null or not private.is_music_writer(a.org_id) then raise exception 'Forbidden'; end if;
  if a.status not in ('waiting', 'choose') then raise exception 'Already linked'; end if;
  delete from public.advance_repertoires where id = a.id;
end $$;
revoke all on function public.save_advance_repertoire(uuid, text, date, uuid, jsonb, text), public.list_advance_repertoires(uuid),
  public.choose_advance_meeting(uuid, uuid), public.retry_advance_repertoire(uuid), public.discard_advance_repertoire(uuid) from public, anon;
grant execute on function public.save_advance_repertoire(uuid, text, date, uuid, jsonb, text), public.list_advance_repertoires(uuid),
  public.choose_advance_meeting(uuid, uuid), public.retry_advance_repertoire(uuid), public.discard_advance_repertoire(uuid) to authenticated;
