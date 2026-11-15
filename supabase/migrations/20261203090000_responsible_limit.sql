-- T5-b (DB-1, decisión D1 del 15/11/2026): hasta 4 Responsables por equipo.
-- Producción no tenía ningún equipo con 2 o más (consulta de solo lectura previa),
-- así que el tope no choca con datos existentes. Lo aplica la base, no la pantalla.
create or replace function private.limit_team_responsibles() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.level = 'responsible' then
    -- Serializa a quienes aceptan/guardan a la vez en el mismo equipo.
    perform pg_catalog.pg_advisory_xact_lock(193485, pg_catalog.hashtext(new.team_id::text));
    if (select count(*) from public.area_roles a
         where a.org_id = new.org_id and a.team_id = new.team_id and a.level = 'responsible'
           and a.user_id <> new.user_id) >= 4 then
      raise exception 'Too many responsibles';
    end if;
  end if;
  return new;
end $$;
revoke all on function private.limit_team_responsibles() from public, anon, authenticated;

drop trigger if exists limit_team_responsibles on public.area_roles;
create trigger limit_team_responsibles before insert or update of level, team_id on public.area_roles
  for each row execute function private.limit_team_responsibles();
