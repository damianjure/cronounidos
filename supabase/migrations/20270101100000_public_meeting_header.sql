-- Agenda pública: cabecera de la reunión (problema viejo 9, aprobado por el
-- propietario el 08/12/2026).
-- · public_meeting_header(meeting): el nombre de la iglesia, el título y la
--   serie de una reunión PUBLICADA (misma regla que public_agenda y
--   public_meeting_place). Sale de la revisión publicada: nunca borradores,
--   personas, notas ni otras columnas.
--
-- Reversa: drop function public.public_meeting_header(uuid);
create function public.public_meeting_header(p_meeting uuid)
returns table(church text, title text, series text)
language sql stable security definer set search_path = '' as $$
  select o.name, r.title, s.title
    from public.meetings m
    join public.meeting_revisions r on r.id = m.published_revision_id and r.meeting_id = m.id
    join public.organizations o on o.id = m.org_id
    left join public.series s on s.id = r.series_id and s.org_id = r.org_id
   where m.id = p_meeting and m.status = 'published' and r.published_at is not null
$$;
revoke all on function public.public_meeting_header(uuid) from public;
grant execute on function public.public_meeting_header(uuid) to anon, authenticated;
