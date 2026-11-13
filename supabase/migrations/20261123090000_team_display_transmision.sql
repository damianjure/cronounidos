-- V2 E17 T1 · «Stream» se ve como «Transmisión» (video y cámaras).
-- Solo cambia el nombre visible: la clave interna `stream` no cambia y «Sonido
-- Stream» (sound_stream) sigue igual. Reemplaza private.area_key_for
-- (20261112100000) y private.ensure_base_teams (20261112100000). Aditiva: el único
-- dato que cambia es el nombre del equipo base `stream` cuando todavía se llama
-- exactamente «Stream» (sin auth.uid(), private.guard_base_team deja pasar).

create or replace function private.area_key_for(p_name text) returns text language sql immutable set search_path = '' as $$
  select case private.normalize_text(p_name) when 'musica' then 'music' when 'sonido' then 'sound'
    when 'stream' then 'stream' when 'transmision' then 'stream'
    when 'multimedia' then 'multimedia' when 'programa' then 'program'
    when 'sonido stream' then 'sound_stream' end
$$;

create or replace function private.ensure_base_teams(p_org uuid) returns void
language plpgsql set search_path = '' as $$
declare b record; picked uuid;
begin
  for b in select * from (values ('music', 'Música'), ('sound', 'Sonido'), ('stream', 'Transmisión'),
      ('multimedia', 'Multimedia'), ('program', 'Programa'), ('sound_stream', 'Sonido Stream')) v(key, name) loop
    select t.id into picked from public.teams t where t.org_id = p_org and t.area_key = b.key;
    if picked is null then
      select t.id into picked from public.teams t
        where t.org_id = p_org and t.area_key is null and private.area_key_for(t.name) = b.key
        order by t.active desc, t.id limit 1;
      if picked is not null then
        update public.teams set area_key = b.key where id = picked;
      else
        insert into public.teams(org_id, name, area_key) values (p_org, b.name, b.key)
          on conflict (org_id, name) do nothing;
      end if;
    end if;
    update public.teams set active = true where org_id = p_org and area_key = b.key and not active;
  end loop;
end $$;
revoke all on function private.ensure_base_teams(uuid) from public, anon, authenticated;

update public.teams t set name = 'Transmisión'
  where t.area_key = 'stream' and t.name = 'Stream'
    and not exists (select 1 from public.teams o where o.org_id = t.org_id and o.name = 'Transmisión');
