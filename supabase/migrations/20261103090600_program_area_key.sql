-- Slice 4 · «Programa» becomes the fifth base area. area_key accepts 'program'
-- and the standard name «Programa» (matched without accents, capitals or stray
-- spaces, like the other four) receives it on insert. No data changes here: the
-- seeding of existing organizations is the next migration.
-- Replaces private.area_key_for as defined by 20261030110000_music_library.sql;
-- private.default_area_key (same file) calls it and needs no change.

alter table public.teams drop constraint if exists teams_area_key_check;
alter table public.teams add constraint teams_area_key_check
  check (area_key is null or area_key in ('music','sound','stream','multimedia','program'));

create or replace function private.area_key_for(p_name text) returns text language sql immutable set search_path = '' as $$
  select case private.normalize_text(p_name) when 'musica' then 'music' when 'sonido' then 'sound'
    when 'stream' then 'stream' when 'multimedia' then 'multimedia' when 'programa' then 'program' end
$$;
