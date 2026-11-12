-- Cierre V2 · D2. La reescritura de lectores de 20261117110000 dejó
-- `private.rehearsal_ok(id)` sin calificar dentro de confirmation_meetings; su
-- salida (`returns table(id ...)`) también se llama `id`, así que Postgres
-- respondía «column reference "id" is ambiguous» y /confirmaciones fallaba para
-- todos. Misma lógica, con la columna calificada. Firma, grants y search_path
-- no cambian (create or replace los conserva).
create or replace function public.confirmation_meetings(p_org uuid)
returns table(id uuid, title text, date date) language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_member(p_org) then raise exception 'Forbidden'; end if;
  return query select m.id, m.title, m.date
    from (select pm.* from public.meetings pm where pm.owner_team_id is null or private.rehearsal_ok(pm.id)) m
    where m.org_id = p_org and exists(select 1 from public.assignments a where a.meeting_id = m.id
      and private.assignment_can(a.id, 'confirm') and private.confirmation_current(a.id))
    order by m.date, m.id limit 100;
end
$$;
