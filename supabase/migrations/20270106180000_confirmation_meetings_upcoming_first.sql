-- confirmation_meetings devuelve como máximo 100 reuniones. Ordenaba de la más
-- antigua a la más nueva, así que una organización con 100 reuniones pasadas
-- que todavía tenían una asignación por confirmar nunca veía las próximas en
-- /respuestas ni en el contador de pendientes. Ahora van primero las próximas
-- (de la más cercana a la más lejana) y después las pasadas, de la más
-- reciente a la más antigua. Misma firma y mismas reglas de lectura que
-- 20270102100100: solo cambia el orden. No modifica ninguna fila.

create or replace function public.confirmation_meetings(p_org uuid)
returns table(id uuid, title text, date date) language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  if not private.is_member(p_org) then raise exception 'Forbidden'; end if;
  return query select m.id, m.title, m.date
    from (select pm.* from public.meetings pm where pm.owner_team_id is null or private.rehearsal_ok(pm.id)) m
    where m.org_id = p_org and m.status <> 'cancelled'
      and exists(select 1 from public.assignments a where a.meeting_id = m.id
      and private.assignment_can(a.id, 'confirm') and private.confirmation_current(a.id))
    order by m.date < today,
      case when m.date >= today then m.date end,
      m.date desc, m.id
    limit 100;
end
$$;
