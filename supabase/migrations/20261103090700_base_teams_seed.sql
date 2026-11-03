-- Slice 4 · Every organization has the five base teams (Música, Sonido, Stream,
-- Multimedia, Programa). Depends on 20261103090600_program_area_key.sql.
-- private.ensure_base_teams(org) is idempotent and never duplicates: for each
-- area it keeps the team that already carries the key, else keys the team whose
-- normalized name matches (private.area_key_for: no accents, capitals or stray
-- spaces; active first, then lowest id; the original spelling is kept), else
-- creates it. A base team is always active (S12 locks it), so an archived one is
-- reactivated. Nothing is renamed or deleted, and area roles keep pointing at
-- the same team ids.
-- Organizations are created by hand (seed, scripts, SQL); no code path creates
-- one, so a trigger on organizations is not added: it would collide with every
-- fixture that inserts its own «Música» team. Whoever creates an organization
-- calls this function. It runs in system context only (auth.uid() is null), so
-- the slice 1 guards do not apply.

create or replace function private.ensure_base_teams(p_org uuid) returns void
language plpgsql set search_path = '' as $$
declare b record; picked uuid;
begin
  for b in select * from (values ('music', 'Música'), ('sound', 'Sonido'), ('stream', 'Stream'),
      ('multimedia', 'Multimedia'), ('program', 'Programa')) v(key, name) loop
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
