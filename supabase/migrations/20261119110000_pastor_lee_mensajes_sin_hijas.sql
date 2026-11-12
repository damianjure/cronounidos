-- Cierre V2 · D1 (ajuste). El Pastor lee mensajes de la agenda publicada, pero
-- no los de un programa paralelo (hija): su visibilidad depende de la
-- participación (ROLES-V2 §4) y el inventario de lectores de reuniones exige el
-- criterio `parent_meeting_id`. Misma firma y grants que en 20261119090000.
create or replace function private.pastor_reads_message(p_message uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists(
    select 1 from public.block_messages bm
      join public.meeting_blocks b on b.id = bm.block_id and b.org_id = bm.org_id
      join public.meeting_revisions r on r.id = b.revision_id and r.published_at is not null
      join public.meetings m on m.id = r.meeting_id and m.published_revision_id = r.id and m.parent_meeting_id is null
    where bm.message_id = p_message and private.is_pastor(bm.org_id, auth.uid()))
$$;
create or replace function private.pastor_reads_block(p_block uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists(
    select 1 from public.meeting_blocks b
      join public.meeting_revisions r on r.id = b.revision_id and r.published_at is not null
      join public.meetings m on m.id = r.meeting_id and m.published_revision_id = r.id and m.parent_meeting_id is null
    where b.id = p_block and private.is_pastor(b.org_id, auth.uid()))
$$;
