-- «Te toca» dice la hora del turno propio, no la de inicio de la reunión
-- (recorrido por equipo 19/12/2026, hallazgo 6).
--
-- my_assignment_calendar agrega `activity_starts_at`: el inicio de la actividad
-- asignada (inicio de la reunión + duración de las actividades anteriores, la
-- misma cuenta que el programa). Es null si el puesto no cuelga de una
-- actividad. `starts_at` y `ends_at` no cambian: el archivo de calendario sigue
-- igual.
--
-- Aditiva en el contrato (una columna más al final). Cambia el tipo de retorno,
-- por eso se borra y se crea de nuevo con los mismos permisos.
-- Reversión: volver a la definición de 20261022130000_assignment_calendar.sql.

drop function if exists public.my_assignment_calendar();
create function public.my_assignment_calendar()
returns table (
  assignment_id uuid, meeting_id uuid, title text, starts_at timestamptz,
  ends_at timestamptz, team text, role text, activity text,
  status public.confirmation_status, activity_starts_at timestamptz
) language sql stable security definer set search_path = '' as $$
  select v.assignment_id, m.id, v.payload ->> 'title', r.scheduled_start,
    r.scheduled_start + make_interval(secs => coalesce(nullif((
      select sum(b.duration_seconds) from public.meeting_blocks b
      where b.revision_id = r.id), 0), 7200)),
    v.payload ->> 'team', v.payload ->> 'role', v.payload ->> 'activity',
    a.status,
    case when v.payload ? 'blockOrder' then r.scheduled_start
      + make_interval(secs => coalesce((
        select sum(x.duration_seconds) from (
          select b.duration_seconds,
            row_number() over (order by b.sort_order, b.id) as rn
          from public.meeting_blocks b where b.revision_id = r.id) x
        where x.rn < (v.payload ->> 'blockOrder')::int), 0))
    end
  from public.profiles me
  join public.meetings m on m.org_id = me.org_id and m.status = 'published'
  join public.meeting_revisions r on r.id = m.published_revision_id
  cross join lateral private.notice_visible_assignments(m.id) v
  join public.assignments a on a.id = v.assignment_id
  where me.user_id = auth.uid() and me.person_id is not null
    and private.is_member(me.org_id)
    and coalesce(r.local_date, m.date) >= current_date
    and exists (select 1 from public.assignments mine
      where mine.meeting_id = m.id and mine.person_id = me.person_id)
    and v.user_id = auth.uid() and v.approved
    and a.status <> 'unavailable'
  order by r.scheduled_start
$$;
revoke all on function public.my_assignment_calendar() from public, anon, authenticated;
grant execute on function public.my_assignment_calendar() to authenticated;
