-- V2 stage 2 · «Sonido Stream» becomes the sixth base team (area_key sound_stream).
-- It is independent from Sonido and from Stream: own roster, own Responsable.
-- Same protection as the other five: private.guard_base_team already locks any
-- team that has an area_key and compares inserts with private.area_key_for, so
-- only the catalog (check constraint, area_key_for, ensure_base_teams) changes.
-- Replaces private.area_key_for (20261103090600) and private.ensure_base_teams
-- (20261103090700). Additive: no existing row changes except the adoption or
-- creation of the new team per organization, at the end.

alter table public.teams drop constraint if exists teams_area_key_check;
alter table public.teams add constraint teams_area_key_check
  check (area_key is null or area_key in ('music','sound','stream','multimedia','program','sound_stream'));

create or replace function private.area_key_for(p_name text) returns text language sql immutable set search_path = '' as $$
  select case private.normalize_text(p_name) when 'musica' then 'music' when 'sonido' then 'sound'
    when 'stream' then 'stream' when 'multimedia' then 'multimedia' when 'programa' then 'program'
    when 'sonido stream' then 'sound_stream' end
$$;

create or replace function private.ensure_base_teams(p_org uuid) returns void
language plpgsql set search_path = '' as $$
declare b record; picked uuid;
begin
  for b in select * from (values ('music', 'Música'), ('sound', 'Sonido'), ('stream', 'Stream'),
      ('multimedia', 'Multimedia'), ('program', 'Programa'), ('sound_stream', 'Sonido Stream')) v(key, name) loop
    select t.id into picked from public.teams t where t.org_id = p_org and t.area_key = b.key;
    if picked is null then
      select t.id into picked from public.teams t
        where t.org_id = p_org and t.area_key is null and private.area_key_for(t.name) = b.key
        order by t.active desc, t.id limit 1;
      if picked is not null then
        update public.teams set area_key = b.key where id = picked;
      else
        -- A team with this exact name but another key (assigned by hand) would
        -- collide on unique(org_id, name): skip it instead of failing the migration.
        insert into public.teams(org_id, name, area_key) values (p_org, b.name, b.key)
          on conflict (org_id, name) do nothing;
      end if;
    end if;
    update public.teams set active = true where org_id = p_org and area_key = b.key and not active;
  end loop;
end $$;
revoke all on function private.ensure_base_teams(uuid) from public, anon, authenticated;

do $$
declare o uuid;
begin
  for o in select id from public.organizations order by id loop
    perform private.ensure_base_teams(o);
  end loop;
end $$;
