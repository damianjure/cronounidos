-- Partes en la vista de lectura (12/12/2026, propietario): quien sirve tiene que
-- ver «Coro», su duración, quién y qué canción, no solo quien edita.
-- `block_parts` sigue cerrada (20261031100000): sus notas por área no se pueden
-- filtrar con RLS. Esta función devuelve solo lo que se puede mostrar y sigue a
-- la fila: quien ve la actividad (misma regla que meeting_blocks) ve sus partes.
-- El nombre sigue la regla del directorio de personas y las canciones la de
-- block_songs (read_content). Nunca devuelve notas.
create function public.get_program_parts(p_revision uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'blockKey', b.client_key,
    'parts', (
      select jsonb_agg(jsonb_build_object(
        'key', p.client_key,
        'title', p.title,
        'durationSeconds', p.duration_seconds,
        'person', (
          select pe.first_name || ' ' || pe.last_name from public.people pe
          where pe.id = p.person_id and pe.org_id = p.org_id
            and (private.can_view_directory_person(pe.org_id, pe.id)
              or private.my_person(pe.org_id, pe.id))),
        'songIds', coalesce((
          select jsonb_agg(s.song_id order by s.sort_order)
          from public.block_songs s
          where s.block_id = b.id and s.part_client_key = p.client_key
            and private.block_can(b.id, 'read_content')), '[]'::jsonb)
      ) order by p.sort_order, p.id)
      from public.block_parts p where p.block_id = b.id)
  )), '[]'::jsonb)
  from public.meeting_blocks b
  where b.revision_id = p_revision
    and private.revision_visible(b.revision_id)
    and exists (select 1 from public.block_parts p where p.block_id = b.id);
$$;

revoke all on function public.get_program_parts(uuid) from public, anon;
grant execute on function public.get_program_parts(uuid) to authenticated;
