-- Revisión RLS del 10/12/2026: `guard_role_code` solo miraba los cambios del
-- código (`before insert or update`). La política de `roles` deja a quien tiene
-- `edit_roles` en su equipo borrar o desactivar la función, así que el
-- Responsable de Multimedia podía quitar «Letras» (código `letras`) y dejar sin
-- destinatario el aviso de alabanza, sin ningún error.
--
-- Ahora una función con código también la borra o la desactiva solo
-- Administración. Renombrar y editar una función con código sigue igual, y las
-- funciones sin código no cambian. El sistema (sin sesión) sigue pudiendo todo.
--
-- Reversión: re-crear la función con el cuerpo de 20270103090000 (sección 6) y
-- `create or replace trigger roles_guard_role_code before insert or update`.

create or replace function private.guard_role_code() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not private.can(coalesce(new.org_id, old.org_id), 'administer') then
    if tg_op = 'INSERT' and new.role_code is not null
      or tg_op = 'UPDATE' and (new.role_code is distinct from old.role_code
                               or old.role_code is not null and old.active and not new.active)
      or tg_op = 'DELETE' and old.role_code is not null then
      raise exception 'Forbidden';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

drop trigger roles_guard_role_code on public.roles;
create trigger roles_guard_role_code before insert or update or delete on public.roles
  for each row execute function private.guard_role_code();
