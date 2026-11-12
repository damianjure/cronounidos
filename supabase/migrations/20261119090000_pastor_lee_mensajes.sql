-- Cierre V2 · D1 (decisión del propietario): un Pastor sin otras facultades lee
-- los mensajes de la agenda publicada (título y línea del predicador). Solo
-- lectura, solo de mensajes que están en un bloque de una revisión publicada;
-- no concede `read_content` (canciones, anuncios y demás siguen cerrados) ni
-- abre borradores. Aditiva: sustituye dos políticas de lectura y la función que
-- las replica para el predicador.
create function private.pastor_reads_message(p_message uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists(
    select 1 from public.block_messages bm
      join public.meeting_blocks b on b.id = bm.block_id and b.org_id = bm.org_id
      join public.meeting_revisions r on r.id = b.revision_id and r.published_at is not null
      join public.meetings m on m.id = r.meeting_id and m.published_revision_id = r.id
    where bm.message_id = p_message and private.is_pastor(bm.org_id, auth.uid()))
$$;
revoke all on function private.pastor_reads_message(uuid) from public, anon;
grant execute on function private.pastor_reads_message(uuid) to authenticated;

create function private.pastor_reads_block(p_block uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists(
    select 1 from public.meeting_blocks b
      join public.meeting_revisions r on r.id = b.revision_id and r.published_at is not null
      join public.meetings m on m.id = r.meeting_id and m.published_revision_id = r.id
    where b.id = p_block and private.is_pastor(b.org_id, auth.uid()))
$$;
revoke all on function private.pastor_reads_block(uuid) from public, anon;
grant execute on function private.pastor_reads_block(uuid) to authenticated;

drop policy if exists read_rows on public.messages;
create policy read_rows on public.messages for select to authenticated
  using (private.can(org_id, 'read_content')
    or exists(select 1 from public.block_messages bm where bm.message_id = messages.id and private.block_can(bm.block_id, 'read_content'))
    or private.pastor_reads_message(id));

drop policy if exists read_rows on public.block_messages;
create policy read_rows on public.block_messages for select to authenticated
  using (private.block_can(block_id, 'read_content') or private.pastor_reads_block(block_id));

create or replace function private.message_readable(p_message uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.messages m where m.id = p_message and (
    private.can(m.org_id, 'read_content')
    or private.pastor_reads_message(m.id)
    or exists(select 1 from public.block_messages bm where bm.message_id = m.id and private.block_can(bm.block_id, 'read_content'))))
$$;
