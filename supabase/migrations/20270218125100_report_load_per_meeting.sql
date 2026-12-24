-- Reportes: la carga por persona cuenta reuniones, no asignaciones (decisión del
-- propietario, 23/12/2026). Quien tiene un puesto y una parte del programa en la
-- misma reunión suma 1; lo mismo vale para «no puede».
-- Aditiva: admin_report se reescribe desde su definición vigente. Las claves
-- `assignments` y `declined` no cambian de nombre, así la app publicada sigue
-- funcionando antes y después. No cambia quién puede leerlo.
-- Reversa: volver a `count(*)` en las dos líneas.
do $migration$
declare r record; definition text;
begin
  definition := pg_catalog.pg_get_functiondef('public.admin_report(uuid,date,date)'::regprocedure);
  for r in select * from (values
    ($a$count(*) filter (where a.status <> 'unavailable') as assignments$a$,
     $a$count(distinct a.meeting_id) filter (where a.status <> 'unavailable') as assignments$a$),
    ($a$count(*) filter (where a.status = 'unavailable') as declined$a$,
     $a$count(distinct a.meeting_id) filter (where a.status = 'unavailable') as declined$a$)
  ) as v(old_text, new_text)
  loop
    if position(r.new_text in definition) > 0 then continue; end if;
    if position(r.old_text in definition) = 0 then
      raise exception 'Expected admin_report load block not found';
    end if;
    definition := replace(definition, r.old_text, r.new_text);
  end loop;
  execute definition;
end
$migration$;
revoke all on function public.admin_report(uuid, date, date) from public, anon, authenticated;
grant execute on function public.admin_report(uuid, date, date) to authenticated;
