-- Corrige 20270106110000. Verificación independiente (10/12/2026): en un UPDATE
-- la guarda autorizaba contra la organización NUEVA (`coalesce(new.org_id,
-- old.org_id)`). Una cuenta con «editar funciones» en A y «administrar» en B
-- podía mover a B una función con código y desactivarla en el mismo UPDATE.
--
-- Ahora el permiso se evalúa contra la organización que posee la fila (la de
-- destino solo en un INSERT) y, para una función con código, cambiar de
-- organización también lo decide Administración de la organización de origen.
-- Lo demás queda igual: renombrar, cambiar de equipo dentro de la misma
-- organización y toda escritura de las funciones sin código.
--
-- Reversión: re-crear la función con el cuerpo de 20270106110000.

create or replace function private.guard_role_code() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owning uuid := case when tg_op = 'INSERT' then new.org_id else old.org_id end;
begin
  if auth.uid() is not null and not private.can(owning, 'administer') then
    if tg_op = 'INSERT' and new.role_code is not null
      or tg_op = 'UPDATE' and (new.role_code is distinct from old.role_code
                               or old.role_code is not null and (old.active and not new.active
                                                                 or new.org_id is distinct from old.org_id))
      or tg_op = 'DELETE' and old.role_code is not null then
      raise exception 'Forbidden';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
