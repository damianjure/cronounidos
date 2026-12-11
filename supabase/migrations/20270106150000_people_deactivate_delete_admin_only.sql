-- Decisión del propietario (10/12/2026): solo Administración desactiva o borra a
-- una persona. Las políticas de `public.people` piden «asignar» de la
-- organización para actualizar y borrar, y lo tienen el Responsable de Programa
-- y cualquier Integrante de Programa con «Asignar puestos».
--
-- Las políticas no se tocan: editar el nombre y reactivar siguen con «asignar».
-- Este disparador solo agrega los dos casos reservados: pasar `active` de
-- verdadero a falso y borrar la fila. El sistema (sin sesión) no queda frenado.
--
-- Reversión: drop trigger people_guard_lifecycle on public.people;
--            drop function private.guard_person_lifecycle();

create function private.guard_person_lifecycle() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not private.can(old.org_id, 'administer')
    and (tg_op = 'DELETE' or tg_op = 'UPDATE' and old.active and not new.active) then
    raise exception 'Forbidden';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
revoke all on function private.guard_person_lifecycle() from public, anon, authenticated;

create trigger people_guard_lifecycle before update of active or delete on public.people
  for each row execute function private.guard_person_lifecycle();
